/* global importScripts, chrome, CRH */
'use strict';

importScripts(
  '/src/shared/defaults.js',
  '/src/shared/anime-glossary.js',
  '/src/shared/hinglish-engine.js',
  '/src/shared/subtitle-parser.js',
  '/src/shared/gender-analyzer.js'
);

var MSG = CRH.MSG;
var Defaults = CRH.Defaults;
var Engine = CRH.HinglishEngine;
var Parser = CRH.SubtitleParser;

var MAX_CACHE_ENTRIES = 4000;
var CACHE_KEY = Defaults.CACHE_STORAGE_KEY;

var tabState = new Map();
var crunchyrollTabs = new Set();
var memCache = new Map();
var cacheLoaded = false;
var cacheSaveTimer = null;

var VALID_SL_CODES = {
  en: true, ja: true, es: true, fr: true, de: true, pt: true,
  it: true, ru: true, ko: true, zh: true, ar: true, hi: true,
  ta: true, te: true, tr: true, id: true, pl: true, th: true, vi: true
};

var SKIP_EXT_RE = /\.(?:mp4|m4s|m4a|m4v|ts|m3u8|mpd|js|mjs|css|woff2?|ttf|otf|png|jpe?g|webp|gif|svg|ico|wasm|map|json|xml)(\?|$)/i;
var THUMB_URL_RE = /thumb|sprite|storyboard|preview|chapter|bif/i;
var SUB_URL_RE = /\.(?:ass|vtt|srt)(\?|$)|\/subtitles\/|\/subs\/|\/evs3\/.*\.(?:txt|ass|vtt)|v\.vrv\.co\/.*\/assets\//i;

function sanitizeSourceLang(lang) {
  var raw = String(lang || '').trim().toLowerCase().replace(/_/g, '-');
  if (!raw || raw === 'auto' || raw === 'und') return 'auto';
  var code = raw.split('-')[0];
  return VALID_SL_CODES[code] ? code : 'auto';
}

function getOrCreateTabState(tabId) {
  var st = tabState.get(tabId);
  if (!st) {
    st = {
      tracks: [],
      seenSubUrls: {},
      watchEpisodeId: '',
      audioLocale: '',
      activeTrackUrl: '',
      activeTrackLang: '',
      format: '',
      mediaKey: '',
      rawHash: '',
      lastSubtitlePayload: null,
      captureMethod: '',
      engineUsed: '',
      cueCount: 0,
      translatedCount: 0,
      speed: 1.0,
      videoFound: false,
      lastError: '',
      updatedAt: Date.now()
    };
    tabState.set(tabId, st);
  }
  return st;
}

function resetTabEpisodeState(tabId, newEpisodeId) {
  var st = getOrCreateTabState(tabId);
  st.tracks = [];
  st.seenSubUrls = {};
  st.activeTrackUrl = '';
  st.activeTrackLang = '';
  st.format = '';
  st.mediaKey = '';
  st.audioLocale = '';
  st.rawHash = '';
  st.lastSubtitlePayload = null;
  st.captureMethod = '';
  st.cueCount = 0;
  st.translatedCount = 0;
  st.lastError = '';
  if (newEpisodeId) st.watchEpisodeId = newEpisodeId;
  st.updatedAt = Date.now();
  try {
    chrome.tabs.sendMessage(tabId, { type: MSG.EPISODE_CHANGED, episodeId: newEpisodeId || '' }, function () {
      void chrome.runtime.lastError;
    });
  } catch (e) { /* ignore */ }
}

var ANIME_ACADEMY_SYSTEM_PROMPT = [
  'You are an expert AnimeAcademy / Hindi Subbed Anime fansub translator.',
  'Translate each English anime subtitle line into natural, emotional, conversational HINGLISH (Hindi written strictly in the Roman/Latin alphabet — NO Devanagari script).',
  'Rules:',
  '1. Sound like a top Indian anime fansub group (AnimeAcademy / Hindi Sub Anime) — crisp, dramatic, natural dialogue that matches the timing and emotion of anime.',
  '2. Prefer everyday Hinglish words over stiff textbook Sanskritized Hindi (use "dost" not "mitra", "dushman" not "shatru", "maaf karna" not "kshama", "tension mat lo" not "chinta na karein", "problem" not "samasya", "fight" or "ladai" not "yuddha", "power" or "taqat" not "shakti").',
  '3. Keep anime honorifics (-san, -kun, -chan, -sama, -senpai, -sensei) and iconic anime terms (Domain Expansion, Bankai, Jutsu, Chakra, Sharingan, Haki, Devil Fruit, Quirk, Titan, Hashira, Nakama, etc.) intact in English.',
  '4. Keep each line concise so it is easy to read in real time while watching anime.',
  '5. Preserve placeholders like [700] exactly as written if they appear.',
  '6. Return ONLY a valid JSON array of translated strings, with the EXACT same length and order as the input array. No markdown, no explanations.'
].join('\n');

function loadCacheOnce() {
  if (cacheLoaded) return Promise.resolve();
  cacheLoaded = true;
  return new Promise(function (resolve) {
    if (!chrome.storage || !chrome.storage.local) {
      resolve();
      return;
    }
    chrome.storage.local.get([CACHE_KEY], function (res) {
      var data = res && res[CACHE_KEY];
      if (data && typeof data === 'object') {
        var keys = Object.keys(data);
        for (var i = 0; i < keys.length; i++) {
          memCache.set(keys[i], data[keys[i]]);
        }
      }
      resolve();
    });
  });
}

function scheduleCacheSave() {
  if (cacheSaveTimer) return;
  cacheSaveTimer = setTimeout(function () {
    cacheSaveTimer = null;
    if (!chrome.storage || !chrome.storage.local) return;
    // Trim oldest entries if over cap
    while (memCache.size > MAX_CACHE_ENTRIES) {
      var oldestKey = memCache.keys().next().value;
      if (oldestKey === undefined) break;
      memCache.delete(oldestKey);
    }
    var obj = {};
    memCache.forEach(function (v, k) {
      obj[k] = v;
    });
    var payload = {};
    payload[CACHE_KEY] = obj;
    chrome.storage.local.set(payload);
  }, 1500);
}

function makeCacheKey(text, settings, sourceLang, genderCtx) {
  var engine = settings.engine || 'free';
  var preset = settings.stylePreset || 'animeacademy';
  var src = (sourceLang || 'en').toLowerCase().slice(0, 5);
  var sp = (genderCtx && genderCtx.speakerGender) || 'u';
  var ad = (genderCtx && genderCtx.addresseeGender) || 'u';
  var gTag = sp[0] + ad[0];
  var glossaryHash = settings.customGlossary && settings.customGlossary.length
    ? Defaults.hashString(JSON.stringify(settings.customGlossary))
    : '0';
  return engine + '|' + preset + '|' + src + '|' + gTag + '|' + glossaryHash + '|' + Defaults.hashString(text) + '|' + text.length;
}

function getCacheValue(key) {
  if (!memCache.has(key)) return undefined;
  var val = memCache.get(key);
  // Refresh insertion order (LRU)
  memCache.delete(key);
  memCache.set(key, val);
  return val;
}

function setCacheValue(key, val) {
  if (!val) return;
  if (memCache.has(key)) memCache.delete(key);
  memCache.set(key, val);
  scheduleCacheSave();
}

function normalizeTrackLocale(loc) {
  return String(loc || '').trim().toLowerCase().replace(/_/g, '-');
}

function scoreTrack(track, preferred, audioLocale) {
  var lang = normalizeTrackLocale(track.language || track.locale);
  if (!lang || lang === 'none') return -100;
  var pref = normalizeTrackLocale(preferred);
  var audio = normalizeTrackLocale(audioLocale);
  var formatBonus = track.format === 'ass' ? 3 : track.format === 'vtt' ? 2 : 1;

  // Audio-aware bonus:
  // - English Dub audio -> prefer Closed Captions ('caption') over Signs & Songs ('subtitle')
  // - Japanese/other audio -> prefer full dialogue 'subtitle' over 'caption'
  var kindBonus = 0;
  if (audio && audio.indexOf('en') === 0) {
    if (track.kind === 'caption') kindBonus = 25;
  } else if (track.kind === 'subtitle') {
    kindBonus = 25;
  }

  if (pref && pref !== 'auto') {
    if (lang === pref) return 100 + kindBonus + formatBonus;
    if (lang.split('-')[0] === pref.split('-')[0]) return 80 + kindBonus + formatBonus;
  }

  // Auto priority: English (for full Hinglish translation) > Hindi Official > others
  if (lang === 'en-us') return 70 + kindBonus + formatBonus;
  if (lang === 'en-gb' || lang === 'en-in') return 65 + kindBonus + formatBonus;
  if (lang === 'en' || lang.indexOf('en-') === 0) return 60 + kindBonus + formatBonus;
  if (lang === 'hi-in' || lang === 'hi' || lang.indexOf('hi-') === 0) return 50 + kindBonus + formatBonus;
  return 10 + formatBonus;
}

function pickBestTrack(tracks, preferredSourceLang, audioLocale) {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;
  var valid = tracks.filter(function (t) {
    return t && t.url && normalizeTrackLocale(t.language || t.locale) !== 'none' && !THUMB_URL_RE.test(t.url);
  });
  if (valid.length === 0) return null;
  var best = valid[0];
  var bestScore = scoreTrack(best, preferredSourceLang, audioLocale);
  for (var i = 1; i < valid.length; i++) {
    var sc = scoreTrack(valid[i], preferredSourceLang, audioLocale);
    if (sc > bestScore) {
      best = valid[i];
      bestScore = sc;
    }
  }
  return best;
}

function mergeTracks(existing, incoming) {
  var byUrl = {};
  var merged = [];
  var all = (existing || []).concat(incoming || []);
  for (var i = 0; i < all.length; i++) {
    var t = all[i];
    if (!t || !t.url) continue;
    var url = String(t.url);
    var lang = String(t.language || t.locale || 'und');
    var fmt = String(t.format || '').toLowerCase();
    if (!fmt) {
      if (/\.ass(\?|$)/i.test(url)) fmt = 'ass';
      else if (/\.vtt(\?|$)/i.test(url)) fmt = 'vtt';
      else if (/\.srt(\?|$)/i.test(url)) fmt = 'srt';
      else fmt = 'ass';
    }
    var key = url;
    if (!byUrl[key]) {
      var item = {
        url: url,
        language: lang,
        label: t.label || formatTrackLabel(lang, fmt),
        format: fmt,
        kind: t.kind || 'subtitle'
      };
      byUrl[key] = item;
      merged.push(item);
    }
  }
  return merged;
}

function formatTrackLabel(lang, fmt) {
  var l = normalizeTrackLocale(lang);
  var base = lang;
  if (l === 'en-us' || l === 'en') base = 'English (US)';
  else if (l === 'en-gb') base = 'English (UK)';
  else if (l === 'en-in') base = 'English (India)';
  else if (l === 'hi-in' || l === 'hi') base = 'Hindi Official (hi-IN → Hinglish)';
  else if (l === 'ja-jp' || l === 'ja') base = 'Japanese';
  else if (l === 'es-419' || l === 'es-la') base = 'Spanish (LA)';
  else if (l === 'es-es') base = 'Spanish (Spain)';
  else if (l === 'pt-br') base = 'Portuguese (BR)';
  else if (l === 'fr-fr' || l === 'fr') base = 'French';
  else if (l === 'de-de' || l === 'de') base = 'German';
  else if (l === 'ar-me' || l === 'ar-sa') base = 'Arabic';
  else if (l === 'ru-ru') base = 'Russian';
  else if (l === 'it-it') base = 'Italian';
  else if (l === 'ta-in') base = 'Tamil';
  else if (l === 'te-in') base = 'Telugu';
  return base + (fmt ? ' [' + fmt.toUpperCase() + ']' : '');
}

function broadcastSubtitleData(tabId, payload) {
  if (typeof tabId !== 'number' || tabId < 0) return;
  try {
    chrome.tabs.sendMessage(tabId, Object.assign({ type: MSG.SUBTITLE_DATA }, payload), function () {
      // Suppress "receiving end does not exist" errors on frames without listener
      void chrome.runtime.lastError;
    });
  } catch (e) {
    // Ignore tab closed
  }
}

function fetchAndBroadcastTrack(tabId, track, methodLabel) {
  var st = getOrCreateTabState(tabId);
  st.lastError = '';
  var captureMethod = methodLabel || 'api';

  function doFetch(creds) {
    return fetch(track.url, { credentials: creds }).then(function (resp) {
      if (!resp.ok) {
        var err = new Error('HTTP ' + resp.status);
        err.status = resp.status;
        throw err;
      }
      return resp.text();
    });
  }

  return doFetch('omit')
    .catch(function (err) {
      if (err && (err.status === 401 || err.status === 403)) {
        return doFetch('include');
      }
      throw err;
    })
    .then(function (rawText) {
      var parsedCheck = Parser.parse(rawText);
      var format = parsedCheck.format;
      if (format === 'unknown' || !parsedCheck.cues || parsedCheck.cues.length === 0) {
        throw new Error('Empty or non-dialogue subtitle file');
      }
      var rawHash = Defaults.hashString(rawText.slice(0, 2000) + '|' + rawText.length);
      var langGuess = track.language || guessLangFromSubUrl(track.url) || 'en-US';
      var payload = {
        rawText: rawText,
        format: format,
        sourceLang: langGuess,
        url: track.url,
        label: track.label || formatTrackLabel(langGuess, format),
        rawHash: rawHash,
        captureMethod: captureMethod
      };

      st.activeTrackUrl = track.url;
      st.activeTrackLang = langGuess;
      st.format = format;
      st.rawHash = rawHash;
      st.lastSubtitlePayload = payload;
      st.captureMethod = captureMethod;
      st.updatedAt = Date.now();
      st.tracks = mergeTracks(st.tracks, [{
        url: track.url,
        language: langGuess,
        format: format,
        label: payload.label
      }]);

      broadcastSubtitleData(tabId, payload);
      // Delayed retry broadcast in case the Vilos iframe mounted a moment after capture
      setTimeout(function () {
        var latest = tabState.get(tabId);
        if (latest && latest.rawHash === rawHash && latest.cueCount === 0) {
          broadcastSubtitleData(tabId, payload);
        }
      }, 1200);

      return { ok: true, format: format, sourceLang: st.activeTrackLang };
    })
    .catch(function (err) {
      st.lastError = String(err && err.message ? err.message : err);
      return { ok: false, error: st.lastError };
    });
}

function guessLangFromSubUrl(url) {
  var m = String(url || '').match(/[/_.-](en-US|en-GB|en-IN|hi-IN|ja-JP|es-419|es-ES|pt-BR|fr-FR|de-DE|it-IT|ar-ME|ru-RU|ta-IN|te-IN)[/_.-]/i);
  return m ? m[1] : '';
}

function getHeaderValue(headers, name) {
  if (!Array.isArray(headers)) return '';
  var target = name.toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (headers[i].name && headers[i].name.toLowerCase() === target) {
      return String(headers[i].value || '');
    }
  }
  return '';
}

if (chrome.tabs && chrome.tabs.onUpdated) {
  chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
    var url = changeInfo.url || (tab && tab.url) || '';
    if (/crunchyroll\.com/i.test(url)) {
      crunchyrollTabs.add(tabId);
      var m = url.match(/crunchyroll\.com\/watch\/([A-Z0-9]+)/i);
      if (m) {
        var newEpId = m[1];
        var st = getOrCreateTabState(tabId);
        if (st.watchEpisodeId && st.watchEpisodeId !== newEpId) {
          resetTabEpisodeState(tabId, newEpId);
        } else {
          st.watchEpisodeId = newEpId;
        }
      }
    }
  });
}

// Observational MV3 webRequest hook — backup capture ONLY when playback API didn't already load a track
if (chrome.webRequest && chrome.webRequest.onCompleted) {
  chrome.webRequest.onCompleted.addListener(
    function (details) {
      try {
        if (!details || details.tabId < 0 || !details.url) return;
        // CRITICAL: ignore our own service-worker fetches to prevent infinite loops
        if (details.initiator && details.initiator.indexOf('chrome-extension://') === 0) return;

        var url = details.url;
        var isCrInitiator = details.initiator && /crunchyroll\.com/i.test(details.initiator);
        if (isCrInitiator) crunchyrollTabs.add(details.tabId);

        var isCrDomain = /crunchyroll\.com|vrv\.co|crunchyrollsvc\.com/i.test(url);
        if (!crunchyrollTabs.has(details.tabId) && !isCrDomain) return;

        if (SKIP_EXT_RE.test(url) || THUMB_URL_RE.test(url)) return;

        var ct = getHeaderValue(details.responseHeaders, 'content-type').toLowerCase();
        var looksByUrl = SUB_URL_RE.test(url);
        var looksByCt = ct.indexOf('text/x-ssa') !== -1
          || ct.indexOf('text/vtt') !== -1
          || ct.indexOf('application/x-subrip') !== -1
          || (ct.indexOf('text/plain') !== -1 && isCrDomain);

        if (!looksByUrl && !looksByCt) return;
        if (details.statusCode && (details.statusCode < 200 || details.statusCode >= 300)) return;

        var st = getOrCreateTabState(details.tabId);
        // Never overwrite an authoritative playback API track with a random CDN/thumbnail request!
        if (st.activeTrackUrl && st.captureMethod === 'api') return;
        // If we know the language from the URL, skip non-English/non-Hindi tracks
        var guessedLang = guessLangFromSubUrl(url);
        if (guessedLang && !/^(?:en|hi)/i.test(guessedLang)) return;

        if (st.seenSubUrls[url]) return;
        st.seenSubUrls[url] = Date.now();

        fetchAndBroadcastTrack(
          details.tabId,
          { url: url, language: guessedLang || 'en-US', format: '' },
          'webRequest'
        );
      } catch (e) {
        // Never break webRequest listener
      }
    },
    { urls: ['https://*/*'] },
    ['responseHeaders']
  );
}

// --- Translation Providers ---

function extractGoogleParts(data) {
  var devanagari = '';
  var roman = '';
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    return { devanagari: '', roman: '' };
  }
  var segs = data[0];
  for (var i = 0; i < segs.length; i++) {
    var seg = segs[i];
    if (!Array.isArray(seg)) continue;
    if (typeof seg[0] === 'string') {
      devanagari += seg[0];
    } else if (seg[0] === null && typeof seg[2] === 'string') {
      roman += seg[2];
    }
  }
  return {
    devanagari: devanagari.trim(),
    roman: roman.trim()
  };
}

function callGoogleClients5(text, sourceLang) {
  var sl = sanitizeSourceLang(sourceLang);
  var url = 'https://clients5.google.com/translate_a/t'
    + '?client=dict-chrome-ex&sl=' + encodeURIComponent(sl)
    + '&tl=hi&q=' + encodeURIComponent(text);

  return fetch(url, { method: 'GET' })
    .then(function (resp) {
      if (!resp.ok) throw new Error('Clients5 HTTP ' + resp.status);
      return resp.json();
    })
    .then(function (data) {
      var dev = '';
      if (Array.isArray(data)) {
        if (typeof data[0] === 'string') {
          dev = data[0];
        } else if (Array.isArray(data[0]) && typeof data[0][0] === 'string') {
          dev = data[0][0];
        }
      }
      if (!dev) throw new Error('Empty Clients5 response');
      return { devanagari: dev.trim(), roman: '' };
    });
}

function callGoogleFree(text, sourceLang) {
  var sl = sanitizeSourceLang(sourceLang);
  var url = 'https://translate.googleapis.com/translate_a/single'
    + '?client=gtx&sl=' + encodeURIComponent(sl)
    + '&tl=hi&dt=t&dt=rm&q=' + encodeURIComponent(text);

  return fetch(url, { method: 'GET' })
    .then(function (resp) {
      if (!resp.ok) throw new Error('Translate HTTP ' + resp.status);
      return resp.json();
    })
    .then(extractGoogleParts)
    .catch(function () {
      return callGoogleClients5(text, sl);
    });
}

function translateSubBatchFree(entries, settings, sourceLang) {
  if (entries.length === 0) return Promise.resolve({ texts: [], okFlags: [] });
  if (entries.length === 1) {
    var single = entries[0];
    return callGoogleFree(single.maskedText, sourceLang)
      .then(function (res) {
        return {
          texts: [Engine.postprocessHinglish(res.roman, res.devanagari, single.tokens, settings, single.genderCtx)],
          okFlags: [true]
        };
      })
      .catch(function () {
        return { texts: [single.original], okFlags: [false] };
      });
  }

  var delim = '\n|||\n';
  var joined = entries.map(function (e) { return e.maskedText; }).join(delim);

  return callGoogleFree(joined, sourceLang)
    .then(function (res) {
      var devParts = res.devanagari ? res.devanagari.split(/\s*\|\|\|\s*/) : [];
      var romParts = res.roman ? res.roman.split(/\s*\|\|\|\s*/) : [];

      // Strict alignment check so timestamps NEVER drift!
      var useRom = romParts.length === entries.length;
      var useDev = devParts.length === entries.length;

      if (!useRom && !useDev) {
        // Fallback: translate each line individually
        return Promise.all(entries.map(function (e) {
          return callGoogleFree(e.maskedText, sourceLang)
            .then(function (r) {
              return {
                text: Engine.postprocessHinglish(r.roman, r.devanagari, e.tokens, settings, e.genderCtx),
                ok: true
              };
            })
            .catch(function () {
              return { text: e.original, ok: false };
            });
        })).then(function (pairs) {
          return {
            texts: pairs.map(function (p) { return p.text; }),
            okFlags: pairs.map(function (p) { return p.ok; })
          };
        });
      }

      var texts = [];
      var okFlags = [];
      for (var i = 0; i < entries.length; i++) {
        var rText = useRom ? romParts[i] : '';
        var dText = useDev ? devParts[i] : '';
        texts.push(Engine.postprocessHinglish(rText, dText, entries[i].tokens, settings, entries[i].genderCtx));
        okFlags.push(true);
      }
      return { texts: texts, okFlags: okFlags };
    })
    .catch(function () {
      // On batch error, try individually
      return Promise.all(entries.map(function (e) {
        return callGoogleFree(e.maskedText, sourceLang)
          .then(function (r) {
            return {
              text: Engine.postprocessHinglish(r.roman, r.devanagari, e.tokens, settings, e.genderCtx),
              ok: true
            };
          })
          .catch(function () {
            return { text: e.original, ok: false };
          });
      })).then(function (pairs) {
        return {
          texts: pairs.map(function (p) { return p.text; }),
          okFlags: pairs.map(function (p) { return p.ok; })
        };
      });
    });
}

function translateViaFree(entries, settings, sourceLang) {
  var MAX_ITEMS = 18;
  var MAX_CHARS = 1350;
  var chunks = [];
  var current = [];
  var currentLen = 0;

  for (var i = 0; i < entries.length; i++) {
    var len = entries[i].maskedText.length + 5;
    if (current.length > 0 && (current.length >= MAX_ITEMS || currentLen + len > MAX_CHARS)) {
      chunks.push({ startIdx: i - current.length, items: current });
      current = [];
      currentLen = 0;
    }
    current.push(entries[i]);
    currentLen += len;
  }
  if (current.length > 0) {
    chunks.push({ startIdx: entries.length - current.length, items: current });
  }

  var outTexts = new Array(entries.length);
  var outOk = new Array(entries.length);

  // Process up to 2 chunks in parallel for fast real-time catch-up
  var nextChunk = 0;
  function worker() {
    if (nextChunk >= chunks.length) return Promise.resolve();
    var chunk = chunks[nextChunk++];
    return translateSubBatchFree(chunk.items, settings, sourceLang).then(function (res) {
      for (var j = 0; j < res.texts.length; j++) {
        outTexts[chunk.startIdx + j] = res.texts[j];
        outOk[chunk.startIdx + j] = Boolean(res.okFlags[j]);
      }
      return worker();
    });
  }

  var workers = [worker()];
  if (chunks.length > 1) workers.push(worker());
  return Promise.all(workers).then(function () {
    return { texts: outTexts, okFlags: outOk };
  });
}

function extractJsonArray(rawText) {
  var s = String(rawText || '').trim();
  // Strip markdown code fences if model included them
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    var parsed = JSON.parse(s);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {
    // Try extracting first JSON array substring
    var start = s.indexOf('[');
    var end = s.lastIndexOf(']');
    if (start >= 0 && end > start) {
      try {
        var sub = JSON.parse(s.slice(start, end + 1));
        if (Array.isArray(sub)) return sub;
      } catch (e2) {
        return null;
      }
    }
  }
  return null;
}

function getPresetInstruction(stylePreset) {
  if (stylePreset === 'casual') {
    return '\nStyle tone: Casual Indian youth Hinglish (natural bro/yaar vibe where fitting, very readable).';
  }
  if (stylePreset === 'clean_hindi') {
    return '\nStyle tone: Clean, polite Roman Hindi (avoid slang, keep sentences clear and respectful).';
  }
  return '\nStyle tone: AnimeAcademy / Hindi Subbed Anime fansub style (dramatic, authentic, crisp Roman Hindi).';
}

function translateViaGemini(entries, settings) {
  var apiKey = settings.geminiApiKey;
  if (!apiKey) return Promise.reject(new Error('Missing Gemini API key'));
  var model = settings.geminiModel || 'gemini-2.5-flash';
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/'
    + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);

  var inputs = entries.map(function (e) { return e.maskedText; });
  var body = {
    system_instruction: {
      parts: [{ text: ANIME_ACADEMY_SYSTEM_PROMPT + getPresetInstruction(settings.stylePreset) }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Translate this JSON array of anime subtitle lines to Hinglish:\n' + JSON.stringify(inputs) }]
      }
    ],
    generationConfig: {
      temperature: 0.3,
      responseMimeType: 'application/json'
    }
  };

  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
    .then(function (resp) {
      if (!resp.ok) throw new Error('Gemini HTTP ' + resp.status);
      return resp.json();
    })
    .then(function (json) {
      var candidateText = json && json.candidates && json.candidates[0]
        && json.candidates[0].content && json.candidates[0].content.parts
        && json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;
      var arr = extractJsonArray(candidateText);
      if (!arr || arr.length !== entries.length) {
        throw new Error('Gemini output length mismatch');
      }
      return arr.map(function (line, idx) {
        var str = typeof line === 'string' ? line : String(line || entries[idx].original);
        return Engine.postprocessHinglish(str, str, entries[idx].tokens, settings);
      });
    });
}

function translateViaOpenAI(entries, settings) {
  var apiKey = settings.openaiApiKey;
  if (!apiKey) return Promise.reject(new Error('Missing OpenAI API key'));
  var baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  var model = settings.openaiModel || 'gpt-4o-mini';
  var url = baseUrl + '/chat/completions';

  var inputs = entries.map(function (e) { return e.maskedText; });
  var body = {
    model: model,
    temperature: 0.3,
    messages: [
      { role: 'system', content: ANIME_ACADEMY_SYSTEM_PROMPT + getPresetInstruction(settings.stylePreset) },
      { role: 'user', content: 'Translate this JSON array of anime subtitle lines to Hinglish:\n' + JSON.stringify(inputs) }
    ]
  };

  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify(body)
  })
    .then(function (resp) {
      if (!resp.ok) throw new Error('OpenAI HTTP ' + resp.status);
      return resp.json();
    })
    .then(function (json) {
      var content = json && json.choices && json.choices[0]
        && json.choices[0].message && json.choices[0].message.content;
      var arr = extractJsonArray(content);
      if (!arr || arr.length !== entries.length) {
        throw new Error('OpenAI output length mismatch');
      }
      return arr.map(function (line, idx) {
        var str = typeof line === 'string' ? line : String(line || entries[idx].original);
        return Engine.postprocessHinglish(str, str, entries[idx].tokens, settings);
      });
    });
}

function translateBatch(texts, settings, sourceLang, genders) {
  var cfg = Defaults.mergeSettings(settings || {});
  var items = Array.isArray(texts) ? texts : [];
  var genderList = Array.isArray(genders) ? genders : [];
  if (items.length === 0) return Promise.resolve({ translations: [], okFlags: [], engineUsed: 'free' });

  return loadCacheOnce().then(function () {
    var results = new Array(items.length);
    var okFlags = new Array(items.length);
    var pending = [];
    var isOfficialHindi = /^hi(-|$)/i.test(String(sourceLang || ''));

    for (var i = 0; i < items.length; i++) {
      var orig = String(items[i] || '').trim();
      if (!orig) {
        results[i] = '';
        okFlags[i] = true;
        continue;
      }

      var genderCtx = genderList[i] || { speakerGender: 'unknown', addresseeGender: 'unknown' };
      var cacheKey = makeCacheKey(orig, cfg, sourceLang, genderCtx);
      var cached = getCacheValue(cacheKey);
      if (cached !== undefined) {
        results[i] = cached;
        okFlags[i] = true;
        continue;
      }

      // Official Crunchyroll Hindi (Devanagari) track -> instant local transliteration + Hinglish refinement!
      if (isOfficialHindi || Engine.hasDevanagari(orig)) {
        var adapted = Engine.adaptOfficialHindiToHinglish(orig, cfg, genderCtx);
        results[i] = adapted;
        okFlags[i] = true;
        setCacheValue(cacheKey, adapted);
        continue;
      }

      var pre = Engine.preprocessForTranslation(orig, cfg, genderCtx);
      if (pre.direct !== undefined) {
        results[i] = pre.direct;
        okFlags[i] = true;
        setCacheValue(cacheKey, pre.direct);
        continue;
      }

      pending.push({
        resultIndex: i,
        cacheKey: cacheKey,
        original: orig,
        maskedText: pre.maskedText,
        tokens: pre.tokens,
        genderCtx: genderCtx
      });
    }

    if (pending.length === 0) {
      return { translations: results, okFlags: okFlags, engineUsed: isOfficialHindi ? 'local-hindi' : 'cache-or-glossary' };
    }

    return translateViaFree(pending, cfg, sourceLang).then(function (batchRes) {
      var translatedList = batchRes.texts || [];
      var flags = batchRes.okFlags || [];
      for (var j = 0; j < pending.length; j++) {
        var p = pending[j];
        var ok = Boolean(flags[j]);
        var val = translatedList[j] || p.original;
        results[p.resultIndex] = val;
        okFlags[p.resultIndex] = ok;
        // Cache ONLY real successful translations (never failed network fallbacks)
        if (ok && val) {
          setCacheValue(p.cacheKey, val);
        }
      }
      return { translations: results, okFlags: okFlags, engineUsed: 'free' };
    });
  });
}

// --- Message Router ---

chrome.tabs.onRemoved.addListener(function (tabId) {
  tabState.delete(tabId);
  crunchyrollTabs.delete(tabId);
});

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message || !message.type) return false;
  var tabId = sender && sender.tab ? sender.tab.id : message.tabId;
  if (typeof tabId === 'number' && sender && sender.tab && sender.tab.url && /crunchyroll\.com/i.test(sender.tab.url)) {
    crunchyrollTabs.add(tabId);
  }

  if (message.type === MSG.SUB_URL_DISCOVERED) {
    if (typeof tabId !== 'number' || !message.url) {
      sendResponse({ ok: false });
      return false;
    }
    var ust = getOrCreateTabState(tabId);
    if (ust.seenSubUrls[message.url]) {
      sendResponse({ ok: true, deduped: true });
      return false;
    }
    ust.seenSubUrls[message.url] = Date.now();
    fetchAndBroadcastTrack(
      tabId,
      { url: message.url, language: message.sourceLang || guessLangFromSubUrl(message.url) || 'en-US', format: '' },
      'worker'
    ).then(sendResponse);
    return true;
  }

  if (message.type === MSG.REQUEST_CURRENT_SUBTITLE) {
    if (typeof tabId !== 'number') {
      sendResponse({ ok: false });
      return false;
    }
    var curState = tabState.get(tabId);
    if (curState && curState.lastSubtitlePayload) {
      sendResponse({ ok: true, payload: curState.lastSubtitlePayload });
    } else {
      sendResponse({ ok: true, payload: null });
    }
    return false;
  }

  if (message.type === MSG.TRACKS_DISCOVERED) {
    if (typeof tabId !== 'number') {
      sendResponse({ ok: false });
      return false;
    }
    var st = getOrCreateTabState(tabId);
    var incomingMedia = message.mediaId || '';
    var incomingAudio = message.audioLocale || '';
    // Authoritative playback API response: replace track list cleanly when episode/audio changes
    if (incomingMedia && st.mediaKey && incomingMedia !== st.mediaKey) {
      resetTabEpisodeState(tabId, st.watchEpisodeId);
      st = getOrCreateTabState(tabId);
    }
    if (incomingMedia) st.mediaKey = incomingMedia;
    if (incomingAudio) st.audioLocale = incomingAudio;
    st.tracks = mergeTracks([], message.tracks || []);
    st.updatedAt = Date.now();

    CRH.Storage.loadSettings().then(function (settings) {
      var best = pickBestTrack(st.tracks, settings.preferredSourceLang, st.audioLocale);
      if (best && (best.url !== st.activeTrackUrl || st.captureMethod !== 'api')) {
        fetchAndBroadcastTrack(tabId, best, 'api').then(sendResponse);
      } else {
        sendResponse({ ok: true, tracks: st.tracks.length });
      }
    });
    return true;
  }

  if (message.type === MSG.RAW_SUBTITLE_CAPTURED) {
    if (typeof tabId !== 'number' || !message.rawText) {
      sendResponse({ ok: false });
      return false;
    }
    var rawText = String(message.rawText);
    var fmt = Parser.detectFormat(rawText);
    if (fmt === 'unknown') {
      sendResponse({ ok: false, reason: 'unknown format' });
      return false;
    }
    var rawHash = Defaults.hashString(rawText.slice(0, 2000) + '|' + rawText.length);
    var rst = getOrCreateTabState(tabId);
    if (rst.rawHash === rawHash) {
      sendResponse({ ok: true, deduped: true });
      return false;
    }
    rst.rawHash = rawHash;
    rst.format = fmt;
    rst.activeTrackUrl = message.url || rst.activeTrackUrl;
    rst.activeTrackLang = message.sourceLang || rst.activeTrackLang || 'en-US';
    rst.captureMethod = 'hook';
    rst.updatedAt = Date.now();

    var hookPayload = {
      rawText: rawText,
      format: fmt,
      sourceLang: rst.activeTrackLang,
      url: rst.activeTrackUrl,
      label: formatTrackLabel(rst.activeTrackLang, fmt),
      rawHash: rawHash,
      captureMethod: 'hook'
    };
    rst.lastSubtitlePayload = hookPayload;
    broadcastSubtitleData(tabId, hookPayload);
    sendResponse({ ok: true, format: fmt });
    return false;
  }

  if (message.type === MSG.TRANSLATE_BATCH) {
    CRH.Storage.loadSettings().then(function (settings) {
      return translateBatch(message.texts || [], settings, message.sourceLang || 'en-US', message.genders || []);
    }).then(function (res) {
      if (typeof tabId === 'number') {
        var tst = getOrCreateTabState(tabId);
        tst.engineUsed = res.engineUsed || '';
        tst.lastError = '';
      }
      sendResponse({ ok: true, translations: res.translations, okFlags: res.okFlags, engineUsed: res.engineUsed });
    }).catch(function (err) {
      var errMsg = String(err && err.message ? err.message : err);
      if (typeof tabId === 'number') {
        getOrCreateTabState(tabId).lastError = errMsg;
      }
      sendResponse({ ok: false, error: errMsg });
    });
    return true;
  }

  if (message.type === MSG.TEST_TRANSLATE) {
    var testSettings = message.settings ? Promise.resolve(message.settings) : CRH.Storage.loadSettings();
    testSettings.then(function (settings) {
      return translateBatch([String(message.text || '')], settings, message.sourceLang || 'en-US');
    }).then(function (res) {
      sendResponse({
        ok: true,
        output: res.translations[0] || '',
        engineUsed: res.engineUsed
      });
    }).catch(function (err) {
      sendResponse({ ok: false, error: String(err && err.message ? err.message : err) });
    });
    return true;
  }

  if (message.type === MSG.GET_TAB_STATE) {
    var targetTab = typeof message.tabId === 'number' ? message.tabId : tabId;
    var info = typeof targetTab === 'number' ? tabState.get(targetTab) : null;
    sendResponse({
      ok: true,
      state: info || {
        tracks: [],
        activeTrackUrl: '',
        activeTrackLang: '',
        format: '',
        cueCount: 0,
        translatedCount: 0,
        speed: 1.0,
        videoFound: false,
        lastError: ''
      }
    });
    return false;
  }

  if (message.type === MSG.SELECT_TRACK) {
    var selectTabId = message.tabId;
    var trackUrl = message.url;
    if (typeof selectTabId !== 'number' || !trackUrl) {
      sendResponse({ ok: false });
      return false;
    }
    var sst = getOrCreateTabState(selectTabId);
    var found = null;
    for (var k = 0; k < sst.tracks.length; k++) {
      if (sst.tracks[k].url === trackUrl) {
        found = sst.tracks[k];
        break;
      }
    }
    if (!found) {
      found = { url: trackUrl, language: message.language || 'en-US', format: '' };
    }
    fetchAndBroadcastTrack(selectTabId, found).then(sendResponse);
    return true;
  }

  if (message.type === MSG.PLAYER_STATE_UPDATE) {
    if (typeof tabId === 'number') {
      var pst = getOrCreateTabState(tabId);
      if (typeof message.cueCount === 'number') pst.cueCount = message.cueCount;
      if (typeof message.translatedCount === 'number') pst.translatedCount = message.translatedCount;
      if (typeof message.speed === 'number') pst.speed = message.speed;
      if (typeof message.videoFound === 'boolean') pst.videoFound = message.videoFound;
      pst.updatedAt = Date.now();
    }
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === MSG.CLEAR_CACHE) {
    memCache.clear();
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.remove([CACHE_KEY], function () {
        sendResponse({ ok: true });
      });
      return true;
    }
    sendResponse({ ok: true });
    return false;
  }

  return false;
});

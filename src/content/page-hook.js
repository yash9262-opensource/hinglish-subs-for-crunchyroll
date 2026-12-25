/*
 * MAIN-world hook (runs before Crunchyroll's own scripts).
 * 1. Reads subtitle/caption track URLs + audioLocale + mediaId ONLY from actual Crunchyroll
 *    playback/player API responses (never catalog/up-next/thumbnail endpoints!).
 * 2. Removes subtitles / captions / hard-subs from the playback API response the player sees,
 *    so Crunchyroll never draws its own English subtitles. Our overlay shows Hinglish instead.
 * 3. If the player still downloads a subtitle file, hands the real file to the extension and
 *    gives the player an empty subtitle file.
 */
(function () {
  'use strict';

  if (window.__CRH_HOOKED__) return;
  window.__CRH_HOOKED__ = true;

  var TAG = 'cr-hinglish-hook';
  var EMPTY_ASS = '[Script Info]\nScriptType: v4.00+\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
  var EMPTY_VTT = 'WEBVTT\n\n';
  var THUMB_RE = /thumb|sprite|storyboard|preview|chapter|bif/i;
  var NON_PLAYBACK_RE = /\/content\/v2\/cms\/objects|\/up_next|\/discover|\/browse|\/search|\/recommendations|\/series\/|\/seasons\/|\/episodes\b|\/history\b|\/watchlist\b/i;
  var PLAYBACK_API_RE = /cr-play-service|crunchyrollsvc\.com\/.*\/play|\/playback\/v\d|\/avplay|\/v1\/[a-z0-9]{6,14}\/.*play/i;

  var lastTracksPayload = null;
  var lastRawPayload = null;
  var lastPageUrl = location.href;

  function checkPageReset() {
    if (location.href !== lastPageUrl) {
      lastPageUrl = location.href;
      lastTracksPayload = null;
      lastRawPayload = null;
    }
  }

  function isActive() {
    try {
      if (document.documentElement && document.documentElement.getAttribute('data-crh-off') === '1') {
        return false;
      }
    } catch (e) { /* ignore */ }
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('__crh_enabled') === '0') {
        return false;
      }
    } catch (e) { /* ignore */ }
    return true;
  }

  function post(payload) {
    try {
      payload.source = TAG;
      if (payload.type === 'TRACKS') lastTracksPayload = payload;
      if (payload.type === 'RAW_SUBTITLE') lastRawPayload = payload;
      window.postMessage(payload, '*');
    } catch (e) { /* ignore */ }
  }

  function isSubtitleText(text) {
    if (typeof text !== 'string' || text.length < 20) return false;
    var head = text.replace(/^\uFEFF/, '').trimStart().slice(0, 400);
    if (/#xywh=/i.test(text.slice(0, 2000))) return false;
    return /^\[Script Info\]/i.test(head) || /^WEBVTT/i.test(head) ||
      (/^\[Events\]/im.test(head) && /Dialogue:/i.test(text.slice(0, 4000)));
  }

  function langFromUrl(url) {
    var m = String(url || '').match(/[/_.-]([a-z]{2}-[A-Z]{2}|es-419)[/_.-]/);
    return m ? m[1] : '';
  }

  function isPlaybackApiUrl(url) {
    var u = String(url || '');
    if (!u) return false;
    if (NON_PLAYBACK_RE.test(u)) return false;
    return PLAYBACK_API_RE.test(u);
  }

  function extractMediaId(url, data) {
    if (data && typeof data === 'object') {
      if (typeof data.mediaId === 'string' && data.mediaId) return data.mediaId;
      if (typeof data.contentId === 'string' && data.contentId) return data.contentId;
      if (typeof data.guid === 'string' && data.guid) return data.guid;
      if (data.media && typeof data.media.id === 'string' && data.media.id) return data.media.id;
    }
    var m = String(url || '').match(/\/(?:playback\/v\d+|v1|play)\/([A-Z0-9]{8,14})(?:\/|\?|$)/i);
    return m ? m[1] : '';
  }

  function extractAudioLocale(data) {
    if (!data || typeof data !== 'object') return '';
    if (typeof data.audioLocale === 'string' && data.audioLocale) return data.audioLocale;
    if (typeof data.audio_locale === 'string' && data.audio_locale) return data.audio_locale;
    if (data.media && typeof data.media.audioLocale === 'string') return data.media.audioLocale;
    return '';
  }

  var SKIP_RECURSE_KEYS = {
    versions: true, hardSubs: true, hard_subs: true, streams: true,
    thumbnails: true, bifs: true, chapters: true, upNext: true,
    up_next: true, subtitles: true, captions: true, closedCaptions: true
  };

  // Collect ONLY active episode's subtitles & captions (never other dub versions or catalogs)
  function collectTracks(obj, out, depth) {
    if (!obj || typeof obj !== 'object' || depth > 5) return;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length && i < 40; i++) collectTracks(obj[i], out, depth + 1);
      return;
    }

    var mapKeys = [
      { key: 'subtitles', kind: 'subtitle' },
      { key: 'captions', kind: 'caption' },
      { key: 'closedCaptions', kind: 'caption' }
    ];

    for (var m = 0; m < mapKeys.length; m++) {
      var spec = mapKeys[m];
      var subs = obj[spec.key];
      if (!subs || typeof subs !== 'object') continue;
      var list = Array.isArray(subs) ? subs : Object.keys(subs).map(function (k) {
        var v = subs[k];
        if (v && typeof v === 'object' && !v.language && !v.locale) v = Object.assign({ locale: k }, v);
        return v;
      });
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (!t || typeof t.url !== 'string' || !/^https?:\/\//i.test(t.url)) continue;
        var lang = String(t.language || t.locale || t.lang || langFromUrl(t.url) || 'und');
        if (lang.toLowerCase() === 'none') continue;
        if (THUMB_RE.test(t.url)) continue;
        out.push({
          url: t.url,
          language: lang,
          format: t.format || '',
          kind: spec.kind
        });
      }
    }

    var keys = Object.keys(obj);
    for (var k = 0; k < keys.length && k < 40; k++) {
      var key = keys[k];
      if (SKIP_RECURSE_KEYS[key]) continue;
      var val = obj[key];
      if (val && typeof val === 'object') collectTracks(val, out, depth + 1);
    }
  }

  // Remove subtitles / captions / hard-subs so the native player draws nothing
  function stripSubs(obj, depth) {
    var changed = false;
    if (!obj || typeof obj !== 'object' || depth > 5) return false;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length && i < 40; i++) {
        if (stripSubs(obj[i], depth + 1)) changed = true;
      }
      return changed;
    }
    ['subtitles', 'captions', 'closedCaptions', 'hardSubs', 'hard_subs'].forEach(function (key) {
      var v = obj[key];
      if (v && typeof v === 'object') {
        var hasContent = Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0;
        if (hasContent) {
          obj[key] = Array.isArray(v) ? [] : {};
          changed = true;
        }
      }
    });
    var keys = Object.keys(obj);
    for (var k = 0; k < keys.length && k < 40; k++) {
      var key = keys[k];
      if (key === 'versions' || key === 'streams' || key === 'thumbnails' || key === 'bifs' || key === 'chapters') continue;
      var val = obj[key];
      if (val && typeof val === 'object' && stripSubs(val, depth + 1)) changed = true;
    }
    return changed;
  }

  function handleBody(url, text) {
    checkPageReset();
    if (typeof text !== 'string' || !text) return null;
    if (THUMB_RE.test(String(url || ''))) return null;
    var trimmed = text.trimStart();

    // Subtitle file downloaded directly by the native player
    if (isSubtitleText(trimmed)) {
      post({ type: 'RAW_SUBTITLE', url: url || '', text: text, sourceLang: langFromUrl(url) });
      if (!isActive()) return null;
      return /^WEBVTT/i.test(trimmed) ? EMPTY_VTT : EMPTY_ASS;
    }

    // ONLY parse & strip JSON from actual Crunchyroll playback APIs
    if (!isPlaybackApiUrl(url)) return null;

    var c = trimmed.charAt(0);
    if (c !== '{' && c !== '[') return null;
    if (text.indexOf('"subtitles"') === -1 && text.indexOf('"captions"') === -1 &&
        text.indexOf('"hardSubs"') === -1 && text.indexOf('"hard_subs"') === -1) {
      return null;
    }
    var data;
    try { data = JSON.parse(trimmed); } catch (e) { return null; }

    var tracks = [];
    collectTracks(data, tracks, 0);
    if (tracks.length) {
      post({
        type: 'TRACKS',
        tracks: tracks,
        mediaId: extractMediaId(url, data),
        audioLocale: extractAudioLocale(data),
        sourceUrl: url || ''
      });
    }
    if (!isActive() || !tracks.length) return null;
    if (stripSubs(data, 0)) {
      try { return JSON.stringify(data); } catch (e) { return null; }
    }
    return null;
  }

  function isRelevantUrl(url) {
    var u = String(url || '').toLowerCase();
    if (!u) return false;
    if (THUMB_RE.test(u)) return false;
    if (NON_PLAYBACK_RE.test(u)) return false;
    if (/\.(mp4|m4s|m4a|ts|m3u8|mpd|js|css|png|jpe?g|webp|gif|svg|woff2?|wasm)(\?|$)/.test(u)) return false;
    return isPlaybackApiUrl(u) || /\.(ass|vtt|srt)(\?|$)/.test(u) || u.indexOf('/subtitles') !== -1 || u.indexOf('vrv.co') !== -1;
  }

  // ---- fetch ----
  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch;
    window.fetch = function (input) {
      var reqUrl = '';
      try { reqUrl = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) { /* ignore */ }
      var p = origFetch.apply(this, arguments);
      if (!isRelevantUrl(reqUrl)) return p;

      return p.then(function (response) {
        try {
          if (!response || !response.ok || typeof response.clone !== 'function') return response;
          var ct = ((response.headers && response.headers.get('content-type')) || '').toLowerCase();
          if (/video|audio|image|octet-stream|font|javascript|mpegurl|dash/.test(ct)) return response;

          return response.clone().text().then(function (text) {
            var replacement = handleBody(response.url || reqUrl, text);
            if (replacement === null) return response;
            var newResp = new Response(replacement, {
              status: response.status,
              statusText: response.statusText,
              headers: response.headers
            });
            try { Object.defineProperty(newResp, 'url', { value: response.url }); } catch (e) { /* ignore */ }
            return newResp;
          }).catch(function () { return response; });
        } catch (e) {
          return response;
        }
      });
    };
  }

  // ---- XMLHttpRequest ----
  if (typeof window.XMLHttpRequest === 'function') {
    var XHR = XMLHttpRequest.prototype;
    var origOpen = XHR.open;
    var textDesc = Object.getOwnPropertyDescriptor(XHR, 'responseText');
    var respDesc = Object.getOwnPropertyDescriptor(XHR, 'response');

    XHR.open = function (method, url) {
      try { this.__crhUrl = String(url || ''); } catch (e) { /* ignore */ }
      return origOpen.apply(this, arguments);
    };

    function patchedBody(xhr) {
      if (xhr.__crhDone) return xhr.__crhBody;
      xhr.__crhDone = true;
      xhr.__crhBody = null;
      try {
        var raw = textDesc.get.call(xhr);
        xhr.__crhBody = handleBody(xhr.responseURL || xhr.__crhUrl, raw);
      } catch (e) { /* ignore */ }
      return xhr.__crhBody;
    }

    if (textDesc && textDesc.get) {
      Object.defineProperty(XHR, 'responseText', {
        configurable: true,
        get: function () {
          var raw = textDesc.get.call(this);
          if (this.readyState !== 4 || !isRelevantUrl(this.responseURL || this.__crhUrl)) return raw;
          var rep = patchedBody(this);
          return rep === null ? raw : rep;
        }
      });
    }

    if (respDesc && respDesc.get) {
      Object.defineProperty(XHR, 'response', {
        configurable: true,
        get: function () {
          var raw = respDesc.get.call(this);
          if (this.readyState !== 4 || !isRelevantUrl(this.responseURL || this.__crhUrl)) return raw;
          var rt = this.responseType;
          if (rt === '' || rt === 'text') {
            var rep = patchedBody(this);
            return rep === null ? raw : rep;
          }
          if (rt === 'json' && raw && typeof raw === 'object') {
            try {
              var asText = JSON.stringify(raw);
              var repJson = handleBody(this.responseURL || this.__crhUrl, asText);
              return repJson === null ? raw : JSON.parse(repJson);
            } catch (e) { return raw; }
          }
          return raw;
        }
      });
    }
  }

  // ---- Subtitle worker (SubtitlesOctopus / JASSUB) ----
  if (typeof window.Worker === 'function' && window.Worker.prototype && window.Worker.prototype.postMessage) {
    var origPost = window.Worker.prototype.postMessage;
    window.Worker.prototype.postMessage = function (msg) {
      try {
        if (msg && typeof msg === 'object') {
          var url = typeof msg.subUrl === 'string' ? msg.subUrl
            : (msg.target === 'set-track-by-url' && typeof msg.url === 'string') ? msg.url : '';
          if (url && /^https?:\/\//i.test(url) && !THUMB_RE.test(url)) {
            post({ type: 'SUB_URL', url: url, sourceLang: langFromUrl(url) });
          }
          var content = typeof msg.subContent === 'string' ? msg.subContent
            : (msg.target === 'set-track' && typeof msg.content === 'string') ? msg.content : '';
          if (content && isSubtitleText(content)) {
            post({ type: 'RAW_SUBTITLE', url: 'worker', text: content, sourceLang: '' });
            if (isActive()) {
              if (typeof msg.subContent === 'string') msg.subContent = EMPTY_ASS;
              if (typeof msg.content === 'string') msg.content = EMPTY_ASS;
            }
          }
        }
      } catch (e) { /* never break the player */ }
      return origPost.apply(this, arguments);
    };
  }

  // ---- Replay buffered payloads when content script finishes loading, & sniff Vilos postMessage ----
  window.addEventListener('message', function (ev) {
    try {
      checkPageReset();
      var d = ev && ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.source === 'cr-hinglish-content' && d.type === 'READY') {
        if (lastTracksPayload) window.postMessage(lastTracksPayload, '*');
        if (lastRawPayload) window.postMessage(lastRawPayload, '*');
        return;
      }
      if (d.source === TAG) return;
      if (d.vilosConfig || (d.payload && d.payload.vilosConfig)) {
        var found = [];
        collectTracks(d, found, 0);
        if (found.length) {
          post({
            type: 'TRACKS',
            tracks: found,
            mediaId: extractMediaId('', d.vilosConfig || d),
            audioLocale: extractAudioLocale(d.vilosConfig || d),
            sourceUrl: 'vilos-postmessage'
          });
        }
      }
    } catch (e) { /* ignore */ }
  });
})();

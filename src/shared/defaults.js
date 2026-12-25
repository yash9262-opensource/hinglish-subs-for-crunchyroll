(function (root) {
  'use strict';

  var CRH = root.CRH = root.CRH || {};

  var DEFAULT_SETTINGS = {
    enabled: true,
    displayMode: 'hinglish', // 'hinglish' | 'dual' | 'original'
    stylePreset: 'animeacademy', // 'animeacademy' | 'casual' | 'clean_hindi'
    hideNativeSubs: true,
    showTopSigns: true,
    preferredSourceLang: 'auto', // 'auto' | 'en-US' | 'hi-IN' | locale string
    subtitleOffsetMs: 0,
    playbackSpeed: 1.0,
    rememberSpeed: true,
    preservesPitch: true,
    showPlayerHud: true,
    fontSize: 26,
    fontFamily: 'anime', // 'anime' | 'sans' | 'rounded' | 'classic'
    primaryColor: '#FFFFFF',
    secondaryColor: '#FFD166',
    bgStyle: 'transparent', // 'transparent' | 'black' | 'white'
    bgOpacity: 0.6,
    textStroke: true,
    bottomOffsetPct: 8,
    engine: 'free', // 'free' | 'gemini' | 'openai'
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    openaiBaseUrl: 'https://api.openai.com/v1',
    openaiApiKey: '',
    openaiModel: 'gpt-4o-mini',
    customGlossary: [] // [{ source, target, keepOriginal }]
  };

  var MSG = {
    TRACKS_DISCOVERED: 'CRH_TRACKS_DISCOVERED',
    RAW_SUBTITLE_CAPTURED: 'CRH_RAW_SUBTITLE_CAPTURED',
    SUB_URL_DISCOVERED: 'CRH_SUB_URL_DISCOVERED',
    REQUEST_CURRENT_SUBTITLE: 'CRH_REQUEST_CURRENT_SUBTITLE',
    RESCAN_SUBTITLES: 'CRH_RESCAN_SUBTITLES',
    EPISODE_CHANGED: 'CRH_EPISODE_CHANGED',
    SUBTITLE_DATA: 'CRH_SUBTITLE_DATA',
    TRANSLATE_BATCH: 'CRH_TRANSLATE_BATCH',
    TEST_TRANSLATE: 'CRH_TEST_TRANSLATE',
    GET_TAB_STATE: 'CRH_GET_TAB_STATE',
    SELECT_TRACK: 'CRH_SELECT_TRACK',
    SETTINGS_UPDATED: 'CRH_SETTINGS_UPDATED',
    SET_SPEED: 'CRH_SET_SPEED',
    PLAYER_STATE_UPDATE: 'CRH_PLAYER_STATE_UPDATE',
    CLEAR_CACHE: 'CRH_CLEAR_CACHE'
  };

  var SPEED_PRESETS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0];

  var FONT_FAMILIES = {
    anime: '"Trebuchet MS", "Segoe UI", "Roboto", "Helvetica Neue", Arial, sans-serif',
    sans: '"Inter", "Segoe UI", "Roboto", "Helvetica Neue", Arial, sans-serif',
    rounded: '"Nunito", "Quicksand", "Arial Rounded MT Bold", "Segoe UI", sans-serif',
    classic: '"Verdana", "Tahoma", "Helvetica", Arial, sans-serif'
  };

  var STORAGE_KEY = 'crh_settings_v1';
  var CACHE_STORAGE_KEY = 'crh_translation_cache_v3';

  function clamp(num, min, max, fallback) {
    var n = Number(num);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function mergeSettings(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var out = {};
    var keys = Object.keys(DEFAULT_SETTINGS);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      out[k] = src[k] !== undefined ? src[k] : DEFAULT_SETTINGS[k];
    }

    out.enabled = Boolean(out.enabled);
    if (out.displayMode !== 'hinglish' && out.displayMode !== 'dual' && out.displayMode !== 'original') {
      out.displayMode = DEFAULT_SETTINGS.displayMode;
    }
    if (out.stylePreset !== 'animeacademy' && out.stylePreset !== 'casual' && out.stylePreset !== 'clean_hindi') {
      out.stylePreset = DEFAULT_SETTINGS.stylePreset;
    }
    out.hideNativeSubs = Boolean(out.hideNativeSubs);
    out.showTopSigns = Boolean(out.showTopSigns);
    out.rememberSpeed = Boolean(out.rememberSpeed);
    out.preservesPitch = Boolean(out.preservesPitch);
    out.showPlayerHud = Boolean(out.showPlayerHud);
    out.textStroke = Boolean(out.textStroke);

    if (out.bgStyle !== 'transparent' && out.bgStyle !== 'black' && out.bgStyle !== 'white') {
      out.bgStyle = DEFAULT_SETTINGS.bgStyle;
    }
    out.subtitleOffsetMs = Math.round(clamp(out.subtitleOffsetMs, -15000, 15000, 0));
    out.playbackSpeed = Math.round(clamp(out.playbackSpeed, 0.25, 4.0, 1.0) * 100) / 100;
    out.fontSize = Math.round(clamp(out.fontSize, 14, 48, 26));
    out.bgOpacity = Math.round(clamp(out.bgOpacity, 0, 0.95, 0.6) * 100) / 100;
    out.bottomOffsetPct = Math.round(clamp(out.bottomOffsetPct, 2, 40, 8));

    if (!FONT_FAMILIES[out.fontFamily]) {
      out.fontFamily = DEFAULT_SETTINGS.fontFamily;
    }
    if (out.engine !== 'free' && out.engine !== 'gemini' && out.engine !== 'openai') {
      out.engine = 'free';
    }
    out.geminiApiKey = typeof out.geminiApiKey === 'string' ? out.geminiApiKey.trim() : '';
    out.geminiModel = typeof out.geminiModel === 'string' && out.geminiModel.trim()
      ? out.geminiModel.trim()
      : DEFAULT_SETTINGS.geminiModel;
    out.openaiBaseUrl = typeof out.openaiBaseUrl === 'string' && out.openaiBaseUrl.trim()
      ? out.openaiBaseUrl.trim().replace(/\/+$/, '')
      : DEFAULT_SETTINGS.openaiBaseUrl;
    out.openaiApiKey = typeof out.openaiApiKey === 'string' ? out.openaiApiKey.trim() : '';
    out.openaiModel = typeof out.openaiModel === 'string' && out.openaiModel.trim()
      ? out.openaiModel.trim()
      : DEFAULT_SETTINGS.openaiModel;

    if (!Array.isArray(out.customGlossary)) {
      out.customGlossary = [];
    } else {
      out.customGlossary = out.customGlossary
        .filter(function (entry) {
          return entry && typeof entry.source === 'string' && entry.source.trim().length > 0;
        })
        .map(function (entry) {
          return {
            source: entry.source.trim(),
            target: typeof entry.target === 'string' ? entry.target.trim() : '',
            keepOriginal: Boolean(entry.keepOriginal)
          };
        });
    }

    return out;
  }

  function formatSpeed(speed) {
    var s = clamp(speed, 0.25, 4.0, 1.0);
    var rounded = Math.round(s * 100) / 100;
    return rounded.toFixed(2).replace(/\.?0+$/, '') + 'x';
  }

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && (chrome.storage.sync || chrome.storage.local);
  }

  function getStorageArea() {
    if (!hasChromeStorage()) return null;
    return chrome.storage.sync || chrome.storage.local;
  }

  function loadSettings() {
    return new Promise(function (resolve) {
      var area = getStorageArea();
      if (!area) {
        resolve(mergeSettings({}));
        return;
      }
      try {
        area.get([STORAGE_KEY], function (res) {
          if (chrome.runtime && chrome.runtime.lastError && chrome.storage.local && area !== chrome.storage.local) {
            chrome.storage.local.get([STORAGE_KEY], function (localRes) {
              resolve(mergeSettings(localRes && localRes[STORAGE_KEY]));
            });
            return;
          }
          resolve(mergeSettings(res && res[STORAGE_KEY]));
        });
      } catch (e) {
        resolve(mergeSettings({}));
      }
    });
  }

  function saveSettings(partial) {
    return loadSettings().then(function (current) {
      var next = mergeSettings(Object.assign({}, current, partial || {}));
      return new Promise(function (resolve) {
        var area = getStorageArea();
        if (!area) {
          resolve(next);
          return;
        }
        var payload = {};
        payload[STORAGE_KEY] = next;
        try {
          area.set(payload, function () {
            if (chrome.runtime && chrome.runtime.lastError && chrome.storage.local && area !== chrome.storage.local) {
              chrome.storage.local.set(payload, function () {
                resolve(next);
              });
              return;
            }
            resolve(next);
          });
        } catch (e) {
          resolve(next);
        }
      });
    });
  }

  function hashString(str) {
    var h = 2166136261;
    var s = String(str || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  CRH.Defaults = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    SPEED_PRESETS: SPEED_PRESETS,
    FONT_FAMILIES: FONT_FAMILIES,
    STORAGE_KEY: STORAGE_KEY,
    CACHE_STORAGE_KEY: CACHE_STORAGE_KEY,
    mergeSettings: mergeSettings,
    clamp: clamp,
    formatSpeed: formatSpeed,
    hashString: hashString
  };

  CRH.MSG = MSG;

  CRH.Storage = {
    loadSettings: loadSettings,
    saveSettings: saveSettings
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Defaults: CRH.Defaults, MSG: CRH.MSG, Storage: CRH.Storage };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

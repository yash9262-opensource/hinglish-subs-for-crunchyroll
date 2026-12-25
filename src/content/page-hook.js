/*
 * MAIN-world hook (runs before Crunchyroll's own scripts).
 * 1. Reads subtitle track URLs from Crunchyroll's playback API and sends them to the extension.
 * 2. Removes subtitles / hard-subs from the API response the player sees, so Crunchyroll
 *    never draws its own English subtitles. Our overlay shows Hinglish instead.
 * 3. If the player still downloads a subtitle file, we hand the real file to the extension
 *    and give the player an empty subtitle file.
 * When Hinglish is switched OFF in the popup, the content script sets data-crh-off="1"
 * on <html>, and this hook stops changing anything (after a page reload).
 */
(function () {
  'use strict';

  if (window.__CRH_HOOKED__) return;
  window.__CRH_HOOKED__ = true;

  var TAG = 'cr-hinglish-hook';
  var EMPTY_ASS = '[Script Info]\nScriptType: v4.00+\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
  var EMPTY_VTT = 'WEBVTT\n\n';
  var lastTracksPayload = null;
  var lastRawPayload = null;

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
    return /^\[Script Info\]/i.test(head) || /^WEBVTT/i.test(head) ||
      (/^\[Events\]/im.test(head) && /Dialogue:/i.test(text.slice(0, 4000)));
  }

  function langFromUrl(url) {
    var m = String(url || '').match(/[/_.-]([a-z]{2}-[A-Z]{2}|es-419)[/_.-]/);
    return m ? m[1] : '';
  }

  // ---- Find subtitle tracks inside any JSON payload ----
  function collectTracks(obj, out, depth) {
    if (!obj || typeof obj !== 'object' || depth > 7) return;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length && i < 80; i++) collectTracks(obj[i], out, depth + 1);
      return;
    }
    ['subtitles', 'captions', 'closedCaptions'].forEach(function (key) {
      var subs = obj[key];
      if (!subs || typeof subs !== 'object') return;
      var list = Array.isArray(subs) ? subs : Object.keys(subs).map(function (k) {
        var v = subs[k];
        if (v && typeof v === 'object' && !v.language && !v.locale) v = Object.assign({ locale: k }, v);
        return v;
      });
      list.forEach(function (t) {
        if (t && typeof t.url === 'string' && /^https?:\/\//i.test(t.url)) {
          out.push({
            url: t.url,
            language: t.language || t.locale || t.lang || langFromUrl(t.url) || 'und',
            format: t.format || ''
          });
        }
      });
    });
    var keys = Object.keys(obj);
    for (var k = 0; k < keys.length && k < 60; k++) {
      var val = obj[keys[k]];
      if (val && typeof val === 'object') collectTracks(val, out, depth + 1);
    }
  }

  // ---- Remove subtitles / hardsubs so the native player shows nothing ----
  function stripSubs(obj, depth) {
    var changed = false;
    if (!obj || typeof obj !== 'object' || depth > 7) return false;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length && i < 80; i++) {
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
    for (var k = 0; k < keys.length && k < 60; k++) {
      var val = obj[keys[k]];
      if (val && typeof val === 'object' && stripSubs(val, depth + 1)) changed = true;
    }
    return changed;
  }

  /**
   * Inspect a text body. Returns a replacement body string (or null to keep original).
   */
  function handleBody(url, text) {
    if (typeof text !== 'string' || !text) return null;
    var trimmed = text.trimStart();

    // Subtitle file downloaded by the native player
    if (isSubtitleText(trimmed)) {
      post({ type: 'RAW_SUBTITLE', url: url || '', text: text, sourceLang: langFromUrl(url) });
      if (!isActive()) return null;
      return /^WEBVTT/i.test(trimmed) ? EMPTY_VTT : EMPTY_ASS;
    }

    // JSON payload (playback API etc.)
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
      post({ type: 'TRACKS', tracks: tracks, sourceUrl: url || '' });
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
    if (/\.(mp4|m4s|m4a|ts|m3u8|mpd|js|css|png|jpe?g|webp|gif|svg|woff2?|wasm)(\?|$)/.test(u)) return false;
    return u.indexOf('crunchyroll') !== -1 || u.indexOf('vrv.co') !== -1 ||
      /\.(ass|vtt|srt)(\?|$)/.test(u) || u.indexOf('/subtitles') !== -1 || u.indexOf('/play') !== -1;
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
          if (url && /^https?:\/\//i.test(url)) {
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
      var d = ev && ev.data;
      if (!d || typeof d !== 'object') return;
      if (d.source === 'cr-hinglish-content' && d.type === 'READY') {
        if (lastTracksPayload) window.postMessage(lastTracksPayload, '*');
        if (lastRawPayload) window.postMessage(lastRawPayload, '*');
        return;
      }
      if (d.source === TAG) return;
      if (d.vilosConfig || d.subtitles || (d.payload && d.payload.subtitles)) {
        var found = [];
        collectTracks(d, found, 0);
        if (found.length) {
          post({ type: 'TRACKS', tracks: found, sourceUrl: 'vilos-postmessage' });
        }
      }
    } catch (e) { /* ignore */ }
  });
})();

/* global chrome, CRH */
(function () {
  'use strict';

  var Defaults = CRH.Defaults;
  var MSG = CRH.MSG;

  var SPEED_CHIPS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0];

  var settings = Defaults.mergeSettings({});
  var activeTabId = null;
  var isCrunchyrollTab = false;
  var pollTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function broadcastToTab(msg) {
    if (typeof activeTabId !== 'number') return;
    chrome.tabs.sendMessage(activeTabId, msg, function () {
      void chrome.runtime.lastError;
    });
  }

  function persist(partial) {
    settings = Defaults.mergeSettings(Object.assign({}, settings, partial));
    CRH.Storage.saveSettings(partial).then(function (saved) {
      settings = saved;
      broadcastToTab({ type: MSG.SETTINGS_UPDATED, settings: settings });
      renderUI();
    });
  }

  function setSpeed(val) {
    var clamped = Math.round(Defaults.clamp(val, 0.25, 4.0, 1.0) * 100) / 100;
    settings.playbackSpeed = clamped;
    renderSpeedUI();
    broadcastToTab({ type: MSG.SET_SPEED, speed: clamped });
    CRH.Storage.saveSettings({ playbackSpeed: clamped });
  }

  function bgPresetPatch(nextStyle) {
    if (nextStyle === 'white') {
      return {
        bgStyle: 'white',
        bgOpacity: 0.85,
        textStroke: false,
        primaryColor: '#111827'
      };
    }
    if (nextStyle === 'black') {
      return {
        bgStyle: 'black',
        bgOpacity: 0.65,
        textStroke: true,
        primaryColor: '#FFFFFF'
      };
    }
    return {
      bgStyle: 'transparent',
      textStroke: true,
      primaryColor: '#FFFFFF'
    };
  }

  function renderSpeedUI() {
    $('speedDisplay').textContent = Defaults.formatSpeed(settings.playbackSpeed);
    $('speedSlider').value = String(settings.playbackSpeed);
    document.querySelectorAll('.preset-btn').forEach(function (btn) {
      var val = parseFloat(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(val - settings.playbackSpeed) < 0.01);
    });
  }

  function renderPreview() {
    var cue = $('previewCue');
    var bg = settings.bgStyle || 'transparent';
    if (bg === 'white') {
      cue.style.background = 'rgba(255,255,255,0.88)';
      cue.style.color = '#111827';
      cue.style.textShadow = 'none';
      cue.style.boxShadow = '0 3px 10px rgba(0,0,0,0.35)';
    } else if (bg === 'black') {
      cue.style.background = 'rgba(8,10,14,0.68)';
      cue.style.color = '#FFFFFF';
      cue.style.textShadow = '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000';
      cue.style.boxShadow = 'none';
    } else {
      cue.style.background = 'transparent';
      cue.style.color = '#FFFFFF';
      cue.style.textShadow = '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 2px 5px #000';
      cue.style.boxShadow = 'none';
    }
    cue.style.fontSize = Math.max(11, Math.min(22, Math.round(settings.fontSize * 0.56))) + 'px';
  }

  function renderUI() {
    $('enabledToggle').checked = settings.enabled;
    $('enabledHint').textContent = settings.enabled
      ? 'ON: Sirf Hinglish dikhega (English hidden)'
      : 'OFF: Original English subtitles';

    $('fontSize').value = String(settings.fontSize);
    $('sizeVal').textContent = settings.fontSize + 'px';

    document.querySelectorAll('#bgStyleGroup .seg-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.value === (settings.bgStyle || 'transparent'));
    });

    renderPreview();
    renderSpeedUI();
  }

  function updateTabStatus() {
    if (typeof activeTabId !== 'number') return;
    chrome.runtime.sendMessage({ type: MSG.GET_TAB_STATE, tabId: activeTabId }, function (res) {
      if (chrome.runtime.lastError || !res || !res.ok) return;
      var st = res.state || {};
      var badge = $('statusBadge');
      var progWrap = $('progressWrap');

      if (!isCrunchyrollTab) {
        badge.className = 'status-badge status-idle';
        badge.textContent = 'Open Crunchyroll';
        progWrap.classList.add('hidden');
        return;
      }

      if (st.cueCount > 0) {
        var pct = Math.min(100, Math.round((st.translatedCount / st.cueCount) * 100));
        badge.className = 'status-badge status-ok';
        badge.textContent = pct >= 100 ? 'Hinglish Ready' : 'Hinglish ' + pct + '%';
        progWrap.classList.remove('hidden');
        $('progressFill').style.width = pct + '%';
        $('progressCount').textContent = st.translatedCount + ' / ' + st.cueCount;
        $('progressLabel').textContent = pct >= 100
          ? 'Episode fully translated'
          : 'Translating in real-time…';
      } else {
        badge.className = 'status-badge status-warn';
        badge.textContent = st.videoFound ? 'Play episode' : 'Crunchyroll Ready';
        progWrap.classList.add('hidden');
      }
    });
  }

  function bindEvents() {
    $('enabledToggle').addEventListener('change', function (e) {
      persist({ enabled: e.target.checked, hideNativeSubs: true, displayMode: 'hinglish' });
    });

    $('fontSize').addEventListener('input', function (e) {
      persist({ fontSize: parseInt(e.target.value, 10) });
    });
    $('sizeMinus').addEventListener('click', function () {
      persist({ fontSize: Math.round(Defaults.clamp(settings.fontSize - 2, 14, 48, 26)) });
    });
    $('sizePlus').addEventListener('click', function () {
      persist({ fontSize: Math.round(Defaults.clamp(settings.fontSize + 2, 14, 48, 26)) });
    });

    document.querySelectorAll('#bgStyleGroup .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        persist(bgPresetPatch(btn.dataset.value));
      });
    });

    var grid = $('speedPresets');
    SPEED_CHIPS.forEach(function (preset) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset-btn';
      b.dataset.speed = String(preset);
      b.textContent = Defaults.formatSpeed(preset);
      b.addEventListener('click', function () { setSpeed(preset); });
      grid.appendChild(b);
    });

    $('speedMinus').addEventListener('click', function () {
      setSpeed(settings.playbackSpeed - 0.25);
    });
    $('speedReset').addEventListener('click', function () {
      setSpeed(1.0);
    });
    $('speedPlus').addEventListener('click', function () {
      setSpeed(settings.playbackSpeed + 0.25);
    });
    $('speedSlider').addEventListener('input', function (e) {
      setSpeed(parseFloat(e.target.value));
    });
  }

  function init() {
    bindEvents();

    CRH.Storage.loadSettings().then(function (loaded) {
      settings = loaded;
      renderUI();
    });

    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        var tab = tabs && tabs[0];
        if (tab) {
          activeTabId = tab.id;
          isCrunchyrollTab = Boolean(tab.url && /crunchyroll\.com/i.test(tab.url));
        }
        updateTabStatus();
        pollTimer = setInterval(updateTabStatus, 1000);
      });
    }

    window.addEventListener('unload', function () {
      if (pollTimer) clearInterval(pollTimer);
    });
  }

  init();
})();

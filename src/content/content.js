/* global chrome, CRH */
(function () {
  'use strict';

  if (window.__CRH_CONTENT_LOADED__) return;
  window.__CRH_CONTENT_LOADED__ = true;

  var Defaults = CRH.Defaults;
  var MSG = CRH.MSG;
  var Parser = CRH.SubtitleParser;

  var settings = Defaults.mergeSettings({});
  var cues = [];
  var translations = new Map(); // cue.id -> hinglish string
  var pendingIds = new Set();
  var sourceLang = 'en-US';
  var currentRawHash = '';
  var activeVideo = null;
  var containerEl = null;
  var overlayEl = null;
  var topContainerEl = null;
  var bottomContainerEl = null;
  var hudEl = null;
  var hudHiBtn = null;
  var hudStyleBtn = null;
  var styleMenuEl = null;
  var styleSizeSlider = null;
  var styleSizeVal = null;
  var hudSpeedBtn = null;
  var speedMenuEl = null;
  var toastEl = null;
  var toastTimer = null;
  var hudHideTimer = null;
  var rafId = null;
  var lastRenderKey = '';
  var expectedSpeed = 1.0;
  var applyingSpeed = false;
  var activeWorkers = 0;
  var prefetchGeneration = 0;
  var lastReportedCount = -1;
  var lastNativeSubCheck = 0;
  var hiddenTextTracks = new WeakSet();
  var html5TrackFallbackAttached = new WeakSet();
  var videoListenersAttached = new WeakSet();
  var retryCooldownUntil = 0;

  function syncHookEnabledFlag(enabled) {
    try {
      if (document.documentElement) {
        document.documentElement.setAttribute('data-crh-off', enabled ? '0' : '1');
      }
    } catch (e) { /* ignore */ }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('__crh_enabled', enabled ? '1' : '0');
      }
    } catch (e) { /* ignore */ }
  }

  // --- Safe messaging ---
  function sendBg(msg, cb) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(msg, function (res) {
          if (chrome.runtime.lastError) {
            if (cb) cb(null);
            return;
          }
          if (cb) cb(res);
        });
      }
    } catch (e) {
      if (cb) cb(null);
    }
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('crh-toast-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove('crh-toast-visible');
    }, 1350);
  }

  function reportPlayerState() {
    sendBg({
      type: MSG.PLAYER_STATE_UPDATE,
      cueCount: cues.length,
      translatedCount: translations.size,
      speed: expectedSpeed,
      videoFound: Boolean(activeVideo)
    });
  }

  function requestCurrentSubtitle() {
    sendBg({ type: MSG.REQUEST_CURRENT_SUBTITLE }, function (res) {
      if (res && res.ok && res.payload && res.payload.rawText) {
        loadSubtitleData(res.payload);
      }
    });
  }

  // --- MAIN world page-hook bridge ---
  window.addEventListener('message', function (ev) {
    var d = ev && ev.data;
    if (!d || d.source !== 'cr-hinglish-hook') return;
    if (d.type === 'TRACKS' && Array.isArray(d.tracks) && d.tracks.length > 0) {
      sendBg({
        type: MSG.TRACKS_DISCOVERED,
        tracks: d.tracks,
        mediaId: d.mediaId || '',
        sourceUrl: d.sourceUrl || ''
      });
    } else if (d.type === 'SUB_URL' && typeof d.url === 'string' && /^https?:\/\//i.test(d.url)) {
      sendBg({
        type: MSG.SUB_URL_DISCOVERED,
        url: d.url,
        sourceLang: d.sourceLang || 'en-US'
      });
    } else if (d.type === 'RAW_SUBTITLE' && typeof d.text === 'string' && d.text.length > 20) {
      sendBg({
        type: MSG.RAW_SUBTITLE_CAPTURED,
        url: d.url || '',
        rawText: d.text,
        sourceLang: d.sourceLang || 'en-US'
      });
    }
  });

  function buildBgPresetPatch(nextBgStyle) {
    var patch = { bgStyle: nextBgStyle };
    var curPrim = String(settings.primaryColor || '#FFFFFF').toUpperCase();
    var curSec = String(settings.secondaryColor || '#FFD166').toUpperCase();

    if (nextBgStyle === 'transparent') {
      patch.textStroke = true;
      if (curPrim === '#111827') patch.primaryColor = '#FFFFFF';
      if (curSec === '#374151') patch.secondaryColor = '#FFD166';
    } else if (nextBgStyle === 'black') {
      if (settings.bgOpacity < 0.15) patch.bgOpacity = 0.6;
      patch.textStroke = true;
      if (curPrim === '#111827') patch.primaryColor = '#FFFFFF';
      if (curSec === '#374151') patch.secondaryColor = '#FFD166';
    } else if (nextBgStyle === 'white') {
      if (settings.bgOpacity < 0.25) patch.bgOpacity = 0.85;
      patch.textStroke = false;
      if (curPrim === '#FFFFFF') patch.primaryColor = '#111827';
      if (curSec === '#FFD166') patch.secondaryColor = '#374151';
    }
    return patch;
  }

  function stopVideoInteraction(el) {
    ['click', 'mousedown', 'mouseup', 'dblclick', 'pointerdown'].forEach(function (evName) {
      el.addEventListener(evName, function (e) {
        e.stopPropagation();
      });
    });
  }

  function buildStyleMenu() {
    var wrap = document.createElement('div');
    wrap.className = 'crh-hud-style-wrap';

    hudStyleBtn = document.createElement('button');
    hudStyleBtn.type = 'button';
    hudStyleBtn.className = 'crh-hud-btn';
    hudStyleBtn.title = 'Subtitle Size & Background (Aa)';
    hudStyleBtn.textContent = 'Aa';
    hudStyleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (speedMenuEl) speedMenuEl.classList.remove('crh-open');
      if (styleMenuEl) {
        styleMenuEl.classList.toggle('crh-open');
        if (styleMenuEl.classList.contains('crh-open')) {
          syncHudUI();
          wakeHud();
        }
      }
    });

    styleMenuEl = document.createElement('div');
    styleMenuEl.className = 'crh-style-menu';
    stopVideoInteraction(styleMenuEl);

    var header = document.createElement('div');
    header.className = 'crh-style-header';
    header.textContent = 'Subtitle Style';
    styleMenuEl.appendChild(header);

    // Font Size Row
    var sizeRow = document.createElement('div');
    sizeRow.className = 'crh-style-row';
    var sizeLabelRow = document.createElement('div');
    sizeLabelRow.className = 'crh-style-label-row';
    var sizeLbl = document.createElement('span');
    sizeLbl.textContent = 'Size (Alt - / +)';
    var sizeBtns = document.createElement('div');
    sizeBtns.className = 'crh-style-inline';

    var sizeMinus = document.createElement('button');
    sizeMinus.type = 'button';
    sizeMinus.className = 'crh-style-btn';
    sizeMinus.textContent = 'A−';
    sizeMinus.addEventListener('click', function () {
      var next = Math.round(Defaults.clamp(settings.fontSize - 2, 14, 48, 26));
      updateSettingsLocalAndSave({ fontSize: next });
      showToast('Font Size ' + next + 'px');
    });

    styleSizeVal = document.createElement('span');
    styleSizeVal.className = 'crh-style-val';
    styleSizeVal.textContent = settings.fontSize + 'px';

    var sizePlus = document.createElement('button');
    sizePlus.type = 'button';
    sizePlus.className = 'crh-style-btn';
    sizePlus.textContent = 'A+';
    sizePlus.addEventListener('click', function () {
      var next = Math.round(Defaults.clamp(settings.fontSize + 2, 14, 48, 26));
      updateSettingsLocalAndSave({ fontSize: next });
      showToast('Font Size ' + next + 'px');
    });

    sizeBtns.appendChild(sizeMinus);
    sizeBtns.appendChild(styleSizeVal);
    sizeBtns.appendChild(sizePlus);
    sizeLabelRow.appendChild(sizeLbl);
    sizeLabelRow.appendChild(sizeBtns);

    styleSizeSlider = document.createElement('input');
    styleSizeSlider.type = 'range';
    styleSizeSlider.className = 'crh-style-range';
    styleSizeSlider.min = '14';
    styleSizeSlider.max = '48';
    styleSizeSlider.step = '1';
    styleSizeSlider.value = String(settings.fontSize);
    styleSizeSlider.addEventListener('input', function () {
      updateSettingsLocalAndSave({ fontSize: parseInt(styleSizeSlider.value, 10) });
    });

    sizeRow.appendChild(sizeLabelRow);
    sizeRow.appendChild(styleSizeSlider);
    styleMenuEl.appendChild(sizeRow);

    // Background Style Row
    var bgRow = document.createElement('div');
    bgRow.className = 'crh-style-row';
    var bgLbl = document.createElement('div');
    bgLbl.className = 'crh-style-label-row';
    bgLbl.textContent = 'Background';
    var bgSeg = document.createElement('div');
    bgSeg.className = 'crh-style-seg';
    [
      { id: 'transparent', label: 'Transparent' },
      { id: 'black', label: 'Black' },
      { id: 'white', label: 'White' }
    ].forEach(function (opt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'crh-style-btn';
      btn.dataset.bgStyle = opt.id;
      btn.textContent = opt.label;
      btn.addEventListener('click', function () {
        updateSettingsLocalAndSave(buildBgPresetPatch(opt.id));
        showToast('BG: ' + opt.label);
      });
      bgSeg.appendChild(btn);
    });
    bgRow.appendChild(bgLbl);
    bgRow.appendChild(bgSeg);
    styleMenuEl.appendChild(bgRow);

    wrap.appendChild(hudStyleBtn);
    wrap.appendChild(styleMenuEl);
    return wrap;
  }

  // --- Overlay DOM Construction ---
  function buildOverlay() {
    if (overlayEl) return;

    overlayEl = document.createElement('div');
    overlayEl.className = 'crh-overlay-root';

    topContainerEl = document.createElement('div');
    topContainerEl.className = 'crh-sub-container crh-sub-top';

    bottomContainerEl = document.createElement('div');
    bottomContainerEl.className = 'crh-sub-container crh-sub-bottom';

    toastEl = document.createElement('div');
    toastEl.className = 'crh-toast';

    // Mini HUD
    hudEl = document.createElement('div');
    hudEl.className = 'crh-hud';

    hudHiBtn = document.createElement('button');
    hudHiBtn.type = 'button';
    hudHiBtn.className = 'crh-hud-btn';
    hudHiBtn.title = 'Toggle Hinglish Subtitles (H)';
    hudHiBtn.textContent = 'Hinglish';
    hudHiBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      updateSettingsLocalAndSave({ enabled: !settings.enabled });
      showToast(settings.enabled ? 'Hinglish ON' : 'Original English');
    });

    var divider = document.createElement('div');
    divider.className = 'crh-hud-divider';

    var speedWrap = document.createElement('div');
    speedWrap.className = 'crh-hud-speed-wrap';

    var minusBtn = document.createElement('button');
    minusBtn.type = 'button';
    minusBtn.className = 'crh-hud-btn';
    minusBtn.title = 'Slower ([)';
    minusBtn.textContent = '−';
    minusBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      stepSpeed(-0.25);
    });

    hudSpeedBtn = document.createElement('button');
    hudSpeedBtn.type = 'button';
    hudSpeedBtn.className = 'crh-hud-btn crh-hud-speed-badge';
    hudSpeedBtn.title = 'Playback Speed Presets (\\ to reset)';
    hudSpeedBtn.textContent = '1x';
    hudSpeedBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (styleMenuEl) styleMenuEl.classList.remove('crh-open');
      if (speedMenuEl) speedMenuEl.classList.toggle('crh-open');
    });

    var plusBtn = document.createElement('button');
    plusBtn.type = 'button';
    plusBtn.className = 'crh-hud-btn';
    plusBtn.title = 'Faster (])';
    plusBtn.textContent = '+';
    plusBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      stepSpeed(0.25);
    });

    speedMenuEl = document.createElement('div');
    speedMenuEl.className = 'crh-speed-menu';
    Defaults.SPEED_PRESETS.forEach(function (preset) {
      var opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'crh-speed-opt';
      opt.dataset.speed = String(preset);
      opt.textContent = Defaults.formatSpeed(preset);
      opt.addEventListener('click', function (e) {
        e.stopPropagation();
        setSpeed(preset, true);
        speedMenuEl.classList.remove('crh-open');
      });
      speedMenuEl.appendChild(opt);
    });

    speedWrap.appendChild(minusBtn);
    speedWrap.appendChild(hudSpeedBtn);
    speedWrap.appendChild(plusBtn);
    speedWrap.appendChild(speedMenuEl);

    var styleWrap = buildStyleMenu();

    hudEl.appendChild(hudHiBtn);
    hudEl.appendChild(styleWrap);
    hudEl.appendChild(divider);
    hudEl.appendChild(speedWrap);

    overlayEl.appendChild(topContainerEl);
    overlayEl.appendChild(bottomContainerEl);
    overlayEl.appendChild(toastEl);
    overlayEl.appendChild(hudEl);

    document.addEventListener('click', function (e) {
      if (hudEl && !hudEl.contains(e.target)) {
        if (speedMenuEl) speedMenuEl.classList.remove('crh-open');
        if (styleMenuEl) styleMenuEl.classList.remove('crh-open');
      }
    });

    syncHudUI();
  }

  function resolvePlayerContainer(video) {
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl && fsEl.contains(video)) return fsEl;

    var player = video.closest('#vilosRoot, #velocity-player-package, .player-container, [data-testid="vilos-player"]');
    if (player) return player;

    var parent = video.parentElement;
    if (parent && parent.parentElement && parent.getBoundingClientRect().height < 120) {
      return parent.parentElement;
    }
    return parent || document.body;
  }

  function attachOverlayToVideo(video) {
    buildOverlay();
    var target = resolvePlayerContainer(video);
    if (!target) return;

    var computedPos = window.getComputedStyle(target).position;
    if (computedPos === 'static') {
      target.style.position = 'relative';
    }

    if (overlayEl.parentElement !== target) {
      target.appendChild(overlayEl);
    }

    if (containerEl !== target) {
      containerEl = target;
      containerEl.addEventListener('mousemove', wakeHud, { passive: true });
      containerEl.addEventListener('mouseenter', wakeHud, { passive: true });
    }
    wakeHud();
  }

  function wakeHud() {
    if (!hudEl || !settings.showPlayerHud) return;
    hudEl.classList.add('crh-hud-visible');
    if (hudHideTimer) clearTimeout(hudHideTimer);
    hudHideTimer = setTimeout(function () {
      var anyOpen = (speedMenuEl && speedMenuEl.classList.contains('crh-open'))
        || (styleMenuEl && styleMenuEl.classList.contains('crh-open'));
      if (hudEl && !anyOpen) {
        hudEl.classList.remove('crh-hud-visible');
      }
    }, 2600);
  }

  function syncHudUI() {
    if (!hudEl) return;
    if (settings.showPlayerHud) {
      hudEl.classList.remove('crh-hud-hidden');
    } else {
      hudEl.classList.add('crh-hud-hidden');
    }

    if (hudHiBtn) {
      hudHiBtn.classList.toggle('crh-active', settings.enabled);
      hudHiBtn.textContent = settings.enabled ? 'Hinglish' : 'OFF';
    }
    if (hudSpeedBtn) {
      hudSpeedBtn.textContent = Defaults.formatSpeed(expectedSpeed);
    }
    if (speedMenuEl) {
      var opts = speedMenuEl.querySelectorAll('.crh-speed-opt');
      for (var i = 0; i < opts.length; i++) {
        var val = parseFloat(opts[i].dataset.speed);
        opts[i].classList.toggle('crh-current', Math.abs(val - expectedSpeed) < 0.01);
      }
    }
    if (styleMenuEl) {
      if (styleSizeVal) styleSizeVal.textContent = settings.fontSize + 'px';
      if (styleSizeSlider) styleSizeSlider.value = String(settings.fontSize);

      var bgBtns = styleMenuEl.querySelectorAll('[data-bg-style]');
      for (var b = 0; b < bgBtns.length; b++) {
        bgBtns[b].classList.toggle('crh-current', bgBtns[b].dataset.bgStyle === settings.bgStyle);
      }
    }
  }

  function applySubtitleStyleToContainer() {
    if (!bottomContainerEl || !topContainerEl) return;
    bottomContainerEl.style.bottom = settings.bottomOffsetPct + '%';
    var fontStack = Defaults.FONT_FAMILIES[settings.fontFamily] || Defaults.FONT_FAMILIES.anime;
    overlayEl.style.fontFamily = fontStack;
  }

  // --- Hide Crunchyroll's native subtitle canvases & HTML5 textTracks UNCONDITIONALLY when Hinglish is ON ---
  function updateNativeSubtitleVisibility(force) {
    if (!activeVideo) return;
    var now = Date.now();
    if (!force && now - lastNativeSubCheck < 500) return;
    lastNativeSubCheck = now;

    var shouldHide = Boolean(settings.enabled);
    syncHookEnabledFlag(shouldHide);

    // Hide native WebVTT text track display via CSS + track.mode
    activeVideo.classList.toggle('crh-hide-native-tracks', shouldHide);
    if (activeVideo.textTracks) {
      for (var t = 0; t < activeVideo.textTracks.length; t++) {
        var tr = activeVideo.textTracks[t];
        if (shouldHide && tr.mode === 'showing') {
          hiddenTextTracks.add(tr);
          tr.mode = 'hidden';
        } else if (!shouldHide && hiddenTextTracks.has(tr) && tr.mode === 'hidden') {
          tr.mode = 'showing';
        }
      }
    }

    var root = containerEl || document;
    var selectors = [
      '.libassjs-canvas-parent',
      '#velocity-canvas',
      'canvas.libassjs-canvas',
      '#vilosVttJs',
      '[data-testid="vilos-subtitle-container"]',
      '[class*="subtitle-container"]',
      '[class*="SubtitleContainer"]',
      '[class*="caption-window"]',
      '[id*="subtitle" i]'
    ];
    for (var s = 0; s < selectors.length; s++) {
      var nodes = root.querySelectorAll(selectors[s]);
      for (var i = 0; i < nodes.length; i++) {
        if (overlayEl && overlayEl.contains(nodes[i])) continue;
        if (nodes[i] === overlayEl) continue;
        nodes[i].classList.toggle('crh-hide-native-sub', shouldHide);
      }
    }

    // Catch any overlay <canvas> covering >= 35% of the video inside document
    var vr = activeVideo.getBoundingClientRect();
    if (vr.width > 100 && vr.height > 80) {
      var canvases = document.querySelectorAll('canvas');
      for (var c = 0; c < canvases.length; c++) {
        var cv = canvases[c];
        if (cv.classList.contains('crh-ignore')) continue;
        if (overlayEl && overlayEl.contains(cv)) continue;
        var cr = cv.getBoundingClientRect();
        var overlapsVideo = cr.width >= vr.width * 0.35 && cr.height >= vr.height * 0.35;
        if (overlapsVideo) {
          cv.classList.toggle('crh-hide-native-sub', shouldHide);
        }
      }
    }
  }

  // --- Playback Speed Controller ---
  function setPitchPreserve(video, preserve) {
    try {
      if ('preservesPitch' in video) video.preservesPitch = preserve;
      if ('mozPreservesPitch' in video) video.mozPreservesPitch = preserve;
      if ('webkitPreservesPitch' in video) video.webkitPreservesPitch = preserve;
    } catch (e) {
      // Ignore
    }
  }

  function applySpeedToVideo(video, speed) {
    if (!video) return;
    var clamped = Math.round(Defaults.clamp(speed, 0.25, 4.0, 1.0) * 100) / 100;
    expectedSpeed = clamped;
    applyingSpeed = true;
    try {
      setPitchPreserve(video, settings.preservesPitch);
      if (Math.abs(video.playbackRate - clamped) > 0.005) {
        video.playbackRate = clamped;
      }
    } catch (e) {
      // Ignore
    } finally {
      setTimeout(function () { applyingSpeed = false; }, 40);
    }
    syncHudUI();
  }

  function setSpeed(newSpeed, persistAndToast) {
    var clamped = Math.round(Defaults.clamp(newSpeed, 0.25, 4.0, 1.0) * 100) / 100;
    expectedSpeed = clamped;
    settings.playbackSpeed = clamped;
    if (activeVideo) {
      applySpeedToVideo(activeVideo, clamped);
    } else {
      syncHudUI();
    }
    if (persistAndToast) {
      if (settings.rememberSpeed) {
        CRH.Storage.saveSettings({ playbackSpeed: clamped });
      }
      showToast('Speed ' + Defaults.formatSpeed(clamped));
    }
    reportPlayerState();
  }

  function stepSpeed(delta) {
    var next = Math.round((expectedSpeed + delta) * 100) / 100;
    setSpeed(next, true);
  }

  function updateSettingsLocalAndSave(partial) {
    settings = Defaults.mergeSettings(Object.assign({}, settings, partial));
    CRH.Storage.saveSettings(partial);
    onSettingsChanged();
  }

  function onSettingsChanged() {
    syncHookEnabledFlag(settings.enabled);
    applySubtitleStyleToContainer();
    syncHudUI();
    updateNativeSubtitleVisibility(true);
    if (activeVideo && settings.rememberSpeed) {
      applySpeedToVideo(activeVideo, settings.playbackSpeed);
    } else if (activeVideo) {
      setPitchPreserve(activeVideo, settings.preservesPitch);
    }
    if (settings.enabled && cues.length > 0) {
      triggerPrefetch(true);
    }
    lastRenderKey = '';
    renderFrame();
  }

  // --- HTML5 textTracks fallback ---
  function attachHtml5TrackFallback(video) {
    if (!video || !video.textTracks || html5TrackFallbackAttached.has(video)) return;
    html5TrackFallbackAttached.add(video);

    function syncFromTextTracks() {
      if (cues.length > 0 && currentRawHash) return; // Prefer intercepted ASS/VTT
      var list = video.textTracks;
      for (var i = 0; i < list.length; i++) {
        var tr = list[i];
        if (!tr.cues || tr.cues.length === 0) continue;
        var parsed = [];
        for (var j = 0; j < tr.cues.length; j++) {
          var c = tr.cues[j];
          var txt = String(c.text || '').replace(/<[^>]+>/g, '').trim();
          if (!txt) continue;
          parsed.push({
            id: parsed.length,
            startMs: Math.round(c.startTime * 1000),
            endMs: Math.round(c.endTime * 1000),
            text: txt,
            rawText: txt,
            italic: false,
            isTopSign: false,
            style: ''
          });
        }
        if (parsed.length > 0) {
          if (CRH.GenderAnalyzer && CRH.GenderAnalyzer.analyzeEpisodeCues) {
            CRH.GenderAnalyzer.analyzeEpisodeCues(parsed);
          }
          cues = parsed;
          sourceLang = tr.language || 'en-US';
          translations.clear();
          pendingIds.clear();
          triggerPrefetch(true);
          updateNativeSubtitleVisibility(true);
          reportPlayerState();
          break;
        }
      }
    }

    video.textTracks.addEventListener('addtrack', function () {
      setTimeout(syncFromTextTracks, 600);
    });
    setTimeout(syncFromTextTracks, 1200);
  }

  function resetEpisodeLocal() {
    cues = [];
    translations.clear();
    pendingIds.clear();
    currentRawHash = '';
    prefetchGeneration++;
    activeWorkers = 0;
    lastRenderKey = '';
    lastReportedCount = -1;
    retryCooldownUntil = 0;
    if (topContainerEl) topContainerEl.innerHTML = '';
    if (bottomContainerEl) bottomContainerEl.innerHTML = '';
    reportPlayerState();
  }

  // --- Subtitle Loading & Priority Prefetch Queue ---
  function loadSubtitleData(payload) {
    if (!payload || !payload.rawText) return;
    if (payload.rawHash && payload.rawHash === currentRawHash) return;

    var parsed = Parser.parse(payload.rawText);
    if (!parsed.cues || parsed.cues.length === 0) return;

    if (CRH.GenderAnalyzer && CRH.GenderAnalyzer.analyzeEpisodeCues) {
      CRH.GenderAnalyzer.analyzeEpisodeCues(parsed.cues);
    }

    currentRawHash = payload.rawHash || Defaults.hashString(payload.rawText.slice(0, 1000));
    sourceLang = payload.sourceLang || 'en-US';
    cues = parsed.cues;
    translations.clear();
    pendingIds.clear();
    prefetchGeneration++;
    activeWorkers = 0;
    lastRenderKey = '';
    lastReportedCount = -1;
    retryCooldownUntil = 0;

    updateNativeSubtitleVisibility(true);
    triggerPrefetch(true);
    renderFrame();
    reportPlayerState();

    var langShort = /^hi/i.test(sourceLang) ? 'Hindi → Hinglish' : 'Hinglish Ready';
    showToast(langShort + ' (' + cues.length + ' lines)');
  }

  function requestBatchTranslation(batchCues, gen) {
    if (batchCues.length === 0) return Promise.resolve();
    var texts = [];
    var genders = [];
    for (var i = 0; i < batchCues.length; i++) {
      pendingIds.add(batchCues[i].id);
      texts.push(batchCues[i].text);
      genders.push({
        speakerGender: batchCues[i].speakerGender || 'unknown',
        addresseeGender: batchCues[i].addresseeGender || 'unknown'
      });
    }

    return new Promise(function (resolve) {
      sendBg({
        type: MSG.TRANSLATE_BATCH,
        texts: texts,
        genders: genders,
        sourceLang: sourceLang
      }, function (res) {
        if (gen !== prefetchGeneration) {
          resolve();
          return;
        }
        for (var i = 0; i < batchCues.length; i++) {
          pendingIds.delete(batchCues[i].id);
        }
        if (res && res.ok && Array.isArray(res.translations)) {
          var gotAny = false;
          var flags = Array.isArray(res.okFlags) ? res.okFlags : null;
          for (var j = 0; j < batchCues.length; j++) {
            var val = res.translations[j];
            var itemOk = flags ? Boolean(flags[j]) : (typeof val === 'string' && val.length > 0);
            if (itemOk && typeof val === 'string') {
              translations.set(batchCues[j].id, val);
              gotAny = true;
            }
          }
          if (!gotAny) {
            retryCooldownUntil = Date.now() + 2000;
          }
          lastRenderKey = '';
          renderFrame();
          if (translations.size - lastReportedCount >= 8 || translations.size === cues.length) {
            lastReportedCount = translations.size;
            reportPlayerState();
          }
        } else {
          retryCooldownUntil = Date.now() + 2000;
        }
        resolve();
      });
    });
  }

  function pickNextBatch(priorityOnly) {
    if (cues.length === 0) return [];
    var nowMs = activeVideo ? (activeVideo.currentTime * 1000 + settings.subtitleOffsetMs) : 0;
    var startIdx = Math.max(0, Parser.findNextCueIndex(cues, nowMs) - 1);

    // 1. Immediate window around playhead [startIdx .. startIdx + 22]
    var batch = [];
    var urgentEnd = Math.min(cues.length, startIdx + 22);
    for (var i = startIdx; i < urgentEnd && batch.length < 18; i++) {
      var c = cues[i];
      if (!translations.has(c.id) && !pendingIds.has(c.id)) {
        batch.push(c);
      }
    }
    if (batch.length > 0 || priorityOnly) return batch;

    // 2. Forward prefetch from playhead to end of episode
    for (var f = urgentEnd; f < cues.length && batch.length < 18; f++) {
      var fc = cues[f];
      if (!translations.has(fc.id) && !pendingIds.has(fc.id)) {
        batch.push(fc);
      }
    }
    if (batch.length > 0) return batch;

    // 3. Wrap around to earlier untranslated cues
    for (var b = 0; b < startIdx && batch.length < 18; b++) {
      var bc = cues[b];
      if (!translations.has(bc.id) && !pendingIds.has(bc.id)) {
        batch.push(bc);
      }
    }
    return batch;
  }

  function triggerPrefetch(urgent) {
    if (!settings.enabled || cues.length === 0) return;

    var gen = prefetchGeneration;
    if (urgent) {
      var immediate = pickNextBatch(true);
      if (immediate.length > 0) {
        requestBatchTranslation(immediate, gen);
      }
    }

    function spawnWorker() {
      if (activeWorkers >= 2) return;
      activeWorkers++;
      function loop() {
        if (gen !== prefetchGeneration || !settings.enabled) {
          activeWorkers--;
          return;
        }
        var next = pickNextBatch(false);
        if (next.length === 0) {
          activeWorkers--;
          reportPlayerState();
          return;
        }
        requestBatchTranslation(next, gen).then(function () {
          setTimeout(loop, 90);
        });
      }
      setTimeout(loop, 30);
    }

    spawnWorker();
    spawnWorker();
  }

  // --- Frame-Accurate Rendering ---
  function hexToRgba(hex, alpha) {
    var clean = String(hex || '#000000').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var r = parseInt(clean.slice(0, 2), 16) || 0;
    var g = parseInt(clean.slice(2, 4), 16) || 0;
    var b = parseInt(clean.slice(4, 6), 16) || 0;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function renderCueBox(cue, isTop) {
    // When Hinglish is ON, NEVER flash raw English text — wait for Hinglish line!
    var textToShow = settings.enabled ? translations.get(cue.id) : cue.text;
    if (!textToShow) return null;

    var bgStyle = settings.bgStyle || 'transparent';
    var useTransparent = bgStyle === 'transparent' || settings.bgOpacity <= 0.01;
    var box = document.createElement('div');
    box.className = 'crh-cue-box '
      + (useTransparent ? 'crh-bg-transparent' : (bgStyle === 'white' ? 'crh-bg-white' : 'crh-bg-black'))
      + (isTop ? ' crh-top-sign' : '');
    if (!useTransparent) {
      box.style.background = hexToRgba(bgStyle === 'white' ? '#FFFFFF' : '#080A0E', settings.bgOpacity);
    } else {
      box.style.background = 'transparent';
    }

    var strokeClass = settings.textStroke ? 'crh-stroke' : 'crh-stroke-none';
    var fontScale = isTop ? 0.86 : 1.0;

    var primary = document.createElement('div');
    primary.className = 'crh-cue-primary ' + strokeClass + (cue.italic ? ' crh-italic' : '');
    primary.style.color = settings.primaryColor;
    primary.style.fontSize = Math.round(settings.fontSize * fontScale) + 'px';
    primary.textContent = textToShow;
    box.appendChild(primary);

    return box;
  }

  function renderFrame() {
    if (!overlayEl || !topContainerEl || !bottomContainerEl) return;

    updateNativeSubtitleVisibility(false);

    if (!activeVideo || cues.length === 0) {
      if (lastRenderKey !== 'EMPTY') {
        topContainerEl.innerHTML = '';
        bottomContainerEl.innerHTML = '';
        lastRenderKey = 'EMPTY';
      }
      return;
    }

    var nowMs = activeVideo.currentTime * 1000 + settings.subtitleOffsetMs;
    var active = Parser.findActiveCues(cues, nowMs);

    var topCues = [];
    var bottomCues = [];
    for (var i = 0; i < active.length; i++) {
      var c = active[i];
      if (c.isTopSign) {
        if (settings.showTopSigns) topCues.push(c);
      } else {
        bottomCues.push(c);
      }
      if (settings.enabled && !translations.has(c.id) && !pendingIds.has(c.id) && Date.now() >= retryCooldownUntil) {
        triggerPrefetch(true);
      }
    }

    var key = (settings.enabled ? 'HI' : 'EN') + '|' + settings.fontSize + '|' + settings.bgStyle + '|' + settings.bgOpacity + '|'
      + settings.primaryColor + '|' + (settings.textStroke ? 1 : 0) + '|'
      + topCues.map(function (c) { return c.id + ':' + (translations.has(c.id) ? 1 : 0); }).join(',') + '|'
      + bottomCues.map(function (c) { return c.id + ':' + (translations.has(c.id) ? 1 : 0); }).join(',');

    if (key === lastRenderKey) return;
    lastRenderKey = key;

    topContainerEl.innerHTML = '';
    bottomContainerEl.innerHTML = '';

    for (var t = 0; t < topCues.length; t++) {
      var tb = renderCueBox(topCues[t], true);
      if (tb) topContainerEl.appendChild(tb);
    }
    for (var b = 0; b < bottomCues.length; b++) {
      var bb = renderCueBox(bottomCues[b], false);
      if (bb) bottomContainerEl.appendChild(bb);
    }
  }

  function startRafLoop() {
    if (rafId) return;
    function tick() {
      renderFrame();
      if (activeVideo && !activeVideo.paused && !activeVideo.ended) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  // --- Video Discovery & Lifecycle ---
  function attachVideo(video) {
    if (!video) return;
    var isNew = activeVideo !== video;
    activeVideo = video;
    attachOverlayToVideo(video);
    applySubtitleStyleToContainer();
    attachHtml5TrackFallback(video);

    if (!videoListenersAttached.has(video)) {
      videoListenersAttached.add(video);

      video.addEventListener('play', function () {
        if (settings.rememberSpeed) applySpeedToVideo(video, expectedSpeed);
        startRafLoop();
      });
      video.addEventListener('playing', function () {
        if (settings.rememberSpeed) applySpeedToVideo(video, expectedSpeed);
        startRafLoop();
      });
      video.addEventListener('loadedmetadata', function () {
        if (settings.rememberSpeed) applySpeedToVideo(video, settings.playbackSpeed);
        requestCurrentSubtitle();
        updateNativeSubtitleVisibility(true);
        renderFrame();
      });
      video.addEventListener('canplay', function () {
        if (settings.rememberSpeed) applySpeedToVideo(video, expectedSpeed);
      });
      video.addEventListener('pause', function () {
        renderFrame();
      });
      video.addEventListener('timeupdate', function () {
        renderFrame();
      });
      video.addEventListener('seeked', function () {
        lastRenderKey = '';
        triggerPrefetch(true);
        renderFrame();
      });
      video.addEventListener('ratechange', function () {
        if (applyingSpeed) return;
        if (settings.rememberSpeed && Math.abs(video.playbackRate - expectedSpeed) > 0.02) {
          // Crunchyroll occasionally resets playbackRate back to 1.0 on stream switch/ad return
          if (Math.abs(video.playbackRate - 1.0) < 0.01 && Math.abs(expectedSpeed - 1.0) > 0.01) {
            setTimeout(function () {
              applySpeedToVideo(video, expectedSpeed);
            }, 80);
          } else {
            expectedSpeed = Math.round(Defaults.clamp(video.playbackRate, 0.25, 4.0, 1.0) * 100) / 100;
            syncHudUI();
          }
        } else {
          expectedSpeed = Math.round(Defaults.clamp(video.playbackRate, 0.25, 4.0, 1.0) * 100) / 100;
          syncHudUI();
        }
      });
    }

    if (isNew) {
      if (settings.rememberSpeed) {
        applySpeedToVideo(video, settings.playbackSpeed);
      } else {
        expectedSpeed = video.playbackRate || 1.0;
        syncHudUI();
      }
      requestCurrentSubtitle();
      reportPlayerState();
      renderFrame();
      if (!video.paused) startRafLoop();
    }
  }

  function findBestVideo() {
    var videos = document.querySelectorAll('video');
    if (videos.length === 0) return null;
    if (videos.length === 1) return videos[0];
    var best = null;
    var bestScore = -1;
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i];
      var r = v.getBoundingClientRect();
      var area = r.width * r.height;
      if (r.width < 120 || r.height < 80) continue;
      var readyBonus = v.readyState > 0 ? 1000000 : 0;
      var playingBonus = !v.paused && !v.ended ? 500000 : 0;
      var score = readyBonus + playingBonus + area;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best || videos[0];
  }

  function scanForVideo() {
    var v = findBestVideo();
    if (v) {
      attachVideo(v);
      attachOverlayToVideo(v);
    }
  }

  // --- Fullscreen support ---
  function onFullscreenChange() {
    if (activeVideo) {
      attachOverlayToVideo(activeVideo);
      renderFrame();
    }
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  // --- Keyboard Shortcuts ---
  document.addEventListener('keydown', function (e) {
    if (!activeVideo) return;
    var target = e.target;
    if (target) {
      var tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) return;

    if (e.altKey && e.key === '[') {
      e.preventDefault();
      var minusOff = Math.round(Defaults.clamp(settings.subtitleOffsetMs - 100, -15000, 15000, 0));
      updateSettingsLocalAndSave({ subtitleOffsetMs: minusOff });
      showToast('Sync ' + (minusOff >= 0 ? '+' : '') + minusOff + 'ms');
      return;
    }
    if (e.altKey && e.key === ']') {
      e.preventDefault();
      var plusOff = Math.round(Defaults.clamp(settings.subtitleOffsetMs + 100, -15000, 15000, 0));
      updateSettingsLocalAndSave({ subtitleOffsetMs: plusOff });
      showToast('Sync ' + (plusOff >= 0 ? '+' : '') + plusOff + 'ms');
      return;
    }
    if (e.altKey && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      var bigger = Math.round(Defaults.clamp(settings.fontSize + 2, 14, 48, 26));
      updateSettingsLocalAndSave({ fontSize: bigger });
      showToast('Font Size ' + bigger + 'px');
      return;
    }
    if (e.altKey && e.key === '-') {
      e.preventDefault();
      var smaller = Math.round(Defaults.clamp(settings.fontSize - 2, 14, 48, 26));
      updateSettingsLocalAndSave({ fontSize: smaller });
      showToast('Font Size ' + smaller + 'px');
      return;
    }
    if (e.altKey) return;

    if (e.key === '[') {
      e.preventDefault();
      stepSpeed(-0.25);
    } else if (e.key === ']') {
      e.preventDefault();
      stepSpeed(0.25);
    } else if (e.key === '\\') {
      e.preventDefault();
      setSpeed(1.0, true);
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      updateSettingsLocalAndSave({ enabled: !settings.enabled });
      showToast(settings.enabled ? 'Hinglish ON' : 'Original English');
    }
  });

  // --- Chrome Runtime & Storage Listeners ---
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
      if (!message || !message.type) return false;
      if (message.type === MSG.SUBTITLE_DATA) {
        loadSubtitleData(message);
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.EPISODE_CHANGED) {
        resetEpisodeLocal();
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.SETTINGS_UPDATED && message.settings) {
        var prevEngine = settings.engine;
        var prevStyle = settings.stylePreset;
        var prevGloss = JSON.stringify(settings.customGlossary || []);
        settings = Defaults.mergeSettings(message.settings);
        if (
          prevEngine !== settings.engine ||
          prevStyle !== settings.stylePreset ||
          prevGloss !== JSON.stringify(settings.customGlossary || [])
        ) {
          translations.clear();
          pendingIds.clear();
          prefetchGeneration++;
          triggerPrefetch(true);
        }
        onSettingsChanged();
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.SET_SPEED) {
        setSpeed(message.speed, true);
        sendResponse({ ok: true, speed: expectedSpeed });
        return false;
      }
      if (message.type === MSG.RESCAN_SUBTITLES) {
        currentRawHash = '';
        retryCooldownUntil = 0;
        scanForVideo();
        requestCurrentSubtitle();
        updateNativeSubtitleVisibility(true);
        triggerPrefetch(true);
        sendResponse({ ok: true });
        return false;
      }
      return false;
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes) {
      if (changes[Defaults.STORAGE_KEY] && changes[Defaults.STORAGE_KEY].newValue) {
        var prevEngine = settings.engine;
        var prevStyle = settings.stylePreset;
        var prevGloss = JSON.stringify(settings.customGlossary || []);
        settings = Defaults.mergeSettings(changes[Defaults.STORAGE_KEY].newValue);
        if (
          prevEngine !== settings.engine ||
          prevStyle !== settings.stylePreset ||
          prevGloss !== JSON.stringify(settings.customGlossary || [])
        ) {
          translations.clear();
          pendingIds.clear();
          prefetchGeneration++;
          triggerPrefetch(true);
        }
        onSettingsChanged();
      }
    });
  }

  // --- Initialize ---
  // Tell MAIN-world page-hook we are ready to receive any buffered subtitle tracks
  try { window.postMessage({ source: 'cr-hinglish-content', type: 'READY' }, '*'); } catch (e) { /* ignore */ }

  CRH.Storage.loadSettings().then(function (loaded) {
    settings = loaded;
    syncHookEnabledFlag(settings.enabled);
    expectedSpeed = settings.rememberSpeed ? settings.playbackSpeed : 1.0;
    scanForVideo();
    requestCurrentSubtitle();
  });

  // Watch DOM for dynamically mounted video elements (SPA navigation / Vilos mount)
  var observer = new MutationObserver(function () {
    if (!activeVideo || !document.contains(activeVideo)) {
      scanForVideo();
    } else if (overlayEl && !overlayEl.isConnected) {
      attachOverlayToVideo(activeVideo);
    }
  });

  function startObserver() {
    if (document.documentElement) {
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  startObserver();
  setInterval(scanForVideo, 1500);
})();

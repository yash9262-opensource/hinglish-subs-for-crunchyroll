(function (root) {
  'use strict';

  var CRH = root.CRH = root.CRH || {};

  function detectFormat(text) {
    var sample = String(text || '').replace(/^\uFEFF/, '').trimStart().slice(0, 1200);
    if (!sample) return 'unknown';
    if (/^\[Script Info\]/i.test(sample) || /^\[Events\]/im.test(sample) || /^Dialogue\s*:/im.test(sample)) {
      return 'ass';
    }
    if (/^WEBVTT/i.test(sample)) {
      return 'vtt';
    }
    if (/^\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/m.test(sample)) {
      return 'srt';
    }
    if (/\d{2}:\d{2}:\d{2}\.\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}\.\d{3}/.test(sample) || /\d{2}:\d{2}\.\d{3}\s*-->\s*\d{2}:\d{2}\.\d{3}/.test(sample)) {
      return 'vtt';
    }
    if (/\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/.test(sample)) {
      return 'srt';
    }
    return 'unknown';
  }

  // Parses ASS H:MM:SS.cc into integer ms
  function parseAssTime(str) {
    var m = String(str || '').trim().match(/^(\d+):(\d{2}):(\d{2})[.,](\d{1,3})$/);
    if (!m) return -1;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var sec = parseInt(m[3], 10);
    var frac = m[4];
    var ms = frac.length === 1 ? parseInt(frac, 10) * 100
      : frac.length === 2 ? parseInt(frac, 10) * 10
        : parseInt(frac.slice(0, 3), 10);
    return ((h * 3600) + (min * 60) + sec) * 1000 + ms;
  }

  // Parses VTT/SRT HH:MM:SS.mmm or MM:SS.mmm into integer ms
  function parseTimestamp(str) {
    var s = String(str || '').trim().replace(',', '.');
    var m = s.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})\.(\d{1,3})$/);
    if (!m) return -1;
    var h = m[1] ? parseInt(m[1], 10) : 0;
    var min = parseInt(m[2], 10);
    var sec = parseInt(m[3], 10);
    var frac = m[4];
    while (frac.length < 3) frac += '0';
    var ms = parseInt(frac.slice(0, 3), 10);
    return ((h * 3600) + (min * 60) + sec) * 1000 + ms;
  }

  function decodeHtmlEntities(str) {
    return String(str || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ');
  }

  function deduplicateCues(cues) {
    cues.sort(function (a, b) {
      if (a.startMs !== b.startMs) return a.startMs - b.startMs;
      if (a.endMs !== b.endMs) return a.endMs - b.endMs;
      return a.isTopSign === b.isTopSign ? 0 : (a.isTopSign ? 1 : -1);
    });

    var seen = {};
    var out = [];
    for (var i = 0; i < cues.length; i++) {
      var c = cues[i];
      var key = c.startMs + '|' + c.endMs + '|' + c.text + '|' + (c.isTopSign ? 'T' : 'B');
      if (seen[key]) continue;
      seen[key] = true;
      c.id = out.length;
      out.push(c);
    }
    return out;
  }

  var TOP_SIGN_STYLE_RE = /sign|title|note|top|caption|board|screen|op|ed|song|lyric|romaji|kanji|translate|tl\b/i;

  function parseASS(text) {
    var lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    var inEvents = false;
    var formatCols = null;
    var startIdx = 1;
    var endIdx = 2;
    var styleIdx = 3;
    var nameIdx = 4;
    var textIdx = 9;
    var italicStyles = {};
    var cues = [];

    // First check [V4+ Styles] for italic styles if present
    var inStyles = false;
    var styleFormat = null;
    for (var s = 0; s < lines.length; s++) {
      var sl = lines[s].trim();
      if (/^\[V4\+? Styles\]/i.test(sl)) {
        inStyles = true;
        continue;
      }
      if (/^\[/.test(sl) && !/^\[V4\+? Styles\]/i.test(sl)) {
        if (inStyles) inStyles = false;
        continue;
      }
      if (!inStyles) continue;
      if (/^Format:/i.test(sl)) {
        styleFormat = sl.slice(7).split(',').map(function (c) { return c.trim().toLowerCase(); });
      } else if (/^Style:/i.test(sl) && styleFormat) {
        var sp = sl.slice(6).split(',');
        var nameCol = styleFormat.indexOf('name');
        var itCol = styleFormat.indexOf('italic');
        if (nameCol >= 0 && itCol >= 0 && sp[nameCol] !== undefined && sp[itCol] !== undefined) {
          var itVal = sp[itCol].trim();
          if (itVal === '-1' || itVal === '1') {
            italicStyles[sp[nameCol].trim().toLowerCase()] = true;
          }
        }
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^\[Events\]/i.test(line)) {
        inEvents = true;
        continue;
      }
      if (/^\[/.test(line) && inEvents) {
        break;
      }
      if (!inEvents && /^Dialogue:/i.test(line)) {
        // Fallback if [Events] header was truncated
        inEvents = true;
      }
      if (!inEvents) continue;

      if (/^Format:/i.test(line)) {
        formatCols = line.slice(7).split(',').map(function (c) { return c.trim().toLowerCase(); });
        var si = formatCols.indexOf('start');
        var ei = formatCols.indexOf('end');
        var sti = formatCols.indexOf('style');
        var ni = formatCols.indexOf('name');
        if (ni < 0) ni = formatCols.indexOf('actor');
        var ti = formatCols.indexOf('text');
        if (si >= 0) startIdx = si;
        if (ei >= 0) endIdx = ei;
        if (sti >= 0) styleIdx = sti;
        if (ni >= 0) nameIdx = ni;
        if (ti >= 0) textIdx = ti;
        continue;
      }

      if (!/^Dialogue:/i.test(line)) continue;

      var body = line.slice(9).trimStart();
      var parts = body.split(',');
      if (parts.length <= textIdx) continue;

      var startMs = parseAssTime(parts[startIdx]);
      var endMs = parseAssTime(parts[endIdx]);
      if (startMs < 0 || endMs <= startMs) continue;

      var styleName = (parts[styleIdx] || '').trim();
      var rawActor = (parts[nameIdx] || '').trim();
      var actor = /^(?:default|sign|signs|ntp|narrator|text|top|caption|title|titles|screen|op|ed|song|lyric|lyrics|romaji|kanji|note|notes|sfx)$/i.test(rawActor)
        ? ''
        : rawActor;
      // Preserve commas inside dialogue text!
      var rawText = parts.slice(textIdx).join(',');

      // Skip vector drawing lines (typeset shapes/boxes)
      if (/\{\\[^}]*\\p[1-9]|^\{\\p[1-9]/.test(rawText)) continue;

      var isTopSign = /\\an[789]\b/.test(rawText) || TOP_SIGN_STYLE_RE.test(styleName);
      var italic = /\\i1\b/.test(rawText) || /italic/i.test(styleName) || Boolean(italicStyles[styleName.toLowerCase()]);

      // Clean ASS override tags and escapes
      var clean = rawText
        .replace(/\{[^}]*\}/g, '')
        .replace(/\\[Nn]/g, '\n')
        .replace(/\\h/g, ' ')
        .split('\n')
        .map(function (l) { return l.replace(/[ \t]{2,}/g, ' ').trim(); })
        .filter(Boolean)
        .join('\n')
        .trim();

      if (!clean) continue;

      // Ignore pure non-text drawing residues (e.g. "m 0 0 l 100 0 ...")
      if (/^m\s+-?\d+\s+-?\d+\s+[lbsc]\s+/i.test(clean)) continue;

      cues.push({
        id: 0,
        startMs: startMs,
        endMs: endMs,
        text: clean,
        rawText: rawText,
        italic: italic,
        isTopSign: isTopSign,
        style: styleName,
        actor: actor
      });
    }

    return {
      format: 'ass',
      cues: deduplicateCues(cues)
    };
  }

  function parseVttOrSrt(text, format) {
    var normalized = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var blocks = normalized.split(/\n{2,}/);
    var cues = [];

    for (var i = 0; i < blocks.length; i++) {
      var block = blocks[i].trim();
      if (!block) continue;
      if (/^WEBVTT/i.test(block) || /^NOTE(\s|$)/i.test(block) || /^STYLE(\s|$)/i.test(block) || /^REGION(\s|$)/i.test(block)) {
        continue;
      }

      var lines = block.split('\n');
      var timeLineIdx = -1;
      for (var j = 0; j < Math.min(lines.length, 3); j++) {
        if (lines[j].indexOf('-->') !== -1) {
          timeLineIdx = j;
          break;
        }
      }
      if (timeLineIdx < 0) continue;

      var timeLine = lines[timeLineIdx].trim();
      var tm = timeLine.match(/^([\d:,.]+)\s*-->\s*([\d:,.]+)(.*)$/);
      if (!tm) continue;

      var startMs = parseTimestamp(tm[1]);
      var endMs = parseTimestamp(tm[2]);
      if (startMs < 0 || endMs <= startMs) continue;

      var cueSettings = tm[3] || '';
      var isTopSign = /line:\s*(0|[1-2]?\d)%/i.test(cueSettings);

      var rawText = lines.slice(timeLineIdx + 1).join('\n').trim();
      if (!rawText) continue;

      var italic = /<i[\s>]/i.test(rawText);
      var voiceMatch = rawText.match(/<v(?:\.[^>\s]+)?\s+([^>]+)>/i);
      var vttActor = voiceMatch ? voiceMatch[1].trim() : '';
      var clean = decodeHtmlEntities(
        rawText
          .replace(/<[^>]+>/g, '')
          .replace(/\{\\[^}]*\}/g, '')
      )
        .split('\n')
        .map(function (l) { return l.replace(/[ \t]{2,}/g, ' ').trim(); })
        .filter(Boolean)
        .join('\n')
        .trim();

      if (!clean) continue;

      // Reject WebVTT storyboard / thumbnail sprite cues (e.g. sprite.jpg#xywh=0,0,160,90)
      if (/#xywh=/i.test(clean) || /\.(?:jpe?g|png|webp|gif)(?:#|\?|$)/i.test(clean)) {
        continue;
      }

      cues.push({
        id: 0,
        startMs: startMs,
        endMs: endMs,
        text: clean,
        rawText: rawText,
        italic: italic,
        isTopSign: isTopSign,
        style: '',
        actor: vttActor
      });
    }

    var deduped = deduplicateCues(cues);
    if (deduped.length === 0) {
      return { format: 'unknown', cues: [] };
    }

    return {
      format: format,
      cues: deduped
    };
  }

  function parse(text) {
    var format = detectFormat(text);
    if (format === 'ass') return parseASS(text);
    if (format === 'vtt') return parseVttOrSrt(text, 'vtt');
    if (format === 'srt') return parseVttOrSrt(text, 'srt');
    return { format: 'unknown', cues: [] };
  }

  // Binary search + small backward scan so overlapping cues at timeMs are all returned
  function findActiveCues(cues, timeMs) {
    if (!cues || cues.length === 0) return [];
    var lo = 0;
    var hi = cues.length - 1;
    var idx = -1;

    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (cues[mid].startMs <= timeMs) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (idx < 0) return [];

    var active = [];
    // Walk backward across potentially overlapping cues (capped for safety)
    var scanLimit = Math.max(0, idx - 32);
    for (var i = idx; i >= scanLimit; i--) {
      var c = cues[i];
      if (c.startMs <= timeMs && timeMs <= c.endMs) {
        active.push(c);
      }
    }

    active.reverse();
    return active;
  }

  function findNextCueIndex(cues, timeMs) {
    if (!cues || cues.length === 0) return 0;
    var lo = 0;
    var hi = cues.length;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (cues[mid].endMs < timeMs) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo;
  }

  CRH.SubtitleParser = {
    detectFormat: detectFormat,
    parseAssTime: parseAssTime,
    parseTimestamp: parseTimestamp,
    parseASS: parseASS,
    parseVTT: function (text) { return parseVttOrSrt(text, 'vtt'); },
    parseSRT: function (text) { return parseVttOrSrt(text, 'srt'); },
    parse: parse,
    findActiveCues: findActiveCues,
    findNextCueIndex: findNextCueIndex
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CRH.SubtitleParser;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

(function (root) {
  'use strict';

  var CRH = root.CRH = root.CRH || {};

  // High-frequency Hindi words in Devanagari -> natural Hinglish spelling
  var HINDI_EXACT_WORDS = {
    'मैं': 'main',
    'मैंने': 'maine',
    'मुझे': 'mujhe',
    'मुझको': 'mujhko',
    'मेरा': 'mera',
    'मेरी': 'meri',
    'मेरे': 'mere',
    'हम': 'hum',
    'हमने': 'humne',
    'हमें': 'hume',
    'हमारा': 'hamara',
    'हमारी': 'hamari',
    'हमारे': 'hamare',
    'तू': 'tu',
    'तुम': 'tum',
    'तुमने': 'tumne',
    'तुम्हें': 'tumhe',
    'तुम्हारा': 'tumhara',
    'तुम्हारी': 'tumhari',
    'तुम्हारे': 'tumhare',
    'तुझे': 'tujhe',
    'तेरा': 'tera',
    'तेरी': 'teri',
    'तेरे': 'tere',
    'आप': 'aap',
    'आपने': 'aapne',
    'आपको': 'aapko',
    'आपका': 'aapka',
    'आपकी': 'aapki',
    'आपके': 'aapke',
    'यह': 'yeh',
    'वह': 'woh',
    'ये': 'ye',
    'वे': 'woh',
    'इस': 'is',
    'उस': 'us',
    'इन': 'in',
    'उन': 'un',
    'इसे': 'ise',
    'उसे': 'use',
    'इन्हें': 'inhe',
    'उन्हें': 'unhe',
    'इसका': 'iska',
    'उसका': 'uska',
    'इसकी': 'iski',
    'उसकी': 'uski',
    'इसके': 'iske',
    'उसके': 'uske',
    'है': 'hai',
    'हैं': 'hain',
    'हूँ': 'hoon',
    'हूं': 'hoon',
    'हो': 'ho',
    'था': 'tha',
    'थी': 'thi',
    'थे': 'the',
    'नहीं': 'nahi',
    'नही': 'nahi',
    'मत': 'mat',
    'ना': 'na',
    'क्या': 'kya',
    'क्यों': 'kyun',
    'क्योंकि': 'kyunki',
    'कैसे': 'kaise',
    'कैसा': 'kaisa',
    'कैसी': 'kaisi',
    'कहाँ': 'kahan',
    'कहां': 'kahan',
    'यहाँ': 'yahan',
    'यहां': 'yahan',
    'वहाँ': 'wahan',
    'वहां': 'wahan',
    'जहाँ': 'jahan',
    'जहां': 'jahan',
    'कब': 'kab',
    'जब': 'jab',
    'तब': 'tab',
    'अब': 'ab',
    'अभी': 'abhi',
    'कभी': 'kabhi',
    'सभी': 'sabhi',
    'सब': 'sab',
    'कुछ': 'kuch',
    'कोई': 'koi',
    'बहुत': 'bahut',
    'ज़्यादा': 'zyada',
    'ज्यादा': 'zyada',
    'कम': 'kam',
    'लेकिन': 'lekin',
    'पर': 'par',
    'मगर': 'magar',
    'और': 'aur',
    'या': 'ya',
    'तो': 'toh',
    'भी': 'bhi',
    'ही': 'hi',
    'तक': 'tak',
    'के': 'ke',
    'का': 'ka',
    'की': 'ki',
    'को': 'ko',
    'से': 'se',
    'में': 'mein',
    'मे': 'mein',
    'ने': 'ne',
    'लिए': 'liye',
    'साथ': 'saath',
    'बाद': 'baad',
    'पहले': 'pehle',
    'बिना': 'bina',
    'हाँ': 'haan',
    'हां': 'haan',
    'अच्छा': 'achha',
    'अच्छी': 'achhi',
    'अच्छे': 'achhe',
    'ठीक': 'thik',
    'बस': 'bas',
    'फिर': 'phir',
    'सिर्फ': 'sirf',
    'सिर्फ़': 'sirf',
    'ज़रूर': 'zaroor',
    'जरूर': 'zaroor',
    'शायद': 'shayad',
    'बिल्कुल': 'bilkul',
    'माफ़': 'maaf',
    'माफ': 'maaf',
    'करूँगा': 'karunga',
    'करूंगा': 'karunga',
    'करूँगी': 'karungi',
    'करना': 'karna',
    'करो': 'karo',
    'करने': 'karne',
    'रहा': 'raha',
    'रही': 'rahi',
    'रहे': 'rahe',
    'गया': 'gaya',
    'गयी': 'gayi',
    'गई': 'gayi',
    'गये': 'gaye',
    'गए': 'gaye',
    'हुआ': 'hua',
    'हुई': 'hui',
    'हुए': 'hue',
    'दिया': 'diya',
    'लिया': 'liya',
    'किया': 'kiya',
    'सकता': 'rakhta',
    'लड़का': 'ladka',
    'लड़की': 'ladki',
    'लड़के': 'ladke',
    'दुनिया': 'duniya',
    'दोस्त': 'dost',
    'दुश्मन': 'dushman',
    'वक्त': 'waqt',
    'वक़्त': 'waqt',
    'समय': 'samay',
    'लोग': 'log',
    'लोगों': 'logon',
    'बात': 'baat',
    'काम': 'kaam',
    'नाम': 'naam',
    'दिल': 'dil',
    'जान': 'jaan',
    'ज़िंदगी': 'zindagi',
    'जिंदगी': 'zindagi',
    'सच': 'sach',
    'झूठ': 'jhooth',
    'ज़्यादातर': 'zyadatar',
    'बड़ा': 'bada',
    'बड़ी': 'badi',
    'बड़े': 'bade',
    'छोटा': 'chhota',
    'छोटी': 'chhoti',
    'छोटे': 'chhote',
    'पता': 'pata',
    'जाना': 'jaana',
    'आना': 'aana',
    'खाना': 'khana',
    'पाना': 'paana',
    'देना': 'dena',
    'लेना': 'lena',
    'होना': 'hona',
    'चाहिए': 'chahiye',
    'चाहता': 'chahta',
    'चाहती': 'chahti',
    'चाहते': 'chahte',
    'रखना': 'rakhna',
    'समझ': 'samajh',
    'समझना': 'samajhna',
    'देखो': 'dekho',
    'सुनो': 'suno',
    'रुको': 'ruko',
    'चलो': 'chalo',
    'भागो': 'bhaago',
    'यार': 'yaar',
    'भाई': 'bhai',
    'बहन': 'behen',
    'सर': 'sir',
    'जी': 'ji'
  };
  // Fix accidental typo above
  HINDI_EXACT_WORDS['सकता'] = 'sakta';

  var INDEPENDENT_VOWELS = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'oo',
    'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e'
  };

  var MATRAS = {
    'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'oo',
    'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e'
  };

  var CONSONANTS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
    'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
    'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
    // Precomposed nukta consonants
    'क़': 'q', 'ख़': 'kh', 'ग़': 'gh', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'य़': 'y'
  };

  var NUKTA_COMBO = {
    'क': 'q', 'ख': 'kh', 'ग': 'gh', 'ज': 'z', 'ड': 'd', 'ढ': 'dh', 'फ': 'f', 'य': 'y'
  };

  var DEVANAGARI_DIGITS = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
    '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
  };

  var HALANT = '\u094D';
  var NUKTA = '\u093C';
  var ANUSVARA = '\u0902';
  var CHANDRABINDU = '\u0901';
  var VISARGA = '\u0903';

  function isDevanagariChar(ch) {
    var code = ch.charCodeAt(0);
    return code >= 0x0900 && code <= 0x097F;
  }

  function hasDevanagari(text) {
    return /[\u0900-\u097F]/.test(String(text || ''));
  }

  function isLabialOrNasalForAnusvara(nextCons) {
    return nextCons === 'प' || nextCons === 'फ' || nextCons === 'ब' || nextCons === 'भ' || nextCons === 'म';
  }

  function transliterateDevanagariWord(word) {
    if (!word) return '';
    if (HINDI_EXACT_WORDS[word]) {
      return HINDI_EXACT_WORDS[word];
    }

    // Tokenize into syllables: { c: consonant|null, v: vowel, isSchwa: bool, hasHalant: bool, nasal: '', raw: char }
    var tokens = [];
    var i = 0;
    while (i < word.length) {
      var ch = word[i];
      if (ch === '।') {
        tokens.push({ punct: '.' });
        i++;
        continue;
      }
      if (ch === '॥') {
        tokens.push({ punct: '.' });
        i++;
        continue;
      }
      if (DEVANAGARI_DIGITS[ch] !== undefined) {
        tokens.push({ punct: DEVANAGARI_DIGITS[ch] });
        i++;
        continue;
      }

      if (INDEPENDENT_VOWELS[ch] !== undefined) {
        var iv = INDEPENDENT_VOWELS[ch];
        var ivNasal = '';
        i++;
        if (i < word.length && (word[i] === ANUSVARA || word[i] === CHANDRABINDU)) {
          ivNasal = 'n';
          i++;
        }
        tokens.push({ c: null, v: iv, isSchwa: false, hasHalant: false, nasal: ivNasal });
        continue;
      }

      if (CONSONANTS[ch] !== undefined) {
        var cons = CONSONANTS[ch];
        var rawCons = ch;
        i++;
        if (i < word.length && word[i] === NUKTA) {
          cons = NUKTA_COMBO[ch] || cons;
          i++;
        }
        if (i < word.length && word[i] === HALANT) {
          tokens.push({ c: cons, v: '', isSchwa: false, hasHalant: true, nasal: '', raw: rawCons });
          i++;
          continue;
        }
        var vowel = 'a';
        var isSchwa = true;
        if (i < word.length && MATRAS[word[i]] !== undefined) {
          vowel = MATRAS[word[i]];
          isSchwa = false;
          i++;
        }
        var nasal = '';
        if (i < word.length && (word[i] === ANUSVARA || word[i] === CHANDRABINDU)) {
          var nextC = i + 1 < word.length ? word[i + 1] : '';
          nasal = isLabialOrNasalForAnusvara(nextC) ? 'm' : 'n';
          i++;
        } else if (i < word.length && word[i] === VISARGA) {
          nasal = 'h';
          i++;
        }
        tokens.push({ c: cons, v: vowel, isSchwa: isSchwa, hasHalant: false, nasal: nasal, raw: rawCons });
        continue;
      }

      if (ch === ANUSVARA || ch === CHANDRABINDU) {
        tokens.push({ punct: 'n' });
        i++;
        continue;
      }

      if (ch === HALANT || ch === NUKTA) {
        i++;
        continue;
      }

      tokens.push({ punct: ch });
      i++;
    }

    // Apply Hindi schwa deletion on pure Devanagari syllable spans
    var syllableIndices = [];
    for (var k = 0; k < tokens.length; k++) {
      if (!tokens[k].punct) syllableIndices.push(k);
    }

    if (syllableIndices.length >= 2) {
      // Final schwa deletion: drop inherent 'a' at end of polysyllabic word
      // unless preceded by a halant cluster or 'य' after high vowel
      var lastPos = syllableIndices[syllableIndices.length - 1];
      var prevPos = syllableIndices[syllableIndices.length - 2];
      var lastTok = tokens[lastPos];
      var prevTok = tokens[prevPos];
      if (lastTok.isSchwa && !lastTok.nasal && lastTok.c && !prevTok.hasHalant) {
        lastTok.v = '';
        lastTok.isSchwa = false;
      }

      // Medial schwa deletion (VCaCV -> VCCV) moving right-to-left
      for (var s = syllableIndices.length - 2; s >= 1; s--) {
        var cur = tokens[syllableIndices[s]];
        var left = tokens[syllableIndices[s - 1]];
        var right = tokens[syllableIndices[s + 1]];
        if (
          cur.isSchwa &&
          !cur.nasal &&
          cur.c &&
          !left.hasHalant &&
          left.v !== '' &&
          right.v !== '' &&
          !right.hasHalant
        ) {
          cur.v = '';
          cur.isSchwa = false;
        }
      }
    }

    // Common suffix niceties: -aa at word end if matra 'ा' kept as 'a', keep readable
    var result = '';
    for (var t = 0; t < tokens.length; t++) {
      var tk = tokens[t];
      if (tk.punct !== undefined) {
        result += tk.punct;
      } else {
        result += (tk.c || '') + tk.v + tk.nasal;
      }
    }

    return result;
  }

  function transliterateDevanagari(text) {
    var input = String(text || '');
    if (!input) return '';
    // Split keeping Devanagari word runs separate from Latin/punctuation
    return input.replace(/[\u0900-\u097F]+/g, function (match) {
      return transliterateDevanagariWord(match);
    }).replace(/।\s*/g, '. ').replace(/॥\s*/g, '. ').replace(/[ \t]{2,}/g, ' ').trim();
  }

  // Convert Google dt=rm IAST/diacritic romanization to crisp Indian Hinglish
  function normalizeRomanizedHindi(text) {
    var s = String(text || '');
    if (!s) return '';

    // Handle multi-char combinations before NFD stripping
    s = s
      .replace(/ṛ/g, 'd')
      .replace(/Ṛ/g, 'D')
      .replace(/ṝ/g, 'r')
      .replace(/ś/g, 'sh')
      .replace(/Ś/g, 'Sh')
      .replace(/ṣ/g, 'sh')
      .replace(/Ṣ/g, 'Sh')
      .replace(/ā/g, 'a')
      .replace(/Ā/g, 'A')
      .replace(/ī/g, 'i')
      .replace(/Ī/g, 'I')
      .replace(/ū/g, 'u')
      .replace(/Ū/g, 'U')
      .replace(/ē/g, 'e')
      .replace(/Ē/g, 'E')
      .replace(/ō/g, 'o')
      .replace(/Ō/g, 'O')
      .replace(/ṁ/g, 'n')
      .replace(/ṃ/g, 'n')
      .replace(/ṅ/g, 'n')
      .replace(/ñ/g, 'n')
      .replace(/ṇ/g, 'n')
      .replace(/ṭ/g, 't')
      .replace(/Ṭ/g, 'T')
      .replace(/ḍ/g, 'd')
      .replace(/Ḍ/g, 'D')
      .replace(/ḥ/g, 'h')
      .replace(/c([aāiīuūeēoōy])/g, 'ch$1')
      .replace(/C([aāiīuūeēoōy])/g, 'Ch$1')
      .replace(/chh/g, 'chh')
      .replace(/chch/g, 'chch');

    // Strip any leftover combining diacritics safely
    if (typeof s.normalize === 'function') {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    // Naturalize common Google romanization artifacts
    s = s
      .replace(/\bnahim\b/gi, function (m) { return m[0] === 'N' ? 'Nahi' : 'nahi'; })
      .replace(/\bnahin\b/gi, function (m) { return m[0] === 'N' ? 'Nahi' : 'nahi'; })
      .replace(/\bmain\b/gi, function (m) { return m[0] === 'M' ? 'Main' : 'main'; })
      .replace(/\bmaim\b/gi, function (m) { return m[0] === 'M' ? 'Main' : 'main'; })
      .replace(/\bhum\b/gi, function (m) { return m[0] === 'H' ? 'Hum' : 'hum'; })
      .replace(/\bham\b/gi, function (m) { return m[0] === 'H' ? 'Hum' : 'hum'; })
      .replace(/\byah\b/gi, function (m) { return m[0] === 'Y' ? 'Yeh' : 'yeh'; })
      .replace(/\bvah\b/gi, function (m) { return m[0] === 'V' ? 'Woh' : 'woh'; })
      .replace(/\bhain\b/gi, function (m) { return m[0] === 'H' ? 'Hain' : 'hain'; })
      .replace(/\bhaim\b/gi, function (m) { return m[0] === 'H' ? 'Hain' : 'hain'; })
      .replace(/\b(rahe|rahi|raha|sakte|sakti|gaye|gayi|hue|hui|chuke|chuki|karte|karti|hote|hoti|jaate|jaati|aate|aati|rehte|rehti|chahte|chahti|lagte|lagti|milte|milti|padte|padti)\s+(han)\b/gi, function (_, prev, han) {
        return prev + ' ' + (han[0] === 'H' ? 'Hain' : 'hain');
      })
      .replace(/\bkyonki\b/gi, function (m) { return m[0] === 'K' ? 'Kyunki' : 'kyunki'; })
      .replace(/\bkyomki\b/gi, function (m) { return m[0] === 'K' ? 'Kyunki' : 'kyunki'; })
      .replace(/\bkyon\b/gi, function (m) { return m[0] === 'K' ? 'Kyun' : 'kyun'; })
      .replace(/\bkyom\b/gi, function (m) { return m[0] === 'K' ? 'Kyun' : 'kyun'; })
      .replace(/\btumhem\b/gi, function (m) { return m[0] === 'T' ? 'Tumhe' : 'tumhe'; })
      .replace(/\btumhen\b/gi, function (m) { return m[0] === 'T' ? 'Tumhe' : 'tumhe'; })
      .replace(/\bmujhem\b/gi, function (m) { return m[0] === 'M' ? 'Mujhe' : 'mujhe'; })
      .replace(/\bmujhen\b/gi, function (m) { return m[0] === 'M' ? 'Mujhe' : 'mujhe'; })
      .replace(/\bunhem\b/gi, function (m) { return m[0] === 'U' ? 'Unhe' : 'unhe'; })
      .replace(/\bkaham\b/gi, function (m) { return m[0] === 'K' ? 'Kahan' : 'kahan'; })
      .replace(/\byaham\b/gi, function (m) { return m[0] === 'Y' ? 'Yahan' : 'yahan'; })
      .replace(/\bvaham\b/gi, function (m) { return m[0] === 'V' ? 'Wahan' : 'wahan'; })
      .replace(/\bwaham\b/gi, function (m) { return m[0] === 'W' ? 'Wahan' : 'wahan'; })
      .replace(/\bkarunga\b/gi, 'karunga')
      .replace(/\bkarumga\b/gi, 'karunga')
      .replace(/\bhoon\b/gi, 'hoon')
      .replace(/\bhun\b/gi, 'hoon')
      .replace(/\bshakti\b/gi, 'shakti')
      .replace(/\bchhodunga\b/gi, 'chhodunga')
      .replace(/\bchhodumga\b/gi, 'chhodunga')
      // Google dt=rm extra-schwa cleanup so output reads like real human Hinglish
      .replace(/\busane\b/gi, function (m) { return m[0] === 'U' ? 'Usne' : 'usne'; })
      .replace(/\bisane\b/gi, function (m) { return m[0] === 'I' ? 'Isne' : 'isne'; })
      .replace(/\bunhonne\b/gi, function (m) { return m[0] === 'U' ? 'Unhone' : 'unhone'; })
      .replace(/\btumane\b/gi, function (m) { return m[0] === 'T' ? 'Tumne' : 'tumne'; })
      .replace(/\bhamane\b/gi, function (m) { return m[0] === 'H' ? 'Humne' : 'humne'; })
      .replace(/\bapane\b/gi, function (m) { return m[0] === 'A' ? 'Apne' : 'apne'; })
      .replace(/\bkarane\b/gi, 'karne')
      .replace(/\bdekhane\b/gi, 'dekhne')
      .replace(/\bbolane\b/gi, 'bolne')
      .replace(/\bsunane\b/gi, 'sunne')
      .replace(/\bmilane\b/gi, 'milne')
      .replace(/\bchalane\b/gi, 'chalne')
      .replace(/\bkhelane\b/gi, 'khelne')
      .replace(/\bbhaagane\b/gi, 'bhaagne')
      .replace(/\bmarane\b/gi, 'marne')
      .replace(/\bladane\b/gi, 'ladne')
      .replace(/\bsamajhane\b/gi, 'samajhne')
      .replace(/\bpahunchane\b/gi, 'pahunchne')
      .replace(/\bjaanane\b/gi, 'jaanne')
      .replace(/\bsakaata\b/gi, 'sakta')
      .replace(/\bsakata\b/gi, 'sakta')
      .replace(/\bchaahata\b/gi, 'chahta')
      .replace(/\bchahata\b/gi, 'chahta')
      .replace(/\bkarataa?\b/gi, 'karta')
      .replace(/\bhotaa\b/gi, 'hota')
      .replace(/\bladaka\b/gi, 'ladka')
      .replace(/\bladaki\b/gi, 'ladki')
      .replace(/\bladake\b/gi, 'ladke')
      .replace(/\brahaata\b/gi, 'rehta')
      .replace(/\bpataa\b/gi, 'pata')
      .replace(/\bnahiin\b/gi, 'nahi')
      .replace(/(^|[.!?\n]\s+)han(?=\s|,|$)/gi, function (_, prefix) { return prefix + 'Haan'; })
      .replace(/d+([aeiou])/g, 'd$1')
      .replace(/\s*\|\|\|\s*/g, ' ||| ')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();

    return s;
  }

  function makePlaceholder(index) {
    return '[7' + (index < 10 ? '0' + index : String(index)) + ']';
  }

  function preserveMatchCase(orig, rep) {
    if (!orig || !rep) return rep;
    if (orig === orig.toUpperCase() && orig.length > 1 && /[A-Z]/.test(orig)) {
      return rep.toUpperCase();
    }
    if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) {
      return rep[0].toUpperCase() + rep.slice(1);
    }
    return rep;
  }

  // Surgical Hindi/Hinglish verb gender conjugation based on detected speaker & addressee gender
  function applyHindiGender(text, speakerGender, addresseeGender) {
    var input = String(text || '');
    if (!input) return '';
    var sp = speakerGender || 'unknown';
    var ad = addresseeGender || 'unknown';
    if (sp !== 'female' && ad !== 'female') return input;

    // Process sentence/clause chunks independently so 3rd-person "woh ja raha hai" is never touched
    var parts = input.split(/([.!?\n]+)/);
    for (var i = 0; i < parts.length; i += 2) {
      var clause = parts[i];
      if (!clause || !clause.trim()) continue;

      var hasFirstPerson = /\b(?:main|maine|mujhe|mujh|meri|mera|hoon|samajh\s+gaya|aa\s+gaya|thak\s+gaya|dar\s+gaya|[a-z]{2,}unga)\b/i.test(clause);
      var hasSecondPerson = /\b(?:tum|tu|aap|tumhe|tujhe|aapko|ho|oge|karenge|jayenge|aayenge|denge|lenge|rahenge|bolenge|dekhenge)\b/i.test(clause);
      var hasThirdPersonOnly = !hasFirstPerson && /\b(?:woh|wo|usne|unhone|yeh|ye|isne|ladka|aadmi|bhai|papa|sir|baap|beta)\b/i.test(clause);

      // 1. Speaker is FEMALE -> feminize 1st-person verbs in this clause
      if (sp === 'female' && hasFirstPerson && !hasThirdPersonOnly) {
        // Avoid altering trailing 3rd-person sub-clause like "main jaanti hoon ki woh ja raha hai"
        clause = clause
          .replace(/\braha\s+(hoon|hu)\b/gi, function (_, aux) { return 'rahi ' + aux; })
          .replace(/\b(paa|ja|aa|kar|dekh|sun|bol|soch|samajh|bata|bacha|maar|chhod|ban|mil|reh|lad|bhaag|khel|rakh|sikh|dhundh|dhoondh|likh|padh|kha|pi|pee)\s+raha\s+(hoon|hu)\b/gi, function (_, v, aux) {
            return v + ' rahi ' + aux;
          })
          .replace(/\braha\s+tha\b/gi, 'rahi thi')
          .replace(/\b(kar|ja|jaa|aa|de|le|reh|bol|dekh|sun|samajh|soch|jaan|chaah|chah|sak|lag|maan|rakh|khel|lad|bhaag|mar|ban|mil|pa|paa|bata|bacha|chhod|maar|haar|jeet|dhoondh|puchh|likh|padh|kha|pi|pee)ta\s+(hoon|hu)\b/gi, function (m, stem, aux) {
            return preserveMatchCase(m, stem + 'ti ' + aux);
          })
          .replace(/\b(kar|ja|jaa|aa|de|le|reh|bol|dekh|sun|samajh|soch|jaan|chaah|chah|sak|lag|maan|rakh|khel|lad|bhaag|mar|ban|mil|pa|paa|bata|bacha|chhod|maar|haar|jeet)ta\s+tha\b/gi, function (m, stem) {
            return preserveMatchCase(m, stem + 'ti thi');
          })
          .replace(/\b([a-z]{2,})unga\b/gi, function (m, stem) {
            return preserveMatchCase(m, stem + 'ungi');
          })
          .replace(/\b(samajh|aa|chala|thak|dar|bhaag|pahunch|laut|mar|ban|ho|mil|so)\s+gaya\b/gi, function (m, v) {
            if (v.toLowerCase() === 'chala') return preserveMatchCase(m, 'chali gayi');
            return preserveMatchCase(m, v + ' gayi');
          })
          .replace(/\b(gaya|aaya|hua|chuka|paya|thaka|dara|akela|bechaara|khada|baitha|sota)\b(?=\s+(?:hoon|hu|tha|thi|ab|nahi|toh|aur|ya|par|lekin)?\s*$|\s*[,.!?]|\s+(?:hoon|hu|tha))/gi, function (m, w) {
            var map = {
              gaya: 'gayi', aaya: 'aayi', hua: 'hui', chuka: 'chuki', paya: 'payi',
              thaka: 'thaki', dara: 'dari', akela: 'akeli', bechaara: 'bechaari',
              khada: 'khadi', baitha: 'baithi', sota: 'soti'
            };
            return preserveMatchCase(m, map[w.toLowerCase()] || w);
          })
          .replace(/\b(rahi|gayi|aayi|hui|chuki|payi|thaki|dari|akeli|bechaari|khadi|baithi|soti|theek|ready|galat|sahi|wahan|yahan|khush|pareshan|busy|late|sorry|strong|weak)\s+tha\b/gi, '$1 thi');
      }

      // 2. Addressee is FEMALE -> feminize 2nd-person verbs in this clause
      if (ad === 'female' && hasSecondPerson) {
        clause = clause
          .replace(/\brahe\s+ho\b/gi, 'rahi ho')
          .replace(/\brahe\s+the\b/gi, 'rahi thi')
          .replace(/\b(aap\b[^,\n]*?)\brahe\s+hain\b/gi, '$1rahi hain')
          .replace(/\b(tu\b[^,\n]*?)\braha\s+hai\b/gi, '$1rahi hai')
          .replace(/\b([a-z]{2,})te\s+ho\b/gi, function (m, stem) {
            return preserveMatchCase(m, stem + 'ti ho');
          })
          .replace(/\b(aap\b[^,\n]*?)\b([a-z]{2,})te\s+hain\b/gi, function (_, prefix, stem) {
            return prefix + stem + 'ti hain';
          })
          .replace(/\b([a-z]{2,})oge\b/gi, function (m, stem) {
            return preserveMatchCase(m, stem + 'ogi');
          })
          .replace(/\b(aap\b[^,\n]*?)\b([a-z]{2,})enge\b/gi, function (_, prefix, stem) {
            return prefix + stem + 'engi';
          })
          .replace(/\b(tum\b[^,\n]*?)\b(gaye|aaye|huye|hue|chuke)\b/gi, function (_, prefix, w) {
            var map = { gaye: 'gayi', aaye: 'aayi', huye: 'hui', hue: 'hui', chuke: 'chuki' };
            return prefix + (map[w.toLowerCase()] || w);
          })
          .replace(/\b(tum\b[^,\n]*?)\b(theek|ready|sahi|galat|wahan|yahan|akela|akele|pareshan|khush|busy|late)\s+the\b/gi, '$1$2 thi');
      }

      parts[i] = clause;
    }

    return parts.join('');
  }

  function preprocessForTranslation(text, settings, genderCtx) {
    var raw = String(text || '').trim();
    if (!raw) return { direct: '' };

    var cfg = settings || {};
    var glossary = CRH.Glossary;
    var stylePreset = cfg.stylePreset || 'animeacademy';
    var customGlossary = Array.isArray(cfg.customGlossary) ? cfg.customGlossary : [];
    var g = genderCtx || {};

    // 1. Check exact AnimeAcademy phrase / exact custom glossary match
    if (glossary && glossary.matchExactPhrase) {
      var exact = glossary.matchExactPhrase(raw, stylePreset, customGlossary);
      if (exact !== null) {
        return { direct: applyHindiGender(exact, g.speakerGender, g.addresseeGender) };
      }
    }

    // 2. Mask custom glossary terms, honorifics, and protected anime terms using [700] tokens
    var tokens = [];
    var masked = raw;

    function lockMatch(replacement) {
      var idx = tokens.length;
      if (idx >= 95) return replacement;
      var placeholder = makePlaceholder(idx);
      tokens.push(replacement);
      return placeholder;
    }

    // Custom glossary first (highest precedence)
    var sortedCustom = customGlossary.slice().sort(function (a, b) {
      return (b.source || '').length - (a.source || '').length;
    });
    for (var i = 0; i < sortedCustom.length; i++) {
      var entry = sortedCustom[i];
      if (!entry || !entry.source) continue;
      var escaped = glossary ? glossary.escapeRegExp(entry.source) : entry.source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp('\\b' + escaped + '\\b', 'gi');
      masked = masked.replace(re, function (m) {
        return lockMatch(entry.keepOriginal ? m : (entry.target || m));
      });
    }

    // Honorifics (e.g. Gojo-senpai, Naruto-kun, Levi-san)
    if (glossary && glossary.HONORIFIC_REGEX) {
      masked = masked.replace(glossary.HONORIFIC_REGEX, function (m) {
        return lockMatch(m);
      });
    }

    // Protected anime terminology (Domain Expansion, Bankai, Chakra, etc.)
    if (glossary && glossary.PROTECTED_TERMS_REGEX) {
      masked = masked.replace(glossary.PROTECTED_TERMS_REGEX, function (m) {
        return lockMatch(m);
      });
    }

    return {
      maskedText: masked,
      tokens: tokens
    };
  }

  function restoreTokens(text, tokens) {
    if (!tokens || tokens.length === 0) return text;
    return String(text || '').replace(/\[\s*7(\d{2})\s*\]/g, function (match, numStr) {
      var idx = parseInt(numStr, 10);
      if (idx >= 0 && idx < tokens.length) {
        return tokens[idx];
      }
      return match;
    });
  }

  function cleanSpacingAndCase(text) {
    var out = String(text || '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,!?.;:])/g, '$1')
      .replace(/([!?.;:,])([A-Za-z])/g, '$1 $2')
      .replace(/\. \. \./g, '...')
      .replace(/\s*\n\s*/g, '\n')
      .trim();

    if (!out) return '';
    // Capitalize start of string and after terminal punctuation
    out = out.replace(/(^|[\n.!?]\s+)([a-z])/g, function (_, prefix, ch) {
      return prefix + ch.toUpperCase();
    });
    return out;
  }

  function postprocessHinglish(rawRoman, rawDevanagari, tokens, settings, genderCtx) {
    var cfg = settings || {};
    var stylePreset = cfg.stylePreset || 'animeacademy';
    var g = genderCtx || {};

    var base = '';
    if (rawRoman && rawRoman.trim() && !hasDevanagari(rawRoman)) {
      base = normalizeRomanizedHindi(rawRoman);
    } else if (rawDevanagari && rawDevanagari.trim()) {
      base = transliterateDevanagari(rawDevanagari);
    } else if (rawRoman && rawRoman.trim()) {
      base = transliterateDevanagari(rawRoman);
    }

    if (CRH.Glossary && CRH.Glossary.refineStyle) {
      base = CRH.Glossary.refineStyle(base, stylePreset);
    }

    base = applyHindiGender(base, g.speakerGender, g.addresseeGender);
    base = restoreTokens(base, tokens);
    return cleanSpacingAndCase(base);
  }

  function adaptOfficialHindiToHinglish(devanagariText, settings, genderCtx) {
    var cfg = settings || {};
    var stylePreset = cfg.stylePreset || 'animeacademy';
    var g = genderCtx || {};
    var roman = transliterateDevanagari(devanagariText);
    if (CRH.Glossary && CRH.Glossary.refineStyle) {
      roman = CRH.Glossary.refineStyle(roman, stylePreset);
    }
    roman = applyHindiGender(roman, g.speakerGender, g.addresseeGender);
    return cleanSpacingAndCase(roman);
  }

  CRH.HinglishEngine = {
    HINDI_EXACT_WORDS: HINDI_EXACT_WORDS,
    hasDevanagari: hasDevanagari,
    transliterateDevanagari: transliterateDevanagari,
    normalizeRomanizedHindi: normalizeRomanizedHindi,
    applyHindiGender: applyHindiGender,
    preprocessForTranslation: preprocessForTranslation,
    restoreTokens: restoreTokens,
    postprocessHinglish: postprocessHinglish,
    adaptOfficialHindiToHinglish: adaptOfficialHindiToHinglish
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CRH.HinglishEngine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

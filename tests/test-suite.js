/* Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/test-suite.js */
'use strict';

var BASE = '/Users/yash/.gemini/antigravity/scratch/crunchyroll-hinglish-subs';
load(BASE + '/src/shared/defaults.js');
load(BASE + '/src/shared/anime-glossary.js');
load(BASE + '/src/shared/hinglish-engine.js');
load(BASE + '/src/shared/subtitle-parser.js');
load(BASE + '/src/shared/gender-analyzer.js');

var Defaults = globalThis.CRH.Defaults;
var Glossary = globalThis.CRH.Glossary;
var Engine = globalThis.CRH.HinglishEngine;
var Parser = globalThis.CRH.SubtitleParser;
var Gender = globalThis.CRH.GenderAnalyzer;

var passed = 0;
var failed = 0;

function assert(cond, label, detail) {
  if (cond) {
    passed++;
    print('PASS: ' + label);
  } else {
    failed++;
    print('FAIL: ' + label + (detail !== undefined ? ' -> ' + detail : ''));
  }
}

function assertEqual(actual, expected, label) {
  assert(actual === expected, label, 'expected=' + JSON.stringify(expected) + ' actual=' + JSON.stringify(actual));
}

// --- 1. Defaults & Settings ---
var merged = Defaults.mergeSettings({ playbackSpeed: 9.0, fontSize: 5, subtitleOffsetMs: 300 });
assertEqual(merged.playbackSpeed, 4.0, 'mergeSettings clamps playbackSpeed to 4.0');
assertEqual(merged.fontSize, 14, 'mergeSettings clamps fontSize to 14');
assertEqual(merged.subtitleOffsetMs, 300, 'mergeSettings preserves valid subtitleOffsetMs');
assertEqual(merged.bgStyle, 'transparent', 'mergeSettings defaults bgStyle to transparent');
assertEqual(Defaults.mergeSettings({ bgStyle: 'black' }).bgStyle, 'black', 'mergeSettings keeps valid bgStyle black');
assertEqual(Defaults.mergeSettings({ bgStyle: 'white' }).bgStyle, 'white', 'mergeSettings keeps valid bgStyle white');
assertEqual(Defaults.mergeSettings({ bgStyle: 'neon' }).bgStyle, 'transparent', 'mergeSettings falls back invalid bgStyle to transparent');
assertEqual(Defaults.formatSpeed(1.5), '1.5x', 'formatSpeed formats 1.5');
assertEqual(Defaults.formatSpeed(1.0), '1x', 'formatSpeed formats 1.0');
assertEqual(Defaults.formatSpeed(1.25), '1.25x', 'formatSpeed formats 1.25');

// --- 2. ASS Subtitle Parser ---
var sampleAss = [
  '[Script Info]',
  'Title: Sample Anime Ep 1',
  '',
  '[V4+ Styles]',
  'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
  'Style: Default,Trebuchet MS,24,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,2,10,10,20,1',
  'Style: Signs,Arial,20,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,8,10,10,20,1',
  'Style: InternalThought,Trebuchet MS,24,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,-1,0,0,100,100,0,0,1,2,0,2,10,10,20,1',
  '',
  '[Events]',
  'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  'Dialogue: 0,0:00:01.20,0:00:03.50,Default,Gojo,0,0,0,,Wait, are you serious?!\\NLet\'s go!',
  'Dialogue: 0,0:00:02.00,0:00:05.00,Signs,Sign,0,0,0,,{\\an8\\pos(640,80)}Shibuya Station',
  'Dialogue: 0,0:00:02.50,0:00:04.00,Default,Shape,0,0,0,,{\\p1}m 0 0 l 100 0 100 100 0 100{\\p0}',
  'Dialogue: 0,0:00:04.00,0:00:06.25,InternalThought,Yuji,0,0,0,,{\\fad(100,100)}I won\'t lose!',
  'Dialogue: 0,0:00:04.00,0:00:06.25,InternalThought,Yuji,0,0,0,,{\\fad(100,100)}I won\'t lose!',
  'Dialogue: 0,0:00:07.00,0:00:09.00,Default,Narrator,0,0,0,,{\\i1}Domain Expansion!{\\i0}'
].join('\n');

var parsedAss = Parser.parse(sampleAss);
assertEqual(parsedAss.format, 'ass', 'detects ASS format');
assertEqual(parsedAss.cues.length, 4, 'ASS parser skips vector drawings and exact duplicates');
assertEqual(parsedAss.cues[0].startMs, 1200, 'ASS start time centiseconds parsed');
assertEqual(parsedAss.cues[0].endMs, 3500, 'ASS end time centiseconds parsed');
assert(parsedAss.cues[0].text.indexOf('Wait, are you serious?!\nLet\'s go!') === 0, 'ASS preserves commas inside text and converts \\N', parsedAss.cues[0].text);
assertEqual(parsedAss.cues[1].isTopSign, true, 'ASS detects top sign by {\\an8} and Style');
assertEqual(parsedAss.cues[2].italic, true, 'ASS detects italic from [V4+ Styles]');
assertEqual(parsedAss.cues[3].italic, true, 'ASS detects italic from {\\i1}');

// Binary search active cues
var at2500 = Parser.findActiveCues(parsedAss.cues, 2500);
assertEqual(at2500.length, 2, 'findActiveCues returns both overlapping dialogue and top sign at 2500ms');
var at0 = Parser.findActiveCues(parsedAss.cues, 0);
assertEqual(at0.length, 0, 'findActiveCues returns empty before first cue');
var at9000 = Parser.findActiveCues(parsedAss.cues, 9000);
assertEqual(at9000.length, 1, 'findActiveCues matches exact endMs boundary');
assertEqual(Parser.findNextCueIndex(parsedAss.cues, 3600), 1, 'findNextCueIndex points to overlapping/next cue');

// --- 3. VTT & SRT Parsers ---
var sampleVtt = [
  'WEBVTT',
  '',
  'NOTE comment block',
  '',
  '00:00:01.000 --> 00:00:03.250 line:10%',
  '<i>Warning!</i> Titan spotted!',
  '',
  '00:04.500 --> 00:06.750',
  'Watch out, Eren!'
].join('\n');

var parsedVtt = Parser.parse(sampleVtt);
assertEqual(parsedVtt.format, 'vtt', 'detects VTT format');
assertEqual(parsedVtt.cues.length, 2, 'parses 2 VTT cues and skips NOTE');
assertEqual(parsedVtt.cues[0].isTopSign, true, 'VTT detects line:10% top sign');
assertEqual(parsedVtt.cues[0].italic, true, 'VTT detects <i> italic');
assertEqual(parsedVtt.cues[0].text, 'Warning! Titan spotted!', 'VTT strips HTML tags');
assertEqual(parsedVtt.cues[1].startMs, 4500, 'VTT handles MM:SS.mmm');

var sampleSrt = [
  '1',
  '00:00:10,500 --> 00:00:12,750',
  'What the hell?!',
  '',
  '2',
  '00:00:13,000 --> 00:00:15,200',
  'Leave it to me.'
].join('\n');

var parsedSrt = Parser.parse(sampleSrt);
assertEqual(parsedSrt.format, 'srt', 'detects SRT format');
assertEqual(parsedSrt.cues.length, 2, 'parses 2 SRT cues');
assertEqual(parsedSrt.cues[0].startMs, 10500, 'SRT parses comma milliseconds');

// --- 4. AnimeAcademy Glossary ---
assertEqual(Glossary.matchExactPhrase("Don't underestimate me!", 'animeacademy', []), 'Mujhe kam mat samajhna!', 'exact phrase match preserves punctuation & case');
assertEqual(Glossary.matchExactPhrase('Are you kidding me?!', 'animeacademy', []), 'Mazaak kar rahe ho kya?!', 'exact phrase match preserves ?!');
assertEqual(Glossary.matchExactPhrase('No way!', 'clean_hindi', []), 'Ho hi nahi sakta!', 'clean_hindi fallback works for shared phrases');
assertEqual(Glossary.matchExactPhrase('Don\'t worry.', 'clean_hindi', []), 'Chinta mat karo.', 'clean_hindi preset override works');
assertEqual(Glossary.matchExactPhrase('Don\'t worry.', 'casual', []), 'Chill kar yaar.', 'casual preset override works');
assertEqual(
  Glossary.matchExactPhrase('bastard!', 'animeacademy', [{ source: 'bastard', target: 'kameena', keepOriginal: false }]),
  'kameena!',
  'custom glossary exact match overrides built-in table'
);

var refined = Glossary.refineStyle('Mitra, kripaya chinta mat karo, yeh asambhav samasya hai!', 'animeacademy');
assert(refined.indexOf('Dost') !== -1, 'refineStyle converts Mitra -> Dost', refined);
assert(refined.indexOf('please') !== -1, 'refineStyle converts kripaya -> please', refined);
assert(refined.indexOf('tension mat lo') !== -1, 'refineStyle converts chinta mat karo -> tension mat lo', refined);
assert(refined.indexOf('namumkin') !== -1, 'refineStyle converts asambhav -> namumkin', refined);
assert(refined.indexOf('problem') !== -1, 'refineStyle converts samasya -> problem', refined);

var refinedClean = Glossary.refineStyle('Kripaya samasya ko dekho.', 'clean_hindi');
assert(refinedClean.indexOf('Meherbani karke') !== -1 && refinedClean.indexOf('pareshani') !== -1, 'refineStyle respects clean_hindi preset', refinedClean);

// --- 5. Hinglish Engine: IAST Normalization ---
var norm = Engine.normalizeRomanizedHindi('kyā tumhārī śakti nahīṁ hai?');
assertEqual(norm, 'kya tumhari shakti nahi hai?', 'normalizes IAST diacritics cleanly');
assertEqual(Engine.normalizeRomanizedHindi('ṭhīk hai, main chhoḍūṅgā'), 'thik hai, main chhodunga', 'normalizes retroflex and nasal IAST chars');
assertEqual(Engine.normalizeRomanizedHindi('aap kahan ja rahe han?'), 'aap kahan ja rahe hain?', 'fixes Google dt=rm han -> hain after rahe');

// --- 6. Hinglish Engine: Devanagari -> Hinglish with Schwa Deletion ---
var dev1 = Engine.transliterateDevanagari('मैं तुम्हें माफ़ नहीं करूँगा');
assertEqual(dev1, 'main tumhe maaf nahi karunga', 'transliterates Hindi dialogue cleanly');
assertEqual(Engine.transliterateDevanagari('करना'), 'karna', 'transliterates karna properly');
assertEqual(Engine.transliterateDevanagari('लड़का'), 'ladka', 'transliterates ladka properly');
assertEqual(Engine.transliterateDevanagari('कमल'), 'kamal', 'applies final schwa deletion on polysyllabic word');
assertEqual(Engine.transliterateDevanagari('चमक'), 'chamak', 'applies final schwa deletion on chamak');
assertEqual(Engine.transliterateDevanagari('नज़र'), 'nazar', 'handles nukta consonants cleanly');

// Official Hindi subtitle adaptation
var adapted = Engine.adaptOfficialHindiToHinglish('मित्र, चिंता मत करो!', { stylePreset: 'animeacademy' });
assert(adapted.indexOf('Dost') !== -1 && adapted.indexOf('tension mat lo') !== -1, 'adaptOfficialHindiToHinglish transliterates and refines style', adapted);

// --- 7. Preprocess & Postprocess Round-Trip with Protected Tokens ---
var pre = Engine.preprocessForTranslation(
  'Wait for my Domain Expansion, Gojo-senpai! My Bankai and Naruto-kun are ready!',
  {
    stylePreset: 'animeacademy',
    customGlossary: [{ source: 'Naruto-kun', target: 'Naruto-kun', keepOriginal: true }]
  }
);
assert(pre.direct === undefined, 'multi-clause line goes through masking');
assert(pre.maskedText.indexOf('Domain Expansion') === -1, 'masks Domain Expansion', pre.maskedText);
assert(pre.maskedText.indexOf('Gojo-senpai') === -1, 'masks Gojo-senpai honorific', pre.maskedText);
assert(pre.maskedText.indexOf('Bankai') === -1, 'masks Bankai', pre.maskedText);
assert(pre.tokens.length >= 4, 'stores all masked tokens', JSON.stringify(pre.tokens));

var post = Engine.postprocessHinglish(
  'mere [701] ka intezar karo, [700]! mera [702] aur [703] taiyar hain!',
  '',
  pre.tokens,
  { stylePreset: 'animeacademy' }
);
assert(post.indexOf('Domain Expansion') !== -1, 'restores Domain Expansion token', post);
assert(post.indexOf('Gojo-senpai') !== -1, 'restores Gojo-senpai token', post);
assert(post.indexOf('Bankai') !== -1, 'restores Bankai token', post);
assert(post.indexOf('Naruto-kun') !== -1, 'restores custom glossary token', post);

// Check new message constants
assertEqual(globalThis.CRH.MSG.SUB_URL_DISCOVERED, 'CRH_SUB_URL_DISCOVERED', 'MSG has SUB_URL_DISCOVERED');
assertEqual(globalThis.CRH.MSG.REQUEST_CURRENT_SUBTITLE, 'CRH_REQUEST_CURRENT_SUBTITLE', 'MSG has REQUEST_CURRENT_SUBTITLE');
assertEqual(globalThis.CRH.MSG.RESCAN_SUBTITLES, 'CRH_RESCAN_SUBTITLES', 'MSG has RESCAN_SUBTITLES');

// --- 8. Internet-Trained PHINC & Anime Code-Mixing Tests ---
var compoundRefined = Glossary.refineStyle('Prayas karo, jaanch karo, niyantran karo, dhyan kendrit karo, hamla karo!', 'animeacademy');
assert(compoundRefined.indexOf('Try karo') !== -1, 'PHINC compound verb: prayas karo -> Try karo', compoundRefined);
assert(compoundRefined.indexOf('check karo') !== -1, 'PHINC compound verb: jaanch karo -> check karo', compoundRefined);
assert(compoundRefined.indexOf('control karo') !== -1, 'PHINC compound verb: niyantran karo -> control karo', compoundRefined);
assert(compoundRefined.indexOf('focus karo') !== -1, 'PHINC compound verb: dhyan kendrit karo -> focus karo', compoundRefined);
assert(compoundRefined.indexOf('attack karo') !== -1, 'PHINC compound verb: hamla karo -> attack karo', compoundRefined);

var loanRefined = Glossary.refineStyle('Us hatyara ke paas ajeeb urja, kaushal, ranneeti aur samrajya ka prashikshan hai.', 'animeacademy');
assert(loanRefined.indexOf('assassin') !== -1, 'loanword: hatyara -> assassin', loanRefined);
assert(loanRefined.indexOf('energy') !== -1, 'loanword: urja -> energy', loanRefined);
assert(loanRefined.indexOf('skill') !== -1, 'loanword: kaushal -> skill', loanRefined);
assert(loanRefined.indexOf('strategy') !== -1, 'loanword: ranneeti -> strategy', loanRefined);
assert(loanRefined.indexOf('empire') !== -1, 'loanword: samrajya -> empire', loanRefined);
assert(loanRefined.indexOf('training') !== -1, 'loanword: prashikshan -> training', loanRefined);

var hindiKept = Glossary.refineStyle('Mere dost aur dushman ke beech maut, zindagi, badla, bharosa, gussa aur raaz ki baat hai.', 'animeacademy');
assert(
  hindiKept.indexOf('dost') !== -1 && hindiKept.indexOf('dushman') !== -1 &&
  hindiKept.indexOf('maut') !== -1 && hindiKept.indexOf('zindagi') !== -1 &&
  hindiKept.indexOf('badla') !== -1 && hindiKept.indexOf('bharosa') !== -1 &&
  hindiKept.indexOf('gussa') !== -1 && hindiKept.indexOf('raaz') !== -1,
  'keeps iconic Hindi words intact in Hinglish',
  hindiKept
);

var isekaiPre = Engine.preprocessForTranslation(
  'The Demon King attacked the Magic Academy with his Cheat Skill and S-Rank Truck-kun!',
  { stylePreset: 'animeacademy' }
);
assert(
  isekaiPre.maskedText.indexOf('Demon King') === -1 &&
  isekaiPre.maskedText.indexOf('Magic Academy') === -1 &&
  isekaiPre.maskedText.indexOf('Cheat Skill') === -1 &&
  isekaiPre.maskedText.indexOf('S-Rank') === -1 &&
  isekaiPre.maskedText.indexOf('Truck-kun') === -1,
  'masks all new isekai/anime protected terms',
  isekaiPre.maskedText
);

assertEqual(
  Engine.normalizeRomanizedHindi('usane apane dost ke liye karane ki koshish ki'),
  'usne apne dost ke liye karne ki koshish ki',
  'cleans up Google dt=rm extra schwa artifacts'
);

assertEqual(Defaults.CACHE_STORAGE_KEY, 'crh_translation_cache_v3', 'cache key bumped to v3');

// --- 9. Male / Female Speaker & Addressee Gender Analyzer + Conjugation ---
var genderAss = [
  '[Script Info]',
  'Title: Gender Test',
  '[Events]',
  'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  'Dialogue: 0,0:00:01.00,0:00:03.00,Default,Dia,0,0,0,,I am ready!',
  'Dialogue: 0,0:00:03.20,0:00:05.00,Default,Lugh,0,0,0,,Where are you going?',
  'Dialogue: 0,0:00:05.50,0:00:07.50,Signs,Sign,0,0,0,,{\\an8}Town Square',
  'Dialogue: 0,0:00:08.00,0:00:10.00,Default,,0,0,0,,Elara is amazing, she saved us!',
  'Dialogue: 0,0:00:10.50,0:00:12.50,Default,,0,0,0,,Elara helped us because she is strong.',
  'Dialogue: 0,0:00:13.00,0:00:15.00,Default,,0,0,0,,Dia, are you ready?',
  'Dialogue: 0,0:00:15.30,0:00:17.00,Default,,0,0,0,,Yes, I am going right now!'
].join('\n');

var gParsed = Parser.parse(genderAss);
assertEqual(gParsed.cues[0].actor, 'Dia', 'ASS parser extracts speaker actor Dia');
assertEqual(gParsed.cues[1].actor, 'Lugh', 'ASS parser extracts speaker actor Lugh');
assertEqual(gParsed.cues[2].actor, '', 'ASS parser ignores generic actor Sign');

var gAnalysis = Gender.analyzeEpisodeCues(gParsed.cues);
assertEqual(gAnalysis.learnedNames['elara'], 'female', 'dynamically learns unknown female character Elara from episode pronouns');
assertEqual(gParsed.cues[0].speakerGender, 'female', 'detects Dia as female speaker');
assertEqual(gParsed.cues[1].speakerGender, 'male', 'detects Lugh as male speaker');
assertEqual(gParsed.cues[1].addresseeGender, 'female', 'infers addresseeGender female for Lugh speaking to Dia');
assertEqual(gParsed.cues[5].addresseeGender, 'female', 'detects vocative addressee Dia as female');
assertEqual(gParsed.cues[6].speakerGender, 'female', 'ping-pong infers reply speakerGender female from previous addressee Dia');

// Female 1st-person conjugation
assertEqual(Engine.applyHindiGender('main ja raha hoon', 'female', 'unknown'), 'main ja rahi hoon', 'female 1st person: raha hoon -> rahi hoon');
assertEqual(Engine.applyHindiGender('main tumhe maaf nahi karunga', 'female', 'unknown'), 'main tumhe maaf nahi karungi', 'female 1st person: karunga -> karungi');
assertEqual(Engine.applyHindiGender('Samajh gaya!', 'female', 'unknown'), 'Samajh gayi!', 'female 1st person: Samajh gaya -> Samajh gayi');
assertEqual(Engine.applyHindiGender('main karta hoon', 'female', 'unknown'), 'main karti hoon', 'female 1st person: karta hoon -> karti hoon');
assertEqual(Engine.applyHindiGender('woh ja raha hai', 'female', 'unknown'), 'woh ja raha hai', 'female speaker does NOT alter 3rd person woh ja raha hai');

// Female 2nd-person conjugation
assertEqual(Engine.applyHindiGender('tum kahan ja rahe ho?', 'male', 'female'), 'tum kahan ja rahi ho?', 'female addressee: rahe ho -> rahi ho');
assertEqual(Engine.applyHindiGender('tum kya karoge?', 'male', 'female'), 'tum kya karogi?', 'female addressee: karoge -> karogi');
assertEqual(Engine.applyHindiGender('aap kahan ja rahe hain?', 'male', 'female'), 'aap kahan ja rahi hain?', 'female addressee: aap rahe hain -> rahi hain');
assertEqual(Engine.applyHindiGender('tum kya karte ho?', 'male', 'female'), 'tum kya karti ho?', 'female addressee: karte ho -> karti ho');

// Male speaker/addressee stays masculine
assertEqual(Engine.applyHindiGender('main ja raha hoon', 'male', 'unknown'), 'main ja raha hoon', 'male speaker stays raha hoon');
assertEqual(Engine.applyHindiGender('tum kya karoge?', 'female', 'male'), 'tum kya karoge?', 'male addressee stays karoge');

// Exact phrase hook also respects gender context
var exactFem = Engine.preprocessForTranslation("I won't forgive you!", { stylePreset: 'animeacademy' }, { speakerGender: 'female', addresseeGender: 'male' });
assertEqual(exactFem.direct, 'Main tumhe maaf nahi karungi!', 'exact phrase conjugates for female speaker');

// --- 10. Thumbnail Sprite VTT Rejection & Sync Hardening ---
var thumbVtt = [
  'WEBVTT',
  '',
  '00:00:00.000 --> 00:00:05.000',
  'sprite_01.jpg#xywh=0,0,160,90',
  '',
  '00:00:05.000 --> 00:00:10.000',
  'sprite_01.jpg#xywh=160,0,160,90'
].join('\n');
var parsedThumb = Parser.parse(thumbVtt);
assertEqual(parsedThumb.format, 'unknown', 'rejects thumbnail sprite VTT format');
assertEqual(parsedThumb.cues.length, 0, 'rejects thumbnail sprite VTT cues');

assertEqual(globalThis.CRH.MSG.EPISODE_CHANGED, 'CRH_EPISODE_CHANGED', 'MSG has EPISODE_CHANGED');
var polishTest = Glossary.refineStyle('Yadi tum meri aagya ka palan karo toh dhyan rahen.', 'animeacademy');
assert(polishTest.indexOf('Agar') !== -1 && polishTest.indexOf('order') !== -1 && polishTest.indexOf('sambhal ke') !== -1, 'refines yadi/aagya/dhyan rahen', polishTest);
assertEqual(Engine.normalizeRomanizedHindi('Han pita ji.'), 'Haan pita ji.', 'fixes sentence-initial Han -> Haan');

// Check stats
var stats = Glossary.getStats();
assert(stats.phraseCount >= 220, 'glossary has >= 220 anime phrases', stats.phraseCount);
assert(stats.protectedTermCount >= 165, 'glossary has >= 165 protected anime terms', stats.protectedTermCount);
assert(stats.refinerRuleCount >= 260, 'glossary has >= 260 shuddh-to-hinglish rules', stats.refinerRuleCount);

print('');
print('SUMMARY: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) {
  throw new Error('Test suite failed with ' + failed + ' failure(s)');
}

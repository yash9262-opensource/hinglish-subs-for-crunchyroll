(function (root) {
  'use strict';

  var CRH = root.CRH = root.CRH || {};

  // Popular anime female character names (lowercased, single first names & common aliases)
  var FEMALE_NAMES = toSet([
    // The World's Finest Assassin & Isekai favorites
    'dia', 'tarte', 'maha', 'esri', 'nevan', 'roxy', 'sylphiette', 'sylphy', 'eris',
    'zenith', 'lilia', 'norn', 'aisha', 'ghislaine', 'elinalise', 'ariel', 'sara',
    'raphtalia', 'filo', 'melty', 'mirellia', 'fitoria', 'rishia', 'ost', 'kizuna',
    'albedo', 'shalltear', 'aura', 'narberal', 'lupusregina', 'solution', 'entoma',
    'yuri', 'cz', 'evil eye', 'evileye', 'renner', 'alpha', 'beta', 'gamma', 'delta',
    'epsilon', 'zeta', 'eta', 'alexia', 'iris', 'claire', 'rose', 'sherry', 'beatrix',
    'hestia', 'ais', 'lili', 'liliruca', 'haruhime', 'ryu', 'ryuu', 'syr', 'freya',
    'eina', 'mikoto', 'asfi', 'tiona', 'tione', 'lefiya', 'rem', 'ram', 'emilia',
    'beatrice', 'echidna', 'crusch', 'priscilla', 'anastasia', 'felt', 'frederica',
    'petra', 'satella', 'minerva', 'megumin', 'aqua', 'darkness', 'yunyun', 'wiz',
    'chris', 'eris', 'iris', 'chomusuke', 'shuna', 'shion', 'milim', 'treyne', 'chloe',
    'hinata', 'luminas', 'ramiris', 'testarossa', 'ultima', 'carrera', 'myne', 'lutz',
    'frieren', 'fern', 'flamme', 'serie', 'ubel', 'kanna', 'linie', 'methode', 'sense',
    // Shonen favorites
    'mikasa', 'historia', 'annie', 'sasha', 'hange', 'ymir', 'pieck', 'gabi', 'carla',
    'nobara', 'maki', 'mei', 'miwa', 'shoko', 'yuki', 'utahime', 'tsumiki', 'riko',
    'nezuko', 'shinobu', 'mitsuri', 'kanao', 'aoi', 'tamayo', 'daki', 'nakime',
    'sakura', 'tsunade', 'ino', 'temari', 'tenten', 'kushina', 'konan', 'rin', 'karin',
    'sarada', 'himawari', 'kurenai', 'anko', 'shizune', 'mei', 'kaguya', 'nami', 'robin',
    'vivi', 'hancock', 'boa', 'yamato', 'uta', 'carrot', 'perona', 'reiju', 'pudding',
    'koala', 'tashigi', 'shirahoshi', 'rukia', 'orihime', 'yoruichi', 'rangiku',
    'soifon', 'unohana', 'nemu', 'isane', 'momo', 'neliel', 'nel', 'halibel', 'yuzu',
    'karin', 'masaki', 'riko', 'erza', 'lucy', 'wendy', 'juvia', 'mirajane', 'lisanna',
    'levy', 'cana', 'mavis', 'bulma', 'chichi', 'videl', 'pan', 'android 18', 'caulifla',
    'kale', 'ochaco', 'uraraka', 'tsuyu', 'mina', 'jirou', 'kyoka', 'toga', 'mirko',
    'nejire', 'midnight', 'eri', 'inko', 'noelle', 'mimosa', 'vanessa', 'mereoleona',
    'charlotte', 'nero', 'secre', 'charmy', 'grey', 'jolyne', 'trish', 'lisa', 'erina',
    'suzanne', 'asuna', 'sinon', 'alice', 'leafa', 'silica', 'lisbeth', 'suguha',
    'yuuki', 'quinella', 'morgiana', 'kougyoku', 'bisky', 'biscuit', 'komugi', 'pitou',
    'neferpitou', 'machi', 'shizuku', 'pakunoda', 'alluka', 'canary', 'elizabeth',
    'diane', 'merlin', 'derieri', 'esdeath', 'akame', 'mine', 'leone', 'sheele',
    'chelsea', 'najenda', 'kurome', 'rias', 'akeno', 'asia', 'koneko', 'xenovia',
    'irina', 'rossweisse', 'ravel', 'serafall', 'cha', 'hae-in', 'jinah', 'esil',
    'juhee', 'mira', 'helen', 'saber', 'artoria', 'jeanne', 'mash', 'illya', 'medusa',
    'medea', 'ishtar', 'ereshkigal', 'nero', 'tamamo', 'mordred', 'scathach',
    // Seinen / Drama / Romance / Slice of Life
    'maomao', 'gyokuyou', 'lihua', 'lishu', 'ah-duo', 'pairin', 'meimei', 'joka',
    'yor', 'anya', 'sylvia', 'fiona', 'becky', 'camilla', 'sharon', 'power', 'makima',
    'kobeni', 'himeno', 'reze', 'asa', 'quanxi', 'kaguya', 'chika', 'ai', 'hayasaka',
    'miko', 'iino', 'kei', 'tsubame', 'marin', 'kitagawa', 'sajuna', 'juju', 'shinju',
    'chizuru', 'ruka', 'sumi', 'mami', 'mai', 'kaede', 'futaba', 'nodoka', 'shoko',
    'violet', 'kurisu', 'mayuri', 'suzuha', 'moeka', 'faris', 'ruby', 'kana', 'akane',
    'memcho', 'miyako', 'frill', 'minami', 'tohru', 'kanna', 'kobayashi', 'lucoa',
    'elma', 'ilulu', 'komi', 'hori', 'kyoko', 'shikimori', 'nagatoro', 'uzaki',
    'hana', 'miku', 'nino', 'ichika', 'yotsuba', 'itsuki', 'taiga', 'minori', 'ami',
    'emilia', 'zero', 'cc', 'kallen', 'shirley', 'nunnally', 'cornelia', 'euphemia',
    'winry', 'riza', 'hawkeye', 'olivier', 'lust', 'izumi', 'may', 'trisha', 'misa',
    'naomi', 'sayu', 'rem', 'kagome', 'kikyo', 'sango', 'misato', 'asuka', 'rei',
    'ritsuko', 'mari', 'faye', 'julia', 'revy', 'balalaika', 'eda', 'senjougahara',
    'hitagi', 'hanekawa', 'tsubasa', 'kanbaru', 'suruga', 'nadeko', 'tsukihi', 'karen',
    'yotsugi', 'inon', 'holo', 'shirayuki', 'tohru', 'honda', 'kaori', 'tsubaki',
    'shouko', 'nishimiya', 'mitsuha', 'yotsuha', 'hina', 'suzume', 'lala', 'yui',
    'yuno', 'shana', 'louise', 'haruhi', 'mikuru', 'nagato', 'yuki', 'konata', 'mio',
    'ritsu', 'tsumugi', 'azusa', 'bocchi', 'hitori', 'nijika', 'kita', 'ryo', 'emily',
    'clara', 'anna', 'sophia', 'emma', 'olivia', 'charlotte', 'maria', 'lisa', 'sarah',
    'lena', 'vladilena', 'anjou', 'kurena', 'anri', 'carmilla', 'sasha', 'misha', 'elena',
    'chloe', 'freya', 'sylphie', 'mia', 'lulu', 'nina', 'lila', 'celia', 'sylvia',
    'aria', 'elise', 'luna', 'selena', 'aurora', 'stella', 'flora', 'violet', 'grace'
  ]);

  // Popular anime male character names (lowercased)
  var MALE_NAMES = toSet([
    // The World's Finest Assassin & Isekai favorites
    'lugh', 'cian', 'kian', 'nouan', 'rudeus', 'paul', 'ruijerd', 'orsted', 'zanoba',
    'cliff', 'badigadi', 'hitogami', 'geese', 'pax', 'naofumi', 'motoyasu', 'ren',
    'itsuki', 'l\'arc', 'ainz', 'momonga', 'demiurge', 'sebas', 'cocytus', 'mare',
    'pandora', 'gazef', 'brain', 'climb', 'cid', 'shadow', 'subaru', 'reinhard',
    'roswaal', 'otto', 'garfiel', 'julius', 'felix', 'wilhelm', 'al', 'kazuma',
    'vanir', 'verdier', 'mitsurugi', 'rimuru', 'veldora', 'benimaru', 'souei',
    'hakuro', 'rigurd', 'gobta', 'diablo', 'ranga', 'geld', 'gazel', 'guy', 'leon',
    'clayman', 'himmel', 'stark', 'eisen', 'heiter', 'kraft', 'bell', 'welf', 'otto',
    'finn', 'gareth', 'hermes', 'ottar', 'allen', 'bete', 'toma',
    // Shonen favorites
    'naruto', 'sasuke', 'kakashi', 'itachi', 'madara', 'obito', 'jiraiya', 'minato',
    'gaara', 'shikamaru', 'chouji', 'kiba', 'shino', 'neji', 'lee', 'guy', 'asuma',
    'orochimaru', 'kabuto', 'pain', 'nagato', 'hidan', 'deidara', 'sasori', 'kisame',
    'killer bee', 'boruto', 'kawaki', 'mitsuki', 'hashirama', 'tobirama', 'hiruzen',
    'gojo', 'satoru', 'yuji', 'itadori', 'megumi', 'fushiguro', 'sukuna', 'nanami',
    'yuta', 'okkotsu', 'geto', 'suguru', 'toji', 'todo', 'aoi', 'choso', 'mahito',
    'jogo', 'hanami', 'inumaki', 'toge', 'panda', 'hakari', 'kashimo', 'higuma',
    'tanjiro', 'zenitsu', 'inosuke', 'giyu', 'giyuu', 'rengoku', 'kyojuro', 'tengen',
    'uzui', 'muichiro', 'tokito', 'sanemi', 'obanai', 'gyomei', 'muzan', 'akaza',
    'douma', 'kokushibo', 'genya', 'sakonji', 'urokodaki', 'sabito', 'luffy', 'zoro',
    'sanji', 'usopp', 'chopper', 'franky', 'brook', 'jinbe', 'ace', 'sabo', 'shanks',
    'law', 'trafalgar', 'kid', 'kidd', 'kaido', 'blackbeard', 'teach', 'whitebeard',
    'mihawk', 'crocodile', 'doflamingo', 'katakuri', 'marco', 'roger', 'rayleigh',
    'garp', 'koby', 'coby', 'smoker', 'kuzan', 'aokiji', 'akainu', 'kizaru', 'buggy',
    'ichigo', 'kurosaki', 'renji', 'byakuya', 'kenpachi', 'zaraki', 'toshiro',
    'hitsugaya', 'aizen', 'urahara', 'kisuke', 'ishida', 'uryu', 'chad', 'sado',
    'shunsui', 'ukitake', 'yamamoto', 'ikkaku', 'gin', 'ulquiorra', 'grimmjow',
    'yhwach', 'jugram', 'eren', 'armin', 'levi', 'erwin', 'jean', 'connie', 'reiner',
    'bertholdt', 'zeke', 'grisha', 'falco', 'kenny', 'floch', 'deku', 'izuku',
    'midoriya', 'bakugo', 'katsuki', 'todoroki', 'shoto', 'kirishima', 'kaminari',
    'iida', 'tenya', 'tokoyami', 'aizawa', 'shota', 'all might', 'toshinori',
    'endeavor', 'hawks', 'shigaraki', 'dabi', 'overhaul', 'goku', 'vegeta', 'gohan',
    'piccolo', 'trunks', 'krillin', 'frieza', 'cell', 'buu', 'broly', 'whis', 'beerus',
    'yamcha', 'tien', 'roshi', 'goten', 'kirito', 'kazuto', 'eugeo', 'klein', 'agil',
    'natsu', 'gray', 'happy', 'gajeel', 'laxus', 'jellal', 'zeref', 'ignel', 'elfman',
    'asta', 'yuno', 'yami', 'nozel', 'fuegoleon', 'julius', 'luck', 'magna', 'finral',
    'gauche', 'dante', 'zenon', 'vanica', 'gon', 'killua', 'kurapika', 'leorio',
    'hisoka', 'chrollo', 'meruem', 'netero', 'illumi', 'feitan', 'kite', 'ging',
    'saitama', 'genos', 'garou', 'king', 'bang', 'sonic', 'mob', 'shigeo', 'reigen',
    'ritsu', 'teru', 'ekubo', 'dimple', 'senku', 'taiju', 'tsukasa', 'gen', 'chrome',
    'suika', 'ryusui', 'denji', 'aki', 'kishibe', 'pochita', 'josh', 'yoshida',
    'loid', 'twilight', 'yuri', 'damian', 'henry', 'franky', 'jinshi', 'gaoshun',
    'lakan', 'jinwoo', 'sung', 'igris', 'beru', 'iron', 'thomas', 'go gunhee',
    'woo jinchul', 'baek', 'choi', 'light', 'yagami', 'ryuk', 'near', 'mello', 'soichiro',
    'lelouch', 'suzaku', 'schneizel', 'jeremiah', 'edward', 'alphonse', 'roy', 'mustang',
    'hughes', 'scar', 'greed', 'ling', 'hohenheim', 'bradley', 'envy', 'armstrong',
    'thorfinn', 'askeladd', 'canute', 'thorkell', 'bjorn', 'einar', 'guts', 'griffith',
    'casca', 'judeau', 'puck', 'spike', 'jet', 'vicious', 'shinji', 'gendo', 'kaworu',
    'inuyasha', 'sesshomaru', 'miroku', 'naraku', 'koga', 'miyuki', 'shirogane',
    'ishigami', 'wakana', 'kazuya', 'sakuta', 'araragi', 'koyomi', 'oshino', 'kaiki',
    'okabe', 'rintaro', 'daru', 'itoshiki', 'ban', 'meliodas', 'escanor', 'gowther',
    'arthur', 'zeldris', 'shin', 'leon', 'lucas', 'felix', 'vincent', 'henry', 'jack',
    'james', 'john', 'david', 'mark', 'alex', 'ryan', 'adam', 'daniel', 'kyle', 'max',
    'kai', 'rei', 'ryo', 'haru', 'sora', 'kaito', 'yuki', 'akira', 'hiro', 'taichi',
    'daisuke', 'kenji', 'sho', 'daiki', 'keita', 'takumi', 'kouji', 'masato', 'shun'
  ]);

  // Common capitalized English words that must NEVER be learned as character names
  var NON_NAME_STOPWORDS = toSet([
    'the', 'this', 'that', 'these', 'those', 'what', 'when', 'where', 'why', 'how',
    'who', 'whom', 'whose', 'which', 'yes', 'yeah', 'yep', 'no', 'nah', 'nope',
    'wait', 'stop', 'hold', 'hey', 'hi', 'hello', 'well', 'now', 'just', 'here',
    'there', 'please', 'sorry', 'thank', 'thanks', 'good', 'bad', 'great', 'fine',
    'okay', 'ok', 'sure', 'dont', "don't", 'cant', "can't", 'wont', "won't",
    'didnt', "didn't", 'isnt', "isn't", 'arent', "aren't", 'wasnt', "wasn't",
    'you', 'your', 'yours', 'they', 'their', 'them', 'we', 'our', 'us', 'it', 'its',
    'my', 'mine', 'me', 'his', 'him', 'her', 'hers', 'she', 'he', 'but', 'and',
    'because', 'if', 'so', 'or', 'oh', 'ah', 'uh', 'um', 'huh', 'all', 'some',
    'any', 'one', 'two', 'three', 'not', 'never', 'always', 'maybe', 'even',
    'only', 'very', 'still', 'also', 'then', 'once', 'again', 'back', 'away',
    'right', 'left', 'down', 'up', 'out', 'off', 'let', "let's", 'get', 'got',
    'come', 'came', 'go', 'going', 'gone', 'know', 'knew', 'think', 'thought',
    'want', 'need', 'must', 'will', 'would', 'should', 'could', 'have', 'has',
    'had', 'did', 'does', 'are', 'was', 'were', 'been', 'being', 'look', 'listen',
    'watch', 'tell', 'told', 'say', 'said', 'ask', 'asked', 'make', 'made', 'take',
    'took', 'give', 'gave', 'keep', 'kept', 'leave', 'left', 'run', 'stay', 'die',
    'kill', 'fight', 'help', 'save', 'protect', 'wait', 'damn', 'dammit', 'hell',
    'bastard', 'idiot', 'fool', 'lady', 'lord', 'miss', 'mrs', 'ms', 'mr', 'sir',
    'mister', 'prince', 'princess', 'king', 'queen', 'duke', 'duchess', 'emperor',
    'empress', 'goddess', 'god', 'master', 'mistress', 'mother', 'father', 'mom',
    'dad', 'mama', 'papa', 'brother', 'sister', 'young', 'old', 'big', 'little',
    'sign', 'signs', 'default', 'narrator', 'title', 'caption', 'screen', 'text',
    'ntp', 'top', 'bot', 'bottom', 'italics', 'italic', 'flashback', 'op', 'ed',
    'song', 'lyrics', 'romaji', 'kanji', 'note', 'magic', 'academy', 'guild',
    'demon', 'hero', 'assassin', 'world', 'domain', 'expansion', 'bankai', 'jutsu'
  ]);

  var GENERIC_ACTORS = toSet([
    '', 'default', 'sign', 'signs', 'ntp', 'narrator', 'text', 'top', 'caption',
    'title', 'titles', 'screen', 'op', 'ed', 'song', 'lyric', 'lyrics', 'romaji',
    'kanji', 'note', 'notes', 'alt', 'main', 'dialogue', 'thought', 'thoughts',
    'italic', 'italics', 'flashback', 'sfx', 'crowd', 'all', 'everyone', 'both',
    'voice', 'unknown', 'man', 'woman', 'boy', 'girl', 'guard', 'soldier', 'student'
  ]);

  var FEMALE_TITLE_RE = /\b(?:lady|miss|ms\.?|mrs\.?|princess|queen|duchess|goddess|empress|maid|witch|mother|mom|mama|sister|sis|onee-?san|onee-?chan|obaa-?san|ma'am|milady|my\s+lady|young\s+lady|aunt|auntie|daughter|wife|girlfriend|madam|madame)\b/i;
  var MALE_TITLE_RE = /\b(?:lord|mr\.?|mister|sir|prince|king|duke|emperor|father|dad|papa|brother|bro|onii-?san|onii-?chan|oji-?san|aniki|young\s+master|uncle|son|husband|boyfriend)\b/i;

  var FEMALE_TITLE_NAME_RE = /\b(?:lady|miss|ms\.?|mrs\.?|princess|queen|duchess|goddess|empress|sister|aunt|auntie)\s+([A-Z][a-z]{2,18})\b/g;
  var MALE_TITLE_NAME_RE = /\b(?:lord|mr\.?|mister|sir|prince|king|duke|emperor|brother|uncle)\s+([A-Z][a-z]{2,18})\b/g;

  var FEMALE_SELF_RE = /\b(?:i'm|i\s+am|as)\s+(?:a\s+|an\s+|your\s+|the\s+)?(?:girl|woman|lady|mother|mom|wife|sister|princess|queen|goddess|empress|maid|witch|daughter|actress|heroine|villainess|noblewoman|female|pregnant)\b|\bmy\s+(?:husband|boyfriend)\b|\bcall\s+me\s+(?:mama|mom|mother|sister|onee-?san|onee-?chan|lady|miss|queen|princess)\b/i;
  var MALE_SELF_RE = /\b(?:i'm|i\s+am|as)\s+(?:a\s+|an\s+|your\s+|the\s+)?(?:man|boy|guy|father|dad|husband|brother|prince|king|emperor|duke|son|hero|gentleman|nobleman|male|swordsman)\b|\bmy\s+(?:wife|girlfriend)\b|\bcall\s+me\s+(?:papa|dad|father|brother|onii-?san|onii-?chan|lord|sir|king|prince|aniki)\b/i;

  var REPLY_START_RE = /^(?:["'(\s]*)(?:i|i'm|i'll|i've|i'd|my|me|yes|yeah|yep|no|nah|nope|okay|ok|sure|fine|sorry|thanks|thank\s+you|of\s+course|understood|right|alright|got\s+it|really|wait|huh|what|well|oh|hm+|actually|no\s+way|of\s+course\s+not)\b/i;
  var FIRST_PERSON_RE = /\b(?:i|i'm|i'll|i've|i'd|my|me|myself)\b/i;
  var SECOND_PERSON_RE = /\b(?:you|your|you're|you'll|you've|you'd|yourself)\b/i;

  function toSet(arr) {
    var s = Object.create(null);
    for (var i = 0; i < arr.length; i++) {
      s[String(arr[i]).toLowerCase()] = true;
    }
    return s;
  }

  function cleanActorToken(actor) {
    var a = String(actor || '').trim();
    if (!a) return '';
    // Strip trailing markers like "(V.O.)", "[off]", "#2", "-alt"
    a = a.replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').replace(/[_-]+(?:alt|vo|off|flashback|\d+)$/i, '').trim();
    return a.toLowerCase();
  }

  function lookupNameGender(rawName, learnedMap) {
    var lower = cleanActorToken(rawName);
    if (!lower || GENERIC_ACTORS[lower]) return 'unknown';

    // Exact match in learned map first
    if (learnedMap && learnedMap[lower]) return learnedMap[lower];
    // First word match (e.g. "Dia Viekone" -> "dia")
    var firstWord = lower.split(/[\s-]+/)[0];
    if (learnedMap && learnedMap[firstWord]) return learnedMap[firstWord];

    if (FEMALE_NAMES[lower] || FEMALE_NAMES[firstWord]) return 'female';
    if (MALE_NAMES[lower] || MALE_NAMES[firstWord]) return 'male';

    // Honorific-based hints on actor names like "Dia-chan" or "Lugh-kun"
    if (/-?(?:chan|onee-?san|onee-?chan|obaa-?san|hime|sama-girl)$/i.test(lower)) return 'female';
    if (/-?(?:kun|onii-?san|onii-?chan|oji-?san|aniki)$/i.test(lower)) return 'male';

    // Title-based match on actor field (e.g. "Lady Esri", "Queen", "Prince")
    if (FEMALE_TITLE_RE.test(rawName) && !MALE_TITLE_RE.test(rawName)) return 'female';
    if (MALE_TITLE_RE.test(rawName) && !FEMALE_TITLE_RE.test(rawName)) return 'male';

    // Generic role words on actor field
    if (/\b(?:girl|woman|female|mother|mom|sister|lady|queen|princess|maid|witch|waitress|actress|heroine)\b/i.test(rawName)) {
      return 'female';
    }
    if (/\b(?:boy|man|male|father|dad|brother|lord|king|prince|knight|butler|guard|soldier|old\s+man|hero)\b/i.test(rawName)) {
      return 'male';
    }

    return 'unknown';
  }

  function addVote(votes, name, gender, weight) {
    var key = String(name || '').toLowerCase();
    if (!key || key.length < 3 || NON_NAME_STOPWORDS[key]) return;
    if (!votes[key]) votes[key] = { female: 0, male: 0 };
    votes[key][gender] += weight;
  }

  // Pass 1: Dynamically learn character genders across the entire episode
  function learnEpisodeNames(cues) {
    var votes = Object.create(null);

    for (var i = 0; i < cues.length; i++) {
      var cue = cues[i];
      var text = String(cue && cue.text || '');
      if (!text) continue;

      // 1. Explicit Title + Name (strong vote = 3)
      var m;
      FEMALE_TITLE_NAME_RE.lastIndex = 0;
      while ((m = FEMALE_TITLE_NAME_RE.exec(text)) !== null) {
        addVote(votes, m[1], 'female', 3);
      }
      MALE_TITLE_NAME_RE.lastIndex = 0;
      while ((m = MALE_TITLE_NAME_RE.exec(text)) !== null) {
        addVote(votes, m[1], 'male', 3);
      }

      // 2. Same-sentence pronoun association: "Elara ... she/her/herself" (vote = 1)
      var hasF = /\b(?:she|her|hers|herself)\b/i.test(text);
      var hasM = /\b(?:he|him|his|himself)\b/i.test(text);
      if (hasF !== hasM) {
        var pronounGender = hasF ? 'female' : 'male';
        var sentences = text.split(/[.!?\n]+/);
        for (var s = 0; s < sentences.length; s++) {
          var sent = sentences[s];
          var sf = /\b(?:she|her|hers|herself)\b/i.test(sent);
          var sm = /\b(?:he|him|his|himself)\b/i.test(sent);
          if (sf === sm) continue;

          // Find capitalized name appearing BEFORE the pronoun in the same sentence
          var pronIdx = sent.search(sf ? /\b(?:she|her|hers|herself)\b/i : /\b(?:he|him|his|himself)\b/i);
          var before = sent.slice(0, pronIdx);
          var nameMatches = before.match(/\b[A-Z][a-z]{2,16}\b/g);
          if (nameMatches) {
            for (var n = 0; n < nameMatches.length; n++) {
              var cand = nameMatches[n];
              if (!NON_NAME_STOPWORDS[cand.toLowerCase()]) {
                addVote(votes, cand, pronounGender, 1);
                break; // Associate nearest leading proper noun
              }
            }
          }
        }
      }
    }

    var learned = Object.create(null);
    var keys = Object.keys(votes);
    for (var k = 0; k < keys.length; k++) {
      var name = keys[k];
      var v = votes[name];
      if (v.female >= 2 && v.female > v.male * 1.5) {
        learned[name] = 'female';
      } else if (v.male >= 2 && v.male > v.female * 1.5) {
        learned[name] = 'male';
      } else if (v.female >= 3 && v.male === 0) {
        learned[name] = 'female';
      } else if (v.male >= 3 && v.female === 0) {
        learned[name] = 'male';
      }
    }
    return learned;
  }

  // Detect who is being spoken TO in a line (vocative titles & names)
  function detectAddresseeInText(text, learnedMap) {
    var t = String(text || '').trim();
    if (!t) return 'unknown';

    // 1. Direct vocative titles (e.g. "Yes, Lady Dia!", "Thank you, my lady.", "Hey, sister!")
    var vocF = /\b(?:lady|miss|ms\.?|mrs\.?|princess|queen|duchess|goddess|empress|mama|mom|mother|sister|onee-?san|onee-?chan|obaa-?san|ma'am|milady|my\s+lady|young\s+lady)\b/i;
    var vocM = /\b(?:lord|mr\.?|mister|sir|prince|king|duke|emperor|papa|dad|father|brother|onii-?san|onii-?chan|oji-?san|aniki|young\s+master)\b/i;
    var hasFTitle = vocF.test(t);
    var hasMTitle = vocM.test(t);

    // Prefer a title at vocative position (start or after comma)
    var vocPosRe = /(?:^|,\s*)(?:hey\s+|oh\s+|wait\s+|yes\s+|no\s+|please\s+|thank\s+you\s+|sorry\s+)?(lady|miss|princess|queen|goddess|empress|mama|mom|mother|sister|onee-?san|onee-?chan|ma'am|milady|my\s+lady|young\s+lady|lord|mr\.?|mister|sir|prince|king|emperor|papa|dad|father|brother|onii-?san|onii-?chan|aniki|young\s+master)\b/i;
    var vm = t.match(vocPosRe);
    if (vm) {
      var tok = vm[1];
      if (vocF.test(tok)) return 'female';
      if (vocM.test(tok)) return 'male';
    }

    // 2. Comma-separated / initial / trailing character name vocative: "Dia, are you..." or "...right, Lugh?"
    var vocCandidates = [];
    var m1 = t.match(/^["'(\s]*(?:hey|oh|wait|well|listen|look|stop|come\s+on|please|sorry|thanks|thank\s+you)?[\s,]*([A-Z][a-z]{2,16})(?:-(?:chan|kun|san|sama|senpai|sensei))?\s*[,!?]/);
    if (m1) vocCandidates.push(m1[1] + (t.match(/^[^,!?]*-(chan|kun|san|sama|senpai|sensei)/i) ? '' : ''));
    var m2 = t.match(/,\s*([A-Z][a-z]{2,16}(?:-(?:chan|kun|san|sama|senpai|sensei))?)\s*[.!?…"'”)]*$/);
    if (m2) vocCandidates.push(m2[1]);
    var m3 = t.match(/^(?:hey|oh|wait|watch\s+out|thank\s+you|sorry)\s+([A-Z][a-z]{2,16}(?:-(?:chan|kun|san|sama|senpai|sensei))?)\b/i);
    if (m3) vocCandidates.push(m3[1]);

    for (var i = 0; i < vocCandidates.length; i++) {
      var name = vocCandidates[i];
      if (NON_NAME_STOPWORDS[name.toLowerCase().split('-')[0]]) continue;
      var g = lookupNameGender(name, learnedMap);
      if (g !== 'unknown') return g;
    }

    if (hasFTitle && !hasMTitle) return 'female';
    if (hasMTitle && !hasFTitle) return 'male';
    return 'unknown';
  }

  function analyzeEpisodeCues(cues) {
    if (!Array.isArray(cues) || cues.length === 0) {
      return { cues: cues || [], learnedNames: {} };
    }

    var learnedMap = learnEpisodeNames(cues);
    var prevDialogue = null;

    for (var i = 0; i < cues.length; i++) {
      var cue = cues[i];
      var text = String(cue.text || '');
      var actor = String(cue.actor || '').trim();
      var speakerGender = 'unknown';
      var addresseeGender = 'unknown';

      // Ignore signs/titles for conversational ping-pong state
      if (cue.isTopSign) {
        cue.speakerGender = 'unknown';
        cue.addresseeGender = 'unknown';
        continue;
      }

      // 1. Speaker from actor field (ASS / VTT <v Name>)
      if (actor && !GENERIC_ACTORS[cleanActorToken(actor)]) {
        speakerGender = lookupNameGender(actor, learnedMap);
      }

      // 2. Speaker from explicit self-reference in dialogue
      if (speakerGender === 'unknown') {
        var selfF = FEMALE_SELF_RE.test(text);
        var selfM = MALE_SELF_RE.test(text);
        if (selfF && !selfM) speakerGender = 'female';
        else if (selfM && !selfF) speakerGender = 'male';
      }

      // 3. Addressee from vocative name/title in dialogue
      addresseeGender = detectAddresseeInText(text, learnedMap);

      // Avoid marking speaker as addressing someone of the exact same explicit name
      if (actor && addresseeGender !== 'unknown') {
        var cleanAct = cleanActorToken(actor).split(/[\s-]+/)[0];
        if (cleanAct && text.toLowerCase().indexOf(cleanAct + ',') === 0 && speakerGender === addresseeGender) {
          // Rare edge case — keep as detected
        }
      }

      // 4. Conversational Ping-Pong with previous dialogue cue (<= 4500ms gap)
      if (prevDialogue) {
        var gapMs = cue.startMs - prevDialogue.endMs;
        var isClose = gapMs >= -500 && gapMs <= 4500;
        var differentActor = !actor || !prevDialogue.actor || cleanActorToken(actor) !== cleanActorToken(prevDialogue.actor);

        if (isClose && differentActor) {
          // If previous line addressed someone of known gender, this reply is likely from them!
          if (speakerGender === 'unknown' && prevDialogue.addresseeGender !== 'unknown') {
            if (REPLY_START_RE.test(text) || FIRST_PERSON_RE.test(text)) {
              speakerGender = prevDialogue.addresseeGender;
            }
          }
          // If current line speaks to "you" and previous speaker was known, infer addressee!
          if (addresseeGender === 'unknown' && prevDialogue.speakerGender !== 'unknown') {
            if (SECOND_PERSON_RE.test(text) && (speakerGender === 'unknown' || speakerGender !== prevDialogue.speakerGender || !actor)) {
              addresseeGender = prevDialogue.speakerGender;
            }
          }
        }
      }

      cue.speakerGender = speakerGender;
      cue.addresseeGender = addresseeGender;
      prevDialogue = cue;
    }

    return {
      cues: cues,
      learnedNames: learnedMap
    };
  }

  CRH.GenderAnalyzer = {
    FEMALE_NAMES: FEMALE_NAMES,
    MALE_NAMES: MALE_NAMES,
    lookupNameGender: lookupNameGender,
    learnEpisodeNames: learnEpisodeNames,
    detectAddresseeInText: detectAddresseeInText,
    analyzeEpisodeCues: analyzeEpisodeCues
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CRH.GenderAnalyzer;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

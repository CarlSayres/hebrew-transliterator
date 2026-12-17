(function () {
  const HEBREW_LETTER_RE = /[\u05d0-\u05ea]/;
  const MAQAF = "\u05be";
  const PSIK = "\u05c0";
  const SOF_PASUQ = "\u05c3";
  const OUTPUT_VOWEL_RE = /[aeiouō]$/i;
  const INPUT_VOWEL_RE = /^[aeiouō]/i;

  const MARKS = {
    SHEVA: "\u05b0",
    HATAF_SEGOL: "\u05b1",
    HATAF_PATAH: "\u05b2",
    HATAF_QAMATS: "\u05b3",
    HIRIQ: "\u05b4",
    TSERE: "\u05b5",
    SEGOL: "\u05b6",
    PATAH: "\u05b7",
    QAMATS: "\u05b8",
    HOLAM: "\u05b9",
    HOLAM_HASER: "\u05ba",
    QUBUTS: "\u05bb",
    DAGESH: "\u05bc",
    METEG: "\u05bd",
    SHIN_DOT: "\u05c1",
    SIN_DOT: "\u05c2",
    QAMATS_QATAN: "\u05c7"
  };

  const VOWEL_MARKS = new Set([
    MARKS.HATAF_SEGOL,
    MARKS.HATAF_PATAH,
    MARKS.HATAF_QAMATS,
    MARKS.HIRIQ,
    MARKS.TSERE,
    MARKS.SEGOL,
    MARKS.PATAH,
    MARKS.QAMATS,
    MARKS.HOLAM,
    MARKS.HOLAM_HASER,
    MARKS.QUBUTS,
    MARKS.QAMATS_QATAN
  ]);

  const LONG_VOWELS = new Set([
    MARKS.QAMATS,
    MARKS.TSERE,
    MARKS.HOLAM,
    MARKS.HOLAM_HASER
  ]);

  const TROPE_RANGES = [
    [0x0591, 0x05ae],
    [0x05bd, 0x05bd]
  ];

  const POSITIONAL_TROPE_EDGES = new Map([
    ["\u0592", "end"], // segol
    ["\u0599", "end"], // pashta
    ["\u05a0", "start"], // telisha gedola
    ["\u05a9", "end"], // telisha qetana
    ["\u05ad", "start"], // dehi
    ["\u05ae", "end"] // zinor
  ]);

  const FINAL_GUTTURALS = new Set(["ח", "ע", "ה"]);
  const BEFORE_FURTIVE_PATAH = new Set([MARKS.TSERE, MARKS.HOLAM, MARKS.HOLAM_HASER, MARKS.QUBUTS]);
  // With qamatz, -ayim can also be final-stressed (e.g. שְׁפָיִם).
  // Restrict the pausal reading to stems attested with stress before yod.
  const pausalAyimStems = new Set(`
    אזנים מאזנים אלפים אפים אפסים אפרים ארבעתים ירושלים ירכתים מים מצרים צהרים ברכים שמים שנים
    גתים דבלים דבלתים אבנים חמתים ידים כרעים מחנים משפתים ערבים קרנים רגלים רחים מצלתים שערים
    גדרתים דלתים מאתים שתים חלצים חמרתים יומים ימים ככרים כלאים כנפים כפים לחתים עינים
    חרונים שדים מתנים נהרים נעלים ספרוים פעמים פרוים קריתים רשעתים שבעתים שנתים שפתים כפלים מגפים שולים
  `.trim().split(/\s+/u));
  function hasPenultimateAyim(spelling) {
    if (/ַ[ּׁׂ]*יִם$/u.test(spelling)) return true;
    if (!/ָ[ּׁׂ]*יִם$/u.test(spelling)) return false;
    const letters = stripMarks(spelling);
    // Retain lexical initial letters that can themselves look like a prefix.
    const possiblePrefix = letters.match(/^ו?ש?[בכלמהד]?/u)[0];
    for (let start = 0; start <= possiblePrefix.length; start++) {
      if (pausalAyimStems.has(letters.slice(start))) return true;
    }
    return false;
  }

  // In these segolate nouns the second patach breaks up a consonant cluster.
  // The same two vowels in אַחַת and אַחַר do not determine noun stress.
  const gutturalNounStems = new Set((
    "דַעַת בַעַל פַחַד נַחַת שַׁעַר רַעַשׁ צַעַר נַעַר שַׁחַר כַעַס פַעַם טַעַם " +
    "זַעַם לַהַב נַחַל יַעַר לַחַץ רַחַם רַעַם לַהַט זַעַף סַעַר לַעַג שַׁחַל " +
    "נֹעַם פֹעַל אֹרַח זֹהַר נֹגַהּ שֹׁחַד רֹבַע טֹרַח שֹׂבַע גֹבַהּ תֹאַר כֹבַע " +
    "שֹׁהַם צֹעַן רֹחַב נֹעַר בֹעַז צֹהַר צֹחַר מֹהַר רֹמַח נֹחַם טֹהַר " +
    "גֹבַה דֹחַק נֹסַח בֹחַן"
  ).split(" ").map(normalize));
  function hasGutturalNounStress(spelling) {
    const match = /^(?:ו[ְַָּ])?(?:שֶּ?ׁ)?(?:[בכל][ְִַָ]ּ?|כִּבְ|ה[ַָ]|מ[ִֵ])?([א-ת][ַֹ]?ּ?[ׁׂ]?(?:וֹ)?[א-ת]ַ[א-ת]ּ?[ׁׂ]?)$/u.exec(spelling);
    if (!match) return false;
    // Normalize the stem's initial dagesh and full/defective holam. Keep
    // the mappiq of נֹגַהּ, and leave a verbal pattern such as נוֹלַד alone.
    const stem = match[1].replace(/^([א-ת][ַֹ]?)ּ/u, "$1").replace(/^([א-ת])([ׁׂ]?)וֹ/u, "$1ֹ$2");
    return gutturalNounStems.has(stem);
  }
  const BEGAD_KEFAT = new Set(["ב", "ג", "ד", "כ", "ך", "פ", "ף", "ת"]);

  function normalize(text) {
    return text.normalize("NFD").replace(/\u034f/g, "");
  }

  function hasHebrew(value) {
    return /[\u05d0-\u05ea]/.test(value);
  }

  function stripMarks(value) {
    return normalize(value).replace(/[\u0591-\u05c7]/g, "");
  }

  function stripTropeAndMeteg(value) {
    return normalize(value).replace(/[\u0591-\u05af\u05bd\u05bf]/g, "");
  }

  // These prayer-book spellings have an undotted sin. Yisrael also lacks
  // its sh'va, which distinguishes it from a sin carrying a shared holam.
  const missingSinPointing = new Map([
    ["וְעָשוּ", "שׂ"], ["לַעֲשות", "שׂ"], ["וְלַעֲשות", "שׂ"], ["רֶמֶש", "שׂ"],
    ["לַעֲשוֹת", "שׂ"], ["וְלַעֲשוֹת", "שׂ"],
    ["לְיִשרָאֵל", "שְׂ"], ["וְיִשרָאֵל", "שְׂ"], ["נַעֲשוּ", "שׂ"], ["שֶׁעָשוּ", "שׂ"],
    ["שֶׁעָשָה", "שָׂ"], ["וַתַּעַש", "שׂ"], ["עָשִֹיתָ", "שִׂ"], ["יָשִים", "שִׂ"],
    ["בְּמַשָּא", "שָּׂ"], ["הַשָדֶה", "שָּׂ"], ["הַשָּעִיר", "שָּׂ"], ["הַנְּשוּאִים", "שׂ"],
    ["יִשָֹרָאֵל", "שְׂ"], // prayer for redemption, parallel to יִשְׂרָאֵל
    ["חֲשךְ", "שֹׂ"], ["חֲשֹךְ", "שֹׂ"], ["וַיֶּחֱשף", "שֹׂ"], ["וְשנְאֵי", "שֹׂ"]
  ].map(([word, reading]) => [normalize(word), reading]));

  const maasehHeads = new Set(["ידיך", "רוקח", "ידי", "ידיו"]);
  // These prayer spellings omit the holam on a consonant. Each listed word
  // has a fully pointed parallel; preserve every other point in the input.
  const attestedPrayerReadings = new Map();
  for (const word of `
    וְתִירֹשְׁךָ יַעֲקֹב לְיַעֲקֹב בְּיַעֲקֹב אַהֲרֹן פַּרְעֹה בְּפַרְעֹה הָאֱמֹרִי הַמֹּרִיָּה
    וַיֹּאמֶר וַתֹּאמֶר מְאֹד אָנֹכִי קְטֹרֶת אֹיְבֶיךָ אֹיְבַי וְאֹיְבַי כֹּחַ גְּבוּרֹתָיו
    הַכֹּהֵן הַכֹּהֲנִים לְטֹטָפֹת לְטוֹטָפֹת לְדֹרֹתָם דֹרֹתֵיכֶם הָאָרֹן פִּתְאֹם
    בַּבֹּקֶר בַבֹּקֶר הַבֹּקֶר בַּקֹּדֶשׁ לַהֲדֹם לַחֹדֶשׁ אֹהָלֶיךָ וְהָאֱלֹהִים
    לִשְׁחֹט נִיחֹחִי לִשְׁפֹּט לַאֲבֹתֵינוּ מֹפְתָיו וּמֹפְתִים תְהֹמֹת בָאֱלֹהִים
    בְּזֹאת מֵרָחֹק לְאֹהֲבֵי מְבֹרָךְ
  `.trim().split(/\s+/u)) {
    const reading = normalize(word);
    attestedPrayerReadings.set(reading.replaceAll(MARKS.HOLAM, ""), { reading });
  }

  // Less distinctive spellings require an attested neighbor. For example,
  // בְּתף in Psalm 150 is the drum, and אֶרְדּף in the Song of the Sea is
  // the enemy's “I will pursue.” A detached word has less evidence.
  for (const [word, before, after] of [
    ["סֹלֶת", "האיפה עשרנים עשרון", ""], ["הָעֹלָה", "עצי תורת", "על והקטיר"],
    ["עֲבֹדָה", "מלאכת", ""], ["לְעֹלָה", "השה ויעלהו", "על"], ["אֶסְבֹּל", "אני ואני", ""],
    ["חֹדֶשׁ", "עלת ראש", "אדר"], ["בַּלֹּתִי", "קרני", "בשמן"], ["בַּכֹּל", "ומלכותו מושל ויעקב", ""],
    ["יֹאבֵדוּ", "איביך", "יתפרדו"], ["וְיָבֹא", "", "מלך"], ["וַהֲשֵׁבֹתָ", "היום", "אל"],
    ["וּמִשֹּׁאַת", "", "רשעים"], ["אֹמֶר", "יביע אין", ""], ["וּבְרֹב", "לתשועה אויב", "חילו גאונך"],
    ["בְּתֹף", "במחול הללוהו", "ומחול וכנור"], ["בִמְצוֹלֹת", "השלכת ירדו", "כמו"],
    ["יִדֹּם", "ולא", ""], ["וַיַּעֲקֹד", "העצים", ""], ["תֹּאכַל", "", "האש"],
    ["בְּאֹהֶל", "", "מועד"], ["הָאֲדֹנִים", "לאדני", ""], ["הַשֹּׁמֵר", "", "אמת"],
    ["וְרֹכְבוֹ", "סוס", "רמה"], ["תַּהֲרֹס", "", "קמיך"], ["חֲרֹנְךָ", "תשלח", ""],
    ["נֹזְלִים", "נד", "קפאו"], ["אֶרְדֹּף", "אויב", "אשיג"], ["יֹאחֲזֵמוֹ", "מואב", "רעד"],
    ["נָמֹגוּ", "רעד", "כל"], ["בִּגְדֹל", "", "זרועך"], ["בְּאֹרַח", "ונחני", "מישור"],
    ["יִלְקֹטוּן", "להם", "תפתח"], ["תֹּסֵף", "", "רוחם"], ["תַעֲבֹט", "לא", "ומשלת"],
    ["אֲחֹתִי", "לגני", "כלה"],
    ["אֹהֶל", "", "מועד"], ["לְחֹק", "ליעקב", ""], ["פֹּעֲלֵי", "", "און"],
    ["אֹהֲבָיו", "כל", ""], ["שָׁמֹעַ", "", "תשמעו"], ["יַעֲבֹרוּן", "בל", ""],
    ["הָרֹאשׁ", "", "ירד"], ["נַפְשֹׁתֵיכֶם", "את", ""]
  ]) {
    const reading = normalize(word);
    addPrayerReading(reading.replaceAll(MARKS.HOLAM, ""), reading, before, after);
  }

  // These prayer spellings omit a sin dot, often together with its vowel.
  // Require the recognizable phrase for ambiguous forms (e.g. princes in
  // Psalm 148, animals of the field in Psalm 104, and the Priestly Blessing).
  for (const [spelling, reading, before, after] of [
    ["עָשר", "עָשָׂר", "ואחד ששה שנים בשלשה בארבעה ובחמשה שלשה ארבעה עשתי"],
    ["כְּבָשים", "כְּבָשִׂים", "", "בני"], ["כְבָשים", "כְבָשִׂים", "", "בני"],
    ["עֶשרנִים", "עֶשְׂרֹנִים"], ["יַעֲשה", "יַעֲשֶׂה"], ["מַעֲשיךָ", "מַעֲשֶׂיךָ"],
    ["עָשיתָ", "עָשִׂיתָ", "אשר אתה ולך ישראל בחכמה"],
    ["עָשה", "עָשָׂה", "אשר שמים למטר לא ימים יהוה", "בשמים ירח"],
    ["יִשמַח", "יִשְׂמַח", "קדשו בו לעולם חסידים", "לב לבנו משה יהוה ישראל"],
    ["לַכֶּבֶש", "לַכֶּבֶשׂ", "ההין בשמן ועשרון"], ["הַכֶּבֶש", "הַכֶּבֶשׂ", "", "אחד השני"],
    ["וְיָשם", "וְיָשֵׂם", "אליך", "לך"], ["תַּעֲשה", "תַּעֲשֶׂה", "מה אחד השני וכנסכו"],
    ["תַעֲשוּ", "תַעֲשׂוּ", "לא"], ["יְשבֵּרוּ", "יְשַׂבֵּרוּ", "אליך"],
    ["וּמַשבִּיעַ", "וּמַשְׂבִּיעַ", "ידך", "לכל"], ["וּמַעֲשה", "וּמַעֲשֵׂה", "", "ידיו ידינו"],
    ["בְּשיבָה", "בְּשֵׂיבָה", "ינובון ראשך"], ["עָשור", "עָשׂוֹר", "בנבל עלי"],
    ["אַשבִּיעֵהוּ", "אַשְׂבִּיעֵהוּ"], ["וְהִנָּשאוּ", "וְהִנָּשְׂאוּ"], ["עָשיתִי", "עָשִׂיתִי"],
    ["אֶשּא", "אֶשָּׂא", "ואני", "ואני"], ["וַיִּשּא", "וַיִּשָּׂא", "", "אברהם"],
    ["וַיָּשם", "וַיָּשֶׂם", "העלה בנו"], ["הַשּה", "הַשֶּׂה", "", "לעלה"],
    ["חָשכְתָּ", "חָשַׂכְתָּ", "ולא"], ["וְנִשמְחָה", "וְנִשְׂמְחָה"], ["וַעֲשיתֶם", "וַעֲשִׂיתֶם"],
    ["כַּשּלְמָה", "כַּשַּׂלְמָה", "אור"], ["שיחִי", "שִׂיחִי", "נא עליו"],
    ["וְשמו", "וְשָׂמוֹ", "המזבח", "אצל"], ["הָעֲשיָה", "הָעֲשֻׂיָה", "תמיד", "בהר"],
    ["שקִּי", "שַׂקִּי", "פתחת"], ["בַּשּרוּ", "בַּשְּׂרוּ", "", "מיום"],
    ["וְנַשּאֵם", "וְנַשְּׂאֵם", "ורעם"], ["יָשיש", "יָשִׂישׂ", "מחפתו", "כגבור"],
    ["וּשפָתֶיךָ", "וּשְׂפָתֶיךָ"], ["אֲשגְּבֵהוּ", "אֲשַׂגְּבֵהוּ"],
    ["עשיהֶם", "עֹשֵׂיהֶם", "יהיו"], ["יִשאוּ", "יִשְׂאוּ", "קולם", "נהרות"],
    ["שרִים", "שָׂרִים", "לאמים לאמים."], ["בְּעשיו", "בְּעֹשָׂיו", "ישראל"],
    ["כַּשדִּים", "כַּשְׂדִּים", "מאור"], ["וְשמְתָּ", "וְשַׂמְתָּ", "כשדים", "שמו"],
    ["אַשּיג", "אַשִּׂיג", "ארדף"], ["בְּשדְךָ", "בְּשָׂדְךָ", "עשב", "לבהמתך"],
    ["שדָי", "שָׂדָי", "חיתו"], ["יְשבֵּרוּן", "יְשַׂבֵּרוּן", "אליך"]
  ]) addPrayerReading(spelling, reading, before, after);

  // Other partially pointed words can represent different readings in the
  // same edition, e.g. an offering (עֹלָה) or a verb (עָלָה). Keep the
  // original consonants and apply the reading attested in the quoted phrase.
  for (const [spelling, reading, before, after] of [
    ["יְשִׂמְךְ", "יְשִׂמֵךְ", "", "אלהים"], // Friday-night blessing for daughters
    ["קדֶשׁ", "קֹדֶשׁ", "טהור שמה בהדרת שבת שרפי מקרא אדמת העולה בין"],
    ["יאמֵרוּ", "יֹאמֵרוּ", "נוראתיך מלכותך ברוך"], ["עלַת", "עֹלַת", "", "תמיד שבת התמיד חדש"],
    ["לֵאמר", "לֵאמֹר"], ["עלָה", "עֹלָה", "עצי ליום תקריבו האחד אשה והקרבתם"],
    ["הָאֱלהִים", "הָאֱלֹהִים"], ["מְלא", "מְלֹא", "גדול צבאות צבאות.", "חפניו"],
    ["לְכל", "לְכֹל", "עליון קראיו קראיו. והמתנשא"], ["עָון", "עָוֺן", "יכפר נשא ולסליחת"],
    ["עשֵׂה", "עֹשֵׂה", "", "שמים"], ["לֵאלהִים", "לֵאלֹהִים", "עז לכם הרנינו"],
    ["בְּכל", "בְּכֹל", "ולתהלה אוריתה"], ["יַעֲבר", "יַעֲבֹר", "כי עד ולא"],
    ["נתֵן", "נֹתֵן", "הים לעשוקים אלהיך יהוה", "באוצרות לחם"], ["שׁכֵן", "שֹׁכֵן", "מציון מציון. ונשא", "בציון"],
    ["גְּדלִים", "גְּדֹלִים", "אורים מלכים"], ["אהֵב", "אֹהֵב", "חיים באמונה", "צדיקים ימים צדקה"],
    ["אתָם", "אֹתָם", "וקשרתם ולמדתם ועשיתם"], ["לעַמּוֹ", "לְעַמּוֹ", "עז"],
    ["יהַלְלֶךָּ", "יְהַלְלֶךָּ"], ["גְּדלות", "גְּדֹלוֹת", "נפלאות עם"],
    ["שֶׁיּרֵד", "שֶׁיֹּרֵד", "אהרן חרמון"], ["וַיַּעֲרךְ", "וַיַּעֲרֹךְ", "המזבח"],
    ["מאזְנַיִם", "מֹאזְנַיִם", "וכשחק"], ["וּלְבנָה", "וּלְבֹנָה", "סמים", "זכה"],
    ["רקַח", "רֹקַח", "קטרת", "מעשה"], ["יצֵא", "יֹצֵא", "כחתן", "מחפתו"],
    ["בִּגְבוּרת", "בִּגְבוּרֹת", "", "שמונים"], ["יַהֲלךְ", "יַהֲלֹךְ", "באפל"],
    ["וּלְכל", "וּלְכֹל", "הבשן", "ממלכות"], ["ערֵב", "עֹרֵב", "לבני"],
    ["הַגְּדלָה", "הַגְּדֹלָה", "היד"], ["תְהִלּת", "תְהִלֹּת", "נורא"],
    ["לֶאֱכל", "לֶאֱכֹל", "מרעים"], ["ראשִׁי", "רֹאשִׁי", "ירום"],
    ["שְׁמנָה", "שְׁמֹנָה", "פרים"], ["לדֹרֹתָם", "לְדֹרֹתָם"], ["יִרְדּפוּנִי", "יִרְדְּפוּנִי"],
    ["ירֵד", "יֹרֵד", "הראש"], ["שׁלֵחַ", "שֹׁלֵחַ", "אנכי", "לכם"],
    ["ישְׁבוֹת", "יֹשְׁבוֹת", "בחלב"], ["לְיִשׂרָאֵל", "לְיִשְׂרָאֵל"], ["האָדָם", "הָאָדָם", "יחיה"],
    ["וַיִּפְגּעוּ", "וַיִּפְגְּעוּ", "לדרכו לדרכו."], ["יְשַׂבּרוּ", "יְשַׂבְּרוּ", "", "יורדי"],
    ["מִזְבּחֹתָם", "מִזְבְּחֹתָם", "", "ושברתם"], ["וְהַחִוּי", "וְהַחִוִּי", "", "והיבוסי"]
  ]) addPrayerReading(spelling, reading, before, after);

  addPrayerReading("בַּחשֶׁךְ", "בַּחֹשֶׁךְ"); // 1 Samuel 2:9, Psalm 112:4
  addPrayerReading("לֹאיִל", "לָאַיִל", "ההין בשמן"); // the ram in Numbers 28:14, 15:6
  addPrayerReading("הַוָּוֹת", "הַוּוֹת", "כסא מדבר"); // Psalms 94:20, 91:3
  addPrayerReading("כְּרב", "כְּרֹב", "", "גדלו"); // Psalm 150:2
  addPrayerReading("בִּגְבוּרתָיו", "בִּגְבוּרֹתָיו");

  function addPrayerReading(spelling, reading, before = "", after = "") {
    const entry = { reading: normalize(reading) };
    if (before || after) {
      entry.before = before.split(" ").filter(Boolean);
      entry.after = after.split(" ").filter(Boolean);
    }
    attestedPrayerReadings.set(normalize(spelling), entry);
  }

  function prayerNeighbor(tokens, i, step) {
    const gap = tokens[i + step], neighbor = tokens[i + 2 * step];
    if (neighbor?.type !== "hebrew") return "";
    // Some siddurim use a period for a pause inside a verse. Match that
    // boundary only when it is present in the recorded phrase (Psalm 148:11).
    if (step < 0 && gap?.type === "other" && /^\.[ \t]+$/u.test(gap.value)) return stripMarks(neighbor.value) + ".";
    if (!(gap?.type === "maqaf" || (gap?.type === "other" && /^[\s,]+$/u.test(gap.value)))) return "";
    return stripMarks(neighbor.value);
  }
  // These readings have incompatible points on an explicitly dotted shin.
  const conflictingPrayerPoints = new Map([
    ["נשֵֹׁא", "נֹשֵׂא"], // Exodus 34:7 in Tachanun
    ["מַשְֹׁטִין", "מַשְׂטִין"], // the adversary in Tefilat HaDerekh
    ["נָשׁׂם", "נָשֹׁם"] // the mahzor prints shin plus holam in "breathe"
  ].map(([source, reading]) => [normalize(source), normalize(reading)]));

  function applyPointing(word, reading) {
    const letters = reading.match(/[א-ת]\p{M}*/gu);
    let index = 0;
    return normalize(word.replace(/[א-ת]\p{M}*/gu, cluster =>
      letters[index++] + cluster.replace(/[^\u0591-\u05af\u05bd\u05bf\u05c4\u05c5]/gu, "")));
  }
  // Some prayer editions encode the upper-left sin dot as holam even when
  // the letter already has its own vowel. A preceding unpointed consonant
  // might own the holam instead, so require its vocalization to be explicit.
  const shinWithTwoVowels = /ש(?!\p{M}*[ׁׂ])(?=\p{M}*ֹ)(?=\p{M}*[\u05b0-\u05b8\u05bb\u05c7])\p{M}+/gu;
  function restoreSinDot(word) {
    return word.replace(shinWithTwoVowels, (letter, index) => {
      if (index && !/(?:[\u05b0-\u05bb\u05c7]|ו\p{M}*ּ)\p{M}*$/u.test(word.slice(0, index))) return letter;
      return normalize(letter.replace(MARKS.HOLAM, MARKS.SIN_DOT));
    });
  }
  // Parallel prayer editions place the same meteg on a vowel without the
  // editorial segol sign on the preceding sh'va. Match the complete marking
  // so genuine cantillation and other meteg placements retain their meaning.
  const annotatedPrayerShevas = new Set([
    "וְקִיְּ֒מָֽנוּ", "קִדְּ֒שָֽׁנוּ", "וְקַבְּ֒צֵֽנוּ", "שׁוֹמְ֒רֵֽנוּ",
    "אֲבָרְ֒כֶֽךָּ", "אֲבָרְ֒כֶֽךָ"
  ].map(normalize));

  // Some siddur editions use U+0592 as an editorial sh'va sign. Lev Shalem
  // prints a silent sh'va at these positions. Other marks on the same word
  // still count, including the second signed sh'va in Hodu's בִּהְיוֹתְכֶם.
  const editorialSegolPositions = new Map();
  for (const [index, words] of [
    [1, `לִכְבוֹד בִּרְקִיעַ בִּנְךָ בִּמְקוֹם בִּקְהַל בִּלְבָבוֹ הַיְשׁוּעָה בִּטְחוּ
         בִּגְבוּרָה בִּרְצוֹנְךָ לַיְשָׁרִים בִּשְׁמֵי כַּיְרִיעָה בִּתְהִלָּתֶךָ בִּגְרוֹנָם
         בִּלְשׁוֹן בִּמְרוֹמָיו בִּהְיוֹתְכֶם בִּמְשִׁיחָי בִּמְקֹמוֹ בִּמְהֵרָה בִּכְלָל
         בִּרְכָתָא בִּשְׁבָחוֹת בִּקְדֻשָּׁה בִּתְשׁוּבָה בִּשְׁלוֹמֶךָ בִּקְדֻשָּׁתוֹ הַיְצוּרִים`],
    [2, `וְלִכְבוֹד וְהַיְבוּסִי וּבִשְׁעָרֶיךָ וּבִנְבִיאַי וּבִדְבַר וּבִשְׁמֵי וּבִזְמַן
         וּבִזְמִירוֹת וּבִנְעִימָה`]
  ]) {
    for (const word of words.split(/\s+/u)) editorialSegolPositions.set(normalize(word), index);
  }

  // An empty entry applies to that exact pointing. For homographs, the
  // neighboring words distinguish a prefix from a lexical opening or infinitive.
  const contextualPrefixBoundaries = new Map([
    ["מִעֵטוּ"], ["מִכָיְהוּ"], ["בַעֲדִי"], ["מִלֲלַי"], ["מִלְלַי"],
    ["בַּעֲדִי", "והתפלל העתירו גדר מגן יגמר", "ובעד"],
    ["מִלֹּא", "בית"], ["הַצֵּל", "", "יצילנו לקחים"],
    ["מֵרֵעֵהוּ", "ואל", "ופיכל"], ["לָאַט", "והמלך"],
    ["מֵאֵין", "", "יבמי"], ["מֵאֵן", "", "יבמי"],
    ["הַעַל", "אלי"], ["מִדַּבֵּר", "הקול", "אלי"],
    ["מֵעִיר", "הנני", "מלוש ומעלה"], ["מִנִּי", "", "ואשכנז"],
    ["מִדִּין", "", "וסככה והלכי"], ["לַפִּיד", "וישם"],
    ["מִיָּמִין", "", "מעדיה"], ["לָאֵל", "בן"],
    ["הָרֹאֶה", "ושמואל שמואל עד לפנים בזה בית אנכי חנני אל יראה כל", "", true],
    ["הָעִירָה", "ויבאו רגליך ישראל המים לבוא וישבו העם אתו", "", true],
    ["הָרֵעַ", "אהב וכל", "ואח לאיש", true],
    ["הָרֹעִים", "הבקר בכלי אביר עתה נאות ויבאו מיד ירעו וירעו לכן אל עוד ידעוני נבערו על הרעים הילילו מן צעקת משכנות יללת שלשת", "", true],
    ["הָעֵד", "שקר", "שקר", true],
    ["בָּחֳרִי", "", "אף", true],
    ["בַּחוּרִים", "הפח", "כלם כולם", true], // Isaiah 42:22, in holes
    ["לָרוּם", "שמים", "וארץ", true], // Proverbs 25:3, height; Ezekiel 10:16, to rise
    ["לָרִיב", "", "וישבו", true], // II Chronicles 19:8, for disputes
    ["לָרֹב", "וצאן וברזל ונחשת ארזים דויד דם כי ועמך שיש וזבחים הים עוד בשפלה עצים האלה וזהב ובשמים המזון צאן מישראל לחיל וכבוד ובקר בהם כסף חיל בנה עלה לא קהל כהנים הכל שלח השמים ויפרץ וידגו ותושיה ותשיה ארבה כארבה מאכל ובגדים", "למסמרים לרכב", true]
  ].map(([word, left, right, separate = false]) => [normalize(word), {
    separate, always: !left && !right, left: left?.split(" ").filter(Boolean), right: right?.split(" ").filter(Boolean)
  }]));

  // These spellings have different accents in different verses. Restore the
  // verse reading in an unaccented quotation when its neighbors identify it.
  const phraseStress = new Map();
  for (const [reading, left, right] of [
    ["ק֥וּמִי", null, "אורי"], ["א֖וֹרִי", "קומי"], // Isaiah 60:1
    ["אֵיכָ֖כָה", null, "אלבשנה אטנפם"], // Song of Songs 5:3
    ["בְּאֵ֣רָה", null, "שבע"], // Genesis 46:1, toward Beersheba
    ["אָ֣נָה", null, "נפל"], // II Kings 6:6
    ["מָ֙רָה֙", "כי", "נפש"], // I Samuel 30:6
    ["בָּ֔אָה", "השמש", "ועלטה"], // Genesis 15:17
    ["בָּ֣אָה", "והשמעה והשמועה", "עד"] // I Kings 2:28
  ]) {
    const word = stripTropeAndMeteg(normalize(reading));
    if (!phraseStress.has(word)) phraseStress.set(word, []);
    phraseStress.get(word).push({ reading: normalize(reading), left: left?.split(" "), right: right?.split(" ") });
  }

  function resolvePrayerPointing(tokens, ruleset) {
    for (const [i, token] of tokens.entries()) {
      if (token.type !== "hebrew") continue;
      if (annotatedPrayerShevas.has(token.value)) {
        token.value = token.value.replace("\u0592", "");
        continue;
      }
      // In Ha Lahma Anya the two invitations have kal. Give the selected
      // word its own reading so it stays distinct from kol in the same audio.
      if (ruleset?.id === "rhodesli" && stripTropeAndMeteg(token.value) === "כָּל") {
        const gap = tokens[i + 1], next = tokens[i + 2];
        if (next?.type === "hebrew" && (gap.type === "maqaf" || /^\s+$/u.test(gap.value)) &&
            /^דִּ?(?:כְפִין|צְרִיךְ)$/u.test(stripTropeAndMeteg(next.value))) {
          token.value = token.spokenReading = token.value.replace(MARKS.QAMATS, MARKS.PATAH);
          continue;
        }
      }
      // Prayer editions sometimes encode holam as a sin dot on another
      // consonant (עׂז, כָּמׂכָה). Keep a pointed vowel or sh'va; leave a
      // dot beside an undotted shin ambiguous.
      if (token.value.includes(MARKS.SIN_DOT)) {
        token.value = token.value.replace(/[א-רת](?!\p{M}*[\u05b0-\u05bb\u05c7])\p{M}*ׂ\p{M}*(?=[א-ת])/gu,
          (cluster, index, word) => {
            if (/ש(?!\p{M}*[ׁׂ])\p{M}*$/u.test(word.slice(0, index)) ||
                /^ש(?!\p{M}*[ׁׂ])/u.test(word.slice(index + cluster.length))) return cluster;
            return normalize(cluster.replace(MARKS.SIN_DOT, MARKS.HOLAM));
          });
      }
      // Plene נוֹכַח needs context: "opposite" has initial stress, while the
      // past verb "became convinced" has final stress. נֹכַח has a lexical default.
      if (/^(?:לְ)?נוֹכַח$/u.test(token.value)) {
        const gap = tokens[i + 1], next = tokens[i + 2];
        const head = next?.type === "hebrew" && (gap.type === "maqaf" || /^\s+$/u.test(gap.value))
          ? stripTropeAndMeteg(next.value) : "";
        if (token.value.startsWith("לְ") || ["אֵשׁ", "אֵל", "בֵּית", "פֶּתַח", "פְּנֵי", "פָּנָיו"].includes(head)) {
          token.value = token.spokenReading = token.value.replace(MARKS.HOLAM, MARKS.HOLAM + MARKS.METEG);
          continue;
        }
      }
      // The pausal noun in “resounding cymbals” (Psalm 150:5, שָׁ֑מַע)
      // differs from the verb “he heard”. Keep the reading when selected.
      if (token.value === "שָׁמַע" && prayerNeighbor(tokens, i, -1) === "בצלצלי") {
        token.value = token.spokenReading = normalize("שָֽׁמַע");
        continue;
      }
      const spelling = stripTropeAndMeteg(token.value);
      // London has min kal here, Amsterdam min kol. Give the selected
      // word a distinct audio spelling even if both vowels occur together.
      if ((ruleset?.id === "amsterdam" || ruleset?.id === "london") && spelling === "כָּל" &&
          prayerNeighbor(tokens, i, -1) === "מן" && prayerNeighbor(tokens, i, 1) === "ברכתא") {
        const vowel = ruleset.id === "london" ? MARKS.PATAH : MARKS.QAMATS_QATAN;
        token.value = token.spokenReading = normalize(token.value.replace(MARKS.QAMATS, vowel));
        continue;
      }
      // The Haftarah blessing leaves עוד unpointed between these two words.
      if (ruleset?.pointHaftarahOd && token.value === "עוד" &&
          prayerNeighbor(tokens, i, -1) === "ינחלו" && prayerNeighbor(tokens, i, 1) === "אחרים") {
        token.value = token.spokenReading = normalize("עוֹד");
      }
      // After עַד, בֹּאִי means “my coming” (Genesis 48:5, I Kings 22:27).
      // The imperative “come” has its own lexical stress in both spellings.
      if (token.value === "בֹּאִי" || token.value === "בּוֹאִי") {
        const gap = tokens[i - 1], previous = tokens[i - 2];
        if (previous?.type === "hebrew" && stripTropeAndMeteg(previous.value) === "עַד" &&
            (gap.type === "maqaf" || /^\s+$/u.test(gap.value))) {
          token.value = token.spokenReading = token.value.replace("אִ", "אִ֥");
        }
      }
      // Psalm 69:19 points the imperative "draw near to my soul" with
      // kamatz katan. Deuteronomy 15:9 has a long vowel in "the year is near".
      if (spelling === "קָרְבָה" && token.value.startsWith("קָר") &&
          prayerNeighbor(tokens, i, 1) === "אל" && stripTropeAndMeteg(tokens[i + 2].value) === "אֶל" &&
          prayerNeighbor(tokens, i + 2, 1) === "נפשי") {
        token.value = token.spokenReading = token.value.replace("קָ", "קׇ");
      }
      const phrases = phraseStress.get(token.value);
      if (phrases && tokens[i + 1]?.type !== "maqaf") {
        const match = phrases.find(({ left, right }) =>
          (!left || left.includes(prayerNeighbor(tokens, i, -1))) &&
          (!right || right.includes(prayerNeighbor(tokens, i, 1))));
        if (match) token.value = token.spokenReading = match.reading;
      }
      // Isaiah 66:7. The accent retracts before זָכָר. Keep it with a selection.
      if ((token.value === "וְהִמְלִיטָה" || token.value === "הִמְלִיטָה") &&
          prayerNeighbor(tokens, i, 1) === "זכר") {
        token.value = token.spokenReading = token.value.replace("לִ", "לִ֥");
        continue;
      }
      const prefixKey = spelling.replaceAll(MARKS.QAMATS_QATAN, MARKS.QAMATS);
      let boundary = contextualPrefixBoundaries.get(prefixKey);
      let prefixIndex = 0;
      if (!boundary && prefixKey.startsWith("וְ")) {
        boundary = contextualPrefixBoundaries.get(prefixKey.slice(2));
        prefixIndex = 1;
      }
      if (boundary && (boundary.always || boundary.left?.includes(prayerNeighbor(tokens, i, -1)) ||
          boundary.right?.includes(prayerNeighbor(tokens, i, 1)))) {
        token.prefixBoundary = { index: prefixIndex, separate: boundary.separate };
      }
      // These two MAM readings have ordinary final kamatz and two pashtas.
      // Recover that pointing in an unaccented copy of the same phrase.
      if ((token.value === "וַיָּמָד" && prayerNeighbor(tokens, i, 1) === "אל" &&
           stripTropeAndMeteg(tokens[i + 2].value) === "אֵל") ||
          (token.value === "וַיָּקָץ" && prayerNeighbor(tokens, i, 1) === "בישראל")) {
        token.value = token.spokenReading = token.value.replace("יָּ", "יָּ֙") + "֙";
        continue;
      }
      // I Kings 10:28 also admits the reading “from Kue”. Preserve the
      // existing reading in the merchants' phrase. Mark the qof's sh'va
      // as vocal in the private reading so selections keep it as well.
      if (spelling === "מִקְוֵה" && prayerNeighbor(tokens, i, -1) === "יקחו" &&
          prayerNeighbor(tokens, i, 1) === "במחיר") {
        token.value = token.spokenReading = normalize(token.value.replace(/קְ(?!֒)/u, "קְ֒"));
        continue;
      }
      const attested = attestedPrayerReadings.get(spelling);
      if (attested && (!attested.before || attested.before.includes(prayerNeighbor(tokens, i, -1)) ||
          attested.after.includes(prayerNeighbor(tokens, i, 1)))) {
        token.value = applyPointing(token.value, attested.reading);
        if (attested.before) token.spokenReading = token.value;
        continue;
      }
      if (!token.value.includes("ש")) continue;
      const corrected = conflictingPrayerPoints.get(spelling);
      if (corrected) {
        token.value = applyPointing(token.value, corrected);
        continue;
      }
      let reading = missingSinPointing.get(spelling);
      if (spelling === "מַעֲשה") {
        // In these construct phrases (e.g. Exodus 30:35), the sin takes
        // tzere. A standalone absolute noun takes segol.
        const gap = tokens[i + 1], head = tokens[i + 2];
        if (head?.type !== "hebrew" || !(gap.type === "maqaf" || /^[ \t]+$/u.test(gap.value)) ||
            !maasehHeads.has(stripMarks(head.value))) continue;
        reading = "שֵׂ";
      }
      // NFD orders vowels and dagesh before meteg and cantillation. Replace
      // only the undotted letter's points, preserving all locating accents.
      if (reading) token.value = normalize(token.value.replace(/ש(?!\p{M}*[ׁׂ])[\u05b0-\u05bc\u05c7]*/u, reading));
      if (token.value.includes(MARKS.HOLAM)) token.value = restoreSinDot(token.value);
      if (spelling === "מַעֲשה") token.spokenReading = token.value;
    }
  }

  function knownUnvocalizedException(word, ruleset) {
    const normalized = normalize(word);
    const cleaned = stripTropeAndMeteg(word);
    const noMarks = stripMarks(word);
    const canUseNiqqudless = normalized === noMarks || noMarks.includes("יהוה") || noMarks === "יי";

    return (
      ruleset.exceptions.exactWords[normalized] ||
      ruleset.exceptions.exactWords[cleaned] ||
      (canUseNiqqudless && ruleset.exceptions.niqqudless[noMarks])
    );
  }

  // A quoted hey or two yods can stand for the Name. In an unquoted pair,
  // ordinary vowel points such as the hiriq in חַיִּים belong to a real word.
  const abbreviatedName = /(?<![א-ת\p{M}])(?<![א-ת\p{M}][״"])(?<prefix>(?:(?:ו\p{M}*[בכלמ]|[ובכלמשה])\p{M}*)?)(?:ה\p{M}*[׳'’]|[׳'’]ה\p{M}*|י\p{M}*[״"]י\p{M}*|י[\u0591-\u05b0\u05bd]*י[\u0591-\u05af\u05b8\u05bd]*)(?![א-ת\p{M}]|[״"][א-ת])/gu;
  const internallyQuotedWord = /(?<![א-ת\p{M}])[א-ת][א-ת\p{M}]*(?:[״"׳'’][א-ת][א-ת\p{M}]*)+/u;
  const namesAndQuotedWords = new RegExp(abbreviatedName.source + "|" + internallyQuotedWord.source, "gu");

  // These pointed spellings are read aloud as words. Other quoted strings
  // include references, initials and instructions for silent contemplation.
  const pronouncedQuotedWords = new Set((
    "תַּרְיַג תַרְיַג וְתַרְיַג וְתַּרְיַג חֲזָל וַחֲזָל " +
    "רַמַח רְמַח וּרְמַח לִרְמַח לְרַמַח מֵרְמַח מֵרַמַח לָרְמַח " +
    "שַׁסַה וְשַׁסַהּ מִשַּׁסַהּ וּשְׁסָה מִשְׁסָה " +
    "דְּצַךְ דְצַךְ עַדַשׁ עֲדַשׁ בְּאַחַב הֵהִין שִׁין יוֹד " +
    // Psalm 79:9 in Ten Remembrances; Psalm 103:19 in Menorah Lighting.
    "דְּבַר כְּבוֹד שְׁמֶךָ בְאַפּוֹ יְהֹוָה אֱלֹהֵי יִשְׂרָאֵל מֶלֶךְ וּמַלְכוּתוֹ בַּכֹּל מָשָׁלָה " +
    // The geresh highlights initials in the Rosh Hashanah Musaf acrostic.
    "בִּזְרוֹעוֹ יְקַבֵּץ טְלָאִים חַיִל בָּלַע וַיְקִאֶנּוּ רַחוּם חַנּוּן שׁוֹמֵר תּוֹמֵךְ מַצִּיל יָשָׁר פּוֹדֶה " +
    "רַבִּי יוֹסֵי הַגָּלִילִי דָּוִד בֶּן יִשַׁי אֱלִיעֶזֶר עֲקִיבָא וְאַךְ " +
    "שַׁבָּת דָּוָה הוֹד הָאֲרִי לַג וְרַשְׁבִּי הָרַשְׁבִּי אָסוּר וְהַצַּדִּיק צַעַר"
  ).split(" ").map(normalize));

  const elohim = "אֱלֹהִים";
  const spokenDivineNames = new Map(Object.entries({
    "יהוה": "אֲדֹנָי", "ויהוה": "וָדֹנָי", "ביהוה": "בַּדֹנָי",
    "כיהוה": "כַּדֹנָי", "ליהוה": "לַדֹנָי", "מיהוה": "מֵאֲדֹנָי",
    "שיהוה": "שֶׁאֲדֹנָי", "היהוה": "הַאֲדֹנָי", "וביהוה": "וּבַדֹנָי",
    "וכיהוה": "וּכַדֹנָי", "וליהוה": "וְלַדֹנָי", "ומיהוה": "וּמֵאֲדֹנָי"
  }));

  function isWrittenAdonai(value) {
    const word = stripTropeAndMeteg(value);
    // The hiriq in אֲדֹנִי ("my lord") distinguishes it from אֲדֹנָי.
    return word === "אדני" || (/^אד[ו]?ני$/u.test(stripMarks(word)) && /נָי$/u.test(word));
  }

  function adjacentWrittenAdonaiIndex(tokens, index, step) {
    for (let i = index + step; i >= 0 && i < tokens.length; i += step) {
      const token = tokens[i];
      if (token.type === "maqaf" || token.type === "psik" ||
          (token.type === "other" && /^\s+$/u.test(token.value))) continue;
      if (token.type !== "hebrew") return null;
      return isWrittenAdonai(token.value) ? i : null;
    }
    return null;
  }

  function setDivineReading(tokens, index, reading, replaceWritten = false) {
    const token = tokens[index];
    if (tokens[index - 1]?.type === "maqaf" && tokens[index + 1]?.type !== "maqaf" &&
        /[\u0591-\u05ae\u05bd]/u.test(token.value)) {
      let start = index;
      while (tokens[start - 1]?.type === "maqaf" && tokens[start - 2]?.type === "hebrew") start -= 2;
      const before = tokens.slice(start, index).filter(t => t.type === "hebrew");
      if (before.some(t => t.value.includes(MARKS.METEG))) {
        const earlier = before.flatMap(t => parseClusters(t.value));
        assignStress([...earlier, ...parseClusters(token.value)], undefined, token.verseEnd);
        if (earlier.some(c => c.audioSecondaryStress)) {
          // Preserve the evidence for the earlier beat when supplying the qere.
          // Adonai and Elohim both take final stress on the last written vowel.
          reading = reading.replace(/([ִָ])(?=[ים]+$)/u, "$1" + MARKS.METEG);
        }
      }
    }
    token.spokenReading = reading;
    if (replaceWritten) token.value = reading;
  }

  function resolveDivineNames(tokens) {
    for (const [index, token] of tokens.entries()) {
      if (token.type !== "hebrew" || !token.value.includes("י") || !token.value.includes("ה")) continue;
      const spelling = stripMarks(token.value);
      const usualReading = spokenDivineNames.get(spelling);
      if (!usualReading) continue;
      let reading = usualReading;
      // Isaiah 26:4 has a pointed, soft vet after bit'hu. The dagesh in
      // Genesis 15:6, and the default for an unpointed prefix, give Badonai.
      if (spelling === "ביהוה" && /^בַי/u.test(stripTropeAndMeteg(token.value))) {
        reading = normalize("בַדֹנָי");
      }
      const next = adjacentWrittenAdonaiIndex(tokens, index, 1);
      if (next !== null) {
        // The site's reading is Adonai Elohim in either written order.
        setDivineReading(tokens, next, elohim, true);
      } else if (spelling === "יהוה") {
        const previous = adjacentWrittenAdonaiIndex(tokens, index, -1);
        if (previous !== null) setDivineReading(tokens, previous, spokenDivineNames.get("יהוה"));
        if (previous !== null || /ו\p{M}*\u05b4\p{M}*ה\p{M}*$/u.test(token.value)) {
          reading = elohim;
        }
      }
      setDivineReading(tokens, index, reading, reading !== usualReading);
    }
  }

  function fullName(prefix) {
    return normalize(prefix) + "יהוה";
  }

  // These homographs have conflicting readings even with the same accents.
  // Change the analysis token only when its immediate context identifies it.
  const contextualKatan = new Map([
    ["וְיָקָם", { index: 2, next: "לָךְ" }], // Job 22:28, also quoted without maqaf
    ["וַתָּלָשׁ", { index: 2, next: "וַתְּלַבֵּב" }], // 2 Samuel 13:8; 1 Samuel 28:24 has gadol
    ["אָכְלָה", { index: 0, previous: "אַחֲרֵי" }], // 1 Samuel 1:9
    ["וַיָּמָד", { index: 2, next: "אֶת" }], // Ezekiel 40:28, contrast 40:48
    ["וַיָּקָץ", { index: 2, next: "מוֹאָב" }], // Numbers 22:3, contrast 1 Kings 11:25
    ["שָׁפְטָה", { index: 0, next: "הָאָרֶץ" }], // imperative in Psalm 82:8
    // Psalm 107:23, Deuteronomy 28:68, 1 Kings 22:50; Isaiah 43:14 has gadol.
    ["בָּאֳנִיּוֹת", { index: 0, previous: "הַיָּם מִצְרַיִם עֲבָדֶיךָ" }],
    ["כְּתָב", { index: 1, trailingMaqaf: true }] // Ezekiel 24:2, [כְּתָב־]לְךָ
  ].map(([word, rule]) => [normalize(word), {
    ...rule, neighbors: normalize(rule.previous || rule.next || "").split(" ")
  }]));

  // Each marked position agrees across the matching MAM forms. Resolve the
  // spelling before stress and sh'va analysis, including inside maqaf groups.
  const attestedKatanPositions = new Map();
  for (const marked of (
    "אֶבְחׇנְךָ וַיָּגׇר וַיָּרׇץ " +
    "וַיָּשׇׁב תׇעׇבְדֵם בְּנׇקְבוֹ עׇמְדוֹ וְנׇעׇבְדֵם אֲבׇדְךָ אֲבׇדְכֶם " +
    "בְּעׇבְרְכֶם וַתָּקׇם וַיָּחׇן יׇטְבָה מׇאׇסְכֶם וּפׇעׇלְכֶם וּפׇעׇלְךָ " +
    "חׇרְבֹתֶיהָ עׇזְבָם קׇטׇבְךָ רׇדְפוֹ שׇׂרְפוֹ פׇּעׇלְךָ בְאׇהׇלְךָ " +
    "בְּיׇסְדִי שׇׁלְטָנְהוֹן עׇמְדֶךָ חׇרְבֹתָיו עׇמְדָם"
  ).split(" ")) {
    const letters = normalize(marked).match(/[א-ת]\p{M}*/gu);
    const positions = letters.flatMap((letter, index) => letter.includes(MARKS.QAMATS_QATAN) ? [index] : []);
    attestedKatanPositions.set(normalize(marked.replaceAll(MARKS.QAMATS_QATAN, MARKS.QAMATS)), positions);
  }

  function resolveKamatzReadings(tokens) {
    for (const [i, token] of tokens.entries()) {
      if (token.type !== "hebrew" || !token.value.includes(MARKS.QAMATS)) continue;
      const spelling = stripTropeAndMeteg(token.value);
      const positions = attestedKatanPositions.get(normalize(spelling.replaceAll(MARKS.QAMATS_QATAN, MARKS.QAMATS)));
      if (positions) {
        const letters = token.value.match(/[א-ת]\p{M}*/gu);
        for (const index of positions) {
          if (!/[\u0591-\u05ae\u05bd]/u.test(letters[index])) {
            letters[index] = letters[index].replace(MARKS.QAMATS, MARKS.QAMATS_QATAN);
          }
        }
        token.value = letters.join("");
        continue;
      }
      const rule = contextualKatan.get(spelling);
      if (!rule) continue;
      if (rule.trailingMaqaf) {
        // The normal maqaf-group analysis handles directly connected words.
        if (tokens[i + 1]?.type !== "maqaf" || tokens[i + 2]?.type === "hebrew") continue;
      } else {
        const step = rule.previous ? -1 : 1;
        const gap = tokens[i + step];
        const neighbor = tokens[i + 2 * step];
        if (!(gap?.type === "maqaf" || (gap?.type === "other" && /^[ \t]+$/u.test(gap.value))) ||
            neighbor?.type !== "hebrew" ||
            !rule.neighbors.includes(stripTropeAndMeteg(neighbor.value))) continue;
      }
      const letters = token.value.match(/[א-ת]\p{M}*/gu);
      if (/[\u0591-\u05ae\u05bd]/u.test(letters[rule.index])) continue;
      letters[rule.index] = letters[rule.index].replace(MARKS.QAMATS, MARKS.QAMATS_QATAN);
      token.value = token.spokenReading = letters.join("");
    }
  }

  // Make spelling repairs before tokenization and divine-name matching. The boundary
  // map lets either text column continue to select the original Hebrew characters.
  const readingRepairs = new RegExp([
    /(?<=(?<![א-ת\p{M}])נֶ)ײ(?=ֽדֶר(?![א-ת\p{M}]))/.source, // Koren Yizkor, bli neder
    /(?<=(?<![א-ת\p{M}])קַ)ײ(?=ֽלּוּ(?![א-ת\p{M}]))/.source, // Koren Yizkor, II Samuel 1:23
    /(?<=(?<![א-ת\p{M}])יְ)[‐‑-](?=יָ(?![א-ת\p{M}]))/.source,
    /(?<=(?<![א-ת\p{M}])אֱ)[‐‑-](?=לֹהֵינו(?:ּ(?![א-ת\p{M}])| \u05bc(?:לָדַעַת|$)))/.source,
    /(?<=חו["״]ק)(?=הֲש[ִׁ]{2}יבֵנוּ)/.source, // Rubric touches Lamentations 5:21.
    /(?<=לָה)(?=כל["״]ח(?![א-ת\p{M}]))/.source, // Refrain touches balaylah in Psalm 136:9.
    /(?<=ו)\u200d\u05b9/.source, // Tashlich's consonantal vav + holam
    /(?<=[\p{Script=Hebrew}\u034f])[\u200d-\u200f\u00ad]+(?=[\p{Script=Hebrew}\u034f])/.source,
    /(?<=ב(?:ֵּ|ֵּ)רְ) (?=֒כוֹ(?![א-ת\p{M}]))/.source, // Menucha Vesimcha
    /(?<=לֹהֵינו) \u05bc(?=לָדַעַת(?![א-ת\p{M}])|$)/.source // Havinenu, including a selected first word
  ].join("|"), "gu");

  function analysisInput(original) {
    // Each of these compatibility glyphs maps to one ordinary Hebrew letter.
    original = original.replace(/[\ufb20-\ufb28]/gu, char => char.normalize("NFKC"));
    let offsets;
    let copied = 0;
    const text = original.replace(readingRepairs, (match, start) => {
      offsets ??= [0];
      while (copied < start) offsets.push(++copied);
      copied = start + match.length;
      if (!match) {
        offsets.push(start);
        return " ";
      }
      if (match === "\u200d\u05b9") {
        offsets.push(copied);
        return MARKS.HOLAM_HASER;
      }
      if (match === " \u05bc") {
        // The preceding word owns the detached dot. Keep a real boundary before the lamed.
        offsets.push(copied, copied);
        return "\u05bc ";
      }
      offsets[offsets.length - 1] = copied;
      return "";
    });
    if (offsets) while (copied < original.length) offsets.push(++copied);
    return { text, offsets };
  }

  function maqafBrackets(source) {
    if (!source.includes("־[") && !source.includes("]־")) return null;
    const attached = new Set();
    for (const match of source.matchAll(/\[([א-ת\p{M}־׀׃ \t\u00ad\u200d-\u200f]+)\]/gu)) {
      if (!/[\u05b0-\u05bb\u05c7]|ו\p{M}*ּ/u.test(match[1])) continue;
      const end = match.index + match[0].length;
      if (source[match.index - 1] === MAQAF) attached.add(match.index);
      if (source[end] === MAQAF) attached.add(end - 1);
    }
    return attached;
  }

  function printedMaqaf(value, separator) {
    return (value.startsWith("]") ? "]" : "") + separator + (value.endsWith("[") ? "[" : "");
  }

  function splitInput(text, displaySourceRef = null, ruleset) {
    const { text: source, offsets } = analysisInput(String(text || ""));
    const brackets = maqafBrackets(source);
    const tokens = [];
    let buffer = "";
    let mode = null;
    let bufferStart = 0;
    const specialWords = source.matchAll(/["״'׳’]/u.test(source) ? namesAndQuotedWords : abbreviatedName);
    let special = specialWords.next().value;
    const flush = (end) => {
      if (mode === "sofPasuq" && tokens.at(-1)?.type === "hebrew") {
        tokens.at(-1).verseEnd = true;
      }
      if (buffer) tokens.push({ type: mode, value: mode === "other" ? buffer : normalize(buffer),
        sourceStart: bufferStart, sourceEnd: end });
      buffer = "";
    };

    for (let index = 0; index < source.length;) {
      if (special && special.index === index) {
        flush(index);
        const end = index + special[0].length;
        const token = { type: "hebrew", sourceStart: index, sourceEnd: end };
        if (special.groups.prefix !== undefined) {
          token.value = fullName(special.groups.prefix);
        } else {
          const pointed = normalize(special[0].replace(/[״"׳'’]/gu, ""));
          const acronym = ruleset?.acronymReadings?.[stripMarks(pointed)];
          if (acronym && (stripMarks(pointed) === pointed || stripTropeAndMeteg(pointed) === normalize(acronym))) {
            token.value = token.spokenReading = normalize(acronym);
          } else if (pronouncedQuotedWords.has(stripTropeAndMeteg(pointed))) {
            token.value = pointed;
          } else {
            token.type = "quoted";
            token.value = special[0];
          }
        }
        if (/["״'׳’]/u.test(special[0])) token.selectAsWord = true;
        tokens.push(token);
        special = specialWords.next().value;
        index = end;
        mode = null;
        continue;
      }
      const codePoint = source.codePointAt(index);
      const char = String.fromCodePoint(codePoint);
      const charLength = char.length;
      let nextMode = "other";
      if (char === "\u034f" && mode) {
        nextMode = mode;
      } else if (char === MAQAF || brackets?.has(index)) {
        nextMode = "maqaf";
      } else if (char === PSIK) {
        nextMode = "psik";
      } else if (char === SOF_PASUQ) {
        nextMode = "sofPasuq";
      } else if (/[\u0591-\u05bd\u05bf-\u05c7\u05d0-\u05ea]/.test(char.normalize("NFD"))) {
        nextMode = "hebrew";
      }

      if (nextMode !== mode) {
        flush(index);
        bufferStart = index;
      }
      mode = nextMode;
      buffer += char;
      index += charLength;
    }

    flush(source.length);
    if (offsets) {
      for (const token of tokens) {
        token.sourceStart = offsets[token.sourceStart];
        token.sourceEnd = offsets[token.sourceEnd];
      }
    }
    resolvePrayerPointing(tokens, ruleset);
    // Match the written Name, including a specially pointed Name read as Elohim.
    if (displaySourceRef !== null) {
      const pronoun = ruleset?.id === "rhodesli" ? rhodesliPronoun : ruleset?.southernVowels ? southernPronoun :
        ruleset?.family === "Ashkenazi" ? ashkenaziPronoun : establishedPronoun;
      markDivineAddress(tokens, displaySourceRef, pronoun);
      if (ruleset?.id === "mishkanTefilah") markMishkanNamesInContext(tokens);
    }
    resolveDivineNames(tokens);
    resolveKamatzReadings(tokens);
    return tokens;
  }

  function parseClusters(word, ruleset) {
    const clusters = [];

    for (const char of normalize(word)) {
      if (HEBREW_LETTER_RE.test(char)) {
        clusters.push({
          base: char,
          marks: [],
          vowelName: null,
          vowelOut: "",
          sheva: null,
          primaryStress: false,
          secondaryStress: false,
          displaySecondaryStress: false,
          audioSecondaryStress: false,
          wordFinal: false
        });
      } else if (clusters.length && /[\u0591-\u05c7]/.test(char)) {
        clusters[clusters.length - 1].marks.push(char);
      }
    }

    if (clusters.length) {
      clusters[clusters.length - 1].wordFinal = true;
      // In poetic revia mugrash the initial geresh is prepositive. The
      // separate revia locates the stress (e.g. Psalm 24:5).
      if (hasMark(clusters[0], "\u059d") && clusters.some((c, i) => i > 0 && hasMark(c, "\u0597"))) {
        clusters[0].prepositiveGeresh = true;
      }
    }

    // The bet closes uv in uv-nei and its inflections. Some siddurim put
    // an editorial segol on that sh'va.
    // Discard only that sign on that letter before assigning stress.
    if (clusters[1]?.base === "ב" && hasShuruk(clusters[0]) &&
        stripTropeAndMeteg(word).startsWith("וּבְנֵי")) {
      clusters[1].closesUvnei = true;
      clusters[1].marks = clusters[1].marks.filter(mark => mark !== "\u0592");
    }
    if (word.includes("\u0592")) {
      const spelling = stripTropeAndMeteg(word);
      const editorial = ruleset?.exceptions?.editorialShevas?.[spelling];
      const marked = clusters[editorial?.index ?? editorialSegolPositions.get(spelling)];
      if (marked && hasMark(marked, MARKS.SHEVA)) {
        if (editorial?.vocal && hasMark(marked, "\u0592")) marked.forceVocalSheva = true;
        marked.marks = marked.marks.filter(mark => mark !== "\u0592");
      }
    }
    // The enlarged sh'va in Lev Shalem's hayetah also applies after a prefix.
    if (clusters.at(-3)?.base === "י" && stripTropeAndMeteg(word).endsWith("הָיְתָה")) {
      clusters.at(-3).hayetahYod = true;
    }

    // Definite ba-/la-/ka-/ha- doubles the opening letter of yom and shamayim.
    // Prayer editions sometimes omit this dot (Exodus 13:8, 1 Chronicles 29:11).
    const articleIndex = clusters[0]?.base === "ו" && hasMark(clusters[0], MARKS.SHEVA) ? 1 : 0;
    const article = clusters[articleIndex], stem = clusters[articleIndex + 1];
    if (stem && "בכלה".includes(article.base) && hasPatach(article) &&
        (stem.base === "י" || stem.base === "ש") && !hasMark(stem, MARKS.DAGESH) &&
        /^(?:יוֹם|שָׁמ[ַָ]יִם)$/u.test(clusterLookupKey(clusters, articleIndex + 1))) {
      stem.marks.push(MARKS.DAGESH);
    }

    // Defective Jerusalem places the unwritten yod's hiriq on the lamed
    // or on the final mem in prayer editions. Leave accents on their carriers.
    const lamed = clusters[clusters.length - 2];
    if (lamed?.base === "ל" && clusters.slice(-6).map(cluster => cluster.base).join("") === "ירושלם") {
      const mem = clusters.at(-1);
      // The quotation of Isaiah 40:2 in Perek Shirah omits both final points.
      const missingEnding = clusterLookupKey(clusters) === "יְרוּשָׁלם";
      if (missingEnding) lamed.marks.unshift(MARKS.PATAH);
      if (missingEnding || ((hasPatach(lamed) || hasMark(lamed, MARKS.QAMATS)) &&
          (hasHiriq(lamed) || hasHiriq(mem)))) {
        const carrier = hasHiriq(lamed) ? lamed : mem;
        carrier.marks = carrier.marks.filter(mark => mark !== MARKS.HIRIQ);
        clusters.splice(clusters.length - 1, 0, { ...lamed, base: "י", marks: [MARKS.HIRIQ] });
      }
    }

    // In Yissakhar the unpointed second shin is silent, also after a prefix.
    if (clusters.at(-3)?.base === "ש" && clusters.at(-4)?.base === "ש" &&
        clusterLookupKey(clusters.slice(-5)) === "יִשָּׂשכָר".normalize("NFD")) {
      clusters.at(-4).issacharSin = true;
      clusters.splice(clusters.length - 3, 1);
    }

    // Daniel 5:6, 5:9: MAM explicitly marks the vav of Aramaic zīwōhī.
    // Some editions print an ordinary holam on it (the word still means
    // "his countenance"). Restrict this ambiguous יוֹ spelling to these forms.
    const danielVav = clusters[clusters.length - 3];
    if (danielVav?.base === "ו" && hasMark(danielVav, MARKS.HOLAM) &&
        /^(?:וְ)?זִיוֹהִי$/u.test(stripTropeAndMeteg(word))) {
      danielVav.marks = danielVav.marks.map(mark => mark === MARKS.HOLAM ? MARKS.HOLAM_HASER : mark);
    }

    // A sin's upper-left dot is sometimes printed once for both the sin dot
    // and a holam haser. Infer the shared vowel on a non-final sin that has
    // no other vowel or sh'va. The principal contrasting spelling is a sin
    // before shuruk, as in עָשׂוּ, where the sin closes the preceding syllable.
    for (let index = 0; index < clusters.length - 1; index += 1) {
      const cluster = clusters[index];
      const next = clusters[index + 1];
      const hasExplicitVowel = cluster.marks.some((mark) => VOWEL_MARKS.has(mark));
      const nextHasExplicitVowel = next.marks.some((mark) => VOWEL_MARKS.has(mark));
      const nextIsShuruk =
        next.base === "ו" &&
        next.marks.includes(MARKS.DAGESH) &&
        !nextHasExplicitVowel &&
        !next.marks.includes(MARKS.SHEVA);
      if (
        cluster.base === "ש" &&
        cluster.marks.includes(MARKS.SIN_DOT) &&
        !hasExplicitVowel &&
        !cluster.marks.includes(MARKS.SHEVA) &&
        !nextIsShuruk &&
        !(next.base === "ו" && hasMark(next, MARKS.HOLAM))
      ) {
        cluster.marks.push(MARKS.HOLAM_HASER);
      }
    }

    // Some prayer editions omit the furtive patach in e.g. יוֹדֵע and שָׁלִיח.
    // Leave mappiq-he alone: Kaddish's שְׁמֵהּ genuinely ends in /eh/.
    const final = clusters.at(-1);
    const previous = clusters.at(-2);
    if (previous && (final.base === "ח" || final.base === "ע") &&
        !getVowelMark(final) && !hasMark(final, MARKS.SHEVA)) {
      const carrier = clusters.at(-3);
      const vowelYod = previous.base === "י" && !getVowelMark(previous) &&
        !hasMark(previous, MARKS.SHEVA) && !hasMark(previous, MARKS.DAGESH) &&
        carrier && (hasHiriq(carrier) || hasMark(carrier, MARKS.TSERE));
      if (hasAnyMark(previous, BEFORE_FURTIVE_PATAH) || hasShuruk(previous) || vowelYod) {
        final.marks.unshift(MARKS.PATAH);
      }
    }
    return clusters;
  }

  function clusterLookupKey(clusters, startIndex = 0) {
    return clusters.slice(startIndex).map((cluster) => (
      cluster.base + cluster.marks.filter((mark) => {
        const code = mark.codePointAt(0);
        return code > 0x05af && mark !== MARKS.METEG;
      }).join("")
    )).join("").normalize("NFD");
  }

  const lexicalInitialVav = new Set(["וָו", "וָוִים", "וָוֵי", "וָוֵיהֶם", "וַיְזָתָא", "וָלָד", "וָהֵב"]);
  const hurryForms = new Set("מִהַר מִהַרְתְּ מִהֲרוּ מִהַרְתֶּן מִהַרְתָּ מִהֲרָה".normalize("NFD").split(" "));

  // Pointed stems attested after a preposition with compensatory long kamatz.
  // Compare בָרְחוֹב with the short vowel in בִּרְחוֹב and lexical בָּרְחוּ.
  const vocalReshStems = new Set(`
רְבִיעִי רְכוּשׁ רְחוֹב רֳהָטִים רְהָטִים רְפָתִים רְשָׁעִים רְבָבָה
רְחֹבוֹת רְמָחִים רְוָיָה רְשָׁפִים רְחָבָה רְעֵבִים
  `.normalize("NFD").trim().split(/\s+/u));

  // Definite nouns and adjectives with undoubled yod after patach (Khan,
  // I.2.5.8.1). Interrogative הַ before a verb can have the same opening.
  const silentArticleYodStems = new Set(`
יְבוּסִי יְבֻסִי יְהֻדִיָּה יְהוּדִים יְלוּדִים יְלָדִים יְמִינִי יְמָנִית יְמָנִי
יְשׁוּעָה יְצוּרִים יְשִׁימוֹן יְשִׁימֹן יְסוֹד יְרִיעָה יְאֹר יְאוֹר יְקוּם יְאֹרָה
יְאֹרִים יְרִיעֹת יְרִעֹת יְתֵדֹת יְבֵשׁוֹת יְקָבִים יְשָׁנָה יְרֻשָּׁה יְתָרִים
יְתַד יְקָרִים יְעֵנִים יְשָׁרָה יְשָׁרִים יְקָר
  `.normalize("NFD").trim().split(/\s+/u));

  function markArticleStem(clusters, ruleset) {
    const index = clusters[0]?.base === "ו" && hasMark(clusters[0], MARKS.SHEVA) ? 1 : 0;
    const prefix = clusters[index];
    const stem = clusters[index + 1];
    if (!stem || !"הבכל".includes(prefix.base)) return;
    if (hasPatach(prefix) && stem.base === "י" && hasMark(stem, MARKS.SHEVA) &&
        !hasMark(stem, MARKS.DAGESH) && !hasMeteg(prefix) && !hasStressMarker(stem)) {
      const spelling = clusterLookupKey(clusters, index + 1);
      stem.silentArticleYod = silentArticleYodStems.has(spelling) ||
        (ruleset.id === "artscroll" && prefix.base === "ה" && spelling === "יְשׁוּעוֹת".normalize("NFD"));
    }
    if (!hasMark(prefix, MARKS.QAMATS)) return;
    if (prefix.base === "ה") {
      prefix.reviewedArticle = ruleset.exceptions.qamatzArticles?.[clusterLookupKey(clusters, index)];
    }
    if (stem.base === "ר" && (hasMark(stem, MARKS.SHEVA) || hasMark(stem, MARKS.HATAF_QAMATS)) &&
        (prefix.reviewedArticle || vocalReshStems.has(clusterLookupKey(clusters, index + 1)))) {
      prefix.beforeVocalResh = true;
      prefix.forceKamatzGadol = true;
      if (hasMark(stem, MARKS.SHEVA)) stem.forceVocalSheva = true;
    }
  }

  function markLexicalInitials(clusters, ruleset) {
    markArticleStem(clusters, ruleset);
    const first = clusters[0];
    const boundaries = ruleset.exceptions.levShalemPrefixBoundaries;
    if (boundaries && first) {
      const word = clusterLookupKey(clusters).replaceAll(MARKS.QAMATS_QATAN, MARKS.QAMATS)
        .replaceAll(MARKS.HOLAM_HASER, MARKS.HOLAM).replaceAll("\u05bf", "");
      first.separatePrefix ??= boundaries[word];
      // A conjunction can precede either a regular prefix or a joined infinitive.
      if (first.base === "ו" && clusters.length > 2 && /^(?:ו[ְֵֶַָ]|וּ)/u.test(word)) {
        clusters[1].separatePrefix ??= boundaries[word.replace(/^ו\p{M}*/u, "")];
      }
    }
    if (first && "בכלהמ".includes(first.base)) {
      // Initial begadkefat dagesh varies with the preceding word. The corpus
      // lookup excludes spellings attested with both a lexical and a prefix reading.
      const key = clusterLookupKey(clusters)
        .replace(/\u05ba/gu, MARKS.HOLAM)
        .replace(/^([בכ])(\p{M}*)/u, (_, base, marks) => base + marks.replace(MARKS.DAGESH, ""));
      first.lexicalInitial = window.HebrewLexicalInitialConsonants?.has(key) ||
        (first.base === "מ" && hurryForms.has(key)) ||
        (first.base === "ה" && ruleset.exceptions.lexicalInitialHey?.[key]);
      // The Aramaic preposition לְוָת plus its suffix (Ezra 4:12).
      if (key === "לְוָתָךְ") clusters[1].lexicalInitial = true;
      // The plural of bayit contracts to bāttim / bāttei. Its long qamatz
      // survives the internal dagesh (also in suffixed forms such as בָּתֵּינוּ).
      if (first.lexicalInitial && first.base === "ב" && hasMark(first, MARKS.QAMATS) &&
          clusters[1]?.base === "ת" && hasMark(clusters[1], MARKS.DAGESH)) {
        first.forceKamatzGadol = true;
      }
    }
    for (let index = 0; index < clusters.length; index++) {
      // Check the stem after an attached preposition or conjunction too.
      if (index <= 1 && clusters[index].base === "ו" &&
          (hasMark(clusters[index], MARKS.QAMATS) || hasPatach(clusters[index])) &&
          lexicalInitialVav.has(clusterLookupKey(clusters, index))) {
        clusters[index].lexicalInitial = true;
      }
      if (clusters[index].base === "ש") {
        let stem = clusterLookupKey(clusters, index);
        // מִ־ can double the initial shin of שֶׁמֶן and other lexical stems.
        // Preserve dagesh on later consonants, especially the lamed of שֶׁלִּי.
        if (index === 1 && first.base === "מ" && hasHiriq(first) && !ruleset.exceptions.lexicalInitialShe?.[stem]) {
          stem = stem.replace(/^ש(\p{M}*)/u, (_, marks) => "ש" + marks.replace(MARKS.DAGESH, ""));
        }
        clusters[index].lexicalInitialShe = Boolean(
          ruleset.exceptions.lexicalInitialShe?.[stem]
        );
      }
    }
  }

  function hasMark(cluster, mark) {
    return cluster.marks.includes(mark);
  }

  function hasAnyMark(cluster, marks) {
    return cluster.marks.some((mark) => marks.has(mark));
  }

  function hasStressMarker(cluster, ignorePrepositive = false) {
    return cluster.marks.some((mark) => {
      if (ignorePrepositive && (mark === "\u05ad" || (mark === "\u059d" && cluster.prepositiveGeresh))) return false;
      const code = mark.codePointAt(0);
      return TROPE_RANGES.some(([start, end]) => code >= start && code <= end);
    });
  }

  function hasMeteg(cluster) {
    return hasMark(cluster, MARKS.METEG);
  }

  function hasDisplayTropeMarker(cluster) {
    return Boolean(cluster?.marks.some((mark) => {
      if (mark === "\u059d" && cluster.prepositiveGeresh) return false;
      const code = mark.codePointAt(0);
      return mark !== MARKS.METEG && code >= 0x0591 && code <= 0x05ae;
    }));
  }

  function positionalStressHelperIndexes(clusters, lastWordStart) {
    const helpers = new Map();
    for (const [mark, edge] of POSITIONAL_TROPE_EDGES) {
      const indexes = clusters
        .map((cluster, index) => hasMark(cluster, mark) ? index : -1)
        .filter((index) => index >= 0);
      const edgeIndex = edge === "start" ? lastWordStart : clusters.length - 1;
      if (indexes.length > 1 && indexes.every(index => index >= lastWordStart) && indexes.includes(edgeIndex)) {
        helpers.set(mark, new Set(indexes.filter((index) => index !== edgeIndex)));
      } else if (mark === "\u05ad" && indexes.length === 1 &&
          (indexes[0] === 0 || clusters[indexes[0] - 1].wordFinal)) {
        // A lone prepositive dehi marks the word, without locating its stressed vowel.
        helpers.set(mark, new Set());
      }
    }
    // WLC can encode an interior pashta stress helper as kadma (U+05A8).
    // MAM repeats U+0599 at the same location. A kadma in an earlier
    // maqaf component belongs to that component.
    const pashta = "\u0599";
    const kadma = "\u05a8";
    if (clusters.length && hasMark(clusters.at(-1), pashta) && !helpers.has(pashta)) {
      const index = clusters.findIndex(c => hasMark(c, kadma));
      if (index >= 0 && index < clusters.length - 1 &&
          !clusters.slice(index, -1).some(c => c.wordFinal) &&
          !clusters.slice(index + 1).some(c => hasMark(c, kadma))) {
        helpers.set(pashta, new Set());
        helpers.set(kadma, new Set([index]));
      }
    }
    return helpers;
  }

  function hasEffectiveStressMarker(cluster, index, positionalHelpers, includeMeteg = true) {
    return cluster.marks.some((mark) => {
      if (!includeMeteg && mark === MARKS.METEG) return false;
      const code = mark.codePointAt(0);
      if (!TROPE_RANGES.some(([start, end]) => code >= start && code <= end)) {
        return false;
      }
      const helperIndexes = positionalHelpers.get(mark);
      return !helperIndexes || helperIndexes.has(index);
    });
  }

  function isPositionalStressHelper(cluster, index, positionalHelpers) {
    return cluster.marks.some((mark) => positionalHelpers.get(mark)?.has(index));
  }

  function isDisplayedStress(cluster) {
    return Boolean(
      cluster?.primaryStress ||
        (cluster?.secondaryStress && (hasDisplayTropeMarker(cluster) || cluster.displaySecondaryStress))
    );
  }

  function displayedStressKind(cluster) {
    if (!cluster) {
      return "";
    }
    if (cluster.primaryStress) {
      return "primary";
    }
    if (cluster.secondaryStress && (hasDisplayTropeMarker(cluster) || cluster.displaySecondaryStress)) {
      return "secondary";
    }
    return "";
  }

  function hasShuruk(cluster) {
    return Boolean(
      cluster &&
      cluster.base === "ו" &&
      hasMark(cluster, MARKS.DAGESH) &&
      !getVowelMark(cluster) &&
      !hasMark(cluster, MARKS.SHEVA)
    );
  }

  function isConsonantalDottedVav(clusters, index) {
    const next = clusters[index + 1];
    if (!hasShuruk(clusters[index]) || next?.base !== "ו") return false;
    // Medial וּ can carry the following mater (הַוּוֹת). At the start of
    // וּוִדּוּי the second vav has its own vowel and the first supplies /u/.
    return index > 0 || isHolamMalei(clusters, index + 1) || !(getVowelMark(next) || hasMark(next, MARKS.SHEVA));
  }

  function hasPatach(cluster) {
    return hasMark(cluster, MARKS.PATAH);
  }

  function hasHiriq(cluster) {
    return hasMark(cluster, MARKS.HIRIQ);
  }

  function hasSegol(cluster) {
    return hasMark(cluster, MARKS.SEGOL);
  }

  // These siddur spellings omit the expected middle-radical dagesh but have
  // the same mit- as their fully pointed counterparts.
  const undoubledHitpael = new Set(["מִתְוַדֶה", "מִתְפַּלֵל", "מִתְחַשֵׁב", "מִתְחַלֵק"].map(normalize));
  const contractedHifil = new Set([
    "לַנְחֹתָם", "לַצְבּוֹת", "לַרְאֹתְכֶם", "לַמְרוֹת", "לַשְׁמִד", "לַסְתִּר"
  ].map(normalize));

  function isMitParticiple(clusters, index) {
    if (clusters[index].base !== "ת" || index + 3 >= clusters.length) return false;
    const first = clusters[index + 1], middle = clusters[index + 2];
    if (hasPatach(first) && hasMark(middle, MARKS.DAGESH)) return true;

    // With a guttural or resh in the middle, there may be no dagesh to
    // identify the binyan. Compare mitnaheg, mitḥaret and plural mitḥartim.
    if ("אהחער".includes(middle.base) && (hasPatach(first) || hasMark(first, MARKS.QAMATS))) {
      if (hasMark(middle, MARKS.TSERE) || hasSegol(middle)) return true;
      if ((hasMark(middle, MARKS.SHEVA) || hasHiriq(middle)) &&
          clusterLookupKey(clusters).endsWith("ִים")) return true;
    }
    return undoubledHitpael.has(clusterLookupKey(clusters));
  }

  function prefixLicensesVocalSheva(clusters, index, ruleset) {
    const prefix = clusters[index - 1];
    const stem = clusters[index];
    // A short prefix vowel alone does not make a guttural's simple sh'va
    // vocal (מִהְיוֹת, לַחְקֹר). An explicitly written hataf is a vowel.
    if ("אהחע".includes(stem.base)) return false;

    if (prefix.base === "מ" && hasHiriq(prefix)) {
      return !isMitParticiple(clusters, index);
    }
    // The infinitive can lose its he after lamed. Preserve the meteg
    // distinction between Isaiah 3:8 and Psalm 78:17.
    if (prefix.base === "ל" && hasPatach(prefix) && !hasMark(prefix, MARKS.METEG) &&
        contractedHifil.has(clusterLookupKey(clusters, index - 1))) return false;

    return (
      (prefix.base === "כ" && hasMark(prefix, MARKS.DAGESH) && hasPatach(prefix)) ||
      (
        ruleset?.output?.undageshedBetHiriqPrefix &&
        prefix.base === "ב" &&
        !hasMark(prefix, MARKS.DAGESH) &&
        hasHiriq(prefix)
      ) ||
      (prefix.base === "ש" && hasMark(prefix, MARKS.SHIN_DOT) && hasSegol(prefix)) ||
      (prefix.base === "ב" && hasMark(prefix, MARKS.DAGESH) && hasPatach(prefix)) ||
      (prefix.base === "ל" && hasPatach(prefix)) ||
      // The initial ha- belongs to the noun halva'ah, including its
      // construct and suffixed forms. It cannot open the lamed's sh'va.
      (prefix.base === "ה" && hasPatach(prefix) && !clusterLookupKey(clusters, index - 1).startsWith("הַלְוָא"))
    );
  }

  function followsVavPatachYodPrefix(clusters, index) {
    const previous = clusters[index - 1];
    return Boolean(
      index === 1 &&
        previous &&
        previous.base === "ו" &&
        !previous.lexicalInitial &&
        hasPatach(previous) &&
        clusters[index].base === "י"
    );
  }

  function isSyllableNucleus(cluster) {
    return Boolean(getVowelMark(cluster) || hasShuruk(cluster));
  }

  function hasWordVocalization(clusters) {
    return clusters.some((cluster) =>
      getVowelMark(cluster) ||
      hasMark(cluster, MARKS.SHEVA) ||
      hasShuruk(cluster)
    );
  }

  function hasOtherWordVocalization(clusters, index) {
    return clusters.some((cluster, clusterIndex) =>
      clusterIndex !== index &&
      (
        getVowelMark(cluster) ||
        hasMark(cluster, MARKS.SHEVA) ||
        hasShuruk(cluster)
      )
    );
  }

  function isUnmarkedVav(cluster) {
    return (
      cluster.base === "ו" &&
      !getVowelMark(cluster) &&
      !hasMark(cluster, MARKS.SHEVA) &&
      !hasMark(cluster, MARKS.DAGESH)
    );
  }

  function isSuperPleneHolamAlefVav(clusters, index) {
    const vav = clusters[index];
    const alef = clusters[index - 1];
    const holamCarrier = clusters[index - 2];
    return Boolean(
      isUnmarkedVav(vav) &&
      alef?.base === "א" &&
      !getVowelMark(alef) &&
      !hasMark(alef, MARKS.SHEVA) &&
      holamCarrier &&
      (hasMark(holamCarrier, MARKS.HOLAM) || hasMark(holamCarrier, MARKS.HOLAM_HASER))
    );
  }

  function shouldRepairMissingHolamMalei(clusters, index) {
    const previous = clusters[index - 1];
    if (
      index === 0 ||
      !isUnmarkedVav(clusters[index]) ||
      !previous ||
      isSuperPleneHolamAlefVav(clusters, index) ||
      !hasOtherWordVocalization(clusters, index) ||
      clusters[index - 1]?.base === "ו" ||
      clusters[index + 1]?.base === "ו" ||
      (previous.base === "י" && index === clusters.length - 1)
    ) {
      return false;
    }

    return !getVowelMark(previous) && !hasShuruk(previous);
  }

  function repairMissingHolamMalei(clusters, word) {
    // Read the original marks before inserting any. In מְבואו the first
    // insertion would otherwise make the final vav look like a redundant mater.
    const carriers = clusters.filter((cluster, index) => shouldRepairMissingHolamMalei(clusters, index));
    for (const cluster of carriers) cluster.marks.push(MARKS.HOLAM);
    return carriers.length ? clusters.map(c => c.base + c.marks.join("")).join("") : word;
  }

  function isStressShevaNucleus(clusters, index) {
    const cluster = clusters[index];
    if (!hasMark(cluster, MARKS.SHEVA) || getVowelMark(cluster) || !hasStressMarker(cluster)) {
      return false;
    }

    const next = clusters[index + 1];
    return Boolean(next && !isSyllableNucleus(next));
  }

  function getSyllableNuclei(clusters) {
    return clusters
      .map((cluster, index) => ({ cluster, index }))
      .filter(({ cluster, index }) => !isFurtivePatach(clusters, index) &&
        (isSyllableNucleus(cluster) || isStressShevaNucleus(clusters, index)));
  }

  function syllableIndexForCluster(nuclei, clusterIndex, clusters = null) {
    if (
      clusters &&
      clusters[clusterIndex] &&
      !clusters[clusterIndex].wordFinal &&
      !getVowelMark(clusters[clusterIndex]) &&
      !hasMark(clusters[clusterIndex], MARKS.SHEVA) &&
      !hasShuruk(clusters[clusterIndex]) &&
      !(
        clusters[clusterIndex].base === "י" &&
        !hasMark(clusters[clusterIndex], MARKS.DAGESH) &&
        clusters[clusterIndex - 1] &&
        [MARKS.TSERE, MARKS.SEGOL, MARKS.PATAH, MARKS.HIRIQ].includes(getVowelMark(clusters[clusterIndex - 1]))
      )
    ) {
      const nextNucleusIndex = nuclei.findIndex((nucleus) => nucleus.index === clusterIndex + 1);
      if (nextNucleusIndex >= 0) {
        return nextNucleusIndex;
      }
    }

    let syllableIndex = -1;

    for (let i = 0; i < nuclei.length; i += 1) {
      if (nuclei[i].index <= clusterIndex) {
        syllableIndex = i;
      } else {
        break;
      }
    }

    return syllableIndex;
  }

  function stressMarkerSyllableIndex(clusters, nuclei, clusterIndex) {
    const cluster = clusters[clusterIndex];

    if (hasMark(cluster, MARKS.SHEVA) && !getVowelMark(cluster) && !isStressShevaNucleus(clusters, clusterIndex)) {
      const nextNucleus = nuclei.find((nucleus) => nucleus.index > clusterIndex);
      if (nextNucleus) {
        return nuclei.indexOf(nextNucleus);
      }
    }

    return syllableIndexForCluster(nuclei, clusterIndex, clusters);
  }

  function isForwardedShevaStressMarker(clusters, clusterIndex) {
    const cluster = clusters[clusterIndex];
    return Boolean(
      hasMark(cluster, MARKS.SHEVA) &&
        !getVowelMark(cluster) &&
        !isStressShevaNucleus(clusters, clusterIndex)
    );
  }

  function assignStress(clusters, ruleset, verseEnd = false) {
    const nuclei = getSyllableNuclei(clusters);
    if (!nuclei.length) {
      return;
    }

    const lastSyllable = nuclei.length - 1;
    const penultimateSyllable = nuclei.length - 2;
    const markedSyllables = new Set();
    const helperSyllables = new Set();
    const syllableMarks = new Map();
    const lastWordStart = clusters.findLastIndex((cluster, index) =>
      cluster.wordFinal && index < clusters.length - 1) + 1;
    const positionalHelpers = positionalStressHelperIndexes(clusters, lastWordStart);
    let silluqSyllable = -1;
    let finalWordAccents = 0;
    let finalWordHasStressMark = false;
    let locatingSyllable = -1;

    clusters.forEach((cluster, index) => {
      if (index >= lastWordStart) {
        for (const mark of cluster.marks) {
          if (mark < "\u0591" || mark > "\u05ae") continue;
          finalWordAccents++;
          // A sole locating sign on a sounded vowel can precede a hataf
          // and the final syllable (הָאֹ֖הֱלָה). Exclude positional signs.
          if (/[\u0591\u0593-\u0597\u059b\u059c\u059e\u059f\u05a1\u05a3-\u05a8]/u.test(mark) &&
              isSyllableNucleus(cluster) && !isFurtivePatach(clusters, index)) {
            locatingSyllable = syllableIndexForCluster(nuclei, index, clusters);
          }
        }
      }
      if (!hasEffectiveStressMarker(cluster, index, positionalHelpers)) {
        return;
      }
      if (index >= lastWordStart) finalWordHasStressMark = true;

      const syllableIndex = stressMarkerSyllableIndex(clusters, nuclei, index);
      if (syllableIndex >= 0) {
        // U+05BD serves as both meteg and silluq. Immediately before sof pasuq,
        // the rightmost such mark in the final word is the verse-ending accent.
        if (verseEnd && index >= lastWordStart && hasMeteg(cluster)) silluqSyllable = syllableIndex;
        markedSyllables.add(syllableIndex);
        if (isPositionalStressHelper(cluster, index, positionalHelpers)) {
          helperSyllables.add(syllableIndex);
        }
        const marks = syllableMarks.get(syllableIndex) || { meteg: false, trope: false, directTrope: false, forwardedSheva: false };
        const trope = hasEffectiveStressMarker(cluster, index, positionalHelpers, false);
        // A sign printed at its obligatory edge doesn't locate a secondary beat.
        marks.locatingTrope ||= trope && cluster.marks.some(mark => {
          if (mark < "\u0591" || mark > "\u05ae" || (mark === "\u059d" && cluster.prepositiveGeresh)) return false;
          if (positionalHelpers.has(mark)) return positionalHelpers.get(mark).has(index);
          const edge = POSITIONAL_TROPE_EDGES.get(mark);
          if (edge === "end") return !cluster.wordFinal;
          if (edge === "start") return index > 0 && !clusters[index - 1].wordFinal;
          return true;
        });
        const forwarded = isForwardedShevaStressMarker(clusters, index);
        marks.meteg = marks.meteg || hasMeteg(cluster);
        marks.trope = marks.trope || trope;
        marks.directTrope = marks.directTrope || (trope && !forwarded);
        marks.forwardedSheva = marks.forwardedSheva || forwarded;
        syllableMarks.set(syllableIndex, marks);
      }
    });

    let primarySyllable = lastSyllable;
    // An accent on an earlier maqaf member does not supply the final
    // member's missing primary stress (Psalm 103:16).
    const lexicalLetter = finalWordHasStressMark ? undefined :
      ruleset?.exceptions?.lexicalStressLetter?.[clusterLookupKey(clusters, lastWordStart)];
    if (lexicalLetter !== undefined) {
      primarySyllable = stressMarkerSyllableIndex(clusters, nuclei, lastWordStart + lexicalLetter);
    } else if (silluqSyllable >= 0) {
      primarySyllable = silluqSyllable;
    } else if (helperSyllables.size === 1) {
      primarySyllable = [...helperSyllables][0];
    } else if (finalWordAccents === 1 && locatingSyllable >= 0) {
      primarySyllable = locatingSyllable;
    } else if (syllableMarks.get(lastSyllable)?.trope) {
      primarySyllable = lastSyllable;
    } else if (
      penultimateSyllable >= 0 &&
      syllableMarks.get(penultimateSyllable)?.directTrope
    ) {
      primarySyllable = penultimateSyllable;
    } else if (clusters.at(-1).base === "ם" && clusters.at(-2)?.base === "י" &&
        penultimateSyllable >= 0 && !markedSyllables.has(lastSyllable) &&
        /יְ?רוּשָׁל[ַָ]יִם$/u.test(clusterLookupKey(clusters, lastWordStart))) {
      // An early meteg in Jerusalem can mark secondary stress (Psalm 128:5).
      primarySyllable = penultimateSyllable;
    } else if (!markedSyllables.size || positionalHelpers.get("\u05ad")?.size === 0) {
      const spelling = clusterLookupKey(clusters, lastWordStart);
      if (penultimateSyllable >= 0 && (ruleset?.exceptions?.penultimateStress?.[spelling] ||
          ((ruleset?.exceptions?.prayerPenultimateStress?.[spelling] ||
            // Stress the vowel of -ekha, -einu or -enu, including the spelling
            // without mater yod (מַלְכֵּנוּ, Isaiah 33:22). Explicit stress wins.
            /(?:ֶ[ּׁׂ]*יךָ|ֵ[ּׁׂ]*י?נוּ)$/u.test(spelling) || hasPenultimateAyim(spelling) ||
            hasGutturalNounStress(spelling)) &&
            !finalWordHasStressMark))) {
        primarySyllable = penultimateSyllable;
      }
    } else if (
      penultimateSyllable >= 0 &&
      markedSyllables.has(penultimateSyllable) &&
      !syllableMarks.get(penultimateSyllable)?.forwardedSheva
    ) {
      primarySyllable = penultimateSyllable;
    } else if (markedSyllables.has(lastSyllable)) {
      primarySyllable = lastSyllable;
    }

    const primaryMarks = syllableMarks.get(primarySyllable) || {};
    const primaryHasExplicitMarker = Boolean(primaryMarks.trope || primaryMarks.meteg);
    for (const [syllable, marks] of syllableMarks) {
      if (syllable !== primarySyllable && (marks.locatingTrope || (primaryHasExplicitMarker && marks.meteg))) {
        nuclei[syllable].cluster.audioSecondaryStress = true;
        // A meteg can be written on the consonant before shuruk or on a
        // final furtive patach. Its visible accent belongs on the sounded nucleus.
        if (primaryHasExplicitMarker && marks.meteg) nuclei[syllable].cluster.displaySecondaryStress = true;
      }
    }

    clusters.forEach((cluster, index) => {
      const syllableIndex = syllableIndexForCluster(nuclei, index, clusters);
      if (syllableIndex === primarySyllable) {
        cluster.primaryStress = true;
      } else if (markedSyllables.has(syllableIndex)) {
        cluster.secondaryStress = true;
        cluster.displaySecondaryStress ||= primaryHasExplicitMarker && hasMeteg(cluster);
      }
    });
  }

  function isStressed(cluster) {
    return cluster.primaryStress || cluster.secondaryStress;
  }

  function getVowelMark(cluster) {
    return cluster.marks.find((mark) => VOWEL_MARKS.has(mark)) || null;
  }

  function nextVowelIndex(clusters, index) {
    for (let i = index + 1; i < clusters.length; i += 1) {
      if (getVowelMark(clusters[i]) || hasMark(clusters[i], MARKS.SHEVA)) {
        return i;
      }
    }
    return -1;
  }

  function hasPreviousSoundForDageshChazak(cluster) {
    return Boolean(
      cluster &&
      (
        getVowelMark(cluster) ||
        hasShuruk(cluster) ||
        cluster.sheva === "vocal"
      )
    );
  }

  function isArticlePrefixBeforeDagesh(clusters, index) {
    if (index !== 1) {
      return false;
    }

    const prefix = clusters[0];
    return Boolean(
      (prefix.base === "ה" && hasPatach(prefix)) ||
      (["ב", "כ", "ל"].includes(prefix.base) && hasPatach(prefix))
    );
  }

  function isNonDoublingProcliticBoundary(clusters, index) {
    if (index !== 1 || clusters[0].lexicalInitial || isArticlePrefixBeforeDagesh(clusters, index)) {
      return false;
    }

    const prefix = clusters[0];
    if (prefix?.base === "ש") {
      return !prefix.lexicalInitialShe && hasMark(prefix, MARKS.SHIN_DOT) && hasSegol(prefix);
    }

    return ["ו", "ב", "כ", "ל"].includes(prefix?.base);
  }

  function isDageshChazak(clusters, index) {
    const cluster = clusters[index];
    if (!hasMark(cluster, MARKS.DAGESH)) {
      return false;
    }

    if (
      index === 0 ||
      cluster.wordFinal ||
      cluster.base === "ה" ||
      (hasShuruk(cluster) && !isConsonantalDottedVav(clusters, index))
    ) {
      return false;
    }

    if (!BEGAD_KEFAT.has(cluster.base)) {
      return true;
    }

    const previous = clusters[index - 1];
    if (!hasPreviousSoundForDageshChazak(previous)) {
      return false;
    }

    if (isNonDoublingProcliticBoundary(clusters, index)) {
      return false;
    }

    return true;
  }

  function isClosedUnstressedSyllable(clusters, index) {
    const current = clusters[index];
    if (isStressed(current)) {
      return false;
    }

    const next = clusters[index + 1];
    if (!next) {
      return false;
    }

    if (isDageshChazak(clusters, index + 1)) {
      return true;
    }

    if (hasMark(next, MARKS.HATAF_QAMATS)) {
      return true;
    }

    if (next.sheva === "vocal") {
      return false;
    }

    if (hasMark(next, MARKS.SHEVA)) {
      return true;
    }

    if (next.base === "י" && clusters[index + 2]?.base === "ו" && index + 2 === clusters.length - 1) {
      return false;
    }

    if (
      next.wordFinal &&
      !getVowelMark(next) &&
      !hasMark(next, MARKS.SHEVA) &&
      !(next.base === "ה" && !hasMark(next, MARKS.DAGESH))
    ) {
      return true;
    }

    if (
      index + 2 < clusters.length &&
      !getVowelMark(next) &&
      !hasMark(next, MARKS.SHEVA) &&
      !isSyllableNucleus(clusters[index + 2])
    ) {
      return true;
    }

    return false;
  }

  function isKamatzBeforeSilentAlef(clusters, index) {
    const next = clusters[index + 1];
    return Boolean(
      next &&
        next.base === "א" &&
        !getVowelMark(next) &&
        !hasMark(next, MARKS.SHEVA)
    );
  }

  function isKamatzBeforeYodSheva(clusters, index) {
    const next = clusters[index + 1];
    return Boolean(
      next &&
        next.base === "י" &&
        hasMark(next, MARKS.SHEVA)
    );
  }

  function isKolFamilyKamatz(clusters, index) {
    if (
      index !== clusters.length - 2 ||
      clusters[index]?.base !== "כ" ||
      clusters[index + 1]?.base !== "ל"
    ) {
      return false;
    }

    const allowedPrefixLetters = new Set(["ו", "ב", "כ", "ל", "מ", "ה", "ש", "ד"]);
    return clusters.slice(0, index).every((cluster) => allowedPrefixLetters.has(cluster.base));
  }

  function classifyVowels(clusters, ruleset) {
    clusters.forEach((cluster, index) => {
      const vowel = getVowelMark(cluster);
      if (!vowel) {
        return;
      }

      if (vowel === MARKS.PATAH) {
        cluster.vowelName = "patach";
        cluster.vowelOut = ruleset.vowels.patach;
      } else if (vowel === MARKS.QAMATS || vowel === MARKS.QAMATS_QATAN) {
        const next = clusters[index + 1];
        const finalKha = cluster.base === "ך" && index === clusters.length - 1;
        // Turkish Tehillim writes two different vowels in aolo, paolo and
        // tsaorayim, even where MAM explicitly points the first as qatan.
        const turkishAO = ruleset.id === "rhodesli" && next &&
          (hasMark(next, MARKS.HATAF_QAMATS) || (cluster.base === "א" &&
            next.base === "ה" && hasMark(next, MARKS.QAMATS_QATAN) && clusters[index + 2]?.base === "ל"));
        // Ps 86:2 has a secondary merkha here. An ole (Ps 88:6) does
        // not change the printed qatan or open the syllable.
        const turkishMeteg = ruleset.id === "rhodesli" && next && hasMark(next, MARKS.SHEVA) &&
          (hasMeteg(cluster) || (cluster.audioSecondaryStress && hasMark(cluster, "\u05a5")));
        const katan = !turkishAO && !turkishMeteg && (
          vowel === MARKS.QAMATS_QATAN ||
          (cluster.forceKamatzKatan && !hasStressMarker(cluster)) ||
          (
            !cluster.forceKamatzGadol &&
            (
              isKolFamilyKamatz(clusters, index) ||
              (
                !finalKha &&
                !hasStressMarker(cluster) &&
                !isKamatzBeforeSilentAlef(clusters, index) &&
                !isKamatzBeforeYodSheva(clusters, index) &&
                isClosedUnstressedSyllable(clusters, index)
              )
            )
          ));

        cluster.vowelName = katan ? "kamatzKatan" : "kamatzGadol";
        cluster.vowelOut = katan ? ruleset.vowels.kamatzKatan : ruleset.vowels.kamatzGadol;
      } else if (vowel === MARKS.SEGOL) {
        cluster.vowelName = "segol";
        cluster.vowelOut = ruleset.vowels.segol;
      } else if (vowel === MARKS.TSERE) {
        cluster.vowelName = "tzere";
        cluster.vowelOut = ruleset.vowels.tzere;
      } else if (vowel === MARKS.HIRIQ) {
        cluster.vowelName = "hiriq";
        cluster.vowelOut = ruleset.vowels.hiriq;
      } else if (vowel === MARKS.HOLAM || vowel === MARKS.HOLAM_HASER) {
        cluster.vowelName = "holam";
        cluster.vowelOut = ruleset.vowels.holam;
      } else if (vowel === MARKS.QUBUTS) {
        cluster.vowelName = "kubutz";
        cluster.vowelOut = ruleset.vowels.kubutz;
      } else if (vowel === MARKS.HATAF_PATAH) {
        cluster.vowelName = "chatafPatach";
        cluster.vowelOut = ruleset.vowels.chatafPatach;
      } else if (vowel === MARKS.HATAF_SEGOL) {
        cluster.vowelName = "chatafSegol";
        cluster.vowelOut = ruleset.vowels.chatafSegol;
      } else if (vowel === MARKS.HATAF_QAMATS) {
        cluster.vowelName = "chatafKamatz";
        cluster.vowelOut = ruleset.vowels.chatafKamatz;
      }
    });
  }

  function classifyShevas(clusters, ruleset) {
    clusters.forEach((cluster, index) => {
      if (!hasMark(cluster, MARKS.SHEVA)) {
        return;
      }

      if (
        index === clusters.length - 1 ||
        (
          index === clusters.length - 2 &&
          clusters[index + 1]?.base === "א" &&
          !getVowelMark(clusters[index + 1]) &&
          !hasMark(clusters[index + 1], MARKS.SHEVA)
        )
      ) {
        cluster.sheva = "silent";
        return;
      }

      const previous = clusters[index - 1];
      const isMiddleConsecutiveSheva = Boolean(
        index > 0 &&
        index < clusters.length - 1 &&
        previous &&
        hasMark(previous, MARKS.SHEVA)
      );
      const followsLongVowel = followsLongVowelBeforeSheva(clusters, index, ruleset);
      const undageshedBegadKefatFollowsAmbiguousKamatz = Boolean(
        previous &&
        hasMark(previous, MARKS.QAMATS) &&
        clusters[index + 1] &&
        BEGAD_KEFAT.has(clusters[index + 1].base) &&
        !hasMark(clusters[index + 1], MARKS.DAGESH)
      );
      const finalFormBase = (base) => ({ "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" })[base] || base;
      const firstOfIdenticalLetters = Boolean(
        clusters[index + 1] &&
        finalFormBase(clusters[index + 1].base) === finalFormBase(cluster.base)
      );

      if (cluster.closesUvnei || cluster.hayetahYod) {
        cluster.sheva = cluster.hayetahYod ? "vocal" : "silent";
        return;
      }

      // Intrinsic evidence on the sh'va-bearing consonant remains decisive.
      if (
        index === 0 ||
        isMiddleConsecutiveSheva ||
        hasMark(cluster, MARKS.DAGESH) ||
        firstOfIdenticalLetters
      ) {
        cluster.sheva = "vocal";
        return;
      }

      // In וַיֵּבְךְּ and נֵרְדְּ the first of two final sh'vas closes the
      // preceding syllable even after a long vowel. An undotted final khaf
      // can instead belong to a suffixed prayer form such as זוּלָתְךְ.
      const last = clusters[index + 1];
      if (last?.wordFinal && hasMark(last, MARKS.SHEVA) && !hasStressMarker(cluster) &&
          (last.base !== "ך" || hasMark(last, MARKS.DAGESH))) {
        cluster.sheva = "silent";
        return;
      }

      // A yod closing ay is silent. A vav here is usually silent too, with
      // attested vocal exceptions such as עָוְתָה in Esther 1:16.
      if (cluster.silentArticleYod || (
        previous && hasMark(previous, MARKS.QAMATS) &&
        (cluster.base === "י" || (cluster.base === "ו" && !cluster.forceVocalSheva))
      )) {
        cluster.sheva = "silent";
        return;
      }

      // A printed or lexically established katan closes this syllable.
      // Intrinsic vocal sh'va rules above still take precedence.
      if (previous && (previous.forceKamatzKatan || hasMark(previous, MARKS.QAMATS_QATAN))) {
        cluster.sheva = "silent";
        return;
      }

      // Perfect-tense endings close the stem syllable. This remains true when
      // a source places meteg or trope on the preceding long vowel.
      if (precedesVerbSuffix(clusters, index)) {
        cluster.sheva = "silent";
        return;
      }

      if (
        ["כ", "ך"].includes(cluster.base) &&
        clusters[index + 1]?.base === "ך" &&
        clusters[index + 1].wordFinal &&
        hasMark(clusters[index + 1], MARKS.QAMATS)
      ) {
        cluster.sheva = "silent";
        return;
      }

      if (
        cluster.forceVocalSheva ||
        followsLongVowel ||
        undageshedBegadKefatFollowsAmbiguousKamatz
      ) {
        cluster.sheva = "vocal";
        return;
      }

      if (isEtObjectMarkerSuffix(clusters, index)) {
        cluster.sheva = "silent";
        return;
      }

      const tavSecondPersonSuffix =
        cluster.base === "ת" &&
        (
          (
            clusters[index + 1]?.base === "ך" &&
            clusters[index + 1].wordFinal &&
            hasMark(clusters[index + 1], MARKS.QAMATS)
          ) ||
          (
            clusters[index + 1]?.base === "כ" &&
            hasMark(clusters[index + 1], MARKS.SEGOL) &&
            ["ם", "ן"].includes(clusters[index + 2]?.base) &&
            clusters[index + 2]?.wordFinal
          )
        );
      const bSecondPersonSuffix =
        cluster.base === "ב" &&
        (
          (
            clusters[index + 1]?.base === "ך" &&
            clusters[index + 1].wordFinal
          ) ||
          (
            clusters[index + 1]?.base === "כ" &&
            hasMark(clusters[index + 1], MARKS.SEGOL) &&
            ["ם", "ן"].includes(clusters[index + 2]?.base) &&
            clusters[index + 2]?.wordFinal &&
            // Patach in לְבַבְכֶם does not license vocal sh'va. Keep the
            // kamatz contrast and the earlier intrinsic vocal rules intact.
            !(previous && hasPatach(previous))
          )
        );
      const followsInitialPrefix =
        (index === 1 || followsStackedArticle(clusters, index, ruleset)) &&
        previous &&
        prefixLicensesVocalSheva(clusters, index, ruleset);
      const followsVavPatachYod = ruleset?.id !== "rhodesli" && followsVavPatachYodPrefix(clusters, index);
      const vocal =
        tavSecondPersonSuffix ||
        bSecondPersonSuffix ||
        followsInitialPrefix ||
        followsVavPatachYod ||
        hasStressMarker(cluster);

      cluster.sheva = vocal ? "vocal" : "silent";
    });
  }

  function followsStackedArticle(clusters, index, ruleset) {
    if (
      index !== 2 || clusters[0]?.base !== "ו" ||
      !hasMark(clusters[0], MARKS.SHEVA) ||
      clusters[1]?.base !== "ה" || !hasPatach(clusters[1]) ||
      clusters[index]?.base !== "מ"
    ) {
      return false;
    }
    const stem = clusterLookupKey(clusters, 1);
    // Conjunctive vav must not turn lexical ה (including Aramaic nouns)
    // or an already reviewed silent-prefix form into a Hebrew article.
    return !ruleset?.exceptions?.lexicalInitialHey?.[stem] &&
      !ruleset?.exceptions?.silentInitialPrefixSheva?.[stem];
  }

  function shePrefixStemStart(clusters) {
    const index = clusters[0]?.base === "ו" &&
      hasMark(clusters[0], MARKS.SHEVA) ? 1 : 0;
    const prefix = clusters[index];
    return prefix?.base === "ש" && hasSegol(prefix) &&
      hasMark(prefix, MARKS.SHIN_DOT) && !prefix.lexicalInitialShe
      ? index + 1 : 0;
  }

  function applyMissingMetegKamatzSheva(clusters, word, ruleset) {
    const cleaned = stripTropeAndMeteg(word);
    if (!ruleset.exceptions.missingMetegKamatzSheva?.[cleaned]) {
      return;
    }

    clusters.forEach((cluster, index) => {
      const following = clusters[index + 1];
      if (hasMark(cluster, MARKS.QAMATS) && following && hasMark(following, MARKS.SHEVA)) {
        cluster.forceKamatzGadol = true;
        following.forceVocalSheva = true;
      }
    });
  }

  function applyForcedKamatzGadol(clusters, word, ruleset) {
    const cleaned = stripTropeAndMeteg(word);
    // The MAM gadol entries for these two verbs come from the pashta readings
    // in Ezekiel 40:48 and I Kings 11:25. Elsewhere stress determines the vowel.
    if ((cleaned === "וַיָּמָד" || cleaned === "וַיָּקָץ") && !hasMark(clusters.at(-1), "\u0599")) return;
    let indices = ruleset.exceptions.forcedKamatzGadol?.[cleaned];
    let preserveExistingStress = false;
    if (!Array.isArray(indices)) {
      const start = shePrefixStemStart(clusters);
      const inherited = start && ruleset.exceptions.forcedKamatzGadol?.[
        clusterLookupKey(clusters, start)
      ];
      if (Array.isArray(inherited)) {
        // Inherit only existing pointed-stem evidence, and only its kamatz
        // positions. This map does not establish vocal sh'va.
        indices = inherited.map((index) => index + start);
      }
    }
    if (!Array.isArray(indices)) {
      indices = ruleset.exceptions.levShalemForcedKamatzGadol?.[cleaned];
      preserveExistingStress = Array.isArray(indices);
    }
    if (!Array.isArray(indices)) {
      return;
    }

    for (const index of indices) {
      const cluster = clusters[index];
      if (
        cluster &&
        hasMark(cluster, MARKS.QAMATS) &&
        !(preserveExistingStress && hasStressMarker(cluster))
      ) {
        cluster.forceKamatzGadol = true;
        cluster.forceKamatzGadolFromMam = true;
      }
    }
  }

  function applyForcedKamatzKatan(clusters, word, ruleset) {
    const cleaned = stripTropeAndMeteg(word);
    const lookup = ruleset.exceptions.forcedKamatzKatan;
    const indices = lookup?.[cleaned] || lookup?.[normalize(word).replace(/\u05bf/gu, "")];
    if (!Array.isArray(indices)) {
      return;
    }

    for (const index of indices) {
      const cluster = clusters[index];
      if (
        cluster &&
        hasMark(cluster, MARKS.QAMATS) &&
        !hasStressMarker(cluster)
      ) {
        cluster.forceKamatzKatan = true;
      }
    }
  }

  function forceSilentInitialPrefixSheva(clusters) {
    // In the merchants' phrase (I Kings 10:28), the explicitly vocal qof
    // distinguishes “from Kue” from the identically pointed noun.
    if (clusters[1]?.base === "ק" && hasMark(clusters[1], "\u0592") &&
        clusterLookupKey(clusters) === "מִקְוֵה") return;
    if (
      clusters[1] &&
      hasMark(clusters[1], MARKS.SHEVA) &&
      !hasMark(clusters[1], MARKS.DAGESH) &&
      clusters[2]?.base !== clusters[1].base
    ) {
      clusters[1].sheva = "silent";
    }
  }

  function applyForcedSilentShevas(clusters, word, ruleset) {
    const indices = ruleset.exceptions.silentShevaByWord?.[stripTropeAndMeteg(word)];
    if (!Array.isArray(indices)) {
      return;
    }
    for (const index of indices) {
      if (clusters[index] && hasMark(clusters[index], MARKS.SHEVA)) {
        clusters[index].sheva = "silent";
      }
    }
  }

  function isEtObjectMarkerSuffix(clusters, index) {
    if (
      index !== 1 ||
      clusters[0]?.base !== "א" ||
      !hasMark(clusters[0], MARKS.SEGOL) ||
      clusters[index]?.base !== "ת"
    ) {
      return false;
    }

    const suffixStart = clusters[index + 1];
    const suffixEnd = clusters[index + 2];

    return (
      (
        suffixStart?.base === "ך" &&
        suffixStart.wordFinal &&
        hasMark(suffixStart, MARKS.QAMATS)
      ) ||
      (
        suffixStart?.base === "כ" &&
        hasMark(suffixStart, MARKS.SEGOL) &&
        ["ם", "ן"].includes(suffixEnd?.base) &&
        suffixEnd.wordFinal
      )
    );
  }

  function precedesVerbSuffix(clusters, index) {
    const tav = clusters[index + 1];

    if (clusters[index + 1]?.base === "נ" && hasShuruk(clusters[index + 2]) && clusters[index + 2].wordFinal) {
      return true;
    }

    if (!tav || tav.base !== "ת" || !hasMark(tav, MARKS.DAGESH)) {
      return false;
    }

    const next = clusters[index + 2];
    if (hasMark(tav, MARKS.HIRIQ) && next?.base === "י" && next.wordFinal) {
      return true;
    }

    if ((hasMark(tav, MARKS.QAMATS) || hasMark(tav, MARKS.SHEVA)) && tav.wordFinal) {
      return true;
    }

    return Boolean(
      hasMark(tav, MARKS.SEGOL) &&
      next &&
      ["ם", "ן"].includes(next.base) &&
      next.wordFinal
    );
  }

  function followsLongVowelBeforeSheva(clusters, index, ruleset) {
    const previous = clusters[index - 1];
    if (!previous) {
      return false;
    }

    // The Turkish edition sounds the sh'va after a long stem vowel in
    // averu and yomeru. The latter has a silent alef after the holam.
    if (ruleset?.id === "rhodesli" && previous.base === "א" &&
        !getVowelMark(previous) && clusters[index - 2]?.vowelName === "holam") return true;
    if (
      (previous.vowelName === "kamatzGadol" && (!previous.forceKamatzGadolFromMam || ruleset?.id === "rhodesli")) ||
      previous.vowelName === "tzere" ||
      previous.vowelName === "holam"
    ) {
      return true;
    }

    if (hasShuruk(previous)) {
      if (ruleset?.output?.vocalShevaAfterInitialShuruk) {
        return true;
      }
      if (
        index === 1 &&
        previous.base === "ו" &&
        ["ב", "כ", "ל", "מ"].includes(clusters[index].base) &&
        clusters[index + 1] &&
        !ruleset?.output?.vocalShevaAfterInitialShuruk
      ) {
        return false;
      }

      return !(index === 1 && previous.base === "ו" && !hasStressMarker(previous, true));
    }

    if (previous.base === "ו" && clusters[index - 2]?.vowelName === "holam") {
      return true;
    }

    if (
      previous.base === "י" &&
      // A yod with its own vowel is consonantal, not the mater completing
      // the preceding hiriq. Only a vowel-less, sh'va-less yod makes that
      // hiriq long for purposes of the following sh'va.
      !getVowelMark(previous) &&
      !hasMark(previous, MARKS.SHEVA) &&
      clusters[index - 2]?.vowelName === "hiriq"
    ) {
      return true;
    }

    return false;
  }

  function consonantOutput(cluster, ruleset) {
    if (cluster.turkishHasdo) return "h";
    const mapping = ruleset.consonants[cluster.base];

    if (cluster.base === "ש") {
      if (hasMark(cluster, MARKS.SIN_DOT)) {
        return cluster.issacharSin ? mapping.sin.repeat(2) : mapping.sin;
      }
      return hasMark(cluster, MARKS.SHIN_DOT) ? mapping.shin : mapping.plain;
    }

    if (typeof mapping === "string") {
      return mapping;
    }

    if (mapping && typeof mapping === "object") {
      return hasMark(cluster, MARKS.DAGESH) ? mapping.dagesh : mapping.plain;
    }

    return "";
  }

  function consonantWithDageshDoubling(clusters, index, ruleset, options) {
    const nonDoublingBases = new Set(["ש", "צ", "ץ"]);
    const consonant = consonantOutput(clusters[index], ruleset);
    if (
      !options.doubleDageshChazak ||
      !consonant ||
      index === 0 ||
      index === clusters.length - 1 ||
      nonDoublingBases.has(clusters[index].base) ||
      followsDashedInitialPrefix(clusters, index, options) ||
      !isDageshChazak(clusters, index)
    ) {
      return consonant;
    }

    return consonant + consonant;
  }

  function isHolamMalei(clusters, vavIndex) {
    const vav = clusters[vavIndex];
    const carrier = clusters[vavIndex - 1];
    return vav?.base === "ו" && hasMark(vav, MARKS.HOLAM) &&
      !hasMark(vav, MARKS.DAGESH) && !hasMark(vav, MARKS.SHEVA) &&
      carrier && !getVowelMark(carrier) && !hasMark(carrier, MARKS.SHEVA);
  }

  function shouldSkipMater(clusters, index) {
    const current = clusters[index];
    const previous = clusters[index - 1];
    if (!previous) {
      return false;
    }

    // The Torah's feminine pronoun is often written הוא and pointed הִוא.
    // Prefixes leave its reading hi intact, including in וְהִוא.
    if (index === clusters.length - 2 && previous.base === "ה" && hasHiriq(previous) &&
        isUnmarkedVav(current) && clusters[index + 1].base === "א" &&
        !getVowelMark(clusters[index + 1]) && !hasMark(clusters[index + 1], MARKS.SHEVA)) {
      return true;
    }

    if (isSuperPleneHolamAlefVav(clusters, index)) {
      return true;
    }

    if (current.base === "י" && !getVowelMark(current) && !hasMark(current, MARKS.SHEVA)) {
      if (hasMark(current, MARKS.DAGESH)) {
        return false;
      }
      const next = clusters[index + 1];
      if (next?.base === "ו") {
        return previous.vowelName === "hiriq" && hasMark(next, MARKS.HOLAM_HASER);
      }

      return (
        previous.vowelName === "tzere" ||
        previous.vowelName === "segol" ||
        previous.vowelName === "patach" ||
        previous.vowelName === "hiriq"
      );
    }

    if (current.base === "ו" && !hasMark(current, MARKS.SHEVA)) {
      return (
        isHolamMalei(clusters, index) ||
        (previous.vowelName === "holam" && isUnmarkedVav(current))
      );
    }

    if (current.base === "א" && !getVowelMark(current) && !hasMark(current, MARKS.SHEVA)) {
      return previous.vowelName === "tzere" && !isHolamMalei(clusters, index + 1);
    }

    return false;
  }

  // Test the actual coda, including a consonant after a silent mater (חַטָּאת).
  // A consonant carrying the next shuruk or holam starts a new syllable.
  function isOpenSouthernSyllable(clusters, index) {
    for (let i = index + 1; i < clusters.length; i++) {
      const next = clusters[i];
      if (isDageshChazak(clusters, i)) return false;
      if (next.sheva) return next.sheva === "vocal";
      if (getVowelMark(next) || hasShuruk(next)) return true;
      if (hasShuruk(clusters[i + 1]) || isHolamMalei(clusters, i + 1)) return true;
      if (next.base === "א" || shouldSkipMater(clusters, i)) continue;
      return next.base === "ה" && next.wordFinal && !hasMark(next, MARKS.DAGESH);
    }
    return true;
  }

  function adjustedVowelOut(clusters, index, ruleset) {
    const cluster = clusters[index];
    const next = clusters[index + 1];

    if (ruleset?.southernVowels) {
      if (cluster.vowelName === "kamatzGadol" || cluster.vowelName === "chatafKamatz") {
        return isOpenSouthernSyllable(clusters, index) ? "u" : "o";
      }
      // Use the original stress before the prayer cadence retracts it.
      if (cluster.vowelName === "segol" && (cluster.primaryStress || cluster.lexicallyStressedSegol) &&
          isOpenSouthernSyllable(clusters, index)) return "ei";
    }

    if (
      cluster.base !== "א" &&
      !cluster.vowelName &&
      !hasMark(cluster, MARKS.SHEVA) &&
      next &&
      next.base === "ש" &&
      hasMark(next, MARKS.SHIN_DOT)
    ) {
      return "o";
    }

    if (
      next &&
      next.base === "י" &&
      !getVowelMark(next) &&
      !hasMark(next, MARKS.SHEVA) &&
      !hasMark(next, MARKS.DAGESH) &&
      clusters[index + 2]?.base !== "ו"
    ) {
      if (cluster.vowelName === "tzere") {
        return ruleset?.fixedTzere ? ruleset.vowels.tzere : "ei";
      }
      if (cluster.vowelName === "segol") {
        return "e";
      }
      if (cluster.vowelName === "patach") {
        return "ai";
      }
      if (cluster.vowelName === "hiriq") {
        return "i";
      }
    }

    if (isHolamMalei(clusters, index + 1)) return "o";

    return cluster.vowelOut;
  }

  function outputStressForCluster(clusters, index, forIPA = false) {
    const cluster = clusters[index];
    const next = clusters[index + 1];

    const kind = c => forIPA && !c?.primaryStress
      ? (c?.audioSecondaryStress ? "secondary" : "") : displayedStressKind(c);
    const combinedStressKind = () => cluster?.primaryStress || next?.primaryStress
      ? "primary" : kind(cluster) || kind(next);

    if (isHolamMalei(clusters, index + 1) ||
        (next && cluster.vowelName === "holam" && isUnmarkedVav(next))) {
      return combinedStressKind();
    }

    if (
      cluster.base !== "א" &&
      !cluster.vowelName &&
      !hasMark(cluster, MARKS.SHEVA) &&
      next &&
      next.base === "ש" &&
      hasMark(next, MARKS.SHIN_DOT)
    ) {
      return combinedStressKind();
    }

    return kind(cluster);
  }

  function isFurtivePatach(clusters, index) {
    const cluster = clusters[index];
    return (
      cluster.wordFinal && index > 0 && !clusters[index - 1].wordFinal &&
      FINAL_GUTTURALS.has(cluster.base) &&
      hasMark(cluster, MARKS.PATAH) &&
      (cluster.base !== "ה" || hasMark(cluster, MARKS.DAGESH))
    );
  }

  function isFinalYodVav(clusters, index) {
    const vav = clusters[index + 1];
    return (
      index === clusters.length - 2 &&
      clusters[index].base === "י" &&
      !getVowelMark(clusters[index]) &&
      !hasMark(clusters[index], MARKS.SHEVA) &&
      !hasMark(clusters[index], MARKS.DAGESH) &&
      isUnmarkedVav(vav)
    );
  }

  function startsNewVowelAfterSilentGuttural(output, consonant, vowelOut) {
    return consonant === "" && OUTPUT_VOWEL_RE.test(output) && INPUT_VOWEL_RE.test(vowelOut);
  }

  function startsVowelSyllableAfterClosedConsonant(clusters, index, output, consonant, vowelOut) {
    return (
      consonant === "" &&
      INPUT_VOWEL_RE.test(vowelOut) &&
      output.length > 0 &&
      !OUTPUT_VOWEL_RE.test(output) &&
      clusters[index - 1]?.sheva === "silent"
    );
  }

  function startsShurukAfterSilentGutturalAndClosedConsonant(clusters, index, output) {
    const guttural = clusters[index - 1];
    const closedConsonant = clusters[index - 2];
    return Boolean(
      guttural &&
        ["א", "ע"].includes(guttural.base) &&
        !getVowelMark(guttural) &&
        !hasMark(guttural, MARKS.SHEVA) &&
        closedConsonant?.sheva === "silent" &&
        output.length > 0 &&
        !OUTPUT_VOWEL_RE.test(output)
    );
  }

  function outputOptions(ruleset) {
    return {
      vowelSeparator: "·",
      consonantSeparator: "·",
      mappiqHeh: "ḣ",
      conjunctiveShuruk: "u",
      maqafSeparator: "-",
      fusedMaqafWords: [],
      tzereOnConsonantalYod: null,
      clarityConsonantPairs: [],
      undageshedBetHiriqPrefix: false,
      dashedInitialPrefixes: [],
      doubleDageshChazak: false,
      ...(ruleset.output || {})
    };
  }

  function followsDashedInitialPrefix(clusters, index, options) {
    const prefixIndex = index - 1;
    return Boolean(
      prefixIndex >= 0 &&
        options.dashedInitialPrefixes?.includes(initialPrefixValue(clusters, prefixIndex))
    );
  }

  function initialPrefixValue(clusters, index, consonant, vowelOut) {
    if (index < 0 || index >= clusters.length - 1) return "";
    const cluster = clusters[index];
    if (cluster.separatePrefix !== undefined) {
      return cluster.separatePrefix && clusters[index + 1].sheva !== "silent" ? "reviewed" : "";
    }
    if (cluster.lexicalInitial) {
      return "";
    }

    const previousIsVocalShevaPrefix = Boolean(
      index === 1 &&
      ["ב", "כ", "ל", "ו"].includes(clusters[0]?.base) &&
      clusters[0]?.sheva === "vocal"
    );
    const stackedSheAfterMiPrefix = Boolean(
      index === 1 &&
      initialPrefixValue(clusters, 0) === "mi"
    );
    if (index !== 0 && !previousIsVocalShevaPrefix && !stackedSheAfterMiPrefix) {
      return "";
    }

    // A lexical exception makes the following sh'va silent. In that case the
    // opening syllable only resembles a prefix and must not receive a dash.
    if (clusters[index + 1]?.sheva === "silent") {
      return "";
    }

    if (cluster.beforeVocalResh && cluster.vowelName === "kamatzGadol") {
      if (cluster.base === "ב") return hasMark(cluster, MARKS.DAGESH) ? "ba" : "va";
      return { "כ": "ka", "ל": "la", "ה": "ha" }[cluster.base];
    }
    if (cluster.base === "ו") {
      if (
        cluster.vowelName === "kamatzGadol" ||
        (
          cluster.vowelName === "patach" &&
          ["א", "ה", "ח", "ע"].includes(clusters[index + 1]?.base)
        )
      ) {
        return "va";
      }

      if (cluster.sheva === "vocal") {
        return "vSheva";
      }

      if (cluster.vowelName === "segol" || cluster.vowelName === "tzere") {
        return "ve";
      }
    }

    if (
      cluster.base === "ש" &&
      !cluster.lexicalInitialShe &&
      hasMark(cluster, MARKS.SHIN_DOT) &&
      cluster.vowelName === "segol"
    ) {
      return "she";
    }

    if (index !== 0) {
      return "";
    }

    if (cluster.base === "ב") {
      const prefixConsonant = hasMark(cluster, MARKS.DAGESH) ? "b" : "v";
      const following = clusters[index + 1];
      if (following.wordFinal && !isSyllableNucleus(following)) return "";
      const fullVowelBoundary = Boolean(
        following?.sheva === "vocal" ||
        hasMark(following, MARKS.DAGESH) ||
        (["א", "ה", "ח", "ע"].includes(following?.base) && getVowelMark(following))
      );

      if (fullVowelBoundary) {
        if (cluster.vowelName === "patach") {
          return `${prefixConsonant}a`;
        }
        if (
          cluster.vowelName === "kamatzGadol" &&
          ["א", "ה", "ח", "ע"].includes(following?.base)
        ) {
          return `${prefixConsonant}a`;
        }
        if (["segol", "tzere"].includes(cluster.vowelName)) {
          return `${prefixConsonant}e`;
        }
        if (cluster.vowelName === "hiriq") {
          return `${prefixConsonant}i`;
        }
      }
    }

    if (
      cluster.base === "ל" &&
      (
        cluster.vowelName === "patach" ||
        (
          cluster.vowelName === "kamatzGadol" &&
          ["א", "ה", "ח", "ע"].includes(clusters[index + 1]?.base) &&
          getVowelMark(clusters[index + 1])
        )
      )
    ) {
      return "la";
    }

    if (
      cluster.base === "ל" &&
      ["segol", "tzere", "hiriq"].includes(cluster.vowelName) &&
      (
        hasMark(clusters[index + 1], MARKS.DAGESH) ||
        ["א", "ה", "ח", "ע"].includes(clusters[index + 1]?.base)
      )
    ) {
      return cluster.vowelName === "hiriq" ? "li" : "le";
    }

    if (
      cluster.base === "כ" &&
      ["patach", "kamatzGadol", "hiriq"].includes(cluster.vowelName) &&
      (
        clusters[index + 1]?.sheva === "vocal" ||
        hasMark(clusters[index + 1], MARKS.DAGESH) ||
        ["א", "ה", "ח", "ע"].includes(clusters[index + 1]?.base)
      )
    ) {
      return cluster.vowelName === "hiriq" ? "ki" : "ka";
    }

    if (cluster.base === "מ" && cluster.vowelName === "hiriq") {
      const finalMaterYod = Boolean(
        clusters.length === 2 &&
        clusters[index + 1]?.base === "י" &&
        clusters[index + 1]?.wordFinal &&
        !getVowelMark(clusters[index + 1]) &&
        !hasMark(clusters[index + 1], MARKS.SHEVA)
      );
      if (finalMaterYod || clusters[index + 1]?.sheva === "silent") {
        return "";
      }
      return "mi";
    }

    if (
      cluster.base === "מ" &&
      cluster.vowelName === "tzere" &&
      ["א", "ה", "ח", "ע", "ר"].includes(clusters[index + 1]?.base)
    ) {
      return "mei";
    }

    if (cluster.base === "ה") {
      if (cluster.vowelName === "patach") {
        const following = clusters[index + 1];
        const lexicalRepeatedRoot = Boolean(
          following?.sheva === "vocal" &&
          !hasMark(following, MARKS.DAGESH) &&
          clusters[index + 2]?.base === following.base &&
          ["ל", "ר"].includes(following.base)
        );
        if (lexicalRepeatedRoot) {
          return "";
        }
        return "ha";
      }

      const following = clusters[index + 1];
      if (cluster.vowelName === "kamatzGadol" && (
        cluster.reviewedArticle ||
        (["א", "ע"].includes(following?.base) && getVowelMark(following)) ||
        (following?.base === "ר" && ["kamatzGadol", "kamatzKatan"].includes(following.vowelName))
      )) {
        return "ha";
      }

      if (
        cluster.vowelName === "segol" &&
        ["א", "ה", "ח", "ע", "ר"].includes(following?.base)
      ) {
        return "he";
      }
    }

    return "";
  }

  function startsConsonantSyllableAfterClosedConsonant(clusters, index, consonant) {
    const previous = clusters[index - 1];
    return Boolean(
      consonant &&
        previous?.sheva === "silent" &&
        clusters[index]?.sheva !== "silent" &&
        index === 2 &&
        hasShuruk(clusters[0])
    );
  }

  function startsConsonantAfterSilentAlef(clusters, index, output, consonant) {
    const previous = clusters[index - 1];
    const beforeAlef = clusters[index - 2];
    return Boolean(
      consonant &&
        previous?.base === "א" &&
        !getVowelMark(previous) &&
        !hasMark(previous, MARKS.SHEVA) &&
        beforeAlef &&
        beforeAlef.vowelName === "kamatzGadol" &&
        OUTPUT_VOWEL_RE.test(output) &&
        clusters.slice(index).some(c => isSyllableNucleus(c) || c.sheva === "vocal")
    );
  }

  function nextAddressWord(tokens, index) {
    for (let i = index + 1; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === "hebrew") return i;
      if (token.type === "maqaf" || token.type === "psik" ||
          (token.type === "other" && /^[\s,]+$/u.test(token.value))) continue;
      break;
    }
    return -1;
  }

  function atClauseBoundary(tokens, index, step) {
    for (let i = index + step; tokens[i]; i += step) {
      const { type, value } = tokens[i];
      if (type === "sofPasuq") return true;
      if (type !== "other") return false;
      if (/^[ \t]+$/u.test(value)) continue;
      return (step < 0 ? /[.!?:;\n]\s*$/u : /^\s*[.!?:;\n]/u).test(value);
    }
    return true;
  }

  // Include the spellings without a holam point in Sefaria's Ein Keloheinu.
  const atahHuTitles = new Set((
    "אֲדוֹנֵינוּ אֲדוֹנֵנוּ אֲדונֵינוּ אֲדונֵנוּ אֲדֹנֵינוּ אֲדֹנֵנוּ " +
    "מַלְכֵּנוּ מַלְכֵּינוּ מוֹשִׁיעֵנוּ מוֹשִׁיעֵינוּ מושִׁיעֵנוּ מושִׁיעֵינוּ מֹשִׁיעֵנוּ"
  ).split(" ").map(normalize));

  // Match the pronoun inside any attached prefix, preserving the style's
  // accents, separators and optional doubling.
  const establishedPronoun = /(?:a[\u0300\u0301]*tt?a[\u0300\u0301]*h?|hu[\u0300\u0301]*)$/iu;
  const rhodesliPronoun = /(?:a[\u0300\u0301]*tt?a[\u0300\u0301]*h?|h?u[\u0300\u0301]*)$/iu;
  const ashkenaziPronoun = /(?:a[\u0300\u0301]*tt?[ao][\u0300\u0301]*h?|hu[\u0300\u0301]*)$/iu;
  const southernPronoun = /(?:a[\u0300\u0301]*tt?[au][\u0300\u0301]*h?|hi[\u0300\u0301]*)$/iu;

  function markDivineAddress(tokens, sourceRef, divinePronoun) {
    // A two-word excerpt conventionally quotes the prayer response. With
    // surrounding text, use its subject (compare Numbers 22:12 and Ruth 2:20).
    const excerptPunctuation = t => t.type === "sofPasuq" || t.type === "maqaf" ||
      (t.type === "other" && /^[\s\p{P}]+$/u.test(t.value));
    const first = tokens.findIndex(t => !excerptPunctuation(t));
    if (tokens[first]?.type === "hebrew" && stripMarks(tokens[first].value) === "ברוך") {
      const hu = nextAddressWord(tokens, first);
      if (hu >= 0 && stripMarks(tokens[hu].value) === "הוא" && tokens.slice(hu + 1).every(excerptPunctuation)) {
        tokens[hu].capitalize = divinePronoun;
      }
    }
    markPronounsInPhrases(tokens, sourceRef, divinePronoun);
    for (const [i, atah] of tokens.entries()) {
      if (atah.type !== "hebrew" || !/^[וש]?אתה$/u.test(stripMarks(atah.value))) continue;
      const next = nextAddressWord(tokens, i);
      if (next < 0) {
        // Retain the familiar blessing when the excerpt ends with “Barukh Atah”.
        const tail = tokens[i + 1];
        if ((!tail || (!tokens[i + 2] && /^[\s\p{P}]+$/u.test(tail.value))) && prayerNeighbor(tokens, i, -1) === "ברוך") {
          atah.capitalize = divinePronoun;
        }
        continue;
      }
      const hu = stripMarks(tokens[next].value) === "הוא";
      const name = hu ? tokens[nextAddressWord(tokens, next)] : tokens[next];
      const letters = name && stripMarks(name.value);
      const eloheinu = ["אלהינו", "אלוהינו", "אלהנו", "אלוהנו"].includes(letters);
      const divineName = name && (letters === "יהוה" || isWrittenAdonai(name.value) || eloheinu);
      const titled = hu && name && atahHuTitles.has(stripTropeAndMeteg(name.value));
      const standalone = hu && stripMarks(atah.value) === "אתה" && atClauseBoundary(tokens, i, -1) && atClauseBoundary(tokens, next, 1);
      if (divineName || titled || standalone) {
        atah.capitalize = divinePronoun;
        if (hu) tokens[next].capitalize = divinePronoun;
      }
    }
  }

  // A pair matches the words immediately before and after the target. Omitting
  // one side means the words on the other side identify the prayer formula.
  const atahFormulas = [
    [/מחיה ה?מתים$/u, /^רב להושיע(?: |$)/u], // Gevurot
    [/ונאמן$/u, /^להחיות מתים/u],
    [/(?:אל מלך (?:גדול וקדוש|חנון ורחום)|אל (?:מלך )?רופא נאמן ורחמן|אל שומע תפלות ותחנונים|כי אל טוב (?:ומטיב|וסלח))$/u],
    [/כי$/u, /^שומע תפל[הת] (?:כל פה|עמך ישראל)/u],
    [/אין לנו מלך (?:עוזר וסומך )?אלא$/u], // Avinu Malkeinu
    [/אל ארך אפים$/u, /^ובעל הרחמים/u], // Selichot
    [null, /^ברחמיך הרבים (?:עמדת להם|הפרת את|לא עזבתם)/u],
    [/(?:נשמה|נפחתה בי|משמרה בקרבי)/u, /^(?:משמרה בקרבי|עתיד לטלה ממני)/u]
  ];
  const huFormulas = [
    [/הרחמן$/u, /^(?:יברך|יגיענו|יחדש|יחזיר|יחינו|יטע|יוליכנו|יזכנו|ימלוך|ימלך|ינחילנו|יעשה|יפרוש|יפרנסנו|יפתח|יצליח|יקים|ירפאנו|ישבור|ישבר|ישלח|ישפיע|ישתבח|יתברך|יתן|יתפאר)(?: |$)/u],
    [/במרומיו$/u, /^(?:ברחמיו )?יעשה ה?שלום(?: |$)/u],
    [/ד?קו?דשא בריך$/u],
    [/הקדוש ברוך הוא$/u, /^נוטה שמים ויו?סד ארץ/u], // Aleinu
    [/(?:^| )מי שענה /u, /^יעננו(?: |$)/u],
    [/(?:^| )שברך אבותינו /u, /^יברך (?:את|וישמר)(?: |$)/u],
    [/אנת$/u, /^מלכא מלך מלכיא(?: |$)/u], // Yah Ribon
    [null, /^(?:אלהינו הוא אבינו|אבינו הוא מלכנו|מלכנו הוא מושיענו|מושיענו והוא ישמיענו|ישמיענו ברחמיו שנית)/u],
    [/(?:^| )יהוה$/u, /^ה?אלו?הים(?: |$)/u],
    [null, /^(?:היה והוא הוה|הוה והוא יהיה|אחד ואין שני להמשיל|אלי וחי גואלי|נסי ומנוס לי)/u], // Adon Olam
    [/והוא הוה$/u, /^יהיה בתפארה/u]
  ];

  // Index excerpts by the position of the marked word. Seven consecutive
  // words suffice for the reviewed quotations; short verses use the whole
  // excerpt. This identifies repeated pronouns independently (Joshua 22:22).
  const versePronounWindows = new Map();
  for (const excerpt of window.HebrewDivinePronounVerses || []) {
    const words = excerpt.split(" ");
    const target = words.findIndex(word => word.startsWith("*"));
    const width = Math.min(7, words.length);
    const windows = versePronounWindows.get(width) || new Set();
    for (let start = Math.max(0, target - width + 1); start <= Math.min(target, words.length - width); start++) {
      windows.add(words.slice(start, start + width).join(" "));
    }
    versePronounWindows.set(width, windows);
  }

  function matchesVersePronoun(words, index) {
    for (const [width, windows] of versePronounWindows) {
      for (let start = Math.max(0, index - width + 1); start <= Math.min(index, words.length - width); start++) {
        const phrase = words.slice(start, start + width);
        phrase[index - start] = "*" + phrase[index - start];
        if (windows.has(phrase.join(" "))) return true;
      }
    }
    return false;
  }

  function markPronounRun(words, tokens, adonOlam, divinePronoun) {
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (!/^[וש]?(?:אתה|הוא)$/u.test(word)) continue;
      const isAtah = word.endsWith("אתה");
      const before = words.slice(Math.max(0, i - 9), i).join(" ");
      const after = words.slice(i + 1, i + 10).join(" ");
      const formulas = isAtah ? atahFormulas : huFormulas;
      if (word === "הוא" && words[i - 1] === "ברוך") {
        const subject = words[i - 2] || "";
        // Without the vav, the vowel on kuf distinguishes kadosh from kodesh.
        const hakadosh = /^ו?[שבלכמ]?הקדו?ש$/u.test(subject) &&
          (subject.endsWith("קדוש") || /ק[ַָ]/u.test(stripTropeAndMeteg(tokens[i - 2].value)));
        if (hakadosh) {
          // The title starts at Ha even in she-Hakadosh or v'Hakadosh.
          tokens[i - 2].capitalize = divinePronoun === rhodesliPronoun
            ? /a(?=[\u0300\u0301]*[-·]?k)/iu : /h(?=a[\u0300\u0301]*[-·]?k)/iu;
          tokens[i - 1].capitalize = /^[a-z]/iu;
        }
        const divineSubject = /(?:^| )(?:ברוך שאמר והיה העולם|(?:ברוך|מ?לפני) המקום|הבורא|שנתן תורה לעמו ישראל|שומר הבטחתו לישראל|לאל עליון(?: גו?אלם)?) ברוך$/u.test(before);
        if (hakadosh || divineSubject || /^(?:וברוך שמו|אלו?הינו)(?: |$)/u.test(after)) tokens[i].capitalize = divinePronoun;
      }
      // Linear editions sometimes import just one line, without the other
      // lines that normally identify Adon Olam. Require its actual source.
      const shortRefrain = adonOlam && word === "והוא" && /^(?:יהיה בתפארה|אחד ואין שני)(?: |$)/u.test(after);
      const psalm95 = divinePronoun === rhodesliPronoun && (
        (word === "הוא" && words[i - 1] === "כי" && /^אלו?הי?נו$/u.test(words[i + 1])) ||
        (word === "והוא" && words[i - 1] === "הים" && words[i + 1] === "עשהו")
      );
      if (shortRefrain || psalm95 || formulas.some(([left, right]) => (!left || left.test(before)) && (!right || right.test(after))) ||
          matchesVersePronoun(words, i)) {
        tokens[i].capitalize = divinePronoun;
      }
      if (isAtah && words[i + 1] === "הוא") {
        const predicate = words.slice(i + 2, i + 8).join(" ");
        if (/^(?:האלו?הים לבדך|בעל (?:הרחמים|הישועות)|מלך מלכי המלכים|ראשון ואתה הוא אחרון|אחרון ומבלעדיך|משנברא העולם|עד שלא נברא העולם)(?: |$)/u.test(predicate) ||
            (/(?:ו?מגן) ישענו$/u.test(before) && /^לדו?ר ודו?ר(?: |$)/u.test(predicate))) {
          tokens[i].capitalize = divinePronoun;
          tokens[i + 1].capitalize = divinePronoun;
        }
      }
    }
  }

  function markPronounsInPhrases(tokens, sourceRef, divinePronoun) {
    const adonOlam = /(?:^|, )Adon Olam(?:$| [0-9])/iu.test(sourceRef);
    const words = [];
    const hebrew = [];
    // Siddurim often put a period or colon at a cadence inside a quoted
    // verse or refrain. Its identifying words still match across that pause.
    for (const token of tokens) {
      if (token.type === "hebrew") {
        words.push(stripMarks(token.value));
        hebrew.push(token);
      } else if (token.type !== "maqaf" && token.type !== "psik" &&
          !(token.type === "other" && /^[\s,.:()[\]“”"׳״]+$/u.test(token.value) && !/\n\s*\n/u.test(token.value))) {
        markPronounRun(words, hebrew, adonOlam, divinePronoun);
        words.length = 0;
        hebrew.length = 0;
      }
    }
    markPronounRun(words, hebrew, adonOlam, divinePronoun);
  }

  function applyTurkishShevas(clusters, word, ruleset) {
    // In Turkish Tehillim a meteg on initial shuruk does not insert an e.
    // Likewise an undoubled mem or yod can close ha- or la- (Ps 94, 104).
    if (clusters[1] && hasMark(clusters[1], MARKS.SHEVA) && !hasMark(clusters[1], MARKS.DAGESH) &&
        (hasShuruk(clusters[0]) || /^[הל]ַ[מי]ְ/u.test(word))) {
      clusters[1].sheva = "silent";
    }
    if (/תְנִי$/u.test(word) && clusters.length > 3) clusters.at(-3).sheva = "silent";
    clusters.forEach((cluster, i) => {
      if (!i || cluster.wordFinal || !hasMark(cluster, MARKS.SHEVA)) return;
      const previous = clusters[i - 1];
      if ((hasMark(previous, MARKS.QAMATS_QATAN) && previous.vowelName === "kamatzGadol") ||
          (previous.base === "י" && !getVowelMark(previous) && clusters[i - 2]?.vowelName === "tzere")) {
        cluster.sheva = "vocal";
      }
    });
    for (const i of ruleset.exceptions.vocalShevaByWord[word] || []) clusters[i].sheva = "vocal";
  }

  // These names also occur as verbs or common nouns. Require a name-bearing
  // phrase, so e.g. the ewe in Isaiah 53:7 does not become Rachel.
  function markMishkanNamesInContext(tokens) {
    for (const [i, token] of tokens.entries()) {
      if (token.type !== "hebrew" || token.capitalize) continue;
      const name = stripMarks(token.value);
      if (!["שרה", "רחל", "יצחק", "יוסף"].includes(name)) continue;
      const before = prayerNeighbor(tokens, i, -1);
      const after = prayerNeighbor(tokens, i, 1);
      if ((name === "שרה" && before === "חיי") ||
          (/^(?:ו?אלו?הי|ו?בני|ו?בן)$/u.test(before)) ||
          (["שרה", "רחל"].includes(name) ? after === "אמנו" : after === "אבינו")) {
        token.capitalize = /^[a-z]/u;
      }
    }
  }

  // Check both the consonants and the rendered stem. The same letters can
  // also give m'tzarim, tziyun or dod. Capitalize inside an attached prefix.
  const mishkanNameLetters = /^[ובלכמשד]*(?:ישראל|מצרים|ציון|ירושלי?ם|יהודה|יעקב|דוי?ד|אברהם|אהרו?ן|פינחס|פנחס|בנימי?ן|רבקה|יהושו?ע)$/u;
  const mishkanNameEnding = /(?:yisra-?ei?l|mitzrayim|tziyy?on|y'rushalayim|y'hudah|yaakov|david|avraham|aharon|[pf]in(?:ch|kh|ḥ?)as|[bv]inyamin|rivkah|y'hoshua)$/u;

  function capitalizeMishkanName(value) {
    const stem = mishkanNameEnding.exec(value.replace(/[\u0300\u0301]/gu, ""));
    if (!stem) return value;
    let start = value.length;
    for (let n = stem[0].length; n > 0; start--) {
      if (!/[\u0300\u0301]/u.test(value[start - 1])) n--;
    }
    return value.slice(0, start) + value[start].toUpperCase() + value.slice(start + 1);
  }

  // CCAR Press Style Guide, "Transliteration" and the accompanying word list.
  // Edit only the printed word, after stress assignment. Check both the Hebrew
  // spelling and the rendered vowels (e.g. Shabbat vs. shavat, Shavuot vs. sh'vuot).
  function mishkanDisplay(value, word) {
    const letters = stripMarks(word);
    // Join adjacent printed vowels inside a word, after stress is known.
    // The i of ei/ai/oi is a glide, so samei-ach and shomei-a keep a break.
    // Maqaf is assembled later, outside this function.
    value = value.replace(/(a[\u0300\u0301]?)-(?=[ao])/gu, "$1")
      .replace(/((?<![aeo][\u0300\u0301]?)i|u)([\u0300\u0301]?)-(?=a)/gu, "$1$2");

    // CCAR parashah names. These boundaries are editorial, not changes
    // to the sh'va reading. Preserve vowel choices, accents and doubling.
    if (letters === "מסעי") return value.replace(/s-(?=e)/u, "s'");
    if (letters === "ואתחנן") return value.replace(/-(e[\u0300\u0301]?t)(?!')/u, "-$1'");
    if (letters === "ויקהל") return value.replace(/k(?=he)/u, "k'");
    if (letters === "ויחי") return value.replace(/^(va[\u0300\u0301]?)y'/u, "$1-y'");
    if (/^[ובלכמשד]*פינחס$/u.test(letters)) value = value.replace(/n'/u, "n");
    if (mishkanNameLetters.test(letters)) return capitalizeMishkanName(value);

    if (/^[ובלכמש]*מו?שה$/u.test(letters)) {
      return value.replace(/mo([\u0300\u0301]?)she([\u0300\u0301]?)h$/u, "Mo$1she$2");
    }
    if (/^[ובלכמשה]*שבת(?:ות|ון)?$/u.test(letters) && !/מְש/u.test(stripTropeAndMeteg(word))) {
      return value.replace(/sha([\u0300\u0301]?)bb?(?=a)/u, "Sha$1bb");
    }
    if (/^[ובלכמשה]*שבו?עו?ת$/u.test(letters)) return value.replace(/(sha[\u0300\u0301]?vu[\u0300\u0301]?)-o/u, "$1o");

    // Conventional double letters remain even when general doubling is off.
    // Require the single consonant to be followed by the expected vowel so
    // enabling the dagesh option never doubles the same letter twice.
    if (/^[ובלכמשה]*סו?כ(?:ה|ו?ת)$/u.test(letters)) return value.replace(/(su[\u0300\u0301]?)k(?=[ao])/u, "$1kk");
    if (/^[ובלכמשה]*תי?קו?ן$/u.test(letters)) return value.replace(/(ti[\u0300\u0301]?)k(?=u)/u, "$1kk");
    if (/^[ובלכמשה]*קד[וי]ש$/u.test(letters)) return value.replace(/(k[ai][\u0300\u0301]?)d(?=[iu])/u, "$1dd");
    if (/^[ובלכמשה]*כי?פו?ר$/u.test(letters)) return value.replace(/(ki[\u0300\u0301]?)p(?=u)/u, "$1pp");
    if (/^[ובלכמשה]*טלית(?:ות)?$/u.test(letters)) return value.replace(/(ta[\u0300\u0301]?)l(?=i)/u, "$1ll");
    if (/^[ובלכמשה]*סי?דו?ר(?:ים)?$/u.test(letters)) return value.replace(/(si[\u0300\u0301]?)d(?=u)/u, "$1dd");
    if (/^[ובלכמשה]*הגד(?:ה|ות)$/u.test(letters)) return value.replace(/(ha[\u0300\u0301]?)g(?=a)/u, "$1gg");
    if (/^[ובלכמשה]*תפי?לין$/u.test(letters)) return value.replace(/(fi[\u0300\u0301]?)l(?=i)/u, "$1ll");
    // Exclude מִגִּלֹה, "from Giloh" (II Samuel 15:12).
    if (/^[ובלכמשה]*מגי?ל(?:ה|ו?ת)$/u.test(letters)) return value.replace(/(gi[\u0300\u0301]?)l(?=a|o[\u0300\u0301]?t$)/u, "$1ll");
    if (/^[ובלכמשה]*צדי?ק(?:י?ם)?$/u.test(letters)) return value.replace(/(tza[\u0300\u0301]?)d(?=i)/u, "$1dd");
    if (/^[ובלכמשה]*קבל[הת]$/u.test(letters)) return value.replace(/(ka[\u0300\u0301]?)b(?=a)/u, "$1bb");
    if (/^[ובלכמשה]*כי?פ(?:ה|ות)$/u.test(letters)) return value.replace(/(ki[\u0300\u0301]?)p(?=[ao])/u, "$1pp");
    if (/^[ובלכמשה]*חו?פ(?:ה|ות)$/u.test(letters)) return value.replace(/(u[\u0300\u0301]?)p(?=[ao])/u, "$1pp");
    // Exclude חָלָה (fell ill) and the infinitive לְחַלּוֹת (to entreat).
    if (/^[ובלכמשה]*חל(?:ה|ות)$/u.test(letters) && /ל\p{M}*ּ/u.test(word) &&
        !(letters.endsWith("חלות") && /לְח/u.test(stripTropeAndMeteg(word)))) {
      return value.replace(/(a[\u0300\u0301]?)l(?=[ao])/u, "$1ll");
    }
    return value;
  }

  const turkishNames = /^([bklmv]e?|[bkl]a)?(david|asaf|yisrael|yaakov|yeruşalayim|tsiyon|moşe|mitsrayim|korah|avraam|yitshak|yosef|tsevaot|yeuda)$/u;

  // Keep phonetic boundaries through stress assignment. In print, ai
  // becomes ay but a·i remains two vowels (Adonay, reşaim).
  function turkishDisplay(value, word, spelling) {
    const output = value
      .replace(/sh(?!\u0323)|tz|kh|h\u0323/gu, sound => ({
        sh: "ş", tz: "ts", kh: spelling.khaf, "ḥ": spelling.chet
      })[sound])
      .replace(/([Aa][\u0300\u0301]*)i/gu, "$1y")
      .replace(/[·-]/gu, "");
    const letters = stripMarks(word);
    if (/^(?:[ובלכמש]*)(?:יהוה|יי|אדוני|אדני)$/u.test(letters)) {
      return output.replace(/^([lbkv])(?=a[\u0300\u0301]*don)/iu, prefix => prefix.toLowerCase() + "’")
        .replace(/a(?=[\u0300\u0301]*dona[\u0300\u0301]*y$)/u, "A");
    }
    if (/^[לבו]אלו?ה/u.test(letters)) return output.replace(/^([lbv])e(?=[\u0300\u0301]*lo)/u, "$1’E");
    if (letters === "הללויה") return output.replace(/^a/u, "A").replace(/ya([\u0300\u0301]*)$/u, "Ya$1");
    if (letters === "הללוהו") return output.replace(/u([\u0300\u0301]*)$/u, "U$1");
    if (letters === "סלה") return output.replace(/^s/u, "S");
    const match = turkishNames.exec(output.replace(/[\u0300\u0301]/gu, ""));
    if (match) {
      const [, prefix = "", name] = match;
      const start = prefix.length + (/^[a-z][ae][\u0300\u0301]/u.test(output) && prefix.length === 2 ? 1 : 0);
      const initial = name.startsWith("ts") ? "TS" : name[0].toUpperCase();
      return output.slice(0, start) + initial + output.slice(start + initial.length);
    }
    return output;
  }

  function capitalizeSentenceStarts(text, segments, turkish = false, syrian = false) {
    let offset = 0;
    let segment = 0;
    let shouldCapitalize = true;
    let output = "";

    for (const char of text) {
      if (/[a-zō]/i.test(char) || (turkish && char === "ş") || (syrian && /[ṭṣ]/u.test(char))) {
        while (segment < segments.length && segments[segment].targetEnd <= offset) segment++;
        const generated = segment < segments.length && segments[segment].targetStart <= offset;
        const initialTs = shouldCapitalize && generated && turkish && text.startsWith("ts", offset);
        output += shouldCapitalize && generated ? (turkish && char === "i" ? "İ" : char.toUpperCase()) : char;
        shouldCapitalize = initialTs;
      } else {
        output += char;
        if (/[.!?:\n]/u.test(char)) {
          shouldCapitalize = true;
        } else if (!/\s/.test(char) && !(syrian && char === "ʿ")) {
          shouldCapitalize = false;
        }
      }
      offset += char.length;
    }

    return output;
  }

  function accentFirstVowel(value, mark = "\u0301") {
    return String(value).replace(/[aeiou]/i, vowel => vowel + mark);
  }

  function stressMarkedVowelGroup(value, override) {
    const text = String(value);
    const matches = Array.from(text.matchAll(/[eao][\u0300\u0301]?i|[aeiou]/gi));
    if (!matches.length || !override?.vowelFromEnd) {
      return text;
    }

    const target = matches[matches.length - override.vowelFromEnd];
    if (!target) {
      return text;
    }

    const start = target.index;
    return `${text.slice(0, start)}${accentFirstVowel(text.slice(start))}`;
  }

  // A spelling exception can contract or expand the Hebrew vowels. Transfer
  // secondary stress only when their positions correspond to the reading.
  function addSecondaryToSpelling(spelling, secondaryVowels) {
    if (!secondaryVowels.includes(true)) return spelling;
    const vowels = /[eao][\u0300\u0301]?i|[aeiou]/giu;
    if (Array.from(spelling.matchAll(vowels)).length !== secondaryVowels.length) return spelling;
    let index = 0;
    return spelling.replace(vowels, vowel => secondaryVowels[index++] ? accentFirstVowel(vowel, "\u0300") : vowel);
  }

  function stressMarksFromChunks(chunks) {
    let output = "";
    let markedStressKind = "";

    for (const chunk of chunks) {
      if (!chunk.stressKind) {
        markedStressKind = "";
        output += chunk.value;
      } else if (markedStressKind !== chunk.stressKind && /[aeiou]/i.test(chunk.value)) {
        output += accentFirstVowel(chunk.value);
        markedStressKind = chunk.stressKind;
      } else {
        output += chunk.value;
      }
    }

    return output;
  }

  function estimatedStressMarks(value) {
    const text = String(value);
    const matches = Array.from(text.matchAll(/[aeiou]+/gi));
    if (!matches.length) {
      return text;
    }

    const last = matches[matches.length - 1];
    const previous = matches[matches.length - 2];
    const start = previous ? previous.index + previous[0].length : last.index;
    return `${text.slice(0, start)}${accentFirstVowel(text.slice(start))}`;
  }

  function stressOverrideForWord(word, ruleset) {
    const normalized = normalize(word);
    const cleaned = stripTropeAndMeteg(word);
    const noMarks = stripMarks(word);
    const override = (
      ruleset.exceptions.stressOverrides?.[normalized] ||
      ruleset.exceptions.stressOverrides?.[cleaned] ||
      ruleset.exceptions.stressOverrides?.[noMarks] ||
      null
    );
    if (!override?.unaccentedOnly) return override;
    const stressSource = ruleset.exceptions.editorialShevas?.[cleaned]
      ? normalized.replace("ְ֒", "ְ") : normalized;
    return /[\u0591-\u05ae\u05bd]/u.test(stressSource) ? null : override;
  }

  function useRuleStressForExactWord(word, ruleset) {
    const normalized = normalize(word);
    const cleaned = stripTropeAndMeteg(word);
    const noMarks = stripMarks(word);
    return Boolean(
      ruleset.exceptions.stressRuleWords?.[normalized] ||
        ruleset.exceptions.stressRuleWords?.[cleaned] ||
        ruleset.exceptions.stressRuleWords?.[noMarks]
    );
  }

  function applyStressOverrideToClusters(clusters, override) {
    if (!override || !Number.isInteger(override.clusterIndex) || !clusters[override.clusterIndex]) {
      return false;
    }

    clusters.forEach((cluster, index) => {
      cluster.primaryStress = index === override.clusterIndex;
      cluster.secondaryStress = false;
    });
    return true;
  }

  function shouldShowStressMarksForClusters(clusters, override) {
    if (override) {
      return true;
    }

    const nuclei = getSyllableNuclei(clusters);
    if (nuclei.length && isFurtivePatach(clusters, clusters.length - 1)) {
      return clusters.some((cluster) => cluster.primaryStress);
    }
    if (nuclei.length <= 1) {
      return false;
    }

    const hasDisplayedSecondary = clusters.some((cluster) =>
      cluster.secondaryStress && (hasDisplayTropeMarker(cluster) || cluster.displaySecondaryStress)
    );
    if (hasDisplayedSecondary) {
      return true;
    }

    const primaryIndex = clusters.findIndex((cluster) => cluster.primaryStress);
    if (primaryIndex < 0) {
      return false;
    }

    const primarySyllable = syllableIndexForCluster(nuclei, primaryIndex, clusters);
    return primarySyllable >= 0 && primarySyllable < nuclei.length - 1;
  }

  function usesStressMarks(format) {
    return format === "stressMarks" || format === "stressMarksAll" || format === "primaryStress" || format === "phonemeStress";
  }

  const finalPrayerStress = new Set([
    "אָמֵן", "יַעֲמֹד", "יַעֲמוֹד", "חַבַּד", "חֲזַל", "חֲזָל", "תַּנַךְ", "רַמְבַּן"
  ].map(normalize));

  function ashkenaziAccent(chunks, clusters, register, nonfinal, word, override, ruleset) {
    if (nonfinal) return;
    const vowels = chunks.filter(chunk => chunk.nucleus);
    if (!vowels.length) return;
    const last = vowels.at(-1);
    let primary = last;
    const spelling = stripTropeAndMeteg(word);
    const adonoy = /ד(?:ֹ|וֹ)נָי$/u.test(spelling);
    if (register === "prayer") {
      const fixedFinal = adonoy || /ל(?:[ֹֺ]|וֹ)הִים$/u.test(spelling) || finalPrayerStress.has(spelling);
      const possessiveHe = /ָ[ּׁׂ]*הּ$/u.test(spelling);
      const penult = vowels.at(-2);
      if (penult && !fixedFinal && !possessiveHe && !isFurtivePatach(clusters, clusters.length - 1)) {
        const c = clusters[penult.index];
        const prefix = initialPrefixValue(clusters, penult.index);
        const prefixed = prefix || (!penult.index && c.base === "ו" && !c.lexicalInitial);
        const reduced = c.sheva === "vocal" || (penult.index > 0 && c.vowelName?.startsWith("chataf"));
        if (!prefixed && !reduced) primary = penult;
        // Katz records kódshəkho; the intervening reduced vowel cannot carry the accent.
        if (/קָדְשְׁךָ$/u.test(spelling)) primary = vowels.at(-3) || last;
      }
      if (ruleset.prayerStressLetter) {
        // Match optional consonant doubling while retaining the dot of shuruk.
        const key = spelling.replace(/^וְ/u, "").replace(/([\u05b0-\u05bb])ּ/gu, "$1");
        const letter = ruleset.prayerStressLetter[key];
        if (letter) primary = vowels.findLast(v => clusters[v.index].base === letter) || primary;
      }
    } else {
      primary = vowels.find(v => v.stressKind === "primary" && clusters[v.index].sheva !== "vocal") ||
        vowels.find(v => v.stressKind === "primary") || last;
      if (override?.vowelFromEnd && !/[\u0591-\u05ae\u05bd]/u.test(word)) {
        primary = vowels.at(-override.vowelFromEnd) || primary;
      }
      if (adonoy) primary = last;
    }
    primary.primary = true;
  }

  function transliterateClusters(clusters, ruleset, format = "text", register, nonfinal, word, override) {
    let output = "";
    const chunks = [];
    const options = outputOptions(ruleset);
    const forIPA = format === "phonemeStress";
    const seifDisplay = Boolean(register) && !forIPA;
    const spellVowel = value => seifDisplay ? ruleset.vowelSpellings[value] || value : value;
    const marked = usesStressMarks(format);
    let activeIndex = 0;
    const add = (value, stressKind = "", consonant = false, nucleus = false) => {
      output += value;
      if (register) {
        if (marked && value) chunks.push({ value, index: activeIndex, nucleus, consonant, stressKind });
        return;
      }
      if (marked && value) {
        // The IPA tokenizer reads each Hebrew consonant atomically: e.g. shin is
        // |sh, but a sin followed by he is |s|h. This is never a syllable break.
        chunks.push({
          value: forIPA && consonant ? "|" + value :
            forIPA && stressKind === "secondary" ? accentFirstVowel(value, "\u0300") : value,
          stressKind: (format === "primaryStress" || forIPA) && stressKind === "secondary" ? "" : stressKind
        });
      }
    };

    clusters.forEach((cluster, index) => {
      activeIndex = index;
      if (shouldSkipMater(clusters, index)) {
        return;
      }

      if (index > 0 && isFinalYodVav(clusters, index - 1)) {
        return;
      }

      const clusterOutputStress = outputStressForCluster(clusters, index, forIPA || Boolean(register));
      const vowelStress = forIPA && cluster.audioSecondaryStress ? "secondary" : cluster.primaryStress;
      if (isFinalYodVav(clusters, index)) {
        // Final יו after hiriq is long i plus consonantal v (זִיו, פִּיו,
        // אָחִיו, אָבִיו). After qamatz it is the -av ending (עָלָיו).
        add(
          clusters[index - 1]?.vowelName === "hiriq"
            ? "v"
            : (register || output.endsWith("a") ? "v" : "av"),
          vowelStress
        );
        return;
      }

      // A vowelless alef after a full vowel is quiescent (rosh, zot,
      // vayomer), unless it carries the following shuruk or holam malei.
      const previous = clusters[index - 1];
      const quiescentAlef = format === "phonemeStress" && cluster.base === "א" &&
        !getVowelMark(cluster) && !hasMark(cluster, MARKS.SHEVA) && !hasMark(cluster, MARKS.DAGESH) &&
        previous && isSyllableNucleus(previous) && !hasShuruk(clusters[index + 1]) &&
        !isHolamMalei(clusters, index + 1);
      const silentHe = (register || ruleset.id === "syrian") && cluster.base === "ה" && cluster.wordFinal && !getVowelMark(cluster) &&
        (!hasMark(cluster, MARKS.DAGESH) || (ruleset.southernVowels && previous?.vowelName === "kamatzGadol"));
      let consonant = quiescentAlef || silentHe ? "" : consonantWithDageshDoubling(clusters, index, ruleset, options);
      if (seifDisplay && cluster.base === "י" && cluster.sheva === "silent" && previous?.vowelName === "patach") {
        consonant = "i";
      }

      if (
        cluster.base === "ו" &&
        hasMark(cluster, MARKS.HOLAM) &&
        clusters[index - 1]?.base === "י" &&
        !clusters[index - 1]?.vowelName
      ) {
        add(spellVowel(ruleset.vowels.holam), register ? clusterOutputStress : vowelStress, false, true);
        return;
      }

      if (isFurtivePatach(clusters, index)) {
        // CCAR samei-ach and shomei-a, but ruach, Noach and mashiach.
        const afterTzere = previous.vowelName === "tzere" ||
          (previous.base === "י" && shouldSkipMater(clusters, index - 1) && clusters[index - 2]?.vowelName === "tzere");
        if (seifDisplay || (!forIPA && ruleset.id === "mishkanTefilah" && afterTzere)) add(options.vowelSeparator);
        add(ruleset.vowels.patach);
        if (cluster.base === "ה" && hasMark(cluster, MARKS.DAGESH)) {
          add(options.mappiqHeh, clusterOutputStress, true);
        } else {
          add(consonant, clusterOutputStress, true);
        }
        return;
      }

      if (hasShuruk(cluster)) {
        if (isConsonantalDottedVav(clusters, index)) {
          add(consonant, clusterOutputStress, true);
          if (isHolamMalei(clusters, index + 1)) add(spellVowel(ruleset.vowels.holam), clusterOutputStress, false, true);
          return;
        }

        // A pronounced ayin starts the shuruk syllable (khir·utéh).
        if (!((ruleset.id === "syrian" || (ruleset.id === "london" && forIPA)) && previous?.base === "ע") &&
            startsShurukAfterSilentGutturalAndClosedConsonant(clusters, index, output)) {
          add(options.vowelSeparator);
        } else if (
          clusters[index - 1] &&
          consonantOutput(clusters[index - 1], ruleset) === "" &&
          OUTPUT_VOWEL_RE.test(output) &&
          options.vowelSeparator
        ) {
          add(options.vowelSeparator);
        }
        add(index === 0 && !clusters[1]?.closesUvnei ? options.conjunctiveShuruk : ruleset.vowels.shuruk,
          register ? clusterOutputStress : forIPA ? vowelStress : displayedStressKind(cluster), false, true);
        return;
      }

      let vowelOut = adjustedVowelOut(clusters, index, ruleset);
      if (register) {
        if (vowelOut === "o" && !cluster.vowelName) vowelOut = ruleset.vowels.holam; // mater or shared shin dot
        vowelOut = spellVowel(vowelOut);
      }
      const styledVowelOut = (
        cluster.base === "י" &&
        cluster.vowelName === "tzere" &&
        options.tzereOnConsonantalYod !== null
      )
        ? options.tzereOnConsonantalYod
        : vowelOut;

      if (
        options.vowelSeparator &&
        (
          startsNewVowelAfterSilentGuttural(output, consonant, styledVowelOut) ||
          (seifDisplay && !consonant && "אע".includes(cluster.base) &&
            Object.values(ruleset.vowelSpellings).some(ending => ending.endsWith("y") && output.endsWith(ending)) &&
            INPUT_VOWEL_RE.test(styledVowelOut)) ||
          startsVowelSyllableAfterClosedConsonant(clusters, index, output, consonant, styledVowelOut)
        )
      ) {
        add(options.vowelSeparator);
      }

      if (
        options.consonantSeparator &&
        (
          startsConsonantSyllableAfterClosedConsonant(clusters, index, consonant)
        )
      ) {
        add(clusters[index - 1].closesUvnei ? "-" : options.consonantSeparator);
      }

      if (
        options.vowelSeparator &&
        ruleset.id !== "syrian" &&
        startsConsonantAfterSilentAlef(clusters, index, output, consonant)
      ) {
        add(options.vowelSeparator);
      }

      const previousConsonant = clusters[index - 1]
        ? consonantOutput(clusters[index - 1], ruleset)
        : "";
      if (
        clusters[index - 1]?.sheva === "silent" &&
        options.clarityConsonantPairs.includes(`${previousConsonant}|${consonant}`)
      ) {
        add(options.vowelSeparator);
      }

      // Seif separates an onset y from the preceding vowel (cha-yim),
      // and keeps distinct consonants legible in sis-halol and vatis-chak.
      if (seifDisplay && (
        (cluster.base === "י" && !cluster.sheva && styledVowelOut && /[ao]$/u.test(output)) ||
        (previous?.base === "י" && previous.sheva === "silent" && output.endsWith("ai") &&
          (consonant === "h" || previous.silentArticleYod)) ||
        (previous?.sheva === "silent" && previousConsonant === "s" && /^(?:h|ch)/u.test(consonant))
      )) {
        add(options.vowelSeparator);
      }

      add(consonant, clusterOutputStress, true);

      if (cluster.base === "ה" && index === clusters.length - 1 && hasMark(cluster, MARKS.DAGESH)) {
        add(options.mappiqHeh.slice(1), clusterOutputStress);
      }

      add(styledVowelOut, clusterOutputStress, false, true);

      const prefixValue = initialPrefixValue(clusters, index, consonant, vowelOut);
      const dashedPrefix = options.dashedInitialPrefixes.includes(prefixValue);
      const renderedPrefixSheva = dashedPrefix && cluster.sheva === "vocal";
      if (renderedPrefixSheva) {
        add(ruleset.vowels.segol);
      }
      if (dashedPrefix) {
        add("-");
      } else if (seifDisplay && cluster.base === "ה" && clusters.length - index === 3 &&
          clusterLookupKey(clusters, index) === "הַזֶּה".normalize("NFD")) {
        add(options.vowelSeparator);
      }

      if (cluster.sheva === "vocal" && !renderedPrefixSheva) {
        let vowel = ruleset.vowels.vocalSheva;
        if (ruleset.id === "amsterdam") {
          const next = clusters[index + 1];
          if (hasMeteg(cluster)) vowel = "a";
          else if (index === 0 && next?.base === "י" && !hasMark(next, MARKS.HIRIQ)) vowel = "i";
        }
        // A sounded Syrian sh'va anticipates the next guttural's vowel.
        // Resolve holam malei and shuruk as well as points on the letter.
        const next = clusters[index + 1];
        const syrianGuttural = ruleset.id === "syrian" && next && "אהחע".includes(next.base);
        if (syrianGuttural) {
          const following = adjustedVowelOut(clusters, index + 1, ruleset) ||
            (hasShuruk(clusters[index + 2]) ? "u" : "");
          if (following) vowel = following[0];
        }
        const pronounceE = (register && forIPA) || (!register && cluster.hayetahYod && vowel === "'");
        add(pronounceE ? "e" : vowel, clusterOutputStress, false, true);
        if (syrianGuttural && next.base === "ע" && !forIPA) add("-");
      }
    });

    if (register && marked) {
      ashkenaziAccent(chunks, clusters, register, nonfinal, word, override, ruleset);
      return chunks.map(chunk => {
        if (forIPA && chunk.consonant) return "|" + chunk.value;
        const secondary = register === "biblical" && chunk.nucleus && chunk.stressKind === "secondary";
        if (chunk.primary || (secondary && format !== "primaryStress")) {
          return chunk.value.replace(/[aeiouō]/iu, vowel => vowel + (chunk.primary ? "\u0301" : "\u0300"));
        }
        return chunk.value;
      }).join("");
    }
    return marked ? stressMarksFromChunks(chunks) : output;
  }

  class Transliterator {
    constructor(ruleset, register = "") {
      this.ruleset = ruleset;
      this.register = register;
    }

    forPassage(text, sourceRef = "", categories = []) {
      if (this.ruleset.family !== "Ashkenazi" || this.register) return this;
      const catalog = window.HebrewTransliteratorSefariaCatalog;
      const book = sourceRef.replace(/\s+\d.*$/u, "").trim();
      // Siddur editions also use the segol cantillation character as an editorial
      // sh'va marker. By itself it cannot identify a pasted text as biblical.
      const biblical = categories.length ? categories.some(category => /^tanakh$/iu.test(category)) :
        Boolean(catalog?.chapterCount(book)) || (!sourceRef && /[\u0591\u0593-\u05ae׃]/u.test(text));
      return new Transliterator(this.ruleset, biblical ? "biblical" : "prayer");
    }

    transliterate(text) {
      return this.transliterateWithAlignment(text).text;
    }

    transliterateWithStressMarks(text) {
      return this.transliterateWithAlignment(text, "stressMarks").text;
    }

    transliterateWithAllStressMarks(text, { primaryOnly = false, forIPA = false } = {}) {
      const format = forIPA ? "phonemeStress" : primaryOnly ? "primaryStress" : "stressMarksAll";
      return this.forPassage(text).transliterateTokens(splitInput(text, null, this.ruleset), format);
    }

    expandDivineNameAbbreviations(text) {
      return String(text || "").replace(abbreviatedName, (_name, prefix) => fullName(prefix));
    }

    nameReadingsForSpeech(text) {
      return splitInput(text, null, this.ruleset).map(token => token.spokenReading || token.value).join("");
    }

    pronunciationHebrew(text, options = {}) {
      const tzere = options.tzere === "ei" ? "ei" : "e";
      const speechInput = String(text || "")
        .replace(/[ \t]*\{\s*[פס]\s*\}[ \t]*/gu, " ")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
      return splitInput(speechInput).map((token) => {
        if (token.type === "maqaf") {
          return " ";
        }
        if (token.type === "psik") {
          return "";
        }
        if (token.type === "sofPasuq") {
          return ":";
        }
        if (token.type !== "hebrew" || !hasHebrew(token.value)) {
          return token.value;
        }
        return token.spokenReading || this.pronunciationHebrewWord(token.value, tzere);
      }).join("");
    }

    pronunciationHebrewWord(word, tzere = "e") {
      const speechCleaned = word
        .normalize("NFD")
        .replace(/[\u05af\u05c4\u05c5]/g, "")
        .normalize("NFC");
      const noMarks = stripMarks(word);
      if (noMarks === "יהוה" || noMarks === "יי") {
        return "אֲדֹנָי";
      }

      const clusters = parseClusters(word);
      if (!hasWordVocalization(clusters)) {
        return speechCleaned;
      }

      word = repairMissingHolamMalei(clusters, word);
      markLexicalInitials(clusters, this.ruleset);
      assignStress(clusters, this.ruleset);
      applyMissingMetegKamatzSheva(clusters, word, this.ruleset);
      applyForcedKamatzGadol(clusters, word, this.ruleset);
      applyForcedKamatzKatan(clusters, word, this.ruleset);
      classifyShevas(clusters, this.ruleset);
      applyForcedSilentShevas(clusters, word, this.ruleset);
      classifyVowels(clusters, this.ruleset);
      classifyShevas(clusters, this.ruleset);
      if (this.ruleset.exceptions.silentInitialPrefixSheva?.[stripTropeAndMeteg(word)]) {
        forceSilentInitialPrefixSheva(clusters);
      }
      applyForcedSilentShevas(clusters, word, this.ruleset);

      const kolKafIndex = (() => {
        if (clusters.length < 2) {
          return -1;
        }
        const kafIndex = clusters.length - 2;
        const kaf = clusters[kafIndex];
        const lamed = clusters[kafIndex + 1];
        const validPrefixLetters = new Set(["ו", "ה", "ב", "כ", "ל", "מ", "ש", "ד"]);
        const validPrefixes = clusters
          .slice(0, kafIndex)
          .every((prefix) => validPrefixLetters.has(prefix.base));
        return (
          kaf.base === "כ" &&
          lamed.base === "ל" &&
          [MARKS.QAMATS, MARKS.QAMATS_QATAN].some((mark) => hasMark(kaf, mark)) &&
          validPrefixes
        ) ? kafIndex : -1;
      })();

      return clusters.map((cluster, index) => {
        let marks = cluster.marks.filter((mark) => {
          const code = mark.codePointAt(0);
          return code !== 0x05af && code !== 0x05c4 && code !== 0x05c5;
        });
        let suffix = "";
        const consonantalVav = (
          cluster.base === "ו" &&
          !hasShuruk(cluster) &&
          !shouldSkipMater(clusters, index)
        );
        const isFinalPatachChet = Boolean(
          cluster.base === "ח" &&
          index + 1 === clusters.length &&
          clusters[index - 1]?.vowelName === "patach" &&
          !getVowelMark(cluster) &&
          !hasMark(cluster, MARKS.SHEVA)
        );
        const speechBase = consonantalVav ? "ב" : (isFinalPatachChet ? "ך" : cluster.base);
        const isHolamMaterVav = Boolean(
          cluster.base === "ו" &&
          hasMark(cluster, MARKS.HOLAM) &&
          shouldSkipMater(clusters, index)
        );
        const nextIsHolamMaterVav = Boolean(
          clusters[index + 1]?.base === "ו" &&
          hasMark(clusters[index + 1], MARKS.HOLAM) &&
          shouldSkipMater(clusters, index + 1)
        );
        const isSilentFinalKamatzHe = Boolean(
          cluster.base === "ה" &&
          index + 1 === clusters.length &&
          clusters[index - 1]?.vowelName === "kamatzGadol" &&
          cluster.marks.every((mark) => {
            const code = mark.codePointAt(0);
            return code === 0x05af || code === 0x05c4 || code === 0x05c5;
          })
        );
        const isSilentFinalAlef = Boolean(
          cluster.base === "א" &&
          index + 1 === clusters.length &&
          !getVowelMark(cluster) &&
          !hasMark(cluster, MARKS.SHEVA) &&
          cluster.marks.every((mark) => {
            const code = mark.codePointAt(0);
            return code === 0x05af || code === 0x05c4 || code === 0x05c5;
          })
        );
        const nextIsSilentFinalAlef = Boolean(
          clusters[index + 1]?.base === "א" &&
          index + 2 === clusters.length &&
          !getVowelMark(clusters[index + 1]) &&
          !hasMark(clusters[index + 1], MARKS.SHEVA)
        );
        const isSilentYodInAvSuffix = Boolean(
          cluster.base === "י" &&
          !getVowelMark(cluster) &&
          !hasMark(cluster, MARKS.SHEVA) &&
          clusters[index - 1]?.vowelName === "kamatzGadol" &&
          clusters[index + 1]?.base === "ו" &&
          index + 2 === clusters.length
        );
        const needsTzereCarrierBeforeAvSuffix = Boolean(
          cluster.vowelName === "tzere" &&
          clusters[index + 1]?.base === "א" &&
          clusters[index + 1]?.vowelName === "kamatzGadol" &&
          clusters[index + 2]?.base === "י" &&
          clusters[index + 3]?.base === "ו" &&
          index + 4 === clusters.length
        );
        if (isSilentYodInAvSuffix) {
          return "";
        }
        if (isHolamMaterVav) {
          return "";
        }
        if (isSilentFinalKamatzHe) {
          return "";
        }
        if (isSilentFinalAlef) {
          return "";
        }
        if (consonantalVav) {
          marks = marks.filter((mark) => mark !== MARKS.DAGESH);
        }
        if (["ג", "ת", "ק"].includes(speechBase)) {
          marks = marks.filter((mark) => mark !== MARKS.DAGESH);
        }
        if (nextIsSilentFinalAlef && cluster.sheva === "silent") {
          marks = marks.filter((mark) => mark !== MARKS.SHEVA);
        }
        if (nextIsHolamMaterVav && !marks.includes(MARKS.HOLAM)) {
          marks.push(MARKS.HOLAM);
        }

        if (cluster.vowelName === "kamatzKatan" || index === kolKafIndex) {
          marks = marks.filter((mark) => ![MARKS.QAMATS, MARKS.QAMATS_QATAN].includes(mark));
          suffix += `ו${MARKS.HOLAM}`;
        } else if (cluster.sheva === "vocal") {
          marks = marks.filter((mark) => mark !== MARKS.SHEVA);
          marks.push(MARKS.SEGOL);
        } else if (
          cluster.vowelName === "holam" &&
          (cluster.base !== "ו" || consonantalVav) &&
          !nextIsHolamMaterVav
        ) {
          marks = marks.filter((mark) => ![MARKS.HOLAM, MARKS.HOLAM_HASER].includes(mark));
          suffix += `ו${MARKS.HOLAM}`;
        }

        if (needsTzereCarrierBeforeAvSuffix) {
          suffix += tzere === "ei" ? "י" : "ה";
        } else if (cluster.vowelName === "tzere" && tzere === "ei") {
          marks = marks.filter((mark) => mark !== MARKS.TSERE);
          marks.push(MARKS.SEGOL);
          if (clusters[index + 1]?.base !== "י") {
            suffix += "י";
          }
        }

        if (cluster.base === "ש" && cluster.sheva === "silent" && clusters[index + 1]) {
          suffix += " ";
        }

        return `${speechBase}${marks.join("")}${suffix}`.normalize("NFC");
      }).join("");
    }

    transliterateWithAlignment(text, format = "text", sourceRef = "", categories = []) {
      const reader = this.forPassage(text, sourceRef, categories);
      if (reader !== this) return reader.transliterateWithAlignment(text, format, sourceRef);
      const tokens = splitInput(text, sourceRef, this.ruleset);
      const segments = [];
      let output = "";

      const appendAligned = (value, token, speechContext = {}) => {
        const targetStart = output.length;
        output += token.capitalize
          ? value.replace(token.capitalize, match => match[0].toUpperCase() + match.slice(1))
          : value;
        segments.push({
          sourceStart: token.sourceStart,
          sourceEnd: token.sourceEnd,
          ...(token.selectAsWord ? { selectAsWord: true } : {}),
          ...(token.spokenReading ? { spokenReading: token.spokenReading } : {}),
          ...speechContext,
          targetStart,
          targetEnd: output.length
        });
      };

      for (let index = 0; index < tokens.length; index += 1) {
        if (this.startsMaqafGroup(tokens, index)) {
          const group = this.collectMaqafGroup(tokens, index);
          const rendered = this.transliterateMaqafParts(group.words, format, group.verseEnd, group.members);
          rendered.parts.forEach((part, partIndex) => {
            if (partIndex > 0) {
              output += printedMaqaf(group.separators[partIndex - 1], rendered.separator);
            }
            const sourceToken = tokens[index + (partIndex * 2)];
            const clusters = rendered.clusterGroups[partIndex];
            let speechContext;
            if (partIndex < group.words.length - 1 && clusters.some(c =>
              c.vowelName === "kamatzKatan" && hasMark(c, MARKS.QAMATS))) {
              // A user may select only the unstressed member. Carry its vowel
              // into the selection even when the rest of the maqaf group is absent.
              const letters = sourceToken.value.match(/[א-ת]\p{M}*/gu);
              if (letters?.length === clusters.length) {
                const maqafReading = letters.map((letter, i) => clusters[i].vowelName === "kamatzKatan"
                  ? letter.replace(MARKS.QAMATS, MARKS.QAMATS_QATAN) : letter).join("");
                speechContext = { maqafReading, maqafGroupEnd: tokens[group.endIndex].sourceEnd };
              }
            }
            appendAligned(part, sourceToken, speechContext);
          });
          index = group.endIndex;
        } else {
          const token = tokens[index];
          const rendered = this.transliterateToken(token, format);
          if (token.type === "quoted" || (token.type === "hebrew" && hasHebrew(token.value))) {
            appendAligned(rendered, token);
          } else if (token.type === "psik" && this.ruleset.turkishSpelling && output.endsWith(" ") &&
                     tokens[index + 1]?.value.startsWith(" ")) {
            output = output.slice(0, -1);
          } else {
            output += rendered;
          }
        }
      }

      return {
        text: capitalizeSentenceStarts(output, segments, Boolean(this.ruleset.turkishSpelling), this.ruleset.id === "syrian"),
        segments
      };
    }

    unvocalizedWords(text) {
      const tokens = splitInput(String(text || "").replace(/\{\s*[פס]\s*\}/gu, ""), null, this.ruleset);
      const words = [];

      for (let index = 0; index < tokens.length; index += 1) {
        if (
          tokens[index].type === "hebrew" &&
          hasHebrew(tokens[index].value) &&
          this.shouldPreserveUnvocalizedWord(tokens[index].value)
        ) {
          words.push(tokens[index].value);
        }
      }

      return words;
    }

    transliterateTokens(tokens, format = "text") {
      let output = "";
      for (let index = 0; index < tokens.length; index += 1) {
        if (this.startsMaqafGroup(tokens, index)) {
          const group = this.collectMaqafGroup(tokens, index);
          output += this.transliterateMaqafGroup(group.words, format, group.verseEnd, group.separators, group.members);
          index = group.endIndex;
        } else {
          output += this.transliterateToken(tokens[index], format);
        }
      }

      return output;
    }

    startsMaqafGroup(tokens, index) {
      return (
        tokens[index]?.type === "hebrew" &&
        tokens[index + 1]?.type === "maqaf" &&
        tokens[index + 2]?.type === "hebrew"
      );
    }

    collectMaqafGroup(tokens, startIndex) {
      const members = [tokens[startIndex]];
      const separators = [];
      let index = startIndex;

      while (tokens[index + 1]?.type === "maqaf" && tokens[index + 2]?.type === "hebrew") {
        separators.push(tokens[index + 1].value);
        members.push(tokens[index + 2]);
        index += 2;
      }

      return { members, words: members.map(token => token.value), separators, endIndex: index, verseEnd: tokens[index].verseEnd };
    }

    ashkenaziReading(word) {
      const spelling = stripTropeAndMeteg(word);
      const divine = spokenDivineNames.get(stripMarks(word));
      if (divine) {
        // A soft initial vet is contextual (Isaiah 26:4).
        return /^בַי/u.test(spelling) ? normalize("בַדֹנָי") : normalize(divine);
      }
      const reading = this.ruleset.readings[spelling];
      return reading ? applyPointing(word, normalize(reading)) : word;
    }

    transliterateMaqafParts(words, format = "text", verseEnd = false, members = []) {
      const options = outputOptions(this.ruleset);
      if (this.ruleset.family === "Ashkenazi") words = words.map((word, i) =>
        this.ashkenaziReading(members[i]?.spokenReading || word));
      const clusterGroups = words.map((word) => parseClusters(word, this.ruleset));
      const readings = words.map((word, index) => repairMissingHolamMalei(clusterGroups[index], word));
      // A maqaf suppresses the independent accent, but a Southern segol
      // keeps the vowel quality of the word (חֶסֶד־ vs. standalone חֶסֶד).
      if (this.ruleset.southernVowels) {
        for (let i = 0; i < readings.length - 1; i++) {
          if (!readings[i].includes(MARKS.SEGOL)) continue;
          const isolated = parseClusters(readings[i]);
          assignStress(isolated, this.ruleset);
          if (!/[\u0591-\u05ae\u05bd]/u.test(readings[i])) {
            applyStressOverrideToClusters(isolated, stressOverrideForWord(readings[i], this.ruleset));
          }
          isolated.forEach((c, j) => {
            if (c.primaryStress && getVowelMark(c) === MARKS.SEGOL) clusterGroups[i][j].lexicallyStressedSegol = true;
          });
        }
      }
      const combinedClusters = clusterGroups.flat();
      const normalizedGroup = words.map((word) => stripMarks(word)).join("־");
      const separator = options.fusedMaqafWords.includes(normalizedGroup)
        ? ""
        : options.maqafSeparator;
      assignStress(combinedClusters, this.ruleset, verseEnd);
      const wordFormat =
        format === "stressMarks" && shouldShowStressMarksForClusters(combinedClusters, null)
          ? "stressMarksAll"
          : format;

      const parts = readings.map((word, index) =>
        this.transliterateWord(word, clusterGroups[index], true, wordFormat, false, members[index]?.prefixBoundary, index < words.length - 1)
      );
      if (this.ruleset.turkishSpelling && normalizedGroup === "הללו־יה" && format !== "phonemeStress") {
        parts[0] = parts[0].replace(/^a/u, "A");
      }
      return {
        parts,
        separator,
        clusterGroups
      };
    }

    transliterateMaqafGroup(words, format = "text", verseEnd = false, separators = [], members = []) {
      const rendered = this.transliterateMaqafParts(words, format, verseEnd, members);
      return rendered.parts.map((part, i) =>
        i ? printedMaqaf(separators[i - 1] || MAQAF, rendered.separator) + part : part
      ).join("");
    }

    transliterateToken(token, format = "text") {
      if (token.type === "maqaf") {
        return printedMaqaf(token.value, outputOptions(this.ruleset).maqafSeparator);
      }

      if (token.type === "psik") {
        return "";
      }

      if (token.type === "sofPasuq") {
        return this.ruleset.turkishSpelling ? "." : ":";
      }

      if (token.type !== "hebrew" || !hasHebrew(token.value)) {
        return token.value;
      }

      return this.transliterateWord(token.value, null, false, format, token.verseEnd, token.prefixBoundary);
    }

    transliterateWord(word, clusters = null, stressAssigned = false, format = "text", verseEnd = false, prefixBoundary, nonfinal = false) {
      const value = this.renderWord(word, clusters, stressAssigned, format, verseEnd, prefixBoundary, nonfinal);
      if (this.ruleset.id === "syrian") {
        // Mark the light release of mappiq after assigning biblical stress.
        // Both occurrences of Yah in the reference reading end in h.
        const released = /ה\p{M}*ּ\p{M}*$/u.test(word.normalize("NFD")) &&
          !/^(?:יה|אלוה)$/u.test(stripMarks(word)) && /h$/u.test(value);
        if (format === "phonemeStress") return released ? value + "e" : value;
        const spelling = value.replace(/a([\u0300\u0301]*)i$/iu, "a$1y");
        return released ? spelling + "ᵉ" : spelling;
      }
      if (this.ruleset.id === "mishkanTefilah" && format !== "phonemeStress") {
        return mishkanDisplay(value, word);
      }
      if (this.ruleset.turkishSpelling && format !== "phonemeStress" && !hasHebrew(value)) {
        return turkishDisplay(value, word, this.ruleset.turkishSpelling);
      }
      // The echo copies the final vowel after Hebrew stress has been assigned.
      // It contributes no accent or syllable to the source-word analysis.
      if (this.ruleset.id === "amsterdam" && /ה\p{M}*ּ\p{M}*$/u.test(word.normalize("NFD"))) {
        return value.replace(/([aeiou])([\u0300\u0301]*)(?:\|)?h$/iu, "$1$2-h$1");
      }
      return value;
    }

    renderWord(word, clusters, stressAssigned, format, verseEnd, prefixBoundary, nonfinal) {
      const ashkenazi = this.ruleset.family === "Ashkenazi";
      const original = word;
      if (ashkenazi && !clusters) word = this.ashkenaziReading(word);
      const wordClusters = clusters || parseClusters(word, this.ruleset);
      if (prefixBoundary && this.ruleset.exceptions.levShalemPrefixBoundaries && wordClusters[prefixBoundary.index]) {
        wordClusters[prefixBoundary.index].separatePrefix = prefixBoundary.separate;
      }
      if (!stressAssigned) word = repairMissingHolamMalei(wordClusters, word);
      const normalized = normalize(word);
      const cleaned = stripTropeAndMeteg(word);
      const noMarks = stripMarks(word);
      let exact = this.ruleset.exceptions.exactWords[normalized] || this.ruleset.exceptions.exactWords[cleaned];
      const rhodesli = this.ruleset.id === "rhodesli";
      const amsterdam = this.ruleset.id === "amsterdam";
      const london = this.ruleset.id === "london";
      if (rhodesli && cleaned.includes("לֺ")) {
        exact ||= this.ruleset.exceptions.exactWords[cleaned.replace("לֺ", "לֹ")];
      }
      // Render pointed forms from their letters so inherited spellings like
      // vekhol keep the final stress mark and the selected khaf spelling.
      const kaf = wordClusters.length - 2;
      const portugueseKol = (amsterdam || london) && kaf >= 0 && isKolFamilyKamatz(wordClusters, kaf) &&
        hasMark(wordClusters[kaf], MARKS.QAMATS);
      if (portugueseKol) exact = null;
      const showFinal = (rhodesli || amsterdam || london || this.ruleset.id === "syrian") &&
        format === "stressMarks" && !nonfinal;
      // Keep a light h in hasdo with or without vav, including lehasdo
      // and vehasdo. On dalet alone, normalized holam precedes dagesh.
      if (rhodesli && format === "phonemeStress" && /חַסְד(?:\u05bc?וֹ|\u05b9\u05bc?)$/u.test(cleaned)) {
        wordClusters.findLast(cluster => cluster.base === "ח").turkishHasdo = true;
      }
      // A whole-word spelling may preserve an Aramaic or partially pointed
      // reading. A ga'ya on its initial sounded sh'va still changes e to a.
      if (exact && this.ruleset.id === "amsterdam" && hasMark(wordClusters[0], MARKS.SHEVA) && hasMeteg(wordClusters[0])) {
        const onset = consonantOutput(wordClusters[0], this.ruleset);
        if (exact.startsWith(onset + "e")) exact = onset + "a" + exact.slice(onset.length + 1);
      }
      if (exact && this.ruleset.vowels.tzere === "ei") {
        // Change the plain tzere only. A following tzere-yod in Eloheinu or
        // the sh'va in be-Yisrael already has its own spelling.
        if (cleaned === "אֵל") exact = "Eil";
        else if (cleaned.endsWith("יִשרָאֵל")) exact = exact.replace(/el$/iu, "eil");
        else if (/^[וכל]ֵ\p{M}*א/u.test(cleaned)) exact = exact.replace(/e/iu, vowel => vowel + "i");
      }
      const canUseNiqqudless = normalized === noMarks || noMarks.includes("יהוה") || noMarks === "יי";
      const niqqudless = canUseNiqqudless ? this.ruleset.exceptions.niqqudless[noMarks] : null;
      const stressOverride = stressOverrideForWord(word, this.ruleset);
      const useRuleStress = clusters && usesStressMarks(format) && useRuleStressForExactWord(word, this.ruleset);
      const markStress = (value) => (
        stressOverride ? stressMarkedVowelGroup(value, stressOverride) : value
      );

      if (!ashkenazi && exact && usesStressMarks(format) && hasMeteg(wordClusters[0]) && cleaned === "וַיְהִי") {
        // The two written vowels are the first and last in every style.
        // The intervening yod-sh'va can add an e in the speech spelling.
        if (!stressAssigned) assignStress(wordClusters, this.ruleset, verseEnd);
        if (format === "stressMarks" && !shouldShowStressMarksForClusters(wordClusters, null)) return exact;
        const vowels = [...exact.matchAll(/[eao]i|[aeiou]/giu)];
        return exact.replace(/[eao]i|[aeiou]/giu, (vowel, offset) => {
          const cluster = offset === vowels[0].index ? wordClusters[0] :
            offset === vowels.at(-1).index ? wordClusters[2] : null;
          if (cluster?.primaryStress) return accentFirstVowel(vowel);
          if (format === "phonemeStress") return cluster?.audioSecondaryStress ? accentFirstVowel(vowel, "\u0300") : vowel;
          return format !== "primaryStress" && displayedStressKind(cluster) === "secondary" ? accentFirstVowel(vowel) : vowel;
        });
      }

      if (!ashkenazi && exact && !useRuleStress) {
        // An exception supplies a spelling. A cantillation mark can still
        // locate its stressed vowel, including when "ai" spells one vowel.
        if (usesStressMarks(format) && !niqqudless && (!stressOverride || format === "phonemeStress")) {
          const marked = wordClusters;
          const furtive = isFurtivePatach(marked, marked.length - 1);
          if (!stressAssigned) assignStress(marked, this.ruleset, verseEnd);
          const nuclei = getSyllableNuclei(marked);
          if (format === "phonemeStress") {
            const secondary = nuclei.map(({ cluster }) => Boolean(cluster.audioSecondaryStress));
            if (furtive) secondary.push(false);
            exact = addSecondaryToSpelling(exact, secondary);
          }
          const primary = nuclei.findIndex(({ cluster }) => cluster.primaryStress);
          if (!stressOverride && primary >= 0 && (furtive || primary < nuclei.length - 1 ||
              (showFinal && nuclei.length > 1) || (format !== "stressMarks" && /[\u0591-\u05ae\u05bd]/u.test(normalized)))) {
            return stressMarkedVowelGroup(exact, { vowelFromEnd: nuclei.length - primary + Number(furtive) });
          }
        }
        return usesStressMarks(format) ? markStress(exact) : exact;
      }

      if (!ashkenazi && niqqudless) {
        const reading = noMarks === "מיהוה" || noMarks === "ומיהוה"
          ? niqqudless.replace(/mei?/, "m" + this.ruleset.vowels.tzere)
          : niqqudless;
        return usesStressMarks(format) ? markStress(reading) : reading;
      }

      if (!hasWordVocalization(wordClusters)) {
        return word;
      }

      markLexicalInitials(wordClusters, this.ruleset);
      if (!stressAssigned) {
        assignStress(wordClusters, this.ruleset, verseEnd);
      }
      if (ashkenazi ? (this.register === "biblical" || this.ruleset.southernVowels) && !/[\u0591-\u05ae\u05bd]/u.test(word) : usesStressMarks(format)) {
        applyStressOverrideToClusters(wordClusters, stressOverride);
      }
      applyMissingMetegKamatzSheva(wordClusters, word, this.ruleset);
      applyForcedKamatzGadol(wordClusters, word, this.ruleset);
      applyForcedKamatzKatan(wordClusters, word, this.ruleset);
      // Only independent, unprefixed כָּל takes the Amsterdam reading kal.
      if (portugueseKol) {
        const independentKal = amsterdam && kaf === 0 && !nonfinal;
        wordClusters[kaf].forceKamatzKatan = !independentKal;
        wordClusters[kaf].forceKamatzGadol = independentKal;
      } else if (amsterdam && /צָּ?הֳר[ַָ]יִם$/u.test(cleaned)) {
        const tsadi = wordClusters[wordClusters.length - 5];
        tsadi.forceKamatzKatan = false;
        tsadi.forceKamatzGadol = true;
      }
      classifyShevas(wordClusters, this.ruleset);
      applyForcedSilentShevas(wordClusters, word, this.ruleset);
      classifyVowels(wordClusters, this.ruleset);
      classifyShevas(wordClusters, this.ruleset);
      if (this.ruleset.exceptions.silentInitialPrefixSheva?.[cleaned]) {
        forceSilentInitialPrefixSheva(wordClusters);
      }
      applyForcedSilentShevas(wordClusters, word, this.ruleset);
      if (rhodesli) applyTurkishShevas(wordClusters, cleaned, this.ruleset);
      if (ashkenazi) {
        const register = this.register || this.forPassage(word).register;
        // In prayer, the opening of Vaichulu uses a closed diphthong.
        if (register === "prayer" && /^וַיְ/u.test(cleaned)) wordClusters[1].sheva = "silent";
        const value = transliterateClusters(wordClusters, this.ruleset, format, register, nonfinal, word, stressOverride);
        // Metsudah also writes holam haser on the lamed of Elohaynu/Elohim.
        const nameKey = stripTropeAndMeteg(original).replace("לֺ", "לֹ");
        const name = this.ruleset.exceptions.exactWords[nameKey] || exact;
        const capitalize = /^[A-Z]/u.test(name || "") || /ד(?:ֹ|וֹ)נָי$/u.test(cleaned) ||
          nameKey === normalize("אֱלוֹהִים");
        return capitalize && format !== "phonemeStress" && value ? value[0].toUpperCase() + value.slice(1) : value;
      }
      if (usesStressMarks(format) && stressOverride?.vowelFromEnd) {
        const spelling = format === "phonemeStress"
          ? transliterateClusters(wordClusters, this.ruleset, format).replace(/\u0301/gu, "")
          : transliterateClusters(wordClusters, this.ruleset);
        return stressMarkedVowelGroup(spelling, stressOverride);
      }
      const amsterdamEcho = amsterdam && wordClusters.at(-1)?.base === "ה" && hasMark(wordClusters.at(-1), MARKS.DAGESH);
      if (format === "stressMarks" && !(showFinal && (getSyllableNuclei(wordClusters).length > 1 ||
          wordClusters.some(c => c.sheva === "vocal") || amsterdamEcho)) &&
          !shouldShowStressMarksForClusters(wordClusters, stressOverride)) {
        return exact || transliterateClusters(wordClusters, this.ruleset);
      }
      const rendered = transliterateClusters(wordClusters, this.ruleset, format);
      if (exact && useRuleStress) {
        // Keep the style's spelling and transfer the accent by vowel group.
        if (format === "phonemeStress") {
          const vowels = rendered.match(/(?:[eao][\u0300\u0301]?i|[aeiou])[\u0300\u0301]*/giu) || [];
          exact = addSecondaryToSpelling(exact, vowels.map(vowel => vowel.includes("\u0300")));
        }
        const nuclei = rendered.replace(/\u0300/gu, "").match(/[aeiou][aeiou\u0301]*/gi) || [];
        const stressed = nuclei.findIndex((nucleus) => nucleus.includes("\u0301"));
        return stressed < 0 ? exact : stressMarkedVowelGroup(exact, { vowelFromEnd: nuclei.length - stressed });
      }
      return rendered;
    }

    shouldPreserveUnvocalizedWord(word) {
      if (knownUnvocalizedException(word, this.ruleset)) {
        return false;
      }

      const clusters = parseClusters(word);
      return !hasWordVocalization(clusters);
    }
  }

  window.HebrewTransliterator = {
    Transliterator,
    internals: {
      MARKS,
      adjustedVowelOut,
      applyForcedKamatzGadol,
      applyForcedKamatzKatan,
      applyForcedSilentShevas,
      applyMissingMetegKamatzSheva,
      assignStress,
      classifyShevas,
      classifyVowels,
      clusterLookupKey,
      consonantOutput,
      followsDashedInitialPrefix,
      forceSilentInitialPrefixSheva,
      hasShuruk,
      isConsonantalDottedVav,
      isDageshChazak,
      isFinalYodVav,
      isFurtivePatach,
      isSuperPleneHolamAlefVav,
      outputOptions,
      parseClusters,
      repairMissingHolamMalei,
      shouldRepairMissingHolamMalei,
      shouldSkipMater,
      stripMarks,
      stripTropeAndMeteg,
      transliterateClusters
    }
  };
})();

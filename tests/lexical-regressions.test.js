const assert = require("node:assert/strict");
const test = require("node:test");
const { establishedStyles, loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator } = loadTransliterator();
const { Transliterator } = HebrewTransliterator;
const audio = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, "e"));

test("Lev Shalem joins infinitives and inflected mimenu forms and separates attested open prefixes", () => {
  const lev = new Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  for (const [word, expected] of [
    ["לָדַעַת", "Lada·at"], ["לָבוֹא", "Lavo"], ["לָבֹא", "Lavo"],
    ["וְלָדַעַת", "V'lada·at"], ["וּלָבֹא", "U-lavo"], ["לֵאמֹר", "Lemor"],
    ["לַעֲשׂוֹת", "La·asot"], ["לֶאֱכֹל", "Le·ekhol"], ["לַשֶּׁמֶשׁ", "La-shemesh"],
    ["לַעֲסוֹק", "La·asok"], ["לַעֲסֹק", "La·asok"], ["וְלַעֲסוֹק", "V'la·asok"],
    ["וְצִוָּנוּ לַעֲסוֹק בְּדִבְרֵי תוֹרָה", "V'tzivanu la·asok b'divrei torah"],
    ["מִמֶּנִּי", "Mimeni"], ["מִמֶּנּוּ", "Mimenu"], ["מִמֶּנָּה", "Mimenah"],
    ["מִמִּצְרַיִם", "Mi-mitzrayim"], ["הָעוֹלָם", "Ha-olam"], ["בָּרֹאשׁ", "Ba-rosh"],
    ["בָּאֳהָלִים", "Bo-ohalim"], ["וָחֳלִי", "Vo-ḥoli"], ["וָיָּשַׂר", "Vayasar"],
    ["בִּסֲבָךְ", "Bi-savakh"], ["בִּסְבׇךְ", "Bisvokh"],
    ["הָאָדָם לָרֹב", "Ha-adam larov"], ["עָצִים לָרֹב", "Atzim la-rov"],
    ["שָׁמַיִם לָרוּם", "Shamayim la-rum"], ["לָרוּם מֵעַל", "Larum me-al"],
    ["הָרֵעַ וְאָח", "Ha-rea v'aḥ"], ["הָרֵעַ", "Harea"],
    ["וְלָרִיב וַיָּשֻׁבוּ", "V'la-riv vayashuvu"]
  ]) assert.equal(lev.transliterate(word), expected, word);
  const style = HebrewRulesets.levShalem;
  const doubled = new Transliterator({ ...style, output: { ...style.output, doubleDageshChazak: true } });
  assert.equal(doubled.transliterate("מִמֶּנּוּ"), "Mimmennu");
  assert.equal(doubled.transliterate("מִמִּצְרַיִם"), "Mi-mitzrayim");
  for (const style of establishedStyles(HebrewRulesets)) {
    const t = new Transliterator(style);
    assert.equal(t.transliterate("לָדַעַת"), style === HebrewRulesets.mishkanTefilah ? "Lada-at" : "Lada·at");
  }
});

test("Lev Shalem separates genuine prefixes and retains the lexical openings in the reviewed passages", () => {
  const lev = new Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  const fixture = require("node:path").join(__dirname, "fixtures", "bdb-reviewed-prefixes.tsv");
  const rows = require("node:fs").readFileSync(fixture, "utf8").trim().split(/\r?\n/u).slice(1);
  assert.equal(rows.length, 46);
  for (const row of rows) {
    const [ref, marked, expected] = row.split("\t");
    for (const snippet of [marked, marked.replace(/[\u0591-\u05af\u05bd]/gu, "")]) {
      const [before, word, after] = snippet.split(/[‹›]/u);
      const result = lev.transliterateWithAlignment(before + word + after);
      const segment = result.segments.find(s => s.sourceStart === before.length && s.sourceEnd === before.length + word.length);
      assert.ok(segment, ref);
      assert.equal(result.text.slice(segment.targetStart, segment.targetEnd).toLowerCase(), expected, ref);
    }
  }
  for (const [phrase, expected] of [
    ["מִדַּבֵּר אֵלָיו", "Mi-daber elav"], // I Samuel 25:17
    ["מֵעִיר דָּוִד", "Me-ir david"], // I Kings 8:1
    ["לַפִּיד בּוּז", "La-pid buz"], // Job 12:5
    ["הַצֵּל עֶשֶׂר", "Ha-tzel eser"], // II Kings 20:9
    ["בַּעֲדִי עֲדָיִים", "Ba-adi adayim"], // Ezekiel 16:7
    ["בִּגְדִי", "Bigdi"], ["בִגְדִי", "Vigdi"],
    ["מִנִּי", "Mi-ni"], ["מִֽלְלַ֡י", "Mil'lai"], ["מֵאֵן יְבָמִי", "Me·en y'vami"],
    ["בִדְקֵ֣ךְ", "Vidkekh"], ["לַמְנַצֵּחַ", "La-m'natzeaḥ"]
  ]) assert.equal(lev.transliterate(phrase), expected, phrase);
});

test("reviewed closed sh’va syllables contrast with printed Lev Shalem vocal readings", () => {
  const lev = new Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  for (const [word, display, phoneme] of [
    ["מִשְׁל֣וֹחַ", "Mishloaḥ", "miʃ.ˈlo.ax"], // Isaiah 11:14
    ["מִשְׁלֹחַ", "Mishloaḥ", "miʃ.ˈlo.ax"], // Purim, defective spelling
    ["וּמִשְׁל֤וֹחַ", "U-mishloaḥ", "u.miʃ.ˈlo.ax"], // Esther 9:19
    ["לַ֭שְׁמִעַ", "Lashmia", "laʃ.ˈmi.a"], // Psalm 26:7
    ["וַיְזַבֵּ֧חַ", "Vayzabeaḥ", "vaj.za.ˈbe.ax"], // II Kings 16:4 and II Chronicles 28:4
    ["וַיְהִי", "Va-y'hi", "va.je.ˈhi"],
    ["לַמְנַצֵּ֥חַ", "La-m'natzeaḥ", "la.me.na.ˈt͡se.ax"],
    ["הַמְשַׁלֵּחַ", "Ha-m'shaleaḥ", "ha.me.ʃa.ˈle.ax"],
    ["וְהַֽמְשַׁלֵּ֤חַ", "V'ham'shaleaḥ", "ve.ˌha.me.ʃa.ˈle.ax"]
  ]) {
    assert.equal(lev.transliterate(word), display, word);
    assert.equal(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme, phoneme, word);
  }
});

test("Lev Shalem recognizes stems after an attached prefix and preserves real articles", () => {
  const style = speech.rulesetForTzere(HebrewRulesets.levShalem, "e");
  for (const doubleDageshChazak of [false, true]) {
    const t = new Transliterator({ ...style, output: { ...style.output, doubleDageshChazak } });
    for (const [word, expected] of [
      ["מִשֶּׁ֣מֶן", "Mi-shemen"], ["מִשֶּׁ֔לֶג", "Mi-sheleg"], ["מִשֶּׁבֶת", "Mi-shevet"],
      ["וְשֶׁב", "V'shev"], ["בְּשֶׁ֣צֶף", "B'shetzef"], ["וְשֶׁ֥לֶם", "V'shelem"],
      ["לְוָתָ֔ךְ", "L'vatakh"], ["וָלָֽד", "Valad"], ["וָהֵ֣ב", "Vahev"],
      ["מִהַר", "Mihar"], ["מִהֲרוּ", "Miharu"], ["הָהָ֥ר", "Ha-har"],
      ["הָרַ֖ע", "Ha-ra"], ["הָרִאשׁ֔וֹן", "Ha-rishon"],
      ["בְשֶׁלִּי", "V'she-li"], ["מִשֶּׁלָּנוּ", "Mi-she-lanu"],
      ["הָרֵעַ", "Harea"], ["וָבֶטַח", "Va-vetaḥ"], ["מִקְצֵה", "Miktzeh"]
    ]) assert.equal(t.transliterate(word), expected, word);
  }
  assert.equal(speech.prepareAzureHebrew("מִשֶּׁ֣מֶן", audio).lexicon[0].phoneme, "mi.ˈʃe.men");
});

test("reviewed articles before resh retain long ha and vocal sh'va without trope or meteg", () => {
  const lev = new Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  for (const [word, display, phoneme] of [
    ["הָרְהָטִים", "Ha-r'hatim", "ha.ʁe.ha.ˈtim"],
    ["הָרְוָחָה", "Ha-r'vaḥah", "ha.ʁe.va.ˈxa"],
    ["הָרְחֵלִים", "Ha-r'ḥelim", "ha.ʁe.xe.ˈlim"],
    ["הָרְחָבָה", "Ha-r'ḥavah", "ha.ʁe.xa.ˈva"],
    ["הָרְחֹבוֹת", "Ha-r'ḥovot", "ha.ʁe.xo.ˈvot"],
    ["הָרְחוֹב", "Ha-r'ḥov", "ha.ʁe.ˈxov"],
    ["הָרְחֹקִים", "Ha-r'ḥokim", "ha.ʁe.xo.ˈkim"],
    ["הָרְחֹקֹת", "Ha-r'ḥokot", "ha.ʁe.xo.ˈkot"],
    ["הָרְחֹקוֹת", "Ha-r'ḥokot", "ha.ʁe.xo.ˈkot"],
    ["הָרְשָׁעָה", "Ha-r'sha·ah", "ha.ʁe.ʃa.ˈʔa"],
    ["הָרְאֻיוֹת", "Ha-r'uyot", "ha.ʁe.ʔu.ˈjot"]
  ]) {
    assert.equal(lev.transliterate(word), display, word);
    assert.equal(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme, phoneme, word);
  }
  // Nehemiah 8:1 marks secondary stress. Ezra 10:9 has a short prefix and silent resh.
  assert.equal(speech.prepareAzureHebrew("הָ֣רְח֔וֹב", audio).lexicon[0].phoneme, "ˌha.ʁe.ˈxov");
  assert.equal(lev.transliterate("בִּרְחוֹב"), "Birḥov");
  assert.equal(lev.transliterate("הָרִשְׁעָה"), "Ha-rish·ah"); // Zechariah 5:8
});

test("nominal resh after a long prefix keeps its reduced vowel in display and IPA", () => {
  const lev = new Transliterator(HebrewRulesets.levShalem);
  for (const [word, expected, phoneme] of [
    ["בָרְח֖וֹב", "Va-r'ḥov", "va.ʁe.ˈxov"], // Genesis 19:2
    ["בִּרְחוֹב", "Birḥov", "biʁ.ˈxov"], // Ezra 10:9
    ["בָּרְחֹב֑וֹת", "Ba-r'ḥovot", "ba.ʁe.xo.ˈvot"], // Proverbs 7:12
    ["בָּרְהָטִים", "Ba-r'hatim", "ba.ʁe.ha.ˈtim"], // Genesis 30:38, MAM
    ["בָּרֳהָטִים", "Ba-rohatim", "ba.ʁo.ha.ˈtim"], // same verse, WLC
    ["לָרְשָׁעִים", "La-r'sha·im", "la.ʁe.ʃa.ˈʔim"],
    ["וְלָרְשָׁעִים", "V'la-r'sha·im", "ve.la.ʁe.ʃa.ˈʔim"],
    ["יָרְדוּ", "Yar'du", "ja.ʁe.ˈdu"], ["בָּרְחוּ", "Bar'ḥu", "ba.ʁe.ˈxu"]
  ]) {
    assert.equal(lev.transliterate(word), expected, word);
    assert.equal(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme, phoneme, word);
  }
});

test("an undoubled article yod closes hay or lay while a dotted yod remains vocal", () => {
  const lev = new Transliterator(HebrewRulesets.levShalem);
  for (const [word, expected, phoneme] of [
    ["הַיְשָׁנָ֜ה", "Hayshanah", "haj.ʃa.ˈna"], // Nehemiah 3:6 and 12:39
    ["הַיְשָׁנָ֑ה", "Hayshanah", "haj.ʃa.ˈna"], // Isaiah 22:11
    ["הַיְּשָׁנָה", "Ha-y'shanah", "ha.je.ʃa.ˈna"], // Lev Shalem, Kabbalat Shabbat
    ["הַיְשׁוּעָה", "Hayshu·ah", "haj.ʃu.ˈʔa"], ["הַיְצוּרִים", "Haytzurim", "haj.t͡su.ˈʁim"],
    ["הַיְלָדִים", "Hayladim", "haj.la.ˈdim"], ["הַיְבוּסִי", "Hayvusi", "haj.vu.ˈsi"],
    ["לַיְשָׁרִים", "Laysharim", "laj.ʃa.ˈʁim"], ["הַיְּהוּדִים", "Ha-y'hudim", "ha.je.hu.ˈdim"],
    ["וְהַיְשָׁנָה", "V'hayshanah", "ve.haj.ʃa.ˈna"],
    ["הַיְדַעְתֶּם", "Ha-y'datem", "ha.je.daʔ.ˈtem"], // question, I Kings 22:3
    ["הַֽיְשָׁנָה", "Ha-y'shanah", "ha.je.ʃa.ˈna"], ["וַיְהִי", "Va-y'hi", "va.je.ˈhi"]
  ]) {
    assert.equal(lev.transliterate(word), expected, word);
    assert.equal(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme, phoneme, word);
  }
});

test("the lexical vav in hooks and the silent nun in Benjamin survive style changes", () => {
  for (const style of establishedStyles(HebrewRulesets)) {
    const t = new Transliterator(style);
    for (const [word, expected] of [
      ["וָו", "Vav"], ["וָוִ֖ים", "Vavim"], ["וָוֵ֧י", "Vavei"], ["וָוֵיהֶ֖ם", "Vaveihem"],
      ["בִנְיָמִ֗ן", "Vinyamin"], ["בִנְיָמִ֑ין", "Vinyamin"],
      ["בִּנְיָמִ֗ן", "Binyamin"], ["בִּנְיָמִ֑ין", "Binyamin"]
    ]) {
      assert.equal(t.transliterate(word), expected, style.name + " " + word);
    }
  }
  const lev = new Transliterator(HebrewRulesets.levShalem);
  assert.equal(lev.transliterate("וּוָוִים"), "U-vavim"); // conjunction plus lexical vav
  assert.equal(lev.transliterate("וְוָוֵיהֶם"), "V'vaveihem");
  assert.equal(lev.transliterate("וָבֶטַח"), "Va-vetaḥ");
  assert.equal(lev.transliterate("בִגְדֵי"), "Vigdei");
});

test("mikveh, minhem, and Vayzata close the opening syllable in display and audio", () => {
  for (const style of establishedStyles(HebrewRulesets)) {
    const t = new Transliterator(speech.rulesetForTzere(style, "e"));
    for (const [word, expected] of [["מִקְוֵה", "Mikveh"], ["מִנְהֶ֑ם", "Minhem"], ["וַיְזָתָא", "Vayzata"]]) {
      assert.equal(t.transliterate(word), expected);
    }
  }
  for (const choice of ["e", "ei"]) {
    const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const sounds = line => speech.prepareAzureHebrew(line, voice).lexicon.map(entry => entry.phoneme);
    const ve = choice === "ei" ? "vej" : "ve";
    for (const [text, expected] of [
      ["מִקְוֵה", "mik.ˈ" + ve], ["כׇּל־מִקְוֵ֥ה", "kol.mik.ˈ" + ve],
      ["מִקְוֵה־מַ֖יִם", "mik." + ve + ".ˈma.jim"], ["מִנְהֶ֑ם", "min.ˈhem"],
      ["וַיְזָֽתָא׃", "vaj.ˈza.ta"], ["וַיְזָתָא", "vaj.ˈza.ta"],
      ["וַיְזָתָ֖א", "vaj.za.ˈta"], // explicit stress wins over the name's fallback
      ["וַיְהִי", "va.je.ˈhi"], ["מִשְׁמַנֵּי", "mi.ʃe.ma.ˈnej"]
    ]) assert.deepEqual(sounds(text), [expected], text);
  }
});

test("the two readings in I Kings 10:28 survive playback of a passage or a selection", () => {
  for (const choice of ["e", "ei"]) {
    const ve = choice === "ei" ? "vej" : "ve";
    const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const sounds = text => speech.prepareAzureHebrew(text, voice).lexicon.map(entry => entry.phoneme);
    for (const word of ["מִקְוֵ֖ה", "מִקְוֵה"]) {
      const verse = "וּמִקְוֵ֕ה סֹחֲרֵ֣י הַמֶּ֔לֶךְ יִקְח֥וּ " + word + " בִּמְחִֽיר׃";
      const start = verse.lastIndexOf(word);
      const range = { start, end: start + word.length };
      const full = sounds(verse);
      assert.equal(full[0], "u.mik.ˈ" + ve);
      assert.equal(full[4], "mi.ke.ˈ" + ve);
      // Even without trope, the same spelling can have both readings in one lexicon.
      assert.ok(sounds(verse + " מִקְוֵה יִשְׂרָאֵל").includes("mik.ˈ" + ve));
      for (const style of establishedStyles(HebrewRulesets)) {
        const t = new Transliterator(speech.rulesetForTzere(style, choice));
        const { text, segments } = t.transliterateWithAlignment(verse, "stressMarks");
        const seg = segments.find(s => s.sourceStart === start);
        const target = { start: seg.targetStart, end: seg.targetEnd };
        if (style.id === "levShalem") {
          assert.equal(text.slice(target.start, target.end), choice === "ei" ? "mi-k'veih" : "mi-k'veh");
        }
        for (const reading of [speech.selectedOrAll(verse, range, segments), speech.sourceForTargetSelection(verse, segments, target)]) {
          assert.deepEqual(sounds(reading), ["mi.ke.ˈ" + ve]);
        }
      }
    }
  }
});

test("a missing holam dot is restored before classifying stems, kamatz, sh'va and stress", () => {
  const pairs = [
    ["מִישׁור", "מִישׁוֹר"], ["מִדּו", "מִדּוֹ"], ["כִּסִּיתו", "כִּסִּיתוֹ"],
    ["מִזְמור", "מִזְמוֹר"], ["מִלְחָמות", "מִלְחָמוֹת"], ["מִצְותֶיךָ", "מִצְוֹתֶיךָ"],
    ["וּלְעָבְדו", "וּלְעָבְדוֹ"], ["בְּעָמְדו", "בְּעָמְדוֹ"], ["כַּנְפות", "כַּנְפוֹת"],
    ["עַד־מְבואו", "עַד־מְבוֹאוֹ"], ["בְּבואו", "בְּבוֹאוֹ"], ["מֵאות", "מֵאוֹת"],
    ["אֲבותֵינוּ", "אֲבוֹתֵינוּ"], ["אָבות", "אָבוֹת"], ["אֱלוהַּ", "אֱלוֹהַּ"],
    ["כַּאדונֵינוּ", "כַּאדוֹנֵינוּ"], ["וְלַעֲשוֹת", "וְלַעֲשׂוֹת"]
  ];
  for (const [source, pointed] of pairs) {
    for (const style of HebrewRulesets.all) {
      for (const doubling of [false, true]) {
        const engine = new Transliterator({ ...style, output: { ...style.output, doubleDageshChazak: doubling } });
        assert.equal(engine.transliterateWithStressMarks(source), engine.transliterateWithStressMarks(pointed), source);
        assert.equal(engine.transliterateWithAlignment(source).segments.at(-1).sourceEnd, source.length);
      }
    }
    for (const tzere of ["e", "ei"]) {
      const engine = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, tzere));
      const sounds = s => speech.prepareAzureHebrew(s, engine).lexicon.map(entry => entry.phoneme);
      assert.deepEqual(sounds(source), sounds(pointed), source);
    }
  }
  const lev = new Transliterator(HebrewRulesets.levShalem);
  for (const [word, expected] of [["מִזְמור", "Mizmor"], ["מִדּו", "Mido"], ["מִישׁור", "Mishor"],
    ["כִּסִּיתו", "Kisito"], ["מִיּוֹם", "Mi-yom"], ["צֹאון", "Tzon"]]) {
    assert.equal(lev.transliterate(word), expected);
  }
  assert.equal(speech.prepareAzureHebrew("עַד־מְבואו", audio).lexicon[0].phoneme, "ʔad.me.vo.ˈʔo");
});

test("lexical initials keep their stems together, and internal dagesh can double", () => {
  const style = HebrewRulesets.levShalem;
  const single = new Transliterator(style);
  const doubled = new Transliterator({ ...style, output: { ...style.output, doubleDageshChazak: true } });
  for (const [word, plain, geminated] of [
    ["הַר", "Har", "Har"], ["לֶחֶם", "Leḥem", "Leḥem"],
    ["כִּסֵּא", "Kisei", "Kissei"], ["כִּפּוּר", "Kipur", "Kippur"],
    ["כִּפֻּרִים", "Kipurim", "Kippurim"], ["בִּכּוּרֵי", "Bikurei", "Bikkurei"],
    ["לִבִּ֥י", "Libi", "Libbi"], ["לִבָּהּ", "Libah", "Libbah"],
    ["לַמְּדֵנִי", "Lam'deini", "Lamm'deini"], ["בָּתֵּינוּ", "Bateinu", "Batteinu"],
    ["מֵאוֹת", "Mei·ot", "Mei·ot"], ["מֵאֹת", "Mei·ot", "Mei·ot"],
    // Actual preposition + article combinations retain their formatting.
    ["לַמֶּלֶךְ", "La-melekh", "La-melekh"], ["בַּיּוֹם", "Ba-yom", "Ba-yom"]
  ]) {
    assert.equal(single.transliterate(word), plain, word);
    assert.equal(doubled.transliterate(word), geminated, word);
  }
  for (const [word, expected] of [["לִבִּי", "Libbi"], ["בִּכּוּרִים", "Bikkurim"]]) {
    for (const style of establishedStyles(HebrewRulesets)) {
      const t = new Transliterator({ ...style, output: { ...style.output, doubleDageshChazak: true } });
      assert.equal(t.transliterate(word), expected);
    }
  }
});

test("the vowel encoding of kol cannot change its kaf or its prefix", () => {
  for (const style of HebrewRulesets.all) {
    const t = new Transliterator(style);
    for (const pref of ["", "בְּ", "וְ", "מִ", "וּבְ", "שֶׁבְּ"]) {
      for (const [kaf, sound] of [["כ", style.turkishSpelling?.khaf ?? style.consonants["כ"].plain], ["כּ", "k"]]) {
        const ordinary = pref + kaf + "ָל";
        const qatan = pref + kaf + "ׇל";
        const result = t.transliterate(qatan);
        const independent = style.id === "amsterdam" && !pref ? result.replace(/ol$/u, "al") : result;
        assert.equal(t.transliterate(ordinary), independent, ordinary);
        assert.ok(result.toLowerCase().endsWith(sound + "ol"), result);
        const expectedIPA = kaf === "כ" ? "xol" : "kol";
        for (const word of [ordinary, qatan]) {
          assert.ok(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme.endsWith(expectedIPA), word);
        }
      }
    }
  }
});

test("unknown unpointed medial-vav words are preserved and omitted from audio", () => {
  const t = new Transliterator(HebrewRulesets.levShalem);
  const unknown = "קום רוח שוב";
  assert.equal(t.transliterate(unknown), unknown);
  assert.deepEqual(Array.from(t.unvocalizedWords(unknown)), unknown.split(" "));
  assert.deepEqual(speech.prepareAzureHebrew(unknown, audio), { text: "", lexicon: [] });
  const mixed = "אור סוף הוד " + unknown + " קוּם";
  assert.equal(t.transliterate(mixed), "Or sof hod " + unknown + " kum");
  assert.deepEqual(speech.prepareAzureHebrew(mixed, audio).lexicon.map(entry => entry.phoneme),
    ["ˈoʁ", "ˈsof", "ˈhod", "ˈkum"]);
});

test("the Torah's feminine pronoun keeps its reading under prefixes", () => {
  for (const style of HebrewRulesets.all) {
    const t = new Transliterator(style);
    for (const [oldSpelling, standard] of [["וְהִ֣וא", "וְהִ֣יא"], ["וְהִוא", "וְהִיא"], ["הִ֣וא", "הִ֣יא"]]) {
      assert.equal(t.transliterate(oldSpelling), t.transliterate(standard));
      assert.equal(speech.prepareAzureHebrew(oldSpelling, audio).lexicon[0].phoneme,
        speech.prepareAzureHebrew(standard, audio).lexicon[0].phoneme);
    }
  }
  assert.equal(speech.prepareAzureHebrew("וְהוּא", audio).lexicon[0].phoneme, "ve.ˈhu");
});

test("Issachar keeps the silent second shin when prefixed", () => {
  for (const style of HebrewRulesets.all) {
    const t = new Transliterator(style);
    const name = t.transliterate("יִשָּׂשכָר").toLowerCase();
    for (const prefix of ["וְ", "בְּ", "לְ", "וּלְ"]) {
      const word = prefix + "יִשָּׂשכָ֖ר";
      assert.ok(t.transliterate(word).toLowerCase().endsWith(name), word);
      assert.match(speech.prepareAzureHebrew(word, audio).lexicon[0].phoneme, /jis\.sa\.ˈxaʁ$/u);
    }
  }
});

test("lexical initials, the definite article, and the suffixed infinitive molkho", () => {
  const t = new Transliterator(HebrewRulesets.levShalem);
  for (const [word, expected] of [
    ["לַחְמָם", "Laḥmam"], ["מִיכָה", "Mikhah"], ["מִדָּה", "Midah"],
    ["בָּהּ", "Bah"], ["מִכֹּל", "Mi-kol"], ["הָאִישׁ", "Ha-ish"],
    ["הָעִיר", "Ha-ir"], ["הָעִירָה", "Ha·irah"], ["הָעֵד", "Ha·eid"],
    ["בְּמָלְכ֜וֹ", "B'molkho"], ["בְמָלְכוֹ", "V'molkho"], ["לְמָלְכוֹ", "L'molkho"]
  ]) assert.equal(t.transliterate(word), expected, word);
  assert.equal(speech.prepareAzureHebrew("לַחְמָם", audio).lexicon[0].phoneme, "lax.ˈmam");
  assert.equal(speech.prepareAzureHebrew("בְּמָלְכ֜וֹ", audio).lexicon[0].phoneme, "be.mol.ˈxo");
});

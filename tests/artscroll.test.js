const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const style = HebrewRulesets.all.find(ruleset => ruleset.id === "artscroll");
const siddur = "Siddur Ashkenaz, Shabbat, Friday Night Kiddush";

function checkPassage(hebrew, ref, expected, phonemes, tzere = "ei") {
  const display = new Transliterator(HebrewRulesets.withSpellingOptions(style, { tzere }));
  const marked = display.transliterateWithAlignment(hebrew, "stressMarks", ref).text;
  assert.equal(marked.normalize("NFC"), expected.normalize("NFC"), ref + " " + hebrew);
  const plain = display.transliterateWithAlignment(hebrew, "text", ref).text;
  assert.equal(marked.normalize("NFD").replace(/[\u0300\u0301]/gu, ""), plain.normalize("NFD"));
  const voice = new Transliterator(speech.speechRuleset(style, tzere)).forPassage(hebrew, ref);
  assert.deepEqual(speech.prepareAzureHebrew(hebrew, voice).lexicon.map(entry => entry.phoneme), phonemes);
}

test("Ashkenazi styles capitalize the Ato reading of the divine pronoun", () => {
  for (const ruleset of HebrewRulesets.all) {
    const display = new Transliterator(ruleset);
    const ashkenazi = ruleset.family === "Ashkenazi";
    const atah = ruleset.southernVowels ? "Atu" : ashkenazi ? "Ato" : ["rhodesli", "syrian"].includes(ruleset.id) ? "Ata" : "Atah";
    const withHolam = { syrian: "ato", rhodesli: "ato", artscroll: "atō", litvish: "atey", standardAshkenazi: "atoy", polish: "atoy", ukrainian: "atoy", oldWestern: "atou" };
    for (const format of ["text", "stressMarks"]) {
      for (const [words, expected] of [
        ["בָּרוּךְ אַתָּה יְהֹוָה", atah],
        ["בָּרוּךְ אַתֹּה יְהֹוָה", withHolam[ruleset.id] || "atoh"],
        ["בָּרוּךְ אַתָּה בָּעִיר", atah.toLowerCase()]
      ]) {
        const { text } = display.transliterateWithAlignment(words, format, siddur);
        assert.equal(text.split(" ")[1].replace(/[\u0300\u0301]/gu, ""), expected, ruleset.name + " " + words);
      }
    }
  }
});

test("ArtScroll candle blessing uses the reviewed prayer syllables in print and IPA", () => {
  checkPassage("בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבָּת.",
    siddur, "Bóruch Áto Adōnóy Elōháynu mélech ho-ṓlom, ásher kid'shónu b'mitzvṓsov v'tzivónu l'hádlik náyr shél shábos.",
    ["ˈbo.ʁux", "ˈa.to", "a.dou.ˈnoj", "e.lou.ˈhej.nu", "ˈme.lex", "ho.ˈʔou.lom", "ˈa.ʃeʁ",
      "ki.de.ˈʃo.nu", "be.mit͡s.ˈvou.sov", "ve.t͡si.ˈvo.nu", "le.ˈhad.lik", "ˈnejʁ", "ˈʃel", "ˈʃa.bos"]);
});

test("Genesis and siddur Kiddush use the source register even with identical pointing", () => {
  const opening = "וַיְכֻלּ֛וּ הַשָּׁמַ֥יִם";
  checkPassage(opening, siddur, "Vaichúlu hashomá-yim", ["vaj.ˈxu.lu", "ha.ʃo.ˈma.jim"]);
  checkPassage(opening, "Genesis 2:1", "Vay'chulú hashomá-yim", ["va.je.xu.ˈlu", "ha.ʃo.ˈma.jim"]);
  checkPassage("וְאָ֣הַבְתָּ֔", "Deuteronomy 6:5", "V'òhavtó", ["ve.ˌʔo.hav.ˈto"]);
  checkPassage("בָּרוּךְ אַתָּה יְהֹוָה", "I Chronicles 29:10", "Borúch Ató Adōnóy",
    ["bo.ˈʁux", "a.ˈto", "a.dou.ˈnoj"]);
  checkPassage("קָדְשְׁךָ מְקַדֵּשׁ הַשַּׁבָּת", siddur, "Kódsh'cho m'kádaysh hashábos",
    ["ˈkod.ʃe.xo", "me.ˈka.dejʃ", "ha.ˈʃa.bos"]);
  checkPassage("וַיְכַל אֱלֹהִים בַּיּוֹם הַשְּׁבִיעִי", siddur, "Vaichál Elōhím ba-yṓm hash'ví-i",
    ["vaj.ˈxal", "e.lou.ˈhim", "ba.ˈjoum", "ha.ʃe.ˈvi.ʔi"]);
});

test("prayer stress respects prefixes, reduced vowels, contrastive endings and sacred readings", () => {
  checkPassage("הַיּוֹם מִכָּל שֶׁבָּא גְּבוּל אָמֵן אֲדוֹנָי אֱלֹהִים", siddur,
    "Ha-yṓm mikól shebó g'vúl omáyn Adōnóy Elōhím",
    ["ha.ˈjoum", "mi.ˈkol", "ʃe.ˈbo", "ge.ˈvul", "o.ˈmejn", "a.dou.ˈnoj", "e.lou.ˈhim"]);
  checkPassage("מַלְכָּה מַלְכָּהּ אִשָּׁה אִישָׁהּ", siddur, "Málko malkóh ísho ishóh",
    ["ˈmal.ko", "mal.ˈkoh", "ˈi.ʃo", "i.ˈʃoh"]);
  checkPassage("חב״ד רמב״ם רמב״ן", siddur, "Chabád rámbam rambán",
    ["xa.ˈbad", "ˈʁam.bam", "ʁam.ˈban"]);
  checkPassage("אֲדֹנָי יֱהֹוִה", siddur, "Adōnóy Elōhím", ["a.dou.ˈnoj", "e.lou.ˈhim"]);
});

test("ArtScroll keeps its own tzerei in display and speech for either saved Sephardic spelling", () => {
  for (const tzere of ["e", "ei"]) {
    checkPassage("נֵר אֱלֹהֵינוּ שְׁתֵּי", siddur, "Náyr Elōháynu shtáy", ["ˈnejʁ", "e.lou.ˈhej.nu", "ˈʃtej"], tzere);
  }
});

test("all styles sound the sh’va in kiddeshanu and hashevi’i and close halva’atam", () => {
  const spellings = {
    modernSefardi: "Kideshanu hashevi·i halva·atam",
    rhodesli: "Kideşanu aşevii alvaatam",
    amsterdam: "Kideshanu hashebingi halva·atam",
    london: "Kideshanu hashevi·i halva·atam",
    syrian: "Qideshanu hashebiʿi halva·atam",
    levShalem: "Kid'shanu ha-sh'vi·i halva·atam",
    mishkanTefilah: "Kid'shanu hash'vi-i halvaatam",
    artscroll: "Kid'shonu hash'vi-i halvo-osom",
    litvish: "Kid'shonu hash'vi-i halvo-osom",
    standardAshkenazi: "Kid'shonu hash'vi-i halvo-osom",
    polish: "Kid'shuni hash'vi-i halvu-usom",
    ukrainian: "Kid'shuni hash'vi-i halvu-usom",
    oldWestern: "Kid'shonu hash'vi-i halvo-osom"
  };
  for (const ruleset of HebrewRulesets.all) {
    const display = new Transliterator(ruleset);
    const rhodesli = ruleset.id === "rhodesli";
    const voiceStyle = ruleset.family === "Ashkenazi" || ruleset.audioProfile ? ruleset : HebrewRulesets.speechEnglish;
    const reader = new Transliterator(speech.speechRuleset(voiceStyle, "ei"));
    for (const hebrew of ["קִדְּשָׁנוּ הַשְּׁבִיעִי הַלְוָאָתָם", "קִדְּ֒שָֽׁנוּ הַשְּׁ֒בִיעִי הַלְוָאָתָם"]) {
      assert.equal(display.transliterateWithAlignment(hebrew, "text", siddur).text, spellings[ruleset.id]);
      const phonemes = speech.prepareAzureHebrew(hebrew, reader.forPassage(hebrew, siddur)).lexicon;
      assert.match(phonemes[0].phoneme, ruleset.id === "syrian" ? /^qid\.de\./u : /^ki\.de\./u);
      assert.match(phonemes[1].phoneme, rhodesli ? /^a\.ʃe\./u : /^ha\.ʃe\./u);
      assert.match(phonemes[2].phoneme, rhodesli ? /^al\.v/u : /^hal\.v/u);
    }
  }
});

test("the loan noun keeps its closed syllable with an ending or conjunction", () => {
  checkPassage("וְהַלְוָאָתָם הַלְוָאַת הַלְוָאָתִי", siddur, "V'halvo-ósom halvó-as halvo-ósi",
    ["ve.hal.vo.ˈʔo.som", "hal.ˈvo.ʔas", "hal.vo.ˈʔo.si"]);
  checkPassage("הַלְוָאָה הַשְּׁמִינִי", siddur, "Halvó-o hash'míni", ["hal.ˈvo.ʔo", "ha.ʃe.ˈmi.ni"]);
});

test("the sh’va in zochraynu stays silent with either printed kamatz", () => {
  for (const word of ["זָכְרֵֽנוּ", "זׇכְרֵֽנוּ"]) {
    checkPassage(word, siddur, "Zochráynu", ["zox.ˈʁej.nu"]);
  }
});

test("Seif distinguishes closing yod, consonantal yod, hiatus and separate consonants", () => {
  checkPassage("וַיְהִי וַיִּשְׁבֹּת חַיִּים גְּמָלַתְהוּ מָשִׁיחַ", siddur,
    "Vai-hí va-yíshbōs chá-yim g'molás-hu moshí-ach",
    ["vaj.ˈhi", "va.ˈjiʃ.bous", "ˈxa.jim", "ge.mo.ˈlas.hu", "mo.ˈʃi.ax"]);
  checkPassage("הַזֶּה מֵעַתָּה מֵעַל", siddur, "Ha-zé may-áto may-ál", ["ha.ˈze", "mej.ˈʔa.to", "mej.ˈʔal"]);
  checkPassage("הָיְתָה הַיְשׁוּעוֹת הַיְּשׁוּעוֹת הַיְדַעְתֶּם", siddur,
    "Hoy'só hai-shú-ōs hay'shú-ōs hay'dátem", ["ho.je.ˈso", "haj.ˈʃu.ʔous", "ha.je.ˈʃu.ʔous", "ha.je.ˈdaʔ.tem"]);
});

test("both holam encodings preserve divine-name capitalization and prayer stress", () => {
  for (const hebrew of ["כִּי אֱלֹהֵינוּ אֱלֹהִים", "כִּי אֱלֺהֵֽינוּ אֱלֺהִים"]) {
    checkPassage(hebrew, siddur, "Kí Elōháynu Elōhím", ["ˈki", "e.lou.ˈhej.nu", "e.lou.ˈhim"]);
  }
});

test("a selection inherits its source and a maqaf compound has one primary beat", () => {
  const passage = "שַׁבָּת וַיְכֻלּ֛וּ";
  const display = new Transliterator(style);
  const speechEngine = new Transliterator(speech.speechRuleset(style, "ei"));
  for (const [ref, categories, expected] of [
    ["", [], "ʃa.ˈbos"], ["", ["Tanakh"], "ʃa.ˈbos"], [siddur, ["Liturgy"], "ˈʃa.bos"]
  ]) {
    const { segments } = display.transliterateWithAlignment(passage, "stressMarks", ref, categories);
    const selected = speech.selectedOrAll(passage, { start: 0, end: passage.indexOf(" ") }, segments);
    const reader = speechEngine.forPassage(passage, ref, categories);
    assert.deepEqual(speech.prepareAzureHebrew(selected, reader).lexicon.map(entry => entry.phoneme), [expected]);
    assert.equal(speech.prepareAzureHebrew(passage, reader).lexicon[0].phoneme, expected);
  }
  checkPassage("כָּל־הָאָֽרֶץ׃", "Genesis 11:1", "Kol-ho-óretz:", ["kol.ho.ˈʔo.ʁet͡s"]);
  assert.equal(display.forPassage("בִּרְ֒קִֽיעַ").register, "prayer");
});

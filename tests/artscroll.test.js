const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const style = HebrewRulesets.all.find(ruleset => ruleset.id === "artscroll");
const siddur = "Siddur Ashkenaz, Shabbat, Friday Night Kiddush";

function checkPassage(hebrew, ref, expected, phonemes, tzere = "ei") {
  const display = new Transliterator(speech.rulesetForTzere(style, tzere));
  const marked = display.transliterateWithAlignment(hebrew, "stressMarks", ref).text;
  assert.equal(marked.normalize("NFC"), expected.normalize("NFC"), ref + " " + hebrew);
  const plain = display.transliterateWithAlignment(hebrew, "text", ref).text;
  assert.equal(marked.normalize("NFD").replace(/[\u0300\u0301]/gu, ""), plain.normalize("NFD"));
  const voice = new Transliterator(speech.speechRuleset(style, tzere)).forPassage(hebrew, ref);
  assert.deepEqual(speech.prepareAzureHebrew(hebrew, voice).lexicon.map(entry => entry.phoneme), phonemes);
}

test("only ArtScroll capitalizes the Ato reading of the divine pronoun", () => {
  for (const ruleset of HebrewRulesets.all) {
    const display = new Transliterator(ruleset);
    const artscroll = ruleset.id === "artscroll";
    for (const format of ["text", "stressMarks"]) {
      for (const [words, expected] of [
        ["בָּרוּךְ אַתָּה יְהֹוָה", artscroll ? "Ato" : "Atah"],
        ["בָּרוּךְ אַתֹּה יְהֹוָה", artscroll ? "atō" : "atoh"],
        ["בָּרוּךְ אַתָּה בָּעִיר", artscroll ? "ato" : "atah"]
      ]) {
        const { text } = display.transliterateWithAlignment(words, format, siddur);
        assert.equal(text.split(" ")[1].replace(/[\u0300\u0301]/gu, ""), expected, ruleset.name + " " + words);
      }
    }
  }
});

test("ArtScroll candle blessing uses the reviewed prayer syllables in print and IPA", () => {
  checkPassage("בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבָּת.",
    siddur, "Bóruch Áto Adōnóy Elōháynu mélech ho-ṓlom, ásher kidshónu b'mitzvṓsov v'tzivónu l'hádlik náyr shél shábos.",
    ["ˈbo.ʁux", "ˈa.to", "a.dou.ˈnoj", "e.lou.ˈhej.nu", "ˈme.lex", "ho.ˈʔou.lom", "ˈa.ʃeʁ",
      "kid.ˈʃo.nu", "be.mit͡s.ˈvou.sov", "ve.t͡si.ˈvo.nu", "le.ˈhad.lik", "ˈnejʁ", "ˈʃel", "ˈʃa.bos"]);
});

test("Genesis and siddur Kiddush use the source register even with identical pointing", () => {
  const opening = "וַיְכֻלּ֛וּ הַשָּׁמַ֥יִם";
  checkPassage(opening, siddur, "Vaychúlu hashomáyim", ["vaj.ˈxu.lu", "ha.ʃo.ˈma.jim"]);
  checkPassage(opening, "Genesis 2:1", "Vay'chulú hashomáyim", ["va.je.xu.ˈlu", "ha.ʃo.ˈma.jim"]);
  checkPassage("וְאָ֣הַבְתָּ֔", "Deuteronomy 6:5", "V'òhavtó", ["ve.ˌʔo.hav.ˈto"]);
  checkPassage("בָּרוּךְ אַתָּה יְהֹוָה", "I Chronicles 29:10", "Borúch Ató Adōnóy",
    ["bo.ˈʁux", "a.ˈto", "a.dou.ˈnoj"]);
  checkPassage("קָדְשְׁךָ מְקַדֵּשׁ הַשַּׁבָּת", siddur, "Kódsh'cho m'kádaysh hashábos",
    ["ˈkod.ʃe.xo", "me.ˈka.dejʃ", "ha.ˈʃa.bos"]);
  checkPassage("וַיְכַל אֱלֹהִים בַּיּוֹם הַשְּׁבִיעִי", siddur, "Vaychál Elōhím bayṓm hashví-i",
    ["vaj.ˈxal", "e.lou.ˈhim", "ba.ˈjoum", "haʃ.ˈvi.ʔi"]);
});

test("prayer stress respects prefixes, reduced vowels, contrastive endings and sacred readings", () => {
  checkPassage("הַיּוֹם מִכָּל שֶׁבָּא גְּבוּל אָמֵן אֲדוֹנָי אֱלֹהִים", siddur,
    "Hayṓm mikól shebó g'vúl omáyn Adōnóy Elōhím",
    ["ha.ˈjoum", "mi.ˈkol", "ʃe.ˈbo", "ge.ˈvul", "o.ˈmejn", "a.dou.ˈnoj", "e.lou.ˈhim"]);
  checkPassage("מַלְכָּה מַלְכָּהּ אִשָּׁה אִישָׁהּ", siddur, "Málko malkóh ísho ishóh",
    ["ˈmal.ko", "mal.ˈkoh", "ˈi.ʃo", "i.ˈʃoh"]);
  checkPassage("חב״ד רמב״ם רמב״ן", siddur, "Chabád rámbam rambán",
    ["xa.ˈbad", "ˈʁam.bam", "ʁam.ˈban"]);
  checkPassage("אֲדֹנָי יֱהֹוִה", siddur, "Adōnóy Elōhím", ["a.dou.ˈnoj", "e.lou.ˈhim"]);
});

test("plain tzerei obeys the spelling control and tzerei-yod keeps its glide", () => {
  checkPassage("נֵר אֱלֹהֵינוּ שְׁתֵּי", siddur, "Náyr Elōháynu shtáy", ["ˈnejʁ", "e.lou.ˈhej.nu", "ˈʃtej"]);
  checkPassage("נֵר אֱלֹהֵינוּ שְׁתֵּי", siddur, "Nér Elōháynu shtáy", ["ˈneʁ", "e.lou.ˈhej.nu", "ˈʃtej"], "e");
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

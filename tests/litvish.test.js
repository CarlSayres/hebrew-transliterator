const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const siddur = "Siddur Ashkenaz, Weekday, Shacharit, Mourner's Kaddish";

function check(hebrew, ref, expected, ipa, tzere = "e") {
  const style = HebrewRulesets.litvish;
  const display = new Transliterator(HebrewRulesets.withSpellingOptions(style, { tzere }));
  const marked = display.transliterateWithAlignment(hebrew, "stressMarks", ref).text;
  assert.equal(marked.normalize("NFC"), expected, hebrew);
  assert.equal(display.transliterateWithAlignment(hebrew, "text", ref).text,
    marked.replace(/[\u0300\u0301]/gu, ""), hebrew);
  const reader = new Transliterator(speech.speechRuleset(style, tzere)).forPassage(hebrew, ref);
  assert.deepEqual(speech.prepareAzureHebrew(hebrew, reader).lexicon.map(e => e.phoneme), ipa, hebrew);
}

test("Litvish reads each Kaddish verb from its own niqqud, with final prayer stress", () => {
  for (const [first, firstDisplay, firstIPA] of [
    ["יִתְגַּדַּל", "Yisgadál", "jis.ga.ˈdal"], ["יִתְגַּדֵּל", "Yisgadéyl", "jis.ga.ˈdejl"]
  ]) {
    for (const [second, secondDisplay, secondIPA] of [
      ["וְיִתְקַדַּשׁ", "v'yiskadásh", "ve.jis.ka.ˈdaʃ"],
      ["וְיִתְקַדֵּשׁ", "v'yiskadéysh", "ve.jis.ka.ˈdejʃ"]
    ]) {
      check(first + " " + second, siddur, firstDisplay + " " + secondDisplay, [firstIPA, secondIPA]);
    }
  }
});

test("the Litvish closing matches the reviewed listening sample, with either holam spelling", () => {
  for (const word of ["עֹשֶׂה", "עוֹשֶׂה"]) {
    check(word + " שָׁלוֹם בִּמְרוֹמָיו", siddur, "Éyse shóleym bimréymov",
      ["ˈej.se", "ˈʃo.lejm", "bim.ˈʁej.mov"]);
  }
  check("וּבִזְמַן יַעֲשֶׂה אָמֵן יְהֹוָה", siddur, "Uvizmán yá-ase oméyn Adeynóy",
    ["u.viz.ˈman", "ˈja.ʔa.se", "o.ˈmejn", "a.dej.ˈnoj"]);
});

test("Litvish distinguishes kamatz from holam and keeps its tzerei with either saved setting", () => {
  for (const tzere of ["e", "ei"]) {
    check("נֵר אֵל בֵּית כָּל כֹּל כּוֹל שַׁבָּת", siddur, "Néyr Éyl béys kól kéyl kéyl shábos",
      ["ˈnejʁ", "ˈejl", "ˈbejs", "ˈkol", "ˈkejl", "ˈkejl", "ˈʃa.bos"], tzere);
  }
});

test("Litvish follows biblical stress in Tanach and prayer stress in a siddur quotation", () => {
  const shalom = "שָׁלֽוֹם׃";
  check(shalom, "Numbers 6:26", "Sholéym:", ["ʃo.ˈlejm"]);
  check(shalom, siddur, "Shóleym:", ["ˈʃo.lejm"]);
  check("וְאָ֣הַבְתָּ֔", "Deuteronomy 6:5", "V'òhavtó", ["ve.ˌʔo.hav.ˈto"]);
  check("כָּל־הָאָֽרֶץ׃", "Genesis 11:1", "Kol-ho-óretz:", ["kol.ho.ˈʔo.ʁet͡s"]);
});

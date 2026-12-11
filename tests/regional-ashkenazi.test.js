const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const siddur = "Siddur Ashkenaz, Weekday";

function check(id, hebrew, ref, expected, ipa) {
  const style = HebrewRulesets[id];
  for (const tzere of ["e", "ei"]) {
    const tool = new Transliterator(HebrewRulesets.withSpellingOptions(style, { tzere }));
    assert.equal(tool.transliterateWithAlignment(hebrew, "stressMarks", ref).text.normalize("NFC"),
      expected, id + " " + hebrew);
    assert.equal(tool.transliterateWithAlignment(hebrew, "text", ref).text.normalize("NFD"),
      expected.normalize("NFD").replace(/[\u0300\u0301]/gu, ""), id + " without accents");
    const voice = new Transliterator(speech.speechRuleset(style, tzere)).forPassage(hebrew, ref);
    assert.deepEqual(speech.prepareAzureHebrew(hebrew, voice).lexicon.map(e => e.phoneme), ipa, id + " IPA");
  }
}

// Katz compares these same words in biblical reading and prayer recitation.
for (const [id, levTov, biblical, prayer, tzereIPA, holamIPA, shurukIPA] of [
  ["standardAshkenazi", "Léyv tóyv", "Malchús achashveyróysh", "Málchus achashvéyroysh", "ej", "oj", "u"],
  ["polish", "Láyv tóyv", "Malchís achashvayróysh", "Málchis achashváyroysh", "aj", "oj", "i"],
  ["ukrainian", "Léyv tóyv", "Malchís achashveyróysh", "Málchis achashvéyroysh", "ej", "oj", "i"],
  ["oldWestern", "Léyv tóuv", "Malchús achashveyróush", "Málchus achashvéyroush", "ej", "ou", "u"]
]) {
  test(id + " follows the regional vowels and distinguishes the two stress registers", () => {
    check(id, "לֵב טוֹב", siddur, levTov, ["ˈl" + tzereIPA + "v", "ˈt" + holamIPA + "v"]);
    check(id, "מַלְכוּת אֲחַשְׁוֵרוֹשׁ", "Esther 3:6", biblical,
      ["mal.ˈx" + shurukIPA + "s", "a.xaʃ.v" + tzereIPA + ".ˈʁ" + holamIPA + "ʃ"]);
    check(id, "מַלְכוּת אֲחַשְׁוֵרוֹשׁ", siddur, prayer,
      ["ˈmal.x" + shurukIPA + "s", "a.xaʃ.ˈv" + tzereIPA + ".ʁ" + holamIPA + "ʃ"]);
  });
}

for (const id of ["polish", "ukrainian"]) {
  test(id + " applies the Southern vowels before prayer stress shifts", () => {
    check(id, "חֶסֶד אֱמֶת מֶלֶךְ אָדָם אִשָּׁה אִישָׁהּ שַׁבָּת כָּל", siddur,
      "Chéysed émes méylech údom íshu ishó shábos kól",
      ["ˈxej.sed", "ˈe.mes", "ˈmej.lex", "ˈu.dom", "ˈi.ʃu", "i.ˈʃo", "ˈʃa.bos", "ˈkol"]);
    check(id, "גְּדֻלָּה גְּדוּלָה שָׁלוֹם", siddur, "G'dílu g'dílu shúloym",
      ["ge.ˈdi.lu", "ge.ˈdi.lu", "ˈʃu.lojm"]);
    check(id, "הַקָּדוֹשׁ בָּרוּךְ הוּא", siddur, "Hakúdoysh Búrich Hí",
      ["ha.ˈku.dojʃ", "ˈbu.ʁix", "ˈhi"]);
    const polish = id === "polish";
    check(id, "וּבְנֵי בֵּית אָמֵן יְהוָה", siddur,
      polish ? "Ivnáy báys umáyn Adoynóy" : "Ivnéy béys uméyn Adoynóy",
      [polish ? "iv.ˈnaj" : "iv.ˈnej", polish ? "ˈbajs" : "ˈbejs", polish ? "u.ˈmajn" : "u.ˈmejn", "a.doj.ˈnoj"]);
    check(id, "חֶסֶד־אֵל", "Psalms 52:3", polish ? "Cheysed-Áyl" : "Cheysed-Éyl",
      [polish ? "xej.sed.ˈʔajl" : "xej.sed.ˈʔejl"]);
  });
}

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const style = HebrewRulesets.rhodesli;
const display = new Transliterator(style);
const voice = new Transliterator(speech.speechRuleset(style, "e"));
const audio = text => speech.prepareAzureHebrew(text, voice);

test("Rhodesli Hallel matches the approved display, synthesis spelling and IPA", () => {
  const source = "הוֹדוּ לַיהוָה כִּי טוֹב, כִּי לְעוֹלָם חַסְדּוֹ. בָּרוּךְ הַבָּא בְּשֵׁם יְהוָה.";
  assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"),
    "Odú Ladonái ki tov, ki le-olám asdó. Barúkh abá be-shém Adonái.");
  assert.equal(display.transliterate(source), "Odu Ladonai ki tov, ki le-olam asdo. Barukh aba be-shem Adonai.");
  const result = audio(source);
  assert.equal(result.text, "אוֹדוּ לַאדֹנָי כִּי טוֹב, כִּי לְעוֹלָם אַסְדּוֹ. בָּרוּךְ אַבָּא בְּשֵׁם אֲדֹנָי.".normalize("NFC"));
  assert.deepEqual(result.lexicon.map(e => e.phoneme), [
    "o.ˈdu", "la.do.ˈnaj", "ki", "ˈtov", "le.o.ˈlam", "as.ˈdo", "ba.ˈʁux", "a.ˈba", "be.ˈʃem", "a.do.ˈnaj"
  ]);
});

test("pointing, cantillation, source selection and maqaf retain the Rhodesli readings", () => {
  const source = "הֹד֣וּ לַיהֹוָ֣ה כִּי־ט֑וֹב כִּ֖י לְעֹלָ֣ם חַסְדּֽוֹ׃";
  const aligned = display.transliterateWithAlignment(source, "stressMarks", "Psalms 118:1");
  assert.equal(aligned.text.normalize("NFC"), "Odú Ladonái ki-tov ki le-olám asdó:");
  assert.deepEqual(audio(source).lexicon.map(e => e.phoneme),
    ["o.ˈdu", "la.do.ˈnaj", "ki.ˈtov", "ki", "le.o.ˈlam", "as.ˈdo"]);
  const start = source.indexOf("חַ");
  const selected = speech.selectedOrAll(source, { start, end: source.length - 1 }, aligned.segments);
  assert.deepEqual(audio(selected).lexicon.map(e => e.phoneme), ["as.ˈdo"]);
  const joined = audio("כִּי־חַסְדוֹ").lexicon[0];
  assert.equal(joined.grapheme, "כִּיאַסְדוֹ".normalize("NFC"));
  assert.equal(joined.phoneme, "ki.as.ˈdo");
  for (const name of ["יְהוָה", "יי", "ה׳"]) assert.equal(audio(name).lexicon[0].phoneme, "a.do.ˈnaj");
});

test("vowel onset is limited to initial heh and the reviewed chet reading", () => {
  const words = "הוֹלֵךְ חֶסֶד מַלְכָּהּ";
  assert.equal(display.transliterate(words), "Olekh ḥesed malkaḣ");
  assert.deepEqual(audio(words).lexicon.map(e => e.phoneme), ["o.ˈlex", "ˈxe.sed", "mal.ˈkah"]);
  for (const source of ["הַבָּא אַבָּא", "אַבָּא הַבָּא"]) {
    const {text, lexicon} = audio(source);
    const words = text.split(" ");
    assert.equal(new Set(words).size, 2);
    assert.deepEqual(lexicon.map(entry => entry.grapheme), words);
    assert.deepEqual(lexicon.map(entry => entry.phoneme),
      source.startsWith("ה") ? ["a.ˈba", "ʔa.ˈba"] : ["ʔa.ˈba", "a.ˈba"]);
  }
  const alternate = new Transliterator(HebrewRulesets.withSpellingOptions(style, { khaf: "ch", chet: "kh", tzere: "ei" }));
  assert.equal(alternate.transliterate("בָּרוּךְ הַבָּא חַסְדּוֹ חֶסֶד בְּשֵׁם"), "Baruch aba asdo khesed be-shem");
});

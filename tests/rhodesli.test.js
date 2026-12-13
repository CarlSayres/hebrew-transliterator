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

test("heh is silent, but chet and khaf retain the user's spellings outside the Hallel exception", () => {
  const words = "הוֹלֵךְ חֶסֶד מַלְכָּהּ";
  assert.equal(display.transliterate(words), "Olekh ḥesed malka");
  assert.deepEqual(audio(words).lexicon.map(e => e.phoneme), ["o.ˈlex", "ˈxe.sed", "mal.ˈka"]);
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
  assert.equal(alternate.transliterate("אֱלֹהֶיךָ מִשְׁנֶה שְׁתֵּי"), "Eloecha mishne shte");
});

test("Psalm 95 keeps the vowels of prefixed Hu, the suffix -hu, and Eloheinu distinct", () => {
  const fifth = "אֲשֶׁר־ל֣וֹ הַ֭יָּם וְה֣וּא עָשָׂ֑הוּ וְ֝יַבֶּ֗שֶׁת יָדָ֥יו יָצָֽרוּ׃";
  const seventh = "כִּ֘י־ה֤וּא אֱלֹהֵ֗ינוּ וַאֲנַ֤חְנוּ עַ֣ם מַ֭רְעִיתוֹ וְצֹ֣אן יָד֑וֹ הַ֝יּ֗וֹם אִֽם־בְּקֹל֥וֹ תִשְׁמָֽעוּ׃";
  const aligned = display.transliterateWithAlignment(fifth, "stressMarks", "Psalms 95:5");
  assert.equal(aligned.text.normalize("NFC"), "Asher-lo ayám ve-Ú asá·u veyabéshet yadáv yatzáru:");
  assert.deepEqual(audio(fifth).lexicon.slice(2, 4).map(e => e.phoneme), ["ve.ˈu", "ʔa.ˈsa.u"]);
  const { sourceStart, sourceEnd } = aligned.segments.find(s => s.targetStart === aligned.text.indexOf("ve-"));
  const selected = speech.selectedOrAll(fifth, { start: sourceStart, end: sourceEnd }, aligned.segments);
  assert.equal(selected, "וְה֣וּא");
  assert.deepEqual(audio(selected).lexicon.map(e => e.phoneme), ["ve.ˈu"]);
  assert.match(display.transliterateWithStressMarks(seventh).normalize("NFC"), /^Kí-Ú Eloénu /u);
  assert.deepEqual(audio(seventh).lexicon.slice(0, 2).map(e => e.phoneme), ["ˌki.ˈu", "e.lo.ˈe.nu"]);
  assert.equal(display.transliterate("כִּי הוּא אֱלֹהֵינוּ"), "Ki U Eloenu");
  assert.equal(display.transliterate("מִי הוּא הָאִישׁ"), "Mi u a·ish");
});

test("Turkish divine names keep o and i separate and use plain tzere even in inherited readings", () => {
  const alternate = new Transliterator(speech.speechRuleset(style, "ei"));
  for (const word of ["אֱלֹהֵינוּ", "אֱלוֹהֵינוּ", "אֱלֺהֵינוּ", "אֱלהֵינוּ", "אֱלֹהֵנוּ", "אֱלוֹהֵנוּ", "אלהינו"]) {
    assert.equal(display.transliterateWithStressMarks(word).normalize("NFC"), "Eloénu", word);
    assert.equal(speech.prepareAzureHebrew(word, alternate).lexicon[0].phoneme, "e.lo.ˈe.nu", word);
  }
  for (const word of ["אֱלֹהִים", "אֱלוֹהִים", "אֱלֺהִים", "אֱלהִים"]) {
    assert.equal(display.transliterateWithStressMarks(word).normalize("NFC"), "Eloím", word);
    assert.equal(audio(word).lexicon[0].phoneme, "e.lo.ˈim", word);
  }
  assert.equal(display.transliterateWithStressMarks("אֲדֹנָי יהוה").normalize("NFC"), "Adonái Eloím");
  assert.equal(display.transliterateWithStressMarks("אֵין כֵּאלֹהֵינוּ").normalize("NFC"), "En Keloénu");
  assert.deepEqual(audio("וַֽיְהִ֖י הָֽיְתָ֖ה").lexicon.map(e => e.phoneme), ["ˌva.je.ˈi", "ˌa.je.ˈta"]);
});

test("mappiq keeps the furtive patach and neither adds h nor echoes a vowel in Kaddish", () => {
  for (const [source, marked, phonemes] of [
    ["שְׁמֵהּ שְׁמֵיהּ מַלְכוּתֵהּ פֻּרְקָנֵהּ מְשִׁיחֵהּ", "Shemé shemé malkhuté purkané meshiḥé",
      ["ʃe.ˈme", "ʃe.ˈme", "mal.xu.ˈte", "puʁ.ka.ˈne", "me.ʃi.ˈxe"]],
    ["יָהּ בָהּ לָהּ גָּבֹהַּ אֱ֭לוֹהַּ מַלְכָּהּ", "Ya va la gavóa Elóa malká",
      ["ˈja", "ˈva", "ˈla", "ga.ˈvo.a", "e.ˈlo.a", "mal.ˈka"]],
    ["הַלְלוּ־יָהּ", "Alelu-ya", ["a.le.lu.ˈja"]],
    ["יָהּ־לִי", "Ya-li", ["ja.ˈli"]]
  ]) {
    assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"), marked);
    const result = audio(source);
    assert.deepEqual(result.lexicon.map(e => e.phoneme), phonemes);
    assert.doesNotMatch(result.text, /ה\p{M}*ּ/u);
  }
  const pair = audio("מַלְכָּה מַלְכָּהּ");
  assert.equal(new Set(pair.text.split(" ")).size, 2);
  assert.deepEqual(pair.lexicon.map(e => e.grapheme), pair.text.split(" "));
  assert.deepEqual(pair.lexicon.map(e => e.phoneme), ["mal.ˈka", "mal.ˈka"]);
});

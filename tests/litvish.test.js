const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");
const prayers = require("./fixtures/prayers/litvish-stress.json");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const siddur = prayers.kaddish.ref;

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

test("the Haftarah prayer reading and the biblical accents put the beat on different syllables", () => {
  check("יִנְחֲלוּ וָעֶד", prayers.haftarah.ref, "Yinchálu vó-ed", ["jin.ˈxa.lu", "ˈvo.ʔed"]);
  check("יִנְחֲל֖וּ", "Numbers 18:23", "Yinchalú", ["jin.xa.ˈlu"]);
  check("וָעֶֽד׃", "Exodus 15:18", "Vo-éd:", ["vo.ˈʔed"]);
  // A reduced middle vowel alone does not predict either prayer reading.
  check("יַעֲשֶׂה יִנְחֲלוּ", siddur, "Yá-ase yinchálu", ["ˈja.ʔa.se", "jin.ˈxa.lu"]);
  const seif = new Transliterator(HebrewRulesets.artscroll);
  assert.equal(seif.transliterateWithAlignment("יִנְחֲלוּ וָעֶד", "stressMarks", prayers.haftarah.ref)
    .text.normalize("NFC"), "Yinchalú vo-éd");
});

test("the printed Kaddish can sound an extra sh’va while keeping the approved stress", () => {
  check("בְּעָלְ֒מָֽא וּלְעָלְ֒מֵי דְקוּדְשָׁא", siddur, "B'ól'mo ul-ól'mey d'kúd'sho",
    ["be.ˈʔo.le.mo", "ul.ˈʔo.le.mej", "de.ˈku.de.ʃo"]);
  check("בְּעָלְמָא וּלְעָלְמֵי דְּקֻדְשָׁא", siddur, "B'ólmo ul-ólmey d'kúdsho",
    ["be.ˈʔol.mo", "ul.ˈʔol.mej", "de.ˈkud.ʃo"]);
});

test("Litvish restores the imported Haftarah pointing, including a selected word", () => {
  check("מְשמֵּחַ שמְּחֵנוּ שֶׁלּא", prayers.haftarah.ref, "M'saméy-ach sam'chéynu sheléy",
    ["me.sa.ˈmej.ax", "sa.me.ˈxej.nu", "ʃe.ˈlej"]);
  const input = "יִנְחֲלוּ עוד אֲחֵרִים";
  const display = new Transliterator(HebrewRulesets.litvish);
  const { text, segments } = display.transliterateWithAlignment(input, "stressMarks", prayers.haftarah.ref);
  assert.equal(text.normalize("NFC"), "Yinchálu éyd achéyrim");
  assert.equal(display.unvocalizedWords(input).length, 0);
  const start = input.indexOf("עוד");
  const selected = speech.selectedOrAll(input, { start, end: start + "עוד".length }, segments);
  const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.litvish)).forPassage(input, prayers.haftarah.ref);
  assert.deepEqual(speech.prepareAzureHebrew(selected, voice).lexicon.map(e => e.phoneme), ["ˈejd"]);
  assert.equal(speech.prepareAzureHebrew("עוד", voice).text, "");
  assert.equal(display.transliterate("עוד"), "עוד");
});

// Each beat counts sounded syllables back from the end. A null means the
// reference left the word unaccented. Such words must still be displayed and spoken.
// Haftarah reference: Katz's miléyl transcription. Kaddish reference: the IPA
// score used for the approved six-part recording, including its repeated words.
for (const [name, prayer] of Object.entries(prayers)) {
  test(`Litvish ${name} preserves every displayed accent and the recorded primary beats`, () => {
    const input = prayer.passages.map(p => p.hebrew).join("\n");
    const display = new Transliterator(HebrewRulesets.litvish);
    const rendered = display.transliterateWithAlignment(input, "stressMarks", prayer.ref);
    assert.equal(rendered.text.normalize("NFC"), prayer.passages.map(p => p.display).join("\n"));

    const reader = new Transliterator(speech.speechRuleset(HebrewRulesets.litvish)).forPassage(input, prayer.ref);
    const prepared = speech.prepareAzureHebrew(input, reader);
    const phonemes = new Map(prepared.lexicon.map(e => [e.grapheme, e.phoneme]));
    const words = value => value.normalize("NFC").match(/[א-ת][א-ת\p{M}]*/gu);
    const sourceWords = words(input);
    const spokenWords = words(prepared.text);
    const beats = prayer.passages.flatMap(p => p.beats);
    assert.equal(sourceWords.length, beats.length);
    assert.equal(spokenWords.length, beats.length);
    spokenWords.forEach((word, index) => {
      const source = sourceWords[index].replace(/\p{M}/gu, "");
      assert.equal(word.replace(/\p{M}/gu, ""), source === "ה" ? "אדני" : source, `word ${index + 1}`);
      const ipa = phonemes.get(word);
      assert.ok(ipa, `Missing pronunciation for ${word}`);
      if (beats[index] === null) return;
      const syllables = ipa.split(".");
      assert.equal(syllables.filter(s => s.includes("ˈ")).length, 1, word);
      assert.ok(syllables.at(-beats[index])?.includes("ˈ"), `word ${index + 1}, ${word}: ${ipa}`);
    });
  });
}

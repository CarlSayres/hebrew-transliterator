const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const runtime = loadTransliterator();
const Transliterator = runtime.HebrewTransliterator.Transliterator;
const styles = runtime.HebrewRulesets.all.map(style => new Transliterator(style));
const voice = new Transliterator(speech.speechRuleset(runtime.HebrewRulesets.speechEnglish, "e"));
const spoken = input => speech.prepareAzureHebrew(input, voice);
const adonai = "אֲדֹנָי".normalize("NFC");
const elohim = "אֱלֹהִים".normalize("NFC");

test("atah uses ordinary capitalization when God addresses Noah and a capital in the blessing formula", () => {
  const genesis = "וַיֹּ֤אמֶר יְהֹוָה֙ לְנֹ֔חַ בֹּֽא־אַתָּ֥ה וְכׇל־בֵּיתְךָ֖";
  const formula = "בָּרוּךְ אַתָּה";
  for (const style of styles) {
    const aligned = style.transliterateWithAlignment(genesis, "stressMarks");
    const word = aligned.segments.find(s => genesis.slice(s.sourceStart, s.sourceEnd) === "אַתָּ֥ה");
    assert.equal(aligned.text.slice(word.targetStart, word.targetEnd).normalize("NFC"), "atáh");
    assert.match(style.transliterate("כִּי אַתָּה"), / atah$/u);
    assert.equal(style.transliterate("אַתָּה"), "Atah");
    assert.match(style.transliterate(formula), / Atah$/u);
    for (const name of ["יְהֹוָה", "ה׳", "יְיָ", "אֲדֹנָי"]) {
      assert.match(style.transliterate(formula + " " + name), / Atah Adonai$/u);
    }
    for (const continuation of ["בָּעִיר", "לַיהוָה", "אֲדֹנִי"]) {
      assert.match(style.transliterate(formula + " " + continuation), / atah /u);
    }
    const citiesAndFields = "בָּר֥וּךְ אַתָּ֖ה בָּעִ֑יר וּבָר֥וּךְ אַתָּ֖ה בַּשָּׂדֶֽה"; // Deuteronomy 28:3
    assert.deepEqual(style.transliterate(citiesAndFields).match(/\batah\b/giu), ["atah", "atah"]);
    const doubled = new Transliterator({
      ...style.ruleset, output: { ...style.ruleset.output, doubleDageshChazak: true }
    });
    assert.match(doubled.transliterate(genesis), /[- ]attah /u);
    assert.match(doubled.transliterate(formula + " ה׳"), / Attah Adonai$/u);
  }
  assert.equal(spoken("בֹּֽא־אַתָּ֥ה").lexicon[0].phoneme, "ˌbo.a.ˈta");
});

test("Ein Keloheinu capitalizes both pronouns in all five lines, including the standalone refrain", () => {
  const refrain = "אַתָּה הוּא אֱלהֵינוּ. אַתָּה הוּא אֲדונֵינוּ. אַתָּה הוּא מַלְכֵּנוּ. אַתָּה הוּא מושִׁיעֵנוּ. אַתָּה הוּא. שֶׁהִקְטִירוּ";
  for (const style of styles) {
    for (const format of ["text", "stressMarks"]) {
      const { text } = style.transliterateWithAlignment(refrain, format);
      assert.deepEqual(text.replace(/\u0301/gu, "").match(/\batah hu\b/giu), Array(5).fill("Atah Hu"));
    }
    for (const title of ["אֲדוֹנֵינוּ", "מַלְכֵּֽנוּ", "מוֹשִׁיעֵֽנוּ"]) {
      assert.match(style.transliterate("כִּי אַתָּה הוּא " + title), / Atah Hu /u);
    }
    assert.equal(style.transliterate("אַתָּה הוּא"), "Atah Hu");
  }
});

test("Atah Adonai, Atah Hu Adonai and Atah Eloheinu use capitals within a sentence", () => {
  for (const style of styles) {
    assert.match(style.transliterate("כִּֽי־אַתָּ֣ה אֲ֭דֹנָי ט֣וֹב"), /[- ]Atah Adonai /u); // Psalm 86:5
    for (const name of ["יְהֹוָה֮", "יְיָ", "ה׳", "אֲדֹנָי"]) {
      assert.match(style.transliterate("כִּי אַתָּה־ה֣וּא " + name), / Atah[- ]Hu Adonai$/u); // Nehemiah 9:6
      assert.match(style.transliterate("כִּי אַתָּה הוּא " + name), / Atah Hu Adonai$/u);
    }
    assert.match(style.transliterate("כִּי אַתָּה אֱלֹהֵינוּ"), / Atah Eloheinu$/u);
    assert.match(style.transliterate("כִּי אַתָּה הוּא הָאִישׁ"), / atah hu /u);
    assert.match(style.transliterate("כִּי אַתָּה הוּא׃ יְהֹוָה"), / atah hu: Adonai$/u);
  }
});

test("a pointed soft vet on the Name stays /v/ in the verse and in a selection", () => {
  for (const [printed, display, phoneme] of [
    ["בַֽיהֹוָ֖ה", "Vadonai", "va.do.ˈnaj"], // Isaiah 26:4, repeated in Neilah
    ["בַה׳", "Vadonai", "va.do.ˈnaj"], ["בַיי", "Vadonai", "va.do.ˈnaj"],
    ["בַּֽיהֹוָ֑ה", "Badonai", "ba.do.ˈnaj"], // Genesis 15:6
    ["בַּי״י", "Badonai", "ba.do.ˈnaj"], ["ביהוה", "Badonai", "ba.do.ˈnaj"]
  ]) {
    const line = "בִּטְחוּ " + printed + " עֲדֵי עַד";
    for (const engine of styles) {
      const aligned = engine.transliterateWithAlignment(line, "stressMarks");
      const word = aligned.segments[1];
      assert.equal(aligned.text.slice(word.targetStart, word.targetEnd), display);
      assert.equal(line.slice(word.sourceStart, word.sourceEnd), printed);
      assert.equal(spoken(speech.sourceForTargetSelection(line, aligned.segments,
        { start: word.targetStart, end: word.targetEnd })).lexicon[0].phoneme, phoneme);
    }
    assert.equal(spoken(line).lexicon.find(e => e.phoneme.endsWith("do.ˈnaj")).phoneme, phoneme);
  }
});

test("Adonai paired with the tetragrammaton reads Adonai Elohim in both written orders", () => {
  for (const source of [
    "אֲדֹנָ֤י יֱהֹוִה֙", // Genesis 15:2
    "יֱהֹוִ֤ה אֲדֹנָי֙", // Habakkuk 3:19
    "אדני יהוה", "יהוה אדני", "י״י אֲדֹנָי", "אֲדֹנָי ה׳"
  ]) {
    for (const t of styles) {
      const aligned = t.transliterateWithAlignment(source);
      assert.equal(aligned.text, "Adonai Elohim", source);
      assert.equal(t.transliterateWithStressMarks(source), aligned.text, source);
      const [first, second] = aligned.segments;
      const selected = (segment) => ({
        start: segment.targetStart, end: segment.targetEnd
      });
      assert.equal(spoken(speech.sourceForTargetSelection(source, aligned.segments, selected(first))).text, adonai);
      const hebrew = speech.selectedOrAll(source, { start: second.sourceStart, end: second.sourceEnd }, aligned.segments);
      assert.equal(spoken(hebrew).text, elohim);
      assert.equal(spoken(speech.sourceForTargetSelection(source, aligned.segments, selected(second))).text, elohim);
    }
    assert.equal(spoken(source).text, adonai + " " + elohim);
    assert.deepEqual(spoken(source).lexicon.map(entry => entry.phoneme), ["a.do.ˈnaj", "e.lo.ˈhim"]);
  }
  assert.equal(styles[1].transliterate("אֲדֹנָי־יהוה"), "Adonai Elohim");
  assert.equal(spoken("אֲדֹנָי־יהוה").text, adonai + elohim);
  assert.equal(spoken("יֱהֹוִה").text, elohim);
  assert.equal(styles[1].transliterate("וְלֵיהֹוִ֥ה אֲדֹנָ֑י"), "V'ladonai Elohim");
});

test("the repeated Name in Exodus 34:6 and the secular adoni remain distinct", () => {
  const excerpt = "יְהֹוָ֣ה ׀ יְהֹוָ֔ה אֵ֥ל"; // Exodus 34:6, the Thirteen Attributes
  for (const t of styles) {
    const name = t.ruleset.vowels.tzere === "ei" ? "Eil" : "El";
    assert.equal(t.transliterate(excerpt).replace(/\s+/gu, " "), "Adonai Adonai " + name);
    assert.equal(t.transliterate("אֲדֹנָי אֲדֹנָי"), "Adonai Adonai");
    assert.doesNotMatch(t.transliterate("יְהֹוָה֙ אֲדֹנִ֣י"), /Elohim/); // 1 Samuel 25:28
  }
  assert.equal(spoken(excerpt).text, adonai + " " + adonai + " " + "אֵ֥ל".normalize("NFC"));
  assert.equal(spoken("ה׳ ה׳").text, adonai + " " + adonai);
  assert.doesNotMatch(spoken("יְהֹוָה֙ אֲדֹנִ֣י").text, /אֱל/u);
});

test("stacked prefixes keep the reading of the Name, while an interrogative he stays ha", () => {
  for (const [input, levShalem, ipa] of [
    ["וּבַיהֹוָ֥ה", "U-vadonai", "u.va.do.ˈnaj"], // Psalm 26:1
    ["וּבַה׳", "U-vadonai", "u.va.do.ˈnaj"],
    ["וְלַֽיהוָ֖ה", "V'ladonai", "ve.la.do.ˈnaj"], // Joshua 22:24
    ["הַֽיהֹוָה֙", "Ha-Adonai", "ha.ʔa.do.ˈnaj"], // Jeremiah 8:19
    ["הַ", "Ha", "ˈha"], ["הֲ", "Ha", "ˈha"]
  ]) {
    assert.equal(styles[1].transliterate(input), levShalem);
    assert.equal(spoken(input).lexicon[0].phoneme, ipa);
    assert.equal(styles[1].unvocalizedWords(input).length, 0);
  }
  const ha = spoken("הַ לְיְהֹוָה֙").lexicon.map(entry => entry.phoneme); // Deuteronomy 32:6
  assert.deepEqual(ha, ["ˈha", "la.do.ˈnaj"]);
  assert.equal(spoken("ה").text, adonai);
});

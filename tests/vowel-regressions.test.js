const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const runtime = loadTransliterator();
const { Transliterator } = runtime.HebrewTransliterator;
const styles = runtime.HebrewRulesets.all.map(style => new Transliterator(style));
const speechEngine = new Transliterator(speech.speechRuleset(runtime.HebrewRulesets.speechEnglish, "e"));
const ipa = word => speech.prepareAzureHebrew(word, speechEngine).lexicon[0].phoneme;

test("initial shuruk before a pointed consonantal vav keeps its u sound", () => {
  for (const [word, expected] of [["וּוִדּוּי", "u.vi.ˈduj"], ["וּוִדּוּיָיו", "u.vi.du.ˈjav"]]) {
    assert.equal(ipa(word), expected);
    for (const style of styles) assert.match(style.transliterate(word), /^U-?viduy/u);
  }
  assert.equal(ipa("הַוּוֹת"), "ha.ˈvot");
  assert.equal(ipa("וּלְצַוּ֣וֹת"), "ul.t͡sa.ˈvot");
});

test("reviewed kamatz before sh'va in prayers, Esther and Jeremiah stays gadol", () => {
  for (const [word, expected] of [
    ["דָּרְשָׁה", "da.ʁe.ˈʃa"], ["מָשְׁלוּ", "ma.ʃe.ˈlu"],
    ["תִּכָּנְסִי", "ti.ka.ne.ˈsi"], ["יִנָּתְנוּ", "ji.nat.ˈnu"],
    ["עָוְתָ֖ה", "ʔa.ve.ˈta"], ["וְרָוְתָ֖ה", "ve.ʁa.ve.ˈta"]
  ]) {
    assert.equal(ipa(word), expected, word);
    for (const style of styles) {
      const rendered = style.transliterate(word).toLowerCase();
      assert.ok(rendered.includes("a") && !rendered.includes("o"), word + " " + rendered);
    }
  }
  assert.equal(ipa("חָכְמָה"), "xox.ˈma");
  assert.equal(ipa("מִצְרָיְמָה"), "mit͡s.ʁaj.ˈma");
});

test("ordinary and explicit kamatz katan agree in attested words and their suffixes", () => {
  for (const [ordinary, marked, expected] of [
    ["לִשְׁמָרְךָ֖", "לִשְׁמׇרְךָ֖", "liʃ.moʁ.ˈxa"],
    ["פָּקְדִ֔י", "פׇּקְדִ֔י", "pok.ˈdi"],
    ["אֶֽעֱזָבְךָ֔", "אֶֽעֱזׇבְךָ֔", "ʔe.ʔe.zov.ˈxa"]
  ]) {
    for (const style of styles) assert.equal(style.transliterate(ordinary), style.transliterate(marked));
    assert.equal(ipa(ordinary), expected);
    assert.equal(ipa(marked), expected);
  }
});

test("mixed kamatz readings use the written accent or the surrounding words", () => {
  const lev = new Transliterator(runtime.HebrewRulesets.levShalem);
  for (const [word, expected] of [
    ["קָרְבָ֣ה", "Korvah"], ["קָֽרְבָ֣ה", "Kar'vah"],
    ["הָרְגֵ֤נִי", "Horgeini"], ["הָרְגֵֽנִי", "Har'geini"],
    ["אַחֲרֵי אָכְלָ֥ה", "Aḥarei okhlah"], ["אָכְלָ֥ה", "Akhlah"],
    ["וַיָּ֨מָד֙ אֶת", "Vayamod et"], ["וַיָּ֙מָד֙ אֵ֣ל", "Vayamad El"],
    ["כְּתָב", "K'tav"], ["כְּתָֽב־הַדָּת", "K'tav ha-dat"]
  ]) assert.equal(lev.transliterate(word), expected, word);
  const phrase = "אַחֲרֵי אָכְלָ֥ה";
  const { segments } = lev.transliterateWithAlignment(phrase);
  const last = segments.at(-1);
  const selected = speech.sourceForTargetSelection(phrase, segments, { start: last.targetStart, end: last.targetEnd });
  assert.equal(ipa(selected), "ʔox.ˈla");
});

test("double-pointed biblical Jerusalem supplies the same syllables and accents as the explicit yod", () => {
  for (const [source, plene] of [
    ["יְרוּשָׁלָֽ\u034fִם", "יְרוּשָׁלָֽיִם"],     // Psalm 122:2
    ["יְרוּשָׁלַ֖\u034fִם", "יְרוּשָׁלַ֖יִם"],     // Daniel 1:1
    ["וּמִירוּשָׁלִַ֖ם", "וּמִירוּשָׁלַ֖יִם"]     // Amos 1:2 without CGJ
  ]) {
    for (const style of styles) {
      assert.match(style.transliterate(source), /layim$/u);
      assert.equal(style.transliterateWithStressMarks(source), style.transliterateWithStressMarks(plene));
      const aligned = style.transliterateWithAlignment(source);
      assert.equal(aligned.segments[0].sourceEnd, source.length);
    }
    assert.equal(ipa(source), ipa(plene));
    assert.match(ipa(source), /ˈla\.jim$/u);
  }
  assert.match(styles[0].transliterate("יְרוּשְׁלֶם"), /lem$/u); // Aramaic Ezra 7:14
});

test("holam-vav preserves a previous vowel and consonantal vav", () => {
  for (const [source, control] of [
    ["עָוֹן", "עָוֺן"], ["עֲוֹנוֹת", "עֲוֺנוֹת"], ["מִצְוֹתָיו", "מִצְוֺתָיו"],
    ["מֵאוֹת֙", "מֵאֹת֙"], ["מֵאוֹר", "מֵאֹר"], ["נֵאוֹת", "נֵאֹת"]
  ]) {
    for (const style of styles) {
      assert.equal(style.transliterateWithAllStressMarks(source), style.transliterateWithAllStressMarks(control));
    }
    assert.equal(ipa(source), ipa(control));
  }
  assert.equal(ipa("מֵאוֹת֙"), "me.ˈʔot");
  assert.equal(ipa("עָוֹן"), "ʔa.ˈvon");
  assert.equal(styles[0].transliterate("וּלְצַוּ֣וֹת"), "Ul·tzavot");
  assert.equal(ipa("וּלְצַוּ֣וֹת"), "ul.t͡sa.ˈvot");
  assert.equal(styles[0].transliterate("הַוּ֥וֹת"), "Havot");
  assert.equal(ipa("גּוֹזֵר"), "go.ˈzeʁ");
  assert.equal(styles[0].transliterate("עֲשׂוֹת"), "Asot");
});

test("final yod-vav preserves a yod with its own vowel", () => {
  for (const [source, plene] of [
    ["לְחָיָו֙", "לְחָיָי֙ו"], ["וּפְדוּיָו֙", "וּפְדוּיָי֙ו"], ["מִדָּלְיָ֔ו", "מִדָּלְיָ֔יו"]
  ]) {
    for (const style of styles) {
      assert.match(style.transliterate(source), /yav$/u);
      assert.equal(style.transliterate(source), style.transliterate(plene));
    }
    assert.match(ipa(source), /ˈjav$/u);
  }
  for (const style of styles) {
    assert.equal(style.transliterate("זִיו"), "Ziv");
    assert.equal(style.transliterate("עָלָיו"), "Alav");
  }
});

test("Daniel's attested zīwōhī keeps its consonantal vav with either holam spelling", () => {
  for (const [source, expected] of [
    ["זִיוֹ֣הִי", "zi.ˈvo.hi"], ["וְזִיוֹ֖הִי", "ve.zi.ˈvo.hi"]
  ]) {
    const mam = source.replace("ֹ", "ֺ");
    for (const style of styles) {
      assert.equal(style.transliterateWithStressMarks(source), style.transliterateWithStressMarks(mam));
      assert.match(style.transliterate(source), /zivohi$/iu);
    }
    assert.equal(ipa(source), expected);
    assert.equal(ipa(mam), expected);
    assert.equal(ipa(source.replace(/[\u0591-\u05ae]/gu, "")), expected);
  }
  // Ordinary holam-vav after a yod can also spell yo, as in arayot.
  assert.match(styles[0].transliterate("אֲרָיוֹת"), /ayot$/u);
});

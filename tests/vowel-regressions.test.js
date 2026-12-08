const test = require("node:test");
const assert = require("node:assert/strict");
const { establishedStyles, loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const runtime = loadTransliterator();
const { Transliterator } = runtime.HebrewTransliterator;
const styles = establishedStyles(runtime.HebrewRulesets).map(style => new Transliterator(style));
const modernSefardiEngine = new Transliterator(runtime.HebrewRulesets.modernSefardi);
const speechEngine = new Transliterator(speech.speechRuleset(runtime.HebrewRulesets.speechEnglish, "e"));
const ipa = word => speech.prepareAzureHebrew(word, speechEngine).lexicon[0].phoneme;

test("Joshua 3:16 reads both seas as yam, including yam joined by maqaf", () => {
  const verse = "וַיַּֽעַמְד֡וּ הַמַּ֩יִם֩ הַיֹּרְדִ֨ים מִלְמַ֜עְלָה קָ֣מוּ נֵד־אֶחָ֗ד הַרְחֵ֨ק מְאֹ֜ד (באדם) [מֵֽאָדָ֤ם] הָעִיר֙ אֲשֶׁר֙ מִצַּ֣ד צָֽרְתָ֔ן וְהַיֹּרְדִ֗ים עַ֣ל יָ֧ם הָעֲרָבָ֛ה יָם־הַמֶּ֖לַח תַּ֣מּוּ נִכְרָ֑תוּ וְהָעָ֥ם עָבְר֖וּ נֶ֥גֶד יְרִיחֽוֹ׃";
  for (const style of styles) {
    for (const format of ["text", "stressMarks"]) {
      const result = style.transliterateWithAlignment(verse, format, "Joshua 3:16");
      const seas = Array.from(result.segments)
        .filter(s => ["יָ֧ם", "יָם"].includes(verse.slice(s.sourceStart, s.sourceEnd)))
        .map(s => result.text.slice(s.targetStart, s.targetEnd).normalize("NFD").replace(/\u0301/gu, ""));
      assert.deepEqual(seas, ["yam", "yam"]);
      const above = result.segments.find(s => verse.slice(s.sourceStart, s.sourceEnd) === "מִלְמַ֜עְלָה");
      assert.equal(result.text.slice(above.targetStart, above.targetEnd).normalize("NFC"),
        format === "text" ? "milmalah" : "milmálah");
    }
  }
  const lexicon = speech.prepareAzureHebrew(verse, speechEngine).lexicon;
  for (const [word, sound] of [["יָ֧ם", "ˈjam"], ["יָםהַמֶּ֖לַח", "jam.ha.ˈme.lax"], ["מִלְמַ֜עְלָה", "mil.ˈmaʔ.la"]]) {
    const entry = lexicon.find(e => e.grapheme.normalize("NFD") === word.normalize("NFD"));
    assert.equal(entry?.phoneme, sound);
  }
});

test("the first lamed of milmalah closes mil across pointings", () => {
  assert.equal(ipa("מִלְמַעְלָה"), "mil.ˈmaʔ.la");
  assert.equal(ipa("וּמִלְמַ֗עְלָה"), "u.mil.ˈmaʔ.la");
  assert.equal(ipa("מִלְמָ֑עְלָה"), "mil.ˈma.ʔe.la"); // Joshua 3:13, kamatz under mem
  assert.equal(ipa("מִלְּמַטָּה֒"), "mi.le.ma.ˈta"); // Exodus 26:24, dagesh in lamed
});

test("the participle hasam keeps gadol before maqaf in both Psalms", () => {
  for (const [phrase, rest] of [["הַשָּׂם־עָבִ֥ים", "ʔa.ˈvim"], ["הַשָּׂם־גְּבוּלֵ֥ךְ", "ge.vu.ˈlex"]]) {
    for (const style of styles) assert.match(style.transliterate(phrase), /^Ha-?sam[ -]/u);
    assert.equal(ipa(phrase), "ha.sam." + rest);
  }
  for (const spelling of ["וַיָּ֥קָם", "וַיָּ֥קׇם"]) assert.equal(ipa(spelling), "va.ˈja.kom");
  assert.equal(ipa("הַשׇּׂם־עָבִים"), "ha.som.ʔa.ˈvim");
});

test("maqaf preserves am, kol with either kamatz spelling, and yom with holam", () => {
  for (const [input, display, sound] of [
    ["עָם־רָב", ["Am", "rav"], "ʔam.ˈʁav"],
    ["לָעָם־הַזֶּה", ["Laam", "hazeh"], "la.ʔam.ha.ˈze"],
    ["הָעָם־הַזֶּה", ["Haam", "hazeh"], "ha.ʔam.ha.ˈze"],
    ["הַיָּם־הַגָּדוֹל", ["Hayam", "hagadol"], "ha.jam.ha.ga.ˈdol"],
    ["כָּל־הָעָם", ["Kol", "haam"], "kol.ha.ˈʔam"],
    ["כׇּל־הָעָם", ["Kol", "haam"], "kol.ha.ˈʔam"],
    ["יוֹם־טוֹב", ["Yom", "tov"], "jom.ˈtov"]
  ]) {
    for (const style of styles) {
      const result = style.transliterateWithAlignment(input);
      const words = Array.from(result.segments, s => result.text.slice(s.targetStart, s.targetEnd).replace(/[·-]/gu, ""));
      assert.deepEqual(words, display, input);
    }
    assert.equal(ipa(input), sound, input);
  }
});

test("Ha Lachma Anya reads both occurrences of hashata with an initial a in display and audio", () => {
  const word = "הָשַּׁתָּא";
  const line = word + " הָכָא, לְשָׁנָה הַבָּאָה בְּאַרְעָא דְיִשְׂרָאֵל. " + word + " עַבְדֵי";
  for (const style of styles) {
    assert.deepEqual(style.transliterate(line).match(/\bHashata\b/gu), ["Hashata", "Hashata"]);
    assert.equal(style.transliterate("הָשַׁתָּא"), "Hashata"); // edition without the dagesh in shin
  }
  assert.equal(ipa(word), "ha.ʃa.ˈta");
  const entry = speech.prepareAzureHebrew(line, speechEngine).lexicon.find(e => e.grapheme.normalize("NFC") === word.normalize("NFC"));
  assert.equal(entry?.phoneme, "ha.ʃa.ˈta");
  assert.equal(ipa("הׇשַּׁתָּא"), "ho.ʃa.ˈta"); // an explicitly marked katan still wins
});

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
    ["אֶֽעֱזָבְךָ֔", "אֶֽעֱזׇבְךָ֔", "ˌʔe.ʔe.zov.ˈxa"]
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
    ["וַיָּ֨מָד֙ אֶת", "Vayamod et"], ["וַיָּ֙מָד֙ אֵ֣ל", "Vayamad Eil"],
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
  assert.match(modernSefardiEngine.transliterate("יְרוּשְׁלֶם"), /lem$/u); // Aramaic Ezra 7:14
});

test("prayer editions with the hiriq on Jerusalem's final mem preserve the ayim ending", () => {
  for (const [source, expanded] of [
    ["יְהוּדָה וִירוּשָׁלָֽםִ", "יְהוּדָה וִירוּשָׁלָֽיִם"], // Malachi 3:4
    ["בְּנוֹת יְרֽוּשָׁלַ֨םִ֙", "בְּנוֹת יְרֽוּשָׁלַ֨יִם֙"], // Song 2:7
    ["מִבְּנוֹת־יְרֽוּשָׁלָֽםִ", "מִבְּנוֹת־יְרֽוּשָׁלָֽיִם"], // Song 3:10
    ["לֵב יְרוּשָׁלם", "לֵב יְרוּשָׁלַיִם"] // Isaiah 40:2 in Perek Shirah
  ]) {
    for (const style of styles) {
      assert.equal(style.transliterateWithAllStressMarks(source), style.transliterateWithAllStressMarks(expanded));
      assert.equal(style.transliterateWithAlignment(source).segments.at(-1).sourceEnd, source.length);
    }
    const phonemes = phrase => speech.prepareAzureHebrew(phrase, speechEngine).lexicon.map(w => w.phoneme);
    assert.deepEqual(phonemes(source), phonemes(expanded));
    assert.match(phonemes(source).at(-1), /ˈla\.jim$/u);
  }
  assert.equal(ipa("יְרֽוּשָׁלִָם"), "je.ʁu.ʃa.ˈla.jim"); // Psalm 128:5, early meteg
  assert.match(ipa("יְרוּשְׁלֶם"), /lem$/u); // Aramaic
});

test("prayer quotations with ordinary kamatz follow the attested katan and stress", () => {
  for (const [source, marked, expected] of [
    ["אֶבְחָנְ֒ךָ עַל", "אֶבְחׇנְ֒ךָ עַל", "ʔev.xon.ˈxa"], // Psalm 81:8
    ["שָׁפְ֒טָה הָאָרֶץ", "שׇׁפְ֒טָה הָאָרֶץ", "ʃof.ˈta"], // Psalm 82:8
    ["וַיָּגָר שָׁם", "וַיָּ֥גׇר שָׁם", "va.ˈja.goʁ"], // Deuteronomy 26:5
    ["וַיָּרָץ לִקְרָאתָם", "וַיָּ֤רׇץ לִקְרָאתָם", "va.ˈja.ʁot͡s"], // Genesis 18:2
    ["וַיָּקָץ מוֹאָב", "וַיָּ֣קׇץ מוֹאָב", "va.ˈja.kot͡s"] // Numbers 22:3
  ]) {
    for (const style of styles) {
      assert.equal(style.transliterateWithStressMarks(source), style.transliterateWithStressMarks(marked));
      const { segments } = style.transliterateWithAlignment(source);
      const word = segments[0];
      const selected = speech.sourceForTargetSelection(source, segments, {start: word.targetStart, end: word.targetEnd});
      assert.equal(ipa(selected), expected);
    }
    assert.equal(ipa(source), expected);
  }
  assert.equal(ipa("וַיָּקָץ בְּיִשְׂרָאֵל"), "va.ˈja.kat͡s"); // 1 Kings 11:25
  assert.match(ipa("וַיָּגָֽר"), /gaʁ$/u); // explicit accent on the final kamatz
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
  assert.equal(modernSefardiEngine.transliterate("וּלְצַוּ֣וֹת"), "Ul·tzavot");
  assert.equal(ipa("וּלְצַוּ֣וֹת"), "ul.t͡sa.ˈvot");
  assert.equal(modernSefardiEngine.transliterate("הַוּ֥וֹת"), "Havot");
  assert.equal(ipa("גּוֹזֵר"), "go.ˈzeʁ");
  assert.equal(modernSefardiEngine.transliterate("עֲשׂוֹת"), "Asot");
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
  assert.match(modernSefardiEngine.transliterate("אֲרָיוֹת"), /ayot$/u);
});

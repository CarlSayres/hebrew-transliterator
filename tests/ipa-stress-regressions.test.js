const assert = require("node:assert/strict");
const test = require("node:test");
const speech = require("../site/speech");
const { loadTransliterator } = require("../scripts/genesis-audit");

const { HebrewTransliterator, HebrewRulesets } = loadTransliterator();
const audio = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, "e"));
const ipa = text => speech.prepareAzureHebrew(text, audio).lexicon.map(entry => entry.phoneme);

test("Tashlich's vav + zero-width joiner + holam stays one word in display, selection and speech", () => {
  const words = ["עָו\u200dֹן", "עֲו\u200dֹנֹתֵֽינוּ", "מִצְו\u200dֹתֶיךָ", "עֲו\u200dֹנוֹת", "עֲו\u200dֹנוֹתָיו"];
  for (const word of words) {
    const standard = word.replace("ו\u200dֹ", "וֺ");
    for (const style of HebrewRulesets.all) {
      const display = new HebrewTransliterator.Transliterator(style);
      const source = `נֹשֵׂא ${word}: שָׁלוֹם`;
      const { text, segments } = display.transliterateWithAlignment(source);
      assert.equal(text, display.transliterate(source.replace(word, standard)));
      assert.deepEqual(Array.from(segments, s => source.slice(s.sourceStart, s.sourceEnd)),
        ["נֹשֵׂא", word, "שָׁלוֹם"]);
      const selected = speech.sourceForTargetSelection(source, segments,
        { start: segments[1].targetStart, end: segments[1].targetEnd });
      assert.deepEqual(ipa(selected), ipa(standard));
      assert.equal(display.unvocalizedWords(source).length, 0);
    }
    assert.deepEqual(speech.prepareAzureHebrew(word, audio), speech.prepareAzureHebrew(standard, audio));
  }
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.mishkanTefilah);
  assert.equal(display.transliterate("מִי אֵל כָּמֽוֹךָ: נֹשֵׂא עָו\u200dֹן:"), "Mi El kamocha: Nosei avon:");
  assert.deepEqual(ipa(words[0]), ["ʔa.ˈvon"]);
  assert.deepEqual(ipa("אוֹר"), ["ˈʔoʁ"]);
  assert.equal(display.transliterate("👩‍🏫"), "👩‍🏫");
});

test("IPA preserves consonant identities across Hebrew letters", () => {
  for (const [word, expected] of [
    ["וַיַּקְהֵ֣ל", "va.jak.ˈhel"], // Exodus 35:1: qof + he
    ["יִשְׂחָ֔ק", "jis.ˈxak"], // Amos 7:9: sin + chet
    ["פַּתְשֶׁ֣גֶן", "pat.ˈʃe.gen"], // Esther 3:14: tav + shin
    ["שָׁלוֹם", "ʃa.ˈlom"], ["צַו", "ˈt͡sav"], ["לָךְ", "ˈlax"]
  ]) {
    assert.deepEqual(ipa(word), [expected], word);
  }
});

test("unaccented common words use attested lexical stress; explicit accents take precedence", () => {
  for (const [word, accented, expected] of [
    ["מֶלֶךְ", "מֶ֣לֶךְ", "ˈme.lex"],
    ["חֶסֶד", "חֶ֖סֶד", "ˈxe.sed"],
    ["בֹּקֶר", "בֹּ֔קֶר", "ˈbo.keʁ"],
    ["אֲנַחְנוּ", "אֲנַ֨חְנוּ", "ʔa.ˈnax.nu"],
    ["יְרוּשָׁלַיִם", "יְרוּשָׁלַ֖יִם", "je.ʁu.ʃa.ˈla.jim"]
  ]) {
    assert.deepEqual(ipa(word), [expected]);
    assert.deepEqual(ipa(word), ipa(accented));
  }
  assert.deepEqual(ipa("מֶלֶ֣ךְ"), ["me.ˈlex"]);
});

test("lone dehi leaves lexical stress and congregational shva intact", () => {
  for (const [word, expected] of [
    ["אֲ֭נִי", "ʔa.ˈni"], ["הַ֭מֶּלֶךְ", "ha.ˈme.lex"], ["מִ֭צְרַיִם", "mit͡s.ˈʁa.jim"],
    ["יְ֭רוּשָׁלָ͏ִם", "je.ʁu.ʃa.ˈla.jim"], ["וּ֭שְׁמַע", "uʃ.ˈma"],
    ["פִּֽ֭ינְחָס", "pi.ne.ˈxas"], ["מִ֭צְוֹתֶיךָ", "mit͡s.vo.ˈte.xa"],
    ["עֵ֭ינֵינוּ", "ʔej.ˈnej.nu"], ["יְ֭רַנֵּנוּ", "je.ʁa.ˈne.nu"]
  ]) assert.deepEqual(ipa(word), [expected], word);
  assert.deepEqual(ipa("הַ֭מֶּלֶ֭ךְ"), ["ha.me.ˈlex"]); // A second dehi is a stress helper.
  assert.deepEqual(ipa("עֵ֭ינֵינוּ֣"), ["ʔej.nej.ˈnu"]);
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  assert.equal(display.transliterateWithStressMarks("עֵ֭ינֵינוּ"), display.transliterateWithStressMarks("עֵינֵינוּ"));
});

test("a final consonant after quiescent alef closes the preceding syllable", () => {
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  for (const [word, latin, expected] of [
    ["חַטָּאת֙", "Ḥatat", "xa.ˈtat"], ["צַוָּ֖אר", "Tzavar", "t͡sa.ˈvaʁ"],
    ["דָּ֖אג", "Dag", "ˈdag"], ["רָֽאשׁ", "Rash", "ˈʁaʃ"]
  ]) {
    assert.equal(display.transliterate(word), latin);
    assert.deepEqual(ipa(word), [expected]);
  }
  assert.deepEqual(ipa("עַד־צַוָּ֖אר"), ["ʔad.t͡sa.ˈvaʁ"]);
  assert.equal(display.transliterate("לִקְרָאתוֹ"), "Likra·to");
  assert.equal(speech.ipaFromTransliteration("ḥatá·t"), "xa.ˈtat");
  assert.equal(speech.ipaFromTransliteration("t"), "");
});

test("the WLC kadma-shaped pashta helper and the MAM repeated pashta locate the same stress", () => {
  assert.deepEqual(ipa("וּפָקְדֵ֨נִי֙"), ["u.fok.ˈde.ni"]);
  assert.deepEqual(ipa("וּפָקְדֵ֨נִי֙"), ipa("וּפׇקְדֵ֙נִי֙")); // Jeremiah 15:15
  assert.deepEqual(ipa("וַיָּ֨מָד֙ אֶת"), ["va.ˈja.mod", "ˈʔet"]);
  assert.deepEqual(ipa("לְךָ֨־שָׁלוֹם֙"), ["le.xa.ʃa.ˈlom"]);
});

test("verse-final silluq outranks earlier meteg, including in maqaf groups", () => {
  for (const [verseFinal, expected] of [
    ["יִֽהְיֽוּ׃", "jih.ˈju"], ["וִֽחְיֽוּ׃", "vix.ˈju"], ["אֶת־יִֽהְיֽוּ׃", "ʔet.jih.ˈju"]
  ]) {
    assert.deepEqual(ipa(verseFinal), [expected]);
    assert.match(audio.transliterateWithAllStressMarks(verseFinal, { primaryOnly: true }), /u\u0301:$/u);
  }
  // Outside a verse ending, keep the established meteg interpretation.
  assert.deepEqual(ipa("יִֽהְיֽוּ"), ["ˈjih.ju"]);
});

test("identical medial and verse-final spellings keep distinct IPA in one lexicon", () => {
  // I Samuel 11:9 and Ezekiel 18:20.
  const word = "תִּֽהְיֶֽה";
  for (const pair of [[word, word + "׃"], [word + "׃", word]]) {
    const prepared = speech.prepareAzureHebrew(pair.join(" "), audio);
    assert.deepEqual(prepared.lexicon.map(entry => entry.phoneme), pair.map(value => ipa(value)[0]));
    assert.equal(new Set(prepared.lexicon.map(entry => entry.grapheme)).size, 2);
    for (const entry of prepared.lexicon) assert.ok(prepared.text.includes(entry.grapheme));
  }
});

test("a maqaf group and its selected unstressed member keep the same kamatz", () => {
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  for (const [ordinary, expected, first] of [
    ["כְּתָב־לְךָ֖", "ke.tov.le.ˈxa", "ke.ˈtov"],
    ["לֶאֱכָל־לֶ֛חֶם", "le.ʔe.xol.ˈle.xem", "le.ʔe.ˈxol"],
    ["חָק־עוֹלָ֔ם", "xok.ʔo.ˈlam", "ˈxok"]
  ]) {
    assert.deepEqual(ipa(ordinary), [expected]);
    assert.deepEqual(ipa(ordinary.replace("ָ", "ׇ")), [expected]);
    const { segments } = display.transliterateWithAlignment(ordinary);
    const word = segments[0];
    assert.deepEqual(ipa(speech.sourceForTargetSelection(ordinary, segments,
      { start: word.targetStart, end: word.targetEnd })), [first]);
    assert.deepEqual(ipa(speech.selectedOrAll(ordinary,
      { start: word.sourceStart, end: word.sourceEnd }, segments)), [first]);
    assert.equal(speech.selectedOrAll(ordinary, { start: 0, end: ordinary.length }, segments), ordinary);
  }
});

test("silent alef in a coda and consonantal alef at the start of a syllable", () => {
  for (const [input, expected] of [
    ["רֹאשׁ", "ˈʁoʃ"], ["זֹאת", "ˈzot"], ["וַיֹּ֣אמֶר", "va.ˈjo.meʁ"], ["קָרָאתִי", "ka.ˈʁa.ti"],
    ["יִרְאָה", "jiʁ.ˈʔa"], ["מֵאוֹר", "me.ˈʔoʁ"], ["בּוֹאוּ", "bo.ˈʔu"]
  ]) assert.deepEqual(ipa(input), [expected], input);
});

test("unaccented prayer words keep lexical stress and its effect on kamatz", () => {
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  for (const [input, marked, expected] of [
    ["אֲנָחְנוּ", "אֲנָֽחְנוּ", "ʔa.ˈnax.nu"], ["אָתָּה", "אָ֑תָּה", "ˈʔa.ta"],
    ["עֶרֶב", "עֶ֣רֶב", "ˈʔe.ʁev"], ["אֲבוֹתֵינוּ", "אֲבוֹתֵ֖ינוּ", "ʔa.vo.ˈtej.nu"],
    ["אֱלוֹהַּ", "אֱל֣וֹהַּ", "e.ˈlo.ah"], ["בַּדֶּרֶךְ", "בַּדֶּ֔רֶךְ", "ba.ˈde.ʁex"]
  ]) {
    assert.deepEqual(ipa(input), [expected], input);
    assert.deepEqual(ipa(marked), [expected], marked);
    assert.equal(display.transliterateWithStressMarks(input), display.transliterateWithStressMarks(marked));
  }
  assert.deepEqual(ipa("עֶרֶ֣ב"), ["ʔe.ˈʁev"]);
  // Psalm 142:8 has an accent on the sh'va and another on the stressed mem.
  assert.deepEqual(ipa("שְׁ֫מֶ֥ךָ"), ["ʃe.ˈme.xa"]);
  assert.deepEqual(ipa("וּשְׁמָע"), ["uʃ.ˈma"]);
  assert.deepEqual(ipa("זָרַ֣ע זָ֑רַע"), ["za.ˈʁa", "ˈza.ʁa"]);
});

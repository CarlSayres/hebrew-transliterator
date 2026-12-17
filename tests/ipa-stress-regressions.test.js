const assert = require("node:assert/strict");
const test = require("node:test");
const speech = require("../site/speech");
const { establishedStyles, loadTransliterator } = require("../scripts/genesis-audit");

const { HebrewTransliterator, HebrewRulesets } = loadTransliterator();
const audio = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, "e"));
const ipa = text => speech.prepareAzureHebrew(text, audio).lexicon.map(entry => entry.phoneme);

// The unmarked BDB form omits ga'ya. In Amsterdam it changes the vowel of a
// sounded sh'va itself. Compare stress with the same sh'va pointing on both
// sides; amsterdam.test.js checks the contrasting marked pronunciation.
function stressWitness(word, style) {
  if (style.ruleset.id !== "amsterdam") return word;
  return word.replace(/[א-ת]\p{M}*/gu, cluster => cluster.includes("ְ") ? cluster.replace("ֽ", "") : cluster);
}

test("reviewed BDB readings follow the forms and accents in the cited verses", () => {
  for (const choice of ["e", "ei"]) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    for (const [marked, expected] of [
      ["תֶּחֱזֶ֣ינָה", "te.xe.ˈze.na"], ["וּלְיֶ֙תֶר֙", "ul.ˈje.teʁ"],
      ["נָפֹ֧שׁוּ", "na.ˈfo.ʃu"], ["קַרְנַ֥יִן", "kaʁ.ˈna.jin"],
      ["וְקַרְנַ֥יִן", "ve.kaʁ.ˈna.jin"], ["רַגְלַ֙יִן֙", "ʁag.ˈla.jin"],
      ["וַיָּ֤שַׂר", "va.ˈja.saʁ"], ["וָיָּ֤שַׂר", "va.ˈja.saʁ"]
    ]) {
      for (const form of [marked, marked.replace(/[\u0591-\u05af\u05bd]/gu, "")]) {
        assert.equal(speech.prepareAzureHebrew(form, voice).lexicon[0].phoneme, expected, form);
      }
    }
  }
  for (const [words, first] of [
    ["וַתָּ֔לָשׁ וַתֹּפֵהוּ", "va.ˈta.laʃ"], // I Samuel 28:24
    ["וַתָּלָשׁ וַתֹּפֵהוּ", "va.ˈta.laʃ"],
    ["(ותלוש) [וַתָּ֙לׇשׁ֙] וַתְּלַבֵּ֣ב", "va.ˈta.loʃ"], // II Samuel 13:8, qere
    ["וַתָּלָשׁ וַתְּלַבֵּב", "va.ˈta.loʃ"],
    ["וְיָ֣קׇם־לָ֑ךְ", "ve.ˌja.kom.ˈlax"], ["וְיָקָם־לָךְ", "ve.ja.kom.ˈlax"],
    ["וְיָקָם לָךְ", "ve.ˈja.kom"], ["יָקָם", "ja.ˈkam"],
    ["וְהִמְלִ֥יטָה זָכָר", "ve.him.ˈli.ta"], ["וְהִמְלִיטָה זָכָר", "ve.him.ˈli.ta"],
    ["וְהִמְלִיטָה", "ve.him.li.ˈta"], ["וְהִמְלִיטָ֣ה זָכָר", "ve.him.li.ˈta"],
    ["וְיָקָ֣ם לָךְ", "ve.ja.ˈkam"], ["נָפֹשׁוּ֣", "na.fo.ˈʃu"],
    ["וַיָּלֶן", "va.ˈja.len"], ["שָׁמָּה", "ˈʃa.ma"]
  ]) assert.equal(ipa(words)[0], first, words);
});

test("selecting a contextual word retains its verse pronunciation", () => {
  for (const style of HebrewRulesets.all) {
    const transliterator = new HebrewTransliterator.Transliterator(style);
    for (const [phrase, expected] of [
      ["וְהִמְלִיטָה זָכָר", "ve.him.ˈli.ta"], ["וְיָקָם לָךְ", "ve.ˈja.kom"],
      ["וַתָּלָשׁ וַתְּלַבֵּב", "va.ˈta.loʃ"]
    ]) {
      const {segments} = transliterator.transliterateWithAlignment(phrase);
      const selected = speech.selectedOrAll(phrase, {start: 0, end: phrase.indexOf(" ")}, segments);
      assert.deepEqual(ipa(selected), [expected], phrase);
    }
  }
});

test("reviewed stress defaults reproduce the vowel and primary accent of each biblical witness", () => {
  const fixture = require("node:path").join(__dirname, "fixtures", "bdb-reviewed-stress.tsv");
  const rows = require("node:fs").readFileSync(fixture, "utf8").trim().split(/\r?\n/u)
    .slice(1).map(line => line.split("\t"));
  assert.equal(new Set(rows.map(row => row[2])).size, 877);
  assert.equal(rows.filter(row => row[0] === "vowel").length, 17);
  assert.equal(rows.filter(row => row[0] === "stress").length, 185);
  assert.equal(rows.filter(row => row[0] === "single-verse").length, 675);
  for (const [index, choice] of ["e", "ei"].entries()) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const styles = HebrewRulesets.all.map(style =>
      new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice)));
    for (const [, ref, plain, witness, ...expected] of rows) {
      const stripped = witness.replace(/[\u0591-\u05af\u05bd]/gu, "");
      for (const form of new Set([plain, stripped, witness])) {
        const sounds = speech.prepareAzureHebrew(form, voice).lexicon.map(e => e.phoneme.replaceAll("ˌ", ""));
        assert.deepEqual(sounds, [expected[index]], ref + " " + form);
      }
      for (const style of styles) {
        const primary = w => style.forPassage(w, ref).transliterateWithAllStressMarks(w, { primaryOnly: true });
        assert.equal(primary(plain), primary(stressWitness(witness, style)), ref + " " + plain);
      }
    }
  }
});

test("BDB variant stress preserves each spelling's consonants in display and audio", () => {
  const file = require("node:path").join(__dirname, "fixtures", "bdb-stress-variants.tsv");
  const rows = require("node:fs").readFileSync(file, "utf8").trim().split(/\r?\n/u)
    .slice(1).map(line => line.split("\t"));
  assert.equal(rows.filter(([basis]) => basis === "requested pair").length, 20);
  assert.equal(new Set(rows.map(row => row[2])).size, 251);
  for (const [i, choice] of ["e", "ei"].entries()) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const styles = HebrewRulesets.all.map(style =>
      new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice)));
    for (const [, ref, spelling, stressLetter, witness, ...sounds] of rows) {
      const plainWitness = witness.replace(/[\u0591-\u05af\u05bd׃]/gu, "");
      const letters = spelling.match(/[א-ת]\p{M}*/gu);
      letters[Number(stressLetter) - 1] += "֣";
      for (const [plain, marked, expected] of [
        [spelling, letters.join(""), sounds[i]], [plainWitness, witness, sounds[i + 2]]
      ]) {
        for (const form of [plain, marked]) {
          const phonemes = speech.prepareAzureHebrew(form, voice).lexicon.map(e => e.phoneme.replaceAll("ˌ", ""));
          assert.deepEqual(phonemes, [expected], ref + " " + form);
        }
        for (const style of styles) {
          const primary = word => style.forPassage(word, ref).transliterateWithAllStressMarks(word, {primaryOnly: true}).replace(/[:.]$/u, "");
          assert.equal(primary(plain), primary(stressWitness(marked, style)), ref + " " + plain);
        }
      }
    }
  }
});

test("initial dagesh, a supplied accent and the end of a maqaf group remain independent", () => {
  for (const [text, expected] of [
    ["בֶּכֶר", "ˈbe.xeʁ"], ["בֶכֶר", "ˈve.xeʁ"], ["בֶּכֶ֣ר", "be.ˈxeʁ"],
    ["כִּבַּדְתָּנִי", "ki.bad.ˈta.ni"], ["כִבַּדְתָּנִי", "xi.bad.ˈta.ni"],
    ["עַל־בֶכֶר", "ʔal.ˈve.xeʁ"], ["בֶּכֶר־אֶחָד", "be.xeʁ.ʔe.ˈxad"],
    ["אִֽישׁ־בַּ֭עַר", "ʔiʃ.ˈba.ʔaʁ"]
  ]) assert.deepEqual(ipa(text), [expected], text);
});

test("areshet and imperative bo'i retain penultimate prayer stress in display and audio", () => {
  for (const [word, display, phoneme, mishkanDisplay = display] of [
    ["אֲרֶשֶׁת", /^Aréshet$/u, "ʔa.ˈʁe.ʃet"],
    ["וַאֲרֶשֶׁת", /^Va[·-]aréshet$/u, "va.ʔa.ˈʁe.ʃet", /^Vaaréshet$/u], // Psalm 21:3
    ["בֹּאִי", /^Bó[·-]i$/u, "ˈbo.ʔi"], ["בּוֹאִי", /^Bó[·-]i$/u, "ˈbo.ʔi"]
  ]) {
    for (const style of establishedStyles(HebrewRulesets)) {
      const tool = new HebrewTransliterator.Transliterator(style);
      assert.match(tool.transliterateWithStressMarks(word).normalize("NFC"),
        style === HebrewRulesets.mishkanTefilah ? mishkanDisplay : display);
    }
    assert.deepEqual(ipa(word), [phoneme], word);
  }
});

test("unaccented quotations recover the local verse stress, including in an audio selection", () => {
  for (const [phrase, index, expected] of [
    ["קוּמִי אוֹרִי", 0, "ˈku.mi"], ["קוּמִי אוֹרִי", 1, "ˈʔo.ʁi"],
    ["אוֹרִי וְיִשְׁעִי", 0, "ʔo.ˈʁi"], ["קוּמִי אוֹרִ֣י", 1, "ʔo.ˈʁi"],
    ["אֵיכָכָה אֶלְבָּשֶׁנָּה", 0, "ʔej.ˈxa.xa"], ["אֵיכָכָה אֲטַנְּפֵם", 0, "ʔej.ˈxa.xa"],
    ["אֵיכָכָה אוּכַל", 0, "ʔej.xa.ˈxa"], ["הַשֶּׁמֶשׁ בָּאָה וַעֲלָטָה", 1, "ˈba.ʔa"],
    ["וְהַשְּׁמֻעָה בָּאָה עַד", 1, "ˈba.ʔa"], ["בִּתּוֹ בָּאָה עִם", 1, "ba.ˈʔa"],
    ["יָרׇבְעָם בָּאָה לִדְרֹשׁ", 1, "ba.ˈʔa"], ["בָּאָה", 0, "ba.ˈʔa"],
    ["בְּאֵרָה שָּׁבַע", 0, "be.ˈʔe.ʁa"], ["בְּאֵרָה בְנוֹ", 0, "be.ʔe.ˈʁa"],
    ["אָנָה נָפָל", 0, "ˈʔa.na"], ["אָנָה אֲנַחְנוּ", 0, "ʔa.ˈna"],
    ["וַיֹּאמֶר בֹּאִי אֵשֶׁת", 1, "ˈbo.ʔi"], ["עַד־בֹּאִי אֵלֶיךָ", 0, "ʔad.bo.ˈʔi"],
    ["אֲרֶשֶׁת שְׂפָתֵינוּ", 0, "ʔa.ˈʁe.ʃet"], ["בֹּאִי כַלָּה", 0, "ˈbo.ʔi"],
    ["בּוֹאִי בְשָׁלוֹם", 0, "ˈbo.ʔi"], ["עַד בֹּאִי בְשָׁלוֹם", 1, "bo.ˈʔi"],
    ["עַד־בּוֹאִי אֵלֶיךָ", 0, "ʔad.bo.ˈʔi"], ["עַד־בֹּ֣אִי", 0, "ʔad.ˈbo.ʔi"],
    ["בֹּאִ֥י", 0, "bo.ˈʔi"], ["עֵד בֹּאִי", 1, "ˈbo.ʔi"],
    ["כִּי־מָרָה נֶפֶשׁ", 0, "ki.ˈma.ʁa"], ["מָרָה", 0, "ma.ˈʁa"],
    ["קָרְבָה אֶל־נַפְשִׁי", 0, "koʁ.ˈva"], ["קָרְבָ֣ה אֶל־נַפְשִׁי", 0, "koʁ.ˈva"],
    ["קָרְבָה שְׁנַת", 0, "ka.ʁe.ˈva"], ["קָרְבָה אֶל־הָעִיר", 0, "ka.ʁe.ˈva"]
  ]) {
    assert.equal(ipa(phrase)[index], expected, phrase);
    for (const style of HebrewRulesets.all) {
      const tool = new HebrewTransliterator.Transliterator(style);
      const {segments} = tool.transliterateWithAlignment(phrase);
      const word = [...phrase.matchAll(/\S+/gu)][index];
      const selected = speech.selectedOrAll(phrase, {start: word.index, end: word.index + word[0].length}, segments);
      assert.deepEqual(ipa(selected), [expected], phrase);
    }
  }
});

test("explicit accents, contrasting verse readings and maqaf govern lexical stress defaults", () => {
  for (const [phrase, first] of [
    ["אֵבֶר", "ˈʔe.veʁ"], ["אֵבֶ֣ר", "ʔe.ˈveʁ"], // Isaiah 40:31 and an explicitly different beat
    ["עַל־אֵבֶר", "ʔal.ˈʔe.veʁ"], ["אֵבֶר־אֶחָד", "ʔe.veʁ.ʔe.ˈxad"],
    ["צָפוֹנָה", "t͡sa.ˈfo.na"], ["צָפוֹנָ֣ה", "t͡sa.fo.ˈna"],
    ["וַיָּמָל", "va.ˈja.mol"], ["וַיָּמָ֣ל", "va.ja.ˈmal"],
    ["וַיָּמָל־שָׁם", "va.ja.mol.ˈʃam"],
    ["וְלֹֽא־יַכִּירֶנּוּ", "ve.lo.ja.ki.ˈʁe.nu"], // Psalm 103:16 with the final member unaccented
    ["וְלֹֽא־יַכִּירֶ֖נּוּ", "ve.ˌlo.ja.ki.ˈʁe.nu"],
    ["וַיָּמָד", "va.ˈja.mod"], ["וַיָּמָד אֵל", "va.ˈja.mad"],
    ["וַיָּמָד אֶל", "va.ˈja.mod"],
    ["וַיָּקָץ מוֹאָב", "va.ˈja.kot͡s"], ["וַיָּקָץ בְּיִשְׂרָאֵל", "va.ˈja.kat͡s"]
  ]) assert.equal(ipa(phrase)[0], first, phrase);
});

test("secondary stress is rendered on the sounded vowel in a maqaf group", () => {
  const lev = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  for (const [group, display, sound] of [
    ["רֽוּחַ־רָעָ֖ה", "Rúaḥ ra·áh", "ˌʁu.ax.ʁa.ˈʔa"],
    ["פְצֽוּעַ־דַּכָּ֛א", "F'tzúa daká", "fe.ˌt͡su.a.da.ˈka"],
    ["הֵנִיחַֽ־ל֥וֹ", "Heníaḥ ló", "he.ˌni.ax.ˈlo"],
    ["רֵֽיחַ־נִיחֹ֖חַ", "Réiaḥ niḥóaḥ", "ˌʁej.ax.ni.ˈxo.ax"],
    ["רֽוּחַ־אִ֭ישׁ", "Ruaḥ ish", "ʁu.ax.ˈʔiʃ"],
    // A shuruk must not borrow primary stress from the following shin.
    ["הוּשַׁ֣ב", "Hushav", "hu.ˈʃav"]
  ]) {
    assert.equal(lev.transliterateWithStressMarks(group).normalize("NFC"), display, group);
    assert.deepEqual(ipa(group), [sound], group);
  }
});

test("a repeated telisha gedola locates the beat within the last maqaf member", () => {
  const lev = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(HebrewRulesets.levShalem, "e"));
  for (const [group, display, sound] of [
    ["בֶּן־יָ֠ר֠וֹחַ", "Ben yaróaḥ", "ben.ja.ˈʁo.ax"],
    ["וְאֶת־יָ֠נ֠וֹחַ", "V'et yanóaḥ", "ve.ʔet.ja.ˈno.ax"],
    ["בֶּן־קָ֠רֵ֠חַ", "Ben karéaḥ", "ben.ka.ˈʁe.ax"],
    ["בְּנֵֽי־קָ֠רֵ֠חַ", "B'néi karéaḥ", "be.ˌnej.ka.ˈʁe.ax"]
  ]) {
    assert.equal(lev.transliterateWithStressMarks(group).normalize("NFC"), display, group);
    assert.deepEqual(ipa(group), [sound], group);
  }
});

test("substituting Adonai preserves a corroborated preceding meteg in full and selected audio", () => {
  for (const [group, expected] of [
    ["רֽוּחַ־יְהֹוָה֮", "ˌʁu.ax.a.do.ˈnaj"], // Judges 3:10
    ["רֽוּחַ־יְהֹוָה֙", "ˌʁu.ax.a.do.ˈnaj"], // I Samuel 16:13
    ["רֽוּחַ־יְהֹוָ֛ה", "ˌʁu.ax.a.do.ˈnaj"], // I Kings 22:24
    ["רֽוּחַ־יְהֹוָה", "ʁu.ax.a.do.ˈnaj"],
    ["רוּחַ־יְהֹוָה֮", "ʁu.ax.a.do.ˈnaj"]
  ]) {
    const text = "וַתְּהִי " + group;
    assert.equal(ipa(text).at(-1), expected, text);
    for (const style of HebrewRulesets.all) {
      const tool = new HebrewTransliterator.Transliterator(style);
      const { text: display, segments } = tool.transliterateWithAlignment(text, "stressMarks");
      const first = segments.at(-2);
      const visible = display.slice(first.targetStart, first.targetEnd).normalize("NFC");
      const markedVowel = style.southernVowels ? "ì" : style.family === "Ashkenazi" ? "ù" : "ú";
      assert.equal(visible.includes(markedVowel), expected.startsWith("ˌ"), display);
      const selected = speech.selectedOrAll(text, {start: first.sourceStart, end: text.length}, segments);
      assert.deepEqual(ipa(selected), [expected], selected);
    }
  }
});

test("a sole locating accent before a reduced vowel sets primary stress", () => {
  for (const [word, expected] of [
    ["הָאֹ֖הֱלָה", "ha.ˈʔo.he.la"], ["גֹּ֣אֲלִי", "ˈgo.ʔa.li"],
    ["עַל־בָּ֣מֳתֵי", "ʔal.ˈba.mo.tej"], ["וַיַּ֣עֲשׂוּ", "va.ˈja.ʔa.su"],
    ["גֹּאֲלִי", "go.ʔa.ˈli"], ["גֹּ֣אֲלִֽי׃", "ˌgo.ʔa.ˈli"],
    ["וְאָ֣הַבְתָּ֔", "ve.ˌʔa.hav.ˈta"]
  ]) assert.deepEqual(ipa(word), [expected], word);
  for (const style of establishedStyles(HebrewRulesets)) {
    const t = new HebrewTransliterator.Transliterator(style);
    assert.match(t.transliterateWithStressMarks("גֹּ֣אֲלִי").normalize("NFC"), /^Gó[·-]ali$/u);
  }
  const verse = require("./fixtures/genesis/source.json").chapters[17].verses[5].hebrew;
  assert.ok(ipa(verse).includes("ha.ˈʔo.he.la"));
});

test("reviewed sh'vas retain their syllables and the stress of the source text", () => {
  for (const tzere of ["e", "ei"]) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, tzere));
    for (const [word, expected] of [
      ["וּבְנֵי", "uv.ˈnej"], ["וּבְ֒נֵי", "uv.ˈnej"],
      ["וּֽבְ֒נֵ֥י", "ˌuv.ˈnej"], ["וּבְ֒נֵי־יִשְׂרָאֵל", tzere === "e" ? "uv.nej.jis.ʁa.ˈʔel" : "uv.nej.jis.ʁa.ˈʔejl"],
      ["וְלִכְ֒בוֹד", "ve.lix.ˈvod"], ["לִכְ֒בוֹד", "lix.ˈvod"],
      ["הָיְתָה", "ha.je.ˈta"], ["וְהָיְתָה", "ve.ha.je.ˈta"], ["הָ֥יְתָה", "ˈha.je.ta"]
    ]) assert.deepEqual(speech.prepareAzureHebrew(word, voice).lexicon.map(entry => entry.phoneme), [expected], word);
  }
});

test("initial meteg survives the different spellings of vayehi and hayetah", () => {
  for (const [marked, plain, sound] of [
    ["וַֽיְהִ֖י", "וַיְהִ֖י", "va.je.ˈhi"], ["הָֽיְתָ֖ה", "הָיְתָ֖ה", "ha.je.ˈta"]
  ]) {
    assert.deepEqual(ipa(marked), ["ˌ" + sound]);
    assert.deepEqual(ipa(plain), [sound]);
    assert.deepEqual(ipa("כִּי־" + marked), ["ki.ˌ" + sound]);
    for (const style of HebrewRulesets.all) {
      const t = new HebrewTransliterator.Transliterator(style);
      const display = t.transliterateWithStressMarks(marked);
      if (style.family === "Ashkenazi") {
        assert.match(display, style.southernVowels ? /^[VH][au]\u0300.*[iu]\u0301$/u : /^[VH][ao]\u0300.*[io]\u0301$/u);
        assert.equal(display.replaceAll("\u0300", ""), t.transliterateWithStressMarks(plain));
        continue;
      }
      assert.equal(display.replaceAll("\u0301", ""), t.transliterate(plain));
      if (style.id === "syrian") {
        assert.equal(display.normalize("NFC"), marked.startsWith("ו") ? "Váyehí" : "Háyetá");
        assert.equal(t.transliterateWithStressMarks(plain).normalize("NFC"), marked.startsWith("ו") ? "Vayehí" : "Hayetá");
        continue;
      }
      if (["rhodesli", "amsterdam", "london"].includes(style.id)) {
        const [accented, unaccented] = style.id !== "rhodesli"
          ? (marked.startsWith("ו") ? ["Váyehí", "Vayehí"] : ["Háyetáh", "Hayetáh"])
          : (marked.startsWith("ו") ? ["Váyí", "Vayí"] : ["Áyetá", "Ayetá"]);
        assert.equal(display.normalize("NFC"), accented);
        assert.equal(t.transliterateWithStressMarks(plain).normalize("NFC"), unaccented);
        continue;
      }
      assert.match(display, /^[VH]a\u0301.*[ia]\u0301h?$/u);
      assert.doesNotMatch(t.transliterateWithStressMarks(plain), /\u0301/u);
    }
  }
});

test("attested prayer annotations leave primary stress on the meteg-bearing vowel", () => {
  for (const [annotated, primary] of [
    ["קִדְּ֒שָֽׁנוּ", "ˈʃa"], ["וְקַבְּ֒צֵֽנוּ", "ˈt͡se"], ["שׁוֹמְ֒רֵֽנוּ", "ˈʁe"],
    ["אֲבָרְ֒כֶֽךָּ", "ˈxe"], ["אֲבָרְ֒כֶֽךָ", "ˈxe"]
  ]) {
    const parallel = annotated.replace("֒", "");
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(annotated), engine.transliterateWithStressMarks(parallel));
    }
    for (const choice of ["e", "ei"]) {
      const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
      const phoneme = word => speech.prepareAzureHebrew(word, voice).lexicon[0].phoneme;
      assert.equal(phoneme(annotated), phoneme(parallel));
      assert.ok(phoneme(annotated).includes(primary), annotated);
    }
  }
  assert.deepEqual(ipa("קִדְּשָֽׁנוּ֒"), ["ki.de.ˌʃa.ˈnu"]); // segol at the end of the word
});

test("unaccented prayer names in -yahu follow their accented Tanach witnesses", () => {
  for (const [plain, witness] of [
    ["מַתִּתְיָהוּ", "מַתִּתְיָ֔הוּ"], ["חִזְקִיָּהוּ", "חִזְקִיָּ֥הוּ"],
    ["לְחִזְקִיָּהוּ", "לְחִזְקִיָּ֣הוּ"], ["בְּנָיָהוּ", "בְּנָיָ֖הוּ"]
  ]) {
    for (const style of establishedStyles(HebrewRulesets)) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.match(engine.transliterateWithStressMarks(plain).normalize("NFC"), /yáhu$/u);
    }
    assert.deepEqual(ipa(plain), ipa(witness));
    assert.match(ipa(plain)[0], /ˈja\.hu$/u);
  }
  assert.deepEqual(ipa("בְּנָיָה֖וּ"), ["be.na.ja.ˈhu"]);
});

test("BDB stress defaults agree across styles and yield to the source's locating accent", () => {
  for (const [word, witness, expected] of [
    ["נְחֹשֶׁת", "נְחֹ֖שֶׁת", "ne.ˈxo.ʃet"],
    ["אֲבִימֶלֶךְ", "אֲבִימֶ֑לֶךְ", "ʔa.vi.ˈme.lex"],
    ["מִשְׁמֶרֶת", "מִשְׁמֶ֖רֶת", "miʃ.ˈme.ʁet"],
    ["אֱדַיִן", "אֱדַ֖יִן", "ʔe.ˈda.jin"],
    ["צִדְקִיָּהוּ", "צִדְקִיָּ֖הוּ", "t͡sid.ki.ˈja.hu"]
  ]) {
    assert.deepEqual(ipa(word), [expected]);
    for (const style of HebrewRulesets.all) {
      const t = new HebrewTransliterator.Transliterator(style);
      assert.equal(t.transliterateWithStressMarks(word), t.transliterateWithStressMarks(witness));
    }
  }
  assert.deepEqual(ipa("אֲבִימֶלֶ֖ךְ"), ["ʔa.vi.me.ˈlex"]);
  assert.deepEqual(ipa("בָּ֣אָה בָּאָ֣ה"), ["ˈba.ʔa", "ba.ˈʔa"]);
});

test("130 prayer spellings retain the primary stress of their independently accented biblical witnesses", () => {
  const fixture = require("node:path").join(__dirname, "fixtures", "bdb-prayer-stress.tsv");
  const rows = require("node:fs").readFileSync(fixture, "utf8").trim().split(/\r?\n/u).slice(1);
  assert.equal(new Set(rows.map(row => row.split("\t")[1])).size, 130);
  for (const [index, choice] of ["e", "ei"].entries()) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const styles = HebrewRulesets.all.map(style =>
      new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice)));
    for (const row of rows) {
      const [ref, word, witness, ...expected] = row.split("\t");
      const label = ref + " " + word + " " + choice;
      const unmarkedWitness = witness.replace(/[\u0591-\u05af\u05bd]/gu, "");
      for (const form of new Set([word, unmarkedWitness, witness])) {
        const entries = speech.prepareAzureHebrew(form, voice).lexicon;
        assert.deepEqual(entries.map(e => e.phoneme.replaceAll("ˌ", "")), [expected[index]], label);
      }
      // The unmarked prayer supplies no secondary meteg. Compare its display
      // with the same primary accent alone, across all three writing styles.
      const primaryWitness = /[\u0591-\u05ae]/u.test(witness) ? witness.replaceAll("ֽ", "") : witness;
      for (const style of styles) {
        const biblical = style.forPassage(word, ref);
        assert.equal(biblical.transliterateWithStressMarks(word), biblical.transliterateWithStressMarks(primaryWitness), label);
      }
    }
  }
});

test("prayer stress follows the last maqaf member and yields to a written accent or a different pointing", () => {
  for (const [word, expected] of [
    ["אַרְצָה", "ˈʔaʁ.t͡sa"], ["עַל־אַרְצָה", "ʔal.ˈʔaʁ.t͡sa"],
    ["וַיֵּלֶךְ־שָׁ֔ם", "va.je.lex.ˈʃam"], ["וַיֵּלֶ֣ךְ", "va.je.ˈlex"],
    ["מִצְרַיְמָה", "mit͡s.ˈʁaj.ma"], ["מִצְרַיְמָ֣ה", "mit͡s.ʁaj.ˈma"],
    ["בָּ֣אָה", "ˈba.ʔa"], ["בָּאָ֣ה", "ba.ˈʔa"], ["אוֹרִי", "ʔo.ˈʁi"],
    ["א֖וֹרִי", "ˈʔo.ʁi"], ["אוֹרִ֔י", "ʔo.ˈʁi"]
  ]) assert.deepEqual(ipa(word), [expected], word);
});

test("directional nokhach has initial stress; Job's verb and the Kings maqaf keep their accents", () => {
  assert.deepEqual(ipa("נֹכַח"), ["ˈno.xax"]);
  assert.equal(ipa("נֹכַח פְּנֵי")[0], "ˈno.xax");
  assert.equal(ipa("שָׁ֗ם יָ֭שָׁר נוֹכָ֣ח עִמּ֑וֹ")[2], "no.ˈxax"); // Job 23:7
  assert.equal(ipa("נוֹכַח לָדַעַת")[0], "no.ˈxax");
  assert.deepEqual(ipa("נֹכַ֣ח"), ["no.ˈxax"]); // An explicit final accent wins.

  const marked = "נֹֽכַח־אֵ֖לֶּה"; // I Kings 20:29, MAM
  const unmarked = "נֹכַח־אֵלֶּה";
  assert.equal(ipa("וַֽיַּחֲנ֧וּ אֵ֦לֶּה " + marked)[2], "ˌno.xax.ˈʔe.le");
  assert.deepEqual(ipa(unmarked), ["no.xax.ˈʔe.le"]);
  for (const style of establishedStyles(HebrewRulesets)) {
    const t = new HebrewTransliterator.Transliterator(style);
    const display = text => t.transliterateWithStressMarks(text).normalize("NFC");
    assert.match(display("נֹכַח"), /^Nó/u);
    assert.match(display("נוֹכָ֣ח"), /^No/u);
    assert.match(display(marked), /^Nó/u);
    assert.match(display(unmarked), /^No/u);
  }
});

test("Ezekiel 3:18 follows the printed tzere in its final stressed syllable", () => {
  for (const [choice, spelling, phoneme] of [["e", "avakesh:", "ʔa.va.ˈkeʃ"], ["ei", "avakeish:", "ʔa.va.ˈkejʃ"]]) {
    const text = "מִיָּדְךָ֥ אֲבַקֵּֽשׁ׃";
    for (const style of establishedStyles(HebrewRulesets)) {
      const t = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice));
      assert.equal(t.transliterate(text).split(" ").at(-1), spelling);
    }
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    assert.equal(speech.prepareAzureHebrew(text, voice).lexicon.at(-1).phoneme, phoneme);
  }
});

test("partially pointed words recover the biblical reading in context and when selected", () => {
  for (const [printed, target, pointed] of [
    ["בֵּין אהֶל מוֹעֵד", "אהֶל", "אֹהֶל"], ["לְיַעֲקֹב לְחק", "לְחק", "לְחֹק"],
    ["פּעֲלֵי אָוֶן", "פּעֲלֵי", "פֹּעֲלֵי"], ["כָּל אהֲבָיו", "אהֲבָיו", "אֹהֲבָיו"],
    ["אִם שָׁמעַ תִּשְׁמְעוּ", "שָׁמעַ", "שָׁמֹעַ"], ["בַּל יַעֲברוּן", "יַעֲברוּן", "יַעֲבֹרוּן"],
    ["הָראשׁ יֹרֵד", "הָראשׁ", "הָרֹאשׁ"], ["לְדַרְכּוֹ. וַיִּפְגּעוּ בוֹ", "וַיִּפְגּעוּ", "וַיִּפְגְּעוּ"],
    ["יְשַׂבּרוּ יוֹרְדֵי", "יְשַׂבּרוּ", "יְשַׂבְּרוּ"], ["מִזְבּחֹתָם וְשִׁבַּרְתֶּם", "מִזְבּחֹתָם", "מִזְבְּחֹתָם"],
    ["וְהַחִוּי וְהַיְבוּסִי", "וְהַחִוּי", "וְהַחִוִּי"], ["אֶת נַפְשׁתֵיכֶם", "נַפְשׁתֵיכֶם", "נַפְשֹׁתֵיכֶם"]
  ]) {
    const parallel = printed.replace(target, pointed);
    const start = printed.indexOf(target);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(printed, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(parallel), printed);
      const range = { start, end: start + target.length };
      assert.deepEqual(ipa(speech.selectedOrAll(printed, range, aligned.segments)), ipa(pointed), printed);
    }
    assert.deepEqual(ipa(printed), ipa(parallel), printed);
  }
  assert.deepEqual(ipa("שָׁמעַ"), ["ˈʃa.ma"]); // no identifying quotation
  assert.deepEqual(ipa("שָׁמַע תִּשְׁמְעוּ")[0], "ʃa.ˈma"); // fully pointed verb
});

test("a long vowel before two final sh'vas does not insert a syllable into the coda", () => {
  for (const [word, display, phoneme] of [
    ["וַתֵּֽבְךְּ", "Vatevk", "va.ˈtevk"], ["וַיֵּֽבְךְּ", "Vayevk", "va.ˈjevk"],
    ["נֵרְדְּ", "Nerd", "ˈneʁd"], ["תּ֥וֹסְףְּ", "Tosp", "ˈtosp"]
  ]) {
    for (const style of establishedStyles(HebrewRulesets)) {
      const engine = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, "e"));
      assert.equal(engine.transliterate(word), display);
    }
    assert.deepEqual(ipa(word), [phoneme]);
  }
  assert.deepEqual(ipa("הַקֹּשְׁטְ"), ["ha.ˈkoʃt"]); // incense offering
  assert.deepEqual(ipa("יִשְׁמְרוּ"), ["jiʃ.me.ˈʁu"]); // medial pair
  assert.deepEqual(ipa("וּבְצִלְּךְ"), ["uv.ˈt͡si.lex"]); // dagesh in the lamed
});

test("the daughters' blessing keeps its feminine vowel when selected in either column", () => {
  const line = "יְשִׂמְךְ אֱלֹהִים כְּשָׂרָה";
  const pointed = line.replace("מְ", "מֵ");
  assert.deepEqual(ipa(line), ipa(pointed));
  assert.equal(ipa("יְשִׂמְךָ אֱלֹהִים")[0], "je.sim.ˈxa");
  for (const style of HebrewRulesets.all) {
    const engine = new HebrewTransliterator.Transliterator(style);
    const aligned = engine.transliterateWithAlignment(line, "stressMarks");
    assert.equal(aligned.text, engine.transliterateWithStressMarks(pointed));
    const s = aligned.segments[0];
    assert.deepEqual(ipa(speech.selectedOrAll(line, { start: s.sourceStart, end: s.sourceEnd }, aligned.segments)), ["je.si.ˈmex"]);
    assert.deepEqual(ipa(speech.sourceForTargetSelection(line, aligned.segments, { start: s.targetStart, end: s.targetEnd })), ["je.si.ˈmex"]);
  }
});

test("prayer-book holam encoded with a left dot preserves consonants and stress", () => {
  for (const [printed, pointed] of [
    ["מִי כָּמׂכָה", "מִי כָּמֹכָה"], ["עׂז", "עֹז"], // Mi Chamocha and Selichot
    ["בְּמִצְוׂתָיו", "בְּמִצְוֺתָיו"], ["בְּמִצְוׂתֶיךָ", "בְּמִצְוֺתֶיךָ"],
    ["מִצְוׂתַ֔י", "מִצְוֺתַ֔י"], ["מִצְוׂ֤ת", "מִצְוֺ֤ת"], ["מִצְוׂתָ֑י", "מִצְוֺתָ֑י"],
    ["נָשׁׂם", "נָשֹׁם"], ["לִנְגּֽׂעַ", "לִנְגֹּֽעַ"], ["מׂשֶׁה", "מֹשֶׁה"], ["הַיְאׂר", "הַיְאֹר"]
  ]) {
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(printed), engine.transliterateWithStressMarks(pointed));
      assert.equal(engine.unvocalizedWords(printed).length, 0);
    }
    assert.deepEqual(ipa(printed), ipa(pointed));
  }
  assert.deepEqual(ipa("נָשׁׂם עׂז"), ["na.ˈʃom", "ˈʔoz"]);
  assert.deepEqual(ipa("וַיֶּחֱשׂף"), ipa("וַיֶּחֱשֹׂף")); // genuine shared sin/holam
  for (const word of ["מַׂל", "מְׂל", "שׂוּ", "מׂשֶה"]) {
    assert.equal(audio.nameReadingsForSpeech(word), word.normalize("NFD"));
  }
});

test("the tzere preference applies to El in display and speech, alone and joined by maqaf", () => {
  const { Transliterator } = HebrewTransliterator;
  for (const choice of ["e", "ei"]) {
    const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const name = choice === "ei" ? "ejl" : "el";
    for (const [input, expected] of [
      ["אֵל", "ˈ" + name], ["לְבֵֽית־אֵ֖ל", "le.ˌvejt.ˈ" + name], // Genesis 12:8
      ["הָאֵל", "ha.ˈʔ" + name], // the Amidah
      ["אֵל־קַנּוֹא", name + ".ka.ˈno"], // Joshua 24:19
      ["אֶל", "ˈʔel"] // the preposition has segol
    ]) assert.deepEqual(speech.prepareAzureHebrew(input, voice).lexicon.map(e => e.phoneme), [expected]);
    for (const style of establishedStyles(HebrewRulesets)) {
      const display = new Transliterator(speech.rulesetForTzere(style, choice));
      const spelling = choice === "ei" ? "Eil" : "El";
      for (const word of ["אֵל", "אֵ֖ל"]) assert.equal(display.transliterate(word), spelling);
      const prefixed = (style.id === "modernSefardi" ? "Ha·" : "Ha-") + spelling.toLowerCase();
      for (const word of ["הָאֵל", "הָאֵ֨ל"]) {
        assert.equal(display.transliterate(word), prefixed);
        assert.equal(display.transliterateWithStressMarks(word), prefixed);
      }
      assert.ok(display.transliterate("בֵּית־אֵ֖ל").endsWith(spelling));
      assert.equal(display.transliterate("אֶל").toLowerCase(), "el");
    }
  }
});

test("unaccented prayer readings retain the vowels and stress of their marked witnesses", () => {
  for (const [printed, marked, expected] of [
    ["יָמָּה", "יָ֥מָּה", "ˈja.ma"], ["יָדָעְתִּי", "יָדָֽעְתִּי", "ja.ˈdaʔ.ti"],
    ["וְשָׁמָּה", "וְשָׁ֣מָּה", "ve.ˈʃa.ma"],
    ["הָיִינוּ", "הָיִ֥ינוּ", "ha.ˈji.nu"], ["קִוִּינוּ", "קִוִּ֥ינוּ", "ki.ˈvi.nu"],
    ["דִּבַּרְנוּ", "דִּבַּ֨רְנוּ", "di.ˈbaʁ.nu"],
    ["שֶׁהֶחֱיָנוּ", "שֶׁהֶחֱיָֽנוּ", "ʃe.he.xe.ˈja.nu"],
    ["וְקִיְּמָנוּ", "וְקִיְּמָֽנוּ", "ve.ki.je.ˈma.nu"],
    ["וְקִיְּ֒מָֽנוּ", "וְקִיְּמָֽנוּ", "ve.ki.je.ˈma.nu"], // Sefard Linear
    ["וְהִגִּיעָנוּ", "וְהִגִּיעָֽנוּ", "ve.hi.gi.ˈʔa.nu"],
    ["זֵכֶר", "זֵ֣כֶר", "ˈze.xeʁ"], ["הַגֶּפֶן", "הַגֶּ֔פֶן", "ha.ˈge.fen"],
    ["שֶׁקֶל", "שֶׁ֣קֶל", "ˈʃe.kel"], ["עֶשֶׂר", "עֶ֣שֶׂר", "ˈʔe.seʁ"],
    ["בְּקֶרֶב", "בְּקֶ֣רֶב", "be.ˈke.ʁev"]
  ]) {
    assert.deepEqual(ipa(printed), [expected], printed);
    assert.deepEqual(ipa(marked), [expected], marked);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterate(printed), engine.transliterate(marked), printed);
      assert.equal(engine.transliterateWithStressMarks(printed), engine.transliterateWithStressMarks(marked), printed);
    }
  }
  // A locating accent on the last syllable overrides the lexical fallback.
  assert.deepEqual(ipa("הָיִינוּ֣"), ["ha.ji.ˈnu"]);
});

test("holam segolate nouns follow their located accents in both full and defective spellings", () => {
  for (const [word, phoneme] of [
    ["נֹעַם", "ˈno.ʔam"], ["נוֹעַם", "ˈno.ʔam"], ["כְּזוֹהַר", "ke.ˈzo.haʁ"],
    ["נֹגַהּ", "ˈno.gah"], ["גּוֹבַהּ", "ˈgo.vah"], ["בְּפֹעַל", "be.ˈfo.ʔal"],
    ["לָטֹהַר", "la.ˈto.haʁ"], ["דּוֹחַק", "ˈdo.xak"], ["נוֹסַח", "ˈno.sax"]
  ]) {
    const accented = word.replace("ֹ", "ֹ֣");
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style).forPassage(word, "", ["Tanakh"]);
      assert.equal(engine.transliterateWithStressMarks(word), engine.transliterateWithStressMarks(accented));
    }
    assert.deepEqual(ipa(word), [phoneme]);
  }
  assert.deepEqual(ipa("לְנֹכַח"), ["le.ˈno.xax"]);
  assert.deepEqual(ipa("נוֹכַח אֵל"), ["ˈno.xax", "ˈel"]);
  assert.equal(ipa("נוֹכַח לָדַעַת")[0], "no.ˈxax");
  assert.deepEqual(ipa("מוֹשַׁב"), ["mo.ˈʃav"]);
  assert.deepEqual(ipa("נֹעַ֣ם"), ["no.ˈʔam"]);
});

test("bracketed readings joined by maqaf retain one spoken unit and their printed brackets", () => {
  for (const [printed, expected] of [
    ["יִשְׁאַל־[אִ֖ישׁ]", "jiʃ.ʔal.ˈʔiʃ"],       // II Samuel 16:23
    ["כִּֽי־עַל־[כֵּ֥ן]", "ˌki.ʔal.ˈken"],       // II Samuel 18:20
    ["אַל־יְהִי־[לָהּ֙]", "ʔal.je.hi.ˈlah"],     // Jeremiah 50:29
    ["[אֶל]־[מֶלֶךְ]", "ʔel.ˈme.lex"]
  ]) {
    const read = printed.replace(/[\[\]]/gu, "");
    assert.deepEqual(ipa(printed), [expected]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const line = "אָמַר " + printed + ".";
      for (const format of ["text", "stressMarks"]) {
        const aligned = engine.transliterateWithAlignment(line, format);
        const ordinary = engine.transliterateWithAlignment(line.replace(printed, read), format);
        assert.equal(aligned.text.replace(/[\[\]]/gu, ""), ordinary.text);
        assert.equal(aligned.text.match(/[\[\]]/gu).join(""), printed.match(/[\[\]]/gu).join(""));
        for (const [i, word] of aligned.segments.entries()) {
          const normal = ordinary.segments[i];
          assert.equal(aligned.text.slice(word.targetStart, word.targetEnd),
            ordinary.text.slice(normal.targetStart, normal.targetEnd));
        }
        const first = aligned.segments[1], last = aligned.segments.at(-1);
        assert.deepEqual(ipa(speech.selectedOrAll(line,
          { start: first.sourceStart, end: last.sourceEnd }, aligned.segments)), [expected]);
        assert.deepEqual(ipa(speech.sourceForTargetSelection(line, aligned.segments,
          { start: first.targetStart, end: last.targetEnd })), [expected]);
      }
    }
  }
  assert.deepEqual(ipa("יִשְׁאַל [אִ֖ישׁ]"), ipa("יִשְׁאַל אִ֖ישׁ"));
  assert.deepEqual(ipa("עַל־[ל֥וֹ] (לא)"), ipa("עַל־ל֥וֹ"));
});

test("guttural segolate nouns retain first-syllable stress with prayer-book prefixes", () => {
  for (const [source, witness, expected] of [
    ["וְכָל טַעַם", "וְכָל טַ֣עַם", "ˈta.ʔam"], // Yedid Nefesh; Psalm 119:66
    ["נַעַר", "נַ֗עַר", "ˈna.ʔaʁ"], ["נַחַל", "נַ֣חַל", "ˈna.xal"],
    ["פַּחַד", "פַּ֣חַד", "ˈpa.xad"], ["מִפַּחַד", "מִפַּ֣חַד", "mi.ˈpa.xad"],
    ["צַעַ״ר", "צַ֣עַר", "ˈt͡sa.ʔaʁ"], ["בְּנַחַת", "בְּנַ֣חַת", "be.ˈna.xat"],
    ["כִּבְנַחַל", "כִּבְנַ֣חַל", "kiv.ˈna.xal"]
  ]) {
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(source), engine.transliterateWithStressMarks(witness));
      assert.equal(engine.transliterate(source), engine.transliterate(witness));
    }
    assert.deepEqual(ipa(source), ipa(witness));
    assert.equal(ipa(source).at(-1), expected);
  }
  assert.deepEqual(ipa("אַחַת"), ["ʔa.ˈxat"]);
  assert.deepEqual(ipa("אַחַר"), ["ʔa.ˈxaʁ"]);
  assert.deepEqual(ipa("מוּדַעַת"), ["mu.da.ˈʔat"]);
  assert.deepEqual(ipa("טַעַ֣ם"), ["ta.ˈʔam"]);
  assert.deepEqual(ipa("טָעַם"), ["ta.ˈʔam"]); // The verb has qamatz.
});

test("pointed acronyms and words with marked initials keep their printed reading", () => {
  const examples = [
    ["וַחֲזָ״ל", "וַחֲזָל", "va.xa.ˈzal"], // Koren Prozbul
    ['מֵרַמַ"ח', "מֵרַמַח", "me.ʁa.ˈmax"], ['מִשַּׁסַ"הּ', "מִשַּׁסַהּ", "mi.ʃa.ˈsah"],
    ['הֵהִי"ן', "הֵהִין", "he.ˈhin"], ['דְּצַ"ךְ', "דְּצַךְ", "de.ˈt͡sax"],
    ['עַדַ"שׁ', "עַדַשׁ", "ʔa.ˈdaʃ"], ['עֲדַ"שׁ', "עֲדַשׁ", "ʔa.ˈdaʃ"],
    ["עֲדַ״שׁ", "עֲדַשׁ", "ʔa.ˈdaʃ"], ['בְּאַחַ"ב', "בְּאַחַב", "be.ʔa.ˈxav"],
    ['דְּבַ֥"ר', "דְּבַ֥ר", "de.ˈvaʁ"], ['רַ׳חוּם', "רַחוּם", "ʁa.ˈxum"],
    ['שַׁבָּ"ת', "שַׁבָּת", "ʃa.ˈbat"], ['יוֹ״ד', "יוֹד", "ˈjod"]
  ];
  for (const [printed, ordinary, expected] of examples) {
    assert.deepEqual(ipa(printed), [expected]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const source = "כֵּן " + printed + " שָׁלוֹם";
      const result = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(result.text, engine.transliterateWithStressMarks(source.replace(printed, ordinary)));
      const word = result.segments[1];
      assert.equal(source.slice(word.sourceStart, word.sourceEnd), printed);
      assert.deepEqual(ipa(speech.selectedOrAll(source,
        { start: word.sourceEnd - 1, end: word.sourceEnd }, result.segments)), [expected]);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(source, result.segments,
        { start: word.targetEnd - 1, end: word.targetEnd })), [expected]);
    }
  }
  assert.deepEqual(ipa('אֲדֹנָי יְהֹוָ"ה'), ipa("אֲדֹנָי אֱלֹהִים"));
});

test("all three Ten Plagues mnemonics are read in Sefaria's Haggadah sentence", () => {
  const sentence = 'רַבִּי יְהוּדָה הָיָה נוֹתֵן בָּהֶם סִמָּנִים: דְּצַ"ךְ עֲדַ"שׁ בְּאַחַ"ב.';
  const expectedEndings = {
    modernSefardi: "Detzakh adash be·aḥav.",
    levShalem: "D'tzakh adash b'aḥav.",
    mishkanTefilah: "D'tzach adash b'achav."
  };
  for (const style of establishedStyles(HebrewRulesets)) {
    const engine = new HebrewTransliterator.Transliterator(style);
    assert.ok(engine.transliterate(sentence).endsWith(expectedEndings[style.id]));
  }
  assert.deepEqual(ipa(sentence).slice(-3), ["de.ˈt͡sax", "ʔa.ˈdaʃ", "be.ʔa.ˈxav"]);
});

test("selecting a letter inside a Hebrew abbreviation uses the whole abbreviation", () => {
  for (const style of HebrewRulesets.all) {
    const engine = new HebrewTransliterator.Transliterator(style);
    for (const word of ['כ"ה', 'כ״ה', 'ה״ה', 'זצ״ל', 'בְּי"ה', 'הקב״ה', 'י״י', 'ה׳']) {
      const source = "שָׁלוֹם " + word + " כֵּן";
      const { segments } = engine.transliterateWithAlignment(source);
      const middle = segments[1];
      assert.equal(segments.length, 3);
      const expected = word === "הקב״ה" ? ipa("הַקָּדוֹשׁ בָּרוּךְ הוּא")
        : ["י״י", "ה׳"].includes(word) ? ipa("אֲדֹנָי") : [];
      assert.deepEqual(ipa(word), expected);
      assert.deepEqual(ipa(speech.selectedOrAll(source,
        { end: middle.sourceEnd - 1, start: middle.sourceEnd }, segments)), expected);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(source, segments,
        { start: middle.targetEnd - 1, end: middle.targetEnd })), expected);
    }
    for (const [source, first, second] of [
      ['חו"קהֲשִׁיבֵנוּ', 'חו"ק', "הֲשִׁיבֵנוּ"], ['בַּלָּ֑יְלָהכל"ח', 'בַּלָּ֑יְלָה', 'כל"ח']
    ]) {
      const { text, segments } = engine.transliterateWithAlignment(source);
      assert.equal(text, engine.transliterate(first + " " + second));
      assert.deepEqual(Array.from(segments, s => source.slice(s.sourceStart, s.sourceEnd)), [first, second]);
      assert.deepEqual(ipa(source), ipa(first + " " + second));
    }
  }
});

test("Psalm 150 keeps its missing vowels and the stress of its instruments", () => {
  const phrase = "הַלְלוּהוּ בִּגְבוּרתָיו הַלְלוּהוּ כְּרב גֻּדְלוֹ";
  const pointed = "הַלְלוּהוּ בִּגְבוּרֹתָיו הַלְלוּהוּ כְּרֹב גֻּדְלוֹ";
  assert.deepEqual(ipa(phrase), ipa(pointed));
  assert.ok(ipa(phrase).includes("big.vu.ʁo.ˈtav"));
  assert.ok(ipa(phrase).includes("ke.ˈʁov"));
  for (const style of HebrewRulesets.all) {
    const engine = new HebrewTransliterator.Transliterator(style);
    assert.equal(engine.transliterate(phrase), engine.transliterate(pointed));
    for (const gap of [" ", "־"]) {
      const source = "בְצִלְצְלֵי" + gap + "שָׁמַע";
      const witness = source.replace("שָׁמַע", "שָׁ֑מַע");
      assert.deepEqual(ipa(source), ipa(witness));
      const aligned = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(witness));
      const last = aligned.segments.at(-1);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(source, aligned.segments,
        { start: last.targetStart, end: last.targetEnd })), ["ˈʃa.ma"]);
    }
    assert.equal(engine.transliterateWithStressMarks("בְּתֵקַע בְּנֵבֶל"),
      engine.transliterateWithStressMarks("בְּתֵ֣קַע בְּנֵ֣בֶל"));
  }
  assert.deepEqual(ipa("בְּתֵקַע בְתֵקַע בְּנֵבֶל נֵבֶל"), ["be.ˈte.ka", "ve.ˈte.ka", "be.ˈne.vel", "ˈne.vel"]);
  assert.deepEqual(ipa("שָׁמַע תֵּקַע"), ["ʃa.ˈma", "te.ˈka"]); // independent verbs
  assert.equal(ipa("בְצִלְצְלֵי שָׁמַ֔ע").at(-1), "ʃa.ˈma"); // supplied contrary accent
});

test("the tzere of -enu carries stress with or without a mater yod", () => {
  for (const [plain, marked, sound] of [
    ["מַלְכֵּנוּ", "מַלְכֵּ֖נוּ", "mal.ˈke.nu"], // Isaiah 33:22, Avinu Malkeinu
    ["עֲנֵנוּ", "עֲנֵ֔נוּ", "ʔa.ˈne.nu"], // 1 Kings 18:26
    ["תְּפִלָּתֵנוּ", "תְּפִלָּתֵ֖נוּ", "te.fi.la.ˈte.nu"],
    ["לְאַחֹתֵנוּ", "לְאַחֹתֵ֖נוּ", "le.ʔa.xo.ˈte.nu"],
    ["וּפָקְדֵנוּ", "וּפָקְדֵֽנוּ", "u.fok.ˈde.nu"]
  ]) {
    assert.deepEqual(ipa(plain), [sound]);
    assert.deepEqual(ipa(marked), [sound]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(plain), engine.transliterateWithStressMarks(marked));
    }
  }
  const ei = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, "ei"));
  assert.equal(speech.prepareAzureHebrew("מַלְכֵּנוּ", ei).lexicon[0].phoneme, "mal.ˈkej.nu");
  assert.deepEqual(ipa("יִתֵּנוּ יִתְּנוּ"), ["ji.ˈte.nu", "ji.te.ˈnu"]); // tzere vs sh'va
  assert.deepEqual(ipa("מַלְכֵּנ֖וּ"), ["mal.ke.ˈnu"]); // written locating accent
});

test("the ships in Psalm 107 keep their qatan in prayer texts and selected audio", () => {
  const word = "בָּאֳנִיּוֹת", pointed = "בׇּאֳנִיּוֹת";
  for (const lead of ["הַיָּם", "מִצְרַיִם", "עֲבָדֶיךָ"]) { // Psalm 107:23, Deut 28:68, 1 Kings 22:50
    const source = lead + " " + word;
    assert.deepEqual(ipa(source), ipa(lead + " " + pointed));
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(lead + " " + pointed));
      const seg = aligned.segments.find(s => source.slice(s.sourceStart, s.sourceEnd) === word);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(source, aligned.segments,
        { start: seg.targetStart, end: seg.targetEnd })), ["bo.ʔo.ni.ˈjot"]);
    }
  }
  assert.equal(ipa("וְכַשְׂדִּים " + word).at(-1), "ba.ʔo.ni.ˈjot"); // Isaiah 43:14
  assert.deepEqual(ipa(word), ["ba.ʔo.ni.ˈjot"]);
  assert.equal(ipa("הַיָּם בָּֽאֳנִיּוֹת").at(-1), "ba.ʔo.ni.ˈjot"); // meteg preserves gadol
});

test("prayer editions retain the definite article and the readings of the parallel verses", () => {
  const lev = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  for (const [source, word, pointed, printed, sound] of [
    ["לְבִנְךָ בַּיוֹם הַהוּא", "בַּיוֹם", "בַּיּוֹם", "Ba-yom", "ba.ˈjom"], // Maggid, Exodus 13:8
    ["בַּשָׁמַיִם הֵכִין", "בַּשָׁמַיִם", "בַּשָּׁמַיִם", "Ba-shamayim", "ba.ʃa.ˈma.jim"], // Psalm 103:19
    ["וּרְשָׁעִים בַּח֣שֶׁךְ", "בַּח֣שֶׁךְ", "בַּחֹ֣שֶׁךְ", "Ba-ḥoshekh", "ba.ˈxo.ʃex"], // Hannah (1 Samuel 2:9)
    ["כִּסֵּא הַוָּוֹת", "הַוָּוֹת", "הַוּוֹת", "Havot", "ha.ˈvot"], // Psalm 94:20
    ["הַהִין לֹאיִל", "לֹאיִל", "לָאַיִל", "La-ayil", "la.ˈʔa.jil"] // Numbers 28:14
  ]) {
    const control = source.replace(word, pointed);
    assert.deepEqual(ipa(source), ipa(control));
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(control));
      const segment = aligned.segments.find(s => source.slice(s.sourceStart, s.sourceEnd) === word);
      const selected = speech.sourceForTargetSelection(source, aligned.segments,
        { start: segment.targetStart, end: segment.targetEnd });
      assert.deepEqual(ipa(selected), [sound]);
    }
    assert.equal(lev.transliterate(pointed), printed);
  }
  assert.equal(lev.transliterate("בְּיוֹם"), "B'yom"); // construct, no article
  assert.equal(lev.nameReadingsForSpeech("לֹאיִל"), "לֹאיִל".normalize("NFD"));
  // Psalm 105:15 has a soft bet where the parallel in 1 Chronicles 16:22 has a hard bet.
  for (const [w, display, sound] of [["בִמְשִׁיחָי", "Vimshiḥay", "vim.ʃi.ˈxaj"], ["בִּמְשִׁיחָי", "Bimshiḥay", "bim.ʃi.ˈxaj"]]) {
    assert.equal(lev.transliterate(w), display);
    assert.deepEqual(ipa(w), [sound]);
  }
});

test("unaccented dual and pausal -ayim retain the stress before yod", () => {
  for (const [w, marked, sound] of [
    ["לָעֵינַיִם", "לָעֵינַ֖יִם", "la.ʔej.ˈna.jim"],
    ["בְּמֹאזְנָיִם", "בְּמֹאזְנָֽיִם", "be.moz.ˈna.jim"], // Isaiah 40:12
    ["בַשָּׁמָיִם", "בַשָּׁמָ֑יִם", "va.ʃa.ˈma.jim"],
    ["שְׂפָתָיִם", "שְׂפָתָֽיִם", "se.fa.ˈta.jim"],
    ["יוֹמַיִם", "יוֹמַ֖יִם", "jo.ˈma.jim"],
    ["יִרְאַת־שָׁמַיִם", "יִרְאַת־שָׁמַ֖יִם", "jiʁ.ʔat.ʃa.ˈma.jim"]
  ]) {
    assert.deepEqual(ipa(w), [sound]);
    assert.deepEqual(ipa(marked), [sound]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(w), engine.transliterateWithStressMarks(marked));
    }
  }
  for (const [w, sound] of [
    ["מֵחֳלָיִם", "me.xo.la.ˈjim"], ["שְׁפָיִם", "ʃe.fa.ˈjim"], ["פְּתָיִם", "pe.ta.ˈjim"],
    ["הַצְּבָיִם", "ha.t͡se.va.ˈjim"], ["חַיִּים", "xa.ˈjim"], ["יוֹמַיִ֖ם", "jo.ma.ˈjim"]
  ]) assert.deepEqual(ipa(w), [sound], w);
});

test("partial prayer pointing keeps the reading used in the original passage", () => {
  for (const [phrase, word, restored, sound] of [
    ["צְבָאוֹת. מְלא כָל", "מְלא", "מְלֹא", "me.ˈlo"], // Kedushah, Isaiah 6:3
    ["וּקְשַׁרְתֶּם אתָם לְאוֹת", "אתָם", "אֹתָם", "ʔo.ˈtam"], // Shema, Deuteronomy 11:18
    ["לִבְנֵי ערֵב", "ערֵב", "עֹרֵב", "ʔo.ˈʁev"], // Psalm 147:9
    ["חֹק לְיִשׂרָאֵל", "לְיִשׂרָאֵל", "לְיִשְׂרָאֵל", "le.jis.ʁa.ˈʔel"], // Psalm 81:5
    ["יְכַפֵּר עָון", "עָון", "עָוֺן", "ʔa.ˈvon"], // Psalm 78:38
    ["קְטֹרֶת רקַח מַעֲשֵׂה", "רקַח", "רֹקַח", "ˈʁo.kax"] // Exodus 30:35
  ]) {
    const control = phrase.replace(word, restored);
    assert.deepEqual(ipa(phrase), ipa(control));
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(phrase, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(control));
      const s = aligned.segments.find(s => phrase.slice(s.sourceStart, s.sourceEnd) === word);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(phrase, aligned.segments,
        { start: s.targetStart, end: s.targetEnd })), [sound]);
    }
  }
  assert.deepEqual(ipa("עֲשֵׂה עֹשֵׂה עָלָה"), ["ʔa.ˈse", "ʔo.ˈse", "ʔa.ˈla"]);
  const engine = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  assert.equal(engine.nameReadingsForSpeech("ערֵב"), "ערֵב".normalize("NFD"));
});

test("unaccented prayer readings match the locating accents on their Tanach counterparts", () => {
  for (const [bare, witness, sound] of [
    ["יֹאמֵרוּ", "יֹאמֵ֑רוּ", "jo.ˈme.ʁu"], ["יְשַׂבֵּרוּ", "יְשַׂבֵּ֑רוּ", "je.sa.ˈbe.ʁu"],
    ["הַכֶּבֶשׂ", "הַכֶּ֥בֶשׂ", "ha.ˈke.ves"], ["אַשְׂבִּיעֵהוּ", "אַשְׂבִּיעֵ֑הוּ", "ʔas.bi.ˈʔe.hu"],
    ["יְהַלְלֶךָּ", "יְהַלְלֶ֑ךָּ", "je.ha.le.ˈle.ka"], ["חָשַׂכְתָּ", "חָשַׂ֛כְתָּ", "xa.ˈsax.ta"],
    ["מֹאזְנַיִם", "מֹאזְנַ֖יִם", "moz.ˈna.jim"], ["רֹקַח", "רֹ֥קַח", "ˈʁo.kax"]
  ]) {
    assert.deepEqual(ipa(bare), [sound]);
    assert.deepEqual(ipa(witness), [sound]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(bare), engine.transliterateWithStressMarks(witness));
    }
  }
  assert.deepEqual(ipa("יְשַׂבֵּרוּן"), ["je.sa.be.ˈʁun"]); // Psalm 104:27
  assert.deepEqual(ipa("רֹקַ֗ח"), ["ʁo.ˈkax"]); // explicitly marked otherwise
});

test("prayer parallels distinguish an underpointed sin from other words with the same letters", () => {
  // Numbers 6:26 and Psalms 145:15–16, 104:11, 148:11 and 149:2.
  for (const [source, word, pointed, expected] of [
    ["אֵלֶיךָ וְיָשם לְךָ שָׁלוֹם", "וְיָשם", "וְיָשֵׂם", "ve.ja.ˈsem"],
    ["אֵלֶיךָ יְשבֵּרוּ וְאַתָּה", "יְשבֵּרוּ", "יְשַׂבֵּרוּ", "je.sa.ˈbe.ʁu"],
    ["וּמַשבִּיעַ לְכָל חַי", "וּמַשבִּיעַ", "וּמַשְׂבִּיעַ", "u.mas.ˈbi.a"],
    ["חַיְתוֹ שדָי", "שדָי", "שָׂדָי", "sa.ˈdaj"],
    ["לְאֻמִּים. שרִים וְכָל", "שרִים", "שָׂרִים", "sa.ˈʁim"],
    ["יִשְׂרָאֵל בְּעשיו", "בְּעשיו", "בְּעֹשָׂיו", "be.ʔo.ˈsav"]
  ]) {
    const control = source.replace(word, pointed);
    assert.deepEqual(ipa(source), ipa(control));
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(control));
      const s = aligned.segments.find(s => source.slice(s.sourceStart, s.sourceEnd) === word);
      assert.deepEqual(ipa(speech.sourceForTargetSelection(source, aligned.segments,
        { start: s.targetStart, end: s.targetEnd })), [expected]);
    }
  }
  assert.deepEqual(ipa("שַׁדַּי שָׁרִים"), ["ʃa.ˈdaj", "ʃa.ˈʁim"]);
  const engine = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  assert.equal(engine.nameReadingsForSpeech("אֵל שדָי"), "אֵל שדָי".normalize("NFD"));
  assert.equal(engine.nameReadingsForSpeech("לְאֻמִּים.\nשרִים"), "לְאֻמִּים.\nשרִים".normalize("NFD"));
});

test("a missing furtive patach in a prayer edition keeps its vowel and preceding stress", () => {
  for (const [printed, expected] of [
    ["שׁוֹמֵֽע", "ʃo.ˈme.a"], ["יוֹדֵע", "jo.ˈde.a"], // Tachanun and Pirkei Avot
    ["נִיחֹֽח", "ni.ˈxo.ax"], ["הִשְׁגִּֽיח", "hiʃ.ˈgi.ax"], // Yom Kippur Musaf and Psalm 33
    ["יְהוֹשֻֽׁע", "je.ho.ˈʃu.a"], ["לִשְׁלוֹח", "liʃ.ˈlo.ax"], ["רוּח", "ˈʁu.ax"]
  ]) {
    assert.deepEqual(ipa(printed), [expected], printed);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(printed, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(printed + "ַ"));
      assert.equal(aligned.segments[0].sourceEnd, printed.length);
    }
  }
  assert.deepEqual(ipa("שְׁמֵהּ רְעוּתֵהּ"), ["ʃe.ˈmeh", "ʁe.ʔu.ˈteh"]); // Kaddish (Aramaic)
  assert.deepEqual(ipa("פֶּסַח יִשְׁמַע"), ["ˈpe.sax", "jiʃ.ˈma"]); // ordinary final consonants
  assert.deepEqual(ipa("יוֹדֵעְ"), ["jo.ˈde"]); // respect an explicit sh'va
  assert.deepEqual(ipa("יָדֹע־תֵּדַע"), ipa("יָדֹעַ־תֵּדַע")); // Maggid, Genesis 15:13
  assert.deepEqual(ipa("שומע"), []);
});

test("prayer quotations restore missing holam haser before stress and selection", () => {
  for (const [source, word, pointed, expected] of [
    ["אֲשֶׁר אָנכִי מְצַוְּךָ", "אָנכִי", "אָנֹכִי", "ʔa.no.ˈxi"],
    ["וְהָיוּ לְטטָפת בֵּין", "לְטטָפת", "לְטֹטָפֹת", "le.to.ta.ˈfot"],
    ["אֹהָלֶיךָ יַעֲקב", "יַעֲקב", "יַעֲקֹב", "ja.ʔa.ˈkov"],
    ["וַיּאמֶר מֹשֶׁה", "וַיּאמֶר", "וַיֹּאמֶר", "va.ˈjo.meʁ"],
    ["עֶשְׂרֹנִים סלֶת מִנְחָה", "סלֶת", "סֹלֶת", "ˈso.let"],
    ["הַלְלוּהוּ בְּתף וּמָחוֹל", "בְּתף", "בְּתֹף", "be.ˈtof"],
    ["נָמגוּ כֹּל", "נָמגוּ", "נָמֹגוּ", "na.ˈmo.gu"]
  ]) {
    const control = source.replace(word, pointed);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const aligned = engine.transliterateWithAlignment(source, "stressMarks");
      assert.equal(aligned.text, engine.transliterateWithStressMarks(control));
      const seg = aligned.segments.find(s => source.slice(s.sourceStart, s.sourceEnd) === word);
      const selected = speech.sourceForTargetSelection(source, aligned.segments, { start: seg.targetStart, end: seg.targetEnd });
      assert.deepEqual(ipa(selected), [expected]);
    }
    assert.deepEqual(ipa(source), ipa(control));
  }
  assert.deepEqual(ipa("וַיֹּאמֶ֔ר"), ["va.jo.ˈmeʁ"]); // an explicit final accent
  const engine = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  assert.equal(engine.nameReadingsForSpeech("אֶרְדּף"), "אֶרְדּף".normalize("NFD"));
  assert.equal(engine.transliterate("לטטפת"), "לטטפת");
});

test("a holam encoded in place of a sin dot preserves the letter's actual vowel", () => {
  for (const [printed, pointed, expected] of [
    ["תַּֽעֲשֶֹ֖ה", "תַּֽעֲשֶׂ֖ה", "ˌta.ʔa.ˈse"],
    ["כְּבָשִֹ֨ים", "כְּבָשִׂ֨ים", "ke.va.ˈsim"],
    ["מַעֲשֵֹ֣ה", "מַעֲשֵׂ֣ה", "ma.ʔa.ˈse"],
    ["יִשָֹרָאֵל", "יִשְׂרָאֵל", "jis.ʁa.ˈʔel"],
    ["נשֵֹֽׁא", "נֹשֵֽׂא", "no.ˈse"], // Exodus 34:7 in Tachanun
    ["מַשְֹׁטִין", "מַשְׂטִין", "mas.ˈtin"] // Tefilat HaDerekh
  ]) {
    assert.deepEqual(ipa(printed), [expected], printed);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithAllStressMarks(printed), engine.transliterateWithAllStressMarks(pointed));
      assert.equal(engine.transliterateWithAlignment(printed).segments[0].sourceEnd, printed.length);
    }
  }
  assert.deepEqual(ipa("עָשִׁיתָ"), ["ʔa.ʃi.ˈta"]); // explicit shin
  const engine = new HebrewTransliterator.Transliterator(HebrewRulesets.levShalem);
  assert.equal(engine.nameReadingsForSpeech("משֶֹה"), "משֶֹה".normalize("NFD")); // preceding mem can own the dot
});

test("paired poetic geresh marks the word opening while revia locates the stress", () => {
  for (const [word, expected] of [
    ["וּ֝צְדָקָ֗ה", "ut͡s.da.ˈka"], // Psalm 24:5
    ["וּ֝פְדֵ֗נוּ", "uf.ˈde.nu"], // Psalm 44:27
    ["וּ֝שְׁנוֹתֶ֗יךָ", "uʃ.no.ˈte.xa"], // Psalm 102:28
    ["לֵ֝צִ֗ים", "le.ˈt͡sim"] // Psalm 1:1
  ]) {
    assert.deepEqual(ipa(word), [expected]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithAllStressMarks(word), engine.transliterateWithAllStressMarks(word.replace("\u059d", "")));
    }
  }
  assert.deepEqual(ipa("וּֽ֝צְדָקָ֗ה"), ["ˌu.t͡se.da.ˈka"]); // independent meteg
  assert.deepEqual(ipa("נָ֝וְךָ֗"), ["nav.ˈxa"]); // Job 5:24 retains the written gadol
});

test("unaccented -ekha and -einu endings retain the stress of their pointed parallels", () => {
  for (const [plain, marked, expected] of [
    ["בְּרַחֲמֶיךָ", "בְּרַחֲמֶ֣יךָ", "be.ʁa.xa.ˈme.xa"], // Nehemiah 9:19
    ["יְדִידֶיךָ", "יְדִידֶ֑יךָ", "je.di.ˈde.xa"], // Psalm 60:7
    ["חַיֵּינוּ", "חַיֵּ֖ינוּ", "xa.ˈjej.nu"], // Isaiah 38:20
    ["שְׂפָתֵינוּ", "שְׂפָתֵ֣ינוּ", "se.fa.ˈtej.nu"], // Psalm 12:5
    ["כָּל־יְדִידֶיךָ", "כָּל־יְדִידֶ֑יךָ", "kol.je.di.ˈde.xa"]
  ]) {
    assert.deepEqual(ipa(plain), [expected]);
    assert.deepEqual(ipa(plain), ipa(marked));
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(plain), engine.transliterateWithStressMarks(marked));
    }
  }
  assert.deepEqual(ipa("יְדִידֶיךָ֔"), ["je.di.de.ˈxa"]); // an explicit final accent
  assert.deepEqual(ipa("אֹיְבֵיכֶם"), ["ʔo.je.vej.ˈxem"]); // distinct plural ending
});

test("unaccented prayer-book verbs, nouns and Adoneinu retain their attested stress", () => {
  for (const [plain, marked, expected] of [
    ["גָּזַלְנוּ", "גָּזַֽלְנוּ", "ga.ˈzal.nu"], ["חָמַסְנוּ", "חָמַֽסְנוּ", "xa.ˈmas.nu"],
    ["סַרְנוּ", "סַֽרְנוּ", "ˈsaʁ.nu"], ["סָלַחְתִּי", "סָלַ֖חְתִּי", "sa.ˈlax.ti"],
    ["פֶּסַח", "פֶּ֥סַח", "ˈpe.sax"], ["שֶׁמֶן", "שֶׁ֖מֶן", "ˈʃe.men"],
    ["פֶּרֶק", "פֶּֽרֶק", "ˈpe.ʁek"], ["נֵצַח", "נֵ֣צַח", "ˈne.t͡sax"],
    ["נֶגֶב", "נֶ֥גֶב", "ˈne.gev"], ["תֹּאַר", "תֹּ֖אַר", "ˈto.ʔaʁ"],
    ["אֲדוֹנֵינוּ", "אֲדוֹנֵ֣ינוּ", "ʔa.do.ˈnej.nu"], ["אֲדֹנֵינוּ", "אֲדֹנֵ֑ינוּ", "a.do.ˈnej.nu"]
  ]) {
    assert.deepEqual(ipa(plain), [expected], plain);
    assert.deepEqual(ipa(plain), ipa(marked), marked);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(plain), engine.transliterateWithStressMarks(marked), plain);
    }
  }
  for (const word of ["וַאֲדֹנֵינוּ", "לַאֲדוֹנֵינוּ", "כַּאדונֵינוּ", "לַאדונֵינוּ"]) {
    assert.match(ipa(word)[0], /ˈnej\.nu$/u, word);
  }
  assert.deepEqual(ipa("שֶׁמֶ֥ן"), ["ʃe.ˈmen"]); // A locating accent overrides the fallback.
});

test("attested undotted sins and Yizkor spellings survive selection and speech preparation", () => {
  for (const [printed, pointed] of [
    ["וְעָשוּ", "וְעָשׂוּ"], ["לַעֲשות", "לַעֲשׂוֹת"], ["וְלַעֲשות", "וְלַעֲשׂוֹת"],
    ["לְיִשרָאֵל", "לְיִשְׂרָאֵל"], ["וְיִשרָאֵל", "וְיִשְׂרָאֵל"], ["רֶמֶש", "רֶמֶשׂ"],
    ["וְעָש֨וּ", "וְעָשׂ֨וּ"], ["נֶײֽדֶר", "נֶֽדֶר"], ["קַײֽלּוּ", "קַֽלּוּ"]
  ]) {
    const source = "שָׁלוֹם " + printed + " כֵּן";
    for (const choice of ["e", "ei"]) {
      const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
      const pronunciation = text => speech.prepareAzureHebrew(text, voice).lexicon.map(entry => entry.phoneme);
      const expected = pronunciation(pointed);
      assert.equal(expected.length, 1);
      assert.deepEqual(pronunciation(source), pronunciation(source.replace(printed, pointed)));
      for (const style of HebrewRulesets.all) {
        const engine = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice));
        const result = engine.transliterateWithAlignment(source, "stressMarks");
        assert.equal(result.text, engine.transliterateWithStressMarks(source.replace(printed, pointed)), printed);
        assert.equal(result.segments.length, 3);
        const middle = result.segments[1];
        assert.equal(source.slice(middle.sourceStart, middle.sourceEnd), printed);
        const selected = speech.sourceForTargetSelection(source, result.segments, { start: middle.targetStart, end: middle.targetEnd });
        assert.deepEqual(pronunciation(selected), expected);
      }
    }
  }
  assert.deepEqual(ipa("וְעָשׁוּ"), ["ve.ʔa.ˈʃu"]); // Keep an explicitly marked shin.
  const engine = new HebrewTransliterator.Transliterator(HebrewRulesets.mishkanTefilah);
  assert.equal(engine.transliterate("װײס"), "װײס");
});

test("prayer-book sins take the reading of their pointed parallels and retain source accents", () => {
  for (const [printed, pointed] of [
    ["בְּמַשָּא", "בְּמַשָּׂא"], ["הַשָדֶ֑ה", "הַשָּׂדֶ֑ה"], ["הַשָּעִיר", "הַשָּׂעִיר"],
    ["עָשִֹ֨יתָ֙", "עָשִׂ֨יתָ֙"], ["הַנְּשוּאִים", "הַנְּשׂוּאִים"], ["יָשִים", "יָשִׂים"],
    ["שֶׁעָשוּ", "שֶׁעָשׂוּ"], ["שֶׁעָשָה", "שֶׁעָשָׂה"], ["נַעֲשוּ", "נַעֲשׂוּ"],
    ["וַתַּעַש", "וַתַּעַשׂ"], ["וַיֶּחֱשף", "וַיֶּחֱשֹׂף"], ["וְשנְאֵי", "וְשֹׂנְאֵי"],
    ["חֲשֹךְ", "חֲשֹׂךְ"], ["חֲשךְ", "חֲשֹׂךְ"]
  ]) {
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(printed), engine.transliterateWithStressMarks(pointed), printed);
    }
    assert.deepEqual(ipa(printed), ipa(pointed), printed);
  }
  assert.deepEqual(ipa("וַיֶּחֱשף"), ["va.je.xe.ˈsof"]); // Psalm 29:9, returning the Torah
  assert.deepEqual(ipa("שֶׁעָשוּ"), ["ʃe.ʔa.ˈsu"]); // Only the second letter shin is undotted.
  assert.deepEqual(ipa("יָשִׁים"), ["ja.ˈʃim"]); // The user's explicit shin dot wins.
});

test("construct maaseh retains tzere when selected from either column", () => {
  const word = "מַעֲשה", control = "מַעֲשֵׂה";
  for (const choice of ["e", "ei"]) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    const pronunciation = text => speech.prepareAzureHebrew(text, voice).lexicon.map(e => e.phoneme);
    const expected = pronunciation(control);
    assert.deepEqual(expected, [choice === "ei" ? "ma.ʔa.ˈsej" : "ma.ʔa.ˈse"]);
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice));
      for (const head of ["יָדֶיךָ", "רוֹקֵחַ", "יְדֵי", "יָדָיו"]) {
        const source = word + " " + head;
        const aligned = engine.transliterateWithAlignment(source, "stressMarks");
        assert.equal(aligned.text, engine.transliterateWithStressMarks(control + " " + head));
        assert.deepEqual(pronunciation(source), pronunciation(control + " " + head));
        assert.deepEqual(pronunciation(speech.selectedOrAll(source, { start: 0, end: word.length }, aligned.segments)), expected);
        assert.deepEqual(pronunciation(speech.sourceForTargetSelection(source, aligned.segments,
          { start: 0, end: aligned.segments[0].targetEnd })), expected);
      }
      assert.equal(engine.transliterateWithAlignment(word + ". יָדָיו").segments[0].spokenReading, undefined);
    }
  }
});

test("printer's hyphens, pronounced taryag and wide letters keep one word and one selection", () => {
  for (const [printed, ordinary] of [
    ["יְ‑יָ", "יְיָ"], ["אֱ‑לֹהֵינוּ", "אֱלֹהֵינוּ"], ["אֱ-לֹהֵינוּ", "אֱלֹהֵינוּ"],
    ["תַּרְיַ״ג", "תַּרְיַג"], ['וְתַרְיַ"ג', "וְתַרְיַג"], ["ﬣַנִּזְרָֽק", "הַנִּזְרָֽק"],
    ["ﬣ׳", "ה׳"], ["אֱלֹﬣֵֽינוּ", "אֱלֹהֵֽינוּ"], ["לְמֶֽﬥֶךְ", "לְמֶֽלֶךְ"]
  ]) {
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      const prefix = "שָׁלוֹם ";
      const text = prefix + printed + " כֵּן";
      const result = engine.transliterateWithAlignment(text, "stressMarks");
      assert.equal(result.text, engine.transliterateWithStressMarks(text.replace(printed, ordinary)));
      assert.equal(result.segments.length, 3);
      const middle = result.segments[1];
      assert.equal(text.slice(middle.sourceStart, middle.sourceEnd), printed);
      const selected = speech.sourceForTargetSelection(text, result.segments, { start: middle.targetStart, end: middle.targetEnd });
      assert.deepEqual(ipa(selected), ipa(ordinary));
      assert.equal(engine.unvocalizedWords(printed).length, 0);
    }
    assert.deepEqual(speech.prepareAzureHebrew(printed, audio), speech.prepareAzureHebrew(ordinary, audio));
  }
  assert.deepEqual(ipa("תַּרְיַ״ג"), ["taʁ.ˈjag"]);
  assert.deepEqual(ipa("יְ‑יָ אֱ‑לֹהֵינוּ"), ipa("אֲדֹנָי אֱלֹהֵינוּ"));
  assert.deepEqual(ipa("עַל-יְדֵי"), ipa("עַל יְדֵי"));
  assert.deepEqual(ipa("יוֵ‑יָ"), ipa("יוֵ יָ"));
  assert.deepEqual(ipa('זצ"ל'), []);
});

test("a fifth item is silent in a sequence, an imported segment and selections", () => {
  const verse = "ה תַּעֲרֹךְ לְפָנַי";
  const ref = "Siddur Ashkenaz, Shabbat, Third Meal, Mizmor LeDavid 5";
  const source = "4. ד שָׁלוֹם\r\n5. " + verse + "\r\n6. ו שָׁלוֹם";
  const masked = speech.withoutHebrewListNumbers(source);
  assert.equal(masked, source.replace("5. ה", "5.  "));
  assert.equal(speech.withoutHebrewListNumbers(verse, ref), " " + verse.slice(1));
  assert.deepEqual(ipa(source), ipa(masked));
  const start = source.indexOf(verse);
  assert.deepEqual(ipa(speech.selectedOrAll(masked, { start, end: start + verse.length })), ipa(verse.slice(1)));
  assert.equal(speech.withoutHebrewListNumbers(verse), verse);
  assert.deepEqual(ipa("ה שֹׁמְרִי"), ipa("אֲדֹנָי שֹׁמְרִי"));
  assert.deepEqual(ipa("ה׳"), ipa("אֲדֹנָי"));
});

test("MAM-backed kamatz readings apply before stress assignment and retain an explicit meteg", () => {
  for (const [ordinary, marked] of [
    ["עַד־עָמְד֛וֹ", "עַד־עׇמְד֛וֹ"], ["תָעָבְדֵ֑ם", "תׇעׇבְדֵ֑ם"],
    ["תָֽעָבְדֵ֔ם", "תָֽעׇבְדֵ֔ם"], ["וַיָּשָׁב֩", "וַיָּשׇׁב֩"],
    ["שָׁלְטָנְה֑וֹן", "שׇׁלְטָנְה֑וֹן"], ["בְ֭אָהָלְךָ", "בְ֭אׇהׇלְךָ"]
  ]) {
    for (const style of HebrewRulesets.all) {
      const engine = new HebrewTransliterator.Transliterator(style);
      assert.equal(engine.transliterateWithStressMarks(ordinary), engine.transliterateWithStressMarks(marked));
    }
    assert.deepEqual(ipa(ordinary), ipa(marked));
  }
  assert.deepEqual(ipa("עַד־עָמְד֛וֹ"), ["ʔad.ʔom.ˈdo"]);
  assert.notDeepEqual(ipa("תָֽעָבְדֵ֔ם"), ipa("תׇעׇבְדֵ֔ם"));
});

test("plain tzere in Yisrael and prefixed Eloheinu follows the preference; stress stays on hei", () => {
  for (const choice of ["e", "ei"]) {
    const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, choice));
    for (const style of establishedStyles(HebrewRulesets)) {
      const engine = new HebrewTransliterator.Transliterator(speech.rulesetForTzere(style, choice));
      assert.equal(engine.transliterate("יִשרָאֵל"), "Yisra" + choice + "l");
      const prefixed = style === HebrewRulesets.mishkanTefilah ? "BeYisra" : "Beyisra";
      assert.equal(engine.transliterate("בְּיִשרָאֵל"), prefixed + choice + "l");
      assert.equal(engine.transliterate("כֵּאלֹהֵינוּ"), "K" + choice + "loheinu");
      assert.equal(engine.transliterate("לֵאלהֵינוּ"), "L" + choice + "loheinu");
    }
    const prepared = speech.prepareAzureHebrew("יִשרָאֵל כֵּאלֹהֵינוּ לֵאלהֵינוּ", voice);
    const vowel = choice === "ei" ? "ej" : "e";
    assert.deepEqual(prepared.lexicon.map(entry => entry.phoneme),
      ["jis.ʁa.ˈ" + vowel + "l", "k" + vowel + ".lo.ˈhej.nu", "l" + vowel + ".lo.ˈhej.nu"]);
  }
});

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
  assert.equal(display.transliterate("מִי אֵל כָּמֽוֹךָ: נֹשֵׂא עָו\u200dֹן:"), "Mi Eil kamocha: Nosei avon:");
  assert.deepEqual(ipa(words[0]), ["ʔa.ˈvon"]);
  assert.deepEqual(ipa("אוֹר"), ["ˈʔoʁ"]);
  assert.equal(display.transliterate("👩‍🏫"), "👩‍🏫");
});

test("editorial controls preserve the entire Hebrew word, stress and selection in every style", () => {
  const words = [
    "יְרוּשָׁלַ֑\u200dִם", "יְֽרוּשָׁלָ֗\u200dִם", "בִּירוּשָׁלָֽ\u200dִם",
    "וּבִירֽוּשָׁלַ֖\u200dִם", "וִירֽוּשָׁלָ֑\u200dִם", "וְלִירוּשָׁלַ֖\u200dִם",
    "כִּירוּשָׁלָ֑\u200dִם", "מִירוּשָׁלָֽ\u200dִם", "בׇּ\u200d֣מֳתֵי", "אֱ\u200dלֹהִים",
    "אָֽ\u200eתָּה", "אֱלֽ\u200eוֹהַּ", "אֱלהֵֽ\u200eינוּ", "בָּֽ\u200eנוּ",
    "בְּרַחֲמֶֽ\u200eיךָ", "הושִׁיעֵֽ\u200eנוּ", "וַעֲנֵֽ\u200eנוּ", "לְמַֽ\u200eעַן",
    "מֶֽ\u200eלֶךְ", "מַלְכֵּ\u200eֽנוּ", "עֵינֵֽ\u200eינוּ", "שְׁמֶֽ\u200eךָ",
    "תוֹחַלְתֵּֽ\u200eנוּ", "יְדַכְּא\u200fוּ"
  ];
  for (const word of words) {
    const joined = word.replace(/[\u200d-\u200f]/gu, "");
    for (const style of HebrewRulesets.all) {
      const display = new HebrewTransliterator.Transliterator(style);
      const prefix = "📖 שָׁלוֹם ";
      const passage = prefix + word + " שָׁלוֹם";
      const aligned = display.transliterateWithAlignment(passage, "stressMarks");
      assert.equal(aligned.text, display.transliterateWithStressMarks(passage.replace(word, joined)));
      assert.equal(display.transliterate(word), display.transliterate(joined));
      assert.equal(aligned.segments.length, 3);
      const segment = aligned.segments[1];
      assert.equal(segment.sourceStart, prefix.length);
      assert.equal(segment.sourceEnd, prefix.length + word.length);
      assert.equal(display.unvocalizedWords(word).length, 0);
      const selected = speech.sourceForTargetSelection(passage, aligned.segments,
        { start: segment.targetStart, end: segment.targetStart + 1 });
      assert.deepEqual(ipa(selected), ipa(joined));
    }
    assert.deepEqual(speech.prepareAzureHebrew(word, audio), speech.prepareAzureHebrew(joined, audio));
  }
  assert.deepEqual(ipa(words[0]), ["je.ʁu.ʃa.ˈla.jim"]);
});

test("editorial controls respect maqaf, name, qere and real word boundaries", () => {
  const display = new HebrewTransliterator.Transliterator(HebrewRulesets.mishkanTefilah);
  const group = "עַל\u00ad־דִּגְלוֹ׃";
  assert.equal(display.transliterate(group), display.transliterate("עַל־דִּגְלוֹ׃"));
  assert.deepEqual(ipa(group), ["ʔal.dig.ˈlo"]);
  assert.deepEqual(ipa("(ירושלם) [יְרוּשָׁלַ֑\u200dִם]"), ["je.ʁu.ʃa.ˈla.jim"]);
  assert.deepEqual(ipa("כַּ\u200eיי"), ipa("כַּיי"));
  assert.equal(display.transliterate("יְהֹוָה\u2009מֶֽלֶךְ"), "Adonai\u2009melech");
  assert.equal(display.transliterateWithAlignment("לְכוּ\u202fנְרַנְּנָה").segments.length, 2);
  assert.equal(display.transliterate("left\u00adhand 👩‍🏫"), "left\u00adhand 👩‍🏫");
});

test("the two attested space repairs preserve the original Hebrew selection boundaries", () => {
  const first = "לֹהֵינו ּ", second = "לָדַעַת", single = "בֵּרְ ֒כוֹ";
  const source = single + " " + first + second;
  const corrected = ["בֵּרְ֒כוֹ", "לֹהֵינוּ", second];
  for (const style of HebrewRulesets.all) {
    const display = new HebrewTransliterator.Transliterator(style);
    const result = display.transliterateWithAlignment(source, "stressMarks");
    assert.equal(result.text, display.transliterateWithStressMarks(corrected.join(" ")));
    assert.deepEqual(Array.from(result.segments, s => source.slice(s.sourceStart, s.sourceEnd)), [single, first, second]);
    result.segments.forEach((s, i) => {
      const selected = speech.sourceForTargetSelection(source, result.segments,
        { start: s.targetStart, end: s.targetEnd });
      assert.deepEqual(ipa(selected), ipa(corrected[i]));
    });
    // The same cantillation sign before a different word does not join them.
    assert.equal(display.transliterateWithAlignment("לֵב ֒כוֹ").segments.length, 2);
  }
  assert.deepEqual(speech.prepareAzureHebrew(source, audio), speech.prepareAzureHebrew(corrected.join(" "), audio));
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
  assert.deepEqual(ipa("לְךָ֨־שָׁלוֹם֙"), ["le.ˌxa.ʃa.ˈlom"]);
});

test("verse-final silluq outranks earlier meteg, including in maqaf groups", () => {
  for (const [verseFinal, expected] of [
    ["יִֽהְיֽוּ׃", "ˌjih.ˈju"], ["וִֽחְיֽוּ׃", "ˌvix.ˈju"], ["אֶת־יִֽהְיֽוּ׃", "ʔet.ˌjih.ˈju"]
  ]) {
    assert.deepEqual(ipa(verseFinal), [expected]);
    assert.match(audio.transliterateWithAllStressMarks(verseFinal, { primaryOnly: true }), /u\u0301:$/u);
  }
  // Outside a verse ending, keep the established meteg interpretation.
  assert.deepEqual(ipa("יִֽהְיֽוּ"), ["ˈjih.ˌju"]);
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

const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const style = HebrewRulesets.rhodesli;
const display = new Transliterator(style);
const voice = new Transliterator(speech.speechRuleset(style, "e"));
const audio = text => speech.prepareAzureHebrew(text, voice);

test("Turkish Teilim uses the Turkish alphabet without merging separate sounds or vowels", () => {
  for (const [source, expected] of [
    ["שִׁיר צִיּוֹן. אִם־יְהוָה. צַדִּיק", "Şir TSiyón. İm Adonáy. TSadík"],
    ["מִזְמוֹר לְדָוִד", "Mizmór leDavíd"],
    ["אַשְׁרֵי הָאִישׁ", "Aşré aíş"],
    ["רְשָׁעִים אֲדֹנָי", "Reşaím Adonáy"],
    ["שְׂחוֹק יִשְׂחָק", "Sehók yishák"],
    ["שָׁלוֹם אֱלֹהֵינוּ", "Şalóm Eloénu"]
  ]) {
    const marked = display.transliterateWithStressMarks(source);
    assert.equal(marked.normalize("NFC"), expected);
    assert.equal(marked.replace(/[\u0300\u0301]/gu, ""), display.transliterate(source));
  }
  assert.equal(display.transliterate("English sh, kh, tz. שִׁיר"), "English sh, kh, tz. Şir");
});

test("Turkish Psalm readings carry through to the pronunciation lexicon", () => {
  for (const [source, marked, ipa] of [
    ["רָגְשׁוּ טָמְנוּ נָתְנוּ אֲנַחְנוּ", "Rageşú tamenú natenú anáhnu",
      ["ʁa.ge.ˈʃu", "ta.me.ˈnu", "na.te.ˈnu", "ʔa.ˈnax.nu"]],
    ["וַיְשַׁבֵּר יֹאמְרוּ וּֽקְרָב", "Vayşabér yomerú úkrav", ["vaj.ʃa.ˈbeʁ", "jo.me.ˈʁu", "ˈuk.ʁav"]],
    ["לַמְנַצֵּחַ הַמְלַמֵּד", "Lamnatséah amlaméd", ["lam.na.ˈt͡se.ax", "am.la.ˈmed"]],
    ["צׇהֳרָיִם אׇהֳלוֹ פׇּעֳלוֹ כׇּל", "TSaoráyim aoló paoló kol",
      ["t͡sa.o.ˈʁa.jim", "ʔa.o.ˈlo", "pa.ʔo.ˈlo", "ˈkol"]],
    ["שׇֽׁמְרֵ֥נִי שׇׁמְרֵנִי", "Şámeréni şomréni", ["ˌʃa.me.ˈʁe.ni", "ʃom.ˈʁe.ni"]],
    ["שׇׁ֥מְרָ֣ה שׇׁמְרָה", "Şámerá şomrá", ["ˌʃa.me.ˈʁa", "ʃom.ˈʁa"]],
    ["חׇ֫פְשִׁ֥י", "Hófşí", ["ˌxof.ˈʃi"]],
    ["לְחַסְדּֽוֹ וְ֝חַסְדּ֗וֹ", "Lehasdó vehasdó", ["le.has.ˈdo", "ve.has.ˈdo"]],
    ["קֹרִ֥אים הַלְעוֹלָם", "Korím alolám", ["ko.ˈʁim", "al.ʔo.ˈlam"]]
  ]) {
    assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"), marked);
    assert.deepEqual(audio(source).lexicon.map(entry => entry.phoneme), ipa);
  }
});

test("Psalm 150 keeps both halves of AleluYa selectable and one pronunciation", () => {
  const source = "הַלְלוּ־יָהּ ׀ הַלְלוּ אֵל בְּקָדְשׁוֹ";
  const {text, segments} = display.transliterateWithAlignment(source, "text", "Psalms 150:1");
  assert.equal(text, "AleluYa alelu El bekodşo");
  assert.deepEqual(Array.from(segments, part => text.slice(part.targetStart, part.targetEnd)),
    ["Alelu", "Ya", "alelu", "El", "bekodşo"]);
  assert.equal(audio(source).lexicon[0].phoneme, "a.le.lu.ˈja");
});

test("Rhodesli Hallel matches the approved display, synthesis spelling and IPA", () => {
  const source = "הוֹדוּ לַיהוָה כִּי טוֹב, כִּי לְעוֹלָם חַסְדּוֹ. בָּרוּךְ הַבָּא בְּשֵׁם יְהוָה.";
  assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"),
    "Odú l’Adonáy ki tov, ki leolám hasdó. Barúh abá beşém Adonáy.");
  assert.equal(display.transliterate(source), "Odu l’Adonay ki tov, ki leolam hasdo. Baruh aba beşem Adonay.");
  const result = audio(source);
  assert.equal(result.text, "אוֹדוּ לַאדֹנָי כִּי טוֹב, כִּי לְעוֹלָם חַסְדּוֹ. בָּרוּךְ אַבָּא בְּשֵׁם אֲדֹנָי.".normalize("NFC"));
  assert.deepEqual(result.lexicon.map(e => e.phoneme), [
    "o.ˈdu", "la.do.ˈnaj", "ki", "ˈtov", "le.o.ˈlam", "has.ˈdo", "ba.ˈʁux", "a.ˈba", "be.ˈʃem", "a.do.ˈnaj"
  ]);
});

test("Turkish & Rhodesli keep the light h in both spellings of hasdo and after prefixes", () => {
  const source = "כִּי לְעוֹלָם חַסְדּוֹ, כִּי לְעוֹלָם חַסְדֹּ.";
  assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"), "Ki leolám hasdó, ki leolám hasdó.");
  assert.deepEqual(audio(source).lexicon.map(entry => entry.phoneme), ["ki", "le.o.ˈlam", "has.ˈdo", "has.ˈdo"]);
  for (const [word, expected] of [
    ["חַסְדֹ", "has.ˈdo"], ["לְחַסְדֹּֽ", "le.has.ˈdo"], ["וְ֝חַסְדֹּ֗", "ve.has.ˈdo"],
    ["בְּחַסְדֹּ", "be.has.ˈdo"], ["כִּי־חַסְדֹּ", "ki.has.ˈdo"], ["חַסְדֶּךָ", "xas.ˈde.xa"]
  ]) assert.equal(audio(word).lexicon[0].phoneme, expected, word);
});

test("pointing, cantillation, source selection and maqaf retain the Rhodesli readings", () => {
  const source = "הֹד֣וּ לַיהֹוָ֣ה כִּי־ט֑וֹב כִּ֖י לְעֹלָ֣ם חַסְדּֽוֹ׃";
  const aligned = display.transliterateWithAlignment(source, "stressMarks", "Psalms 118:1");
  assert.equal(aligned.text.normalize("NFC"), "Odú l’Adonáy ki tov ki leolám hasdó.");
  assert.deepEqual(audio(source).lexicon.map(e => e.phoneme),
    ["o.ˈdu", "la.do.ˈnaj", "ki.ˈtov", "ki", "le.o.ˈlam", "has.ˈdo"]);
  const start = source.indexOf("חַ");
  const selected = speech.selectedOrAll(source, { start, end: source.length - 1 }, aligned.segments);
  assert.deepEqual(audio(selected).lexicon.map(e => e.phoneme), ["has.ˈdo"]);
  const joined = audio("כִּי־חַסְדוֹ").lexicon[0];
  assert.equal(joined.grapheme, "כִּיחַסְדוֹ".normalize("NFC"));
  assert.equal(joined.phoneme, "ki.has.ˈdo");
  for (const name of ["יְהוָה", "יי", "ה׳"]) assert.equal(audio(name).lexicon[0].phoneme, "a.do.ˈnaj");
});

test("Turkish heh stays silent while chet and khaf have independent spelling controls", () => {
  const words = "הוֹלֵךְ חֶסֶד מַלְכָּהּ";
  assert.equal(display.transliterate(words), "Oleh hesed malka");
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
  assert.equal(alternate.transliterate("בָּרוּךְ הַבָּא חַסְדּוֹ חֶסֶד בְּשֵׁם"), "Baruch aba khasdo khesed beşem");
  assert.equal(alternate.transliterate("אֱלֹהֶיךָ מִשְׁנֶה שְׁתֵּי"), "Eloecha mişne şte");
});

test("Psalm 95 keeps the vowels of prefixed Hu, the suffix -hu, and Eloheinu distinct", () => {
  const fifth = "אֲשֶׁר־ל֣וֹ הַ֭יָּם וְה֣וּא עָשָׂ֑הוּ וְ֝יַבֶּ֗שֶׁת יָדָ֥יו יָצָֽרוּ׃";
  const seventh = "כִּ֘י־ה֤וּא אֱלֹהֵ֗ינוּ וַאֲנַ֤חְנוּ עַ֣ם מַ֭רְעִיתוֹ וְצֹ֣אן יָד֑וֹ הַ֝יּ֗וֹם אִֽם־בְּקֹל֥וֹ תִשְׁמָֽעוּ׃";
  const aligned = display.transliterateWithAlignment(fifth, "stressMarks", "Psalms 95:5");
  assert.equal(aligned.text.normalize("NFC"), "Aşer lo ayám veÚ asáu veyabéşet yadáv yatsáru.");
  assert.deepEqual(audio(fifth).lexicon.slice(2, 4).map(e => e.phoneme), ["ve.ˈu", "ʔa.ˈsa.u"]);
  const { sourceStart, sourceEnd } = aligned.segments.find(s => s.targetStart === aligned.text.indexOf("veU"));
  const selected = speech.selectedOrAll(fifth, { start: sourceStart, end: sourceEnd }, aligned.segments);
  assert.equal(selected, "וְה֣וּא");
  assert.deepEqual(audio(selected).lexicon.map(e => e.phoneme), ["ve.ˈu"]);
  assert.match(display.transliterateWithStressMarks(seventh).normalize("NFC"), /^Kí Ú Eloénu /u);
  assert.deepEqual(audio(seventh).lexicon.slice(0, 2).map(e => e.phoneme), ["ˌki.ˈu", "e.lo.ˈe.nu"]);
  assert.equal(display.transliterate("כִּי הוּא אֱלֹהֵינוּ"), "Ki U Eloenu");
  assert.equal(display.transliterate("מִי הוּא הָאִישׁ"), "Mi u aiş");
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
  assert.equal(display.transliterateWithStressMarks("אֲדֹנָי יהוה").normalize("NFC"), "Adonáy Eloím");
  assert.equal(display.transliterateWithStressMarks("אֵין כֵּאלֹהֵינוּ").normalize("NFC"), "En Keloénu");
  assert.deepEqual(audio("וַֽיְהִ֖י הָֽיְתָ֖ה").lexicon.map(e => e.phoneme), ["ˌva.ˈji", "ˌa.je.ˈta"]);
});

test("Turkish Kaddish closes pur- and al- across prayer-book spellings", () => {
  for (const [words, marked, ipa] of [
    [["פּוּרְקָנֵהּ", "פּוּרְ֒קָנֵהּ", "פּוּרְקָנֵה", "פֻּרְקָנֵהּ", "פֻּרְקָנֵיהּ"], "Purkané", "puʁ.ka.ˈne"],
    [["עָלְמַיָּא", "עָלְ֒מַיָּא", "עָלְמַיָא", "עָלְ֒מַיָא"], "Almayá", "al.ma.ˈja"],
    [["עֵלְמָיֵֽא"], "Elemayé", "ʔe.le.ma.ˈje"] // Ezra 4:9
  ]) {
    for (const word of words) {
      assert.equal(display.transliterateWithStressMarks(word).normalize("NFC"), marked, word);
      assert.equal(display.transliterate(word), marked.normalize("NFD").replace(/\u0301/gu, ""), word);
      assert.equal(audio(word).lexicon[0].phoneme, ipa, word);
    }
  }
  assert.equal(audio("עָֽלְמַיָּֽא").lexicon[0].phoneme, "ˌal.ma.ˈja");
});

test("Turkish Ha Lahma Anya keeps kal distinct from kol in the same audio and in selections", () => {
  const source = "כָּל דִכְפִין, כָּל דִצְרִיךְ. מִן כָּל בִּרְכָתָא";
  const { text, segments } = display.transliterateWithAlignment(source, "stressMarks");
  assert.equal(text.normalize("NFC"), "Kal dihfín, kal ditsríh. Min kol birhatá");
  assert.equal(display.transliterate(source), "Kal dihfin, kal ditsrih. Min kol birhata");
  assert.deepEqual(audio(source).lexicon.map(e => e.phoneme),
    ["ˈkal", "dix.ˈfin", "dit͡s.ˈʁix", "ˈmin", "ˈkol", "biʁ.xa.ˈta"]);
  for (const [index, phoneme] of [[0, "ˈkal"], [2, "ˈkal"], [5, "ˈkol"]]) {
    const { sourceStart: start, sourceEnd: end } = segments[index];
    assert.equal(source.slice(start, end), "כָּל");
    assert.equal(audio(speech.selectedOrAll(source, { start, end }, segments)).lexicon[0].phoneme, phoneme);
  }
  assert.equal(display.transliterate("כׇּל דִכְפִין. כָּל. דִצְרִיךְ. כָּל־יִשְׂרָאֵל"), "Kol dihfin. Kol. Ditsrih. Kol Yisrael");
  assert.equal(audio("כָּל־דִּכְפִין").lexicon[0].phoneme, "kal.dix.ˈfin");
  assert.equal(audio("כׇּל דִצְרִיךְ").lexicon[0].phoneme, "ˈkol");
});

test("Turkish prefixed divine names display the final accent already heard in speech", () => {
  for (const source of ["אֵל בַּֽיהֹוָ֑ה וַֽיהֹוָ֞ה כַּיהֹוָ֥ה מֵיְהֹוָ֖ה לַיהוָה", "אֵל ביהוה ויהוה כיהוה מיהוה ליהוה"]) {
    assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"),
      "El b’Adonáy v’Adonáy k’Adonáy meAdonáy l’Adonáy");
    assert.equal(display.transliterate(source), "El b’Adonay v’Adonay k’Adonay meAdonay l’Adonay");
    assert.deepEqual(audio(source).lexicon.map(e => e.phoneme),
      ["ˈel", "ba.do.ˈnaj", "va.do.ˈnaj", "ka.do.ˈnaj", "me.ʔa.do.ˈnaj", "la.do.ˈnaj"]);
  }
  assert.equal(display.transliterateWithStressMarks("בַיהוָה אֲדֹנָי").normalize("NFC"), "Vadonáy Eloím");
});

test("mappiq keeps the furtive patach and neither adds h nor echoes a vowel in Kaddish", () => {
  for (const [source, marked, phonemes] of [
    ["שְׁמֵהּ שְׁמֵיהּ מַלְכוּתֵהּ פֻּרְקָנֵהּ מְשִׁיחֵהּ", "Şemé şemé malhuté purkané meşihé",
      ["ʃe.ˈme", "ʃe.ˈme", "mal.xu.ˈte", "puʁ.ka.ˈne", "me.ʃi.ˈxe"]],
    ["יָהּ בָהּ לָהּ גָּבֹהַּ אֱ֭לוֹהַּ מַלְכָּהּ", "Ya va la gavóa Elóa malká",
      ["ˈja", "ˈva", "ˈla", "ga.ˈvo.a", "e.ˈlo.a", "mal.ˈka"]],
    ["הַלְלוּ־יָהּ", "AleluYa", ["a.le.lu.ˈja"]],
    ["יָהּ־לִי", "Ya li", ["ja.ˈli"]]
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

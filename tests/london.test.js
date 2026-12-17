const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets: styles, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const display = new Transliterator(styles.london);
const reader = new Transliterator(speech.speechRuleset(styles.london, "ei"));
const ipa = (text, voice = reader) => speech.prepareSpeech(text, voice).lexicon.map(e => e.phoneme);
const marked = text => display.transliterateWithStressMarks(text).normalize("NFC");

test("London keeps hard gimel, vet, light ayin and pure e in Aleinu and Sh’ma", () => {
  const text = "עָלֵינוּ לְשַׁבֵּחַ לַאֲדוֹן הַכֹּל, לָתֵת גְּדֻלָּה לְיוֹצֵר בְּרֵאשִׁית.";
  assert.equal(marked(text), "Alénu leshabéaḥ la·adón hakól, latét geduláh leyotzér bereshít.");
  assert.deepEqual(ipa(text), ["ʔa.ˈle.nu", "le.ʃa.ˈbe.ax", "la.ʔa.ˈdon", "ha.ˈkol",
    "la.ˈtet", "ge.du.ˈla", "le.jo.ˈt͡seʁ", "be.ʁe.ˈʃit"]);
  const line = "שֶׁלֹּא עָשָׂנוּ כְּגוֹיֵי הָאֲרָצוֹת וְלֹא שָׂמָנוּ כְּמִשְׁפְּחוֹת הָאֲדָמָה";
  assert.equal(marked(line), "Sheló asánu kegoyé ha·aratzót veló samánu kemishpeḥót ha·adamáh");
  assert.equal(ipa(line)[2], "ke.go.ˈje");
  assert.deepEqual(ipa("שְׁמַע וְאָהַבְתָּ בְּחָכְמָה אֱלֹהֵינוּ"), ["ʃe.ˈma", "ve.ʔa.hav.ˈta", "be.xox.ˈma", "e.lo.ˈhe.nu"]);
  const alt = new Transliterator(styles.withSpellingOptions(styles.london, { tzere: "ei", chet: "ch", khaf: "kh" }));
  assert.equal(alt.transliterate("עָלֵינוּ בְּחָכְמָה אֵל"), "Alenu bechokhmah El");
});

test("London Kaddish follows the reviewed accents and has a single mappiq ending", () => {
  const text = "בְּעָלְמָא כִרְעוּתֵהּ וְיַמְלִיךְ מַלְכוּתֵהּ פֻּרְקָנֵהּ מְשִׁיחֵהּ בַּעֲגָלָא";
  assert.equal(marked(text), "Be·álma khir·utéh veyamlíkh malkhutéh purkanéh meshiḥéh ba·agála");
  assert.deepEqual(ipa(text), ["be.ˈʔal.ma", "xiʁ.ʔu.ˈteh", "ve.jam.ˈlix", "mal.xu.ˈteh", "puʁ.ka.ˈneh", "me.ʃi.ˈxeh", "ba.ʔa.ˈga.la"]);
  assert.equal(marked("בְּעָלְ֒מָא פּוּרְ֒קָנֵהּ וּלְעָלְמֵי עָלְ֒מַיָּא לְעֵילָּא"),
    "Be·álma purkanéh ul·almé almayá le·éla");
  assert.equal(marked("בְּעָלְמָֽא בַּעֲגָלָֽא"), "Be·almá ba·agalá");
  assert.deepEqual(ipa("בְּעָלְמָֽא בַּעֲגָלָֽא"), ["be.ʔal.ˈma", "ba.ʔa.ga.ˈla"]);
});

test("London min kal stays distinct from kol and dekhól during selection from either column", () => {
  const text = "דְכָל בֵּית יִשְׂרָאֵל, מִן כָּל בִּרְכָתָא כָּל הָאָרֶץ";
  const { text: latin, segments } = display.transliterateWithAlignment(text, "stressMarks");
  assert.equal(latin.normalize("NFC"), "Dekhól bet yisra·él, min kal birkhatá kol ha·áretz");
  assert.deepEqual(ipa(text).slice(3, 7), ["ˈmin", "ˈkal", "biʁ.xa.ˈta", "ˈkol"]);
  const start = text.indexOf("כָּל");
  assert.deepEqual(ipa(speech.selectedOrAll(text, { start, end: start + "כָּל".length }, segments)), ["ˈkal"]);
  const offset = latin.indexOf("kal");
  assert.deepEqual(ipa(speech.sourceForTargetSelection(text, segments, { start: offset, end: offset + 3 })), ["ˈkal"]);
  assert.equal(marked("מִן כָּל הָעַמִּים כָּל־עַם מִן כׇּל בִּרְכָתָא"), "Min kol ha·amím kol-am min kol birkhatá");
});

test("Aleinu has penultimate stress in all styles without needing a printed meteg", () => {
  for (const style of styles.all) {
    const t = new Transliterator(style);
    const voice = new Transliterator(speech.speechRuleset(style.audioProfile ? style : styles.speechEnglish, "e"));
    const plain = "עָשָׂנוּ שָׂמָנוּ", accented = "עָשָֽׂנוּ שָׂמָֽנוּ";
    assert.equal(t.transliterateWithStressMarks(plain), t.transliterateWithStressMarks(accented), style.id);
    assert.deepEqual(ipa(plain, voice), ipa(accented, voice), style.id);
    for (const reading of ipa(plain, voice)) assert.match(reading, /^[^.]+\.ˈ[^.]+\.[^.]+$/u, style.id);
  }
  assert.equal(marked("שָׂמָנֽוּ"), "Samanú");
  assert.equal(marked("הֽוּא־עָ֭שָׂנוּ"), "Hu-asánu");
  assert.deepEqual(ipa("הֽוּא־עָ֭שָׂנוּ"), ["hu.ʔa.ˈsa.nu"]);
});

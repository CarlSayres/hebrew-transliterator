const test = require("node:test");
const assert = require("node:assert/strict");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const style = HebrewRulesets.amsterdam;
const display = new Transliterator(style);
const reader = new Transliterator(speech.speechRuleset(style, "ei"));
const ipa = text => speech.prepareAzureHebrew(text, reader).lexicon.map(entry => entry.phoneme);

test("the Amsterdam Kaddish preserves the stressed vowel and adds exactly one unstressed echo", () => {
  const passage = "וְיַמְלִיךְ מַלְכוּתֵהּ, וְיַצְמַח פֻּרְקָנֵהּ, וִיקָרֵב מְשִׁיחֵהּ.";
  const aligned = display.transliterateWithAlignment(passage, "stressMarks");
  assert.equal(aligned.text.normalize("NFC"), "Viyamlíkh malkhuté-he, viyatzmáḥ purkané-he, vikaréb meshiḥé-he.");
  assert.equal(display.transliterate(passage), "Viyamlikh malkhute-he, viyatzmaḥ purkane-he, vikareb meshiḥe-he.");
  assert.deepEqual(ipa(passage), ["vi.jam.ˈlix", "mal.xu.ˈte.he", "vi.jat͡s.ˈmax", "puʁ.ka.ˈne.he", "vi.ka.ˈʁeb", "me.ʃi.ˈxe.he"]);
  const start = aligned.text.indexOf("purkan");
  const selected = speech.sourceForTargetSelection(passage, aligned.segments, { start, end: start + 10 });
  assert.deepEqual(ipa(selected), ["puʁ.ka.ˈne.he"]);
  assert.deepEqual(ipa("שְׁמֵהּ שְׁמֵֽהּ־רַבָּא מַלְכָּהּ תּוֹרָה פִּיהּ אֱלוֹהַּ"),
    ["ʃe.ˈme.he", "ʃe.me.he.ʁa.ˈba", "mal.ˈka.ha", "to.ˈʁa", "ˈpi.hi", "e.ˈlo.a.ha"]);
});

test("Amsterdam Kaddish keeps the closed syllables and the High Holiday repetition in display and speech", () => {
  const text = "פּוּרְ֒קָנֵהּ עָלְ֒מַיָּא לְעֵלָּא וּלְ֒עֵֽלָּא מִן כָּל בִּרְ֒כָתָא";
  assert.equal(display.transliterateWithStressMarks(text).normalize("NFC"),
    "Purkané-he ngalmayá lengéla ulengéla min kol birkhatá");
  assert.equal(display.transliterate(text), "Purkane-he ngalmaya lengela ulengela min kol birkhata");
  assert.deepEqual(ipa(text), ["puʁ.ka.ˈne.he", "ŋal.ma.ˈja", "le.ˈŋe.la", "u.le.ˈŋe.la", "ˈmin", "ˈkol", "biʁ.xa.ˈta"]);
  for (const [word, spelling, phoneme] of [
    ["פּוּרְקָנֵהּ", "Purkané-he", "puʁ.ka.ˈne.he"],
    ["פּוּרְקָנֵה", "Purkanéh", "puʁ.ka.ˈne"],
    ["עָלְמַיָא", "Ngalmayá", "ŋal.ma.ˈja"],
    ["לְעֵילָא", "Lengéla", "le.ˈŋe.la"],
    ["לְעֵילָּא", "Lengéla", "le.ˈŋe.la"],
    ["וּלְעֵלָּא", "Ul·ngéla", "ul.ˈŋe.la"],
    ["וּלְעֵילָא", "Ul·ngéla", "ul.ˈŋe.la"],
    ["וּלְ֒עֵלָּא", "Ulengéla", "u.le.ˈŋe.la"]
  ]) {
    assert.equal(display.transliterateWithStressMarks(word).normalize("NFC"), spelling, word);
    assert.deepEqual(ipa(word), [phoneme], word);
  }
  assert.deepEqual(ipa("בְּעָלְמָא בַּעֲגָלָא"), ["be.ŋal.ˈma", "ba.ŋa.xa.ˈla"]);
});

test("Amsterdam prayer defaults respect the written vowel, dagesh and explicit accent", () => {
  for (const [word, spelling, phoneme] of [
    ["הַגָּפֶן", "Hagáfen", "ha.ˈga.fen"],
    ["הַגָפֶן", "Hacháfen", "ha.ˈxa.fen"],
    ["הַגֶּפֶן", "Hagéfen", "ha.ˈge.fen"],
    ["לְאֹרֶךְ", "Le·órekh", "le.ˈʔo.ʁex"],
    ["לְאוֹרֶךְ", "Le·órekh", "le.ˈʔo.ʁex"],
    ["הַגָּפֶֽן", "Hagafén", "ha.ga.ˈfen"],
    ["לְעֵלָּֽא", "Lengelá", "le.ŋe.ˈla"],
    ["לְאֹרֶ֥ךְ", "Le·orékh", "le.ʔo.ˈʁex"]
  ]) {
    assert.equal(display.transliterateWithStressMarks(word).normalize("NFC"), spelling, word);
    assert.deepEqual(ipa(word), [phoneme], word);
  }
});

test("Amsterdam min kol birkhata keeps its reading when selected without changing other independent kal", () => {
  const text = "מִן כָּל בִּרְכָתָא כָּל נִדְרֵי";
  const { text: latin, segments } = display.transliterateWithAlignment(text, "stressMarks");
  assert.equal(latin.normalize("NFC"), "Min kol birkhatá kal nidré");
  assert.deepEqual(ipa(text), ["ˈmin", "ˈkol", "biʁ.xa.ˈta", "ˈkal", "nid.ˈʁe"]);
  const start = text.indexOf("כָּל");
  assert.deepEqual(ipa(speech.selectedOrAll(text, { start, end: start + "כָּל".length }, segments)), ["ˈkol"]);
  const target = latin.indexOf("kol");
  assert.deepEqual(ipa(speech.sourceForTargetSelection(text, segments, { start: target, end: target + 3 })), ["ˈkol"]);
  assert.equal(ipa("מִן כָּל הָעַמִּים")[1], "ˈkal");
  assert.equal(ipa("כָּל בִּרְכָתָא")[0], "ˈkal");
});

test("Amsterdam distinguishes bet from vav, soft from hard gimel, and ayin from nun plus gimel", () => {
  const source = "גַּם גַם לֵב וָו שְׁמַע עוֹלָם יַעֲקֹב וְאָהַבְתָּ";
  assert.deepEqual(ipa(source), ["ˈgam", "ˈxam", "ˈleb", "ˈvav", "ʃe.ˈmaŋ", "ŋo.ˈlam", "ja.ŋa.ˈkob", "ve.ʔa.hab.ˈta"]);
  assert.equal(display.transliterateWithStressMarks(source).normalize("NFC"), "Gam cham leb vav shemáng ngolám yangakób ve·ahabtá");
  assert.deepEqual(ipa("בְּעָלְמָא עָלְמַיָּא"), ["be.ŋal.ˈma", "ŋal.ma.ˈja"]);
  assert.doesNotMatch(ipa("אִנְגּוֹ")[0], /ŋ/u);
  assert.equal(ipa("בְּכׇל־עַם")[0], "be.xol.ˈŋam");
});

test("Amsterdam distinguishes initial alef and ayin in Kiddush and Aleinu", () => {
  const kiddush = "אֲשֶׁר עָשָׂה";
  assert.equal(display.transliterateWithStressMarks(kiddush).normalize("NFC"), "Ashér ngasáh");
  const [asher, asah] = ipa(kiddush);
  assert.match(asher, /^ʔ?a\.ˈʃeʁ$/u);
  assert.equal(asah, "ŋa.ˈsa");

  const pair = "עָלֵינוּ אֵלֵינוּ";
  assert.equal(display.transliterateWithStressMarks(pair).normalize("NFC"), "Ngalénu elénu");
  const [aleinu, eileinu] = ipa(pair);
  assert.equal(aleinu, "ŋa.ˈle.nu");
  assert.match(eileinu, /^ʔ?e\.ˈle\.nu$/u);
});

test("Amsterdam initial sh’va follows the next yod’s pointing, and only vocal sh’va takes a vowel", () => {
  const text = "בְּיוֹם בְּיִשְׂרָאֵל וְֽנָשׁוּבָה מַלְכָּה";
  assert.deepEqual(ipa(text), ["bi.ˈjom", "be.jis.ʁa.ˈʔel", "va.na.ʃu.ˈba", "mal.ˈka"]);
  assert.deepEqual(ipa("בְּעָלְמָא בְּֽעָלְמָא"), ["be.ŋal.ˈma", "ba.ŋal.ˈma"]);
  const alternate = new Transliterator(HebrewRulesets.withSpellingOptions(style, { tzere: "ei", chet: "kh", khaf: "ch" }));
  assert.equal(alternate.transliterate("גַל חַי לֵב"), "Chal khai leb");
  assert.deepEqual(ipa("יי אֵל"), ["a.do.ˈnaj", "ˈel"]);
});

test("Amsterdam distinguishes independent kal, joined kol, and explicitly pointed qatan", () => {
  const text = "כָּל כָּל־עַם כׇּל וְכָל־הָעָם צָהֳרַיִם אֱלֹהֵינוּ";
  assert.equal(display.transliterateWithStressMarks(text).normalize("NFC"),
    "Kal kol-ngam kol vekhol-hangám tzahoráyim Elohénu");
  assert.deepEqual(ipa(text), ["ˈkal", "kol.ˈŋam", "ˈkol", "ve.xol.ha.ˈŋam", "t͡sa.ho.ˈʁa.jim", "e.lo.ˈhe.nu"]);
  const start = text.indexOf("כָּל־");
  const { segments } = display.transliterateWithAlignment(text);
  const selected = speech.selectedOrAll(text, { start, end: start + "כָּל".length }, segments);
  assert.deepEqual(ipa(selected), ["ˈkol"]);
});

test("Amsterdam keeps kal in the liturgical readings and uses mikol in the Torah blessing", () => {
  const blessing = "אֲשֶׁר בָּחַר בָּנוּ מִכָּל הָעַמִּים";
  assert.equal(display.transliterateWithStressMarks(blessing).normalize("NFC"), "Ashér baḥár banú mikól hangamím");
  assert.equal(ipa(blessing)[3], "mi.ˈkol");
  assert.equal(display.transliterate("מִכָּל"), "Mikol");
  assert.deepEqual(ipa("מִכָּל־הָעַמִּים"), ["mi.kol.ha.ŋa.ˈmim"]);

  const prefixes = "וְכָל כְּכָל בְּכָל לְכָל וּמִכָּל";
  assert.equal(display.transliterateWithStressMarks(prefixes).normalize("NFC"), "Vekhól kekhól bekhól lekhól umikól");
  assert.deepEqual(ipa(prefixes), ["ve.ˈxol", "ke.ˈxol", "be.ˈxol", "le.ˈxol", "u.mi.ˈkol"]);

  for (const text of ["כָּֽל נִדְרֵי", "כָּל עַצְמוֹתַי"]) {
    assert.match(display.transliterateWithStressMarks(text), /^Kal /u);
    assert.equal(ipa(text)[0], "ˈkal");
  }
});

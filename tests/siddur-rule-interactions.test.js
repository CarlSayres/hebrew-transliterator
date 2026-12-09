const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { establishedStyles, loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const window = loadTransliterator();
const { Transliterator, internals } = window.HebrewTransliterator;
const rules = window.HebrewRulesets.all.find((r) => r.id === "levShalem");
const engine = new Transliterator(rules);

function checkCases(cases) {
  for (const [input, expected] of cases) {
    for (const normalization of ["NFC", "NFD"]) {
      assert.equal(engine.transliterate(input.normalize(normalization)), expected, input);
    }
  }
}

test("reviewed amru family has vocal sh'va, independently of MAM gadol evidence", () => {
  checkCases([
    ["אָמְרוּ", "Am'ru"], ["אָֽמְרוּ", "Am'ru"],
    ["אָֽמְר֔וּ", "Am'ru"], ["וְאָמְרוּ", "V'am'ru"],
    ["שֶׁאָמְרוּ", "She-am'ru"], ["שֶׁאָֽמְרוּ", "She-am'ru"],
    ["וְשֶׁאָמְרוּ", "V'she-am'ru"]
  ]);
});

test("recognized she uses only explicitly reviewed inherited evidence", () => {
  checkCases([
    ["שֶׁבָּטְחוּ", "She-bat'ḥu"],
    ["וְשֶׁבָּטְחוּ", "V'she-bat·ḥu"],
    ["שֶׁחָכְמָה", "She-ḥokhmah"], ["שֶׁכָּל", "She-kol"],
    ["שֶׁאׇמְרוּ", "She-omru"], ["וְשֶׁלֶג", "V'sheleg"]
  ]);
  // Lexical classification must block inheritance even if the remainder
  // happens to occur in the gadol table.
  const clusters = internals.parseClusters("שֶׁאָמְרוּ");
  clusters[0].lexicalInitialShe = true;
  internals.applyForcedKamatzGadol(clusters, "שֶׁאָמְרוּ", rules);
  assert.ok(!clusters[1].forceKamatzGadol);
  // Explicit katan stays authoritative even if a table entry targets it.
  const katan = "שֶׁאׇמְרוּ";
  const explicit = internals.parseClusters(katan);
  const testRules = { ...rules, exceptions: { ...rules.exceptions,
    forcedKamatzGadol: { [katan.normalize("NFD")]: [1] }
  } };
  internals.applyForcedKamatzGadol(explicit, katan, testRules);
  assert.ok(!explicit[1].forceKamatzGadol);
});

test("hiriq prefixes distinguish reviewed lexical forms from true prefixes", () => {
  checkCases([
    ["מִתְנַשְּׂאִים", "Mitnas'im"],
    ["מִשְׁפְּחוֹתֵיהֶם", "Mishp'ḥoteihem"],
    ["בִמְנוּחָתֵנוּ", "Vimnuḥateinu"],
    ["בִגְדֵיהֶם", "Vigdeihem"],
    ["מִלְמָעְלָה", "Milma'lah"],
    ["מִשְׁמַנֵּי", "Mi-sh'manei"]
  ]);
});

test("lexical he forms do not masquerade as the article", () => {
  checkCases([
    ["הַזְכָּרַת", "Hazkarat"], ["הַגְבָּהַת", "Hagbahat"],
    ["הַכְנָסַת", "Hakhnasat"], ["הַשְׁכִּיבֵנוּ", "Hashkiveinu"],
    ["הַסְתִּירֵם", "Hastireim"], ["הַנְחִילֵנוּ", "Hanḥileinu"],
    ["הַמְרַחֵם", "Ha-m'raḥeim"]
  ]);
});

test("short prefixes and the hitpael participle keep their closed first syllable", () => {
  for (const style of establishedStyles(window.HebrewRulesets)) {
    const tool = new Transliterator(speech.rulesetForTzere(style, "e"));
    const mishkan = style.id === "mishkanTefilah";
    assert.equal(tool.transliterate("מִהְיוֹת"), "Mihyot");
    assert.equal(tool.transliterate("לַחְקֹר"), mishkan ? "Lachkor" : "Laḥkor");
    assert.equal(tool.transliterate("מִתְאַבֵּק"), mishkan ? "Mit-abek" : "Mit·abek");
  }
  checkCases([
    ["מִהְיֹ֣ת", "Mihyot"], ["לַחְקוֹר", "Laḥkor"], ["לַחֲבֹשׁ", "Laḥavosh"],
    ["מִתְאַבֶּקֶת", "Mit·abeket"], ["מִתְקַבֵּל", "Mitkabeil"],
    ["מִתְּחִלָּה", "Mi-t'ḥilah"], ["מִשְׁמַנֵּי", "Mi-sh'manei"]
  ]);
});

test("siddur-only silent sh'va decisions stay narrow", () => {
  checkCases([
    ["אוּקִימְנָא", "Ukimna"], ["אֹהַבְךָ", "Ohavkha"],
    ["תַּחְגֹּרְנָה", "Taḥgornah"], ["נַחֲלַתְכֶם", "Naḥalatkhem"],
    ["יִשָּׂאוּנְךָ", "Yisa·unkha"], ["לַחְפֹּר", "Laḥpor"],
    ["בַּרְתּוֹתָא", "Bartota"],
    ["וּפָקְדֵֽנוּ", "U-fokdeinu"]
  ]);
});

test("weak-root and defectively pointed participles close mit in display and speech", () => {
  const words = `מִתְנַהֵג מִתְיָרֵא מִתְוַדֶה מִתְפַּלֵל מִתְחַשֵׁב מִתְחַלֵק
    מִתְחַרְטִים מִתְחָרֵט מִתְפָּאֵר מִתְגָּאִים מִתְגָּאֶה מִתְכַּהֵן`.split(/\s+/u);
  for (const style of establishedStyles(window.HebrewRulesets)) {
    const t = new Transliterator(style);
    for (const word of words) assert.match(t.transliterate(word), /^Mit[^e']/u, word);
  }
  for (const tzere of ["e", "ei"]) {
    const t = new Transliterator(speech.speechRuleset(window.HebrewRulesets.speechEnglish, tzere));
    for (const word of words) assert.match(speech.lexiconEntries(word, t)[0].phoneme, /^mit\./u, word);
    assert.match(speech.lexiconEntries("מִתְּחִלָּה", t)[0].phoneme, /^mi\.te\./u);
  }
});

test("contracted infinitives and lexical mem have closed openings in text and IPA", () => {
  const cases = [
    ["הַקְרִ֜יב", "Hakriv", "hak"], ["הַשְׁמִיעִ֖נִי", "Hashmi·ini", "haʃ"],
    ["הַכְשֵׁ֖יר", "Hakhsheir", "hax"], ["הַכְשֵׁ֖ר", "Hakhsher", "hax"],
    ["לַנְחֹתָ֣ם", "Lanḥotam", "lan"], ["לַצְבּ֥וֹת", "Latzbot", "lat͡s"],
    ["לַרְאֹֽתְכֶם֙", "Lar·ot'khem", "laʁ"], ["לַשְׁמִ֖ד", "Lashmid", "laʃ"],
    ["לַסְתִּ֣ר", "Lastir", "las"], ["לַמְר֖וֹת", "Lamrot", "lam"],
    ["לַֽמְר֥וֹת", "Lam'rot", "ˌla"], ["לַֽמְח֥וֹת", "Lam'ḥot", "ˌla"],
    ["מִנְהַג", "Minhag", "min"], ["מִנְיַן", "Minyan", "min"],
    ["מִנְחָתֵנוּ", "Minḥatenu", "min"], ["מִצְוֹתֶיהָ", "Mitzvoteha", "mit͡s"],
    ["מִצְוֺתֶיהָ", "Mitzvoteha", "mit͡s"], ["מִשְׁפָּטָו", "Mishpatav", "miʃ"],
    ["מִשְׁפָּטֵינוּ", "Mishpateinu", "miʃ"], ["מִנְעָלֶךָ", "Min·alekha", "min"],
    ["מִזְבְּחֹתָו", "Mizb'ḥotav", "miz"], ["מִבְרָחָו", "Mivraḥav", "miv"]
  ];
  const t = new Transliterator(speech.rulesetForTzere(rules, "e"));
  const voice = new Transliterator(speech.speechRuleset(window.HebrewRulesets.speechEnglish, "e"));
  for (const [word, displayed, firstSyllable] of cases) {
    assert.equal(t.transliterate(word), displayed, word);
    assert.equal(speech.lexiconEntries(word, voice)[0].phoneme.split(".")[0], firstSyllable, word);
  }
});

test("the 36 printed siddur comparisons ignore only the reviewed editorial sign", () => {
  const examples = `בִּרְ֒קִֽיעַ בִּנְ֒ךָ וְהַיְ֒בוּסִי בִּמְ֒קוֹם וּבִשְׁ֒עָרֶֽיךָ בִּקְ֒הַל בִּלְ֒בָבוֹ הַיְ֒שׁוּעָה
    בִּטְ֒חוּ בִּגְ֒בוּרָה בִּרְ֒צוֹנְ֒ךָ לַיְ֒שָׁרִים בִּשְׁ֒מֵי כַּיְ֒רִיעָה בִּתְ֒הִלָּתֶֽךָ בִּגְ֒רוֹנָם בִּלְ֒שׁוֹן
    בִּמְ֒רוֹמָיו בִּהְ֒יוֹתְ֒כֶם בִּמְ֒שִׁיחָי וּבִנְ֒בִיאַי בִּמְ֒קֹמוֹ וּבִדְ֒בַר וּבִשְׁ֒מֵי בִּמְ֒הֵרָה
    בִּכְ֒לָל וּבִזְ֒מַן בִּרְ֒כָתָא בִּשְׁ֒בָחוֹת וּבִזְ֒מִירוֹת בִּקְ֒דֻשָּׁה וּבִנְ֒עִימָה בִּתְ֒שׁוּבָה
    בִּשְׁ֒לוֹמֶֽךָ בִּקְ֒דֻשָּׁתוֹ הַיְ֒צוּרִים`.split(/\s+/u);
  for (const style of window.HebrewRulesets.all) {
    const t = new Transliterator(style).forPassage("", "Siddur Ashkenaz");
    for (const word of examples) {
      const expected = word.replace("\u0592", "");
      assert.equal(t.transliterateWithStressMarks(word), t.transliterateWithStressMarks(expected), word);
    }
  }
  for (const tzere of ["e", "ei"]) {
    const t = new Transliterator(speech.speechRuleset(window.HebrewRulesets.speechEnglish, tzere));
    for (const word of examples) {
      const expected = word.replace("\u0592", "");
      assert.equal(speech.lexiconEntries(word, t)[0].phoneme, speech.lexiconEntries(expected, t)[0].phoneme, word);
    }
  }
});

test("Hodu keeps the tav vocal and the heh silent with both editorial signs present", () => {
  const word = "בִּהְ֒יוֹתְ֒כֶם";
  const readings = {modernSefardi: "Bihyotekhem", levShalem: "Bihyot'khem", mishkanTefilah: "Bihyot'chem"};
  for (const passage of [word, word + " מְתֵי מִסְפָּר"]) {
    for (const style of establishedStyles(window.HebrewRulesets)) {
      const t = new Transliterator(style);
      assert.equal(t.transliterate(passage).split(" ")[0], readings[style.id]);
    }
    for (const tzere of ["e", "ei"]) {
      const t = new Transliterator(speech.speechRuleset(window.HebrewRulesets.speechEnglish, tzere));
      const first = speech.prepareAzureHebrew(passage, t).lexicon[0];
      assert.equal(first.grapheme.normalize("NFD"), word.normalize("NFD"));
      assert.equal(first.phoneme, "bih.jo.te.ˈxem");
      assert.equal(speech.lexiconEntries("מִקְ֒וֵה", t)[0].phoneme.split(".")[1], "ke");
    }
  }
});

test("retired sh'va exceptions retain all three displays and both audio readings", () => {
  const [columns, ...rows] = fs.readFileSync(path.join(__dirname, "fixtures/short-prefix-readings.tsv"), "utf8")
    .trimEnd().split(/\r?\n/u).map(row => row.split("\t"));
  const styles = establishedStyles(window.HebrewRulesets).map(r => new Transliterator(r));
  const voices = ["e", "ei"].map(choice => [choice, new Transliterator(speech.speechRuleset(window.HebrewRulesets.speechEnglish, choice))]);
  assert.equal(rows.length, 130);
  for (const row of rows) {
    const expected = Object.fromEntries(columns.map((column, i) => [column, row[i]]));
    const { word } = expected;
    for (const table of [rules.exceptions.silentInitialPrefixSheva, rules.exceptions.silentShevaByWord]) {
      assert.equal(table[word.normalize("NFD")], undefined, word);
    }
    for (const t of styles) assert.equal(t.transliterate(word), expected[t.ruleset.id], word);
    for (const [choice, t] of voices) assert.equal(speech.lexiconEntries(word, t)[0].phoneme, expected["ipa_" + choice], word);
  }
});

test("final letter forms participate in the identical-letter rule", () => {
  checkCases([
    ["וְנַמְלִיכְךָ", "V'namlikh'kha"],
    ["יְבָרֶכְךָ", "Y'varekh'kha"]
  ]);
});

test("conjunctive shuruk keeps the following sh'va silent, including uvnei", () => {
  for (const candidate of establishedStyles(window.HebrewRulesets)) {
    const candidateEngine = new Transliterator(candidate);
    for (const [input, expected] of [
      ["וּבְנֵי", "Uv-nei"], ["וּבְ֒נֵי", "Uv-nei"],
      ["וּבְנֵיהֶם", "Uv-neihem"], ["וּבְנֵיכֶם", candidate.id === "mishkanTefilah" ? "Uv-neichem" : "Uv-neikhem"]
    ]) {
      const clusters = internals.parseClusters(input);
      internals.classifyShevas(clusters, candidate);
      assert.equal(clusters[1].sheva, "silent", `${candidate.id}: ${input} classification`);
      assert.equal(candidateEngine.transliterate(input), expected);
      assert.equal(candidateEngine.transliterateWithStressMarks(input), expected);
    }
    const likhvod = "וְלִכְבוֹד";
    assert.equal(candidateEngine.transliterateWithStressMarks("וְלִכְ֒בוֹד"),
      candidateEngine.transliterateWithStressMarks(likhvod));
    assert.equal(candidateEngine.transliterate("הָיְתָה"), "Hayetah");
    assert.match(candidateEngine.transliterate("וְהָיְתָה"), /hayetah$/u);
    assert.equal(candidateEngine.transliterateWithStressMarks("הָ֥יְתָה").normalize("NFC"), "Háyetah");
  }
});

test("qamatz before vav-sh'va forms a closed av syllable", () => {
  checkCases([["הַמָּוְתָה", "Ha-movtah"]]);
});

test("final yod-vav after hiriq is iv rather than iav", () => {
  checkCases([
    ["זִיו", "Ziv"],
    ["פִּיו", "Piv"],
    ["אָחִיו", "Aḥiv"],
    ["אָבִיו", "Aviv"],
    ["עָלָיו", "Alav"]
  ]);
});

test("a lone sin dot can also supply holam haser", () => {
  checkCases([
    ["וַיֶּחֱשׂף", "Vayeḥesof"],
    ["שׂנֵא", "Sonei"],
    ["שׂבַע", "Sova"],
    ["לַעֲשׂת", "La·asot"],
    ["שַׂר", "Sar"],
    ["יִשְׂרָאֵל", "Yisra·eil"],
    ["עָשׂוּ", "Asu"],
    ["תָּפַשׂ", "Tafas"]
  ]);
});

test("incomplete suffix shapes do not crash sh'va classification", () => {
  assert.doesNotThrow(() => engine.transliterate("אָבְנְ"));
});

test("reviewed missing-meteg forms retain gadol plus vocal sh'va", () => {
  checkCases([
    ["יָדְעוּ", "Yad'u"], ["שָׁמְעוּ", "Sham'u"],
    ["מָלְאָה", "Mal'ah"], ["קָפְאוּ", "Kaf'u"],
    ["וְיִכָּנְסוּ", "V'yikan'su"], ["דְּעָסְקִין", "D'as'kin"]
  ]);
});

test("siddur Aramaic can supply kamatz evidence without changing sh'va", () => {
  checkCases([["עָלְמִין", "Almin"]]);
});

test("an unprefixed Siddur form inherits MAM kamatz evidence from its attested stem", () => {
  checkCases([
    ["יִכָּלְמוּ", "Yikalmu"],
    ["וְיִכָּלְמוּ", "V'yikalmu"]
  ]);
});

test("Mahzor rules cover Aramaic kol without changing Biblical vav qatan", () => {
  checkCases([
    ["דְּכָל", "D'khol"],
    ["וָחֳלָיִים", "Va-ḥolayim"],
    ["וָחֳלָיִם", "Vo-ḥolayim"],
    ["וׇחֳלָיִם", "Vo-ḥolayim"]
  ]);
});

test("Mahzor explicit qamatz-qatan evidence corrects ordinary Sefaria qamatz", () => {
  checkCases([
    ["תִּקְפָּץ", "Tikpotz"],
    ["וְלִמְחָל", "V'limḥol"],
    ["זְכָר", "Z'khor"],
    ["וְכָתְבֵנוּ", "V'khotveinu"],
    ["וּגְדָל", "U-g'dol"],
    ["וּלְעָבְדוֹ", "U-l·ovdo"],
    ["בְּצָרְכֵי", "B'tzorkhei"],
    ["לְעָבְדֶךָ", "L'ovdekha"],
    ["בְּעָמְדֵנוּ", "B'omdeinu"],
    ["לְעָבְדְךָ", "L'ovd'kha"],
    ["וּזְכָר", "U-z'khor"],
    ["בְּמָלְכֶךָ", "B'molkhekha"],
    ["נַעֲבָדְךָ", "Na·avodkha"],
    ["כָּתְבֵנוּ", "Kotveinu"],
    ["יַעֲמָס", "Ya·amos"],
    ["בְּשָׁכְבֵנוּ", "B'shokhveinu"],
    ["בְּצָרְכֵיהֶם", "B'tzorkheihem"],
    ["תִּשְׁמָר", "Tishmor"],
    ["לְחָק", "L'ḥok"],
    ["וּמִגְּעָר", "U-mig'or"],
    ["בְּרָב", "B'rov"],
    ["בְּעָמְדָן", "B'omdan"],
    ["בְּקָרְבָתָם", "B'korvatam"],
    ["חָרְבוֹת", "Ḥorvot"],
    ["יִזְכָּר", "Yizkor"],
    ["תִּזְכָּר", "Tizkor"],
    ["פָּקְדֵנוּ", "Pokdeinu"],
    ["וַיָּקָם", "Vayakom"]
  ]);
});

test("Mahzor ordinary-qamatz evidence corrects false closed-syllable readings", () => {
  checkCases([
    ["חָסְרָה", "Ḥasrah"],
    ["שֶׁנָּתְנוּ", "She-natnu"],
    ["בְּהִצָּדְקוֹ", "B'hitzadko"],
    ["גָּזְרָה", "Gazrah"],
    ["בְּהִמָּצְאוֹ", "B'himatz·o"],
    ["דָרְשֵׁנִי", "Darsheini"],
    ["שֶׁסָּמְרוּ", "She-samru"],
    ["וְתֵחָתְמִי", "V'teiḥatmi"],
    ["שֶׁמָסְרוּ", "She-masru"],
    ["יִכָּמְרוּ", "Yikamru"],
    ["מָצְאוּהוּ", "Matz·uhu"],
    ["וְחָדְלָה", "V'ḥadlah"],
    ["בָּאֳנִיָּה", "Ba-oniyah"],
    ["יִוָּשְׁעוּ", "Yivash·u"]
  ]);
});

test("forced qamatz qatan never silences an intrinsically vocal sh'va", () => {
  for (const [word, shvaIndex] of [
    ["כָּבְּרָה", 1],       // dagesh
    ["כָּבְבְרָה", 2],     // second consecutive sh'va
    ["כָּבְבָה", 1]        // identical letters
  ]) {
    const clusters = internals.parseClusters(word);
    clusters[0].forceKamatzKatan = true;
    internals.classifyShevas(clusters, rules);
    assert.equal(clusters[shvaIndex].sheva, "vocal", word);
  }
});

test("explicit source stress and qamatz qatan remain authoritative", () => {
  checkCases([
    ["אָכְלָה", "Akhlah"],
    ["אׇכְלָה", "Okhlah"],
    ["אָֽכְלָה", "Akhlah"],
    ["וְכָֽתְבֵנוּ", "V'khat'veinu"],
    ["גָּזְרָה", "Gazrah"],
    ["גָּֽזְרָה", "Gaz'rah"]
  ]);
});

test("patach before bet and chem/chen does not trigger the vocal suffix shortcut", () => {
  checkCases([
    ["לְבַבְכֶם", "L'vavkhem"], ["לְבַבְכֶ֖ם", "L'vavkhem"],
    ["לְבַבְכֶן", "L'vavkhen"], ["בִּלְבַבְכֶם", "Bilvavkhem"],
    ["לְבָבְכֶם", "L'vav'khem"], ["לְבָבְךָ", "L'vav'kha"],
    ["לְבַבְךָ", "L'vav'kha"], ["לְבַבְּכֶם", "L'vab'khem"],
    ["אֲנַחְנוּ", "Anaḥnu"], ["אֲנָֽחְנוּ", "Anaḥnu"],
    ["דְּבַרְכֶם", "D'varkhem"]
  ]);
  // The suffix fallback must not override the earlier two-sh'vas rule.
  const clusters = internals.parseClusters("לְבְבְכֶם");
  internals.classifyShevas(clusters, rules);
  assert.equal(clusters[2].sheva, "vocal");
});

test("conjunctive vav preserves the article rule before mem", () => {
  checkCases([
    ["הַמְרַחֵם", "Ha-m'raḥeim"], ["וְהַמְרַחֵם", "V'ham'raḥeim"],
    ["וְהַמְשַׁלֵּם", "V'ham'shaleim"],
    ["וְהַמְכַוֵּן", "V'ham'khavein"], ["וְהַמְפֹאָר", "V'ham'fo·ar"],
    ["וְהַמְצֵא", "V'hamtzei"], ["וְהַמְשֵׁךְ", "V'hamsheikh"],
    ["וְהַמְנִיכָא", "V'hamnikha"],
    ["וְהַֽמְנִיכָ֤א", "V'hamnikha"], ["וְהַֽמְנִיכָ֥א", "V'hamnikha"]
  ]);
});

test("a yod with its own vowel is consonantal, not a hiriq mater", () => {
  checkCases([
    ["וְקִיַּמְתָּנוּ", "V'kiyamtanu"],
    ["וְקִיַּמְתָּֽנוּ", "V'kiyamtanu"],
    ["קִיַּמְתָּנוּ", "Kiyamtanu"],
    // A genuinely vowel-less yod still completes the long hiriq and makes
    // the following sh'va vocal according to the existing rule.
    ["בִּינְךָ", "Bin'kha"]
  ]);
  const consonantalYod = internals.parseClusters("קִיַּמְתָּנוּ");
  internals.classifyVowels(consonantalYod, rules);
  internals.classifyShevas(consonantalYod, rules);
  assert.equal(consonantalYod[1].base, "י");
  assert.equal(consonantalYod[1].vowelName, "patach");
  assert.equal(consonantalYod[2].sheva, "silent");
});

test("audio lexicon uses corrected classifications and retains the tzere choice", () => {
  for (const tzere of ["e", "ei"]) {
    const audioEngine = new Transliterator(speech.speechRuleset(
      window.HebrewRulesets.speechEnglish, tzere
    ));
    for (const [input, expected] of [
      ["חָכְמָה", "xox.ˈma"],
      ["שֶׁאָמְרוּ", "ʃe.ʔa.me.ˈʁu"],
      ["לְבַבְכֶם", "le.vav.ˈxem"],
      ["וְהַמְרַחֵם", tzere === "ei" ? "ve.ha.me.ʁa.ˈxejm" : "ve.ha.me.ʁa.ˈxem"],
      ["וְקִיַּמְתָּֽנוּ", "ve.ki.jam.ˈta.nu"],
      ["וַיֶּחֱשׂף", "va.je.xe.ˈsof"],
      ["זִיו", "ˈziv"],
      ["מִהְיוֹת", "mih.ˈjot"],
      ["לַחְקֹר", "lax.ˈkoʁ"],
      ["מִתְאַבֵּק", tzere === "ei" ? "mit.ʔa.ˈbejk" : "mit.ʔa.ˈbek"],
      ["וּבְנֵי", "uv.ˈnej"],
      ["וּפָקְדֵֽנוּ", tzere === "ei" ? "u.fok.ˈdej.nu" : "u.fok.ˈde.nu"]
    ]) {
      const entries = speech.lexiconEntries(input, audioEngine);
      assert.equal(entries.length, 1);
      assert.equal(entries[0].phoneme, expected, `${input}, tzere=${tzere}`);
    }
  }
});

test("Azure receives the actual Adonai reading for the divine-name spellings", () => {
  const audioEngine = new Transliterator(speech.speechRuleset(
    window.HebrewRulesets.speechEnglish, "e"
  ));
  const adonai = "אֲדֹנָי".normalize("NFC");
  for (const input of ["יְהֹוָ֔ה", "יהוה", "יְיָ", "יי", "ה", "ה׳", "ה'", "׳ה"]) {
    assert.deepEqual(speech.prepareAzureHebrew(input, audioEngine), {
      text: adonai,
      lexicon: [{ grapheme: adonai, phoneme: "a.do.ˈnaj" }]
    }, input);
  }

  const passage = "ה׳־מֶלֶךְ, לַייָ לה׳ יְהוּדָה עֲלִיָּה!";
  const prepared = speech.prepareAzureHebrew(passage, audioEngine);
  assert.equal(prepared.text, "אֲדֹנָימֶלֶךְ, לַדֹנָי לַדֹנָי יְהוּדָה עֲלִיָּה!".normalize("NFC"));
  assert.equal(prepared.lexicon[0].phoneme, "a.do.naj.ˈme.lex");
  assert.equal(prepared.lexicon[1].phoneme, "la.do.ˈnaj");
});

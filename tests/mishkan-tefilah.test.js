const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const { HebrewTransliterator: { Transliterator }, HebrewRulesets: rules } = loadTransliterator();
const mishkan = options => new Transliterator(rules.withSpellingOptions(rules.mishkanTefilah, options));
const engine = mishkan();
const unaccent = s => s.normalize("NFD").replace(/[\u0300\u0301]/gu, "");

// CCAR Press Style Guide (March 2026), p. 17. Read in Torah order.
// The app uses sentence capitalization, even for a multiword title.
const portions = [
  // Genesis
  ["בְּרֵאשִׁית", "B'reishit"],
  ["נֹחַ", "Noach"],
  ["לֶךְ לְךָ", "Lech L'cha"],
  ["וַיֵּרָא", "Vayeira"],
  ["חַיֵּי שָׂרָה", "Chayei Sarah"],
  ["תּוֹלְדֹת", "Tol'dot"],
  ["וַיֵּצֵא", "Vayeitzei"],
  ["וַיִּשְׁלַח", "Vayishlach"],
  ["וַיֵּשֶׁב", "Vayeishev"],
  ["מִקֵּץ", "Mikeitz"],
  ["וַיִּגַּשׁ", "Vayigash"],
  ["וַיְחִי", "Va-y'chi"],
  // Exodus
  ["שְׁמוֹת", "Sh'mot"],
  ["וָאֵרָא", "Va-eira"],
  ["בֹּא", "Bo"],
  ["בְּשַׁלַּח", "B'shalach"],
  ["יִתְרוֹ", "Yitro"],
  ["מִשְׁפָּטִים", "Mishpatim"],
  ["תְּרוּמָה", "T'rumah"],
  ["תְּצַוֶּה", "T'tzaveh"],
  ["כִּי תִשָּׂא", "Ki Tisa"],
  ["וַיַּקְהֵל", "Vayak'heil"],
  ["פְּקוּדֵי", "P'kudei"],
  // Leviticus
  ["וַיִּקְרָא", "Vayikra"],
  ["צַו", "Tzav"],
  ["שְּׁמִינִי", "Sh'mini"],
  ["תַזְרִיעַ", "Tazria"],
  ["מְצֹרָע", "M'tzora"],
  ["אַחֲרֵי מוֹת", "Acharei Mot"],
  ["קְדֹשִׁים", "K'doshim"],
  ["אֱמֹר", "Emor"],
  ["בְּהַר", "B'har"],
  ["בְּחֻקֹּתַי", "B'chukotai"],
  // Numbers
  ["בְּמִדְבַּר", "B'midbar"],
  ["נָשֹׂא", "Naso"],
  ["בְּהַעֲלֹתְךָ", "B'haalot'cha"],
  ["שְׁלַח לְךָ", "Sh'lach L'cha"],
  ["קֹרַח", "Korach"],
  ["חֻקַּת", "Chukat"],
  ["בָּלָק", "Balak"],
  ["פִּינְחָס", "Pinchas"],
  ["מַטּוֹת", "Matot"],
  ["מַסְעֵי", "Mas'ei"],
  // Deuteronomy
  ["דְּבָרִים", "D'varim"],
  ["וָאֶתְחַנַּן", "Va-et'chanan"],
  ["עֵקֶב", "Eikev"],
  ["רְאֵה", "R'eih"],
  ["שֹׁפְטִים", "Shof'tim"],
  ["כִּי תֵצֵא", "Ki Teitzei"],
  ["כִּי תָבוֹא", "Ki Tavo"],
  ["נִצָּבִים", "Nitzavim"],
  ["וַיֵּלֶךְ", "Vayeilech"],
  ["הַאֲזִינוּ", "Haazinu"],
  ["וְזֹאת הַבְּרָכָה", "V'zot Hab'rachah"]
];

test("the parashah list covers 54 distinct portions", () => {
  assert.equal(portions.length, 54);
  assert.equal(new Set(portions.map(([he]) => he.normalize("NFD"))).size, 54);
  assert.equal(new Set(portions.map(([, title]) => title)).size, 54);
});

for (const [hebrew, title] of portions) {
  test("Mishkan Tefilah parashah spelling — " + title, () => {
    const asTitle = s => s.replace(/ [a-z]/gu, initial => initial.toUpperCase());
    assert.equal(asTitle(engine.transliterate(hebrew)), title);
    assert.equal(asTitle(unaccent(engine.transliterateWithStressMarks(hebrew))), title);
  });
}

test("parashah punctuation survives cantillation and respects the user's spelling controls", () => {
  // Numbers 33:1, 25:11, Deuteronomy 3:23, Exodus 35:1 and Genesis 47:28.
  const examples = [
    ["אֵ֜לֶּה מַסְעֵ֣י", "Éileh mas'ei"],
    ["פִּֽינְחָ֨ס", "Pínchás"],
    ["וָאֶתְחַנַּ֖ן", "Va-et'chanan"],
    ["וַיַּקְהֵ֣ל מֹשֶׁ֗ה", "Vayak'heil Moshe"],
    ["וַיְחִ֤י יַעֲקֹב֙", "Va-y'chi Yaakov"]
  ];
  for (const [hebrew, expected] of examples) {
    assert.equal(engine.transliterateWithStressMarks(hebrew).normalize("NFC"), expected);
  }
  const other = mishkan({ chet: "kh", tzere: "e", doubleDageshChazak: true });
  assert.equal(other.transliterate("מַסְעֵי פִּינְחָס וָאֶתְחַנַּן וַיַּקְהֵל וַיְחִי"),
    "Mas'ei Pinkhas va-et'khannan vayyak'hel va-y'khi");
  assert.equal(engine.transliterate("וַיְהִי הַקְהֵל שְׁבִיעִי"), "Vay'hi hakheil sh'vi-i");
});

test("printed vowel pairs retain stress and preserve separate words and glides", () => {
  for (const [hebrew, expected] of [
    ["הָעַצְמָאוּת הָעָם דַּעַת מַעֲשֶׂה לַעֲשׂוֹת לְמַעַן הָאָרֶץ יַעֲלֶה בַּעַל",
      "Haatzma-ut haam dáat maaseh laasot l'máan haáretz yaaleh báal"],
    ["בְּרִיאָה רְפוּאָה הָאֹזֶן צְבָאוֹת מִקְוָאוֹת תְּקִיעָה תְּרוּעָה",
      "B'riah r'fuah haozen tz'vaot mikvaot t'kiah t'ruah"],
    ["נֶאֱמָן מוֹעֵד שְׁבִיעִי מִזְבֵּחַ שָׂמֵחַ שׁוֹמֵעַ תְּנָאִים",
      "Ne-eman mo-eid sh'vi-i mizbéi-ach saméi-ach shoméi-a t'na-im"],
    ["מִי־אֲנִי כָּל־הָאָרֶץ", "Mi-ani kol-haáretz"]
  ]) {
    const result = engine.transliterateWithAlignment(hebrew, "stressMarks");
    assert.equal(result.text.normalize("NFC"), expected);
    assert.equal(engine.transliterate(hebrew), unaccent(expected));
    for (const segment of result.segments) {
      assert.equal(speech.sourceForTargetSelection(hebrew, result.segments,
        { start: segment.targetStart, end: segment.targetEnd }), segment.maqafReading ||
          hebrew.slice(segment.sourceStart, segment.sourceEnd));
    }
  }
});

test("conventional double letters are independent of optional general doubling", () => {
  const source = "הַגָּדָה חַלָּה חֻפָּה קַבָּלַת שַׁבָּת צַדִּיק כִּפָּה תְּפִלִּין מְגִלָּה סִדּוּר סֻלָּם";
  assert.equal(engine.transliterate(source),
    "Haggadah challah chuppah kabbalat Shabbat tzaddik kippah t'fillin m'gillah siddur sulam");
  const doubled = mishkan({ doubleDageshChazak: true, chet: "kh" });
  assert.equal(doubled.transliterate(source),
    "Haggadah khallah khuppah kabbalat Shabbat tzaddik kippah t'fillin m'gillah siddur sullam");
  assert.equal(engine.transliterate("חָלָה תְּפִלָּה חַיִּים"), "Chalah t'filah chayim");
  assert.equal(engine.transliterate("לְחַלּ֖וֹת וּלְחַלּוֹת מִגִּלֹ֔ה"), "L'chalot ul-chalot migiloh");
  assert.equal(engine.transliterate("צַדִּיקִ֖ם הַצַּדִּיקִ֖ם"), "Tzaddikim hatzaddikim");
  assert.equal(engine.transliterate("מְגִלּוֹת חַלּוֹת סִדּוּרִים צַדִּיקִים כִּפּוֹת"),
    "M'gillot challot siddurim tzaddikim kippot");
});

test("proper names capitalize after prefixes, with lexical and contextual contrasts", () => {
  assert.equal(engine.transliterate("אֵלֶּה מַסְעֵי בְנֵי־יִשְׂרָאֵל מִמִּצְרַיִם מִצִּיּוֹן לְדָוִד בְּיִשְׂרָאֵל"),
    "Eileh mas'ei v'nei-Yisra-eil miMitzrayim miTziyon l'David b'Yisra-eil");
  assert.equal(engine.transliterate("אֵלֶּה פִּינְחָס אַהֲרֹן מֹשֶׁה בִּנְיָמִין דָּוִד יְהוֹשֻׁעַ יְרוּשָׁלַיִם"),
    "Eileh Pinchas Aharon Moshe Binyamin David Y'hoshua Y'rushalayim");
  assert.equal(engine.transliterate("חַיֵּי שָׂרָה בְּנֵי רָחֵל אֱלֹהֵי יִצְחָק בְּנֵי יוֹסֵף"),
    "Chayei Sarah b'nei Racheil Elohei Yitzchak b'nei Yoseif");
  assert.equal(engine.transliterate("גַּם צִיּוּן דּוֹד רָחֵל שָׂרָה יוֹסֵף מְצָרִים וַיִּצְחָק"),
    "Gam tziyun dod racheil sarah yoseif m'tzarim vayitzchak");
  assert.equal(engine.transliterate("בָּרוּךְ אַתָּה יְיָ. כִּי אַתָּה הוּא אֱלֹהֵינוּ"),
    "Baruch Atah Adonai. Ki Atah Hu Eloheinu");
  assert.equal(engine.transliterate("בָּרוּךְ אַתָּה בָּעִיר כִּי הוּא"), "Baruch atah ba-ir ki hu");
});

test("CCAR print conventions never alter the IPA input", () => {
  const source = "מַסְעֵי פִּינְחָס וָאֶתְחַנַּן וַיַּקְהֵל וַיְחִי דַּעַת צַדִּיק";
  for (const tzere of ["e", "ei"]) {
    const voice = new Transliterator(speech.speechRuleset(rules.speechEnglish, tzere));
    const lexicon = speech.prepareAzureHebrew(source, voice).lexicon;
    assert.deepEqual(lexicon.map(e => e.phoneme), [
      "mas.ˈʔej", "pi.ne.ˈxas", "va.ʔet.xa.ˈnan", tzere === "ei" ? "va.jak.ˈhejl" : "va.jak.ˈhel",
      "va.je.ˈxi", "ˈda.ʔat", "t͡sa.ˈdik"
    ]);
  }
});

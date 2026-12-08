const test = require("node:test");
const assert = require("node:assert/strict");
const { establishedStyles, loadTransliterator } = require("../scripts/genesis-audit");
const speech = require("../site/speech");

const runtime = loadTransliterator();
const Transliterator = runtime.HebrewTransliterator.Transliterator;
const styles = establishedStyles(runtime.HebrewRulesets).map(style => new Transliterator(style));
const levShalemEngine = new Transliterator(runtime.HebrewRulesets.levShalem);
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

// * marks a capital on the pronoun, ~ marks lowercase. The markers are test
// annotations only. Check the rendered span of that exact source occurrence.
function checkPronouns(engine, marked, format, sourceRef = "") {
  const targets = [];
  const source = marked.replace(/([*~])([א-ת][א-ת\p{M}]*)/gu, (_, sign, word, offset) => {
    targets.push({ start: offset - targets.length, word, capital: sign === "*" });
    return word;
  });
  assert.ok(targets.length);
  const { text, segments } = engine.transliterateWithAlignment(source, format, sourceRef);
  for (const { start, word, capital } of targets) {
    const span = segments.find(s => s.sourceStart === start);
    assert.ok(span && source.slice(start, span.sourceEnd) === word, source);
    const spelling = text.slice(span.targetStart, span.targetEnd).normalize("NFD").replace(/\p{M}/gu, "");
    assert.match(spelling, capital ? /(?:Att?ah?|Hu)$/u : /(?:att?ah?|hu)$/u, source + " → " + text);
  }
}

test("siddur formulas capitalize the pronoun inside its prefix and across printed prayer cadences", () => {
  const samples = [
    "מוֹדִים אֲנַחְנוּ לָךְ *שָׁאַתָּה *הוּא יְהֹוָה אֱלֹהֵינוּ",
    "מָגֵן יִשְׁעֵנוּ *אַתָּה *הוּא לְדוֹר וָדוֹר",
    "כִּי *אַתָּה *הוּא בַּעַל הָרַחֲמִים",
    "מְחַיֵּה מֵתִים *אַתָּה. רַב לְהוֹשִׁיעַ. וְנֶאֱמָן *אַתָּה לְהַחֲיוֹת מֵתִים",
    "כִּי *אַתָּה שׁוֹמֵעַ תְּפִלַּת עַמְּךָ יִשְׂרָאֵל",
    "אָבִינוּ מַלְכֵּנוּ אֵין לָנוּ מֶלֶךְ אֶלָּא *אַתָּה",
    "אֵל אֶרֶךְ אַפַּיִם *אַתָּה. וּבַעַל הָרַחֲמִים נִקְרֵאתָ",
    "וְעַל הַנִּסִּים *וְאַתָּה בְּרַחֲמֶיךָ הָרַבִּים עָמַדְתָּ לָהֶם",
    "אַתָּה נְפַחְתָּהּ בִּי. *וְאַתָּה מְשַׁמְּרָהּ בְּקִרְבִּי",
    "הָרַחֲמָן *הוּא יְבָרֵךְ אֶת הַבַּיִת",
    "הָרַחֲמָן ~הוּא יֶלֶד",
    "עֹשֶׂה שָׁלוֹם בִּמְרוֹמָיו *הוּא יַעֲשֶׂה שָׁלוֹם עָלֵינוּ",
    "שְׁמֵהּ דְּקֻדְשָׁא. בְּרִיךְ *הוּא",
    "הַקָּדוֹשׁ בָּרוּךְ *הוּא: *שֶׁהוּא נוֹטֶה שָׁמַיִם וְיוֹסֵד אָרֶץ",
    "בָּרוּךְ שֶׁאָמַר וְהָיָה הָעוֹלָם. בָּרוּךְ *הוּא",
    "מִי שֶׁעָנָה לְאַבְרָהָם בְּהַר הַמּוֹרִיָּה *הוּא יַעֲנֵנוּ",
    "מִי שֶׁבֵּרַךְ אֲבוֹתֵינוּ אַבְרָהָם יִצְחָק וְיַעֲקֹב *הוּא יְבָרֵךְ אֶת הַחוֹלֶה",
    "אַנְתְּ *הוּא מַלְכָּא מֶלֶךְ מַלְכַיָּא",
    "כִּי *הוּא אֱלֹהֵינוּ *הוּא אָבִינוּ. *הוּא מַלְכֵּנוּ *הוּא מוֹשִׁיעֵנוּ *וְהוּא יַשְׁמִיעֵנוּ בְּרַחֲמָיו שֵׁנִית",
    "כִּי יְהֹוָה *הוּא הָאֱלֹהִים בַּשָּׁמַיִם",
    "*וְהוּא הָיָה. *וְהוּא הֹוֶה. *וְהוּא יִהְיֶה בְּתִפְאָרָה",
    "בָּרוּךְ *אַתָּה יִהִוִהִ מְבָרֵךְ הַשָּׁנִים"
  ];
  for (const style of styles) {
    for (const sample of samples) {
      checkPronouns(style, sample, "text");
      checkPronouns(style, sample, "stressMarks");
    }
    const doubled = new Transliterator({ ...style.ruleset, output: { ...style.ruleset.output, doubleDageshChazak: true } });
    checkPronouns(doubled, samples[0], "stressMarks");
    assert.match(style.transliterate(samples.at(-1).replace("*","")), / Atah Elohim /u);
  }
});

test("Barukh Hu is capitalized in the prayer response and lowercase when blessing a person or people", () => {
  for (const style of styles) {
    for (const format of ["text", "stressMarks"]) {
      for (const sample of [
        "בָּרוּךְ *הוּא", " (בָּרוּךְ *הוּא). ", "בָּרוּךְ *הוּא׃",
        "בָּרוּךְ הַמָּקוֹם, בָּרוּךְ *הוּא. בָּרוּךְ שֶׁנָּתַן תּוֹרָה לְעַמּוֹ יִשְׂרָאֵל, בָּרוּךְ *הוּא.",
        "בָּרוּךְ שׁוֹמֵר הַבְטָחָתוֹ לְיִשְׂרָאֵל בָּרוּךְ *הוּא",
        "בָּרוּךְ *הוּא וּבָרוּךְ שְׁמוֹ",
        "בָּרוּךְ *הוּא אֱלֹהֵינוּ אֲשֶׁר טוֹב",
        "לֹ֤א תָאֹר֙ אֶת־הָעָ֔ם כִּ֥י בָר֖וּךְ ~הֽוּא׃", // Numbers 22:12, the people
        "בָּר֥וּךְ ~הוּא֙ לַיהֹוָ֔ה", // Ruth 2:20, Boaz
        "בָּרוּךְ ~הוּא מִפִּי עֶלְיוֹן", // Lag BaOmer song about Rabbi Shimon bar Yochai
        "דָּוִד. בָּרוּךְ ~הוּא."
      ]) checkPronouns(style, sample, format);
    }
  }
});

test("Hakadosh Baruch Hu capitalizes all three title words even after a prefix", () => {
  const title = "הַקָּדוֹשׁ בָּרוּךְ הוּא";
  const titles = {
    modernSefardi: "Hakadosh Barukh Hu",
    levShalem: "Ha-kadosh Barukh Hu",
    mishkanTefilah: "Hakadosh Baruch Hu"
  };
  for (const style of styles) {
    assert.equal(style.transliterate("אָמַר " + title), "Amar " + titles[style.ruleset.id]);
    assert.doesNotMatch(style.transliterate("אָמַר הַקָּדוֹשׁ בָּרוּךְ הָאִישׁ"), /H[aá]|B[aá]/u);
    assert.match(style.transliterate("כִּי הַקֹּדֶשׁ בָּרוּךְ הוּא"), / b[a-z]+ hu$/u);
    for (const engine of [style, new Transliterator({ ...style.ruleset, output: { ...style.ruleset.output, doubleDageshChazak: true } })]) {
      for (const phrase of [
        "אָמַר שֶׁהַקָּדוֹשׁ בָּרוּךְ הוּא", "אָמַר וְהַקָּדוֹשׁ בָּרוּךְ הוּא",
        "אָמַר וְשֶׁהַקָּדֹשׁ־בָּרוּךְ־הוּא", "אָמַר לְהַקָּדוֹשׁ בָּרוּךְ הוּא"
      ]) {
        const { text, segments } = engine.transliterateWithAlignment(phrase, "stressMarks");
        const words = segments.slice(1).map(s => text.slice(s.targetStart, s.targetEnd).normalize("NFD").replace(/\p{M}/gu, ""));
        assert.match(words[0], /^[a-z'-]+Ha-?k{1,2}adosh$/u, text);
        assert.match(words[1], /^Baru(?:ch|kh)$/u, text);
        assert.equal(words[2], "Hu", text);
      }
    }
  }
});

test("an isolated Adon Olam refrain uses its imported source to identify Hu", () => {
  const ref = "Weekday Siddur Sefard Linear, The Morning Prayers, Adon Olam 9";
  for (const style of styles) {
    for (const fragment of ["וְהוּא יִהְיֶה בְּתִפְאָרָה", "וְהוּא אֶחָד וְאֵין שֵׁנִי"]) {
      checkPronouns(style, "*" + fragment, "text", ref);
      checkPronouns(style, "~" + fragment, "text");
      checkPronouns(style, "~" + fragment, "text", "Genesis 1:1");
    }
    checkPronouns(style, "דָּוִד ~הוּא הַמֶּלֶךְ", "text", ref);
  }
});

test("Tanach readings distinguish separate referents within a verse and in closely matching verses", () => {
  const passages = [
    // Joshua 22:22. God knows; Israel will know.
    "אֵל֩ ׀ אֱלֹהִ֨ים ׀ יְהֹוָ֜ה אֵ֣ל ׀ אֱלֹהִ֤ים ׀ יְהֹוָה֙ *ה֣וּא יֹדֵ֔עַ וְיִשְׂרָאֵ֖ל ~ה֣וּא יֵדָ֑ע אִם־בְּמֶ֤רֶד וְאִם־בְּמַ֙עַל֙ בַּיהֹוָ֔ה אַל־תּוֹשִׁיעֵ֖נוּ הַיּ֥וֹם הַזֶּֽה׃",
    // Deuteronomy 31:3. The third pronoun refers to Joshua.
    "יְהֹוָ֨ה אֱלֹהֶ֜יךָ *ה֣וּא ׀ עֹבֵ֣ר לְפָנֶ֗יךָ *הֽוּא־יַשְׁמִ֞יד אֶת־הַגּוֹיִ֥ם הָאֵ֛לֶּה מִלְּפָנֶ֖יךָ וִירִשְׁתָּ֑ם יְהוֹשֻׁ֗עַ ~ה֚וּא עֹבֵ֣ר לְפָנֶ֔יךָ כַּאֲשֶׁ֖ר דִּבֶּ֥ר יְהֹוָֽה׃",
    "לֹא־אִירָא רָע כִּי־*אַתָּה עִמָּדִי שִׁבְטְךָ וּמִשְׁעַנְתֶּךָ", // Psalm 23:4
    "כִּי־מִשְׁמֶרֶת ~אַתָּה עִמָּדִי", // I Samuel 22:23
    "אֵלִי *אַתָּה וְאוֹדֶךָּ אֱלֹהַי אֲרוֹמְמֶךָּ", // Psalm 118:28
    "וַיֹּאמַר הַצִּילֵנִי כִּי אֵלִי ~אָתָּה", // Isaiah 44:17, addressed to an idol
    "יוֹד֣וּ שִׁ֭מְךָ גָּד֥וֹל וְנוֹרָ֗א קָד֥וֹשׁ ~הֽוּא׃", // Psalm 99:3, possibly referring to the Name
    "כִּי *אַתָּ֣ה מ֭וֹשֵׁל בְּגֵא֣וּת הַיָּ֑ם בְּשׂ֥וֹא גַ֝לָּ֗יו *אַתָּ֥ה תְשַׁבְּחֵֽם׃", // Psalm 89:10 quoted mid-sentence
    "עֵינֵי־כֹל אֵלֶיךָ יְשַׂבֵּרוּ *וְאַתָּה נוֹתֵן־לָהֶם אֶת־אׇכְלָם בְּעִתּוֹ", // Ashrei, Psalm 145:15
    "בָּרוּךְ ~אַתָּה בָּעִיר וּבָרוּךְ ~אַתָּה בַּשָּׂדֶה",
    "וְיִשְׂרָאֵל ~הוּא יֵדָע", "כִּי ~הוּא יַעֲשֶׂה שָׁלוֹם"
  ];
  for (const style of styles) {
    for (const format of ["text", "stressMarks"]) {
      for (const passage of passages) checkPronouns(style, passage, format);
      checkPronouns(style, "22. " + passages[0] + "\n3. " + passages[1], format);
    }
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
  assert.equal(levShalemEngine.transliterate("אֲדֹנָי־יהוה"), "Adonai Elohim");
  assert.equal(spoken("אֲדֹנָי־יהוה").text, adonai + elohim);
  assert.equal(spoken("יֱהֹוִה").text, elohim);
  assert.equal(levShalemEngine.transliterate("וְלֵיהֹוִ֥ה אֲדֹנָ֑י"), "V'ladonai Elohim");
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
    assert.equal(levShalemEngine.transliterate(input), levShalem);
    assert.equal(spoken(input).lexicon[0].phoneme, ipa);
    assert.equal(levShalemEngine.unvocalizedWords(input).length, 0);
  }
  const ha = spoken("הַ לְיְהֹוָה֙").lexicon.map(entry => entry.phoneme); // Deuteronomy 32:6
  assert.deepEqual(ha, ["ˈha", "la.do.ˈnaj"]);
  assert.equal(spoken("ה").text, adonai);
});

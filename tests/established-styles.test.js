const assert = require("node:assert/strict");
const test = require("node:test");
const { establishedStyles, loadTransliterator, transliterateGenesis } = require("../scripts/genesis-audit");
const speech = require("../site/speech");
const sources = require("./fixtures/prayers/sources.json");

const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const passages = ["shema", "ashrei", "hodu", "psalm150", "haLachmaAnya", "thirteenAttributes"];

test("adding a style and reordering the menu preserves the existing Genesis expectations", () => {
  const extra = { ...HebrewRulesets.modernSefardi, id: "testEdition" };
  const menu = [...HebrewRulesets.all].reverse();
  const reordered = { all: [extra, ...menu] };
  const fixture = { chapters: [{ chapter: 1, verses: [{ verse: 1, hebrew: "בְּרֵאשִׁית" }] }] };
  const runtime = { HebrewRulesets: reordered, HebrewTransliterator: { Transliterator } };
  const [first] = transliterateGenesis(fixture, runtime).rows;
  assert.deepEqual(first.outputs, {modernSefardi: "Bereshit", levShalem: "B'reishit", mishkanTefilah: "B'reishit"});
  assert.throws(() => establishedStyles({ all: reordered.all.filter(s => s.id !== "levShalem") }), /levShalem/u);
});

for (const style of establishedStyles(HebrewRulesets)) {
  const expected = require(`./fixtures/prayers/${style.id}.json`);
  const engine = new Transliterator(HebrewRulesets.withSpellingOptions(style));
  for (const id of passages) {
    const { ref, hebrew } = sources[id];
    for (const format of ["text", "stressMarks"]) {
      test(`${style.name}, ${ref}, ${format}`, () => {
        // Render the passage as imported. A single line can depend on its neighbors.
        const actual = engine.transliterateWithAlignment(hebrew.join("\n"), format, ref).text.split("\n");
        const lines = expected[id][format];
        assert.equal(actual.length, lines.length, "line count");
        lines.forEach((line, index) => assert.equal(actual[index], line, `line ${index + 1}`));
      });
    }
  }

  test(`${style.name} spelling controls in every combination`, () => {
    const source = "חֵפֶץ מְלָכִים מֶלֶךְ לָךְ שַׁבָּת סֻלָּם כָּל";
    const defaults = engine.transliterate(source);
    const mem = { modernSefardi: "me", levShalem: "m'", mishkanTefilah: "m'" }[style.id];
    for (const chet of ["h", "ḥ", "ch", "kh"]) {
      for (const khaf of ["h", "ḥ", "ch", "kh"]) {
        for (const tzere of ["e", "ei"]) {
          for (const doubled of [false, true]) {
            const options = { chet, khaf, tzere, doubleDageshChazak: doubled };
            const configured = new Transliterator(HebrewRulesets.withSpellingOptions(style, options));
            for (const format of ["text", "stressMarks"]) {
              const accent = format === "stressMarks" ? "\u0301" : "";
              const first = chet[0].toUpperCase() + chet.slice(1) + "e" + accent + tzere.slice(1) + "fetz";
              // Includes medial and final khaf, lexical lakh, and dotted kaf in kol.
              const words = [first, mem + "la" + khaf + "im", "me" + accent + "le" + khaf,
                "la" + khaf, style.id === "mishkanTefilah" ? "Shabbat" : doubled ? "shabbat" : "shabat",
                doubled ? "sullam" : "sulam", "kol"];
              assert.equal(configured.transliterateWithAlignment(source, format).text,
                words.join(" "), `${format} ${JSON.stringify(options)}`);
            }
          }
        }
      }
    }
    assert.equal(new Transliterator(style).transliterate(source), defaults, "style defaults after overriding controls");
  });
}

test("CCAR conventional spellings retain the pointed reading and the accent", () => {
  const t = new Transliterator(HebrewRulesets.mishkanTefilah);
  const examples = [
    ["אֶל־מֹשֶׁ֔ה וּמֹשֶׁה מוֹשֶׁה משֶׁה", "El-Moshe uMoshe Moshe Moshe"],
    ["מַעֲרִיב הַמַּעֲרִיב הָעוֹלָם הָעֹלָם נֶאֱמָן", "Maariv hamaariv haolam haolam ne-eman"],
    ["שָׁבוּעוֹת שָׁבֻעֹת שְׁבוּעוֹת", "Shavuot shavuot sh'vu-ot"],
    ["סֻכּוֹת הַסֻּכֹּת סוּכָּה תִּקּוּן תִּיקּוּן", "Sukkot hasukkot sukkah tikkun tikkun"],
    ["שַׁבָּת וְשַׁבַּת הַשַּׁבָּת שָׁבַת", "Shabbat v'Shabbat haShabbat shavat"],
    ["קַדִּישׁ קִדּוּשׁ יוֹם כִּפּוּר טַלִּית תְּפִלָּה חַיִּים", "Kaddish kiddush yom kippur tallit t'filah chayim"],
    ["שָׂמֵחַ מִזְבֵּ֔חַ שׁוֹמֵעַ רֵיחַ", "Saméi-ach mizbéi-ach shoméi-a réi-ach"],
    ["רוּחַ נֹחַ מָשִׁיחַ", "Rúach nóach mashíach"]
  ];
  for (const [hebrew, stressed] of examples) {
    assert.equal(t.transliterateWithStressMarks(hebrew).normalize("NFC"), stressed);
    assert.equal(t.transliterate(hebrew), stressed.normalize("NFD").replace(/\u0301/gu, ""));
  }
});

test("Mishkan Tefilah keeps the selected vowels, audio and alignment with CCAR spellings", () => {
  const text = "מֹשֶׁה שָׂמֵחַ נֵר שַׁבָּת מַעֲרִיב שָׁבוּעוֹת סֻכּוֹת תִּקּוּן הָעוֹלָם";
  for (const tzere of ["e", "ei"]) {
    const opts = { tzere, chet: "kh", doubleDageshChazak: true };
    const t = new Transliterator(HebrewRulesets.withSpellingOptions(HebrewRulesets.mishkanTefilah, opts));
    const { text: printed, segments } = t.transliterateWithAlignment(text, "stressMarks");
    assert.equal(printed.normalize("NFC"), tzere === "ei"
      ? "Moshe saméi-akh neir Shabbat maariv shavuot sukkot tikkun haolam"
      : "Moshe samé-akh ner Shabbat maariv shavuot sukkot tikkun haolam");
    assert.deepEqual(Array.from(segments, s => printed.slice(s.targetStart, s.targetEnd)), printed.split(" "));
    assert.equal(HebrewRulesets.mishkanTefilah.audioProfile, undefined);
    const audio = new Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, tzere));
    const phones = speech.prepareAzureHebrew(text, audio).lexicon.map(entry => entry.phoneme);
    assert.deepEqual(phones, ["mo.ˈʃe", tzere === "ei" ? "sa.ˈmej.ax" : "sa.ˈme.ax",
      tzere === "ei" ? "ˈnejʁ" : "ˈneʁ", "ʃa.ˈbat", "ma.ʔa.ˈʁiv", "ʃa.vu.ˈʔot", "su.ˈkot", "ti.ˈkun", "ha.ʔo.ˈlam"]);
  }
});

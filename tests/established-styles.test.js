const assert = require("node:assert/strict");
const test = require("node:test");
const { establishedStyles, loadTransliterator, transliterateGenesis } = require("../scripts/genesis-audit");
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
    const source = "חֵפֶץ מְלָכִים מֶלֶךְ לָךְ שַׁבָּת כָּל";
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
                "la" + khaf, doubled ? "shabbat" : "shabat", "kol"];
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

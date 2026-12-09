const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const {
  loadTransliterator,
  transliterateGenesis
} = require("../scripts/genesis-audit");

const root = path.resolve(__dirname, "..");
const sourcePath = path.join(root, "tests", "fixtures", "genesis", "source.json");
const snapshotPath = path.join(root, "tests", "fixtures", "genesis", "transliterations.json");

const source = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
const expected = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
const actual = transliterateGenesis(source, loadTransliterator());

const failures = [];
const expectedRows = new Map(expected.rows.map((row) => [row.ref, row]));
assert.equal(actual.rows.length, 1533, "Genesis verse count");
assert.equal(expectedRows.size, actual.rows.length, "Genesis snapshot reference count");

for (const row of actual.rows) {
  const expectedRow = expectedRows.get(row.ref);
  if (!expectedRow) {
    failures.push({ ref: row.ref, issue: "missing snapshot row" });
    continue;
  }

  for (const [style, output] of Object.entries(row.outputs)) {
    if (expectedRow.outputs[style] !== output) {
      failures.push({
        ref: row.ref,
        style,
        expected: expectedRow.outputs[style],
        actual: output
      });
    }
  }
}

if (failures.length) {
  console.error("Genesis snapshot failures:");
  for (const failure of failures) {
    console.error(JSON.stringify(failure));
  }
  process.exit(1);
}

console.log(`${actual.rows.length} Genesis snapshot rows passed.`);

// Stress marks decorate the exact spelling selected by the user, including prefix hyphens.
const engine = loadTransliterator();
for (const style of engine.HebrewRulesets.all) {
  const trans = new engine.HebrewTransliterator.Transliterator(style);
  for (const chapter of source.chapters) {
    for (const verse of chapter.verses) {
      const marked = trans.transliterateWithStressMarks(verse.hebrew).normalize("NFD").replace(/[\u0300\u0301]/g, "");
      assert.equal(marked, trans.transliterate(verse.hebrew).normalize("NFD"),
        style.name + " Genesis " + chapter.chapter + ":" + verse.verse);
    }
  }
}

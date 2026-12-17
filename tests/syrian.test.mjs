import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { loadTransliterator } from "../scripts/genesis-audit.js";
import speech from "../site/speech.js";
import sefaria from "../site/sefaria-client.js";
import { pollyDocuments, validSyrianIpa } from "../worker/polly.mjs";

const { HebrewRulesets: styles, HebrewTransliterator: { Transliterator } } = loadTransliterator();
const display = new Transliterator(styles.syrian);
const reader = new Transliterator(speech.speechRuleset(styles.syrian, "ei"));
const marked = text => display.transliterateWithStressMarks(text).normalize("NFC");
const prepare = text => speech.prepareSpeech(text, reader);
const ipa = text => prepare(text).lexicon.map(entry => entry.phoneme);

// The approved audition used separate tags for some words joined by maqaf.
// Compare the sounds and syllable boundaries across the entire passage.
const samples = [
  ["הוֹד֣וּ לַיהֹוָ֣ה כִּי־ט֑וֹב כִּ֖י לְעוֹלָ֣ם חַסְדּֽוֹ׃",
    "Hodú Ladonáy ki-ṭob ki lo-ʿolám ḥasdó:",
    "ɦɔː.ˈduː.læ.dɔː.ˈnɑˤːj.kiː.ˈtˤɔːb.kiː.lɔː.ʕɔː.ˈlæːm.ħas.ˈdɔː"],
  ["מִֽן־הַ֭מֵּצַר קָרָ֣אתִי יָּ֑הּ עָנָ֖נִי בַמֶּרְחָ֣ב יָֽהּ׃",
    "Min-hameṣár qaráti Yah ʿanáni bamerḥáb Yah:",
    "miːn.ɦam.meː.ˈsˤɑˤːr.qa.ˈræː.tiː.ˈjæːɦ.ʕa.ˈnæː.niː.bam.meːr.ˈħɑˤːb.ˈjæːɦ"],
  ["בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם בּוֹרֵא פְּרִי הַגֶּפֶן",
    "Barúkh Atá Adonáy Elohénu mélekh haʿolám boré perí hagéfen",
    "ba.ˈruːx.ʔat.ˈtæː.ʔa.dɔː.ˈnɑˤːj.ʔeː.lɔː.ˈɦeː.nuː.ˈmeː.lex.ɦa.ʕɔː.ˈlæːm.bɔː.ˈreː.pe.ˈriː.ɦag.ˈgeː.fen"],
  ["מִזְמוֹר לְדָוִד יְהוָה רֹעִי לֹא אֶחְסָר … נַפְשִׁי יְשׁוֹבֵב",
    "Mizmór ledavíd Adonáy roʿí lo eḥsár … nafshí yeshobéb",
    "miːz.ˈmɔːr.leː.da.ˈviːd.ʔa.dɔː.ˈnɑˤːj.rɔː.ˈʕiː.lɔː.ʔeːħ.ˈsæːr.naf.ˈʃiː.jeː.ʃɔː.ˈbeːb"]
];
for (const [text, expected, phones] of samples) {
  test("Syrian Sephardi display and Hala audition agree on " + expected, () => {
    assert.equal(marked(text), expected);
    const prepared = prepare(text);
    const [doc] = pollyDocuments(prepared.text, prepared.lexicon);
    assert.equal(Array.from(doc.matchAll(/ph="([^"]+)"/gu), m => m[1]).join("."), phones);
    assert.doesNotMatch(doc, /[א-ת]/u);
    assert.equal(display.transliterate(text).normalize("NFC"), expected.normalize("NFD").replaceAll("\u0301", "").normalize("NFC"));
  });
}

test("only sounded sh'va anticipates a guttural, including holam malei and shuruk", () => {
  const words = "לְעוֹלָם וְהוּא לְהוֹדוֹת לְעֹלָם לְעֵינֵי בְּחַיַּי וְאִם מַלְאָךְ בְּאִישׁ";
  assert.equal(marked(words), "Lo-ʿolám vuhú lohodót lo-ʿolám le-ʿené baḥayáy vi·ím mal·ákh bi·ísh");
  assert.deepEqual(ipa(words), ["lo.ʕo.ˈlam", "vu.ˈhu", "lo.ho.ˈdot", "lo.ʕo.ˈlam", "le.ʕe.ˈne",
    "ba.ħaj.ˈjaj", "vi.ˈʔim", "mal.ˈʔax", "bi.ˈʔiʃ"]);
});

test("Syrian consonants and mappiq distinguish the optional short release from final Yah", () => {
  assert.equal(marked("בֵּית בָנָיו וָו חַג קוֹל כֹּל חָכְמָה תּוֹרָה רוּחַ"),
    "Bet banáv vav ḥagh qol kol ḥokhmá torá rúaḥ");
  assert.deepEqual(ipa("בֵּית בָנָיו וָו חַג קוֹל כֹּל חָכְמָה תּוֹרָה רוּחַ"),
    ["ˈbet", "ba.ˈnav", "ˈvav", "ˈħaɣ", "ˈqol", "ˈkol", "ħox.ˈma", "to.ˈra", "ˈru.aħ"]);
  assert.equal(marked("שְׁמֵהּ יָהּ פֻּרְקָנֵהּ"), "Sheméhᵉ Yah purqanéhᵉ");
  assert.deepEqual(ipa("שְׁמֵהּ יָהּ פֻּרְקָנֵהּ"), ["ʃe.ˈme.he", "ˈjah", "pur.qa.ˈne.he"]);
  assert.equal(marked("הַגֶּפֶן הַגֶּפֶ֗ן עָנָנִ֔י"), "Hagéfen hagefén ʿananí");
  assert.equal(marked("מֵיְהֹוָה בַּיהֹוָה יי"), "Me·Adonáy Badonáy Adonáy");
});

test("Syrian spelling preferences, selection, fragments and import markup", () => {
  const style = styles.withSpellingOptions(styles.syrian, { tzere: "ei", chet: "ch", khaf: "ch", doubleDageshChazak: true });
  assert.equal(style.vowels.tzere, "e");
  assert.equal(new Transliterator(style).transliterate("חָכְמָה שַׁבָּת"), "Chochma shabbat");
  const source = samples[0][0];
  const aligned = display.transliterateWithAlignment(source, "stressMarks");
  const start = aligned.text.indexOf("lo-");
  const selected = speech.sourceForTargetSelection(source, aligned.segments, { start, end: start + 7 });
  assert.deepEqual(ipa(selected), ["lo.ʕo.ˈlam"]);
  assert.equal(prepare("בְּ ABC {פ} שלום לְעוֹלָם").text, "לְעוֹלָם".normalize("NFC"));
  assert.deepEqual(ipa(sefaria.cleanText("<big>בְּ</big>רֵאשִׁ֖ית")), ["be.re.ˈʃit"]);
});

test("all prayer fixtures produce complete, bounded Polly documents", () => {
  const data = JSON.parse(readFileSync(new URL("./fixtures/prayers/sources.json", import.meta.url)));
  for (const { hebrew } of Object.values(data)) {
    const { text, lexicon } = prepare(hebrew.join("\n"));
    assert.ok(lexicon.length > 0 && lexicon.every(e => validSyrianIpa(e.phoneme)));
    const docs = pollyDocuments(text, lexicon);
    assert.ok(docs.length > 0 && docs.every(doc => doc.length <= 6000 && doc.replace(/<[^>]*>/gu, "").length <= 3000));
    assert.equal(docs.join("").match(/<phoneme /gu).length, text.split(" ").length);
  }
});

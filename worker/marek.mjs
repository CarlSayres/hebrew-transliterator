// The six Ashkenazi styles supply their own vowels and accents. Match the
// Polish voice settings and inline phonemes used in the listening tests.
export const MAREK = Object.freeze({
  voice: "pl-PL-MarekNeural", locale: "pl-PL", rate: "0.60", rules: "ashkenazi-ipa-v1"
});

const phones = { o: "ɔ", e: "ɛ", "ʃ": "ʂ", "ʁ": "r", "ʔ": "", x: "h" };
const letters = { "t͡s": "ts", "ʃ": "sh", "ʁ": "r", x: "ch" };

function wordTag(ipa) {
  // Accept only sounds emitted by the reader, never caller-provided markup.
  if (!ipa.split(".").every(s => /^[ˈˌ]?(?:[a-zʔʃʁ]|t͡s)+$/u.test(s) && /[aeiou]/u.test(s))) return null;
  const polish = ipa.replace(/[oeʃʁʔx]/gu, p => phones[p]);
  const carrier = ipa.replace(/[.ˈˌʔ]/gu, "").replace(/t͡s|[ʃʁx]/gu, p => letters[p]);
  return '<phoneme alphabet="ipa" ph="' + polish + '">' + carrier + "</phoneme>";
}

export function marekSsml(text, entries) {
  const words = new Map();
  for (const { grapheme, phoneme } of entries) {
    const key = grapheme.normalize("NFC");
    const tag = wordTag(phoneme);
    if (!tag || words.has(key)) return null;
    words.set(key, tag);
  }
  // The reader has already joined each maqaf group into a single word.
  const tokens = text.normalize("NFC").split(/\s+/u);
  const body = [];
  for (const [i, token] of tokens.entries()) {
    const [, word, marks] = /^([א-ת][א-ת\p{M}]*)([.,!?;:׃–—…]*)$/u.exec(token) || [];
    if (!words.has(word)) return null;
    let pause = "";
    if (marks) {
      if (/[.!?;:׃…]/u.test(marks)) {
        pause = i === tokens.length - 1 ? "." : '<break time="850ms"/>';
      } else {
        pause = '<break time="450ms"/>';
      }
    }
    body.push(words.get(word) + pause);
  }
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${MAREK.locale}"><voice name="${MAREK.voice}"><prosody rate="${MAREK.rate}">${body.join(" ")}</prosody></voice></speak>`;
}

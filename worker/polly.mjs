import { AwsClient } from "aws4fetch";

// Dedicated personal account bindings only. Never resolve the machine's AWS
// profile, generic AWS credentials, the caller's headers or a supplied URL.
export const HALA = Object.freeze({
  voice: "Hala", locale: "ar-AE", rate: "65%", rules: "syrian-ipa-v1",
  format: "mp3", sampleRate: "24000", engine: "neural"
});
const region = "us-east-1";

export function pollyConfigured(env) {
  return Boolean(env.AWS_POLLY_ACCESS_KEY_ID && env.AWS_POLLY_SECRET_ACCESS_KEY &&
    (env.AWS_POLLY_ROLE_ARN === undefined ||
      /^arn:aws:iam::\d{12}:role\/[\w+=,.@/-]+$/u.test(env.AWS_POLLY_ROLE_ARN)));
}

// An absent role means the dedicated IAM user has the synthesis policy.
// A configured role must succeed, with no retry using the user's key.
async function pollySigner(env) {
  const credentials = {
    accessKeyId: env.AWS_POLLY_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_POLLY_SECRET_ACCESS_KEY,
    region
  };
  if (env.AWS_POLLY_ROLE_ARN === undefined) {
    return new AwsClient({ ...credentials, service: "polly" });
  }
  const sts = new AwsClient({ ...credentials, service: "sts" });
  const request = await sts.sign("https://sts." + region + ".amazonaws.com/", {
    method: "POST", redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      Action: "AssumeRole", Version: "2011-06-15", DurationSeconds: "900",
      RoleArn: env.AWS_POLLY_ROLE_ARN, RoleSessionName: "HebrewTransliteratorPolly"
    }).toString()
  });
  const result = await (env.AWS_POLLY_FETCH || fetch)(request);
  if (!result.ok) {
    await result.body?.cancel();
    throw new Error("Polly role unavailable");
  }
  // These three STS fields contain plain key/token characters. Reject
  // incomplete responses and never log a response or signed request.
  const xml = await result.text();
  const accessKeyId = /<AccessKeyId>([^<&\s]+)<\/AccessKeyId>/u.exec(xml)?.[1];
  const secretAccessKey = /<SecretAccessKey>([^<&\s]+)<\/SecretAccessKey>/u.exec(xml)?.[1];
  const sessionToken = /<SessionToken>([^<&\s]+)<\/SessionToken>/u.exec(xml)?.[1];
  if (!accessKeyId || !secretAccessKey || !sessionToken) throw new Error("Incomplete Polly role session");
  return new AwsClient({ accessKeyId, secretAccessKey, sessionToken, region, service: "polly" });
}

// Accept only the Hebrew reader's phonemes. Voice, length marks, markup and
// carrier text are generated here. One vowel nucleus per syllable.
const consonant = "(?:[st]ˤ|[bdfghjklmnpqrstvxzʔʃħʕɣ])";
const syllable = new RegExp("^[ˈˌ]?" + consonant + "*[aeiou]" + consonant + "*$", "u");
export function validSyrianIpa(value) {
  return value.split(".").every(part => syllable.test(part));
}

// Use the same Gulf vowel inventory as the audition. Short o and e were
// often swallowed. Preserve a light sh'va and lengthen the stressed nucleus.
export function halaIpa(value) {
  // Leave the short connecting words in Hodu and Psalm 23 unstressed.
  if (value === "ˈki" || value === "ˈlo") value = value.slice(1);
  const parts = value.split(".");
  return parts.map((part, index) => {
    const stressed = part.startsWith("ˈ");
    const open = /[aeiou]$/u.test(part);
    const full = stressed || part.startsWith("ˌ") || open;
    const sound = part.replace(/[aeiou]/u, vowel => {
      if (vowel === "o") return "ɔː";
      if (vowel === "a") {
        if (stressed) return /[ˤħ]|aj$/u.test(part) ? "ɑˤː" : "æː";
        return index === 0 && part === "la" && parts[1] === "do" ? "æ" : "a";
      }
      if (vowel === "e" && !stressed) {
        if (part === "he" && index === parts.length - 1) return "e";
        if (/^[pljbm]e$/u.test(part) && parts.length === 2) return "e";
        return open || part === "mer" || part === "ʔeħ" ? "eː" : "e";
      }
      return vowel + (full || part === "min" || part === "miz" ? "ː" : "");
    });
    return sound.replaceAll("h", "ɦ");
  }).join(".");
}

// The carrier gives Polly Arabic-script words under its inline IPA. No
// Hebrew text, reference, selected style options or user XML goes to AWS.
const letters = new Map(Object.entries({
  "ʔ": "أ", "ʕ": "ع", "ħ": "ح", "x": "خ", "ɣ": "غ", "ʃ": "ش",
  "sˤ": "ص", "tˤ": "ط", b: "ب", d: "د", f: "ف", g: "گ", h: "ه", j: "ي",
  k: "ك", l: "ل", m: "م", n: "ن", p: "پ", q: "ق", r: "ر", s: "س",
  t: "ت", v: "ڤ", z: "ز", a: "َ", i: "ِي", u: "ُو", e: "ِ", o: "ُو"
}));

function carrier(value) {
  return value.replace(/[st]ˤ|./gu, phone => letters.get(phone) || "");
}

const start = '<speak><prosody rate="' + HALA.rate + '">';
const end = "</prosody></speak>";

// Each SynthesizeSpeech call permits 6,000 total and 3,000 billed characters.
// A maqaf group is already a single lexeme and is never split here.
export function pollyDocuments(text, entries) {
  const words = new Map();
  for (const { grapheme, phoneme } of entries) {
    const key = grapheme.normalize("NFC");
    if (words.has(key) || !validSyrianIpa(phoneme)) return null;
    words.set(key, '<phoneme alphabet="ipa" ph="' + halaIpa(phoneme) + '">' +
      carrier(phoneme) + "</phoneme>");
  }
  const documents = [];
  let body = "", billed = 0;
  for (const token of text.normalize("NFC").split(/\s+/u)) {
    const [, word, mark] = /^([א-ת][א-ת\p{M}]*)(.*)$/u.exec(token) || [];
    if (!words.has(word)) return null;
    const punctuation = mark ? (/[.!?:׃…]/u.test(mark) ? "." : "،") : "";
    const tag = words.get(word) + punctuation;
    const count = tag.replace(/<[^>]*>/gu, "").length;
    if (start.length + body.length + 1 + tag.length + end.length > 6000 || billed + 1 + count > 3000) {
      documents.push(start + body + end);
      body = "";
      billed = 0;
    }
    billed += count + Number(Boolean(body));
    body += (body ? " " : "") + tag;
  }
  if (body) documents.push(start + body + end);
  return documents;
}

function audioFrames(bytes) {
  // Polly prefixes each MP3 with a syncsafe ID3v2 length. Strip the tags
  // between chunks so browser decoders see one uninterrupted frame stream.
  let offset = 0;
  if (bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51) {
    offset = 10 + bytes.slice(6, 10).reduce((n, b) => n * 128 + b, 0);
    if (bytes[3] === 4 && (bytes[5] & 16)) offset += 10;
  }
  if (bytes[offset] !== 255 || (bytes[offset + 1] & 224) !== 224) throw new Error("Invalid MP3");
  return bytes.subarray(offset);
}

export async function synthesizePolly(env, documents) {
  if (!pollyConfigured(env)) throw new Error("Invalid Polly configuration");
  const signer = await pollySigner(env);
  const parts = [];
  for (const Text of documents) {
    const request = await signer.sign("https://polly." + region + ".amazonaws.com/v1/speech", {
      method: "POST", redirect: "manual", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        Text, TextType: "ssml", VoiceId: HALA.voice, LanguageCode: HALA.locale,
        Engine: HALA.engine, OutputFormat: HALA.format, SampleRate: HALA.sampleRate
      })
    });
    const result = await (env.AWS_POLLY_FETCH || fetch)(request);
    if (!result.ok || !result.headers.get("content-type")?.startsWith("audio/mpeg")) {
      await result.body?.cancel();
      return new Response(null, { status: result.status === 429 ? 429 : 502 });
    }
    const bytes = new Uint8Array(await result.arrayBuffer());
    const frames = audioFrames(bytes);
    parts.push(parts.length ? frames : bytes);
  }
  return new Response(new Blob(parts, { type: "audio/mpeg" }));
}

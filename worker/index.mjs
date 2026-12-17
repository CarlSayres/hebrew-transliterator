import speech from "../site/speech.js";
import { MAREK, marekSsml } from "./marek.mjs";
import { HALA, pollyConfigured, pollyDocuments, synthesizePolly, validSyrianIpa } from "./polly.mjs";

const EVENT_SCHEMA_VERSION = 3;
const SUPPORTED_CLIENT_SCHEMA_VERSIONS = new Set([1, 2, 3]);

const ALLOWED_EVENTS = new Set([
  "transliteration_copied",
  "hebrew_copied",
  "speech_started",
  "audio_listened",
  "audio_downloaded",
  "audio_generated",
  "sefaria_search_succeeded",
  "sefaria_search_zero_results",
  "sefaria_search_failed",
  "sefaria_import_succeeded",
  "sefaria_import_failed",
  "feedback_sent",
  "style_selected"
]);

const AUDIO_LEXICON_ORIGIN = "https://hebrew-transliterator.carl-6b2.workers.dev";
const ALLOWED_ORIGINS = new Set([
  "https://hebrewtransliterator.com",
  "https://www.hebrewtransliterator.com",
  AUDIO_LEXICON_ORIGIN,
  "http://127.0.0.1:4173",
  "http://localhost:4173",
  "http://localhost:8787"
]);

const FEEDBACK_TYPES = new Set(["problem", "suggestion", "other"]);
const FEEDBACK_FIELDS = new Set(["context", "email", "message", "name", "type", "website"]);
// Single address syntax accepted by HTML email inputs.
const FEEDBACK_EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const FEEDBACK_SENDER = "Hebrew Transliterator <feedback@mail.hebrewtransliterator.com>";
const RESEND_EMAIL_ENDPOINT = "https://api.resend.com/emails";
const AUDIO_SOURCE_TYPES = new Set(["sefaria", "arbitrary"]);
const AUDIO_VOICE = "he-IL-HilaNeural";
const DUTCH_VOICE = "nl-NL-FennaNeural";
const AUDIO_RATE = "-50%"; // Azure's documented minimum. Playback and export speed are local.
const AUDIO_RULES_VERSION = "ipa-v7";
const AZURE_OUTPUT_FORMAT = "audio-24khz-48kbitrate-mono-mp3";
// The synchronous endpoint truncates at ten minutes with a successful HTTP
// response. At our fixed 48 kb/s, allow one second for MP3 frame rounding.
const AUDIO_CUTOFF_BYTES = (600 - 1) * 48000 / 8;
const MAX_AUDIO_TEXT_LENGTH = 8000;
// JSON escaping requires at most six bytes per UTF-16 code unit.
const MAX_FEEDBACK_BODY_BYTES = 26_000 * 6;
const MAX_AUDIO_BODY_LENGTH = 120000;

function response(status, headers = {}) {
  return new Response(null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function feedbackResponse(status) {
  return response(status, { "Content-Type": "application/json; charset=utf-8" });
}

function cleanFeedbackText(value, maxLength) {
  return String(value || "")
    .normalize("NFC")
    .replace(/\0/g, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, maxLength);
}

function validFeedbackContext(value) {
  if (value === null) {
    return true;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value).sort();
  return keys.length === 4 &&
    keys[0] === "query" &&
    keys[1] === "ref" &&
    keys[2] === "text" &&
    keys[3] === "versionTitle" &&
    typeof value.query === "string" && value.query.length <= 100 &&
    typeof value.ref === "string" && value.ref.length <= 300 &&
    typeof value.versionTitle === "string" && value.versionTitle.length <= 300 &&
    typeof value.text === "string" && value.text.length <= 20000;
}

function feedbackEmailText(payload, request) {
  const context = payload.context;
  const lines = [
    `Type: ${payload.type}`,
    `Submitted: ${new Date().toISOString()}`,
    `Country: ${cleanFeedbackText(request.cf?.country, 8) || "Unknown"}`
  ];
  if (payload.name) lines.push(`Name: ${payload.name}`);
  if (payload.email) lines.push(`Email: ${payload.email}`);
  lines.push("", "Message:", payload.message);
  if (context) {
    lines.push(
      "",
      "Sefaria context:",
      `Search: ${context.query || "None"}`,
      `Reference: ${context.ref || "None"}`,
      `Edition: ${context.versionTitle || "None"}`
    );
    if (context.text) {
      lines.push("", "Imported Hebrew text:", context.text);
    }
  }
  return lines.join("\n");
}

export async function handleFeedback(request, env) {
  if (request.method !== "POST") {
    return response(405, { Allow: "POST" });
  }

  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    console.warn(JSON.stringify({ category: "feedback_rejected", reason: "origin" }));
    return feedbackResponse(403);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > MAX_FEEDBACK_BODY_BYTES) {
    console.warn(JSON.stringify({ category: "feedback_rejected", reason: "size" }));
    return feedbackResponse(413);
  }

  let rawPayload;
  try {
    rawPayload = await request.text();
  } catch {
    return feedbackResponse(400);
  }
  if (new TextEncoder().encode(rawPayload).byteLength > MAX_FEEDBACK_BODY_BYTES) {
    return feedbackResponse(413);
  }

  let payload;
  try {
    payload = JSON.parse(rawPayload);
  } catch {
    return feedbackResponse(400);
  }

  const { name = "", email = "" } = payload ?? {};
  if (
    !payload || typeof payload !== "object" || Array.isArray(payload) ||
    Object.keys(payload).some(key => !FEEDBACK_FIELDS.has(key)) ||
    typeof name !== "string" || name.length > 120 || /[\p{Cc}\u2028\u2029]/u.test(name) ||
    typeof email !== "string" || email.length > 254 || (email.trim() && !FEEDBACK_EMAIL.test(email.trim())) ||
    !FEEDBACK_TYPES.has(payload.type) ||
    typeof payload.message !== "string" ||
    payload.message.trim().length < 1 ||
    payload.message.length > 4000 ||
    typeof payload.website !== "string" ||
    payload.website.length > 200 ||
    !validFeedbackContext(payload.context)
  ) {
    console.warn(JSON.stringify({ category: "feedback_rejected", reason: "schema" }));
    return feedbackResponse(400);
  }

  if (payload.website) {
    return feedbackResponse(204);
  }

  if (!env.FEEDBACK_RATE_LIMITER || !env.RESEND_API_KEY || !env.FEEDBACK_RECIPIENT) {
    const missing = [
      !env.FEEDBACK_RATE_LIMITER && "FEEDBACK_RATE_LIMITER",
      !env.RESEND_API_KEY && "RESEND_API_KEY",
      !env.FEEDBACK_RECIPIENT && "FEEDBACK_RECIPIENT",
    ].filter(Boolean);
    console.error(JSON.stringify({ category: "feedback_failed", reason: "configuration", missing }));
    return feedbackResponse(503);
  }

  const rateKey = request.headers.get("CF-Connecting-IP") || "unknown";
  const rateResult = await env.FEEDBACK_RATE_LIMITER.limit({ key: rateKey });
  if (!rateResult.success) {
    console.warn(JSON.stringify({ category: "feedback_rejected", reason: "rate" }));
    return feedbackResponse(429);
  }

  const cleanPayload = {
    type: payload.type,
    name: cleanFeedbackText(name, 120),
    email: email.trim(),
    message: cleanFeedbackText(payload.message, 4000),
    context: payload.context && {
      query: cleanFeedbackText(payload.context.query, 100),
      ref: cleanFeedbackText(payload.context.ref, 300),
      versionTitle: cleanFeedbackText(payload.context.versionTitle, 300),
      text: cleanFeedbackText(payload.context.text, 20000)
    }
  };

  try {
    const sendFetch = env.RESEND_FETCH || fetch;
    const emailResponse = await sendFetch(RESEND_EMAIL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID()
      },
      body: JSON.stringify({
        to: [env.FEEDBACK_RECIPIENT],
        from: FEEDBACK_SENDER,
        reply_to: cleanPayload.email || undefined,
        subject: `[Hebrew Transliterator] ${cleanPayload.type[0].toUpperCase()}${cleanPayload.type.slice(1)}`,
        text: feedbackEmailText(cleanPayload, request)
      })
    });
    if (!emailResponse.ok) {
      const resendError = new Error("Resend rejected the email request.");
      resendError.code = `resend_${emailResponse.status}`;
      throw resendError;
    }
  } catch (error) {
    console.error(JSON.stringify({
      category: "feedback_failed",
      reason: "email",
      code: cleanFeedbackText(error?.code, 80)
    }));
    return feedbackResponse(502);
  }

  return feedbackResponse(204);
}

function textDimension(value, maxLength = 128) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).slice(0, maxLength);
}

function numericDimension(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function writeUsagePoint(event, sourceType, request, env, clientSchemaVersion = EVENT_SCHEMA_VERSION) {
  const url = new URL(request.url);
  const cf = request.cf || {};
  const version = env.CF_VERSION_METADATA || {};
  const hasCoordinates = cf.latitude !== null && cf.latitude !== undefined &&
    cf.longitude !== null && cf.longitude !== undefined;

  env.USAGE?.writeDataPoint({
    indexes: [event],
    blobs: [
      `schema-${EVENT_SCHEMA_VERSION}`,
      `client-schema-${clientSchemaVersion}`,
      textDimension(version.id, 64),
      textDimension(version.tag, 64),
      textDimension(version.timestamp, 64),
      textDimension(url.hostname, 253),
      textDimension(cf.continent, 8),
      textDimension(cf.country, 8),
      textDimension(cf.region),
      textDimension(cf.regionCode, 16),
      textDimension(cf.city),
      textDimension(cf.postalCode, 32),
      textDimension(cf.metroCode, 32),
      textDimension(cf.timezone, 64),
      cf.isEUCountry === "1" ? "1" : "0",
      textDimension(cf.colo, 8),
      hasCoordinates ? "1" : "0",
      AUDIO_SOURCE_TYPES.has(sourceType) ? sourceType : ""
    ],
    doubles: [
      1,
      numericDimension(cf.latitude),
      numericDimension(cf.longitude)
    ]
  });
}

export async function handleEvent(request, env) {
  if (request.method !== "POST") {
    return response(405, { Allow: "POST" });
  }

  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "origin" }));
    return response(403);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 512) {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "size" }));
    return response(413);
  }

  let rawPayload;
  try {
    rawPayload = await request.text();
  } catch {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "json" }));
    return response(400);
  }

  if (rawPayload.length > 512) {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "size" }));
    return response(413);
  }

  let payload;
  try {
    payload = JSON.parse(rawPayload);
  } catch {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "json" }));
    return response(400);
  }

  const keys = Object.keys(payload || {}).sort();
  const isAudioAction = ["audio_listened", "audio_downloaded"].includes(payload?.event);
  const validKeys = isAudioAction
    ? keys.length === 3 && keys[0] === "event" && keys[1] === "schemaVersion" && keys[2] === "sourceType"
    : keys.length === 2 && keys[0] === "event" && keys[1] === "schemaVersion";
  if (
    !validKeys ||
    !SUPPORTED_CLIENT_SCHEMA_VERSIONS.has(payload.schemaVersion) ||
    !ALLOWED_EVENTS.has(payload.event) ||
    payload.event === "audio_generated" ||
    (isAudioAction && (payload.schemaVersion !== 3 || !AUDIO_SOURCE_TYPES.has(payload.sourceType)))
  ) {
    console.warn(JSON.stringify({ category: "usage_event_rejected", reason: "schema" }));
    return response(400);
  }

  writeUsagePoint(payload.event, payload.sourceType, request, env, payload.schemaVersion);

  return response(204);
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function validLexicon(entries, text, profile) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 1000) {
    return false;
  }
  const textWords = new Set(
    (text.match(/[\u05d0-\u05ea][\u0591-\u05bd\u05bf-\u05c2\u05c4\u05c5\u05c7\u05d0-\u05ea]*/gu) || [])
      .map((word) => word.normalize("NFC"))
  );
  return entries.every((entry) => {
    const keys = Object.keys(entry || {}).sort();
    return keys.length === 2 && keys[0] === "grapheme" && keys[1] === "phoneme" &&
      typeof entry.grapheme === "string" && entry.grapheme.length <= 100 &&
      typeof entry.phoneme === "string" && entry.phoneme.length <= 240 &&
      textWords.has(entry.grapheme.normalize("NFC")) &&
      (profile === "syrian" ? validSyrianIpa(entry.phoneme) :
        /^[a-z.ˈˌʔʃxʁŋ͡\u0361\-]+$/iu.test(entry.phoneme) &&
        (profile === "amsterdam" || !entry.phoneme.includes("ŋ")));
  });
}

function buildLexicon(entries, locale = "he-IL") {
  const lexemes = entries.map((entry) =>
    `  <lexeme><grapheme>${xmlEscape(entry.grapheme)}</grapheme><phoneme>${xmlEscape(entry.phoneme)}</phoneme></lexeme>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<lexicon version="1.0" xmlns="http://www.w3.org/2005/01/pronunciation-lexicon" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.w3.org/2005/01/pronunciation-lexicon http://www.w3.org/TR/2007/CR-pronunciation-lexicon-20071212/pls.xsd" alphabet="ipa" xml:lang="${locale}">\n${lexemes}\n</lexicon>`;
}

function isAmsterdamShema(grapheme, phoneme) {
  return phoneme === "ʃe.ˈmaŋ" && grapheme.replace(/\p{M}/gu, "") === "שמע";
}

function synthesisSettings(entries, profile) {
  if (profile === "ashkenazi") return MAREK;
  if (profile === "syrian") return HALA;
  // Hila has no /ŋ/. The approved Shema clip supplies it for the opening
  // verse. Elsewhere keep the whole passage in one voice with a native /ŋ/.
  const voice = profile === "amsterdam" && entries.some(({ grapheme, phoneme }) =>
    phoneme.includes("ŋ") && !isAmsterdamShema(grapheme, phoneme)) ? DUTCH_VOICE : AUDIO_VOICE;
  return { voice, rate: AUDIO_RATE, rules: AUDIO_RULES_VERSION };
}

const dutchPhones = { a: "aː", e: "eː", o: "oː", x: "χ", h: "ɦ", "ʁ": "ʀ", "t͡s": "ts" };
const dutchSpelling = { a: "aa", e: "ee", i: "ie", o: "oo", u: "oe", x: "ch", "ʁ": "r", "ʃ": "sj", "ŋ": "ng", "t͡s": "ts" };

function dutchSynthesis(text, entries) {
  // Spell the PLS keys in the voice's alphabet. A readable carrier also
  // approximates the intended word if the synthesizer misses a lexicon lookup.
  const carriers = new Map();
  const sounds = new Map();
  for (const { grapheme, phoneme } of entries) {
    let carrier = phoneme.replace(/[.ˈˌʔ-]/gu, "").replace(/t͡s|[aeiouxʁʃŋ]/gu, p => dutchSpelling[p]);
    while (sounds.has(carrier) && sounds.get(carrier) !== phoneme) carrier += "h";
    carriers.set(grapheme.normalize("NFC"), carrier);
    sounds.set(carrier, phoneme);
  }
  const lexicon = Array.from(sounds, ([grapheme, ipa]) => ({ grapheme, phoneme: ipa.replace(/t͡s|[aeoxhʁ]/gu, p => dutchPhones[p]) }));
  return { text: text.replace(/[א-ת][א-ת\p{M}]*/gu, w => carriers.get(w.normalize("NFC")) || w), lexicon };
}

function speechSentences(text, maximumLength = 500) {
  const pieces = text.match(/[^.!?;:׃]+[.!?;:׃]?/gu) || [text];
  const sentences = [];
  let current = "";
  for (const piece of pieces) {
    const words = piece.trim().split(/\s+/u).filter(Boolean);
    for (const word of words) {
      if (current && `${current} ${word}`.length > maximumLength) {
        sentences.push(current);
        current = "";
      }
      current = current ? `${current} ${word}` : word;
    }
    if (current && /[.!?;:׃]$/u.test(piece.trim())) {
      sentences.push(current);
      current = "";
    }
  }
  if (current) sentences.push(current);
  return sentences;
}

// Keep the vocal sh'va and final stress in one utterance. Mid-word prosody
// boundaries made Hila pause after le-va in the full Shema.
function levavekhaSsml(grapheme, phoneme) {
  const word = grapheme.normalize("NFC");
  if (!word.replace(/[\u0591-\u05af\u05bd\u05bf]/gu, "").endsWith("לְבָבְךָ")) return null;
  if (!/(?:^|\.)le\.[ˈˌ]?va\.ve\.ˈxa$/u.test(phoneme)) return null;
  return `<prosody rate="0.65"><phoneme alphabet="ipa" ph="${xmlEscape(phoneme)}">${xmlEscape(word)}</phoneme></prosody>`;
}

function wordSsml(grapheme, phoneme, profile) {
  if (profile === "amsterdam" && isAmsterdamShema(grapheme, phoneme)) {
    return `<audio src="${AUDIO_LEXICON_ORIGIN}/audio/amsterdam/shema-v1.wav"><phoneme alphabet="ipa" ph="ʃe.ˈman">${xmlEscape(grapheme)}</phoneme></audio>`;
  }
  if (profile === "rhodesli") {
    const spelling = grapheme.normalize("NFC").replace(/[\u0591-\u05af\u05bd\u05bf]/gu, "");
    let clip;
    if ((spelling === "אוֹדוּ" || spelling === "אֹדוּ") && phoneme === "o.ˈdu") clip = "odu";
    if (spelling === "אַבָּא" && phoneme === "a.ˈba") clip = "aba";
    if (clip) {
      const fallback = '<phoneme alphabet="ipa" ph="' + phoneme + '">' + xmlEscape(grapheme) + '</phoneme>';
      return '<audio src="' + AUDIO_LEXICON_ORIGIN + '/audio/rhodesli/' + clip + '-v1.wav">' + fallback + '</audio>';
    }
  }
  return levavekhaSsml(grapheme, phoneme);
}

function buildSsml(text, lexiconUrl, entries, profile, voice = AUDIO_VOICE, locale = "he-IL") {
  const timedWords = new Map();
  for (const { grapheme, phoneme } of entries) {
    const markup = wordSsml(grapheme, phoneme, profile);
    if (markup) timedWords.set(grapheme.normalize("NFC"), markup);
  }
  const sentences = speechSentences(text)
    .map((sentence) => {
      const escaped = xmlEscape(sentence);
      const spoken = timedWords.size ? escaped.replace(/[א-ת][א-ת\p{M}]*/gu, word => timedWords.get(word) || word) : escaped;
      return `      <s>${spoken}</s>`;
    })
    .join("\n");
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="${locale}">\n  <voice name="${voice}">\n    <lexicon uri="${xmlEscape(lexiconUrl)}"/>\n    <mstts:silence type="Sentenceboundary-exact" value="140ms"/>\n    <prosody rate="${AUDIO_RATE}">\n${sentences}\n    </prosody>\n  </voice>\n</speak>`;
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function audioCacheKey(text, tzere, entries, profile) {
  const { voice, rate, rules } = synthesisSettings(entries, profile);
  const identity = JSON.stringify({
    text,
    pronunciation: entries.map(({ grapheme, phoneme }) => [
      grapheme.normalize("NFC"), voice === MAREK.voice ? phoneme : wordSsml(grapheme, phoneme, profile) || phoneme
    ]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0),
    voice,
    rate,
    tzere,
    rules,
    format: profile === "syrian" ? HALA : AZURE_OUTPUT_FORMAT
  });
  return `audio/${await sha256Hex(identity)}.mp3`;
}

function audioDebugKeys(cacheKey) {
  const hash = cacheKey.slice("audio/".length, -".mp3".length);
  return {
    lexicon: `debug/lexicons/${hash}.xml`,
    ssml: `debug/ssml/${hash}.ssml`
  };
}

async function storeAudioDebugArtifacts(env, cacheKey, lexicon, ssml, payload, sourceRef, { voice, rate, rules }) {
  const keys = audioDebugKeys(cacheKey);
  const documents = Array.isArray(ssml) ? ssml : [ssml];
  const commonMetadata = {
    audioKey: cacheKey,
    sourceType: payload.sourceType,
    sefariaReference: sourceRef,
    rules,
    voice,
    rate,
    tzere: payload.tzere,
    createdAt: new Date().toISOString()
  };
  await Promise.all([
    env.AUDIO_BUCKET.put(keys.lexicon, lexicon, {
      httpMetadata: { contentType: "application/pls+xml; charset=utf-8" },
      customMetadata: { ...commonMetadata, artifact: "lexicon" }
    }),
    ...documents.map((doc, i) => env.AUDIO_BUCKET.put(i ? keys.ssml.replace(".ssml", "-" + (i + 1) + ".ssml") : keys.ssml, doc, {
      httpMetadata: { contentType: "application/ssml+xml; charset=utf-8" },
      customMetadata: { ...commonMetadata, artifact: "ssml" }
    }))
  ]);
}

function audioResponse(body, cacheStatus) {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": cacheStatus === "HIT" ? "private, max-age=3600" : "no-store",
      "X-Audio-Cache": cacheStatus
    }
  });
}

function cleanSefariaReference(value) {
  return String(value || "")
    .normalize("NFC")
    .replace(/[\0\r\n]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

function mergedSefariaReferences(existing, current) {
  const references = String(existing || "")
    .split(" | ")
    .map((value) => value.trim())
    .filter(Boolean);
  if (current && !references.includes(current)) references.push(current);
  while (references.join(" | ").length > 1000) references.shift();
  return references.join(" | ");
}

export async function handleAudioLexicon(request, env, id) {
  if (request.method !== "GET" || !/^[0-9a-f-]{36}$/i.test(id || "") || !env.AUDIO_BUCKET) {
    return response(404);
  }
  const object = await env.AUDIO_BUCKET.get(`lexicons/${id}.xml`);
  if (!object) return response(404);
  return new Response(object.body, {
    headers: { "Content-Type": "application/pls+xml; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function handleAudio(request, env) {
  if (request.method !== "POST") return response(405, { Allow: "POST" });
  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return response(403);
  if (!env.AUDIO_BUCKET) return response(503);

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > MAX_AUDIO_BODY_LENGTH) return response(413);
  let raw;
  try {
    raw = await request.text();
  } catch {
    return response(400);
  }
  if (raw.length > MAX_AUDIO_BODY_LENGTH) return response(413);
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return response(400);
  }
  const keys = Object.keys(payload || {}).sort();
  const isLegacyPayload = payload?.schemaVersion === 1 &&
    keys.length === 5 && keys[0] === "lexicon" && keys[1] === "schemaVersion" &&
    keys[2] === "sourceType" && keys[3] === "text" && keys[4] === "tzere";
  const isCurrentPayload = payload?.schemaVersion === 2 &&
    keys.length === 6 && keys[0] === "lexicon" && keys[1] === "schemaVersion" &&
    keys[2] === "sourceRef" && keys[3] === "sourceType" && keys[4] === "text" && keys[5] === "tzere";
  const isProfilePayload = payload?.schemaVersion === 3 && ["rhodesli", "amsterdam", "london", "syrian", "ashkenazi"].includes(payload.pronunciationProfile) &&
    keys.join(",") === "lexicon,pronunciationProfile,schemaVersion,sourceRef,sourceType,text,tzere";
  const text = speech.speakableHebrewOnly(payload?.text, Array.isArray(payload?.lexicon) ? payload.lexicon : [], { joinUnlistedMaqaf: false });
  const sourceRef = cleanSefariaReference(payload?.sourceRef);
  if (text.length > MAX_AUDIO_TEXT_LENGTH || (Array.isArray(payload?.lexicon) && payload.lexicon.length > 1000)) {
    return response(413);
  }
  if (
    (!isLegacyPayload && !isCurrentPayload && !isProfilePayload) || !["e", "ei", "ai"].includes(payload.tzere) ||
    !AUDIO_SOURCE_TYPES.has(payload.sourceType) || !text ||
    !/[\u05d0-\u05ea]/u.test(text) || !validLexicon(payload.lexicon, text, payload.pronunciationProfile) ||
    (!isLegacyPayload && ((payload.sourceType === "sefaria" && !sourceRef) || (payload.sourceType === "arbitrary" && sourceRef)))
  ) return response(400);

  if (payload.pronunciationProfile === "syrian") {
    if (payload.tzere !== "e") return response(400);
    if (!pollyConfigured(env)) return response(503);
  } else if (!env.AZURE_SPEECH_KEY || !/^[a-z0-9-]+$/i.test(env.AZURE_SPEECH_REGION || "")) {
    return response(503);
  }
  const cacheKey = await audioCacheKey(text, payload.tzere, payload.lexicon, payload.pronunciationProfile);
  const job = { cacheKey, text, payload, sourceRef };
  const rateKey = request.headers.get("CF-Connecting-IP") || "unknown";
  let result;
  if (payload.sourceType === "sefaria") {
    const cached = await env.AUDIO_BUCKET.get(cacheKey);
    if (payload.pronunciationProfile !== "syrian" && cached?.size >= AUDIO_CUTOFF_BYTES) return response(413);
    const existingRefs = cached?.customMetadata?.sefariaReferences;
    if (cached && (!sourceRef || existingRefs?.split(" | ").includes(sourceRef))) {
      return audioResponse(cached.body, "HIT");
    }
    if (!env.AUDIO_COORDINATOR) return response(503);
    const coordinator = env.AUDIO_COORDINATOR.getByName(cacheKey);
    result = await coordinator.fetch("https://audio.internal/", {
      method: "POST",
      body: JSON.stringify({ ...job, rateKey })
    });
  } else {
    result = await generateAudio(job, env, rateKey);
  }
  if (result.ok && result.headers.get("X-Audio-Cache") === "MISS") {
    writeUsagePoint("audio_generated", payload.sourceType, request, env);
  }
  return result;
}

// Each instance serves one content hash. Serialize both generation and reference updates.
export class AudioQueue {
  constructor(env) {
    this.env = env;
    this.tail = Promise.resolve();
  }

  async fetch(request) {
    const job = await request.json();
    const result = this.tail.then(() => generateAudio(job, this.env, job.rateKey));
    this.tail = result.then(() => {}, () => {});
    return result;
  }
}

async function generateAudio({ cacheKey, text, payload, sourceRef }, env, rateKey) {
  const profile = payload.pronunciationProfile;
  const polly = profile === "syrian";
  if (payload.sourceType === "sefaria") {
    const cached = await env.AUDIO_BUCKET.get(cacheKey);
    if (cached) {
      if (!polly && cached.size >= AUDIO_CUTOFF_BYTES) return response(413);
      const references = mergedSefariaReferences(cached.customMetadata?.sefariaReferences, sourceRef);
      if (sourceRef && references !== cached.customMetadata?.sefariaReferences) {
        const audio = await new Response(cached.body).arrayBuffer();
        await env.AUDIO_BUCKET.put(cacheKey, audio, {
          httpMetadata: { contentType: "audio/mpeg" },
          customMetadata: { ...(cached.customMetadata || {}), sefariaReferences: references }
        });
        return audioResponse(audio, "HIT");
      }
      return audioResponse(cached.body, "HIT");
    }
  }

  if (!env.SPEECH_RATE_LIMITER) return response(503);
  const rateResult = await env.SPEECH_RATE_LIMITER.limit({ key: rateKey });
  if (!rateResult.success) return response(429);

  const settings = synthesisSettings(payload.lexicon, profile);
  const { voice, rate, rules } = settings;
  try {
    let result;
    if (polly || profile === "ashkenazi") {
      const documents = polly ? pollyDocuments(text, payload.lexicon) : [marekSsml(text, payload.lexicon)];
      if (!documents?.[0]) return response(400);
      // Bound inline expansion as well as the input, since a repeated word
      // references one lexicon entry but repeats the entire phoneme tag.
      if (documents.length > 20 || documents[0].length > MAX_AUDIO_BODY_LENGTH) return response(413);
      try {
        await storeAudioDebugArtifacts(env, cacheKey, buildLexicon(payload.lexicon, settings.locale),
          documents, payload, sourceRef, settings);
      } catch {
        console.error(JSON.stringify({ category: "audio_debug_artifact_failed", reason: "write" }));
      }
      result = polly ? await synthesizePolly(env, documents) : await requestAzure(env, documents[0]);
    } else {
      result = await synthesizeAzure({ cacheKey, text, payload, sourceRef, settings }, env);
    }
    if (!result.ok) {
      console.error(JSON.stringify({ category: "audio_failed", status: result.status }));
      return response(polly && result.status === 429 ? 429 : 502);
    }
    const audio = await result.arrayBuffer();
    if (!audio.byteLength) return response(502);
    if (!polly && audio.byteLength >= AUDIO_CUTOFF_BYTES) return response(413);
    if (payload.sourceType === "sefaria") {
      try {
        await env.AUDIO_BUCKET.put(cacheKey, audio, {
          httpMetadata: { contentType: "audio/mpeg" },
          customMetadata: {
            rules,
            voice,
            rate,
            tzere: payload.tzere,
            sefariaReferences: sourceRef
          }
        });
      } catch {
        console.error(JSON.stringify({ category: "audio_cache_failed", reason: "write" }));
      }
    }
    return audioResponse(audio, "MISS");
  } catch (error) {
    console.error(JSON.stringify({ category: "audio_failed", reason: textDimension(error?.name, 40) }));
    return response(502);
  }
}

async function synthesizeAzure({ cacheKey, text, payload, sourceRef, settings }, env) {
  const { voice } = settings;
  const lexiconId = crypto.randomUUID();
  const lexiconKey = `lexicons/${lexiconId}.xml`;
  // Azure needs a server-to-server URL that does not require a browser challenge.
  const lexiconUrl = `${AUDIO_LEXICON_ORIGIN}/api/audio/lexicon/${lexiconId}.xml`;
  const profile = payload.pronunciationProfile;
  const dutch = voice === DUTCH_VOICE;
  const locale = dutch ? "nl-NL" : "he-IL";
  const synthesis = dutch ? dutchSynthesis(text, payload.lexicon) : { text, lexicon: payload.lexicon };
  // An embedded audio word still needs a valid fallback in the Hebrew PLS.
  const entries = !dutch && profile === "amsterdam" ? synthesis.lexicon.map(entry =>
    isAmsterdamShema(entry.grapheme, entry.phoneme) ? { ...entry, phoneme: "ʃe.ˈman" } : entry) : synthesis.lexicon;
  const lexicon = buildLexicon(entries, locale);
  const ssml = buildSsml(synthesis.text, lexiconUrl, dutch ? [] : payload.lexicon, profile, voice, locale);
  await env.AUDIO_BUCKET.put(lexiconKey, lexicon, {
    httpMetadata: { contentType: "application/pls+xml; charset=utf-8" }
  });
  try {
    await storeAudioDebugArtifacts(env, cacheKey, lexicon, ssml, payload, sourceRef, settings);
  } catch {
    console.error(JSON.stringify({ category: "audio_debug_artifact_failed", reason: "write" }));
  }

  try {
    const azureResponse = await requestAzure(env, ssml);
    // Azure may still need the temporary lexicon while streaming audio.
    if (!azureResponse.ok) return azureResponse;
    return new Response(await azureResponse.arrayBuffer());
  } finally {
    try {
      await env.AUDIO_BUCKET.delete(lexiconKey);
    } catch {
      console.error(JSON.stringify({ category: "audio_lexicon_cleanup_failed" }));
    }
  }
}

function requestAzure(env, ssml) {
  const azureFetch = env.AZURE_SPEECH_FETCH || fetch;
  return azureFetch(
    `https://${env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      redirect: "manual",
      headers: {
        "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": AZURE_OUTPUT_FORMAT,
        "User-Agent": "HebrewTransliterator"
      },
      body: ssml
    }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/event") {
      return handleEvent(request, env);
    }
    if (url.pathname === "/api/feedback") {
      return handleFeedback(request, env);
    }
    if (url.pathname === "/api/audio") {
      return handleAudio(request, env);
    }
    const lexiconMatch = url.pathname.match(/^\/api\/audio\/lexicon\/([0-9a-f-]{36})\.xml$/i);
    if (lexiconMatch) {
      return handleAudioLexicon(request, env, lexiconMatch[1]);
    }
    if (url.pathname.startsWith("/api/")) {
      return response(404);
    }
    return env.ASSETS.fetch(request);
  }
};

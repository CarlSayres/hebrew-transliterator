import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { AudioQueue, handleAudio, handleAudioLexicon } from "../worker/index.mjs";
import speech from "../site/speech.js";
import genesisAudit from "../scripts/genesis-audit.js";

class MemoryBucket {
  constructor() {
    this.objects = new Map();
  }
  async get(key) {
    return this.objects.get(key) || null;
  }
  async put(key, body, options = {}) {
    this.objects.set(key, {
      body,
      size: typeof body === "string" ? Buffer.byteLength(body) : body.byteLength,
      customMetadata: options.customMetadata || {},
      httpMetadata: options.httpMetadata || {}
    });
  }
  async delete(key) {
    this.objects.delete(key);
  }
}

test("a successful MP3 response at the ten-minute cutoff is never served or cached", async () => {
  const state = makeEnv();
  const cutoff = new Uint8Array(10 * 60 * 48000 / 8);
  state.env.AZURE_SPEECH_FETCH = async () => new Response(cutoff);
  const result = await handleAudio(audioRequest(), state.env);
  assert.equal(result.status, 413);
  assert.equal([...state.bucket.objects.keys()].some(key => key.startsWith("audio/")), false);
  assert.equal(state.points.length, 0);

  // An old, truncated recording can exist before this safeguard is deployed.
  state.env.AZURE_SPEECH_FETCH = async () => new Response(new Uint8Array([1]));
  assert.equal((await handleAudio(audioRequest(), state.env)).status, 200);
  const [key, object] = [...state.bucket.objects].find(([key]) => key.startsWith("audio/"));
  await state.bucket.put(key, cutoff, { customMetadata: object.customMetadata });
  assert.equal((await handleAudio(audioRequest(), state.env)).status, 413);
  assert.equal((await handleAudio(audioRequest("sefaria", "בָּרוּךְ", "Other reference"), state.env)).status, 413);
});

function audioRequest(
  sourceType = "sefaria",
  text = "בָּרוּךְ",
  sourceRef = "Siddur Ashkenaz, Weekday, Shacharit",
  lexicon = [{ grapheme: "בָּרוּךְ", phoneme: "ba.ˈʁux" }],
  tzere = "ei",
  pronunciationProfile
) {
  const request = new Request("https://hebrewtransliterator.com/api/audio", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://hebrewtransliterator.com" },
    body: JSON.stringify({
      schemaVersion: pronunciationProfile ? 3 : 2,
      pronunciationProfile,
      sourceType,
      sourceRef: sourceType === "sefaria" ? sourceRef : "",
      text,
      tzere,
      lexicon
    })
  });
  Object.defineProperty(request, "cf", { value: { country: "US" } });
  return request;
}

function makeEnv() {
  const bucket = new MemoryBucket();
  const points = [];
  const azureBodies = [];
  let azureCalls = 0;
  const queues = new Map();
  const state = {
    bucket,
    points,
    azureBodies,
    get azureCalls() { return azureCalls; },
    env: {
      AUDIO_BUCKET: bucket,
      AUDIO_COORDINATOR: {
        getByName(name) {
          if (!queues.has(name)) queues.set(name, new AudioQueue(state.env));
          return { fetch: (url, init) => queues.get(name).fetch(new Request(url, init)) };
        }
      },
      AZURE_SPEECH_KEY: "test-key",
      AZURE_SPEECH_REGION: "eastus",
      SPEECH_RATE_LIMITER: { async limit() { return { success: true }; } },
      USAGE: { writeDataPoint(point) { points.push(point); } },
      async AZURE_SPEECH_FETCH(_url, options) {
        azureCalls += 1;
        azureBodies.push(options.body);
        return new Response(new Uint8Array([73, 68, 51]), {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" }
        });
      }
    }
  };
  return state;
}

const syrianRole = "arn:aws:iam::123456789012:role/HebrewTransliteratorPolly";
const syrianWord = "לְעוֹלָם";
const syrianEntry = { grapheme: syrianWord, phoneme: "lo.ʕo.ˈlam" };
const syrianRequest = (type = "sefaria", count = 1) =>
  audioRequest(type, Array(count).fill(syrianWord).join(" "), "Psalms 118:1", [syrianEntry], "e", "syrian");

function makePollyEnv() {
  const state = makeEnv();
  state.sts = [];
  state.calls = [];
  Object.assign(state.env, {
    AWS_POLLY_ACCESS_KEY_ID: "EXAMPLEUSER",
    AWS_POLLY_SECRET_ACCESS_KEY: "fake-user-key",
    AWS_POLLY_ROLE_ARN: syrianRole,
    async AWS_POLLY_FETCH(request) {
      const headers = request.headers;
      const url = new URL(request.url);
      const data = { url: url.href, auth: headers.get("authorization"), token: headers.get("x-amz-security-token") };
      if (url.hostname === "sts.us-east-1.amazonaws.com") {
        state.sts.push({ ...data, params: Object.fromEntries(new URLSearchParams(await request.text())) });
        if (state.deny) return new Response(null, { status: 403 });
        return new Response("<AssumeRoleResponse><AssumeRoleResult><Credentials>" +
          "<AccessKeyId>EXAMPLESESSION</AccessKeyId><SecretAccessKey>fake-session-key</SecretAccessKey>" +
          "<SessionToken>example-token+/=</SessionToken></Credentials></AssumeRoleResult></AssumeRoleResponse>");
      }
      state.calls.push({ ...data, speech: await request.json() });
      if (state.failAt === state.calls.length) return new Response(null, { status: 503 });
      return new Response(new Uint8Array([73, 68, 51, 4, 0, 0, 0, 0, 0, 1, 98, 255, 243, 100, 196]),
        { headers: { "Content-Type": "audio/mpeg" } });
    }
  });
  return state;
}

test("Hala uses the dedicated IAM user's policy directly when no role is configured", async () => {
  const state = makePollyEnv();
  // The mock R2 coordinator also reads state.env on cache misses.
  const env = Object.assign(state.env, { AWS_ACCESS_KEY_ID: "wrong-user", AWS_SECRET_ACCESS_KEY: "unused" });
  delete env.AWS_POLLY_ROLE_ARN;
  for (const field of ["AWS_POLLY_ACCESS_KEY_ID", "AWS_POLLY_SECRET_ACCESS_KEY"]) {
    assert.equal((await handleAudio(syrianRequest(), { ...env, [field]: undefined })).status, 503);
  }
  const response = await handleAudio(syrianRequest(), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("X-Audio-Cache"), "MISS");
  assert.equal((await handleAudio(syrianRequest(), env)).headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.sts.length, 0);
  assert.equal(state.azureCalls, 0);
  assert.equal(state.calls.length, 1);
  const [call] = state.calls;
  assert.equal(call.url, "https://polly.us-east-1.amazonaws.com/v1/speech");
  assert.match(call.auth, /Credential=EXAMPLEUSER\/\d+\/us-east-1\/polly\/aws4_request/u);
  assert.equal(call.token, null);
  assert.equal(call.speech.VoiceId, "Hala");
  assert.doesNotMatch(JSON.stringify([...state.bucket.objects]), /EXAMPLEUSER|fake-user-key|wrong-user/u);
});

test("an invalid or denied Polly role never falls back to direct keys or Azure", async () => {
  const state = makePollyEnv();
  const env = { ...state.env, AWS_ACCESS_KEY_ID: "wrong-user", AWS_SECRET_ACCESS_KEY: "unused" };
  for (const field of ["AWS_POLLY_ACCESS_KEY_ID", "AWS_POLLY_SECRET_ACCESS_KEY", "AWS_POLLY_ROLE_ARN"]) {
    assert.equal((await handleAudio(syrianRequest(), { ...env, [field]: "" })).status, 503);
  }
  assert.equal((await handleAudio(syrianRequest(), { ...env, AWS_POLLY_ROLE_ARN: "invalid" })).status, 503);
  assert.equal(state.sts.length, 0);
  state.deny = true;
  assert.equal((await handleAudio(syrianRequest(), env)).status, 502);
  assert.equal(state.sts.length, 1);
  assert.equal(state.calls.length, 0);
  assert.equal(state.azureCalls, 0);
  assert.ok(![...state.bucket.objects.keys()].some(k => k.startsWith("audio/")));
});

test("Hala uses one temporary role session, private inline IPA and the existing R2 coordinator", async () => {
  const state = makePollyEnv();
  delete state.env.AZURE_SPEECH_KEY;
  const responses = await Promise.all([handleAudio(syrianRequest(), state.env), handleAudio(syrianRequest(), state.env)]);
  assert.deepEqual(responses.map(r => r.headers.get("X-Audio-Cache")).sort(), ["HIT", "MISS"]);
  assert.equal(state.sts.length, 1);
  const [role] = state.sts;
  assert.equal(role.url, "https://sts.us-east-1.amazonaws.com/");
  assert.match(role.auth, /Credential=EXAMPLEUSER\/\d+\/us-east-1\/sts\/aws4_request/u);
  assert.deepEqual(role.params, { Action: "AssumeRole", Version: "2011-06-15", DurationSeconds: "900",
    RoleArn: syrianRole, RoleSessionName: "HebrewTransliteratorPolly" });
  assert.equal(state.calls.length, 1);
  const [call] = state.calls;
  assert.equal(call.url, "https://polly.us-east-1.amazonaws.com/v1/speech");
  assert.match(call.auth, /Credential=EXAMPLESESSION\/\d+\/us-east-1\/polly\/aws4_request/u);
  assert.equal(call.token, "example-token+/=");
  const { Text, ...config } = call.speech;
  assert.deepEqual(config, { VoiceId: "Hala", LanguageCode: "ar-AE", Engine: "neural",
    TextType: "ssml", OutputFormat: "mp3", SampleRate: "24000" });
  assert.match(Text, /rate="65%".*ph="lɔː\.ʕɔː\.ˈlæːm"/u);
  assert.doesNotMatch(Text, /[א-ת]|Psalms|https?:/u);
  assert.equal(state.azureCalls, 0);
  assert.equal(state.points.length, 1);
  const objects = [...state.bucket.objects];
  const stored = objects.find(([key]) => key.startsWith("audio/"))[1];
  assert.equal(stored.customMetadata.voice, "Hala");
  assert.equal(stored.customMetadata.sefariaReferences, "Psalms 118:1");
  assert.equal(objects.find(([key]) => key.startsWith("debug/ssml/"))[1].body, Text);
  assert.equal(objects.some(([key]) => key.startsWith("lexicons/")), false);
  assert.doesNotMatch(JSON.stringify(objects), /example-token|EXAMPLESESSION|fake-user-key|fake-session-key/);
});

test("Polly joins MP3 chunks without extra ID3 tags and discards failed recordings", async () => {
  const state = makePollyEnv();
  const result = await handleAudio(syrianRequest("arbitrary", 240), state.env);
  assert.equal(result.status, 200);
  assert.equal(state.sts.length, 1);
  assert.ok(state.calls.length >= 2);
  assert.equal((await result.arrayBuffer()).byteLength, 11 + 4 * state.calls.length);
  assert.ok(![...state.bucket.objects.keys()].some(k => k.startsWith("audio/")));
  state.failAt = state.calls.length + 2;
  assert.equal((await handleAudio(syrianRequest("sefaria", 240), state.env)).status, 502);
  assert.ok(![...state.bucket.objects.keys()].some(k => k.startsWith("audio/")));
  assert.equal(state.points.length, 1);
});

test("reject incomplete, injected and cross-profile pronunciations before requesting an AWS session", async () => {
  const state = makePollyEnv();
  for (const [text, entries, profile, tzere] of [
    [syrianWord, [syrianEntry], "syrian", "ei"],
    [syrianWord, [syrianEntry], "amsterdam", "e"],
    [syrianWord, [{ ...syrianEntry, phoneme: 'lo"><audio src="x"/>' }], "syrian", "e"],
    [syrianWord, [syrianEntry, syrianEntry], "syrian", "e"],
    [syrianWord + " הוֹדוּ", [syrianEntry], "syrian", "e"]
  ]) {
    assert.equal((await handleAudio(audioRequest("arbitrary", text, "", entries, tzere, profile), state.env)).status, 400);
  }
  assert.equal(state.sts.length, 0);
  assert.equal(state.azureCalls, 0);
});

test("uses fixed Hila settings, stores Sefaria audio, and reuses the cache", async () => {
  const state = makeEnv();
  const first = await handleAudio(audioRequest(), state.env);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("X-Audio-Cache"), "MISS");
  assert.match(state.azureBodies[0], /voice name="he-IL-HilaNeural"/);
  assert.match(state.azureBodies[0], /prosody rate="-50%"/);
  const lexiconUrl = state.azureBodies[0].match(/<lexicon uri="([^"]+)"\/>/u)?.[1];
  assert.match(
    lexiconUrl,
    /^https:\/\/hebrew-transliterator\.carl-6b2\.workers\.dev\/api\/audio\/lexicon\/[a-f0-9-]{36}\.xml$/u
  );
  assert.equal(state.points[0].indexes[0], "audio_generated");
  assert.equal(state.points[0].blobs[17], "sefaria");
  assert.equal([...state.bucket.objects.keys()].some((key) => key.startsWith("lexicons/")), false);
  const debugLexicon = [...state.bucket.objects.entries()].find(([key]) => key.startsWith("debug/lexicons/"));
  const debugSsml = [...state.bucket.objects.entries()].find(([key]) => key.startsWith("debug/ssml/"));
  assert.ok(debugLexicon);
  assert.ok(debugSsml);
  assert.match(debugLexicon[1].body, /<grapheme>בָּרוּךְ<\/grapheme>/);
  assert.equal(debugLexicon[1].httpMetadata.contentType, "application/pls+xml; charset=utf-8");
  assert.equal(debugSsml[1].body, state.azureBodies[0]);
  assert.equal(debugSsml[1].customMetadata.sefariaReference, "Siddur Ashkenaz, Weekday, Shacharit");
  assert.equal(debugSsml[1].httpMetadata.contentType, "application/ssml+xml; charset=utf-8");
  const audioObject = [...state.bucket.objects.entries()].find(([key]) => key.startsWith("audio/"))[1];
  assert.equal(audioObject.customMetadata.sefariaReferences, "Siddur Ashkenaz, Weekday, Shacharit");

  const second = await handleAudio(audioRequest(), state.env);
  assert.equal(second.status, 200);
  assert.equal(second.headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.azureCalls, 1);
  assert.equal(state.points.length, 1);
});

test("Marek reproduces the candle blessing and bypasses Hila's recordings of the same input", async () => {
  const state = makeEnv();
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const style = HebrewRulesets.artscroll;
  const ref = "Siddur Ashkenaz, Shabbat, Candle Lighting";
  const passage = "בָּרוּךְ אַתָּה יְהֹוָה אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבָּת.";
  const reader = new Transliterator(speech.speechRuleset(style, "ei")).forPassage(passage, ref);
  const { text, lexicon } = speech.prepareSpeech(passage, reader);
  const request = profile => audioRequest("sefaria", text, ref, lexicon, "ei", profile);
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.match(state.azureBodies[0], /he-IL-HilaNeural/);
  assert.equal((await handleAudio(request(style.audioProfile), state.env)).headers.get("X-Audio-Cache"), "MISS");
  const xml = state.azureBodies[1];
  assert.match(xml, /xml:lang="pl-PL"><voice name="pl-PL-MarekNeural"><prosody rate="0.60">/);
  assert.doesNotMatch(xml, /<lexicon|[א-ת]/u);
  assert.deepEqual([...xml.matchAll(/ph="([^"]+)"/gu)].map(m => m[1]), [
    "ˈbɔ.ruh", "ˈa.tɔ", "a.dɔu.ˈnɔj", "ɛ.lɔu.ˈhɛj.nu", "ˈmɛ.lɛh", "hɔ.ˈɔu.lɔm",
    "ˈa.ʂɛr", "ki.dɛ.ˈʂɔ.nu", "bɛ.mit͡s.ˈvɔu.sɔv", "vɛ.t͡si.ˈvɔ.nu", "lɛ.ˈhad.lik", "ˈnɛjr", "ˈʂɛl", "ˈʂa.bɔs"
  ]);
  assert.ok(xml.includes('>hooulom</phoneme><break time="450ms"/> '));
  assert.ok(xml.endsWith(">shabos</phoneme>.</prosody></voice></speak>"));
  assert.equal((await handleAudio(request(style.audioProfile), state.env)).headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.azureCalls, 2);
  const saved = [...state.bucket.objects.values()].filter(o => o.customMetadata.voice === "pl-PL-MarekNeural");
  assert.equal(saved.length, 3);
  assert.ok(saved.every(o => o.customMetadata.rate === "0.60" && o.customMetadata.rules === "ashkenazi-ipa-v1"));
  assert.equal(saved.find(o => o.customMetadata.artifact === "ssml").body, xml);
});

test("Marek keeps a maqaf unit together, skips partial selections and honors verse pauses", async () => {
  const state = makeEnv();
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const style = HebrewRulesets.litvish;
  const passage = "בְּ עַל־כֵּן׃ שָׁלוֹם!";
  const reader = new Transliterator(speech.speechRuleset(style, "ei")).forPassage(passage, "Psalms 23");
  const { text, lexicon } = speech.prepareSpeech(passage, reader);
  assert.equal(lexicon.length, 2);
  const request = audioRequest("arbitrary", text, "", lexicon, "ei", style.audioProfile);
  assert.equal((await handleAudio(request, state.env)).status, 200);
  const xml = state.azureBodies[0];
  assert.match(xml, /pl-PL-MarekNeural/);
  assert.equal(xml.match(/<phoneme /gu).length, 2);
  assert.equal(xml.match(/<break time="850ms"/gu).length, 1);
  assert.ok(![...state.bucket.objects.keys()].some(k => /^(audio|lexicons)\//u.test(k)));
});

test("Marek rejects missing, duplicate or invalid word pronunciations before Azure", async () => {
  const state = makeEnv();
  const entry = { grapheme: "שָׁלוֹם", phoneme: "ˈʃo.loum" };
  for (const [text, lexicon] of [
    ["שָׁלוֹם אָמֵן", [entry]], [entry.grapheme, [entry, entry]],
    ...['a"><audio src="x"/>', "ˈʃo.ˈʔ", "ŋa", "lo.ʕo.ˈlam"].map(phoneme => [entry.grapheme, [{ ...entry, phoneme }]])
  ]) {
    assert.equal((await handleAudio(audioRequest("arbitrary", text, "", lexicon, "ei", "ashkenazi"), state.env)).status, 400);
  }
  assert.equal(state.azureCalls, 0);
  assert.equal(state.bucket.objects.size, 0);
});

test("the Polish tzerei reaches Marek and each distinct regional pronunciation has its own recording", async () => {
  const state = makeEnv();
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  for (const id of ["standardAshkenazi", "polish", "ukrainian", "oldWestern"]) {
    const style = HebrewRulesets[id];
    const ref = "Esther 3:6";
    const passage = "מַלְכוּת אֲחַשְׁוֵרוֹשׁ";
    const reader = new Transliterator(speech.speechRuleset(style, "e")).forPassage(passage, ref);
    const { text, lexicon } = speech.prepareAzureHebrew(passage, reader);
    const request = () => audioRequest("sefaria", text, ref, lexicon, style.vowels.tzere, style.audioProfile);
    const first = await handleAudio(request(), state.env);
    assert.equal(first.status, 200, id);
    assert.match(state.azureBodies.at(-1), /pl-PL-MarekNeural/, id);
    assert.equal(first.headers.get("X-Audio-Cache"), "MISS", id);
    assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "HIT", id);
  }
  assert.equal(state.azureCalls, 4);
});

test("only Rhodesli inserts the edited vowel-onset clips into a generated passage", async () => {
  const state = makeEnv();
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.rhodesli, "e"));
  const source = "הֹד֣וּ לַיהֹוָה חַסְדּוֹ. בָּרוּךְ הַ֭בָּא בְּשֵׁם יְהוָה׃";
  const {text, lexicon} = speech.prepareAzureHebrew(source, voice);
  const request = profile => audioRequest("sefaria", text, "Hallel", lexicon, "e", profile);
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.doesNotMatch(state.azureBodies[0], /<audio /u);
  assert.equal((await handleAudio(request("rhodesli"), state.env)).headers.get("X-Audio-Cache"), "MISS");
  const ssml = state.azureBodies[1];
  const clips = [...ssml.matchAll(/<audio src="https:\/\/hebrew-transliterator\.carl-6b2\.workers\.dev(\/audio\/rhodesli\/[a-z]+-v1\.wav)"><phoneme alphabet="ipa" ph="([^"]+)">[^<]+<\/phoneme><\/audio>/gu)];
  assert.deepEqual(clips.map(m => [m[1], m[2]]), [
    ["/audio/rhodesli/odu-v1.wav", "o.ˈdu"], ["/audio/rhodesli/aba-v1.wav", "a.ˈba"]
  ]);
  for (const [, path] of clips) {
    const wav = readFileSync(new URL("../site" + path, import.meta.url));
    assert.equal(wav.toString("ascii", 8, 12), "WAVE");
    assert.equal(wav.readUInt32LE(24), 24000);
    assert.ok(wav.length > 12000);
  }
  assert.equal((await handleAudio(request("rhodesli"), state.env)).headers.get("X-Audio-Cache"), "HIT");
  assert.equal((await handleAudio(request("unknown"), state.env)).status, 400);
});

test("Turkish & Rhodesli sends silent heh to Hila and skips older cached Sefaria recordings", async () => {
  const state = makeEnv();
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const voice = new Transliterator(speech.speechRuleset(HebrewRulesets.rhodesli, "e"));
  const source = "וְהוּא עָשָׂהוּ אֱלֹהֵינוּ פֻּרְקָנֵהּ אֱלוֹהַּ";
  const { text, lexicon } = speech.prepareAzureHebrew(source, voice);
  const request = () => audioRequest("sefaria", text, "Siddur", lexicon, "e", "rhodesli");
  const old = source.normalize("NFC").split(" ").map((grapheme, i) => ({
    grapheme, phoneme: ["ve.ˈhu", "ʔa.ˈsa.hu", "e.lo.ˈhej.nu", "puʁ.ka.ˈneh", "e.ˈlo.ah"][i]
  }));
  const previous = audioRequest("sefaria", source.normalize("NFC"), "Siddur", old, "e", "rhodesli");
  assert.equal((await handleAudio(previous, state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "HIT");
  const xml = [...state.bucket.objects].filter(([key]) => key.startsWith("debug/lexicons/")).at(-1)[1].body;
  assert.deepEqual([...xml.matchAll(/<phoneme>([^<]+)<\/phoneme>/gu)].map(m => m[1]),
    ["ve.ˈu", "ʔa.ˈsa.u", "e.lo.ˈe.nu", "puʁ.ka.ˈne", "e.ˈlo.a"]);
  assert.match(state.azureBodies[1], /he-IL-HilaNeural/u);
  assert.ok(state.azureBodies[1].includes(text));
});

test("London uses Hila for its own Aleinu and Kaddish readings and reuses the recording", async () => {
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const reader = new Transliterator(speech.speechRuleset(HebrewRulesets.london, "e"));
  const { text, lexicon } = speech.prepareSpeech("עָלֵינוּ שָׂמָנוּ פֻּרְקָנֵהּ", reader);
  const request = () => audioRequest("sefaria", text, "Siddur", lexicon, "e", "london");
  const state = makeEnv();
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.azureCalls, 1);
  assert.match(state.azureBodies[0], /he-IL-HilaNeural/);
  const pls = [...state.bucket.objects].find(([key]) => key.startsWith("debug/lexicons/"))[1].body;
  for (const sound of ["ʔa.ˈle.nu", "sa.ˈma.nu", "puʁ.ka.ˈneh"]) {
    assert.ok(pls.includes(`<phoneme>${sound}</phoneme>`));
  }
});

test("Amsterdam uses the reviewed Shema clip and selects a nasal-capable voice for other ayins", async () => {
  const { HebrewRulesets, HebrewTransliterator: { Transliterator } } = genesisAudit.loadTransliterator();
  const reader = new Transliterator(speech.speechRuleset(HebrewRulesets.amsterdam, "e"));
  for (const [source, dutch, clip] of [
    ["מַלְכוּתֵהּ פֻּרְקָנֵהּ מְשִׁיחֵהּ", false, false],
    ["שְׁמַע יִשְׂרָאֵל", false, true],
    ["עַל־כֵּן שְׁמַע עַל־כֵּן.", true, false]
  ]) {
    const state = makeEnv();
    const { text, lexicon } = speech.prepareAzureHebrew(source, reader);
    const request = profile => audioRequest("sefaria", text, "Amsterdam", lexicon, "e", profile);
    if (dutch || clip) assert.equal((await handleAudio(request(), state.env)).status, 400);
    assert.equal((await handleAudio(request("amsterdam"), state.env)).headers.get("X-Audio-Cache"), "MISS");
    const xml = state.azureBodies[0];
    const pls = [...state.bucket.objects].find(([key]) => key.startsWith("debug/lexicons/"))[1].body;
    assert.equal(xml.includes('name="nl-NL-FennaNeural"'), dutch);
    assert.equal(xml.includes("/audio/amsterdam/shema-v1.wav"), clip);
    if (dutch) {
      assert.match(pls, /xml:lang="nl-NL"/);
      assert.match(pls, /<phoneme>ŋaːl\.ˈkeːn<\/phoneme>/u);
      assert.match(xml, /<s>ngaalkeen sjeemaang ngaalkeen\.<\/s>/u);
    } else {
      assert.match(xml, /he-IL-HilaNeural/);
      assert.doesNotMatch(pls, /ŋ/u);
      if (!clip) assert.match(pls, /puʁ\.ka\.ˈne\.he/u);
    }
    assert.equal((await handleAudio(request("amsterdam"), state.env)).headers.get("X-Audio-Cache"), "HIT");
  }
  const wav = readFileSync(new URL("../site/audio/amsterdam/shema-v1.wav", import.meta.url));
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt32LE(24), 24000);
});

test("Deuteronomy 6:5 speaks levavekha in one piece in the full verse, maqaf group and selected word", async () => {
  const state = makeEnv();
  const { HebrewTransliterator, HebrewRulesets } = genesisAudit.loadTransliterator();
  const voice = new HebrewTransliterator.Transliterator(speech.speechRuleset(HebrewRulesets.speechEnglish, "ei"));
  // The full verse as cached by the previous, three-fragment pronunciation.
  const splitVerseKey = "audio/49411b4f5c54c403bb810d2c30e846edf6a0bdb7c1ce8c7304c1e6e3f467ad5e.mp3";
  await state.bucket.put(splitVerseKey, new Uint8Array([1]), {customMetadata: {sefariaReferences: "Deuteronomy 6:5"}});
  for (const [input, beginning] of [
    ["לְבָבְךָ", "le.ˈva"], ["בְּכׇל־לְבָבְךָ֥", "be.xol.le.ˈva"],
    ["וְאָ֣הַבְתָּ֔ אֵ֖ת יְהֹוָ֣ה אֱלֹהֶ֑יךָ בְּכׇל־לְבָבְךָ֥ וּבְכׇל־נַפְשְׁךָ֖ וּבְכׇל־מְאֹדֶֽךָ׃", "be.xol.le.ˈva"],
    ["וּבְכׇל לְבַבְכֶם לְבָֽבְךָ", null]
  ]) {
    const {text, lexicon} = speech.prepareAzureHebrew(input, voice);
    const pronunciation = lexicon.map(({grapheme, phoneme}) => [grapheme, phoneme])
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    const oldIdentity = JSON.stringify({text, pronunciation, voice: "he-IL-HilaNeural", rate: "-50%",
      tzere: "ei", rules: "ipa-v7", format: "audio-24khz-48kbitrate-mono-mp3"});
    const oldKey = `audio/${createHash("sha256").update(oldIdentity).digest("hex")}.mp3`;
    await state.bucket.put(oldKey, new Uint8Array([1]), {customMetadata: {sefariaReferences: "Deuteronomy 6:5"}});
    if (beginning) {
      const previousLexicon = lexicon.map(entry => ({
        ...entry, phoneme: entry.phoneme.replace("le.ˈva.ve.ˈxa", "le.ˌva.ve.ˈxa")
      }));
      const previous = await handleAudio(audioRequest("sefaria", text, "Deuteronomy 6:5", previousLexicon), state.env);
      assert.equal(previous.headers.get("X-Audio-Cache"), "MISS");
    }
    const request = () => audioRequest("sefaria", text, "Deuteronomy 6:5", lexicon);
    const result = await handleAudio(request(), state.env);
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("X-Audio-Cache"), beginning ? "MISS" : "HIT");
    if (!beginning) continue;
    const sentence = state.azureBodies.at(-1).match(/<s>(.*?)<\/s>/u)[1];
    assert.equal(sentence.replace(/<[^>]+>/gu, ""), text);
    const reading = beginning + ".ve.ˈxa";
    const target = lexicon.find(entry => entry.phoneme === reading).grapheme;
    const uninterrupted = `<phoneme alphabet="ipa" ph="${reading}">${target}</phoneme>`;
    assert.ok(sentence.includes(`<prosody rate="0.65">${uninterrupted}</prosody>`), sentence);
    assert.equal((sentence.match(/<phoneme /gu) || []).length, 1);
    assert.doesNotMatch(sentence, /<break\b/u);
    assert.equal((await handleAudio(request(), state.env)).headers.get("X-Audio-Cache"), "HIT");
  }
});

test("adds another Sefaria reference to shared cached-audio metadata", async () => {
  const state = makeEnv();
  await handleAudio(audioRequest(), state.env);
  const result = await handleAudio(
    audioRequest("sefaria", "בָּרוּךְ", "Siddur Ashkenaz, Shabbat, Shacharit"),
    state.env
  );
  assert.equal(result.headers.get("X-Audio-Cache"), "HIT");
  const audioObject = [...state.bucket.objects.entries()].find(([key]) => key.startsWith("audio/"))[1];
  assert.equal(
    audioObject.customMetadata.sefariaReferences,
    "Siddur Ashkenaz, Weekday, Shacharit | Siddur Ashkenaz, Shabbat, Shacharit"
  );
  assert.equal(state.azureCalls, 1);
});

test("continuous speech bypasses recordings generated with per-word breaks", async () => {
  const state = makeEnv();
  const text = "בָּרוּךְ".normalize("NFC");
  const previousIdentity = JSON.stringify({
    text, pronunciation: [[text, "ba.ˈʁux"]], voice: "he-IL-HilaNeural",
    rate: "-60%", wordBreakMs: 50, tzere: "ei", rules: "ipa-v7", format: "audio-24khz-48kbitrate-mono-mp3"
  });
  const oldKey = `audio/${createHash("sha256").update(previousIdentity).digest("hex")}.mp3`;
  await state.bucket.put(oldKey, new Uint8Array([1]), {
    customMetadata: { rules: "ipa-v7" }
  });
  const first = await handleAudio(audioRequest(), state.env);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("X-Audio-Cache"), "MISS");
  assert.equal(state.azureCalls, 1);
  assert.ok(state.bucket.objects.has(oldKey));
  const newAudio = [...state.bucket.objects.entries()].filter(
    ([key]) => key.startsWith("audio/") && key !== oldKey
  );
  assert.equal(newAudio.length, 1);
  assert.equal(newAudio[0][1].customMetadata.rules, "ipa-v7");
  const second = await handleAudio(audioRequest(), state.env);
  assert.equal(second.headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.azureCalls, 1);
});

test("does not persist arbitrary Hebrew audio", async () => {
  const state = makeEnv();
  await handleAudio(audioRequest("arbitrary"), state.env);
  await handleAudio(audioRequest("arbitrary"), state.env);
  assert.equal(state.azureCalls, 2);
  assert.equal([...state.bucket.objects.keys()].some((key) => key.startsWith("audio/")), false);
  assert.equal([...state.bucket.objects.keys()].filter((key) => key.startsWith("debug/")).length, 2);
  const debugObjects = [...state.bucket.objects.entries()].filter(([key]) => key.startsWith("debug/"));
  assert.ok(debugObjects.every(([, object]) => object.customMetadata.sourceType === "arbitrary"));
  assert.ok(debugObjects.every(([, object]) => object.customMetadata.sefariaReference === ""));
  assert.deepEqual(state.points.map((point) => point.blobs[17]), ["arbitrary", "arbitrary"]);
});

test("omits non-Hebrew and unvocalized Hebrew from Azure SSML", async () => {
  const state = makeEnv();
  const result = await handleAudio(
    audioRequest("arbitrary", "English בָּרוּךְ שלום 42"),
    state.env
  );
  assert.equal(result.status, 200);
  assert.ok(state.azureBodies[0].includes("בָּרוּךְ".normalize("NFC")));
  const spokenSentence = state.azureBodies[0].match(/<s>(.*?)<\/s>/u)?.[1] || "";
  assert.doesNotMatch(spokenSentence, /English|שלום|42/u);

  const rejected = await handleAudio(audioRequest("arbitrary", "English שלום 42"), state.env);
  assert.equal(rejected.status, 400);
});

test("reports an oversized audio passage as too long", async () => {
  const state = makeEnv();
  const text = "בָּרוּךְ ".repeat(1200);
  const result = await handleAudio(audioRequest("arbitrary", text), state.env);
  assert.equal(result.status, 413);
  assert.equal(state.azureCalls, 0);
});

test("keeps a recognized unvocalized word and its IPA lexicon entry", async () => {
  const state = makeEnv();
  const result = await handleAudio(
    audioRequest(
      "arbitrary",
      "English יהוה שלום",
      "",
      [{ grapheme: "יהוה", phoneme: "a.do.ˈnaj" }]
    ),
    state.env
  );
  assert.equal(result.status, 200);
  assert.match(state.azureBodies[0], /<s>יהוה<\/s>/u);
  assert.doesNotMatch(state.azureBodies[0], /English|שלום/u);
  const debugLexicon = [...state.bucket.objects.entries()].find(([key]) => key.startsWith("debug/lexicons/"));
  assert.match(debugLexicon[1].body, /<grapheme>יהוה<\/grapheme><phoneme>a\.do\.ˈnaj<\/phoneme>/u);
});

test("joins a maqaf compound into one uninterrupted Azure pronunciation unit", async () => {
  const state = makeEnv();
  const result = await handleAudio(
    audioRequest(
      "arbitrary",
      "זַרְעוֹ־ב֖וֹ",
      "",
      [{ grapheme: "זַרְעוֹב֖וֹ", phoneme: "zaʁ.ʔo.ˈvo" }]
    ),
    state.env
  );
  assert.equal(result.status, 200);
  assert.ok(state.azureBodies[0].includes("<s>זַרְעוֹב֖וֹ</s>".normalize("NFC")));
  assert.doesNotMatch(state.azureBodies[0], /־/u);
});

test("reads words continuously and preserves punctuation and maqaf phrasing", async () => {
  const state = makeEnv();
  const words = ["שְׁמַע", "יִשְׂרָאֵל", "בְנֵי־יַעֲקֹב"];
  const lexicon = words.map((word, index) => ({
    grapheme: word.replace("־", "").normalize("NFC"),
    phoneme: ["ʃe.ˈma", "jis.ʁa.ˈʔel", "ve.nej.ja.ˈʔa.kov"][index]
  }));
  const passage = words[0] + " (repeat 2–4 times!) " + words.slice(1).join(" ") + ", שְׁמַע׃";
  const result = await handleAudio(audioRequest("arbitrary", passage, "", lexicon), state.env);
  assert.equal(result.status, 200);
  const [first, second, compound] = lexicon.map((entry) => entry.grapheme);
  assert.ok(state.azureBodies[0].includes(`<s>${first} ${second} ${compound}, ${first}׃</s>`));
  assert.doesNotMatch(state.azureBodies[0], /<break\b/u);
});

test("accepts canonically normalized maqaf compounds from a full Tanakh chapter", async () => {
  const state = makeEnv();
  const text = "בִּן־נוּן֙ יַם־סֽוּף";
  const lexicon = [
    { grapheme: "בִּןנוּן֙".normalize("NFC"), phoneme: "bin.ˈnun" },
    { grapheme: "יַםסֽוּף".normalize("NFC"), phoneme: "jam.ˈsuf" }
  ];
  const result = await handleAudio(audioRequest("arbitrary", text, "", lexicon), state.env);
  assert.equal(result.status, 200);
  assert.ok(state.azureBodies[0].includes("בִּןנוּן֙".normalize("NFC")));
  assert.ok(state.azureBodies[0].includes("יַםסֽוּף".normalize("NFC")));
});

test("serves only a temporary unguessable lexicon object", async () => {
  const bucket = new MemoryBucket();
  const id = "123e4567-e89b-12d3-a456-426614174000";
  await bucket.put(`lexicons/${id}.xml`, "<lexicon/>");
  const result = await handleAudioLexicon(
    new Request(`https://hebrewtransliterator.com/api/audio/lexicon/${id}.xml`),
    { AUDIO_BUCKET: bucket },
    id
  );
  assert.equal(result.status, 200);
  assert.equal(await result.text(), "<lexicon/>");
});

test("serializes simultaneous generation and metadata updates by recording", async () => {
  const state = makeEnv();
  const read = (ref) => handleAudio(audioRequest("sefaria", "בָּרוּךְ", ref), state.env);
  const results = await Promise.all(["A", "B", "C"].map(read));
  assert.deepEqual(results.map((r) => r.headers.get("X-Audio-Cache")).sort(), ["HIT", "HIT", "MISS"]);
  await Promise.all(["D", "E"].map(read));
  const object = [...state.bucket.objects].find(([key]) => key.startsWith("audio/"))[1];
  assert.deepEqual(object.customMetadata.sefariaReferences.split(" | ").sort(), ["A", "B", "C", "D", "E"]);
  assert.equal(state.azureCalls, 1);
  assert.equal(state.points.length, 1);
});

test("caches each IPA pronunciation separately and retries a failed synthesis", async () => {
  const state = makeEnv();
  const fetch = state.env.AZURE_SPEECH_FETCH;
  state.env.AZURE_SPEECH_FETCH = async () => new Response(null, { status: 503 });
  assert.equal((await handleAudio(audioRequest(), state.env)).status, 502);
  state.env.AZURE_SPEECH_FETCH = fetch;
  await handleAudio(audioRequest(), state.env);
  const changed = () => audioRequest("sefaria", "בָּרוּךְ", "Example", [{ grapheme: "בָּרוּךְ", phoneme: "ˈba.ʁux" }]);
  assert.equal((await handleAudio(changed(), state.env)).headers.get("X-Audio-Cache"), "MISS");
  assert.equal((await handleAudio(changed(), state.env)).headers.get("X-Audio-Cache"), "HIT");
  assert.equal(state.azureCalls, 2);
});

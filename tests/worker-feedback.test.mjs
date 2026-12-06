import assert from "node:assert/strict";
import test from "node:test";

import { handleFeedback } from "../worker/index.mjs";

function feedbackRequest(payload, options = {}) {
  const request = new Request("https://hebrewtransliterator.com/api/feedback", {
    method: options.method || "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: options.origin || "https://hebrewtransliterator.com",
      "CF-Connecting-IP": options.ip || "192.0.2.4"
    },
    body: options.method === "GET" ? undefined : JSON.stringify(payload)
  });
  Object.defineProperty(request, "cf", { value: { country: "US" } });
  return request;
}

function makeEnv(rateSuccess = true) {
  const emails = [];
  const rateKeys = [];
  return {
    emails,
    rateKeys,
    env: {
      FEEDBACK_RECIPIENT: "owner@example.com",
      RESEND_API_KEY: "re_test_key",
      FEEDBACK_RATE_LIMITER: {
        async limit({ key }) {
          rateKeys.push(key);
          return { success: rateSuccess };
        }
      },
      async RESEND_FETCH(url, options) {
        emails.push({ url, options, ...JSON.parse(options.body) });
        return new Response(JSON.stringify({ id: "test-message" }), { status: 200 });
      }
    }
  };
}

const validPayload = {
  type: "problem",
  message: "The selected passage did not import.",
  website: "",
  context: {
    query: "Pirkei Avot",
    ref: "Pirkei Avot 1.1",
    versionTitle: "Torat Emet 357",
    text: "משֶׁה קִבֵּל תּוֹרָה"
  }
};

test("sends validated feedback with the explicitly supplied Sefaria context", async () => {
  const { env, emails, rateKeys } = makeEnv();
  const result = await handleFeedback(feedbackRequest(validPayload), env);

  assert.equal(result.status, 204);
  assert.deepEqual(rateKeys, ["192.0.2.4"]);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].url, "https://api.resend.com/emails");
  assert.deepEqual(emails[0].to, ["owner@example.com"]);
  assert.equal(emails[0].from, "Hebrew Transliterator <feedback@mail.hebrewtransliterator.com>");
  assert.equal(emails[0].options.headers.Authorization, "Bearer re_test_key");
  assert.match(emails[0].text, /Pirkei Avot 1\.1/);
  assert.equal(emails[0].text.includes(validPayload.context.text.normalize("NFC")), true);
});

test("allows anonymous feedback without Sefaria context", async () => {
  const { env, emails } = makeEnv();
  const result = await handleFeedback(feedbackRequest({
    type: "suggestion",
    message: "Please add another style.",
    website: "",
    context: null
  }), env);

  assert.equal(result.status, 204);
  assert.equal(emails.length, 1);
  assert.doesNotMatch(emails[0].text, /Sefaria context/);
  assert.equal(emails[0].reply_to, undefined);
  assert.doesNotMatch(emails[0].text, /^(Name|Email):/m);
});

test("includes each optional contact field independently and sets Reply-To when supplied", async () => {
  for (const contact of [
    { name: "", email: "" },
    { name: " דָּוִד כהן " },
    { email: "reader+music@example.com" },
    { name: "A. Reader", email: " reader@example.com " }
  ]) {
    const { env, emails } = makeEnv();
    const result = await handleFeedback(feedbackRequest({ ...validPayload, ...contact }), env);
    assert.equal(result.status, 204);
    assert.equal(emails.length, 1);
    const [mail] = emails;
    assert.deepEqual(mail.to, [env.FEEDBACK_RECIPIENT]);
    assert.equal(mail.reply_to, contact.email?.trim() || undefined);
    const lines = mail.text.split("\n");
    assert.deepEqual(lines.filter(line => line.startsWith("Name:")), contact.name ? ["Name: " + contact.name.trim().normalize("NFC")] : []);
    assert.deepEqual(lines.filter(line => line.startsWith("Email:")), contact.email ? ["Email: " + contact.email.trim()] : []);
  }
});

test("rejects invalid contact fields before sending mail", async () => {
  const { env, emails } = makeEnv();
  for (const contact of [
    { name: "A".repeat(121) }, { name: "Two\nlines" }, { name: 12 },
    { email: "reader" }, { email: "a@example.com,b@example.com" },
    { email: "reader@\nexample.com" }, { email: "a".repeat(250) + "@example.com" }, { email: null }
  ]) {
    assert.equal((await handleFeedback(feedbackRequest({ ...validPayload, ...contact }), env)).status, 400);
  }
  assert.deepEqual(emails, []);
});

test("silently discards honeypot submissions", async () => {
  const { env, emails, rateKeys } = makeEnv();
  const result = await handleFeedback(feedbackRequest({
    ...validPayload,
    website: "https://spam.example"
  }), env);

  assert.equal(result.status, 204);
  assert.deepEqual(rateKeys, []);
  assert.deepEqual(emails, []);
});

test("rate limits repeated feedback", async () => {
  const { env, emails } = makeEnv(false);
  const result = await handleFeedback(feedbackRequest(validPayload), env);

  assert.equal(result.status, 429);
  assert.deepEqual(emails, []);
});

test("rejects unapproved origins, extra fields, and oversized context", async () => {
  const wrongOrigin = makeEnv();
  assert.equal(
    (await handleFeedback(feedbackRequest(validPayload, { origin: "https://example.com" }), wrongOrigin.env)).status,
    403
  );

  const extraField = makeEnv();
  assert.equal(
    (await handleFeedback(feedbackRequest({ ...validPayload, recipient: "person@example.com" }), extraField.env)).status,
    400
  );

  const oversized = makeEnv();
  assert.equal(
    (await handleFeedback(feedbackRequest({
      ...validPayload,
      context: { ...validPayload.context, text: "א".repeat(20001) }
    }), oversized.env)).status,
    400
  );
});

test("accepts full-length Hebrew feedback and its imported context in UTF-8", async () => {
  const state = makeEnv();
  const payload = { ...validPayload, message: "א".repeat(4000), context: { ...validPayload.context, text: "אָ".repeat(10000) } };
  const request = feedbackRequest(payload);
  request.headers.set("Content-Length", String(Buffer.byteLength(JSON.stringify(payload))));
  assert.equal((await handleFeedback(request, state.env)).status, 204);
  assert.equal(state.emails.length, 1);
});

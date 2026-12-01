const assert = require("node:assert/strict");
const test = require("node:test");

const {
  SefariaClient,
  cleanText,
  textQuality
} = require("../site/sefaria-client");

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

test("counts shuruk as a vowel and distinguishes a consonantal vav with dagesh", () => {
  for (const word of ["קוּם", "שׁוּב", "הוּא", "מוּל"]) {
    assert.equal(textQuality(word).status, "vocalized");
  }
  assert.equal(textQuality("קוּמוּ").vowels, 2);
  assert.equal(textQuality("וַּ").vowels, 1);
});

test("a translations-only response falls back to Hebrew or reports no text", async () => {
  for (const legacyHebrew of ["בָּרוּךְ", ""]) {
    const client = new SefariaClient({ fetchImpl: async url => jsonResponse(url.includes("/v3/")
      ? { versions: [{ language: "en", text: "A Hebrew word שלום in an English edition" }] }
      : { text: "An English translation mentioning שלום", he: legacyHebrew }) });
    if (legacyHebrew) assert.equal((await client.loadText("Genesis 1")).text, legacyHebrew);
    else await assert.rejects(client.loadText("Genesis 1"), { code: "no_text" });
  }
});

test("canonical Tanakh book search results carry their chapter navigation", async () => {
  const client = new SefariaClient({ fetchImpl: async () => jsonResponse(refPayload({
    normalized: "Genesis", start_indexes: []
  })) });
  const result = await client.validateResult({ ref: "Bereshit", source: "name" });
  assert.equal(result.availability, "browse");
  assert.equal(result.chapters, 50);
  assert.equal(result.ref, "Genesis");
});

function refPayload(overrides = {}) {
  return {
    is_ref: true,
    normalized: "Genesis 1:1",
    hebrew: "בראשית א׳:א׳",
    url_ref: "Genesis.1.1",
    index_title: "Genesis",
    node_type: "JaggedArrayNode",
    navigation_refs: { first_available_section_ref: "Genesis 1:1" },
    depth: 2,
    start_indexes: [1, 1],
    ...overrides
  };
}

function textPayload(overrides = {}) {
  return {
    ref: "Genesis 1:1",
    heRef: "בראשית א׳:א׳",
    categories: ["Tanakh", "Torah"],
    versions: [{
      language: "he",
      versionTitle: "Miqra according to the Masorah",
      license: "CC-BY-SA",
      versionSource: "https://example.org/source",
      text: "בְּרֵאשִׁית בָּרָא אֱלֹהִים"
    }],
    ...overrides
  };
}

test("times out a Sefaria request", async () => {
  const client = new SefariaClient({
    timeoutMs: 5,
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    })
  });

  await assert.rejects(client.requestJson("https://www.sefaria.org/api/ref/Genesis"), {
    code: "timeout"
  });
});

test("honors caller cancellation", async () => {
  const parent = new AbortController();
  const client = new SefariaClient({
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    })
  });

  const request = client.requestJson("https://www.sefaria.org/api/ref/Genesis", { signal: parent.signal });
  parent.abort();
  await assert.rejects(request, { code: "cancelled" });
});

test("validates an importable result and preserves Sefaria metadata", async () => {
  const requests = [];
  const client = new SefariaClient({
    fetchImpl: async (url) => {
      requests.push(url);
      return url.includes("/api/ref/") ? jsonResponse(refPayload()) : jsonResponse(textPayload());
    }
  });

  const result = await client.validateResult({ ref: "Genesis 1:1", source: "exact" });
  assert.equal(result.availability, "import");
  assert.equal(result.ref, "Genesis 1:1");
  assert.equal(result.heRef, "בראשית א׳:א׳");
  assert.deepEqual(result.categories, ["Tanakh", "Torah"]);
  assert.equal(result.versionTitle, "Miqra according to the Masorah");
  assert.equal(result.license, "CC-BY-SA");
  assert.equal(result.versionSource, "https://example.org/source");
  assert.match(result.sourceUrl, /Genesis\.1\.1$/);
  assert.match(result.excerpt, /בְּרֵאשִׁית/);
  assert.equal(requests.length, 2);
});

test("a named prayer menu remains browsable even when its introduction lacks vowels", async () => {
  const requests = [];
  const client = new SefariaClient({
    fetchImpl: async (url) => {
      requests.push(url);
      return url.includes("/api/ref/")
        ? jsonResponse(refPayload({
          normalized: "Siddur Ashkenaz",
          hebrew: "סידור אשכנז",
          url_ref: "Siddur_Ashkenaz",
          node_type: "SchemaNode",
          navigation_refs: {
            first_available_section_ref: "Siddur Ashkenaz, Weekday, Shacharit, Preparatory Prayers 1"
          },
          depth: null,
          start_indexes: []
        }))
        : jsonResponse(textPayload({ versions: [{ language: "he", text: "הקדמה" }] }));
    }
  });

  const result = await client.validateResult({ ref: "Siddur Ashkenaz", source: "name" });
  assert.equal(result.availability, "browse");
  assert.equal(result.kind, "folder");
  assert.equal(requests.length, 1);
});

test("distinguishes Siddur Rashi by its index category, independent of its first section", async () => {
  const client = new SefariaClient({
    fetchImpl: async (url) => url.includes("/api/ref/")
      ? jsonResponse(refPayload({
        normalized: "Siddur Rashi",
        index_title: "Siddur Rashi",
        hebrew: "סידור רש\"י",
        url_ref: "Siddur_Rashi",
        navigation_refs: { first_available_section_ref: "Siddur Rashi 1" },
        depth: 2,
        start_indexes: []
      }))
      : jsonResponse({ categories: ["Halakhah", "Rishonim"],
        schema: { lengths: [634, 914], addressTypes: ["Integer", "Integer"] } })
  });

  const result = await client.validateResult({ ref: "Siddur Rashi", source: "name" });
  assert.equal(result.valid, false);
  assert.equal(result.availability, "unavailable");
  assert.deepEqual(result.categories, ["Halakhah", "Rishonim"]);
});

test("does not offer unvocalized Hebrew as directly importable", async () => {
  const client = new SefariaClient({
    fetchImpl: async (url) => url.includes("/api/ref/")
      ? jsonResponse(refPayload())
      : jsonResponse(textPayload({ versions: [{ language: "he", text: "בראשית ברא אלהים" }] }))
  });

  const result = await client.validateResult({ ref: "Genesis 1:1" });
  assert.equal(result.valid, false);
  assert.equal(result.availability, "unavailable");
  assert.equal(result.quality.status, "unvocalized");
  assert.equal(textQuality("English only").status, "missing");
});

test("falls back to the legacy text API when Texts v3 fails", async () => {
  const requests = [];
  const client = new SefariaClient({
    fetchImpl: async (url) => {
      requests.push(url);
      if (url.includes("/api/ref/")) {
        return jsonResponse(refPayload());
      }
      if (url.includes("/api/v3/texts/")) {
        return jsonResponse({ error: "unavailable" }, 500);
      }
      return jsonResponse({
        ref: "Genesis 1:1",
        heRef: "בראשית א׳:א׳",
        he: "בְּרֵאשִׁית בָּרָא",
        heVersionTitle: "Legacy Hebrew",
        categories: ["Tanakh"]
      });
    }
  });

  const result = await client.validateResult({ ref: "Genesis 1:1" });
  assert.equal(result.availability, "import");
  assert.equal(result.versionTitle, "Legacy Hebrew");
  assert.equal(requests.length, 3);
});

test("does not retry a throttled Texts v3 request through the legacy API", async () => {
  const requests = [];
  const client = new SefariaClient({
    fetchImpl: async (url) => {
      requests.push(url);
      if (url.includes("/api/ref/")) {
        return jsonResponse(refPayload());
      }
      if (url.includes("/api/v3/texts/")) {
        return jsonResponse({ error: "too many requests" }, 429);
      }
      return jsonResponse({ he: "This fallback should not be requested." });
    }
  });

  await assert.rejects(client.validateResult({ ref: "Genesis 1:1" }), { status: 429 });
  assert.equal(requests.length, 2);
});

test("reuses successful responses during the page session", async () => {
  let requestCount = 0;
  const client = new SefariaClient({
    fetchImpl: async (url) => {
      requestCount += 1;
      return url.includes("/api/ref/") ? jsonResponse(refPayload()) : jsonResponse(textPayload());
    }
  });

  await client.validateResult({ ref: "Genesis 1:1" });
  await client.validateResult({ ref: "Genesis 1:1" });
  assert.equal(requestCount, 2);
});

test("expires cached responses after the configured lifetime", async () => {
  let requestCount = 0;
  let now = 1000;
  const client = new SefariaClient({
    cacheTtlMs: 100,
    now: () => now,
    fetchImpl: async () => {
      requestCount += 1;
      return jsonResponse({ requestCount });
    }
  });

  assert.equal((await client.requestJson("https://www.sefaria.org/api/test")).requestCount, 1);
  now += 50;
  assert.equal((await client.requestJson("https://www.sefaria.org/api/test")).requestCount, 1);
  now += 51;
  assert.equal((await client.requestJson("https://www.sefaria.org/api/test")).requestCount, 2);
});

test("can clear the page-session cache explicitly", async () => {
  let requestCount = 0;
  const client = new SefariaClient({
    fetchImpl: async () => jsonResponse({ requestCount: ++requestCount })
  });

  assert.equal((await client.requestJson("https://www.sefaria.org/api/test")).requestCount, 1);
  client.clearSessionCache();
  assert.equal((await client.requestJson("https://www.sefaria.org/api/test")).requestCount, 2);
});

test("deduplicates identical requests already in progress", async () => {
  let requestCount = 0;
  let resolveRequest;
  const client = new SefariaClient({
    fetchImpl: async () => {
      requestCount += 1;
      await new Promise((resolve) => { resolveRequest = resolve; });
      return jsonResponse({ ok: true });
    }
  });

  const first = client.requestJson("https://www.sefaria.org/api/test");
  const second = client.requestJson("https://www.sefaria.org/api/test");
  assert.equal(requestCount, 1);
  resolveRequest();
  assert.deepEqual(await first, { ok: true });
  assert.deepEqual(await second, { ok: true });
});

test("does not cache errors", async () => {
  let requestCount = 0;
  const client = new SefariaClient({
    fetchImpl: async () => {
      requestCount += 1;
      return requestCount === 1
        ? jsonResponse({ error: true }, 503)
        : jsonResponse({ ok: true });
    }
  });

  await assert.rejects(client.requestJson("https://www.sefaria.org/api/test"), { status: 503 });
  assert.deepEqual(await client.requestJson("https://www.sefaria.org/api/test"), { ok: true });
  assert.equal(requestCount, 2);
});

test("reports slow requests and request errors", async () => {
  const slowEvents = [];
  const errorEvents = [];
  const slowClient = new SefariaClient({
    slowRequestMs: 5,
    timeoutMs: 50,
    onSlow: (event) => slowEvents.push(event),
    fetchImpl: async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return jsonResponse({ ok: true });
    }
  });
  await slowClient.requestJson("https://www.sefaria.org/api/slow");
  assert.equal(slowEvents.length, 1);

  const errorClient = new SefariaClient({
    onError: (error) => errorEvents.push(error),
    fetchImpl: async () => jsonResponse({ error: true }, 500)
  });
  await assert.rejects(errorClient.requestJson("https://www.sefaria.org/api/error"), { status: 500 });
  assert.equal(errorEvents.length, 1);
});

test("cleans encoded spacing and legacy markup from excerpts", () => {
  assert.equal(
    cleanText("<b>מִי</b>&nbsp;&#160;כָמֹכָה&thinsp;׀&ensp;טוֹב&emsp;מְאֹד&hairsp; &amp;"),
    "מִי  כָמֹכָה ׀ טוֹב מְאֹד  &"
  );
});

test("legacy imports read the same verse when Sefaria includes vocalized editorial footnotes", async () => {
  const ending = "מִנְּשֹֽׂא׃"; // Genesis 4:13 gives an alternative spelling in a footnote.
  const annotated = 'מִנְּשֹֽׂא<sup class="footnote-marker">*</sup>' +
    '<i data-ref="a" class="edition footnote">(בספרי ספרד ואשכנז <i>מִנְּשֽׂוֹא</i>)</i>׃';
  const client = new SefariaClient({ fetchImpl: async url => url.includes("/v3/")
    ? jsonResponse({ versions: [] })
    : jsonResponse({ ref: "Genesis 4:13", categories: ["Tanakh"], he: annotated }) });
  const result = await client.loadText("Genesis 4:13");
  assert.equal(result.text, ending);
  assert.deepEqual(result.verseNumbers, [13]);
  assert.equal(cleanText("רָ<i class='footnote'>הֶעָרָה</i>אוּ"), "רָאוּ");
  assert.equal(cleanText("<i>שָׁלוֹם</i> <sup>ב</sup> (כֵּן) [לֹא]"), "שָׁלוֹם ב (כֵּן) [לֹא]");
  assert.equal(cleanText('<i class="footnote-title">מִלָּה</i>'), "מִלָּה");
  assert.equal(cleanText('<i class="footnote">טוֹב'), "טוֹב");
});

test("removes Masora circles from Sefaria text while preserving accent segol", () => {
  assert.equal(
    cleanText("בְּכָל֯־לְ֯בָבְ֒ךָ"),
    "בְּכָל־לְבָבְ֒ךָ"
  );
  assert.equal(cleanText("כָל&#x5AF;"), "כָל");
});

test("cross-chapter labels retain chapter boundaries and skip missing verses", () => {
  const api = require("../site/sefaria-client");
  const numbers = require("../site/line-numbers");
  const ref = "Genesis 1:31–2:3";
  const chapters = [["אַחֲרוֹן"], ["רִאשׁוֹן", "", "שְׁלִישִׁי"]];
  const common = { ref, categories: ["Tanakh"] };
  for (const passage of [
    api.v3Payload({ ...common, versions: [{ language: "he", text: chapters }] }, ref),
    api.v1Payload({ ...common, he: chapters }, ref)
  ]) {
    assert.deepEqual(passage.verseNumbers, [31, 1, 3]);
    const numbered = numbers.add(passage.text, passage.verseNumbers);
    assert.equal(numbered, "31. אַחֲרוֹן\n1. רִאשׁוֹן\n3. שְׁלִישִׁי");
    assert.equal(numbers.remove(numbered, passage.verseNumbers), passage.text);
  }
  assert.equal(api.cleanText("שְׁמַע<br/>יִשְׂרָאֵל"), "שְׁמַע יִשְׂרָאֵל");
  assert.equal(api.cleanText("<b>שְׁ</b>מַע"), "שְׁמַע");
});

test("an immediate retry is independent of its cancelled predecessor", async () => {
  let count = 0;
  const client = new SefariaClient({ fetchImpl: async (_url, { signal }) => {
    if (++count === 1) await new Promise((_resolve, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
    return jsonResponse({ ok: true });
  } });
  const first = new AbortController();
  const pending = client.requestJson("fixture", { signal: first.signal });
  first.abort();
  const retry = client.requestJson("fixture", { signal: new AbortController().signal });
  await assert.rejects(pending, { code: "cancelled" });
  assert.deepEqual(await retry, { ok: true });
  assert.equal(count, 2);
});

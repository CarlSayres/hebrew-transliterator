// Run with Playwright installed and BROWSER_CHANNEL set to chrome or msedge.
const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");

test("editor, imports, preferences, selection and audio attribution", async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  try {
    const page = await browser.newPage();
    const site = "http://localhost:8787";
    const audioRequests = [];
    const feedbackRequests = [];
    const fullTextQueries = [];
    const amida = "Amida for Maariv, Shacharit, Mincha";
    const errors = [];
    let passage = [];
    let audioAvailable = false;
    let holdImport;
    let importStarted;
    let holdFeedback;
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.players = [];
      window.Audio = class extends EventTarget {
        constructor(src) {
          super();
          this.src = src;
          this.paused = true;
          window.players.push(this);
        }
        async play() { this.paused = false; }
        pause() { this.paused = true; }
      };
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "www.sefaria.org") {
        const ref = decodeURIComponent(url.pathname.split("/").at(-1));
        if (url.pathname.startsWith("/api/name/")) {
          return route.fulfill({ json: { completions: ref === "no matches" ? [] : [ref] } });
        }
        if (url.pathname.includes("/search-wrapper")) {
          const { query } = route.request().postDataJSON();
          fullTextQueries.push(query);
          const citedRefs = {
            "Genesis 35:22": ["Deuteronomy 33:6"],
            "prayer 42": ["Deuteronomy 33:6"],
            covenant: ["Genesis 9:12", "Exodus 2:24"],
            "Siddur Demo, Morning, Prayer": ["Genesis 9:12"]
          };
          const hits = (citedRefs[query] || []).map(ref => ({ _source: { ref, categories: ["Tanakh"] } }));
          return route.fulfill({ json: { hits: { hits } } });
        }
        if (url.pathname.startsWith("/api/index/")) {
          return route.fulfill({ json: { schema: { key: "Siddur Demo", nodes: [
            { key: "Morning", nodes: [{ key: "Prayer" }] },
            { key: amida, nodes: [{ key: "Avot" }, { key: "Gevurot" }, { key: "Kedusha" }] }
          ] }, categories: ["Liturgy"] } });
        }
        if (url.pathname.startsWith("/api/ref/")) {
          if (ref === "prayer 42") return route.fulfill({ status: 404 });
          if (["Siddur Demo", "Siddur Demo, Morning", "Siddur Demo, " + amida].includes(ref)) {
            return route.fulfill({ json: { is_ref: true, normalized: ref, node_type: "SchemaNode" } });
          }
          if (ref === "Genesis") return route.fulfill({ json: { is_ref: true, normalized: ref, depth: 2, start_indexes: [] } });
          return route.fulfill({ json: { is_ref: true, normalized: ref, depth: 2, start_indexes: [1], url_ref: ref } });
        }
        if (importStarted) importStarted();
        if (holdImport) await holdImport;
        const categories = /Siddur/u.test(ref) ? ["Liturgy"] : ["Tanakh"];
        return route.fulfill({ json: { ref, categories, versions: [{ language: "he", text: passage, versionSource: "https://example.org/edition" }] } });
      }
      if (url.pathname === "/api/feedback") {
        feedbackRequests.push(route.request().postDataJSON());
        if (holdFeedback) await holdFeedback;
        return route.fulfill({ status: 204 });
      }
      if (url.pathname === "/api/audio") {
        audioRequests.push(route.request().postDataJSON());
        if (audioAvailable) return route.fulfill({ status: 200, contentType: "audio/mpeg", body: "local test" });
        return route.fulfill({ status: 503 });
      }
      if (url.origin !== site || url.pathname.startsWith("/api/") || url.pathname.startsWith("/cdn-cgi/")) {
        return route.fulfill({ status: 204 });
      }
      const file = path.join(__dirname, "../site", url.pathname === "/" ? "index.html" : url.pathname);
      return route.fulfill({ path: file });
    });
    await page.goto(site + "/privacy.html");
    await page.getByRole("link", { name: "Sources" }).click();
    await page.setViewportSize({ width: 360, height: 780 });
    assert.equal(await page.locator('[aria-current="page"]').textContent(), "Sources");
    await page.getByRole("link", { name: "Ashkenazi", exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#ashkenazi");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.deepEqual(await page.locator('a[href^="#"]').evaluateAll(links =>
      links.filter(a => !document.getElementById(a.hash.slice(1))).map(a => a.hash)), []);
    assert.equal(await page.locator("#listen .recording-link").getAttribute("href"),
      "https://www.templeharshalom.org/wp-content/uploads/2021/09/Cantor-Anna-Berman-Shalom-Aleichem.mp3");
    assert.equal(await page.locator('#mishkan-tefilah a[href$=".mp3"]').count(), 2);
    await page.getByRole("link", { name: "two readings of Psalm 95" }).click();
    assert.equal(new URL(page.url()).hash, "#turkish-rhodesli");
    const turkish = page.locator("#turkish-rhodesli");
    const summaries = await turkish.locator("summary").all();
    assert.equal(summaries.length, 4);
    for (const summary of summaries) await summary.click();
    const tracks = await turkish.locator("a").evaluateAll(links => links
      .filter(a => a.hostname === "soundcloud.com" || /\.(mp3|m4a)$/.test(a.pathname))
      .map(a => [a.origin + a.pathname, a.hash]));
    assert.equal(new Set(tracks.map(([url]) => url)).size, 26);
    assert.deepEqual(tracks.filter(([url]) => url.includes("Mizmor-95")).map(([, cue]) => cue),
      ["#t=20", "#t=37", "#t=32", "#t=56"]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.getByRole("link", { name: "compare Kaddish melodies from Amsterdam" }).click();
    assert.equal(new URL(page.url()).hash, "#amsterdam");
    const guides = page.locator("#amsterdam details");
    assert.equal(await guides.count(), 3);
    for (const summary of await guides.locator("summary").all()) await summary.click();
    const cues = await page.locator("#amsterdam .recording-cues a").evaluateAll(links =>
      links.map(a => [a.hash, a.querySelector("span").textContent]));
    assert.deepEqual(cues, [2, 22, 38, 59, 80, 101, 123, 144, 162, 180].map(t =>
      ["#t=" + t, Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0")]));
    const recordings = await page.locator('#amsterdam a[href*=".mp3"]').evaluateAll(links =>
      links.map(a => new URL(a.href).pathname));
    assert.equal(new Set(recordings).size, 21);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    const sources = await page.locator("#sephardi article h3, #ashkenazi article h3").evaluateAll(headings =>
      headings.map(h => [h.firstChild.textContent.trim(), h.querySelector("span").textContent]));
    const example = await page.locator(".source-example").textContent();
    assert.equal(example, "שָׁלוֹם עֲלֵיכֶם, מַלְאֲכֵי הַשָּׁרֵת");
    assert.equal(await page.locator(".listening-words").textContent(),
      await page.locator("#mishkan-tefilah h3 span").textContent());
    assert.equal(new Set(sources.map(([, reading]) => reading)).size, sources.length);
    assert.equal(await page.locator("#london").count(), 1);
    assert.equal(await page.locator("#syrian").count(), 1);
    assert.ok(await page.locator('#london a[href*=".mp3"]').count() >= 6);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("link", { name: "About" }).click();
    assert.equal(await page.getByRole("link", { name: "Sources" }).getAttribute("href"), "sources.html");
    await page.goto(site);
    assert.equal(await page.getByRole("link", { name: "Sources" }).getAttribute("href"), "sources.html");
    const readings = await page.evaluate(phrase => window.HebrewRulesets.all.map(style => [
      style.name, new window.HebrewTransliterator.Transliterator(style).transliterateWithStressMarks(phrase).normalize("NFC")
    ]), example);
    assert.deepEqual(sources, readings);
    const editor = page.locator("#hebrewInput");
    const output = page.locator("#transliterationOutput");
    const stressMarks = page.locator("#stressMarkToggle");
    assert.deepEqual(await page.locator("#styleSelect optgroup").evaluateAll(groups =>
      groups.map(group => [group.label, Array.from(group.children, option => option.textContent)])), [
      ["Sephardi", ["Modern Sephardi", "Lev Shalem", "Mishkan Tefilah", "Turkish & Rhodesli", "Spanish and Portuguese (Amsterdam)", "Spanish and Portuguese (London)", "Syrian Sephardi"]],
      ["Ashkenazi", ["ArtScroll/NCSY", "Litvish", "Eastern European", "Southern (Polish)", "Southeastern (Ukrainian)", "Western European (Southern German)"]]
    ]);
    assert.equal(await page.inputValue("#styleSelect"), "mishkanTefilah");
    assert.equal(await stressMarks.isChecked(), true);
    await editor.fill("אֵבֶר אִגֶּרֶת");
    assert.equal((await output.textContent()).normalize("NFC"), "Éiver igéret");

    // A partial preference cookie keeps the saved style and inherits the new stress default.
    await page.context().addCookies([{ name: "ht_preferences", url: site,
      value: encodeURIComponent(JSON.stringify({ version: 1, style: "levShalem" })) }]);
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "levShalem");
    assert.equal(await stressMarks.isChecked(), true);
    await stressMarks.uncheck();
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "levShalem");
    assert.equal(await stressMarks.isChecked(), false);
    await page.selectOption("#styleSelect", "mishkanTefilah");
    await editor.fill("לָךְ מֶלֶךְ");
    assert.equal(await output.textContent(), "Lach melech");
    // Native mouse Back, browser Forward and the green button share a history.
    await page.locator('[data-sefaria-start="torah"]').click();
    const genesisBook = page.getByRole("button", { name: "Browse sections in Genesis", exact: true });
    const genesisChapter = page.getByRole("button", { name: "Import Genesis 1", exact: true });
    await genesisBook.click();
    await genesisChapter.waitFor();
    const mouse = await page.context().newCDPSession(page);
    await mouse.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "back", buttons: 8, clickCount: 1 });
    await mouse.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "back", buttons: 0, clickCount: 1 });
    await mouse.detach();
    await genesisBook.waitFor();
    assert.equal(await editor.inputValue(), "לָךְ מֶלֶךְ");
    await page.goForward();
    await genesisChapter.waitFor();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await genesisBook.waitFor();
    await page.goBack();
    assert.equal(new URL(page.url()).pathname, "/about.html");
    await page.goForward();
    await genesisBook.waitFor();
    await page.selectOption("#styleSelect", "levShalem");
    await page.selectOption("#chetOverride", "ch");
    await page.selectOption("#khafOverride", "ḥ");
    await editor.fill("לָךְ מֶלֶךְ");
    assert.equal((await output.textContent()).normalize("NFC"), "Laḥ meleḥ");

    await page.selectOption("#styleSelect", "mishkanTefilah");
    await page.selectOption("#chetOverride", "h");
    await page.selectOption("#khafOverride", "kh");
    assert.equal(await output.textContent(), "Lakh melekh");

    const spellingSample = "חֵפֶץ מְלָכִים מֶלֶךְ לָךְ שַׁבָּת סֻלָּם כָּל";
    await editor.fill(spellingSample);
    for (const [id, mem] of [["modernSefardi", "me"], ["levShalem", "m'"], ["mishkanTefilah", "m'"]]) {
      await page.selectOption("#styleSelect", id);
      assert.equal(await page.locator("#tzereOptions").isVisible(), true);
      await page.selectOption("#chetOverride", "kh");
      await page.selectOption("#khafOverride", "h");
      await page.locator('input[name="tzereOverride"][value="ei"]').check();
      await page.locator("#doubleDageshToggle").check();
      await stressMarks.check();
      const mishkan = id === "mishkanTefilah";
      assert.equal((await output.textContent()).normalize("NFC"),
        `Khéifetz ${mem}lahim méleh lah ${mishkan ? "Shabbat" : "shabbat"} sullam kol`);
      await page.locator('input[name="tzereOverride"][value="e"]').check();
      await page.locator("#doubleDageshToggle").uncheck();
      await stressMarks.uncheck();
      assert.equal(await output.textContent(), `Khefetz ${mem}lahim meleh lah ${mishkan ? "Shabbat" : "shabat"} sulam kol`);
    }
    await page.selectOption("#styleSelect", "mishkanTefilah");
    await page.selectOption("#chetOverride", "h");
    await page.selectOption("#khafOverride", "kh");

    const importRef = async (ref) => {
      await page.fill("#sefariaQuery", ref);
      await page.click("#sefariaImportButton");
    };
    for (const action of ["edit", "sample"]) {
      const started = new Promise((resolve) => { importStarted = resolve; });
      let release;
      holdImport = new Promise((resolve) => { release = resolve; });
      passage = ["שָׁלוֹם"];
      await importRef(action === "edit" ? "Genesis 1:1" : "Genesis 1:2");
      await started;
      if (action === "edit") await editor.fill("my new passage");
      else await page.click("#sampleButton");
      const expected = await editor.inputValue();
      release();
      await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.includes("edits were kept"));
      assert.equal(await editor.inputValue(), expected);
      holdImport = importStarted = null;
    }

    passage = [["שְׁמַע"], ["יִשְׂרָאֵל", "", "שָׁלוֹם"]];
    await importRef("Genesis 1:31-2:3");
    await page.waitForFunction(() => document.querySelector("#hebrewInput").value.startsWith("31."));
    const numbered = await editor.inputValue();
    const sourceLinks = page.locator("#sefariaImportSource a");
    assert.deepEqual(await sourceLinks.allTextContents(), ["View on Sefaria"]);
    assert.match(await sourceLinks.first().getAttribute("href"), /^https:\/\/www\.sefaria\.org\//);
    assert.equal(numbered, "31. שְׁמַע\n1. יִשְׂרָאֵל\n3. שָׁלוֹם");
    await page.uncheck("#lineNumbersToggle");
    await page.check("#lineNumbersToggle");
    assert.equal(await editor.inputValue(), numbered);

    await editor.fill(numbered.slice(numbered.indexOf("\n") + 1));
    await page.uncheck("#lineNumbersToggle");
    assert.equal(await editor.inputValue(), "יִשְׂרָאֵל\nשָׁלוֹם");
    await page.check("#lineNumbersToggle");
    const surviving = await editor.inputValue();
    assert.equal(surviving, "1. יִשְׂרָאֵל\n3. שָׁלוֹם");
    passage = ["English only"];
    await importRef("Genesis 2");
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.includes("No Hebrew text"));
    assert.equal(await editor.inputValue(), surviving);

    await editor.fill("ה׳ hello");
    const chooseEnglish = async () => {
      await output.evaluate((el) => {
        el.focus();
        const node = el.lastChild;
        const start = node.textContent.indexOf("hello");
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, start + 5);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        el.dispatchEvent(new Event("pointerup"));
      });
    };
    for (const button of ["#speechButton", "#speechDownloadButton"]) {
      await chooseEnglish();
      await page.click(button);
      await page.waitForFunction(() => document.querySelector("#audioStatus").textContent.includes("vocalized Hebrew"));
      assert.equal(audioRequests.length, 0);
    }

    passage = ["שָׁלוֹם ".repeat(2700).trim()];
    await importRef("Genesis 3:1");
    await page.waitForFunction(() => document.querySelector("#hebrewInput").value.length > 20000);
    await editor.evaluate((el) => {
      el.focus();
      el.setSelectionRange(3, el.value.indexOf(" ", 3));
      el.dispatchEvent(new Event("select"));
    });
    await page.click("#speechDownloadButton");
    await page.waitForFunction(() => document.querySelector("#audioStatus").textContent.includes("configured"));
    assert.equal(audioRequests.length, 1);
    assert.equal(audioRequests[0].sourceType, "sefaria");
    assert.equal(audioRequests[0].sourceRef, "Genesis 3:1");
    assert.equal(audioRequests[0].text, "שָׁלוֹם".normalize("NFC"));
    await page.click("#feedbackOpenButton");
    await page.fill("#feedbackMessage", "A long passage test");
    await page.getByLabel("Name (optional)").fill("Test Reader");
    await page.getByLabel("Email (optional)").fill("incomplete");
    await page.click("#feedbackSubmitButton");
    assert.equal(await page.locator("#feedbackEmail").evaluate(el => el.validity.typeMismatch), true);
    assert.equal(feedbackRequests.length, 0);
    await page.getByLabel("Email (optional)").fill("reader@example.com");
    await page.click("#feedbackSubmitButton");
    await page.waitForFunction(() => document.querySelector("#feedbackStatus").textContent.includes("sent"));
    assert.equal(feedbackRequests.length, 1);
    assert.equal(feedbackRequests[0].name, "Test Reader");
    assert.equal(feedbackRequests[0].email, "reader@example.com");
    assert.equal(await page.inputValue("#feedbackName"), "");
    assert.equal(await page.inputValue("#feedbackEmail"), "");
    assert.equal(feedbackRequests[0].context.text.length, 20000);
    await page.keyboard.press("Escape");

    const importPending = new Promise(resolve => { importStarted = resolve; });
    let finishImport;
    holdImport = new Promise(resolve => { finishImport = resolve; });
    passage = ["עֲלֵיכֶם"];
    await importRef("Genesis 4:3");
    await importPending;
    await page.click("#feedbackOpenButton");
    assert.match(await page.locator("#feedbackContextSummary").innerText(), /Genesis 3:1/);
    finishImport();
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.includes("Imported Genesis 4:3"));
    holdImport = importStarted = null;
    await page.fill("#feedbackMessage", "First draft");
    let finishSend;
    holdFeedback = new Promise(resolve => { finishSend = resolve; });
    const sending = page.waitForRequest("**/api/feedback");
    await page.click("#feedbackSubmitButton");
    await sending;
    await page.keyboard.press("Escape");
    await page.click("#feedbackOpenButton");
    assert.match(await page.locator("#feedbackContextSummary").innerText(), /Genesis 4:3/);
    await page.fill("#feedbackMessage", "Second draft");
    const delivered = page.waitForResponse("**/api/feedback");
    finishSend();
    await delivered;
    await page.evaluate(() => new Promise(requestAnimationFrame));
    assert.equal(feedbackRequests[1].context.ref, "Genesis 3:1");
    assert.equal(feedbackRequests[1].name, "");
    assert.equal(feedbackRequests[1].email, "");
    assert.equal(feedbackRequests[1].context.text, feedbackRequests[0].context.text);
    assert.equal(await page.inputValue("#feedbackMessage"), "Second draft");
    assert.equal(await page.locator("#feedbackStatus").textContent(), "");
    assert.equal(await page.isEnabled("#feedbackSubmitButton"), true);
    holdFeedback = null;
    await page.keyboard.press("Escape");

    audioAvailable = true;
    await editor.fill("שָׁלוֹם תּוֹרָה");
    await page.click("#speechButton");
    await page.getByRole("button", { name: "Stop audio", exact: true }).waitFor();
    await editor.evaluate(el => {
      el.focus();
      el.setSelectionRange(0, el.value.indexOf(" "));
      el.dispatchEvent(new Event("select"));
    });
    const download = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await download;
    assert.deepEqual(await page.evaluate(() => window.players.map(player => player.paused)), [false, true]);
    await page.getByRole("button", { name: "Stop audio", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.players.map(player => player.paused)), [true, true]);

    const psalmRef = "Siddur Ashkenaz, Shabbat, Third Meal, Mizmor LeDavid 5";
    passage = ["ה תַּעֲרֹךְ לְפָנַי"];
    await importRef(psalmRef);
    await page.waitForFunction(ref => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + ref + "."), psalmRef);
    const fullPsalm = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await fullPsalm;
    assert.equal(audioRequests.at(-1).text, "תַּעֲרֹךְ לְפָנַי".normalize("NFC"));
    await editor.evaluate(el => {
      el.focus();
      el.setSelectionRange(el.value.indexOf("ה"), el.value.indexOf(" לְפָנַי"));
      el.dispatchEvent(new Event("select"));
    });
    const partialPsalm = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await partialPsalm;
    assert.equal(audioRequests.at(-1).text, "תַּעֲרֹךְ".normalize("NFC"));

    const search = async term => {
      await page.fill("#sefariaQuery", term);
      await page.click("#sefariaSearchButton");
    };
    const genesisVerse = require("./fixtures/genesis/source.json").chapters[34].verses[21].hebrew;
    for (const [ref, lines, firstNumber] of [
      ["Genesis 35:22", [genesisVerse], 22],
      ["Pirkei Avot 2:4", ["שָׁלוֹם"], 4],
      ["Deuteronomy 6:4-9", Array(6).fill("שְׁמַע"), 4]
    ]) {
      passage = lines;
      if (ref === "Pirkei Avot 2:4") {
        await page.fill("#sefariaQuery", ref);
        await page.locator("#sefariaQuery").press("Enter");
      } else {
        await search(ref);
      }
      await page.waitForFunction(ref => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + ref + "."), ref);
      assert.equal(await page.locator("#hebrewInputLabel").textContent(), "Vocalized Hebrew — " + ref);
      assert.equal(await editor.inputValue(), lines.map((line, i) => (firstNumber + i) + ". " + line).join("\n"));
      assert.match(await output.textContent(), /[a-z]/i);
      assert.equal(await page.locator("#sefariaResults button").count(), 0);
      assert.ok(!fullTextQueries.includes(ref));
    }
    const searchPending = new Promise(resolve => { importStarted = resolve; });
    let finishSearch;
    holdImport = new Promise(resolve => { finishSearch = resolve; });
    await search("Genesis 35:23");
    await searchPending;
    await editor.fill("keep this edit");
    finishSearch();
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.includes("edits were kept"));
    assert.equal(await editor.inputValue(), "keep this edit");
    holdImport = importStarted = null;
    await search("Siddur Demo, Morning, Prayer");
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.startsWith("Imported Siddur Demo, Morning, Prayer."));
    assert.equal(await page.locator("#sefariaResults button").count(), 0);
    const importedPrayer = await editor.inputValue();
    await search("covenant");
    await page.getByRole("button", { name: "Import Exodus 2:24", exact: true }).waitFor();
    assert.equal(await page.locator("#sefariaResults .page-button").count(), 2);
    assert.equal(await editor.inputValue(), importedPrayer);
    const verbose = page.locator("#verboseResultsToggle");
    const status = page.locator("#sefariaStatus");
    await importRef("Genesis 35:22");
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.startsWith("Imported Genesis 35:22."));
    const importedStatus = await status.textContent();
    const importedVerse = await editor.inputValue();
    await verbose.check();
    assert.equal(await page.locator("#sefariaResults .result-card").count(), 2);
    assert.equal(await status.textContent(), importedStatus);
    await verbose.uncheck();
    assert.equal(await page.locator("#sefariaResults .page-button").count(), 2);
    assert.equal(await status.textContent(), importedStatus);
    await search("no matches");
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent.startsWith("No importable"));
    await importRef("Genesis 35:22");
    await page.waitForFunction(() => document.querySelector("#sefariaStatus").textContent === "Imported Genesis 35:22.");
    await verbose.check();
    assert.equal(await status.textContent(), importedStatus);
    await verbose.uncheck();
    assert.equal(await status.textContent(), importedStatus);
    assert.equal(await editor.inputValue(), importedVerse);
    assert.equal(await page.locator("#sefariaResults button").count(), 0);
    await search("prayer 42");
    await page.getByRole("button", { name: "Import Deuteronomy 33:6", exact: true }).waitFor();
    assert.ok(fullTextQueries.includes("prayer 42"));
    assert.doesNotMatch(await page.locator("#sefariaStatus").textContent(), /trouble responding/);
    await search("Genesis");
    await page.getByRole("button", { name: "Browse sections in Genesis", exact: true }).click();
    assert.equal(await page.locator(".chapter-number-strip button").count(), 50);
    await search("Siddur Demo");
    await page.getByRole("button", { name: "Browse sections in Siddur Demo", exact: true }).click();
    const folder = page.getByRole("button", { name: "Browse sections in Siddur Demo, " + amida, exact: true });
    assert.equal(await folder.textContent(), amida);
    await folder.click();
    await page.getByRole("button", { name: "Import Siddur Demo, " + amida + ", Avot", exact: true }).waitFor();
    assert.deepEqual(await page.locator("#sefariaResults .page-button").allTextContents(), ["Avot", "Gevurot", "Kedusha"]);
    assert.deepEqual(await page.locator(".sefaria-breadcrumb-button").allTextContents(), ["Siddur Demo", amida]);
    const textBeforeBack = await editor.inputValue();
    await page.goBack();
    await folder.waitFor();
    await page.goForward();
    const avotRef = "Siddur Demo, " + amida + ", Avot";
    const avot = page.getByRole("button", { name: "Import " + avotRef, exact: true });
    await avot.waitFor();
    assert.equal(await editor.inputValue(), textBeforeBack);
    await page.reload();
    await avot.waitFor();
    assert.equal(await page.inputValue("#sefariaQuery"), "Siddur Demo");
    await avot.click();
    await page.waitForFunction(ref => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + ref + "."), avotRef);
    await page.locator(".sefaria-breadcrumb-button").first().click();
    await folder.waitFor();
    // Defer a result even beyond cancellation to check the stale-render guard.
    await page.evaluate(() => {
      const client = window.HebrewTransliteratorSefariaClient.SefariaClient.prototype;
      const validate = client.validateResult;
      client.validateResult = async function(result, options) {
        if (!result.ref.endsWith("Prayer")) return validate.call(this, result, options);
        await new Promise(resolve => { window.finishLookup = resolve; });
        return { ...result, valid: true, availability: "import" };
      };
    });
    await page.getByRole("button", { name: "Browse sections in Siddur Demo, Morning", exact: true }).click();
    await page.waitForFunction(() => Boolean(window.finishLookup));
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.evaluate(async () => {
      window.finishLookup();
      await new Promise(requestAnimationFrame);
    });
    assert.equal(await page.locator("#sefariaResults .folder-button").innerText(), "Siddur Demo");
    await editor.fill("יֱהֹוִ֤ה אֲדֹנָי֙");
    assert.equal(await output.textContent(), "Adonai Elohim");
    await editor.evaluate(el => {
      el.focus();
      el.setSelectionRange(el.value.indexOf(" ") + 1, el.value.length);
      el.dispatchEvent(new Event("select"));
    });
    const selectedNameDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await selectedNameDownload;
    assert.equal(audioRequests.at(-1).text, "אֱלֹהִים".normalize("NFC"));
    await editor.fill("(לא) [ל֥וֹ] כְּתָב־לְךָ֖");
    const qereDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await qereDownload;
    assert.deepEqual(audioRequests.at(-1).lexicon.map(entry => entry.phoneme), ["ˈlo", "ke.tov.le.ˈxa"]);
    await editor.fill("אֲשֶׁר־[ל֥וֹ] (לא) חַטָּאת֙ לִשְׁמָרְךָ֖ עֵ֭ינֵינוּ");
    const correctedDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await correctedDownload;
    assert.deepEqual(audioRequests.at(-1).lexicon.map(entry => entry.phoneme),
      ["ʔa.ʃeʁ.ˈlo", "xa.ˈtat", "liʃ.moʁ.ˈxa", "ʔej.ˈnej.nu"]);
    await editor.fill("יְהֹוָ֣ה ׀ יְהֹוָ֔ה");
    assert.equal((await output.textContent()).replace(/\s+/gu, " "), "Adonai Adonai");
    const prayerRef = "Weekday Siddur Sefard Linear, The Morning Prayers, Adon Olam 9";
    passage = ["וְהוּא יִהְיֶה בְּתִפְאָרָה"];
    await importRef(prayerRef);
    await page.waitForFunction(ref => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + ref + "."), prayerRef);
    assert.match(await output.textContent(), /Hu /u);
    await editor.fill("דָּוִד " + passage[0]);
    assert.match(await output.textContent(), /hu /u);
    await page.selectOption("#styleSelect", "artscroll");
    await stressMarks.check();
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    passage = ["שַׁבָּת וַיְכֻלּ֛וּ"];
    for (const [ref, spelling, sound] of [
      ["Genesis 2:1", "Shabós", "ʃa.ˈbos"],
      ["Siddur Ashkenaz, Shabbat, Friday Night Kiddush", "Shábos", "ˈʃa.bos"]
    ]) {
      await importRef(ref);
      await page.waitForFunction(r => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + r + "."), ref);
      assert.ok((await output.textContent()).normalize("NFC").includes(spelling), ref);
      await editor.evaluate(el => {
        const start = el.value.indexOf("ש");
        el.focus();
        el.setSelectionRange(start, el.value.indexOf(" ", start));
        el.dispatchEvent(new Event("select"));
      });
      const downloaded = page.waitForEvent("download");
      await page.click("#speechDownloadButton");
      await downloaded;
      assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), [sound], ref);
      assert.equal(audioRequests.at(-1).schemaVersion, 3);
      assert.equal(audioRequests.at(-1).pronunciationProfile, "ashkenazi");
    }
    // An old ArtScroll cookie can still contain the former plain-e setting.
    await page.context().addCookies([{ name: "ht_preferences", url: site,
      value: encodeURIComponent(JSON.stringify({ version: 1, style: "artscroll", tzere: "e", stressMarks: false })) }]);
    await page.reload();
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await editor.fill("נֵר");
    assert.equal(await output.textContent(), "Nayr");
    const nerDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await nerDownload;
    assert.equal(audioRequests.at(-1).pronunciationProfile, "ashkenazi");
    assert.equal(audioRequests.at(-1).tzere, "ei");
    assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), ["ˈnejʁ"]);

    await page.selectOption("#styleSelect", "litvish");
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "litvish");
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await stressMarks.check();
    passage = ["שָׁלֽוֹם׃"];
    for (const [ref, expected, sound] of [
      ["Numbers 6:26", "Sholéym:", "ʃo.ˈlejm"],
      ["Siddur Ashkenaz, Weekday, Shacharit, Priestly Blessing", "Shóleym:", "ˈʃo.lejm"]
    ]) {
      await importRef(ref);
      await page.waitForFunction(r => document.querySelector("#sefariaStatus").textContent.startsWith("Imported " + r + "."), ref);
      assert.ok((await output.textContent()).normalize("NFC").includes(expected), ref);
      const downloaded = page.waitForEvent("download");
      await page.click("#speechDownloadButton");
      await downloaded;
      assert.equal(audioRequests.at(-1).tzere, "ei");
      assert.equal(audioRequests.at(-1).pronunciationProfile, "ashkenazi");
      assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), [sound], ref);
    }

    for (const [style, expected, tzere, sounds] of [
      ["standardAshkenazi", "Léyv tóyv hú", "ei", ["ˈlejv", "ˈtojv", "ˈhu"]],
      ["polish", "Láyv tóyv hí", "ai", ["ˈlajv", "ˈtojv", "ˈhi"]],
      ["ukrainian", "Léyv tóyv hí", "ei", ["ˈlejv", "ˈtojv", "ˈhi"]],
      ["oldWestern", "Léyv tóuv hú", "ei", ["ˈlejv", "ˈtouv", "ˈhu"]]
    ]) {
      await page.selectOption("#styleSelect", style);
      await page.reload();
      assert.equal(await page.inputValue("#styleSelect"), style);
      assert.equal(await page.locator("#tzereOptions").isVisible(), false);
      await editor.fill("לֵב טוֹב הוּא");
      assert.equal((await output.textContent()).normalize("NFC"), expected);
      const downloaded = page.waitForEvent("download");
      await page.click("#speechDownloadButton");
      await downloaded;
      assert.equal(audioRequests.at(-1).tzere, tzere);
      assert.equal(audioRequests.at(-1).pronunciationProfile, "ashkenazi", style);
      assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), sounds);
    }

    await page.selectOption("#styleSelect", "rhodesli");
    await page.context().addCookies([{ name: "ht_preferences", url: site,
      value: encodeURIComponent(JSON.stringify({ version: 2, style: "rhodesli", chet: "ḥ", khaf: "kh", stressMarks: true })) }]);
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "rhodesli");
    assert.equal(await page.inputValue("#chetOverride"), "h");
    assert.equal(await page.inputValue("#khafOverride"), "h");
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await editor.fill("הוֹדוּ לְעוֹלָם חַסְדּוֹ הַבָּא");
    assert.equal((await output.textContent()).normalize("NFC"), "Odú leolám hasdó abá");
    const rhodesliDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await rhodesliDownload;
    assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), ["o.ˈdu", "le.o.ˈlam", "has.ˈdo", "a.ˈba"]);
    assert.equal(audioRequests.at(-1).text, "אוֹדוּ לְעוֹלָם חַסְדּוֹ אַבָּא".normalize("NFC"));
    assert.equal(audioRequests.at(-1).pronunciationProfile, "rhodesli");
    assert.equal(audioRequests.at(-1).schemaVersion, 3);
    await editor.fill("כִּי הוּא אֱלֹהֵינוּ. פֻּרְקָנֵהּ");
    assert.equal((await output.textContent()).normalize("NFC"), "Ki U Eloénu. Purkané");
    const turkishDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await turkishDownload;
    assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), ["ki", "ˈu", "e.lo.ˈe.nu", "puʁ.ka.ˈne"]);

    await page.selectOption("#styleSelect", "amsterdam");
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "amsterdam");
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await editor.fill("פֻּרְקָנֵהּ שְׁמַע");
    assert.equal((await output.textContent()).normalize("NFC"), "Purkané-he shemáng");
    const amsterdamDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await amsterdamDownload;
    assert.equal(audioRequests.at(-1).pronunciationProfile, "amsterdam");
    assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme), ["puʁ.ka.ˈne.he", "ʃe.ˈmaŋ"]);

    await page.selectOption("#styleSelect", "london");
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "london");
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await editor.fill("בְּעָלְמָא פֻּרְקָנֵהּ עָשָׂנוּ שָׂמָנוּ");
    assert.equal((await output.textContent()).normalize("NFC"), "Be·álma purkanéh asánu samánu");
    await page.click("#speechButton");
    await page.waitForFunction(() => document.querySelector("#speechButton").textContent === "Stop Audio");
    assert.equal(audioRequests.at(-1).pronunciationProfile, "london");
    assert.equal(audioRequests.at(-1).tzere, "e");
    assert.deepEqual(audioRequests.at(-1).lexicon.map(e => e.phoneme),
      ["be.ˈʔal.ma", "puʁ.ka.ˈneh", "ʔa.ˈsa.nu", "sa.ˈma.nu"]);
    await page.click("#speechButton");
    const londonRequestCount = audioRequests.length;
    const londonDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await londonDownload;
    assert.equal(audioRequests.length, londonRequestCount);

    await page.selectOption("#styleSelect", "syrian");
    await page.reload();
    assert.equal(await page.inputValue("#styleSelect"), "syrian");
    assert.equal(await page.locator("#tzereOptions").isVisible(), false);
    await editor.fill("הוֹדוּ לַיהוָה כִּי־טוֹב כִּי לְעוֹלָם חַסְדּוֹ");
    assert.equal((await output.textContent()).normalize("NFC"), "Hodú Ladonáy ki-ṭob ki lo-ʿolám ḥasdó");
    const syrianDownload = page.waitForEvent("download");
    await page.click("#speechDownloadButton");
    await syrianDownload;
    assert.equal(audioRequests.at(-1).pronunciationProfile, "syrian");
    assert.equal(audioRequests.at(-1).tzere, "e");
    assert.deepEqual(audioRequests.at(-1).lexicon.slice(-2).map(e => e.phoneme), ["lo.ʕo.ˈlam", "ħas.ˈdo"]);

    // Preserve a legacy Sephardic preference across a visit to ArtScroll and a reload.
    await page.context().addCookies([{ name: "ht_preferences", url: site,
      value: encodeURIComponent(JSON.stringify({ version: 1, style: "levShalem", tzere: "e" })) }]);
    await page.reload();
    const plainE = page.locator('input[name="tzereOverride"][value="e"]');
    assert.equal(await plainE.isChecked(), true);
    await page.selectOption("#styleSelect", "artscroll");
    await page.reload();
    await page.selectOption("#styleSelect", "mishkanTefilah");
    assert.equal(await plainE.isChecked(), false);
    await page.selectOption("#styleSelect", "levShalem");
    assert.equal(await plainE.isChecked(), true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

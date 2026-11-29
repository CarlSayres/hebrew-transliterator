const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { test } = require("node:test");
const { chromium } = require("playwright");
const encoderApi = require("../site/vendor/audio/wasm-media-encoders-0.7.0.min.js");

const assets = path.resolve(__dirname, "../site");

async function twoToneMp3() {
  const encoder = await encoderApi.createEncoder("audio/mpeg",
    await fs.readFile(path.join(assets, "vendor/audio/mp3-0.7.0.wasm")));
  const sampleRate = 24000;
  const samples = Float32Array.from({ length: sampleRate * 3 }, (_, i) => {
    const pitch = i < sampleRate * 2 ? 240 : 360;
    return 0.3 * Math.sin(2 * Math.PI * pitch * i / sampleRate);
  });
  encoder.configure({ channels: 1, sampleRate, bitrate: 64 });
  const body = Buffer.from(encoder.encode([samples]));
  return Buffer.concat([body, Buffer.from(encoder.finalize())]);
}

// Independent of the export libraries: decode with the browser and count cycles.
async function measure(page, bytes) {
  return page.evaluate(async (base64) => {
    const raw = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const buffer = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(raw.buffer);
    const samples = buffer.getChannelData(0);
    function frequencyAt(fraction) {
      const start = Math.floor(samples.length * fraction);
      const frames = Math.floor(buffer.sampleRate / 5);
      let cycles = 0;
      for (let i = start; i < start + frames; i++) {
        if (samples[i] < 0 && samples[i + 1] >= 0) cycles++;
      }
      return cycles * buffer.sampleRate / frames;
    }
    return { duration: buffer.duration, firstHz: frequencyAt(0.22), lastHz: frequencyAt(0.82) };
  }, bytes.toString("base64"));
}

test("Listen and MP3 downloads share one recording and preserve pitch from −50% to +50%", async (t) => {
  const mp3 = await twoToneMp3();
  const audioRequests = [];
  let servedAudio = mp3;
  const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
    ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm" };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/audio") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      audioRequests.push(JSON.parse(Buffer.concat(chunks)));
      res.writeHead(200, { "Content-Type": "audio/mpeg", "X-Audio-Cache": "HIT" }).end(servedAudio);
      return;
    }
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/cdn-cgi/")) {
      res.writeHead(204).end();
      return;
    }
    const file = path.join(assets, url.pathname === "/" ? "index.html" : url.pathname);
    try {
      const content = await fs.readFile(file);
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" })
        .end(content);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = function (src) { return window.testPlayer = new NativeAudio(src); };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const slider = page.getByRole("slider", { name: "Audio speed" });
  assert.equal(await slider.inputValue(), "0");
  assert.equal(await slider.getAttribute("aria-valuetext"), "Original speed");
  assert.equal(await page.locator("#styleSelect").inputValue(), "mishkanTefilah");
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const control = await slider.boundingBox();
    const listen = await page.locator("#speechButton").boundingBox();
    assert.ok(control.x >= 0 && control.x + control.width <= listen.x && listen.x + listen.width <= width);
    assert.ok(control.y < listen.y + listen.height && control.y + control.height > listen.y);
  }
  const editor = page.locator("#hebrewInput");
  await editor.fill("שָׁלוֹם תּוֹרָה");
  await editor.evaluate(el => {
    el.setSelectionRange(0, el.value.indexOf(" "));
    el.dispatchEvent(new Event("select"));
  });
  await page.getByRole("button", { name: "Listen to audio" }).click();
  await page.getByRole("button", { name: "Stop audio" }).waitFor();
  assert.deepEqual(await page.evaluate(() => [testPlayer.playbackRate, testPlayer.preservesPitch]), [1, true]);
  await slider.press("Home");
  assert.equal(await page.evaluate(() => testPlayer.playbackRate), 0.5);
  await page.getByRole("button", { name: "Stop audio" }).click();

  const original = await measure(page, mp3);
  for (const percent of [-50, 50, 0]) {
    if (percent === 50) await slider.press("End");
    if (percent === 0) for (let i = 0; i < 10; i++) await slider.press("ArrowLeft");
    assert.equal(await slider.inputValue(), String(percent));
    const nextDownload = page.waitForEvent("download", { timeout: 15000 });
    await page.getByRole("button", { name: "Download audio" }).click();
    const download = await nextDownload;
    const bytes = await fs.readFile(await download.path());
    const rate = 1 + percent / 100;
    if (percent === 0) {
      assert.deepEqual(bytes, mp3);
      assert.equal(download.suggestedFilename(), "hebrew-audio.mp3");
    } else {
      assert.equal(download.suggestedFilename(), `hebrew-audio-${rate * 100}pct.mp3`);
      const rendered = await measure(page, bytes);
      assert.ok(Math.abs(rendered.duration - original.duration / rate) < 0.09, JSON.stringify(rendered));
      assert.ok(Math.abs(rendered.firstHz - 240) <= 5 && Math.abs(rendered.lastHz - 360) <= 5,
        JSON.stringify(rendered));
    }
  }
  assert.equal(audioRequests.length, 1);
  assert.equal(audioRequests[0].lexicon.length, 1);
  assert.equal(audioRequests[0].text, "שָׁלוֹם".normalize("NFC"));
  await slider.press("End");
  await page.selectOption("#styleSelect", "levShalem");
  await page.reload();
  assert.equal(await slider.inputValue(), "50");
  assert.equal(await page.locator("#styleSelect").inputValue(), "levShalem");
  servedAudio = Buffer.from("Invalid recording");
  await editor.fill("שָׁלוֹם");
  await slider.press("Home");
  await page.getByRole("button", { name: "Download audio" }).click();
  await page.getByText("The MP3 speed could not be adjusted.", { exact: false }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Download audio" }).isEnabled(), true);
  assert.deepEqual(errors, []);
});

import { Stretch } from "./vendor/audio/soundtouch-0.3.0.mjs";
import "./vendor/audio/wasm-media-encoders-0.7.0.min.js";

async function encodeAtTempo(samples, sampleRate, rate) {
  const encoder = await self.WasmMediaEncoder.createEncoder("audio/mpeg",
    new URL("./vendor/audio/mp3-0.7.0.wasm", import.meta.url).href);
  encoder.configure({ sampleRate, outputSampleRate: sampleRate, channels: 1, bitrate: 64 });
  const stretch = new Stretch(true);
  stretch.setParameters(sampleRate, 0, 0, 8);
  stretch.tempo = rate;

  // SoundTouch uses interleaved stereo. Duplicate the mono voice on input and
  // encode one channel on output, keeping only a short block of PCM in flight.
  const block = 4096;
  const stereo = new Float32Array(block * 2);
  const mono = new Float32Array(block);
  const parts = [];
  let inputFrame = 0;
  let remaining = Math.round(samples.length / rate);
  while (remaining > 0) {
    if (!stretch.outputBuffer.frameCount) {
      // Zero padding flushes the final analysis window, including a short last word.
      const count = Math.min(block, samples.length - inputFrame);
      for (let i = 0; i < count; i++) {
        stereo[2 * i] = stereo[2 * i + 1] = samples[inputFrame + i];
      }
      stereo.fill(0, count * 2);
      stretch.inputBuffer.putSamples(stereo, 0, block);
      stretch.process();
      inputFrame += count;
      continue;
    }
    const count = Math.min(block, stretch.outputBuffer.frameCount, remaining);
    stretch.outputBuffer.receiveSamples(stereo, count);
    for (let i = 0; i < count; i++) mono[i] = stereo[2 * i];
    const bytes = encoder.encode([mono.subarray(0, count)]);
    if (bytes.length) parts.push(bytes.slice());
    remaining -= count;
  }
  parts.push(encoder.finalize().slice());
  return new Blob(parts, { type: "audio/mpeg" });
}

self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await encodeAtTempo(data.samples, data.sampleRate, data.rate));
  } catch {
    self.postMessage(null);
  }
};

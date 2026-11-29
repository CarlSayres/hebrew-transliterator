// Only loaded for a download at an adjusted speed. Azure supplies mono 24 kHz MP3.
export async function exportAtTempo(blob, rate, signal) {
  signal.throwIfAborted();
  const context = new OfflineAudioContext(1, 1, 24000);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  signal.throwIfAborted();
  const samples = decoded.getChannelData(0);
  const worker = new Worker(new URL("./audio-export-worker.js?v=1", import.meta.url), { type: "module" });
  let onAbort;
  try {
    return await new Promise((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      worker.onmessage = ({ data }) => data instanceof Blob ? resolve(data) : reject(new Error("MP3 export failed"));
      worker.onerror = worker.onmessageerror = () => reject(new Error("MP3 export failed"));
      worker.postMessage({ samples, sampleRate: decoded.sampleRate, rate }, [samples.buffer]);
    });
  } finally {
    signal.removeEventListener("abort", onAbort);
    worker.terminate();
  }
}

// Grandmaster Go – background sample renderer (module worker). Receives
// {key, rate}, renders the sample with the same recipes as the main thread
// and transfers the PCM back, so instrument preparation never blocks the UI.
import { renderKey } from './audio-samples.js';

self.onmessage = (e) => {
  const { key, rate } = e.data;
  try {
    const { sr, chans } = renderKey(key, rate);
    self.postMessage({ key, sr, chans }, chans.map((c) => c.buffer));
  } catch (err) {
    self.postMessage({ key, error: String(err) });
  }
};

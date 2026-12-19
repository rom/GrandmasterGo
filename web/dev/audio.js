// Dev page for the audio module: every track and sound effect, mixer,
// intensity; plus offline-render analysis hooks used by the headless tests.
import { initI18n, t, translateDOM } from '../js/i18n.js';
import { AudioEngine, TRACKS, SFX_NAMES } from '../js/audio.js';

await initI18n({ base: '../' });
translateDOM();

const $ = (id) => document.getElementById(id);
const audio = new AudioEngine({ musicVolume: 0.6, sfxVolume: 0.8 });
window.audio = audio;

const mk = (parent, label, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', () => { audio.unlock(); fn(b); });
  parent.appendChild(b);
  return b;
};

const trackButtons = {};
for (const id of TRACKS) trackButtons[id] = mk($('tracks'), t(`audio.tracks.${id}`), () => audio.playMusic(id));
let capN = 1;
for (const name of SFX_NAMES) {
  mk($('sfx'), t(`audio.sfx.${name}`), () => {
    const o = { pan: (Math.random() - 0.5) * 0.6 };
    if (name === 'capture') { o.variant = capN; capN = capN >= 12 ? 1 : capN * 2; }
    if (name === 'count') { o.variant = capN++ % 15; }
    audio.sfx(name, o);
  });
}
$('unlock').addEventListener('click', () => audio.unlock());
$('stop').addEventListener('click', () => audio.stopMusic());
$('mv').addEventListener('input', (e) => audio.setMusicVolume(+e.target.value));
$('sv').addEventListener('input', (e) => audio.setSfxVolume(+e.target.value));
$('iv').addEventListener('input', (e) => audio.setIntensity(+e.target.value));
$('mute').addEventListener('change', (e) => audio.setMuted(e.target.checked));
$('pause').addEventListener('change', (e) => audio.setPaused(e.target.checked));
$('duck').addEventListener('change', (e) => audio.duck(e.target.checked));

setInterval(() => {
  const cur = audio.currentTrack;
  for (const [id, b] of Object.entries(trackButtons)) b.classList.toggle('on', id === cur);
  $('now').textContent = cur ? t(`audio.tracks.${cur}`) : '';
  $('stats').textContent = t('audio.dev.stats', { live: audio.stats.live, events: audio._cur ? audio._cur.seq.events : 0, ms: Math.round(audio.stats.schedMs) });
}, 250);

/* ------------------------------------------------------------------ *
 * Offline analysis hooks (used by the Playwright test).               *
 * ------------------------------------------------------------------ */

function analyse(buf, win = 2) {
  const sr = buf.sampleRate;
  const chans = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
  let peak = 0, nan = 0, sum = 0, clip = 0, dc = 0;
  const n = buf.length;
  const W = Math.floor(win * sr);
  const wins = [];
  let ws = 0, wc = 0;
  for (let i = 0; i < n; i++) {
    let s2 = 0;
    for (const c of chans) {
      const x = c[i];
      if (!Number.isFinite(x)) { nan++; continue; }
      const a = Math.abs(x);
      if (a > peak) peak = a;
      if (a > 0.99) clip++;
      s2 += x * x; dc += x;
    }
    sum += s2; ws += s2; wc++;
    if (wc === W) { wins.push(Math.sqrt(ws / (W * chans.length))); ws = 0; wc = 0; }
  }
  const db = (x) => (x > 0 ? 20 * Math.log10(x) : -200);
  return { peak: +peak.toFixed(4), peakDb: +db(peak).toFixed(1), rmsDb: +db(Math.sqrt(sum / (n * chans.length))).toFixed(1), nan, clip, dc: +(dc / (n * chans.length)).toExponential(2),
    winDb: wins.map((w) => +db(w).toFixed(1)) };
}

function toWav16(buf, everyN = 1) {
  const chans = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
  const len = Math.floor(buf.length / everyN);
  const out = new Int16Array(len * chans.length);
  let o = 0;
  for (let i = 0; i < len; i++) for (const c of chans) out[o++] = Math.max(-32767, Math.min(32767, Math.round(c[i * everyN] * 32767)));
  const bytes = new Uint8Array(out.buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/**
 * Renders a track offline. opts: {intensity, rampTo, sr, wav, step}
 * Returns analysis + node/voice statistics (+ base64 PCM if wav).
 */
window.renderTrack = async (id, seconds, { intensity = 0, rampTo, sr = 48000, wav = false, step = 0.25, sfx, log = false, only } = {}) => {
  const ctx = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
  const eng = new AudioEngine({ context: ctx, manual: true });
  eng.unlock();
  eng.setIntensity(intensity);
  eng.intensityValue = intensity;
  if (log) eng.log = [];
  if (only) eng.layerFilter = (n) => n === only;
  if (id) eng.playMusic(id, { fade: 0 });
  const live = [];
  const wall0 = performance.now();
  for (let tt = step; tt < seconds; tt += step) {
    const at = tt;
    ctx.suspend(at).then(() => {
      if (rampTo !== undefined && Math.abs(at - seconds / 2) < step / 2) eng.setIntensity(rampTo);
      if (sfx) for (const [when, name, o] of sfx) if (when >= at - step && when < at) eng.sfx(name, o || {});
      eng.pump(at);
      live.push(eng.stats.live);
      ctx.resume();
    });
  }
  const buf = await ctx.startRendering();
  const res = analyse(buf);
  res.wallMs = Math.round(performance.now() - wall0);
  res.schedMs = +eng.stats.schedMs.toFixed(1);
  res.renderSampleMs = +eng.bank.renderMs.toFixed(1);
  res.created = eng.stats.created;
  res.events = eng._cur ? eng._cur.seq.events : 0;
  res.liveMax = Math.max(...live);
  res.liveQuarters = [0.25, 0.5, 0.75, 1].map((q) => live[Math.min(live.length - 1, Math.floor(live.length * q) - 1)]);
  res.liveEnd = eng.stats.live;
  if (wav) { res.wav = toWav16(buf); res.sr = sr; }
  if (log) res.log = eng.log;
  return res;
};

/** Renders one sound effect offline (4 s by default). */
window.renderSfx = async (name, o = {}, seconds = 4, { wav = false, sr = 48000 } = {}) => {
  const ctx = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
  const eng = new AudioEngine({ context: ctx, manual: true });
  eng.unlock();
  eng.sfx(name, o);
  const buf = await ctx.startRendering();
  const res = analyse(buf, 0.25);
  res.renderSampleMs = +eng.bank.renderMs.toFixed(1);
  if (wav) { res.wav = toWav16(buf); res.sr = sr; }
  return res;
};
window.devReady = true;

// Grandmaster Go – sample bank: every percussive / plucked sound is rendered
// once (lazily, on first use) from the recipes below into an AudioBuffer.
// Recipes are data-driven physical-ish models (modal synthesis, filtered
// noise, Karplus–Strong strings) built with ./audio-dsp.js.

import {
  rng, mtof, modal, noiseBurst, expEnv, ksPluck, normalize, fadeEdges, dcBlock, Biquad, toBuffer, onePoleCoef, reverbIR,
} from './audio-dsp.js';

const jit = (R, x, amt) => x * (1 + (R() - 0.5) * 2 * amt);

/** Pre-rendered takes per string note (alternated on repeated notes). */
export const PLUCK_VARIANTS = 1;

/* ------------------------------------------------------------------ *
 * Plucked-string instruments (Karplus–Strong recipes)                  *
 * ------------------------------------------------------------------ */
export const PLUCKS = {
  // 13-string koto, silk/tetron strings, ivory tsume picks: bright, woody box
  koto: { t60: 2.6, damp: 0.22, pick: 0.11, excite: 0.8, noise: 0.25, click: 0.25, clickFreq: 4200, detune: 0.7,
    body: [[185, 4, 0.5], [370, 5, 0.35], [720, 6, 0.22], [1350, 4, 0.12]], dur: 2.8 },
  // gayageum: silk strings plucked with bare fingers, warm and round
  gayageum: { t60: 3.0, damp: 0.42, pick: 0.2, excite: 0.35, noise: 0.15, click: 0.04, clickFreq: 2000, detune: 0.5,
    body: [[150, 4, 0.55], [300, 5, 0.35], [610, 5, 0.18]], dur: 3.0 },
  // guzheng: steel-wound strings, finger picks, long shimmering sustain
  guzheng: { t60: 4.6, damp: 0.16, pick: 0.09, excite: 0.9, noise: 0.3, click: 0.25, clickFreq: 5200, detune: 1.1, polarMix: 0.45,
    body: [[210, 4, 0.35], [460, 4, 0.25], [1000, 3, 0.16]], dur: 3.8 },
  // biwa: big wooden bachi plectrum, sawari buzz
  biwa: { t60: 2.0, damp: 0.3, pick: 0.07, excite: 0.85, noise: 0.35, click: 0.7, clickFreq: 2600, detune: 0.6, buzz: 0.55,
    body: [[160, 3, 0.55], [420, 4, 0.4], [900, 3, 0.2]], dur: 2.3 },
};

/* ------------------------------------------------------------------ *
 * Percussion & effects recipes                                         *
 * each: { sr, variants, stereo?, render(sr, R, v) → Float32Array|[L,R] } *
 * ------------------------------------------------------------------ */

const MEMBRANE = [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5];

function drum(sr, R, { f0, t60 = 0.8, dur = 1.4, glide = 0.12, glideT = 0.05, stick = 0.5, stickF = 1400, slap = 0.3, crack = 0.1, crackF = 2500, modes = 6, body = 0.4 }) {
  const out = new Float32Array(Math.floor(dur * sr));
  const amps = [1, 0.55, 0.38, 0.28, 0.2, 0.15, 0.1, 0.08];
  const ms = [];
  for (let i = 0; i < modes; i++) {
    ms.push({ f: jit(R, f0 * MEMBRANE[i], 0.01), a: amps[i], t60: t60 * Math.pow(0.62, i), glide, glideT, attack: 0.0015 });
  }
  if (body) ms.push({ f: f0 * 0.7, a: body, t60: t60 * 0.6, glide: glide * 0.5, glideT, attack: 0.004 });
  modal(sr, dur, ms, { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.0005, 0.012), [['lowpass', stickF, 0.7]], { out, gain: stick, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.001, 0.03), [['bandpass', f0 * 4, 1.2]], { out, gain: slap * 2, seed: (R() * 1e9) | 0 });
  if (crack) noiseBurst(sr, dur, expEnv(0.0002, 0.004), [['bandpass', crackF, 1.5]], { out, gain: crack * 3, seed: (R() * 1e9) | 0 });
  dcBlock(out, sr, 25);
  normalize(out, 0.9);
  return fadeEdges(out, sr, 0, 60);
}

function wood(sr, R, freqs, { t60 = 0.06, dur = 0.4, click = 0.6, clickF = 3000, amps } = {}) {
  const out = new Float32Array(Math.floor(dur * sr));
  modal(sr, dur, freqs.map((f, i) => ({ f: jit(R, f, 0.02), a: amps ? amps[i] : 1 / (i + 1), t60: t60 * Math.pow(0.8, i), attack: 0.0003 })), { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.0001, 0.0015), [['bandpass', clickF, 0.9]], { out, gain: click * 3, seed: (R() * 1e9) | 0 });
  normalize(out, 0.9);
  return fadeEdges(out, sr, 0, 20);
}

/** The star of the show: a slate stone snapped onto a thick kaya board. */
function stone(sr, R, soft) {
  const dur = 0.45;
  const out = new Float32Array(Math.floor(dur * sr));
  const seed = () => (R() * 1e9) | 0;
  const hard = soft ? 0.45 : 1;
  // 1. the impact: an extremely short broadband crack with a 2.5–4 kHz edge
  noiseBurst(sr, dur, expEnv(0.00005, 0.00045 + R() * 0.0003),
    [['highpass', 700, 0.7], ['peaking', jit(R, 3100, 0.12), 1.1, 7]], { out, gain: 1.3 * hard, seed: seed() });
  // 2. kaya surface: woody "pachi" ring, 1.5–4.5 kHz, decays within ~60 ms
  const surf = [1580, 2120, 2650, 3250, 3900, 4600];
  modal(sr, dur, surf.map((f, i) => ({ f: jit(R, f, 0.05), a: (0.5 - i * 0.06) * hard, t60: jit(R, 0.075 - i * 0.008, 0.15), attack: 0.0002 })), { out, seed: seed() });
  // 3. the slate stone itself: tiny, glassy high modes
  modal(sr, dur, [6300, 8700, 11200].map((f, i) => ({ f: jit(R, f, 0.05), a: 0.09 * hard / (i + 1), t60: 0.03, attack: 0.0001 })), { out, seed: seed() });
  // 4. the thick block body + the carved cavity (heso): resonant low-mid "tok"
  const bodyModes = [[112, 0.22, 0.16], [205, 0.42, 0.17], [318, 0.38, 0.13], [470, 0.3, 0.1], [690, 0.24, 0.08], [980, 0.2, 0.06], [1270, 0.15, 0.05]];
  modal(sr, dur, bodyModes.map(([f, a, t]) => ({ f: jit(R, f, 0.04), a: a * (soft ? 1.1 : 1), t60: jit(R, t, 0.1), attack: 0.0008 })), { out, seed: seed() });
  // low thump of the board receiving the energy
  noiseBurst(sr, dur, expEnv(0.0005, 0.006), [['lowpass', 600, 0.8]], { out, gain: 0.9, seed: seed() });
  // 5. sometimes the stone settles: a second, smaller click a few ms later
  if (R() < 0.55) {
    const d = 0.006 + R() * 0.012;
    noiseBurst(sr, dur, expEnv(0.00005, 0.0003), [['highpass', 1500, 0.7], ['peaking', 3600, 1, 6]], { out, gain: (0.2 + R() * 0.15) * hard, delay: d, seed: seed() });
  }
  if (soft) new Biquad('lowpass', 3200, 0.6, sr).run(out);
  dcBlock(out, sr, 40);
  normalize(out, 0.92);
  return fadeEdges(out, sr, 0, 40);
}

function chimeTone(sr, f, R, { dur = 3.5, t60 = 3, click = 0.15 } = {}) {
  const out = new Float32Array(Math.floor(dur * sr));
  const ratios = [1, 2.756, 5.404, 8.933];
  const amps = [1, 0.5, 0.26, 0.12];
  modal(sr, dur, ratios.map((r, i) => ({ f: f * r, a: amps[i], t60: t60 * Math.pow(0.55, i), beat: i ? 0 : 0.6, attack: 0.0005 })), { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.0001, 0.001), [['highpass', 4000, 0.7]], { out, gain: click, seed: (R() * 1e9) | 0 });
  normalize(out, 0.85);
  return fadeEdges(out, sr, 0, 200);
}

function thunder(sr, R) {
  const dur = 9;
  const len = Math.floor(dur * sr);
  const chans = [];
  for (let c = 0; c < 2; c++) {
    const r = rng((R() * 1e9) | 0);
    const out = new Float32Array(len);
    // bursts of rumble at random times (rolling), decaying overall
    const bursts = [];
    let t = 0.05 + r() * 0.15;
    while (t < 6.5) { bursts.push([t, 0.25 + r() * 0.9, (1 - t / 7.5) * (0.4 + r() * 0.6)]); t += 0.12 + r() * 0.7; }
    const lp1 = new Biquad('lowpass', 180, 0.6, sr), lp2 = new Biquad('lowpass', 520, 0.6, sr);
    const envs = new Float32Array(len);
    for (const [bt, bd, ba] of bursts) {
      const s0 = Math.floor(bt * sr), s1 = Math.min(len, s0 + Math.floor(bd * 5 * sr));
      const k = Math.exp(-1 / (bd * sr)), ra = Math.floor(0.04 * sr);
      let e = ba;
      for (let i = s0; i < s1; i++) { envs[i] += e * Math.min(1, (i - s0) / ra); e *= k; }
    }
    let brown = 0;
    for (let i = 0; i < len; i++) {
      const env = envs[i];
      brown = 0.985 * brown + (r() * 2 - 1) * 0.15;
      const w = r() * 2 - 1;
      out[i] = lp1.process(brown) * env * 3 + lp2.process(w) * env * 0.35;
    }
    // initial crack
    noiseBurst(sr, dur, expEnv(0.003, 0.08), [['highpass', 250, 0.7], ['lowpass', 3500, 0.7]], { out, gain: 0.35, seed: (r() * 1e9) | 0 });
    dcBlock(out, sr, 25);
    chans.push(fadeEdges(out, sr, 5, 800));
  }
  normalize(chans, 0.9);
  return chans;
}

function gongTamTam(sr, R) {
  const dur = 7;
  const out = new Float32Array(Math.floor(dur * sr));
  const modes = [];
  for (let i = 0; i < 48; i++) {
    const f = 70 * Math.pow(2, R() * 6.6); // 70 Hz … 6.8 kHz
    const hi = Math.log2(f / 70) / 6.6;
    modes.push({ f, a: (0.6 + R() * 0.6) / Math.pow(f / 70, 0.45), t60: 2.2 + R() * 4 - hi * 2, attack: 0.002 + hi * hi * (0.3 + R() * 0.6), beat: R() < 0.3 ? 0.4 + R() : 0 });
  }
  modes.push({ f: 72, a: 1.4, t60: 5, attack: 0.01, beat: 0.25 });
  modes.push({ f: 108, a: 0.8, t60: 4, attack: 0.01 });
  modal(sr, dur, modes, { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.002, 0.03), [['lowpass', 300, 0.7]], { out, gain: 0.6, seed: (R() * 1e9) | 0 });
  // shimmer bloom: slowly swelling high noise
  noiseBurst(sr, dur, (t) => Math.min(1, t / 0.8) * Math.exp(-t / 2.2), [['bandpass', 3800, 0.8]], { out, gain: 0.08, seed: (R() * 1e9) | 0 });
  dcBlock(out, sr, 30);
  normalize(out, 0.9);
  return fadeEdges(out, sr, 0, 600);
}

function templeBell(sr, R, f0 = 73) {
  const dur = 12;
  const out = new Float32Array(Math.floor(dur * sr));
  // partials of a bonshō: ratio, amp, t60, beating (Hz) – the slow wavering
  const P = [[0.5, 0.45, 20, 0.18], [1, 1, 15, 0.35], [1.47, 0.42, 11, 0.5], [2.01, 0.55, 9, 0.7], [2.53, 0.4, 7, 0.9],
    [3.0, 0.3, 6, 1.1], [3.66, 0.26, 4.8, 1.4], [4.32, 0.2, 3.8, 1.7], [5.24, 0.13, 3, 2.1], [6.3, 0.09, 2.3, 2.6], [7.71, 0.06, 1.7, 3.1], [9.1, 0.04, 1.2, 3.5]];
  modal(sr, dur, P.map(([r, a, t, b]) => ({ f: f0 * r * jit(R, 1, 0.003), a, t60: t, beat: b, attack: 0.003 })), { out, seed: (R() * 1e9) | 0 });
  // the shumoku log striking the bell
  noiseBurst(sr, dur, expEnv(0.001, 0.04), [['lowpass', 700, 0.7]], { out, gain: 0.6, seed: (R() * 1e9) | 0 });
  modal(sr, dur, [{ f: 160, a: 0.4, t60: 0.15 }, { f: 290, a: 0.25, t60: 0.1 }], { out, seed: (R() * 1e9) | 0 });
  dcBlock(out, sr, 20);
  normalize(out, 0.9);
  return fadeEdges(out, sr, 0, 1500);
}

function rin(sr, R, f0 = 680) {
  const dur = 7;
  const out = new Float32Array(Math.floor(dur * sr));
  const P = [[1, 1, 8, 0.9], [2.71, 0.45, 4.5, 1.6], [5.15, 0.25, 2.6, 2.4], [8.2, 0.12, 1.5, 3], [11.9, 0.06, 0.9, 4]];
  modal(sr, dur, P.map(([r, a, t, b]) => ({ f: f0 * r, a, t60: t, beat: b, attack: 0.001 })), { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.0002, 0.002), [['bandpass', 3000, 1]], { out, gain: 0.25, seed: (R() * 1e9) | 0 });
  normalize(out, 0.85);
  return fadeEdges(out, sr, 0, 800);
}

function luo(sr, R, { f0, glide, dur, t60 }) {
  const out = new Float32Array(Math.floor(dur * sr));
  const ratios = [1, 1.47, 2.09, 2.56, 3.2, 3.9, 4.7];
  modal(sr, dur, ratios.map((r, i) => ({ f: jit(R, f0 * r, 0.01), a: 1 / (1 + i * 0.7), t60: t60 * Math.pow(0.75, i), glide, glideT: 0.15, attack: 0.001 })), { out, seed: (R() * 1e9) | 0 });
  noiseBurst(sr, dur, expEnv(0.0005, 0.01), [['bandpass', f0 * 3, 1]], { out, gain: 0.5, seed: (R() * 1e9) | 0 });
  normalize(out, 0.9);
  return fadeEdges(out, sr, 0, 300);
}

function brush(sr, R, dur = 0.7) {
  const len = Math.floor(dur * sr);
  const out = new Float32Array(len);
  const bp = new Biquad('bandpass', jit(R, 3200, 0.2), 0.8, sr), hp = new Biquad('highpass', 900, 0.7, sr);
  let grain = 0;
  const ga = onePoleCoef(60, sr);
  const peak = 0.25 + R() * 0.2;
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const env = t < peak ? Math.pow(t / peak, 1.5) : Math.pow(1 - (t - peak) / (1 - peak), 2.2);
    grain += ga * ((R() * 2 - 1) - grain);
    const tex = 0.55 + Math.abs(grain) * 6; // fibres of the paper
    bp.set('bandpass', 2200 + 2600 * env, 0.8, sr);
    out[i] = hp.process(bp.process((R() * 2 - 1) * env * tex));
  }
  normalize(out, 0.8);
  return fadeEdges(out, sr, 2, 30);
}

function fan(sr, R, opening) {
  const dur = 0.55;
  const out = new Float32Array(Math.floor(dur * sr));
  const ribs = 11;
  for (let i = 0; i < ribs; i++) {
    const p = i / (ribs - 1);
    const t = 0.02 + (opening ? Math.pow(p, 0.8) : Math.pow(p, 1.25)) * 0.32;
    modal(sr, dur, [{ f: jit(R, 3400, 0.15), a: 0.25, t60: 0.02, delay: t }, { f: jit(R, 5200, 0.15), a: 0.15, t60: 0.015, delay: t }], { out, seed: (R() * 1e9) | 0 });
  }
  noiseBurst(sr, dur, (t) => Math.sin(Math.PI * Math.min(1, t / 0.4)) * 0.6, [['bandpass', opening ? 2800 : 2200, 0.7]], { out, gain: 0.35, seed: (R() * 1e9) | 0 });
  // final clack of the guard sticks
  const end = opening ? 0.37 : 0.36;
  modal(sr, dur, [{ f: 1100, a: 0.6, t60: 0.05, delay: end }, { f: 2300, a: 0.4, t60: 0.04, delay: end }, { f: 3700, a: 0.2, t60: 0.03, delay: end }], { out, seed: (R() * 1e9) | 0 });
  normalize(out, 0.8);
  return fadeEdges(out, sr, 0, 30);
}

function firework(sr, R) {
  const dur = 3;
  const chans = [];
  const boomSeed = (R() * 1e9) | 0;
  for (let c = 0; c < 2; c++) {
    const r = rng(boomSeed + c);
    const out = new Float32Array(Math.floor(dur * sr));
    modal(sr, dur, [{ f: 48, a: 1, t60: 1.1, glide: 0.6, glideT: 0.08 }, { f: 75, a: 0.5, t60: 0.6, glide: 0.5, glideT: 0.06 }], { out, seed: boomSeed });
    noiseBurst(sr, dur, expEnv(0.001, 0.12), [['lowpass', 900, 0.7]], { out, gain: 0.7, seed: boomSeed + 7 });
    // crackle: hundreds of tiny sparks
    const n = 140 + Math.floor(r() * 80);
    for (let i = 0; i < n; i++) {
      const at = 0.18 + Math.pow(r(), 0.7) * 2.2;
      const s = Math.floor(at * sr);
      const a = (0.15 + r() * 0.35) * Math.exp(-(at - 0.2) / 1.6);
      const L = Math.floor((0.0004 + r() * 0.0012) * sr);
      for (let k = 0; k < L && s + k < out.length; k++) out[s + k] += (r() * 2 - 1) * a * (1 - k / L);
    }
    new Biquad('highpass', 60, 0.7, sr).run(out);
    chans.push(fadeEdges(out, sr, 0, 300));
  }
  normalize(chans, 0.9);
  return chans;
}

/** Suzumushi (bell cricket) song: tremolo "riiin" chirps. */
function cricket(sr, R) {
  const dur = 2.6;
  const out = new Float32Array(Math.floor(dur * sr));
  const f = jit(R, 4300, 0.05);
  let t = 0.05;
  while (t < dur - 0.5) {
    const len = 0.22 + R() * 0.2, s0 = Math.floor(t * sr), n = Math.floor(len * sr);
    const am = 38 + R() * 10;
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      const tt = i / sr;
      const env = Math.min(1, tt / 0.02) * Math.min(1, (len - tt) / 0.05);
      const trem = 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * am * tt));
      out[s0 + i] += (Math.sin(2 * Math.PI * f * tt) + 0.12 * Math.sin(4 * Math.PI * f * tt)) * env * trem;
    }
    t += len + 0.12 + R() * 0.35;
  }
  normalize(out, 0.7);
  return fadeEdges(out, sr, 0, 100);
}

export const DEFS = {
  // reverb impulse responses (temple hall, small wooden room)
  'ir-hall': { sr: 'ctx', variants: 1, render: (sr) => reverbIR(sr, 3.4, { predelay: 0.025, bright: 7000, dark: 1200, seed: 5 }) },
  'ir-room': { sr: 'ctx', variants: 1, render: (sr) => reverbIR(sr, 0.9, { predelay: 0.006, bright: 9000, dark: 2500, early: 12, seed: 9 }) },
  cricket: { sr: 'ctx', variants: 3, render: (sr, R) => cricket(sr, R) },
  stone: { sr: 'ctx', variants: 8, render: (sr, R) => stone(sr, R, false) },
  'stone-soft': { sr: 'ctx', variants: 4, render: (sr, R) => stone(sr, R, true) },
  'stone-stone': { sr: 'ctx', variants: 6, render: (sr, R) => wood(sr, R, [3700, 5300, 7600, 10100], { t60: 0.04, dur: 0.18, click: 0.5, clickF: 5000, amps: [1, 0.8, 0.5, 0.3] }) },
  lid: { sr: 'ctx', variants: 5, render: (sr, R) => wood(sr, R, [360, 610, 990, 1480, 2250, 3100], { t60: 0.09, dur: 0.3, click: 0.35, clickF: 2500, amps: [0.6, 1, 0.8, 0.6, 0.4, 0.25] }) },
  thud: { sr: 24000, variants: 3, render: (sr, R) => { const o = wood(sr, R, [120, 190, 260, 410], { t60: 0.12, dur: 0.4, click: 0.05, clickF: 600, amps: [1, 0.8, 0.5, 0.2] }); new Biquad('lowpass', 700, 0.7, sr).run(o); return normalize(o, 0.9); } },
  taiko: { sr: 32000, variants: 4, render: (sr, R) => drum(sr, R, { f0: jit(R, 96, 0.03), t60: 0.9, dur: 1.5, glide: 0.14, stick: 0.5, slap: 0.25, crack: 0.08 }) },
  odaiko: { sr: 24000, variants: 3, render: (sr, R) => drum(sr, R, { f0: jit(R, 52, 0.03), t60: 1.9, dur: 2.8, glide: 0.18, glideT: 0.08, stick: 0.35, stickF: 900, slap: 0.15, crack: 0.05, crackF: 1500, body: 0.6 }) },
  shime: { sr: 'ctx', variants: 4, render: (sr, R) => drum(sr, R, { f0: jit(R, 340, 0.03), t60: 0.22, dur: 0.5, glide: 0.05, stick: 0.5, stickF: 3000, slap: 0.4, crack: 0.5, crackF: 3200, modes: 5, body: 0.2 }) },
  ka: { sr: 'ctx', variants: 3, render: (sr, R) => wood(sr, R, [880, 1630, 2700, 3900], { t60: 0.05, dur: 0.25, click: 0.6, clickF: 3500 }) },
  tsuri: { sr: 24000, variants: 2, render: (sr, R) => drum(sr, R, { f0: jit(R, 68, 0.02), t60: 1.5, dur: 2.4, glide: 0.06, stick: 0.25, stickF: 500, slap: 0.1, crack: 0, body: 0.5 }) },
  kakko: { sr: 'ctx', variants: 4, render: (sr, R) => drum(sr, R, { f0: jit(R, 430, 0.03), t60: 0.13, dur: 0.3, glide: 0.04, stick: 0.4, stickF: 3500, slap: 0.3, crack: 0.45, crackF: 4000, modes: 4, body: 0.1 }) },
  'janggu-gung': { sr: 24000, variants: 3, render: (sr, R) => drum(sr, R, { f0: jit(R, 108, 0.03), t60: 0.55, dur: 0.9, glide: 0.08, stick: 0.3, stickF: 700, slap: 0.35, crack: 0, body: 0.5 }) },
  'janggu-chae': { sr: 'ctx', variants: 4, render: (sr, R) => drum(sr, R, { f0: jit(R, 330, 0.03), t60: 0.16, dur: 0.35, glide: 0.03, stick: 0.3, stickF: 4000, slap: 0.2, crack: 0.75, crackF: 3000, modes: 5, body: 0.15 }) },
  kotsuzumi: { sr: 'ctx', variants: 3, render: (sr, R) => drum(sr, R, { f0: jit(R, 250, 0.03), t60: 0.45, dur: 0.7, glide: 0.25, glideT: 0.04, stick: 0.15, stickF: 1800, slap: 0.5, crack: 0.1, modes: 4, body: 0.3 }) },
  hyoshigi: { sr: 'ctx', variants: 3, render: (sr, R) => wood(sr, R, [1900, 2750, 4300, 6100], { t60: 0.1, dur: 0.35, click: 0.9, clickF: 4500, amps: [1, 0.7, 0.4, 0.2] }) },
  muyu: { sr: 'ctx', variants: 3, render: (sr, R) => wood(sr, R, [640, 1490, 2310], { t60: 0.14, dur: 0.35, click: 0.4, clickF: 2500, amps: [1, 0.45, 0.25] }) },
  tick: { sr: 'ctx', variants: 2, render: (sr, R, v) => wood(sr, R, v ? [2050, 3300, 5100] : [2600, 4100, 6300], { t60: 0.025, dur: 0.12, click: 0.8, clickF: 5000 }) },
  xiaoluo: { sr: 'ctx', variants: 2, render: (sr, R) => luo(sr, R, { f0: jit(R, 880, 0.02), glide: -0.11, dur: 2, t60: 1.3 }) },
  daluo: { sr: 32000, variants: 2, render: (sr, R) => luo(sr, R, { f0: jit(R, 240, 0.02), glide: 0.1, dur: 4, t60: 2.8 }) },
  gong: { sr: 24000, variants: 2, render: (sr, R) => gongTamTam(sr, R) },
  bell: { sr: 16000, variants: 2, render: (sr, R, v) => templeBell(sr, R, v ? 82 : 73) },
  rin: { sr: 'ctx', variants: 2, render: (sr, R, v) => rin(sr, R, v ? 760 : 680) },
  thunder: { sr: 16000, variants: 2, render: (sr, R) => thunder(sr, R) },
  brush: { sr: 'ctx', variants: 4, render: (sr, R, v) => brush(sr, R, 0.45 + v * 0.12) },
  'fan-open': { sr: 'ctx', variants: 2, render: (sr, R) => fan(sr, R, true) },
  'fan-close': { sr: 'ctx', variants: 2, render: (sr, R) => fan(sr, R, false) },
  firework: { sr: 32000, variants: 3, render: (sr, R) => firework(sr, R) },
};

/**
 * Renders a sample from its cache key, on the main thread or in the worker:
 *   "name#v"        recipe from DEFS, variant v
 *   "inst@midi#v"   plucked string note
 *   "chime@midi"    wind-chime tube
 * @param {string} key
 * @param {number} ctxRate the AudioContext sample-rate
 * @returns {{sr: number, chans: Float32Array[]}}
 */
export function renderKey(key, ctxRate) {
  const at = key.indexOf('@');
  if (at > 0) {
    const inst = key.slice(0, at);
    const [m, vv] = key.slice(at + 1).split('#');
    const midi = Number(m), v = Number(vv || 0);
    if (inst === 'chime') return { sr: ctxRate, chans: [chimeTone(ctxRate, mtof(midi), rng(midi * 3 + 1))] };
    // 32 kHz is plenty for strings and keeps the cache small on phones
    const sr = Math.min(ctxRate, 32000);
    return { sr, chans: [ksPluck(sr, mtof(midi), { ...PLUCKS[inst], seed: midi * 13 + v * 101 + 5 })] };
  }
  const [name, vv] = key.split('#');
  const d = DEFS[name];
  if (!d) throw new Error(`unknown sample ${name}`);
  const v = Number(vv || 0);
  const sr = d.sr === 'ctx' ? ctxRate : d.sr;
  const out = d.render(sr, rng(1000 + v * 7919 + name.length * 31), v);
  return { sr, chans: Array.isArray(out) ? out : [out] };
}

/**
 * Lazily rendered, cached AudioBuffers. Rendering can be off-loaded to a
 * worker (see request()); anything still missing when needed is rendered
 * synchronously.
 */
export class SampleBank {
  /** @param {BaseAudioContext} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cache = new Map();
    this.pending = new Set();
    this.waiting = new Map();
    this.renderMs = 0;
    this.worker = null;
  }

  /** Uses a module worker (audio-worker.js) for background rendering. */
  attachWorker(worker) {
    this.worker = worker;
    worker.onmessage = (e) => {
      const { key, sr, chans, error } = e.data;
      this.pending.delete(key);
      if (!error && !this.cache.has(key)) this.cache.set(key, toBuffer(this.ctx, sr, chans));
      const cbs = this.waiting.get(key);
      if (cbs) { this.waiting.delete(key); for (const cb of cbs) cb(this.cache.get(key) || this._key(key)); }
    };
  }

  /** Calls cb(buffer) once `key` is rendered (worker if possible, else now). */
  whenReady(key, cb) {
    if (this.cache.has(key) || !this.worker) { cb(this._key(key)); return; }
    if (!this.waiting.has(key)) this.waiting.set(key, []);
    this.waiting.get(key).push(cb);
    this.request([key]);
  }

  /** Asks the worker (if any) to pre-render these keys. Returns false without worker. */
  request(keys) {
    if (!this.worker) return false;
    for (const key of keys) {
      if (this.cache.has(key) || this.pending.has(key)) continue;
      this.pending.add(key);
      this.worker.postMessage({ key, rate: this.ctx.sampleRate });
    }
    return true;
  }

  /** Number of keys still being rendered in the worker. */
  get backlog() { return this.pending.size; }

  _key(key) {
    let b = this.cache.get(key);
    if (!b) {
      const t0 = performance.now();
      const { sr, chans } = renderKey(key, this.ctx.sampleRate);
      b = toBuffer(this.ctx, sr, chans);
      this.cache.set(key, b);
      this.renderMs += performance.now() - t0;
    }
    return b;
  }

  /** Number of variants of a recipe. */
  variants(name) { return DEFS[name]?.variants || 1; }

  /** Cache key of sample `name` (variant undefined → random). */
  key(name, variant) {
    const d = DEFS[name];
    if (!d) throw new Error(`unknown sample ${name}`);
    const v = variant === undefined ? Math.floor(Math.random() * d.variants) : Math.abs(variant | 0) % d.variants;
    return `${name}#${v}`;
  }

  /** Gets sample `name`; variant undefined → random variant. */
  get(name, variant) { return this._key(this.key(name, variant)); }

  /** Cache key of a plucked string note. */
  pluckKey(inst, midi, variant = 0) { return `${inst}@${midi}#${variant % PLUCK_VARIANTS}`; }

  /** Plucked string note (Karplus–Strong) at a MIDI pitch. */
  pluck(inst, midi, variant = 0) { return this._key(this.pluckKey(inst, midi, variant)); }

  /** Wind-chime tube at a MIDI pitch. */
  chime(midi) { return this._key(`chime@${midi}`); }

  /** Frees cached string notes of instruments not in `keep` (a Set). */
  trimPlucks(keep) {
    for (const k of [...this.cache.keys()]) {
      const at = k.indexOf('@');
      if (at > 0 && PLUCKS[k.slice(0, at)] && !keep.has(k.slice(0, at))) this.cache.delete(k);
    }
  }

  /** Approximate cache size in bytes. */
  get bytes() {
    let n = 0;
    for (const b of this.cache.values()) n += b.length * b.numberOfChannels * 4;
    return n;
  }

  /** A time-reversed copy of a sample (for swells). */
  reversed(name, variant = 0) {
    const key = `${name}#${variant}#rev`;
    let b = this.cache.get(key);
    if (!b) {
      const src = this.get(name, variant);
      b = this.ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
      for (let c = 0; c < src.numberOfChannels; c++) b.copyToChannel(src.getChannelData(c).slice().reverse(), c);
      this.cache.set(key, b);
    }
    return b;
  }
}

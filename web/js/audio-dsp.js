// Grandmaster Go – offline DSP helpers for the audio engine.
//
// Everything here runs synchronously on plain Float32Arrays and is used to
// pre-render instrument samples (Karplus–Strong strings, modal percussion,
// bells, gongs, stone clicks …) and the reverb impulse responses once, so that
// playing a note at run time costs a single AudioBufferSourceNode.

/** Small fast seeded PRNG (mulberry32). Returns a function → [0, 1). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** MIDI note → frequency in Hz. */
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** RBJ biquad filter working sample by sample. */
export class Biquad {
  constructor(type, freq, q = 0.707, sr = 48000, gainDb = 0) {
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(type, freq, q, sr, gainDb);
  }

  set(type, freq, q, sr, gainDb = 0) {
    const w = (2 * Math.PI * Math.min(freq, sr * 0.49)) / sr;
    const cw = Math.cos(w), sw = Math.sin(w);
    const alpha = sw / (2 * q);
    const A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    switch (type) {
      case 'lowpass': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'highpass': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case 'bandpass': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break; // 0 dB peak
      case 'peaking': b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
      default: throw new Error(`biquad type ${type}`);
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }

  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }

  run(buf) { for (let i = 0; i < buf.length; i++) buf[i] = this.process(buf[i]); return buf; }
}

/** One-pole low-pass smoothing coefficient for a cutoff frequency. */
export const onePoleCoef = (fc, sr) => 1 - Math.exp((-2 * Math.PI * fc) / sr);

/** Scales a buffer (or list of channel buffers) so that |peak| = target. */
export function normalize(bufs, target = 0.9) {
  const list = Array.isArray(bufs) ? bufs : [bufs];
  let peak = 0;
  for (const b of list) for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > peak) peak = a; }
  if (peak > 0) { const k = target / peak; for (const b of list) for (let i = 0; i < b.length; i++) b[i] *= k; }
  return bufs;
}

/** Short linear fade-in/out to avoid clicks at buffer edges. */
export function fadeEdges(buf, sr, inMs = 0, outMs = 30) {
  const ni = Math.floor((inMs / 1000) * sr), no = Math.min(buf.length, Math.floor((outMs / 1000) * sr));
  for (let i = 0; i < ni && i < buf.length; i++) buf[i] *= i / ni;
  for (let i = 0; i < no; i++) buf[buf.length - 1 - i] *= i / no;
  return buf;
}

/** Removes DC with a one-pole high-pass (~fc Hz). */
export function dcBlock(buf, sr, fc = 20) {
  const R = Math.exp((-2 * Math.PI * fc) / sr);
  let x1 = 0, y1 = 0;
  for (let i = 0; i < buf.length; i++) { const x = buf[i]; const y = x - x1 + R * y1; x1 = x; y1 = y; buf[i] = y; }
  return buf;
}

/**
 * Extended Karplus–Strong plucked string.
 * Fractional delay (all-pass) keeps it in tune up high; a two-point loss
 * filter sets brightness; the excitation is a pluck-shaped displacement plus
 * filtered noise, comb-filtered at the plucking position. Two slightly
 * detuned "polarisations" give a living, shimmering decay. Optional sawari
 * buzz (biwa) is a soft non-linearity inside the loop. Body resonances are
 * parallel band-pass filters mixed onto the string.
 *
 * @returns {Float32Array}
 */
export function ksPluck(sr, freq, o = {}) {
  const {
    t60 = 2.5, damp = 0.3, pick = 0.13, excite = 0.6, noise = 0.35, click = 0.1, clickFreq = 3500,
    body = [], buzz = 0, detune = 0.4, dur = 3, seed = 1, polarMix = 0.35,
  } = o;
  // higher notes ring shorter, like real strings (and need a shorter buffer)
  const t60f = t60 * Math.pow(Math.max(freq, 60) / 220, -0.45);
  const len = Math.floor(Math.min(dur, t60f * 1.1 + 0.15) * sr);
  const out = new Float32Array(len);
  const R = rng(seed);
  const pol = [[0, 1 - polarMix, t60f], [detune, polarMix, t60f * 0.7]];
  for (const [cents, amp, tt] of pol) {
    if (amp <= 0) continue;
    const f = freq * Math.pow(2, cents / 1200);
    const N = sr / f;
    const S = damp; // loss filter delay
    const L = Math.max(2, Math.floor(N - S - 0.15));
    const frac = N - L - S;
    const c = (1 - frac) / (1 + frac);
    const rho = Math.pow(10, -3 / (f * tt));
    const dl = new Float32Array(L);
    // excitation: triangle-ish pluck shape with apex at the pick position + noise
    const apex = Math.max(1, Math.floor(pick * L));
    let lp = 0;
    const a = onePoleCoef(400 + excite * 9000, sr);
    for (let i = 0; i < L; i++) {
      const shape = i < apex ? i / apex : 1 - (i - apex) / (L - apex);
      const v = shape * (1 - noise) + (R() * 2 - 1) * noise;
      lp += a * (v - lp);
      dl[i] = lp;
    }
    // pick-position comb
    const P = Math.max(1, Math.round(pick * L));
    const tmp = dl.slice();
    for (let i = 0; i < L; i++) dl[i] = tmp[i] - (i >= P ? tmp[i - P] : 0) * 0.6;
    let mean = 0; for (let i = 0; i < L; i++) mean += dl[i]; mean /= L;
    for (let i = 0; i < L; i++) dl[i] -= mean;
    let idx = 0, prev = 0, apx = 0, apy = 0;
    const th = 0.35;
    for (let n = 0; n < len; n++) {
      const s = dl[idx];
      let v = (1 - S) * s + S * prev; prev = s;
      if (buzz > 0) { // sawari: the string slaps the curved bridge
        const ab = Math.abs(v);
        if (ab > th * (1 - buzz * 0.6)) v = Math.sign(v) * (ab - (ab - th * (1 - buzz * 0.6)) * buzz * 0.5);
      }
      const ap = c * v + apx - c * apy; apx = v; apy = ap;
      dl[idx] = ap * rho;
      out[n] += s * amp;
      if (++idx >= L) idx = 0;
    }
  }
  dcBlock(out, sr, 30);
  // body resonances
  if (body.length) {
    const dry = out.slice();
    for (const [bf, q, g] of body) {
      const bq = new Biquad('bandpass', bf, q, sr);
      for (let i = 0; i < len; i++) out[i] += bq.process(dry[i]) * g;
    }
  }
  // plectrum / nail click
  if (click > 0) {
    const bq = new Biquad('bandpass', clickFreq, 1.2, sr);
    const n = Math.floor(0.006 * sr);
    for (let i = 0; i < n; i++) out[i] += bq.process((R() * 2 - 1) * Math.exp(-i / (0.0012 * sr))) * click * 2;
  }
  normalize(out, 0.8);
  return fadeEdges(out, sr, 0, 80);
}

/**
 * Modal synthesis: a sum of exponentially decaying sinusoids. Each mode may
 * glide in pitch (drums: tension drop after the strike) and beat against a
 * twin (bells). Mode: {f, a, t60, glide?, glideT?, beat?, delay?, attack?}.
 * @returns {Float32Array}
 */
export function modal(sr, dur, modes, o = {}) {
  const len = Math.floor(dur * sr);
  const out = o.out || new Float32Array(len);
  const R = rng(o.seed || 7);
  for (const m of modes) {
    if (m.f >= sr * 0.48) continue;
    const start = Math.floor((m.delay || 0) * sr);
    const d = Math.pow(10, -3 / (m.t60 * sr));
    const atk = Math.max(1, Math.floor((m.attack || 0) * sr));
    const twins = m.beat ? [[m.f - m.beat / 2, 0.5], [m.f + m.beat / 2, 0.5]] : [[m.f, 1]];
    for (const [f0, share] of twins) {
      let ph = R() * Math.PI * 2 * (m.randPhase === false ? 0 : 1);
      let env = m.a * share;
      if (m.glide) {
        // time-varying pitch: explicit phase accumulator
        const tau = (m.glideT || 0.05) * sr;
        for (let i = start; i < len; i++) {
          const k = i - start;
          const f = f0 * (1 + m.glide * Math.exp(-k / tau));
          ph += (2 * Math.PI * f) / sr;
          const a = k < atk ? k / atk : 1;
          out[i] += Math.sin(ph) * env * a;
          env *= d;
          if (env < 1e-6) break;
        }
      } else {
        // recursive rotation oscillator (cheap)
        const w = (2 * Math.PI * f0) / sr;
        const cr = Math.cos(w), sr_ = Math.sin(w);
        let re = Math.cos(ph), im = Math.sin(ph);
        for (let i = start; i < len; i++) {
          const k = i - start;
          const a = k < atk ? k / atk : 1;
          out[i] += im * env * a;
          const nr = re * cr - im * sr_; im = re * sr_ + im * cr; re = nr;
          env *= d;
          if (env < 1e-6) break;
        }
      }
    }
  }
  return out;
}

/**
 * Filtered noise burst with an envelope function env(tSeconds) → amp, added
 * into `out` (created if missing). filters: list of [type, freq, q].
 */
export function noiseBurst(sr, dur, env, filters = [], o = {}) {
  const len = Math.floor(dur * sr);
  const out = o.out || new Float32Array(len);
  const R = rng(o.seed || 11);
  const bqs = filters.map(([t, f, q, g]) => new Biquad(t, f, q || 0.707, sr, g || 0));
  const start = Math.floor((o.delay || 0) * sr);
  const gain = o.gain ?? 1;
  for (let i = start; i < len; i++) {
    let x = R() * 2 - 1;
    for (const b of bqs) x = b.process(x);
    out[i] += x * env((i - start) / sr) * gain;
  }
  return out;
}

/** Simple exponential-decay envelope with linear attack (seconds). */
export const expEnv = (attack, decay) => (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

/**
 * Synthesises a stereo reverb impulse response: early reflections followed
 * by decaying noise whose brightness falls over time (air absorption).
 * @returns {[Float32Array, Float32Array]}
 */
export function reverbIR(sr, seconds, o = {}) {
  const { predelay = 0.012, bright = 9000, dark = 1500, early = 8, seed = 3, density = 1 } = o;
  const len = Math.floor(seconds * sr);
  const chans = [];
  for (let c = 0; c < 2; c++) {
    const R = rng(seed + c * 101);
    const buf = new Float32Array(len);
    const pd = Math.floor(predelay * sr);
    let lp = 0;
    let a = 0, env = 1;
    const decay = Math.exp(-6.9 / (seconds * sr));
    for (let i = pd; i < len; i++) {
      if (((i - pd) & 63) === 0) { // update the air-absorption filter every 64 samples
        const t = (i - pd) / sr;
        a = onePoleCoef(dark + (bright - dark) * Math.exp(-t / (seconds * 0.25)), sr);
      }
      const n = R() * 2 - 1;
      lp += a * (n * (density >= 1 || R() < density ? 1 : 0) - lp);
      const k = i - pd;
      buf[i] = lp * env * (k < 0.02 * sr ? k / (0.02 * sr) : 1);
      env *= decay;
    }
    // early reflections
    for (let e = 0; e < early; e++) {
      const at = pd + Math.floor((0.004 + R() * 0.07) * sr);
      if (at < len) buf[at] += (R() < 0.5 ? -1 : 1) * (0.5 - e * 0.04) * (0.6 + R() * 0.4);
    }
    dcBlock(buf, sr, 40);
    chans.push(buf);
  }
  normalize(chans, 0.6);
  return chans;
}

/** Wraps Float32Arrays into an AudioBuffer of the given sample-rate. */
export function toBuffer(ctx, sr, chans) {
  const list = Array.isArray(chans) ? chans : [chans];
  const b = ctx.createBuffer(list.length, list[0].length, sr);
  list.forEach((c, i) => b.copyToChannel(c, i));
  return b;
}

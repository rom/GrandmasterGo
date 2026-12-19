// Grandmaster Go – instrument voices. Each voice schedules a short-lived
// sub-graph at an exact AudioContext time and cleans itself up when it ends.
//
// Signature of every voice: voice(eng, out, t, ev) where `eng` is the
// AudioEngine (ctx, bank, noise, intensity, waves, stats), `out` the
// destination AudioNode, `t` the start time and `ev` the event description.

import { mtof } from './audio-dsp.js';

/* ------------------------------------------------------------------ *
 * Instrument profiles                                                  *
 * ------------------------------------------------------------------ */

/** Plucked strings: playback level + articulation depths. */
export const PLUCK_PLAY = {
  koto: { level: 1.2, vib: 22, vibRate: 5.2, bend: 100 },
  gayageum: { level: 1.25, vib: 55, vibRate: 4.2, bend: 120 },
  guzheng: { level: 1.1, vib: 30, vibRate: 5.8, bend: 100 },
  biwa: { level: 1.1, vib: 25, vibRate: 4.5, bend: 140 },
};

/**
 * Breathy end-blown / side-blown flutes.
 * harm: harmonic amplitudes; breath: noise level; bq: breath band (× f0) & Q;
 * vib: [rate Hz, depth cents, delay s]; scoop: cents of the onset glide;
 * bright: low-pass cutoff; chiff: attack noise burst.
 */
export const FLUTES = {
  shakuhachi: { harm: [1, 0.2, 0.07, 0.035, 0.015, 0.008], breath: 0.42, bq: [2.2, 0.9], vib: [4.3, 20, 0.45], scoop: -90, bright: 2600, chiff: 0.9, level: 0.17, glide: 0.035 },
  ryuteki: { harm: [1, 0.5, 0.3, 0.16, 0.09, 0.05, 0.03], breath: 0.16, bq: [3, 1.4], vib: [5.4, 11, 0.55], scoop: 70, bright: 5200, chiff: 0.6, level: 0.15, glide: 0.05 },
  dizi: { harm: [1, 0.55, 0.38, 0.24, 0.16, 0.11, 0.08, 0.05, 0.035], breath: 0.12, bq: [3, 1.6], vib: [5.6, 17, 0.3], scoop: -35, bright: 6500, chiff: 0.5, level: 0.14, glide: 0.018 },
  xiao: { harm: [1, 0.13, 0.04, 0.015], breath: 0.5, bq: [1.8, 0.8], vib: [4.6, 14, 0.5], scoop: -60, bright: 1700, chiff: 0.7, level: 0.16, glide: 0.04 },
  daegeum: { harm: [1, 0.32, 0.17, 0.11, 0.07, 0.045, 0.03], breath: 0.34, bq: [2.4, 1], vib: [3.6, 38, 0.3], scoop: -70, bright: 3600, chiff: 0.8, level: 0.17, glide: 0.04 },
  shinobue: { harm: [1, 0.3, 0.12, 0.05, 0.025], breath: 0.24, bq: [2.6, 1.2], vib: [6, 20, 0.3], scoop: -50, bright: 6000, chiff: 0.6, level: 0.15, glide: 0.02 },
};

export const PADS = {
  warm: { types: ['triangle', 'sine'], detune: 6, cutoff: 1100, q: 0.5, level: 0.075, atk: 2.5, rel: 3 },
  dark: { types: ['sawtooth', 'sawtooth'], detune: 8, cutoff: 380, q: 1.2, level: 0.075, atk: 3, rel: 3.5 },
  choir: { types: ['sawtooth', 'sawtooth'], detune: 9, cutoff: 2400, q: 0.5, level: 0.06, atk: 2.5, rel: 3, formants: [[650, 4, 1], [1080, 5, 0.6], [2650, 6, 0.25]] },
  deep: { types: ['sine', 'triangle'], detune: 3, cutoff: 600, q: 0.7, level: 0.1, atk: 3, rel: 4 },
};

/* ------------------------------------------------------------------ *
 * helpers                                                              *
 * ------------------------------------------------------------------ */

/** Registers a voice so the engine can count live voices and clean up. */
function track(eng, src, nodes) {
  eng.stats.created += 1;
  eng.stats.live += 1;
  src.onended = () => {
    eng.stats.live -= 1;
    for (const n of nodes) { try { n.disconnect(); } catch { /* already */ } }
  };
}

function panner(ctx, pan) {
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan || 0));
  return p;
}

/** Plays an AudioBuffer once. Returns the source. */
export function playBuffer(eng, out, t, buf, { gain = 1, pan = 0, rate = 1, detune = 0, dur } = {}) {
  const { ctx } = eng;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  if (detune) src.detune.value = detune;
  const g = ctx.createGain();
  g.gain.value = gain;
  const p = panner(ctx, pan);
  src.connect(g).connect(p).connect(out);
  src.start(t);
  const len = buf.duration / rate;
  if (dur && dur < len) {
    g.gain.setValueAtTime(gain, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.08);
    src.stop(t + dur + 0.1);
  }
  track(eng, src, [src, g, p]);
  return src;
}

/** Builds a vibrato curve in cents for setValueCurveAtTime. */
function vibCurve(len, rate, depth, delay, base = 0) {
  const n = Math.max(8, Math.ceil(len * 60));
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const tt = (i / (n - 1)) * len;
    const ramp = tt < delay ? 0 : Math.min(1, (tt - delay) / 0.4);
    c[i] = base + Math.sin(2 * Math.PI * rate * tt) * depth * ramp;
  }
  return c;
}

/* ------------------------------------------------------------------ *
 * voices                                                               *
 * ------------------------------------------------------------------ */

/**
 * Plucked string note. ev: {inst, midi, vel, pan, dur?, art?}
 * art letters: '~' vibrato (nonghyeon / yuri), '^' press-bend up (oshide),
 * 'v' falling bend at the end (toesong), 'u' bend up from below (scoop),
 * ',' damped (short).
 */
export function pluck(eng, out, t, ev) {
  const P = PLUCK_PLAY[ev.inst];
  const buf = eng.bank.pluck(ev.inst, ev.midi, (eng._pv = (eng._pv + 1) & 1));
  const art = ev.art || '';
  const vel = ev.vel ?? 0.8;
  const damp = art.includes(',') ? Math.min(ev.dur || 0.25, 0.25) : ev.dur;
  const src = playBuffer(eng, out, t, buf, { gain: Math.pow(vel, 1.4) * P.level * (ev.gain ?? 1) * (0.94 + Math.random() * 0.06), pan: ev.pan, rate: 1 + (Math.random() - 0.5) * 0.003, dur: damp ? Math.max(damp, 0.12) : undefined });
  const d = src.detune;
  const len = Math.min(damp || buf.duration, 3);
  if (art.includes('u')) { d.setValueAtTime(-P.bend, t); d.setTargetAtTime(0, t + 0.05, 0.04); }
  if (art.includes('^')) { d.setValueAtTime(0, t + 0.12); d.linearRampToValueAtTime(ev.bend ?? P.bend, t + 0.24); }
  if (art.includes('~')) {
    const base = art.includes('^') ? (ev.bend ?? P.bend) : 0;
    const st = t + (art.includes('^') ? 0.26 : art.includes('u') ? 0.2 : 0.02);
    d.setValueCurveAtTime(vibCurve(Math.max(0.3, len - 0.3), P.vibRate * (0.9 + Math.random() * 0.2), P.vib, 0.25, base), st, Math.max(0.3, len - 0.3));
  } else if (art.includes('v')) {
    const fall = t + Math.max(0.15, (ev.dur || 0.8) * 0.55);
    d.setValueAtTime(art.includes('^') ? (ev.bend ?? P.bend) : 0, fall);
    d.linearRampToValueAtTime(-P.bend * 1.3, fall + 0.35);
  }
  return src;
}

/**
 * A legato flute phrase played by one breath-driven voice.
 * ev: {inst, pan, notes: [{t, d, midi, vel, art, trill?}]} (times relative, s)
 * art letters: '~' strong vibrato, '^' slide up into the note, 'v' fall off
 * at the end, '>' heavy breath attack (muraiki), 't' trill (with n.trill).
 */
export function flute(eng, out, t0, ev) {
  const F = FLUTES[ev.inst];
  const { ctx } = eng;
  const notes = ev.notes;
  if (!notes.length) return;
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(eng.wave(`fl-${ev.inst}`, F.harm));
  const lfo = ctx.createOscillator();
  lfo.frequency.value = F.vib[0] * (0.92 + Math.random() * 0.16);
  const lfoG = ctx.createGain();
  lfoG.gain.value = 0;
  lfo.connect(lfoG).connect(osc.detune);
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass'; tone.Q.value = 0.3;
  tone.frequency.value = F.bright;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const noise = ctx.createBufferSource();
  noise.buffer = eng.noise; noise.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = F.bq[1];
  const br = ctx.createGain();
  br.gain.value = 0;
  const pan = panner(ctx, ev.pan);
  osc.connect(tone).connect(amp).connect(pan);
  noise.connect(bp).connect(br).connect(pan);
  pan.connect(out);

  const level = F.level * (ev.gain ?? 1);
  const of = osc.frequency, A = amp.gain, B = br.gain, V = lfoG.gain, BF = bp.frequency;
  let prevEnd = -1;
  notes.forEach((n, i) => {
    const ts = t0 + n.t, te = ts + n.d;
    const f = mtof(n.midi);
    const art = n.art || '';
    const vel = n.vel ?? 0.8;
    const peak = level * (0.55 + 0.45 * vel);
    const fresh = i === 0 || ts - prevEnd > 0.04 || art.includes('>');
    const scoop = art.includes('^') ? Math.abs(F.scoop) * -1.6 : F.scoop;
    if (fresh || art.includes('^')) {
      of.setValueAtTime(f * Math.pow(2, scoop / 1200), ts);
      of.setTargetAtTime(f, ts + 0.005, art.includes('^') ? 0.07 : 0.03);
    } else {
      of.setTargetAtTime(f, ts, F.glide);
    }
    BF.setTargetAtTime(Math.min(f * F.bq[0], 9000), ts, 0.02);
    if (fresh) {
      const heavy = art.includes('>');
      A.setTargetAtTime(0, ts - 0.01, 0.004);
      A.setTargetAtTime(peak, ts + (heavy ? 0.07 : 0.0), heavy ? 0.09 : 0.035);
      B.setValueAtTime(0, ts);
      B.linearRampToValueAtTime(level * F.breath * F.chiff * (heavy ? 3.2 : 1.6) * vel, ts + 0.012);
      B.setTargetAtTime(level * F.breath * vel * 0.5, ts + 0.03, heavy ? 0.14 : 0.06);
    } else {
      A.setTargetAtTime(peak, ts, 0.06);
      B.setTargetAtTime(level * F.breath * vel * 0.5, ts, 0.06);
    }
    // vibrato on held notes
    V.setTargetAtTime(0, ts, 0.04);
    if (n.d > 0.38) V.setTargetAtTime(F.vib[1] * (art.includes('~') ? 2.2 : 1), ts + Math.min(F.vib[2], n.d * 0.4), 0.22);
    if (art.includes('t') && n.trill) {
      const f2 = mtof(n.trill);
      const step = 1 / 13;
      for (let k = 0, tt = ts + 0.08; tt < te - 0.12; k++, tt += step) of.setValueAtTime(k % 2 ? f : f2, tt);
      of.setValueAtTime(f, te - 0.12);
    }
    if (art.includes('v')) {
      const fs = te - Math.min(0.35, n.d * 0.45);
      of.setTargetAtTime(f * Math.pow(2, -200 / 1200), fs, 0.09);
      A.setTargetAtTime(peak * 0.3, fs, 0.12);
    }
    const next = notes[i + 1];
    const gapAfter = next ? t0 + next.t - te : 1;
    if (gapAfter > 0.04) {
      const rel = Math.min(0.18, n.d * 0.3);
      A.setTargetAtTime(0, te - rel * 0.5, rel / 2.5);
      B.setTargetAtTime(0, te - rel * 0.5, rel / 3);
      V.setTargetAtTime(0, te, 0.05);
    }
    prevEnd = te;
  });
  const end = t0 + notes[notes.length - 1].t + notes[notes.length - 1].d + 0.6;
  noise.start(t0, Math.random() * 1.5);
  osc.start(t0); lfo.start(t0);
  osc.stop(end); lfo.stop(end); noise.stop(end);
  track(eng, osc, [osc, lfo, lfoG, tone, amp, noise, bp, br, pan]);
}

/** Shō mouth-organ cluster (aitake-like). ev: {midis, dur, vel, pan} */
export function sho(eng, out, t, ev) {
  const { ctx } = eng;
  const wave = eng.wave('sho', [1, 0.7, 0.55, 0.42, 0.33, 0.25, 0.2, 0.15, 0.12, 0.09, 0.07, 0.05]);
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = 2600; filt.Q.value = 0.4;
  const g = ctx.createGain();
  g.gain.value = 0;
  const p = panner(ctx, ev.pan);
  filt.connect(g).connect(p).connect(out);
  const lvl = 0.17 * (ev.vel ?? 0.8) / Math.sqrt(ev.midis.length) * (ev.gain ?? 1);
  const dur = ev.dur;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(lvl * 0.7, t + Math.min(1.6, dur * 0.3));
  g.gain.linearRampToValueAtTime(lvl, t + dur * 0.5);
  g.gain.linearRampToValueAtTime(lvl * 0.8, t + dur * 0.8);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.6);
  const oscs = ev.midis.map((m) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave);
    o.frequency.value = mtof(m);
    o.detune.value = (Math.random() - 0.5) * 9;
    o.connect(filt);
    o.start(t); o.stop(t + dur + 0.7);
    return o;
  });
  track(eng, oscs[0], [...oscs, filt, g, p]);
}

/** Sustained drone pad. ev: {midis, dur, vel, kind, pan} */
export function pad(eng, out, t, ev) {
  const { ctx } = eng;
  const K = PADS[ev.kind || 'warm'];
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = K.cutoff; filt.Q.value = K.q;
  // tension: the global intensity opens the filter by up to 1.5 octaves
  const ig = ctx.createGain(); ig.gain.value = 1800;
  eng.intensity.connect(ig).connect(filt.detune);
  const g = ctx.createGain(); g.gain.value = 0;
  const p = panner(ctx, ev.pan);
  let head = filt;
  const extra = [];
  if (K.formants) {
    const sum = ctx.createGain(); sum.gain.value = 1;
    for (const [f, q, a] of K.formants) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const ga = ctx.createGain(); ga.gain.value = a * 2.5;
      filt.connect(bp).connect(ga).connect(sum);
      extra.push(bp, ga);
    }
    head = sum; extra.push(sum);
  }
  head.connect(g).connect(p).connect(out);
  const lvl = K.level * (ev.vel ?? 0.8) * (ev.gain ?? 1) / Math.sqrt(ev.midis.length);
  const dur = Math.max(ev.dur, K.atk + 0.5);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(lvl, t + K.atk);
  g.gain.setValueAtTime(lvl, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + K.rel);
  const oscs = [];
  for (const m of ev.midis) {
    K.types.forEach((type, i) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = mtof(m);
      o.detune.value = (i ? 1 : -1) * K.detune + (Math.random() - 0.5) * 3;
      o.connect(filt);
      o.start(t); o.stop(t + dur + K.rel + 0.1);
      oscs.push(o);
    });
  }
  track(eng, oscs[0], [...oscs, filt, ig, g, p, ...extra]);
}

/** Wind / breath ambience: band-passed noise with a slowly moving centre. ev: {dur, vel, freq, pan} */
export function wind(eng, out, t, ev) {
  const { ctx } = eng;
  const src = ctx.createBufferSource();
  src.buffer = eng.noise; src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = 1.4;
  const f = ev.freq || 500;
  const dur = ev.dur;
  bp.frequency.setValueAtTime(f, t);
  for (let k = 1; k <= 4; k++) bp.frequency.linearRampToValueAtTime(f * (0.6 + Math.random() * 0.9), t + (dur * k) / 4);
  const g = ctx.createGain(); g.gain.value = 0;
  const lvl = 0.09 * (ev.vel ?? 0.6) * (ev.gain ?? 1);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(lvl, t + dur * 0.35);
  g.gain.linearRampToValueAtTime(lvl * 0.6, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const p = panner(ctx, ev.pan);
  src.connect(bp).connect(g).connect(p).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
  track(eng, src, [src, bp, g, p]);
}

/** Percussion one-shot. ev: {inst, vel, pan, rate?, variant?} */
export const HIT_LEVEL = {
  taiko: 0.75, odaiko: 0.95, shime: 0.4, ka: 0.3, tsuri: 0.7, kakko: 0.35, 'janggu-gung': 0.6, 'janggu-chae': 0.42,
  kotsuzumi: 0.45, hyoshigi: 0.35, muyu: 0.5, xiaoluo: 0.25, daluo: 0.45, gong: 0.5, bell: 0.5, rin: 0.25, thunder: 0.55, tick: 0.3, cricket: 0.05,
};
export function hit(eng, out, t, ev) {
  const buf = eng.bank.get(ev.inst, ev.variant);
  const vel = ev.vel ?? 0.8;
  return playBuffer(eng, out, t, buf, {
    gain: Math.pow(vel, 1.5) * (HIT_LEVEL[ev.inst] ?? 0.5) * (ev.gain ?? 1),
    pan: ev.pan, rate: (ev.rate ?? 1) * (1 + (Math.random() - 0.5) * 0.02),
  });
}

/** Reversed gong swell, ending exactly at t + dur. ev: {dur, vel, pan} */
export function swell(eng, out, t, ev) {
  const buf = eng.bank.reversed('gong', 0);
  const dur = Math.min(ev.dur || 2, buf.duration);
  const offset = buf.duration - dur;
  const { ctx } = eng;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = 0.45 * (ev.vel ?? 0.8) * (ev.gain ?? 1);
  const p = panner(ctx, ev.pan);
  src.connect(g).connect(p).connect(out);
  src.start(t, offset);
  track(eng, src, [src, g, p]);
}

/** Wind-chime tube. ev: {midi, vel, pan} */
export function chime(eng, out, t, ev) {
  return playBuffer(eng, out, t, eng.bank.chime(ev.midi), { gain: 0.16 * Math.pow(ev.vel ?? 0.7, 1.3) * (ev.gain ?? 1), pan: ev.pan });
}

export const VOICES = { pluck, flute, sho, pad, wind, hit, swell, chime };

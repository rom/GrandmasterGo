// Grandmaster Go – sound effects. Each entry: (eng, t, {pan, gain, variant}).
// They reuse the sample bank and instrument voices; `eng.sfxBus` offers three
// entry points: dry, room (small wooden room) and hall (temple-hall reverb).

import { pluck, flute, hit, chime, playBuffer } from './audio-voices.js';

const YO = [0, 2, 5, 7, 9];
const yoMidi = (base, i) => base + YO[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
const rnd = (a, b) => a + Math.random() * (b - a);

/** All sound-effect names. */
export const SFX_NAMES = ['stone', 'stone-soft', 'capture', 'pass', 'atari', 'illegal', 'ko', 'hover', 'select', 'back', 'open', 'close',
  'gong', 'bell', 'chime', 'drum', 'whoosh', 'brush', 'fanfare', 'sting-defeat', 'firework', 'thunder', 'win', 'lose', 'tick', 'count'];

function whoosh(eng, out, t, { pan = 0, gain = 1, dur = 0.65, lo = 280, hi = 2600 } = {}) {
  const { ctx } = eng;
  const src = ctx.createBufferSource();
  src.buffer = eng.noise; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(lo, t);
  bp.frequency.exponentialRampToValueAtTime(hi, t + dur * 0.55);
  bp.frequency.exponentialRampToValueAtTime(lo * 1.6, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.55 * gain, t + dur * 0.5);
  g.gain.linearRampToValueAtTime(0, t + dur);
  const p = ctx.createStereoPanner();
  p.pan.setValueAtTime(Math.max(-1, pan - 0.6), t);
  p.pan.linearRampToValueAtTime(Math.min(1, pan + 0.6), t + dur);
  src.connect(bp).connect(g).connect(p).connect(out);
  src.start(t, Math.random()); src.stop(t + dur + 0.02);
  eng.stats.created++; eng.stats.live++;
  src.onended = () => { eng.stats.live--; [src, bp, g, p].forEach((n) => n.disconnect()); };
}

function whistle(eng, out, t, { pan = 0, gain = 1 } = {}) {
  const { ctx } = eng;
  const o = ctx.createOscillator();
  o.type = 'sine';
  const f0 = rnd(700, 900);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f0 * 3.2, t + 0.9);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 23;
  const lg = ctx.createGain(); lg.gain.value = 25;
  lfo.connect(lg).connect(o.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.07 * gain, t + 0.1);
  g.gain.setValueAtTime(0.07 * gain, t + 0.75);
  g.gain.linearRampToValueAtTime(0, t + 0.95);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  o.connect(g).connect(p).connect(out);
  o.start(t); lfo.start(t); o.stop(t + 1); lfo.stop(t + 1);
  eng.stats.created++; eng.stats.live++;
  o.onended = () => { eng.stats.live--; [o, lfo, lg, g, p].forEach((n) => n.disconnect()); };
  whoosh(eng, out, t, { pan, gain: gain * 0.25, dur: 0.95, lo: 1500, hi: 5000 });
}

export const SFX = {
  /** A slate stone snapped onto a kaya board. */
  stone(eng, t, { pan = 0, gain = 1, variant } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('stone', variant), { gain: 0.95 * gain * rnd(0.9, 1), pan, rate: rnd(0.97, 1.03) });
  },
  'stone-soft'(eng, t, { pan = 0, gain = 1, variant } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('stone-soft', variant), { gain: 0.6 * gain, pan, rate: rnd(0.97, 1.03) });
  },
  /** Captured stones gathered and dropped into the bowl lid; variant = count. */
  capture(eng, t, { pan = 0, gain = 1, variant = 1 } = {}) {
    const n = Math.max(1, Math.min(60, Number(variant) || 1));
    const out = eng.sfxBus.room;
    const pick = Math.min(n, 6);
    let tt = t;
    for (let i = 0; i < pick; i++) { // gathering: stones clicking together
      playBuffer(eng, out, tt, eng.bank.get('stone-stone'), { gain: 0.32 * gain * rnd(0.6, 1), pan: pan + rnd(-0.15, 0.15), rate: rnd(0.92, 1.08) });
      tt += rnd(0.045, 0.11);
    }
    tt += 0.12;
    playBuffer(eng, out, tt, eng.bank.get('lid'), { gain: 0.6 * gain * Math.min(1, 0.6 + n * 0.05), pan: pan + 0.2 });
    const rattle = Math.min(2 + Math.round(n * 1.3), 22);
    let gap = 0.012;
    for (let i = 0; i < rattle; i++) { // dropping: a rattle that settles
      tt += gap * rnd(0.6, 1.8);
      gap *= 1.09;
      const decay = Math.pow(1 - i / (rattle + 2), 1.4);
      const lid = Math.random() < 0.3;
      playBuffer(eng, out, tt, eng.bank.get(lid ? 'lid' : 'stone-stone'), { gain: (lid ? 0.35 : 0.3) * gain * decay * rnd(0.6, 1), pan: pan + 0.2 + rnd(-0.2, 0.2), rate: rnd(0.9, 1.12) });
    }
  },
  pass(eng, t, { pan = 0, gain = 1 } = {}) {
    pluck(eng, eng.sfxBus.hall, t, { inst: 'koto', midi: 74, vel: 0.6, pan, gain: gain * 1.6 });
    pluck(eng, eng.sfxBus.hall, t + 0.16, { inst: 'koto', midi: 67, vel: 0.55, pan, gain: gain * 1.6, art: 'v', dur: 0.8 });
  },
  /** Tense koto pluck pressed up a semitone (oshide). */
  atari(eng, t, { pan = 0, gain = 1 } = {}) {
    pluck(eng, eng.sfxBus.hall, t, { inst: 'koto', midi: 76, vel: 0.95, pan, gain: 1.1 * gain, art: '^', bend: 100 });
    pluck(eng, eng.sfxBus.hall, t, { inst: 'koto', midi: 52, vel: 0.7, pan: pan - 0.2, gain, art: '~' });
    hit(eng, eng.sfxBus.room, t + 0.32, { inst: 'shime', vel: 0.5, pan: pan + 0.2, gain });
  },
  illegal(eng, t, { pan = 0, gain = 1 } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('thud'), { gain: 0.75 * gain, pan, rate: rnd(0.95, 1.05) });
  },
  /** Kabuki hyoshigi double clap. */
  ko(eng, t, { pan = 0, gain = 1 } = {}) {
    hit(eng, eng.sfxBus.hall, t, { inst: 'hyoshigi', vel: 0.85, pan: pan - 0.1, gain: gain * 1.4 });
    hit(eng, eng.sfxBus.hall, t + 0.17, { inst: 'hyoshigi', vel: 0.95, pan: pan + 0.1, gain: gain * 1.4 });
  },
  hover(eng, t, { pan = 0, gain = 1 } = {}) {
    playBuffer(eng, eng.sfxBus.dry, t, eng.bank.get('tick', 0), { gain: 0.05 * gain, pan, rate: rnd(1.5, 1.7) });
  },
  select(eng, t, { pan = 0, gain = 1, variant } = {}) {
    const m = yoMidi(74, variant ?? Math.floor(Math.random() * 3) + 1);
    pluck(eng, eng.sfxBus.room, t, { inst: 'koto', midi: m, vel: 0.6, pan, gain: gain * 1.5, dur: 0.6 });
  },
  back(eng, t, { pan = 0, gain = 1 } = {}) {
    pluck(eng, eng.sfxBus.room, t, { inst: 'koto', midi: 74, vel: 0.55, pan, gain: gain * 1.4, dur: 0.4 });
    pluck(eng, eng.sfxBus.room, t + 0.07, { inst: 'koto', midi: 67, vel: 0.55, pan, gain: gain * 1.4, dur: 0.6 });
  },
  /** A folding fan opening, with a soft chime. */
  open(eng, t, { pan = 0, gain = 1 } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('fan-open'), { gain: 0.45 * gain, pan });
    chime(eng, eng.sfxBus.hall, t + 0.3, { midi: 93, vel: 0.5, pan: pan + 0.2, gain });
  },
  close(eng, t, { pan = 0, gain = 1 } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('fan-close'), { gain: 0.45 * gain, pan });
  },
  gong(eng, t, { pan = 0, gain = 1 } = {}) { hit(eng, eng.sfxBus.hall, t, { inst: 'gong', vel: 0.9, pan, gain: gain * 1.1 }); },
  bell(eng, t, { pan = 0, gain = 1, variant } = {}) { hit(eng, eng.sfxBus.hall, t, { inst: 'bell', vel: 0.9, pan, gain: gain * 1.2, variant }); },
  /** Wind chimes stirred by a breeze. */
  chime(eng, t, { pan = 0, gain = 1 } = {}) {
    const n = 4 + Math.floor(Math.random() * 4);
    let tt = t;
    for (let i = 0; i < n; i++) {
      chime(eng, eng.sfxBus.hall, tt, { midi: yoMidi(86, Math.floor(Math.random() * 7)), vel: rnd(0.4, 0.9) * (1 - i / (n + 2)), pan: pan + rnd(-0.5, 0.5), gain: gain * 1.4 });
      tt += 0.05 + Math.random() * Math.random() * 0.35;
    }
  },
  drum(eng, t, { pan = 0, gain = 1, variant } = {}) { hit(eng, eng.sfxBus.hall, t, { inst: 'taiko', vel: 0.95, pan, gain, variant }); },
  whoosh(eng, t, { pan = 0, gain = 1 } = {}) { whoosh(eng, eng.sfxBus.room, t, { pan, gain }); },
  brush(eng, t, { pan = 0, gain = 1, variant } = {}) {
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('brush', variant), { gain: 0.4 * gain, pan, rate: rnd(0.9, 1.1) });
  },
  /** Short victorious koto glissando + flute flourish. */
  fanfare(eng, t, { pan = 0, gain = 1 } = {}) {
    const out = eng.sfxBus.hall;
    const G = [0, 2, 4, 7, 9];
    for (let i = 0; i <= 10; i++) pluck(eng, out, t + i * 0.035, { inst: 'koto', midi: 60 + G[i % 5] + 12 * Math.floor(i / 5), vel: 0.45 + i * 0.04, pan: pan - 0.3 + i * 0.05, gain });
    hit(eng, out, t, { inst: 'taiko', vel: 0.8, pan, gain: gain * 0.8 });
    flute(eng, out, t + 0.4, { inst: 'dizi', pan: pan + 0.15, gain: gain * 1.2, notes: [
      { t: 0, d: 0.14, midi: 79, vel: 0.8, art: '>' }, { t: 0.15, d: 0.14, midi: 81, vel: 0.8 }, { t: 0.3, d: 0.14, midi: 84, vel: 0.85 },
      { t: 0.45, d: 0.3, midi: 86, vel: 0.9 }, { t: 0.78, d: 1.1, midi: 84, vel: 0.95, art: '~' }] });
    hit(eng, out, t + 1.2, { inst: 'taiko', vel: 0.9, pan, gain });
    pluck(eng, out, t + 1.18, { inst: 'koto', midi: 72, vel: 0.8, pan, gain });
    pluck(eng, out, t + 1.18, { inst: 'koto', midi: 79, vel: 0.7, pan, gain });
  },
  'sting-defeat'(eng, t, { pan = 0, gain = 1 } = {}) {
    const out = eng.sfxBus.hall;
    hit(eng, out, t, { inst: 'daluo', vel: 0.7, pan, gain, rate: 0.8 });
    hit(eng, out, t, { inst: 'odaiko', vel: 0.7, pan, gain });
    flute(eng, out, t + 0.25, { inst: 'shakuhachi', pan, gain: gain * 1.2, notes: [
      { t: 0, d: 0.5, midi: 69, vel: 0.85, art: '>' }, { t: 0.52, d: 0.4, midi: 65, vel: 0.75 }, { t: 0.95, d: 1.4, midi: 64, vel: 0.7, art: '~v' }] });
    pluck(eng, out, t + 0.9, { inst: 'koto', midi: 45, vel: 0.6, pan: pan - 0.2, gain, art: 'v', dur: 1.5 });
  },
  /** Firework burst (boom + crackle). variant 'launch' = rising whistle. */
  firework(eng, t, { pan = 0, gain = 1, variant } = {}) {
    if (variant === 'launch') { whistle(eng, eng.sfxBus.hall, t, { pan, gain }); return; }
    playBuffer(eng, eng.sfxBus.hall, t, eng.bank.get('firework'), { gain: 0.6 * gain, pan, rate: rnd(0.9, 1.1) });
  },
  thunder(eng, t, { pan = 0, gain = 1, variant } = {}) {
    playBuffer(eng, eng.sfxBus.hall, t, eng.bank.get('thunder', variant), { gain: 0.5 * gain, pan, rate: rnd(0.85, 1.1) });
  },
  win(eng, t, { pan = 0, gain = 1 } = {}) {
    const out = eng.sfxBus.hall;
    [72, 76, 79, 81, 84, 88].forEach((m, i) => pluck(eng, out, t + i * 0.09, { inst: 'koto', midi: m, vel: 0.6 + i * 0.05, pan: pan - 0.25 + i * 0.1, gain }));
    hit(eng, out, t + 0.5, { inst: 'rin', vel: 0.8, pan, gain: gain * 1.5 });
    chime(eng, out, t + 0.62, { midi: 96, vel: 0.6, pan: pan + 0.3, gain });
  },
  lose(eng, t, { pan = 0, gain = 1 } = {}) {
    const out = eng.sfxBus.hall;
    [69, 65, 64, 62, 57].forEach((m, i) => pluck(eng, out, t + i * 0.14, { inst: 'koto', midi: m, vel: 0.65 - i * 0.05, pan: pan + 0.2 - i * 0.1, gain, art: i === 4 ? 'v' : '', dur: i === 4 ? 1.4 : undefined }));
    hit(eng, out, t + 0.56, { inst: 'tsuri', vel: 0.7, pan, gain });
  },
  /** Clock tick; alternates tick/tock unless variant (0|1) is given. */
  tick(eng, t, { pan = 0, gain = 1, variant } = {}) {
    const v = variant ?? (eng._tock = (eng._tock ? 0 : 1));
    playBuffer(eng, eng.sfxBus.dry, t, eng.bank.get('tick', v), { gain: 0.3 * gain, pan });
  },
  /** Score counting tick; variant = index, rising through the yo scale. */
  count(eng, t, { pan = 0, gain = 1, variant = 0 } = {}) {
    const i = Math.max(0, Number(variant) || 0) % 15;
    const semis = YO[i % 5] + 12 * Math.floor(i / 5);
    playBuffer(eng, eng.sfxBus.room, t, eng.bank.get('muyu', 0), { gain: 0.3 * gain, pan, rate: Math.pow(2, semis / 12) * 1.5 });
  },
};

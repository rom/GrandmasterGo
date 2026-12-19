// Grandmaster Go – generative but structured music sequencer.
//
// A track (see ./audio-tracks.js) is pure data: tempo, scale, motifs,
// layers and a form made of sections. The sequencer walks the form bar by
// bar, a fraction of a second ahead of the audio clock, and turns the data
// into voice events. Melodies are motifs (scale-degree phrases) repeated with
// seeded variation (neighbour tones, rhythmic displacement, ornaments,
// sequences) and cadences, so music recurs recognisably but never exactly.
// Accompaniment, percussion and textures are composed per bar and react to
// the live "intensity" (tension) value.

import { rng } from './audio-dsp.js';
import { VOICES, FLUTES, PLUCK_PLAY } from './audio-voices.js';

export const SCALES = {
  yo: [0, 2, 5, 7, 9],
  ritsu: [0, 2, 5, 7, 10],
  in: [0, 1, 5, 7, 8],
  miyako: [0, 1, 5, 7, 8],
  hira: [0, 2, 3, 7, 8],
  iwato: [0, 1, 5, 6, 10],
  gong: [0, 2, 4, 7, 9],
  pyeongjo: [0, 2, 5, 7, 9],
  minor: [0, 3, 5, 7, 10],
};

const mod = (a, n) => ((a % n) + n) % n;
const hash = (...xs) => xs.join('|').split('').reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** Removes spaces and bar lines from a pattern string. */
export const pat = (s) => s.replace(/[\s|]/g, '');

const TOKEN = /^(r|-?\d+(?:(?:\+|>)-?\d+)*)([~^vgtu,a]*)(?::(\d+(?:\.\d+)?))?$/;

/**
 * Parses a motif: "0:2 1:2 2~:4 | 0+4:2 0>7:4 r:2".
 * deg[:steps]; "a+b" dyad; "a>b" glissando from a to b; r = rest.
 * Articulations: ~ vibrato, ^ bend/slide up, v fall, g grace from above,
 * t trill, u scoop from below, ',' damped, a accent / breath attack.
 */
export function parseMotif(str) {
  const out = [];
  let lastDur = 2;
  for (const tok of str.split(/[\s|]+/).filter(Boolean)) {
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`bad motif token "${tok}"`);
    const dur = m[3] ? Number(m[3]) : lastDur;
    lastDur = dur;
    const n = { dur, art: m[2] || '' };
    if (m[1] === 'r') n.rest = true;
    else if (m[1].includes('>')) { const [a, b] = m[1].split('>').map(Number); n.degs = [b]; n.gliss = a; }
    else n.degs = m[1].split('+').map(Number);
    out.push(n);
  }
  return out;
}

const clone = (ns) => ns.map((n) => ({ ...n, degs: n.degs ? n.degs.slice() : undefined }));

/** Applies `count` seeded variation operations to a parsed motif. */
export function vary(src, R, count = 1, { transpose = false } = {}) {
  let ns = clone(src);
  const notes = () => ns.map((n, i) => i).filter((i) => !ns[i].rest);
  const ops = [
    () => { // neighbour tone
      const idx = notes().slice(1, -1);
      if (!idx.length) return;
      const i = idx[Math.floor(R() * idx.length)];
      ns[i].degs = ns[i].degs.map((d) => d + (R() < 0.5 ? -1 : 1));
      delete ns[i].gliss;
    },
    () => { // dotted / snapped rhythm on an equal pair
      for (let k = 0; k < 6; k++) {
        const i = Math.floor(R() * (ns.length - 1));
        const a = ns[i], b = ns[i + 1];
        if (!a.rest && !b.rest && a.dur === b.dur && a.dur >= 2 && a.dur % 2 === 0) {
          if (R() < 0.6) { a.dur *= 1.5; b.dur *= 0.5; } else { a.dur *= 0.5; b.dur *= 1.5; }
          return;
        }
      }
    },
    () => { // ornament a long note: appoggiatura from above, or vibrato
      const idx = notes().filter((i) => ns[i].dur >= 4);
      if (!idx.length) return;
      const i = idx[Math.floor(R() * idx.length)];
      if (R() < 0.5) {
        const n = ns[i];
        const lead = { degs: n.degs.map((d) => d + 1), dur: 1, art: '' };
        n.dur -= 1;
        ns.splice(i, 0, lead);
      } else if (!ns[i].art.includes('~')) ns[i].art += '~';
    },
    () => { // passing tone between a skip of a third
      for (let i = 0; i < ns.length - 1; i++) {
        const a = ns[i], b = ns[i + 1];
        if (a.rest || b.rest || a.degs.length > 1 || b.degs.length > 1 || a.dur < 2) continue;
        if (Math.abs(a.degs[0] - b.degs[0]) === 2 && R() < 0.7) {
          const half = Math.floor(a.dur / 2);
          a.dur -= half;
          ns.splice(i + 1, 0, { degs: [(a.degs[0] + b.degs[0]) / 2], dur: half, art: '' });
          return;
        }
      }
    },
    () => { // grace note
      const idx = notes();
      const i = idx[Math.floor(R() * idx.length)];
      if (i !== undefined && !ns[i].art.includes('g')) ns[i].art += 'g';
    },
  ];
  for (let k = 0; k < count; k++) ops[Math.floor(R() * ops.length)]();
  if (transpose) { const s = R() < 0.5 ? -1 : 1; ns = ns.map((n) => (n.rest ? n : { ...n, degs: n.degs.map((d) => d + s), gliss: n.gliss !== undefined ? n.gliss + s : undefined })); }
  return ns;
}

/** Ends a phrase on the given scale degree (nearest octave), held with vibrato. */
export function cadence(ns, target, n) {
  for (let i = ns.length - 1; i >= 0; i--) {
    if (ns[i].rest) continue;
    const d = ns[i].degs[0];
    let best = d, bd = 99;
    for (let k = -2; k <= 2; k++) { const c = target + k * n; if (Math.abs(c - d) < bd) { bd = Math.abs(c - d); best = c; } }
    ns[i].degs = [best];
    delete ns[i].gliss;
    // absorb trailing rests into the final note
    let extra = 0;
    for (let j = i + 1; j < ns.length; j++) extra += ns[j].dur;
    ns[i].dur += extra;
    ns.length = i + 1;
    if (!ns[i].art.includes('~')) ns[i].art += '~';
    break;
  }
  return ns;
}

/**
 * Walks a track's form and schedules its voices.
 */
export class Sequencer {
  /**
   * @param {object} eng AudioEngine
   * @param {string} id track id
   * @param {object} track track data
   * @param {AudioNode} out destination
   */
  constructor(eng, id, track, out) {
    this.eng = eng;
    this.id = id;
    this.T = track;
    this.out = out;
    this.scale = Array.isArray(track.scale) ? track.scale : SCALES[track.scale];
    this.motifs = {};
    for (const [k, v] of Object.entries(track.motifs || {})) this.motifs[k] = parseMotif(v);
    this.patterns = {};
    this.formIdx = 0;
    this.cycle = 0;
    this.sec = null;
    this.running = false;
    this.events = 0;
  }

  start(t) { this.nextBar = t; this.running = true; this.halted = false; }

  stop() { this.running = false; }

  get stepsPerBar() { return this.T.beats * this.T.sub; }

  midi(deg, oct = 0, root = 0) {
    const n = this.scale.length;
    const d = deg + root;
    const di = Math.floor(d);
    let m = this.T.key + 12 * oct + this.scale[mod(di, n)] + 12 * Math.floor(di / n);
    if (d !== di) m += 1; // half-degree passing tone → chromatic neighbour
    return m;
  }

  /** Schedules every bar that starts before `until` (AudioContext seconds). */
  pump(until) {
    if (!this.running) return;
    let guard = 0;
    while (this.nextBar < until && guard++ < 8) {
      if (!this.sec || this.barInSec >= this.sec.def.bars) this._startSection();
      this._composeBar();
      this.nextBar += this.sec.barDur;
      this.barInSec += 1;
    }
  }

  emit(t, voice, ev) {
    this.events++;
    if (this.eng.log) this.eng.log.push([+t.toFixed(3), this.sec.name, voice, ev.inst || ev.kind || '', ev.midi ?? (ev.notes ? ev.notes.map((n) => n.midi).join(',') : ev.midis ? ev.midis.join(',') : ''), ev.art || '']);
    VOICES[voice](this.eng, this.out, Math.max(t, this.eng.ctx.currentTime), ev);
  }

  _startSection() {
    const T = this.T;
    const form = T.form;
    if (this.formIdx >= form.length) { this.formIdx = T.loop ?? 0; this.cycle++; }
    const name = form[this.formIdx++];
    const def = T.sections[name];
    if (!def) throw new Error(`track ${this.id}: no section ${name}`);
    const I = this.eng.intensityValue;
    const tempo = T.bpm * (1 + (T.tempoLift ?? 0.05) * I);
    const stepDur = 60 / tempo / T.sub;
    const sec = { name, def, stepDur, barDur: stepDur * this.stepsPerBar, start: this.nextBar, melodies: {}, R: rng(hash(this.id, name, this.cycle, this.formIdx, Math.floor(Math.random() * 3))) };
    this.sec = sec;
    this.barInSec = 0;
    for (const [lname, param] of Object.entries(def.on || {})) {
      const L = T.layers[lname];
      if (!L) throw new Error(`track ${this.id}: no layer ${lname}`);
      if (L.type === 'melody') sec.melodies[lname] = this._composeMelody(L, String(param), sec);
    }
  }

  /** Expands a phrase list ("A A* - B.") into absolute-step notes. */
  _composeMelody(L, param, sec) {
    const R = sec.R;
    const spb = this.stepsPerBar;
    const n = this.scale.length;
    const notes = [];
    const phrases = [];
    let pos = 0;
    for (const tok of param.split(/\s+/).filter(Boolean)) {
      if (tok[0] === '-') { pos += spb * (Number(tok.slice(1)) || 1); continue; }
      const m = /^([A-Za-z]\w*?)([*./^_?]*)$/.exec(tok);
      const base = this.motifs[m[1]];
      if (!base) throw new Error(`track ${this.id}: no motif ${m[1]}`);
      const mods = m[2];
      let ns = clone(base);
      const nv = (mods.match(/\*/g) || []).length;
      if (nv) ns = vary(ns, R, nv + (R() < 0.4 ? 1 : 0), { transpose: nv >= 2 && R() < 0.5 });
      if (mods.includes('.')) ns = cadence(ns, 0, n);
      if (mods.includes('/')) ns = cadence(ns, L.half ?? 3, n);
      let oct = L.oct || 0;
      if (mods.includes('^')) oct += 1;
      if (mods.includes('_')) oct -= 1;
      if (L.lift !== undefined && this.eng.intensityValue >= L.lift && !mods.includes('.')) oct += 1;
      const len = ns.reduce((a, x) => a + x.dur, 0);
      const skip = mods.includes('?') && R() < 0.4;
      if (!skip) {
        const ph = [];
        let p = pos;
        for (const x of ns) {
          if (!x.rest) ph.push({ step: p, dur: x.dur, midis: x.degs.map((d) => this.midi(d, oct)), gliss: x.gliss !== undefined ? this.midi(x.gliss, oct) : undefined, glissDegs: x.gliss !== undefined ? [x.gliss, x.degs[0], oct] : undefined, art: x.art, up: this.midi(x.degs[0] + 1, oct) });
          p += x.dur;
        }
        if (ph.length) phrases.push(ph);
      }
      pos += Math.ceil(len / spb) * spb;
    }
    for (const ph of phrases) notes.push(...ph.map((x) => ({ ...x, phrase: ph })));
    return { notes, phrases };
  }

  _composeBar() {
    const sec = this.sec;
    const T = this.T;
    const spb = this.stepsPerBar;
    const b = this.barInSec;
    const t0 = this.nextBar;
    const lastBar = b === sec.def.bars - 1;
    const I = this.eng.intensityValue;
    const roots = sec.def.roots || [0];
    const root = roots[b % roots.length];
    const prevRoot = b ? roots[(b - 1) % roots.length] : null;
    const R = sec.R;
    const human = T.human ?? 0.006;
    const stepT = (s) => {
      let t = t0 + s * sec.stepDur;
      if (T.swing && Math.floor(s) % 2 === 1) t += T.swing * sec.stepDur;
      return t + (R() - 0.5) * 2 * human;
    };
    for (const [lname, param] of Object.entries(sec.def.on || {})) {
      const L = T.layers[lname];
      if (this.eng.layerFilter && !this.eng.layerFilter(lname)) continue;
      if (L.min !== undefined && I < L.min) continue;
      if (L.max !== undefined && I > L.max) continue;
      const vol = L.vel ?? 0.8;
      switch (L.type) {
        case 'melody': this._barMelody(L, sec.melodies[lname], b, stepT, R); break;
        case 'ostinato': {
          const names = String(param).split(/\s+/);
          const key = names[b % names.length];
          if (key === '-') break;
          const src = L.patterns[key];
          if (!src) throw new Error(`track ${this.id}: no ostinato ${key}`);
          const pp = (this.patterns[`${lname}/${key}`] ||= parseMotif(src));
          let s = 0;
          for (const x of pp) {
            if (!x.rest && s < spb) {
              let degs = x.degs;
              if (L.vary && R() < L.vary && degs.length === 1) degs = [degs[0] + (R() < 0.5 ? -1 : 1)];
              const v = vol * (s % T.sub === 0 ? 1 : 0.78) * (0.92 + R() * 0.16);
              for (const d of degs) {
                const ev = { inst: L.inst, midi: this.midi(d, L.oct || 0, root), vel: v, pan: (L.pan || 0) + (R() - 0.5) * (L.spread || 0), art: x.art, dur: x.dur * sec.stepDur };
                this.emit(stepT(s), 'pluck', ev);
              }
              if (L.dense !== undefined && I >= L.dense && R() < 0.5 + I * 0.4) {
                this.emit(stepT(s) + sec.stepDur * 0.5, 'pluck', { inst: L.inst, midi: this.midi(degs[0] + this.scale.length, L.oct || 0, root), vel: v * 0.55, pan: -(L.pan || 0) * 0.5, dur: sec.stepDur });
              }
            }
            s += x.dur;
          }
          break;
        }
        case 'perc': {
          const P = L.patterns[String(param)];
          if (!P) throw new Error(`track ${this.id}: no perc pattern ${param}`);
          const lines = lastBar && P.fill ? P.fill : P.lines;
          for (const ln of lines) {
            if (ln.min !== undefined && I < ln.min) continue;
            if (ln.max !== undefined && I > ln.max) continue;
            const s = pat(ln.s);
            const L0 = (b * spb) % s.length;
            for (let k = 0; k < spb; k++) {
              const c = s[(L0 + k) % s.length];
              if (c === '.' || c === undefined) continue;
              if (ln.prob !== undefined && R() > ln.prob * (ln.ip ? 0.4 + I : 1)) continue;
              const t = stepT(k);
              const vel = (c >= '1' && c <= '9' ? Number(c) / 9 : 0.8) * (ln.vel ?? 1) * (0.92 + R() * 0.16);
              const ev = { inst: ln.i, vel, pan: (ln.pan || 0) + (R() - 0.5) * (ln.spread || 0), rate: ln.rate, gain: ln.gain };
              const voice = ln.voice || 'hit';
              if (voice === 'swell') { this.emit(t, 'swell', { ...ev, dur: (ln.len || 8) * sec.stepDur }); continue; }
              if (c === 'f') this.emit(t - 0.028, voice, { ...ev, vel: vel * 0.55 });
              if (c === 'r') {
                const n = ln.roll || 4;
                for (let q = 0; q < n; q++) this.emit(t + (q * sec.stepDur) / n, voice, { ...ev, vel: 0.35 + (0.5 * q) / n });
                continue;
              }
              if (c === 'R') { // accelerating kakko-style roll over the next 4 steps
                const span = sec.stepDur * 4;
                let tt = 0, gap = span / 4;
                while (tt < span) { this.emit(t + tt, voice, { ...ev, vel: 0.35 + (0.5 * tt) / span }); tt += gap; gap = Math.max(0.035, gap * 0.72); }
                continue;
              }
              this.emit(t, voice, ev);
            }
          }
          break;
        }
        case 'drone': case 'sho': {
          const follow = param === 'roots' || L.type === 'sho';
          if (follow) {
            if (prevRoot !== null && root === prevRoot && !(L.every && b % L.every === 0)) break;
            let span = 1;
            for (let k = b + 1; k < sec.def.bars && roots[k % roots.length] === root && !(L.every && k % L.every === 0); k++) span++;
            const shape = L.shape || [0, 4];
            const midis = shape.map((d) => this.midi(d, L.oct || 0, root));
            const dur = span * sec.barDur;
            if (L.type === 'sho') this.emit(t0, 'sho', { midis, dur: dur - 0.3, vel: vol, pan: L.pan });
            else this.emit(t0, L.voice || 'pad', { midis, dur, vel: vol, kind: L.kind, pan: L.pan, freq: L.freq });
          } else if (b === 0) {
            const degs = String(param).split(/\s+/).map(Number);
            this.emit(t0, L.voice || 'pad', { midis: degs.map((d) => this.midi(d, L.oct || 0)), dur: sec.def.bars * sec.barDur, vel: vol, kind: L.kind, pan: L.pan, freq: L.freq });
          }
          break;
        }
        case 'texture': {
          const dens = Number(param) || 1;
          let p = (L.prob ?? 0.5) * dens * (L.ip ? 0.5 + I : 1);
          while (p > 0) {
            if (R() < Math.min(1, p)) {
              const at = t0 + R() * sec.barDur * 0.9;
              if (L.voice === 'chime') {
                const degs = L.degs || [0, 1, 2, 3, 4, 5, 6, 7];
                const n = 2 + Math.floor(R() * (L.n || 4));
                let tt = at;
                for (let k = 0; k < n; k++) {
                  this.emit(tt, 'chime', { midi: this.midi(degs[Math.floor(R() * degs.length)], L.oct || 1), vel: vol * (0.5 + R() * 0.5), pan: (R() - 0.5) * 1.2 });
                  tt += 0.06 + R() * R() * 0.5;
                }
              } else if (L.voice === 'wind') {
                this.emit(at, 'wind', { dur: sec.barDur * (1.5 + R() * 2), vel: vol, freq: L.freq || 600, pan: (R() - 0.5) });
              } else if (L.voice === 'pluck') {
                const degs = L.degs || [0, 2, 4];
                this.emit(stepT(Math.floor(R() * spb)), 'pluck', { inst: L.inst, midi: this.midi(degs[Math.floor(R() * degs.length)], L.oct || 0, L.followRoot ? root : 0), vel: vol * (0.6 + R() * 0.4), pan: (R() - 0.5) * 1.2, art: L.art });
              } else {
                this.emit(L.onBeat ? t0 : at, 'hit', { inst: L.inst, vel: vol * (0.7 + R() * 0.3), pan: (R() - 0.5) * (L.spread ?? 1), rate: L.rate });
              }
            }
            p -= 1;
          }
          break;
        }
        default: throw new Error(`layer type ${L.type}`);
      }
    }
  }

  _barMelody(L, mel, b, stepT, R) {
    if (!mel) return;
    const sec = this.sec;
    const spb = this.stepsPerBar;
    const lo = b * spb, hi = lo + spb;
    const isFlute = !!FLUTES[L.inst];
    const vel = L.vel ?? 0.8;
    const sd = sec.stepDur;
    const pan = L.pan || 0;
    if (isFlute) {
      for (const ph of mel.phrases) {
        if (ph[0].step < lo || ph[0].step >= hi) continue;
        const t0 = stepT(ph[0].step - lo);
        const notes = [];
        for (const x of ph) {
          let t = (x.step - ph[0].step) * sd;
          let d = x.dur * sd * (L.legato ?? 0.97);
          const v = vel * (0.85 + R() * 0.15) * (x.art.includes('a') ? 1.15 : 1);
          let art = x.art.replace('a', '>');
          if (x.gliss !== undefined) { // a quick run up to the note
            const [ga, gb, oct] = x.glissDegs;
            const dir = gb > ga ? 1 : -1;
            for (let g = ga; g !== gb; g += dir) { notes.push({ t, d: 0.055, midi: this.midi(g, oct), vel: v * 0.8 }); t += 0.055; d -= 0.055; }
          }
          if (art.includes('g')) { notes.push({ t, d: 0.07, midi: x.up, vel: v }); t += 0.07; d -= 0.07; art = art.replace('g', ''); }
          notes.push({ t, d: Math.max(0.06, d), midi: x.midis[0], vel: v, art, trill: x.up });
        }
        this.emit(t0, 'flute', { inst: L.inst, notes, pan, gain: L.gain });
      }
      return;
    }
    for (const x of mel.notes) {
      if (x.step < lo || x.step >= hi) continue;
      const t = stepT(x.step - lo);
      const v = vel * (0.85 + R() * 0.15) * (x.art.includes('a') ? 1.15 : 1);
      if (x.gliss !== undefined) {
        const [ga, gb, oct] = x.glissDegs;
        const dir = gb > ga ? 1 : -1;
        const n = Math.abs(gb - ga);
        const gs = Math.min(0.045, (x.dur * sd * 0.5) / Math.max(1, n));
        for (let g = ga, k = 0; g !== gb; g += dir, k++) {
          this.emit(t + k * gs, 'pluck', { inst: L.inst, midi: this.midi(g, oct), vel: v * (0.45 + 0.4 * (k / n)), pan: pan + (dir * (k / n - 0.5)) * 0.4, gain: L.gain });
        }
        this.emit(t + n * gs, 'pluck', { inst: L.inst, midi: x.midis[0], vel: v, pan, art: x.art, dur: x.dur * sd, gain: L.gain });
        continue;
      }
      if (x.art.includes('g')) this.emit(t - 0.07, 'pluck', { inst: L.inst, midi: x.up, vel: v * 0.6, pan, gain: L.gain });
      for (const m of x.midis) this.emit(t, 'pluck', { inst: L.inst, midi: m, vel: v, pan, art: x.art, dur: x.dur * sd, gain: L.gain });
    }
  }
}

export { PLUCK_PLAY };

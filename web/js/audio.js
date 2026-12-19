// Grandmaster Go – audio engine: all music and sound effects are synthesised
// at run time with the Web Audio API (no audio files).
//
//   import { AudioEngine, TRACKS, SFX_NAMES } from './audio.js';
//   const audio = new AudioEngine({ musicVolume: 0.6, sfxVolume: 0.8 });
//   button.addEventListener('click', () => { audio.unlock(); audio.playMusic('menu'); });
//   audio.sfx('stone', { pan: -0.3 });
//
// Signal flow
//   track sequencer → track bus ─┬─ music dry ─ duck ─ volume ─────────┐
//                                └─ send ─ music wet ─ duck ─ volume ─ hall ┤
//   sfx voices → dry | room (→ room reverb) | hall (→ hall reverb) ───────┤
//                                     master (mute) → soft-clip limiter → out
//
// Design notes: instruments are pre-rendered once into AudioBuffers
// (Karplus–Strong strings, modal drums, bells, gongs, stones – see
// audio-samples.js); a lookahead scheduler composes one bar at a time
// (audio-seq.js) from data-only track descriptions (audio-tracks.js).

import { toBuffer, rng } from './audio-dsp.js';
import { SampleBank } from './audio-samples.js';
import { Sequencer, SCALES } from './audio-seq.js';
import { TRACK_DATA } from './audio-tracks.js';
import { SFX, SFX_NAMES } from './audio-sfx.js';
import { PLUCK_PLAY, FLUTES } from './audio-voices.js';

/** Music track ids (one per scenario / level, plus menu, intro, stingers, demo). */
export const TRACKS = ['menu', 'intro', 'garden', 'korean', 'castle', 'chinese', 'japanese', 'dragon', 'victory', 'defeat', 'demo'];

export { SFX_NAMES };

/** Suggested track for each difficulty level. */
export const LEVEL_TRACKS = {
  'super-easy': 'garden', easy: 'korean', normal: 'castle', hard: 'chinese', 'super-hard': 'japanese', insane: 'dragon',
};

const LOOKAHEAD = 0.4; // seconds of music scheduled ahead of the clock
const TICK_MS = 60;
const clamp01 = (x) => Math.max(0, Math.min(1, Number(x) || 0));

/** Wave-shaper curve for input pre-scaled by ½: linear up to 0.7, then a
 *  smooth tanh knee that never exceeds 0.98. */
function softClipCurve(n = 4097) {
  const c = new Float32Array(n);
  const k = 0.7, room = 0.98 - k;
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 2;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= k ? a : k + room * Math.tanh((a - k) / room));
  }
  return c;
}

export class AudioEngine {
  /**
   * @param {object} [o]
   * @param {number} [o.musicVolume=0.6] 0‥1
   * @param {number} [o.sfxVolume=0.8] 0‥1
   * @param {boolean} [o.muted=false]
   * @param {BaseAudioContext} [o.context] use this context (e.g. an OfflineAudioContext in tests)
   * @param {boolean} [o.manual=false] no timer: the caller drives `pump()` (offline rendering)
   * @param {boolean} [o.suspendWhenHidden=true] suspend the context while the page is hidden
   */
  constructor({ musicVolume = 0.6, sfxVolume = 0.8, muted = false, context = null, manual = false, suspendWhenHidden = true } = {}) {
    this._mv = clamp01(musicVolume);
    this._sv = clamp01(sfxVolume);
    this._muted = !!muted;
    this._ctxOpt = context;
    this._manual = manual;
    this._hideSuspend = suspendWhenHidden;
    this.ctx = null;
    this._want = null;      // requested track (kept while locked)
    this._cur = null;       // {id, seq, bus}
    this._intensityTarget = 0;
    this.intensityValue = 0;
    this._paused = false;
    this._ducked = false;
    this._waves = new Map();
    this._pv = 0;
    this.stats = { created: 0, live: 0, schedMs: 0, ticks: 0 };
    this._warnings = new Set();
  }

  /* ------------------------------------------------------------ setup */

  /**
   * Creates / resumes the AudioContext. Call from a user gesture (autoplay
   * policy). Starts the track requested earlier with playMusic(), if any.
   * @returns {Promise<void>}
   */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!this._ctxOpt && !AC) return Promise.resolve();
        this.ctx = this._ctxOpt || new AC({ latencyHint: 'interactive' });
        this._build();
      }
      const p = this.ctx.state === 'suspended' && this.ctx.resume && !(typeof document !== 'undefined' && document.hidden && this._hideSuspend)
        ? this.ctx.resume().catch(() => {}) : Promise.resolve();
      if (this._want && (!this._cur || this._cur.id !== this._want)) this._startTrack(this._want, 1.5);
      return p;
    } catch (e) {
      console.warn('audio: unlock failed', e);
      return Promise.resolve();
    }
  }

  /** True once unlock() created the context. */
  get unlocked() { return !!this.ctx; }

  _build() {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    this.bank = new SampleBank(ctx);
    // shared white noise (flute breath, wind, whooshes)
    const R = rng(42);
    const nz = new Float32Array(Math.floor(sr * 2));
    for (let i = 0; i < nz.length; i++) nz[i] = R() * 2 - 1;
    this.noise = toBuffer(ctx, sr, nz);

    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    // output: master → soft-clipping safety limiter (transparent below
    // -3 dBFS, never exceeds 0.98). (DynamicsCompressorNode was measured to
    // dull short transients such as the stone click, so it is not used.)
    this.master = g(this._muted ? 0 : 1);
    const pre = g(0.5);
    const clip = ctx.createWaveShaper();
    clip.curve = softClipCurve();
    clip.oversample = '2x';
    this.master.connect(pre).connect(clip).connect(ctx.destination);

    // reverbs (synthesised impulse responses)
    this.hall = ctx.createConvolver();
    this.room = ctx.createConvolver();
    const hallRet = g(0.9), roomRet = g(0.8);
    this.hall.connect(hallRet).connect(this.master);
    this.room.connect(roomRet).connect(this.master);

    // music path
    this.musicDry = g(); this.musicWet = g();
    this._duckD = g(); this._duckW = g();
    this._volD = g(this._mv); this._volW = g(this._mv);
    this.musicDry.connect(this._duckD).connect(this._volD).connect(this.master);
    this.musicWet.connect(this._duckW).connect(this._volW).connect(this.hall);

    // sfx path
    const dry = g(this._sv), room = g(this._sv), hall = g(this._sv);
    dry.connect(this.master);
    room.connect(this.master);
    room.connect(g(0.35)).connect(this.room);
    hall.connect(this.master);
    hall.connect(g(0.45)).connect(this.hall);
    this.sfxBus = { dry, room, hall };

    // live tension value for pads etc.
    this._intensityCS = ctx.createConstantSource();
    this._intensityCS.offset.value = this._intensityTarget;
    this._intensityCS.start();
    this.intensity = this._intensityCS;
    this.intensityValue = this._intensityTarget;
    this._lastTick = ctx.currentTime;

    if (!this._manual) this._timer = setInterval(() => this._tick(), TICK_MS);
    if (typeof document !== 'undefined' && this._hideSuspend && !this._ctxOpt) {
      this._onVis = () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else this.ctx.resume().catch(() => {});
      };
      document.addEventListener('visibilitychange', this._onVis);
    }
    // background sample rendering: a module worker when available, else
    // small idle slices on the main thread
    this._warmQueue = [];
    if (!this._manual && typeof Worker !== 'undefined') {
      try {
        const w = new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' });
        w.onerror = () => { this.bank.worker = null; this.bank.pending.clear(); };
        this.bank.attachWorker(w);
        this._worker = w;
      } catch { /* no module workers: fall back to idle slices */ }
    }
    // reverb impulse responses are synthesised in the worker too
    this.bank.whenReady('ir-room#0', (b) => { this.room.buffer = b; this.bank.cache.delete('ir-room#0'); });
    this.bank.whenReady('ir-hall#0', (b) => { this.hall.buffer = b; this.bank.cache.delete('ir-hall#0'); });
    this._warmKeys(['tick#0', 'tick#1', 'fan-open#0', 'fan-close#0', 'chime@93']);
    const keys = [];
    for (let v = 0; v < 8; v++) keys.push(`stone#${v}`);
    for (const n of ['stone-soft', 'stone-stone', 'lid', 'thud', 'muyu', 'hyoshigi']) for (let v = 0; v < this.bank.variants(n); v++) keys.push(`${n}#${v}`);
    if (this._manual || !this.bank.worker) this._warmKeys(keys);
    else setTimeout(() => this._warmKeys(keys), 600); // music instruments first
  }

  /** Periodic PeriodicWave cache (flutes, shō). */
  wave(key, harm) {
    let w = this._waves.get(key);
    if (!w) {
      const real = new Float32Array(harm.length + 1), imag = new Float32Array(harm.length + 1);
      harm.forEach((a, i) => { imag[i + 1] = a; });
      w = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
      this._waves.set(key, w);
    }
    return w;
  }

  /** Pre-renders sample keys in the worker, or in idle main-thread slices. */
  _warmKeys(keys) {
    if (this.bank.request(keys)) return;
    for (const k of keys) this._warmQueue.push(() => this.bank._key(k));
    if (this._warmTimer || !this._warmQueue.length || this._manual) return;
    const step = () => {
      this._warmTimer = null;
      const t0 = performance.now();
      while (this._warmQueue.length && performance.now() - t0 < 8) {
        try { this._warmQueue.shift()(); } catch (e) { console.warn('audio warm', e); }
      }
      if (this._warmQueue.length) this._warmTimer = setTimeout(step, 16);
    };
    this._warmTimer = setTimeout(step, 30);
  }

  /** Sample keys a track will need: its string notes first, then percussion. */
  _trackKeys(id) {
    const T = TRACK_DATA[id];
    const scale = Array.isArray(T.scale) ? T.scale : SCALES[T.scale];
    const notes = [], hits = [];
    for (const L of Object.values(T.layers)) {
      const names = new Set();
      if (L.type === 'perc') for (const P of Object.values(L.patterns)) for (const ln of [...P.lines, ...(P.fill || [])]) names.add(ln.voice === 'swell' ? 'gong' : ln.i);
      if (L.type === 'texture' && L.inst && !L.voice) names.add(L.inst);
      for (const n of names) for (let v = 0; v < this.bank.variants(n); v++) hits.push(`${n}#${v}`);
      const inst = L.inst;
      if (!inst || !PLUCK_PLAY[inst] || FLUTES[inst]) continue;
      for (let d = -3; d <= 13; d++) {
        const m = T.key + 12 * (L.oct || 0) + scale[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
        if (m >= 28 && m <= 100) notes.push(this.bank.pluckKey(inst, m, 0));
      }
    }
    return [...new Set([...notes, ...hits])];
  }

  /** Stops timers, closes the context (if we created it). */
  destroy() {
    clearInterval(this._timer);
    clearTimeout(this._warmTimer);
    clearTimeout(this._trimTimer);
    if (this._worker) this._worker.terminate();
    if (this._onVis) document.removeEventListener('visibilitychange', this._onVis);
    if (this.ctx && !this._ctxOpt && this.ctx.close) this.ctx.close().catch(() => {});
    this.ctx = null;
    this._cur = null;
  }

  /* ------------------------------------------------------------ levels */

  _ramp(param, v, tc = 0.08) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(v, t, tc);
  }

  /** @param {number} v 0‥1 */
  setMusicVolume(v) {
    this._mv = clamp01(v);
    if (this.ctx) { this._ramp(this._volD.gain, this._mv); this._ramp(this._volW.gain, this._mv); }
  }

  /** @param {number} v 0‥1 */
  setSfxVolume(v) {
    this._sv = clamp01(v);
    if (this.ctx) for (const n of Object.values(this.sfxBus)) this._ramp(n.gain, this._sv);
  }

  /** @param {boolean} b */
  setMuted(b) {
    this._muted = !!b;
    if (this.ctx) this._ramp(this.master.gain, this._muted ? 0 : 1, 0.05);
  }

  get musicVolume() { return this._mv; }
  get sfxVolume() { return this._sv; }
  get muted() { return this._muted; }

  _applyDuck(tc = 0.15) {
    if (!this.ctx) return;
    const v = (this._paused ? 0 : 1) * (this._ducked ? 0.3 : 1);
    this._ramp(this._duckD.gain, v, tc);
    this._ramp(this._duckW.gain, v, tc);
  }

  /** Lowers the music under dialogs / cut-scene speech. @param {boolean} on */
  duck(on) { this._ducked = !!on; this._applyDuck(on ? 0.12 : 0.4); }

  /**
   * Pauses the music (fades out and holds its place); sound effects keep
   * working, e.g. for a pause menu. The context itself is suspended
   * automatically while the page is hidden.
   * @param {boolean} b
   */
  setPaused(b) {
    b = !!b;
    if (b === this._paused) return;
    this._paused = b;
    this._applyDuck(b ? 0.1 : 0.3);
    if (!b && this._cur && this.ctx) this._cur.seq.nextBar = Math.max(this._cur.seq.nextBar, this.ctx.currentTime + 0.1);
  }

  get paused() { return this._paused; }

  /**
   * Musical tension 0‥1 (close fight / endgame): denser drums, higher
   * register, brighter pads, slightly faster tempo. Applied smoothly.
   * @param {number} x
   */
  setIntensity(x) {
    this._intensityTarget = clamp01(x);
    if (this.ctx) { const t = this.ctx.currentTime; this._intensityCS.offset.cancelScheduledValues(t); this._intensityCS.offset.setTargetAtTime(this._intensityTarget, t, 1.5); }
  }

  get intensityTarget() { return this._intensityTarget; }

  /* ------------------------------------------------------------ music */

  /** Currently playing (or requested, before unlock) track id, or null. */
  get currentTrack() { return this._cur ? this._cur.id : this._want; }

  /**
   * Crossfades to a track; the same track again is a no-op. Before unlock()
   * the request is remembered and starts on unlock.
   * @param {string} track one of TRACKS
   * @param {{fade?: number}} [o] crossfade seconds
   */
  playMusic(track, { fade = 2 } = {}) {
    if (!TRACK_DATA[track]) { this._warn(`unknown track ${track}`); return; }
    if (this.currentTrack === track) return;
    this._want = track;
    if (this.ctx) this._startTrack(track, fade);
  }

  /** Fades the music out. @param {{fade?: number}} [o] */
  stopMusic({ fade = 1.5 } = {}) {
    this._want = null;
    if (this.ctx && this._cur) this._fadeOut(this._cur, fade);
    this._cur = null;
  }

  _fadeOut(cur, fade) {
    const t = this.ctx.currentTime;
    const p = cur.bus.gain;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(0, t + Math.max(0.02, fade));
    cur.seq.stop();
    const kill = () => { try { cur.bus.disconnect(); cur.send.disconnect(); } catch { /* gone */ } };
    if (this._manual) cur.killAt = t + fade + 6; else setTimeout(kill, (fade + 6) * 1000);
  }

  _startTrack(id, fade) {
    const ctx = this.ctx;
    const T = TRACK_DATA[id];
    if (this._cur) this._fadeOut(this._cur, fade);
    const bus = ctx.createGain();
    const send = ctx.createGain();
    send.gain.value = T.reverb ?? 0.35;
    bus.connect(this.musicDry);
    bus.connect(send).connect(this.musicWet);
    const t = ctx.currentTime;
    const gain = T.gain ?? 1;
    if (fade > 0.05) { bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(gain, t + fade); } else bus.gain.value = gain;
    const seq = new Sequencer(this, id, T, bus);
    seq.start(t + 0.12);
    const keys = this._trackKeys(id);
    this._cur = { id, seq, bus, send, keys };
    // with a worker, hold the first bar (≤ 2 s) until the instruments are
    // rendered off the main thread; the music fades in anyway
    if (this.bank.worker && keys.some((k) => !this.bank.cache.has(k))) this._cur.holdUntil = t + 2;
    this._want = id;
    this._warmKeys(keys);
    // free string samples of instruments the new track does not use (memory on phones)
    if (!this._manual) {
      clearTimeout(this._trimTimer);
      this._trimTimer = setTimeout(() => {
        const keep = new Set(['koto']); // used by sound effects
        for (const L of Object.values(TRACK_DATA[this.currentTrack || id].layers)) if (L.inst) keep.add(L.inst);
        this.bank.trimPlucks(keep);
      }, (fade + 8) * 1000);
    }
    if (this._manual) this.pump();
  }

  /** Scheduler step (called by the timer, or manually in offline rendering). */
  pump(now = this.ctx.currentTime) {
    const t0 = performance.now();
    const dt = Math.max(0, now - this._lastTick);
    this._lastTick = now;
    this.intensityValue += (this._intensityTarget - this.intensityValue) * (1 - Math.exp(-dt / 2));
    const cur = this._cur;
    if (cur && cur.holdUntil) {
      if (now < cur.holdUntil && cur.keys.some((k) => this.bank.pending.has(k))) cur.seq.nextBar = Math.max(cur.seq.nextBar, now + 0.1);
      else cur.holdUntil = 0;
    }
    if (cur && !this._paused) {
      if (cur.seq.nextBar < now) cur.seq.nextBar = now + 0.05; // fell behind (throttled): resync
      try { cur.seq.pump(now + LOOKAHEAD); } catch (e) { console.error('audio: sequencer', e); cur.seq.stop(); }
    }
    this.stats.schedMs += performance.now() - t0;
    this.stats.ticks += 1;
  }

  _tick() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.pump();
  }

  /* ------------------------------------------------------------ sfx */

  /**
   * Plays a sound effect (see SFX_NAMES). Silent no-op before unlock().
   * @param {string} name
   * @param {{pan?: number, gain?: number, variant?: any}} [o]
   *   variant: capture → number of stones; count → index (rising pitch);
   *   tick → 0|1 (tick/tock); firework → 'launch' for the whistle; stone → 0‥7.
   */
  sfx(name, { pan = 0, gain = 1, variant } = {}) {
    const f = SFX[name];
    if (!f) { this._warn(`unknown sfx ${name}`); return; }
    if (!this.ctx || this.ctx.state === 'closed') return;
    try { f(this, this.ctx.currentTime + 0.01, { pan: Math.max(-1, Math.min(1, pan)), gain, variant }); } catch (e) { console.warn('audio: sfx', name, e); }
  }

  _warn(msg) {
    if (this._warnings.has(msg)) return;
    this._warnings.add(msg);
    console.warn(`audio: ${msg}`);
  }
}

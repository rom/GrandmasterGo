// Bridge to the Go engine compiled to WebAssembly (cmd/wasm).
//
// The main thread runs one instance for the rules (fast, synchronous calls);
// the AI runs in a Web Worker (ai-worker.js) with its own instance so that
// thinking never blocks the animations.

import './wasm_exec.js';

let enginePromise = null;

/** Loads the engine once; resolves to the global GoEngine object. */
export function loadEngine(url = 'wasm/engine.wasm') {
  if (enginePromise) return enginePromise;
  enginePromise = new Promise((resolve, reject) => {
    const go = new globalThis.Go();
    globalThis.__goEngineReady = () => resolve(globalThis.GoEngine);
    const start = (result) => { go.run(result.instance); };
    const fallback = () => fetch(url).then((r) => {
      if (!r.ok) throw new Error(`engine: HTTP ${r.status}`);
      return r.arrayBuffer();
    }).then((buf) => WebAssembly.instantiate(buf, go.importObject)).then(start);
    if (WebAssembly.instantiateStreaming) {
      WebAssembly.instantiateStreaming(fetch(url), go.importObject).then(start).catch(() => fallback().catch(reject));
    } else {
      fallback().catch(reject);
    }
  });
  return enginePromise;
}

function parse(s) {
  const v = typeof s === 'string' ? JSON.parse(s) : s;
  return v;
}

/** Rule presets, level ids and engine version. */
export function presets(E) { return parse(E.presets()); }

/**
 * One game, held by the WebAssembly engine.
 * setup = { size, rules: {id, scoring, ko, suicide, komi, handicapComp}, handicap, moves? }
 */
export class GoGame {
  constructor(E, setup) {
    this.E = E;
    this.setup = { size: setup.size, rules: { ...setup.rules }, handicap: setup.handicap || 0 };
    const st = parse(E.newGame(JSON.stringify({ ...this.setup, moves: setup.moves || '' })));
    if (st.error) throw new Error(st.error);
    this.id = st.id;
    this.state = st;
  }

  get size() { return this.state.size; }
  get toPlay() { return this.state.toPlay; }
  get over() { return this.state.over; }
  get record() { return this.state.record; }
  get moveCount() { return this.state.moves; }

  refresh() { this.state = parse(this.E.state(this.id)); return this.state; }

  /** '' when legal, else an error id: occupied, suicide, ko, superko, outside, over. */
  check(x, y) { return this.E.check(this.id, x, y); }

  /** Plays for the side to move. → { ok, error?, captured: [{x,y,color}] } */
  play(x, y) {
    const r = parse(this.E.play(this.id, x, y));
    if (r.error) return { ok: false, error: r.error, captured: [] };
    this.state = r.state;
    return { ok: true, captured: r.captured || [] };
  }

  pass() {
    const r = parse(this.E.pass(this.id));
    if (r.error) return { ok: false, error: r.error };
    this.state = r.state;
    return { ok: true };
  }

  resign(color) {
    const r = parse(this.E.resign(this.id, color));
    if (!r.error) this.state = r.state;
    return !r.error;
  }

  undo(n = 1) {
    const r = parse(this.E.undo(this.id, n));
    if (r.error) return false;
    this.state = r.state;
    return true;
  }

  /** Counts the game. dead: array of indices y*n+x. */
  score(dead = []) { return parse(this.E.score(this.id, JSON.stringify(dead))); }

  /** Quick ownership estimate on the main thread (keep playouts small). */
  ownership(playouts = 60, seed = Date.now()) { return parse(this.E.ownership(this.id, playouts, seed % 2147483647)); }

  sgf(black = '', white = '', result = '') { return this.E.sgf(this.id, black, white, result); }

  free() { if (this.id) this.E.free(this.id); this.id = 0; }
}

/** Points for the top-10 (same formula as the server). */
export function points(E, input) { return E.points(JSON.stringify(input)); }

export function handicapPoints(E, size, n) { return parse(E.handicapPoints(size, n)) || []; }
export function maxHandicap(E, size) { return E.maxHandicap(size); }

/**
 * AI client: one Web Worker with its own engine instance.
 */
export class AI {
  constructor(workerURL = 'js/ai-worker.js') {
    this.worker = new Worker(workerURL, { type: 'module' });
    this.pending = new Map();
    this.seq = 0;
    this.ready = new Promise((resolve, reject) => {
      this.worker.addEventListener('message', (e) => {
        const m = e.data;
        if (m.type === 'ready') { resolve(); return; }
        if (m.type === 'fatal') { reject(new Error(m.error)); return; }
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error)); else p.resolve(m.result);
      });
      this.worker.addEventListener('error', (e) => reject(e.error || new Error(e.message || 'worker error')));
    });
  }

  request(type, payload) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, type, ...payload });
    });
  }

  /** Thinks for the side to move in game g. → Thought {move:{x,y,pass,resign}, winrate, candidates, ownership, lead} */
  async think(g, level, { timeScale = 1, seed } = {}) {
    await this.ready;
    return this.request('think', { setup: { ...g.setup, moves: g.record }, level, timeScale, seed: seed ?? Math.floor(Math.random() * 2 ** 31) });
  }

  /** Ownership estimate & dead stones in the worker. */
  async ownership(g, playouts = 400) {
    await this.ready;
    return this.request('ownership', { setup: { ...g.setup, moves: g.record }, playouts, seed: Math.floor(Math.random() * 2 ** 31) });
  }

  /** Drops all pending answers (e.g. when a game is abandoned). */
  cancelAll() {
    for (const p of this.pending.values()) p.reject(new Error('cancelled'));
    this.pending.clear();
  }

  terminate() { this.cancelAll(); this.worker.terminate(); }
}

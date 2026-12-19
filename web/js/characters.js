// Grandmaster Go – the six Go masters: rigged, animated SVG characters.
//
// Each master is a hand-authored vector illustration (see characters-<id>.js)
// built from layered, shaded shapes. The illustration is split into rig
// groups (body, torso, head, arms, hand) that this module animates with one
// shared requestAnimationFrame loop: breathing, blinking, gaze, expression
// morphs (eyes, brows and mouth are generated as live paths), lip-flap and
// scripted actions such as placing a stone or bowing.

import { t, tList } from './i18n.js';
import { eyeGeom, browGeom, mouthGeom, clamp, lerp } from './characters-kit.js';
import haru from './characters-haru.js';
import minji from './characters-minji.js';
import akane from './characters-akane.js';
import wei from './characters-wei.js';
import kage from './characters-kage.js';
import ryujin from './characters-ryujin.js';

const ART = { haru, minji, akane, wei, kage, ryujin };
const SVGNS = 'http://www.w3.org/2000/svg';

/**
 * The six masters, ordered by difficulty.
 * `seal` is a single CJK glyph for the name seal (hanko); `sealFont` says which
 * brush font contains it ('jp' → Brush JP, 'cn' → Brush CN, 'kr' → Brush KR).
 * @type {{id:string,difficulty:string,origin:string,scenario:string,music:string,color:string,seal:string,sealFont:string}[]}
 */
export const MASTERS = [
  { id: 'haru', difficulty: 'super-easy', origin: 'jp', scenario: 'garden', music: 'garden', color: '#e8a33c', seal: '春', sealFont: 'jp' },
  { id: 'minji', difficulty: 'easy', origin: 'kr', scenario: 'korean', music: 'korean', color: '#d23c4e', seal: '선', sealFont: 'kr' },
  { id: 'akane', difficulty: 'normal', origin: 'jp', scenario: 'castle', music: 'castle', color: '#b8222e', seal: '紅', sealFont: 'jp' },
  { id: 'wei', difficulty: 'hard', origin: 'cn', scenario: 'chinese', music: 'chinese', color: '#2f5f8f', seal: '道', sealFont: 'cn' },
  { id: 'kage', difficulty: 'super-hard', origin: 'jp', scenario: 'japanese', music: 'japanese', color: '#3a3f6b', seal: '影', sealFont: 'jp' },
  { id: 'ryujin', difficulty: 'insane', origin: 'jp/cn myth', scenario: 'dragon', music: 'dragon', color: '#2f9e74', seal: '龍', sealFont: 'jp' },
];

/** @param {string} id @returns {typeof MASTERS[number] | undefined} */
export function masterById(id) { return MASTERS.find((m) => m.id === id); }

/** CSS font-family for a master's seal glyph. */
export function sealFontFamily(m) {
  return m.sealFont === 'cn' ? 'Brush CN' : m.sealFont === 'kr' ? 'Brush KR' : 'Brush JP';
}

/**
 * A random line of dialogue.
 * @param {string} id master id
 * @param {string} kind greet|move|capture|captured|atari|winning|losing|pass|win|lose|resign
 */
export function quote(id, kind) {
  const list = tList(`characters.${id}.quotes.${kind}`);
  if (!list.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}

// ---------------------------------------------------------------------------
// Expressions: parameter sets that are blended smoothly.
// ---------------------------------------------------------------------------
const BASE = { open: 1, squint: 0.05, lift: 0, tilt: 0, arch: 0, basym: 0, smile: 0.12, mopen: 0, wide: 1, asym: 0, blush: 0, gx: 0, gy: 0, sweat: 0, tear: 0 };
const EXPR = {
  neutral: {},
  think: { open: 0.8, squint: 0.18, lift: 0.1, tilt: -0.35, basym: 0.9, smile: -0.08, wide: 0.78, asym: 0.35, gx: 0.45, gy: -0.45 },
  happy: { open: 0.88, squint: 0.6, lift: 0.5, tilt: 0.25, smile: 0.95, mopen: 0.32, wide: 1.12, blush: 0.7 },
  smug: { open: 0.6, squint: 0.3, lift: 0.05, tilt: -0.25, basym: 0.7, smile: 0.5, asym: 0.75 },
  worried: { open: 1.08, squint: 0, lift: 0.45, tilt: 1.1, smile: -0.45, mopen: 0.08, wide: 0.82, sweat: 1 },
  angry: { open: 0.86, squint: 0.35, lift: -0.65, tilt: -1.2, smile: -0.6, mopen: 0.14, wide: 0.95 },
  surprised: { open: 1.32, squint: 0, lift: 1.25, tilt: 0.3, smile: 0, mopen: 0.8, wide: 0.6 },
  sad: { open: 0.7, squint: 0.1, lift: 0.15, tilt: 1.05, smile: -0.7, wide: 0.88, gy: 0.55, tear: 1 },
};
export const EXPRESSIONS = Object.keys(EXPR);
export const ACTIONS = ['place', 'bow', 'victory', 'defeat', 'nod', 'shake', 'laugh', 'gasp', 'enter', 'exit'];

const POSE0 = { x: 0, y: 0, rot: 0, s: 1, op: 1, lean: 0, tsy: 1, ty: 0, hr: 0, hx: 0, hy: 0, hs: 1, sh: 0, el: 0, wr: 0, hand: 1, hdx: 0, hdy: 0, stone: 1, arml: 0 };

const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);

/** Keyframe interpolation: frames = [[t, {k:v}], …] (missing keys = 0 offset / rest). */
function sampleFrames(frames, p) {
  const out = {};
  const keys = new Set();
  for (const [, f] of frames) for (const k in f) keys.add(k);
  for (const k of keys) {
    // Find surrounding keyframes having k (rest value assumed at t=0 and t=1 if absent).
    let a = [0, k in POSE0 ? POSE0[k] : 0];
    let b = [1, k in POSE0 ? POSE0[k] : 0];
    for (const [ft, f] of frames) {
      if (!(k in f)) continue;
      if (ft <= p && ft >= a[0]) a = [ft, f[k]];
      if (ft >= p && ft <= b[0]) { b = [ft, f[k]]; break; }
    }
    const span = b[0] - a[0];
    const tt = span <= 0 ? 1 : ease((p - a[0]) / span);
    out[k] = lerp(a[1], b[1], tt);
  }
  return out;
}

function actionDef(name, tune) {
  const pl = tune.place || {};
  switch (name) {
    case 'place': return {
      ms: 950, expr: { gy: 1, gx: 0.15 },
      frames: [
        [0.0, {}],
        [0.32, { sh: pl.sh ?? -14, el: pl.el ?? 40, wr: pl.wr ?? 30, hand: pl.s ?? 1.18, hdx: pl.dx ?? 30, hdy: pl.dy ?? 120, lean: 2.5, hr: 2, hy: 6 }],
        [0.44, { sh: pl.sh ?? -14, el: pl.el ?? 40, wr: (pl.wr ?? 30) + 6, hand: pl.s ?? 1.18, hdx: pl.dx ?? 30, hdy: (pl.dy ?? 120) + 16, lean: 3, hr: 2, hy: 7 }],
        [0.56, { sh: pl.sh ?? -14, el: pl.el ?? 40, wr: pl.wr ?? 30, hand: pl.s ?? 1.18, hdx: pl.dx ?? 30, hdy: (pl.dy ?? 120) + 6, lean: 2.5, hr: 2, hy: 6, stone: 0 }],
        [0.9, { stone: 0 }],
        [1, {}],
      ],
      events: [[0.45, 'place']],
    };
    case 'bow': return {
      ms: 1500, expr: { open: 0.08, squint: 0.2, smile: 0.1, gy: 1 },
      frames: [[0, {}], [0.35, { tsy: 0.9, hy: 46, hs: 1.04, hr: 0, lean: 0, y: 6 }], [0.6, { tsy: 0.9, hy: 46, hs: 1.04, y: 6 }], [1, {}]],
    };
    case 'victory': return {
      ms: 1700, expr: { ...EXPR.happy, mopen: 0.5 },
      frames: [[0, {}], [0.18, { y: 10, tsy: 0.98 }], [0.38, { y: -34, hr: -5, hy: -6, arml: tune.cheer ?? 0 }], [0.55, { y: 0, arml: tune.cheer ?? 0, hr: -3 }], [0.7, { y: -16, arml: tune.cheer ?? 0 }], [0.85, { y: 0 }], [1, {}]],
    };
    case 'defeat': return {
      ms: 1900, expr: { ...EXPR.sad },
      frames: [[0, {}], [0.4, { tsy: 0.95, hy: 22, hr: 7, hx: 4, y: 8, lean: -1.5 }], [0.8, { tsy: 0.95, hy: 22, hr: 7, hx: 4, y: 8, lean: -1.5 }], [1, {}]],
    };
    case 'nod': return { ms: 700, frames: [[0, {}], [0.25, { hy: 9, hs: 1.01 }], [0.5, { hy: 1 }], [0.72, { hy: 7 }], [1, {}]] };
    case 'shake': return {
      ms: 900, expr: { smile: -0.25 },
      frames: [[0, {}], [0.17, { hr: -6, hx: -5 }], [0.39, { hr: 6, hx: 5 }], [0.61, { hr: -5, hx: -4 }], [0.83, { hr: 4, hx: 3 }], [1, {}]],
    };
    case 'laugh': return {
      ms: 1300, expr: { ...EXPR.happy, mopen: 0.6, squint: 0.95, open: 0.6 }, talk: true,
      frames: [[0, {}], [0.12, { hr: -5, hy: -5, y: -3 }], [0.25, { hr: -4, hy: -1, y: 2 }], [0.38, { hr: -5, hy: -5, y: -3 }], [0.51, { hr: -4, hy: -1, y: 2 }], [0.64, { hr: -5, hy: -5, y: -3 }], [0.8, { hr: -3, hy: -1 }], [1, {}]],
    };
    case 'gasp': return {
      ms: 900, expr: { ...EXPR.surprised },
      frames: [[0, {}], [0.15, { y: -8, hy: -8, hr: -3, tsy: 1.02 }], [0.6, { y: -4, hy: -5, hr: -2 }], [1, {}]],
    };
    case 'enter': return {
      ms: 1100, start: { x: tune.enterFrom ?? 520, op: 0 },
      frames: [[0, { x: tune.enterFrom ?? 520, op: 0 }], [0.15, { op: 1 }], [0.2, { y: -10 }], [0.35, { y: 0 }], [0.5, { y: -10 }], [0.65, { y: 0 }], [0.8, { y: -6 }], [1, { x: 0, y: 0 }]],
    };
    case 'exit': return {
      ms: 900, hold: true,
      frames: [[0, {}], [0.2, { y: -8 }], [0.4, { y: 0 }], [0.6, { y: -8 }], [0.85, { op: 1 }], [1, { x: -(tune.enterFrom ?? 520), op: 0, y: 0 }]],
    };
    default: return null;
  }
}

// ---------------------------------------------------------------------------
// Shared animation loop.
// ---------------------------------------------------------------------------
const live = new Set();
let raf = 0;
function tick(now) {
  raf = 0;
  if (document.hidden) return;
  for (const c of live) c._frame(now);
  schedule();
}
function schedule() {
  if (raf || document.hidden) return;
  for (const c of live) {
    if (!c._paused) { raf = requestAnimationFrame(tick); return; }
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; for (const c of live) c._last = 0; } else schedule();
  });
}

let uid = 0;
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/** A living, animated master. */
export class Character {
  /**
   * @param {string} id
   * @param {{view?:'portrait'|'full', animations?:boolean}} [opts]
   */
  constructor(id, { view = 'portrait', animations = true } = {}) {
    const art = ART[id];
    if (!art) throw new Error(`unknown master ${id}`);
    this.id = id;
    this.view = view;
    this.animated = animations && !reduceMotion();
    const p = `gm${++uid}${id[0]}-`;
    this._p = p;
    const spec = art(p);
    this.spec = spec;
    const vb = spec.view[view] || spec.view.portrait;
    const svg = el('svg', {
      viewBox: vb.join(' '), width: '100%', height: '100%', preserveAspectRatio: 'xMidYMax meet',
      class: `gm-char gm-char--${id} gm-char--${view}`, role: 'img', 'aria-label': t(`characters.${id}.name`),
    });
    svg.innerHTML = spec.markup;
    /** @type {SVGSVGElement} */
    this.el = svg;
    this.parts = {};
    svg.querySelectorAll('[data-part]').forEach((n) => { (this.parts[n.dataset.part] ||= []).push(n); });
    this.sways = [...svg.querySelectorAll('[data-sway]')].map((n) => {
      const [amp, f, ph] = n.dataset.sway.split(',').map(Number);
      const [px, py] = (n.dataset.pivot || '0,0').split(',').map(Number);
      return { n, amp, f, ph: ph || 0, px, py };
    });
    this.pulses = [...svg.querySelectorAll('[data-pulse]')].map((n) => {
      const [a, b, f, ph] = n.dataset.pulse.split(',').map(Number);
      return { n, a, b, f, ph: ph || 0 };
    });
    this._buildFace();

    this.expr = { ...BASE };
    this.exprTarget = { ...BASE };
    this.exprName = 'neutral';
    this.gaze = [0, 0];
    this.gazeTarget = [0, 0];
    this.sacc = [0, 0];
    this.pose = { ...POSE0 };
    this.action = null;
    this.talkUntil = 0;
    this.blinkAt = 0;
    this.blinkT = -1;
    this._paused = false;
    this._last = 0;
    this._t0 = performance.now();
    this._cache = new Map();
    this._fidgetAt = 0;
    this._fidget = { hr: 0, x: 0 };
    this._fidgetT = { hr: 0, x: 0 };
    this.setExpression('neutral');
    this.expr = { ...this.exprTarget };
    this._apply(0, true);
    if (this.animated) { live.add(this); schedule(); }
  }

  _buildFace() {
    const f = this.spec.face;
    const p = this._p;
    const host = (name) => this.el.querySelector(`[data-face="${name}"]`);
    this.eyes = [];
    const eh = host('eyes');
    if (eh && f.eyes) {
      for (const side of [-1, 1]) {
        const e = { ...f.eyes, cx: f.eyes.x + side * f.eyes.dx, cy: f.eyes.y + (side > 0 ? (f.eyes.tiltY || 0) : 0) };
        const g = el('g', {}, eh);
        const cid = `${p}eclip${side > 0 ? 'R' : 'L'}`;
        const cp = el('clipPath', { id: cid }, g);
        const cpath = el('path', {}, cp);
        const white = el('path', { fill: `url(#${p}eyeWhite)` }, g);
        const inner = el('g', { 'clip-path': `url(#${cid})` }, g);
        const iris = el('g', {}, inner);
        const ir = e.iris.r;
        if (e.iris.slit) {
          el('circle', { r: ir, fill: `url(#${p}iris)` }, iris);
          el('ellipse', { rx: ir * 0.2, ry: ir * 0.85, fill: '#120a02' }, iris);
          el('circle', { r: ir, fill: 'none', stroke: e.iris.ring || '#5a3a08', 'stroke-width': ir * 0.12 }, iris);
        } else {
          el('circle', { r: ir, fill: `url(#${p}iris)` }, iris);
          // fine radial fibres
          let d = '';
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            d += `M${(Math.cos(a) * ir * 0.42).toFixed(1)} ${(Math.sin(a) * ir * 0.42).toFixed(1)}L${(Math.cos(a) * ir * 0.9).toFixed(1)} ${(Math.sin(a) * ir * 0.9).toFixed(1)}`;
          }
          el('path', { d, stroke: e.iris.fibre || '#000', 'stroke-width': ir * 0.05, opacity: 0.22 }, iris);
          el('circle', { r: ir * (e.iris.pupil || 0.45), fill: '#0b0705' }, iris);
          el('circle', { r: ir * 0.96, fill: 'none', stroke: e.iris.ring || '#1a0f08', 'stroke-width': ir * 0.12, opacity: 0.85 }, iris);
        }
        el('ellipse', { cx: -ir * 0.34, cy: -ir * 0.38, rx: ir * 0.3, ry: ir * 0.22, fill: '#fff', opacity: 0.92 }, iris);
        el('circle', { cx: ir * 0.36, cy: ir * 0.32, r: ir * 0.12, fill: '#fff', opacity: 0.7 }, iris);
        const shade = el('path', { fill: 'none', stroke: e.shadowCol || '#5a3020', 'stroke-width': e.h * 0.55, opacity: 0.28 }, inner);
        const lid = el('path', { fill: e.lidCol || '#1d1410' }, g);
        const crease = el('path', { fill: e.creaseCol || e.lidCol || '#3b2418', opacity: 0.65 }, g);
        const lower = el('path', { fill: e.lidCol || '#1d1410', opacity: 0.45 }, g);
        this.eyes.push({ e, side, cpath, white, iris, shade, lid, crease, lower });
      }
    }
    this.brows = [];
    const bh = host('brows');
    if (bh && f.brows) {
      for (const side of [-1, 1]) {
        const b = { ...f.brows, cx: f.brows.x + side * f.brows.dx, cy: f.brows.y };
        const path = el('path', { fill: f.brows.color || '#1d1410' }, bh);
        if (f.brows.stroke) { path.setAttribute('stroke', f.brows.stroke); path.setAttribute('stroke-width', f.brows.strokeW || 1); }
        let hl = null;
        if (f.brows.hi) hl = el('path', { fill: f.brows.hi, opacity: 0.55 }, bh);
        this.brows.push({ b, side, path, hl });
      }
    }
    const mh = host('mouth');
    this.mouth = null;
    if (mh && f.mouth) {
      const m = f.mouth;
      const cid = `${p}mclip`;
      const cp = el('clipPath', { id: cid }, mh);
      const cpath = el('path', {}, cp);
      const inner = el('path', { fill: m.innerCol || '#4a1416' }, mh);
      const ig = el('g', { 'clip-path': `url(#${cid})` }, mh);
      const tongue = el('path', { fill: m.tongueCol || '#c4585a' }, ig);
      const teeth = el('path', { fill: m.teethCol || '#fbf5ea' }, ig);
      const upperLip = el('path', { fill: m.lip || 'none' }, mh);
      const lowerLip = el('path', { fill: m.lip2 || m.lip || 'none' }, mh);
      const shine = m.lipH ? el('ellipse', { fill: '#fff', opacity: 0.35 }, mh) : null;
      const line = el('path', { fill: m.lineCol || '#3a1a14' }, mh);
      const shade = el('path', { fill: 'none', stroke: m.shadeCol || '#7a3a2a', 'stroke-width': 2, opacity: 0.35, 'stroke-linecap': 'round' }, mh);
      let fangs = null;
      if (m.fangs) fangs = el('path', { fill: '#fffbe8', stroke: '#3b2a10', 'stroke-width': 0.8 }, mh);
      this.mouth = { m, cpath, inner, tongue, teeth, upperLip, lowerLip, shine, line, shade, fangs };
    }
  }

  _set(node, attr, val) {
    let c = this._cache.get(node);
    if (!c) { c = {}; this._cache.set(node, c); }
    if (c[attr] === val) return;
    c[attr] = val;
    node.setAttribute(attr, val);
  }

  /** Smoothly changes the facial expression. */
  setExpression(name) {
    if (!EXPR[name]) name = 'neutral';
    this.exprName = name;
    this.exprTarget = { ...BASE, ...(this.spec.expr?.[name] || {}), ...EXPR[name] };
    if (!this.animated) { this.expr = { ...this.exprTarget }; this._apply(performance.now(), true); }
  }

  /** Lip-flap for ms milliseconds. */
  talk(ms = 1500) { this.talkUntil = performance.now() + ms; }

  /** Gaze direction: x,y in -1..1 (0,0 = viewer, y=1 = down at the board). */
  lookAt(x = 0, y = 0) {
    this.gazeTarget = [clamp(x, -1, 1), clamp(y, -1, 1)];
    if (!this.animated) { this.gaze = [...this.gazeTarget]; this._apply(performance.now(), true); }
  }

  /** Changes the colour of the stone held in the hand ('black' | 'white'). */
  setStone(color) {
    const g = this.el.querySelector(`#${this._p}stone`);
    if (!g) return;
    const stops = color === 'white'
      ? [['0', '#ffffff'], ['0.6', '#ece8df'], ['1', '#bdb6a8']]
      : [['0', '#6a6d72'], ['0.35', '#2a2c30'], ['1', '#050506']];
    g.querySelectorAll('stop').forEach((s, i) => { if (stops[i]) { s.setAttribute('offset', stops[i][0]); s.setAttribute('stop-color', stops[i][1]); } });
  }

  /**
   * Plays a scripted action.
   * @param {'place'|'bow'|'victory'|'defeat'|'nod'|'shake'|'laugh'|'gasp'|'enter'|'exit'} name
   * @param {{onPlace?:Function}} [o]
   * @returns {Promise<void>}
   */
  act(name, o = {}) {
    const def = actionDef(name, this.spec.tune || {});
    if (!def) return Promise.resolve();
    if (this.action) { this.action.resolve(); this.action = null; }
    if (!this.animated || this._paused) {
      if (name === 'exit') { this.pose.op = 0; this._apply(performance.now(), true); }
      if (name === 'enter') { this.pose.op = 1; this.pose.x = 0; this._apply(performance.now(), true); }
      if (name === 'place' && o.onPlace) o.onPlace();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.action = { name, def, t0: performance.now(), resolve, fired: new Set(), o };
      if (def.talk) this.talk(def.ms * 0.8);
      schedule();
    });
  }

  /** Stops (true) or resumes (false) all animation of this character. */
  setPaused(b) {
    this._paused = !!b;
    this._last = 0;
    if (!b) schedule();
  }

  destroy() {
    live.delete(this);
    if (this.action) { this.action.resolve(); this.action = null; }
    this.el.remove();
    this._cache.clear();
  }

  _frame(now) {
    if (this._paused) return;
    // Idle life is gentle: render it at ~30 fps to halve SVG rasterisation;
    // actions, talking and blinks run at the full frame rate.
    const busy = this.action || now < this.talkUntil || this.blinkT >= 0 || this.blinkAt - now < 40;
    if (!busy && this._last && now - this._last < 30) return;
    const dt = this._last ? Math.min(0.1, (now - this._last) / 1000) : 0.016;
    this._last = now;
    this._apply(now, false, dt);
  }

  _apply(now, instant, dt = 0.016) {
    const time = (now - this._t0) / 1000;
    const anim = this.animated && !instant;
    // ---- action ----
    let off = {};
    let exprOv = null;
    if (this.action) {
      const a = this.action;
      const pr = clamp((now - a.t0) / a.def.ms, 0, 1);
      off = sampleFrames(a.def.frames, pr);
      exprOv = a.def.expr;
      for (const [et, name] of a.def.events || []) {
        if (pr >= et && !a.fired.has(name)) { a.fired.add(name); if (name === 'place' && a.o.onPlace) try { a.o.onPlace(); } catch (e) { console.error(e); } }
      }
      if (pr >= 1) {
        if (a.def.hold) this.pose = { ...POSE0, ...off };
        else if (a.name === 'enter') this.pose = { ...POSE0 };
        this.action = null;
        a.resolve();
        off = a.def.hold ? {} : {};
      }
    }
    const P = { ...this.pose, ...off };
    // ---- expression blend ----
    const tgt = exprOv ? { ...this.exprTarget, ...exprOv } : this.exprTarget;
    const k = anim ? 1 - Math.exp(-dt * 9) : 1;
    for (const key in BASE) this.expr[key] = lerp(this.expr[key], tgt[key] ?? BASE[key], k);
    const E = this.expr;
    // ---- gaze with micro-saccades ----
    if (anim && now > (this._saccAt || 0)) {
      this._saccAt = now + 900 + Math.random() * 2600;
      this.sacc = [(Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.18];
    }
    const gt = [clamp(this.gazeTarget[0] + E.gx + this.sacc[0], -1, 1), clamp(this.gazeTarget[1] + E.gy + this.sacc[1], -1, 1)];
    const kg = anim ? 1 - Math.exp(-dt * 14) : 1;
    this.gaze[0] = lerp(this.gaze[0], gt[0], kg);
    this.gaze[1] = lerp(this.gaze[1], gt[1], kg);
    // ---- blink ----
    let blink = 0;
    if (anim) {
      if (!this.blinkAt) this.blinkAt = now + 1500 + Math.random() * 3000;
      if (this.blinkT < 0 && now >= this.blinkAt) { this.blinkT = now; }
      if (this.blinkT >= 0) {
        const bt = (now - this.blinkT) / 170;
        blink = bt < 0.45 ? bt / 0.45 : bt < 1 ? 1 - (bt - 0.45) / 0.55 : 0;
        if (bt >= 1) {
          this.blinkT = -1;
          this.blinkAt = now + (Math.random() < 0.18 ? 180 : 1800 + Math.random() * 4200);
        }
      }
    }
    // ---- idle life ----
    const tune = this.spec.tune || {};
    const breath = anim ? Math.sin(time * 2 * Math.PI / (tune.breath || 4.2)) : 0;
    const sway = anim ? Math.sin(time * 0.53 + 1.3) * 1.1 + Math.sin(time * 0.91) * 0.6 : 0;
    if (anim && tune.fidget) {
      if (now > this._fidgetAt) {
        this._fidgetAt = now + 1200 + Math.random() * 2500;
        this._fidgetT = { hr: (Math.random() - 0.5) * 9, x: (Math.random() - 0.5) * 10 };
      }
      const kf = 1 - Math.exp(-dt * 4);
      this._fidget.hr = lerp(this._fidget.hr, this._fidgetT.hr, kf);
      this._fidget.x = lerp(this._fidget.x, this._fidgetT.x, kf);
    }
    const fid = tune.fidget ? this._fidget : { hr: 0, x: 0 };
    const pv = this.spec.pivots;
    const T = (node, s) => node && this._set(node, 'transform', s);
    const tr = (px, py, a, sx = 1, sy = sx, tx = 0, ty = 0) => `translate(${(tx + px).toFixed(2)} ${(ty + py).toFixed(2)}) rotate(${a.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-px} ${-py})`;
    const first = (n) => this.parts[n]?.[0];
    // body
    const b = first('body');
    if (b) {
      T(b, tr(pv.root[0], pv.root[1], P.rot + sway * 0.25, P.s, P.s, P.x + fid.x, P.y));
      this._set(b, 'opacity', P.op.toFixed(3));
    }
    T(first('torso'), tr(pv.waist[0], pv.waist[1], P.lean + sway * 0.35, 1, P.tsy * (1 + breath * 0.006), 0, P.ty));
    const gx = this.gaze[0];
    const gy = this.gaze[1];
    T(first('head'), tr(pv.neck[0], pv.neck[1], P.hr + gx * 3 + sway * 0.8 + fid.hr, P.hs, P.hs, P.hx + gx * 2, P.hy + gy * 3 - breath * 1.2));
    T(first('features'), `translate(${(gx * (tune.parallax ?? 3)).toFixed(2)} ${(gy * 2).toFixed(2)})`);
    T(first('hairfront'), `translate(${(gx * 1.2).toFixed(2)} 0)`);
    T(first('armR'), tr(pv.shoulder[0], pv.shoulder[1], P.sh + breath * 0.4));
    T(first('foreR'), tr(pv.elbow[0], pv.elbow[1], P.el));
    T(first('handR'), tr(pv.wrist[0], pv.wrist[1], P.wr, P.hand, P.hand, P.hdx, P.hdy));
    if (pv.shoulderL) T(first('armL'), tr(pv.shoulderL[0], pv.shoulderL[1], P.arml - breath * 0.4));
    (this.parts.stone || []).forEach((n) => this._set(n, 'opacity', P.stone.toFixed(2)));
    (this.parts.blush || []).forEach((n) => this._set(n, 'opacity', clamp((tune.blush ?? 0.25) + E.blush * 0.6, 0, 1).toFixed(2)));
    (this.parts.sweat || []).forEach((n) => this._set(n, 'opacity', clamp(E.sweat, 0, 1).toFixed(2)));
    (this.parts.tear || []).forEach((n) => this._set(n, 'opacity', clamp(E.tear * 0.9, 0, 1).toFixed(2)));
    if (anim) {
      for (const s of this.sways) {
        const a = Math.sin(time * s.f * Math.PI * 2 + s.ph) * s.amp + (s.n.dataset.react ? -P.y * 0.05 : 0);
        this._set(s.n, 'transform', `rotate(${a.toFixed(2)} ${s.px} ${s.py})`);
      }
      for (const s of this.pulses) {
        const v = s.a + (s.b - s.a) * (0.5 + 0.5 * Math.sin(time * s.f * Math.PI * 2 + s.ph));
        this._set(s.n, 'opacity', v.toFixed(3));
      }
    }
    // ---- face ----
    let mouthOpen = E.mopen;
    if (anim && now < this.talkUntil) {
      const tt = time * 11;
      mouthOpen = Math.max(mouthOpen, 0.12 + 0.3 * Math.abs(Math.sin(tt) * Math.sin(tt * 0.37 + 1)));
    }
    const eo = Math.max(0, E.open * (1 - blink));
    for (const ey of this.eyes) {
      const g = eyeGeom(ey.e, ey.side, { open: eo, squint: E.squint + blink * 0.15 });
      this._set(ey.cpath, 'd', g.open);
      this._set(ey.white, 'd', g.open);
      this._set(ey.lid, 'd', g.lid);
      this._set(ey.crease, 'd', g.crease || 'M0 0');
      this._set(ey.lower, 'd', g.lower);
      this._set(ey.shade, 'd', g.shadow);
      const e = ey.e;
      const ix = e.cx + gx * e.w * 0.2;
      const iy = e.cy - e.h * 0.18 + gy * e.h * 0.32 + E.squint * e.h * 0.1;
      this._set(ey.iris, 'transform', `translate(${ix.toFixed(2)} ${iy.toFixed(2)})`);
    }
    for (const br of this.brows) {
      const st = { lift: E.lift + E.basym * (br.side > 0 ? 1 : -0.35), tilt: E.tilt, arch: E.basym * (br.side > 0 ? 0.6 : 0) };
      const d = browGeom(br.b, br.side, st);
      this._set(br.path, 'd', d);
      if (br.hl) this._set(br.hl, 'transform', 'translate(0 -1.5) scale(1)'), this._set(br.hl, 'd', d);
    }
    if (this.mouth) {
      const M = this.mouth;
      const g = mouthGeom(M.m, { smile: E.smile, open: mouthOpen, wide: E.wide, asym: E.asym });
      const showInner = g.open > 0.03;
      this._set(M.cpath, 'd', g.inner);
      this._set(M.inner, 'd', showInner ? g.inner : 'M0 0');
      this._set(M.teeth, 'd', g.teeth || 'M0 0');
      this._set(M.tongue, 'd', g.tongue || 'M0 0');
      this._set(M.upperLip, 'd', g.upperLip || 'M0 0');
      this._set(M.lowerLip, 'd', g.lowerLip || 'M0 0');
      this._set(M.line, 'd', g.lip);
      this._set(M.shade, 'd', g.lowerShade);
      if (M.shine) {
        this._set(M.shine, 'cx', (M.m.cx + M.m.w * 0.08).toFixed(1));
        this._set(M.shine, 'cy', (Math.max(M.m.cy, M.m.cy + g.open * M.m.w * 0.5) + (M.m.lipH || 3) * 0.75).toFixed(1));
        this._set(M.shine, 'rx', (M.m.w * 0.12).toFixed(1));
        this._set(M.shine, 'ry', ((M.m.lipH || 3) * 0.3).toFixed(1));
      }
      if (M.fangs) {
        const [l, r] = [g.cl, g.cr];
        const fl = M.m.fangs;
        const fx1 = l[0] + M.m.w * 0.16;
        const fx2 = r[0] - M.m.w * 0.16;
        const y1 = lerp(l[1], M.m.cy, 0.6) + 0.5;
        const y2 = lerp(r[1], M.m.cy, 0.6) + 0.5;
        this._set(M.fangs, 'd', `M${(fx1 - 3.5).toFixed(1)} ${y1.toFixed(1)}L${fx1.toFixed(1)} ${(y1 + fl).toFixed(1)}L${(fx1 + 3.5).toFixed(1)} ${y1.toFixed(1)}ZM${(fx2 - 3.5).toFixed(1)} ${y2.toFixed(1)}L${fx2.toFixed(1)} ${(y2 + fl).toFixed(1)}L${(fx2 + 3.5).toFixed(1)} ${y2.toFixed(1)}Z`);
      }
    }
  }
}

/**
 * Creates an animated master.
 * @param {string} id one of MASTERS[].id
 * @param {{view?:'portrait'|'full', animations?:boolean}} [opts]
 * @returns {Character}
 */
export function createCharacter(id, opts = {}) { return new Character(id, opts); }

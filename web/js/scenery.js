// Grandmaster Go – animated scenario backgrounds.
//
// A Scenery fills its container with a layered, parallax painting: several
// static SVG layers (authored procedurally per scene, crisp at any size) plus
// canvases for particles and creatures, drawn in a shared 1920×1080 design
// space. One requestAnimationFrame loop drives every live scene; it stops
// when paused, hidden, animations are off, or after destroy().
//
// Usage:
//   import { Scenery, SCENARIOS } from './scenery.js';
//   const sc = new Scenery(document.getElementById('bg'));
//   await sc.set('garden');
//   sc.setFocus(true);    // during play: dimmer, calmer
//   sc.pulse('capture');  // reactive effects

import { W, H } from './scenery-lib.js';

/**
 * Scenario catalogue (order matters – used by menus and per-level defaults).
 * Names/descriptions: t(`scenery.${id}.name`), t(`scenery.${id}.desc`).
 * @type {{id:string, glyph:string, glyphFont:string, accent:string, palette:string[], time:string}[]}
 */
export const SCENARIOS = [
  { id: 'garden', glyph: '庭', glyphFont: 'Brush JP', accent: '#f2a7bd', palette: ['#fbe9ec', '#f2a7bd', '#c8372d', '#5d7f5a', '#8fb3c9'], time: 'day' },
  { id: 'korean', glyph: '바둑', glyphFont: 'Brush KR', accent: '#e9833a', palette: ['#f4e3c4', '#e9833a', '#2f7d6d', '#c8372d', '#3f5f8f'], time: 'afternoon' },
  { id: 'castle', glyph: '城', glyphFont: 'Brush JP', accent: '#f08a3c', palette: ['#2a1a3e', '#7a3b6e', '#f08a3c', '#ffd27a', '#e9e1d4'], time: 'dusk' },
  { id: 'chinese', glyph: '围棋', glyphFont: 'Brush CN', accent: '#e0b13c', palette: ['#0f1530', '#b0222a', '#e0b13c', '#2f6a5a', '#f6d9a0'], time: 'evening' },
  { id: 'japanese', glyph: '神社', glyphFont: 'Brush JP', accent: '#e2553a', palette: ['#0a1022', '#1d2a4a', '#e2553a', '#f6c66b', '#eef2fa'], time: 'night' },
  { id: 'dragon', glyph: '龍', glyphFont: 'Brush JP', accent: '#4fd1c5', palette: ['#060a12', '#1b2b3c', '#4fd1c5', '#e8c478', '#b23a2e'], time: 'storm' },
];

const LOADERS = {
  garden: () => import('./scenery-garden.js'),
  korean: () => import('./scenery-korean.js'),
  castle: () => import('./scenery-castle.js'),
  chinese: () => import('./scenery-chinese.js'),
  japanese: () => import('./scenery-japanese.js'),
  dragon: () => import('./scenery-dragon.js'),
};

const SVGNS = 'http://www.w3.org/2000/svg';
const FADE_MS = 1200;
let uidCounter = 0;

/** One live scene: DOM layers + scene logic. */
class SceneInstance {
  constructor(id, spec, host) {
    this.id = id;
    this.spec = spec;
    this.host = host;
    this.t = spec.startTime ?? 0;
    this.el = document.createElement('div');
    this.el.className = `scn-scene scn-${id}`;
    if (spec.bg) this.el.style.background = spec.bg;
    this.layers = [];
    this.ctx = {};
    this.canvases = [];
    for (const L of spec.layers) {
      const div = document.createElement('div');
      div.className = 'scn-layer';
      const rec = { depth: L.depth ?? 0.5, el: div, svg: null, canvas: null, sprites: [] };
      if (L.svg != null) {
        const svg = document.createElementNS(SVGNS, 'svg');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = L.svg;
        div.appendChild(svg);
        rec.svg = svg;
      }
      if (L.canvas) {
        const c = document.createElement('canvas');
        div.appendChild(c);
        rec.canvas = c;
        rec.rect = L.rect || null; // optional sub-rectangle [x, y, w, h] in design units
        rec.maxPix = L.maxPix || 3.2e6; // pixel budget: keeps 4K uploads cheap
        rec.off = [0, 0];
        rec.dpr = 1;
        this.ctx[L.canvas] = c.getContext('2d');
        this.canvases.push(rec);
      }
      for (const sp of L.sprites || []) {
        const s = document.createElementNS(SVGNS, 'svg');
        s.setAttribute('viewBox', `0 0 ${sp.w} ${sp.h}`);
        s.setAttribute('class', 'scn-sprite' + (sp.cls ? ' ' + sp.cls : ''));
        s.setAttribute('aria-hidden', 'true');
        s.setAttribute('overflow', 'visible');
        s.innerHTML = sp.markup;
        if (sp.origin) s.style.transformOrigin = sp.origin;
        if (sp.delay != null) s.style.setProperty('--scn-delay', `${sp.delay}s`);
        if (sp.dur != null) s.style.setProperty('--scn-dur', `${sp.dur}s`);
        div.appendChild(s);
        rec.sprites.push({ el: s, sp });
      }
      this.el.appendChild(div);
      this.layers.push(rec);
    }
    this.view = null;
  }

  /** Computes the design→pixel mapping for a container size. */
  layout(wpx, hpx, margin, dprCap) {
    const [fx, fy] = this.spec.focus || [W / 2, H / 2];
    const bw = wpx + margin * 2, bh = hpx + margin * 2;
    const s = Math.max(bw / W, bh / H);
    const vw = bw / s, vh = bh / s;
    const vx = Math.max(0, Math.min(W - vw, fx - vw / 2));
    const vy = Math.max(0, Math.min(H - vh, fy - vh / 2));
    let dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const maxPix = 9.5e6;
    if (bw * bh * dpr * dpr > maxPix) dpr = Math.sqrt(maxPix / (bw * bh));
    const v = { wpx, hpx, margin, bw, bh, s, vx, vy, vw, vh, dpr, portrait: hpx > wpx };
    this.view = v;
    const vb = `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`;
    for (const L of this.layers) {
      const st = L.el.style;
      st.left = `${-margin}px`;
      st.top = `${-margin}px`;
      st.width = `${bw}px`;
      st.height = `${bh}px`;
      if (L.svg) L.svg.setAttribute('viewBox', vb);
      if (L.canvas) {
        let px = 0, py = 0, pw = bw, ph = bh;
        if (L.rect) {
          const [rx, ry, rw, rh] = L.rect;
          px = Math.max(0, Math.floor((rx - vx) * s));
          py = Math.max(0, Math.floor((ry - vy) * s));
          pw = Math.max(1, Math.min(bw, Math.ceil((rx + rw - vx) * s)) - px);
          ph = Math.max(1, Math.min(bh, Math.ceil((ry + rh - vy) * s)) - py);
          const cs = L.canvas.style;
          cs.left = `${px}px`; cs.top = `${py}px`; cs.width = `${pw}px`; cs.height = `${ph}px`;
        }
        let d = dpr;
        if (pw * ph * d * d > L.maxPix) d = Math.sqrt(L.maxPix / (pw * ph));
        L.off = [px, py];
        L.dpr = d;
        L.canvas.width = Math.round(pw * d);
        L.canvas.height = Math.round(ph * d);
      }
      for (const { el, sp } of L.sprites) {
        el.style.left = `${(sp.x - vx) * s}px`;
        el.style.top = `${(sp.y - vy) * s}px`;
        el.style.width = `${sp.w * s}px`;
        el.style.height = `${sp.h * s}px`;
      }
    }
    if (this.spec.resize) this.spec.resize(v, this);
  }

  /** Clears canvases, sets design-space transform and lets the scene draw. */
  draw(dt) {
    const v = this.view;
    if (!v || !this.spec.frame) return;
    for (const L of this.canvases) {
      const c = L.canvas.getContext('2d');
      const k = v.s * L.dpr;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, L.canvas.width, L.canvas.height);
      c.setTransform(k, 0, 0, k, -(v.vx * v.s + L.off[0]) * L.dpr, -(v.vy * v.s + L.off[1]) * L.dpr);
    }
    this.spec.frame(this.ctx, this.t, dt, this);
  }

  parallax(px, py) {
    for (const L of this.layers) {
      if (!L.depth) continue;
      const x = px * L.depth, y = py * L.depth;
      L.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }
  }

  destroy() {
    if (this.spec.destroy) this.spec.destroy(this);
    this.el.remove();
    for (const L of this.canvases) { L.canvas.width = L.canvas.height = 0; }
  }
}

/**
 * Full-screen animated scenario background.
 */
export class Scenery {
  /**
   * @param {HTMLElement} container positioned element (usually full screen); layers are created inside.
   * @param {{animations?: boolean, parallax?: boolean, dprCap?: number}} [opts]
   */
  constructor(container, { animations = true, parallax = true, dprCap = 2 } = {}) {
    this.container = container;
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.animations = animations && !this.reduced;
    this.parallaxOn = parallax && !this.reduced;
    this.dprCap = dprCap;
    this.paused = false;
    this.focus = false;
    this.live = []; // SceneInstance[] (last = current)
    this._current = null;
    this._token = 0;
    this._raf = 0;
    this._last = 0;
    this._ptr = { x: 0, y: 0 };
    this._par = { x: 0, y: 0 };
    this._drift = 0;
    this._destroyed = false;

    const root = document.createElement('div');
    root.className = 'scn-root';
    root.setAttribute('aria-hidden', 'true');
    this.root = root;
    this.stage = document.createElement('div');
    this.stage.className = 'scn-stage';
    root.appendChild(this.stage);
    this.shade = document.createElement('div');
    this.shade.className = 'scn-shade';
    root.appendChild(this.shade);
    this.flash = document.createElement('div');
    this.flash.className = 'scn-flash';
    root.appendChild(this.flash);
    this.grain = document.createElement('div');
    this.grain.className = 'scn-grain';
    this.grain.style.backgroundImage = `url(${grainURL()})`;
    root.appendChild(this.grain);
    container.appendChild(root);
    this._applyClasses();

    this._onPointer = (e) => {
      const r = this.root.getBoundingClientRect();
      this._ptr.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      this._ptr.y = ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1;
      this._kick();
    };
    this._onVis = () => this._kick();
    this._onOrient = (e) => {
      if (e.gamma == null) return;
      this._ptr.x = Math.max(-1, Math.min(1, e.gamma / 30));
      this._ptr.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
    };
    window.addEventListener('pointermove', this._onPointer, { passive: true });
    window.addEventListener('deviceorientation', this._onOrient, { passive: true });
    document.addEventListener('visibilitychange', this._onVis);
    this._ro = new ResizeObserver(() => this._layout());
    this._ro.observe(container);
    this._tick = this._tick.bind(this);
  }

  /** Current scenario id (or null before the first set()). */
  get current() { return this._current; }

  /**
   * Switches to a scenario, crossfading (~1.2 s) unless transition is false.
   * @param {string} id one of SCENARIOS[].id
   * @param {{transition?: boolean}} [opts]
   * @returns {Promise<void>} resolves when the new scene is fully visible
   */
  async set(id, { transition = true } = {}) {
    if (!LOADERS[id]) id = SCENARIOS[0].id;
    if (this._current === id && this.live.length) return;
    this._current = id;
    const token = ++this._token;
    const mod = await LOADERS[id]();
    if (token !== this._token || this._destroyed) return;
    const spec = mod.build({ uid: `s${++uidCounter}`, still: !this.animations });
    const inst = new SceneInstance(id, spec, this);
    if (spec.setup) await spec.setup(inst);
    if (token !== this._token || this._destroyed) { inst.destroy(); return; }
    this.stage.appendChild(inst.el);
    this._layoutOne(inst);
    inst.parallax(this._par.x, this._par.y);
    inst.draw(0);
    const old = this.live.slice();
    this.live.push(inst);
    this._kick();
    const fade = transition && this.animations && old.length;
    if (fade) {
      const a = inst.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-in-out' });
      await a.finished.catch(() => {});
    }
    for (const o of old) {
      const i = this.live.indexOf(o);
      if (i >= 0) this.live.splice(i, 1);
      o.destroy();
    }
  }

  /** Enables/disables animation (off → a still painting is shown). */
  setAnimations(on) {
    this.animations = !!on && !this.reduced;
    this._applyClasses();
    for (const s of this.live) if (s.spec.setStill) s.spec.setStill(!this.animations, s);
    if (!this.animations) this._stillRender();
    this._kick();
  }

  /** Pauses / resumes every loop (CSS animations included). */
  setPaused(p) {
    this.paused = !!p;
    this._applyClasses();
    this._kick();
  }

  /** During play: dim, desaturate and calm the scene so the board reads well. */
  setFocus(f) {
    this.focus = !!f;
    this._applyClasses();
  }

  /** Enables/disables pointer parallax. */
  setParallax(on) {
    this.parallaxOn = !!on && !this.reduced;
    this._kick();
  }

  /**
   * One-shot reactive effect.
   * @param {'capture'|'atari'|'win'|'lose'|'thunder'} kind
   * @param {{x?:number, y?:number, count?:number}} [opts] optional screen position (px, relative to container) of the event
   */
  pulse(kind, opts = {}) {
    if (!this.animations || this.paused) return;
    const inst = this.live[this.live.length - 1];
    if (!inst) return;
    // map optional screen point into design coordinates
    let at = null;
    if (inst.view && opts.x != null && opts.y != null) {
      const v = inst.view;
      at = [(opts.x + v.margin) / v.s + v.vx, (opts.y + v.margin) / v.s + v.vy];
    }
    if (inst.spec.pulse) inst.spec.pulse(kind, inst, { ...opts, at });
    const fl = this.flash;
    const anim = (frames, ms) => fl.animate(frames, { duration: ms, easing: 'ease-out' });
    switch (kind) {
      case 'win':
        fl.className = 'scn-flash scn-flash-gold';
        anim([{ opacity: 0 }, { opacity: 0.55, offset: 0.12 }, { opacity: 0 }], 2600);
        break;
      case 'lose':
        fl.className = 'scn-flash scn-flash-dark';
        anim([{ opacity: 0 }, { opacity: 0.6, offset: 0.25 }, { opacity: 0 }], 3200);
        break;
      case 'atari':
        fl.className = 'scn-flash scn-flash-red';
        anim([{ opacity: 0 }, { opacity: 0.5, offset: 0.2 }, { opacity: 0 }], 900);
        break;
      case 'thunder':
        if (!inst.spec.ownThunderFlash) {
          fl.className = 'scn-flash scn-flash-white';
          anim([{ opacity: 0 }, { opacity: 0.5, offset: 0.05 }, { opacity: 0.05, offset: 0.15 }, { opacity: 0.35, offset: 0.22 }, { opacity: 0 }], 900);
        }
        break;
      default:
    }
    this._kick();
  }

  /** Removes all DOM, listeners and loops. */
  destroy() {
    this._destroyed = true;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    window.removeEventListener('pointermove', this._onPointer);
    window.removeEventListener('deviceorientation', this._onOrient);
    document.removeEventListener('visibilitychange', this._onVis);
    this._ro.disconnect();
    for (const s of this.live) s.destroy();
    this.live = [];
    this.root.remove();
  }

  // ---- internals -------------------------------------------------------

  _applyClasses() {
    const c = this.root.classList;
    c.toggle('scn-still', !this.animations);
    c.toggle('scn-paused', this.paused);
    c.toggle('scn-focus', this.focus);
  }

  _margin() {
    const r = this.container.getBoundingClientRect();
    return Math.round(Math.max(r.width, r.height) * 0.018) + 2;
  }

  _layoutOne(inst) {
    const r = this.container.getBoundingClientRect();
    inst.layout(Math.max(1, r.width), Math.max(1, r.height), this._margin(), this.dprCap);
  }

  _layout() {
    if (this._destroyed) return;
    for (const s of this.live) this._layoutOne(s);
    this._stillRender();
  }

  _stillRender() {
    if (this._running()) return;
    for (const s of this.live) s.draw(0);
  }

  _running() {
    return this.animations && !this.paused && !document.hidden && this.live.length > 0 && !this._destroyed;
  }

  _kick() {
    if (this._running()) {
      if (!this._raf) { this._last = performance.now(); this._raf = requestAnimationFrame(this._tick); }
    } else if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _tick(now) {
    this._raf = 0;
    if (!this._running()) return;
    const dt = Math.min(0.05, Math.max(0, (now - this._last) / 1000));
    this._last = now;
    // parallax: pointer + a very slow drift, smoothed
    this._drift += dt;
    const m = this._margin() * 0.9;
    let tx = 0, ty = 0;
    if (this.parallaxOn) {
      tx = -this._ptr.x * m * 0.85 + Math.sin(this._drift * 0.07) * m * 0.15;
      ty = -this._ptr.y * m * 0.6 + Math.cos(this._drift * 0.05) * m * 0.1;
    }
    const k = 1 - Math.exp(-dt * 2.2);
    this._par.x += (tx - this._par.x) * k;
    this._par.y += (ty - this._par.y) * k;
    for (const s of this.live) {
      s.t += dt;
      s.parallax(this._par.x, this._par.y);
      s.draw(dt);
    }
    this._raf = requestAnimationFrame(this._tick);
  }
}

let _grain = null;
/** Small tileable paper-grain texture (generated once, data URL). */
function grainURL() {
  if (_grain) return _grain;
  const size = 192;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < size * size; i++) {
    const v = r();
    const light = v > 0.5;
    img.data[i * 4] = light ? 255 : 20;
    img.data[i * 4 + 1] = light ? 246 : 14;
    img.data[i * 4 + 2] = light ? 228 : 8;
    img.data[i * 4 + 3] = Math.floor(Math.pow(Math.abs(v - 0.5) * 2, 3) * 34);
  }
  x.putImageData(img, 0, 0);
  _grain = c.toDataURL('image/png');
  return _grain;
}

// Grandmaster Go – 2D board renderer (canvas 2D).
//
// A top-down view of a real goban: procedural wood with lacquer sheen and
// a visible front edge, ink-edged grid, per-pixel shaded stone sprites with
// soft contact shadows, and animated stone placement / capture.
//
// Public API is identical to Board3D (see board3d.js) so the app can swap
// renderers at runtime.

import {
  boardLayout, boardSurface, drawGrid, defaultLineColor, boardBaseColor, boardIsDark,
  stoneSprite, shadowSprite, sideGrain, hash2, makeCanvas, GOBAN,
} from './boardart.js';

export const DEFAULT_THEME = Object.freeze({ board: 'kaya', stones: 'classic' });

const PLACE_MS = 190;
const CAPTURE_MS = 420;

/** Normalises a view object; fills missing fields. @internal */
export function normalizeView(view, n) {
  const v = view || {};
  return {
    board: v.board && v.board.length === n * n ? v.board : new Uint8Array(n * n),
    last: v.last || null,
    cursor: v.cursor || null,
    ghost: v.ghost || null,
    marks: Array.isArray(v.marks) ? v.marks : [],
    territory: v.territory && v.territory.length === n * n ? v.territory : null,
    dead: v.dead && v.dead.length === n * n ? v.dead : null,
    numbers: v.numbers && v.numbers.length === n * n ? v.numbers : null,
    heat: v.heat && v.heat.length === n * n ? v.heat : null,
    prisoners: v.prisoners || { black: 0, white: 0 },
    toPlay: v.toPlay || 1,
  };
}

/** Pointer tracking shared by both renderers. @internal */
export function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export class Board2D {
  /**
   * @param {HTMLElement} container positioned element; the renderer fills it
   * @param {{size?:number, theme?:object, coords?:boolean, animations?:boolean,
   *          moveNumbers?:boolean, hover?:boolean,
   *          onPoint?:(x:number,y:number,kind:'hover'|'click'|'leave')=>void}} [opts]
   */
  constructor(container, opts = {}) {
    this.container = container;
    this.n = clampSize(opts.size || 19);
    this.theme = { ...DEFAULT_THEME, ...(opts.theme || {}) };
    this.opts = {
      coords: opts.coords !== false,
      animations: opts.animations !== false,
      moveNumbers: !!opts.moveNumbers,
      hover: opts.hover !== false,
    };
    this.onPoint = opts.onPoint || (() => {});
    this.view = normalizeView(null, this.n);
    this.anims = [];
    this.paused = false;
    this.destroyed = false;
    this.raf = 0;
    this.staticDirty = true;
    this.hoverPt = null;
    this.down = null;

    const c = document.createElement('canvas');
    c.className = 'gmgo-board-canvas gmgo-board-2d';
    container.appendChild(c);
    this.canvas = c;
    this.ctx = c.getContext('2d');
    this.static = makeCanvas(1, 1);

    this._onDown = (e) => this.pointerDown(e);
    this._onMove = (e) => this.pointerMove(e);
    this._onUp = (e) => this.pointerUp(e);
    this._onLeave = () => this.emitLeave();
    this._onVis = () => { if (!document.hidden) this.request(); };
    c.addEventListener('pointerdown', this._onDown);
    c.addEventListener('pointermove', this._onMove);
    c.addEventListener('pointerup', this._onUp);
    c.addEventListener('pointerleave', this._onLeave);
    c.addEventListener('pointercancel', this._onLeave);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', this._onVis);
    // Debounced: CSS transitions of the container would otherwise reallocate
    // the drawing buffer (and re-render) on every animation frame.
    this.ro = new ResizeObserver(() => {
      clearTimeout(this._roTimer);
      this._roTimer = setTimeout(() => this.resize(), 120);
    });
    this.ro.observe(container);
    if (document.fonts && document.fonts.load) {
      document.fonts.load('600 20px Cinzel').then(() => { this.staticDirty = true; this.request(); }).catch(() => {});
    }
    this.resize();
  }

  /* ---------------- public API ---------------- */

  /** Changes the board size (5..25). */
  setSize(n) {
    n = clampSize(n);
    if (n === this.n) return;
    this.n = n;
    this.view = normalizeView(null, n);
    this.anims = [];
    this.layout();
    this.staticDirty = true;
    this.request();
  }

  /** Changes board wood / stone style / line colour. */
  setTheme(theme) {
    this.theme = { ...DEFAULT_THEME, ...(theme || {}) };
    this.staticDirty = true;
    this.request();
  }

  /** Updates display options. */
  setOptions(o = {}) {
    for (const k of ['coords', 'animations', 'moveNumbers', 'hover']) if (k in o) this.opts[k] = !!o[k];
    if ('coords' in o) this.staticDirty = true;
    if (!this.opts.animations) this.anims = [];
    this.request();
  }

  /**
   * Replaces the visible state.
   * @param {object} view see module docs
   * @param {{placed?:{x:number,y:number,color:number}, captured?:{x:number,y:number,color:number}[], pass?:number}} [events]
   */
  update(view, events) {
    const n = this.n;
    this.view = normalizeView(view, n);
    const now = performance.now();
    const b = this.view.board;
    this.anims = this.anims.filter((a) => now - a.t0 < a.dur
      && (a.type === 'capture' ? b[a.y * n + a.x] === 0 : b[a.y * n + a.x] === a.color));
    if (events && this.animating()) {
      const p = events.placed;
      if (p && inBounds(p.x, p.y, n) && b[p.y * n + p.x] === p.color) {
        this.anims = this.anims.filter((a) => !(a.x === p.x && a.y === p.y));
        this.anims.push({ type: 'place', x: p.x, y: p.y, color: p.color, t0: now, dur: PLACE_MS });
      }
      if (Array.isArray(events.captured)) {
        for (const s of events.captured.slice(0, 120)) {
          if (inBounds(s.x, s.y, n)) this.anims.push({ type: 'capture', x: s.x, y: s.y, color: s.color, t0: now + 70, dur: CAPTURE_MS });
        }
      }
      if (this.anims.length > 260) this.anims.splice(0, this.anims.length - 260);
    }
    this.request();
  }

  /** Re-measures the container. Called automatically by a ResizeObserver. */
  resize() {
    if (this.destroyed) return;
    const r = this.container.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (W !== this.canvas.width || H !== this.canvas.height || dpr !== this.dpr) {
      this.canvas.width = W; this.canvas.height = H;
      this.cssW = w; this.cssH = h; this.dpr = dpr;
      this.layout();
      this.staticDirty = true;
    }
    this.request();
  }

  /** Pauses / resumes animation. */
  setPaused(p) {
    this.paused = !!p;
    if (this.paused) { cancelAnimationFrame(this.raf); this.raf = 0; } else this.request();
  }

  /** Removes the canvas and all listeners. */
  destroy() {
    clearTimeout(this._roTimer);
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this._onVis);
    this.canvas.remove();
  }

  // Camera controls are meaningful only in 3D.
  orbit() {}
  zoom() {}
  resetCamera() {}
  setAutoRotate() {}

  /** PNG data URL of the current frame. */
  snapshot() { this.draw(performance.now()); return this.canvas.toDataURL('image/png'); }

  /* ---------------- layout & drawing ---------------- */

  animating() { return this.opts.animations && !prefersReducedMotion(); }

  layout() {
    const L = boardLayout(this.n);
    this.L = L;
    const W = this.canvas.width, H = this.canvas.height;
    const thick = L.H * 0.032; // visible front edge, mm
    const pad = Math.max(6 * this.dpr, Math.min(W, H) * 0.028);
    const s = Math.max(0.1, Math.min((W - 2 * pad) / L.W, (H - 2 * pad) / (L.H + thick)));
    this.s = s;
    this.thick = thick;
    this.ox = Math.round((W - L.W * s) / 2);
    this.oy = Math.round((H - (L.H + thick) * s) / 2);
  }

  gx(x) { return this.ox + (this.L.mx + x * this.L.cw) * this.s; }
  gy(y) { return this.oy + (this.L.my + y * this.L.ch) * this.s; }

  request() {
    if (this.raf || this.paused || this.destroyed || document.hidden) return;
    this.raf = requestAnimationFrame((t) => { this.raf = 0; this.frame(t); });
  }

  frame(t) {
    if (this.paused || this.destroyed) return;
    const now = performance.now();
    this.draw(now);
    if (this.anims.length) {
      this.anims = this.anims.filter((a) => now < a.t0 + a.dur);
      this.request(); // one more frame draws the settled state
    }
  }

  renderStatic() {
    const W = this.canvas.width, H = this.canvas.height;
    if (this.static.width !== W || this.static.height !== H) { this.static.width = W; this.static.height = H; }
    const ctx = this.static.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const { L, s, ox, oy } = this;
    const bw = L.W * s, bh = L.H * s, th = this.thick * s;
    const rad = Math.max(2, 2.2 * s);
    const theme = this.theme;
    const dark = boardIsDark(theme);

    // ground shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = Math.max(8, bw * 0.045);
    ctx.shadowOffsetY = bw * 0.018;
    ctx.fillStyle = '#000';
    roundRect(ctx, ox + bw * 0.01, oy + bh * 0.02, bw * 0.98, bh + th - bh * 0.02, rad);
    ctx.fill();
    ctx.restore();

    // front edge (board thickness) with side grain
    ctx.save();
    roundRect(ctx, ox, oy + bh - rad * 2, bw, th + rad * 2, rad);
    ctx.clip();
    const side = sideGrain(theme.board, theme.boardColor);
    ctx.drawImage(side, 0, 0, side.width, side.height * 0.4, ox, oy + bh - rad * 2, bw, th + rad * 2);
    const eg = ctx.createLinearGradient(0, oy + bh, 0, oy + bh + th);
    eg.addColorStop(0, 'rgba(0,0,0,0.25)');
    eg.addColorStop(0.15, 'rgba(0,0,0,0.38)');
    eg.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = eg;
    ctx.fillRect(ox, oy + bh, bw, th + rad);
    const sg = ctx.createLinearGradient(ox, 0, ox + bw, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0.35)'); sg.addColorStop(0.08, 'rgba(0,0,0,0)');
    sg.addColorStop(0.92, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = sg;
    ctx.fillRect(ox, oy + bh, bw, th + rad);
    ctx.restore();

    // top surface
    ctx.save();
    roundRect(ctx, ox, oy, bw, bh, rad);
    ctx.clip();
    const res = bw > 1100 ? 2048 : 1024;
    const surf = boardSurface(theme.board, res, res * L.H / L.W, res / L.W, theme.boardColor);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(surf, ox, oy, bw, bh);
    // lacquer sheen: broad soft highlight from the upper left + vignette
    const cx = ox + bw * 0.3, cy = oy + bh * 0.22;
    const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, bw * 0.85);
    hg.addColorStop(0, dark ? 'rgba(255,250,235,0.10)' : 'rgba(255,248,228,0.16)');
    hg.addColorStop(0.5, 'rgba(255,245,220,0.04)');
    hg.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(ox, oy, bw, bh);
    const vg = ctx.createRadialGradient(ox + bw / 2, oy + bh / 2, bw * 0.38, ox + bw / 2, oy + bh / 2, bw * 0.78);
    vg.addColorStop(0, 'rgba(40,20,5,0)');
    vg.addColorStop(1, 'rgba(40,20,5,0.22)');
    ctx.fillStyle = vg;
    ctx.fillRect(ox, oy, bw, bh);
    // bevel: light on top/left, darker at bottom/right
    const bv = Math.max(1, 1.1 * s);
    ctx.fillStyle = 'rgba(255,246,225,0.35)';
    ctx.fillRect(ox, oy, bw, bv);
    ctx.fillStyle = 'rgba(255,246,225,0.18)';
    ctx.fillRect(ox, oy, bv, bh);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(ox + bw - bv, oy, bv, bh);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(ox, oy + bh - bv, bw, bv);
    ctx.restore();

    drawGrid(ctx, L, ox, oy, s, {
      lineColor: theme.lineColor || defaultLineColor(theme.board),
      coords: this.opts.coords,
      dark,
    });
    this.staticDirty = false;
  }

  draw(now) {
    if (!this.L) return;
    if (this.staticDirty) this.renderStatic();
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.static, 0, 0);
    const n = this.n, v = this.view, s = this.s, L = this.L;
    const cw = L.cw * s, ch = L.ch * s;
    const diam = Math.min(L.cw, L.ch) * 0.995 * s;
    const R = diam / 2;
    const style = this.theme.stones || 'classic';
    const dark = boardIsDark(this.theme);

    // ownership heat
    if (v.heat) {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const h = v.heat[y * n + x];
        if (!h || Math.abs(h) < 0.06) continue;
        ctx.fillStyle = h > 0 ? `rgba(10,8,6,${Math.min(0.42, Math.abs(h) * 0.42)})` : `rgba(255,252,244,${Math.min(0.5, Math.abs(h) * 0.5)})`;
        ctx.fillRect(this.gx(x) - cw / 2, this.gy(y) - ch / 2, cw, ch);
      }
    }

    // collect stones with animation state
    const animAt = new Map();
    const caps = [];
    for (const a of this.anims) {
      if (a.type === 'place') animAt.set(a.y * n + a.x, a);
      else caps.push(a);
    }
    const stones = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = v.board[y * n + x];
      if (c !== 1 && c !== 2) continue;
      const i = y * n + x;
      const st = { x, y, c, lift: 0, scale: 1, alpha: v.dead && v.dead[i] ? 0.42 : 1, shadow: 1 };
      const a = animAt.get(i);
      if (a) {
        const t = Math.min(1, Math.max(0, (now - a.t0) / a.dur));
        // fall (ease-in) then a tiny bounce
        const h = t < 0.72 ? 1 - (t / 0.72) * (t / 0.72) : 0.07 * Math.sin(((t - 0.72) / 0.28) * Math.PI);
        st.lift = h; st.scale = 1 + h * 0.14; st.shadow = 0.35 + 0.65 * (1 - h);
      }
      stones.push(st);
    }
    for (const a of caps) {
      const t = (now - a.t0) / a.dur;
      if (t < 0) { stones.push({ x: a.x, y: a.y, c: a.color, lift: 0, scale: 1, alpha: 1, shadow: 1 }); continue; }
      if (t >= 1) continue;
      const e = 1 - (1 - t) * (1 - t);
      stones.push({ x: a.x, y: a.y, c: a.color, lift: e * 0.8, scale: 1 + e * 0.12, alpha: 1 - e, shadow: 1 - e });
    }

    // shadows first, then stones
    const sh = shadowSprite(diam * 1.02);
    for (const st of stones) {
      const [jx, jy] = this.jitter(st.x, st.y);
      const px = this.gx(st.x) + jx * cw, py = this.gy(st.y) + jy * ch;
      const off = R * (0.12 + st.lift * 0.9);
      const sz = sh.width * (1 + st.lift * 0.25);
      ctx.globalAlpha = st.shadow * st.alpha * (style === 'ink' ? 0.45 : 0.9);
      ctx.drawImage(sh, px - sz / 2 + off * 0.55, py - sz / 2 + off, sz, sz);
    }
    for (const st of stones) {
      const [jx, jy, vr] = this.jitter(st.x, st.y);
      const px = this.gx(st.x) + jx * cw, py = this.gy(st.y) + jy * ch - st.lift * ch * 0.38;
      const spr = stoneSprite(style, st.c, diam, vr);
      const sz = spr.width * st.scale;
      ctx.globalAlpha = st.alpha;
      ctx.drawImage(spr, px - sz / 2, py - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    const contrast = (c) => (c === 1 ? '#f6efe0' : '#16110d');
    const emptyInk = dark ? '#f3ead6' : '#1a120b';

    // territory
    if (v.territory) {
      const q = Math.min(cw, ch) * 0.34;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const t = v.territory[y * n + x];
        if (t !== 1 && t !== 2) continue;
        const px = this.gx(x), py = this.gy(y);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px - q / 2 + q * 0.08, py - q / 2 + q * 0.12, q, q);
        ctx.fillStyle = t === 1 ? '#14110f' : '#f7f2e6';
        ctx.fillRect(px - q / 2, py - q / 2, q, q);
        ctx.lineWidth = Math.max(1, q * 0.08);
        ctx.strokeStyle = t === 1 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.35)';
        ctx.strokeRect(px - q / 2, py - q / 2, q, q);
      }
    }

    // marks
    for (const m of v.marks) {
      if (!inBounds(m.x, m.y, n)) continue;
      const c = v.board[m.y * n + m.x];
      const px = this.gx(m.x), py = this.gy(m.y);
      drawMark(ctx, m, px, py, R, c, m.color || (c ? contrast(c) : emptyInk), this.theme);
    }

    // move numbers
    if (this.opts.moveNumbers && v.numbers) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const num = v.numbers[y * n + x];
        const c = v.board[y * n + x];
        if (!num || !c) continue;
        if (v.last && v.last.x === x && v.last.y === y) continue;
        if (v.marks.some((m) => m.x === x && m.y === y)) continue;
        const [jx, jy] = this.jitter(x, y);
        const str = String(num);
        const fs = R * (str.length >= 3 ? 0.62 : 0.8);
        ctx.font = `700 ${fs}px Cinzel, 'Times New Roman', serif`;
        ctx.fillStyle = contrast(c);
        ctx.globalAlpha = v.dead && v.dead[y * n + x] ? 0.5 : 0.92;
        ctx.fillText(str, this.gx(x) + jx * cw, this.gy(y) + jy * ch + fs * 0.06);
      }
      ctx.globalAlpha = 1;
    }

    // last move
    if (v.last && inBounds(v.last.x, v.last.y, n)) {
      const { x, y } = v.last;
      const c = v.board[y * n + x];
      const a = animAt.get(y * n + x);
      if (c && !a) {
        const [jx, jy] = this.jitter(x, y);
        const px = this.gx(x) + jx * cw, py = this.gy(y) + jy * ch;
        if (this.opts.moveNumbers && v.numbers && v.numbers[y * n + x]) {
          const str = String(v.numbers[y * n + x]);
          const fs = R * (str.length >= 3 ? 0.62 : 0.8);
          ctx.font = `700 ${fs}px Cinzel, 'Times New Roman', serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = '#d8402f';
          ctx.fillText(str, px, py + fs * 0.06);
        } else {
          ctx.lineWidth = Math.max(1.5, R * 0.13);
          ctx.strokeStyle = c === 1 ? 'rgba(246,239,224,0.95)' : 'rgba(22,17,13,0.9)';
          ctx.beginPath(); ctx.arc(px, py, R * 0.42, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    // ghost stone
    if (v.ghost && inBounds(v.ghost.x, v.ghost.y, n) && !v.board[v.ghost.y * n + v.ghost.x]) {
      const g = v.ghost;
      const spr = stoneSprite(style, g.color === 2 ? 2 : 1, diam, 1);
      ctx.globalAlpha = 0.5;
      ctx.drawImage(spr, this.gx(g.x) - spr.width / 2, this.gy(g.y) - spr.height / 2);
      ctx.globalAlpha = 1;
    }

    // keyboard cursor: gold corner brackets
    if (v.cursor && inBounds(v.cursor.x, v.cursor.y, n)) {
      const px = this.gx(v.cursor.x), py = this.gy(v.cursor.y);
      const hw = cw * 0.52, hh = ch * 0.52, k = Math.min(cw, ch) * 0.2;
      const path = () => {
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.moveTo(px + sx * hw, py + sy * hh - sy * k);
          ctx.lineTo(px + sx * hw, py + sy * hh);
          ctx.lineTo(px + sx * hw - sx * k, py + sy * hh);
        }
      };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(232,196,120,0.14)';
      ctx.fillRect(px - hw, py - hh, hw * 2, hh * 2);
      path(); ctx.lineWidth = Math.max(3, cw * 0.11); ctx.strokeStyle = 'rgba(20,12,6,0.7)'; ctx.stroke();
      path(); ctx.lineWidth = Math.max(1.6, cw * 0.055); ctx.strokeStyle = '#f0cd7c'; ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }

  /** Deterministic natural jitter: [dx, dy] in cells, variant index. */
  jitter(x, y) {
    const h1 = hash2(x, y, 11), h2 = hash2(x, y, 23), h3 = hash2(x, y, 37);
    return [(h1 - 0.5) * 0.045, (h2 - 0.5) * 0.04, Math.floor(h3 * 8)];
  }

  /* ---------------- pointer ---------------- */

  pointAt(e) {
    if (!this.L) return null;
    const r = this.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * this.dpr, py = (e.clientY - r.top) * this.dpr;
    const fx = (px - this.gx(0)) / (this.L.cw * this.s), fy = (py - this.gy(0)) / (this.L.ch * this.s);
    const x = Math.round(fx), y = Math.round(fy);
    if (!inBounds(x, y, this.n) || Math.abs(fx - x) > 0.5 || Math.abs(fy - y) > 0.5) return null;
    return { x, y };
  }

  pointerDown(e) {
    this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button, moved: false };
    if (e.pointerType === 'touch') this.pointerMove(e);
  }

  pointerMove(e) {
    if (this.down && this.down.id === e.pointerId && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6 && e.pointerType !== 'touch') this.down.moved = true;
    if (!this.opts.hover) return;
    const p = this.pointAt(e);
    if (!p) { this.emitLeave(); return; }
    if (!this.hoverPt || this.hoverPt.x !== p.x || this.hoverPt.y !== p.y) {
      this.hoverPt = p;
      this.onPoint(p.x, p.y, 'hover');
    }
  }

  pointerUp(e) {
    const d = this.down;
    this.down = null;
    if (!d || d.id !== e.pointerId || d.button !== 0 || d.moved) return;
    const p = this.pointAt(e);
    if (p) this.onPoint(p.x, p.y, 'click');
  }

  emitLeave() {
    if (this.hoverPt) { this.hoverPt = null; this.onPoint(-1, -1, 'leave'); }
  }
}

/* ---------------- helpers ---------------- */

/** Draws one board mark (shared by the 3D overlay). @internal */
export function drawMark(ctx, m, px, py, R, c, color, theme) {
  const lw = Math.max(1.5, R * 0.12);
  ctx.save();
  ctx.lineWidth = lw;
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const r = R * 0.5;
  switch (m.type) {
    case 'triangle':
      ctx.beginPath();
      ctx.moveTo(px, py - r * 1.05);
      ctx.lineTo(px + r * 0.95, py + r * 0.6);
      ctx.lineTo(px - r * 0.95, py + r * 0.6);
      ctx.closePath(); ctx.stroke();
      break;
    case 'square':
      ctx.strokeRect(px - r * 0.75, py - r * 0.75, r * 1.5, r * 1.5);
      break;
    case 'cross':
      ctx.beginPath();
      ctx.moveTo(px - r * 0.7, py - r * 0.7); ctx.lineTo(px + r * 0.7, py + r * 0.7);
      ctx.moveTo(px + r * 0.7, py - r * 0.7); ctx.lineTo(px - r * 0.7, py + r * 0.7);
      ctx.stroke();
      break;
    case 'dot':
      ctx.beginPath(); ctx.arc(px, py, R * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'label': {
      const txt = String(m.text ?? '').slice(0, 3);
      if (!c) {
        ctx.fillStyle = boardBaseColor(theme);
        ctx.beginPath(); ctx.arc(px, py, R * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
      }
      const fs = R * (txt.length > 1 ? 0.78 : 0.95);
      ctx.font = `700 ${fs}px Cinzel, 'Times New Roman', serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, px, py + fs * 0.06);
      break;
    }
    default: { // circle (hints use a colour)
      if (m.color) {
        const g = ctx.createRadialGradient(px, py, R * 0.2, px, py, R * 0.95);
        g.addColorStop(0, hexA(m.color, 0.0));
        g.addColorStop(0.55, hexA(m.color, 0.28));
        g.addColorStop(1, hexA(m.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, R * 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = lw * 1.2;
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.arc(px, py, r * 1.02, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = lw;
      }
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}



function clampSize(n) { return Math.max(5, Math.min(25, Math.round(Number(n) || 19))); }
function inBounds(x, y, n) { return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < n && y < n; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hexA(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(232,196,120,${a})`;
  const v = parseInt(m[1], 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

export { GOBAN };

// Grandmaster Go – shared procedural art for the board renderers.
//
// Everything here is generated at runtime on canvases (no image assets):
//   * goban geometry (real proportions: cells 22 × 23.7 mm, ~1 mm lines),
//   * wood / bamboo / jade board surfaces with multi-octave noise and
//     stretched grain, cached per theme and resolution,
//   * the grid layer (ink-edged lines, hoshi, coordinates),
//   * per-pixel shaded stone sprites (slate & clam shell, yunzi, jade,
//     glass, sumi-e ink) for the 2D view,
//   * textures used by the 3D view (side grain, tatami, bowl wood,
//     clam-shell striations).
//
// All generators are deterministic (seeded), so the same theme always looks
// the same.

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

/** Physical goban dimensions in millimetres. */
export const GOBAN = Object.freeze({
  cellW: 22.0,     // distance between vertical lines
  cellH: 23.7,     // distance between horizontal lines
  line: 1.0,       // line thickness
  border: 1.6,     // outer line thickness
  star: 4.2,       // hoshi diameter
  stone: 22.2,     // stone diameter
  stoneH: 9.0,     // stone thickness
});

/**
 * Layout of a board with n lines, in millimetres.
 * @param {number} n
 * @returns {{n:number, W:number, H:number, mx:number, my:number, cw:number, ch:number, gridW:number, gridH:number}}
 */
export function boardLayout(n) {
  const cw = GOBAN.cellW, ch = GOBAN.cellH;
  const gridW = (n - 1) * cw, gridH = (n - 1) * ch;
  // Margin wide enough for coordinates; slightly more on small boards so
  // they do not look cramped.
  const k = n <= 9 ? 1.04 : 1.12;
  const mx = cw * k + 2.5, my = ch * k * 0.93 + 2.5;
  return { n, W: gridW + 2 * mx, H: gridH + 2 * my, mx, my, cw, ch, gridW, gridH };
}

/**
 * Star point (hoshi) coordinates for a board of size n.
 * @param {number} n board size (5..25)
 * @returns {{x:number,y:number}[]}
 */
export function starPoints(n) {
  const pts = [];
  if (n < 5) return pts;
  const c = (n - 1) / 2;
  const centre = n % 2 === 1;
  if (n <= 6) {
    if (centre) pts.push({ x: c, y: c });
    return pts;
  }
  const e = n <= 11 ? 2 : 3; // edge distance (0-based)
  const corners = [e, n - 1 - e];
  for (const y of corners) for (const x of corners) pts.push({ x, y });
  if (centre) {
    if (n >= 13) {
      // sides + centre (13: 3,6,9  19: 3,9,15)
      for (const v of corners) { pts.push({ x: c, y: v }); pts.push({ x: v, y: c }); }
    }
    pts.push({ x: c, y: c });
  }
  return pts;
}

const COL_LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'; // no I

/**
 * Human coordinate label for a point, e.g. "D4". Columns use letters A..Z
 * without I, rows are numbered n..1 from the top.
 * @param {number} x column from the left (0-based)
 * @param {number} y row from the top (0-based)
 * @param {number} n board size
 * @returns {string}
 */
export function coordLabel(x, y, n) {
  return `${COL_LETTERS[x] || '?'}${n - y}`;
}

/** Column letter for x (A.., skipping I). */
export function colLetter(x) { return COL_LETTERS[x] || '?'; }

/* ------------------------------------------------------------------ */
/* Random & noise                                                      */
/* ------------------------------------------------------------------ */

/** Seeded PRNG (mulberry32). Returns a function giving [0,1). */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer hash of (x, y, s) → [0,1). Used for per-point stone jitter. */
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Wrapping value-noise table with smooth bilinear sampling. */
class Noise {
  constructor(size, seed) {
    this.s = size; this.m = size - 1; // size must be a power of two
    const r = rng(seed);
    this.d = new Float32Array(size * size);
    for (let i = 0; i < this.d.length; i++) this.d[i] = r();
  }
  at(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const m = this.m, s = this.s, d = this.d;
    const x0 = xi & m, x1 = (xi + 1) & m, y0 = (yi & m) * s, y1 = ((yi + 1) & m) * s;
    const a = d[y0 + x0], b = d[y0 + x1], c = d[y1 + x0], e = d[y1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
  }
  fbm(x, y, oct = 4) {
    let v = 0, amp = 0.5, tot = 0;
    for (let i = 0; i < oct; i++) {
      v += this.at(x, y) * amp; tot += amp;
      x = x * 2.03 + 17.1; y = y * 2.01 + 5.3; amp *= 0.5;
    }
    return v / tot;
  }
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return [200, 160, 100];
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/* ------------------------------------------------------------------ */
/* Board surfaces                                                      */
/* ------------------------------------------------------------------ */

/** Palettes for straight-grained woods: light (early wood), dark (late wood), line (grain line). */
const WOODS = {
  kaya:       { light: [232, 190, 116], dark: [204, 150, 76], line: [168, 108, 44], ring: 1.7, contrast: 0.55, fiber: 0.10, cvar: 0.10, warp: 5, seed: 11 },
  'shin-kaya':{ light: [240, 220, 170], dark: [222, 190, 128], line: [190, 150, 88], ring: 2.6, contrast: 0.45, fiber: 0.08, cvar: 0.08, warp: 7, seed: 23 },
  katsura:    { light: [214, 156, 92], dark: [190, 128, 70], line: [160, 100, 52], ring: 3.6, contrast: 0.32, fiber: 0.09, cvar: 0.12, warp: 12, seed: 37 },
  ebony:      { light: [58, 40, 30], dark: [34, 24, 18], line: [16, 11, 8], ring: 1.3, contrast: 0.7, fiber: 0.14, cvar: 0.25, warp: 6, seed: 51, streak: [104, 72, 44] },
  bowl:       { light: [150, 92, 50], dark: [118, 68, 36], line: [84, 46, 22], ring: 2.2, contrast: 0.5, fiber: 0.12, cvar: 0.12, warp: 9, seed: 71 },
};

/**
 * Straight-grained (masame) wood. Grain runs vertically (along y).
 * @returns {HTMLCanvasElement}
 */
function straightWood(W, H, ppm, p, tint) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const r = rng(p.seed * 7919 + 1);
  const nWarp = new Noise(256, p.seed + 1);
  const nFiber = new Noise(512, p.seed + 2);
  const nCol = new Noise(256, p.seed + 3);
  const nPore = new Noise(512, p.seed + 4);
  const nStreak = new Noise(256, p.seed + 5);

  // 1D ring profile across the board (oversampled ×4), with clusters of
  // tighter and wider growth.
  const SS = 4;
  const L = Math.ceil(W + 80);
  const prof = new Float32Array(L * SS + 8);
  let pos = 0;
  const cluster = new Noise(256, p.seed + 9);
  while (pos < L) {
    const dens = 0.45 + 1.3 * cluster.fbm(pos * 0.008, 3.3, 3);
    const sp = Math.max(1.6, p.ring * ppm * dens * (0.6 + 0.8 * r()));
    const q = r();
    const strength = (0.18 + 0.82 * q * q) * (r() < 0.07 ? 1.7 : 1);
    const a = Math.floor(pos * SS), b = Math.floor((pos + sp) * SS);
    for (let i = a; i < b && i < prof.length; i++) {
      const f = (i - a) / (b - a);
      const v = f < 0.82 ? Math.pow(f / 0.82, 2.6) : 1 - (f - 0.82) / 0.18 * 0.9;
      prof[i] = v * strength;
    }
    pos += sp;
  }
  // soften the profile (anti-alias)
  const prof2 = new Float32Array(prof.length);
  for (let i = 2; i < prof.length - 2; i++) prof2[i] = (prof[i - 2] + 2 * prof[i - 1] + 3 * prof[i] + 2 * prof[i + 1] + prof[i + 2]) / 9;

  const slope = (r() - 0.5) * 0.012;
  const tintRgb = tint ? hexToRgb(tint) : null;
  const fScale = 1 / Math.max(1, ppm * 0.22); // fibre width ~0.22 mm
  // low-frequency fields on a coarse lattice (bilinear per pixel) – fast
  const G = 8, gw = Math.ceil(W / G) + 2, gh = Math.ceil(H / G) + 2;
  const gWarp = new Float32Array(gw * gh), gCol = new Float32Array(gw * gh), gStr = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * G, y = j * G, k = j * gw + i;
    const wv = nWarp.fbm(x * 0.0025, y * 0.0009, 3) - 0.5;
    gWarp[k] = wv * p.warp * ppm + (nWarp.at(x * 0.01 + 50, y * 0.004) - 0.5) * ppm * 0.8;
    gCol[k] = nCol.fbm(x * 0.003, y * 0.0016, 3) - 0.5;
    if (p.streak) gStr[k] = smooth(0.55, 0.75, nStreak.fbm(x * 0.006 + wv * 0.8, y * 0.0004, 3));
  }
  const lerpG = (arr, x, y) => {
    const fx = x / G, fy = y / G, i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, k = j * gw + i;
    const a = arr[k], b = arr[k + 1], c = arr[k + gw], d = arr[k + gw + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x + 40 + lerpG(gWarp, x, y) + y * slope;
      const ui = u * SS;
      const i0 = ui | 0, fr = ui - i0;
      const ring = (prof2[i0] || 0) * (1 - fr) + (prof2[i0 + 1] || 0) * fr;
      const fib = nFiber.at(x * fScale, y * fScale * 0.035) - 0.5;
      const fib2 = nFiber.at(x * fScale * 0.37 + 91, y * fScale * 0.012) - 0.5;
      const cv = lerpG(gCol, x, y);
      let g = ring * p.contrast + fib * p.fiber + fib2 * p.fiber * 0.8;
      // pores: tiny dark dashes along the grain
      const pore = nPore.at(x * fScale * 1.6, y * fScale * 0.12);
      if (pore > 0.86) g += (pore - 0.86) * 1.6;
      g = clamp01(g);
      let R, G, B;
      if (g < 0.5) {
        const t = g * 2;
        R = mix(p.light[0], p.dark[0], t); G = mix(p.light[1], p.dark[1], t); B = mix(p.light[2], p.dark[2], t);
      } else {
        const t = (g - 0.5) * 2;
        R = mix(p.dark[0], p.line[0], t); G = mix(p.dark[1], p.line[1], t); B = mix(p.dark[2], p.line[2], t);
      }
      if (p.streak) {
        const s = lerpG(gStr, x, y);
        R = mix(R, p.streak[0] * (0.8 + 0.4 * (1 - g)), s * 0.75);
        G = mix(G, p.streak[1] * (0.8 + 0.4 * (1 - g)), s * 0.75);
        B = mix(B, p.streak[2] * (0.8 + 0.4 * (1 - g)), s * 0.75);
      }
      const k = 1 + cv * p.cvar * 2;
      R *= k; G *= k * (1 + cv * 0.03); B *= k * (1 - cv * 0.08);
      if (tintRgb) {
        const lum = (R * 0.3 + G * 0.59 + B * 0.11) / 200;
        R = tintRgb[0] * (0.35 + 0.75 * lum); G = tintRgb[1] * (0.35 + 0.75 * lum); B = tintRgb[2] * (0.35 + 0.75 * lum);
      }
      const o = (y * W + x) * 4;
      data[o] = R; data[o + 1] = G; data[o + 2] = B; data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Laminated bamboo: vertical strips with fibres, nodes and glued seams. */
function bambooBoard(W, H, ppm) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;
  const r = rng(4242);
  const nF = new Noise(512, 77), nC = new Noise(256, 78);
  const stripW = 19 * ppm;
  const nStrips = Math.ceil(W / stripW) + 1;
  const strips = [];
  for (let i = 0; i < nStrips; i++) {
    const tone = r();
    const nodes = [];
    let yy = -r() * 120 * ppm;
    while (yy < H + 200 * ppm) { nodes.push(yy); yy += (95 + r() * 70) * ppm; }
    strips.push({ tone, nodes, shift: (r() - 0.5) * 0.08, curve: (r() - 0.5) * 2 });
  }
  const fs = 1 / Math.max(1, ppm * 0.3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const si = Math.floor(x / stripW);
      const s = strips[si];
      const fx = (x - si * stripW) / stripW; // 0..1 across strip
      const base = [mix(232, 196, s.tone), mix(200, 150, s.tone), mix(138, 88, s.tone)];
      let g = (nF.at(x * fs, y * fs * 0.02) - 0.5) * 0.16 + (nF.at(x * fs * 0.3 + 40, y * fs * 0.006) - 0.5) * 0.12;
      // nodes: darker band with a pale ridge and a slight bulge
      let node = 0;
      for (const ny of s.nodes) {
        const d = (y - ny - s.curve * ppm * 0.6 * Math.sin(fx * Math.PI)) / ppm;
        if (d > -5 && d < 5) {
          const band = Math.exp(-d * d / 2.2);
          const ridge = Math.exp(-(d - 0.5) * (d - 0.5) * 6);
          node = Math.max(node, band * 0.6 - ridge * 0.35);
        }
      }
      // seam between strips
      const edge = Math.min(fx, 1 - fx) * stripW / ppm;
      const seam = edge < 0.3 ? 0.45 : edge < 1.2 ? -0.05 : 0;
      const cv = nC.fbm(x * 0.004, y * 0.002, 3) - 0.5;
      const k = 1 - g - node * 0.25 - seam * 0.5 + cv * 0.12;
      const o = (y * W + x) * 4;
      data[o] = base[0] * k; data[o + 1] = base[1] * (k - node * 0.04); data[o + 2] = base[2] * (k - node * 0.1); data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Green jade: mottled translucent stone with pale veins and dark inclusions. */
function jadeBoard(W, H) {
  const sw = Math.ceil(W / 2), sh = Math.ceil(H / 2);
  const small = makeCanvas(sw, sh);
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(sw, sh);
  const data = img.data;
  const n1 = new Noise(256, 901), n2 = new Noise(256, 902), n3 = new Noise(256, 903);
  const sc = 1 / sw;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const u = x * sc * 5, v = y * sc * 5;
      const w1 = n1.fbm(u, v, 5);
      const wu = u + (w1 - 0.5) * 2.2, wv = v + (n2.fbm(u + 7, v + 3, 4) - 0.5) * 2.2;
      const m = n2.fbm(wu * 0.9, wv * 0.9, 5);
      const vein = Math.pow(1 - Math.abs(2 * n3.fbm(wu * 1.3, wv * 1.3, 5) - 1), 10);
      const vein2 = Math.pow(1 - Math.abs(2 * n1.fbm(wu * 2.6 + 30, wv * 2.6, 4) - 1), 16);
      const dark = smooth(0.62, 0.8, n3.fbm(wu * 2 + 50, wv * 2, 3));
      let R = mix(20, 70, m), G = mix(84, 150, m), B = mix(56, 104, m);
      const vv = vein * 0.32 + vein2 * 0.14;
      R = mix(R, 170, vv); G = mix(G, 214, vv); B = mix(B, 180, vv);
      R = mix(R, 12, dark * 0.5); G = mix(G, 48, dark * 0.5); B = mix(B, 34, dark * 0.5);
      const o = (y * sw + x) * 4;
      data[o] = R; data[o + 1] = G; data[o + 2] = B; data[o + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, W, H);
  // fine crystalline sparkle
  const fine = ctx.getImageData(0, 0, W, H);
  const fd = fine.data;
  const nf = new Noise(512, 904);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = 1 + (nf.at(x * 0.35, y * 0.35) - 0.5) * 0.09;
      const o = (y * W + x) * 4;
      fd[o] *= k; fd[o + 1] *= k; fd[o + 2] *= k;
    }
  }
  ctx.putImageData(fine, 0, 0);
  return c;
}

const surfaceCache = new Map();

/**
 * Board surface (without grid) for a theme, W×H pixels covering the full
 * board top. Cached.
 * @param {string} kind 'kaya'|'shin-kaya'|'katsura'|'bamboo'|'ebony'|'jade'|'custom'|'bowl'
 * @param {number} W @param {number} H @param {number} ppm pixels per mm
 * @param {string} [tint] '#rrggbb' for 'custom'
 */
export function boardSurface(kind, W, H, ppm, tint) {
  W = Math.round(W); H = Math.round(H);
  const key = `${kind}|${tint || ''}|${W}x${H}`;
  if (surfaceCache.has(key)) return surfaceCache.get(key);
  let c;
  if (kind === 'bamboo') c = bambooBoard(W, H, ppm);
  else if (kind === 'jade') c = jadeBoard(W, H);
  else if (kind === 'custom') c = straightWood(W, H, ppm, WOODS.kaya, tint || '#c89a5a');
  else c = straightWood(W, H, ppm, WOODS[kind] || WOODS.kaya);
  if (surfaceCache.size > 10) surfaceCache.delete(surfaceCache.keys().next().value);
  surfaceCache.set(key, c);
  return c;
}

/** Default grid line colour for a board kind. */
export function defaultLineColor(kind) {
  if (kind === 'ebony') return '#d8b062';
  if (kind === 'jade') return '#eef4e4';
  return '#1a120b';
}

/** Average colour of a board kind (used for label backgrounds etc.). */
export function boardBaseColor(theme) {
  switch (theme.board) {
    case 'shin-kaya': return '#ecd6a4';
    case 'katsura': return '#cf9a5e';
    case 'bamboo': return '#dcb985';
    case 'ebony': return '#30221a';
    case 'jade': return '#4f9a72';
    case 'custom': return theme.boardColor || '#c89a5a';
    default: return '#deb06a';
  }
}

/** True when the board is dark (markers must be light). */
export function boardIsDark(theme) { return theme.board === 'ebony' || theme.board === 'jade'; }

/**
 * Draws the grid, hoshi and (optionally) coordinates.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} L boardLayout(n)
 * @param {number} ox x of board's left edge in px
 * @param {number} oy y of board's top edge in px
 * @param {number} s pixels per mm
 * @param {{lineColor:string, coords:boolean, dark:boolean}} o
 */
export function drawGrid(ctx, L, ox, oy, s, o) {
  const n = L.n;
  const x0 = ox + L.mx * s, y0 = oy + L.my * s;
  const cw = L.cw * s, ch = L.ch * s;
  const lw = Math.max(1, GOBAN.line * s);
  const snap = (v, w) => (Math.round(w) % 2 === 1 ? Math.round(v - 0.5) + 0.5 : Math.round(v));
  ctx.save();
  ctx.lineCap = 'butt';
  const passes = [
    // ink bleed into the wood fibres, then the crisp core line
    { w: lw * 2.1, a: o.dark ? 0.10 : 0.07 },
    { w: lw * 1.35, a: o.dark ? 0.22 : 0.16 },
    { w: lw, a: o.dark ? 0.9 : 0.86 },
  ];
  for (const p of passes) {
    ctx.globalAlpha = p.a;
    ctx.strokeStyle = o.lineColor;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = snap(x0 + i * cw, p.w);
      ctx.moveTo(x, y0); ctx.lineTo(x, y0 + (n - 1) * ch);
      const y = snap(y0 + i * ch, p.w);
      ctx.moveTo(x0, y); ctx.lineTo(x0 + (n - 1) * cw, y);
    }
    ctx.stroke();
  }
  // thicker outer border
  ctx.globalAlpha = o.dark ? 0.92 : 0.88;
  ctx.lineWidth = Math.max(1.5, GOBAN.border * s);
  ctx.strokeRect(x0, y0, (n - 1) * cw, (n - 1) * ch);
  // hoshi
  ctx.fillStyle = o.lineColor;
  const sr = Math.max(1.6, GOBAN.star * s * 0.5) * (n <= 9 ? 1.1 : 1);
  for (const p of starPoints(n)) {
    const cx = x0 + p.x * cw, cy = y0 + p.y * ch;
    ctx.globalAlpha = 0.18;
    ctx.beginPath(); ctx.arc(cx, cy, sr * 1.25, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(cx, cy, sr, 0, Math.PI * 2); ctx.fill();
  }
  if (o.coords) {
    ctx.globalAlpha = o.dark ? 0.8 : 0.72;
    const fs = Math.max(7, Math.min(cw, ch) * (n <= 9 ? 0.28 : 0.34));
    ctx.font = `600 ${fs}px Cinzel, 'Times New Roman', serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const offX = L.mx * s * 0.7, offY = L.my * s * 0.7;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * cw, y = y0 + i * ch;
      const letter = colLetter(i), num = String(n - i);
      ctx.fillText(letter, x, y0 - offY);
      ctx.fillText(letter, x, y0 + (n - 1) * ch + offY);
      ctx.fillText(num, x0 - offX, y);
      ctx.fillText(num, x0 + (n - 1) * cw + offX, y);
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Stone sprites (2D)                                                  */
/* ------------------------------------------------------------------ */

const STONE_LIGHT = (() => { const l = [-0.42, -0.62, 0.66]; const m = Math.hypot(...l); return l.map((v) => v / m); })();

const spriteCache = new Map();
let spriteNoise = null;

/**
 * Pre-rendered, per-pixel shaded stone sprite.
 * @param {'classic'|'yunzi'|'jade'|'glass'|'ink'} style
 * @param {1|2} color 1 black, 2 white
 * @param {number} diam diameter in device pixels
 * @param {number} variant 0..7 (striation direction / brush shape)
 * @returns {HTMLCanvasElement} square canvas of size ceil(diam)+4; stone centred
 */
export function stoneSprite(style, color, diam, variant = 0) {
  diam = Math.max(4, Math.round(diam * 2) / 2);
  const key = `${style}|${color}|${diam}|${variant}`;
  let c = spriteCache.get(key);
  if (c) return c;
  if (!spriteNoise) spriteNoise = new Noise(256, 1234);
  const N = spriteNoise;
  const size = Math.ceil(diam) + 4;
  c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const R = diam / 2, cx = size / 2, cy = size / 2;
  const [lx, ly, lz] = STONE_LIGHT;
  let hx = lx, hy = ly, hz = lz + 1; const hm = Math.hypot(hx, hy, hz); hx /= hm; hy /= hm; hz /= hm;
  const th = variant * 0.785 + 0.3;
  const ca = Math.cos(th), sa = Math.sin(th);
  const k = 0.39; // half-thickness / radius
  const vr = rng(variant * 31 + color * 7 + 5);
  const freq = 20 + vr() * 10, phase = vr() * 10, bend = 0.1 + vr() * 0.12;
  const black = color === 1;
  const ns = 6 / R; // noise scale per pixel
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px + 0.5 - cx) / R, dy = (py + 0.5 - cy) / R;
      const rr = Math.sqrt(dx * dx + dy * dy);
      let edgeR = 1;
      if (style === 'ink' && black) edgeR = 0.985 + (N.at(Math.atan2(dy, dx) * 6 + variant * 13, 3.1) - 0.5) * 0.06;
      let a = clamp01((edgeR - rr) * R + 0.5);
      if (a <= 0) continue;
      const r = Math.min(rr, 0.9995);
      // biconvex lens normal
      const slope = k * 1.1 * r * Math.pow(Math.max(1e-4, 1 - r * r), -0.45);
      let nx = r > 0 ? dx / rr * slope : 0, ny = r > 0 ? dy / rr * slope : 0, nz = 1;
      const nm = Math.hypot(nx, ny, nz); nx /= nm; ny /= nm; nz /= nm;
      const ndl = nx * lx + ny * ly + nz * lz;
      const ndh = Math.max(0, nx * hx + ny * hy + nz * hz);
      const ndv = nz;
      const fres = Math.pow(1 - ndv, 4);
      // reflection vector, env: bright overhead window, dark floor
      const rx = 2 * ndv * nx, ry = 2 * ndv * ny, rz = 2 * ndv * nz - 1;
      const env = clamp01(0.5 - ry * 0.6 - rx * 0.25) * clamp01(rz + 0.6);
      const u = dx * ca - dy * sa, v = dx * sa + dy * ca;
      let R0, G0, B0;
      if (style === 'ink') {
        if (black) {
          const dry = N.at(u * 2 + variant * 3, v * 24);
          const pool = smooth(0.82, 0.97, rr);
          const wash = (N.at(u * 1.5 + 9, v * 1.5) - 0.5) * 0.06;
          const ink = 0.9 + pool * 0.08 + wash - (dry > 0.72 ? (dry - 0.72) * 0.7 : 0);
          R0 = mix(236, 18, ink); G0 = mix(228, 16, ink); B0 = mix(212, 15, ink);
        } else {
          // paper disc with an enso-like brush ring
          const ang = Math.atan2(dy, dx) + th;
          const t = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
          const w = 0.11 * (0.35 + 0.65 * Math.sin(Math.min(1, t * 1.08) * Math.PI)) * (t < 0.93 ? 1 : 0.15);
          const ring = smooth(w + 0.02, w * 0.4, Math.abs(rr - (0.9 - w * 0.4)));
          const fib = N.at(ang * 30, rr * 5) * 0.3;
          const paper = 0.94 + (N.at(u * 14, v * 14) - 0.5) * 0.05;
          const ink = clamp01(ring * (0.95 - fib));
          R0 = mix(244 * paper, 20, ink); G0 = mix(236 * paper, 18, ink); B0 = mix(220 * paper, 16, ink);
        }
        const o = (py * size + px) * 4;
        d[o] = R0; d[o + 1] = G0; d[o + 2] = B0; d[o + 3] = a * 255;
        continue;
      }
      const diff = Math.max(0, ndl);
      const wrap = Math.max(0, (ndl + 0.4) / 1.4);
      let alpha = a;
      if (style === 'classic' && black) {
        const grain = (N.at(px * ns * 4.3, py * ns * 4.3) - 0.5) * 0.022 + (N.at(px * ns, py * ns) - 0.5) * 0.02;
        const base = 0.075 + grain;
        const lit = base * (0.35 + 0.85 * wrap);
        const spec = Math.pow(ndh, 5) * 0.07 + Math.pow(ndh, 18) * 0.16 + Math.pow(ndh, 70) * 0.14 + env * 0.1 + fres * 0.12;
        R0 = (lit + spec * 0.85) * 255; G0 = (lit * 1.03 + spec * 0.92) * 255; B0 = (lit * 1.1 + spec * 1.05) * 255;
      } else if (style === 'classic') {
        const st = Math.sin((v + bend * u * u) * freq * Math.PI + phase + (N.at(u * 3 + 5, v * 3) - 0.5) * 3);
        const st2 = Math.sin((v + bend * u * u * 1.1) * freq * 2.7 * Math.PI + phase * 2);
        const stri = st * 0.022 + st2 * 0.012;
        const band = (N.at(5 + v * 4, u * 0.5) - 0.5) * 0.05;
        const base = 0.905 + stri + band;
        const lit = base * (0.62 + 0.42 * wrap) - smooth(0.82, 1, rr) * 0.05 * (1 - diff);
        const spec = Math.pow(ndh, 110) * 0.55 + Math.pow(ndh, 14) * 0.10 + env * 0.06 + fres * 0.06;
        const pearl = fres * 0.6;
        R0 = (lit * 1.0 + spec + pearl * 0.02) * 255; G0 = (lit * 0.985 + spec + pearl * 0.03) * 255; B0 = (lit * 0.945 + spec + pearl * 0.06) * 255;
      } else if (style === 'yunzi' && black) {
        const base = 0.06;
        const lit = base * (0.4 + 0.75 * wrap);
        const rim = smooth(0.72, 0.98, rr) * clamp01(0.6 - (dx * lx + dy * ly));
        const spec = Math.pow(ndh, 34) * 0.22 + Math.pow(ndh, 120) * 0.25 + env * 0.08 + fres * 0.08;
        R0 = (lit + rim * 0.05 + spec) * 255; G0 = (lit + rim * 0.13 + spec) * 255; B0 = (lit + rim * 0.07 + spec * 0.95) * 255;
      } else if (style === 'yunzi') {
        const base = 0.9 + (N.at(px * ns * 0.8, py * ns * 0.8) - 0.5) * 0.02;
        const lit = base * (0.64 + 0.38 * wrap);
        const spec = Math.pow(ndh, 40) * 0.22 + Math.pow(ndh, 150) * 0.3 + env * 0.05 + fres * 0.05;
        R0 = (lit + spec) * 255; G0 = (lit * 0.965 + spec) * 255; B0 = (lit * 0.87 + spec) * 255;
      } else if (style === 'jade') {
        const glow = smooth(-0.2, 0.75, -(dx * lx + dy * ly) / 0.75) * smooth(1, 0.55, rr);
        const cloud = N.fbm(u * 2.2 + color * 9 + variant, v * 2.2, 4);
        const vein = Math.pow(1 - Math.abs(2 * N.fbm(u * 3 + 40 + variant, v * 3, 3) - 1), 12);
        let c0, c1;
        if (black) { c0 = [0.03, 0.14, 0.08]; c1 = [0.12, 0.42, 0.25]; } else { c0 = [0.62, 0.74, 0.6]; c1 = [0.86, 0.94, 0.82]; }
        const m = clamp01(glow * 0.8 + (cloud - 0.5) * 0.5 + vein * 0.25);
        const lit = 0.55 + 0.5 * wrap;
        const spec = Math.pow(ndh, 90) * 0.7 + Math.pow(ndh, 20) * 0.1 + env * 0.12 + fres * 0.14;
        R0 = (mix(c0[0], c1[0], m) * lit + spec) * 255; G0 = (mix(c0[1], c1[1], m) * lit + spec) * 255; B0 = (mix(c0[2], c1[2], m) * lit + spec) * 255;
        alpha = a * (0.9 + 0.1 * smooth(0.3, 0.95, rr));
      } else { // glass
        const caust = smooth(0.15, 0.7, -(dx * lx + dy * ly) / 0.9) * smooth(0.95, 0.6, rr) * smooth(0.15, 0.5, rr);
        const edgeDark = smooth(0.7, 0.98, rr);
        const spec = Math.pow(ndh, 200) * 1.0 + Math.pow(ndh, 30) * 0.15 + env * 0.25 + fres * 0.35;
        if (black) {
          const b = 0.05 + caust * 0.28 - edgeDark * 0.02;
          R0 = (b * 0.85 + spec) * 255; G0 = (b * 0.9 + spec) * 255; B0 = (b * 1.15 + spec) * 255;
          alpha = a * (0.88 + 0.12 * edgeDark);
        } else {
          const b = 0.9 + caust * 0.15 - edgeDark * 0.16;
          R0 = (b * 0.94 + spec) * 255; G0 = (b * 0.97 + spec) * 255; B0 = (b + spec) * 255;
          alpha = a * (0.8 + 0.2 * edgeDark);
        }
      }
      const o = (py * size + px) * 4;
      d[o] = R0; d[o + 1] = G0; d[o + 2] = B0; d[o + 3] = alpha * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (spriteCache.size > 160) spriteCache.delete(spriteCache.keys().next().value);
  spriteCache.set(key, c);
  return c;
}

const shadowCache = new Map();
/** Soft contact shadow sprite (diameter in device px). */
export function shadowSprite(diam, soft = 1) {
  diam = Math.max(4, Math.round(diam));
  const key = `${diam}|${soft}`;
  let c = shadowCache.get(key);
  if (c) return c;
  const size = Math.ceil(diam * 1.5);
  c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = diam / 2;
  const g = ctx.createRadialGradient(size / 2, size / 2, r * 0.55, size / 2, size / 2, r * (1.05 + 0.2 * soft));
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.32)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  shadowCache.set(key, c);
  return c;
}

/* ------------------------------------------------------------------ */
/* Textures for the 3D view                                            */
/* ------------------------------------------------------------------ */

const misc = new Map();
function cached(key, fn) { if (!misc.has(key)) misc.set(key, fn()); return misc.get(key); }

/** Side-grain wood for the board block (grain runs horizontally). */
export function sideGrain(kind, tint) {
  return cached(`side|${kind}|${tint || ''}`, () => {
    if (kind === 'bamboo') {
      const v = bambooBoard(512, 1024, 2.5);
      return rotateCanvas(v);
    }
    if (kind === 'jade') return jadeBoard(1024, 512);
    const p = kind === 'custom' ? WOODS.kaya : (WOODS[kind] || WOODS.kaya);
    const v = straightWood(384, 1536, 2.2, { ...p, seed: p.seed + 100, contrast: p.contrast * 1.15 }, kind === 'custom' ? tint : null);
    return rotateCanvas(v);
  });
}

function rotateCanvas(src) {
  const c = makeCanvas(src.height, src.width);
  const ctx = c.getContext('2d');
  ctx.translate(c.width, 0); ctx.rotate(Math.PI / 2);
  ctx.drawImage(src, 0, 0);
  return c;
}

/** Dark mulberry/chestnut wood for the go-ke bowls (grain vertical). */
export function bowlWood() {
  return cached('bowl', () => straightWood(1024, 512, 3, WOODS.bowl));
}

/**
 * Tatami mat texture: woven igusa rush with a black cloth border (heri)
 * along the long edges. Mat is 90 cm × 180 cm; texture 1024 × 2048
 * (long side vertical).
 */
export function tatamiTexture() {
  return cached('tatami', () => {
    const W = 1024, H = 2048;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const ppcm = W / 90;
    const heri = 3.2 * ppcm;
    const nA = new Noise(512, 301), nB = new Noise(256, 302);
    const strand = 0.22 * ppcm; // rush strand width (horizontal rows)
    const warp = 1.6 * ppcm;    // warp thread spacing
    for (let y = 0; y < H; y++) {
      const row = Math.floor(y / strand);
      const fy = (y / strand) - row;
      const rowTone = hash2(row, 7, 3);
      for (let x = 0; x < W; x++) {
        let R, G, B;
        if (x < heri || x > W - heri) {
          // heri: dark indigo-black cloth with a fine woven pattern and a thin gold line
          const ex = x < heri ? x : W - x;
          const weave = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) ? 1.06 : 0.94;
          const goldLine = Math.abs(ex - heri * 0.5) < 1.2 ? 1 : 0;
          const edgeShade = smooth(0, 3, ex) * smooth(heri, heri - 3, ex);
          R = (24 * weave + goldLine * 70) * (0.6 + 0.4 * edgeShade);
          G = (24 * weave + goldLine * 56) * (0.6 + 0.4 * edgeShade);
          B = (30 * weave + goldLine * 26) * (0.6 + 0.4 * edgeShade);
        } else {
          // rows of rush: each strand rounded (darker at edges), weaving dips at warp threads
          const wcol = Math.floor(x / warp);
          const fx = x / warp - wcol;
          const dip = smooth(0.06, 0, Math.min(fx, 1 - fx)) * (0.6 + 0.4 * hash2(wcol, row, 9));
          const round = Math.sin(fy * Math.PI);
          const tone = (rowTone - 0.5) * 0.12 + (nA.at(x * 0.02, row * 0.7) - 0.5) * 0.12 + (nB.fbm(x * 0.004, y * 0.002, 3) - 0.5) * 0.18;
          const k = (0.8 + 0.2 * round) * (1 - dip * 0.12) * (1 + tone + (nA.at(x * 0.3, y * 0.05) - 0.5) * 0.08);
          R = 196 * k; G = 186 * k; B = 120 * k;
        }
        const o = (y * W + x) * 4;
        d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}

/** Clam-shell striation map (planar, used as colour map on white stones). */
export function striationTexture(style) {
  return cached(`stri|${style}`, () => {
    const S = 512;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const N = new Noise(256, 555);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = x / S * 2 - 1, v = y / S * 2 - 1;
        let k = 1;
        if (style === 'classic') {
          const st = Math.sin((v + 0.16 * u * u) * 26 * Math.PI + (N.at(u * 3, v * 3) - 0.5) * 3);
          const st2 = Math.sin((v + 0.17 * u * u) * 70 * Math.PI);
          k = 1 + st * 0.035 + st2 * 0.015 + (N.at(6 + v * 4, u) - 0.5) * 0.06;
        } else if (style === 'slate') {
          k = 1 + (N.at(x * 0.6, y * 0.6) - 0.5) * 0.35 + (N.at(x * 0.08, y * 0.08) - 0.5) * 0.25;
        } else if (style === 'jade') {
          const vein = Math.pow(1 - Math.abs(2 * N.fbm(u * 3, v * 3, 4) - 1), 10);
          k = 0.85 + N.fbm(u * 2 + 9, v * 2, 4) * 0.3 + vein * 0.3;
        } else if (style === 'ink') {
          k = 0.9 + N.at(u * 3, v * 50) * 0.2;
        }
        const val = clamp01(k * 0.94) * 255;
        const o = (y * S + x) * 4;
        d[o] = val; d[o + 1] = val; d[o + 2] = style === 'classic' ? val * 0.985 : val; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  });
}

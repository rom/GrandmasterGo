// Grandmaster Go – scenery: procedural drawing helpers shared by the scenes.
//
// Every scene is authored in a 1920×1080 design space. Static art is emitted
// as SVG markup strings (no style attributes – CSP friendly); animated art is
// drawn on canvases in the same design coordinates.

export const W = 1920;
export const H = 1080;

/** Deterministic PRNG (mulberry32). Returns a function with helpers. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.gauss = () => (r() + r() + r() - 1.5) / 1.5;
  return r;
}

/** Compact number formatting for path data. */
export const n = (v) => (Math.round(v * 10) / 10).toString();

/** Polyline / polygon path. */
export function poly(pts, close = true) {
  let d = '';
  for (let i = 0; i < pts.length; i++) d += (i ? 'L' : 'M') + n(pts[i][0]) + ' ' + n(pts[i][1]);
  return close ? d + 'Z' : d;
}

/** Smooth path through points (Catmull–Rom → cubic Bézier). */
export function smooth(pts, close = false, tension = 1) {
  const p = pts;
  const len = p.length;
  if (len < 3) return poly(p, close);
  const get = (i) => (close ? p[(i + len) % len] : p[Math.max(0, Math.min(len - 1, i))]);
  let d = 'M' + n(p[0][0]) + ' ' + n(p[0][1]);
  const last = close ? len : len - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const k = tension / 6;
    const c1x = p1[0] + (p2[0] - p0[0]) * k, c1y = p1[1] + (p2[1] - p0[1]) * k;
    const c2x = p2[0] - (p3[0] - p1[0]) * k, c2y = p2[1] - (p3[1] - p1[1]) * k;
    d += 'C' + n(c1x) + ' ' + n(c1y) + ' ' + n(c2x) + ' ' + n(c2y) + ' ' + n(p2[0]) + ' ' + n(p2[1]);
  }
  return close ? d + 'Z' : d;
}

/** Midpoint-displacement ridge line from x0 to x1. Returns points. */
export function ridgePts(r, { x0 = -40, x1 = W + 40, y = 600, amp = 120, rough = 0.55, depth = 8, peaks = null }) {
  let pts = [[x0, y + r.gauss() * amp * 0.3], [x1, y + r.gauss() * amp * 0.3]];
  if (peaks) {
    // peaks: array of [x, y] control points inserted before subdivision
    pts = [pts[0], ...peaks.map((p) => [p[0], p[1]]), pts[1]];
  }
  let a = amp;
  for (let d = 0; d < depth; d++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      out.push([(ax + bx) / 2 + r.gauss() * a * 0.08, (ay + by) / 2 + r.gauss() * a]);
      out.push([bx, by]);
    }
    pts = out;
    a *= rough;
  }
  return pts;
}

/** Closed ridge silhouette down to `bottom`. */
export function ridge(r, opts) {
  const pts = ridgePts(r, opts);
  const b = opts.bottom ?? H + 20;
  return poly([...pts, [pts[pts.length - 1][0], b], [pts[0][0], b]]);
}

/** Wobbly closed blob. */
export function blob(r, cx, cy, rx, ry, k = 9, jitter = 0.18, rot = 0) {
  const pts = [];
  for (let i = 0; i < k; i++) {
    const a = rot + (i / k) * Math.PI * 2;
    const j = 1 + r.gauss() * jitter;
    pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
  }
  return smooth(pts, true);
}

/** Cumulus-like cloud: bumpy top, flat-ish bottom. */
export function cloud(r, x, y, w, h, bumps = 7) {
  const pts = [[x, y]];
  for (let i = 0; i <= bumps; i++) {
    const u = i / bumps;
    const px = x + u * w;
    const env = Math.sin(u * Math.PI);
    pts.push([px + r.gauss() * w * 0.02, y - h * (0.25 + 0.75 * env) * (0.65 + r() * 0.5)]);
  }
  pts.push([x + w, y]);
  pts.push([x + w * 0.5, y + h * 0.08]);
  return smooth(pts, true, 1.1);
}

/** Tapered stroke along a polyline: widths may be a number pair or array. */
export function taper(pts, w0, w1) {
  const L = [], R = [];
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    const w = (Array.isArray(w0) ? w0[i] : w0 + (w1 - w0) * (i / (m - 1))) / 2;
    L.push([p[0] - dy * w, p[1] + dx * w]);
    R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  return smooth([...L, ...R.reverse()], true, 0.6);
}

/** Quadratic curve sampled as points. */
export function qpts(x0, y0, cx, cy, x1, y1, k = 8) {
  const out = [];
  for (let i = 0; i <= k; i++) {
    const t = i / k, u = 1 - t;
    out.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return out;
}

/** Gradient definitions. stops: [[offset, color, opacity?], ...] */
export function lin(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, extra = '') {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}>${stopsMarkup(stops)}</linearGradient>`;
}
export function rad(id, stops, cx = 0.5, cy = 0.5, r = 0.5, extra = '') {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" ${extra}>${stopsMarkup(stops)}</radialGradient>`;
}
function stopsMarkup(stops) {
  return stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('');
}

/** Radial glow ellipse helper (uses a gradient id that fades to transparent). */
export function glow(gid, cx, cy, rx, ry = rx, op = 1) {
  return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${gid})" opacity="${op}"/>`;
}

/** Linear interpolation of hex colours. */
export function mix(c1, c2, t) {
  const a = hex(c1), b = hex(c2);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
export function hex(c) {
  const s = c.replace('#', '');
  const f = s.length === 3 ? s.split('').map((x) => x + x).join('') : s;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
}
export function rgba(c, a) {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * Recursive branching tree. Returns { branches: [path d], tips: [[x,y,depth,angle]] , nodes }
 * Angles in radians, 0 = right, -PI/2 = up.
 */
export function growTree(r, { x, y, angle = -Math.PI / 2, len = 200, width = 40, depth = 6, spread = 0.55, decay = 0.72, wobble = 0.25, gravity = 0, minLen = 12, forks = [2, 3], bias = 0 }) {
  const branches = [];
  const tips = [];
  const segs = [];
  function grow(x0, y0, a, l, w, d) {
    const k = 5;
    const pts = [[x0, y0]];
    let cx = x0, cy = y0, ca = a;
    for (let i = 1; i <= k; i++) {
      ca += r.gauss() * wobble * 0.5 + gravity * Math.cos(ca) * 0.08 + bias * 0.04;
      cx += Math.cos(ca) * l / k;
      cy += Math.sin(ca) * l / k;
      pts.push([cx, cy]);
    }
    const w1 = Math.max(1.2, w * decay);
    branches.push({ d: taper(pts, w, w1), depth: d, pts, w });
    segs.push(pts);
    if (d <= 1 || l < minLen) {
      tips.push([cx, cy, d, ca]);
      return;
    }
    const nf = r.int(forks[0], forks[1]);
    for (let i = 0; i < nf; i++) {
      const off = (nf === 1 ? 0 : (i / (nf - 1) - 0.5) * 2) * spread + r.gauss() * spread * 0.35;
      grow(cx, cy, ca + off, l * (decay + r.gauss() * 0.08), w1 * (i === 0 ? 1 : 0.82), d - 1);
    }
    // secondary tip along the branch
    if (d < 4 && r() < 0.5) tips.push([(x0 + cx) / 2, (y0 + cy) / 2, d, ca]);
  }
  grow(x, y, angle, len, width, depth);
  return { branches, tips, segs };
}

/** Repeating 5-petal flower symbol markup (for <use>). */
export function flowerSymbol(id, { petal = '#ffd9e4', edge = '#f4a3bb', center = '#c2405e', size = 10 } = {}) {
  let d = '';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const cx = Math.cos(a) * size * 0.52, cy = Math.sin(a) * size * 0.52;
    d += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(size * 0.42)}" ry="${n(size * 0.34)}" transform="rotate(${n((a * 180) / Math.PI)} ${n(cx)} ${n(cy)})" fill="${petal}" stroke="${edge}" stroke-width="${n(size * 0.05)}"/>`;
  }
  d += `<circle r="${n(size * 0.18)}" fill="${center}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + 0.6;
    d += `<circle cx="${n(Math.cos(a) * size * 0.28)}" cy="${n(Math.sin(a) * size * 0.28)}" r="${n(size * 0.05)}" fill="${center}"/>`;
  }
  return `<symbol id="${id}" overflow="visible">${d}</symbol>`;
}

/** Soft blurred-edge filter definition (apply only to small/static groups). */
export function blurFilter(id, sd, extra = 'x="-20%" y="-20%" width="140%" height="140%"') {
  return `<filter id="${id}" ${extra}><feGaussianBlur stdDeviation="${sd}"/></filter>`;
}

/** Paper / silk grain filter (static use). */
export function grainFilter(id, freq = 0.9, op = 0.12) {
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="3" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.4  0 0 0 ${op} 0"/></filter>`;
}

/** Simple svg element wrapper for a layer. */
export function svgDoc(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
}

/** Stars (static) as small circles. */
export function stars(r, count, { x0 = 0, x1 = W, y0 = 0, y1 = 500, color = '#fff', maxR = 1.8 } = {}) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = r.range(x0, x1), y = y0 + (y1 - y0) * Math.pow(r(), 1.4);
    const rr = 0.4 + Math.pow(r(), 3) * maxR;
    s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(rr)}" fill="${color}" opacity="${n(0.3 + r() * 0.7)}"/>`;
  }
  return s;
}

/**
 * Curved Asian roof seen from the front.
 * cx: centre x, y: eave line y (at the centre), w: eave width, h: roof height,
 * lift: how much the eave corners sweep up, ridgeW: ridge width fraction.
 * Returns {body, eave} path data for the roof face and its eave lip.
 */
export function roofPath(cx, y, w, h, { lift = 30, ridgeW = 0.55, sag = 0.35, lip = 10, overhang = 0 } = {}) {
  const hw = w / 2, rw = (w * ridgeW) / 2;
  const top = y - h;
  // eave line curving up at the ends
  const L = [cx - hw - overhang, y - lift], R = [cx + hw + overhang, y - lift];
  const body =
    `M${n(cx - rw)} ${n(top)}L${n(cx + rw)} ${n(top)}` +
    // right slope: concave curve down to eave tip
    `C${n(cx + rw + (hw - rw) * 0.35)} ${n(top + h * (0.15 + sag * 0.3))} ${n(cx + hw * 0.92)} ${n(y - h * 0.05)} ${n(R[0])} ${n(R[1])}` +
    // eave line back to the left (sagging in the middle)
    `Q${n(cx + hw * 0.7)} ${n(y + 2)} ${n(cx)} ${n(y + 2)}Q${n(cx - hw * 0.7)} ${n(y + 2)} ${n(L[0])} ${n(L[1])}` +
    `C${n(cx - hw * 0.92)} ${n(y - h * 0.05)} ${n(cx - rw - (hw - rw) * 0.35)} ${n(top + h * (0.15 + sag * 0.3))} ${n(cx - rw)} ${n(top)}Z`;
  const eave =
    `M${n(L[0])} ${n(L[1])}Q${n(cx - hw * 0.7)} ${n(y + 2)} ${n(cx)} ${n(y + 2)}Q${n(cx + hw * 0.7)} ${n(y + 2)} ${n(R[0])} ${n(R[1])}` +
    `L${n(R[0] - 4)} ${n(R[1] + lip * 0.8)}Q${n(cx + hw * 0.7)} ${n(y + 2 + lip)} ${n(cx)} ${n(y + 2 + lip)}Q${n(cx - hw * 0.7)} ${n(y + 2 + lip)} ${n(L[0] + 4)} ${n(L[1] + lip * 0.8)}Z`;
  return { body, eave, top, L, R };
}

/** Vertical tile stripes clipped later by the caller: returns lines markup across [x0,x1]. */
export function tileLines(x0, x1, y0, y1, step, color, width = 1.2, op = 0.6) {
  let s = '';
  for (let x = x0; x <= x1; x += step) s += `<line x1="${n(x)}" y1="${n(y0)}" x2="${n(x)}" y2="${n(y1)}" stroke="${color}" stroke-width="${width}" opacity="${op}"/>`;
  return s;
}

/** Helper to wrap markup in a group with attributes. */
export const g = (attrs, inner) => `<g ${attrs}>${inner}</g>`;

/** Ease functions. */
export const ease = {
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

/** Pre-renders a canvas sprite via a draw callback at a given pixel scale. */
export function sprite(w, h, scale, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * scale));
  c.height = Math.max(1, Math.ceil(h * scale));
  const x = c.getContext('2d');
  x.scale(scale, scale);
  draw(x);
  return c;
}

/** Radial soft dot sprite (for glows, fireflies, embers). */
export function glowSprite(color, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.25, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return c;
}

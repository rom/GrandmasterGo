// Grandmaster Go – drawing kit shared by the character illustrations.
//
// Everything here produces SVG markup strings (no style attributes, CSP-safe)
// or path data. Ids are always prefixed with the per-instance prefix `p` so
// several copies of the same master can live on one page.

/** Rounds to one decimal for compact path data. */
export const r1 = (n) => Math.round(n * 10) / 10;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ink = '#1d1410';

/** Catmull-Rom spline through points → dense polyline. */
export function spline(pts, seg = 7) {
  if (pts.length < 3) {
    const out = [];
    const [a, b] = pts;
    for (let i = 0; i <= seg; i++) out.push([lerp(a[0], b[0], i / seg), lerp(a[1], b[1], i / seg)]);
    return out;
  }
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    for (let s = 0; s < seg; s++) {
      const t = s / seg;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Smooth closed/open path through points using Catmull-Rom → cubic Béziers. */
export function smooth(pts, closed = false, tension = 1) {
  const n = pts.length;
  if (n < 2) return '';
  const get = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const k = tension / 6;
    d += `C${r1(p1[0] + (p2[0] - p0[0]) * k)} ${r1(p1[1] + (p2[1] - p0[1]) * k)} ${r1(p2[0] - (p3[0] - p1[0]) * k)} ${r1(p2[1] - (p3[1] - p1[1]) * k)} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/**
 * Brush stroke: a filled, tapered ribbon along a spline – gives ink lines a
 * calligraphic, varying weight.
 * @param {number[][]} pts control points
 * @param {number} w maximum width
 * @param {{a?:number,b?:number,peak?:number,seg?:number}} o start/end width fraction and peak position
 */
export function brushD(pts, w, o = {}) {
  const a = o.a ?? 0.15;
  const b = o.b ?? 0.05;
  const peak = o.peak ?? 0.35;
  const line = spline(pts, o.seg || 6);
  const n = line.length;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const prof = t < peak
      ? lerp(a, 1, Math.sin((t / peak) * Math.PI / 2))
      : lerp(1, b, 1 - Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2));
    const hw = (w * prof) / 2;
    const p = line[i];
    const q = line[Math.min(n - 1, i + 1)];
    const m = line[Math.max(0, i - 1)];
    let dx = q[0] - m[0];
    let dy = q[1] - m[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    L.push([p[0] - dy * hw, p[1] + dx * hw]);
    R.push([p[0] + dy * hw, p[1] - dx * hw]);
  }
  let d = `M${r1(L[0][0])} ${r1(L[0][1])}`;
  for (let i = 1; i < n; i++) d += `L${r1(L[i][0])} ${r1(L[i][1])}`;
  for (let i = n - 1; i >= 0; i--) d += `L${r1(R[i][0])} ${r1(R[i][1])}`;
  return d + 'Z';
}

/** Brush stroke element. */
export function brush(pts, w, fill = ink, o = {}) {
  const op = o.op != null ? ` opacity="${o.op}"` : '';
  return `<path d="${brushD(pts, w, o)}" fill="${fill}"${op}/>`;
}

/** Many brush strokes in one path (cheaper to render). */
export function brushes(list, fill = ink, op) {
  const d = list.map(([pts, w, o]) => brushD(pts, w, o || {})).join('');
  return `<path d="${d}" fill="${fill}"${op != null ? ` opacity="${op}"` : ''}/>`;
}

const stopsMarkup = (stops) => stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('');

/** Linear gradient (userSpaceOnUse when `user` is true). */
export function lg(id, x1, y1, x2, y2, stops, user = false) {
  const u = user ? ' gradientUnits="userSpaceOnUse"' : '';
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${u}>${stopsMarkup(stops)}</linearGradient>`;
}

/** Radial gradient (userSpaceOnUse when `user` is true). */
export function rg(id, cx, cy, rr, stops, user = false, fx, fy) {
  const u = user ? ' gradientUnits="userSpaceOnUse"' : '';
  const f = fx != null ? ` fx="${fx}" fy="${fy}"` : '';
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${rr}"${f}${u}>${stopsMarkup(stops)}</radialGradient>`;
}

/** Gold leaf gradient. */
export function goldGrad(id, dir = [0, 0, 1, 1]) {
  return lg(id, dir[0], dir[1], dir[2], dir[3], [
    [0, '#7a5214'], [0.22, '#e9c66a'], [0.4, '#fff1b8'], [0.55, '#d6a640'], [0.78, '#8e6118'], [1, '#e2b856'],
  ]);
}

/**
 * Fabric patterns. Each returns a <pattern> element with id `id`.
 * @param {string} kind seigaiha|cloud|sakura|kikko|scales|asanoha|shippo|hishi|dots|wave|lattice|pine|bamboo|crest
 */
export function pattern(kind, id, c = '#000', o = {}) {
  const s = o.scale || 1;
  const op = o.op ?? 1;
  const sw = (o.sw || 1.2);
  const tr = o.rotate ? ` patternTransform="rotate(${o.rotate}) scale(${s})"` : ` patternTransform="scale(${s})"`;
  const P = (w, h, body) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"${tr}><g opacity="${op}">${body}</g></pattern>`;
  switch (kind) {
    case 'seigaiha': {
      // Overlapping concentric half circles (blue ocean waves).
      const arcs = (cx, cy) => [18, 13, 8, 3.5].map((rr) => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="${c}" stroke-width="${sw}"/>`).join('');
      const disc = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="20" fill="${o.bg || 'none'}"/>`;
      return P(40, 20, `${disc(0, 20)}${arcs(0, 20)}${disc(40, 20)}${arcs(40, 20)}${disc(20, 30)}${arcs(20, 30)}${disc(20, 10)}${arcs(20, 10)}`.replace(/^/, ''));
    }
    case 'cloud': {
      // Auspicious cloud scrolls (xiangyun): three curling lobes on a trailing base.
      const spiral = (cx, cy, R, dir) => {
        const pts = [];
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          const ang = Math.PI / 2 + dir * t * Math.PI * 2.2;
          const rr = R * (1 - 0.72 * t);
          pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
        }
        return smooth(pts);
      };
      const cl = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round">`
        + `<path d="${spiral(0, -4, 9, -1)}"/><path d="${spiral(-14, 2, 6, 1)}"/><path d="${spiral(14, 2, 6, -1)}"/>`
        + `<path d="M-14 8C-6 12 6 12 14 8C22 10 30 14 40 10M-14 8C-20 9 -26 12 -30 16"/></g>`;
      return P(96, 64, cl(30, 18, 1) + cl(76, 50, 0.85));
    }
    case 'sakura': {
      const fl = (x, y, k, rot) => {
        let pet = '';
        for (let i = 0; i < 5; i++) pet += `<path transform="rotate(${i * 72 + rot})" d="M0 0C-3.4-2.5-4.2-7.5-1.6-9.6L0-8.4L1.6-9.6C4.2-7.5 3.4-2.5 0 0Z"/>`;
        return `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}">${pet}<circle r="1.4" fill="${o.c2 || '#f6d36b'}"/></g>`;
      };
      return P(60, 60, fl(14, 16, 1, 0) + fl(44, 44, 0.8, 20) + fl(46, 10, 0.5, 40) + fl(12, 48, 0.55, 10));
    }
    case 'kikko': {
      const h = 'M10 0L30 0L40 17.3L30 34.6L10 34.6L0 17.3Z';
      return P(60, 34.6, `<path d="${h}" fill="none" stroke="${c}" stroke-width="${sw}"/><path d="M40 17.3L60 17.3M30 0L30 0" stroke="${c}" stroke-width="${sw}"/><path d="M13 5L27 5L34 17.3L27 29.6L13 29.6L6 17.3Z" fill="none" stroke="${c}" stroke-width="${sw * 0.6}"/>`);
    }
    case 'scales': {
      const sc = (x, y) => `<path d="M${x - 10} ${y}Q${x - 10} ${y + 12} ${x} ${y + 14}Q${x + 10} ${y + 12} ${x + 10} ${y}" fill="${o.bg || 'none'}" stroke="${c}" stroke-width="${sw}"/><path d="M${x - 6} ${y + 3}Q${x - 5} ${y + 9} ${x} ${y + 10}" fill="none" stroke="${o.c2 || c}" stroke-width="${sw * 0.7}" opacity="0.6"/>`;
      return P(20, 16, sc(10, -8) + sc(0, 0) + sc(20, 0) + sc(10, 8));
    }
    case 'asanoha': {
      // Hemp-leaf star lattice.
      const W = 30;
      const H = 52;
      const lines = [
        [0, 0, 15, 8.7], [30, 0, 15, 8.7], [15, 26, 15, 8.7], [15, 0, 15, 8.7], [0, 17.3, 15, 8.7], [30, 17.3, 15, 8.7],
        [15, 26, 0, 17.3], [15, 26, 30, 17.3], [0, 17.3, 0, 34.6], [30, 17.3, 30, 34.6], [15, 26, 15, 43.3], [15, 26, 0, 34.6], [15, 26, 30, 34.6],
        [0, 34.6, 15, 43.3], [30, 34.6, 15, 43.3], [15, 52, 15, 43.3], [0, 52, 15, 43.3], [30, 52, 15, 43.3], [0, 34.6, 0, 52], [30, 34.6, 30, 52],
      ];
      return P(W, H, `<path d="${lines.map(([a, b, x, y]) => `M${a} ${b}L${x} ${y}`).join('')}" stroke="${c}" stroke-width="${sw}" fill="none"/>`);
    }
    case 'shippo': {
      return P(24, 24, `<g fill="none" stroke="${c}" stroke-width="${sw}"><circle cx="0" cy="0" r="12"/><circle cx="24" cy="0" r="12"/><circle cx="0" cy="24" r="12"/><circle cx="24" cy="24" r="12"/><circle cx="12" cy="12" r="12"/></g>`);
    }
    case 'hishi': {
      return P(20, 28, `<path d="M10 0L20 14L10 28L0 14Z" fill="none" stroke="${c}" stroke-width="${sw}"/><path d="M10 7L15 14L10 21L5 14Z" fill="${c}" opacity="0.5"/>`);
    }
    case 'dots': {
      return P(16, 16, `<circle cx="4" cy="4" r="${o.r || 1.6}" fill="${c}"/><circle cx="12" cy="12" r="${o.r || 1.6}" fill="${c}"/>`);
    }
    case 'wave': {
      return P(60, 30, `<path d="M0 22C10 22 12 8 22 8C30 8 30 18 24 18C20 18 21 13 24 13M30 22C40 22 42 8 52 8C60 8 60 18 54 18C50 18 51 13 54 13" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/><path d="M0 29C15 25 15 25 30 29C45 25 45 25 60 29" fill="none" stroke="${c}" stroke-width="${sw * 0.7}"/>`);
    }
    case 'lattice': {
      // Korean window-lattice (changsal) motif.
      return P(28, 28, `<g fill="none" stroke="${c}" stroke-width="${sw}"><rect x="2" y="2" width="24" height="24"/><path d="M14 2V26M2 14H26"/><rect x="8" y="8" width="12" height="12"/></g>`);
    }
    case 'pine': {
      const n = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"><path d="M0 0L-9 -9M0 0L-5 -12M0 0L0 -13M0 0L5 -12M0 0L9 -9M0 0L12 -4M0 0L-12 -4"/></g>`;
      return P(44, 40, n(12, 16, 1) + n(34, 36, 0.8));
    }
    case 'bamboo': {
      return P(40, 60, `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"><path d="M8 0V60M7 20H9M7 44H9"/><path d="M9 20C16 14 24 13 32 14C24 17 17 18 9 20Z" fill="${c}"/><path d="M9 44C14 40 22 40 28 42C22 44 15 45 9 44Z" fill="${c}"/></g>`);
    }
    case 'crane': {
      return P(80, 70, `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="M20 40C30 30 34 26 46 30L60 22L52 33C58 36 60 40 58 44C50 42 42 44 34 42L24 46Z"/><path d="M46 30C42 22 40 16 44 10"/><circle cx="44" cy="10" r="1.6" fill="${c}"/></g>`);
    }
    case 'stripe': {
      return P(o.w || 10, 10, `<rect width="${(o.w || 10) / 2}" height="10" fill="${c}"/>`);
    }
    default:
      return P(10, 10, '');
  }
}

/**
 * Human right hand holding a Go stone between index and middle finger
 * (the classical grip, back of the hand toward the viewer).
 * Local coordinates: wrist at (0,0), fingers pointing up (-y).
 * The stone group carries data-part="stone".
 * @param {string} p id prefix
 * @param {{skin:string,shade:string,dark:string,nail:string,claw?:boolean,scale?:number,flip?:boolean}} o
 */
export function stoneHand(p, o) {
  const sk = `url(#${p}hand)`;
  const line = o.line || '#3a2116';
  const claw = !!o.claw;
  const nail = (x, y, rot, l = 7) => claw
    ? `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-4 2C-4 -6 -2 -14 0 -${l + 14}C2 -14 4 -6 4 2Z" fill="url(#${p}claw)" stroke="#3b2a08" stroke-width="0.9"/>`
    : `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-3.4 1.5C-3.6 -3 -2.6 -${l} 0 -${l}C2.6 -${l} 3.6 -3 3.4 1.5C1.2 2.4 -1.2 2.4 -3.4 1.5Z" fill="${o.nail}" stroke="${line}" stroke-width="0.6" opacity="0.95"/>`;
  // Fingers as tapered capsules along bent spines.
  const finger = (pts, w, under) => {
    const d = brushD(pts, w, { a: 0.95, b: 0.72, peak: 0.12, seg: 8 });
    return `<path d="${d}" fill="${under ? `url(#${p}handShade)` : sk}" stroke="${line}" stroke-width="1.5" stroke-linejoin="round"/>`;
  };
  const crease = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + 1.5} ${x2} ${y2}" fill="none" stroke="${line}" stroke-width="0.8" opacity="0.55" stroke-linecap="round"/>`;
  const scales = claw ? `<path d="M-14 -20q4 4 8 0q4 4 8 0q4 4 8 0M-16 -34q4 4 8 0q4 4 8 0q4 4 8 0q4 4 6 0M-12 -48q4 4 8 0q4 4 8 0q4 4 8 0" fill="none" stroke="#1f4a33" stroke-width="1.1" opacity="0.7"/>` : '';
  const stoneFill = `url(#${p}stone)`;
  return `
  <g data-part="hand">
    <!-- ring and little fingers curled into the palm -->
    ${finger([[16, -52], [24, -64], [26, -74], [20, -80]], 15, true)}
    ${finger([[22, -42], [29, -52], [30, -60], [25, -65]], 13, true)}
    ${claw ? nail(20, -81, -150, 4) + nail(25, -66, -150, 3) : ''}
    <!-- back of the hand -->
    <path d="M-18 2C-23 -14 -24 -34 -19 -52C-14 -64 -2 -68 10 -66C22 -64 30 -54 31 -40C31 -24 26 -8 18 4C8 9 -10 9 -18 2Z" fill="${sk}" stroke="${line}" stroke-width="1.7"/>
    <path d="M-9 -12C-8 -26 -7 -40 -7 -56M4 -12C5 -26 6 -40 7 -58M15 -10C17 -22 19 -34 21 -46" fill="none" stroke="${o.shade}" stroke-width="2.4" opacity="0.3" stroke-linecap="round"/>
    ${scales}
    <path d="M-15 -42C-10 -54 0 -58 10 -56" fill="none" stroke="#fff" stroke-width="3.5" opacity="0.2" stroke-linecap="round"/>
    <!-- middle finger (stone rests on its tip) -->
    ${finger([[5, -60], [7, -82], [8, -100], [7, -116]], 15.5)}
    ${crease(1, -86, 13, -86)}${crease(2, -104, 12, -104)}
    ${claw ? nail(7, -117, 2, 6) : nail(7, -114, 2, 8)}
    <!-- the stone -->
    <g data-part="stone">
      <ellipse cx="2" cy="-124" rx="16" ry="10.5" fill="#000" opacity="0.22"/>
      <ellipse cx="0" cy="-127" rx="16" ry="10.5" fill="${stoneFill}" stroke="${o.stoneLine || '#000'}" stroke-width="1"/>
      <ellipse cx="-5" cy="-130.5" rx="6" ry="2.6" fill="#fff" opacity="0.4"/>
    </g>
    <!-- index finger in front, its tip pressing the stone -->
    ${finger([[-11, -58], [-11, -80], [-9, -100], [-5, -118]], 16)}
    ${crease(-17, -82, -5, -82)}${crease(-15, -102, -3, -101)}
    ${claw ? nail(-5, -119, 10, 7) : nail(-5, -116, 10, 8)}
    <!-- thumb tucked against the index finger -->
    ${finger([[-17, -18], [-26, -34], [-26, -50], [-19, -62]], 14.5)}
    ${claw ? nail(-19, -63, 25, 4) : nail(-19, -62, 25, 6)}
    ${crease(-27, -38, -18, -40)}
    <!-- knuckles -->
    <path d="M-17 -58c3-4 9-4 12 0M0 -62c3-4 9-4 12 0M15 -54c3-3 8-2 9 1" fill="none" stroke="${line}" stroke-width="1" opacity="0.5" stroke-linecap="round"/>
    <path d="M-15 -60c2-2 5-2 7 0M2 -64c2-2 5-2 7 0" fill="none" stroke="#fff" stroke-width="1.6" opacity="0.35" stroke-linecap="round"/>
  </g>`;
}

/** Gradient defs used by stoneHand (skin + stone). */
export function handDefs(p, o) {
  const sc = o.stoneColor === 'white'
    ? [[0, '#ffffff'], [0.6, '#ece8df'], [1, '#bdb6a8']]
    : [[0, '#6a6d72'], [0.35, '#2a2c30'], [1, '#050506']];
  return lg(`${p}hand`, 0, 0, 1, 1, [[0, o.light || o.skin], [0.55, o.skin], [1, o.shade]])
    + lg(`${p}handShade`, 0, 0, 1, 1, [[0, o.skin], [1, o.dark || o.shade]])
    + rg(`${p}stone`, 0.35, 0.3, 0.75, sc)
    + lg(`${p}claw`, 0, 0, 0, 1, [[0, '#fff3c0'], [0.5, '#d9a93f'], [1, '#7a5212']]);
}

/** Softly shaded ear (head-local). side -1 = screen-left. */
export function ear(cx, cy, s, side, skin, shade, line) {
  const k = side;
  return `<g transform="translate(${cx} ${cy}) scale(${k * s} ${s})">
    <path d="M0 -22C8 -30 20 -26 21 -12C22 0 16 14 6 22C2 25 -2 22 0 16" fill="${skin}" stroke="${line}" stroke-width="1.6"/>
    <path d="M4 -14C11 -18 16 -12 15 -4C14 4 10 10 6 12" fill="none" stroke="${shade}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M5 -4C8 -6 10 -2 8 3" fill="none" stroke="${line}" stroke-width="1" opacity="0.6"/>
  </g>`;
}

// ---------------------------------------------------------------------------
// Dynamic facial features (eyes, brows, mouth) – geometry generators.
// ---------------------------------------------------------------------------

function cubicPt(a, c1, c2, b, t) {
  const u = 1 - t;
  return [
    u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0],
    u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1],
  ];
}
const P2 = (p) => `${r1(p[0])} ${r1(p[1])}`;

/**
 * Eye geometry for the current openness/squint.
 * @returns {{open:string, upper:string, lid:string, crease:string, lower:string, shadow:string, iris:[number,number]}}
 */
export function eyeGeom(e, side, st) {
  const { cx, cy, w, h } = e;
  const slant = e.slant || 0;
  const open = clamp(st.open, 0, 1.4);
  const sq = clamp(st.squint, 0, 1.2);
  const I = [cx - side * w / 2, cy + h * 0.1];
  const O = [cx + side * w / 2, cy - slant];
  const lowY = cy + (h * 0.42 * (1 - sq) - h * 0.55 * sq) / 0.75;
  const hi = cy - (h / 0.75) - slant * 0.5;
  const upY = lerp(lowY, hi, open);
  const u1 = [I[0] + side * w * 0.18, upY + h * 0.15 * open];
  const u2 = [O[0] - side * w * 0.3, upY - slant * 0.3];
  const l1 = [O[0] - side * w * 0.25, lowY];
  const l2 = [I[0] + side * w * 0.22, lowY];
  const openD = `M${P2(I)}C${P2(u1)} ${P2(u2)} ${P2(O)}C${P2(l1)} ${P2(l2)} ${P2(I)}Z`;
  const upper = `M${P2(I)}C${P2(u1)} ${P2(u2)} ${P2(O)}`;
  // Brush lid with outer wing.
  const lw = e.lid || 4;
  const N = 12;
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const pt = cubicPt(I, u1, u2, O, t);
    const th = lerp(lw * 0.25, lw, Math.pow(t, 0.7));
    bot.push(pt);
    top.push([pt[0], pt[1] - th]);
  }
  const wing = [O[0] + side * w * (e.wing ?? 0.12), O[1] - h * 0.12 - lw * 0.6];
  let lid = `M${P2(bot[0])}`;
  for (let i = 1; i <= N; i++) lid += `L${P2(bot[i])}`;
  lid += `L${P2([O[0] + side * w * 0.03, O[1] + lw * 0.25])}L${P2(wing)}`;
  for (let i = N; i >= 0; i--) lid += `L${P2(top[i])}`;
  lid += 'Z';
  // Lashes.
  let lash = '';
  const nl = e.lashes || 0;
  for (let i = 0; i < nl; i++) {
    const t = 0.55 + (i / Math.max(1, nl - 1)) * 0.42;
    const pt = cubicPt(I, u1, u2, O, t);
    const len = (e.lashLen || 7) * (0.6 + t * 0.5);
    const ang = -Math.PI / 2 + side * (0.4 + t * 0.9);
    lash += brushD([[pt[0], pt[1] - lw * 0.6], [pt[0] + Math.cos(ang) * len * 0.6, pt[1] - lw * 0.6 + Math.sin(ang) * len * 0.6], [pt[0] + Math.cos(ang + side * 0.3) * len, pt[1] - lw * 0.6 + Math.sin(ang + side * 0.3) * len]], 2.2, { a: 1, b: 0.1, peak: 0.1, seg: 3 });
  }
  // Crease (double eyelid).
  let crease = '';
  if (e.crease !== false) {
    const off = h * (0.35 + 0.25 * open) + lw;
    const pts = [];
    for (let i = 3; i <= 11; i += 2) {
      const pt = cubicPt(I, u1, u2, O, i / 12);
      pts.push([pt[0], pt[1] - off * (0.55 + 0.45 * Math.sin((i / 12) * Math.PI))]);
    }
    crease = brushD(pts, e.creaseW || 1.6, { a: 0.2, b: 0.4, peak: 0.6, seg: 4 });
  }
  // Lower lid line (outer two thirds).
  const lp = [];
  for (let i = 2; i <= 8; i++) lp.push(cubicPt(O, l1, l2, I, 1 - i / 8 * 0.9 + 0.0));
  const lower = brushD([cubicPt(O, l1, l2, I, 0.05), cubicPt(O, l1, l2, I, 0.3), cubicPt(O, l1, l2, I, 0.6)], e.lowerW || 1.4, { a: 0.8, b: 0.05, peak: 0.2, seg: 4 });
  const shadow = upper;
  return { open: openD, upper, lid: lid + lash, crease, lower, shadow, openAmt: open };
}

/** Brow geometry: tapered shape, thick at the inner end. */
export function browGeom(b, side, st) {
  const { cx, cy, w } = b;
  const lift = st.lift * (b.range || 8);
  const tilt = st.tilt * (b.range || 8);
  const arch = (b.arch ?? 4) + st.arch * 3;
  const inner = [cx - side * w / 2, cy - lift - tilt];
  const outer = [cx + side * w / 2, cy - lift * 0.7 + tilt * 0.4 + (b.drop || 0)];
  const mid = [cx + side * w * 0.08, (inner[1] + outer[1]) / 2 - arch];
  const pts = [inner, mid, outer];
  if (b.tail) pts.push([outer[0] + side * b.tail * 0.4, outer[1] + b.tail * 0.6 + st.lift * -1.5], [outer[0] + side * b.tail * 0.55, outer[1] + b.tail * 1.2 - st.lift * 2]);
  return brushD(pts, b.thick || 7, { a: b.a ?? 0.75, b: b.b ?? 0.08, peak: b.peak ?? 0.2, seg: 8 });
}

/** Mouth geometry. */
export function mouthGeom(m, st) {
  const { cx, cy } = m;
  const w = m.w * st.wide;
  const sm = st.smile;
  const op = clamp(st.open, 0, 1.2);
  const asy = st.asym || 0;
  const cl = [cx - w / 2, cy - sm * m.w * 0.16 + asy * m.w * 0.1];
  const cr = [cx + w / 2, cy - sm * m.w * 0.16 - asy * m.w * 0.12];
  const upY = cy - op * m.w * 0.06 + sm * m.w * 0.06;
  const loY = cy + op * m.w * (m.drop || 0.5) + sm * m.w * 0.12 * (1 + op);
  const u1 = [cx - w * 0.2, upY];
  const u2 = [cx + w * 0.2, upY];
  const d1 = [cx + w * 0.22, loY];
  const d2 = [cx - w * 0.22, loY];
  const line = `M${P2(cl)}C${P2(u1)} ${P2(u2)} ${P2(cr)}`;
  const inner = `M${P2(cl)}C${P2(u1)} ${P2(u2)} ${P2(cr)}C${P2(d1)} ${P2(d2)} ${P2(cl)}Z`;
  // Lip line brush (heavier at the corners for an ink look).
  const lip = brushD([cl, cubicPt(cl, u1, u2, cr, 0.25), cubicPt(cl, u1, u2, cr, 0.5), cubicPt(cl, u1, u2, cr, 0.75), cr], m.lineW || 2.6, { a: 0.9, b: 0.9, peak: 0.5, seg: 4 })
    ;
  // Teeth strip under the upper lip.
  const tt = Math.min(op * m.w * 0.22, m.w * 0.12);
  const teeth = op > 0.06 && m.teeth !== false
    ? `M${P2([cl[0] + w * 0.12, cl[1] + 1])}C${P2([u1[0], u1[1] + 1])} ${P2([u2[0], u2[1] + 1])} ${P2([cr[0] - w * 0.12, cr[1] + 1])}L${P2([cr[0] - w * 0.16, cr[1] + tt])}C${P2([u2[0], u2[1] + tt * 1.25])} ${P2([u1[0], u1[1] + tt * 1.25])} ${P2([cl[0] + w * 0.16, cl[1] + tt])}Z`
    : '';
  const tongue = op > 0.15 ? `M${P2([cx - w * 0.28, loY - 1])}C${P2([cx - w * 0.2, loY - op * m.w * 0.22])} ${P2([cx + w * 0.2, loY - op * m.w * 0.22])} ${P2([cx + w * 0.28, loY - 1])}Z` : '';
  // Lips (shape around the opening).
  const lh = m.lipH || 0;
  let upperLip = '';
  let lowerLip = '';
  if (lh) {
    const bow = m.bow ?? 0.5;
    upperLip = `M${P2(cl)}C${P2([cx - w * 0.3, cl[1] - lh * 0.6])} ${P2([cx - w * 0.15, upY - lh * 1.15])} ${P2([cx - w * 0.07, upY - lh])}Q${P2([cx, upY - lh * (1 - bow * 0.5)])} ${P2([cx + w * 0.07, upY - lh])}C${P2([cx + w * 0.15, upY - lh * 1.15])} ${P2([cx + w * 0.3, cr[1] - lh * 0.6])} ${P2(cr)}C${P2(u2)} ${P2(u1)} ${P2(cl)}Z`;
    const lb = Math.max(loY, cy) + lh * 1.35;
    const lo = op > 0.03 ? [d1, d2] : [u2, u1];
    lowerLip = `M${P2(cl)}C${P2(lo[1])} ${P2(lo[0])} ${P2(cr)}C${P2([cx + w * 0.3, lb])} ${P2([cx - w * 0.3, lb])} ${P2(cl)}Z`;
  }
  const lowerShade = `M${P2([cx - w * 0.18, loY + (lh ? lh * 1.6 : m.w * 0.16)])}Q${P2([cx, loY + (lh ? lh * 2.1 : m.w * 0.24)])} ${P2([cx + w * 0.18, loY + (lh ? lh * 1.6 : m.w * 0.16)])}`;
  return { line, inner, lip, teeth, tongue, upperLip, lowerLip, lowerShade, open: op, cl, cr };
}

/** Closed smooth outline symmetric about x = cx from the left half (top → bottom, both on the axis). */
export function sym(left, cx = 400, tension = 1) {
  const right = left.slice(1, -1).reverse().map(([x, y]) => [2 * cx - x, y]);
  return smooth([...left, ...right], true, tension);
}

/** Mirrors a list of points about x = cx. */
export const mirror = (pts, cx = 400) => pts.map(([x, y]) => [2 * cx - x, y]);

/**
 * Standard skin / eye gradients.
 * @param {string} p prefix
 * @param {{light:string,base:string,shade:string,dark:string,iris:[string,string],white?:string,blush?:string}} s
 */
export function skinDefs(p, s) {
  return rg(`${p}skin`, 0.42, 0.42, 0.68, [[0, s.light], [0.55, s.base], [1, s.shade]], false, 0.38, 0.36)
    + lg(`${p}skinV`, 0, 0, 0, 1, [[0, s.shade], [0.35, s.base], [1, s.light]])
    + lg(`${p}neck`, 0, 0, 0, 1, [[0, s.dark], [0.45, s.shade], [1, s.base]])
    + lg(`${p}skinL`, 0, 0, 1, 0, [[0, s.light], [0.6, s.base], [1, s.shade]])
    + rg(`${p}eyeWhite`, 0.5, 0.65, 0.7, [[0, s.white || '#fbf7ef'], [0.75, s.white || '#f1e9dc'], [1, '#c9b7a4']])
    + rg(`${p}iris`, 0.5, 0.62, 0.62, [[0, s.iris[0]], [0.65, s.iris[1]], [1, s.iris[2] || '#120a06']])
    + rg(`${p}blushG`, 0.5, 0.5, 0.5, [[0, s.blush || '#e8706a', 0.55], [1, s.blush || '#e8706a', 0]])
    + rg(`${p}shadowG`, 0.5, 0.5, 0.5, [[0, '#000', 0.45], [1, '#000', 0]])
    + rg(`${p}shadeG`, 0.5, 0.5, 0.5, [[0, s.dark, 0.55], [0.6, s.dark, 0.22], [1, s.dark, 0]])
    + rg(`${p}lightG`, 0.5, 0.5, 0.5, [[0, '#fff', 0.5], [1, '#fff', 0]])
    + lg(`${p}fadeD`, 0, 0, 0, 1, [[0, s.dark, 0.6], [1, s.dark, 0]]);
}

/** Cast shadow on the ground. */
export const groundShadow = (p, cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${p}shadowG)"/>`;

/** A family crest: three tomoe commas in a ring. */
export function mitsudomoe(cx, cy, rr, fill, ring) {
  const k = rr / 20;
  let s = `<g transform="translate(${cx} ${cy}) scale(${k})"><circle r="20" fill="${ring}"/><circle r="17.5" fill="${fill}"/>`;
  for (let i = 0; i < 3; i++) s += `<path transform="rotate(${i * 120})" d="M0 -12.5a5.6 5.6 0 1 1 -0.1 0zM5 -9C8 -2 4 6 -6 9C1 4 3 -2 0.3 -7Z" fill="${ring}"/>`;
  return s + '</g>';
}

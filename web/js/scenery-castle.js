// Grandmaster Go – scenery: Japanese castle at dusk (城).
import { rng, n, poly, smooth, ridge, blob, cloud, lin, rad, growTree, roofPath, blurFilter, W, H } from './scenery-lib.js';
import { toro } from './scenery-garden.js';
import { Birds, Motes, Fireworks, Ripples } from './scenery-fx.js';

const WATER = 812;

/** One tier of the keep: walls, windows, roof, optional gable. */
function tier(P, cx, base, w, h, { gable = null, roofH = 46, lift = 18, lit = [], winRow = true, board = true } = {}) {
  let s = '';
  const x0 = cx - w / 2;
  s += `<rect x="${n(x0)}" y="${n(base - h)}" width="${n(w)}" height="${n(h)}" fill="url(#${P}-plaster)"/>`;
  if (board) s += `<rect x="${n(x0)}" y="${n(base - h * 0.42)}" width="${n(w)}" height="${n(h * 0.42)}" fill="url(#${P}-board)"/>`;
  if (board) for (let x = x0 + 8; x < x0 + w; x += 9) s += `<path d="M${n(x)} ${n(base - h * 0.42)}v${n(h * 0.42)}" stroke="#14161c" stroke-width="1" opacity="0.6"/>`;
  if (winRow) {
    const nw = Math.max(2, Math.floor(w / 58));
    for (let i = 0; i < nw; i++) {
      const wx = x0 + ((i + 0.5) * w) / nw - 13, wy = base - h * (board ? 0.82 : 0.7);
      const on = lit.includes(i);
      s += `<rect x="${n(wx)}" y="${n(wy)}" width="26" height="${n(h * 0.3)}" fill="${on ? `url(#${P}-win)` : '#2a2430'}"/>`;
      for (let k = 1; k < 4; k++) s += `<path d="M${n(wx + k * 6.5)} ${n(wy)}v${n(h * 0.3)}" stroke="#3a2e2a" stroke-width="1.6"/>`;
    }
  }
  // roof
  const { body, eave, L, R } = roofPath(cx, base - h, w + 96, roofH, { lift, ridgeW: 0.62, lip: 9, sag: 0.3 });
  s += `<path d="${body}" fill="url(#${P}-roof)"/>`;
  s += `<path d="${eave}" fill="#1b1d24"/>`;
  s += `<path d="${eave}" fill="none" stroke="#f0a060" stroke-width="1.4" opacity="0.35"/>`;
  // ridge highlight (rim light from the sunset)
  s += `<path d="M${n(L[0])} ${n(L[1])}Q${n(cx - w * 0.45)} ${n(base - h - roofH * 0.25)} ${n(cx - (w + 70) * 0.36)} ${n(base - h - roofH)}" stroke="#ffb070" stroke-width="2" fill="none" opacity="0.6"/>`;
  if (gable === 'chidori') {
    const gw = w * 0.36, gy = base - h - roofH * 0.15;
    s += `<path d="M${n(cx - gw / 2)} ${n(gy)}L${n(cx)} ${n(gy - roofH * 1.1)}L${n(cx + gw / 2)} ${n(gy)}Z" fill="url(#${P}-plaster)"/>`;
    s += `<path d="M${n(cx - gw / 2 - 12)} ${n(gy + 6)}Q${n(cx - gw * 0.25)} ${n(gy - roofH * 0.45)} ${n(cx)} ${n(gy - roofH * 1.2)}Q${n(cx + gw * 0.25)} ${n(gy - roofH * 0.45)} ${n(cx + gw / 2 + 12)} ${n(gy + 6)}" stroke="#23252d" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    s += `<path d="M${n(cx - 6)} ${n(gy - roofH * 0.75)}h12v10h-12z" fill="#d9a83a"/>`;
  } else if (gable === 'kara') {
    const gw = w * 0.4, gy = base - h + 2;
    s += `<path d="M${n(cx - gw / 2)} ${n(gy)}Q${n(cx - gw * 0.3)} ${n(gy - 4)} ${n(cx - gw * 0.18)} ${n(gy - roofH * 0.75)}Q${n(cx)} ${n(gy - roofH * 1.05)} ${n(cx + gw * 0.18)} ${n(gy - roofH * 0.75)}Q${n(cx + gw * 0.3)} ${n(gy - 4)} ${n(cx + gw / 2)} ${n(gy)}Z" fill="#23252d"/>`;
    s += `<path d="M${n(cx - gw * 0.3)} ${n(gy - 4)}Q${n(cx)} ${n(gy - roofH * 0.8)} ${n(cx + gw * 0.3)} ${n(gy - 4)}Z" fill="url(#${P}-plaster)"/>`;
    s += `<circle cx="${n(cx)}" cy="${n(gy - roofH * 0.35)}" r="5" fill="#d9a83a"/>`;
  }
  return s;
}

function shachihoko(x, y, k, flip, P) {
  // golden tiger-carp ornament on the ridge
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(k * flip)} ${n(k)})">
    <path d="M0 0 Q-4 -18 6 -30 Q2 -40 10 -48 Q14 -38 12 -32 Q24 -24 18 -8 Q14 2 0 0Z" fill="url(#${P}-shachi)"/>
    <path d="M10 -48 Q20 -54 24 -44 Q18 -46 14 -40Z" fill="#f6d77a"/>
    <path d="M4 -10 Q10 -16 14 -10 M2 -18 Q8 -24 13 -19" stroke="#8a5a14" stroke-width="1.2" fill="none"/>
    <circle cx="14" cy="-29" r="1.6" fill="#3a2410"/>
  </g>`;
}

function pine(r, P, x, y, { angle = -Math.PI / 2 + 0.5, len = 260, width = 60, depth = 6, scale = 1 } = {}) {
  const t = growTree(r, { x, y, angle, len, width, depth, spread: 0.85, decay: 0.7, wobble: 0.6, gravity: 0.9, forks: [2, 3], minLen: 18 });
  let br = '', pads = '';
  for (const b of t.branches) br += `<path d="${b.d}" fill="${b.depth > 3 ? `url(#${P}-pbark)` : '#24160f'}"/>`;
  for (const [tx, ty] of t.tips) {
    const w = r.range(60, 110) * scale, h = w * r.range(0.28, 0.38);
    const cx = tx + r.gauss() * 10, cy = ty + 4;
    pads += `<path d="${cloud(r, cx - w * 0.55, cy + h * 0.35, w * 1.1, h * 1.25, 6)}" fill="#0b120e"/>`;
    pads += `<path d="${cloud(r, cx - w * 0.5, cy + h * 0.2, w, h * 1.1, 6)}" fill="url(#${P}-needles)"/>`;
    for (let i = 0; i < 12; i++) {
      const px = cx + r.range(-w * 0.42, w * 0.42), py = cy - h * r.range(-0.1, 0.55);
      pads += `<path d="M${n(px - 7)} ${n(py + 4)}l7 -8l7 8M${n(px - 4)} ${n(py + 6)}l4 -5l4 5" stroke="${r.pick(['#3b5440', '#2c4232', '#4a6a4a'])}" stroke-width="1.1" fill="none" opacity="0.8"/>`;
    }
    // sunset rim light on top edge
    pads += `<path d="M${n(cx - w * 0.38)} ${n(cy - h * 0.3)}Q${n(cx - w * 0.1)} ${n(cy - h * 0.95)} ${n(cx + w * 0.25)} ${n(cy - h * 0.6)}" stroke="#f0a060" stroke-width="2.2" fill="none" opacity="0.5" stroke-linecap="round"/>`;
  }
  return br + pads;
}

function stripes(r) {
  let s = '';
  for (let y = WATER; y < H + 20;) {
    const gap = 1 + (y - WATER) / 70;
    const h = r.range(3, 9) * (1 + (y - WATER) / 160);
    let x = -60;
    while (x < W + 60) {
      const w = r.range(120, 700);
      s += `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="#fff" opacity="${n(r.range(0.6, 1))}"/>`;
      x += w + r.range(4, 40);
    }
    y += h + gap * r.range(0.5, 1.6);
  }
  return s;
}

/** Keep, turret, walls and stone bases. */
function castle(P, r, kx, btop, wtop, sfx) {
  let s = '';
  const bx0 = kx - 300, bx1 = kx + 300;
  const base = `M${bx0} ${WATER}Q${bx0 + 60} ${WATER - 50} ${bx0 + 66} ${btop}L${bx1 - 66} ${btop}Q${bx1 - 60} ${WATER - 50} ${bx1} ${WATER}Z`;
  s += `<path d="${base}" fill="url(#${P}-stone)"/>`;
  let stones = '';
  for (let y = btop + 6; y < WATER; y += 14) {
    const u = (y - btop) / (WATER - btop);
    const inset = 66 - 66 * Math.pow(u, 2.2);
    for (let x = bx0 + inset + r.range(-10, 0); x < bx1 - inset; x += r.range(22, 40)) {
      const w = r.range(18, 34);
      stones += `<rect x="${n(x)}" y="${n(y - 12)}" width="${n(w)}" height="12" rx="3" fill="${r.pick(['#8a7480', '#6e5a68', '#7a6470', '#5e4c5c'])}" opacity="0.55"/>`;
      stones += `<path d="M${n(x)} ${n(y)}h${n(w)}" stroke="#241c28" stroke-width="1.5" opacity="0.6"/>`;
    }
  }
  s += `<clipPath id="${P}-bc${sfx}"><path d="${base}"/></clipPath><g clip-path="url(#${P}-bc${sfx})">${stones}<rect x="${bx0}" y="${btop}" width="${bx1 - bx0}" height="${WATER - btop}" fill="url(#${P}-stlit)"/></g>`;
  // side wall + turret on the left
  const wx0 = 820;
  const wallBase = `M${wx0} ${WATER}Q${wx0 + 30} ${WATER - 40} ${wx0 + 40} ${wtop}L${bx0 + 30} ${wtop}L${bx0 + 30} ${WATER}Z`;
  s += `<path d="${wallBase}" fill="url(#${P}-stone)"/>`;
  for (let y = wtop + 12; y < WATER; y += 13) for (let x = wx0 + 40 + r.range(-8, 0); x < bx0 + 30; x += r.range(22, 38)) s += `<path d="M${n(x)} ${n(y)}h${n(r.range(16, 30))}" stroke="#241c28" stroke-width="1.4" opacity="0.5"/>`;
  s += `<rect x="${wx0 + 40}" y="${wtop - 46}" width="${bx0 - wx0}" height="46" fill="url(#${P}-dobei)"/>`;
  for (let x = wx0 + 70; x < bx0; x += 60) s += `<rect x="${x}" y="${wtop - 30}" width="9" height="9" fill="#2a2430"/>`;
  s += `<path d="M${wx0 + 30} ${wtop - 44}L${bx0 + 40} ${wtop - 44}L${bx0 + 30} ${wtop - 62}L${wx0 + 40} ${wtop - 62}Z" fill="#2a2b34"/>`;
  s += tier(P, 980, wtop, 150, 60, { roofH: 40, lift: 16, lit: [1] });
  s += tier(P, 980, wtop - 82, 100, 46, { roofH: 40, lift: 16, gable: 'chidori' });
  // keep (tenshu)
  const tiers = [
    { w: 470, h: 84, roofH: 62, lift: 30, lit: [2, 5] },
    { w: 380, h: 72, roofH: 56, lift: 28, gable: 'chidori', lit: [1, 4] },
    { w: 300, h: 64, roofH: 52, lift: 26, gable: 'kara', lit: [3], board: false },
    { w: 228, h: 58, roofH: 50, lift: 24, gable: 'chidori', lit: [1], board: false },
    { w: 160, h: 62, roofH: 66, lift: 30, lit: [0, 1], board: false, top: true },
  ];
  let b = btop;
  for (const t of tiers) {
    if (t.top) {
      s += `<rect x="${kx - 104}" y="${b - 6}" width="208" height="8" fill="#1f2028"/>`;
      for (let x = kx - 100; x <= kx + 100; x += 12) s += `<path d="M${x} ${b - 6}v-12" stroke="#1f2028" stroke-width="2"/>`;
      s += `<path d="M${kx - 104} ${b - 18}h208" stroke="#1f2028" stroke-width="3"/>`;
      b -= 18;
    }
    s += tier(P, kx, b, t.w, t.h, t);
    b = b - t.h - t.roofH * 0.62;
  }
  const ry = b + 66 * 0.62 - 66 + 4;
  s += `<rect x="${kx - 64}" y="${ry - 6}" width="128" height="10" rx="3" fill="#1f2028"/>`;
  s += shachihoko(kx - 60, ry, 1.1, -1, P) + shachihoko(kx + 60, ry, 1.1, 1, P);
  return s;
}

/** Builds the castle scene spec. */
export function build({ uid }) {
  const P = uid + 'ca';
  const r = rng(1603);
  // ---------- sky ----------
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#191736'], [0.22, '#3b2a5a'], [0.42, '#7d3a68'], [0.58, '#c9566a'], [0.7, '#ee8a52'], [0.8, '#f8b45e'], [1, '#ffd889']])}
    ${rad(`${P}-sunglow`, [[0, '#fff3c0', 1], [0.12, '#ffd27a', 0.85], [0.4, '#ff9a52', 0.35], [1, '#ff7040', 0]])}
    ${rad(`${P}-sun`, [[0, '#fffbe6'], [0.7, '#ffe7a0'], [1, '#ffc060']])}
    ${lin(`${P}-cl`, [[0, '#4a2a55'], [0.65, '#7a3a60'], [1, '#f0905a']])}
    ${lin(`${P}-cl2`, [[0, '#6a3460'], [1, '#ffb070']])}
    ${lin(`${P}-m1`, [[0, '#6a3f6e'], [1, '#c76a60']])}
    ${lin(`${P}-m2`, [[0, '#3f2a4e'], [1, '#7a4050']])}
    ${blurFilter(`${P}-b4`, 4)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  // a few early stars
  for (let i = 0; i < 60; i++) sky += `<circle cx="${n(r.range(0, W))}" cy="${n(r.range(0, 220))}" r="${n(r.range(0.5, 1.6))}" fill="#fff" opacity="${n(r.range(0.2, 0.7))}"/>`;
  sky += `<ellipse cx="560" cy="640" rx="900" ry="520" fill="url(#${P}-sunglow)"/>`;
  sky += `<circle cx="560" cy="640" r="118" fill="url(#${P}-sun)"/>`;
  // banded clouds lit from below
  let cl = '';
  for (let i = 0; i < 16; i++) {
    const y = r.range(120, 560), w = r.range(300, 760), x = r.range(-200, 1900);
    const h = r.range(18, 40);
    cl += `<path d="${cloud(r, x, y, w, h, 9)}" fill="url(#${P}-${y > 400 ? 'cl2' : 'cl'})" opacity="${n(r.range(0.7, 0.95))}"/>`;
  }
  sky += `<g filter="url(#${P}-b4)">${cl}</g>`;
  sky += `<path d="${ridge(r, { y: 640, amp: 80, rough: 0.55, bottom: 900 })}" fill="url(#${P}-m1)" opacity="0.85"/>`;
  sky += `<path d="${ridge(r, { y: 700, amp: 50, rough: 0.5, bottom: 900 })}" fill="url(#${P}-m2)"/>`;

  // ---------- castle, walls, far town ----------
  let mid = `<defs>
    ${lin(`${P}-plaster`, [[0, '#f6dccb'], [0.55, '#dcc2bf'], [1, '#9a8296']], 0, 0, 1, 0)}
    ${lin(`${P}-board`, [[0, '#2a2c36'], [1, '#1a1b22']])}
    ${lin(`${P}-roof`, [[0, '#4a4b58'], [0.6, '#30313c'], [1, '#1f2028']])}
    ${lin(`${P}-stone`, [[0, '#8a7a78'], [0.5, '#6a5a60'], [1, '#3e3442']], 0, 0, 1, 0)}
    ${rad(`${P}-win`, [[0, '#fff0b8'], [0.6, '#ffb54a'], [1, '#d4762a']])}
    ${lin(`${P}-shachi`, [[0, '#fff0a0'], [0.5, '#e8b640'], [1, '#a8741c']])}
    ${lin(`${P}-stlit`, [[0, '#ff9a5a', 0.28], [0.5, '#ff9a5a', 0], [1, '#1a1020', 0.35]], 0, 0, 1, 0)}
    ${lin(`${P}-dobei`, [[0, '#efe5d8'], [1, '#c9b9b0']])}
  </defs>`;
  // far town / forest line
  let town = '';
  for (let i = 0; i < 80; i++) {
    const x = r.range(-40, 1960), y = r.range(720, 760);
    town += `<path d="${blob(r, x, y, r.range(26, 60), r.range(14, 30), 8, 0.25)}" fill="${r.pick(['#2d2238', '#33263e', '#281e32'])}"/>`;
  }
  for (let i = 0; i < 18; i++) {
    const x = r.range(0, 1100), y = r.range(735, 770), w = r.range(30, 60);
    town += `<path d="M${n(x - w / 2)} ${n(y)}L${n(x - w * 0.4)} ${n(y - 14)}L${n(x + w * 0.4)} ${n(y - 14)}L${n(x + w / 2)} ${n(y)}Z" fill="#251b2e"/><rect x="${n(x - w * 0.35)}" y="${n(y)}" width="${n(w * 0.7)}" height="16" fill="#2b2034"/>`;
    if (r() < 0.6) town += `<rect x="${n(x - 3)}" y="${n(y + 4)}" width="6" height="6" fill="#ffb054" opacity="0.85"/>`;
  }
  mid += town;
  mid += `<rect x="-40" y="${WATER - 50}" width="${W + 80}" height="60" fill="#251c2c"/>`;
  const kx = 1560, btop = 640, wtop = 700;
  mid += castle(P, rng(5), kx, btop, wtop, '');
  // a small pine on the stone base
  mid += pine(r, P, 1830, 650, { angle: -Math.PI / 2 - 0.3, len: 110, width: 18, depth: 4, scale: 0.6 }).replace(/url\(#[^)]*-pbark\)/g, '#24160f').replace(/url\(#[^)]*-needles\)/g, '#203024');

  // ---------- moat (water + reflection) ----------
  let water = `<defs>
    ${lin(`${P}-water`, [[0, '#f2a060'], [0.15, '#b2566a'], [0.55, '#4a2c55'], [1, '#1b1630']])}
    ${lin(`${P}-wfade`, [[0, '#fff', 0.85], [1, '#fff', 0.1]])}
    <mask id="${P}-wm"><rect x="-50" y="${WATER}" width="${W + 100}" height="300" fill="url(#${P}-wfade)"/></mask>
    <mask id="${P}-wm2">${stripes(r)}</mask>
    ${blurFilter(`${P}-wb`, 2.5)}
  </defs>`;
  water += `<rect x="-50" y="${WATER}" width="${W + 100}" height="${H - WATER + 50}" fill="url(#${P}-water)"/>`;
  water += `<g mask="url(#${P}-wm)"><g mask="url(#${P}-wm2)"><g transform="translate(0 ${WATER * 2}) scale(1 -1)" filter="url(#${P}-wb)" opacity="0.9">${castle(P, rng(5), kx, btop, wtop, 'r')}</g></g></g>`;
  // sun reflection column
  water += `<ellipse cx="560" cy="${WATER + 6}" rx="190" ry="10" fill="#ffd98a" opacity="0.55"/>`;

  // ---------- foreground: bank, pine, lanterns ----------
  let near = `<defs>
    ${lin(`${P}-pbark`, [[0, '#1a110c'], [0.5, '#3a2618'], [1, '#160e09']], 0, 0, 1, 0)}
    ${lin(`${P}-needles`, [[0, '#2a3f30'], [1, '#101a14']])}
    ${lin(`${P}-bank`, [[0, '#2a2030'], [1, '#120e16']])}
    ${lin(`${P}n-stone`, [[0, '#7a6a70'], [0.55, '#4a3e4a'], [1, '#2a2230']], 0, 0, 1, 0.3)}
    ${lin(`${P}n-roof`, [[0, '#6a5a64'], [1, '#2e2632']])}
    ${rad(`${P}n-fire`, [[0, '#fff2c4'], [0.5, '#ffb84a'], [1, '#d4762a']])}
  </defs>`;
  near += `<path d="M-40 900 Q 300 870 560 930 Q 700 960 760 1100 L -40 1100Z" fill="url(#${P}-bank)"/>`;
  near += `<path d="M1700 1100 Q 1760 990 1960 960 L1960 1100Z" fill="url(#${P}-bank)"/>`;
  // reeds
  for (let i = 0; i < 70; i++) {
    const x = r.pick([r.range(-20, 700), r.range(1720, 1960)]), y = x < 800 ? 900 + (x / 760) * 60 + r.range(0, 40) : 1000 + r.range(0, 40);
    const h = r.range(50, 130), lean = r.range(-20, 25);
    near += `<path d="M${n(x)} ${n(y)}Q${n(x + lean * 0.4)} ${n(y - h * 0.6)} ${n(x + lean)} ${n(y - h)}" stroke="${r.pick(['#1a1420', '#241a28', '#2e2030'])}" stroke-width="${n(r.range(1.5, 3))}" fill="none"/>`;
    if (r() < 0.2) near += `<ellipse cx="${n(x + lean)}" cy="${n(y - h)}" rx="2.4" ry="8" fill="#3a2418"/>`;
  }
  near += toro(560, 935, 0.62, P + 'n');
  near += toro(1840, 1000, 0.5, P + 'n');
  near += pine(r, P, 60, 1110, { angle: -Math.PI / 2 + 0.55, len: 280, width: 78, depth: 6 });

  const glowMarkup = (id, rx, ry) => `<defs>${rad(id, [[0, '#ffcf70', 0.9], [0.4, '#ffa040', 0.35], [1, '#ff8a30', 0]])}</defs><ellipse cx="${rx}" cy="${ry}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;

  // ---------- dynamic ----------
  const cranes = new Birds({ count: 5, color: '#20142a', y: [160, 380], size: [16, 24], speed: [55, 80], dir: 1, seed: 17, kind: 'crane' });
  cranes.flock(5, 300, 300);
  const birds = new Birds({ count: 9, color: '#2a1a30', y: [80, 260], size: [6, 10], speed: [70, 100], dir: -1, seed: 5 });
  const flies = new Motes({ count: 40, color: '#d8ff7a', area: { x0: 0, x1: W, y0: 760, y1: 1060 }, size: [5, 10], mode: 'firefly', seed: 21 });
  const sparks = new Motes({ count: 0, color: '#ffd27a', size: [5, 11], mode: 'spark' });
  const fw = new Fireworks();
  const rip = new Ripples('rgba(255,210,150,', 0.22);
  let ripT = 1;
  return {
    bg: '#3b2a5a',
    focus: [1560, 540],
    startTime: 12,
    layers: [
      { depth: 0.05, svg: sky, sprites: [] },
      { depth: 0.08, canvas: 'sky' },
      { depth: 0.25, svg: water },
      { depth: 0.25, svg: mid, sprites: [
        { x: kx - 150, y: btop - 150, w: 300, h: 160, markup: glowMarkup(`${P}-g1`, 150, 80), cls: 'scn-flicker', dur: 4 },
        { x: 920, y: wtop - 70, w: 120, h: 80, markup: glowMarkup(`${P}-g2`, 60, 40), cls: 'scn-flicker', dur: 3.4, delay: 1 },
      ] },
      { depth: 0.3, canvas: 'water', rect: [-50, 790, 2020, 300] },
      { depth: 0.55, svg: near, sprites: [
        { x: 560 - 60, y: 935 - 0.62 * 250 - 30, w: 120, h: 90, markup: glowMarkup(`${P}-g3`, 60, 45), cls: 'scn-flicker', dur: 2.6 },
        { x: 1840 - 50, y: 1000 - 0.5 * 250 - 26, w: 100, h: 76, markup: glowMarkup(`${P}-g4`, 50, 38), cls: 'scn-flicker', dur: 3, delay: 0.7 },
      ] },
      { depth: 0.8, canvas: 'fx' },
    ],
    frame(ctx, t, dt) {
      const s = ctx.sky;
      birds.update(dt, t);
      birds.draw(s, t);
      cranes.update(dt, t);
      if (cranes.bs.length === 0 && Math.random() < 0.002) cranes.flock(5);
      cranes.draw(s, t);
      fw.update(dt);
      fw.draw(s);
      // sun glitter on the moat
      const c = ctx.water;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 46; i++) {
        const row = i / 46;
        const y = WATER + 6 + row * 260;
        const spread = 40 + row * 260;
        const x = 560 + Math.sin(i * 12.9898 + t * (0.3 + (i % 5) * 0.07)) * spread;
        const a = (0.5 + 0.5 * Math.sin(t * 2.3 + i * 1.7)) * (1 - row) * 0.6;
        if (a < 0.03) continue;
        c.strokeStyle = `rgba(255,${190 + Math.round(40 * (1 - row))},120,${a.toFixed(3)})`;
        c.lineWidth = 1.5 + row * 3;
        c.beginPath();
        c.moveTo(x - 10 - row * 30, y);
        c.lineTo(x + 10 + row * 30, y);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      ripT -= dt;
      if (ripT < 0) { rip.add(300 + Math.random() * 1400, WATER + 30 + Math.random() * 220, 40, 3, 2); ripT = 1.2 + Math.random() * 2.5; }
      rip.update(dt);
      rip.draw(c);
      const f = ctx.fx;
      flies.update(dt, t);
      flies.draw(f, t);
      sparks.update(dt, t);
      sparks.draw(f, t);
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') sparks.burst(x, y, 30, 260, '#ffcf70');
      else if (kind === 'atari') rip.add(960, WATER + 120, 120, 2.5, 3);
      else if (kind === 'win') { fw.launch(9, 300, 1700); sparks.burst(960, 420, 60, 380); }
      else if (kind === 'lose') cranes.flock(3, -60, 260);
    },
  };
}

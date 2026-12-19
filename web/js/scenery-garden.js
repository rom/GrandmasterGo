// Grandmaster Go – scenery: Japanese garden in spring (庭 / 桜).
import { rng, n, poly, smooth, ridge, blob, cloud, taper, lin, rad, growTree, flowerSymbol, blurFilter, qpts, W, H } from './scenery-lib.js';
import { Fall, Ripples, petalSprite, Motes } from './scenery-fx.js';

const WATER_Y = 768; // far edge of the pond (screen y)
const PLANE_K = 0.5; // pond plane foreshortening

/** Kasuga-style stone lantern, base centre at (x, y), scale k. */
export function toro(x, y, k, id) {
  const S = (v) => n(v * k);
  const X = (v) => n(x + v * k), Y = (v) => n(y - v * k);
  let s = '';
  s += `<ellipse cx="${n(x)}" cy="${n(y + 4 * k)}" rx="${S(95)}" ry="${S(14)}" fill="#1d2a1c" opacity="0.35"/>`;
  // base (kiso)
  s += `<path d="M${X(-62)} ${Y(0)}L${X(62)} ${Y(0)}L${X(56)} ${Y(18)}L${X(-56)} ${Y(18)}Z" fill="url(#${id}-stone)"/>`;
  s += `<path d="M${X(-50)} ${Y(18)}L${X(50)} ${Y(18)}L${X(40)} ${Y(30)}L${X(-40)} ${Y(30)}Z" fill="url(#${id}-stone)"/>`;
  // pillar (sao)
  s += `<rect x="${X(-21)}" y="${Y(140)}" width="${S(42)}" height="${S(110)}" fill="url(#${id}-stone)"/>`;
  s += `<rect x="${X(-25)}" y="${Y(92)}" width="${S(50)}" height="${S(9)}" rx="${S(3)}" fill="#8d8d84"/>`;
  s += `<rect x="${X(-25)}" y="${Y(98)}" width="${S(50)}" height="${S(3)}" fill="#55564f" opacity="0.6"/>`;
  // platform (chudai)
  s += `<path d="M${X(-30)} ${Y(140)}L${X(30)} ${Y(140)}L${X(58)} ${Y(162)}L${X(-58)} ${Y(162)}Z" fill="url(#${id}-stone)"/>`;
  s += `<rect x="${X(-60)}" y="${Y(170)}" width="${S(120)}" height="${S(9)}" fill="#a3a399"/>`;
  // light box (hibukuro)
  s += `<rect x="${X(-38)}" y="${Y(240)}" width="${S(76)}" height="${S(70)}" fill="url(#${id}-stone)"/>`;
  s += `<rect x="${X(-24)}" y="${Y(228)}" width="${S(48)}" height="${S(44)}" fill="url(#${id}-fire)"/>`;
  s += `<circle cx="${X(0)}" cy="${Y(206)}" r="${S(11)}" fill="#1a1410" opacity="0.55"/>`;
  s += `<path d="M${X(-24)} ${Y(206)}L${X(24)} ${Y(206)}M${X(0)} ${Y(228)}L${X(0)} ${Y(184)}" stroke="#4d4b44" stroke-width="${S(3)}"/>`;
  s += `<rect x="${X(-42)}" y="${Y(246)}" width="${S(84)}" height="${S(8)}" fill="#8c8c83"/>`;
  // roof (kasa) with up-turned corners (warabite)
  s += `<path d="M${X(-92)} ${Y(258)}Q${X(-102)} ${Y(276)} ${X(-88)} ${Y(282)}Q${X(-40)} ${Y(272)} ${X(-14)} ${Y(312)}L${X(14)} ${Y(312)}Q${X(40)} ${Y(272)} ${X(88)} ${Y(282)}Q${X(102)} ${Y(276)} ${X(92)} ${Y(258)}Q${X(0)} ${Y(250)} ${X(-92)} ${Y(258)}Z" fill="url(#${id}-roof)"/>`;
  s += `<path d="M${X(-92)} ${Y(258)}Q${X(0)} ${Y(250)} ${X(92)} ${Y(258)}L${X(90)} ${Y(250)}Q${X(0)} ${Y(242)} ${X(-90)} ${Y(250)}Z" fill="#5d5e57"/>`;
  // jewel (hoju)
  s += `<rect x="${X(-11)}" y="${Y(322)}" width="${S(22)}" height="${S(10)}" fill="#7e7e76"/>`;
  s += `<path d="M${X(0)} ${Y(356)}Q${X(16)} ${Y(338)} ${X(13)} ${Y(330)}Q${X(0)} ${Y(320)} ${X(-13)} ${Y(330)}Q${X(-16)} ${Y(338)} ${X(0)} ${Y(356)}Z" fill="url(#${id}-stone)"/>`;
  // moss
  const r = rng(Math.round(x));
  for (let i = 0; i < 26; i++) {
    const py = r.pick([0, 18, 160, 280, 262, 90, 140]);
    const px = r.range(-55, 55) * (py > 250 ? 1.4 : py > 100 && py < 150 ? 0.35 : 1);
    s += `<ellipse cx="${X(px)}" cy="${Y(py + r.range(-4, 6))}" rx="${S(r.range(3, 9))}" ry="${S(r.range(2, 4))}" fill="${r.pick(['#6f8a49', '#87a05a', '#5b7440'])}" opacity="${n(r.range(0.5, 0.9))}"/>`;
  }
  return s;
}

function bridge(id, x0, x1, base, rise, refl = false) {
  // taiko-bashi: arched vermilion bridge
  const N = 40;
  const arc = (u, off = 0) => [x0 + (x1 - x0) * u, base - rise * Math.sin(Math.PI * u) - off];
  const top = [], bot = [], rail = [], mid = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    top.push(arc(u, 0));
    bot.push(arc(u, -26));
    rail.push(arc(u, 62));
    mid.push(arc(u, 34));
  }
  let s = '';
  // piers
  for (const u of [0.18, 0.36, 0.64, 0.82]) {
    const [px, py] = arc(u, -20);
    s += `<rect x="${n(px - 7)}" y="${n(py)}" width="14" height="${n(base + 30 - py)}" fill="#5a1913"/>`;
    s += `<rect x="${n(px - 7)}" y="${n(py)}" width="5" height="${n(base + 30 - py)}" fill="#8a2a20"/>`;
  }
  // underside arch
  const under = [];
  for (let i = 0; i <= N; i++) { const u = i / N; under.push([x0 + 30 + (x1 - x0 - 60) * u, base + 18 - (rise - 30) * Math.sin(Math.PI * u)]); }
  s += `<path d="${poly([...bot, ...under.reverse()])}" fill="#3a120e" opacity="0.85"/>`;
  // deck beam
  s += `<path d="${poly([...top, ...bot.slice().reverse()])}" fill="url(#${id}-verm)"/>`;
  s += `<path d="${smooth(top)}" stroke="#f08a6a" stroke-width="3" fill="none" opacity="0.8"/>`;
  // deck planks hint
  s += `<path d="${smooth(top.map(([x, y]) => [x, y + 9]))}" stroke="#7d2218" stroke-width="2" fill="none" opacity="0.7"/>`;
  // railing posts
  for (let i = 0; i <= N; i += 4) {
    const [tx, ty] = top[i], [rx, ry] = rail[i];
    const main = i === 0 || i === N || i === 20;
    const w = main ? 13 : 8;
    s += `<rect x="${n(tx - w / 2)}" y="${n(ry - (main ? 18 : 0))}" width="${w}" height="${n(ty - ry + (main ? 18 : 0))}" fill="url(#${id}-verm)"/>`;
    if (main) {
      // giboshi finial
      const fx = tx, fy = ry - 18;
      s += `<path d="M${n(fx - 9)} ${n(fy)}Q${n(fx - 11)} ${n(fy - 14)} ${n(fx)} ${n(fy - 24)}Q${n(fx + 11)} ${n(fy - 14)} ${n(fx + 9)} ${n(fy)}Z" fill="#c9a24a"/>`;
      s += `<path d="M${n(fx)} ${n(fy - 24)}L${n(fx)} ${n(fy - 33)}" stroke="#c9a24a" stroke-width="3"/>`;
      s += `<rect x="${n(fx - 9)}" y="${n(fy - 2)}" width="18" height="5" fill="#a07b30"/>`;
    }
  }
  s += `<path d="${smooth(rail)}" stroke="#a52a20" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  s += `<path d="${smooth(rail)}" stroke="#ef6b4f" stroke-width="2.5" fill="none" opacity="0.8"/>`;
  s += `<path d="${smooth(mid)}" stroke="#a52a20" stroke-width="5" fill="none"/>`;
  if (refl) return s;
  return s;
}

function cherryTree(r, P, { trunk, trunkW = [90, 40], limbs, density = 1 }) {
  let back = '', branches = '', front = '', flowers = '';
  const tips = [];
  const all = [];
  if (trunk) all.push({ d: taper(trunk, trunkW[0], trunkW[1]), depth: 9, pts: trunk, w: trunkW[0] });
  for (const L of limbs) {
    const base = trunk ? trunk[L.at] : L.xy;
    const t = growTree(r, { x: base[0], y: base[1], angle: L.angle, len: L.len, width: L.width, depth: L.depth, spread: L.spread ?? 0.55, decay: 0.74, wobble: 0.32, gravity: L.gravity ?? 0.15, forks: [2, 3], minLen: 16, bias: L.bias ?? 0 });
    all.push(...t.branches);
    tips.push(...t.tips);
  }
  const pinkDark = ['#d88aa3', '#cf7f9a', '#c97894'];
  const pinkLight = ['#fde4ec', '#ffeef3', '#fbd5e0'];
  for (const b of all) {
    const col = b.depth > 4 ? `url(#${P}-bark)` : b.depth > 2 ? '#4a3434' : '#5a3d3f';
    branches += `<path d="${b.d}" fill="${col}"/>`;
    if (b.w > 12) {
      // horizontal lenticel stripes typical for cherry bark
      for (let i = 1; i < b.pts.length - 1; i++) {
        if (r() < 0.5) continue;
        const [px, py] = b.pts[i];
        branches += `<path d="M${n(px - b.w * 0.3)} ${n(py)}l${n(b.w * 0.6)} ${n(r.range(-2, 2))}" stroke="#8a7470" stroke-width="${n(Math.max(1, b.w * 0.05))}" opacity="0.55"/>`;
      }
      branches += `<path d="${smooth(b.pts.map(([x, y]) => [x - b.w * 0.22, y]))}" stroke="#6d5655" stroke-width="${n(b.w * 0.12)}" fill="none" opacity="0.5" stroke-linecap="round"/>`;
    }
  }
  for (const [tx, ty] of tips) back += `<path d="${blob(r, tx + 8, ty + 12, 58 * density, 44 * density, 9, 0.25)}" fill="#dc93ab" opacity="0.5"/>`;
  for (const [tx, ty, d] of tips) {
    const R = (d <= 1 ? r.range(30, 48) : r.range(34, 54)) * density;
    back += `<path d="${blob(r, tx + 8, ty + 10, R * 1.2, R * 0.85, 9, 0.24)}" fill="${r.pick(pinkDark)}" opacity="0.85"/>`;
    for (let i = 0; i < 3; i++) {
      const a = r.range(0, Math.PI * 2), d2 = r.range(R * 0.1, R * 0.6);
      front += `<path d="${blob(r, tx + Math.cos(a) * d2, ty + Math.sin(a) * d2 * 0.7, R * r.range(0.5, 0.75), R * r.range(0.4, 0.6), 8, 0.22)}" fill="url(#${P}-bl)" opacity="${n(r.range(0.85, 1))}"/>`;
    }
    for (let i = 0; i < 1; i++) {
      front += `<path d="${blob(r, tx - R * 0.3 + r.gauss() * R * 0.3, ty - R * 0.35 + r.gauss() * R * 0.2, R * r.range(0.18, 0.32), R * r.range(0.12, 0.22), 7, 0.25)}" fill="${r.pick(pinkLight)}" opacity="0.85"/>`;
    }
    const nf = Math.round(r.range(5, 9) * density);
    for (let i = 0; i < nf; i++) {
      const a = r.range(0, Math.PI * 2), d2 = Math.sqrt(r()) * R * 0.95;
      flowers += `<use href="#${P}-fl${r() < 0.6 ? 'a' : 'b'}" transform="translate(${n(tx + Math.cos(a) * d2)} ${n(ty + Math.sin(a) * d2 * 0.8)}) rotate(${n(r.range(0, 72))}) scale(${n(r.range(0.55, 1.15))})"/>`;
    }
  }
  return { back, branches, front, flowers };
}

function mapleTree(r, P, x, y) {
  const t = growTree(r, { x, y, angle: -Math.PI / 2 - 0.05, len: 165, width: 26, depth: 5, spread: 0.7, decay: 0.72, wobble: 0.4, gravity: 0.5, forks: [2, 3] });
  let s = '';
  const reds = ['#9e2420', '#b3302a', '#c2412f', '#8a1c1c', '#cc5236'];
  for (const [tx, ty] of t.tips) s += `<path d="${blob(r, tx + 4, ty + 6, r.range(26, 40), r.range(18, 28), 9, 0.3)}" fill="#5e1714" opacity="0.85"/>`;
  for (const b of t.branches) s += `<path d="${b.d}" fill="#3b2621"/>`;
  for (const [tx, ty] of t.tips) {
    for (let i = 0; i < 5; i++) s += `<path d="${blob(r, tx + r.gauss() * 20, ty + r.gauss() * 14, r.range(10, 20), r.range(8, 15), 8, 0.3)}" fill="${r.pick(reds)}" opacity="0.92"/>`;
    for (let i = 0; i < 6; i++) s += `<use href="#${P}-mp" transform="translate(${n(tx + r.gauss() * 26)} ${n(ty + r.gauss() * 18 - 6)}) rotate(${n(r.range(-40, 40))}) scale(${n(r.range(0.5, 0.95))})" fill="${r.pick(['#d2553a', '#e0663f', '#b83a2a', '#e98a4e'])}"/>`;
  }
  return s;
}

function pagoda(cx, base, k, color) {
  let s = '';
  let y = base;
  for (let i = 0; i < 5; i++) {
    const w = (150 - i * 18) * k, h = 34 * k;
    s += `<rect x="${n(cx - w * 0.32)}" y="${n(y - h)}" width="${n(w * 0.64)}" height="${n(h)}" fill="${color}"/>`;
    y -= h;
    s += `<path d="M${n(cx - w * 0.62)} ${n(y + 4 * k)}Q${n(cx - w * 0.3)} ${n(y - 2 * k)} ${n(cx - w * 0.2)} ${n(y - 12 * k)}L${n(cx + w * 0.2)} ${n(y - 12 * k)}Q${n(cx + w * 0.3)} ${n(y - 2 * k)} ${n(cx + w * 0.62)} ${n(y + 4 * k)}Z" fill="${color}"/>`;
    y -= 12 * k;
  }
  s += `<rect x="${n(cx - 2.5 * k)}" y="${n(y - 70 * k)}" width="${n(5 * k)}" height="${n(70 * k)}" fill="${color}"/>`;
  for (let i = 0; i < 7; i++) s += `<ellipse cx="${n(cx)}" cy="${n(y - 12 * k - i * 7 * k)}" rx="${n(7 * k)}" ry="${n(1.8 * k)}" fill="${color}"/>`;
  return s;
}

/** Builds the garden scene spec (see scenery.js). */
export function build({ uid }) {
  const P = uid + 'gd';
  const r = rng(20240401);

  // ---------------- sky + mountains ----------------
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#7fa7c4'], [0.35, '#a9c6d6'], [0.62, '#e4e2da'], [0.8, '#f6e4d8'], [1, '#f7e7dc']])}
    ${rad(`${P}-sun`, [[0, '#fffaf0', 0.95], [0.2, '#fff1dc', 0.6], [1, '#ffe7cf', 0]])}
    ${lin(`${P}-m1`, [[0, '#9fb4c7'], [1, '#dfe3e2']])}
    ${lin(`${P}-m2`, [[0, '#8ea6b9'], [1, '#d7ddd9']])}
    ${lin(`${P}-fuji`, [[0, '#8aa2b8'], [0.6, '#b8c7d2'], [1, '#e2e5e1']])}
    ${lin(`${P}-snow`, [[0, '#ffffff'], [1, '#e7eef4']], 0, 0, 1, 1)}
    ${lin(`${P}-haze`, [[0, '#f3ece4', 0], [1, '#f1ebe2', 0.95]])}
    ${blurFilter(`${P}-b8`, 8)}
    ${blurFilter(`${P}-b3`, 3)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  sky += `<ellipse cx="1240" cy="300" rx="520" ry="380" fill="url(#${P}-sun)"/>`;
  // soft cloud streaks
  let clouds = '';
  for (let i = 0; i < 9; i++) {
    const cx = r.range(-100, 1900), cy = r.range(60, 360), w = r.range(260, 520);
    clouds += `<path d="${cloud(r, cx, cy, w, r.range(40, 80), 6)}" fill="#ffffff" opacity="${n(r.range(0.35, 0.6))}"/>`;
  }
  sky += `<g filter="url(#${P}-b8)">${clouds}</g>`;
  // distant ridges
  sky += `<path d="${ridge(r, { y: 520, amp: 70, rough: 0.55 })}" fill="url(#${P}-m1)" opacity="0.65"/>`;
  // Fuji-like volcano
  const fuji = smooth([[980, 640], [1180, 470], [1310, 345], [1352, 318], [1398, 316], [1440, 340], [1560, 450], [1800, 640]]);
  sky += `<path d="${fuji}Z" fill="url(#${P}-fuji)"/>`;
  const snowPts = [[1268, 384], [1310, 345], [1352, 318], [1398, 316], [1440, 340], [1486, 384]];
  const snowEdge = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    snowEdge.push([1486 - u * 218, 384 + (i % 2 ? r.range(20, 52) : r.range(0, 14))]);
  }
  sky += `<path d="${smooth(snowPts)}L${poly(snowEdge, false).slice(1)}Z" fill="url(#${P}-snow)" opacity="0.95"/>`;
  sky += `<path d="${ridge(r, { y: 585, amp: 55, rough: 0.5, x0: -40, x1: 1100 })}" fill="url(#${P}-m2)" opacity="0.8"/>`;
  sky += `<path d="${ridge(r, { y: 600, amp: 45, rough: 0.5, x0: 1300, x1: 1960 })}" fill="url(#${P}-m2)" opacity="0.75"/>`;
  sky += `<rect x="-50" y="440" width="${W + 100}" height="260" fill="url(#${P}-haze)"/>`;

  // ---------------- far: pagoda, treeline ----------------
  let far = `<defs>${lin(`${P}-haze2`, [[0, '#efe9e1', 0], [0.6, '#efe9e1', 0.5], [1, '#eae6dc', 0.9]])}${blurFilter(`${P}-fb`, 2.2)}</defs>`;
  let tl = '';
  tl += `<g opacity="0.7">${pagoda(330, 640, 1.05, '#8d9fae')}</g>`;
  for (let i = 0; i < 70; i++) {
    const x = r.range(-60, 1980), y = r.range(610, 660);
    const pink = r() < 0.35;
    tl += `<path d="${blob(r, x, y, r.range(30, 70), r.range(18, 36), 8, 0.25)}" fill="${pink ? r.pick(['#e6c3cc', '#ddb6c2', '#efcdd5']) : r.pick(['#90a89f', '#83a092', '#9bb1a5', '#7d9889'])}" opacity="0.9"/>`;
  }
  far += `<g filter="url(#${P}-fb)">${tl}</g>`;
  far += `<rect x="-50" y="560" width="${W + 100}" height="140" fill="url(#${P}-haze2)" opacity="0.7"/>`;

  // ---------------- mid-back: banks, maple, pond water ----------------
  let midb = `<defs>
    ${lin(`${P}-lawn`, [[0, '#9db27c'], [1, '#62804f']])}
    ${lin(`${P}-water`, [[0, '#d6e4e0'], [0.18, '#a9c9c9'], [0.55, '#5f9196'], [1, '#2f5a63']])}
    ${lin(`${P}-shore`, [[0, '#7b8d5f'], [1, '#4c6340']])}
    ${lin(`${P}-verm`, [[0, '#e04a35'], [0.5, '#c8372d'], [1, '#8f241c']])}
    ${lin(`${P}-reflfade`, [[0, '#fff', 0.55], [1, '#fff', 0]])}
    <mask id="${P}-rmask"><rect x="0" y="${WATER_Y}" width="${W}" height="300" fill="url(#${P}-reflfade)"/></mask>
    <symbol id="${P}-mp" overflow="visible"><path d="M0 -9L2.2 -3.4 7.8 -5.4 4.6 -0.6 9 2.4 3 2.6 0 8 -3 2.6 -9 2.4 -4.6 -0.6 -7.8 -5.4 -2.2 -3.4Z"/></symbol>
    ${blurFilter(`${P}-rb`, 4)}
  </defs>`;
  // far bank lawn
  midb += `<path d="M-40 690 Q 400 640 900 662 T 1960 650 L1960 ${WATER_Y + 40} L-40 ${WATER_Y + 40}Z" fill="url(#${P}-lawn)"/>`;
  // clipped shrubs (karikomi) & azaleas on the far bank
  let shrubs = '', shrubsR = '';
  for (let i = 0; i < 34; i++) {
    const x = r.range(380, 1700), y = r.range(700, 752);
    const az = r() < 0.4;
    const w = r.range(36, 90), h = w * r.range(0.45, 0.6);
    const base = az ? r.pick(['#d9628a', '#e0779b', '#c94f79']) : r.pick(['#4f6e47', '#5a7a4c', '#466642']);
    const hi = az ? '#f4a3bf' : '#86a56a';
    shrubs += `<path d="M${n(x - w)} ${n(y)}Q${n(x - w)} ${n(y - h * 1.6)} ${n(x)} ${n(y - h * 1.7)}Q${n(x + w)} ${n(y - h * 1.6)} ${n(x + w)} ${n(y)}Z" fill="${base}"/>`;
    shrubsR += `<path d="M${n(x - w)} ${n(y)}Q${n(x - w)} ${n(y - h * 1.6)} ${n(x)} ${n(y - h * 1.7)}Q${n(x + w)} ${n(y - h * 1.6)} ${n(x + w)} ${n(y)}Z" fill="${base}"/>`;
    const tones = az ? ['#f08fb0', '#e46c95', '#f7b3c9', '#c94f79'] : ['#6b8c55', '#5a7a4c', '#7f9f63', '#44633d'];
    for (let j = 0; j < 30; j++) {
      const u = r.range(-0.92, 0.92);
      const top = y - h * 1.65 * Math.sqrt(1 - u * u);
      const py = r.range(top, y - 2);
      const up = 1 - (py - top) / (y - top + 1);
      shrubs += `<circle cx="${n(x + u * w)}" cy="${n(py)}" r="${n(r.range(3, 7))}" fill="${up > 0.6 && r() < 0.7 ? tones[2] : r.pick(tones)}" opacity="0.85"/>`;
    }
    if (az) for (let j = 0; j < 10; j++) shrubs += `<circle cx="${n(x + r.gauss() * w * 0.6)}" cy="${n(y - h * r.range(0.3, 1.5))}" r="${n(r.range(2, 4))}" fill="#ffe0ea" opacity="0.8"/>`;
  }
  // maple behind bridge
  const maple = mapleTree(r, P, 1745, 770);
  const mapleR = `<ellipse cx="1745" cy="560" rx="210" ry="170" fill="#9e2420"/><rect x="1735" y="560" width="20" height="210" fill="#3b2621"/>`;
  midb += `<g>${maple}</g>`;
  midb += shrubs;
  // water
  const pond = smooth([[360, WATER_Y + 6], [700, WATER_Y - 4], [1100, WATER_Y + 2], [1500, WATER_Y - 6], [1980, WATER_Y]], false) + `L1980 1100L330 1100Q300 980 360 ${WATER_Y + 6}Z`;
  midb += `<path d="${pond}" fill="url(#${P}-water)"/>`;
  // reflections: bank/shrubs and maple, bridge
  midb += `<g mask="url(#${P}-rmask)"><g transform="translate(0 ${WATER_Y * 2 + 6}) scale(1 -1)" opacity="0.6" filter="url(#${P}-rb)">${shrubsR}${mapleR}${bridge(P, 1180, 1830, 800, 128, true)}</g></g>`;
  // horizontal sheen lines
  for (let i = 0; i < 60; i++) {
    const y = WATER_Y + 10 + Math.pow(r(), 1.6) * 300, x = r.range(380, 1900), w = r.range(30, 160) * (1 + (y - WATER_Y) / 200);
    midb += `<path d="M${n(x)} ${n(y)}h${n(w)}" stroke="#eef6f2" stroke-width="${n(1 + (y - WATER_Y) / 160)}" opacity="${n(r.range(0.12, 0.35))}" stroke-linecap="round"/>`;
  }
  // far bank stones along the water line
  for (let x = 360; x < 1960; x += r.range(24, 60)) {
    const w = r.range(16, 34);
    midb += `<path d="${blob(r, x, WATER_Y + 2, w, w * 0.42, 8, 0.15)}" fill="${r.pick(['#7d7c74', '#8f8d83', '#6c6c66'])}"/>`;
    midb += `<path d="${blob(r, x - w * 0.2, WATER_Y - w * 0.14, w * 0.55, w * 0.18, 7, 0.1)}" fill="#b7b4a7" opacity="0.6"/>`;
  }

  // ---------------- mid-front: bridge, near bank, lantern, gravel ----------------
  let midf = `<defs>
    ${lin(`${P}-verm`, [[0, '#e04a35'], [0.5, '#c8372d'], [1, '#8f241c']])}
    ${lin(`${P}-stone`, [[0, '#b2b1a6'], [0.55, '#8c8b82'], [1, '#5f605a']], 0, 0, 1, 0.3)}
    ${lin(`${P}-roof`, [[0, '#9c9b92'], [1, '#585952']])}
    ${rad(`${P}-fire`, [[0, '#fff2c4'], [0.5, '#ffc163'], [1, '#c9792b']])}
    ${lin(`${P}-gravel`, [[0, '#e9e3d3'], [1, '#d7cfba']])}
    ${lin(`${P}-moss`, [[0, '#7f9b5a'], [1, '#4e6a3c']])}
    ${rad(`${P}-rock`, [[0, '#9c9a90'], [0.6, '#6f6e66'], [1, '#3f403b']], 0.35, 0.3, 0.8)}
    <clipPath id="${P}-gclip"><path d="M-40 840 Q 180 828 380 868 Q 470 900 460 1100 L -40 1100Z"/></clipPath>
  </defs>`;
  midf += bridge(P, 1180, 1830, 800, 128);
  // left land (moss) with gravel bed
  midf += `<path d="M-40 760 Q 200 740 340 772 Q 420 800 400 860 Q 470 940 470 1100 L -40 1100Z" fill="url(#${P}-moss)"/>`;
  midf += `<path d="M-40 840 Q 180 828 380 868 Q 470 900 460 1100 L -40 1100Z" fill="url(#${P}-gravel)"/>`;
  // raked gravel: parallel lines + concentric rings around rocks
  let rake = '';
  const rocks = [[150, 960, 62], [330, 1030, 36]];
  for (let y = 850; y < 1100; y += 9) {
    rake += `<path d="M-40 ${n(y)} Q 200 ${n(y - 6)} 480 ${n(y + 12)}" stroke="#c7bea8" stroke-width="2.2" fill="none"/>`;
    rake += `<path d="M-40 ${n(y + 2.5)} Q 200 ${n(y - 3.5)} 480 ${n(y + 14.5)}" stroke="#f7f2e6" stroke-width="1.2" fill="none" opacity="0.8"/>`;
  }
  let rings = '';
  for (const [rx, ry, rr] of rocks) {
    rings += `<ellipse cx="${rx}" cy="${ry}" rx="${rr * 2.9}" ry="${rr * 1.05}" fill="url(#${P}-gravel)"/>`;
    for (let k = 1; k <= 6; k++) {
      rings += `<ellipse cx="${rx}" cy="${ry + 4}" rx="${n(rr * (0.95 + k * 0.32))}" ry="${n(rr * (0.36 + k * 0.11))}" fill="none" stroke="#c7bea8" stroke-width="2.2"/>`;
      rings += `<ellipse cx="${rx}" cy="${ry + 6.5}" rx="${n(rr * (0.95 + k * 0.32))}" ry="${n(rr * (0.36 + k * 0.11))}" fill="none" stroke="#f7f2e6" stroke-width="1.2" opacity="0.8"/>`;
    }
  }
  midf += `<g clip-path="url(#${P}-gclip)">${rake}${rings}</g>`;
  for (const [rx, ry, rr] of rocks) {
    midf += `<ellipse cx="${rx + 8}" cy="${ry + rr * 0.3}" rx="${rr * 1.2}" ry="${rr * 0.3}" fill="#3d3a30" opacity="0.35"/>`;
    midf += `<path d="${blob(r, rx, ry - rr * 0.25, rr, rr * 0.7, 9, 0.18)}" fill="url(#${P}-rock)"/>`;
    midf += `<path d="${blob(r, rx - rr * 0.2, ry - rr * 0.65, rr * 0.55, rr * 0.18, 7, 0.2)}" fill="#7f9b5a" opacity="0.8"/>`;
  }
  // pond near edge stones
  const edge = qpts(380, 800, 430, 940, 470, 1100, 10);
  for (const [ex, ey] of edge) {
    const w = r.range(22, 38);
    midf += `<path d="${blob(r, ex + r.gauss() * 6, ey, w * 0.9, w * 0.55, 8, 0.15)}" fill="url(#${P}-rock)"/>`;
  }
  // lantern
  midf += toro(395, 905, 0.8, P);
  // irises bottom right
  for (let i = 0; i < 26; i++) {
    const x = r.range(1690, 1960), y = r.range(1000, 1090);
    const h = r.range(90, 170), lean = r.range(-30, 30);
    midf += `<path d="M${n(x - 4)} ${n(y)}Q${n(x + lean * 0.3)} ${n(y - h * 0.6)} ${n(x + lean)} ${n(y - h)}Q${n(x + lean * 0.3 + 6)} ${n(y - h * 0.5)} ${n(x + 5)} ${n(y)}Z" fill="${r.pick(['#4f7a3e', '#5d8a46', '#3f6533'])}"/>`;
    if (i % 3 === 0) {
      const fx = x + lean * 0.6, fy = y - h * 0.75;
      midf += `<path d="M${n(fx)} ${n(fy)}q-14 -6 -16 8q10 4 16 -8zM${n(fx)} ${n(fy)}q14 -6 16 8q-10 4 -16 -8zM${n(fx)} ${n(fy)}q-6 -16 0 -22q6 6 0 22z" fill="#6c4fb0"/>`;
      midf += `<circle cx="${n(fx)}" cy="${n(fy - 2)}" r="2.6" fill="#f1d36b"/>`;
    }
  }

  // ---------------- near: the great cherry trees ----------------
  let near = `<defs>
    ${lin(`${P}-bark`, [[0, '#2f2426'], [0.5, '#4b3a3a'], [1, '#2a2022']], 0, 0, 1, 0)}
    ${rad(`${P}-bl`, [[0, '#fff0f4'], [0.45, '#f8c6d4'], [1, '#e595ae']], 0.35, 0.3, 0.75)}
    ${flowerSymbol(`${P}-fla`, { petal: '#fff3f6', edge: '#f5b9ca', center: '#d2557a', size: 9 })}
    ${flowerSymbol(`${P}-flb`, { petal: '#fbd3df', edge: '#ee9fb6', center: '#b8405f', size: 8 })}
  </defs>`;
  const trunk = [[40, 1110], [80, 960], [96, 820], [110, 700], [150, 580], [215, 470], [290, 380]];
  const t1 = cherryTree(r, P, {
    trunk, trunkW: [120, 46],
    limbs: [
      { at: 6, angle: -0.42, len: 175, width: 44, depth: 5, spread: 0.55, gravity: 0.1 },
      { at: 6, angle: -1.25, len: 140, width: 36, depth: 5, spread: 0.6 },
      { at: 5, angle: -2.2, len: 130, width: 34, depth: 4, spread: 0.65 },
      { at: 4, angle: -0.3, len: 130, width: 32, depth: 4, spread: 0.5, gravity: -0.2 },
      { at: 3, angle: -2.6, len: 110, width: 26, depth: 4, spread: 0.6 },
    ],
  });
  const t2 = cherryTree(r, P, {
    limbs: [
      { xy: [1990, 40], angle: Math.PI - 0.12, len: 175, width: 46, depth: 5, spread: 0.55, gravity: -0.1 },
      { xy: [1990, 200], angle: Math.PI + 0.25, len: 120, width: 30, depth: 4, spread: 0.6 },
    ],
    density: 0.95,
  });
  near += t2.back + t1.back + t1.branches + t2.branches + t1.front + t2.front + t1.flowers + t2.flowers;

  // ---------------- dynamic state ----------------
  const petalImgs = [petalSprite('#ffeef3', '#f2a2bb'), petalSprite('#ffe0ea', '#e98aa6'), petalSprite('#fff7f9', '#f6b6c8')];
  const petals = new Fall({
    count: 70, sprites: petalImgs, size: [11, 19], speed: [34, 70], sway: 40, wind: 26, spin: 1.6, seed: 9,
    floor: (x, p) => (x > 470 ? (p.fy ??= WATER_Y + 12 + Math.random() * 290) : null), settle: 0.7,
  });
  const ripples = new Ripples('rgba(240,250,250,', 0.3);
  const sparkle = new Motes({ count: 0, color: '#ffe9a8', size: [4, 9], mode: 'spark' });
  const koi = makeKoi(rng(7));
  const pads = makePads(rng(13));
  let rippleTimer = 1;

  return {
    bg: '#a9c6d6',
    focus: [760, 540],
    layers: [
      { depth: 0.06, svg: sky },
      { depth: 0.14, svg: far },
      { depth: 0.3, svg: midb },
      { depth: 0.3, canvas: 'pond', rect: [360, 750, 1600, 340] },
      { depth: 0.36, svg: midf, sprites: [{ x: 395 - 60, y: 905 - 0.8 * 250 - 14, w: 120, h: 100, markup: `<defs>${rad(`${P}-lg`, [[0, '#ffd27a', 0.7], [1, '#ffb347', 0]])}</defs><ellipse cx="60" cy="50" rx="60" ry="50" fill="url(#${P}-lg)"/>`, cls: 'scn-flicker' }] },
      { depth: 0.6, svg: near },
      { depth: 0.85, canvas: 'fx' },
    ],
    startTime: 30,
    frame(ctx, t, dt) {
      const c = ctx.pond;
      // koi beneath the surface
      for (const k of koi) updateKoi(k, dt, t);
      for (const k of koi) drawKoi(c, k, t);
      // drifting glints
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) {
        const x = 420 + ((i * 263.7 + t * (6 + (i % 5))) % 1500);
        const y = WATER_Y + 18 + ((i * 97.3) % 280);
        const a = Math.max(0, Math.sin(t * (0.6 + (i % 7) * 0.13) + i)) * 0.35;
        if (a < 0.02) continue;
        c.strokeStyle = `rgba(255,255,240,${a.toFixed(3)})`;
        c.lineWidth = 1.2 + (y - WATER_Y) / 150;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 18 + (y - WATER_Y) / 8, y);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      rippleTimer -= dt;
      if (rippleTimer <= 0) {
        const k = koi[Math.floor(Math.random() * koi.length)];
        ripples.add(k.x, WATER_Y + k.z * PLANE_K, 34 + k.z * 0.05, 2.8, 2);
        rippleTimer = 1.5 + Math.random() * 3;
      }
      ripples.update(dt);
      ripples.draw(c);
      drawPads(c, pads, t);
      const f = ctx.fx;
      petals.update(dt, t);
      petals.draw(f);
      sparkle.update(dt, t);
      sparkle.draw(f, t);
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') {
        petals.burst(x, y, 26, 240);
        ripples.add(x, Math.max(WATER_Y + 40, Math.min(1040, y + 300)), 80, 3, 3);
      } else if (kind === 'atari') {
        petals.blow(140);
      } else if (kind === 'win') {
        petals.burst(960, 300, 90, 520);
        petals.burst(400, 200, 40, 380);
        petals.burst(1500, 200, 40, 380);
        sparkle.burst(960, 420, 80, 420, '#ffd98a');
      } else if (kind === 'lose') {
        petals.blow(-260);
      } else if (kind === 'thunder') {
        petals.blow(320);
      }
    },
  };
}

// ---------------- koi ----------------
const KOI_STYLES = [
  { base: '#f7f2e8', patches: ['#e2462b', '#e8552f'], n: 4 }, // kohaku
  { base: '#f4a531', patches: ['#f9c35a'], n: 2, metal: true }, // ogon
  { base: '#1d1b1f', patches: ['#e2462b', '#f4efe4'], n: 5 }, // showa
  { base: '#f7f2e8', patches: ['#e2462b', '#1d1b1f'], n: 5 }, // sanke
  { base: '#f7f2e8', patches: [], n: 0, tancho: true },
  { base: '#ef7a2d', patches: ['#f7f2e8'], n: 3 },
  { base: '#e2462b', patches: ['#f7f2e8'], n: 3 },
];

function makeKoi(r) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const st = KOI_STYLES[i % KOI_STYLES.length];
    const k = {
      x: r.range(520, 1800), z: r.range(80, 560), a: r.range(0, Math.PI * 2), sp: r.range(22, 38), len: r.range(118, 150),
      tx: 0, tz: 0, ph: r.range(0, 6), st, trail: [], patches: [],
    };
    for (let j = 0; j < st.n; j++) k.patches.push([r.range(0.08, 0.75), r.range(-0.5, 0.5), r.range(0.14, 0.3), r.pick(st.patches)]);
    pickTarget(k, r);
    k.r = r;
    for (let j = 0; j < 40; j++) k.trail.push([k.x - Math.cos(k.a) * j * 3, k.z - Math.sin(k.a) * j * 3]);
    out.push(k);
  }
  return out;
}
function pickTarget(k, r) { k.tx = r.range(540, 1820); k.tz = r.range(60, 600); }

function updateKoi(k, dt, t) {
  const dx = k.tx - k.x, dz = k.tz - k.z;
  if (dx * dx + dz * dz < 60 * 60) pickTarget(k, k.r);
  let want = Math.atan2(dz, dx);
  let da = want - k.a;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  k.a += Math.max(-0.9, Math.min(0.9, da)) * dt * 0.9;
  const sp = k.sp * (0.8 + 0.3 * Math.sin(t * 0.4 + k.ph));
  k.x += Math.cos(k.a) * sp * dt;
  k.z += Math.sin(k.a) * sp * dt;
  // keep inside pond (left edge slants)
  const minX = 480 + Math.max(0, 140 - k.z) * 0.6;
  if (k.x < minX) { k.x = minX; pickTarget(k, k.r); }
  k.z = Math.max(30, Math.min(620, k.z));
  const last = k.trail[0];
  if (!last || Math.hypot(k.x - last[0], k.z - last[1]) > 2) {
    k.trail.unshift([k.x, k.z]);
    if (k.trail.length > 80) k.trail.pop();
  }
}

function spine(k, t) {
  const seg = k.len / 11;
  const out = [];
  let acc = 0, ti = 0;
  out.push([k.trail[0][0], k.trail[0][1]]);
  for (let i = 1; i <= 11; i++) {
    const need = i * seg;
    while (ti < k.trail.length - 1) {
      const a = k.trail[ti], b = k.trail[ti + 1];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + d >= need) {
        const u = (need - acc) / (d || 1);
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
        break;
      }
      acc += d;
      ti++;
    }
    if (out.length <= i) out.push(out[out.length - 1]);
  }
  // swimming wiggle
  for (let i = 1; i < out.length; i++) {
    const p = out[i], q = out[i - 1];
    const dx = p[0] - q[0], dz = p[1] - q[1], l = Math.hypot(dx, dz) || 1;
    const w = Math.sin(t * 5 + k.ph - i * 0.55) * (i / 11) * k.len * 0.05;
    p[0] += (-dz / l) * w;
    p[1] += (dx / l) * w;
  }
  return out;
}

const KOI_W = [0.42, 0.78, 0.94, 1, 0.95, 0.84, 0.68, 0.5, 0.34, 0.22, 0.14, 0.1];

function drawKoi(c, k, t) {
  const sp = spine(k, t);
  const persp = 0.62 + 0.38 * (k.z / 620);
  const proj = ([x, z]) => [x, WATER_Y + z * PLANE_K];
  const projW = (cx, cz, ox, oz) => [cx + ox, WATER_Y + cz * PLANE_K + oz * 0.85];
  const pts = sp.map(proj);
  const head = pts[0];
  const L = [], R = [];
  const maxW = k.len * 0.3 * persp;
  for (let i = 0; i < sp.length; i++) {
    const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    const w = KOI_W[i] * maxW * 0.5;
    L.push(projW(sp[i][0], sp[i][1], dz * w, -dx * w));
    R.push(projW(sp[i][0], sp[i][1], -dz * w, dx * w));
  }
  // persp scaling around head
  const scale = (p) => [head[0] + (p[0] - head[0]) * persp, head[1] + (p[1] - head[1]) * persp];
  const Ls = L.map(scale), Rs = R.map(scale), Ps = pts.map(scale);
  const body = new Path2D();
  body.moveTo(Ls[0][0], Ls[0][1]);
  for (let i = 1; i < Ls.length; i++) body.lineTo(Ls[i][0], Ls[i][1]);
  for (let i = Rs.length - 1; i >= 0; i--) body.lineTo(Rs[i][0], Rs[i][1]);
  // head cap
  const hx = Ps[0][0] - (Ps[1][0] - Ps[0][0]) * 0.5, hy = Ps[0][1] - (Ps[1][1] - Ps[0][1]) * 0.5;
  body.quadraticCurveTo(hx, hy, Ls[0][0], Ls[0][1]);
  // shadow on pond bed
  c.save();
  c.globalAlpha = 0.22;
  c.translate(8, 10);
  c.fillStyle = '#0d2a30';
  c.fill(body);
  c.restore();
  c.globalAlpha = 0.96;
  // fins
  const tail = Ps[Ps.length - 1], pre = Ps[Ps.length - 3];
  const ta = Math.atan2(tail[1] - pre[1], tail[0] - pre[0]);
  const flick = Math.sin(t * 5 + k.ph - 6) * 0.45;
  c.fillStyle = k.st.base === '#1d1b1f' ? 'rgba(40,40,44,0.6)' : 'rgba(250,236,220,0.5)';
  c.save();
  c.translate(tail[0], tail[1]);
  c.rotate(ta + flick);
  const tl = k.len * 0.2 * persp;
  c.beginPath();
  c.moveTo(-2, 0);
  c.quadraticCurveTo(tl * 0.6, -tl * 0.2, tl * 1.05, -tl * 0.55);
  c.quadraticCurveTo(tl * 0.7, 0, tl * 1.05, tl * 0.55);
  c.quadraticCurveTo(tl * 0.6, tl * 0.2, -2, 0);
  c.fill();
  c.restore();
  const fin = (i, side) => {
    const p = Ps[i], q = Ps[i + 1];
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]) + side * (1.1 + Math.sin(t * 3 + k.ph) * 0.25);
    const fl = k.len * 0.085 * persp;
    c.beginPath();
    c.ellipse(p[0] + Math.cos(a) * fl * 0.8, p[1] + Math.sin(a) * fl * 0.8 * PLANE_K * 1.6, fl, fl * 0.45, a, 0, Math.PI * 2);
    c.fill();
  };
  fin(2, 1); fin(2, -1);
  // body
  if (k.st.metal) {
    const g = c.createLinearGradient(Ls[3][0], Ls[3][1], Rs[3][0], Rs[3][1]);
    g.addColorStop(0, '#ffd27a'); g.addColorStop(0.5, '#f4a531'); g.addColorStop(1, '#c97a1a');
    c.fillStyle = g;
  } else c.fillStyle = k.st.base;
  c.fill(body);
  c.save();
  c.clip(body);
  for (const [u, side, rr, col] of k.patches) {
    const i = Math.min(Ps.length - 1, Math.floor(u * (Ps.length - 1)));
    const p = Ps[i], l = Ls[i];
    c.fillStyle = col;
    c.beginPath();
    c.arc(p[0] + (l[0] - p[0]) * side * 1.6, p[1] + (l[1] - p[1]) * side * 1.6, rr * k.len * persp * 0.55, 0, Math.PI * 2);
    c.fill();
  }
  if (k.st.tancho) {
    c.fillStyle = '#e2462b';
    c.beginPath();
    c.arc(Ps[1][0], Ps[1][1], k.len * 0.07 * persp, 0, Math.PI * 2);
    c.fill();
  }
  // dorsal sheen
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = maxW * 0.18;
  c.beginPath();
  c.moveTo(Ps[1][0], Ps[1][1]);
  for (let i = 2; i < 8; i++) c.lineTo(Ps[i][0], Ps[i][1]);
  c.stroke();
  c.restore();
  // eyes
  c.fillStyle = '#111';
  for (const s of [Ls, Rs]) {
    const e = [Ps[0][0] + (s[1][0] - Ps[0][0]) * 0.55, Ps[0][1] + (s[1][1] - Ps[0][1]) * 0.55];
    c.beginPath();
    c.arc(e[0], e[1], Math.max(0.8, k.len * 0.018 * persp), 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

// ---------------- lily pads ----------------
function makePads(r) {
  const out = [];
  const groups = [[700, 120], [1080, 420], [1560, 300], [880, 560], [1820, 520]];
  for (const [gx, gz] of groups) {
    const m = r.int(3, 6);
    for (let i = 0; i < m; i++) out.push({ x: gx + r.gauss() * 60, z: gz + r.gauss() * 50, s: r.range(18, 34), a: r.range(0, 6.28), flower: r() < 0.28 ? r.pick(['#fbe3ea', '#f5b3c7', '#ffffff']) : null, ph: r.range(0, 6) });
  }
  return out.sort((a, b) => a.z - b.z);
}
function drawPads(c, pads, t) {
  for (const p of pads) {
    const y = WATER_Y + p.z * PLANE_K;
    const persp = 0.62 + 0.38 * (p.z / 620);
    const s = p.s * persp;
    const bob = Math.sin(t * 0.7 + p.ph) * 0.6;
    c.save();
    c.translate(p.x, y + bob);
    c.scale(1, PLANE_K * 0.9);
    c.rotate(p.a + Math.sin(t * 0.2 + p.ph) * 0.05);
    c.fillStyle = 'rgba(10,40,35,0.25)';
    c.beginPath();
    c.arc(3, 5, s, 0.25, Math.PI * 2 - 0.05);
    c.lineTo(3, 5);
    c.fill();
    const g = c.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s);
    g.addColorStop(0, '#8fbf62');
    g.addColorStop(1, '#3f7a3a');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, s, 0.25, Math.PI * 2 - 0.05);
    c.lineTo(0, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(30,70,30,0.5)';
    c.lineWidth = 0.8;
    for (let i = 0; i < 7; i++) {
      const a = 0.4 + i * 0.85;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * s * 0.9, Math.sin(a) * s * 0.9);
      c.stroke();
    }
    c.restore();
    if (p.flower) {
      c.save();
      c.translate(p.x + s * 0.2, y - s * 0.25 + bob);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i - 3.5) * 0.32;
        c.fillStyle = i % 2 ? p.flower : '#ffffff';
        c.beginPath();
        c.ellipse(Math.cos(a) * s * 0.28, Math.sin(a) * s * 0.18, s * 0.28, s * 0.1, a, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#f3cf5a';
      c.beginPath();
      c.arc(0, -s * 0.05, s * 0.1, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
}

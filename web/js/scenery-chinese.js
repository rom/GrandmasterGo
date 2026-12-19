// Grandmaster Go – scenery: Chinese moon-gate pavilion at night (围棋 / 福).
import { rng, n, poly, smooth, blob, cloud, lin, rad, growTree, roofPath, blurFilter, flowerSymbol, glowSprite, stars, W, H } from './scenery-lib.js';
import { Fall, Motes, Fireworks, Ripples, petalSprite } from './scenery-fx.js';

const WATER = 830;

/** Guilin-style karst tower (rounded, steep). */
function karst(r, x, base, w, h) {
  const lean = r.range(-0.12, 0.12) * w;
  const pts = [
    [x - w * 0.62, base], [x - w * 0.5, base - h * 0.35], [x - w * 0.46 + lean * 0.5, base - h * 0.7],
    [x - w * 0.3 + lean, base - h * 0.95], [x + lean, base - h], [x + w * 0.32 + lean, base - h * 0.92],
    [x + w * 0.48 + lean * 0.5, base - h * 0.62], [x + w * 0.52, base - h * 0.3], [x + w * 0.66, base],
  ];
  return smooth(pts, false) + 'Z';
}

let karstId = 0;
/** Karst tower with moonlit edge, ink striations and shrubs. */
function karstArt(r, P, x, base, w, h, fill, light, ink, op = 1) {
  const d = karst(r, x, base, w, h);
  const id = `${P}-kc${karstId++}`;
  let s = `<path d="${d}" fill="${fill}" opacity="${op}"/>`;
  let inner = '';
  // moonlit right flank
  inner += `<path d="M${n(x + w * 0.05)} ${n(base - h * 1.05)}Q${n(x + w * 0.5)} ${n(base - h * 0.7)} ${n(x + w * 0.3)} ${n(base)}L${n(x + w)} ${n(base)}L${n(x + w)} ${n(base - h * 1.1)}Z" fill="${light}" opacity="0.35"/>`;
  for (let i = 0; i < 7; i++) {
    const sx = x + r.range(-w * 0.4, w * 0.4), sy = base - h * r.range(0.4, 0.95);
    inner += `<path d="M${n(sx)} ${n(sy)}q${n(r.range(-12, 12))} ${n(h * 0.2)} ${n(r.range(-6, 6))} ${n(h * r.range(0.25, 0.5))}" stroke="${ink}" stroke-width="${n(r.range(1.5, 3.5))}" fill="none" opacity="0.4"/>`;
  }
  for (let i = 0; i < 12; i++) {
    const sx = x + r.range(-w * 0.45, w * 0.45), sy = base - h * r.range(0.2, 0.97);
    inner += `<path d="M${n(sx - 8)} ${n(sy)}q4 -7 8 -3q4 -6 9 0q5 -1 5 4z" fill="${ink}" opacity="0.3"/>`;
  }
  s += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})" opacity="${op}">${inner}</g>`;
  return s;
}

function lanternMarkup(P, text, big = false, font = 'Brush CN') {
  // hanging red lantern, 80×170 box, string at (40,0)
  const fs = text.length > 1 ? 24 : big ? 44 : 38;
  const t = text.length > 1
    ? `<text x="40" y="84" font-family="${font}" font-size="${fs}" text-anchor="middle" fill="#ffd77a">${text[0]}</text><text x="40" y="110" font-family="${font}" font-size="${fs}" text-anchor="middle" fill="#ffd77a">${text[1]}</text>`
    : `<text x="40" y="${big ? 106 : 104}" font-family="${font}" font-size="${fs}" text-anchor="middle" fill="#ffd77a">${text}</text>`;
  return `<path d="M40 0V30" stroke="#2a1a10" stroke-width="2"/>
    <ellipse cx="40" cy="92" rx="56" ry="60" fill="url(#${P}-lglow)"/>
    <rect x="26" y="28" width="28" height="12" rx="2" fill="url(#${P}-gold)"/>
    <ellipse cx="40" cy="92" rx="38" ry="52" fill="url(#${P}-lant)"/>
    <path d="M40 40Q12 92 40 144M40 40Q24 92 40 144M40 40Q56 92 40 144M40 40Q68 92 40 144" stroke="#7a1410" stroke-width="1.4" fill="none" opacity="0.65"/>
    ${t}
    <rect x="26" y="142" width="28" height="10" rx="2" fill="url(#${P}-gold)"/>
    <path d="M34 152V168M40 152V172M46 152V168" stroke="#d8342a" stroke-width="2.4"/>
    <circle cx="40" cy="154" r="3" fill="#e8b84a"/>`;
}

function pavilion(r, P, cx, eaveY, w) {
  let s = '';
  const floorY = eaveY + 330;
  // platform with marble balustrade
  s += `<rect x="${n(cx - w * 0.62)}" y="${n(floorY)}" width="${n(w * 1.24)}" height="90" fill="url(#${P}-marble)"/>`;
  for (let i = 0; i < 5; i++) s += `<rect x="${n(cx - w * 0.62 + i * w * 0.248 + 8)}" y="${n(floorY + 16)}" width="${n(w * 0.248 - 16)}" height="58" fill="none" stroke="#b9b3a6" stroke-width="2"/>`;
  // columns
  const cols = [-0.44, -0.15, 0.15, 0.44];
  s += `<rect x="${n(cx - w * 0.48)}" y="${n(eaveY + 20)}" width="${n(w * 0.96)}" height="${n(floorY - eaveY - 20)}" fill="#24110e"/>`;
  // interior glow
  s += `<rect x="${n(cx - w * 0.44)}" y="${n(eaveY + 60)}" width="${n(w * 0.88)}" height="${n(floorY - eaveY - 60)}" fill="url(#${P}-inglow)"/>`;
  // lattice screens at the back
  for (const u of [-0.3, 0.3]) s += `<rect x="${n(cx + u * w - w * 0.12)}" y="${n(eaveY + 120)}" width="${n(w * 0.24)}" height="${n(floorY - eaveY - 140)}" fill="url(#${P}-lat)" opacity="0.8"/>`;
  // dougong brackets band (blue/green painted)
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(eaveY + 4)}" width="${n(w)}" height="40" fill="url(#${P}-dg)"/>`;
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(eaveY + 44)}" width="${n(w)}" height="16" fill="#b0222a"/>`;
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(eaveY + 46)}" width="${n(w)}" height="3" fill="#e0b13c"/>`;
  for (const u of cols) {
    const x = cx + u * w;
    s += `<rect x="${n(x - 14)}" y="${n(eaveY + 60)}" width="28" height="${n(floorY - eaveY - 60)}" fill="url(#${P}-col)"/>`;
    s += `<rect x="${n(x - 18)}" y="${n(floorY - 14)}" width="36" height="14" fill="#cfc8b8"/>`;
    // hanging bracket (que ti) in gold
    s += `<path d="M${n(x - 14)} ${n(eaveY + 60)}h${n(u < 0 ? 60 : -60) + 14 * Math.sign(u)}" stroke="#e0b13c" stroke-width="4"/>`;
  }
  // balustrade in front
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(floorY - 46)}" width="${n(w)}" height="6" fill="#e9e4d8"/>`;
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(floorY - 8)}" width="${n(w)}" height="8" fill="#e9e4d8"/>`;
  for (let x = cx - w * 0.5; x <= cx + w * 0.5; x += 22) s += `<rect x="${n(x - 2.5)}" y="${n(floorY - 44)}" width="5" height="38" fill="#ddd6c8"/>`;
  // lower roof (eave)
  const lower = roofPath(cx, eaveY, w * 1.25, 110, { lift: 70, ridgeW: 0.66, lip: 12, sag: 0.45 });
  s += `<path d="${lower.body}" fill="url(#${P}-gtile)"/>`;
  s += `<clipPath id="${P}-lr"><path d="${lower.body}"/></clipPath>`;
  let tl = '';
  for (let x = lower.L[0]; x < lower.R[0]; x += 12) tl += `<path d="M${n(x)} ${n(eaveY - 120)}V${n(eaveY + 10)}" stroke="#a8701c" stroke-width="3"/><path d="M${n(x + 4)} ${n(eaveY - 120)}V${n(eaveY + 10)}" stroke="#fff0a8" stroke-width="1.4" opacity="0.6"/>`;
  s += `<g clip-path="url(#${P}-lr)">${tl}<rect x="${n(lower.L[0])}" y="${n(eaveY - 120)}" width="${n(lower.R[0] - lower.L[0])}" height="130" fill="url(#${P}-rsh)"/></g>`;
  s += `<path d="${lower.eave}" fill="#7a1a14"/>`;
  s += `<path d="${lower.eave}" fill="none" stroke="#e0b13c" stroke-width="2"/>`;
  // upper storey
  const uy = eaveY - 110;
  s += `<rect x="${n(cx - w * 0.3)}" y="${n(uy - 60)}" width="${n(w * 0.6)}" height="80" fill="#b0222a"/>`;
  s += `<rect x="${n(cx - w * 0.3)}" y="${n(uy - 60)}" width="${n(w * 0.6)}" height="26" fill="url(#${P}-dg)"/>`;
  for (let i = 0; i < 5; i++) s += `<rect x="${n(cx - w * 0.26 + i * w * 0.11)}" y="${n(uy - 28)}" width="${n(w * 0.08)}" height="42" fill="url(#${P}-lat)"/>`;
  const upper = roofPath(cx, uy - 60, w * 0.95, 120, { lift: 62, ridgeW: 0.42, lip: 10, sag: 0.5 });
  s += `<path d="${upper.body}" fill="url(#${P}-gtile)"/>`;
  s += `<clipPath id="${P}-ur"><path d="${upper.body}"/></clipPath>`;
  let tu = '';
  for (let x = upper.L[0]; x < upper.R[0]; x += 12) tu += `<path d="M${n(x)} ${n(uy - 200)}V${n(uy - 40)}" stroke="#a8701c" stroke-width="3"/><path d="M${n(x + 4)} ${n(uy - 200)}V${n(uy - 40)}" stroke="#fff0a8" stroke-width="1.4" opacity="0.6"/>`;
  s += `<g clip-path="url(#${P}-ur)">${tu}<rect x="${n(upper.L[0])}" y="${n(uy - 200)}" width="${n(upper.R[0] - upper.L[0])}" height="160" fill="url(#${P}-rsh)"/></g>`;
  s += `<path d="${upper.eave}" fill="#7a1a14"/><path d="${upper.eave}" fill="none" stroke="#e0b13c" stroke-width="2"/>`;
  // ridge with dragon-tail ends (chiwen) and pearl
  const rt = uy - 60 - 120;
  s += `<rect x="${n(cx - w * 0.22)}" y="${n(rt - 10)}" width="${n(w * 0.44)}" height="14" fill="#c98e22"/>`;
  for (const sd of [-1, 1]) {
    const ex = cx + sd * w * 0.22;
    s += `<path d="M${n(ex)} ${n(rt + 4)}q${n(sd * 26)} -4 ${n(sd * 24)} -36q${n(sd * -2)} 14 ${n(sd * -14)} 10q${n(sd * 4)} 12 ${n(sd * -10)} 26z" fill="#e0b13c"/>`;
  }
  s += `<circle cx="${n(cx)}" cy="${n(rt - 22)}" r="12" fill="url(#${P}-gold)"/><path d="M${n(cx - 20)} ${n(rt - 8)}q20 -8 40 0" stroke="#e0b13c" stroke-width="4" fill="none"/>`;
  // corner ornaments on eave tips
  for (const [ex, ey] of [lower.L, lower.R, upper.L, upper.R]) s += `<path d="M${n(ex)} ${n(ey)}q${n(ex < cx ? -10 : 10)} -18 ${n(ex < cx ? -4 : 4)} -30" stroke="#e0b13c" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${n(ex)}" cy="${n(ey + 4)}" r="4" fill="#e0b13c"/>`;
  // plaque 围棋 between the eaves
  const py = eaveY - 64;
  s += `<rect x="${n(cx - 96)}" y="${n(py - 6)}" width="192" height="80" rx="6" fill="url(#${P}-gold)"/>`;
  s += `<rect x="${n(cx - 88)}" y="${n(py + 2)}" width="176" height="64" fill="#120c0a"/>`;
  s += `<text x="${n(cx)}" y="${n(py + 53)}" font-family="Brush CN" font-size="52" text-anchor="middle" fill="#f3cf6a">围棋</text>`;
  return s;
}

function bamboo(r, x0, x1, top, bottom, count, cols) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = r.range(x0, x1), w = r.range(9, 18), lean = r.range(-30, 30);
    const col = r.pick(cols);
    const y0 = bottom + 20, y1 = top + r.range(-60, 120);
    s += `<path d="M${n(x - w / 2)} ${n(y0)}Q${n(x - w / 2 + lean * 0.3)} ${n((y0 + y1) / 2)} ${n(x + lean - w * 0.3)} ${n(y1)}L${n(x + lean + w * 0.3)} ${n(y1)}Q${n(x + w / 2 + lean * 0.3)} ${n((y0 + y1) / 2)} ${n(x + w / 2)} ${n(y0)}Z" fill="${col}"/>`;
    for (let y = y0 - r.range(40, 70); y > y1; y -= r.range(70, 110)) {
      const u = (y0 - y) / (y0 - y1), cx = x + lean * u * u * 0.9;
      s += `<path d="M${n(cx - w * 0.6)} ${n(y)}h${n(w * 1.2)}" stroke="#0e1a12" stroke-width="2.5" opacity="0.7"/>`;
      if (r() < 0.55) {
        const sd = r.sign();
        for (let k = 0; k < 4; k++) {
          const a = sd * r.range(0.2, 1.1) + (sd < 0 ? Math.PI : 0);
          const L = r.range(40, 70);
          const ex = cx + Math.cos(a) * L, ey = y + Math.abs(Math.sin(a)) * L * 0.6 + 10;
          s += `<path d="M${n(cx)} ${n(y)}Q${n((cx + ex) / 2)} ${n(Math.min(y, ey) - 8)} ${n(ex)} ${n(ey)}Q${n((cx + ex) / 2)} ${n(Math.min(y, ey) + 4)} ${n(cx)} ${n(y)}Z" fill="${col}" opacity="0.95"/>`;
        }
      }
    }
  }
  return s;
}

/** Builds the Chinese scene spec. */
export function build({ uid }) {
  const P = uid + 'cn';
  const r = rng(888);
  // ---------- sky ----------
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#070b1e'], [0.35, '#141a3c'], [0.62, '#2c2652'], [0.78, '#4a3058'], [1, '#2a2440']])}
    ${rad(`${P}-moon`, [[0, '#fffbe8'], [0.8, '#f7e7b8'], [1, '#e9d39a']], 0.42, 0.4, 0.6)}
    ${rad(`${P}-mglow`, [[0, '#fff3c8', 0.55], [0.3, '#f0d9a0', 0.18], [1, '#e0c080', 0]])}
    ${blurFilter(`${P}-b5`, 5)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  sky += stars(r, 220, { y1: 560, maxR: 1.6 });
  sky += `<ellipse cx="1330" cy="200" rx="420" ry="360" fill="url(#${P}-mglow)"/>`;
  sky += `<circle cx="1330" cy="200" r="82" fill="url(#${P}-moon)"/>`;
  sky += `<circle cx="1306" cy="186" r="12" fill="#e6d29c" opacity="0.5"/><circle cx="1350" cy="222" r="17" fill="#e6d29c" opacity="0.4"/><circle cx="1360" cy="176" r="7" fill="#e6d29c" opacity="0.5"/>`;
  let cl = '';
  for (let i = 0; i < 9; i++) cl += `<path d="${cloud(r, r.range(-100, 1800), r.range(140, 420), r.range(260, 560), r.range(22, 46), 8)}" fill="#6a5a8a" opacity="${n(r.range(0.25, 0.5))}"/>`;
  sky += `<g filter="url(#${P}-b5)">${cl}</g>`;

  // ---------- karst mountains ----------
  let far = `<defs>
    ${lin(`${P}-k1`, [[0, '#5a6a9a'], [1, '#3a3a6a', 0.3]])}
    ${lin(`${P}-k2`, [[0, '#3e4a7a'], [1, '#2a2a52', 0.5]])}
    ${lin(`${P}-k3`, [[0, '#2a3358'], [1, '#1a1c38']])}
    ${lin(`${P}-fog`, [[0, '#8a8ab0', 0], [0.5, '#9a9ac0', 0.45], [1, '#8a8ab0', 0]])}
  </defs>`;
  for (let i = 0; i < 14; i++) far += karstArt(r, P, r.range(-50, 1970), 720, r.range(110, 200), r.range(200, 330), `url(#${P}-k1)`, '#9aa8d0', '#2a3060', 0.65);
  far += `<rect x="-50" y="560" width="${W + 100}" height="120" fill="url(#${P}-fog)"/>`;
  let near2 = '';
  for (let i = 0; i < 9; i++) {
    const x = r.pick([r.range(-60, 520), r.range(1250, 1980)]);
    near2 += karstArt(r, P, x, 800, r.range(150, 260), r.range(260, 420), `url(#${P}-k2)`, '#8a98c8', '#161a3a');
  }
  for (let i = 0; i < 6; i++) near2 += karstArt(r, P, r.range(500, 1400), 810, r.range(140, 220), r.range(140, 230), `url(#${P}-k3)`, '#6a78a8', '#0e1028');
  near2 += `<rect x="-50" y="660" width="${W + 100}" height="140" fill="url(#${P}-fog)"/>`;
  // river and far reflections
  near2 += `<rect x="-50" y="790" width="${W + 100}" height="60" fill="#1c1f3e"/>`;

  // ---------- pavilion, moon gate, lotus pond ----------
  let mid = `<defs>
    ${lin(`${P}-gtile`, [[0, '#f6d475'], [0.5, '#e0a93a'], [1, '#a8661a']])}
    ${lin(`${P}-rsh`, [[0, '#000', 0], [0.8, '#3a1a00', 0.1], [1, '#3a1a00', 0.45]])}
    ${lin(`${P}-col`, [[0, '#6a0e0c'], [0.4, '#c8302a'], [0.6, '#d8463a'], [1, '#6a0e0c']], 0, 0, 1, 0)}
    ${lin(`${P}-gold`, [[0, '#fff0a8'], [0.5, '#e0b13c'], [1, '#9a6a14']])}
    ${lin(`${P}-marble`, [[0, '#e8e3d8'], [1, '#a9a396']])}
    ${rad(`${P}-inglow`, [[0, '#ffb760', 0.75], [0.6, '#c8502a', 0.3], [1, '#24110e', 0]], 0.5, 0.65, 0.65)}
    ${lin(`${P}-wall`, [[0, '#d9d4ce'], [1, '#9a95a6']])}
    ${rad(`${P}-gatein`, [[0, '#9ab0c8'], [0.6, '#506888'], [1, '#2a3858']], 0.5, 0.6, 0.6)}
    ${lin(`${P}-water`, [[0, '#2a2a52'], [0.4, '#1a1f40'], [1, '#0c0f22']])}
    <pattern id="${P}-dg" width="40" height="40" patternUnits="userSpaceOnUse">
      <rect width="40" height="40" fill="#1f5a6a"/><path d="M0 20h40M20 0v40" stroke="#2f7a5a" stroke-width="8"/>
      <rect x="12" y="12" width="16" height="16" fill="#e0b13c"/><rect x="16" y="16" width="8" height="8" fill="#b0222a"/>
      <path d="M0 2h40M0 38h40" stroke="#e0b13c" stroke-width="2"/>
    </pattern>
    <pattern id="${P}-lat" width="20" height="20" patternUnits="userSpaceOnUse">
      <rect width="20" height="20" fill="#f0c070" opacity="0.6"/><path d="M0 10h20M10 0v20M3 3l14 14M17 3L3 17" stroke="#5a1a10" stroke-width="2"/>
    </pattern>
    ${rad(`${P}-lglow`, [[0, '#ffb050', 0.6], [1, '#ff7a30', 0]])}
    ${rad(`${P}-lant`, [[0, '#ff7a4a'], [0.55, '#d8241e'], [1, '#7a0c0a']], 0.45, 0.45, 0.6)}
  </defs>`;
  // white wall with moon gate (right)
  const gx = 1640, gy = 668, gr = 160;
  const wallTop = 410;
  mid += `<path d="M1330 ${WATER}V${wallTop}H1980V${WATER}Z" fill="url(#${P}-wall)"/>`;
  mid += `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="url(#${P}-gatein)"/>`;
  // view through the gate: misty bamboo
  mid += `<clipPath id="${P}-gc"><circle cx="${gx}" cy="${gy}" r="${gr}"/></clipPath><g clip-path="url(#${P}-gc)">${bamboo(r, gx - gr, gx + gr, gy - gr - 40, gy + gr, 14, ['#3a5a6a', '#46687a', '#2f4a5a'])}<rect x="${gx - gr}" y="${gy + gr - 80}" width="${gr * 2}" height="80" fill="#6a7a98" opacity="0.5"/></g>`;
  mid += `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="none" stroke="#5a5a6a" stroke-width="16"/>`;
  mid += `<circle cx="${gx}" cy="${gy}" r="${gr + 9}" fill="none" stroke="#bdb8c0" stroke-width="3"/>`;
  // tiled wall cap
  mid += `<path d="M1310 ${wallTop + 6}L1990 ${wallTop + 6}L1980 ${wallTop - 22}L1320 ${wallTop - 22}Z" fill="#2a2c3a"/>`;
  for (let x = 1320; x < 1985; x += 12) mid += `<path d="M${x} ${wallTop - 22}v26" stroke="#454858" stroke-width="2"/>`;
  mid += `<rect x="1306" y="${wallTop - 30}" width="690" height="10" rx="5" fill="#1c1d28"/>`;
  mid += `<path d="M1306 ${wallTop - 25}q-24 -4 -30 -28q16 10 30 8z" fill="#1c1d28"/>`;
  // plaque 静心 above the gate
  mid += `<rect x="${gx - 70}" y="${wallTop + 22}" width="140" height="56" fill="#2a2228"/><rect x="${gx - 64}" y="${wallTop + 28}" width="128" height="44" fill="#4a3a30"/>`;
  mid += `<text x="${gx}" y="${wallTop + 64}" font-family="Brush CN" font-size="36" text-anchor="middle" fill="#efe6d0">静心</text>`;
  // pavilion (left)
  mid += pavilion(r, P, 400, 420, 480);
  // pond water and lotus
  mid += `<rect x="-50" y="${WATER}" width="${W + 100}" height="${H - WATER + 60}" fill="url(#${P}-water)"/>`;
  mid += `<path d="M-50 ${WATER}H${W + 50}" stroke="#c9b0e0" stroke-width="2" opacity="0.25"/>`;
  // reflections of pavilion & gate (soft)
  mid += `<rect x="150" y="${WATER + 4}" width="500" height="120" fill="#ff9a4a" opacity="0.1"/>`;
  mid += `<ellipse cx="1330" cy="${WATER + 40}" rx="60" ry="8" fill="#fff3c8" opacity="0.3"/>`;
  let lotus = '';
  for (let i = 0; i < 46; i++) {
    const x = r.range(-20, 1960), y = WATER + 30 + Math.pow(r(), 0.7) * 240;
    if (x > 760 && x < 1160 && y < 1000) continue;
    const s = 16 + (y - WATER) * 0.14;
    lotus += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(s)}" ry="${n(s * 0.36)}" fill="${r.pick(['#2f5a3a', '#3a6a42', '#28503a'])}"/>`;
    lotus += `<path d="M${n(x)} ${n(y)}L${n(x + s * 0.9)} ${n(y - s * 0.08)}" stroke="#1a3424" stroke-width="2"/>`;
    lotus += `<ellipse cx="${n(x - s * 0.2)}" cy="${n(y - s * 0.1)}" rx="${n(s * 0.5)}" ry="${n(s * 0.14)}" fill="#6a9a5a" opacity="0.5"/>`;
    if (r() < 0.3) {
      // lotus flower on a stem
      const fx = x + r.range(-10, 10), fy = y - s * r.range(1.2, 2.2), k = s / 30;
      lotus += `<path d="M${n(x)} ${n(y)}Q${n(fx + 4)} ${n((y + fy) / 2)} ${n(fx)} ${n(fy)}" stroke="#2f5a3a" stroke-width="2.5" fill="none"/>`;
      for (const [a, sc, col] of [[-50, 0.8, '#e88ab0'], [50, 0.8, '#e88ab0'], [-22, 1, '#f5b8cf'], [22, 1, '#f5b8cf'], [0, 1.05, '#fdd8e6']]) {
        lotus += `<path d="M0 0Q-9 -16 0 -30Q9 -16 0 0Z" transform="translate(${n(fx)} ${n(fy)}) rotate(${a}) scale(${n(k * sc)})" fill="${col}"/>`;
      }
    }
  }
  mid += lotus;

  // ---------- near: plum branch, bamboo, string of lanterns ----------
  let near = `<defs>
    ${flowerSymbol(`${P}-plum`, { petal: '#fff1f3', edge: '#e8a0b4', center: '#c0405a', size: 11 })}
    ${flowerSymbol(`${P}-plum2`, { petal: '#f7b6c8', edge: '#d0708e', center: '#8a2040', size: 10 })}
  </defs>`;
  near += bamboo(r, 1800, 1980, -40, 1080, 9, ['#1f3a2a', '#26442f', '#2c4a34', '#18301f']);
  near += bamboo(r, -40, 90, -40, 1080, 6, ['#1f3a2a', '#26442f', '#18301f']);
  const plum = growTree(r, { x: -30, y: 60, angle: 0.25, len: 170, width: 34, depth: 6, spread: 0.7, decay: 0.72, wobble: 0.7, gravity: 0.25, forks: [2, 2], minLen: 12 });
  for (const b of plum.branches) near += `<path d="${b.d}" fill="#1a1012"/>`;
  for (const b of plum.branches) {
    if (b.depth > 4) continue;
    for (const [px, py] of b.pts) if (r() < 0.45) near += `<use href="#${P}-plum${r() < 0.6 ? '' : '2'}" transform="translate(${n(px + r.gauss() * 4)} ${n(py + r.gauss() * 4)}) rotate(${n(r.range(0, 72))}) scale(${n(r.range(0.6, 1.1))})"/>`;
  }
  for (const [tx, ty] of plum.tips) near += `<circle cx="${n(tx)}" cy="${n(ty)}" r="3.5" fill="#c0405a"/>`;
  // lantern string across the top
  const string = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20; string.push([u * 2000 - 40, 40 + Math.sin(u * Math.PI) * 70 + Math.sin(u * Math.PI * 3) * 6]); }
  near += `<path d="${smooth(string)}" stroke="#2a1a10" stroke-width="3" fill="none"/>`;
  const sprites = [];
  const texts = ['福', '围棋', '福', '吉祥', '福', '围棋', '福', '如意', '福'];
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    const x = u * 2000 - 40, y = 40 + Math.sin(u * Math.PI) * 70 + Math.sin(u * Math.PI * 3) * 6;
    const k = i % 2 ? 0.85 : 1;
    sprites.push({ x: x - 40 * k, y: y - 2, w: 80 * k, h: 180 * k, markup: `<g transform="scale(${k})">${lanternMarkup(P, texts[i])}</g>`, cls: 'scn-sway', origin: '50% 0%', dur: 5 + (i % 3), delay: -i * 0.7 });
  }
  // lanterns hanging from the pavilion eaves
  sprites.push({ x: 400 - 300 - 30, y: 420 - 70, w: 60, h: 135, markup: `<g transform="scale(0.75)">${lanternMarkup(P, '福')}</g>`, cls: 'scn-sway', origin: '50% 0%', dur: 6 });
  sprites.push({ x: 400 + 300 - 30, y: 420 - 70, w: 60, h: 135, markup: `<g transform="scale(0.75)">${lanternMarkup(P, '福')}</g>`, cls: 'scn-sway', origin: '50% 0%', dur: 5.4, delay: -2 });

  // ---------- dynamic ----------
  const skyL = makeSkyLanterns(rng(31));
  const flies = new Motes({ count: 30, color: '#ffe08a', area: { x0: 0, x1: W, y0: 640, y1: 1060 }, size: [4, 9], mode: 'firefly', seed: 41 });
  const sparks = new Motes({ count: 0, color: '#ffcf70', size: [5, 11], mode: 'spark' });
  const petals = new Fall({ count: 16, seed: 3, size: [9, 14], speed: [30, 55], sway: 30, wind: 20, sprites: [petalSprite('#fff1f3', '#e8a0b4'), petalSprite('#f7b6c8', '#c0506e')], area: { x0: -100, x1: 900, y0: -40, y1: H + 40 } });
  const fw = new Fireworks(['#ffd36b', '#ff5a4a', '#ffffff', '#ffb0d0']);
  const rip = new Ripples('rgba(255,230,190,', 0.25);
  let ripT = 2;
  const glowImg = glowSprite('#ffb050', 64);
  return {
    bg: '#141a3c',
    focus: [1180, 540],
    startTime: 40,
    layers: [
      { depth: 0.04, svg: sky },
      { depth: 0.1, svg: far },
      { depth: 0.12, canvas: 'sky' },
      { depth: 0.2, svg: near2 },
      { depth: 0.35, svg: mid },
      { depth: 0.35, canvas: 'water', rect: [-50, 810, 2020, 280] },
      { depth: 0.6, svg: near, sprites },
      { depth: 0.8, canvas: 'fx' },
    ],
    frame(ctx, t, dt) {
      drawSkyLanterns(ctx.sky, skyL, t, dt, glowImg);
      fw.update(dt);
      fw.draw(ctx.sky);
      // moon & lantern reflections shimmering on the pond
      const c = ctx.water;
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 34; i++) {
        const row = i / 34, y = WATER + 8 + row * 240;
        const x = 1330 + Math.sin(i * 7.31 + t * (0.4 + (i % 4) * 0.1)) * (14 + row * 70);
        const a = (0.5 + 0.5 * Math.sin(t * 2 + i * 1.3)) * (1 - row * 0.7) * 0.45;
        c.strokeStyle = `rgba(255,240,200,${a.toFixed(3)})`;
        c.lineWidth = 1.5 + row * 2.5;
        c.beginPath(); c.moveTo(x - 12 - row * 26, y); c.lineTo(x + 12 + row * 26, y); c.stroke();
      }
      for (let i = 0; i < 18; i++) {
        const row = i / 18, y = WATER + 10 + row * 150;
        const x = 400 + Math.sin(i * 3.1 + t * 0.5) * (60 + row * 120);
        const a = (0.5 + 0.5 * Math.sin(t * 1.6 + i)) * (1 - row) * 0.35;
        c.strokeStyle = `rgba(255,150,70,${a.toFixed(3)})`;
        c.lineWidth = 2 + row * 2;
        c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x + 20, y); c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
      ripT -= dt;
      if (ripT < 0) { rip.add(Math.random() * W, WATER + 40 + Math.random() * 200, 36, 3, 2); ripT = 1.5 + Math.random() * 3; }
      rip.update(dt);
      rip.draw(c);
      const f = ctx.fx;
      petals.update(dt, t); petals.draw(f);
      flies.update(dt, t); flies.draw(f, t);
      sparks.update(dt, t); sparks.draw(f, t);
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') { sparks.burst(x, y, 28, 260); petals.burst(x, y, 8, 200); }
      else if (kind === 'atari') rip.add(960, WATER + 100, 120, 2.5, 3);
      else if (kind === 'win') { fw.launch(10, 200, 1700); for (let i = 0; i < 14; i++) skyL.push(newSkyLantern(rng(i + 100), true)); }
      else if (kind === 'lose') petals.blow(-200);
    },
  };
}

// ---------- sky lanterns (kongming) ----------
function newSkyLantern(r, fresh = false) {
  return { x: r.range(-40, W + 40), y: fresh ? H + r.range(0, 300) : r.range(80, H), s: r.range(10, 24), vy: r.range(10, 22), ph: r.range(0, 6), f: r.range(0.6, 1.4), r };
}
function makeSkyLanterns(r) {
  const out = [];
  for (let i = 0; i < 22; i++) out.push(newSkyLantern(r));
  return out;
}
function drawSkyLanterns(c, list, t, dt, glow) {
  for (let i = list.length - 1; i >= 0; i--) {
    const l = list[i];
    l.y -= l.vy * dt * (l.s / 18);
    l.x += Math.sin(t * 0.3 + l.ph) * 6 * dt + 4 * dt;
    if (l.y < -60) {
      if (list.length > 22) { list.splice(i, 1); continue; }
      Object.assign(l, newSkyLantern(l.r, true));
    }
    const fl = 0.8 + 0.2 * Math.sin(t * 7 * l.f + l.ph);
    const s = l.s;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.5 * fl;
    c.drawImage(glow, l.x - s * 2.2, l.y - s * 2, s * 4.4, s * 4.4);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    const g = c.createLinearGradient(l.x, l.y - s, l.x, l.y + s);
    g.addColorStop(0, '#ffcf80');
    g.addColorStop(0.6, '#ff9a40');
    g.addColorStop(1, '#ffe8a0');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(l.x - s * 0.55, l.y - s * 0.75);
    c.lineTo(l.x + s * 0.55, l.y - s * 0.75);
    c.lineTo(l.x + s * 0.42, l.y + s * 0.7);
    c.lineTo(l.x - s * 0.42, l.y + s * 0.7);
    c.closePath();
    c.fill();
    c.fillStyle = `rgba(255,255,220,${(0.7 * fl).toFixed(3)})`;
    c.beginPath();
    c.ellipse(l.x, l.y + s * 0.62, s * 0.22, s * 0.1, 0, 0, Math.PI * 2);
    c.fill();
  }
}

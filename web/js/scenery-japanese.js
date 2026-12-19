// Grandmaster Go – scenery: Shinto shrine on a snowy night (神社 / 囲碁 / 碁).
import { rng, n, poly, smooth, ridge, blob, cloud, lin, rad, roofPath, blurFilter, stars, W, H } from './scenery-lib.js';
import { Fall, Motes, Fireworks, snowSprite } from './scenery-fx.js';

const VX = 960, VY = 560; // vanishing point of the torii path

/** A torii gate in perspective, k = scale (1 = nearest). */
function torii(P, k, fog, { shimenawa = false, plaque = false } = {}) {
  const half = 800 * k, top = VY - 540 * k, base = VY + 560 * k;
  const pw = 46 * k;
  const col = fog > 0 ? `url(#${P}-vermf)` : `url(#${P}-verm)`;
  let s = `<g opacity="${n(1 - fog * 0.75)}">`;
  // pillars (hashira) with black footing (nemaki)
  for (const sd of [-1, 1]) {
    const x = VX + sd * half;
    s += `<path d="M${n(x - pw * 0.5)} ${n(base)}L${n(x - pw * 0.42)} ${n(top + 70 * k)}L${n(x + pw * 0.42)} ${n(top + 70 * k)}L${n(x + pw * 0.5)} ${n(base)}Z" fill="${col}"/>`;
    s += `<rect x="${n(x - pw * 0.56)}" y="${n(base - 60 * k)}" width="${n(pw * 1.12)}" height="${n(60 * k)}" fill="#141218"/>`;
    s += `<path d="M${n(x + pw * 0.1)} ${n(base - 60 * k)}L${n(x + pw * 0.12)} ${n(top + 80 * k)}" stroke="#ff8a6a" stroke-width="${n(4 * k)}" opacity="${n(0.3 * (1 - fog))}"/>`;
  }
  // nuki (lower tie beam)
  const ny = top + 150 * k;
  s += `<rect x="${n(VX - half - 70 * k)}" y="${n(ny)}" width="${n(half * 2 + 140 * k)}" height="${n(30 * k)}" fill="${col}"/>`;
  // gakuzuka (central strut)
  s += `<rect x="${n(VX - 14 * k)}" y="${n(top + 70 * k)}" width="${n(28 * k)}" height="${n(80 * k)}" fill="${col}"/>`;
  // shimaki + kasagi (top beams, black-capped, curving up at the ends)
  const kw = half + 150 * k;
  s += `<path d="M${n(VX - kw + 30 * k)} ${n(top + 44 * k)}L${n(VX + kw - 30 * k)} ${n(top + 44 * k)}L${n(VX + kw - 36 * k)} ${n(top + 72 * k)}L${n(VX - kw + 36 * k)} ${n(top + 72 * k)}Z" fill="${col}"/>`;
  s += `<path d="M${n(VX - kw)} ${n(top - 10 * k)}Q${n(VX - kw * 0.6)} ${n(top + 18 * k)} ${n(VX)} ${n(top + 18 * k)}Q${n(VX + kw * 0.6)} ${n(top + 18 * k)} ${n(VX + kw)} ${n(top - 10 * k)}L${n(VX + kw - 10 * k)} ${n(top + 44 * k)}Q${n(VX + kw * 0.6)} ${n(top + 50 * k)} ${n(VX)} ${n(top + 50 * k)}Q${n(VX - kw * 0.6)} ${n(top + 50 * k)} ${n(VX - kw + 10 * k)} ${n(top + 44 * k)}Z" fill="#17141a"/>`;
  // snow on the kasagi
  s += `<path d="M${n(VX - kw + 4 * k)} ${n(top - 8 * k)}Q${n(VX - kw * 0.6)} ${n(top + 20 * k)} ${n(VX)} ${n(top + 20 * k)}Q${n(VX + kw * 0.6)} ${n(top + 20 * k)} ${n(VX + kw - 4 * k)} ${n(top - 8 * k)}Q${n(VX + kw * 0.6)} ${n(top + 2 * k)} ${n(VX)} ${n(top + 2 * k)}Q${n(VX - kw * 0.6)} ${n(top + 2 * k)} ${n(VX - kw + 4 * k)} ${n(top - 8 * k)}Z" fill="url(#${P}-snowcap)"/>`;
  s += `<path d="M${n(VX - half - 60 * k)} ${n(ny + 2 * k)}h${n(half * 2 + 120 * k)}" stroke="#eef3ff" stroke-width="${n(6 * k)}" stroke-linecap="round" opacity="0.9"/>`;
  if (plaque) {
    s += `<rect x="${n(VX - 40 * k)}" y="${n(top + 58 * k)}" width="${n(80 * k)}" height="${n(130 * k)}" fill="#17141a"/>`;
    s += `<rect x="${n(VX - 33 * k)}" y="${n(top + 65 * k)}" width="${n(66 * k)}" height="${n(116 * k)}" fill="none" stroke="#d9a83a" stroke-width="${n(3 * k)}"/>`;
    s += `<text x="${n(VX)}" y="${n(top + 116 * k)}" font-family="Brush JP" font-size="${n(44 * k)}" text-anchor="middle" fill="#f0c860">神</text>`;
    s += `<text x="${n(VX)}" y="${n(top + 166 * k)}" font-family="Brush JP" font-size="${n(44 * k)}" text-anchor="middle" fill="#f0c860">社</text>`;
  }
  if (shimenawa) {
    // straw rope swag with shide paper strips
    const ry = ny + 150 * k;
    const x0 = VX - half + pw * 0.5, x1 = VX + half - pw * 0.5;
    const rope = `M${n(x0)} ${n(ny + 26 * k)}Q${n(VX)} ${n(ry + 70 * k)} ${n(x1)} ${n(ny + 26 * k)}`;
    s += `<path d="${rope}" stroke="#8a7440" stroke-width="${n(30 * k)}" fill="none" stroke-linecap="round"/>`;
    s += `<path d="${rope}" stroke="#d8c48a" stroke-width="${n(22 * k)}" fill="none" stroke-dasharray="${n(10 * k)} ${n(8 * k)}" stroke-linecap="round"/>`;
    s += `<path d="${rope}" stroke="#f4f6ff" stroke-width="${n(8 * k)}" fill="none" opacity="0.7" transform="translate(0 ${n(-11 * k)})"/>`;
    for (let i = 1; i < 8; i++) {
      const u = i / 8;
      const x = x0 + (x1 - x0) * u;
      const y = (1 - u) * (1 - u) * (ny + 26 * k) + 2 * u * (1 - u) * (ry + 70 * k) + u * u * (ny + 26 * k) + 12 * k;
      s += shide(x, y, k * 1.1);
      if (i % 2) s += `<path d="M${n(x)} ${n(y)}q${n(-6 * k)} ${n(30 * k)} 0 ${n(60 * k)}q${n(6 * k)} ${n(10 * k)} 0 ${n(20 * k)}" stroke="#c8b070" stroke-width="${n(5 * k)}" fill="none"/>`;
    }
  }
  s += '</g>';
  return s;
}

function shide(x, y, k) {
  // zig-zag paper streamer
  const w = 14 * k, h = 18 * k;
  return `<path d="M${n(x)} ${n(y)}h${n(w)}l${n(-4 * k)} ${n(h)}h${n(w * 0.8)}l${n(-4 * k)} ${n(h)}h${n(w * 0.8)}l${n(-4 * k)} ${n(h)}h${n(-w * 0.9)}l${n(4 * k)} ${n(-h + 4 * k)}h${n(-w * 0.8)}l${n(4 * k)} ${n(-h)}h${n(-w * 0.8)}Z" fill="#f6f7fb" stroke="#c9ccd8" stroke-width="${n(0.8 * k)}"/>`;
}

function ishidoro(P, x, y, k) {
  // stone lantern with a snow cap (glow sprite added separately)
  const X = (v) => n(x + v * k), Y = (v) => n(y - v * k), S = (v) => n(v * k);
  let s = `<ellipse cx="${n(x)}" cy="${n(y + 2 * k)}" rx="${S(60)}" ry="${S(10)}" fill="#0a0e1a" opacity="0.5"/>`;
  s += `<rect x="${X(-40)}" y="${Y(16)}" width="${S(80)}" height="${S(16)}" fill="url(#${P}-st)"/>`;
  s += `<rect x="${X(-16)}" y="${Y(120)}" width="${S(32)}" height="${S(104)}" fill="url(#${P}-st)"/>`;
  s += `<path d="M${X(-22)} ${Y(120)}L${X(22)} ${Y(120)}L${X(42)} ${Y(136)}L${X(-42)} ${Y(136)}Z" fill="url(#${P}-st)"/>`;
  s += `<rect x="${X(-30)}" y="${Y(196)}" width="${S(60)}" height="${S(60)}" fill="url(#${P}-st)"/>`;
  s += `<rect x="${X(-18)}" y="${Y(186)}" width="${S(36)}" height="${S(40)}" fill="url(#${P}-fire)"/>`;
  s += `<path d="M${X(-70)} ${Y(200)}Q${X(-76)} ${Y(214)} ${X(-64)} ${Y(218)}Q${X(-30)} ${Y(212)} ${X(-10)} ${Y(244)}L${X(10)} ${Y(244)}Q${X(30)} ${Y(212)} ${X(64)} ${Y(218)}Q${X(76)} ${Y(214)} ${X(70)} ${Y(200)}Z" fill="#4a4e5e"/>`;
  s += `<path d="M${X(-62)} ${Y(219)}Q${X(-30)} ${Y(214)} ${X(-10)} ${Y(246)}L${X(10)} ${Y(246)}Q${X(30)} ${Y(214)} ${X(62)} ${Y(219)}Q${X(30)} ${Y(226)} ${X(0)} ${Y(254)}Q${X(-30)} ${Y(226)} ${X(-62)} ${Y(219)}Z" fill="#eef3ff"/>`;
  s += `<path d="M${X(0)} ${Y(274)}Q${X(12)} ${Y(258)} ${X(9)} ${Y(250)}L${X(-9)} ${Y(250)}Q${X(-12)} ${Y(258)} ${X(0)} ${Y(274)}Z" fill="#5a5e6e"/>`;
  s += `<path d="M${X(-6)} ${Y(270)}Q${X(0)} ${Y(278)} ${X(6)} ${Y(270)}" stroke="#eef3ff" stroke-width="${S(4)}" fill="none"/>`;
  return s;
}

function chochin(text, P) {
  // paper lantern 70×150, hook at (35,0)
  const chars = [...text];
  const fs = chars.length > 1 ? 30 : 46;
  let t = '';
  chars.forEach((ch, i) => { t += `<text x="35" y="${n(chars.length > 1 ? 74 + i * 34 : 94)}" font-family="Brush JP" font-size="${fs}" text-anchor="middle" fill="#1a1010">${ch}</text>`; });
  let ribs = '';
  for (let y = 40; y < 128; y += 8) ribs += `<path d="M8 ${y}Q35 ${y + 4} 62 ${y}" stroke="#b07a3a" stroke-width="1" fill="none" opacity="0.5"/>`;
  return `<path d="M35 0V20" stroke="#1a1410" stroke-width="2"/>
    <ellipse cx="35" cy="80" rx="60" ry="70" fill="url(#${P}-cglow)"/>
    <rect x="18" y="18" width="34" height="14" rx="3" fill="#1a1410"/>
    <path d="M18 32Q2 80 18 128H52Q68 80 52 32Z" fill="url(#${P}-paper)"/>
    ${ribs}${t}
    <path d="M18 32Q2 80 18 128" stroke="#c8372d" stroke-width="3" fill="none" opacity="0.7"/>
    <path d="M52 32Q68 80 52 128" stroke="#c8372d" stroke-width="3" fill="none" opacity="0.7"/>
    <rect x="18" y="126" width="34" height="12" rx="3" fill="#1a1410"/>
    <path d="M35 138v12" stroke="#c8372d" stroke-width="3"/>`;
}

function cedar(r, x, base, h, col, snow) {
  const w = h * 0.26;
  let s = `<rect x="${n(x - w * 0.05)}" y="${n(base - h * 0.2)}" width="${n(w * 0.1)}" height="${n(h * 0.2)}" fill="${col}"/>`;
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers;
    const ty = base - h * 0.15 - u * h * 0.85, tw = w * (1 - u * 0.85);
    s += `<path d="M${n(x - tw)} ${n(ty)}Q${n(x)} ${n(ty - h * 0.2)} ${n(x + tw)} ${n(ty)}Q${n(x)} ${n(ty - h * 0.06)} ${n(x - tw)} ${n(ty)}Z" fill="${col}"/>`;
    if (snow) s += `<path d="M${n(x - tw * 0.7)} ${n(ty - h * 0.06)}Q${n(x)} ${n(ty - h * 0.19)} ${n(x + tw * 0.5)} ${n(ty - h * 0.08)}" stroke="${snow}" stroke-width="${n(h * 0.008)}" fill="none" stroke-linecap="round" opacity="0.45"/>`;
  }
  return s;
}

/** Builds the shrine scene spec. */
export function build({ uid }) {
  const P = uid + 'jp';
  const r = rng(2026);
  // ---------- sky ----------
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#03060f'], [0.4, '#0b1430'], [0.7, '#1a2650'], [1, '#2a3560']])}
    ${rad(`${P}-moon`, [[0, '#ffffff'], [0.75, '#eef2ff'], [1, '#c9d4f0']], 0.45, 0.42, 0.6)}
    ${rad(`${P}-mglow`, [[0, '#dfe8ff', 0.5], [0.25, '#a8b8e8', 0.2], [1, '#7080c0', 0]])}
    ${lin(`${P}-cl`, [[0, '#a8b4d8'], [0.3, '#4a5680'], [1, '#1a2244']])}
    ${lin(`${P}-mtn`, [[0, '#1a2448'], [1, '#2a3560']])}
    ${blurFilter(`${P}-b3`, 3)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  sky += stars(r, 260, { y1: 600, maxR: 1.8, color: '#e8eeff' });
  sky += `<ellipse cx="1450" cy="210" rx="520" ry="460" fill="url(#${P}-mglow)"/>`;
  sky += `<circle cx="1450" cy="210" r="98" fill="url(#${P}-moon)"/>`;
  for (const [cx, cy, rr] of [[1420, 190, 16], [1478, 240, 22], [1470, 175, 9], [1425, 240, 8]]) sky += `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#c9d2ea" opacity="0.45"/>`;
  let cl = '';
  for (let i = 0; i < 10; i++) {
    const x = r.range(-200, 1800), y = r.range(120, 420);
    cl += `<path d="${cloud(r, x, y, r.range(320, 640), r.range(36, 70), 8)}" fill="url(#${P}-cl)" opacity="${n(r.range(0.5, 0.85))}"/>`;
  }
  cl += `<path d="${cloud(r, 1300, 252, 360, 40, 7)}" fill="url(#${P}-cl)" opacity="0.8"/>`;
  sky += `<g filter="url(#${P}-b3)">${cl}</g>`;
  sky += `<path d="${ridge(r, { y: 470, amp: 90, rough: 0.55, bottom: 800 })}" fill="url(#${P}-mtn)"/>`;
  // cedar forest
  let forest = '';
  for (let i = 0; i < 70; i++) {
    const x = r.range(-40, 1960), h = r.range(180, 360);
    forest += cedar(r, x, r.range(600, 640), h, r.pick(['#0d1530', '#101a36', '#0b1228']), '#8a9ac8');
  }
  sky += forest;

  // ---------- path, torii tunnel ----------
  let mid = `<defs>
    ${lin(`${P}-verm`, [[0, '#9a2414'], [0.35, '#e2553a'], [0.65, '#d24a30'], [1, '#7a1a10']], 0, 0, 1, 0)}
    ${lin(`${P}-vermf`, [[0, '#6a2a3a'], [1, '#8a3a40']], 0, 0, 1, 0)}
    ${lin(`${P}-snowcap`, [[0, '#ffffff'], [1, '#c8d4f0']])}
    ${lin(`${P}-ground`, [[0, '#4a5680'], [0.3, '#8a9ac4'], [1, '#c8d2ec']])}
    ${lin(`${P}-path`, [[0, '#5a5e78'], [1, '#9a9cb0']])}
    ${lin(`${P}-st`, [[0, '#8a8e9e'], [0.6, '#5e6274'], [1, '#3a3e4e']], 0, 0, 1, 0.3)}
    ${rad(`${P}-fire`, [[0, '#fff2c4'], [0.5, '#ffb84a'], [1, '#d4762a']])}
    ${rad(`${P}-pglow`, [[0, '#ffb060', 0.35], [1, '#ff9040', 0]])}
    ${lin(`${P}-hall`, [[0, '#2a1a20'], [1, '#160e14']])}
  </defs>`;
  // snowy ground
  mid += `<path d="M-40 ${VY + 40}L${W + 40} ${VY + 40}L${W + 40} ${H + 40}L-40 ${H + 40}Z" fill="url(#${P}-ground)"/>`;
  // stone path converging to the vanishing point
  mid += `<path d="M${VX - 30} ${VY + 40}L${VX + 30} ${VY + 40}L${VX + 520} ${H + 40}L${VX - 520} ${H + 40}Z" fill="url(#${P}-path)"/>`;
  for (let i = 0; i < 16; i++) {
    const z = Math.pow(i / 16, 1.8);
    const y = VY + 40 + z * (H - VY);
    const hw = 30 + z * 490;
    mid += `<path d="M${n(VX - hw)} ${n(y)}H${n(VX + hw)}" stroke="#40445a" stroke-width="${n(1 + z * 3)}" opacity="0.6"/>`;
  }
  // snow drifts along the path edges
  for (let i = 0; i < 40; i++) {
    const z = r(), y = VY + 50 + z * (H - VY), side = r.sign();
    const x = VX + side * (30 + ((y - VY - 40) / (H - VY)) * 490) + side * r.range(0, 40);
    mid += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(10 + z * 60)}" ry="${n(3 + z * 12)}" fill="#e8eeff" opacity="0.8"/>`;
  }
  // shrine hall at the end of the path
  const hy = VY + 40;
  mid += `<rect x="${VX - 70}" y="${hy - 70}" width="140" height="70" fill="url(#${P}-hall)"/>`;
  mid += `<rect x="${VX - 50}" y="${hy - 56}" width="100" height="50" fill="#ffb054" opacity="0.6"/>`;
  const hr = roofPath(VX, hy - 70, 230, 70, { lift: 14, ridgeW: 0.5 });
  mid += `<path d="${hr.body}" fill="#2a2632"/><path d="${hr.body}" fill="#dfe6ff" opacity="0.5" transform="translate(0 -3)"/>`;
  mid += `<ellipse cx="${VX}" cy="${hy - 30}" rx="200" ry="90" fill="url(#${P}-pglow)"/>`;
  // torii from far to near; stone lanterns in between
  const gates = 11;
  const sprites = [];
  for (let i = gates - 1; i >= 0; i--) {
    const k = 0.92 / (1 + i * 0.55);
    const fog = Math.min(0.85, i * 0.1);
    mid += torii(P, k, fog, { shimenawa: i === 0, plaque: i === 0 });
    if (i > 0 && i < 6) {
      const lk = 1 / (1 + (i - 0.5) * 0.55);
      for (const sd of [-1, 1]) {
        const lx = VX + sd * 980 * lk, ly = VY + 560 * lk;
        mid += ishidoro(P, lx, ly, lk * 1.2);
        sprites.push({ x: lx - 70 * lk * 1.2, y: ly - 260 * lk * 1.2, w: 140 * lk * 1.2, h: 140 * lk * 1.2, markup: `<defs>${rad(`${P}-lg${i}${sd}`, [[0, '#ffc870', 0.65], [1, '#ff9a40', 0]])}</defs><ellipse cx="${n(70 * lk * 1.2)}" cy="${n(70 * lk * 1.2)}" rx="${n(70 * lk * 1.2)}" ry="${n(70 * lk * 1.2)}" fill="url(#${P}-lg${i}${sd})"/>`, cls: 'scn-flicker', dur: 2.5 + i * 0.3, delay: -i });
      }
    }
  }

  // ---------- foreground: sacred tree, sign board, ema rack ----------
  let near = `<defs>
    ${lin(`${P}-bark`, [[0, '#1a1414'], [0.45, '#4a3a36'], [1, '#141010']], 0, 0, 1, 0)}
    ${lin(`${P}-wood`, [[0, '#7a5a3a'], [1, '#4a3420']], 0, 0, 1, 0)}
    ${lin(`${P}-ema`, [[0, '#e0c090'], [1, '#b8915a']])}
    ${lin(`${P}-paper`, [[0, '#fff8e0'], [0.5, '#ffe2a0'], [1, '#f0b860']], 0, 0, 1, 0)}
    ${rad(`${P}-cglow`, [[0, '#ffd890', 0.55], [1, '#ffb050', 0]])}
    ${lin(`${P}-snowg`, [[0, '#f4f7ff'], [1, '#b8c4e4']])}
  </defs>`;
  // snow banks at the bottom corners
  near += `<path d="M-40 1000Q200 960 420 1010Q480 1040 500 1100H-40Z" fill="url(#${P}-snowg)"/>`;
  near += `<path d="M1960 990Q1700 960 1460 1020Q1420 1050 1400 1100H1960Z" fill="url(#${P}-snowg)"/>`;
  // sacred tree (goshinboku) with shimenawa, far right
  near += `<path d="M1760 1100C1740 900 1770 600 1740 300C1730 150 1760 0 1770 -40H1990V1100Z" fill="url(#${P}-bark)"/>`;
  for (let i = 0; i < 26; i++) {
    const y = r.range(0, 1050);
    near += `<path d="M${n(1755 + r.range(0, 60))} ${n(y)}q${n(r.range(-6, 6))} ${n(r.range(30, 80))} 0 ${n(r.range(60, 140))}" stroke="#0e0a0a" stroke-width="${n(r.range(2, 5))}" fill="none" opacity="0.6"/>`;
  }
  near += `<path d="M1748 520Q1860 560 1990 520" stroke="#8a7440" stroke-width="30" fill="none" stroke-linecap="round"/>`;
  near += `<path d="M1748 520Q1860 560 1990 520" stroke="#d8c48a" stroke-width="22" fill="none" stroke-dasharray="10 8"/>`;
  near += `<path d="M1748 510Q1860 550 1990 510" stroke="#f4f6ff" stroke-width="7" fill="none" opacity="0.7"/>`;
  for (const [x, y] of [[1790, 545], [1850, 552], [1910, 548]]) near += shide(x, y, 1.3);
  // wooden sign board 囲碁神社 on posts, left
  const sx = 250, sy = 640;
  near += `<rect x="${sx - 90}" y="${sy}" width="14" height="400" fill="url(#${P}-wood)"/><rect x="${sx + 76}" y="${sy}" width="14" height="400" fill="url(#${P}-wood)"/>`;
  near += `<path d="M${sx - 120} ${sy + 10}L${sx} ${sy - 40}L${sx + 120} ${sy + 10}L${sx + 112} ${sy + 20}L${sx} ${sy - 26}L${sx - 112} ${sy + 20}Z" fill="#2a2024"/>`;
  near += `<path d="M${sx - 116} ${sy + 6}L${sx} ${sy - 44}L${sx + 116} ${sy + 6}" stroke="#eef3ff" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  near += `<rect x="${sx - 72}" y="${sy + 20}" width="144" height="310" fill="url(#${P}-wood)"/>`;
  near += `<rect x="${sx - 64}" y="${sy + 28}" width="128" height="294" fill="#d8bf90"/>`;
  for (let i = 0; i < 8; i++) near += `<path d="M${sx - 64 + r.range(4, 124)} ${sy + 30}v${r.range(60, 290)}" stroke="#a88a5a" stroke-width="1" opacity="0.5"/>`;
  near += ['囲', '碁', '神', '社'].map((ch, i) => `<text x="${sx}" y="${sy + 92 + i * 68}" font-family="Brush JP" font-size="64" text-anchor="middle" fill="#1a1010">${ch}</text>`).join('');
  near += `<rect x="${sx - 72}" y="${sy + 16}" width="144" height="8" fill="#eef3ff"/>`;
  // ema rack (votive plaques), bottom right
  const ex = 1460, ey = 800;
  near += `<rect x="${ex - 160}" y="${ey}" width="12" height="230" fill="url(#${P}-wood)"/><rect x="${ex + 148}" y="${ey}" width="12" height="230" fill="url(#${P}-wood)"/>`;
  near += `<path d="M${ex - 190} ${ey + 4}L${ex} ${ey - 30}L${ex + 190} ${ey + 4}L${ex + 180} ${ey + 14}L${ex} ${ey - 18}L${ex - 180} ${ey + 14}Z" fill="#3a2a24"/>`;
  near += `<path d="M${ex - 186} ${ey}L${ex} ${ey - 34}L${ex + 186} ${ey}" stroke="#eef3ff" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  for (const ry of [ey + 40, ey + 120]) {
    near += `<rect x="${ex - 154}" y="${ry}" width="308" height="6" fill="#4a3420"/>`;
    for (let x = ex - 140; x < ex + 140; x += r.range(26, 34)) {
      const rot = r.range(-8, 8);
      near += `<g transform="translate(${n(x)} ${ry + 6}) rotate(${n(rot)})"><path d="M0 0v6" stroke="#c8372d" stroke-width="1.5"/><path d="M-12 14L0 6L12 14V40H-12Z" fill="url(#${P}-ema)" stroke="#8a6a3a" stroke-width="1"/>
        <text x="0" y="33" font-family="Brush JP" font-size="14" text-anchor="middle" fill="#2a1a10">${r.pick(['勝', '夢', '心', '碁', '福', '吉', '和', '道'])}</text></g>`;
    }
  }
  // chōchin hanging from the nearest torii's nuki
  const k0 = 0.92, ny = VY - 540 * k0 + 150 * k0 + 30;
  const lanterns = [[230, '囲碁'], [450, '碁'], [740, '神社'], [1180, '神社'], [1470, '碁'], [1690, '囲碁']];
  lanterns.forEach(([x, txt], i) => sprites.push({ x: x - 35, y: ny, w: 70, h: 150, markup: chochin(txt, P), cls: 'scn-sway', origin: '50% 0%', dur: 5 + (i % 3) * 0.7, delay: -i * 0.9 }));

  // ---------- dynamic ----------
  const snowImg = snowSprite(32);
  const snowFar = new Fall({ count: 140, sprites: [snowImg], size: [3, 6], speed: [22, 40], sway: 14, wind: 8, spin: 0, flip: false, seed: 4, alpha: [0.45, 0.8] });
  const snowNear = new Fall({ count: 60, sprites: [snowImg], size: [7, 14], speed: [40, 70], sway: 24, wind: 12, spin: 0, flip: false, seed: 9, alpha: [0.6, 0.95] });
  const motes = new Motes({ count: 18, color: '#ffc870', area: { x0: 100, x1: W - 100, y0: 500, y1: 1000 }, size: [3, 7], mode: 'firefly', seed: 12 });
  const sparks = new Motes({ count: 0, color: '#ffd890', size: [5, 10], mode: 'spark' });
  const fw = new Fireworks(['#ffd36b', '#ff6b5b', '#ffffff', '#9ad0ff']);
  return {
    bg: '#0b1430',
    focus: [960, 540],
    startTime: 30,
    layers: [
      { depth: 0.04, svg: sky },
      { depth: 0.08, canvas: 'far' },
      { depth: 0.3, svg: mid, sprites },
      { depth: 0.6, svg: near },
      { depth: 0.8, canvas: 'fx' },
    ],
    frame(ctx, t, dt) {
      snowFar.update(dt, t);
      snowFar.draw(ctx.far);
      fw.update(dt);
      fw.draw(ctx.far);
      const f = ctx.fx;
      motes.update(dt, t);
      motes.draw(f, t);
      snowNear.update(dt, t);
      snowNear.draw(f);
      sparks.update(dt, t);
      sparks.draw(f, t);
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') { sparks.burst(x, y, 26, 240); snowNear.burst(x, y, 16, 200); }
      else if (kind === 'atari') { snowNear.blow(160); snowFar.blow(120); }
      else if (kind === 'win') { fw.launch(10, 250, 1670); sparks.burst(960, 300, 60, 400); }
      else if (kind === 'lose') { snowNear.blow(-240); snowFar.blow(-200); }
      else if (kind === 'thunder') { snowNear.blow(400); }
    },
  };
}

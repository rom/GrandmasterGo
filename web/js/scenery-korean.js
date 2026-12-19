// Grandmaster Go – scenery: Korean hanok courtyard in autumn (바둑 / 기원 / 수담).
import { rng, n, poly, smooth, ridge, blob, cloud, lin, rad, growTree, roofPath, blurFilter, W, H } from './scenery-lib.js';
import { Fall, Birds, leafSprite, Motes } from './scenery-fx.js';

function persimmonSymbol(id) {
  return `<symbol id="${id}" overflow="visible">
    <circle r="13" fill="url(#${id}-g)"/>
    <ellipse cx="-4" cy="-5" rx="4.5" ry="3" fill="#ffd9a0" opacity="0.6"/>
    <path d="M0 -12l5 -4l-1 5l6 1l-6 2l1 5l-5 -4l-5 4l1 -5l-6 -2l6 -1l-1 -5z" fill="#5d4a1e"/>
    <path d="M0 -16v-5" stroke="#4a3422" stroke-width="2"/>
  </symbol>${rad(`${id}-g`, [[0, '#ffb04a'], [0.6, '#f07a1c'], [1, '#c2470f']], 0.38, 0.35, 0.7)}`;
}

function magpie(x, y, k, flip = 1) {
  // perched magpie (까치): black head & back, white belly and shoulder patch, long iridescent tail
  const T = `translate(${n(x)} ${n(y)}) scale(${n(k * flip)} ${n(k)})`;
  return `<g transform="${T}">
    <path d="M-6 8 L-58 42 L-54 48 L-2 16Z" fill="#1f3a4a"/>
    <path d="M-6 8 L-58 42" stroke="#3d7f8f" stroke-width="2" opacity="0.7"/>
    <path d="M-12 -4 Q-14 -20 4 -22 Q22 -22 24 -10 Q26 6 8 14 Q-8 18 -12 -4Z" fill="#121317"/>
    <path d="M-8 2 Q2 16 16 6 Q14 16 2 18 Q-8 16 -8 2Z" fill="#f4f1ea"/>
    <path d="M-6 -8 Q4 -4 10 -12 Q4 -2 -6 0Z" fill="#eef2f4"/>
    <circle cx="20" cy="-22" r="9" fill="#121317"/>
    <path d="M28 -23 L38 -21 L28 -19Z" fill="#1b1b1b"/>
    <circle cx="22" cy="-24" r="1.6" fill="#ddd"/>
    <path d="M2 16 L-2 26 M8 15 L8 26" stroke="#2a2a2a" stroke-width="2"/>
  </g>`;
}

function onggi(r, x, y, w, h, P) {
  // glazed earthenware jar with lid
  let s = `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(w * 0.55)}" ry="${n(w * 0.12)}" fill="#1c140e" opacity="0.45"/>`;
  const body = `M${n(x - w * 0.28)} ${n(y)}C${n(x - w * 0.62)} ${n(y - h * 0.35)} ${n(x - w * 0.6)} ${n(y - h * 0.85)} ${n(x - w * 0.3)} ${n(y - h)}L${n(x + w * 0.3)} ${n(y - h)}C${n(x + w * 0.6)} ${n(y - h * 0.85)} ${n(x + w * 0.62)} ${n(y - h * 0.35)} ${n(x + w * 0.28)} ${n(y)}Z`;
  s += `<path d="${body}" fill="url(#${P}-jar)"/>`;
  // drip glaze band & incised plant pattern
  s += `<path d="M${n(x - w * 0.5)} ${n(y - h * 0.62)}Q${n(x)} ${n(y - h * 0.56)} ${n(x + w * 0.5)} ${n(y - h * 0.62)}" stroke="#2a1a10" stroke-width="2" fill="none" opacity="0.6"/>`;
  for (let i = 0; i < 3; i++) {
    const px = x + (i - 1) * w * 0.22;
    s += `<path d="M${n(px)} ${n(y - h * 0.2)}q${n(-w * 0.04)} ${n(-h * 0.12)} 0 ${n(-h * 0.3)}m0 ${n(h * 0.12)}q${n(w * 0.06)} ${n(-h * 0.04)} ${n(w * 0.08)} ${n(-h * 0.1)}m${n(-w * 0.08)} ${n(h * 0.04)}q${n(-w * 0.06)} ${n(-h * 0.04)} ${n(-w * 0.08)} ${n(-h * 0.1)}" stroke="#d7b38a" stroke-width="1.4" fill="none" opacity="0.45"/>`;
  }
  // specular sheen
  s += `<path d="M${n(x - w * 0.36)} ${n(y - h * 0.82)}Q${n(x - w * 0.5)} ${n(y - h * 0.5)} ${n(x - w * 0.34)} ${n(y - h * 0.2)}" stroke="#f3dcc0" stroke-width="${n(w * 0.05)}" fill="none" opacity="0.4" stroke-linecap="round"/>`;
  // lid
  s += `<ellipse cx="${n(x)}" cy="${n(y - h)}" rx="${n(w * 0.33)}" ry="${n(w * 0.07)}" fill="#3a2418"/>`;
  s += `<path d="M${n(x - w * 0.34)} ${n(y - h)}Q${n(x)} ${n(y - h - w * 0.28)} ${n(x + w * 0.34)} ${n(y - h)}Z" fill="url(#${P}-jar)"/>`;
  s += `<circle cx="${n(x)}" cy="${n(y - h - w * 0.16)}" r="${n(w * 0.04)}" fill="#2a1a10"/>`;
  return s;
}

function stoneWall(r, x0, x1, top, bottom, P) {
  let s = `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${bottom - top}" fill="#8c7d68"/>`;
  for (let y = top + 4; y < bottom; y += r.range(16, 22)) {
    for (let x = x0 + r.range(-20, 0); x < x1; x += r.range(26, 46)) {
      const w = r.range(22, 42), h = r.range(13, 19);
      s += `<path d="${blob(r, x + w / 2, y + h / 2, w / 2, h / 2, 8, 0.1)}" fill="${r.pick(['#b6aa94', '#a89a82', '#c2b7a2', '#9c8f79', '#b9ab8c'])}"/>`;
      s += `<path d="M${n(x + 4)} ${n(y + 3)}h${n(w * 0.6)}" stroke="#e1d8c4" stroke-width="1.5" opacity="0.5"/>`;
    }
  }
  // tile cap on top of the wall
  s += `<path d="M${x0} ${top + 4}L${x1} ${top + 4}L${x1} ${top - 10}Q${(x0 + x1) / 2} ${top - 20} ${x0} ${top - 10}Z" fill="#3c424c"/>`;
  s += `<path d="M${x0 - 6} ${top - 8}L${x1 + 6} ${top - 8}L${x1} ${top - 30}L${x0} ${top - 30}Z" fill="#454c58"/>`;
  for (let x = x0; x < x1; x += 11) s += `<path d="M${n(x)} ${top - 30}v22" stroke="#2b3038" stroke-width="2"/>`;
  s += `<rect x="${x0 - 4}" y="${top - 38}" width="${x1 - x0 + 8}" height="9" rx="4" fill="#2f343d"/>`;
  for (let x = x0; x < x1; x += 11) s += `<circle cx="${n(x + 5)}" cy="${top - 6}" r="4" fill="#4f5763"/>`;
  return s;
}

function hanok(r, P, cx, eaveY, w) {
  // main hall seen from the courtyard
  let s = '';
  const roofH = 250;
  const { body, eave, L, R } = roofPath(cx, eaveY, w, roofH, { lift: 46, ridgeW: 0.44, lip: 14, sag: 0.32 });
  // facade first (behind roof)
  const fx0 = cx - w * 0.4, fx1 = cx + w * 0.4, floorY = eaveY + 330;
  s += `<rect x="${n(fx0)}" y="${n(eaveY)}" width="${n(fx1 - fx0)}" height="${n(floorY - eaveY)}" fill="#3a2418"/>`;
  // beams with dancheong
  s += `<rect x="${n(fx0)}" y="${n(eaveY + 18)}" width="${n(fx1 - fx0)}" height="34" fill="url(#${P}-dan)"/>`;
  s += `<rect x="${n(fx0)}" y="${n(eaveY + 52)}" width="${n(fx1 - fx0)}" height="18" fill="url(#${P}-dan2)"/>`;
  s += `<rect x="${n(fx0)}" y="${n(eaveY + 70)}" width="${n(fx1 - fx0)}" height="6" fill="#1d2b2a"/>`;
  // bays
  const bays = 5;
  const bw = (fx1 - fx0) / bays;
  for (let i = 0; i < bays; i++) {
    const x = fx0 + i * bw;
    // lattice doors (hanji paper)
    const dx = x + 16, dw = bw - 32, dy = eaveY + 96, dh = floorY - dy - 50;
    s += `<rect x="${n(dx)}" y="${n(dy)}" width="${n(dw)}" height="${n(dh)}" fill="#efe3c8"/>`;
    s += `<rect x="${n(dx)}" y="${n(dy)}" width="${n(dw)}" height="${n(dh * 0.7)}" fill="url(#${P}-lat)"/>`;
    s += `<rect x="${n(dx)}" y="${n(dy + dh * 0.7)}" width="${n(dw)}" height="${n(dh * 0.3)}" fill="#6b3f26"/>`;
    s += `<rect x="${n(dx + 6)}" y="${n(dy + dh * 0.72)}" width="${n(dw - 12)}" height="${n(dh * 0.26)}" fill="none" stroke="#4a2a18" stroke-width="2"/>`;
    s += `<path d="M${n(dx + dw / 2)} ${n(dy)}v${n(dh)}" stroke="#4a2a18" stroke-width="4"/>`;
    s += `<rect x="${n(dx)}" y="${n(dy)}" width="${n(dw)}" height="${n(dh)}" fill="none" stroke="#5a341f" stroke-width="5"/>`;
    // warm light glowing through the paper
    s += `<rect x="${n(dx)}" y="${n(dy)}" width="${n(dw)}" height="${n(dh * 0.7)}" fill="url(#${P}-glow)" opacity="0.55"/>`;
  }
  // pillars
  for (let i = 0; i <= bays; i++) {
    const x = fx0 + i * bw;
    s += `<rect x="${n(x - 13)}" y="${n(eaveY + 70)}" width="26" height="${n(floorY - eaveY - 70)}" fill="url(#${P}-pillar)"/>`;
    // bracket (jusim-po) with dancheong colours
    s += `<path d="M${n(x - 30)} ${n(eaveY + 70)}h60l-8 14h-44z" fill="#2f7d6d"/>`;
    s += `<path d="M${n(x - 24)} ${n(eaveY + 74)}h48" stroke="#e8d8a8" stroke-width="2"/>`;
    s += `<circle cx="${n(x)}" cy="${n(eaveY + 78)}" r="5" fill="#c8372d"/>`;
  }
  // couplet boards (juryeon) on two pillars: 수담 / 반상
  const boards = [[fx0 + bw * 2, '수', '담'], [fx0 + bw * 3, '반', '상']];
  for (const [bx, a, b] of boards) {
    s += `<rect x="${n(bx - 17)}" y="${n(eaveY + 110)}" width="34" height="150" fill="#f2ead8" stroke="#6b3f26" stroke-width="3"/>`;
    s += `<text x="${n(bx)}" y="${n(eaveY + 165)}" font-family="Brush KR" font-size="40" text-anchor="middle" fill="#1d1712">${a}</text>`;
    s += `<text x="${n(bx)}" y="${n(eaveY + 225)}" font-family="Brush KR" font-size="40" text-anchor="middle" fill="#1d1712">${b}</text>`;
  }
  // wooden floor (maru) and stone foundation
  s += `<rect x="${n(fx0 - 30)}" y="${n(floorY - 50)}" width="${n(fx1 - fx0 + 60)}" height="20" fill="#8a5a36"/>`;
  s += `<rect x="${n(fx0 - 30)}" y="${n(floorY - 50)}" width="${n(fx1 - fx0 + 60)}" height="4" fill="#c08a5a"/>`;
  s += `<rect x="${n(fx0 - 60)}" y="${n(floorY - 30)}" width="${n(fx1 - fx0 + 120)}" height="70" fill="url(#${P}-gran)"/>`;
  for (let x = fx0 - 60; x < fx1 + 60; x += 92) s += `<path d="M${n(x)} ${n(floorY - 30)}v70" stroke="#8d877c" stroke-width="2"/>`;
  s += `<path d="M${n(fx0 - 60)} ${n(floorY + 5)}h${n(fx1 - fx0 + 120)}" stroke="#8d877c" stroke-width="2"/>`;
  // steps
  for (let i = 0; i < 3; i++) s += `<rect x="${n(cx - 110 - i * 14)}" y="${n(floorY + 40 + i * 18)}" width="${n(220 + i * 28)}" height="18" fill="${['#cfc8b8', '#c2bba9', '#b5ad9a'][i]}"/>`;
  // shadow under eaves
  s += `<rect x="${n(fx0)}" y="${n(eaveY)}" width="${n(fx1 - fx0)}" height="120" fill="url(#${P}-eshade)"/>`;
  // rafter ends under the eave (painted)
  for (let i = 0; i <= 44; i++) {
    const u = i / 44;
    const x = L[0] + (R[0] - L[0]) * u;
    const lift = 46 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
    const y = eaveY + 14 - lift;
    s += `<circle cx="${n(x)}" cy="${n(y + 8)}" r="7.5" fill="#2f7d6d"/>`;
    s += `<circle cx="${n(x)}" cy="${n(y + 8)}" r="5" fill="#f2ead8"/>`;
    s += `<circle cx="${n(x)}" cy="${n(y + 8)}" r="3" fill="${i % 2 ? '#c8372d' : '#3f5f8f'}"/>`;
  }
  const gTop = eaveY - roofH;
  // main roof face
  s += `<path d="${body}" fill="url(#${P}-roof)"/>`;
  s += `<clipPath id="${P}-rc"><path d="${body}"/></clipPath>`;
  let tiles = '';
  for (let x = L[0]; x < R[0]; x += 13) {
    tiles += `<path d="M${n(x)} ${n(gTop)}V${n(eaveY + 20)}" stroke="#262a31" stroke-width="3.2"/>`;
    tiles += `<path d="M${n(x + 4)} ${n(gTop)}V${n(eaveY + 20)}" stroke="#8992a0" stroke-width="1.6" opacity="0.55"/>`;
  }
  s += `<g clip-path="url(#${P}-rc)">${tiles}<rect x="${n(L[0])}" y="${n(gTop)}" width="${n(R[0] - L[0])}" height="${n(eaveY - gTop + 20)}" fill="url(#${P}-rshade)"/><rect x="${n(L[0])}" y="${n(gTop)}" width="${n(R[0] - L[0])}" height="${n(eaveY - gTop + 20)}" fill="url(#${P}-rsun)"/></g>`;
  // ridge (yongmaru) with stacked tiles and upturned ends
  const rx0 = cx - w * 0.22, rx1 = cx + w * 0.22;
  s += `<path d="M${n(rx0 - 40)} ${n(gTop - 34)}Q${n(rx0 - 20)} ${n(gTop - 6)} ${n(rx0)} ${n(gTop - 6)}L${n(rx1)} ${n(gTop - 6)}Q${n(rx1 + 20)} ${n(gTop - 6)} ${n(rx1 + 40)} ${n(gTop - 34)}L${n(rx1 + 36)} ${n(gTop + 10)}L${n(rx0 - 36)} ${n(gTop + 10)}Z" fill="#2b3038"/>`;
  for (let i = 0; i < 4; i++) s += `<path d="M${n(rx0 - 10)} ${n(gTop - 2 + i * 3.5)}H${n(rx1 + 10)}" stroke="#e8e2d4" stroke-width="1.6" opacity="0.7"/>`;
  // eave edge with round tile ends (maksae)
  s += `<path d="${eave}" fill="#2b3038"/>`;
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    const x = L[0] + (R[0] - L[0]) * u;
    const lift = 46 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
    s += `<circle cx="${n(x)}" cy="${n(eaveY + 6 - lift)}" r="5.5" fill="#59616d"/>`;
    s += `<circle cx="${n(x)}" cy="${n(eaveY + 6 - lift)}" r="2" fill="#343a43"/>`;
  }
  // hyeonpan signboard 기원
  const sy = eaveY + 22;
  s += `<g>
    <rect x="${n(cx - 128)}" y="${n(sy)}" width="256" height="98" rx="4" fill="#2f7d6d"/>
    <rect x="${n(cx - 120)}" y="${n(sy + 8)}" width="240" height="82" fill="#c8372d"/>
    <rect x="${n(cx - 112)}" y="${n(sy + 14)}" width="224" height="70" fill="url(#${P}-board)"/>
    <text x="${n(cx)}" y="${n(sy + 71)}" font-family="Brush KR" font-size="62" text-anchor="middle" fill="#f3d27a">기원</text>
    <circle cx="${n(cx - 116)}" cy="${n(sy + 49)}" r="3" fill="#f3d27a"/><circle cx="${n(cx + 116)}" cy="${n(sy + 49)}" r="3" fill="#f3d27a"/>
  </g>`;
  return s;
}

function gate(r, P, cx, eaveY, w) {
  let s = '';
  const doorTop = eaveY + 78, bottom = eaveY + 400;
  s += `<rect x="${n(cx - w * 0.42)}" y="${n(eaveY)}" width="${n(w * 0.84)}" height="${n(bottom - eaveY)}" fill="#3a2418"/>`;
  s += `<rect x="${n(cx - w * 0.42)}" y="${n(eaveY + 14)}" width="${n(w * 0.84)}" height="28" fill="url(#${P}-dan)"/>`;
  s += `<rect x="${n(cx - w * 0.42)}" y="${n(eaveY + 42)}" width="${n(w * 0.84)}" height="14" fill="url(#${P}-dan2)"/>`;
  // doors
  const dw = w * 0.32;
  for (const side of [-1, 1]) {
    const x = side < 0 ? cx - dw : cx;
    s += `<rect x="${n(x)}" y="${n(doorTop)}" width="${n(dw)}" height="${n(bottom - doorTop)}" fill="url(#${P}-door)"/>`;
    for (let k = 1; k < 6; k++) s += `<path d="M${n(x + (dw * k) / 6)} ${n(doorTop)}v${n(bottom - doorTop)}" stroke="#5c3a24" stroke-width="1.5" opacity="0.5"/>`;
    for (const yy of [0.12, 0.88]) s += `<rect x="${n(x + 4)}" y="${n(doorTop + (bottom - doorTop) * yy - 6)}" width="${n(dw - 8)}" height="12" fill="#3a2418"/>`;
    s += `<circle cx="${n(cx + side * 14)}" cy="${n(doorTop + (bottom - doorTop) * 0.62)}" r="7" fill="none" stroke="#c9a24a" stroke-width="3"/>`;
  }
  // taegeuk on the doors
  const R0 = dw * 0.62, ty = doorTop + (bottom - doorTop) * 0.4;
  s += `<g transform="translate(${n(cx)} ${n(ty)})">
    <circle r="${n(R0 + 6)}" fill="#f2ead8"/>
    <circle r="${n(R0)}" fill="#1f4e9a"/>
    <path d="M${n(-R0)} 0A${n(R0)} ${n(R0)} 0 0 1 ${n(R0)} 0A${n(R0 / 2)} ${n(R0 / 2)} 0 0 1 0 0A${n(R0 / 2)} ${n(R0 / 2)} 0 0 0 ${n(-R0)} 0Z" fill="#c8302a" transform="rotate(-25)"/>
    <circle r="${n(R0 + 6)}" fill="none" stroke="#c9a24a" stroke-width="3"/>
  </g>`;
  s += `<path d="M${n(cx)} ${n(doorTop)}v${n(bottom - doorTop)}" stroke="#2a180e" stroke-width="3"/>`;
  // pillars
  for (const x of [cx - w * 0.42, cx - dw - 10, cx + dw + 10, cx + w * 0.42]) s += `<rect x="${n(x - 12)}" y="${n(eaveY + 56)}" width="24" height="${n(bottom - eaveY - 56)}" fill="url(#${P}-pillar)"/>`;
  // threshold stones
  s += `<rect x="${n(cx - w * 0.5)}" y="${n(bottom)}" width="${n(w)}" height="26" fill="url(#${P}-gran)"/>`;
  // roof
  const { body, eave, L, R } = roofPath(cx, eaveY, w, 150, { lift: 36, ridgeW: 0.62, lip: 12, sag: 0.2 });
  s += `<path d="${body}" fill="url(#${P}-roof)"/>`;
  s += `<clipPath id="${P}-gc"><path d="${body}"/></clipPath>`;
  let tl = '';
  for (let x = L[0]; x < R[0]; x += 12) tl += `<path d="M${n(x)} ${n(eaveY - 170)}V${n(eaveY + 10)}" stroke="#262a31" stroke-width="3"/><path d="M${n(x + 4)} ${n(eaveY - 170)}V${n(eaveY + 10)}" stroke="#8992a0" stroke-width="1.4" opacity="0.5"/>`;
  s += `<g clip-path="url(#${P}-gc)">${tl}<rect x="${n(L[0])}" y="${n(eaveY - 170)}" width="${n(R[0] - L[0])}" height="190" fill="url(#${P}-rshade)"/><rect x="${n(L[0])}" y="${n(eaveY - 170)}" width="${n(R[0] - L[0])}" height="190" fill="url(#${P}-rsun)"/></g>`;
  s += `<path d="${eave}" fill="#2b3038"/>`;
  const rx0 = cx - w * 0.31, rx1 = cx + w * 0.31, ry = eaveY - 150;
  s += `<path d="M${n(rx0 - 34)} ${n(ry - 30)}Q${n(rx0 - 16)} ${n(ry - 6)} ${n(rx0)} ${n(ry - 6)}L${n(rx1)} ${n(ry - 6)}Q${n(rx1 + 16)} ${n(ry - 6)} ${n(rx1 + 34)} ${n(ry - 30)}L${n(rx1 + 30)} ${n(ry + 8)}L${n(rx0 - 30)} ${n(ry + 8)}Z" fill="#2b3038"/>`;
  for (let i = 0; i < 3; i++) s += `<path d="M${n(rx0 - 8)} ${n(ry - 2 + i * 3.5)}H${n(rx1 + 8)}" stroke="#e8e2d4" stroke-width="1.5" opacity="0.7"/>`;
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, x = L[0] + (R[0] - L[0]) * u, lift = 36 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
    s += `<circle cx="${n(x)}" cy="${n(eaveY + 5 - lift)}" r="5" fill="#59616d"/>`;
  }
  // small signboard 바둑 above the doors
  s += `<rect x="${n(cx - 70)}" y="${n(eaveY + 4)}" width="140" height="56" fill="#2f7d6d"/><rect x="${n(cx - 64)}" y="${n(eaveY + 9)}" width="128" height="46" fill="url(#${P}-board)"/>`;
  s += `<text x="${n(cx)}" y="${n(eaveY + 47)}" font-family="Brush KR" font-size="40" text-anchor="middle" fill="#f3d27a">바둑</text>`;
  return s;
}

/** Builds the Korean scene spec. */
export function build({ uid }) {
  const P = uid + 'ko';
  const r = rng(1392);
  // ---------- sky & ink-blue ridges ----------
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#3f74a8'], [0.4, '#86aecb'], [0.68, '#e4dcc6'], [1, '#f1dfbd']])}
    ${rad(`${P}-sun`, [[0, '#fff6dc', 0.95], [0.3, '#ffe9b8', 0.45], [1, '#ffd890', 0]])}
    ${blurFilter(`${P}-b6`, 6)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  sky += `<ellipse cx="820" cy="250" rx="600" ry="420" fill="url(#${P}-sun)"/>`;
  let cl = '';
  for (let i = 0; i < 8; i++) cl += `<path d="${cloud(r, r.range(-100, 1800), r.range(80, 330), r.range(280, 520), r.range(30, 60), 7)}" fill="#fff8ec" opacity="${n(r.range(0.35, 0.6))}"/>`;
  sky += `<g filter="url(#${P}-b6)">${cl}</g>`;
  const ridgeCols = ['#b9c8d6', '#9fb3c8', '#7f9ab6', '#5f7f9f', '#45658a'];
  for (let i = 0; i < 5; i++) {
    const gid = `${P}-r${i}`;
    sky += `<defs>${lin(gid, [[0, ridgeCols[i]], [0.55, ridgeCols[i]], [1, '#e9e3d2']])}</defs>`;
    sky += `<path d="${ridge(r, { y: 330 + i * 58, amp: 120 - i * 14, rough: 0.52, bottom: 760 })}" fill="url(#${gid})"/>`;
    // ink texture: tiny pine silhouettes along the nearer crests
    if (i >= 3) {
      for (let k = 0; k < 40; k++) {
        const x = r.range(0, W), y = 350 + i * 58 + r.range(-20, 30);
        sky += `<path d="M${n(x)} ${n(y - 14)}l5 10h-3l5 8h-14l5 -8h-3z" fill="${ridgeCols[i]}" opacity="0.9"/>`;
      }
    }
  }
  // ---------- wall & autumn trees behind it ----------
  let mid = `<defs>
    ${lin(`${P}-roof`, [[0, '#4c5462'], [1, '#353b45']])}
    ${lin(`${P}-rshade`, [[0, '#000', 0], [0.75, '#000', 0.08], [1, '#000', 0.4]])}
    ${lin(`${P}-rsun`, [[0, '#ffe8c0', 0.28], [0.45, '#ffe8c0', 0.04], [1, '#000', 0.22]], 0, 0, 1, 0)}
    ${lin(`${P}-pillar`, [[0, '#5a2418'], [0.35, '#9a4632'], [1, '#4a1d14']], 0, 0, 1, 0)}
    ${lin(`${P}-door`, [[0, '#9b6a3f'], [1, '#7a4c2b']], 0, 0, 1, 0)}
    ${lin(`${P}-gran`, [[0, '#d9d3c4'], [1, '#a9a293']])}
    ${lin(`${P}-board`, [[0, '#3a2a20'], [1, '#22170f']])}
    ${lin(`${P}-eshade`, [[0, '#000', 0.55], [1, '#000', 0]])}
    ${lin(`${P}-yard`, [[0, '#d8c39c'], [1, '#bfa47a']])}
    ${rad(`${P}-glow`, [[0, '#ffe2a8', 0.9], [1, '#ffd38a', 0]])}
    <pattern id="${P}-dan" width="72" height="34" patternUnits="userSpaceOnUse">
      <rect width="72" height="34" fill="#2f7d6d"/>
      <rect y="0" width="72" height="4" fill="#3f5f8f"/><rect y="30" width="72" height="4" fill="#3f5f8f"/>
      <circle cx="36" cy="17" r="12" fill="#c8372d"/><circle cx="36" cy="17" r="8.5" fill="#f2ead8"/><circle cx="36" cy="17" r="5" fill="#3f5f8f"/><circle cx="36" cy="17" r="2" fill="#f3d27a"/>
      <path d="M8 17q8 -10 16 0q-8 10 -16 0zM48 17q8 -10 16 0q-8 10 -16 0z" fill="#e8d8a8"/>
      <path d="M12 17h8M52 17h8" stroke="#c8372d" stroke-width="2"/>
    </pattern>
    <pattern id="${P}-dan2" width="24" height="18" patternUnits="userSpaceOnUse">
      <rect width="24" height="18" fill="#3f5f8f"/><rect x="0" width="8" height="18" fill="#2f7d6d"/><rect x="8" width="4" height="18" fill="#f2ead8"/><rect x="12" width="4" height="18" fill="#c8372d"/>
    </pattern>
    <pattern id="${P}-lat" width="22" height="22" patternUnits="userSpaceOnUse">
      <rect width="22" height="22" fill="none"/>
      <path d="M0 0.8H22M0.8 0V22M11 0V6M11 16V22M0 11H6M16 11H22M6 6H16V16H6Z" stroke="#7a4c2b" stroke-width="1.6" fill="none"/>
    </pattern>
    ${blurFilter(`${P}-b2`, 2)}
  </defs>`;
  // trees peeking over the wall (ginkgo yellow, maple red)
  let trees = '';
  for (let i = 0; i < 46; i++) {
    const x = r.range(300, 1500), y = r.range(560, 650);
    trees += `<path d="${blob(r, x, y, r.range(30, 70), r.range(26, 50), 9, 0.25)}" fill="${r.pick(['#e3b23c', '#d99a2b', '#c4562c', '#b2412a', '#8a9a4a', '#e8c35a'])}" opacity="0.95"/>`;
  }
  mid += `<g filter="url(#${P}-b2)">${trees}</g>`;
  mid += stoneWall(r, -20, 1960, 660, 780, P);
  // courtyard
  mid += `<path d="M-40 770 L1960 770 L1960 1100 L-40 1100Z" fill="url(#${P}-yard)"/>`;
  for (let i = 0; i < 260; i++) {
    const y = 780 + Math.pow(r(), 0.8) * 300;
    mid += `<ellipse cx="${n(r.range(0, W))}" cy="${n(y)}" rx="${n(1 + (y - 770) / 120)}" ry="${n(0.6 + (y - 770) / 260)}" fill="${r.pick(['#a88d63', '#e9d8b4', '#9c805a'])}" opacity="0.6"/>`;
  }
  // stepping stones path
  for (let i = 0; i < 7; i++) {
    const u = i / 6, x = 360 + u * 1000, y = 960 - Math.sin(u * Math.PI) * 60 + u * 60;
    mid += `<path d="${blob(r, x, y, 44 + u * 10, 16 + u * 6, 8, 0.12)}" fill="#a8a293"/><path d="${blob(r, x - 4, y - 4, 38 + u * 10, 12 + u * 5, 8, 0.12)}" fill="#cfc9b9"/>`;
  }
  mid += `<ellipse cx="1540" cy="815" rx="560" ry="40" fill="#5a4020" opacity="0.25"/>`;
  mid += `<ellipse cx="160" cy="890" rx="260" ry="26" fill="#5a4020" opacity="0.25"/>`;
  mid += gate(r, P, 160, 470, 420);
  mid += hanok(r, P, 1540, 470, 900);
  // perched magpie on the gate roof
  mid += magpie(120, 296, 0.9, 1);

  // ---------- near: persimmon tree, onggi jars ----------
  let near = `<defs>
    ${persimmonSymbol(`${P}-pm`)}
    ${lin(`${P}-bark`, [[0, '#2a1d17'], [0.5, '#4a3628'], [1, '#22170f']], 0, 0, 1, 0)}
    ${rad(`${P}-jar`, [[0, '#7a4a2a'], [0.5, '#4a2816'], [1, '#22120a']], 0.35, 0.3, 0.8)}
    <symbol id="${P}-lf" overflow="visible"><path d="M0 0q10 -12 26 -4q-10 14 -26 4z"/></symbol>
  </defs>`;
  const tree = growTree(r, { x: 600, y: 1110, angle: -Math.PI / 2 + 0.12, len: 260, width: 70, depth: 7, spread: 0.6, decay: 0.73, wobble: 0.45, gravity: 0.2, forks: [2, 3], minLen: 14 });
  const t2 = growTree(r, { x: 640, y: 770, angle: -0.45, len: 200, width: 34, depth: 6, spread: 0.55, decay: 0.74, wobble: 0.45, gravity: 0.1, forks: [2, 2] });
  let br = '', fr = '', lv = '';
  for (const b of [...tree.branches, ...t2.branches]) br += `<path d="${b.d}" fill="${b.depth > 3 ? `url(#${P}-bark)` : '#3a2a20'}"/>`;
  for (const [tx, ty, d] of [...tree.tips, ...t2.tips]) {
    if (r() < 0.45) fr += `<use href="#${P}-pm" transform="translate(${n(tx + r.gauss() * 6)} ${n(ty + 14)}) scale(${n(r.range(0.75, 1.1))})"/>`;
    for (let q = 0; q < 2; q++) if (r() < 0.7) lv += `<use href="#${P}-lf" transform="translate(${n(tx + r.gauss() * 8)} ${n(ty + r.gauss() * 8)}) rotate(${n(r.range(0, 360))}) scale(${n(r.range(0.7, 1.2))})" fill="${r.pick(['#d9622b', '#e3923a', '#b8452a', '#c9a23a'])}"/>`;
  }
  near += `<ellipse cx="700" cy="1060" rx="340" ry="40" fill="#4a3418" opacity="0.25"/>`;
  near += br + lv + fr;
  near += magpie(860, 390, 0.85, -1);
  // jangdokdae – a stone terrace full of onggi jars
  near += `<path d="M1280 1000 L1960 960 L1960 1100 L1240 1100Z" fill="#8f877a"/>`;
  near += `<path d="M1280 1000 L1960 960 L1960 975 L1280 1015Z" fill="#c9c1b1"/>`;
  const jars = [];
  for (let i = 0; i < 9; i++) jars.push([1330 + i * 72 + r.range(-10, 10), 1015 - i * 4 + r.range(-4, 8) + (i % 2) * 24, r.range(70, 120)]);
  jars.sort((a, b) => a[1] - b[1]);
  for (const [x, y, w] of jars) near += onggi(r, x, y, w, w * r.range(0.9, 1.15), P);

  // ---------- dynamic ----------
  const leaves = new Fall({
    count: 34, seed: 4, size: [16, 26], speed: [40, 75], sway: 50, wind: 34, spin: 2,
    sprites: [leafSprite('#d9622b', '#7a2a10', 'almond'), leafSprite('#e3a23a', '#8a5a1a', 'almond'), leafSprite('#c8372d', '#6a1a10', 'maple'), leafSprite('#e9c34a', '#8a6a1a', 'maple')],
  });
  const birds = new Birds({ count: 4, color: '#15161c', y: [120, 300], size: [14, 20], speed: [80, 120], dir: -1, seed: 8 });
  const dust = new Motes({ count: 26, color: '#fff2c8', area: { x0: 0, x1: W, y0: 300, y1: 900 }, size: [3, 7], mode: 'firefly', seed: 6 });
  const sparks = new Motes({ count: 0, color: '#ffd27a', size: [5, 10], mode: 'spark' });
  birds.flock(3, 1500, 200);
  return {
    bg: '#86aecb',
    focus: [1440, 540],
    startTime: 20,
    layers: [
      { depth: 0.06, svg: sky },
      { depth: 0.3, svg: mid, sprites: [{ x: 1250, y: 560, w: 580, h: 300, markup: `<defs>${rad(`${P}-lg2`, [[0, '#ffe2a8', 0.35], [1, '#ffd38a', 0]])}</defs><ellipse cx="290" cy="150" rx="290" ry="150" fill="url(#${P}-lg2)"/>`, cls: 'scn-flicker', dur: 6 }] },
      { depth: 0.6, svg: near },
      { depth: 0.85, canvas: 'fx' },
    ],
    frame(ctx, t, dt) {
      const c = ctx.fx;
      dust.update(dt, t);
      dust.draw(c, t);
      birds.update(dt, t);
      birds.draw(c, t);
      leaves.update(dt, t);
      leaves.draw(c);
      sparks.update(dt, t);
      sparks.draw(c, t);
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') leaves.burst(x, y, 18, 260);
      else if (kind === 'atari') leaves.blow(180);
      else if (kind === 'win') { leaves.burst(960, 260, 60, 520); sparks.burst(960, 400, 70, 420); birds.flock(6, W + 40, 260); }
      else if (kind === 'lose') leaves.blow(-260);
      else if (kind === 'thunder') leaves.blow(360);
    },
  };
}

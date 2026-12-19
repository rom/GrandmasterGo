// Grandmaster Go – the serpentine Eastern dragon used in film sequences.
// A procedural body (tube with belly plates, scales, dorsal fins, legs) that
// follows an undulating flight path, plus a hand-drawn profile head.
import { brushD, lg, rg, pattern, goldGrad, smooth } from './characters-kit.js';

const NS = 'http://www.w3.org/2000/svg';
let n = 0;

/** Head in profile, facing +x, origin at the back of the skull. */
function headMarkup(p) {
  return `
  <g>
    <!-- mane behind the head -->
    ${[[-20, -30, -120, -90], [-10, -40, -90, -130], [-30, 0, -150, -30], [-20, 20, -140, 50], [0, -46, -40, -150]].map(([x1, y1, x2, y2]) => `<path d="${brushD([[x1, y1], [(x1 + x2) / 2 + 10, (y1 + y2) / 2 - 10], [x2, y2]], 26, { a: 1, b: 0.04, peak: 0.2 })}" fill="url(#${p}mane)"/>`).join('')}
    <!-- antlers -->
    <path d="${brushD([[30, -40], [10, -90], [-30, -130], [-70, -150]], 16, { a: 1, b: 0.2, peak: 0.05 })}${brushD([[4, -82], [30, -110], [40, -140]], 9, { a: 1, b: 0.1, peak: 0.05 })}${brushD([[-30, -128], [-24, -160]], 8, { a: 1, b: 0.1, peak: 0.05 })}" fill="url(#${p}horn)" stroke="#4a3a10" stroke-width="1.5"/>
    <!-- lower jaw -->
    <path d="M40 20C80 36 140 44 190 40C200 46 196 56 186 58C140 62 80 60 30 46Z" fill="url(#${p}body)" stroke="#0c2418" stroke-width="2"/>
    <path d="M60 40C100 50 150 52 186 50" fill="none" stroke="#e8d090" stroke-width="6" opacity="0.8"/>
    <!-- teeth + tongue -->
    <path d="M70 26l6 12l6 -12M100 30l6 12l6 -12M130 32l6 12l6 -12M160 32l5 10l5 -10" fill="#fffbe8" stroke="#3b2a10" stroke-width="0.8"/>
    <path d="M90 36C130 44 170 46 210 30C200 44 214 48 222 42" fill="none" stroke="#c0283a" stroke-width="5" stroke-linecap="round"/>
    <!-- skull + snout -->
    <path d="M-10 -30C30 -52 90 -50 140 -34C170 -26 200 -24 214 -8C222 4 212 18 196 20C150 26 90 26 40 26C10 26 -14 10 -10 -30Z" fill="url(#${p}body)" stroke="#0c2418" stroke-width="2.4"/>
    <path d="M-10 -30C30 -52 90 -50 140 -34C170 -26 200 -24 214 -8C222 4 212 18 196 20C150 26 90 26 40 26C10 26 -14 10 -10 -30Z" fill="url(#${p}scales)" opacity="0.45"/>
    <path d="M70 26l5 -10l5 10M100 26l5 -10l5 10M130 24l5 -9l5 9" fill="#fffbe8" stroke="#3b2a10" stroke-width="0.8"/>
    <!-- brow ridge, nostril, eye -->
    <path d="M40 -38C60 -56 100 -54 116 -38" fill="none" stroke="url(#${p}gold)" stroke-width="7" stroke-linecap="round"/>
    <path d="M196 -18c8-6 16-4 18 4" fill="none" stroke="#0c2418" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="80" cy="-24" rx="30" ry="18" fill="url(#${p}glow)"/>
    <path d="M60 -24C70 -36 92 -36 102 -24C92 -16 70 -16 60 -24Z" fill="#ffd84a" stroke="#1a0a00" stroke-width="2"/>
    <ellipse cx="82" cy="-24" rx="3" ry="8" fill="#140800"/>
    <!-- whiskers -->
    <path data-whisker="1" d="" fill="url(#${p}whisk)"/>
    <path data-whisker="2" d="" fill="url(#${p}whisk)"/>
    <!-- cheek fins -->
    <path d="M10 0C-20 10 -40 30 -50 60C-30 46 -10 40 10 40C0 52 -4 66 -2 80C14 60 26 40 30 20Z" fill="url(#${p}mane)" stroke="#5a0a10" stroke-width="1.5"/>
  </g>`;
}

/**
 * Creates a dragon. Call update(t) every frame with t in seconds.
 * @param {{length?:number, width?:number, path?:(u:number,t:number)=>[number,number]}} o
 */
export function createDragon(o = {}) {
  const p = `gmdr${++n}-`;
  const N = 64;
  const len = o.length || 1500;
  const W = o.width || 70;
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'gm-dragon');
  g.innerHTML = `<defs>
      ${lg(`${p}body`, 0, 0, 0, 1, [[0, '#a8e8c0'], [0.4, '#3a9a6a'], [1, '#0f3e2a']])}
      ${lg(`${p}belly`, 0, 0, 0, 1, [[0, '#fff2c0'], [1, '#d8b060']])}
      ${lg(`${p}mane`, 0, 0, 1, 1, [[0, '#ffd84a'], [0.5, '#ff6a1e'], [1, '#b0101a']])}
      ${lg(`${p}horn`, 0, 1, 0, 0, [[0, '#6a5420'], [0.5, '#e8d090'], [1, '#fff4d0']])}
      ${lg(`${p}whisk`, 0, 0, 1, 0, [[0, '#fff6d0'], [1, '#e8b040']])}
      ${rg(`${p}glow`, 0.5, 0.5, 0.5, [[0, '#ffe060', 0.9], [1, '#ff8a00', 0]])}
      ${goldGrad(`${p}gold`)}
      ${pattern('scales', `${p}scales`, '#0c3020', { scale: 0.9, sw: 1.4, c2: '#c8f0d8' })}
    </defs>
    <path data-k="fins" fill="url(#${p}mane)" stroke="#5a0a10" stroke-width="1"/>
    <path data-k="legsB" fill="url(#${p}body)" stroke="#0c2418" stroke-width="2"/>
    <path data-k="body" fill="url(#${p}body)" stroke="#0c2418" stroke-width="3"/>
    <path data-k="scales" fill="url(#${p}scales)" opacity="0.55"/>
    <path data-k="belly" fill="url(#${p}belly)" opacity="0.9"/>
    <path data-k="plates" fill="none" stroke="#a07a30" stroke-width="1.6" opacity="0.7"/>
    <path data-k="legsF" fill="url(#${p}body)" stroke="#0c2418" stroke-width="2"/>
    <path data-k="claws" fill="#f0d890" stroke="#3b2a08" stroke-width="1"/>
    <path data-k="tuft" fill="url(#${p}mane)" stroke="#5a0a10" stroke-width="1"/>
    <g data-k="head">${headMarkup(p)}</g>`;
  const q = (k) => g.querySelector(`[data-k="${k}"]`);
  const parts = { fins: q('fins'), legsB: q('legsB'), body: q('body'), scales: q('scales'), belly: q('belly'), plates: q('plates'), legsF: q('legsF'), claws: q('claws'), tuft: q('tuft'), head: q('head') };
  const wh = [...g.querySelectorAll('[data-whisker]')];
  const path = o.path || ((u, t) => [u, 450 + Math.sin(u * 0.006 + t * 1.6) * 120]);
  const f1 = (v) => v.toFixed(1);

  function update(t, headU) {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const u = headU - (i / (N - 1)) * len;
      pts.push(path(u, t - i * 0.004));
    }
    const nrm = pts.map((pt, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(N - 1, i + 1)];
      let dx = a[0] - b[0];
      let dy = a[1] - b[1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      return [-dy, dx, dx, dy];
    });
    const width = (i) => {
      const s = i / (N - 1);
      return W * (s < 0.08 ? 0.75 + s * 3 : s < 0.35 ? 1 : 1 - (s - 0.35) * 1.35);
    };
    const L = [];
    const R = [];
    const BL = [];
    for (let i = 0; i < N; i++) {
      const w = width(i) / 2;
      const [nx, ny] = nrm[i];
      L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
      R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
      BL.push([pts[i][0] - nx * w * 0.2, pts[i][1] - ny * w * 0.2]);
    }
    const poly = (A, B) => `M${A.map((v) => `${f1(v[0])} ${f1(v[1])}`).join('L')}L${B.slice().reverse().map((v) => `${f1(v[0])} ${f1(v[1])}`).join('L')}Z`;
    const bodyD = poly(L, R);
    parts.body.setAttribute('d', bodyD);
    parts.scales.setAttribute('d', bodyD);
    parts.belly.setAttribute('d', poly(BL, R.map((v, i) => [v[0] * 0.92 + BL[i][0] * 0.08, v[1] * 0.92 + BL[i][1] * 0.08])));
    let plates = '';
    for (let i = 3; i < N - 4; i += 2) plates += `M${f1(BL[i][0])} ${f1(BL[i][1])}L${f1(R[i][0])} ${f1(R[i][1])}`;
    parts.plates.setAttribute('d', plates);
    // dorsal fins along the back (L side)
    let fins = '';
    for (let i = 4; i < N - 3; i += 2) {
      const [nx, ny, tx, ty] = nrm[i];
      const h = width(i) * 0.45 * (0.8 + 0.2 * Math.sin(t * 6 + i));
      const b = L[i];
      fins += `M${f1(b[0] - tx * 10)} ${f1(b[1] - ty * 10)}L${f1(b[0] + nx * h + tx * 8)} ${f1(b[1] + ny * h + ty * 8)}L${f1(b[0] + tx * 10)} ${f1(b[1] + ty * 10)}Z`;
    }
    parts.fins.setAttribute('d', fins);
    // legs at two shoulders
    let legsF = '';
    let legsB = '';
    let claws = '';
    for (const [i, ph] of [[9, 0], [30, 1.6]]) {
      const [nx, ny, tx, ty] = nrm[i];
      for (const [side, back] of [[-1, false], [-1, true]]) {
        const sw = Math.sin(t * 4 + ph + (back ? 1.5 : 0)) * 0.5;
        const base = back ? [pts[i + 2][0], pts[i + 2][1]] : pts[i];
        const k = W * 0.55;
        const knee = [base[0] + side * nx * k - tx * k * (0.4 + sw), base[1] + side * ny * k - ty * k * (0.4 + sw)];
        const foot = [knee[0] + side * nx * k * 0.6 + tx * k * (0.5 - sw), knee[1] + side * ny * k * 0.6 + ty * k * (0.5 - sw)];
        const d = brushD([base, knee, foot], W * 0.32, { a: 1, b: 0.55, peak: 0.1, seg: 5 });
        if (back) legsB += d; else legsF += d;
        for (let c = -1; c <= 1; c++) {
          const ang = Math.atan2(foot[1] - knee[1], foot[0] - knee[0]) + c * 0.5;
          const cx = foot[0] + Math.cos(ang) * 22;
          const cy = foot[1] + Math.sin(ang) * 22;
          claws += `M${f1(foot[0] + Math.cos(ang + 1.5) * 4)} ${f1(foot[1] + Math.sin(ang + 1.5) * 4)}L${f1(cx)} ${f1(cy)}L${f1(foot[0] + Math.cos(ang - 1.5) * 4)} ${f1(foot[1] + Math.sin(ang - 1.5) * 4)}Z`;
        }
      }
    }
    parts.legsF.setAttribute('d', legsF);
    parts.legsB.setAttribute('d', legsB);
    parts.claws.setAttribute('d', claws);
    // tail tuft
    const e = pts[N - 1];
    const [nx, ny, tx, ty] = nrm[N - 1];
    let tuft = '';
    for (let j = -2; j <= 2; j++) {
      const a = Math.atan2(-ty, -tx) + j * 0.35 + Math.sin(t * 5 + j) * 0.15;
      tuft += brushD([[e[0], e[1]], [e[0] + Math.cos(a) * 50 + nx * j * 6, e[1] + Math.sin(a) * 50 + ny * j * 6], [e[0] + Math.cos(a) * 95, e[1] + Math.sin(a) * 95]], 22, { a: 0.8, b: 0.04, peak: 0.25 });
    }
    parts.tuft.setAttribute('d', tuft);
    // head
    const h = pts[0];
    const ang = Math.atan2(pts[0][1] - pts[2][1], pts[0][0] - pts[2][0]) * 180 / Math.PI;
    const s = (W / 70) * 0.9;
    parts.head.setAttribute('transform', `translate(${f1(h[0])} ${f1(h[1])}) rotate(${f1(ang)}) scale(${s.toFixed(3)} ${(Math.abs(ang) > 90 ? -s : s).toFixed(3)}) translate(-10 0)`);
    // whiskers in head space
    const w1 = brushD([[200, -6], [260, -40 + Math.sin(t * 3) * 20], [330, -10 + Math.sin(t * 3 + 1) * 30], [400, -50 + Math.sin(t * 3 + 2) * 30]], 7, { a: 1, b: 0.03, peak: 0.05 });
    const w2 = brushD([[190, 10], [250, 50 + Math.sin(t * 3 + 0.5) * 20], [320, 40 + Math.sin(t * 3 + 1.5) * 30], [380, 80 + Math.sin(t * 3 + 2.5) * 30]], 7, { a: 1, b: 0.03, peak: 0.05 });
    wh[0].setAttribute('d', w1);
    wh[1].setAttribute('d', w2);
  }
  return { el: g, update };
}

/** A whole standalone SVG with a dragon flying across from left to right. */
export function dragonFlight({ duration = 6, y = 380, amp = 140 } = {}) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('class', 'gm-cine__dragon');
  const d = createDragon({ length: 1500, width: 74, path: (u, t) => [u, y + Math.sin(u * 0.0065 + t * 1.3) * amp + Math.sin(u * 0.002) * 40] });
  svg.appendChild(d.el);
  const start = -200;
  const end = 1600 + 1500 + 300;
  return {
    el: svg,
    frame(t) { d.update(t, start + (end - start) * Math.min(1, t / duration)); },
    smooth,
  };
}

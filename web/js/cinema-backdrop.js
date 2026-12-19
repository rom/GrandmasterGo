// Grandmaster Go – fallback backdrops for film sequences, used when no
// scenery layer is provided. Layered ink-wash landscapes, one per scenario.
import { smooth, lg, rg } from './characters-kit.js';

let n = 0;
const PAL = {
  garden: { sky: ['#f6d9c8', '#e9a6a0', '#8a5a7a'], sun: '#fff2d8', hills: ['#b98aa0', '#7c5a78', '#3e2c40'], accent: '#ffb7c5' },
  korean: { sky: ['#cfe3f0', '#8ab0d0', '#2c4a6e'], sun: '#fff8e0', hills: ['#7f9ab8', '#4d6888', '#1f3450'], accent: '#e8b84a' },
  castle: { sky: ['#ffd7a0', '#e0784a', '#5a1e2a'], sun: '#fff0c0', hills: ['#a85a4a', '#6a2e2e', '#2a1016'], accent: '#ffffff' },
  chinese: { sky: ['#f3e6c4', '#c8b88a', '#4a5a4a'], sun: '#fff', hills: ['#8a9a88', '#4e6252', '#1c2a20'], accent: '#c42a2a' },
  japanese: { sky: ['#1a2440', '#0c1226', '#04060e'], sun: '#f4f0e0', hills: ['#2a3458', '#182040', '#0a0e1e'], accent: '#c8372d' },
  dragon: { sky: ['#2a4a5a', '#10242e', '#03080c'], sun: '#bff6ff', hills: ['#1f3a40', '#10262a', '#050e10'], accent: '#e8c478' },
  intro: { sky: ['#1a1410', '#0d0b0a', '#000'], sun: '#e8c478', hills: ['#2a2018', '#17110c', '#080604'], accent: '#e8c478' },
};

function ridge(seed, y, amp, rough) {
  const pts = [[-50, 1000]];
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let x = -50; x <= 1650; x += 80) pts.push([x, y - amp * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.004 + seed))) - rnd() * rough]);
  pts.push([1650, 1000]);
  return smooth(pts, true, 0.8);
}

function motif(id, c) {
  switch (id) {
    case 'garden': // cherry tree branch + torii-less garden lantern
      return `<path d="M1600 120C1450 160 1320 150 1200 220C1120 260 1080 330 1000 360M1320 160C1300 100 1260 70 1210 60M1200 220C1180 280 1200 330 1180 380" fill="none" stroke="#2a1a1a" stroke-width="16" stroke-linecap="round"/>
        ${Array.from({ length: 60 }, (_, i) => { const x = 980 + (i * 97) % 620; const y = 40 + (i * 53) % 360; return `<circle cx="${x}" cy="${y}" r="${8 + (i % 4) * 3}" fill="${c}" opacity="${0.55 + (i % 3) * 0.15}"/>`; }).join('')}
        <g transform="translate(220 640)" fill="#2a1e22"><rect x="-10" y="40" width="20" height="120"/><path d="M-60 40L60 40L40 10L-40 10Z"/><rect x="-30" y="-30" width="60" height="40"/><path d="M-70 -30L70 -30L0 -80Z"/></g>`;
    case 'korean': // hanok roof line
      return `<path d="M200 640C400 600 600 590 800 590C1000 590 1200 600 1400 640L1440 620C1250 560 1050 540 800 540C550 540 350 560 160 620Z" fill="#1a2234"/>
        <rect x="320" y="640" width="960" height="200" fill="#2a3044"/><path d="M360 660h880M360 700h880" stroke="${c}" stroke-width="3" opacity="0.6"/>
        ${Array.from({ length: 8 }, (_, i) => `<rect x="${380 + i * 110}" y="720" width="80" height="120" fill="#e8d8b0" opacity="0.8"/><path d="M${380 + i * 110} 780h80M${420 + i * 110} 720v120" stroke="#5a4020" stroke-width="3"/>`).join('')}`;
    case 'castle':
      return `<g fill="#1e0c10"><rect x="600" y="520" width="400" height="320"/><path d="M560 530L1040 530L960 470L640 470Z"/><rect x="660" y="400" width="280" height="80"/><path d="M620 410L980 410L900 350L700 350Z"/><rect x="720" y="290" width="160" height="70"/><path d="M690 300L910 300L860 240L740 240Z"/>
        <path d="M500 840L1100 840L1060 700L540 700Z" fill="#2e161a"/></g>
        <path d="M760 240L780 220L800 240M820 240L840 220L860 240" stroke="${c}" stroke-width="3" fill="none" opacity="0.7"/>`;
    case 'chinese': // pagoda
      return `<g fill="#1c2420">${[0, 1, 2, 3, 4].map((i) => `<rect x="${1180 + i * 8}" y="${700 - i * 90}" width="${140 - i * 16}" height="70"/><path d="M${1140 + i * 8} ${710 - i * 90}L${1360 - i * 8} ${710 - i * 90}C${1330 - i * 8} ${690 - i * 90} ${1300 - i * 8} ${680 - i * 90} ${1250} ${660 - i * 90}C${1200} ${680 - i * 90} ${1170 + i * 8} ${690 - i * 90} ${1140 + i * 8} ${710 - i * 90}Z"/>`).join('')}<path d="M1248 250L1252 160L1256 250Z"/></g>
        ${[0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx="${200 + i * 140}" cy="${200 + (i % 2) * 40}" rx="18" ry="24" fill="${c}" opacity="0.85"/><path d="M${200 + i * 140} ${176 + (i % 2) * 40}V${120}" stroke="#2a1a10" stroke-width="2"/>`).join('')}`;
    case 'japanese': // torii gate under the moon
      return `<g fill="#0a0c16"><rect x="560" y="420" width="40" height="420"/><rect x="1000" y="420" width="40" height="420"/><path d="M480 380C640 400 960 400 1120 380L1130 410C960 430 640 430 470 410Z"/><rect x="530" y="460" width="540" height="26"/><rect x="785" y="410" width="30" height="50"/></g>
        <path d="M480 380C640 400 960 400 1120 380" stroke="${c}" stroke-width="6" fill="none" opacity="0.8"/>`;
    case 'dragon': // storm clouds + lightning
      return `${[0, 1, 2, 3].map((i) => `<ellipse cx="${300 + i * 380}" cy="${180 + (i % 2) * 60}" rx="320" ry="90" fill="#0c1c22" opacity="0.8"/>`).join('')}
        <path d="M1200 100L1160 260L1210 250L1150 440" fill="none" stroke="#bff6ff" stroke-width="5" opacity="0.6"/>`;
    default:
      return '';
  }
}

/**
 * Builds a backdrop SVG element for a scenario id.
 * @param {string} id garden|korean|castle|chinese|japanese|dragon|intro
 */
export function createBackdrop(id) {
  const P = PAL[id] || PAL.intro;
  const p = `gmbd${++n}-`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('class', 'gm-cine__backdrop');
  svg.innerHTML = `<defs>
      ${lg(`${p}sky`, 0, 0, 0, 1, [[0, P.sky[2]], [0.55, P.sky[1]], [1, P.sky[0]]])}
      ${rg(`${p}sun`, 0.5, 0.5, 0.5, [[0, P.sun, 1], [0.35, P.sun, 0.9], [0.5, P.sun, 0.25], [1, P.sun, 0]])}
      ${lg(`${p}mist`, 0, 0, 0, 1, [[0, '#fff', 0], [0.5, '#fff', 0.22], [1, '#fff', 0]])}
    </defs>
    <rect width="1600" height="900" fill="url(#${p}sky)"/>
    <circle cx="1180" cy="230" r="260" fill="url(#${p}sun)"/>
    <g class="gm-cine__far"><path d="${ridge(1, 640, 200, 60)}" fill="${P.hills[0]}" opacity="0.8"/></g>
    <rect y="560" width="1600" height="160" fill="url(#${p}mist)"/>
    <g class="gm-cine__mid"><path d="${ridge(4, 760, 160, 40)}" fill="${P.hills[1]}"/></g>
    <g class="gm-cine__motif">${motif(id, P.accent)}</g>
    <rect y="700" width="1600" height="140" fill="url(#${p}mist)"/>
    <path d="${ridge(9, 900, 80, 20)}" fill="${P.hills[2]}"/>`;
  return svg;
}

// Haru, the temple novice – super-easy master. A cheerful ten-year-old boy
// monk with a freshly shaved head, big eyes, grey samue work clothes, a small
// saffron rakusu bib with a wooden ring, and prayer beads in his left hand.
import {
  brush, brushes, lg, rg, pattern, stoneHand, handDefs, ear, smooth, sym, skinDefs, groundShadow,
} from './characters-kit.js';

export default function haru(p) {
  const S = { light: '#ffe6d2', base: '#f4c7a6', shade: '#dc9a78', dark: '#b06a4c', iris: ['#b77d3e', '#5a3416', '#1a0d05'], blush: '#ff7a6e' };
  const line = '#4a2618';
  const cloth = '#7d828c';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#f6cdbd' })}
    ${lg(`${p}samue`, 0, 0, 1, 0.3, [[0, '#8f949e'], [0.5, '#767b85'], [1, '#585c66']])}
    ${lg(`${p}samueD`, 0, 0, 1, 0, [[0, '#5d616a'], [0.5, '#7c818b'], [1, '#4f535b']])}
    ${lg(`${p}pants`, 0, 0, 1, 0, [[0, '#4d5059'], [0.35, '#6c707a'], [0.5, '#555963'], [0.7, '#6c707a'], [1, '#43464e']])}
    ${lg(`${p}shadeV`, 0, 0, 0, 1, [[0, '#fff', 0.14], [0.35, '#fff', 0], [1, '#000', 0.3]])}
    ${lg(`${p}kesa`, 0, 0, 1, 1, [[0, '#f2a640'], [0.5, '#e08a22'], [1, '#b4601a']])}
    ${lg(`${p}wood`, 0, 0, 1, 1, [[0, '#c9a06a'], [0.5, '#9a6c3a'], [1, '#6a4420']])}
    ${rg(`${p}bead`, 0.35, 0.3, 0.7, [[0, '#a8744a'], [0.5, '#6a3a1e'], [1, '#2a140a']])}
    ${rg(`${p}scalp`, 0.45, 0.25, 0.75, [[0, '#7b8a9c', 0.08], [0.6, '#5d6b7c', 0.25], [1, '#46505e', 0.32]])}
    ${pattern('dots', `${p}stub`, '#3f4a58', { r: 0.6, op: 0.25 })}
    ${pattern('asanoha', `${p}weave`, '#2b2e34', { scale: 0.5, op: 0.1, sw: 1 })}
    ${lg(`${p}straw`, 0, 0, 1, 0, [[0, '#c9a56a'], [0.5, '#e6c890'], [1, '#a8844c']])}
  </defs>`;

  // ---------------- legs ----------------
  const legs = `
    ${groundShadow(p, 400, 1372, 200, 26)}
    <!-- pants, gathered at the ankle -->
    <path d="${smooth([[300, 880], [292, 1000], [296, 1140], [306, 1260], [312, 1306], [394, 1306], [398, 1180], [402, 1000], [404, 900]], false)}Z" fill="url(#${p}pants)" stroke="${line}" stroke-width="2.6"/>
    <path d="${smooth([[500, 880], [508, 1000], [504, 1140], [494, 1260], [488, 1306], [406, 1306], [402, 1180], [398, 1000], [396, 900]], false)}Z" fill="url(#${p}pants)" stroke="${line}" stroke-width="2.6"/>
    <path d="M300 880L500 880L500 1306L300 1306Z" fill="url(#${p}weave)" opacity="0.8"/>
    ${brushes([
      [[[330, 920], [326, 1060], [334, 1200], [342, 1300]], 6, { a: 0.1, b: 0.3 }],
      [[[372, 940], [376, 1080], [380, 1290]], 5, { a: 0.1, b: 0.3 }],
      [[[470, 920], [474, 1060], [466, 1200], [458, 1300]], 6, { a: 0.1, b: 0.3 }],
      [[[428, 940], [424, 1080], [420, 1290]], 5, { a: 0.1, b: 0.3 }],
      [[[400, 1000], [400, 1150], [400, 1300]], 7, { a: 0.4, b: 0.4 }],
    ], '#2e3036', 0.45)}
    <!-- ankle ties -->
    <path d="M308 1290C340 1300 370 1300 396 1290L398 1312C370 1322 336 1322 306 1312Z M404 1290C430 1300 460 1300 492 1290L494 1312C464 1322 430 1322 402 1312Z" fill="#4b4e57" stroke="${line}" stroke-width="2"/>
    <!-- feet in straw sandals -->
    <path d="M318 1312C312 1340 318 1366 350 1370C380 1372 392 1352 388 1314Z" fill="url(#${p}skinL)" stroke="${line}" stroke-width="2"/>
    <path d="M412 1314C408 1352 420 1372 450 1370C482 1366 488 1340 482 1312Z" fill="url(#${p}skinL)" stroke="${line}" stroke-width="2"/>
    <path d="M328 1360c4 4 10 6 16 4M346 1362c4 3 8 4 12 2M448 1362c4 3 8 4 12 2M462 1364c4 2 8 2 12-2" fill="none" stroke="${line}" stroke-width="1.2" opacity="0.6"/>
    <path d="M300 1364L398 1364L400 1384L298 1384Z M402 1364L500 1364L502 1384L400 1384Z" fill="url(#${p}straw)" stroke="${line}" stroke-width="1.8"/>
    <path d="M306 1372H394M406 1372H494" stroke="#8a6a3a" stroke-width="1" opacity="0.6"/>
    <path d="M352 1366L344 1336L360 1330M448 1366L456 1336L440 1330" fill="none" stroke="#b03a2a" stroke-width="4" stroke-linecap="round"/>
  `;

  // ---------------- torso (samue jacket + rakusu) ----------------
  const jacket = smooth([[372, 606], [318, 626], [276, 660], [282, 760], [284, 850], [292, 906], [400, 916], [508, 906], [516, 850], [518, 760], [524, 660], [482, 626], [428, 606]], true);
  const kesaStrips = [0, 1, 2, 3, 4].map((i) => {
    const x = 352 + i * 19.2;
    return `<rect x="${x}" y="748" width="19.2" height="38" fill="${i % 2 ? '#e4902c' : '#eda040'}" stroke="#9a4e12" stroke-width="1"/><rect x="${x}" y="786" width="19.2" height="40" fill="${i % 2 ? '#eda040' : '#d9821e'}" stroke="#9a4e12" stroke-width="1"/>`;
  }).join('');
  const torso = `
    <path d="${jacket}" fill="url(#${p}samue)" stroke="${line}" stroke-width="2.8"/>
    <path d="${jacket}" fill="url(#${p}weave)"/>
    <path d="${jacket}" fill="url(#${p}shadeV)"/>
    <!-- neck opening, under-shirt and crossing collars -->
    <path d="M374 602L426 602L412 660L400 690L388 660Z" fill="url(#${p}neck)"/>
    <path d="M368 600L382 602L402 694L394 708Z" fill="#efe9dc" stroke="${line}" stroke-width="1.4"/>
    <path d="M432 600L418 602L398 690L336 880L322 874Z" fill="#efe9dc" stroke="${line}" stroke-width="1.4"/>
    <path d="M352 596L368 600L394 708L382 726Z" fill="#4a4d55" stroke="${line}" stroke-width="2"/>
    <path d="M450 598L432 600L322 874L304 866Z" fill="#4a4d55" stroke="${line}" stroke-width="2"/>
    <!-- side tie -->
    <path d="M318 820C300 824 292 838 300 846C308 840 314 832 320 828C318 840 320 852 328 856C330 844 328 832 322 822Z" fill="#4a4d55" stroke="${line}" stroke-width="1.6"/>
    <!-- folds -->
    ${brushes([
      [[[300, 700], [314, 780], [316, 870]], 6, { a: 0.1, b: 0.3 }],
      [[[500, 690], [488, 780], [486, 880]], 7, { a: 0.1, b: 0.3 }],
      [[[440, 720], [452, 800], [456, 890]], 5, { a: 0.1, b: 0.3 }],
      [[[280, 668], [316, 660], [344, 640]], 5, { a: 0.1, b: 0.1 }],
      [[[522, 668], [486, 660], [458, 640]], 5, { a: 0.1, b: 0.1 }],
    ], '#353840', 0.45)}
    <!-- rakusu: straps, patchwork bib, wooden ring -->
    <path d="M372 606C360 650 356 700 352 746M428 606C440 650 444 700 448 746" fill="none" stroke="#5a3214" stroke-width="7" stroke-linecap="round"/>
    <g>
      <rect x="344" y="740" width="112" height="94" rx="3" fill="url(#${p}kesa)" stroke="#6a3410" stroke-width="2.5"/>
      ${kesaStrips}
      <rect x="348" y="744" width="104" height="86" fill="none" stroke="#7a3c10" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="344" y="740" width="112" height="94" rx="3" fill="url(#${p}shadeV)"/>
      <path d="M344 740h112v8h-112z" fill="#8a4612" opacity="0.6"/>
    </g>
    <circle cx="444" cy="692" r="14" fill="none" stroke="url(#${p}wood)" stroke-width="7"/>
    <circle cx="444" cy="692" r="14" fill="none" stroke="#4a2a10" stroke-width="1" opacity="0.6"/>
  `;

  // ---------------- left arm (screen right) with prayer beads ----------------
  let beads = '';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x = 552 + Math.sin(a) * 20;
    const y = 948 - Math.cos(a) * 52;
    beads += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.2" fill="url(#${p}bead)"/>`;
  }
  const armL = `
    <g data-part="armL">
      <g data-sway="4,0.4,0.3" data-pivot="552,900" data-react="1">
        ${beads}
        <circle cx="552" cy="1006" r="8" fill="url(#${p}bead)"/>
        <path d="M552 1012C546 1030 544 1050 546 1070L558 1070C560 1050 558 1030 552 1012Z" fill="#e8962a" stroke="#9a5212" stroke-width="1.2"/>
        <path d="M549 1024L548 1068M552 1022L552 1068M555 1024L556 1068" stroke="#b86a1a" stroke-width="1"/>
      </g>
      <path d="M498 632C532 640 552 690 560 760C566 820 566 860 562 886C548 896 524 896 510 886C512 840 508 780 500 720Z" fill="url(#${p}samueD)" stroke="${line}" stroke-width="2.6"/>
      ${brushes([[[[540, 700], [548, 780], [548, 870]], 5, { a: 0.1, b: 0.3 }]], '#353840', 0.45)}
      <path d="M508 870C524 878 548 878 564 870L566 896C550 904 524 904 508 896Z" fill="#4a4d55" stroke="${line}" stroke-width="2"/>
      <!-- small fist holding the beads -->
      <path d="M520 896C516 916 524 932 540 934C558 936 568 920 566 900C556 892 532 890 520 896Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="2"/>
      <path d="M528 908c6 2 14 2 22 0M528 918c6 2 14 2 22 0" fill="none" stroke="${line}" stroke-width="1.2" opacity="0.5"/>
      <path d="M526 898C514 902 512 914 520 918" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
    </g>`;

  // ---------------- head ----------------
  const face = sym([[400, 356], [342, 364], [302, 404], [288, 464], [294, 520], [314, 560], [352, 588], [400, 598]]);
  const scalp = smooth([[292, 468], [296, 410], [334, 368], [400, 354], [466, 368], [504, 410], [508, 468], [500, 452], [484, 430], [440, 418], [400, 416], [360, 418], [316, 430], [300, 452]], true);
  const head = `
    <g data-part="head">
      <path d="M370 560L430 560L434 612C420 622 380 622 366 612Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="2"/>
      <path d="M368 572C384 594 416 594 432 572L432 590C416 606 384 606 368 590Z" fill="${S.dark}" opacity="0.35"/>
      ${ear(294, 494, 1.35, -1, `url(#${p}skin)`, S.shade, line)}
      ${ear(506, 494, 1.35, 1, `url(#${p}skin)`, S.shade, line)}
      <path d="${face}" fill="url(#${p}skin)" stroke="${line}" stroke-width="2.6"/>
      <!-- shaved scalp: bluish stubble + shine -->
      <path d="${scalp}" fill="url(#${p}scalp)"/>
      <path d="${scalp}" fill="url(#${p}stub)"/>
      <ellipse cx="364" cy="388" rx="38" ry="16" transform="rotate(-18 364 388)" fill="url(#${p}lightG)" opacity="0.9"/>
      <ellipse cx="350" cy="392" rx="12" ry="5" transform="rotate(-22 350 392)" fill="#fff" opacity="0.55"/>
      <!-- modelling -->
      <path d="M500 440C506 500 490 556 440 592C470 556 486 500 484 444Z" fill="${S.shade}" opacity="0.38"/>
      <ellipse cx="400" cy="584" rx="30" ry="8" fill="url(#${p}lightG)" opacity="0.35"/>
      <!-- a little plaster on the forehead (he bumped into the bell) -->
      <g transform="rotate(-14 450 418)">
        <rect x="430" y="410" width="42" height="15" rx="6" fill="#f6e2c2" stroke="#a7825a" stroke-width="1.4"/>
        <rect x="444" y="410" width="14" height="15" fill="#ecd2aa"/>
        <path d="M447 414h2M452 414h2M447 420h2M452 420h2" stroke="#a7825a" stroke-width="1.2"/>
      </g>
      <g data-part="features">
        <g data-part="blush" opacity="0.4">
          <ellipse cx="338" cy="534" rx="28" ry="16" fill="url(#${p}blushG)"/>
          <ellipse cx="462" cy="534" rx="28" ry="16" fill="url(#${p}blushG)"/>
          <path d="M326 532l6-6M336 534l6-6M346 534l6-6M454 532l6-6M464 534l6-6M474 534l6-6" stroke="#e86a60" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
        </g>
        <!-- nose -->
        <path d="M398 520C404 520 410 524 408 530C404 532 398 532 394 530" fill="none" stroke="${S.dark}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
        <ellipse cx="401" cy="520" rx="5" ry="3" fill="#fff" opacity="0.4"/>
        <ellipse cx="405" cy="530" rx="7" ry="3.5" fill="url(#${p}shadeG)" opacity="0.6"/>
        <g data-face="eyes"></g>
        <g data-face="brows"></g>
        <g data-face="mouth"></g>
        <g data-part="tear" opacity="0">
          <path d="M346 512C340 524 338 536 344 540C350 542 354 536 352 528C352 522 350 516 346 512Z" fill="#cfeaff" stroke="#6aa0d0" stroke-width="1.3"/>
          <path d="M456 512C450 524 448 536 454 540C460 542 464 536 462 528C462 522 460 516 456 512Z" fill="#cfeaff" stroke="#6aa0d0" stroke-width="1.3"/>
        </g>
      </g>
      <path data-part="sweat" opacity="0" d="M488 396C480 410 476 422 482 428C490 432 498 424 494 412C494 406 492 400 488 396Z" fill="#d6efff" stroke="#6aa0d0" stroke-width="1.5"/>
    </g>`;

  // ---------------- right arm (screen left) holding the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M300 630C268 640 248 690 242 760C238 800 240 830 246 850C262 862 290 860 304 848C304 800 306 740 312 690Z" fill="url(#${p}samueD)" stroke="${line}" stroke-width="2.6"/>
      ${brushes([[[[262, 700], [256, 770], [260, 840]], 5, { a: 0.1, b: 0.3 }]], '#353840', 0.45)}
      <g data-part="foreR">
        <path d="M244 822C276 800 312 786 344 780C352 798 356 818 356 836C320 848 286 862 258 874C238 868 234 840 244 822Z" fill="url(#${p}samueD)" stroke="${line}" stroke-width="2.6"/>
        ${brushes([[[[262, 830], [300, 814], [336, 802]], 4, { a: 0.1, b: 0.2 }]], '#a9aeb8', 0.4)}
        <path d="M336 780C350 778 362 808 360 838L344 842C338 820 334 800 336 780Z" fill="#4a4d55" stroke="${line}" stroke-width="2"/>
        <g data-part="handR">
          <g transform="translate(356 812) rotate(14) scale(0.82)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#f8d2c4', line })}</g>
        </g>
      </g>
    </g>`;

  const markup = `${defs}
  <g data-part="body">
    ${legs}
    <g data-part="torso">
      ${torso}
      ${armL}
      ${head}
      ${armR}
    </g>
  </g>`;

  return {
    markup,
    view: { full: [40, 300, 720, 1100], portrait: [170, 330, 460, 470] },
    pivots: { root: [400, 1370], waist: [400, 900], neck: [400, 600], shoulder: [292, 640], elbow: [252, 840], wrist: [356, 812], shoulderL: [512, 640] },
    face: {
      eyes: { x: 400, dx: 52, y: 494, w: 50, h: 17, slant: 1, lid: 4.6, wing: 0.08, lashes: 2, lashLen: 6, iris: { r: 14.5, pupil: 0.46 }, crease: true, creaseW: 1.2, lidCol: '#2a140a', creaseCol: '#b06a4c' },
      brows: { x: 400, dx: 50, y: 446, w: 34, thick: 6, color: '#4a3326', arch: 4, range: 11, a: 0.9, b: 0.3, peak: 0.35 },
      mouth: { cx: 400, cy: 556, w: 40, lineW: 2.8, lineCol: '#6a2a1c', innerCol: '#7a2228', tongueCol: '#e0767a', shadeCol: '#c47a5c', drop: 0.65 },
    },
    tune: { place: { sh: -8, el: 24, wr: 150, s: 1.15, dx: 10, dy: 40 }, cheer: -125, fidget: true, blush: 0.35, parallax: 4 },
    expr: { neutral: { smile: 0.45, mopen: 0.08, lift: 0.15 }, happy: { mopen: 0.55, smile: 1 }, think: { smile: -0.1, asym: 0.5, mopen: 0 } },
  };
}

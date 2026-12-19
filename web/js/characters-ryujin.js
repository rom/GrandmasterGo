// Ryūjin, the Dragon Sage – insane master. A dragon spirit in human form:
// jade-scaled face, golden slit-pupil eyes, antler horns, a flaming crimson
// mane, long whiskers, an imperial dragon robe (longpao) with gold clouds,
// lishui hem stripes and waves, clawed hands and the luminous flaming pearl.
import {
  brush, brushes, brushD, lg, rg, goldGrad, pattern, stoneHand, handDefs, smooth, sym, skinDefs, groundShadow,
} from './characters-kit.js';

export default function ryujin(p) {
  const S = { light: '#b4e8c8', base: '#62b48a', shade: '#2f7a5a', dark: '#1a4a36', iris: ['#fffbd0', '#f6c02a', '#a85a00'], white: '#ffe9a0', blush: '#ff9a4a' };
  const line = '#0c2418';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#e8c060' })}
    ${goldGrad(`${p}gold`)}
    ${goldGrad(`${p}goldH`, [0, 0, 1, 0])}
    ${lg(`${p}robe`, 0, 0, 1, 0, [[0, '#061614'], [0.22, '#0f3430'], [0.42, '#185048'], [0.58, '#103a36'], [0.78, '#16473f'], [1, '#051210']])}
    ${lg(`${p}robeV`, 0, 0, 0, 1, [[0, '#fff', 0.08], [0.3, '#fff', 0], [0.85, '#000', 0.1], [1, '#000', 0.35]])}
    ${lg(`${p}sleeve`, 0, 0, 1, 0, [[0, '#0a2420'], [0.5, '#1c564e'], [1, '#0a2420']])}
    ${lg(`${p}horn`, 0, 1, 0, 0, [[0, '#6a5420'], [0.3, '#d8c080'], [0.7, '#fff4d0'], [1, '#e8d090']])}
    ${lg(`${p}mane`, 0, 0, 0, 1, [[0, '#ffcf4a'], [0.35, '#ff7a1e'], [0.7, '#d0201e'], [1, '#6a0810']])}
    ${lg(`${p}maneL`, 0, 0, 1, 0, [[0, '#ffe08a'], [0.5, '#ff8a2a'], [1, '#c01818']])}
    ${lg(`${p}whisker`, 0, 0, 1, 0, [[0, '#fff6d0'], [1, '#e8b040']])}
    ${rg(`${p}pearl`, 0.38, 0.32, 0.75, [[0, '#ffffff'], [0.25, '#d8fbff'], [0.6, '#62c6e6'], [0.85, '#2a7ab8'], [1, '#6a4ac0']])}
    ${rg(`${p}halo`, 0.5, 0.5, 0.5, [[0, '#bff6ff', 0.75], [0.35, '#6ad8ff', 0.3], [1, '#4ac0ff', 0]])}
    ${rg(`${p}eyeGlow`, 0.5, 0.5, 0.5, [[0, '#ffe060', 0.85], [0.5, '#ffb020', 0.3], [1, '#ff8a00', 0]])}
    ${lg(`${p}flame`, 0, 1, 0, 0, [[0, '#4ac0ff', 0.9], [0.6, '#a8f0ff', 0.6], [1, '#ffffff', 0]])}
    ${lg(`${p}tail`, 0, 0, 0, 1, [[0, '#8ad0a8'], [0.5, '#3a8a64'], [1, '#164a34']])}
    ${pattern('scales', `${p}scales`, '#123828', { scale: 0.55, sw: 1.3, c2: '#c8f0d8' })}
    ${pattern('scales', `${p}scalesG`, '#e9c66a', { scale: 0.7, sw: 1.4, c2: '#fff0b0' })}
    ${pattern('cloud', `${p}clouds`, '#e9c66a', { scale: 1.3, op: 0.55, sw: 1.7 })}
    ${pattern('seigaiha', `${p}waves`, '#e9c66a', { scale: 0.8, op: 0.9, sw: 1.3, bg: '#0c2c2a' })}
  </defs>`;

  // ---------------- tail peeking from behind the robe ----------------
  const tailPts = [[470, 1180], [560, 1250], [640, 1300], [690, 1250], [680, 1180], [700, 1130]];
  const tail = `
    <g data-sway="2.2,0.22,0.5" data-pivot="480,1200">
      <path d="${brushD(tailPts, 74, { a: 1, b: 0.2, peak: 0.1, seg: 10 })}" fill="url(#${p}tail)" stroke="${line}" stroke-width="2.4"/>
      <path d="${brushD(tailPts, 74, { a: 1, b: 0.2, peak: 0.1, seg: 10 })}" fill="url(#${p}scales)" opacity="0.6"/>
      <path d="${brushD(tailPts.map(([x, y]) => [x, y + 14]), 26, { a: 1, b: 0.2, peak: 0.1, seg: 10 })}" fill="#e8d090" opacity="0.65"/>
      <!-- dorsal fins and tuft -->
      ${brushes([
        [[[590, 1250], [604, 1222], [626, 1230]], 12, { a: 1, b: 0.05 }],
        [[[640, 1262], [664, 1236], [684, 1248]], 12, { a: 1, b: 0.05 }],
        [[[700, 1130], [726, 1090], [722, 1050]], 22, { a: 0.6, b: 0.05 }],
        [[[700, 1130], [740, 1110], [760, 1080]], 18, { a: 0.6, b: 0.05 }],
        [[[700, 1130], [710, 1080], [690, 1040]], 18, { a: 0.6, b: 0.05 }],
      ], `url(#${p}maneL)`)}
    </g>`;

  // ---------------- robe ----------------
  const robe = smooth([[320, 340], [282, 390], [272, 560], [250, 800], [222, 1050], [196, 1260], [180, 1352], [300, 1376], [400, 1380], [500, 1376], [620, 1352], [604, 1260], [578, 1050], [550, 800], [528, 560], [518, 390], [480, 340]], true);
  const hem = smooth([[206, 1150], [300, 1174], [400, 1180], [500, 1174], [594, 1150], [610, 1250], [620, 1352], [500, 1376], [400, 1380], [300, 1376], [180, 1352], [190, 1250]], true);
  // lishui diagonal stripes
  const stripeCols = ['#e9c66a', '#f6f0e0', '#2a6ab0', '#c42a2a', '#f6f0e0', '#1a8a6a'];
  let lishui = '';
  for (let i = -16; i < 30; i++) {
    const x = 200 + i * 16;
    lishui += `<path d="M${x} 1250L${x + 60} 1380L${x + 72} 1380L${x + 12} 1250Z" fill="${stripeCols[(i + 32) % stripeCols.length]}" opacity="0.85"/>`;
  }
  const robes = `
    ${groundShadow(p, 400, 1374, 270, 28)}
    ${tail}
    <!-- clawed feet -->
    <path d="M316 1356C300 1372 312 1390 352 1388C380 1388 392 1374 388 1360Z M412 1360C408 1374 420 1388 448 1388C488 1390 500 1372 484 1356Z" fill="url(#${p}skinL)" stroke="${line}" stroke-width="1.8"/>
    <path d="M310 1380l-10 6l12 0M326 1386l-6 8l12-4M474 1386l6 8l-12-4M490 1380l10 6l-12 0" fill="url(#${p}claw)" stroke="#3b2a08" stroke-width="1"/>
    <path d="${robe}" fill="url(#${p}robe)" stroke="${line}" stroke-width="3"/>
    <path d="${robe}" fill="url(#${p}clouds)"/>
    <!-- hem: waves over lishui stripes -->
    <clipPath id="${p}hemClip"><path d="${hem}"/></clipPath>
    <g clip-path="url(#${p}hemClip)">
      <rect x="180" y="1140" width="440" height="250" fill="#0c2c2a"/>
      <rect x="180" y="1140" width="440" height="120" fill="url(#${p}waves)"/>
      ${lishui}
      <!-- sacred mountain peaks -->
      <path d="M360 1250L380 1190L400 1170L420 1190L440 1250Z" fill="url(#${p}gold)" stroke="#5a3a0a" stroke-width="1.5"/>
      <path d="M380 1250L394 1210L400 1200L406 1210L420 1250Z" fill="#1a8a6a" stroke="#5a3a0a" stroke-width="1"/>
    </g>
    <path d="${hem}" fill="none" stroke="url(#${p}gold)" stroke-width="3"/>
    <path d="${robe}" fill="url(#${p}robeV)"/>
    <!-- front opening edge (right side overlap, yanjin) -->
    <path d="M442 370L330 680L306 1000L290 1150" fill="none" stroke="url(#${p}gold)" stroke-width="10"/>
    <path d="M442 370L330 680L306 1000L290 1150" fill="none" stroke="#5a3a0a" stroke-width="1" opacity="0.6"/>
    ${brushes([
      [[[340, 720], [318, 900], [298, 1100]], 8, { a: 0.1, b: 0.5 }],
      [[[460, 720], [478, 900], [500, 1100]], 9, { a: 0.1, b: 0.5 }],
      [[[510, 700], [530, 900], [556, 1100]], 8, { a: 0.1, b: 0.5 }],
      [[[400, 760], [402, 960], [404, 1140]], 6, { a: 0.1, b: 0.5 }],
    ], '#000', 0.4)}
  `;
  const torso = `
    <!-- pijian capelet with gold-scale pattern and border -->
    <path d="M330 314C360 300 440 300 470 314L540 380L470 470L400 500L330 470L260 380Z" fill="#0c2c2a" stroke="${line}" stroke-width="2.4"/>
    <path d="M330 314C360 300 440 300 470 314L540 380L470 470L400 500L330 470L260 380Z" fill="url(#${p}scalesG)" opacity="0.55"/>
    <path d="M330 314C360 300 440 300 470 314L540 380L470 470L400 500L330 470L260 380Z" fill="none" stroke="url(#${p}gold)" stroke-width="8"/>
    <path d="M318 330L276 382L334 456L400 484L466 456L524 382L482 330" fill="none" stroke="#5a3a0a" stroke-width="1.2" opacity="0.7"/>
    <!-- round collar -->
    <path d="M362 296C380 318 420 318 438 296L446 312C424 338 376 338 354 312Z" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.8"/>
    <!-- jade belt -->
    <path d="M282 610C340 626 460 626 518 610L520 656C460 672 340 672 280 656Z" fill="url(#${p}gold)" stroke="${line}" stroke-width="2.2"/>
    ${[300, 340, 380, 420, 460, 500].map((x) => `<rect x="${x - 12}" y="${622 + Math.abs(x - 400) * -0.05}" width="24" height="26" rx="4" fill="url(#${p}scales)" stroke="#5a3a0a" stroke-width="1.2"/><rect x="${x - 10}" y="${624 + Math.abs(x - 400) * -0.05}" width="20" height="22" rx="3" fill="#3aa078" opacity="0.8"/>`).join('')}
  `;

  // ---------------- left arm (screen right): claws around the flaming pearl ----------------
  const flames = [0, 120, 240].map((a) => {
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const ang = (a + t * 150) * Math.PI / 180;
      const rr = 34 + t * 26;
      pts.push([496 + Math.cos(ang) * rr, 470 + Math.sin(ang) * rr]);
    }
    return [pts, 18, { a: 0.9, b: 0.02, peak: 0.15 }];
  });
  const armL = `
    <g data-part="armL">
      <path d="M484 330C528 344 556 400 566 470C574 540 586 640 600 760C570 790 500 790 470 770C478 700 486 600 486 540C486 480 482 420 474 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M484 330C528 344 556 400 566 470C574 540 586 640 600 760C570 790 500 790 470 770C478 700 486 600 486 540C486 480 482 420 474 380Z" fill="url(#${p}clouds)"/>
      ${brushes([[[[540, 440], [552, 580], [566, 760]], 8, { a: 0.1, b: 0.4 }]], '#000', 0.45)}
      <!-- forearm raised toward the chest -->
      <path d="M560 560C556 520 536 500 516 504L480 520L486 580C510 590 540 590 560 560Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.4"/>
      <!-- horseshoe cuff -->
      <path d="M470 512C462 530 466 566 482 582L500 576C488 560 486 532 494 516Z" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.6"/>
      <!-- pearl glow + flaming pearl -->
      <circle cx="496" cy="470" r="80" fill="url(#${p}halo)" data-pulse="0.45,0.85,0.45"/>
      <g data-sway="14,0.12,0" data-pivot="496,470">
        ${brushes(flames, `url(#${p}maneL)`, 0.95)}
        ${brushes(flames.map(([pts, w, o]) => [pts, w * 0.4, o]), '#fff3b0', 0.8)}
      </g>
      <circle cx="496" cy="470" r="30" fill="url(#${p}pearl)" stroke="#1a5a7a" stroke-width="1.5"/>
      <ellipse cx="486" cy="458" rx="11" ry="6" transform="rotate(-30 486 458)" fill="#fff" opacity="0.85"/>
      <path d="M476 486C484 494 500 496 512 488" fill="none" stroke="#e0ffff" stroke-width="2" opacity="0.6"/>
      <!-- claws cradling the pearl -->
      <path d="M472 500C470 520 484 532 500 532C518 532 530 520 526 500C514 508 486 508 472 500Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
      <path d="${brushD([[478, 506], [466, 490], [464, 470], [470, 452]], 13, { a: 1, b: 0.6, peak: 0.1 })}" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.6"/>
      <path d="${brushD([[518, 506], [530, 490], [532, 470], [526, 452]], 13, { a: 1, b: 0.6, peak: 0.1 })}" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.6"/>
      <path d="${brushD([[500, 516], [494, 500], [486, 494]], 12, { a: 1, b: 0.7, peak: 0.1 })}" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.4"/>
      <path d="M466 456C468 444 474 436 482 432C478 442 476 450 474 458Z M530 456C528 444 522 436 514 432C518 442 520 450 522 458Z M488 496C482 492 476 492 472 494C478 498 482 500 486 500Z" fill="url(#${p}claw)" stroke="#3b2a08" stroke-width="1"/>
      <path d="M466 486q5 3 10 0M520 486q5 3 10 0M480 520q8 4 16 0q8 4 16 0" fill="none" stroke="${S.dark}" stroke-width="1.2" opacity="0.7"/>
    </g>`;

  // ---------------- head ----------------
  const face = sym([[400, 118], [352, 128], [334, 160], [330, 196], [338, 226], [356, 252], [380, 272], [400, 282]]);
  const antler = (k) => {
    const m = (pts) => pts.map(([x, y]) => [400 + (x - 400) * k, y]);
    const beam = m([[376, 130], [362, 96], [346, 60], [330, 20], [318, -24]]);
    const t1 = m([[352, 76], [330, 66], [312, 44]]);
    const t2 = m([[336, 34], [312, 20], [300, -4]]);
    const t3 = m([[364, 104], [382, 70], [384, 40]]);
    const t4 = m([[330, 18], [344, -10], [340, -40]]);
    const all = brushD(beam, 18, { a: 1, b: 0.25, peak: 0.05, seg: 8 }) + brushD(t1, 11, { a: 1, b: 0.15, peak: 0.05 }) + brushD(t2, 10, { a: 1, b: 0.15, peak: 0.05 }) + brushD(t3, 10, { a: 1, b: 0.15, peak: 0.05 }) + brushD(t4, 9, { a: 1, b: 0.15, peak: 0.05 });
    const rings = m([[372, 122], [366, 108], [358, 92]]).map(([x, y]) => `<path d="M${x - 8} ${y + 2}q8 -5 16 0" fill="none" stroke="#6a5420" stroke-width="1.4" opacity="0.7"/>`).join('');
    return `<path d="${all}" fill="url(#${p}horn)" stroke="#4a3a10" stroke-width="1.8" stroke-linejoin="round"/>${rings}`;
  };
  const maneLocks = (side) => {
    const out = [];
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const ang = -1.25 + t * 2.3; // from above the brow down to the jaw
      const x0 = 400 + side * Math.cos(ang) * 70;
      const y0 = 200 + Math.sin(ang) * 96;
      const up = t < 0.45;
      const len = 70 + (1 - Math.abs(t - 0.5)) * 70;
      const pts = up
        ? [[x0, y0], [x0 + side * len * 0.45, y0 - len * 0.05], [x0 + side * len * 0.8, y0 - len * 0.35], [x0 + side * len * 0.75, y0 - len * 0.8]]
        : [[x0, y0], [x0 + side * len * 0.4, y0 + len * 0.3], [x0 + side * len * 0.55, y0 + len * 0.9], [x0 + side * len * 0.95, y0 + len * 1.15]];
      out.push([pts, 34 - Math.abs(t - 0.5) * 16, { a: 0.9, b: 0.03, peak: 0.25 }]);
    }
    // long locks flowing over the shoulders
    out.push([[[400 + side * 60, 270], [400 + side * 96, 340], [400 + side * 110, 440], [400 + side * 150, 520]], 30, { a: 0.9, b: 0.03, peak: 0.2 }]);
    out.push([[[400 + side * 70, 250], [400 + side * 130, 300], [400 + side * 160, 380], [400 + side * 210, 410]], 26, { a: 0.9, b: 0.03, peak: 0.2 }]);
    return out;
  };
  const whisker = (side) => `
    <g data-sway="${4 + side},0.24,${side > 0 ? 1.2 : 0}" data-pivot="${400 + side * 18},236">
      <path d="${brushD([[400 + side * 16, 236], [400 + side * 60, 232], [400 + side * 110, 254], [400 + side * 130, 310], [400 + side * 170, 360], [400 + side * 220, 360]], 8, { a: 1, b: 0.05, peak: 0.08, seg: 10 })}" fill="url(#${p}whisker)" stroke="#8a5a10" stroke-width="0.8"/>
    </g>`;
  const head = `
    <g data-part="head">
      <!-- flaming mane behind -->
      <g data-sway="2.5,0.2,0.2" data-pivot="400,200">
        ${brushes(maneLocks(-1), `url(#${p}mane)`)}
        ${brushes(maneLocks(1), `url(#${p}mane)`)}
        <path d="${smooth([[400, 100], [346, 114], [322, 160], [324, 230], [346, 284], [400, 306], [454, 284], [476, 230], [478, 160], [454, 114]], true)}" fill="url(#${p}mane)"/>
        ${brushes(maneLocks(-1).map(([pts, w, o]) => [pts.map(([x, y]) => [x + 3, y - 2]), w * 0.22, o]), '#ffe9a0', 0.75)}
        ${brushes(maneLocks(1).map(([pts, w, o]) => [pts.map(([x, y]) => [x - 3, y - 2]), w * 0.22, o]), '#ffe9a0', 0.75)}
        ${brushes(maneLocks(-1).filter((_, i) => i % 2).map(([pts, w, o]) => [pts.map(([x, y]) => [x - 5, y + 4]), w * 0.3, o]), '#7a0810', 0.5)}
        ${brushes(maneLocks(1).filter((_, i) => i % 2).map(([pts, w, o]) => [pts.map(([x, y]) => [x + 5, y + 4]), w * 0.3, o]), '#7a0810', 0.5)}
      </g>
      <!-- neck with scales -->
      <path d="M366 236L434 236L440 304C426 314 374 314 360 304Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="1.8"/>
      <path d="M366 236L434 236L440 304C426 314 374 314 360 304Z" fill="url(#${p}scales)" opacity="0.5"/>
      <path d="M384 260L416 260L414 304L386 304Z" fill="#e8d090" opacity="0.5"/>
      <path d="M386 270h28M386 282h28M386 294h28" stroke="#8a7030" stroke-width="1" opacity="0.6"/>
      <!-- antlers -->
      ${antler(1)}
      ${antler(-1)}
      <!-- jaw fins -->
      <path d="M338 218C312 226 292 250 286 280C306 268 318 262 334 262C322 276 318 290 320 306C336 288 348 270 356 252Z" fill="url(#${p}maneL)" stroke="${line}" stroke-width="1.6"/>
      <path d="M462 218C488 226 508 250 514 280C494 268 482 262 466 262C478 276 482 290 480 306C464 288 452 270 444 252Z" fill="url(#${p}maneL)" stroke="${line}" stroke-width="1.6"/>
      <path d="${face}" fill="url(#${p}skin)" stroke="${line}" stroke-width="2.4"/>
      <clipPath id="${p}faceClip"><path d="${face}"/></clipPath>
      <g clip-path="url(#${p}faceClip)">
        <rect x="320" y="110" width="160" height="180" fill="url(#${p}scales)" opacity="0.32"/>
        <ellipse cx="400" cy="214" rx="38" ry="64" fill="url(#${p}skin)" opacity="0.85"/>
        <path d="M466 160C472 206 458 250 420 280C446 244 456 206 452 162Z" fill="${S.dark}" opacity="0.4"/>
      </g>
      <g data-part="features">
        <!-- eye glow -->
        <ellipse cx="366" cy="200" rx="36" ry="22" fill="url(#${p}eyeGlow)" data-pulse="0.35,0.8,0.35"/>
        <ellipse cx="434" cy="200" rx="36" ry="22" fill="url(#${p}eyeGlow)" data-pulse="0.35,0.8,0.35"/>
        <!-- snout ridge & nostrils -->
        <path d="M392 176C390 200 388 220 386 236C394 242 406 242 414 236C412 220 410 200 408 176Z" fill="${S.light}" opacity="0.35"/>
        <path d="M386 236C380 240 378 246 384 248M414 236C420 240 422 246 416 248" fill="none" stroke="${line}" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="388" cy="242" rx="3.5" ry="2.2" fill="${line}"/>
        <ellipse cx="412" cy="242" rx="3.5" ry="2.2" fill="${line}"/>
        <!-- forehead jewel -->
        <path d="M400 138L410 150L400 166L390 150Z" fill="url(#${p}gold)" stroke="#5a3a0a" stroke-width="1.2"/>
        <circle cx="400" cy="152" r="4" fill="#ff3a3a"/>
        <g data-face="eyes"></g>
        <g data-face="brows"></g>
        <!-- brow ridges with gold edges -->
        <path d="M338 176C350 164 372 160 388 170M462 176C450 164 428 160 412 170" fill="none" stroke="url(#${p}gold)" stroke-width="2" opacity="0.8"/>
        <g data-face="mouth"></g>
        ${whisker(-1)}
        ${whisker(1)}
        <!-- chin barbels -->
        <g data-sway="3,0.3,0.4" data-pivot="400,282">
          ${brushes([[[[392, 280], [388, 310], [394, 340], [388, 366]], 7, { a: 1, b: 0.05, peak: 0.1 }], [[[408, 280], [414, 314], [408, 344]], 6, { a: 1, b: 0.05, peak: 0.1 }]], `url(#${p}maneL)`)}
        </g>
        <path data-part="sweat" opacity="0" d="M470 150C466 160 464 166 468 170C472 172 476 168 474 162C474 158 472 154 470 150Z" fill="#cfe8ff" stroke="#6a8fb8" stroke-width="1.2"/>
      </g>
      <!-- forelock flames -->
      <g data-part="hairfront">
        <g data-sway="3,0.27,0.9" data-pivot="400,120">
          ${brushes([
            [[[400, 112], [372, 120], [352, 140], [344, 168]], 20, { a: 1, b: 0.05, peak: 0.2 }],
            [[[400, 112], [428, 120], [448, 140], [456, 168]], 20, { a: 1, b: 0.05, peak: 0.2 }],
            [[[400, 116], [390, 100], [392, 76], [408, 58]], 16, { a: 1, b: 0.05, peak: 0.2 }],
          ], `url(#${p}maneL)`)}
          ${brushes([[[[398, 116], [376, 124], [360, 144]], 3, { a: 0.5, b: 0.1 }], [[[402, 116], [424, 124], [440, 144]], 3, { a: 0.5, b: 0.1 }]], '#ffe08a', 0.8)}
        </g>
      </g>
    </g>`;

  // ---------------- right arm (screen left): claw with the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M318 330C276 342 252 400 246 470C242 520 246 552 254 574C278 584 306 580 318 568C314 520 314 470 320 420Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M318 330C276 342 252 400 246 470C242 520 246 552 254 574C278 584 306 580 318 568C314 520 314 470 320 420Z" fill="url(#${p}clouds)"/>
      <g data-part="foreR">
        <path d="M244 536C214 620 204 720 222 800C262 836 340 836 364 806C372 720 366 620 356 540Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        <path d="M244 536C214 620 204 720 222 800C262 836 340 836 364 806C372 720 366 620 356 540Z" fill="url(#${p}clouds)"/>
        <path d="M222 800C262 836 340 836 364 806" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
        ${brushes([[[[252, 600], [240, 700], [250, 806]], 8, { a: 0.1, b: 0.4 }], [[[320, 600], [328, 700], [326, 816]], 7, { a: 0.1, b: 0.4 }]], '#000', 0.45)}
        <path d="M244 544C244 516 280 498 318 488C336 484 350 484 360 486L366 546C340 558 300 572 270 578C256 572 244 560 244 544Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        <!-- horseshoe cuff -->
        <path d="M342 480C364 478 380 512 376 552L356 556C352 532 346 506 342 480Z" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.8"/>
        <g data-part="handR">
          <g transform="translate(370 520) rotate(10) scale(0.95)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#e8c060', line, claw: true })}</g>
        </g>
      </g>
    </g>`;

  const markup = `${defs}
  <g data-part="body">
    ${robes}
    <g data-part="torso">
      ${torso}
      ${armL}
      ${head}
      ${armR}
    </g>
  </g>`;

  return {
    markup,
    view: { full: [20, -60, 760, 1460], portrait: [130, -50, 540, 580] },
    pivots: { root: [400, 1370], waist: [400, 640], neck: [400, 296], shoulder: [300, 340], elbow: [262, 556], wrist: [370, 520], shoulderL: [500, 340] },
    face: {
      eyes: { x: 400, dx: 34, y: 202, w: 40, h: 11, slant: 8, lid: 5, wing: 0.22, lashes: 0, iris: { r: 11, slit: true, ring: '#7a3a00' }, crease: false, lidCol: '#06140e', shadowCol: '#a05a00', lowerW: 2 },
      brows: { x: 400, dx: 34, y: 172, w: 46, thick: 11, color: '#163e2c', stroke: '#06140e', strokeW: 1.2, arch: 2, range: 8, a: 1, b: 0.1, peak: 0.2, drop: -6 },
      mouth: { cx: 400, cy: 262, w: 40, lineW: 3, lineCol: '#06140e', innerCol: '#3a0810', tongueCol: '#a02838', shadeCol: '#1a4a36', drop: 0.55, fangs: 9 },
    },
    tune: { place: { sh: -8, el: 24, wr: 150, s: 1.15, dx: 10, dy: 40 }, cheer: -20, blush: 0, parallax: 3, breath: 5.5 },
    expr: { neutral: { smile: 0.12, squint: 0.2, lift: -0.2, tilt: -0.3 }, happy: { mopen: 0.35, smile: 0.75 } },
  };
}

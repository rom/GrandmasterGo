// Min-ji, the hanok scholar – easy master. A bright young Korean woman in
// hanbok: yellow jeogori with navy collar, white dongjeong and red goreum
// ribbons, a deep red chima with a gold-leaf hem, a long braid with a red
// daenggi ribbon, and a thread-bound book.
import {
  brush, brushes, lg, rg, goldGrad, pattern, stoneHand, handDefs, ear, smooth, sym, skinDefs, groundShadow,
} from './characters-kit.js';

export default function minji(p) {
  const S = { light: '#fff0e4', base: '#f6d3bd', shade: '#e0a88c', dark: '#b8745c', iris: ['#8c5a34', '#3e2412', '#120804'], blush: '#ff6f78' };
  const line = '#4a2418';
  const hair = '#0e0b10';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#f6b8b0' })}
    ${goldGrad(`${p}gold`)}
    ${lg(`${p}jeo`, 0, 0, 1, 0.4, [[0, '#ffe58a'], [0.5, '#f6cc4a'], [1, '#d8a426']])}
    ${lg(`${p}jeoD`, 0, 0, 1, 0, [[0, '#c99a24'], [0.45, '#f7d260'], [1, '#c08c1c']])}
    ${lg(`${p}chima`, 0, 0, 1, 0, [[0, '#5e0c1a'], [0.22, '#a3192c'], [0.4, '#c42a3a'], [0.55, '#9c1628'], [0.72, '#b8263a'], [1, '#580a18']])}
    ${lg(`${p}chimaV`, 0, 0, 0, 1, [[0, '#000', 0.35], [0.15, '#000', 0], [0.9, '#000', 0.05], [1, '#000', 0.3]])}
    ${lg(`${p}git`, 0, 0, 1, 1, [[0, '#3a4598'], [1, '#1b2160']])}
    ${lg(`${p}ribbon`, 0, 0, 1, 0, [[0, '#9a0f22'], [0.5, '#e0303e'], [1, '#a01426']])}
    ${lg(`${p}hair`, 0, 0, 0, 1, [[0, '#2b2733'], [0.5, '#121016'], [1, '#060507']])}
    ${lg(`${p}hairHi`, 0, 0, 1, 0, [[0, '#8a7ea0', 0], [0.5, '#a89ac0', 0.6], [1, '#8a7ea0', 0]])}
    ${lg(`${p}book`, 0, 0, 1, 1, [[0, '#3d5f8a'], [1, '#1e3352']])}
    ${lg(`${p}paper`, 0, 0, 1, 0, [[0, '#efe3c4'], [1, '#d4c29a']])}
    ${lg(`${p}shadeV`, 0, 0, 0, 1, [[0, '#fff', 0.2], [0.4, '#fff', 0], [1, '#000', 0.25]])}
    ${pattern('cloud', `${p}clouds`, '#b8860b', { scale: 0.6, op: 0.35, sw: 1.4 })}
    ${pattern('sakura', `${p}flowers`, '#f0c44a', { scale: 0.75, op: 0.95, c2: '#fff4c0' })}
    ${pattern('lattice', `${p}lat`, '#e8b84a', { scale: 0.6, op: 0.4 })}
    ${pattern('dots', `${p}dots`, '#e8b84a', { r: 1, op: 0.35 })}
  </defs>`;

  // ---------------- chima (skirt) ----------------
  const chima = smooth([[330, 440], [286, 560], [246, 760], [212, 980], [190, 1200], [182, 1340], [260, 1366], [400, 1372], [540, 1366], [618, 1340], [610, 1200], [588, 980], [554, 760], [514, 560], [470, 440]], false) + 'Z';
  const hem = smooth([[190, 1220], [260, 1236], [400, 1242], [540, 1236], [610, 1220], [618, 1340], [540, 1366], [400, 1372], [260, 1366], [182, 1340]], true);
  const skirt = `
    ${groundShadow(p, 400, 1372, 270, 28)}
    <!-- kkotsin shoes -->
    <path d="M330 1360C322 1372 330 1386 360 1386C380 1386 388 1376 384 1364Z" fill="#f4e7d8" stroke="${line}" stroke-width="1.8"/>
    <path d="M330 1360c-6-6-4-12 4-10" fill="none" stroke="#c42a3a" stroke-width="3"/>
    <path d="${chima}" fill="url(#${p}chima)" stroke="${line}" stroke-width="2.8"/>
    <path d="${chima}" fill="url(#${p}chimaV)"/>
    <!-- gold-leaf (geumbak) hem -->
    <path d="${hem}" fill="url(#${p}flowers)"/>
    <path d="${smooth([[190, 1220], [260, 1236], [400, 1242], [540, 1236], [610, 1220]])}" fill="none" stroke="url(#${p}gold)" stroke-width="5"/>
    <path d="${smooth([[186, 1300], [260, 1318], [400, 1324], [540, 1318], [614, 1300]])}" fill="none" stroke="url(#${p}gold)" stroke-width="2.5"/>
    <!-- pleats -->
    ${brushes([
      [[[350, 470], [320, 700], [280, 1000], [250, 1350]], 9, { a: 0.1, b: 0.6 }],
      [[[380, 480], [370, 800], [356, 1360]], 8, { a: 0.1, b: 0.6 }],
      [[[420, 480], [432, 800], [444, 1360]], 8, { a: 0.1, b: 0.6 }],
      [[[450, 470], [480, 700], [520, 1000], [552, 1350]], 9, { a: 0.1, b: 0.6 }],
      [[[300, 600], [258, 900], [220, 1300]], 6, { a: 0.1, b: 0.5 }],
      [[[500, 600], [542, 900], [580, 1300]], 6, { a: 0.1, b: 0.5 }],
    ], '#3a0610', 0.5)}
    ${brushes([
      [[[364, 480], [348, 760], [326, 1100], [312, 1350]], 6, { a: 0.1, b: 0.3 }],
      [[[436, 480], [452, 760], [474, 1100], [488, 1350]], 6, { a: 0.1, b: 0.3 }],
      [[[268, 700], [236, 1000], [214, 1300]], 4, { a: 0.1, b: 0.3 }],
    ], '#ff8a8a', 0.3)}
    <!-- the other shoe toe peeking out -->
    <path d="M430 1366C428 1378 440 1388 466 1386C482 1384 486 1374 480 1366Z" fill="#f4e7d8" stroke="${line}" stroke-width="1.8"/>
    <path d="M478 1366c8-6 6-12-2-10" fill="none" stroke="#c42a3a" stroke-width="3"/>
  `;

  // ---------------- jeogori (jacket) ----------------
  const jeo = smooth([[372, 298], [322, 316], [290, 340], [292, 400], [300, 470], [400, 492], [500, 470], [508, 400], [510, 340], [478, 316], [428, 298]], true);
  const torso = `
    <!-- chima waistband under the jacket -->
    <path d="M318 430C360 446 440 446 482 430L486 470L314 470Z" fill="#8e1424" stroke="${line}" stroke-width="2"/>
    <path d="${jeo}" fill="url(#${p}jeo)" stroke="${line}" stroke-width="2.6"/>
    <path d="${jeo}" fill="url(#${p}clouds)"/>
    <path d="${jeo}" fill="url(#${p}shadeV)"/>
    <!-- neck & V opening -->
    <path d="M374 292L426 292L412 338L400 372L388 338Z" fill="url(#${p}neck)"/>
    <!-- git collar (left over right) with white dongjeong -->
    <path d="M360 290L378 292L402 376L392 392Z" fill="url(#${p}git)" stroke="${line}" stroke-width="1.8"/>
    <path d="M442 290L420 292L396 378L332 470L310 462Z" fill="url(#${p}git)" stroke="${line}" stroke-width="1.8"/>
    <path d="M368 290L380 292L404 374L397 384Z" fill="#fbf8f2" stroke="${line}" stroke-width="1.2"/>
    <path d="M432 290L420 292L397 372L404 380Z" fill="#fbf8f2" stroke="${line}" stroke-width="1.2"/>
    ${brush([[436, 300], [400, 380], [330, 460]], 3, '#7c88d8', { op: 0.5 })}
    <!-- folds -->
    ${brushes([
      [[[300, 360], [330, 350], [352, 330]], 5, { a: 0.1, b: 0.1 }],
      [[[500, 360], [470, 350], [448, 330]], 5, { a: 0.1, b: 0.1 }],
      [[[460, 400], [470, 440], [478, 470]], 5, { a: 0.1, b: 0.2 }],
    ], '#9a6a10', 0.45)}
    <!-- goreum: bow and long ribbons -->
    <g data-sway="2.4,0.25,0.8" data-pivot="352,436" data-react="1">
      <path d="M352 436C346 500 338 560 330 640L352 642C356 570 360 500 362 438Z" fill="url(#${p}ribbon)" stroke="${line}" stroke-width="1.8"/>
      <path d="M362 438C372 500 384 540 396 594L418 588C402 540 386 500 370 436Z" fill="url(#${p}ribbon)" stroke="${line}" stroke-width="1.8"/>
      ${brushes([[[[352, 450], [346, 540], [340, 630]], 3, { a: 0.2, b: 0.2 }], [[[370, 450], [388, 520], [404, 586]], 3, { a: 0.2, b: 0.2 }]], '#ff9a9a', 0.45)}
    </g>
    <path d="M358 420C330 404 316 420 326 436C336 446 350 440 360 434C372 446 390 444 392 430C392 416 376 412 358 420Z" fill="url(#${p}ribbon)" stroke="${line}" stroke-width="1.8"/>
    <path d="M352 424C356 432 362 436 366 432C368 426 362 420 352 424Z" fill="#7a0a1a" stroke="${line}" stroke-width="1.2"/>
  `;

  // ---------------- braid ----------------
  let braid = '';
  for (let i = 0; i < 11; i++) {
    const y = 300 + i * 27;
    const x = 462 + Math.sin(i * 0.45) * 5 - i * 1.3;
    const w = 30 - i * 1.2;
    const rot = i % 2 ? 28 : -28;
    braid += `<ellipse cx="${x.toFixed(1)}" cy="${y}" rx="${(w / 2).toFixed(1)}" ry="19" transform="rotate(${rot} ${x.toFixed(1)} ${y})" fill="url(#${p}hair)" stroke="#000" stroke-width="1.4"/>`;
    braid += `<path d="M${(x - w * 0.22).toFixed(1)} ${y - 10}Q${x.toFixed(1)} ${y - 2} ${(x + w * 0.16).toFixed(1)} ${y + 10}" transform="rotate(${rot / 2} ${x.toFixed(1)} ${y})" fill="none" stroke="#9a8cb4" stroke-width="2.2" opacity="0.5" stroke-linecap="round"/>`;
  }
  const braidG = `
    <g data-sway="1.6,0.22,0.1" data-pivot="470,300" data-react="1">
      ${braid}
      <!-- daenggi ribbon -->
      <path d="M440 600L478 600L486 690C470 700 450 700 436 690Z" fill="url(#${p}ribbon)" stroke="${line}" stroke-width="1.8"/>
      <path d="M440 650L484 650" stroke="url(#${p}gold)" stroke-width="3"/>
      <path d="M445 666L452 680M458 662L462 682M470 666L474 680" stroke="url(#${p}gold)" stroke-width="2" opacity="0.8"/>
      <path d="M436 692L444 720L456 698L468 724L486 692Z" fill="url(#${p}ribbon)" stroke="${line}" stroke-width="1.6"/>
    </g>`;

  // ---------------- left arm (screen right) holding a book ----------------
  const armL = `
    <g data-part="armL">
      <path d="M486 318C522 330 540 380 548 440C554 490 552 530 546 560C526 572 498 568 482 556C486 510 488 450 482 400Z" fill="url(#${p}jeoD)" stroke="${line}" stroke-width="2.6"/>
      <path d="M486 318C522 330 540 380 548 440C554 490 552 530 546 560C526 572 498 568 482 556C486 510 488 450 482 400Z" fill="url(#${p}clouds)"/>
      <!-- forearm across to the book at the hip -->
      <path d="M480 540C500 528 530 528 546 540L540 600C524 616 500 620 488 610Z" fill="url(#${p}jeoD)" stroke="${line}" stroke-width="2.4"/>
      <path d="M486 600C500 612 528 612 542 596L544 616C528 632 498 632 484 620Z" fill="url(#${p}git)" stroke="${line}" stroke-width="2"/>
      <!-- book -->
      <g transform="rotate(-8 520 660)">
        <rect x="470" y="600" width="104" height="138" rx="3" fill="url(#${p}paper)" stroke="${line}" stroke-width="1.6"/>
        <rect x="466" y="596" width="104" height="138" rx="3" fill="url(#${p}book)" stroke="${line}" stroke-width="2"/>
        <path d="M478 600V730" stroke="#e8dcc0" stroke-width="1.6"/>
        <path d="M466 616h14M466 646h14M466 676h14M466 706h14" stroke="#e8dcc0" stroke-width="2"/>
        <rect x="528" y="610" width="26" height="72" fill="#efe3c4" stroke="${line}" stroke-width="1.2"/>
        <text x="541" y="636" font-family="Brush KR" font-size="20" text-anchor="middle" fill="#2a1a10">바</text>
        <text x="541" y="664" font-family="Brush KR" font-size="20" text-anchor="middle" fill="#2a1a10">둑</text>
      </g>
      <!-- hand over the book -->
      <path d="M492 640C480 650 484 672 500 678C516 684 530 676 534 660C536 646 524 634 510 634C502 634 496 636 492 640Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
      <path d="M500 646c8 0 16 2 22 6M498 656c8 0 16 2 22 6M500 666c6 0 12 2 18 4" fill="none" stroke="${line}" stroke-width="1.1" opacity="0.45"/>
      <path d="M512 678c3 2 6 2 9 0M522 674c3 2 6 2 9 0" fill="none" stroke="#f6b8b0" stroke-width="3" stroke-linecap="round"/>
    </g>`;

  // ---------------- head ----------------
  const face = sym([[400, 112], [356, 120], [338, 150], [336, 190], [342, 228], [356, 254], [378, 272], [400, 278]]);
  const head = `
    <g data-part="head">
      <!-- hair behind (nape bun gathering into the braid) -->
      <path d="${smooth([[400, 92], [346, 100], [322, 140], [320, 200], [334, 246], [372, 268], [430, 270], [462, 250], [480, 200], [478, 140], [454, 100]], true)}" fill="url(#${p}hair)"/>
      <path d="M368 236L432 236L436 298C424 308 376 308 364 298Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="1.8"/>
      <path d="M366 244C382 270 418 270 434 244L434 266C418 284 382 284 366 266Z" fill="${S.dark}" opacity="0.3"/>
      ${ear(340, 206, 0.95, -1, `url(#${p}skin)`, S.shade, line)}
      ${ear(460, 206, 0.95, 1, `url(#${p}skin)`, S.shade, line)}
      <circle cx="341" cy="232" r="3.5" fill="url(#${p}gold)"/>
      <circle cx="459" cy="232" r="3.5" fill="url(#${p}gold)"/>
      <path d="${face}" fill="url(#${p}skin)" stroke="${line}" stroke-width="2.2"/>
      <path d="M462 160C468 206 454 246 420 272C444 240 454 204 450 164Z" fill="${S.shade}" opacity="0.38"/>
      <ellipse cx="400" cy="266" rx="18" ry="6" fill="url(#${p}lightG)" opacity="0.35"/>
      <g data-part="features">
        <g data-part="blush" opacity="0.4">
          <ellipse cx="358" cy="232" rx="20" ry="11" fill="url(#${p}blushG)"/>
          <ellipse cx="442" cy="232" rx="20" ry="11" fill="url(#${p}blushG)"/>
        </g>
        <!-- nose -->
        <path d="M404 196C408 210 410 222 408 230C404 232 400 232 398 231C404 224 404 210 404 196Z" fill="${S.shade}" opacity="0.4"/>
        <path d="M393 232C397 235 404 235 408 232" fill="none" stroke="${S.dark}" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
        <ellipse cx="400" cy="224" rx="4" ry="2.4" fill="#fff" opacity="0.4"/>
        <g data-face="eyes"></g>
        <g data-face="brows"></g>
        <g data-face="mouth"></g>
        <g data-part="tear" opacity="0">
          <path d="M366 214C362 222 360 230 364 233C368 235 372 231 370 225C370 221 368 217 366 214Z" fill="#cfeaff" stroke="#6aa0d0" stroke-width="1.1"/>
        </g>
      </g>
      <!-- front hair: smooth centre parting, framing the face -->
      <g data-part="hairfront">
        <path d="${smooth([[400, 92], [352, 98], [326, 126], [318, 172], [326, 214], [344, 246], [346, 214], [340, 196], [346, 160], [370, 130], [400, 120], [430, 130], [454, 160], [460, 196], [454, 214], [456, 246], [474, 214], [482, 172], [474, 126], [448, 98]], true)}" fill="url(#${p}hair)" stroke="#000" stroke-width="1.6"/>
        ${brushes([
          [[[398, 100], [370, 112], [348, 140], [336, 190]], 2, { a: 0.3, b: 0.1 }],
          [[[398, 100], [376, 106], [342, 126], [326, 170]], 2, { a: 0.3, b: 0.1 }],
          [[[402, 100], [430, 112], [452, 140], [464, 190]], 2, { a: 0.3, b: 0.1 }],
          [[[402, 100], [424, 106], [458, 126], [474, 170]], 2, { a: 0.3, b: 0.1 }],
        ], '#3a3448', 0.9)}
        <path d="M352 112C376 98 424 98 448 112" fill="none" stroke="url(#${p}hairHi)" stroke-width="8" stroke-linecap="round"/>
        <path d="M400 96L400 120" stroke="#4a3e58" stroke-width="1.5" opacity="0.7"/>
        <!-- a few loose wisps -->
        <g data-sway="2.5,0.31,0.6" data-pivot="346,140">
          ${brush([[348, 140], [340, 172], [340, 206], [346, 234]], 2.6, hair, { a: 1, b: 0.05, peak: 0.2 })}
        </g>
        <g data-sway="2.5,0.29,2.1" data-pivot="454,140">
          ${brush([[452, 140], [460, 172], [460, 206], [454, 232]], 2.6, hair, { a: 1, b: 0.05, peak: 0.2 })}
        </g>
        <!-- small flower hairpin -->
        <g transform="translate(456 118)">
          ${[0, 72, 144, 216, 288].map((a) => `<ellipse transform="rotate(${a}) translate(0 -7)" rx="4.5" ry="7" fill="#ff8aa0" stroke="#a02a40" stroke-width="1"/>`).join('')}
          <circle r="4" fill="url(#${p}gold)"/>
        </g>
      </g>
    </g>`;

  // ---------------- right arm (screen left) holding the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M312 318C278 330 260 380 254 440C250 490 252 530 258 560C278 572 304 568 318 556C314 510 312 450 318 400Z" fill="url(#${p}jeoD)" stroke="${line}" stroke-width="2.6"/>
      <path d="M312 318C278 330 260 380 254 440C250 490 252 530 258 560C278 572 304 568 318 556C314 510 312 450 318 400Z" fill="url(#${p}clouds)"/>
      ${brushes([[[[272, 400], [266, 480], [270, 550]], 5, { a: 0.1, b: 0.3 }]], '#9a6a10', 0.4)}
      <g data-part="foreR">
        <path d="M252 540C252 512 280 496 318 486C336 482 350 482 360 484L366 540C340 552 300 566 270 572C258 566 252 556 252 540Z" fill="url(#${p}jeoD)" stroke="${line}" stroke-width="2.6"/>
        <path d="M252 540C252 512 280 496 318 486C336 482 350 482 360 484L366 540C340 552 300 566 270 572C258 566 252 556 252 540Z" fill="url(#${p}clouds)"/>
        ${brushes([[[[272, 530], [312, 512], [350, 504]], 4, { a: 0.1, b: 0.2 }]], '#fff2b0', 0.5)}
        <!-- kkeutdong cuff -->
        <path d="M346 482C360 480 372 508 370 540L356 544C350 524 346 504 346 482Z" fill="url(#${p}git)" stroke="${line}" stroke-width="2"/>
        <g data-part="handR">
          <g transform="translate(364 516) rotate(12) scale(0.86)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#f6b8b0', line })}</g>
        </g>
      </g>
    </g>`;

  const markup = `${defs}
  <g data-part="body">
    ${skirt}
    <g data-part="torso">
      ${torso}
      ${head}
      ${braidG}
      ${armL}
      ${armR}
    </g>
  </g>`;

  return {
    markup,
    view: { full: [40, 30, 720, 1370], portrait: [160, 40, 480, 500] },
    pivots: { root: [400, 1370], waist: [400, 470], neck: [400, 292], shoulder: [300, 330], elbow: [266, 550], wrist: [364, 516], shoulderL: [500, 330] },
    face: {
      eyes: { x: 400, dx: 30, y: 200, w: 38, h: 12.5, slant: 3, lid: 4, wing: 0.14, lashes: 3, lashLen: 7, iris: { r: 10.5, pupil: 0.45 }, crease: true, creaseW: 1.1, lidCol: '#1e0e08', creaseCol: '#b8745c' },
      brows: { x: 400, dx: 31, y: 174, w: 36, thick: 4.5, color: '#2a1a14', arch: 5, range: 8, a: 0.7, b: 0.15, peak: 0.4 },
      mouth: { cx: 400, cy: 250, w: 28, lipH: 4.5, bow: 0.6, lip: '#d9505e', lip2: '#c43a4c', lineW: 2, lineCol: '#7a1e28', innerCol: '#5a1018', tongueCol: '#d2626a', shadeCol: '#c47a6a', drop: 0.55 },
    },
    tune: { place: { sh: -8, el: 24, wr: 150, s: 1.15, dx: 10, dy: 40 }, cheer: -40, blush: 0.35, parallax: 3 },
    expr: { neutral: { smile: 0.3, lift: 0.1 } },
  };
}

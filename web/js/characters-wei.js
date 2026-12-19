// Master Wei Lao – hard master. A venerable Chinese scholar-sage with a long
// flowing white beard and drooping white eyebrows, a black gauze scholar's
// cap, an ink-blue hanfu with wide sleeves and silver cloud embroidery, a
// jade pendant at his sash and a gnarled staff with a gourd.
import {
  brush, brushes, lg, rg, goldGrad, pattern, stoneHand, handDefs, ear, smooth, sym, skinDefs, groundShadow,
} from './characters-kit.js';

export default function wei(p) {
  const S = { light: '#f6dcc4', base: '#e6bc9a', shade: '#c48e6c', dark: '#94604a', iris: ['#6a4a34', '#2e1e12', '#0c0805'] };
  const line = '#3a2218';
  const white = '#f6f3ec';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#ecc8b0' })}
    ${goldGrad(`${p}gold`)}
    ${lg(`${p}robe`, 0, 0, 1, 0, [[0, '#0e1c32'], [0.25, '#1f3a5f'], [0.45, '#2b4c78'], [0.6, '#1e385c'], [0.8, '#284870'], [1, '#0c182c']])}
    ${lg(`${p}robeV`, 0, 0, 0, 1, [[0, '#fff', 0.1], [0.3, '#fff', 0], [0.85, '#000', 0.12], [1, '#000', 0.35]])}
    ${lg(`${p}sleeve`, 0, 0, 1, 0, [[0, '#13253f'], [0.5, '#2c4e7a'], [1, '#14263f']])}
    ${lg(`${p}collar`, 0, 0, 1, 1, [[0, '#1a1a22'], [1, '#050508']])}
    ${lg(`${p}cap`, 0, 0, 0, 1, [[0, '#3a3a44'], [0.4, '#16161c'], [1, '#050507']])}
    ${lg(`${p}beard`, 0, 0, 0, 1, [[0, '#ffffff'], [0.6, '#ece8e0'], [1, '#c9c4ba']])}
    ${lg(`${p}beardS`, 0, 0, 1, 0, [[0, '#a8a49c'], [0.5, '#e8e4dc'], [1, '#9a968e']])}
    ${lg(`${p}staff`, 0, 0, 1, 0, [[0, '#3a2412'], [0.4, '#8a6034'], [0.6, '#a87a48'], [1, '#2e1c0c']])}
    ${rg(`${p}gourd`, 0.35, 0.3, 0.75, [[0, '#f0c070'], [0.5, '#c08030'], [1, '#6a3a10']])}
    ${rg(`${p}jade`, 0.35, 0.3, 0.7, [[0, '#d8f8e0'], [0.5, '#6ac090'], [1, '#2a6a48']])}
    ${lg(`${p}sash`, 0, 0, 0, 1, [[0, '#5a1e14'], [0.5, '#7e2e1e'], [1, '#3e140c']])}
    ${pattern('cloud', `${p}clouds`, '#a8c0e0', { scale: 1.3, op: 0.32, sw: 1.6 })}
    ${pattern('wave', `${p}waves`, '#a8c0e0', { scale: 0.8, op: 0.5, sw: 1.6 })}
    ${pattern('dots', `${p}gauze`, '#6a6a7a', { r: 0.6, op: 0.4 })}
  </defs>`;

  // ---------------- robe ----------------
  const robe = smooth([[320, 330], [286, 380], [276, 560], [256, 800], [232, 1050], [214, 1260], [206, 1350], [300, 1372], [400, 1376], [500, 1372], [594, 1350], [586, 1260], [568, 1050], [544, 800], [524, 560], [514, 380], [480, 330]], true);
  const hemBand = smooth([[216, 1260], [300, 1282], [400, 1288], [500, 1282], [586, 1260], [594, 1350], [500, 1372], [400, 1376], [300, 1372], [206, 1350]], true);
  const staff = `
    <g>
      <path d="M566 120C560 300 572 520 566 760C562 980 570 1180 566 1380" fill="none" stroke="url(#${p}staff)" stroke-width="16" stroke-linecap="round"/>
      <path d="M566 120C560 300 572 520 566 760C562 980 570 1180 566 1380" fill="none" stroke="#2a1608" stroke-width="16" stroke-linecap="round" opacity="0.15"/>
      <path d="M562 300c6 4 6 10 0 14M570 640c-6 4-6 10 0 14M564 980c6 4 6 10 0 14M568 1180c-6 4-6 10 0 14" fill="none" stroke="#2a1608" stroke-width="2"/>
      <!-- gnarled crook -->
      <path d="M566 124C560 90 576 64 600 66C622 68 626 96 610 104C600 108 592 98 598 90" fill="none" stroke="url(#${p}staff)" stroke-width="15" stroke-linecap="round"/>
      <path d="M566 124C560 90 576 64 600 66C622 68 626 96 610 104" fill="none" stroke="#2a1608" stroke-width="2" opacity="0.5"/>
      <!-- gourd on a red cord -->
      <path d="M604 100C606 116 608 128 608 140" stroke="#b02a1a" stroke-width="3"/>
      <g data-sway="3,0.3,0.7" data-pivot="606,104">
        <ellipse cx="608" cy="160" rx="16" ry="18" fill="url(#${p}gourd)" stroke="${line}" stroke-width="2"/>
        <ellipse cx="608" cy="206" rx="24" ry="28" fill="url(#${p}gourd)" stroke="${line}" stroke-width="2"/>
        <path d="M594 178C600 182 616 182 622 178" fill="none" stroke="#b02a1a" stroke-width="4"/>
        <rect x="603" y="136" width="10" height="10" rx="2" fill="#6a3a10" stroke="${line}" stroke-width="1.2"/>
        <ellipse cx="600" cy="196" rx="6" ry="10" fill="#fff" opacity="0.25"/>
      </g>
    </g>`;
  const robes = `
    ${groundShadow(p, 400, 1374, 260, 28)}
    <!-- cloth shoes -->
    <path d="M330 1356C322 1376 336 1388 368 1386C390 1384 396 1370 392 1360Z M408 1360C404 1370 410 1384 432 1386C464 1388 478 1376 470 1356Z" fill="#1a1a22" stroke="${line}" stroke-width="1.8"/>
    <path d="M336 1364C350 1360 370 1360 386 1364M414 1364C430 1360 450 1360 464 1364" stroke="#f0ece0" stroke-width="2"/>
    <path d="${robe}" fill="url(#${p}robe)" stroke="${line}" stroke-width="3"/>
    <path d="${robe}" fill="url(#${p}clouds)"/>
    <path d="${hemBand}" fill="#0c1628" stroke="${line}" stroke-width="2"/>
    <path d="${hemBand}" fill="url(#${p}waves)"/>
    <path d="${robe}" fill="url(#${p}robeV)"/>
    <!-- overlapping front panel edge (left over right) -->
    <path d="M444 330L330 640L300 1000L280 1360" fill="none" stroke="#050a14" stroke-width="22"/>
    <path d="M444 330L330 640L300 1000L280 1360" fill="none" stroke="url(#${p}collar)" stroke-width="18"/>
    <path d="M436 334L322 640L292 1000L272 1360" fill="none" stroke="#e8e4da" stroke-width="2" opacity="0.6"/>
    ${brushes([
      [[[340, 700], [320, 900], [300, 1120], [290, 1340]], 8, { a: 0.1, b: 0.5 }],
      [[[440, 700], [452, 900], [470, 1120], [490, 1340]], 9, { a: 0.1, b: 0.5 }],
      [[[500, 700], [520, 900], [540, 1120], [560, 1340]], 8, { a: 0.1, b: 0.5 }],
      [[[390, 760], [394, 1000], [396, 1340]], 6, { a: 0.1, b: 0.5 }],
    ], '#050a14', 0.5)}
    ${brushes([
      [[[420, 760], [430, 1000], [440, 1300]], 5, { a: 0.1, b: 0.3 }],
      [[[300, 760], [280, 1000], [258, 1300]], 4, { a: 0.1, b: 0.3 }],
    ], '#9ab4dc', 0.3)}
  `;
  const torso = `
    <!-- chest: inner white collar, black outer collar crossing -->
    <path d="M372 292L428 292L414 348L400 392L386 348Z" fill="url(#${p}neck)"/>
    <path d="M362 290L380 292L404 396L394 410Z" fill="${white}" stroke="${line}" stroke-width="1.4"/>
    <path d="M438 290L420 292L396 396L336 560L322 552Z" fill="${white}" stroke="${line}" stroke-width="1.4"/>
    <path d="M342 286L362 290L394 410L380 432Z" fill="url(#${p}collar)" stroke="${line}" stroke-width="1.8"/>
    <path d="M460 288L438 290L322 552L300 544Z" fill="url(#${p}collar)" stroke="${line}" stroke-width="1.8"/>
    <!-- sash with jade pendant -->
    <path d="M280 600C340 616 460 616 520 600L522 650C460 666 340 666 278 650Z" fill="url(#${p}sash)" stroke="${line}" stroke-width="2.2"/>
    <path d="M280 616C340 632 460 632 520 616M280 636C340 652 460 652 522 636" fill="none" stroke="#c87a4a" stroke-width="1.2" opacity="0.6"/>
    <path d="M362 648C356 700 350 760 344 820L366 822C372 760 376 700 380 650Z M384 652C390 710 398 770 404 828L426 824C418 766 410 708 402 652Z" fill="url(#${p}sash)" stroke="${line}" stroke-width="1.6"/>
    <path d="M360 636C350 620 360 610 376 618C386 608 400 616 394 632C388 644 368 646 360 636Z" fill="url(#${p}sash)" stroke="${line}" stroke-width="1.6"/>
    <g data-sway="2,0.28,1.4" data-pivot="460,650" data-react="1">
      <path d="M460 650L460 700" stroke="#b02a1a" stroke-width="3"/>
      <path d="M440 700C440 690 480 690 480 700C482 726 470 740 460 742C450 740 438 726 440 700Z" fill="url(#${p}jade)" stroke="#1e4a30" stroke-width="1.6"/>
      <circle cx="460" cy="714" r="6" fill="none" stroke="#1e4a30" stroke-width="1.6"/>
      <path d="M460 742L460 760" stroke="#b02a1a" stroke-width="3"/>
      <path d="M454 760L466 760L470 806L450 806Z" fill="#c4301e" stroke="${line}" stroke-width="1"/>
      <path d="M455 766L453 804M460 766L460 804M465 766L467 804" stroke="#8a1a10" stroke-width="1"/>
    </g>
  `;

  // ---------------- left arm (screen right) gripping the staff ----------------
  const armL = `
    <g data-part="armL">
      <path d="M484 330C530 344 556 400 566 470C574 540 586 640 600 760C570 790 500 790 470 770C478 700 486 600 486 540C486 480 482 420 474 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M484 330C530 344 556 400 566 470C574 540 586 640 600 760C570 790 500 790 470 770C478 700 486 600 486 540C486 480 482 420 474 380Z" fill="url(#${p}clouds)"/>
      <path d="M470 770C500 790 570 790 600 760L602 776C570 806 498 806 468 786Z" fill="url(#${p}collar)" stroke="${line}" stroke-width="1.6"/>
      ${brushes([[[[540, 440], [552, 580], [566, 760]], 8, { a: 0.1, b: 0.4 }], [[[504, 520], [506, 640], [500, 770]], 6, { a: 0.1, b: 0.4 }]], '#050a14', 0.45)}
      <!-- hand around the staff -->
      <path d="M548 540C544 520 556 506 572 508C590 510 596 528 592 548C588 566 572 572 560 568C552 564 550 556 548 540Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
      <path d="M552 526c10 2 22 2 36 0M552 538c10 2 22 2 38 0M554 550c10 2 20 2 34 0" fill="none" stroke="${line}" stroke-width="1.1" opacity="0.5"/>
      <path d="M548 532C536 534 534 548 544 554" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.6"/>
    </g>`;

  // ---------------- head ----------------
  const face = sym([[400, 118], [354, 126], [338, 156], [336, 196], [342, 230], [354, 254], [376, 272], [400, 278]]);
  // flowing beard strands
  const beardStrands = [];
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const x0 = 352 + t * 96;
    const y0 = 232 + Math.abs(t - 0.5) * -30 + 20;
    const xe = 400 + (t - 0.5) * 70 + Math.sin(i * 1.7) * 10;
    beardStrands.push([[[x0, y0], [x0 + (xe - x0) * 0.3, 360], [xe + Math.sin(i) * 8, 480], [xe - 4 + (t - 0.5) * 10, 560 + (i % 3) * 18]], 3 + (i % 3), { a: 0.6, b: 0.05, peak: 0.25 }]);
  }
  const beard = `
    <g data-sway="1.8,0.2,0.3" data-pivot="400,280" data-react="1">
      <path d="${smooth([[352, 236], [344, 300], [352, 400], [370, 500], [392, 580], [404, 600], [420, 560], [440, 470], [454, 380], [456, 300], [448, 236], [430, 262], [400, 272], [370, 262]], true)}" fill="url(#${p}beard)" stroke="#8a867e" stroke-width="1.6"/>
      ${brushes(beardStrands, '#9a968e', 0.55)}
      ${brushes(beardStrands.filter((_, i) => i % 2).map(([pts, w, o]) => [pts.map(([x, y]) => [x - 3, y + 4]), w * 0.7, o]), '#ffffff', 0.9)}
      <g data-sway="3,0.26,1.2" data-pivot="400,520">
        ${brushes([
          [[[392, 520], [388, 580], [396, 640], [390, 690]], 7, { a: 1, b: 0.04, peak: 0.2 }],
          [[[404, 520], [410, 586], [404, 650]], 6, { a: 1, b: 0.04, peak: 0.2 }],
        ], white)}
        ${brushes([[[[394, 530], [392, 600], [394, 670]], 1.5, { a: 0.5, b: 0.1 }]], '#a8a49c', 0.6)}
      </g>
    </g>`;
  const head = `
    <g data-part="head">
      <path d="M368 236L432 236L436 298C424 308 376 308 364 298Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="1.8"/>
      <!-- white hair at the back -->
      <path d="${smooth([[336, 140], [320, 180], [326, 236], [350, 270], [450, 270], [474, 236], [480, 180], [464, 140]], true)}" fill="url(#${p}beardS)" stroke="#8a867e" stroke-width="1.4"/>
      ${ear(340, 210, 1.1, -1, `url(#${p}skin)`, S.shade, line)}
      ${ear(460, 210, 1.1, 1, `url(#${p}skin)`, S.shade, line)}
      <path d="${face}" fill="url(#${p}skin)" stroke="${line}" stroke-width="2.3"/>
      <!-- age modelling -->
      <path d="M462 166C468 210 454 248 420 274C444 240 454 206 450 168Z" fill="${S.shade}" opacity="0.42"/>
      <ellipse cx="354" cy="230" rx="12" ry="22" fill="url(#${p}shadeG)" opacity="0.5"/>
      <ellipse cx="446" cy="230" rx="12" ry="22" fill="url(#${p}shadeG)" opacity="0.6"/>
      <g data-part="features">
        <!-- forehead lines -->
        ${brushes([
          [[[366, 152], [384, 148], [400, 150], [416, 148], [434, 152]], 2, { a: 0.1, b: 0.1, peak: 0.5 }],
          [[[372, 162], [388, 158], [400, 160], [412, 158], [428, 162]], 1.8, { a: 0.1, b: 0.1, peak: 0.5 }],
        ], S.dark, 0.45)}
        <ellipse cx="370" cy="198" rx="22" ry="11" fill="url(#${p}shadeG)" opacity="0.45"/>
        <ellipse cx="430" cy="198" rx="22" ry="11" fill="url(#${p}shadeG)" opacity="0.5"/>
        <!-- crow's feet + eye bags -->
        <path d="M340 196l-8 -3M341 202l-9 1M342 208l-7 4M460 196l8 -3M459 202l9 1M458 208l7 4" stroke="${S.dark}" stroke-width="1.3" opacity="0.5" stroke-linecap="round"/>
        ${brushes([[[[356, 214], [370, 220], [384, 216]], 1.6, { a: 0.1, b: 0.1, peak: 0.5 }], [[[416, 216], [430, 220], [444, 214]], 1.6, { a: 0.1, b: 0.1, peak: 0.5 }]], S.dark, 0.45)}
        <!-- nose -->
        <path d="M404 196C412 214 416 230 414 240C408 244 400 244 396 242C406 234 408 216 404 196Z" fill="${S.shade}" opacity="0.5"/>
        ${brush([[395, 200], [391, 222], [389, 236]], 2, S.shade, { op: 0.45, a: 0.1, b: 0.5 })}
        <path d="M388 240C394 246 406 246 414 240" fill="none" stroke="${S.dark}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
        ${brush([[386, 232], [383, 238], [389, 243]], 2.6, line, { op: 0.6 })}
        ${brush([[416, 232], [419, 238], [413, 243]], 2.6, line, { op: 0.6 })}
        <ellipse cx="400" cy="232" rx="5" ry="3" fill="#fff" opacity="0.25"/>
        <!-- smile lines -->
        ${brushes([[[[374, 238], [366, 252], [368, 264]], 2, { a: 0.1, b: 0.1 }], [[[426, 238], [434, 252], [432, 264]], 2, { a: 0.1, b: 0.1 }]], S.dark, 0.4)}
        <g data-face="eyes"></g>
        <g data-face="mouth"></g>
        ${beard}
        <!-- drooping moustache -->
        <g data-sway="1.5,0.33,0.2" data-pivot="400,248">
          ${brushes([
            [[[398, 246], [380, 250], [362, 262], [350, 290], [348, 320]], 12, { a: 0.6, b: 0.04, peak: 0.2 }],
            [[[402, 246], [420, 250], [438, 262], [450, 290], [452, 320]], 12, { a: 0.6, b: 0.04, peak: 0.2 }],
          ], white)}
          ${brushes([
            [[[396, 248], [380, 254], [366, 266], [356, 296]], 1.4, { a: 0.5, b: 0.1 }],
            [[[404, 248], [420, 254], [434, 266], [444, 296]], 1.4, { a: 0.5, b: 0.1 }],
          ], '#9a968e', 0.7)}
        </g>
        <g data-face="brows"></g>
        <path data-part="sweat" opacity="0" d="M470 150C466 160 464 166 468 170C472 172 476 168 474 162C474 158 472 154 470 150Z" fill="#cfe8ff" stroke="#6a8fb8" stroke-width="1.2"/>
      </g>
      <!-- white temple hair below the cap -->
      <g data-part="hairfront">
        ${brushes([
          [[[340, 146], [336, 170], [338, 196]], 9, { a: 1, b: 0.2 }],
          [[[460, 146], [464, 170], [462, 196]], 9, { a: 1, b: 0.2 }],
        ], white)}
        ${brushes([[[[340, 150], [337, 172], [339, 192]], 1.2, { a: 0.5, b: 0.1 }], [[[460, 150], [463, 172], [461, 192]], 1.2, { a: 0.5, b: 0.1 }]], '#9a968e', 0.7)}
        <!-- black gauze scholar's cap (wushamao) -->
        <path d="M326 150C326 112 352 94 400 92C448 94 474 112 474 150C440 140 360 140 326 150Z" fill="url(#${p}cap)" stroke="#000" stroke-width="2"/>
        <path d="M354 100C350 66 370 44 400 44C430 44 450 66 446 100C430 94 370 94 354 100Z" fill="url(#${p}cap)" stroke="#000" stroke-width="2"/>
        <path d="M326 150C326 112 352 94 400 92C448 94 474 112 474 150C440 140 360 140 326 150Z" fill="url(#${p}gauze)"/>
        <path d="M354 100C350 66 370 44 400 44C430 44 450 66 446 100C430 94 370 94 354 100Z" fill="url(#${p}gauze)"/>
        <path d="M370 58C384 50 416 50 430 58" fill="none" stroke="#6a6a7a" stroke-width="3" opacity="0.6" stroke-linecap="round"/>
        <path d="M340 120C370 108 430 108 460 120" fill="none" stroke="#6a6a7a" stroke-width="3" opacity="0.5" stroke-linecap="round"/>
        <!-- wings -->
        <g data-sway="1.2,0.4,0" data-pivot="330,104">
          <ellipse cx="300" cy="100" rx="40" ry="13" transform="rotate(-8 300 100)" fill="url(#${p}cap)" stroke="#000" stroke-width="2"/>
          <ellipse cx="300" cy="100" rx="40" ry="13" transform="rotate(-8 300 100)" fill="url(#${p}gauze)"/>
        </g>
        <g data-sway="1.2,0.4,0" data-pivot="470,104">
          <ellipse cx="500" cy="100" rx="40" ry="13" transform="rotate(8 500 100)" fill="url(#${p}cap)" stroke="#000" stroke-width="2"/>
          <ellipse cx="500" cy="100" rx="40" ry="13" transform="rotate(8 500 100)" fill="url(#${p}gauze)"/>
        </g>
        <rect x="392" y="118" width="16" height="12" rx="3" fill="url(#${p}jade)" stroke="#1e4a30" stroke-width="1.2"/>
      </g>
    </g>`;

  // ---------------- right arm (screen left) with the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M318 330C276 342 252 400 246 470C242 520 246 552 254 574C278 584 306 580 318 568C314 520 314 470 320 420Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M318 330C276 342 252 400 246 470C242 520 246 552 254 574C278 584 306 580 318 568C314 520 314 470 320 420Z" fill="url(#${p}clouds)"/>
      <g data-part="foreR">
        <!-- great hanging sleeve -->
        <path d="M244 536C214 620 204 720 222 800C262 836 340 836 364 806C372 720 366 620 356 540Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        <path d="M244 536C214 620 204 720 222 800C262 836 340 836 364 806C372 720 366 620 356 540Z" fill="url(#${p}clouds)"/>
        ${brushes([[[[252, 600], [240, 700], [250, 806]], 8, { a: 0.1, b: 0.4 }], [[[320, 600], [328, 700], [326, 816]], 7, { a: 0.1, b: 0.4 }]], '#050a14', 0.45)}
        <path d="M244 544C244 516 280 498 318 488C336 484 350 484 360 486L366 546C340 558 300 572 270 578C256 572 244 560 244 544Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        ${brushes([[[[268, 532], [312, 514], [352, 506]], 4, { a: 0.1, b: 0.2 }]], '#9ab4dc', 0.35)}
        <!-- black cuff -->
        <path d="M344 482C362 480 376 510 374 548L356 552C350 532 344 506 344 482Z" fill="url(#${p}collar)" stroke="${line}" stroke-width="1.8"/>
        <path d="M352 486C362 490 370 516 368 546" fill="none" stroke="${white}" stroke-width="2.5"/>
        <g data-part="handR">
          <g transform="translate(368 520) rotate(10) scale(0.92)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#ecc8b0', line })}</g>
        </g>
      </g>
    </g>`;

  const markup = `${defs}
  <g data-part="body">
    ${staff}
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
    view: { full: [40, 20, 720, 1380], portrait: [150, 20, 500, 520] },
    pivots: { root: [400, 1370], waist: [400, 640], neck: [400, 294], shoulder: [300, 340], elbow: [262, 556], wrist: [368, 520], shoulderL: [500, 340] },
    face: {
      eyes: { x: 400, dx: 31, y: 202, w: 31, h: 7.5, slant: -1, lid: 3.4, wing: 0.05, lashes: 0, iris: { r: 7.2, pupil: 0.44 }, crease: true, creaseW: 1.4, lidCol: '#2a160c', creaseCol: '#94604a', lowerW: 2 },
      brows: { x: 400, dx: 32, y: 178, w: 36, thick: 10, color: '#f8f6f0', stroke: '#8a867e', strokeW: 0.8, arch: 5, range: 7, a: 0.8, b: 0.05, peak: 0.3, tail: 30, drop: 6 },
      mouth: { cx: 400, cy: 258, w: 26, lineW: 2.2, lineCol: '#5a2418', innerCol: '#3a0c0c', tongueCol: '#b0505a', shadeCol: '#a46a52', drop: 0.5 },
    },
    tune: { place: { sh: -8, el: 24, wr: 150, s: 1.15, dx: 10, dy: 40 }, cheer: -15, blush: 0.15, parallax: 2.5, breath: 5 },
    expr: { neutral: { smile: 0.25, open: 0.85, squint: 0.25 }, smug: { smile: 0.6 } },
  };
}

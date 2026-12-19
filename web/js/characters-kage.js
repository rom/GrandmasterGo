// Kage the ronin – super-hard master. Stern masterless samurai with a
// whisk-topknot (chasen-mage), a scar across his left eye, indigo kimono with
// the family crest, striped hakama and a katana at his hip.
import {
  brush, brushes, lg, rg, goldGrad, pattern, stoneHand, handDefs, ear, smooth, sym, skinDefs, groundShadow, mitsudomoe, ink,
} from './characters-kit.js';

export default function kage(p) {
  const S = { light: '#f3d2b2', base: '#dfaa84', shade: '#b97c58', dark: '#8a5236', iris: ['#7a5232', '#3a2414', '#0e0805'] };
  const line = '#2a1810';
  const hair = '#101218';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#e9b9a0' })}
    ${goldGrad(`${p}gold`)}
    ${lg(`${p}kimono`, 0, 0, 1, 0.3, [[0, '#2c3766'], [0.45, '#232b52'], [1, '#141936']])}
    ${lg(`${p}kimonoV`, 0, 0, 0, 1, [[0, '#ffffff', 0.12], [0.3, '#ffffff', 0], [1, '#000', 0.35]])}
    ${lg(`${p}sleeve`, 0, 0, 1, 0, [[0, '#161b3a'], [0.5, '#283262'], [1, '#1b2147']])}
    ${lg(`${p}sleeveR`, 0, 0, 1, 0, [[0, '#1b2147'], [0.5, '#2a3466'], [1, '#121632']])}
    ${lg(`${p}hakama`, 0, 0, 1, 0, [[0, '#26262b'], [0.3, '#3d3c43'], [0.55, '#2f2e35'], [0.75, '#45444b'], [1, '#1e1e23']])}
    ${lg(`${p}hakamaV`, 0, 0, 0, 1, [[0, '#000', 0.3], [0.2, '#000', 0], [0.85, '#000', 0], [1, '#000', 0.35]])}
    ${lg(`${p}obi`, 0, 0, 0, 1, [[0, '#5e2a22'], [0.5, '#7b3a2c'], [1, '#3e1912']])}
    ${lg(`${p}juban`, 0, 0, 1, 1, [[0, '#f2eee6'], [1, '#b9b4ad']])}
    ${lg(`${p}hair`, 0, 0, 0, 1, [[0, '#2a3040'], [0.4, '#12141b'], [1, '#07080b']])}
    ${lg(`${p}hairHi`, 0, 0, 1, 0, [[0, '#6c7a96', 0], [0.5, '#8d9bb8', 0.55], [1, '#6c7a96', 0]])}
    ${lg(`${p}saya`, 0, 0, 1, 1, [[0, '#3a0d0d'], [0.4, '#7a1d18'], [0.5, '#b2463a'], [0.6, '#6a1612'], [1, '#2a0808']])}
    ${lg(`${p}steel`, 0, 0, 0, 1, [[0, '#f4f6f8'], [0.5, '#9aa3ad'], [1, '#4b525a']])}
    ${rg(`${p}stub`, 0.5, 0.4, 0.6, [[0, '#2a1a12', 0], [0.6, '#2a1a12', 0.1], [1, '#2a1a12', 0.28]])}
    ${pattern('asanoha', `${p}asa`, '#8ea0d8', { scale: 0.9, op: 0.12, sw: 1 })}
    ${pattern('stripe', `${p}stripes`, '#0f0f12', { w: 7, op: 0.35 })}
    ${pattern('hishi', `${p}hishi`, '#e8dcc0', { scale: 0.55, sw: 1.6 })}
    ${pattern('dots', `${p}stubble`, '#2b1d16', { r: 0.55, op: 0.28 })}
  </defs>`;

  // ---------------- legs / hakama ----------------
  const hakama = sym([[400, 640], [300, 640], [282, 760], [262, 900], [246, 1050], [232, 1200], [222, 1330], [300, 1348], [372, 1340], [394, 1020], [400, 1000]]);
  const legs = `
    ${groundShadow(p, 400, 1372, 250, 30)}
    <!-- zori + tabi -->
    <g>
      <path d="M300 1348C296 1372 318 1384 350 1384C380 1384 388 1370 382 1352Z" fill="#f1ede4" stroke="${line}" stroke-width="2"/>
      <path d="M418 1352C412 1370 420 1384 450 1384C482 1384 504 1372 500 1348Z" fill="#f1ede4" stroke="${line}" stroke-width="2"/>
      <path d="M288 1380L392 1380L394 1392L286 1392Z M408 1380L512 1380L514 1392L406 1392Z" fill="#6a4a2c" stroke="${line}" stroke-width="1.5"/>
      <path d="M340 1358L350 1380M460 1358L450 1380" stroke="#7a1d18" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="${hakama}" fill="url(#${p}hakama)" stroke="${line}" stroke-width="3"/>
    <path d="${hakama}" fill="url(#${p}stripes)"/>
    <path d="${hakama}" fill="url(#${p}hakamaV)"/>
    <!-- pleats -->
    ${brushes([
      [[[338, 660], [330, 860], [316, 1090], [300, 1330]], 7, { a: 0.4, b: 0.2 }],
      [[[368, 660], [366, 820], [362, 1000]], 6, { a: 0.4, b: 0.1 }],
      [[[432, 660], [434, 820], [438, 1000]], 6, { a: 0.4, b: 0.1 }],
      [[[462, 660], [470, 860], [484, 1090], [500, 1330]], 7, { a: 0.4, b: 0.2 }],
      [[[400, 1000], [398, 1160], [396, 1340]], 9, { a: 1, b: 0.6 }],
      [[[290, 900], [276, 1100], [262, 1320]], 5, { a: 0.2, b: 0.6 }],
      [[[510, 900], [524, 1100], [538, 1320]], 5, { a: 0.2, b: 0.6 }],
    ], '#0b0b0e', 0.55)}
    ${brushes([
      [[[352, 680], [348, 900], [336, 1120], [322, 1320]], 4, { a: 0.2, b: 0.1 }],
      [[[446, 680], [452, 900], [464, 1120], [478, 1320]], 4, { a: 0.2, b: 0.1 }],
    ], '#8a8994', 0.35)}
  `;

  // ---------------- katana (scabbard behind, hilt in front) ----------------
  const sayaBack = `
    <path d="M492 652L668 846L656 860L478 668Z" fill="url(#${p}saya)" stroke="${line}" stroke-width="2.5"/>
    <path d="M650 838L676 866L662 878L640 852Z" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.5"/>
    <path d="M500 660L660 838" stroke="#f0b0a0" stroke-width="1.5" opacity="0.35"/>
    <path d="M520 690l10 -4l6 8l-10 4z" fill="url(#${p}gold)" opacity="0.9"/>`;
  const hilt = `
    <g>
      <!-- sageo cord -->
      <path d="M470 664C452 700 470 740 452 790C446 806 462 812 470 800" fill="none" stroke="#5a2a7a" stroke-width="5" stroke-linecap="round"/>
      <!-- tsuba -->
      <ellipse cx="474" cy="650" rx="17" ry="30" transform="rotate(-38 474 650)" fill="url(#${p}gold)" stroke="${line}" stroke-width="2.5"/>
      <ellipse cx="474" cy="650" rx="9" ry="18" transform="rotate(-38 474 650)" fill="none" stroke="#5a3a0a" stroke-width="1.5"/>
      <!-- sleeve mouth + fist on the hilt -->
      <path d="M488 640C470 660 476 690 500 690C520 690 532 670 520 648Z" fill="#0d1026" stroke="${line}" stroke-width="2"/>
      <g transform="translate(502 640) rotate(-38)">
        <path d="M-6 -20C10 -26 30 -24 40 -14C46 -4 46 14 38 22C24 28 4 28 -8 20C-16 10 -16 -10 -6 -20Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="2"/>
        <path d="M6 -22C8 -8 8 10 6 24M18 -22C20 -8 20 10 18 25M30 -18C32 -6 32 10 30 22" fill="none" stroke="${line}" stroke-width="1.4" opacity="0.65"/>
        <path d="M-8 -14C-20 -8 -20 8 -10 12C-2 14 4 6 4 0" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
        <path d="M2 -18c3-2 6-2 8 0M14 -19c3-2 6-2 8 0M26 -16c3-2 6-2 8 1" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.4"/>
      </g>
      <!-- tsuka -->
      <g transform="rotate(-38 480 645)">
        <rect x="486" y="632" width="118" height="26" rx="6" fill="#141418" stroke="${line}" stroke-width="2.5"/>
        <rect x="486" y="632" width="118" height="26" rx="6" fill="url(#${p}hishi)"/>
        <rect x="484" y="630" width="12" height="30" rx="3" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.5"/>
        <rect x="600" y="630" width="14" height="30" rx="5" fill="url(#${p}gold)" stroke="${line}" stroke-width="1.5"/>
        <path d="M540 640l10 4l-10 4z" fill="url(#${p}gold)"/>
      </g>
    </g>`;

  // ---------------- torso / kimono ----------------
  const torsoShape = smooth([[372, 296], [300, 322], [252, 346], [262, 430], [276, 520], [282, 610], [300, 660], [400, 668], [500, 660], [518, 610], [524, 520], [538, 430], [548, 346], [500, 322], [428, 296]], true);
  const torso = `
    <path d="${torsoShape}" fill="url(#${p}kimono)" stroke="${line}" stroke-width="3"/>
    <path d="${torsoShape}" fill="url(#${p}asa)"/>
    <path d="${torsoShape}" fill="url(#${p}kimonoV)"/>
    <!-- chest opening: skin + juban + collars (left over right) -->
    <path d="M370 292L430 292L414 360L402 410L388 360Z" fill="url(#${p}neck)"/>
    ${brush([[386, 330], [396, 372], [402, 404]], 5, '#8a5236', { op: 0.5 })}
    <path d="M366 290L382 292L402 412L392 430Z" fill="url(#${p}juban)" stroke="${line}" stroke-width="1.5"/>
    <path d="M434 290L418 292L398 410L340 640L326 636Z" fill="url(#${p}juban)" stroke="${line}" stroke-width="1.5"/>
    <path d="M350 286L366 290L392 430L380 450Z" fill="#0d1026" stroke="${line}" stroke-width="2"/>
    <path d="M452 288L434 290L326 636L306 632Z" fill="#0d1026" stroke="${line}" stroke-width="2"/>
    ${brush([[446, 300], [400, 450], [330, 620]], 3, '#5a6aa8', { op: 0.5 })}
    <!-- chest crests -->
    ${mitsudomoe(318, 410, 19, '#232b52', '#e9e4d8')}
    ${mitsudomoe(484, 410, 19, '#232b52', '#e9e4d8')}
    <!-- folds -->
    ${brushes([
      [[[300, 470], [318, 540], [322, 600]], 6, { a: 0.1, b: 0.3 }],
      [[[492, 440], [482, 520], [480, 600]], 7, { a: 0.1, b: 0.3 }],
      [[[430, 470], [440, 540], [446, 600]], 5, { a: 0.1, b: 0.3 }],
      [[[262, 360], [300, 352], [330, 334]], 5, { a: 0.1, b: 0.1 }],
      [[[540, 360], [500, 352], [470, 334]], 5, { a: 0.1, b: 0.1 }],
    ], '#07091a', 0.5)}
    ${brushes([
      [[[290, 348], [330, 330], [356, 312]], 5, { a: 0.1, b: 0.1 }],
      [[[512, 352], [478, 332], [452, 312]], 5, { a: 0.1, b: 0.1 }],
    ], '#8796d0', 0.35)}
    <!-- obi + hakama ties -->
    <path d="M282 596C340 606 460 606 518 596L522 664C460 676 340 676 278 664Z" fill="url(#${p}obi)" stroke="${line}" stroke-width="2.5"/>
    <path d="M282 612C340 622 460 622 518 612M280 646C340 656 460 656 520 646" fill="none" stroke="#a65a44" stroke-width="1.5" opacity="0.7"/>
    <path d="M286 664C340 676 460 676 514 664L516 684C460 696 340 696 284 684Z" fill="#2c2c33" stroke="${line}" stroke-width="2"/>
    <path d="M378 664L422 664L430 700L400 712L370 700Z" fill="#33333b" stroke="${line}" stroke-width="2"/>
    <path d="M384 672L416 692M416 672L384 692" stroke="#5c5c66" stroke-width="5" stroke-linecap="round"/>
    <path d="M392 704C386 740 380 770 384 800M408 704C414 740 420 770 418 800" fill="none" stroke="#2c2c33" stroke-width="9" stroke-linecap="round"/>
  `;

  // ---------------- left arm (screen right): hand on the hilt ----------------
  const armL = `
    <g data-part="armL">
      <path d="M520 326C560 336 584 380 590 450C596 520 590 600 570 690C540 704 500 700 470 690C486 620 494 520 500 430Z" fill="url(#${p}sleeveR)" stroke="${line}" stroke-width="3"/>
      <path d="M520 326C560 336 584 380 590 450C596 520 590 600 570 690C540 704 500 700 470 690C486 620 494 520 500 430Z" fill="url(#${p}asa)"/>
      ${mitsudomoe(552, 380, 12, '#232b52', '#e9e4d8')}
      ${brushes([
        [[[560, 420], [570, 520], [560, 640]], 7, { a: 0.1, b: 0.2 }],
        [[[520, 470], [522, 560], [512, 660]], 6, { a: 0.1, b: 0.2 }],
      ], '#07091a', 0.5)}
    </g>`;

  // ---------------- head ----------------
  const faceShape = sym([[400, 92], [356, 100], [334, 130], [330, 168], [333, 200], [340, 228], [352, 250], [372, 266], [400, 274]]);
  const hairline = [[326, 186], [330, 150], [346, 124], [380, 110], [400, 112], [420, 110], [454, 124], [470, 150], [474, 186]];
  // combed-back strands from the hairline to the topknot
  const strands = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x0 = 330 + t * 140;
    const y0 = 150 - Math.sin(t * Math.PI) * 36 + (i % 2) * 4;
    strands.push([[[x0 + (400 - x0) * 0.05, y0 - 8], [x0 + (400 - x0) * 0.4, y0 - 30 - Math.sin(t * Math.PI) * 4], [400 + (x0 - 400) * 0.25, 86]], 2.6 + (i % 3), { a: 0.05, b: 0.2, peak: 0.5 }]);
  }
  const head = `
    <g data-part="head">
      <!-- neck -->
      <path d="M362 226L438 226L442 300C428 312 372 312 358 300Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="2"/>
      <path d="M360 236C380 272 420 272 440 236L440 270C420 290 380 290 360 270Z" fill="${S.dark}" opacity="0.38"/>
      <path d="M424 240L440 240L442 300L430 304Z" fill="${S.dark}" opacity="0.25"/>
      ${brush([[390, 286], [396, 298], [400, 308]], 2.5, S.dark, { op: 0.3 })}
      <!-- whisk topknot (chasen-mage) behind -->
      <g data-sway="1.4,0.21,0.4" data-pivot="400,80">
        ${brushes([
          [[[400, 78], [392, 52], [380, 30], [366, 16]], 12, { a: 1, b: 0.1 }],
          [[[400, 78], [400, 46], [404, 22], [410, 6]], 13, { a: 1, b: 0.1 }],
          [[[400, 78], [410, 50], [424, 30], [440, 18]], 12, { a: 1, b: 0.1 }],
          [[[400, 78], [386, 58], [366, 46], [350, 44]], 9, { a: 1, b: 0.1 }],
          [[[400, 78], [416, 58], [436, 48], [454, 48]], 9, { a: 1, b: 0.1 }],
        ], hair)}
        ${brushes([[[[401, 70], [402, 40], [406, 18]], 2.5, { a: 0.3, b: 0.1 }], [[[404, 70], [416, 46], [432, 28]], 2, { a: 0.3, b: 0.1 }], [[[397, 70], [388, 48], [376, 30]], 2, { a: 0.3, b: 0.1 }]], '#5d6a88', 0.7)}
        <path d="M388 76L412 76L414 92L386 92Z" fill="#f2efe7" stroke="${line}" stroke-width="1.5"/>
        <path d="M387 81H413M387 86H413" stroke="#a9a49a" stroke-width="1.2"/>
      </g>
      <!-- back hair mass -->
      <path d="${smooth([[400, 70], [350, 80], [318, 116], [312, 170], [320, 232], [334, 214], [466, 214], [480, 232], [488, 170], [482, 116], [450, 80]], true)}" fill="url(#${p}hair)"/>
      ${ear(336, 196, 1.05, -1, `url(#${p}skin)`, S.shade, line)}
      ${ear(464, 196, 1.05, 1, `url(#${p}skin)`, S.shade, line)}
      <!-- face -->
      <path d="${faceShape}" fill="url(#${p}skin)" stroke="#3a2016" stroke-width="2.4"/>
      <!-- soft modelling: shadow side, cheekbones, temples, under-hair shadow -->
      <path d="M472 150C478 200 462 246 420 270C446 236 458 196 456 150Z" fill="${S.shade}" opacity="0.45"/>
      <ellipse cx="452" cy="214" rx="18" ry="30" fill="url(#${p}shadeG)" opacity="0.7"/>
      <ellipse cx="348" cy="214" rx="12" ry="26" fill="url(#${p}shadeG)" opacity="0.45"/>
      <ellipse cx="372" cy="196" rx="20" ry="10" fill="url(#${p}lightG)" opacity="0.5"/>
      <path d="${smooth([...hairline, ...hairline.slice().reverse().map(([x, y]) => [x, y + 16])], true)}" fill="${S.dark}" opacity="0.32"/>
      <!-- stubble -->
      <path d="M344 228C356 258 380 274 400 274C420 274 444 258 456 228C446 242 430 248 420 246C414 254 386 254 380 246C370 248 354 242 344 228Z" fill="#3c4655" opacity="0.18"/>
      <ellipse cx="400" cy="238" rx="20" ry="4" fill="#3c4655" opacity="0.1"/>
      <path d="M344 228C356 258 380 274 400 274C420 274 444 258 456 228C446 242 430 248 420 246C414 254 386 254 380 246C370 248 354 242 344 228Z" fill="url(#${p}stubble)"/>
      <g data-part="features">
        <!-- eye sockets -->
        <ellipse cx="367" cy="181" rx="24" ry="12" fill="url(#${p}shadeG)" opacity="0.5"/>
        <ellipse cx="433" cy="181" rx="24" ry="12" fill="url(#${p}shadeG)" opacity="0.6"/>
        <!-- nose -->
        <path d="M404 178C410 196 414 212 414 226C410 230 404 231 400 230C406 222 406 200 404 178Z" fill="${S.shade}" opacity="0.45"/>
        ${brush([[394, 182], [391, 204], [389, 222]], 2.2, S.shade, { op: 0.4, a: 0.1, b: 0.5 })}
        <path d="M392 229C396 233 405 233 410 229" fill="none" stroke="${S.dark}" stroke-width="2" stroke-linecap="round" opacity="0.7"/>
        ${brush([[387, 220], [385, 226], [390, 230]], 2.6, line, { op: 0.6 })}
        ${brush([[413, 220], [416, 226], [411, 230]], 2.6, line, { op: 0.6 })}
        <ellipse cx="398" cy="221" rx="5" ry="3" fill="#fff" opacity="0.22"/>
        <path d="M397 236L396 244M405 236L406 244" stroke="${S.shade}" stroke-width="1.5" opacity="0.5"/>
        <path d="M396 160L394 170M404 160L406 170" stroke="${S.dark}" stroke-width="1.4" opacity="0.4" stroke-linecap="round"/>
        ${brush([[379, 228], [374, 240]], 2, S.dark, { op: 0.22 })}
        ${brush([[421, 228], [426, 240]], 2, S.dark, { op: 0.22 })}
        <ellipse cx="400" cy="262" rx="14" ry="5" fill="url(#${p}lightG)" opacity="0.35"/>
        <g data-face="eyes"></g>
        <!-- scar over the left eye (screen right): brow to cheek, skipping the eye -->
        <path d="M446 138L437 168" stroke="#f3d0bf" stroke-width="5.5" stroke-linecap="round" opacity="0.9"/>
        <path d="M446 138L437 168" stroke="#a65642" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>
        <path d="M433 194L421 230" stroke="#f3d0bf" stroke-width="5.5" stroke-linecap="round" opacity="0.9"/>
        <path d="M433 194L421 230" stroke="#a65642" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>
        <g data-face="brows"></g>
        <g data-face="mouth"></g>
        <path data-part="sweat" opacity="0" d="M470 140C466 150 464 156 468 160C472 162 476 158 474 152C474 148 472 144 470 140Z" fill="#cfe8ff" stroke="#6a8fb8" stroke-width="1.2"/>
      </g>
      <!-- front hair: swept back into the topknot, loose ronin locks -->
      <g data-part="hairfront">
        <path d="${smooth([[322, 190], [316, 140], [334, 102], [370, 82], [400, 78], [430, 82], [466, 102], [484, 140], [478, 190], ...hairline.slice(1, -1).reverse()], true)}" fill="url(#${p}hair)" stroke="#05060a" stroke-width="2"/>
        ${brushes(strands, '#2c3448', 0.9)}
        ${brushes(strands.filter((_, i) => i % 3 === 1).map(([pts, w, o]) => [pts.map(([x, y]) => [x + 3, y - 4]), w * 0.6, o]), '#7d8cab', 0.55)}
        <!-- loose locks falling over the forehead -->
        <g data-sway="2.2,0.33,1.1" data-pivot="396,112">
          ${brushes([
            [[[398, 110], [386, 128], [376, 150], [378, 174]], 9, { a: 1, b: 0.04, peak: 0.25 }],
            [[[404, 110], [396, 134], [392, 156]], 6, { a: 1, b: 0.04, peak: 0.2 }],
            [[[410, 112], [418, 132], [428, 148], [440, 156]], 8, { a: 1, b: 0.04, peak: 0.2 }],
          ], hair)}
          ${brushes([[[[397, 114], [388, 130], [381, 150]], 2, { a: 0.5, b: 0.05 }], [[[411, 116], [420, 132], [430, 146]], 2, { a: 0.5, b: 0.05 }]], '#6f7d9a', 0.7)}
        </g>
        <!-- sideburns -->
        ${brushes([
          [[[328, 150], [325, 182], [334, 216]], 11, { a: 1, b: 0.1, peak: 0.3 }],
          [[[472, 150], [475, 182], [466, 216]], 11, { a: 1, b: 0.1, peak: 0.3 }],
        ], hair)}
        <g data-sway="3,0.27,0.2" data-pivot="330,150">
          ${brush([[330, 146], [318, 190], [322, 240], [330, 272]], 7, hair, { a: 1, b: 0.04, peak: 0.2 })}
          ${brush([[328, 160], [320, 196], [324, 236]], 1.6, '#6f7d9a', { op: 0.6, a: 0.5, b: 0.05 })}
        </g>
      </g>
    </g>`;

  // ---------------- right arm (screen left) holding the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M262 330C232 346 214 400 212 470C210 530 214 570 222 610C246 620 270 616 290 600C292 540 298 460 304 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="3"/>
      <path d="M262 330C232 346 214 400 212 470C210 530 214 570 222 610C246 620 270 616 290 600C292 540 298 460 304 380Z" fill="url(#${p}asa)"/>
      ${mitsudomoe(250, 382, 12, '#232b52', '#e9e4d8')}
      ${brushes([[[[232, 420], [226, 500], [232, 590]], 6, { a: 0.1, b: 0.2 }], [[[276, 420], [276, 520], [272, 600]], 5, { a: 0.1, b: 0.2 }]], '#07091a', 0.5)}
      <g data-part="foreR">
        <!-- hanging sleeve bag (tamoto) -->
        <path d="M216 584C204 660 206 720 222 770C250 790 320 792 340 770C350 720 346 660 342 590Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="3"/>
        <path d="M216 584C204 660 206 720 222 770C250 790 320 792 340 770C350 720 346 660 342 590Z" fill="url(#${p}asa)"/>
        ${brushes([[[[240, 620], [236, 700], [246, 770]], 7, { a: 0.1, b: 0.3 }], [[[300, 630], [306, 700], [304, 778]], 6, { a: 0.1, b: 0.3 }], [[[270, 650], [268, 720], [274, 780]], 4, { a: 0.1, b: 0.3 }]], '#07091a', 0.45)}
        <!-- forearm sleeve -->
        <path d="M214 566C250 540 300 520 348 516L360 594C310 604 260 616 222 628C204 614 202 584 214 566Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="3"/>
        ${brushes([[[[240, 560], [290, 548], [336, 540]], 5, { a: 0.1, b: 0.2 }]], '#8796d0', 0.3)}
        <!-- sleeve mouth with juban edge -->
        <path d="M344 512C364 512 372 560 366 596C356 600 348 600 342 596C336 568 336 536 344 512Z" fill="#0b0d1f" stroke="${line}" stroke-width="2"/>
        <path d="M346 520C356 524 360 560 356 592" fill="none" stroke="#e9e4d8" stroke-width="3"/>
        <g data-part="handR">
          <g transform="translate(352 560) rotate(18) scale(1.02)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#eabda8', line })}</g>
        </g>
      </g>
    </g>`;

  const markup = `${defs}
  <g data-part="body">
    ${legs}
    ${sayaBack}
    <g data-part="torso">
      ${armL.replace('<g data-part="armL">', '<g data-part="armL">')}
      ${torso}
      ${head}
      ${armR}
    </g>
    ${hilt}
  </g>`;

  return {
    markup,
    view: { full: [40, -10, 720, 1410], portrait: [150, 10, 500, 520] },
    pivots: { root: [400, 1370], waist: [400, 640], neck: [400, 292], shoulder: [268, 340], elbow: [232, 590], wrist: [352, 560], shoulderL: [530, 340] },
    face: {
      eyes: { x: 400, dx: 33, y: 184, w: 36, h: 9.5, slant: 3, lid: 3.8, wing: 0.1, lashes: 0, iris: { r: 7.6, pupil: 0.42 }, crease: true, creaseW: 1.3, lidCol: '#1a0f0a', creaseCol: '#7a4a32' },
      brows: { x: 400, dx: 35, y: 162, w: 44, thick: 9, color: '#0f0b08', arch: 2.5, range: 7, a: 1, b: 0.15, peak: 0.25, drop: 2 },
      mouth: { cx: 400, cy: 249, w: 34, lineW: 2.8, lineCol: '#4a2418', shadeCol: '#8a4a32', drop: 0.45 },
    },
    tune: { place: { sh: -8, el: 26, wr: 150, s: 1.2, dx: 10, dy: 40 }, cheer: 0, blush: 0, parallax: 3 },
    expr: { neutral: { smile: -0.12, lift: -0.25, tilt: -0.6, open: 0.92 }, happy: { smile: 0.55, mopen: 0.15, squint: 0.35 } },
  };
}

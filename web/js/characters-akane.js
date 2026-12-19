// Lady Akane of the castle – normal master. A Japanese noblewoman in a
// crimson uchikake embroidered with gold cranes and clouds over pine-green and
// gold kosode layers, a brocade obi, an elaborate shimada hairstyle with
// lacquer comb, gold kogai pins and dangling bira-bira kanzashi, and an open
// folding fan.
import {
  brush, brushes, lg, rg, goldGrad, pattern, stoneHand, handDefs, ear, smooth, sym, skinDefs, groundShadow,
} from './characters-kit.js';

export default function akane(p) {
  const S = { light: '#fff6ee', base: '#f8e2d2', shade: '#e3b8a2', dark: '#b88068', iris: ['#6a3c24', '#2e160a', '#0c0604'], blush: '#ff6a7a' };
  const line = '#3e1a14';
  const hair = '#0b090c';
  const defs = `<defs>
    ${skinDefs(p, S)}
    ${handDefs(p, { skin: S.base, light: S.light, shade: S.shade, dark: S.dark, nail: '#f4b4b0' })}
    ${goldGrad(`${p}gold`)}
    ${goldGrad(`${p}goldH`, [0, 0, 1, 0])}
    ${lg(`${p}uchi`, 0, 0, 1, 0, [[0, '#5a0612'], [0.18, '#9c1424'], [0.35, '#c42234'], [0.5, '#a3182a'], [0.7, '#c02234'], [1, '#4a0410']])}
    ${lg(`${p}uchiV`, 0, 0, 0, 1, [[0, '#fff', 0.12], [0.3, '#fff', 0], [0.85, '#000', 0.15], [1, '#000', 0.35]])}
    ${lg(`${p}sleeve`, 0, 0, 1, 0, [[0, '#6a0814'], [0.5, '#b81e30'], [1, '#7a0c1a']])}
    ${lg(`${p}kosode`, 0, 0, 1, 0, [[0, '#123824'], [0.5, '#2a6a46'], [1, '#123824']])}
    ${lg(`${p}obi`, 0, 0, 0, 1, [[0, '#8a6018'], [0.3, '#e9c66a'], [0.5, '#fff0b0'], [0.7, '#d6a640'], [1, '#7a5212']])}
    ${lg(`${p}hair`, 0, 0, 0, 1, [[0, '#2c2836'], [0.45, '#100d13'], [1, '#050406']])}
    ${lg(`${p}hairHi`, 0, 0, 1, 0, [[0, '#9a8cc0', 0], [0.5, '#b8acd8', 0.75], [1, '#9a8cc0', 0]])}
    ${lg(`${p}lacq`, 0, 0, 0, 1, [[0, '#e0303e'], [0.5, '#a0101e'], [1, '#5a0610']])}
    ${lg(`${p}fan`, 0, 0, 1, 1, [[0, '#fff2c0'], [0.5, '#e8c060'], [1, '#c89a30']])}
    ${lg(`${p}shadeV`, 0, 0, 0, 1, [[0, '#fff', 0.18], [0.4, '#fff', 0], [1, '#000', 0.25]])}
    ${pattern('crane', `${p}cranes`, '#f2d27a', { scale: 1.1, op: 0.75, sw: 1.6 })}
    ${pattern('cloud', `${p}clouds`, '#e9c66a', { scale: 1.2, op: 0.45, sw: 1.6 })}
    ${pattern('pine', `${p}pines`, '#d9b860', { scale: 0.8, op: 0.55, sw: 1.4 })}
    ${pattern('kikko', `${p}kikko`, '#8a5a10', { scale: 0.45, op: 0.7, sw: 1.4 })}
    ${pattern('seigaiha', `${p}waves`, '#e9c66a', { scale: 0.7, op: 0.6, sw: 1.2, bg: '#a3182a' })}
  </defs>`;

  // ---------------- robes ----------------
  const uchi = smooth([[330, 318], [284, 360], [262, 520], [226, 760], [182, 1000], [148, 1240], [130, 1360], [270, 1384], [400, 1388], [530, 1384], [670, 1360], [652, 1240], [618, 1000], [574, 760], [538, 520], [516, 360], [470, 318]], true);
  const robes = `
    ${groundShadow(p, 400, 1376, 300, 30)}
    <path d="${uchi}" fill="url(#${p}uchi)" stroke="${line}" stroke-width="3"/>
    <path d="${uchi}" fill="url(#${p}cranes)"/>
    <path d="${uchi}" fill="url(#${p}clouds)" opacity="0.6"/>
    <path d="${uchi}" fill="url(#${p}uchiV)"/>
    <!-- padded, wave-patterned hem trailing on the floor -->
    <path d="${smooth([[136, 1316], [270, 1342], [400, 1348], [530, 1342], [664, 1316], [674, 1362], [530, 1390], [400, 1394], [270, 1390], [126, 1362]], true)}" fill="url(#${p}waves)" stroke="${line}" stroke-width="2.5"/>
    <!-- front opening: pine-green kosode with gold pines -->
    <path d="${smooth([[372, 640], [354, 820], [330, 1040], [312, 1250], [308, 1350], [400, 1362], [492, 1350], [488, 1250], [470, 1040], [446, 820], [428, 640]], true)}" fill="url(#${p}kosode)" stroke="${line}" stroke-width="2"/>
    <path d="${smooth([[372, 640], [354, 820], [330, 1040], [312, 1250], [308, 1350], [400, 1362], [492, 1350], [488, 1250], [470, 1040], [446, 820], [428, 640]], true)}" fill="url(#${p}pines)"/>
    <!-- layered edges of the opening (gold, white) -->
    ${brushes([
      [[[372, 640], [354, 820], [330, 1040], [312, 1250], [308, 1350]], 9, { a: 1, b: 1 }],
      [[[428, 640], [446, 820], [470, 1040], [488, 1250], [492, 1350]], 9, { a: 1, b: 1 }],
    ], `url(#${p}gold)`)}
    ${brushes([
      [[[362, 640], [343, 820], [318, 1040], [300, 1250], [296, 1350]], 5, { a: 1, b: 1 }],
      [[[438, 640], [457, 820], [482, 1040], [500, 1250], [504, 1350]], 5, { a: 1, b: 1 }],
    ], '#f6efe2')}
    <!-- folds of the uchikake -->
    ${brushes([
      [[[290, 700], [262, 900], [226, 1120], [196, 1340]], 9, { a: 0.1, b: 0.6 }],
      [[[510, 700], [538, 900], [574, 1120], [604, 1340]], 9, { a: 0.1, b: 0.6 }],
      [[[330, 800], [300, 1000], [262, 1340]], 6, { a: 0.1, b: 0.5 }],
      [[[470, 800], [500, 1000], [538, 1340]], 6, { a: 0.1, b: 0.5 }],
    ], '#2a0208', 0.45)}
    ${brushes([
      [[[312, 760], [286, 980], [252, 1300]], 5, { a: 0.1, b: 0.3 }],
      [[[490, 760], [516, 980], [550, 1300]], 5, { a: 0.1, b: 0.3 }],
    ], '#ff8a8a', 0.25)}
  `;
  const torso = `
    <!-- kosode bodice and obi -->
    <path d="M318 340C350 326 450 326 482 340L500 470L498 650C460 664 340 664 302 650L300 470Z" fill="url(#${p}kosode)" stroke="${line}" stroke-width="2.4"/>
    <path d="M318 340C350 326 450 326 482 340L500 470L498 650C460 664 340 664 302 650L300 470Z" fill="url(#${p}pines)"/>
    <!-- neck and stacked collars: white, crimson, gold, green (left over right) -->
    <path d="M374 292L426 292L414 344L400 384L386 344Z" fill="url(#${p}neck)"/>
    ${[['#2a6a46', 26], [`url(#${p}gold)`, 18], ['#c42234', 11], ['#fbf6ee', 5]].map(([c, o]) => `
      <path d="M${366 - o} ${292 - o * 0.1}L${378 - o * 0.2} ${292}L${403} ${392 + o * 0.6}L${396 - o * 0.3} ${404 + o * 0.6}Z" fill="${c}" stroke="${line}" stroke-width="1.2"/>
      <path d="M${434 + o} ${292 - o * 0.1}L${422 + o * 0.2} ${292}L${397} ${392 + o * 0.6}L${350 - o} ${480 + o}L${336 - o} ${474 + o}Z" fill="${c}" stroke="${line}" stroke-width="1.2"/>`).join('')}
    <!-- obi: gold brocade with kikko, red obijime cord -->
    <path d="M300 480C360 494 440 494 500 480L504 600C440 614 360 614 296 600Z" fill="url(#${p}obi)" stroke="${line}" stroke-width="2.4"/>
    <path d="M300 480C360 494 440 494 500 480L504 600C440 614 360 614 296 600Z" fill="url(#${p}kikko)"/>
    <path d="M298 520C360 534 440 534 502 520M298 566C360 580 440 580 502 566" fill="none" stroke="#7a5212" stroke-width="1.5" opacity="0.6"/>
    <path d="M298 542C360 556 440 556 502 542" fill="none" stroke="#c42234" stroke-width="6"/>
    <path d="M298 542C360 556 440 556 502 542" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 6" opacity="0.6"/>
    <ellipse cx="400" cy="552" rx="16" ry="10" fill="url(#${p}lacq)" stroke="${line}" stroke-width="1.5"/>
    <!-- uchikake front edges falling from the shoulders -->
    <path d="M330 318C318 360 306 420 300 500C296 560 300 620 304 700L276 700C270 600 270 480 284 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.2"/>
    <path d="M470 318C482 360 494 420 500 500C504 560 500 620 496 700L524 700C530 600 530 480 516 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.2"/>
    <path d="M300 340C296 420 292 560 298 700M500 340C504 420 508 560 502 700" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
    <!-- hakoseko (purse) tucked in the collar -->
    <rect x="410" y="404" width="34" height="22" rx="2" transform="rotate(-24 427 415)" fill="url(#${p}lacq)" stroke="${line}" stroke-width="1.2"/>
    <path d="M414 420l26-12" stroke="url(#${p}gold)" stroke-width="2"/>
  `;

  // ---------------- fan in the left hand (screen right) ----------------
  const fanC = [486, 600];
  let ribs = '';
  let sun = '';
  const a0 = -120;
  const a1 = -42;
  const R = 128;
  const rr = 30;
  const pt = (a, r) => [fanC[0] + Math.cos(a * Math.PI / 180) * r, fanC[1] + Math.sin(a * Math.PI / 180) * r];
  for (let i = 0; i <= 12; i++) {
    const a = a0 + (a1 - a0) * (i / 12);
    const [x1, y1] = pt(a, rr);
    const [x2, y2] = pt(a, R);
    ribs += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  const [sx, sy] = pt(-82, 86);
  sun = `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="18" fill="#c8202e"/>`;
  const leaf = `M${pt(a0, R).join(' ')}A${R} ${R} 0 0 1 ${pt(a1, R).join(' ')}L${pt(a1, rr).join(' ')}A${rr} ${rr} 0 0 0 ${pt(a0, rr).join(' ')}Z`;
  const fan = `
    <g data-sway="1.6,0.18,0.5" data-pivot="${fanC.join(',')}">
      <path d="${leaf}" fill="url(#${p}fan)" stroke="${line}" stroke-width="2"/>
      <path d="${leaf}" fill="url(#${p}waves)" opacity="0.18"/>
      ${sun}
      <path d="M${pt(-110, 60).map((v) => v.toFixed(1)).join(' ')}C${pt(-98, 100).map((v) => v.toFixed(1)).join(' ')} ${pt(-70, 70).map((v) => v.toFixed(1)).join(' ')} ${pt(-56, 112).map((v) => v.toFixed(1)).join(' ')}" fill="none" stroke="#1f4a30" stroke-width="5" stroke-linecap="round"/>
      ${brushes([[[pt(-100, 70), pt(-92, 84), pt(-84, 82)], 10, { a: 0.3, b: 0.2 }], [[pt(-68, 84), pt(-62, 100), pt(-54, 98)], 10, { a: 0.3, b: 0.2 }]], '#2a6a46', 0.9)}
      <path d="${ribs}" stroke="#9a7020" stroke-width="1" opacity="0.7"/>
      <path d="M${pt(a0, R).join(' ')}A${R} ${R} 0 0 1 ${pt(a1, R).join(' ')}" fill="none" stroke="#8a5a10" stroke-width="3"/>
      <path d="M${fanC[0]} ${fanC[1]}L${pt(a0, rr + 4).join(' ')}M${fanC[0]} ${fanC[1]}L${pt(a1, rr + 4).join(' ')}" stroke="#3a1a10" stroke-width="5" stroke-linecap="round"/>
      <circle cx="${fanC[0]}" cy="${fanC[1]}" r="4" fill="url(#${p}gold)"/>
      <!-- tassel -->
      <path d="M${fanC[0]} ${fanC[1] + 4}C${fanC[0] + 6} ${fanC[1] + 30} ${fanC[0] - 4} ${fanC[1] + 50} ${fanC[0] + 2} ${fanC[1] + 76}" fill="none" stroke="#c42234" stroke-width="3"/>
      <path d="M${fanC[0] - 4} ${fanC[1] + 76}L${fanC[0] + 8} ${fanC[1] + 76}L${fanC[0] + 10} ${fanC[1] + 104}L${fanC[0] - 6} ${fanC[1] + 104}Z" fill="#c42234" stroke="${line}" stroke-width="1"/>
    </g>`;
  const armL = `
    <g data-part="armL">
      <!-- long hanging sleeve -->
      <path d="M476 330C520 340 548 400 556 470C562 540 566 640 572 780C540 800 480 800 452 780C456 700 470 640 470 600C470 540 470 440 466 380Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M476 330C520 340 548 400 556 470C562 540 566 640 572 780C540 800 480 800 452 780C456 700 470 640 470 600C470 540 470 440 466 380Z" fill="url(#${p}cranes)"/>
      <path d="M452 780C480 800 540 800 572 780" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
      ${brushes([[[[530, 420], [540, 560], [548, 760]], 7, { a: 0.1, b: 0.4 }], [[[490, 520], [492, 640], [482, 770]], 5, { a: 0.1, b: 0.4 }]], '#2a0208', 0.45)}
      ${fan}
      <!-- sleeve mouth with layered edges + hand holding the fan -->
      <path d="M456 596C470 584 500 584 512 598C512 616 492 628 470 624C458 620 452 608 456 596Z" fill="#2a6a46" stroke="${line}" stroke-width="1.6"/>
      <path d="M460 600C472 592 496 592 506 602" fill="none" stroke="url(#${p}gold)" stroke-width="3"/>
      <path d="M470 596C466 610 474 626 490 628C506 628 512 614 506 600C500 590 478 588 470 596Z" fill="url(#${p}hand)" stroke="${line}" stroke-width="1.8"/>
      <path d="M476 604c8 2 16 2 26 0M476 614c8 2 16 2 24 0" fill="none" stroke="${line}" stroke-width="1" opacity="0.45"/>
    </g>`;

  // ---------------- head with shimada hairstyle ----------------
  const face = sym([[400, 118], [358, 126], [340, 156], [338, 196], [344, 232], [358, 258], [378, 274], [400, 280]]);
  const chains = [0, 1, 2, 3, 4].map((i) => {
    const x = 486 + i * 7;
    const len = 46 + i * 9;
    return `<path d="M${x} 112L${x + 1} ${112 + len}" stroke="url(#${p}gold)" stroke-width="1.4"/><path d="M${x + 1} ${112 + len}l-4 7l4 7l4-7z" fill="url(#${p}gold)" stroke="#7a5212" stroke-width="0.6"/>`;
  }).join('');
  const flower = (x, y, k, c1, c2) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 0C-6 -6 -6 -14 0 -18C6 -14 6 -6 0 0Z" fill="${c1}" stroke="${c2}" stroke-width="0.8"/>`).join('')}<circle r="3.5" fill="url(#${p}gold)"/></g>`;
  const head = `
    <g data-part="head">
      <!-- tabo (nape bun) and back hair -->
      <path d="${smooth([[400, 110], [336, 120], [314, 170], [318, 236], [344, 290], [400, 306], [456, 290], [482, 236], [486, 170], [464, 120]], true)}" fill="url(#${p}hair)"/>
      <path d="M368 236L432 236L436 300C424 310 376 310 364 300Z" fill="url(#${p}neck)" stroke="${line}" stroke-width="1.8"/>
      <path d="M366 246C382 272 418 272 434 246L434 268C418 286 382 286 366 268Z" fill="${S.dark}" opacity="0.3"/>
      ${ear(342, 212, 0.9, -1, `url(#${p}skin)`, S.shade, line)}
      ${ear(458, 212, 0.9, 1, `url(#${p}skin)`, S.shade, line)}
      <path d="${face}" fill="url(#${p}skin)" stroke="${line}" stroke-width="2.1"/>
      <path d="M462 168C466 210 452 248 420 274C442 242 452 208 448 170Z" fill="${S.shade}" opacity="0.32"/>
      <ellipse cx="400" cy="270" rx="16" ry="5" fill="url(#${p}lightG)" opacity="0.35"/>
      <g data-part="features">
        <g data-part="blush" opacity="0.3">
          <ellipse cx="360" cy="236" rx="20" ry="11" fill="url(#${p}blushG)"/>
          <ellipse cx="440" cy="236" rx="20" ry="11" fill="url(#${p}blushG)"/>
        </g>
        <!-- red eye makeup (beni) at the outer corners -->
        <ellipse cx="354" cy="198" rx="16" ry="8" transform="rotate(12 354 198)" fill="#e8506a" opacity="0.22"/>
        <ellipse cx="446" cy="198" rx="16" ry="8" transform="rotate(-12 446 198)" fill="#e8506a" opacity="0.22"/>
        <path d="M403 200C407 214 409 226 407 234C404 236 400 236 398 235C403 228 404 214 403 200Z" fill="${S.shade}" opacity="0.42"/>
        <path d="M394 236C398 239 404 239 408 236" fill="none" stroke="${S.dark}" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
        <ellipse cx="400" cy="228" rx="3.5" ry="2.2" fill="#fff" opacity="0.45"/>
        <g data-face="eyes"></g>
        <g data-face="brows"></g>
        <g data-face="mouth"></g>
        <g data-part="tear" opacity="0">
          <path d="M366 218C362 226 360 234 364 237C368 239 372 235 370 229C370 225 368 221 366 218Z" fill="#cfeaff" stroke="#6aa0d0" stroke-width="1.1"/>
        </g>
      </g>
      <g data-part="hairfront">
        <!-- side wings (bin) -->
        <path d="${smooth([[352, 130], [318, 150], [302, 196], [314, 244], [344, 262], [344, 230], [338, 196], [344, 158]], true)}" fill="url(#${p}hair)" stroke="#000" stroke-width="1.6"/>
        <path d="${smooth([[448, 130], [482, 150], [498, 196], [486, 244], [456, 262], [456, 230], [462, 196], [456, 158]], true)}" fill="url(#${p}hair)" stroke="#000" stroke-width="1.6"/>
        <!-- maegami (front pompadour) -->
        <path d="${smooth([[336, 160], [338, 118], [372, 92], [400, 88], [428, 92], [462, 118], [464, 160], [446, 140], [420, 128], [400, 128], [380, 128], [354, 140]], true)}" fill="url(#${p}hair)" stroke="#000" stroke-width="1.6"/>
        ${brushes([
          [[[344, 150], [352, 118], [388, 98]], 2.2, { a: 0.3, b: 0.1 }],
          [[[456, 150], [448, 118], [412, 98]], 2.2, { a: 0.3, b: 0.1 }],
          [[[312, 200], [318, 168], [340, 146]], 2, { a: 0.3, b: 0.1 }],
          [[[488, 200], [482, 168], [460, 146]], 2, { a: 0.3, b: 0.1 }],
          [[[312, 210], [320, 240], [340, 256]], 2, { a: 0.3, b: 0.1 }],
          [[[488, 210], [480, 240], [460, 256]], 2, { a: 0.3, b: 0.1 }],
        ], '#4a4258', 0.9)}
        <path d="M356 108C384 92 416 92 444 108" fill="none" stroke="url(#${p}hairHi)" stroke-width="8" stroke-linecap="round"/>
        <path d="M306 190C308 168 320 154 336 146M494 190C492 168 480 154 464 146" fill="none" stroke="url(#${p}hairHi)" stroke-width="6" stroke-linecap="round"/>
        <!-- mage (top bun) with red tegara cloth -->
        <path d="${smooth([[340, 88], [332, 52], [352, 22], [400, 12], [448, 22], [468, 52], [460, 88], [430, 80], [400, 78], [370, 80]], true)}" fill="url(#${p}hair)" stroke="#000" stroke-width="1.6"/>
        <path d="M362 40C380 26 420 26 438 40" fill="none" stroke="url(#${p}hairHi)" stroke-width="7" stroke-linecap="round"/>
        <path d="M376 44C388 40 412 40 424 44L428 70C412 66 388 66 372 70Z" fill="url(#${p}lacq)" stroke="${line}" stroke-width="1.4"/>
        <path d="M378 52h44M378 60h44" stroke="#ff9aa6" stroke-width="1" opacity="0.6"/>
        <!-- kogai pin through the bun -->
        <rect x="292" y="58" width="216" height="8" rx="4" fill="url(#${p}goldH)" stroke="#6a4a10" stroke-width="1"/>
        <circle cx="292" cy="62" r="7" fill="url(#${p}gold)" stroke="#6a4a10" stroke-width="1"/>
        <circle cx="508" cy="62" r="7" fill="url(#${p}gold)" stroke="#6a4a10" stroke-width="1"/>
        <!-- lacquer comb (kushi) -->
        <path d="M344 96C350 74 450 74 456 96L452 104C440 92 360 92 348 104Z" fill="url(#${p}lacq)" stroke="${line}" stroke-width="1.6"/>
        <path d="M356 92C370 84 430 84 444 92" fill="none" stroke="url(#${p}gold)" stroke-width="2.5"/>
        ${flower(400, 86, 0.32, '#fff2c0', '#a07010')}
        <!-- tsumami flower kanzashi -->
        ${flower(330, 116, 0.75, '#ffffff', '#b03040')}
        ${flower(316, 136, 0.55, '#f04a5a', '#801020')}
        ${flower(342, 140, 0.45, '#f6c0c8', '#a03040')}
        <!-- bira-bira kanzashi with dangling chains -->
        <path d="M470 120L498 100" stroke="url(#${p}gold)" stroke-width="3"/>
        <path d="M480 104C486 92 514 92 520 104L516 114L484 114Z" fill="url(#${p}gold)" stroke="#6a4a10" stroke-width="1"/>
        <g data-sway="5,0.42,0.3" data-pivot="500,112" data-react="1">${chains}</g>
      </g>
    </g>`;

  // ---------------- right arm (screen left) with the stone ----------------
  const armR = `
    <g data-part="armR">
      <path d="M324 330C282 340 256 400 250 470C246 520 250 552 258 574C282 584 310 580 322 568C318 520 318 470 324 420Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
      <path d="M324 330C282 340 256 400 250 470C246 520 250 552 258 574C282 584 310 580 322 568C318 520 318 470 324 420Z" fill="url(#${p}cranes)"/>
      <g data-part="foreR">
        <!-- long furi sleeve hanging from the forearm -->
        <path d="M244 540C230 640 228 720 236 800C270 822 334 822 356 800C360 720 358 620 352 540Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        <path d="M244 540C230 640 228 720 236 800C270 822 334 822 356 800C360 720 358 620 352 540Z" fill="url(#${p}cranes)"/>
        <path d="M236 800C270 822 334 822 356 800" fill="none" stroke="url(#${p}gold)" stroke-width="4"/>
        ${brushes([[[[262, 600], [256, 700], [262, 800]], 7, { a: 0.1, b: 0.4 }], [[[320, 600], [326, 700], [324, 806]], 6, { a: 0.1, b: 0.4 }]], '#2a0208', 0.45)}
        <path d="M248 548C248 520 282 504 318 494C336 490 350 490 360 492L366 548C340 560 300 574 272 580C258 574 248 562 248 548Z" fill="url(#${p}sleeve)" stroke="${line}" stroke-width="2.6"/>
        ${brushes([[[[270, 538], [312, 520], [350, 512]], 4, { a: 0.1, b: 0.2 }]], '#ff9a9a', 0.35)}
        <!-- layered sleeve mouth: green, gold, white -->
        <path d="M344 488C360 486 374 514 372 548L356 552C350 532 344 510 344 488Z" fill="#2a6a46" stroke="${line}" stroke-width="1.6"/>
        <path d="M352 490C362 494 370 520 368 546" fill="none" stroke="url(#${p}gold)" stroke-width="3"/>
        <g data-part="handR">
          <g transform="translate(366 524) rotate(10) scale(0.84)">${stoneHand(p, { skin: S.base, shade: S.shade, dark: S.dark, nail: '#f4b4b0', line })}</g>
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
    view: { full: [20, -10, 760, 1410], portrait: [150, 0, 500, 520] },
    pivots: { root: [400, 1370], waist: [400, 640], neck: [400, 294], shoulder: [306, 340], elbow: [262, 556], wrist: [366, 524], shoulderL: [494, 340] },
    face: {
      eyes: { x: 400, dx: 30, y: 204, w: 37, h: 10.5, slant: 5, lid: 4.2, wing: 0.16, lashes: 2, lashLen: 6, iris: { r: 9.5, pupil: 0.46 }, crease: true, creaseW: 1, lidCol: '#1a0a06', creaseCol: '#c07a6a' },
      brows: { x: 400, dx: 31, y: 170, w: 30, thick: 3.6, color: '#2a1612', arch: 6, range: 7, a: 0.6, b: 0.1, peak: 0.4 },
      mouth: { cx: 400, cy: 255, w: 22, lipH: 4.5, bow: 0.8, lip: '#c8142a', lip2: '#b0101e', lineW: 1.8, lineCol: '#6a0a14', innerCol: '#4a0a10', tongueCol: '#c8505a', shadeCol: '#c48070', drop: 0.55 },
    },
    tune: { place: { sh: -8, el: 24, wr: 150, s: 1.15, dx: 10, dy: 40 }, cheer: -20, blush: 0.25, parallax: 3 },
    expr: { neutral: { smile: 0.18, open: 0.9, squint: 0.12 }, happy: { mopen: 0.18, smile: 0.7 }, laugh: {} },
  };
}

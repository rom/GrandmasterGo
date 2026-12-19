// Grandmaster Go – the music, described as data.
//
// Track fields
//   bpm, beats (per bar), sub (steps per beat), key (MIDI root), scale,
//   swing (0‥0.3 of a step), tempoLift (tempo rise at intensity 1),
//   gain (track level), reverb (send to the hall), human (timing jitter s)
//   motifs  { name: "deg:steps …" }   – see parseMotif() in audio-seq.js
//   layers  { name: {type, …} }        – melody | ostinato | perc | drone | sho | texture
//   sections{ name: {bars, roots?, on: {layer: param}} }
//   form    [section, …], loop: index the form jumps back to after the end.
//
// Melody params are phrase lists: "A A* - B." (motif, '*' varied, '**' more,
// '.' cadence on the tonic, '/' half cadence, '^' / '_' octave, '?' maybe,
// '-'/'-2' rest bars). Ostinato params name patterns per bar ("p1 p1 p2").
// Perc params name a pattern {lines:[{i, s, min?, prob?, ip?}], fill?}; pattern
// strings use '.' rest, 1–9 velocity, f flam, r roll, R accelerating roll.

const L = (i, s, o = {}) => ({ i, s, ...o });

export const TRACK_DATA = {
  /* ------------------------------------------------------------ menu */
  menu: {
    bpm: 66, beats: 4, sub: 2, key: 62, scale: 'yo', gain: 1.27, reverb: 0.4, swing: 0.04,
    motifs: {
      A: '3a:4 4:2 5:2 | 4~:6 3:2 | 2:3 3:1 1:4 | 0~:8',
      B: '5:2 6:2 7:4 | 6:2 5:2 4~:4 | 5:2 4:2 3:2 2:2 | 3~:8',
      K: '7:1 6:1 5:2 3:2 4:2 | 2:2 1:2 0:4',
      C: '0:1 2:1 3:2 5:2 3:2 | 4:2 3:1 2:1 1:4',
    },
    layers: {
      shaku: { type: 'melody', inst: 'shakuhachi', oct: 0, vel: 0.8, pan: -0.15 },
      koto: { type: 'melody', inst: 'koto', oct: 0, vel: 0.75, pan: 0.25, lift: 0.75 },
      arp: { type: 'ostinato', inst: 'koto', oct: -1, vel: 0.4, pan: 0.3, vary: 0.12, spread: 0.3, dense: 0.6,
        patterns: { p1: '0:1 4:1 5:1 7:1 5:1 4:1 2:1 4:1', p2: '0+4:3 2:1 4:2 5:2', p3: '-5:1 0:1 2:1 4:1 5:1 4:1 2:1 0:1', p4: '0:4 r:2 4:2' } },
      drone: { type: 'drone', kind: 'warm', oct: -2, vel: 0.6 },
      chime: { type: 'texture', voice: 'chime', oct: 1, prob: 0.35, vel: 0.6, degs: [0, 1, 2, 3, 4, 5, 7] },
      rin: { type: 'texture', inst: 'rin', prob: 0.12, vel: 0.6 },
    },
    sections: {
      intro: { bars: 2, roots: [0], on: { drone: '0 3', chime: 1.5, arp: 'p4' } },
      A: { bars: 8, roots: [0, 0, 3, 2, 0, 0, 1, 0], on: { shaku: 'A A*.', arp: 'p1', drone: '0 3', chime: 0.6 } },
      B: { bars: 8, roots: [2, 2, 3, 3, 4, 4, 3, 0], on: { shaku: 'B B*/', koto: '- K* - K', arp: 'p3', drone: '0 3', rin: 1 } },
      C: { bars: 8, roots: [0, 3, 2, 0, 1, 3, 2, 0], on: { koto: 'C C* K K.', arp: 'p2 p4', drone: '0 3', chime: 1 } },
    },
    form: ['intro', 'A', 'B', 'C', 'A', 'C'], loop: 1,
  },

  /* ----------------------------------------------------------- intro */
  intro: {
    bpm: 80, beats: 4, sub: 4, key: 50, scale: 'in', gain: 1.25, reverb: 0.5, tempoLift: 0,
    motifs: {
      CALL: '5a:4 4:2 5:2 7~:8 | 7:2 6:2 5:4 4:4 5:4 | 4:2 3:2 2:4 3~:8 | 3~v:16',
      GL: '0>10:16 | 10~:16',
      DOWN: '12:2 10:2 9:2 7:2 5:4 4:4 | 2:4 0:12',
    },
    layers: {
      drone: { type: 'drone', kind: 'dark', oct: -1, vel: 0.8 },
      choir: { type: 'drone', kind: 'choir', oct: 0, vel: 0.6 },
      wind: { type: 'texture', voice: 'wind', prob: 0.5, vel: 0.7, freq: 450 },
      flute: { type: 'melody', inst: 'shinobue', oct: 1, vel: 0.85, pan: -0.1 },
      koto: { type: 'melody', inst: 'koto', oct: 0, vel: 0.85, pan: 0.2 },
      drums: { type: 'perc', patterns: {
        dawn: { lines: [L('bell', '9............... ................ ................ ................'),
          L('gong', '................ ................ ................ 9...............', { voice: 'swell', len: 16 })] },
        build: { lines: [
          L('odaiko', '9............... 9............... 9.......9....... 9...9...9...9...'),
          L('taiko', '................ ........7....... ....6.......6... ..5...5...5.7.rr', { pan: -0.3 }),
          L('taiko', '................ ................ ..........5..... 5.5.5.5.6.7.8.9r', { pan: 0.3 }),
          L('shime', '................ ................ 3.3.3.3.4.4.4.4. 5454545465656r9r', { pan: 0.1 }),
        ] },
        climax: { lines: [
          L('gong', '9............... ................ ................ ................', { gain: 0.7 }),
          L('odaiko', '9.......9....... 9.......9...9.9. 9.......9....... 9...9...9.9.9...', { gain: 0.8 }),
          L('taiko', '..7.5.7...7.5.7. ..7.5.7.7.7.5r.. ..7.5.7...7.5.7. 7.7.7.7.r.r.9...', { pan: -0.35 }),
          L('taiko', '....6.......6... ....6.......6.5. ....6.......6... ....6...9.9.9...', { pan: 0.35 }),
          L('ka', '....7.......7... ....7.......7... ....7.......7... ....7.......7...', { pan: 0.4 }),
        ] },
        after: { lines: [L('bell', '9............... ................ ................ ................'), L('odaiko', '................ ................ ................ 5...............')] },
        hold: { lines: [L('bell', '7............... ................ ................ ................ ................ ................ ................ ................')] },
      } },
    },
    sections: {
      dawn: { bars: 4, on: { drone: '0 3', choir: '0 3 7', wind: 1, drums: 'dawn' } },
      build: { bars: 4, on: { drone: '0 3', choir: '0 3 7', drums: 'build' } },
      climax: { bars: 4, on: { drone: '0 3', flute: 'CALL', koto: 'GL GL', drums: 'climax' } },
      after: { bars: 4, on: { drone: '0 3', choir: '0 4 7', koto: 'DOWN DOWN.', drums: 'after', wind: 1 } },
      hold: { bars: 8, on: { drone: '0 3', choir: '0 3', wind: 0.6, drums: 'hold' } },
    },
    form: ['dawn', 'build', 'climax', 'after', 'hold'], loop: 4,
  },

  /* ---------------------------------------------- garden – Haru, super easy */
  garden: {
    bpm: 100, beats: 4, sub: 2, key: 67, scale: 'yo', gain: 1.54, reverb: 0.32, swing: 0.1,
    motifs: {
      A: '0:1 1:1 2:2 3:2 2:2 | 4:2 3:1 2:1 3:4 | 2:1 3:1 4:2 5:2 4:2 | 3:2 2:2 0:4',
      B: '5:2 5:1 6:1 7:2 5:2 | 6:2 5:1 4:1 3:4 | 4:2 3:2 2:1 1:1 2:2 | 0~:8',
      F: '7:2 8:1 7:1 5:4 | 6:1 5:1 4:2 5:4',
      H: '5:1 7:1 5:1 4:1 3:2 4:2 | 2:2 3:2 0:4',
    },
    layers: {
      koto: { type: 'melody', inst: 'koto', oct: 0, vel: 0.78, pan: -0.15, lift: 0.7 },
      flute: { type: 'melody', inst: 'shinobue', oct: 0, vel: 0.7, pan: 0.25, legato: 0.9 },
      arp: { type: 'ostinato', inst: 'koto', oct: -1, vel: 0.36, pan: 0.3, vary: 0.1, spread: 0.4, dense: 0.55,
        patterns: { p1: '0:1 4:1 2:1 4:1 0:1 4:1 2:1 4:1', p2: '0+4:2 2:2 3:2 2:2', p3: '0:2 r:1 4:1 5:2 4:2' } },
      drone: { type: 'drone', kind: 'warm', oct: -2, vel: 0.5 },
      chime: { type: 'texture', voice: 'chime', oct: 1, prob: 0.4, vel: 0.6, degs: [0, 1, 2, 3, 4, 5, 6, 7] },
      perc: { type: 'perc', patterns: {
        light: { lines: [L('kotsuzumi', '7.......5...3...', { pan: -0.2 }), L('ka', '..3...3...3...3.', { pan: 0.35, prob: 0.8 }),
          L('shime', '....3.......3.3.', { min: 0.4, pan: 0.2 })],
        fill: [L('kotsuzumi', '7...5...7.5.7...', { pan: -0.2 }), L('ka', '..3...3...3.5.5.', { pan: 0.35 })] },
      } },
    },
    sections: {
      intro: { bars: 2, roots: [0], on: { arp: 'p2', chime: 2, drone: '0 4' } },
      A: { bars: 8, roots: [0, 0, 2, 0, 3, 3, 1, 0], on: { koto: 'A A*.', arp: 'p1', perc: 'light', drone: '0 4', chime: 0.6 } },
      B: { bars: 8, roots: [3, 3, 2, 2, 4, 3, 1, 0], on: { koto: 'B B*.', flute: '- F - F*', arp: 'p3', perc: 'light', drone: '0 4' } },
      C: { bars: 8, roots: [0, 2, 3, 0, 0, 2, 1, 0], on: { flute: 'F F* H H*.', arp: 'p2 p1', perc: 'light', chime: 1, drone: '0 4' } },
    },
    form: ['intro', 'A', 'B', 'A', 'C'], loop: 1,
  },

  /* ---------------------------------------------- korean – Min-ji, easy */
  korean: {
    bpm: 72, beats: 4, sub: 3, key: 55, scale: 'pyeongjo', gain: 1.12, reverb: 0.3,
    motifs: {
      A: '2:3 3:2 2:1 1~:6 | 0:2 1:1 2:3 3^~:6',
      B: '5:3 4:3 5:2 4:1 3v:3 | 2:3 3:2 2:1 1~:6',
      C: '3:2 4:1 5:3 7~:6 | 6:3 5:2 4:1 5~:6 | 4:2 3:1 2:3 3:2 2:1 1:3 | 0~v:12',
      D: '5a:6 4~:6 | 3:3 4:3 5~:6 | 7^:6 6:3 5:3 | 4~v:12',
    },
    layers: {
      gay: { type: 'melody', inst: 'gayageum', oct: 1, vel: 0.85, pan: -0.15, lift: 0.75 },
      low: { type: 'ostinato', inst: 'gayageum', oct: 0, vel: 0.36, pan: 0.2, vary: 0.08, dense: 0.6,
        patterns: { p1: '0:3 4:3 0:2 4:1 3:3', p2: '0+4:6 -1:3 0:3', p3: '0:2 2:1 4:3 r:3 3:3' } },
      daegeum: { type: 'melody', inst: 'daegeum', oct: 1, vel: 0.8, pan: 0.2 },
      drone: { type: 'drone', kind: 'warm', oct: -1, vel: 0.45 },
      janggu: { type: 'perc', patterns: {
        main: { lines: [
          L('janggu-gung', '9.. ... 7.. 5.. 9.. ... 7.. 6.6', { pan: -0.25 }),
          L('janggu-chae', '8.4 6.. 5.4 7r. 8.4 6.. 5.4 7.r', { pan: 0.25 }),
          L('janggu-chae', '..3 ..3 ..3 ..3', { pan: 0.3, min: 0.5, prob: 0.7, ip: true }),
        ], fill: [L('janggu-gung', '9.. 9.. 9.. 9..', { pan: -0.25 }), L('janggu-chae', 'rrr 9.. r.r 9..', { pan: 0.25 })] },
        slow: { lines: [L('janggu-gung', '7.. ... ... ...', { pan: -0.25 }), L('janggu-chae', '... ... 5.. ...', { pan: 0.25 })] },
      } },
    },
    sections: {
      intro: { bars: 2, roots: [0], on: { low: 'p2', janggu: 'slow', drone: '0 3' } },
      A: { bars: 8, roots: [0, 0, 3, 0, 2, 2, 1, 0], on: { gay: 'A A* B B*.', low: 'p1', janggu: 'main', drone: '0 3' } },
      B: { bars: 8, roots: [0, 3, 2, 0, 0, 3, 1, 0], on: { daegeum: 'D D*.', low: 'p2 p3', janggu: 'main', drone: '0 3' } },
      C: { bars: 8, roots: [3, 3, 2, 2, 0, 0, 1, 0], on: { gay: 'C C*.', low: 'p1 p3', janggu: 'main', drone: '0 3' } },
      D: { bars: 8, roots: [0, 0, 3, 3, 2, 2, 1, 0], on: { gay: 'A* - B* -', daegeum: '- A - B.', low: 'p3', janggu: 'main', drone: '0 3' } },
    },
    form: ['intro', 'A', 'B', 'C', 'D'], loop: 1,
  },

  /* ---------------------------------------------- castle – Akane, normal */
  castle: {
    bpm: 54, beats: 4, sub: 2, key: 64, scale: 'in', gain: 1.38, reverb: 0.55,
    motifs: {
      A: '3^:6 4:2 | 5~:8 | 4:4 3:2 2:2 | 3~:8',
      B: '5:4 6:2 5:2 | 7^~:8 | 6:2 5:2 4:4 | 3~v:8',
      C: '2:4 3:4 | 4:2 3:2 2:4 | 1:4 0:4 | 0~:8',
    },
    layers: {
      sho: { type: 'sho', oct: 1, vel: 0.8, shape: [0, 2, 3, 5, 7], every: 2 },
      ryuteki: { type: 'melody', inst: 'ryuteki', oct: 1, vel: 0.8, pan: 0.1 },
      koto: { type: 'ostinato', inst: 'koto', oct: -1, vel: 0.48, pan: -0.3,
        patterns: { p1: '0:1 2:1 3:1 5:5', p2: '5:1 3:1 2:1 0:5', p3: 'r:8' } },
      biwa: { type: 'ostinato', inst: 'biwa', oct: -1, vel: 0.52, pan: 0.3, patterns: { b: '-5+0:2 0+3:6', r: 'r:8' } },
      drone: { type: 'drone', kind: 'deep', oct: -2, vel: 0.5 },
      perc: { type: 'perc', patterns: {
        gagaku: { lines: [
          L('kakko', '..R..... ........ ..R..... ........', { pan: -0.2 }),
          L('tsuri', '........ ........ ........ 9.......'),
          L('rin', '........ ....5... ........ ....5...', { pan: 0.3, rate: 1.6, gain: 0.6 }),
          L('kakko', '....4... ....4... ....4... ....4...', { min: 0.5, pan: -0.2 }),
          L('tsuri', '........ ........ 6....... ........', { min: 0.75 }),
        ] },
        intro: { lines: [L('kakko', '..R..... ........ ..R..... ........', { pan: -0.2 }), L('tsuri', '........ ........ ........ 7.......')] },
      } },
    },
    sections: {
      intro: { bars: 4, roots: [0, 0, 3, 3], on: { sho: 1, perc: 'intro', drone: '0' } },
      A: { bars: 8, roots: [0, 0, 3, 3, 2, 2, 0, 0], on: { sho: 1, ryuteki: 'A A*.', koto: 'p1 p3 p2 p3', perc: 'gagaku', drone: '0' } },
      B: { bars: 8, roots: [3, 3, 4, 4, 2, 2, 0, 0], on: { sho: 1, ryuteki: 'B C.', biwa: 'b r r r', koto: 'p3 p1 p3 p2', perc: 'gagaku', drone: '0' } },
      C: { bars: 8, roots: [0, 0, 2, 2, 3, 3, 0, 0], on: { sho: 1, ryuteki: 'A* B*.', koto: 'p1 p2', biwa: 'r r r b', perc: 'gagaku', drone: '0' } },
    },
    form: ['intro', 'A', 'B', 'C'], loop: 1,
  },

  /* ---------------------------------------------- chinese – Wei, hard */
  chinese: {
    bpm: 84, beats: 4, sub: 4, key: 62, scale: 'gong', gain: 1.58, reverb: 0.38,
    motifs: {
      A: '4a:4 5:2 4:2 2:4 4:4 | 5:6 7:2 5~:8 | 4:2 5:2 4:2 2:2 1:4 2:4 | 0~:16',
      B: '7:4 8:2 7:2 5:8 | 4:2 5:2 7:4 8t:8 | 9:4 8:2 7:2 5:4 4:4 | 5~:16',
      X: '0a:8 2:8 | 4~:16 | 3:8 2:4 1:4 | 2~:16',
      G: '0>7:8 7:4 5:4 | 4:4 5:4 2:8 | 5>9:8 9:4 7:4 | 5~:16',
    },
    layers: {
      dizi: { type: 'melody', inst: 'dizi', oct: 1, vel: 0.8, pan: 0.15 },
      xiao: { type: 'melody', inst: 'xiao', oct: 0, vel: 0.85, pan: -0.1 },
      zheng: { type: 'melody', inst: 'guzheng', oct: 0, vel: 0.85, pan: -0.2, lift: 0.75 },
      arp: { type: 'ostinato', inst: 'guzheng', oct: -1, vel: 0.34, pan: 0.25, spread: 0.5, vary: 0.06, dense: 0.6,
        patterns: {
          p1: '0:1 2:1 4:1 5:1 7:1 5:1 4:1 2:1 0:1 2:1 4:1 5:1 7:1 5:1 4:1 2:1',
          p2: '7:1 5:1 4:1 2:1 0:1 2:1 4:1 5:1 7:1 5:1 4:1 2:1 4:1 5:1 7:1 9:1',
          p3: '0:4 4:2 5:2 7:4 5:4',
        } },
      drone: { type: 'drone', kind: 'warm', oct: -2, vel: 0.5 },
      perc: { type: 'perc', patterns: {
        flow: { lines: [
          L('muyu', '5...3...5...3...', { pan: 0.35 }),
          L('xiaoluo', '..........4.....', { min: 0.3, pan: -0.3 }),
          L('daluo', '7............... ................ ................ ................'),
          L('muyu', '..2...2...2...2.', { min: 0.55, pan: 0.4, prob: 0.8, ip: true }),
        ], fill: [L('muyu', '5.3.5.3.5.5.5.5.', { pan: 0.35 }), L('xiaoluo', '........4...4.4.', { pan: -0.3 })] },
        soft: { lines: [L('muyu', '3.......3.......', { pan: 0.35 }), L('daluo', '6............... ................ ................ ................')] },
      } },
    },
    sections: {
      intro: { bars: 2, roots: [0], on: { arp: 'p3', drone: '0 3', zheng: 'G?' } },
      A: { bars: 8, roots: [0, 0, 3, 3, 1, 1, 0, 0], on: { dizi: 'A A*.', arp: 'p1', perc: 'flow', drone: '0 3' } },
      B: { bars: 8, roots: [0, 3, 1, 0, 0, 3, 4, 0], on: { zheng: 'G G*.', arp: 'p2 p1', perc: 'flow', drone: '0 3' } },
      C: { bars: 8, roots: [0, 0, 1, 1, 3, 3, 0, 0], on: { xiao: 'X X*.', arp: 'p3', perc: 'soft', drone: '0 3' } },
      D: { bars: 8, roots: [3, 3, 0, 0, 1, 1, 0, 0], on: { dizi: 'B B*.', arp: 'p1 p2', perc: 'flow', drone: '0 3' } },
    },
    form: ['intro', 'A', 'B', 'C', 'D', 'A'], loop: 1,
  },

  /* ---------------------------------------------- japanese – Kage, super hard */
  japanese: {
    bpm: 60, beats: 4, sub: 2, key: 62, scale: 'miyako', gain: 1.31, reverb: 0.5, human: 0.012,
    motifs: {
      S1: '3a:6 4:2 | 3~v:8 | r:8 | r:8',
      S2: '5a:4 4:2 3:2 | 1~:8 | 2:4 1:2 0:2 | 0~v:8',
      S3: '7a^:8 | 6:4 5:4 | 4~:8 | 3v:8',
    },
    layers: {
      shaku: { type: 'melody', inst: 'shakuhachi', oct: 0, vel: 0.85, pan: -0.1 },
      biwa: { type: 'ostinato', inst: 'biwa', oct: -1, vel: 0.56, pan: 0.3, patterns: { b1: '0:8', b2: '0+3:2 r:2 1v:4', r: 'r:8', b3: '0:1 0:1 3:6' } },
      plucks: { type: 'texture', voice: 'pluck', inst: 'biwa', oct: 0, prob: 0.35, vel: 0.55, degs: [0, 1, 3, 5], art: 'v' },
      drone: { type: 'drone', kind: 'dark', oct: -2, vel: 0.7 },
      wind: { type: 'texture', voice: 'wind', prob: 0.35, vel: 0.8, freq: 380 },
      crickets: { type: 'texture', inst: 'cricket', prob: 0.6, vel: 0.8, spread: 1.6 },
      tsuzumi: { type: 'perc', patterns: { call: { lines: [L('kotsuzumi', '........ ........ ....7... ..5.....', { pan: -0.35, prob: 0.7 })] } } },
      perc: { type: 'perc', patterns: {
        night: { lines: [
          L('taiko', '9....... ........ ........ .......5', { pan: -0.15 }),
          L('hyoshigi', '........ ........ ......9. 9.......', { pan: 0.4, prob: 0.6 }),
          L('taiko', '....5... ....5... ....5... ..5.5...', { min: 0.4, pan: 0.2 }),
          L('shime', '..3...3...3...3...3...3...3.3.3.', { min: 0.6, pan: 0.3, prob: 0.85 }),
          L('odaiko', '9....... ........ 7....... ........', { min: 0.8 }),
        ] },
        intro: { lines: [L('hyoshigi', '9.9..... ........ ........ ........', { pan: 0.4 }), L('taiko', '........ ........ 7....... ........')] },
      } },
    },
    sections: {
      intro: { bars: 4, roots: [0], on: { drone: '0', wind: 1.5, perc: 'intro', crickets: 1 } },
      A: { bars: 8, roots: [0], on: { shaku: 'S1 S2', biwa: 'b1 r r b3', plucks: 1, perc: 'night', drone: '0', wind: 1, crickets: 1 } },
      B: { bars: 8, roots: [0, 0, 3, 3, 1, 1, 0, 0], on: { shaku: 'S3 S2*.', biwa: 'b1 r b2 r', tsuzumi: 'call', perc: 'night', drone: '0', crickets: 0.6 } },
      C: { bars: 8, roots: [0, 0, 1, 1, 3, 3, 0, 0], on: { shaku: '- S1* - S3*', biwa: 'b3 r b1 b2', plucks: 0.8, tsuzumi: 'call', perc: 'night', drone: '0', wind: 1, crickets: 1 } },
    },
    form: ['intro', 'A', 'B', 'C'], loop: 1,
  },

  /* ---------------------------------------------- dragon – Ryujin, insane */
  dragon: {
    bpm: 104, beats: 4, sub: 4, key: 45, scale: 'iwato', gain: 0.82, reverb: 0.42, tempoLift: 0.06,
    motifs: {
      F1: '5a:8 6:4 5:4 | 8^~:16 | 7:4 6:4 5:4 3:4 | 5~v:16',
      F2: '8a:4 9:4 8:4 7:4 | 6~:8 5:8 | 3:4 5:4 6:4 7:4 | 5~:16',
      K: '0:2 0:2 1:2 0:2 0:2 0:2 3:2 2:2',
    },
    layers: {
      drone: { type: 'drone', kind: 'dark', oct: 0, vel: 1 },
      choir: { type: 'drone', kind: 'choir', oct: 1, vel: 0.7 },
      flute: { type: 'melody', inst: 'shinobue', oct: 2, vel: 0.85, pan: 0.1 },
      koto: { type: 'ostinato', inst: 'koto', oct: 1, vel: 0.44, pan: -0.3, dense: 0.5,
        patterns: { k1: '0:2 0:2 1:2 0:2 0:2 0:2 3:2 2:2', k2: '0:2 0:2 5:2 0:2 4:2 0:2 3:2 1:2', r: 'r:16' } },
      biwa: { type: 'ostinato', inst: 'biwa', oct: 0, vel: 0.56, pan: 0.3, patterns: { b: '0+3:8 0:4 1v:4', r: 'r:16' } },
      thunder: { type: 'texture', inst: 'thunder', prob: 0.12, vel: 0.8, ip: true },
      drums: { type: 'perc', patterns: {
        war: { lines: [
          L('odaiko', '9.......9....... 9.......9...9.9.'),
          L('taiko', '..7.5.7...7.5.7. ..7.5.7.7.7.5r..', { pan: -0.35 }),
          L('taiko', '....6.......6... ....6.......6.5.', { pan: 0.35 }),
          L('ka', '....6.......6...', { pan: 0.45 }),
          L('shime', '5353535353535353', { min: 0.35, pan: 0.2, prob: 0.8, ip: true }),
          L('taiko', '8.8.8.8.8.8.8.8.', { min: 0.75, pan: 0, prob: 0.7 }),
        ], fill: [L('odaiko', '9...9...9.9.9999'), L('taiko', 'rrrrrrrr9.9.9.r9', { pan: -0.3 }), L('taiko', '9.9.9.9.rrrr9.9.', { pan: 0.3 })] },
        omen: { lines: [L('odaiko', '9............... ........7....... 9............... ........7...7...'),
          L('gong', '9............... ................ ................ ................'),
          L('gong', '................ ................ ................ 9...............', { voice: 'swell', len: 16 })] },
        break: { lines: [L('odaiko', '9............... ........9.......'), L('daluo', '7............... ................')] },
      } },
      gong: { type: 'perc', patterns: { g: { lines: [L('gong', '9............... ................ ................ ................ ................ ................ ................ ................')] } } },
    },
    sections: {
      intro: { bars: 4, roots: [0], on: { drone: '0', choir: '0 2', drums: 'omen', thunder: 3 } },
      A: { bars: 8, roots: [0, 0, 1, 0, 0, 0, 3, 2], on: { drone: '0', koto: 'k1 k1 k1 k2', drums: 'war', gong: 'g', thunder: 1 } },
      B: { bars: 8, roots: [0, 0, 1, 0, 0, 0, 3, 0], on: { drone: '0', flute: 'F1 F1*.', koto: 'k1 k2', biwa: 'b r', drums: 'war', gong: 'g', thunder: 1 } },
      C: { bars: 4, roots: [0], on: { drone: '0', choir: '0 2', flute: 'F2_', drums: 'break', thunder: 2 } },
      D: { bars: 8, roots: [0, 0, 3, 3, 1, 1, 0, 0], on: { drone: '0', choir: '0 2', flute: 'F2 F1*.', koto: 'k2', biwa: 'b', drums: 'war', gong: 'g', thunder: 1 } },
    },
    form: ['intro', 'A', 'B', 'C', 'D'], loop: 1,
  },

  /* ---------------------------------------------- victory stinger */
  victory: {
    bpm: 92, beats: 4, sub: 4, key: 60, scale: 'gong', gain: 1.26, reverb: 0.45, tempoLift: 0,
    motifs: {
      KG: '0>10:8 9:2 10:6 | 12:4 10:4 9:4 7:4 | 9:4 7:2 5:2 7:8 | 5+10:16',
      FL: 'r:8 7a:4 9:4 | 10~:16 | 9:4 10:2 12:2 11:4 9:4 | 10~:16',
    },
    layers: {
      koto: { type: 'melody', inst: 'koto', oct: 0, vel: 0.8, pan: -0.15 },
      flute: { type: 'melody', inst: 'dizi', oct: 0, vel: 0.8, pan: 0.2 },
      drone: { type: 'drone', kind: 'warm', oct: -1, vel: 0.6 },
      drums: { type: 'perc', patterns: {
        sting: { lines: [L('taiko', '9...9...9.9.9... 9.......5.5.9... 9...5...9...5... 9...............', { gain: 0.8 }),
          L('odaiko', '9............... ................ ................ 9...............', { gain: 0.7 }),
          L('gong', '................ ................ ................ 8...............', { gain: 0.7 }),
          L('bell', '................ ................ ................ 7...............', { gain: 0.7 }),
          L('gong', '................ ................ 9............... ................', { voice: 'swell', len: 16 })] },
      } },
      arp: { type: 'ostinato', inst: 'koto', oct: -1, vel: 0.28, pan: 0.3, patterns: { p: '0:4 4:4 7:4 4:4' } },
      chime: { type: 'texture', voice: 'chime', oct: 1, prob: 0.35, vel: 0.5 },
      rin: { type: 'texture', inst: 'rin', prob: 0.08, vel: 0.5 },
    },
    sections: {
      sting: { bars: 4, roots: [0], on: { koto: 'KG', flute: 'FL', drone: '0 4', drums: 'sting' } },
      calm: { bars: 8, roots: [0, 0, 3, 3, 4, 4, 0, 0], on: { arp: 'p', drone: '0 4', chime: 1, rin: 1 } },
    },
    form: ['sting', 'calm'], loop: 1,
  },

  /* ---------------------------------------------- defeat stinger */
  defeat: {
    bpm: 60, beats: 4, sub: 2, key: 57, scale: 'in', gain: 1.26, reverb: 0.5, tempoLift: 0,
    motifs: {
      SH: '5a:4 4:2 3:2 | 1~v:8 | 0~v:8',
      KO: '7:2 5:2 4:2 3:2 | 1:4 0:4 | -5:8',
    },
    layers: {
      shaku: { type: 'melody', inst: 'shakuhachi', oct: 0, vel: 0.85, pan: -0.1 },
      koto: { type: 'melody', inst: 'koto', oct: -1, vel: 0.75, pan: 0.25 },
      drone: { type: 'drone', kind: 'dark', oct: -1, vel: 0.6 },
      wind: { type: 'texture', voice: 'wind', prob: 0.3, vel: 0.5, freq: 350 },
      bell: { type: 'texture', inst: 'bell', prob: 0.06, vel: 0.5 },
      drums: { type: 'perc', patterns: { sting: { lines: [L('bell', '9....... ........ ........'), L('odaiko', '........ ........ 7.......')] } } },
    },
    sections: {
      sting: { bars: 3, roots: [0], on: { shaku: 'SH', koto: 'KO', drone: '0', drums: 'sting' } },
      calm: { bars: 8, roots: [0], on: { drone: '0', wind: 1, bell: 1 } },
    },
    form: ['sting', 'calm'], loop: 1,
  },

  /* ---------------------------------------------- demo / attract mode */
  demo: {
    bpm: 60, beats: 4, sub: 2, key: 65, scale: 'yo', gain: 1.48, reverb: 0.45, swing: 0.05,
    motifs: {
      M: '0:2 2:2 3:4 | 4:2 3:2 2:4 | 3:2 2:1 1:1 0:4 | -1:2 0~:6',
      N: '4a:6 3:2 | 5~:8 | 4:4 3:2 2:2 | 3~v:8',
      P: '5:1 4:1 3:2 4:4 | 2:2 3:2 0:4',
    },
    layers: {
      koto: { type: 'melody', inst: 'koto', oct: 0, vel: 0.72, pan: -0.2 },
      shaku: { type: 'melody', inst: 'shakuhachi', oct: 0, vel: 0.78, pan: 0.15 },
      arp: { type: 'ostinato', inst: 'koto', oct: -1, vel: 0.34, pan: 0.3, vary: 0.15, spread: 0.3, patterns: { p1: '0:2 4:2 7:2 4:2', p2: '0+4:6 2:2', r: 'r:8' } },
      sho: { type: 'sho', oct: 1, vel: 0.45, shape: [0, 1, 3, 5], every: 4 },
      drone: { type: 'drone', kind: 'warm', oct: -2, vel: 0.55 },
      chime: { type: 'texture', voice: 'chime', oct: 1, prob: 0.3, vel: 0.5 },
      rin: { type: 'texture', inst: 'rin', prob: 0.15, vel: 0.5 },
      muyu: { type: 'perc', patterns: { soft: { lines: [L('muyu', '3....... ........ 2....... ........', { pan: 0.4, prob: 0.7 })] } } },
    },
    sections: {
      A: { bars: 8, roots: [0, 0, 3, 3, 2, 2, 0, 0], on: { koto: 'M M*.', arp: 'p1', drone: '0 3', chime: 0.6 } },
      B: { bars: 8, roots: [0, 3, 2, 0, 0, 3, 1, 0], on: { shaku: 'N N*.', sho: 1, arp: 'p2', drone: '0 3', muyu: 'soft' } },
      C: { bars: 8, roots: [0, 0, 2, 2, 3, 3, 0, 0], on: { koto: 'P P* - -', shaku: '- - N*', arp: 'p1 r', drone: '0 3', rin: 1 } },
      D: { bars: 4, roots: [0], on: { drone: '0 3', chime: 1.4, rin: 1.2, sho: 1 } },
    },
    form: ['A', 'B', 'C', 'D'], loop: 0,
  },
};

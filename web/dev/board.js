// Dev page for the board renderers: switch 2D/3D, sizes, themes; play
// random games with captures to exercise the animations.
import { initI18n } from '../js/i18n.js';
import { Board2D } from '../js/board2d.js';
import { Board3D } from '../js/board3d.js';
import { coordLabel, rng } from '../js/boardart.js';

await initI18n({ base: '../' });

const params = new URLSearchParams(location.search);
const stage = document.getElementById('stage');
const info = document.getElementById('info');
if (params.has('shot')) document.body.classList.add('shot');

const S = {
  mode: params.get('mode') || '2d',
  n: Number(params.get('size') || 19),
  theme: { board: params.get('board') || 'kaya', stones: params.get('stones') || 'classic' },
  coords: params.get('coords') !== '0',
  numbers: params.get('numbers') === '1',
  heat: params.get('heat') === '1',
  terr: params.get('terr') === '1',
  marks: params.get('marks') === '1',
  anim: params.get('anim') !== '0',
};
document.getElementById('boardSel').value = S.theme.board;
document.getElementById('stoneSel').value = S.theme.stones;
for (const [id, k] of [['coords', 'coords'], ['numbers', 'numbers'], ['heat', 'heat'], ['terr', 'terr'], ['marks', 'marks'], ['anim', 'anim']]) document.getElementById(id).checked = S[k];

let game;
let renderer = null;
let hover = null;
let cursor = null;
const reports = [];

function newGame(n) {
  game = { n, board: new Uint8Array(n * n), numbers: new Uint16Array(n * n), toPlay: 1, last: null, moveNo: 0, prisoners: { black: 0, white: 0 }, ko: -1 };
}

function neighbours(i, n) {
  const x = i % n, y = (i / n) | 0, out = [];
  if (x > 0) out.push(i - 1); if (x < n - 1) out.push(i + 1);
  if (y > 0) out.push(i - n); if (y < n - 1) out.push(i + n);
  return out;
}
function group(b, i, n) {
  const c = b[i], seen = new Set([i]), st = [i]; let libs = 0; const libSet = new Set();
  while (st.length) {
    const j = st.pop();
    for (const k of neighbours(j, n)) {
      if (b[k] === 0) libSet.add(k);
      else if (b[k] === c && !seen.has(k)) { seen.add(k); st.push(k); }
    }
  }
  libs = libSet.size;
  return { stones: [...seen], libs };
}

/** Plays at i; returns events or null if illegal. */
function play(i) {
  const n = game.n, b = game.board, c = game.toPlay, o = 3 - c;
  if (b[i] || i === game.ko) return null;
  b[i] = c;
  const captured = [];
  for (const k of neighbours(i, n)) {
    if (b[k] === o) {
      const g = group(b, k, n);
      if (g.libs === 0) for (const s of g.stones) { if (b[s]) { captured.push({ x: s % n, y: (s / n) | 0, color: o }); b[s] = 0; game.numbers[s] = 0; } }
    }
  }
  if (group(b, i, n).libs === 0) { b[i] = 0; return null; }
  game.ko = captured.length === 1 ? captured[0].y * n + captured[0].x : -1;
  if (c === 1) game.prisoners.black += captured.length; else game.prisoners.white += captured.length;
  game.numbers[i] = ++game.moveNo;
  game.last = { x: i % n, y: (i / n) | 0 };
  game.toPlay = o;
  return { placed: { x: i % n, y: (i / n) | 0, color: c }, captured };
}

const R = rng(20261219);
function isOwnEye(i, c) {
  return neighbours(i, game.n).every((k) => game.board[k] === c);
}
function randomMove() {
  const n = game.n, b = game.board;
  const cands = [];
  for (let i = 0; i < n * n; i++) {
    if (b[i] || isOwnEye(i, game.toPlay)) continue;
    const x = i % n, y = (i / n) | 0;
    let w = 1;
    const edge = Math.min(x, y, n - 1 - x, n - 1 - y);
    if (edge === 0) w *= 0.15; else if (edge === 1) w *= 0.5; else if (edge === 2 || edge === 3) w *= 1.6;
    let near = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < n && yy < n && b[yy * n + xx]) near++;
    }
    w *= near ? 2 + near : 0.6;
    // attack: capture opportunities
    for (const k of neighbours(i, n)) if (b[k] === 3 - game.toPlay && group(b, k, n).libs === 1) w *= 12;
    cands.push([i, w]);
  }
  for (let tries = 0; tries < 40 && cands.length; tries++) {
    let tot = 0; for (const c of cands) tot += c[1];
    let r = R() * tot, pick = 0;
    for (; pick < cands.length - 1; pick++) { r -= cands[pick][1]; if (r <= 0) break; }
    const ev = play(cands[pick][0]);
    if (ev) return ev;
    cands.splice(pick, 1);
  }
  game.toPlay = 3 - game.toPlay;
  return { pass: 3 - game.toPlay };
}

function heatMap() {
  const n = game.n, h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n, y = (i / n) | 0;
    let v = 0;
    for (let j = 0; j < n * n; j++) {
      if (!game.board[j]) continue;
      const dx = (j % n) - x, dy = ((j / n) | 0) - y;
      const d = dx * dx + dy * dy;
      if (d > 16) continue;
      v += (game.board[j] === 1 ? 1 : -1) * Math.exp(-d / 3);
    }
    h[i] = Math.max(-1, Math.min(1, v * 0.6));
  }
  return h;
}

function view() {
  const n = game.n;
  const v = {
    board: game.board, last: game.last, cursor, toPlay: game.toPlay,
    ghost: hover && !game.board[hover.y * n + hover.x] ? { ...hover, color: game.toPlay } : null,
    numbers: game.numbers, prisoners: game.prisoners, marks: [],
  };
  if (S.heat || S.terr) {
    const h = heatMap();
    if (S.heat) v.heat = h;
    if (S.terr) {
      const t = new Uint8Array(n * n), dead = new Uint8Array(n * n);
      for (let i = 0; i < n * n; i++) {
        if (!game.board[i] && Math.abs(h[i]) > 0.5) t[i] = h[i] > 0 ? 1 : 2;
        if (game.board[i] === 1 && h[i] < -0.6) { dead[i] = 1; t[i] = 2; }
        if (game.board[i] === 2 && h[i] > 0.6) { dead[i] = 1; t[i] = 1; }
      }
      v.territory = t; v.dead = dead;
    }
  }
  if (S.marks) {
    const pts = [];
    for (let i = 0; i < n * n && pts.length < 3; i++) if (game.board[i]) pts.push(i);
    const types = ['triangle', 'square', 'cross'];
    pts.forEach((i, k) => v.marks.push({ x: i % n, y: (i / n) | 0, type: types[k] }));
    let empties = 0;
    for (let i = Math.floor(n * n / 3); i < n * n && empties < 4; i++) {
      if (game.board[i]) continue;
      const m = empties === 0 ? { type: 'circle', color: '#4fd18b' } : empties === 1 ? { type: 'circle', color: '#e8c478' } : { type: 'label', text: 'ABC'[empties - 2] };
      v.marks.push({ x: i % n, y: (i / n) | 0, ...m });
      empties++; i += 3;
    }
    v.marks.push({ x: 0, y: 0, type: 'dot' });
  }
  return v;
}

function refresh(events) {
  renderer?.update(view(), events);
  info.textContent = `${S.mode.toUpperCase()} ${game.n}×${game.n} #${game.moveNo} ${reports.length ? 'last: ' + reports[reports.length - 1] : ''}`;
}

function onPoint(x, y, kind) {
  if (kind === 'hover') { hover = { x, y }; refresh(); }
  else if (kind === 'leave') { hover = null; refresh(); }
  else if (kind === 'click') {
    const label = coordLabel(x, y, game.n);
    reports.push(`${x},${y} ${label}`);
    window.__clicks.push({ x, y, label });
    const i = y * game.n + x;
    const ev = play(i);
    if (ev) refresh(ev); else refresh();
  }
}
window.__clicks = [];

function makeRenderer() {
  renderer?.destroy();
  const Cls = S.mode === '3d' ? Board3D : Board2D;
  renderer = new Cls(stage, {
    size: game.n, theme: S.theme, coords: S.coords, animations: S.anim, moveNumbers: S.numbers, hover: true, onPoint,
  });
  window.__board = renderer;
  refresh();
}

function midGame(moves) {
  newGame(game.n);
  for (let k = 0; k < moves; k++) randomMove();
  hover = null;
}

let autoTimer = 0;
document.getElementById('bar').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'mode') { S.mode = b.dataset.v; makeRenderer(); }
  else if (act === 'size') { newGame(Number(b.dataset.v)); renderer.setSize(game.n); refresh(); }
  else if (act === 'step') refresh(randomMove());
  else if (act === 'auto') {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = 0; } else autoTimer = setInterval(() => refresh(randomMove()), Number(params.get('speed') || 350));
  }
  else if (act === 'mid') { midGame(game.n === 9 ? 40 : game.n === 13 ? 80 : 150); refresh(); }
  else if (act === 'clear') { newGame(game.n); refresh(); }
  else if (act === 'cam') renderer.resetCamera();
});
document.getElementById('boardSel').addEventListener('change', (e) => { S.theme = { ...S.theme, board: e.target.value, boardColor: '#9a5a3a' }; renderer.setTheme(S.theme); });
document.getElementById('stoneSel').addEventListener('change', (e) => { S.theme = { ...S.theme, stones: e.target.value }; renderer.setTheme(S.theme); });
for (const [id, k] of [['coords', 'coords'], ['numbers', 'moveNumbers'], ['anim', 'animations']]) {
  document.getElementById(id).addEventListener('change', (e) => { S[id === 'numbers' ? 'numbers' : id === 'anim' ? 'anim' : 'coords'] = e.target.checked; renderer.setOptions({ [k]: e.target.checked }); refresh(); });
}
for (const id of ['heat', 'terr', 'marks']) document.getElementById(id).addEventListener('change', (e) => { S[id] = e.target.checked; refresh(); });
document.getElementById('rot').addEventListener('change', (e) => renderer.setAutoRotate(e.target.checked));
window.addEventListener('keydown', (e) => {
  const n = game.n;
  const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (mv) { cursor = cursor || { x: (n / 2) | 0, y: (n / 2) | 0 }; cursor = { x: Math.max(0, Math.min(n - 1, cursor.x + mv[0])), y: Math.max(0, Math.min(n - 1, cursor.y + mv[1])) }; refresh(); }
  if (e.key === 'Enter' && cursor) onPoint(cursor.x, cursor.y, 'click');
});

newGame(S.n);
if (params.has('moves')) midGame(Number(params.get('moves')));
if (params.has('cursor')) { const [x, y] = params.get('cursor').split(',').map(Number); cursor = { x, y }; }
if (params.has('ghost')) { const [x, y] = params.get('ghost').split(',').map(Number); hover = { x, y }; }
makeRenderer();
// test hooks
window.__dev = { play: () => refresh(randomMove()), midGame: (m) => { midGame(m); refresh(); }, game: () => game, S, refresh, renderer: () => renderer };
window.__ready = true;

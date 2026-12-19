// The Go engine compiled to WebAssembly, driven the way the client drives it.
// Needs web/wasm/engine.wasm (make wasm).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
let E;

before(async () => {
  await import(join(web, 'js', 'wasm_exec.js'));
  const go = new globalThis.Go();
  const ready = new Promise((r) => { globalThis.__goEngineReady = () => r(globalThis.GoEngine); });
  const { instance } = await WebAssembly.instantiate(readFileSync(join(web, 'wasm', 'engine.wasm')), go.importObject);
  go.run(instance);
  E = await ready;
});

const J = (s) => (typeof s === 'string' ? JSON.parse(s) : s);

test('presets list the rule sets and levels', () => {
  const p = J(E.presets());
  for (const id of ['japanese', 'chinese', 'korean', 'aga', 'new-zealand', 'ing', 'tromp-taylor', 'stones']) assert.ok(p.rules[id], id);
  assert.equal(p.rules.japanese.komi, 6.5);
  assert.equal(p.rules.chinese.scoring, 'area');
});

test('captures, illegal moves and undo', () => {
  const p = J(E.presets());
  const st = J(E.newGame(JSON.stringify({ size: 9, rules: p.rules.japanese, handicap: 0 })));
  const id = st.id;
  // surround a white stone at (1,0)
  for (const [x, y] of [[0, 0], [1, 0], [2, 0], [4, 4], [1, 1]]) {
    const r = J(E.play(id, x, y));
    assert.ok(r.ok, `play ${x},${y}: ${JSON.stringify(r)}`);
    if (x === 1 && y === 1) assert.equal(r.captured.length, 1);
  }
  assert.equal(E.check(id, 0, 0), 'occupied');
  assert.equal(E.check(id, 1, 0), 'suicide');
  const before = J(E.state(id)).moves;
  J(E.undo(id, 1));
  assert.equal(J(E.state(id)).moves, before - 1);
  E.free(id);
});

test('the AI answers with a legal move', () => {
  const p = J(E.presets());
  const st = J(E.newGame(JSON.stringify({ size: 9, rules: p.rules.chinese, handicap: 0 })));
  const th = J(E.think(st.id, 'easy', 7, 0.2));
  assert.ok(th.move);
  if (!th.move.pass) assert.equal(E.check(st.id, th.move.x, th.move.y), '');
  E.free(st.id);
});

test('handicap points and points formula', () => {
  assert.equal(J(E.handicapPoints(19, 4)).length, 4);
  assert.equal(E.maxHandicap(19), 9);
  const pts = E.points(JSON.stringify({ difficulty: 'normal', size: 19, handicap: 0, playerColor: 1, margin: 10.5, resign: false, moves: 200 }));
  assert.equal(pts, 4420);
});

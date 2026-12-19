// AI worker: its own WebAssembly engine instance, so searching never blocks
// the page. Messages: {id, type: 'think'|'ownership', setup:{size, rules,
// handicap, moves}, level, timeScale, seed, playouts}.
import './wasm_exec.js';

let E = null;
const queue = [];

async function boot() {
  const go = new globalThis.Go();
  const ready = new Promise((resolve) => { globalThis.__goEngineReady = resolve; });
  const url = new URL('../wasm/engine.wasm', import.meta.url);
  let inst;
  try {
    inst = await WebAssembly.instantiateStreaming(fetch(url), go.importObject);
  } catch {
    const buf = await (await fetch(url)).arrayBuffer();
    inst = await WebAssembly.instantiate(buf, go.importObject);
  }
  go.run(inst.instance);
  await ready;
  E = globalThis.GoEngine;
  self.postMessage({ type: 'ready' });
  while (queue.length) handle(queue.shift());
}

function handle(m) {
  let id = 0;
  try {
    const st = JSON.parse(E.newGame(JSON.stringify(m.setup)));
    if (st.error) throw new Error(st.error);
    id = st.id;
    let result;
    if (m.type === 'think') {
      result = JSON.parse(E.think(id, m.level, m.seed || 1, m.timeScale || 1));
    } else if (m.type === 'ownership') {
      result = JSON.parse(E.ownership(id, m.playouts || 300, m.seed || 1));
    } else {
      throw new Error('unknown request ' + m.type);
    }
    if (result && result.error) throw new Error(result.error);
    self.postMessage({ id: m.id, result });
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err && err.message || err) });
  } finally {
    if (id) E.free(id);
  }
}

self.addEventListener('message', (e) => {
  if (!E) queue.push(e.data); else handle(e.data);
});

boot().catch((err) => self.postMessage({ type: 'fatal', error: String(err && err.message || err) }));

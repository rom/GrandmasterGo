// Dev page for the cinema module. URL: ?play=intro|match|victory|defeat|finale&master=<id>&noanim=1&lang=sv
import { initI18n, setLang, getLang, t, tList } from '../js/i18n.js';
import { MASTERS } from '../js/characters.js';
import { playIntro, playMatchIntro, playVictory, playDefeat, playFinale } from '../js/cinema.js';

const qs = new URLSearchParams(location.search);
await initI18n({ base: '../', language: qs.get('lang') || undefined });
const log = document.getElementById('log');
const film = document.getElementById('film');
const bar = document.getElementById('bar');
const sel = document.getElementById('master');
for (const m of MASTERS) { const o = document.createElement('option'); o.value = m.id; o.textContent = m.id; sel.appendChild(o); }
if (qs.get('master')) sel.value = qs.get('master');
const lines = [];
const note = (s) => { lines.push(s); log.textContent = lines.slice(-4).join(' · '); window.__log = lines; };
const audio = { sfx: (n) => note(`sfx:${n}`), playMusic: (n) => note(`music:${n}`), stopMusic: () => note('music:stop') };
const sceneryStub = {
  set: (id) => { const s = document.getElementById('scenery'); s.textContent = `scenery: ${id}`; note(`scenery:${id}`); return Promise.resolve(); },
  pulse: (k) => note(`pulse:${k}`),
};
async function play(kind) {
  const ctx = { t, tList, audio, scenery: document.getElementById('stubScenery').checked ? sceneryStub : null, animations: document.getElementById('anim').checked && !qs.get('noanim') };
  bar.classList.add('hide');
  film.style.pointerEvents = 'auto';
  const m = sel.value;
  const t0 = performance.now();
  window.__playing = true;
  if (kind === 'intro') await playIntro(film, ctx);
  if (kind === 'match') await playMatchIntro(film, m, ctx);
  if (kind === 'victory') await playVictory(film, m, ctx, { margin: 12.5, score: 4820, rank: 3 });
  if (kind === 'defeat') await playDefeat(film, m, ctx, { margin: 7.5 });
  if (kind === 'finale') await playFinale(film, ctx);
  window.__playing = false;
  film.style.pointerEvents = 'none';
  bar.classList.remove('hide');
  note(`${kind} done in ${((performance.now() - t0) / 1000).toFixed(1)}s, root children: ${film.childElementCount}`);
}
document.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => play(b.dataset.play); });
const ls = document.getElementById('lang');
ls.value = getLang();
ls.onchange = () => setLang(ls.value);
window.__ready = true;
window.__play = play;
if (qs.get('play')) play(qs.get('play'));

// Dev page for the scenery module.
// Query params: ?scene=garden&board=1&focus=1&anim=0&shot=1&pulse=capture
import { initI18n, t, setLang, getLang } from '../js/i18n.js';
import { Scenery, SCENARIOS } from '../js/scenery.js';

const q = new URLSearchParams(location.search);
await initI18n({ base: '../', language: q.get('lang') || undefined });
await document.fonts.ready;
if (q.get('shot')) document.body.classList.add('shot');

const sc = new Scenery(document.getElementById('bg'), { animations: q.get('anim') !== '0' });
window.sc = sc;
const board = document.getElementById('board');
if (q.get('board')) board.hidden = false;
if (q.get('focus')) sc.setFocus(true);

const info = document.getElementById('info');
let frames = 0, t0 = performance.now(), worst = 0, lastF = performance.now();
function meter(now) {
  frames++;
  worst = Math.max(worst, now - lastF);
  lastF = now;
  if (now - t0 > 1000) {
    info.textContent = `${sc.current}: ${t('scenery.' + sc.current + '.name')} — ${t('scenery.' + sc.current + '.desc')} | ${(frames * 1000 / (now - t0)).toFixed(0)} fps, worst ${worst.toFixed(1)} ms | ${getLang()}`;
    frames = 0; t0 = now; worst = 0;
  }
  requestAnimationFrame(meter);
}
requestAnimationFrame(meter);

const mk = (parent, label, fn) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', () => fn(b));
  document.getElementById(parent).appendChild(b);
  return b;
};
for (const s of SCENARIOS) mk('scenes', t(`scenery.${s.id}.name`), () => sc.set(s.id));
for (const p of ['capture', 'atari', 'win', 'lose', 'thunder']) mk('pulses', p, () => sc.pulse(p, { x: innerWidth * 0.5, y: innerHeight * 0.5 }));
mk('toggles', 'focus', (b) => { sc.setFocus(!sc.focus); b.classList.toggle('on', sc.focus); });
mk('toggles', 'animations', (b) => { sc.setAnimations(!sc.animations); b.classList.toggle('on', !sc.animations); });
mk('toggles', 'pause', (b) => { sc.setPaused(!sc.paused); b.classList.toggle('on', sc.paused); });
mk('toggles', 'board', (b) => { board.hidden = !board.hidden; b.classList.toggle('on', !board.hidden); });
mk('toggles', 'sv/en', async () => { await setLang(getLang() === 'en' ? 'sv' : 'en'); });

await sc.set(q.get('scene') || 'garden', { transition: false });
if (q.get('pulse')) setTimeout(() => sc.pulse(q.get('pulse'), { x: innerWidth / 2, y: innerHeight / 2 }), 300);
window.sceneReady = true;

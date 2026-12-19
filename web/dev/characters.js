// Dev page for the characters module: every master in portrait + full view,
// expression/action buttons, gaze follows the mouse.
// URL params for screenshots: ?solo=<id>&view=portrait|full&expr=<name>&gx=&gy=&noanim=1
import { initI18n, setLang, t, getLang } from '../js/i18n.js';
import { MASTERS, EXPRESSIONS, ACTIONS, createCharacter, quote } from '../js/characters.js';

const qs = new URLSearchParams(location.search);
await initI18n({ base: '../', language: qs.get('lang') || undefined });
const grid = document.getElementById('grid');
let chars = [];

function build() {
  chars.forEach((c) => c.destroy());
  chars = [];
  grid.textContent = '';
  const anim = document.getElementById('anim').checked && !qs.get('noanim');
  const solo = qs.get('solo');
  if (solo) document.body.classList.add('solo');
  for (const m of MASTERS) {
    if (solo && m.id !== solo) continue;
    const card = document.createElement('section');
    card.className = 'card';
    const h = document.createElement('h2');
    h.textContent = `${t(`characters.${m.id}.name`)} — ${t(`characters.${m.id}.title`)}`;
    const p = document.createElement('p');
    p.textContent = t(`characters.${m.id}.bio`);
    const views = document.createElement('div');
    views.className = 'views';
    const q = document.createElement('div');
    q.className = 'q';
    for (const view of ['portrait', 'full']) {
      const box = document.createElement('div');
      box.className = view;
      if (solo && (qs.get('view') || 'portrait') === view) box.classList.add('on');
      const c = createCharacter(m.id, { view, animations: anim });
      box.appendChild(c.el);
      views.appendChild(box);
      c.q = q;
      chars.push(c);
      if (qs.get('expr')) c.setExpression(qs.get('expr'));
      if (qs.get('gx')) c.lookAt(+qs.get('gx'), +qs.get('gy') || 0);
      if (qs.get('act')) setTimeout(() => c.act(qs.get('act')), +(qs.get('delay') || 0));
    }
    card.append(h, views, p, q);
    grid.appendChild(card);
  }
}

const ex = document.getElementById('expr');
for (const e of EXPRESSIONS) {
  const b = document.createElement('button');
  b.textContent = e;
  b.onclick = () => chars.forEach((c) => c.setExpression(e));
  ex.appendChild(b);
}
const ac = document.getElementById('acts');
const kinds = { place: 'move', bow: 'greet', victory: 'win', defeat: 'lose', laugh: 'winning', gasp: 'captured', shake: 'losing', nod: 'pass' };
for (const a of ACTIONS) {
  const b = document.createElement('button');
  b.textContent = a;
  b.onclick = async () => {
    chars.forEach((c) => {
      if (kinds[a] && c.el.closest('.portrait')) { c.q.textContent = quote(c.id, kinds[a]); c.talk(1600); }
      c.act(a);
    });
    if (a === 'exit') { await new Promise((r) => setTimeout(r, 1300)); chars.forEach((c) => c.act('enter')); }
  };
  ac.appendChild(b);
}
document.getElementById('talk').onclick = () => chars.forEach((c) => { c.talk(2000); if (c.el.closest('.portrait')) c.q.textContent = quote(c.id, 'greet'); });
document.getElementById('anim').onchange = build;
document.getElementById('stone').onchange = (e) => chars.forEach((c) => c.setStone(e.target.value));
const ls = document.getElementById('lang');
ls.value = getLang();
ls.onchange = async () => { await setLang(ls.value); build(); };
if (!qs.get('gx')) {
  addEventListener('pointermove', (e) => {
    for (const c of chars) {
      const r = c.el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2);
      const y = (e.clientY - (r.top + r.height * 0.3)) / (innerHeight / 2);
      c.lookAt(x, y);
    }
  });
}
build();
window.__chars = chars;
window.__ready = true;

// Grandmaster Go – film sequences (cinematics).
//
// Each sequence renders into a caller-supplied, positioned root element,
// plays a scripted "film" (letterbox bars, camera moves on layered DOM/SVG,
// subtitles, animated masters, particles) and cleans up completely when it
// finishes or is skipped (Esc / Enter / Space / click / tap).
// With animations off (or prefers-reduced-motion) a short still card is shown.

import { t as tI18n, tList as tListI18n } from './i18n.js';
import { MASTERS, masterById, createCharacter, quote, sealFontFamily } from './characters.js';
import { createBackdrop } from './cinema-backdrop.js';
import { dragonFlight } from './cinema-dragon.js';
import { smooth } from './characters-kit.js';

const SKIP = Symbol('skip');
const NS = 'http://www.w3.org/2000/svg';

function h(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function svgEl(markup, cls, viewBox = '0 0 1600 900', par = 'xMidYMid meet') {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', viewBox);
  s.setAttribute('preserveAspectRatio', par);
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = markup;
  return s;
}
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const anim = (el, frames, o) => (el && el.animate ? el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.2,.8,.2,1)', ...o }) : null);

/** Creates the scene scaffold and the timing / skip machinery. */
function scene(root, ctx) {
  const T = ctx.t || tI18n;
  const TL = ctx.tList || tListI18n;
  root.textContent = '';
  root.classList.add('gm-cine-root');
  const wrap = h('div', 'gm-cine', root);
  const bg = h('div', 'gm-cine__bg', wrap);
  const stage = h('div', 'gm-cine__stage', wrap);
  const fx = h('div', 'gm-cine__fx', wrap);
  const over = h('div', 'gm-cine__over', wrap);
  const barT = h('div', 'gm-cine__bar gm-cine__bar--top', wrap);
  const barB = h('div', 'gm-cine__bar gm-cine__bar--bottom', wrap);
  const sub = h('div', 'gm-cine__sub', wrap);
  const skipHint = h('div', 'gm-cine__skip', wrap, T('cinema.skip'));
  if (ctx.scenery) wrap.classList.add('gm-cine--scenery');
  let skipped = false;
  let skipRes;
  const skipP = new Promise((r) => { skipRes = r; });
  skipP.catch(() => {});
  const chars = new Set();
  const frames = new Set();
  let raf = 0;
  const t0 = performance.now();
  const loop = (now) => {
    raf = 0;
    for (const f of frames) f((now - t0) / 1000);
    if (frames.size && !skipped) raf = requestAnimationFrame(loop);
  };
  const skip = () => {
    if (skipped) return;
    skipped = true;
    skipRes();
  };
  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      e.stopPropagation();
      skip();
    }
  };
  const onPtr = (e) => { e.preventDefault(); skip(); };
  // Ignore the very input that started the film.
  const armT = setTimeout(() => {
    window.addEventListener('keydown', onKey, true);
    wrap.addEventListener('pointerdown', onPtr);
  }, 250);
  requestAnimationFrame(() => { barT.classList.add('is-in'); barB.classList.add('is-in'); });

  const S = {
    T, TL, wrap, bg, stage, fx, over, sub,
    get skipped() { return skipped; },
    wait(ms) {
      if (skipped) return Promise.reject(SKIP);
      return new Promise((res, rej) => {
        const id = setTimeout(res, ms);
        skipP.then(() => { clearTimeout(id); rej(SKIP); });
      });
    },
    race(p) { return skipped ? Promise.reject(SKIP) : Promise.race([p, skipP.then(() => { throw SKIP; })]); },
    sfx(name) { try { ctx.audio?.sfx?.(name); } catch (e) { console.warn(e); } },
    music(track) { try { ctx.audio?.playMusic?.(track); } catch (e) { console.warn(e); } },
    say(text, ms) {
      sub.textContent = text || '';
      sub.classList.remove('is-in');
      void sub.offsetWidth;
      if (text) sub.classList.add('is-in');
      if (ms) {
        const cur = text;
        setTimeout(() => { if (sub.textContent === cur) sub.classList.remove('is-in'); }, ms);
      }
    },
    async backdrop(id) {
      if (ctx.scenery) {
        try { await Promise.race([Promise.resolve(ctx.scenery.set(id)), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { console.warn(e); }
        return;
      }
      const old = [...bg.children];
      const b = createBackdrop(id);
      bg.appendChild(b);
      anim(b, [{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900 });
      anim(b, [{ transform: 'scale(1) translateX(0)' }, { transform: 'scale(1.06) translateX(-1.5%)' }], { duration: 9000, delay: 900, easing: 'linear' });
      setTimeout(() => old.forEach((o) => o.remove()), 950);
    },
    pulse(kind) { try { ctx.scenery?.pulse?.(kind); } catch (e) { /* optional */ } },
    char(id, opts = {}) {
      const c = createCharacter(id, { view: 'full', animations: true, ...opts });
      chars.add(c);
      return c;
    },
    drop(c) { chars.delete(c); c.destroy(); },
    frame(fn) { frames.add(fn); if (!raf) raf = requestAnimationFrame(loop); return () => frames.delete(fn); },
    async finish() {
      clearTimeout(armT);
      window.removeEventListener('keydown', onKey, true);
      wrap.removeEventListener('pointerdown', onPtr);
      skipHint.remove();
      sub.classList.remove('is-in');
      const fade = anim(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: skipped ? 280 : 600, easing: 'ease-in' });
      try { if (fade) await fade.finished; } catch { /* cancelled */ }
      frames.clear();
      if (raf) cancelAnimationFrame(raf);
      for (const c of chars) c.destroy();
      chars.clear();
      root.textContent = '';
      root.classList.remove('gm-cine-root');
    },
  };
  return S;
}

async function run(root, ctx, body, still) {
  ctx = ctx || {};
  if (!root) return;
  if (ctx.animations === false || reduced()) { await stillCard(root, ctx, still); return; }
  const S = scene(root, ctx);
  try {
    await body(S);
  } catch (e) {
    if (e !== SKIP) console.error(e);
  }
  await S.finish();
}

/** Beautiful still card used when animations are off. */
async function stillCard(root, ctx, o) {
  const T = ctx.t || tI18n;
  root.textContent = '';
  root.classList.add('gm-cine-root');
  const wrap = h('div', 'gm-cine gm-cine--still', root);
  if (ctx.scenery) {
    wrap.classList.add('gm-cine--scenery');
    try { await Promise.race([Promise.resolve(ctx.scenery.set(o.scenario || 'dragon')), new Promise((r) => setTimeout(r, 800))]); } catch { /* ignore */ }
  } else {
    h('div', 'gm-cine__bg', wrap).appendChild(createBackdrop(o.scenario || 'intro'));
  }
  if (o.master) {
    const hero = h('div', 'gm-cine__hero gm-cine__hero--still', wrap);
    const c = createCharacter(o.master, { view: 'full', animations: false });
    if (o.expr) c.setExpression(o.expr);
    hero.appendChild(c.el);
    wrap._char = c;
  }
  const card = h('div', 'gm-cine__card', wrap);
  if (o.glyph) {
    const g = h('div', 'gm-cine__glyph', card, o.glyph);
    if (o.glyphFont) g.dataset.font = o.glyphFont;
  }
  h('div', `gm-cine__title${o.gold ? ' gm-cine__gold' : ''}`, card, o.title);
  if (o.line) h('div', 'gm-cine__line', card, o.line);
  if (o.line2) h('div', 'gm-cine__line', card, o.line2);
  h('div', 'gm-cine__skip gm-cine__skip--still', wrap, T('cinema.continue'));
  await new Promise((res) => {
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(id);
      window.removeEventListener('keydown', onKey, true);
      wrap.removeEventListener('pointerdown', end);
      res();
    };
    const onKey = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } };
    const id = setTimeout(end, 1600);
    setTimeout(() => { window.addEventListener('keydown', onKey, true); wrap.addEventListener('pointerdown', end); }, 200);
  });
  wrap._char?.destroy();
  root.textContent = '';
  root.classList.remove('gm-cine-root');
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------
function sealEl(m, parent, cls = '') {
  const s = h('div', `gm-cine__seal ${cls}`, parent);
  const g = h('span', '', s, m.seal);
  g.dataset.font = m.sealFont;
  return s;
}

function nameCard(S, m, parent) {
  const card = h('div', 'gm-cine__namecard', parent);
  card.style.setProperty('--mc', m.color);
  sealEl(m, card);
  h('div', 'gm-cine__name', card, S.T(`characters.${m.id}.name`));
  h('div', 'gm-cine__mtitle', card, S.T(`characters.${m.id}.title`));
  h('div', 'gm-cine__level', card, S.T(`characters.ui.levels.${m.difficulty}`));
  return card;
}

function heroBox(S, id, cls = '') {
  const box = h('div', `gm-cine__hero ${cls}`, S.stage);
  const c = S.char(id);
  box.appendChild(c.el);
  return { box, c };
}

/** Falling petals / rising lanterns / fireworks. */
function particles(S, kind, count = 40) {
  const layer = h('div', `gm-cine__particles gm-cine__particles--${kind}`, S.fx);
  if (kind === 'fireworks') {
    const burst = () => {
      if (S.skipped || !layer.isConnected) return;
      const x = 15 + Math.random() * 70;
      const y = 12 + Math.random() * 40;
      const hue = [42, 0, 160, 200, 320][Math.floor(Math.random() * 5)];
      const b = h('div', 'gm-cine__burst', layer);
      b.style.left = `${x}%`;
      b.style.top = `${y}%`;
      b.style.setProperty('--hue', hue);
      for (let i = 0; i < 28; i++) {
        const d = h('i', '', b);
        const a = (i / 28) * Math.PI * 2;
        const r = 14 + Math.random() * 10;
        anim(d, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}vmin, ${Math.sin(a) * r + 3}vmin) scale(0.3)`, opacity: 0 }], { duration: 1400 + Math.random() * 500, easing: 'cubic-bezier(.1,.7,.3,1)' });
      }
      S.sfx('firework');
      setTimeout(() => b.remove(), 2100);
      setTimeout(burst, 500 + Math.random() * 700);
    };
    burst();
    return layer;
  }
  for (let i = 0; i < count; i++) {
    const e = h('i', 'gm-cine__p', layer);
    e.style.setProperty('--x', `${Math.random() * 100}%`);
    e.style.setProperty('--d', `${(kind === 'lanterns' ? 7 : 5) + Math.random() * 5}s`);
    e.style.setProperty('--delay', `${-Math.random() * 8}s`);
    e.style.setProperty('--s', (0.5 + Math.random() * 0.9).toFixed(2));
    e.style.setProperty('--sway', `${(Math.random() * 12 - 6).toFixed(1)}vw`);
    e.style.setProperty('--r', `${Math.floor(Math.random() * 720 - 360)}deg`);
  }
  return layer;
}

const PARTICLE = { garden: 'petals', korean: 'petals', castle: 'petals', chinese: 'lanterns', japanese: 'lanterns', dragon: 'fireworks' };

function goldTitle(parent, text, cls = '') {
  return h('div', `gm-cine__big gm-cine__gold ${cls}`, parent, text);
}

function flash(S, color = '#fff', ms = 500) {
  const f = h('div', 'gm-cine__flash', S.over);
  f.style.background = color;
  anim(f, [{ opacity: 0.95 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  setTimeout(() => f.remove(), ms + 50);
}

function inkWipe(S) {
  const w = svgEl(`<path d="M-100 450C200 120 400 760 700 380C900 120 1100 700 1400 300C1500 200 1700 300 1700 300V1000H-100Z" fill="#0a0806"/>`, 'gm-cine__wipe', '0 0 1600 900', 'none');
  S.over.appendChild(w);
  anim(w, [{ transform: 'translateY(110%)' }, { transform: 'translateY(-10%)' }, { transform: 'translateY(-120%)' }], { duration: 900, easing: 'ease-in-out' });
  setTimeout(() => w.remove(), 950);
}

function stoneSvg(color = 'black') {
  const g = color === 'white'
    ? '<stop offset="0" stop-color="#fff"/><stop offset="0.7" stop-color="#e8e2d6"/><stop offset="1" stop-color="#a8a090"/>'
    : '<stop offset="0" stop-color="#777b82"/><stop offset="0.35" stop-color="#2a2c30"/><stop offset="1" stop-color="#030304"/>';
  return `<defs><radialGradient id="gmcs-${color}" cx="0.36" cy="0.3" r="0.75">${g}</radialGradient></defs><ellipse cx="4" cy="8" rx="46" ry="30" fill="#000" opacity="0.4"/><circle r="46" fill="url(#gmcs-${color})"/><ellipse cx="-14" cy="-18" rx="14" ry="8" fill="#fff" opacity="0.35"/>`;
}

// ---------------------------------------------------------------------------
// Sequences
// ---------------------------------------------------------------------------

/**
 * Opening film (~25 s).
 * @param {HTMLElement} root positioned element covering the screen
 * @param {{t?:Function,tList?:Function,audio?:object,scenery?:object,animations?:boolean}} ctx
 * @returns {Promise<void>}
 */
export function playIntro(root, ctx = {}) {
  return run(root, ctx, async (S) => {
    S.wrap.classList.add('gm-cine--black');
    S.music('intro');
    // ---- a single stone on a dark board ----
    const board = svgEl(`
      <g stroke="#e8c478" stroke-width="2" opacity="0.35">${Array.from({ length: 9 }, (_, i) => `<path d="M${400 + i * 100} 50V850M400 ${50 + i * 100}H1200"/>`).join('')}</g>
      <circle cx="800" cy="450" r="7" fill="#e8c478" opacity="0.5"/>
      <g class="gm-cine__stone" transform="translate(800 450)">${stoneSvg('black')}</g>
      <circle class="gm-cine__ripple" cx="800" cy="450" r="50" fill="none" stroke="#e8c478" stroke-width="3"/>`, 'gm-cine__layer gm-cine__board');
    S.stage.appendChild(board);
    anim(board, [{ opacity: 0, transform: 'scale(1.3) rotate(-4deg)' }, { opacity: 1, transform: 'scale(1.15) rotate(0deg)' }], { duration: 1600 });
    const stone = board.querySelector('.gm-cine__stone');
    stone.style.opacity = '0';
    await S.wait(700);
    anim(stone, [{ opacity: 0, transform: 'translate(800px,450px) scale(1.8)' }, { opacity: 1, transform: 'translate(800px,450px) scale(1)' }], { duration: 260, easing: 'cubic-bezier(.5,0,.9,.5)' });
    await S.wait(260);
    S.sfx('stone');
    anim(board.querySelector('.gm-cine__ripple'), [{ r: 50, opacity: 0.9 }, { r: 400, opacity: 0 }], { duration: 1200, easing: 'ease-out' });
    S.say(S.TL('cinema.intro.lines')[0] || '', 2800);
    await S.wait(900);

    // ---- ink drop blooms on paper; the kanji 碁 is painted ----
    const paper = h('div', 'gm-cine__paper', S.stage);
    anim(paper, [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(120% at 50% 50%)' }], { duration: 1100, easing: 'cubic-bezier(.6,0,.3,1)' });
    const blobD = smooth(Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2;
      const r = 300 + Math.sin(i * 2.7) * 40 + Math.cos(i * 1.3) * 30;
      return [800 + Math.cos(a) * r, 450 + Math.sin(a) * r * 0.9];
    }), true);
    const splat = Array.from({ length: 26 }, (_, i) => {
      const a = i * 2.39;
      const r = 230 + (i * 37) % 200;
      return `<circle class="gm-cine__splat" cx="${(800 + Math.cos(a) * r).toFixed(0)}" cy="${(450 + Math.sin(a) * r * 0.8).toFixed(0)}" r="${3 + (i * 7) % 12}" fill="#120d0a"/>`;
    }).join('');
    const ink = svgEl(`
      <defs>
        <radialGradient id="gmc-wash"><stop offset="0" stop-color="#2a2420" stop-opacity="0.55"/><stop offset="0.7" stop-color="#3a322a" stop-opacity="0.25"/><stop offset="1" stop-color="#3a322a" stop-opacity="0"/></radialGradient>
        <mask id="gmc-brush"><path class="gm-cine__brushpath" d="M560 210L1040 220L580 350L1050 340L560 470L1060 470L570 600L1040 610L620 720L1000 730" fill="none" stroke="#fff" stroke-width="150" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></mask>
      </defs>
      <path class="gm-cine__wash" d="${blobD}" fill="url(#gmc-wash)"/>
      <g mask="url(#gmc-brush)"><text x="800" y="640" text-anchor="middle" font-family="Brush JP" font-size="560" fill="#120d0a">碁</text></g>
      <g class="gm-cine__splats">${splat}</g>
      <g class="gm-cine__hanko" transform="translate(1120 690)"><rect x="-58" y="-58" width="116" height="116" rx="10" fill="#c8372d"/><rect x="-50" y="-50" width="100" height="100" rx="6" fill="none" stroke="#f3e9d2" stroke-width="4"/><text x="0" y="-6" text-anchor="middle" font-family="Brush JP" font-size="46" fill="#f3e9d2">名</text><text x="0" y="40" text-anchor="middle" font-family="Brush JP" font-size="46" fill="#f3e9d2">人</text></g>`, 'gm-cine__layer gm-cine__ink');
    paper.appendChild(ink);
    anim(ink.querySelector('.gm-cine__wash'), [{ transform: 'scale(0.05)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 1600, easing: 'cubic-bezier(.1,.8,.3,1)' });
    ink.querySelector('.gm-cine__wash').style.transformOrigin = '800px 450px';
    await S.wait(500);
    S.sfx('brush');
    anim(ink.querySelector('.gm-cine__brushpath'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1900, easing: 'cubic-bezier(.5,.1,.5,1)' });
    ink.querySelectorAll('.gm-cine__splat').forEach((c, i) => {
      c.style.transformOrigin = `${c.getAttribute('cx')}px ${c.getAttribute('cy')}px`;
      c.style.opacity = '0';
      anim(c, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 0.9 }], { duration: 260, delay: 900 + i * 40 });
    });
    S.say(S.TL('cinema.intro.lines')[1] || '', 3000);
    await S.wait(2100);
    const hanko = ink.querySelector('.gm-cine__hanko');
    anim(hanko, [{ opacity: 0, transform: 'translate(1120px,690px) scale(2.4) rotate(-12deg)' }, { opacity: 1, transform: 'translate(1120px,690px) scale(1) rotate(-4deg)' }], { duration: 300, easing: 'cubic-bezier(.6,0,.9,.6)' });
    await S.wait(300);
    S.sfx('drum');
    anim(S.stage, [{ transform: 'translate(0,0)' }, { transform: 'translate(6px,-4px)' }, { transform: 'translate(-4px,3px)' }, { transform: 'translate(0,0)' }], { duration: 260 });
    await S.wait(500);

    // ---- title ----
    anim(ink, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-14%) scale(0.62)' }], { duration: 1200 });
    const title = h('div', 'gm-cine__titleblock', S.stage);
    goldTitle(title, S.T('cinema.intro.title'), 'gm-cine__big--logo');
    h('div', 'gm-cine__tagline', title, S.T('cinema.intro.tagline'));
    anim(title, [{ opacity: 0, transform: 'translateY(3vh) scale(.94)', letterSpacing: '0.6em' }, { opacity: 1, transform: 'translateY(0) scale(1)', letterSpacing: '0.12em' }], { duration: 1600, delay: 300 });
    await S.wait(500);
    S.sfx('gong');
    await S.wait(2600);

    // ---- the six masters ----
    inkWipe(S);
    await S.wait(450);
    paper.remove();
    board.remove();
    title.remove();
    S.wrap.classList.remove('gm-cine--black');
    const lines = S.TL('cinema.intro.lines');
    let li = 2;
    for (let i = 0; i < MASTERS.length; i++) {
      const m = MASTERS[i];
      S.backdrop(m.scenario);
      if (i % 2 === 0 && lines[li]) S.say(lines[li++], 3600);
      const right = i % 2 === 0;
      const { box, c } = heroBox(S, m.id, right ? 'gm-cine__hero--right' : 'gm-cine__hero--left');
      if (m.id === 'kage' || m.id === 'ryujin') c.setExpression('angry'); else if (m.id === 'wei') c.setExpression('smug'); else c.setExpression('happy');
      anim(box, [{ opacity: 0, transform: `translateX(${right ? 18 : -18}vw) scale(1.05)` }, { opacity: 1, transform: 'translateX(0) scale(1)', offset: 0.25 }, { opacity: 1, transform: 'translateX(0) scale(1.07)' }], { duration: 1950, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const card = nameCard(S, m, S.stage);
      card.classList.add(right ? 'gm-cine__namecard--left' : 'gm-cine__namecard--right');
      anim(card, [{ opacity: 0, transform: `translateX(${right ? -6 : 6}vw)` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 600, delay: 200 });
      S.sfx('whoosh');
      await S.wait(1900);
      flash(S, m.color, 300);
      box.remove();
      card.remove();
      S.drop(c);
    }

    // ---- the Dragon Sage's eyes open in darkness ----
    S.wrap.classList.add('gm-cine--black');
    S.backdrop('dragon');
    const eyes = svgEl(`
      <defs><radialGradient id="gmc-eglow"><stop offset="0" stop-color="#ffd84a" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ff9a00" stop-opacity="0.25"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
      <radialGradient id="gmc-eiris" cx="0.5" cy="0.6"><stop offset="0" stop-color="#fffbd0"/><stop offset="0.6" stop-color="#f6c02a"/><stop offset="1" stop-color="#8a4a00"/></radialGradient></defs>
      ${[560, 1040].map((x, i) => `<g class="gm-cine__eye" transform="translate(${x} 450) scale(${i ? -1 : 1} 1)">
        <ellipse rx="230" ry="130" fill="url(#gmc-eglow)"/>
        <g class="gm-cine__lid"><path d="M-150 10C-90 -70 60 -90 150 -40C90 50 -60 70 -150 10Z" fill="url(#gmc-eiris)" stroke="#1a0a00" stroke-width="8"/>
        <ellipse cx="10" cy="-10" rx="14" ry="56" fill="#120600"/><ellipse cx="-30" cy="-34" rx="16" ry="9" fill="#fff" opacity="0.8"/></g></g>`).join('')}`, 'gm-cine__layer gm-cine__eyes');
    S.stage.appendChild(eyes);
    eyes.querySelectorAll('.gm-cine__lid').forEach((l) => anim(l, [{ transform: 'scaleY(0.02)' }, { transform: 'scaleY(0.02)', offset: 0.3 }, { transform: 'scaleY(1)' }], { duration: 1400, easing: 'cubic-bezier(.7,0,.2,1)' }));
    S.say(lines[li] || '', 2600);
    await S.wait(900);
    S.sfx('thunder');
    S.pulse('thunder');
    flash(S, '#dff6ff', 700);
    anim(eyes, [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }], { duration: 2400, easing: 'ease-in' });
    await S.wait(1800);
    eyes.remove();

    // ---- title card ----
    const card = h('div', 'gm-cine__titleblock gm-cine__titleblock--final', S.stage);
    h('div', 'gm-cine__kanji', card, '碁');
    goldTitle(card, S.T('cinema.intro.title'), 'gm-cine__big--logo');
    h('div', 'gm-cine__tagline', card, S.T('cinema.intro.tagline'));
    h('div', 'gm-cine__press', card, S.T('cinema.intro.press'));
    anim(card, [{ opacity: 0, transform: 'scale(1.1)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1200 });
    S.sfx('gong');
    await S.wait(3000);
  }, { scenario: 'intro', title: (ctx.t || tI18n)('cinema.intro.title'), line: (ctx.t || tI18n)('cinema.intro.tagline'), glyph: '碁', glyphFont: 'jp', gold: true });
}

/**
 * Pre-game film (~7 s): the master enters, bows, greets; "Begin!".
 * @param {HTMLElement} root
 * @param {string} masterId
 * @param {object} ctx
 */
export function playMatchIntro(root, masterId, ctx = {}) {
  const m = masterById(masterId) || MASTERS[0];
  const T = ctx.t || tI18n;
  return run(root, ctx, async (S) => {
    S.backdrop(m.scenario);
    S.music(m.music);
    S.wrap.style.setProperty('--mc', m.color);
    const vig = h('div', 'gm-cine__vignette', S.fx);
    vig.style.opacity = '1';
    const { box, c } = heroBox(S, m.id, 'gm-cine__hero--right gm-cine__hero--match');
    anim(S.stage, [{ transform: 'scale(1.12) translateX(-2%)' }, { transform: 'scale(1) translateX(0)' }], { duration: 6500, easing: 'cubic-bezier(.3,.1,.3,1)' });
    c.lookAt(-0.3, 0);
    await S.race(c.act('enter'));
    S.sfx('gong');
    await S.race(c.act('bow'));
    const card = nameCard(S, m, S.stage);
    card.classList.add('gm-cine__namecard--left', 'gm-cine__namecard--scroll');
    anim(card, [{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0)' }], { duration: 700, easing: 'ease-out' });
    const seal = card.querySelector('.gm-cine__seal');
    anim(seal, [{ opacity: 0, transform: 'scale(2.2) rotate(-14deg)' }, { opacity: 0, transform: 'scale(2.2) rotate(-14deg)', offset: 0.6 }, { opacity: 1, transform: 'scale(1) rotate(-4deg)' }], { duration: 950, easing: 'cubic-bezier(.6,0,.9,.6)' });
    await S.wait(950);
    S.sfx('drum');
    c.setExpression(m.id === 'kage' ? 'neutral' : m.id === 'ryujin' ? 'smug' : 'happy');
    c.lookAt(0, 0);
    S.say(`${T(`characters.${m.id}.name`)}: “${quote(m.id, 'greet')}”`);
    c.talk(2200);
    await S.wait(2400);
    S.say('');
    const begin = goldTitle(S.over, T('cinema.match.begin'), 'gm-cine__big--begin');
    anim(begin, [{ opacity: 0, transform: 'scale(2.4)', filter: 'blur(8px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' , offset: 0.3 }, { opacity: 1, transform: 'scale(1.06)' }], { duration: 1300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    S.sfx('gong');
    c.act('nod');
    await S.wait(1300);
    void box;
  }, { scenario: m.scenario, master: m.id, title: T(`characters.${m.id}.name`), line: T(`characters.${m.id}.title`), line2: T('cinema.match.begin'), glyph: m.seal, glyphFont: m.sealFont });
}

function fmtMargin(T, key, margin) {
  if (margin == null || margin === '') return '';
  if (typeof margin === 'number' && Number.isFinite(margin)) return T(`${key}.margin`, { margin });
  if (String(margin).toUpperCase().startsWith('R')) return T(`${key}.resign`);
  return T(`${key}.margin`, { margin });
}

/**
 * The player beat the master.
 * @param {HTMLElement} root
 * @param {string} masterId
 * @param {object} ctx
 * @param {{margin?:number|string, score?:number, rank?:number}} info
 */
export function playVictory(root, masterId, ctx = {}, info = {}) {
  const m = masterById(masterId) || MASTERS[0];
  const T = ctx.t || tI18n;
  return run(root, ctx, async (S) => {
    S.backdrop(m.scenario);
    S.music('victory');
    const { c } = heroBox(S, m.id, 'gm-cine__hero--left gm-cine__hero--victory');
    anim(S.stage, [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], { duration: 8000, easing: 'linear' });
    c.act('defeat');
    S.say(`${T(`characters.${m.id}.name`)}: “${quote(m.id, 'lose')}”`);
    c.talk(2000);
    await S.wait(1300);
    particles(S, PARTICLE[m.scenario] || 'petals', 46);
    S.sfx('fanfare');
    S.pulse('win');
    const block = h('div', 'gm-cine__result gm-cine__result--victory', S.over);
    const big = goldTitle(block, T('cinema.victory.title'), 'gm-cine__big--result');
    anim(big, [{ opacity: 0, transform: 'translateY(-8vh) scale(1.4)', letterSpacing: '0.5em' }, { opacity: 1, transform: 'translateY(0) scale(1)', letterSpacing: '0.12em' }], { duration: 900, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    const sub = h('div', 'gm-cine__resline', block);
    const scoreLine = h('div', 'gm-cine__resline gm-cine__resline--score', block);
    if (info.rank) h('div', 'gm-cine__rank', block, T('cinema.victory.rank', { rank: info.rank }));
    // count-up
    const target = typeof info.margin === 'number' ? info.margin : null;
    const score = typeof info.score === 'number' ? info.score : null;
    const t0 = performance.now();
    const stop = S.frame(() => {
      const k = Math.min(1, (performance.now() - t0) / 1600);
      const e = 1 - (1 - k) ** 3;
      sub.textContent = target != null ? T('cinema.victory.margin', { margin: Math.round(target * e * 2) / 2 }) : fmtMargin(T, 'cinema.victory', info.margin);
      if (score != null) scoreLine.textContent = T('cinema.victory.score', { score: Math.round(score * e) });
      if (k >= 1) stop();
    });
    await S.wait(1100);
    await S.race(c.act('bow'));
    c.setExpression('happy');
    await S.wait(2600);
  }, { scenario: m.scenario, master: m.id, expr: 'sad', title: T('cinema.victory.title'), gold: true, line: fmtMargin(T, 'cinema.victory', info.margin), line2: info.rank ? T('cinema.victory.rank', { rank: info.rank }) : (info.score != null ? T('cinema.victory.score', { score: info.score }) : ''), glyph: '勝', glyphFont: 'jp' });
}

/**
 * The master won.
 * @param {HTMLElement} root
 * @param {string} masterId
 * @param {object} ctx
 * @param {{margin?:number|string}} info
 */
export function playDefeat(root, masterId, ctx = {}, info = {}) {
  const m = masterById(masterId) || MASTERS[0];
  const T = ctx.t || tI18n;
  const TL = ctx.tList || tListI18n;
  const enc = TL('cinema.defeat.encourage');
  const line = enc[Math.floor(Math.random() * enc.length)] || '';
  return run(root, ctx, async (S) => {
    S.backdrop(m.scenario);
    S.music('defeat');
    S.sfx('sting-defeat');
    S.pulse('lose');
    const { c } = heroBox(S, m.id, 'gm-cine__hero--right gm-cine__hero--defeat');
    anim(S.stage, [{ transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 7000, easing: 'linear' });
    c.act('victory');
    S.say(`${T(`characters.${m.id}.name`)}: “${quote(m.id, 'win')}”`);
    c.talk(2000);
    const inkV = svgEl(`<defs><radialGradient id="gmc-inkv" cx="0.5" cy="0.5" r="0.75"><stop offset="0.35" stop-color="#0a0806" stop-opacity="0"/><stop offset="0.75" stop-color="#0a0806" stop-opacity="0.85"/><stop offset="1" stop-color="#0a0806" stop-opacity="1"/></radialGradient></defs>
      <rect x="-400" y="-300" width="2400" height="1500" fill="url(#gmc-inkv)"/>
      ${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<ellipse cx="${(800 + Math.cos(a) * 820).toFixed(0)}" cy="${(450 + Math.sin(a) * 520).toFixed(0)}" rx="${180 + (i % 3) * 60}" ry="${120 + (i % 4) * 30}" fill="#0a0806"/>`; }).join('')}`, 'gm-cine__inkv', '0 0 1600 900', 'xMidYMid slice');
    S.fx.appendChild(inkV);
    anim(inkV, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 3200, easing: 'cubic-bezier(.3,0,.2,1)' });
    await S.wait(1500);
    c.act('laugh');
    const block = h('div', 'gm-cine__result gm-cine__result--defeat', S.over);
    const k = h('div', 'gm-cine__kanji gm-cine__kanji--defeat', block, '負');
    anim(k, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)', transform: 'scale(1.1)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0)', transform: 'scale(1)' }], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' });
    S.sfx('brush');
    await S.wait(500);
    const title = h('div', 'gm-cine__big gm-cine__big--defeat', block, T('cinema.defeat.title'));
    anim(title, [{ opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, letterSpacing: '0.18em' }], { duration: 900 });
    const ml = fmtMargin(T, 'cinema.defeat', info.margin);
    if (ml) h('div', 'gm-cine__resline', block, ml);
    await S.wait(1200);
    const e = h('div', 'gm-cine__encourage', block, line);
    anim(e, [{ opacity: 0, transform: 'translateY(1vh)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 800 });
    S.say('');
    await S.wait(2600);
  }, { scenario: m.scenario, master: m.id, expr: 'smug', title: T('cinema.defeat.title'), line: fmtMargin(T, 'cinema.defeat', info.margin), line2: line, glyph: '負', glyphFont: 'jp' });
}

/**
 * Campaign completed: all masters bow, Ryūjin becomes a dragon, the title
 * "Grandmaster" is bestowed with a seal (~20 s).
 * @param {HTMLElement} root
 * @param {object} ctx
 */
export function playFinale(root, ctx = {}) {
  const T = ctx.t || tI18n;
  return run(root, ctx, async (S) => {
    S.backdrop('dragon');
    S.music('victory');
    const lines = S.TL('cinema.finale.lines');
    const row = h('div', 'gm-cine__row', S.stage);
    const cs = MASTERS.map((m) => {
      const cell = h('div', 'gm-cine__rowcell', row);
      const c = S.char(m.id);
      cell.appendChild(c.el);
      c.setExpression(m.id === 'kage' ? 'neutral' : 'happy');
      return { m, c, cell };
    });
    anim(row, [{ opacity: 0, transform: 'translateY(6vh)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 1200 });
    anim(S.stage, [{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 9000, easing: 'cubic-bezier(.3,.1,.3,1)' });
    S.say(lines[0] || '', 3800);
    await S.wait(1400);
    for (const { c } of cs) {
      c.act('bow');
      S.sfx('bell');
      await S.wait(520);
    }
    S.say(lines[1] || '', 3600);
    await S.wait(1600);
    // Ryūjin transforms
    const ry = cs[cs.length - 1];
    ry.c.setExpression('smug');
    ry.c.talk(1400);
    S.say(`${T('characters.ryujin.name')}: “${lines[2] || ''}”`);
    const glow = h('div', 'gm-cine__glow', ry.cell);
    anim(glow, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1.4)' }], { duration: 1600, easing: 'ease-in' });
    await S.wait(1600);
    S.sfx('thunder');
    S.pulse('thunder');
    flash(S, '#e8fbff', 900);
    anim(ry.cell, [{ opacity: 1, filter: 'brightness(3)' }, { opacity: 0, filter: 'brightness(5)' }], { duration: 400 });
    anim(row, [{ opacity: 1 }, { opacity: 0.35 }], { duration: 1200 });
    const fl = dragonFlight({ duration: 6.5, y: 330, amp: 150 });
    S.fx.appendChild(fl.el);
    const t0 = performance.now();
    S.frame(() => fl.frame((performance.now() - t0) / 1000));
    S.sfx('whoosh');
    S.say(lines[3] || '', 4000);
    await S.wait(4200);
    // the title is bestowed
    const block = h('div', 'gm-cine__result gm-cine__result--finale', S.over);
    h('div', 'gm-cine__kanji gm-cine__kanji--gold', block, '名人');
    const big = goldTitle(block, T('cinema.finale.title'), 'gm-cine__big--result');
    h('div', 'gm-cine__resline', block, T('cinema.finale.subtitle'));
    anim(block, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1200 });
    void big;
    const seal = h('div', 'gm-cine__seal gm-cine__seal--big', block);
    h('span', '', seal, '龍').dataset.font = 'jp';
    anim(seal, [{ opacity: 0, transform: 'scale(2.6) rotate(-18deg)' }, { opacity: 0, transform: 'scale(2.6) rotate(-18deg)', offset: 0.55 }, { opacity: 1, transform: 'scale(1) rotate(-6deg)' }], { duration: 1500, easing: 'cubic-bezier(.6,0,.9,.6)' });
    await S.wait(1500);
    S.sfx('drum');
    S.sfx('fanfare');
    particles(S, 'fireworks');
    S.say(lines[4] || '', 4000);
    await S.wait(4500);
  }, { scenario: 'dragon', title: T('cinema.finale.title'), gold: true, line: T('cinema.finale.subtitle'), glyph: '名人', glyphFont: 'jp' });
}

export { sealFontFamily };

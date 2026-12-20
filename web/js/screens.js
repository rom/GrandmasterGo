// Menus, dialogs and panels. Every function builds DOM with dom.js and
// returns the root element; the App mounts it.

import { el, clear, stoneIcon, formatDate, svg, flagIcon } from './dom.js';
import { t, tList, getLang, LANGUAGES } from './i18n.js';
import { ACTIONS } from './store.js';
import { keyLabel } from './input.js';

export const SIZES = [5, 7, 9, 11, 13, 15, 17, 19, 21, 25];
export const DIFFICULTIES = ['super-easy', 'easy', 'normal', 'hard', 'super-hard', 'insane'];
export const SCENARIO_IDS = ['garden', 'korean', 'castle', 'chinese', 'japanese', 'dragon'];
export const THEMES = ['lacquer', 'ink', 'jade', 'sakura', 'night', 'contrast'];
export const WOODS = ['kaya', 'shin-kaya', 'katsura', 'bamboo', 'ebony', 'jade'];
export const STONES = ['classic', 'yunzi', 'jade', 'glass', 'ink'];

// ---------------------------------------------------------------- controls

export function row(label, ctl, hint) {
  return el('div', { class: 'row' },
    el('div', { class: 'row-label' }, label, hint ? el('small', { class: 'row-hint' }, hint) : null),
    el('div', { class: 'row-ctl' }, ctl));
}

export function seg(options, value, onChange, label) {
  const wrap = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label || '' });
  const btns = [];
  for (const o of options) {
    const b = el('button', {
      type: 'button', class: 'seg-btn', role: 'radio', 'aria-checked': String(o.value === value),
      onclick: () => {
        for (const x of btns) x.setAttribute('aria-checked', String(x === b));
        onChange(o.value);
      },
    }, o.icon ? (o.icon instanceof Node ? o.icon : el('span', { class: 'seg-ico', 'aria-hidden': 'true' }, o.icon)) : null, el('span', {}, o.label));
    btns.push(b);
    wrap.appendChild(b);
  }
  wrap.setValue = (v) => { for (let i = 0; i < btns.length; i++) btns[i].setAttribute('aria-checked', String(options[i].value === v)); };
  return wrap;
}

export function select(options, value, onChange, label) {
  const s = el('select', { class: 'sel', 'aria-label': label || '', onchange: () => onChange(options[s.selectedIndex].value) });
  for (const o of options) s.appendChild(el('option', { value: String(o.value), selected: o.value === value }, o.label));
  return s;
}

export function toggle(value, onChange, label) {
  const b = el('button', {
    type: 'button', class: 'toggle', role: 'switch', 'aria-checked': String(!!value), 'aria-label': label || '',
    onclick: () => {
      const v = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(v));
      onChange(v);
    },
  }, el('span', { class: 'knob' }));
  return b;
}

export function slider(value, min, max, step, onChange, label, fmt = (v) => String(v)) {
  const out = el('output', { class: 'sl-out' }, fmt(value));
  const r = el('input', {
    type: 'range', class: 'slider', min, max, step, value, 'aria-label': label || '',
    oninput: () => { out.textContent = fmt(+r.value); onChange(+r.value); },
  });
  return el('div', { class: 'sl' }, r, out);
}

export function colorPick(value, fallback, onChange, label) {
  const inp = el('input', { type: 'color', class: 'color', value: value || fallback, 'aria-label': label || '', oninput: () => onChange(inp.value) });
  const reset = el('button', { type: 'button', class: 'mini-btn', onclick: () => { inp.value = fallback; onChange(''); } }, t('ui.settings.reset'));
  return el('div', { class: 'color-row' }, inp, reset);
}

export function btn(label, onClick, { cls = '', icon = null, primary = false, id } = {}) {
  return el('button', { type: 'button', class: ['btn', primary && 'primary', cls], id, onclick: onClick },
    icon ? el('span', { class: 'btn-ico', 'aria-hidden': 'true' }, icon) : null, el('span', { class: 'btn-lbl' }, label));
}

/** Tabs: [{id, label, build: () => Node}] */
export function tabs(list, initial, onSwitch) {
  const bar = el('div', { class: 'tabs', role: 'tablist' });
  const body = el('div', { class: 'tab-body', role: 'tabpanel' });
  const buttons = {};
  const show = (id) => {
    for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-selected', String(k === id));
    clear(body).appendChild(list.find((x) => x.id === id).build());
    body.scrollTop = 0;
    onSwitch?.(id);
  };
  for (const it of list) {
    buttons[it.id] = el('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': 'false', onclick: () => show(it.id) }, it.label);
    bar.appendChild(buttons[it.id]);
  }
  show(initial || list[0].id);
  return el('div', { class: 'tabbed' }, bar, body);
}

/** Dialog frame with a title, a close button and content. */
export function dialog(title, content, { onClose, wide = false, cls = '' } = {}) {
  const close = el('button', { type: 'button', class: 'dlg-close', 'aria-label': t('ui.common.close'), onclick: () => onClose?.() }, '✕');
  return el('div', { class: ['dialog', wide && 'wide', cls], role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('header', { class: 'dlg-head' }, el('h2', { class: 'dlg-title' }, title), onClose ? close : null),
    el('div', { class: 'dlg-body' }, content));
}

// ------------------------------------------------------------------- title

/** Flag buttons for switching the language in one tap (title screen, pause menu). */
export function langSwitch(app, { inline = false } = {}) {
  const cur = getLang();
  return el('div', { class: ['lang-switch', inline && 'inline'], role: 'radiogroup', 'aria-label': t('ui.settings.language') },
    LANGUAGES.map((l) => el('button', {
      type: 'button', class: ['lang-btn', l.id === cur && 'on'], role: 'radio', 'aria-checked': String(l.id === cur),
      lang: l.id, title: l.name, 'aria-label': l.name,
      onclick: () => { if (l.id !== getLang()) { app.audio?.sfx?.('select'); app.setLanguage(l.id); } },
    }, flagIcon(l.id), el('span', { class: 'lang-code' }, l.id.toUpperCase()))));
}

export function titleScreen(app) {
  const items = [];
  const saved = app.store.saved;
  if (saved) items.push(btn(t('ui.menu.continue'), () => app.resume(), { icon: '↻', primary: true }));
  items.push(
    btn(t('ui.menu.campaign'), () => app.showCampaign(), { icon: '龍', primary: !saved }),
    btn(t('ui.menu.free'), () => app.showSetup('free'), { icon: '◉' }),
    btn(t('ui.menu.local'), () => app.showSetup('local'), { icon: '⚇' }),
    btn(t('ui.menu.demo'), () => app.startDemo(), { icon: '▶' }),
    btn(t('ui.menu.top10'), () => app.showTop10(), { icon: '★' }),
    btn(t('ui.menu.settings'), () => app.showSettings(), { icon: '⚙' }),
    btn(t('ui.menu.help'), () => app.showHelp(), { icon: '?' }),
  );
  if (app.canExit) items.push(btn(app.framed ? t('ui.menu.exitArcade') : t('ui.menu.exit'), () => app.exit(), { icon: '⏏' }));
  const nav = el('nav', { class: 'menu', 'aria-label': t('ui.menu.label') }, items);
  return el('div', { class: 'screen title-screen' },
    langSwitch(app),
    el('div', { class: 'logo' },
      el('div', { class: 'logo-seal', 'aria-hidden': 'true' }, el('span', {}, '碁')),
      el('h1', { class: 'logo-title' }, el('span', { class: 'l1' }, 'Grandmaster'), el('span', { class: 'l2' }, 'Go')),
      el('p', { class: 'tagline' }, t('ui.title.tagline'))),
    nav,
    el('footer', { class: 'title-foot' },
      el('span', {}, 'v' + (app.server.version || 'dev')),
      el('span', {}, app.framed ? t('ui.title.holdEsc') : t('ui.title.keys', { help: keyLabel(app.store.get('keys').help[0]) }))));
}

// ---------------------------------------------------------------- campaign

export function campaignScreen(app) {
  const camp = app.store.campaign;
  const masters = app.masters;
  const unlocked = (i) => app.server.unlockAll || i === 0 || camp.beaten.includes(masters[i - 1].id) || camp.beaten.includes(masters[i].id);
  const grid = el('div', { class: 'masters' });
  masters.forEach((m, i) => {
    const open = unlocked(i);
    const beaten = camp.beaten.includes(m.id);
    const portrait = el('div', { class: 'm-portrait' });
    if (app.characters && open) {
      try {
        const ch = app.characters.createCharacter(m.id, { view: 'portrait', animations: app.store.get('animations') });
        portrait.appendChild(ch.el);
        app.track(ch);
      } catch (e) { console.warn(e); }
    } else {
      portrait.appendChild(el('div', { class: 'm-locked', 'aria-hidden': 'true' }, '🔒'));
    }
    const card = el('button', {
      type: 'button', class: ['master-card', beaten && 'beaten', !open && 'locked'], disabled: !open,
      dataset: { master: m.id },
      onclick: () => app.showCampaignSetup(m),
      onmouseenter: () => open && app.scenery?.set?.(m.scenario),
      onfocus: () => open && app.scenery?.set?.(m.scenario),
    },
    portrait,
    el('div', { class: 'm-meta' },
      el('div', { class: 'm-level' }, `${i + 1} · ${t('ui.difficulty.' + m.difficulty)}`),
      el('div', { class: 'm-name' }, open ? t(`characters.${m.id}.name`) : '???'),
      el('div', { class: 'm-title' }, open ? t(`characters.${m.id}.title`) : t('ui.campaign.locked')),
      el('div', { class: 'm-scn' }, open ? t(`scenery.${m.scenario}.name`) : ''),
      beaten ? el('div', { class: 'm-badge' }, '✓ ' + t('ui.campaign.beaten')) : null));
    if (m.color) card.style.setProperty('--m-color', m.color);
    grid.appendChild(card);
  });
  return el('div', { class: 'screen campaign-screen' },
    dialog(t('ui.campaign.title'), el('div', {},
      el('p', { class: 'lead' }, t('ui.campaign.intro', { n: camp.beaten.length })),
      grid), { onClose: () => app.showTitle(), wide: true, cls: 'campaign-dlg' }));
}

export function campaignSetup(app, master) {
  const s = app.store.settings;
  const opts = { size: 'master', color: s.playerColor === 'white' ? 'white' : s.playerColor, rules: s.rules };
  const bio = el('div', { class: 'cs-bio' },
    el('h3', {}, t(`characters.${master.id}.name`)),
    el('div', { class: 'cs-title' }, t(`characters.${master.id}.title`)),
    el('p', {}, t(`characters.${master.id}.bio`)),
    el('p', { class: 'cs-style' }, t(`characters.${master.id}.style`)));
  const portrait = el('div', { class: 'cs-portrait' });
  if (app.characters) {
    try {
      const ch = app.characters.createCharacter(master.id, { view: 'portrait', animations: s.animations });
      portrait.appendChild(ch.el);
      app.track(ch);
    } catch { /* ignore */ }
  }
  const form = el('div', { class: 'form' },
    row(t('ui.setup.size'), seg([
      { value: 'master', label: t('ui.setup.mastersChoice', { n: master.boardSize }) },
      { value: 9, label: '9×9' }, { value: 13, label: '13×13' }, { value: 19, label: '19×19' }], opts.size, (v) => { opts.size = v; })),
    row(t('ui.setup.color'), seg([
      { value: 'black', label: t('ui.color.black'), icon: stoneIcon(1) },
      { value: 'white', label: t('ui.color.white'), icon: stoneIcon(2) },
      { value: 'random', label: t('ui.color.random'), icon: '⚄' }], opts.color, (v) => { opts.color = v; })),
    row(t('ui.setup.rules'), select(app.ruleOrder.map((id) => ({ value: id, label: t('ui.rules.' + id + '.name') })), opts.rules, (v) => { opts.rules = v; })));
  return el('div', { class: 'screen' }, dialog(t('ui.campaign.challenge'), el('div', { class: 'cs' },
    el('div', { class: 'cs-top' }, portrait, bio),
    form,
    el('div', { class: 'dlg-actions' },
      btn(t('ui.common.back'), () => app.showCampaign()),
      btn(t('ui.campaign.begin'), () => app.startCampaign(master, opts), { primary: true, icon: '⚔' }))),
  { onClose: () => app.showCampaign(), wide: true }));
}

// ------------------------------------------------------------------- setup

export function setupScreen(app, mode) {
  const s = app.store.settings;
  const rules0 = app.presets.rules[s.rules];
  const o = {
    size: s.boardSize, rules: s.rules, komi: s.komi ?? rules0.komi, handicap: s.handicap, color: s.playerColor,
    difficulty: s.difficulty, scenario: s.scenario, custom: { ...rules0 },
    blackName: t('ui.color.black'), whiteName: t('ui.color.white'),
  };
  const komiOut = el('output', { class: 'sl-out' });
  const komiIn = el('input', { type: 'number', class: 'num', step: '0.5', min: '-50', max: '50', value: String(o.komi), 'aria-label': t('ui.setup.komi'), oninput: () => { o.komi = +komiIn.value; } });
  const hcMax = () => app.maxHandicap(o.size);
  const hcSel = el('select', { class: 'sel', 'aria-label': t('ui.setup.handicap'), onchange: () => { o.handicap = +hcSel.value; } });
  const fillHc = () => {
    clear(hcSel);
    for (let h = 0; h <= hcMax(); h++) if (h !== 1) hcSel.appendChild(el('option', { value: String(h), selected: h === o.handicap }, h === 0 ? t('ui.setup.none') : String(h)));
    if (o.handicap > hcMax()) { o.handicap = 0; hcSel.value = '0'; }
  };
  fillHc();
  const customBox = el('div', { class: 'custom-rules' });
  const fillCustom = () => {
    clear(customBox);
    if (o.rules !== 'custom') {
      customBox.appendChild(el('p', { class: 'rules-desc' }, t('ui.rules.' + o.rules + '.desc')));
      return;
    }
    customBox.append(
      row(t('ui.setup.scoring'), seg(['territory', 'area', 'stones'].map((v) => ({ value: v, label: t('ui.scoring.' + v) })), o.custom.scoring, (v) => { o.custom.scoring = v; })),
      row(t('ui.setup.ko'), seg(['simple', 'positional', 'situational'].map((v) => ({ value: v, label: t('ui.ko.' + v) })), o.custom.ko, (v) => { o.custom.ko = v; })),
      row(t('ui.setup.suicide'), toggle(o.custom.suicide, (v) => { o.custom.suicide = v; })),
      row(t('ui.setup.hcomp'), seg(['none', 'n', 'n-1'].map((v) => ({ value: v, label: t('ui.hcomp.' + v) })), o.custom.handicapComp || 'none', (v) => { o.custom.handicapComp = v; })));
  };
  fillCustom();
  const ruleOpts = [...app.ruleOrder, 'custom'].map((id) => ({ value: id, label: t('ui.rules.' + id + '.name') }));
  const opponents = app.masters.map((m) => ({ value: m.id, label: `${t('ui.difficulty.' + m.difficulty)} — ${t(`characters.${m.id}.name`)}` }));
  let opponent = (app.masters.find((m) => m.difficulty === o.difficulty) || app.masters[2]).id;
  const form = el('div', { class: 'form' });
  if (mode === 'free') {
    form.append(
      row(t('ui.setup.opponent'), select(opponents, opponent, (v) => { opponent = v; })),
      row(t('ui.setup.color'), seg([
        { value: 'black', label: t('ui.color.black'), icon: stoneIcon(1) },
        { value: 'white', label: t('ui.color.white'), icon: stoneIcon(2) },
        { value: 'random', label: t('ui.color.random'), icon: '⚄' }], o.color, (v) => { o.color = v; })));
  } else {
    const bn = el('input', { type: 'text', class: 'txt', maxlength: '16', value: o.blackName, 'aria-label': t('ui.color.black'), oninput: () => { o.blackName = bn.value; } });
    const wn = el('input', { type: 'text', class: 'txt', maxlength: '16', value: o.whiteName, 'aria-label': t('ui.color.white'), oninput: () => { o.whiteName = wn.value; } });
    form.append(row(t('ui.setup.blackName'), bn), row(t('ui.setup.whiteName'), wn));
  }
  form.append(
    row(t('ui.setup.size'), select(SIZES.map((n) => ({ value: n, label: `${n}×${n}` + ([9, 13, 19].includes(n) ? '' : ' ·') })), o.size, (v) => { o.size = v; fillHc(); })),
    row(t('ui.setup.rules'), select(ruleOpts, o.rules, (v) => {
      o.rules = v;
      if (v !== 'custom') { o.custom = { ...app.presets.rules[v] }; o.komi = o.custom.komi; komiIn.value = String(o.komi); }
      fillCustom();
    })),
    customBox,
    row(t('ui.setup.komi'), el('div', { class: 'komi' }, komiIn, komiOut)),
    row(t('ui.setup.handicap'), hcSel),
    row(t('ui.setup.scenario'), select([{ value: 'auto', label: t('ui.setup.auto') }, ...SCENARIO_IDS.map((id) => ({ value: id, label: t(`scenery.${id}.name`) }))], o.scenario, (v) => { o.scenario = v; app.scenery?.set?.(v === 'auto' ? 'garden' : v); })),
  );
  const start = () => {
    const rules = o.rules === 'custom' ? { ...o.custom, id: 'custom' } : { ...app.presets.rules[o.rules] };
    rules.komi = Math.round((Number.isFinite(o.komi) ? o.komi : rules.komi) * 2) / 2;
    app.store.set({ boardSize: o.size, rules: o.rules === 'custom' ? app.store.get('rules') : o.rules, handicap: o.handicap, playerColor: o.color });
    if (mode === 'free') {
      const m = app.masters.find((x) => x.id === opponent);
      app.store.set({ difficulty: m.difficulty });
      app.startFree({ master: m, size: o.size, rules, handicap: o.handicap, color: o.color, scenario: o.scenario });
    } else {
      app.startLocal({ size: o.size, rules, handicap: o.handicap, scenario: o.scenario, names: [o.blackName.trim() || t('ui.color.black'), o.whiteName.trim() || t('ui.color.white')] });
    }
  };
  return el('div', { class: 'screen' }, dialog(t(mode === 'free' ? 'ui.setup.titleFree' : 'ui.setup.titleLocal'), el('div', {},
    form,
    el('div', { class: 'dlg-actions' },
      btn(t('ui.common.back'), () => app.showTitle()),
      btn(t('ui.setup.start'), start, { primary: true, icon: '▶' }))),
  { onClose: () => app.showTitle(), wide: true }));
}

// ------------------------------------------------------------------- top 10

export function top10Screen(app, onClose) {
  const body = el('div', { class: 'top10' });
  const load = async (d) => {
    clear(body).appendChild(el('div', { class: 'loading' }, t('ui.common.loading')));
    try {
      const r = await fetch('api/scores?difficulty=' + encodeURIComponent(d), { cache: 'no-store' });
      const j = await r.json();
      clear(body);
      if (j.enabled === false) { body.appendChild(el('p', { class: 'empty' }, t('ui.top10.disabled'))); return; }
      if (!j.entries.length) { body.appendChild(el('p', { class: 'empty' }, t('ui.top10.empty'))); return; }
      const tbl = el('table', { class: 'scores' },
        el('thead', {}, el('tr', {}, ['#', t('ui.top10.name'), t('ui.top10.score'), t('ui.top10.level'), t('ui.top10.board'), t('ui.top10.result'), t('ui.top10.date')].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, j.entries.map((e, i) => el('tr', { class: i < 3 ? 'podium p' + (i + 1) : '' },
          el('td', { class: 'rank' }, String(i + 1)),
          el('td', { class: 'nm' }, e.name),
          el('td', { class: 'sc' }, new Intl.NumberFormat(getLang()).format(e.score)),
          el('td', {}, t('ui.difficulty.' + e.difficulty)),
          el('td', {}, `${e.size}×${e.size} · ${t('ui.rules.' + e.rules + '.short')}`),
          el('td', {}, e.result),
          el('td', { class: 'dt' }, formatDate(e.date, getLang()))))));
      body.appendChild(tbl);
    } catch {
      clear(body).appendChild(el('p', { class: 'empty' }, t('ui.top10.offline')));
    }
  };
  const tabList = [{ id: 'all', label: t('ui.top10.all') }, ...DIFFICULTIES.map((d) => ({ id: d, label: t('ui.difficulty.' + d) }))]
    .map((x) => ({ id: x.id, label: x.label, build: () => { load(x.id); return body; } }));
  return dialog(t('ui.top10.title'), el('div', {}, tabs(tabList, 'all'), el('p', { class: 'hint' }, t('ui.top10.how'))), { onClose, wide: true, cls: 'top10-dlg' });
}

// ----------------------------------------------------------------- settings

export function settingsScreen(app, onClose, initialTab) {
  const st = app.store;
  const s = st.settings;
  const set = (patch) => app.applySettings(patch);
  const lbl = (k) => t('ui.settings.' + k);
  const game = () => el('div', { class: 'form' },
    row(lbl('difficulty'), select(DIFFICULTIES.map((d) => ({ value: d, label: t('ui.difficulty.' + d) })), s.difficulty, (v) => set({ difficulty: v }))),
    row(lbl('boardSize'), select(SIZES.map((n) => ({ value: n, label: `${n}×${n}` })), s.boardSize, (v) => set({ boardSize: v }))),
    row(lbl('rules'), select(app.ruleOrder.map((id) => ({ value: id, label: t('ui.rules.' + id + '.name') })), s.rules, (v) => set({ rules: v, komi: null }))),
    row(lbl('color'), seg([{ value: 'black', label: t('ui.color.black') }, { value: 'white', label: t('ui.color.white') }, { value: 'random', label: t('ui.color.random') }], s.playerColor, (v) => set({ playerColor: v }))),
    row(lbl('aiSpeed'), slider(s.aiSpeed, 0.25, 3, 0.25, (v) => set({ aiSpeed: v }), lbl('aiSpeed'), (v) => '×' + v), lbl('aiSpeedHint')),
    row(lbl('quotes'), toggle(s.quotes, (v) => set({ quotes: v }))),
    row(lbl('confirmTouch'), toggle(s.confirmTouch, (v) => set({ confirmTouch: v })), lbl('confirmTouchHint')),
    row(lbl('profile'), (() => {
      const inp = el('input', { type: 'text', class: 'txt', maxlength: '16', value: st.profile.name || '', 'aria-label': lbl('profile'), onchange: () => { st.profile = { ...st.profile, name: inp.value.trim() }; } });
      return inp;
    })()),
    row(lbl('progress'), btn(lbl('resetProgress'), async () => {
      if (await app.confirm(lbl('resetProgressConfirm'))) { st.campaign = { beaten: [], finale: false }; app.toast(lbl('progressReset'), 'info'); }
    })));
  const display = () => el('div', { class: 'form' },
    row(lbl('view'), seg([{ value: '2d', label: '2D' }, { value: '3d', label: '3D' }], s.view, (v) => set({ view: v }))),
    row(lbl('theme'), el('div', { class: 'swatches' }, THEMES.map((th) => el('button', {
      type: 'button', class: ['swatch', 'th-' + th, s.theme === th && 'on'], 'aria-label': t('ui.theme.' + th), title: t('ui.theme.' + th),
      onclick: (e) => { set({ theme: th }); for (const b of e.currentTarget.parentNode.children) b.classList.toggle('on', b === e.currentTarget); },
    }, el('span', {}, t('ui.theme.' + th)))))),
    row(lbl('accent'), colorPick(s.accent, '#c8372d', (v) => set({ accent: v }))),
    row(lbl('wood'), select(WOODS.map((w) => ({ value: w, label: t('ui.wood.' + w) })), s.boardWood, (v) => set({ boardWood: v }))),
    row(lbl('boardColor'), colorPick(s.boardColor, '#e2b56a', (v) => set({ boardColor: v })), lbl('boardColorHint')),
    row(lbl('lineColor'), colorPick(s.lineColor, '#1a1208', (v) => set({ lineColor: v }))),
    row(lbl('stones'), select(STONES.map((w) => ({ value: w, label: t('ui.stones.' + w) })), s.stones, (v) => set({ stones: v }))),
    row(lbl('scenario'), select([{ value: 'auto', label: t('ui.setup.auto') }, ...SCENARIO_IDS.map((id) => ({ value: id, label: t(`scenery.${id}.name`) }))], s.scenario, (v) => set({ scenario: v }))),
    row(lbl('coords'), toggle(s.coords, (v) => set({ coords: v }))),
    row(lbl('moveNumbers'), toggle(s.moveNumbers, (v) => set({ moveNumbers: v }))),
    row(lbl('hover'), toggle(s.hover, (v) => set({ hover: v }))),
    row(lbl('animations'), toggle(s.animations, (v) => set({ animations: v }))),
    row(lbl('intro'), seg(['always', 'once', 'never'].map((v) => ({ value: v, label: t('ui.settings.intro_' + v) })), s.intro, (v) => set({ intro: v }))),
    row(lbl('fps'), toggle(s.showFps, (v) => set({ showFps: v }))));
  const audio = () => el('div', { class: 'form' },
    row(lbl('music'), toggle(s.music, (v) => set({ music: v }))),
    row(lbl('musicVolume'), slider(s.musicVolume, 0, 1, 0.05, (v) => set({ musicVolume: v }), lbl('musicVolume'), (v) => Math.round(v * 100) + '%')),
    row(lbl('sfxVolume'), slider(s.sfxVolume, 0, 1, 0.05, (v) => set({ sfxVolume: v }), lbl('sfxVolume'), (v) => Math.round(v * 100) + '%')),
    row(lbl('mute'), toggle(s.muted, (v) => set({ muted: v }))),
    row(lbl('jukebox'), el('div', { class: 'jukebox' }, ['menu', 'garden', 'korean', 'castle', 'chinese', 'japanese', 'dragon'].map((tr) =>
      el('button', { type: 'button', class: 'mini-btn', onclick: () => app.audio?.playMusic?.(tr) }, t('audio.tracks.' + tr)))), lbl('jukeboxHint')));
  const controls = () => {
    const list = el('div', { class: 'keys' });
    const render = () => {
      clear(list);
      const keys = st.get('keys');
      for (const a of ACTIONS) {
        const slotBtn = (i) => {
          const b = el('button', {
            type: 'button', class: 'key-btn', 'aria-label': `${t('ui.action.' + a)} ${i + 1}`,
            onclick: async () => {
              b.textContent = t('ui.settings.pressKey');
              b.classList.add('wait');
              const code = await app.input.captureKey();
              const k = structuredClone(st.get('keys'));
              if (code) {
                for (const other of ACTIONS) for (const j of [0, 1]) if (k[other][j] === code) k[other][j] = '';
                k[a][i] = code;
              } else k[a][i] = '';
              set({ keys: k });
              render();
            },
          }, keyLabel(keys[a][i]));
          return b;
        };
        list.appendChild(el('div', { class: 'key-row' }, el('span', { class: 'key-act' }, t('ui.action.' + a)), slotBtn(0), slotBtn(1)));
      }
    };
    render();
    return el('div', {},
      el('p', { class: 'hint' }, lbl('keysHint')),
      list,
      el('div', { class: 'dlg-actions' }, btn(lbl('resetKeys'), () => { st.resetKeys(); render(); })),
      row(lbl('gamepad'), toggle(s.gamepad, (v) => set({ gamepad: v })), lbl('gamepadHint')));
  };
  const language = () => el('div', { class: 'form' },
    row(lbl('language'), seg(LANGUAGES.map((l) => ({ value: l.id, label: l.name, icon: flagIcon(l.id, 'flag seg-flag') })), getLang(), (v) => app.setLanguage(v), lbl('language'))),
    el('div', { class: 'dlg-actions' }, btn(lbl('resetAll'), async () => {
      if (await app.confirm(lbl('resetAllConfirm'))) { st.resetSettings(); app.applySettings({}); app.showSettings(); }
    })));
  return dialog(t('ui.settings.title'), tabs([
    { id: 'game', label: lbl('tabGame'), build: game },
    { id: 'display', label: lbl('tabDisplay'), build: display },
    { id: 'audio', label: lbl('tabAudio'), build: audio },
    { id: 'controls', label: lbl('tabControls'), build: controls },
    { id: 'language', label: lbl('tabLanguage'), build: language },
  ], initialTab), { onClose, wide: true, cls: 'settings-dlg' });
}

// --------------------------------------------------------------------- help

/** Renders a help section: {title, body:[string | {list:[]} | {table:[[...]]} | {proverb, meaning}]} */
function helpBlock(sec) {
  const out = el('section', { class: 'help-sec' }, el('h3', {}, sec.title));
  for (const b of sec.body || []) {
    if (typeof b === 'string') out.appendChild(el('p', {}, b));
    else if (b.list) out.appendChild(el('ul', {}, b.list.map((x) => el('li', {}, x))));
    else if (b.table) {
      const [head, ...rows] = b.table;
      out.appendChild(el('div', { class: 'tbl-wrap' }, el('table', { class: 'help-tbl' },
        el('thead', {}, el('tr', {}, head.map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c))))))));
    } else if (b.diagram) out.appendChild(diagram(b.diagram, b.caption));
    else if (b.proverb) out.appendChild(el('blockquote', { class: 'proverb' }, el('p', {}, b.proverb), el('cite', {}, b.meaning)));
  }
  return out;
}

/** Small SVG board diagram from rows like "..XO." with marks: a = triangle, x = cross. */
export function diagram(rows, caption) {
  const n = rows.length, m = rows[0].length;
  const c = 20, pad = 14;
  const W = pad * 2 + c * (m - 1), H = pad * 2 + c * (n - 1);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', role: 'img', 'aria-label': caption || '' });
  root.appendChild(svg('rect', { x: 0, y: 0, width: W, height: H, rx: 4, fill: '#dcb36b' }));
  for (let i = 0; i < n; i++) root.appendChild(svg('line', { x1: pad, y1: pad + i * c, x2: pad + (m - 1) * c, y2: pad + i * c, stroke: '#3b2a12', 'stroke-width': 1 }));
  for (let j = 0; j < m; j++) root.appendChild(svg('line', { x1: pad + j * c, y1: pad, x2: pad + j * c, y2: pad + (n - 1) * c, stroke: '#3b2a12', 'stroke-width': 1 }));
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const cx = pad + x * c, cy = pad + y * c;
    if (ch === 'X' || ch === 'O' || ch === 'B' || ch === 'W') {
      const black = ch === 'X' || ch === 'B';
      root.appendChild(svg('circle', { cx, cy: cy + 1, r: 9.2, fill: 'rgba(0,0,0,.3)' }));
      root.appendChild(svg('circle', { cx, cy, r: 9.2, fill: black ? '#18181a' : '#f6f2e8', stroke: black ? '#000' : '#9b917f', 'stroke-width': 0.6 }));
      if (ch === 'B' || ch === 'W') root.appendChild(svg('circle', { cx, cy, r: 4, fill: 'none', stroke: black ? '#fff' : '#000', 'stroke-width': 1.4 }));
    } else if (ch === 'a') {
      root.appendChild(svg('path', { d: `M${cx} ${cy - 6} L${cx + 6} ${cy + 4.5} L${cx - 6} ${cy + 4.5}Z`, fill: '#c8372d' }));
    } else if (ch === 'x') {
      root.appendChild(svg('path', { d: `M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx + 5} ${cy - 5}L${cx - 5} ${cy + 5}`, stroke: '#c8372d', 'stroke-width': 2.2 }));
    }
  }));
  return el('figure', { class: 'fig' }, root, caption ? el('figcaption', {}, caption) : null);
}

export function helpScreen(app, onClose, initialTab) {
  const sections = (id) => {
    const v = t('help.' + id);
    return Array.isArray(v) ? v : [];
  };
  const page = (id) => () => {
    const wrap = el('div', { class: 'help-page' });
    for (const s of sections(id)) wrap.appendChild(helpBlock(s));
    if (id === 'controls') wrap.appendChild(keyTable(app));
    return wrap;
  };
  const ids = ['basics', 'rules', 'scoring', 'modes', 'controls', 'tips', 'about'];
  return dialog(t('ui.help.title'), tabs(ids.map((id) => ({ id, label: t('ui.help.tab_' + id), build: page(id) })), initialTab),
    { onClose, wide: true, cls: 'help-dlg' });
}

function keyTable(app) {
  const keys = app.store.get('keys');
  return el('section', { class: 'help-sec' }, el('h3', {}, t('ui.help.currentKeys')),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'help-tbl keys-tbl' },
      el('tbody', {}, ACTIONS.map((a) => el('tr', {}, el('td', {}, t('ui.action.' + a)),
        el('td', {}, [keys[a][0], keys[a][1]].filter(Boolean).map((k) => el('kbd', {}, keyLabel(k))))))))));
}

// -------------------------------------------------------------------- pause

export function pauseMenu(app) {
  const m = app.match;
  const items = [
    btn(t('ui.pause.resume'), () => app.resumeFromPause(), { primary: true, icon: '▶' }),
    btn(t('ui.menu.settings'), () => app.showSettings(), { icon: '⚙' }),
    btn(t('ui.menu.help'), () => app.showHelp(), { icon: '?' }),
  ];
  if (m && m.mode !== 'demo' && m.phase === 'play') {
    items.push(btn(t('ui.pause.save'), () => app.downloadSGF(), { icon: '⤓' }));
    items.push(btn(t('ui.pause.resign'), async () => {
      if (await app.confirm(t('ui.confirm.resign'))) app.resign();
    }, { icon: '⚐' }));
  }
  items.push(btn(t('ui.pause.quit'), async () => {
    if (!m || m.mode === 'demo' || await app.confirm(t('ui.confirm.quit'))) app.quitToTitle();
  }, { icon: '⌂' }));
  if (app.canExit) items.push(btn(app.framed ? t('ui.menu.exitArcade') : t('ui.menu.exit'), () => app.exit(), { icon: '⏏' }));
  return dialog(t('ui.pause.title'), el('div', {},
    el('nav', { class: 'menu pause-menu' }, items),
    langSwitch(app, { inline: true })), { onClose: () => app.resumeFromPause(), cls: 'pause-dlg' });
}

// ----------------------------------------------------------------- counting

export function countingPanel(app, match) {
  const tbl = el('div', { class: 'count-tbl' });
  const panel = el('aside', { class: 'counting', role: 'dialog', 'aria-label': t('ui.count.title') },
    el('h2', {}, t('ui.count.title')),
    el('p', { class: 'hint' }, t('ui.count.instructions')),
    tbl,
    el('div', { class: 'dlg-actions' },
      btn(t('ui.count.resume'), () => { app.closeCounting(); match.resumePlay(); }),
      btn(t('ui.count.accept'), () => { app.closeCounting(); match.acceptCount(); }, { primary: true, icon: '✓' })));
  panel.update = () => {
    const sc = match.count;
    if (!sc) return;
    clear(tbl).appendChild(scoreTable(sc, match.opts.rules));
  };
  panel.update();
  return panel;
}

export function scoreTable(sc, rules) {
  const terr = sc.scoring === 'territory';
  const rowsData = [];
  if (sc.scoring !== 'stones') rowsData.push([t('ui.count.territory'), sc.blackTerritory, sc.whiteTerritory]);
  if (terr) rowsData.push([t('ui.count.prisoners'), sc.blackPrisoners, sc.whitePrisoners]);
  else rowsData.push([t('ui.count.stones'), sc.blackStones, sc.whiteStones]);
  rowsData.push([t('ui.count.komi'), '', sc.komi]);
  if (sc.handicapComp) rowsData.push([t('ui.count.hcomp'), '', sc.handicapComp]);
  rowsData.push([t('ui.count.total'), sc.black, sc.white]);
  return el('table', { class: 'score-tbl' },
    el('thead', {}, el('tr', {}, el('th', {}), el('th', {}, stoneIcon(1), ' ', t('ui.color.black')), el('th', {}, stoneIcon(2), ' ', t('ui.color.white')))),
    el('tbody', {}, rowsData.map((r, i) => el('tr', { class: i === rowsData.length - 1 ? 'total' : '' }, r.map((c, j) => el(j ? 'td' : 'th', { scope: j ? null : 'row' }, String(c)))))));
}

// ------------------------------------------------------------------- result

export function resultScreen(app, info) {
  const m = info.match;
  const winnerName = info.winner ? m.players[info.winner].name : null;
  const youWon = m.vsAI && info.winner === m.human;
  const heading = !info.winner ? t('ui.result.draw')
    : m.vsAI ? (youWon ? t('ui.result.youWin') : t('ui.result.youLose'))
      : t('ui.result.wins', { who: winnerName });
  const detail = !info.winner ? t('ui.result.jigo')
    : youWon ? (info.resign ? t('ui.result.youByResign') : t('ui.result.youByPoints', { margin: info.margin }))
      : info.resign ? t('ui.result.byResign', { who: winnerName }) : t('ui.result.byPoints', { who: winnerName, margin: info.margin });
  const parts = [
    el('div', { class: ['res-head', youWon && 'won'] }, el('div', { class: 'res-seal', 'aria-hidden': 'true' }, info.winner ? (youWon || !m.vsAI ? '勝' : '負') : '和'), el('h2', {}, heading)),
    el('p', { class: 'res-detail' }, detail, ' · ', el('code', {}, info.result)),
  ];
  if (info.score) parts.push(scoreTable(info.score, m.opts.rules));
  const actions = el('div', { class: 'dlg-actions' });
  if (info.points > 0) {
    parts.push(el('div', { class: 'points' }, el('span', { class: 'pts-lbl' }, t('ui.result.points')), el('span', { class: 'pts' }, new Intl.NumberFormat(getLang()).format(info.points))));
    if (app.server.scores) {
      const name = el('input', { type: 'text', class: 'txt', maxlength: '16', value: app.store.profile.name || '', 'aria-label': t('ui.result.name'), placeholder: t('ui.result.name') });
      const status = el('p', { class: 'submit-status', 'aria-live': 'polite' });
      const send = btn(t('ui.result.submit'), async () => {
        const nm = name.value.trim();
        if (!nm) { name.focus(); return; }
        app.store.profile = { ...app.store.profile, name: nm };
        send.disabled = true;
        status.textContent = t('ui.common.loading');
        const r = await app.submitScore({ ...info.submission, name: nm });
        if (r.ok) status.textContent = r.rank ? t('ui.result.ranked', { rank: r.rank }) : t('ui.result.notRanked');
        else { status.textContent = t('ui.result.submitError', { err: r.error || '?' }); send.disabled = false; }
      }, { primary: true, icon: '★' });
      parts.push(el('div', { class: 'submit' }, el('label', {}, t('ui.result.enterName')), el('div', { class: 'submit-row' }, name, send), status));
    }
  }
  actions.append(btn(t('ui.result.sgf'), () => app.downloadSGF(info), { icon: '⤓' }));
  if (m.mode === 'campaign' && youWon && app.nextMaster(m)) actions.append(btn(t('ui.result.next'), () => app.startNextMaster(m), { primary: true, icon: '➜' }));
  actions.append(btn(t('ui.result.rematch'), () => app.rematch(m), { icon: '↻' }));
  actions.append(btn(t('ui.result.menu'), () => app.quitToTitle(), { icon: '⌂' }));
  parts.push(actions);
  return dialog(t('ui.result.title'), el('div', { class: 'result' }, parts), { onClose: () => app.quitToTitle(), cls: 'result-dlg' });
}

export function confirmDialog(text, okLabel, resolve) {
  return dialog(t('ui.confirm.title'), el('div', {},
    el('p', { class: 'confirm-text' }, text),
    el('div', { class: 'dlg-actions' },
      btn(t('ui.common.cancel'), () => resolve(false)),
      btn(okLabel || t('ui.common.ok'), () => resolve(true), { primary: true }))), { onClose: () => resolve(false), cls: 'confirm-dlg' });
}

export { tList };

// Grandmaster Go – application controller: boot, screens, settings,
// matches, demo mode, cutscenes, arcade integration.

import { initI18n, t, setLang, getLang, onLangChange, translateDOM, LANGUAGES } from './i18n.js';
import { mountFlags, showFlags } from './langflags.js';
import { Store } from './store.js';
import { Input } from './input.js';
import { loadEngine, presets as enginePresets, AI, maxHandicap } from './engine.js';
import { Match, BLACK, WHITE } from './game.js';
import { el, clear, sleep, toggleFullscreen } from './dom.js';
import * as S from './screens.js';
import { framed, exitToArcade } from './arcade.js';

// Board sizes of the campaign ("the master's choice").
const MASTER_BOARD = { haru: 9, minji: 9, akane: 13, wei: 13, kage: 19, ryujin: 19 };
const FALLBACK_MASTERS = [
  { id: 'haru', difficulty: 'super-easy', scenario: 'garden', music: 'garden', color: '#e8a0b4' },
  { id: 'minji', difficulty: 'easy', scenario: 'korean', music: 'korean', color: '#e5b93c' },
  { id: 'akane', difficulty: 'normal', scenario: 'castle', music: 'castle', color: '#c8372d' },
  { id: 'wei', difficulty: 'hard', scenario: 'chinese', music: 'chinese', color: '#3d6fb6' },
  { id: 'kage', difficulty: 'super-hard', scenario: 'japanese', music: 'japanese', color: '#4b4f7a' },
  { id: 'ryujin', difficulty: 'insane', scenario: 'dragon', music: 'dragon', color: '#2fa37a' },
];

const FLAGS = {
  en: '<svg viewBox="0 0 60 30"><clipPath id="uj"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><path fill="#012169" d="M0,0 h60 v30 h-60 z"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#uj)" stroke="#C8102E" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></svg>',
  sv: '<svg viewBox="0 0 16 10"><path fill="#006AA7" d="M0,0 h16 v10 h-16 z"/><path fill="#FECC02" d="M5,0 h2 v10 h-2 z M0,4 h16 v2 h-16 z"/></svg>',
};

async function optional(path) {
  try { return await import(path); } catch (e) { console.warn('optional module failed:', path, e); return null; }
}

class App {
  constructor() {
    this.framed = framed;
    this.match = null;
    this.paused = false;
    this.overlays = [];
    this.tracked = [];
    this.screen = null;
  }

  // ------------------------------------------------------------------ boot

  async boot() {
    const bootBar = document.querySelector('#boot .boot-bar i');
    const progress = (p) => { if (bootBar) bootBar.style.width = Math.round(p * 100) + '%'; };
    progress(0.05);
    this.server = await fetch('api/config', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
    this.store = new Store(this.server);
    progress(0.1);
    await initI18n({ language: this.store.get('lang'), server: this.server.language });
    translateDOM();
    progress(0.2);
    const [E, board2d, board3d, sceneryMod, charMod, cinemaMod, audioMod] = await Promise.all([
      loadEngine(),
      optional('./board2d.js'), optional('./board3d.js'), optional('./scenery.js'),
      optional('./characters.js'), optional('./cinema.js'), optional('./audio.js'),
    ]);
    progress(0.7);
    this.E = E;
    this.presets = enginePresets(E);
    this.ruleOrder = this.presets.order;
    this.ai = new AI('js/ai-worker.js');
    this.mods = { board2d, board3d, cinema: cinemaMod };
    this.characters = charMod;
    const ms = charMod?.MASTERS || FALLBACK_MASTERS;
    this.masters = ms.map((m) => ({ ...m, boardSize: MASTER_BOARD[m.id] || 19 }));

    // layers
    this.root = document.getElementById('app');
    this.sceneryEl = document.getElementById('scenery');
    this.boardEl = document.getElementById('board');
    this.hud = document.getElementById('hud');
    this.ui = document.getElementById('ui');
    this.cinemaEl = document.getElementById('cinema');
    this.toasts = document.getElementById('toasts');

    if (sceneryMod?.Scenery) {
      try {
        this.scenery = new sceneryMod.Scenery(this.sceneryEl, { animations: this.store.get('animations') });
      } catch (e) { console.warn('scenery', e); }
    }
    if (audioMod?.AudioEngine) {
      const s = this.store.settings;
      this.audio = new audioMod.AudioEngine({ musicVolume: s.musicVolume, sfxVolume: s.sfxVolume, muted: s.muted });
    }
    this.createRenderer();
    this.applySettings({}, true);
    this.input = new Input(this.store, (a, e) => this.onAction(a, e));
    this.input.onAny = () => this.onAnyInput();
    const unlock = () => { this.audio?.unlock?.(); if (this.wantMusic) this.playMusic(this.wantMusic); };
    window.addEventListener('pointerdown', unlock, { once: false, passive: true });
    window.addEventListener('keydown', unlock, { once: false });
    document.addEventListener('visibilitychange', () => this.onVisibility());
    onLangChange(() => this.relabel());
    mountFlags({ names: Object.fromEntries(LANGUAGES.map((l) => [l.id, l.name])), draw: (l) => FLAGS[l], current: getLang, onChange: onLangChange, pick: (l) => this.setLanguage(l) });
    showFlags(true); // css/flags.css hides them during play and films
    this.ai.ready.catch((e) => this.toast(t('ui.error.ai', { err: e.message }), 'warn'));
    progress(1);
    await sleep(150);
    document.getElementById('boot')?.classList.add('done');
    setTimeout(() => document.getElementById('boot')?.remove(), 900);

    this.canExit = this.framed || !!this.server.exitUrl;
    if (this.server.demo) { this.startDemo(); return; }
    const intro = this.store.get('intro');
    const seen = sessionStorage.getItem('gmgo.intro') === '1' || localStorage.getItem('gmgo.introSeen') === '1';
    if (!this.server.skipIntro && this.mods.cinema?.playIntro && (intro === 'always' || (intro === 'once' && !seen))) {
      await this.showIntro();
    }
    this.showTitle();
  }

  // ------------------------------------------------------------- renderer

  createRenderer() {
    const s = this.store.settings;
    const want = s.view === '2d' ? 'board2d' : 'board3d';
    const mod = this.mods[want] || this.mods.board2d || this.mods.board3d;
    if (this.renderer) { try { this.renderer.destroy(); } catch { /* ignore */ } }
    clear(this.boardEl);
    const Cls = mod ? (mod.Board3D || mod.Board2D) : null;
    if (!Cls) {
      this.renderer = new NullRenderer();
      return;
    }
    try {
      this.renderer = new Cls(this.boardEl, {
        size: this.match ? this.match.n : (this.decorSize || 19),
        theme: this.boardTheme(),
        coords: s.coords, animations: s.animations, moveNumbers: s.moveNumbers, hover: s.hover,
        onPoint: (x, y, kind) => this.onPoint(x, y, kind),
      });
    } catch (e) {
      console.error('renderer failed, falling back to 2D', e);
      const B2 = this.mods.board2d?.Board2D;
      this.renderer = B2 ? new B2(this.boardEl, { size: 19, theme: this.boardTheme(), coords: s.coords, animations: s.animations, onPoint: (x, y, k) => this.onPoint(x, y, k) }) : new NullRenderer();
    }
    this.root.dataset.view = this.renderer instanceof (this.mods.board3d?.Board3D || NullRenderer) ? '3d' : '2d';
    if (this.match) { this.renderer.setSize(this.match.n); this.match.update(); } else this.showDecor();
  }

  boardTheme() {
    const s = this.store.settings;
    return { board: s.boardColor ? 'custom' : s.boardWood, boardColor: s.boardColor || undefined, stones: s.stones, lineColor: s.lineColor || undefined, wood: s.boardWood };
  }

  toggleView() {
    this.applySettings({ view: this.store.get('view') === '3d' ? '2d' : '3d' });
    this.audio?.sfx?.('select');
  }

  /** A decorative position behind the menus (a famous shape: the "ear-reddening" era opening). */
  showDecor() {
    if (this.match) return;
    const n = 19;
    this.decorSize = n;
    const board = new Array(n * n).fill(0);
    const B = [[15, 3], [3, 15], [16, 15], [2, 3], [13, 2], [5, 16], [9, 9], [15, 9], [10, 15], [3, 9], [2, 13], [12, 4]];
    const W = [[3, 3], [16, 16], [15, 15], [14, 2], [2, 15], [4, 2], [16, 10], [8, 15], [14, 13], [3, 11], [16, 5], [12, 16]];
    for (const [x, y] of B) board[y * n + x] = 1;
    for (const [x, y] of W) board[y * n + x] = 2;
    try {
      this.renderer.setSize(n);
      this.renderer.update({ board, last: { x: 12, y: 16 }, cursor: null, ghost: null, marks: [], territory: null, dead: null, numbers: null, heat: null, prisoners: { black: 3, white: 2 }, toPlay: 1 });
      this.renderer.setAutoRotate?.(true);
    } catch (e) { console.warn(e); }
  }

  // -------------------------------------------------------------- settings

  applySettings(patch, initial = false) {
    if (!initial) this.store.set(patch);
    const s = this.store.settings;
    const html = document.documentElement;
    html.dataset.theme = s.theme;
    if (s.accent) html.style.setProperty('--c-accent', s.accent); else html.style.removeProperty('--c-accent');
    html.classList.toggle('no-anim', !s.animations);
    document.getElementById('fps').hidden = !s.showFps;
    if (s.showFps && !this.fpsLoop) this.startFps();
    const has = (k) => initial || k in patch;
    if (!initial && has('view')) this.createRenderer();
    else if (this.renderer) {
      if (has('boardWood') || has('stones') || has('boardColor') || has('lineColor')) this.renderer.setTheme(this.boardTheme());
      if (has('coords') || has('animations') || has('moveNumbers') || has('hover')) this.renderer.setOptions({ coords: s.coords, animations: s.animations, moveNumbers: s.moveNumbers, hover: s.hover });
      if (has('moveNumbers') && this.match) this.match.update();
    }
    if (this.scenery && has('animations')) this.scenery.setAnimations?.(s.animations);
    if (this.audio) {
      if (has('musicVolume')) this.audio.setMusicVolume?.(s.musicVolume);
      if (has('sfxVolume')) this.audio.setSfxVolume?.(s.sfxVolume);
      if (has('muted')) this.audio.setMuted?.(s.muted);
      if (has('music') && !initial) { if (s.music) this.playMusic(this.wantMusic || 'menu', true); else this.audio.stopMusic?.(); }
    }
    if (has('scenario') && !initial && !this.match) this.scenery?.set?.(s.scenario === 'auto' ? 'garden' : s.scenario);
  }

  async setLanguage(lang) {
    await setLang(lang);
    this.store.set({ lang });
  }

  /** Rebuilds the visible screen in the new language. */
  relabel() {
    translateDOM();
    if (this.screen?.rebuild) this.screen.rebuild();
    if (this.match) {
      for (const p of Object.values(this.match.players)) {
        if (p.master) { p.name = t(`characters.${p.master}.name`); p.title = t(`characters.${p.master}.title`); }
        else if (this.match.vsAI) p.name = this.store.profile.name || t('ui.common.you');
      }
      this.match.buildHUD();
      if (this.countPanel) this.showCounting(this.match);
      this.match.update();
    }
    for (const o of this.overlays) o.rebuild();
  }

  // ----------------------------------------------------------------- music

  playMusic(track, force = false) {
    this.wantMusic = track;
    if (!this.audio || !this.store.get('music')) return;
    if (force || this.audio.currentTrack !== track) this.audio.playMusic?.(track);
  }

  // --------------------------------------------------------------- screens

  /** Replaces the main screen (menus) in #ui. builder() → Node. */
  setScreen(builder, name) {
    this.nav = (this.nav || 0) + 1; // lets async flows notice that the user moved on
    this.closeOverlays();
    for (const c of this.tracked) c.destroy?.();
    this.tracked = [];
    const mount = () => {
      clear(this.ui);
      const node = builder();
      this.ui.appendChild(node);
      this.focusFirst(node);
    };
    this.screen = { name, rebuild: mount };
    mount();
    this.root.dataset.screen = name;
  }

  /** Keeps characters alive while a screen shows them; destroyed on change. */
  track(ch) { this.tracked.push(ch); }

  focusFirst(node) {
    requestAnimationFrame(() => {
      const f = node.querySelector('.btn.primary, button:not([disabled]), select, input');
      f?.focus({ preventScroll: true });
    });
  }

  overlay(builder, { onClose, name } = {}) {
    const wrap = el('div', { class: 'overlay', dataset: { name: name || '' } });
    const entry = { wrap, onClose, rebuild: () => { clear(wrap).appendChild(builder()); this.focusFirst(wrap); } };
    entry.rebuild();
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) this.closeTop(); });
    document.getElementById('overlays').appendChild(wrap);
    this.overlays.push(entry);
    this.audio?.sfx?.('open');
    return entry;
  }

  closeTop() {
    const o = this.overlays.pop();
    if (!o) return false;
    o.wrap.classList.add('closing');
    setTimeout(() => o.wrap.remove(), 220);
    this.audio?.sfx?.('close');
    o.onClose?.();
    const top = this.overlays[this.overlays.length - 1];
    if (top) this.focusFirst(top.wrap);
    return true;
  }

  closeOverlays() { while (this.overlays.length) { const o = this.overlays.pop(); o.wrap.remove(); } }

  /** text and okLabel are functions, so that the dialog can follow a change of language. */
  confirm(text, okLabel) {
    return new Promise((resolve) => {
      let entry;
      const done = (v) => { if (this.overlays[this.overlays.length - 1] === entry) { this.overlays.pop(); entry.wrap.remove(); } resolve(v); };
      entry = this.overlay(() => S.confirmDialog(text(), okLabel?.(), done), { onClose: () => resolve(false), name: 'confirm' });
    });
  }

  toast(text, kind = 'info') {
    const n = el('div', { class: ['toast', kind], role: 'status' }, text);
    this.toasts.appendChild(n);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => n.classList.add('out'), 2600);
    setTimeout(() => n.remove(), 3200);
  }

  showTitle() {
    this.endMatch();
    this.root.dataset.mode = 'menu';
    this.setScreen(() => S.titleScreen(this), 'title');
    const sc = this.store.get('scenario');
    this.scenery?.set?.(sc === 'auto' ? (this.titleScene || 'dragon') : sc);
    this.scenery?.setFocus?.(false);
    this.playMusic('menu');
    this.armIdle();
  }

  showCampaign() { this.setScreen(() => S.campaignScreen(this), 'campaign'); this.armIdle(false); }
  // "chosen" keeps what the player has set when the screen is rebuilt
  showCampaignSetup(m) { const chosen = {}; this.audio?.sfx?.('select'); this.setScreen(() => S.campaignSetup(this, m, chosen), 'campaign-setup'); }
  showSetup(mode) { const chosen = {}; this.setScreen(() => S.setupScreen(this, mode, chosen), 'setup'); this.armIdle(false); }
  showTop10() { this.overlay(() => S.top10Screen(this, () => this.closeTop()), { name: 'top10' }); }
  showSettings(tab) { this.overlay(() => S.settingsScreen(this, () => this.closeTop(), tab, (id) => { tab = id; }), { name: 'settings' }); }
  showHelp(tab) { this.overlay(() => S.helpScreen(this, () => this.closeTop(), tab, (id) => { tab = id; }), { name: 'help' }); }
  maxHandicap(size) { return maxHandicap(this.E, size); }

  // ------------------------------------------------------------- matches

  playerSetup(master, color) {
    const human = color === 'random' ? (Math.random() < 0.5 ? BLACK : WHITE) : color === 'white' ? WHITE : BLACK;
    const me = { kind: 'human', name: this.store.profile.name || t('ui.common.you') };
    const ai = { kind: 'ai', master: master.id, level: master.difficulty, name: t(`characters.${master.id}.name`), title: t(`characters.${master.id}.title`) };
    return human === BLACK ? { 1: me, 2: ai } : { 1: ai, 2: me };
  }

  async startCampaign(master, o) {
    const size = o.size === 'master' ? master.boardSize : o.size;
    const rules = { ...this.presets.rules[o.rules] };
    await this.startMatch({ mode: 'campaign', size, rules, handicap: 0, players: this.playerSetup(master, o.color), scenario: master.scenario, master: master.id, music: master.music });
  }

  async startFree({ master, size, rules, handicap, color, scenario }) {
    const sc = scenario === 'auto' ? master.scenario : scenario;
    await this.startMatch({ mode: 'free', size, rules, handicap, players: this.playerSetup(master, color), scenario: sc, master: master.id, music: master.music });
  }

  async startLocal({ size, rules, handicap, scenario, names }) {
    const sc = scenario === 'auto' ? S.SCENARIO_IDS[Math.floor(Math.random() * 6)] : scenario;
    const m = this.masters.find((x) => x.scenario === sc);
    await this.startMatch({ mode: 'local', size, rules, handicap, scenario: sc, music: m?.music || 'garden', players: { 1: { kind: 'human', name: names[0] }, 2: { kind: 'human', name: names[1] } } });
  }

  async startMatch(opts, { intro = true } = {}) {
    this.endMatch();
    this.disarmIdle();
    this.setScreen(() => el('div', { class: 'screen game-screen' }), 'game');
    this.root.dataset.mode = opts.mode === 'demo' ? 'demo' : 'game';
    this.lastOpts = opts;
    const nav = this.nav;
    await this.scenery?.set?.(opts.scenario);
    if (nav !== this.nav) return;
    if (intro && opts.master && opts.mode !== 'demo' && this.store.get('animations')) {
      this.playMusic(opts.music);
      await this.runCinema('playMatchIntro', opts.master);
      if (nav !== this.nav) return;
    }
    this.scenery?.setFocus?.(true);
    this.playMusic(opts.mode === 'demo' ? 'demo' : opts.music);
    let match;
    try {
      match = new Match(this, opts);
    } catch (e) {
      console.error(e);
      this.toast(t('ui.error.start', { err: e.message }), 'warn');
      this.showTitle();
      return;
    }
    this.match = match;
    this.renderer.setAutoRotate?.(opts.mode === 'demo');
    this.renderer.resetCamera?.();
    await match.start();
  }

  endMatch() {
    if (this.match) { this.match.destroy(); this.match = null; }
    this.closeCounting();
    this.paused = false;
    this.scenery?.setFocus?.(false);
    this.root.dataset.mode = 'menu';
    if (this.renderer && !this.renderer.isNull) this.showDecor();
  }

  quitToTitle() {
    this.store.saved = this.match && this.match.mode !== 'demo' && this.match.phase === 'play' ? this.store.saved : null;
    this.showTitle();
  }

  resume() {
    const sv = this.store.saved;
    if (!sv) return;
    this.startMatch({ ...sv.opts, record: sv.record, elapsed: sv.elapsed }, { intro: false }).catch(() => { this.store.saved = null; this.showTitle(); });
  }

  rematch(m) { this.startMatch({ ...m.opts, record: undefined, elapsed: 0 }, { intro: false }); }

  nextMaster(m) {
    const i = this.masters.findIndex((x) => x.id === m.opts.master);
    return i >= 0 && i < this.masters.length - 1 ? this.masters[i + 1] : null;
  }

  startNextMaster(m) {
    const nx = this.nextMaster(m);
    if (nx) this.showCampaignSetup(nx);
  }

  pause() {
    if (!this.match || this.paused) return;
    this.paused = true;
    this.audio?.duck?.(true);
    this.overlay(() => S.pauseMenu(this), { name: 'pause', onClose: () => { this.paused = false; this.audio?.duck?.(false); } });
  }

  resumeFromPause() {
    const i = this.overlays.findIndex((o) => o.wrap.dataset.name === 'pause');
    if (i >= 0) { while (this.overlays.length > i + 1) this.closeTop(); this.closeTop(); }
    this.paused = false;
    this.audio?.duck?.(false);
  }

  resign() {
    const m = this.match;
    if (!m) return;
    this.resumeFromPause();
    const c = m.human || m.state.toPlay;
    m.g.resign(c);
    m.finish({ resign: true, winner: 3 - c });
  }

  showCounting(match) {
    this.closeCounting();
    this.countPanel = S.countingPanel(this, match);
    this.hud.appendChild(this.countPanel);
  }

  updateCounting() { this.countPanel?.update(); }
  closeCounting() { this.countPanel?.remove(); this.countPanel = null; }

  async onMatchOver(info) {
    const m = info.match;
    if (m.mode === 'demo') {
      this.toast(t('ui.demo.result', { result: info.result }), 'info');
      await sleep(3500);
      if (this.match === m) this.startDemo();
      return;
    }
    if (m.mode === 'campaign' && m.vsAI && info.winner === m.human) {
      this.store.beat(m.opts.master);
    }
    const aiSide = m.vsAI ? 3 - m.human : 0;
    const masterId = aiSide ? m.players[aiSide].master : null;
    if (masterId && this.store.get('animations')) {
      await sleep(900);
      if (this.match !== m) return;
      this.playMusic(info.winner === m.human ? 'victory' : 'defeat');
      await this.runCinema(info.winner === m.human ? 'playVictory' : 'playDefeat', masterId, { margin: info.margin, score: info.points });
      if (this.match !== m) return;
    } else {
      this.playMusic(info.winner && (!m.vsAI || info.winner === m.human) ? 'victory' : 'defeat');
    }
    const camp = this.store.campaign;
    if (m.mode === 'campaign' && this.masters.every((x) => camp.beaten.includes(x.id)) && !camp.finale) {
      this.store.campaign = { ...camp, finale: true };
      await this.runCinema('playFinale');
    }
    if (this.match !== m) return;
    this.overlay(() => S.resultScreen(this, info), { name: 'result' });
  }

  async submitScore(sub) {
    try {
      const r = await fetch('api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, error: j.error || r.statusText };
      return { ok: true, rank: j.rank };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  downloadSGF(info) {
    const m = this.match;
    const text = info?.sgf || (m ? m.g.sgf(m.players[1].name, m.players[2].name, '') : null);
    if (!text) return;
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/x-go-sgf' })), download: `grandmaster-go-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.sgf` });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    this.toast(t('ui.toast.sgfSaved'), 'info');
  }

  // ------------------------------------------------------------------ demo

  startDemo() {
    this.disarmIdle();
    const pick = () => this.masters[Math.floor(Math.random() * this.masters.length)];
    let a = pick(), b = pick();
    while (b.id === a.id) b = pick();
    // keep the demo lively: strong-ish but quick
    const lv = (m) => (['super-easy', 'easy'].includes(m.difficulty) ? 'easy' : 'normal');
    const size = [9, 13, 19][Math.floor(Math.random() * 3)];
    const ruleId = ['japanese', 'chinese', 'korean', 'aga'][Math.floor(Math.random() * 4)];
    this.startMatch({
      mode: 'demo', size, rules: { ...this.presets.rules[ruleId] }, handicap: 0, scenario: (Math.random() < 0.5 ? a : b).scenario, music: 'demo',
      players: {
        1: { kind: 'ai', master: a.id, level: lv(a), name: t(`characters.${a.id}.name`), title: t(`characters.${a.id}.title`) },
        2: { kind: 'ai', master: b.id, level: lv(b), name: t(`characters.${b.id}.name`), title: t(`characters.${b.id}.title`) },
      },
    }, { intro: false });
  }

  stopDemo() {
    if (this.match?.mode === 'demo' || this.root.dataset.mode === 'demo') {
      if (this.server.demo) return false; // kiosk: demo forever
      this.showTitle();
      return true;
    }
    return false;
  }

  armIdle(on = true) {
    this.disarmIdle();
    const secs = this.server.demoIdle ?? 90;
    if (!on || !secs) return;
    this.idleTimer = setTimeout(() => {
      if (this.screen?.name === 'title' && !this.overlays.length && !this.match) this.startDemo();
    }, secs * 1000);
  }

  disarmIdle() { clearTimeout(this.idleTimer); this.idleTimer = null; }

  onAnyInput() {
    if (this.root.dataset.mode === 'demo' && this.match?.mode === 'demo') {
      if (this.stopDemo()) return 'consumed';
    }
    if (this.screen?.name === 'title') this.armIdle();
    return null;
  }

  // ---------------------------------------------------------------- cinema

  async showIntro() {
    sessionStorage.setItem('gmgo.intro', '1');
    try { localStorage.setItem('gmgo.introSeen', '1'); } catch { /* ignore */ }
    this.playMusic('intro');
    await this.runCinema('playIntro');
  }

  async runCinema(fn, ...args) {
    const c = this.mods.cinema;
    if (!c || !c[fn]) return;
    this.cinemaActive = true;
    this.input.enabled = false;
    this.root.dataset.cinema = '1';
    this.renderer?.setPaused?.(true); // hidden behind the film
    const ctx = {
      t, tList: (k) => { const v = t(k); return Array.isArray(v) ? v : []; },
      audio: this.audio ? { sfx: (n, o) => this.audio.sfx(n, o), playMusic: (tr) => this.playMusic(tr), stopMusic: () => this.audio.stopMusic?.() } : null,
      scenery: this.scenery ? { set: (id) => this.scenery.set(id), pulse: (k) => this.scenery.pulse?.(k) } : null,
      animations: this.store.get('animations'),
    };
    try {
      if (fn === 'playIntro' || fn === 'playFinale') await c[fn](this.cinemaEl, ctx);
      else await c[fn](this.cinemaEl, args[0], ctx, args[1] || {});
    } catch (e) {
      console.error('cinema', e);
    } finally {
      clear(this.cinemaEl);
      this.cinemaActive = false;
      this.input.enabled = true;
      delete this.root.dataset.cinema;
      this.renderer?.setPaused?.(document.hidden);
    }
  }

  // ---------------------------------------------------------------- input

  onPoint(x, y, kind) {
    if (this.match && !this.paused && !this.overlays.length) this.match.onPoint(x, y, kind);
  }

  onAction(a, e) {
    if (this.cinemaActive) return;
    switch (a) {
      case 'fullscreen': if (!this.framed) toggleFullscreen(); return;
      case 'music': this.applySettings({ music: !this.store.get('music') }); this.toast(this.store.get('music') ? t('ui.toast.musicOn') : t('ui.toast.musicOff'), 'info'); return;
      case 'help': if (!this.overlays.some((o) => o.wrap.dataset.name === 'help')) this.showHelp(); return;
      case 'view': if (!this.overlays.length) this.toggleView(); return;
      case 'coords': this.applySettings({ coords: !this.store.get('coords') }); return;
      case 'rotateLeft': this.renderer.orbit?.(-0.08, 0); return;
      case 'rotateRight': this.renderer.orbit?.(0.08, 0); return;
      case 'tiltUp': this.renderer.orbit?.(0, -0.06); return;
      case 'tiltDown': this.renderer.orbit?.(0, 0.06); return;
      case 'zoomIn': this.renderer.zoom?.(0.92); return;
      case 'zoomOut': this.renderer.zoom?.(1.08); return;
      case 'resetCamera': this.renderer.resetCamera?.(); return;
      case 'orbit': this.renderer.orbit?.(e.dx * 0.04, e.dy * 0.03); return;
      case 'pause':
        if (this.overlays.length) { this.closeTop(); return; }
        if (this.match && this.match.mode !== 'demo') { this.pause(); return; }
        if (this.screen && this.screen.name !== 'title') { this.showTitle(); return; }
        return;
      default:
    }
    if (this.overlays.length || !this.match || this.paused) return this.menuNav(a);
    this.match.action(a, e);
  }

  /** Arrow keys move the focus between buttons in menus and dialogs. */
  menuNav(a) {
    const scope = this.overlays.length ? this.overlays[this.overlays.length - 1].wrap : this.ui;
    const items = [...scope.querySelectorAll('button:not([disabled]), select, input, [tabindex="0"]')].filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    const step = a === 'up' || a === 'left' ? -1 : a === 'down' || a === 'right' ? 1 : 0;
    if (step) {
      const tag = document.activeElement?.tagName;
      if ((tag === 'SELECT' || (tag === 'INPUT' && document.activeElement.type === 'range')) && (a === 'left' || a === 'right')) return;
      const nx = items[(i + step + items.length) % items.length];
      nx.focus();
      this.audio?.sfx?.('hover');
    } else if (a === 'place' && document.activeElement && document.activeElement !== document.body) {
      document.activeElement.click?.();
    }
  }

  onVisibility() {
    const hidden = document.hidden;
    this.scenery?.setPaused?.(hidden);
    this.renderer?.setPaused?.(hidden);
    this.audio?.setPaused?.(hidden);
    if (hidden && this.match && this.match.mode !== 'demo' && !this.paused && !this.overlays.length) this.pause();
  }

  exit() {
    this.audio?.stopMusic?.({ fade: 0.3 });
    if (this.framed) { exitToArcade('menu'); return; }
    if (this.server.exitUrl) location.href = this.server.exitUrl;
  }

  startFps() {
    const out = document.getElementById('fps');
    let frames = 0, last = performance.now();
    const loop = (now) => {
      frames++;
      if (now - last > 500) { out.textContent = Math.round(frames * 1000 / (now - last)) + ' fps'; frames = 0; last = now; }
      if (this.store.get('showFps')) this.fpsLoop = requestAnimationFrame(loop); else this.fpsLoop = null;
    };
    this.fpsLoop = requestAnimationFrame(loop);
  }
}

/** Used when no renderer module could be loaded. */
class NullRenderer {
  constructor() { this.isNull = true; }
  setSize() {} setTheme() {} setOptions() {} update() {} resize() {} setPaused() {} destroy() {}
  orbit() {} zoom() {} resetCamera() {} setAutoRotate() {}
}

const app = new App();
window.__app = app; // for debugging and the screenshot script
app.boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) { b.classList.add('failed'); b.querySelector('.boot-msg').textContent = 'Grandmaster Go could not start · Grandmaster Go kunde inte starta: ' + e.message; }
});

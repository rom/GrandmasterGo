// A match: turn flow between humans and AI masters, renderer updates,
// sounds, character reactions, counting and the result.

import { GoGame, points as enginePoints } from './engine.js';
import { t, tList } from './i18n.js';
import { el, clear, sleep, stoneIcon } from './dom.js';
import { groupsInAtari, toggleGroup, coordName } from './golocal.js';

const BLACK = 1, WHITE = 2;
const opp = (c) => 3 - c;
const colorName = (c) => (c === BLACK ? 'black' : 'white');

export class Match {
  /**
   * @param {object} app   the App (engine, ai, audio, scenery, store, renderer, ui hooks)
   * @param {object} opts  { mode: 'campaign'|'free'|'local'|'demo', size, rules, handicap,
   *                         players: {1: {kind, name, level, master}, 2: {...}}, scenario, record? }
   */
  constructor(app, opts) {
    this.app = app;
    this.opts = opts;
    this.mode = opts.mode;
    this.players = opts.players;
    // Names follow the current language (switchable mid-game from the pause menu).
    for (const c of [BLACK, WHITE]) {
      const p = this.players[c];
      if (p.master) {
        Object.defineProperty(p, 'name', { get: () => t(`characters.${p.master}.name`), enumerable: true, configurable: true });
        Object.defineProperty(p, 'title', { get: () => t(`characters.${p.master}.title`), enumerable: true, configurable: true });
      } else if (p.auto) {
        Object.defineProperty(p, 'name', { get: () => t('ui.common.you'), enumerable: true, configurable: true });
      }
    }
    this.g = new GoGame(app.E, { size: opts.size, rules: opts.rules, handicap: opts.handicap || 0, moves: opts.record || '' });
    this.n = this.g.size;
    this.cursor = null;
    this.ghost = null;
    this.marks = [];
    this.heat = null;
    this.territory = null;
    this.dead = null;
    this.phase = 'play'; // play | counting | over
    this.turnId = 0;
    this.thinking = false;
    this.lastQuote = 0;
    this.startTime = Date.now() - (opts.elapsed || 0) * 1000;
    this.numbers = new Int16Array(this.n * this.n);
    this.pendingTap = null;
    this.destroyed = false;
    this.characters = {};
    this.rebuildNumbers();
  }

  get state() { return this.g.state; }
  get human() { // the human's colour in games against the AI (null otherwise)
    const h = [BLACK, WHITE].filter((c) => this.players[c].kind === 'human');
    return h.length === 1 ? h[0] : null;
  }
  get vsAI() { return this.human !== null; }
  isAI(c) { return this.players[c].kind === 'ai'; }

  // --------------------------------------------------------------------- setup

  async start() {
    const app = this.app;
    app.renderer.setSize(this.n);
    this.buildHUD();
    this.update();
    this.saveProgress();
    this.nextTurn();
  }

  buildHUD() {
    const hud = clear(this.app.hud);
    hud.className = 'hud mode-' + this.mode;
    this.panels = {};
    for (const c of [BLACK, WHITE]) {
      const p = this.players[c];
      const side = c === BLACK ? 'b' : 'w';
      const portrait = el('div', { class: 'portrait' });
      if (p.master && this.app.characters) {
        try {
          const ch = this.app.characters.createCharacter(p.master, { view: 'portrait', animations: this.app.store.get('animations') });
          portrait.appendChild(ch.el);
          this.characters[c] = ch;
        } catch (e) { console.warn('character', e); }
      } else {
        portrait.appendChild(el('div', { class: 'portrait-human' }, stoneIcon(c, 'big-stone')));
      }
      const caps = el('span', { class: 'caps-n' }, '0');
      const bubble = el('div', { class: 'bubble', 'aria-live': 'polite' });
      const status = el('div', { class: 'p-status' });
      const panel = el('section', { class: ['player-panel', 'side-' + side, p.kind], 'aria-label': p.name },
        portrait,
        el('div', { class: 'p-info' },
          el('div', { class: 'p-name' }, stoneIcon(c), el('span', {}, p.name)),
          p.title ? el('div', { class: 'p-title' }, p.title) : null,
          el('div', { class: 'p-caps' }, el('span', { class: 'lbl' }, t('ui.hud.captures')), caps),
          status),
        bubble);
      hud.appendChild(panel);
      this.panels[c] = { panel, caps, bubble, status };
    }
    // top info bar
    this.info = el('div', { class: 'hud-info' });
    hud.appendChild(this.info);
    // action bar
    const btn = (id, icon, label, fn, extra = {}) => el('button', { class: 'hud-btn', id: 'hud-' + id, type: 'button', title: label, 'aria-label': label, onclick: fn, ...extra },
      el('span', { class: 'ico', 'aria-hidden': 'true' }, icon), el('span', { class: 'lbl' }, label));
    const actions = el('nav', { class: 'hud-actions', 'aria-label': t('ui.hud.actions') });
    if (this.mode !== 'demo') {
      actions.append(
        btn('pass', '◯', t('ui.hud.pass'), () => this.action('pass')),
        btn('undo', '↶', t('ui.hud.undo'), () => this.action('undo')),
        btn('hint', '✦', t('ui.hud.hint'), () => this.action('hint')),
        btn('estimate', '◐', t('ui.hud.estimate'), () => this.action('estimate')),
      );
    }
    actions.append(
      btn('view', '⬚', t('ui.hud.view'), () => this.app.toggleView()),
      btn('menu', '☰', t('ui.hud.menu'), () => this.app.pause()),
    );
    hud.appendChild(actions);
    this.actions = actions;
    if (this.mode === 'demo') {
      hud.appendChild(el('div', { class: 'demo-banner' }, el('span', { class: 'demo-word' }, t('ui.demo.banner')), el('span', { class: 'demo-sub' }, t('ui.demo.press'))));
    }
  }

  // ---------------------------------------------------------------- rendering

  view() {
    const st = this.state;
    const last = st.last && !st.last.pass && !st.last.resign ? { x: st.last.x, y: st.last.y } : null;
    return {
      board: st.board,
      last,
      cursor: this.cursor,
      ghost: this.ghost,
      marks: this.marks,
      territory: this.territory,
      dead: this.dead ? this.deadMask() : null,
      numbers: this.app.store.get('moveNumbers') ? this.numbers : null,
      heat: this.heat,
      prisoners: { black: st.captures[0], white: st.captures[1] },
      toPlay: st.toPlay,
    };
  }

  deadMask() {
    const m = new Uint8Array(this.n * this.n);
    for (const i of this.dead || []) m[i] = 1;
    return m;
  }

  update(events) {
    if (this.destroyed) return;
    this.app.renderer.update(this.view(), events);
    this.updateHUD();
  }

  updateHUD() {
    const st = this.state;
    if (!this.panels) return;
    this.panels[BLACK].caps.textContent = String(st.captures[0]);
    this.panels[WHITE].caps.textContent = String(st.captures[1]);
    for (const c of [BLACK, WHITE]) {
      const active = this.phase === 'play' && st.toPlay === c && !st.over;
      this.panels[c].panel.classList.toggle('active', active);
      this.panels[c].status.textContent = active && this.thinking && this.isAI(c) ? t('ui.hud.thinking') : (active ? t('ui.hud.toPlay') : '');
      this.panels[c].panel.classList.toggle('thinking', active && this.thinking && this.isAI(c));
    }
    const r = this.opts.rules;
    clear(this.info).append(
      el('span', { class: 'i-move' }, t('ui.hud.move', { n: st.moves + 1 })),
      el('span', { class: 'i-rules' }, t('ui.rules.' + r.id + '.name') + ' · ' + t('ui.hud.komi', { k: r.komi })),
      ...(st.handicap >= 2 ? [el('span', {}, t('ui.hud.handicap', { n: st.handicap }))] : []),
    );
    const myTurn = this.phase === 'play' && !st.over && !this.isAI(st.toPlay);
    for (const id of ['pass', 'hint']) {
      const b = this.actions.querySelector('#hud-' + id);
      if (b) b.disabled = !myTurn;
    }
    const u = this.actions.querySelector('#hud-undo');
    if (u) u.disabled = this.phase !== 'play' || st.moves === 0 || (this.vsAI && this.thinking && st.moves < 1);
  }

  // -------------------------------------------------------------------- turns

  nextTurn() {
    if (this.destroyed || this.phase !== 'play') return;
    const st = this.state;
    if (st.over) {
      if (st.resign) this.finish({ resign: true, winner: st.winner });
      else this.beginCounting();
      return;
    }
    this.updateHUD();
    this.app.audio?.setIntensity?.(this.intensity());
    if (this.isAI(st.toPlay)) this.aiMove();
  }

  intensity() {
    const st = this.state;
    const progress = Math.min(1, st.moves / (this.n * this.n * 0.75));
    const close = this.lastWinrate == null ? 0.5 : 1 - Math.abs(this.lastWinrate - 0.5) * 2;
    return Math.max(0, Math.min(1, progress * 0.65 + close * 0.35));
  }

  async aiMove() {
    const c = this.state.toPlay;
    const p = this.players[c];
    const token = ++this.turnId;
    this.thinking = true;
    this.updateHUD();
    const ch = this.characters[c];
    ch?.setExpression?.('think');
    ch?.lookAt?.(0, 0.8);
    const t0 = performance.now();
    let th;
    try {
      th = await this.app.ai.think(this.g, p.level, { timeScale: (this.app.store.get('aiSpeed') || 1) * (this.app.server.aiTimeScale || 1) * (this.mode === 'demo' ? 0.35 : 1) });
    } catch (e) {
      if (token !== this.turnId || this.destroyed) return;
      console.error('AI failed', e);
      th = { move: { pass: true } };
    }
    if (token !== this.turnId || this.destroyed || this.phase !== 'play') return;
    const minDelay = this.mode === 'demo' ? 450 : 650;
    const spent = performance.now() - t0;
    if (spent < minDelay) await sleep(minDelay - spent);
    while (this.app.paused && !this.destroyed) await sleep(150);
    if (token !== this.turnId || this.destroyed || this.phase !== 'play') return;
    this.thinking = false;
    if (th.winrate != null) this.lastWinrate = th.winrate;
    ch?.setExpression?.(th.winrate > 0.75 ? 'smug' : th.winrate < 0.3 ? 'worried' : 'neutral');
    const m = th.move || { pass: true };
    if (m.resign) {
      this.say(c, 'resign', true);
      this.g.resign(c);
      this.app.audio?.sfx?.('gong');
      this.finish({ resign: true, winner: opp(c) });
      return;
    }
    if (m.pass) {
      this.doPass(c);
      return;
    }
    ch?.act?.('place');
    if (this.app.store.get('animations')) await sleep(380);
    if (token !== this.turnId || this.destroyed) return;
    this.doPlay(m.x, m.y, c);
    if (th.winrate > 0.85 && Math.random() < 0.25) this.say(c, 'winning');
    else if (th.winrate < 0.2 && Math.random() < 0.25) this.say(c, 'losing');
    else if (Math.random() < 0.06) this.say(c, 'move');
  }

  doPlay(x, y, c) {
    const r = this.g.play(x, y);
    if (!r.ok) {
      this.app.audio?.sfx?.('illegal');
      if (!this.isAI(c)) this.app.toast(t('ui.illegal.' + r.error), 'warn');
      return false;
    }
    this.turnId++;
    const i = y * this.n + x;
    this.numbers[i] = this.state.moves;
    for (const s of r.captured) this.numbers[s.y * this.n + s.x] = 0;
    this.marks = [];
    this.heat = null;
    this.ghost = null;
    this.pendingTap = null;
    const audio = this.app.audio;
    audio?.sfx?.('stone', { pan: (x / (this.n - 1)) * 1.2 - 0.6 });
    const captured = r.captured;
    if (captured.length) {
      setTimeout(() => audio?.sfx?.('capture', { variant: captured.length }), 140);
      this.app.scenery?.pulse?.('capture', this.screenPoint(x, y));
      if (this.isAI(c)) this.say(c, 'capture');
      if (this.isAI(opp(c))) { this.say(opp(c), 'captured'); this.characters[opp(c)]?.act?.('gasp'); }
    }
    this.update({ placed: { x, y, color: c }, captured });
    // atari warnings
    const st = this.state;
    const ataris = groupsInAtari(st.board, this.n, opp(c));
    if (ataris.length && !captured.length) {
      setTimeout(() => audio?.sfx?.('atari'), 120);
      if (ataris.some((g) => g.stones.length >= 3)) this.app.scenery?.pulse?.('atari');
      if (this.isAI(c) && !this.isAI(opp(c))) this.say(c, 'atari');
      if (!this.isAI(opp(c)) && this.mode !== 'demo') {
        const big = ataris.reduce((a, g) => Math.max(a, g.stones.length), 0);
        if (big >= 2) this.app.toast(t('ui.toast.atari', { n: big }), 'info');
      }
    }
    this.saveProgress();
    this.nextTurn();
    return true;
  }

  /** Approximate position of a board point on screen, relative to the stage. */
  screenPoint(x, y) {
    const r = document.getElementById('board')?.getBoundingClientRect();
    if (!r || !r.width) return undefined;
    const s = Math.min(r.width, r.height) * 0.9;
    return { x: r.left + r.width / 2 + ((x + 0.5) / this.n - 0.5) * s, y: r.top + r.height / 2 + ((y + 0.5) / this.n - 0.5) * s };
  }

  doPass(c) {
    if (!this.g.pass().ok) return;
    this.turnId++;
    this.marks = [];
    this.ghost = null;
    this.app.audio?.sfx?.('pass');
    this.app.toast(t('ui.toast.pass', { who: this.players[c].name }), 'info');
    if (this.isAI(c)) this.say(c, 'pass');
    this.update({ pass: c });
    this.saveProgress();
    this.nextTurn();
  }

  // -------------------------------------------------------------------- input

  /** Pointer on the board (from the renderer). */
  onPoint(x, y, kind) {
    if (this.destroyed) return;
    if (this.phase === 'counting') {
      if (kind === 'click') this.toggleDead(x, y);
      return;
    }
    const st = this.state;
    if (this.phase !== 'play' || st.over || this.isAI(st.toPlay)) {
      if (this.ghost) { this.ghost = null; this.update(); }
      return;
    }
    if (kind === 'leave') {
      if (this.ghost) { this.ghost = null; this.update(); }
      return;
    }
    if (kind === 'hover') {
      if (!this.app.store.get('hover')) return;
      const legal = this.g.check(x, y) === '';
      const g = legal ? { x, y, color: st.toPlay } : null;
      if (JSON.stringify(g) !== JSON.stringify(this.ghost)) { this.ghost = g; this.update(); }
      return;
    }
    if (kind === 'click') {
      this.cursor = null;
      const touch = matchMedia('(pointer: coarse)').matches;
      if (touch && this.app.store.get('confirmTouch')) {
        if (!this.pendingTap || this.pendingTap.x !== x || this.pendingTap.y !== y) {
          if (this.g.check(x, y) === '') {
            this.pendingTap = { x, y };
            this.ghost = { x, y, color: st.toPlay };
            this.update();
            this.app.audio?.sfx?.('hover');
          } else {
            this.app.audio?.sfx?.('illegal');
            this.app.toast(t('ui.illegal.' + this.g.check(x, y)), 'warn');
          }
          return;
        }
      }
      this.humanPlay(x, y);
    }
  }

  humanPlay(x, y) {
    const st = this.state;
    if (this.phase !== 'play' || st.over || this.isAI(st.toPlay)) return;
    this.doPlay(x, y, st.toPlay);
  }

  /** Keyboard / gamepad actions while the match has focus. */
  action(a, e) {
    const st = this.state;
    const n = this.n;
    const moveCursor = (dx, dy) => {
      const c = this.cursor || this.ghost || { x: n >> 1, y: n >> 1 };
      this.cursor = { x: Math.max(0, Math.min(n - 1, c.x + dx)), y: Math.max(0, Math.min(n - 1, c.y + dy)) };
      if (this.phase === 'play' && !this.isAI(st.toPlay) && this.g.check(this.cursor.x, this.cursor.y) === '') this.ghost = { ...this.cursor, color: st.toPlay };
      else this.ghost = null;
      this.update();
      this.app.audio?.sfx?.('hover');
    };
    switch (a) {
      case 'up': return moveCursor(0, -1);
      case 'down': return moveCursor(0, 1);
      case 'left': return moveCursor(-1, 0);
      case 'right': return moveCursor(1, 0);
      case 'place':
        if (!this.cursor) return moveCursor(0, 0);
        if (this.phase === 'counting') return this.toggleDead(this.cursor.x, this.cursor.y);
        return this.humanPlay(this.cursor.x, this.cursor.y);
      case 'pass':
        if (this.phase === 'play' && !st.over && !this.isAI(st.toPlay) && this.mode !== 'demo') this.confirmPass();
        return;
      case 'undo': return this.undo();
      case 'hint': return this.hint();
      case 'estimate': return this.estimate();
      case 'numbers':
        this.app.store.set({ moveNumbers: !this.app.store.get('moveNumbers') });
        return this.update();
      default:
    }
  }

  async confirmPass() {
    // passing is final only after the opponent passes too; ask on the first pass
    if (this.app.store.get('animations') === false || this.state.passes > 0) return this.doPass(this.state.toPlay);
    const ok = await this.app.confirm(t('ui.confirm.pass'), t('ui.hud.pass'));
    if (ok) this.doPass(this.state.toPlay);
  }

  undo() {
    if (this.mode === 'demo' || this.phase !== 'play') return;
    const st = this.state;
    if (st.moves === 0) return;
    let n = 1;
    if (this.vsAI) {
      // take back the AI's answer and the player's move
      const last = st.last;
      n = last && last.color === this.human ? 1 : 2;
      if (this.thinking) n = 1;
      n = Math.min(n, st.moves);
      // never undo the handicap: if only AI moves remain, stop
    }
    this.turnId++;
    this.app.ai.cancelAll();
    this.thinking = false;
    if (!this.g.undo(n)) return;
    this.marks = [];
    this.heat = null;
    this.ghost = null;
    this.rebuildNumbers();
    this.app.audio?.sfx?.('back');
    this.update();
    this.saveProgress();
    this.nextTurn();
  }

  rebuildNumbers() {
    this.numbers.fill(0);
    const rec = this.g.record ? this.g.record.split(' ') : [];
    if (!rec.length) return;
    // replay with a scratch game to know captures
    const tmp = new GoGame(this.app.E, { ...this.g.setup });
    let k = 0;
    for (const mv of rec) {
      k++;
      if (mv === '-' || mv === 'R') { tmp.pass(); continue; }
      const x = mv.charCodeAt(0) - 97, y = mv.charCodeAt(1) - 97;
      const r = tmp.play(x, y);
      if (!r.ok) break;
      this.numbers[y * this.n + x] = k;
      for (const s of r.captured) this.numbers[s.y * this.n + s.x] = 0;
    }
    tmp.free();
  }

  async hint() {
    const st = this.state;
    if (this.phase !== 'play' || st.over || this.isAI(st.toPlay) || this.mode === 'demo') return;
    const token = this.turnId;
    this.app.toast(t('ui.toast.hintThinking'), 'info');
    try {
      const th = await this.app.ai.think(this.g, 'hard', { timeScale: 0.5 });
      if (token !== this.turnId) return;
      const cands = (th.candidates || []).filter((c) => !c.pass).slice(0, 3);
      this.marks = cands.map((c, i) => ({ x: c.x, y: c.y, type: 'circle', color: ['#ffd36b', '#9be38b', '#8ec5ff'][i], text: String(i + 1) }));
      if (!cands.length) this.app.toast(t('ui.toast.hintPass'), 'info');
      else this.app.toast(t('ui.toast.hint', { move: coordName(cands[0].x, cands[0].y, this.n), p: Math.round(cands[0].winrate * 100) }), 'info');
      this.app.audio?.sfx?.('chime');
      this.update();
    } catch { /* cancelled */ }
  }

  async estimate() {
    if (this.heat) { this.heat = null; this.update(); return; }
    const token = this.turnId;
    try {
      const r = await this.app.ai.ownership(this.g, this.n > 13 ? 160 : 300);
      if (token !== this.turnId) return;
      this.heat = r.ownership;
      const sc = this.g.score(r.dead);
      const who = sc.winner === BLACK ? t('ui.color.black') : sc.winner === WHITE ? t('ui.color.white') : null;
      this.app.toast(who ? t('ui.toast.estimate', { who, margin: sc.margin }) : t('ui.toast.estimateEven'), 'info');
      this.update();
    } catch { /* cancelled */ }
  }

  // ----------------------------------------------------------------- counting

  async beginCounting() {
    this.phase = 'counting';
    this.turnId++;
    this.app.audio?.sfx?.('bell');
    this.updateHUD();
    let dead = [];
    try {
      const r = await this.app.ai.ownership(this.g, this.n > 13 ? 400 : 600);
      dead = r.dead || [];
    } catch { /* keep none */ }
    if (this.destroyed) return;
    this.dead = dead;
    this.refreshCount();
    if (this.mode === 'demo') {
      await sleep(2500);
      if (!this.destroyed) this.acceptCount();
      return;
    }
    this.app.showCounting(this);
  }

  refreshCount() {
    const sc = this.g.score(this.dead || []);
    this.count = sc;
    this.territory = sc.territory;
    this.update();
    this.app.updateCounting?.(this);
  }

  toggleDead(x, y) {
    const i = y * this.n + x;
    if (!this.state.board[i]) return;
    this.dead = toggleGroup(this.dead || [], this.state.board, this.n, i);
    this.app.audio?.sfx?.('stone-soft');
    this.refreshCount();
  }

  resumePlay() {
    // the two passes are taken back; play continues
    this.g.undo(2);
    this.phase = 'play';
    this.dead = null;
    this.territory = null;
    this.rebuildNumbers();
    this.update();
    this.nextTurn();
  }

  acceptCount() {
    const sc = this.count || this.g.score(this.dead || []);
    this.finish({ resign: false, winner: sc.winner, score: sc });
  }

  // ------------------------------------------------------------------- result

  async finish(res) {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.turnId++;
    this.thinking = false;
    this.app.store.saved = null;
    this.update();
    const winner = res.winner || 0;
    const resultStr = res.resign ? (winner === BLACK ? 'B+R' : 'W+R') : res.score.result;
    const info = {
      match: this,
      winner,
      resign: res.resign,
      score: res.score || null,
      result: resultStr,
      seconds: Math.round((Date.now() - this.startTime) / 1000),
      sgf: this.g.sgf(this.players[BLACK].name, this.players[WHITE].name, resultStr),
      margin: res.resign ? null : res.score.margin,
      points: 0,
    };
    for (const c of [BLACK, WHITE]) {
      const ch = this.characters[c];
      if (!ch) continue;
      if (winner === c) { ch.setExpression?.('happy'); ch.act?.('victory'); this.say(c, 'win', true); } else if (winner) { ch.setExpression?.('sad'); ch.act?.('defeat'); this.say(c, 'lose', true); }
    }
    if (this.vsAI && winner === this.human) {
      info.points = enginePoints(this.app.E, {
        difficulty: this.players[opp(this.human)].level, size: this.n, handicap: this.state.handicap,
        playerColor: this.human, margin: res.resign ? 0 : res.score.margin, resign: !!res.resign, moves: this.state.moves,
      });
      info.submission = {
        score: info.points, difficulty: this.players[opp(this.human)].level, size: this.n, rules: this.opts.rules,
        handicap: this.state.handicap, playerColor: this.human === BLACK ? 'B' : 'W', moves: this.g.record,
        dead: res.resign ? [] : (this.dead || []), seconds: info.seconds,
      };
    }
    const good = winner && (!this.vsAI || winner === this.human);
    this.app.audio?.sfx?.(good ? 'win' : 'lose');
    this.app.scenery?.pulse?.(good ? 'win' : 'lose');
    await this.app.onMatchOver(info);
  }

  // ------------------------------------------------------------------ quotes

  say(c, kind, force = false) {
    if (!this.app.store.get('quotes') && !force) return;
    const p = this.players[c];
    if (!p.master) return;
    const now = Date.now();
    if (!force && now - this.lastQuote < 7000) return;
    const lines = tList(`characters.${p.master}.quotes.${kind}`);
    if (!lines.length) return;
    this.lastQuote = now;
    const line = lines[Math.floor(Math.random() * lines.length)];
    const b = this.panels?.[c]?.bubble;
    if (!b) return;
    b.textContent = line;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    this.characters[c]?.talk?.(Math.min(3500, 600 + line.length * 45));
    clearTimeout(this.bubbleTimer);
    this.bubbleTimer = setTimeout(() => b.classList.remove('show'), 4200);
  }

  // -------------------------------------------------------------- persistence

  saveProgress() {
    if (this.mode === 'demo' || this.phase === 'over') return;
    this.app.store.saved = {
      opts: { ...this.opts, record: undefined },
      record: this.g.record,
      elapsed: Math.round((Date.now() - this.startTime) / 1000),
      date: new Date().toISOString(),
    };
  }

  destroy() {
    this.destroyed = true;
    this.turnId++;
    this.app.ai?.cancelAll?.();
    for (const ch of Object.values(this.characters)) ch.destroy?.();
    this.characters = {};
    clearTimeout(this.bubbleTimer);
    this.g.free();
    clear(this.app.hud);
  }
}

export { BLACK, WHITE, opp, colorName };

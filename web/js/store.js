// Persistent client state in localStorage: settings, profile, campaign
// progress, a saved game in progress. Defaults come from the server
// (/api/config), which takes them from the command line / config file.

const KEY = 'gmgo.settings';
const PROFILE = 'gmgo.profile';
const CAMPAIGN = 'gmgo.campaign';
const SAVED = 'gmgo.saved';

/** Actions that can be bound to keys (two slots each). */
export const ACTIONS = [
  'up', 'down', 'left', 'right', 'place', 'pass', 'undo', 'hint', 'estimate',
  'view', 'rotateLeft', 'rotateRight', 'tiltUp', 'tiltDown', 'zoomIn', 'zoomOut', 'resetCamera',
  'coords', 'numbers', 'pause', 'help', 'fullscreen', 'music',
];

export const DEFAULT_KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  place: ['Space', 'Enter'],
  pass: ['KeyP', ''],
  undo: ['KeyU', 'Backspace'],
  hint: ['KeyH', ''],
  estimate: ['KeyE', ''],
  view: ['KeyV', ''],
  rotateLeft: ['KeyQ', 'Comma'],
  rotateRight: ['KeyR', 'Period'],
  tiltUp: ['PageUp', ''],
  tiltDown: ['PageDown', ''],
  zoomIn: ['Equal', 'NumpadAdd'],
  zoomOut: ['Minus', 'NumpadSubtract'],
  resetCamera: ['KeyC', ''],
  coords: ['KeyO', ''],
  numbers: ['KeyN', ''],
  pause: ['Escape', 'F10'],
  help: ['F1', 'Slash'],
  fullscreen: ['KeyF', 'F11'],
  music: ['KeyM', ''],
};

/** Built-in defaults; the server's /api/config overrides some. */
export function baseSettings(server = {}) {
  return {
    lang: server.language && server.language !== 'auto' ? server.language : null,
    difficulty: server.defaultDifficulty || 'normal',
    boardSize: server.boardSize || 19,
    rules: server.rules || 'japanese',
    komi: server.komi ?? null, // null = the rule set's komi
    handicap: 0,
    playerColor: 'black', // black | white | random
    view: server.view || '3d',
    theme: server.theme || 'lacquer',
    boardWood: server.boardWood || 'kaya',
    stones: server.stones || 'classic',
    scenario: server.scenario || 'auto',
    accent: '', // custom accent colour ('' = theme)
    boardColor: '', // custom board tint ('' = wood)
    lineColor: '',
    coords: true,
    moveNumbers: false,
    hover: true,
    confirmTouch: false, // tap twice to place on touch screens
    animations: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    intro: 'once', // always | once | never
    quotes: true, // opponents talk
    musicVolume: server.musicVolume ?? 0.6,
    sfxVolume: server.sfxVolume ?? 0.8,
    music: true,
    muted: false,
    aiSpeed: 1, // multiplies thinking time
    keys: structuredClone(DEFAULT_KEYS),
    gamepad: true,
    showFps: false,
  };
}

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ }
}

export class Store {
  constructor(server) {
    this.defaults = baseSettings(server);
    const saved = read(KEY, {});
    this.settings = { ...this.defaults, ...saved, keys: { ...this.defaults.keys, ...(saved.keys || {}) } };
    this.listeners = new Set();
  }

  get(k) { return this.settings[k]; }

  set(patch) {
    Object.assign(this.settings, patch);
    write(KEY, this.settings);
    for (const cb of this.listeners) cb(patch, this.settings);
  }

  onChange(cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }

  resetSettings() {
    const lang = this.settings.lang;
    this.settings = { ...structuredClone(this.defaults), lang };
    write(KEY, this.settings);
    for (const cb of this.listeners) cb({ ...this.settings }, this.settings);
  }

  resetKeys() { this.set({ keys: structuredClone(DEFAULT_KEYS) }); }

  // profile ----------------------------------------------------------------
  get profile() { return read(PROFILE, { name: '', games: 0, wins: 0 }); }
  set profile(p) { write(PROFILE, p); }

  // campaign ---------------------------------------------------------------
  get campaign() { return read(CAMPAIGN, { beaten: [], finale: false }); }
  set campaign(c) { write(CAMPAIGN, c); }
  beat(masterId) {
    const c = this.campaign;
    if (!c.beaten.includes(masterId)) c.beaten.push(masterId);
    this.campaign = c;
    return c;
  }

  // saved game -------------------------------------------------------------
  get saved() { return read(SAVED, null); }
  set saved(g) { if (g) write(SAVED, g); else { try { localStorage.removeItem(SAVED); } catch { /* ignore */ } } }
}

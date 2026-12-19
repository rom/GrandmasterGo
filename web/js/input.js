// Keyboard and gamepad input mapped to the bindable actions of store.js.

import { ACTIONS } from './store.js';

const PAD = { // standard gamepad mapping → action
  12: 'up', 13: 'down', 14: 'left', 15: 'right',
  0: 'place', 1: 'pass', 2: 'hint', 3: 'view',
  4: 'rotateLeft', 5: 'rotateRight', 6: 'zoomOut', 7: 'zoomIn',
  8: 'undo', 9: 'pause', 10: 'estimate', 11: 'resetCamera',
};
const REPEAT = new Set(['up', 'down', 'left', 'right', 'rotateLeft', 'rotateRight', 'zoomIn', 'zoomOut', 'tiltUp', 'tiltDown']);

/** Human-readable label for a KeyboardEvent.code. */
export function keyLabel(code) {
  if (!code) return '—';
  const map = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Enter: 'Enter',
    Escape: 'Esc', Backspace: '⌫', Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=',
    NumpadAdd: 'Num +', NumpadSubtract: 'Num -', PageUp: 'PgUp', PageDown: 'PgDn',
    ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl', Tab: 'Tab',
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export class Input {
  /**
   * @param {object} store  the settings store (keys, gamepad)
   * @param {(action:string, e?:Event)=>void} onAction
   */
  constructor(store, onAction) {
    this.store = store;
    this.onAction = onAction;
    this.enabled = true;
    this.capture = null; // function(code) while rebinding
    this.padState = {};
    this.padRepeat = {};
    this.onAny = null; // called for any key/pointer/pad input (demo exit, idle timer)
    this.keydown = this.keydown.bind(this);
    window.addEventListener('keydown', this.keydown);
    this.pollPad = this.pollPad.bind(this);
    this.raf = requestAnimationFrame(this.pollPad);
    const any = () => this.onAny && this.onAny();
    window.addEventListener('pointerdown', any, { passive: true });
    window.addEventListener('wheel', any, { passive: true });
    this.lastPad = 0;
  }

  actionFor(code) {
    const keys = this.store.get('keys');
    for (const a of ACTIONS) {
      const k = keys[a];
      if (k && (k[0] === code || k[1] === code)) return a;
    }
    return null;
  }

  keydown(e) {
    if (this.capture) {
      e.preventDefault();
      e.stopPropagation();
      const cb = this.capture;
      this.capture = null;
      cb(e.code === 'Escape' ? null : e.code);
      return;
    }
    if (this.onAny && this.onAny(e) === 'consumed') { e.preventDefault(); return; }
    if (!this.enabled) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') && e.code !== 'Escape') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const a = this.actionFor(e.code);
    if (!a) return;
    if (e.repeat && !REPEAT.has(a)) return;
    // let focused buttons handle Enter/Space themselves outside the board
    if ((a === 'place') && t && t.tagName === 'BUTTON') return;
    e.preventDefault();
    this.onAction(a, e);
  }

  /** Waits for the next key; resolves with its code, or null (Esc). */
  captureKey() {
    return new Promise((resolve) => { this.capture = resolve; });
  }

  pollPad(now) {
    this.raf = requestAnimationFrame(this.pollPad);
    if (!this.store.get('gamepad') || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (const gp of pads) {
      if (!gp || gp.mapping !== 'standard') continue;
      gp.buttons.forEach((b, i) => {
        const a = PAD[i];
        if (!a) return;
        const id = gp.index + ':' + i;
        const down = b.pressed;
        if (down && !this.padState[id]) {
          this.padRepeat[id] = now + 380;
          if (this.onAny) this.onAny();
          if (this.enabled) this.onAction(a);
        } else if (down && REPEAT.has(a) && now > this.padRepeat[id]) {
          this.padRepeat[id] = now + 110;
          if (this.enabled) this.onAction(a);
        }
        this.padState[id] = down;
      });
      // left stick → cursor
      const [ax, ay] = gp.axes;
      const dz = 0.5;
      const dir = Math.abs(ax) > Math.abs(ay) ? (ax > dz ? 'right' : ax < -dz ? 'left' : null) : (ay > dz ? 'down' : ay < -dz ? 'up' : null);
      const id = gp.index + ':stick';
      if (dir) {
        if (this.padState[id] !== dir || now > this.padRepeat[id]) {
          this.padRepeat[id] = now + (this.padState[id] === dir ? 120 : 380);
          this.padState[id] = dir;
          if (this.onAny) this.onAny();
          if (this.enabled) this.onAction(dir);
        }
      } else this.padState[id] = null;
      // right stick → camera
      const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
      if (Math.abs(rx) > 0.25 || Math.abs(ry) > 0.25) {
        if (this.enabled) this.onAction('orbit', { dx: rx, dy: ry });
      }
    }
  }

  destroy() {
    window.removeEventListener('keydown', this.keydown);
    cancelAnimationFrame(this.raf);
  }
}

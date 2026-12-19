// Small board helpers in JS for the UI (atari warnings, dead-group
// toggling). The authoritative rules live in the Go engine.

/** Returns the group (array of indices) containing index i. */
export function groupAt(board, n, i) {
  const c = board[i];
  if (!c) return [];
  const seen = new Uint8Array(n * n);
  const out = [];
  const stack = [i];
  seen[i] = 1;
  while (stack.length) {
    const p = stack.pop();
    out.push(p);
    const x = p % n, y = (p / n) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const q = ny * n + nx;
      if (!seen[q] && board[q] === c) { seen[q] = 1; stack.push(q); }
    }
  }
  return out;
}

/** Liberties of a group. */
export function liberties(board, n, group) {
  const libs = new Set();
  for (const p of group) {
    const x = p % n, y = (p / n) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const q = ny * n + nx;
      if (!board[q]) libs.add(q);
    }
  }
  return libs;
}

/** Groups of colour c that are in atari: [{stones, lib}]. */
export function groupsInAtari(board, n, c) {
  const seen = new Uint8Array(n * n);
  const out = [];
  for (let i = 0; i < n * n; i++) {
    if (board[i] !== c || seen[i]) continue;
    const g = groupAt(board, n, i);
    for (const p of g) seen[p] = 1;
    const libs = liberties(board, n, g);
    if (libs.size === 1) out.push({ stones: g, lib: [...libs][0] });
  }
  return out;
}

/** Expands a dead list so that whole groups (and their chains inside the
 * same territory) toggle together: here simply whole groups. */
export function toggleGroup(dead, board, n, i) {
  const g = groupAt(board, n, i);
  if (!g.length) return dead;
  const set = new Set(dead);
  const isDead = set.has(i);
  for (const p of g) { if (isDead) set.delete(p); else set.add(p); }
  return [...set].sort((a, b) => a - b);
}

export const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
export function coordName(x, y, n) { return LETTERS[x] + (n - y); }

// Tiny DOM helpers (no framework). Never builds markup from untrusted
// strings: text always goes through textContent.

/**
 * el('button', {class: 'btn', onclick: fn, dataset: {x: 1}}, 'text', child…)
 * Attributes starting with "on" become listeners; "class" accepts arrays;
 * "style" is not supported (CSP) – use classes or el.style from JS.
 */
export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (k === 'text') node.textContent = v;
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(node, c);
    else if (c instanceof Node) node.appendChild(c);
    else node.appendChild(document.createTextNode(String(c)));
  }
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Creates an SVG element with attributes. */
export function svg(tag, attrs = {}, ...children) {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  for (const c of children) if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return n;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Resolves on the next animation frame(s). */
export const frame = (n = 1) => new Promise((r) => {
  const step = () => (--n <= 0 ? r() : requestAnimationFrame(step));
  requestAnimationFrame(step);
});

/** Small stone icon (SVG) for HUD and lists. color 1 black, 2 white. */
export function stoneIcon(color, cls = 'stone-ico') {
  const g = color === 1
    ? ['#5a5a60', '#101012']
    : ['#ffffff', '#d9d2c2'];
  const id = 'sg' + color;
  return svg('svg', { class: cls, viewBox: '0 0 20 20', 'aria-hidden': 'true' },
    svg('defs', {}, svg('radialGradient', { id, cx: '35%', cy: '30%', r: '75%' },
      svg('stop', { offset: '0', 'stop-color': g[0] }), svg('stop', { offset: '1', 'stop-color': g[1] }))),
    svg('circle', { cx: 10, cy: 11, r: 8.5, fill: 'rgba(0,0,0,.35)' }),
    svg('circle', { cx: 10, cy: 10, r: 8.5, fill: `url(#${id})` }));
}

export function formatDate(iso, lang) {
  try { return new Date(iso).toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric' }); } catch { return iso; }
}

/** Toggles fullscreen on the document. */
export function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

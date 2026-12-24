// Internationalisation: English and Swedish.
//
// Strings live in JSON files, one per module and language:
//   web/i18n/<lang>/<module>.json   e.g. web/i18n/sv/ui.json
// Each file holds an object; its keys are reached as "<module>.<path>",
// e.g. t('ui.menu.play') or t('characters.haru.name').
// Placeholders use {name}: t('ui.score.margin', { n: 3.5 }).
// Plural forms: a value may be an object {one, other}; pass { count }.

export const LANGUAGES = [
  { id: 'en', name: 'English', flag: 'GB' },
  { id: 'sv', name: 'Svenska', flag: 'SE' },
];

export const MODULES = ['ui', 'help', 'characters', 'cinema', 'scenery', 'audio'];

const tables = {}; // lang -> module -> object
let lang = 'en';
const listeners = new Set();

/** The language to start in: the player's saved choice, the first of the
 *  browser's languages the game has, the server's default, English. */
export function firstLanguage(saved, server, wanted = navigator.languages || [navigator.language]) {
  const known = (l) => LANGUAGES.map((l) => l.id).find((x) => x === String(l || '').toLowerCase().split('-')[0]);
  return known(saved) || wanted.map(known).find(Boolean) || known(server) || 'en';
}

async function loadLang(l, base) {
  if (tables[l]) return;
  const out = {};
  await Promise.all(MODULES.map(async (m) => {
    try {
      const r = await fetch(`${base}i18n/${l}/${m}.json`, { cache: 'no-cache' });
      if (r.ok) out[m] = await r.json();
    } catch { /* a missing module falls back to English, then the key */ }
  }));
  tables[l] = out;
}

let baseURL = '';

/** Loads English (fallback) and the preferred language. */
export async function initI18n({ base = '', language, server } = {}) {
  baseURL = base;
  lang = firstLanguage(language, server);
  await loadLang('en', base);
  if (lang !== 'en') await loadLang(lang, base);
  document.documentElement.lang = lang;
  return lang;
}

export function getLang() { return lang; }

export async function setLang(l) {
  if (!LANGUAGES.some((x) => x.id === l)) return;
  await loadLang(l, baseURL);
  lang = l;
  document.documentElement.lang = l;
  for (const cb of listeners) { try { cb(l); } catch (e) { console.error(e); } }
}

export function onLangChange(cb) { listeners.add(cb); return () => listeners.delete(cb); }

function lookup(l, key) {
  const parts = key.split('.');
  let v = tables[l];
  for (const p of parts) {
    if (v == null || typeof v !== 'object') return undefined;
    v = v[p];
  }
  return v;
}

/** Translates key. Missing keys return the key itself (visible in testing). */
export function t(key, params) {
  let v = lookup(lang, key);
  if (v === undefined) v = lookup('en', key);
  if (v === undefined) return key;
  if (v && typeof v === 'object' && !Array.isArray(v) && params && 'count' in params) {
    const rule = new Intl.PluralRules(lang).select(params.count);
    v = v[rule] ?? v.other ?? Object.values(v)[0];
  }
  if (typeof v !== 'string') return v; // arrays/objects (e.g. lists of quotes)
  if (!params) return v;
  return v.replace(/\{(\w+)\}/g, (m, k) => (k in params ? fmt(params[k]) : m));
}

/** Like t but always returns an array (for lists of quotes, lines …). */
export function tList(key) {
  const v = t(key);
  return Array.isArray(v) ? v : [];
}

function fmt(x) {
  if (typeof x === 'number') return new Intl.NumberFormat(lang).format(x);
  return String(x);
}

/** Applies translations to elements with data-i18n="key" (textContent) and
 *  data-i18n-attr="attr:key;attr2:key2". */
export function translateDOM(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [a, k] = pair.split(':');
      if (a && k) el.setAttribute(a.trim(), t(k.trim()));
    }
  });
}

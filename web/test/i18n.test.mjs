// Every translation key exists in both languages, placeholders match, and
// every t('…') literal used by the client resolves in English.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { firstLanguage } from '../js/i18n.js';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['en', 'sv'];
const load = (l) => Object.fromEntries(readdirSync(join(web, 'i18n', l)).filter((f) => f.endsWith('.json'))
  .map((f) => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(join(web, 'i18n', l, f), 'utf8'))]));

function flatten(o, p = '', out = {}) {
  if (Array.isArray(o)) { out[p] = o; return out; }
  if (o && typeof o === 'object') {
    // plural objects {one, other} are leaves
    const ks = Object.keys(o);
    if (ks.length && ks.every((k) => ['zero', 'one', 'other'].includes(k))) { out[p] = o; return out; }
    for (const k of ks) flatten(o[k], p ? `${p}.${k}` : k, out);
    return out;
  }
  out[p] = o;
  return out;
}

const tables = Object.fromEntries(LANGS.map((l) => [l, flatten(load(l))]));
const placeholders = (v) => [...JSON.stringify(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('both languages have the same keys', () => {
  const en = Object.keys(tables.en), sv = Object.keys(tables.sv);
  assert.deepEqual(en.filter((k) => !(k in tables.sv)), [], 'missing in sv');
  assert.deepEqual(sv.filter((k) => !(k in tables.en)), [], 'missing in en');
});

test('placeholders match between languages', () => {
  const bad = Object.keys(tables.en).filter((k) => k in tables.sv && !Array.isArray(tables.en[k]) && placeholders(tables.en[k]) !== placeholders(tables.sv[k]));
  assert.deepEqual(bad, []);
});

test('no empty strings', () => {
  for (const l of LANGS) {
    const bad = Object.entries(tables[l]).filter(([, v]) => v === '' || v == null).map(([k]) => k);
    assert.deepEqual(bad, [], l);
  }
});

test('literal keys used in the client exist', () => {
  const js = readdirSync(join(web, 'js')).filter((f) => f.endsWith('.js'));
  const missing = new Set();
  for (const f of js) {
    const src = readFileSync(join(web, 'js', f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/\bt(?:List)?\(\s*'([a-z]+\.[A-Za-z0-9_.-]+)'/g)) {
      const k = m[1];
      if (/[._]$/.test(k)) continue; // prefix of a computed key
      const hit = k in tables.en || Object.keys(tables.en).some((x) => x.startsWith(k + '.'));
      if (!hit) missing.add(`${f}: ${k}`);
    }
  }
  assert.deepEqual([...missing], []);
});

test('language order: saved choice, browser, server, English', () => {
  assert.equal(firstLanguage('en', 'sv', ['sv-SE']), 'en');
  assert.equal(firstLanguage('', 'en', ['fi', 'sv-SE', 'en']), 'sv');
  assert.equal(firstLanguage('', 'sv', ['en-GB', 'sv']), 'en');
  assert.equal(firstLanguage('', 'sv', ['fi', 'fr']), 'sv');
  assert.equal(firstLanguage('', undefined, ['fi']), 'en');
});

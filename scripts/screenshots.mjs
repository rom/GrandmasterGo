#!/usr/bin/env node
// Takes the README screenshots (docs/images/*.jpg) from a running server.
//
//   ./bin/grandmastergo -port 8080 -sandbox=false &
//   node scripts/screenshots.mjs [http://localhost:8080/]
//
// Needs Node 20+ and Playwright with Chromium (resolved from the global
// installation as well as a local one). ImageMagick's montage, if present,
// adds the scenery and masters contact sheets.

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  const root = execFileSync('npm', ['root', '-g']).toString().trim();
  ({ chromium } = require(join(root, 'playwright')));
}

const url = process.argv[2] || 'http://localhost:8080/';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'images');
mkdirSync(out, { recursive: true });

const OPENING19 = 'pd dp pq dd fq cn qj jp nc qf pf qg qc pg of og nf ng mg mf ne lg rd dj cf ce df fc dc cc cd bd ec db ed ip hq iq hr jr qn np nq mp';
const OPENING13 = 'jd dj jj dd kh ck cg ic jg ej gc hd';
const OPENING9 = 'ee cg gc cc dd gf ff fg dg';

const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// One browser per section: with software GL a previous section's GPU work
// can otherwise still be draining when the next one starts.
async function open(viewport, { lang = 'en', settings = {} } = {}) {
  const browser = await launch();
  const ctx0 = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: lang === 'sv' ? 'sv-SE' : 'en-US' });
  await ctx0.addInitScript(([s]) => {
    localStorage.setItem('gmgo.settings', JSON.stringify({ intro: 'never', ...s }));
  }, [{ lang, ...settings }]);
  const ctx = { close: () => browser.close() };
  const page = await ctx0.newPage();
  page.on('pageerror', (e) => console.warn('page error:', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__app?.presets && document.querySelector('[data-screen="title"], .title-screen'), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  return { ctx, page };
}

const shot = async (page, name, wait = 1500) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 84 });
  console.log('wrote', name);
};

async function match(page, opts) {
  await page.evaluate(async (o) => {
    const app = window.__app;
    const { t } = await import('./js/i18n.js');
    const m = app.masters.find((x) => x.id === o.master);
    const human = { kind: 'human', name: 'Player' };
    const ai = { kind: 'ai', master: m.id, level: m.difficulty, name: t(`characters.${m.id}.name`) };
    await app.startMatch({
      mode: 'free', size: o.size, rules: { ...app.presets.rules[o.rules] }, handicap: 0, scenario: o.scenario || m.scenario,
      music: m.music, master: m.id, record: o.record, players: o.white ? { 1: ai, 2: human } : { 1: human, 2: ai },
    }, { intro: false });
  }, opts);
  await page.waitForFunction(() => window.__app.match && !window.__app.match.thinking, null, { timeout: 60000 });
}

// --- desktop 16:9
{
  const { ctx, page } = await open({ width: 1600, height: 900 });
  await shot(page, 'title');
  await page.evaluate(() => window.__app.showCampaign());
  await shot(page, 'campaign');

  await match(page, { master: 'kage', size: 19, rules: 'japanese', record: OPENING19, white: true });
  await shot(page, 'game-3d', 2500);
  await page.evaluate(() => window.__app.match.estimate?.());
  await shot(page, 'estimate', 6000);

  await page.evaluate(() => window.__app.applySettings({ view: '2d' }));
  await match(page, { master: 'wei', size: 13, rules: 'chinese', record: OPENING13 });
  await shot(page, 'game-2d', 2500);

  await page.evaluate(() => window.__app.applySettings({ view: '3d' }));
  await page.evaluate(() => window.__app.showSettings('display'));
  await shot(page, 'settings');
  await page.evaluate(() => { window.__app.closeTop(); window.__app.showHelp(); });
  await shot(page, 'help');
  await page.evaluate(() => window.__app.closeTop());

  // films
  await page.evaluate(() => { window.__app.showTitle(); window.__app.applySettings({ animations: true }); });
  await page.evaluate(() => { window.__app.runCinema('playMatchIntro', 'ryujin'); });
  await shot(page, 'film-ryujin', 5200);

  // every scenery behind an empty title
  for (const id of ['garden', 'korean', 'castle', 'chinese', 'japanese', 'dragon']) {
    await page.evaluate(async (s) => {
      const app = window.__app;
      app.closeCinema?.();
      document.body.classList.add('shot-clean');
      await app.scenery.set(s);
    }, id);
    await page.waitForTimeout(2000);
    await page.locator('#scenery').screenshot({ path: join(out, `scenery-${id}.jpg`), type: 'jpeg', quality: 84 });
  }
  await ctx.close();
}

// --- masters, full figures
{
  const { ctx, page } = await open({ width: 600, height: 900 });
  for (const id of ['haru', 'minji', 'akane', 'wei', 'kage', 'ryujin']) {
    await page.evaluate(async (m) => {
      const { createCharacter } = await import('./js/characters.js');
      document.querySelectorAll('.shot-char').forEach((n) => n.remove());
      const c = createCharacter(m, { view: 'full', animations: false });
      const box = document.createElement('div');
      box.className = 'shot-char';
      box.appendChild(c.el);
      document.body.appendChild(box);
    }, id);
    await page.waitForTimeout(500);
    await page.locator('.shot-char').screenshot({ path: join(out, `master-${id}.jpg`), type: 'jpeg', quality: 86 });
  }
  await ctx.close();
}

// --- phone (portrait) and Swedish
{
  const { ctx, page } = await open({ width: 390, height: 844 }, { settings: { view: '3d' } });
  await match(page, { master: 'haru', size: 9, rules: 'japanese', record: OPENING9 });
  await shot(page, 'phone-game', 2500);
  await ctx.close();
}
{
  const { ctx, page } = await open({ width: 1600, height: 900 }, { lang: 'sv' });
  await shot(page, 'title-sv');
  await ctx.close();
}
{
  const { ctx, page } = await open({ width: 3840, height: 2160 });
  await match(page, { master: 'ryujin', size: 19, rules: 'chinese', record: OPENING19, white: true });
  await page.screenshot({ path: join(out, 'tv-4k.jpg'), type: 'jpeg', quality: 70, scale: 'css', clip: { x: 0, y: 0, width: 3840, height: 2160 } });
  console.log('wrote tv-4k');
  await ctx.close();
}

// contact sheets
try {
  const ids = ['garden', 'korean', 'castle', 'chinese', 'japanese', 'dragon'];
  execFileSync('montage', [...ids.map((i) => join(out, `scenery-${i}.jpg`)), '-tile', '3x2', '-geometry', '640x360+4+4', '-background', '#120d0a', '-quality', '84', join(out, 'scenery.jpg')]);
  execFileSync('montage', [...['haru', 'minji', 'akane', 'wei', 'kage', 'ryujin'].map((i) => join(out, `master-${i}.jpg`)), '-tile', '6x1', '-geometry', '300x450+4+4', '-background', '#120d0a', '-quality', '86', join(out, 'masters.jpg')]);
  console.log('wrote scenery.jpg, masters.jpg');
} catch (e) {
  console.warn('montage not available:', e.message);
}

import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [], checks = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
await page.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.hostname !== 'game.test') return route.abort();
  const name = path.join('dist', decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.ttf': 'font/ttf' };
  try { await route.fulfill({ status: 200, contentType: types[path.extname(name)] || 'application/octet-stream', body: await fs.readFile(name) }); }
  catch { await route.fulfill({ status: 404, body: 'not found' }); }
});
try {
  await page.goto('http://game.test/?sandbox&patch-test=1&nosound&nomusic&nopad&q=low', { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  checks.push({ name: 'New spells are absent from the starting bar', ok: await page.evaluate(() => ['dragon', 'indra', 'shapeshifter'].every(k => !window.lab.spells.bar.includes(window.lab.keyIndex(k)))) });
  checks.push({ name: 'Shapeshifter is in the sandbox spellbook', ok: await page.evaluate(() => window.lab.keyIndex('shapeshifter') >= 0) });
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => window.lab.book.shown, null, { timeout: 10000 });
  checks.push({ name: 'Tab opens the spellbook', ok: await page.evaluate(() => window.lab.book.shown) });
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => !window.lab.book.shown, null, { timeout: 10000 });
  await page.evaluate(() => { const L = window.lab; L.spells.select(L.keyIndex('shapeshifter')); L.spells.press(); L.step(.08); L.spells.release(); });
  checks.push({ name: 'Casting opens three wheels', ok: await page.locator('#shape-wheel .form:visible').count() === 3 });
  await page.screenshot({ path: 'shots/shapeshifter-wheel.png' });
  for (const [i, id] of ['mahoraga', 'orvane', 'hyperion'].entries()) {
    await page.evaluate(() => window.lab.shapeshifter.open());
    await page.locator(`#shape-wheel [data-form="${i}"]`).click();
    await page.waitForFunction(expected => window.lab.shapeshifter.form === expected, id, { timeout: 120000 });
    checks.push({ name: `${id} transformation`, ok: await page.evaluate(expected => window.lab.shapeshifter.form === expected && !document.getElementById('shape-bar').hidden, id) });
    await page.screenshot({ path: `shots/shapeshifter-${id}.png` });
    if (i === 0) {
      await page.keyboard.press('Digit2');
      checks.push({ name: 'Number keys choose form attacks', ok: await page.evaluate(() => window.lab.shapeshifter.ability === 1) });
      const from = await page.evaluate(() => window.lab.walker.feet.clone().toArray());
      await page.keyboard.down('KeyW');
      await page.evaluate(() => window.lab.step(.25));
      await page.keyboard.up('KeyW');
      const to = await page.evaluate(() => window.lab.walker.feet.clone().toArray());
      checks.push({ name: 'Transformed player can move', ok: Math.hypot(to[0] - from[0], to[2] - from[2]) > .05 });
    }
    for (let move = 0; move < 6; move++) {
      const result = await page.evaluate(move => { const L = window.lab, S = L.shapeshifter; L.resetMeadow; document.querySelector(`#shape-bar [data-move="${move}"]`)?.click(); const before = S.ability; const ok = S.cast(); L.step(.05); return { before, ok }; }, move);
      checks.push({ name: `${id} ${move + 1} casts`, ok: result.before === move && result.ok });
    }
    await page.screenshot({ path: `shots/shapeshifter-${id}-combat.png` });
  }
  await page.keyboard.press('Digit0');
  checks.push({ name: 'Returns to Warden', ok: await page.evaluate(() => !window.lab.shapeshifter.active && document.getElementById('shape-bar').hidden) });
  await page.evaluate(() => {
    localStorage.setItem('small-magic.bar', JSON.stringify(['dragon', 'indra', 'shapeshifter', 'fire', 'explosion', 'time', 'cleave', 'purple', 'atomic']));
    localStorage.removeItem('small-magic.bar.new-spells-opt-in');
  });
  await page.goto('http://game.test/?sandbox&nosound&nomusic&nopad&q=low', { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  checks.push({ name: 'Earlier saved defaults migrate to the original bar', ok: await page.evaluate(() => ['fire', 'frost', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'purple', 'atomic'].every((k, i) => window.lab.spells.bar[i] === window.lab.keyIndex(k))) });
  await page.evaluate(() => window.lab.spells.carry(2, window.lab.keyIndex('shapeshifter')));
  await page.reload({ waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  checks.push({ name: 'Spellbook opt-in persists after reload', ok: await page.evaluate(() => window.lab.spells.bar[2] === window.lab.keyIndex('shapeshifter')) });
  console.log(JSON.stringify({ checks, errors }, null, 2));
  if (errors.length || checks.some(c => !c.ok)) process.exitCode = 1;
} finally { await Promise.race([browser.close(), new Promise(resolve => setTimeout(resolve, 5000))]); process.exit(process.exitCode ?? 0); }

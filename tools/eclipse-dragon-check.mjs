import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';

guard(chromium);
const browser = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error' && !message.text().includes('404')) errors.push(message.text()); });
page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
await page.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.hostname !== 'game.test') return route.abort();
  const name = path.join('dist', decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.ttf': 'font/ttf' };
  try { await route.fulfill({ status: 200, contentType: types[path.extname(name)] || 'application/octet-stream', body: await fs.readFile(name) }); }
  catch { await route.fulfill({ status: 404, body: 'not found' }); }
});
try {
  await page.goto('http://game.test/?sandbox&nowizard&capture&nosound&nomusic&nopad&q=low', { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const results = await page.evaluate(() => {
    const L = window.lab, D = L.dragon, S = L.spells, T = L.THREE, results = [];
    const check = (ok, name, detail) => results.push({ ok: Boolean(ok), name, detail });
    const tick = seconds => { for (let t = 0; t < seconds - 1e-6; t += 0.05) L.step(0.05); };
    const select = key => S.select(L.keyIndex(key));
    check(Boolean(D && S && L.keyIndex('indra') >= 0 && L.keyIndex('smite') >= 0), 'Eclipse keeps its spells and adds both new spells');
    select('dragon'); S.press(); tick(0.1); S.release(); tick(0.1);
    check(D.active && D.root.visible, 'Dragon Summon starts a visible encounter');
    check(['Neck','Head','LeftWing','RightWing','Tail'].every(k => D.bones[k]), 'Dragon has an articulated body');
    const seen = new Set(); let max = -Infinity;
    const saved = L.walker.feet.clone(); L.walker.feet.set(500, 200, 500);
    for (let i = 0; i < 1050; i++) { D.update(0.05, 0.05); seen.add(D.phase); max = Math.max(max, D.root.position.y); }
    check(['volley','climb','dive','land','breath','stomp','takeoff'].every(p => seen.has(p)), 'Dragon flies, lands and uses four attacks', [...seen]);
    check(Math.abs(max - D.ceiling) < 0.1, 'Dragon reaches the sky ceiling');
    L.walker.feet.copy(saved); D.clear(); D.summon();
    L.time.toggle(); tick(1.6);
    check(D.frozen && Math.abs(D.bones.Neck.rotation.z) > 0.1, 'The World freezes dragon with a neck tilt');
    select('indra'); S.press(); tick(3.6);
    check(D.charge === 1, 'Indra spear fully charges while time is stopped');
    S.release(); tick(0.1);
    check(D.charge === 0, 'Releasing Indra throws the spear');
    D.clear(); L.time.end(); D.summon(); L.walker.feet.set(500, 200, 500);
    const aim = () => D.centre.clone().sub(L.camera.position).normalize();
    D.arrow(true, 3.6, null, aim()); D.arrow(false, 0, null, aim());
    for (let i = 0; i < 30; i++) D.update(0.05, 0.05);
    check(D.health === 600, 'A full spear hit takes half the dragon life', D.health);
    for (let i = 0; i < 50; i++) D.update(0.05, 0.05);
    D.arrow(true, 3.6, null, aim()); D.arrow(false, 0, null, aim());
    for (let i = 0; i < 30; i++) D.update(0.05, 0.05);
    check(D.phase === 'victory' && D.health === 0, 'Two full hits defeat the dragon');
    L.walker.feet.copy(saved);
    D.clear(); L.time.end(); L.resetMeadow();
    check(!D.active && !D.root.visible, 'Reset removes the dragon');
    return results;
  });
  await fs.mkdir('shots', { recursive: true });
  await page.evaluate(() => { const L = window.lab; L.dragon.summon(); for (let i = 0; i < 65; i++) L.step(0.05); });
  await page.screenshot({ path: 'shots/eclipse-dragon.png' });
  await page.evaluate(() => { const L = window.lab; L.time.toggle(); for (let i = 0; i < 35; i++) L.step(0.05); L.spells.select(L.keyIndex('indra')); L.spells.press(); for (let i = 0; i < 72; i++) L.step(0.05); });
  await page.screenshot({ path: 'shots/eclipse-indra.png' });
  await page.goto('http://game.test/?sandbox&nowizard&patch-test=1&nosound&nomusic&nopad&q=low', { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(() => window.lab.spells.carry(0, window.lab.keyIndex('dragon')));
  await page.mouse.click(720, 450);
  await page.keyboard.press('1');
  await page.mouse.down();
  await page.waitForFunction(() => window.lab.dragon?.active, null, { timeout: 10000 });
  await page.mouse.up();
  results.push({ ok: await page.evaluate(() => window.lab.dragon.active), name: 'Keyboard and mouse summon dragon after assigning it to slot 1' });
  console.log(JSON.stringify({ results, errors }, null, 2));
  if (errors.length || results.some(r => !r.ok)) process.exitCode = 1;
} finally {
  await Promise.race([browser.close(), new Promise(resolve => setTimeout(resolve, 5000))]);
  process.exit(process.exitCode ?? 0);
}

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const port = 5557;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['tools/serve.mjs', 'dist', String(port)]);
let browser;
try {
  await once(server.stdout, 'data');
  browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error' && !msg.text().includes('404')) errors.push(msg.text()); });
  page.on('response', response => { if (response.status() >= 400 && !/\/(favicon.ico|people\/portrait.webp)$/.test(response.url())) errors.push(`${response.status()} ${response.url()}`); });

  await page.goto(`${base}/?duel&q=low&nosound&nopad`);
  await page.getByRole('button', { name: 'Bosses', exact: true }).click({ timeout: 90000 });
  await page.locator('#lobby button[data-do="hyperion"]').click();
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: 'Hyperion', exact: true }).click();
  await page.waitForURL(/boss.*level=hard/);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  assert.ok(await page.evaluate(() => window.lab.hyperion), `Ready through the title screen. ${errors.join(', ')}`);

  console.log('Title entry and Hard difficulty passed');
  await page.goto(`${base}/?boss=hyperion&level=hard&capture&q=low&sound=60&nomusic`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  const fight = await page.evaluate(() => {
    const L = window.lab, H = L.hyperion;
    if (!H) throw new Error('The boss did not load in capture mode');
    const render = L.renderer.render;
    L.renderer.render = () => {};
    const start = { hp: H.bossHud.boss, you: H.bossHud.you, keys: L.spells.bar.length };
    const step = n => L.step(1 / 30, n);
    const key = L.keyIndex('time');
    L.spells.select(key);
    L.spells.press(); step(2); L.spells.release(); step(45);
    const stopped = L.time.stopped && L.time.stopLeft > 0;
    step(150);
    if (!stopped || L.time.stopped) throw new Error('Boss time stop did not start and expire');
    const { x, z } = H.titan.at;
    L.teleport(x, z + 15, x, z);
    L.walker.pitch = 0.23;
    H.titanFight.again('clap');
    let clapped = false;
    for (let i = 0; i < 240; i++) { step(1); clapped ||= H.titanFight.state === 'clap'; }
    const hurt = H.bossHud.you < start.you;
    const aim = H.titan.at;
    L.blast.onImpact(new L.THREE.Vector3(aim.x, 0, aim.z));
    step(2);
    const struck = H.bossHud.boss < start.hp;
    H.bossHud.hurt(200, L.walker.feet);
    step(2);
    L.renderer.render = render;
    L.step();
    return { start, clapped, hurt, struck, outcome: H.outcome };
  });
  assert.deepEqual(fight.start, { hp: 1000, you: 100, keys: 9 });
  assert.ok(fight.clapped);
  assert.ok(fight.hurt);
  assert.ok(fight.struck);
  assert.equal(fight.outcome, 'lost');
  console.log('Combat and defeat passed', fight);
  await page.goto(`${base}/?boss=hyperion&level=easy&capture&q=low&nosound`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  assert.ok(await page.evaluate(() => window.lab.hyperion), `Easy instance loaded. ${errors.join(', ')}`);
  const win = await page.evaluate(() => {
    const L = window.lab, H = L.hyperion;
    H.bossHud.hit(1000, 'test', H.titan.chest);
    L.step();
    return H.outcome;
  });
  assert.equal(win, 'won');
  assert.deepEqual(errors, []);
  console.log('Hyperion title entry, difficulty, attack, spell damage, defeat and victory passed', fight);
} finally {
  await browser?.close();
  server.kill();
}

// The Gym's tuning tools in a page: the panel builds, the A/B flip and the review speed answer their keys, the
// replay keeps the last frames and opens over the fight (which all but stops), choices are kept across a reload.
//   node tools/feel-ui-check.mjs        (stills in shots/feel/ui-*.png)
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openLab } from './king-harness.mjs';

const out = resolve('shots/feel'); mkdirSync(out, { recursive: true });
const { page, errors, close } = await openLab({ query: 'q=low&gym', width: 1280, height: 720 });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
const key = (code) => page.evaluate((code) => dispatchEvent(new KeyboardEvent('keydown', { code })), code);
try {
  await page.evaluate(() => { const L = window.lab; L.third = true; for (let i = 0; i < 120; i++) L.step(1 / 60); });
  await page.evaluate(() => { const L = window.lab; while (L.gym.index !== 1) L.gym.step(1); L.step(1 / 60, 10); });
  await key('Backslash');
  await page.evaluate(() => { window.lab.director.fire('perfectSlip', { foe: window.lab.kings.first.entity.pos.clone(), player: window.lab.walker.feet.clone(), at: window.lab.kings.first.entity.pos.clone().setY(1.8) }); for (let i = 0; i < 9; i++) window.lab.step(1 / 60); });
  const panel = await page.evaluate(() => [...document.querySelectorAll('.lil-gui .title')].map((e) => e.textContent));
  check(panel.some((t) => t.startsWith('Recipe: Perfect slip')), `the panel shows the drill's recipe (${panel.filter((t) => t.startsWith('Recipe')).join(', ')})`);
  check(panel.includes('Clarity guard (live)'), 'and the guard, live');
  await page.screenshot({ path: resolve(out, 'ui-panel.png') });
  const v0 = await page.evaluate(() => window.lab.director.variant('perfect'));
  await key('Quote');
  const v1 = await page.evaluate(() => window.lab.director.variant('perfect'));
  check(v0 !== v1, `' flips the drill's moment: ${v0} → ${v1}`);
  await key('Quote');
  check(await page.evaluate(() => window.lab.director.variant('perfect')) === v0, `and back: ${v0}`);
  await key('Semicolon');
  check(await page.evaluate(() => window.lab.director.review) === 0.25, '; runs the Gym at 0.25×');
  await key('Semicolon'); await key('Semicolon');
  check(await page.evaluate(() => window.lab.director.review) === 1, '; ; back to full speed');
  // (the replay: frames kept as they are drawn)
  await page.evaluate(() => { for (let i = 0; i < 90; i++) window.lab.step(1 / 60); });
  await key('Slash');
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ review: window.lab.director.review, shown: [...document.querySelectorAll('div')].some((d) => d.textContent.startsWith('REPLAY')) }));
  check(r.shown && r.review < 0.05, `/ opens the replay, the fight all but stopped (${r.review})`);
  await key('Comma'); await key('Comma'); await page.waitForTimeout(100);
  await page.screenshot({ path: resolve(out, 'ui-replay.png') });
  await key('Slash');
  check(await page.evaluate(() => window.lab.director.review) === 1, '/ closes it, the fight goes on');
  // (kept across a reload)
  await page.evaluate(() => { window.lab.director.variant('perfect', 'witch'); window.lab.director.settings.intensity = 0.7; window.lab.director.save(); });
  await page.waitForTimeout(400);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('smallmagic.feel.v1')));
  check(kept?.variants?.perfect === 'witch' && kept?.settings?.intensity === 0.7, 'choices kept in localStorage');
  await page.evaluate(() => { localStorage.removeItem('smallmagic.feel.v1'); });
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
} finally { await close(); }
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

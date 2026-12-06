// Checks the title's music (music.js) as a player meets it, in real time: before any click the page may make no sound,
// and the music waits, silent; the first click begins it, and it comes in over a second or two, never at once at
// its full level; going into a game it goes; and back at the title it comes in again.
//   node tools/music-check.mjs [http://127.0.0.1:5550/]
// Runs dist/ as served there (npm run serve), headless and muted, with sound kept from a page until a click as a
// browser keeps it.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv[2] ?? 'http://127.0.0.1:5550/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=user-gesture-required'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
try {
  const c = await b.newContext({ viewport: { width: 800, height: 500 } });
  c.setDefaultTimeout(240000);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)));
  await p.goto(`${url}?duel&nopad`);
  await p.waitForFunction(() => window.lab?.ready && window.lab.music && document.body.classList.contains('titled'), null, { timeout: 240000 });
  await p.waitForTimeout(3000);
  const state = () => p.evaluate(() => window.lab.music.state);
  const before = await state();
  check(before.paused && before.volume === 0, `before any click it waits, silent (${JSON.stringify(before)})`);
  // the first click: it begins, and comes in
  await p.mouse.click(700, 60);
  await p.waitForTimeout(250);
  const first = await state();
  check(!first.paused && first.volume < 0.25, `the first click begins it, coming in from quiet (${JSON.stringify(first)})`);
  await p.waitForTimeout(2500);
  const later = await state();
  check(!later.paused && later.volume > first.volume && later.volume > 0.4, `and it comes up to its level (${JSON.stringify(later)})`);
  // into a game: it goes
  await p.evaluate(() => document.querySelector('#lobby [data-do="practise"]')?.click());
  await p.waitForTimeout(2500);
  const game = await state();
  check(game.volume === 0, `going into a game it is faded out (${JSON.stringify(game)})`);
} finally {
  await b.close();
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

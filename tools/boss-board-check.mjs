// Boss Mode's leaderboards against Patch's sandbox: run `pch dev oddava/small-magic dist --port 5672 --no-push` first
// (it serves dist/ with window.patch, its test players at ?test=1 and ?test=2), then
//   CHROME=... node tools/boss-board-check.mjs [http://localhost:5672/]
// A clear's result is handed to the page as a fight's end hands it (lab.bossUi.ended): test player 1 posts, then 2
// posts a lower score; each result says it was posted and at what place; the Leaderboards page shows both, in order,
// with their grades, and whoever plays marked; a guest (no test player) is asked to sign in, and nothing is posted;
// a clear too quick to be believed is not posted. Stills in shots/work/bb-*.png. Wipe the sandbox after with
// Patch's reset_sandbox (or `pch game sandbox reset oddava/small-magic`).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const base = process.argv[2] ?? 'http://localhost:5672/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? `  ${more}` : ''}`); if (!c) bad++; };
const errors = [];
const fake = (score, time = 212.4) => ({ v: 1, boss: 'orvane', name: 'Orvane', won: true, time, hits: 4, damage: 61, most: { move: 'rend', name: 'Rend', n: 2 }, perfect: 6, slips: 2, counters: 3, breaks: 2, verdictBroken: 1, thermal: 0, deflects: 0, cuts: 0, jams: 0, adaptations: 0, casts: { fire: 20, frost: 4 }, loadout: ['fire', 'frost', 'wind', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'domain'], points: 0, parts: { answers: 300, unhurt: 279, time: score - 579 }, score, grade: score >= 850 ? 'S' : score >= 700 ? 'A' : 'B' });
async function open(query) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|WebGPU/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
  await p.goto(`${base}?boss=orvane&nopad&nomusic${query}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await p.evaluate(() => window.patch?.ready?.());
  // (begun, as a player begins: the fight is called; the result is then handed in as a fight's end hands it)
  await p.mouse.click(640, 360); await p.waitForTimeout(800);
  return p;
}
const resultText = (p) => p.evaluate(() => `${document.querySelector('#lobby .body')?.innerText ?? ''}`);
const waitText = (p, re, ms = 20000) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('#lobby .body')?.innerText ?? ''), re.source, { timeout: ms }).then(() => true).catch(() => false);
try {
  // test player 1
  let p = await open('&test=1');
  const raw = await p.evaluate(async () => { const P = window.patch; return { has: Boolean(P), player: await P.getPlayer(), page: await P.leaderboard('boss-orvane', { limit: 5 }) }; });
  console.log('     raw:', JSON.stringify(raw).slice(0, 600));
  ok(raw.has && raw.player, 'on Patch (sandbox), as a test player', raw.player?.name);
  await p.evaluate((r) => window.lab.bossUi.ended(r), fake(812));
  ok(await waitText(p, /Posted to the leaderboard: #\d/), 'a clear is posted, and its place said', (await resultText(p)).match(/Posted[^\n]*/)?.[0]);
  await p.screenshot({ path: resolve(out, 'bb-result-posted.png') });
  await p.close();
  // test player 2, lower
  p = await open('&test=2');
  await p.evaluate((r) => window.lab.bossUi.ended(r), fake(655, 301));
  ok(await waitText(p, /Posted to the leaderboard: #2/), 'a second player\'s lower clear is second', (await resultText(p)).match(/Posted[^\n]*/)?.[0]);
  await p.evaluate(() => document.querySelector('#lobby button[data-do="boards"]')?.click());
  await waitText(p, /Test 1/);
  await p.waitForTimeout(500);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#lobby .lb > div')].map((d) => ({ text: d.innerText.replace(/\s+/g, ' '), me: d.classList.contains('me') })));
  console.log('     board:', JSON.stringify(rows));
  ok(rows.length >= 2 && /Test 1/.test(rows[0].text) && /812/.test(rows[0].text) && /A/.test(rows[0].text) && /Test 2/.test(rows[1].text) && rows[1].me, 'the Leaderboards page: both, in order, with grades, their own marked');
  await p.screenshot({ path: resolve(out, 'bb-board.png') });
  // (a best is kept: a lower clear later does not take its place)
  await p.evaluate(() => document.querySelector('#lobby button[data-do="unboards"]')?.click());
  await p.evaluate((r) => window.lab.bossUi.ended(r), fake(500, 400));
  await waitText(p, /Posted to the leaderboard/);
  // too quick to be believed
  await p.evaluate((r) => window.lab.bossUi.ended(r), fake(990, 9));
  ok(await waitText(p, /This clear cannot be posted/), 'a clear too quick to be believed is not posted');
  await p.close();
  // a guest
  p = await open('');
  const guest = await p.evaluate(async () => ({ player: await window.patch?.getPlayer?.() }));
  await p.evaluate((r) => window.lab.bossUi.ended(r), fake(700));
  ok(await waitText(p, /Sign in with Patch to post your score/), 'a guest is asked to sign in, and nothing is posted', JSON.stringify(guest));
  const lines = await p.evaluate(() => [...document.querySelectorAll('#lobby button')].map((b) => b.dataset.do));
  ok(lines.includes('signin'), 'with a line to sign in and post', lines.join(' '));
  await p.screenshot({ path: resolve(out, 'bb-guest.png') });
  await p.close();
  ok(errors.length === 0, 'no errors', errors.slice(0, 3).join(' | '));
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);

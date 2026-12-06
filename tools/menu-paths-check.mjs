// One main menu, however it is come back to: each way there is walked, a still taken (shots/work/mp-<n>.png), and the
// menu looked at: the title's picture shown, its painted name standing for the page's (no logo, no line under it), the
// medallions gone, the menu's first choice in the same place each time, its foot without Esc.
//   1 a plain load          2 Quick match, a guest: Patch's sign-in asked, Not now
//   3 Quick match, back     4 Play a friend, back     5 Practise, Leave to the title
//   6 a boss fight: Leave the fight, Leave to the title     7 Sandbox, Leave to the title
// Against `pch dev oddava/small-magic dist` (Patch's script there; ?test=1 is a signed-in test player):
//   CHROME=... node tools/menu-paths-check.mjs [http://localhost:5173/]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const base = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? `  ${more}` : ''}`); if (!c) bad++; };
const errors = [];
const looks = [];
async function open(query, { blocked = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // (a pop-up blocked, as a browser does without a click: Patch then asks in the page, with its Sign in and Not now)
  if (blocked) await ctx.addInitScript(() => { window.open = () => null; });
  ctx.setDefaultTimeout(240000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  await p.goto(`${base}${query}`);
  await p.waitForFunction(() => window.lab?.ready);
  return p;
}
const choose = (p, what, text = null) => p.evaluate(([what, text]) => { const b = [...document.querySelectorAll(`#lobby button[data-do="${what}"]`)].find((x) => !text || x.textContent.includes(text)); b?.click(); return Boolean(b); }, [what, text]);
const mainUp = (p) => p.waitForFunction(() => document.getElementById('lobby').dataset.page === 'main' && !document.getElementById('lobby').hidden && !document.getElementById('lobby').classList.contains('gone') && document.body.classList.contains('covered'), null, { timeout: 60000 }).then(() => true).catch(() => false);
async function look(p, n, what) {
  const up = await mainUp(p);
  await p.waitForTimeout(1600);
  const L = await p.evaluate(() => {
    const t = document.getElementById('title'), first = document.querySelector('#lobby .list')?.getBoundingClientRect(), shown = (e) => e && getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.05;
    return { title: !t.hidden && Number(getComputedStyle(t).opacity) > 0.95, logo: shown(document.querySelector('#lobby h1')), under: shown(document.querySelector('#lobby .under')), medallions: Number(getComputedStyle(document.getElementById('foot')).opacity), at: first ? [Math.round(first.left), Math.round(first.top)] : null, foot: document.querySelector('#lobby .foot')?.textContent ?? '', buttons: [...document.querySelectorAll('#lobby button')].map((b) => `${b.dataset.do}${b.disabled ? '-' : ''}`).join(' '), url: location.search, why: document.querySelector('#lobby .body')?.innerText ?? '' };
  });
  await p.screenshot({ path: resolve(out, `mp-${n}.png`) });
  looks.push({ n, what, ...L });
  ok(up && L.title && !L.logo && !L.under && L.medallions < 0.05 && !/Esc/.test(L.foot), `${n} ${what}: the main menu, over the title's picture`, JSON.stringify(L));
  return L;
}
try {
  // 1 a plain load
  let p = await open('?nopad&nomusic');
  await look(p, 1, 'a plain load');
  // 7 Sandbox, Leave to the title
  await choose(p, 'sandbox'); await p.waitForTimeout(1500);
  await p.keyboard.press('KeyP'); await p.waitForTimeout(500);
  await choose(p, 'leave');
  await look(p, 7, 'Sandbox, then Leave to the title');
  // 5 Practise, Leave to the title
  await Promise.all([p.waitForNavigation(), choose(p, 'practise')]);
  await p.waitForFunction(() => window.lab?.ready && window.lab.duel?.game.phase === 'fight');
  await p.keyboard.press('KeyP'); await p.waitForTimeout(500);
  await choose(p, 'leave');
  await look(p, 5, 'Practise, then Leave to the title');
  await p.context().close();
  // 2 Quick match, a guest: Patch asks them to sign in, in the page (its prompt is its own, closed to scripts: Not now
  // is clicked where it stands, at the foot of the view); Not now, and they are on the main menu
  p = await open('?nopad&nomusic', { blocked: true });
  await mainUp(p);
  await Promise.all([p.waitForNavigation(), choose(p, 'quick')]);
  await p.waitForFunction(() => window.lab?.ready);
  await p.waitForTimeout(5000);
  await p.screenshot({ path: resolve(out, 'mp-2-asked.png') });
  await p.mouse.click(764, 669);
  const L2 = await look(p, 2, 'Quick match as a guest, Patch asks to sign in, Not now');
  ok(L2.buttons.includes('quick') && !L2.buttons.includes('quick-') && /Sign in with Patch to play another player/.test(L2.why), 'and Quick match can still be chosen, with a word on why it did not start', `${L2.buttons} | ${L2.why}`);
  await p.context().close();
  // 3 and 4: a signed-in test player; Quick match, back; Play a friend, back
  p = await open('?nopad&nomusic&test=1');
  await mainUp(p);
  await Promise.all([p.waitForNavigation(), choose(p, 'quick')]);
  await p.waitForFunction(() => window.lab?.ready && document.getElementById('lobby').dataset.page === 'quick', null, { timeout: 60000 }).catch(() => {});
  await p.screenshot({ path: resolve(out, 'mp-3-looking.png') });
  await choose(p, 'back');
  await look(p, 3, 'Quick match, then Back');
  await choose(p, 'friend');
  await p.waitForFunction(() => document.getElementById('lobby').dataset.page === 'friend', null, { timeout: 30000 }).catch(() => {});
  await p.screenshot({ path: resolve(out, 'mp-4-friend.png') });
  await choose(p, 'back');
  await look(p, 4, 'Play a friend, then Back');
  await p.context().close();
  // 6 a boss fight: Leave the fight (the Bosses page), Leave to the title
  p = await open('?nopad&nomusic');
  await mainUp(p);
  await choose(p, 'bosses'); await p.waitForTimeout(500);
  await Promise.all([p.waitForNavigation(), choose(p, 'fight', 'Orvane')]);
  await p.waitForFunction(() => window.lab?.ready);
  await p.waitForTimeout(800); await p.mouse.click(640, 360);
  await p.waitForFunction(() => window.lab.bossFight.phase === 'arrive' || window.lab.bossFight.phase === 'fight');
  await p.waitForTimeout(1500);
  await p.keyboard.press('KeyP'); await p.waitForTimeout(500);
  await choose(p, 'unfight'); await p.waitForTimeout(600);
  await Promise.all([p.waitForNavigation(), choose(p, 'title')]);
  await p.waitForFunction(() => window.lab?.ready);
  await look(p, 6, 'a boss fight, Leave the fight, then Leave to the title');
  await p.context().close();
  // all the same
  const at = looks[0].at;
  ok(looks.every((l) => l.at && Math.abs(l.at[0] - at[0]) <= 2 && Math.abs(l.at[1] - at[1]) <= 2), 'the menu is in the same place every time', looks.map((l) => `${l.n}:${l.at}`).join(' '));
  ok(looks.every((l) => !/duel|then|boss|sandbox/.test(l.url)), 'and at the plain address', looks.map((l) => `${l.n}:${l.url || '-'}`).join(' '));
  ok(errors.length === 0, 'no errors', errors.slice(0, 3).join(' | '));
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);

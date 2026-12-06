// Checks the way through the title, as a player goes, in real time: Practise begins a duel against the game's rival;
// P stops it, and Leave to the title is the title again, with the two standing and the match not yet begun; Practise
// again is a match from its first round, with nothing kept from the one left (lives, rounds, fire in hand, walls);
// keys struck at the title cast nothing; with no Patch the ways to play another player are there but cannot be
// chosen; the title's address is the plain one (a refresh is the main menu); Sandbox loads the sandbox, past its menu;
// and from a plain load's main menu (what Patch opens), Practise is the duel's load, the duel begun at once.
//   node tools/title-flow-check.mjs [http://127.0.0.1:5550/]
// Runs dist/ as served there (npm run serve), headless and muted.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv[2] ?? 'http://127.0.0.1:5550/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
try {
  const c = await b.newContext({ viewport: { width: 640, height: 400 } });
  c.setDefaultTimeout(240000);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.goto(`${url}?duel&nopad&nomusic&bot=0.6`);
  await p.waitForFunction(() => window.lab?.ready && document.body.classList.contains('titled'), null, { timeout: 240000 });
  const choose = (what) => p.evaluate((what) => document.querySelector(`#lobby [data-do="${what}"]`)?.click(), what);
  const state = () => p.evaluate(() => {
    const D = window.lab.duel, g = D.game;
    return { titled: document.body.classList.contains('titled'), phase: g.phase, round: g.round, won: { ...g.won }, hp: [D.you.hp, D.foe.hp], hold: D.you.hold, gather: D.you.gather, walls: D.walls.list.filter((w) => w.on).length, bolts: D.bolts.length, cast: D.you.wait.bolt, menu: document.querySelector('#lobby .page')?.textContent ?? '', buttons: [...document.querySelectorAll('#lobby button')].map((x) => `${x.dataset.do}${x.disabled ? '-' : ''}`) };
  });
  let s = await state();
  check(s.buttons.includes('friend-') && s.buttons.includes('quick-') && s.buttons.includes('practise') && s.buttons.includes('sandbox') && s.buttons.includes('bosses'), `the title: Practise, Sandbox and Bosses, and with no Patch the ways to play another player shown but not to be chosen (${s.buttons.join(' ')})`);
  const at = await p.evaluate(() => location.search);
  check(!/duel/.test(at), `the title's address is the plain one (${at})`);
  // keys and buttons at the title: nothing is cast
  await p.keyboard.press('KeyQ'); await p.keyboard.press('KeyF'); await p.mouse.click(600, 30);
  await p.waitForTimeout(800);
  s = await state();
  check(s.phase === 'ready' && s.gather < 0 && s.walls === 0, `keys struck at the title cast nothing, and the round is held (${s.phase}, gather ${s.gather}, walls ${s.walls})`);
  // Practise: the duel, and the round begins
  await choose('practise');
  await p.waitForFunction(() => window.lab.duel.game.phase === 'fight', null, { timeout: 240000 });
  s = await state();
  check(!s.titled && s.phase === 'fight' && s.round === 1, `Practise begins a duel (${s.phase}, round ${s.round})`);
  // into the fight a while, with fire in hand and a wall up, and a round lost on the way to make sure
  await p.evaluate(() => { const D = window.lab.duel; D.press('wall'); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const D = window.lab.duel; D.press('bolt', true); D.you.hp = 1; });
  await p.waitForFunction(() => { const g = window.lab.duel.game; return g.won.foe > 0 || g.round > 1; }, null, { timeout: 240000 }).catch(() => {});
  await p.waitForFunction(() => window.lab.duel.game.phase === 'fight', null, { timeout: 240000 });
  // (a wall, and then fire held: no wall is raised with fire in hand)
  await p.evaluate(() => window.lab.duel.press('bolt', false));
  await p.waitForFunction(() => window.lab.duel.you.wait.bolt <= 0 && window.lab.duel.you.hold < 0);
  await p.evaluate(() => window.lab.duel.press('wall'));
  await p.waitForFunction(() => window.lab.duel.walls.list.some((w) => w.on));
  await p.evaluate(() => window.lab.duel.press('bolt', true));
  await p.waitForFunction(() => window.lab.duel.you.hold > 0.2);
  const mid = await state();
  // P, and Leave to the title
  await p.keyboard.press('KeyP');
  await p.waitForTimeout(500);
  s = await state();
  check(s.buttons.includes('leave') && s.buttons.includes('resume'), `P stops it, with the menu over it (${s.buttons.join(' ')})`);
  await choose('leave');
  await p.waitForTimeout(800);
  s = await state();
  check(s.titled && s.phase === 'ready' && s.walls === 0 && s.bolts === 0, `Leave to the title is the title, the match held at its beginning and nothing standing (${JSON.stringify({ titled: s.titled, phase: s.phase, walls: s.walls, bolts: s.bolts })}; it had ${JSON.stringify(mid.won)}, ${mid.walls} walls, fire held ${mid.hold.toFixed(2)} s)`);
  await p.evaluate(() => window.lab.duel.press('bolt', false));
  // Practise again: from the beginning
  await choose('practise');
  await p.waitForTimeout(300);
  s = await state();
  check(!s.titled && s.round === 1 && s.won.you === 0 && s.won.foe === 0 && s.hp[0] === 100 && s.hp[1] === 100 && s.hold < 0 && s.walls === 0, `Practise again is a match from its first round with nothing kept (${JSON.stringify({ round: s.round, won: s.won, hp: s.hp, hold: s.hold, walls: s.walls })})`);
  await p.waitForFunction(() => window.lab.duel.game.phase === 'fight', null, { timeout: 240000 });
  s = await state();
  check(s.cast <= 0 && s.hold < 0, `and nothing pressed before is cast as it begins (wait ${s.cast.toFixed(2)}, hold ${s.hold})`);
  // Sandbox, from the title; and back
  await p.keyboard.press('KeyP'); await p.waitForTimeout(400); await choose('leave'); await p.waitForTimeout(500);
  await Promise.all([p.waitForNavigation(), choose('sandbox')]);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  const sand = await p.evaluate(() => ({ duel: Boolean(window.lab.duel), spells: Boolean(window.lab.spells), search: location.search }));
  check(!sand.duel && sand.spells, `Sandbox is the sandbox (${JSON.stringify(sand)})`);
  // a plain load: the main menu; Practise there is the duel's load, and the duel begun at once
  await p.goto(`${url}?nopad&nomusic&bot=0.6`);
  await p.waitForFunction(() => window.lab?.ready && document.body.classList.contains('covered'), null, { timeout: 240000 });
  const plain = await p.evaluate(() => [...document.querySelectorAll('#lobby button')].map((x) => `${x.dataset.do}${x.disabled ? '-' : ''}`));
  check(plain.slice(0, 3).join(' ') === 'sandbox bosses practise', `a plain load: the main menu (${plain.join(' ')})`);
  await Promise.all([p.waitForNavigation(), choose('practise')]);
  await p.waitForFunction(() => window.lab?.ready && window.lab.duel?.game.phase === 'fight', null, { timeout: 240000 });
  const duelNow = await p.evaluate(() => ({ titled: document.body.classList.contains('titled'), phase: window.lab.duel.game.phase, search: location.search }));
  check(!duelNow.titled && duelNow.phase === 'fight' && !/duel|then/.test(duelNow.search), `Practise from it: the duel, begun, at the plain address (${JSON.stringify(duelNow)})`);
  check(errors.length === 0, `no errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
} finally {
  await b.close();
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

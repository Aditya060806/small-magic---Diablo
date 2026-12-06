// The book of spells by the keys and the mouse (ui/playtest 2026-12-04: the book's one work is the keys): Tab opens it
// and it stays; a click on any spell asks which key on the wheel, and a click on a key ties it and takes it up (its own
// key: nothing moves; another's: the two change keys; one with no key: what was there comes off); pressed on a spell,
// carried to a key and let go, the same in one move; the right button held is the wheel to flick; a number key ties
// the spell pointed at; P puts the book away under the menu; the Cleave's brush keeps it shut; and the wheel of the
// mouse goes round the spells on keys alone, the hand showing those nine and a "+N" for the rest. Against dist/ as served.
//   node tools/book-keys.mjs [port]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const port = process.argv[2] ?? '5556';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more ? `: ${more}` : ''}`); };
const NAMES = ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'purple', 'atomic'];
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.removeItem('small-magic.bar'); } catch { /* none */ } });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nopad&nomusic&q=high`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await p.mouse.click(960, 540); await p.waitForTimeout(2200); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const st = () => p.evaluate((N) => { const L = window.lab, S = (i) => (i >= 0 ? N[i] : null); return { shown: L.book.shown, at: S(L.book.at), pointed: S(L.book.pointed), asking: L.book.asking, wheeled: L.book.wheeled, picked: L.book.picked, hand: L.spells.cast.key, bar: L.spells.bar.map(S).join(' '), menu: document.body.classList.contains('menued') }; }, NAMES);
  // (the light is the game's own, and goes by how far the mouse has moved: it is sent to the middle of a spell of his list, or of a key of the wheel)
  const toSpell = (name) => p.evaluate((name) => { const e = [...document.querySelectorAll('#book .ent')].find((x) => x.querySelector('.nm')?.textContent.toLowerCase() === name), r = e.querySelector('.spell').getBoundingClientRect(), at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(r.left + r.width / 2 - at.x), movementY: Math.round(r.top + r.height / 2 - at.y) })); }, name);
  const toKey = (slot) => p.evaluate((slot) => { const s = document.querySelectorAll('#book .wheel .stone')[slot].getBoundingClientRect(), at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(s.left + s.width / 2 - at.x), movementY: Math.round(s.top + s.height / 2 - at.y) })); }, slot);
  const away = () => p.evaluate(() => { const at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(innerWidth * 0.97 - at.x), movementY: Math.round(innerHeight * 0.5 - at.y) })); });
  // (a wait is so long AND two of the game's own frames: the book reads what was pressed and moved once a frame, and each
  // move below is aimed from where the light is now, so on a slow first load (shaders still compiling, a busy GPU) a
  // wait by the clock alone aimed from where it was a frame ago, and every step after it went astray)
  const frames = (n = 2) => p.evaluate((n) => new Promise((done) => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const tick = async (ms = 160) => { await p.waitForTimeout(ms); await frames(); };
  let s = await st();
  check(!s.shown && s.bar === 'fire frost explosion singularity tornado time cleave purple atomic', 'nine are carried as made, Wind and Growth are not', s.bar);
  await p.keyboard.press('Tab'); await tick(500); s = await st(); check(s.shown && s.at === 'fire', 'Tab: the book is up, on the spell in hand', JSON.stringify({ shown: s.shown, at: s.at }));
  await tick(900); s = await st(); check(s.shown, 'and it stays up with nothing held', String(s.shown));
  await toSpell('tornado'); await tick(); s = await st(); check(s.pointed === 'tornado', 'the mouse moves the light to a spell', String(s.pointed));
  const MADE = 'fire frost explosion singularity tornado time cleave purple atomic';
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300); s = await st();
  check(s.shown && s.asking && s.hand === 'fire', 'a click on Tornado, which is on 5: the wheel of keys asks which, and nothing is taken yet', JSON.stringify({ asking: s.asking, hand: s.hand }));
  await toKey(4); await tick(); await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.hand === 'tornado' && s.bar === MADE, 'its own key clicked: nothing moves, it is in hand, and the book is shut', JSON.stringify({ shown: s.shown, hand: s.hand, bar: s.bar }));
  // a spell on a key, put on another: the two change keys
  await p.keyboard.press('Tab'); await tick(400); await toSpell('tornado'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300);
  await toKey(0); await tick(); await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.hand === 'tornado' && s.bar.split(' ')[0] === 'tornado' && s.bar.split(' ')[4] === 'fire', 'Tornado put on 1: Fire goes to 5, Tornado is in hand', JSON.stringify({ hand: s.hand, bar: s.bar }));
  await p.keyboard.press('Tab'); await tick(400); await toSpell('tornado'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300);
  await toKey(4); await tick(); await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.bar === MADE, 'and back on 5: as made again', s.bar);
  // a spell with no key: asked, and answered by a click on a key
  await p.keyboard.press('Tab'); await tick(400); await toSpell('growth'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300); s = await st();
  check(s.shown && s.asking && s.hand === 'tornado', 'a click on Growth, which has no key: the wheel of keys asks which, and the book waits', JSON.stringify({ asking: s.asking, hand: s.hand }));
  await toKey(1); await tick(); s = await st(); check(s.picked === 1, 'the light on the second key of the wheel', String(s.picked));
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.hand === 'growth' && s.bar.split(' ')[1] === 'growth' && !s.bar.includes('frost'), 'clicked: Growth is on that key and in hand, Frost has come off, and the book is shut', JSON.stringify({ hand: s.hand, bar: s.bar }));
  // pressed on one with no key, carried to a key, let go: the same in one move
  await p.keyboard.press('Tab'); await tick(400); await toSpell('wind'); await tick();
  await p.mouse.down(); await tick(250); s = await st(); const asked = s.asking;
  await toKey(6); await tick(); await p.mouse.up(); await tick(400); s = await st();
  check(asked && !s.shown && s.hand === 'wind' && s.bar.split(' ')[6] === 'wind', 'pressed on Wind, carried to the seventh key and let go: it is tied there and taken up in the one move', JSON.stringify({ asked, hand: s.hand, bar: s.bar }));
  // asked, and a click away from the wheel is never mind
  await p.keyboard.press('Tab'); await tick(400); await toSpell('frost'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300);
  await away(); await tick(); await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.asking && !s.bar.includes('frost') && s.hand === 'wind', 'asked for Frost, a click away from the wheel: never mind, nothing is tied or taken', JSON.stringify({ shown: s.shown, asking: s.asking, hand: s.hand, bar: s.bar }));
  if (s.shown) { await p.keyboard.press('Tab'); await tick(400); }
  // the right button held on a carried spell: the wheel, a flick, let go
  await p.keyboard.press('Tab'); await tick(400); await toSpell('fire'); await tick();
  await p.mouse.down({ button: 'right' }); await tick(250); s = await st(); const up = s.wheeled;
  await toKey(8); await tick(); await p.mouse.up({ button: 'right' }); await tick(400); s = await st();
  check(up && s.shown && s.bar.split(' ')[8] === 'fire' && s.bar.split(' ')[0] === 'atomic', 'the right button held on Fire, the light taken to the ninth key, let go: Fire and Nova Within change keys, and the book stays', JSON.stringify({ up, bar: s.bar }));
  // a number key ties the spell pointed at
  await toSpell('void lance'); await tick(); await p.keyboard.press('Digit3'); await tick(300); s = await st();
  check(s.shown && s.bar.split(' ')[2] === 'purple', 'pointing at Void Lance, 3 pressed: it is on 3, and the book stays', s.bar);
  // P over it
  await p.keyboard.press('KeyP'); await tick(500); s = await st();
  check(!s.shown && s.menu && s.hand === 'wind', 'P over it: the book is put away with nothing taken, and the menu is up', JSON.stringify({ shown: s.shown, menu: s.menu, hand: s.hand }));
  await p.keyboard.press('KeyP'); await tick(400); await p.mouse.click(960, 540); await tick(500);
  // Tab again shuts it, with nothing taken
  await p.keyboard.press('Tab'); await tick(400); await toSpell('the world'); await tick(); await p.keyboard.press('Tab'); await tick(400); s = await st();
  check(!s.shown && s.hand === 'wind', 'Tab again shuts it, and what was pointed at is not taken', JSON.stringify({ shown: s.shown, hand: s.hand }));
  // the wheel of the mouse goes round the spells on keys alone, never to one with no key; the hand shows the nine, and a "+N"
  const round = await p.evaluate(async (N) => {
    const L = window.lab, seen = [], n = L.spells.bar.length;
    for (let k = 0; k < n * 2; k++) { L.spells.step(k < n ? 1 : -1); seen.push(L.spells.selected); }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { off: seen.filter((i) => !L.spells.bar.includes(i)).map((i) => N[i] ?? i), seen: new Set(seen).size, n, ring: document.querySelectorAll('#spells .slot.fan').length, more: document.querySelector('#spells .more')?.textContent ?? '', names: seen.map((i) => N[i] ?? i).join(' ') };
  }, NAMES);
  check(!round.off.length && round.seen === round.n, 'the wheel goes round the spells on keys alone, both ways, and never to one with no key', `${round.seen} of ${round.n}; off the keys: ${round.off.join(' ') || 'none'}; ${round.names}`);
  check(round.ring === round.n && /^\+\d+$/.test(round.more), 'the hand holds the nine on keys, and a "+N" for those in the book with none', JSON.stringify({ ring: round.ring, more: round.more }));
  // the Cleave's brush out
  // (the Cleave may have come off its key by now: it is taken up as the book takes it up)
  await p.evaluate(() => window.lab.spells.select(8)); await tick(300);
  await p.mouse.down(); await tick(80); await p.mouse.up(); await tick(700);
  const locked = await p.evaluate(() => window.lab.spells.cast.key === 'cleave');
  await p.keyboard.press('Tab'); await tick(500); s = await st();
  check(locked && !s.shown, "with the Cleave's brush out, Tab does not bring the book up", JSON.stringify({ hand: s.hand, shown: s.shown }));
  await p.mouse.down({ button: 'right' }); await tick(80); await p.mouse.up({ button: 'right' }); await tick(500);
  await p.keyboard.press('Tab'); await tick(500); s = await st(); check(s.shown, 'and put away, it does', String(s.shown));
  await p.keyboard.press('Tab'); await tick(300);
  const kept = await p.evaluate(() => localStorage.getItem('small-magic.bar'));
  check(/growth/.test(kept ?? '') && /cleave/.test(kept ?? '') && !/wind/.test(kept ?? ''), 'what is carried is kept for the next visit (the Cleave, taken up with no key, took the place of what was in hand)', kept ?? 'nothing');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  console.log(bad ? `${bad} FAILED` : 'all pass');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);

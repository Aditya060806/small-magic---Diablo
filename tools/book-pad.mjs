// The book of spells on a pad: opened by the touchpad, stepped through, a spell taken up (ui/playtest 2026-12-04: the
// book's one work is the keys, so it is asked which key on the ribbons, its own first, and yes there takes it up), a
// spell with no key given one on the ribbons, a spell moved to another key, shut; and the shoulders a step at once,
// round the spells on keys alone. Against dist/ as served.
//   node tools/book-pad.mjs [port]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const port = process.argv[2] ?? '5556';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more ? `: ${more}` : ''}`); };
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.addInitScript(() => {
    const pad = { id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.pretend = pad;
    navigator.getGamepads = () => [pad, null, null, null];
    try { localStorage.removeItem('small-magic.bar'); } catch { /* none */ }
  });
  const B = { south: 0, east: 1, west: 2, north: 3, l1: 4, r1: 5, l2: 6, r2: 7, view: 8, start: 9, up: 12, down: 13, left: 14, right: 15, touch: 17 };
  const hold = (name, down = true) => p.evaluate(([i, down]) => { const x = window.pretend.buttons[i]; x.pressed = down; x.touched = down; x.value = down ? 1 : 0; }, [B[name], down]);
  // (a press is held for two of the game's own frames at least, and let go for two: the pad is read once a frame, and on
  // a loaded GPU a frame can be longer than the press, which was then never seen)
  const frames = (n = 2) => p.evaluate((n) => new Promise((done) => { let k = 0; const f = () => (++k >= n ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const press = async (name, ms = 90) => { await hold(name, true); await p.waitForTimeout(ms); await frames(); await hold(name, false); await p.waitForTimeout(110); await frames(); };
  const stick = (x, y) => p.evaluate(([x, y]) => { window.pretend.axes[0] = x; window.pretend.axes[1] = y; }, [x, y]);
  const NAMES = ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'purple', 'atomic'];
  const st = () => p.evaluate((N) => { const L = window.lab, S = (i) => (i >= 0 ? N[i] : null); return { shown: L.book.shown, at: S(L.book.at), keying: L.book.keying, slot: L.book.slot, hand: L.spells.cast.key, bar: L.spells.bar.map(S).join(' '), note: document.querySelector('#book .keynote')?.textContent ?? '', tip: document.querySelector('#book .tip')?.textContent ?? '', feetY: +L.walker.feet.y.toFixed(2) }; }, NAMES);
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&q=high`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await press('south'); await p.waitForTimeout(2500);
  let s = await st();
  check(!s.shown && s.hand === 'fire', 'begun with the pad: fire in hand, no book', JSON.stringify({ hand: s.hand, bar: s.bar }));
  await press('r1'); s = await st(); check(s.hand === 'frost', 'the right shoulder struck: the next spell at once', s.hand);
  await hold('r1'); await p.waitForTimeout(700); s = await st(); await hold('r1', false); await p.waitForTimeout(120);
  check(!s.shown && s.hand === 'explosion', 'a shoulder held on is one step and nothing more: no book', JSON.stringify({ shown: s.shown, hand: s.hand }));
  await press('l1'); await press('l1'); s = await st(); check(s.hand === 'fire', 'the left shoulder twice: back', s.hand);
  const went = []; for (let k = 0; k < 9; k++) { await press('r1'); went.push((await st()).hand); }
  s = await st(); check(went[8] === 'fire' && s.bar.split(' ').every((x) => went.includes(x)) && !went.includes('wind') && !went.includes('growth'), 'the right shoulder nine times: round the nine on keys, never to one with no key, and back', went.join(' '));
  // the book
  await press('touch'); await p.waitForTimeout(500); s = await st();
  check(s.shown && s.at === 'fire', 'the touchpad pressed: the book is up, and stays, on the spell in hand', JSON.stringify({ shown: s.shown, at: s.at }));
  console.log('      it says:', s.tip);
  await p.screenshot({ path: 'shots/bookpad-1-open.jpg', quality: 90 });
  await press('right'); s = await st(); check(s.at === 'frost', 'd-pad right: the next spell in his list', s.at);
  await press('down'); s = await st(); check(s.at === 'tornado', 'd-pad down: the one under it', s.at);
  await press('up'); await press('left'); s = await st(); check(s.at === 'fire', 'up and left: back where it began', s.at);
  await press('left'); await press('up'); s = await st(); check(s.at === 'fire', 'and no further than the corner', s.at);
  await stick(1, 0); await p.waitForTimeout(120); await stick(0, 0); await p.waitForTimeout(120); s = await st(); check(s.at === 'frost', 'the left stick pushed right, once: one step', s.at);
  await stick(1, 0); await p.waitForTimeout(1000); await stick(0, 0); await p.waitForTimeout(120); s = await st(); check(s.at === 'explosion', 'held right a second: on to the end of the row, and stops there', s.at);
  const y0 = s.feetY;
  await press('south'); await p.waitForTimeout(300); s = await st();
  check(s.shown && s.keying && s.slot === s.bar.split(' ').indexOf('explosion'), 'the bottom one of the four: which key, on the ribbons, beginning on the one Explosion has', JSON.stringify({ keying: s.keying, slot: s.slot }));
  await press('south'); await p.waitForTimeout(500); s = await st();
  check(!s.shown && s.hand === 'explosion' && s.bar.split(' ')[2] === 'explosion', 'yes, on its own key: nothing moves, it is in hand, and the book is shut', JSON.stringify({ shown: s.shown, hand: s.hand, bar: s.bar }));
  check(Math.abs(s.feetY - y0) < 0.05, 'and nobody jumped', `${y0} to ${s.feetY}`);
  // a spell with no key
  await press('touch'); await p.waitForTimeout(400);
  await press('left'); await press('left'); s = await st(); check(s.at === 'wind', 'to Wind, which is on no key', s.at);
  await press('south'); await p.waitForTimeout(300); s = await st();
  check(s.shown && s.keying, 'taken up: it is asked which key, on the ribbons', JSON.stringify({ keying: s.keying, slot: s.slot }));
  console.log('      it says:', s.note, '|', s.tip);
  await p.screenshot({ path: 'shots/bookpad-2-key.jpg', quality: 90 });
  const from = s.slot;
  await press('left'); await press('left'); s = await st(); check(s.slot === (from - 2 + 9) % 9, 'd-pad left twice: two keys back along the ribbons', `${from} to ${s.slot}; ${s.note}`);
  await press('east'); await p.waitForTimeout(300); s = await st(); check(s.shown && !s.keying && !s.bar.split(' ').includes('wind'), 'the right one of the four: never mind, nothing is tied, the book is still up', JSON.stringify({ keying: s.keying, bar: s.bar }));
  await press('south'); await p.waitForTimeout(250); await press('right'); s = await st(); const want = s.slot;
  await press('south'); await p.waitForTimeout(500); s = await st();
  check(!s.shown && s.hand === 'wind' && s.bar.split(' ')[want] === 'wind', 'asked again, a key chosen, yes: Wind is on that key and in hand, and the book is shut', JSON.stringify({ hand: s.hand, bar: s.bar, want }));
  check(s.bar.split(' ').length === 9, 'nine are carried still', s.bar);
  // a carried spell moved to another key, the book left up
  await press('touch'); await p.waitForTimeout(400); s = await st(); check(s.shown && s.at === 'wind', 'the book again: on Wind', s.at);
  await press('left'); await press('left'); s = await st(); check(s.at === 'fire', 'to Fire', s.at);
  const was = s.bar.split(' ');
  await press('west'); await p.waitForTimeout(250); s = await st(); check(s.keying && s.slot === was.indexOf('fire'), 'the left one of the four: which key? It begins on the key Fire has', JSON.stringify({ keying: s.keying, slot: s.slot, note: s.note }));
  await press('right'); await press('south'); await p.waitForTimeout(400); s = await st();
  const now = s.bar.split(' ');
  check(s.shown && !s.keying && now[was.indexOf('fire') + 1] === 'fire' && now[was.indexOf('fire')] === was[was.indexOf('fire') + 1], 'one to the right, yes: Fire and its neighbour have changed keys, and the book is still up', s.bar);
  await press('east'); await p.waitForTimeout(400); s = await st(); check(!s.shown && s.hand === 'wind', 'the right one of the four: the book is shut, and what was in hand still is', JSON.stringify({ shown: s.shown, hand: s.hand }));
  await press('touch'); await p.waitForTimeout(300); await press('touch'); await p.waitForTimeout(400); s = await st(); check(!s.shown, 'the touchpad opens it and shuts it', String(s.shown));
  await press('view'); await p.waitForTimeout(300); s = await st(); check(s.shown, 'and so does the button an Xbox pad has there', String(s.shown)); await press('view'); await p.waitForTimeout(300);
  const kept = await p.evaluate(() => localStorage.getItem('small-magic.bar'));
  check(/wind/.test(kept ?? ''), 'what is carried is kept for the next visit', kept ?? 'nothing');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  console.log(bad ? `${bad} FAILED` : 'all pass');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);

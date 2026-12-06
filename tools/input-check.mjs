// The sandbox's hands on the game, played as it runs (the clock live): the mouse's moves as the view takes them (a
// quick turn from rest is kept whole; a jump the mouse never made, there and back, is not), keys pressed with the
// pause menu up and what becomes of them once it is gone, and what is let go when the window is.
//   node tools/input-check.mjs [url]
// Runs dist/ as served at http://127.0.0.1:5601/ (node tools/serve.mjs dist 5601), headless and muted.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv.slice(2).find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5601/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const said = [];
  p.on('pageerror', (e) => said.push('pageerror: ' + e.message.slice(0, 240)));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall|AudioContext/.test(m.text())) said.push(m.text().slice(0, 240)); });
  await p.goto(`${url}${url.includes('?') ? '&' : '?'}nopad&nomusic&nosound`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  await p.waitForTimeout(500);
  await p.mouse.click(640, 360); await p.waitForTimeout(1500);
  check(await p.evaluate(() => document.pointerLockElement === window.lab.renderer.domElement), 'a click begins it and takes the mouse');

  // ---- the mouse ----
  // (the moves are sent one a frame, as the browser sends them, and the turn they make is read off the walker)
  const turn = (moves) => p.evaluate(async (moves) => {
    const L = window.lab, y0 = L.walker.yaw;
    for (const m of moves) { window.dispatchEvent(new MouseEvent('mousemove', { movementX: m, movementY: 0 })); await new Promise((r) => requestAnimationFrame(r)); }
    await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r));
    return (y0 - L.walker.yaw) / L.input.sensitivity;
  }, moves);
  await turn([3, 3, 2, 0]);
  let got = await turn([4, 5, 4, 3]);
  check(Math.abs(got - 16) < 0.5, 'a slow turn is taken as it comes', `${got.toFixed(1)} of 16`);
  got = await turn([60, 320, 480, 520, 460, 300, 90]);
  check(Math.abs(got - 2230) < 1, 'a quick turn from a slow one is taken whole', `${got.toFixed(0)} of 2230`);
  await turn([3, 2, 3]);
  got = await turn([4, 4, 900, -900, 4, 4]);
  check(Math.abs(got - 16) < 1, 'a jump the mouse never made, there and straight back, is left out', `${got.toFixed(0)} of 16`);
  got = await turn([4, 4, -700, 4, 4]);
  check(Math.abs(got - 16) < 1, 'and one by itself', `${got.toFixed(0)} of 16`);
  got = await turn([4, 4, 800, 4, 4]);
  check(Math.abs(got - 16) < 1, 'and one the way the mouse was going', `${got.toFixed(0)} of 16`);
  // (a quick turn that begins in a single frame, from rest)
  await turn([2, 2]);
  got = await turn([400, 450, 420, 380, 20]);
  check(Math.abs(got - 1670) < 1, 'a quick turn from rest is taken whole', `${got.toFixed(0)} of 1670`);

  // ---- keys pressed with the menu up ----
  const where = () => p.evaluate(() => { const w = window.lab.walker; return { x: w.feet.x, z: w.feet.z, y: w.feet.y, grounded: w.grounded, flying: w.flying, paused: !document.getElementById('lobby').hidden && !document.getElementById('lobby').classList.contains('gone') }; });
  await p.waitForTimeout(2000);
  await p.keyboard.press('KeyP'); await p.waitForTimeout(400);
  check((await where()).paused, 'P stops it, with its menu');
  const under = await p.evaluate(() => [document.querySelector('#lobby .under')?.textContent, document.querySelectorAll('#spells .spell').length]);
  check(under[0] === 'a meadow, and eleven spells' && under[1] === 11, 'which says as many spells as there are', JSON.stringify(under));
  // Shift (a dash, in the game) means nothing to the menu; Space chooses Resume
  await p.keyboard.press('ShiftLeft'); await p.waitForTimeout(100);
  const a = await where();
  await p.keyboard.press('Space'); await p.waitForTimeout(80);
  const c0 = await where();
  await p.waitForTimeout(600);
  const c = await where();
  check(!c.paused, 'Space in the menu chooses Resume');
  check(c0.grounded && c.grounded, 'and he does not jump for it once the game goes on', JSON.stringify({ grounded: [c0.grounded, c.grounded] }));
  check(Math.hypot(c.x - a.x, c.z - a.z) < 0.5, 'nor dash for the Shift pressed meanwhile', `${Math.hypot(c.x - a.x, c.z - a.z).toFixed(2)} m`);

  // ---- the mouse let go (Esc, as the browser does it), and taken up again from the menu ----
  await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(400);
  const lost = await where();
  await p.click('#lobby button[data-do="resume"]'); await p.waitForTimeout(500);
  const back = await p.evaluate(() => document.pointerLockElement === window.lab.renderer.domElement);
  got = await turn([4, 5, 4, 3]);
  check(lost.paused && back && !(await where()).paused && Math.abs(got - 16) < 0.5, 'the mouse let go stops it; Resume takes the mouse up again and the view turns as before', JSON.stringify({ stopped: lost.paused, taken: back, turn: +got.toFixed(1) }));

  // ---- the window let go ----
  await p.evaluate(() => { const el = window.lab.renderer.domElement; el.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true })); window.dispatchEvent(new Event('blur')); });
  await p.waitForTimeout(100);
  const left = await p.evaluate(() => ({ right: window.lab.input.mouse.right, keys: window.lab.input.keys.size }));
  check(!left.right && left.keys === 0, 'leaving the window lets go of the keys and the right button held', JSON.stringify(left));

  check(said.length === 0, 'no errors', [...new Set(said)].slice(0, 4).join(' ; '));
  console.log(bad ? `${bad} FAILED` : 'all pass');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);

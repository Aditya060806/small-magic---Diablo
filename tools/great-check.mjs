// The great spells, put away in every way they can be: each is cast and then let go too soon, set aside for another
// spell, reset with R mid-way, or wound back by Time; and it is checked that nothing of it is left behind: the grass
// laid flat by its ring stands again, its words are gone from the view, the finishing pass is back to how it rests
// (no white, no ink, no dark, no lens, no cut), the view is its own width again, and no frame came out black. The
// window is made larger while the Void Lance flies, and the Cleave is cut twice, its ring going out over the grass both times.
//   node tools/great-check.mjs [--dist dist]
// Serves dist/ itself on a free port, headless and muted, with the clock stepped by hand (?capture).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(here, flag('dist', 'dist'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  // the helpers, in the page: still input with a look that can be set, the finishing pass's uniforms (caught as it is
  // drawn), a few points of every finished frame, and how things stand
  await page.evaluate(() => {
    const L = window.lab, R = L.renderer, gl = R.getContext(), px = new Uint8Array(4);
    const idle = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 });
    const g = (window.G = { look: [0, 0], black: 0, frames: 0, print: null });
    L.setInput(() => ({ ...idle(), look: { x: g.look[0], y: g.look[1] } }));
    const draw = R.render.bind(R);
    R.render = (s, c) => {
      const u = s.children[0]?.material?.uniforms;
      if (u?.uInk) g.print = u;
      draw(s, c);
      if (!u?.uInk || R.getRenderTarget() !== null) return;
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let dark = 0;
      for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) { gl.readPixels(Math.floor((w * i) / 4), Math.floor((h * j) / 4), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (px[0] + px[1] + px[2] < 12) dark++; }
      g.frames++;
      // (Time's one frame of ink as it stops is meant)
      if (dark >= 7 && g.print.uInk.value === 0) g.black++;
    };
    g.step = (s) => L.step(1 / 60, Math.max(1, Math.round(s * 60)));
    g.rest = () => {
      const u = g.print, A = L.air.uniforms, chant = document.getElementById('chant');
      return {
        shock: +A.uShock.value.w.toFixed(3), white: +u.uWhite.value.toFixed(3), ink: u.uInk.value, doom: +u.uDoom.value.toFixed(3), hole: u.uHole.value.w,
        cut: u.uCutFx.value.x + u.uCutStep.value.y + u.uCutStep.value.w + u.uCutWorld.value.w + u.uCutDraw.value.x, fov: +(L.camera.fov - L.world.fov).toFixed(2),
        words: chant ? [...chant.children].filter((e) => !e.classList.contains('gone')).length : 0,
        phases: [L.spells.cleave.phase, L.purple.phase, L.atomic.phase, L.time.phase].join(' '),
      };
    };
    g.cleave = () => { const S = L.spells; S.press(); g.step(0.05); S.release(); g.step(0.2); g.look = [-0.02, 0]; g.step(0.2); g.look = [0, 0]; S.press(); g.step(0.05); g.look = [0.02, 0]; g.step(0.4); g.look = [0, 0]; S.release(); };
    L.teleport(0, 36, 0, 0); L.player.pitch = 0.08; g.step(0.5);
  });
  const run = (fn, arg) => page.evaluate(fn, arg);
  const settled = async (what, wait = 2) => {
    const r = await run((w) => { G.step(w); return G.rest(); }, wait);
    check(r.shock === 0 && r.white === 0 && r.ink === 0 && r.doom < 0.02 && r.hole === 0 && r.cut === 0 && Math.abs(r.fov) < 0.05 && r.words === 0 && r.phases === 'idle idle idle idle', what, JSON.stringify(r));
  };

  // The Cleave, twice: its ring of wind goes out over the grass each time, and is taken up when it is done.
  for (let n = 0; n < 2; n++) {
    const r = await run(() => { const L = window.lab; L.spells.select(8); G.step(0.3); G.cleave(); const t = []; for (let i = 0; i < 30; i++) { G.step(0.1); t.push(L.air.uniforms.uShock.value.z); } return t; });
    check(Math.max(...r) > 60, `Cleave ${n + 1}: its ring goes out over the grass`, `furthest ${Math.max(...r).toFixed(1)} m`);
    await settled(`Cleave ${n + 1}: all of it gone after`, 1);
  }
  // The Cleave: aimed, then put away with the right button.
  await run(() => { const L = window.lab; L.spells.press(); G.step(0.05); L.spells.release(); G.step(0.3); L.setInput(() => ({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, strafe: true, cast: null, spell: 0 })); G.step(0.05); L.setInput(() => ({ move: { x: 0, y: 0 }, look: { x: G.look[0], y: G.look[1] }, strafe: false, cast: null, spell: 0 })); });
  await settled('Cleave put away while aimed');
  // The Cleave, reset with R in the instant after it is let go: the meadow put back stays whole.
  const cut = await run(() => { const L = window.lab; L.reset(); G.step(1); G.cleave(); L.step(1 / 60, 2); L.reset(); G.step(1.5); return { bared: L.world.bared, fallen: L.ruin.fallen, broken: L.ruin.broken }; });
  check(cut.bared === 0 && cut.fallen === 0 && cut.broken === 0, 'Cleave reset in its instant: nothing is cut after', JSON.stringify(cut));
  await settled('Cleave reset in its instant: all of it gone after');

  // The Void Lance: let go too soon; set aside when full; reset with R as it flies; and thrown through with the window made larger.
  await run(() => { const L = window.lab; L.spells.select(9); G.step(0.3); L.spells.press(); G.step(0.8); L.spells.release(); });
  await settled('Void Lance let go too soon');
  await run(() => { const L = window.lab; L.spells.press(); G.step(4.5); L.spells.select(0); L.spells.release(); });
  await settled('Void Lance set aside, full', 4);
  await run(() => { const L = window.lab; L.spells.select(9); G.step(0.3); L.spells.press(); G.step(2.2); L.spells.release(); G.step(0.6); L.reset(); });
  await settled('Void Lance reset with R as it flies');
  await run(() => { const L = window.lab; L.spells.press(); G.step(2.2); L.spells.release(); G.step(0.5); });
  await page.setViewportSize({ width: 1280, height: 720 });
  await run(() => { window.dispatchEvent(new Event('resize')); G.step(6); });
  await settled('Void Lance thrown through, the window made larger as it flew', 4);

  // Nova Within: let go too soon; reset with R as it goes off; wound back by Time as it goes off.
  await run(() => { const L = window.lab; L.spells.select(10); G.step(0.3); L.spells.press(); G.step(1.5); L.spells.release(); });
  await settled('Nova Within let go too soon', 4);
  await run(() => { const L = window.lab; L.spells.press(); G.step(2.7); L.spells.release(); G.step(1); L.reset(); });
  await settled('Nova Within reset with R as it goes off');
  const was = await run(() => window.lab.world.bared);
  await run(() => { const L = window.lab; L.spells.select(10); G.step(2); L.spells.press(); G.step(2.7); L.spells.release(); G.step(0.8); L.spells.select(7); G.step(0.05); L.spells.press(); G.step(0.05); L.spells.release(); G.step(0.3); L.spells.press(); G.step(8); L.spells.release(); G.step(0.2); L.spells.press(); G.step(0.05); L.spells.release(); });
  await settled('Nova Within wound back by Time, and time let go', 3);
  check((await run(() => window.lab.world.bared)) === was, 'Nova Within wound back: the crater filled again');

  const g = await run(() => ({ frames: G.frames, black: G.black }));
  check(g.black === 0, 'no frame came out black', `${g.black} of ${g.frames}`);
  check(errors.length === 0, 'nothing went wrong in the page', errors.slice(0, 4).join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(bad ? `${bad} failed` : 'all well');
process.exit(bad ? 1 : 0);

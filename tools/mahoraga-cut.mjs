// Mahoraga grown and cut, looked at (pmar's GROWS and 2640aa9, on Mahoraga 2.0): he is put before whoever plays (no
// ritual, his mind stopped) and shown one thing after another until the wheel has turned so many times, a still at
// each from the same place, whoever plays standing beside him for scale (shots/work/maho-grow-<turns>.png); then he is
// made anew and a Cleave is struck through him, as the staff strikes one, and stills are taken as he comes apart, lies
// in pieces, is put back together and is whole (shots/work/maho-cut-<n>.png). Both sheets: shots/work/maho-grow.jpg,
// shots/work/maho-cut.jpg. Says what it saw, and fails if he did not grow, did not come apart, or was not put back.
//   CHROME=... node tools/mahoraga-cut.mjs [--size 960x720]      (runs dist/: npm run build first; served here, on a port of its own)
import { mkdirSync, createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const [W, H] = flag('size', '960x720').split('x').map(Number);
const out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const root = resolve(here, 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let failed = false;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed = true; };
const grown = [], cuts = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall|no buildings|WebGPU|powerPreference|preloaded using link preload/i.test(m.text())) problems.push(`${m.type()}: ${m.text().slice(0, 500)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 400)} ${(e.stack ?? '').split('\n').slice(1, 4).join(' | ')}`));
  await page.addInitScript(() => { try { localStorage.removeItem('small-magic.mahoraga'); } catch { /* */ } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nosound`);
  await page.waitForFunction(() => window.lab?.ready && window.lab?.mahoraga?.ready, null, { timeout: 400000 });
  await page.evaluate(() => {
    const L = window.lab, hide = document.createElement('style');
    hide.textContent = 'body > *:not(#view) { display: none !important; }'; document.head.appendChild(hide);
    L.begin?.();
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; window.SPOT = { x: s.x + Math.sin(s.yaw) * 26, z: s.z + Math.cos(s.yaw) * 26, yaw: s.yaw };
    L.summoner.takes = () => {};
    L.step(1 / 60, 30);
  });
  // (he stands at SPOT facing back along the meadow; whoever plays a little to his left, so as to be measured by)
  const setUp = () => page.evaluate(() => {
    const L = window.lab, M = L.mahoraga.wild, P = window.SPOT;
    M.trial({ x: P.x, z: P.z }, P.yaw + Math.PI); M.still = true;
    L.walker.place(P.x + Math.cos(P.yaw) * 6, P.z - Math.sin(P.yaw) * 6, P.yaw + Math.PI);
    L.step(1 / 60, 20);
  });
  const look = (far, up, side = 0.25, aim = 0.75) => page.evaluate(([far, up, side, aim]) => {
    const L = window.lab, P = window.SPOT, g = L.ground(P.x, P.z), sx = -Math.cos(P.yaw), sz = Math.sin(P.yaw);
    // (from before him, back toward where whoever plays came in, a little to one side and up; aimed at his middle)
    L.view([P.x - Math.sin(P.yaw) * far + sx * far * side, g + up, P.z - Math.cos(P.yaw) * far + sz * far * side], [P.x, g + up * aim, P.z]);
  }, [far, up, side, aim]);

  // ---- he grows as he adapts ----
  await setUp();
  for (const want of [0, 3, 6, 9, 14]) {
    const got = await page.evaluate((want) => {
      const L = window.lab, M = L.mahoraga.wild, kinds = ['wind', 'fire', 'cold', 'impact', 'blast', 'gravity', 'nova'];
      let n = 0;
      while (M.adapt.turns < want && n < 60 * 90) { if (n % 20 === 0) for (const k of kinds) M.adapt.expose(k, 900); L.step(1 / 60, 1); n++; }
      L.step(1 / 60, 150);
      return { turns: M.adapt.turns, size: M.size, h: M.entity.height, r: M.entity.radius };
    }, want);
    await look(26, 7, 0.15, 0.85);
    await page.evaluate(() => window.lab.step(1 / 60, 2));
    const f = resolve(out, `maho-grow-${got.turns}.png`);
    await page.screenshot({ path: f });
    grown.push({ ...got, f });
    console.log(`turns ${got.turns}: size ${got.size.toFixed(2)}, height ${got.h.toFixed(1)} m, girth ${got.r.toFixed(2)} m`);
  }
  ok(grown.at(-1).size > grown[0].size + 0.5, `he grew with what he learned (${grown[0].size.toFixed(2)} to ${grown.at(-1).size.toFixed(2)})`);
  ok(grown.at(-1).size <= 2.0 + 1e-6, 'and no bigger than his cap');

  // ---- cut apart by a Cleave, and put back ----
  await setUp();
  const before = await page.evaluate(() => {
    const L = window.lab, M = L.mahoraga.wild, t = M.trace, g = L.ground(t.x, t.z);
    // (a mark on him first: it is to be seen on whichever piece of him it was on)
    M.harm('blast', 260, new L.THREE.Vector3(t.x, g + 4.2, t.z), new L.THREE.Vector3(0, 0, -1));
    L.step(1 / 60, 10);
    return { life: M.life ?? L.mahoraga.life, at: [t.x, g, t.z] };
  });
  await look(12, 4, 0.6, 0.55);
  // (a Cleave as the staff strikes one: from whoever plays, across him at his waist, slanting)
  await page.evaluate(() => {
    const L = window.lab, M = L.mahoraga.wild, t = M.trace, g = L.ground(t.x, t.z), THREE = L.THREE;
    const eye = new THREE.Vector3(t.x, g + 3.4, t.z).addScaledVector(new THREE.Vector3(Math.sin(window.SPOT.yaw), 0, Math.cos(window.SPOT.yaw)), -16);
    const to = (dx, dy) => new THREE.Vector3(t.x, g + 3.4 + dy, t.z).add(new THREE.Vector3(-Math.cos(window.SPOT.yaw) * dx, 0, Math.sin(window.SPOT.yaw) * dx)).sub(eye);
    window.__lifeWas = L.mahoraga.life;
    L.spells.cleave.strike(eye, to(-7, 0.9), to(7, -0.9), { circle: false });
  });
  const marks = [0.15, 0.45, 0.9, 1.5, 2.2, 2.7, 3.2, 4.4];
  let tAt = 0, sawPieces = 0, sawLive = false, sawMend = false, wasWhole = false, limbs = '';
  for (const [i, at] of marks.entries()) {
    const st = await page.evaluate((dt) => { const L = window.lab; L.step(1 / 60, Math.max(1, Math.round(dt * 60))); const M = L.mahoraga.wild; return { cut: M.cut, life: L.mahoraga.life, phase: L.mahoraga.phase }; }, at - tAt);
    tAt = at;
    const f = resolve(out, `maho-cut-${i}.png`);
    await page.screenshot({ path: f });
    cuts.push({ at, f, ...st });
    sawPieces = Math.max(sawPieces, st.cut.pieces); sawLive ||= st.cut.live; sawMend ||= st.cut.mending; if (st.cut.limbs) limbs = st.cut.limbs;
    if (i === marks.length - 1) wasWhole = !st.cut.on && st.cut.mesh;
    console.log(`t ${at.toFixed(2)}s: ${st.cut.on ? `${st.cut.pieces} pieces${st.cut.live ? ', a part still him' : ''}${st.cut.mending ? ', put back together' : ''}` : 'whole'}; life ${(st.life * 100).toFixed(1)}%, ${st.phase}`);
  }
  const after = await page.evaluate(() => ({ life: window.lab.mahoraga.life, was: window.__lifeWas, turnsSlash: window.lab.mahoraga.adapt.level('slash'), known: window.lab.mahoraga.adapt.known.map((k) => k.kind).join(',') }));
  ok(sawPieces >= 2, `the Cleave took him apart (${sawPieces} pieces)`);
  ok(sawLive, `a part of him went on as him (${limbs || 'no limbs'})`);
  ok(sawMend, 'the pieces were drawn back to him');
  ok(wasWhole, 'and he was whole again');
  ok(after.life < after.was, `it hurt him (${(after.was * 100).toFixed(1)}% to ${(after.life * 100).toFixed(1)}%)`);
  ok(/slash/.test(after.known), `and he was shown the Cleave (${after.known})`);
  ok(!problems.length, problems.length ? `page problems:\n  ${[...new Set(problems)].slice(0, 8).join('\n  ')}` : 'no errors on the page');
} catch (e) {
  console.log('FAIL', e.message); failed = true;
} finally {
  await browser.close();
  server.close();
}
const sheet = (list, name, label) => {
  if (!list.length) return;
  const w = 480, h = Math.round(480 * H / W), cols = Math.min(4, list.length);
  const lay = list.map((x, i) => `[${i}:v]scale=${w}:${h},drawtext=fontfile=/Windows/Fonts/arial.ttf:text='${label(x)}':fontsize=24:fontcolor=white:borderw=3:bordercolor=black:x=10:y=10[v${i}]`).join(';');
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...list.flatMap((x) => ['-i', x.f]), '-filter_complex', `${lay};${list.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${list.length}:layout=${list.map((_, i) => `${(i % cols) * w}_${Math.floor(i / cols) * h}`).join('|')}:fill=black`, '-frames:v', '1', '-q:v', '3', resolve(out, name)]);
  console.log(resolve(out, name));
};
try {
  sheet(grown, 'maho-grow.jpg', (x) => `turns ${x.turns}  size ${x.size.toFixed(2)}`);
  sheet(cuts, 'maho-cut.jpg', (x) => `t ${x.at.toFixed(2)}s  ${x.cut.on ? `${x.cut.pieces} pieces${x.cut.mending ? ' mending' : ''}` : 'whole'}`);
} catch (e) { console.log('(no sheet:', e.message.split('\n')[0], ')'); }
process.exit(failed ? 1 : 0);

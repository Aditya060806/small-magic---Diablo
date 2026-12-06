// Orvane, the Ashen King, looked at: stood in the meadow in his stance, and photographed from about him
// (shots/work/king-*.png), for seeing how he is made. With --fight, the fight is played a while and photographed as it
// goes. With --court, he is summoned and opens his domain, and the Ashen Court is photographed as it stands about him
// (king-court-*.png).
//   node tools/king-look.mjs [--size 1280x720] [--only front,side,face,belly,back] [--fight] [--court] [--query ""] [--dist dist] [--damage] [--level]
// Runs dist/ (npm run build first; or another build, `--dist dir`), served here. With --damage, before the stills he is
// cut a few times, his left forearm is taken off, his mouth opened and his brow drawn down (king-body.js's own API,
// reached through the scene: the skinned mesh drawn with the 'king' material carries it as userData.body); the stills
// are named king-dmg-*.png. With --level, his head and back are held straight, to see his face square on; with --open,
// his arms are held out from his sides, to see his forearms and hands.
import { mkdirSync, createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const only = flag('only', '').split(',').filter(Boolean), fight = args.includes('--fight'), court = args.includes('--court'), damage = args.includes('--damage'), level = args.includes('--level'), open = args.includes('--open');
const out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const root = resolve(here, flag('dist', 'dist'));
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall|no buildings|WebGPU|powerPreference/i.test(m.text())) problems.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 400)} ${(e.stack ?? '').split('\n').slice(1, 4).join(' | ')}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const L = window.lab;
    L.begin?.();
    await L.kings.whenReady;
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    L.third = true;
    L.step(1 / 60, 20);
  });
  const shot = (name) => page.screenshot({ path: resolve(out, `king-${damage ? 'dmg-' : ''}${name}.png`) });
  // (his body, found in the scene: its triangles, how long it took to make; and, with --level, his head held level)
  console.log('body:', JSON.stringify(await page.evaluate(([level, open]) => {
    const L = window.lab; let body = null;
    L.scene.traverse((o) => { if (o.isSkinnedMesh && o.material?.customProgramCacheKey?.() === 'king') body = o.userData.body ?? body; });
    if (!body) return null;
    if (level) { const pose = body.pose; body.pose = (p) => pose({ ...p, spine: [0, 0, 0], chest: [0, 0, 0], upper: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] }); }
    if (open) { const pose = body.pose; body.pose = (p) => pose({ ...p, carried: true, armL: { at: [0.62, 1.22, 0.32], bend: [0.3, -0.5, -1], hand: [0, 0, -20] }, armR: { at: [-0.62, 1.22, 0.32], bend: [-0.3, -0.5, -1], hand: [0, 0, 20] } }); }
    return { triangles: body.triangles, bakeMs: Math.round(body.bakeMs ?? -1) };
  }, [level, open])));
  if (court) {
    // (he is summoned before whoever plays, left to stand, and opens his domain; they are not to be hurt by it)
    await page.evaluate(() => {
      const L = window.lab, K = L.kings.first;
      L.summoner.takes = () => {};
      K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.9 });
      for (let i = 0; i < 20; i++) L.step(1 / 60, 1);
      K.passive = true; K.test.openDomain(false);
      for (let i = 0; i < 150; i++) L.step(1 / 60, 1);
    });
    // (the eye in the court's own measures: x to its left, z before it, from where it stands)
    const views = { courtF: { eye: [0, 5, 27], at: [0, 6, 0] }, courtT: { eye: [15, 15, 17], at: [0, 4, -2] }, courtH: { eye: [0, 30, 24], at: [0, 0, -1] }, courtB: { eye: [-6, 7, -26], at: [0, 6, 0] }, courtS: { eye: [-3, 2.2, 13], at: [0, 6, -4] }, courtN: { eye: [1.2, 3.6, 6.5], at: [0, 3, -4] } };
    for (const [name, v] of Object.entries(views)) {
      if (only.length && !only.includes(name)) continue;
      const ok = await page.evaluate(([v]) => {
        const L = window.lab; let m = null;
        L.scene.traverse((o) => { if (o.isMesh && o.material?.customProgramCacheKey?.() === 'king-court') m = o; });
        if (!m) return false;
        const p = m.position, yaw = m.rotation.y, gy = L.world.ground(p.x, p.z);
        const toW = (q) => [p.x + q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), gy + q[1], p.z - q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)];
        L.view(toW(v.eye), toW(v.at));
        L.step(1 / 60, 4);
        return true;
      }, [v]);
      if (!ok) { console.log('no court in the scene'); break; }
      await page.screenshot({ path: resolve(out, `king-${name}.png`) });
    }
  } else if (!fight) {
    // (stood a little ahead, facing back along the way they came; the eye moved about him)
    const views = {
      front: { eye: [0, 1.6, 6.2], at: [0, 1.45, 0] }, side: { eye: [5.6, 1.7, 1.2], at: [0, 1.45, 0] }, back: { eye: [-1.5, 2.0, -5.8], at: [0, 1.5, 0] },
      face: { eye: [0.05, 2.5, 0.95], at: [0, 2.48, 0] }, faceL: { eye: [0.62, 2.52, 0.8], at: [0, 2.48, 0] }, faceR: { eye: [-0.62, 2.52, 0.8], at: [0, 2.48, 0] }, belly: { eye: [0.2, 1.75, 1.6], at: [0, 1.62, 0] }, low: { eye: [1.4, 0.4, 4.2], at: [0, 2.0, 0] }, bust: { eye: [0.25, 2.15, 2.1], at: [0, 2.0, 0] }, three: { eye: [3.6, 2.2, 4.6], at: [0, 1.4, 0] },
      // (nearer: the whole of him filling the frame, before, three-quarters, side and behind)
      nearF: { eye: [0, 1.55, 3.7], at: [0, 1.42, 0] }, nearT: { eye: [2.2, 1.9, 2.9], at: [0, 1.45, 0] }, nearS: { eye: [3.7, 1.6, 0.3], at: [0, 1.42, 0] }, nearB: { eye: [-0.9, 1.8, -3.6], at: [0, 1.5, 0] },
      // (close: his face before him and from his right, his chest and belly)
      faceC: { eye: [0.02, 2.5, 0.52], at: [0, 2.49, 0] }, faceRC: { eye: [-0.36, 2.52, 0.4], at: [0, 2.49, 0] }, torso: { eye: [0.12, 1.95, 1.25], at: [0, 1.85, 0] }, hips: { eye: [0.15, 1.45, 1.1], at: [0, 1.4, 0] },
    };
    if (damage) await page.evaluate(() => {
      // a few cuts (from points of him as he stood, carried to where they are now), a forearm off, his mouth open
      const L = window.lab, T = L.THREE; let body = null;
      L.scene.traverse((o) => { if (o.isSkinnedMesh && o.material?.customProgramCacheKey?.() === 'king') body = o.userData.body ?? body; });
      if (!body) throw new Error('no body to hurt');
      const s = L.world.start, p = new T.Vector3(s.x + Math.sin(s.yaw) * 12, 0, s.z + Math.cos(s.yaw) * 12); p.y = L.world.ground(p.x, p.z);
      L.kings.show(p, s.yaw + Math.PI); L.step(1 / 60, 2);
      const P = (bone, q) => body.on(bone, new T.Vector3(...q));
      // (one an older cut, closing: healed most of the way)
      body.cut(P('Chest', [-0.2, 1.37, 0.09]), P('Chest', [-0.06, 1.29, 0.13]), 0.7); body.healCuts(0.3);
      body.cut(P('Upper', [0.16, 1.52, 0.12]), P('Spine', [-0.12, 1.24, 0.13]), 0.9);
      body.cut(P('LArm', [0.33, 1.66, 0.02]), P('LArm', [0.38, 1.53, 0.04]), 0.6);
      body.cut(P('Head', [0.06, 1.835, 0.075]), P('Head', [0.015, 1.775, 0.1]), 0.35);
      body.cut(P('RUpLeg', [-0.05, 0.9, 0.16]), P('RLeg', [-0.2, 0.62, 0.16]), 0.8);
      body.cut(P('Upper', [-0.3, 1.5, -0.28]), P('Spine', [0.15, 1.15, -0.3]), 0.7);
      const pose = body.pose; body.pose = (q) => pose({ ...q, jaw: 1, brow: 1 });
      // (his left forearm off; whatever drives him writes its own idea of his forearms into body.sever each frame: held
      // off, so the stump stays)
      Object.defineProperty(body, 'sever', { get: () => ({ LFore: 0, RFore: 1 }), set: () => {}, configurable: true });
    });
    for (const [name, v] of Object.entries(views)) {
      if (only.length && !only.includes(name)) continue;
      await page.evaluate(([v]) => {
        const L = window.lab, T = L.THREE, s = L.world.start;
        const p = new T.Vector3(s.x + Math.sin(s.yaw) * 12, 0, s.z + Math.cos(s.yaw) * 12); p.y = L.world.ground(p.x, p.z);
        const yaw = s.yaw + Math.PI;
        L.kings.show(p, yaw);
        // (the eye in his own measures: x to his left, z before him)
        const toW = (q) => [p.x + q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), p.y + q[1], p.z - q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)];
        L.view(toW(v.eye), toW(v.at));
        L.step(1 / 60, 4);
      }, [v]);
      await shot(name);
    }
  } else {
    await page.evaluate(() => { const L = window.lab; L.kings.summon(L.walker.feet, L.walker.yaw, { skip: false }); });
    for (let i = 0; i < 24; i++) {
      await page.evaluate(() => window.lab.step(1 / 60, 30));
      await shot(`fight${String(i).padStart(2, '0')}`);
      console.log(i, JSON.stringify(await page.evaluate(() => window.lab.kings.debug)));
    }
  }
  if (problems.length) console.log('problems:\n  ' + problems.slice(0, 12).join('\n  '));
} finally {
  await browser.close();
  server.close();
}

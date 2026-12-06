// Orvane's authored body (king-model.js) against the one made in code, filmed the same way from the gameplay camera,
// side by side: idle; the Verdict at 1x and 4x slow; wounded, then mending; death, then summoned again. And stills
// from about him (`look`), and what each costs to draw (`perf`).
//   CHROME=... node tools/model-film.mjs [--dist dist-model] [--scenes look,idle,verdict,slow,hurt,death,perf]
//              [--bodies authored,procedural] [--fps 30] [--size 960x540] [--out shots/model]
// The build: `VITE_KING_MODEL=authored vite build --outDir dist-model` (the authored body by default there; each body
// is asked for by ?model=). Writes <out>/<scene>-<body>.mp4, <out>/<scene>-sbs.mp4 (side by side), <out>/<scene>-sheet.jpg
// (a contact sheet of both, to look at), <out>/perf.json.
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const dist = flag('dist', 'dist-model'), fps = Number(flag('fps', 30));
const scenes = flag('scenes', 'look,idle,verdict,slow,hurt,death,perf').split(',');
const bodies = flag('bodies', 'authored,procedural').split(',');
const [W, H] = flag('size', '960x540').split('x').map(Number);
const out = resolve(here, flag('out', 'shots/model'));
mkdirSync(out, { recursive: true });
const ff = (a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const perf = {};

// what each scene does, a frame at a time: (L, K, n) -> done?  (n: the frame; dt: the world's step for it)
const SCENES = {
  idle: { secs: 4, setup: 'stand' },
  verdict: { secs: 6.2, setup: 'verdict' },
  slow: { secs: 7.5, setup: 'verdict', slow: 4, from: 58 },
  hurt: { secs: 7, setup: 'stand', near: 6 },
  kindle: { secs: 2.4, setup: 'verdict', from: 2, cam: 'arm' },
  hurtclose: { secs: 7, setup: 'stand', near: 6, cam: 'close', as: 'hurt' },
  death: { secs: 8.5, setup: 'stand', near: 7 },
};

async function film(body, scene) {
  const S = SCENES[scene];
  const q = `?capture&nopad&nomusic&model=${body}${S.setup === 'verdict' ? '&verdict' : ''}`;
  const { page, errors, close } = await openLab(q, { dist, size: [W, H] });
  const frames = resolve(out, `${scene}-${body}-frames`);
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
  try {
    await page.addStyleTag({ content: '#spells,#aim,#life,#hurt,#reset-tip,#book-tip,#grade-note,#fps,#hint{display:none!important}' });
    await page.evaluate(async ([setup, near, from]) => {
      const L = window.lab; L.begin?.();
      await L.kings.whenReady; L.renderer.setAnimationLoop(null);
      const w = L.world.way, q = w[Math.floor(w.length * 0.55)], q2 = w[Math.floor(w.length * 0.55) + 3]; L.teleport(q[0], q[1], q2[0], q2[1]);
      L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, dash: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
      L.step(1 / 60, 30);
      const K = L.kings.first, f = L.walker.feet, yw = L.walker.yaw;
      if (setup === 'verdict') { for (let i = 0; i < 300 && K.phase === 'idle'; i++) L.step(1 / 60); }
      if (from != null) { const e = K.entity; for (let i = 0; i < 1200; i++) { const a = K.test.act; if (a?.kind === 'verdict' && a.t * 30 >= from) break; L.step(1 / 60); if (i % 30 === 0 && !(a?.kind === 'verdict')) { const f2 = L.walker.feet; e.pos.x = f2.x + Math.sin(yw) * 9; e.pos.z = f2.z + Math.cos(yw) * 9; e.pos.y = L.ground(e.pos.x, e.pos.z); } } window.__skipped = K.test.act?.kind; window.__f = { t: 0, did: {} }; return; }
      else { K.summon(f, yw, { skip: true, mood: 0 }); K.passive = true; }
      const e = K.entity; e.pos.x = f.x + Math.sin(yw) * (near ?? 9); e.pos.z = f.z + Math.cos(yw) * (near ?? 9); e.pos.y = L.ground(e.pos.x, e.pos.z);
      L.step(1 / 60, setup === 'verdict' ? 1 : 20);
      window.__f = { t: 0, did: {} };
    }, [S.setup, S.near ?? null, S.from ?? null]);
    const total = Math.round(S.secs * fps);
    for (let n = 0; n < total; n++) {
      await page.evaluate(([scene0, fps, slow, cam]) => {
        const scene = scene0;
        const L = window.lab, K = L.kings.first, T = K.test, F = window.__f, dir = new L.THREE.Vector3(1, 0, 0.3).normalize();
        const dt = 1 / fps / slow;
        if (scene === 'hurt') {
          for (const [at, amt] of [[0.6, 380], [1.2, 420], [1.8, 360]]) if (F.t >= at && !F.did[at]) { F.did[at] = 1; T.take({ kind: 'slash', amount: amt, dir: dir.clone().applyAxisAngle(new L.THREE.Vector3(0, 0, 1), at), technique: true, from: 'player' }); }
          if (F.t >= 3.2 && T.act?.kind !== 'heal' && F.t < 6.4) T.begin({ move: 'heal', dur: 3 });
        }
        if (scene === 'death') {
          if (F.t >= 0.8 && !F.did.kill) { F.did.kill = 1; K.passive = false; T.take({ kind: 'slash', amount: 99999, dir, technique: true, from: 'player' }); }
          if (F.t >= 7.0 && !F.did.again) { F.did.again = 1; const f = L.walker.feet, yw = L.walker.yaw; K.summon(f, yw, { skip: true, mood: 0 }); K.passive = true; const e = K.entity; e.pos.x = f.x + Math.sin(yw) * 7; e.pos.z = f.z + Math.cos(yw) * 7; e.pos.y = L.ground(e.pos.x, e.pos.z); }
        }
        // (the step is cut in four, as a game at 120 Hz would be; and the camera's step is the real one)
        for (let i = 0; i < 2; i++) L.step(dt / 2);
        F.t += dt;
        // (close: a three-quarter view of him from 3.6 m, at his chest, from his right front)
        if (cam === 'arm') { let b = null; L.scene.traverse((o) => { if (!b && o.userData?.body) b = o.userData.body; }); const h = b.at('RFore', new L.THREE.Vector3()), p = K.entity.pos, f = L.walker.feet, a = Math.atan2(f.x - p.x, f.z - p.z) - 0.35; L.view([h.x + Math.sin(a) * 2.4, h.y + 0.5, h.z + Math.cos(a) * 2.4], [h.x, h.y + 0.15, h.z]); L.step(1e-6, 1); }
        if (cam === 'close') { const p = K.entity.pos, f = L.walker.feet, a = Math.atan2(f.x - p.x, f.z - p.z) - 0.7; L.view([p.x + Math.sin(a) * 3.6, p.y + 2.0, p.z + Math.cos(a) * 3.6], [p.x, p.y + 1.6, p.z]); L.step(1e-6, 1); }
      }, [S.as ?? scene, fps, S.slow ?? 1, S.cam ?? 'eye']);
      await page.screenshot({ path: resolve(frames, `${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
    }
    ff(['-framerate', String(fps), '-i', resolve(frames, '%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', resolve(out, `${scene}-${body}.mp4`)]);
    if (errors.length) console.log(`  ${scene}/${body} page errors:`, errors.slice(0, 3));
  } finally { await close(); }
}

async function look(body) {
  const { page, errors, close } = await openLab(`?capture&nopad&nomusic&model=${body}`, { dist, size: [W, H] });
  try {
    await page.addStyleTag({ content: '#spells,#aim,#life,#hurt,#reset-tip,#book-tip,#grade-note,#fps,#hint,#hud{display:none!important}' });
    await page.evaluate(async () => {
      const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
      const w = L.world.way, q = w[Math.floor(w.length * 0.55)], q2 = w[Math.floor(w.length * 0.55) + 3]; L.teleport(q[0], q[1], q2[0], q2[1]);
      L.step(1 / 60, 30);
      const K = L.kings.first, f = L.walker.feet, yw = L.walker.yaw;
      K.summon(f, yw, { skip: true, mood: 0 }); K.passive = true;
      const e = K.entity; e.pos.x = f.x + Math.sin(yw) * 12; e.pos.z = f.z + Math.cos(yw) * 12; e.pos.y = L.ground(e.pos.x, e.pos.z);
      L.step(1 / 60, 90);
    });
    for (const [nm, ang, dist2, h, th] of [['front', 0, 5.2, 1.6, 1.45], ['tq', 0.75, 5.2, 1.7, 1.45], ['side', 1.57, 5.2, 1.6, 1.45], ['back', 3.14, 5.2, 1.8, 1.5], ['face', 0.3, 1.6, 2.35, 2.3]]) {
      await page.evaluate(([ang, d, h, th]) => {
        const L = window.lab, K = L.kings.first, p = K.entity.pos, yaw = K.debug?.yaw ?? Math.atan2(L.walker.feet.x - p.x, L.walker.feet.z - p.z);
        const a = yaw + ang;
        L.view([p.x + Math.sin(a) * d, p.y + h, p.z + Math.cos(a) * d], [p.x, p.y + th, p.z]); L.step(1e-6, 1);
      }, [ang, dist2, h, th]);
      await page.screenshot({ path: resolve(out, `look-${body}-${nm}.jpg`), type: 'jpeg', quality: 90 });
    }
    if (errors.length) console.log(`  look/${body} page errors:`, errors.slice(0, 3));
  } finally { await close(); }
}

async function measure(body) {
  const { page, errors, close } = await openLab(`?capture&nopad&nomusic&model=${body}`, { dist, size: [1280, 720] });
  try {
    const r = await page.evaluate(async () => {
      const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
      const w = L.world.way, q = w[Math.floor(w.length * 0.55)], q2 = w[Math.floor(w.length * 0.55) + 3]; L.teleport(q[0], q[1], q2[0], q2[1]);
      L.step(1 / 60, 30);
      const K = L.kings.first, f = L.walker.feet, yw = L.walker.yaw;
      const R = L.renderer, info = () => { R.info.reset?.(); return null; };
      const frame = () => { const t = performance.now(); L.step(1 / 60, 1); R.getContext().finish?.(); return performance.now() - t; };
      // without him, then with him (the same view): what he adds
      const sample = (n) => { info(); R.info.autoReset = false; R.info.reset(); const ts = []; for (let i = 0; i < n; i++) ts.push(frame()); const calls = R.info.render.calls / n, tris = R.info.render.triangles / n; R.info.autoReset = true; ts.sort((a, b) => a - b); return { ms: +ts[Math.floor(n / 2)].toFixed(2), calls: Math.round(calls), tris: Math.round(tris) }; };
      for (let i = 0; i < 30; i++) frame();
      const without = sample(90);
      K.summon(f, yw, { skip: true, mood: 0 }); K.passive = true;
      const e = K.entity; e.pos.x = f.x + Math.sin(yw) * 8; e.pos.z = f.z + Math.cos(yw) * 8; e.pos.y = L.ground(e.pos.x, e.pos.z);
      for (let i = 0; i < 60; i++) frame();
      const withHim = sample(90);
      let body = null; L.scene.traverse((o) => { if (o.userData?.body) body = o.userData.body; });
      // (his own: the body's mesh drawn alone, and what its pose and secondary motion cost on the CPU)
      const t0 = performance.now(); for (let i = 0; i < 200; i++) { body.clothStep(1 / 60, { x: 0, z: 0, k: 1 }); } const stepMs = (performance.now() - t0) / 200;
      return { without, withHim, bodyTris: body.triangles, stepMs: +stepMs.toFixed(3), cloth: !!body.cloth, model: !!body.model };
    });
    perf[body] = r;
    if (errors.length) console.log(`  perf/${body} page errors:`, errors.slice(0, 3));
  } finally { await close(); }
}

for (const scene of scenes) {
  if (scene === 'look') { for (const b of bodies) await look(b); console.log('look done'); continue; }
  if (scene === 'perf') { for (const b of bodies) await measure(b); writeFileSync(resolve(out, 'perf.json'), JSON.stringify(perf, null, 1)); console.log('perf', JSON.stringify(perf)); continue; }
  for (const b of bodies) await film(b, scene);
  // (side by side whenever both are there: a body filmed before can stand beside one filmed now)
  if (['authored', 'procedural'].every((b) => existsSync(resolve(out, `${scene}-${b}.mp4`)))) {
    const [a, b] = ['authored', 'procedural'];
    ff(['-i', resolve(out, `${scene}-${a}.mp4`), '-i', resolve(out, `${scene}-${b}.mp4`), '-filter_complex', 'hstack=inputs=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', resolve(out, `${scene}-sbs.mp4`)]);
    // (a contact sheet: every so many frames of each, one above the other, to look at)
    const n = Math.round(SCENES[scene].secs * fps), every = Math.max(1, Math.floor(n / 8));
    ff(['-i', resolve(out, `${scene}-sbs.mp4`), '-vf', `select='not(mod(n\\,${every}))',scale=960:-1,tile=2x4`, '-frames:v', '1', '-q:v', '3', resolve(out, `${scene}-sheet.jpg`)]);
  }
  console.log(`${scene} done`);
}

// A still of the game itself for the title (ui/playtest
// 2026-12-04): dusk over the meadow, a field of poppies, the Warden on the left drawing the Void Lance, and Mahoraga
// on the right with his wheel, the hills between them. Everything in it is the game's own (its world, its sky, its
// Warden, his body, the lance), staged here and only here: none of it is in the game when it is played. It was the
// source Patch's cover generation painted the game's cover from (the owner's pick, W1), and that cover is now the
// title's picture, public/ui/loading.webp. This writes its still to shots/work/title.webp, never over that.
//   CHROME=... node tools/title-still.mjs [width]      (npm run build first; serves dist/ itself)
// What is staged, and why it is here and not in the game: the sky and the air are given a dusk (the same uniforms the
// Ashen King's eclipse lays over the day), the sun is let down to the horizon (for the glow behind the hills; its
// shadows are not drawn again, which at this light does not show), and the meadow's flowers are all made poppies (its
// red kind already is one: the others are recoloured in the capture only). Needs ffmpeg (with libwebp) on the path.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { openLab } from './serve-lab.mjs';

const W = Number(process.argv[2] ?? 2560), H = Math.round((W * 9) / 16);
mkdirSync('shots/work', { recursive: true });
const { page: P, errors, close } = await openLab('?nopad&nomusic&q=high', { size: [W, H] });
try {
  await P.evaluate(() => {
    const L = window.lab, T = L.THREE, C = (h, k = 1) => new T.Color(h).multiplyScalar(k);
    L.begin(); L.renderer.setAnimationLoop(null);
    // (nothing written over the picture: the page's own parts are the title's, laid over it)
    document.querySelectorAll('body > div:not(#view)').forEach((e) => { e.style.display = 'none'; });
    // dusk: a deep blue-violet overhead, rose and orange low down where the sun has gone
    const S = L.world.skyU, U = L.air.uniforms;
    S.uZenith.value = C('#0f1866'); S.uHorizon.value = C('#f0a07a'); S.uCloud.value = C('#ffae88', 1.15); S.uCloudMid.value = C('#6d4f9e'); S.uCloudShade.value = C('#1f2466');
    U.uSunCol.value = C('#ffb495', 0.78); U.uSkyCol.value = C('#6a62e6', 0.72); U.uHaze.value = C('#5f63c4'); U.uHazeSun.value = C('#f59a86'); U.uAirK.value = 0.0026;
    { const v = U.uSun.value, h = Math.hypot(v.x, v.z), y = 0.06; v.set((v.x / h) * Math.sqrt(1 - y * y), y, (v.z / h) * Math.sqrt(1 - y * y)); }
    // poppies: every kind of the meadow's flower red (in the capture only)
    L.step(1 / 60, 2);
    L.scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) { const u = L.renderer.properties.get(m)?.uniforms; if (u?.uPetal) u.uPetal.value = ['#e0281e', '#d3231c', '#e8361f', '#ea3a22', '#c81c22'].map((c) => new T.Color(c)); } });
    // the eye: low in the thickest drift of the meadow's west, looking across it to the hills
    const s = L.world.start, yd = s.yaw + 1.0, Fx = Math.sin(yd), Fz = Math.cos(yd), Rx = -Math.cos(yd), Rz = Math.sin(yd);
    const ex = s.x - 42, ez = s.z - 8, ey = L.world.ground(ex, ez) + 0.8;
    // Mahoraga ahead and to the right; the Warden near, to the left, facing him, the Void Lance gathered and held
    const mx = ex + Fx * 14 + Rx * 1.0, mz = ez + Fz * 14 + Rz * 1.0, my = L.world.ground(mx, mz);
    const wx = ex + Fx * 2.6 - Rx * 1.15, wz = ez + Fz * 2.6 - Rz * 1.15;
    L.teleport(wx, wz, mx, mz);
    L.spells.select(L.keyIndex('purple')); L.step(1 / 60, 10);
    L.spells.press(); L.step(1 / 60, 150);
    const myaw = Math.atan2(wx - mx, wz - mz), b = L.lookMahoraga(), SC = 3.0, sy = Math.sin(myaw), cy = Math.cos(myaw);
    const foot = (k, fwd) => new T.Vector3(mx + cy * 0.17 * k * SC + sy * fwd * SC, my + 0.095 * SC, mz - sy * 0.17 * k * SC + cy * fwd * SC);
    // (mid-stride toward her, leaning in, the blade low)
    b.pose({ at: { x: mx, y: my - 0.25, z: mz }, yaw: myaw, hips: [0, -0.06, 0], spine: [12, 0, 0], chest: [8, 0, 0], upper: [6, 0, 0], neck: [10, 0, 0], head: [-14, 0, 0],
      armL: { at: [0.55, 0.62, 0.38], bend: [0.4, 0, -1] }, armR: { at: [-0.5, 0.7, 0.4], bend: [-0.4, 0, -1] }, legL: { at: foot(1, 0.32) }, legR: { at: foot(-1, -0.3) } });
    b.wheelPivot.position.copy(b.at('HeadEnd')).add(new T.Vector3(0, 1.0, 0)); b.wheelPivot.rotation.set(0.18, 0, 0);
    L.view([ex, ey, ez], [ex + Fx * 12 + Rx * 1.2, ey + 1.8, ez + Fz * 12 + Rz * 1.2]);
    L.step(1 / 60, 2);
  });
  await P.screenshot({ path: 'shots/work/title.png' });
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '));
} finally { await close(); }
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', 'shots/work/title.png', '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6', 'shots/work/title.webp']);
console.log(`shots/work/title.webp: ${W} x ${H}`);

// Renders for the three spells that had no painted medallion (ui/playtest 2026-12-04), from the game itself: Mahoraga's
// head and wheel (his in-game body, drawn with him and without him, so that what differs is him), the Void Lance's orb
// gathered at the staff, and Nova Within's barrier as it gathers. The world is put out and only the subject drawn, on
// the dark violet the painted medallions have. tools/spell-medallions.py sets them in the medallions' ring.
//   CHROME=... node tools/spell-portraits.mjs [mh|vl|nova|all]     (npm run build first) -> shots/work/sp-*.png
import { mkdirSync } from 'node:fs';
import { openLab } from './serve-lab.mjs';

const OUT = 'shots/work';
mkdirSync(OUT, { recursive: true });
const which = process.argv[2] ?? 'all';
const { page: P, errors, close } = await openLab('?nopad&nomusic&q=high', { size: [900, 900] });
try {
  await P.evaluate(() => {
    const L = window.lab, T = L.THREE; L.begin(); L.renderer.setAnimationLoop(null);
    document.querySelectorAll('body > div:not(#view)').forEach((e) => { e.style.display = 'none'; });
    window.__iso = (keep) => { // world off, a dark violet ground behind; only what `keep` says drawn
      L.scene.background = new T.Color('#140c2a');
      L.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) { if (o.userData.__v === undefined) o.userData.__v = o.visible; o.visible = o.userData.__v && keep(o); } });
      L.world.group.visible = false;
    };
  });
  if (which === 'all' || which === 'mh') {
    await P.evaluate(() => {
      const L = window.lab, T = L.THREE, s = L.world.start, x = s.x + 30, z = s.z, y = L.world.ground(x, z), yaw = 0.35;
      const b = L.lookMahoraga(), S = 3.0, sy = Math.sin(yaw), cy = Math.cos(yaw), foot = (k) => new T.Vector3(x + cy * 0.15 * k * S, y + 0.095 * S, z - sy * 0.15 * k * S);
      b.pose({ at: { x, y, z }, yaw, hips: [0, -0.03, 0], spine: [5, 0, 0], chest: [5, 0, 0], upper: [7, 0, 0], neck: [14, 0, 0], head: [-10, 0, 0], armL: { at: [0.4, 0.86, 0.12], bend: [0.4, 0, -1] }, armR: { at: [-0.4, 0.86, 0.14], bend: [-0.4, 0, -1] }, legL: { at: foot(1) }, legR: { at: foot(-1) } });
      b.wheelPivot.position.copy(b.at('HeadEnd')).add(new T.Vector3(0, 1.0, 0)); b.wheelPivot.rotation.set(0.18, 0, 0);
      const mine = new Set(); b.root.traverse((o) => mine.add(o)); b.wheelPivot.traverse((o) => mine.add(o));
      window.__iso((o) => mine.has(o));
      const hp = b.at('HeadEnd'); L.view([x + Math.sin(yaw) * 4.4, hp.y + 1.7, z + Math.cos(yaw) * 4.4], [hp.x, hp.y + 0.35, hp.z]); L.step(1 / 60, 2);
      window.__mb = b;
    });
    await P.screenshot({ path: `${OUT}/sp-mh.png` });
    await P.evaluate(() => { const L = window.lab; window.__mb.root.visible = false; window.__mb.wheelPivot.visible = false; L.step(1 / 60, 1); });
    await P.screenshot({ path: `${OUT}/sp-mh-b.png` });
    await P.evaluate(() => { const L = window.lab; window.__mb.root.removeFromParent(); window.__mb.wheelPivot.removeFromParent(); L.scene.traverse((o) => { if (o.userData.__v !== undefined) { o.visible = o.userData.__v; delete o.userData.__v; } }); L.world.group.visible = true; });
  }
  for (const [name, key, hold, after] of [['vl', 'purple', 150, 0], ['nova', 'atomic', 150, 0]]) {
    if (!(which === 'all' || which === name)) continue;
    await P.evaluate(([key, hold, after]) => {
      const L = window.lab, s = L.world.start;
      L.scene.traverse((o) => { if (o.userData.__v !== undefined) { o.visible = o.userData.__v; delete o.userData.__v; } }); L.world.group.visible = true; L.scene.background = null;
      L.spells.release?.(); L.step(1 / 60, 600);
      L.teleport(s.x, s.z, s.x, s.z - 10); L.spells.select(L.keyIndex(key)); L.step(1 / 60, 10);
      L.spells.press(); L.step(1 / 60, hold);
      if (after) { L.spells.release(); L.step(1 / 60, after); }
      window.__iso((o) => { const m = [].concat(o.material ?? []); return m.some((mm) => mm.transparent || mm.blending === 2); });
      const f = L.walker.feet;
      if (key === 'purple') { const p = L.purple.centre; window.__pc = p && [p.x, p.y, p.z]; L.view([p.x + 0.9, p.y + 0.25, p.z - 1.6], [p.x, p.y, p.z]); }
      else L.view([f.x + 7.5, f.y + 4.5, f.z - 11], [f.x, f.y + 1.2, f.z]);
      L.step(1 / 60, 1);
    }, [key, hold, after]);
    await P.screenshot({ path: `${OUT}/sp-${name}.png` });
  }
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '));
  console.log('shots/work/sp-*.png written');
} finally { await close(); }

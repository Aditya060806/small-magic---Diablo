// How the ruin's pieces are drawn as they fall: a building is blown apart, and frame by frame what is drawn (carried
// on from the last readback, ruin.js `carryOn`) is set beside what the physics last said. It counts frames where a
// piece is drawn going back the way it came, a piece at rest drawn somewhere it is not, one drawn under the ground
// where the physics has it above, and one drawn moving while time stands still; and gives the spread of how sharply
// each is drawn speeding up or turning, and how many steps old the readback is that each frame is drawn from.
//   node tools/ruin-motion.mjs [--live] [--frames 240] [--site mill|keep|cottage|abbey] [--stop F] [--heave F] [--late 0..1]
// Stepped clock (?capture) with a frame of real time between frames for the readback to land (`--late`: how often a
// frame does not wait), or `--live`: the game's own clock. `--stop F`: time stands still from frame F. `--heave F`:
// sods are thrown at frame F (bodies written by hand, not read back).
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const SITES = { mill: [22.5, 20.9], keep: [-22, 19.9], cottage: [-10, 30.3], abbey: [27, 42] };
const live = args.includes('--live');
const opts = { live, frames: Number(flag('frames', 240)), late: Number(flag('late', 0)), site: SITES[flag('site', 'mill')], stopAt: Number(flag('stop', -1)), heave: Number(flag('heave', -1)) };
const { page, errors, close } = await openLab(live ? '?nopad&nomusic&nosound' : '?capture&nopad&nomusic');
try {
  const out = await page.evaluate(async (o) => {
    const L = window.lab, R = L.ruin, W = R.world, s = R.structure, M = R.memory, dt = 1 / 60;
    const ids = []; s.pieces.forEach((p, i) => { if (!p.fixed || p.role === 'tree') ids.push(i); });
    if (ids.length !== R.count) return { error: `ids ${ids.length} != ${R.count}` };
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const [x, z] = o.site;
    if (o.live) { L.begin(); for (let i = 0; i < 30; i++) await frame(); }
    L.view([x + 20, L.ground(x, z) + 9, z + 20], [x, L.ground(x, z) + 3, z]);
    if (!o.live) L.step(dt, 2);
    await frame();
    const N = ids.length, prev = new Float32Array(N * 3), prev2 = new Float32Array(N * 3), sp = new Float32Array(N * 3), sp2 = new Float32Array(N * 3), snap = new Float32Array(N * 3), v = [0, 0, 0];
    const st = { back: 0, backSnap: 0, restOff: 0, restOffMax: 0, under: 0, underMax: 0, underSnap: 0, nan: 0, accDrawn: [], accSnap: [], backBy: [], frames: 0, landed: 0, lag: {}, stoppedMoves: 0, stoppedMax: 0, stoppedFrames: new Set() };
    let lastRead = W.readStep, f = -1, stopped = false;
    // (looked at as each frame is drawn: just after the ruin has drawn it, before another readback can land)
    const look = () => {
      f++;
      if (W.readStep !== lastRead) { st.landed++; lastRead = W.readStep; }
      const lag = W.stepCount - W.readStep; st.lag[lag] = (st.lag[lag] ?? 0) + 1;
      const pos = M.pos;
      for (let k = 0; k < N; k++) {
        const b = s.bodies[ids[k]];
        if (!b) continue;
        W.stateInto(b, 'position', snap, k * 3); W.stateInto(b, 'velocity', v);
        const p3 = k * 3, speed = Math.hypot(v[0], v[1], v[2]);
        if (!Number.isFinite(pos[p3] + pos[p3 + 1] + pos[p3 + 2])) st.nan++;
        if (f >= 2 && !b.fixed) {
          const d = [pos[p3] - prev[p3], pos[p3 + 1] - prev[p3 + 1], pos[p3 + 2] - prev[p3 + 2]], d0 = [prev[p3] - prev2[p3], prev[p3 + 1] - prev2[p3 + 1], prev[p3 + 2] - prev2[p3 + 2]];
          const e = [snap[p3] - sp[p3], snap[p3 + 1] - sp[p3 + 1], snap[p3 + 2] - sp[p3 + 2]], e0 = [sp[p3] - sp2[p3], sp[p3 + 1] - sp2[p3 + 1], sp[p3 + 2] - sp2[p3 + 2]];
          if (speed > 1.5 && !stopped) {
            const along = (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / speed;
            if (along < 0) { st.back++; st.backBy.push(-along); }
            if (e[0] * v[0] + e[1] * v[1] + e[2] * v[2] < 0) st.backSnap++;
            st.accDrawn.push(Math.hypot(d[0] - d0[0], d[1] - d0[1], d[2] - d0[2]) / dt / dt);
            st.accSnap.push(Math.hypot(e[0] - e0[0], e[1] - e0[1], e[2] - e0[2]) / dt / dt);
          }
          if (speed < 0.1) { const off = Math.hypot(pos[p3] - snap[p3], pos[p3 + 1] - snap[p3 + 1], pos[p3 + 2] - snap[p3 + 2]); if (off > 0.003) st.restOff++; st.restOffMax = Math.max(st.restOffMax, off); }
          if (stopped) { const mv = Math.hypot(d[0], d[1], d[2]); if (mv > 0.002) { st.stoppedMoves++; st.stoppedFrames.add(f); } st.stoppedMax = Math.max(st.stoppedMax, mv); }
          const sz = s.pieces[ids[k]].size, half = Math.min(sz[0], sz[1], sz[2]) / 2;
          const gd = L.ground(pos[p3], -pos[p3 + 1]), gs = L.ground(snap[p3], -snap[p3 + 1]);
          if (pos[p3 + 2] + half < gd - 0.05 && snap[p3 + 2] + half >= gs - 0.05) { st.under++; const deep = gd - 0.05 - pos[p3 + 2] - half; if (deep > st.underMax) { st.underMax = deep; st.worst = { f, k, what: s.pieces[ids[k]].role, at: [...pos.subarray(p3, p3 + 3)].map((a) => +a.toFixed(2)), snap: [...snap.subarray(p3, p3 + 3)].map((a) => +a.toFixed(2)), v: v.map((a) => +a.toFixed(2)), gd: +gd.toFixed(2), drawn: +L.world.drawnGround(pos[p3], -pos[p3 + 1]).toFixed(2), half, stopped }; } }
          if (snap[p3 + 2] + half < gs - 0.05) st.underSnap++;
        }
        prev2.set(prev.subarray(p3, p3 + 3), p3); prev.set(pos.subarray(p3, p3 + 3), p3);
        sp2.set(sp.subarray(p3, p3 + 3), p3); sp.set(snap.subarray(p3, p3 + 3), p3);
      }
      st.frames++;
    };
    // (time stood still as the spell of time holds it: the ruin is given no time, and draws)
    const update = R.update.bind(R);
    R.update = (t) => { update(stopped ? 0 : t); look(); };
    R.blast(new L.THREE.Vector3(x, L.ground(x, z) + 2, z), 8, 3);
    for (let i = 0; i < o.frames; i++) {
      if (i === o.stopAt) stopped = true;
      if (i === o.heave) R.heave(x + 3, z + 2, 4, { power: 1.2 });
      if (o.live) await frame();
      else { if (Math.random() >= o.late) await frame(); L.step(dt); }
    }
    R.update = update;
    const pct = (a, q) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(q * b.length))].toFixed(3); };
    return { ...st, accDrawn: [pct(st.accDrawn, 0.5), pct(st.accDrawn, 0.9), pct(st.accDrawn, 0.99)], accSnap: [pct(st.accSnap, 0.5), pct(st.accSnap, 0.9), pct(st.accSnap, 0.99)], samples: st.accDrawn.length, backBy: [pct(st.backBy, 0.5), pct(st.backBy, 0.9), pct(st.backBy, 1)], stoppedFrames: [...st.stoppedFrames], fallen: R.fallen, broken: R.broken };
  }, opts);
  console.log(JSON.stringify(out));
  if (errors.length) console.log('errors:', errors.slice(0, 5));
} finally {
  await close();
}

// The Ashen King against a player who plays by what can be seen, headless: they watch for his cues (the glint that tells
// when a blow will land; the red ring before one that must be got out of; the shards they can see coming) and answer
// each with a dash timed by a human's reaction and a human's misses; they keep their distance, strafe, cast at him, spend the counters they
// earn, pile everything on him when his balance breaks, and now and then try Unlimited Void and then Nova Within.
// Nothing is read from inside him that a player could not see. What came of it is counted, not assumed.
//   node tools/king-duel.mjs [--skill expert|good|novice] [--runs 3] [--secs 240] [--seed 1]
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const skill = flag('skill', 'good'), runs = Number(flag('runs', 3)), secs = Number(flag('secs', 240)), seed0 = Number(flag('seed', 1));
const SKILLS = {
  // reaction (s, mean and spread); how often a cue is answered at all (a glint, a red ring, a shard); how much they attack
  expert: { react: 0.22, spread: 0.03, parry: 0.92, peril: 0.9, shot: 0.6, aggro: 1, combo: true },
  good: { react: 0.26, spread: 0.045, parry: 0.72, peril: 0.75, shot: 0.35, aggro: 0.8, combo: true },
  novice: { react: 0.33, spread: 0.07, parry: 0.3, peril: 0.4, shot: 0.05, aggro: 0.6, combo: false },
};
const { page, errors, fresh, close } = await openLab();
const results = [];
try {
  for (let run = 0; run < runs; run++) {
    if (run) await fresh();
    await page.evaluate(({ S, seed }) => {
      const L = window.lab, K = L.kings.first, P = L.summoner;
      let s = seed * 7919 + 13; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
      const gauss = () => (R() + R() + R() - 1.5) / 1.5;
      const st = { clock: 0, seen: 0, plan: [], strafe: 1, strafeFor: 0, cast: null, castCool: 2, lastCue: -1, combo: 0, stats: { parryCues: 0, perilCues: 0, shotCues: 0, broken: 0, wasBroken: false, phases: 1, hitsOnMe: 0, life0: 100, downs: 0, wasDown: false, casts: {}, uvAt: -99, novaAt: -99, moves: {}, frames: 0, kingMs: 0 } };
      window.BOT = st;
      const s0 = L.world.start; L.teleport(s0.x, s0.z, s0.x + Math.sin(s0.yaw), s0.z + Math.cos(s0.yaw)); L.step(1 / 60, 5);
      K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.6 });
      const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
      L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; inp.jump = false; return o; });
      const ku = L.kings.update.bind(L.kings);
      L.kings.update = (a, b) => { const t0 = performance.now(); ku(a, b); st.stats.kingMs += performance.now() - t0; st.stats.frames++; };
      st.frame = () => {
        const dt = 1 / 60; st.clock += dt;
        const p = K.entity.pos, f = L.walker.feet, dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
        // (the eye on him: turned to him, and the look raised or lowered toward his chest, a little each frame)
        L.follow.yaw = Math.atan2(dx, dz);
        { const c = L.camera.position, dir = new L.THREE.Vector3(); L.camera.getWorldDirection(dir);
          if (st.cast && ['explosion', 'singularity', 'frost'].includes(st.cast.key)) {
            // (a spell laid on the ground: the look lowered until the ground it meets is where he stands)
            const h = L.world.aim(c, dir, 90), far = h.none ? 999 : Math.hypot(h.point.x - c.x, h.point.z - c.z), want = Math.hypot(p.x - c.x, p.z - c.z);
            L.follow.pitch += Math.max(-0.03, Math.min(0.03, (far - want) * 0.004));
          } else { const ty = p.y + 1.7, want = Math.atan2(c.y - ty, Math.hypot(p.x - c.x, p.z - c.z)), now = -Math.asin(Math.max(-1, Math.min(1, dir.y))); L.follow.pitch += (want - now) * 0.5; } }
        // what they see of him: his cues, as he shows them
        const cues = K.cues;
        for (const c of cues) {
          if (c.t <= st.lastCue) continue;
          st.lastCue = Math.max(st.lastCue, c.t);
          const react = Math.max(0.12, S.react + gauss() * S.spread);
          // (a glint: dash just before the blow lands, as near the end of its glint as a reaction allows)
          if (c.kind === 'parry') { st.stats.parryCues++; if (R() < S.parry) st.plan.push({ at: st.clock + Math.max(react, (c.eta ?? 0.34) - 0.1), do: 'dash' }); }
          else if (c.kind === 'shot') { st.stats.shotCues++; if (R() < S.shot) st.plan.push({ at: st.clock + Math.max(react, (c.eta ?? 0.3) - 0.1), do: 'dash' }); }
          else if (c.kind === 'peril') {
            st.stats.perilCues++;
            if (R() < S.peril) {
              // (the timing of each kind of peril learned: dash just before it lands; a wall of force, jumped)
              const eta = c.eta ?? 0.6;
              if (c.scale > 1.1 && eta < 0.5) st.plan.push({ at: st.clock + Math.max(react, 0.25), do: 'watchWave' });
              else st.plan.push({ at: st.clock + Math.max(react, eta - 0.16), do: 'dash' });
            }
          }
        }
        // what they meant to do, now that it is time
        for (let i = st.plan.length - 1; i >= 0; i--) {
          const q = st.plan[i]; if (q.at > st.clock) continue; st.plan.splice(i, 1);
          if (q.do === 'dash') { inp.dash = true; inp.move.x = R() < 0.5 ? -1 : 1; inp.move.y = d < 6 ? -0.6 : 0; }
          else if (q.do === 'watchWave') st.wave = { until: st.clock + 1.6 };
        }
        // a wall of force coming over the ground: jumped as it reaches them
        if (st.wave && st.clock < st.wave.until && !P.felled) { if (d < 26 && R() < 0.5 && st.clock - (st.jumpAt ?? -9) > 0.9 && st.clock > st.wave.until - 1.6 + Math.max(0.05, d / 18 * 1.15 - 0.12)) { inp.jump = true; st.jumpAt = st.clock; st.wave = null; } }
        // footwork: a distance kept, strafing, switching side now and then
        st.strafeFor -= dt; if (st.strafeFor <= 0) { st.strafe = R() < 0.5 ? -1 : 1; st.strafeFor = 1.2 + R() * 2; }
        if (!inp.dash) { inp.move.x = st.strafe * 0.8; inp.move.y = d > 13 ? 0.8 : d < 7 ? -0.7 : 0; }
        // casting: what is in hand, held and let go; a counter earned spent; everything on him when he breaks
        const G = L.guard;
        if (K.broken && !st.stats.wasBroken) { st.stats.broken++; }
        st.stats.wasBroken = K.broken;
        st.stats.phases = Math.max(st.stats.phases, K.phaseN);
        if (st.cast) {
          st.cast.t += dt;
          if (st.cast.t >= st.cast.hold) { L.spells.release(); st.cast = null; st.castCool = (0.6 + R() * 1.2) / S.aggro; }
        } else {
          st.castCool -= dt;
          const begin = (key, hold) => { L.spells.select(L.keyIndex(key)); L.spells.press(); st.cast = { key, hold, t: 0 }; st.stats.casts[key] = (st.stats.casts[key] ?? 0) + 1; };
          if (S.combo && K.broken && d < 40) begin('purple', 1.8);
          else if (S.combo && K.overrun && st.clock - st.novaAt > 30 && d < 40) { begin('atomic', 2.8); st.novaAt = st.clock; }
          else if (G.counter > 0 && d < 30) begin(d < 14 ? 'explosion' : 'fire', d < 14 ? 2.6 : 0.9);
          else if (st.castCool <= 0) {
            if (S.combo && st.clock - st.uvAt > 45 && d < 22 && R() < 0.3) { begin('domain', 1.7); st.uvAt = st.clock; }
            else if (d > 9 && R() < 0.25) begin('frost', 1.2);
            else if (R() < 0.15 && d < 20) begin('singularity', 1.5);
            else begin('fire', R() < 0.5 ? 0.05 : 0.8);
          }
        }
        if (P.felled && !st.stats.wasDown) st.stats.downs++;
        st.stats.wasDown = P.felled;
        L.step(dt);
      };
    }, { S: SKILLS[skill], seed: seed0 + run });
    let out = null;
    for (let t = 0; t < secs; t += 5) {
      out = await page.evaluate(() => {
        const L = window.lab, K = L.kings.first, st = window.BOT;
        for (let i = 0; i < 300; i++) { if (K.phase !== 'fight') break; st.frame(); }
        for (const m of K.log) st.stats.moves[m.move] = 1;
        return { t: st.clock, phase: K.phase, life: K.life, phaseN: K.phaseN, posture: K.posture, me: L.summoner.life, downs: st.stats.downs, tally: L.guard.tally, broken: st.stats.broken, strat: K.mind.strategy };
      });
      if (out.phase !== 'fight') break;
    }
    const sum = await page.evaluate(() => { const L = window.lab, K = L.kings.first, st = window.BOT, moves = {}; for (const m of K.log) moves[m.move] = (moves[m.move] ?? 0) + 1; return { ...st.stats, moves, kingMs: +(st.stats.kingMs / Math.max(1, st.stats.frames)).toFixed(3), wasBroken: undefined, wasDown: undefined, tally: L.guard.tally, end: K.phase, life: +K.life.toFixed(3), phaseN: K.phaseN, t: +st.clock.toFixed(1) }; });
    const won = sum.life <= 0.001 || (sum.end !== 'fight' && sum.life < 0.2);
    results.push({ run, won, ...sum });
    console.log(`run ${run}: ${won ? 'WON' : sum.end === 'fight' ? 'time' : 'he won (or left)'} in ${sum.t}s · his life ${(sum.life * 100).toFixed(0)}% · phase ${sum.phaseN} · broken ×${sum.broken} · downs ${sum.downs} · guard ${JSON.stringify(sum.tally)} · cues p${sum.parryCues}/x${sum.perilCues}/s${sum.shotCues} · king ${sum.kingMs} ms/frame`);
    console.log(`   his moves: ${Object.entries(sum.moves).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(' ')}`);
    console.log(`   their casts: ${JSON.stringify(sum.casts)}`);
  }
} finally { if (errors.length) console.log('errors:', errors.slice(0, 6)); await close(); }
const w = results.filter((r) => r.won).length;
console.log(`\n${skill}: ${w} of ${results.length} won; mean phase reached ${(results.reduce((s, r) => s + r.phaseN, 0) / results.length).toFixed(1)}; mean time ${(results.reduce((s, r) => s + r.t, 0) / results.length).toFixed(0)}s`);

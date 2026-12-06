// Orvane's authored body (king-model.js), checked without a browser: the file against the handoff contract (bones,
// weights, triangles, roles, the fissure channels), the body it makes against the procedural one's contract (every
// field and call createBody's api has, the bones, pose/at/on/cut/heal/sever/clothStep), and his secondary motion
// under the authored Verdict clip (king-clips.js) with a leap laid over it, stepped at 30, 60 and 144 Hz: the same
// motion at every rate, and no tail through his legs, nor before (or behind) him.
//   node tools/model-check.mjs [--model public/king/orvane_model.glb]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
// (three's loaders fetch; Node's fetch has no file:, so files are read here)
const realFetch = globalThis.fetch;
globalThis.fetch = async (req, o) => {
  const u = typeof req === 'string' ? req : req.url;
  if (u.startsWith('file:')) return new Response(readFileSync(fileURLToPath(u)), { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } });
  return realFetch(req, o);
};
globalThis.ProgressEvent ??= class ProgressEvent extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
const THREE = await import('three');
const { loadModel } = await import('../src/king-model.js');
const { createBody, buildGeometry, ORDER, REST, SCALE } = await import('../src/king-body.js');
const { loadClips } = await import('../src/king-clips.js');

let fails = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) fails++; };
const air = { share() {} };
const url = pathToFileURL(resolve(here, flag('model', 'public/king/orvane_model.glb'))).href;
const data = await loadModel(url);
const M = data.model, R = M.report, sk = data.skin;

// ---------------------------------------------------------------------------------------------- the file
const nv = sk.position.length / 3;
let badW = 0, badI = 0;
for (let i = 0; i < nv; i++) {
  let s = 0;
  for (let k = 0; k < 4; k++) { s += sk.skinWeight[i * 4 + k]; if (sk.skinWeight[i * 4 + k] > 0 && sk.skinIndex[i * 4 + k] >= ORDER.length + M.bones.length) badI++; }
  if (Math.abs(s - 1) > 1e-3) badW++;
}
ok(R.fit.missing.length === 0 && R.fit.worstUnits < 0.005, `skeleton: all ${ORDER.length} of his bones, at his rest (worst ${R.fit.worstUnits} units at ${R.fit.bone})`);
ok(badW === 0 && badI === 0, `weights: ${nv} vertices, each <= 4 bones summing to 1, every index a bone (${badW} bad sums, ${badI} bad indices)`);
ok(R.triangles <= 40000, `triangles ${R.triangles} <= 40000 (as designed ${R.exported?.triangles_designed ?? '?'})`);
ok(Object.keys(R.roles).length >= 6, `roles drawn: ${JSON.stringify(R.roles)}`);
const fis = { R: 0, G: 0, B: 0, Gright: 0, Bhead: 0 };
for (let i = 0; i < nv; i++) {
  const x = sk.position[i * 3], y = sk.position[i * 3 + 1];
  if (sk.aFis[i * 3] > 0.5) fis.R++;
  if (sk.aFis[i * 3 + 1] > 0.5) { fis.G++; if (x < -0.4 && y > 1.4) fis.Gright++; }
  if (sk.aFis[i * 3 + 2] > 0.5) { fis.B++; if (y > 1.7) fis.Bhead++; }
}
ok(fis.R > 0 && fis.G > 0 && fis.G === fis.Gright && fis.B > 0 && fis.B === fis.Bhead, `fissure: R ${fis.R} verts; G (the warning) ${fis.G}, all on his right arm; B (the eye) ${fis.B}, all on his head`);
ok(M.bones.some((b) => b.name === 'Halo') && M.bones.filter((b) => /^Mantle/.test(b.name)).length >= 6, `appended bones: ${M.bones.map((b) => `${b.name}<${b.parent}`).join(' ')}`);
ok(M.morphs.length > 0, `shape keys: ${M.morphs.join(', ')}`);

// ---------------------------------------------------------------------------------------------- the body's contract
const body = createBody({ air, data });
const proc = createBody({ air, data: buildGeometry({ fine: 0.03 }) });
const keys = (o) => Object.keys(Object.getOwnPropertyDescriptors(o));
const lack = keys(proc).filter((k) => !(k in body));
ok(lack.length === 0, `every field and call of the procedural body is on the authored one${lack.length ? ': lacks ' + lack.join(', ') : ''}`);
ok(ORDER.every((n) => body.bones[n]?.isBone) && body.mesh.skeleton.bones.length === ORDER.length + M.bones.length, `bones: his ${ORDER.length} by name and index, then ${M.bones.length} appended`);
ok(['uHit', 'uBurn', 'uWound', 'uHeal', 'uScar', 'uDA', 'uPress', 'uGone', 'uGlow', 'uEnter', 'uIgnite', 'uRim', 'uGashA', 'uSever', 'uMouth', 'uKindle', 'uEyeCue', 'uFlare'].every((u) => body.own[u]), 'uniforms: all the procedural body\'s, and uKindle, uEyeCue, uFlare');
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const stand = { at: V(), yaw: 0, armL: { at: [0.35, 1.0, 0.1] }, armR: { at: [-0.35, 1.0, 0.1] }, legL: { at: V(0.17, 0.12, 0) }, legR: { at: V(-0.17, 0.12, 0) } };
body.root.visible = true; body.pose(stand); body.clothStep(1 / 60);
const hp = body.at('RHand', V()), hp2 = proc.root.visible = true; proc.pose(stand); const hq = proc.at('RHand', V());
ok(hp.distanceTo(hq) < 1e-4, `pose: the same pose puts his hand in the same place on both (${hp.distanceTo(hq).toExponential(1)} m)`);
void hp2;
const k = body.cut(V(0.2, 1.9, 0.3), V(-0.2, 1.6, 0.3), 0.6);
ok(k && body.cuts.length === 1 && body.own.uGashA.value[0].w > 0.5, 'cut: recorded and drawn');
body.setCut(k, 0.25); ok(Math.abs(body.own.uGashA.value[0].w - 0.15) < 1e-6, 'setCut: condition.js owns its depth (0.6 x 0.25)');
body.clearCuts(); ok(body.cuts.length === 0 && body.own.uGashA.value[0].w === 0, 'clearCuts: whole');
body.sever.LFore = 0.3; body.pose(stand); ok(Math.abs(body.own.uSever.value.x - 0.3) < 1e-6 && Math.abs(body.bones.LFore.scale.x - 0.3) < 1e-6, 'sever: the forearm drawn in, and shown'); body.sever.LFore = 1;
// time stopped: clothStep(0) holds the tails where they are
body.pose(stand); for (let i = 0; i < 30; i++) { body.root.position.x += 0.05; body.pose({ ...stand, at: body.root.position.clone() }); body.clothStep(1 / 60); }
const tipBefore = body.secondary.chains[0].x.at(-1).clone();
for (let i = 0; i < 20; i++) { body.pose({ ...stand, at: body.root.position.clone().add(V(0, 0, 0.02 * i)) }); body.clothStep(0); }
ok(body.secondary.chains[0].x.at(-1).distanceTo(tipBefore) < 1e-9, 'time stopped (dt 0): the tails held where they were');
body.cue('kindle'); for (let i = 0; i < 60; i++) { body.pose(stand); body.clothStep(1 / 60); }
const kin = body.own.uKindle.value; body.cue('end'); for (let i = 0; i < 240; i++) { body.pose(stand); body.clothStep(1 / 60); }
ok(kin > 0.9 && body.own.uKindle.value < 0.05, `cue: the warning kindles (${kin.toFixed(2)}) and goes out (${body.own.uKindle.value.toFixed(3)})`);
if (body.mesh.morphTargetDictionary?.Fist !== undefined) {
  const mi = body.mesh.morphTargetInfluences, fi = body.mesh.morphTargetDictionary.Fist, bi = body.mesh.morphTargetDictionary.Blade;
  body.cue('line'); for (let i = 0; i < 30; i++) { body.pose(stand); body.clothStep(1 / 60); } const blade = mi[bi];
  body.cue('gather'); for (let i = 0; i < 30; i++) { body.pose(stand); body.clothStep(1 / 60); } const fist = mi[fi], bladeUnder = mi[bi];
  body.cue('end'); for (let i = 0; i < 90; i++) { body.pose(stand); body.clothStep(1 / 60); }
  ok(blade > 0.95 && fist > 0.95 && bladeUnder < 0.05 && mi[fi] < 0.02 && mi[bi] < 0.02, `hand: Blade for the crescent (${blade.toFixed(2)}), Fist for the dive (${fist.toFixed(2)}), the sign again after (${mi[fi].toFixed(3)}, ${mi[bi].toFixed(3)})`);
}
if (M.bones.some((b) => b.name === 'Halo')) ok(Number.isFinite(R.haloCant), `halo: its baked turn about the up found and undone (${R.haloCant} degrees); a third of the chest's turn, and toward the camera, take its place`);

// ---------------------------------------------------------------------------------------------- the Verdict
const clips = await loadClips(pathToFileURL(resolve(here, 'public/king/orvane_clips.glb')).href);
const NAME = 'Verdict', DUR = clips.duration(NAME);
// (and his leap, laid over the clip as the game lays it: from frame 66 to 94, 2.4 m up, the dive down fast)
const LIFT = process.env.MC_NOLIFT ? 0 : 1;
const lift = (t) => { if (!LIFT) return 0; const f = t * 30; if (f < 66 || f > 94) return 0; const u = (f - 66) / 28; return u < 0.7 ? 2.4 * Math.sin((u / 0.7) * Math.PI / 2) : 2.4 * (1 - ((u - 0.7) / 0.3) ** 2); };
const CAPS = [['LUpLeg', 'LLeg', 0.075], ['LLeg', 'LFoot', 0.06], ['RUpLeg', 'RLeg', 0.075], ['RLeg', 'RFoot', 0.06]];
function segSeg(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  let s = den > 1e-12 ? THREE.MathUtils.clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}
function run(hz) {
  const b = createBody({ air, data });
  b.root.visible = true;
  const fk = { q: {}, hips: [0, 0, 0], w: 1 };
  const samples = [];
  let worst = { margin: Infinity }, planeBad = 0, ms = 0, n = 0;
  const steps = Math.round(DUR * hz), dt = 1 / hz;
  for (let i = 0; i <= steps; i++) {
    const t = Math.min(DUR, i * dt);
    clips.sample(NAME, t, fk);
    const [x, z] = clips.root(NAME, t);
    const t0 = performance.now();
    b.pose({ at: V(x, lift(t), z), yaw: 0, fk });
    b.clothStep(i ? dt : 0);
    ms += performance.now() - t0; n++;
    // (on the 30 Hz grid: where every joint of every tail is)
    if (Math.abs(t * 30 - Math.round(t * 30)) < 1e-6) samples[Math.round(t * 30)] = b.secondary.chains.flatMap((c) => c.x.map((p) => p.clone()));
    for (const c of b.secondary.chains) {
      for (let j = 1; j < c.x.length; j++) for (const [a, e, r] of CAPS) {
        const m = segSeg(c.x[j - 1], c.x[j], b.at(a, V()), b.at(e, V())) - r * SCALE * 0.5;
        if (m < worst.margin) worst = { margin: m, chain: c.names[0], seg: j, cap: a, frame: Math.round(t * 30) };
      }
      // (a back tail never before the plane of his hips, nor a front one behind it, by more than its 12 cm of play)
      const fwd = V(); b.root.getWorldDirection(fwd); const hip = b.at('Hips', V());
      for (let j = 1; j < c.x.length; j++) {
        const z0 = c.t[j].clone().sub(hip).dot(fwd), z1 = c.x[j].clone().sub(hip).dot(fwd);
        if (c.front ? z1 < z0 - 0.121 : z1 > z0 + 0.121) planeBad++;
      }
    }
  }
  return { samples, worst, planeBad, msPerFrame: ms / n, sizes: b.secondary.chains.map((c) => c.x.length) };
}
const runs = Object.fromEntries([30, 60, 144].map((hz) => [hz, run(hz)]));
let drift = 0, driftAt = 0;
for (let f = 0; f < runs[30].samples.length; f++) {
  const a = runs[30].samples[f], c = runs[144].samples[f];
  if (!a || !c) continue;
  for (let j = 0; j < a.length; j++) { const d = a[j].distanceTo(c[j]); if (d > drift) { drift = d; driftAt = f; } }
}
if (process.env.MC_DRIFT) { const sizes = runs[30].sizes; for (let f = 0; f < runs[30].samples.length; f += 5) { const a = runs[30].samples[f], c = runs[144].samples[f]; if (!a || !c) continue; let o = 0; console.log('f' + f, sizes.map((z) => { const m = Math.max(...a.slice(o, o + z).map((p, j) => p.distanceTo(c[o + j]))); o += z; return m.toFixed(2); }).join(' ')); } }
let d60 = 0;
for (let f = 0; f < runs[60].samples.length; f++) { const a = runs[60].samples[f], c = runs[144].samples[f]; if (a && c) for (let j = 0; j < a.length; j++) d60 = Math.max(d60, a[j].distanceTo(c[j])); }
ok(drift < 0.06, `frame-rate independent: tails at 30 Hz vs 144 Hz within ${(drift * 100).toFixed(1)} cm through the Verdict (worst at frame ${driftAt}); 60 vs 144: ${(d60 * 100).toFixed(1)} cm`);
for (const hz of [30, 60, 144]) {
  const r = runs[hz];
  ok(r.worst.margin > 0 && r.planeBad === 0, `${hz} Hz: no tail through his legs (closest ${(r.worst.margin * 100).toFixed(1)} cm outside a leg's core: ${r.worst.chain}[${r.worst.seg}] by ${r.worst.cap} at frame ${r.worst.frame}); ${r.planeBad} joints past his plane`);
}
console.log(`pose + secondary: ${runs[60].msPerFrame.toFixed(3)} ms a frame (node, 60 Hz)`);
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);

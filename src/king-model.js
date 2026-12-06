// Orvane's AUTHORED body: a skinned glTF made in Blender on his exact skeleton (tools/blender/export_model.py), stood up
// by the same createBody (king-body.js) the procedural one is, so that everything that poses, hurts, heals, burns, stops
// and winds him back does so through one path. Behind a switch until the art is final: `?model=authored`.
//
//   loadModel(url) -> Promise<data>   createBody's `data` ({ skin: arrays, model, ms }): his skin from the glTF, in rig
//                                      units, weighted to the game's bone indices (the appended bones after them).
//   data.model: {
//     bones: [{ name, parent, rest: Vector3 (units), tail: Vector3 (units) }]   the appended bones (Halo, Mantle.., ..)
//     morphs: [name]                    shape keys (Billow, Fist, Blade): geometry morph targets, in rig units
//     report                            what the exporter said, what this found (bones' fit to REST, roles, counts)
//     secondary(body) -> { step(dt), cue(name), reset() }   (createBody calls it: the halo, the tails, the cues)
//   }
//
// How the design's material roles are painted (king-body.js `material(.., { authored: true })`, the same shader as
// the procedural body, so the meadow's light, its ink line and everything done to him by uniform are the same):
//   skin -> skin (fissures where `fissure`.R is painted on it); cloth, lining -> cloth; obsidian -> glassy horn;
//   metal -> dull metal; mask -> porcelain (a hard cel, the brightest value on him); ember -> burning strips;
//   halo -> the ember corona. `fissure`.G lights white-gold with uKindle (the forearm warning), .B with uEyeCue.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { REST, PARENT, ORDER, INDEX, SCALE } from './king-body.js';
import { createAura } from './king-aura.js';

// (kind codes the shader knows: skin 0, cloth 1, hair 2, bone 3, eye 4, band 5; and the authored body's own)
const KIND = { skin: 0, cloth: 1, lining: 1, obsidian: 3, metal: 3, mask: 6, ember: 7, halo: 8 };
const EXTRA = { skin: 1, cloth: 0, lining: 0, obsidian: 1, metal: 0, mask: 0, ember: 0, halo: 0 };
const ROLES = Object.keys(KIND);
// his colours (the design's lit values, v2: blue-black obsidian, ash skin two steps over the cloth, rust linings,
// burnt-gold metal, the mask the only white), by the slot's own name first, then by its role
const PALETTE = {
  skin: '#5e5652', mask: '#ddd6cc', obsidian: '#2a2a30', metal: '#8a6838', cloth: '#26252a', lining: '#5a1e0e', ember: '#3a1408', halo: '#0c0c0f',
  // (a variant of a role, by its slot's name: `metal_gold`, `obsidian_void`; and the Regent v1's own names)
  metal_gold: '#b88a46', obsidian_void: '#050304',
  M_SigilGold: '#b88a46', M_Void: '#050304', M_EyeGlow: '#3a1408',
};
const CHAR = new THREE.Color('#141012');
const clamp = THREE.MathUtils.clamp;

function roleOf(mat) {
  const r = mat?.userData?.role;
  if (ROLES.includes(r)) return r;
  const n = (mat?.name ?? '').toLowerCase().replace(/\.\d+$/, '');
  return ROLES.includes(n.split('_')[0]) ? n.split('_')[0] : ROLES.find((x) => n.includes(x)) ?? 'cloth';
}
const paletteOf = (name, role) => PALETTE[name] ?? PALETTE[(name ?? '').toLowerCase().replace(/\.\d+$/, '')] ?? PALETTE[role];

export async function loadModel(url) {
  const t0 = performance.now();
  const gltf = await new GLTFLoader().loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  let exported = {};
  try { exported = JSON.parse(scene.userData?.orvane_model ?? gltf.parser?.json?.scenes?.[0]?.extras?.orvane_model ?? '{}'); } catch { exported = {}; }
  const meshes = [];
  scene.traverse((o) => { if (o.isSkinnedMesh || o.isMesh) meshes.push(o); });
  if (!meshes.length) throw new Error('no meshes in ' + url);
  // ---- the skeleton: the game's bones by name; the rest appended after them, in the order the file has them
  const bonesByName = {};
  for (const m of meshes) for (const b of m.skeleton?.bones ?? []) bonesByName[b.name] = b;
  const fit = { worst: 0, bone: null, missing: [] };
  const wp = new THREE.Vector3();
  for (const n of ORDER) {
    const b = bonesByName[n];
    if (!b) { fit.missing.push(n); continue; }
    const d = b.getWorldPosition(wp).divideScalar(SCALE).distanceTo(REST[n]);
    if (d > fit.worst) { fit.worst = d; fit.bone = n; }
  }
  const extraNames = Object.keys(bonesByName).filter((n) => !(n in INDEX) && n !== 'Root');
  // (parents before children)
  const isExtra = new Set(extraNames), depth = (n) => { let k = 0, b = bonesByName[n]; while (b?.parent && isExtra.has(b.parent.name)) { k++; b = b.parent; } return k; };
  extraNames.sort((a, b) => depth(a) - depth(b));
  const bones = extraNames.map((name) => {
    const b = bonesByName[name];
    let parent = b.parent?.name;
    if (!(parent in INDEX) && !isExtra.has(parent)) parent = 'Hips';
    const rest = b.getWorldPosition(new THREE.Vector3()).divideScalar(SCALE);
    // (its tail: the exporter's, Blender's z-up turned to the game's y-up; else on past its parent's line)
    const t = exported.tails?.[name];
    let tail = t ? new THREE.Vector3(t[0], t[2], -t[1]).divideScalar(SCALE) : null;
    if (!tail) {
      const child = extraNames.find((c) => bonesByName[c].parent === b);
      if (child) tail = bonesByName[child].getWorldPosition(new THREE.Vector3()).divideScalar(SCALE);
      else {
        const pr = isExtra.has(parent) ? bonesByName[parent].getWorldPosition(new THREE.Vector3()).divideScalar(SCALE) : REST[parent];
        tail = rest.clone().add(rest.clone().sub(pr).normalize().multiplyScalar(0.2));
      }
    }
    return { name, parent, rest, tail };
  });
  const index = { ...INDEX };
  bones.forEach((b, i) => { index[b.name] = ORDER.length + i; });
  index.Root = INDEX.Hips;
  // ---- his skin: every primitive merged into one, in rig units as he stands
  let nv = 0, ni = 0;
  const morphNames = [];
  for (const m of meshes) {
    nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    for (const k of Object.keys(m.morphTargetDictionary ?? {})) if (!morphNames.includes(k)) morphNames.push(k);
  }
  const position = new Float32Array(nv * 3), normal = new Float32Array(nv * 3), aCol = new Float32Array(nv * 3), aInfo = new Float32Array(nv * 4), aFis = new Float32Array(nv * 3);
  const skinIndex = new Uint16Array(nv * 4), skinWeight = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  const morph = Object.fromEntries(morphNames.map((k) => [k, new Float32Array(nv * 3)]));
  const roleCount = {}, colour = new THREE.Color(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const m of meshes) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, J = g.attributes.skinIndex, W = g.attributes.skinWeight;
    const ch = g.attributes._char ?? g.attributes._CHAR ?? null;
    const mw = m.isSkinnedMesh ? m.bindMatrix : m.matrixWorld;
    nm.getNormalMatrix(mw);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : P.count, materialIndex: 0 }];
    const vRole = new Array(P.count).fill(null), vMat = new Array(P.count).fill(null);
    const gi = g.index ? g.index.array : null;
    for (const gr of groups) for (let k = gr.start; k < gr.start + gr.count; k++) { const i = gi ? gi[k] : k; const mt = mats[gr.materialIndex ?? 0]; vRole[i] = roleOf(mt); vMat[i] = mt?.name ?? null; }
    const bnames = m.skeleton?.bones.map((b) => b.name) ?? [];
    // (a mesh that is not skinned rides the bone it hangs from, else his hips)
    let hang = 'Hips';
    for (let p = m.parent; p; p = p.parent) if (p.isBone && p.name in index) { hang = p.name; break; }
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mw).divideScalar(SCALE);
      position.set([v.x, v.y, v.z], (vo + i) * 3);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); normal.set([v.x, v.y, v.z], (vo + i) * 3); }
      const role = vRole[i] ?? 'cloth';
      roleCount[role] = (roleCount[role] ?? 0) + 1;
      colour.set(paletteOf(vMat[i], role));
      if (ch) colour.lerp(CHAR, clamp(ch.getX(i), 0, 1) * 0.85);
      aCol.set([colour.r, colour.g, colour.b], (vo + i) * 3);
      aInfo.set([KIND[role], 1, position[(vo + i) * 3 + 1] / 2, EXTRA[role]], (vo + i) * 4);
      if (C) aFis.set([C.getX(i), C.getY(i), C.getZ(i)], (vo + i) * 3);
      if (J && W) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          const w = W.getComponent(i, k), b = bnames[J.getComponent(i, k)];
          const bi = w > 0 && b in index ? index[b] : 0;
          skinIndex[(vo + i) * 4 + k] = bi; skinWeight[(vo + i) * 4 + k] = w > 0 && b in index ? w : 0; sum += skinWeight[(vo + i) * 4 + k];
        }
        if (sum > 1e-6) for (let k = 0; k < 4; k++) skinWeight[(vo + i) * 4 + k] /= sum;
        else { skinIndex[(vo + i) * 4] = index.Hips; skinWeight[(vo + i) * 4] = 1; }
      } else { skinIndex[(vo + i) * 4] = index[hang]; skinWeight[(vo + i) * 4] = 1; }
    }
    const lin = new THREE.Matrix3().setFromMatrix4(mw), pv = new THREE.Vector3();
    for (const [k, t] of Object.entries(m.morphTargetDictionary ?? {})) {
      const A = g.morphAttributes.position?.[t]; if (!A) continue;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(A, i);
        if (!g.morphTargetsRelative) v.sub(pv.fromBufferAttribute(P, i));
        v.applyMatrix3(lin).divideScalar(SCALE);
        morph[k].set([v.x, v.y, v.z], (vo + i) * 3);
      }
    }
    if (gi) for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo; else for (let k = 0; k < P.count; k++) idx[io + k] = k + vo;
    io += gi ? gi.length : P.count; vo += P.count;
    g.dispose();
  }
  const report = {
    exported, file: url, meshes: meshes.length, vertices: nv, triangles: ni / 3, roles: roleCount, morphs: morphNames,
    appended: bones.map((b) => b.name), fit: { worstUnits: +fit.worst.toFixed(4), bone: fit.bone, missing: fit.missing },
  };
  if (fit.missing.length) console.warn('[model] bones the game has and the file does not:', fit.missing);
  if (fit.worst > 0.01) console.warn(`[model] the file's skeleton is off the game's by ${fit.worst.toFixed(3)} units at ${fit.bone}`);
  const model = { bones, morphs: morphNames, report, index };
  model.secondary = (body) => createSecondary(body, model);
  return { skin: { position, normal, aCol, aInfo, aFis, skinIndex, skinWeight, index: idx, morph }, model, ms: performance.now() - t0 };
}

// ======================================================================================================================
// What moves on him of itself: the halo behind his chest, slow to follow it, turning and flaring as he means it; the
// tails of his mantle and tabard, damped spring chains carried by what they hang from, pushed off his legs and hips and
// never through them (and kept behind, or before, him); the mantle's billow; the warning in his forearm and his eye.
// Stepped after each pose (createBody's clothStep): dt 0 holds it as it is (time stopped); fixed steps of at most
// 1/120 s, so it moves the same at any frame rate; put back where it hangs when he is moved far at once (a reset, a
// wind-back of time, a blink) or shown again.

const H = 1 / 120;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

export function createSecondary(body, model) {
  const B = body.bones, own = body.own;
  const extra = Object.fromEntries(model.bones.map((b) => [b.name, b]));
  const S = SCALE;
  // ---- the chains: from each appended bone whose parent is one of the game's, down through its children
  const chains = [];
  for (const b of model.bones) {
    if (b.name === 'Halo' || extra[b.parent]) continue;
    const list = [b];
    for (let cur = b; ;) { const nx = model.bones.find((c) => c.parent === cur.name && c.name !== 'Halo'); if (!nx) break; list.push(nx); cur = nx; }
    // (joints as he stands, units: each bone's head, and the last one's tail)
    const rest = [...list.map((x) => x.rest.clone()), list[list.length - 1].tail.clone()];
    // (which side of him it hangs on, by where it hangs: before him (a tabard: heavier and stiffer than a mantle, and
    // kept before his legs), behind him (kept behind them), or at his side (only his legs keep it off))
    const mz = rest.reduce((a, p) => a + p.z, 0) / rest.length - REST.Hips.z, mx = rest.reduce((a, p) => a + Math.abs(p.x), 0) / rest.length;
    const front = /^tabard/i.test(b.name) || (mz > 0.04 && mz > mx * 0.5), side = !front && !/^mantle/i.test(b.name) && mz > -0.04;
    const len = rest.slice(1).map((p, i) => p.distanceTo(rest[i]) * S);
    const V3 = () => rest.map(() => new THREE.Vector3());
    chains.push({ bones: list.map((x) => B[x.name]), names: list.map((x) => x.name), parent: b.parent, rest, len, front, side, x: V3(), px: V3(), v: V3(), t: V3(), tSub: V3(), tWas: V3(), tNow: V3(), clear: [] });
  }
  // the capsules he has (units, as he stands): legs, hips, feet
  const CAPS = [['LUpLeg', 'LLeg', 0.075], ['LLeg', 'LFoot', 0.06], ['RUpLeg', 'RLeg', 0.075], ['RLeg', 'RFoot', 0.06], ['Hips', 'Spine', 0.12], ['LFoot', 'LToe', 0.05], ['RFoot', 'RToe', 0.05]];
  const cap = CAPS.map(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), aWas: new THREE.Vector3(), bWas: new THREE.Vector3(), aNow: new THREE.Vector3(), bNow: new THREE.Vector3() }));
  // (the closest points of two segments: on p1-q1 at s, on p2-q2 at t)
  const cl = { s: 0, t: 0 }, d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), r0 = new THREE.Vector3();
  function closest(p1, q1, p2, q2) {
    d1.subVectors(q1, p1); d2.subVectors(q2, p2); r0.subVectors(p1, p2);
    const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r0), c = d1.dot(r0), b = d1.dot(d2), den = a * e - b * b;
    let s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = e > 1e-12 ? (b * s + f) / e : 0;
    if (t < 0) { t = 0; s = a > 1e-12 ? clamp(-c / a, 0, 1) : 0; } else if (t > 1) { t = 1; s = a > 1e-12 ? clamp((b - c) / a, 0, 1) : 0; }
    cl.s = s; cl.t = t; return cl;
  }
  // (how far each segment of a tail was from each capsule's line as he stood: no capsule pushes it further out than
  // that, so that what drapes over his hips at rest is not thrown off them)
  const pA = new THREE.Vector3(), pB = new THREE.Vector3();
  for (const ch of chains) ch.clear = ch.rest.slice(1).map((q, k) => CAPS.map(([a, b2]) => { const c = closest(ch.rest[k], q, REST[a], REST[b2]); return pA.copy(ch.rest[k]).lerp(q, c.s).distanceTo(pB.copy(REST[a]).lerp(REST[b2], c.t)); }));
  const halo = B.Halo ? { bone: B.Halo, q: new THREE.Quaternion(), w: new THREE.Vector3(), off: new THREE.Vector3(), vOff: new THREE.Vector3(), init: false } : null;
  const billowI = body.mesh.morphTargetDictionary?.Billow;
  const st = { fresh: true, rootWas: new THREE.Vector3(), rootV: new THREE.Vector3(), billow: 0, fist: 0, fistTo: 0, blade: 0, bladeTo: 0, kindle: 0, kindleTo: 0, eye: 0, eyeTo: 0, eyeKick: 0, flare: 0, flareTo: 0, flareKick: 0, upperRelV: new THREE.Vector3(), upperRelWas: null };
  const rootW = new THREE.Vector3();
  const invRoot = new THREE.Matrix4();
  const fwd = new THREE.Vector3(), hipW = new THREE.Vector3(), hipWas = new THREE.Vector3(), hipNow = new THREE.Vector3(), fwdWas = new THREE.Vector3(), fwdNow = new THREE.Vector3();

  /** Where each tail would hang now, carried rigidly by what it hangs from; and his capsules, his hips, his facing. */
  function frameNow() {
    for (const ch of chains) { for (let k = 0; k < ch.rest.length; k++) { ch.tWas[k].copy(ch.tNow[k]); body.on(ch.parent, ch.rest[k], ch.tNow[k]); } }
    CAPS.forEach(([a, b2], i) => { cap[i].aWas.copy(cap[i].aNow); cap[i].bWas.copy(cap[i].bNow); B[a].getWorldPosition(cap[i].aNow); B[b2].getWorldPosition(cap[i].bNow); });
    hipWas.copy(hipNow); B.Hips.getWorldPosition(hipNow); fwdWas.copy(fwdNow); body.root.getWorldDirection(fwdNow);
  }
  function snap() {
    frameNow();
    for (const ch of chains) { for (let k = 0; k < ch.x.length; k++) { ch.tWas[k].copy(ch.tNow[k]); ch.x[k].copy(ch.tNow[k]); ch.tSub[k].copy(ch.tNow[k]); ch.v[k].set(0, 0, 0); } }
    for (const c of cap) { c.aWas.copy(c.aNow); c.bWas.copy(c.bNow); }
    hipWas.copy(hipNow); fwdWas.copy(fwdNow);
    if (halo) { halo.init = false; halo.w.set(0, 0, 0); halo.off.set(0, 0, 0); halo.vOff.set(0, 0, 0); }
    st.upperRelWas = null; st.billow = 0;
    body.root.getWorldPosition(st.rootWas); st.rootV.set(0, 0, 0);
    st.fresh = false;
  }

  /** One step of h seconds, at u (0..1) of the way from the last frame's pose to this one's. */
  function sim(h, u) {
    for (const c of cap) { c.a.lerpVectors(c.aWas, c.aNow, u); c.b.lerpVectors(c.bWas, c.bNow, u); }
    hipW.lerpVectors(hipWas, hipNow, u); fwd.lerpVectors(fwdWas, fwdNow, u).normalize();
    for (const ch of chains) {
      const n = ch.x.length;
      for (let k = 0; k < n; k++) ch.t[k].lerpVectors(ch.tWas[k], ch.tNow[k], u);
      ch.x[0].copy(ch.t[0]);
      // (each joint a damped spring toward where it would hang, stiffer near the root, the tip freest; damped against
      // how fast where it would hang is moving, so that it lags and settles and never swings itself into a tangle; a
      // little weight. Then held to its lengths, his plane and his legs, and its speed taken from where that left it)
      for (let k = 1; k < n; k++) {
        const x = ch.x[k], v = ch.v[k], kk = (ch.front ? 160 - 60 * (k / (n - 1)) : 70 - 40 * (k / (n - 1))), cc = 2 * Math.sqrt(kk) * (ch.front ? 0.9 : 0.75);
        _c.subVectors(ch.t[k], ch.tSub[k]).divideScalar(h);   // (how fast where it would hang moves)
        _a.subVectors(ch.t[k], x).multiplyScalar(kk);
        _b.subVectors(v, _c).multiplyScalar(-cc);
        v.add(_a.add(_b).multiplyScalar(h)); v.y -= 1.2 * h;
        ch.px[k].copy(x); x.addScaledVector(v, h);
      }
      for (let k = 0; k < n; k++) ch.tSub[k].copy(ch.t[k]);
      // (its speed is what it moved held to its lengths; what the legs, the plane and the ground then do to it moves it
      // without throwing it: contact that does not bounce, and the same at any rate)
      lengths(ch);
      for (let k = 1; k < n; k++) { ch.v[k].subVectors(ch.x[k], ch.px[k]).divideScalar(h); if (ch.v[k].length() > 14) ch.v[k].setLength(14); }
      for (let it = 0; it < 2; it++) { limits(ch, true); collide(ch); lengths(ch); }
      limits(ch, true); collide(ch); limits(ch, false);
    }
  }
  function lengths(ch) {
    for (let k = 1; k < ch.x.length; k++) {
      _a.subVectors(ch.x[k], ch.x[k - 1]); const L = _a.length() || 1e-6;
      ch.x[k].copy(ch.x[k - 1]).addScaledVector(_a, ch.len[k - 1] / L);
    }
  }
  function limits(ch, all) {
    for (let k = 1; k < ch.x.length; k++) {
      const x = ch.x[k];
      // (a back tail stays behind the plane of his hips, a front one before it, but for 12 cm of play; no joint more
      // than so far from where it would hang; and none under the ground)
      const restZ = _b.copy(ch.t[k]).sub(hipW).dot(fwd), z = _c.copy(x).sub(hipW).dot(fwd), lim = 0.12;
      if (!ch.front && !ch.side && z > restZ + lim) x.addScaledVector(fwd, restZ + lim - z);
      if (ch.front && z < restZ - lim) x.addScaledVector(fwd, restZ - lim - z);
      const dev = x.distanceTo(ch.t[k]), maxDev = 0.9 * k / (ch.x.length - 1) * S;
      if (all && dev > maxDev) x.sub(ch.t[k]).multiplyScalar(maxDev / dev).add(ch.t[k]);
      const gy = body.groundAt ? body.groundAt(x.x, x.z) + 0.02 : -Infinity;
      if (x.y < gy) x.y = gy;
    }
  }
  /** His legs, hips and feet: every segment of the tail pushed out of each capsule (its root end held where it hangs). */
  function collide(ch) {
    for (let k = 1; k < ch.x.length; k++) {
      const p = ch.x[k - 1], q = ch.x[k];
      for (let i = 0; i < CAPS.length; i++) {
        const c = cap[i], R = Math.min(CAPS[i][2] * S, ch.clear[k - 1][i] * S * 0.92);
        if (R <= 1e-4) continue;
        closest(p, q, c.a, c.b);
        pA.copy(p).lerp(q, cl.s); pB.copy(c.a).lerp(c.b, cl.t);
        _a.subVectors(pA, pB); const d = _a.length();
        if (d >= R) continue;
        if (d < 1e-6) _a.copy(ch.front ? fwd : _b.copy(fwd).negate()); else _a.divideScalar(d);
        // (a back tail is only ever pushed back off a leg, a front one forward: never round to the wrong side of it)
        const fd = _a.dot(fwd);
        if (!ch.side && (ch.front ? fd < 0 : fd > 0)) _a.addScaledVector(fwd, -2 * fd);
        const push = R - d, s = cl.s;
        if (k - 1 === 0) q.addScaledVector(_a, push / Math.max(s, 0.25));
        else { const w = s * s + (1 - s) * (1 - s); p.addScaledVector(_a, push * (1 - s) / w); q.addScaledVector(_a, push * s / w); }
      }
    }
  }
  /** The chain's bones turned to lie along its joints (each from where its parent left it). */
  function apply(ch) {
    for (let k = 0; k < ch.bones.length; k++) {
      const bone = ch.bones[k];
      bone.quaternion.identity(); bone.updateMatrixWorld(true);
      bone.getWorldPosition(_a);
      bone.parent.getWorldQuaternion(_q);
      // (its line as it rests, in the world under its parent; the line to the next joint now)
      _b.subVectors(ch.rest[k + 1], ch.rest[k]).applyQuaternion(_q).normalize();
      _c.subVectors(ch.x[k + 1], _a); if (_c.lengthSq() < 1e-10) continue; _c.normalize();
      _q2.setFromUnitVectors(_b, _c).multiply(_q);
      bone.quaternion.copy(_q.invert().multiply(_q2));
      bone.updateMatrixWorld(true);
    }
  }
  const qT = new THREE.Quaternion(), qE = new THREE.Quaternion(), qR = new THREE.Quaternion(), qP = new THREE.Quaternion();
  function stepHalo(h) {
    // (its lag is from the chest's turn in his own frame, never his root's travel or turn: he can leap, spin, blink,
    // and it goes with him)
    B.Upper.getWorldQuaternion(qT); body.root.getWorldQuaternion(qR);
    qT.premultiply(qR.invert());                      // the chest's turn, in his frame
    qT.slerp(qE.identity(), 1 - FOLLOW);              // (a third of it)
    // (turned toward whoever looks, about the up of his frame: by as much as 45 degrees, either face of the ring)
    if (eye.ok) {
      B.Halo.getWorldPosition(_b); _c.subVectors(eye.at, _b).applyQuaternion(qE.copy(qR).invert());
      let yaw = Math.atan2(_c.x, _c.z); if (Math.abs(yaw) > Math.PI / 2) yaw -= Math.sign(yaw) * Math.PI;
      qT.premultiply(qE.setFromAxisAngle(_a.set(0, 1, 0), clamp(yaw, -0.785, 0.785)));
    }
    // (the ring kept within 30 degrees of upright: bent double over his fists, he does not lay it flat over himself)
    _a.set(0, 0, 1).applyQuaternion(qT);
    const lim = Math.sin(0.52);
    if (Math.abs(_a.y) > lim) {
      _b.set(_a.x, 0, _a.z); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize().multiplyScalar(Math.cos(0.52)).setY(Math.sign(_a.y) * lim);
      qT.premultiply(qE.setFromUnitVectors(_a, _b.normalize()));
    }
    if (!halo.init) { halo.q.copy(qT); halo.w.set(0, 0, 0); halo.init = true; }
    // a damped spring on the turn between where it is and where the chest would have it
    qE.copy(halo.q).invert().premultiply(qT);         // qT * q^-1
    if (qE.w < 0) qE.set(-qE.x, -qE.y, -qE.z, -qE.w);
    const s = Math.sqrt(Math.max(0, 1 - qE.w * qE.w)), ang = 2 * Math.acos(clamp(qE.w, -1, 1));
    _a.set(0, 0, 0); if (s > 1e-6) _a.set(qE.x / s, qE.y / s, qE.z / s).multiplyScalar(ang);
    const k = 55, c = 2 * Math.sqrt(k) * 0.8;
    halo.w.addScaledVector(_a, k * h).multiplyScalar(Math.max(0, 1 - c * h));
    const wl = halo.w.length();
    if (wl > 1e-8) { qE.setFromAxisAngle(_b.copy(halo.w).divideScalar(wl), wl * h); halo.q.premultiply(qE).normalize(); }
    // (never more than 20 degrees behind)
    const off = halo.q.angleTo(qT);
    if (off > 0.35) halo.q.copy(qT).slerp(_q.copy(halo.q), 0.35 / off);
    // its sway: the chest's place about his root, as it accelerates, pushes it back a little (m, held to 6 cm)
    invRoot.copy(body.root.matrixWorld).invert();
    B.Upper.getWorldPosition(_b).applyMatrix4(invRoot);
    if (!st.upperRelWas) { st.upperRelWas = _b.clone(); st.upperRelV.set(0, 0, 0); }
    _c.subVectors(_b, st.upperRelWas).divideScalar(h); st.upperRelWas.copy(_b);
    _d.subVectors(_c, st.upperRelV); st.upperRelV.copy(_c);
    halo.vOff.addScaledVector(_d, -0.35).addScaledVector(halo.off, -90 * h).multiplyScalar(Math.exp(-11 * h));
    halo.off.addScaledVector(halo.vOff, h);
    if (halo.off.length() > 0.06) halo.off.setLength(0.06);
  }
  const haloRest = new THREE.Vector3();
  function applyHalo() {
    const bone = halo.bone, f = st.flare;
    bone.position.copy(haloRest);
    body.root.getWorldQuaternion(qR); bone.parent.getWorldQuaternion(qP);
    // (in its parent's frame: the parent's turn undone, his frame's done, the lagging turn, then the flare: -38 degrees
    // about its own axis, before him, and 12 % larger)
    bone.quaternion.copy(qP).invert().multiply(qR).multiply(halo.q).multiply(unCant).multiply(qE.setFromAxisAngle(_a.set(0, 0, 1), -0.66 * f));
    bone.scale.setScalar(1 + 0.12 * f);
    _b.copy(halo.off).applyQuaternion(qR).applyQuaternion(qP.invert()).divideScalar(S);
    bone.position.add(_b);
    bone.updateMatrixWorld(true);
  }

  if (halo) haloRest.copy(halo.bone.position);
  // the ring's own lean as it was made: its face found from its vertices (the axis it is thinnest along); any turn of
  // it about the up is undone (the camera's turn takes its place), its tilt back is kept
  const FOLLOW = 1 / 3, unCant = new THREE.Quaternion();
  if (halo) {
    const g = body.mesh.geometry, P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight, hi = model.index.Halo;
    const pts = [];
    for (let i = 0; i < P.count; i++) if (J.getX(i) === hi && Wt.getX(i) > 0.9) pts.push(new THREE.Vector3().fromBufferAttribute(P, i));
    if (pts.length > 12) {
      const m = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
      // (the smallest axis of its spread, by a few rounds of the power method on what is left of the largest two)
      const C = [0, 0, 0, 0, 0, 0];
      for (const p of pts) { const x = p.x - m.x, y = p.y - m.y, z = p.z - m.z; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
      const mul = (v) => new THREE.Vector3(C[0] * v.x + C[1] * v.y + C[2] * v.z, C[1] * v.x + C[3] * v.y + C[4] * v.z, C[2] * v.x + C[4] * v.y + C[5] * v.z);
      let a1 = new THREE.Vector3(1, 0.3, 0.2); for (let i = 0; i < 40; i++) a1 = mul(a1).normalize();
      let a2 = new THREE.Vector3(0.2, 1, 0.3); for (let i = 0; i < 40; i++) { a2 = mul(a2); a2.addScaledVector(a1, -a2.dot(a1)).normalize(); }
      const n = a1.clone().cross(a2).normalize();
      let yaw = Math.atan2(n.x, n.z); if (Math.abs(yaw) > Math.PI / 2) yaw -= Math.sign(yaw) * Math.PI;
      unCant.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
      model.report.haloCant = +(yaw * 180 / Math.PI).toFixed(1);
    }
  }
  // (where the eye is that looks at him: the camera his mesh was last drawn for, not a light's)
  const eye = { at: new THREE.Vector3(), ok: false };
  const drawn = body.mesh.onBeforeRender;
  body.mesh.onBeforeRender = function (r, sc, cam, ...rest) { if (cam?.isPerspectiveCamera) { eye.at.setFromMatrixPosition(cam.matrixWorld); eye.ok = true; } return drawn?.call(this, r, sc, cam, ...rest); };
  // his right hand's shapes (shape keys `Fist`, `Blade`; its rest is the two-finger sign)
  const fistI = body.mesh.morphTargetDictionary?.Fist, bladeI = body.mesh.morphTargetDictionary?.Blade;
  // his aura (king-aura.js): the burning of his hems, fissures, horn and corona, and what he lets go of as he burns
  let aura = null;
  try { aura = createAura(body, model); } catch (e) { console.warn('[aura] not made:', e?.message ?? e); }

  const api = {
    /** After pose(): dt (0 holds it). */
    step(dt, wind) {
      aura?.step(dt, wind);
      if (!body.root.visible) { st.fresh = true; return; }
      body.root.getWorldPosition(rootW);
      if (st.fresh || rootW.distanceTo(st.rootWas) > 2.5) snap();
      else if (dt <= 0) st.rootWas.copy(rootW);
      if (dt > 0) {
        frameNow();
        const v = _d.subVectors(rootW, st.rootWas).divideScalar(dt);
        st.rootV.lerp(v, 1 - Math.exp(-dt * 12));
        st.rootWas.copy(rootW);
        // (a long frame is cut into steps of at most 1/120 s, what he is carried by eased across them)
        const n = Math.min(24, Math.ceil(dt / H - 1e-6)), h = dt / n;
        for (let i = 1; i <= n; i++) { sim(h, i / n); if (halo) stepHalo(h); }
        // the cues, eased (up quick, down slow), and the billow, by how fast he goes (up most of all)
        const ease = (x, to, up, down) => x + (to - x) * (1 - Math.exp(-dt * (to > x ? up : down)));
        st.eyeKick = Math.max(0, st.eyeKick - dt); st.flareKick = Math.max(0, st.flareKick - dt);
        st.kindle = ease(st.kindle, st.kindleTo, 6, 1.6);
        st.eye = ease(st.eye, Math.max(st.eyeTo, st.eyeKick > 0 ? 1 : 0), 14, 2.5);
        st.flare = ease(st.flare, Math.max(st.flareTo, st.flareKick > 0 ? 1 : 0, clamp((own.uGlow.value - 0.55) * 1.2, 0, 0.6)), 5, 1.2);
        st.fist = ease(st.fist, st.fistTo, 14, 8); st.blade = ease(st.blade, st.bladeTo, 14, 8);
        const sp = Math.hypot(st.rootV.x, st.rootV.z), vy = Math.abs(st.rootV.y);
        st.billow = ease(st.billow, clamp(vy / 7 + sp / 14 + 0.6 * st.flare, 0, 1), 5, 1.5);
      }
      for (const ch of chains) apply(ch);
      if (halo) applyHalo();
      if (billowI !== undefined) body.mesh.morphTargetInfluences[billowI] = st.billow;
      if (fistI !== undefined) body.mesh.morphTargetInfluences[fistI] = st.fist;
      if (bladeI !== undefined) body.mesh.morphTargetInfluences[bladeI] = st.blade * (1 - st.fist);
      own.uKindle.value = st.kindle; own.uEyeCue.value = st.eye; own.uFlare.value = st.flare;
    },
    /** What he is doing that his body shows of itself (the Verdict's events, king-verdict.js; others may send their own). */
    cue(name) {
      aura?.cue(name);
      if (name === 'kindle') st.kindleTo = 1;
      else if (name === 'burst') st.kindleTo = 0.45;
      else if (name === 'line' || name === 'leap') st.kindleTo = 0.3;
      else if (name.startsWith('warn:')) { st.eyeKick = 0.45; st.kindleTo = Math.max(st.kindleTo, 0.7); }
      else if (name === 'regard') st.eyeKick = 0.6;
      if (name === 'leap' || name === 'gather' || name === 'dive') st.flareKick = 0.9;
      if (name === 'hit:verdict' || name === 'impact') st.flareKick = 0.5;
      // (the hand: the blade for the crescent he draws, the fist for the blow from the sky; the sign otherwise)
      if (name === 'line' || name === 'warn:crescent') st.bladeTo = 1;
      if (name === 'leap') st.bladeTo = 0;
      if (name === 'gather') st.fistTo = 1;
      // (aloft and coming down he is at his height: the second eye lit, as the phase cue is)
      if (name === 'leap' || name === 'gather' || name === 'dive') st.eyeTo = 1;
      if (name === 'end' || name === 'cancel' || name === 'rise') { st.kindleTo = 0; st.eyeTo = 0; st.fistTo = 0; st.bladeTo = 0; }
    },
    /** Put back as he stands, the cues out. */
    reset() { aura?.reset(); st.fresh = true; st.kindle = st.kindleTo = 0; st.eye = st.eyeTo = st.eyeKick = 0; st.flare = st.flareTo = st.flareKick = 0; st.billow = 0; st.fist = st.fistTo = st.blade = st.bladeTo = 0; },
    get state() { return { kindle: st.kindle, eye: st.eye, flare: st.flare, billow: st.billow, fist: st.fist, blade: st.blade, chains: chains.map((c) => c.names[0]), tips: chains.map((c) => c.x[c.x.length - 1].toArray().map((x) => +x.toFixed(3))) }; },
    chains, halo, aura,
  };
  void PARENT; void _m; void _q2;
  return api;
}

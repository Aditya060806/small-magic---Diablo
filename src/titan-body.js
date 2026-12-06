// The Titan's body, for what is aimed at him: where a line from the eye meets him, a mark written on him there, and
// a place on him that goes as he goes.
//
// He is not asked skin by skin (eighty thousand points of it, moved by his joints every frame). He is a few rounded
// lengths, one to each part of him, each carried by the joint that carries that part's skin: so they bend as he bends.
// How thick each is, is measured once from his own skin as he was made, a little inside it: so that what lands on one
// has landed on him, and a thing planted there has its point in him.
import * as THREE from 'three';

const V = () => new THREE.Vector3();
const fingers = (s) => ['pinky', 'thumb', 'ring', 'middle'].flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}_${s}`));
/** His parts: its name, the joint that carries it, the two joints it lies between, the joints whose skin it is; and how it
 *  is fitted, where not as most are (`within`: see WITHIN; `trim`: how much of its length is taken off each end; `thin`: so
 *  much of that thickness). Set by trying them against his real skin, line by line: shots/work/spear-body/fit.mjs. */
const PARTS = [
  ['hips', 'pelvis', 'thigh_l', 'thigh_r', ['pelvis'], { within: 0.25, trim: 0.1, thin: 0.74 }],
  ['belly', 'spine_01', 'spine_01', 'spine_02', ['spine_01']],
  ['waist', 'spine_02', 'spine_02', 'spine_03', ['spine_02']],
  ['chest', 'spine_03', 'upperarm_l', 'upperarm_r', ['spine_03', 'clavicle_l', 'clavicle_r'], { within: 0.45, trim: 0.25 }],
  ['neck', 'neck_01', 'spine_03', 'head', ['neck_01', 'head', 'headfront'], { within: 0.25, thin: 0.82 }],
  ...['l', 'r'].flatMap((s) => [
    [`upper arm ${s}`, `upperarm_${s}`, `upperarm_${s}`, `lowerarm_${s}`, [`upperarm_${s}`]],
    [`forearm ${s}`, `lowerarm_${s}`, `lowerarm_${s}`, `hand_${s}`, [`lowerarm_${s}`]],
    [`hand ${s}`, `hand_${s}`, `hand_${s}`, `middle_02_${s}`, [`hand_${s}`, ...fingers(s)], { within: 0.3, trim: 0.1, thin: 0.85 }],
    [`thigh ${s}`, `thigh_${s}`, `thigh_${s}`, `calf_${s}`, [`thigh_${s}`], { within: 0.55 }],
    [`shin ${s}`, `calf_${s}`, `calf_${s}`, `foot_${s}`, [`calf_${s}`]],
    [`foot ${s}`, `foot_${s}`, `foot_${s}`, `ball_${s}_end`, [`foot_${s}`, `ball_${s}`], { within: 0.35, trim: 0.1 }],
  ]),
];
/** How much of a part's skin lies nearer its middle line than it is thick: it is a little inside him. */
const WITHIN = 0.65;

export function createTitanBody(titan) {
  let mesh = null; titan.figure.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  const parts = [], sun = { name: 'sun', sun: true };
  if (mesh) {
    const bones = mesh.skeleton.bones, inverses = mesh.skeleton.boneInverses, index = (n) => bones.findIndex((b) => b.name === n);
    // (each joint, where it was as he was made)
    const made = (i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(inverses[i]).invert());
    const owner = new Int16Array(bones.length).fill(-1);
    for (const [name, by, from, to, skins, tune = {}] of PARTS) {
      const bi = index(by), ai = index(from), zi = index(to);
      if (bi < 0 || ai < 0 || zi < 0) continue;
      for (const s of skins) { const k = index(s); if (k >= 0) owner[k] = parts.length; }
      parts.push({ name, bone: bones[bi], inv: inverses[bi], a00: made(ai), b00: made(zi), a0: V(), b0: V(), r0: 0, a: V(), b: V(), r: 0, pts: [], within: tune.within ?? WITHIN, trim: tune.trim ?? 0, thin: tune.thin ?? 1 });
    }
    // (how thick: by the skin that goes most with each part's joints, as far from its middle line as most of it is)
    const P = mesh.geometry.attributes.position, J = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight, p = V(), ab = V(), ap = V();
    for (let i = 0; i < P.count; i++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; best = J.getComponent(i, k); } }
      const part = parts[owner[best]]; if (!part) continue;
      p.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); part.pts.push(p.x, p.y, p.z);
    }
    for (const part of parts) { part.pts = Float32Array.from(part.pts); part.skin = part.pts.length / 3; }
  }
  /** A part is fitted to its skin: its ends taken in by `trim` of its length each, and as thick as `within` of its skin is near. */
  const fit = (part) => {
    const p = V(), ab = V(), ap = V(), n = part.skin, f = new Float32Array(n);
    part.a0.copy(part.a00).lerp(part.b00, part.trim); part.b0.copy(part.b00).lerp(part.a00, part.trim); ab.copy(part.b0).sub(part.a0);
    for (let i = 0; i < n; i++) { ap.set(part.pts[i * 3], part.pts[i * 3 + 1], part.pts[i * 3 + 2]).sub(part.a0); const h = Math.min(1, Math.max(0, ap.dot(ab) / Math.max(1e-9, ab.lengthSq()))); f[i] = ap.addScaledVector(ab, -h).length(); }
    f.sort(); part.r0 = (n > 20 ? f[Math.floor((n - 1) * part.within)] : 0.25 * ab.length()) * part.thin;
  };
  for (const part of parts) fit(part);
  const m = new THREE.Matrix4(), mi = new THREE.Matrix4();
  /** A part, where it is now. */
  const place = (p) => { m.multiplyMatrices(p.bone.matrixWorld, p.inv); p.a.copy(p.a0).applyMatrix4(m); p.b.copy(p.b0).applyMatrix4(m); p.r = p.r0 * m.getMaxScaleOnAxis(); };
  const ba = V(), oa = V(), oc = V(), c1 = V(), c2 = V(), w0 = V();
  /** How far along a line (from `ro`, the way `rd`) a rounded length is met from outside, or less than nothing. */
  function meets(ro, rd, pa, pb, ra) {
    ba.copy(pb).sub(pa); oa.copy(ro).sub(pa);
    const baba = ba.dot(ba), bard = ba.dot(rd), baoa = ba.dot(oa), rdoa = rd.dot(oa), oaoa = oa.dot(oa);
    const a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - ra * ra * baba;
    let h = b * b - a * c;
    if (a > 1e-9 && h >= 0) { const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard; if (y > 0 && y < baba) return t; }
    // (its two round ends)
    let least = -1;
    for (const end of [pa, pb]) { oc.copy(ro).sub(end); const eb = rd.dot(oc), ec = oc.dot(oc) - ra * ra; h = eb * eb - ec; if (h > 0) { const t = -eb - Math.sqrt(h); if (t > 0 && (least < 0 || t < least)) least = t; } }
    return least;
  }
  /** The nearest a line (so long) comes to a part's middle line: how far along the line (returned), and the two places (c1 on the line, c2 on the part). */
  function nearest(ro, rd, far, pa, pb) {
    ba.copy(pb).sub(pa); w0.copy(ro).sub(pa);
    const e = ba.dot(ba), b = rd.dot(ba), c = rd.dot(w0), f = ba.dot(w0), den = e - b * b;
    let s = den > 1e-9 ? Math.min(far, Math.max(0, (b * f - c * e) / den)) : 0;
    const t = Math.min(1, Math.max(0, (b * s + f) / Math.max(1e-9, e)));
    s = Math.min(far, Math.max(0, t * b - c));
    c1.copy(ro).addScaledVector(rd, s); c2.copy(pa).addScaledVector(ba, t);
    return s;
  }
  const hit = { dist: 0, point: V(), normal: V(), part: null, near: false };
  const shown = [];
  let marked = 0;

  const api = {
    parts, hit,
    get tall() { return titan.tall; },
    /**
     * Where a line from `ro`, the way `rd` (a unit), first meets him within `far`: `{ dist, point, normal, part }`, or
     * nothing. With `grow` (m), a line that passes him by less than that is given the nearest of him to it (`near`):
     * what is aimed at him by hand need not be exact at his edges.
     */
    ray(ro, rd, far = 160, grow = 0) {
      let best = -1, got = null;
      for (const p of parts) { place(p); const t = meets(ro, rd, p.a, p.b, p.r); if (t > 0 && t < far && (best < 0 || t < best)) { best = t; got = p; } }
      // (his sun, while it is his head or wherever it is)
      const sr = titan.sunRadius * titan.sunSize;
      if (titan.sunSize > 0.3) { oc.copy(ro).sub(titan.head); const eb = rd.dot(oc), h = eb * eb - (oc.dot(oc) - sr * sr); if (h > 0) { const t = -eb - Math.sqrt(h); if (t > 0 && t < far && (best < 0 || t < best)) { best = t; got = sun; } } }
      if (got) {
        hit.dist = best; hit.part = got; hit.near = false; hit.point.copy(ro).addScaledVector(rd, best);
        if (got.sun) hit.normal.copy(hit.point).sub(titan.head).normalize();
        else { ba.copy(got.b).sub(got.a); const h = Math.min(1, Math.max(0, oa.copy(hit.point).sub(got.a).dot(ba) / Math.max(1e-9, ba.lengthSq()))); hit.normal.copy(oa).addScaledVector(ba, -h).normalize(); }
        return hit;
      }
      if (grow <= 0) return null;
      let least = grow;
      for (const p of parts) {
        const s = nearest(ro, rd, far, p.a, p.b), miss = c1.distanceTo(c2) - p.r;
        if (s <= 0 || s >= far || miss >= least) continue;
        least = miss; hit.dist = s; hit.part = p; hit.near = true;
        hit.normal.copy(c1).sub(c2).normalize(); hit.point.copy(c2).addScaledVector(hit.normal, p.r);
        got = p;
      }
      return got ? hit : null;
    },
    /**
     * A place on him, kept: where `h` (what `ray` gave) is, in the part it is on. `at(out)` is where that is now;
     * `keep(way)` has it remember a way something lies in him, and `way(out)` is that way now, turned as he has turned.
     */
    pin(h) {
      const p = h.part, local = V(), lies = V(); let kept = false;
      if (p.sun) local.copy(h.point).sub(titan.head).multiplyScalar(1 / Math.max(1e-3, titan.sunRadius * titan.sunSize));
      else local.copy(h.point).applyMatrix4(mi.copy(p.bone.matrixWorld).invert());
      return {
        part: p.name,
        at: (out) => (p.sun ? out.copy(local).multiplyScalar(titan.sunRadius * Math.max(0.2, titan.sunSize)).add(titan.head) : out.copy(local).applyMatrix4(p.bone.matrixWorld)),
        keep(way) { kept = true; if (p.sun) lies.copy(way); else lies.copy(way).transformDirection(mi.copy(p.bone.matrixWorld).invert()); },
        way: (out) => (!kept ? out : p.sun ? out.copy(lies) : out.copy(lies).transformDirection(p.bone.matrixWorld)),
        /** (how far along a line he is met: for what runs over him from there) */
        ray: (ro, rd, far) => api.ray(ro, rd, far)?.dist ?? null,
      };
    },
    /**
     * A spell's circle is written on him at `h` this frame (told every frame it is wanted): laid on his skin as it is
     * seen from where it is aimed (`look`: the way the eye looks), so wide (m), so bright, in that colour.
     */
    mark(h, look, on = 1, colour = [0.5, 1.5, 3.4], wide = 0.13 * titan.tall, sides = 7) {
      if (!h || h.part.sun) { if (marked) { marked = 0; titan.markOff(); } return; }
      marked = 2; titan.markAt(h.point, look, wide, colour, on, sides);
    },
    /** A frame: a mark nobody asked for again is gone. */
    update() {
      if (marked > 0 && --marked === 0) titan.markOff();
      if (shown.length) for (const s of shown) {
        const p = s.part; place(p); ba.copy(p.b).sub(p.a); const long = ba.length();
        s.tube.position.copy(p.a).addScaledVector(ba, 0.5); s.tube.quaternion.setFromUnitVectors(c1.set(0, 1, 0), c2.copy(ba).multiplyScalar(1 / Math.max(1e-6, long))); s.tube.scale.set(p.r, long, p.r);
        s.ends[0].position.copy(p.a); s.ends[1].position.copy(p.b); s.ends[0].scale.setScalar(p.r); s.ends[1].scale.setScalar(p.r);
      }
    },
    /** For fitting him by hand: parts whose names begin so are fitted again, each as told (`{ within, trim }`). */
    refit(tunes) { for (const part of parts) { const t = Object.entries(tunes).find(([k]) => part.name.startsWith(k))?.[1]; if (t) { Object.assign(part, t); fit(part); } } },
    /** For looking at how he is fitted: his parts drawn in lines over him. */
    show(scene, on = true) {
      for (const s of shown) { scene.remove(s.tube, ...s.ends); } shown.length = 0;
      if (!on) return;
      const mat = new THREE.MeshBasicMaterial({ color: 0x66ffcc, wireframe: true, depthTest: false, transparent: true, opacity: 0.6 });
      const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), ball = new THREE.SphereGeometry(1, 12, 8);
      for (const part of parts) {
        const s = { part, tube: new THREE.Mesh(tube, mat), ends: [new THREE.Mesh(ball, mat), new THREE.Mesh(ball, mat)] };
        for (const o of [s.tube, ...s.ends]) { o.frustumCulled = false; o.renderOrder = 20; scene.add(o); }
        shown.push(s);
      }
      api.update();
    },
  };
  return api;
}

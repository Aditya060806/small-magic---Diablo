// The Ashen Court: Orvane's domain, as its stones are seen.
//
// What is left of the hall of a burnt kingdom, called up out of the ground: a ring of nine rough monoliths of black
// basalt, leaning, faceted, some of them broken off short, standing wide apart about the place; and behind the middle a
// throne-spire of the same stone, columns fused into one jagged mass as tall as a tower, a seat worn hollow in its foot.
// Fissures run through all of it and glow as his skin's do (the same shader: kind 3, extra 3). It has no wall about it:
// what it does is done over all the ground about it (king.js does that). It rises out of the earth behind him, and sinks
// back into it when it is done.
//
// Made in code, once, the first time it is wanted: faceted solids merged into one mesh, painted as his body is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material } from './king-body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** How tall it stands (m), to the point of the throne-spire. */
export const COURT_TALL = 17;
const BASALT = new THREE.Color('#1b191d'), BASALT_WARM = new THREE.Color('#2a2220'), ASH = new THREE.Color('#4a4542');

/** kind and extra as his body reads them: here 3 and 3, stone with fissures in it; flat-shaded, each face its own. */
function paint(g, colour, kind = 3, extra = 3, H = COURT_TALL) {
  const f = g.index ? g.toNonIndexed() : g;
  f.deleteAttribute('normal'); f.computeVertexNormals();
  const n = f.attributes.position.count, col = new Float32Array(n * 3), info = new Float32Array(n * 4), p = V();
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    // (each face one colour, a little its own, as split stone is)
    p.fromBufferAttribute(f.attributes.position, i);
    c.copy(typeof colour === 'function' ? colour(p, i) : colour);
    for (let k = 0; k < 3; k++) { p.fromBufferAttribute(f.attributes.position, i + k); col.set([c.r, c.g, c.b], (i + k) * 3); info.set([kind, 1, p.y / H, extra], (i + k) * 4); }
  }
  f.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); f.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'aCol', 'aInfo'].includes(k)) f.deleteAttribute(k);
  return f;
}
const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/**
 * A standing stone, its foot at the origin: so tall, so wide at the foot, so many faces round; leaning (`lean` [x, z] m
 * at its top); broken off (a jagged slant where it snapped) or drawn to a point. `carve(a, y)` may push its face in
 * (a factor on its radius, 1 none) where it faces `a` (radians, 0 toward +z) at height y. `flat`: a slab, so much wider
 * across (x) than it is deep (z).
 */
function monolith({ seed, tall, wide, sides = 9, rows = 10, lean = [0, 0], broken = false, taper = 0.5, carve = null, flat = 1 }) {
  const R = rng(seed), pos = [], idx = [];
  const base = Array.from({ length: sides }, (_, k) => ({ a: ((k + (R() - 0.5) * 0.5) / sides) * TAU, r: 0.72 + 0.45 * R() }));
  // (where it snapped: a plane aslant, cut jagged)
  const cutWay = R() * TAU, cutSlope = 0.35 + 0.4 * R();
  const rings = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = j === 0 ? -1.5 : tall * t, ring = [];
    const k = 1 - (1 - taper) * Math.pow(t, 1.3);
    for (let i = 0; i < sides; i++) {
      const { a, r } = base[i];
      let rr = wide * 0.5 * k * r * (1 + (R() - 0.5) * 0.16);
      if (carve) rr *= carve(a, y);
      const x = Math.sin(a) * rr * flat + lean[0] * Math.pow(t, 1.4), z = Math.cos(a) * rr / flat + lean[1] * Math.pow(t, 1.4);
      let yy = y;
      if (broken && j === rows) yy = tall - wide * 0.5 * cutSlope * (1 + Math.cos(a - cutWay)) - R() * wide * 0.25;
      ring.push(V(x, yy, z));
    }
    rings.push(ring);
  }
  for (const ring of rings) for (const p of ring) pos.push(p.x, p.y, p.z);
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const a = j * sides + i, b = j * sides + ((i + 1) % sides), c = (j + 1) * sides + i, d = (j + 1) * sides + ((i + 1) % sides);
    idx.push(a, b, c, b, d, c);
  }
  // the top: a point, or the break, its middle sunk a little and knocked off-centre
  const top = rings[rows], mid = top.reduce((m, p) => m.add(p), V()).multiplyScalar(1 / sides);
  if (broken) mid.y -= wide * 0.12 * R(); else { mid.y = tall * (1.06 + 0.12 * R()); mid.x += lean[0] * 0.15 + (R() - 0.5) * wide * 0.2; mid.z += lean[1] * 0.15; }
  const m = pos.length / 3; pos.push(mid.x, mid.y, mid.z);
  for (let i = 0; i < sides; i++) idx.push(rows * sides + i, rows * sides + ((i + 1) % sides), m);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
/** A fallen piece, a rough lump of the same stone. */
function rubble(seed, s) {
  const R = rng(seed), g = new THREE.IcosahedronGeometry(s, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + 0.6 * R()), p.getY(i) * (0.45 + 0.4 * R()), p.getZ(i) * (0.7 + 0.6 * R()));
  return g;
}
const stoneCol = (seed) => { const R = rng(seed); return (p) => BASALT.clone().lerp(BASALT_WARM, R() * 0.6).lerp(ASH, 0.25 * R() * (1 - Math.min(1, p.y / 3))); };

function build() {
  const parts = [], R = rng(41);
  const put = (g, x, z, yaw = 0, y = 0) => { g.rotateY(yaw); g.translate(x, y, z); return g; };
  // ---- the ring: nine stones, wide apart, each leaning its own way; three of them broken off ----
  const BROKEN = new Set([1, 4, 7]);
  for (let i = 0; i < 9; i++) {
    // (none of them straight before the throne: the way from it to him is open)
    const a = ((i + 0.5) / 9) * TAU + (R() - 0.5) * 0.28, r = 9 + 2 * R(), broken = BROKEN.has(i);
    const tall = broken ? 5 + 1.4 * R() : 6.6 + 2.4 * R(), wide = 2.1 + 0.9 * R();
    // (leaning mostly out from the middle, as if something had pushed out from it)
    const out = 0.25 + 0.6 * R(), sideways = (R() - 0.5) * 0.8;
    const g = monolith({ seed: 100 + i, tall, wide, sides: 8 + Math.floor(R() * 4), rows: 9, lean: [sideways, out], broken, taper: broken ? 0.8 : 0.5 + 0.2 * R(), flat: 1.35 + 0.3 * R() });
    parts.push(paint(put(g, Math.sin(a) * r, Math.cos(a) * r, a), stoneCol(200 + i)));
    // (and what fell from it, at its foot; from a broken one, more)
    for (let k = 0; k < (broken ? 4 : 2); k++) {
      const b = a + (R() - 0.5) * 0.5, rr = r + (R() - 0.3) * 2.2, s = 0.35 + 0.5 * R() + (broken && k === 0 ? 0.6 : 0);
      parts.push(paint(put(rubble(300 + i * 7 + k, s), Math.sin(b) * rr, Math.cos(b) * rr, R() * TAU, s * 0.25), stoneCol(400 + i * 7 + k)));
    }
  }
  // ---- the throne-spire, behind the middle: one great column and others fused to it, a seat in its foot ----
  const TZ = -4.2;
  // (the seat: the face of the great column toward the middle pushed in from the height of a seat to over a man's head,
  // so that a ledge stands out below and a hollow rises behind it)
  const seat = (a, y) => {
    const facing = Math.max(0, Math.cos(a)) ** 0.8;
    const rise = THREE.MathUtils.smoothstep(y, 1.1, 1.4) * (1 - THREE.MathUtils.smoothstep(y, 4.2, 5.8));
    return 1 + 0.12 * facing * (1 - THREE.MathUtils.smoothstep(y, 0.9, 1.3)) - 0.72 * facing * rise;
  };
  parts.push(paint(put(monolith({ seed: 7, tall: COURT_TALL * 0.9, wide: 5.4, sides: 16, rows: 22, lean: [0.3, -1.1], taper: 0.12, carve: seat }), 0, TZ), stoneCol(8)));
  // (the columns fused to it: to its sides and behind, shorter, leaning in to it or away, one broken)
  for (const [x, z, tall, wide, lx, lz, broken] of [[-2.6, -0.6, 10.5, 2.4, -0.6, -0.4, false], [2.5, -0.4, 12.5, 2.2, 0.8, -0.6, false], [-1.4, -2.2, 13.5, 2.6, -0.2, -1.2, false], [1.8, -2.0, 8.5, 2.3, 0.5, -0.5, true], [-3.4, 0.9, 5.2, 1.7, -0.9, 0.3, true], [3.3, 0.8, 6.4, 1.6, 1.1, 0.4, false]]) {
    const g = monolith({ seed: Math.round(500 + x * 13 + z * 7), tall, wide, sides: 9, rows: 9, lean: [lx, lz], broken, taper: broken ? 0.7 : 0.3 });
    parts.push(paint(put(g, x, TZ + z, R() * TAU), stoneCol(Math.round(600 + x * 11))));
  }
  // (the arms of the seat: two stumps of column at either hand of it)
  for (const k of [1, -1]) {
    const g = monolith({ seed: k > 0 ? 71 : 73, tall: 3.0 + 0.4 * R(), wide: 1.3, sides: 7, rows: 4, broken: true, taper: 0.85, lean: [0.2 * k, 0.15] });
    parts.push(paint(put(g, 1.95 * k, TZ + 2.0, R() * TAU), stoneCol(k > 0 ? 75 : 77)));
  }
  // (the seat itself: a block of the same stone in the hollow, its top worn flat)
  {
    const g = monolith({ seed: 81, tall: 1.6, wide: 2.9, sides: 9, rows: 2, taper: 0.92, flat: 1.25 }), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.4) p.setY(i, 1.45 + 0.05 * Math.sin(i * 2.7));
    parts.push(paint(put(g, 0, TZ + 1.55), stoneCol(82)));
  }
  // (the step before it: a low, cracked dais)
  const dais = monolith({ seed: 91, tall: 0.55, wide: 9.5, sides: 13, rows: 2, broken: false, taper: 0.9 });
  {
    const p = dais.attributes.position;
    // (flattened: its point brought down to a low dome)
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.56) p.setY(i, 0.6);
  }
  parts.push(paint(put(dais, 0, TZ + 1.2), stoneCol(92)));
  // ---- a few more pieces about the floor of it, between the stones ----
  for (let i = 0; i < 10; i++) {
    const a = R() * TAU, r = 3 + 6 * R(), s = 0.3 + 0.45 * R();
    parts.push(paint(put(rubble(800 + i, s), Math.sin(a) * r, Math.cos(a) * r, R() * TAU, s * 0.2), stoneCol(900 + i)));
  }
  return mergeGeometries(parts);
}

export function createCourt({ air, scene }) {
  let mesh = null, own = null;
  const make = () => {
    if (mesh) return;
    own = { uHit: { value: 0 }, uBurn: { value: 0 }, uWound: { value: 0 }, uHeal: { value: 0 }, uScar: { value: new THREE.Vector4(0, 1, 0, 0) }, uDA: { value: 0 }, uPress: { value: 0 }, uGone: { value: 0 }, uGlow: { value: 0.5 }, uArm2: { value: 0 }, uEnter: { value: 1 } };
    const mat = material(air, own);
    mat.customProgramCacheKey = () => 'king-court';
    mesh = new THREE.Mesh(build(), mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false;
    scene.add(mesh);
  };
  return {
    /** Made now (it is made when first wanted, otherwise): for the card to have it before it is needed. */
    make, get mesh() { return mesh; },
    /** Stood at p (its foot), facing `yaw`; so far risen out of the ground (0 under it, 1 standing); so far gone (0 to 1). */
    place(p, yaw, risen, gone = 0, tilt = 0) {
      make();
      mesh.position.set(p.x, p.y - (1 - risen) * (COURT_TALL + 2), p.z);
      mesh.rotation.set(tilt * 0.12, yaw, tilt * 0.08, 'YXZ');
      // (its fissures waking as it rises)
      own.uGone.value = gone; own.uGlow.value = 0.2 + 0.4 * risen; mesh.visible = risen > 0.001 && gone < 0.999;
    },
    hide() { if (mesh) mesh.visible = false; },
  };
}

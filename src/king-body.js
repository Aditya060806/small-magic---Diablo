// Orvane, the Ashen King: his body, made here in code, as the Divine General's is, from nothing fetched.
//
// He was a sorcerer-king once, and his kingdom burnt; he walked out of the ashes of it, and the ash stayed in him. He is
// sculpted as Mahoraga is (mahoraga-body.js lends its solids and its surface nets): one skin drawn out of a field of
// distances, the masses of a tall, hard man melted into one another and the grooves between them cut back in. What is
// his: skin the grey of cold ash, crossed by fine branching fissures that still glow like cooling lava (drawn by the
// shader, cell by cell, in rest space: thickest on his forearms and hands, at the middle of his chest, and up the left of
// his neck onto his jaw); a crown that grew out of his skull, seven jagged tines of black glassy horn warming to bronze
// at their points, risen from a band of horn above his brow and temples; close-cropped black hair under it; two eyes of
// molten amber; a gaunt, hard face, handsome and cruel, its mouth drawn up a little at one corner. His nails are black.
//
// Over that, made in rings as cloth is made here: a heavy sleeveless mantle of charcoal wool across his shoulders, a
// high collar standing up behind his head, open at the front over his bare chest and arms, falling to mid-calf behind
// him in a ragged, torn hem, lined in a deep ember red; dark wrapped trousers bound at the shins with strips of cloth;
// a plain band of dark iron round his waist. His feet are bare.
//
// He is built two units tall, standing to be skinned with his arms out level (facing +Z, his left toward +X), and stood
// up SCALE times that: 2.7 m to his crown. Posed a frame at a time, as the General is.
//
// What can be done to him, besides the uniforms (see `material`): `cut` (a slash: a gash drawn where it crossed him,
// embers in it, and his clothes torn there), `healCuts`/`clearCuts`, `sever` (a forearm off at the elbow, and grown
// back), and in each pose his jaw and his brow (see `createBody`).
import * as THREE from 'three';
import { PROTECT } from './feel/protect.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AIR } from './air.js';
import { ellipsoid, cone, roundBox, sculpt, loft, tube } from './mahoraga-body.js';
import { createCloth } from './king-cloth.js';

/** Made two units tall (1.97 to the top of his skull); stood SCALE times that. */
export const SCALE = 1.37;
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, sstep = THREE.MathUtils.smoothstep;
const SIDES = [['L', 1], ['R', -1]];

// ---- his bones, as he stands to be skinned (units) ----
export const REST = {}, PARENT = {}, ORDER = [];
function joint(name, parent, x, y, z) { REST[name] = v3(x, y, z); PARENT[name] = parent; ORDER.push(name); }
joint('Hips', null, 0, 1.0, 0);
joint('Spine', 'Hips', 0, 1.12, -0.005);
joint('Chest', 'Spine', 0, 1.3, -0.01);
joint('Upper', 'Chest', 0, 1.47, -0.01);
joint('Neck', 'Upper', 0, 1.62, -0.02);
joint('Head', 'Neck', 0, 1.73, -0.005);
joint('HeadEnd', 'Head', 0, 1.97, 0);
// his arms: out level from the shoulders
for (const [S, k] of SIDES) {
  joint(`${S}Clav`, 'Upper', 0.045 * k, 1.575, -0.02);
  joint(`${S}Arm`, `${S}Clav`, 0.215 * k, 1.585, -0.03);
  joint(`${S}Fore`, `${S}Arm`, 0.5 * k, 1.585, -0.035);
  joint(`${S}Hand`, `${S}Fore`, 0.755 * k, 1.585, -0.03);
  joint(`${S}HandEnd`, `${S}Hand`, 0.88 * k, 1.585, -0.03);
}
// (a second chain on each side, inside his flank: nothing of him is weighted to it and pose() never moves it. It is kept
// only so that every bone keeps its place in the list, and a caller that still asks where `LFore2` is gets a point of
// him rather than nothing)
const DOWN = v3(Math.cos(35 * D2R), -Math.sin(35 * D2R), 0), SPARE = v3(0.172, 1.405, -0.02);
for (const [S, k] of SIDES) {
  const at = (t) => [(SPARE.x + DOWN.x * t) * k, SPARE.y + DOWN.y * t, SPARE.z];
  joint(`${S}Clav2`, 'Chest', 0.05 * k, 1.4, -0.02);
  joint(`${S}Arm2`, `${S}Clav2`, ...at(0));
  joint(`${S}Fore2`, `${S}Arm2`, ...at(0.03));
  joint(`${S}Hand2`, `${S}Fore2`, ...at(0.06));
  joint(`${S}HandEnd2`, `${S}Hand2`, ...at(0.09));
}
for (const [S, k] of SIDES) {
  joint(`${S}UpLeg`, 'Hips', 0.105 * k, 0.96, 0);
  joint(`${S}Leg`, `${S}UpLeg`, 0.115 * k, 0.52, 0.015);
  joint(`${S}Foot`, `${S}Leg`, 0.125 * k, 0.092, -0.02);
  joint(`${S}Toe`, `${S}Foot`, 0.13 * k, 0.022, 0.125);
  joint(`${S}ToeEnd`, `${S}Toe`, 0.133 * k, 0.022, 0.205);
}
// (and, after the rest so that no other bone's place in the list moves: his jaw, hinged under his ears; a spare bone in
// his belly that carries nothing, kept for its place; and his brow)
joint('Jaw', 'Head', 0, 1.785, -0.004);
joint('JawEnd', 'Jaw', 0, 1.708, 0.074);
joint('Maw', 'Spine', 0, 1.215, 0.0);
joint('MawEnd', 'Maw', 0, 1.18, 0.125);
joint('Brow', 'Head', 0, 1.843, 0.07);
joint('BrowEnd', 'Brow', 0, 1.846, 0.096);
export const INDEX = Object.fromEntries(ORDER.map((b, i) => [b, i]));
const CHILD = {};
for (const b of ORDER) { const c = ORDER.find((x) => PARENT[x] === b); if (c) CHILD[b] = c; }
const SEGS = ORDER.filter((b) => CHILD[b]).map((b) => [b, CHILD[b]]);
/** (the bones that carry something of him: not the spare chains, nor the spare in his belly) */
const SPARES = new Set(ORDER.filter((b) => /2$/.test(b) || b.startsWith('Maw')));
const LIVE = SEGS.filter(([b]) => !SPARES.has(b));
/** How long each limb is (units). */
export const LIMB = {
  arm: REST.LFore.distanceTo(REST.LArm), fore: REST.LHand.distanceTo(REST.LFore),
  thigh: REST.LLeg.distanceTo(REST.LUpLeg), shin: REST.LFoot.distanceTo(REST.LLeg),
};
/** The tall of him, feet to the top of his skull (m; his crown stands higher). */
export const TALL = 1.97 * SCALE;

// ---- his mouth, where it shuts (units, as he stands): a straight seam between thin lips, a hollow behind with the teeth
// in it. It opens as its lower half is turned down (`jaw`). ----
const MOUTH = { y: 1.7685, z: 0.1, cav: [0, 1.767, 0.069], cavR: [0.026, 0.0125, 0.023] };
const SMIRK = 0.0028;
const inEll = (q, c, r, s = 1) => ((Math.abs(q.x) - c[0]) / (r[0] * s)) ** 2 + ((q.y - c[1]) / (r[1] * s)) ** 2 + ((q.z - c[2]) / (r[2] * s)) ** 2 < 1;
/** The front of his belly at (x, y), as the belly's solid has it (units): the plates of it are laid on that. */
const bellyZ = (x, y) => 0.012 + 0.11 * Math.sqrt(Math.max(0, 1 - (x / 0.142) ** 2 - ((y - 1.17) / 0.15) ** 2));

// ---- the field of his flesh (his left and middle; his right is read across) ----
function flesh() {
  const P = [];
  const add = (f, c, R, k, sub = false) => P.push({ f, cx: c[0], cy: c[1], cz: c[2], R: R + k, k, sub });
  const E = (c, r, k) => add(ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2]), c, Math.max(...r), k);
  const C = (a, b, r1, r2, k, sub = false) => add(cone(a[0], a[1], a[2], b[0], b[1], b[2], r1, r2), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(r1, r2), k, sub);
  const B = (c, h, r, k) => add(roundBox(c[0], c[1], c[2], h[0], h[1], h[2], r), c, Math.hypot(...h), k);

  // --- the trunk: a deep chest under hard square pectorals, the lats wide under the arms, the traps climbing his neck.
  // Lean hard masses, melted into one another only a little, the grooves between them cut back in ---
  E([0, 1.405, -0.005], [0.18, 0.19, 0.13], 0.028);
  E([0.088, 1.458, 0.074], [0.108, 0.071, 0.06], 0.016);
  E([0.148, 1.38, -0.04], [0.074, 0.14, 0.09], 0.026);
  for (let i = 0; i < 3; i++) E([0.152, 1.33 - 0.036 * i, 0.052 - 0.008 * i], [0.017, 0.009, 0.014], 0.014);
  C([0.0, 1.676, -0.05], [0.176, 1.606, -0.042], 0.074, 0.044, 0.03);
  E([0.088, 1.472, -0.088], [0.098, 0.092, 0.062], 0.026);
  E([0, 1.17, 0.012], [0.142, 0.15, 0.11], 0.032);
  E([0.122, 1.112, 0.008], [0.048, 0.096, 0.086], 0.026);
  E([0, 1.0, 0], [0.156, 0.112, 0.112], 0.032);
  E([0.078, 0.95, -0.066], [0.086, 0.096, 0.076], 0.024);
  // (the plates of his belly: four pairs, flat and hard, the lowest smallest)
  [1.262, 1.204, 1.146, 1.09].forEach((y, i) => { const r = [0.034 - 0.002 * i, 0.023, 0.015]; E([0.037, y, bellyZ(0.037, y) - r[2] + 0.0055], r, 0.013); });
  // (the collarbones, a ridge out to each shoulder)
  C([0.018, 1.598, 0.055], [0.165, 1.626, 0.006], 0.0095, 0.008, 0.018);
  // --- the neck, and its cords ---
  C([0, 1.56, -0.015], [0, 1.735, -0.006], 0.066, 0.056, 0.028);
  C([0.04, 1.728, -0.004], [0.018, 1.598, 0.056], 0.018, 0.016, 0.014);

  // --- the arms, out level: a deltoid like a cap, biceps over triceps, the forearm thick at the elbow ---
  E([0.232, 1.602, -0.02], [0.094, 0.087, 0.094], 0.02);
  C([0.215, 1.585, -0.03], [0.5, 1.585, -0.035], 0.064, 0.05, 0.018);
  E([0.352, 1.604, 0.02], [0.104, 0.056, 0.054], 0.012);
  E([0.342, 1.586, -0.074], [0.11, 0.055, 0.05], 0.012);
  E([0.5, 1.585, -0.056], [0.031, 0.035, 0.031], 0.012);
  C([0.5, 1.585, -0.035], [0.755, 1.585, -0.03], 0.056, 0.038, 0.018);
  E([0.57, 1.598, -0.012], [0.086, 0.056, 0.053], 0.016);
  // (a long hand, its fingers together and a little hooked: the back of it, four fingers in three joints, the thumb)
  B([0.802, 1.581, -0.03], [0.047, 0.017, 0.039], 0.014, 0.014);
  for (const [z, s] of FINGERS) {
    const k1 = [0.848, 1.58, z], k2 = [0.848 + 0.044 * s, 1.576, z], k3 = [0.848 + 0.074 * s, 1.561, z], k4 = [0.848 + 0.087 * s, 1.539, z];
    C(k1, k2, 0.0118, 0.0109, 0.008); C(k2, k3, 0.0109, 0.0097, 0.006); C(k3, k4, 0.0097, 0.0081, 0.005);
  }
  C([0.782, 1.575, 0.018], [0.828, 1.561, 0.044], 0.014, 0.012, 0.01); C([0.828, 1.561, 0.044], [0.857, 1.548, 0.042], 0.012, 0.01, 0.007);

  // --- what is seen of his legs under the trousers: the ankle, and a bare foot ---
  C([0.122, 0.42, 0.01], [0.127, 0.1, -0.015], 0.055, 0.04, 0.03);
  E([0.127, 0.098, -0.02], [0.044, 0.042, 0.05], 0.025);
  E([0.13, 0.042, 0.055], [0.052, 0.036, 0.112], 0.025);
  E([0.127, 0.036, -0.045], [0.038, 0.034, 0.042], 0.02);
  for (let i = 0; i < 5; i++) E([0.096 + 0.018 * i, 0.026, 0.168 - 0.011 * i], [i ? 0.0105 : 0.015, i ? 0.013 : 0.016, 0.019], 0.007);

  // --- and cut back in: the line down his belly, the furrow of his spine, the gap of his chest, the line under each
  // pectoral and down his flank ---
  C([0, 1.29, bellyZ(0, 1.29) + 0.002], [0, 1.08, bellyZ(0, 1.08) + 0.002], 0.0042, 0.0038, 0.006, true);
  C([0, 1.55, -0.15], [0, 1.08, -0.14], 0.011, 0.011, 0.018, true);
  C([0, 1.52, 0.12], [0, 1.39, 0.112], 0.006, 0.006, 0.01, true);
  C([0.03, 1.392, 0.112], [0.172, 1.414, 0.066], 0.0065, 0.006, 0.008, true);
  C([0.174, 1.474, 0.046], [0.2, 1.4, -0.01], 0.006, 0.006, 0.008, true);
  return P;
}
/** His fingers: (z of the knuckle, length): the same four for the field, his nails and his skin's colour. */
const FINGERS = [[0.005, 0.94], [-0.015, 1.04], [-0.035, 1.0], [-0.053, 0.84]];
// ---- the field of his head: read on a grid three times as fine as the rest of him, for a face is made of small things ----
function headField() {
  const P = [];
  const add = (f, c, R, k, sub = false) => P.push({ f, cx: c[0], cy: c[1], cz: c[2], R: R + k, k, sub });
  const E = (c, r, k) => add(ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2]), c, Math.max(...r), k);
  const C = (a, b, r1, r2, k, sub = false) => add(cone(a[0], a[1], a[2], b[0], b[1], b[2], r1, r2), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(r1, r2), k, sub);
  const S = (c, r, k) => add(ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2]), c, Math.max(...r), k, true);
  // (the top of the neck, to run into the neck of the rest of him unseen)
  C([0, 1.69, -0.014], [0, 1.775, 0.0], 0.05, 0.047, 0.02);
  // a long skull, a narrow face, a lean jaw with its angle standing out under the ears, a hard narrow chin
  E([0, 1.87, -0.022], [0.075, 0.092, 0.096], 0.024);
  E([0, 1.8, 0.022], [0.056, 0.078, 0.066], 0.03);
  E([0, 1.752, 0.03], [0.045, 0.034, 0.056], 0.016);
  E([0.037, 1.76, -0.002], [0.015, 0.024, 0.026], 0.012);
  E([0, 1.722, 0.07], [0.019, 0.018, 0.018], 0.012);
  // (the mound of the mouth, that the lips lie on)
  E([0, 1.772, 0.068], [0.03, 0.027, 0.026], 0.012);
  // high hard cheekbones, the cheeks hollow under them: he is gaunt
  E([0.049, 1.808, 0.054], [0.021, 0.011, 0.019], 0.012);
  S([0.046, 1.776, 0.064], [0.015, 0.017, 0.011], 0.014);
  // a straight brow, low over the eyes; a furrow between
  C([0.008, 1.84, 0.086], [0.052, 1.849, 0.068], 0.0085, 0.007, 0.012);
  C([0.0035, 1.846, 0.095], [0.0055, 1.833, 0.0965], 0.0014, 0.0014, 0.002, true);
  // the nose: long and narrow, a high bridge with a hook in it, a sharp tip, the nostrils
  C([0, 1.843, 0.086], [0, 1.801, 0.107], 0.0066, 0.0082, 0.006);
  E([0, 1.82, 0.098], [0.0058, 0.0095, 0.0062], 0.005);
  E([0, 1.799, 0.105], [0.0088, 0.0072, 0.0082], 0.005);
  E([0.0092, 1.795, 0.0965], [0.006, 0.0052, 0.006], 0.005);
  S([0.006, 1.7915, 0.098], [0.0025, 0.0017, 0.0038], 0.0015);
  // the eye: a deep socket, and lids over it, the upper heavy: he looks down at you
  S([0.031, 1.823, 0.08], [0.0172, 0.011, 0.0135], 0.006);
  E([0.0235, 1.829, 0.0826], [0.0108, 0.0055, 0.009], 0.004);
  E([0.0415, 1.832, 0.0783], [0.0104, 0.0057, 0.0088], 0.004);
  E([0.0225, 1.8152, 0.0811], [0.0098, 0.0034, 0.0082], 0.004);
  E([0.041, 1.8182, 0.0781], [0.0096, 0.0033, 0.0082], 0.004);
  // the mouth, shut: thin hard lips meeting on a seam, a hollow behind them; the lines from the nose down
  E([0, MOUTH.y + 0.0055, 0.0918], [0.023, 0.0044, 0.0048], 0.005);
  E([0, MOUTH.y - 0.0058, 0.0905], [0.019, 0.005, 0.0048], 0.005);
  S(MOUTH.cav, MOUTH.cavR, 0.004);
  S([0, MOUTH.y, 0.098], [0.0245, 0.0019, 0.014], 0.001);
  C([0.016, 1.797, 0.097], [0.032, 1.769, 0.088], 0.0016, 0.0014, 0.003, true);
  // the ears, flat to his skull
  E([0.071, 1.812, -0.008], [0.0085, 0.025, 0.017], 0.007);
  return P;
}

// ---- who moves each point of him ----
function distToSeg(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / (abx * abx + aby * aby + abz * abz), 0, 1);
  return Math.hypot(p.x - a.x - abx * t, p.y - a.y - aby * t, p.z - a.z - abz * t);
}
function nearest(q, bones = null, p = 5) {
  const out = [];
  for (const [b, c] of LIVE) { if (bones && !bones.includes(b)) continue; out.push([b, 1 / Math.pow(distToSeg(q, REST[b], REST[c]) + 0.012, p)]); }
  return out;
}
/** Weights `w` normalised, so much of them (`k`), and the rest given to `bone`. */
function share(w, bone, k) {
  if (k <= 0.001) return w;
  const sum = w.reduce((s, x) => s + x[1], 0) || 1;
  return [...w.map(([b, x]) => [b, (x / sum) * (1 - k)]), [bone, k]];
}
const side = (q) => (q.x >= 0 ? 'L' : 'R');
const ARMS = (s) => [`${s}Clav`, `${s}Arm`, `${s}Fore`, `${s}Hand`];
const TRUNK = ['Hips', 'Spine', 'Chest', 'Upper', 'Neck'];
/** How much of a point of his face goes with his jaw: all below the seam of his mouth and in front of the jaw's edge. */
function jawW(q) {
  const x = Math.abs(q.x), y = q.y, z = q.z;
  // (the lower edge of the jaw, from under the ear to under the chin, in (z, y): the face is on one side, the neck the other)
  const hz = -0.012, hy = 1.774, cz = 0.076, cy = 1.704, lz = cz - hz, ly = cy - hy, l = Math.hypot(lz, ly);
  const s = (lz * (y - hy) - ly * (z - hz)) / l;
  const border = sstep(s, -0.003, 0.007);
  // (the seam: sharp at the lips, softer back along the cheek, rising toward the hinge)
  const front = z > 0.078 && x < 0.03;
  const seam = MOUTH.y + 0.018 * sstep(x, 0.028, 0.075) + 0.008 * sstep(0.05 - z, 0, 0.06);
  const band = front ? 0.0012 : 0.007;
  const below = 1 - sstep(y, seam - band, seam + band);
  return clamp(border * below * sstep(z, -0.03, 0.02), 0, 1);
}
/** How much of a point of his face goes with his brow: the ridge over the eyes, most between them. */
function browW(q) {
  const x = Math.abs(q.x);
  return Math.exp(-(((q.y - 1.843) / 0.0095) ** 2)) * (1 - sstep(x, 0.042, 0.07)) * sstep(q.z, 0.052, 0.078) * (1 - 0.4 * sstep(x, 0.0, 0.04));
}

// kind: 0 skin, 1 cloth, 2 hair, 3 horn, teeth and stone, 4 an eye, 5 the belt and the wrappings
// aInfo.w (extra), by kind: skin 1 (his fissures are drawn on it; 0 for anything else painted so); cloth 1 for the
// mantle (lined); kind 3: 0 plain, 1 his crown's horn (glassy), 2 his teeth (in the dark of a shut mouth), 3 the stone
// of his court (fissured, see king-court.js).
const KIND = { skin: 0, cloth: 1, hair: 2, bone: 3, eye: 4, band: 5 };
function finish(g, { kind, colour, ao = null, weights, extra = null }) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, col = new Float32Array(n * 3), info = new Float32Array(n * 4), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), q = v3();
  const c = new THREE.Color(colour);
  for (let i = 0; i < n; i++) {
    q.fromBufferAttribute(g.attributes.position, i);
    const cc = typeof colour === 'function' ? colour(q, i) : c;
    col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    info[i * 4] = typeof kind === 'function' ? kind(q, i) : kind; info[i * 4 + 1] = ao ? ao[i] : 1; info[i * 4 + 2] = q.y / 2; info[i * 4 + 3] = typeof extra === 'function' ? extra(q, i) : (extra ?? 0);
    const w = weights(q).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((s, x) => s + x[1], 0) || 1;
    w.forEach(([b, x], k) => { si[i * 4 + k] = INDEX[b]; sw[i * 4 + k] = x / sum; });
  }
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g.index ? g : g.setIndex([...Array(n).keys()]);
}

// ---- his colours ----
// (skin: the grey of cold ash, deeper toward his hands and feet; the fissures in it are the shader's)
const SKIN = new THREE.Color('#8e8883'), SKIN_DEEP = new THREE.Color('#5f5853'), NAIL = new THREE.Color('#141114');
const HAIR = new THREE.Color('#29252a'), HORN = new THREE.Color('#151116'), HORN_TIP = new THREE.Color('#6b4a2e');
const MANTLE = new THREE.Color('#1d1b1e'), LINING = new THREE.Color('#6e2414'), PANTS = new THREE.Color('#2a2622'), WRAP = new THREE.Color('#302a25');
const BELT = new THREE.Color('#38383c'), TOOTH = new THREE.Color('#cfc6b4'), LIPS_FACE = new THREE.Color('#6f625e'), MOUTH_IN = new THREE.Color('#1c0c0a');
/** The ember of him: what glows in his fissures, his wounds and his eyes. */
export const EMBER = new THREE.Color('#ff6a1e');
// (his nails: the tips of his fingers and thumbs, and of his toes)
const TIPS = FINGERS.map(([z, s]) => v3(0.848 + 0.087 * s, 1.539, z));
TIPS.push(v3(0.857, 1.548, 0.042));
/** His scalp, under his cropped hair: above a hairline that runs under the band of his crown in front, over the
 * tops of his ears, and down behind them to the nape. */
function scalp(q) {
  const x = Math.abs(q.x), y = q.y, z = q.z;
  if (y < 1.77 || x > 0.12) return false;
  const line = lerp(lerp(1.853, 1.874 - 0.1 * x, sstep(z, 0.0, 0.05)), 1.783, sstep(-z, 0.045, 0.115));
  return y > line;
}
const TOES = Array.from({ length: 5 }, (_, i) => v3(0.096 + 0.018 * i, 0.03, 0.168 - 0.011 * i + 0.016));
function nail(q) {
  const p = v3(Math.abs(q.x), q.y, q.z);
  for (const t of TIPS) if (p.distanceTo(t) < 0.013) return true;
  for (const t of TOES) if (p.distanceTo(t) < 0.012 && q.y > 0.024) return true;
  return false;
}

/** His eyes: two, a man's, set deep under the brow; the amber of them is the shader's. */
function eyes(parts) {
  for (const k of [1, -1]) {
    const eye = new THREE.SphereGeometry(0.0118, 20, 14); eye.rotateX(-Math.PI / 2); eye.rotateY(0.18 * k); eye.translate(0.031 * k, 1.823, 0.072);
    parts.push(finish(eye, { kind: KIND.eye, colour: '#ffffff', weights: (q) => nearest(q, ['Head']) }));
  }
}
/** The teeth of his mouth, behind the lips: a row above and below, the lower going with the jaw. */
function teeth(parts) {
  const row = (cy, cz, half, n, w, h, dz, up, curve, bone) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, x = u * half, y = cy + (up ? 1 : -1) * curve * u * u * 0.5, z = cz - dz * u * u;
      const t = new THREE.BoxGeometry(w * (1 - 0.25 * Math.abs(u)), h * (0.85 + 0.25 * Math.abs(u)), w * 1.1);
      t.translate(x, y + (up ? -h / 2 : h / 2), z);
      parts.push(finish(t, { kind: KIND.bone, colour: TOOTH, extra: 2, weights: () => [[bone, 1]] }));
    }
  };
  row(MOUTH.y + 0.0048, 0.0855, 0.02, 10, 0.0043, 0.0058, 0.012, true, 0.004, 'Head');
  row(MOUTH.y - 0.0066, 0.0835, 0.018, 9, 0.0043, 0.005, 0.012, false, -0.004, 'Jaw');
}

// ---- his crown: grown out of his skull ----
// A band of black horn round his head, just above the brow in front and over the temples, rising a little toward the
// back; out of it seven tines, jagged and uneven, the middle one tallest, each swept a little back and out. The horn is
// dark and glassy (kind 3, extra 1: the shader gives it a hard shine), warming to dull bronze at the points. Faceted:
// each face of it flat, as split stone is.
const CROWN = { c: v3(0, 1.88, -0.022), tines: [
  // angle round his head from the front (degrees), height (units), lean out, a spur?
  [-96, 0.062, 0.34, false], [-63, 0.094, 0.3, true], [-31, 0.118, 0.24, false], [0, 0.16, 0.1, false],
  [29, 0.126, 0.25, true], [61, 0.088, 0.3, false], [97, 0.068, 0.36, false],
] };
function outTo(sdf, c, dir, from = 0.03) {
  const p = c.clone().addScaledVector(dir, from);
  for (let i = 0; i < 80 && sdf(p.x, p.y, p.z) < 0; i++) p.addScaledVector(dir, 0.002);
  return p;
}
function crown(parts, sdf) {
  let s = 977; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const horn = (len) => (q, root) => HORN.clone().lerp(HORN_TIP, sstep(q.distanceTo(root) / len, 0.25, 0.95) ** 1.2);
  const flat = (g) => { const f = g.toNonIndexed(); f.deleteAttribute('normal'); f.computeVertexNormals(); return f; };
  const W = (q) => nearest(q, ['Head']);
  // (where the band lies: a point on his skull at this angle, a little out from it)
  const bandY = (a) => 1.877 + 0.026 * (1 - Math.cos(a)) * 0.5;
  const onSkull = (a, lift = 0.0025) => {
    const dir = v3(Math.sin(a), 0, Math.cos(a)), c = v3(0, bandY(a), CROWN.c.z);
    return outTo(sdf, c, dir).addScaledVector(dir, lift);
  };
  // the band: a ridge of horn all round, flat to his skull, its upper edge uneven
  {
    const N = 56, SIDE = 6, pos = [], idx = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, p = onSkull(a, 0.002), out = v3(Math.sin(a), 0, Math.cos(a)), up = v3(0, 1, 0);
      const tall = 0.0085 + 0.0045 * Math.abs(Math.sin(a * 5.3 + 0.7)) + 0.003 * R(), thick = 0.0058;
      for (let k = 0; k < SIDE; k++) {
        const t = (k / SIDE) * TAU, cu = Math.cos(t), su = Math.sin(t);
        // (a flattened six-sided section: taller than it is thick, its top drawn up into a ridge)
        const v = p.clone().addScaledVector(out, cu * thick).addScaledVector(up, su * (su > 0 ? tall : 0.006));
        pos.push(v.x, v.y, v.z);
      }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < SIDE; k++) {
      const a = i * SIDE + k, b = i * SIDE + ((k + 1) % SIDE), c = ((i + 1) % N) * SIDE + k, d = ((i + 1) % N) * SIDE + ((k + 1) % SIDE);
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    parts.push(finish(flat(g), { kind: KIND.bone, extra: 1, colour: HORN, weights: W }));
  }
  // the tines
  for (const [deg, len0, lean, spur] of CROWN.tines) {
    const a = deg * D2R, root = onSkull(a, 0.0), out = v3(Math.sin(a), 0, Math.cos(a)), side2 = v3(Math.cos(a), 0, -Math.sin(a));
    const len = len0 * (0.94 + 0.12 * R());
    const way = v3(0, 1, 0).addScaledVector(out, lean).addScaledVector(v3(0, 0, -1), 0.17).normalize();
    root.y += 0.004;
    // (a jagged line: each joint knocked a little aside, the whole swept back the more the higher it goes)
    const pts = [], radii = [];
    const NJ = 6;
    for (let j = 0; j <= NJ; j++) {
      const t = j / NJ;
      const p = root.clone().addScaledVector(way, len * t).addScaledVector(v3(0, 0, -1), len * 0.12 * t * t).addScaledVector(out, len * 0.06 * t * t);
      if (j > 0 && j < NJ) p.addScaledVector(side2, (R() - 0.5) * 0.007).addScaledVector(out, (R() - 0.5) * 0.004);
      pts.push(p);
      // (broad at the root and thin edge-on, as a blade of horn is; a notch where it was chipped)
      const w = 0.014 * (1 - t) ** 0.85 * (j === 3 ? 0.82 : 1) + 0.0006, th = 0.0078 * (1 - t) ** 0.8 + 0.0005;
      radii.push([w * (len0 > 0.1 ? 1.1 : 0.95), th]);
    }
    const g = tube(pts, radii, 5, out);
    const col = horn(len);
    parts.push(finish(flat(g), { kind: KIND.bone, extra: 1, colour: (q) => col(q, root), weights: W }));
    if (spur) {
      const base = pts[3], sw = side2.clone().multiplyScalar(deg < 0 ? -1 : 1).addScaledVector(way, 0.9).addScaledVector(out, 0.2).normalize();
      const sp = tube([base, base.clone().addScaledVector(sw, 0.018), base.clone().addScaledVector(sw, 0.034).addScaledVector(v3(0, 0, -1), 0.006)], [[0.006, 0.004], [0.0034, 0.0024], [0.0005, 0.0005]], 5, out);
      parts.push(finish(flat(sp), { kind: KIND.bone, extra: 1, colour: (q) => col(q, root), weights: W }));
    }
  }
}

// ---- the mantle: heavy charcoal wool across his shoulders, open in front, falling to mid-calf behind in a torn hem;
// sleeveless, his arms bare ----
function mantle(parts) {
  const ROWS = 36, COLS = 64, A0 = -1.66, A1 = 1.66;
  let s = 11; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  // (its folds: so many about him, each its own depth and lean; heavy cloth, the folds few and broad)
  const FOLDS = Array.from({ length: 5 }, (_, i) => ({ f: 4 + i * 2.1 + R() * 1.4, ph: R() * TAU, amp: 1 / (1 + i * 0.7), lean: (R() - 0.5) * 2.4 }));
  const fold = (a, t) => {
    let f = 0;
    for (const F of FOLDS) f += Math.sin(a * F.f + F.ph + F.lean * t) * F.amp;
    f /= 2.1;
    return Math.sign(f) * Math.pow(Math.abs(f), 0.8);
  };
  // (the hem: to mid-calf behind, shorter at the front edges; torn: each strip of it its own length, a few torn deep)
  const tear = Array.from({ length: COLS + 1 }, (_, c) => {
    const deep = R() < 0.16 ? 0.05 + 0.07 * R() : 0;
    return 0.04 * R() + deep + 0.02 * Math.abs(Math.sin(c * 1.9));
  });
  const hem = (a, c) => lerp(0.3, 0.52, sstep(Math.abs(a), 0.95, 1.66)) + tear[c];
  const rings = [];
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS;
    const ring = [];
    for (let c = 0; c <= COLS; c++) {
      // (at the top it comes round onto the front of his shoulders, where it is clasped; lower, it hangs behind his arms)
      const u = c / COLS, a = lerp(A0, A1, u) * (1 + 0.075 * (1 - sstep(t, 0.0, 0.3)));
      // (round the back of him; at the top it lies over the shoulders and the tops of the arms, then falls away from them)
      const shoulder = Math.exp(-Math.pow((Math.abs(a) - 1.42) / 0.26, 2)) * (1 - sstep(t, 0.0, 0.22));
      const rx = lerp(0.245, 0.35, sstep(t, 0, 1) ** 0.8) + 0.07 * shoulder + 0.05 * sstep(t, 0.02, 0.2), rz = lerp(0.195, 0.31, sstep(t, 0, 1) ** 0.8);
      const depth = 0.006 + 0.045 * sstep(t, 0.06, 0.85);
      const fd = fold(a, t) * depth + Math.sin(a * 4.3 - 0.6) * 0.01 * t;
      const x = Math.sin(a) * (rx + fd), z = -Math.cos(a) * (rz + fd) - 0.02 - 0.06 * t;
      // (its top slopes from his neck down over each shoulder, as it lies on them)
      const slope = (-0.045 * sstep(Math.abs(a), 0.3, 1.3) - 0.07 * sstep(Math.abs(a), 1.25, 1.66)) * (1 - sstep(t, 0, 0.25));
      const top = 1.69, y = lerp(top, hem(a, c), Math.pow(t, 0.95)) + slope + 0.015 * shoulder * (1 - t) + 0.01 * Math.sin(a * 2) * t;
      ring.push(v3(x, y, z));
    }
    rings.push(ring);
  }
  const W = (q) => (q.y > 1.52 ? nearest(q, ['Upper', 'Neck', `${side(q)}Clav`]) : q.y > 0.95 ? nearest(q, ['Chest', 'Upper', 'Spine', `${side(q)}Clav`]) : nearest(q, ['Spine', 'Chest', 'Hips']));
  // (charcoal, dull, darker toward the hem as wool is that has dragged through ash; the red of its lining is the shader's)
  const col = (q) => MANTLE.clone().multiplyScalar(0.72 + 0.28 * sstep(q.y, 0.3, 1.0));
  // (the sheet of it is cloth, simulated (king-cloth.js): kept apart from the rest of him, its rows and columns as made)
  const sheet = finish(loft(rings, { flip: true }), { kind: KIND.cloth, colour: col, extra: 1, weights: W });
  sheet.userData.grid = { rows: ROWS + 1, cols: COLS + 1 };
  // its weight: a roll of the same wool along its top, and a heavy edge down each front of it
  const roll = rings[0].map((p) => p.clone().add(v3(0, 0.008, 0)).addScaledVector(v3(p.x, 0, p.z).normalize(), -0.004));
  parts.push(finish(tube(roll, roll.map((_, i) => { const r = 0.016 * (1 + 0.14 * Math.sin(i * 1.7) * Math.sin(i * 0.53 + 1.0)); return [r, r * 0.8]; }), 7, v3(0, 1, 0)), { kind: KIND.cloth, colour: MANTLE, weights: W }));
  const clasps = [rings[3][0], rings[3][COLS]];
  // the clasp: a disc of dark iron on each front of it, below the collarbone, and a heavy chain slung between them
  // across his chest
  const CW = (q) => nearest(q, ['Upper', 'Chest', `${side(q)}Clav`]);
  for (const p of clasps) {
    const d = new THREE.CylinderGeometry(0.024, 0.026, 0.008, 10); d.rotateX(Math.PI / 2); d.rotateY(Math.atan2(p.x, 1.6)); d.translate(p.x * 0.97, p.y - 0.004, p.z + 0.016);
    parts.push(finish(d, { kind: KIND.bone, colour: BELT, weights: CW }));
  }
  {
    const [p0, p1] = clasps, links = 15;
    for (let i = 0; i <= links; i++) {
      const t = i / links, x = lerp(p0.x, p1.x, t) * 0.95, sag = Math.sin(Math.PI * t);
      // (hung in front of his chest: out over the pectorals, lowest in the middle)
      const y = lerp(p0.y, p1.y, t) - 0.004 - 0.085 * sag, z = Math.max(p0.z + 0.02, 0.02 + 0.115 * Math.sqrt(Math.max(0, 1 - (x / 0.22) ** 2)) + 0.012);
      const l = new THREE.TorusGeometry(0.0085, 0.0028, 5, 8); l.scale(1.35, 1, 1);
      if (i % 2) l.rotateX(Math.PI / 2);
      const dx = (p1.x - p0.x) * 0.95, dy = (p1.y - p0.y) + 0.085 * Math.PI * Math.cos(Math.PI * t) * -1;
      l.rotateZ(Math.atan2(dy, dx)); l.translate(x, y, z);
      parts.push(finish(l, { kind: KIND.bone, colour: BELT.clone().multiplyScalar(1.15), weights: CW }));
    }
  }
  return sheet;
}
// ---- his trousers: dark, close to the leg, wrapped and bound at the shins; the iron band over their waist ----
function trousers(parts) {
  // (the top row drawn in onto his waist, so that the trousers close on him under the band)
  const ROWS = [[1.14, 0.058, 0.106, 0.118], [1.1, 0.093, 0.11, 0.128], [1.0, 0.103, 0.125, 0.136], [0.88, 0.11, 0.128, 0.138], [0.74, 0.115, 0.122, 0.134], [0.6, 0.12, 0.112, 0.124], [0.5, 0.122, 0.096, 0.104], [0.44, 0.123, 0.082, 0.088], [0.4, 0.124, 0.07, 0.074]];
  for (const k of [1, -1]) {
    const rings = [];
    for (const [y, x0, rx, rz] of ROWS) {
      const ring = [];
      for (let c = 0; c < 32; c++) {
        const a = (c / 32) * TAU, fold = 1 + 0.035 * Math.sin(a * 5 + y * 9) * sstep(0.95 - y, 0, 0.3);
        // (the inner side pulled in, so the two legs do not run into one another at the crotch)
        const inner = Math.cos(a) * k < 0 ? (y > 0.8 ? 1.12 : 0.85) : 1;
        ring.push(v3(x0 * k + Math.cos(a) * rx * fold * inner, y, 0.008 + Math.sin(a) * rz * fold));
      }
      rings.push(ring);
    }
    const S = k > 0 ? 'L' : 'R';
    parts.push(finish(loft(rings, { round: true, flip: k < 0 }), {
      kind: KIND.cloth, colour: (q) => PANTS.clone().multiplyScalar(0.9 + 0.1 * Math.sin(q.y * 40 + q.x * 30)),
      weights: (q) => (q.y > 0.9 ? nearest(q, ['Hips', `${S}UpLeg`]) : nearest(q, [`${S}UpLeg`, `${S}Leg`])),
    }));
    // the wrappings: strips wound round the shin from below the knee to the ankle, each a little aslant and lapped over
    // the one below it, close over the trousers and then over his bare ankle
    let s = k > 0 ? 5 : 9; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 11; i++) {
      const y = 0.45 - i * 0.027, r = lerp(0.085, 0.056, i / 10) + 0.004, tilt = (i % 2 ? 1 : -1) * (0.08 + 0.06 * R());
      const g = new THREE.CylinderGeometry(r * 1.04, r, 0.042, 22, 1, true);
      g.rotateX(tilt); g.rotateZ((R() - 0.5) * 0.08); g.translate(0.124 * k, y, 0.008 - 0.0025 * i);
      parts.push(finish(g, { kind: KIND.band, colour: WRAP.clone().multiplyScalar(0.8 + 0.25 * R()), weights: (q) => nearest(q, [`${S}Leg`]) }));
    }
  }
  // (the seat of them: one piece round his hips, down to the fork of his legs, so that nothing shows between them)
  const seat = [[1.12, 0.19, 0.134], [1.06, 0.205, 0.142], [1.0, 0.212, 0.146], [0.94, 0.2, 0.14], [0.89, 0.15, 0.118], [0.865, 0.07, 0.07], [0.855, 0.005, 0.005]].map(([y, rx, rz]) => {
    const ring = [];
    for (let c = 0; c < 32; c++) { const a = (c / 32) * TAU; ring.push(v3(Math.sin(a) * rx, y, 0.006 + Math.cos(a) * rz)); }
    return ring;
  });
  parts.push(finish(loft(seat, { round: true }), { kind: KIND.cloth, colour: PANTS, weights: (q) => nearest(q, ['Hips', 'LUpLeg', 'RUpLeg']) }));
  // the band: plain dark iron, close round his waist over the trousers
  const band = [];
  for (const [y, r] of [[1.105, 0.99], [1.1, 1.03], [1.062, 1.04], [1.024, 1.03], [1.019, 0.99]]) {
    const ring = [];
    for (let c = 0; c < 40; c++) { const a = (c / 40) * TAU; ring.push(v3(Math.sin(a) * 0.206 * r, y, Math.cos(a) * 0.14 * r + 0.006)); }
    band.push(ring);
  }
  parts.push(finish(loft(band, { round: true }), { kind: KIND.band, colour: BELT, weights: (q) => nearest(q, ['Hips', 'Spine']) }));
}

/**
 * His shape, worked out: plain arrays, so that it can be done away from the page (king-worker.js). `fine`: how fine
 * the grid his skin is read on (units): finer on a strong card.
 */
export function buildGeometry({ fine = 0.0105 } = {}) {
  const t0 = performance.now();
  // (each grid laid so that his middle falls on a row of it: his right, read across from his left, then lines up with
  // it exactly, and no seam shows down the middle of him)
  const bx = Math.ceil(1.06 / fine) * fine;
  const { geo: skinGeo, ao } = sculpt(flesh(), { h: fine, X0: -bx, Y0: -0.01, Z0: -0.2, wide: 2 * bx, tall: 1.8, deep: 0.42 });
  const hh = fine * 0.36, hx = Math.ceil(0.105 / hh) * hh;
  const head = sculpt(headField(), { h: hh, X0: -hx, Y0: 1.69, Z0: -0.13, wide: 2 * hx, tall: 0.29, deep: 0.26 }), sdf = head.sdf;
  // (the sneer: the left corner of his shut mouth drawn up a little, the field being the same both sides)
  {
    const p = head.geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (x < 0.008 || z < 0.075) continue;
      p.setY(i, y + SMIRK * Math.exp(-(((x - 0.027) / 0.0085) ** 2)) * Math.exp(-(((y - MOUTH.y) / 0.007) ** 2)));
    }
  }
  const parts = [];
  const skinColour = (q) => {
    if (nail(q)) return NAIL;
    if (scalp(q)) return HAIR;
    if (q.y > 1.69 && inEll(q, MOUTH.cav, MOUTH.cavR, 1.12) && q.z < MOUTH.z - 0.008) return MOUTH_IN;
    const base = SKIN.clone().lerp(SKIN_DEEP, 0.4 * sstep(Math.abs(q.x), 0.62, 0.95) + 0.3 * sstep(0.35 - q.y, 0, 0.3));
    // (his lips a little darker than the rest of his face)
    if (q.y > 1.74 && q.y < 1.79 && q.z > 0.088 && Math.abs(q.x) < 0.028) base.lerp(LIPS_FACE, 0.55 * Math.exp(-(((q.y - MOUTH.y) / 0.0075) ** 2)) * (1 - sstep(Math.abs(q.x), 0.018, 0.028)));
    return base;
  };
  parts.push(finish(head.geo, {
    // (the head's shut-in-ness read with the same reach as the body's is too much for a face's small hollows: a third of it)
    kind: (q) => (scalp(q) ? KIND.hair : KIND.skin), ao: head.ao.map((v) => 1 - (1 - v) * 0.35), colour: skinColour, extra: 1,
    weights: (q) => {
      const w = q.y < 1.715 ? nearest(q, ['Neck', 'Head', 'Upper']) : nearest(q, ['Neck', 'Head']);
      const j = jawW(q), b = browW(q);
      return share(share(w, 'Jaw', j), 'Brow', b * (1 - j));
    },
  }));
  parts.push(finish(skinGeo, {
    kind: KIND.skin, ao, colour: skinColour, extra: 1,
    weights: (q) => {
      const s = side(q), x = Math.abs(q.x);
      if (q.y > 1.69 && x < 0.13) return nearest(q, ['Neck', 'Head']);
      if (q.y < 0.5) return nearest(q, [`${s}Leg`, `${s}Foot`, `${s}Toe`]);
      if (x > 0.3 && q.y > 1.48) return nearest(q, ARMS(s));
      // (his chest, his collarbones and his flanks stay with his trunk as his arms come down: only the cap of the
      // shoulder goes with the arm)
      const arm = sstep(x, 0.16, 0.27) * sstep(q.y, 1.44, 1.53);
      return nearest(q, [...TRUNK, ...ARMS(s), `${s}UpLeg`]).map(([b, w]) => [b, b === `${s}Arm` || b === `${s}Fore` || b === `${s}Hand` ? w * arm : w]);
    },
  }));
  eyes(parts); teeth(parts); crown(parts, sdf); const sheet = mantle(parts); trousers(parts);
  const geo = mergeGeometries(parts);
  const pick = (g, names) => Object.fromEntries(names.map((n) => [n, g.attributes[n].array]));
  const cloth = { ...pick(sheet, ['position', 'normal', 'aCol', 'aInfo', 'skinIndex', 'skinWeight']), index: Uint32Array.from(sheet.index.array), ...sheet.userData.grid };
  return { skin: { ...pick(geo, ['position', 'normal', 'aCol', 'aInfo', 'skinIndex', 'skinWeight']), index: geo.index.array }, cloth, ms: performance.now() - t0 };
}
/** Every array in what buildGeometry made, to be handed over and not copied. */
export const handed = (d) => [...Object.values(d.skin), ...Object.values(d.cloth ?? {})].filter((a) => a?.buffer).map((a) => a.buffer);

// ---- how he is painted ----
// The meadow's light on him as on every figure here, and what is his: matte ash-grey skin, lit with a hard edge between
// light and shade and line where his forms fold and round his edge; the ember fissures in it, glowing; a charcoal mantle
// lined in ember red; a crown of dark glassy horn; eyes of molten amber.
//
// What is done to him, by uniform (each 0 does nothing):
//   uHit    struck: a flash of white (0..1).
//   uBurn   charred (0..1); his fissures burn brighter for it.
//   uWound  cut all over: dark seams with embers in them (0..1), and his fissures brighter; uHeal the light of his
//           healing running through them as they close.
//   uScar   a great gash across his chest, as he stood: xyz the plane's normal, w how open.
//   uDA     his domain wrapped about him: a dark sheen that eats light at his edges, embers at its rim (0..1).
//   uPress  the pressure of his power: an ember glow that rises up his skin from his feet (0..1).
//   uGone   going: falling away in ash and embers from his edges in (0..1). uEnter coming (1 all of him is here).
//   uGlow   how much his eyes and his fissures burn (0.3 at rest).  uArm2 (kept for what drives him; unused).
//   uGashA[12], uGashB[12], uGashN[12], uGashT: the cuts of `cut` (see createBody), as he stood: A xyz + depth now,
//           B xyz + when it was cut (s), N the plane it was cut in + its depth when made; uGashT the time now (s).
//           (Not uCutA/uCutB: those are the Cleave's, in AIR.)
//   uSever  how much of each forearm there is (x LFore, y RFore; z, w unused; 1 whole): the stump charred, embers at
//           its core, and new flesh pale as it grows back.
//   uMouth  how open his mouth is (x): his teeth are in the dark until it opens. (These last six are pose()'s and
//           cut()'s to set.)
const NCUT = 12;
const glsl3 = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
export function material(air, own, { cloth = false, authored = false } = {}) {
  const A = authored;
  // (anything else painted so, as his court is, is given what it lacks of these: the program is the same, and a
  // uniform not given would keep whatever he last set it to)
  own.uGashA ??= { value: Array.from({ length: NCUT }, () => new THREE.Vector4()) };
  own.uGashB ??= { value: Array.from({ length: NCUT }, () => new THREE.Vector4()) };
  own.uGashN ??= { value: Array.from({ length: NCUT }, () => new THREE.Vector4()) };
  own.uGashT ??= { value: 0 };
  own.uSever ??= { value: new THREE.Vector4(1, 1, 1, 1) };
  own.uMouth ??= { value: new THREE.Vector2(0, 0) };
  own.uIgnite ??= { value: 1 };
  own.uRim ??= { value: 0 };
  // (the authored body's, king-model.js: the forearm's warning, the eye's cue, the halo's flare; 0 does nothing)
  own.uKindle ??= { value: 0 }; own.uEyeCue ??= { value: 0 }; own.uFlare ??= { value: 0 }; own.uPhase ??= { value: 0 };
  own.uProt ??= PROTECT; // (the feel director's protected mask: his burning keeps its colours, feel/protect.js)
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    air.share(s);
    Object.assign(s.uniforms, own);
    s.vertexShader = 'attribute vec3 aCol; attribute vec4 aInfo; varying vec3 vCol; varying vec4 vInfo; varying vec3 vWorld; varying vec3 vNw; varying vec3 vRest;\n' + (cloth ? 'attribute vec3 aRest;\n' : '') + (A ? 'attribute vec3 aFis; varying vec3 vFis;\n' : '') + s.vertexShader
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n  vNw = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz); vCol = aCol; vInfo = aInfo; vRest = ' + (cloth ? 'aRest' : 'position') + ';' + (A ? ' vFis = aFis;' : ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = AIR + /* glsl */ `
      uniform float uHit; uniform float uBurn; uniform float uWound; uniform float uHeal; uniform vec4 uScar; uniform float uDA; uniform float uPress; uniform float uGone; uniform float uGlow; uniform float uEnter;
      uniform vec4 uGashA[${NCUT}]; uniform vec4 uGashB[${NCUT}]; uniform vec4 uGashN[${NCUT}]; uniform float uGashT; uniform vec4 uSever; uniform vec2 uMouth; uniform float uIgnite; uniform float uRim; uniform float uProt;
      varying vec3 vCol; varying vec4 vInfo; varying vec3 vWorld; varying vec3 vNw; varying vec3 vRest;
      ${A ? 'uniform float uKindle; uniform float uEyeCue; uniform float uFlare; uniform float uPhase; varying vec3 vFis;' : ''}
      // (a hard edge, smoothed over a pixel: d < 0 inside)
      float skFill(float d, float px) { return 1.0 - smoothstep(-px, px, d); }
      vec3 orHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      // How far a point is from the nearest wall between cells (cells about a unit across, their hearts scattered): the
      // walls are the network his fissures run in.
      float orEdge(vec3 p) {
        vec3 i = floor(p), f = fract(p), mr = vec3(0.0), mg = vec3(0.0); float md = 8.0;
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec3 g = vec3(float(x), float(y), float(z)), r = g + orHash(i + g) - f; float d = dot(r, r);
          if (d < md) { md = d; mr = r; mg = g; }
        }
        md = 8.0;
        for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec3 g = mg + vec3(float(x), float(y), float(z)), r = g + orHash(i + g) - f;
          if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
        return md;
      }
      // Where on him the fissures run, as he stood (0 none .. 1 thickest): his forearms and hands, thickest at the
      // hands; the middle of his chest, out from his breastbone; the left of his neck up onto his jaw. Each edge of it
      // ragged, the cracks there fewer, not thinner, so that they end as cracks do.
      float orWhere(vec3 q, float nz) {
        float x = abs(q.x), y = q.y, z = q.z;
        float arm = smoothstep(0.47, 0.72, x + nz * 0.08) * (1.0 - smoothstep(0.07, 0.12, abs(y - 1.585)));
        float chest = (1.0 - smoothstep(0.0, 0.15, length(vec2(x * 1.1, (y - 1.43) * 0.75)) + nz * 0.06)) * smoothstep(0.03, 0.08, z);
        float neck = 0.0;
        if (q.x > 0.0) {
          // (up the side of his neck from the collarbone, over the angle of his jaw onto his cheek)
          float band = abs(q.x - mix(0.062, 0.05, smoothstep(1.6, 1.8, y)) - 0.012 * sin(y * 47.0)) - 0.016 - nz * 0.014;
          neck = (1.0 - smoothstep(0.0, 0.02, band)) * smoothstep(1.55, 1.63, y) * (1.0 - smoothstep(1.765, 1.8, y + nz * 0.02)) * smoothstep(-0.02, 0.02, z) * 0.85;
        }
        return clamp(max(max(arm, chest), neck), 0.0, 1.0);
      }
      // The fissures at q (sc: how many cells to a unit): x the bright core, y the dark scorched border, z the glow about.
      vec3 orCrack(vec3 q, float sc, float where, float px, float wid) {
        vec3 wq = q * sc + (vec3(aNoise3(q * sc * 0.5), aNoise3(q * sc * 0.5 + 4.1), aNoise3(q * sc * 0.5 - 2.7)) - 0.5) * 1.2
          + (vec3(aNoise3(q * sc * 1.6 + 1.3), aNoise3(q * sc * 1.6 + 6.2), aNoise3(q * sc * 1.6 - 5.1)) - 0.5) * 0.35;
        float e = orEdge(wq) / sc;
        // (not every wall between cells is cracked: where the noise is under the mark it is whole, and the more so
        // toward the edge of where they run: so the cracks branch, and end)
        float t0 = mix(0.74, 0.4, where);
        float on = smoothstep(t0, t0 + 0.08, aNoise3(q * sc * 0.38 + 9.0));
        float w = wid * (0.45 + 0.55 * where) * on * (0.5 + aNoise3(q * sc * 2.1 + 3.0));
        float core = skFill(e - w, px) * step(0.00001, w);
        // (too thin to be seen whole from afar: then a faint line where it is, so that it still reads)
        core = max(core, clamp(w / px, 0.0, 1.0) * 0.6 * (1.0 - smoothstep(0.0, px * 1.5, e)));
        float border = skFill(e - w * 2.2 - px * 0.4, px) * on;
        float halo = exp(-e / (wid * 2.5)) * on * where;
        return vec3(core, border, halo);
      }
      ` + s.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = directionalLights[0].direction;')
      .replace('#include <opaque_fragment>', /* glsl */ `
  float kind = vInfo.x, ao = vInfo.y, hgt = vInfo.z, extra = vInfo.w;
  float n1 = aNoise3(vRest * 31.0), n2 = aNoise3(vRest * 73.0 + 7.0), n3 = aNoise3(vRest * 9.0 - 3.0);
  // (how big a pixel is, on him as he stood: every hard edge drawn below is smoothed over this much)
  float px = max(length(fwidth(vRest)) * 0.6, 1e-5);
  vec3 rdx = dFdx(vRest), rdy = dFdy(vRest); float rpx = max(max(length(rdx), length(rdy)), 1e-6);
  vec3 ember = ${glsl3(EMBER)};
  // (going: from his edges and his feet, into ash)
  float gone = uGone * 1.3 - (n3 * 0.5 + n1 * 0.3 + (1.0 - hgt) * 0.3);
  if (gone > 0.0) discard;
  // (coming: gathered out of ash, grain by grain, his middle first and his hands and crown last, a ragged edge of
  // embers where he is still being made)
  float formE = 9.0;
  if (uEnter < 1.0) {
    float rad = length(vRest.xz) / 0.9, gr = aNoise3(vRest * 140.0);
    formE = uEnter * 1.3 - (0.4 * n1 + 0.15 * n3 + 0.2 * gr + 0.25 * rad + 0.12 * abs(hgt - 0.65));
    if (formE < 0.0) discard;
  }
  // (lit: from his heart outward, a front of white fire running through him; what it has not reached is soot)
  float ignD = length(vRest - vec3(0.0, 1.42, 0.05)), ignF = uIgnite * 1.55, ignK = uIgnite >= 1.0 ? 1.0 : 1.0 - smoothstep(ignF - 0.07, ignF, ignD + (n1 - 0.5) * 0.08);
  // the cuts (cut()): each a plane through a slash, as he stood. On his skin a gash along where it crosses him, as wide
  // as it is deep, charred dark with embers along its edge, brightest when fresh; a pale seam as it closes. Through
  // cloth, a ragged tear (not drawn).
  float isCloth = ((kind > 0.5 && kind < 1.5) || (kind > 4.5 && kind < 5.5)) ? 1.0 : 0.0;
  // (the authored body's hard parts, its horn, metal and mask, are cut as his skin is)
  float hard = ${A ? '(kind > 2.5 && kind < 3.5) || (kind > 5.5 && kind < 6.5) ? 1.0 : 0.0' : '0.0'};
  float gashK = 0.0, wetK = 0.0, seamK = 0.0, freshK = 0.0, fray = 0.0;
  for (int i = 0; i < ${NCUT}; i++) {
    vec4 A = uGashA[i], B = uGashB[i], Nc = uGashN[i];
    if (Nc.w <= 0.0) continue;
    vec3 ab = B.xyz - A.xyz; float L = max(length(ab), 1e-4); vec3 u = ab / L;
    vec3 p = vRest - A.xyz; float along = dot(p, u), off = dot(p, Nc.xyz);
    float reach = length(p - u * along - Nc.xyz * off), f = along / L;
    if (f < -0.02 || f > 1.02) continue;
    float taper = sqrt(max(sin(3.14159 * clamp(f, 0.0, 1.0)), 0.0)), rr = 0.05 + 0.22 * Nc.w;
    if (isCloth > 0.5) {
      float tw = (0.01 + 0.024 * Nc.w) * (0.35 + 0.65 * taper) + (aNoise3(vRest * 55.0 + float(i) * 3.1) - 0.5) * 0.016;
      float inReach = 1.0 - step(rr + 0.17, reach);
      if (abs(off) < tw && inReach > 0.5) discard;
      fray = max(fray, (1.0 - smoothstep(tw, tw + 0.007, abs(off))) * inReach);
      continue;
    }
    if ((kind > 0.5 && hard < 0.5) || reach > rr) continue;
    float jag = (aNoise3(vRest * 140.0 + float(i) * 7.0) - 0.5) * 0.0014;
    // (measured along his skin: where the skin runs nearly in the blade's plane, a band of the same width there would
    // spread wide over it)
    float slant = clamp(length(vec2(dot(rdx, Nc.xyz), dot(rdy, Nc.xyz))) / rpx, 0.12, 1.0);
    float dd = abs(off + jag) / slant, w = (0.0012 + 0.0058 * A.w) * taper * (1.0 - smoothstep(rr * 0.8, rr, reach));
    float g = skFill(dd - w, px) * step(0.004, A.w);
    float wet = (1.0 - smoothstep(0.0, px * 1.2 + w * 0.22, abs(dd - w))) * step(0.004, A.w);
    float fresh = exp(-max(uGashT - B.w, 0.0) * 0.35);
    float sw = (0.0009 + 0.0022 * Nc.w) * taper, closing = clamp(1.0 - A.w / Nc.w, 0.0, 1.0);
    float sm = skFill(dd - sw, px) * closing * smoothstep(0.0, 0.05, A.w);
    gashK = max(gashK, g); wetK = max(wetK, wet * (0.45 + 0.55 * fresh)); seamK = max(seamK, sm); freshK = max(freshK, fresh * g);
  }
  vec3 N = normalize(vNw); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld), L = uSun, H = normalize(L + V);
  float shade = outgoingLight.g, nl = dot(N, L), fres = pow(1.0 - abs(dot(N, V)), 3.0), sky = N.y * 0.5 + 0.5;
  vec3 a = vCol, c, glow = vec3(0.0);
  vec3 amb = mix(uSkyCol, vec3(dot(uSkyCol, vec3(0.3333))), 0.45) * (0.5 + 0.5 * sky) + vec3(0.3, 0.27, 0.22) * (1.0 - sky) * 0.55;
  #define LIT(al, sn) ((al) * (uSunCol * (sn) + amb))
  float isSkin = step(kind, 0.5);
  // (how brightly what burns in him burns: more as he means it, more as he is hurt)
  float heat = 0.75 + 1.5 * uGlow + 1.3 * clamp(uWound + uBurn * 0.8, 0.0, 1.0);
  // (a forearm off at the elbow (uSever): what is left of it a charred stump with embers at its core; as it grows back,
  // new pale flesh)
  if (kind < 0.5 && extra > 0.5 && min(uSever.x, uSever.y) < 0.999) {
    float ax = abs(vRest.x), f = -1.0, sv = 1.0;
    if (vRest.y > 1.5 && ax > 0.49) { f = (ax - 0.5) / 0.255; sv = vRest.x > 0.0 ? uSever.x : uSever.y; }
    if (f > -0.05 && sv < 0.999) {
      float k = 1.0 - sv, raw = smoothstep(0.55, 0.92, k);
      a = mix(a, vec3(0.62, 0.6, 0.58), (1.0 - raw) * k * 0.8);
      a = mix(a, vec3(0.03, 0.022, 0.02), raw);
      glow += ember * raw * (0.6 + 1.4 * (1.0 - smoothstep(0.25, 0.6, n2))) * (0.8 + 0.2 * sin(uNow * 5.0 + n1 * 6.0));
    }
  }
  if (kind < 0.5) {
    // skin: matte ash, a fine mottle in it; the fissures across it a scorched border about a burning core
    a *= (0.9 + 0.14 * n2 + 0.05 * (n1 - 0.5)) * vec3(1.1, 1.0, 0.86);
    float wrap = mix(smoothstep(-0.35, 0.75, nl), smoothstep(-0.03, 0.08, nl), 0.62) * shade;
    // (the shade on him cooler and deeper, as ash is)
    a = mix(a * vec3(0.84, 0.8, 0.78), a, wrap);
    c = LIT(a, wrap);
    c += uSunCol * pow(max(dot(N, H), 0.0), 14.0) * 0.025 * shade;
    // (and a little light from over the eye's shoulder, so that his forms read even with the sun behind him)
    c += a * vec3(0.85, 0.82, 0.8) * 0.2 * smoothstep(0.25, 0.95, dot(N, normalize(V + vec3(0.0, 0.8, 0.0))));
    if (extra > 0.5) {
      float where = ${A ? '0.0' : 'orWhere(vRest, n3 - 0.5)'};
      if (where > 0.01) {
        vec3 k1 = orCrack(vRest, 21.0, where, px, 0.0012), k2 = orCrack(vRest + 3.7, 52.0, where * smoothstep(0.4, 0.9, where), px, 0.0006);
        float core = max(k1.x, k2.x * 0.75), border = max(k1.y, k2.y * 0.6), halo = max(k1.z, k2.z * 0.4);
        c = mix(c, c * vec3(0.34, 0.29, 0.27), border * 0.8);
        float flick = 0.85 + 0.15 * sin(uNow * 2.3 + n3 * 9.0);
        glow += ember * (core * 1.2 + halo * 0.1) * heat * flick;
      }
    }
  } else if (kind < 1.5 || (kind > 4.5 && kind < 5.5)) {
    // cloth: heavy and dull, darker in its folds; the mantle lined in ember red
    if (extra > 0.5 && !gl_FrontFacing) a = ${glsl3(LINING)} * (0.6 + 0.15 * n1);
    float wrap = smoothstep(-0.2, 0.85, nl) * shade;
    c = LIT(a * (0.88 + 0.16 * n1 + 0.06 * n2), wrap);
    c += vec3(0.4, 0.38, 0.4) * smoothstep(0.55, 1.0, dot(N, normalize(V + vec3(0.0, 0.8, 0.0)))) * 0.05 + amb * fres * 0.18 * extra;
    c *= 1.0 - 0.55 * fray;
  } else if (kind < 2.5) {
    // hair: cropped close, dark, a fine bristling grain in it and a dull sheen
    a *= 0.7 + 0.5 * aNoise3(vRest * vec3(900.0, 300.0, 900.0)) + 0.25 * n2;
    float wrap = mix(smoothstep(-0.3, 0.8, nl), smoothstep(-0.05, 0.1, nl), 0.5) * shade;
    c = LIT(a, wrap) + a * uSunCol * fres * 0.3 * shade;
  } else if (kind < 3.5) {
    float lit = mix(smoothstep(-0.2, 0.75, nl), smoothstep(-0.03, 0.1, nl), 0.4) * shade;
    vec3 al = a;
    // (teeth in a shut mouth are in its dark)
    if (extra > 1.5 && extra < 2.5) al *= mix(0.1, 1.0, smoothstep(0.05, 0.6, uMouth.x));
    c = LIT(al, lit) + al * vec3(0.85, 0.8, 0.76) * 0.18 * smoothstep(0.25, 0.95, dot(N, normalize(V + vec3(0.0, 0.8, 0.0))));
    if (extra > 0.5 && extra < 1.5) {
      // his crown's horn: black glass, a hard bright shine on each face of it, and the sky in it at its edges
      c += uSunCol * pow(max(dot(N, H), 0.0), 70.0) * 0.9 * shade + uSunCol * pow(max(dot(N, H), 0.0), 12.0) * 0.08 * shade;
      c += amb * fres * 0.55;
      // (the bronze at its points faintly warm, as if the fire were in it still)
      c += ember * smoothstep(0.08, 0.2, a.r) * 0.06 * heat;
    } else if (extra > 2.5) {
      // the stone of his court: black basalt, dull, a glassy glint; fissures all over it, wide, glowing
      c += uSunCol * pow(max(dot(N, H), 0.0), 40.0) * 0.25 * shade;
      float where = 0.75 * smoothstep(0.45, 0.68, aNoise3(vRest * 0.23) + 0.2 * (1.0 - smoothstep(0.0, 0.3, hgt)));
      vec3 k1 = orCrack(vRest, 0.9, where, px, 0.014), k2 = orCrack(vRest + 7.0, 2.4, where * smoothstep(0.5, 0.9, where), px, 0.006);
      float core = max(k1.x, k2.x * 0.7), border = max(k1.y, k2.y * 0.5), halo = max(k1.z, k2.z * 0.4);
      c = mix(c, c * 0.4, border * 0.7);
      glow += ember * (core * 1.2 + halo * 0.1) * (0.7 + 1.2 * uGlow) * (0.85 + 0.15 * sin(uNow * 1.7 + n3 * 7.0 + vRest.y * 0.4));
    } else c += uSunCol * pow(max(dot(N, H), 0.0), 26.0) * 0.12 * shade * (extra > 1.5 ? 0.3 : 1.0);
  }${A ? /* glsl */ ` else if (kind > 5.5 && kind < 6.5) {
    // the mask: porcelain, ash-white, a hard cel and a hard small shine; the brightest value on him
    float lit = mix(smoothstep(-0.25, 0.7, nl), smoothstep(-0.02, 0.05, nl), 0.75) * shade;
    a *= 0.94 + 0.08 * n2;
    c = LIT(mix(a * vec3(0.62, 0.58, 0.6), a, lit), lit) + uSunCol * pow(max(dot(N, H), 0.0), 60.0) * 0.35 * shade;
    c += a * vec3(0.85, 0.82, 0.8) * 0.22 * smoothstep(0.25, 0.95, dot(N, normalize(V + vec3(0.0, 0.8, 0.0))));
  } else if (kind > 6.5 && kind < 7.5) {
    // ember: strips laid over him that his fire shows through (their burning is the fissure's, below)
    c = LIT(a * 0.5, 0.3 * shade);
  } else if (kind > 7.5 && kind < 8.5) {
    // the halo's corona: a hairline of ember round the black sun, heating as it flares, and dipping while his arm
    // warns (so that the arm is the brightest thing on him)
    c = LIT(a, 0.2 * shade);
    float fl = max(uFlare - 0.1 * uKindle, -0.1);
    glow += mix(ember, vec3(1.0, 0.8, 0.5), max(fl, 0.0)) * max(0.0, 1.0 + 1.6 * uGlow + 3.5 * fl) * (1.0 - 0.6 * uKindle) * (0.9 + 0.1 * sin(uNow * 3.0 + vRest.x * 20.0));
  }` : ''} else {
    // an eye: a dark-veined white, an iris of molten amber about a dark pupil, wet; it glows as he means it
    vec2 Pc = vec2(vRest.x > 0.0 ? 0.031 : -0.031, 1.823); float rc = 0.0118, tilt = vRest.x > 0.0 ? 0.08 : -0.08;
    float rr = distance(vRest.xy, Pc) / rc, aw = px / rc;
    vec3 sclera = vec3(0.62, 0.58, 0.52), iris = vec3(1.0, 0.5, 0.08), pupil = vec3(0.02, 0.008, 0.004);
    float irisK = skFill(rr - 0.58, aw), pupilK = skFill(rr - 0.2, aw);
    vec3 eye = mix(sclera, iris * (0.55 + 0.6 * smoothstep(0.15, 0.55, rr)), irisK);
    eye = mix(eye, vec3(0.25, 0.06, 0.0), irisK * smoothstep(0.46, 0.58, rr));
    eye = mix(eye, pupil, pupilK);
    // (he looks out from under heavy lids: drawn on the ball itself, a dark line at their edge)
    vec2 v = (vRest.xy - Pc) / rc; float ca = cos(tilt), sa = sin(tilt), ea = v.x * ca + v.y * sa, eb = -v.x * sa + v.y * ca, w2 = max(1.0 - ea * ea * 0.9, 0.0);
    float top = 0.42 * pow(w2, 0.7) - 0.05, bot = -0.36 * pow(w2, 0.8);
    float lid = max(skFill(top - eb, aw), skFill(eb - bot, aw));
    float lash = skFill(abs(eb - top) - 0.07, aw) + skFill(abs(eb - bot) - 0.03, aw) * 0.6;
    c = eye * (uSunCol * smoothstep(-0.2, 0.7, nl) * shade + amb) + uSunCol * pow(max(dot(N, H), 0.0), 90.0) * shade * 0.7 * (1.0 - lid);
    glow += iris * irisK * (1.0 - pupilK) * (0.3 + 0.75 * uGlow) * (1.0 - lid) * smoothstep(0.85, 1.0, uIgnite);
    c = mix(c, LIT(${glsl3(SKIN)} * 0.75, 0.5 * shade), lid);
    c = mix(c, vec3(0.03, 0.02, 0.025), min(lash, 1.0));
  }
  ${A ? /* glsl */ `
  // the painted fissures (any part of him): R burns at rest, scorched dark about it; G is the warning, dark at rest,
  // going ember to white-gold and near four times as bright as it kindles; B is the phase cue, lit with his phase (or
  // a cue of the moment), out otherwise
  {
    float kin = uKindle * vFis.g, flk = 0.85 + 0.15 * sin(uNow * 2.3 + n3 * 9.0 + vRest.y * 7.0);
    c = mix(c, c * vec3(0.3, 0.25, 0.22), clamp(max(vFis.r, vFis.g) * 1.5, 0.0, 1.0) * 0.8);
    glow += mix(ember, vec3(1.0, 0.82, 0.54), smoothstep(0.15, 0.8, kin)) * (vFis.r + vFis.g * uKindle * 3.7) * heat * flk;
    glow += vec3(1.0, 0.5, 0.1) * vFis.b * (0.04 + 3.0 * max(uPhase, uEyeCue)) * flk;
    // (and a cool rim on what is hard and on cloth, as the design's toon has)
    c += vec3(0.3, 0.38, 0.5) * pow(fres, 2.0) * 0.1 * shade * step(0.5, kind) * step(kind, 6.5);
  }` : ''}
  c *= mix(mix(vec3(0.6, 0.57, 0.58), vec3(0.7, 0.68, 0.68), isSkin), vec3(1.0), ao);
  // (line: dark where his forms fold hard into one another, and round his edge)
  float crease = (1.0 - smoothstep(0.34, 0.5, ao)) * step(kind, 2.5), contour = smoothstep(0.88, 0.975, 1.0 - abs(dot(N, V))) * max(step(kind, 3.5), ${A ? 'step(5.5, kind) * step(kind, 6.5)' : '0.0'}) * (1.0 - step(2.5, extra) * step(2.5, kind) * step(kind, 3.5));
  c *= 1.0 - 0.55 * max(crease, contour);
  c += a * uSunCol * fres * 0.07 * shade * isSkin + vec3(0.45, 0.44, 0.46) * fres * 0.05;
  c += a * lamps(vWorld) * (0.35 + 0.65 * max(dot(N, normalize(uLamp[1].xyz - vWorld)), 0.0));
  // the cuts, on his skin: charred dark, embers along the edge, a pale seam as each closes
  c = mix(c, mix(vec3(0.05, 0.025, 0.02), vec3(0.2, 0.05, 0.015), freshK) * (0.7 + 0.3 * shade), gashK);
  glow += ember * wetK * 0.85 * (0.9 + 1.3 * freshK) + ember * gashK * freshK * 0.4;
  c = mix(c, vec3(0.78, 0.76, 0.73) * (uSunCol * 0.55 * (0.4 + 0.6 * shade) + amb * 0.9), seamK * 0.6);
  // what is done to him
  float skin = max(isSkin, hard);
  // charred
  float burn = (1.0 - smoothstep(uBurn * 1.25 - 0.2, uBurn * 1.25, n3 * 0.7 + n1 * 0.3)) * step(0.01, uBurn);
  c = mix(c, vec3(0.05, 0.035, 0.03) + vec3(1.4, 0.45, 0.08) * pow(max(n2 - 0.55, 0.0) * 2.2, 2.0) * min(uBurn * 1.6, 1.0), burn * 0.9 * step(kind, 2.5));
  // cut all over: dark seams with embers in them, and his healing's light in them as they close
  float seam = abs(aNoise3(vRest * vec3(6.0, 17.0, 6.0) + 11.0) + (n1 - 0.5) * 0.28 - 0.5);
  float cut = (1.0 - smoothstep(0.0, 0.03, seam)) * smoothstep(0.38, 0.62, n3) * min(uWound * 1.5, 1.0) * skin;
  c = mix(c, vec3(0.06, 0.02, 0.015), cut * 0.9);
  glow += ember * cut * (1.0 - smoothstep(0.0, 0.012, seam)) * 0.8;
  c += vec3(1.8, 1.35, 0.8) * cut * uHeal * (0.6 + 0.4 * sin(uNow * 9.0 + vRest.y * 60.0));
  // a great gash across his chest, from his right shoulder to his left hip, as he stood
  if (uScar.w > 0.001) {
    float dd = dot(vRest - vec3(0.0, 1.3, 0.0), normalize(uScar.xyz));
    float gash = (1.0 - smoothstep(0.004, 0.006 + 0.012 * uScar.w, abs(dd) + (n2 - 0.5) * 0.006)) * step(kind, 3.5);
    c = mix(c, vec3(0.05, 0.015, 0.01) + vec3(2.0, 0.5, 0.1) * (1.0 - smoothstep(0.0, 0.004, abs(dd))) * uScar.w, gash);
    c += vec3(1.8, 1.35, 0.8) * gash * uHeal * 0.5;
  }
  // unlit yet: soot, dull; the fissures dark seams in it; the front, white
  if (ignK < 1.0) {
    vec3 soot = vec3(0.055, 0.05, 0.05) * (0.6 + 0.5 * n2) * (uSunCol * 0.5 * shade + amb * 0.9 + 0.08);
    c = mix(soot, c, ignK); glow *= ignK;
    float band = exp(-pow((ignD - ignF) / 0.035, 2.0)) * step(0.001, uIgnite);
    glow += vec3(3.2, 1.7, 0.7) * band * (0.6 + 0.6 * n2) * step(kind, 1.5);
  }
  if (formE < 0.06) { c = mix(vec3(0.03, 0.025, 0.025), c, smoothstep(0.0, 0.06, formE)); glow += vec3(2.4, 0.7, 0.15) * (1.0 - smoothstep(0.0, 0.035, formE)) * smoothstep(0.5, 0.9, aNoise3(vRest * 90.0)); }
  // under his eclipse the only light from behind him is the corona's: a thin hot line round his edge where he stands
  // against it (and his own ember, a little, round the rest of it), so that he stands out of the dark
  if (uRim > 0.001) {
    float back = smoothstep(-0.2, 0.6, dot(-V, uSun)), edge = pow(fres, 1.6);
    c += mix(vec3(1.0, 0.55, 0.25), vec3(1.0, 0.82, 0.6), back) * edge * (0.12 + 0.75 * back * smoothstep(-0.1, 0.4, dot(N, uSun))) * uRim * (0.4 + 0.6 * ignK) * step(kind, 3.5);
  }
  c += glow;
  // his domain wrapped about him: a dark sheen that eats the light at his edges, embers at its rim
  float da = uDA * (0.55 + 0.45 * aNoise3(vRest * 14.0 + vec3(0.0, uNow * 2.5, 0.0)));
  c = mix(c, vec3(0.03, 0.015, 0.01), da * fres * 0.9);
  c += vec3(1.0, 0.36, 0.08) * da * pow(fres, 2.0) * 0.8;
  // the pressure of him: an ember glow that climbs up his skin when he means it
  c += vec3(1.0, 0.32, 0.06) * uPress * smoothstep(uPress * 1.1 - 0.2, uPress * 1.1, 1.0 - hgt + n1 * 0.15) * (0.3 + fres) * 0.6;
  // going: the edge of what is left is embers
  c += vec3(2.2, 0.5, 0.12) * smoothstep(-0.07, 0.0, gone) * step(0.001, uGone) * 2.0;
  if (uEnter < 1.0) c += vec3(2.0, 0.5, 0.12) * (1.0 - smoothstep(0.0, 0.03, abs(hgt - (1.0 - uEnter * 1.15 + n1 * 0.08))));
  c = mix(c, vec3(1.0, 0.96, 0.92), uHit * 0.6);
  // (under the feel director what burns in him takes itself out of the alpha: kept in its colours, feel/protect.js)
  gl_FragColor = vec4(air(c, vWorld), 1.0 - uProt * clamp(dot(glow, vec3(0.6, 0.3, 0.1)) * 2.5, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => (A ? 'king-model' : cloth ? 'king-cloth' : 'king');
  return m;
}

/**
 * He is stood up from his shape (buildGeometry's, made here if it is not given). What is returned (`api`):
 *
 *   pose(p)          stands him (see below) a frame at a time.
 *   cut(a, b, depth) a slash: `a`, `b` points in the world (THREE.Vector3) on or through him, the line the blade ran;
 *                    `depth` 0..1 (a scratch .. a cut to the bone; it sets how wide the gash is, and how far round him it
 *                    goes). Each is carried back to where it was on him as he stood (by the bone nearest it), so it
 *                    stays on him however he moves; the gash is drawn where the plane of the blade (the line, and the
 *                    way into him) crosses his skin, tapering at its ends; cloth it crosses is torn there. The last 12
 *                    are kept (the oldest goes). Returns the cut's record ({ a, b, depth, depth0, born, n }, as he stood).
 *   healCuts(k)      his healing closing them: every cut's depth times `k` (0..1: 0 closes all at once; e.g.
 *                    healCuts(Math.exp(-dt * 2)) a frame). As one closes, a pale seam shows where it was, gone when it
 *                    has closed; the cloth stays torn.
 *   clearCuts()      all gone, cloth whole again.
 *   cuts             the cuts' records (read them; change them through the calls above).
 *   sever            { LFore, RFore }: how much of each forearm there is (1 whole; next to nothing: cut off at the
 *                    elbow; between: growing back). Read in pose(); any other key in it is let be. (`fore2`: kept for
 *                    old callers; reads 1, and what is written to it is let go.)
 *   at(name, out), on(name, p, out), bones, bindInv, own (the uniforms; see material), root, rig, mesh, triangles,
 *   tall, bakeMs (how long his shape took to make, ms).
 *
 * His authored body (king-model.js loadModel's `data`, with `data.model`) is stood up here the same way: its skin on the
 * same bones, posed by the same pose(), cut, healed and burnt by the same uniforms; besides, `model`, the bones it
 * appends after his (Halo, the tails of his mantle and tabard) moved by `secondary` after each pose (in clothStep), and
 *   cue(name)        what he is doing that his body shows of itself (the Verdict's events: the forearm's warning, the
 *                    eye, the halo's flare); nothing on the procedural body.
 */
export function createBody({ air, data = buildGeometry(), ground = null, thrift = () => false }) {
  const M = data.model ?? null;
  const geo = new THREE.BufferGeometry();
  for (const [n, size] of [['position', 3], ['normal', 3], ['aCol', 3], ['aInfo', 4], ['skinIndex', 4], ['skinWeight', 4], ['aFis', 3]]) if (data.skin[n]) geo.setAttribute(n, new THREE.BufferAttribute(data.skin[n], size));
  geo.setIndex(new THREE.BufferAttribute(data.skin.index, 1));
  // (an authored body's shape keys: morph targets, offsets in rig units)
  const morphs = Object.entries(data.skin.morph ?? {});
  if (morphs.length) { geo.morphAttributes.position = morphs.map(([k, a]) => Object.assign(new THREE.BufferAttribute(a, 3), { name: k })); geo.morphTargetsRelative = true; }
  geo.computeBoundingSphere();
  const own = {
    uHit: { value: 0 }, uBurn: { value: 0 }, uWound: { value: 0 }, uHeal: { value: 0 }, uScar: { value: new THREE.Vector4(0.7, -0.7, 0.15, 0) },
    uDA: { value: 0 }, uPress: { value: 0 }, uGone: { value: 0 }, uGlow: { value: 0.3 }, uArm2: { value: 0 }, uEnter: { value: 1 }, uIgnite: { value: 1 }, uRim: { value: 0 },
  };
  const mat = material(air, own, { authored: !!M });
  // (his bones; an authored body's appended ones after them, so that none of his moves its place)
  const NAMES = [...ORDER, ...(M?.bones ?? []).map((b) => b.name)], IX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  const REST2 = { ...REST, ...Object.fromEntries((M?.bones ?? []).map((b) => [b.name, b.rest])) }, PARENT2 = { ...PARENT, ...Object.fromEntries((M?.bones ?? []).map((b) => [b.name, b.parent])) };
  const bones = NAMES.map((name) => { const b = new THREE.Bone(); b.name = name; return b; });
  NAMES.forEach((name, i) => { const p = PARENT2[name]; if (p) { bones[IX[p]].add(bones[i]); bones[i].position.copy(REST2[name]).sub(REST2[p]); } else bones[i].position.copy(REST2[name]); });
  const B = Object.fromEntries(NAMES.map((n, i) => [n, bones[i]]));
  const rig = new THREE.Group(); rig.add(bones[0]);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  rig.add(mesh);
  rig.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  const root = new THREE.Group();
  root.add(rig); rig.scale.setScalar(SCALE);
  root.visible = false;

  const rest = bones.map((b) => b.quaternion.clone());
  const restPos = bones.map((b) => b.position.clone());
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), pq = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const a = v3(), b = v3(), c = v3(), T = v3(), S = v3(), E = v3(), dir = v3(), pole = v3(), tgt = v3(), bendW = v3();
  const turnLocal = (bone, deg) => { if (!deg) return; e.set((deg[0] ?? 0) * D2R, (deg[1] ?? 0) * D2R, (deg[2] ?? 0) * D2R, 'YXZ'); bone.quaternion.multiply(q.setFromEuler(e)); };
  const aim = (bone, child, target) => {
    bone.getWorldPosition(a); child.getWorldPosition(b);
    const from = b.sub(a).normalize(), to = c.copy(target).sub(a);
    if (to.lengthSq() < 1e-10) return;
    to.normalize();
    q.setFromUnitVectors(from, to);
    bone.parent.getWorldQuaternion(pq); bone.getWorldQuaternion(q2);
    bone.quaternion.copy(pq.invert().multiply(q.multiply(q2)));
    bone.updateMatrixWorld(true);
  };
  const reach = (upper, lower, end, target, bend, L1, L2b) => {
    upper.getWorldPosition(S);
    dir.copy(target).sub(S);
    const d = clamp(dir.length(), Math.abs(L1 - L2b) + 1e-3, (L1 + L2b) * 0.999);
    dir.normalize();
    const cosA = clamp((L1 * L1 + d * d - L2b * L2b) / (2 * L1 * d), -1, 1);
    pole.copy(bend).addScaledVector(dir, -bend.dot(dir));
    if (pole.lengthSq() < 1e-8) pole.set(0, 0, 1).addScaledVector(dir, -dir.z);
    pole.normalize();
    E.copy(S).addScaledVector(dir, L1 * cosA).addScaledVector(pole, L1 * Math.sqrt(1 - cosA * cosA));
    aim(upper, lower, E);
    aim(lower, end, T.copy(S).addScaledVector(dir, d));
  };
  const toWorld = (p, out) => out.set(p[0], p[1], p[2]).applyMatrix4(rig.matrixWorld);
  const wayWorld = (p, out) => out.set(p[0], p[1], p[2]).transformDirection(rig.matrixWorld);
  const footQ = new THREE.Quaternion();
  const ARMSET = [['armL', 'L'], ['armR', 'R']];
  const SEVER = [['LFore', 'x'], ['RFore', 'y']];

  // ---- the cuts: kept as he stood, in a ring of NCUT ----
  const t0 = performance.now(), clock = () => (performance.now() - t0) / 1000;
  own.uGashA.value.forEach((v) => v.set(0, 0, 0, 0)); own.uGashB.value.forEach((v) => v.set(0, 0, 0, 0)); own.uGashN.value.forEach((v) => v.set(0, 0, 0, 0));
  const cuts = [];
  let nextCut = 0;
  const inv = new THREE.Matrix4(), wa = v3(), wb = v3(), segP = v3();
  /** A point in the world now, carried back to where it was on him as he stood (by the bone nearest it). */
  const toRest = (w, out = v3()) => {
    let best = 'Chest', bd = Infinity;
    for (const [bn, cn] of LIVE) {
      // (not a forearm that is not there, nor what hangs from it)
      const sv = bn.startsWith('LFore') || bn.startsWith('LHand') ? api.sever.LFore : bn.startsWith('RFore') || bn.startsWith('RHand') ? api.sever.RFore : 1;
      if ((sv ?? 1) < 0.5) continue;
      B[bn].getWorldPosition(wa); B[cn].getWorldPosition(wb);
      const d = distToSeg(w, wa, wb);
      if (d < bd) { bd = d; best = bn; }
    }
    return out.copy(w).applyMatrix4(inv.copy(B[best].matrixWorld).invert()).add(REST[best]);
  };
  const writeCut = (i) => {
    const k = cuts[i], A = own.uGashA.value[i], Bv = own.uGashB.value[i], Nv = own.uGashN.value[i];
    if (!k) { A.set(0, 0, 0, 0); Bv.set(0, 0, 0, 0); Nv.set(0, 0, 0, 0); return; }
    A.set(k.a.x, k.a.y, k.a.z, k.depth); Bv.set(k.b.x, k.b.y, k.b.z, k.born); Nv.set(k.n.x, k.n.y, k.n.z, k.depth0);
  };

  const api = {
    root, rig, mesh, bones: B, own, triangles: geo.index.count / 3, bakeMs: data.ms ?? null,
    tall: TALL,
    /** How much of each forearm there is: 1 whole, next to nothing cut off at the elbow, between growing back. */
    sever: { LFore: 1, RFore: 1 },
    /** (for old callers: he has no second pair of arms; it reads whole, and is not kept) */
    get fore2() { return 1; },
    set fore2(v) { void v; },
    cuts,
    /**
     * Stands him. `at` the ground under him, `yaw` the way he faces; `hips` [x, y, z] (units) and `hipTurn`, `spine`,
     * `chest`, `upper`, `neck`, `head` [pitch, yaw, roll] (degrees); his arms, `armL`, `armR`, each { at: [x, y, z] in
     * units as he faces, bend, clav, hand } (anything else given for arms, as `armL2`, is let be); `legL`, `legR`
     * { at: a point in the world for the ankle, bend, pitch }. And his face: `jaw` 0 (shut, the sneer) .. 1 (open on his
     * teeth: a snarl, a laugh); `brow` -1 (raised: amused) .. 0 .. 1 (drawn down: in earnest). Each left out is 0. How
     * much of each forearm there is comes from `sever`.
     */
    pose(p) {
      root.position.set(p.at.x, p.at.y, p.at.z); root.rotation.set(0, p.yaw, 0);
      for (let i = 0; i < bones.length; i++) { bones[i].quaternion.copy(rest[i]); bones[i].scale.setScalar(1); }
      B.Hips.position.set(REST.Hips.x + (p.hips?.[0] ?? 0), REST.Hips.y + (p.hips?.[1] ?? 0), REST.Hips.z + (p.hips?.[2] ?? 0));
      turnLocal(B.Hips, p.hipTurn); turnLocal(B.Spine, p.spine); turnLocal(B.Chest, p.chest); turnLocal(B.Upper, p.upper); turnLocal(B.Neck, p.neck); turnLocal(B.Head, p.head);
      // (his face: the jaw turned down on its hinge and a little forward; the brow)
      const jaw = clamp(p.jaw ?? 0, 0, 1), brow = clamp(p.brow ?? 0, -1, 1);
      B.Jaw.position.copy(restPos[INDEX.Jaw]).add(T.set(0, -0.002 * jaw, 0.005 * jaw));
      turnLocal(B.Jaw, [12 * jaw, 0, 0]);
      B.Brow.position.copy(restPos[INDEX.Brow]).add(T.set(0, -0.0034 * brow, 0.0012 * Math.max(0, brow)));
      own.uMouth.value.set(jaw, 0);
      for (const [k, S2] of ARMSET) turnLocal(B[`${S2}Clav`], p[k]?.clav);
      root.updateMatrixWorld(true);
      for (const [k, S2] of ARMSET) {
        const arm = p[k];
        if (!arm) continue;
        // (with `p.carried`, a hand's place is given as he stood, and carried by his chest wherever his chest has gone:
        // bent over, crouched, turned, the hands stay where they were to him)
        const by = p.carried ? B.Upper : null;
        const at = by ? tgt.set(arm.at[0], arm.at[1], arm.at[2]).applyMatrix4(api.bindInv[by.name]).applyMatrix4(by.matrixWorld) : toWorld(arm.at, tgt);
        const bw = by ? bendW.set(...(arm.bend ?? [0, -0.3, -1])).transformDirection(by.matrixWorld) : wayWorld(arm.bend ?? [0, -0.3, -1], bendW);
        reach(B[`${S2}Arm`], B[`${S2}Fore`], B[`${S2}Hand`], at, bw, LIMB.arm * SCALE, LIMB.fore * SCALE);
        if (arm.hand) { turnLocal(B[`${S2}Hand`], arm.hand); B[`${S2}Hand`].updateMatrixWorld(true); }
      }
      for (const [S2, leg] of [['L', p.legL], ['R', p.legR]]) {
        if (!leg) continue;
        reach(B[S2 + 'UpLeg'], B[S2 + 'Leg'], B[S2 + 'Foot'], leg.at, wayWorld(leg.bend ?? [0, 0, 1], bendW), LIMB.thigh * SCALE, LIMB.shin * SCALE);
        const foot = B[S2 + 'Foot'];
        foot.parent.getWorldQuaternion(pq);
        footQ.setFromEuler(e.set((leg.pitch ?? 0) * D2R, (p.yaw ?? 0) + (leg.yaw ?? 0), 0, 'YXZ'));
        foot.quaternion.copy(pq.invert().multiply(footQ));
        foot.updateMatrixWorld(true);
      }
      // (an authored clip over all of it, king-clips.js: each bone turned toward the clip's by p.fk.w, the hips shifted
      // with it; what the procedural pose did is the floor it rises from and returns to)
      if (p.fk && p.fk.w > 0) {
        const w = clamp(p.fk.w, 0, 1);
        for (const name in p.fk.q) { const b = B[name]; if (b && name !== 'Root') b.quaternion.slerp(p.fk.q[name], w); }
        const h = p.fk.hips;
        if (h) B.Hips.position.set(B.Hips.position.x + (REST.Hips.x + h[0] - B.Hips.position.x) * w, B.Hips.position.y + (REST.Hips.y + h[1] - B.Hips.position.y) * w, B.Hips.position.z + (REST.Hips.z + h[2] - B.Hips.position.z) * w);
        root.updateMatrixWorld(true);
      }
      // (a forearm that is not all there: drawn in toward the elbow, its hand with it)
      for (const [name, ch] of SEVER) {
        const v = clamp(api.sever[name] ?? 1, 0, 1);
        own.uSever.value[ch] = v;
        if (v < 1) { B[name].scale.setScalar(Math.max(0.02, v)); B[name].updateMatrixWorld(true); }
      }
      own.uGashT.value = clock();
    },
    at(name, out = v3()) { return B[name].getWorldPosition(out); },
    /** A point of him as he stood (units), carried by one bone, in the world now. */
    on(name, p, out = v3()) { return out.copy(p).applyMatrix4(api.bindInv[name]).applyMatrix4(B[name].matrixWorld); },
    bindInv: {},
    /** A slash through him (see above): `a`, `b` in the world, `depth` 0..1. */
    cut(aW, bW, depth = 0.5) {
      root.updateMatrixWorld(true);
      const A = toRest(aW), Bp = toRest(bW), d = clamp(depth, 0, 1);
      // (the way into him: from the middle of the slash to the nearest bone, as he stood)
      const mid = A.clone().add(Bp).multiplyScalar(0.5);
      let bd = Infinity;
      for (const [bn, cn] of LIVE) {
        const ab = v3().subVectors(REST[cn], REST[bn]), t = clamp(v3().subVectors(mid, REST[bn]).dot(ab) / ab.lengthSq(), 0, 1), pt = REST[bn].clone().addScaledVector(ab, t), dd = pt.distanceTo(mid);
        if (dd < bd) { bd = dd; segP.copy(pt); }
      }
      const into = segP.clone().sub(mid);
      if (into.lengthSq() < 1e-8) into.set(0, 0, -1);
      into.normalize();
      // (a stab, or a slash too short to have a way: laid across, square to the way in)
      let along = Bp.clone().sub(A);
      if (along.length() < 0.01) {
        along = v3(0, 1, 0).cross(into); if (along.lengthSq() < 1e-6) along.set(1, 0, 0);
        along.normalize().multiplyScalar(0.03); A.copy(mid).sub(along); Bp.copy(mid).add(along);
      }
      const n = along.clone().cross(into);
      if (n.lengthSq() < 1e-10) n.set(0, 0, 1).cross(along);
      n.normalize();
      const k = { a: A, b: Bp, depth: d, depth0: d, born: clock(), n };
      const i = nextCut; nextCut = (nextCut + 1) % NCUT;
      cuts[i] = k; writeCut(i);
      return k;
    },
    /** His healing: every cut's depth times `k` (0..1). */
    healCuts(k = 0.5) {
      const f = clamp(k, 0, 1);
      for (let i = 0; i < NCUT; i++) { const c2 = cuts[i]; if (!c2) continue; c2.depth = c2.depth * f < 0.004 ? 0 : c2.depth * f; writeCut(i); }
    },
    /** One cut (as `cut` returned it) drawn at fraction `f` of the depth it was made with (condition.js owns `f`). */
    setCut(k, f) {
      const i = cuts.indexOf(k); if (i < 0) return;
      const d = k.depth0 * clamp(f, 0, 1); k.depth = d < 0.004 ? 0 : d; writeCut(i);
    },
    /** All cuts gone, and his clothes whole again. */
    clearCuts() { for (let i = 0; i < NCUT; i++) { cuts[i] = undefined; writeCut(i); } cuts.length = 0; nextCut = 0; },
  };
  for (const name of NAMES) api.bindInv[name] = new THREE.Matrix4().makeTranslation(-REST2[name].x, -REST2[name].y, -REST2[name].z);
  // his mantle, as cloth (king-cloth.js): drawn in the world, not under his rig; shown when he is
  api.cloth = null;
  if (data.cloth?.rows) {
    try {
      api.cloth = createCloth({ data: data.cloth, bones, REST, ORDER, scale: SCALE, material: material(air, own, { cloth: true }), ground, thrift });
      root.add(api.cloth.mesh);
      // (its points are in the world: whatever carries the root, it is drawn where it is)
      api.cloth.mesh.onBeforeRender = () => { api.cloth.mesh.matrixWorld.identity(); };
      api.cloth.mesh.matrixWorldAutoUpdate = false;
    } catch (e) { console.warn('his mantle could not be made cloth:', e?.message ?? e); api.cloth = null; }
  }
  // an authored body's own motion (king-model.js): the halo, the tails, the cues
  api.model = M;
  api.groundAt = ground;
  api.thrift = thrift;
  api.secondary = M?.secondary ? M.secondary(api) : null;
  api.cue = (name, d) => api.secondary?.cue(name, d);
  /** A frame of his mantle (or an authored body's tails and halo), after pose(): `dt` (0 holds it), the wind { x, z, k }. */
  api.clothStep = (dt, wind) => { if (api.cloth && root.visible) api.cloth.step(dt, wind); api.secondary?.step(dt, wind); };
  // (so that what looks at the scene, the tools, can find him by his mesh)
  mesh.userData.body = api;
  return api;
}

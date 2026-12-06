// Earth's dragons: what breaks out of each of Earth's circles in a fight with the boss (earth.js, `dragons`).
//
// A dragon of living wood, all of one wood: its body a rope of trunks twisted about each other, thick where it
// comes out of the ground and slender at the neck; its head the same rope run on to a point, long and narrow, the
// strands over its brow lifting off behind as antlers like bare branches swept back; roots for whiskers and a
// beard. It is not an animal that flies: it GROWS, out of the circle and after its mark, and what it has grown
// stands where it was grown (its body is the way its head went). When it has bitten it dies as wood: the rope
// bursts apart, trunk by trunk, from the head back to the ground; its timbers fall, land, lie, and sink away.
//
// Nothing here is of the physics: it is drawn, and that is all. Its body is laid ring by ring as the head goes
// (only its newest lengths are written each frame); how thick it is along itself, and all of its falling, are the
// vertex shader's (where each timber lands is worked out once, as it dies).
import * as THREE from 'three';

/** The rope: how many trunks, how finely each is drawn round; how far apart its rings are (m), how many to a
 *  timber (what falls as one piece), how many timbers long at most; how thick it is (m); how long one turn of its
 *  twist is (m); where each trunk's middle is from the rope's, and how thick each is (of its thickness). */
const K = 5, M = 10, DS = 0.5, PL = 5, PIECES = 60, RINGS = PL * PIECES, R = 1.05, PITCH = 8, SB = 0.58, SA = 0.55;
/** One timber: its rings' points, its two broken ends; one length of the rope is a timber of each trunk. */
const RIM = M + 1, PV = (PL + 1) * RIM + 2 * (RIM + 1), PI = PL * M * 6 + 2 * M * 3, LV = K * PV, LI = K * PI, LENGTHS = PIECES + 1;
/** Where each trunk's timbers end (rings on from the others'), so that the rope does not break straight across. */
const OFFS = [0, 2, 4, 1, 3];
/** Round one trunk: its points, close on the side that shows and few on the side that lies inside the rope. */
const ROUND = [-180, -115, -75, -50, -25, 0, 25, 50, 75, 115, 180].map((d) => { const f = d * Math.PI / 180; return { c: Math.cos(f), s: Math.sin(f), u: 0.5 + 0.44 * Math.max(-1, Math.min(1, f / 1.36)) }; });
/** How big the head is made; how far behind the point of the snout the head's own middle is, and the neck's end (m). */
/** The snout is drawn long, and then shortened: all of the head before its eyes, to so much of its length. */
const SHORT = 0.52, SQZ = (z) => (z <= 0.6 ? z : 0.6 + (z - 0.6) * SHORT);
const HEAD = 1.5, SNOUT = SQZ(4.5) * HEAD, NECK = SNOUT + 2.3 * HEAD;
/** Its death: how hard its timbers fall (m/s²); how long the breaking takes to pass one ring (s); how long a
 *  timber lies at least, and how much longer at most, before it sinks; how long sinking takes (s). */
const G = 15, WAVE = 0.0045, LIES = 0.7, LIES_MORE = 0.9, SINKS = 1.5;
const hash = (a, b, s) => { const x = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
const girth = (j, L) => { const x = Math.max(0, Math.min(1, (L - j) / 36)); return (0.78 + 0.22 * x * x * (3 - 2 * x)) * (1 + 0.55 * Math.exp(-Math.max(0, j - 12) * 0.14)); };
const UP = new THREE.Vector3(0, 1, 0);

// ---- how it is drawn ----
// Alive: `position` is the middle of its ring, `aOff` the way out from there (at a thickness of one). Dead (and
// the head always): `position` is the middle of its timber, `aOff` the way from there. aVel: how its timber is
// thrown, and when it lands (under 0: worked out here, from how high the head was). aRoll: the timber's own long
// way, and how far it rolls about it. aData: which ring, where across its trunk, its timber's own number, its tone.
const DECL = /* glsl */ `
  attribute vec3 aOff; attribute vec4 aVel; attribute vec4 aRoll; attribute vec4 aData;
  uniform float uFall; uniform float uHead; uniform vec3 uDown; uniform float uDrop; uniform float uG; uniform vec2 uPulse;
  vec3 edSpin(vec3 q, vec3 ax, float a) { return q * cos(a) + cross(ax, q) * sin(a) + ax * dot(ax, q) * (1.0 - cos(a)); }`;
// (how thick it is there: slender behind the head, broad where it comes out of the ground. Dead, each timber is
// thrown in its turn, from the head back: it tumbles end over end and rolls, and both are done as it lands, lying level.)
const BEGIN = /* glsl */ `
  float edIsHead = step(9000.0, aData.x);
  float edGirth = mix(mix(0.78, 1.0, smoothstep(0.0, 36.0, uHead - aData.x)) * (1.0 + 0.55 * exp(-max(0.0, aData.x - 12.0) * 0.14)) * (1.0 + uPulse.y * exp(-pow((aData.x - uPulse.x) / 8.0, 2.0))), 1.0, max(edIsHead, step(0.0, uFall)));
  float edLt = -1.0, edT = 1.0, edAng = 0.0, edRoll = 0.0; vec3 edAx = vec3(1.0, 0.0, 0.0);
  if (uFall >= 0.0) {
    edLt = uFall - (1.0 - edIsHead) * max(0.0, uHead - aData.x) * ${WAVE} - aData.z * 0.14;
    if (edLt > 0.0) {
      float edUp = -dot(aVel.xyz, uDown);
      edT = aVel.w > 0.0 ? aVel.w : (edUp + sqrt(edUp * edUp + 2.0 * uG * max(0.05, uDrop - dot(position, uDown)))) / uG;
      float edS = min(1.0, edLt / edT);
      vec3 edH = aRoll.xyz - uDown * dot(aRoll.xyz, uDown); float edHl = length(edH);
      edH = edHl > 0.03 ? edH / edHl : normalize(cross(uDown, vec3(0.37, 0.11, 0.92)));
      vec3 edC = cross(aRoll.xyz, edH); float edCl = length(edC);
      edAx = edCl > 0.001 ? edC / edCl : normalize(cross(aRoll.xyz, uDown));
      edAng = (acos(clamp(dot(aRoll.xyz, edH), -1.0, 1.0)) + 6.2832 * (floor(aData.z * 2.999) - 1.0)) * edS;
      edRoll = aRoll.w * (1.0 - (1.0 - edS) * (1.0 - edS));
    }
  }`;
// (thrown; landed, it hops once and slides a little, lies, and then goes down into the ground)
const PLACE = /* glsl */ `
  transformed = position + aOff * edGirth;
  if (edLt > 0.0) {
    vec3 edQ = edSpin(edSpin(aOff, aRoll.xyz, edRoll), edAx, edAng);
    float edF = min(edLt, edT), edB = edLt - edT;
    vec3 edP = position + aVel.xyz * edF + uDown * (0.5 * uG * edF * edF);
    if (edB > 0.0) {
      float edVi = max(0.0, uG * edT + dot(aVel.xyz, uDown));
      float edVb = min(0.22 * edVi, 0.22 * uG), edTb = 2.0 * edVb / uG, edBb = min(edB, edTb);
      vec3 edVh = aVel.xyz - uDown * dot(aVel.xyz, uDown);
      edP += -uDown * (edVb * edBb - 0.5 * uG * edBb * edBb) + edVh * (0.35 * edBb);
      float edK = edB - edTb - (${LIES.toFixed(2)} + ${LIES_MORE.toFixed(2)} * aData.z);
      if (edK > 0.0) edP += uDown * (1.2 * edK * edK);
    }
    transformed = edP + edQ;
  }`;
const TURN = /* glsl */ `
  if (edLt > 0.0) objectNormal = edSpin(edSpin(objectNormal, aRoll.xyz, edRoll), edAx, edAng);`;
const uniforms = (g = G) => ({ uFall: { value: -1 }, uHead: { value: 0 }, uDown: { value: new THREE.Vector3(0, -1, 0) }, uDrop: { value: 1 }, uG: { value: g }, uPulse: { value: new THREE.Vector2(0, 0) }, uFast: { value: 0 } });

function makeMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${DECL}\n  varying vec4 vData;\n  void main() {${BEGIN}\n  vData = aData;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${TURN}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${PLACE}`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec4 vData; uniform float uFast; uniform float uHead;\n  void main() {').replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      {
        // (wood: dark in the grooves between its trunks, its grain running along them; pale where a timber has broken across)
        float u = vData.y, s = vData.x, tone = vData.w, crown = 1.0 - abs(u * 2.0 - 1.0);
        float g1 = sin(u * 31.0 + 2.4 * sin(s * 0.21 + u * 5.0) + vData.z * 40.0), g2 = sin(u * 83.0 + 3.0 * sin(s * 0.11 + 1.7));
        vec3 wood = mix(vec3(0.07, 0.038, 0.02), vec3(0.34, 0.195, 0.1), smoothstep(0.0, 0.62, crown)) * (0.88 + 0.13 * g1 + 0.07 * g2);
        if (tone > 1.5) wood = vec3(0.62, 0.44, 0.26) * (0.9 + 0.1 * g1); else if (tone < 0.5) wood *= 0.28; else wood *= tone;
        diffuseColor.rgb = wood;
      }`).replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      {
        // (the lamp of this world only throws shadows: what the sky and the ground give it is put on here)
        float sky = 0.5 + 0.5 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.2, 0.16, 0.13), vec3(0.3, 0.33, 0.4), sky);
        // (going fast, its edge burns: its head most, and its newest lengths behind that)
        if (uFast > 0.0) {
          float edRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4), edNew = vData.x > 9000.0 ? 1.0 : exp(-max(0.0, uHead - vData.x) / 50.0);
          totalEmissiveRadiance += mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.9, 0.62), edRim) * edRim * uFast * edNew * 2.2;
        }
      }`);
  };
  return m;
}
/** Its shadow is thrown by the same shape (and falls with it). */
function makeDepth(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('void main() {', `${DECL}\n  void main() {${BEGIN}`).replace('#include <begin_vertex>', `#include <begin_vertex>${PLACE}`);
  };
  return m;
}

// ---- the head: made once, of a length of rope and of limbs ----
function builder() {
  const pos = [], off = [], nor = [], vel = [], rol = [], dat = [];
  let C = [0, 0, 0], W = [0, 0, 0], AX = [0, 0, 1], RL = 0, S = 0;
  const rr = () => Math.random() - 0.5, tri = (x) => 1 - Math.abs(2 * x - 1);
  const push = (q) => { pos.push(C[0], C[1], C[2]); off.push(q.p.x - C[0], q.p.y - C[1], q.p.z - C[2]); nor.push(q.n.x, q.n.y, q.n.z); vel.push(W[0], W[1], W[2], -1); rol.push(AX[0], AX[1], AX[2], RL); dat.push(1e4, q.u, S, q.tone); };
  const B = {
    /** What follows is one piece (it falls as one): about `c`, lying along `axis`. It is thrown out from the head's middle, and on the way the head was going. */
    part(c, axis) { const l = Math.hypot(...axis) || 1; C = c; AX = axis.map((v) => v / l); W = [c[0] * 1.6 + rr() * 4, 1.5 + c[1] * 0.8 + rr() * 4, 2.5 + rr() * 5]; RL = rr() * 9; S = Math.random(); },
    tri(a, b, c) { push(a); push(b); push(c); },
    quad(a, b, c, d) { for (const q of [a, b, c, b, d, c]) push(q); },
    /** A limb (a strand, a branch, a root, a tooth): smoothly through `pts`, so thick at each (`radii`). One piece. */
    limb(pts, radii, sides = 6, tone = 1, sub = 4) {
      const first = pts[0], last = pts[pts.length - 1];
      B.part(pts[Math.floor(pts.length / 2)], [last[0] - first[0], last[1] - first[1], last[2] - first[2]]);
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = (pts.length - 1) * sub, P = curve.getPoints(n);
      const t = new THREE.Vector3(), nn = new THREE.Vector3(), bb = new THREE.Vector3(), rows = [];
      for (let i = 0; i <= n; i++) {
        t.copy(P[Math.min(n, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
        if (i === 0) { nn.set(0, 1, 0); if (Math.abs(t.y) > 0.9) nn.set(1, 0, 0); }
        nn.addScaledVector(t, -nn.dot(t)).normalize(); bb.crossVectors(t, nn);
        const f = (i / n) * (radii.length - 1), i0 = Math.min(radii.length - 2, Math.floor(f)), rad = radii[i0] + (radii[i0 + 1] - radii[i0]) * (f - i0), row = [];
        for (let k = 0; k <= sides; k++) { const a = (k / sides) * Math.PI * 2, dir = nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(bb, Math.sin(a)); row.push({ p: P[i].clone().addScaledVector(dir, rad), n: dir, u: 0.3 + 0.4 * tri(k / sides), tone }); }
        rows.push(row);
        // (where it was joined on, it is broken across: seen only once it has come away)
        if (i === 0 && radii[0] > 0) { const back = t.clone().negate(), mid = { p: P[0].clone(), n: back, u: 0.5, tone: 0.8 }; for (let k = 0; k < sides; k++) B.tri(mid, { ...row[k + 1], n: back, tone: 0.8 }, { ...row[k], n: back, tone: 0.8 }); }
      }
      for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) B.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1]);
    },
    /** A length of rope along z, of so many strands: slices [z, half its breadth, how high above its middle, how low
     *  under it, its middle's height]; `twist(z)`: how far round its strands have gone there; `a0`: where the first lies. */
    rope(secs, lobes, { sub = 3, per = 4, mh = 5, twist = () => 0, a0 = Math.PI / 2, sb = 0.62, sa = 0.5 } = {}) {
      const T = [], tones = Array.from({ length: lobes }, () => 0.9 + 0.2 * Math.random()), cb = sb / (sb + sa);
      for (let i = 0; i + 1 < secs.length; i++) for (let q = 0; q < sub; q++) { const f = q / sub, e = f * f * (3 - 2 * f); T.push(secs[i].map((v, k) => (k === 0 ? v + (secs[i + 1][k] - v) * f : v + (secs[i + 1][k] - v) * e))); }
      T.push(secs[secs.length - 1]);
      const rows = T.map(([z, w, hu, hd, cy]) => Array.from({ length: lobes }, (_, q) => {
        const al = a0 + twist(z) + q * (Math.PI * 2 / lobes), mid = new THREE.Vector3(w * cb * Math.cos(al), cy + (Math.sin(al) >= 0 ? hu : hd) * cb * Math.sin(al), z), row = [];
        for (let m = 0; m <= mh; m++) {
          const f = (m / mh - 0.5) * (Math.PI * 2 / lobes), rho = (sb * Math.cos(f) + Math.sqrt(sa * sa - (sb * Math.sin(f)) ** 2)) / (sb + sa), c = Math.cos(al + f), s = Math.sin(al + f);
          const p = new THREE.Vector3(w * rho * c, cy + (s >= 0 ? hu : hd) * rho * s, z);
          row.push({ p, n: p.clone().sub(mid).normalize(), u: m / mh, tone: tones[q] });
        }
        return row;
      }));
      const cap = (i, dir) => { const n = new THREE.Vector3(0, 0, dir), mid = { p: new THREE.Vector3(0, T[i][4], T[i][0]), n, u: 0.5, tone: 2 }; for (const row of rows[i]) for (let m = 0; m < mh; m++) { const a = { ...row[m], n, u: 0.5, tone: 2 }, b = { ...row[m + 1], n, u: 0.5, tone: 2 }; if (dir > 0) B.tri(mid, a, b); else B.tri(mid, b, a); } };
      for (let i = 0; i + 1 < rows.length; i++) {
        if (i % per === 0) { const i1 = Math.min(rows.length - 1, i + per); B.part([0, T[Math.min(i1, i + 2)][4], (T[i][0] + T[i1][0]) / 2], [rr() * 0.3, rr() * 0.3, 1]); cap(i, -1); if (i1 < rows.length - 1) cap(i1, 1); }
        for (let q = 0; q < lobes; q++) for (let m = 0; m < mh; m++) B.quad(rows[i][q][m], rows[i][q][m + 1], rows[i + 1][q][m], rows[i + 1][q][m + 1]);
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3));
      g.setAttribute('aVel', new THREE.Float32BufferAttribute(vel, 4)); g.setAttribute('aRoll', new THREE.Float32BufferAttribute(rol, 4)); g.setAttribute('aData', new THREE.Float32BufferAttribute(dat, 4));
      return g;
    },
  };
  return B;
}
/** The head, from where the neck runs into it to the point of its snout, and the jaw from its hinge: [z, half breadth, above, under, middle]. */
const SKULL = [[-2.6, 0.66, 0.66, 0.64, 0], [-1.6, 0.76, 0.8, 0.66, 0.03], [-0.4, 0.76, 0.8, 0.5, 0.1], [0.6, 0.66, 0.64, 0.32, 0.08], [1.7, 0.56, 0.5, 0.24, 0.02], [2.7, 0.48, 0.42, 0.2, -0.03], [3.5, 0.45, 0.4, 0.19, -0.05], [4, 0.4, 0.36, 0.18, -0.06], [4.35, 0.27, 0.24, 0.13, -0.09], [4.5, 0.04, 0.04, 0.04, -0.12]].map(([z, ...r]) => [SQZ(z), ...r]);
const HINGE = [0, -0.22, -0.4];
const JAW = [[0, 0.62, 0.06, 0.4, 0], [1, 0.6, 0.07, 0.36, -0.05], [2, 0.52, 0.07, 0.28, -0.07], [3, 0.45, 0.07, 0.2, -0.03], [3.9, 0.4, 0.08, 0.17, 0.05], [4.45, 0.26, 0.07, 0.12, 0.13], [4.6, 0.04, 0.03, 0.03, 0.17]].map(([z, ...r]) => [SQZ(z + HINGE[2]) - HINGE[2], ...r]);
const span = (T, z) => { for (let i = 0; i + 1 < T.length; i++) if (z <= T[i + 1][0]) { const f = Math.max(0, (z - T[i][0]) / (T[i + 1][0] - T[i][0])); return T[i].map((v, k) => v + (T[i + 1][k] - v) * f); } return T[T.length - 1]; };

function makeHead() {
  const B = builder(), rnd = (a) => (Math.random() - 0.5) * 2 * a, S = (pts) => pts.map(([x, y, z]) => [x, y, SQZ(z)]);
  // the rope itself, run on to a point: its strands twisted at the neck as the body's are, and straight along the snout
  B.rope(SKULL, 5, { twist: (z) => -0.07 * Math.max(0, 2.2 - z) ** 2 });
  for (const s of [-1, 1]) {
    // the antler: a beam out of the back of the head, swept up and back (it begins inside the head, as every limb here does)
    B.limb([[s * 0.35, 0.45, 0.2], [s * 0.5, 0.85, -0.5], [s * 0.58, 1.2, -1.3], [s * 0.72, 1.8, -2.3], [s * 0.9, 2.6, -3.3], [s * 1.02, 3.4, -4.3], [s * 1.08, 4.1, -5.2], [s * 1.05, 4.7, -5.9]], [0.1, 0.22, 0.28, 0.27, 0.24, 0.2, 0.14, 0], 7);
    // its tines: branches up off the beam, some with a twig of their own
    B.limb([[s * 0.58, 1.2, -1.3], [s * 0.5, 2, -1.5], [s * 0.46, 2.8, -2], [s * 0.5, 3.5, -2.8]], [0.19, 0.16, 0.11, 0], 6);
    B.limb([[s * 0.5, 2, -1.5], [s * 0.15, 2.5, -1.7], [0, 3, -2.3]], [0.1, 0.075, 0], 5);
    B.limb([[s * 0.72, 1.8, -2.3], [s * 1.05, 2.6, -2.5], [s * 1.3, 3.4, -3.1], [s * 1.4, 4, -3.9]], [0.18, 0.15, 0.1, 0], 6);
    B.limb([[s * 1.05, 2.6, -2.5], [s * 1.5, 2.9, -2.8], [s * 1.85, 3.4, -3.5]], [0.1, 0.075, 0], 5);
    B.limb([[s * 0.9, 2.6, -3.3], [s * 0.8, 3.5, -3.6], [s * 0.7, 4.3, -4.2], [s * 0.72, 4.9, -5]], [0.16, 0.13, 0.08, 0], 6);
    B.limb([[s * 1.02, 3.4, -4.3], [s * 1.35, 3.9, -4.7], [s * 1.6, 4.5, -5.4]], [0.11, 0.08, 0], 5);
    // a lower, outer branch from behind the jaw
    B.limb([[s * 0.6, 0.2, -0.6], [s * 0.9, 0.42, -1.4], [s * 1.15, 0.8, -2.3], [s * 1.5, 1.3, -3.3], [s * 1.8, 1.8, -4.3], [s * 1.95, 2.3, -5.2]], [0.1, 0.21, 0.21, 0.18, 0.13, 0], 6);
    B.limb([[s * 1.15, 0.8, -2.3], [s * 1.55, 1.5, -2.5], [s * 1.8, 2.2, -3.1], [s * 1.9, 2.7, -3.9]], [0.14, 0.115, 0.075, 0], 5);
    B.limb([[s * 1.5, 1.3, -3.3], [s * 2, 1.5, -3.8], [s * 2.35, 1.9, -4.6]], [0.11, 0.08, 0], 5);
    // the brow, and under it the eye: a dark hollow; the nostril, another
    B.limb(S([[s * 0.42, 0.5, 1.7], [s * 0.6, 0.66, 1], [s * 0.72, 0.72, 0.3], [s * 0.74, 0.62, -0.5]]), [0, 0.12, 0.14, 0], 6);
    B.limb(S([[s * 0.62, 0.38, 1], [s * 0.75, 0.4, 0.55], [s * 0.74, 0.36, 0.1]]), [0, 0.13, 0], 6, 0.16);
    B.limb(S([[s * 0.22, 0.14, 4.25], [s * 0.3, 0.16, 4.05], [s * 0.32, 0.14, 3.9]]), [0, 0.07, 0], 5, 0.2);
    // the whisker: one long root from beside the nose, out, back and down
    B.limb(S([[s * 0.2, -0.02, 3.9], [s * 0.7, 0.05, 3.85], [s * 1.3, -0.1, 3], [s * 1.7, -0.5, 1.6], [s * 1.85, -1, 0], [s * 1.8, -1.4, -1.6], [s * 2, -1.5, -3]]), [0.05, 0.075, 0.07, 0.06, 0.045, 0.03, 0], 5);
    // the upper teeth: pale thorns, no two alike, hidden while the mouth is shut; but the foremost two are long fangs, hooked back, that lie outside the lower jaw
    const fang = (z, L, wd) => { const [, w, , hd, cy] = span(SKULL, z); B.limb([[s * w * 0.7, cy - hd * 0.35, z], [s * (w + 0.07), cy - hd - L * 0.35, z - 0.02], [s * (w + 0.04), cy - hd - L, z - 0.3 * L]], [wd, wd * 0.8, 0], 6, 2, 2); };
    fang(SQZ(3.95), 0.52, 0.085); fang(SQZ(3.0), 0.34, 0.07);
    for (let z = SQZ(1.3); z < SQZ(3.85); z += 0.13 + 0.17 * Math.random()) { const [, w, , hd, cy] = span(SKULL, z), L = 0.09 + 0.2 * Math.random(); B.limb([[s * w * 0.5, cy - hd * 0.6, z], [s * w * 0.55, cy - hd * 0.6 - L * 0.6, z - 0.02], [s * w * 0.52, cy - hd * 0.6 - L, z - 0.03 - 0.2 * L]], [0.06, 0.045, 0], 5, 2, 2); }
  }
  // a few twigs along the crown, and round where the head runs into the neck, all swept back
  for (let k = 0; k < 3; k++) { const z = -0.6 - 0.6 * k, x = (k % 2 ? 0.14 : -0.14) + rnd(0.05), top = span(SKULL, z)[4] + span(SKULL, z)[2] - 0.3, L = 0.9 + 0.8 * Math.random(); B.limb([[x, top, z], [x * 1.6, top + 0.75 + 0.25 * L, z - 0.8 * L], [x * 2.2, top + 1.05 + 0.45 * L, z - 1.9 * L]], [0.11, 0.07, 0], 5); }
  for (let k = 0; k < 5; k++) { const a = Math.PI * (-0.15 + 1.3 * (k / 4)), c = Math.cos(a), s = Math.sin(a), L = 1.6 + 1.2 * Math.random(); B.limb([[c * 0.45, 0.03 + s * 0.45, -1.7], [c * (0.9 + rnd(0.08)), 0.06 + s * 0.92, -2.2 - L * 0.5], [c * (1.08 + rnd(0.15)), s * 1.15 + rnd(0.15), -2.5 - L]], [0.12, 0.08, 0], 5); }
  return B.geometry();
}
function makeJaw() {
  const B = builder(), JZ = (z) => SQZ(z + HINGE[2]) - HINGE[2];
  B.rope(JAW, 4, { a0: Math.PI / 4 });
  for (const s of [-1, 1]) {
    // a canine forward: long, hooked back, standing outside the upper lip when the mouth is shut; and small uneven teeth behind it
    { const z = JZ(3.9), [, w, hu, , cy] = span(JAW, z), L = 0.44; B.limb([[s * w * 0.7, cy + hu - 0.1, z], [s * (w + 0.1), cy + hu + L * 0.4, z + 0.02], [s * (w + 0.08), cy + hu + L, z - 0.28 * L]], [0.08, 0.065, 0], 6, 2, 2); }
    for (let z = JZ(1.9); z < JZ(4.3); z += 0.13 + 0.17 * Math.random()) { const [, w, hu, , cy] = span(JAW, z), L = 0.08 + 0.18 * Math.random(); B.limb([[s * w * 0.48, cy + hu - 0.05, z], [s * w * 0.5, cy + hu + L * 0.6, z + 0.02], [s * w * 0.49, cy + hu + L, z - 0.03 - 0.16 * L]], [0.055, 0.04, 0], 5, 2, 2); }
  }
  // the tongue: a dark root along the floor of the mouth, its tip lifted
  B.limb([[0, 0, 0.5], [0.04, 0.1, 1.3], [-0.04, 0.12, 2], [0.02, 0.26, JZ(3.6)]], [0.17, 0.16, 0.11, 0], 6, 0.3);
  // the beard: three roots from under the chin, trailing back and down, each its own way
  for (let k = 0; k < 3; k++) { const z = JZ(4 - 0.55 * k), [, , , hd, cy] = span(JAW, z), sd = k % 2 ? 1 : -1, x = sd * 0.12, L = 2 - 0.35 * k, y = cy - hd; B.limb([[x, y + 0.1, z], [x * 1.5, y - 0.45 * L, z - 0.35 * L], [x * 2.5 + sd * 0.2, y - 0.8 * L, z - L], [x * 2 + sd * 0.35, y - 0.9 * L, z - 1.8 * L]], [0.04, 0.065, 0.04, 0], 5); }
  return B.geometry();
}

/** How the triangles of every timber are joined (the same for every dragon). */
let joined = null;
function joins() {
  if (joined) return joined;
  const idx = new Uint16Array(LENGTHS * LI); let o = 0;
  for (let t = 0; t < LENGTHS * K; t++) {
    const base = t * PV;
    for (let r = 0; r < PL; r++) for (let m = 0; m < M; m++) { const a = base + r * RIM + m, b = a + 1, c = a + RIM, d = c + 1; idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = b; idx[o++] = d; idx[o++] = c; }
    for (const end of [0, 1]) { const cap = base + (PL + 1) * RIM + end * (RIM + 1), mid = cap + RIM; for (let m = 0; m < M; m++) { const a = cap + m; idx[o++] = mid; idx[o++] = end ? a : a + 1; idx[o++] = end ? a + 1 : a; } }
  }
  return (joined = new THREE.BufferAttribute(idx, 1));
}

// ---- one dragon ----
function makeDragon(scene, headGeo, jawGeo, seed, ground) {
  const u = uniforms(), hu = uniforms(G / HEAD), mat = makeMaterial(u), headMat = makeMaterial(hu);
  const geo = new THREE.BufferGeometry(), A = {};
  for (const [name, size] of [['position', 3], ['normal', 3], ['aOff', 3], ['aVel', 4], ['aRoll', 4], ['aData', 4]]) { const a = new THREE.BufferAttribute(new Float32Array(LENGTHS * LV * size), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); A[name] = a; }
  geo.setIndex(joins()); geo.setDrawRange(0, 0);
  const body = new THREE.Mesh(geo, mat); body.customDepthMaterial = makeDepth(u); body.frustumCulled = false; body.castShadow = true; body.visible = false;
  const head = new THREE.Group(), skull = new THREE.Mesh(headGeo, headMat), jaw = new THREE.Mesh(jawGeo, headMat), headDepth = makeDepth(hu);
  jaw.position.set(...HINGE); head.add(skull, jaw); head.scale.setScalar(HEAD); head.visible = false;
  for (const m of [skull, jaw]) { m.customDepthMaterial = headDepth; m.frustumCulled = false; m.castShadow = true; }
  scene.add(body, head);
  const rings = [], spare = [], lands = [], trail = [], v0 = new THREE.Vector3(0, 1, 0), hv = new THREE.Vector3(0, 1, 0), bt = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(1, 0, 0), hup = new THREE.Vector3(1, 0, 0), bin = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), mtx = new THREE.Matrix4(), origin = new THREE.Vector3(), quat = new THREE.Quaternion();
  const newRing = () => ({ c: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3(), b: new THREE.Vector3() });
  const size = Array.from({ length: K }, (_, q) => -0.06 + 0.16 * hash(q, 1, seed)), tone = Array.from({ length: K }, (_, q) => 0.88 + 0.24 * hash(q, 5, seed));
  let busy = false, falling = -1, carry = 0, went = 0, ends = 0, landed = 0, jawOpen = 0, jawWant = 0, jawVel = 0, roars = 0, since = 0, pulseAt = 0, pulseT = 9, gone = false, lastLength = 0;
  const P = A.position.array, NO = A.normal.array, OF = A.aOff.array, VE = A.aVel.array, RO = A.aRoll.array, DA = A.aData.array;
  // trunk q at ring j: the way out to its middle (o), the way round (e), how thick it is (rad), the ring itself
  let ring = null, ox = 0, oy = 0, oz = 0, ex = 0, ey = 0, ez = 0, rad = 0;
  const trunk = (j, q) => {
    ring = rings[j];
    const al = seed + j * DS * (Math.PI * 2 / PITCH) + q * (Math.PI * 2 / K), ca = Math.cos(al), sa = Math.sin(al);
    ox = ring.n.x * ca + ring.b.x * sa; oy = ring.n.y * ca + ring.b.y * sa; oz = ring.n.z * ca + ring.b.z * sa;
    ex = ring.b.x * ca - ring.n.x * sa; ey = ring.b.y * ca - ring.n.y * sa; ez = ring.b.z * ca - ring.n.z * sa;
    rad = SA * R * (1 + size[q] + 0.1 * Math.sin(j * 0.11 + q * 2.3 + seed));
  };
  const mid = new THREE.Vector3(), endA = new THREE.Vector3(), endB = new THREE.Vector3(), axis = new THREE.Vector3(), vel = new THREE.Vector3();
  /** The timber of trunk q in length p, written whole (what of it is not yet grown lies in the newest ring). Dead:
   *  written as it is to fall (its points about its own middle; how it is thrown, and when it lands). */
  function timber(p, q, dead) {
    const L = rings.length - 1, j0 = p * PL - OFFS[q], ja = Math.max(0, Math.min(L, j0)), jb = Math.max(0, Math.min(L, j0 + PL)), jm = Math.round((ja + jb) / 2);
    const ps = hash(p * 7 + q, 3, seed);
    let at = (p * K + q) * PV, T = 0;
    if (dead) {
      const gm = girth(jm, L);
      trunk(ja, q); endA.set(ox, oy, oz).multiplyScalar(SB * R * girth(ja, L)).add(ring.c);
      trunk(jb, q); endB.set(ox, oy, oz).multiplyScalar(SB * R * girth(jb, L)).add(ring.c);
      trunk(jm, q); mid.set(ox, oy, oz).multiplyScalar(SB * R * gm).add(ring.c);
      axis.copy(endB).sub(endA); if (axis.lengthSq() < 1e-6) axis.copy(ring.t); axis.normalize();
      // (thrown out from the rope's middle, hardest near the head; a little back the way it came, and up)
      const h1 = hash(p, q + 11, seed), h2 = hash(p, q + 17, seed), h3 = hash(p, q + 23, seed), hard = (2.5 + 4.5 * h1) * (1 + 1.2 * Math.exp(-(L - jm) / 40));
      vel.set(ox, oy, oz).multiplyScalar(hard).addScaledVector(ring.t, -1 + 3 * h2 + carry * (0.35 + 0.9 * h1) * Math.exp(-(L - jm) / 26)); vel.x += (h3 - 0.5) * 3; vel.z += (h2 - 0.5) * 3; vel.y += 1 + 3 * h3;
      // (when it lands: where the ground is under where it comes down, lying on its side)
      const rest = rad * gm * 0.85;
      let gy = ground(mid.x, mid.z);
      for (let k = 0; k < 2; k++) { const h = mid.y - gy - rest; T = h > 0.02 ? (vel.y + Math.sqrt(vel.y * vel.y + 2 * G * h)) / G : 0.02; if (k === 0) gy = ground(mid.x + vel.x * T, mid.z + vel.z * T); }
      const wait = (L - jm) * WAVE + ps * 0.14;
      ends = Math.max(ends, wait + T);
      if ((p + q) % 3 === 0 && T > 0.25) lands.push({ t: wait + T, x: mid.x + vel.x * T, y: gy, z: mid.z + vel.z * T });
    }
    const put = (r, wx, wy, wz, nx, ny, nz, j, uu, tn) => {
      // (w: the way out from the ring's middle, at a thickness of one)
      const i3 = at * 3, i4 = at * 4;
      if (dead) {
        const g = girth(j, L);
        P[i3] = mid.x; P[i3 + 1] = mid.y; P[i3 + 2] = mid.z; OF[i3] = r.c.x + wx * g - mid.x; OF[i3 + 1] = r.c.y + wy * g - mid.y; OF[i3 + 2] = r.c.z + wz * g - mid.z;
        VE[i4] = vel.x; VE[i4 + 1] = vel.y; VE[i4 + 2] = vel.z; VE[i4 + 3] = T; RO[i4] = axis.x; RO[i4 + 1] = axis.y; RO[i4 + 2] = axis.z; RO[i4 + 3] = (hash(p, q + 31, seed) - 0.5) * 10;
        DA[i4] = jm;
      } else {
        P[i3] = r.c.x; P[i3 + 1] = r.c.y; P[i3 + 2] = r.c.z; OF[i3] = wx; OF[i3 + 1] = wy; OF[i3 + 2] = wz; DA[i4] = j;
      }
      NO[i3] = nx; NO[i3 + 1] = ny; NO[i3 + 2] = nz; DA[i4 + 1] = uu; DA[i4 + 2] = ps; DA[i4 + 3] = tn; at++;
    };
    /** Ring j of this trunk, written round (`end`: as a broken end, facing back -1 or on 1, with its point). */
    const round = (j, end) => {
      trunk(j, q);
      const r = ring, mx = ox * SB * R, my = oy * SB * R, mz = oz * SB * R;
      for (let m = 0; m <= M; m++) {
        const w = ROUND[m], dx = ox * w.c + ex * w.s, dy = oy * w.c + ey * w.s, dz = oz * w.c + ez * w.s;
        if (end) { const e = dead ? rad : 0; put(r, mx + dx * e, my + dy * e, mz + dz * e, r.t.x * end, r.t.y * end, r.t.z * end, j, 0.5, 2); }
        else put(r, mx + dx * rad, my + dy * rad, mz + dz * rad, dx, dy, dz, j, w.u, tone[q]);
      }
      if (end) { const pt = dead ? end * rad * (0.25 + 0.7 * hash(p + (end > 0 ? 1 : 0), q + 41, seed)) : 0; put(r, mx + axis.x * pt, my + axis.y * pt, mz + axis.z * pt, r.t.x * end, r.t.y * end, r.t.z * end, j, 0.5, 2); }
    };
    for (let r = 0; r <= PL; r++) round(Math.max(0, Math.min(L, j0 + r)), 0);
    round(ja, -1); round(jb, 1);
  }
  /** Lengths p0 to p1 of its body, written. */
  function write(p0, p1, dead = false) {
    for (let p = p0; p <= p1; p++) for (let q = 0; q < K; q++) timber(p, q, dead);
    for (const name in A) { if (!dead && (name === 'aVel' || name === 'aRoll')) continue; const q = A[name]; q.addUpdateRange(p0 * LV * q.itemSize, (p1 - p0 + 1) * LV * q.itemSize); q.needsUpdate = true; }
  }
  const D = {
    get busy() { return busy; }, get gone() { return gone; }, get rings() { return rings.length; }, get falling() { return falling; },
    /** It breaks out: its snout at `p`, going `v`, the back of it toward `away` (level, a unit). */
    begin(p, v, away) {
      busy = true; gone = false; falling = -1; u.uFast.value = hu.uFast.value = 0; jawOpen = 0; jawWant = 0; jawVel = 0; roars = 0; pulseT = 9; u.uPulse.value.set(0, 0); lastLength = 0; lands.length = 0; landed = 0;
      while (rings.length) spare.push(rings.pop());
      nrm.copy(away); hup.copy(away); geo.setDrawRange(0, 0); trail.length = 0; went = 0; v0.copy(v); bt.copy(v);
      u.uFall.value = hu.uFall.value = -1;
      body.visible = head.visible = true;
      D.advance(p, v, 0);
    },
    /** Its snout is now at `p`, going `v`: the head is put there, and the body laid as far as its neck. */
    advance(p, v, dt) {
      if (falling >= 0) return;
      // the neck is where the snout was a neck's length ago (before that, under the ground it came out of): the body is
      // laid along the way the snout went, and the head lies from the neck to the snout
      if (trail.length) went += p.distanceTo(trail[trail.length - 1].p);
      trail.push({ p: p.clone(), s: went });
      const want = went - NECK;
      while (trail.length > 2 && trail[1].s <= want) trail.shift();
      if (want <= trail[0].s || trail.length < 2) b.copy(trail[0].p).addScaledVector(v0, want - trail[0].s);
      else { let i = 0; while (i + 2 < trail.length && trail[i + 1].s < want) i++; const A0 = trail[i], A1 = trail[i + 1]; b.copy(A0.p).lerp(A1.p, Math.max(0, Math.min(1, (want - A0.s) / Math.max(1e-6, A1.s - A0.s)))); }
      hv.copy(p).sub(b); if (hv.lengthSq() < 1e-6) hv.copy(v); hv.normalize();
      // (the head's own bearings are brought round to the sky wherever it does not lie straight up or down)
      hup.addScaledVector(hv, -hup.dot(hv)); if (hup.lengthSq() < 1e-6) hup.set(1, 0, 0).addScaledVector(hv, -hv.x); hup.normalize();
      if (Math.abs(hv.y) < 0.92 && dt > 0) { a.copy(UP).addScaledVector(hv, -hv.y).normalize(); hup.lerp(a, Math.min(1, dt * 3.5)).normalize(); }
      origin.copy(p).addScaledVector(hv, -SNOUT);
      mtx.makeBasis(a.crossVectors(hup, hv).normalize(), hup, hv); quat.setFromRotationMatrix(mtx);
      head.position.copy(origin); head.quaternion.copy(quat);
      // the newest ring goes with the neck; once it is a ring's length from the last, it stays, and another goes on.
      // (each ring lies square across the way the body runs there; its bearings are only carried along from ring to ring)
      const turn = (dir) => { bt.copy(dir); nrm.addScaledVector(bt, -nrm.dot(bt)); if (nrm.lengthSq() < 1e-6) nrm.set(1, 0, 0).addScaledVector(bt, -bt.x); nrm.normalize(); bin.crossVectors(bt, nrm).normalize(); };
      const set = (q, c) => { q.c.copy(c); q.t.copy(bt); q.n.copy(nrm); q.b.copy(bin); };
      if (!rings.length) { turn(bt); for (let k = 0; k < 2; k++) { const r0 = spare.pop() ?? newRing(); set(r0, b); rings.push(r0); } }
      let live = rings[rings.length - 1], prev = rings[rings.length - 2];
      // (a long step is laid as several rings)
      while (rings.length - 1 < RINGS && b.distanceTo(prev.c) >= DS) {
        turn(a.copy(b).sub(prev.c).normalize());
        set(live, a.multiplyScalar(DS).add(prev.c));
        prev = live; live = spare.pop() ?? newRing(); rings.push(live);
      }
      a.copy(b).sub(prev.c); if (a.lengthSq() > 1e-4) turn(a.normalize());
      set(live, b);
      // (every timber the newest rings are in, of every trunk: they end at different rings)
      const L = rings.length - 1, now = Math.min(LENGTHS - 1, Math.ceil(L / PL));
      write(Math.max(0, Math.min(lastLength, now) - 1), now);
      lastLength = now;
      geo.setDrawRange(0, (now + 1) * LI);
      u.uHead.value = hu.uHead.value = L;
    },
    /** How far its mouth is to be open (0 shut, 1 as wide as it goes). */
    jaw(open) { if (falling < 0) jawWant = open; },
    /** It bites: the mouth shut at once. */
    bite() { jawWant = 0; roars = 0; jawVel = -30; },
    /** It roars: its mouth thrown wide for so long (s). */
    roar(t = 0.3) { if (falling < 0) roars = t; },
    /** A burst of speed: a swelling runs back down its body from behind its head. */
    surge() { if (falling < 0) { pulseAt = rings.length - 1; pulseT = 0; } },
    /** How fast it is going, of the fastest (0 to 1): its edge burns by that. */
    fast(k) { u.uFast.value = hu.uFast.value = falling < 0 ? k : 0; },
    /** It dies: the rope bursts into its timbers, from the head back, and they fall (`on`: how fast what is nearest its head is carried on, the way it was going). */
    crumble(on = 0) {
      if (falling >= 0 || !busy) return;
      carry = on;
      falling = 0; u.uFast.value = hu.uFast.value = 0; ends = 0; lands.length = 0; landed = 0; jawWant = 0; jawOpen = 0; jawVel = 0; roars = 0; pulseT = 9; u.uPulse.value.set(0, 0);
      write(0, Math.min(LENGTHS - 1, Math.ceil((rings.length - 1) / PL)), true);
      lands.sort((x, y) => x.t - y.t);
      // (the head's pieces: how far they have to fall, and which way is down for them)
      const drop = Math.max(0.2, origin.y - ground(origin.x, origin.z) - 0.3) / HEAD;
      hu.uDown.value.set(0, -1, 0).applyQuaternion(quat.clone().invert()); hu.uDrop.value = drop;
      ends = Math.max(ends, 0.14 + (8 + Math.sqrt(64 + 2 * hu.uG.value * (drop + 5))) / hu.uG.value) + 0.5 + LIES + LIES_MORE + SINKS;
      u.uFall.value = hu.uFall.value = 0;
    },
    /** Its middle, every `every` rings: fn(c). */
    along(every, fn) { for (let i = 0; i < rings.length; i += every) fn(rings[i].c); },
    /** Dead: where along it the breaking has got to now (its middle there), or nothing once it has reached the ground. */
    get breaking() { if (falling < 0) return null; const j = Math.floor(rings.length - 1 - falling / WAVE); return j >= 0 ? rings[j].c : null; },
    /** Told where a timber comes down: fn(x, y, z). */
    onLand: null,
    get head() { return origin; }, get body() { return body; },
    clear() { busy = false; gone = true; falling = -1; body.visible = head.visible = false; },
    update(dt) {
      if (!busy) return;
      if (falling < 0) {
        const h = Math.min(dt, 1 / 30), want = roars > 0 ? 1 : jawWant;
        roars = Math.max(0, roars - dt); since += dt;
        jawVel += ((want - jawOpen) * 260 - jawVel * 13) * h; jawOpen += jawVel * h;
        if (jawOpen < 0) { jawOpen = 0; jawVel *= -0.3; }
        jaw.rotation.x = (jawOpen + (roars > 0 ? 0.05 * Math.sin(since * 43) * Math.min(1, jawOpen * 2) : 0)) * 0.64;
        if (pulseT < 2) { pulseT += dt; u.uPulse.value.set(pulseAt - 6 - pulseT * 90, 0.34 * Math.exp(-pulseT * 2.6) * Math.min(1, pulseT * 12)); } else u.uPulse.value.y = 0;
      } else jaw.rotation.x = 0;
      if (falling >= 0) {
        falling += dt; u.uFall.value = hu.uFall.value = falling;
        while (landed < lands.length && lands[landed].t <= falling) { const l = lands[landed++]; D.onLand?.(l.x, l.y, l.z); }
        if (falling > ends) D.clear();
      }
    },
  };
  return D;
}

/** The dragons there are to be had: asked for one at a time, made as they are first wanted. `ground(x, z)`: how high the land is there. */
export function createDragons({ scene, most = 16, ground = () => 0 }) {
  const all = []; let headGeo = null, jawGeo = null;
  const make = () => { headGeo ??= makeHead(); jawGeo ??= makeJaw(); const d = makeDragon(scene, headGeo, jawGeo, 1 + all.length * 3.7, ground); all.push(d); return d; };
  return {
    /** One that is not in use; when all are, the one that has been dead longest (or nothing, when none is dead). */
    spawn() {
      let d = all.find((q) => !q.busy);
      if (!d && all.length < most) d = make();
      if (!d) { for (const q of all) if (q.falling > (d?.falling ?? 0.5)) d = q; d?.clear(); }
      return d ?? null;
    },
    /** So many made now, so that none is made in the middle of a fight. */
    ready(n) { while (all.length < Math.min(n, most)) make(); },
    update(dt, now) { for (const d of all) d.update(dt, now); },
    clear() { for (const d of all) d.clear(); },
    get count() { return all.filter((d) => d.busy).length; },
    /** (for checks) */
    get all() { return all; },
  };
}
export const DRAGON = { R, HEAD, NECK, SNOUT };

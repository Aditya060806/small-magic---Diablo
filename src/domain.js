// Domain Expansion: Unlimited Void.
//
// The sign is made: the first two fingers of the right hand crossed before the face, the left hand at the collar; the
// eyes burn blue, the day stills and drains. Then the void bursts out from behind whoever made it, ink thrown over white
// paper with lines of red and violet light driven through it, and shuts over all that is there: and they stand in it, in
// a place with no floor and no end (void-sky.js).
//
// Pressed and let go, it is opened for a fifth of a second and falls: as it was in Shibuya. Held through the words it
// stays, until it is pressed again. Both are the same domain.
//
// It has an inside and an outside. Outside it is a black sphere, 34 m to its wall, and nothing is seen in it. What is in
// it cannot leave; what is outside can come in. What is thrown inside stops at the wall, and what is thrown at it from
// outside too; but it is weak from outside, and a great enough spell cast at it from there breaks it. Whoever made it
// may go through the wall, by a dash; everything else that is there (the land, the trees) is out of sight and out of the
// way until it falls, and what is built is there as a bare dark shape. What is broken in it is found broken.
//
// What it does (the sure hit): everything there is to be perceived is put into whoever is in it, without end, so that
// nothing can ever be acted on. They are not stopped: they stand, and shake, and cannot do one thing. Whoever made it is
// spared, and whoever is on their side, wherever in it they are. When it ends their minds do not come back at once:
// the longer they were in it, the longer. A thing that adapts is shown it all the while it is in it: the Divine
// General's wheel turns for it five times, each turn giving him a little more of himself back, and at the fifth he
// breaks it from within.
//
// In stopped time it can be opened, but its hit waits for time to move, and nothing in it changes. Time wound back to
// before it opened unmakes it.
//
//   hold(down, realDt)   each frame while it is in hand; update(dt, realDt) each frame, whatever is
//   inside, walls(p), block(f), between(a, b)   what it is to the rest; view, pace, shake, white, ... to the eye
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { AIR } from './air.js';
import { createVoidSky, VOID } from './void-sky.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** How far its wall is (m). */
export const RADIUS = 34;
/** Held so long and it is the whole of it; let go before, and it opens at `TAP`, for `BRIEF` (s). */
const HOLD = 1.35, TAP = 0.72, BRIEF = 0.2;
/** Who is in it, to be given it (whoever made it is not; nor what is only thrown through it); and who of them is spared it: whoever is on their side, wherever in it they stand. */
const within = (e) => e.alive && e.faction !== 'player' && e.faction !== 'debris';
const theirs = (e) => e.faction === 'ally';
/** How long the burst is (s), for each; and the fall of it: how long it cracks, and then comes down. */
const BURST = 1.0, BURST_TAP = 0.46, CRACK = 0.62, FALL = 2.3;
const PLATES = 230, STEPS = 8, SCARS = 8;

// ---- the wall, as plates: the cells about a scatter of points on a ball, each its own piece, cut straight along the cracks between ----
function plates() {
  const seeds = [], golden = Math.PI * (3 - Math.sqrt(5));
  let s = 11; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < PLATES; i++) { const y = 1 - (2 * (i + 0.5)) / PLATES, r = Math.sqrt(1 - y * y), a = i * golden, j = 0.085; seeds.push(V(Math.cos(a) * r + (R() - 0.5) * j * 2, y + (R() - 0.5) * j * 2, Math.sin(a) * r + (R() - 0.5) * j * 2).normalize()); }
  const hull = new ConvexHull().setFromPoints(seeds), index = new Map(seeds.map((p, i) => [p, i])), around = seeds.map(() => []);
  for (const f of hull.faces) {
    const n = f.normal.clone().normalize(); let e = f.edge;
    do { around[index.get(e.head().point)].push(n); e = e.next; } while (e !== f.edge);
  }
  const pos = [], mid = [], rnd = [], edge = [], idx = [];
  const tri = (a, b, c, ea, eb, ec, m, q, n) => {
    const base = pos.length / 3, p = V();
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; p.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, v).addScaledVector(c, w).normalize(); pos.push(p.x, p.y, p.z); mid.push(m.x, m.y, m.z); rnd.push(...q); edge.push(ea * u + eb * v + ec * w); }
    const at = (i, j) => base + i * (n + 1) - (i * (i - 1)) / 2 + j;
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { idx.push(at(i, j), at(i + 1, j), at(i, j + 1)); if (j < n - i - 1) idx.push(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
  };
  seeds.forEach((c, i) => {
    const ring = around[i], x = V(0, 1, 0).cross(c); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = V().crossVectors(c, x);
    ring.sort((p, q) => Math.atan2(p.dot(y), p.dot(x)) - Math.atan2(q.dot(y), q.dot(x)));
    const q = [R(), R(), R(), R()];
    for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length], inr = V().addVectors(a, b).normalize().distanceTo(c); tri(a, b, c, 0, 0, inr, c, q, 4); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 3)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 4)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  return g;
}
/** The floor of it: plates laid over the ground as it lies (as it is when it opens), so that the ground is not there. */
function floorPlates() {
  const CELL = 3.1, n = Math.ceil((RADIUS * 2) / CELL), Q = 3, pos = [], mid = [], rnd = [], edge = [], idx = [], J = new Map();
  const corner = (i, j) => { const k = i * 1000 + j; let c = J.get(k); if (!c) { const h = (a) => { const v = Math.sin(i * 127.1 + j * 311.7 + a) * 43758.5453; return v - Math.floor(v); }; c = [(i + (h(1) - 0.5) * 0.72) * CELL - RADIUS, (j + (h(2) - 0.5) * 0.72) * CELL - RADIUS]; J.set(k, c); } return c; };
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
    const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1), mx = (a[0] + b[0] + c[0] + d[0]) / 4, mz = (a[1] + b[1] + c[1] + d[1]) / 4;
    if (Math.hypot(mx, mz) > RADIUS + 1) continue;
    const h = [0, 1, 2, 3].map((k) => { const v = Math.sin(i * 41.3 + j * 289.1 + k * 17.7) * 43758.5453; return v - Math.floor(v); }), base = pos.length / 3;
    for (let u = 0; u <= Q; u++) for (let v = 0; v <= Q; v++) { const s = u / Q, t = v / Q, x = (a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, z = (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t; pos.push(x, 0, z); mid.push(mx, 0, mz); rnd.push(...h); edge.push(Math.min(s, 1 - s, t, 1 - t) * CELL * 0.075); }
    for (let u = 0; u < Q; u++) for (let v = 0; v < Q; v++) { const o = base + u * (Q + 1) + v; idx.push(o, o + 1, o + Q + 1, o + 1, o + Q + 2, o + Q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 3)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 4)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  return g;
}

export function createDomain({ air, world, fx, scene, camera, walker, entities, time, heard, grade }) {
  const U = air.uniforms, sky = createVoidSky();
  sky.uniforms.uFine.value = grade?.name === 'low' ? 0 : 1;
  const C = V(), own = {
    ...sky.uniforms, uC: { value: C }, uR: { value: RADIUS }, uGrow: { value: 1 }, uCrack: { value: 0 }, uFall: { value: 0 }, uFrom: { value: V(0, 1, 0) }, uFlash: { value: 0 },
    uHits: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 9)) }, uSteps: { value: Array.from({ length: STEPS }, () => new THREE.Vector4(0, 1, 0, 9)) },
    // (where another domain's cuts have scarred it from outside: the way from its middle, and how deep. clash.js)
    uScars: { value: Array.from({ length: SCARS }, () => new THREE.Vector4(0, 1, 0, 0)) }, uScarCol: { value: new THREE.Vector3(2.6, 0.16, 0.1) },
  };
  const shared = Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));
  const make = (floor) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...shared, ...own },
    vertexShader: /* glsl */ `
      attribute vec3 aMid; attribute vec4 aRnd; attribute float aEdge;
      uniform vec3 uC; uniform float uR; uniform float uGrow; uniform float uFall; uniform vec3 uFrom;
      varying vec3 vW; varying float vEdge; flat varying vec4 vRnd; varying float vGo; varying vec3 vN;
      vec3 spin(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c); }
      void main() {
        ${floor ? /* glsl */ `
        vec3 p = position, m = aMid; vN = vec3(0.0, 1.0, 0.0);
        float d = length(m.xz) / uR, go = clamp((uFall - 0.1 - 0.35 * d - 0.25 * aRnd.x) / 0.45, 0.0, 1.0);
        p = m + spin((p - m) * (1.0 - go * go), normalize(aRnd.xyz - 0.5), go * (aRnd.w - 0.5) * 3.0); p.y += go * (0.6 + aRnd.y * 1.6);
        vec4 w = vec4(p + uC, 1.0);` : /* glsl */ `
        vec3 n = position, m = aMid; vN = n;
        // (from where it was broken, it goes)
        float d = 0.5 - 0.5 * dot(normalize(m), uFrom), go = max(uFall - 0.75 * d - 0.16 * aRnd.x, 0.0);
        vec3 c0 = m * uR * uGrow, p = (n - m) * uR * uGrow * (1.0 - smoothstep(0.75, 1.5, go));
        p = spin(p, normalize(aRnd.xyz - 0.5), go * go * (2.0 + 3.0 * aRnd.w));
        c0 += m * go * (2.0 + 5.0 * aRnd.y) * 0.5 - vec3(0.0, 1.0, 0.0) * go * go * (7.0 + 5.0 * aRnd.z);
        vec4 w = vec4(c0 + p + uC, 1.0);`}
        vW = w.xyz; vEdge = aEdge; vRnd = aRnd; vGo = go;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: AIR + VOID + /* glsl */ `
      uniform vec3 uC; uniform float uR; uniform float uCrack; uniform float uFall; uniform vec3 uFrom; uniform float uFlash; uniform vec4 uHits[4]; uniform vec4 uSteps[${STEPS}]; uniform vec4 uScars[${SCARS}]; uniform vec3 uScarCol;
      varying vec3 vW; varying float vEdge; flat varying vec4 vRnd; varying float vGo; varying vec3 vN;
      void main() {
        ${floor ? 'if (vGo > 0.98 || length(vW - uC) > uR) discard;' : 'if (vGo > 1.48) discard;'}
        vec3 v = vW - cameraPosition, rd = normalize(v), c;
        float within = step(length(cameraPosition - uC), uR * 0.999);
        // (where it is struck, it rings)
        float ring = 0.0;
        for (int i = 0; i < 4; i++) { float age = uHits[i].w; if (age > 1.4) continue; float d = distance(vW, uHits[i].xyz), o = (d - age * 26.0) / (0.35 + age * 1.2); ring += exp(-o * o) * exp(-age * 2.6) * (0.5 + 0.5 * sin(d * 5.0 - age * 60.0)); ring += exp(-d * d * 0.35) * exp(-age * 5.0); }
        if (within > 0.5 || vGo > 0.0) {
          vec3 q = normalize(rd + vN * ring * 0.16);
          // (a piece of it come loose shows what it showed, turned as it turns)
          if (vGo > 0.0) q = normalize(q + (vRnd.xyz - 0.5) * vGo * 0.5);
          c = voidSky(q) + vec3(0.5, 0.65, 1.2) * ring * 0.7;
          ${floor ? /* glsl */ `
          // (under each step, a ring of light goes out along nothing)
          for (int i = 0; i < ${STEPS}; i++) { float age = uSteps[i].w; if (age > 1.6) continue; float d = length(vW.xz - uSteps[i].xz), big = uSteps[i].y, o = (d - age * 2.6 * big) / (0.028 + 0.05 * age), o2 = (d - age * 1.5 * big) / 0.04; c += vec3(0.55, 0.72, 1.2) * (exp(-o * o) + 0.5 * exp(-o2 * o2)) * exp(-age * 2.8) * 0.55 * step(0.001, age) * min(big, 1.5); }` : ''}
        } else {
          // outside: black, and only its edge to say it is round; the day lies along it thinly, and something moves in it, far down
          vec3 N = normalize(vN); float fres = 1.0 - abs(dot(N, rd));
          float deep = vn(N * 3.0 + rd * 1.4 + vec3(0.0, uT * 0.05, 0.0)) * 0.6 + vn(N * 8.0 - rd * 2.0 + uT * 0.04) * 0.4;
          c = vec3(0.0015, 0.0015, 0.0035) + vec3(0.012, 0.01, 0.04) * smoothstep(0.5, 0.85, deep) * (1.0 - fres);
          c += (uSkyCol * 0.16 + vec3(0.1, 0.06, 0.24)) * pow(fres, 5.0) + uSunCol * pow(max(dot(reflect(rd, N), uSun), 0.0), 120.0) * 0.09;
          c += vec3(0.4, 0.3, 1.0) * ring * 0.8;
          // (the day's air lies over it as over anything far off, but less: what it is, is black)
          c = mix(c, air(c, vW), 0.3);
        }
        // cracks: along its plates, one after another, white
        float e = vEdge, on = smoothstep(0.0, 0.12, uCrack * 1.35 - vRnd.y * 0.75 - 0.35 * (0.5 - 0.5 * dot(normalize(vW - uC), uFrom)));
        float line = (1.0 - smoothstep(0.0, 0.0035 + 0.004 * vRnd.z, e)) * on, glow = exp(-e * 60.0) * on * 0.35;
        c = mix(c, vec3(1.7, 1.8, 2.1), clamp(line, 0.0, 1.0)) + vec3(0.5, 0.65, 1.2) * glow;
        ${floor ? '' : /* glsl */ `
        // scars: where another domain has cut at it, its plates crack along their edges in crimson and white, about each cut
        float dmg = 0.0; vec3 dirW = normalize(vW - uC);
        for (int i = 0; i < ${SCARS}; i++) { if (uScars[i].w <= 0.0) continue; float s = 1.0 - dot(dirW, uScars[i].xyz); dmg += uScars[i].w * exp(-s * s * 700.0); }
        if (dmg > 0.001) {
          float on2 = smoothstep(0.0, 0.1, dmg * 1.3 - 0.25 - vRnd.y * 0.7), line2 = (1.0 - smoothstep(0.0, 0.0028 + 0.0035 * vRnd.z, e)) * on2;
          c = mix(c, uScarCol * 2.2 + vec3(1.4), clamp(line2, 0.0, 1.0)) + uScarCol * exp(-e * 70.0) * on2 * 0.45 + uScarCol * 0.05 * min(dmg, 1.0) * (0.6 + 0.4 * sin(uT * 7.0 + vRnd.x * 6.3));
        }`}
        c += vec3(1.5, 1.6, 1.9) * smoothstep(0.6, 1.0, 1.0 - e * 30.0) * step(0.001, vGo) * (1.0 - smoothstep(0.0, 0.9, vGo));
        c += uFlash * vec3(1.6, 1.7, 2.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const wall = new THREE.Mesh(plates(), make(false)), floorGeo = floorPlates(), floor = new THREE.Mesh(floorGeo, make(true));
  wall.frustumCulled = floor.frustumCulled = false; wall.renderOrder = floor.renderOrder = 2; wall.visible = floor.visible = false;
  scene.add(wall, floor);
  function layFloor() {
    const p = floorGeo.attributes.position, m = floorGeo.attributes.aMid, under = (x, z) => Math.max(world.drawnGround(x + C.x, z + C.z), world.water) + 0.07 - C.y;
    for (let i = 0; i < p.count; i++) { p.setY(i, under(p.getX(i), p.getZ(i))); if (i % 16 === 0) { const y = under(m.getX(i), m.getZ(i)); for (let k = 0; k < 16; k++) m.setY(i + k, y); } }
    p.needsUpdate = true; m.needsUpdate = true;
  }

  // ---- the burst: a sheet stood behind whoever makes the sign, square to the eye. White paper; the void thrown over it as ink is, out from the sign; and lines of light driven out through that ----
  const burstMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...own, uB: { value: 0 }, uPaper: { value: 0 }, uSeed: { value: 0 }, uMid: { value: new THREE.Vector2() }, uLines: { value: 1 } },
    vertexShader: 'varying vec2 vC; varying vec3 vW; void main() { vC = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: VOID + /* glsl */ `
      uniform float uB; uniform float uPaper; uniform float uSeed; uniform vec2 uMid; uniform float uLines; varying vec2 vC; varying vec3 vW;
      float h1(float x) { return fract(sin(x * 127.1 + uSeed) * 43758.5453); }
      void main() {
        vec2 q = vC - uMid; float r = length(q), a = atan(q.y, q.x);
        vec2 cs = vec2(cos(a), sin(a));
        // how far the ink has got, this way: in great lobes, and thrown out past them in streaks that are drawn along the way they go
        float lobes = vn(vec3(cs * 1.7, uSeed)) * 0.6 + vn(vec3(cs * 4.1, uSeed + 5.0)) * 0.4, streak = vn(vec3(cs * 17.0, r * 0.25 - uB * 2.0)) * 0.55 + vn(vec3(cs * 46.0, r * 0.5 - uB * 3.0)) * 0.45;
        float got = (pow(uB, 1.35) * 7.5) * (0.42 + 0.85 * lobes) + (streak - 0.42) * (0.35 + 2.2 * uB) * smoothstep(0.02, 0.2, uB);
        float blot = (textureLod(tBlot, q * 0.16 + uSeed, 0.0).r - 0.5) * 2.0 / 8.0 / 0.16;
        float edge = got - r + max(-blot, 0.0) * 1.4 - 0.12 * smoothstep(0.4, 0.0, uB);
        float ink = smoothstep(0.0, 0.05 + 0.1 * uB, edge) * step(0.001, uB);
        vec3 rd = normalize(vW - cameraPosition);
        // (near its edge it is ink, and only further in is there anything in it)
        vec3 dark = mix(vec3(0.006, 0.005, 0.012), voidSky(rd), smoothstep(0.3, 2.4, edge));
        float grain = vn(vec3(q * 3.0, 4.0));
        vec3 paper = vec3(0.93, 0.92, 0.95) * (0.97 + 0.05 * grain) - vec3(0.06, 0.07, 0.04) * smoothstep(2.0, 7.0, r) * vn(vec3(q * 0.7, 2.0));
        vec3 c = mix(paper * 1.5, dark, ink);
        // lines: straight, out from the sign; some doubled, some thick; red, violet, a pale rose, a deep blue
        float n = 150.0, cell = floor((a / 6.2831853 + 0.5) * n), f = fract((a / 6.2831853 + 0.5) * n) - 0.5;
        float k1 = h1(cell), k2 = h1(cell + 57.0), k3 = h1(cell + 113.0), arc = abs(f + (k3 - 0.5) * 0.5) * 6.2831853 / n * r;
        float from = 0.35 + 1.6 * k2 * k2, to = from + (1.2 + 8.0 * k3) * smoothstep(0.02, 0.35, uB - 0.12 * k1), thick = (0.006 + 0.018 * k3 * k3) * (0.5 + 0.16 * r);
        float on = step(0.6, k1) * smoothstep(from, from + 0.4, r) * (1.0 - smoothstep(to - 1.4, to, r)) * step(0.02, uB) * uLines;
        float ln = (1.0 - smoothstep(thick * 0.5, thick, arc)) * on, two = (1.0 - smoothstep(thick * 0.3, thick * 0.6, abs(arc - thick * 1.9))) * on * step(0.55, k2);
        vec3 hue = k2 < 0.3 ? vec3(0.85, 0.03, 0.2) : k2 < 0.55 ? vec3(0.4, 0.06, 1.1) : k2 < 0.8 ? vec3(1.15, 0.78, 1.05) : vec3(0.14, 0.1, 0.75);
        c = mix(c, hue * 1.25, max(ln, two) * mix(0.55, 1.0, ink));
        // (and at the sign itself, light)
        c += vec3(0.7, 0.55, 1.2) * exp(-r * 9.0) * (1.0 - smoothstep(0.1, 0.5, uB)) * step(0.001, uB);
        float al = max(ink, uPaper);
        if (al < 0.003) discard;
        gl_FragColor = vec4(c, al);
      }`,
  });
  // (drawn over all of the Shrine's, its dome and its cuts, when it is made in one: clash.js)
  const burst = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), burstMat);
  burst.frustumCulled = false; burst.renderOrder = 13; burst.visible = false; scene.add(burst);

  // ---- what is poured into whoever is in it: lines of light from every side of the void, without end, into the head ----
  const LINES = 340, lineGeo = new THREE.InstancedBufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); lineGeo.setIndex([0, 1, 2, 0, 2, 3]);
  { const d = new Float32Array(LINES * 4), k = new Float32Array(LINES * 4); for (let i = 0; i < LINES; i++) { const a = Math.random() * 6.283, y = Math.random() * 1.7 - 0.6, r = Math.sqrt(Math.max(0, 1 - y * y)); d.set([Math.cos(a) * r, y, Math.sin(a) * r, Math.random()], i * 4); k.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); } lineGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(d, 4)); lineGeo.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 4)); }
  lineGeo.instanceCount = LINES;
  const lineMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: own.uT, uAt: { value: V() }, uOn: { value: 0 }, uWide: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec4 aDir; attribute vec4 aK; uniform float uT; uniform vec3 uAt; uniform float uOn; uniform float uWide; varying vec2 vUv; varying vec3 vCol; varying float vA;
      void main() {
        float sp = 0.5 + 1.1 * aK.x, ph = fract(uT * sp + aDir.w), far = 30.0 * pow(1.0 - ph, 1.5) + 0.12, len = 0.6 + 7.0 * aK.y * (1.0 - ph) + 1.0 * ph;
        // (it comes in on a bend, and straightens)
        vec3 side = normalize(cross(aDir.xyz, vec3(0.31, 0.9, 0.2))), n = aDir.xyz;
        float s = mix(far, far + len, position.y), bend = sin(s * 0.16 + aK.z * 6.3) * 0.02 * s;
        vec3 p = uAt + n * s + side * bend, dir = normalize(n + side * cos(s * 0.16 + aK.z * 6.3) * 0.02), v = cameraPosition - p;
        vec3 w = normalize(cross(dir, v) + vec3(1e-5));
        p += w * position.x * max(0.0016 * length(v), (0.004 + 0.016 * aK.w * aK.w) * uWide);
        vUv = position.xy;
        vCol = aK.z < 0.28 ? vec3(0.95, 0.06, 0.25) : aK.z < 0.56 ? vec3(0.42, 0.14, 1.2) : aK.z < 0.82 ? vec3(0.75, 0.85, 1.2) : vec3(1.1, 0.75, 1.0);
        vA = smoothstep(0.0, 0.12, ph) * uOn * smoothstep(0.0, 0.6, far);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'varying vec2 vUv; varying vec3 vCol; varying float vA; void main() { float a = (1.0 - vUv.x * vUv.x) * pow(1.0 - vUv.y, 1.6) * vA; gl_FragColor = vec4(vCol * a * 1.25, 1.0); }',
  });
  const pours = [0, 1].map(() => { const m = new THREE.Mesh(lineGeo, lineMat()); m.frustumCulled = false; m.visible = false; m.renderOrder = 11; scene.add(m); return m; });

  // ---- state ----
  // idle; sign (being made); burst; open; fall
  let phase = 'idle', s = 0, b = 0, t = 0, full = false, pressed = false, wantFull = false, cool = 0, inside = false, hitOwed = false, openedAt = 0, openFor = 0, warm = 0, stepAcc = 0, stepN = 0, hitN = 0, six = 0, lit = 0;
  // (how long it has been open as they who made it have it: opened in stopped time, `t` waits, and what they are shown does not)
  let shown = 0, heldFor = 0;
  let pace = 1, shake = 0, white = 0, ink = 0, inkFor = 0, fov = 0, streak = 0, dark = 0;
  const view = { k: 0, eye: V(), target: V() }, hand = V(), tmp = V(), tmp2 = V(), dir = V(), nosun = V();
  // (who is in it; and who of them the sure hit has reached: only they are left with what it did)
  const trapped = new Set(), hit = new Set(), cues = [];
  const kept0 = { sunCol: U.uSunCol.value.clone(), skyCol: U.uSkyCol.value.clone(), sun: U.uSun.value.clone(), haze: U.uHaze.value.clone(), hazeSun: U.uHazeSun.value.clone(), airK: U.uAirK.value };
  const far = (p) => Math.hypot(p.x - C.x, p.y - C.y, p.z - C.z);
  const isOpen = () => phase === 'open' || (phase === 'fall' && t < CRACK);
  let colliders = null, hidden = false;
  /** What of the meadow is there: gone while the eye is in the domain; and none of it in the way while whoever made it is. */
  function unmake(eyeIn, theyIn, paper = false) {
    eyeIn ||= paper;
    if (eyeIn !== hidden) { hidden = eyeIn; world.group.visible = !eyeIn; }
    world.unseen = theyIn;
    if (theyIn && !colliders) { colliders = world.colliders; world.colliders = []; } else if (!theyIn && colliders) { world.colliders = colliders; colliders = null; }
  }
  /** The light in it: the hole's, cold, from where it hangs, and almost none from anywhere else. */
  function light(k) {
    if (k === lit) return;
    lit = k;
    // (what it lights from, and goes back to: the day as it is, which the Ashen King's eclipse may have changed)
    air.held = k > 0;
    const kept = { ...kept0, ...(air.base ?? {}), sun: kept0.sun };
    U.uSunCol.value.setRGB(lerp(kept.sunCol.r, 0.5, k), lerp(kept.sunCol.g, 0.62, k), lerp(kept.sunCol.b, 0.95, k));
    U.uSkyCol.value.setRGB(lerp(kept.skyCol.r, 0.07, k), lerp(kept.skyCol.g, 0.08, k), lerp(kept.skyCol.b, 0.2, k));
    U.uSun.value.copy(kept.sun).lerp(own.uH.value, k).normalize();
    U.uHaze.value.setRGB(kept.haze.r * (1 - k), kept.haze.g * (1 - k), kept.haze.b * (1 - k)); U.uHazeSun.value.setRGB(kept.hazeSun.r * (1 - k), kept.hazeSun.g * (1 - k), kept.hazeSun.b * (1 - k));
    U.uAirK.value = kept.airK * (1 - k);
  }
  // What the great spells do to its wall: from inside, it holds them in; from outside it is weak, and breaks.
  let great = null;
  const seen = { blast: 'idle', cut: 0, lance: 'idle', lanceIn: false };
  function struckBy() {
    const { blast, purple, atomic, cleave } = great;
    if (blast) { if (blast.phase === 'boom' && seen.blast !== 'boom') { const d = far(blast.centre); if (far(walker.feet) > RADIUS && d < RADIUS + 13) api.shatter('blast', blast.centre); } seen.blast = blast.phase; }
    if (purple) {
      const p = purple.centre, flies = purple.phase === 'fly', d = far(p);
      if (flies && seen.lance !== 'fly') seen.lanceIn = d < RADIUS;
      if (flies && seen.lanceIn && d > RADIUS - purple.radius * 0.6) { ringAt(p); heard?.('domain', { what: 'ring', p }); shake = Math.max(shake, 0.8); purple.stop(); }
      else if (flies && !seen.lanceIn && d < RADIUS + purple.radius * 0.5) api.shatter('void', p);
      seen.lance = purple.phase;
    }
    if (atomic?.phase === 'boom') { const d = far(atomic.centre); if (d > RADIUS ? atomic.shockR > d - RADIUS && d - RADIUS < (atomic.range > 0.5 ? 95 : 46) : atomic.shockR > RADIUS - d * 0.5) api.shatter('nova', tmp2.copy(atomic.centre)); }
    const cut = cleave?.lastCut;
    if (cut && cut.id !== seen.cut) {
      seen.cut = cut.id;
      // (while it pushes against another domain a Cleave from outside only scars it: clash.js)
      if (far(cut.eye) > RADIUS) { tmp.subVectors(C, cut.eye); const d = tmp.length(), off = Math.abs(cut.n.dot(tmp)), ang = Math.atan2(tmp.dot(cut.e2), tmp.dot(cut.e1)), wide = Math.asin(Math.min(1, RADIUS / d)); if (off < RADIUS && d - RADIUS < cut.reach && ang > -wide && ang < cut.theta + wide) { if (api.clash?.active) api.clash.hitShell(tmp2.copy(cut.eye).sub(C).normalize().multiplyScalar(RADIUS).add(C), 10); else api.shatter('slash', cut.eye); } }
    }
  }
  const ringAt = (p) => { const h = own.uHits.value[hitN = (hitN + 1) % 4]; h.set(p.x, p.y, p.z, 0); };

  function begin() {
    phase = 'sign'; s = 0; wantFull = true;
    heard?.('domain', { what: 'sign' }); cues.push('domain');
  }
  function go(isFull) {
    full = isFull; phase = 'burst'; b = 0;
    C.copy(walker.feet); C.y += 1.0;
    // (the hole hangs before whoever makes it, a little up)
    const y = walker.yaw; own.uH.value.set(Math.sin(y), 0.24, Math.cos(y)).normalize();
    own.uT.value = 20 + Math.random() * 60; own.uCrack.value = own.uFall.value = 0; own.uGrow.value = 0.02; burstMat.uniforms.uSeed.value = Math.random() * 20;
    for (const h of own.uHits.value) h.w = 9;
    layFloor();
    heard?.('domain', { what: isFull ? 'burst' : 'burstTap' }); cues.push(isFull ? 'void' : 'voidQuick');
  }
  function open() {
    phase = 'open'; t = 0; shown = 0; openFor = 0; own.uGrow.value = 1; hitOwed = true; openedAt = time?.wt ?? 0; hit.clear();
    if (great) { seen.cut = great.cleave?.lastCut?.id ?? 0; seen.blast = great.blast?.phase; seen.lance = great.purple?.phase; }
    trapped.clear();
    for (const e of entities.list) if (within(e) && far(e.pos) < RADIUS) { trapped.add(e); if (theirs(e)) e.spared = true; }
    shake = 1; white = full ? 0.9 : 0;
    if (!full) { ink = 1; inkFor = 0.075; }
    heard?.('domain', { what: full ? 'open' : 'openTap' });
  }
  /** It is let fall; or broken (by what, from where). */
  function fall(by = null, from = null) {
    if (phase !== 'open') return;
    phase = 'fall'; t = 0;
    own.uFrom.value.copy(from ? tmp.subVectors(from, C).normalize() : own.uH.value);
    heard?.('domain', { what: 'crack', by: Boolean(by) });
    // (what it did goes on in them)
    for (const e of trapped) if (!e.spared && hit.has(e)) e.voidOver?.({ full, lasted: full ? openFor : BRIEF });
  }
  function over() {
    phase = 'idle'; cool = 0.5; wall.visible = floor.visible = burst.visible = false; inside = false; U.uVoid.value = 0; for (const e of trapped) e.spared = false; trapped.clear(); hit.clear(); unmake(false, false); light(0);
    for (const m of pours) { m.visible = false; m.material.uniforms.uOn.value = 0; }
    own.uFlash.value = 0; view.k = 0; pace = 1;
  }
  function unopen() { for (const e of trapped) e.voidOver?.({ full: false, lasted: 0, gone: true }); over(); heard?.('domain', { what: 'gone' }); }
  function clear() { if (phase === 'idle') { world.unseen = false; return; } unopen(); openFor = 0; shake = white = dark = streak = fov = 0; ink = 0; six = 0; U.uSix.value = 0; cool = 0.3; }

  const api = {
    get phase() { return phase; }, get busy() { return phase !== 'idle'; }, get full() { return full; }, get centre() { return C; }, get since() { return t; }, radius: RADIUS, trapped, cues, wall, floor, burst, own,
    /** The eye is in it; whoever made it is. */
    get inside() { return inside; }, get within() { return isOpen() && far(walker.feet) < RADIUS; }, get isOpen() { return isOpen(); },
    /** How far the sign is made (0 to 1), for the rim of the medallion; how the stance is (wizard.js). */
    get charge() { return phase === 'sign' ? clamp(s / HOLD, 0, 1) : phase === 'open' && full ? 1 : 0; },
    get stance() { return phase === 'sign' || phase === 'burst' ? { key: 'void', t: s * 1.15 + b, k: 1 } : phase === 'open' && shown < 1.1 ? { key: 'void', t: 2, k: 1 } : null; },
    /** Whoever makes it stands where they are for it. */
    get locked() { return phase === 'sign' || phase === 'burst'; },
    get pace() { return pace; }, get shake() { return shake; }, get white() { return white; }, get ink() { return inkFor > 0.037 ? ink : inkFor > 0 ? -ink : 0; }, get fov() { return fov; }, get streak() { return streak; }, get dark() { return dark; },
    view,
    /** The way to the sun, for the shafts of it: none in here. */
    sun(sun) { return inside ? camera.getWorldDirection(nosun).negate() : sun; },
    hold(down, realDt) {
      // (while it pushes against another domain, a press pushes; held on, it is let go: clash.js)
      // (only a press begun while they push: one held on from before, through the words, lets nothing go)
      if (!down) heldFor = 0; else if (heldFor >= 0) heldFor += realDt;
      if (down && api.clash?.active && heldFor > 0.8) { api.clash.concede(); heldFor = -1; }
      if (down && !pressed) {
        pressed = true;
        if (api.clash?.active) { heldFor = 0; api.clash.push('void'); return; }
        heldFor = -1;
        if (phase === 'open' && full && shown > 0.8) { fall(); return; }
        if (phase === 'idle' && cool <= 0) begin();
      } else if (!down && pressed) { pressed = false; if (phase === 'sign' && s < HOLD) wantFull = false; }
    },
    /** Something else is taken in hand: a sign half made comes to nothing; what is open stays. */
    letBe() { pressed = false; if (phase === 'sign') { phase = 'idle'; cool = 0.2; pace = 1; heard?.('domain', { what: 'fizzle' }); } },
    clear,
    /** Whether a thing thrown has come to its wall. */
    walls(p) { if (!isOpen()) return false; const d = Math.abs(far(p) - RADIUS); if (d > 0.7) return false; ringAt(p); heard?.('domain', { what: 'ring', p }); return true; },
    /** Whether its wall stands between two places. */
    between(a, c) { return isOpen() && (far(a) < RADIUS) !== (far(c) < RADIUS); },
    /** Whoever walks in it: its wall is as far off as ever, and only a dash goes through. */
    block(f, dashing) {
      if (!isOpen() || dashing) return;
      const dx = f.x - C.x, dz = f.z - C.z, dy = f.y + 1 - C.y, d = Math.hypot(dx, dy, dz), most = RADIUS * 0.955;
      if (d > most && d < RADIUS) { const k = most / d; f.x = C.x + dx * k; f.z = C.z + dz * k; f.y = Math.max(world.ground(f.x, f.z), C.y + dy * k - 1); }
    },
    /** How far along a ray its wall is, from in it or from outside (or null). */
    reach(o, d) { if (!isOpen()) return null; const x = o.x - C.x, y = o.y - C.y, z = o.z - C.z, b2 = x * d.x + y * d.y + z * d.z, q = b2 * b2 - (x * x + y * y + z * z - RADIUS * RADIUS); if (q < 0) return null; const t2 = -b2 + (far(o) < RADIUS ? 1 : -1) * Math.sqrt(q); return t2 > 0 ? t2 : null; },
    /** The great spells, once there are any: what they do to it. */
    attach(o) { great = o; },
    fall, ringAt,
    /** Another domain it pushed against (clash.js), while there is one. */
    clash: null,
    /** What it does is done again, as if it had just opened: another domain it pushed against has broken. */
    reHit() { if (phase === 'open') hitOwed = true; },
    /** Broken, from a place. */
    shatter(by, from) { if (phase === 'open') { own.uFlash.value = 0.6; fall(by, from); shake = 1.4; } },
    warm() { warm = 3; },
    update(dt, realDt) {
      if (warm > 0) {
        warm--;
        const on = warm > 0;
        camera.getWorldDirection(tmp).multiplyScalar(7).add(camera.position); C.copy(tmp); own.uGrow.value = 0.002;
        wall.visible = floor.visible = burst.visible = on; burst.position.copy(tmp); burst.scale.setScalar(on ? 0.002 : 1); burstMat.uniforms.uPaper.value = 0.01;
        for (const m of pours) { m.visible = on; m.material.uniforms.uOn.value = on ? 0.004 : 0; m.material.uniforms.uAt.value.copy(tmp); }
        if (!on) own.uGrow.value = 1;
        return;
      }
      cool = Math.max(0, cool - realDt); inkFor = Math.max(0, inkFor - realDt);
      shake = Math.max(0, shake - realDt * 1.5); white = Math.max(0, white - realDt * (phase === 'open' && full ? 1.6 : 3)); own.uFlash.value = Math.max(0, own.uFlash.value - realDt * 3.5);
      const stopped = Boolean(time?.stopped);
      pace = 1; fov = 0; streak *= Math.exp(-realDt * 6);
      let wantView = 0, wantSix = 0, wantDark = 0;
      const f = walker.feet, sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw);

      if (phase === 'sign') {
        s += realDt;
        wantSix = ease(s / 0.5); wantDark = 0.75 * ease(s / 0.6);
        pace = 1 - 0.72 * ease(s / 0.6);
        fov = -8 * ease(s / HOLD);
        // the eye: close before them, on the hand and the eyes over it
        wantView = 1;
        const u = ease(s / HOLD), side = -0.34 - 0.1 * u, off = 1.32 - 0.22 * u;
        view.eye.set(f.x + sy * off + cy * side, f.y + 1.5 - 0.06 * u, f.z + cy * off - sy * side); view.target.set(f.x + sy * 0.12 - cy * 0.05, f.y + 1.52, f.z + cy * 0.12 + sy * 0.05);
        // (motes drawn in to the sign)
        if (Math.random() < realDt * 70) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, d = 0.8 + 1.4 * Math.random(), q = Math.sqrt(1 - e * e); fx.spawn({ kind: 1, x: f.x + sy * 0.3 + Math.cos(a) * q * d, y: f.y + 1.55 + e * d, z: f.z + cy * 0.3 + Math.sin(a) * q * d, vx: -Math.cos(a) * q * d * 2.4, vy: -e * d * 2.4, vz: -Math.sin(a) * q * d * 2.4, life: 0.4, size: [0.012, 0.004], colour: [0.45, 0.65, 1] }); }
        if (!wantFull && s >= TAP) go(false); else if (wantFull && s >= HOLD) go(true);
      } else if (phase === 'burst') {
        const L = full ? BURST : BURST_TAP;
        b += realDt;
        const u = clamp(b / L, 0, 1);
        wantSix = 1; wantDark = 0.75 * (1 - u); pace = 0.03;
        fov = 10 * u;
        wantView = 1;
        // the eye: low before them, drawing back as it bursts
        const off = lerp(full ? 2.5 : 2.1, full ? 4.2 : 3.4, ease(u)), side = -0.5;
        view.eye.set(f.x + sy * off + cy * side, f.y + 0.95, f.z + cy * off - sy * side); view.target.set(f.x, f.y + 1.45, f.z);
        burstMat.uniforms.uPaper.value = ease(u / 0.09); burstMat.uniforms.uB.value = Math.max(0, (u - 0.07) / 0.93); burstMat.uniforms.uLines.value = 1 - ease((u - 0.82) / 0.18);
        own.uGrow.value = 0.02 + 0.98 * ease((u - 0.55) / 0.45);
        shake = Math.max(shake, 0.35 * u); streak = Math.max(streak, 0.9 * Math.sin(u * 3.14));
        if (b >= L) open();
      } else if (phase === 'open') {
        shown += realDt;
        if (!stopped) { t += realDt; openFor = t; }
        wantSix = 1 - ease((shown - 1.2) / 1.5);
        // the sure hit: as it opens, and all the while it is open (time moving)
        // (and not while it pushes against another domain: neither does what it does until one has the place. clash.js)
        if (!stopped && !api.clash?.active) {
          for (const e of entities.list) if (within(e) && far(e.pos) < RADIUS) trapped.add(e);
          for (const e of trapped) {
            if (!e.alive) { trapped.delete(e); continue; }
            // (whoever is on their side is spared it, near them or far, there as it opens or come into it since)
            if (theirs(e)) { e.spared = true; continue; }
            if (e.spared) continue;
            e.voidHit?.({ dt, first: hitOwed, full, from: C }); hit.add(e);
          }
          hitOwed = false;
        }
        // (one who has learned it through breaks it, from where they are: pushing on another domain or not)
        if (!stopped) for (const e of trapped) if (e.breaksOut) { e.breaksOut = false; api.shatter(e, tmp2.copy(e.pos).setY(e.pos.y + 6)); break; }
        if (great) struckBy();
        // (none of them leaves it: but whoever is on their side, who is spared it, comes and goes as they do)
        for (const e of trapped) { if (theirs(e)) continue; const dx = e.pos.x - C.x, dz = e.pos.z - C.z, d = Math.hypot(dx, dz), most = Math.sqrt(Math.max(1, RADIUS * RADIUS - (e.pos.y + 1 - C.y) ** 2)) - 2.2; if (d > most) { e.pos.x = C.x + (dx / d) * most; e.pos.z = C.z + (dz / d) * most; ringAt(tmp.set(C.x + (dx / d) * RADIUS * 0.99, e.pos.y + 2, C.z + (dz / d) * RADIUS * 0.99)); } }
        if (full) {
          // the first of it: from far back, and coming in
          wantView = shown < 2.3 ? 1 : 0;
          const u = ease(shown / 2.6), back = lerp(13, 4.4, u), up = lerp(-0.2, 1.35, u);
          view.eye.set(f.x - sy * back + cy * 1.1 * (1 - u), Math.max(f.y + up + 0.6, world.ground(f.x - sy * back, f.z - cy * back) + 0.25), f.z - cy * back - sy * 1.1 * (1 - u)); view.target.set(f.x + sy * 9, f.y + 2.6 + 1.2 * (1 - u), f.z + cy * 9);
          fov = 14 * (1 - ease(shown / 3));
        } else { wantView = shown < 0.9 ? 1 : 0; const off = 3.4; view.eye.set(f.x + sy * off - cy * 0.5, f.y + 0.95, f.z + cy * off + sy * 0.5); view.target.set(f.x, f.y + 1.45, f.z); if (t >= BRIEF) fall(); }
      } else if (phase === 'fall') {
        t += realDt;
        own.uCrack.value = clamp(t / CRACK, 0, 1.2);
        if (t < CRACK) shake = Math.max(shake, 0.12 + 0.4 * (t / CRACK) ** 2);
        else {
          if (own.uFall.value === 0) { own.uFlash.value = 1.0; white = Math.max(white, 0.55); shake = 1.2; heard?.('domain', { what: 'shatter' }); for (const e of trapped) e.spared = false; }
          own.uFall.value = Math.max(0.001, (t - CRACK) / 1.15);
        }
        if (!full) wantView = t < 0.25 ? 1 : 0;
        if (t > CRACK + FALL) over();
      }

      // its own clock: it goes while time does (and back, as time is wound back)
      if (phase !== 'idle') own.uT.value += dt - (time?.went ?? 0);
      for (const h of own.uHits.value) if (h.w < 9) h.w += realDt;
      // time wound back to before it opened: it was never opened
      if (phase === 'open' && time?.back > 0 && time.wt < openedAt) unopen();

      // what is drawn
      wall.visible = phase === 'open' || phase === 'fall' || (phase === 'burst' && own.uGrow.value > 0.03);
      const eyeFar = far(camera.position), eyeIn = isOpen() && eyeFar < RADIUS, theyIn = isOpen() && far(f) < RADIUS;
      inside = eyeIn;
      // (and as it bursts there is nothing but the paper)
      unmake(eyeIn, theyIn, phase === 'burst' && burstMat.uniforms.uPaper.value > 0.98);
      U.uVoid.value = eyeIn ? 1 : 0;
      light(eyeIn ? 1 : 0);
      floor.visible = isOpen() ? eyeIn : phase === 'fall' && eyeFar < RADIUS * 1.6 && own.uFall.value < 1.2;
      own.uEyeL.value.subVectors(camera.position, C); own.uPx.value = (camera.fov * Math.PI) / 180 / Math.max(300, api.tall);
      burst.visible = phase === 'burst';
      if (burst.visible) {
        tmp.set(f.x, f.y + 1.5, f.z); camera.getWorldDirection(dir);
        burst.quaternion.copy(camera.quaternion); burst.position.copy(tmp).addScaledVector(dir, 1.5);
        // (out from the hand that makes it)
        hand.set(f.x + sy * 0.27 - cy * 0.115, f.y + 1.62, f.z + cy * 0.27 + sy * 0.115);
        tmp2.subVectors(hand, camera.position); const k = tmp.subVectors(burst.position, camera.position).dot(dir) / Math.max(0.1, tmp2.dot(dir)); tmp2.multiplyScalar(k).add(camera.position).sub(burst.position);
        tmp.setFromMatrixColumn(camera.matrixWorld, 0); const mx = tmp2.dot(tmp); tmp.setFromMatrixColumn(camera.matrixWorld, 1); burstMat.uniforms.uMid.value.set(mx, tmp2.dot(tmp));
      }
      // what is poured into them
      let n = 0;
      for (const e of trapped) {
        if (n > 1) break;
        const k = e.overloaded ?? 0, m = pours[n];
        if (phase !== 'open' || k <= 0.01 || e.spared) continue;
        n++; const u = m.material.uniforms;
        u.uAt.value.set(e.pos.x, e.pos.y + e.height * 0.93, e.pos.z); e.head?.(u.uAt.value); u.uOn.value += (k - u.uOn.value) * Math.min(1, realDt * 5); u.uWide.value = e.height > 3 ? 1.5 : 1; m.visible = true;
      }
      for (let i = n; i < pours.length; i++) { const u = pours[i].material.uniforms; u.uOn.value *= Math.exp(-realDt * 7); pours[i].visible = u.uOn.value > 0.01; }
      // under their feet
      for (const q of own.uSteps.value) if (q.w < 9) q.w += realDt;
      if (theyIn && walker.grounded) { stepAcc += walker.speed * realDt; if (stepAcc > 1.5 || (walker.landed > 0.3 && stepAcc > 0.4)) { own.uSteps.value[stepN = (stepN + 1) % STEPS].set(f.x, 0.55 + 0.9 * walker.landed, f.z, 0); stepAcc = 0; } }

      six += (wantSix - six) * Math.min(1, realDt * 8); if (six < 0.003) six = 0; U.uSix.value = six;
      dark += (wantDark - dark) * Math.min(1, realDt * 8);
      view.k += (wantView - view.k) * Math.min(1, realDt * (wantView ? (phase === 'sign' ? 10 : 30) : phase === 'open' ? 2.4 : 5));
      if (view.k < 0.004) view.k = 0;
    },
    tall: 720,
    resize(tall) { api.tall = tall; },
  };
  return api;
}

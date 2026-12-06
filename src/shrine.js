// The Shrine: a world of one's own, laid over this one. (pmar's, from his remix of this game: his request #5;
// made over by Patch in blendi/small-magic, and brought over here. src/domain.js is the other domain, Unlimited Void.)
//
// Held, the staff gathers it: a dark ring is written round their feet and the motes of it turn there. While it is
// held, they say which of the two it is to be (`choose`): let go without saying, and it comes to nothing.
// A dome of dark crimson rises from where they stand and closes over everything near; the day goes red and black.
// For some seconds everything inside it is cut, over and over. Then the dome falls away.
//   the first (0)   great Cleaves only (cleave.js `strike`), one a second or so, where they look, as strong and as
//                   far as their own, each with all of the Cleave's instant: the world stopped for it, and slow after.
//   the second (1)  great Cleaves three to the second, aimed at what stands in the dome, quick, the world going on;
//                   and cuts beyond number all through it, thin lines of red, white and black, a few of which cut
//                   what they cross and score the ground.
// How wide it is, is theirs to say while it waits (the wheel, or a pad's d-pad up and down): a vow. Drawn narrow it is
// the denser and the stronger, its cuts thicker on whatever is in it; drawn wide it is thin. It is kept for the next.
// In stopped time its cuts are not let fall: they are hung in the still air, one on another (web.js), and fall together
// when time moves. And it may be laid over Unlimited Void, or the Void over it: then the two push (clash.js).
import * as THREE from 'three';
import { AIR, GROUND } from './air.js';
import { SIGIL } from './sigil.js';

/** The two of it, in the order they are chosen by. */
export const KINDS = ['classic', 'shrine'];
/** The dome's radius (m); how long it takes to rise, how long it stands, how long it takes to fall (s). */
/** How wide it is: so wide unless changed (Domain held, and the wheel), between these. */
const R0 = 24, R_MIN = 10, R_MAX = 60;
/** (before it rises the world goes out, HUSH; of its rise, RING is its foot running out over the ground, and the rest its wall going up) */
/** (its end: FAN great Cleaves, one every FAN_EVERY; then the last, and LAST_HOLD after it the dome breaks; its pieces are FALL in falling) */
const FAN = 7, FAN_EVERY = 0.12, LAST_HOLD = 0.34;
const HUSH = 0.75, RING = 0.3, RISE = 0.95, LIVE = 6.2, FALL = 1.7, CUTS = 110, POOL = 3072, CUT_LIFE = 0.28;
/** The Shrine's slashes, a hundred to each great Cleave there was (s⁻¹), and how long each is (m). */
const SLASHES = 2600, SLASH_LEN = [2, 6];
/** What a slash takes from whom it crosses; how many of them are aimed through someone (the rest anywhere). */
const SLASH_DMG = 1, AIMED = 0.006;

/** How long between the Shrine's Cleaves (s of real time; the first comes as the dome closes); how wide each is (radians each side of what it is aimed at). */
const STRIKE = 0.38, SPAN = [0.22, 0.42];
/** Its floor of water: how deep it lies on the land (m); how many of its rings there can be at once. */
const LIFT = 0.13, DROPS = 16;

/** The Shrine's sky, as GLSL: what is seen at a place `vL` on the ball of it (see the wall, below). */
const SKYFN = /* glsl */ `
      vec3 shrineSky(vec3 vL, float flash, float written) {
        vec3 dir = normalize(vL); float h = dir.y;
        vec3 p = dir * vec3(2.4, 5.5, 2.4) + vec3(uNow * 0.035, 0.0, uNow * 0.02);
        float w1 = aNoise3(p * 1.3 + 7.0), w2 = aNoise3(p * 2.9 + vec3(w1 * 2.2, 3.0, w1));
        float cl = aNoise3(p * 2.0 + vec3(w1, w2, w1) * 1.7) * 0.62 + aNoise3(p * 5.5 + vec3(w2 * 2.0)) * 0.38;
        float band = smoothstep(0.05, 0.28, h) * (1.0 - smoothstep(0.5, 0.92, h));
        float cloud = smoothstep(0.45, 0.72, cl) * band, lit = pow(smoothstep(0.56, 0.88, cl), 2.0) * band;
        vec3 c = vec3(0.004, 0.0, 0.002);
        c = mix(c, vec3(0.5, 0.018, 0.03), cloud);
        c += vec3(1.5, 0.1, 0.08) * lit * (0.35 + 1.8 * flash);
        float sg = h > 0.2 && written > 0.0 ? sigil(vL.xz / 0.64, 7.0, -uNow * 0.5, written, 0.003) : 0.0;
        c += vec3(2.4, 0.16, 0.1) * sg * (0.7 + 0.9 * flash);
        c += vec3(2.4, 0.6, 0.5) * flash * 0.1;
        return c;
      }
`;
const SKY = 'uniform sampler2D tRunes;\n' + SIGIL + SKYFN;
/**
 * Pushed against by Unlimited Void (clash.js): how much of a place in it (as a point of its ball, its wall at 1) is
 * its own, more than nothing, or the Void's; and the seam of crimson and blue where the two meet. uOwn: whether it is
 * pushed on from inside the Void; from outside it; how much of it is its own; its clock.
 */
const CLASH = /* glsl */ `
      uniform vec4 uClash; uniform vec4 uOwn; uniform vec4 uDomeC;
      float clashHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float clashN(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(clashHash(i), clashHash(i + vec3(1, 0, 0)), f.x), mix(clashHash(i + vec3(0, 1, 0)), clashHash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(clashHash(i + vec3(0, 0, 1)), clashHash(i + vec3(1, 0, 1)), f.x), mix(clashHash(i + vec3(0, 1, 1)), clashHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      // (great slow patches, broken at their edges: the two are fighting over every hand of it)
      float clashOwn(vec3 q) { float n = clashN(q * 3.0 + vec3(0.0, uOwn.w * 0.6, 0.0)) * 0.66 + clashN(q * 9.0 - uOwn.w * 0.9) * 0.26 + clashN(q * 29.0 + uOwn.w * 2.3) * 0.08; return n - (1.0 - uOwn.z); }
      // (a hair of blue-white at the very edge, the Void's; and the Shrine's crimson bleeding back from it)
      vec3 clashSeam(float own) { return vec3(1.1, 1.3, 2.6) * exp(-own * own * 9000.0) * 1.3 + vec3(3.2, 0.3, 0.14) * exp(-own * own * 1400.0) * 0.38; }
`;

export function createShrine({ air, world, fx, ruin, scene, camera, cleave, heard, strikes = true, thrift = () => false, web = null, keep = false }) {
  // (its width as it was last vowed, kept from one visit to the next)
  let R = R0;
  if (keep) try { const r = Number(localStorage.getItem('small-magic.shrine.r')); if (r >= R_MIN && r <= R_MAX) R = r; } catch { /* nowhere to keep it */ }
  const U = air.uniforms, rnd = fx.rnd, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  // (what Unlimited Void pushing on it is to all of it: written by clash.js)
  const clashU = { uClash: { value: new THREE.Vector4() }, uOwn: { value: new THREE.Vector4(0, 0, 1, 0) }, uDomeC: { value: new THREE.Vector4(0, 0, 0, 1) } };

  // --- the dome: dark crimson, seen through, brighter at its foot and where it is seen edge-on ---
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 72, 0, Math.PI * 2, 0, Math.PI * 0.82), new THREE.ShaderMaterial({
    // (it writes depth: the page lays the day's far haze, and the sun's glare, over whatever is far, and with nothing written here that was its wall)
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
    uniforms: { ...shared(), ...clashU, uOn: { value: 0 }, uFlash: { value: 0 }, uGrow: { value: 2 }, uWritten: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() { vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + SKY + CLASH + /* glsl */ `
      uniform float uOn; uniform float uFlash; uniform float uGrow; uniform float uWritten; varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main() {
        // (as it rises, only so much of its wall is there yet: from its foot up to uGrow of its height)
        if (vL.y > uGrow) discard;
        // The inside of it is a place. A black sky; across it a band of slow crimson cloud, lit from within when a
        // great Cleave falls; a pale line of mist where it comes down to its floor; and overhead, turning, a circle
        // of runes written in red light. (It was a dark wall with bands on it.)
        vec3 c = shrineSky(vL, uFlash, uWritten);
        // (inside Unlimited Void, pushing on it: where it has the Void's sky is seen, behind; and a seam of light between them)
        if (uOwn.x > 0.5) { float own = clashOwn(vL); if (own < 0.0) discard; c += clashSeam(own) * (1.0 + 2.0 * uFlash); }
        // (the head of the wall as it climbs: a rim of light)
        float lead = uGrow < 1.2 ? smoothstep(0.1, 0.0, uGrow - vL.y) : 0.0;
        c += vec3(3.6, 0.5, 0.3) * lead;
        // (thick: from inside it, there is no world outside it. pmar's was a third as thick, a tint on the day)
        // (whole: the sun of the day outside is not to be seen through it)
        float a = min(1.0, uOn + lead);
        gl_FragColor = vec4(c, a);
      }`,
  }));
  dome.visible = false; dome.frustumCulled = false; dome.renderOrder = 8;
  scene.add(dome);

  // --- its wall, broken: the same sky, in pieces. They lie just inside the whole wall, unseen for it, until cracks of
  // light run along their edges; then the wall is gone and they fall, from the top of it down, turning, and are gone. ---
  const sgeo = new THREE.IcosahedronGeometry(0.992, 3);
  { const P = sgeo.attributes.position, n = P.count, aC = new Float32Array(n * 3), aR = new Float32Array(n * 4), aB = new Float32Array(n * 3);
    // (its corners moved about, each the same way in every piece that shares it: broken glass, not a net of even triangles)
    const J = (x, y, z, k) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453; return h - Math.floor(h) - 0.5; }, jv = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const x = Math.round(P.getX(i) * 1e3) / 1e3, y = Math.round(P.getY(i) * 1e3) / 1e3, z = Math.round(P.getZ(i) * 1e3) / 1e3; jv.set(x + J(x, y, z, 1) * 0.11, y + J(x, y, z, 2) * 0.11, z + J(x, y, z, 3) * 0.11).normalize().multiplyScalar(0.992); P.setXYZ(i, jv.x, jv.y, jv.z); }
    for (let i = 0; i < n; i += 3) {
      const cx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, cy = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, cz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, r = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (let k = 0; k < 3; k++) { aC.set([cx, cy, cz], (i + k) * 3); aR.set(r, (i + k) * 4); aB[(i + k) * 3 + k] = 1; }
    }
    sgeo.setAttribute('aC', new THREE.BufferAttribute(aC, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); sgeo.setAttribute('aB', new THREE.BufferAttribute(aB, 3)); }
  const shards = new THREE.Mesh(sgeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared(), ...clashU, uT: { value: 0 }, uCrack: { value: 0 }, uFlash: { value: 0 }, uWritten: { value: 1 } },
    vertexShader: /* glsl */ `attribute vec3 aC; attribute vec4 aR; attribute vec3 aB; uniform float uT; varying vec3 vL; varying vec3 vB; varying float vK; varying float vR;
      void main() {
        // (let go from the top down, each at a moment of its own; thrown out a little, turning, falling, and dwindling to nothing)
        float t = max(0.0, uT - (1.0 - aC.y) * 0.18 - aR.x * 0.25);
        vec3 ax = normalize(aR.yzw - 0.5 + 1e-3), l = position - aC;
        float an = t * (1.5 + 5.0 * aR.w), co = cos(an), si = sin(an);
        l = l * co + cross(ax, l) * si + ax * dot(ax, l) * (1.0 - co);
        l *= 1.0 - smoothstep(0.7, 1.25, t);
        vec3 at = aC * (1.0 + 0.12 * t) + vec3(0.0, -0.42 * t * t, 0.0);
        vL = normalize(position); vB = aB; vK = t; vR = aR.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + l, 1.0);
      }`,
    fragmentShader: AIR + SKY + CLASH + /* glsl */ `
      uniform float uCrack; uniform float uFlash; uniform float uWritten; varying vec3 vL; varying vec3 vB; varying float vK; varying float vR;
      void main() {
        vec3 c = shrineSky(vL, uFlash, uWritten);
        // (as the whole wall: where the Void has it, nothing; and the seam)
        if (uOwn.x > 0.5) { float own = clashOwn(vL); if (own < 0.0) discard; c += clashSeam(own); }
        // (the cracks: the edges of one piece after another lit, then of all of them; brightest as each is let go)
        float e = min(vB.x, min(vB.y, vB.z)), lit = smoothstep(vR - 0.1, vR + 0.05, uCrack * 1.15);
        c += vec3(3.4, 0.5, 0.35) * smoothstep(0.05, 0.0, e) * lit * (0.6 + 1.6 * step(0.0001, vK) * exp(-vK * 2.5));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  shards.visible = false; shards.frustumCulled = false;
  scene.add(shards);

  // --- its floor: black water, a hand deep over the land in it, and a mirror. It is laid on the land as the land
  // lies (smoothed: what stands a little proud of it is an island, what is a little hollow a pool), and what is seen
  // in it is the sky of the place, found where a look thrown back off the water meets the ball of the dome. ---
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...shared(), ...clashU, uW: { value: new THREE.Vector4() }, uWB: { value: new THREE.Vector4() }, uWC: { value: new THREE.Vector4() }, uWNow: { value: 0 }, uPond: { value: world.water ?? -99 }, uFeet: { value: new THREE.Vector4() },
      uSeg: { value: Array.from({ length: DROPS }, () => new THREE.Vector4()) }, uSegT: { value: Array.from({ length: DROPS }, () => new THREE.Vector2(-99, 0)) } },
    vertexShader: AIR + /* glsl */ `
      uniform vec4 uW; uniform vec4 uWB; uniform float uPond; varying vec3 vW;
      float landAt(vec2 xz) { return texture2D(tHeight, (xz - uMap.xy) * uMap.z).r; }
      void main() {
        vec2 xz = uW.xy + position.xz * uW.z; const float e = 1.3;
        float here = landAt(xz), y = (here * 2.0 + landAt(xz + vec2(e, 0.0)) + landAt(xz - vec2(e, 0.0)) + landAt(xz + vec2(0.0, e)) + landAt(xz - vec2(0.0, e))) / 6.0;
        // (uW.w: how far it has sunk, 0 to 1: as it goes it lies as the land does, hollows and all)
        y = mix(y, here, uW.w);
        vW = vec3(xz.x, max(y, uPond) + uWB.y, xz.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: AIR + GROUND + SKYFN + CLASH + /* glsl */ `
      // uW: its middle (x, z), how wide the dome is. uWB: how far it has run (of that), how deep it lies, how much of
      // the day is seen in it (as it goes), the flash of a great Cleave. uWC: how much of the wall is up, how much of
      // the circle overhead is written, how high the dome's middle is, how rough it is.
      uniform vec4 uW; uniform vec4 uWB; uniform vec4 uWC; uniform float uWNow; uniform vec4 uFeet; uniform vec4 uSeg[${DROPS}]; uniform vec2 uSegT[${DROPS}]; varying vec3 vW;
      void main() {
        vec2 xz = vW.xz; float r = length(xz - uW.xy) / uW.z;
        if (r > min(uWB.x, 0.992)) discard;
        float depth = vW.y - texture2D(tHeight, mapUv(xz)).r;
        if (depth < 0.0) discard;
        // (pushing on Unlimited Void: inside it, its floor where the Void has the place; outside it, none under its shell)
        float clashS = 0.0;
        if (uOwn.x > 0.5) { float own = clashOwn((vW - vec3(uW.x, uWC.z, uW.y)) / uW.z); if (own < 0.0) discard; clashS = exp(-own * own * 900.0); }
        if (uOwn.y > 0.5 && length(vW - uClash.xyz) < uClash.w + 0.25) discard;
        // How it slopes, here: it is never quite still (four slow swells, each bent out of true), and a great Cleave shakes it
        vec2 sl = vec2(0.0); float glow = 0.0, wp = aNoise(xz * 0.35 + 5.0) * 6.283;
        vec2 k1 = vec2(1.9, 0.75), k2 = vec2(-1.35, 3.4), k3 = vec2(4.1, -4.7), k4 = vec2(-9.5, -2.4);
        sl += k1 * cos(dot(xz, k1) + uWNow * 0.9 + wp) * 0.010 + k2 * cos(dot(xz, k2) - uWNow * 1.3 + wp * 1.7) * 0.006;
        sl += k3 * cos(dot(xz, k3) + uWNow * 2.1 + wp * 0.6) * 0.0035 + k4 * cos(dot(xz, k4) - uWNow * 3.0 + wp * 2.3) * 0.002;
        sl *= uWC.w;
        // rings: from each line a cut drew on it, going out, widening, dying; and for an instant the line itself, alight
        for (int i = 0; i < ${DROPS}; i++) {
          float age = uWNow - uSegT[i].x, str = uSegT[i].y;
          if (age < 0.0 || age > 3.0 || str <= 0.0) continue;
          vec2 a = uSeg[i].xy, ab = uSeg[i].zw - a, ap = xz - a;
          vec2 dv = ap - ab * clamp(dot(ap, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0); float d = length(dv);
          float front = 0.2 + age * 4.4, x = d - front, L = 0.8 + 1.5 * age;
          float amp = str * exp(-age * 1.8) / (1.0 + 0.2 * front) * smoothstep(-L, -L * 0.55, x) * (1.0 - smoothstep(-0.1, 0.06, x));
          sl += (dv / max(d, 0.03)) * amp * cos(x * 8.5) * 0.32;
          glow += str * exp(-age * 9.0) * (1.0 - smoothstep(0.0, 0.04 + age * 0.8, d));
        }
        // and from whoever stands in it
        { vec2 dv = xz - uFeet.xy; float d = length(dv); sl += (dv / max(d, 0.05)) * cos(d * 7.5 - uWNow * 6.5) * uFeet.w * smoothstep(0.05, 0.3, d) * (1.0 - smoothstep(0.4, 3.4, d)); }
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)), V = normalize(cameraPosition - vW);
        vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y) + 0.015; Rf = normalize(Rf);
        // what a look thrown back off it meets: the wall of the dome, there
        vec3 q = (vW - vec3(uW.x, uWC.z, uW.y)) / uW.z;
        float bq = dot(q, Rf); vec3 vL = q + Rf * (-bq + sqrt(max(bq * bq - dot(q, q) + 1.0, 0.0)));
        vec3 sky = shrineSky(vL, uWB.w * 0.3, uWC.y);
        // (while the wall climbs, only so much of it is there to be seen: and the light at its head)
        if (uWC.x < 1.2) sky = sky * step(vL.y, uWC.x) + vec3(3.6, 0.5, 0.3) * smoothstep(0.1, 0.0, abs(uWC.x - vL.y));
        // (as it goes, the day is in it again)
        sky = mix(sky, mix(uHaze, uSkyCol * 1.3, clamp(Rf.y * 1.5, 0.0, 1.0)) * 0.85, uWB.z);
        float fres = pow(1.0 - max(dot(V, N), 0.0), 3.0), mirror = 0.3 + 0.7 * fres;
        // black, with the circles of the place alight under it (bent by its swell), and the sky on it
        vec3 col = vec3(0.003, 0.0, 0.0015) + min(sealLight(xz + N.xz * 0.7) * 0.16, vec3(0.3, 0.022, 0.015)) * (1.0 - mirror) * (1.0 - uWB.z);
        col += sky * mirror;
        col += vec3(2.4, 0.18, 0.11) * min(glow, 1.2);
        // a thin line of light where it meets the land, and at its edge as it runs out
        col += vec3(1.3, 0.09, 0.06) * (1.0 - smoothstep(0.0, 0.045, depth + (aNoise(xz * 5.0 + uWNow * 0.3) - 0.5) * 0.03)) * 0.4 * (1.0 - uWB.z);
        if (uWB.x < 0.999) col += vec3(3.6, 0.5, 0.3) * smoothstep(0.05, 0.0, uWB.x - r);
        col += vec3(2.4, 0.3, 0.2) * clashS * 0.6;
        // (nothing of it is given to the picture's alpha: that is how what is drawn in it knows where it is)
        gl_FragColor = vec4(col, 0.0);
      }`,
  }));
  water.visible = false; water.frustumCulled = false;
  scene.add(water);

  // --- the cuts: thin lines, drawn out from one end in an instant, white-hot in the middle and red at their edges ---
  const cg = new THREE.InstancedBufferGeometry();
  // (a strip of a dozen pieces along it, so that it can be drawn thin at its ends and broad in its middle: a quad of
  // its two ends alone was nothing wide anywhere, and not one cut was ever seen)
  { const pos = [], idx = [], N = 12; for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0); for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); }
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3), aB = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3), aT = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 2), 2), aW = new THREE.InstancedBufferAttribute(new Float32Array(POOL).fill(1), 1), aK = new THREE.InstancedBufferAttribute(new Float32Array(POOL), 1);
  for (const a of [aA, aB, aT, aW, aK]) a.setUsage(THREE.DynamicDrawUsage);
  cg.setAttribute('aA', aA); cg.setAttribute('aB', aB); cg.setAttribute('aT', aT); cg.setAttribute('aW', aW); cg.setAttribute('aK', aK);
  cg.instanceCount = POOL;
  const cuts = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    // (in stopped time what is cut hangs, and keeps its colours: its alpha is taken out of the picture's, as web.js's is. See `gleam`)
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...clashU, uNowCut: { value: 0 } },
    vertexShader: CLASH + /* glsl */ `
      attribute vec3 aA; attribute vec3 aB; attribute vec2 aT; attribute float aW; attribute float aK; uniform float uNowCut; varying float vY; varying float vOn; varying float vX; varying float vK;
      void main() {
        float age = uNowCut - aT.x, u = age / aT.y;
        // (drawn out from its first end in a few hundredths of a second; then thinning to nothing)
        float head = clamp(age / 0.035, 0.0, 1.0), on = step(0.0, age) * (1.0 - smoothstep(0.35, 1.0, u)) * step(u, 1.0);
        // (an empty place, written -99 when all was put away, is nothing)
        on *= step(-50.0, aT.x) * step(0.0, aT.y);
        // (and none where Unlimited Void has the place)
        if (uOwn.x > 0.5 && clashOwn((mix(aA, aB, 0.5) - uDomeC.xyz) / uDomeC.w) < 0.0) on = 0.0;
        vec3 p = mix(aA, aA + (aB - aA) * head, position.x);
        vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
        // (a blade's line, not a lens: thin, drawn to a point at either end)
        float w = aW * (0.022 + 0.0022 * distance(cameraPosition, p)) * pow(sin(3.14159 * position.x), 1.8) * (1.0 + 0.8 * (1.0 - smoothstep(0.0, 0.3, u)));
        p += across * position.y * w * on;
        vY = position.y; vOn = on; vX = position.x; vK = aK;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vY; varying float vOn; varying float vX; varying float vK;
      // (red hot at its heart, and edged in black, so that it is read against the day as well as against the dark)
      void main() {
        float k = 1.0 - abs(vY); if (vOn <= 0.0) discard;
        // three palettes: red edged in black; white-hot edged in red; black edged in red, a gash of night
        vec3 red = mix(vec3(0.015, 0.0, 0.004), vec3(3.2, 0.12, 0.06), smoothstep(0.35, 0.7, k)) + vec3(2.0, 0.5, 0.35) * pow(k, 8.0);
        vec3 white = mix(vec3(1.4, 0.06, 0.04), vec3(3.4, 3.2, 3.1), smoothstep(0.45, 0.8, k));
        vec3 black = mix(vec3(2.2, 0.08, 0.05), vec3(0.01, 0.0, 0.0), smoothstep(0.3, 0.6, k));
        vec3 c = vK < 0.5 ? red : vK < 1.5 ? white : black;
        gl_FragColor = vec4(c, smoothstep(0.0, 0.25, k) * vOn);
      }`,
  }));
  cuts.frustumCulled = false; cuts.visible = false; cuts.renderOrder = 10;
  scene.add(cuts);

  // --- the cuts, seen in the water: each drawn again upside down under it, and only where the water is (the water
  // gives nothing to the picture's alpha; everything else gives all of it, and these are added by what is missing). ---
  const mirror = new THREE.Mesh(cg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { ...shared(), ...clashU, uNowCut: cuts.material.uniforms.uNowCut, uWB: water.material.uniforms.uWB, uPond: water.material.uniforms.uPond },
    vertexShader: AIR + CLASH + /* glsl */ `
      attribute vec3 aA; attribute vec3 aB; attribute vec2 aT; attribute float aW; attribute float aK; uniform float uNowCut; uniform vec4 uWB; uniform float uPond; varying float vY; varying float vOn; varying float vK; varying float vF;
      float levelAt(vec2 xz) { return max(texture2D(tHeight, (xz - uMap.xy) * uMap.z).r, uPond) + uWB.y; }
      void main() {
        float age = uNowCut - aT.x, u = age / aT.y;
        float head = clamp(age / 0.035, 0.0, 1.0), on = step(0.0, age) * (1.0 - smoothstep(0.35, 1.0, u)) * step(u, 1.0);
        on *= step(-50.0, aT.x) * step(0.0, aT.y);
        if (uOwn.x > 0.5 && clashOwn((mix(aA, aB, 0.5) - uDomeC.xyz) / uDomeC.w) < 0.0) on = 0.0;
        vec3 a = aA, b = aB; a.y = 2.0 * levelAt(a.xz) - a.y; b.y = 2.0 * levelAt(b.xz) - b.y;
        vec3 p = mix(a, a + (b - a) * head, position.x);
        // (in water that is never quite still)
        p.xz += vec2(sin(p.y * 4.0 + uNow * 3.1 + p.x * 1.7), cos(p.y * 3.3 - uNow * 2.7 + p.z * 1.9)) * 0.045;
        vec3 across = normalize(cross(b - a + 1e-4, cameraPosition - p));
        float w = aW * (0.03 + 0.003 * distance(cameraPosition, p)) * pow(sin(3.14159 * position.x), 1.8) * (1.0 + 0.8 * (1.0 - smoothstep(0.0, 0.3, u)));
        p += across * position.y * w * on;
        // (as the water is a better mirror the flatter it is looked along)
        vY = position.y; vOn = on; vK = aK; vF = 0.36 + 0.64 * pow(1.0 - clamp(abs(normalize(cameraPosition - p).y), 0.0, 1.0), 3.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vY; varying float vOn; varying float vK; varying float vF;
      void main() {
        float k = 1.0 - abs(vY); if (vOn <= 0.0) discard;
        vec3 red = vec3(3.2, 0.12, 0.06) * smoothstep(0.35, 0.7, k) + vec3(2.0, 0.5, 0.35) * pow(k, 8.0);
        vec3 white = mix(vec3(1.4, 0.06, 0.04), vec3(3.4, 3.2, 3.1), smoothstep(0.45, 0.8, k));
        vec3 black = vec3(2.2, 0.08, 0.05) * (1.0 - smoothstep(0.3, 0.6, k));
        vec3 c = vK < 0.5 ? red : vK < 1.5 ? white : black;
        gl_FragColor = vec4(c * smoothstep(0.0, 0.25, k) * vOn * vF * 0.8, 1.0);
      }`,
  }));
  mirror.frustumCulled = false; mirror.visible = false; mirror.renderOrder = 1;
  scene.add(mirror);

  const C = V(), tmp = V(), A = V(), B = V(), D = V(), D2 = V(), struck = V();
  const hooks = { victims: null };
  // (asked once a frame: whoever may be hurt; the trees in the dome, once a second)
  let cutHeardAt = -9, frameVictims = [], domeTrees = [], treesAt = -9;
  const light = { x: 0, y: -999, z: 0, r: 1, c: [1, 1, 1], power: 0 };
  let phase = 'idle', kind = null, since = 0, real = 0, choosing = 0, next = 0, clock = 0, made = 0, lastCut = -99, gashes = 0, cool = 0, slashedAt = 0;
  let dark = 0, white = 0, shake = 0, fov = 0, flash = 0, nextStrike = 0, struckN = 0, chosen = null, black = 0, spread = 0, ink = 0, inkT = 0, grade = 0, within = 0, written = 0, fin = 0, lastAt = 0, crack = 0, hushHeld = 0;
  // (the rings of runes on its floor, inside the great one: how wide, of its width, and the corners of each one's figure)
  const RINGS = [[0.62, 7], [0.34, 5], [0.13, 3]];
  // (and, while it waits, two more: how wide it is to be, in its red; and the wall of Unlimited Void, if that stands, in blue)
  const ringsOut = () => { for (let i = 0; i < RINGS.length + 2; i++) U.uRing.value[i].w = 0; };
  const unshow = () => { U.uRing.value[3].w = 0; U.uRing.value[4].w = 0; };
  // (frames of ink the page is to print, each a twenty-fourth of a second: 1, black on red; -1, red on black)
  const inks = [];
  const fwd = V(), aimAt = V(), d0 = V(), d1 = V(), across = V();
  // (the water: whether there is any, how far it has run (m), when a cut last ran into it, its rings, and who wades)
  let wet = false, flooded = 0, wetAt = -9, segN = 0, pace = 0, stillOnly = false, dryOnly = false;
  // The vow: what its width makes of it (set as it is called). How many of the slashes are aimed through someone; what
  // each takes; how often its Cleaves come; how many gashes the ground may have at once; how many slashes, for its width.
  let aimed = AIMED, slashDmg = SLASH_DMG, strikeEvery = STRIKE, gashMost = 4, thick = 1, rateK = 1;
  // (and the clock on the wall, for what is heard of the vow; how far the last word of it still shows)
  let wall = 0, vowHeard = -9, vowPulse = 0;
  // Pushed on by Unlimited Void (clash.js), while it is: { outer, C, R, crack }.
  let contest = null;
  // In stopped time (web.js): how many of its cuts are owed to the still air, and its great Cleaves; where whoever stopped it has been walking.
  let webAcc = 0, greatAcc = 0, greats = 0, trailAt = 0;
  const trail = [], cues = [], hooks2 = { voidAt: null };
  // (its cuts in the alpha of the picture as they hang in stopped time, and as anything else when it moves)
  const gleam = { blending: THREE.CustomBlending }, plain = { blending: THREE.NormalBlending };
  const wu = water.material.uniforms, sv = V(), feetWas = V();
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** How high the water lies at a place. */
  const level = (x, z) => Math.max(world.ground(x, z), world.water ?? -99) + LIFT;
  /** Rings go out over the water from a line on it (or a point: both ends the same), so strong. */
  const ripple = (ax, az, bx, bz, strength) => { const i = segN++ % DROPS; wu.uSeg.value[i].set(ax, az, bx, bz); wu.uSegT.value[i].set(clock, strength); };
  /** Drops thrown up from a place on it. */
  const drops = (x, y, z, n, up) => { for (let q = 0; q < n; q++) fx.spawn({ kind: 1, x: x + rnd(0.25), y: y + 0.05, z: z + rnd(0.25), vx: rnd(1.6 + up * 0.25), vy: up * (0.45 + 0.55 * Math.random()), vz: rnd(1.6 + up * 0.25), life: 0.35 + 0.35 * Math.random(), size: [0.06, 0.018], colour: Math.random() < 0.7 ? [1, 0.2, 0.15] : [1, 0.8, 0.75], alpha: 0.85, grav: -11, drag: 0.4 }); };
  /** A great Cleave's sheet (from the eye, between two ways) where it comes down across the water: a wall of spray along that line, and a great ring. */
  function sheetSplash(eye, e0, e1, strength, reach) {
    if (!wet) return;
    let first = null, last = null;
    for (let k = 0; k <= 12; k++) {
      sv.copy(e0).lerp(e1, k / 12).normalize();
      if (sv.y > -0.03) continue;
      let t = (eye.y - (C.y + LIFT)) / -sv.y;
      t = (eye.y - level(eye.x + sv.x * t, eye.z + sv.z * t)) / -sv.y;
      const x = eye.x + sv.x * t, z = eye.z + sv.z * t;
      if (t > reach || Math.hypot(x - C.x, z - C.z) > flooded) continue;
      const at = V(x, level(x, z), z); first ??= at; last = at;
    }
    if (!first) return;
    ripple(first.x, first.z, last.x, last.z, strength);
    const n = Math.round(60 * strength);
    for (let q = 0; q < n; q++) { const u = Math.random(), x = first.x + (last.x - first.x) * u, z = first.z + (last.z - first.z) * u; drops(x, level(x, z), z, 2, 4 + 5 * strength * Math.random()); if (q % 5 === 0) fx.spawn({ kind: 2, x, y: level(x, z) + 0.3, z, vx: rnd(1), vy: 1 + 1.5 * Math.random(), vz: rnd(1), life: 0.9 + 0.6 * Math.random(), size: [0.5, 2.2], colour: [0.26, 0.05, 0.05], alpha: 0.3, drag: 1 }); }
    heard?.('shrine', { what: 'splash', big: strength, p: first.clone().lerp(last, 0.5) });
  }
  // (for whoever asks what is underfoot: sound.js)
  world.flooded = (x, z) => wet && Math.hypot(x - C.x, z - C.z) < flooded - 0.3;
  aT.array.fill(-99); for (let i = 0; i < POOL; i++) aT.array[i * 2 + 1] = CUT_LIFE;

  /**
   * One of the Shrine's Cleaves: a true Cleave from the eye, across something in the dome that is before it (a block,
   * a tree, else anywhere in it ahead), reaching no further than the dome. Says whether it went.
   */
  /** A true Cleave from the eye, across something in the dome before it (else anywhere ahead in it), with all of its instant and its circles, in black and red. Says whether it went. */
  function strike(eye) {
    if (!cleave || cleave.phase !== 'idle') return false;
    camera.getWorldDirection(fwd);
    // (the first Shrine's: where they look, as their own Cleave would go, as strong, as far)
    if (kind === 'classic') {
      across.crossVectors(fwd, V(0, 1, 0)).normalize().applyAxisAngle(fwd, Math.random() * Math.PI);
      const h = Math.tan(SPAN[0] + (SPAN[1] - SPAN[0]) * Math.random());
      d0.copy(fwd).addScaledVector(across, -h).normalize(); d1.copy(fwd).addScaledVector(across, h).normalize();
      cleave.strike(eye.clone(), d0, d1, { red: 1, circle: true, after: true, hold: false, pace: 1.5 });
      sheetSplash(eye, d0, d1, 1.3, R * 2);
      struckN++;
      return true;
    }
    let ok = false;
    for (let n = 0; n < 14 && !ok; n++) {
      aim(aimAt);
      tmp.copy(aimAt).sub(eye);
      const d = tmp.length();
      ok = d > 4 && d < R * 2 && tmp.normalize().dot(fwd) > Math.cos(0.5);
    }
    if (!ok) { tmp.copy(fwd).applyAxisAngle(V(0, 1, 0), rnd(0.35)); tmp.y += rnd(0.2) - 0.12; tmp.normalize(); }
    across.crossVectors(tmp, V(0, 1, 0)).normalize().applyAxisAngle(tmp, Math.random() * Math.PI);
    const h = Math.tan(SPAN[0] + (SPAN[1] - SPAN[0]) * Math.random());
    d0.copy(tmp).addScaledVector(across, -h).normalize(); d1.copy(tmp).addScaledVector(across, h).normalize();
    // (no slowing of the world after it: with one every second the world would never be at its own pace)
    // (the first Shrine's: each with the whole of its instant, the world stopped for it and slow after; now's: quick, the world going on)
    cleave.strike(eye.clone(), d0, d1, { reach: R * 1.6, red: 1, circle: true, after: false, pace: 4, stops: false, hold: false });
    sheetSplash(eye, d0, d1, 0.8, R * 1.6);
    struckN++;
    return true;
  }

  /**
   * One of the fan at its end (the k-th; `last`, the one after them all): a true Cleave from the eye across what they
   * look at, wide, at a slant of its own, to past the wall. What it cuts hangs. The land is left alone.
   */
  // (on a slow card, `thrift`, every other one of the fan is only seen: eight Cleaves' cutting in a second was half its frames)
  // (while they have a Cleave of their own out, the fan waits for it: it is not taken from their hand. Says whether it went.)
  function fanCut(k, last) {
    if (!cleave) return true;
    if (cleave.phase === 'aim' || cleave.phase === 'draw') return false;
    camera.getWorldDirection(fwd);
    tmp.copy(fwd);
    if (!last) { tmp.applyAxisAngle(V(0, 1, 0), rnd(0.3)); tmp.y += rnd(0.2); tmp.normalize(); }
    const roll = last ? rnd(0.1) : (((k * 77) % 180) * Math.PI) / 180 + rnd(0.1);
    across.crossVectors(tmp, V(0, 1, 0)).normalize().applyAxisAngle(tmp, roll);
    const h = Math.tan(last ? 0.62 : 0.5);
    d0.copy(tmp).addScaledVector(across, -h).normalize(); d1.copy(tmp).addScaledVector(across, h).normalize();
    cleave.strike(camera.position.clone(), d0, d1, last ? { reach: R * 2, red: 1, circle: true, after: true, pace: 1.5, stops: true, hold: true, lands: false } : { reach: R * 2, red: 1, circle: false, after: false, pace: 6, stops: false, hold: true, lands: false, harm: !(thrift() && k % 2) });
    sheetSplash(camera.position, d0, d1, last ? 2.2 : 1, R * 2);
    struckN++;
    return true;
  }

  /** One cut, from a to b. */
  function cut(a, b, slash = true, thick = 1) {
    const i = made++ % POOL; lastCut = clock;
    aA.array.set([a.x, a.y, a.z], i * 3); aB.array.set([b.x, b.y, b.z], i * 3); aT.array[i * 2] = clock; aT.array[i * 2 + 1] = CUT_LIFE * (0.7 + 0.6 * Math.random());
    aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = true;
    // what it crosses comes apart
    aW.array[i] = thick; aW.needsUpdate = true;
    // (whoever it passes through is hurt)
    if (thick < 1.5) for (const v of frameVictims) { const ab = tmp.copy(b).sub(a), t = Math.max(0, Math.min(1, D2.copy(v.p).sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()))); if (D2.copy(a).addScaledVector(ab, t).distanceTo(v.p) < 0.9) v.hurt(slashDmg); }
    const pick = Math.random(); aK.array[i] = pick < 0.5 ? 0 : pick < 0.8 ? 1 : 2; aK.needsUpdate = true;
    const hit = slash && ruin ? ruin.slash(a, b, 0.35, 4 + 4 * Math.random()) : 0;
    // sparks off it, and dust where it met something
    tmp.copy(a).lerp(b, Math.random());
    if (Math.random() < 0.05) for (let q = 0; q < 2; q++) fx.spawn({ kind: 1, x: tmp.x, y: tmp.y, z: tmp.z, vx: rnd(5), vy: rnd(5), vz: rnd(5), life: 0.2 + 0.2 * Math.random(), size: [0.05, 0.012], colour: Math.random() < 0.5 ? [1, 0.25, 0.12] : [1, 0.9, 0.85], drag: 2 });
    if (hit && Math.random() < 0.3) for (let q = 0; q < 1; q++) fx.spawn({ kind: 2, x: tmp.x + rnd(0.6), y: tmp.y, z: tmp.z + rnd(0.6), vx: rnd(1), vy: 0.6 + Math.random(), vz: rnd(1), life: 1 + Math.random(), size: [0.4, 1.6], colour: [0.75, 0.68, 0.62], alpha: 0.3, drag: 1 });
    // where it runs into the ground, the turf is scored (a few times a second, no more: each is the ground laid again)
    const ga = world.ground(a.x, a.z), gb = world.ground(b.x, b.z);
    if (world.digs && (a.y < ga + 0.15 || b.y < gb + 0.15) && gashes > 0 && Math.max(ga, gb) > world.water) {
      gashes--;
      world.gash([[a.x, a.z], [b.x, b.z]], 0.3, 0.75, { lip: 0.08, small: 2, relay: false });
      if (!wet) for (let q = 0; q < 10; q++) { const t = Math.random(), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; fx.spawn({ kind: 4, x, y: world.ground(x, z) + 0.2, z, vx: rnd(2), vy: 1.5 + 2 * Math.random(), vz: rnd(2), life: 1 + Math.random(), size: [0.07, 0.07], colour: [0.3, 0.62, 0.12], grav: -5, drag: 0.8, rot: Math.random() * 6.283, spin: rnd(9) }); }
    }
    // where it runs into the water: a line of spray, rings going out from it (a dozen times a second, no more)
    if (wet && clock - wetAt > 0.085 && (a.y < ga + LIFT + 0.1 || b.y < gb + LIFT + 0.1) && Math.hypot((a.x + b.x) / 2 - C.x, (a.z + b.z) / 2 - C.z) < flooded) {
      wetAt = clock;
      ripple(a.x, a.z, b.x, b.z, 0.2 + 0.2 * Math.random());
      for (let q = 0; q < 12; q++) { const t = Math.random(), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; drops(x, level(x, z), z, 3, 2.5 + 3 * Math.random()); if (q % 4 === 0) fx.spawn({ kind: 2, x, y: level(x, z) + 0.2, z, vx: rnd(0.6), vy: 0.8 + Math.random(), vz: rnd(0.6), life: 0.7 + 0.5 * Math.random(), size: [0.3, 1.3], colour: [0.3, 0.06, 0.06], alpha: 0.28, drag: 1.2 }); }
      heard?.('shrine', { what: 'plash', p: tmp.clone() });
    }
    if (hit > 3 && clock - slashedAt > 0.12) { slashedAt = clock; heard?.('shrine', { what: 'hit', n: hit }); }
    if (clock - cutHeardAt > 0.08) { cutHeardAt = clock; heard?.('shrine', { what: 'cut', p: tmp.clone() }); }
    return hit;
  }

  /** Somewhere in the dome to cut: at a block or a tree, more often than not, else anywhere in it, never at their feet. */
  function aim(out) {
    const r = Math.random();
    if (r < 0.5 && ruin) { const p = ruin.someNear(C, R * 0.92); if (p) return out.set(p.x + rnd(0.6), p.y + rnd(0.6), p.z + rnd(0.6)); }
    if (r < 0.65) { const ts = domeTrees.length || clock - treesAt < 1 ? domeTrees : world.trees.filter((t, k) => k && !t.gone && Math.hypot(t.x - C.x, t.z - C.z) < R * 0.9); if (ts.length) { const t = ts[Math.floor(Math.random() * ts.length)]; return out.set(t.x + rnd(0.5), t.y + 0.5 + Math.random() * Math.min(6, t.h ?? 6), t.z + rnd(0.5)); } }
    for (let n = 0; n < 8; n++) {
      const a = Math.random() * 6.283, d = 3 + (R * 0.9 - 3) * Math.sqrt(Math.random()), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d;
      out.set(x, Math.max(world.ground(x, z), world.water) + 0.1 + Math.random() * Math.random() * 7, z);
      if (Math.hypot(x - C.x, z - C.z) > 3) return out;
    }
    return out;
  }

  function start(k, feet) {
    kind = k; phase = 'hush'; since = 0; real = 0; next = 0; gashes = 0; nextStrike = 0; struckN = 0; black = 0; inks.length = 0; unshow();
    C.copy(feet); C.y = Math.max(world.ground(C.x, C.z), world.water);
    // The vow made: narrower, it is the denser (as it is: as many cuts in less of the world) and each of them the
    // stronger, more of them aimed, and its Cleaves quicker; wider, slower and thinner, and fewer cuts than that.
    const vk = Math.max(0.4, Math.min(2.4, R0 / R));
    aimed = AIMED * vk; slashDmg = SLASH_DMG * vk ** 0.8; strikeEvery = STRIKE * Math.sqrt(1 / vk); gashMost = 4 * Math.min(1.5, vk);
    rateK = R > 40 ? (R0 / R) ** 0.6 : 1; thick = R > 40 ? 0.8 : 1;
    webAcc = 0; greatAcc = 0; greats = 0; trail.length = 0;
    if (keep) try { localStorage.setItem('small-magic.shrine.r', String(R)); } catch { /* nowhere to keep it */ }
    heard?.('shrine', { what: 'hush', kind }); cues.push('shrine');
  }
  /**
   * In stopped time, one of its cuts hung in the still air rather than let fall (web.js): before the eye, through
   * whoever is in it (a cage of them), along the stone, over the ground, and across the way whoever stopped time walks.
   */
  function weave(victims) {
    for (let tries = 0; tries < 2; tries++) {
      const r = Math.random();
      let len = SLASH_LEN[0] + (SLASH_LEN[1] - SLASH_LEN[0]) * Math.random();
      D.set(rnd(1), rnd(0.6), rnd(1)).normalize();
      if (r < 0.25 && victims.length) {
        // (through the middle of one of them, every way: they hang in a net of it)
        const v = victims[Math.floor(Math.random() * victims.length)];
        A.copy(v.p).add(tmp.set(rnd(0.35), rnd(0.6), rnd(0.35))); len = 2 + 2 * Math.random(); D.set(rnd(1), rnd(1), rnd(1)).normalize();
      } else if (r < 0.4 && ruin) { const p = ruin.someNear(C, R * 0.92); if (p) A.set(p.x + rnd(0.6), p.y + rnd(0.6), p.z + rnd(0.6)); else aim(A); }
      else if (r < 0.5) { const a = Math.random() * 6.283, d = 2 + (R * 0.9 - 2) * Math.sqrt(Math.random()), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; A.set(x, Math.max(world.ground(x, z), world.water) + 0.05 + 0.4 * Math.random(), z); D.y *= 0.2; D.normalize(); }
      else if (r < 0.6 && trail.length) { const f = trail[Math.floor(Math.random() * trail.length)]; A.set(f.x + rnd(0.8), f.y + 0.3 + 1.5 * Math.random(), f.z + rnd(0.8)); len = 1.5 + 2.5 * Math.random(); }
      else { camera.getWorldDirection(fwd); A.copy(camera.position).addScaledVector(fwd, 3 + 11 * Math.random()).add(tmp.set(rnd(5), rnd(2.5), rnd(5))); }
      B.copy(A).addScaledVector(D, len / 2); A.addScaledVector(D, -len / 2);
      // (none of it where it would not be: past its wall, or in the Void it pushes on from outside)
      tmp.copy(A).lerp(B, 0.5);
      if (tmp.distanceTo(C) > R * 0.98) continue;
      if (contest?.outer && tmp.distanceTo(contest.C) < contest.R + 0.5) continue;
      return web.add(A, B, (0.55 + 0.45 * Math.random()) * thick, 0, true);
    }
    return false;
  }
  /** One of its great Cleaves, hung in stopped time as a sheet (web.js): it falls as one when time moves. */
  function weaveGreat(eye) {
    camera.getWorldDirection(fwd);
    let ok = false;
    for (let n = 0; n < 10 && !ok; n++) { aim(aimAt); tmp.copy(aimAt).sub(eye); const d = tmp.length(); ok = d > 4 && d < R * 2 && tmp.normalize().dot(fwd) > Math.cos(0.6); }
    if (!ok) { tmp.copy(fwd).applyAxisAngle(V(0, 1, 0), rnd(0.35)); tmp.y += rnd(0.2) - 0.12; tmp.normalize(); }
    across.crossVectors(tmp, V(0, 1, 0)).normalize().applyAxisAngle(tmp, Math.random() * Math.PI);
    const h = Math.tan(SPAN[0] + (SPAN[1] - SPAN[0]) * Math.random());
    d0.copy(tmp).addScaledVector(across, -h).normalize(); d1.copy(tmp).addScaledVector(across, h).normalize();
    const n = V().crossVectors(d0, d1).normalize(), e1 = d0.clone(), e2 = V().crossVectors(n, e1).normalize();
    return web.sheet({ eye: eye.clone(), n, e1, e2, theta: Math.atan2(d1.dot(e2), d1.dot(e1)), reach: R * 1.6 }, { harm: true, great: true });
  }
  /** It breaks before its time, from a place (Unlimited Void has had the better of it: clash.js; or he who has learned it). */
  function breakEarly() {
    if (phase !== 'rise' && phase !== 'live' && phase !== 'finale') return false;
    phase = 'fall'; since = 0; real = 0; crack = 1; flash = 1; shake = 1; fov = 9; inks.push(1, -1); inkT = 0; contest = null;
    heard?.('shrine', { what: 'end' }); heard?.('shrine', { what: 'shatter' }); heard?.('shrine', { what: 'drain' });
    return true;
  }
  /** The hush is over: it is called. */
  function snap() {
    phase = 'rise'; since = 0; real = 0; black = 0; fov = 11; shake = 1; inks.push(-1, 1); inkT = 0;
    heard?.('shrine', { what: 'expand', kind });
    heard?.('shrine', { what: 'flood' });
    for (let i = 0; i < 160; i++) { const a = Math.random() * 6.283, s = 8 + 20 * Math.random(); fx.spawn({ kind: 1, x: C.x, y: C.y + 0.5, z: C.z, vx: Math.cos(a) * s, vy: rnd(3), vz: Math.sin(a) * s, life: 0.5 + 0.5 * Math.random(), size: [0.08, 0.02], colour: [1, 0.15, 0.08], drag: 1.5 }); }
  }

  const api = {
    /** idle, choose (held, waiting to be told which), hush (the world going out), rise, live, finale (the fan of Cleaves at its end), fall (broken, its pieces coming down). */
    get phase() { return phase; },
    get busy() { return phase !== 'idle'; },
    /** How it shows on the spell's rim: pulsing while it waits, full while it stands. */
    get charge() { return phase === 'choose' ? 0.5 + 0.5 * Math.sin(choosing * 6) ** 2 : phase === 'hush' || phase === 'rise' || phase === 'live' || phase === 'finale' ? 1 : 0; },
    get centre() { return C; }, get radius() { return R; },
    /** Its size, from the next (or this one, as it stands): between 10 and 60 m. */
    get size() { return R; }, set size(v) { R = Math.max(R_MIN, Math.min(R_MAX, v)); },
    /**
     * The vow, while it waits: drawn so much wider (or narrower, less than nothing), between 10 and 60 m. Says whether
     * it was heard (only while it waits).
     */
    vow(dm) {
      if (phase !== 'choose' || !dm) return false;
      const was = R; R = Math.max(R_MIN, Math.min(R_MAX, R + dm));
      if (R !== was) {
        vowPulse = 1;
        // (a ring of motes thrown out at the width it is now)
        for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + Math.random() * 0.1, x = C.x + Math.cos(a) * R, z = C.z + Math.sin(a) * R; fx.spawn({ kind: 3, x, y: Math.max(world.ground(x, z), world.water ?? -99) + 0.15, z, vx: Math.cos(a) * 2.5 * Math.sign(R - was), vy: 0.6, vz: Math.sin(a) * 2.5 * Math.sign(R - was), life: 0.5, size: [0.16, 0.05], colour: i % 3 ? [1, 0.12, 0.08] : [1, 0.8, 0.7] }); }
      }
      if (wall - vowHeard > 1 / 12) { vowHeard = wall; heard?.('shrine', { what: 'vow', r: R, by: R - was, end: R === was }); }
      return true;
    },
    /** Where Unlimited Void stands, if it does (for the ring of its wall, while this waits): fn() gives its middle or null. */
    set voidAt(fn) { hooks2.voidAt = fn; },
    /** Pushed on by Unlimited Void (clash.js): { outer, C, R, crack }, or null. And what it writes to all of it. */
    get contest() { return contest; }, set contest(v) { contest = v; }, clashU,
    /** It breaks now, before its time. */
    breakEarly,
    /** A flash through it (a push against the Void). */
    flare(k = 1) { flash = Math.max(flash, k); },
    /** A line come down across its water, a to b: a splash, and rings. Says whether there was water there. */
    splashAt(a, b) {
      if (!wet) return false;
      const ga = world.ground(a.x, a.z), gb = world.ground(b.x, b.z);
      if (!(a.y < ga + LIFT + 0.3 || b.y < gb + LIFT + 0.3) || Math.hypot((a.x + b.x) / 2 - C.x, (a.z + b.z) / 2 - C.z) > flooded) return false;
      ripple(a.x, a.z, b.x, b.z, 0.35 + 0.25 * Math.random());
      for (let q = 0; q < 8; q++) { const t = Math.random(), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; drops(x, level(x, z), z, 3, 3 + 3 * Math.random()); }
      heard?.('shrine', { what: 'plash', p: tmp.copy(a).lerp(b, 0.5).clone() });
      return true;
    },
    /** What is to be said of it, as it is called (cry.js). */
    cues,
    /** Who its cuts hurt: fn() gives [{ p (their middle), hurt(n) }]. */
    set victims(fn) { hooks.victims = fn; }, get kind() { return kind; },
    /** A cut only seen, from a to b, as the domain's are drawn (no harm, nothing cut): so thick, so long lived. */
    mark(a, b, thick = 1, life = CUT_LIFE) {
      const i = made++ % POOL; lastCut = clock;
      aA.array.set([a.x, a.y, a.z], i * 3); aB.array.set([b.x, b.y, b.z], i * 3); aT.array[i * 2] = clock; aT.array[i * 2 + 1] = life * (0.7 + 0.6 * Math.random());
      aW.array[i] = thick; const pick = Math.random(); aK.array[i] = pick < 0.5 ? 0 : pick < 0.8 ? 1 : 2;
      aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = aW.needsUpdate = aK.needsUpdate = true; cuts.visible = true;
    },
    light,
    /** For looking at it: `still`, no storm and no Cleaves while it stands; `dry`, no water. */
    set still(v) { stillOnly = Boolean(v); }, set dry(v) { dryOnly = Boolean(v); },
    /** For the page and the eye. */
    /** How many cuts have been made (for looking into it). */
    get made() { return made; },
    /** How far the world has gone out, 0 to 1 (before it rises); how far its foot has run, 0 to 1; the frame of ink to print (0, none). */
    get black() { return black; }, get spread() { return spread; }, get ink() { return ink; },
    /** How far whoever looks is in it, and it shut, 0 to 1: the page makes what stands in it dark and cold (page.js `shrine`). */
    get grade() { return grade; },
    /** Whether its floor of water lies there now (the page: no mist on it, and what stands in it seen in it). */
    get wet() { return wet && !dryOnly; },
    /** Its own clock (s). */
    get clock() { return clock; },
    get dark() { return dark; }, get white() { return white; }, get shake() { return shake; }, get fov() { return fov; },
    /** Each frame while it is the spell in hand: the button, and where they stand. */
    hold(down, feet, dt) {
      if (phase === 'idle' && down && cool <= 0) { phase = 'choose'; choosing = 0; chosen = null; C.copy(feet); heard?.('shrine', { what: 'gather' }); }
      if (phase === 'choose') {
        if (!down) { phase = 'idle'; cool = 0.3; unshow(); heard?.('shrine', { what: 'none' }); return; }
        C.copy(feet); choosing += dt;
        if (chosen) start(chosen, feet);
      }
    },
    /**
     * Which of the two, said while it is held: 0, the first; 1, the second. Says whether it was heard (it always is
     * while it waits, so that what was pressed does nothing else). Anything else is only refused.
     */
    choose(n) {
      if (phase !== 'choose') return false;
      if (KINDS[n]) chosen = KINDS[n]; else heard?.('shrine', { what: 'none' });
      return true;
    },
    /** Called at once, with no waiting on a key (another's domain: rival.js), over where they stand. */
    cast(kind, feet) { if (phase !== 'idle') return false; start(kind, feet); return true; },
    /** Put away (another spell taken up): only while it waits. One that stands goes on. */
    cancel() { if (phase === 'choose') { phase = 'idle'; cool = 0.3; unshow(); heard?.('shrine', { what: 'none' }); } },
    clear() { if (phase === 'choose') heard?.('shrine', { what: 'none' }); if (wet) heard?.('shrine', { what: 'dry' }); wet = false; flooded = 0; water.visible = false; mirror.visible = false; U.uFlood.value.w = 0; for (const t of wu.uSegT.value) t.set(-99, 0); shards.visible = false; crack = 0; ringsOut(); contest = null; webAcc = 0; greats = 0; trail.length = 0; Object.assign(cuts.material, plain); grade = 0; within = 0; written = 0; phase = 'idle'; kind = null; black = 0; spread = 0; ink = 0; inks.length = 0; dark = 0; white = 0; shake = 0; fov = 0; light.power = 0; dome.visible = false; cuts.visible = false; aT.array.fill(-99); aT.needsUpdate = true; },
    /**
     * `held`: the spell of time has the world (stopped, or going back): the domain is stopped with it, on every clock.
     * (`t`, the spell of time: stopped and still, the Shrine's cuts are hung in the air instead, web.js)
     */
    update(dt, realDt, eye, held = false, feet = null, t = null) {
      // (it cools whether it is in hand or not, and by the clock on the wall)
      cool = Math.max(0, cool - realDt); wall += realDt; vowPulse = Math.max(0, vowPulse - realDt * 4);
      // (the world gone out as it is called, and time stopped then: the dark is let up while time stands, not left on them)
      hushHeld += ((held && phase === 'hush' ? 1 : 0) - hushHeld) * Math.min(1, realDt * 4);
      // Time stopped while it stands: what it would cut is hung in the still air, by the clock on the wall, a little at a
      // time, until there is no more room; and every second or so one of its great Cleaves, as a sheet.
      if (held && web && t?.phase === 'still' && t.going <= 0 && !stillOnly && (phase === 'live' || phase === 'finale')) {
        if (feet && wall - trailAt > 0.1) { trailAt = wall; trail.push(feet.clone()); if (trail.length > 20) trail.shift(); }
        if (kind !== 'classic') {
          const victims = hooks.victims?.() ?? [];
          webAcc += realDt * 180 * (thrift() ? 0.5 : 1);
          for (; webAcc >= 1 && web.laid < web.max; webAcc--) weave(victims);
        }
        greatAcc += realDt;
        if (greats < 6 && greatAcc >= (kind === 'classic' ? 1.1 : 0.9) && web.laid < web.max - 70) { greatAcc = 0; if (weaveGreat(eye)) greats++; }
      }
      Object.assign(cuts.material, held ? gleam : plain);
      if (held) { dt = 0; realDt = 0; }
      clock += dt; cuts.material.uniforms.uNowCut.value = clock;
      shake = 0; light.power = 0;
      flash = Math.max(0, flash - realDt * 6);
      white = Math.max(0, white - realDt * 3);
      fov += (0 - fov) * Math.min(1, realDt * 4);
      if (inks.length) { ink = inks[0]; inkT += realDt; if (inkT >= 1 / 24 || held) { inkT = 0; inks.shift(); } } else ink = 0;
      let wantDark = 0, on = 0;
      if (phase === 'choose') {
        // the motes of it turning round their feet, and a dark light
        const n = 60 * realDt;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, r = 1.2 + 0.8 * Math.random(); fx.spawn({ kind: 3, x: C.x + Math.cos(a) * r, y: C.y + 0.1 + Math.random() * 1.8, z: C.z + Math.sin(a) * r, vx: -Math.sin(a) * 2.5, vy: 0.4, vz: Math.cos(a) * 2.5, life: 0.5, size: [0.09, 0.03], colour: Math.random() < 0.6 ? [1, 0.12, 0.08] : [0.2, 0.02, 0.04] }); }
        wantDark = 0.25;
        Object.assign(light, { x: C.x, y: C.y + 1.5, z: C.z, r: 8, c: [1.6, 0.2, 0.1], power: 0.5 });
        // (how wide it is to be, written on the ground round them; and where the wall of Unlimited Void stands, if it does)
        U.uRing.value[3].set(C.x, C.z, R, 0.35 + 0.25 * Math.sin(choosing * 8) ** 2 + 0.7 * vowPulse); U.uRingCol.value[3].set(2.3, 0.17, 0.1); U.uRingSides.value[3] = 5;
        const vAt = hooks2.voidAt?.();
        if (vAt) { U.uRing.value[4].set(vAt.x, vAt.z, vAt.r, 0.25); U.uRingCol.value[4].set(0.5, 0.65, 1.4); U.uRingSides.value[4] = 6; } else U.uRing.value[4].w = 0;
      } else if (phase === 'hush') {
        // The world goes out: the day drains to black round them, and what light is left is drawn in to their feet.
        since += realDt;
        const u = Math.min(1, since / HUSH), e = u * u * (3 - 2 * u);
        black = e * (1 - hushHeld); wantDark = 0.5; fov = -8 * e; spread = 2.6 / R; dome.visible = false; grade = 0; written = 0;
        const n = 110 * realDt;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, r = 4 + 5 * Math.random(); fx.spawn({ kind: 3, x: C.x + Math.cos(a) * r, y: C.y + 0.2 + Math.random() * 1.6, z: C.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.7, vy: 0, vz: -Math.sin(a) * r * 1.7, life: 0.55, size: [0.1, 0.03], colour: Math.random() < 0.7 ? [1, 0.14, 0.08] : [1, 0.8, 0.75] }); }
        Object.assign(light, { x: C.x, y: C.y + 1.2, z: C.z, r: 6, c: [1.8, 0.2, 0.1], power: 0.7 });
        if (u >= 1) snap();
      } else if (phase === 'rise' || phase === 'live' || phase === 'finale' || phase === 'fall') {
        // (while it pushes on Unlimited Void its time does not run: it has the whole of it after, if it has the place)
        since += dt; real += contest && phase === 'live' ? 0 : realDt;
        let size = 1, grow = 2, shut = 1;
        if (phase === 'rise') {
          // First its foot runs out over the ground from where they stand, a ring of red (RING); then its wall goes up
          // from that ring and shuts overhead. (pmar's swelled from a point as a faint glow, and was hardly seen for a dome.)
          const u = Math.min(1, since / RISE), ring = Math.min(1, since / RING), up = Math.max(0, Math.min(1, (since - RING) / (RISE - RING)));
          size = 1 - (1 - ring) ** 3; grow = 0.045 + 1.08 * up * up * (3 - 2 * up); on = 1; shut = up * up;
          shake = 0.7 * (1 - u) + 0.15;
          // (dust thrown out ahead of its foot as it runs; sparks off the head of the wall as it climbs)
          const n = (ring < 1 ? 520 : 90) * dt;
          for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, x = C.x + Math.cos(a) * R * size, z = C.z + Math.sin(a) * R * size; fx.spawn({ kind: 2, x, y: world.ground(x, z) + 0.3, z, vx: Math.cos(a) * 9, vy: 1 + 1.5 * Math.random(), vz: Math.sin(a) * 9, life: 1.2, size: [0.8, 3], colour: [0.3, 0.06, 0.06], alpha: 0.35, drag: 1.2 }); }
          if (ring >= 1) { const m = 300 * dt, h = Math.min(1, grow), w = Math.sqrt(Math.max(0, 1 - h * h)); for (let q = Math.floor(m) + (Math.random() < m % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283; fx.spawn({ kind: 1, x: C.x + Math.cos(a) * R * w, y: C.y + R * h, z: C.z + Math.sin(a) * R * w, vx: rnd(3), vy: 2 + 4 * Math.random(), vz: rnd(3), life: 0.3 + 0.3 * Math.random(), size: [0.12, 0.03], colour: Math.random() < 0.5 ? [1, 0.2, 0.1] : [1, 0.85, 0.8], drag: 1.5 }); } }
          // (shut: one frame of ink, and the storm)
          if (u >= 1) { phase = 'live'; since = 0; real = 0; flash = 1; shake = 1; fov = -5; inks.push(1); inkT = 0; }
        } else if (phase === 'live' || phase === 'finale') {
          on = 1; written = Math.min(1, written + realDt / 1.3);
          // slashes, a hundred for every great Cleave, everywhere in the dome, from every side, half of them before the eye; one in twelve cuts what it crosses
          next -= realDt; gashes = Math.min(gashMost, gashes + realDt * 8);
          // (pushing on the Void from inside it, nobody in it is cut: from outside, nobody in the Void is: main.js)
          frameVictims = contest && !contest.outer ? [] : hooks.victims?.() ?? [];
          if (clock - treesAt > 1) { treesAt = clock; domeTrees = world.trees.filter((t, k) => k && !t.gone && Math.hypot(t.x - C.x, t.z - C.z) < R * 0.9); }
          if (stillOnly) next = 0;
          // (fewer on a slow card)
          const every = 1 / (SLASHES * rateK * (thrift() ? 0.45 : 1));
          while (kind !== 'classic' && !stillOnly && next <= 0) {
            next += every;
            const vs = frameVictims;
            if (vs.length && Math.random() < aimed) { const v = vs[Math.floor(Math.random() * vs.length)]; A.copy(v.p).add(tmp.set(rnd(0.6), rnd(0.6), rnd(0.6))); }
            // (a third of them run along the ground, and score it)
            else if (Math.random() < 0.33) { const a = Math.random() * 6.283, d = 2 + (R * 0.9 - 2) * Math.sqrt(Math.random()), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; A.set(x, world.ground(x, z) - 0.2, z); }
            else if (Math.random() < 0.5) { camera.getWorldDirection(fwd); A.copy(camera.position).addScaledVector(fwd, 4 + 16 * Math.random()).add(tmp.set(rnd(7), rnd(3.5), rnd(7))); } else aim(A);
            D.set(rnd(1), rnd(0.6), rnd(1)).normalize();
            const len = SLASH_LEN[0] + (SLASH_LEN[1] - SLASH_LEN[0]) * Math.random();
            B.copy(A).addScaledVector(D, len / 2); A.addScaledVector(D, -len / 2);
            // (outside the Void, pushing on it: none in it, where its shell keeps them out)
            if (contest?.outer && tmp.copy(A).lerp(B, 0.5).distanceTo(contest.C) < contest.R + 0.5) continue;
            cut(A, B, Math.random() < 0.008, (0.55 + 0.45 * Math.random()) * thick);
          }
          // and every second or so, a true Cleave (its instant stops the world: the dome is timed by the clock on the wall)
          // (none while it pushes on the Void from inside it; from outside, none from inside its shell)
          const held2 = contest && (!contest.outer || eye.distanceTo(contest.C) < contest.R);
          if (phase === 'live' && strikes && !stillOnly && !held2 && (nextStrike -= realDt) <= 0 && strike(eye)) { nextStrike = (kind === 'classic' ? 1.1 : strikeEvery) * (0.85 + 0.3 * Math.random()); flash = Math.max(flash, kind === 'classic' ? 1 : 0.6); }
          if (held2) nextStrike = Math.max(nextStrike, 0.2);
          shake = Math.max(shake, 0.12);
          if (phase === 'live' && real >= LIVE) { phase = 'finale'; real = 0; fin = 0; crack = 0; }
          if (phase === 'finale') {
            // Its end: the fan, one on another; then the last, with the whole of its instant; and as that is made, it breaks.
            crack = Math.min(1, real / (FAN * FAN_EVERY + 0.08 + LAST_HOLD));
            shake = Math.max(shake, 0.3 + 0.4 * crack);
            if (fin < FAN) { if (real >= fin * FAN_EVERY && fanCut(fin, false)) { fin++; flash = 1; } }
            else if (fin === FAN) { if (real >= FAN * FAN_EVERY + 0.08 && fanCut(fin, true)) { fin++; flash = 1; lastAt = real; } }
            else if (real >= lastAt + LAST_HOLD) { phase = 'fall'; since = 0; real = 0; crack = 1; flash = 1; shake = 1; fov = 9; inks.push(1); inkT = 0; heard?.('shrine', { what: 'end' }); heard?.('shrine', { what: 'shatter' }); heard?.('shrine', { what: 'drain' }); }
          }
        } else {
          // (broken: the day comes back at once, in half a second, under the pieces as they fall. By the clock on the wall:
          // the world is slow after the last Cleave)
          const u = Math.min(1, real / FALL);
          on = (1 - Math.min(1, real / 0.5)) ** 2;
          if (u >= 1) { phase = 'idle'; cool = 1.5; kind = null; ringsOut(); shards.visible = false; wet = false; flooded = 0; U.uFlood.value.w = 0; }
        }
        // (whole until it breaks; then only its pieces)
        dome.visible = phase !== 'fall' && on > 0.01; dome.position.copy(C); dome.scale.setScalar(Math.max(0.01, R * size));
        dome.material.uniforms.uOn.value = on; dome.material.uniforms.uFlash.value = flash; dome.material.uniforms.uGrow.value = grow; dome.material.uniforms.uWritten.value = written; spread = Math.min(1, size);
        // (the page's part is only for whoever is inside it: from outside it is a dark ball, and the day as it was)
        within += ((eye.distanceTo(C) < R * 0.97 ? 1 : 0) - within) * Math.min(1, realDt * 6); grade = on * shut * within;
        RINGS.forEach(([r, sides], i) => { U.uRing.value[i].set(C.x, C.z, R * r * Math.min(1, size), on * shut * (0.16 + 0.9 * flash)); U.uRingCol.value[i].set(2.3, 0.17, 0.1); U.uRingSides.value[i] = sides; });
        cuts.visible = phase !== 'rise';
        // (and while the Void has the better of it, from inside: its wall cracks, piece by piece)
        const cracking = contest && !contest.outer ? contest.crack ?? 0 : 0;
        shards.visible = phase === 'finale' || phase === 'fall' || cracking > 0.01;
        if (shards.visible) { const su = shards.material.uniforms; shards.position.copy(C); shards.scale.setScalar(R); su.uT.value = phase === 'fall' ? real : 0; su.uCrack.value = Math.max(crack, cracking); su.uFlash.value = flash; su.uWritten.value = written; }
        clashU.uDomeC.value.set(C.x, C.y, C.z, R); clashU.uOwn.value.w = clock;
        // Its floor: the water runs out with its foot, and lies there; as the dome breaks its pieces come down into it,
        // and it goes down into the ground, and the grass stands up out of it again.
        if (phase !== 'idle') {
          const falling = phase === 'fall';
          wet = !falling || real < 0.9; flooded = R * Math.min(1, size);
          const sink = falling ? sstep(0.3, 1.5, real) : 0;
          wu.uW.value.set(C.x, C.z, R, Math.min(1, sink * 2.5)); wu.uWB.value.set(Math.min(1, size), LIFT - 1.3 * sink, falling ? Math.min(1, real / 0.4) : 0, flash);
          wu.uWC.value.set(grow, written, C.y, 0.45 + 1.2 * flash); wu.uWNow.value = clock;
          U.uFlood.value.set(C.x, C.z, flooded, falling ? 1 - sstep(0.5, 1.6, real) : 1);
          if (falling && real > 0.25 && real < 1.25) { const n = 30 * realDt; for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, d = R * 0.92 * Math.sqrt(Math.random()), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d; ripple(x, z, x, z, 0.4 + 0.5 * Math.random()); drops(x, level(x, z), z, 5, 3 + 3 * Math.random()); } }
          // (whoever wades: rings from their feet, wider the faster they go, and drops kicked up)
          if (feet) {
            const sp = dt > 0 ? Math.hypot(feet.x - feetWas.x, feet.z - feetWas.z) / dt : 0; feetWas.copy(feet);
            pace += (Math.min(1, sp / 5) - pace) * Math.min(1, dt * 6);
            wu.uFeet.value.set(feet.x, feet.z, 0, 0.018 + 0.09 * pace);
            if (wet && pace > 0.25 && world.flooded(feet.x, feet.z)) { const n = 46 * pace * dt; drops(feet.x, level(feet.x, feet.z), feet.z, Math.floor(n) + (Math.random() < n % 1 ? 1 : 0), 1.2 + 1.6 * pace); }
          }
        }
        if (dryOnly) { wet = false; U.uFlood.value.w = 0; }
        water.visible = phase !== 'idle' && !dryOnly; mirror.visible = water.visible && phase !== 'rise';
        // (the page's own part, `grade`, does most of the putting out of the day now)
        wantDark = 0.3 * on;
        // (from inside Unlimited Void, only so much of its light as it has of the place: none, from outside the shell)
        const lit = !contest ? 1 : contest.outer ? (eye.distanceTo(contest.C) < contest.R ? 0 : 1) : clashU.uOwn.value.z;
        Object.assign(light, { x: C.x, y: C.y + 6, z: C.z, r: R * 1.6, c: [2.2, 0.25, 0.12], power: on * (0.5 + 0.5 * flash) * lit });
        const far = Math.max(0, 1 - Math.hypot(C.x - eye.x, C.z - eye.z) / (R * 3));
        shake *= far;
      } else { dome.visible = false; shards.visible = false; water.visible = false; mirror.visible = false; cuts.visible = clock - lastCut < 1; spread = 0; grade = 0; }
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 4 : 2));
    },
  };
  return api;
}

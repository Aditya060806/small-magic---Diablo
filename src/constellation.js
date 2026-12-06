// Constellation: circles written in the air and let loose all
// at once; or, with the other button, one great beam.
// pmar's (patch.gg/@pmar), from his remix of this game, made over for a fight (versus.js): nothing slows while it
// is drawn, and it is drawn from the wizard's own eye (`frame`), so that it is before him however he is seen.
//
// Held, the look is held (they can still move: the circles go with them), and the look moves a brush over it:
// wherever it goes small circles of light are written in the air a few metres out, each turning, each facing the
// mark (what the middle of the view rested on as the brush came out). Let go, they fire, one after another: each a
// shot, white at its heart and edged in pale violet, loosed off a way of its own and turning ever harder after its
// target, so that it comes in from every side; unless the land, what is built, or a ward is in its way.
//
// The other button: the great Constellation. Three great circles are written one behind another before the staff, and
// from them one beam as wide as a man, straight along the look: through what is built and what grows, until the
// land itself stops it, and there it digs a crater.
//
// Another may cast it (versus.js): `frame` says whose eye and look, `mark` where it goes, `brushTo` moves the brush.
// What stands in a shot's way is asked (`block`), and what a shot or the beam passes is told (`passed`).
import * as THREE from 'three';
import { createHitSparks } from './hit-spark.js';

/** How far out the circles are written (m); how far apart (m); their radius (m); the most to a volley; how fast they go one after another (s); how far a beam reaches (m). */
const OUT = 3.4, APART = 0.55, RING = 0.25, MOST = 48, EVERY = 0.045, REACH = 140;
/** How long a beam is seen (s). */
const BEAM = 0.22;
/** The great one: how long its circles take to be written (s), how wide its beam (m), how long seen (s), how far it goes (m), how long before another (s). */
const GATHER = 0.55, WIDE = 1.4, GREAT_SEEN = 0.6, GREAT_REACH = 160, GREAT_WAIT = 2;

export function createConstellation({ scene, camera, world, ruin, fx, heard, tint = [1, 1, 1], brushDot = true }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = fx.rnd;
  // ---- the circles: quads facing the mark, a ring with marks round it and a small star at its middle ----
  const cg = new THREE.InstancedBufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  cg.setIndex([0, 1, 2, 0, 2, 3]);
  const POOL = 96, cC = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3), cR = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3), cU = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3), cS = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4).fill(-99), 4);
  for (const a of [cC, cR, cU, cS]) a.setUsage(THREE.DynamicDrawUsage);
  cg.setAttribute('aC', cC); cg.setAttribute('aR', cR); cg.setAttribute('aU', cU); cg.setAttribute('aS', cS);
  cg.instanceCount = POOL;
  // Drawn as a hand draws them: lines with hard edges, white in a violet line, on nothing (not light added to what
  // is behind, which is lost against a bright sky). No two alike: each has its own figure (two triangles, a five-
  // pointed star, a square in a square), its own marks round it, its own size and turning. Written, it snaps open:
  // a blink of white, past its size and back, its outer line going round as a pen would. Fired, it blinks white,
  // kicks, and a thin ring leaves it as its lines go out.
  const circleMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uNow: { value: 0 }, uTint: { value: new THREE.Vector3(...tint) } },
    vertexShader: /* glsl */ `
      attribute vec3 aC; attribute vec3 aR; attribute vec3 aU; attribute vec4 aS; uniform float uNow; varying vec2 vP; varying vec4 vS;
      void main() {
        // (aS: when it was written, when it fired (or -99), how far it has gone out after (0 to 1), and its size)
        // (the quad is half as wide again as the circle, for the ring that leaves it)
        vS = aS; vP = position.xy * 1.5;
        float t = clamp((uNow - aS.x) / 0.14, 0.0, 1.0), pop = t < 1.0 ? (1.0 - pow(1.0 - t, 3.0)) * (1.0 + 0.45 * sin(t * 3.14159265)) : 1.0;
        float kick = aS.y > -50.0 ? 1.0 + 0.4 * exp(-(uNow - aS.y) * 30.0) : 1.0;
        vec3 p = aC + (aR * position.x + aU * position.y) * ${RING.toFixed(2)} * max(aS.w, 0.5) * 1.5 * pop * kick;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec4 vS; uniform float uNow; uniform vec3 uTint;
      float seed;
      float h(float n) { return fract(sin(n * 91.7 + seed * 37.3) * 43758.5453); }
      float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
      // (the lines of a star: n points on a ring R, each joined to the one k on)
      float star(vec2 p, float n, float k, float R, float rot) {
        float d = 9.0;
        for (int i = 0; i < 6; i++) { if (float(i) >= n) break; float a0 = rot + 6.2831853 * float(i) / n, a1 = rot + 6.2831853 * (float(i) + k) / n; d = min(d, seg(p, R * vec2(cos(a0), sin(a0)), R * vec2(cos(a1), sin(a1)))); }
        return d;
      }
      // (a line, so far from it and so thick: kept as how far outside the line this point is, the least of them all)
      #define F(dist, w, on) if ((on) > 0.5) d = min(d, abs(dist) - (w));
      void main() {
        if (vS.x < -50.0) discard;
        // (its own: by its size if it is one of the great three, which are written again each frame; else by when it was written)
        seed = vS.w > 2.5 ? vS.w : vS.x;
        float r = length(vP), a = atan(vP.y, vP.x), aa = fwidth(r) * 1.2;
        float age = uNow - vS.x, fired = vS.y > -50.0 ? uNow - vS.y : -1.0;
        float kind = floor(h(1.0) * 3.0), turn = h(2.0) > 0.5 ? 1.0 : -1.0;
        // (the outer line goes round as a pen would; the rest is there a moment after)
        float pen = step(fract((a + 3.14159265) / 6.2831853 + h(3.0)), clamp(age / 0.1, 0.0, 1.0)), rest = step(0.06, age);
        float d = 9.0;
        F(r - 0.93, 0.045, pen) F(r - 0.8, 0.016, pen)
        // the marks between its rings, turning: a stroke, a short arc or a dot, each cell its own
        float n = kind < 0.5 ? 12.0 : kind < 1.5 ? 15.0 : 9.0, ta = (a + turn * uNow * 0.9) / 6.2831853 * n, cell = floor(ta), fa = (fract(ta) - 0.5) * 6.2831853 / n * r, mk = h(cell + 10.0);
        if (mk < 0.45) { F(fa, 0.02, rest * step(0.61, r) * step(r, 0.66 + 0.1 * h(cell + 20.0))) }
        else if (mk < 0.75) { F(r - 0.69, 0.02, rest * step(abs(fract(ta) - 0.5), 0.3)) }
        else { F(length(vec2(fa, r - 0.69)), 0.034, rest) }
        // its inner ring and its figure, turning the other way
        F(r - 0.56, 0.024, rest)
        float rot = -turn * uNow * 1.6 + h(4.0) * 6.2831853;
        float fig = kind < 0.5 ? star(vP, 6.0, 2.0, 0.56, rot) : kind < 1.5 ? star(vP, 5.0, 2.0, 0.56, rot) : min(star(vP, 4.0, 1.0, 0.56, rot), star(vP, 4.0, 1.0, 0.56, rot + 0.7853982));
        F(fig, 0.022, rest)
        // its heart
        F(r - 0.16, 0.018, rest) F(r, 0.055, rest)
        // fired: its lines go out, and a thin ring leaves it
        float gone = fired < 0.0 ? 0.0 : smoothstep(0.04, 0.3, fired), out_ = fired < 0.0 ? 0.0 : 1.0 - exp(-fired * 14.0);
        float core = (1.0 - smoothstep(-aa, aa, d)) * (1.0 - gone), halo = (1.0 - smoothstep(0.02 - aa, 0.02 + aa, d)) * (1.0 - gone);
        float ring = fired < 0.0 ? 0.0 : (1.0 - smoothstep(-aa, aa, abs(r - (1.0 + 0.45 * out_)) - 0.03 * (1.0 - out_))) * (1.0 - smoothstep(0.1, 0.32, fired));
        // (a blink of white over all of it as it is written, and again as it fires)
        float blink = (1.0 - smoothstep(1.0 - aa, 1.0 + aa, r)) * max(step(age, 0.034), fired < 0.0 ? 0.0 : step(fired, 0.034));
        float fill = (1.0 - smoothstep(0.93 - aa, 0.93 + aa, r)) * 0.06 * rest * (1.0 - gone);
        vec3 violet = vec3(0.5, 0.22, 1.3) * uTint, white = vec3(2.0, 1.95, 2.2);
        vec4 o = vec4(violet * fill, fill);
        o = mix(o, vec4(violet, 1.0) * 0.94, halo);
        o = mix(o, vec4(white, 1.0), max(core, ring));
        o = mix(o, vec4(white, 1.0) * 0.9, blink);
        if (o.a < 0.01) discard;
        gl_FragColor = o;
      }`,
  });
  const circles = new THREE.Mesh(cg, circleMat);
  circles.frustumCulled = false; circles.renderOrder = 11;
  scene.add(circles);

  // ---- the beams: long quads from a circle to where it struck, turned to the eye ----
  const bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  bg.setIndex([0, 1, 2, 0, 2, 3]);
  const BP = 1800, bA = new THREE.InstancedBufferAttribute(new Float32Array(BP * 3), 3), bB = new THREE.InstancedBufferAttribute(new Float32Array(BP * 3), 3), bT = new THREE.InstancedBufferAttribute(new Float32Array(BP * 3).fill(-99), 3);
  for (const a of [bA, bB, bT]) a.setUsage(THREE.DynamicDrawUsage);
  bg.setAttribute('aA', bA); bg.setAttribute('aB', bB); bg.setAttribute('aT', bT);
  bg.instanceCount = BP;
  // (all of it is light, added to what is behind it)
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uNow: { value: 0 }, uTint: { value: new THREE.Vector3(...tint) } },
    vertexShader: /* glsl */ `
      attribute vec3 aA; attribute vec3 aB; attribute vec3 aT; uniform float uNow; varying float vY; varying float vOn; varying float vX; varying float vL; varying float vFresh; varying float vTrail; varying float vU;
      void main() {
        // (aT: when it was loosed, how wide (1: an ordinary one; less than nothing: a stretch of a shot's trail, and
        // so wide; -3 and wider: the bolt at a shot's head), and how long it is seen)
        float age = uNow - aT.x, u = age / aT.z;
        float trail = step(aT.y, 0.0), wide = abs(aT.y), bolt = trail * step(2.5, wide);
        float head = trail > 0.5 ? 1.0 : clamp(age / 0.03, 0.0, 1.0), on = step(0.0, age) * step(u, 1.0) * (trail > 0.5 ? 1.0 : 1.0 - smoothstep(0.3, 1.0, u));
        // (an empty place in the pool, written -99 when all was put away, is nothing: read as a beam, it was a beam
        // ninety-nine wide, from where the last one went, and the view was white with it until another was loosed there)
        on *= step(-50.0, aT.x) * step(0.0, aT.z);
        vec3 p = mix(aA, mix(aA, aB, head), position.x);
        vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
        float w = (trail > 0.5 ? 0.1 * wide + 0.006 * distance(cameraPosition, p) : 0.26 * wide + 0.008 * distance(cameraPosition, p)) * (trail > 0.5 ? 1.0 : (1.0 + 1.4 * (1.0 - smoothstep(0.0, 0.25, u))) * (0.6 + 0.4 * (1.0 - position.x)));
        // (a trail thins as it ages, to nothing: so the whole of it tapers back from the shot. The bolt at the head
        // is fat behind its point and comes to a point before and behind)
        if (trail > 0.5) w *= bolt > 0.5 ? smoothstep(1.0, 0.6, position.x) * (0.25 + 0.75 * smoothstep(0.0, 0.35, position.x)) : pow(max(0.0, 1.0 - u), 1.25);
        // (drawn wider than the beam is, for the glow round it)
        p += across * position.y * w * 1.6 * on;
        vY = position.y * 1.6; vOn = on; vX = position.x; vL = position.x * length(aB - aA) + aT.x * (trail > 0.5 ? 70.0 : 7.0); vFresh = 1.0 - smoothstep(0.0, 0.35, u); vTrail = trail + bolt; vU = u;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vY; varying float vOn; varying float vX; varying float vL; varying float vFresh; varying float vTrail; varying float vU; uniform vec3 uTint; uniform float uNow;
      float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      void main() {
        float y = abs(vY); if (vOn <= 0.0 || y >= 1.6) discard;
        if (vTrail > 0.5) {
          // a shot's trail and the bolt at its head, as light: a white-hot heart, violet about it, a soft glow
          // further out; the trail dimmer the older it is, so it fades back from the shot as well as thinning
          float core = exp(-y * y * 22.0), body = exp(-y * y * 4.5), glow = exp(-y * y * 1.5) * (1.0 - smoothstep(1.2, 1.6, y));
          float keep = vTrail > 1.5 ? 1.25 : 0.2 + 0.8 * pow(max(0.0, 1.0 - vU), 1.4);
          float flick = 0.9 + 0.1 * sin(uNow * 90.0 + vL * 0.6);
          vec3 col = vec3(3.2, 3.0, 3.5) * core * flick + vec3(0.85, 0.48, 1.9) * uTint * body + vec3(0.4, 0.2, 1.0) * uTint * glow * 0.45;
          gl_FragColor = vec4(col * vOn * keep, 0.0); return;
        }
        // a white-hot core, a violet body about it, and a soft glow further out; energy running along it, and a flicker
        float core = exp(-y * y * 60.0), body = exp(-y * y * 7.0), glow = exp(-y * y * 1.6) * (1.0 - smoothstep(1.2, 1.6, y));
        float run = 0.7 + 0.3 * sin(vL * 1.7 - uNow * 55.0) * sin(vL * 0.41 + uNow * 13.0), flick = 0.88 + 0.12 * sin(uNow * 97.0 + vL * 0.3);
        // (a ring of light winding round it, brightest as it leaves)
        float wind = pow(max(0.0, sin(vL * 3.1 - uNow * 70.0 + vY * 3.0)), 8.0) * body * (0.4 + vFresh);
        vec3 col = vec3(3.3, 3.1, 3.6) * core * flick + vec3(0.85, 0.5, 1.9) * uTint * body * run + vec3(0.4, 0.2, 1.0) * uTint * glow * 0.45 + vec3(1.6, 1.3, 2.4) * wind;
        // (light: added to what is behind it)
        gl_FragColor = vec4(col * vOn, 0.0);
      }`,
  });
  const beams = new THREE.Mesh(bg, beamMat);
  beams.frustumCulled = false; beams.renderOrder = 12;
  scene.add(beams);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2, 3.4) }));
  dot.visible = false; dot.renderOrder = 13; scene.add(dot);
  // ---- the great one's beam: a shaft of light with a white heart, a shaft from wherever it is looked at ----
  const shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); shaftGeo.translate(0, 0.5, 0);
  const shaftMat = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r * tint[0], g * tint[1], b * tint[2]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(shaftGeo, shaftMat(1.5, 0.85, 2.6)), heart = new THREE.Mesh(shaftGeo, shaftMat(3, 2.8, 3));
  for (const m of [shaft, heart]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 12; scene.add(m); }
  let shaftT = -1, shaftFar = 1;

  // ---- state ----
  let phase = 'idle', clock = 0, aimT = 0, nextC = 0, nextB = 0, written = 0, fireAt = 0, heardAt = 0;
  let greatT = 0, greatWait = 0, ink = 0, inkLeft = 0, white = 0, shake = 0, fov = 0;
  const brush = { x: 0, y: 0 }, E0 = V(), Q0 = new THREE.Quaternion(), U0 = V(), mark = V(), dir = V(), tmp = V(), tmp2 = V(), last = { x: 1e9, y: 1e9 }, struck = V();
  const gEye = V(), gDir = V(), gU = V(), gR = V();
  const greatRings = [];
  let frameNow = null, follow = false, firstShot = false, volleyOf = 0;
  const sparks = createHitSparks({ scene, most: 28 }), SPARK = [0.72 * tint[0], 0.3 * tint[1], 1.9 * tint[2]];
  /** The circles of the volley being written or fired: { i, off, c, r, u, fired } */
  const volley = [];
  const way = (x, y, out) => out.set(Math.sin(x) * Math.cos(y), Math.sin(y), -Math.cos(x) * Math.cos(y)).applyQuaternion(Q0);
  const hooks = { block: null, passed: null, pierce: null, target: null, glance: null, sink: null, wrote: null, loosed: null };
  let greatHold = false;

  function writeCircle(i, c, r, u, born, fired, after, size = 1) {
    cC.array.set([c.x, c.y, c.z], i * 3); cR.array.set([r.x, r.y, r.z], i * 3); cU.array.set([u.x, u.y, u.z], i * 3); cS.array.set([born, fired, after, size], i * 4);
    cC.needsUpdate = cR.needsUpdate = cU.needsUpdate = cS.needsUpdate = true;
  }
  /** A circle, turned to face the mark from where it is. */
  function face(o) {
    const to = tmp.copy(mark).sub(o.c).normalize();
    o.r.crossVectors(to, U0).normalize(); o.u.crossVectors(o.r, to).normalize();
  }
  /** A circle is written where the brush is. */
  function write() {
    if (written >= MOST) return;
    way(brush.x, -brush.y, dir);
    const off = dir.clone().multiplyScalar(OUT), o = { i: nextC++ % POOL, off, c: E0.clone().add(off), r: V(), u: V(), fired: false, born: clock, size: Math.random() < 0.16 ? 1.7 + 0.3 * Math.random() : 0.9 + 0.5 * Math.random() };
    face(o);
    volley.push(o);
    writeCircle(o.i, o.c, o.r, o.u, clock, -99, 0, o.size);
    written++;
    hooks.wrote?.(o.c, brush.x, brush.y);
    heard?.('constellation', { what: 'write' });
    for (let k = 0; k < 5; k++) fx.spawn({ kind: 3, x: o.c.x + rnd(0.15), y: o.c.y + rnd(0.15), z: o.c.z + rnd(0.15), vx: rnd(0.5), vy: rnd(0.5), vz: rnd(0.5), life: 0.35, size: [0.07, 0.025], colour: [0.85, 0.7, 1] });
  }
  /** A beam is drawn from a to b, so wide, seen so long. */
  function beam(a, b, wide = 1, seen = BEAM, at = null) {
    const j = at !== null ? at % BP : nextB++ % BP;
    bA.array.set([a.x, a.y, a.z], j * 3); bB.array.set([b.x, b.y, b.z], j * 3); bT.array.set([clock, wide, seen], j * 3);
    bA.needsUpdate = bB.needsUpdate = bT.needsUpdate = true;
  }
  // ---- the shots: each a thing that flies, loosed off its own way, and turning ever harder after its target ----
  /** How fast a shot flies (m/s); how hard it turns at first and how much harder each second (rad/s); how long before it goes straight in; how near is a hit (m); how long its trail is seen (s). */
  const FLY = 70, TURN = 3, TURN_MORE = 14, LONGEST = 2.2, NEAR_HIT = 1.1, CLOSE = 8, TRAIL = 0.45;
  /** How long a shot turned aside by a ward flies on before it is spent (s); how much of its speed it keeps. */
  const GLANCE_LIFE = 0.7, GLANCE_KEEP = 0.85;
  const shots = [];
  /** What a shot goes after now: the target if one is given (the rival near the middle of their look, or them for the rival's), else the mark. */
  const goal = (out) => out.copy(hooks.target?.() ?? mark);
  /** A circle looses its shot: off a way of its own (as much as half a turn out of the straight), at its own speed. */
  function fire(o) {
    o.fired = true;
    writeCircle(o.i, o.c, o.r, o.u, o.born, clock, 0, o.size);
    if (clock - heardAt > 0.03) { heardAt = clock; heard?.('constellation', { what: 'fire' }); }
    const to = goal(V()).sub(o.c).normalize(), side = V().crossVectors(to, U0);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize().applyAxisAngle(to, Math.random() * Math.PI * 2);
    // (out to a side, or up: never down, into the land at its feet)
    if (side.y < 0) side.y = -side.y;
    const off = 0.4 + Math.random() * 0.7;
    shots.push({ p: o.c.clone(), v: to.clone().addScaledVector(side, Math.tan(off)).normalize(), t: 0, speed: FLY * (0.9 + 0.2 * Math.random()) });
  }
  /** A shot comes to where it was going, or meets something on the way: there it bores in. */
  function struckAt(end, way, stopped, hitGround, onThem = false) {
    // (a drawn spark where it lands; and when the last of a full volley lands on them, a great one)
    const last = onThem && phase !== 'fire' && shots.length <= 1 && volleyOf >= 8;
    sparks.at(tmp2.set(rnd(0.7), rnd(0.7), rnd(0.7)).add(end), last ? 6.5 : 1.7 + 1.1 * Math.random(), onThem ? 3 : 0.5, camera.position, SPARK);
    if (last) { volleyOf = 0; white = Math.max(white, 0.2); shake = Math.max(shake, 0.5); }
    if (!stopped) { ruin?.blast(end, 1.35, 1.6); if (hitGround) { world.mark(end.x, end.z, 0.35, 0, 0.9); if (end.y < world.ground(end.x, end.z) + 0.8 && world.chip?.(end.x, end.z, 1.5, 0.9, { lip: 0.2 })) ruin?.heave?.(end.x, end.z, 1.5, { sods: 2, clods: 6, power: 0.55 }); } }
    for (let k = 0; k < 12; k++) fx.spawn({ kind: 1, x: end.x, y: end.y, z: end.z, vx: -way.x * 4 + rnd(5), vy: 2 + rnd(4), vz: -way.z * 4 + rnd(5), life: 0.3 + 0.4 * Math.random(), size: [0.06, 0.015], colour: Math.random() < 0.5 ? [1, 0.95, 1] : [0.8, 0.6, 1], grav: -8, drag: 1 });
    if (!stopped) for (let k = 0; k < 3; k++) fx.spawn({ kind: 2, x: end.x + rnd(0.3), y: end.y + 0.2, z: end.z + rnd(0.3), vx: rnd(1), vy: 0.8 + Math.random(), vz: rnd(1), life: 1 + Math.random(), size: [0.4, 1.6], colour: [0.7, 0.65, 0.62], alpha: 0.3, drag: 1 });
    fx.spawn({ kind: 6, x: end.x, y: end.y + 0.2, z: end.z, life: 0.12, size: [0.4, 2.2], colour: [0.85, 0.7, 1], alpha: 0.8 });
  }
  /** A shot turned aside where it met a ward (n: the way the ward faces, toward where the shot came from): it glances off, homing no more. */
  function glance(s, at, n) {
    s.v.reflect(n).normalize(); s.p.copy(at).addScaledVector(n, 0.15);
    s.glanced = s.t; s.speed *= GLANCE_KEEP;
    for (let k = 0; k < 14; k++) fx.spawn({ kind: 1, x: at.x, y: at.y, z: at.z, vx: s.v.x * 12 + n.x * 4 + rnd(5), vy: s.v.y * 12 + n.y * 4 + rnd(5), vz: s.v.z * 12 + n.z * 4 + rnd(5), life: 0.2 + 0.3 * Math.random(), size: [0.07, 0.015], colour: Math.random() < 0.5 ? [1, 0.95, 1] : [0.8, 0.6, 1], grav: -6, drag: 2 });
    fx.spawn({ kind: 6, x: at.x, y: at.y, z: at.z, life: 0.1, size: [0.3, 1.6], colour: [0.9, 0.8, 1], alpha: 0.9 });
    heard?.('blocked');
  }
  /** The shots fly on: each turns toward its goal, ever harder, so that it cannot miss; what is in its way stops it. Each leaves its trail where it went. */
  function fly(realDt) {
    const g = V(), want = V(), axis = V();
    for (let k = shots.length - 1; k >= 0; k--) {
      const s = shots[k];
      s.t += realDt;
      // (one that has glanced off a ward goes on as it was turned, a little while, and is spent)
      if (s.glanced !== undefined && s.t - s.glanced > GLANCE_LIFE) { fx.spawn({ kind: 6, x: s.p.x, y: s.p.y, z: s.p.z, life: 0.08, size: [0.2, 0.8], colour: [0.85, 0.7, 1], alpha: 0.6 }); shots.splice(k, 1); continue; }
      // (drawn into a Blue near it, and gone in it)
      const sunk = hooks.sink?.(s.p);
      if (sunk && s.p.distanceTo(sunk.at) < sunk.r) { fx.spawn({ kind: 6, x: s.p.x, y: s.p.y, z: s.p.z, life: 0.1, size: [0.3, 1.2], colour: [0.5, 0.7, 1], alpha: 0.7 }); shots.splice(k, 1); continue; }
      if (s.straight && s.t > 2.5) { fx.spawn({ kind: 6, x: s.p.x, y: s.p.y, z: s.p.z, life: 0.08, size: [0.2, 0.8], colour: [0.85, 0.7, 1], alpha: 0.6 }); shots.splice(k, 1); continue; }
      if (sunk) g.copy(sunk.at); else if (s.straight) g.copy(s.p).addScaledVector(s.v, 1e4); else if (s.glanced !== undefined) g.copy(s.p).addScaledVector(s.v, 1e4); else goal(g);
      const to = want.copy(g).sub(s.p), far = to.length();
      to.normalize();
      // (turned toward it: so far a turn each second, the more the longer it has flown; straight in at the last)
      const ang = Math.acos(THREE.MathUtils.clamp(s.v.dot(to), -1, 1)), most = sunk ? 10 * realDt : s.t > LONGEST || far < CLOSE ? Math.PI : (TURN + TURN_MORE * s.t) * realDt;
      if (ang > 1e-4) { axis.crossVectors(s.v, to); if (axis.lengthSq() < 1e-10) axis.set(0, 1, 0); s.v.applyAxisAngle(axis.normalize(), Math.min(ang, most)).normalize(); }
      const step = Math.min(s.speed * realDt, far), from = s.p.clone(), next = V().copy(s.p).addScaledVector(s.v, step);
      // what is in the way of this stretch
      const way = V().copy(next).sub(from), len = way.length(); way.normalize();
      let end = null, stopped = false, ground = false;
      if (len > 1e-4) {
        // (through the leaves of a tree it goes: only the land, what is built, or a ward stops it)
        const hit = world.aim(from, way, len), leaves = !!hit.tree, block = ruin ? ruin.ray(from, way, leaves ? len : hit.dist) : null;
        if (block !== null) end = V().copy(from).addScaledVector(way, block);
        else if (!hit.none && !leaves && hit.dist < len) { end = V().copy(from).addScaledVector(way, hit.dist); ground = hit.ground && !hit.water; }
        const ward = s.glanced !== undefined ? null : hooks.block?.(from, end ?? next);
        if (ward) {
          const at = V().copy(ward.at ?? ward), n = ward.n ? V().copy(ward.n) : V().copy(way).negate();
          if (n.dot(way) > 0) n.negate();
          beam(from, at, -1, TRAIL); glance(s, at, n); continue;
        }
        if (s.glanced === undefined) hooks.passed?.(from, end ?? next, false, s);
      }
      s.p.copy(end ?? next);
      // (its trail: this stretch of it, drawn the same width all along, fading in its own time)
      beam(from, s.p, -1, TRAIL);
      // (and the bolt at its head: fat, pointed, as long as a few of its strides)
      beam(tmp.copy(s.p).addScaledVector(s.v, -3.4), tmp2.copy(s.p).addScaledVector(s.v, 0.7), -3, Math.max(0.02, realDt * 1.05));
      if (s.glanced !== undefined && !end) continue;
      // at its goal, or stopped on the way
      // (it has come by its goal if any of this stretch passed near enough: not only where it ended)
      const t = len > 1e-4 ? THREE.MathUtils.clamp(V().copy(g).sub(from).dot(way) / len, 0, 1) : 1, by = V().copy(from).lerp(s.p, t).distanceTo(g) <= NEAR_HIT;
      if (!end && by) {
        s.p.copy(from).lerp(next, t); hooks.passed?.(from, g, false, s);
        if (hooks.target?.() && hooks.glance?.()) { const n = V().copy(s.p).sub(g); if (n.lengthSq() < 1e-6) n.copy(way).negate(); n.normalize(); if (n.dot(way) > 0) n.addScaledVector(way, -2 * n.dot(way)).normalize(); glance(s, V().copy(g).addScaledVector(n, NEAR_HIT), n); continue; }
      }
      if (end || by || far <= Math.max(NEAR_HIT, step + 1e-3)) {
        struckAt(s.p, way, stopped, ground || (!end && !hooks.target?.()), !end && Boolean(hooks.target?.()) && s.glanced === undefined);
        shots.splice(k, 1);
      }
    }
  }

  /** The great one goes: one beam as wide as a man, along the look, through all but the land. */
  function great() {
    phase = 'idle'; greatWait = GREAT_WAIT;
    const step = 2;
    let far = GREAT_REACH;
    // through what is built and grows (and any ward): taken out at its heart, thrown at its sides; until the land stops it
    for (let s = 2; s <= GREAT_REACH; s += step) {
      const p = tmp.copy(gEye).addScaledVector(gDir, s), g = world.ground(p.x, p.z);
      // (a ward in its way is not there afterwards)
      hooks.pierce?.(p, WIDE);
      if (ruin?.touches(p, 2.2)) { ruin.erase?.(p, 1.3); ruin.blast(p, 3.6, 2.6); }
      if (g > p.y + 0.6 && g > world.water) { far = s; break; }
    }
    // (from its circles, before the staff)
    const end = V().copy(gEye).addScaledVector(gDir, far), from = V().copy(gEye).addScaledVector(gDir, 1.6).addScaledVector(gU, -0.15);
    // (through the wizard's own eyes, pmar's ribbons of light; seen from behind him, where those would be a slanted streak, a shaft)
    if (camera.position.distanceTo(gEye) < 0.8) { beam(from, end, 12, GREAT_SEEN); beam(from, end, 5, GREAT_SEEN * 1.3); }
    else { for (const m of [shaft, heart]) { m.position.copy(from); m.quaternion.setFromUnitVectors(tmp2.set(0, 1, 0), gDir); m.visible = true; } shaftT = 0; shaftFar = far; }
    hooks.passed?.(from, end, true);
    // where the land stopped it: a crater, and what was there thrown
    if (far < GREAT_REACH) {
      ruin?.blast(end, 6, 2.8);
      if (world.digs && world.ground(end.x, end.z) > world.water) { world.dig(end.x, end.z, 4.2, 2.2); ruin?.heave?.(end.x, end.z, 4.2, { sods: 12, clods: 26, power: 1 }); }
      for (let k = 0; k < 70; k++) { const a = Math.random() * 6.283, sp = 6 + 14 * Math.random(); fx.spawn({ kind: 2, x: end.x, y: world.ground(end.x, end.z) + 0.5, z: end.z, vx: Math.cos(a) * sp, vy: 1 + 4 * Math.random(), vz: Math.sin(a) * sp, life: 1.4 + Math.random(), size: [1, 4], colour: [0.6, 0.55, 0.5], alpha: 0.4, drag: 1.3 }); }
    }
    for (let k = 0; k < 120; k++) { const t = Math.random() * far, a = Math.random() * 6.283, p = tmp.copy(gEye).addScaledVector(gDir, t); tmp2.copy(gR).multiplyScalar(Math.cos(a)).addScaledVector(gU, Math.sin(a)); fx.spawn({ kind: 1, x: p.x + tmp2.x * WIDE * 0.6, y: p.y + tmp2.y * WIDE * 0.6, z: p.z + tmp2.z * WIDE * 0.6, vx: tmp2.x * 6, vy: tmp2.y * 6, vz: tmp2.z * 6, life: 0.4 + 0.4 * Math.random(), size: [0.1, 0.03], colour: Math.random() < 0.5 ? [1, 0.95, 1] : [0.8, 0.6, 1], drag: 1.6 }); }
    // its instant: ink, then turned about, then white; rays from where it ended
    struck.copy(end); ink = 1; inkLeft = 0.1; white = 0.6; shake = 1.3; fov = -8;
    heard?.('constellation', { what: 'great' });
    for (const g of greatRings) { cS.array[g.i * 4 + 1] = clock; cS.array[g.i * 4 + 2] = 0; }
    cS.needsUpdate = true;
  }

  const api = {
    get phase() { return phase; },
    get locked() { return phase === 'draw'; },
    get charge() { return phase === 'draw' ? Math.min(1, written / 24) : phase === 'fire' ? 1 : phase === 'great' ? Math.min(1, greatT / GATHER) : 0; },
    /** For the page and the eye: the great one's instant (ink: 1 black on white, -1 turned about, 0 none; struck: where its rays come from), the glare, the shake, the narrowing of the view. */
    get ink() { return ink; }, get struck() { return struck; }, get white() { return white; }, get shake() { return shake; }, get fov() { return fov; },
    /** What stands in a beam's way: fn(a, b) gives where it stops, or nothing; and what a beam passes: fn(a, b, great). */
    /** Its shots in flight for which test(p) holds: taken out of its hands, and given back (each { p, v, t, speed }). */
    take(test) { const out = []; for (let k = shots.length - 1; k >= 0; k--) if (test(shots[k].p)) out.push(shots.splice(k, 1)[0]); return out; },
    /** A shot made its own: it flies straight on as it is turned (s.v), striking what it passes, a while. */
    give(s) { s.straight = true; s.t = 0; delete s.glanced; shots.push(s); },
    set block(fn) { hooks.block = fn; }, set passed(fn) { hooks.passed = fn; },
    /** What the shots go after, if anything (else the mark): fn() gives a point or nothing, each frame. */
    set target(fn) { hooks.target = fn; },
    /** Whether what the shots go after is warded, so that they glance off it rather than strike: fn(). */
    set glance(fn) { hooks.glance = fn; },
    /** What draws the shots in, if anything near: fn(p) gives { at, r } or nothing; within r of it a shot is gone. */
    set sink(fn) { hooks.sink = fn; },
    /** What the great one breaks as it passes: fn(p, r). */
    set pierce(fn) { hooks.pierce = fn; },
    /** Told of each circle as it is written: fn(where). */
    set wrote(fn) { hooks.wrote = fn; },
    /** How many circles are written in what is being drawn; how many shots are in the air; whether the great one may be cast. */
    get written() { return phase === 'draw' ? written : 0; }, get flying() { return shots.length; }, get greatReady() { return greatWait <= 0; },
    /** What is being drawn is lost (struck while drawing it, in a fight): its circles go out, and nothing fires. */
    drop() { if (phase !== 'draw') return; phase = 'idle'; dot.visible = false; for (const o of volley) cS.array[o.i * 4] = -99; cS.needsUpdate = true; volley.length = 0; written = 0; },
    steer(dx, dy) {
      if (phase !== 'draw') return false;
      const half = (camera.fov * Math.PI) / 360, wide = Math.atan(Math.tan(half) * camera.aspect);
      brush.x = THREE.MathUtils.clamp(brush.x + dx, -wide * 0.95, wide * 0.95);
      brush.y = THREE.MathUtils.clamp(brush.y + dy, -half * 0.92, half * 0.92);
      return true;
    },
    /** Two players. A circle written at a place on the brush's plane (the other player's, as his page says). */
    writeAt(x, y) { if (phase !== 'draw') return; brush.x = x; brush.y = y; write(); last.x = x; last.y = y; },
    /** A great one begun with `hold` goes when it is told to, along this eye and look exactly. */
    looseGreat(frame) { if (phase !== 'great') return; frameNow = frame; greatHold = false; greatT = Math.max(greatT, GATHER); },
    /** Who is told as the great one fires: fn(eye, way). And where the shots go when they have no one to go after. */
    set loosed(fn) { hooks.loosed = fn; }, get mark() { return mark; },
    /** The brush put somewhere (for one who draws without a mouse), as turns from the middle of the look: x right, y down. */
    brushTo(x, y) { brush.x = x; brush.y = y; },
    /** The mark moved (one who has no look to follow: the rival keeps it on them), for the shots to home on. */
    aim(p) { mark.copy(p); },
    /**
     * Each frame while it is the spell in hand: held, circles are written where the brush goes; let go, they fire.
     * frame: whose eye and look ({ eye, quat }; the camera's by default; the look is taken as it begins, the eye
     * followed); mark: where they go (by default what the middle of the look rests on as it begins).
     */
    hold(down, dt, frame = null, markAt = null) {
      frameNow = frame;
      const eye = frame?.eye ?? camera.position;
      if (down && phase === 'idle') {
        phase = 'draw'; aimT = 0; written = 0; volley.length = 0; brush.x = brush.y = 0; last.x = last.y = 1e9;
        E0.copy(eye); Q0.copy(frame?.quat ?? camera.quaternion); U0.set(0, 1, 0).applyQuaternion(Q0);
        follow = !markAt;
        if (markAt) mark.copy(markAt);
        else {
          dir.set(0, 0, -1).applyQuaternion(Q0);
          const hit = world.aim(E0, dir, REACH), block = ruin ? ruin.ray(E0, dir, hit.dist) : null;
          mark.copy(E0).addScaledVector(dir, block ?? (hit.none ? 60 : hit.dist));
        }
        heard?.('constellation', { what: 'begin' });
      }
      if (phase === 'draw') {
        aimT += dt;
        E0.copy(eye);
        if (Math.hypot(brush.x - last.x, brush.y - last.y) * OUT > APART) { write(); last.x = brush.x; last.y = brush.y; }
        way(brush.x, -brush.y, dir); dot.position.copy(E0).addScaledVector(dir, OUT - 0.05); dot.visible = brushDot;
        if (!down) { phase = volley.length ? 'fire' : 'idle'; fireAt = 0; dot.visible = false; firstShot = true; }
      }
    },
    /**
     * The great one: three circles written before the staff, then its beam, along the look as it is when they are
     * done (frame: whose; the camera's by default). Says whether it began.
     */
    great(frame = null, hold = false) {
      if (phase !== 'idle' || greatWait > 0) return false;
      frameNow = frame; greatHold = hold;
      phase = 'great'; greatT = 0; greatRings.length = 0;
      heard?.('constellation', { what: 'gather' });
      for (let k = 0; k < 3; k++) greatRings.push({ i: nextC++ % POOL, k });
      return true;
    },
    cancel() { if (phase === 'draw') { phase = volley.length ? 'fire' : 'idle'; dot.visible = false; } else if (phase === 'great') { phase = 'idle'; for (const g of greatRings) cS.array[g.i * 4] = -99; cS.needsUpdate = true; } },
    clear() { sparks.clear(); shaftT = -1; shaft.visible = heart.visible = false; phase = 'idle'; volley.length = 0; shots.length = 0; greatRings.length = 0; dot.visible = false; cS.array.fill(-99); cS.needsUpdate = true; bT.array.fill(-99); bT.needsUpdate = true; ink = 0; inkLeft = 0; },
    update(realDt, flyDt = realDt) {
      clock += realDt; circleMat.uniforms.uNow.value = clock; beamMat.uniforms.uNow.value = clock; sparks.update(realDt);
      greatWait = Math.max(0, greatWait - realDt);
      if (shaftT >= 0) {
        shaftT += realDt;
        const u = shaftT / GREAT_SEEN, k = Math.max(0, 1 - u), wide = WIDE * 0.5 * (0.35 + 0.65 * k);
        shaft.scale.set(wide, shaftFar, wide); heart.scale.set(wide * 0.42 * k + 0.02, shaftFar, wide * 0.42 * k + 0.02);
        shaft.material.opacity = 0.6 * k * k; heart.material.opacity = 0.95 * k;
        if (u >= 1) { shaftT = -1; shaft.visible = heart.visible = false; }
      }
      white = Math.max(0, white - realDt * 2); shake = Math.max(0, shake - realDt * 2.5); fov += (0 - fov) * Math.min(1, realDt * 4);
      if (inkLeft > 0) { inkLeft -= realDt; ink = inkLeft > (inkLeft > 0.06 ? 0.05 : 0.025) ? 1 : inkLeft > 0 ? -1 : 0; } else ink = 0;
      const eye = frameNow?.eye ?? camera.position;
      // (the circles not yet fired go with whoever wrote them)
      if (phase === 'fire' || phase === 'draw') { E0.copy(eye); for (const o of volley) if (!o.fired) { o.c.copy(E0).add(o.off); face(o); writeCircle(o.i, o.c, o.r, o.u, o.born, -99, 0, o.size); } }
      // (theirs, as they fire: the mark is wherever the middle of their look rests now, so the beams follow it)
      if ((phase === 'fire' || shots.length) && follow) {
        camera.getWorldDirection(dir);
        const hit = world.aim(camera.position, dir, REACH), block = ruin ? ruin.ray(camera.position, dir, hit.dist) : null;
        mark.copy(camera.position).addScaledVector(dir, block ?? (hit.none ? 60 : hit.dist));
      }
      // (`flyDt`: how much time passes for what has been shot: none, while time is stopped)
      fly(flyDt);
      if (phase === 'fire' && flyDt > 0) {
        // (a small impact frame as the first goes: an instant of ink, and turned about)
        if (firstShot) { firstShot = false; volleyOf = volley.length; struck.copy(mark); ink = 1; inkLeft = 0.05; white = Math.max(white, 0.2); shake = Math.max(shake, 0.25); }
        fireAt -= realDt;
        while (fireAt <= 0) {
          const o = volley.find((v) => !v.fired);
          if (!o) { phase = 'idle'; break; }
          fire(o); fireAt += EVERY;
        }
      }
      if (phase === 'great') {
        // three great circles, one behind another before the staff, written one after another; then the beam
        greatT += realDt;
        gEye.copy(eye); gDir.set(0, 0, -1).applyQuaternion(frameNow?.quat ?? camera.quaternion);
        gR.crossVectors(gDir, V(0, 1, 0)).normalize(); gU.crossVectors(gR, gDir).normalize();
        for (const g of greatRings) {
          const k = g.k, at = tmp.copy(gEye).addScaledVector(gDir, 1.6 + 0.9 * k).addScaledVector(gU, -0.15);
          writeCircle(g.i, at, gR, gU, greatT > k * 0.15 ? clock - Math.min(0.1, greatT - k * 0.15) : -99, -99, 0, 4.2 - 0.9 * k);
        }
        if (Math.random() < 40 * realDt) fx.spawn({ kind: 3, x: gEye.x + gDir.x * 1.6 + rnd(0.6), y: gEye.y + gDir.y * 1.6 + rnd(0.6), z: gEye.z + gDir.z * 1.6 + rnd(0.6), vx: -gDir.x * 2, vy: -gDir.y * 2, vz: -gDir.z * 2, life: 0.3, size: [0.1, 0.03], colour: [0.85, 0.7, 1] });
        if (greatT >= GATHER && !greatHold) { hooks.loosed?.(gEye, gDir); great(); }
      }
      // the circles that have fired go out
      for (const o of volley) if (o.fired) { const s = cS.array[o.i * 4 + 1]; const after = Math.min(1, (clock - s) / 0.35); cS.array[o.i * 4 + 2] = after; if (after >= 1) cS.array[o.i * 4] = -99; cS.needsUpdate = true; }
      for (const g of greatRings) { const s = cS.array[g.i * 4 + 1]; if (s > -50) { const after = Math.min(1, (clock - s) / 0.5); cS.array[g.i * 4 + 2] = after; if (after >= 1) cS.array[g.i * 4] = -99; cS.needsUpdate = true; } }
      if (phase === 'idle' && volley.length && volley.every((o) => cS.array[o.i * 4] < -50)) volley.length = 0;
    },
  };
  return api;
}

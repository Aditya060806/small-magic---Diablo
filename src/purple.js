// The Void Lance: two opposite pulls, made one.
//
// Held, it is made in two halves. First Draw: a point of blue at the left hand that pulls everything toward it,
// light and dust and the grass. Then Spurn: a point of red at the right hand that throws everything away from it.
// The two are brought together, turning round one another, and where the pull and the push meet they make what
// neither is: a ball of violet that is nothing at all. The world goes still and dark round it; light bends about it.
//
// Let go, it is thrown, and grows as it goes. It does not burn or break or blast: whatever it passes through is
// simply not there any more. Walls, roofs, trees root and branch, the ground itself, taken out of the world whole,
// leaving only the shape of what passed: a round trench, smooth as a mould, to the edge of the land. What stood at
// its edge is torn loose and dragged after it into the space it leaves.
//
// Held on past that, its four bindings are said, a line at a time, and each line makes it more: said through, it is
// unbound, nearly twice the size. Let go before the two have met and nothing comes of it.
//
//   hold(down, dt, realDt, eye, dir)   each frame while it is in hand
//   update(dt, realDt)                  each frame, whatever is in hand (what was thrown goes on)
//   pace, fov, shake, dark, white       what it does to the world and the eye
//   lens                                how hard it bends light (page.js `hole`), and where (0 for now: bent, the ball was seen twice, as a ring about itself)
import * as THREE from 'three';
import { AIR, MAP } from './air.js';
import { capAt } from './feel/payoff.js'; // (feel/vfx2: the lance kept to his torso as it passes him, under the feel director)

// When each part of it is made, in seconds held: Draw, then Spurn, then the two brought together; ready once they are one.
const BLUE = 0.0, RED = 0.62, MEET = 1.25, MET = 1.85;
// The incantation, said once it is ready, a line every so often; and then it is all it can be.
const LINES = 4, SAY = 0.6, FULL = MET + 0.35 + LINES * SAY;
// How big it is thrown (m, radius), as it is and said through; how far it goes; how fast (m/s), at first and at most.
const R1 = 3.3, R2 = 5.8, RANGE = 340, V0 = 26, V1 = 88;
// How far past its edge what stands is torn loose and dragged after it (m, as a share of its radius).
const EDGE = 0.25;

const V = () => new THREE.Vector3();
const ease = (u) => u * u * (3 - 2 * u);
const clamp01 = (u) => Math.min(1, Math.max(0, u));

export function createPurple({ air, world, ruin, fx, fire, scene, camera, heard }) {
  const U = air.uniforms, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]])), rnd = fx.rnd;

  // ---- the balls: one way of drawing all three, a churning ball with a rim of light ----
  // (it is worked out on the ball's own surface: bands that swirl round it, veins of light that crawl through
  // them, and a rim where it turns from the eye that burns brighter than its heart)
  const ballGeo = new THREE.SphereGeometry(1, 64, 40);
  const ballMat = (core, body, deep, rim) => new THREE.ShaderMaterial({
    uniforms: { ...shared(), uCore: { value: new THREE.Vector3(...core) }, uBody: { value: new THREE.Vector3(...body) }, uDeep: { value: new THREE.Vector3(...deep) }, uRim: { value: new THREE.Vector3(...rim) }, uPower: { value: 1 }, uSeed: { value: Math.random() * 50 }, uSpin: { value: 1 }, uVein: { value: 1 }, uFlash: { value: 0 } },
    vertexShader: AIR + /* glsl */ `
      uniform float uSeed; uniform float uSpin; uniform float uVein;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vL = position;
        // (it is never quite round: its skin heaves a little, slowly)
        float h = aNoise3(position * 2.2 + vec3(uNow * 0.9 * uSpin, uSeed, -uNow * 0.6 * uSpin)) - 0.5;
        vec3 p = position * (1.0 + 0.045 * h * uVein);
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * position);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: AIR + /* glsl */ `
      uniform vec3 uCore; uniform vec3 uBody; uniform vec3 uDeep; uniform vec3 uRim; uniform float uPower; uniform float uSeed; uniform float uSpin; uniform float uVein; uniform float uFlash;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 vd = normalize(cameraPosition - vW);
        float facing = max(dot(normalize(vN), vd), 0.0), rim = 1.0 - facing;
        float t = uNow * uSpin;
        // bands swirling round it, twisted by how far up the ball they are
        float a = atan(vL.z, vL.x), tw = a + vL.y * 2.4 + t * 1.7;
        vec3 q = vec3(cos(tw), vL.y * 1.6, sin(tw)) * 1.7 + vec3(uSeed);
        float band = aNoise3(q + vec3(0.0, -t * 0.8, 0.0)), fine = aNoise3(q * 2.7 + vec3(t * 1.3, 0.0, uSeed));
        // veins of light that crawl through it: where the noise is near its middle, thin bright lines
        float vein = pow(1.0 - abs(aNoise3(vL * 3.4 + vec3(t * 1.1, -t * 0.7, uSeed)) - 0.5) * 2.0, 18.0);
        vein += 0.6 * pow(1.0 - abs(aNoise3(vL * 7.0 + vec3(-t * 1.9, t, uSeed * 2.0)) - 0.5) * 2.0, 26.0);
        vec3 c = mix(uDeep, uBody, smoothstep(0.25, 0.75, band * 0.7 + fine * 0.3));
        // (a heart of light seen through it, where it faces the eye)
        c = mix(c, uCore, pow(facing, 3.0) * (0.25 + 0.3 * fine));
        c += uRim * vein * uVein * (0.35 + 0.65 * facing);
        // (the rim: hottest, and with a thin fringe of the two colours it was made of)
        c = mix(c, uRim, smoothstep(0.6, 1.0, rim));
        c += uCore * uFlash * 0.6;
        gl_FragColor = vec4(c * uPower, uMine);
      }`,
  });
  // the halo about each: light with no edge, and a ring where the ball's own edge is
  const haloGeo = new THREE.PlaneGeometry(2, 2);
  const haloMat = (col, ring) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uCol: { value: new THREE.Vector3(...col) }, uRing: { value: new THREE.Vector3(...ring) }, uPower: { value: 1 }, uSeed: { value: Math.random() * 50 } },
    vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      uniform vec3 uCol; uniform vec3 uRing; uniform float uPower; uniform float uSeed; varying vec2 vC;
      void main() {
        float r = length(vC), a = atan(vC.y, vC.x);
        if (r > 1.0) discard;
        // (the ball is the middle third: the halo is the rest)
        float glow = exp(-pow(max(r - 0.33, 0.0) / 0.16, 1.3)) * 0.8 + exp(-r * 4.2) * 0.35;
        // rays of it, flickering, longer and shorter
        float ray = pow(aNoise(vec2(a * 5.0 + uSeed, uNow * 6.0)), 3.0) * exp(-max(r - 0.33, 0.0) * 4.5) * 0.9;
        float ring = exp(-pow((r - 0.345) / 0.012, 2.0));
        vec3 c = uCol * (glow + ray) + uRing * ring;
        gl_FragColor = vec4(c * uPower * (1.0 - smoothstep(0.85, 1.0, r)), 1.0);
      }`,
  });
  const make = (core, body, deep, rim, glow, ring) => {
    const ball = new THREE.Mesh(ballGeo, ballMat(core, body, deep, rim)), halo = new THREE.Mesh(haloGeo, haloMat(glow, ring));
    ball.frustumCulled = halo.frustumCulled = false; ball.renderOrder = 6; halo.renderOrder = 7; ball.visible = halo.visible = false;
    scene.add(ball, halo);
    return { ball, halo, p: V(), r: 0, power: 0 };
  };
  const blue = make([1.2, 1.8, 3.2], [0.1, 0.36, 2.0], [0.02, 0.05, 0.45], [0.6, 1.3, 3.2], [0.12, 0.35, 1.3], [0.7, 1.2, 2.4]);
  const red = make([3.2, 1.9, 1.4], [2.1, 0.16, 0.08], [0.42, 0.02, 0.02], [3.2, 0.85, 0.45], [1.3, 0.18, 0.08], [2.4, 0.9, 0.6]);
  // (the violet: a deep churning body, a heart of pale lilac seen through it, a rim of hot magenta)
  const orb = make([1.35, 0.85, 2.1], [0.62, 0.1, 1.45], [0.1, 0.0, 0.3], [1.5, 0.55, 2.3], [0.42, 0.08, 0.95], [1.3, 0.55, 1.9]);
  const all = [blue, red, orb];
  const place = (o, cam) => {
    const on = o.power > 0.002 && o.r > 0.001;
    o.ball.visible = o.halo.visible = on;
    if (!on) return;
    // (feel/vfx2: under the feel director, the thrown lance near him, or in a tier-2+ moment, is drawn no bigger than his
    // torso and its halo is all but gone: what it takes is still taken at its full size; src/feel/payoff.js)
    const ck = o === orb && (phase === 'fly' || phase === 'fade') ? capAt(o.p, 3 + o.r) : 0, r = o.r + (Math.min(o.r, 0.55) - o.r) * ck;
    o.ball.position.copy(o.p); o.ball.scale.setScalar(r);
    o.halo.position.copy(o.p); o.halo.quaternion.copy(cam.quaternion); o.halo.scale.setScalar(r * (3 - 1.6 * ck));
    o.ball.material.uniforms.uPower.value = Math.min(1, o.power * 1.4);
    o.halo.material.uniforms.uPower.value = o.power * (1 - 0.75 * ck);
  };

  // ---- the incantation: heard as it is said, not written over the view ----
  const say = (line = null, big = false) => heard?.('purple', { what: 'word', line, big });

  // ---- state ----
  const fwd = V(), right = V(), up = V(), base = V(), meet = V(), tmp = V(), tmp2 = V(), way = V(), from = V();
  const light = { x: 0, y: -999, z: 0, r: 1, c: [1.3, 0.45, 2.4], power: 0 };
  // (phase: idle; form, while it is held and made; fizzle, let go too soon; fly, thrown; fade, at the end of its way)
  let phase = 'idle', held = 0, step = 0, age = 0, real = 0, travelled = 0, speed = 0, R = R1, Rnow = 0, more = 0, cool = 0;
  let pace = 1, fovK = 0, punch = 0, shake = 0, dark = 0, white = 0, flash = 0, lens = 0, kick = 0;
  // (where it has been: for the ground taken out behind it, and the light that lingers in the trench)
  const trail = [], bored = [];
  let sinceBore = 0;
  const stats = { gone: 0, torn: 0, trees: 0, cells: 0 };

  /** Where it is held, before the eye: a little below the middle of the view; the two hands either side. */
  function frame(eye, dir, tip) {
    fwd.copy(dir).normalize();
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize(); up.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    // (seen from behind the wizard, it is held before him, not before the eye)
    const behind = tip && tip.distanceTo(eye) > 1.6;
    if (behind) base.copy(tip).addScaledVector(fwd, 1.25).addScaledVector(up, 0.25);
    else base.copy(eye).addScaledVector(fwd, 1.9).addScaledVector(up, -0.2).addScaledVector(right, -0.22);
  }

  /** Thrown, from where it was made, the way the eye looks (not far up or down: it goes straight, and far). */
  function loose() {
    const k = clamp01((held - MET - 0.35) / (LINES * SAY)), full = held >= FULL - 1e-3;
    more = full ? 1 : 0.75 * k;
    R = R1 + (R2 - R1) * more;
    way.copy(fwd);
    // (from the air it may be thrown down, steeply, into the ground, where it ploughs on along it)
    const high = meet.y - world.ground(meet.x, meet.z), low = high > 2.5 ? -1.35 : -0.05;
    const pitch = Math.asin(Math.max(-1, Math.min(1, way.y))), want = Math.max(low, Math.min(0.35, pitch)), flat = Math.hypot(way.x, way.z) || 1;
    way.set((way.x / flat) * Math.cos(want), Math.sin(want), (way.z / flat) * Math.cos(want)).normalize();
    from.copy(meet);
    orb.p.copy(meet);
    phase = 'fly'; age = 0; real = 0; travelled = 0; speed = V0; trail.length = 0; bored.length = 0; sinceBore = 0;
    trail.push([meet.x, meet.y, meet.z]); bored.push([meet.x, meet.y, meet.z]);
    Object.assign(stats, { gone: 0, torn: 0, trees: 0, cells: 0 });
    punch = 1; kick = 1; flash = 1;
    blue.power = red.power = 0;
    heard?.('purple', { what: 'fire', more, p: meet.clone() });
    // (the air at the hands is torn: a ring of light, and the grass thrown flat about the one who threw it)
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, sp = 8 + 14 * Math.random(); tmp.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); fx.spawn({ kind: 1, x: meet.x, y: meet.y, z: meet.z, vx: tmp.x * sp + way.x * 6, vy: tmp.y * sp + way.y * 6, vz: tmp.z * sp + way.z * 6, life: 0.3 + 0.35 * Math.random(), size: [0.05, 0.015], colour: Math.random() < 0.5 ? [0.85, 0.55, 1] : [1, 0.9, 1], drag: 2 }); }
    fx.spawn({ kind: 6, x: meet.x, y: meet.y, z: meet.z, life: 0.35, size: [2, 9], colour: [0.8, 0.5, 1], alpha: 0.9 });
  }

  /** Nothing of it is left: what was being made comes to nothing, what was thrown is gone, the incantation is unsaid. */
  function clear() {
    // (the grass it was laying flat as it went is let stand again: left, it lay flat there for good)
    if (phase === 'fly' || phase === 'fade') U.uShock.value.w = 0;
    phase = 'idle'; held = 0; step = 0; age = 0; cool = 0; trailGlow = 0;
    for (const o of all) { o.power = 0; o.r = 0; o.ball.visible = o.halo.visible = false; }
    pace = 1; fovK = 0; punch = 0; shake = 0; dark = 0; white = 0; flash = 0; lens = 0; kick = 0; light.power = 0;
    trail.length = 0; bored.length = 0;
    heard?.('purple', { what: 'stop' });
  }

  const api = {
    get phase() { return phase; },
    /** Being made, or on its way: another cannot be begun. */
    get busy() { return phase !== 'idle' || cool > 0; },
    /** How far it is made, 0 to 1 (1 once Draw and Spurn are one); and how far the incantation has gone, 0 to 1. */
    get charge() { return phase === 'form' ? clamp01(held / MET) : 0; },
    get chanted() { return phase === 'form' ? clamp01((held - MET - 0.35) / (LINES * SAY)) : more; },
    get pace() { return pace; }, get fov() { return -6 * fovK + 13 * punch; }, get shake() { return shake; },
    get dark() { return dark; }, get white() { return white; }, get kick() { return kick; },
    /** How hard it bends the light round it (0 none), and where it is and how big. */
    get lens() { return lens; }, get centre() { return orb.p; }, get radius() { return orb.r; },
    light, stats,
    /** The colour of what is in hand now, for the staff: blue, then violet. */
    get tint() { return phase === 'form' && held < MEET ? (held < RED ? 0 : 1) : 2; },
    /** The button, while it is in hand. */
    hold(down, dt, realDt, eye, dir, tip) {
      frame(eye, dir, tip);
      if (phase === 'idle' && down && cool <= 0) { phase = 'form'; held = 0; step = 0; heard?.('purple', { what: 'begin' }); }
      if (phase === 'form') {
        if (down) held += realDt;
        else if (held >= MET) loose();
        else { phase = 'fizzle'; age = 0; heard?.('purple', { what: 'fizzle' }); }
      }
    },
    /** Something else is taken in hand while it is being made: nothing comes of it. (What was thrown goes on.) */
    cancel() { if (phase === 'form') { phase = 'fizzle'; age = 0; heard?.('purple', { what: 'fizzle' }); } },
    clear,
    /** Stopped where it is, by something it cannot pass: it goes out there. */
    stop() { if (phase === 'fly') { phase = 'fade'; age = 0; heard?.('purple', { what: 'end' }); } },
    /** Draws every part of it once, small and faint, so that the card has built them before they are needed. */
    warm(p) { for (const o of all) { o.p.copy(p); o.r = 0.05; o.power = 0.01; place(o, camera); } api._warm = 2; },
    update(dt, realDt) {
      if (api._warm > 0 && --api._warm === 0) for (const o of all) { o.power = 0; place(o, camera); }
      if (api._warm > 0) return;
      cool = Math.max(0, cool - dt);
      pace = 1; shake = 0; light.power = 0; lens = 0;
      let wantDark = 0;
      const now = U.uNow.value;

      if (phase === 'form') {
        // the words, as each part of it is made
        if (step === 0 && held >= BLUE) { step = 1; say(); }
        if (step === 1 && held >= RED) { step = 2; say(); heard?.('purple', { what: 'red' }); }
        if (step === 2 && held >= MEET) { step = 3; heard?.('purple', { what: 'meet' }); }
        if (step === 3 && held >= MET) { step = 4; say(null, true); flash = 1; heard?.('purple', { what: 'made' }); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), sp = 3 + 5 * Math.random(); fx.spawn({ kind: 1, x: meet.x, y: meet.y, z: meet.z, vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.cos(b) * sp, vz: Math.sin(b) * Math.sin(a) * sp, life: 0.25 + 0.3 * Math.random(), size: [0.04, 0.012], colour: [0.9, 0.7, 1], drag: 3 }); } }
        if (step >= 4 && step - 4 < LINES && held >= MET + 0.35 + (step - 4) * SAY) { say(step - 4); step++; }
        if (step === 4 + LINES && held >= FULL) { step++; say(null, true); flash = 1; heard?.('purple', { what: 'full' }); }
        // Blue at the left hand, then Red at the right; brought together, turning round one another, and one
        const b = ease(clamp01((held - BLUE) / 0.35)), r = ease(clamp01((held - RED) / 0.35)), m = ease(clamp01((held - MEET) / (MET - MEET)));
        const spread = 0.62 * (1 - m), turn = m * Math.PI * 1.25, wob = 0.025;
        meet.copy(base);
        blue.p.copy(base).addScaledVector(right, -spread * Math.cos(turn)).addScaledVector(up, spread * Math.sin(turn) * 0.6 + wob * Math.sin(now * 7));
        red.p.copy(base).addScaledVector(right, spread * Math.cos(turn)).addScaledVector(up, -spread * Math.sin(turn) * 0.6 + wob * Math.sin(now * 6 + 2));
        const throb = 1 + 0.08 * Math.sin(now * 23);
        blue.r = 0.13 * b * throb * (1 - 0.6 * m); blue.power = b * (1 - ease(clamp01((held - MET + 0.12) / 0.12)));
        red.r = 0.13 * r * throb * (1 - 0.6 * m); red.power = r * (1 - ease(clamp01((held - MET + 0.12) / 0.12)));
        const k = clamp01((held - MET - 0.35) / (LINES * SAY)), made = ease(clamp01((held - MET + 0.1) / 0.3));
        orb.p.copy(meet); orb.r = (0.28 + 0.12 * k + (held >= FULL ? 0.04 : 0)) * made * (1 + 0.04 * Math.sin(now * 31)); orb.power = made;
        // Blue draws in: light and dust from all round come to it. Red throws out: sparks fly from it.
        const nb = 70 * dt * b * (1 - m);
        for (let q = Math.floor(nb) + (Math.random() < nb % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, el = Math.acos(2 * Math.random() - 1), d = 0.5 + 0.9 * Math.random(), sp = 2.2 + 2 * Math.random(); tmp.set(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a)); fx.spawn({ kind: Math.random() < 0.6 ? 1 : 3, x: blue.p.x + tmp.x * d, y: blue.p.y + tmp.y * d, z: blue.p.z + tmp.z * d, vx: -tmp.x * sp, vy: -tmp.y * sp, vz: -tmp.z * sp, life: d / sp, size: [0.025, 0.01], colour: Math.random() < 0.4 ? [0.8, 0.9, 1] : [0.25, 0.5, 1] }); }
        const nr = 80 * dt * r * (1 - m);
        for (let q = Math.floor(nr) + (Math.random() < nr % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, el = Math.acos(2 * Math.random() - 1), sp = 2.5 + 4 * Math.random(); tmp.set(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a)); fx.spawn({ kind: 1, x: red.p.x + tmp.x * red.r, y: red.p.y + tmp.y * red.r, z: red.p.z + tmp.z * red.r, vx: tmp.x * sp, vy: tmp.y * sp, vz: tmp.z * sp, life: 0.18 + 0.22 * Math.random(), size: [0.03, 0.01], colour: Math.random() < 0.4 ? [1, 0.85, 0.7] : [1, 0.25, 0.12], drag: 1.5 }); }
        // (and as they turn together, a thread of light between them)
        if (m > 0 && m < 1) { const n = 40 * dt; for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const u = Math.random(); tmp.copy(blue.p).lerp(red.p, u); fx.spawn({ kind: 3, x: tmp.x, y: tmp.y, z: tmp.z, vx: rnd(0.3), vy: rnd(0.3), vz: rnd(0.3), life: 0.15, size: [0.06, 0.02], colour: u < 0.5 ? [0.5, 0.6, 1] : [1, 0.5, 0.5] }); } }
        // The violet: it crackles, the air about it is drawn in, and the world goes still and dark round it.
        if (made > 0) {
          const n = (30 + 60 * k) * dt;
          for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
            const a = Math.random() * 6.283, el = Math.acos(2 * Math.random() - 1); tmp.set(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
            // (arcs that leap off its skin and back)
            tmp2.set(rnd(1), rnd(1), rnd(1)).cross(tmp).normalize();
            fx.spawn({ kind: 5, x: orb.p.x + tmp.x * orb.r * 1.05, y: orb.p.y + tmp.y * orb.r * 1.05, z: orb.p.z + tmp.z * orb.r * 1.05, vx: tmp2.x * 3, vy: tmp2.y * 3, vz: tmp2.z * 3, life: 0.06 + 0.06 * Math.random(), size: [0.006, 0.006], colour: Math.random() < 0.5 ? [1, 0.85, 1] : [0.7, 0.4, 1], alpha: 1, rot: 4 + 6 * Math.random() });
            if (Math.random() < 0.5) { const d = 1.2 + 1.5 * Math.random(), sp = 3 + 3 * Math.random(); fx.spawn({ kind: 1, x: orb.p.x + tmp.x * d, y: orb.p.y + tmp.y * d, z: orb.p.z + tmp.z * d, vx: -tmp.x * sp, vy: -tmp.y * sp, vz: -tmp.z * sp, life: (d - orb.r) / sp, size: [0.03, 0.01], colour: [0.75, 0.5, 1] }); }
          }
          wantDark = 0.42 + 0.35 * k;
          shake = 0.05 + 0.18 * k * k;
          Object.assign(light, { x: orb.p.x, y: orb.p.y, z: orb.p.z, r: 9 + 8 * k, c: [1.2, 0.4, 2.4], power: 0.9 * made });
        } else if (b > 0) {
          const c = r > 0.5 ? [1.4, 0.6, 1.5] : [0.4, 0.7, 2.2];
          Object.assign(light, { x: base.x, y: base.y, z: base.z, r: 6, c, power: 0.6 * Math.max(b, r) });
        }
        fovK += (clamp01(held / MET) - fovK) * Math.min(1, realDt * 4);
        if (held >= FULL) pace = 0.85;
      } else if (phase === 'fizzle') {
        // let go too soon: the two go out, Blue drawn in on itself and Red thrown apart
        age += realDt;
        for (const o of all) { o.power = Math.max(0, o.power - realDt * 4); o.r *= Math.exp(-realDt * 5); }
        fovK *= Math.exp(-realDt * 6);
        if (age > 0.4) { phase = 'idle'; for (const o of all) o.power = 0; cool = 0.15; }
      } else if (phase === 'fly' || phase === 'fade') {
        age += dt; real += realDt;
        // The instant it is thrown: everything stops, white; then it goes.
        if (real < 0.1) { pace = 0.05; white = Math.max(white, 0.55 * (1 - real / 0.1)); }
        const prevX = orb.p.x, prevY = orb.p.y, prevZ = orb.p.z;
        if (phase === 'fly') {
          speed = V0 + (V1 - V0) * ease(clamp01(age / 0.9));
          const go = speed * dt;
          orb.p.addScaledVector(way, go); travelled += go;
          // (it goes straight; but it is not buried: where the land rises into its way it rides over at the depth it cut, half sunk, and takes the top off)
          const floor = world.ground(orb.p.x, orb.p.z) - 0.35 * R;
          if (orb.p.y < floor) { orb.p.y = floor; if (way.y < 0) { way.y = 0; way.normalize(); } }
          // (it swells as it goes, to its full size a few of its widths out: not in the thrower's face)
          Rnow = R * (0.14 + 0.86 * ease(clamp01(travelled / (R * 2.6))));
          orb.r = Rnow * (1 + 0.025 * Math.sin(now * 37)); orb.power = 1;
          if (go > 0) {
            // Whatever it passes through is not there any more.
            const r0 = ruin?.hollow({ x: prevX, y: prevY, z: prevZ }, orb.p, Rnow * 0.96, Rnow * EDGE, travelled === go);
            if (r0) { stats.gone += r0.gone; stats.torn += r0.torn; stats.trees += r0.trees; if (r0.gone > 0 || r0.trees > 0) heard?.('purple', { what: 'take', n: r0.gone, trees: r0.trees, p: orb.p.clone() }); }
            fire?.quench?.(orb.p.x, orb.p.z, Rnow);
            // (and the ground: taken out behind it, a stretch at a time)
            const gy = world.ground(orb.p.x, orb.p.z);
            trail.push([orb.p.x, orb.p.y, orb.p.z]);
            sinceBore += go;
            if (world.digs && sinceBore > 4.5 && orb.p.y - Rnow < gy + 0.5) { bored.push([orb.p.x, orb.p.y, orb.p.z]); stats.cells += world.bore(bored.slice(-2), Rnow * 0.97); sinceBore = 0; }
            else if (sinceBore > 4.5) { bored.push([orb.p.x, orb.p.y, orb.p.z]); sinceBore = 0; }
            if (orb.p.y - Rnow < gy + 0.3) { world.mark(orb.p.x, orb.p.z, Rnow * 1.05, 1, -1); world.mark(orb.p.x, orb.p.z, Rnow * 1.05, 3, -1); }
            // (where it skims water, the water is thrown up in a sheet either side)
            if (gy < world.water && orb.p.y - Rnow < world.water + 0.2) for (let i = 0; i < 10; i++) { const s = Math.random() < 0.5 ? -1 : 1; tmp.set(-way.z, 0, way.x).multiplyScalar(s); fx.spawn({ kind: 2, x: orb.p.x + tmp.x * Rnow, y: world.water + 0.3, z: orb.p.z + tmp.z * Rnow, vx: tmp.x * (4 + 6 * Math.random()) + way.x * 5, vy: 4 + 6 * Math.random(), vz: tmp.z * (4 + 6 * Math.random()) + way.z * 5, life: 1.2 + Math.random(), size: [0.8, 3.2], colour: [0.9, 0.93, 1], alpha: 0.5, drag: 0.8 }); }
          }
          const off = Math.max(Math.abs(orb.p.x - MAP.x0 - MAP.size / 2), Math.abs(orb.p.z - MAP.z0 - MAP.size / 2)) > MAP.size / 2 + 40;
          if (travelled > RANGE * (1 + 0.25 * more) || off || orb.p.y > 160) { phase = 'fade'; age = 0; heard?.('purple', { what: 'end' }); if (bored.length && world.digs) stats.cells += world.bore([bored[bored.length - 1], [orb.p.x, orb.p.y, orb.p.z]], Rnow * 0.97); }
        } else {
          // at the end of its way: it goes on a little, and goes out, drawn in on itself
          orb.p.addScaledVector(way, speed * dt * 0.5);
          orb.power = Math.max(0, 1 - age / 0.7); orb.r = Rnow * (1 - 0.6 * age / 0.7);
          if (age > 0.7) { phase = 'idle'; orb.power = 0; cool = 0.6; }
        }
        // what is seen of it going: arcs off its skin, light shed behind it, and dust and grit drawn in after it
        const f = phase === 'fly' ? 1 : orb.power, n = 110 * dt * f;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
          const a = Math.random() * 6.283, el = Math.acos(2 * Math.random() - 1); tmp.set(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
          tmp2.set(rnd(1), rnd(1), rnd(1)).cross(tmp).normalize();
          fx.spawn({ kind: 5, x: orb.p.x + tmp.x * orb.r * 1.03, y: orb.p.y + tmp.y * orb.r * 1.03, z: orb.p.z + tmp.z * orb.r * 1.03, vx: tmp2.x * 9 + way.x * speed * 0.6, vy: tmp2.y * 9 + way.y * speed * 0.6, vz: tmp2.z * 9 + way.z * speed * 0.6, life: 0.07 + 0.07 * Math.random(), size: [0.02 * orb.r, 0.02 * orb.r], colour: Math.random() < 0.5 ? [1, 0.85, 1] : [0.75, 0.4, 1], alpha: 1, rot: 4 + 6 * Math.random() });
          // (motes left hanging in its wake, and drifting)
          const back = Math.random() * speed * dt;
          fx.spawn({ kind: 3, x: orb.p.x + tmp.x * orb.r * 0.9 - way.x * back, y: orb.p.y + tmp.y * orb.r * 0.9 - way.y * back, z: orb.p.z + tmp.z * orb.r * 0.9 - way.z * back, vx: tmp.x * 1.5, vy: tmp.y * 1.5 + 0.4, vz: tmp.z * 1.5, life: 0.8 + 1.4 * Math.random(), size: [0.12 + 0.1 * Math.random(), 0.03], colour: Math.random() < 0.3 ? [1, 0.8, 1] : [0.6, 0.3, 1], drag: 1.2 });
        }
        // the light it leaves along its way, a corridor of violet that fades
        if (phase === 'fly' && Math.random() < 30 * dt && capAt(orb.p, 3 + orb.r) < 0.5) fx.spawn({ kind: 6, x: orb.p.x - way.x * orb.r * 1.5, y: orb.p.y, z: orb.p.z - way.z * orb.r * 1.5, vx: way.x * 4, vy: 0, vz: way.z * 4, life: 1.1, size: [orb.r * 1.6, orb.r * 3.2], colour: [0.6, 0.2, 1], alpha: 0.28 });
        // (and the dust off the edge of the trench, falling in)
        const gy = world.ground(orb.p.x, orb.p.z);
        if (phase === 'fly' && orb.p.y - orb.r < gy + 0.5) {
          const n2 = 40 * dt;
          for (let q = Math.floor(n2) + (Math.random() < n2 % 1 ? 1 : 0); q > 0; q--) { const s = Math.random() < 0.5 ? -1 : 1, back = 2 + 6 * Math.random(); tmp.set(-way.z, 0, way.x).normalize().multiplyScalar(s * orb.r * (0.9 + 0.2 * Math.random())); const x = orb.p.x + tmp.x - way.x * back, z = orb.p.z + tmp.z - way.z * back; fx.spawn({ kind: 2, x, y: world.ground(x, z) + 0.6, z, vx: -tmp.x * 0.6 + way.x * 3, vy: 0.6 + Math.random(), vz: -tmp.z * 0.6 + way.z * 3, life: 1.6 + 1.2 * Math.random(), size: [0.8, 3], colour: [0.55, 0.46, 0.5], alpha: 0.32, drag: 1 }); }
        }
        // (the grass is laid flat about it as it passes, and away from it)
        if (U.uShock.value.w <= 0.0001 || phase === 'fly') U.uShock.value.set(orb.p.x, orb.p.z, orb.r * 1.5, phase === 'fly' ? 2.6 : 2.6 * orb.power);
        const far = Math.max(0, 1 - camera.position.distanceTo(orb.p) / 120);
        shake = (1.4 * Math.exp(-age * 2.5) + 0.35 * far) * (phase === 'fly' ? 1 : orb.power);
        wantDark = 0.5 * Math.exp(-age * 0.55) * (phase === 'fly' ? 1 : orb.power);
        Object.assign(light, { x: orb.p.x, y: orb.p.y, z: orb.p.z, r: 26 + 4 * orb.r, c: [1.4, 0.45, 2.7], power: phase === 'fly' ? 1 : orb.power });
        if (phase === 'idle') { U.uShock.value.w = 0; trailGlow = 3.5; }
        fovK *= Math.exp(-realDt * 8);
      } else {
        fovK *= Math.exp(-realDt * 6);
      }
      // (for a while after, motes of violet rise out of the trench it left)
      if (trailGlow > 0 && trail.length > 1) {
        trailGlow = Math.max(0, trailGlow - dt);
        const n = 50 * dt * Math.min(1, trailGlow / 1.5);
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const p = trail[Math.floor(Math.random() * trail.length)], x = p[0] + rnd(R * 0.7), z = p[2] + rnd(R * 0.7); fx.spawn({ kind: 3, x, y: world.ground(x, z) + 0.2, z, vx: rnd(0.2), vy: 0.6 + 1.2 * Math.random(), vz: rnd(0.2), life: 1.2 + Math.random(), size: [0.14, 0.035], colour: Math.random() < 0.3 ? [1, 0.8, 1] : [0.6, 0.3, 1] }); }
      }
      punch *= Math.exp(-realDt * 2.2); if (punch < 0.003) punch = 0;
      kick = Math.max(0, kick - realDt * 4);
      flash = Math.max(0, flash - realDt * 3.5);
      white = Math.max(0, white - realDt * 3);
      orb.ball.material.uniforms.uFlash.value = flash * 0.8;
      orb.ball.material.uniforms.uSpin.value = phase === 'fly' || phase === 'fade' ? 2.2 : 1;
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 3 : 1.2));
      if (phase === 'idle' && trailGlow <= 0) trail.length = 0;
      for (const o of all) place(o, camera);
    },
  };
  let trailGlow = 0;
  api._warm = 0;
  return api;
}

// The Ten Shadows: the forbidden summoning. Eight-Handled Sword Divergent Sila Divine General Mahoraga.
//
// Held, whoever casts it takes the stance: the right fist thrust out, the left hand closed on the right wrist. The
// shadow under them begins to spread and the day to drain, and the words are said, a line at a time: "With this
// treasure, I summon...", "Eight-Handled Sword", "Divergent Sila Divine General", "Mahoraga". Let go before the last
// of them and the shadow draws back and nothing comes. Hold on to the end and it cannot be taken back.
//
// The first time, it is not a summoning but an exorcism ritual, and what comes is not theirs. The shadow runs out from
// their feet to a place ahead and pools there; stones and sods lift off the ground about it and hang; the wind gets up
// and the grass leans in to it; the wheel is made over the pool; and he rises out of it, his back to them, the shadow
// running off him. Then everything stops. The air is still and nothing is heard. He turns his head, and then the rest
// of him, toward whoever called him, and drops into his stance, and the ground goes out from under it all.
//
// Then he hunts them, over the whole meadow, through whatever is built in his way (mahoraga-mind.js says what he does
// next): he stands and looks, he walks, and all at once he is on them, with his blade, his fist, his foot or his open hand,
// and is planted after it. And he adapts (adaptation.js) to everything that is done to him: the wheel
// over his head turns a notch, with a sound like nothing else, and what did that to him does it less, and he heals of
// it, and he fights it otherwise. What is done to him shows: he cracks, pieces break out of him, a great enough blow takes
// his left forearm off; and nothing of that closes but when the wheel turns. A blow from him fells whoever called him, and the ritual is void: he goes back into
// the shadow. Bring him down before he has learned what is done to him, and he is subjugated, his wheel stops, he goes
// into shadow, and from then on (kept from one visit to the next) the summoning is theirs: he comes up at their side, and
// goes where their staff points, and strikes there. Settings can have the ritual as it first was, untamed, again.
//
// Everything he is shown is a phenomenon: the spells' own (spells.js reports what it does through entities.harm), and
// what the other spells are doing, read here off each of them as it goes (`watch`).
//
//   hold(down, dt, realDt, feet, yaw, eye, dir, aim)   each frame while it is in hand
//   update(dt, realDt)                                   each frame, whatever is in hand
//   pace, fov, shake, dark, tint, white, ink, view, locked, sign, charge, shock   what it does to the world and the eye
import { onlyShown } from './cull.js';
import * as THREE from 'three';
import { AIR } from './air.js';
import { createBody, SCALE, rockGeometry, PIECE_PLANES } from './mahoraga-body.js';
import { createAdaptation, PHENOMENA, STEPS } from './adaptation.js';
import { createMind, createSenses, WALK, NEAR, BURST, MOVES } from './mahoraga-mind.js';
import { createStatus, reachOf, segReachOf } from './entities.js';
import { SITES } from './structures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { woundCap } from './condition.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const wrap = (a) => a - Math.round(a / TAU) * TAU;
/** From one value to the next at the times given, eased between: each value a number or a list of them. */
function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [t1, b] = list[i], [t0, a] = list[i - 1];
    if (t <= t1) { const u = ease((t - t0) / Math.max(t1 - t0, 1e-6)); return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], u)) : lerp(a, b, u); }
  }
  return list[list.length - 1][1];
}

/**
 * He grows as he adapts: each turn of the wheel makes him so much bigger (of how he was made), to at most so much.
 * Ported from pmar's (o24amine's) GROWS/GROWN; capped lower than pmar's 2.2 so that, fully adapted, he still stands
 * within the meadow's trees and the boss camera's frame.
 */
const GROWS = 0.12, GROWN = 2.0;
/** Where it is kept, from one visit to the next, whether he has been subjugated, and how he is to come. */
const KEEP = 'small-magic.mahoraga';
/** The words, and when each is said, held (s); and when it can no longer be taken back. Tamed, it is said faster. */
const WORDS = ['With this treasure, I summon…', 'Eight-Handled Sword', 'Divergent Sila Divine General', 'Mahoraga'];
const SAID = [0.5, 2.05, 2.85, 3.7], COMMIT = 4.05, SAID_TAME = [0.3, 0.95, 1.45, 2.05], COMMIT_TAME = 2.3;
/** The summoning, after the last word (s): the shadow runs out; the wheel is made; he rises; he has risen; all stops; he turns; he arrives; and they are let go. */
const BEAT = { wheel: 1.35, rise: 2.7, risen: 5.0, still: 5.1, arrive: 7.0, free: 8.1 };
/** How much he can take (and nothing gives it back to him but the wheel); how far ahead he comes up (m). */
const LIFE = 2600, AHEAD = 13;
/** How much of his life, lost to cuts, shows him cut all over (his wound look, held to his missing life). */
const WOUND_PER = 650;
/** Sent somewhere, how far off it must be for him to leap there (m). */
const LEAPS = 18;
/** What he can guard himself against, from before him, and how much of it then gets through. */
const GUARDS = new Set(['fire', 'cold', 'wind', 'void', 'impact', 'slash', 'shrine', 'court']), GUARDED = 0.6;
/** A domain's storm of cuts: the player's Shrine, or the Ashen King's Court (king.js). */
const STORMS = new Set(['shrine', 'court']);
/** What of the spells is cast at him at once (what is poured over him is not answered for, a drop at a time). */
const THROWN = 12;
/** His time in time that is stopped, at each step he has taken toward it. */
const IN_STOPPED = [0, 0.18, 0.42, 0.75, 1];
/** (theirs, in their own stopped time: he comes to move in it the sooner, being on the side of whoever stopped it) */
const IN_STOPPED_ALLY = [0, 0.32, 0.58, 0.82, 1];
/** How much of him must be gone for each piece to be out of him; and what one hit must do to take his forearm off. */
const BREAKS = [0.4, 0.45, 0.6, 0.65, 0.8, 0.85], TEAR = 450, TEARS = new Set(['slash', 'void', 'blast', 'nova', 'shrine', 'court']);
/**
 * What knocks the wheel out of what it is taking apart: a blow of something else, so heavy (raw) at least, landing while
 * it turns for another (the Shrine's storm never: it is itself the thing he is learning). How far back (0 to 1).
 */
const JOLTS = { void: 110, nova: 110, blast: 110, impact: 110, gravity: 110, fire: 110, slash: 300 }, JOLT_BACK = [0.45, 0.35];
/** Struck by one thing after another that he cannot read (mind.chain): so much more of each gets through. */
const CHAIN_BONUS = [0, 0.15, 0.22, 0.29, 0.35];
/** The Shrine's storm: how much of it rocks him (more, the more of it he has learned), and how it fades (s). */
const STORM_ROCKS = 260, STORM_FADE = 1.5;
/** How much of the Shrine he is shown, of what strikes him (it is all one thing, over and over: it is not the faster learned for that); how much of it is the Cleave; and what its own great Cleaves, red, do to him. */
const STORM_LEARNS = 0.75, STORM_SLASH = 0.06, STORM_CLEAVE = 240;
/** Stopped time, shown to him while he is theirs: so much faster than to the one who is against them (he is not hurt by it). */
const ALLY_TIME = 2.4;
/** Where what is built stands that is timber and plaster, more than stone (structures.js): what he tears out of it is that. */
const TIMBERED = [SITES.cottage, SITES.mill];
/** The repair: how high it starts (the crown is 1), so that the wheel has snapped round before it is on him, how fast it comes down him, and when his forearm grows and has grown (s). */
const FRONT = 1.27, FRONT_SPEED = 1.1, GROW = [0.35, 0.75];
const HP_SHOW = { name: 'Eight-Handled Sword Divergent Sila Divine General Mahoraga' };

// ---- what is kept, for both of him ----
const kept = (() => { try { return JSON.parse(localStorage.getItem(KEEP) ?? '{}'); } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch { /* nowhere to keep it */ } };
// (what is shown over the view is one, whichever of him shows it)
let sharedHud = null;

/**
 * One Divine General: `role` 'wild' (the ritual: he is against everyone) or 'ally' (theirs, subjugated). His shape
 * (`shape`, a promise of buildGeometry's arrays) is shared: worked out once, for both.
 */
function createShikigami({ air, world, ruin, fx, fire, scene, camera, walker, entities, player, heard, spells: other, compile = null, grade = null, role, shape }) {
  const U = air.uniforms, rnd = fx.rnd;
  // (how much bigger than he was made he stands now, and so how many metres a unit of him is: he grows as he adapts)
  let size = 1, S = SCALE;
  const ground = (x, z) => Math.max(world.ground(x, z), world.water - 1.3);
  // (and the last of what was heard of him, kept a moment, for whoever looks into what he is doing)
  const said = [];
  const say = (what, o = {}) => { said.push(what); if (said.length > 32) said.shift(); heard?.('mahoraga', { what, ...o }); };

  // ---- his body: worked out away from the page as soon as the meadow is up, for it takes a second or two ----
  let body = null, warmFor = 0, warmRest = false, prepared = false, clipOn = false, warmPiece = null, pieceWarm = 0;
  const ready = new Promise((resolve) => {
    const made = (data) => {
      try { body = createBody({ air, ...(data ? { data } : {}) }); } catch (e) { console.warn('Mahoraga could not be made:', e); resolve(null); return; }
      scene.add(onlyShown(body.root), body.wheelPivot);
      // (his pieces, cut apart, are each drawn cut off by planes of their own: the renderer is to honour them. Set here,
      // as he is first drawn, so that nothing outside him need know of it)
      body.mesh.onBeforeRender = (r) => { r.localClippingEnabled = true; clipOn = true; };
      // (the card builds what he is drawn with away from the frames, out of sight far under the meadow; then he is
      // drawn once small before the eye, for the shadows', which are built only when drawn)
      const shown = () => { if (phase === 'idle') { body.root.position.set(0, -500, 0); body.root.visible = false; body.wheel.visible = false; } warmFor = 3; prepared = true; resolve(body); };
      if (compile) { body.root.position.set(0, -500, 0); body.root.visible = true; body.wheel.visible = true; Promise.resolve(compile(body.root)).then(() => compile(body.wheelPivot)).catch(() => {}).then(shown); }
      else shown();
    };
    shape.then(made);
  });

  // ---- the shadow on the ground: a pool where he comes up, a pool under whoever calls him, and the run of it between ----
  const POOL_N = 110;
  const poolGeo = new THREE.PlaneGeometry(1, 1, POOL_N, POOL_N); poolGeo.rotateX(-Math.PI / 2);
  const poolOwn = { uC: { value: new THREE.Vector2() }, uFrom: { value: new THREE.Vector2() }, uR: { value: 0 }, uFeet: { value: 0 }, uTrail: { value: 0 }, uPower: { value: 0 }, uStir: { value: 0 } };
  const pool = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { ...Object.fromEntries(Object.keys(U).map((k) => [k, U[k]])), ...poolOwn },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: AIR + /* glsl */ `
      uniform vec2 uC; uniform vec2 uFrom; uniform float uR; uniform float uFeet; uniform float uTrail; uniform float uPower; uniform float uStir; varying vec3 vW;
      float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
      void main() {
        vec2 p = vW.xz, q = p - uC;
        float r = length(q), ang = atan(q.y, q.x);
        // (its edge is not round: it creeps out in fingers, and they move)
        float fingers = aNoise(vec2(ang * 5.0 + uNow * 0.15, r * 0.18 - uNow * 0.4)) * 0.6 + aNoise(vec2(ang * 13.0 - uNow * 0.3, uNow * 0.2)) * 0.4;
        float dPool = r - uR * (0.78 + 0.5 * fingers);
        vec2 ab = uC - uFrom; float t = clamp(dot(p - uFrom, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0);
        float wob = aNoise(vec2(t * 9.0 - uNow * 0.8, 3.0)) - 0.5;
        float dTrail = length(p - (uFrom + ab * t)) - (0.5 + 1.1 * t + 0.6 * wob) + step(uTrail, t) * 99.0;
        float dFeet = length(p - uFrom) - uFeet * (0.85 + 0.35 * aNoise(vec2(atan(p.y - uFrom.y, p.x - uFrom.x) * 4.0, uNow * 0.5)));
        float d = smin(smin(dPool, dTrail, 1.6), dFeet, 1.2);
        float a = 1.0 - smoothstep(-0.9, 0.35, d);
        if (a < 0.003) discard;
        // ink, not shade: black through, a dull violet in its depth, the sky's light lying on it, and rings going in
        float ripple = pow(0.5 + 0.5 * sin(r * 2.4 + uNow * 3.2 + fingers * 4.0), 6.0) * smoothstep(uR * 1.2, 0.0, r) * uStir;
        vec3 c = vec3(0.006, 0.005, 0.012) + vec3(0.05, 0.02, 0.09) * (1.0 - smoothstep(-6.0, 0.0, d)) + uSkyCol * 0.07 * ripple + vec3(0.5, 0.45, 0.7) * 0.04 * smoothstep(-0.5, 0.2, d);
        gl_FragColor = vec4(c, a * uPower * (0.88 + 0.12 * ripple));
      }`,
  }));
  pool.frustumCulled = false; pool.renderOrder = 3; pool.visible = false;
  scene.add(pool);
  const poolAt = V(), poolFrom = V();
  /** The shadow laid over the ground between `from` and `c`, as the ground lies now. */
  function layPool(from, c, reach = 18) {
    poolAt.copy(c); poolFrom.copy(from);
    const mx = (from.x + c.x) / 2, mz = (from.z + c.z) / 2, size = Math.hypot(c.x - from.x, c.z - from.z) + reach * 2;
    const p = poolGeo.attributes.position, base = new THREE.PlaneGeometry(1, 1, POOL_N, POOL_N).rotateX(-Math.PI / 2).attributes.position;
    for (let i = 0; i < p.count; i++) { const x = mx + base.getX(i) * size, z = mz + base.getZ(i) * size; p.setXYZ(i, x, Math.max(world.ground(x, z), world.water) + 0.06, z); }
    p.needsUpdate = true; poolGeo.computeBoundingSphere();
    poolOwn.uC.value.set(c.x, c.z); poolOwn.uFrom.value.set(from.x, from.z);
  }

  // ---- stones, sods and earth lifted off the ground about the pool, that hang, and come down ----
  const ROCKS = 46;
  const rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const rocks = new THREE.InstancedMesh(rockGeometry(3, 1), rockMat, ROCKS);
  rocks.castShadow = true; rocks.frustumCulled = false; rocks.visible = false;
  rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const stones = Array.from({ length: ROCKS }, (_, i) => ({ p: V(), v: V(), base: V(), spin: V(), rot: new THREE.Euler(), size: 0.2 + 0.55 * Math.random() ** 2, hang: 0, state: 'gone', delay: Math.random(), i }));
  for (const s of stones) rocks.setColorAt(s.i, new THREE.Color().setHSL(0.07 + 0.04 * Math.random(), 0.22 + 0.2 * Math.random(), 0.2 + 0.18 * Math.random()));
  scene.add(rocks);
  const mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), one = V(1, 1, 1), hid = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---- what he throws: a slab of the meadow, torn up; or, in the hamlet, a piece of whatever is built there, torn out ----
  // (all of it one material, its colours in its corners: what he throws is never something the card has to build anew mid-fight)
  const tinted = (g, col) => { const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = 0.86 + 0.28 * Math.random(); a.set([c.r * k, c.g * k, c.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const rockMat2 = new THREE.MeshLambertMaterial({ vertexColors: true });
  /** A wall torn out: blocks of it still in bond, as they came away; and (`timber`) a beam and plaster with them. */
  function masonry(timber) {
    const parts = [], stone = ['#8d8a83', '#7f7b73', '#9a958b'];
    const box = (w, h, d, x, y, z, col, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); parts.push(tinted(g, col)); };
    const j = () => (Math.random() - 0.5) * 0.08;
    // (courses of stone, staggered, a little out of true where they were wrenched)
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row === 2 ? 1 : 0); i++) box(0.62 + j(), 0.42, 0.5 + j(), -0.66 + i * 0.66 + (row % 2) * 0.33, -0.44 + row * 0.44, j() * 2, stone[(row + i) % 3], j(), j() * 2, j());
    if (timber) { box(2.2, 0.22, 0.24, 0.1, 0.72, 0.28, '#6b4a2e', 0, 0, 0.12); box(0.22, 1.5, 0.22, -0.9, 0.1, 0.32, '#5d3f27', 0, 0, -0.08); box(0.9, 0.7, 0.08, 0.25, 0.3, 0.34, '#d9ccb2', 0, 0.05, 0.04); }
    const g = mergeGeometries(parts); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
  const ROCK = { slab: tinted(rockGeometry(7, 1), '#7a6450'), stone: masonry(false), timber: masonry(true) };
  const slab = new THREE.Mesh(ROCK.slab, rockMat2);
  slab.castShadow = true; slab.visible = false; slab.frustumCulled = false; scene.add(slab);
  // (cut in two in the air: the halves)
  const halves = [0, 1].map(() => { const m = new THREE.Mesh(ROCK.slab, rockMat2); m.castShadow = true; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, p: V(), v: V(), spin: V(), on: false }; });
  // by: who it is thrown at now (null: him, at whoever he is against; 'player': struck back at him). owed: what struck it,
  // held until time moves. wt: when it was thrown (the spell of time's clock). mass: how heavy (what is built is the heavier).
  const thrown = { on: false, held: false, p: V(), v: V(), spin: V(), t: 0, by: null, owed: [], wt: 0, mass: 1, kind: 'slab', dud: false };
  // (and, flying, a thing in the meadow to be struck: by whoever plays, and only by them)
  const rockE = { name: 'thrown', faction: 'debris', alive: false, solid: true, radius: 1.3, height: 2.4, pos: V(),
    takes: (h) => { if (thrown.on && !thrown.dud && thrown.by !== 'player') thrown.owed.push({ kind: h.phenomenon ?? h.kind, dir: h.dir?.clone?.() ?? null, amount: h.amount ?? 0, push: h.push ?? 0, still: (thrown.still ?? 0) > 0 }); } };
  const rockOut = () => { if (rockE.alive || entities.list.includes(rockE)) { rockE.alive = false; entities.remove(rockE); } };

  // ---- light: the ring that goes out from the wheel as it turns; the cut of the world-cutting slash; the sweep of his blade ----
  const glowMat = (frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...Object.fromEntries(Object.keys(U).map((k) => [k, U[k]])), uPower: { value: 0 }, uCol: { value: new THREE.Color(1, 0.85, 0.55) } }, vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: AIR + 'uniform float uPower; uniform vec3 uCol; varying vec2 vUv; varying vec3 vW;\n' + frag });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96, 1), glowMat('void main() { float e = vUv.x; float f = pow(sin(3.1416 * clamp((length(vUv - 0.5) - 0.0) * 2.0, 0.0, 1.0)), 2.0); gl_FragColor = vec4(uCol * 2.2 * uPower, 1.0); }'));
  halo.rotation.x = -Math.PI / 2; halo.visible = false; halo.frustumCulled = false; halo.renderOrder = 9; scene.add(halo);
  // (the world-cutting slash: a sheet of light opening out from his blade, thin, and very bright at its edge)
  const ARC_N = 64, arcGeo = new THREE.BufferGeometry(), arcPos = new Float32Array((ARC_N + 1) * 2 * 3), arcUv = new Float32Array((ARC_N + 1) * 2 * 2), arcIdx = [];
  for (let i = 0; i <= ARC_N; i++) { arcUv.set([i / ARC_N, 0, i / ARC_N, 1], i * 4); if (i < ARC_N) { const a = i * 2; arcIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3)); arcGeo.setAttribute('uv', new THREE.BufferAttribute(arcUv, 2)); arcGeo.setIndex(arcIdx);
  const arc = new THREE.Mesh(arcGeo, glowMat('void main() { float edge = pow(vUv.y, 14.0), body = vUv.y * 0.12, ends = sin(3.1416 * vUv.x); gl_FragColor = vec4(mix(uCol, vec3(1.0), edge) * (edge * 3.0 + body) * ends * uPower, 1.0); }'));
  arc.frustumCulled = false; arc.visible = false; arc.renderOrder = 9; scene.add(arc);
  // (the sweep of the blade: the sheet of air it has just passed through)
  const SWEEP = 14, swGeo = new THREE.BufferGeometry(), swPos = new Float32Array(SWEEP * 2 * 3), swUv = new Float32Array(SWEEP * 2 * 2), swIdx = [];
  for (let i = 0; i < SWEEP; i++) { swUv.set([i / (SWEEP - 1), 0, i / (SWEEP - 1), 1], i * 4); if (i < SWEEP - 1) { const a = i * 2; swIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  swGeo.setAttribute('position', new THREE.BufferAttribute(swPos, 3)); swGeo.setAttribute('uv', new THREE.BufferAttribute(swUv, 2)); swGeo.setIndex(swIdx);
  const sweep = new THREE.Mesh(swGeo, glowMat('void main() { float lead = pow(vUv.x, 2.4), out_ = smoothstep(0.15, 1.0, vUv.y); float streak = 0.55 + 0.45 * smoothstep(0.3, 0.7, aNoise(vec2(vUv.y * 26.0, vUv.x * 2.0 + uNow))); gl_FragColor = vec4(mix(vec3(0.85, 0.86, 0.95), vec3(1.0, 0.95, 0.85) * 1.5, lead) * lead * out_ * streak * 0.55 * uPower, 1.0); }'));
  sweep.frustumCulled = false; sweep.visible = false; sweep.renderOrder = 9; scene.add(sweep);
  const trail = [];

  // ---- what is shown over the view: his name and how much of him is left, what he has adapted to; the words; the end ----
  const hud = sharedHud ??= (() => {
    if (typeof document === 'undefined') return null;
    const css = document.createElement('style');
    css.textContent = `
      #mh { position: fixed; left: 50%; bottom: 7vh; transform: translateX(-50%); width: min(62vw, 92vh); display: flex; flex-direction: column; pointer-events: none; color: #f2ece0; font-family: 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif; text-align: center; opacity: 0; transition: opacity 1.4s ease; text-shadow: 0 0.1vh 0.6vh rgba(4, 3, 10, 0.85); }
      #mh.on { opacity: 1; }
      #mh .n { font-size: 1.45vh; letter-spacing: 0.32em; text-transform: uppercase; opacity: 0.85; }
      #mh .b { position: relative; height: 0.62vh; margin: 0.9vh 0 0; background: rgba(8, 6, 14, 0.55); box-shadow: 0 0 0 1px rgba(242, 236, 224, 0.28); }
      #mh .b i { position: absolute; inset: 0; transform-origin: left; }
      #mh .b .lag { background: rgba(214, 168, 92, 0.55); transition: transform 0.9s ease 0.35s; }
      #mh .b .now { background: linear-gradient(#f4eedf, #c9c1b2); }
      #mh .a { display: flex; justify-content: center; gap: 1.6vh; margin-bottom: 1vh; order: -1; min-height: 1.6vh; font-size: 1.25vh; letter-spacing: 0.22em; text-transform: uppercase; }
      #mh .a span { display: inline-flex; align-items: center; gap: 0.6vh; opacity: 0.78; transition: opacity 0.5s, color 0.5s; }
      #mh .a span.x { color: #e9c56e; opacity: 1; }
      #mh .a b { display: inline-block; width: 0.75vh; height: 0.75vh; border: 1px solid currentColor; transform: rotate(45deg); margin-left: 0.25vh; }
      #mh .a b.f { background: currentColor; }
      #mh .a span.t b:last-of-type { animation: mhPulse 0.5s ease-in-out infinite alternate; }
      @keyframes mhPulse { from { opacity: 0.25; } to { opacity: 1; } }
      #mh .a span.j { color: #ff7a5c; opacity: 1; animation: mhJolt 0.6s ease-out both; }
      @keyframes mhJolt { 0% { transform: translateY(-0.25vh) scale(1.12); text-shadow: 0 0 1.2vh rgba(255, 90, 60, 0.95); } 35% { transform: translateX(-0.3vh); } 60% { transform: translateX(0.2vh); } 100% { transform: none; } }
      #mh .b { transition: box-shadow 0.35s ease; }
      #mh .b.c1 { box-shadow: 0 0 0 1px rgba(170, 225, 255, 0.45), 0 0 0.6vh rgba(150, 215, 255, 0.25); }
      #mh .b.c2 { box-shadow: 0 0 0 1px rgba(185, 235, 255, 0.65), 0 0 1vh rgba(150, 215, 255, 0.4); }
      #mh .b.c3, #mh .b.c4 { box-shadow: 0 0 0 1px rgba(210, 245, 255, 0.85), 0 0 1.5vh rgba(150, 220, 255, 0.55); }
      #mh-say { position: fixed; left: 0; right: 0; bottom: 17vh; pointer-events: none; text-align: center; color: #efe7d6; font: italic 2.7vh/1.4 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif; letter-spacing: 0.08em; text-shadow: 0 0 1.2vh rgba(0, 0, 0, 0.95), 0 0.2vh 0.4vh rgba(0, 0, 0, 0.9); }
      #mh-say span { display: block; opacity: 0; transform: translateY(0.6vh); transition: opacity 0.9s ease, transform 0.9s ease, letter-spacing 2.4s ease; }
      #mh-say span.in { opacity: 1; transform: none; }
      #mh-say span.name { font-style: normal; font-size: 4.2vh; letter-spacing: 0.5em; text-transform: uppercase; }
      #mh-say span.name.in { letter-spacing: 0.62em; }
      #mh-end { position: fixed; left: 0; right: 0; top: 40vh; pointer-events: none; text-align: center; color: #f3ead2; font-family: 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif; opacity: 0; transition: opacity 2.2s ease; text-shadow: 0 0 1.6vh rgba(0, 0, 0, 0.8); }
      #mh-end.on { opacity: 1; }
      #mh-end .r { width: 0; height: 1px; margin: 1.6vh auto; background: linear-gradient(90deg, transparent, #e2c27a, transparent); transition: width 2.6s ease 0.3s; }
      #mh-end.on .r { width: min(52vw, 70vh); }
      #mh-end .w { font-size: 3.3vh; letter-spacing: 0.58em; text-transform: uppercase; padding-left: 0.58em; }
      #mh-end .s { margin-top: 0.4vh; font-size: 1.4vh; letter-spacing: 0.3em; text-transform: uppercase; opacity: 0.7; }
      #mh.warm, #mh-say.warm, #mh-end.warm, #mh-say.warm span { opacity: 0.012 !important; transition: none !important; }
      body.shot #mh, body.shot #mh-say, body.shot #mh-end, body.menued #mh, body.menued #mh-say { display: none; }`;
    document.head.appendChild(css);
    const box = document.createElement('div'); box.id = 'mh';
    box.innerHTML = `<div class="n">${HP_SHOW.name}</div><div class="b"><i class="lag"></i><i class="now"></i></div><div class="a"></div>`;
    const sayEl = document.createElement('div'); sayEl.id = 'mh-say';
    const end = document.createElement('div'); end.id = 'mh-end';
    end.innerHTML = '<div class="r"></div><div class="w">Divine General Subjugated</div><div class="r"></div><div class="s">Mahoraga comes at your side now \u00b7 use Settings to face the ritual again</div>';
    document.body.append(box, sayEl, end);
    const now = box.querySelector('.now'), lag = box.querySelector('.lag'), list = box.querySelector('.a'), bar = box.querySelector('.b');
    let shownK = -1, listed = '', chained = 0;
    return {
      show(on) { box.classList.toggle('on', on); },
      life(k) { if (Math.abs(k - shownK) < 0.002) return; shownK = k; now.style.transform = `scaleX(${k})`; lag.style.transform = `scaleX(${k})`; },
      /** How many different things in a row he has been struck by: the edge of his bar lit cold, the more of them. */
      chain(n) { n = Math.min(4, n | 0); if (n === chained) return; bar.classList.remove(`c${chained}`); chained = n; if (n) bar.classList.add(`c${n}`); },
      /** `jolted`: the one the wheel was knocked out of, a moment ago (shown red, and shaken). */
      known(list2, jolted = '') {
        const html = list2.filter((o) => o.level > 0 || o.analysing || o.kind === jolted).map((o) => `<span class="${o.level >= (o.steps ?? STEPS) ? 'x' : ''}${o.analysing ? ' t' : ''}${o.kind === jolted ? ' j' : ''}">${PHENOMENA[o.kind]?.name ?? o.kind}${Array.from({ length: o.steps ?? STEPS }, (_, i) => `<b class="${i < o.level ? 'f' : ''}"></b>`).join('')}</span>`).join('');
        if (html !== listed) { listed = html; list.innerHTML = html; }
      },
      words(lines, n, from = 0) {
        while (sayEl.children.length < lines.length) { const s = document.createElement('span'); sayEl.appendChild(s); }
        lines.forEach((l, i) => { const s = sayEl.children[i]; if (s.textContent !== l) s.textContent = l; s.className = (i === lines.length - 1 && lines.length === 4 ? 'name ' : '') + (i < n && i >= from ? 'in' : ''); });
      },
      quiet() { for (const s of sayEl.children) s.className = s.className.replace('in', ''); },
      end(on) { end.classList.toggle('on', on); },
      // (all of it laid out and painted, all but unseen, under the cover: the browser builds what it paints such a thing
      // with the first time it does, and the view stopped for a third of a second as the hunt began)
      warm(on) {
        for (const el of [box, sayEl, end]) el.classList.toggle('warm', on);
        if (on) { this.words(WORDS, 4); this.life(0.6); this.known(Object.keys(PHENOMENA).slice(0, 4).map((kind, i) => ({ kind, level: i + 1, analysing: i === 0 }))); }
        else { this.quiet(); this.life(1); this.known([]); this.chain(0); }
      },
    };
  })();

  // ---- he, as an entity: what is struck, what he hunts with ----
  const me = {
    name: 'Mahoraga', faction: 'wild', alive: false, solid: true, radius: 1.25, height: 1.95 * S,
    pos: V(), status: createStatus(),
    get adaptation() { return adapt; },
    /** Set to guard (tamed, `Q`): he stands between whoever called him and what threatens them, his arms across him. */
    get guarding() { return phase === 'ally' && stance === 'guard'; },
    get windingUp() {
      if (!act || act.t > act.dur * 0.36) return null;
      if (['swing', 'chop', 'worldcut'].includes(act.kind)) return 'slash';
      return act.kind === 'stomp' || act.kind === 'punch' ? 'impact' : null;
    },
    /** A blow of his on its way (for whoever watches him: the Ashen King sees the wind-up), and when it lands (s), and on whom. */
    get strikeIn() {
      if (!act || !['swing', 'chop', 'punch', 'stomp', 'worldcut'].includes(act.kind)) return null;
      const at = act.dur * (act.kind === 'worldcut' ? 0.6 : 0.45);
      return act.t < at ? { kind: act.kind, eta: at - act.t, power: act.kind === 'punch' || act.kind === 'stomp' ? 0.1 : 0.16, on: target()?.e ?? null } : null;
    },
    takes: (h) => takes(h),
    // the domain (domain.js): what it puts in him, every moment he is in it; that it is over; how much of him it has (0 to
    // 1); where his head is; and whether he has learned it through, and breaks it
    voidHit: (o) => voidHit(o), voidOver: (o) => voidOver(o), get overloaded() { return overload; }, head: (out) => (body ? body.at('Head', out) : out), breaksOut: false, spared: false,
  };
  const adapt = createAdaptation({ onTurn: (k, level, heal) => turned(k, level, heal), onAnalyse: (k, dur) => { analysing = { kind: k, dur, t: 0 }; say('analyse', { p: me.pos, dur }); } });
  const status = me.status;

  // ---- how things stand ----
  // phase: idle; ritual (the words being said); summon (he is coming); fight (untamed: hunting); fall (brought down);
  // depart (whoever called him was felled: he goes); rise and ally (tamed: coming, and at their side); dismiss.
  let phase = 'idle', held = 0, step = 0, t = 0, cool = 0, wild = true, life = LIFE, lifeShown = LIFE, fury = 1;
  const caster = V(), casterYaw = { v: 0 }, spawn = V(), vel = V(), want = V(), flat = V(), tmp = V(), tmp2 = V(), tmp3 = V();
  let yaw = 0, rootY = 0, air2 = null, act = null, last = '', analysing = null;
  const mind = createMind(), coolOf = mind.cool, sense = createSenses();
  let smashCool = 0, mine = null, notch = 0, settle = 0, swat = 9, prey = null, preyOther = 0, lookFor = 0;
  // (a burst: over the ground, from and to, all at once; and whoever he has hold of)
  const slide = { on: false, from: V(), to: V(), t: 0 };
  let caught = null;
  // his feet: where each is planted, and the step it is taking
  const feet = [1, -1].map((k) => ({ k, at: V(), from: V(), to: V(), t: 1, dur: 0.5, pitch: 0 }));
  let gait = 0;
  // what is done to the eye and the world
  let pace = 1, slow = 0, shake = 0, fovK = 0, punch = 0, dark = 0, white = 0, ink = 0, inkFor = 0, hush = 0, signK = 0, lockK = false, windWas = null;
  const view = { k: 0, eye: V(), target: V() }, shock = { centre: V(), r: 0, p: 0, on: false };
  let viewWant = 0, shot = -1;
  const tint = [0.36, 0.37, 0.43, 0.22];
  // what he looks like now
  let wheelAngle = 0, wheelWant = 0, wheelSpin = 0, wheelShown = 0, wheelBob = 0, burn = 0, rime = 0, wound = 0, heal = 0, hit = 0, adaptBand = 2, adaptPow = 0, emerge = -1e4, inkK = 0, gone = 0, haloT = 9, glow = 0.3;
  let stillMind = false;
  const watch = { boomWas: 'idle', holeWas: 'idle', atomicWas: 'idle', atomicHit: false, cutSeen: 0, purpleWas: 'idle', purpleHit: false, purpleP: V(), purpleV: V(), purpleSeen: false, twistT: 0 };
  // (`fresh`: theirs has just come up with the button still held: nothing is asked of him until it is let go)
  let order = null, holdFor = 0, pressed = false, owed = false, fresh = false;
  // (tamed: how he is told to fight. 'attack': at what is against them; 'guard': between them and it; 'follow': at their side, and nothing else)
  let stance = 'attack';
  // how broken he is shown: `damShown` now, `damTo` what it will be once the wheel has mended what it has (the same, but
  // while it does); the places pieces are out of him; his left forearm; and what of his burns and cuts is being undone
  let damShown = 0, damTo = 0, mending = false, armOff = false, armGrow = -1, burnLess = 0, woundLess = 0, lifeHold = 0;
  const breaks = BREAKS.map(() => ({ open: false, shut: false, kind: '', k: 0 }));
  const chipAt = V(), chipWay = V();
  // the Shrine's storm: how much of it has rocked him lately; when gold last flew off him, and the ring of steel was last heard
  let stormWin = 0, stormK = 0, glintT = 0, glintSaid = 0;
  // the wheel knocked out of what it took apart: its shudder (1 to 0), the half-notch it was thrown back by and is yet to
  // take up again (s), which it was, and for how long that is shown; how many times, and how fast it went backward
  let joltK = 0, recoilT = 0, joltKind = '', joltShow = 0, jolts = 0, wheelLow = 0;

  const fwd = (out = tmp) => out.set(Math.sin(yaw), 0, Math.cos(yaw));
  const left = (out = tmp2) => out.set(Math.cos(yaw), 0, -Math.sin(yaw));

  // ===================================================================================== being struck, and adapting
  // Unlimited Void. He is told everything there is, without end, and it has all of him: he stands, and shakes, and does
  // nothing. But the wheel is not his mind, and goes on with it. At each turn he has a little more of himself: first his
  // head, then his weight, then his feet; at the fourth he fights, slow; and at the fifth it is nothing to him, and he
  // breaks the place it is done in. What has been done to his mind by then is not undone by that: it wears off.
  const HAS_HIM = [1, 1, 0.82, 0.58, 0.3, 0];
  let overload = 0, daze = 0, dazeMost = 1, stunned = 0, outIn = -1, twitch = 0;
  function voidHit({ dt, first, full }) {
    if (!me.alive || (phase !== 'fight' && phase !== 'ally')) return;
    const lv = adapt.level('limitless'), k = HAS_HIM[Math.min(5, lv)];
    if (first) { dropSlab(); letGo(); slide.on = false; if (act && !air2) act = null; hit = 1; say('stagger', { p: me.pos, heavy: true }); }
    overload += (k - overload) * Math.min(1, first ? 1 : dt * 2.2);
    const dealt = (first ? (full ? 20 : 45) : 9 * dt) * adapt.resist('limitless');
    life -= dealt;
    adapt.expose('limitless', first ? (full ? 60 : 130) : 46 * dt, dealt);
    if (life <= 0) { die(); return; }
    // (learned through: he comes to himself, looks about him, and cuts it down)
    if (lv >= 5 && full) {
      if (outIn < 0) { outIn = 2.1; say('howl', { p: me.pos }); }
      const was = outIn; outIn -= dt;
      if (was > 0.95 && outIn <= 0.95 && !act && !air2) begin('chop');
      if (outIn <= 0) { outIn = -1; me.breaksOut = true; say('cut', { p: me.pos.clone() }); shake = Math.max(shake, 1.6); punch = 1; }
    } else outIn = -1;
  }
  function voidOver({ full, lasted, gone = false }) {
    overload = 0; outIn = -1;
    if (gone) { daze = stunned = 0; return; }
    const r = adapt.resist('limitless');
    stunned = Math.max(stunned, (full ? Math.min(6, 1.5 + lasted * 0.25) : 4.2) * r);
    daze = Math.max(daze, (full ? Math.min(30, 8 + lasted * 1.1) : 14) * (0.25 + 0.75 * r)); dazeMost = Math.max(daze, 1);
  }
  /** How much of him is not his own now (0 to 1): all of it while he is in it, or stunned by it; some, while it wears off. */
  const lostTo = () => Math.max(overload, stunned > 0 ? Math.min(1, stunned * 1.2) : 0, 0.5 * Math.sqrt(Math.max(0, daze) / dazeMost) * (daze > 0 ? 1 : 0));
  const pending = [];
  function takes(h) {
    if (!me.alive || (phase !== 'fight' && phase !== 'ally')) return;
    // (time is stopped, and he with it: what strikes him strikes him when it moves, all of it at once)
    if (other.time?.stopped && h.kind !== 'time' && adapt.level('time') < 3) {
      const same = h.amount < THROWN ? pending.find((o) => o.kind === h.kind && (o.phenomenon ?? null) === (h.phenomenon ?? null) && o.amount < 400) : null;
      if (same) same.amount += h.amount; else pending.push({ ...h, at: h.at?.clone?.() ?? h.at, dir: h.dir?.clone?.() ?? h.dir });
      return;
    }
    // (a blow or a shock, from another like him: he is shown that too, and learns it as he learns any of it)
    const body2 = h.kind === 'blow' || h.kind === 'shock', kind = h.phenomenon ?? (body2 ? 'impact' : h.kind), raw = Math.max(0, h.amount) * (body2 ? 7 : 1);
    if (!PHENOMENA[kind]) return;
    // A General who has learned the same phenomenon can change how he delivers it.
    const rival = h.from?.adaptation;
    const refinement = rival ? rival.level(kind) : 0;
    // (with his arms across him, what comes from before him gets through the less)
    const guarded = act?.kind === 'guard' && act.t > 0.1 && GUARDS.has(kind) && adapt.level(kind) > 0 && before(h);
    let res = adapt.resistAt(kind, adapt.level(kind) - refinement) * (guarded ? GUARDED : 1);
    // (the Shrine is the Cleave without end: what he has learned of the one is some of the way to standing in the other)
    const storm = STORMS.has(kind), lvS = adapt.level(storm ? kind : 'shrine');
    if (storm) res *= 0.6 + 0.4 * adapt.resist('slash');
    // what struck him, as it struck him: different things one after another, which he cannot read (more of each gets
    // through, and he learns each the slower); or the same over and over (which he takes apart the faster)
    const counted = raw > THROWN && !rival;
    if (counted) mind.saw(kind);
    const chain = wild && !rival && counted ? mind.chain : 0, bonus = CHAIN_BONUS[Math.min(4, chain)];
    // (stopped time holds him, and he is shown it, but it does not end him: the wheel turns for it first)
    let dealt = kind === 'time' ? Math.min(raw * res, Math.max(0, life - 1)) : raw * res * (1 + bonus);
    // (learned three times over: most of the storm's cuts ring off him, and gold flies)
    const glanced = storm && lvS >= 3 && Math.random() < 0.6;
    if (glanced) dealt = 0;
    if (counted && adapt.level(kind) >= 3) mind.punish(kind);
    if (guarded && raw > THROWN) { say('deflect', { p: me.pos }); shake = Math.max(shake, 0.2); }
    // a heavy blow of something else, while the wheel turns for one thing: it is knocked back out of it
    if (wild && !rival && JOLTS[kind] && raw >= JOLTS[kind]) {
      const a = adapt.analysing;
      if (a && a.kind !== kind) { const j = adapt.interrupt(kind, JOLT_BACK[0] + JOLT_BACK[1] * clamp(raw / 600, 0, 1)); if (j) jolt(j, h); }
    }
    // (Boss Mode's guard on what reaches him: boss-mode.js `createRail`)
    if (api.limit && dealt > 0) dealt = api.limit(dealt, life, LIFE, kind);
    life -= dealt;
    if (dealt > 0) broken(kind, h);
    if (dealt >= TEAR && TEARS.has(kind) && !unshaken && !sundered.on) tearArm(h);
    adapt.expose(kind, raw * (storm ? STORM_LEARNS : wild && !rival ? (1 - 0.6 * bonus) * (1 + 0.15 * mind.repeat) : 1), dealt);
    if (storm) adapt.expose('slash', raw * STORM_SLASH);
    if (dealt > 2) hit = Math.min(1, Math.max(hit, 0.2 + dealt / 300));
    stainAt(kind, h, dealt);
    if (kind === 'fire' || kind === 'blast' || kind === 'nova') burn = Math.min(1, burn + dealt / (kind === 'nova' ? 1600 : 900));
    if (kind === 'cold') { rime = Math.min(1, rime + raw / 220 * res); status.chill = Math.min(1, status.chill + (raw / 160) * res); }
    if (kind === 'slash' || kind === 'void' || kind === 'blast' || storm) wound = Math.min(1, wound + dealt / WOUND_PER);
    // driven: by wind, a blast or a pull, so far as he has not learned to stand against it
    const brace = kind === 'wind' || kind === 'gravity' || kind === 'blast' || kind === 'impact' ? adapt.resist(kind) : 1;
    if (h.push && h.dir) vel.addScaledVector(h.dir, h.push * brace * 0.6);
    if (h.lift && (!rival || h.lift >= 7 && dealt > 65) && brace > 0.3 && !air2) leapTo(tmp3.copy(me.pos).addScaledVector(h.dir ?? fwd(), 4 + h.lift), 0.5 + 0.1 * h.lift, 'thrown');
    if (chain >= 1) chained(h, chain);
    if (dealt > 30 || chain >= 2) say('hurt', { p: me.pos, kind, big: Math.min(1, dealt / 600), chain });
    if (storm) stormHit(h, dealt, lvS, glanced);
    // (what hurt him badly, and that he has not learned to stand against, rocks him: the sooner, struck by what he cannot read)
    else if (!unshaken && !sundered.on && dealt > 240 * (1 - bonus) && adapt.level(kind) < 2 && (!act || !['leap', 'stagger', 'thrown'].includes(act.kind))) begin('stagger', { heavy: dealt > 700 });
    if (dealt > 140) { slow = Math.max(slow, 0.07); shake = Math.max(shake, 0.4 + dealt / 900); }
    if (life <= 0) die();
  }
  /** Where on him a hit lands, as near as can be said: toward where it came from, at his middle. */
  function hitPoint(h, out) {
    out.set(me.pos.x, me.pos.y + me.height * (0.35 + 0.4 * Math.random()), me.pos.z);
    let x = 0, z = 0;
    if (h.at) { x = h.at.x - me.pos.x; z = h.at.z - me.pos.z; } else if (h.dir) { x = -h.dir.x; z = -h.dir.z; } else { const a = Math.random() * TAU; x = Math.cos(a); z = Math.sin(a); }
    const l = Math.hypot(x, z) || 1;
    return out.set(out.x + (x / l) * me.radius * 1.1, out.y, out.z + (z / l) * me.radius * 1.1);
  }
  /** A chain of different things he could not read: they break on him as glass does, cold and bright. */
  function chained(h, n) {
    const p = hitPoint(h, tmp3), k = grade?.name === 'low' ? 0.5 : 1;
    for (let i = 0; i < (6 + 4 * n) * k; i++) { const a = Math.random() * TAU, b = Math.random() * Math.PI, sp = 5 + 5 * Math.random(); fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.cos(b) * sp + 1.5, vz: Math.sin(b) * Math.sin(a) * sp, life: 0.25 + 0.2 * Math.random(), size: [0.12, 0.03], colour: [0.75, 0.92, 1], drag: 2.2 }); }
    if (n >= 2) fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.16, size: [0.6, 2.4 + 0.5 * n], colour: [0.75, 0.92, 1], alpha: 0.45 });
  }
  /**
   * The Shrine's cuts on him, a little of the storm at a time. Not learned, they take him apart and rock him, over and
   * over; learned, he leans into it and walks on; learned three times, most of them ring off him and gold flies.
   */
  function stormHit(h, dealt, lv, glanced) {
    stormK = 1;
    const p = hitPoint(h, tmp3), low = grade?.name === 'low';
    if (glanced) {
      if (glintT > 0.04) {
        glintT = 0;
        for (let i = 0; i < (low ? 5 : 10); i++) { const a = Math.random() * TAU, sp = 6 + 8 * Math.random(); fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * sp, vy: 2 + 5 * Math.random(), vz: Math.sin(a) * sp, life: 0.25 + 0.25 * Math.random(), size: [0.09, 0.02], colour: [1, 0.85, 0.4], drag: 2, grav: -9 }); }
        fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.12, size: [0.4, 1.6], colour: [1, 0.85, 0.45], alpha: 0.6 });
      }
      if (glintSaid > 0.25) { glintSaid = 0; say('deflect', { p: p.clone(), storm: true }); }
      return;
    }
    // (cut: dark blood of stone, and white sparks off the edges)
    const n = Math.min(12, Math.ceil(dealt / 8) * (lv ? 0.5 : 1)) * (low ? 0.5 : 1);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 3 + 6 * Math.random(), white2 = i % 3 === 0; fx.spawn({ kind: white2 ? 1 : 4, x: p.x + rnd(0.3), y: p.y + rnd(0.4), z: p.z + rnd(0.3), vx: Math.cos(a) * sp, vy: 1 + 4 * Math.random(), vz: Math.sin(a) * sp, life: white2 ? 0.25 : 0.7 + 0.4 * Math.random(), size: white2 ? [0.07, 0.015] : [0.06 + 0.05 * Math.random(), 0.05], colour: white2 ? [1, 0.95, 0.9] : [0.55, 0.02, 0.04], grav: -12, drag: 0.6, rot: Math.random() * TAU, spin: rnd(10) }); }
    if (lv === 0) status.chill = Math.max(status.chill, 0.35);
    // (rocked by all of it together, not by any one cut: the more of it learned, the more it takes)
    stormWin += dealt;
    if (stormWin > STORM_ROCKS * (1 + lv) && !air2 && (!act || !['leap', 'stagger', 'thrown', 'worldcut'].includes(act.kind))) { begin('stagger', { heavy: lv === 0 && stormWin > 700 }); stormWin = 0; }
  }
  /** The wheel is knocked out of what it took apart: it is thrown back half a notch, shudders, sparks; and he reels. */
  function jolt(j, h) {
    jolts++; joltK = 1; joltKind = j.kind; joltShow = 0.6;
    // (the spring overshoots backward, and the half-notch is taken up again when it has: dress)
    if (recoilT <= 0) wheelWant -= TAU / 16;
    recoilT = 0.35; wheelSpin = -9; wheelLow = Math.min(wheelLow, wheelSpin);
    haloT = 0; adaptPow = Math.max(adaptPow, 1.4);
    if (j.lost) analysing = null; else if (analysing) analysing.t = j.k * analysing.dur;
    if (!air2 && act?.kind !== 'thrown' && act?.kind !== 'leap') { dropSlab(); begin('stagger', { heavy: true }); }
    status.stagger = Math.max(status.stagger, 1.2); mind.plantFor(1.4);
    shake = Math.max(shake, 0.7); punch = Math.max(punch, 0.6); slow = Math.max(slow, 0.06);
    // (sparks off the wheel, round its rim)
    const w = body ? body.wheelPivot.position : tmp3.copy(me.pos).setY(me.pos.y + me.height + 1), n = grade?.name === 'low' ? 20 : 40;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(0.1), sp = 8 + 5 * Math.random(), c = Math.cos(a), sn = Math.sin(a); fx.spawn({ kind: 1, x: w.x + c * 1.1, y: w.y + rnd(0.2), z: w.z + sn * 1.1, vx: c * sp + rnd(2), vy: 2 + 6 * Math.random(), vz: sn * sp + rnd(2), life: 0.35 + 0.35 * Math.random(), size: [0.1, 0.02], colour: i % 3 ? [1, 0.95, 0.8] : [1, 0.5, 0.15], drag: 1.8, grav: -10 }); }
    fx.spawn({ kind: 6, x: w.x, y: w.y, z: w.z, life: 0.2, size: [1.5, 6], colour: [1, 0.45, 0.3], alpha: 0.55 });
    say('jolt', { p: w.clone(), lost: j.lost, kind: j.kind, by: h?.phenomenon ?? h?.kind });
  }
  /** Whether what struck him came from before him. */
  function before(h) {
    let x = 0, z = 0;
    if (h.at) { x = h.at.x - me.pos.x; z = h.at.z - me.pos.z; } else if (h.dir) { x = -h.dir.x; z = -h.dir.z; }
    return x * Math.sin(yaw) + z * Math.cos(yaw) > 0.2 * Math.hypot(x, z);
  }
  // ---- what each thing that strikes him leaves on him, where it struck: a bruise for a blow, a burst burn for a blast,
  // a pit for Hollow Purple, and so on (mahoraga-body.js draws each its own way). Ten at most, the faintest giving up
  // its place; each fades of itself, the sooner the more he has learned of what made it, and quickly once he has
  // adapted to it. Ported from pmar 4d68fe7; slash and shrine take the black-cut mark (pmar used barrage). ----
  const STAINS = 10, STAIN = {
    impact: 1, stand: 1, stone: 11, blast: 2, red: 2, nova: 2, void: 3, zoltraak: 4, blue: 5, gravity: 5,
    space: 6, cloth: 6, wind: 7, fire: 8, cold: 9, barrage: 10, slash: 10, shrine: 10,
  };
  const stains = Array.from({ length: STAINS }, () => ({ k: 0, rate: 0.03, fresh: 0, kind: null }));
  const stainM = new THREE.Matrix4(), stainPl = new THREE.Plane();
  function onHim(n, at) {
    let best = 'Chest', bd = Infinity;
    for (const nm of ['Hips', 'Spine', 'Chest', 'Upper', 'Neck', 'Head', 'LArm', 'RArm', 'LFore', 'RFore', 'LUpLeg', 'RUpLeg', 'LLeg', 'RLeg']) {
      const d = body.at(nm, tmp3).distanceToSquared(at); if (d < bd) { bd = d; best = nm; }
    }
    body.bound(best, stainM).invert();
    stainPl.setFromNormalAndCoplanarPoint(n, at).applyMatrix4(stainM);
    return { n: stainPl.normal.clone(), d: stainPl.constant, c: at.clone().applyMatrix4(stainM) };
  }
  function stainAt(kind, h, dealt) {
    const style = STAIN[kind];
    if (!body || !style || dealt < 6) return;
    // (where: on the bone of him nearest where it struck, a little toward it; told nothing of where, on the side it came from)
    const at = V(), names = ['Chest', 'Spine', 'Upper', 'Hips', 'LArm', 'RArm', 'LFore', 'RFore', 'LUpLeg', 'RUpLeg', 'LLeg', 'RLeg', 'Head'];
    if (h.at) {
      let bd = Infinity; const b = V();
      for (const nm of names) { const d = body.at(nm, b).distanceToSquared(h.at); if (d < bd) { bd = d; at.copy(b); } }
      const to = tmp3.copy(h.at).sub(at), l = to.length(); if (l > 1e-3) at.addScaledVector(to, Math.min(l, 0.45 * S) / l);
    } else {
      body.at(names[Math.floor(Math.random() * 10)], at);
      if (h.dir) at.addScaledVector(h.dir, -0.3 * S);
      at.x += (Math.random() - 0.5) * 0.4 * S; at.y += (Math.random() - 0.5) * 0.5 * S; at.z += (Math.random() - 0.5) * 0.4 * S;
    }
    const on = onHim(V(0, 1, 0), at), C = body.own.uStainC.value, K = body.own.uStainK.value, r = 0.11 + 0.21 * Math.min(1, dealt / 380);
    // (one of its own kind already there is that one, grown; else it takes the place of the faintest)
    let i = -1;
    for (let j = 0; j < STAINS; j++) if (C[j].w > 0 && K[j].x === style && Math.hypot(C[j].x - on.c.x, C[j].y - on.c.y, C[j].z - on.c.z) < 0.55 * (C[j].w + r)) i = j;
    if (i < 0) { let low = 9; for (let j = 0; j < STAINS; j++) { const v = C[j].w > 0 ? stains[j].k : -1; if (v < low) { low = v; i = j; } } C[i].set(on.c.x, on.c.y, on.c.z, r); K[i].z = Math.random(); }
    else C[i].w = Math.min(0.4, Math.max(C[i].w, r) + 0.025);
    Object.assign(stains[i], { k: 1, fresh: 1, kind, rate: 0.03 * (1 + 1.6 * adapt.level(kind)) });
    K[i].x = style; K[i].y = 1; K[i].w = 1;
  }
  function closeStains(dt) {
    if (!body) return;
    const C = body.own.uStainC.value, K = body.own.uStainK.value;
    for (let i = 0; i < STAINS; i++) {
      if (C[i].w <= 0) continue;
      const w = stains[i];
      w.k -= dt * w.rate; w.fresh *= Math.exp(-dt * 1.3);
      if (w.k <= 0) { C[i].w = 0; continue; }
      K[i].y = smooth(w.k, 0, 0.35); K[i].w = w.fresh;
    }
  }
  /** Those of one kind close quickly (he has adapted to it); or all are gone at once. */
  function stainsOf(kind) { for (const w of stains) if (w.kind === kind) w.rate = Math.max(w.rate, 0.45); }
  function stainsOff() { if (!body) return; for (let i = 0; i < STAINS; i++) { body.own.uStainC.value[i].w = 0; stains[i].k = 0; } }

  // ===================================================================================== cut apart, and put back
  // Ported from pmar's (o24amine's) 2640aa9, "cut apart, put together", onto Mahoraga 2.0.
  // A Cleave of theirs through him cuts him in two where it went: the line of it straight through him, the shadow he is
  // made of where he is open. Of the two parts one is still him (the one with his hips): it goes on as he was going,
  // and thinks, and strikes with what it has (his blade if it has his right arm, his fist if his left, his foot). The
  // other part is thrown, and lies where it falls. Then he is put together, and nothing of him is lost in it nor made
  // anew: each piece that lay on the ground is drawn up off it by the shadow and comes to him, wherever he has gone by
  // then, and is set against the very place it was cut from; as it comes its limbs go from how they lay to how his are
  // now; light runs along the cut, and it closes. With no part of him still him (the Shrine: all of him in pieces on
  // the ground) the pieces come to the greatest of them where it lies, and then what they have made stands up where he
  // stood. Every cut that does not take him apart (learned well enough) is a wound across him that closes of itself.
  // What struck him (`stains`) and how broken he is are drawn on every piece where they were on him, as he stood.
  const MEND_AT = 1.3, MENDED = 2.2, WOUNDS = 8;
  // How grave what cuts him is, at each step he has taken toward it: not learned, it takes him apart; one step, he is cut
  // through as before, but what is cut off him is thrown the less far; then a deep wound, then a shallow one, and at the
  // last a scratch that is shut as soon as it is made.
  const GRAVE = [1, 0.55, 0.32, 0.14, 0.04];
  const grave = (kind = 'slash') => GRAVE[Math.min(4, adapt.level(kind))];
  const sundered = { on: false, t: 0, halves: [], mendFrom: -1, seamK: { value: 0 }, at: V(), rest: null, wasMend: false };
  const wounds = Array.from({ length: WOUNDS }, () => ({ t: 0, rate: 0.4, lit: 0 }));
  let woundNext = 0, unshaken = false, stumpY = 0, stumpWant = 0;
  // (how he is going, up and down as well, from where he was a frame ago: what is cut off him goes on with it)
  const going = V(), wasAt = V();
  const M4 = new THREE.Matrix4(), M4b = new THREE.Matrix4(), Q0 = new THREE.Quaternion();
  /** A cut on him as he stood (units): along the plane n·x + d = 0, so far about `c` (r); and how fast it closes (a second). */
  function woundAt(n, d, c, r, rate = 0.45, open = 1, lit = 0) {
    if (!body) return;
    const i = woundNext; woundNext = (woundNext + 1) % WOUNDS;
    body.own.uCutP.value[i].set(n.x, n.y, n.z, d); body.own.uCutC.value[i].set(c.x, c.y, c.z, r);
    body.own.uCutK.value[i].set(open, lit);
    wounds[i].t = 1 - open; wounds[i].rate = rate; wounds[i].lit = lit;
  }
  function closeWounds(dt) {
    if (!body) return;
    const K = body.own.uCutK.value, C = body.own.uCutC.value;
    for (let i = 0; i < WOUNDS; i++) {
      if (C[i].w <= 0) continue;
      const w = wounds[i];
      w.t += dt * w.rate;
      const op = clamp(1 - w.t, 0, 1), u = clamp(w.t, 0, 1.4);
      // (light runs in it as it closes, and goes out once it has)
      const lit = Math.max(w.lit * Math.exp(-w.t * 3), Math.sin(Math.PI * Math.min(1, u)) ** 2 * 0.9) * (1 - smooth(u, 1, 1.4));
      K[i].set(op, lit);
      if (u >= 1.4) C[i].w = 0;
    }
  }
  function woundsOff() { if (!body) return; for (let i = 0; i < WOUNDS; i++) body.own.uCutC.value[i].w = 0; }
  const liveHalf = () => (sundered.on ? sundered.halves.find((h) => h.live) ?? null : null);
  /** What each thing he does is done with (a joint of his: whether he still has it). */
  const NEEDS = { swing: 'RHand', chop: 'RHand', worldcut: 'RHand', parry: 'RHand', punch: 'LHand', grab: 'LHand', hold: 'LHand', throw: 'LHand', stomp: 'RFoot' };
  function hasPart(name) {
    if (!sundered.on || sundered.shred) return true;
    const L = liveHalf();
    return Boolean(L) && L.joints.includes(body.joints.indexOf(name));
  }
  /** What he does in place of something he has not the limb for: with a limb he has; or, with none, or too far off for that, himself. */
  function fit(move) {
    const need = NEEDS[move];
    if (!need || hasPart(need)) return move;
    const can = ['swing', 'punch', 'stomp'].filter((m) => hasPart(NEEDS[m]));
    if (!can.length || sense.dist > 6.5) return 'burst';
    return can[Math.floor(Math.random() * can.length)];
  }
  /** Something of him has just been cut off: what he was doing with it is over; the rest of him goes on. */
  function lostIt() {
    if (!hasPart('LHand')) { letGo(); dropSlab(); }
    if (act && NEEDS[act.kind] && !hasPart(NEEDS[act.kind]) && !air2) { act = null; slide.on = false; }
  }
  const PIN_BONES = ['Hips', 'Spine', 'Chest', 'Upper', 'Neck', 'Head', 'LArm', 'RArm', 'LFore', 'RFore', 'LUpLeg', 'RUpLeg', 'LLeg', 'RLeg'];
  /** What a piece cut off him now is put back by: the bone of his it was cut from, as that bone stands at this moment. */
  const heldBy = (bone) => ({ bone, inv: body.bound(bone, new THREE.Matrix4()).invert() });
  /** A cut (a plane, the world, what is kept on its near side), laid on the bone he still has that is nearest it: it goes as that bone goes. */
  function pinOf(plane, joints) {
    let best = 'Hips', bd = Infinity;
    for (const nm of PIN_BONES) { if (!joints.includes(body.joints.indexOf(nm))) continue; const d = Math.abs(plane.distanceToPoint(body.at(nm, tmp3))); if (d < bd) { bd = d; best = nm; } }
    body.bound(best, M4).invert();
    return { bone: best, plane: plane.clone().applyMatrix4(M4) };
  }
  /** With neither foot left him, how much lower he goes: what is left of his legs is on the ground (the cut `plane`, the world). */
  function sinkOf(L, plane) {
    if (L.joints.includes(body.joints.indexOf('LFoot')) || L.joints.includes(body.joints.indexOf('RFoot'))) return 0;
    const gy = ground(me.pos.x, me.pos.z), n = plane.normal;
    const y = Math.abs(n.y) > 0.3 ? -(plane.constant + n.x * me.pos.x + n.z * me.pos.z) / n.y : gy;
    return -clamp(y - gy - 0.1, 0, 0.5 * me.height);
  }
  /** The part of him that is still him: what it is cut off by goes where his bones have. */
  function placeLive(h) {
    const pls = h.piece.material.clippingPlanes;
    for (let i = 0; i < h.pins.length; i++) { const q = h.pins[i]; pls[i].copy(q.plane).applyMatrix4(body.bound(q.bone, M4)); }
    h.seam.v.set(pls[0].normal.x, pls[0].normal.y, pls[0].normal.z, pls[0].constant);
  }
  /** The joints given, as the parts of him they make (those joined to one another through his bones): the one with his hips first, else his feet, else the greatest. */
  function partsOf(joints) {
    const par = body.parents, set = new Set(joints), by = new Map(), feet2 = ['LFoot', 'RFoot'].map((nm) => body.joints.indexOf(nm));
    for (const i of joints) { let r = i; while (par[r] >= 0 && set.has(par[r])) r = par[r]; if (!by.has(r)) by.set(r, []); by.get(r).push(i); }
    const hips = body.joints.indexOf('Hips'), score = (p) => (p.includes(hips) ? 1000 : 0) + p.filter((i) => feet2.includes(i)).length * 100 + p.length;
    return [...by.values()].sort((a, b) => score(b) - score(a));
  }
  /**
   * Something of him that lies on his side of a cut but is joined to him no longer (a hand, below a cut through his
   * arm): it is not his. A plane between it and the nearest of his bones parts them: he is drawn on the near side of
   * it, and what is beyond is a piece of its own, thrown with the rest.
   */
  function shed(L, cluster, pos, skel, v0) {
    if (L.pins.length >= PIECE_PLANES - 1 || sundered.halves.length >= PIECES) return;
    placeLive(L);
    const C = V(); for (const i of cluster) C.add(pos[i]); C.divideScalar(cluster.length);
    const par = body.parents, mine2 = new Set(L.joints), near = V(); let bd = Infinity;
    for (const i of L.joints) {
      const a = pos[i], b = par[i] >= 0 && mine2.has(par[i]) ? pos[par[i]] : a, ab = tmp.copy(b).sub(a), l2 = ab.lengthSq();
      const q = tmp2.copy(a).addScaledVector(ab, l2 > 1e-6 ? clamp(tmp3.copy(C).sub(a).dot(ab) / l2, 0, 1) : 0), d = q.distanceToSquared(C);
      if (d < bd) { bd = d; near.copy(q); }
    }
    const n = near.clone().sub(C); if (n.lengthSq() < 1e-4) return; n.normalize();
    const sep = new THREE.Plane().setFromNormalAndCoplanarPoint(n, C.clone().lerp(near, 0.4));
    const bases = [...L.piece.material.clippingPlanes.slice(0, L.pins.length).map((q) => q.clone()), sep.clone().negate()];
    const piece = body.piece(bases, L.seam, false, skel);
    scene.add(piece);
    const h = { piece, bases, seam: L.seam, joints: cluster, C, P: V(), Q: new THREE.Quaternion(), v: v0.clone().add(tmp.set(rnd(1.5), 1 + Math.random() * 2, rnd(1.5))).addScaledVector(n, -(1 + Math.random())), w: V(rnd(3), rnd(3), rnd(3)), stands: false, P0: V(), Q0: new THREE.Quaternion(), rest: 0, skel: skel === sundered.skel ? undefined : skel };
    setPiece(h); sundered.halves.push(h);
    L.pins.push(pinOf(sep, L.joints));
    h.by = heldBy(L.pins[L.pins.length - 1].bone);
  }
  /** Cut again, the part of him that is still him: what the cut takes off it is thrown, as he is at this moment; the rest goes on. */
  function cutLive(plane, fling) {
    const L = liveHalf();
    if (!L || L.pins.length >= PIECE_PLANES - 1 || sundered.halves.length >= PIECES) return 0;
    body.root.updateMatrixWorld(true);
    const names = body.joints, pos = names.map((nm) => body.at(nm, V()));
    const a = L.joints.filter((i) => plane.distanceToPoint(pos[i]) > 0.02), b = L.joints.filter((i) => plane.distanceToPoint(pos[i]) < -0.02);
    if (!a.length || !b.length) return 0;
    const feetIdx = ['LFoot', 'RFoot'].map((nm) => names.indexOf(nm)), fa = feetIdx.filter((i) => a.includes(i)).length, fb = feetIdx.filter((i) => b.includes(i)).length;
    const hips = names.indexOf('Hips'), keepA = a.includes(hips) ? true : b.includes(hips) ? false : fa !== fb ? fa > fb : a.length >= b.length, stay = keepA ? a : b, gone = keepA ? b : a, keep = keepA ? plane.clone() : plane.clone().negate();
    placeLive(L);
    const skel = body.freeze(), bases = [...L.piece.material.clippingPlanes.slice(0, L.pins.length).map((q) => q.clone()), keep.clone().negate()];
    const piece = body.piece(bases, L.seam, false, skel);
    scene.add(piece);
    const C = V(); for (const i of gone) C.add(pos[i]); C.divideScalar(gone.length);
    const h = { piece, bases, seam: L.seam, joints: gone, C, P: V(), Q: new THREE.Quaternion(), v: going.clone().clampLength(0, 26).multiplyScalar(0.9), w: V(), stands: false, P0: V(), Q0: new THREE.Quaternion(), rest: 0, skel };
    if (fling) h.v.add(fling);
    h.v.addScaledVector(keep.normal, -(1 + 1.4 * Math.random())); h.v.y += 2 + 2 * Math.random();
    const axis = V(0, 1, 0).cross(h.v); if (axis.lengthSq() < 0.05) axis.set(1, 0, 0);
    h.w.copy(axis.normalize()).multiplyScalar(2 + 2 * Math.random());
    setPiece(h); sundered.halves.push(h);
    const parts = partsOf(stay);
    L.joints = parts[0]; L.pins.push(pinOf(keep, L.joints));
    h.by = heldBy(L.pins[L.pins.length - 1].bone);
    for (const cl of parts.slice(1)) shed(L, cl, pos, skel, h.v);
    L.sink = Math.min(L.sink ?? 0, sinkOf(L, keep));
    placeLive(L);
    dark2(C, plane, 24, 0.8);
    lostIt();
    return 1;
  }
  /** What comes out of him where he is cut: the shadow he is made of, dark. */
  function dark2(at, plane, n, spread) {
    if (grade?.name === 'low') n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const p = tmp.copy(at).add(tmp2.set(rnd(spread), rnd(spread * 0.4), rnd(spread))); plane.projectPoint(p, p);
      const o = (i % 2 ? 1 : -1) * (1 + Math.random() * 3), nn = plane.normal;
      fx.spawn({ kind: 4, x: p.x, y: p.y, z: p.z, vx: nn.x * o + rnd(1.5), vy: nn.y * o + 1 + Math.random() * 3, vz: nn.z * o + rnd(1.5), life: 0.9 + 0.8 * Math.random(), size: [0.05 + 0.08 * Math.random(), 0.05], colour: [0.012, 0.01, 0.018], grav: -12, drag: 0.4, rot: Math.random() * TAU, spin: rnd(10) });
      if (Math.random() < 0.25) fx.spawn({ kind: 4, x: p.x + rnd(0.3), y: p.y + rnd(0.3), z: p.z + rnd(0.3), vx: rnd(0.6), vy: 0.6 + Math.random() * 1.2, vz: rnd(0.6), life: 1.4 + Math.random(), size: [0.12, 0.22], colour: [0.01, 0.008, 0.016], alpha: 0.45, grav: 0.5, drag: 0.8, spin: rnd(3) });
    }
  }
  /** Whether a point (the world) is within a Cleave's sweep, as far as it reached. */
  function inSweep(sheet, p) {
    const mid = V().copy(p).sub(sheet.eye), ang = Math.atan2(mid.dot(sheet.e2), mid.dot(sheet.e1));
    return mid.length() < sheet.reach + 4 && ang > Math.min(0, sheet.theta) - 0.2 && ang < Math.max(0, sheet.theta) + 0.2;
  }
  /** Where a Cleave's sheet goes through him (its middle, the world), or null if it does not. */
  function through(sheet) {
    if (!body || !me.alive || (phase !== 'fight' && phase !== 'ally')) return null;
    body.root.updateMatrixWorld(true);
    const n = sheet.n, eye = sheet.eye;
    const mid = tmp2.copy(me.pos).setY(me.pos.y + me.height * 0.5).sub(eye), along = mid.length(), ang = Math.atan2(mid.dot(sheet.e2), mid.dot(sheet.e1));
    const lo = Math.min(0, sheet.theta) - 0.2, hi = Math.max(0, sheet.theta) + 0.2;
    if (along > sheet.reach + 4 || ang < lo || ang > hi) return null;
    const js = body.joints.map((nm) => body.at(nm, V())), sd = js.map((p) => n.dot(tmp.copy(p).sub(eye)));
    if (!sd.some((x) => x > 0.03) || !sd.some((x) => x < -0.03)) return null;
    const at = V(); let w = 0;
    js.forEach((p, i) => { const k = 1 / (0.05 + Math.abs(sd[i])); at.addScaledVector(p, k); w += k; });
    return at.divideScalar(w).addScaledVector(n, -n.dot(tmp.copy(at).sub(eye)));
  }
  /**
   * A Cleave's sheet through him (cleave.js `lastCut`): it hurts him as `hurt` says (a `takes` hit), and, so far as he
   * has not learned `learn`, takes him apart. Already in pieces, it cuts whatever of him it meets again. Says whether it went through him.
   */
  function sunder(sheet, hurt, learn = 'slash') {
    if (body && me.alive && sundered.on && sundered.mendFrom < 0) {
      const plane = new THREE.Plane(sheet.n.clone(), -sheet.n.dot(sheet.eye));
      // (what the cut goes through is thrown the way it came; only what lies within its sweep is cut)
      const fling = sundered.at.clone().sub(sheet.eye).setY(0).normalize().multiplyScalar(4.5).setY(2.6);
      const live = liveHalf() && through(sheet) ? 1 : 0;
      if (!(split(plane, { push: 0.9, slip: 2.4, bleed: 30, fling, only: (p) => inSweep(sheet, p) }) + (live ? cutLive(plane, fling) : 0))) return false;
      unshaken = true; takes({ ...hurt, at: sheet.eye.clone() }); unshaken = false;
      shake = Math.max(shake, 1); say('sever', { p: sundered.at.clone() });
      // (and he is the longer in pieces for it)
      if (sundered.mendAt < 50) { sundered.mendAt = Math.max(sundered.mendAt, sundered.t + 0.9); sundered.mended = sundered.mendAt + (sundered.shred ? 0.7 : 0.9); }
      return true;
    }
    if (!body || !me.alive || sundered.on || (phase !== 'fight' && phase !== 'ally')) return false;
    const cutAt = through(sheet);
    if (!cutAt) return false;
    // (how grave it is, by what he knew of it when it struck him)
    const g = grave(learn);
    // (it hurts him as the Cleave does, so far as he has not learned it; brought down by it, he falls whole)
    unshaken = g >= 0.5; takes({ ...hurt, at: sheet.eye.clone() }); unshaken = false;
    if (!me.alive || (phase !== 'fight' && phase !== 'ally')) return true;
    // (which side of the cut each joint of his is on: the part that is still him is the one with his hips; cut down
    // through them, the greater. What the cut goes through the very middle of is his still)
    const n = sheet.n, eye = sheet.eye;
    body.root.updateMatrixWorld(true);
    const names = body.joints, js = names.map((nm) => body.at(nm, V())), sd = js.map((p) => n.dot(tmp.copy(p).sub(eye)));
    const above = sd.filter((x) => x > 0.03).length, below = sd.filter((x) => x < -0.03).length;
    const hipsAt = sd[names.indexOf('Hips')], liveSide = Math.abs(hipsAt) >= 0.14 ? Math.sign(hipsAt) : above >= below ? 1 : -1;
    const sideOf = (i) => (Math.abs(sd[i]) < 0.14 ? liveSide : Math.sign(sd[i]));
    // learned well enough, he is not taken apart: the cut is a wound across him, the shallower the more he knows. (Nor
    // is he, when it only grazes him: nothing of him lies wholly beyond it)
    if (g < 0.5 || !js.some((_, i) => sideOf(i) !== liveSide)) {
      const on = onHim(sheet.n.clone(), cutAt.clone());
      woundAt(on.n, on.d, on.c, 3, 0.22 * (1 + 2.2 * (1 - g * 3)), Math.min(1, g * 3.1), g < 0.1 ? 0.6 : 0);
      dark2(cutAt, new THREE.Plane(sheet.n.clone(), -sheet.n.dot(cutAt)), Math.round(40 * g), 1.2);
      shake = Math.max(shake, 0.25 + 1.6 * g); punch = Math.max(punch, g);
      say(g > 0.2 ? 'sever' : 'deflect', { p: cutAt.clone() });
      return true;
    }
    sundered.grave = g; sundered.shred = false; sundered.mendAt = MEND_AT; sundered.mended = MENDED;
    // (and the less it does to him, the sooner he is whole again)
    sundered.quick = adapt.level(learn);
    const plane = new THREE.Plane(n.clone(), -n.dot(eye));
    const at = cutAt.clone(); plane.projectPoint(at, at);
    sundered.at.copy(at); sundered.rest = onHim(n.clone(), at.clone());
    const down = V(0, -1, 0), slope = down.clone().addScaledVector(n, -n.dot(down));
    const slopeOk = slope.lengthSq() > 0.04; if (slopeOk) slope.normalize();
    // (how he was going when it took him, and the way the cut came, from whoever made it out through him: what is cut off him goes with both)
    const wasGoing = going.clone().clampLength(0, 26);
    const way = at.clone().sub(eye); way.y *= 0.3; way.normalize();
    sundered.drop = 0;
    sundered.skel ??= body.freeze();
    sundered.halves = [1, -1].map((sg) => {
      const keep = sg > 0 ? plane.clone() : plane.clone().negate();
      const seam = { v: new THREE.Vector4(keep.normal.x, keep.normal.y, keep.normal.z, keep.constant), k: sundered.seamK };
      const live = sg === liveSide;
      const piece = body.piece([keep.clone()], seam, true, live ? body.skeleton : sundered.skel);
      scene.add(piece);
      // (what the cut goes through the very middle of is his still)
      const mine2 = js.map((p, i) => (sideOf(i) === sg ? i : -1)).filter((i) => i >= 0);
      const C = V(); for (const i of mine2) C.add(js[i]); C.divideScalar(Math.max(1, mine2.length));
      const out = keep.normal.clone();
      const h = { piece, base: keep, seam, joints: mine2, C, P: V(), Q: new THREE.Quaternion(), v: V(), w: V(), stands: false, P0: V(), Q0: new THREE.Quaternion(), rest: 0, live, pins: live ? [pinOf(keep, mine2)] : null };
      if (!live) {
        // (thrown: as he was going, and the way the cut came, and off along the cut a little apart, and up, turning
        // over the way it goes. Half as hard, if he has learned something of it)
        const k = g < 1 ? 0.5 : 1;
        h.v.copy(wasGoing).multiplyScalar(0.9).addScaledVector(way, (5 + 4 * Math.random()) * k).addScaledVector(out, (1 + 1.4 * Math.random()) * k);
        if (slopeOk) h.v.addScaledVector(slope, 1.6 * k);
        h.v.y += (2.4 + 2.6 * Math.random()) * k;
        const axis = V(0, 1, 0).cross(h.v); if (axis.lengthSq() < 0.05) axis.set(0, 1, 0).cross(out); if (axis.lengthSq() < 0.05) axis.set(1, 0, 0);
        h.w.copy(axis.normalize()).multiplyScalar(Math.min(7, 1.4 + 0.22 * h.v.length() + Math.random()));
      }
      return h;
    });
    body.mesh.visible = false;
    sundered.on = true; sundered.t = 0; sundered.mendFrom = -1; sundered.seamK.value = 0; sundered.wasMend = false;
    // (what lies on his side of the cut and is joined to him no longer is not his)
    {
      const L = liveHalf(), parts = partsOf(L.joints), off = sundered.halves.find((h) => !h.live);
      if (parts.length > 1) { L.joints = parts[0]; L.pins = [pinOf(L.base, L.joints)]; for (const cl of parts.slice(1)) shed(L, cl, js, sundered.skel, off.v); }
      off.by = heldBy(L.pins[0].bone);
      L.sink = sinkOf(L, L.base);
      placeLive(L);
    }
    // (he does not stop for it: only what he was doing with what he has lost is over; and he is at them again at once)
    lostIt();
    if (!act && !air2) begin(sense.dist < 6.5 ? 'swing' : 'burst');
    dark2(at, plane, Math.round(30 * g), 1.4);
    shake = Math.max(shake, 0.5 + 0.6 * g); punch = Math.max(punch, 0.6 * g);
    say('sever', { p: at.clone() });
    return true;
  }

  // ---- the Shrine's quick cuts through him, one after another: cut as the Cleave cuts, but fast, and what is cut
  // off is cut again where it falls; then he is put together, quickly ----
  // (how many cuts go through him before he is put together, at each step he has taken toward the Shrine; how long
  // between them; and how many pieces of him there may be at most)
  const SHRINE_CUTS = [7, 3, 0, 0, 0], CUT_EVERY = 0.22, PIECES = 10;
  let shredCool = 0, shredNext = 0, shredLeft = 0;
  /** Whether their Shrine (shrine.js) stands about him, cutting: he is against them, and in it while it is live. */
  const inShrine = () => wild && Boolean(mine?.shrine) && mine.shrine.phase === 'live' && stormHere() === mine.shrine;
  const Mi = new THREE.Matrix4(), dC = new THREE.Vector3();
  /** He is in pieces from now on: to begin with, one piece, all of him, held as he stands. */
  function toPieces(shadow) {
    body.root.updateMatrixWorld(true);
    const seam = { v: new THREE.Vector4(0, 1, 0, 1e4), k: sundered.seamK };
    sundered.skel ??= body.freeze();
    const piece = body.piece([], seam, shadow, sundered.skel);
    scene.add(piece);
    const joints = piece.userData.joints.map((_, i) => i), C = V(); for (const i of joints) C.add(piece.userData.joints[i]); C.divideScalar(joints.length);
    sundered.feet = ['LFoot', 'RFoot'].map((nm) => body.joints.indexOf(nm));
    const inAir = Boolean(air2) || rootY - ground(me.pos.x, me.pos.z) > 0.8;
    sundered.drop = inAir ? ground(me.pos.x, me.pos.z) - rootY : 0;
    sundered.halves = [{ piece, bases: [], seam, joints, C, P: V(), Q: new THREE.Quaternion(), v: going.clone().clampLength(0, 20), w: V(), stands: !inAir, P0: V(), Q0: new THREE.Quaternion(), rest: 0 }];
    setPiece(sundered.halves[0]);
    body.mesh.visible = false;
    sundered.on = true; sundered.t = 0; sundered.mendFrom = -1; sundered.seamK.value = 0; sundered.rest = null; sundered.quick = 0; sundered.wasMend = false;
    sundered.at.copy(me.pos).setY(me.pos.y + me.height * 0.5);
    act = null; air2 = null; slide.on = false; letGo(); dropSlab(); vel.set(0, 0, 0); going.set(0, 0, 0);
  }
  /**
   * A cut along `plane` (the world) through whatever of him it meets, where each piece of him is now: each it goes
   * through is two, one each side of it, and they come apart along it as the Cleave's halves do; the one with his
   * feet under it stands. Says how many it went through.
   */
  function split(plane, { push = 1, slip = 2.2, bleed = 18, fling = null, only = null } = {}) {
    let n = 0;
    const down = V(0, -1, 0), slope = down.clone().addScaledVector(plane.normal, -plane.normal.dot(down));
    const slopeOk = slope.lengthSq() > 0.04; if (slopeOk) slope.normalize();
    for (const h of sundered.halves.slice()) {
      if (h.live) continue;
      if (sundered.halves.length >= PIECES) break;
      if ((h.bases ?? [h.base]).length >= PIECE_PLANES) continue;
      if (!h.M) setPiece(h);
      if (only && !only(V().copy(h.C).add(h.P))) continue;
      Mi.copy(h.M).invert();
      const local = plane.clone().applyMatrix4(Mi), J = h.piece.userData.joints;
      const a = h.joints.filter((i) => local.distanceToPoint(J[i]) > 0.02), b = h.joints.filter((i) => local.distanceToPoint(J[i]) < -0.02);
      if (!a.length || !b.length) continue;
      n++;
      scene.remove(h.piece); h.piece.userData.dispose();
      sundered.halves.splice(sundered.halves.indexOf(h), 1);
      const cut = {};
      for (const [sg, joints] of [[1, a], [-1, b]]) {
        const keep = sg > 0 ? local.clone() : local.clone().negate(), bases = [...(h.bases ?? [h.base]), keep];
        const piece = body.piece(bases, h.seam, false, h.skel ?? sundered.skel);
        scene.add(piece);
        const C = V(); for (const i of joints) C.add(J[i]); C.divideScalar(joints.length);
        // (where it is is where the piece it was cut from was: only the point it turns about is its own)
        dC.copy(h.C).sub(C);
        const P = h.P.clone().add(dC).sub(dC.clone().applyQuaternion(h.Q));
        const stands = h.stands && sundered.feet.every((f) => joints.includes(f));
        const out = plane.normal.clone().multiplyScalar(sg);
        const c = { piece, bases, base: keep, seam: h.seam, joints, C, P, Q: h.Q.clone(), v: h.v.clone().multiplyScalar(0.3), w: h.w.clone().multiplyScalar(0.5), stands, P0: V(), Q0: new THREE.Quaternion(), rest: 0, skel: h.skel, by: h.by, cut };
        if (!stands) {
          // (off along the cut and down it, a little apart, and over, away from it)
          c.v.addScaledVector(slopeOk ? slope : out, slopeOk ? slip : 0.5).addScaledVector(out, push);
          const axis = V(0, 1, 0).cross(out); if (axis.lengthSq() < 0.05) axis.set(0, 1, 0).cross(slopeOk ? slope : V(1, 0, 0));
          c.w.addScaledVector(axis.normalize(), 1.2 + Math.random() * 1.6);
          // (the Shrine's cuts never throw it hard, nor up: what they cut falls off him. A Cleave's throws it the way it came)
          if (fling) c.v.add(fling);
          if (c.v.length() > (fling ? 10 : 4)) c.v.setLength(fling ? 10 : 4);
          c.v.y = Math.min(c.v.y, fling ? 4.5 : 1.2);
          if (c.w.length() > 3.5) c.w.setLength(3.5);
        }
        setPiece(c);
        sundered.halves.push(c);
      }
      const mid = V(); for (const i of h.joints) mid.add(J[i]); mid.divideScalar(h.joints.length).applyMatrix4(h.M); plane.projectPoint(mid, mid);
      dark2(mid, plane, bleed, 0.9);
    }
    return n;
  }
  /** One of the Shrine's cuts through him, wherever it falls on what is left of him. */
  function shrineCut() {
    const some = sundered.halves.filter((x) => !x.live && x.joints.length);
    if (!some.length) return 0;
    const h = some[Math.floor(Math.random() * some.length)];
    const J = h.piece.userData.joints, j = J[h.joints[Math.floor(Math.random() * h.joints.length)]];
    const p = j.clone().applyMatrix4(h.M).add(tmp.set(rnd(0.35), rnd(0.35), rnd(0.35)));
    const n = V(Math.random() - 0.5, (Math.random() - 0.5) * 1.6, Math.random() - 0.5).normalize();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p);
    const cut = split(plane, { push: 0.8, slip: 2.6, bleed: 7 });
    if (cut) {
      // (the line of it, drawn across him, red and white)
      const along = V().crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
      for (let i = 0; i <= 24; i++) { const q = tmp.copy(p).addScaledVector(along, (i / 24 - 0.5) * 3.2 * size); fx.spawn({ kind: 3, x: q.x, y: q.y, z: q.z, life: 0.22, size: [0.35, 0.08], colour: i % 3 ? [1, 0.18, 0.12] : [1, 0.95, 0.9] }); }
      takes({ kind: 'shrine', amount: 28, at: p.clone() });
      shake = Math.max(shake, 0.35); if (Math.random() < 0.6) say('break', { p: p.clone() });
    }
    return cut;
  }
  /** Each frame in the Shrine: cut, and cut again, and once it is done (or he is out of it) put together. */
  function shrineFrame(dt) {
    const lvS = Math.min(4, adapt.level('shrine'));
    if (!sundered.on) {
      if (!SHRINE_CUTS[lvS] || shredCool > 0 || !inShrine() || !body || air2) return;
      toPieces(false);
      sundered.shred = true; sundered.grave = 1; sundered.mendAt = 99; sundered.mended = 100;
      shredLeft = SHRINE_CUTS[lvS]; shredNext = 0;
      say('sever', { p: sundered.at.clone() });
    }
    if (!sundered.shred || sundered.mendFrom >= 0) return;
    shredNext -= dt;
    if (shredLeft > 0 && inShrine() && shredNext <= 0) { shredNext = CUT_EVERY * (0.6 + 0.8 * Math.random()); if (shrineCut()) shredLeft--; else shredLeft -= 0.5; }
    // (no more to come: a breath, and he is put together, quickly)
    if ((shredLeft <= 0 || !inShrine()) && sundered.mendAt > 50) { sundered.mendAt = sundered.t + 0.55; sundered.mended = sundered.mendAt + 0.7; shredCool = 1.55; }
  }
  // ---- put together ----
  const Mt = new THREE.Matrix4(), Mti = new THREE.Matrix4(), Mb = new THREE.Matrix4(), Pt = new THREE.Vector3(), Qt = new THREE.Quaternion(), St = new THREE.Vector3();
  let liveSkin = null;
  /**
   * The moment it begins: which piece the others come to (the part that is still him; with none, the greatest of
   * them, where it lies), and in what order: those joined to it first, then those joined to those, the greater
   * before the less. Each is given when it sets out and how long it is about it (parts of the whole time).
   */
  function gather() {
    const S2 = sundered, L = S2.halves.find((h) => h.live) ?? null, rest = S2.halves.filter((h) => !h.live);
    S2.mendFrom = S2.t; S2.scars = new Set();
    const to = L ?? rest.reduce((a, b) => (b.joints.length + (b.stands ? 1000 : 0) > a.joints.length + (a.stands ? 1000 : 0) ? b : a));
    S2.to = to;
    const par = body.parents, owner = new Map(), next = new Map(S2.halves.map((h) => [h, new Set()]));
    for (const h of S2.halves) for (const i of h.joints) owner.set(i, h);
    for (const h of S2.halves) for (const i of h.joints) { let p = par[i]; while (p >= 0 && !owner.has(p)) p = par[p]; const o = p >= 0 ? owner.get(p) : null; if (o && o !== h) { next.get(h).add(o); next.get(o).add(h); } }
    const depth = new Map([[to, 0]]), line = [to];
    for (let k = 0; k < line.length; k++) for (const o of next.get(line[k])) if (!depth.has(o)) { depth.set(o, depth.get(line[k]) + 1); line.push(o); }
    const others = rest.filter((h) => h !== to).sort((a, b) => (depth.get(a) ?? 99) - (depth.get(b) ?? 99) || b.joints.length - a.joints.length);
    // (with a part of him still him the whole time is theirs to come in; with none, the last of it is his standing up)
    const n = others.length, last = L ? 0.36 : 0.24, len = n > 1 ? (L ? 0.5 : 0.38) : L ? 0.72 : 0.55;
    others.forEach((h, k) => {
      h.go = n > 1 ? last * k / (n - 1) : 0; h.len = len; h.on = false; h.arc = -1;
      h.P0.copy(h.P); h.Q0.copy(h.Q);
      // (where on it it was cut: the middle of it, laid on the cut)
      const bases = h.bases ?? [h.base];
      h.edge = bases.length ? bases[bases.length - 1].projectPoint(h.C, V()) : h.C.clone();
      // (its bones are its own from now: they go from how it lay to how his are)
      if (L && h.by) {
        const from = h.skel ?? S2.skel;
        h.from = from; h.own = new THREE.Skeleton(from.bones, from.boneInverses); h.own.update = () => {};
        h.own.boneMatrices.set(from.boneMatrices.subarray(0, h.own.boneMatrices.length));
        h.piece.skeleton = h.own;
      }
    });
    to.P0.copy(to.P); to.Q0.copy(to.Q);
  }
  /** How far along its way a piece is (0 to 1), how far it has gone of the way, and how far it has turned. */
  const comes = (h, u) => { const e = clamp((u - h.go) / h.len, 0, 1); return [e, e * e * (1.6 - 0.6 * e), ease(e / 0.8)]; };
  /** Shadow between a piece and where it goes: reaching out to it before it stirs, drawn in with it as it comes. */
  function threads(h, e, dt, to) {
    if (e >= 1 || !h.joints.length || Math.random() > (e > 0 ? 75 : 26) * dt) return;
    const j = h.piece.userData.joints[h.joints[Math.floor(Math.random() * h.joints.length)]], p = tmp.copy(j).applyMatrix4(h.M), T = 0.22 + 0.2 * Math.random();
    const a = e > 0 ? p : to, b = e > 0 ? to : p;
    fx.spawn({ kind: 4, x: a.x + rnd(0.15), y: a.y + rnd(0.15), z: a.z + rnd(0.15), vx: (b.x - a.x) / T, vy: (b.y - a.y) / T, vz: (b.z - a.z) / T, life: T, size: [0.07, 0.05], colour: [0.015, 0.012, 0.02], alpha: 0.8, drag: 0.1, spin: rnd(4) });
  }
  /** A piece has come to where it was cut from: light along the cut, a little of the dark thrown out of it, and it is heard. */
  function joined(h, scar) {
    const S2 = sundered, bases = h.bases ?? [h.base];
    const at = tmp2.copy(h.edge).applyMatrix4(h.M).clone(), n = bases.length ? new THREE.Plane().copy(bases[bases.length - 1]).applyMatrix4(h.M).normal : V(0, 1, 0);
    // (the cut itself, on him: a thread of gold, closing. One for each cut, however many pieces it made)
    const key = h.cut ?? h;
    if (scar && !S2.scars.has(key)) { S2.scars.add(key); const on = onHim(n.clone(), at.clone()); woundAt(on.n, on.d, on.c, h.joints.length > 14 ? 3 : 0.3 + 0.035 * h.joints.length, 0.5, 0.3, 1); }
    const side = V().crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), up = V().crossVectors(side, n), wide = Math.min(1.5, 0.25 + 0.05 * h.joints.length) * S;
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * TAU, c = Math.cos(a), s = Math.sin(a), r = wide * (0.5 + 0.5 * Math.random());
      fx.spawn({ kind: 3, x: at.x + (side.x * c + up.x * s) * r, y: at.y + (side.y * c + up.y * s) * r, z: at.z + (side.z * c + up.z * s) * r, vx: (side.x * c + up.x * s) * 2.5, vy: (side.y * c + up.y * s) * 2.5, vz: (side.z * c + up.z * s) * 2.5, life: 0.2 + 0.15 * Math.random(), size: [0.22, 0.05], colour: i % 3 ? [1, 0.78, 0.36] : [1, 0.95, 0.85] });
      if (i % 2) fx.spawn({ kind: 4, x: at.x, y: at.y, z: at.z, vx: (side.x * c + up.x * s) * 3 + rnd(1), vy: (side.y * c + up.y * s) * 3 + 1, vz: (side.z * c + up.z * s) * 3 + rnd(1), life: 0.4 + 0.3 * Math.random(), size: [0.05, 0.04], colour: [0.012, 0.01, 0.018], grav: -10, drag: 0.5, spin: rnd(6) });
    }
    say('land', { p: at, big: 0.14 + 0.012 * h.joints.length });
    shake = Math.max(shake, 0.12 + 0.012 * h.joints.length);
  }
  /**
   * With a part of him still him: each piece on its way to him, or on him, as he is this frame (after he has moved:
   * it is set against a bone of his). Where it goes is where it was cut from, taken as that bone has gone since;
   * its own bones go from how they were when it was cut to his as they are, so that once it is on him it is drawn
   * exactly as that part of him is.
   */
  function rejoin(dt) {
    const S2 = sundered, u = S2.u ?? 0, sk = body.skeleton, n = sk.bones.length;
    if (!liveSkin || liveSkin.length < n * 16) liveSkin = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) Mb.multiplyMatrices(sk.bones[i].matrixWorld, sk.boneInverses[i]).toArray(liveSkin, i * 16);
    for (const h of S2.halves) {
      if (h.live || h.go === undefined) continue;
      const [e, ep, er] = comes(h, u);
      // (where it goes: with that bone, turned as it has turned; and no greater nor less than it was)
      if (h.by) { Mt.multiplyMatrices(body.bound(h.by.bone, Mb), h.by.inv).decompose(Pt, Qt, St); Pt.copy(h.C).applyMatrix4(Mt).sub(h.C); } else { Pt.set(0, 0, 0); Qt.identity(); }
      if (h.arc < 0) h.arc = Math.min(2.4, 0.5 + 0.12 * Pt.distanceTo(h.P0));
      h.P.copy(h.P0).lerp(Pt, ep); h.P.y += Math.sin(Math.PI * e) * (1 - 0.5 * e) * h.arc;
      h.Q.copy(h.Q0).slerp(Qt, er);
      setPiece(h);
      // (the piece, set where it goes)
      Mt.makeRotationFromQuaternion(Qt).setPosition(tmp.copy(h.C).applyQuaternion(Qt).negate().add(h.C).add(Pt));
      if (h.own) {
        const k = smooth(e, 0.4, 0.92), src = h.from.boneMatrices, out = h.own.boneMatrices;
        if (k > 0) {
          // (his bones, as they would have to be for the piece, set there, to be drawn as he is)
          Mti.copy(Mt).invert();
          for (let i = 0; i < n; i++) { const o = i * 16, el = Mb.fromArray(liveSkin, o).premultiply(Mti).elements; for (let j = 0; j < 16; j++) out[o + j] = src[o + j] + (el[j] - src[o + j]) * k; }
          if (h.own.boneTexture) h.own.boneTexture.needsUpdate = true;
        }
      }
      threads(h, e, dt, tmp3.copy(h.edge).applyMatrix4(Mt).clone());
      if (e >= 1 && !h.on) { h.on = true; joined(h, true); }
    }
  }
  /** The pieces, a frame at a time: falling and lying, and then put together. */
  function sunderFrame(dt) {
    const S2 = sundered;
    S2.t += dt * (1 + 0.45 * (S2.quick ?? 0));
    const g = ground, MEND_AT2 = S2.mendAt ?? 1.75, MENDED2 = S2.mended ?? 3.25;
    const lives = S2.halves.some((h) => h.live), u = clamp((S2.t - MEND_AT2) / (MENDED2 - MEND_AT2), 0, 1);
    S2.u = u;
    if (S2.t >= MEND_AT2 && S2.mendFrom < 0) gather();
    // (with no part of him still him: the greatest of them lies where it lay until the rest have come to it, and
    // then stands up where he was cut; and if that was in the air, down on the ground under it)
    if (S2.t >= MEND_AT2 && !lives) {
      const A = S2.to, up = ease((u - 0.6) / 0.4);
      A.Q.copy(A.Q0).slerp(Q0.identity(), up);
      A.P.copy(A.P0).multiplyScalar(1 - up); A.P.y += (S2.drop ?? 0) * up + (A.stands ? 0 : Math.sin(Math.PI * up) * Math.min(1.2, 0.3 + 0.1 * A.P0.length()));
      setPiece(A);
    }
    for (const h of S2.halves) {
      // (the part that is still him: where he is; and he is up off what is left of his legs before they come to him)
      if (h.live) { stumpWant = (h.sink ?? 0) * (1 - ease(u / 0.4)); placeLive(h); continue; }
      // (put together about a part of him that is still him: once he has moved, this frame: `rejoin`)
      if (S2.t >= MEND_AT2 && lives) continue;
      if (S2.t < MEND_AT2) {
        if (!h.stands) {
          // falling: as a body falls, turning, until it lies on the ground
          h.v.y -= 16 * dt;
          h.P.addScaledVector(h.v, dt);
          // (and none of him goes out of sight of where he was cut)
          { const far = Math.hypot(h.P.x, h.P.z), most = 24; if (far > most) { h.P.x *= most / far; h.P.z *= most / far; h.v.x *= 0.2; h.v.z *= 0.2; } }
          const wl = h.w.length(); if (wl > 1e-4) h.Q.premultiply(Q0.setFromAxisAngle(tmp.copy(h.w).divideScalar(wl), wl * dt));
          setPiece(h);
          let low = Infinity, lx = 0, lz = 0;
          for (const i of h.joints) { const p = tmp2.copy(h.piece.userData.joints[i]).applyMatrix4(h.M); const gy = g(p.x, p.z); if (p.y - gy < low) { low = p.y - gy; lx = p.x; lz = p.z; } }
          const lie = 0.38 * size;
          if (low < lie) {
            h.P.y += lie - low;
            if (h.v.y < -2 && h.rest < 1) { h.rest = 1; if (!S2.shred) { say('land', { p: V(lx, g(lx, lz), lz), big: 0.5 }); burstAt(V(lx, g(lx, lz), lz), 0.35); shake = Math.max(shake, 0.4); } else if (Math.random() < 0.35) say('land', { p: V(lx, g(lx, lz), lz), big: 0.25 }); }
            h.v.y = Math.max(0, h.v.y) * 0.2; h.v.x *= Math.exp(-dt * 7); h.v.z *= Math.exp(-dt * 7); h.w.multiplyScalar(Math.exp(-dt * 5));
            setPiece(h);
          }
        } else setPiece(h);
        // (a little dark welling out of the cut all the while)
        if (Math.random() < 14 * dt) { const p = tmp.copy(S2.at).applyMatrix4(h.M ?? M4.identity()); fx.spawn({ kind: 4, x: p.x + rnd(0.5), y: p.y, z: p.z + rnd(0.5), vx: rnd(0.4), vy: -0.5, vz: rnd(0.4), life: 1.2, size: [0.05, 0.04], colour: [0.012, 0.01, 0.018], grav: -6, drag: 0.5 }); }
      } else if (h !== S2.to) {
        // (it comes to the greatest of them, and lies against it as it was before it was cut from it; and goes with it)
        const A = S2.to, [e, ep, er] = comes(h, u);
        Pt.copy(h.C).applyMatrix4(A.M).sub(h.C);
        if (h.arc < 0) h.arc = Math.min(1.8, 0.35 + 0.12 * Pt.distanceTo(h.P0));
        h.P.copy(h.P0).lerp(Pt, ep); h.P.y += Math.sin(Math.PI * e) * (1 - 0.5 * e) * h.arc;
        h.Q.copy(h.Q0).slerp(A.Q, er);
        setPiece(h);
        threads(h, e, dt, tmp3.copy(h.edge).applyMatrix4(A.M).clone());
        if (e >= 1 && !h.on) { h.on = true; joined(h, false); }
      }
    }
    if (S2.t >= MEND_AT2 && !S2.wasMend) { S2.wasMend = true; say('mend', { p: S2.at.clone(), big: 0.9 }); say('notch', { p: me.pos }); }
    // the seam: alight as the pieces meet, brightest as they close
    S2.seamK.value = S2.t < MEND_AT2 ? 0 : smooth(S2.t, MEND_AT2 + 0.27 * (MENDED2 - MEND_AT2), MENDED2 - 0.1 * (MENDED2 - MEND_AT2)) * (1 - smooth(S2.t, MENDED2 - 0.05, MENDED2 + 0.2));
    if (S2.t >= MENDED2) wholeAgain();
  }
  /** Where a piece is now, from how far it has gone and how it has turned about its middle. */
  function setPiece(h) {
    h.M ??= new THREE.Matrix4();
    M4b.makeRotationFromQuaternion(h.Q);
    h.M.makeTranslation(h.C.x + h.P.x, h.C.y + h.P.y, h.C.z + h.P.z).multiply(M4b).multiply(M4.makeTranslation(-h.C.x, -h.C.y, -h.C.z));
    h.piece.matrixWorld.copy(h.M);
    // (what it is cut off by, and its seam, go with it)
    const pls = h.piece.material.clippingPlanes, bases = h.bases ?? [h.base];
    for (let i = 0; i < bases.length; i++) pls[i].copy(bases[i]).applyMatrix4(h.M);
    if (!h.bases && bases.length) h.seam.v.set(pls[0].normal.x, pls[0].normal.y, pls[0].normal.z, pls[0].constant);
  }
  /** Whole again: the pieces gone, he as he was, a thread of gold where he was cut, closing. */
  function wholeAgain() {
    const S2 = sundered, lived = S2.halves.some((h) => h.live);
    stumpWant = 0;
    for (const h of S2.halves) { scene.remove(h.piece); h.piece.userData.dispose(); h.skel?.dispose(); h.own?.dispose(); }
    S2.skel?.dispose(); S2.skel = null;
    const scarred = (S2.scars?.size ?? 0) > 0; S2.scars = null; S2.to = null; S2.u = 0;
    S2.halves = []; S2.on = false; S2.wasMend = false; S2.seamK.value = 0; S2.shred = false; S2.mendAt = S2.mended = undefined;
    // (put together under where he was cut, if that was in the air: he stands there)
    if (S2.drop) { rootY = ground(me.pos.x, me.pos.z); for (const f of feet) { f.at.copy(me.pos).addScaledVector(left(V()), f.k * 0.16 * S); f.at.y = ground(f.at.x, f.at.z); f.t = 1; f.pitch = 0; } }
    S2.drop = 0; if (!lived) { wasAt.set(me.pos.x, rootY, me.pos.z); going.set(0, 0, 0); }
    if (body) {
      body.mesh.visible = true;
      if (S2.rest && !scarred) woundAt(S2.rest.n, S2.rest.d, S2.rest.c, 3, 0.55 * (1 + adapt.level('slash')), 0.15, 1);
      adaptBand = FRONT; adaptPow = Math.max(adaptPow, 0.7);
    }
    white = Math.max(white, 0.15); shake = Math.max(shake, 0.5);
  }
  function unsunder() { if (sundered.on) wholeAgain(); stumpY = stumpWant = 0; }
  // ---- what is done to him, seen: it comes of what life he has lost, and goes only as the wheel turns ----
  function chips(p, way, n, inward) {
    if (grade?.name === 'low') n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const x = way.x + rnd(0.9), y = way.y + rnd(0.9), z = way.z + rnd(0.9), far = 1.1 + 1.3 * Math.random(), T = 0.28 + 0.16 * Math.random();
      if (inward) fx.spawn({ kind: i % 2 ? 3 : 4, x: p.x + x * far, y: p.y + y * far, z: p.z + z * far, vx: -x * far / T, vy: -y * far / T, vz: -z * far / T, life: T, size: i % 2 ? [0.2, 0.1] : [0.11, 0.07], colour: i % 2 ? [1, 0.86, 0.5] : [0.84, 0.82, 0.78], rot: Math.random() * TAU, spin: rnd(9) });
      else fx.spawn({ kind: 4, x: p.x + rnd(0.2), y: p.y + rnd(0.2), z: p.z + rnd(0.2), vx: x * 6, vy: y * 5 + 3, vz: z * 6, life: 1.0 + 0.6 * Math.random(), size: [0.06 + 0.1 * Math.random(), 0.06], colour: i % 3 ? [0.8, 0.78, 0.74] : [0.2, 0.04, 0.05], grav: -15, drag: 0.3, rot: Math.random() * TAU, spin: rnd(12) });
    }
  }
  /** Where a piece is (or was) out of him, in the world now, and the way out of him there. */
  function breakAt(i) {
    const b = body.sites[i];
    body.on(b.bone, b.at, chipAt);
    chipWay.set(chipAt.x - me.pos.x, 0, chipAt.z - me.pos.z).normalize();
  }
  const elbowAt = () => body.at('LFore', chipAt);
  function broken(kind, h) {
    const gone2 = clamp(1 - life / LIFE, 0, 1);
    damTo = Math.max(damTo, gone2);
    if (mending) damShown = Math.max(damShown, gone2);
    if (!body) return;
    const want2 = BREAKS.filter((x) => gone2 >= x).length;
    for (let n = breaks.filter((b) => b.open && !b.shut).length; n < want2; n++) {
      // (of those that are whole, the one that faces what struck him most; the next of them, if it came from nowhere)
      let wx = 0, wz = 0;
      if (h.at) { wx = h.at.x - me.pos.x; wz = h.at.z - me.pos.z; } else if (h.dir) { wx = -h.dir.x; wz = -h.dir.z; }
      const bx = wx * Math.cos(yaw) - wz * Math.sin(yaw), bz = wx * Math.sin(yaw) + wz * Math.cos(yaw);
      let best = -1, bd = -Infinity;
      breaks.forEach((b, i) => {
        if (b.open && !b.shut) return;
        const a = body.sites[i].at, d = (a.x * bx + a.z * bz) / (Math.hypot(a.x, a.z) * (Math.hypot(bx, bz) || 1)) - i * 1e-3;
        if (d > bd) { bd = d; best = i; }
      });
      const b = breaks[best];
      b.open = true; b.shut = false; b.kind = kind;
      breakAt(best); chips(chipAt, chipWay, 20, false);
      say('break', { p: chipAt.clone() });
    }
  }
  /** His left forearm is taken off at the elbow; whatever he was doing with it, he is not. */
  function tearArm(h) {
    if (armOff && armGrow < 0 || !body) return;
    armOff = true; armGrow = -1;
    dropSlab();
    letGo();
    if (act && MOVES[act.kind]?.left || act?.kind === 'hold') act = null;
    elbowAt();
    if (h.dir) chipWay.set(h.dir.x, 0.3, h.dir.z); else left(chipWay).setY(0.3);
    chips(chipAt, chipWay, 30, false);
    say('sever', { p: chipAt.clone() });
  }
  function dropSlab() { if (thrown.held) { thrown.held = false; slab.visible = false; } }
  /** What he threw is gone at once, wherever it was (wound back to before it was thrown; the world put back): never struck. */
  function unthrow() { thrown.on = thrown.held = false; thrown.owed.length = 0; thrown.by = null; thrown.dud = false; slab.visible = false; rockOut(); for (const half of halves) { half.on = false; half.m.visible = false; } }
  /** Gone from the fight: nothing left in his hand, and the air his blade passed through not left lit. */
  function stow() { dropSlab(); sweep.visible = false; trail.length = 0; }
  /** The wheel has turned, and he is mended of what it has undone, from his crown down. */
  function mend(kind, restored) {
    // (one that was still going is done with)
    damShown = damTo; damTo = clamp(1 - life / LIFE, 0, 1); mending = true;
    let over = breaks.filter((b) => b.open && !b.shut).length - BREAKS.filter((x) => damTo >= x).length;
    for (const own of [true, false]) for (const b of breaks) if (over > 0 && b.open && !b.shut && (b.kind === kind) === own) { b.shut = true; over--; }
    if (armOff && armGrow < 0) armGrow = 0;
    lifeHold = 0.2;
    if (wild && restored >= LIFE * 0.1) slow = Math.max(slow, 0.12);
    if (restored > LIFE * 0.02 || armOff || STORMS.has(kind)) say('mend', { p: me.pos, big: STORMS.has(kind) ? 1 : Math.min(1, restored / 700 + (armOff ? 0.4 : 0)) });
  }
  function turned(kind, level, healed) {
    // (two of its eight handles, one after the other: four steps, and it has gone all the way round)
    wheelWant += TAU / 8; notch = 0.12;
    adaptBand = FRONT; adaptPow = 1; haloT = 0; analysing = null;
    const was2 = life, grows = armOff && armGrow < 0;
    // (Boss Mode heals him less at a turn, `api.healK`: he still learns, and resists what is repeated; docs/BOSS-MODE.md)
    life = Math.min(LIFE, life + healed * (api.healK ?? 1));
    if (kind === 'fire' || kind === 'blast' || kind === 'nova') burnLess = burn * 0.85;
    if (kind === 'cold') { rime = 0; status.chill = 0; }
    if (kind === 'slash' || kind === 'void' || kind === 'blast' || STORMS.has(kind)) { heal = 1; woundLess = Math.max(0, wound - woundCap(LIFE - life, WOUND_PER)); }
    stainsOf(kind);
    if (STORMS.has(kind)) stormWin = 0;
    mend(kind, life - was2);
    // (he stands while it mends him; and what he has not committed himself to, he leaves)
    // (theirs, turned for their stopped time, which did him no harm: there is nothing to stand for, and he goes on)
    const stands = wild || kind !== 'time' || healed > 0;
    if (stands && mind.mend(grows) && act && !air2 && !slide.on && (act.kind === 'guard' || act.kind === 'burst' || MOVES[act.kind] && act.t / act.dur < MOVES[act.kind].commit)) { dropSlab(); letGo(); act = null; }
    fury = 1 + 0.06 * adapt.turns;
    shake = Math.max(shake, 0.35);
    say('turn', { p: me.pos, level, kind });
    // what comes off him as he adapts: steam for fire, the rime shattering for cold; a breath of light for the rest
    const h = me.pos.y + 0.5 * me.height;
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * TAU, y = me.pos.y + Math.random() * me.height;
      if (kind === 'cold') fx.spawn({ kind: 3, x: me.pos.x + Math.cos(a) * 1.1, y, z: me.pos.z + Math.sin(a) * 1.1, vx: Math.cos(a) * 4, vy: 1 + 3 * Math.random(), vz: Math.sin(a) * 4, life: 0.8, size: [0.12, 0.04], colour: [0.8, 0.95, 1], grav: -9 });
      else if (kind === 'fire' || kind === 'nova' || kind === 'blast') fx.spawn({ kind: 2, x: me.pos.x + Math.cos(a) * 0.9, y, z: me.pos.z + Math.sin(a) * 0.9, vx: Math.cos(a) * 0.6, vy: 1.5 + Math.random(), vz: Math.sin(a) * 0.6, life: 1.6, size: [0.5, 2.2], colour: [0.92, 0.92, 0.95], alpha: 0.3, wind: 0.5 });
      else if (STORMS.has(kind)) {
        // (the storm taken into him: a ring of red going up him, turning to gold as it goes, and drawn in)
        const u = i / 60, r = 1.6 - 0.6 * u, col = [lerp(0.95, 1, u), lerp(0.12, 0.85, u), lerp(0.08, 0.42, u)];
        fx.spawn({ kind: 3, x: me.pos.x + Math.cos(a) * r, y: me.pos.y + me.height * u * 0.95, z: me.pos.z + Math.sin(a) * r, vx: -Math.sin(a) * 4 - Math.cos(a) * 1.5, vy: 2.5 + 2 * Math.random(), vz: Math.cos(a) * 4 - Math.sin(a) * 1.5, life: 0.6 + 0.4 * u, size: [0.14, 0.04], colour: col, drag: 1.2 });
      } else fx.spawn({ kind: 3, x: me.pos.x + Math.cos(a) * 1.2, y, z: me.pos.z + Math.sin(a) * 1.2, vx: Math.cos(a) * 1.5, vy: 0.5, vz: Math.sin(a) * 1.5, life: 0.7, size: [0.1, 0.03], colour: [1, 0.9, 0.6] });
    }
    if (STORMS.has(kind)) fx.spawn({ kind: 6, x: me.pos.x, y: h, z: me.pos.z, life: 0.35, size: [2, 7], colour: [1, 0.55, 0.3], alpha: 0.5 });
    // (learned through, in it: he cuts his way out of it)
    if (STORMS.has(kind) && level >= 4) breakShrine();
  }
  function die() {
    if (phase !== 'fight' && phase !== 'ally') return;
    unsunder();
    life = 0; act = null; air2 = null; slide.on = false; letGo(); notch = 0;
    phase = 'fall'; t = 0; beats.clear();
    // (the wheel will not turn for this: he stays as broken as he is)
    mending = false; damShown = damTo = 1; burnLess = woundLess = 0;
    for (const b of breaks) b.shut = false;
    if (armGrow < GROW[0]) armGrow = -1;
    me.alive = false; entities.remove(me);
    if (wild) hud?.show(false);
    say('fall', { p: me.pos });
    slow = 0.6;
    stow();
  }

  // ===================================================================================== the ground he goes over
  /** How much it costs to go a little way from p along way w: what stands in it, water, the meadow's edge, a cliff. */
  function costOf(px, pz, wx, wz) {
    let cost = 0;
    for (const d of [2.5, 5, 8]) {
      const x = px + wx * d, z = pz + wz * d;
      const hx = x - world.home[0], hz = z - world.home[1];
      if (Math.hypot(hx, hz) > world.edge - 2) cost += 40;
      for (const c of world.colliders) { if (c.tree?.down) continue; const dd = Math.hypot(c.x - x, c.z - z); if (dd < c.r + 1.1) cost += c.tree ? 1.6 : 4; }
      if (world.ground(x, z) < world.water - 0.2) cost += 0.8;
      if (Math.abs(world.ground(x, z) - world.ground(px, pz)) > 1.8 * (d / 2.5)) cost += 2.5;
      if (ruin && d < 6 && ruin.touches(tmp3.set(x, world.ground(x, z) + 2.5, z), 1.1)) cost += 0.5;
    }
    return cost;
  }
  /** The way to go toward a place: straight, unless something better lies a little to one side. */
  let steerT = 0;
  const steered = V();
  function steer(to, out) {
    if (steerT > 0) return out.copy(steered);
    steerT = 0.2;
    const dx = to.x - me.pos.x, dz = to.z - me.pos.z, l = Math.hypot(dx, dz) || 1, a0 = Math.atan2(dx / l, dz / l);
    let best = Infinity, ba = a0;
    for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6]) {
      const a = a0 + off, c = costOf(me.pos.x, me.pos.z, Math.sin(a), Math.cos(a)) + Math.abs(off) * 1.2;
      if (c < best) { best = c; ba = a; }
    }
    return out.copy(steered.set(Math.sin(ba), 0, Math.cos(ba)).multiplyScalar(best > 30 ? 0.3 : 1));
  }
  /** Whatever is built in his way, as he goes: broken through; and the trees he walks into, broken down. */
  function smash(dt) {
    smashCool -= dt;
    const sp = Math.hypot(vel.x, vel.z);
    if (smashCool > 0 || sp < 1.5) return;
    const f = fwd(V());
    for (const h of [1.2, 2.8, 4.4]) {
      const p = tmp3.copy(me.pos).addScaledVector(f, 1.6).setY(me.pos.y + h);
      if (ruin?.touches(p, 1.2)) {
        ruin.blast(p, 3.2, 1.2 + 0.25 * sp);
        smashCool = 0.22;
        say('crash', { p: p.clone(), big: 0.5 });
        for (let i = 0; i < 14; i++) fx.spawn({ kind: 2, x: p.x + rnd(1), y: p.y, z: p.z + rnd(1), vx: f.x * 3 + rnd(2), vy: 1 + Math.random(), vz: f.z * 3 + rnd(2), life: 1.6, size: [0.8, 3], colour: [0.62, 0.56, 0.48], alpha: 0.35, drag: 1.2 });
        vel.multiplyScalar(0.8);
        break;
      }
    }
    for (const c of world.colliders) {
      if (!c.tree || c.tree.down) continue;
      if (Math.hypot(c.x - me.pos.x - f.x * 1.2, c.z - me.pos.z - f.z * 1.2) < c.r + 1.3) {
        ruin?.blast(tmp3.set(c.x, world.ground(c.x, c.z) + 1.5, c.z), 2.6, 1.8);
        c.tree.shake = 1; world.treeChanged?.(c.tree);
        smashCool = 0.3;
      }
    }
  }

  // ===================================================================================== what he does
  // Each thing he does is a move with a length (s, at his own pace), what he does with his body as it goes (`pose`, from
  // 0 to 1 through it), and what happens at its moments (`tick`, from the last frame's moment to this one's).
  const ACTS = {
    swing: { dur: 1.5, track: 0.38 }, chop: { dur: 1.9, track: 0.42 }, punch: { dur: 1.15, track: 0.36 }, stomp: { dur: 1.3, track: 0.3 },
    leap: { dur: 0, track: 0 }, throw: { dur: 2.3, track: 0.62 }, worldcut: { dur: 2.4, track: 0.5 },
    parry: { dur: 0.85, track: 0.4 }, dodge: { dur: 0.75, track: 0 }, guard: { dur: 1.25, track: 1 }, burst: { dur: BURST.coil + BURST.takes + 0.05, track: 0.35 },
    grab: { dur: 2.2, track: 0.24 }, hold: { dur: 1.35, track: 0 }, stagger: { dur: 1.3, track: 0 }, thrown: { dur: 0, track: 0 }, howl: { dur: 1.6, track: 0 },
  };
  // (what goes by its own clock, whatever he has learned)
  const STEADY = new Set(['leap', 'thrown', 'burst', 'guard', 'hold']);
  function begin(kind, o = {}) {
    // (cut apart: with what of him he still has)
    kind = fit(kind);
    // (rocked while he held it up, he lets it go; and whoever he had hold of)
    dropSlab();
    if (kind !== 'hold') letGo();
    slide.on = false;
    mind.began(kind);
    act = { kind, t: 0, dur: (ACTS[kind]?.dur ?? 1) * (o.heavy ? 1.6 : 1), was: 0, hits: new Set(), after: last === 'burst' && kind !== 'burst', found: false, ...o };
    last = kind;
    if (kind === 'swing' || kind === 'chop' || kind === 'parry' || kind === 'worldcut') trail.length = 0;
    if (kind === 'guard') say('guard', { p: me.pos });
    if (kind === 'stagger') say('stagger', { p: me.pos, heavy: o.heavy });
  }
  /** What he was doing is over: his mind is told, and may have a second blow to follow it. */
  function over() {
    const a = act;
    act = null; letGo();
    const o = mind.ended(a.kind, Boolean(a.found || a.hits.size), sense, Boolean(a.after));
    if (o) begin(o.move, { second: o.second });
  }
  /** Up, over, and down on a place, landing in so many seconds. */
  function leapTo(to, T, kind = 'leap') {
    T = Math.max(0.25, T);
    const from = me.pos.clone(), gy = ground(to.x, to.z), top = Math.max(from.y, gy) + Math.max(3.5, Math.min(22, (to.y ?? gy) - gy + 3)) + 0.4 * Math.hypot(to.x - from.x, to.z - from.z) * 0.15;
    air2 = { from, to: V(to.x, gy, to.z), T, t: 0, top };
    if (kind === 'leap') { begin('leap', { dur: 0.42 + T + 0.75, crouch: 0.42 }); air2.wait = 0.42; say('leap', { p: me.pos }); }
    else { begin('thrown', { dur: T + 0.9, crouch: 0 }); air2.wait = 0; }
  }
  /** The point of his blade, its root, and his fists, in the world now. */
  const blade0 = V(), blade1 = V(), fistL = V(), fistR = V();

  /** Whoever is struck by him there: a blow, which fells (the blade, a fist, a landing), or a shock, which throws. */
  function strike(kind, at, r, amount, push, lift, to = null) {
    const blade = Boolean(to);
    const sustained = blade || act?.kind === 'punch' && at === fistL;
    return entities.harm({ kind, at, r: r * size, amount, to, push, lift, from: me,
      // (the blade cuts as deep wherever along it they are: by how near they were, the first touch of it was all they had)
      phenomenon: blade ? 'slash' : null, exclude: sustained ? act?.hits : null, falloff: !blade,
      // (which of his moves it was, by name, for the why log and Boss Mode's result; a landing's, if no move is under way)
      move: kind === 'shock' ? 'shock' : act?.kind ?? (air2 ? 'leap' : null) });
  }
  /** What breaks where he strikes: whatever is built, the ground, the grass and the trees about it. */
  function ruinAt(p, r, power, dig = 0, line = null) {
    ruin?.blast(tmp3.copy(p).setY(p.y + 0.8), r, power);
    if (dig && world.digs && ground(p.x, p.z) > world.water) {
      world.dig(p.x, p.z, dig, dig * 0.35);
      ruin?.heave?.(p.x, p.z, dig, { sods: Math.round(6 + dig * 3), clods: Math.round(14 + dig * 7), power: 0.6 + 0.1 * dig });
    }
    if (line && world.digs && line.length > 1) world.gash(line, 0.8, 0.9);
    for (const tr of world.trees) if (tr && Math.hypot(tr.x - p.x, tr.z - p.z) < r * 3) { tr.shake = 1; world.treeChanged(tr); }
  }
  /** A ring of dust and earth out of the ground at p, and a shock through the grass and the air. */
  function burstAt(p, big, wet = false) {
    const n = Math.round(30 + 40 * big);
    // (a ring of dust that runs out low along the ground, and does not hang in the eye)
    for (let i = 0; i < n * 0.6; i++) { const a = (i / (n * 0.6)) * TAU + rnd(0.1), s = (7 + 8 * Math.random()) * (0.6 + big); fx.spawn({ kind: 2, x: p.x + Math.cos(a) * 1.4, y: p.y + 0.3, z: p.z + Math.sin(a) * 1.4, vx: Math.cos(a) * s, vy: 0.3 + 0.8 * Math.random(), vz: Math.sin(a) * s, life: 1.4 + 1.2 * Math.random(), size: [0.9 + 0.6 * big, 2.6 + 2.2 * big], colour: wet ? [0.86, 0.9, 0.96] : [0.44, 0.39, 0.33], alpha: 0.34, drag: 1.9 }); }
    for (let i = 0; i < n * 2; i++) { const a = Math.random() * TAU, s = 3 + 12 * Math.random() * (0.5 + big); fx.spawn({ kind: 4, x: p.x + rnd(1.5), y: p.y + 0.3, z: p.z + rnd(1.5), vx: Math.cos(a) * s, vy: 5 + 14 * Math.random() * (0.4 + big), vz: Math.sin(a) * s, life: 1.6 + Math.random(), size: [0.1 + 0.12 * Math.random(), 0.12], colour: Math.random() < 0.5 ? [0.3, 0.2, 0.1] : [0.18, 0.12, 0.07], grav: -16, drag: 0.4, rot: Math.random() * 6.3, spin: rnd(12) }); }
    fx.spawn({ kind: 6, x: p.x, y: p.y + 1, z: p.z, life: 0.25, size: [6 + 8 * big, 14 + 20 * big], colour: [1, 0.93, 0.8], alpha: 0.35 });
    shock.centre.copy(p); shock.r = 0; shock.p = 0.6 + 0.6 * big; shock.on = true;
    U.uShock.value.set(p.x, p.z, 0, 2.2 * big + 0.8);
    U.uPush.value[0].set(p.x, p.z, 4 + 18 * big, 2.2 + 2 * big);
    pushT = 0;
    shake = Math.max(shake, 0.6 + 1.4 * big * Math.max(0.2, 1 - camera.position.distanceTo(p) / 60));
    punch = Math.max(punch, 0.4 + 0.6 * big);
  }
  let pushT = 9;

  // ---- each move: what he does with himself, and what happens ----
  // (his body is described as he faces, in units: +x his left, +y up, +z ahead)
  function actPose(P, u) {
    const k = act.kind;
    if (k === 'swing' || k === 'parry' || k === 'worldcut') {
      const w = k === 'worldcut' ? 0.55 : 0.38, s = k === 'worldcut' ? 0.62 : 0.52, e = k === 'worldcut' ? 0.7 : 0.62;
      // (a cut down and across, from high over his left shoulder to low at his right: he is far taller than what he
      // cuts at, and stoops into it, so that the blade comes through at the height of a man)
      const lv = k === 'worldcut';
      P.armR = { at: keys(u, [[0, P.armR.at], [w, [0.3, 1.38, 0.12]], [s, [-0.16, lv ? 1.1 : 0.56, 0.92]], [e, [-0.82, lv ? 1.0 : 0.46, 0.3]], [1, P.armR.at]]), bend: keys(u, [[0, [-0.4, -1, -0.3]], [w, [0, -1, 0.6]], [s, [-0.3, -1, 0]], [e, [0, -1, 0.2]], [1, [-0.4, -1, -0.3]]]) };
      const tw = keys(u, [[0, 0], [w, 30], [s, -5], [e, -34], [1, 0]]), stoop = keys(u, [[0, 0], [w, 4], [s, lv ? 10 : 26], [e, lv ? 10 : 24], [1, 0]]);
      P.chest[1] += tw * 0.6; P.upper[1] += tw * 0.4; P.hipTurn[1] += tw * 0.25; P.neck[1] -= tw * 0.5;
      P.spine[0] += stoop * 0.55; P.chest[0] += stoop * 0.45; P.neck[0] -= stoop * 0.6;
      P.armL.at = keys(u, [[0, P.armL.at], [w, [0.52, 1.2, -0.1]], [e, [0.42, 0.95, 0.5]], [1, P.armL.at]]);
      P.hips[1] += keys(u, [[0, 0], [w, -0.04], [s, lv ? -0.1 : -0.24], [e, lv ? -0.1 : -0.22], [1, 0]]);
    } else if (k === 'chop') {
      P.armR = { at: keys(u, [[0, P.armR.at], [0.42, [-0.18, 2.12, 0.02]], [0.55, [-0.16, 0.9, 0.78]], [0.78, [-0.16, 0.92, 0.76]], [1, P.armR.at]]), bend: keys(u, [[0, [-0.4, -1, -0.3]], [0.42, [-1, 0.1, -0.3]], [0.55, [-0.6, -0.4, -0.2]], [1, [-0.4, -1, -0.3]]]) };
      P.armL.at = keys(u, [[0, P.armL.at], [0.42, [0.45, 1.4, 0.2]], [0.55, [0.42, 0.95, 0.35]], [1, P.armL.at]]);
      const p2 = keys(u, [[0, 0], [0.42, -12], [0.55, 32], [0.78, 30], [1, 0]]);
      P.spine[0] += p2 * 0.35; P.chest[0] += p2 * 0.35; P.upper[0] += p2 * 0.3; P.neck[0] -= p2 * 0.4;
      P.hips[1] += keys(u, [[0, 0], [0.42, 0.02], [0.55, -0.2], [0.78, -0.18], [1, 0]]);
    } else if (k === 'punch') {
      // (his left fist raised high, and brought down like a hammer on what is before him)
      P.armL = { at: keys(u, [[0, P.armL.at], [0.36, [0.46, 1.62, -0.08]], [0.48, [0.12, 0.34, 0.98]], [0.66, [0.14, 0.36, 0.95]], [1, P.armL.at]]), bend: keys(u, [[0, [0.4, -1, -0.3]], [0.36, [0.8, 0.2, -0.6]], [0.48, [0.4, -0.6, -0.4]], [1, [0.4, -1, -0.3]]]) };
      const tw = keys(u, [[0, 0], [0.36, -22], [0.48, 20], [0.66, 18], [1, 0]]), stoop = keys(u, [[0, 0], [0.36, -6], [0.48, 34], [0.66, 32], [1, 0]]);
      P.chest[1] += tw * 0.6; P.upper[1] += tw * 0.4; P.hipTurn[1] += tw * 0.3; P.neck[1] -= tw * 0.5;
      P.armR.at = keys(u, [[0, P.armR.at], [0.36, [-0.4, 1.2, 0.4]], [0.48, [-0.55, 0.8, 0.1]], [1, P.armR.at]]);
      P.spine[0] += stoop * 0.55; P.chest[0] += stoop * 0.45; P.neck[0] -= stoop * 0.5;
      P.hips[1] += keys(u, [[0, 0], [0.36, 0.02], [0.48, -0.26], [0.66, -0.24], [1, 0]]);
    } else if (k === 'stomp') {
      P.armL.at = [0.66, 1.3, 0.12]; P.armR.at = [-0.66, 1.25, 0.15];
      const lift = keys(u, [[0, 0], [0.42, 1], [0.5, 0], [1, 0]]);
      P.liftR = lift; P.hips[1] -= 0.12 * smooth(u, 0.45, 0.55) * (1 - smooth(u, 0.7, 1));
      P.spine[0] += 10 * lift; P.neck[0] -= 6 * lift;
    } else if (k === 'leap' || k === 'thrown') {
      const c = act.crouch ?? 0, inAir = air2 && air2.t > 0 && air2.t < air2.T ? 1 : 0, land = act.landed ? Math.exp(-(act.t - act.landed) * 3.2) : 0;
      const crouch = c ? (act.t < c ? smooth(act.t, 0, c) : 0) : 0;
      P.hips[1] -= 0.28 * crouch + 0.36 * land;
      P.spine[0] += 20 * crouch + 26 * land - 6 * inAir; P.neck[0] -= 12 * (crouch + land);
      P.armL.at = crouch > 0.01 ? [0.36, 1.0, -0.36] : inAir ? [0.62, 1.62, 0.2] : land > 0.05 ? [0.36, 0.42, 0.62] : P.armL.at;
      P.armR = inAir ? { at: [-0.18, 2.12, 0.08], bend: [-1, 0.1, -0.3] } : land > 0.05 ? { at: [-0.2, 0.62, 0.8], bend: [-0.6, -0.4, -0.2] } : crouch > 0.01 ? { at: [-0.36, 1.0, -0.36], bend: [-0.4, -1, -0.3] } : P.armR;
      P.tuck = inAir;
    } else if (k === 'throw') {
      const lift = keys(u, [[0, 0], [0.3, 1], [0.45, 1], [0.62, 0], [1, 0]]);
      P.armL = { at: keys(u, [[0, P.armL.at], [0.28, [0.3, 0.3, 0.72]], [0.42, [0.32, 0.55, 0.6]], [0.6, [0.48, 2.02, -0.28]], [0.7, [0.12, 1.55, 0.98]], [1, P.armL.at]]), bend: keys(u, [[0, [0.4, -1, -0.3]], [0.42, [0.6, -0.4, -0.5]], [0.6, [1, 0.2, -0.4]], [0.7, [0.3, -1, 0]], [1, [0.4, -1, -0.3]]]) };
      P.hips[1] -= 0.34 * lift; P.spine[0] += 34 * lift + keys(u, [[0, 0], [0.6, -10], [0.7, 18], [1, 0]]); P.neck[0] -= 18 * lift;
      P.chest[1] += keys(u, [[0, 0], [0.6, 22], [0.7, -24], [1, 0]]);
    } else if (k === 'guard') {
      // (his forearm and the flat of the blade across him, his chin down behind them, his feet set)
      const d = smooth(act.t, 0, 0.15) * (1 - smooth(act.t, act.dur - 0.3, act.dur));
      P.armL = { at: [lerp(P.armL.at[0], 0.06, d), lerp(P.armL.at[1], 1.5, d), lerp(P.armL.at[2], 0.46, d)], bend: [0.9, -0.5, 0.1] };
      P.armR = { at: [lerp(P.armR.at[0], 0.02, d), lerp(P.armR.at[1], 1.28, d), lerp(P.armR.at[2], 0.44, d)], bend: [-0.9, -0.5, 0.1] };
      P.hips[1] -= 0.14 * d; P.spine[0] += 12 * d; P.neck[0] += 4 * d; P.head[0] += 6 * d;
    } else if (k === 'burst') {
      // (gathered down over his hips, and then all of him thrown forward, the blade trailing; and planted)
      const c = smooth(act.t, 0, BURST.coil) * (1 - smooth(act.t, BURST.coil, BURST.coil + 0.08)), go = smooth(act.t, BURST.coil, BURST.coil + 0.1) * (1 - smooth(act.t, BURST.coil + BURST.takes * 0.7, act.dur));
      P.hips[1] -= 0.26 * c + 0.2 * go; P.hips[2] -= 0.06 * c;
      P.spine[0] += 18 * c + 20 * go; P.chest[0] += 8 * go; P.chest[1] -= 22 * c; P.neck[0] -= 10 * c + 18 * go; P.head[0] -= 4 * go;
      const a = Math.max(c, go);
      P.armR.at = [lerp(P.armR.at[0], -0.5, a), lerp(P.armR.at[1], 0.82, a), lerp(P.armR.at[2], -0.42, a)];
      P.armL.at = [lerp(P.armL.at[0], 0.42, a), lerp(P.armL.at[1], 0.95, a), lerp(P.armL.at[2], 0.42 * go - 0.1 * c, a)];
      // (and, as he comes, the blade drawn up over him for the cut)
      const up = smooth(act.t, BURST.coil + 0.22, act.dur);
      P.armR = { at: [lerp(P.armR.at[0], 0.3, up), lerp(P.armR.at[1], 1.38, up), lerp(P.armR.at[2], 0.12, up)], bend: [lerp(-0.4, 0, up), -1, lerp(-0.3, 0.6, up)] };
      P.chest[1] += 18 * up; P.upper[1] += 12 * up; P.neck[1] -= 15 * up;
    } else if (k === 'grab') {
      // (his hand drawn back open by his ribs, and then put out for them, as low or as high as they stand, all of him behind it)
      if (u < 0.3) { const T = target(); act.high = T ? clamp((T.p.y + 1.1 - rootY) / S, 0.15, 1.0) : 0.45; }
      const gh = act.high ?? 0.45;
      P.armL = { at: keys(u, [[0, P.armL.at], [0.24, [0.5, 1.02, -0.2]], [0.33, [0.06, gh, 1.04]], [0.5, [0.04, gh, 1.0]], [1, P.armL.at]]), bend: keys(u, [[0, [0.4, -1, -0.3]], [0.24, [0.8, -0.3, -0.8]], [0.33, [0.6, -0.6, -0.2]], [1, [0.4, -1, -0.3]]]) };
      P.armR.at = keys(u, [[0, P.armR.at], [0.24, [-0.42, 0.95, 0.3]], [0.33, [-0.6, 0.9, -0.3]], [1, P.armR.at]]);
      const tw = keys(u, [[0, 0], [0.24, 24], [0.33, -22], [0.55, -18], [1, 0]]), d = keys(u, [[0, 0], [0.24, 0.5], [0.33, 1], [0.6, 0.8], [1, 0]]);
      P.chest[1] += tw * 0.6; P.upper[1] += tw * 0.4; P.neck[1] -= tw * 0.6;
      P.hips[1] -= 0.26 * d; P.spine[0] += 30 * d; P.chest[0] += 10 * d; P.neck[0] -= 22 * d;
    } else if (k === 'hold') {
      // (lifted before his face, and looked at; and then hurled)
      P.armL = { at: keys(act.t, [[0, [0.08, 0.5, 1.0]], [0.28, [0.16, 1.62, 0.66]], [0.5, [0.18, 1.66, 0.64]], [0.62, [0.52, 1.7, -0.1]], [0.72, [0.02, 1.35, 0.98]], [1.35, P.armL.at]]), bend: [0.8, -0.5, -0.2] };
      P.chest[1] += keys(act.t, [[0, 0], [0.5, 6], [0.62, 26], [0.72, -26], [1.35, 0]]);
      P.spine[0] += keys(act.t, [[0, 26], [0.28, 2], [0.62, -8], [0.72, 20], [1.35, 0]]);
      P.hips[1] -= keys(act.t, [[0, 0.24], [0.28, 0.06], [0.72, 0.16], [1.35, 0]]);
    } else if (k === 'dodge') {
      const d = Math.sin(Math.PI * u);
      P.hips[1] -= 0.18 * d; P.spine[0] += 14 * d; P.spine[2] += 14 * d * (act.side ?? 1);
    } else if (k === 'stagger') {
      const h = act.heavy ? 1 : 0.5, d = keys(u, [[0, 0], [0.18, 1], [0.6, 0.7], [1, 0]]);
      P.hips[1] -= (0.1 + 0.3 * h) * d; P.spine[0] += -14 * d + 30 * h * smooth(u, 0.2, 0.5) * (1 - smooth(u, 0.75, 1)); P.neck[0] -= 12 * d; P.head[0] -= 16 * d;
      P.armL.at = [0.55, 1.1 - 0.3 * h * d, 0.1]; P.armR.at = [-0.58, 1.05 - 0.3 * h * d, 0.15];
      if (act.heavy) P.kneel = d;
    } else if (k === 'howl') {
      const d = Math.sin(Math.PI * Math.min(1, u * 1.4));
      P.hips[1] -= 0.16 * d; P.spine[0] += 10 * d; P.neck[0] += 6 * d; P.head[0] -= 8 * d; P.armL.at = [0.78, 1.1 + 0.1 * d, 0.3]; P.armR.at = [-0.8, 1.05 + 0.1 * d, 0.36];
    }
  }
  function actTick(dt) {
    const k = act.kind, d = ACTS[k] ?? { dur: 1, track: 0 }, u = act.t / act.dur, w = act.was / act.dur;
    const past = (x) => w < x && u >= x;
    const f = fwd(V());
    if (k === 'swing' || k === 'parry' || k === 'worldcut') {
      const [a, b] = k === 'worldcut' ? [0.58, 0.7] : [0.42, 0.62];
      // (out of a burst, he drives on into the cut)
      if (act.after && k === 'swing' && u < 0.5 && sense.dist > 4.2) vel.addScaledVector(f, 52 * dt);
      if (past(a - 0.06)) say('swing', { p: me.pos, big: k === 'worldcut' ? 1 : 0.6 });
      if (u >= a && w <= b) {
        // the blade: whoever is in its way is struck; whatever is built in it, broken; the air about it torn
        const hits = strike('blow', blade0, 1.3, 26, 22, 6, blade1);
        if (hits.length) { hits.forEach((h) => act.hits.add(h)); act.found = true; impact(blade1, 0.7); }
        if (!act.smashed && ruin) {
          const contact = ruin.touches(blade1, 0.9) ? blade1 : blade0.clone().lerp(blade1, 0.5);
          if (contact === blade1 || ruin.touches(contact, 0.9)) {
            act.smashed = true;
            ruinAt(contact, 2.8, 2.4);
            say('crash', { p: contact.clone(), big: 0.8 });
            impact(contact, 0.4);
          }
        }
        if (k === 'parry' && act.on) act.on();
      }
      if (k === 'worldcut' && past(0.6)) { worldCut(); if (act.breaks === 'shrine') shatterShrine(); }
    } else if (k === 'chop') {
      if (past(0.44)) say('swing', { p: me.pos, big: 0.9 });
      if (past(0.55)) {
        const p = V(blade1.x, ground(blade1.x, blade1.z), blade1.z), line = [];
        for (let s = 0; s <= 6; s++) { const x = p.x + f.x * s * 1.2, z = p.z + f.z * s * 1.2; line.push([x, z]); }
        ruinAt(p, 6.5, 3, 2.6, line);
        strike('blow', blade0, 1.2, 32, 26, 8, blade1); strike('shock', p, 8, 17, 16, 7);
        burstAt(p, 0.85, world.ground(p.x, p.z) < world.water);
        say('impact', { p, big: 0.9 });
        impact(p, 1);
      }
    } else if (k === 'punch') {
      if (past(0.38)) say('swing', { p: me.pos, big: 0.4 });
      if (u > 0.36 && u < 0.5) vel.addScaledVector(f, 26 * dt);
      if (u >= 0.44 && w <= 0.56) {
        const hits = strike('blow', fistL, 1.35, 38, 30, 9);
        if (hits.length) { hits.forEach((h) => act.hits.add(h)); act.found = true; impact(fistL, 1); say('impact', { p: fistL.clone(), big: 1 }); }
        // (the fist comes down on the ground: it breaks)
        if (!act.grounded && fistL.y - ground(fistL.x, fistL.z) < 1.1) { act.grounded = true; const g = V(fistL.x, ground(fistL.x, fistL.z), fistL.z); ruinAt(g, 4.5, 2, 1.8); strike('shock', g, 6, 14, 14, 6); burstAt(g, 0.45); say('impact', { p: g, big: 0.6 }); impact(g, 0.6); }
        if (ruin?.touches(fistL, 1.0) && !act.smashed) { act.smashed = true; ruinAt(fistL, 4, 3.4); say('crash', { p: fistL.clone(), big: 1 }); impact(fistL, 0.6); }
      }
    } else if (k === 'stomp') {
      if (past(0.5)) {
        const p = V(me.pos.x + f.x * 0.6, me.pos.y, me.pos.z + f.z * 0.6);
        p.y = ground(p.x, p.z);
        ruinAt(p, 7, 1.8, 2.2);
        strike('blow', p, 1.6, 30, 20, 10); strike('shock', p, 10, 18, 18, 8);
        burstAt(p, 0.7, world.ground(p.x, p.z) < world.water);
        say('impact', { p, big: 0.8 });
        impact(p, 0.8);
      }
    } else if (k === 'throw') {
      if (past(0.3)) {
        // (in the hamlet, he tears a piece of whatever is built by him out of it, and that is what he throws; in the
        // open, a slab of the meadow out of the ground)
        const src = harvest();
        if (src) {
          const n = grade?.name === 'low' ? 14 : 28;
          for (let i = 0; i < n; i++) { const u = Math.random(), T2 = 0.25 + 0.2 * Math.random(); fx.spawn({ kind: 4, x: src.x + rnd(0.8), y: src.y + rnd(0.8), z: src.z + rnd(0.8), vx: (fistL.x - src.x) / T2 * u + rnd(2), vy: (fistL.y - src.y) / T2 * u + 2, vz: (fistL.z - src.z) / T2 * u + rnd(2), life: T2 + 0.4, size: [0.1 + 0.1 * Math.random(), 0.1], colour: thrown.kind === 'timber' && i % 3 === 0 ? [0.42, 0.29, 0.18] : [0.55, 0.53, 0.5], grav: -14, drag: 0.5, rot: Math.random() * TAU, spin: rnd(10) }); }
          burstAt(V(src.x, ground(src.x, src.z), src.z), 0.3); say('crash', { p: src.clone(), big: 1 }); say('tear', { p: src.clone() });
          slab.scale.set(1.05, 1.05, 1.05);
        } else {
          const p = V(fistL.x, ground(fistL.x, fistL.z), fistL.z);
          if (world.digs) world.dig(p.x, p.z, 2.2, 0.9);
          ruin?.heave?.(p.x, p.z, 2, { sods: 10, clods: 20, power: 0.7 });
          burstAt(p, 0.35); say('tear', { p });
          slab.scale.set(1.5, 1.2, 1.4);
        }
        thrown.held = true; slab.visible = true;
      }
      if (past(0.7) && thrown.held) {
        thrown.held = false; thrown.on = true; thrown.t = 0; thrown.by = null; thrown.dud = false; thrown.owed.length = 0; thrown.wt = other.time?.wt ?? 0;
        const T = target(), to = T ? T.p.clone() : me.pos.clone().addScaledVector(f, 30);
        if (T?.e) to.addScaledVector(T.v ?? V(), Math.min(1.2, fistL.distanceTo(to) / 38));
        thrown.p.copy(fistL);
        const dx = to.x - fistL.x, dz = to.z - fistL.z, flat2 = Math.hypot(dx, dz), sp = 40, tt = Math.max(0.25, flat2 / sp);
        thrown.v.set(dx / tt, (to.y + 0.8 - fistL.y) / tt + 0.5 * 14 * tt, dz / tt);
        thrown.spin.set(rnd(6), rnd(6), rnd(6));
        // (in the air, it is a thing that can be struck: by whoever plays)
        thrown.cutSeen = other.cleave?.lastCut?.id ?? 0; thrown.lanceAt = null; thrown.still = 0;
        if (wild) { rockE.pos.copy(thrown.p).setY(thrown.p.y - rockE.height / 2); rockE.alive = true; entities.add(rockE); }
        say('throw', { p: fistL.clone() });
      }
    } else if (k === 'guard') {
      // (what he has learned all but the last of, he does not only stand against: he cuts it aside as it comes to him)
      const b = sense.threat;
      if (b && sense.threatLevel >= 3 && sense.threatIn < 0.22) { aside(b); act.t = Math.max(act.t, act.dur - 0.3); } else if (!b && act.t > 0.5) act.t = Math.max(act.t, act.dur - 0.3);
    } else if (k === 'burst') {
      if (act.was < BURST.coil && act.t >= BURST.coil) {
        const far = burstTo(BURST.takes);
        slide.on = far > 0.5; slide.t = 0; slide.from.copy(me.pos); slide.to.copy(burstWay).multiplyScalar(far).add(me.pos);
        yaw = Math.atan2(burstWay.x, burstWay.z);
        say('burst', { p: me.pos });
        burstAt(V(me.pos.x, ground(me.pos.x, me.pos.z), me.pos.z), 0.18);
      }
    } else if (k === 'grab') {
      if (past(0.25)) say('swing', { p: me.pos, big: 0.5 });
      if (u > 0.24 && u < 0.36) vel.addScaledVector(f, 20 * dt);
      if (u >= 0.29 && w <= 0.42 && player && entities.hostile(me, player) && !walker.flying && reachOf(player, fistL) < 1.35 && !entities.between?.(fistL, player.pos) && player.hold(me)) {
        caught = player;
        impact(fistL, 0.5); say('seize', { p: fistL.clone() });
        begin('hold');
        act.found = true;
        return;
      }
    } else if (k === 'hold') {
      if (act.was < 0.68 && act.t >= 0.68 && caught) {
        // (at whatever is built near, if there is anything; else the way he faces)
        const who = caught; letGo();
        who.takes({ kind: 'blow', move: 'grab', amount: 28, at: fistL, dir: V(f.x, 0, f.z), push: 26, lift: 7, from: me });
        say('throw', { p: fistL.clone() }); say('swing', { p: me.pos, big: 0.8 }); impact(fistL, 0.8);
      }
    } else if (k === 'dodge') {
      if (u < 0.55) vel.addScaledVector(left(V()), (act.side ?? 1) * 40 * dt);
    } else if (k === 'howl') {
      if (past(0.2)) say('howl', { p: me.pos });
    }
    act.was = act.t;
    if (act.kind === 'stagger' && act.heavy && past(0.3)) burstAt(V(me.pos.x, ground(me.pos.x, me.pos.z), me.pos.z), 0.3);
    void d;
  }
  /** A bolt struck out of its way with the flat of the blade: he is shown something of it all the same. */
  function aside(b) {
    const l = left(V());
    if (!mine?.turnAside(b, l.multiplyScalar(Math.random() < 0.5 ? 16 : -16).setY(13))) return;
    adapt.expose('fire', 25);
    swat = 0;
    say('deflect', { p: b.p.clone() });
    for (let i = 0; i < 14; i++) fx.spawn({ kind: 1, x: b.p.x, y: b.p.y, z: b.p.z, vx: rnd(7), vy: 2 + rnd(5), vz: rnd(7), life: 0.35, size: [0.07, 0.02], colour: [1, 0.93, 0.75], grav: -8 });
    shake = Math.max(shake, 0.25);
    mind.punish('fire');
  }
  /** Whoever he has hold of hangs from his hand, while he has: not through time stopped, nor once they are felled. */
  function carry() {
    if (!caught) return;
    if (!caught.held || caught.felled || (other.time && other.time.phase !== 'idle')) { letGo(); if (act?.kind === 'hold') act = null; return; }
    walker.feet.set(fistL.x, fistL.y - 1.1, fistL.z); walker.vel.set(0, 0, 0); walker.flying = false; walker.grounded = false;
  }
  /** Whoever he has hold of, let go. */
  function letGo() { if (caught) { caught.release(me); caught = null; } }
  /** The instant a blow lands: the world all but stops, the eye is shaken. */
  function impact(p, big) {
    slow = Math.max(slow, 0.05 + 0.06 * big);
    const near = Math.max(0, 1 - camera.position.distanceTo(p) / 70);
    shake = Math.max(shake, (0.5 + 1.6 * big) * (0.3 + 0.7 * near));
    punch = Math.max(punch, 0.6 * big);
    for (let i = 0; i < 26 * big; i++) { const a = Math.random() * TAU, b = Math.random() * Math.PI; fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * 14, vy: Math.cos(b) * 10 + 3, vz: Math.sin(b) * Math.sin(a) * 14, life: 0.35 + 0.4 * Math.random(), size: [0.08, 0.025], colour: [1, 0.92, 0.75], drag: 2, grav: -10 }); }
  }
  // The world-cutting slash: what he learned of the Cleave turned on the world. A sheet of light opens out from his
  // blade, level, a little above the ground, over the half of the meadow before him, and everything in it is cut.
  let arcT = 9;
  const arcC = V(), arcA = V(), arcB = V(), arcN = V();
  function worldCut() {
    const f = fwd(V()), T = target();
    const h = clamp((T ? T.p.y + 1.1 : me.pos.y + 2.5) - me.pos.y, 1.0, 6), c = V(me.pos.x, me.pos.y + h, me.pos.z);
    const turn = 1.15, e1 = f.clone().applyAxisAngle(V(0, 1, 0), turn), e2 = V(0, 1, 0).cross(e1).normalize().negate();
    arcC.copy(c); arcA.copy(e1); arcB.copy(e2); arcN.set(0, 1, 0); arcT = 0;
    ruin?.cleave?.({ eye: c, n: V(0, 1, 0), e1, e2: e2.clone(), theta: turn * 2, reach: 70, slide: f.clone() });
    // whoever is in the sheet's way is cut
    for (const o of entities.list) {
      if (!entities.hostile(me, o) || entities.between?.(c, o.pos)) continue;
      const dx = o.pos.x - c.x, dz = o.pos.z - c.z, d = Math.hypot(dx, dz), a = Math.acos(clamp((dx * f.x + dz * f.z) / (d || 1), -1, 1));
      if (d < 70 && a < turn + 0.05 && c.y > o.pos.y - 0.2 && c.y < o.pos.y + o.height + 0.3) o.takes({ kind: 'blow', phenomenon: 'slash', move: 'worldcut', amount: 55, at: c, dir: V(dx / (d || 1), 0, dz / (d || 1)), push: 18, lift: 5, from: me });
    }
    say('cut', { p: c.clone() });
    shake = Math.max(shake, 1.2); punch = 1; inkFor = 0.09;
  }
  /**
   * What he throws, out of what is built by him, if anything is: torn loose there (it is broken for good: ruin.js), and
   * in his hand a piece of it, stone, or timber and plaster where that is what it is built of. Says where it came from.
   */
  function harvest() {
    const src = ruin?.someNear?.(me.pos, 9);
    if (!src) { slab.geometry = ROCK.slab; thrown.kind = 'slab'; thrown.mass = 1; return null; }
    const p = V(src.x, src.y, src.z);
    ruin.blast(p, 2.2, 2.6);
    ruin.slash(tmp3.copy(p).setY(p.y - 1), V(p.x, p.y + 1.5, p.z), 0.6, 5);
    const timber = TIMBERED.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 9);
    thrown.kind = timber ? 'timber' : 'stone'; thrown.mass = 1.4; slab.geometry = ROCK[thrown.kind];
    return p;
  }
  /** Whether the Shrine's storm is about him: he stands in it, and nothing (Unlimited Void pushing on it) keeps it off him. */
  function stormAround() { return Boolean(stormHere()); }
  /** The domain whose storm he stands in: the player's Shrine (not for him to break, tamed), or one against him (king.js). */
  function stormHere() {
    for (const d of entities.domains ?? []) {
      if (d.phase !== 'live' || !entities.hostile(me, d.owner)) continue;
      const c = d.contest;
      if (Math.hypot(me.pos.x - d.centre.x, me.pos.z - d.centre.z) > d.radius) continue;
      if (c && (!c.outer || me.pos.distanceTo(c.C) < c.R)) continue;
      return d;
    }
    const sh = mine?.shrine;
    if (!sh) return null;
    if (sh.phase !== 'rise' && sh.phase !== 'live' && sh.phase !== 'finale') return null;
    const C = sh.centre, c = sh.contest;
    if (Math.hypot(me.pos.x - C.x, me.pos.z - C.z) > sh.radius) return null;
    return c && (!c.outer || me.pos.distanceTo(c.C) < c.R) ? null : sh;
  }
  /** The storm of cuts he stands in, by what it is shown to him as (the player's Shrine; the Ashen King's Court); or null. */
  function stormFirst() { const st = stormHere(); return st ? (st === mine?.shrine ? 'shrine' : st.storm ?? 'shrine') : null; }
  /** He has learned the Shrine to the end, and stands in it: he turns the world-cutting slash on it. Says whether he does. */
  function breakShrine() {
    const st = stormHere();
    // (the player's Shrine he breaks only wild; a domain against him, whichever he is)
    if (!st || (!wild && st === mine?.shrine) || adapt.level(st === mine?.shrine ? 'shrine' : st.storm ?? 'shrine') < 4 || air2 || act?.breaks) return false;
    begin('worldcut', { breaks: 'shrine' }); coolOf.cut = 20;
    say('howl', { p: me.pos });
    return true;
  }
  /** The slash goes through the Shrine's wall: it breaks, and what it took from him comes back to him. */
  function shatterShrine() {
    const st = stormHere() ?? mine?.shrine;
    if (!st?.breakEarly(me.pos)) return;
    const was2 = life;
    life = Math.min(LIFE, life + LIFE * 0.25);
    mend(st === mine?.shrine ? 'shrine' : st.storm ?? 'shrine', life - was2);
    shake = Math.max(shake, 1.6); punch = 1; white = Math.max(white, 0.25); inkFor = 0.12;
    const c = tmp3.set(me.pos.x, me.pos.y + me.height * 0.55, me.pos.z), n = grade?.name === 'low' ? 60 : 120;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, sp = 14 + 10 * Math.random(); fx.spawn({ kind: 1, x: c.x + Math.cos(a) * 1.5, y: c.y + rnd(1.5), z: c.z + Math.sin(a) * 1.5, vx: Math.cos(a) * sp, vy: rnd(3), vz: Math.sin(a) * sp, life: 0.5 + 0.4 * Math.random(), size: [0.12, 0.025], colour: i % 2 ? [1, 0.86, 0.45] : [1, 0.25, 0.12], drag: 1.4 }); }
    say('breaks', { p: c.clone() });
  }

  // ===================================================================================== what he is after
  /** What he means to strike now: whoever he is against, nearest; for a tamed one with none, where he was sent. */
  function target() {
    if (role !== 'wild' && phase === 'ally' && stance !== 'attack') return guardTarget();
    const e = role === 'wild' ? (prey && prey.alive && entities.hostile(me, prey) ? prey : entities.nearest(me, 140)) : entities.list.find((other) => other.adaptation && entities.hostile(me, other) && me.pos.distanceToSquared(other.pos) < 140 ** 2) ?? entities.list.find((other) => other.boss && entities.hostile(me, other) && me.pos.distanceToSquared(other.pos) < 140 ** 2) ?? entities.nearest(me, 140);
    if (e) return { p: e.pos, e, v: e === player ? walker.vel : null };
    if (order && realClock - order.at > 9) order = null;
    if (order) return { p: order.p, e: null };
    return null;
  }

  /**
   * Set to guard or to follow: following, nothing (he keeps at their side); guarding, the place between them and the
   * nearest that threatens them, or the line of a shot being drawn at something (`entities.guardLine`), and whatever
   * comes within reach of them there.
   */
  const guardAt = V();
  function guardTarget() {
    if (stance === 'follow') return null;
    const threat = entities.list.find((o) => o.boss && entities.hostile(me, o)) ?? entities.nearest(me, 60, walker.feet);
    if (!threat) return null;
    const line = entities.guardLine;
    if (line) {
      // (the nearest point of the line to him, not too near either end of it)
      const ab = tmp3.copy(line.b).sub(line.a), t = clamp(guardAt.copy(me.pos).sub(line.a).dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0.18, 0.6);
      guardAt.copy(line.a).addScaledVector(ab, t).setY(ground(guardAt.x, guardAt.z));
      return { p: guardAt, e: null, guard: threat };
    }
    const dx = threat.pos.x - walker.feet.x, dz = threat.pos.z - walker.feet.z, d = Math.hypot(dx, dz) || 1;
    // (what comes close to them is struck)
    if (d < 6.5) return { p: threat.pos, e: threat, v: null, guard: threat };
    guardAt.set(walker.feet.x + (dx / d) * Math.min(4.2, d * 0.45), 0, walker.feet.z + (dz / d) * Math.min(4.2, d * 0.45));
    guardAt.y = ground(guardAt.x, guardAt.z);
    return { p: guardAt, e: null, guard: threat };
  }

  /** Untamed, he is after whoever living is nearest: and goes on being, until another has been a good deal nearer for a while. */
  function choose(dt) {
    if (role !== 'wild') return;
    const near = entities.nearest(me, 140);
    if (!prey || !prey.alive || !entities.hostile(me, prey)) { prey = near; preyOther = 0; return; }
    if (!near || near === prey) { preyOther = 0; return; }
    preyOther = Math.hypot(near.pos.x - me.pos.x, near.pos.z - me.pos.z) < 0.8 * Math.hypot(prey.pos.x - me.pos.x, prey.pos.z - me.pos.z) ? preyOther + dt : 0;
    if (preyOther > 1.5) { prey = near; preyOther = 0; }
  }
  let arsenalT = 0;
  /** What he knows of it all, now: whoever he is after, what they are doing, and what is in the air toward him. */
  function senses(dt) {
    const s = sense, T = target(), { blast, purple, atomic, cleave } = other;
    s.any = Boolean(T?.e); s.hurt = 1 - life / LIFE; s.learned = adapt.turns; s.slash = adapt.level('slash'); s.armOff = armOff; s.busy = Boolean(act) || Boolean(air2); s.tamed = !wild;
    s.threat = null; s.threatLevel = 0; s.threatIn = 9; s.casting = s.fleeing = false;
    s.nearOwn = !wild && Math.hypot(walker.feet.x - (T?.p.x ?? me.pos.x), walker.feet.z - (T?.p.z ?? me.pos.z)) < 8;
    s.inStorm = wild && stormAround(); s.shrine = Math.max(adapt.level('shrine'), adapt.level('court'));
    // (whether what is built stands near enough to be torn out and thrown: looked for now and then)
    arsenalT -= dt;
    if (arsenalT <= 0) { arsenalT = 0.5; s.arsenal = Boolean(wild && ruin?.someNear?.(me.pos, 9)); }
    if (!T) return;
    s.player = T.e === player; s.general = Boolean(T.e?.adaptation);
    s.tx = T.p.x - me.pos.x; s.tz = T.p.z - me.pos.z; s.vx = T.v?.x ?? 0; s.vz = T.v?.z ?? 0;
    s.dist = Math.hypot(s.tx, s.tz); s.up = T.p.y - ground(T.p.x, T.p.z); s.face = Math.abs(wrap(Math.atan2(s.tx, s.tz) - yaw)); s.flying = s.player && walker.flying;
    s.fleeing = (s.tx * s.vx + s.tz * s.vz) / (s.dist || 1) > 1.8;
    // (whether a wall stands between: looked for now and then)
    lookFor -= dt;
    if (lookFor <= 0) { lookFor = 0.4; const far = s.dist; s.hidden = Boolean(ruin && far > 2 && far < 12 && (() => { const h = ruin.ray(tmp3.set(me.pos.x, me.pos.y + 2.6, me.pos.z), V(s.tx / far, (T.p.y + 1.2 - me.pos.y - 2.6) / far, s.tz / far).normalize(), far); return h !== null && h < far - 1; })()); }
    if (!wild) return;
    const c = mine?.cast;
    // (what is thrown at him he sees coming whoever he is after; what is being made, only from whoever he is after)
    s.casting = s.player && Boolean(c?.holding && c.charge > 0.25 || c?.pour || blast?.phase === 'gather' || purple?.phase === 'form' || atomic?.phase === 'gather' || cleave?.phase === 'draw');
    if (!mine) return;
    // (the bolt that would come soonest to him, if it goes on as it goes)
    const lvF = adapt.level('fire');
    for (const b of mine.bolts) {
      const rx = me.pos.x - b.p.x, ry = me.pos.y + 3 - b.p.y, rz = me.pos.z - b.p.z, vv = b.v.lengthSq(), at = (rx * b.v.x + ry * b.v.y + rz * b.v.z) / (vv || 1);
      if (at <= 0 || at >= s.threatIn || b.life > 3) continue;
      if (Math.hypot(rx - b.v.x * at, rz - b.v.z * at) > 2.2 || Math.abs(ry - b.v.y * at) > 4) continue;
      // (from his skin, not from the middle of him)
      s.threat = b; s.threatIn = Math.max(0, at - 1.4 / Math.sqrt(vv)); s.threatLevel = lvF;
    }
    const lvW = adapt.level('wind');
    for (const b of mine.gusts) {
      const rx = me.pos.x - b.x, rz = me.pos.z - b.z, along = rx * b.dx + rz * b.dz;
      if (along <= 0 || along / b.speed >= s.threatIn || Math.abs(rx * b.dz - rz * b.dx) > b.wide) continue;
      s.threat = b; s.threatIn = along / b.speed; s.threatLevel = lvW;
    }
  }

  // What he sees of the spells: each read off as it goes; what he has learned of each changes what he does about it.
  function watchSpells(dt, heldDt = 0) {
    const { blast, hole, twister, purple, atomic, cleave, time } = other;
    // (the wall of a domain between him and it: nothing of it reaches him)
    const walled = (p) => Boolean(entities.between?.(p, me.pos));
    // an explosion going off: a blast, and fire
    if (blast && blast.phase === 'boom' && watch.boomWas !== 'boom' && !walled(blast.centre)) {
      const d = reachOf(me, blast.centre);
      if (d < 18) { const k = 1 - Math.max(0, d) / 18; takes({ kind: 'blast', amount: 560 * k, dir: tmp3.set(me.pos.x - blast.centre.x, 0, me.pos.z - blast.centre.z).normalize(), push: 20 * k }); takes({ kind: 'fire', amount: 120 * k }); status.burning = 40 * k; }
    }
    watch.boomWas = blast?.phase ?? 'idle';
    // a singularity: it draws him in and grinds him while it is open; its going off throws him
    if (hole && hole.phase === 'open' && !walled(hole.centre)) {
      const d = reachOf(me, hole.centre), reach2 = hole.reach + 4;
      if (d < reach2) {
        const k = 1 - Math.max(0, d) / reach2, r = adapt.resist('gravity');
        takes({ kind: 'gravity', amount: 55 * k * dt });
        tmp3.set(hole.centre.x - me.pos.x, 0, hole.centre.z - me.pos.z).normalize();
        vel.addScaledVector(tmp3, 30 * k * r * dt);
      }
    }
    if (hole && hole.phase === 'burst' && watch.holeWas !== 'burst' && !walled(hole.centre)) { const d = reachOf(me, hole.centre); if (d < 22) takes({ kind: 'gravity', amount: 300 * (1 - Math.max(0, d) / 22), dir: tmp3.set(me.pos.x - hole.centre.x, 0, me.pos.z - hole.centre.z).normalize(), push: 18 }); }
    watch.holeWas = hole?.phase ?? 'idle';
    // a whirlwind: it tears at him and drives him round
    if (twister && twister.down) {
      const d = Math.hypot(twister.base.x - me.pos.x, twister.base.z - me.pos.z);
      if (d < 11 && !walled(twister.base)) {
        const k = 1 - d / 11, r = adapt.resist('wind');
        takes({ kind: 'wind', amount: 50 * k * dt });
        if (twister.fire > 0.3) takes({ kind: 'fire', amount: 40 * k * dt });
        tmp3.set(-(twister.base.z - me.pos.z), 0, twister.base.x - me.pos.x).normalize();
        vel.addScaledVector(tmp3, 22 * k * r * dt);
        watch.twistT += dt * k;
        if (r > 0.3 && watch.twistT > 1.6 && !air2) { watch.twistT = 0; leapTo(tmp3.copy(me.pos).add(V(rnd(9), 0, rnd(9))), 1.1, 'thrown'); }
      }
    }
    // the Void Lance: what it passes through is not there; he is, less of him
    const lanceWasFlying = watch.purpleWas === 'fly';
    if (purple && (purple.phase === 'fly' || (lanceWasFlying && purple.phase === 'fade'))) {
      const c = purple.centre;
      if (lanceWasFlying) watch.purpleV.copy(c).sub(watch.purpleP).divideScalar(Math.max(dt, 1e-3));
      else { watch.purpleHit = false; watch.purpleSeen = false; watch.purpleV.set(0, 0, 0); }
      if (!watch.purpleHit) {
        const distance = lanceWasFlying ? segReachOf(me, watch.purpleP, c) : reachOf(me, c);
        if (distance < purple.radius + 0.4 && !walled(c)) {
          watch.purpleHit = true;
          takes({ kind: 'void', amount: 1000, dir: watch.purpleV.clone().setY(0).normalize(), push: 10 });
        }
      }
      watch.purpleP.copy(c);
    }
    watch.purpleWas = purple?.phase ?? 'idle';
    // Nova Within: the dome reaches him as it widens
    if (atomic && atomic.phase === 'boom') {
      if (watch.atomicWas !== 'boom') watch.atomicHit = false;
      const d = Math.hypot(me.pos.x - atomic.centre.x, me.pos.z - atomic.centre.z);
      if (!watch.atomicHit && atomic.shockR > d && d < (atomic.range > 0.5 ? 95 : 46) + 4 && !walled(atomic.centre)) { watch.atomicHit = true; takes({ kind: 'nova', amount: atomic.range > 0.5 ? 2900 : 1650, dir: tmp3.set(me.pos.x - atomic.centre.x, 0, me.pos.z - atomic.centre.z).normalize(), push: 26 }); burn = Math.min(1, burn + 0.6); }
    }
    watch.atomicWas = atomic?.phase ?? 'idle';
    // the Cleave: the sheet it cut along, if it passed through him
    const cut = cleave?.lastCut;
    if (cut && cut.id !== watch.cutSeen) {
      watch.cutSeen = cut.id;
      // (his body a capsule: the sheet passes through it if the line between its two ends' middles crosses the sheet, or
      // either end's middle is nearer the sheet than he is round; a sheet standing upright as readily as one lying flat)
      const n = cut.n, R2 = me.radius ?? 0, sa = n.dot(tmp.copy(me.pos).setY(me.pos.y + R2).sub(cut.eye)), sb = n.dot(tmp.copy(me.pos).setY(me.pos.y + me.height - R2).sub(cut.eye));
      const mid = tmp2.copy(me.pos).setY(me.pos.y + me.height * 0.5).sub(cut.eye), along = mid.length(), ang = Math.atan2(mid.dot(cut.e2), mid.dot(cut.e1)), wide = 0.12 + Math.asin(Math.min(1, (R2 + me.height * 0.5 * Math.sqrt(Math.max(0, 1 - n.y * n.y))) / Math.max(along, 1e-3)));
      // (the Shrine's own Cleaves, red, are its storm as much as its cuts are: he learns them as the Shrine)
      const storm = cut.red && stormAround(), hurt = storm ? { kind: 'slash', phenomenon: 'shrine', amount: STORM_CLEAVE, at: cut.eye } : { kind: 'slash', amount: 480 };
      // (and it cuts him apart, so far as he has not learned it; already in pieces, it cuts what of him lies in its way: pmar's 2640aa9)
      if ((sa * sb <= 0 || Math.min(Math.abs(sa), Math.abs(sb)) <= R2) && along < cut.reach + R2 && ang > -wide && ang < cut.theta + wide && !walled(cut.eye)) { if (!sunder(cut, hurt, storm ? 'shrine' : 'slash')) takes(hurt); }
      else if (sundered.on && !walled(cut.eye)) sunder(cut, hurt, storm ? 'shrine' : 'slash');
    }
    // time stopped: he is shown it the whole while it holds him
    if (heldDt > 0) takes({ kind: 'time', amount: 32 * heldDt });
    // fire under his feet, if he has not learned to put it out
    if (fire && adapt.level('fire') < 2 && fire.near(me.pos.x, me.pos.z, 1.6) > 0) takes({ kind: 'fire', amount: 24 * dt });
    if (fire && adapt.level('fire') >= 2) fire.quench(me.pos.x, me.pos.z, 2.2);
    if (status.burning > 0) takes({ kind: 'fire', amount: status.burning * dt * 0.5 });
  }

  // What he does about what he sees coming, once he knows it.
  function react() {
    const { blast, hole, twister, purple } = other;
    // the Void Lance on its way to him: first he gets out of its way; then he cuts it in two
    if (purple && purple.phase === 'fly' && !watch.purpleSeen && watch.purpleV.lengthSq() > 4) {
      const lv = adapt.level('void'), rel = tmp.copy(me.pos).setY(me.pos.y + 2.5).sub(watch.purpleP), v = watch.purpleV, sp = v.length(), tHit = rel.dot(v) / (sp * sp);
      if (lv > 0 && tHit > 0 && tHit < 1.2) {
        const miss = rel.clone().addScaledVector(v, -tHit).length();
        if (miss < purple.radius + 2.5) {
          watch.purpleSeen = true;
          if (lv >= 3 && tHit < 0.6) { begin('parry', { on: () => { if (purple.phase === 'fly' && watch.purpleP.distanceTo(blade1) < purple.radius + 3) { purple.clear(); impact(watch.purpleP, 1); say('parried', { p: watch.purpleP.clone() }); burstAt(V(watch.purpleP.x, ground(watch.purpleP.x, watch.purpleP.z), watch.purpleP.z), 0.6); } } }); faceTo(watch.purpleP); return true; }
          const side = Math.sign(left(V()).dot(v.clone().normalize().cross(V(0, 1, 0)))) || 1;
          begin('dodge', { side: -side });
          return true;
        }
      }
    }
    // a singularity, once he has learned it: he cuts it shut; a whirlwind, once he has learned it all, likewise
    if (hole && hole.phase === 'open' && adapt.level('gravity') >= 3 && reachOf(me, hole.centre) < 7 && coolOf.parry <= 0) { coolOf.parry = 2; faceTo(hole.centre); begin('parry', { on: () => { if (hole.phase === 'open') { hole.release(); say('parried', { p: hole.centre.clone() }); } } }); return true; }
    if (twister && twister.down && adapt.level('wind') >= 4 && Math.hypot(twister.base.x - me.pos.x, twister.base.z - me.pos.z) < 7 && coolOf.parry <= 0) { coolOf.parry = 2; faceTo(twister.base); begin('parry', { on: () => { if (twister.down) { twister.release(); say('parried', { p: twister.base.clone() }); } } }); return true; }
    // an explosion being gathered where he stands: once he knows it, he is not there when it goes
    if (blast && blast.phase === 'gather' && adapt.level('blast') >= 1 && Math.hypot(blast.centre.x - me.pos.x, blast.centre.z - me.pos.z) < 18) {
      avoid.set(me.pos.x - blast.centre.x, 0, me.pos.z - blast.centre.z).normalize();
      if (blast.charge > 0.5 && coolOf.leap <= 0 && !air2) { coolOf.leap = 2; leapTo(tmp3.copy(me.pos).addScaledVector(avoid, 22), 0.9); return true; }
    } else avoid.set(0, 0, 0);
    return false;
  }
  const avoid = V();
  function faceTo(p) { yaw = Math.atan2(p.x - me.pos.x, p.z - me.pos.z); }

  /** What to do next: he is still for most of it. */
  function think(dt) {
    // (what he has learned all of, he walks through, and strikes it aside as he goes)
    if (sense.threat && sense.threatLevel >= 4 && sense.threatIn < 0.18 && sense.threat.p) aside(sense.threat);
    if (!act && breakShrine()) return;
    const T = target();
    if (act) {
      // (gone out of its reach before he has committed himself: he lets his arm down)
      if (T && !air2 && mind.aborts(act.kind, act.t / act.dur, sense.dist)) { dropSlab(); letGo(); act = null; mind.plantFor(0.45); }
      mind.update(dt, sense);
      return;
    }
    if (T && wild && react()) return;
    const o = mind.update(dt, sense);
    if (!T) return;
    if (T.e === null) {
      const dist = sense.dist, dx = sense.tx, dz = sense.tz;
      // (guarding: he goes to his place between them and it, by a leap if it is far, and strikes nothing there)
      if (T.guard) { if (dist > LEAPS && coolOf.leap <= 0) { coolOf.leap = 3; leapTo(V(T.p.x, 0, T.p.z), clamp(dist / 20, 0.7, 1.3)); } return; }
      // (tamed, sent somewhere: he goes, and strikes there)
      if (dist > LEAPS && coolOf.leap <= 0) { coolOf.leap = 3; leapTo(V(T.p.x - dx / dist * 3, 0, T.p.z - dz / dist * 3), clamp(dist / 20, 0.7, 1.3)); return; }
      if (dist > NEAR + BURST.least && coolOf.burst <= 0 && sense.face < 0.6) { begin('burst'); return; }
      if (dist < 6 && sense.face < 0.5) { begin(Math.random() < 0.5 ? 'chop' : 'stomp'); order = null; }
      return;
    }
    if (sense.general && mind.ready && duel(T)) return;
    if (o) obey(o, T);
  }
  /** How far a burst would carry him, and which way (`burstWay`): to where they will be in so long, as near as he comes; not up a bank nor over the edge of anything. */
  const burstWay = V();
  function burstTo(T2) {
    const T = target();
    if (T) burstWay.set(T.p.x + (T.v?.x ?? 0) * T2 - me.pos.x, 0, T.p.z + (T.v?.z ?? 0) * T2 - me.pos.z); else fwd(burstWay).multiplyScalar(8);
    const d2 = burstWay.length() || 1, far = clamp(d2 - NEAR, 0, BURST.far);
    burstWay.divideScalar(d2);
    for (let s = 1; s <= far; s++) {
      const x = me.pos.x + burstWay.x * s, z = me.pos.z + burstWay.z * s;
      if (Math.abs(ground(x, z) - ground(x - burstWay.x, z - burstWay.z)) > 2.6 || Math.hypot(x - world.home[0], z - world.home[1]) > world.edge - 2) return s - 1;
    }
    return far;
  }
  function obey(o, T) {
    // (nowhere to go that way: over it, or on as he was)
    if (o.move === 'burst' && burstTo(BURST.coil + BURST.takes) < 2) {
      if (coolOf.leap > 0 || sense.nearOwn) return;
      o.move = 'leap';
    }
    if (o.move === 'leap') {
      const { dist, tx, tz, up } = sense, T2 = clamp(dist / 22, 0.75, 1.5), lead = Math.min(0.42 + T2, 12 / (Math.hypot(sense.vx, sense.vz) || 1));
      if (up > 3.5) leapTo(V(T.p.x, T.p.y, T.p.z), 0.75 + up * 0.03);
      else leapTo(V(T.p.x + sense.vx * lead - tx / dist * 2.6, T.p.y, T.p.z + sense.vz * lead - tz / dist * 2.6), T2);
    } else if (o.move === 'dodge') begin('dodge', { side: o.side });
    else begin(o.move, { second: o.second, t: o.drawn, was: o.drawn });
  }
  /** What he does about another of him: he reads what it is about to do, and strikes it as it has learned least. */
  function duel(T) {
    const { dist, face } = sense;
    if (dist >= 8 || face >= 0.65) return false;
    const read = T.e.windingUp;
    if (read && adapt.level(read) >= 1 && coolOf.dodge <= 0) { coolOf.dodge = 4.5; begin('dodge', { side: Math.random() < 0.5 ? -1 : 1 }); return true; }
    if (last === 'stomp' && dist < 5 && coolOf.leap <= 0) {
      const side = role === 'ally' ? 1 : -1;
      leapTo(V(T.p.x + Math.cos(yaw) * side * 4, T.p.y, T.p.z - Math.sin(yaw) * side * 4), 0.65);
      return true;
    }
    const guard = T.e.adaptation;
    if (adapt.level('slash') >= 4 && coolOf.cut <= 0) { coolOf.cut = 20; begin('worldcut'); return true; }
    if (dist < 4.8 && guard.level('impact') > guard.level('slash') && last !== 'chop') { begin('chop'); return true; }
    if (dist < 5.5 && guard.level('slash') > guard.level('impact') && last !== 'stomp') { begin('stomp'); return true; }
    return false;
  }

  // ===================================================================================== how he goes
  function move(dt) {
    steerT -= dt;
    // (another as solid as he is: they do not stand in one another)
    for (const o of entities.list) {
      if (o === me || !o.solid || !o.alive || o.faction === 'debris') continue;
      const dx = me.pos.x - o.pos.x, dz = me.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = me.radius + o.radius;
      if (d < min && d > 1e-3) { me.pos.x += (dx / d) * (min - d) * 0.5; me.pos.z += (dz / d) * (min - d) * 0.5; }
    }
    const T = target();
    let wantSp = 0;
    want.set(0, 0, 0);
    const busy = Boolean(act);
    if (T && !busy && phase !== 'fall' && phase !== 'depart') {
      const dx = T.p.x - me.pos.x, dz = T.p.z - me.pos.z, dist = Math.hypot(dx, dz);
      const reach2 = T.e ? 3.6 : 4.5;
      if (phase === 'ally' && !order && !T.e && !T.guard) wantSp = 0;
      else if (dist > reach2) {
        // (he walks; he never runs. What he is not let walk by, his mind says: he reads them, is planted, is mended)
        steer(T.p, want);
        if (avoid.lengthSq() > 0.5) want.add(avoid.clone().multiplyScalar(1.4)).normalize();
        // (in the Shrine's storm, once he has learned something of it, he does not stand and look: he leans into it and walks on through, the faster the more of it he has)
        const march = sense.inStorm && sense.shrine >= 1;
        wantSp = mind.walks || !T.e || (march && mind.state === 'read') ? WALK * status.pace * (march ? 1 + 0.15 * Math.min(3, sense.shrine) : 1) : 0;
      }
      // (guarding, arrived: he turns to what threatens them and crosses his arms)
      if (T.guard && !T.e && dist <= reach2 && !busy) { yaw += wrap(Math.atan2(T.guard.pos.x - me.pos.x, T.guard.pos.z - me.pos.z) - yaw) * Math.min(1, dt * 4); if (dt > 0) begin('guard'); }
      // he faces what he is after (or the way he goes, when it is not in front of him)
      const goal = T.guard && !T.e ? Math.atan2(T.guard.pos.x - me.pos.x, T.guard.pos.z - me.pos.z) : Math.atan2(dx, dz), facing = want.lengthSq() > 0.01 && Math.abs(wrap(Math.atan2(want.x, want.z) - goal)) > 0.6 ? Math.atan2(want.x, want.z) : goal;
      yaw += wrap((wantSp > 0 ? facing : goal) - yaw) * Math.min(1, dt * (mind.mending ? 0.8 : 2.4));
    } else if (act && T && (act.t / act.dur) < (ACTS[act.kind]?.track ?? 0)) {
      // (until the moment he commits to it, he turns after whoever he is striking at)
      yaw += wrap(Math.atan2(T.p.x - me.pos.x, T.p.z - me.pos.z) - yaw) * Math.min(1, dt * 4.5);
    }
    // tamed, with nothing to do: at their side, a little behind, facing the way they face
    if (phase === 'ally' && !order && (stance === 'follow' || (stance === 'guard' && !T) || !entities.nearest(me, 140))) {
      const side = tmp3.set(walker.feet.x - Math.sin(walker.yaw) * 4.5 + Math.cos(walker.yaw) * 4.2, 0, walker.feet.z - Math.cos(walker.yaw) * 4.5 - Math.sin(walker.yaw) * 4.2);
      const d = Math.hypot(side.x - me.pos.x, side.z - me.pos.z);
      if (d > 22 && coolOf.leap <= 0 && !act) { leapTo(V(side.x, 0, side.z), clamp(d / 22, 0.7, 1.3)); coolOf.leap = 2.5; }
      else if (d > 1.5) { steer(side, want); wantSp = clamp(d * 0.9, 0, d < 4 ? WALK : 4.6); }
      const face = d > 3 ? Math.atan2(side.x - me.pos.x, side.z - me.pos.z) : walker.yaw;
      if (!act) yaw += wrap(face - yaw) * Math.min(1, dt * 3);
    }
    // heavy: he gathers speed slowly and loses it slowly; drawn on by his feet, not slid
    const k = 1 - Math.exp(-dt * (wantSp > Math.hypot(vel.x, vel.z) ? 2.6 : 4));
    vel.x += (want.x * wantSp - vel.x) * k; vel.z += (want.z * wantSp - vel.z) * k;
    if (air2) {
      // over the ground in a leap: the arc of it, from where he left to where he lands
      if (air2.wait > 0) { air2.wait -= dt; vel.multiplyScalar(Math.exp(-dt * 8)); }
      else {
        const was2 = air2.t;
        air2.t += dt;
        const u = Math.min(1, air2.t / air2.T);
        me.pos.x = lerp(air2.from.x, air2.to.x, u); me.pos.z = lerp(air2.from.z, air2.to.z, u);
        rootY = lerp(air2.from.y, air2.to.y, u) + (air2.top - Math.max(air2.from.y, air2.to.y)) * 4 * u * (1 - u);
        if (was2 === 0) { say('jump', { p: me.pos }); burstAt(V(me.pos.x, ground(me.pos.x, me.pos.z), me.pos.z), 0.25); }
        if (u >= 1) land();
        vel.set(0, 0, 0);
        return;
      }
    }
    if (slide.on) {
      // (a burst: the most of it at once)
      slide.t = Math.min(1, slide.t + dt / BURST.takes);
      const u = 1 - (1 - slide.t) ** 2.4, x = lerp(slide.from.x, slide.to.x, u), z = lerp(slide.from.z, slide.to.z, u);
      vel.set((x - me.pos.x) / Math.max(dt, 1e-4), 0, (z - me.pos.z) / Math.max(dt, 1e-4));
      if (Math.random() < 40 * dt) fx.spawn({ kind: 2, x: me.pos.x + rnd(0.6), y: me.pos.y + 0.3, z: me.pos.z + rnd(0.6), vy: 0.6, life: 1, size: [0.7, 2.2], colour: [0.5, 0.44, 0.36], alpha: 0.26, drag: 1.6 });
    }
    me.pos.x += vel.x * dt; me.pos.z += vel.z * dt;
    if (slide.on) {
      smash(dt);
      if (slide.t >= 1) {
        slide.on = false; vel.set(0, 0, 0);
        const p = V(me.pos.x, ground(me.pos.x, me.pos.z), me.pos.z);
        say('plant', { p }); settle = 1; shake = Math.max(shake, 0.5 * Math.max(0.2, 1 - camera.position.distanceTo(p) / 45));
        U.uPush.value[0].set(p.x, p.z, 7, 2); pushT = 0;
      } else vel.clampLength(0, 12);
      return;
    }
    // (never off the meadow)
    const hx = me.pos.x - world.home[0], hz = me.pos.z - world.home[1], hd = Math.hypot(hx, hz);
    if (hd > world.edge - 1.5) { me.pos.x = world.home[0] + (hx / hd) * (world.edge - 1.5); me.pos.z = world.home[1] + (hz / hd) * (world.edge - 1.5); }
    smash(dt);
  }
  function land() {
    const p = V(air2.to.x, ground(air2.to.x, air2.to.z), air2.to.z), wet = world.ground(p.x, p.z) < world.water, big = act?.kind === 'thrown' ? 0.4 : 1;
    me.pos.copy(p); rootY = p.y;
    air2 = null;
    if (act) act.landed = act.t;
    for (const f of feet) { f.at.copy(me.pos).addScaledVector(left(V()), f.k * 0.15 * S); f.at.y = ground(f.at.x, f.at.z); f.t = 1; }
    ruinAt(p, 11 * big, 2.6 * big, 4.2 * big);
    if (act?.kind !== 'thrown') {
      strike('blow', p, 2.8 * big, 30 * big, 24, 9); strike('shock', p, 13 * big, 14 * big, 20, 9);
    }
    burstAt(p, big, wet);
    say('land', { p, big });
    impact(p, big);
  }

  // ===================================================================================== how he stands, a frame at a time
  const P = { at: V(), yaw: 0, hips: [0, 0, 0], hipTurn: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], upper: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], armL: null, armR: null, legL: null, legR: null };
  let breath = 0, lookYaw = 0, lookPitch = 0;
  /** His feet: each planted until his hips have gone far enough past it, then lifted and set down ahead. */
  function stepFeet(dt, run) {
    const L = left(V()), F = fwd(V()), sp = Math.hypot(vel.x, vel.z), dur = sp > 0.5 ? lerp(0.95, 0.5, smooth(sp, WALK, 6)) : 0.6;
    for (const f of feet) {
      const home = V(me.pos.x + L.x * f.k * 0.16 * S + vel.x * dur * 0.55, 0, me.pos.z + L.z * f.k * 0.16 * S + vel.z * dur * 0.55);
      home.y = ground(home.x, home.z);
      const other = feet.find((o) => o !== f);
      if (f.t >= 1) {
        const far = Math.hypot(f.at.x - home.x, f.at.z - home.z);
        if (far > 0.45 + 0.07 * sp && (other.t >= 1 || far > 2.6)) { f.from.copy(f.at); f.to.copy(home); f.t = 0; f.dur = dur; }
      } else {
        f.to.lerp(home, Math.min(1, dt * 6));
        f.t = Math.min(1, f.t + dt / f.dur);
        const u = ease(f.t);
        f.at.lerpVectors(f.from, f.to, u);
        f.at.y = lerp(f.from.y, f.to.y, u) + Math.sin(Math.PI * f.t) * (0.28 + 0.08 * sp) * (run ? 1.3 : 1);
        // (off his toes, and down on his heel)
        f.pitch = sp > 0.5 ? (f.t < 0.45 ? 30 * Math.sin(Math.PI * f.t / 0.45) : -20 * Math.sin(Math.PI * (f.t - 0.45) / 0.55)) : 0;
        if (f.t >= 1) { f.pitch = 0; footfall(f, sp); }
      }
    }
    gait += dt * sp / Math.max(0.5, 1.1 * S * 0.4);
    void F;
  }
  function footfall(f, sp) {
    f.at.y = ground(f.at.x, f.at.z);
    settle = Math.max(settle, 0.4 + 0.15 * sp);
    const near = Math.max(0, 1 - camera.position.distanceTo(f.at) / 45), wet = world.ground(f.at.x, f.at.z) < world.water;
    shake = Math.max(shake, (0.12 + 0.03 * sp) * near);
    say('step', { p: f.at.clone(), w: 0.6 + 0.06 * sp, wet });
    for (let i = 0; i < 6 + sp; i++) { const a = Math.random() * TAU; fx.spawn({ kind: 2, x: f.at.x + Math.cos(a) * 0.6, y: f.at.y + 0.2, z: f.at.z + Math.sin(a) * 0.6, vx: Math.cos(a) * (1.5 + 0.3 * sp), vy: 0.4 + 0.5 * Math.random(), vz: Math.sin(a) * (1.5 + 0.3 * sp), life: 1.3, size: [0.5, 1.8], colour: wet ? [0.85, 0.9, 1] : [0.6, 0.53, 0.43], alpha: 0.28, drag: 1.8 }); }
    U.uPush.value[0].set(f.at.x, f.at.z, 3 + 0.3 * sp, 1.6); pushT = 0;
  }
  function stand(dt, mode) {
    breath += dt;
    const b = Math.sin(breath * 1.6), sp = Math.hypot(vel.x, vel.z), run = smooth(sp, 3, 7);
    const fight = mode === 'fight' ? 1 : mode === 'ally' ? 0.55 : 0;
    // his stance: hunched, heavy, his chin down under the wheel; his arms hang, and the blade with them. He breathes, and
    // there is nothing else of him that moves but his head, after whoever he is looking at. (Walking, his weight goes down
    // on each foot as it lands, and his arms a little with it.)
    settle = Math.max(0, settle - dt * 2.6);
    const down = Math.sin(Math.min(1, settle) * Math.PI) * 0.045, go = Math.min(1, sp / WALK);
    P.hips = [0, -0.04 - 0.055 * fight - 0.03 * run - down + 0.005 * b, 0];
    P.hipTurn = [4 * run, 0, 0];
    P.spine = [6 + 6 * fight + 6 * run + 40 * down, 0, 0]; P.chest = [5 + 1.5 * b, 0, 0]; P.upper = [7 + 5 * fight + 3 * run, 0, 0];
    P.neck = [16 - 2 * fight - 6 * run, 0, 0]; P.head = [-12 - 5 * fight - 4 * run, 0, 0];
    const sw = Math.sin(gait * Math.PI) * 0.07 * go;
    P.armL = { at: [0.45, 0.85 + 0.004 * b, lerp(0.1, 0.14, fight) - sw], bend: [0.5, -0.2, -1] };
    P.armR = { at: [-0.45, 0.88 + 0.004 * b, lerp(0.12, 0.16, fight) + sw], bend: [-0.5, -0.2, -1] };
    P.liftR = 0; P.tuck = 0; P.kneel = 0; P.kneelAt = null;
    // his head turns after what he is looking at
    const T = target();
    const lookAt = mode === 'still' ? null : T ? T.p : null;
    if (lookAt) {
      const ly = wrap(Math.atan2(lookAt.x - me.pos.x, lookAt.z - me.pos.z) - yaw), lp = Math.atan2(lookAt.y + 1.2 - (me.pos.y + 5 * size), Math.hypot(lookAt.x - me.pos.x, lookAt.z - me.pos.z));
      lookYaw += (clamp(ly, -1.1, 1.1) - lookYaw) * Math.min(1, dt * 5); lookPitch += (clamp(-lp, -0.6, 0.7) - lookPitch) * Math.min(1, dt * 4);
    } else { lookYaw *= Math.exp(-dt * 2); lookPitch *= Math.exp(-dt * 2); }
    P.neck[1] += lookYaw * 26; P.head[1] += lookYaw * 24; P.upper[1] += lookYaw * 10; P.chest[1] += lookYaw * 6;
    P.neck[0] += lookPitch * 20; P.head[0] += lookPitch * 18;
  }
  function pose(dt, mode = 'fight') {
    if (!body) return;
    stand(dt, mode);
    if (act) actPose(P, act.t / act.dur);
    // (the void in him: his arms hung, his mouth to the sky, his weight going out from under him; all of him shaking, finely, and now and then a jerk)
    const lost = lostTo();
    if (lost > 0.02 && !air2) {
      const n = (f, s) => Math.sin(breath * f + s) * Math.sin(breath * f * 0.37 + s * 2.1), jerk = Math.max(0, Math.sin(breath * 1.9) * Math.sin(breath * 0.73 + 1) - 0.72) * 3.2, q = lost * lost, dead = act ? 0 : q;
      P.hips[1] -= 0.06 * dead; P.hips[0] += 0.012 * n(23, 0) * lost; P.hips[2] += 0.01 * n(19, 2) * lost;
      P.spine[0] += -8 * dead + 2 * n(31, 1) * lost; P.chest[0] += -7 * dead + 2 * n(37, 3) * lost; P.chest[2] += 5 * n(0.9, 4) * dead; P.upper[0] += -4 * dead + 9 * jerk * lost;
      P.neck[0] += -24 * dead + 4 * n(41, 5) * lost; P.neck[2] += 10 * n(0.7, 1) * dead; P.head[0] += -22 * dead + 5 * n(47, 6) * lost - 14 * jerk * lost; P.head[2] += 9 * n(1.1, 2) * dead + 5 * n(43, 7) * lost; P.head[1] += 12 * jerk * lost;
      if (!act) {
        P.armL.at = [lerp(P.armL.at[0], 0.36, q) + 0.012 * n(33, 1), lerp(P.armL.at[1], 0.74, q) + 0.01 * n(29, 4) + 0.16 * jerk * lost, lerp(P.armL.at[2], -0.02, q)];
        P.armR.at = [lerp(P.armR.at[0], -0.4, q) + 0.012 * n(35, 2), lerp(P.armR.at[1], 0.8, q) + 0.01 * n(27, 3), lerp(P.armR.at[2], 0.0, q)];
      }
    }
    // (a bolt struck aside as he walks: his blade up across him, and back)
    swat += dt;
    if (swat < 0.45 && (!act || act.kind === 'guard')) {
      const k = Math.sin(Math.PI * Math.min(1, swat / 0.45)), s2 = smooth(swat, 0.02, 0.2);
      P.armR = { at: [lerp(P.armR.at[0], lerp(0.3, -0.62, s2), k), lerp(P.armR.at[1], lerp(1.15, 1.45, s2), k), lerp(P.armR.at[2], 0.62, k)], bend: [-0.5, -0.9, 0] };
      P.chest[1] += 20 * k * (0.5 - s2);
    }
    // (the Shrine's storm about him: not learned, every cut rocks him a little; learned, he leans into it, his head up)
    if (sense.inStorm && mode === 'fight') {
      const lv = Math.min(3, sense.shrine);
      if (lv === 0) { const k = stormK * 6; P.spine[2] += rnd(k); P.neck[1] += rnd(k * 1.5); P.chest[0] -= k * 0.5 * Math.random(); }
      else { P.spine[0] += 8 * lv; P.chest[0] += 3 * lv; P.neck[0] -= 5 * lv; P.head[0] -= 3 * lv; }
    }
    if (mode === 'kneel' || P.kneel > 0) kneelPose(P, mode === 'kneel' ? 1 : P.kneel);
    const L = left(V()), F = fwd(V());
    if (slide.on) {
      // (one great stride of it: his left foot thrown out before him, his right driven from behind)
      const reach2 = 0.42 * S * Math.sin(Math.PI * Math.min(1, slide.t * 1.1));
      for (const f of feet) { f.at.copy(me.pos).addScaledVector(L, f.k * 0.15 * S).addScaledVector(F, f.k * reach2); f.at.y = ground(f.at.x, f.at.z) + (f.k > 0 ? 0.25 : 0) * (1 - slide.t); f.t = 1; f.pitch = f.k > 0 ? -14 : 30; if (slide.t >= 0.98) f.pitch = 0; }
    } else if (!air2) stepFeet(dt, Math.hypot(vel.x, vel.z) > 4);
    // the ground he stands on: between his feet, unless he is in the air
    const gy = air2 ? rootY : Math.min(feet[0].at.y, feet[1].at.y) * 0.65 + Math.max(feet[0].at.y, feet[1].at.y) * 0.35;
    if (!air2) rootY += (gy - rootY) * Math.min(1, dt * 14);
    me.pos.y = air2 ? rootY : ground(me.pos.x, me.pos.z);
    P.at.set(me.pos.x, (air2 ? rootY : rootY) + (emergeY ?? 0) + stumpY, me.pos.z); P.yaw = yaw;
    const ankle = (f, i) => {
      if (P.tuck && air2) return V(me.pos.x + L.x * f.k * 0.17 * S + F.x * (f.k > 0 ? 0.25 : -0.15) * S, rootY + (f.k > 0 ? 0.48 : 0.38) * S, me.pos.z + L.z * f.k * 0.17 * S + F.z * (f.k > 0 ? 0.25 : -0.15) * S);
      const a = f.at.clone();
      if (air2) { a.set(me.pos.x + L.x * f.k * 0.16 * S, rootY + 0.12 * S, me.pos.z + L.z * f.k * 0.16 * S); }
      if (i === 1 && P.liftR) a.addScaledVector(F, 0.5 * P.liftR).y += 1.6 * P.liftR;
      a.y += 0.095 * S + (emergeY ?? 0) + stumpY;
      return a;
    };
    P.legL = { at: ankle(feet[0], 0), bend: [0.12, 0, 1], pitch: P.tuck ? 30 : feet[0].pitch };
    P.legR = { at: ankle(feet[1], 1), bend: [-0.12, 0, 1], pitch: P.tuck ? 30 : feet[1].pitch };
    if (P.kneelAt) { P.legR.at = P.kneelAt; P.legR.pitch = 55; }
    body.pose(P);
    body.blade(blade0, blade1); body.on('LHand', V(1.08, 1.53, -0.03), fistL); body.on('RHand', V(-1.08, 1.53, -0.03), fistR);
  }
  // (down on his right knee, his left foot planted before him, his blade driven into the ground, his head bowed)
  function kneelPose(P2, k) {
    const L = left(V()), F = fwd(V());
    P2.hips[1] -= 0.42 * k; P2.spine[0] += 18 * k; P2.upper[0] += 6 * k; P2.neck[0] += 16 * k; P2.head[0] += 12 * k;
    if (k > 0.3) {
      const knee = me.pos.clone().addScaledVector(L, -0.16 * S).addScaledVector(F, -0.42 * S); knee.y = ground(knee.x, knee.z) + 0.12 * S;
      P2.kneelAt = knee;
      feet[0].at.copy(me.pos).addScaledVector(L, 0.17 * S).addScaledVector(F, 0.3 * S); feet[0].at.y = ground(feet[0].at.x, feet[0].at.z);
    }
    P2.armR = { at: [lerp(P2.armR.at[0], -0.28, k), lerp(P2.armR.at[1], 0.62, k), lerp(P2.armR.at[2], 0.62, k)], bend: [-0.6, -0.5, -0.4] };
    P2.armL = { at: [lerp(P2.armL.at[0], 0.24, k), lerp(P2.armL.at[1], 0.72, k), lerp(P2.armL.at[2], 0.4, k)], bend: [0.5, -0.4, -0.6] };
  }
  let emergeY = 0;

  // ===================================================================================== the wheel, and how he looks
  function dress(dt) {
    if (!body) return;
    // he grows as he adapts: each turn of the wheel a little more of him, and it shows as he swells to it (pmar's GROWS):
    // all that is measured by him (his height and girth as he is struck, his stride, his reach) is measured anew
    { const want3 = Math.min(GROWN, 1 + GROWS * adapt.turns), was = size; size += (want3 - size) * Math.min(1, dt * 3.5); if (Math.abs(want3 - size) < 1e-4) size = want3;
      if (size !== was) { S = SCALE * size; body.size = size; me.height = 1.95 * S; me.radius = 1.25 * size; } }
    closeStains(dt); closeWounds(dt);
    const o = body.own;
    hit = Math.max(0, hit - dt * 5); if (!mending) heal = Math.max(0, heal - dt * 0.7);
    if (phase === 'fight' || phase === 'ally') { burn = Math.max(0, burn - dt * 0.006); rime = Math.max(0, rime - dt * 0.05 * (1 + adapt.level('cold'))); }
    adaptBand -= dt * FRONT_SPEED; adaptPow = Math.max(0, adaptPow - dt * (mending ? 0.55 : 0.9));
    showBroken(dt);
    o.uHit.value = hit; o.uBurn.value = burn; o.uRime.value = rime; o.uWound.value = wound; o.uHeal.value = heal;
    o.uAdapt.value.set(adaptBand, adaptPow); o.uEmerge.value.set(emerge, 0.9 * S * 0.5, 0); o.uInk.value = inkK; o.uGone.value = gone;
    o.uGlow.value = glow + 0.8 * (act?.kind === 'worldcut' ? smooth(act.t / act.dur, 0.1, 0.55) * 3 : 0) + 0.6 * adaptPow;
    // (the blade alight as he draws it back, and through the cut; and, the more he has learned, the paler and colder)
    if (act?.kind === 'burst') o.uGlow.value += 1.6 * smooth(act.t, BURST.coil, act.dur);
    if (act && (act.kind === 'swing' || act.kind === 'chop')) o.uGlow.value += 1.6 * smooth(act.t / act.dur, 0.05, 0.38) * (1 - smooth(act.t / act.dur, 0.6, 0.85));
    { const k = Math.min(1, adapt.turns / 10); o.uGlowCol.value.setRGB(1 - 0.22 * k, 0.86 - 0.02 * k, 0.55 + 0.5 * k); }
    o.uLoyal.value = wild ? 0 : 1;
    // the wheel: over his head, a little behind it, lagging his movements; turning a notch at a time, overshooting and settling
    const w = body.wheelPivot, head = body.at('HeadEnd', tmp3);
    const want2 = tmp.set(head.x - Math.sin(yaw) * 0.25 * size, head.y + (1.05 + 0.06 * Math.sin(breath * 1.3)) * size, head.z - Math.cos(yaw) * 0.25 * size);
    // (while he is still under the shadow, or going back into it, the wheel stands over it where his head will be, or was)
    if (emergeY < -0.01) want2.y = Math.max(want2.y, me.pos.y + body.tall + (1.05 + 0.06 * Math.sin(breath * 1.3)) * size);
    if (wheelShown < 0.01) w.position.copy(want2); else w.position.lerp(want2, Math.min(1, dt * 9));
    if (notch > 0) { notch -= dt; if (notch <= 0) { wheelWant += TAU / 8; haloT = Math.min(haloT, 0.02); say('notch', { p: me.pos }); } }
    // (knocked back half a notch: when it has swung back, it is taken up again)
    if (recoilT > 0) { recoilT -= dt; if (recoilT <= 0) wheelWant += TAU / 16; }
    const acc = 260 * (wheelWant - wheelAngle) - 16 * wheelSpin;
    wheelSpin += acc * dt; wheelAngle += wheelSpin * dt;
    wheelLow = Math.min(wheelLow, wheelSpin);
    // (it trembles as it takes a thing apart; the less, the more different things strike him one after another: it cannot read them. Knocked out of it, it shudders)
    const tremble = (analysing ? Math.sin(performance.now() * 0.09) * 0.012 * (0.4 + Math.min(1, (analysing.t ?? 0) / analysing.dur)) * (1 - 0.2 * Math.min(4, mind.chain)) : 0) + Math.sin(performance.now() * 0.15) * 0.05 * joltK;
    joltK = Math.max(0, joltK - dt * 2);
    if (analysing) analysing.t = (analysing.t ?? 0) + dt;
    w.rotation.set(0.17 + 0.05 * Math.sin(breath * 0.7), yaw, 0.03 * Math.sin(breath * 0.9), 'YXZ');
    body.wheel.rotation.y = wheelAngle + tremble;
    body.wheel.scale.setScalar(Math.max(0.001, wheelShown) * size);
    const wo = body.wheelOwn;
    wo.uAdapt.value.set(0.5, adaptPow * 1.5 + (analysing ? 0.25 + 0.25 * Math.sin(performance.now() * 0.02) : 0) + 1.2 * joltK);
    wo.uInk.value = Math.max(0, 1 - wheelShown * 1.4) + (phase === 'fall' && t > 4 ? 0 : 0);
    wo.uGone.value = phase === 'fall' ? clamp((t - 4.2) / 2.5, 0, 1) : phase === 'depart' || phase === 'dismiss' ? gone : 0;
    // (the ring that goes out from it as it turns)
    haloT += dt;
    halo.visible = haloT < 1.2;
    if (halo.visible) { halo.position.copy(w.position); const s = 1.2 + haloT * 16; halo.scale.set(s, s, 1); halo.material.uniforms.uPower.value = (1 - haloT / 1.2) ** 2 * 0.9; }
    // (gold as it turns; red-white as it is knocked out of it)
    { const k = Math.min(1, joltK * 1.6); halo.material.uniforms.uCol.value.setRGB(1, lerp(0.85, 0.3, k), lerp(0.55, 0.2, k)); }
  }

  /** How broken he is, a frame at a time: and the repair coming down him. */
  function showBroken(dt) {
    const o = body.own;
    if (mending) {
      const b1 = Math.min(burnLess, dt * Math.max(0.3, burnLess * 3)), w1 = Math.min(woundLess, dt * Math.max(0.3, woundLess * 3));
      burn = Math.max(0, burn - b1); burnLess -= b1; wound = Math.max(0, wound - w1); woundLess -= w1;
      if (adaptBand < -0.1) { mending = false; damShown = damTo; }
    } else damShown += (damTo - damShown) * Math.min(1, dt * 12);
    // (never more hurt shown than the life he is missing: whatever gave it back, his cuts close with it; condition.js)
    if (!mending) wound = Math.min(wound, woundCap(LIFE - life, WOUND_PER));
    o.uDam.value.set(damShown, mending ? damTo : damShown);
    o.uFront.value = mending ? adaptBand : 2;
    o.uPulse.value = analysing ? 0.12 + 0.1 * Math.sin(performance.now() * 0.012) : 0;
    for (let i = 0; i < breaks.length; i++) {
      const b = breaks[i];
      if (b.shut && (!mending || adaptBand <= body.sites[i].high)) {
        b.shut = b.open = false;
        breakAt(i); chips(chipAt, chipWay, 10, true);
      }
      b.k = clamp(b.k + dt * (b.open ? 14 : -5), 0, 1);
      o.uSites.value[i].w = body.sites[i].r * ease(b.k);
    }
    let whole = armOff ? 0 : 1;
    if (armGrow >= 0) {
      const was2 = armGrow;
      armGrow += dt;
      if (was2 < GROW[0] && armGrow >= GROW[0]) { elbowAt(); left(chipWay).setY(0.1); chips(chipAt, chipWay, 24, true); }
      const u = clamp((armGrow - GROW[0]) / (GROW[1] - GROW[0]), 0, 1);
      // (a little past itself, and back)
      whole = u + 0.24 * Math.sin(Math.PI * u) * u;
      if (u >= 1) { armOff = false; armGrow = -1; whole = 1; }
    }
    body.fore = whole; o.uArm.value = clamp(1 - whole, 0, 1);
  }
  /** Whole, as he comes up. */
  function unbroken() {
    damShown = damTo = 0; mending = false; armOff = false; armGrow = -1; burnLess = woundLess = 0; lifeHold = 0;
    for (const b of breaks) { b.open = b.shut = false; b.k = 0; }
    if (body) { body.fore = 1; showBroken(0); }
  }

  // ===================================================================================== the summoning, and the eye
  function shotAt(n, k) {
    // (the eye for each part of the summoning: placed from whoever called him (C) and where he comes up (P))
    const C = caster, Pp = spawn, f = tmp.set(Pp.x - C.x, 0, Pp.z - C.z).normalize(), r = tmp2.set(f.z, 0, -f.x);
    const e = view.eye, g = view.target, th = me.height;
    if (n === 0) { e.set(C.x - f.x * 5 + r.x * 3.4, C.y + 2.6, C.z - f.z * 5 + r.z * 3.4); g.set(Pp.x, Pp.y + 1, Pp.z); }
    else if (n === 1) { e.set(Pp.x - f.x * 12 - r.x * 3.5, Pp.y + 1.6, Pp.z - f.z * 12 - r.z * 3.5); g.set(Pp.x, Pp.y + lerp(4.2, 6.6, k), Pp.z); }
    else if (n === 2) { e.set(Pp.x - f.x * 8.5 + r.x * 2.2, Pp.y + 0.5, Pp.z - f.z * 8.5 + r.z * 2.2); g.set(Pp.x, Pp.y + lerp(1.5, th * 0.82, k), Pp.z); }
    else if (n === 3) { const d = lerp(9.5, 6.4, k); e.set(Pp.x - f.x * d - r.x * 1.6, Pp.y + lerp(2.6, 4.2, k), Pp.z - f.z * d - r.z * 1.6); g.set(Pp.x, Pp.y + th * 0.86, Pp.z); }
    else { e.set(C.x - f.x * 3.6 + r.x * 1.3, C.y + 2.5, C.z - f.z * 3.6 + r.z * 1.3); g.set(Pp.x, Pp.y + th * 0.55, Pp.z); }
    e.y = Math.max(e.y, world.ground(e.x, e.z) + 0.35);
    // (never inside a wall: brought in toward what it looks at, short of the stone)
    if (ruin) { const way = tmp3.copy(e).sub(g), far = way.length(), hit2 = far > 0.1 ? ruin.ray(g, way.divideScalar(far), far) : null; if (hit2 !== null) e.copy(g).addScaledVector(way, Math.max(1.5, hit2 - 0.5)); }
  }
  function lift(dt, on, k) {
    // the stones and sods about the pool: lifted, hung, and dropped
    for (const s of stones) {
      if (s.state === 'gone') continue;
      if (s.state === 'rise') { s.hang = Math.min(1, s.hang + dt * (0.5 + s.delay) * k); s.p.y = s.base.y + s.hang * (0.6 + 3.6 * s.delay) + 0.15 * Math.sin(breath * 1.7 + s.i); s.rot.x += s.spin.x * dt * 0.3; s.rot.y += s.spin.y * dt * 0.3; }
      else if (s.state === 'fall') {
        s.v.y -= 22 * dt; s.p.addScaledVector(s.v, dt); s.rot.x += s.spin.x * dt; s.rot.z += s.spin.z * dt;
        const gy = Math.max(world.ground(s.p.x, s.p.z), world.water) + s.size * 0.4;
        if (s.p.y < gy) { s.p.y = gy; if (Math.abs(s.v.y) > 3) { s.v.y *= -0.25; s.v.x *= 0.5; s.v.z *= 0.5; } else { s.v.set(0, 0, 0); s.state = 'rest'; s.rest = 0; } }
      } else if (s.state === 'rest') { s.rest += dt; if (s.rest > 6) { s.size *= Math.exp(-dt * 3); if (s.size < 0.02) s.state = 'gone'; } }
      mtx.compose(s.p, qq.setFromEuler(s.rot), one.clone().multiplyScalar(s.size));
      rocks.setMatrixAt(s.i, s.state === 'gone' ? hid : mtx);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.visible = on || stones.some((s) => s.state !== 'gone');
  }
  function raiseStones(c) {
    for (const s of stones) {
      const a = Math.random() * TAU, r = 3 + 13 * Math.sqrt(Math.random());
      s.base.set(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r); s.base.y = Math.max(world.ground(s.base.x, s.base.z), world.water);
      s.p.copy(s.base); s.hang = 0; s.state = 'rise'; s.size = 0.15 + 0.55 * Math.random() ** 2; s.spin.set(rnd(2), rnd(2), rnd(2)); s.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.v.set(0, 0, 0);
    }
  }
  function dropStones(from) { for (const s of stones) if (s.state === 'rise') { s.state = 'fall'; const dx = s.p.x - from.x, dz = s.p.z - from.z, d = Math.hypot(dx, dz) || 1; s.v.set((dx / d) * (3 + 5 * Math.random()), -2 - 4 * Math.random(), (dz / d) * (3 + 5 * Math.random())); s.spin.multiplyScalar(4); } }

  /** Where he comes up: ahead of whoever calls him, on open ground, not in a house or in the river. */
  function placeFor(feet0, way) {
    for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3.14]) {
      for (const d of [AHEAD, AHEAD - 3, AHEAD + 4]) {
        const a = way + turn, x = feet0.x + Math.sin(a) * d, z = feet0.z + Math.cos(a) * d, g = world.ground(x, z);
        if (g < world.water + 0.1 || Math.hypot(x - world.home[0], z - world.home[1]) > world.edge - 4) continue;
        if (ruin && (ruin.touches(V(x, g + 2, z), 3) || ruin.touches(V(x, g + 5, z), 3))) continue;
        if (world.colliders.some((c) => !c.tree?.down && Math.hypot(c.x - x, c.z - z) < c.r + 1.8)) continue;
        return V(x, g, z);
      }
    }
    return V(feet0.x + Math.sin(way) * AHEAD, 0, feet0.z + Math.cos(way) * AHEAD).setY(ground(feet0.x + Math.sin(way) * AHEAD, feet0.z + Math.cos(way) * AHEAD));
  }
  function manifest(p, faceYaw, mode) {
    me.pos.copy(p); yaw = faceYaw; rootY = p.y; vel.set(0, 0, 0); act = null; air2 = null; order = null;
    unsunder(); woundsOff(); shredCool = 0; going.set(0, 0, 0); wasAt.set(p.x, p.y, p.z);
    size = 1; S = SCALE; me.height = 1.95 * S; me.radius = 1.25; if (body) body.size = 1;
    for (const f of feet) { f.at.copy(p).addScaledVector(left(V()), f.k * 0.16 * S); f.at.y = ground(f.at.x, f.at.z); f.t = 1; }
    life = LIFE; lifeShown = LIFE; fury = 1; burn = rime = wound = heal = hit = 0; gone = 0; adaptPow = 0; adaptBand = 2;
    unbroken();
    stainsOff();
    adapt.clear(); wheelAngle = wheelWant = wheelSpin = wheelLow = 0; recoilT = 0; joltK = joltShow = 0; joltKind = ''; jolts = 0; stormWin = stormK = 0; status.chill = status.burning = status.stagger = 0;
    // (what was cast before he came is not his to be struck by: he sees each as it is from now)
    { const { blast, hole, purple, atomic, cleave } = other; watch.boomWas = blast?.phase ?? 'idle'; watch.holeWas = hole?.phase ?? 'idle'; watch.atomicWas = atomic?.phase ?? 'idle'; watch.atomicHit = atomic?.phase === 'boom'; watch.cutSeen = cleave?.lastCut?.id ?? 0; watch.purpleWas = purple?.phase ?? 'idle'; watch.purpleHit = purple?.phase === 'fly' || purple?.phase === 'fade'; watch.purpleSeen = false; watch.purpleV.set(0, 0, 0); if (purple?.centre) watch.purpleP.copy(purple.centre); watch.twistT = 0; }
    mind.clear(mode !== 'wild'); notch = 0; settle = 0; swat = 9; prey = null; preyOther = 0; slide.on = false; letGo();
    for (const f of feet) f.pitch = 0;
    me.faction = mode === 'wild' ? 'wild' : 'ally'; wild = mode === 'wild';
    stance = 'attack';
    body.root.visible = true; body.wheel.visible = true;
  }

  // ===================================================================================== the button
  function start(feet0, way, eye) {
    phase = 'ritual'; held = 0; step = 0; t = 0;
    caster.copy(feet0); casterYaw.v = way;
    wild = role === 'wild';
    spawn.copy(wild ? placeFor(feet0, way) : (() => { const a = way + Math.PI * 0.75, x = feet0.x + Math.sin(a) * 5.5, z = feet0.z + Math.cos(a) * 5.5; return V(x, ground(x, z), z); })());
    layPool(feet0, spawn, wild ? 18 : 8);
    pool.visible = true; poolOwn.uPower.value = 0; poolOwn.uR.value = 0; poolOwn.uFeet.value = 0; poolOwn.uTrail.value = 0; poolOwn.uStir.value = 0;
    hud?.words(WORDS, 0);
    say('begin', { wild });
    void eye;
  }
  function fizzle() {
    phase = 'fizzle'; t = 0; hud?.quiet();
    say('fizzle');
  }
  let step2 = 0;
  function commit() {
    phase = wild ? 'summon' : 'rise'; t = 0; step2 = 0; overload = daze = stunned = 0; outIn = -1; me.breaksOut = me.spared = false;
    say('commit', { wild });
    if (wild) raiseStones(spawn);
    if (windWas === null) windWas = U.uWind.value.z;
  }

  // ===================================================================================== each frame
  let realClock = 0;
  const api = {
    entity: me, adapt,
    get phase() { return phase; },
    get ready() { return Boolean(body); }, whenReady: ready,
    /** Whether the summoning is theirs (subjugated once), and whether it is to be the ritual all the same. */
    get tamed() { return Boolean(kept.tamed); },
    get ritual() { return Boolean(kept.ritual); }, set ritual(v) { kept.ritual = Boolean(v); keep(); },
    /** Once he is theirs: the summoning as theirs, or the ritual fought again (`=` pressed again while it is in hand). */
    toggle() { if (!kept.tamed) return false; kept.ritual = !kept.ritual; keep(); say('order', {}); return true; },
    /** What the spell is called where it is shown: which of the two it will be. */
    get label() { return !kept.tamed ? 'Mahoraga' : kept.ritual ? 'Mahoraga \u00b7 the ritual' : 'Mahoraga \u00b7 at your side'; },
    /** (for trying it: as if he had been subjugated, or never) */
    set tamed(v) { kept.tamed = Boolean(v); if (!v) kept.ritual = false; keep(); },
    get busy() { return phase !== 'idle'; },
    role,
    /** How much of him is there to be felt, for the sound (0 to 1). */
    get presence() { return phase === 'fight' ? 1 : phase === 'summon' ? 0.6 : phase === 'ally' || phase === 'rise' ? 0.3 : 0; },
    /** (for looking into what he is doing) */
    get debug() { return { act: act ? `${act.kind} ${(act.t / act.dur).toFixed(2)}` : '-', air: Boolean(air2), vel: Math.hypot(vel.x, vel.z).toFixed(1), yaw: yaw.toFixed(2), cool: JSON.stringify(coolOf), blade: [blade0.y.toFixed(1), blade1.y.toFixed(1)], fist: fistL.y.toFixed(1), state: mind.state, dist: sense.dist, face: sense.face, slide: slide.on, caught: Boolean(caught), wheel: wheelAngle, wheelWant, wheelSpin, wheelLow, jolts, chain: mind.chain, repeat: mind.repeat, storm: sense.inStorm, arsenal: sense.arsenal, rock: thrown.on ? { p: thrown.p.clone(), v: thrown.v.clone(), by: thrown.by, kind: thrown.kind, dud: thrown.dud, owed: thrown.owed.length } : null, held2: thrown.held, rockKind: thrown.kind, said: said.slice(), prey: prey?.name ?? '', threat: sense.threatLevel, vel2: Math.hypot(vel.x, vel.z), damage: damShown, out: breaks.filter((b) => b.open).length, armOff, mending, fore: body?.fore ?? 1, lost: lostTo(), overload, life: life / LIFE, at: me.pos.clone(), time: adapt.level('time') }; },
    get life() { return life / LIFE; },
    /** How far the words are said (0 to 1), for the spell's rim. */
    get charge() { return phase === 'ritual' ? clamp(held / (wild ? COMMIT : COMMIT_TAME), 0, 1) : 0; },
    /** Whoever calls him stands as they must for it: the stance (0 to 1). */
    get sign() { return signK; },
    /** Whoever plays has no say: while the words are said, while he comes, while he falls, while they are felled. */
    get locked() { return lockK || player.locked; },
    get pace() { return pace; }, get fov() { return -5 * fovK + 9 * punch; }, get shake() { return shake; },
    get dark() { return dark; }, get tint() { return tint; }, get white() { return white; },
    /** The grey over everything, the sky too: the light going out of the day as he comes, and while he is in it. */
    get gloom() { return dark * (phase === 'fight' || phase === 'ally' ? 0.55 : 0.95); },
    get ink() { return inkFor > 0.045 ? 1 : inkFor > 0 ? -1 : 0; },
    get shockR() { return shock.r; }, get shockP() { return shock.on ? shock.p : 0; }, get centre() { return shock.centre; },
    /** How hushed the meadow is (0 to 1), and where he is and how near the eye, for the sound. */
    get hush() { return hush; }, get near() { return body && me.alive ? Math.max(0, 1 - camera.position.distanceTo(me.pos) / 60) : 0; }, get at() { return me.pos; },
    view,
    /** The button, while it is in hand: held, the words; tamed and at their side, a press sends him where the staff points, and held, he goes. */
    hold(down, dt, realDt, feet0, way, aim) {
      if (phase === 'ally') {
        if (fresh) { if (down) return; fresh = false; }
        if (down && !pressed) { pressed = true; holdFor = 0; }
        if (down) holdFor += realDt;
        if (pressed && down && holdFor > 1.1) { pressed = false; phase = 'dismiss'; t = 0; act = null; air2 = null; slide.on = false; letGo(); stow(); order = null; me.alive = false; entities.remove(me); say('depart', { p: me.pos }); return; }
        if (pressed && !down) {
          pressed = false;
          // (sent while he is at someone: he goes on with what he is doing, and goes when he is done)
          if (holdFor < 0.5 && aim) { order = { p: aim.clone(), at: realClock }; if (!(act && target()?.e)) { dropSlab(); act = null; } say('order', { p: aim }); }
        }
        return;
      }
      if (phase === 'idle') { if (!down || cool > 0 || !prepared) return; start(feet0, way); }
      if (phase !== 'ritual') return;
      if (owed) return;
      if (!down) { fizzle(); return; }
      held += realDt;
      caster.copy(feet0);
      const said = wild ? SAID : SAID_TAME;
      while (step < said.length && held >= said[step]) { say('word', { n: step, wild }); step++; hud?.words(WORDS, step); }
      // (in stopped time he is called, and comes when it moves)
      if (held >= (wild ? COMMIT : COMMIT_TAME)) { if (other.time?.stopped) owed = true; else commit(); }
    },
    /** Something else is taken in hand while the words are being said: they are left unsaid. */
    cancel() { pressed = false; fresh = false; if (phase === 'ritual' && !owed) fizzle(); },
    /** The spells, once there are any: what is thrown, he can see coming. */
    attach(spells) { mine = spells; },
    /** Tamed and at their side: how he is to fight ('attack', 'guard' or 'follow'). Says whether he heard. */
    command(kind) {
      if (phase !== 'ally' || !['attack', 'guard', 'follow'].includes(kind)) return false;
      stance = kind; order = null;
      if (kind === 'follow' && act && act.kind !== 'leap') { act = null; air2 = null; slide.on = false; dropSlab(); letGo(); }
      if (kind === 'guard' && !act && !air2) begin('guard');
      if (kind === 'attack' && !act && !air2) begin('howl');
      say('order', { p: me.pos, kind });
      return true;
    },
    get stance() { return stance; },
    /** One of his moves, at once, if he is free to make it (the world-cutting slash, at the turn of the wheel: king.js). */
    special(kind) { if ((phase !== 'ally' && phase !== 'fight') || air2 || !ACTS[kind]) return false; act = null; slide.on = false; begin(kind); return true; },
    /** (for trying him: there at once, hunting, with no ritual; a thing begun; his mind stopped) */
    trial(p, faceYaw = 0) {
      manifest(V(p.x, ground(p.x, p.z), p.z), faceYaw, 'wild');
      phase = 'fight'; t = 0; emergeY = 0; emerge = -1e4; inkK = 0; wheelShown = 1; me.alive = true; entities.add(me); hud?.show(true); hud?.life(1);
    },
    harm(kind, amount, at = null, dir = null, push = 0, lift = 0) { takes({ kind, amount, at, dir, push, lift }); },
    get still() { return stillMind; }, set still(v) { stillMind = Boolean(v); },
    get trace() { return { x: me.pos.x, y: rootY, z: me.pos.z, yaw }; },
    /** His skinned body (for the rim he wears in stopped time: boss-outline.js), or null before it is made. */
    get bodyMesh() { return body?.mesh ?? null; },
    /** How many times his wheel has been jammed this fight (a different element at its turn: Boss Mode's tally). */
    get jolts() { return jolts; },
    /** (for the checks: his life set, 0 to 1, as the King's can be) */
    set life(v) { life = clamp(v, 0, 1) * LIFE; },
    /** (for trying it: how big he stands; and whether he is in pieces, how many, whether a part of him is still him, how far it has come) */
    get size() { return size; },
    get cut() { return { on: sundered.on, pieces: sundered.halves.length, live: Boolean(liveHalf()), shred: Boolean(sundered.shred), t: +sundered.t.toFixed(2), mending: sundered.on && sundered.mendFrom >= 0, mesh: Boolean(body?.mesh.visible), limbs: ['RHand', 'LHand', 'RFoot'].filter((n) => sundered.on && hasPart(n)).join('+') }; },
    /** (for trying it: he does this now, whatever his mind would have him do; and is put where he is told) */
    force(kind, o = {}) { if (!me.alive) return false; if (air2) return false; begin(kind, o); return true; },
    place(x, z, faceYaw = yaw) { me.pos.set(x, ground(x, z), z); yaw = faceYaw; rootY = me.pos.y; vel.set(0, 0, 0); for (const f of feet) { f.at.copy(me.pos).addScaledVector(left(V()), f.k * 0.16 * S); f.at.y = ground(f.at.x, f.at.z); f.t = 1; } },
    /** The world put back: he is gone, the shadow too, at once. */
    clear() {
      me.alive = false; entities.remove(me); unthrow(); pending.length = 0; owed = false; pressed = false; fresh = false; overload = daze = stunned = 0; outIn = -1; me.breaksOut = me.spared = false;
      // (in pieces when the world is put back: whole at once, and no cut left open on him)
      unsunder(); woundsOff();
      if (phase === 'idle' && !pool.visible) return;
      phase = 'idle'; t = 0; act = null; air2 = null; order = null;
      me.alive = false; entities.remove(me);
      if (body) { body.root.visible = false; body.wheel.visible = false; }
      pool.visible = false; for (const s of stones) s.state = 'gone'; lift(0, false, 0);
      unthrow(); arc.visible = sweep.visible = halo.visible = false;
      stormWin = stormK = 0; joltK = joltShow = 0; recoilT = 0; joltKind = ''; hud?.chain(0);
      dark = white = hush = 0; view.k = 0; viewWant = 0; signK = 0; lockK = false; shock.on = false; slow = 0; pace = 1; emerge = -1e4; emergeY = 0; inkK = 0; gone = 0;
      unbroken(); letGo(); slide.on = false; notch = 0; prey = null;
      if (windWas !== null) { U.uWind.value.z = windWas; windWas = null; }
      U.uPush.value[0].w = 0;
      hud?.show(false); hud?.quiet(); hud?.end(false);
      cool = 0.6;
    },
    /** Draws him once, small, out of sight, so that the card has built what he needs before he is wanted. */
    warm() { /* he is drawn as soon as his shape is ready: see update */ },
    update(dt, realDt) {
      realClock += realDt;
      cool = Math.max(0, cool - realDt);
      // (his shape has just come: he is drawn small before the eye for a few frames, so the card builds him then)
      // (called before that was done: it is done with, and he is his own size)
      if (warmFor > 0 && body && phase !== 'idle') { warmFor = 0; body.root.scale.setScalar(1); }
      if (warmFor > 0 && body && phase === 'idle') {
        warmFor--;
        body.root.visible = warmFor > 0; body.wheel.visible = warmFor > 0;
        if (warmFor > 0) { camera.getWorldDirection(tmp).multiplyScalar(6).add(camera.position); body.root.position.copy(tmp); body.root.scale.setScalar(0.004); body.wheelPivot.position.copy(tmp); body.wheel.scale.setScalar(0.004); }
        else body.root.scale.setScalar(1);
        warmRest = true;
      }
      // (and a piece of him, cut off by nothing, drawn over him for two frames once the renderer honours his cuts: the card
      // builds what every piece of him is drawn with, and its shadow, before the first Cleave goes through him)
      if (body && clipOn && !warmPiece && pieceWarm === 0) { warmPiece = body.piece([], { v: new THREE.Vector4(0, 1, 0, 1e4), k: { value: 0 } }, true, body.skeleton); scene.add(warmPiece); pieceWarm = 3; }
      if (warmPiece && --pieceWarm <= 0) { scene.remove(warmPiece); warmPiece.userData.dispose(); warmPiece = null; pieceWarm = -1; }
      slow = Math.max(0, slow - realDt);
      shake = Math.max(0, shake - realDt * 2.2); punch = Math.max(0, punch - realDt * 3); inkFor = Math.max(0, inkFor - realDt);
      if (shock.on) { shock.r += (60 * Math.exp(-shock.r / 30) + 10) * realDt; shock.p *= Math.exp(-realDt * 1.6); U.uShock.value.z = shock.r; U.uShock.value.w *= Math.exp(-realDt * 2); if (shock.p < 0.02) { shock.on = false; U.uShock.value.w = 0; } }
      pushT += realDt; if (pushT > 0.4) U.uPush.value[0].w *= Math.exp(-realDt * 6);
      if (thrown.on || thrown.held || halves[0].on || halves[1].on) flyRock(dt);
      if (phase !== 'summon' && rocks.visible && warmFor <= 0) lift(realDt, false, 0);
      arcT += realDt;
      if (arcT < 0.9) drawArc(arcT); else arc.visible = false;
      // (and with him all that goes with him, unlit or of no size: the stones' shadow, the pool, and the light of his
      // blade and wheel were each built when first seen, and the view stopped for a tenth of a second in mid-fight)
      if (warmRest) {
        const on = warmFor > 0;
        slab.position.copy(body.root.position); slab.scale.setScalar(on ? 0.001 : 1);
        // (what a summoning begun meanwhile shows is its own to show)
        if (phase === 'idle') {
          for (let i = 0; i < ROCKS; i++) rocks.setMatrixAt(i, hid);
          rocks.instanceMatrix.needsUpdate = true;
          for (const m of [halo, arc, sweep]) m.material.uniforms.uPower.value = 0;
          poolOwn.uPower.value = 0;
          for (const m of [rocks, pool, slab, halo, arc, sweep]) m.visible = on;
        } else for (const m of [slab, halo, arc, sweep]) m.visible = false;
        if (!on) warmRest = false;
      }
      // (time stopped as he comes, falls or goes: he is stopped in it, and whoever stopped it is not held to watch)
      const ownDt = realDt, stuck = Boolean(other.time?.stopped) && (phase === 'summon' || phase === 'rise' || phase === 'fall' || phase === 'depart' || phase === 'dismiss');
      if (stuck) realDt = 0;
      t += realDt;
      let wantDark = 0, wantHush = 0, wantSign = 0, wantLock = false, wantView = 0, worldPace = 1;
      const wildK = wild ? 1 : 0.3;

      if (owed && phase === 'ritual' && !other.time?.stopped) { owed = false; commit(); }
      if (phase === 'ritual') {
        const k = clamp(held / (wild ? COMMIT : COMMIT_TAME), 0, 1);
        wantSign = owed ? 0 : 1; wantLock = !owed;
        wantDark = (0.2 + 0.55 * k) * wildK; wantHush = (0.25 + 0.55 * k) * wildK;
        fovK = Math.min(1, fovK + realDt * 2) * k;
        poolOwn.uPower.value = Math.min(1, held * 1.5); poolOwn.uFeet.value = 0.6 + 2.2 * ease(k); poolOwn.uStir.value = k;
        shake = Math.max(shake, 0.08 * k * wildK);
        if (windWas === null) windWas = U.uWind.value.z;
        U.uWind.value.z = lerp(windWas, 1.4, k * wildK);
        U.uPush.value[0].set(caster.x, caster.z, 3 + 5 * k, -0.9 * k); pushT = 0;
        // (motes of shadow drawn up out of it)
        if (Math.random() < 30 * realDt * k) { const a = Math.random() * TAU, r = poolOwn.uFeet.value * Math.random(); fx.spawn({ kind: 4, x: caster.x + Math.cos(a) * r, y: caster.y + 0.1, z: caster.z + Math.sin(a) * r, vx: rnd(0.3), vy: 0.6 + Math.random(), vz: rnd(0.3), life: 1.6, size: [0.05, 0.05], colour: [0.02, 0.015, 0.03], grav: 0.3, drag: 0.6, spin: rnd(4) }); }
      } else if (phase === 'fizzle') {
        poolOwn.uPower.value = Math.max(0, poolOwn.uPower.value - realDt * 1.5); poolOwn.uFeet.value *= Math.exp(-realDt * 2);
        if (windWas !== null) U.uWind.value.z = lerp(U.uWind.value.z, windWas, Math.min(1, realDt * 3));
        if (t > 1) { phase = 'idle'; pool.visible = false; cool = 0.5; if (windWas !== null) { U.uWind.value.z = windWas; windWas = null; } }
      } else if (phase === 'summon') summonFrame(realDt, (o) => { wantDark = o.dark; wantHush = o.hush; wantSign = o.sign; wantLock = o.lock; wantView = o.view; worldPace = o.pace; });
      else if (phase === 'rise') riseFrame(realDt, (o) => { wantDark = o.dark; wantHush = o.hush; wantSign = o.sign; wantLock = o.lock; });
      else if (phase === 'fight' || phase === 'ally') {
        // he: what he sees, what he does, how he goes, how he stands
        const timeHeld = other.time && other.time.phase !== 'idle';
        const myDt = timeHeld ? realDt * (wild ? IN_STOPPED : IN_STOPPED_ALLY)[adapt.level('time')] : dt;
        // (what the spells do, he is shown only while he is against whoever casts them: tamed, they are his own side's)
        // (wound back: what struck him in what is undone never did)
        if (other.time?.back > 0) pending.length = 0;
        if (!timeHeld && pending.length) for (const h of pending.splice(0)) takes(h);
        if ((myDt > 0 || timeHeld) && wild) watchSpells(timeHeld ? 0 : dt, timeHeld ? realDt : 0);
        // (theirs is held by their stopped time as the other is, and is shown it as the other is, the faster, being theirs:
        // it does him no harm, and his wheel turns for it, and he comes to move in it, and fights beside them)
        if (!wild && other.time?.stopped && !(other.time.back > 0)) adapt.expose('time', 32 * ALLY_TIME * realDt, 0);
        if (phase !== 'fight' && phase !== 'ally') { /* brought down by what he saw */ }
        else {
          // (the wheel is not his mind: in stopped time it turns by the clock of whoever stopped it, and takes that apart first)
          // (stood in a domain's storm of cuts, that is what he takes apart first)
          adapt.update(timeHeld ? Math.max(myDt, realDt) : myDt, timeHeld ? 'time' : stormFirst());
          choose(myDt);
          fury = Math.max(fury, 1 + 0.06 * adapt.turns + 0.3 * (1 - life / LIFE));
          stunned = Math.max(0, stunned - myDt); daze = Math.max(0, daze - myDt);
          // (the storm's cuts rock him all together, and that fades; and what flew off him lately)
          stormWin *= Math.exp(-myDt / STORM_FADE); stormK = Math.max(0, stormK - myDt * 4); glintT += myDt; glintSaid += myDt;
          joltShow = Math.max(0, joltShow - realDt);
          // (cut apart: in the Shrine, cut and cut again; the pieces fall, lie, and are put together. With no part of
          // him still him, he does nothing until he is whole: pmar's 2640aa9)
          shredCool = Math.max(0, shredCool - myDt);
          if (!sundered.on || sundered.shred) shrineFrame(myDt);
          if (sundered.on) sunderFrame(myDt);
          const lost = lostTo(), canAct = !sundered.on || Boolean(liveHalf());
          // (what is left of him after it: slow, unsure of his feet, and now and then not there at all)
          if (lost > 0.02 && lost < 0.6) { status.chill = Math.max(status.chill, lost); twitch -= myDt; if (twitch <= 0) { twitch = 2.2 + 3 * Math.random(); if (!act && !air2 && Math.random() < 0.6) begin('stagger'); } }
          if (!canAct) { /* in pieces: nothing of him is his to move */ }
          else if (myDt > 0 && lost >= 0.6 && !air2) {
            // (none of him is his: he does nothing)
            act = null; vel.multiplyScalar(Math.exp(-myDt * 7));
            senses(myDt); move(0); pose(myDt, wild ? 'fight' : 'ally'); drawSweep();
          } else if (myDt > 0) {
            senses(myDt);
            if (!stillMind) think(myDt);
            if (act) {
              // (pressed, he is a little quicker about it: what he is about to do is still seen)
              act.t += myDt * (STEADY.has(act.kind) ? 1 : Math.min(1.12, 1 + 0.3 * (fury - 1)) * status.pace); actTick(myDt);
              if (act && act.t >= act.dur && !air2 && !slide.on) over();
            }
            move(myDt);
            pose(myDt, wild ? 'fight' : 'ally');
            drawSweep();
          }
          if (canAct && myDt > 0) {
            // (how he is going, now: what is cut off him goes on with it)
            tmp3.set(me.pos.x - wasAt.x, rootY - wasAt.y, me.pos.z - wasAt.z).divideScalar(myDt);
            if (tmp3.lengthSq() < 6400) going.lerp(tmp3, Math.min(1, myDt * 14));
            wasAt.set(me.pos.x, rootY, me.pos.z);
            if (!sundered.on) stumpWant = 0;
            stumpY += (stumpWant - stumpY) * Math.min(1, myDt * 9);
            // (and what he is cut off by goes where he has gone; and what comes back to him, to him as he is now)
            const L = liveHalf(); if (L) { body.root.updateMatrixWorld(true); placeLive(L); if (sundered.mendFrom >= 0) rejoin(myDt); }
            if (!hasPart('RHand')) { sweep.visible = false; trail.length = 0; }
          }
          carry();
          // the felled summoner: the ritual is void, and he goes back into the shadow
          if (wild && player.felled) { phase = 'depart'; t = 0; act = null; air2 = null; slide.on = false; letGo(); stow(); me.alive = false; entities.remove(me); hud?.show(false); say('void', { p: me.pos }); }
          wantDark = wild ? 0.46 + 0.14 * (1 - life / LIFE) : 0; wantHush = wild ? 0.55 : 0.05;
          // (the bar fills again as his body does, not before)
          lifeHold = Math.max(0, lifeHold - realDt);
          if (lifeHold <= 0 || life < lifeShown) lifeShown += (life - lifeShown) * Math.min(1, realDt * 6);
          if (wild) { hud?.life(clamp(lifeShown / LIFE, 0, 1)); hud?.known(adapt.known, joltShow > 0 ? joltKind : ''); hud?.chain(mind.chain); }
        }
        if (player.felled) { wantDark = Math.max(wantDark, 0.75); wantLock = true; }
      } else if (phase === 'fall') fallFrame(realDt, (o) => { wantDark = o.dark; wantHush = o.hush; wantLock = o.lock; wantView = o.view; worldPace = o.pace; });
      else if (phase === 'depart' || phase === 'dismiss') {
        const k = clamp((t - (phase === 'depart' ? 1.4 : 0.2)) / 2.4, 0, 1);
        if (phase === 'depart' && t < 1.4) pose(realDt, 'still');
        if (k > 0 && !pool.visible) { layPool(me.pos, me.pos, 8); pool.visible = true; poolOwn.uTrail.value = 0; poolOwn.uFeet.value = 0; say('sink', { p: me.pos }); }
        poolOwn.uPower.value = Math.min(1, k * 4) * (1 - smooth(t, 4.2, 5)); poolOwn.uR.value = 4.5 * Math.min(1, k * 3); poolOwn.uStir.value = 1;
        emergeY = -me.height * 1.1 * ease(k); emerge = ground(me.pos.x, me.pos.z) + 0.04;
        if (k > 0) pose(realDt, 'still');
        wheelShown = 1 - smooth(k, 0.55, 1);
        inkK = smooth(k, 0, 0.4);
        wantDark = phase === 'depart' ? 0.7 * (1 - smooth(t, 3, 6)) : 0; wantHush = phase === 'depart' ? 0.7 * (1 - smooth(t, 3.5, 6.5)) : 0;
        if (player.felled) wantLock = true;
        if (t > (phase === 'dismiss' ? 3.2 : 6.6)) { phase = 'idle'; pool.visible = false; body.root.visible = false; body.wheel.visible = false; emergeY = 0; emerge = -1e4; inkK = 0; cool = 1; restoreWind(); }
      }

      // what it all does to the world and the eye
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 2.2 : 0.8));
      hush += (wantHush - hush) * Math.min(1, realDt * 1.5);
      signK += ((wantSign ? 1 : 0) - signK) * Math.min(1, realDt * (wantSign ? 7 : 3));
      lockK = wantLock && !stuck;
      viewWant = stuck ? 0 : wantView;
      view.k += (viewWant - view.k) * Math.min(1, ownDt * (viewWant > view.k ? 6 : 2.2));
      if (view.k < 0.002) view.k = 0;
      if (phase !== 'ritual') fovK = Math.max(0, fovK - realDt * 2);
      white = Math.max(0, white - realDt * 3);
      pace = Math.min(worldPace, slow > 0 ? 0.08 : 1);
      // (grey, a little blue: the colour gone out of the day, and much of its light)
      tint[0] = 0.27; tint[1] = 0.28; tint[2] = 0.34; tint[3] = phase === 'fight' ? 0.3 : 0.16;
      dress(realDt);
      // (brought down, sent back or cleared while in pieces: whole at once)
      if (sundered.on && phase !== 'fight' && phase !== 'ally') unsunder();
      if (body && me.alive) { tmp.copy(me.pos); }
    },
  };

  // ---- the summoning, after the last word ----
  function summonFrame(dt, set) {
    const o = { dark: 0.86, hush: 0.85, sign: t < BEAT.rise ? 1 : 0, lock: t < BEAT.free, view: t < BEAT.free - 0.5 ? 1 : 0, pace: 1 };
    const f = tmp.set(spawn.x - caster.x, 0, spawn.z - caster.z).normalize(), away = Math.atan2(f.x, f.z);
    // the shadow runs out from their feet to the place, and pools there
    poolOwn.uPower.value = 1; poolOwn.uStir.value = 1;
    poolOwn.uTrail.value = ease(t / 0.8); poolOwn.uR.value = 2 + 9 * ease((t - 0.3) / 1.4) + 1.2 * Math.sin(t * 2);
    poolOwn.uFeet.value = 2.8 * (1 - smooth(t, BEAT.arrive, BEAT.arrive + 1.5));
    if (t > BEAT.arrive) { poolOwn.uR.value *= 1 - ease((t - BEAT.arrive) / 1.6); poolOwn.uTrail.value = 1 - ease((t - BEAT.arrive) / 0.8); poolOwn.uPower.value = 1 - smooth(t, BEAT.arrive + 1, BEAT.arrive + 2.4); }
    // the wind gets up, the grass leans in toward the pool; the ground shakes harder and harder
    U.uWind.value.z = lerp(U.uWind.value.z, t < BEAT.still ? 2.2 : 0.05, Math.min(1, dt * 2));
    U.uPush.value[0].set(spawn.x, spawn.z, 16 + 6 * Math.sin(t), t < BEAT.still ? -1.6 : 0); pushT = 0;
    if (t < BEAT.still) shake = Math.max(shake, 0.12 + 0.35 * smooth(t, 0, BEAT.risen));
    lift(dt, true, t < BEAT.still ? 1 : 0);
    // the wheel: made over the pool out of shadow, and turned once
    if (t >= BEAT.wheel && step < 10) { step = 10; say('wheel', { p: spawn }); manifest(spawn, away, 'wild'); emergeY = -me.height * 1.08; emerge = spawn.y + 0.05; wheelShown = 0; inkK = 1; }
    if (t >= BEAT.wheel) {
      wheelShown = ease((t - BEAT.wheel) / 1.1);
      if (t >= BEAT.wheel + 1.0 && step < 11) { step = 11; wheelWant += TAU / 8; say('turn', { p: spawn, level: 0, first: true }); haloT = 0; }
    }
    // he rises out of it, his back to them, shadow running off him
    if (t >= BEAT.rise && step < 12) { step = 12; say('rise', { p: spawn }); }
    if (t >= BEAT.rise) {
      const k = ease((t - BEAT.rise) / (BEAT.risen - BEAT.rise));
      emergeY = -me.height * 1.08 * (1 - k);
      inkK = 1 - smooth(t, BEAT.rise + 0.8, BEAT.still + 1.2);
      if (Math.random() < 50 * dt * (1 - k * 0.6)) { const a = Math.random() * TAU; fx.spawn({ kind: Math.random() < 0.6 ? 4 : 2, x: spawn.x + Math.cos(a) * 1.4, y: spawn.y + 0.2 + Math.random() * me.height * k, z: spawn.z + Math.sin(a) * 1.4, vx: rnd(0.3), vy: -0.6 - Math.random(), vz: rnd(0.3), life: 1.4, size: [0.06, 0.04], colour: [0.015, 0.012, 0.02], alpha: 0.35, grav: -3, drag: 0.6, spin: rnd(4) }); }
    }
    // then all stops: he turns his head toward them, and then the rest of him
    let mode = 'still';
    if (t >= BEAT.still) {
      o.hush = 1; o.pace = t < BEAT.arrive ? 0.12 : 1;
      if (step < 13) { step = 13; say('hush'); }
      const turnHead = ease((t - BEAT.still - 0.2) / 0.7), turnBody = ease((t - BEAT.still - 0.8) / 1.0);
      yaw = away + Math.PI * turnBody;
      lookYaw = wrap(Math.PI * turnHead * (1 - turnBody)) * 0.62;
    }
    if (body) {
      if (t >= BEAT.wheel) { stand(dt, mode); act = null; poseStill(dt); }
    }
    // and arrives: his stance, his foot down, and the ground goes out from under it all
    if (t >= BEAT.arrive && step < 14) {
      step = 14; emergeY = 0; inkK = 0; emerge = -1e4;
      const p = V(spawn.x, ground(spawn.x, spawn.z), spawn.z);
      say('arrive', { p });
      dropStones(p);
      ruinAt(p, 12, 1.4, 3.4);
      entities.harm({ kind: 'shock', at: p, r: 16, amount: 6, push: 14, lift: 5, from: { faction: 'wild', alive: true } });
      burstAt(p, 1.2, world.ground(p.x, p.z) < world.water);
      inkFor = 0.1; white = 0.1; shake = 2.2; punch = 1.2;
      for (const tr of world.trees) if (tr && Math.hypot(tr.x - p.x, tr.z - p.z) < 45) { tr.shake = 1; world.treeChanged(tr); }
      me.alive = true; entities.add(me);
      begin('howl');
      hud?.quiet(); hud?.show(true); hud?.life(1); hud?.known([]);
      restoreWind();
    }
    if (t >= BEAT.arrive) { o.dark = 0.6; o.hush = 0.6; }
    // (the words go as he comes up, the last of them, his name, last of all)
    if (t >= BEAT.wheel && step2 < 1) { step2 = 1; hud?.words(WORDS, 4, 3); }
    if (t >= BEAT.rise + 1.2 && step2 < 2) { step2 = 2; hud?.quiet(); }
    // the eye: from behind them as it spreads; up at the wheel; up at him as he rises; in at him as he turns; and back behind them
    const n = t < BEAT.wheel ? 0 : t < BEAT.rise ? 1 : t < BEAT.still ? 2 : t < BEAT.arrive ? 3 : 4;
    const k = n === 1 ? (t - BEAT.wheel) / (BEAT.rise - BEAT.wheel) : n === 2 ? ease((t - BEAT.rise) / (BEAT.risen - BEAT.rise)) : n === 3 ? ease((t - BEAT.still) / (BEAT.arrive - BEAT.still)) : 0;
    shotAt(n, k);
    if (n !== shot) { shot = n; view.cut = true; }
    if (t >= BEAT.free) { phase = 'fight'; t = 0; }
    set(o);
  }
  function poseStill(dt) {
    // (risen: upright, arms hanging, head bowed, until he looks up)
    P.hips = [0, 0, 0]; P.spine = [3, 0, 0]; P.chest = [2, 0, 0]; P.upper = [4, 0, 0];
    const up = smooth(t, BEAT.still - 0.3, BEAT.still + 0.6);
    P.neck = [lerp(30, 14, up), lookYaw * 40, 0]; P.head = [lerp(18, -10, up), lookYaw * 40, 0];
    P.armL = { at: [0.43, 0.84, 0.06], bend: [0.4, -0.2, -1] }; P.armR = { at: [-0.43, 0.84, 0.08], bend: [-0.4, -0.2, -1] };
    if (t > BEAT.arrive - 0.5) { const s = smooth(t, BEAT.arrive - 0.5, BEAT.arrive); P.hips[1] -= 0.12 * s; P.spine[0] += 8 * s; P.armL.at = [0.4, lerp(0.84, 1.1, s), lerp(0.06, 0.36, s)]; P.armR.at = [-0.36, lerp(0.84, 1.06, s), lerp(0.08, 0.44, s)]; }
    const L = left(V());
    P.at.set(me.pos.x, rootY + emergeY, me.pos.z); P.yaw = yaw;
    for (const f of feet) { f.at.copy(me.pos).addScaledVector(L, f.k * 0.16 * S); f.at.y = ground(f.at.x, f.at.z); }
    P.legL = { at: feet[0].at.clone().setY(feet[0].at.y + 0.095 * S + emergeY), bend: [0.12, 0, 1] };
    P.legR = { at: feet[1].at.clone().setY(feet[1].at.y + 0.095 * S + emergeY), bend: [-0.12, 0, 1] };
    body.pose(P);
    body.blade(blade0, blade1); body.on('LHand', V(1.08, 1.53, -0.03), fistL);
  }
  // ---- tamed: he comes up at their side, quickly, out of a small shadow ----
  function riseFrame(dt, set) {
    const o = { dark: 0.12 * (1 - smooth(t, 1.5, 2.6)), hush: 0.2 * (1 - smooth(t, 1.5, 2.6)), sign: t < 0.8 ? 1 : 0, lock: false };
    if (step < 10) { step = 10; manifest(spawn, casterYaw.v, 'ally'); emergeY = -me.height * 1.08; emerge = spawn.y + 0.05; wheelShown = 0; inkK = 1; say('allyRise', { p: spawn }); }
    poolOwn.uPower.value = 1 - smooth(t, 2.0, 2.8); poolOwn.uTrail.value = ease(t / 0.4); poolOwn.uR.value = 3.2 * ease(t / 0.5); poolOwn.uFeet.value = 1.4 * (1 - smooth(t, 0.5, 1.2)); poolOwn.uStir.value = 1;
    const k = ease((t - 0.3) / 1.4);
    emergeY = -me.height * 1.08 * (1 - k); inkK = 1 - smooth(t, 1.0, 2.0);
    wheelShown = ease((t - 0.9) / 0.8);
    yaw = walker.yaw;
    stand(dt, 'still'); poseStill(dt);
    if (t > 1.9 && step < 11) { step = 11; wheelWant += TAU / 8; haloT = 0; say('turn', { p: spawn, level: 0, first: true }); }
    if (t > 1.3) hud?.quiet();
    if (t > 2.2) { phase = 'ally'; t = 0; pressed = false; fresh = true; emergeY = 0; emerge = -1e4; inkK = 0; me.alive = true; entities.add(me); pool.visible = false; }
    set(o);
  }
  // ---- brought down: he staggers, goes to one knee, the wheel spins and stops dead, and he goes into shadow ----
  function fallFrame(dt, set) {
    // (tamed, brought down by another: he goes, and the world is not stopped for it)
    const o = wild ? { dark: 0.55 * (1 - smooth(t, 5, 9.5)), hush: 0.9 * (1 - smooth(t, 6, 10.5)), lock: t > 0.2 && t < 6.2, view: t > 0.25 && t < 5.8 ? 1 : 0, pace: t < 1.0 ? 0.35 : 1 } : { dark: 0, hush: 0, lock: false, view: 0, pace: 1 };
    const L = left(V()), F = fwd(V());
    // (the eye: low, to his side, looking up at him on his knee)
    view.eye.copy(me.pos).addScaledVector(F, 7.5).addScaledVector(L, -5.5).setY(me.pos.y + 1.3); view.target.copy(me.pos).setY(me.pos.y + 3.2);
    view.eye.y = Math.max(view.eye.y, world.ground(view.eye.x, view.eye.z) + 0.4);
    if (ruin) { const way = tmp3.copy(view.eye).sub(view.target), far = way.length(), h = ruin.ray(view.target, way.divideScalar(far), far); if (h !== null) view.eye.copy(view.target).addScaledVector(way, Math.max(1.5, h - 0.5)); }
    const knee = smooth(t, 0.4, 1.6);
    vel.multiplyScalar(Math.exp(-dt * 4));
    stand(dt, 'still');
    lookYaw *= 0.9;
    P.neck[0] += 10; P.spine[0] += 4;
    if (t < 0.6) { P.spine[0] -= 14 * Math.sin(t / 0.6 * Math.PI); P.head[0] -= 20 * Math.sin(t / 0.6 * Math.PI); }
    kneelPose(P, knee);
    P.at.set(me.pos.x, rootY, me.pos.z); P.yaw = yaw;
    const ank = (i) => { const f = feet[i]; return f.at.clone().setY(f.at.y + 0.095 * S); };
    P.legL = { at: ank(0), bend: [0.12, 0, 1] }; P.legR = { at: P.kneelAt ?? ank(1), bend: [-0.12, 0, 1], pitch: P.kneelAt ? 55 : 0 };
    if (body) { body.pose(P); body.blade(blade0, blade1); }
    const once = (name, when) => { if (t > when && !beats.has(name)) { beats.add(name); return true; } return false; };
    if (once('kneel', 1.5)) { const p = V(blade1.x, ground(blade1.x, blade1.z), blade1.z); burstAt(p, 0.5); say('kneel', { p }); ruinAt(p, 4, 1.2, 1.4); }
    // the wheel: it spins, faster than it ever turned, and stops dead
    if (t > 1.8 && t < 3.6) { wheelWant += dt * 14 * (1 - smooth(t, 2.6, 3.6)); }
    if (once('halt', 3.6)) { wheelWant = Math.round(wheelAngle / (TAU / 8)) * (TAU / 8); wheelSpin = 0; wheelAngle = wheelWant; haloT = 0; adaptPow = 1; say('halt', { p: me.pos }); shake = Math.max(shake, 0.8); }
    if (once('spin', 1.85)) say('spin', { p: me.pos });
    // he goes into shadow from the feet up, as ash and dark
    gone = smooth(t, 4.0, 7.4);
    if (t > 3.8 && t < 7.6 && body) {
      const n = 60 * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const y = me.pos.y + me.height * (gone * 0.9 + Math.random() * 0.25), wisp = Math.random() < 0.12; fx.spawn({ kind: wisp ? 2 : 4, x: me.pos.x + rnd(1.3), y, z: me.pos.z + rnd(1.3), vx: rnd(0.8), vy: 1 + 2 * Math.random(), vz: rnd(0.8), life: 2.2 + Math.random(), size: wisp ? [0.3, 0.9] : [0.07, 0.05], colour: [0.02, 0.015, 0.03], alpha: wisp ? 0.22 : 0.6, grav: 0.4, drag: 0.5, spin: rnd(5) }); }
    }
    if (once('pool', 3.9)) { layPool(me.pos, me.pos, 8); pool.visible = true; poolOwn.uTrail.value = 0; poolOwn.uFeet.value = 0; say('dissolve', { p: me.pos }); }
    if (pool.visible) { poolOwn.uPower.value = smooth(t, 3.9, 4.6) * (1 - smooth(t, 7.5, 9)); poolOwn.uR.value = 4 + 2 * smooth(t, 4, 6); poolOwn.uStir.value = 1; }
    wheelShown = 1 - smooth(t, 5.5, 7.2);
    // subjugated: kept for good
    if (wild && once('end', 6.4)) {
      hud?.end(true);
      const first = !kept.tamed; kept.tamed = true; kept.ritual = false; keep();
      say('subjugated', { first });
    }
    if (once('unend', 12.5)) hud?.end(false);
    if (t > 13) { phase = 'idle'; pool.visible = false; if (body) { body.root.visible = false; body.wheel.visible = false; } gone = 0; cool = 1; }
    if (!wild && t > 7.6) { phase = 'idle'; pool.visible = false; if (body) { body.root.visible = false; body.wheel.visible = false; } gone = 0; cool = 1; }
    set(o);
  }
  const beats = new Set();
  function restoreWind() { if (windWas !== null) { U.uWind.value.z = windWas; windWas = null; } }

  // ---- the slab he threw, on its way ----
  // In the air it is a thing whoever plays can strike (rockE). What strikes it while it flies only turns it a little; but
  // in stopped time it hangs where it is, and whatever strikes it then is answered all at once as time moves: a blow, a
  // gust, fire or a blast sends it back the way it came, at him, faster; a cut splits it in two; erasure leaves nothing.
  const rockN = V(), rockW = V();
  function flyRock(dt) {
    if (thrown.held) { slab.position.copy(fistL); slab.rotation.x += dt * 0.5; return; }
    const T = other.time, stopped = Boolean(T?.stopped);
    if (thrown.on) {
      // (wound back: what struck it was in what is undone; and back to before it was thrown, it never was)
      if (T?.back > 0) { thrown.owed.length = 0; if (T.wt < thrown.wt - 1e-3) { unthrow(); return; } }
      if (stopped) thrown.still = 0.3; else thrown.still = Math.max(0, (thrown.still ?? 0) - Math.max(dt, 1 / 120));
      if (rockE.alive) { rockE.pos.copy(thrown.p).setY(thrown.p.y - rockE.height / 2); cutBy(); }
      if (!stopped && thrown.owed.length) answer();
    }
    if (thrown.on && dt > 0) {
      thrown.t += dt;
      thrown.v.y -= 14 * dt;
      const hops = Math.max(1, Math.ceil(thrown.v.length() * dt / 0.8)), back = thrown.by === 'player';
      for (let h = 0; h < hops && thrown.on; h++) {
        tmp.copy(thrown.p);
        thrown.p.addScaledVector(thrown.v, dt / hops);
        const g = Math.max(world.ground(thrown.p.x, thrown.p.z), world.water);
        // (the wall of Unlimited Void: it rings off it, and drops)
        if (!thrown.dud && (other.domain?.walls?.(thrown.p) || other.ward?.between(tmp, thrown.p, 4) >= 0)) {
          thrown.dud = true; thrown.by = null; rockOut();
          thrown.v.set(-thrown.v.x * 0.12, Math.min(0, thrown.v.y) * 0.3 - 1, -thrown.v.z * 0.12);
          impact(thrown.p, 0.3); say('crash', { p: thrown.p.clone(), big: 0.6 });
          continue;
        }
        const hitHim = back && me.alive && reachOf(me, thrown.p) < 1.6;
        const struck = hitHim || thrown.p.y < g + 0.6 || (thrown.t > 0.15 && ruin?.touches(thrown.p, 1.2)) || (!thrown.dud && !back && entities.touches(thrown.p, 1.4, me, false)) || thrown.t > 5;
        if (struck) land2(g, hitHim);
      }
    }
    if (thrown.on) {
      slab.position.copy(thrown.p); slab.rotation.x += thrown.spin.x * dt; slab.rotation.y += thrown.spin.y * dt; slab.rotation.z += thrown.spin.z * dt;
      if (dt > 0 && Math.random() < 20 * dt) fx.spawn({ kind: 2, x: thrown.p.x, y: thrown.p.y, z: thrown.p.z, life: 1, size: [0.6, 1.6], colour: thrown.by === 'player' ? [0.85, 0.75, 0.5] : [0.5, 0.44, 0.36], alpha: 0.3 });
    }
    // (the two halves of one cut in the air: they fall, harmless, and break where they come down)
    for (const half of halves) {
      if (!half.on || dt <= 0) continue;
      half.v.y -= 14 * dt; half.p.addScaledVector(half.v, dt);
      half.m.position.copy(half.p); half.m.rotation.x += half.spin.x * dt; half.m.rotation.z += half.spin.z * dt;
      const g = Math.max(world.ground(half.p.x, half.p.z), world.water);
      if (half.p.y < g + 0.3) { half.on = false; half.m.visible = false; ruin?.blast(tmp3.copy(half.p).setY(g + 0.6), 2.2, 1.2); burstAt(V(half.p.x, g, half.p.z), 0.2); say('crash', { p: half.p.clone(), big: 0.5 }); }
    }
  }
  /** It comes down: on whoever it was thrown at, or on him, thrown back; or on nothing (rung off the Void's wall). */
  function land2(g, hitHim) {
    thrown.on = false; slab.visible = false; rockOut();
    const p = thrown.p.clone(), m = thrown.mass ?? 1;
    if (thrown.dud) { ruinAt(p, 3, 1.4); burstAt(V(p.x, Math.max(g, p.y - 0.6), p.z), 0.25); say('crash', { p, big: 0.6 }); thrown.dud = false; return; }
    ruinAt(p, 6 * (0.8 + 0.2 * m), 3.2 * m, 1.8);
    if (thrown.by === 'player') {
      // (thrown back at him: it is his own weight that strikes him)
      const dir = rockW.copy(thrown.v).setY(0).normalize();
      entities.harm({ kind: 'impact', at: p, r: hitHim ? 2.2 : 2.6, amount: (hitHim ? 420 : 160) * m, dir, push: 18, from: 'player', falloff: !hitHim });
      if (hitHim && me.alive && !air2 && act?.kind !== 'stagger') begin('stagger', { heavy: true });
      white = Math.max(white, 0.12);
    } else { strike('blow', p, 2.2, 30 * m, 24, 8); strike('shock', p, 7, 8, 14, 5); }
    thrown.by = null;
    burstAt(V(p.x, Math.max(g, p.y - 0.6), p.z), 0.6 * m);
    const n = grade?.name === 'low' ? 20 : 40, timber = thrown.kind === 'timber', stone = thrown.kind !== 'slab';
    for (let i = 0; i < n; i++) fx.spawn({ kind: 4, x: p.x + rnd(1), y: p.y + rnd(0.5), z: p.z + rnd(1), vx: rnd(9), vy: 4 + 9 * Math.random(), vz: rnd(9), life: 1.8, size: [0.2, 0.25], colour: timber && i % 3 === 0 ? [0.42, 0.29, 0.18] : stone ? [0.55, 0.53, 0.5] : [0.42, 0.33, 0.24], grav: -16, drag: 0.3, spin: rnd(10) });
    say('rockHit', { p, big: hitHim ? 1 : 0.8 });
    impact(p, hitHim ? 1 : 0.7);
  }
  /** What the spells do to it that they do not do through `entities.harm`: the Cleave's sheet, the Void Lance passing. */
  function cutBy() {
    const cut = other.cleave?.lastCut;
    if (cut && cut.id !== thrown.cutSeen) {
      thrown.cutSeen = cut.id;
      const rel = tmp.copy(thrown.p).sub(cut.eye), off = Math.abs(rel.dot(cut.n)), along = rel.length(), ang = Math.atan2(rel.dot(cut.e2), rel.dot(cut.e1)), wide = 0.08 + Math.asin(Math.min(1, 1.3 / Math.max(along, 1e-3)));
      if (off < 1.3 && along < cut.reach + 1.3 && ang > -wide && ang < cut.theta + wide) thrown.owed.push({ kind: 'slash', n: cut.n.clone(), still: thrown.still > 0 });
    }
    const L = other.purple;
    if (L && L.phase === 'fly') {
      if (thrown.lanceAt && segReachOf(rockE, thrown.lanceAt, L.centre) < L.radius + 0.3) thrown.owed.push({ kind: 'void', still: thrown.still > 0 });
      (thrown.lanceAt ??= V()).copy(L.centre);
    } else thrown.lanceAt = null;
  }
  /** Time moves (or it was struck as it flies): all that struck it, answered at once, the strongest of it first. */
  function answer() {
    const o = thrown.owed.splice(0), has = (...k) => o.find((x) => k.includes(x.kind)), still = o.some((x) => x.still);
    const p = thrown.p;
    if (has('void', 'nova', 'limitless')) {
      // (erased: nothing of it is left)
      thrown.on = false; slab.visible = false; rockOut();
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.4, size: [1, 5], colour: [0.6, 0.3, 1], alpha: 0.7 });
      for (let i = 0; i < 24; i++) { const a = Math.random() * TAU, b = Math.random() * Math.PI; fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * 3, vy: Math.cos(b) * 3, vz: Math.sin(b) * Math.sin(a) * 3, life: 0.6, size: [0.12, 0.03], colour: [0.7, 0.45, 1], drag: 2 }); }
      say('erased', { p: p.clone() });
      return;
    }
    const cut = has('slash', 'shrine');
    if (cut) {
      // (cut in two: each half goes its own way, to either side of the cut, and does nobody harm)
      thrown.on = false; slab.visible = false; rockOut();
      const n = cut.n ? rockN.copy(cut.n) : rockN.set(-thrown.v.z, 0, thrown.v.x);
      if (n.lengthSq() < 1e-6) n.set(1, 0, 0);
      n.normalize();
      halves.forEach((half, i) => {
        const side = i ? 1 : -1;
        half.on = true; half.m.visible = true; half.m.geometry = slab.geometry; half.m.scale.copy(slab.scale).multiplyScalar(0.62); half.m.rotation.copy(slab.rotation);
        half.p.copy(p).addScaledVector(n, side * 0.5); half.v.copy(thrown.v).multiplyScalar(0.55).addScaledVector(n, side * 18); half.v.y = Math.max(half.v.y, 3);
        half.spin.set(rnd(8), 0, rnd(8));
      });
      for (let i = 0; i < 30; i++) fx.spawn({ kind: 1, x: p.x + rnd(0.4), y: p.y + rnd(0.4), z: p.z + rnd(0.4), vx: n.x * rnd(14), vy: rnd(6) + 2, vz: n.z * rnd(14), life: 0.35, size: [0.08, 0.02], colour: [1, 0.9, 0.8], drag: 2 });
      say('crash', { p: p.clone(), big: 0.8 }); say('swing', { p: p.clone(), big: 0.3 });
      return;
    }
    const blow = has('impact', 'wind', 'fire', 'blast', 'gravity', 'cold');
    if (!blow) return;
    if (still) {
      // (struck while it hung in stopped time: back the way it came, at him, faster than it went, and harder)
      const sp = Math.max(42, thrown.v.length() * 1.25), aim = tmp.set(me.pos.x + vel.x * 0.3, me.pos.y + me.height * 0.5, me.pos.z + vel.z * 0.3);
      const d = aim.distanceTo(p), tt = Math.max(0.08, d / sp);
      thrown.v.copy(aim).sub(p).normalize().multiplyScalar(sp); thrown.v.y += 0.5 * 14 * tt;
      thrown.by = 'player'; thrown.t = 0; thrown.spin.multiplyScalar(2); rockOut();
      for (let i = 0; i < 36; i++) { const a = Math.random() * TAU, b = Math.random() * Math.PI; fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * 12, vy: Math.cos(b) * 9 + 2, vz: Math.sin(b) * Math.sin(a) * 12, life: 0.3 + 0.3 * Math.random(), size: [0.1, 0.02], colour: [1, 0.85, 0.4], drag: 2, grav: -6 }); }
      fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.22, size: [2, 7], colour: [1, 0.85, 0.5], alpha: 0.7 });
      inkFor = Math.max(inkFor, 0.06); shake = Math.max(shake, 0.6);
      say('returned', { p: p.clone() });
      return;
    }
    // (struck as it flies: turned a little, no more)
    if (blow.kind !== 'impact' && blow.kind !== 'wind') return;
    const by = o.reduce((a, x) => a + (x.push ?? 0), 0), d = blow.dir;
    if (!d) return;
    const a0 = Math.atan2(thrown.v.x, thrown.v.z), a1 = Math.atan2(d.x, d.z), turn = clamp(wrap(a1 - a0), -0.44, 0.44) * Math.min(1, by / 20), vh = Math.hypot(thrown.v.x, thrown.v.z);
    thrown.v.x = Math.sin(a0 + turn) * vh; thrown.v.z = Math.cos(a0 + turn) * vh;
    for (let i = 0; i < 10; i++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: rnd(8), vy: rnd(6), vz: rnd(8), life: 0.25, size: [0.07, 0.02], colour: [1, 0.85, 0.4], drag: 2 });
    say('deflect', { p: p.clone() });
  }
  function drawArc(k) {
    const R = 2 + 70 * ease(Math.min(1, k / 0.22)), inner = Math.max(0, R - 9), p = arcGeo.attributes.position;
    for (let i = 0; i <= ARC_N; i++) {
      const a = (i / ARC_N) * 2.3, cx = Math.cos(a), sx = Math.sin(a);
      const dx = arcA.x * cx + arcB.x * sx, dz = arcA.z * cx + arcB.z * sx;
      p.setXYZ(i * 2, arcC.x + dx * inner, arcC.y, arcC.z + dz * inner); p.setXYZ(i * 2 + 1, arcC.x + dx * R, arcC.y, arcC.z + dz * R);
    }
    p.needsUpdate = true; arc.visible = true;
    arc.material.uniforms.uPower.value = (1 - smooth(k, 0.25, 0.9)) * 1.6;
  }
  function drawSweep() {
    const k = act?.kind, on = k === 'swing' || k === 'chop' || k === 'parry' || k === 'worldcut' || (k === 'leap' && act.landed);
    if (!on) { sweep.visible = false; trail.length = 0; return; }
    // (the oldest of them is used again for the newest)
    { const e = trail.length >= SWEEP ? trail.shift() : [V(), V()]; e[0].copy(blade0).lerp(blade1, 0.2); e[1].copy(blade1); trail.push(e); }
    if (trail.length < 2) return;
    const p = swGeo.attributes.position;
    for (let i = 0; i < SWEEP; i++) { const e = trail[Math.max(0, trail.length - SWEEP + i)] ?? trail[0]; p.setXYZ(i * 2, e[0].x, e[0].y, e[0].z); p.setXYZ(i * 2 + 1, e[1].x, e[1].y, e[1].z); }
    p.needsUpdate = true;
    const speed = trail.length > 1 ? trail[trail.length - 1][1].distanceTo(trail[trail.length - 2][1]) : 0;
    sweep.visible = speed > 0.12; sweep.material.uniforms.uPower.value = Math.min(1.4, speed * 1.6);
  }
  return api;
}

/**
 * The Ten Shadows, as the spell has it: two of him, one shape. The wild one is the ritual; the other is theirs, once
 * the wild one has been brought down. Which the button calls is which they have chosen (`=` again with it in hand, or
 * Settings): at their side, or the ritual. Both can be out at once, and then theirs fights the wild one.
 * What they do to the world and the eye is the stronger of the two; whatever is asked of "him" (his life, what he has
 * learned, where he is) is asked of the wild one, if he is there.
 */
export function createMahoraga(o) {
  // (his shape, worked out away from the page as soon as the meadow is up: once, for both)
  const shape = new Promise((resolve) => {
    try {
      const w = new Worker(new URL('./mahoraga-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { resolve(e.data); w.terminate(); };
      w.onerror = (e) => { console.warn('worked out on the page instead:', e.message); w.terminate(); setTimeout(() => resolve(null), 0); };
      setTimeout(() => w.postMessage(0), 600);
    } catch { setTimeout(() => resolve(null), 600); }
  });
  const wildOne = createShikigami({ ...o, role: 'wild', shape }), allyOne = createShikigami({ ...o, role: 'ally', shape });
  const both = [wildOne, allyOne];
  const asAlly = () => Boolean(kept.tamed) && !kept.ritual;
  // (the one the button is for: the one whose words are being said; else the one they have chosen)
  const active = () => both.find((m) => m.phase === 'ritual') ?? (asAlly() ? allyOne : wildOne);
  const most = (k) => Math.max(wildOne[k], allyOne[k]);
  const say = (what, x = {}) => o.heard?.('mahoraga', { what, ...x });
  return {
    wild: wildOne, ally: allyOne,
    // The playable Shapeshifter shares the sculpted geometry already made for both summons.
    shape,
    get entity() { return wildOne.entity; }, get adapt() { return wildOne.adapt; },
    get phase() { return active().phase; },
    get ready() { return wildOne.ready && allyOne.ready; }, whenReady: Promise.all([wildOne.whenReady, allyOne.whenReady]),
    get tamed() { return Boolean(kept.tamed); }, set tamed(v) { kept.tamed = Boolean(v); if (!v) kept.ritual = false; keep(); },
    get ritual() { return Boolean(kept.ritual); }, set ritual(v) { kept.ritual = Boolean(v); keep(); },
    /** Once he is theirs: his coming as theirs, or the ritual fought again (not while words are being said). */
    toggle() { if (!kept.tamed || both.some((m) => m.phase === 'ritual')) return false; kept.ritual = !kept.ritual; keep(); say('order', {}); return true; },
    /** What the spell is called where it is shown; and what pressing its key again would do, for whoever has not found it out. */
    get label() { return !kept.tamed ? 'Mahoraga' : kept.ritual ? 'Mahoraga · the ritual' : 'Mahoraga · at your side'; },
    get tip() {
      if (!kept.tamed) return '';
      if (kept.ritual) return allyOne.phase === 'ally' ? 'Hold to call the ritual: yours will fight it · = again: yours' : 'Hold to call the ritual · = again: at your side';
      return allyOne.phase === 'ally' ? 'Click: he strikes where you aim · hold: he goes · = again: the ritual' : 'Hold to call him to your side · = again: the ritual';
    },
    get busy() { return both.some((m) => m.busy); },
    get debug() { return wildOne.debug; },
    get life() { return wildOne.life; },
    get charge() { return most('charge'); }, get sign() { return most('sign'); },
    get locked() { return wildOne.locked || allyOne.locked; },
    get pace() { return Math.min(wildOne.pace, allyOne.pace); }, get fov() { return wildOne.fov + allyOne.fov; }, get shake() { return wildOne.shake + allyOne.shake; },
    get dark() { return most('dark'); }, get tint() { return (wildOne.dark >= allyOne.dark ? wildOne : allyOne).tint; }, get gloom() { return most('gloom'); }, get white() { return most('white'); },
    get ink() { return wildOne.ink || allyOne.ink; },
    get shockP() { return most('shockP'); }, get shockR() { return (wildOne.shockP >= allyOne.shockP ? wildOne : allyOne).shockR; }, get centre() { return (wildOne.shockP >= allyOne.shockP ? wildOne : allyOne).centre; },
    get hush() { return most('hush'); }, get near() { return most('near'); }, get presence() { return most('presence'); },
    get at() { return wildOne.entity.alive || wildOne.busy ? wildOne.at : allyOne.at; },
    get view() { return wildOne.view.k >= allyOne.view.k ? wildOne.view : allyOne.view; },
    hold(...a) { active().hold(...a); },
    cancel() { for (const m of both) m.cancel(); },
    clear() { for (const m of both) m.clear(); },
    attach(spells) { for (const m of both) m.attach(spells); },
    /** Theirs, at their side: told how to fight. */
    command(kind) { return allyOne.command(kind); },
    get stance() { return allyOne.stance; },
    warm() {},
    /** What is shown of him over the view, painted once while the game loads. */
    warmHud(on) { sharedHud?.warm(on); },
    update(dt, realDt) { for (const m of both) m.update(dt, realDt); },
  };
}

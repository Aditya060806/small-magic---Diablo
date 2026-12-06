// Earth magic: circles written on the ground, and out of each a pillar of rock that goes after the rival.
//
// Held, the look writes circles of runes on the ground where it falls, one wherever it has gone far enough from the
// last (as many as eight), each glowing the colour of hot earth. Let go, and out of each, one after another, a pillar
// of rock breaks from the ground: it rises, and bends after the rival wherever it goes, and does not stop until it
// reaches it (or, with no rival, the place the look was on), and there it strikes and throws it. Through what is
// built it smashes its way.
//
// The pillars are of rock: pieces of the physics, laid one on the next as each grows (ruin.rock). They stand until
// something breaks them, and are never taken away by time; and broken somewhere along its length, all of a pillar
// comes down: on its way to its mark as well (a pillar coming at you can be struck down), and then it goes no further.
import * as THREE from 'three';
import { createDragons } from './earth-dragon.js';
import { createAirRings } from './air-ring.js';
import { createSheaths } from './speed-sheath.js';

/** Circles: how big (m), how far apart at least (m), how many at most. */
const CIRCLE_R = 1.5, APART = 3.2, MOST = 8;
/** Pillars: how fast each grows (m/s), how hard it turns after its mark (rad/s at first, and more each second), how long each piece is (m), how many pieces at most, how near is a strike (m), how far apart they start (s). */
const SPEED = 34, TURN = 2.5, TURN_MORE = 9, SEG = 2.4, LONGEST = 45, NEAR = 2, STAGGER = 0.09;
/** The spike at a pillar's head: how long, how broad at its foot (m). */
const SPIKE_L = 4.2, SPIKE_R = 1.35;
/** Dragons (a fight with the boss): how fast each breaks out, and how fast it goes at most (m/s), and over how long it comes to that (s); how far it goes at most (m); how long after its bite it stands before it bursts (s). */
const D_SLOW = 19, D_BREAKS = 58, D_STRIKES = 105, D_DIVES = 0.44, D_FAR = 146, D_STANDS = 0.04;
/** Its bursts: how many times faster it goes at the instant of one (it falls off after, so fast a second); how much it slows as it gathers for one; and never faster than this. */
const D_GATHERS = 1.5, D_KICK = 3.6, D_KICK_FADES = 7.5, D_COILS = 0.55, D_FASTEST = 175;
/** Their ways: each of a volley has its own, on a fan round the straight way to the mark, from so near the level on one side to as near it on the other (rad); how far out the fan reaches (of the way there; m at least and at most), and how high over the straight way the lowest goes (m); how far each winds round its own way as it goes (m at most), and how long one winding is (m). */
const D_FAN = 0.3, D_SIDE = 0.8, D_SIDE_MIN = 8, D_SIDE_MAX = 44, D_HIGH = 0.42, D_HIGH_MIN = 5, D_HIGH_MAX = 22, D_OVER = 4, D_WIND = 4, D_WAVE = 52;

export function createEarth({ scene, world, ruin, fx, camera, heard, dragons = false }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = fx.rnd;
  const pool = dragons && scene ? createDragons({ scene, most: MOST * 3, ground: (x, z) => Math.max(world.ground(x, z), world.water) }) : null;
  const booms = pool ? createAirRings({ scene }) : null;
  const sheaths = pool ? createSheaths({ scene }) : null;
  let warming = 0, warmed = null;
  // ---- the spikes: a point of rock at each pillar's head, going with it as it grows, gone when it comes down ----
  const spikeGeo = new THREE.ConeGeometry(SPIKE_R, SPIKE_L, 6, 1); spikeGeo.translate(0, SPIKE_L / 2, 0);
  const spikeMat = new THREE.MeshStandardMaterial({ color: '#7d6c58', roughness: 0.95, flatShading: true });
  const spikes = Array.from({ length: MOST * 2 }, () => { const m = new THREE.Mesh(spikeGeo, spikeMat); m.visible = false; m.castShadow = true; scene?.add(m); return m; });
  let spikeNext = 0;
  const UPV = V(0, 1, 0);
  const placeSpike = (P) => { if (!P.spike) return; P.spike.position.copy(P.head); P.spike.quaternion.setFromUnitVectors(UPV, P.v); P.spike.visible = true; };
  // ---- the circles: flat quads on the ground, each drawn with its runes ----
  const POOL = MOST * 2;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3);
  for (const a of [aC, aS]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aC', aC); g.setAttribute('aS', aS);
  g.instanceCount = POOL;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uNow: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aC; attribute vec3 aS; uniform float uNow; varying vec2 vP; varying vec3 vS; varying float vAge;
      void main() {
        // (aC: where, and how big; aS: when it was written, when it broke (or -99), its seed)
        vP = position.xz; vS = aS; vAge = uNow - aS.x;
        float grow = smoothstep(0.0, 0.18, vAge);
        vec3 p = aC.xyz + vec3(position.x, 0.0, position.z) * aC.w * mix(0.4, 1.0, grow);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNow; varying vec2 vP; varying vec3 vS; varying float vAge;
      float hash(float x) { return fract(sin(x * 91.7 + vS.z) * 43758.5); }
      void main() {
        if (vS.x < -50.0) discard;
        float r = length(vP), a = atan(vP.y, vP.x);
        if (r > 1.0) discard;
        // rings, an outer band of runes, spokes, a square turned within: drawn in light
        float ring = 1.0 - smoothstep(0.0, 0.025, abs(r - 0.95)) + 1.0 - smoothstep(0.0, 0.02, abs(r - 0.72)) + 1.0 - smoothstep(0.0, 0.02, abs(r - 0.3));
        float slot = floor((a + 3.14159) / 6.28318 * 28.0), u = fract((a + 3.14159) / 6.28318 * 28.0);
        float rune = step(0.78, r) * step(r, 0.9) * step(0.2, u) * step(u, 0.8) * step(0.45, hash(slot)) * (1.0 - step(0.35, abs(fract((r - 0.78) / 0.12 * (1.0 + floor(hash(slot + 9.0) * 3.0))) - 0.5) * 2.0 - 0.6));
        float spoke = (1.0 - smoothstep(0.0, 0.03, abs(fract((a + uNow * 0.3) / 6.28318 * 6.0) - 0.5) * 2.0 * r * 3.0)) * step(0.3, r) * step(r, 0.72);
        vec2 q = mat2(cos(uNow * 0.4), -sin(uNow * 0.4), sin(uNow * 0.4), cos(uNow * 0.4)) * vP;
        float sq = (1.0 - smoothstep(0.0, 0.02, abs(max(abs(q.x), abs(q.y)) - 0.5))) * step(r, 0.72);
        float m = clamp(ring + rune + spoke * 0.6 + sq, 0.0, 1.5);
        float on = smoothstep(0.0, 0.18, vAge);
        // (as its pillar breaks out of it, it flares and goes out)
        float gone = vS.y > -50.0 ? clamp((uNow - vS.y) / 0.6, 0.0, 1.0) : 0.0, flare = vS.y > -50.0 ? exp(-(uNow - vS.y) * 6.0) : 0.0;
        vec3 col = vec3(1.6, 0.9, 0.35) * m * (1.0 + 2.5 * flare) + vec3(0.6, 0.3, 0.1) * (1.0 - r) * 0.25;
        gl_FragColor = vec4(col * on * (1.0 - gone), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  scene.add(mesh);
  aS.array.fill(-99); aS.needsUpdate = true;

  const hooks = { rival: null, block: null, impact: null, wrote: null, loosed: null, dropped: null };
  const circles = [], pillars = [];
  let phase = 'idle', clock = 0, slot = 0, shake = 0, wait = 0;
  const mark = V(), tmp = V(), tmp2 = V();

  function writeCircle(c) { aC.array.set([c.p.x, c.p.y, c.p.z, CIRCLE_R], c.i * 4); aS.array.set([c.born, c.broke, c.seed], c.i * 3); aC.needsUpdate = aS.needsUpdate = true; }
  /** Where the look meets the ground, near enough to write on (or nothing). */
  function onGround(eye, dir) {
    const hit = world.aim(eye, dir, 60);
    if (hit.none || hit.dist > 60) return null;
    return V(hit.point.x, Math.max(world.ground(hit.point.x, hit.point.z), world.water) + 0.08, hit.point.z);
  }
  /** What a pillar goes after now: the rival, if there is one; else the place the look was on. */
  const goal = (out) => { const r = hooks.rival; return r?.present ? out.set(r.feet.x, r.feet.y + 1.1, r.feet.z) : out.copy(mark); };

  /** A pillar breaks out of a circle. */
  function rise(c) {
    c.broke = clock; writeCircle(c);
    heard?.(pool ? 'dragon' : 'golem', { what: pool ? 'rise' : 'step', x: c.p.x, z: c.p.z });
    shake = Math.max(shake, 0.5);
    // (the ground round it breaks, and is thrown: not dug, since digging lets go of all that stands near, its neighbours' pillars too)
    ruin?.heave(c.p.x, c.p.z, 2.2, { sods: 4, clods: 10, power: 0.45 });
    for (let k = 0; k < 30; k++) fx.spawn({ kind: 2, x: c.p.x + rnd(1.6), y: c.p.y + 0.3, z: c.p.z + rnd(1.6), vx: rnd(3), vy: 1 + 3 * Math.random(), vz: rnd(3), life: 1.2 + Math.random(), size: [0.6, 2.4], colour: [0.55, 0.45, 0.36], alpha: 0.35, drag: 1 });
    const D = pool?.spawn() ?? null;
    if (D) {
      // (a dragon: more of the ground is thrown where it breaks out, and its back is turned from what it goes after)
      ruin?.heave(c.p.x, c.p.z, 3.4, { sods: 6, clods: 14, power: 0.7 });
      const g0 = goal(tmp), away = V(c.p.x - g0.x, 0, c.p.z - g0.z), far0 = Math.max(4, away.length()); if (away.lengthSq() < 1e-4) away.set(1, 0, 0); away.normalize();
      // (its own way: where on the fan, and so how far to one side and how high; and how it winds as it goes)
      const lane = c.lane ?? { th: Math.PI * (0.3 + 0.4 * Math.random()), ph: Math.random() * 6.283, hand: Math.random() < 0.5 ? -1 : 1 };
      // (no two alike: how far out, how high, where its top is, how it winds, how quick it is)
      const some = (a, b) => a + (b - a) * Math.random(), wide = Math.min(D_SIDE_MAX, Math.max(D_SIDE_MIN, far0 * D_SIDE)) * some(0.88, 1.12), tall = Math.min(D_HIGH_MAX, Math.max(D_HIGH_MIN, far0 * D_HIGH)) * some(0.8, 1.2);
      const head = c.p.clone().setY(c.p.y - 0.15);
      const P = { head, v: V(0, 1, 0), s0: head.clone(), across: V(away.z, 0, -away.x), side: Math.cos(lane.th) * wide, high: D_OVER + Math.sin(lane.th) * tall, wind: Math.min(D_WIND, 1 + far0 * 0.09) * some(0.7, 1.25), wave: D_WAVE * some(0.8, 1.3), on: some(1.45, 1.85), top: some(0.66, 0.86), quick: some(0.86, 1.14), beat: some(0, 6.283), stands: D_STANDS + some(0, 0.1), speed: 0, kicks: [], kn: 0, kick: 0, ph: lane.ph, hand: lane.hand, u: 0, t: 0, since: 0, gone: 0, after: 0, fell: false, segs: [], done: false, broken: -1, spike: null, dragon: D };
      // (how long its way is, and so where along it its bursts come)
      { let len = 0; way(P, g0, 0, side); for (let k = 1; k <= 32; k++) { way(P, g0, k / 32, aim); len += aim.distanceTo(side); side.copy(aim); } P.kicks = [some(0.28, 0.34), some(0.53, 0.59), some(0.78, 0.84)].map((f) => f * len); }
      D.begin(P.head, P.v, away); pillars.push(P);
      booms.spawn(V(c.p.x, c.p.y + 0.6, c.p.z), V(0, 1, 0), 12, { life: 0.5, gain: 0.8 }); D.roar(0.35);
      return;
    }
    pillars.push({ head: c.p.clone().setY(c.p.y - 0.15), v: V(0, 1, 0), t: 0, since: 0, segs: [], done: false, broken: -1, spike: spikes[spikeNext++ % spikes.length] });
  }
  /** A volley's ways, given out as it is loosed: each circle its own place on the fan, in the order they stand across the way to the mark, so that no dragon's way crosses another's; and they wind the same way round, a little out of step. */
  function lanes(list) {
    if (!pool || !list.length) return;
    const g0 = goal(tmp), mid = V(); for (const c of list) mid.add(c.p); mid.multiplyScalar(1 / list.length);
    const ax = V(mid.z - g0.z, 0, g0.x - mid.x); if (ax.lengthSq() < 1e-4) ax.set(1, 0, 0); ax.normalize();
    const order = [...list].sort((a, b) => a.p.dot(ax) - b.p.dot(ax)), ph = Math.random() * 6.283, hand = Math.random() < 0.5 ? -1 : 1;
    order.forEach((c, k) => { const f = order.length > 1 ? k / (order.length - 1) : 0.3 + 0.4 * Math.random(); c.lane = { th: Math.PI - D_FAN - f * (Math.PI - 2 * D_FAN) + (order.length > 1 ? rnd(0.22 * (Math.PI - 2 * D_FAN) / (order.length - 1)) : 0), ph: ph + k * 0.6 + rnd(0.5), hand }; });
  }
  /** Where a dragon's way is, so far along it (0 where it breaks out, 1 at its mark `g`): it rears up out of the ground, swings out to its own side and over, and comes down and in on its mark; winding round that way as it goes. */
  function way(P, g, u, out) {
    const sp = Math.sin(Math.PI * u), w = P.wind * sp, ps = P.ph + P.hand * (P.gone / P.wave) * 6.283;
    // (out to its side it goes slowly at first, as it rears; and it comes in on its mark from that side, not from behind it)
    out.copy(P.s0).lerp(g, Math.pow(u, P.on)).addScaledVector(P.across, P.side * Math.pow(sp, 1.4 - 0.4 * u) + w * Math.cos(ps));
    out.y += P.high * Math.sin(Math.PI * Math.pow(u, P.top)) + 0.6 * w * Math.sin(ps);
    return out;
  }
  /** Where a timber of a dead dragon comes down: dust. */
  const thud = (x, y, z) => { heard?.('dragon', { what: 'land', x, z }); for (let k = 0; k < 3; k++) fx.spawn({ kind: 2, x: x + rnd(0.8), y: y + 0.3, z: z + rnd(0.8), vx: rnd(3.5), vy: 0.4 + Math.random(), vz: rnd(3.5), life: 0.9 + 0.8 * Math.random(), size: [0.5, 2.2], colour: [0.5, 0.42, 0.33], alpha: 0.3, drag: 1.6 }); };
  /** A dragon bursts forward: a ring of pressed air is left where its head was, and a second behind it; dust is thrown out all round; it roars, and a swelling runs back down it. */
  function boom(P, big) {
    const D = P.dragon, p = P.head, v = P.v;
    booms.spawn(p, v, 19 * big, { life: 0.5 }); booms.spawn(V().copy(p).addScaledVector(v, -4), v, 11 * big, { life: 0.42, wait: 0.07, gain: 0.75 });
    side.set(v.z, 0, -v.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); aim.crossVectors(v, side);
    for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283 + rnd(0.2), c = Math.cos(a), sn = Math.sin(a), sp = 17 + rnd(5); fx.spawn({ kind: 2, x: p.x + (side.x * c + aim.x * sn) * 1.6, y: p.y + (side.y * c + aim.y * sn) * 1.6, z: p.z + (side.z * c + aim.z * sn) * 1.6, vx: (side.x * c + aim.x * sn) * sp, vy: (side.y * c + aim.y * sn) * sp, vz: (side.z * c + aim.z * sn) * sp, life: 0.45 + 0.3 * Math.random(), size: [0.7, 2.6], colour: [0.72, 0.68, 0.62], alpha: 0.26, drag: 3.5 }); }
    D.roar(0.34); D.surge();
    heard?.('dragon', { what: 'burst', x: p.x, z: p.z, kn: P.kn, big });
    shake = Math.max(shake, 0.4 * big * Math.max(0.25, 1 - p.distanceTo(camera.position) / 70));
  }
  /** A dragon, this frame: it goes along its way after its mark, its mouth opening as it nears; and bites. Then it stands a moment, bursts, and falls. */
  const side = V(), aim = V();
  function dragon(P, n, dt) {
    const D = P.dragon;
    if (P.done) {
      P.after += dt;
      if (!P.fell && P.after > P.stands) { P.fell = true; D.onLand = thud; D.crumble(Math.min(13, P.speed * 0.1)); heard?.('dragon', { what: 'crumble', x: P.head.x, z: P.head.z }); shake = Math.max(shake, 0.35); }
      // (dust where the breaking has got to along it)
      const c = P.fell ? D.breaking : null;
      if (c) for (let k = 0; k < 3; k++) fx.spawn({ kind: 2, x: c.x + rnd(1.4), y: c.y + rnd(1.2), z: c.z + rnd(1.4), vx: rnd(4), vy: rnd(2.5), vz: rnd(4), life: 1 + Math.random(), size: [0.8, 3], colour: [0.5, 0.42, 0.33], alpha: 0.3, drag: 1.2 });
      if (D.gone) pillars.splice(n, 1);
      return;
    }
    P.t += dt;
    // (how fast: out of the ground with a burst, slowing as it comes over its top; then down on its mark, faster and faster the nearer it is; and all the while in surges, as it winds)
    const g0 = goal(tmp), dive = Math.max(0, (P.u - D_DIVES) / (1 - D_DIVES)), surge = Math.sin((P.gone / P.wave) * 12.566 + P.beat);
    // (and its bursts: before each it gathers, slowing; then it springs, many times faster at once, and that falls off)
    const next = P.kicks[P.kn] ?? 1e9, coil = THREE.MathUtils.smoothstep(P.gone, next - 5, next);
    if (P.gone >= next) { P.kn++; P.kick = 1; P.coiled = false; boom(P, 0.8 + 0.2 * P.kn); }
    P.kick *= Math.exp(-dt * D_KICK_FADES);
    const speed = P.speed = Math.min(D_FASTEST, P.quick * (D_SLOW + (D_BREAKS - D_SLOW) * (1 - THREE.MathUtils.smoothstep(P.u, 0, 0.3)) + (D_STRIKES - D_SLOW) * Math.pow(dive, 2.6)) * (1 + 0.12 * (1 - dive) * surge) * (1 - D_COILS * coil * (P.gone < next ? 1 : 0)) * (1 + D_KICK * P.kick));
    if (!P.coiled && next < 1e8 && P.gone >= next - 5 && P.gone < next) { P.coiled = true; heard?.('dragon', { what: 'coil', x: P.head.x, z: P.head.z, eta: (D_GATHERS * (next - P.gone)) / Math.max(4, speed) }); }
    // (so far along its way as that speed takes it; and never into the land: it is lifted over it)
    const u1 = Math.min(1, P.u + 0.003), per = way(P, g0, u1, aim).distanceTo(way(P, g0, P.u, side)) / Math.max(1e-5, u1 - P.u);
    P.u = Math.min(1, P.u + (speed * dt) / Math.max(1, per));
    way(P, g0, P.u, aim);
    {
      const lift = Math.max(world.ground(aim.x, aim.z), world.water) + 1.7 - aim.y, k = THREE.MathUtils.smoothstep(P.u, 0.1, 0.25) * (1 - THREE.MathUtils.smoothstep(P.u, 0.9, 1));
      aim.y += k * 0.5 * (lift + Math.sqrt(lift * lift + 4));
    }
    const step = aim.distanceTo(P.head);
    if (step > 1e-5) P.v.copy(aim).sub(P.head).multiplyScalar(1 / step);
    P.head.copy(aim); P.gone += step;
    const far = P.head.distanceTo(g0);
    if (ruin?.touches(P.head, 1.6, true)) ruin.blast(P.head, 3, 1.6);
    {
      const k = api.plain ? 0 : THREE.MathUtils.smoothstep(speed, 34, 150);
      P.fast = (P.fast ?? 0) + (k - (P.fast ?? 0)) * Math.min(1, dt * (k > (P.fast ?? 0) ? 22 : 5)); D.fast(P.fast);
      P.sheath ??= sheaths.take(); if (P.sheath) sheaths.wear(P.sheath, P.head, P.v, api.plain ? 0 : speed);
      if (P.fast > 0.08) fx.spawn({ kind: 6, x: P.head.x + P.v.x * 1.5, y: P.head.y + P.v.y * 1.5, z: P.head.z + P.v.z * 1.5, life: 0.07, size: [3 + 7 * P.fast, 3 + 7 * P.fast], colour: [1, 0.62, 0.2], alpha: 0.5 * P.fast });
      const n = 190 * P.fast * P.fast * dt;
      side.set(P.v.z, 0, -P.v.x); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); aim.crossVectors(P.v, side);
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
        const f = Math.random() * 6.283, c = Math.cos(f), sn = Math.sin(f), r = 2.6 + 4.5 * Math.random(), b = 10 * Math.random(), sp = 25 + 45 * P.fast;
        fx.spawn({ kind: 5, x: P.head.x - P.v.x * b + (side.x * c + aim.x * sn) * r, y: P.head.y - P.v.y * b + (side.y * c + aim.y * sn) * r, z: P.head.z - P.v.z * b + (side.z * c + aim.z * sn) * r, vx: -P.v.x * sp, vy: -P.v.y * sp, vz: -P.v.z * sp, life: 0.16 + 0.16 * Math.random(), size: [0.045, 0.045], colour: [1, 0.9, 0.66], alpha: 0.55, rot: 45 + 70 * Math.random() });
      }
    }
    D.advance(P.head, P.v, dt); D.jaw(far < 22 ? 1 : dive > 0.35 ? 0.5 : coil > 0.5 ? 0 : 0.14);
    // earth falls from it as it goes
    P.since += step;
    while (P.since >= 3) { P.since -= 3; fx.spawn({ kind: 2, x: P.head.x - P.v.x * 6 + rnd(1.2), y: P.head.y - P.v.y * 6 + rnd(1.2), z: P.head.z - P.v.z * 6 + rnd(1.2), vx: rnd(1.5), vy: -1, vz: rnd(1.5), life: 1.1 + Math.random(), size: [0.6, 2.2], colour: [0.5, 0.42, 0.33], alpha: 0.26, drag: 1 }); }
    if (P.u >= 1 || far <= NEAR || P.gone >= D_FAR) { strike(P); D.bite(); }
  }
  /** Every pillar still standing is held fast again (one of them has just smashed through something, and that rouses what is near). */
  const keepAll = () => { for (const Q of pillars) if (Q.broken < 0) for (const sg of Q.segs) ruin.keep(sg.k); };
  /** A pillar reaches what it went after: it strikes. */
  function strike(P) {
    P.done = true;
    if (P.sheath) { sheaths.drop(P.sheath); P.sheath = null; P.dragon?.fast(0); }
    const p = P.head;
    heard?.(P.dragon ? 'dragon' : 'golem', { what: P.dragon ? 'strike' : 'slam', x: p.x, z: p.z });
    if (P.dragon && P.v.lengthSq() > 0.5) booms.spawn(p, P.v, 26, { life: 0.55 });
    shake = Math.max(shake, 0.9 * Math.max(0.3, 1 - p.distanceTo(camera.position) / 50));
    // (only what is built is broken where it strikes; and its own pieces, roused by that, are kept standing)
    if (ruin?.touches(p, 1.2, true)) { ruin.blast(p, 2.2, 1.6); keepAll(); }
    const r = hooks.rival;
    if (r?.present && p.distanceTo(tmp.set(r.feet.x, r.feet.y + 1.1, r.feet.z)) < NEAR + 1 && !hooks.block?.(V().copy(p).addScaledVector(P.v, -3), p)) { tmp2.copy(P.v).multiplyScalar(22); tmp2.y = Math.max(tmp2.y, 8); r.knock?.(tmp2); r.warded?.(8); hooks.impact?.(p.clone()); }
    for (let k = 0; k < 40; k++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: P.v.x * 6 + rnd(7), vy: 2 + rnd(6), vz: P.v.z * 6 + rnd(7), life: 0.4 + 0.4 * Math.random(), size: [0.08, 0.02], colour: [1, 0.75, 0.4], grav: -9, drag: 1 });
    for (let k = 0; k < 10; k++) fx.spawn({ kind: 2, x: p.x + rnd(1), y: p.y, z: p.z + rnd(1), vx: rnd(3), vy: 1 + 2 * Math.random(), vz: rnd(3), life: 1.5 + Math.random(), size: [0.8, 2.6], colour: [0.55, 0.47, 0.4], alpha: 0.35, drag: 1 });
  }

  const api = {
    get phase() { return phase; },
    /** While it is held: circles being written. */
    get drawing() { return phase === 'draw'; },
    get charge() { return circles.filter((c) => c.broke < -50).length / MOST; },
    get shake() { return shake; },
    /** (for checks) */
    get dragons() { return pool; },
    /** (for checks: the dragons as they are without what speed puts on them, to lay beside how they are with it) */
    plain: false,
    /** The pillars as they are (for checks): where each head is, how many pieces, whether it has struck. */
    get pillars() { return pillars.map((P) => ({ head: P.head.clone(), segs: P.segs.length, done: P.done, broken: P.broken, dragon: !!P.dragon, rings: P.dragon?.rings ?? 0, falling: P.dragon?.falling ?? -1, key: P, kn: P.kn ?? 0, u: P.u ?? 0, speed: P.speed ?? 0, gone: P.gone ?? 0, fell: !!P.fell, mid: P.segs.length ? P.head.clone().addScaledVector(P.v, -SEG * P.segs.length * 0.5) : null })); },
    /** Whom the pillars go after: { present, feet, knock(v), warded() }. */
    set rival(r) { hooks.rival = r; },
    /** A ward between: fn(a, b) says whether one stands between a and b (then the blow is taken by it). */
    set block(fn) { hooks.block = fn; },
    /** Told where a pillar's blow lands on whom it went after: fn(p). */
    set impact(fn) { hooks.impact = fn; },
    /** Two players: told of each circle written (fn(where)), of their loosing (fn()), of their loss (fn()). */
    set wrote(fn) { hooks.wrote = fn; }, set loosed(fn) { hooks.loosed = fn; }, set dropped(fn) { hooks.dropped = fn; },
    /** A circle written at p, by one who has no look to write with (the rival). */
    circleAt(p) {
      const at = V(p.x, Math.max(world.ground(p.x, p.z), world.water) + 0.08, p.z), c = { i: slot++ % POOL, p: at, born: clock, broke: -99, seed: Math.random() * 50, at: 0 };
      circles.push(c); writeCircle(c); heard?.('constellation', { what: 'write' });
    },
    /** Every circle written and not yet broken opens, one after another. */
    loose() { const list = circles.filter((c) => c.broke < -50 && !c.waiting); lanes(list); if (pool && list.length) heard?.('dragon', { what: 'loose', n: list.length, x: list[0].p.x, z: list[0].p.z }); list.forEach((c, n) => { c.at = clock + n * STAGGER; c.waiting = true; }); },
    /** Each frame while it is in hand: the button, the eye and the way it looks. Held, it writes; let go, the pillars rise. */
    hold(down, eye, dir) {
      if (down && phase === 'idle' && wait <= 0) { phase = 'draw'; heard?.('constellation', { what: 'begin' }); }
      if (phase !== 'draw') return;
      const at = onGround(eye, dir);
      if (at) {
        mark.copy(at);
        const fresh = circles.filter((c) => c.broke < -50);
        if (fresh.length < MOST && !fresh.some((c) => c.p.distanceTo(at) < APART)) {
          const c = { i: slot++ % POOL, p: at, born: clock, broke: -99, seed: Math.random() * 50, at: 0 };
          circles.push(c); writeCircle(c); hooks.wrote?.(at);
          heard?.('constellation', { what: 'write' });
          for (let k = 0; k < 16; k++) fx.spawn({ kind: 3, x: at.x + rnd(CIRCLE_R), y: at.y + 0.1, z: at.z + rnd(CIRCLE_R), vy: 0.6 + Math.random(), life: 0.5, size: [0.08, 0.02], colour: [1, 0.7, 0.35] });
        }
      }
      if (!down) {
        // let go: each circle in turn breaks open and its pillar rises
        phase = 'idle'; wait = 0.3; hooks.loosed?.();
        { const list = circles.filter((c) => c.broke < -50); lanes(list); if (pool && list.length) heard?.('dragon', { what: 'loose', n: list.length, x: list[0].p.x, z: list[0].p.z }); list.forEach((c, n) => { c.at = clock + n * STAGGER; c.waiting = true; }); }
      }
    },
    /** It is put away (another spell taken up) while circles are being written: they rise as they are. */
    cancel() { if (phase === 'draw') api.hold(false, camera.position, camera.getWorldDirection(tmp)); },
    /** What was being written comes to nothing (they were struck as they wrote): the circles not yet opened are gone. */
    drop() { if (phase === 'draw') hooks.dropped?.(); phase = 'idle'; for (let i = circles.length - 1; i >= 0; i--) if (circles[i].broke < -50) { aS.array[circles[i].i * 3] = -99; circles.splice(i, 1); } aS.needsUpdate = true; },
    /** Its dragons are drawn once, out of sight under p, so that the first is not made in the middle of a fight. */
    warm(p) { if (!pool || pillars.length) return; pool.ready(MOST); warmed = pool.spawn(); if (!warmed) return; warming = 3; warmed.begin(V(p.x, p.y - 60, p.z), V(0, 1, 0), V(1, 0, 0)); warmed.advance(V(p.x, p.y - 58, p.z), V(0, 1, 0), 0.016); },
    clear() { pool?.clear(); booms?.clear(); sheaths?.clear(); warming = 0; phase = 'idle'; circles.length = 0; pillars.length = 0; for (const m of spikes) m.visible = false; aS.array.fill(-99); aS.needsUpdate = true; },
    update(dt, realDt) {
      clock += realDt; mat.uniforms.uNow.value = clock;
      shake = Math.max(0, shake - realDt * 2.5); wait = Math.max(0, wait - realDt);
      if (warming > 0 && --warming === 0) warmed?.clear();
      pool?.update(dt, clock); booms?.update(dt); sheaths?.update(dt);
      // (while the world's time is stopped no pillar rises: each circle waits as much longer, and they rise in their turn after)
      if (dt > 0) { for (const c of circles) if (c.waiting && clock >= c.at) { c.waiting = false; rise(c); } } else for (const c of circles) if (c.waiting) c.at += realDt;
      // (circles whose pillars rose a while ago are forgotten)
      for (let i = circles.length - 1; i >= 0; i--) if (circles[i].broke > -50 && clock - circles[i].broke > 1) { aS.array[circles[i].i * 3] = -99; aS.needsUpdate = true; circles.splice(i, 1); }
      // ---- the pillars ----
      for (let n = pillars.length - 1; n >= 0; n--) {
        const P = pillars[n];
        if (P.dragon) { if (dt > 0) dragon(P, n, dt); continue; }
        // broken somewhere: it comes down whole, in pieces, and goes after no one any more: as it grows and turns
        // after its mark as well as once it has struck (so that it can be struck down on its way: parried)
        // (but not by what it smashes through itself: its two head pieces are not counted while its head is in what is built)
        // (broken anywhere: it does not stand on what is left, it comes down whole, in pieces)
        if (P.broken < 0) for (let i = 0; i < P.segs.length; i++) if (!(!P.done && clock - (P.smashT ?? -9) < 0.4 && i >= P.segs.length - 2) && ruin?.loose(P.segs[i].k)) { P.broken = i; for (let j = 0; j < P.segs.length; j++) ruin.drop(P.segs[j].k); if (P.spike) { P.spike.visible = false; for (let q = 0; q < 14; q++) fx.spawn({ kind: 2, x: P.head.x + rnd(1), y: P.head.y + rnd(1), z: P.head.z + rnd(1), vx: rnd(3), vy: rnd(3), vz: rnd(3), life: 1.2, size: [0.6, 2], colour: [0.5, 0.43, 0.36], alpha: 0.35, drag: 1 }); } break; }
        if (P.broken >= 0) { pillars.splice(n, 1); continue; }
        if (P.done) continue;
        if (dt <= 0) continue;
        P.t += dt;
        const g0 = goal(tmp), to = tmp2.copy(g0).sub(P.head), far = to.length(); to.normalize();
        // (it breaks out straight up, then bends after its mark, ever harder)
        if (P.t > 0.12) {
          const ang = Math.acos(THREE.MathUtils.clamp(P.v.dot(to), -1, 1)), most = (TURN + TURN_MORE * P.t) * dt * (far < 6 ? 3 : 1);
          if (ang > 1e-4) { const ax = V().crossVectors(P.v, to); if (ax.lengthSq() < 1e-10) ax.set(1, 0, 0); P.v.applyAxisAngle(ax.normalize(), Math.min(ang, most)).normalize(); }
        }
        const step = P.segs.length === 0 ? SPEED * dt : Math.min(SPEED * dt, far);
        P.head.addScaledVector(P.v, step);
        // (never into the land: it runs along it instead)
        const gy = Math.max(world.ground(P.head.x, P.head.z), world.water) + 0.4;
        if (P.head.y < gy && P.t > 0.3) { P.head.y = gy; if (P.v.y < 0) { P.v.y = 0; P.v.normalize(); } }
        // (through what is built it smashes its way)
        if (ruin?.touches(P.head, 1.2, true)) { P.smashT = clock; ruin.blast(P.head, 2.6, 1.6); keepAll(); }
        P.since += step;
        // a piece of rock laid for each stretch it has grown
        while (P.since >= SEG && P.segs.length < LONGEST) {
          P.since -= SEG;
          const end = P.head.clone().addScaledVector(P.v, -P.since), mid = end.clone().addScaledVector(P.v, -SEG / 2);
          const k = ruin ? ruin.rock(mid, P.v, P.segs.length > 0) : -1;
          if (k >= 0) P.segs.push({ k });
          if (Math.random() < 0.5) fx.spawn({ kind: 2, x: mid.x + rnd(0.5), y: mid.y, z: mid.z + rnd(0.5), vx: rnd(1), vy: 0.5, vz: rnd(1), life: 1, size: [0.4, 1.4], colour: [0.55, 0.47, 0.4], alpha: 0.25, drag: 1 });
        }
        for (let k = 0; k < 3; k++) fx.spawn({ kind: 1, x: P.head.x + rnd(0.5), y: P.head.y + rnd(0.5), z: P.head.z + rnd(0.5), vx: rnd(3), vy: rnd(3), vz: rnd(3), life: 0.3, size: [0.06, 0.02], colour: [1, 0.7, 0.35], grav: -6, drag: 1 });
        placeSpike(P);
        if ((far <= NEAR && P.segs.length > 0) || P.segs.length >= LONGEST || P.t > 3) strike(P);
      }
    },
  };
  return api;
}

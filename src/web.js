// The World, and the Shrine: what is cut in stopped time hangs where it was cut.
//
// Time stopped, the Shrine standing: its cuts are not made, and not let fall either. They are laid in the still air one
// after another, thin lines of red light and white, before the eye, through whatever stands in the dome, along the
// stone, over the ground, and along the way whoever stopped time walks; so that walking in it is walking through a net
// of blades of one's own weaving. A Cleave made in stopped time, with the Shrine or without, leaves its sheet hung there
// too: lines of gold from the eye out to what it crossed, and arcs across them. Nothing hung is done yet.
//
// Then time moves, and all of it falls at once: in the order it was laid, in four tenths of a second, each line flaring
// white as it goes. What stands in a line is cut by it, the stone too, the ground, the water. (DIO's knives: thrown in
// time that was not moving, they arrive together.) Time wound back before it moves: none of it was ever laid.
//
//   add(a, b, thick, kind, harm)   one line hung (kind 0, the Shrine's; 1, a Cleave's sheet; 2, one of the Shrine's great Cleaves)
//   sheet(cut, { harm, great })    a Cleave's sheet hung, as lines
//   update(realDt, time)           each frame: let go when time moves; nothing, when it is wound back
import * as THREE from 'three';
import { PHENOMENA } from './adaptation.js';
import { hostile, segReachOf } from './entities.js';

/** How many lines can hang at once; how long all of them take to fall, once time moves (s); how long each flares (s). */
export const WEB = 1024;
const CASCADE = 0.4, FLARE = 0.17;
/** What a line takes from whom it crosses, for its thickness; a great Cleave's, whole. */
const LINE_DMG = 14, GREAT_DMG = 420;
/** (what the Divine General learns of the Shrine's lines: the Shrine itself, once he can learn it; the Cleave until then) */
const SHRINE = PHENOMENA.shrine ? 'shrine' : 'slash';

export function createWeb({ fx, ruin, world, scene, camera, entities, player, cleave, heard, thrift = () => false }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const rnd = fx.rnd;

  // --- the lines: a strip of a dozen pieces, drawn thin at its ends, as the Shrine's are ---
  const g = new THREE.InstancedBufferGeometry();
  { const pos = [], idx = [], N = 12; for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0); for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); }
  // (aT: when it was laid (the web's own clock), its kind, when it was let go (-1, not yet), and a number of its own)
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(WEB * 3), 3), aB = new THREE.InstancedBufferAttribute(new Float32Array(WEB * 3), 3), aT = new THREE.InstancedBufferAttribute(new Float32Array(WEB * 4), 4), aW = new THREE.InstancedBufferAttribute(new Float32Array(WEB).fill(1), 1);
  for (const a of [aA, aB, aT, aW]) { a.setUsage(THREE.DynamicDrawUsage); }
  g.setAttribute('aA', aA); g.setAttribute('aB', aB); g.setAttribute('aT', aT); g.setAttribute('aW', aW);
  const empty = () => { for (let i = 0; i < WEB; i++) { aT.array[i * 4] = -99; aT.array[i * 4 + 2] = -1; } };
  empty(); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    // (what it covers it takes out of the picture's alpha: in stopped time the page leaves what has none in its own
    // colours, page.js `zown`, so that the lines hang red and gold in the grey world)
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uReal: { value: 0 }, uTension: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aA; attribute vec3 aB; attribute vec4 aT; attribute float aW; uniform float uReal; uniform float uTension;
      varying float vY; varying float vX; varying float vK; varying float vOn; varying float vFire; varying float vSeed;
      void main() {
        float age = uReal - aT.x, head = clamp(age / 0.06, 0.0, 1.0), on = step(0.0, age) * step(-50.0, aT.x);
        // (let go: it swells white for an instant, and is gone)
        float fired = aT.z < 0.0 ? -1.0 : uReal - aT.z, fire = fired < 0.0 ? 0.0 : clamp(fired / ${FLARE.toFixed(3)}, 0.0, 1.0);
        on *= 1.0 - step(0.999, fire);
        vec3 p = mix(aA, aA + (aB - aA) * head, position.x);
        vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
        // (a blade's line, razor thin; it shivers as the stillness is held on, and swells as it goes)
        float w = aW * (0.016 + 0.0018 * distance(cameraPosition, p)) * pow(sin(3.14159 * position.x), 1.6);
        w *= (1.0 + 0.18 * uTension * sin(uReal * 9.0 + aT.w * 37.0)) * (1.0 + 2.4 * (fired < 0.0 ? 0.0 : 1.0 - fire));
        p += across * position.y * w * on;
        vY = position.y; vX = position.x; vK = aT.y; vOn = on; vFire = fired < 0.0 ? 0.0 : (1.0 - fire) * (1.0 - fire); vSeed = aT.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uReal; uniform float uTension;
      varying float vY; varying float vX; varying float vK; varying float vOn; varying float vFire; varying float vSeed;
      void main() {
        float k = 1.0 - abs(vY); if (vOn <= 0.0) discard;
        // the Shrine's: white hot, edged in red (a few in gold); a Cleave's sheet: white, edged in its own gold; a great Cleave of the Shrine's: red and gold
        vec3 edge = vK < 0.5 ? (vSeed < 0.22 ? vec3(2.6, 1.3, 0.3) : vec3(2.8, 0.14, 0.07)) : vK < 1.5 ? vec3(2.5, 1.7, 0.6) : vec3(3.0, 0.5, 0.12);
        vec3 core = vK > 0.5 && vK < 1.5 ? vec3(3.4, 3.2, 2.6) : vec3(3.4, 2.9, 2.5);
        vec3 c = mix(edge * 0.55, edge, smoothstep(0.2, 0.55, k));
        c = mix(c, core, smoothstep(0.6, 0.9, k));
        // (a glint runs along each, and the whole of it beats while it waits)
        c *= 0.7 + 0.3 * pow(0.5 + 0.5 * sin(vX * 38.0 - uReal * 4.0 + vSeed * 40.0), 12.0) * 2.2;
        c *= 1.0 + 0.35 * uTension * sin(uReal * 9.0);
        c += vec3(4.2, 3.9, 3.6) * vFire;
        gl_FragColor = vec4(c, smoothstep(0.0, 0.3, k) * vOn);
      }`,
  });
  // (as time moves the picture's alpha is the water's to the page again: drawn as anything else is)
  const keep = { blending: THREE.CustomBlending }, plain = { blending: THREE.NormalBlending };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 11;
  scene.add(mesh);

  // --- what hangs: each line as it was laid (only places: nothing that could be gone by the time it falls) ---
  const E = [];
  let real = 0, used = 0, hanging = 0, wasStopped = false, seen = 0, falling = false, fallT = 0, fell = 0, gashes = 0, splashAt = -9, moteAcc = 0;
  let ink = 0, inkT = 0, shake = 0, white = 0, red = false;
  const inks = [];
  let lo = WEB, hi = -1;
  const dirty = (i) => { lo = Math.min(lo, i); hi = Math.max(hi, i); };
  const tmp = V(), tmp2 = V(), mid = V(), sv = V(), d = V();
  const hooks = { shrine: null };

  /** One line hung from a to b. Says whether there was room for it. */
  function add(a, b, thick = 1, kind = 0, harm = true) {
    if (used >= WEB || falling) return false;
    const i = used++;
    mid.copy(a).lerp(b, 0.5);
    const len = a.distanceTo(b);
    const near = Boolean(harm && ruin?.touches(mid, len * 0.5 + 1));
    const ga = world.ground(a.x, a.z), gb = world.ground(b.x, b.z);
    E[i] = { a: a.clone(), b: b.clone(), thick, kind, harm, near, low: a.y < ga + 0.25 || b.y < gb + 0.25, great: null };
    aA.array.set([a.x, a.y, a.z], i * 3); aB.array.set([b.x, b.y, b.z], i * 3);
    aT.array.set([real, kind, -1, Math.random()], i * 4); aW.array[i] = thick;
    dirty(i); hanging++; mesh.visible = true; g.instanceCount = used;
    return true;
  }
  /** A Cleave's sheet (through the eye; from e1 turned by theta about n), hung as lines: so many out from the eye to what each met, and arcs across. */
  function sheet(cut, { harm = false, great = false } = {}) {
    if (!cut || falling) return 0;
    const RAYS = 16, ARCS = [0.3, 0.6, 0.9], kind = great ? 2 : 1, far = [], at = [];
    for (let i = 0; i < RAYS; i++) {
      const u = i / (RAYS - 1);
      // (turned from e1 toward e2: the way the Cleave's own `along` goes, whichever way its kept n faces)
      sv.copy(cut.e1).multiplyScalar(Math.cos(cut.theta * u)).addScaledVector(cut.e2, Math.sin(cut.theta * u));
      // (out to the first thing in its way, or as far as it reaches)
      const hit = world.aim(cut.eye, sv, cut.reach), block = ruin ? ruin.ray(cut.eye, sv, hit.dist) : null;
      const r = Math.min(cut.reach, block ?? (hit.none ? cut.reach * 0.6 : hit.dist + 0.4));
      far.push(r); at.push(sv.clone());
    }
    let n = 0;
    const from = 3;
    for (let i = 0; i < RAYS; i++) {
      if (far[i] <= from + 0.5) continue;
      tmp.copy(cut.eye).addScaledVector(at[i], from); tmp2.copy(cut.eye).addScaledVector(at[i], far[i]);
      if (add(tmp, tmp2, great ? 1.5 : 1.15, kind, harm)) n++;
    }
    for (const f of ARCS) for (let i = 0; i + 1 < RAYS; i++) {
      const r0 = Math.max(from, far[i] * f), r1 = Math.max(from, far[i + 1] * f);
      tmp.copy(cut.eye).addScaledVector(at[i], r0); tmp2.copy(cut.eye).addScaledVector(at[i + 1], r1);
      if (add(tmp, tmp2, great ? 1.1 : 0.8, kind, harm)) n++;
    }
    // (a great one is a whole Cleave when it falls: kept with its first line)
    if (great && n) { const e = E[used - n]; if (e) e.great = { eye: cut.eye.clone(), n: cut.n.clone(), e1: cut.e1.clone(), e2: cut.e2.clone(), theta: cut.theta, reach: cut.reach }; }
    if (n) heard?.('web', { what: 'sheet', great, p: cut.eye });
    return n;
  }

  /** Time moves: all of it falls, in the order it was laid. */
  function release() {
    if (!hanging || falling) return;
    falling = true; fallT = 0; fell = 0; gashes = 6;
    red = E.some((e) => e && e.kind !== 1);
    inks.push(1, -1); inkT = 0;
    shake = 1.2; white = 0.4;
    heard?.('web', { what: 'release', n: hanging, red });
    // (the first great Cleave hung falls as a true one, with all of its instant: the rest only cut)
    let first = true, more = 3;
    for (let i = 0; i < used; i++) {
      const c = E[i]?.great; if (!c) continue;
      if (first && cleave && cleave.phase === 'idle') {
        first = false;
        tmp.copy(c.e1); tmp2.copy(c.e1).multiplyScalar(Math.cos(c.theta)).addScaledVector(c.e2, Math.sin(c.theta));
        cleave.strike(c.eye.clone(), tmp.clone(), tmp2.clone(), { reach: c.reach, red: 1, circle: true, after: false, pace: 4, stops: false, hold: true });
        continue;
      }
      if (more-- <= 0) continue;
      const down = tmp.set(0, -1, 0).addScaledVector(c.n, c.n.y), slide = down.length() > 0.3 ? down.normalize() : c.e2.clone();
      ruin?.cleave?.({ eye: c.eye, n: c.n, e1: c.e1, e2: c.e2, theta: c.theta, reach: c.reach, slide, hang: true });
      // (and whoever stood in its sheet)
      for (const o of entities.list) {
        if (!o.takes || !hostile(player, o)) continue;
        tmp.subVectors(o.pos, c.eye); tmp.y += (o.height ?? 1.7) * 0.5;
        const dist = tmp.length(), off = Math.abs(tmp.dot(c.n)), ang = Math.atan2(tmp.dot(c.e2), tmp.dot(c.e1));
        if (off < (o.radius ?? 0.5) + 0.4 && dist < c.reach && ang > -0.05 && ang < c.theta + 0.05) o.takes({ kind: 'slash', phenomenon: SHRINE, amount: GREAT_DMG, at: c.eye, dir: c.n.clone(), push: 6, lift: 2, from: player, near: 1 });
      }
    }
  }
  /** So many of the lines fall, from the next not yet fallen: they flare, and cut what they cross. */
  function fall(n) {
    const sum = new Map(), way = new Map();
    let slashed = 0, sparks = 0;
    for (let q = 0; q < n && fell < used; q++, fell++) {
      const e = E[fell]; if (!e) continue;
      aT.array[fell * 4 + 2] = real; dirty(fell); hanging = Math.max(0, hanging - 1);
      if (!e.harm) continue;
      // whoever it crosses
      for (const o of entities.list) {
        if (!o.alive || !o.takes || !hostile(player, o)) continue;
        if (segReachOf(o, e.a, e.b) < 1.0) { sum.set(o, (sum.get(o) ?? 0) + LINE_DMG * e.thick); way.set(o, d.subVectors(e.b, e.a).normalize().clone()); }
      }
      // the stone it crosses (a few to the frame: each is the whole of the ruin looked through)
      if (e.near && ruin && slashed < 40) { slashed++; ruin.slash(e.a, e.b, 0.4, 6); }
      // the ground it runs into
      if (e.low && gashes > 0 && world.digs) { const ga = world.ground(e.a.x, e.a.z), gb = world.ground(e.b.x, e.b.z); if (Math.max(ga, gb) > (world.water ?? -99)) { gashes--; world.gash([[e.a.x, e.a.z], [e.b.x, e.b.z]], 0.3, 0.8, { lip: 0.08, small: 2, relay: false }); } }
      // the water (the Shrine's)
      if (e.low && real - splashAt > 1 / 12 && hooks.shrine?.splashAt?.(e.a, e.b)) splashAt = real;
      // and sparks off it
      if (sparks < 90) for (let k = 0; k < 2; k++, sparks++) { tmp.copy(e.a).lerp(e.b, Math.random()); fx.spawn({ kind: 1, x: tmp.x, y: tmp.y, z: tmp.z, vx: rnd(7), vy: rnd(7) + 1, vz: rnd(7), life: 0.25 + 0.3 * Math.random(), size: [0.06, 0.014], colour: e.kind === 1 ? (Math.random() < 0.5 ? [1, 0.85, 0.5] : [1, 1, 0.95]) : Math.random() < 0.55 ? [1, 0.22, 0.1] : [1, 0.92, 0.85], grav: -8, drag: 1.5 }); }
    }
    // (each struck once a frame, by everything that crossed them in it: one cut is nothing to the Divine General, many at once are)
    for (const [o, amount] of sum) o.takes({ kind: 'slash', phenomenon: SHRINE, amount, at: o.pos, dir: way.get(o), push: 4, lift: 0, from: player, near: 1 });
    if (sum.size) heard?.('web', { what: 'hit', n: sum.size });
  }
  function clear() {
    if (hanging || used) heard?.('web', { what: 'clear' });
    E.length = 0; used = 0; hanging = 0; falling = false; fell = 0; fallT = 0;
    empty(); aT.clearUpdateRanges(); aT.needsUpdate = true; lo = WEB; hi = -1; g.instanceCount = 0; mesh.visible = false;
    inks.length = 0; ink = 0; shake = 0; white = 0; mat.uniforms.uTension.value = 0;
  }

  const api = {
    mesh, add, sheet, release, clear,
    /** How many hang (not yet fallen); of how many there can be. */
    get count() { return hanging; }, get k() { return hanging / WEB; }, get max() { return WEB; }, get laid() { return used; },
    /** Whether it is falling now. */
    get falling() { return falling; },
    /** For the eye and the page: the frame of ink to print (1, black on red; -1, red on black); how hard it shakes; a flash. */
    get ink() { return ink; }, get red() { return red; }, get shake() { return shake; }, get white() { return white; },
    /** The Shrine, for its water. */
    set shrine(s) { hooks.shrine = s; },
    update(realDt, time) {
      const stopped = Boolean(time?.stopped);
      // (what was laid in time since wound back was never laid)
      if (time?.back > 0) { if (used) clear(); wasStopped = stopped; return; }
      // (a Cleave made in stopped time leaves its sheet hung: cut already, what it cut held still, so it does no more harm as it falls)
      if (stopped && !wasStopped) seen = cleave?.lastCut?.id ?? 0;
      if (stopped && time.phase === 'still' && cleave?.lastCut && cleave.lastCut.id !== seen) { seen = cleave.lastCut.id; sheet(cleave.lastCut, { harm: false }); }
      if (wasStopped && !stopped && hanging) release();
      wasStopped = stopped;
      real += realDt;
      mat.uniforms.uReal.value = real;
      Object.assign(mat, stopped && !falling ? keep : plain);
      // (it is held taut the longer it hangs, and the more of it there is)
      mat.uniforms.uTension.value = falling ? 0 : Math.min(1, hanging / 300);
      shake = Math.max(0, shake - realDt * 2.2); white = Math.max(0, white - realDt * 2.5);
      if (inks.length) { ink = inks[0]; inkT += realDt; if (inkT >= 1 / 24) { inkT = 0; inks.shift(); } } else ink = 0;
      if (falling) {
        fallT += realDt;
        const want = Math.min(used, Math.ceil((used * Math.min(1, fallT / CASCADE))));
        if (want > fell) fall(want - fell);
        if (fell >= used && fallT > CASCADE + FLARE) clear();
      } else if (hanging && stopped) {
        // motes caught on it, glinting where they hang
        moteAcc += realDt * (thrift() ? 12 : 25);
        for (; moteAcc >= 1; moteAcc--) { const e = E[Math.floor(Math.random() * used)]; if (!e) continue; tmp.copy(e.a).lerp(e.b, Math.random()); fx.spawn({ kind: 3, x: tmp.x, y: tmp.y, z: tmp.z, life: 0.6, size: [0.11, 0.03], colour: e.kind === 1 || Math.random() < 0.4 ? [1, 0.85, 0.5] : [1, 0.2, 0.1] }); }
      }
      if (hi >= lo) {
        const n = hi - lo + 1;
        aA.clearUpdateRanges(); aB.clearUpdateRanges(); aT.clearUpdateRanges(); aW.clearUpdateRanges();
        aA.addUpdateRange(lo * 3, n * 3); aB.addUpdateRange(lo * 3, n * 3); aT.addUpdateRange(lo * 4, n * 4); aW.addUpdateRange(lo, n);
        aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = aW.needsUpdate = true;
        lo = WEB; hi = -1;
      }
    },
  };
  return api;
}

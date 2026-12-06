// Vermilion: a small red light loosed far along the look, very fast, that turns after what it was loosed at as Constellation's
// shots do, and bursts where it strikes. It is pmar's (patch.gg/@pmar; the other button of one of his spells), brought into the
// fight with the boss as it was: its light, its flight, its turning, its burst. What is new here is how it is cast:
// one for each press, eleven of them as fast as the button can be pressed, and then a short wait; and it goes after
// the boss by itself unless it was loosed well wide of him.
import * as THREE from 'three';
import { createHitSparks } from './hit-spark.js';

/** How fast (m/s), how far (m), how wide it bursts (m). (pmar's) */
const SHOT_SPEED = 100, SHOT_RANGE = 220, SHOT_BURST = 4;
/** Its turning after its mark: at first (rad/s), and more each second; straight in after so long (s) or so near (m). (pmar's) */
const TURN = 3, TURN_MORE = 14, LONGEST = 2.2, CLOSE = 8;
/** How many before the wait; how soon one after another at the fastest (s); the wait once they are all gone (s);
 *  and how long without casting before those spent come back (s). */
const CLIP = 11, GAP = 0.085, WAIT = 2.5, REST = 1.4;
/** How wide of them the look may be for it still to go after them (rad, from the look to the nearest of them). */
const LOCK = 0.5;
/** How many can be in the air at once. */
const MOST = 14;

export function createVermilion({ air, world, fx, ruin, scene, heard }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = fx.rnd, U = air.uniforms;
  const geo = new THREE.IcosahedronGeometry(1, 4);
  // A light that is a ball: white where it faces the eye, red to its rim, stirring. (pmar's)
  const ballMat = (core, rim, back) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: back ? THREE.BackSide : THREE.FrontSide,
    uniforms: { uNow: U.uNow, uCore: { value: V(...core) }, uRim: { value: V(...rim) }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vR;
      void main() { vL = position; vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vR = length(modelMatrix[0].xyz); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uNow; uniform vec3 uCore; uniform vec3 uRim; uniform float uOn; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vR;
      void main() {
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        ${back ? 'gl_FragColor = vec4(uRim * pow(f, 3.0) * 0.6 * uOn * smoothstep(0.6, 1.05, distance(cameraPosition, vC) / vR), 1.0);' : `
        float n = 0.5 + 0.5 * sin(vL.x * 7.0 + uNow * 9.0) * sin(vL.y * 6.0 - uNow * 7.0) * sin(vL.z * 8.0 + uNow * 5.0);
        vec3 c = mix(uRim, uCore, smoothstep(0.25, 0.95, f + 0.3 * (n - 0.5)));
        gl_FragColor = vec4(c * (0.35 + 0.65 * f) * uOn * mix(0.12, 1.0, smoothstep(1.15, 2.6, distance(cameraPosition, vC) / vR)), 1.0);`}
      }`,
  });
  const ball = (core, rim) => {
    const g = new THREE.Group(), c = new THREE.Mesh(geo, ballMat(core, rim, false)), h = new THREE.Mesh(geo, ballMat(core, rim, true));
    h.scale.setScalar(2.2); c.renderOrder = 10; h.renderOrder = 9; g.add(c, h); g.visible = false;
    g.frustumCulled = c.frustumCulled = h.frustumCulled = false; scene.add(g);
    return { set(p, r, on) { g.visible = on > 0.004; if (!g.visible) return; g.position.copy(p); g.scale.setScalar(r); c.material.uniforms.uOn.value = on; h.material.uniforms.uOn.value = on; } };
  };
  const balls = Array.from({ length: MOST }, () => ball([4.6, 2.4, 2.0], [3.0, 0.1, 0.06]));

  const hooks = { target: null, hits: null, impact: null, wide: null };
  const shots = [];
  let left = CLIP, gap = 0, wait = 0, rest = 0, dug = 0;
  let ink = 0, inkLeft = 0, inkFlip = 0, white = 0, shake = 0;
  const sparks = createHitSparks({ scene });
  const struck = V(), tmp = V(), tmp2 = V(), UP = V(0, 1, 0), Q = new THREE.Quaternion(), FWD = V(0, 0, -1);
  /** An instant drawn as impact frames: so long (s), turned about after `flip` of it; rays from p. (pmar's) */
  function frames(p, long, flip = 0.5) { struck.copy(p); ink = 1; inkLeft = long; inkFlip = long * flip; }

  const api = {
    /** Whom it goes after: fn() gives the place on them it makes for, or nothing. */
    set target(fn) { hooks.target = fn; },
    /** Whether it has struck them going from a to b: fn(a, b) gives where, or nothing. */
    set hits(fn) { hooks.hits = fn; },
    /** How wide of them a look is: fn(from, dir) gives the angle to the nearest of them (rad). Without it, the angle to the mark. */
    set wide(fn) { hooks.wide = fn; },
    /** Told each time one bursts: fn(p, onThem). */
    set impact(fn) { hooks.impact = fn; },
    /** How many are left before the wait, and out of how many; how long the wait still is (s), and out of how long. */
    get left() { return left; }, get clip() { return CLIP; }, get wait() { return wait; }, get waits() { return WAIT; },
    get count() { return shots.length; }, get shots() { return shots; },
    /** One loosed from `from` along dir. Says whether it went. */
    shoot(from, dir) {
      if (wait > 0 || gap > 0 || left <= 0 || shots.length >= MOST) return false;
      left--; gap = GAP; rest = REST;
      const last = left === 0;
      if (last) wait = WAIT;
      const v = dir.clone().normalize(), mark = hooks.target?.() ?? null;
      // (it goes after them unless the look was well wide of them)
      const lock = Boolean(mark) && (hooks.wide ? hooks.wide(from, v) : v.angleTo(tmp.copy(mark).sub(from))) < LOCK;
      // (going after them, it is loosed a little off the straight, its own way, and comes round) (pmar's)
      if (lock) { const side = V().crossVectors(v, UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize().applyAxisAngle(v, Math.random() * Math.PI * 2); if (side.y < 0) side.y = -side.y; v.addScaledVector(side, Math.tan(0.25 + 0.35 * Math.random())).normalize(); }
      shots.push({ p: from.clone(), v, went: 0, t: 0, lock, last, n: CLIP - left });
      heard?.('vermilion', { what: 'shot', n: CLIP - left, last });
      shake = Math.max(shake, 0.3);
      for (let i = 0; i < 24; i++) fx.spawn({ kind: 1, x: from.x, y: from.y, z: from.z, vx: dir.x * 10 + rnd(5), vy: dir.y * 10 + rnd(5), vz: dir.z * 10 + rnd(5), life: 0.25, size: [0.06, 0.02], colour: [1, 0.3, 0.2], drag: 3 });
      return true;
    },
    get ink() { return ink; }, get struck() { return struck; }, get white() { return white; }, get shake() { return shake; },
    clear() { shots.length = 0; sparks.clear(); for (const b of balls) b.set(struck, 0, 0); left = CLIP; gap = 0; wait = 0; rest = 0; ink = 0; inkLeft = 0; white = 0; shake = 0; },
    /** The waits are over (a fight begun again). */
    rested() { left = CLIP; gap = 0; wait = 0; rest = 0; },
    /** dt: the world's time (nothing, while it is stopped: what is in the air hangs there); realDt: the clock they are cast by. */
    update(dt, realDt, eye) {
      gap = Math.max(0, gap - realDt);
      // (all gone: a wait, and then all of them again; some gone and no more cast for a while: those come back)
      if (wait > 0) { wait = Math.max(0, wait - realDt); if (wait <= 0) { left = CLIP; heard?.('vermilion', { what: 'ready', all: true }); } }
      else if (left < CLIP) { rest -= realDt; if (rest <= 0) { heard?.('vermilion', { what: 'ready', all: false, n: CLIP - left }); left = CLIP; } }
      white = Math.max(0, white - realDt * 2.4); shake = Math.max(0, shake - realDt * 3); dug = Math.max(0, dug - realDt);
      sparks.update(realDt);
      if (inkLeft > 0) { inkLeft -= realDt; ink = inkLeft > inkFlip ? 1 : inkLeft > 0 ? -1 : 0; } else ink = 0;

      for (let k = shots.length - 1; k >= 0; k--) {
        const s = shots[k], step = SHOT_SPEED * dt, from = s.p.clone();
        let end = null, onThem = false;
        s.t += dt;
        // (turned after its mark, if it was loosed at one) (pmar's)
        const goal = s.lock ? hooks.target?.() ?? null : null;
        if (goal && dt > 0) {
          const to = tmp2.copy(goal).sub(s.p), far = to.length(); to.normalize();
          const ang = Math.acos(THREE.MathUtils.clamp(s.v.dot(to), -1, 1)), most = s.t > LONGEST || far < CLOSE ? Math.PI : (TURN + TURN_MORE * s.t) * dt;
          if (ang > 1e-4) { const ax = V().crossVectors(s.v, to); if (ax.lengthSq() < 1e-10) ax.set(0, 1, 0); s.v.applyAxisAngle(ax.normalize(), Math.min(ang, most)).normalize(); }
        }
        if (s.last && goal && !s.told) { const eta = (tmp2.copy(goal).sub(s.p).length() - 1.5) / SHOT_SPEED; if (eta < 0.24) { s.told = true; heard?.('vermilion', { what: 'coming', eta: Math.max(0, eta) }); } }
        if (step > 0) {
          const hit = world.aim(from, s.v, step), block = ruin ? ruin.ray(from, s.v, hit.dist) : null;
          if (block !== null) end = from.clone().addScaledVector(s.v, block);
          else if (!hit.none && hit.dist < step) end = hit.point.clone();
          const to = end ?? from.clone().addScaledVector(s.v, step);
          // (them in its way)
          const on = hooks.hits?.(from, to) ?? null;
          if (on) { end = on.clone(); onThem = true; }
          s.p.copy(end ?? to); s.went += step;
        }
        balls[k].set(s.p, 0.32 * (1 + 0.15 * Math.sin(U.uNow.value * 60)), 1);
        const n = 120 * dt;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 1, x: s.p.x - s.v.x * step * Math.random(), y: s.p.y - s.v.y * step * Math.random(), z: s.p.z - s.v.z * step * Math.random(), vx: rnd(3), vy: rnd(3), vz: rnd(3), life: 0.2 + 0.2 * Math.random(), size: [0.07, 0.02], colour: Math.random() < 0.5 ? [1, 0.2, 0.1] : [1, 0.7, 0.5], drag: 2 });
        if (end || s.went >= SHOT_RANGE) {
          const p = s.p, big = s.last ? 1 : 0.45;
          // it bursts, and the instant is drawn. (pmar's draws every burst as impact frames over the whole view, one shot
          // at a time; eight a second of that is hard on the eyes. So as it is done by hand for many quick blows: each
          // has a drawn spark of its own where it landed, a little bigger each time through the eight, and the whole
          // view is kept for the eighth)
          tmp.set(rnd(1.6), rnd(1.6), rnd(1.6)).add(p);
          sparks.at(tmp, (s.last ? 9 : 4.2 + 0.3 * s.n) * (onThem ? 1 : 0.7), onThem ? 4 : 0.8, eye);
          if (s.last) { frames(p, 0.14, 0.5); white = Math.max(white, 0.4); }
          shake = Math.max(shake, (0.25 + 0.3 * big) + 1.2 * big * Math.max(0, 1 - p.distanceTo(eye) / 40));
          heard?.('vermilion', { what: 'burst', x: p.x, z: p.z, last: s.last, n: s.n, on: onThem });
          ruin?.blast(p, SHOT_BURST, 2.2);
          // (a crater, if it burst on the land or near it: not more than two a second, each is dear)
          if (world.digs && dug <= 0 && p.y < world.ground(p.x, p.z) + 2.5 && world.ground(p.x, p.z) > world.water) { dug = 0.5; world.dig(p.x, p.z, 3.2, 2); ruin?.heave?.(p.x, p.z, 3.2, { sods: 8, clods: 18, power: 1 }); }
          hooks.impact?.(p, onThem, s);
          // (its cone of sparks, on along the way it went; and all round it)
          Q.setFromUnitVectors(FWD, s.v);
          for (let i = Math.round(140 * big); i > 0; i--) { const a = Math.random() * 6.283, w = Math.sqrt(Math.random()) * Math.tan(0.5), sp = 25 + 35 * Math.random(); tmp.set(Math.cos(a) * w, Math.sin(a) * w, -1).normalize().applyQuaternion(Q); fx.spawn({ kind: i % 3 ? 1 : 5, x: p.x, y: p.y, z: p.z, vx: tmp.x * sp, vy: tmp.y * sp, vz: tmp.z * sp, life: 0.25 + 0.25 * Math.random(), size: i % 3 ? [0.1, 0.025] : [0.03, 0.03], colour: Math.random() < 0.6 ? [1, 0.2, 0.12] : [1, 0.8, 0.6], drag: 1.2, rot: 30 }); }
          for (let i = Math.round(160 * big); i > 0; i--) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), sp = 8 + 26 * Math.random(); fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.cos(b) * sp, vz: Math.sin(b) * Math.sin(a) * sp, life: 0.3 + 0.4 * Math.random(), size: [0.1, 0.025], colour: Math.random() < 0.6 ? [1, 0.2, 0.12] : [1, 0.8, 0.6], drag: 1.5 }); }
          for (let i = Math.round(8 * big); i > 0; i--) fx.spawn({ kind: 2, x: p.x + rnd(1.5), y: p.y + rnd(1), z: p.z + rnd(1.5), vx: rnd(4), vy: 1 + 2 * Math.random(), vz: rnd(4), life: 1.5 + Math.random(), size: [1, 4], colour: [0.35, 0.2, 0.2], alpha: 0.3, drag: 1 });
          fx.spawn({ kind: 6, x: p.x, y: p.y, z: p.z, life: 0.3, size: [1, 6 + 3 * big], colour: [1, 0.3, 0.2], alpha: 0.9 });
          shots.splice(k, 1);
        }
      }
      for (let k = 0; k < balls.length; k++) if (k >= shots.length) balls[k].set(struck, 0, 0); else balls[k].set(shots[k].p, 0.32 * (1 + 0.15 * Math.sin(U.uNow.value * 60)), 1);
    },
  };
  return api;
}

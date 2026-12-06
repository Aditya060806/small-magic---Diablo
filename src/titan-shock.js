// What goes out from where the hands of the Sun That Walks meet, all round, as from where Zenith's sun lands
// (zenith.js: the same two things, a little less of each). First a thin ball of pressed air, far faster than anything
// else: it is on you almost at once, a crack and a blink, and is gone. Then the wind: a wall of dust that sets out a
// moment after and comes on at a quarter of the speed, the grass laid flat under its front; and behind the front it
// blows, howling, for some seconds, with all it has picked up streaming by.
// (What his clap takes from you, and where, is the fight's: titan-fight.js. This is only what is seen and heard.)
import * as THREE from 'three';
import { AIR } from './air.js';

/** How fast its first front goes, and its wind after (m/s); how long after the first the wind sets out (s); how long
 *  it blows over you (s); and how long all of it is (s). */
const CRACK = 230, GALE = 58, LAG = 0.16, HOWL = 2.6, AFTER = 9;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createShock({ air, scene, fx, world, heard = null }) {
  const U = air.uniforms, rnd = (r) => (Math.random() * 2 - 1) * r;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 36), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 0 }, uFloor: { value: 0 }, uWide: { value: 1 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; void main() { vN = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uOn; uniform float uFloor; uniform float uWide; varying vec3 vW; varying vec3 vN;
      void main() {
        vec3 n = normalize(vN); float nv = abs(dot(n, normalize(cameraPosition - vW)));
        float torn = 0.75 + 0.5 * aNoise(vec2(atan(n.z, n.x) * 7.0, n.y * 9.0 - uNow * 2.0));
        float a = (0.04 + 0.9 * pow(1.0 - nv, 3.0)) * torn + 1.3 * pow(1.0 - nv, 11.0);
        a += 0.9 * exp(-max(vW.y - uFloor, 0.0) / (1.0 + uWide * 0.03)) * torn;
        a *= uOn;
        if (a < 0.004 || vW.y < uFloor - 2.0) discard;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * 1.25, min(a, 0.92));
      }`,
  }));
  air.share(shell.material); shell.visible = false; shell.frustumCulled = false; shell.renderOrder = 6; scene.add(shell);

  /** For the page: the dust its wind carries (page.js `dust`, as Zenith's). */
  const dust = { on: false, C: new THREE.Vector3(), R: 0, T: 10, power: 0, floor: 0, tall: 8 };
  const C = new THREE.Vector3(), G = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3();
  let on = false, tau = 0, strong = 1, cracked = false, galed = false, whooshed = false, gale = 0, bump = 0, shake = 0, fov = 0, white = 0, shockR = 0, shockP = 0;
  return {
    /** Shown (or hidden again) for the load's shader compile: hidden things are not compiled, and this one is first seen in his last move. */
    warm(on) { shell.visible = Boolean(on); },
    dust, get on() { return on; }, get shake() { return shake; }, get fov() { return fov; }, get white() { return white; }, get gale() { return gale; },
    /** For the page: where its first front is and how hard it bends what is seen through it (page.js `shock`). */
    get at() { return C; }, get shockR() { return shockR; }, get shockP() { return on ? shockP : 0; },
    /** It sets out from here (`much`: how much of Zenith's it is). */
    go(x, y, z, much = 1) { on = true; tau = 0; strong = much; C.set(x, y, z); G.set(x, world.ground(x, z), z); cracked = galed = whooshed = false; gale = 0; bump = 0; },
    /** A frame (dt: the meadow's time; realDt: the clock's). */
    update(dt, realDt, camera) {
      white = Math.max(0, white - realDt * 3.5);
      if (!on) { shake = 0; fov += (0 - fov) * Math.min(1, realDt * 6); return; }
      tau += dt;
      const eye = camera.position, near = eye.distanceTo(C), far = Math.max(0.45, 1 - near / 220);
      const Rs = 5 + CRACK * tau, sOn = Math.min(1, tau / 0.03) * (1 - sstep(140, 330, Rs));
      shell.visible = sOn > 0.01;
      if (shell.visible) { shell.position.copy(C); shell.scale.setScalar(Rs); shell.material.uniforms.uOn.value = sOn * 0.75 * strong; shell.material.uniforms.uFloor.value = G.y; shell.material.uniforms.uWide.value = Rs; }
      shockR = Rs; shockP = sOn * 2.4 * strong;
      if (!cracked && Rs >= near) { cracked = true; bump = 1; white = Math.max(white, 0.4 * strong); heard?.('sunCrack', { near: far }); }
      const Rw = tau > LAG ? 3 + GALE * (tau - LAG) : 0;
      dust.on = Rw > 4 && Rw < 300; dust.C.set(G.x, G.y + 2, G.z); dust.R = Rw; dust.T = 16 + 0.3 * Rw; dust.floor = G.y; dust.tall = 6 + 0.12 * Rw;
      dust.power = 0.38 * strong * Math.min(1, (Rw - 3) / 12) * (1 - sstep(110, 300, Rw));
      U.uShock.value.set(G.x, G.z, Rw, Rw > 0 ? 7 * (1 - sstep(70, 210, Rw)) : 0);
      // (its front over the ground: dust thrown up all round it as it goes, and torn grass)
      if (Rw > 3 && Rw < 150) {
        const nn = Math.round((5 + 8 * strong) * (1 - Rw / 190));
        for (let i = 0; i < nn; i++) {
          const a = Math.random() * 6.283, x = G.x + Math.cos(a) * Rw, z = G.z + Math.sin(a) * Rw;
          if (Math.abs(x) > 125 || Math.abs(z) > 125) continue;
          const y = Math.max(world.ground(x, z), world.water ?? -1e9), sp = GALE * (0.5 + 0.3 * Math.random());
          if (Math.random() < 0.6) fx.spawn({ kind: 2, x, y: y + 0.6 + 2.5 * Math.random(), z, vx: Math.cos(a) * sp, vy: 1 + 5 * Math.random(), vz: Math.sin(a) * sp, life: 1.3 + 1.3 * Math.random(), size: [2, 7 + 6 * Math.random()], colour: [0.62, 0.52, 0.38], alpha: 0.42, drag: 1.3 });
          else fx.spawn({ kind: 4, x, y: y + 0.3, z, vx: Math.cos(a) * sp * 0.7 + rnd(3), vy: 4 + 9 * Math.random(), vz: Math.sin(a) * sp * 0.7 + rnd(3), life: 1.5 + 1.5 * Math.random(), size: [0.1 + 0.12 * Math.random(), 0.1], colour: Math.random() < 0.5 ? [0.3, 0.55, 0.14] : [0.34, 0.24, 0.13], grav: -5, drag: 0.5, rot: Math.random() * 6.283, spin: rnd(12) });
        }
      }
      // (it is heard coming; and when its front reaches you it begins to blow over you)
      if (!whooshed && Rw > 0 && Rw >= near - 24) { whooshed = true; heard?.('sunWhoosh', { near: far, lead: Math.max(0, (near - Rw) / GALE) }); }
      if (!galed && Rw > 0 && Rw >= near) { galed = true; gale = 1; bump = Math.max(bump, 0.8); heard?.('sunGale', { near: far, lasts: HOWL }); }
      if (galed) gale = Math.max(0, gale - dt / HOWL);
      if (gale > 0.01) {
        // (what it carries, going by you from where it began: long streaks of air, dust, grit and torn leaves; most at first)
        tA.set(eye.x - G.x, 0, eye.z - G.z).normalize(); tB.set(-tA.z, 0, tA.x);
        const m = dt * (60 + 260 * gale * gale) * strong;
        for (let q = Math.floor(m) + (Math.random() < m % 1 ? 1 : 0); q > 0; q--) {
          const back = 4 + 40 * Math.random(), across = rnd(22), sp = 38 + 46 * Math.random(), x = eye.x - tA.x * back + tB.x * across, z = eye.z - tA.z * back + tB.z * across, y = eye.y - 5 + 11 * Math.random(), p = Math.random();
          if (p < 0.34) fx.spawn({ kind: 2, x, y, z, vx: tA.x * sp, vy: rnd(2), vz: tA.z * sp, life: 0.5 + 0.5 * Math.random(), size: [1.5, 5 + 5 * Math.random()], colour: [0.64, 0.54, 0.4], alpha: 0.3 + 0.2 * gale, drag: 0.4 });
          else if (p < 0.74) fx.spawn({ kind: 5, x, y, z, vx: tA.x * sp * 1.5, vy: rnd(1), vz: tA.z * sp * 1.5, life: 0.25 + 0.3 * Math.random(), size: [0.035, 0.035], colour: [1, 0.95, 0.85], alpha: 0.5, rot: 40 + 60 * Math.random() });
          else fx.spawn({ kind: 4, x, y, z, vx: tA.x * sp + rnd(5), vy: rnd(4), vz: tA.z * sp + rnd(5), life: 0.8 + 0.8 * Math.random(), size: [0.08 + 0.12 * Math.random(), 0.08 + 0.1 * Math.random()], colour: Math.random() < 0.4 ? [0.3, 0.55, 0.14] : [0.3, 0.2, 0.11], grav: -3, drag: 0.3, rot: Math.random() * 6.283, spin: rnd(14) });
        }
      }
      bump = Math.max(0, bump - realDt * 3.2);
      shake = (3.4 * bump * bump + 1.25 * gale * gale * (0.75 + 0.25 * Math.sin(tau * 37))) * strong * far;
      fov += (7 * bump + 3 * gale - fov) * Math.min(1, realDt * 12);
      if (tau > AFTER) { on = false; shockP = 0; shell.visible = false; dust.on = false; U.uShock.value.w = 0; }
    },
  };
}

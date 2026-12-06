// Where the fist of the Sun That Walks lands: a small one of what Zenith's sun does where it lands (zenith.js). A ball
// of fire that rolls up and is gone in a few seconds (billows.js, as an explosion has), a thin ball of pressed air that
// runs out from it as far as the blow reaches, fire and embers thrown up, smoke, a blink of light, and burnt ground.
// (What it takes from you, and when, is the fight's: titan-fight.js. This is only what is seen.)
import * as THREE from 'three';
import { AIR } from './air.js';
import { createBillows } from './billows.js';

/** How much faster than an explosion's its fire rolls up and goes; how long it is shown (s). */
const QUICK = 3.4, SHOWN = 2.9;
/** The instant it lands, in frames: how long each is held (s), how many there are, how slow the world goes while they
 *  pass, and from how far off they are still drawn (m). */
const FR = 1 / 30, BEATS = 4, HELD = 0.05, SEEN = 90;

export function createSlam({ air, scene, fx, fire = null }) {
  // ---- its front: a thin ball of pressed air, white-gold where it is seen along its skin and where it runs over the ground (Zenith's) ----
  const ballGeo = new THREE.SphereGeometry(1, 56, 28);
  const makeShell = () => { const shell = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({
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
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * 1.25, min(a, 0.92));
      }`,
  }));
  air.share(shell.material); shell.visible = false; shell.frustumCulled = false; shell.renderOrder = 6; scene.add(shell); return { shell, on: false, t: 0, far: 1, speed: 1 }; };
  // (six of each, taken in turn: in a string of blows the next lands before the last has gone, and his crack bursts in a row)
  const fronts = [0, 1, 2, 3, 4, 5].map(makeShell);
  const fires = [0, 1, 2, 3, 4, 5].map(() => ({ cloud: createBillows(air, scene), t: 99, C: new THREE.Vector3(), size: 1 }));
  for (const f of fires) f.cloud.hide();
  let next = 0, nextF = 0, real = 99, count = 0, pace = 1, wide = 1, long = false;
  const place = new THREE.Vector3(), P = new THREE.Vector3();
  /** For the page: the frames of the instant it lands (page.js `nova`, as Zenith's). */
  const nova = { on: false, mode: 0, k: 0, frame: 0, at: new THREE.Vector2(0.5, 0.5), r: 0.1 };

  return {
    /** A fist lands here: its blast reaches `far` (m), its front running out at `speed` (m/s); its fire is `size` wide
     *  (m). `frames`: whether the instant is drawn in frames; `much`: how much is thrown up (1: a fist's). */
    burst(x, y, z, far, speed, size, { frames = true, much = 1, scorch = true } = {}) {
      const f = fires[next]; next = (next + 1) % fires.length;
      f.t = 0; f.size = size; f.C.set(x, y, z);
      if (frames) { real = 0; count++; wide = size; long = false; place.set(x, y + 1, z); }
      const front = fronts[nextF]; nextF = (nextF + 1) % fronts.length;
      Object.assign(front, { on: true, t: 0, far, speed }); front.shell.position.set(x, y, z);
      const W = size;
      // fire thrown up and out, embers far, and smoke
      for (let i = 0; i < 46 * much; i++) { const a = Math.random() * 6.283, sp = 4 + 15 * Math.random(), r0 = W * 0.6 * Math.random(); fx.spawn({ kind: 0, x: x + Math.cos(a) * r0, y: y + 0.5 + W * 0.3 * Math.random(), z: z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 3 + 12 * Math.random(), vz: Math.sin(a) * sp, life: 0.5 + 0.6 * Math.random(), size: [1.2 + W * 0.2, 0.3], drag: 1.6 }); }
      for (let i = 0; i < 90 * much; i++) { const a = Math.random() * 6.283, sp = 8 + 30 * Math.random(); fx.spawn({ kind: 1, x: x + Math.cos(a) * W * 0.3, y: y + 0.6, z: z + Math.sin(a) * W * 0.3, vx: Math.cos(a) * sp, vy: 6 + 22 * Math.random(), vz: Math.sin(a) * sp, life: 1 + 1.4 * Math.random(), size: [0.1, 0.03], colour: [1, 0.6 + 0.3 * Math.random(), 0.2], grav: -12, drag: 0.5 }); }
      for (let i = 0; i < 34 * much; i++) { const a = Math.random() * 6.283, sp = 5 + 14 * Math.random(), r0 = W * (0.3 + 0.8 * Math.random()); fx.spawn({ kind: 2, x: x + Math.cos(a) * r0, y: y + 0.6 + Math.random(), z: z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 1 + 4 * Math.random(), vz: Math.sin(a) * sp, life: 2 + 2 * Math.random(), size: [2, 6 + 4 * Math.random()], colour: [0.22, 0.19, 0.17], alpha: 0.45, drag: 1.2 }); }
      fx.spawn({ kind: 6, x, y: y + 2, z, life: 0.4, size: [8 + W, 26 + W * 4], colour: [1, 0.8, 0.5], alpha: 1.1 });
      if (scorch) fire?.scorch?.(x, z, W * 0.9);
    },
    /** The frames of an instant alone, from a place (what is `size` wide there, m): his crack's, as it bursts.
     *  `big`: all twelve of the frames Zenith's sun lands with, the world all but stopped, seen from anywhere (his last). */
    frames(x, y, z, size, big = false) { real = 0; count++; wide = size; long = big; place.set(x, y + 1, z); },
    nova, get pace() { return pace; },
    /** A frame (dt: the meadow's time; realDt: the clock's, which its frames go by). */
    update(dt, realDt = dt, camera = null) {
      // ---- the instant it lands: one frame of white with the world in black and lines of speed from the place, one
      // of black with the place a disc of light, one in flat tones of fire, and the day coming back through gold ----
      real += realDt;
      const b = Math.floor(real / FR), far = camera ? camera.position.distanceTo(place) : 1e9, framed = b < (long ? 12 : BEATS) && far < (long ? 900 : SEEN);
      nova.on = framed; pace = framed ? (long ? 0.02 : HELD) : 1;
      if (framed) {
        nova.frame = b + 16 * count;
        if (long) { if (b < 2) { nova.mode = 1; nova.k = b; } else if (b < 3) { nova.mode = 2; nova.k = 0; } else if (b < 7) { nova.mode = 3; nova.k = (b - 3) / 4; } else if (b < 8) { nova.mode = 4; nova.k = 0; } else if (b < 9) { nova.mode = 2; nova.k = 1; } else if (b < 10) { nova.mode = 3; nova.k = 1; } else { nova.mode = 5; nova.k = b === 10 ? 0.3 : 0.7; } }
        else if (b < 1) { nova.mode = 1; nova.k = 0; } else if (b < 2) { nova.mode = 2; nova.k = 0; } else if (b < 3) { nova.mode = 3; nova.k = 0.5; } else { nova.mode = 5; nova.k = 0.5; }
        P.copy(place).project(camera);
        if (P.z < 1 && P.z > -1) nova.at.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5); else nova.at.set(0.5, 0.42);
        nova.r = Math.min(0.26, Math.max(0.03, (wide * 1.1) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(far, 1))));
      }
      for (const f of fires) {
        if (f.t > SHOWN) continue;
        f.t += dt;
        if (f.t > SHOWN) { f.cloud.hide(); continue; }
        const rb = f.size * (0.5 + 0.5 * (1 - Math.exp(-f.t * 5))) + 0.6 * f.t;
        f.cloud.set(f.C, rb, rb * 0.5 + f.size * 0.5 * Math.max(f.t - 0.12, 0) ** 1.15 * 2, f.t * QUICK);
      }
      for (const front of fronts) {
        if (!front.on) continue;
        front.t += dt;
        const r = 1.5 + front.speed * front.t, k = Math.min(1, r / front.far), shell = front.shell;
        shell.visible = k < 1; front.on = k < 1;
        if (shell.visible) { shell.scale.setScalar(r); const U = shell.material.uniforms; U.uOn.value = 0.8 * (1 - k) ** 0.8; U.uFloor.value = shell.position.y; U.uWide.value = r; }
      }
    },
  };
}

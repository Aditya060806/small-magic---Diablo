// The Titan's crack: where his fist goes into the ground, a seam of light runs out across the meadow to where you
// stood, and then the sun comes up through it: rays standing out of the ground along its whole length, the front of
// them running out from his fist. (Ashen Vigil's boss had its like, "the furnace opens", in molten rock. This is his:
// light, not rock.)
//
// What is seen: a ribbon of light laid on the ground along the line (the seam, thin at first: the warning), and a
// row of rays, each a sheet turned to the eye, that stand up as the front passes them and die down after. Where the
// front goes the ground is burnt, and sparks go up.
//
// What it does is asked of it each frame (`reaches`): whether the front is passing a place.
import * as THREE from 'three';
import { AIR } from './air.js';

/** The seam's pieces along the line; how far apart the rays stand (m). */
const SEG = 48, APART = 0.75;
/** How fast the seam runs out and how fast the rays' front follows (m/s); how long before the front sets out (s: the warning); how long the rays stand after the front has reached the end (s). */
export const CRACK = { seam: 300, front: 125, warn: 0.24, lasts: 1.9, wide: 6.5, hot: 14 };
/** What its light takes, by where you are in it: all of it within `core` of its width and below `low` of its height;
 *  less out to `side` widths aside and up to its rays' full height. How long its seam glows in the ground after (s). */
export const LIGHT = { core: 0.6, side: 1.6, low: 0.12, embers: 7 };
/** Its second: how long its light stands, once it is up along the whole line, before the line bursts (s); how fast the
 *  bursting runs out from his fist (m/s); how far apart its blasts are (m); each one's heart, reach and fire (m). */
export const BURST = { holds: 0.5, runs: 90, apart: 7, heart: 2.5, reach: 10, fire: 3.4 };

export function createCrack({ scene, air, world, fx, fire = null, ruin = null, slam = null }) {
  // ---- the seam: a ribbon on the ground ----
  const sg = new THREE.BufferGeometry(), sp = new Float32Array((SEG + 1) * 2 * 3), su = new Float32Array((SEG + 1) * 2 * 2), si = [];
  for (let i = 0; i <= SEG; i++) { su.set([i / SEG, -1, i / SEG, 1], i * 4); if (i < SEG) { const a = i * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aAt', new THREE.BufferAttribute(su, 2)); sg.setIndex(si);
  const own = { uSeam: { value: 0 }, uFront: { value: 0 }, uLen: { value: 1 }, uFade: { value: 1 }, uHigh: { value: 12 }, uCool: { value: 0 }, uBoom: { value: 0 }, uArm: { value: 0 } };
  const seam = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...own },
    vertexShader: /* glsl */ `attribute vec2 aAt; varying vec2 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uSeam; uniform float uFront; uniform float uLen; uniform float uFade; uniform float uCool; uniform float uBoom; uniform float uArm; varying vec2 vAt;
      void main() {
        float x = vAt.x * uLen, across = abs(vAt.y);
        // (as far as it has run: a thin white line, flickering; where the rays have come up it is wide and hot)
        float run = step(vAt.x, uSeam) * (0.75 + 0.25 * aNoise(vec2(x * 3.0, uNow * 9.0)));
        float up = step(vAt.x, uFront);
        float thin = exp(-across * across * 60.0), broad = exp(-across * across * 5.0);
        float lit = 1.0 - step(vAt.x, uBoom);
        // (about to burst: it whitens, and beats faster and faster)
        float beat = uArm * (0.6 + 0.4 * sin(uNow * (18.0 + 40.0 * uArm)));
        float a = run * (thin * (1.5 + 2.5 * beat) + up * broad * (1.1 + 1.4 * beat)) * uFade * lit;
        // (after its light: the seam it opened glows in the ground, a broken line of molten rock that cools from gold through red)
        float torn = smoothstep(0.3, 0.6, aNoise(vec2(x * 0.9, 3.0))) * (0.7 + 0.3 * aNoise(vec2(x * 4.0, uNow * 1.5)));
        float ember = up * exp(-across * across * (26.0 + 30.0 * uCool)) * torn * (1.0 - uCool) * (1.0 - lit * 0.7);
        if (a + ember < 0.004) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.7, 0.24), vec3(1.0, 0.98, 0.86), clamp(thin + up * 0.5, 0.0, 1.0)) * a + mix(vec3(1.6, 0.75, 0.12), vec3(0.9, 0.1, 0.01), smoothstep(0.0, 0.7, uCool)) * ember * 1.6, 1.0);
      }`,
  }));
  // ---- the rays: sheets of light standing out of the seam, each turned to the eye about its own upright ----
  const MOST = 170, rg = new THREE.InstancedBufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); rg.setIndex([0, 1, 2, 0, 2, 3]);
  const rAt = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), rSeed = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  rg.setAttribute('iAt', rAt); rg.setAttribute('iSeed', rSeed);
  const rays = new THREE.Mesh(rg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...own },
    vertexShader: AIR + /* glsl */ `
      attribute vec4 iAt; attribute float iSeed; uniform float uFront; uniform float uSeam; uniform float uLen; uniform float uHigh; uniform float uFade; uniform float uBoom; uniform float uArm; varying vec2 vUv; varying float vOn; varying float vSeed;
      void main() {
        // (how long ago the front passed this ray, in metres of its run: it leaps up, then stands, wavering)
        float behind = (uFront - iAt.w) * uLen, on = step(0.0, behind) * (1.0 - step(iAt.w, uBoom));
        float leap = 1.0 - exp(-behind * 0.55), waver = 0.8 + 0.2 * sin(uNow * (5.0 + 4.0 * iSeed) + iSeed * 40.0);
        // (before the front comes, where the seam has run: a low flicker of light over the grass, the warning)
        float warn = step(iAt.w, uSeam) * (1.0 - on) * (0.6 + 0.4 * sin(uNow * 23.0 + iSeed * 50.0));
        float h = uHigh * ((0.45 + 0.9 * iSeed) * leap * waver * (0.35 + 0.65 * uFade) * (1.0 + 0.25 * uArm) + warn * 0.13), w = (2.4 + 3.2 * iSeed) * (0.5 + 0.5 * uFade) * (on > 0.5 ? 1.0 : 0.45);
        vec3 base = iAt.xyz, side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - base) + vec3(1e-5, 0.0, 0.0));
        vec3 p = base + side * position.x * w + vec3(0.0, position.y * h, 0.0);
        vUv = vec2(position.x + 0.5, position.y); vOn = on * uFade + warn * 0.8; vSeed = iSeed;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: AIR + /* glsl */ `
      varying vec2 vUv; varying float vOn; varying float vSeed;
      void main() {
        if (vOn < 0.004) discard;
        // (a shaft of sunlight: brightest down its middle and at its foot, thinning to nothing at its top; streaked)
        float across = abs(vUv.x - 0.5) * 2.0, streak = 0.65 + 0.35 * aNoise(vec2(vUv.x * 9.0 + vSeed * 30.0, vUv.y * 2.0 - uNow * 3.0));
        float up = clamp(1.0 - vUv.y, 0.0, 1.0);
        float a = max(0.0, 1.0 - across * across) * pow(up, 1.6) * streak * vOn;
        gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.14), vec3(1.0, 0.95, 0.72), pow(up, 2.2) * (1.0 - across * 0.6)) * a * (2.3 + 2.2 * pow(up, 6.0)), 1.0);
      }`,
  }));
  for (const m of [seam, rays]) { air.share(m.material); m.frustumCulled = false; m.visible = false; m.renderOrder = 9; scene.add(m); }
  // (both are told the same things)
  const U = (k, v) => { seam.material.uniforms[k].value = v; rays.material.uniforms[k].value = v; };

  const S = { on: false, x: 0, z: 0, dx: 0, dz: 1, len: 0, t: 0, front: 0, seam: 0, burnt: 0, struck: false, high: 12, thrown: 0, boom: 0, popped: 0, struck2: false, pops: [] };
  const P = new THREE.Vector3();
  return {
    get on() { return S.on; }, get state() { return S; },
    /** Whether its light is still up (after it, its seam only glows in the ground: another may be begun over it). */
    get lit() { return S.on && S.boom < 1; },
    /** It begins at a place and runs so far that way; its rays stand so high. */
    begin(x, z, dx, dz, len, high) {
      // (the instant his fist goes into the ground is drawn in frames, as a fist's landing is: then its light runs)
      slam?.frames?.(x, world.ground(x, z), z, BURST.fire * 1.6);
      Object.assign(S, { on: true, x, z, dx, dz, len, t: 0, front: 0, seam: 0, burnt: 0, struck: false, high, thrown: 0, boom: 0, popped: 0, struck2: false, pops: [] });
      for (let i = 0; i <= SEG; i++) {
        const d = (i / SEG) * len, px = x + dx * d, pz = z + dz * d, y = Math.max(world.ground(px, pz), world.water ?? -1e9) + 0.55, w = CRACK.wide * 0.85;
        sp.set([px + dz * w, y, pz - dx * w, px - dz * w, y, pz + dx * w], i * 6);
      }
      sg.attributes.position.needsUpdate = true;
      const n = Math.min(MOST, Math.floor(len / APART));
      for (let i = 0; i < n; i++) {
        const d = (i + 0.5) * (len / n) + (Math.random() - 0.5) * 0.6, off = (Math.random() - 0.5) * 2 * CRACK.wide * 0.8, px = x + dx * d + dz * off, pz = z + dz * d - dx * off;
        rAt.setXYZW(i, px, Math.max(world.ground(px, pz), world.water ?? -1e9), pz, d / len); rSeed.setX(i, Math.random());
      }
      rg.instanceCount = n; rAt.needsUpdate = true; rSeed.needsUpdate = true;
      U('uLen', len); U('uHigh', high); U('uFade', 1); U('uSeam', 0); U('uFront', 0); U('uCool', 0); U('uBoom', 0); U('uArm', 0);
      seam.visible = rays.visible = true;
    },
    /** How much of what it takes it takes from one at a place now (feet: { x, y, z }), 0 to 1: none unless its front is
     *  passing them (the hot stretch just behind it); all of it on the line and near the ground; less the further
     *  aside they are and the higher over it, to nothing past its edge and at the top of its light. */
    strikes(feet) {
      if (!S.on || S.front <= 0 || S.struck) return 0;
      const rx = feet.x - S.x, rz = feet.z - S.z, along = rx * S.dx + rz * S.dz, side = Math.abs(rx * S.dz - rz * S.dx);
      if (!(along > -1 && along < S.front * S.len + 0.5 && along > S.front * S.len - CRACK.hot)) return 0;
      const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
      const h = Math.max(0, feet.y - world.ground(feet.x, feet.z));
      return (1 - sm(LIGHT.core, LIGHT.side, side / CRACK.wide)) * (1 - sm(LIGHT.low, 1, h / S.high));
    },
    /** How much of what its bursting takes it takes from one at a place now, 0 to 1: by the blast nearest them of
     *  those that have just gone off, all of it at its heart and less out to its reach, up as well as aside. */
    bursts(feet) {
      if (!S.on || S.struck2 || !S.pops.length) return 0;
      const along = (feet.x - S.x) * S.dx + (feet.z - S.z) * S.dz, mine = Math.min(Math.max(0, Math.floor(S.len / BURST.apart - 0.5)), Math.max(0, Math.round(along / BURST.apart - 0.5)));
      let best = 0;
      for (const q of S.pops) { if (q.i !== mine) continue; const d = Math.hypot(feet.x - q.x, feet.y + 1 - q.y, feet.z - q.z); best = Math.max(best, d >= BURST.reach ? 0 : Math.pow(1 - Math.max(0, d - BURST.heart) / (BURST.reach - BURST.heart), 1.3)); }
      return best;
    },
    spent2() { S.struck2 = true; },
    /** It has taken from them: it takes no more. */
    spent() { S.struck = true; },
    update(dt) {
      if (!S.on) return;
      S.t += dt;
      S.seam = Math.min(1, (S.t * CRACK.seam) / S.len);
      const was = S.front;
      S.front = Math.min(1, Math.max(0, ((S.t - CRACK.warn) * CRACK.front) / S.len));
      // (its light is up along the whole line; it stands so long, beating; then the line bursts from his fist outward)
      const up = S.t - CRACK.warn - S.len / CRACK.front, went = up - BURST.holds, over = went - S.len / BURST.runs;
      const fade = over <= 0 ? 1 : Math.max(0, 1 - over / 0.4), cool = Math.min(1, Math.max(0, over) / LIGHT.embers);
      S.boom = Math.min(1, Math.max(0, (went * BURST.runs) / S.len));
      U('uSeam', S.seam); U('uFront', S.front); U('uFade', fade); U('uCool', cool); U('uBoom', S.boom); U('uArm', Math.min(1, Math.max(0, up / BURST.holds)) * (S.boom < 1 ? 1 : 0));
      S.pops.length = 0;
      while (S.boom > 0 && S.popped * BURST.apart + BURST.apart * 0.5 < S.boom * S.len) {
        const d = S.popped * BURST.apart + BURST.apart * 0.5, bx = S.x + S.dx * d, bz = S.z + S.dz * d, g = Math.max(world.ground(bx, bz), world.water ?? -1e9);
        S.pops.push({ x: bx, y: g + 1, z: bz, i: S.popped });
        slam?.burst(bx, g, bz, BURST.reach, 45, BURST.fire, { frames: false, much: 0.45 });
        if (world.digs && S.popped % 2 === 1) ruin?.heave?.(bx, bz, 3.4, { sods: 6, clods: 10, power: 1.4 });
        P.set(bx, g + 1, bz); if (ruin?.touches?.(P, 6)) ruin.blast(P, 7, 2.8);
        S.popped++;
      }
      // (where the front has just come: sparks thrown up, and the ground burnt)
      if (S.front > was) {
        const d0 = was * S.len, d1 = S.front * S.len;
        // (no sparks along it: seen far off against the sky they were dark streaks. The rays are enough.)
        void d0;
        while (S.burnt < d1) {
          const bx = S.x + S.dx * S.burnt, bz = S.z + S.dz * S.burnt, g = world.ground(bx, bz), wet = g < (world.water ?? -1e9);
          fire?.scorch?.(bx, bz, 4.2);
          if (!wet) {
            // (the ground it opens is thrown up, and burns after; fire goes up out of it; a tree on it catches, and what is built on it breaks)
            fire?.ignite?.(bx + (Math.random() - 0.5) * 5, bz + (Math.random() - 0.5) * 5, 2 + 1.5 * Math.random(), 1);
            for (let i = 0; i < 7; i++) fx.spawn({ kind: 0, x: bx + (Math.random() - 0.5) * 7, y: g + 0.5, z: bz + (Math.random() - 0.5) * 7, vx: (Math.random() - 0.5) * 5, vy: 9 + 16 * Math.random(), vz: (Math.random() - 0.5) * 5, life: 0.5 + 0.6 * Math.random(), size: [2.2, 0.5], drag: 1.2 });
            for (let i = 0; i < 4; i++) fx.spawn({ kind: 2, x: bx + (Math.random() - 0.5) * 8, y: g + 0.8, z: bz + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 7, vy: 3 + 5 * Math.random(), vz: (Math.random() - 0.5) * 7, life: 2 + 2 * Math.random(), size: [2.5, 8 + 4 * Math.random()], colour: [0.24, 0.2, 0.17], alpha: 0.4, drag: 1 });
            if (S.thrown++ % 2 === 0 && world.digs) ruin?.heave?.(bx, bz, 3.2, { sods: 5, clods: 9, power: 1.25 });
            P.set(bx, g + 1, bz); if (ruin?.touches?.(P, 5)) ruin.blast(P, 6, 2.4);
            if (fire && world.trees) for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr && tr.burnt < 0.9 && !tr.burning && Math.hypot(tr.x - bx, tr.z - bz) < CRACK.wide + 1) fire.kindle(tr); }
          }
          S.burnt += 6;
        }
      }
      if (fade <= 0) rays.visible = false;
      if (cool >= 1) { S.on = false; seam.visible = rays.visible = false; }
    },
  };
}

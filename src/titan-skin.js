// What the body of the Sun That Walks gives off. All of it is his own stuff: his seams' molten rock and his sun's
// fire, never the meadow's flames.
//
// From the first moment: embers, from where his rock is molten. They leave his real skin, wherever it has been
// carried by his joints at that moment (as Ashen Vigil's boss sheds his: nothing hangs in the air where he was), a
// few as he begins and more as he is worn down, and more again while he moves hard.
//
// A third of his life gone, he smokes: it pours off his shoulders and his back. A fist of his that goes fast pulls a
// ribbon of sunfire after it (white-gold at the fist, torn and going to orange behind, as a flare is pulled off a
// sun), and throws off drops of his molten rock; and where he steps the ground is left molten in the shape of his
// foot, a crust closing over it from its edge and its cracks the last to go dark.
//
// In the last third of his life his seams split open (titan.js `open`) and sunfire licks out of them: short
// tongues of the ribbon's own fire, each standing on a place of his real skin and going with it; and molten rock
// drips from his hands and his elbows, and glows a moment where it lands.
//
// It also says, for the ear, where he is and how hard he is moving (sound.js `titanBodyFeed`).
// The air wavers over him, always (page.js `aura`, plain). And his sun is HOT: the air round it boils, most at its edge
// and over it (page.js `haze`).
// (When a foot of his lands is the fight's: titan-fight.js.)
import * as THREE from 'three';
import { AIR } from './air.js';

/** Embers a second as he begins, and when he is all but spent; how big one is (m). */
const EMBERS = { few: 9, many: 42, size: 0.17 };
/** How fast a hand or a foot of his goes (his heights a second) to count as moving as hard as he can. */
const HARD = 1.1;
/** Worn so far (0 to 1, as main.js `heat`: 0.5 is a third of his life gone) he begins to smoke and to trail, and so much further on he does it fully. */
const SECOND = { from: 0.33, over: 0.2 };
/** His smoke: puffs a second, and the joints it leaves. */
const SMOKE = { rate: 16, from: ['clavicle_l', 'clavicle_r', 'spine_03', 'spine_02', 'upperarm_l', 'upperarm_r', 'neck_01'] };
/** What a fast hand or foot trails: how fast it must go (his heights a second) to trail any, and molten drops a second at twice that. */
const DRAG = { from: 0.42, drops: 34 };
/** The ribbon a fist pulls: how long what it leaves is seen (s), half its width (his height), and how many places along it are kept. */
const RIBBON = { lasts: 0.4, wide: 0.07, most: 56 };
/** A footprint of his: how long it takes to go cold (s), half its length and half its width (his height), how many there can be. */
const PRINT = { cools: 5.5, long: 0.1, wide: 0.06, most: 8 };

/** Worn so far he comes to his last look (1 is two thirds of his life gone), and so much further on it is all there. */
const THIRD = { from: 0.72, over: 0.24 };
/** The sunfire that licks from his seams: how many tongues at most, how long one is and half how wide (his height), how long one lasts (s, least and most), the places along one. */
const LICK = { most: 46, long: 0.115, wide: 0.027, lasts: [0.45, 0.9], pts: 5 };
/** His drips (few: one now and then, from a hand): how many a second from each place, the joints they fall from, and how fast they fall faster (m/s2). */
const DRIP = { rate: 0.45, from: ['hand_l', 'hand_r'], falls: 14 };

/** The heat of his sun: rounds of boiling air that go with it. Each: how far over its middle, how big, how much (in its radii), and its own number (100 and over: a fine boil; under 120, least on its face and most at its edge). `sun`: its radius, of his height. */
const SUNHEAT = { sun: 4.3 / 26, at: [{ up: 0, r: 2.9, k: 1, seed: 103 }, { up: 2.3, r: 2.2, k: 0.5, seed: 131 }] };

/** His end, the dust he goes to: places of his skin tried a second (those at the height he is going at leave some), and the way it is carried (x, z; m/s). */
const DUST = { tries: 3600, wind: [6.2, 2.9] };

/** His molten rock's colours, by how hot (titan.js has the same, on his skin). */
const RAMP = /* glsl */ `
  vec3 tsRamp(float h) {
    vec3 c = mix(vec3(0.84, 0.17, 0.01), vec3(1.0, 0.38, 0.03), smoothstep(0.15, 0.4, h));
    c = mix(c, vec3(1.0, 0.56, 0.06), smoothstep(0.38, 0.56, h));
    c = mix(c, vec3(1.0, 0.78, 0.18), smoothstep(0.58, 0.78, h));
    return mix(c, vec3(1.0, 0.95, 0.6), smoothstep(0.82, 1.02, h));
  }`;

export function createTitanSkin({ titan, fx, air, scene, world }) {
  let mesh = null; titan.figure.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  // (the places on his skin where his picture is molten: found once, from the picture itself)
  let seams = [];
  try {
    const map = mesh?.material?.own?.tFigure?.value, img = map?.image, uv = mesh?.geometry.attributes.uv;
    if (img && uv) {
      const W = 256, c = document.createElement('canvas'); c.width = W; c.height = W;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, W);
      const px = g.getImageData(0, 0, W, W).data;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v0 = uv.getY(i), v = map.flipY ? 1 - v0 : v0;
        const x = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W))), y = Math.min(W - 1, Math.max(0, Math.floor((v - Math.floor(v)) * W))), o = (y * W + x) * 4;
        if (px[o] / 255 - (px[o + 2] / 255) * 1.6 > 0.45) seams.push(i);
      }
    }
  } catch { /* then from anywhere on him */ }
  if (mesh && seams.length < 40) { seams = []; const n = mesh.geometry.attributes.position.count; for (let i = 0; i < n; i += 37) seams.push(i); }
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), D = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), last = {}, tips = ['hand_l', 'hand_r', 'foot_l', 'foot_r'], owed = { hand_l: 0, hand_r: 0, foot_l: 0, foot_r: 0 };
  let credit = 0, move = 0, heat = 0, shed = 0, puffs = 0, smoked = 0, dragged = 0, dustOwed = 0, dusted = 0;
  const smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
  const voice = { on: true, x: 0, y: 0, z: 0, heat: 0, move: 0, roar: 0 };

  /** Sunfire: what his ribbons and the tongues from his seams are drawn with. */
  const sunfire = () => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSeed: { value: Math.random() * 40 } },
      vertexShader: /* glsl */ `attribute vec3 aAt; varying vec3 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: AIR + RAMP + /* glsl */ `
        uniform float uSeed; varying vec3 vAt;
        void main() {
          // (vAt: how far along it, 0 at the fist; how far across, -1 to 1; how hard the fist was going when it left this)
          float along = vAt.x, across = 1.0 - abs(vAt.y);
          float n = aNoise(vec2(along * 5.0 - uNow * 2.4 + uSeed, vAt.y * 2.2 + uNow * 0.6)) * 0.6 + aNoise(vec2(along * 13.0 - uNow * 4.5, vAt.y * 5.5 + uSeed)) * 0.4;
          // it narrows behind the fist, and its edge is torn: more, the further back
          float body = smoothstep(0.0, 0.42, across * (1.0 - 0.7 * along) + (n - 0.56) * (0.25 + 0.9 * along));
          float hot = body * (1.0 - along) * (0.5 + 0.95 * n) * (0.45 + 0.55 * across) * 1.5;
          float a = body * smoothstep(0.0, 0.1, 1.0 - along) * smoothstep(0.0, 0.05, along) * min(1.0, vAt.z);
          if (a < 0.01) discard;
          gl_FragColor = vec4(tsRamp(hot) * (1.1 + 1.6 * hot), a * (0.55 + 0.45 * smoothstep(0.1, 0.5, hot)));
        }`,
    });

  // ---- the ribbon of sunfire a fist pulls after it: a strip laid along where the fist has just been, turned to the eye ----
  const ribbonOf = (hand, knuckle) => {
    const N = RIBBON.most, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), at = new Float32Array(N * 6), index = [];
    for (let i = 0; i < N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAt', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(index); geo.setDrawRange(0, 0);
    const mat = sunfire();
    air.share(mat);
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m);
    return { hand, knuckle, m, geo, pos, at, pts: [], seen: 0 };
  };
  const ribbons = mesh && air && scene ? [ribbonOf('hand_l', 'middle_01_l'), ribbonOf('hand_r', 'middle_01_r')] : [];
  const pull = (rb, dt, camera, second) => {
    const tall = titan.tall, b = titan.bones[rb.hand], kb = titan.bones[rb.knuckle]; if (!b) return;
    b.getWorldPosition(P); if (kb) { kb.getWorldPosition(Q); P.lerp(Q, 0.6); }
    const pts = rb.pts;
    for (const p of pts) p.t += dt;
    while (pts.length && pts[pts.length - 1].t > RIBBON.lasts) pts.pop();
    const head = pts[0], gone = head ? Math.hypot(P.x - head.x, P.y - head.y, P.z - head.z) : 1e9;
    if (gone > 30 * tall * dt + tall) pts.length = 0;
    // (how hard it is going: from how far it has come since the place before this)
    const v = head && head.dt > 0 ? gone / Math.max(dt, 1e-4) : 0, k = second * Math.min(1.4, Math.max(0, (v / (DRAG.from * tall) - 1) * 1.6));
    if (!pts.length || gone > 0.004 * tall) { pts.unshift({ x: P.x, y: P.y, z: P.z, t: 0, k, dt }); if (pts.length > RIBBON.most) pts.pop(); } else head.k = Math.max(head.k * 0.9, k);
    let any = 0; for (const p of pts) any = Math.max(any, p.k);
    const n = pts.length;
    if (any < 0.03 || n < 3 || !camera) { rb.m.visible = false; rb.seen = 0; return; }
    const w = RIBBON.wide * tall, pos = rb.pos, at = rb.at;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
      T.set(a.x - c.x, a.y - c.y, a.z - c.z); S.set(camera.position.x - p.x, camera.position.y - p.y, camera.position.z - p.z).cross(T);
      const l = S.length(); if (l > 1e-6) S.multiplyScalar(w / l); else S.set(0, w, 0);
      const o = i * 6, u = Math.min(1, p.t / RIBBON.lasts);
      pos[o] = p.x + S.x; pos[o + 1] = p.y + S.y; pos[o + 2] = p.z + S.z; pos[o + 3] = p.x - S.x; pos[o + 4] = p.y - S.y; pos[o + 5] = p.z - S.z;
      at[o] = u; at[o + 1] = 1; at[o + 2] = p.k; at[o + 3] = u; at[o + 4] = -1; at[o + 5] = p.k;
    }
    rb.geo.attributes.position.needsUpdate = true; rb.geo.attributes.aAt.needsUpdate = true; rb.geo.setDrawRange(0, (n - 1) * 6);
    rb.m.visible = true; rb.seen = any;
  };

  // ---- his footprints: the ground left molten in the shape of his foot, laid on the ground as it lies ----
  const RINGS = [0.38, 0.72, 1], SEG = 16;
  const printOf = () => {
    const count = 1 + RINGS.length * SEG, geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), own = new Float32Array(count * 2), index = [];
    for (let r = 0; r < RINGS.length; r++) for (let s = 0; s < SEG; s++) { const a = (s / SEG) * 6.2832, i = 1 + r * SEG + s; own[i * 2] = Math.cos(a) * RINGS[r]; own[i * 2 + 1] = Math.sin(a) * RINGS[r]; }
    for (let s = 0; s < SEG; s++) index.push(0, 1 + s, 1 + ((s + 1) % SEG));
    for (let r = 0; r < RINGS.length - 1; r++) for (let s = 0; s < SEG; s++) { const a = 1 + r * SEG + s, b = 1 + r * SEG + ((s + 1) % SEG), c = a + SEG, d = b + SEG; index.push(a, c, b, b, c, d); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aOwn', new THREE.BufferAttribute(own, 2)); geo.setIndex(index);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uCool: { value: 0 }, uSeed: { value: 0 }, uOn: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec2 aOwn; varying vec2 vOwn; void main() { vOwn = aOwn; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: AIR + RAMP + /* glsl */ `
        uniform float uCool; uniform float uSeed; uniform float uOn; varying vec2 vOwn;
        void main() {
          // (vOwn: where in the print, -1 to 1 across and along)
          vec2 q = vOwn * vec2(1.0, 1.7); float r = length(vOwn);
          float n = aNoise(q * 2.6 + uSeed), edge = 1.0 - smoothstep(0.66, 0.96, r + (n - 0.5) * 0.4);
          // its cracks: thin, wandering, joined
          float v1 = abs(aNoise(q * 3.4 + uSeed * 1.7) - 0.5), v2 = abs(aNoise(q * 7.5 - uSeed * 0.6) - 0.5);
          float crack = 1.0 - smoothstep(0.0, 0.05 + 0.07 * (1.0 - uCool), min(v1, v2 * 1.5));
          // molten all over as it is left; a crust closes from its edge inward; the cracks are the last to go dark
          float pool = 1.0 - smoothstep(0.0, 0.5, uCool * 1.9 + r * 0.7 - 0.45);
          float flick = 0.8 + 0.4 * aNoise(q * 5.0 + vec2(0.0, -uNow * 0.5));
          float hot = max(pool * (1.0 - 0.35 * r), crack * (1.0 - uCool * 0.75)) * flick * (1.0 - uCool * uCool * uCool);
          vec3 crust = vec3(0.035, 0.026, 0.02) * (0.7 + 0.6 * n);
          vec3 col = mix(crust, tsRamp(hot) * (1.0 + 1.3 * hot), smoothstep(0.06, 0.28, hot));
          float a = edge * uOn;
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
        }`,
    });
    air.share(mat);
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m);
    return { m, geo, pos, own, mat, t: 99, k: 0 };
  };
  const prints = mesh && air && scene && world ? Array.from({ length: PRINT.most }, printOf) : [];
  let nextPrint = 0, lastPrint = null;

  // ---- the sunfire that licks from his seams: so many short strips in one piece, each on a place of his skin ----
  const licks = [], lickGeo = new THREE.BufferGeometry(), lickPos = new Float32Array(LICK.most * LICK.pts * 6), lickAt = new Float32Array(LICK.most * LICK.pts * 6);
  let lickMesh = null, lit = 0, clock = 0;
  if (mesh && air && scene) {
    const index = [];
    for (let n = 0; n < LICK.most; n++) for (let i = 0; i < LICK.pts - 1; i++) { const o = (n * LICK.pts + i) * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    lickGeo.setAttribute('position', new THREE.BufferAttribute(lickPos, 3).setUsage(THREE.DynamicDrawUsage));
    lickGeo.setAttribute('aAt', new THREE.BufferAttribute(lickAt, 3).setUsage(THREE.DynamicDrawUsage));
    lickGeo.setIndex(index);
    const mat = sunfire(); air.share(mat);
    lickMesh = new THREE.Mesh(lickGeo, mat); lickMesh.frustumCulled = false; lickMesh.renderOrder = 7; lickMesh.visible = false; scene.add(lickMesh);
    for (let n = 0; n < LICK.most; n++) licks.push({ v: 0, t: 9, life: 0, ph: 0, dx: 0, dz: 0, len: 0 });
  }
  const lick = (dt, third, camera) => {
    if (!lickMesh) return;
    if (third < 0.02 || !camera) { lickMesh.visible = false; lit = 0; return; }
    const tall = titan.tall, K = LICK.pts, count = Math.ceil(LICK.most * third);
    lit = count;
    for (let n = 0; n < LICK.most; n++) {
      const lk = licks[n], o0 = n * K * 6;
      if (n >= count) { for (let i = 0; i < K * 6; i++) lickAt[o0 + i] = 0, lickPos[o0 + i] = 0; continue; }
      lk.t += dt;
      if (lk.t > lk.life) { const a = Math.random() * 6.283; Object.assign(lk, { v: seams[Math.floor(Math.random() * seams.length)], t: 0, life: LICK.lasts[0] + (LICK.lasts[1] - LICK.lasts[0]) * Math.random(), ph: Math.random() * 6.283, dx: Math.cos(a), dz: Math.sin(a), len: LICK.long * tall * (0.55 + 0.9 * Math.random()) }); }
      mesh.getVertexPosition(lk.v, P).applyMatrix4(mesh.matrixWorld);
      const u = lk.t / lk.life, grow = Math.sin(Math.PI * u) ** 0.7, k = grow * third * 1.25, w = LICK.wide * tall;
      for (let i = 0; i < K; i++) {
        const f = i / (K - 1), sway = Math.sin(clock * 8 + lk.ph + f * 2.2) * 0.24 * lk.len * f, y = f * lk.len * (0.3 + 0.7 * grow);
        Q.set(P.x + lk.dx * sway, P.y + y, P.z + lk.dz * sway);
        T.set(lk.dx * 0.3, 1, lk.dz * 0.3); S.set(camera.position.x - Q.x, camera.position.y - Q.y, camera.position.z - Q.z).cross(T);
        const l = S.length(), ww = w * (1 - 0.55 * f); if (l > 1e-6) S.multiplyScalar(ww / l); else S.set(ww, 0, 0);
        const o = o0 + i * 6;
        lickPos[o] = Q.x + S.x; lickPos[o + 1] = Q.y + S.y; lickPos[o + 2] = Q.z + S.z; lickPos[o + 3] = Q.x - S.x; lickPos[o + 4] = Q.y - S.y; lickPos[o + 5] = Q.z - S.z;
        lickAt[o] = f; lickAt[o + 1] = 1; lickAt[o + 2] = k; lickAt[o + 3] = f; lickAt[o + 4] = -1; lickAt[o + 5] = k;
      }
    }
    lickGeo.attributes.position.needsUpdate = true; lickGeo.attributes.aAt.needsUpdate = true; lickMesh.visible = true;
  };
  // ---- the heat of his sun ----
  const air0 = SUNHEAT.at.map((a) => ({ x: 0, y: 0, z: 0, r: 1, k: 0, seed: a.seed }));
  const breathe = () => {
    const h = titan.head, R = titan.tall * SUNHEAT.sun * Math.max(titan.sunSize ?? 1, 0), on = Math.min(1, (titan.sunSize ?? 1) * 3);
    for (let i = 0; i < air0.length; i++) { const a = SUNHEAT.at[i], q = air0[i]; q.x = h.x; q.y = h.y + a.up * R; q.z = h.z; q.r = Math.max(a.r * R, 0.01); q.k = a.k * on; }
  };
  // ---- his drips: molten rock let fall from his hands and elbows, that glows a moment where it lands ----
  const falling = []; let dripOwed = 0, dripped = 0;
  const drip = (dt, third) => {
    const tall = titan.tall;
    if (third > 0.02) {
      dripOwed += dt * DRIP.rate * DRIP.from.length * third;
      while (dripOwed >= 1) {
        dripOwed--;
        const b = titan.bones[DRIP.from[Math.floor(Math.random() * DRIP.from.length)]]; if (!b || !world) continue;
        b.getWorldPosition(P); P.x += 0.04 * tall * (Math.random() - 0.5); P.z += 0.04 * tall * (Math.random() - 0.5); P.y -= 0.02 * tall;
        const g = world.ground(P.x, P.z), h = P.y - g; if (h < 0.6) continue;
        const t = Math.sqrt((2 * h) / DRIP.falls); dripped++;
        fx.spawn({ kind: 1, x: P.x, y: P.y, z: P.z, vx: 0, vy: -0.01, vz: 0, life: t, size: [0.34, 0.26], colour: [1, 0.78, 0.26], grav: -DRIP.falls, drag: 0 });
        if (falling.length < 80) falling.push({ x: P.x, y: g, z: P.z, t });
      }
    }
    for (let i = falling.length - 1; i >= 0; i--) {
      const d = falling[i]; d.t -= dt; if (d.t > 0) continue;
      falling.splice(i, 1);
      fx.spawn({ kind: 6, x: d.x, y: d.y + 0.4, z: d.z, life: 1.0, size: [1.1, 0.4], colour: [1, 0.62, 0.2], alpha: 0.6 });
      for (let j = 0; j < 2; j++) { const a = Math.random() * 6.283, sp = 2 + 4 * Math.random(); fx.spawn({ kind: 1, x: d.x, y: d.y + 0.3, z: d.z, vx: Math.cos(a) * sp, vy: 3 + 4 * Math.random(), vz: Math.sin(a) * sp, life: 0.5 + 0.5 * Math.random(), size: [0.2, 0.06], colour: [1, 0.7, 0.22], grav: -12, drag: 0.4 }); }
    }
  };

  const cool = (dt) => {
    for (const pr of prints) {
      if (!pr.m.visible) continue;
      pr.t += dt;
      if (pr.t > PRINT.cools) { pr.m.visible = false; continue; }
      const u = pr.t / PRINT.cools; pr.mat.uniforms.uCool.value = u; pr.mat.uniforms.uOn.value = pr.k * smooth(pr.t / 0.12) * (1 - smooth((u - 0.8) / 0.2));
    }
  };

  return {
    get dusted() { return dusted; },
    /**
     * His end (titan-fight.js): he goes to dust from a height down (`y`, m in the world; `band`, how ragged, m), and it
     * leaves him there: motes of his gold that cool as they go, and grey ash, carried off on the wind. `k`: how much of
     * it. His fire is out: nothing licks from him, nothing trails, and his footprints go cold.
     */
    crumble(dt, y, band, k) {
      if (lickMesh) lickMesh.visible = false; lit = 0;
      for (const rb of ribbons) { rb.m.visible = false; rb.pts.length = 0; rb.seen = 0; }
      cool(dt);
      if (!mesh || dt <= 0 || k <= 0) return;
      const n = mesh.geometry.attributes.position.count, [wx, wz] = DUST.wind;
      dustOwed = Math.min(160, dustOwed + dt * DUST.tries * k);
      while (dustOwed >= 1) {
        dustOwed--;
        mesh.getVertexPosition(Math.floor(Math.random() * n), P).applyMatrix4(mesh.matrixWorld);
        const d = (P.y - y) / band; if (d > 0.9 || d < -1.1) continue;
        dusted++;
        // (mostly ash, pale, in flakes that are carried a long way; some of it his gold still, small, soon cold)
        const g = 0.45 + 1.0 * Math.random();
        if (Math.random() < 0.28) { const h = 0.45 + 0.55 * Math.random(); fx.spawn({ kind: 1, x: P.x, y: P.y, z: P.z, vx: wx * g + 1.4 * (Math.random() - 0.5), vy: -0.2 + 1.5 * Math.random(), vz: wz * g + 1.4 * (Math.random() - 0.5), life: 1.1 + 1.7 * Math.random(), size: [0.09 + 0.12 * Math.random(), 0.03], colour: [h, h * (0.62 + 0.2 * Math.random()), h * 0.2], grav: 0.3, drag: 0.2 }); }
        else { const c = 0.5 + 0.22 * Math.random(); fx.spawn({ kind: 2, x: P.x, y: P.y, z: P.z, vx: wx * g + 0.8 * (Math.random() - 0.5), vy: -0.3 + 1.0 * Math.random(), vz: wz * g + 0.8 * (Math.random() - 0.5), life: 3.0 + 3.2 * Math.random(), size: [0.3 + 0.3 * Math.random(), 0.9 + 0.9 * Math.random()], colour: [c, c * 0.95, c * 0.9], alpha: 0.62, drag: 0.12, grav: 0.1 }); }
      }
    },
    get seams() { return seams.length; }, get shed() { return shed; }, get move() { return move; }, get smoked() { return smoked; }, get dragged() { return dragged; }, get second() { return smooth((heat - SECOND.from) / SECOND.over); },
    /** For the page: the rounds of boiling air at his sun. */
    get haze() { return air0; },
    get third() { return smooth((heat - THIRD.from) / THIRD.over); }, get licks() { return lit; }, get dripped() { return dripped; },
    get ribbon() { return Math.max(0, ...ribbons.map((r) => r.seen)); }, get prints() { return prints.filter((p) => p.m.visible).length; }, get lastPrint() { return lastPrint; },
    /** For the ear: where he is, how far he is worn down, how hard he is moving. */
    get voice() { const c = titan.chest; voice.x = c.x; voice.y = c.y; voice.z = c.z; voice.heat = heat; voice.move = move; voice.roar = smooth((heat - THIRD.from) / THIRD.over); return voice; },
    /** A foot of his has come down here (`yaw`: the way he faces): past a third of his life gone, the ground is left molten in its shape. */
    print(x, y, z, yaw) {
      const k = smooth((heat - SECOND.from) / SECOND.over);
      if (k < 0.05 || !prints.length) return false;
      const pr = prints[nextPrint]; nextPrint = (nextPrint + 1) % prints.length;
      const tall = titan.tall, hl = PRINT.long * tall, hw = PRINT.wide * tall, s = Math.sin(yaw), c = Math.cos(yaw), cx = x + s * 0.03 * tall, cz = z + c * 0.03 * tall;
      for (let i = 0; i < pr.own.length / 2; i++) {
        const u = pr.own[i * 2] * hw, v = pr.own[i * 2 + 1] * hl, wx = cx + c * u + s * v, wz = cz - s * u + c * v;
        pr.pos[i * 3] = wx; pr.pos[i * 3 + 1] = world.ground(wx, wz) + 0.2; pr.pos[i * 3 + 2] = wz;
      }
      pr.geo.attributes.position.needsUpdate = true; pr.geo.computeBoundingSphere(); pr.t = 0; pr.k = k; lastPrint = { x: cx, y, z: cz }; pr.mat.uniforms.uSeed.value = Math.random() * 60; pr.m.visible = true;
      // (and it spits: drops of it thrown up, and a light)
      for (let i = 0; i < 14 * k; i++) { const a = Math.random() * 6.283, sp = 3 + 6 * Math.random(); fx.spawn({ kind: 1, x: cx + Math.cos(a) * hw, y: y + 0.4, z: cz + Math.sin(a) * hw, vx: Math.cos(a) * sp, vy: 4 + 7 * Math.random(), vz: Math.sin(a) * sp, life: 0.7 + 0.7 * Math.random(), size: [0.42, 0.14], colour: [1, 0.72 + 0.2 * Math.random(), 0.24], grav: -14, drag: 0.3 }); }
      fx.spawn({ kind: 6, x: cx, y: y + 1, z: cz, life: 0.6, size: [hl * 2.5, hl * 5], colour: [1, 0.7, 0.3], alpha: 0.8 * k });
      return true;
    },
    /** A frame. `worn`: how far he is worn down (0 as he begins, 1 at his last). `camera`: the eye, which his ribbons are turned to. */
    update(dt, worn = 0, camera = null) {
      if (!mesh || dt <= 0) return;
      heat = Math.min(1, Math.max(0, worn));
      const second = smooth((heat - SECOND.from) / SECOND.over), tall = titan.tall;
      let fast = 0;
      for (const n of tips) {
        const b = titan.bones[n]; if (!b) continue;
        b.getWorldPosition(P);
        if (!last[n]) { last[n] = P.clone(); continue; }
        const L = last[n], v = P.distanceTo(L) / dt; fast = Math.max(fast, v);
        // (drops of his molten rock, thrown off along the way it is going, that arc and fall)
        const over = Math.min(2.5, v / (DRAG.from * tall) - 1);
        if (second > 0.02 && over > 0 && v < 12 * tall) {
          D.copy(P).sub(L).multiplyScalar(1 / dt);
          owed[n] += dt * second * over * DRAG.drops;
          while (owed[n] >= 1) {
            owed[n]--; dragged++;
            Q.lerpVectors(L, P, Math.random());
            fx.spawn({ kind: 1, x: Q.x + 0.04 * tall * (Math.random() - 0.5), y: Q.y + 0.04 * tall * (Math.random() - 0.5), z: Q.z + 0.04 * tall * (Math.random() - 0.5), vx: D.x * 0.35 + 6 * (Math.random() - 0.5), vy: D.y * 0.35 + 5 * (Math.random() - 0.3), vz: D.z * 0.35 + 6 * (Math.random() - 0.5), life: 0.7 + 0.9 * Math.random(), size: [0.3 + 0.25 * Math.random(), 0.12], colour: [1, 0.7 + 0.22 * Math.random(), 0.22], grav: -13, drag: 0.35 });
          }
        }
        L.copy(P);
      }
      for (const rb of ribbons) pull(rb, dt, camera, second);
      const third = smooth((heat - THIRD.from) / THIRD.over);
      clock += dt; titan.open = third; lick(dt, third, camera); drip(dt, third); breathe();
      cool(dt);
      // (his smoke: dark, off his shoulders and his back, going up and thinning)
      if (second > 0.02) {
        puffs += dt * SMOKE.rate * second * (1 + move);
        while (puffs >= 1) {
          puffs--; smoked++;
          const b = titan.bones[SMOKE.from[Math.floor(Math.random() * SMOKE.from.length)]]; if (!b) continue;
          b.getWorldPosition(P); const j = 0.07 * tall;
          fx.spawn({ kind: 2, x: P.x + j * (Math.random() - 0.5), y: P.y + 0.03 * tall + j * 0.6 * Math.random(), z: P.z + j * (Math.random() - 0.5), vx: 1.4 * (Math.random() - 0.5), vy: 2.2 + 2.4 * Math.random(), vz: 1.4 * (Math.random() - 0.5), life: 2.2 + 1.8 * Math.random(), size: [0.08 * tall, 0.3 * tall + 2 * Math.random()], colour: [0.13, 0.11, 0.1], alpha: 0.36, drag: 0.5, grav: 0.5 });
        }
      }
      move += (Math.min(1, fast / (tall * HARD)) - move) * Math.min(1, dt * 6);
      credit = Math.min(12, credit + dt * (EMBERS.few + (EMBERS.many - EMBERS.few) * heat) * (1 + 1.5 * move));
      while (credit >= 1) {
        credit--; shed++;
        mesh.getVertexPosition(seams[Math.floor(Math.random() * seams.length)], P).applyMatrix4(mesh.matrixWorld);
        fx.spawn({ kind: 1, x: P.x, y: P.y, z: P.z, vx: 1.8 * (Math.random() - 0.5), vy: 0.7 + 2.3 * Math.random(), vz: 1.8 * (Math.random() - 0.5), life: 1.3 + 1.7 * Math.random(), size: [EMBERS.size, 0.05], colour: [1, 0.5 + 0.35 * Math.random(), 0.14], grav: 1.2, drag: 0.5 });
      }
    },
  };
}

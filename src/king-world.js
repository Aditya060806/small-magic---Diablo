// Orvane's presence in the world: what the meadow becomes while he stands in it.
//
// He does not bring a backdrop; he takes the day. As he comes a black disc slides over the sun, the light goes low and
// red, the blue drains out of the sky and the air thickens to smoke; ash begins to fall, and embers go up through it.
// What burns keeps its colour and everything else gives it up (the grade, page.js), so his fissures, his fire and the
// ember of his eyes become the brightest things there are. As he is pressed it deepens; at his last the sky itself burns.
// When he falls, or goes, the disc slides off and the day comes back.
//
// What is here, all of it drawn in a handful of draw calls and moved on the card:
//   the eclipse     the air's light (air.js: sun, sky, haze, thickness) laid over the day's own, and the sky's disc
//                   and corona (world.js uEcl). Unlimited Void lights the world its own way (domain.js): while it holds
//                   the light (air.held) this only keeps the day's light it will go back to (air.base).
//   ash             a field of flakes and embers about the eye, falling through the wind, stopped with time (uNow).
//   the vortex      the ash of the meadow drawn into a turning column where he is coming, and blown out of it as he
//                   is lit.
//   rings           fire running out over the ground from a place, charring it (the char is written to the ground's
//                   state, and stays).
//   footprints      where he walks the grass is burnt in the shape of his feet, white-hot and cooling.
//   the heat        the air shimmering off him (page.js), the grade, the corners, grain.
//
//   createPresence({ air, world, renderer, grade }) -> { want, update(dt, realDt), apply(post, camera), vortex,
//                                                          ring(c, R, dur), step(x, z, yaw, side, heat), clear() }
import * as THREE from 'three';
import { AIR } from './air.js';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const toward = (v, to, rate, dt) => v + (to - v) * Math.min(1, rate * dt);

// The light of his day, and of his last (burning).
const ECL = { sun: [0.46, 0.2, 0.1], sky: [0.05, 0.045, 0.075], haze: [0.13, 0.065, 0.05], hazeSun: [0.5, 0.2, 0.06], airK: 0.0065 };
const BURN = { sun: [0.62, 0.15, 0.05], sky: [0.055, 0.025, 0.024], haze: [0.11, 0.032, 0.02], hazeSun: [0.55, 0.12, 0.02], airK: 0.0062 };
const ASH_BOX = [64, 36, 64];

export function createPresence({ air, world, renderer, grade }) {
  const U = air.uniforms;
  // the day's own light: what is laid over, and what is gone back to (shared, so Unlimited Void goes back to it too)
  const base = (air.base ??= { sunCol: U.uSunCol.value.clone(), skyCol: U.uSkyCol.value.clone(), haze: U.uHaze.value.clone(), hazeSun: U.uHazeSun.value.clone(), airK: U.uAirK.value });
  const day = { sunCol: base.sunCol.clone(), skyCol: base.skyCol.clone(), haze: base.haze.clone(), hazeSun: base.hazeSun.clone(), airK: base.airK };
  const thrift = () => Boolean(grade?.name?.startsWith('low'));

  /** What the King wants of the day this frame (each 0..1), eased toward. */
  const want = { eclipse: 0, slide: 0, burn: 0, flare: 0, ash: 0, embers: 0, heat: 0, hush: 0, grain: 0, at: new THREE.Vector3(), tall: 3, fast: false };
  const now = { eclipse: 0, slide: 0, burn: 0, flare: 0, ash: 0, embers: 0, heat: 0, hush: 0, grain: 0 };
  let windWas = null, clock = 0, written = false;

  // ------------------------------------------------------------------------------------------------ ash
  const N = grade?.name?.startsWith('low') ? 1800 : grade?.name?.startsWith('medium') ? 4200 : 7000;
  const seeds = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { seeds[i * 4] = Math.random(); seeds[i * 4 + 1] = Math.random(); seeds[i * 4 + 2] = Math.random(); seeds[i * 4 + 3] = Math.random(); }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  ashGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const ashU = { uAshF: { value: new THREE.Vector4(0, 0.05, 0, 1) }, uAshW: { value: new THREE.Vector3(0.6, 0, 0.3) }, uPxH: { value: 720 } };
  const ashMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...ashU }, transparent: true, depthWrite: false,
    vertexShader: AIR + /* glsl */ `
      attribute vec4 aSeed; uniform vec4 uAshF; uniform vec3 uAshW; uniform float uPxH;
      varying vec4 vC; varying float vEmber; varying float vRot; varying float vFlip; varying vec3 vW;
      void main() {
        const vec3 BOX = vec3(${ASH_BOX.map((v) => v.toFixed(1)).join(', ')});
        float t = uNow, s4 = aSeed.w, r1 = fract(s4 * 7.31), r2 = fract(s4 * 3.77), r3 = fract(s4 * 11.13);
        float ember = step(1.0 - uAshF.y, r1);
        float on = step(s4, uAshF.x) + ember * step(s4, min(1.0, uAshF.x * 3.0 + uAshF.y * 4.0));
        vec3 vel = vec3(uAshW.x, -(0.55 + 0.8 * r2), uAshW.z) * (0.7 + 0.6 * r3);
        if (ember > 0.5) vel.y = 0.45 + 1.4 * r2;
        vec3 sway = vec3(sin(t * (0.5 + aSeed.x) + aSeed.y * 30.0), 0.0, cos(t * (0.45 + aSeed.z) + aSeed.x * 30.0)) * (0.5 + ember * 0.9);
        vec3 p = aSeed.xyz * BOX + vel * t + sway;
        p = mod(p - cameraPosition + BOX * 0.5, BOX) - BOX * 0.5 + cameraPosition;
        vW = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = max(-mv.z, 0.05);
        float size = ember > 0.5 ? 0.035 + 0.03 * r3 : 0.05 + 0.07 * r3;
        float px = size * projectionMatrix[1][1] * uPxH * 0.5 / d;
        gl_PointSize = min(step(0.5, on) * max(px, ember > 0.5 ? 1.6 : 1.1), 48.0);
        // (nothing right at the eye, and thinner far off: the air takes them)
        float fade = smoothstep(0.4, 1.4, d) * (1.0 - smoothstep(22.0, 31.0, d));
        if (ember > 0.5) {
          float tw = 0.55 + 0.45 * sin(t * (4.0 + 5.0 * r2) + aSeed.x * 40.0);
          vC = vec4(vec3(2.8, 0.85, 0.2) * tw * (1.0 + 2.0 * uAshF.z), fade * min(1.0, px / 1.6));
        } else {
          // (a flake of ash: pale grey, lit by what light there is; and seen smaller than a pixel, fainter)
          vec3 lc = vec3(0.6, 0.57, 0.55) * (uSunCol * 0.5 + uSkyCol * 1.4 + vec3(0.06));
          vC = vec4(lc, fade * 0.8 * min(1.0, px / 1.1));
        }
        vEmber = ember; vRot = aSeed.x * 6.28 + t * (0.6 + r2); vFlip = abs(sin(t * (1.2 + 2.0 * r3) + aSeed.z * 20.0));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: AIR + /* glsl */ `
      varying vec4 vC; varying float vEmber; varying float vRot; varying float vFlip; varying vec3 vW;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        if (vEmber < 0.5) { float c = cos(vRot), s = sin(vRot); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.y /= max(0.25, vFlip); }
        float r = dot(q, q);
        if (r > 1.0) discard;
        float a = vC.a * (vEmber > 0.5 ? (1.0 - r) * (1.0 - r) : 1.0 - smoothstep(0.55, 1.0, r));
        vec3 col = vEmber > 0.5 ? vC.rgb : air(vC.rgb, vW);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const ash = new THREE.Points(ashGeo, ashMat);
  ash.frustumCulled = false; ash.renderOrder = 5; ash.visible = false;
  world.group.add(ash);

  // ------------------------------------------------------------------------------------------------ the vortex
  // A column of ash he is made out of: every grain begins where it lay in the air about the place, scattered and high,
  // and is drawn in on a tightening spiral to a column his size; at the blast each is thrown straight out from it, and
  // the ones that were nearest him go out as embers.
  const NV = thrift() ? 2000 : 5200;
  const vs = new Float32Array(NV * 4);
  for (let i = 0; i < NV; i++) { vs[i * 4] = Math.random() * Math.PI * 2; vs[i * 4 + 1] = Math.random(); vs[i * 4 + 2] = Math.random(); vs[i * 4 + 3] = Math.random(); }
  const vxGeo = new THREE.BufferGeometry();
  vxGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NV * 3), 3));
  vxGeo.setAttribute('aV', new THREE.BufferAttribute(vs, 4));
  const vxU = { uVx: { value: new THREE.Vector4() }, uVxC: { value: new THREE.Vector4(0, 0, 0, 3) }, uVxB: { value: new THREE.Vector4() }, uPxH: ashU.uPxH };
  const vxMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...vxU }, transparent: true, depthWrite: false,
    vertexShader: AIR + /* glsl */ `
      attribute vec4 aV; uniform vec4 uVx; uniform vec4 uVxC; uniform vec4 uVxB; uniform float uPxH;
      varying vec4 vC; varying vec3 vW; varying float vHot;
      // uVx: x how far drawn in, y how far blown out, z the spin (its own clock), w how much of it there is
      // uVxB: x how hot it is (lit from within), y how much is ember
      void main() {
        float r0 = aV.y, h = aV.z, rnd = aV.w;
        // (seven strands of it, each a spiral that winds tighter the higher it goes; a few grains loose between)
        float strand = floor(aV.x / 6.2832 * 7.0), loose = step(0.82, rnd);
        float a0 = mix(strand / 7.0 * 6.2832 + (r0 - 0.5) * 0.22, aV.x, loose);
        float g = uVx.x, gE = g * g * (3.0 - 2.0 * g), b = uVx.y;
        float tall = uVxC.w;
        // (where it lay: in a wide ring, high and low; where it goes: the column, thicker at his shoulders)
        float rFar = 3.0 + r0 * 9.0, yFar = 0.3 + h * 9.0 + rnd * 3.0;
        float waist = 0.32 + 0.34 * sin(clamp(h, 0.0, 1.0) * 3.14159) + 0.18 * smoothstep(0.55, 0.8, h);
        float rNear = waist * (0.55 + 0.6 * r0), yNear = h * tall * 1.12;
        float r = mix(rFar, rNear, gE), y = mix(yFar, yNear, gE);
        float spin = uVx.z * (0.9 + 2.6 * gE / max(r, 0.35)) + a0 + h * (2.5 + 5.0 * gE);
        // (blown out: straight away from him, rising a little and falling)
        float bE = 1.0 - pow(1.0 - clamp(b, 0.0, 1.0), 2.4);
        r += bE * (5.0 + 16.0 * rnd) * (0.6 + 0.4 * h);
        y += bE * (1.5 + 3.0 * rnd) - b * b * 2.5;
        vec3 p = uVxC.xyz + vec3(cos(spin) * r, y, sin(spin) * r);
        vW = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = max(-mv.z, 0.05);
        float ember = step(1.0 - uVxB.y, fract(rnd * 13.7));
        float size = mix(0.03 + 0.065 * r0, 0.026, ember);
        gl_PointSize = min(max(size * projectionMatrix[1][1] * uPxH * 0.5 / d, 1.0), 64.0) * step(0.001, uVx.w);
        vHot = ember;
        float fadeIn = smoothstep(0.0, 0.25, g + b), fadeOut = 1.0 - smoothstep(0.55, 1.0, b);
        vec3 sootC = vec3(0.09, 0.08, 0.08) * (uSunCol * 0.6 + uSkyCol * 1.6 + 0.1) + vec3(1.6, 0.5, 0.12) * uVxB.x * smoothstep(0.6, 1.0, gE) * pow(1.0 - r0, 2.0) * 0.9;
        vec3 emberC = vec3(3.0, 1.0, 0.25) * (0.6 + 0.6 * uVxB.x);
        vC = vec4(mix(sootC, emberC, ember), uVx.w * fadeIn * fadeOut * smoothstep(2.0, 4.5, d) * mix(0.4, 0.95, gE) * mix(1.0, 0.45, loose) * mix(0.75, 1.0, ember) * (ember > 0.5 ? smoothstep(0.0, 0.25, b + uVxB.x * 0.5) : 1.0));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: AIR + /* glsl */ `
      varying vec4 vC; varying vec3 vW; varying float vHot;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q);
        if (r > 1.0) discard;
        float a = vC.a * (vHot > 0.5 ? (1.0 - r) * (1.0 - r) : (1.0 - smoothstep(0.2, 1.0, r)) * 0.9);
        gl_FragColor = vec4(vHot > 0.5 ? vC.rgb : air(vC.rgb, vW), a);
      }`,
  });
  const vx = new THREE.Points(vxGeo, vxMat);
  vx.frustumCulled = false; vx.renderOrder = 6; vx.visible = false;
  world.group.add(vx);
  const vortex = {
    /** Where, and how tall a column. */
    at(p, tall) { vxU.uVxC.value.set(p.x, p.y, p.z, tall); },
    /** gather 0..1, blast 0..1, how hot, how much is ember, how much of it is there. */
    set(gather, blast, hot = 0, ember = 0.04, amount = 1, spin = 0) { vxU.uVx.value.x = gather; vxU.uVx.value.y = blast; vxU.uVx.value.z = spin; vxU.uVx.value.w = amount; vxU.uVxB.value.set(hot, ember, 0, 0); vx.visible = amount > 0.001; },
  };

  // ------------------------------------------------------------------------------------------------ rings of fire, and footprints
  // Both are laid on the ground: grids whose every point is put on the ground's height where it is (tHeight), a hair over.
  const onGround = /* glsl */ `
    float gH(vec2 xz) { return texture2D(tHeight, (xz - uMap.xy) * uMap.z).r; }`;
  const RINGS = 3;
  const ringU = { uRingA: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uRingB: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  const ringGeo = new THREE.PlaneGeometry(2, 2, 64, 64); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...ringU }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: AIR + onGround + /* glsl */ `
      uniform vec4 uRingA[${RINGS}]; uniform vec4 uRingB[${RINGS}];
      attribute float aWhich; varying vec3 vW; varying float vI;
      void main() {
        int i = int(aWhich + 0.5); vec4 A = uRingA[i];
        vec3 p = vec3(A.x + position.x * A.w, 0.0, A.z + position.z * A.w);
        p.y = gH(p.xz) + 0.04;
        vW = p; vI = aWhich;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: AIR + /* glsl */ `
      uniform vec4 uRingA[${RINGS}]; uniform vec4 uRingB[${RINGS}];
      varying vec3 vW; varying float vI;
      void main() {
        int i = int(vI + 0.5); vec4 A = uRingA[i], B = uRingB[i];
        // A: centre (x, y, z), reach (the grid's half-width); B: x how far the fire has run (m), y how much is left of it, z its age
        vec2 q = vW.xz - A.xz; float d = length(q), ang = atan(q.y, q.x);
        float wob = (aNoise(vec2(ang * 5.0, B.z * 0.6)) - 0.5) * 1.4 + (aNoise(vec2(ang * 17.0, 3.0)) - 0.5) * 0.5;
        float front = B.x + wob * (0.15 + 0.06 * B.x);
        float inside = 1.0 - smoothstep(front - 0.25, front + 0.05, d);
        float band = exp(-pow((d - front) / (0.35 + 0.05 * B.x), 2.0));
        float tongues = smoothstep(0.35, 0.8, aNoise(vec2(ang * 22.0 + d * 0.8, d * 2.0 - uNow * 3.0)));
        // (behind the front, the ground it has just passed: dark, with only a scatter of embers dying in it)
        float behind = clamp((front - d) / 3.0, 0.0, 1.0);
        float sparks = smoothstep(0.8, 0.95, aNoise(vW.xz * 4.0 + vec2(uNow * 0.3, 0.0))) * (1.0 - behind) * (1.0 - smoothstep(0.0, 2.5, B.z - d / max(B.x, 1.0)));
        vec3 hot = mix(vec3(3.2, 1.5, 0.45), vec3(2.2, 0.45, 0.07), clamp(B.z * 0.6, 0.0, 1.0));
        float flame = band * (0.25 + 1.6 * tongues * tongues) * (1.0 - smoothstep(0.35, 0.95, B.x / max(A.w - 2.5, 1.0)));
        vec3 col = hot * flame + vec3(2.0, 0.45, 0.06) * sparks;
        float a = clamp(flame * 0.9 + sparks * 0.8 + inside * 0.35 * (1.0 - behind) * (1.0 - smoothstep(0.0, 2.0, B.z)), 0.0, 1.0) * B.y * (1.0 - smoothstep(A.w * 0.85, A.w, d));
        vec3 c = mix(vec3(0.02, 0.015, 0.013), col, clamp(flame + sparks, 0.0, 1.0));
        gl_FragColor = vec4(c, a);
      }`,
  });
  {
    const n = ringGeo.attributes.position.count, which = new Float32Array(n * RINGS);
    const geos = [];
    for (let i = 0; i < RINGS; i++) { const g = ringGeo.clone(); g.setAttribute('aWhich', new THREE.BufferAttribute(new Float32Array(n).fill(i), 1)); geos.push(g); }
    void which;
    const merged = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3 * RINGS), wh = new Float32Array(n * RINGS), idx = [];
    geos.forEach((g, i) => { pos.set(g.attributes.position.array, i * n * 3); wh.set(g.attributes.aWhich.array, i * n); for (const k of g.index.array) idx.push(k + i * n); });
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3)); merged.setAttribute('aWhich', new THREE.BufferAttribute(wh, 1)); merged.setIndex(idx);
    ringGeo.dispose();
    var ringMesh = new THREE.Mesh(merged, ringMat); // eslint-disable-line no-var
  }
  ringMesh.frustumCulled = false; ringMesh.renderOrder = 3; ringMesh.visible = false;
  world.group.add(ringMesh);
  const rings = Array.from({ length: RINGS }, () => ({ on: false, c: new THREE.Vector3(), R: 0, dur: 1, t: 0, charred: 0 }));
  let ringNext = 0;

  // footprints: a pool of small grids, each a pair of feet's one print
  const FP = 40;
  const fpGeo = new THREE.PlaneGeometry(1, 1, 4, 6); fpGeo.rotateX(-Math.PI / 2);
  const fpData = new Float32Array(FP * 4), fpData2 = new Float32Array(FP * 4);
  const fpInst = new THREE.InstancedBufferGeometry();
  fpInst.index = fpGeo.index; fpInst.setAttribute('position', fpGeo.attributes.position); fpInst.setAttribute('uv', fpGeo.attributes.uv);
  const fpA = new THREE.InstancedBufferAttribute(fpData, 4), fpB = new THREE.InstancedBufferAttribute(fpData2, 4);
  fpInst.setAttribute('aFp', fpA); fpInst.setAttribute('aFp2', fpB); fpInst.instanceCount = FP;
  const fpMat = new THREE.ShaderMaterial({
    uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    vertexShader: AIR + onGround + /* glsl */ `
      attribute vec4 aFp; attribute vec4 aFp2; varying vec2 vQ; varying vec4 vF; varying vec3 vW;
      void main() {
        // aFp: x, z, yaw, when (uNow); aFp2: side (+1 left, -1 right), size (m), heat, on
        float c = cos(aFp.z), s = sin(aFp.z);
        vec2 local = position.xz * vec2(0.5, 1.0) * aFp2.y;
        vec2 xz = aFp.xy + vec2(local.x * c + local.y * s, -local.x * s + local.y * c);
        vec3 p = vec3(xz.x, gH(xz) + 0.03, xz.y);
        vQ = position.xz * vec2(aFp2.x, 1.0); vF = vec4(uNow - aFp.w, aFp2.z, aFp2.w, aFp2.x); vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p * step(0.5, aFp2.w), 1.0);
      }`,
    fragmentShader: AIR + /* glsl */ `
      varying vec2 vQ; varying vec4 vF; varying vec3 vW;
      // a bare foot's print, in (x across, y along: heel at -0.5, toes at +0.5): the sole and heel, its arch drawn in,
      // and five toes
      float print(vec2 q) {
        float sole = length((q - vec2(0.02, 0.06)) / vec2(0.36, 0.33)) - 1.0;
        float heel = length((q - vec2(-0.02, -0.3)) / vec2(0.3, 0.2)) - 1.0;
        float arch = length((q - vec2(-0.3, -0.05)) / vec2(0.12, 0.22)) - 1.0;
        float f = max(min(sole, heel), -arch);
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          vec2 tc = vec2(-0.2 + 0.1 * fi + (i == 0 ? -0.02 : 0.0), 0.42 - 0.012 * fi * fi);
          f = min(f, length((q - tc) / vec2(i == 0 ? 0.075 : 0.05, i == 0 ? 0.07 : 0.055)) - 1.0);
        }
        return f;
      }
      void main() {
        if (vF.z < 0.5) discard;
        float age = vF.x, heat = vF.y;
        float f = print(vQ);
        float inside = 1.0 - smoothstep(-0.15, 0.08, f);
        float rim = exp(-pow(f / 0.18, 2.0));
        // white-hot, then orange, then red, then char; the crust cracks over it as it cools
        float k = clamp(age / (6.0 + 6.0 * heat), 0.0, 1.0);
        float crack = smoothstep(0.38, 0.5, abs(aNoise(vW.xz * 22.0) - 0.5) * 2.0);
        vec3 hot = mix(mix(vec3(3.4, 2.2, 1.0), vec3(2.6, 0.75, 0.12), smoothstep(0.0, 0.12, k)), vec3(0.9, 0.12, 0.02), smoothstep(0.12, 0.55, k));
        float glowK = (1.0 - smoothstep(0.35, 1.0, k)) * (0.35 + 0.65 * mix(1.0, 1.0 - crack, smoothstep(0.08, 0.4, k)));
        vec3 char = vec3(0.025, 0.02, 0.018);
        vec3 col = mix(char, hot * (0.7 + 0.5 * heat), glowK * inside) + hot * rim * 0.4 * glowK;
        float a = clamp(inside * 0.95 + rim * 0.5 * glowK, 0.0, 1.0) * (1.0 - smoothstep(18.0, 30.0, age));
        gl_FragColor = vec4(col, a);
      }`,
  });
  const fpMesh = new THREE.Mesh(fpInst, fpMat);
  fpMesh.frustumCulled = false; fpMesh.renderOrder = 4; fpMesh.visible = false;
  world.group.add(fpMesh);
  let fpNext = 0, fpLive = 0;

  // ------------------------------------------------------------------------------------------------ the day's light
  const mixTo = (out, from, a, b, e, burn) => out.setRGB(lerp(lerp(from.r, a[0], e), b[0], burn), lerp(lerp(from.g, a[1], e), b[1], burn), lerp(lerp(from.b, a[2], e), b[2], burn));
  function light() {
    const e = ease(now.eclipse) * (0.35 + 0.65 * ease(now.slide)), bn = ease(now.burn) * e;
    // (the day's own light, as it is now: another may have changed it while he was not about, as R does)
    if (!written) { day.sunCol.copy(base.sunCol); day.skyCol.copy(base.skyCol); day.haze.copy(base.haze); day.hazeSun.copy(base.hazeSun); day.airK = base.airK; }
    waterSky(e, bn);
    if (e <= 0.0005) {
      if (written && !air.held) { U.uSunCol.value.copy(day.sunCol); U.uSkyCol.value.copy(day.skyCol); U.uHaze.value.copy(day.haze); U.uHazeSun.value.copy(day.hazeSun); U.uAirK.value = day.airK; }
      written = false;
      return;
    }
    written = true;
    const flare = 1 + 0.35 * now.flare;
    const S = new THREE.Color(), K = new THREE.Color(), Hz = new THREE.Color(), HS = new THREE.Color();
    mixTo(S, day.sunCol, ECL.sun, BURN.sun, e, bn).multiplyScalar(flare);
    mixTo(K, day.skyCol, ECL.sky, BURN.sky, e, bn);
    mixTo(Hz, day.haze, ECL.haze, BURN.haze, e, bn);
    mixTo(HS, day.hazeSun, ECL.hazeSun, BURN.hazeSun, e, bn);
    const airK = lerp(lerp(day.airK, ECL.airK, e), BURN.airK, bn);
    // (Unlimited Void holds the light: what it goes back to is this)
    base.sunCol.copy(S); base.skyCol.copy(K); base.haze.copy(Hz); base.hazeSun.copy(HS); base.airK = airK;
    if (!air.held) { U.uSunCol.value.copy(S); U.uSkyCol.value.copy(K); U.uHaze.value.copy(Hz); U.uHazeSun.value.copy(HS); U.uAirK.value = airK; }
  }
  // the water's sky: the day's, or his
  const wU = world.waterU, wLow = wU?.uSkyLow.value.clone(), wHigh = wU?.uSkyHigh.value.clone();
  const ECL_LOW = new THREE.Color(0.34, 0.15, 0.08), ECL_HIGH = new THREE.Color(0.05, 0.045, 0.07), BURN_LOW = new THREE.Color(0.7, 0.2, 0.05);
  function waterSky(e, bn) {
    if (!wU) return;
    wU.uSkyLow.value.copy(wLow).lerp(ECL_LOW, e).lerp(BURN_LOW, bn); wU.uSkyHigh.value.copy(wHigh).lerp(ECL_HIGH, e);
  }
  function restoreDay() {
    base.sunCol.copy(day.sunCol); base.skyCol.copy(day.skyCol); base.haze.copy(day.haze); base.hazeSun.copy(day.hazeSun); base.airK = day.airK;
    if (!air.held) { U.uSunCol.value.copy(day.sunCol); U.uSkyCol.value.copy(day.skyCol); U.uHaze.value.copy(day.haze); U.uHazeSun.value.copy(day.hazeSun); U.uAirK.value = day.airK; }
    written = false;
  }

  const api = {
    want, vortex,
    get eclipse() { return ease(now.eclipse) * (0.35 + 0.65 * ease(now.slide)); },
    get burn() { return now.burn; },
    get on() { return now.eclipse > 0.001 || now.ash > 0.001; },
    /** Fire running out over the ground from `c` to `R` m in `dur` s; the ground it passes is charred. */
    ring(c, R, dur = 1.2) {
      const r = rings[ringNext]; ringNext = (ringNext + 1) % RINGS;
      Object.assign(r, { on: true, R, dur, t: 0, charred: 0 }); r.c.copy(c);
    },
    /** A footprint where his foot came down: x, z, the way he faces, which foot (+1 left), how hot he is (0..1). */
    step(x, z, yaw, side, heat = 0.5, size = 0.42) {
      const i = fpNext; fpNext = (fpNext + 1) % FP; fpLive = Math.min(FP, fpLive + 1);
      fpData[i * 4] = x; fpData[i * 4 + 1] = z; fpData[i * 4 + 2] = yaw; fpData[i * 4 + 3] = U.uNow.value;
      fpData2[i * 4] = side; fpData2[i * 4 + 1] = size; fpData2[i * 4 + 2] = heat; fpData2[i * 4 + 3] = 1;
      fpA.needsUpdate = true; fpB.needsUpdate = true; fpMesh.visible = true;
      if (heat > 0.6) world.mark?.(x, z, 0.7, 0, 0.08 * heat);
    },
    update(dt, realDt) {
      clock += realDt;
      const fast = want.fast ? 3.5 : 1;
      // (his coming is timed to the frame: then what he wants is what there is)
      if (want.direct) for (const k of ['eclipse', 'slide', 'burn', 'ash', 'embers', 'heat', 'hush', 'grain']) now[k] = want[k];
      now.eclipse = toward(now.eclipse, want.eclipse, (want.eclipse > now.eclipse ? 0.6 : 0.45) * fast, realDt);
      now.slide = toward(now.slide, want.slide, (want.slide > now.slide ? 0.5 : 0.35) * fast, realDt);
      now.burn = toward(now.burn, want.burn, 0.5, realDt);
      now.flare = toward(now.flare, want.flare, want.flare > now.flare ? 10 : 1.4, realDt);
      now.ash = toward(now.ash, want.ash, 0.5 * fast, realDt);
      now.embers = toward(now.embers, want.embers, 0.8, realDt);
      now.heat = toward(now.heat, want.heat, 2.5, realDt);
      now.hush = toward(now.hush, want.hush, 1.5, realDt);
      now.grain = toward(now.grain, want.grain, 1, realDt);
      if (now.eclipse < 0.0006 && want.eclipse === 0) { now.eclipse = 0; now.slide = 0; now.burn = 0; }
      light();
      U.uSun && world.skyU && world.skyU.uEcl.value.set(api.eclipse, ease(now.burn), now.flare, ease(now.slide));
      // the wind dies as he comes (and comes back)
      if (now.hush > 0.002) { if (windWas === null) windWas = U.uWind.value.z; U.uWind.value.z = windWas * (1 - now.hush); }
      else if (windWas !== null) { U.uWind.value.z = windWas; windWas = null; }
      // ash
      ash.visible = now.ash > 0.002 || now.embers > 0.002;
      if (ash.visible) {
        const w = U.uWind.value;
        ashU.uAshF.value.set(now.ash, Math.min(0.5, 0.02 + now.embers * 0.12), ease(now.burn), 1);
        ashU.uAshW.value.set(w.x * (0.4 + w.z * 0.8), 0, w.y * (0.4 + w.z * 0.8));
        ashU.uPxH.value = renderer ? renderer.getDrawingBufferSize(tmpV2).y : 720;
      }
      // rings: their fire runs out, chars what it passed, and dies
      let anyRing = false;
      rings.forEach((r, i) => {
        const A = ringU.uRingA.value[i], B = ringU.uRingB.value[i];
        if (!r.on) { B.y = 0; return; }
        r.t += dt; anyRing = true;
        const run = r.R * (1 - Math.pow(1 - clamp(r.t / r.dur, 0, 1), 2.2));
        A.set(r.c.x, r.c.y, r.c.z, r.R + 2.5); B.set(run, 1 - ease((r.t - r.dur) / 3.5), r.t, 0);
        // (char the ground it has passed, a band at a time)
        while (r.charred < run - 1.2) { r.charred += 1.2; const n = Math.max(6, Math.round(r.charred * 1.6)); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + Math.random() * 0.3; world.mark?.(r.c.x + Math.cos(a) * r.charred, r.c.z + Math.sin(a) * r.charred, 1.4, 0, 0.35); } }
        if (r.t > r.dur + 3.5) r.on = false;
      });
      ringMesh.visible = anyRing;
      if (fpLive && fpMesh.visible) { /* (they fade by themselves, by their age) */ }
    },
    /** What the eye is given of him: the grade, the shimmer, the sun's shafts. */
    apply(post, camera) {
      const e = api.eclipse;
      post.ash?.(e * 0.62, ease(now.burn), e * 0.38, Math.max(now.grain, e * 0.35));
      post.heatHaze?.(camera, want.at, want.tall, now.heat, clock, ease(now.burn) * 0.25);
      post.sunTint?.(lerp(1, 1.0, e), lerp(0.94, 0.45, e), lerp(0.82, 0.22, e));
    },
    /** Everything gone and the day put back, at once (R, or the meadow made again). */
    clear() {
      for (const k of Object.keys(now)) now[k] = 0;
      want.eclipse = want.slide = want.burn = want.flare = want.ash = want.embers = want.heat = want.hush = want.grain = 0;
      if (windWas !== null) { U.uWind.value.z = windWas; windWas = null; }
      if (written) restoreDay();
      world.skyU?.uEcl.value.set(0, 0, 0, 0);
      waterSky(0, 0);
      ash.visible = false; vx.visible = false; ringMesh.visible = false; fpMesh.visible = false;
      for (const r of rings) r.on = false;
      for (let i = 0; i < FP; i++) fpData2[i * 4 + 3] = 0;
      fpA.needsUpdate = fpB.needsUpdate = true; fpLive = 0;
    },
  };
  const tmpV2 = new THREE.Vector2();
  return api;
}

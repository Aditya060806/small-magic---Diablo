// Nova Within: the one spell that is not thrown. The caster becomes it.
//
// Held, the magic is drawn in: a circle is written on the ground at their feet and widens, light rises out of the
// meadow all round and is drawn spiralling into the point at their chest, the grass leans in toward them, the day
// drains to indigo and the ground begins to shake. Its words are heard with the gathering, slowly.
// Once it is full a barrier of light closes over them.
//
// Let go: everything stops, white. Then a dome of blue-white light goes out from where they stand and
// swallows everything round them: walls, roofs, trees and the ground are not broken but turned to dust, and the dust
// is gone. The eye is taken up and back to see it whole, a dome of light over the land with a pillar going up out
// of it into the sky; then it fades, and they are left standing on the one round of ground the barrier held, in the
// middle of a crater where the hamlet was.
//
// Held on past full, it reaches everywhere: twice as far.
// Let go before it is full and nothing comes of it.
//
//   hold(down, dt, realDt, feet, eye, dir, tip)   each frame while it is in hand
//   update(dt, realDt)                             each frame, whatever is in hand
//   pace, fov, shake, dark, tint, white, view      what it does to the world and the eye
//   seal                                           the circle at their feet, for the ground
import * as THREE from 'three';
import { AIR } from './air.js';

// Held: the words, and when it is full (s); and full again, everywhere.
const SAY_I = 0.35, SAY_AM = 1.35, FULL = 2.5, ALL = FULL + 2.6;
// How far it reaches (m), as it is and everywhere; how long the dome takes to reach that (s); and how long it all lasts.
const R1 = 46, R2 = 95, GROW = 0.95, LASTS = 7.5;
// The instant before: all stopped, white (s, real time).
const STILL = 0.2;
// The barrier: how wide (m) and how near the middle nothing is touched.
const SHIELD = 3.2;

const V = () => new THREE.Vector3();
const ease = (u) => u * u * (3 - 2 * u);
const clamp01 = (u) => Math.min(1, Math.max(0, u));

export function createAtomic({ air, world, ruin, fx, fire, scene, camera, heard }) {
  const U = air.uniforms, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]])), rnd = fx.rnd;

  // ---- the dome: light that is almost solid, bright at its edge, with bands boiling outward and veins crawling through it ----
  const domeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uPower: { value: 0 }, uHot: { value: 0 }, uSeed: { value: Math.random() * 40 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uPower; uniform float uHot; uniform float uSeed; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vec3 vd = normalize(cameraPosition - vW);
        float rim = 1.0 - abs(dot(normalize(vN), vd));
        vec3 d = normalize(vL);
        // (bands of it boiling up and out from the ground, and finer ones on those)
        float n = aNoise3(d * 3.2 + vec3(uSeed, -uNow * 0.9, 0.0)), n2 = aNoise3(d * 8.0 + vec3(uNow * 1.4, uSeed, -uNow));
        float boil = n * 0.65 + n2 * 0.35;
        float vein = pow(1.0 - abs(aNoise3(d * 5.5 + vec3(-uNow * 0.7, uNow * 0.5, uSeed)) - 0.5) * 2.0, 22.0);
        vec3 violet = vec3(0.55, 0.12, 1.7), blue = vec3(1.5, 0.4, 2.5), white = vec3(2.8, 2.1, 3.3);
        vec3 c = mix(violet, blue, smoothstep(0.3, 0.72, boil));
        // (traces of light over it too, climbing)
        vec2 sg = vec2(atan(d.z, d.x) * 22.0, d.y * 18.0); vec2 sf = fract(sg), si = floor(sg);
        float tr = step(0.55, fract(sin(si.x * 91.7) * 4375.5)) * (1.0 - smoothstep(0.03, 0.07, abs(sf.x - 0.5))) * step(0.3, fract(sin(dot(si, vec2(12.9, 78.2))) * 4375.5));
        c += vec3(2.2, 1.2, 3.0) * tr * (0.4 + 1.2 * pow(fract(d.y * 2.0 - uNow * 0.6 + fract(si.x * 0.37)), 6.0));
        c = mix(c, white, clamp(pow(rim, 4.0) * 0.6 + uHot, 0.0, 1.0));
        c += white * vein * 0.45;
        float a = (0.1 + 0.9 * pow(rim, 2.0)) * (0.5 + 0.7 * boil) + uHot * 0.5;
        // (nothing of it under the ground)
        a *= smoothstep(-0.02, 0.06, d.y);
        gl_FragColor = vec4(c * a * uPower, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), domeMat);
  dome.frustumCulled = false; dome.renderOrder = 8; dome.visible = false; scene.add(dome);
  // (the same, squashed, for the head of the pillar)
  const cap = new THREE.Mesh(dome.geometry, domeMat.clone());
  cap.material.uniforms = { ...domeMat.uniforms, uPower: { value: 0 }, uHot: { value: 0 }, uSeed: { value: Math.random() * 40 } };
  cap.frustumCulled = false; cap.renderOrder = 8; cap.visible = false; scene.add(cap);

  // ---- the pillar of light going up out of it ----
  const pillarMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(position.x, 0.0, position.z)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uPower; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() {
        vec3 vd = normalize(cameraPosition - vW); vd.y = 0.0; vd = normalize(vd + vec3(1e-4, 0.0, 0.0));
        float face = abs(dot(normalize(vN), vd));
        float rush = aNoise(vec2(vUv.x * 10.0, vUv.y * 6.0 - uNow * 3.5)) * 0.6 + aNoise(vec2(vUv.x * 24.0, vUv.y * 14.0 - uNow * 6.0)) * 0.4;
        vec3 c = mix(vec3(0.9, 0.2, 2.1), vec3(2.6, 1.7, 3.2), pow(face, 5.0));
        float a = pow(face, 1.5) * (0.5 + 0.7 * rush) * smoothstep(1.0, 0.75, vUv.y) * smoothstep(0.0, 0.04, vUv.y);
        gl_FragColor = vec4(c * a * uPower, 1.0);
      }`,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1, 1, 48, 1, true).translate(0, 0.5, 0), pillarMat);
  pillar.frustumCulled = false; pillar.renderOrder = 8; pillar.visible = false; scene.add(pillar);

  // ---- the barrier: a purple shell over him, laid with a lattice of light ----
  const shieldMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uPower; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      float lines(vec3 d, vec3 ax) { float f = fract(dot(d, normalize(ax)) * 9.0); return 1.0 - smoothstep(0.0, 0.022, min(f, 1.0 - f)); }
      void main() {
        vec3 vd = normalize(cameraPosition - vW), d = normalize(vL);
        float rim = 1.0 - abs(dot(normalize(vN), vd));
        float lat = max(max(lines(d, vec3(1.0, 0.0, 0.0)), lines(d, vec3(-0.5, 0.0, 0.866))), lines(d, vec3(-0.5, 0.0, -0.866)));
        float wave = 0.5 + 0.5 * sin(d.y * 14.0 - uNow * 4.0);
        vec3 c = vec3(0.75, 0.3, 1.6) * (0.05 + 0.6 * pow(rim, 2.5)) + vec3(1.0, 0.5, 1.8) * lat * (0.08 + 0.17 * wave);
        gl_FragColor = vec4(c * uPower * smoothstep(-0.05, 0.05, d.y), 1.0);
      }`,
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), shieldMat);
  shield.frustumCulled = false; shield.renderOrder = 9; shield.visible = false; scene.add(shield);

  // ---- the point at his chest the magic is drawn into ----
  const coreTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(240,200,255,0.95)'); gr.addColorStop(0.35, 'rgba(190,90,255,0.45)'); gr.addColorStop(1, 'rgba(120,40,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: coreTex, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  core.renderOrder = 10; core.visible = false; scene.add(core);

  // ---- the circuits: traces of violet light climbing the air all round him, jogging aside as they go, as on a board ----
  // (walls of them, one inside another, each a cylinder drawn with lines; a charge runs up each line)
  const circuitMat = (seed) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uPower: { value: 0 }, uCols: { value: 60 }, uRows: { value: 14 }, uSeed: { value: seed }, uSphere: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uPower; uniform float uCols; uniform float uRows; uniform float uSeed; uniform float uSphere; varying vec2 vUv;
      float h1(vec2 p) { return fract(sin(dot(p + uSeed, vec2(127.1, 311.7))) * 43758.5453); }
      float seg(vec2 p, vec2 a, vec2 b, float w) { vec2 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return 1.0 - smoothstep(w, w * 1.9, length(pa - ba * t)); }
      void main() {
        vec2 g = vec2(vUv.x * uCols, vUv.y * uRows), id = floor(g), f = fract(g);
        // (a cell is square-ish: about a metre and a half each way)
        float col = step(0.42, h1(vec2(id.x, 7.0))), alive = step(0.28, h1(vec2(id.x, floor(id.y / 3.0) + 11.0)));
        float w = uSphere > 0.5 ? 0.07 : 0.045, line = 0.0;
        float kind = h1(id);
        // most cells carry the trace straight up; some jog across to the next cell's line on a slant, as the traces in the light do
        if (kind < 0.78) line = seg(f, vec2(0.5, 0.0), vec2(0.5, 1.0), w);
        else if (kind < 0.9) line = max(seg(f, vec2(0.5, 0.0), vec2(0.5, 0.3), w), max(seg(f, vec2(0.5, 0.3), vec2(1.0, 0.8), w), seg(f, vec2(1.0, 0.8), vec2(1.0, 1.0), w)));
        else line = max(seg(f, vec2(0.5, 0.0), vec2(0.5, 0.45), w), seg(f, vec2(0.5, 0.45), vec2(0.0, 0.95), w));
        // (and a node of light where a trace ends)
        float node = step(0.93, h1(id + 3.0)) * (1.0 - smoothstep(0.07, 0.12, length(f - vec2(0.5, 0.92))));
        // (over the sky, rings of it too, round the point over his head, as on a board drawn round its middle)
        float arc = uSphere * step(0.9, h1(id + 9.0)) * step(0.5, h1(vec2(floor(id.x / 4.0), id.y + 5.0))) * seg(f, vec2(0.0, 0.5), vec2(1.0, 0.5), w);
        line = max(max(line * col * alive, node * col), arc);
        // (the charge runs up a wall; over the sky it runs out from the top, down toward the land)
        float run = uSphere > 0.5 ? pow(fract(-vUv.y * 7.0 + uNow * 0.6 + h1(vec2(id.x, 3.0))), 7.0) : pow(fract(vUv.y * 2.2 - uNow * 0.75 + h1(vec2(id.x, 3.0))), 7.0);
        float h = uSphere > 0.5 ? smoothstep(0.47, 0.53, vUv.y) * (1.0 - smoothstep(0.9, 0.985, vUv.y)) : smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        vec3 c = mix(vec3(1.1, 0.25, 2.2), vec3(2.6, 1.6, 3.2), run) * line * (0.35 + 1.8 * run) * h;
        gl_FragColor = vec4(c * uPower, 1.0);
      }`,
  });
  const circuits = [[7, 26], [12, 34], [19, 44]].map(([r, h], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), circuitMat(i * 17.3 + 4));
    m.material.uniforms.uCols.value = Math.round((Math.PI * 2 * r) / 1.5); m.material.uniforms.uRows.value = Math.round(h / 1.6);
    m.userData = { r, h }; m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m);
    return m;
  });
  // (and one over the whole sky, a dome of them centred on him)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), circuitMat(91.7));
  sky.material.uniforms.uSphere.value = 1; sky.material.uniforms.uCols.value = 150; sky.material.uniforms.uRows.value = 70;
  sky.frustumCulled = false; sky.renderOrder = 7; sky.visible = false; scene.add(sky);
  circuits.push(sky);
  // ---- the halo over his head, and the thread of light going up from it ----
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(), uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uPower; varying vec2 vUv;
      void main() {
        // (the ring's band runs across uv.x from its inside to its out)
        float r = vUv.x, core = exp(-pow((r - 0.5) / 0.09, 2.0)), glow = exp(-pow((r - 0.5) / 0.32, 2.0));
        vec3 c = vec3(2.8, 2.2, 3.4) * core + vec3(1.3, 0.35, 2.3) * glow * 0.6;
        gl_FragColor = vec4(c * uPower * (0.85 + 0.15 * sin(uNow * 9.0)), 1.0);
      }`,
  });
  const haloGeo = new THREE.RingGeometry(0.86, 1.14, 128, 1);
  { const uv = haloGeo.attributes.uv, pos = haloGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setX(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 0.86) / 0.28); }
  const halo = new THREE.Mesh(haloGeo.rotateX(-Math.PI / 2), haloMat);
  halo.frustumCulled = false; halo.renderOrder = 9; halo.visible = false; scene.add(halo);
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 2.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  thread.frustumCulled = false; thread.renderOrder = 9; thread.visible = false; scene.add(thread);

  // ---- state ----
  const C = V(), fwd = V(), right = V(), up = V(), tmp = V(), tmp2 = V(), at = V();
  const light = { x: 0, y: -999, z: 0, r: 1, c: [2.2, 0.8, 3.2], power: 0 };
  const view = { k: 0, eye: V(), target: V() };
  const seal = { at: V(), r: 0, power: 0 };
  // (phase: idle; gather, while it is held; fizzle; boom, from letting go to the end)
  let phase = 'idle', held = 0, step = 0, age = 0, real = 0, R = R1, Rnow = 0, all = false, cool = 0, scooped = false, flat = false;
  let pace = 1, fovK = 0, punch = 0, shake = 0, dark = 0, white = 0, shockR = 0, shockP = 0, dusted = 0;
  const tint = [0.42, 0.1, 0.9, 0.28];
  const stats = { gone: 0, trees: 0, cells: 0 };
  // (what it takes leaves dust, a little of it, as much as can be drawn)
  const dust = (x, y, z, r) => {
    if (dusted++ > 260) return;
    for (let i = 0; i < 2; i++) fx.spawn({ quick: true, kind: 2, x: x + rnd(r), y: y + rnd(r), z: z + rnd(r), vx: (x - C.x) * 0.25 + rnd(2), vy: 1 + 3 * Math.random(), vz: (z - C.z) * 0.25 + rnd(2), life: 1.6 + 1.6 * Math.random(), size: [0.7 + r, 2.6 + 2 * r], colour: Math.random() < 0.5 ? [0.8, 0.62, 0.95] : [0.97, 0.88, 1], alpha: 0.42, drag: 0.9 });
    fx.spawn({ quick: true, kind: 3, x, y, z, vx: rnd(3), vy: 2 + 3 * Math.random(), vz: rnd(3), life: 0.8 + Math.random(), size: [0.25, 0.05], colour: [0.9, 0.6, 1] });
  };

  function frame(eye, dir, tip) {
    fwd.copy(dir).normalize();
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize(); up.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    const behind = tip && tip.distanceTo(eye) > 1.6;
    if (behind) at.copy(tip).addScaledVector(fwd, 0.6);
    else at.copy(eye).addScaledVector(fwd, 1.25).addScaledVector(up, -0.32).addScaledVector(right, -0.12);
  }

  function detonate(feet) {
    phase = 'boom'; age = 0; real = 0; Rnow = 1.5; scooped = false; flat = false;
    C.copy(feet);
    all = held >= ALL - 1e-3;
    R = all ? R2 : R1;
    Object.assign(stats, { gone: 0, trees: 0, cells: 0 });
    heard?.('atomic', { what: 'boom', all, p: C.clone() });
    // the eye: taken up and back, the way it was looking, to see the whole of it
    tmp.set(fwd.x, 0, fwd.z); if (tmp.lengthSq() < 1e-6) tmp.set(0, 0, -1); tmp.normalize();
    view.eye.copy(C).addScaledVector(tmp, -R * 1.75); view.eye.y = Math.max(C.y + R * 0.72 + 10, world.ground(view.eye.x, view.eye.z) + 8);
    view.target.copy(C).setY(C.y + R * 0.3);
    punch = 1;
  }

  function clear() {
    // (the ring it was sending out over the grass is taken up with it: left, the grass lay flat there for good)
    if (phase === 'boom') U.uShock.value.w = 0;
    phase = 'idle'; held = 0; step = 0; age = 0; real = 0; cool = 0;
    for (const m of [dome, cap, pillar, shield, halo, thread, ...circuits]) m.visible = false;
    core.visible = false;
    pace = 1; fovK = 0; punch = 0; shake = 0; dark = 0; white = 0; shockP = 0; view.k = 0; seal.power = 0; light.power = 0;
    heard?.('atomic', { what: 'stop' });
  }

  const api = {
    get phase() { return phase; },
    get busy() { return phase !== 'idle' || cool > 0; },
    /** How far it is drawn in, 0 to 1 (1 when full); and how far on toward everywhere, 0 to 1. */
    get charge() { return phase === 'gather' ? clamp01(held / FULL) : 0; },
    get range() { return phase === 'gather' ? clamp01((held - FULL) / (ALL - FULL)) : all ? 1 : 0; },
    /** While it is drawn in and while it goes off, whoever casts it stands where they are. */
    get locked() { return phase === 'gather' || (phase === 'boom' && age < LASTS - 1.2); },
    get pace() { return pace; }, get fov() { return -5 * fovK + 14 * punch; }, get shake() { return shake; },
    get dark() { return dark; }, get tint() { return tint; }, get white() { return white; },
    get shockR() { return shockR; }, get shockP() { return shockP; }, get centre() { return C; },
    view, seal, light, stats,
    hold(down, dt, realDt, feet, eye, dir, tip) {
      frame(eye, dir, tip);
      if (phase === 'idle' && down && cool <= 0) { phase = 'gather'; held = 0; step = 0; C.copy(feet); heard?.('atomic', { what: 'begin' }); }
      if (phase === 'gather') {
        C.copy(feet);
        if (down) held += realDt;
        else if (held >= FULL) detonate(feet);
        else { phase = 'fizzle'; age = 0; heard?.('atomic', { what: 'fizzle' }); }
      }
    },
    cancel() { if (phase === 'gather') { phase = 'fizzle'; age = 0; heard?.('atomic', { what: 'fizzle' }); } },
    clear,
    warm(p) { for (const m of [dome, cap, pillar, shield, halo, thread, ...circuits]) { m.visible = true; m.position.copy(p); m.scale.setScalar(0.05); } core.visible = true; core.position.copy(p); core.scale.setScalar(0.01); api._warm = 2; },
    update(dt, realDt) {
      if (api._warm > 0) { if (--api._warm === 0) { for (const m of [dome, cap, pillar, shield, halo, thread, ...circuits]) m.visible = false; core.visible = false; } return; }
      cool = Math.max(0, cool - dt);
      pace = 1; shake = 0; light.power = 0; dusted = 0;
      let wantDark = 0, coreOn = 0, shieldOn = 0, wired = 0;
      const now = U.uNow.value;

      if (phase === 'gather') {
        const k = clamp01(held / FULL), r2 = clamp01((held - FULL) / (ALL - FULL));
        if (step === 0 && held >= SAY_I) { step = 1; heard?.('atomic', { what: 'word', n: 0 }); }
        if (step === 1 && held >= SAY_AM) { step = 2; heard?.('atomic', { what: 'word', n: 1 }); }
        if (step === 2 && held >= FULL) { step = 3; heard?.('atomic', { what: 'full' }); }
        if (step === 3 && held >= ALL) { step = 4; heard?.('atomic', { what: 'all' }); }
        // the circle at his feet, widening
        seal.at.copy(C).setY(Math.min(C.y, world.ground(C.x, C.z))); seal.r = 4 + 16 * ease(k) + 14 * r2; seal.power = 0.35 + 0.65 * k;
        // light out of the meadow all round, drawn spiralling in to the point at his chest
        const reach = 7 + 20 * k + 20 * r2, n = (40 + 120 * k + 80 * r2) * dt;
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
          const a = Math.random() * 6.283, d = reach * (0.35 + 0.65 * Math.sqrt(Math.random())), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, y = world.ground(x, z) + 0.15;
          const T = 0.7 + 0.6 * Math.random(), sw = 0.9;
          // (each goes in on a curve: round a little as it comes)
          const tx = at.x - x, ty = at.y - y, tz = at.z - z;
          if (Math.random() < 0.55) fx.spawn({ kind: Math.random() < 0.5 ? 1 : 3, x, y, z, vx: tx / T - Math.sin(a) * d * sw / T * 0.4, vy: ty / T, vz: tz / T + Math.cos(a) * d * sw / T * 0.4, life: T, size: [0.05, 0.015], colour: Math.random() < 0.35 ? [1, 0.85, 1] : Math.random() < 0.5 ? [0.85, 0.35, 1] : [0.6, 0.3, 1] });
          // (and lines of it along the ground, running in to his feet: the circuits)
          else fx.spawn({ kind: 5, x, y: y + 0.05, z, vx: (C.x - x) / T, vy: 0, vz: (C.z - z) / T, life: T * 0.9, size: [0.02, 0.02], colour: [0.85, 0.4, 1], alpha: 0.9, rot: 10 + 14 * Math.random() });
        }
        // (the grass leans in toward him; the day drains; the ground begins to shake)
        if (U.uPush.value[2].w === 0 || U.uPush.value[2].w < 0) U.uPush.value[2].set(C.x, C.z, reach + 6, -1.1 * k);
        wantDark = 0.3 + 0.45 * k + 0.15 * r2;
        tint[0] = 0.42; tint[1] = 0.1; tint[2] = 0.9; tint[3] = 0.28;
        wired = ease(clamp01((held - 0.2) / 1.4)) * (1 + 0.5 * r2);
        shake = 0.03 + 0.14 * k * k + 0.12 * r2;
        coreOn = 0.25 + 0.75 * k + 0.4 * r2;
        shieldOn = ease(clamp01((held - FULL + 0.5) / 0.5));
        fovK += (k - fovK) * Math.min(1, realDt * 3);
        Object.assign(light, { x: at.x, y: at.y, z: at.z, r: 6 + 6 * k, c: [2.2, 0.7, 3.2], power: 0.4 + 0.6 * k });
      } else if (phase === 'fizzle') {
        age += realDt;
        seal.power = Math.max(0, seal.power - realDt * 3);
        fovK *= Math.exp(-realDt * 6);
        coreOn = Math.max(0, 1 - age / 0.35); wired = coreOn;
        if (age > 0.4) { phase = 'idle'; cool = 0.2; }
      } else if (phase === 'boom') {
        real += realDt;
        // the instant: all stopped, white
        if (real < STILL) { pace = 0.03; white = Math.max(white, 1); coreOn = 2.5; shieldOn = 1; }
        else age += dt;
        const u = clamp01(age / (GROW * (all ? 1.35 : 1)));
        Rnow = 1.5 + (R - 1.5) * (1 - (1 - u) ** 3);
        seal.power = Math.max(0, seal.power - dt * 2);
        if (real >= STILL && age < 2.2) {
          // Everything it has reached is dust.
          const r0 = ruin?.hollow(C, C, Rnow * 0.97, 9, age === dt, { out: true, spare: SHIELD, dust });
          if (r0) { stats.gone += r0.gone; stats.trees += r0.trees; if (r0.gone || r0.trees) heard?.('atomic', { what: 'take', n: r0.gone, trees: r0.trees }); }
          fire?.quench?.(C.x, C.z, Rnow);
          // (and at its front, the meadow torn up in a wall of dust going out)
          const n = Math.min(180, 120 * dt * (Rnow / 10));
          if (u < 1) for (let q = Math.floor(n); q > 0; q--) { const a = Math.random() * 6.283, x = C.x + Math.cos(a) * Rnow, z = C.z + Math.sin(a) * Rnow, y = Math.max(world.ground(x, z), world.water); fx.spawn({ quick: true, kind: 2, x, y: y + 1, z, vx: Math.cos(a) * 18, vy: 1 + 5 * Math.random(), vz: Math.sin(a) * 18, life: 1.5 + Math.random(), size: [2, 7], colour: [0.82, 0.66, 0.92], alpha: 0.35, drag: 1.1 }); }
        }
        // the ground: once the light has it all, the crater; and every tree beyond thrown down, away
        if (!scooped && age > GROW * 0.5) { scooped = true; if (world.digs) stats.cells = world.scoop(C.x, C.z, R * 0.92, Math.min(7.5, 0.085 * R), SHIELD); world.mark(C.x, C.z, R, 1, -1); world.mark(C.x, C.z, R, 3, -1); }
        if (!flat && u >= 1) { flat = true; ruin?.flatten?.(C, R * 1.55); }
        // the dome: blinding at first, then boiling light, then going out
        const fade = age < 2.4 ? 1 : Math.max(0, 1 - (age - 2.4) / 3.2);
        dome.visible = fade > 0.002; dome.position.copy(C); dome.scale.setScalar(Rnow * (1 + 0.01 * Math.sin(now * 40)));
        domeMat.uniforms.uPower.value = 0.8 * fade; domeMat.uniforms.uHot.value = Math.max(0, 1 - age / 0.7);
        // the pillar, going up out of it into the sky, with a head that spreads
        const pu = clamp01((age - 0.45) / 1.6), pf = age < 3.2 ? 1 : Math.max(0, 1 - (age - 3.2) / 3.2), H = (R * 2.4 + 60) * (1 - (1 - pu) ** 2);
        pillar.visible = pu > 0 && pf > 0.002; pillar.position.copy(C); pillar.scale.set(R * 0.2 * (1 + 0.4 * pu), Math.max(0.01, H), R * 0.2 * (1 + 0.4 * pu));
        pillarMat.uniforms.uPower.value = 0.85 * pf * Math.min(1, pu * 4);
        cap.visible = pillar.visible && pu > 0.3; cap.position.copy(C).setY(C.y + H * 0.97); cap.scale.set(R * (0.25 + 0.4 * pu), R * 0.16, R * (0.25 + 0.4 * pu));
        cap.material.uniforms.uPower.value = 0.8 * pf * clamp01((pu - 0.3) / 0.3);
        // the ring going out over the land past it, laying the grass flat
        shockR = Rnow + Math.max(0, age - GROW * 0.6) * 70; shockP = Math.max(0, 1 - Math.max(0, shockR - R) / (R * 1.4)) * (age > 0.05 ? 1 : 0);
        // (and once it has gone out past the land, the grass is left to stand, and to another spell's ring)
        if (shockP > 0) U.uShock.value.set(C.x, C.z, shockR, 3 * shockP);
        else if (U.uShock.value.x === C.x && U.uShock.value.y === C.z) U.uShock.value.w = 0;
        U.uPush.value[2].w = 0;
        // the day: white, then washed in its blue light, and back
        white = real < STILL ? 1 : Math.max(0, white - realDt * 1.6);
        wantDark = 0.7 * fade;
        tint[0] = 1.05; tint[1] = 0.55; tint[2] = 1.6; tint[3] = 0.35;
        wired = real < STILL ? 1.4 : Math.max(0, 1 - age / 1.2);
        shake = (2.2 * Math.exp(-age * 1.1) + 0.4 * fade) * (real < STILL ? 0.2 : 1);
        shieldOn = age < 3 ? 1 : Math.max(0, 1 - (age - 3) / 1.2);
        coreOn = real < STILL ? 2.5 : 0;
        Object.assign(light, { x: C.x, y: C.y + R * 0.3, z: C.z, r: R * 2.4, c: [2.4, 1.0, 3.3], power: fade });
        // the eye: up and back to see it whole, held, and back down to him
        const up_ = clamp01((age - 0.12) / 0.55), down_ = clamp01((age - 4.6) / 1.2);
        view.k = ease(up_) * (1 - ease(down_));
        fovK *= Math.exp(-realDt * 5);
        if (age > LASTS) { phase = 'idle'; cool = 1.5; dome.visible = pillar.visible = cap.visible = false; U.uShock.value.w = 0; shockP = 0; view.k = 0; }
      } else {
        fovK *= Math.exp(-realDt * 6);
      }
      // the point at his chest, and the barrier
      core.visible = coreOn > 0.01;
      if (core.visible) { core.position.copy(phase === 'boom' ? tmp2.copy(C).setY(C.y + 1.2) : at); core.scale.setScalar((0.3 + 0.6 * Math.min(1.6, coreOn)) * (1 + 0.12 * Math.sin(now * 29))); core.material.opacity = Math.min(1, coreOn); }
      // (cast from the air, the walls of circuits still stand on the ground: they rise from it up past him, and the
      // higher he is the wider they are drawn, so that the land under him is taken in)
      const floorY = Math.min(C.y, world.ground(C.x, C.z)), lift = C.y - floorY, wide = 1 + Math.min(1.2, lift / 40);
      circuits.forEach((m, i) => {
        const on = clamp01(wired * 1.4 - i * 0.3);
        m.visible = on > 0.01;
        if (!m.visible) return;
        const grow = 0.55 + 0.45 * ease(clamp01(wired));
        if (m === sky) { m.position.copy(C); m.scale.setScalar((26 + 22 * Math.min(1.5, wired)) * grow); }
        else {
          const tall = m.userData.h * (0.4 + 0.6 * on) + lift;
          m.position.copy(C).setY(floorY - 0.5); m.scale.set(m.userData.r * grow * wide, tall, m.userData.r * grow * wide);
          m.material.uniforms.uRows.value = Math.round((m.userData.h + lift) / 1.6); m.material.uniforms.uCols.value = Math.round((Math.PI * 2 * m.userData.r * wide) / 1.5);
        }
        m.material.uniforms.uPower.value = m === sky ? on * 1.8 : on;
      });
      const ringOn = phase === 'gather' ? ease(clamp01((held - 0.8) / 0.8)) : phase === 'boom' ? Math.max(0, 1 - age / 0.8) : phase === 'fizzle' ? coreOn : 0;
      halo.visible = thread.visible = ringOn > 0.01;
      if (halo.visible) { halo.position.copy(C).setY(C.y + 7.5); halo.scale.setScalar(4.2 + 0.6 * Math.sin(now * 2)); haloMat.uniforms.uPower.value = ringOn; thread.position.copy(C).setY(C.y + 7.5); thread.scale.set(0.05, 60, 0.05); thread.material.opacity = 0.8 * ringOn; }
      shield.visible = shieldOn > 0.01;
      if (shield.visible) { shield.position.copy(C); shield.scale.setScalar(SHIELD * (0.6 + 0.4 * ease(Math.min(1, shieldOn)))); shieldMat.uniforms.uPower.value = shieldOn; }
      punch *= Math.exp(-realDt * 1.8); if (punch < 0.003) punch = 0;
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 3 : 1.4));
      if (phase !== 'boom') { white = Math.max(0, white - realDt * 3); view.k = Math.max(0, view.k - realDt * 2); }
    },
  };
  api._warm = 0;
  return api;
}

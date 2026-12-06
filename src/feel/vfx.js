// The feel vfx: what the moments of a fight are SEEN as (AUDIOVISUAL-LANGUAGE.md §2 shapes, §4 beat sheets).
//
// Registered on the feel director as hooks, by the names its recipes use. Only shapes of the game's language:
//   lines    his blow frozen in the air (the Hung Blow), the streak of a blow that passed you, a cut (Sever);
//   cracks   white fissures running from a point: a spell unmade, thermal shock, his crust breaking;
//   hung     your afterimage left in gold where the dash began, in stopped time;
//   debris   time-glass (grey shards that catch the light), ash flakes, crust chips, clods of earth;
//   scars    the seam a great impact leaves in the ground, for a while.
// Never soft glowing rings, never generic sparks.
//
// Clarity: what is his (the frozen blow, his cracks) takes itself out of the picture's alpha, so the director's grey,
// ink, white and dark leave it in colour (feel/protect.js, page.js `prot`). Your own afterimages step back inside the
// line between the eye and him, and to half while a warning of his is live.
//
// Pools only, nothing allocated in a frame. ≤ 4 extra skinned ghosts (one gold, three teal). Shaders warmed at start.
//
//   const vfx = createVfx({ scene, director, wizards, me, world, fx, kings, camera, post });
//   each frame: vfx.update(realDt, worldDt, camera); post.impulses(camera, vfx.impulses)
//   Looks where taste is open: `;` steps which, `'` changes it (the hung line: ink / filament; the afterimage: gold /
//   teal; frames of ink: line / invert). Or ?vfx=line:filament,ghost:teal,ink:invert
import * as THREE from 'three';
import { feelBus } from './bus.js';
import { PROTECT, protectPaint } from './protect.js';
import { SUN } from '../air.js';
import { PAYOFF } from './payoff.js';
import { devToast } from '../dev.js'; // (ui/hand)

const TAU = Math.PI * 2;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// (round 2: sizes in pixels of the picture, so a shape reads from the play camera however far it is: metres per pixel
// at distance d, for the eye's height in pixels)
const VIEW = { h: 540, tan: Math.tan((50 * Math.PI) / 360) };
const perPx = (d) => (2 * Math.max(d, 0.5) * VIEW.tan) / Math.max(VIEW.h, 1);

/** The looks where taste is uncertain: the first of each is the default. */
export const LOOKS = {
  line: ['ink', 'filament'], // the Hung Blow's frozen line: a sharp stroke of ink in his colour, or a burning filament
  ghost: ['gold', 'teal'], // your afterimage left where the dash began
  ink: ['line', 'invert'], // a frame of ink: drawn as lines on paper, or the old turning about of the picture
};

// a premultiplied paint that takes its coverage out of the picture's alpha: kept in colour under the director's grey
const PAINT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const HASH = /* glsl */ `
  float vh(float x) { return fract(sin(x * 127.1) * 43758.5453); }
  float vn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(vh(i), vh(i + 1.0), f); }`;

// ============================================================================================ strokes (lines)
// A stroke is a line of up to P points, drawn as a ribbon that faces the eye. Styles:
//   0 ink       his blow, frozen: a stroke of dark crimson ink, an ember core, sharp at its head, ragged at its tail
//   1 filament  the same blow as a burning thread: thin, white-gold at its core
//   2 streak    a blow that passed you: thin, his colour, gone in a fifth of a second
//   3 sever     a cut: white, with a hard dark edge
//   4 turn      what you turned: your teal
//   5 ring      a thin hard ring, drawn (the 'ring' perfect slip): white-gold, no glow
//   6 ember     your fire gone through him: a white-hot core, ember, a charred ragged edge (round 2: the landing)
const S_N = 8, S_P = 40;
function createStrokes(scene) {
  const verts = S_N * S_P * 2;
  const pos = new Float32Array(verts * 3), A = new Float32Array(verts * 4), B = new Float32Array(verts * 4);
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aA = new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage), aB = new THREE.BufferAttribute(B, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB);
  const idx = [];
  for (let s = 0; s < S_N; s++) for (let i = 0; i < S_P - 1; i++) { const a = (s * S_P + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    ...PAINT, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB;
      void main() { vA = aA; vB = aB; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: HASH + /* glsl */ `
      varying vec4 vA; varying vec4 vB;
      // vA: x along (0 its tail, 1 its head), y across (-1..1), z style, w seed. vB: x how present (0..1), y how broken
      // (0 whole .. 1 gone to pieces), z how hot (1 new), w its length (m)
      void main() {
        float u = vA.x, s = abs(vA.y), st = vA.z, seed = vA.w, on = vB.x, brk = vB.y, hot = vB.z, L = max(vB.w, 0.1);
        if (on < 0.003) discard;
        // (ragged at its tail: the edge eaten by a dry brush; sharp and clean toward its head)
        float rag = (vn(u * L * 18.0 + seed * 40.0) * 0.6 + vn(u * L * 61.0 + seed * 7.0) * 0.4) * pow(1.0 - u, 1.6);
        // (a cut is clean; a passing streak a little torn; his blow ragged)
        rag *= st > 2.5 && st < 4.5 ? 0.0 : st > 1.5 && st < 2.5 ? 0.4 : 1.0;
        float edge = 1.0 - 0.75 * rag;
        float body = 1.0 - smoothstep(edge - 0.12, edge, s);
        // (broken: it falls apart in pieces, each going at its own moment)
        float piece = vh(floor(u * L * 9.0) + seed * 13.0);
        body *= step(brk * 1.05, piece);
        vec3 c; float a;
        if (st < 0.5) {
          float core = 1.0 - smoothstep(0.08, 0.32, s), rim = smoothstep(0.55, 0.95, s);
          vec3 ink = mix(vec3(0.16, 0.012, 0.006), vec3(0.03, 0.004, 0.004), rim);
          c = mix(ink, vec3(2.3, 0.62, 0.1) * (0.6 + 0.4 * hot), core * (0.55 + 0.45 * smoothstep(0.1, 0.6, u)));
          a = body * 0.96;
        } else if (st < 1.5) {
          float core = 1.0 - smoothstep(0.0, 0.25, s), sheath = 1.0 - smoothstep(0.2, 0.9, s);
          c = vec3(3.2, 2.1, 0.9) * core * (0.75 + 0.25 * hot) + vec3(1.5, 0.3, 0.04) * sheath;
          a = (core * 0.9 + sheath * 0.35) * body;
        } else if (st < 2.5) {
          float core = 1.0 - smoothstep(0.0, 0.6, s);
          c = mix(vec3(1.0, 0.25, 0.04), vec3(2.0, 1.2, 0.55), core); a = body * (0.35 + 0.6 * core);
        } else if (st < 3.5) {
          float core = 1.0 - smoothstep(0.0, 0.45, s);
          c = mix(vec3(0.5, 0.5, 0.55), vec3(2.6, 2.55, 2.4), core); a = body * (0.55 + 0.45 * core);
        } else if (st < 4.5) {
          float core = 1.0 - smoothstep(0.0, 0.5, s);
          c = mix(vec3(0.02, 0.25, 0.23), vec3(0.7, 2.2, 2.0), core); a = body * (0.5 + 0.5 * core);
        } else if (st < 5.5) {
          float core = 1.0 - smoothstep(0.0, 0.5, s);
          c = mix(vec3(1.1, 0.75, 0.3), vec3(2.6, 2.3, 1.8), core); a = (1.0 - smoothstep(0.75, 1.0, s)) * (0.6 + 0.4 * core);
        } else {
          // (round 2) your fire through him: white-hot at its core while new, ember, a charred edge
          float core = 1.0 - smoothstep(0.0, 0.3, s), rim = smoothstep(0.6, 0.95, s);
          vec3 e = mix(vec3(2.4, 0.6, 0.08), vec3(0.9, 0.12, 0.02), 1.0 - hot);
          c = mix(mix(e, vec3(3.0, 2.4, 1.5), core * hot), vec3(0.05, 0.02, 0.015), rim);
          a = body * (0.7 + 0.3 * core);
        }
        a *= on;
        if (a < 0.004) discard;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false;
  scene.add(mesh);
  const S = Array.from({ length: S_N }, (_, i) => ({ i, live: false, pts: Array.from({ length: S_P }, () => new THREE.Vector3()), n: 0, style: 0, age: 0, life: 1, hold: 0, width: 0.05, seed: 0, brk: 0, brkT: -1, len: 1, ring: null, on: 1, drift: new THREE.Vector3(), slide: new THREE.Vector3(), slideAt: 0, minPx: 0, blade: false }));
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), toEye = new THREE.Vector3();
  let next = 0;
  function take() {
    // (the oldest that is not held, if all are taken)
    for (let k = 0; k < S_N; k++) { const s = S[(next + k) % S_N]; if (!s.live) { next = (s.i + 1) % S_N; return s; } }
    const s = S[next]; next = (next + 1) % S_N; return s;
  }
  function length(s) { let L = 0; for (let i = 1; i < s.n; i++) L += s.pts[i].distanceTo(s.pts[i - 1]); return L; }
  const api = {
    mesh, S,
    /** A line along `pts` (tail first; copied), in a style, held `hold` s (Infinity: until let go), then fading over `life` s. */
    add(pts, n, { style = 0, width = 0.05, hold = 0, life = 0.25, minPx = 0, blade = false } = {}) {
      const s = take();
      s.n = Math.min(n, S_P);
      // (resampled evenly over the points given, so a short list still makes a smooth line)
      for (let i = 0; i < s.n; i++) s.pts[i].copy(pts[Math.round((i / Math.max(s.n - 1, 1)) * (n - 1))]);
      Object.assign(s, { live: true, style, width, hold, life, age: 0, seed: Math.random(), brk: 0, brkT: -1, ring: null, on: 1, minPx, blade });
      s.drift.set(0, 0, 0); s.slide.set(0, 0, 0); s.slideAt = hold; s.len = length(s);
      return s;
    },
    /** A ring: about `c`, in the eye's plane, opening from r0 to r1 over `open` s, held, then gone. */
    ring(c, r0, r1, { open = 0.1, hold = 0.3, life = 0.12, width = 0.012 } = {}) {
      const s = take();
      Object.assign(s, { live: true, style: 5, width, hold, life, age: 0, seed: Math.random(), brk: 0, brkT: -1, on: 1, n: S_P, len: TAU * r1, minPx: 0, blade: false });
      s.ring = { c: c.clone(), r0, r1, open };
      return s;
    },
    /** Let a held line go: it breaks into pieces over `t` s. */
    shatter(s, t = 0.22) { if (s?.live && s.brkT < 0) { s.brkT = 0; s.brkDur = t; s.hold = Math.min(s.hold, s.age); } },
    release(s) { if (s?.live) s.hold = Math.min(s.hold, s.age); },
    update(dt, camera) {
      let any = false;
      for (const s of S) {
        if (!s.live) { const base = s.i * S_P * 2; if (A[base * 4 + 2] !== -1) for (let v = 0; v < S_P * 2; v++) { B[(base + v) * 4] = 0; A[(base + v) * 4 + 2] = -1; } continue; }
        s.age += dt;
        if (s.brkT >= 0) { s.brkT += dt; s.brk = clamp01(s.brkT / s.brkDur); }
        const fadeAt = s.hold;
        s.on = s.age < fadeAt ? 1 : 1 - clamp01((s.age - fadeAt) / s.life);
        if (s.brk >= 1 || s.on <= 0) { s.live = false; continue; }
        any = true;
        if (s.ring) {
          const r = s.ring, u = clamp01(s.age / r.open), R = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) ** 3);
          const rx = side.setFromMatrixColumn(camera.matrixWorld, 0), ry = tan.setFromMatrixColumn(camera.matrixWorld, 1);
          for (let i = 0; i < S_P; i++) { const a = (i / (S_P - 1)) * TAU; s.pts[i].copy(r.c).addScaledVector(rx, Math.cos(a) * R).addScaledVector(ry, Math.sin(a) * R); }
        }
        const base = s.i * S_P * 2;
        for (let i = 0; i < S_P; i++) {
          const j = Math.min(i, s.n - 1), p = s.pts[j], u = j / Math.max(s.n - 1, 1);
          tan.subVectors(s.pts[Math.min(j + 1, s.n - 1)], s.pts[Math.max(j - 1, 0)]);
          if (tan.lengthSq() < 1e-10) tan.set(0, 1, 0);
          toEye.subVectors(camera.position, p);
          side.crossVectors(tan, toEye).normalize();
          // (thick a little behind its head, drawn to a point at the head, thinning to the tail; a blade (round 2: the
          // swept arc) is widest just behind its head and cut off sharp there, its tail eaten ragged by the shader)
          const shape = s.ring ? 1 : s.blade ? Math.min(1, (1 - u) / 0.05) * (0.3 + 0.7 * Math.min(1, u / 0.8) ** 1.4) : Math.min(1, (1 - u) / 0.14) ** 0.7 * (0.35 + 0.65 * Math.min(1, u / 0.6));
          // (never thinner than minPx pixels of the picture across its body, wherever the eye is)
          const w = (s.minPx ? Math.max(s.width, 0.5 * s.minPx * perPx(toEye.length())) : s.width) * shape;
          for (let k = 0; k < 2; k++) {
            const sg = k ? 1 : -1, v = base + i * 2 + k, o3 = v * 3, o4 = v * 4;
            const sl = Math.max(0, s.age - s.slideAt);
            pos[o3] = p.x + side.x * w * sg + s.drift.x * s.brk + s.slide.x * sl; pos[o3 + 1] = p.y + side.y * w * sg + s.drift.y * s.brk + s.slide.y * sl; pos[o3 + 2] = p.z + side.z * w * sg + s.drift.z * s.brk + s.slide.z * sl;
            A[o4] = s.ring ? 0.6 : u; A[o4 + 1] = sg; A[o4 + 2] = s.style; A[o4 + 3] = s.seed;
            B[o4] = s.on; B[o4 + 1] = s.brk; B[o4 + 2] = Math.max(0, 1 - s.age / 0.4); B[o4 + 3] = s.len;
          }
        }
      }
      mesh.visible = any;
      if (any) { posA.needsUpdate = true; aA.needsUpdate = true; aB.needsUpdate = true; }
    },
    clear() { for (const s of S) s.live = false; },
  };
  return api;
}

// ============================================================================================ cracks
// Segments that grow from a point, branching, in the plane facing the eye a little in front of where they start.
// Styles: 0 unmade (white, going grey), 1 quench (white, then ember, then dark), 2 crust (ember fissures, lingering).
const C_N = 360;
function createCracks(scene) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(C_N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(C_N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(C_N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', aA); g.setAttribute('aB', aB); g.setAttribute('aC', aC); g.instanceCount = C_N;
  for (let i = 0; i < C_N; i++) aC.array[i * 4 + 1] = -1; // (never made: gone)
  const U = { uClock: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    ...PAINT, side: THREE.DoubleSide, depthTest: false, uniforms: U,
    vertexShader: /* glsl */ `
      // aA: from (xyz), when it starts to grow (s). aB: to (xyz), its width (m). aC: style, its life (s; < 0 none), the
      // time it was made, seed
      attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; uniform float uClock; varying vec2 vC; varying vec4 vK;
      void main() {
        float age = uClock - aC.z, life = aC.y, grow = clamp((uClock - aA.w) / 0.03, 0.0, 1.0);
        if (life < 0.0 || age > life || uClock < aA.w) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vec3 a = aA.xyz, b = mix(aA.xyz, aB.xyz, grow), d = b - a; float L = max(length(d), 1e-4);
        vec3 side = normalize(cross(d / L, cameraPosition - a) + vec3(1e-6));
        vec3 w = a + d * position.y + side * position.x * aB.w * (1.0 - 0.5 * position.y);
        vC = position.xy; vK = vec4(aC.x, age / life, age, aC.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vC; varying vec4 vK;
      void main() {
        float s = abs(vC.x), u = vK.y, age = vK.z, st = vK.x;
        float core = 1.0 - smoothstep(0.2, 0.75, s), line = 1.0 - smoothstep(0.75, 1.0, s);
        vec3 c; float a = line;
        if (st < 0.5) {
          // unmade: white, cooling to the grey of what it was
          c = mix(vec3(2.8, 2.9, 3.0), vec3(0.42, 0.42, 0.46), smoothstep(0.08, 0.35, age)) * (0.4 + 0.6 * core);
          a *= 1.0 - smoothstep(0.6, 1.0, u);
        } else if (st < 1.5) {
          // quench: white, then the ember of the heat in him, then dark: the shock gone through him
          vec3 w = vec3(3.0, 3.0, 3.1), e = vec3(2.2, 0.55, 0.08), d = vec3(0.04, 0.03, 0.03);
          c = age < 0.12 ? mix(w, e, age / 0.12) : mix(e, d, smoothstep(0.12, 0.55, age));
          c *= 0.45 + 0.55 * core; a *= 1.0 - smoothstep(0.7, 1.0, u);
        } else {
          // his crust breaking: ember in the seams, a dark scorched lip
          vec3 e = mix(vec3(2.6, 0.9, 0.18), vec3(1.2, 0.18, 0.03), smoothstep(0.0, 1.2, age));
          c = mix(vec3(0.03, 0.02, 0.02), e, core); a *= 1.0 - smoothstep(0.75, 1.0, u);
        }
        if (a < 0.004) discard;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.visible = false;
  scene.add(mesh);
  let next = 0, clock = 0, until = 0, wideK = 1;
  const R = new THREE.Vector3(), Up = new THREE.Vector3(), o = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), toEye = new THREE.Vector3();
  function seg(a, b, born, width, style, life) {
    const i = next; next = (next + 1) % C_N;
    aA.array.set([a.x, a.y, a.z, clock + born], i * 4); // (set() of a short literal: four numbers, a handful a hit)
    aB.array[i * 4] = b.x; aB.array[i * 4 + 1] = b.y; aB.array[i * 4 + 2] = b.z; aB.array[i * 4 + 3] = width;
    aC.array[i * 4] = style; aC.array[i * 4 + 1] = life + born; aC.array[i * 4 + 2] = clock; aC.array[i * 4 + 3] = Math.random();
    until = Math.max(until, clock + born + life);
  }
  // one branch: a walk out from `from` at angle `ang` in the eye's plane, each step a little turned; sub-branches
  function walk(from, ang, steps, stepLen, speed, width, style, life, reach, depth, t0) {
    let x = 0, y = 0, a = ang, t = t0;
    p.copy(from);
    for (let k = 0; k < steps; k++) {
      a += rnd(0.55);
      const l = stepLen * (0.6 + 0.8 * Math.random());
      x += Math.cos(a) * l; y += Math.sin(a) * l;
      if (Math.hypot(x, y) > reach) break;
      q.copy(o).addScaledVector(R, x * wideK).addScaledVector(Up, y);
      // (it runs along what it breaks: the eye's plane, but pressed a little toward him where it is far from its start)
      const w = width * (1 - 0.6 * (k / steps));
      seg(p, q, t, w, style, life);
      t += l / speed;
      if (depth > 0 && Math.random() < 0.32) { const keep = p.clone(); walkFrom(q, a + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.6), Math.max(2, (steps - k) >> 1), stepLen * 0.8, speed, w * 0.7, style, life, reach, depth - 1, t, x, y); p.copy(keep); }
      p.copy(q);
    }
  }
  function walkFrom(at, ang, steps, stepLen, speed, width, style, life, reach, depth, t0, x0, y0) {
    // (a sub-branch: the same walk, begun where its parent was; reach measured from the crack's own start)
    let x = x0, y = y0, a = ang, t = t0;
    const pp = at.clone();
    for (let k = 0; k < steps; k++) {
      a += rnd(0.6);
      const l = stepLen * (0.6 + 0.8 * Math.random());
      x += Math.cos(a) * l; y += Math.sin(a) * l;
      if (Math.hypot(x, y) > reach) break;
      const qq = o.clone().addScaledVector(R, x * wideK).addScaledVector(Up, y);
      seg(pp, qq, t, width * (1 - 0.5 * (k / steps)), style, life);
      t += l / speed; pp.copy(qq);
      if (depth > 0 && Math.random() < 0.25) walkFrom(qq, a + (Math.random() < 0.5 ? 0.7 : -0.7), steps - k - 1, stepLen * 0.8, speed, width * 0.6, style, life, reach, depth - 1, t, x, y);
    }
  }
  return {
    mesh, U,
    /**
     * A crack from `at`, seen from `camera`: `branches` arms, each `steps` steps of `stepLen` m, running at `speed` m/s,
     * no further than `reach` m; `toward` m nearer the eye than `at`; in a style; each segment lives `life` s.
     * (Only when a hit is made: a few closures; never in a frame.)
     */
    burst(at, camera, { branches = 5, steps = 7, stepLen = 0.12, speed = 7, width = 0.012, style = 0, life = 0.45, reach = 0.8, toward = 0.35, depth = 1, start = 0, wide = 1 } = {}) {
      wideK = wide; // (narrower across than up: kept to his body's own shape)
      R.setFromMatrixColumn(camera.matrixWorld, 0); Up.setFromMatrixColumn(camera.matrixWorld, 1);
      toEye.subVectors(camera.position, at).normalize();
      o.copy(at).addScaledVector(toEye, toward);
      const a0 = Math.random() * TAU;
      for (let b = 0; b < branches; b++) walk(o, a0 + (b / branches) * TAU + rnd(0.35), steps, stepLen, speed, width, style, life, reach, depth, start);
      aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
      mesh.visible = true;
    },
    /**
     * (round 2) One crack along a line, `a` to `b` (its head where it starts), jagged across by `jag` m, `toward` m
     * nearer the eye; branches off it every so often; `width` never thinner than `minPx` pixels at `a`.
     */
    seam(a, b, camera, { steps = 12, jag = 0.06, speed = 14, width = 0.012, minPx = 0, style = 1, life = 0.7, toward = 0.35, branch = 0.35, start = 0 } = {}) {
      R.setFromMatrixColumn(camera.matrixWorld, 0); Up.setFromMatrixColumn(camera.matrixWorld, 1);
      toEye.subVectors(camera.position, a); const d = toEye.length(); toEye.divideScalar(Math.max(d, 1e-4));
      const W = minPx ? Math.max(width, 0.5 * minPx * perPx(d)) : width, L = a.distanceTo(b);
      let t = start;
      p.copy(a).addScaledVector(toEye, toward);
      for (let k = 1; k <= steps; k++) {
        const u = k / steps;
        q.copy(a).lerp(b, u).addScaledVector(toEye, toward).addScaledVector(R, k < steps ? rnd(jag) : 0).addScaledVector(Up, k < steps ? rnd(jag * 0.5) : 0);
        seg(p, q, t, W * (1 - 0.45 * u), style, life);
        // (a short branch off it, out to one side)
        if (Math.random() < branch && k < steps) {
          o.copy(q); const sd = Math.random() < 0.5 ? -1 : 1, bl = L / steps;
          let bx = 0, by = 0, ang = (sd > 0 ? 0 : Math.PI) + rnd(0.7), tb = t;
          const pp = o.clone();
          for (let j = 0; j < 3; j++) { ang += rnd(0.5); bx += Math.cos(ang) * bl * 0.8; by += Math.sin(ang) * bl * 0.8; const qq = o.clone().addScaledVector(R, bx).addScaledVector(Up, by); seg(pp, qq, tb, W * 0.55 * (1 - j / 3), style, life); tb += bl / speed; pp.copy(qq); }
        }
        t += (L / steps) / speed;
        p.copy(q);
      }
      aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
      mesh.visible = true;
    },
    update(realDt) { clock += realDt; U.uClock.value = clock; if (mesh.visible && clock > until + 0.1) mesh.visible = false; },
    clear() { for (let i = 0; i < C_N; i++) aC.array[i * 4 + 1] = -1; aC.needsUpdate = true; mesh.visible = false; },
  };
}

// ============================================================================================ debris
// Thin shards, instanced; each turns as it flies, and flashes where its face catches the sun or the eye.
// Kinds: 0 time-glass (grey, glinting), 1 ash flake (dark, slow, drifting), 2 crust chip (dark, ember edge), 3 earth,
// 4 frost (round 2: a plate of his frost shell, pale and cold, lit hard along its edges)
const D_N = 260;
function createDebris(scene) {
  // (a shard: a thin, uneven, four-sided splinter, both faces)
  const geo = new THREE.BufferGeometry();
  const P = [0, 0.5, 0, -0.32, -0.05, 0.03, 0.05, -0.5, 0, 0.3, 0.08, -0.03];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const aK = new THREE.InstancedBufferAttribute(new Float32Array(D_N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aK', aK);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uSun: { value: SUN.clone() } },
    vertexShader: /* glsl */ `
      attribute vec4 aK; varying vec4 vK; varying vec3 vN; varying vec3 vW; varying vec2 vP;
      void main() {
        vK = aK; vP = position.xy;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun; varying vec4 vK; varying vec3 vN; varying vec3 vW; varying vec2 vP;
      void main() {
        vec3 V = normalize(cameraPosition - vW), N = vN * sign(dot(vN, V) + 1e-4);
        float facing = abs(dot(N, V)), sun = max(dot(reflect(-uSun, N), V), 0.0), edge = smoothstep(0.32, 0.5, max(abs(vP.x) * 1.4, abs(vP.y)));
        float k = vK.x, fade = vK.y;
        vec3 c;
        if (k < 0.5) {
          // time-glass: the grey of stopped time, cold, lit along its edges; a hard glint as a face turns to the light
          c = mix(vec3(0.42, 0.42, 0.5), vec3(0.75, 0.76, 0.84), facing) * (0.55 + 0.45 * max(dot(N, uSun), 0.0));
          c += vec3(2.6, 2.5, 2.3) * (pow(sun, 40.0) + pow(facing, 60.0) * 0.8) + vec3(0.9, 0.9, 1.0) * edge * 0.5;
        } else if (k < 1.5) {
          c = vec3(0.07, 0.065, 0.065) * (0.6 + 0.4 * facing) + vec3(0.3, 0.29, 0.3) * pow(sun, 8.0) * 0.4;
        } else if (k < 2.5) {
          c = mix(vec3(0.05, 0.045, 0.045), vec3(2.0, 0.55, 0.08) * vK.z, edge) * (0.7 + 0.3 * facing);
        } else if (k < 3.5) {
          c = vec3(0.16, 0.11, 0.07) * (0.5 + 0.5 * max(dot(N, uSun), 0.0)) + vec3(0.06) * pow(sun, 10.0);
        } else {
          // frost: blue-white ice, clouded at its middle, its edges lit white; a glint as it turns
          c = mix(vec3(0.34, 0.55, 0.82), vec3(0.7, 0.86, 1.0), facing) * (0.6 + 0.3 * max(dot(N, uSun), 0.0));
          c += vec3(1.2, 1.5, 1.9) * edge * 0.4 + vec3(2.4, 2.5, 2.6) * pow(sun, 30.0);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, D_N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.count = 0;
  scene.add(mesh);
  const p = new Float32Array(D_N * 3), v = new Float32Array(D_N * 3), ax = new Float32Array(D_N * 3), st = new Float32Array(D_N * 8); // st: angle, spin, age, life, size, kind, drag, grav
  let n = 0;
  const m = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), axis = new THREE.Vector3();
  return {
    mesh,
    /** One shard: where, how fast, of what kind, how big (m), how long (s). */
    add(x, y, z, vx, vy, vz, kind = 0, size = 0.08, life = 0.8, grav = 9, drag = 0.6, face = null) {
      if (n >= D_N) return;
      const i = n++;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
      // (face: [angle about the upright, spin]: a plate set facing out, as on a body (round 2: the frost shell))
      if (face) axis.set(rnd(0.12), 1, rnd(0.12)).normalize(); else axis.set(rnd(), rnd(), rnd()).normalize();
      ax[i * 3] = axis.x; ax[i * 3 + 1] = axis.y; ax[i * 3 + 2] = axis.z;
      const o = i * 8; st[o] = face ? face[0] : Math.random() * TAU; st[o + 1] = face ? face[1] : rnd(14) + (kind === 1 ? 0 : 6 * Math.sign(rnd())); st[o + 2] = 0; st[o + 3] = life; st[o + 4] = size * (face ? 0.85 + 0.3 * Math.random() : 0.6 + 0.8 * Math.random()); st[o + 5] = kind; st[o + 6] = drag; st[o + 7] = grav;
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        const o = i * 8;
        st[o + 2] += dt;
        if (st[o + 2] >= st[o + 3]) {
          // (gone: the last takes its place)
          const j = --n; if (i !== j) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = p[j * 3 + k]; v[i * 3 + k] = v[j * 3 + k]; ax[i * 3 + k] = ax[j * 3 + k]; } for (let k = 0; k < 8; k++) st[o + k] = st[j * 8 + k]; }
          i--; continue;
        }
        const dr = Math.exp(-st[o + 6] * dt);
        v[i * 3] *= dr; v[i * 3 + 2] *= dr; v[i * 3 + 1] = v[i * 3 + 1] * dr - st[o + 7] * dt;
        p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
        st[o] += st[o + 1] * dt;
      }
      for (let i = 0; i < n; i++) {
        const o = i * 8, u = st[o + 2] / st[o + 3], s = st[o + 4] * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
        qt.setFromAxisAngle(axis.set(ax[i * 3], ax[i * 3 + 1], ax[i * 3 + 2]), st[o]);
        m.compose(ps.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), qt, sc.set(s, s, s));
        mesh.setMatrixAt(i, m);
        aK.array[i * 4] = st[o + 5]; aK.array[i * 4 + 1] = 1 - u; aK.array[i * 4 + 2] = Math.max(0, 1 - st[o + 2] / 0.8);
      }
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; aK.needsUpdate = true; }
    },
    clear() { n = 0; mesh.count = 0; },
  };
}

// ============================================================================================ scars
// A seam in the ground: charred, an ember in it cooling, ragged at its edges; it stays a while, then goes.
const SC_N = 3, SC_P = 48;
function createScars(scene, ground) {
  const verts = SC_N * SC_P * 2;
  const pos = new Float32Array(verts * 3), A = new Float32Array(verts * 4);
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aA = new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA); geo.setAttribute('aA', aA);
  const idx = [];
  for (let s = 0; s < SC_N; s++) for (let i = 0; i < SC_P - 1; i++) { const a = (s * SC_P + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const U = { uClock: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: U,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute vec4 aA; varying vec4 vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: HASH + /* glsl */ `
      uniform float uClock; varying vec4 vA;
      // vA: x along (0..1), y across (-1..1), z when it was made, w its life (s)
      void main() {
        float u = vA.x, s = abs(vA.y), age = uClock - vA.z, life = vA.w, L = 30.0;
        if (age > life || age < 0.0) discard;
        float wob = (vn(u * L + vA.z) - 0.5) * 0.35 + (vn(u * L * 4.0 + 3.0) - 0.5) * 0.25;
        float width = (1.0 - pow(abs(u - 0.5) * 2.0, 3.0)) * (0.85 + 0.3 * vn(u * 9.0));
        float d = abs(vA.y - wob * 0.6) / max(width, 0.02);
        float char = 1.0 - smoothstep(0.6, 1.0, d), seam = 1.0 - smoothstep(0.0, 0.26, d);
        float cool = smoothstep(0.0, 4.0, age), fade = 1.0 - smoothstep(life - 2.5, life, age);
        vec3 ember = mix(vec3(3.0, 1.1, 0.25), vec3(0.55, 0.06, 0.01), cool) * (0.75 + 0.25 * vn(u * 60.0 - uClock * 0.6));
        vec3 c = mix(vec3(0.02, 0.016, 0.014), ember, seam * (1.0 - 0.7 * smoothstep(3.0, 9.0, age)));
        float a = max(char * 0.9, seam) * fade;
        if (a < 0.004) discard;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false;
  scene.add(mesh);
  let next = 0, clock = 0, until = 0;
  return {
    mesh, U,
    /** A seam through `at`, along `dir` (horizontal), `len` m long, `width` m wide, staying `life` s. */
    add(at, dir, len = 10, width = 0.5, life = 12) {
      const s = next; next = (next + 1) % SC_N;
      const dx = dir.x, dz = dir.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
      for (let i = 0; i < SC_P; i++) {
        const u = i / (SC_P - 1), t = (u - 0.5) * len;
        for (let k = 0; k < 2; k++) {
          const sg = k ? 1 : -1, x = at.x + ux * t + nx * width * sg, z = at.z + uz * t + nz * width * sg, v = (s * SC_P + i) * 2 + k;
          pos[v * 3] = x; pos[v * 3 + 1] = ground(x, z) + 0.04; pos[v * 3 + 2] = z;
          A[v * 4] = u; A[v * 4 + 1] = sg; A[v * 4 + 2] = clock; A[v * 4 + 3] = life;
        }
      }
      posA.needsUpdate = aA.needsUpdate = true; mesh.visible = true; until = Math.max(until, clock + life);
    },
    update(realDt) { clock += realDt; U.uClock.value = clock; if (mesh.visible && clock > until) mesh.visible = false; },
    clear() { for (let i = 0; i < A.length; i += 4) A[i + 3] = -1; aA.needsUpdate = true; mesh.visible = false; },
  };
}

// ============================================================================================ the vfx
export function createVfx({ scene, director, wizards = null, me = null, world, fx = null, kings = null, post = null, renderer = null }) {
  const strokes = createStrokes(scene), cracks = createCracks(scene), debris = createDebris(scene), scars = createScars(scene, world?.ground ?? (() => 0));
  const looks = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v[0]]));
  try { for (const kv of new URLSearchParams(location.search).get('vfx')?.split(',') ?? []) { const [k, v] = kv.split(':'); if (LOOKS[k]?.includes(v)) looks[k] = v; } } catch { /* (no page) */ }
  const K = () => kings?.first ?? null;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dir = new THREE.Vector3(), eyeTo = new THREE.Vector3();
  let clock = 0, cam = null;

  // ---- his limbs, remembered: where each was over the last frames (his blow's arc is read from them)
  const LIMBS = ['RHandEnd', 'LHandEnd', 'RToeEnd', 'LToeEnd'], H = 24;
  const hist = LIMBS.map(() => ({ p: Array.from({ length: H }, () => new THREE.Vector3()), n: 0, head: 0 }));
  const arc = Array.from({ length: 48 }, () => new THREE.Vector3());
  const bz0 = new THREE.Vector3(), bz1 = new THREE.Vector3(), bz2 = new THREE.Vector3(), perp = new THREE.Vector3();
  function remember() {
    const k = K();
    if (!k?.limb || k.phase !== 'fight') { for (const h of hist) h.n = 0; return; }
    LIMBS.forEach((name, i) => {
      const h = hist[i]; if (!k.limb(name, tmp)) { h.n = 0; return; }
      // (a limb that jumped, as he steps through the air, starts again)
      const last = h.p[h.head];
      if (h.n && last.distanceTo(tmp) > 2.5) h.n = 0;
      h.head = (h.head + 1) % H; h.p[h.head].copy(tmp); h.n = Math.min(H, h.n + 1);
    });
  }
  /** The arc of his blow: the limb that moved furthest over the last `frames`, its points (oldest first) into `arc`, and
   *  carried on past its last place along the way it was going by `reach` m. Answers how many points (0: none). */
  function blowArc(frames = 14, reach = 0.9) {
    let best = -1, bestL = 0;
    hist.forEach((h, i) => { if (h.n < 4) return; let L = 0; for (let j = 1; j < Math.min(frames, h.n); j++) L += h.p[(h.head - j + 1 + H) % H].distanceTo(h.p[(h.head - j + H) % H]); if (L > bestL) { bestL = L; best = i; } });
    if (best < 0 || bestL < 0.35) return 0;
    const h = hist[best], m0 = Math.min(frames, h.n), at = (j) => h.p[(h.head - j + H * 2) % H];
    // (only the blow itself: back from its last place while it was still going the way it went at the end; not the
    // drawing back before it)
    dir.subVectors(at(0), at(2));
    let m = 3;
    if (dir.lengthSq() > 1e-6) { dir.normalize(); while (m < m0 && tmp.subVectors(at(m - 1), at(m)).dot(dir) > 0.25 * tmp.length()) m++; }
    m = Math.min(m0, Math.max(m, 4));
    for (let j = 0; j < m; j++) arc[j].copy(at(m - 1 - j));
    // (on along the way it was going: through where you were)
    dir.subVectors(arc[m - 1], arc[Math.max(0, m - 3)]);
    if (reach > 0 && dir.lengthSq() > 1e-6) { dir.normalize(); arc[m].copy(arc[m - 1]).addScaledVector(dir, reach * 0.5); arc[m + 1].copy(arc[m - 1]).addScaledVector(dir, reach); return m + 2; }
    return m;
  }

  // ---- afterimages: three teal (the dash), one gold (where a perfect slip began). Their own look: a hard line round
  // the figure and a thin fill (multiples, not blur); the gold one with facets of time-glass, and kept in colour.
  const mkPool = (n, tint) => {
    const pool = wizards?.ghosts?.(n, tint) ?? null;
    if (!pool?.pool) return null;
    for (const g of pool.pool) {
      g.own.uKeep = { value: 0 }; g.own.uGlass = { value: 0 };
      g.figure.traverse((o) => {
        if (!o.isMesh || o.material.userData.feel) return;
        const mat = o.material, prev = mat.onBeforeCompile;
        mat.userData.feel = true;
        Object.assign(mat, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
        mat.onBeforeCompile = (s, r) => {
          prev.call(mat, s, r);
          s.fragmentShader = 'uniform float uKeep; uniform float uGlass;\n' + s.fragmentShader.replace('gl_FragColor = vec4(gC * uFade, 1.0);', /* glsl */ `
  float gE = 1.0 - abs(dot(gN, gV)), gRim = smoothstep(0.5, 0.78, gE);
  vec3 gF = floor(vWorld * 6.0 + gN * 0.6); float gH = fract(sin(dot(gF, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float gFill = mix(0.1, 0.03 + 0.2 * step(0.72, gH) + 0.05 * step(0.45, gH), uGlass);
  vec3 gC2 = uTint * (gFill + 1.0 * gRim) + vec3(1.0, 0.97, 0.9) * pow(gE, 8.0) * 0.7 * uGlass;
  gl_FragColor = vec4(gC2 * uFade, clamp((gFill * 1.4 + gRim) * uFade * 1.6, 0.0, 1.0) * uKeep);`);
        };
        mat.customProgramCacheKey = () => 'ghost-feel';
      });
    }
    return pool;
  };
  const echoes = mkPool(3, '#2fd6c8'), golds = mkPool(1, '#ffc65a');
  const GOLD = new THREE.Color('#ffd27a'), TEAL = new THREE.Color('#5ff0e0');
  const echo = [], echoAt = []; // (those shown: { g, t, steps }; and those to come: times)
  let echoHold = 0.034;
  let gold = null, goldArmed = null, goldArmedAt = -9, goldHold = null;
  /** Stepped fade: full for `a` s, a third for `b` s, gone. */
  function showEcho(g, a, b) { const e = echo.find((x) => x.g === g) ?? (echo.push({ g, t: 0, a, b }), echo[echo.length - 1]); Object.assign(e, { t: 0, a, b }); g.own.uKeep.value = 0; g.own.uGlass.value = 0; g.own.uTint.value.copy(TEAL); }
  /** How much of your own afterimage at `p` may be seen: none between the eye and him, half while a warning is live. */
  function stepBack(p) {
    let k = director.warned ? 0.5 : 1;
    const king = K()?.entity?.pos;
    if (!king || !cam) return k;
    const dk = cam.position.distanceTo(king), dg = cam.position.distanceTo(p);
    if (dg >= dk) return k;
    // (round 2: against all of him on the screen, his feet to his crown, not his chest alone)
    const t = Math.tan((cam.fov * Math.PI) / 360), rK = 0.45 / (dk * t), rG = 0.55 / (Math.max(dg, 0.5) * t);
    tmp2.copy(p).project(cam);
    const gx = tmp2.x * cam.aspect, gy = tmp2.y;
    tmp.copy(king).setY(king.y + 0.1).project(cam); const ax = tmp.x * cam.aspect, ay = tmp.y;
    tmp.copy(king).setY(king.y + 2.0).project(cam); const bx = tmp.x * cam.aspect - ax, by = tmp.y - ay;
    const u = clamp01(((gx - ax) * bx + (gy - ay) * by) / Math.max(bx * bx + by * by, 1e-8));
    const d = Math.hypot(gx - ax - bx * u, gy - ay - by * u), r = rK + rG;
    return k * clamp01((d - 0.8 * r) / (0.5 * r));
  }

  // ---- impulses for the page: rings of bent air, blurs in toward a place (stacked, four at once)
  const imp = Array.from({ length: 4 }, () => ({ at: new THREE.Vector3(), kind: 0, r: 0, k: 0, t: 0, dur: 0, power: 0, grow: 0 }));
  function impulse(at, kind, power, dur, grow = 0) {
    if (director.settings.reduceMotion && kind === 1) return;
    // (a free one; or the one furthest through)
    let o = imp.find((x) => x.k <= 0);
    if (!o) { o = imp[0]; for (const x of imp) if (x.t / x.dur > o.t / o.dur) o = x; }
    o.at.copy(at); Object.assign(o, { kind, power: power * (director.settings.reduceMotion ? 0.3 : 1), dur, t: 0, grow, k: power, r: 0 });
  }

  // ---- the hooks
  const hooks = {
    // a dash: two afterimages, stepped, two frames apart, each seen for three frames and a third for three more
    dashEcho(c) {
      if (!echoes || !me?.body?.visible) return;
      // (round 2: two, each seen for two frames, then gone: tier 0's "2 stepped afterimages for 2 frames")
      echoHold = 0.034;
      showEcho(echoes.spawn(me, 9), echoHold, 0);
      echoAt.push(clock + 0.034);
      // (and where it began, kept hidden, in case it was perfect: the gold afterimage)
      if (golds && !goldHold) { goldArmed = golds.spawn(me, 9); goldArmed.body.visible = false; goldArmedAt = clock; }
      void c;
    },
    // the 'echo' variant: two more along the way, held a little longer
    // (round 2: no more than two; held four frames and a third for two more)
    dashEchoLong() { echoHold = 0.067; for (const e of echo) { e.a = echoHold; e.b = 0.034; } },
    // a plain slip: a thin line in his colour where his blow went by you, gone in a fifth of a second
    slipStreak(c) {
      const n = blowArc(10, 0.6);
      if (n) strokes.add(arc, n, { style: 2, width: 0.018, hold: 0.06, life: 0.16 });
      // (his limbs not seen to move: from his shoulder through where you were)
      else if (c.foe && c.at) { line2(tmp.copy(c.foe).setY(c.foe.y + 1.45), c.at, 1.0); strokes.add(arc, 2, { style: 2, width: 0.018, hold: 0.06, life: 0.16 }); }
    },
    // the Hung Blow: his blow's arc frozen in the air as a line in his colour, until your counter (or the hold's end)
    hungBlow(c, inst) {
      // (round 2: a swept arc, not a spear. The last 6 to 8 frames of his striking hand, then on in a curve through where
      // you were, as the swing would have gone: a ribbon widest just behind its sharp head, its tail ragged; never thinner
      // than about 7 pixels across, so that it reads from the play camera)
      let n = blowArc(8, 0);
      if (!n && c.hand) { arc[0].copy(c.hand); n = 1; }
      if (c.from && n) {
        const P0 = bz0.copy(arc[n - 1]), E = bz2.copy(c.from).setY(c.from.y + 1.2);
        dir.subVectors(E, P0); const d = dir.length();
        if (d > 0.2 && d < 7) {
          dir.divideScalar(d); E.addScaledVector(dir, 1.0);
          // (the way the hand was going as it ended: the curve leaves it so; if it went straight at you, the swing is
          // given a bend across, down and to the side it came from, as a blow's record curves)
          const v = tmp.set(0, 0, 0); if (n >= 2) v.subVectors(arc[n - 1], arc[Math.max(0, n - 3)]);
          perp.copy(v).addScaledVector(dir, -v.dot(dir));
          if (perp.lengthSq() < 1e-4 * (d * d) || perp.length() < 0.15 * v.length()) { perp.crossVectors(dir, tmp2.set(0, 1, 0)); if (perp.lengthSq() < 1e-6) perp.set(1, 0, 0); perp.normalize().multiplyScalar(-1).addScaledVector(tmp2.set(0, 1, 0), 0.5); }
          perp.normalize();
          const L = P0.distanceTo(E);
          bz1.copy(P0).lerp(E, 0.5).addScaledVector(perp, 0.22 * L);
          const m = 12;
          for (let j = 1; j <= m && n < arc.length; j++) { const u = j / m, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), cc = u * u; arc[n++].set(P0.x * a + bz1.x * b + E.x * cc, P0.y * a + bz1.y * b + E.y * cc, P0.z * a + bz1.z * b + E.z * cc); }
        }
      }
      if (n < 2) return;
      const fil = looks.line === 'filament';
      const s = strokes.add(arc, n, { style: fil ? 1 : 0, width: fil ? 0.05 : 0.09, hold: Infinity, life: 0.2, minPx: fil ? 4 : 7, blade: !fil });
      s.drift.subVectors(arc[n - 1], arc[0]).normalize().multiplyScalar(0.4);
      const hold = holdOf(inst);
      if (goldHold) endHung(false);
      goldHold = { stroke: s, until: clock + hold, inst, gold: null };
      // (the instant: one hard ring of bent air from where you were)
      if (c.from) impulse(tmp.copy(c.from).setY(c.from.y + 1.1), 0, 0.6, 0.18, 2.5);
    },
    // your afterimage at the dash's start, frozen and in gold (or teal), kept in colour while the world is grey
    goldGhost(c, inst) {
      if (!goldArmed || clock - goldArmedAt > 0.6) return;
      const g = goldArmed; goldArmed = null;
      g.body.visible = true; g.own.uFade.value = 0.95; g.own.uKeep.value = 1; g.own.uGlass.value = 1;
      g.own.uTint.value.copy(looks.ghost === 'teal' ? TEAL : GOLD);
      if (goldHold) goldHold.gold = g;
      else { goldHold = { stroke: null, until: clock + holdOf(inst), inst, gold: g }; }
      void c;
    },
    // the counter landing: the afterimage breaks into time-glass along the frozen line, and time snaps back
    shatterGhost(c) { endHung(true, c); },
    // the 'ring' perfect slip: a thin hard ring drawn about you, opening fast, held a moment
    slipRing(c) { const p = (c.player ?? c.at); if (p) strokes.ring(tmp.copy(p).setY(p.y + 1.1), 0.2, 1.1, { open: 0.07, hold: 0.33, life: 0.1, width: 0.012 }); },
    // a counter: a crack runs from where it struck him, his spell unmade along its own lines; a blur in toward it
    counterCrack(c) {
      const at = c.at; if (!at || !cam) return;
      const p = tmp.copy(at); if (c.player) p.lerp(tmp2.copy(c.player).setY(at.y), 0.12);
      cracks.burst(p, cam, { branches: 5, steps: 7, stepLen: 0.1, speed: 9, width: 0.009, style: 0, life: 0.5, reach: 0.7, toward: 0.35, depth: 1, wide: 0.7 });
      impulse(p, 1, 0.55, 0.16);
      for (let i = 0; i < 14; i++) debris.add(p.x + rnd(0.2), p.y + rnd(0.3), p.z + rnd(0.2), rnd(3), 1 + Math.random() * 3, rnd(3), 1, 0.06, 0.9 + Math.random() * 0.6, 3, 2.5);
    },
    // thermal shock (round 2): a shell of frost on his torso splits along one crack, white going to ember, as tall as he
    // is; its plates (6 to 10) are thrown off to either side of it. No bare grey: the cold is seen on him, as frost.
    quenchCrack(c) {
      const at = c.at; if (!at || !cam) return;
      const k = c.king ?? K(), feet = c.foe ?? tmp2.copy(at).setY(at.y - 1.3);
      const fy = feet.y, head = (k?.limb?.('Head', eyeTo) ? eyeTo.y : fy + 1.9), tall = Math.max(1.2, head - fy);
      const ax = feet.x, az = feet.z;
      const R = dir.setFromMatrixColumn(cam.matrixWorld, 0); R.y = 0; R.normalize();
      const toE = eyeTo.set(cam.position.x - ax, 0, cam.position.z - az).normalize();
      // the crack: from his crown down through his torso to his hips, a little slanted; then a second, shorter, across
      const top = tmp.set(ax, fy + tall * 0.97, az).addScaledVector(R, 0.06), bot = tmp2.set(ax, fy + tall * 0.38, az).addScaledVector(R, -0.1);
      cracks.seam(top, bot, cam, { steps: 14, jag: 0.07 * tall / 1.9, speed: 16, width: 0.014, minPx: 4, style: 1, life: 0.85, toward: 0.4, branch: 0.4 });
      const sideA = tmp.set(ax, fy + tall * 0.66, az).addScaledVector(R, -0.34), sideB = tmp2.set(ax, fy + tall * 0.6, az).addScaledVector(R, 0.3);
      cracks.seam(sideA, sideB, cam, { steps: 7, jag: 0.04, speed: 12, width: 0.01, minPx: 3, style: 1, life: 0.75, toward: 0.42, branch: 0.25, start: 0.04 });
      // the shell: plates of frost set on him, facing out, on the side he shows; they hold through the hit-stop (the
      // world all but still) and are thrown off either side of the crack as time comes back
      const nP = 9, sz = Math.max(0.3, 26 * perPx(cam.position.distanceTo(at)));
      for (let i = 0; i < nP; i++) {
        const side = i % 2 ? 1 : -1, a = side * (0.25 + 1.1 * Math.random()), h = fy + tall * (0.45 + 0.45 * Math.random());
        // (round him: an angle off the eye's line, on his near half)
        const ca = Math.cos(a), sa = Math.sin(a), nx = toE.x * ca + R.x * sa, nz = toE.z * ca + R.z * sa;
        const x = ax + nx * 0.3, z = az + nz * 0.3, sp = 1.6 + 2 * Math.random();
        debris.add(x, h, z, (R.x * side * 0.8 + nx) * sp, 0.8 + Math.random() * 1.6, (R.z * side * 0.8 + nz) * sp, 4, sz, 0.6 + Math.random() * 0.3, 8, 0.6, [Math.atan2(nx, nz), rnd(5)]);
      }
      // (steam off him where the heat met the cold: a little, low)
      for (let i = 0; i < 6; i++) fx?.spawn({ kind: 2, x: ax + rnd(0.35), y: fy + tall * (0.4 + 0.5 * Math.random()), z: az + rnd(0.35), vx: rnd(0.4), vy: 1 + Math.random(), vz: rnd(0.4), life: 0.8 + Math.random() * 0.5, size: [0.3, 0.4], colour: [0.88, 0.9, 0.94], alpha: 0.28, drag: 1.2 });
      impulse(at, 0, 0.5, 0.25, 3);
    },
    // a shatter (his frozen body broken): time-glass and frost shards
    timeGlass(c) {
      const at = c.at; if (!at) return;
      for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, sp = 2 + Math.random() * 6; debris.add(at.x + rnd(0.3), at.y + rnd(0.7), at.z + rnd(0.3), Math.cos(a) * sp, 1 + Math.random() * 4, Math.sin(a) * sp, 0, 0.09, 0.8 + Math.random() * 0.6, 9, 0.6); }
      impulse(at, 1, 0.5, 0.2);
    },
    // interception: what you turned, an arc in your teal turned back on itself; what you cut, one white line
    turnFlash(c) {
      const at = c.at; if (!at || !cam) return;
      const R = tmp2.setFromMatrixColumn(cam.matrixWorld, 0);
      for (let i = 0; i < 12; i++) { const a = -0.3 + (i / 11) * 2.6; arc[i].copy(at).addScaledVector(R, Math.cos(a) * 0.5).setY(at.y + Math.sin(a) * 0.5); }
      strokes.add(arc, 12, { style: 4, width: 0.007 * cam.position.distanceTo(at), hold: 0.05, life: 0.2 });
      impulse(at, 0, 0.4, 0.15, 2);
    },
    severLine(c) {
      const at = c.at; if (!at || !cam) return;
      const R = tmp2.setFromMatrixColumn(cam.matrixWorld, 0);
      // (one white line through it, held two frames; then its two halves part, each along the cut, and go)
      const U2 = tmp.setFromMatrixColumn(cam.matrixWorld, 1);
      for (const half of [-1, 1]) {
        arc[0].copy(at).addScaledVector(R, half > 0 ? 0.04 : -2.4).addScaledVector(U2, half > 0 ? -0.02 : 0.55);
        arc[1].copy(at).addScaledVector(R, half > 0 ? 2.4 : -0.04).addScaledVector(U2, half > 0 ? -0.55 : 0.02);
        const s = strokes.add(arc, 2, { style: 3, width: 0.008 * cam.position.distanceTo(at), hold: 0.05, life: 0.3 });
        s.slide.copy(R).multiplyScalar(half * 1.6).addScaledVector(U2, -half * 0.4);
      }
      impulse(at, 0, 0.5, 0.18, 2.5);
    },
    // his posture broken: his ash crust cracking open, ember in the seams; ash and chips of it thrown off
    breakCrust(c) {
      const at = c.at; if (!at || !cam) return;
      for (const [dy, r, b] of [[0.25, 0.75, 5], [0.75, 0.45, 3], [-0.35, 0.6, 3]]) cracks.burst(tmp.copy(at).setY(at.y + dy), cam, { branches: b, steps: 8, stepLen: 0.1, speed: 12, width: 0.008, style: 2, life: 1.2, reach: r, toward: 0.35, depth: 1, wide: 0.5 });
      for (let i = 0; i < 26; i++) debris.add(at.x + rnd(0.4), at.y + rnd(0.8), at.z + rnd(0.4), rnd(4), 1 + Math.random() * 4, rnd(4), 2, 0.09, 0.9 + Math.random() * 0.6, 9, 0.5);
      for (let i = 0; i < 40; i++) debris.add(at.x + rnd(0.6), at.y + rnd(1), at.z + rnd(0.6), rnd(1.5), 0.3 + Math.random() * 1.5, rnd(1.5), 1, 0.05, 2 + Math.random() * 1.5, 0.6, 1.8);
      impulse(at, 1, 0.8, 0.3);
      impulse(at, 0, 0.6, 0.35, 5);
    },
    // a great impact: the consequence. A seam torn in the ground through him that stays; earth thrown and hung
    impactScar(c) {
      const at = c.at; if (!at) return;
      const from = c.player ?? cam?.position;
      dir.set(at.x - (from?.x ?? at.x - 1), 0, at.z - (from?.z ?? at.z));
      if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
      scars.add(tmp.set(at.x, 0, at.z), dir, 12, 0.85, 14);
      const gy = world?.ground?.(at.x, at.z) ?? at.y;
      for (let i = 0; i < 46; i++) { const t = rnd(5); dir.normalize(); debris.add(at.x + dir.x * t + rnd(0.4), gy + 0.1, at.z + dir.z * t + rnd(0.4), rnd(2), 3 + Math.random() * 6, rnd(2), 3, 0.16, 1.4 + Math.random() * 0.8, 9, 0.4); }
      impulse(at, 0, 1, 0.5, 9);
      impulse(at, 1, 0.9, 0.35);
    },
    // hurt: where it came from, a short crimson stroke at that edge of the view
    hurtDirection(c) { if (c.foe) hurtMark(c.foe); },
  };
  for (const [name, fn] of Object.entries(hooks)) director.hook(name, fn);

  function line2(a, b, extend) { arc[0].copy(a); arc[1].copy(b); if (extend) { dir.subVectors(b, a).normalize(); arc[1].addScaledVector(dir, extend); } }
  /** How long a perfect slip's hold is: the world's slowing, in then held (until a counter cuts it). */
  function holdOf(inst) { const e = inst?.r?.time?.find((x) => x.scope === 'world'); return e ? (e.in ?? 0) + (e.hold ?? 0) + 0.06 : 0.4; }
  /** The hold over: the afterimage breaks into time-glass along the frozen line (shattered: thrown hard, on a counter). */
  function endHung(hard) {
    const h = goldHold; if (!h) return;
    goldHold = null;
    const s = h.stroke, g = h.gold;
    if (s) {
      strokes.shatter(s, hard ? 0.12 : 0.3);
      // (round 2: the line goes to 8 to 12 pieces of time-glass along itself, each sized in pixels so it reads from the
      // play camera (about 16 to 26 across), thrown off the line, on the counter's contact frame)
      const nS = hard ? 11 : 8;
      for (let i = 0; i < nS; i++) {
        const u = (i + 0.5) / nS, j = Math.min(s.n - 1, Math.round(u * (s.n - 1))), q = s.pts[j];
        const sz = (16 + 10 * Math.random()) * perPx(cam ? cam.position.distanceTo(q) : 8), sp = hard ? 3.5 : 1.5;
        debris.add(q.x, q.y, q.z, s.drift.x * sp * 2 + rnd(sp), rnd(sp) + 0.8, s.drift.z * sp * 2 + rnd(sp), 0, sz, 0.55 + Math.random() * 0.35, 5, 1.2);
      }
    }
    if (g) {
      g.body.visible = false;
      const p = g.body.position;
      dir.copy(s ? s.drift : tmp.set(0, 0, 0)).normalize();
      // (the afterimage breaks too: a figure's worth of the same glass, falling where it stood)
      const n = hard ? 14 : 9, sp = hard ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const y = p.y + 0.15 + Math.random() * 1.65, sz = (10 + 8 * Math.random()) * perPx(cam ? cam.position.distanceTo(p) : 8);
        debris.add(p.x + rnd(0.25), y, p.z + rnd(0.25), dir.x * sp * Math.random() + rnd(sp * 0.5), Math.random() * sp * 0.5, dir.z * sp * Math.random() + rnd(sp * 0.5), 0, sz, 0.5 + Math.random() * 0.4, 9, 0.8);
      }
      if (hard) impulse(tmp.copy(p).setY(p.y + 1), 1, 0.45, 0.14);
    }
  }

  // (round 2) a spell of yours landing on him, under the director (src/feel/payoff.js; spells.js): not a ball of fire
  // over him, but one ember line through him along the way it came, ash flakes and chips of his crust off the far side
  function land({ at, kind = 'fire', big = 0, way = null }) {
    if (!at) return;
    const k = K(), onHim = PAYOFF.has && PAYOFF.foe.distanceTo(at) < 3 + 2 * big;
    const c0 = onHim ? PAYOFF.foe : at;
    dir.set(0, 0, 0);
    if (way) dir.copy(way); else if (me?.body) dir.subVectors(c0, me.body.position);
    dir.y *= 0.35; if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
    if (onHim) {
      for (let i = 0; i < 10; i++) { const t = -0.8 + (i / 9) * 2.4; arc[i].copy(c0).addScaledVector(dir, t).setY(c0.y + 0.15 - t * 0.12); }
      strokes.add(arc, 10, { style: 6, width: 0.04 + 0.02 * big, hold: 0.08, life: 0.35, minPx: 6, blade: true });
    }
    const ex = tmp.copy(c0).addScaledVector(dir, onHim ? 0.5 : 0);
    for (let i = 0; i < 16; i++) debris.add(ex.x + rnd(0.3), ex.y + rnd(0.4), ex.z + rnd(0.3), dir.x * (1 + 2 * Math.random()) + rnd(0.8), 0.4 + Math.random() * 1.4, dir.z * (1 + 2 * Math.random()) + rnd(0.8), 1, 0.06, 1.2 + Math.random() * 0.9, 0.6, 1.6);
    for (let i = 0; i < (onHim ? 6 : 3); i++) debris.add(ex.x + rnd(0.2), ex.y + rnd(0.3), ex.z + rnd(0.2), dir.x * 3 + rnd(2), 1 + Math.random() * 2, dir.z * 3 + rnd(2), 2, 0.07, 0.7 + Math.random() * 0.4, 9, 0.5);
    void k; void kind;
  }
  PAYOFF.land = director.on ? land : null;

  // a mark at the edge of the view, toward whoever hurt you (DOM: one element, reused)
  let hurtEl = null, hurtT = 0;
  function hurtMark(foe) {
    if (typeof document === 'undefined' || !cam) return;
    if (!hurtEl) {
      hurtEl = document.createElement('div');
      hurtEl.style.cssText = 'position:fixed;left:50%;top:50%;width:26vh;height:2.2vh;margin:-1.1vh 0 0 -13vh;pointer-events:none;z-index:4;opacity:0;background:linear-gradient(90deg,rgba(120,6,4,0) 0%,rgba(150,10,6,0.9) 30%,rgba(255,60,30,1) 52%,rgba(60,0,0,0.95) 75%,rgba(60,0,0,0) 100%);clip-path:polygon(0 50%,22% 18%,48% 0,100% 40%,100% 60%,52% 100%,20% 80%)';
      document.body.appendChild(hurtEl);
    }
    eyeTo.subVectors(foe, cam.position); tmp.setFromMatrixColumn(cam.matrixWorld, 0); tmp2.setFromMatrixColumn(cam.matrixWorld, 2);
    const x = eyeTo.dot(tmp), z = -eyeTo.dot(tmp2), a = Math.atan2(x, z); // 0 ahead, + to the right
    // (ui/combat) only toward someone out of view: one in view is seen, and ahead the mark stood straight up through his
    // name and his band at the top of the screen
    if (cam.isPerspectiveCamera && Math.abs(a) < Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) * 0.92) return;
    const rx = Math.sin(a) * 40, ry = -Math.cos(a) * 36;
    hurtEl.style.transform = `translate(${rx}vw, ${ry}vh) rotate(${(a * 180) / Math.PI + 90}deg)`;
    hurtEl.style.opacity = '1'; hurtT = 0.32;
  }

  // ---- the looks: ; steps which, ' changes it (a few words shown a moment)
  // (ui/hand) the words go to the development layer's stack (dev.js), in its style
  let lookI = 0;
  const tip = (text) => devToast(text, 2200);
  const lookSay = () => Object.keys(LOOKS).map((k, i) => (i === lookI ? `[${k}: ${looks[k]}]` : `${k}: ${looks[k]}`)).join('   ');
  if (typeof addEventListener !== 'undefined' && director.on) addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const keys = Object.keys(LOOKS);
    if (e.code === 'KeyK') { lookI = (lookI + 1) % keys.length; tip(`vfx look  ${lookSay()}`); }
    else if (e.code === 'KeyL') { const k = keys[lookI], vs = LOOKS[k]; looks[k] = vs[(vs.indexOf(looks[k]) + 1) % vs.length]; tip(`vfx look  ${lookSay()}`); feelBus.emit('feel:look', { look: k, value: looks[k] }); }
  });

  // (round 2) a tier-2+ moment playing: what the player casts in the next 1.2 s is capped wherever it lands
  feelBus.on('feel:fired', (f) => { if ((f.tier ?? 0) >= 2 && director.on) PAYOFF.stage = 1.2; });
  // a drill changed: what hangs is let go
  feelBus.on('gym:drill', () => { goldHold = null; strokes.clear(); cracks.clear(); debris.clear(); if (golds) for (const g of golds.pool) g.body.visible = false; });

  // the threats' paint takes itself out of the alpha (found once he is made; looked for again when a drill begins)
  let protectedN = 0, scanT = 0;
  function scan() {
    let n = 0;
    scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m.userData?.threat) { protectPaint(m, director.on); n++; } });
    protectedN = n;
  }
  PROTECT.value = director.on ? 1 : 0;

  const api = {
    looks, strokes, cracks, debris, scars, impulses: imp, hooks,
    get protectedN() { return protectedN; },
    /** Each frame: `realDt` the page's own time, `worldDt` the world's (slowed by the director and all else). */
    update(realDt, worldDt, camera) {
      cam = camera; clock += realDt;
      PROTECT.value = director.on ? 1 : 0;
      // (round 2: the picture's height, for sizes in pixels; and the payoff cap's state for the spells, src/feel/payoff.js)
      if (typeof innerHeight !== 'undefined') VIEW.h = innerHeight; VIEW.tan = Math.tan((camera.fov * Math.PI) / 360);
      { const k = K(); PAYOFF.on = director.on; PAYOFF.has = Boolean(k?.entity && k.phase === 'fight'); if (PAYOFF.has) PAYOFF.foe.copy(k.entity.pos).setY(k.entity.pos.y + 1.3); PAYOFF.stage = Math.max(0, PAYOFF.stage - realDt); }
      scanT -= realDt; if (scanT <= 0) { scanT = protectedN ? 4 : 0.5; scan(); }
      remember();
      // afterimages: stepped, and stepped back from the line to him
      while (echoAt.length && echoAt[0] <= clock) { echoAt.shift(); if (echoes && me?.body?.visible) showEcho(echoes.spawn(me, 9), echoHold, echoHold > 0.05 ? 0.034 : 0); }
      for (let i = echo.length - 1; i >= 0; i--) {
        const e = echo[i]; e.t += realDt;
        if (e.t > e.a + e.b) { e.g.body.visible = false; echo.splice(i, 1); continue; }
        e.g.own.uFade.value = (e.t < e.a ? 0.62 : 0.22) * stepBack(tmp2.copy(e.g.body.position).setY(e.g.body.position.y + 1));
      }
      // the hung afterimage and line: held while the world is held, then broken
      if (goldHold) {
        const cut = goldHold.inst?.cut?.counter;
        if (cut != null || clock >= goldHold.until) endHung(cut != null);
        else if (goldHold.gold) goldHold.gold.own.uFade.value = 0.95 * (director.warned ? 0.7 : 1);
      }
      for (const o of imp) {
        if (o.k <= 0) continue;
        o.t += realDt; const u = o.t / o.dur;
        if (u >= 1) { o.k = 0; continue; }
        o.k = o.power * (1 - u) ** 2; o.r = o.grow * (1 - (1 - u) ** 2);
      }
      if (hurtEl && hurtT > 0) { hurtT -= realDt; hurtEl.style.opacity = String(Math.max(0, hurtT / 0.32)); }
      strokes.update(realDt, camera);
      cracks.update(realDt);
      debris.update(worldDt);
      scars.update(realDt);
      // the page: kept things, and the ink drawn as lines
      if (post) { post.protect = director.on ? 1 : 0; post.inkLine = looks.ink === 'line' && director.ink !== 0 ? 1 : 0; }
    },
    /** Builds every shader of it now (the Gym's start), so none is built mid-fight. */
    warm(camera) {
      if (!post?.compileLate) return Promise.resolve();
      const parts = [strokes.mesh, cracks.mesh, debris.mesh, scars.mesh];
      const was = parts.map((p) => p.visible), wasCount = debris.mesh.count;
      for (const p of parts) p.visible = true;
      debris.mesh.count = 1;
      // (the afterimages' own look too)
      const gs = [...(echoes?.pool ?? []), ...(golds?.pool ?? [])], gw = gs.map((g) => g.body.visible);
      for (const g of gs) g.body.visible = true;
      // (what is to be built is gathered at once: shown only for that)
      const w = post.compileLate(scene, camera, scene).catch(() => {});
      parts.forEach((p, i) => { p.visible = was[i]; }); debris.mesh.count = wasCount; gs.forEach((g, i) => { g.body.visible = gw[i]; });
      return w;
    },
    clear() { goldHold = null; strokes.clear(); cracks.clear(); debris.clear(); scars.clear(); echo.length = 0; echoAt.length = 0; for (const o of imp) { o.k = 0; o.t = 0; } },
  };
  void renderer;
  return api;
}

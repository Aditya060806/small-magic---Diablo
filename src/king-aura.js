// Orvane's AURA: the burning king, alive even standing still. Only on his authored body (king-model.js, `?model=authored`),
// made and stepped by its secondary motion (createSecondary), so nothing in king.js drives it: it reads what king.js
// already sets on his uniforms each frame (uPhase, uGlow, uGone, uEnter, uIgnite, uKindle, uEyeCue) and the feel bus.
//
//   createAura(body, model) -> { step(dt, wind), cue(name), reset(), state }   (null without the painted fissures, or ?aura=0)
//
// What it adds:
//   on him (his own shader, patched here: king-body.js `material` is not touched)
//     the painted fissures (R) run with heat that flows up them; the forearm's rings (G) crawl with coals at rest and
//     go molten, ember-edged, as they kindle (only ever adding to the warning); the halo's corona flickers as flame;
//     the second eye (B) flickers once he is serious.
//     the hems (the cloth painted R): char, with a thin front of coals creeping through it, most of it dark (CRITIQUE-2
//     §7: a hem at rest is char with a few coals, lit on release); it eats a little further in as he moves and strikes.
//     dying (uGone), his cloth goes to ash first, the hems first of all, the mask last.
//   about him (one draw: points, premultiplied, the picture's alpha left alone)
//     embers peeling off the hems and the fire line, drifting up and back; grey ash off his cloth (more as he dashes);
//     a tongue of flame and a thread of smoke at the snapped horn; embers kicked up where a foot comes down (the
//     scorched prints are king-world.js's own); sparks along his hands in a blow's active frames, never in its
//     wind-up (a tell shown and not yet due holds them back); a surge when he turns serious; ash as he goes.
//
// Rules kept (DESIGN.md v2, CRITIQUE-2.md, feel/): at rest corona > eye > fire line > hems; a warning lit (kindle, or
// the eye's cue) dims all of this by three quarters, so the forearm is the brightest thing on him; no purple; no
// outline round a hem; one circle; nothing flashes over a warning (the serious surge waits for it to go out). The heat
// shimmer over him is page.js `heatHaze`, already fed by king-world.js: not made twice.
//
// Cost: one extra draw of at most 360 points (fewer at medium and low quality), simulated on the CPU into buffers made
// once; no allocation a frame. Stepped by his clock: stopped time (dt 0, or no step) freezes all of it.
import * as THREE from 'three';
import { feelBus } from './feel/bus.js';

const MAX = 360;
const QUALITY = { high: 1, medium: 0.6, low: 0.35 };
// particle kinds
const EMBER = 0, ASH = 1, SMOKE = 2, FLAME = 3;

// ---------------------------------------------------------------------------------------------- his own shader, patched
const DECL = /* glsl */ `uniform float uAuraT; uniform float uAuraHeat; uniform float uAuraIgn; uniform float uAuraP2; varying float vHem;\n`;
// (dying: cloth first, its hems first of all, the mask last; the bias gone again by the end, so all of him goes)
const GONE = /* glsl */ `
  float auraCl = step(0.5, kind) * step(kind, 1.5);
  float auraGoneB = uGone > 0.0 ? (auraCl * (0.3 + 0.32 * (1.0 - smoothstep(0.0, 0.25, vHem))) - 0.14 * step(5.5, kind) * step(kind, 6.5) - 0.06 * (1.0 - auraCl)) * smoothstep(0.0, 0.12, uGone) * (1.0 - smoothstep(0.7, 1.0, uGone)) : 0.0;
  float gone = uGone * 1.3 + auraGoneB - (`;
const BURN = /* glsl */ `
  {
    // (a warning lit: all of this down by three quarters, so the arm is the brightest thing on him)
    float auraWarn = clamp(max(uKindle, uEyeCue * 0.8), 0.0, 1.0), auraDim = 1.0 - 0.75 * auraWarn, aH = uAuraHeat, aT = uAuraT;
    float aCl = step(0.5, kind) * step(kind, 1.5);
    // the fire under his skin: heat flowing up the painted lines, in slow pulses
    float fl1 = aNoise3(vRest * vec3(14.0, 7.0, 14.0) + vec3(0.0, -aT * 0.55, 0.0));
    float fl2 = aNoise3(vRest * vec3(31.0, 17.0, 31.0) + vec3(0.0, -aT * 1.1, 0.0) + 5.0);
    float flow = smoothstep(0.38, 0.92, fl1 * 0.62 + fl2 * 0.48);
    float pulse = 0.82 + 0.18 * sin(aT * 1.3 + vRest.y * 3.0);
    glow += mix(ember, vec3(1.0, 0.6, 0.2), flow) * vFis.r * (1.0 - aCl) * (0.12 + 0.55 * flow) * pulse * aH * auraDim * heat * 0.5;
    // the forearm's rings: a crawl of coals at rest (no more than a coal); molten and ember-edged as they kindle, only
    // ever adding to the warning
    glow += ember * vFis.g * smoothstep(0.6, 0.9, fl1) * 0.1 * aH * (1.0 - uKindle);
    glow += vec3(1.0, 0.42, 0.12) * vFis.g * uKindle * (0.35 + 0.9 * flow) * heat * 0.6;
    // the second eye, once he is serious: it flickers as a coal does
    glow += vec3(1.0, 0.45, 0.08) * vFis.b * uAuraP2 * (0.4 + 0.8 * flow) * auraDim;
    if (aCl > 0.5) {
      // the hems: the flat glow the painted hem had is taken back (the same sum king-body.js added), and in its place
      // char, with a thin front of coals creeping where the char meets the cloth, most of it dark
      glow -= ember * vFis.r * heat * (0.85 + 0.15 * sin(uNow * 2.3 + n3 * 9.0 + vRest.y * 7.0));
      float d = vHem;
      float nF = aNoise3(vRest * vec3(6.0, 2.5, 6.0) + vec3(0.0, aT * 0.07, aT * 0.05));
      float nC = aNoise3(vRest * vec3(11.0, 5.0, 11.0) + vec3(aT * 0.11, aT * 0.21, 0.0) + 3.0);
      float reach = (0.016 + 0.05 * nF) * (0.8 + 0.5 * uAuraIgn) * (1.0 + 0.45 * uAuraP2);
      float charK = 1.0 - smoothstep(reach * 0.6, reach * 1.6 + 0.012, d);
      c = mix(c, vec3(0.03, 0.022, 0.02) * (0.6 + 0.4 * n2), charK * 0.85);
      float band = exp(-pow((d - reach) / (0.006 + 0.005 * uAuraIgn), 2.0));
      float coal = smoothstep(0.64 - 0.16 * uAuraIgn - 0.07 * uAuraP2, 0.8, nC);
      float flick = 0.7 + 0.3 * aNoise3(vRest * 40.0 + vec3(0.0, aT * 1.7, 0.0));
      glow += mix(vec3(0.75, 0.12, 0.02), ember, coal) * band * coal * flick * (0.8 + 1.4 * uAuraIgn) * aH * auraDim;
      glow += vec3(0.6, 0.1, 0.02) * charK * smoothstep(0.72, 0.95, aNoise3(vRest * 60.0 + vec3(0.0, aT * 0.4, 0.0))) * 0.45 * aH * auraDim;
      // (burned through where it has burned longest: a few small holes, never a cut outline)
      if (d < reach * 0.3 && nC > 0.68 - 0.06 * uAuraIgn) discard;
    }
    if (kind > 7.5 && kind < 8.5) {
      // the corona: a slow flicker of flame in it, warm, not a white line
      float fc = aNoise3(vRest * 16.0 + vec3(0.0, -aT * 0.8, aT * 0.25));
      glow *= 0.8 + 0.4 * fc;
      glow += mix(vec3(0.9, 0.22, 0.03), vec3(1.0, 0.5, 0.12), fc) * smoothstep(0.5, 0.85, fc) * 0.45 * aH * (1.0 - 0.6 * uKindle);
    }
  }
`;

function patch(mat, U) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (s, r) {
    was.call(this, s, r);
    Object.assign(s.uniforms, U);
    const vs = s.vertexShader.replace('vFis = aFis;', 'vFis = aFis; vHem = aHem;');
    const fsGone = s.fragmentShader.replace('float gone = uGone * 1.3 - (', GONE);
    const fs = fsGone.replace('  c *= mix(mix(vec3(0.6, 0.57, 0.58)', BURN + '  c *= mix(mix(vec3(0.6, 0.57, 0.58)');
    // (if king-body.js's shader has moved on from what this looks for, he is drawn as he was, and it says so)
    if (vs === s.vertexShader || fsGone === s.fragmentShader || fs === fsGone) { console.warn('[aura] his shader has changed: drawn without the aura'); return; }
    s.vertexShader = 'attribute float aHem; varying float vHem;\n' + vs;
    s.fragmentShader = DECL + fs;
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '-aura';
  mat.needsUpdate = true;
}

// ---------------------------------------------------------------------------------------------- where on him things burn
/** Distance (units, along the cloth) from the painted hem; the pools particles are let go from, as he stood. */
function survey(geo, model) {
  const P = geo.attributes.position, I = geo.attributes.aInfo, F = geo.attributes.aFis, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight;
  const n = P.count, idx = geo.index.array;
  const hem = new Float32Array(n).fill(9);
  const names = [];
  for (const [k, v] of Object.entries(model.index)) if (k !== 'Root' && names[v] === undefined) names[v] = k;
  const kindOf = (i) => I.getX(i);
  const isCloth = (i) => { const k = kindOf(i); return k > 0.5 && k < 1.5; };
  // (welded: the same point split for its normals is one)
  const weld = new Map(), wid = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P.getX(i) * 1000)},${Math.round(P.getY(i) * 1000)},${Math.round(P.getZ(i) * 1000)}`;
    let w = weld.get(k); if (w === undefined) { w = weld.size; weld.set(k, w); } wid[i] = w;
  }
  const nw = weld.size, wx = new Float32Array(nw * 3), seed = new Uint8Array(nw), cloth = new Uint8Array(nw);
  for (let i = 0; i < n; i++) { const w = wid[i]; wx[w * 3] = P.getX(i); wx[w * 3 + 1] = P.getY(i); wx[w * 3 + 2] = P.getZ(i); if (isCloth(i)) { cloth[w] = 1; if (F && F.getX(i) > 0.45) seed[w] = 1; } }
  // (the cloth's edges, as a graph on the welded points)
  const adj = Array.from({ length: nw }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    const a = wid[idx[t]], b = wid[idx[t + 1]], c = wid[idx[t + 2]];
    if (!cloth[a] || !cloth[b] || !cloth[c]) continue;
    adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b);
  }
  // (from every painted point of hem, outward along the cloth, as far as 0.3 units: Dijkstra, a plain binary heap)
  const dist = new Float32Array(nw).fill(9), heap = [], push = (w, d) => { heap.push([d, w]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (let w = 0; w < nw; w++) if (seed[w]) { dist[w] = 0; push(w, 0); }
  while (heap.length) {
    const [d, w] = pop(); if (d > dist[w] || d > 0.3) continue;
    for (const v of adj[w]) {
      const nd = d + Math.hypot(wx[v * 3] - wx[w * 3], wx[v * 3 + 1] - wx[w * 3 + 1], wx[v * 3 + 2] - wx[w * 3 + 2]);
      if (nd < dist[v]) { dist[v] = nd; push(v, nd); }
    }
  }
  for (let i = 0; i < n; i++) if (isCloth(i)) hem[i] = dist[wid[i]];
  // the pools: points of him as he stood, each with the bone that carries it
  const boneOf = (i) => { let b = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; b = J.getComponent(i, k); } } return names[b] ?? 'Hips'; };
  const take = (test, most) => {
    const all = []; for (let i = 0; i < n; i++) if (test(i)) all.push(i);
    const out = [], step = Math.max(1, all.length / most);
    for (let k = 0; k < all.length && out.length < most; k += step) { const i = all[Math.floor(k)]; out.push({ bone: boneOf(i), p: new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)) }); }
    return out;
  };
  const pools = {
    hem: take((i) => isCloth(i) && hem[i] < 0.03, 128),
    cloth: take((i) => isCloth(i) && P.getY(i) < 1.05, 128),
    fire: take((i) => kindOf(i) < 0.5 && F && F.getX(i) > 0.3, 64),
    all: take((i) => kindOf(i) < 6.5, 160),
  };
  // the snapped horn's break: the painted points of horn high on his head
  const hb = take((i) => { const k = kindOf(i); return k > 2.5 && k < 3.5 && F && F.getX(i) > 0.2 && P.getY(i) > 1.9; }, 16);
  let horn = null;
  if (hb.length) { const p = hb.reduce((a, x) => a.add(x.p), new THREE.Vector3()).divideScalar(hb.length); horn = { bone: hb[0].bone, p }; }
  return { hem, pools, horn };
}

// ---------------------------------------------------------------------------------------------- the points about him
function makePoints(U, shown) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3), a = new Float32Array(MAX * 4), b = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aA', new THREE.BufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aB', new THREE.BufferAttribute(b, 1).setUsage(THREE.DynamicDrawUsage));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    // (premultiplied: embers and flame add, ash and smoke cover; the picture's alpha, the feel director's mask, left alone)
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: U.uAuraT, uPx: { value: 500 } },
    vertexShader: /* glsl */ `
      attribute vec4 aA; attribute float aB; varying vec4 vA; varying float vB; uniform float uPx;
      // aA: x kind (0 ember, 1 ash, 2 smoke, 3 flame), y age 0..1, z size (m), w seed; aB how bright (or thick)
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aB > 0.0 ? clamp(aA.z * uPx / max(-mv.z, 0.2), 1.5, 256.0) : 0.0;
        vA = aA; vB = aB;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vA; varying float vB; uniform float uT;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      vec3 fireCol(float k) {
        vec3 c = mix(vec3(0.55, 0.04, 0.0), vec3(1.0, 0.26, 0.03), smoothstep(0.0, 0.35, k));
        c = mix(c, vec3(1.0, 0.6, 0.14), smoothstep(0.3, 0.7, k));
        return mix(c, vec3(1.0, 0.86, 0.55), smoothstep(0.7, 1.0, k)) * (1.0 + 1.2 * k * k);
      }
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;
        float kind = vA.x, age = vA.y, sd = vA.w, r = length(p);
        if (kind < 0.5) {
          // an ember: a hot point cooling to red as it rises, twinkling
          float core = exp(-r * r * 18.0), glo = exp(-r * r * 3.5) * 0.45;
          float tw = 0.7 + 0.3 * sin(uT * 23.0 + sd * 61.0);
          vec3 c = fireCol(clamp(1.0 - age * 1.1, 0.0, 1.0) * 0.85) * (core * 1.4 + glo) * vB * tw * (1.0 - smoothstep(0.7, 1.0, age));
          gl_FragColor = vec4(c, 0.0);
        } else if (kind < 1.5) {
          // a flake of ash: a torn grey scrap turning as it falls, its edge still a coal when it is new
          float an = sd * 6.28 + uT * (sd - 0.5) * 5.0; float ca = cos(an), sa = sin(an);
          vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
          float sh = max(abs(q.x) * 0.9, abs(q.y) * 1.9) + (vn(q * 3.0 + sd * 17.0) - 0.5) * 0.35;
          float k = 1.0 - smoothstep(0.38, 0.5, sh);
          float edge = (1.0 - smoothstep(0.25, 0.5, abs(sh - 0.36))) * pow(max(1.0 - age * 2.2, 0.0), 2.0);
          float al = k * vB * 0.85 * (1.0 - smoothstep(0.75, 1.0, age));
          gl_FragColor = vec4(vec3(0.14, 0.125, 0.115) * al + vec3(1.0, 0.3, 0.05) * edge * k * vB * 1.2, al);
        } else if (kind < 2.5) {
          // smoke: soft, thin, dark, broken
          float n = vn(p * 2.2 + vec2(sd * 9.0, -uT * 0.6)) * 0.6 + vn(p * 4.7 + vec2(-uT * 0.9, sd * 5.0)) * 0.4;
          float al = (1.0 - smoothstep(0.15, 1.0, r)) * smoothstep(0.25, 0.75, n) * vB * smoothstep(0.0, 0.12, age) * (1.0 - age);
          gl_FragColor = vec4(vec3(0.085, 0.075, 0.07) * al, al);
        } else {
          // a tongue of flame (the broken horn's, held; or one licking up off a hem, brief): narrow, licking upward,
          // ragged at its tip; orange, its heart only yellow (one white shape on him: the mask)
          float env = age > 0.0 ? sin(3.14159 * clamp(age, 0.0, 1.0)) : 1.0;
          vec2 q = p; q.y += 0.55;
          float up = clamp(q.y / 1.45, 0.0, 1.0);
          float wob = (vn(vec2(q.y * 2.5 - uT * 3.1, sd * 7.0)) - 0.5) * 0.35 * up;
          float w = 0.32 * (1.0 - up) * (0.6 + 0.4 * (1.0 - up)) + 0.02;
          float body = 1.0 - smoothstep(w * 0.4, w, abs(q.x - wob));
          float tear = vn(vec2(q.x * 6.0, q.y * 4.0 - uT * 4.5) + sd * 3.0);
          float k = body * smoothstep(-0.05, 0.12, q.y) * (1.0 - smoothstep(0.55, 1.0, up + (tear - 0.5) * 0.4));
          k *= env;
          gl_FragColor = vec4(fireCol(k * (1.0 - up * 0.55) * 0.78) * k * vB, 0.0);
        }
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.renderOrder = 7; pts.matrixAutoUpdate = false; pts.visible = false;
  pts.name = 'king-aura';
  const sz = new THREE.Vector2();
  pts.onBeforeRender = (renderer, scene, camera) => {
    // (he is hidden, or gone, and not stepped since: nothing of his drawn)
    if (!shown()) { geo.setDrawRange(0, 0); return; }
    const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(sz).y;
    mat.uniforms.uPx.value = h * camera.projectionMatrix.elements[5] * 0.5;
  };
  return { pts, geo, pos, a, b };
}

// ---------------------------------------------------------------------------------------------- the aura
export function createAura(body, model) {
  const mesh = body.mesh, geo = mesh.geometry, own = body.own;
  if (!geo.attributes.aFis || !geo.index) return null;
  // (?aura=0: without it, to compare)
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('aura') === '0') return null;
  const U = { uAuraT: { value: 0 }, uAuraHeat: { value: 1 }, uAuraIgn: { value: 0 }, uAuraP2: { value: 0 } };
  const S = survey(geo, model);
  geo.setAttribute('aHem', new THREE.BufferAttribute(S.hem, 1));
  patch(mesh.material, U);
  const D = makePoints(U, () => body.root.visible), { pts } = D;

  // the particles, packed: [0, n) live
  const px = new Float32Array(MAX * 3), pv = new Float32Array(MAX * 3), age = new Float32Array(MAX), life = new Float32Array(MAX);
  const kind = new Uint8Array(MAX), s0 = new Float32Array(MAX), s1 = new Float32Array(MAX), sd = new Float32Array(MAX), br = new Float32Array(MAX);
  let n = 0, cap = MAX - 1;
  const st = {
    t: 0, q: 1, qAt: -99, heat: 1, p2: 0, ign: 0, surge: 0, surgeOwed: false, phaseWas: 0,
    acc: new Float32Array(10), rootWas: new THREE.Vector3(), v: new THREE.Vector3(), speed: 0, fresh: true,
    tellUntil: -99, activeUntil: -99, hands: [new THREE.Vector3(), new THREE.Vector3()], handsOk: false,
    feet: [{ up: false, h0: 0.13 }, { up: false, h0: 0.13 }], goneWas: 0,
  };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), fwd = new THREE.Vector3(), root = new THREE.Vector3();
  const rnd = (k = 1) => (Math.random() * 2 - 1) * k;
  const hornPool = S.horn ? [S.horn] : null;
  // (how each is let go: life s, size m, growth over its life, brightness, lift, carried back, scatter)
  const O = {
    hem: { life: 2.0, size: 0.05, bright: 1.15, up: 0.75 },
    lick: { life: 0.5, size: 0.17, bright: 0.6, up: 0.55, back: 0.15, spread: 0.1 },
    fire: { life: 1.5, size: 0.045, bright: 1.0, up: 0.9, back: 0.2 },
    ash: { life: 2.8, size: 0.055, bright: 1, up: 0.35, back: 0.6, spread: 0.4 },
    smoke: { life: 1.7, size: 0.12, grow: 3.2, bright: 0.8, up: 0.55, back: 0.25, spread: 0.08 },
    hornE: { life: 0.9, size: 0.03, bright: 1.3, up: 1.1, back: 0.1, spread: 0.15 },
    goneA: { life: 2.4, size: 0.06, bright: 1, up: 0.8, back: 0.3, spread: 0.5 },
    goneE: { life: 1.6, size: 0.04, bright: 1.4, up: 1.1, spread: 0.4 },
  };

  function spawn(k, x, y, z, vx, vy, vz, lf, a0, a1, bright) {
    if (n >= cap) return;
    const i = n++;
    px[i * 3] = x; px[i * 3 + 1] = y; px[i * 3 + 2] = z; pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz;
    age[i] = 0; life[i] = lf; kind[i] = k; s0[i] = a0; s1[i] = a1; sd[i] = Math.random(); br[i] = bright;
  }
  function kill(i) {
    const j = --n; if (i === j) return;
    px[i * 3] = px[j * 3]; px[i * 3 + 1] = px[j * 3 + 1]; px[i * 3 + 2] = px[j * 3 + 2];
    pv[i * 3] = pv[j * 3]; pv[i * 3 + 1] = pv[j * 3 + 1]; pv[i * 3 + 2] = pv[j * 3 + 2];
    age[i] = age[j]; life[i] = life[j]; kind[i] = kind[j]; s0[i] = s0[j]; s1[i] = s1[j]; sd[i] = sd[j]; br[i] = br[j];
  }
  const from = (pool, out) => { const e = pool[Math.floor(Math.random() * pool.length)]; return body.on(e.bone, e.p, out); };
  /** `rate` a second of kind `k` from `pool`, carried off up and back. */
  function emit(slot, rate, dt, pool, k, o, bright = 1) {
    if (!pool?.length || rate <= 0) return;
    st.acc[slot] += rate * dt;
    while (st.acc[slot] >= 1) {
      st.acc[slot] -= 1;
      from(pool, _a);
      const back = o.back ?? 0.35, up = o.up ?? 0.7;
      spawn(k, _a.x, _a.y, _a.z, -fwd.x * back + rnd(o.spread ?? 0.25) + st.v.x * 0.3, up * (0.6 + Math.random() * 0.8), -fwd.z * back + rnd(o.spread ?? 0.25) + st.v.z * 0.3,
        o.life * (0.7 + Math.random() * 0.6), o.size * (0.7 + Math.random() * 0.6), o.grow ?? 1, o.bright * bright * (0.7 + Math.random() * 0.5));
    }
  }

  // which quality the page is at: its grade, as main.js keeps it (Settings, ?q=, or what it found for itself)
  function quality() {
    let name = 'high';
    try {
      if (body.thrift?.()) name = 'low';
      else if (typeof location !== 'undefined') {
        const q = new URLSearchParams(location.search).get('q');
        const kept = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem('small-magic.settings') ?? '{}').quality : null;
        name = QUALITY[q] ? q : QUALITY[kept] ? kept : (typeof localStorage !== 'undefined' && QUALITY[localStorage.getItem('small-magic.grade')]) ? localStorage.getItem('small-magic.grade') : 'high';
      }
    } catch { /* kept nowhere */ }
    return QUALITY[name] ?? 1;
  }

  // a tell shown (the feel bus): until it is due, his hands leave no sparks; for a moment after, they do
  const near = (p) => p && Number.isFinite(p.x) && Math.hypot(p.x - root.x, p.z - root.z) < 40;
  const offs = [
    feelBus.on('tell', (e) => { if (!near(e.at)) return; const eta = Number.isFinite(e.eta) ? e.eta : 0.5; st.tellUntil = Math.max(st.tellUntil, st.t + eta); st.activeUntil = Math.max(st.activeUntil, st.t + eta + 0.3); }),
    feelBus.on('heavyWindup', (e) => { if (!near(e.foe)) return; const eta = Number.isFinite(e.eta) ? e.eta : 0.3; st.tellUntil = Math.max(st.tellUntil, st.t + eta); st.activeUntil = Math.max(st.activeUntil, st.t + eta + 0.3); }),
  ];

  function clear() { n = 0; st.acc.fill(0); st.fresh = true; st.ign = 0; st.surge = 0; st.surgeOwed = false; st.tellUntil = st.activeUntil = -99; st.handsOk = false; D.geo.setDrawRange(0, 0); }

  const api = {
    step(dt, wind) {
      const shown = body.root.visible && body.root.parent;
      if (shown && pts.parent !== body.root.parent) body.root.parent.add(pts);
      pts.visible = !!shown;
      if (!shown) { if (n) clear(); return; }
      body.root.getWorldPosition(root);
      if (st.fresh || root.distanceTo(st.rootWas) > 4) { st.rootWas.copy(root); st.v.set(0, 0, 0); st.fresh = false; st.handsOk = false; }
      if (!(dt > 0)) return;   // (stopped: all of it held as it is)
      st.t += dt; U.uAuraT.value = st.t;
      if (st.t - st.qAt > 2) { st.qAt = st.t; st.q = quality(); cap = Math.round(MAX * st.q) - 1; }
      st.v.subVectors(root, st.rootWas).divideScalar(dt); st.rootWas.copy(root);
      st.speed += (Math.hypot(st.v.x, st.v.z) - st.speed) * (1 - Math.exp(-dt * 10));
      body.root.getWorldDirection(fwd);
      const gone = own.uGone.value, lit = Math.min(own.uIgnite.value, own.uEnter.value) * (1 - gone);
      const warn = Math.min(1, Math.max(own.uKindle.value, own.uEyeCue.value * 0.8)), dim = 1 - 0.75 * warn;
      // his phase: serious, everything half as hot again; the turn itself a surge of the hems and a burst of embers,
      // put off while a warning is lit (nothing flashes over a warning)
      const ph = own.uPhase?.value ?? 0;
      if (ph > 0.5 && st.phaseWas <= 0.5) st.surgeOwed = true;
      if (ph < 0.5) st.surgeOwed = false;
      st.phaseWas = ph;
      if (st.surgeOwed && warn < 0.2 && lit > 0.5) { st.surgeOwed = false; st.surge = 1; }
      st.p2 += (ph - st.p2) * (1 - Math.exp(-dt * 1.5));
      st.heat = 1 + 0.5 * st.p2 + Math.max(0, own.uGlow.value - 0.55) * 0.4;
      // his hands: sparks along them in a blow's active frames; none while a tell is not yet due, or a warning lit
      let swing = 0;
      for (let h = 0; h < 2; h++) {
        body.at(h ? 'LHandEnd' : 'RHandEnd', _b);
        const v = st.handsOk ? _c.subVectors(_b, st.hands[h]).length() / dt : 0;
        const relV = st.handsOk ? Math.max(0, v - st.speed * 0.8) : 0;
        const pending = st.t < st.tellUntil - 0.04, active = st.t <= st.activeUntil && !pending;
        const k = pending || warn > 0.25 ? 0 : active ? Math.min(1, relV / 6) : Math.min(1, Math.max(0, relV - 8) / 6);
        swing = Math.max(swing, k);
        if (k > 0.05 && lit > 0.3) {
          st.acc[8 + h] += 70 * k * st.q * dt;
          while (st.acc[8 + h] >= 1) {
            st.acc[8 + h] -= 1;
            const u = Math.random(); _a.lerpVectors(st.hands[h], _b, u);
            spawn(EMBER, _a.x + rnd(0.04), _a.y + rnd(0.04), _a.z + rnd(0.04), _c.x / dt * 0.12 + rnd(0.6), _c.y / dt * 0.12 + 0.3 + rnd(0.5), _c.z / dt * 0.12 + rnd(0.6), 0.35 + Math.random() * 0.35, 0.05, 1, 1.8 * st.heat);
          }
        }
        st.hands[h].copy(_b);
      }
      st.handsOk = true;
      // the hems catch as he moves and as he strikes; the surge when he turns
      st.surge = Math.max(0, st.surge - dt / 1.8);
      const ignTo = Math.min(1, Math.max(Math.min(1, st.speed / 7), swing, st.surge));
      st.ign += (ignTo - st.ign) * (1 - Math.exp(-dt * (ignTo > st.ign ? 6 : 1.2)));
      U.uAuraHeat.value = st.heat; U.uAuraIgn.value = st.ign * dim; U.uAuraP2.value = st.p2;
      // what he lets go of: embers off the hems and the fire line, ash off his cloth (more as he dashes), smoke and a
      // tongue of flame at the horn
      const Q = st.q * lit, hot = st.heat * dim, dash = Math.min(1, Math.max(0, st.speed - 3.5) / 5);
      const wx = wind?.x ?? 0, wz = wind?.z ?? 0;
      emit(0, (18 + 18 * st.ign + 40 * st.surge) * st.heat * Q * dim, dt, S.pools.hem, EMBER, O.hem, hot);
      emit(1, (5 + 10 * st.surge) * st.heat * Q * dim, dt, S.pools.fire, EMBER, O.fire, hot);
      emit(2, (4 + 40 * dash + 6 * st.ign) * Q, dt, S.pools.cloth, ASH, O.ash);
      // (flames licking up off the hems: a few at rest, more as he moves and strikes, more again once serious)
      emit(6, (3 + 9 * st.ign + 6 * st.p2 + 24 * st.surge) * Q * dim, dt, S.pools.hem, FLAME, O.lick, hot);
      if (hornPool) {
        emit(3, 7 * Q, dt, hornPool, SMOKE, O.smoke);
        emit(4, (2 + 3 * st.p2) * Q * dim, dt, hornPool, EMBER, O.hornE, hot);
      }
      // going: he burns away, ash and embers off all of him
      if (gone > 0.01 && gone < 0.98) {
        emit(5, 150 * st.q, dt, S.pools.all, ASH, O.goneA);
        emit(0, 90 * st.q, dt, S.pools.all, EMBER, O.goneE);
      }
      st.goneWas = gone;
      // his footfalls: a kick of embers and ash where a foot comes down hard enough (the burnt print is king-world.js's)
      for (let f = 0; f < 2; f++) {
        body.at(f ? 'RFoot' : 'LFoot', _b);
        const g = body.groundAt ? body.groundAt(_b.x, _b.z) : root.y, h = _b.y - g, F = st.feet[f];
        F.h0 = Math.min(F.h0 + dt * 0.02, Math.max(h, 0.02));
        if (h > F.h0 + 0.14) F.up = true;
        else if (F.up && h < F.h0 + 0.04) {
          F.up = false;
          if (lit > 0.4) for (let k = 0; k < Math.round((5 + 4 * st.p2) * st.q); k++) spawn(k % 3 === 2 ? ASH : EMBER, _b.x + rnd(0.18), g + 0.04, _b.z + rnd(0.18), rnd(0.9), 0.5 + Math.random() * 0.9, rnd(0.9), 0.5 + Math.random() * 0.5, k % 3 === 2 ? 0.04 : 0.03, 1, 1.2 * hot);
        }
      }
      // ---- the sim: embers rise and cool, ash flutters down slow, smoke climbs and spreads; all drift on the wind
      const dragE = Math.exp(-dt * 1.3), dragA = Math.exp(-dt * 2.2), dragS = Math.exp(-dt * 1.6);
      for (let i = 0; i < n; i++) {
        age[i] += dt / life[i];
        if (age[i] >= 1) { kill(i); i--; continue; }
        const k = kind[i], o = i * 3, w = st.t * 2.1 + sd[i] * 40;
        if (k === EMBER) { pv[o] = pv[o] * dragE + (Math.sin(w) * 0.9 + wx * 0.4) * dt; pv[o + 1] = pv[o + 1] * dragE + 1.1 * dt; pv[o + 2] = pv[o + 2] * dragE + (Math.cos(w * 1.3) * 0.9 + wz * 0.4) * dt; }
        else if (k === ASH) { pv[o] = pv[o] * dragA + (Math.sin(w * 1.7) * 1.4 + wx * 0.6) * dt; pv[o + 1] = pv[o + 1] * dragA + (0.35 - 0.6 * age[i]) * dt; pv[o + 2] = pv[o + 2] * dragA + (Math.cos(w * 1.1) * 1.4 + wz * 0.6) * dt; }
        else { pv[o] = pv[o] * dragS + wx * 0.5 * dt; pv[o + 1] = pv[o + 1] * dragS + 0.5 * dt; pv[o + 2] = pv[o + 2] * dragS + wz * 0.5 * dt; }
        px[o] += pv[o] * dt; px[o + 1] += pv[o + 1] * dt; px[o + 2] += pv[o + 2] * dt;
      }
      // ---- written out: the flame first (if he has a horn to burn), then the rest
      const P = D.pos, A = D.a, B = D.b;
      let m = 0;
      if (S.horn && lit > 0.05) {
        body.on(S.horn.bone, S.horn.p, _a);
        P[0] = _a.x; P[1] = _a.y + 0.11; P[2] = _a.z;
        A[0] = FLAME; A[1] = 0; A[2] = 0.25 * (1 + 0.32 * st.p2); A[3] = 0.37; B[0] = lit * (0.62 + 0.4 * st.p2) * (1 - 0.6 * warn);
        m = 1;
      }
      for (let i = 0; i < n; i++, m++) {
        const k = kind[i], a = age[i];
        P[m * 3] = px[i * 3]; P[m * 3 + 1] = px[i * 3 + 1]; P[m * 3 + 2] = px[i * 3 + 2];
        A[m * 4] = k; A[m * 4 + 1] = a; A[m * 4 + 2] = s0[i] * (1 + (s1[i] - 1) * a); A[m * 4 + 3] = sd[i];
        B[m] = k === EMBER ? br[i] * dim : br[i];
      }
      const g2 = D.geo;
      g2.attributes.position.needsUpdate = true; g2.attributes.aA.needsUpdate = true; g2.attributes.aB.needsUpdate = true;
      g2.attributes.position.clearUpdateRanges(); g2.attributes.position.addUpdateRange(0, m * 3);
      g2.attributes.aA.clearUpdateRanges(); g2.attributes.aA.addUpdateRange(0, m * 4);
      g2.attributes.aB.clearUpdateRanges(); g2.attributes.aB.addUpdateRange(0, m);
      g2.setDrawRange(0, m);
    },
    /** The Verdict's events (king-model.js passes them on): a blow landing is an active frame. */
    cue(name) {
      if (name === 'hit:verdict' || name === 'impact') { st.tellUntil = Math.min(st.tellUntil, st.t); st.activeUntil = Math.max(st.activeUntil, st.t + 0.3); }
      else if (name === 'end' || name === 'cancel') { st.tellUntil = st.activeUntil = -99; }
    },
    reset() { clear(); },
    dispose() { for (const off of offs) off(); pts.parent?.remove(pts); D.geo.dispose(); pts.material.dispose(); },
    get state() { return { live: n, cap: cap + 1, quality: st.q, heat: +st.heat.toFixed(2), ignite: +st.ign.toFixed(2), serious: +st.p2.toFixed(2), surge: +st.surge.toFixed(2), horn: !!S.horn, hem: S.pools.hem.length }; },
    points: pts,
  };
  return api;
}

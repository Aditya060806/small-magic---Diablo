// The air a dragon tears through, seen: as a thing is that comes down out of the sky. A hot cap of pressed air before
// its snout, white where it meets the air; behind that a cone of it drawn back along the way it came, its edge a hard
// bright line and its sides hard-edged lines racing back, each to its own length, gold and then red where they end.
// Nothing of it at a walk: it comes on with speed, and the faster the dragon goes the longer, brighter, whiter and
// thicker with lines it is, and at its fastest a second, wider cone stands outside the first and it shakes.
import * as THREE from 'three';

const Z = new THREE.Vector3(0, 0, 1), AROUND = 40, ALONG = 30;
/** How fast before any of it is seen, and how fast for all of it (m/s); how long it is at least and at most (m);
 *  how far before the snout its point is (m). */
const FROM = 34, FULL = 150, SHORT = 5, LONG = 36, LEAD = 1.8;

/** A sleeve about z: a ring of points at each of so many places along it (closer together toward its point), its
 *  shape left to the vertex shader. uv: how far round, how far back. */
function sleeve() {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= ALONG; j++) for (let i = 0; i <= AROUND; i++) { const a = (i / AROUND) * 6.2832; pos.push(Math.cos(a), Math.sin(a), 0); uv.push(i / AROUND, Math.pow(j / ALONG, 1.7)); }
  for (let j = 0; j < ALONG; j++) for (let i = 0; i < AROUND; i++) { const a = j * (AROUND + 1) + i, b = a + AROUND + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const VERT = /* glsl */ `
  uniform float uLen; uniform float uNose; uniform float uWide; uniform float uT; uniform float uK; uniform float uSeed;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  // (how wide it is so far back: round at its point as a bow wave is, then widening slowly; at speed it shakes)
  float wide(float s, float a) { return uNose * sqrt(min(1.0, s / 0.07) * 0.985 + 0.015) * (1.0 + uWide * s) * (1.0 + 0.07 * uK * uK * sin(a * 5.0 + s * 26.0 - uT * 31.0 + uSeed)); }
  void main() {
    vUv = uv; float s = uv.y, a = uv.x * 6.2832, r = wide(s, a), slope = (wide(s + 0.01, a) - r) / (0.01 * uLen);
    vec3 p = vec3(position.xy * r, -s * uLen);
    vN = normalize(mat3(modelMatrix) * vec3(position.xy, slope));
    vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG = /* glsl */ `
  uniform float uT; uniform float uK; uniform float uOn; uniform float uSeed; uniform float uLanes;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  float hash(float n) { return fract(sin(n * 127.1 + uSeed * 31.7) * 43758.5453); }
  void main() {
    float s = vUv.y, rim = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
    // its lines: so many lanes round it, the more of them lit the faster it goes; down each, one stroke after another
    // races back, hard-edged as a brush's, broad where it begins and drawn out to a point; and each lane ends where it will
    float lane = floor(vUv.x * uLanes), across = abs(fract(vUv.x * uLanes) - 0.5);
    float h1 = hash(lane), h2 = hash(lane * 1.73 + 3.1), h3 = hash(lane * 0.61 + 7.7);
    float lit = step(1.0 - (0.42 + 0.52 * uK), h1);
    float len = 0.45 + 0.42 * h2, q = fract(s * (1.1 + 2.4 * h2) - uT * (2.2 + 3.6 * h3) + h1 * 9.0) / len;
    float thick = (0.2 + 0.2 * h3 + 0.1 * uK) * pow(max(0.0, 1.0 - q), 0.55) * smoothstep(0.0, 0.07, q);
    float ends = step(s, 0.5 + 0.5 * h2) * step(s, 0.97);
    float stroke = lit * ends * step(q, 1.0) * step(across, thick), heart = step(across, thick * 0.45);
    // its edge against what is behind it: one hard line down each side, broken where it tears
    float edge = smoothstep(0.64, 0.7, rim) * step(0.22, fract(s * 2.3 - uT * 3.1 + 0.37 * uSeed)) * step(s, 0.9);
    // the cap of pressed air at its point, as fire: seen at its rim and hardly at all straight through; and its
    // hind edge not even but in tongues, each lane's licking back as far as it will, and flickering
    float lick = 0.07 + (0.1 + 0.16 * uK) * h3 * (0.6 + 0.4 * sin(uT * (9.0 + 14.0 * h1) + h2 * 40.0));
    float cap = step(s, lick) * (0.05 + 1.7 * pow(rim, 1.3));
    // painted, not lit: a stroke is white-gold down its heart and orange at its edges, redder the further back
    vec3 hot = mix(vec3(1.0, 0.97, 0.84), vec3(1.0, 0.86, 0.5), smoothstep(0.1, 0.7, s));
    vec3 warm = mix(vec3(1.0, 0.62, 0.14), vec3(0.96, 0.27, 0.05), smoothstep(0.15, 0.85, s));
    vec3 c = mix(warm, hot, heart); float a = stroke * (0.85 + 0.15 * heart);
    c = mix(c, warm, edge * (1.0 - stroke)); a = max(a, edge * 0.9 * (1.0 - s));
    // (the cap: orange where it is thin, white-hot at its rim)
    float capA = min(0.95, cap);
    c = mix(c, mix(vec3(1.0, 0.5, 0.1), vec3(1.0, 0.97, 0.85), smoothstep(0.35, 0.8, capA)), step(a, capA)); a = max(a, capA);
    a *= uOn;
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
  }`;

export function createSheaths({ scene, most = 24 }) {
  const geo = sleeve(), all = [];
  const cone = (seed, lanes) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uLen: { value: 10 }, uNose: { value: 2 }, uWide: { value: 1 }, uT: { value: seed * 3 }, uK: { value: 0 }, uOn: { value: 0 }, uSeed: { value: seed }, uLanes: { value: lanes } },
    }));
    m.frustumCulled = false; m.renderOrder = 5; return m;
  };
  const make = () => {
    const seed = 1 + all.length * 2.37, at = new THREE.Group(), inner = cone(seed, 38), outer = cone(seed + 0.5, 30);
    at.add(inner, outer); at.visible = false; scene.add(at);
    const s = { at, inner, outer, k: 0, want: 0, taken: false }; all.push(s); return s;
  };
  return {
    /** One for a dragon to wear (or nothing, when all are worn). */
    take() { let s = all.find((q) => !q.taken && q.k < 0.01); if (!s && all.length < most) s = make(); if (s) { s.taken = true; s.k = 0; s.want = 0; } return s ?? null; },
    /** Worn this frame: the snout at `p`, going `v` (a unit) so fast (m/s). */
    wear(s, p, v, speed) {
      s.want = THREE.MathUtils.smoothstep(speed, FROM, FULL);
      s.at.position.copy(p).addScaledVector(v, LEAD); s.at.quaternion.setFromUnitVectors(Z, v);
    },
    /** Taken off: it dies away where it is. */
    drop(s) { s.want = 0; s.taken = false; },
    /** How much of it there is on one (0 to 1), for whoever would light or sound by it. */
    update(dt) {
      for (const s of all) {
        // (it comes on at once, as a burst does, and falls away more slowly)
        s.k += (s.want - s.k) * Math.min(1, dt * (s.want > s.k ? 22 : s.taken ? 4.5 : 9));
        const k = s.k, on = k > 0.01; s.at.visible = on;
        if (!on) continue;
        const a = s.inner.material.uniforms, b = s.outer.material.uniforms, wild = THREE.MathUtils.smoothstep(k, 0.5, 1);
        a.uT.value += dt * (0.7 + 1.9 * k); b.uT.value += dt * (0.5 + 1.5 * k);
        a.uK.value = b.uK.value = k;
        a.uLen.value = SHORT + (LONG - SHORT) * k; a.uNose.value = 1.9 + 0.5 * k; a.uWide.value = 1.1 + 1.3 * k; a.uOn.value = Math.min(1, k * 2.6);
        // (the second, outside it: only when it is going very fast)
        s.outer.visible = wild > 0.01;
        b.uLen.value = (SHORT + (LONG - SHORT) * k) * 1.25; b.uNose.value = 3.1 + 0.9 * wild; b.uWide.value = 1.9; b.uOn.value = 0.9 * wild;
      }
    },
    clear() { for (const s of all) { s.k = 0; s.want = 0; s.taken = false; s.at.visible = false; } },
    get count() { return all.filter((s) => s.k > 0.01).length; },
  };
}

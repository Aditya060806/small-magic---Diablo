// What is seen in the domain (domain.js), whichever way the eye turns: worked out for each ray, not painted on anything.
//
// It is as the anime has it, and the pictures this was made from. A black hole, whole in the view, seen nearly face on: a
// dark with a thin burning edge; pale streaks winding into it; a gap; and round that a ring, sharp and white on its inner
// edge and going out through gold, a green grey and rose into blue, scored with fine lines; and past it, far out, one
// thin ring more. Everything behind it is bent about it. Through the dark run white rifts, paper white, their edges all
// rounded blots, with drops thrown off them; they lie at different depths, so that they slide over one another as the eye
// goes; and black blots are spattered over the light of the hole. Behind it all a band of blue cloud, drawn out in
// threads, and stars at three depths. And slow rings go out through it from the hole, that move what is seen through them.
//
//   uniforms: uT (its own clock), uEyeL (the eye, from the middle of the domain), uH (the way to the hole), uPx (a pixel, radians), tNz, tBlot, uFine
import * as THREE from 'three';

const N = 256;
/** Noise to be read as if it were in three dimensions (two slices at one look). */
function noiseTexture() {
  const a = new Uint8Array(N * N), d = new Uint8Array(N * N * 4);
  let s = 7;
  for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = s >>> 24; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = a[y * N + x]; d[o + 1] = a[((y - 239 + N * 2) % N) * N + ((x - 37 + N) % N)]; d[o + 2] = a[((y + 91) % N) * N + ((x + 53) % N)]; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/** How far a point is from the nearest blot: r, many of them, of all sizes, run together; g, a few drops apart. (0.5: on the edge; a whole unit is an eighth of the sheet.) */
function blotTexture() {
  const S = 512, f = [new Float32Array(S * S).fill(1), new Float32Array(S * S).fill(1)], d = new Uint8Array(S * S * 4);
  let s = 41; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const put = (k, x, y, r) => {
    const pad = 0.0625, n = Math.ceil((r + pad) * S), cx = Math.floor(x * S), cy = Math.floor(y * S);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const px = cx + i, py = cy + j, dd = Math.hypot((px + 0.5) / S - x, (py + 0.5) / S - y) - r, o = (((py % S) + S) % S) * S + (((px % S) + S) % S); if (dd < f[k][o]) f[k][o] = dd; }
  };
  for (let i = 0; i < 190; i++) put(0, R(), R(), 0.006 + 0.05 * R() ** 3);
  for (let i = 0; i < 60; i++) { const x = R(), y = R(), r = 0.006 + 0.03 * R() ** 2; put(1, x, y, r); const n = Math.floor(R() * 4); for (let k = 0; k < n; k++) { const a = R() * 6.283, dd = r * (0.9 + R()); put(1, x + Math.cos(a) * dd, y + Math.sin(a) * dd, r * (0.3 + 0.5 * R())); } }
  for (let i = 0; i < S * S; i++) { d[i * 4] = Math.max(0, Math.min(255, 127.5 + f[0][i] * 8 * 127.5)); d[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + f[1][i] * 8 * 127.5)); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export function createVoidSky() {
  return { uniforms: { uT: { value: 0 }, uEyeL: { value: new THREE.Vector3() }, uH: { value: new THREE.Vector3(0, 0.25, -1).normalize() }, uPx: { value: 0.0012 }, uFine: { value: 1 }, tNz: { value: noiseTexture() }, tBlot: { value: blotTexture() } } };
}

export const VOID = /* glsl */ `
uniform float uT; uniform vec3 uEyeL; uniform vec3 uH; uniform float uPx; uniform float uFine; uniform sampler2D tNz; uniform sampler2D tBlot;
float vn(vec3 x) { vec3 p = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 uv = (p.xy + vec2(37.0, 239.0) * p.z) + f.xy; vec2 rg = textureLod(tNz, (uv + 0.5) / 256.0, 0.0).yx; return mix(rg.x, rg.y, f.z); }
vec3 vHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vStars(vec3 d, float k, float rare, out vec3 id) {
  vec3 p = d * k, i = floor(p), f = fract(p) - 0.5; id = vHash(i);
  float r = length(f - (id - 0.5) * 0.55), sz = max(uPx * k * 0.75, 0.018 + 0.03 * id.z * id.z);
  return step(rare, id.x) * exp(-(r * r) / (sz * sz)) * min(1.0, (0.018 + 0.03 * id.z * id.z) / sz * 1.6);
}
// One rift: a band about a great circle, as wide as noise along it says, its edges blots. Says how far off it is (less than nothing: in it).
float vRift(vec3 d, vec3 n, vec3 u0, float seed, float wide, float reach) {
  float v0 = dot(d, n);
  if (abs(v0) > 0.62) return 1.0;
  vec3 w0 = cross(n, u0);
  float u = atan(dot(d, w0), dot(d, u0)), v = asin(clamp(v0, -1.0, 1.0));
  v += (vn(vec3(u * 1.7 + seed, seed * 3.1, uT * 0.013)) - 0.5) * 0.46 + (vn(vec3(u * 6.0, seed, 2.0)) - 0.5) * 0.09;
  float along = vn(vec3(u * 2.3 + seed * 5.0, 4.0, seed + uT * 0.02)), w = wide * (0.1 + 1.5 * along * along) * (1.0 - smoothstep(reach * 0.55, reach, abs(u)));
  if (abs(v) > w * 3.2 + 0.24) return abs(v) - w;
  vec2 q = vec2(u, v);
  float b1 = (textureLod(tBlot, q * 0.62 + vec2(seed, uT * 0.0015), 0.0).r - 0.5) * 2.0 / 8.0 / 0.62, b2 = (textureLod(tBlot, q * 1.55 + vec2(-seed * 2.0, seed), 0.0).r - 0.5) * 2.0 / 8.0 / 1.55;
  float drops = (textureLod(tBlot, q * 0.8 + vec2(seed * 3.0, -uT * 0.001), 0.0).g - 0.5) * 2.0 / 8.0 / 0.8;
  // (the further from the band, the smaller a blot: cut off square where it ends, half of one was a half moon)
  float out1 = max(abs(v) - w * 0.75, 0.0), out2 = max(abs(v) - w * 1.7, 0.0);
  float body = min(abs(v) - w * 0.5 + 0.012 * (vn(vec3(q * 21.0, seed)) - 0.5) + 0.03 * (1.0 - smoothstep(0.004, 0.017, w)), min(b1, b2) + out1 * 0.85 + 0.004 + 0.03 * (1.0 - smoothstep(0.002, 0.012, w)));
  return min(body, drops + out2 * 0.55 + 0.05 * (1.0 - smoothstep(0.0, 0.02, w)));
}
vec3 voidSky(vec3 rd) {
  vec3 toH = uH * 520.0 - uEyeL; float far = length(toH); vec3 h = toH / far;
  vec3 e1 = normalize(cross(vec3(0.12, 1.0, 0.0), h)), e2 = cross(h, e1);
  float ch = dot(rd, h), r = 99.0, a = 0.0; vec3 bd = rd;
  if (ch > 0.02) {
    vec2 q = vec2(dot(rd, e1), dot(rd, e2) * 1.05) / ch * (far / 520.0) / 0.15;
    r = length(q); a = atan(q.y, q.x);
    // (slow rings going out from it, and what is seen through them moved)
    float wv = r * 1.15 - uT * 0.55, wave = sin(wv) * exp(-r * 0.12) * 0.035;
    float k = 1.0 - 1.75 / max(r * r, 0.2) * smoothstep(11.0, 2.5, r) + wave;
    vec2 q2 = q * k * 0.15; bd = normalize(h + e1 * q2.x + e2 * q2.y / 1.05);
  }
  vec3 c = vec3(0.0016, 0.0022, 0.0062);
  // --- cloud: a band of it, drawn out in threads
  vec3 p = bd * 2.1 + vec3(0.0, 0.0, uT * 0.006);
  vec3 w = vec3(vn(p * 1.3 + 3.0), vn(p * 1.3 + 17.0), vn(p * 1.3 + 41.0)) - 0.5;
  float f = vn(p * 1.6 + w * 1.7) * 0.5 + vn(p * 3.7 + w * 2.4) * 0.3 + vn(p * 8.3 + w * 3.0) * 0.2;
  float lie = dot(bd, normalize(vec3(0.28, 0.9, 0.24))) + (w.x + w.y) * 0.34, band = exp(-lie * lie * 5.5);
  float thread = uFine > 0.5 ? pow(1.0 - abs(2.0 * vn(p * vec3(5.0, 9.0, 5.0) + w * 5.0) - 1.0), 7.0) : 0.0;
  float body = smoothstep(0.36, 0.82, f);
  c += band * body * mix(vec3(0.004, 0.011, 0.034), vec3(0.04, 0.075, 0.15), body * f) * 0.85;
  c += band * pow(thread, 2.0) * f * f * vec3(0.12, 0.2, 0.36) * 0.22;
  c += smoothstep(0.5, 0.9, vn(p * 1.1 + 80.0)) * vec3(0.011, 0.002, 0.022) * (0.35 + f);
  // --- stars
  vec3 id; float s = vStars(bd, 38.0, 0.86, id); c += s * mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.86, 0.72), id.y) * 2.3;
  s = vStars(normalize(bd + uEyeL * 0.0006), 84.0, 0.86, id); c += s * mix(vec3(0.6, 0.75, 1.0), vec3(1.0), id.y) * (0.6 + 0.7 * body * band) * (0.7 + 0.3 * sin(uT * (0.6 + 2.0 * id.z) + id.x * 40.0));
  if (uFine > 0.5) { s = vStars(bd.zxy, 190.0, 0.72, id); c += s * vec3(0.55, 0.66, 0.9) * (0.2 + 1.1 * band * body); }
  // --- the hole
  if (r < 16.0) {
    float lr = log(max(r, 0.05)), sp = a + 1.9 * lr, go = 1.5 / pow(max(r, 0.9), 1.5);
    // (it winds in faster the nearer it is: for ever, it would be wound up into rings; so it is let wind a while, and as it fades another is wound)
    float ph = fract(uT / 15.0), ph2 = fract(ph + 0.5), mixK = abs(ph - 0.5) * 2.0;
    vec3 cs = vec3(cos(sp + (ph - 0.5) * 6.0 * go), sin(sp + (ph - 0.5) * 6.0 * go), 0.0), cs2 = vec3(cos(sp + (ph2 - 0.5) * 6.0 * go + 2.0), sin(sp + (ph2 - 0.5) * 6.0 * go + 2.0), 0.0);
    // (what winds in: streaks, drawn out along the way they go)
    float st = mix(vn(vec3(cs.xy * 3.4, lr * 3.2)) * 0.6 + vn(vec3(cs.xy * 11.0, lr * 6.5 + 9.0)) * 0.4, vn(vec3(cs2.xy * 3.4, lr * 3.2 + 20.0)) * 0.6 + vn(vec3(cs2.xy * 11.0, lr * 6.5 + 31.0)) * 0.4, mixK);
    st = st * 0.8 + 0.2 * vn(vec3(cs.xy * 24.0, lr * 9.0 - 4.0));
    float inner = smoothstep(1.02, 1.22, r) * (1.0 - smoothstep(1.55, 2.0, r));
    c += inner * (pow(st, 2.6) * vec3(1.5, 1.62, 1.85) + 0.05 * vec3(0.4, 0.6, 1.0)) * 0.95;
    c += smoothstep(1.2, 2.0, r) * (1.0 - smoothstep(2.0, 2.06, r)) * vec3(0.02, 0.03, 0.06);
    // (the ring)
    float turn = vn(vec3(cos(a) * 1.6 + 5.0, sin(a) * 1.6, uT * 0.03)), gold = 0.5 + 0.5 * cos(a - 2.75);
    float edge = 2.05 + 0.02 * (vn(vec3(cos(a) * 5.0, sin(a) * 5.0, uT * 0.05)) - 0.5), o = r - edge;
    float lines = 0.8 + 0.2 * sin(r * 74.0 + 6.0 * vn(vec3(cs.xy * 2.0, r * 2.0))) + 0.25 * (vn(vec3(cs.xy * 3.0, r * 17.0)) - 0.5);
    float lead = smoothstep(-0.016, 0.012, o) * exp(-max(o, 0.0) * 13.0), wide = smoothstep(-0.02, 0.06, o) * exp(-max(o, 0.0) * 1.9);
    vec3 pal = mix(vec3(1.0, 0.8, 0.5), vec3(0.66, 0.86, 0.72), smoothstep(0.08, 0.5, o)); pal = mix(pal, vec3(0.94, 0.62, 0.55), smoothstep(0.2, 0.46, o) * (1.0 - smoothstep(0.46, 0.72, o)) * 0.8 * turn); pal = mix(pal, vec3(0.34, 0.52, 0.92), smoothstep(0.5, 1.25, o));
    pal = pal * pal * 1.1; pal = mix(vec3(0.5, 0.7, 1.0), pal, 0.35 + 0.65 * gold);
    float lum = 0.5 + 0.75 * turn;
    c += pal * wide * lines * lum * 1.1 + vec3(1.25, 1.2, 1.12) * lead * (0.75 + 0.75 * lum);
    c += vec3(0.06, 0.11, 0.26) * exp(-max(o, 0.0) * 0.85) * smoothstep(-0.05, 0.3, o) * 0.4 * (0.6 + 0.8 * f);
    { float o2 = (r - 3.25) / 0.022, o3 = (r - 3.1) / 0.16; c += vec3(0.4, 0.58, 1.0) * (exp(-o2 * o2) * 0.42 + exp(-o3 * o3) * 0.06) * (0.35 + 0.9 * turn); }
    // (black blots spattered over its light)
    if (r < 3.4) { vec2 bq = vec2(cos(a), sin(a)) * r; float bl = (textureLod(tBlot, bq * 0.17 + vec2(0.31, 0.12 + uT * 0.0012), 0.0).g - 0.5) * 2.0 / 8.0 / 0.17; float spat = smoothstep(0.5, 0.62, vn(vec3(bq * 1.1, 6.0))); c *= 1.0 - (1.0 - smoothstep(-0.012, 0.012, bl)) * spat * 0.96; }
    // (its shadow, and the last light that gets round it)
    c *= smoothstep(0.985, 1.005, r);
    { float o1 = (r - 1.025) / 0.026; c += vec3(0.8, 0.92, 1.15) * exp(-o1 * o1) * (0.55 + 0.6 * vn(vec3(cos(a) * 2.0, sin(a) * 2.0, uT * 0.1))); }
  }
  // --- the rifts, at their depths
  vec3 d1 = normalize(rd + uEyeL * 0.0022), d2 = normalize(rd + uEyeL * 0.006), d3 = normalize(rd + uEyeL * 0.0135);
  vec3 hf = normalize(vec3(uH.x, 0.0, uH.z)), hs = vec3(hf.z, 0.0, -hf.x);
  float s1 = vRift(d1, normalize(hs * 0.97 + hf * 0.17 - vec3(0.0, 0.16, 0.0)), normalize(hf + vec3(0.0, 0.2, 0.0)), 1.3, 0.05, 1.7);
  float s2 = vRift(d2, normalize(hs * 0.5 + vec3(0.0, 0.8, 0.0) - hf * 0.62), normalize(hs + hf * 0.95), 4.7, 0.08, 1.2);
  float s3 = vRift(d2, normalize(-hs * 0.5 + vec3(0.0, 0.75, 0.0) + hf * 0.5), normalize(-hs + hf * 0.35), 8.1, 0.075, 1.2);
  float s4 = vRift(d3, normalize(hs * 0.3 - vec3(0.0, 0.5, 0.0) + hf * 0.8), normalize(-hs - vec3(0.0, 0.35, 0.0)), 12.9, 0.09, 1.4);
  float s5 = vRift(d3, normalize(hs * 0.9 + vec3(0.0, 0.3, 0.0) + hf * 0.15), normalize(-hf - vec3(0.0, 0.1, 0.0)), 17.7, 0.11, 1.4);
  float sd = min(min(s1, s2), min(s3, min(s4, s5)));
  float px = uPx * 1.3;
  c += vec3(0.42, 0.56, 1.0) * exp(-max(sd, 0.0) * 60.0) * 0.2 + vec3(0.2, 0.28, 0.6) * exp(-max(sd, 0.0) * 14.0) * 0.02;
  float in_ = 1.0 - smoothstep(-px, px, sd);
  vec3 paper = mix(vec3(0.72, 0.75, 0.82), vec3(1.08, 1.1, 1.16), smoothstep(0.0, 0.03, -sd)) * (0.94 + 0.12 * vn(rd * 9.0));
  return mix(c, paper, in_);
}
`;

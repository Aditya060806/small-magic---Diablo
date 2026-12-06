// The Verdict's VFX lab: a plain stage, a 2.7 m stand-in for Orvane walking the spec's beats (king-verdict.js), a
// stand-in for the player, and src/king-verdict-fx.js driven by the spec's events at their frames. Drawn as the game
// draws (a half-float picture, the glow off its smaller copies, page.js's tone curve), so what is seen here is what
// the game will show.
//   ?cam=play|side|wide  ?slow=4  ?day  ?stale (the hands passed as copies, as if king.js did not keep them live)
//   ?film: no clock of its own; window.lab.step(dt) moves it (tools/vfx-lab/film.mjs)
import * as THREE from 'three';
import { createVerdictFx } from '../../src/king-verdict-fx.js';
import { VERDICT, FPS } from '../../src/king-verdict.js';

const Q = new URLSearchParams(location.search);
const FILM = Q.has('film');
if (FILM) document.body.classList.add('film');
const W = Number(Q.get('w')) || innerWidth, Hh = Number(Q.get('h')) || innerHeight;
let camMode = Q.get('cam') || 'play', slow = Number(Q.get('slow')) || 1, day = Q.has('day'), stale = Q.has('stale');

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, Hh); renderer.autoClear = false;
document.body.appendChild(renderer.domElement);
const rt = new THREE.WebGLRenderTarget(W, Hh, { samples: 4, type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });

// the game's finishing pass, cut down: glow off the picture's smaller copies, and page.js's tone curve
const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tDrawn: { value: rt.texture } },
  vertexShader: /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float; uniform sampler2D tDrawn; in vec2 vUv; out vec4 o;
    void main() {
      vec3 c = textureLod(tDrawn, vUv, 0.0).rgb;
      vec3 glow = vec3(0.0);
      for (int i = 2; i <= 6; i++) glow += max(textureLod(tDrawn, vUv, float(i)).rgb - 0.95, 0.0) * (i < 4 ? 0.14 : 0.22);
      c += glow * 0.55;
      c *= 1.02;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= (1.0 + l / 9.0) / (1.0 + l * 0.62);
      l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.16);
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.45;
      o = vec4(c, 1.0);
    }`,
}));
const postScene = new THREE.Scene(); postScene.add(post);
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ---- the stage ---------------------------------------------------------------------------------------------------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / Hh, 0.1, 400);
const hemi = new THREE.HemisphereLight(0x8899bb, 0x221a14, 0.5), sun = new THREE.DirectionalLight(0xfff0d2, 1.1);
sun.position.set(-5, 6, -7); scene.add(hemi, sun);
const fire = new THREE.PointLight(0xff8a3c, 0, 14, 1.6); scene.add(fire);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
{
  // (a little texture in the floor, so that what lies on it is seen to lie on it)
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) { const v = 100 + Math.random() * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.colorSpace = THREE.SRGBColorSpace; floorMat.map = t;
}
const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), floorMat); scene.add(floor);
function setDay(on) {
  day = on;
  scene.background = new THREE.Color(on ? 0x8fb4e0 : 0x0b0a0d);
  floorMat.color.set(on ? 0x5d7a3c : 0x2a2724);
  hemi.intensity = on ? 1.1 : 0.45; sun.intensity = on ? 2.6 : 0.9;
}
setDay(day);

// ---- the stand-in for Orvane: 2.7 m, ash-grey, a crown of horns, a ragged mantle ----------------------------------
const skin = new THREE.MeshStandardMaterial({ color: 0x55514d, roughness: 0.85 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.95, side: THREE.DoubleSide });
const lining = new THREE.MeshStandardMaterial({ color: 0x5a1a10, roughness: 0.9, side: THREE.BackSide });
const ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.75, 0.12) });
const king = new THREE.Group(); scene.add(king);
const cylG = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), sphG = new THREE.SphereGeometry(1, 14, 10);
const limb = (r, m = skin) => { const o = new THREE.Mesh(cylG, m); o.userData.r = r; king.add(o); return o; };
const ball = (r, m = skin) => { const o = new THREE.Mesh(sphG, m); o.scale.setScalar(r); king.add(o); return o; };
const P = {
  pelvis: ball(0.2), chest: ball(0.3), head: ball(0.16), torso: limb(0.24), neck: limb(0.08),
  uaR: limb(0.085), faR: limb(0.07), uaL: limb(0.085), faL: limb(0.07), hR: ball(0.085), hL: ball(0.085),
  thR: limb(0.11), shR: limb(0.085), thL: limb(0.11), shL: limb(0.085), fR: ball(0.09), fL: ball(0.09),
  fisR: limb(0.018, ember),
};
const crown = new THREE.Group(); king.add(crown);
for (let i = 0; i < 5; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.32 - Math.abs(i - 2) * 0.05, 6), dark); const a = (i - 2) * 0.42; h.position.set(Math.sin(a) * 0.13, 0.2, Math.cos(a) * 0.05 - 0.02); h.rotation.z = -a * 0.5; crown.add(h); }
const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.02), ember); crown.add(eyes); eyes.position.set(0, 0.02, 0.15);
const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 1.35, 16, 1, true), dark); king.add(mantle);
const mantleIn = new THREE.Mesh(mantle.geometry, lining); king.add(mantleIn); mantleIn.scale.setScalar(0.97);
const setLimb = (o, a, b) => { const d = tmp.copy(b).sub(a), L = d.length(); o.position.copy(a); o.quaternion.setFromUnitVectors(Y, d.divideScalar(L || 1)); o.scale.set(o.userData.r, L, o.userData.r); };
const Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

// the player's stand-in, 1.75 m
const player = new THREE.Group(); scene.add(player);
{ const m = new THREE.MeshStandardMaterial({ color: 0x4c6a8a, roughness: 0.7 }); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 4, 10), m); b.position.y = 0.8; player.add(b); const h = new THREE.Mesh(sphG, m); h.scale.setScalar(0.14); h.position.y = 1.6; player.add(h); }

// ---- the beats, as a stand-in walks them (frames from king-verdict.js) -------------------------------------------
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (u) => u * u * (3 - 2 * u), easeOut3 = (u) => 1 - (1 - u) ** 3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// [frame, pelvis height, chest pitch (deg), yaw (deg, off his facing), right hand, left hand]; hands are [x right, y up, z ahead]
// of his feet; during the coil and the crescent the right hand is given as [θ (deg, 0 = at them, - = his left), r, h]
const KEYS = [
  [0, 1.42, 4, 0, [0.52, 1.32, 0.12], [-0.52, 1.32, 0.1]],
  [6, 1.42, 4, 0, [0.66, 1.62, 0.36], [-0.52, 1.32, 0.06]],
  [18, 1.42, 6, 0, [0.68, 1.66, 0.4], [-0.52, 1.32, 0.06]],
  [25, 1.22, 40, 0, [0.58, 1.55, -0.8], [-0.58, 1.55, -0.8]],
  [30, 1.2, 42, 0, [0.58, 1.5, -0.85], [-0.58, 1.5, -0.85]],
  [34, 1.28, 30, 0, [0.5, 1.45, -0.55], [-0.5, 1.6, -0.4]],
  [38, 1.2, 24, 12, [0.45, 1.28, -0.35], [-0.32, 1.75, 0.55]],
  [42, 1.2, 22, 14, [0.45, 1.3, -0.4], [-0.3, 1.75, 0.55]],
  [46, 1.24, 16, -8, [0.12, 1.62, 1.45], [-0.48, 1.5, -0.25]],
];
const COIL = [[46, 5, 1.45, 1.6, 0], [50, 8, 1.2, 1.2, -10], [53.5, -105, 1.15, 1.15, -45], [58, -108, 1.2, 1.15, -55], [61.3, -100, 1.3, 1.08, -190], [63, 0, 1.4, 1.08, -90], [64.7, 100, 1.35, 1.1, 10], [66, 140, 1.1, 1.3, 30]];
const stand = [1.42, 4, 0, [0.52, 1.32, 0.12], [-0.52, 1.32, 0.1]];
function keyed(keys, f, i0 = 1) {
  let k = 0; while (k < keys.length - 1 && keys[k + 1][0] <= f) k++;
  const a = keys[k], b = keys[Math.min(k + 1, keys.length - 1)], u = b[0] > a[0] ? ease(clamp((f - a[0]) / (b[0] - a[0]), 0, 1)) : 0;
  return a.map((v, i) => (i < i0 ? v : Array.isArray(v) ? v.map((x, j) => lerp(x, b[i][j], u)) : lerp(v, b[i], u)));
}
const S = { start: new THREE.Vector3(0, 0, -9.5), b1: new THREE.Vector3(), l0: new THREE.Vector3(), mark: new THREE.Vector3(), yaw: 0 };
const feet = new THREE.Vector3(), handL = new THREE.Vector3(), handR = new THREE.Vector3();
function rootAt(f, out) {
  if (f < 30) return out.copy(S.start);
  if (f < 38) return out.copy(S.start).lerp(S.b1, easeOut3((f - 30) / 8));
  if (f < 66) return out.copy(S.b1);
  if (f < 94) {
    const s = f < 86 ? 0.8 * easeOut3((f - 66) / 20) : 0.8 + 0.2 * ((f - 86) / 8);
    const H = 3, h = f < 76 ? H * easeOut3((f - 66) / 10) : f < 86 ? H * (1 - 0.05 * (f - 76) / 10) : H * 0.95 * (1 - ((f - 86) / 8) ** 2);
    out.copy(S.b1).lerp(S.mark, s); out.y += h; return out;
  }
  return out.copy(S.mark);
}
const fw = new THREE.Vector3(), rt3 = new THREE.Vector3();
const toWorld = (root, yaw, v, out) => { fw.set(Math.sin(yaw), 0, Math.cos(yaw)); rt3.set(-Math.cos(yaw), 0, Math.sin(yaw)); return out.copy(root).addScaledVector(rt3, v[0]).addScaledVector(fw, v[2]).setY(root.y + v[1]); };
const ik = (a, c, l1, l2, pole, out) => {
  const d = tmp.copy(c).sub(a), L = Math.min(d.length(), l1 + l2 - 1e-3); d.normalize();
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
  const pn = tmp2.copy(pole).sub(a); pn.addScaledVector(d, -pn.dot(d)).normalize();
  return out.copy(a).addScaledVector(d, x).addScaledVector(pn, h);
};
const J = Object.fromEntries(['pelvis', 'chest', 'neck', 'head', 'shR', 'shL', 'elR', 'elL', 'hipR', 'hipL', 'knR', 'knL', 'ftR', 'ftL', 'pole'].map((k) => [k, new THREE.Vector3()]));
function pose(f) {
  // where he is, and which way he faces (at them, as he squares to them at the start)
  rootAt(f, feet);
  const base = S.yaw;
  let [, ph, pitch, yawOff, hr, hl] = f <= 46 ? keyed(KEYS, f) : f < 66 ? [0, 1.25, 12, 0, null, [-0.48, 1.45, -0.2]] : [0, ...stand];
  if (f > 46 && f < 66) {
    const c = keyed(COIL, f); yawOff = c[4];
    const th = (c[1] * Math.PI) / 180;
    fw.set(Math.sin(base), 0, Math.cos(base)); rt3.set(-Math.cos(base), 0, Math.sin(base));
    handR.copy(feet).addScaledVector(fw, Math.cos(th) * c[2]).addScaledVector(rt3, Math.sin(th) * c[2]).setY(feet.y + c[3]);
  }
  if (f >= 66 && f < 94) {
    const up = f < 86 ? ease(clamp((f - 66) / 6, 0, 1)) : 1 - ease(clamp((f - 86) / 7, 0, 1));
    ph = lerp(1.25, 1.35, up); pitch = lerp(20, -4, up); if (f >= 86) pitch = lerp(-4, 40, ease(clamp((f - 86) / 8, 0, 1)));
    hr = f < 86 ? [lerp(0.4, 0.18, up), lerp(1.5, 2.95, up), lerp(0.2, 0.12, up)] : [0.22, lerp(2.9, 0.12, ease(clamp((f - 86) / 8, 0, 1))), lerp(0.15, 0.85, ease(clamp((f - 86) / 8, 0, 1)))];
    hl = [-hr[0], hr[1], hr[2]];
    yawOff = f < 70 ? lerp(30, 0, (f - 66) / 4) : 0;
  } else if (f >= 94) {
    const k = f < 112 ? 0 : ease(clamp((f - 112) / 32, 0, 1));
    ph = lerp(0.82, 1.42, k); pitch = lerp(38, 4, k); yawOff = 0;
    hr = [lerp(0.24, 0.52, k), lerp(0.08, 1.32, k), lerp(0.82, 0.12, k)]; hl = [-hr[0], hr[1], hr[2]];
  }
  const yaw = base + (yawOff * Math.PI) / 180;
  const air = f >= 66 && f < 93;
  J.pelvis.copy(feet).setY(feet.y + (air ? 1.3 : ph));
  fw.set(Math.sin(yaw), 0, Math.cos(yaw)); rt3.set(-Math.cos(yaw), 0, Math.sin(yaw));
  const pr = (pitch * Math.PI) / 180;
  J.chest.copy(J.pelvis).addScaledVector(fw, Math.sin(pr) * 0.62).setY(J.pelvis.y + Math.cos(pr) * 0.62);
  J.neck.copy(J.pelvis).addScaledVector(fw, Math.sin(pr) * 0.95).setY(J.pelvis.y + Math.cos(pr) * 0.95);
  J.head.copy(J.pelvis).addScaledVector(fw, Math.sin(pr) * 1.13).setY(J.pelvis.y + Math.cos(pr) * 1.13);
  J.shR.copy(J.neck).addScaledVector(rt3, 0.4).addScaledVector(fw, -0.02); J.shR.y -= 0.1;
  J.shL.copy(J.neck).addScaledVector(rt3, -0.4).addScaledVector(fw, -0.02); J.shL.y -= 0.1;
  if (hr) toWorld(feet, yaw, hr, handR);
  toWorld(feet, yaw, hl, handL);
  // (a hand never further than the arm reaches)
  for (const [h, s] of [[handR, J.shR], [handL, J.shL]]) { const d = tmp.copy(h).sub(s); if (d.length() > 1.2) h.copy(s).addScaledVector(d.normalize(), 1.2); }
  J.pole.copy(J.pelvis).addScaledVector(fw, -0.6); J.pole.y -= 0.6;
  ik(J.shR, handR, 0.62, 0.6, tmp2.copy(J.shR).addScaledVector(rt3, 0.6).addScaledVector(fw, -0.4).setY(J.shR.y - 0.6), J.elR);
  ik(J.shL, handL, 0.62, 0.6, tmp2.copy(J.shL).addScaledVector(rt3, -0.6).addScaledVector(fw, -0.4).setY(J.shL.y - 0.6), J.elL);
  J.hipR.copy(J.pelvis).addScaledVector(rt3, 0.17); J.hipL.copy(J.pelvis).addScaledVector(rt3, -0.17);
  const kneel = f >= 94 && f < 120;
  const fr = air ? [0.24, J.pelvis.y - feet.y - 0.75, -0.15] : f >= 18 && f < 38 ? [0.26, 0, -0.55] : kneel ? [0.26, 0, -0.75] : [0.27, 0, -0.08];
  const fl = air ? [-0.24, J.pelvis.y - feet.y - 0.95, 0.25] : f >= 18 && f < 38 ? [-0.26, 0, 0.4] : kneel ? [-0.26, 0, 0.45] : [-0.27, 0, 0.12];
  toWorld(feet, yaw, fr, J.ftR); toWorld(feet, yaw, fl, J.ftL);
  ik(J.hipR, J.ftR, 0.7, 0.68, tmp2.copy(J.hipR).addScaledVector(fw, 1), J.knR);
  ik(J.hipL, J.ftL, 0.7, 0.68, tmp2.copy(J.hipL).addScaledVector(fw, 1), J.knL);
  // the meshes
  P.pelvis.position.copy(J.pelvis); P.chest.position.copy(J.chest).lerp(J.neck, 0.3); P.head.position.copy(J.head);
  setLimb(P.torso, J.pelvis, J.neck); setLimb(P.neck, J.neck, J.head);
  setLimb(P.uaR, J.shR, J.elR); setLimb(P.faR, J.elR, handR); setLimb(P.uaL, J.shL, J.elL); setLimb(P.faL, J.elL, handL);
  setLimb(P.fisR, tmp.copy(J.elR).lerp(handR, 0.1).addScaledVector(rt3, 0.0).setY(J.elR.y + 0.07), tmp2.copy(handR).setY(handR.y + 0.07));
  P.hR.position.copy(handR); P.hL.position.copy(handL);
  setLimb(P.thR, J.hipR, J.knR); setLimb(P.shR, J.knR, J.ftR); setLimb(P.thL, J.hipL, J.knL); setLimb(P.shL, J.knL, J.ftL);
  P.fR.position.copy(J.ftR); P.fL.position.copy(J.ftL);
  crown.position.copy(J.head); crown.rotation.set(0, yaw, 0); crown.rotateX(pr * 0.6);
  mantle.position.copy(J.neck).lerp(J.pelvis, 0.6); mantle.position.y -= 0.12; mantle.rotation.set(0, yaw, 0); mantle.rotateX(pr * 0.8 + 0.05); mantleIn.position.copy(mantle.position); mantleIn.rotation.copy(mantle.rotation);
  // (his fissures: the right forearm's kindle from 6 until he has struck)
  P.fisR.visible = f >= 6 && f < 112;
}

// ---- the timeline --------------------------------------------------------------------------------------------------
const fx = createVerdictFx({ scene, camera, ground: () => 0, air: null });
const EVENTS = [...VERDICT.events].sort((a, b) => a[0] - b[0]);
const T0 = -0.5, T1 = VERDICT.frames / FPS + 2.6;
let t = T0, next = 0;
const target = new THREE.Vector3();
const beatOf = (f) => Object.entries(VERDICT.beats).find(([, [a, b]]) => f >= a && f < b)?.[0] ?? (f < 0 ? '—' : 'after');
function reset() {
  t = T0; next = 0; fx.clear();
  player.position.set(0, 0, 0); target.copy(player.position);
  S.start.set(0, 0, -9.5); S.yaw = Math.atan2(target.x - S.start.x, target.z - S.start.z);
  const dir = tmp.copy(target).sub(S.start).setY(0); const dist = dir.length(); dir.normalize();
  S.b1.copy(S.start).addScaledVector(dir, clamp(dist - 2.2, 0, 11)); S.mark.copy(target);
  pose(0);
  perf.max = 0; perf.sum = 0; perf.n = 0; perf.calls = 0;
}
const perf = { max: 0, sum: 0, n: 0, calls: 0, fxCalls: 0 };
const mk = () => ({ at: stale ? feet.clone() : feet, yaw: S.yaw, hand: { L: stale ? handL.clone() : handL, R: stale ? handR.clone() : handR }, target: target.clone(), mark: S.mark.clone() });
function step(dt) {
  t += dt;
  const f = t * FPS;
  pose(Math.max(0, f));
  while (next < EVENTS.length && EVENTS[next][0] <= f) { const [fr, name] = EVENTS[next++]; fx.event(name, { ...mk(), frame: fr }); }
  const t0 = performance.now();
  fx.update(dt, dt);
  const ms = performance.now() - t0; perf.max = Math.max(perf.max, ms); perf.sum += ms; perf.n++;
  const L = fx.light;
  fire.intensity = L.power * 9; fire.position.set(L.x, L.y, L.z); fire.color.setRGB(L.c[0] / 2.6, L.c[1] / 2.6, L.c[2] / 2.6); fire.distance = L.r;
  if (t > T1) reset();
}
// the eyes
const eyeAt = { play: [new THREE.Vector3(1.0, 2.35, 4.4), new THREE.Vector3(0, 1.45, -4.5)], side: [new THREE.Vector3(10.5, 2.4, -3.2), new THREE.Vector3(0, 1.4, -3.4)], wide: [new THREE.Vector3(8, 7.5, 7.5), new THREE.Vector3(0, 0.8, -3.2)] };
function render() {
  const [p, l] = eyeAt[camMode] ?? eyeAt.play; camera.position.copy(p); camera.lookAt(l); camera.fov = camMode === 'wide' ? 42 : 50; camera.updateProjectionMatrix();
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  perf.calls = renderer.info.render.calls; perf.fxCalls = fx.stats.calls;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  const f = t * FPS;
  hud.innerHTML = `<b>frame ${f.toFixed(1).padStart(5)}</b>  ${beatOf(f)}${slow !== 1 ? `  (${slow}x slow)` : ''}   cam ${camMode}${stale ? '  stale hands' : ''}\nfx draws ${perf.fxCalls}  (scene ${perf.calls})  fx cpu ${(perf.sum / Math.max(perf.n, 1)).toFixed(3)} ms avg / ${perf.max.toFixed(2)} max`;
}
const hud = document.getElementById('hud');
reset();
let playing = true, last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing) step(dt / slow);
  render();
  requestAnimationFrame(loop);
}
addEventListener('keydown', (e) => {
  if (e.key === ' ') playing = !playing;
  else if (e.key === '.') { step(1 / 60 / slow); }
  else if (e.key === 'r') reset();
  else if (e.key === '1') camMode = 'play'; else if (e.key === '2') camMode = 'side'; else if (e.key === '3') camMode = 'wide';
  else if (e.key === 's') slow = slow === 1 ? 4 : 1;
  else if (e.key === 'd') setDay(!day);
  else if (e.key === 'h') { stale = !stale; reset(); }
});
window.lab = {
  ready: false, fx, perf,
  reset, step(dt) { step(dt); render(); }, frame: () => t * FPS,
  set(o) { if (o.cam) camMode = o.cam; if (o.day != null) setDay(o.day); if (o.stale != null) stale = o.stale; },
  /** Runs to just before `frame` in steps of dt, without drawing (to start a film part-way). */
  seek(frame, dt = 1 / 60) { while (t * FPS < frame - 1e-6) step(dt); render(); },
};
// (the flipbook loaded before anything is filmed)
const ready = () => { window.lab.ready = true; };
const img = new Image(); img.onload = img.onerror = () => setTimeout(ready, 200); img.src = 'king/fx/ash_billow.webp';
if (!FILM) requestAnimationFrame(loop); else render();

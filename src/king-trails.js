// What his hands leave in the air: a ribbon of ember light behind each hand (and each foot) that moves fast enough,
// thinning and cooling along its length, gone in a third of a second. Slow he leaves nothing; a gesture leaves a thread;
// a blow leaves a blade of fire across the air that fades as you look at it. So every strike of his is drawn as it is
// made, and its arc can be read and got out of the way of.
//
// Each ribbon is the last ~20 places of its limb, smoothed (Catmull-Rom) and turned to face the eye; one draw for all.
//
//   createTrails(scene, n) -> { update(dt, i, point, camera, k), still(), hide() }
import * as THREE from 'three';
import { PROTECT } from './feel/protect.js';

const HIST = 20, SUB = 3, SEG = (HIST - 1) * SUB + 1;

export function createTrails(scene, n = 4) {
  const verts = n * SEG * 2;
  const pos = new Float32Array(verts * 3), info = new Float32Array(verts * 3);
  const geo = new THREE.BufferGeometry();
  const posA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), infoA = new THREE.BufferAttribute(info, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA); geo.setAttribute('aInfo', infoA);
  const idx = [];
  for (let t = 0; t < n; t++) for (let s = 0; s < SEG - 1; s++) { const a = (t * SEG + s) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.ShaderMaterial({
    // (light added; and under the feel director as much taken out of the picture's alpha, so that his blow keeps its
    // colours in the grey: feel/protect.js. Off, the alpha is left as it was, as main.js keepAlpha would.)
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uProt: PROTECT },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 aInfo; varying vec3 vI;
      void main() { vI = aInfo; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vI; uniform float uProt;
      // vI: x along it (0 the hand, 1 its end), y across (-1..1), z how bright
      void main() {
        float along = vI.x, across = abs(vI.y);
        float core = exp(-across * across * 14.0), body = exp(-across * across * 3.0);
        float fade = pow(1.0 - along, 1.6);
        vec3 hot = mix(vec3(2.6, 1.9, 1.2), vec3(2.2, 0.55, 0.1), smoothstep(0.0, 0.35, along));
        hot = mix(hot, vec3(0.9, 0.12, 0.02), smoothstep(0.35, 1.0, along));
        vec3 c = hot * (core * 1.3 + body * 0.35) * fade * vI.z;
        gl_FragColor = vec4(c, uProt * clamp((core + body * 0.3) * fade * vI.z * 1.6, 0.0, 1.0));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false;
  scene.add(mesh);

  const trails = Array.from({ length: n }, () => ({ h: [], k: 0, live: 0 }));
  const tmp = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), eye = new THREE.Vector3();
  const cr = (p0, p1, p2, p3, t, out) => {
    const t2 = t * t, t3 = t2 * t;
    return out.set(
      0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3));
  };
  const pts = Array.from({ length: SEG }, () => new THREE.Vector3());

  function build(i, camera, width) {
    const T = trails[i], h = T.h, base = i * SEG * 2;
    if (h.length < 3 || T.live < 0.01) { for (let v = 0; v < SEG * 2; v++) info[(base + v) * 3 + 2] = 0; return false; }
    // smoothed points, newest first
    let m = 0;
    for (let s = 0; s < h.length - 1 && m < SEG; s++) for (let k = 0; k < SUB && m < SEG; k++) cr(h[Math.max(0, s - 1)], h[s], h[s + 1], h[Math.min(h.length - 1, s + 2)], k / SUB, pts[m++]);
    if (m < SEG) pts[m++].copy(h[h.length - 1]);
    eye.copy(camera.position);
    for (let s = 0; s < SEG; s++) {
      const p = pts[Math.min(s, m - 1)], along = Math.min(s, m - 1) / Math.max(m - 1, 1);
      tan.subVectors(pts[Math.min(s + 1, m - 1)], pts[Math.max(s - 1, 0)]);
      if (tan.lengthSq() < 1e-10) tan.set(0, 1, 0);
      side.crossVectors(tan, tmp.subVectors(eye, p)).normalize();
      const w = width * (1 - 0.75 * along) * (0.6 + 0.4 * T.live);
      for (const [k, sg] of [[0, -1], [1, 1]]) {
        const o = (base + s * 2 + k) * 3;
        pos[o] = p.x + side.x * w * sg; pos[o + 1] = p.y + side.y * w * sg; pos[o + 2] = p.z + side.z * w * sg;
        info[o] = along; info[o + 1] = sg; info[o + 2] = T.live;
      }
    }
    return true;
  }

  return {
    /** Trail `i` this frame: its limb at `point`, how much it is to glow `k` (0..1; it follows how fast the limb goes). */
    update(dt, i, point, camera, k = 1, width = 0.035) {
      const T = trails[i];
      if (dt > 0) {
        const last = T.h[0];
        const speed = last ? last.distanceTo(point) / dt : 0;
        // (a limb that has jumped, as he steps through the air, is not drawn across the gap)
        if (last && last.distanceTo(point) > 2.5) T.h.length = 0;
        const want = k * Math.min(1, Math.max(0, (speed - 3.5) / 7));
        T.live += (want - T.live) * Math.min(1, dt * (want > T.live ? 30 : 9));
        T.h.unshift(point.clone()); if (T.h.length > HIST) T.h.pop();
      }
      return build(i, camera, width);
    },
    /** After the frame's updates: show what there is. */
    show(any) { mesh.visible = any; posA.needsUpdate = true; infoA.needsUpdate = true; },
    hide() { mesh.visible = false; for (const T of trails) { T.h.length = 0; T.live = 0; } },
  };
}

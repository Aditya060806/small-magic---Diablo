// His thrown sun, cut by Cleave: it comes apart as the lines went through it, each piece what the cuts left of the
// ball, bright where it was cut; the pieces part, swell white in an instant, and go off one after another in the air. (Whether a line met it, and what
// becomes of his throw, is the fight's: titan-fight.js. This is only what is seen.)
import * as THREE from 'three';
import { makeSun } from './zenith.js';

/** How long after the last cut the pieces part before they swell (s), how long they swell, how long between one going
 *  off and the next, how far they part (its radii), how much they swell, how many there can be. */
const PART = 0.36, SWELL = 0.26, EACH = 0.04, APART = 1.15, GROWS = 0.8, MOST = 8;

export function createSunCut({ scene, air, fx, slam = null }) {
  // (each piece is his sun's own ball, drawn only on its side of each cut: the same fire, boiling as it did. Seen
  //  through a cut, the inside of the ball is the cut's face, and it is white-hot.)
  const whole = makeSun(air).ball, geo = whole.geometry;
  const make = () => {
    const mat = whole.material.clone();
    mat.side = THREE.DoubleSide;
    mat.uniforms.uP = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }; mat.uniforms.uN = { value: 0 }; mat.uniforms.uHot = { value: 1 }; mat.uniforms.uC = { value: new THREE.Vector3() }; mat.uniforms.uS = { value: 1 };
    let f = mat.fragmentShader; const at = f.indexOf('void main() {'), end = f.lastIndexOf('}');
    f = f.slice(0, end) + `
  if (!gl_FrontFacing) {
    // (seen through a cut: where the eye's line goes into the piece is on the cut's face. White at its heart, gold, then its orange skin.)
    vec3 o = (cameraPosition - uC) / uS, d = normalize(vW - cameraPosition); float tt = -1e9;
    for (int i = 0; i < 3; i++) { float dn = dot(d, uP[i].xyz); if (i < uN && dn > 1e-5) tt = max(tt, (uP[i].w - dot(o, uP[i].xyz)) / dn); }
    vec3 pc = o + d * tt; float r = min(length(pc), 1.0), g = aNoise3(pc * 5.0 + uNow * 0.6) - 0.5;
    vec3 k = mix(vec3(1.6, 1.58, 1.4), vec3(1.25, 1.05, 0.42), smoothstep(0.08, 0.6, r + 0.2 * g));
    k = mix(k, vec3(1.0, 0.5, 0.06), smoothstep(0.6, 0.92, r + 0.12 * g));
    k = mix(k, vec3(0.8, 0.2, 0.02), smoothstep(0.94, 1.0, r));
    gl_FragColor.rgb = k;
  }
  gl_FragColor.rgb *= uHot;
}` + f.slice(end + 1);
    f = f.slice(0, at) + `uniform vec4 uP[3]; uniform int uN; uniform float uHot; uniform vec3 uC; uniform float uS;
void main() {
  for (int i = 0; i < 3; i++) { if (i < uN && dot(vO, uP[i].xyz) - uP[i].w < 0.0) discard; }` + f.slice(at + 'void main() {'.length);
    mat.fragmentShader = f;
    const m = new THREE.Mesh(geo, mat);
    air.share(mat); m.visible = false; m.frustumCulled = false; scene.add(m); return m;
  };
  const meshes = Array.from({ length: MOST }, make);
  // (points all through a ball, to tell which pieces a cut leaves and where the middle of each is)
  const pts = []; while (pts.length < 600) { const p = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (p.lengthSq() < 1) pts.push(p); }
  const inside = (planes, p) => planes.every((q) => q.s * (p.dot(q.n) - q.d) > 0);
  const centre = new THREE.Vector3(), vel = new THREE.Vector3(), mid = new THREE.Vector3();
  let pieces = [], on = false, t = 0, since = 0, rad = 1, spark = 0, went = 0, onBurst = null;
  const at = new THREE.Vector3();
  const settle = () => {
    for (const pc of pieces) { mid.set(0, 0, 0); let n = 0; for (const p of pts) if (inside(pc.planes, p)) { mid.add(p); n++; } if (n) mid.multiplyScalar(1 / n); pc.far = mid.length(); if (pc.far > 0.02) pc.dir.copy(mid).normalize(); else pc.dir.set(Math.random() - 0.5, 0.4, Math.random() - 0.5).normalize(); }
  };
  return {
    get on() { return on; }, get t() { return t; }, get centre() { return centre; }, get rad() { return rad; }, get pieces() { return pieces.length; },
    /** Whether it can still be cut again (its pieces have not begun to swell). */
    get open() { return on && since < PART; },
    /** Told when the first piece goes off: where its middle is, and how big it was. */
    set onBurst(f) { onBurst = f; },
    /** His sun is cut for the first time: where it is, how big, how it was going. */
    begin(C, r, v) { centre.copy(C); vel.copy(v); rad = r; t = 0; since = 0; went = 0; on = true; spark = 0; pieces = [{ planes: [], dir: new THREE.Vector3(0, 1, 0), far: 0 }]; },
    /** A cut through it: the sheet's normal, and how far along that normal from its middle the sheet lies (its radii). Says how many pieces there are now. */
    cut(n, d) {
      if (!on) return 0;
      const next = [];
      for (const pc of pieces) {
        let a = 0, b = 0;
        for (const p of pts) if (inside(pc.planes, p)) { if (p.dot(n) - d > 0) a++; else b++; }
        if (a >= 3 && b >= 3 && pc.planes.length < 3 && next.length + 2 <= MOST) { for (const s of [1, -1]) next.push({ planes: [...pc.planes, { n: n.clone(), d, s }], dir: new THREE.Vector3(), far: 0 }); } else next.push(pc);
      }
      pieces = next; settle(); since = 0;
      fx.spawn({ kind: 6, x: centre.x, y: centre.y, z: centre.z, life: 0.25, size: [rad * 3, rad * 9], colour: [1, 0.92, 0.7], alpha: 1.2 });
      for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 3, c = Math.cos(el), sp = 10 + 26 * Math.random(); fx.spawn({ kind: 1, x: centre.x, y: centre.y, z: centre.z, vx: Math.cos(a) * c * sp, vy: Math.sin(el) * sp, vz: Math.sin(a) * c * sp, life: 0.5 + 0.9 * Math.random(), size: [0.16, 0.04], colour: [1, 0.75 + 0.2 * Math.random(), 0.35], grav: -6, drag: 0.8 }); }
      return pieces.length;
    },
    update(dt) {
      if (!on) return;
      t += dt; since += dt;
      // (it goes on a little the way it was going, slowing; its pieces part, then swell white, shaking, and go off in turn)
      centre.addScaledVector(vel, dt); vel.multiplyScalar(Math.exp(-3.5 * dt));
      const part = APART * rad * (1 - Math.exp(-t * 6.5)), w = Math.min(1, Math.max(0, (since - PART) / SWELL)), big = 1 + GROWS * w * w;
      let left = 0;
      meshes.forEach((m, i) => {
        const pc = pieces[i]; m.visible = Boolean(pc) && !pc.gone;
        if (!m.visible) return;
        const out = part * (0.35 + pc.far) * (1 + 0.5 * w * w), size = rad * big * (1 + 0.05 * w * Math.sin(t * 95 + i * 2.1));
        m.position.copy(centre).addScaledVector(pc.dir, out); m.scale.setScalar(size);
        if (since >= PART + SWELL + i * EACH) {
          // ---- it goes off: fire and embers thrown out the way it was parting, a blink of light, smoke, and a ball of fire ----
          pc.gone = true; m.visible = false; at.copy(m.position).addScaledVector(pc.dir, pc.far * size);
          const x = at.x, y = at.y, z = at.z, R = rad * (0.5 + 0.5 * (1 - pc.far));
          if (went++ === 0) { slam?.frames?.(centre.x, centre.y - 1, centre.z, rad * 2.2); onBurst?.(centre, rad); }
          if (i < 5) slam?.burst(x, y, z, rad * 6, 55, R * 1.5, { frames: false, much: 0.2, scorch: false });
          fx.spawn({ kind: 6, x, y, z, life: 0.3, size: [R * 3, R * 10], colour: [1, 0.9, 0.62], alpha: 1.2 });
          for (let j = 0; j < 22; j++) { const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 3, c = Math.cos(el), sp = 5 + 16 * Math.random(); fx.spawn({ kind: 0, x, y, z, vx: Math.cos(a) * c * sp + pc.dir.x * 9, vy: Math.sin(el) * sp + pc.dir.y * 9, vz: Math.sin(a) * c * sp + pc.dir.z * 9, life: 0.4 + 0.5 * Math.random(), size: [1 + R * 0.5, 0.3], drag: 1.7 }); }
          for (let j = 0; j < 46; j++) { const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 3, c = Math.cos(el), sp = 12 + 34 * Math.random(); fx.spawn({ kind: 1, x, y, z, vx: Math.cos(a) * c * sp + pc.dir.x * 12, vy: Math.sin(el) * sp + pc.dir.y * 12, vz: Math.sin(a) * c * sp + pc.dir.z * 12, life: 0.8 + 1.3 * Math.random(), size: [0.14, 0.03], colour: [1, 0.62 + 0.3 * Math.random(), 0.22], grav: -12, drag: 0.6 }); }
          for (let j = 0; j < 6; j++) { const a = Math.random() * 6.283, sp = 2 + 5 * Math.random(); fx.spawn({ kind: 2, x: x + (Math.random() - 0.5) * R, y: y + (Math.random() - 0.5) * R, z: z + (Math.random() - 0.5) * R, vx: Math.cos(a) * sp, vy: 1 + 3 * Math.random(), vz: Math.sin(a) * sp, life: 1.6 + 1.6 * Math.random(), size: [2, 5 + R], colour: [0.22, 0.19, 0.17], alpha: 0.4, drag: 1.2 }); }
          return;
        }
        left++;
        const U = m.material.uniforms; U.uN.value = pc.planes.length; U.uC.value.copy(m.position); U.uS.value = size; U.uHot.value = 1.15 + 2.4 * w * w;
        pc.planes.forEach((q, j) => U.uP.value[j].set(q.n.x * q.s, q.n.y * q.s, q.n.z * q.s, q.d * q.s));
      });
      if (!left) { on = false; return; }
      spark += dt * 70;
      for (; spark >= 1; spark -= 1) { const pc = pieces[Math.floor(Math.random() * pieces.length)]; if (!pc || pc.gone) continue; const o = part * (0.35 + pc.far), x = centre.x + pc.dir.x * o, y = centre.y + pc.dir.y * o, z = centre.z + pc.dir.z * o; fx.spawn({ kind: Math.random() < 0.7 ? 1 : 0, x: x + (Math.random() - 0.5) * rad, y: y + (Math.random() - 0.5) * rad, z: z + (Math.random() - 0.5) * rad, vx: pc.dir.x * 3, vy: 1 + 3 * Math.random(), vz: pc.dir.z * 3, life: 0.4 + 0.5 * Math.random(), size: [0.5, 0.08], colour: [1, 0.7, 0.3], grav: -3, drag: 1 }); }
    },
  };
}

// A ring of pressed air, left hanging where something has burst forward: a hard pale front that widens fast, thin
// air behind it, and gone in under half a second. It stands square across the way the thing was going.
import * as THREE from 'three';

const Z = new THREE.Vector3(0, 0, 1);

export function createAirRings({ scene, most = 32 }) {
  const geo = new THREE.PlaneGeometry(2, 2), all = [];
  const make = () => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uSeed: { value: Math.random() * 6.283 }, uGain: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vC; uniform float uT; uniform float uSeed; uniform float uGain;
        void main() {
          float r = length(vC), th = atan(vC.y, vC.x);
          // (how wide it is now: fast at first, slowing; its front grows softer as it goes)
          float R = 0.06 + 0.9 * (1.0 - pow(1.0 - uT, 3.0)), w = 0.03 + 0.11 * uT;
          float front = pow(smoothstep(R - w, R, r), 1.6) * (1.0 - smoothstep(R, R + 0.008 + 0.02 * uT, r));
          // (and a fainter second front, a little behind the first)
          float R2 = R * 0.8; front += 0.45 * pow(smoothstep(R2 - w * 0.7, R2, r), 2.0) * (1.0 - smoothstep(R2, R2 + 0.01, r));
          float torn = 0.7 + 0.3 * sin(th * 7.0 + uSeed + 3.0 * sin(th * 3.0 - uSeed));
          float thin = 0.035 * smoothstep(R * 0.5, R, r) * step(r, R);
          float a = (1.5 * front * torn + thin) * pow(1.0 - uT, 1.3) * uGain;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vec3(1.0, 0.98, 0.93), min(0.95, a));
        }`,
    }));
    mesh.visible = false; mesh.renderOrder = 4; scene.add(mesh);
    const r = { mesh, t: 2, life: 1, wait: 0 }; all.push(r); return r;
  };
  return {
    /** One at `p`, square across `dir` (a unit), widening to `size` (m, its radius) in `life` seconds, after `wait`. */
    spawn(p, dir, size, { life = 0.42, wait = 0, gain = 1 } = {}) {
      let r = all.find((q) => q.t >= 1);
      if (!r && all.length < most) r = make();
      if (!r) { r = all[0]; for (const q of all) if (q.t > r.t) r = q; }
      r.t = 0; r.life = life; r.wait = wait;
      r.mesh.position.copy(p); r.mesh.quaternion.setFromUnitVectors(Z, dir); r.mesh.scale.setScalar(size);
      r.mesh.material.uniforms.uGain.value = gain; r.mesh.material.uniforms.uT.value = 0; r.mesh.visible = wait <= 0;
    },
    update(dt) {
      for (const r of all) {
        if (r.t >= 1) continue;
        if (r.wait > 0) { r.wait -= dt; if (r.wait > 0) continue; r.mesh.visible = true; }
        r.t = Math.min(1, r.t + dt / r.life); r.mesh.material.uniforms.uT.value = r.t;
        if (r.t >= 1) r.mesh.visible = false;
      }
    },
    clear() { for (const r of all) { r.t = 2; r.wait = 0; r.mesh.visible = false; } },
    get count() { return all.filter((r) => r.t < 1).length; },
  };
}

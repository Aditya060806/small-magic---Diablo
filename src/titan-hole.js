// The black hole the Sun That Walks makes of his sun (his last: titan-fight.js). It is Singularity's (hole.js), in a
// star's own colours: round it turns a disc of what it has taken, white-hot at its inner edge and dying outward through
// gold and orange to ember red, faster the nearer in, so that it is drawn out into streaks; solid, and bright enough
// to glow, so that the page bends it up over the black and down under it (page.js `hole`, which also makes it black).
// It is always turned nearly edge-on to whoever looks, a little tipped: the way such a thing is best seen.
// (That the day is gone is the sky's: world.js `star`.)
import * as THREE from 'three';
import { AIR } from './air.js';

/** Its disc's inner and outer edge, in radii of the hole (Singularity's); how far from edge-on it is seen, and how far it is rolled over (radians). */
const INNER = 1.35, DISC = 4.4, TIP = 0.2, ROLL = 0.22;

export function createStarHole({ air, scene }) {
  const disc = new THREE.Mesh(new THREE.RingGeometry(INNER * 0.9, DISC, 160, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { uAge: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vW; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform float uAge; uniform float uOn; varying vec3 vL; varying vec3 vW;
      void main() {
        float r = length(vL.xz), u = (r - ${INNER.toFixed(2)}) / ${(DISC - INNER).toFixed(2)};
        if (u < 0.0 || u > 1.0) discard;
        // it turns faster the nearer in, so what is in it slides past what is beside it and is drawn out round the hole
        float a = atan(vL.z, vL.x) + uAge * 3.2 / pow(r, 1.5);
        vec2 ring = vec2(cos(a), sin(a));
        float n = aNoise3(vec3(ring * 1.3, r * 2.2)) * 0.5 + aNoise3(vec3(ring * 3.1 + 5.0, r * 5.0)) * 0.32 + aNoise3(vec3(ring * 7.0 + 9.0, r * 11.0)) * 0.18;
        // the side that comes toward the eye is much the brighter
        float toward = 1.0 + 0.5 * dot(normalize(vec3(-vL.z, 0.0, vL.x)), normalize(cameraPosition - vW));
        // hottest at its inner edge, and dying outward in streaks
        float t = (1.0 - u) * (0.28 + 1.45 * n) * toward;
        vec3 c = mix(vec3(0.42, 0.05, 0.02), vec3(1.5, 0.3, 0.05), smoothstep(0.2, 0.26, t));
        c = mix(c, vec3(3.0, 1.5, 0.4), smoothstep(0.36, 0.43, t));
        c = mix(c, vec3(4.6, 4.2, 3.5), smoothstep(0.62, 0.72, t));
        float alpha = smoothstep(0.1, 0.17, t) * smoothstep(0.0, 0.04, u) * uOn;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(c, alpha);
      }`,
  }));
  air.share(disc.material); disc.visible = false; disc.frustumCulled = false; scene.add(disc);
  const Y = new THREE.Vector3(0, 1, 0), e = new THREE.Vector3(), up = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    /** Shown (or hidden again) for the load's shader compile: hidden things are not compiled, and this one is first seen in his last move. */
    warm(on) { disc.visible = Boolean(on); },
    /** A frame: where it is, how big (m; 0: none), how much of its disc there is, how far it has turned, and the eye. */
    update(at, radius, on, spin, camera) {
      const show = on > 0.01 && radius > 0.01; disc.visible = show;
      if (!show) return;
      e.copy(camera.position).sub(at).normalize(); up.copy(Y).addScaledVector(e, -e.y); if (up.lengthSq() < 1e-4) up.set(1, 0, 0); up.normalize();
      n.copy(up).multiplyScalar(Math.cos(TIP)).addScaledVector(e, Math.sin(TIP)).applyQuaternion(q.setFromAxisAngle(e, ROLL));
      disc.position.copy(at); disc.scale.setScalar(radius); disc.quaternion.setFromUnitVectors(Y, n);
      disc.material.uniforms.uOn.value = Math.min(1, on * 1.5); disc.material.uniforms.uAge.value = spin * 1.3;
    },
  };
}

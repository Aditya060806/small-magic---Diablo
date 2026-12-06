// Hit sparks: the instant a small blow lands, drawn where it landed and nowhere else. Many quick blows are not each
// given the whole view (that is for the one that ends them); each gets a few drawings of its own, held a frame or
// three apiece as drawn ones are: first a white star in a heavy black line, then the same in its colour with a white
// heart and thinner points, then what is left of it flying off as a broken ring. No two have the same points, turn or
// size. Flat colours and hard edges: ink, not glow.
import * as THREE from 'three';

/** Its colour, unless told another. */
const RED = [1.9, 0.13, 0.07];
/** How long one lasts, all three drawings of it (s). */
const LASTS = 0.17;

export function createHitSparks({ scene, most = 20 }) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const make = () => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uAge: { value: 1 }, uSeed: { value: 0 }, uSize: { value: 1 }, uPull: { value: 0 }, uHot: { value: new THREE.Vector3(1.9, 0.13, 0.07) } },
      vertexShader: /* glsl */ `uniform float uSize; uniform float uPull; varying vec2 vP;
        void main() {
          vP = position.xy; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          // (brought toward the eye so that what it struck does not hide it, and no smaller on the view for that)
          float d = max(1.0, -mv.z), k = (d - min(uPull, d * 0.5)) / d;
          mv.xyz *= k; mv.xy += position.xy * uSize * k;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `uniform float uAge; uniform float uSeed; uniform vec3 uHot; varying vec2 vP;
        #define IN(k) (1.0 - smoothstep((k) - aa, (k) + aa, r))
        float h(float n) { return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
        // how far out a star reaches along a: n points, each its own length, and thin by so much
        float star(float a, float n, float rot, float thin, float seed) {
          float t = (a + 3.14159265 + rot) / 6.2831853 * n, i = mod(floor(t), n), w = 1.0 - abs(fract(t) - 0.5) * 2.0;
          return mix(0.24, 0.55 + 0.45 * h(i + seed), pow(w, thin));
        }
        void main() {
          float pose = uAge < 0.27 ? 0.0 : uAge < 0.62 ? 1.0 : 2.0;
          // (each drawing a little turned from the one before, and not quite on the same middle)
          vec2 p = vP - 0.06 * vec2(h(5.0 + pose) - 0.5, h(6.0 + pose) - 0.5);
          float a = atan(p.y, p.x), r = length(p), aa = fwidth(r) * 1.3;
          float n = 4.0 + floor(h(1.0) * 3.0), rot = h(2.0) * 6.2831853 + pose * 0.4;
          float big = pose < 0.5 ? 0.7 : pose < 1.5 ? 0.9 : 1.0;
          float e = max(star(a, n, rot, pose < 0.5 ? 1.7 : 2.1, pose * 7.0), 0.62 * star(a, n * 2.0 + 1.0, rot * 1.7, 4.0, 3.0 + pose)) * big;
          float ink = IN(e), col = IN(e * (pose < 0.5 ? 0.72 : 0.82) - 0.03), core = IN(e * 0.5 - 0.02), al = ink;
          vec3 c = vec3(0.012);
          if (pose < 0.5) c = mix(c, vec3(1.7, 1.62, 1.5), col);
          else if (pose < 1.5) { c = mix(c, uHot, col); c = mix(c, vec3(1.8, 1.7, 1.55), core); }
          else {
            // (the last drawing: what is left of it, flying off: a broken ring of points)
            float hole = IN(e * 0.5), gap = step(0.42, h(floor((a + 3.14159265) * 9.0 / 6.2831853) + 40.0));
            c = mix(c, uHot, col); al = ink * (1.0 - hole) * gap;
          }
          // flecks of ink thrown off round it
          if (pose > 0.5) {
            float ta = (a + 3.14159265) / 6.2831853 * 13.0, id = floor(ta), rc = (pose < 1.5 ? 0.72 : 0.9) + 0.1 * h(id + 60.0);
            float d = length(vec2((fract(ta) - 0.5) * rc * 6.2831853 / 13.0, r - rc));
            float fleck = (1.0 - smoothstep(0.0, aa, d - (0.02 + 0.04 * h(id + 70.0)))) * step(0.5, h(id + 80.0 + pose));
            c = mix(c, h(id + 90.0) > 0.5 ? uHot : vec3(0.012), fleck * (1.0 - al)); al = max(al, fleck);
          }
          if (al < 0.01) discard;
          gl_FragColor = vec4(c, al);
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 30; m.visible = false; scene.add(m);
    return { m, t: LASTS };
  };
  const all = Array.from({ length: most }, make);
  let next = 0;
  return {
    get lasts() { return LASTS; },
    /** One drawn at p: so far out (m), brought so far toward the eye (m); from `eye` it is never smaller than a little of the view; in the colour `hot`. */
    at(p, size, pull = 0, eye = null, hot = null) {
      const s = all[next]; next = (next + 1) % all.length;
      s.t = 0; s.m.position.copy(p); s.m.visible = true;
      const u = s.m.material.uniforms; u.uAge.value = 0; u.uSeed.value = Math.random() * 100; u.uPull.value = pull; u.uHot.value.set(...(hot ?? RED));
      u.uSize.value = eye ? Math.max(size, eye.distanceTo(p) * 0.045) : size;
    },
    get count() { return all.filter((s) => s.m.visible).length; },
    update(dt) { for (const s of all) { if (!s.m.visible) continue; s.t += dt; if (s.t >= LASTS) { s.m.visible = false; continue; } s.m.material.uniforms.uAge.value = s.t / LASTS; } },
    clear() { for (const s of all) { s.m.visible = false; s.t = LASTS; } },
  };
}

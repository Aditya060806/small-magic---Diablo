// What is on the side of whoever plays, known at a glance: the Warden's own teal, laid about it.
//
// Under its feet two crescents of it, painted with a dry brush, go round and round it a little above the ground (laid
// on the ground as the ground lies, every frame: nothing of it is buried in a slope, nor fights the ground for the same
// place); and up about it, three ribbons of it curve and rise, a light running up each now and then. Any entity whose
// faction is 'ally' has it, the Divine General when he is theirs most of all.
//
// It is laid over the picture as paint is (premultiplied: so it is as plain on the bright meadow as in the dark), and it
// takes what it covers out of the picture's alpha, so that in stopped time it is left in its own colours like whoever
// stopped it (page.js `zown`); and it is drawn after the Shrine's dome and the Void's wall, so neither paints it out.
// In the Shrine it is light, not paint (`shrine`, 0 to 1): there the page keeps only what is red or burns bright, and
// takes whatever has no alpha for its floor of water; so there it burns, and leaves the alpha as it was.
//
//   update(realDt, shrine)   each frame
import * as THREE from 'three';

const TEAL = '#2fd6c8', PALE = '#c9fff6';
/** Round the ring, how many steps; how high over the ground it lies (m); up each ribbon, how many steps; how many ribbons. */
const RING_N = 96, LIFT = 0.26, RIB_N = 44, RIBS = 3;
/** How long it takes to come and to go (s). */
const COME = 0.45;

const paint = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
const NOISE = /* glsl */ `
  float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }`;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// the crescents under its feet: two strokes of the brush chasing one another round, each thick in the middle and drawn
// to a point at either end, its line swinging outward toward its head; a hair of a ring under them both
const RING_FRAG = /* glsl */ `
  uniform float uT; uniform float uOn; uniform float uLit; uniform vec3 uCol; uniform vec3 uPale; varying vec2 vUv;
  ${NOISE}
  void main() {
    float a = vUv.x, r = vUv.y, k = 0.0, head = 0.0;
    for (int i = 0; i < 2; i++) {
      float s = fract(a - uT * 0.055 - float(i) * 0.5) / 0.38;
      if (s > 1.0) continue;
      float thick = pow(sin(3.14159 * s), 0.75), mid = 0.5 + 0.2 * (s - 0.5), w = 0.4 * thick;
      float stroke = smoothstep(w, w * 0.45, abs(r - mid));
      // (the bristles of a dry brush, run along the stroke; and the paint thinning toward its tail)
      stroke *= 0.78 + 0.22 * n1(r * 38.0 + float(i) * 11.0 + floor(s * 3.0));
      stroke *= 0.62 + 0.38 * s;
      k = max(k, stroke); head = max(head, stroke * smoothstep(0.7, 1.0, s));
    }
    k = max(k, smoothstep(0.07, 0.0, abs(r - 0.5)) * 0.4);
    float al = clamp(k * 1.2, 0.0, 1.0) * uOn;
    if (al < 0.004) discard;
    vec3 c = mix(uCol, uPale, clamp(head * 1.4, 0.0, 1.0));
    // (it covers what is under it a little more than it lights it, as paint does: an edge of shade to it. And that much
    // is taken out of the picture's alpha, so that in stopped time it stays in its own colour)
    gl_FragColor = vec4(c * al * 1.3 * (1.0 + 3.2 * uLit), max(al, smoothstep(0.1, 0.45, al) * uOn) * 0.96 * (1.0 - uLit));
  }`;
// the ribbons: soft at their edges, faint at their foot and fading out at their top, and a light running up each
const RIB_FRAG = /* glsl */ `
  uniform float uT; uniform float uOn; uniform float uLit; uniform float uSeed; uniform vec3 uCol; uniform vec3 uPale; varying vec2 vUv;
  ${NOISE}
  void main() {
    float along = vUv.x, edge = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float body = smoothstep(0.0, 0.55, edge), taper = smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.5, 1.0, along));
    float f = fract(along * 1.15 - uT * 0.42 + uSeed), run = smoothstep(0.0, 0.04, f) * pow(1.0 - f, 3.0);
    float k = (0.55 + 1.3 * run) * body * taper * (0.75 + 0.25 * n1(vUv.y * 21.0 + uSeed * 17.0));
    float al = clamp(k, 0.0, 1.0) * uOn;
    if (al < 0.004) discard;
    vec3 c = mix(uCol, uPale, smoothstep(0.55, 1.0, edge) * clamp(run * 1.6, 0.0, 1.0));
    gl_FragColor = vec4(c * al * 1.4 * (1.0 + 3.0 * uLit), max(al, smoothstep(0.12, 0.5, al) * uOn) * 0.94 * (1.0 - uLit));
  }`;

export function createAllyMark({ scene, world, entities }) {
  const marks = new Map();
  const ground = (x, z) => Math.max(world.ground(x, z), world.water ?? -1e9);
  const colours = () => ({ uCol: { value: new THREE.Color(TEAL) }, uPale: { value: new THREE.Color(PALE) } });
  let clock = 0, lit = 0;

  /** The ribbons about one so wide (R) and so tall (H): each curving up round it, its width across the way it goes. */
  function ribbons(R, H) {
    const g = new THREE.BufferGeometry(), n = RIBS * (RIB_N + 1) * 2, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), seed = new Float32Array(n), idx = [];
    const p = new THREE.Vector3(), q = new THREE.Vector3(), tan = new THREE.Vector3(), out = new THREE.Vector3(), across = new THREE.Vector3();
    const at = (j, s, o) => { const th = j * (Math.PI * 2 / RIBS) + 1.9 * s + 0.28 * Math.sin(Math.PI * 2 * s) + 0.4 * j, r = R * (1 + 0.14 * Math.sin(Math.PI * s) - 0.08 * j); return o.set(Math.cos(th) * r, H * (0.04 + (0.86 - 0.1 * j) * s), Math.sin(th) * r); };
    let v = 0;
    for (let j = 0; j < RIBS; j++) {
      for (let i = 0; i <= RIB_N; i++) {
        const s = i / RIB_N, w = (0.15 + 0.04 * j) * Math.min(R, H * 0.3) * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.6) + 0.02;
        at(j, s, p); at(j, Math.min(1, s + 0.01), q); if (i === RIB_N) { at(j, s - 0.01, q); tan.subVectors(p, q); } else tan.subVectors(q, p);
        tan.normalize(); out.set(p.x, 0, p.z).normalize(); across.crossVectors(tan, out).normalize();
        for (const e of [-1, 1]) { pos.set([p.x + across.x * w * e, p.y + across.y * w * e, p.z + across.z * w * e], v * 3); uv.set([s, e < 0 ? 0 : 1], v * 2); seed[v] = j; v++; }
        if (i < RIB_N) { const a = (j * (RIB_N + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
  function make(e) {
    const R = (e.radius ?? 0.5) * 1.65, H = e.height ?? 1.8;
    // (the ring: its vertices laid on the ground under it again each frame)
    const rg = new THREE.BufferGeometry(), rp = new Float32Array((RING_N + 1) * 2 * 3), ru = new Float32Array((RING_N + 1) * 2 * 2), ri = [];
    for (let i = 0; i <= RING_N; i++) { ru.set([i / RING_N, 0, i / RING_N, 1], i * 4); if (i < RING_N) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('uv', new THREE.BufferAttribute(ru, 2)); rg.setIndex(ri);
    const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({ ...paint, uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uLit: { value: 0 }, ...colours() }, vertexShader: VERT, fragmentShader: RING_FRAG }));
    ring.frustumCulled = false; ring.renderOrder = 11; ring.visible = false;
    // (three ribbons, one draw: each its own light, by its own seed, worked from which it is)
    const rib = new THREE.Mesh(ribbons(R * 1.05, H), new THREE.ShaderMaterial({ ...paint, uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uLit: { value: 0 }, uSeed: { value: Math.random() }, ...colours() }, vertexShader: VERT, fragmentShader: RIB_FRAG }));
    rib.frustumCulled = false; rib.renderOrder = 11; rib.visible = false;
    scene.add(ring, rib);
    return { ring, rib, on: 0, R, H, at: new THREE.Vector3(), spin: Math.random() * Math.PI * 2 };
  }
  /** The ring laid about `c` (its feet), as the ground lies there, a little over it. */
  function lay(m, c) {
    const p = m.ring.geometry.attributes.position, inner = m.R * 1.05, outer = m.R * 1.45;
    for (let i = 0; i <= RING_N; i++) {
      const a = (i / RING_N) * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a);
      for (const [k, r] of [[0, inner], [1, outer]]) { const x = c.x + cx * r, z = c.z + sz * r; p.setXYZ(i * 2 + k, x, Math.max(ground(x, z), c.y - 0.6) + LIFT, z); }
    }
    p.needsUpdate = true;
  }
  return {
    get count() { let n = 0; for (const m of marks.values()) if (m.on > 0.01) n++; return n; },
    update(realDt, shrine = 0) {
      clock += realDt;
      lit += (Math.min(1, Math.max(0, shrine)) - lit) * Math.min(1, realDt * 8);
      const seen = new Set();
      for (const e of entities.list) if (e.faction === 'ally' && e.alive) { seen.add(e); if (!marks.has(e)) marks.set(e, make(e)); }
      for (const [e, m] of marks) {
        const want = seen.has(e) ? 1 : 0;
        m.on += (want - m.on) * Math.min(1, realDt / COME * 2.5);
        if (m.on < 0.004 && !want) { m.on = 0; m.ring.visible = m.rib.visible = false; if (!entities.list.includes(e)) { /* kept, hidden, for if it comes back */ } continue; }
        if (want) m.at.copy(e.pos);
        m.ring.visible = m.rib.visible = true;
        lay(m, m.at);
        m.rib.position.copy(m.at); m.rib.rotation.y = m.spin + clock * 0.35;
        // (it comes up out of the ground as it comes, and goes back into it)
        m.rib.scale.set(1, 0.25 + 0.75 * m.on, 1);
        for (const mat of [m.ring.material, m.rib.material]) { mat.uniforms.uT.value = clock; mat.uniforms.uOn.value = m.on; mat.uniforms.uLit.value = lit; }
      }
    },
    clear() { for (const m of marks.values()) { m.on = 0; m.ring.visible = m.rib.visible = false; } },
  };
}

// THE ASHEN VERDICT's effects (owned by the VFX artist): driven only by the events of king-verdict.js, which king.js
// sends here as they happen. Anime-inspired, authored, custom-shaded: bold shapes, a few draw calls, nothing made
// while he fights (every system is pooled; emitting writes into a ring of instances and the GPU does the rest).
//
//   createVerdictFx({ scene, camera, ground, air }) -> { event(name, d), update(dt, realDt), clear(), light, group, stats }
//   d: { at (Vector3, his feet), yaw, hand: { L, R } (Vector3), target (Vector3, the player's feet), mark (Vector3), frame }
//
// What it reads, and how to wire it (king.js):
//   - `d.hand.L/R` and `d.at` are KEPT and read again every frame. If king.js passes the live vectors it updates (his
//     hand bones' world positions, his feet), what rides his hands rides them exactly. If it passes copies, the effects
//     follow a prediction of his travel made from the spec (the burst to 2.2 m short of `target`, the leap onto `mark`).
//   - `update(dt, realDt)`: dt is the world's (hit-stop and slow time hold the effects too); realDt times the two
//     impact frames of the Verdict, which are the eye's, not the world's.
//   - `light` ({ x, y, z, r, c: [r, g, b], power }, as king.js's own `light`): the light riding the effects. Merge it
//     into his (the brighter wins) so that the ground and he are lit by what is happening.
//   - `inkFrames` (true): the Verdict's black frame and white frame are drawn here, in the scene (a quad over the
//     view, the effects drawn over it). Set it false if the page's own ink pass (page.js uInk/uWhite) is to do them.
//   - `group`: everything this makes, for renderer.compileAsync before the fight (call `warm(true)` to show all for it).
//
// The events, and what answers each (frames at 30 a second, from king-verdict.js):
//   regard   0   ash settling from about his feet, outward: he has stopped
//   kindle   6   his right forearm kindles: heat runs down it to the two raised fingers, where a pilot flame sits
//   load     18  the ground tell (12 f before he goes): cracks under his rear foot, dull and brightening, dust drawn in
//   burst    30  the ground crossed: the cracks blow, a crater, debris thrown back, a scorched skid along his path,
//                speed lines behind him at head, chest and hip
//   warn:palm 34 a star at his palm, growing; a two-frame flash 44–45, just before contact
//   arrive   38  the brake: a short scorched skid, dust and grit thrown ahead
//   hit:palm 46  SUNDERING PALM: flash, three cone rings driven through, pressure lines and sparks forward, a sunder
//                crack along the ground under it
//   line     50  his fingertips draw a line of ember in the air at waist height (recorded from his hand as it moves)
//   warn:crescent 52  a star at the fingertips, held while he is coiled; at 61 the line flashes white-hot
//   hit:crescent 63  CRESCENT REND: a crescent smear 7 m wide at waist height sweeping 200° (its edge passes the line
//                first: the line he drew is cut through and bursts, then the edge comes round onto them); rim sparks
//   leap     66  launch: crater, cracks, debris and dust, speed lines rising past him
//   mark     76  where he will land, red, on the ground: the 4.5 m ring, a ring closing in on its middle that reaches it
//                at the blow, red fault lines forming; pulsing faster; white for two frames at 92
//   gather   76  ember gathered in both fists: two hot cores, streaks and rings drawn into them
//   dive     86  down: the fists leave a smear of fire behind them, compression rings and speed lines below
//   hit:verdict 94  the blow: a black frame and a white frame (cracks and fire inverted), a white-hot flash at the fists
//                (the two frames left to the feel director when it owns a VERDICT BROKEN: see 'hit:verdict' below)
//   impact   94  the ground: a crater, cracks racing out to the ring, a wall of fault-fire standing up along it, a shock
//                ring, debris, smoke lit from below, embers. It cools through the opening (94–124).
//   rise     112 his fists pulled out of the ground: grit and ember drips; ash coming down over the ring
//   end      144 (what is left cools and goes in its own time)
import * as THREE from 'three';
import { FPS, VERDICT } from './king-verdict.js';
import { feelBus } from './feel/bus.js';
// (the crescent's reach and arc come from the spec, so what is shown is what can hit)
const CRESCENT = VERDICT.hits.find((h) => h.id === 'crescent');

const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const easeOut3 = (u) => 1 - (1 - u) ** 3;
// (a cheap, repeatable random: effects are seeded so that a film can be compared with the next)
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();

// premultiplied: what glows writes alpha 0 (added), what is dark writes its cover (laid over)
const PREMUL = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false };

const NOISE = /* glsl */ `
float vh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }
float vf(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float vh3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(vh3(i), vh3(i + vec3(1, 0, 0)), f.x), mix(vh3(i + vec3(0, 1, 0)), vh3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(vh3(i + vec3(0, 0, 1)), vh3(i + vec3(1, 0, 1)), f.x), mix(vh3(i + vec3(0, 1, 1)), vh3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
// The impact frames: in the black one, all that glows is white; in the white one, all that glows is black.
const INK = /* glsl */ `
uniform float uInk;
vec4 inked(vec3 c, float a) {
  if (uInk < 0.5) return vec4(c, a);
  float m = smoothstep(0.08, 0.45, max(max(c.r, c.g), c.b));
  if (uInk < 1.5) return vec4(vec3(5.0) * m, a * (1.0 - m));
  return vec4(vec3(0.0), max(a, m));
}
`;

export function createVerdictFx({ scene, camera, ground = () => 0, air = null, inkFrames = true, texBase = '' } = {}) {
  const group = new THREE.Group();
  group.name = 'verdict-fx';
  scene.add(group);
  const U = { uTime: { value: 0 }, uInk: { value: 0 } };
  const tv = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3()), hv = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3());
  const _start = new THREE.Vector3(), _back = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let clock = 0, real = 0;
  const stats = { calls: 0, emitted: 0 };

  // ----------------------------------------------------------------------------------------------------------------
  // Instanced pools: each instance written once when it is emitted; the shaders move it on the clock.
  function pool(n, layout, geo, mat, order) {
    const g = new THREE.InstancedBufferGeometry();
    for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]);
    if (geo.index) g.setIndex(geo.index);
    const at = {};
    for (const [name, size] of Object.entries(layout)) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); at[name] = a;
    }
    at.aT.array.fill(-1e4);
    g.instanceCount = n;
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false;
    group.add(mesh);
    let head = 0, lo = n, hi = -1, until = -1;
    return {
      mesh, at, n,
      /** The next instance (oldest first), its slot index; `end` is when it is gone (world clock). */
      take(end) { const i = head; head = (head + 1) % n; if (i < lo) lo = i; if (i > hi) hi = i; if (end > until) until = end; stats.emitted++; return i; },
      touch(i) { if (i < lo) lo = i; if (i > hi) hi = i; },
      flush() {
        if (hi >= lo) { for (const a of Object.values(at)) { a.clearUpdateRanges(); a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; } }
        lo = n; hi = -1; mesh.visible = clock < until;
      },
      clear() { at.aT.array.fill(-1e4); for (const a of Object.values(at)) { a.clearUpdateRanges(); a.needsUpdate = true; } until = -1; mesh.visible = false; },
    };
  }
  const set4 = (a, i, x, y, z, w) => { const o = i * 4, r = a.array; r[o] = x; r[o + 1] = y; r[o + 2] = z; r[o + 3] = w; };
  const set3 = (a, i, x, y, z) => { const o = i * 3, r = a.array; r[o] = x; r[o + 1] = y; r[o + 2] = z; };

  // ---- sparks: streaks along their own velocity (sparks, embers, pressure lines, pulled-in streaks, ash) ----------
  // kinds: 0 spark (white-hot, cooling, falls)  1 ember (rising, wavering)  2 pulled in (brightening as it arrives)
  //        3 ash flake (dark, tumbling)  4 pressure line (white, long, quick)  5 dust grit (dark, falls)
  const SPARK = { spark: 0, ember: 1, pull: 2, ash: 3, wind: 4, grit: 5 };
  const sparks = (() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: U,
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute vec3 aV; attribute vec4 aT; attribute vec4 aM; uniform float uTime;
        varying vec2 vQ; varying float vU; varying float vK; varying float vS; varying float vAge;
        void main() {
          float t = uTime - aT.x, u = t / aT.y;
          vK = aM.z; vS = aM.w; vU = u; vAge = t; vQ = position.xy;
          if (t < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float k = aM.y, e = exp(-k * t);
          vec3 g = vec3(0.0, -9.8 * aM.x, 0.0);
          vec3 p = aP + aV * (k > 0.001 ? (1.0 - e) / k : t) + 0.5 * g * t * t;
          vec3 vel = aV * e + g * t;
          if (vK > 0.5 && vK < 1.5) { p += vec3(sin(t * 3.1 + vS * 40.0), 0.0, cos(t * 2.3 + vS * 23.0)) * 0.18 * t; vel += vec3(cos(t * 3.1 + vS * 40.0), 0.0, -sin(t * 2.3 + vS * 23.0)) * 0.5; }
          float w = aT.z;
          vec3 dir; float L;
          if (vK > 2.5 && vK < 3.5) {
            // ash: a flake turning over as it drifts
            p += vec3(sin(t * 1.7 + vS * 30.0), 0.0, cos(t * 1.3 + vS * 11.0)) * 0.35 * t;
            float a = t * (2.0 + 3.0 * vS) + vS * 6.0;
            dir = normalize(vec3(cos(a), sin(a * 0.7) * 0.6, sin(a))); L = w * 2.2;
          } else {
            float sp = length(vel); dir = sp > 1e-4 ? vel / sp : vec3(0.0, 1.0, 0.0);
            L = clamp(sp * aT.w, w * 2.0, vK > 3.5 && vK < 4.5 ? 3.2 : 1.1);
          }
          vec3 tail = p - dir * L;
          vec3 q = mix(tail, p, position.x);
          vec3 across = normalize(cross(dir, cameraPosition - q) + 1e-5);
          // (never thinner than about a pixel and a half where it is)
          float wq = max(w, 0.0012 * distance(cameraPosition, q));
          q += across * position.y * wq;
          gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying float vU; varying float vK; varying float vS; varying float vAge;
        ${INK}
        void main() {
          float across = 1.0 - vQ.y * vQ.y, along = vQ.x;
          vec3 c = vec3(0.0); float a = 0.0;
          if (vK < 0.5) {
            float heat = exp(-3.2 * vAge);
            c = mix(vec3(0.9, 0.1, 0.01), mix(vec3(3.0, 1.1, 0.2), vec3(5.0, 3.6, 2.2), smoothstep(0.55, 1.0, heat)), smoothstep(0.0, 0.6, heat));
            c *= across * mix(0.25, 1.0, along * along) * (1.0 - smoothstep(0.7, 1.0, vU));
          } else if (vK < 1.5) {
            float fl = 0.65 + 0.35 * sin(vAge * 23.0 + vS * 60.0);
            c = mix(vec3(2.4, 0.55, 0.08), vec3(0.7, 0.08, 0.01), vU) * across * fl * smoothstep(0.0, 0.1, vU) * (1.0 - smoothstep(0.6, 1.0, vU)) * mix(0.4, 1.0, along);
          } else if (vK < 2.5) {
            c = mix(vec3(1.4, 0.3, 0.04), vec3(4.0, 2.4, 1.0), vU * vU) * across * along * smoothstep(0.0, 0.25, vU);
          } else if (vK < 3.5) {
            a = smoothstep(0.0, 0.15, vU) * (1.0 - smoothstep(0.6, 1.0, vU)) * (1.0 - smoothstep(0.55, 1.0, abs(vQ.y))) * 0.85;
            c = vec3(0.03, 0.026, 0.024) * a + vec3(0.9, 0.18, 0.02) * a * smoothstep(0.75, 1.0, vS) * exp(-2.0 * vAge);
          } else if (vK < 4.5) {
            c = vec3(1.6, 1.35, 1.1) * across * across * along * (1.0 - vU) * 0.55;
          } else {
            a = across * (1.0 - smoothstep(0.5, 1.0, vU)) * 0.9; c = vec3(0.045, 0.035, 0.03) * a;
          }
          gl_FragColor = inked(c, a);
        }`,
    });
    const p = pool(900, { aP: 3, aV: 3, aT: 4, aM: 4 }, geo, mat, 9002);
    return {
      ...p,
      /** One streak: from (x,y,z) at velocity (vx,vy,vz); `stretch`: its tail, in seconds of its speed. */
      emit(x, y, z, vx, vy, vz, life, width, stretch, gravity, drag, kind, delay = 0) {
        const i = p.take(clock + delay + life);
        set3(p.at.aP, i, x, y, z); set3(p.at.aV, i, vx, vy, vz);
        set4(p.at.aT, i, clock + delay, life, width, stretch); set4(p.at.aM, i, gravity, drag, kind, rnd());
      },
    };
  })();

  // ---- strokes: segments drawn from one end (the line in the air, cracks in the ground, trails, skids) -----------
  // kinds: 0 the ember line (the crescent's warning)  1 a crack (molten, cooling)  2 the mark's red fault line
  //        3 a trail of fire (tapered, quick)  4 a scorched skid on the ground  5 a charged crack (brightens until aK.z, then blows and cools)
  const STROKE = { line: 0, crack: 1, mark: 2, trail: 3, skid: 4, charge: 5 };
  const strokes = (() => {
    const geo = new THREE.BufferGeometry();
    const pos = [], idx = [], N = 6;
    for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0);
    for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide,
      uniforms: { ...U, uLineFlash: { value: 0 }, uMarkK: { value: 0 }, uMarkFlash: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aA; attribute vec3 aB; attribute vec4 aT; attribute vec4 aK; uniform float uTime;
        varying vec2 vQ; varying float vK; varying float vAge; varying float vU; varying float vCut; varying float vPad; varying vec3 vW; varying float vSeed; varying float vDraw;
        void main() {
          float t = uTime - aT.x, u = t / aT.y;
          vK = aK.x; vAge = t; vU = u; vCut = aK.z; vSeed = aK.y; vQ = position.xy; vDraw = aT.z;
          if (t < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float head = aT.z > 0.0 ? clamp(t / aT.z, 0.0, 1.0) : 1.0;
          vec3 d = aB - aA;
          vec3 p = aA + d * head * position.x;
          bool lies = vK > 0.5 && vK < 2.5 || vK > 3.5;
          vec3 across = lies ? normalize(vec3(-d.z, 0.0, d.x) + 1e-5) : normalize(cross(d, cameraPosition - p) + 1e-5);
          // (the line in the air and the trails carry a halo of glow about a thin core; cracks a charred rim)
          vPad = vK < 0.5 ? 4.0 : vK > 2.5 && vK < 3.5 ? 2.5 : 2.2;
          float w = aT.w * mix(1.0, aK.w, position.x * head);
          if (vK < 0.5 || (vK > 2.5 && vK < 3.5)) w = max(w, 0.0016 * distance(cameraPosition, p));
          else w = max(w, 0.0009 * distance(cameraPosition, p));
          // (a trail: thin at its old end)
          if (vK > 2.5 && vK < 3.5) w *= smoothstep(0.0, 0.6, 1.0 - u);
          p += across * position.y * w * vPad;
          vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uLineFlash; uniform float uMarkK; uniform float uMarkFlash;
        varying vec2 vQ; varying float vK; varying float vAge; varying float vU; varying float vCut; varying float vPad; varying vec3 vW; varying float vSeed; varying float vDraw;
        ${NOISE}
        ${INK}
        void main() {
          float y = abs(vQ.y) * vPad;
          vec3 c = vec3(0.0); float a = 0.0;
          if (vK < 0.5) {
            // the ember line: a white-hot hairline in a sheath of ember, wavering as fire does
            float core = 1.0 - smoothstep(0.3, 1.0, y), glow = exp(-y * y * 0.55) * (1.0 - smoothstep(2.5, 4.0, y));
            float fl = 0.7 + 0.6 * vn3(vW * 7.0 + vec3(0.0, -uTime * 4.0, uTime * 1.3));
            float inK = smoothstep(0.0, 0.05, vAge);
            c = (vec3(3.4, 1.3, 0.28) * core + vec3(1.3, 0.28, 0.05) * glow * 0.65) * fl + vec3(2.6, 2.0, 1.4) * pow(core, 5.0);
            c += vec3(3.5, 3.0, 2.5) * uLineFlash * (core + 0.5 * glow);
            c *= inK * (1.0 - smoothstep(0.8, 1.0, vU));
            float tc = uTime - vCut;
            if (tc > 0.0) {
              // cut through: it bursts white, then is a parted seam of ash for an instant, and gone
              float burst = exp(-tc * 16.0);
              c = c * burst * 2.2 + vec3(5.0, 4.0, 3.0) * burst * (core + 0.8 * glow);
              float ash = smoothstep(0.04, 0.12, tc) * (1.0 - smoothstep(0.25, 0.6, tc));
              a = ash * (1.0 - smoothstep(0.5, 1.6, y)) * 0.9 * step(0.35, vn(vec2(vQ.x * 9.0 + vSeed * 50.0, tc * 3.0)) + 0.4 - tc);
              c += vec3(0.02, 0.015, 0.012) * a + vec3(1.2, 0.3, 0.04) * a * (1.0 - smoothstep(0.0, 0.35, y)) * (1.0 - tc * 2.0);
            }
          } else if (vK < 2.5 || vK > 4.5) {
            // a crack: a charred lip, and molten in its depth; cooling as exp(-2.2 t) from when it opened
            float draw = vDraw + 0.02;
            float since = max(0.0, vAge - draw);
            float heat = vK < 1.5 ? exp(-2.2 * since) * 0.85 + 0.15 * (1.0 - vU) : 0.0;
            if (vK > 4.5) { float tb = uTime - vCut; heat = tb < 0.0 ? 0.25 + 0.45 * smoothstep(0.0, 0.4, vAge) * (0.8 + 0.2 * sin(uTime * 30.0 + vSeed * 9.0)) : 1.2 * exp(-3.0 * tb) + 0.12 * (1.0 - vU); }
            float jag = vn(vec2(vQ.x * 14.0 + vSeed * 31.0, 0.5)) - 0.5;
            float yy = abs(vQ.y + jag * 0.25) * vPad;
            float core = 1.0 - smoothstep(0.15, 0.55, yy), rim = 1.0 - smoothstep(0.7, 1.1, yy), glow = exp(-yy * yy * 1.2);
            vec3 hot;
            if (vK > 1.5 && vK < 2.5) {
              // the mark's: red, pulsing, faster as the moment nears; white for an instant just before it
              float pulse = 0.7 + 0.3 * sin(uTime * (10.0 + 26.0 * uMarkK) - vQ.x * 6.0);
              hot = vec3(2.6, 0.12, 0.04) * (0.45 + 0.75 * uMarkK) * pulse;
              hot = mix(hot, vec3(4.5, 3.4, 2.6), uMarkFlash);
              c = hot * (core + 0.35 * glow) * smoothstep(0.0, 0.1, vAge);
              a = rim * 0.55 * (1.0 - smoothstep(0.85, 1.0, vU));
              c = c * (1.0 - smoothstep(0.85, 1.0, vU)) + vec3(0.03, 0.0, 0.0) * a;
            } else {
              hot = mix(vec3(0.5, 0.04, 0.01), mix(vec3(2.8, 0.75, 0.1), vec3(4.6, 3.2, 1.8), smoothstep(0.6, 1.0, heat)), smoothstep(0.05, 0.5, heat));
              float fade = 1.0 - smoothstep(0.75, 1.0, vU);
              a = rim * 0.85 * fade;
              c = (hot * heat * (core + 0.4 * glow * heat)) * fade + vec3(0.018, 0.014, 0.012) * a;
            }
          } else if (vK < 3.5) {
            // a trail of fire: ember sheath, white core, gone quickly from its older end
            float core = 1.0 - smoothstep(0.2, 1.0, y), glow = exp(-y * y * 0.8);
            float life = 1.0 - vU;
            c = (mix(vec3(1.4, 0.2, 0.03), vec3(3.4, 1.4, 0.35), life) * core + vec3(1.0, 0.2, 0.03) * glow * 0.5 + vec3(3.0, 2.4, 1.6) * pow(core, 6.0) * life) * life;
          } else {
            // a scorched skid: dark, its edges glowing for a moment
            float jag = vn(vec2(vQ.x * 20.0 + vSeed * 13.0, 0.0)) - 0.5;
            float yy = abs(vQ.y + jag * 0.3) * vPad;
            float body = 1.0 - smoothstep(0.6, 1.3, yy);
            float fade = 1.0 - smoothstep(0.5, 1.0, vU);
            a = body * 0.8 * fade * (0.7 + 0.3 * vn(vec2(vQ.x * 40.0, vQ.y * 3.0)));
            float edge = smoothstep(0.35, 0.8, yy) * body;
            c = vec3(0.02, 0.016, 0.014) * a + vec3(2.4, 0.6, 0.08) * edge * exp(-3.5 * vAge) * fade;
          }
          gl_FragColor = inked(c, a);
        }`,
    });
    const p = pool(700, { aA: 3, aB: 3, aT: 4, aK: 4 }, geo, mat, 9001);
    return {
      ...p, mat,
      add(A, B, life, width, kind, { delay = 0, draw = 0, w1 = 1, cut = 1e9 } = {}) {
        const i = p.take(clock + delay + life);
        set3(p.at.aA, i, A.x, A.y, A.z); set3(p.at.aB, i, B.x, B.y, B.z);
        set4(p.at.aT, i, clock + delay, life, draw, width); set4(p.at.aK, i, kind, rnd(), cut, w1);
        return i;
      },
      /** When a stroke is cut (the line, when the crescent passes it), or blows (a charged crack). */
      cutAt(i, when) { p.at.aK.array[i * 4 + 2] = when; p.touch(i); },
    };
  })();

  // ---- rings: thin rings growing (or closing) about a centre, facing any way: shock, dust, heat ------------------
  // kinds: 0 shock (thin, white-hot, faint)  1 dust (broad, dark)  2 heat (ember)  3 drawn in (ember, closing, brightening)
  const RING = { shock: 0, dust: 1, heat: 2, gather: 3 };
  const rings = (() => {
    const geo = new THREE.BufferGeometry();
    const pos = [], idx = [], N = 96;
    for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0);
    for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: U,
      vertexShader: /* glsl */ `
        attribute vec3 aC; attribute vec3 aN; attribute vec4 aT; attribute vec4 aW; uniform float uTime;
        varying vec2 vQ; varying float vU; varying float vK; varying float vI;
        void main() {
          float t = uTime - aT.x, u = t / aT.y;
          vQ = position.xy; vU = u; vK = aW.z; vI = aW.y;
          if (t < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 n = normalize(aN), r0 = abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 e1 = normalize(cross(n, r0)), e2 = cross(n, e1);
          float a = position.x * 6.2831853, k = 1.0 - pow(1.0 - u, aW.w);
          float r = mix(aT.z, aT.w, k);
          float w = aW.x * (vK > 0.5 && vK < 1.5 ? 1.0 + 1.5 * u : 1.0 - 0.6 * u);
          vec3 p = aC + (e1 * cos(a) + e2 * sin(a)) * (r + position.y * w);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying float vU; varying float vK; varying float vI;
        ${NOISE}
        ${INK}
        void main() {
          float y = abs(vQ.y), across = 1.0 - smoothstep(0.0, 1.0, y);
          vec3 c = vec3(0.0); float a = 0.0;
          if (vK < 0.5) c = vec3(2.2, 1.9, 1.6) * across * across * (1.0 - vU) * vI;
          else if (vK < 1.5) { a = across * (1.0 - vU) * 0.45 * vI * (0.6 + 0.4 * vn(vec2(vQ.x * 60.0, vU * 4.0))); c = vec3(0.05, 0.042, 0.035) * a; }
          else if (vK < 2.5) c = mix(vec3(1.0, 0.12, 0.02), vec3(3.0, 1.2, 0.3), across) * across * (1.0 - vU) * vI;
          else c = mix(vec3(0.8, 0.1, 0.02), vec3(3.6, 2.0, 0.8), vU) * across * across * smoothstep(0.0, 0.3, vU) * vI;
          gl_FragColor = inked(c, a);
        }`,
    });
    const p = pool(48, { aC: 3, aN: 3, aT: 4, aW: 4 }, geo, mat, 9003);
    return {
      ...p,
      add(C, N, life, r0, r1, width, kind, { delay = 0, intensity = 1, ease = 3 } = {}) {
        const i = p.take(clock + delay + life);
        set3(p.at.aC, i, C.x, C.y, C.z); set3(p.at.aN, i, N.x, N.y, N.z);
        set4(p.at.aT, i, clock + delay, life, r0, r1); set4(p.at.aW, i, width, intensity, kind, ease);
      },
    };
  })();

  // ---- smoke: ash billows from the flipbook (tools/blender/fx/ash_billow.py), cel-stepped, lit by the day above and
  // the fire below --------------------------------------------------------------------------------------------------
  const atlas = new THREE.TextureLoader().load(`${texBase}king/fx/ash_billow.webp`, (t) => { smokeMat.uniforms.uHas.value = 1; void t; });
  atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter;
  const smokeMat = new THREE.ShaderMaterial({
    ...PREMUL, uniforms: { ...U, tAtlas: { value: atlas }, uHas: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aP; attribute vec3 aV; attribute vec4 aT; attribute vec4 aK; uniform float uTime;
      varying vec2 vUv; varying float vU; varying float vHeat; varying float vA; varying float vFrame; varying float vAge;
      void main() {
        float t = uTime - aT.x, u = t / aT.y;
        vU = u; vHeat = aK.y; vA = aK.w; vAge = t;
        if (t < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float k = 1.0 - exp(-3.0 * t);
        vec3 p = aP + aV * k / 3.0 + vec3(0.0, 0.25 * t * t, 0.0);
        float s = mix(aT.z, aT.w, 1.0 - pow(1.0 - min(u * 1.4, 1.0), 2.0));
        float r = aK.x + t * 0.25 * (aK.x > 3.14 ? -1.0 : 1.0);
        vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy;
        vUv = position.xy * 0.5 + 0.5;
        vFrame = floor(clamp(u, 0.0, 1.0) * 58.0 + aK.z);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += q * s;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform float uHas;
      varying vec2 vUv; varying float vU; varying float vHeat; varying float vA; varying float vFrame; varying float vAge;
      ${NOISE}
      ${INK}
      void main() {
        vec4 s;
        if (uHas > 0.5) {
          float f = min(vFrame, 63.0);
          vec2 cell = vec2(mod(f, 8.0), 7.0 - floor(f / 8.0));
          s = texture2D(tAtlas, (cell + clamp(vUv, 0.01, 0.99)) / 8.0);
        } else {
          float d = length(vUv - 0.5) * 2.0, n = vf(vUv * 4.0 + vU * 2.0);
          float a = smoothstep(1.0, 0.4, d + (n - 0.5) * 0.6);
          s = vec4(clamp(1.0 - (vUv.y - 0.5) * -1.5, 0.0, 1.0) * a, clamp(0.5 - (vUv.y - 0.5) * 1.5, 0.0, 1.0) * a, a * a, a);
        }
        // cel steps: the day's light in three tones, the fire's from below in two
        float day = s.r, fire = s.g;
        float dayT = smoothstep(0.42, 0.47, day) * 0.55 + smoothstep(0.72, 0.76, day) * 0.45;
        vec3 col = mix(vec3(0.018, 0.016, 0.015), vec3(0.085, 0.078, 0.072), dayT);
        float heat = vHeat * exp(-4.5 * vAge);
        float fireT = smoothstep(0.55, 0.6, fire) * 0.65 + smoothstep(0.8, 0.84, fire) * 0.35;
        vec3 glow = mix(vec3(0.9, 0.1, 0.02), vec3(2.6, 0.8, 0.12), smoothstep(0.8, 0.84, fire)) * fireT * heat;
        float fade = smoothstep(0.0, 0.06, vU) * (1.0 - smoothstep(0.45, 1.0, vU));
        // (thinning from its edge inward as it goes: the cover's threshold rises with age)
        float a = smoothstep(0.18 + 0.35 * vU, 0.24 + 0.35 * vU, s.a) * fade * vA;
        gl_FragColor = vec4(col * a + glow * a, a);
      }`,
  });
  const smoke = (() => {
    const geo = new THREE.PlaneGeometry(2, 2);
    const p = pool(48, { aP: 3, aV: 3, aT: 4, aK: 4 }, geo, smokeMat, 8990);
    return {
      ...p,
      add(P, V, life, s0, s1, heat, { delay = 0, alpha = 1 } = {}) {
        const i = p.take(clock + delay + life);
        set3(p.at.aP, i, P.x, P.y, P.z); set3(p.at.aV, i, V.x, V.y, V.z);
        set4(p.at.aT, i, clock + delay, life, s0, s1); set4(p.at.aK, i, rr(0, TAU), heat, Math.floor(rr(0, 4)), alpha);
      },
    };
  })();

  // ---- debris: dark chunks of the ground thrown up, still glowing where they broke, cooling as they fall -----------
  const debris = (() => {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    ico.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uSun: { value: new THREE.Vector3(-0.5, 0.56, -0.66).normalize() } },
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute vec3 aV; attribute vec4 aT; attribute vec4 aS; uniform float uTime;
        varying vec3 vN; varying float vHeat; varying vec3 vO;
        vec3 rot(vec3 v, vec3 ax, float a) { return v * cos(a) + cross(ax, v) * sin(a) + ax * dot(ax, v) * (1.0 - cos(a)); }
        void main() {
          float t = uTime - aT.x, u = t / aT.y;
          if (t < 0.0 || u > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          // (falls until it meets the ground it came from, and lies there)
          float g = 9.8 * 1.15, vy = aV.y, dy = aP.y - aT.w;
          float tl = (vy + sqrt(max(vy * vy + 2.0 * g * dy, 0.0))) / g;
          float tt = min(t, tl);
          vec3 p = aP + aV * tt + vec3(0.0, -0.5 * g * tt * tt, 0.0);
          p.y = max(p.y, aT.w);
          float s = aT.z * (1.0 - smoothstep(0.75, 1.0, u));
          vec3 ax = normalize(aS.xyz + 1e-4);
          vec3 lp = rot(position * vec3(1.0, 0.62, 0.85), ax, aS.w * tt + aS.x * 5.0);
          vN = rot(normal, ax, aS.w * tt + aS.x * 5.0); vO = position;
          vHeat = exp(-2.2 * t);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + lp * s, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; uniform float uInk; varying vec3 vN; varying float vHeat; varying vec3 vO;
        void main() {
          vec3 n = normalize(vN);
          float l = max(dot(n, uSun), 0.0);
          vec3 c = vec3(0.05, 0.045, 0.042) * (0.35 + 0.9 * l);
          // (the broken faces: the ones turned down, still glowing)
          float hot = smoothstep(0.1, -0.6, vO.y);
          c += mix(vec3(0.9, 0.08, 0.01), vec3(3.2, 1.1, 0.2), vHeat) * hot * vHeat;
          gl_FragColor = vec4(uInk > 1.5 ? vec3(0.0) : uInk > 0.5 ? vec3(0.0) + vec3(5.0) * step(0.3, hot * vHeat) : c, 1.0);
        }`,
    });
    const p = pool(72, { aP: 3, aV: 3, aT: 4, aS: 4 }, ico, mat, 10);
    return {
      ...p,
      add(P, V, life, size, gy, delay = 0) {
        const i = p.take(clock + delay + life);
        set3(p.at.aP, i, P.x, P.y, P.z); set3(p.at.aV, i, V.x, V.y, V.z);
        set4(p.at.aT, i, clock + delay, life, size, gy); set4(p.at.aS, i, rr(-1, 1), rr(-1, 1), rr(-1, 1), rr(4, 14));
      },
    };
  })();

  // ---- glints: stars and cores seen on him (the palm, the fingertips, the fists) and the flashes of a blow ----------
  // kinds: 0 star (the anime glint: four long rays, two short)  1 flash (a white-hot disc, a ring, rays)  2 core (ember gathered, wavering)
  const GL = 10;
  const glints = (() => {
    const geo = new THREE.InstancedBufferGeometry();
    const pl = new THREE.PlaneGeometry(2, 2);
    geo.setAttribute('position', pl.attributes.position); geo.setIndex(pl.index);
    const iP = new THREE.InstancedBufferAttribute(new Float32Array(GL * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(GL * 4), 4);
    iP.setUsage(THREE.DynamicDrawUsage); iC.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iP', iP); geo.setAttribute('iC', iC); geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, depthTest: false, uniforms: U,
      vertexShader: /* glsl */ `
        attribute vec4 iP; attribute vec4 iC; uniform float uTime;
        varying vec2 vQ; varying vec3 vC; varying float vK; varying float vS; varying float vSeed;
        void main() {
          vSeed = fract(iP.x * 3.1 + iP.z * 1.7 + iP.y * 0.3);
          // iP: where, how big; iC: colour (HDR), and kind + 10 * how far toward the eye
          vec3 c = iP.xyz; float k = mod(iC.w, 10.0), toward = floor(iC.w / 10.0) * 0.1;
          c += normalize(cameraPosition - c) * toward;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          float s = iP.w * (1.0 + 0.02 * max(-mv.z - 4.0, 0.0));
          float r = k < 0.5 ? 0.18 : k < 1.5 ? vSeed * 6.28 : uTime * 2.0;
          vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy;
          mv.xy += q * s;
          vQ = position.xy; vC = iC.rgb; vK = k; vS = iP.w;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vQ; varying vec3 vC; varying float vK; varying float vS; varying float vSeed;
        ${NOISE}
        ${INK}
        void main() {
          vec2 p = vQ; float d = length(p);
          vec3 c;
          if (vK < 0.5) {
            float r1 = exp(-abs(p.y) * 70.0) * pow(max(1.0 - abs(p.x), 0.0), 2.5) + exp(-abs(p.x) * 70.0) * pow(max(1.0 - abs(p.y), 0.0), 2.5);
            vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * p;
            float r2 = exp(-abs(q.y) * 90.0) * pow(max(1.0 - abs(q.x) * 2.2, 0.0), 3.0) + exp(-abs(q.x) * 90.0) * pow(max(1.0 - abs(q.y) * 2.2, 0.0), 3.0);
            float core = exp(-d * d * 300.0), halo = exp(-d * d * 14.0) * 0.22;
            c = vC * (r1 + 0.5 * r2 + halo) + (vec3(1.0, 0.92, 0.85) * max(max(vC.r, vC.g), vC.b)) * core * 0.8;
          } else if (vK < 1.5) {
            // an impact star: a white-hot heart, and spikes of uneven length thrown out from it
            float a = atan(p.y, p.x) / 6.2831853 + 0.5;
            float cell = floor(a * 11.0), fa = fract(a * 11.0) - 0.5;
            float len = 0.35 + 0.65 * vh(vec2(cell, vSeed * 13.0));
            float spike = (1.0 - smoothstep(0.0, 0.5 * (1.0 - d / len), abs(fa) * (0.4 + d * 3.0))) * step(d, len);
            float core = 1.0 - smoothstep(0.12, 0.2, d + (vn(vec2(a * 40.0, 1.0)) - 0.5) * 0.05);
            float halo = exp(-d * d * 30.0) * 0.4;
            c = vC * (core + spike * 0.8 + halo);
          } else {
            float a = atan(p.y, p.x);
            float n = vn(vec2(a * 2.5 + uTime * 3.0, uTime * 5.0)) * 0.35 + vn(vec2(a * 6.0 - uTime * 7.0, 1.0)) * 0.2;
            float body = smoothstep(0.62 + n, 0.2 + n * 0.5, d), core = exp(-d * d * 40.0), halo = exp(-d * d * 5.0) * 0.3;
            c = mix(vec3(1.6, 0.28, 0.04), vC, body) * body + vC * core * 1.2 + vec3(1.4, 0.3, 0.05) * halo;
          }
          gl_FragColor = inked(c * smoothstep(1.0, 0.85, max(abs(p.x), abs(p.y))), 0.0);
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 9004; mesh.visible = false;
    group.add(mesh);
    // the slots: each rides an anchor, or stays where it was put
    const slots = Array.from({ length: GL }, () => ({ on: false, kind: 0, anchor: 'P', at: new THREE.Vector3(), off: new THREE.Vector3(), t0: 0, dur: 0, size: 0, size1: 0, c: [1, 1, 1], toward: 5, env: 0, flashAt: -1, k: 0 }));
    return {
      mesh, slots,
      get(name) { return slots[name]; },
      clear() { for (const s of slots) s.on = false; mesh.visible = false; },
    };
  })();
  const G = { pilot: 0, palm: 1, tip: 2, fistL: 3, fistR: 4, flash: 5, flash2: 6, spare: 7 };

  // ---- the crescent: one swept sheet, a ring sector at his waist, swept 200° by a leading edge ---------------------
  const crescent = (() => {
    const A = 128, R = 10, pos = [], idx = [];
    for (let i = 0; i <= A; i++) for (let j = 0; j <= R; j++) pos.push(i / A, j / R, 0);
    for (let i = 0; i < A; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const u = {
      ...U, uC: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3(0, 0, 1) }, uR: { value: new THREE.Vector3(1, 0, 0) },
      uTh0: { value: -1.75 }, uSweep: { value: CRESCENT.arc * Math.PI / 180 }, uR0: { value: 0.6 }, uR1: { value: CRESCENT.reach }, uEdge: { value: 3.4 }, uH: { value: new THREE.Vector3(1.02, 1.12, 0.0) },
      uT0: { value: -99 }, uDur: { value: 0.12 }, uTail: { value: 0.5 }, uFade: { value: 0.15 },
    };
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: u,
      vertexShader: /* glsl */ `
        uniform vec3 uC; uniform vec3 uF; uniform vec3 uR; uniform float uTh0; uniform float uSweep; uniform float uR0; uniform float uR1; uniform vec3 uH;
        varying vec2 vA; varying vec3 vW;
        void main() {
          float th = uTh0 + position.x * uSweep;
          float r = mix(uR0, uR1, position.y);
          vec3 dir = uF * cos(th) + uR * sin(th);
          // (the blade's plane leans a little: higher where it starts, lower where it ends, as a backhand does)
          vec3 p = uC + dir * r + vec3(0.0, mix(uH.x, uH.y, position.y) + uH.z * (0.5 - position.x) * position.y, 0.0);
          vA = position.xy; vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uT0; uniform float uDur; uniform float uTail; uniform float uFade; uniform float uR0; uniform float uR1; uniform float uEdge;
        varying vec2 vA; varying vec3 vW;
        ${NOISE}
        ${INK}
        void main() {
          float t = uTime - uT0;
          float head = t / uDur;                  // where the wipe is (0..1 of the arc)
          float behind = head - vA.x;              // how far behind it this is (fraction of the arc)
          float since = t - vA.x * uDur;           // seconds since it passed here
          if (behind < 0.0 || since > uFade) discard;
          float r = mix(uR0, uR1, vA.y);           // metres from him
          float recede = smoothstep(0.0, uFade, since);
          float prof = pow(sin(3.14159 * vA.x), 0.7);
          float lead = exp(-behind * 30.0);
          vec3 c = vec3(0.0); float a = 0.0;
          // THE BLADE: an ember crescent at the scale of his body, its edge at uEdge (through where they stand), deepest
          // where it is aimed (at them), a point at each end; once drawn it collapses onto its edge and is gone
          float n = vf(vec2(vA.x * 30.0 - t * 4.0, r * 2.0));
          float w = (0.06 + 1.5 * prof) * (1.0 - recede) * (1.0 - recede) + 0.02;
          float inner = uEdge - w + (n - 0.5) * 0.25 * smoothstep(0.0, 0.06, since) * prof;
          if (r < uEdge + 0.05 && r > inner - 0.1) {
            float body = smoothstep(inner, inner + 0.06, r) * (1.0 - smoothstep(uEdge, uEdge + 0.03, r));
            float depth = clamp((r - inner) / max(uEdge - inner, 1e-3), 0.0, 1.0);   // 0 at its torn side, 1 at the edge
            // speed lines along the swing: thin, few, broken along the arc, in the outer half of the band
            float st = vn(vec2(r * 14.0, 3.0)) * 0.75 + vn(vec2(r * 34.0, 9.0)) * 0.25;
            float gap = smoothstep(0.35, 0.6, vn(vec2(vA.x * 18.0 + r * 5.0, 1.0 + floor(r * 7.0))));
            float streak = smoothstep(0.6, 0.72, st) * gap * smoothstep(0.25, 0.7, depth) * (1.0 - recede);
            vec3 edge = vec3(4.6, 3.6, 2.4), hot = vec3(3.0, 1.1, 0.2), deep = vec3(0.8, 0.07, 0.012);
            vec3 col = mix(deep, hot, smoothstep(0.2, 0.75, depth));
            col = mix(col, edge, smoothstep(0.9, 0.99, depth));
            // (the interior: translucent, a falloff from the edge, the swing seen in a few streaks)
            float glowK = pow(depth, 2.6) * (1.0 - 0.6 * recede) + streak * 0.55;
            c = col * body * glowK + vec3(4.0, 3.2, 2.2) * body * lead * smoothstep(0.5, 1.0, depth);
            float rim = exp(-pow((uEdge - r) / 0.025, 2.0)) * exp(-max(since, 0.0) * 22.0) * (1.0 - recede);
            c += vec3(5.0, 4.2, 3.2) * rim;
            // (a hairline of ink along its torn side, for the shape of it; the rest lets the world through)
            float ink = smoothstep(inner - 0.05, inner, r) * (1.0 - smoothstep(inner + 0.01, inner + 0.05, r)) * (1.0 - recede);
            a = ink * 0.55;
          }
          // THE UNSEEN EDGE: beyond the blade the cut goes on, unseen but for a hairline at its reach (uR1) and a faint
          // wake of heat between: what it reaches is shown, and nothing more
          float reach = exp(-pow((uR1 - r) / 0.03, 2.0)) * exp(-max(since, 0.0) * 40.0) * (1.0 - recede);
          float wake = smoothstep(uEdge, uEdge + 0.1, r) * pow(1.0 - smoothstep(uEdge + 0.1, uEdge + 1.4, r), 2.0) * exp(-max(since, 0.0) * 40.0) * prof * smoothstep(0.0, 0.12, behind);
          c += vec3(3.6, 3.0, 2.4) * reach * (0.5 + 0.5 * lead) + vec3(0.9, 0.12, 0.02) * wake * 0.2;
          c += vec3(0.02, 0.0, 0.0) * a;
          // (and never in the eye's face: what passes close by the eye is let go)
          float near = smoothstep(1.4, 3.6, distance(vW, cameraPosition));
          c *= near; a *= near;
          gl_FragColor = inked(c, a);
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 8995; mesh.visible = false;
    group.add(mesh);
    return { mesh, u, until: -1 };
  })();

  // ---- the fault-fire: a wall of cel-shaded fire standing up along the 4.5 m ring --------------------------------
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 180, 6, true).translate(0, 0.5, 0);
  const wall = (() => {
    const u = { ...U, uC: { value: new THREE.Vector3() }, uR: { value: 4.5 }, uT0: { value: -99 }, uH: { value: 1.6 } };
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: u,
      vertexShader: /* glsl */ `
        uniform vec3 uC; uniform float uR; uniform float uTime; uniform float uT0; uniform float uH;
        varying vec2 vUv; varying float vT; varying vec3 vW;
        void main() {
          float t = uTime - uT0; vT = t;
          // (up in a tenth of a second; then down to a low burning, and out)
          float h = uH * (smoothstep(0.0, 0.1, t) * (1.0 - 0.55 * smoothstep(0.1, 0.6, t)) * (1.0 - smoothstep(0.9, 1.9, t)));
          vec3 p = uC + vec3(position.x * uR, position.y * max(h, 0.001) - 0.08, position.z * uR);
          vUv = uv; vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vUv; varying float vT; varying vec3 vW;
        ${NOISE}
        ${INK}
        void main() {
          float near = smoothstep(1.0, 3.0, distance(vW, cameraPosition));
          if (near <= 0.0) discard;
          float x = vUv.x * 30.0, y = vUv.y;
          // tongues: each its own height, licking upward
          float tongue = 0.55 + 0.45 * vn(vec2(x * 1.0, uTime * 1.5));
          float n = vf(vec2(x * 1.6, y * 2.2 - uTime * 3.2));
          float f = (tongue - y + (n - 0.5) * 0.55) / max(tongue, 0.2);
          if (f < -0.08) discard;
          vec3 c; float a = 0.0;
          if (f > 0.62) c = vec3(4.2, 3.0, 1.5);
          else if (f > 0.36) c = vec3(3.2, 1.15, 0.18);
          else if (f > 0.12) c = vec3(1.25, 0.16, 0.03);
          else { a = 0.8 * smoothstep(-0.08, 0.0, f); c = vec3(0.03, 0.022, 0.02) * a; }
          // (a white sheet for its first instant: the fault opening)
          float sheet = exp(-vT * 28.0);
          c = mix(c, vec3(5.0, 4.0, 3.0), sheet * step(0.0, f));
          c *= smoothstep(0.0, 0.02, vT) * near; a *= near;
          gl_FragColor = inked(c, a);
        }`,
    });
    const mesh = new THREE.Mesh(cyl, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 9000.5; mesh.visible = false;
    group.add(mesh);
    return { mesh, u, until: -1 };
  })();

  // ---- ground decals: a grid laid on the land (its points set on the ground when laid) ----------------------------
  function decal(n, R, fragment, extra = {}, order = 8980) {
    const geo = new THREE.PlaneGeometry(2 * R, 2 * R, n, n).rotateX(-Math.PI / 2);
    const u = { ...U, uC: { value: new THREE.Vector3() }, uT0: { value: -99 }, uR: { value: R }, uLife: { value: 1 }, ...extra };
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, uniforms: u, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `uniform vec3 uC; varying vec2 vL; void main() { vL = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(uC + position, 1.0); }`,
      fragmentShader: fragment,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false;
    group.add(mesh);
    const base = geo.attributes.position.array.slice();
    return {
      mesh, u, until: -1, R,
      lay(c, life, scale = 1) {
        u.uC.value.copy(c); u.uT0.value = clock; u.uLife.value = life; u.uR.value = R * scale;
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = base[i * 3] * scale, z = base[i * 3 + 2] * scale; p.setXYZ(i, x, ground(c.x + x, c.z + z) + 0.035 - c.y, z); }
        p.needsUpdate = true;
        this.until = clock + life; mesh.visible = true;
      },
    };
  }
  // scorched ground: dark, its heart glowing for a moment; the Verdict's with its fissure along the ring (uRing)
  const SCORCH = /* glsl */ `
    uniform float uTime; uniform float uT0; uniform float uR; uniform float uLife; uniform float uRing; uniform float uHot; varying vec2 vL;
    ${NOISE}
    ${INK}
    void main() {
      float t = uTime - uT0, u = t / uLife;
      float d = length(vL), r = d / uR, ang = atan(vL.y, vL.x);
      float n = vf(vL * 1.3 + 7.0), n2 = vn(vec2(ang * 7.0, d * 0.6));
      float fade = 1.0 - smoothstep(0.7, 1.0, u);
      float burn = smoothstep(1.0, 0.62, r + (n - 0.5) * 0.45 + (n2 - 0.5) * 0.2);
      float a = burn * 0.82 * fade * smoothstep(0.0, 0.05, t);
      vec3 c = vec3(0.016, 0.013, 0.011) * a;
      float heat = exp(-2.2 * t);
      // the heart: molten where it was struck
      float heart = smoothstep(uRing > 0.0 ? 0.16 : 0.4, 0.0, r + (n - 0.5) * 0.2);
      c += mix(vec3(0.7, 0.06, 0.01), vec3(3.0, 1.1, 0.2), heat) * heart * heat * uHot * fade;
      // the fissure along the ring: bright, then a low ember through the opening
      if (uRing > 0.0) {
        float w = 0.09 + 0.05 * vn(vec2(ang * 30.0, 1.0));
        float rd = abs(d - uRing + (vn(vec2(ang * 18.0, 3.0)) - 0.5) * 0.18);
        float line = 1.0 - smoothstep(w * 0.4, w, rd), glow = exp(-rd * rd * 18.0);
        float hot = 0.12 + 0.88 * heat;
        c += mix(vec3(0.8, 0.08, 0.01), vec3(3.4, 1.4, 0.3), hot) * (line + 0.35 * glow) * hot * fade * smoothstep(0.0, 0.04, t);
        a = max(a, line * 0.6 * fade);
      }
      // (the whole of it white for an instant: what is inside is struck)
      float flash = exp(-t * 40.0) * step(0.0, t) * smoothstep(1.0, 0.85, r) * step(uInk, 0.5);
      c += vec3(3.0, 2.4, 1.8) * flash * uHot * 0.35;
      gl_FragColor = inked(c, a);
    }`;
  const scorches = [0, 1, 2].map(() => decal(24, 1.6, SCORCH, { uRing: { value: 0 }, uHot: { value: 1 } }));
  const crater = decal(72, 5.6, SCORCH, { uRing: { value: 4.5 }, uHot: { value: 1 } }, 9000.2);

  // the mark: where he will land. The ring of the blow, a ring closing on its middle in step with it, red, outlined in
  // dark so that it is read on bright ground; and a low rim of light standing up out of it (read through grass)
  const MARK = /* glsl */ `
    uniform float uTime; uniform float uT0; uniform float uR; uniform float uLife; uniform float uRing; uniform float uDur; uniform float uFlash; uniform float uOff; varying vec2 vL;
    ${NOISE}
    ${INK}
    void main() {
      float t = uTime - uT0, prog = clamp(t / uDur, 0.0, 1.0);
      float d = length(vL), ang = atan(vL.y, vL.x), R = uRing;
      float on = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.0, 0.12, uTime - uOff));
      float pulse = 0.78 + 0.22 * sin(t * (8.0 + 30.0 * prog));
      vec3 red = vec3(2.8, 0.2, 0.06);
      // the ring: a band, and a hairline just outside it
      float band = 1.0 - smoothstep(0.05, 0.1, abs(d - R));
      float hair = 1.0 - smoothstep(0.008, 0.025, abs(d - R - 0.22));
      // ticks round it, turning slowly
      float tick = step(0.55, fract(ang / 6.2831853 * 36.0 + t * 0.4)) * (1.0 - smoothstep(0.03, 0.06, abs(d - R + 0.25)));
      // the ring closing on the middle: when it gets there, he does
      float rc = R * (1.0 - prog);
      float close = (1.0 - smoothstep(0.03, 0.07, abs(d - rc))) * step(0.02, 1.0 - prog);
      // inside: a red wash, deepest at the rim
      float fill = smoothstep(R * 0.4, R, d) * step(d, R) * 0.22;
      // the middle: a small hot point
      float mid = 1.0 - smoothstep(0.08, 0.14, d);
      vec3 c = red * (band * 1.2 + hair * 0.8 + tick * 0.6 + close * (0.9 + 0.6 * prog) + fill * (0.5 + 0.5 * prog) + mid) * pulse;
      c = mix(c, vec3(4.5, 3.6, 3.0) * (band + hair + close + tick + mid + fill * 0.6), uFlash);
      // the dark outline about the band and the closing ring
      float dark = (1.0 - smoothstep(0.1, 0.22, abs(d - R))) * (1.0 - band) + (1.0 - smoothstep(0.07, 0.14, abs(d - rc))) * (1.0 - close) * 0.6;
      float a = dark * 0.55;
      c = (c + vec3(0.02, 0.0, 0.0) * a) * on;
      gl_FragColor = inked(c, a * on);
    }`;
  const mark = decal(96, 5.0, MARK, { uRing: { value: 4.5 }, uDur: { value: 0.6 }, uFlash: { value: 0 }, uOff: { value: 1e9 } }, 8985);
  const curtain = (() => {
    const u = { ...U, uC: { value: new THREE.Vector3() }, uR: { value: 4.5 }, uK: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      ...PREMUL, side: THREE.DoubleSide, uniforms: u,
      vertexShader: /* glsl */ `uniform vec3 uC; uniform float uR; varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(uC + vec3(position.x * uR, position.y * 0.42 - 0.05, position.z * uR), 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uK; varying vec2 vUv;
        ${INK}
        void main() {
          float y = vUv.y, k = pow(1.0 - y, 2.2) * (0.8 + 0.2 * sin(vUv.x * 6.2831853 * 18.0 - uTime * 3.0));
          gl_FragColor = inked(vec3(2.2, 0.14, 0.04) * k * uK * 0.55, 0.0);
        }`,
    });
    const mesh = new THREE.Mesh(cyl, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 8986; mesh.visible = false;
    group.add(mesh);
    return { mesh, u };
  })();

  // ---- the impact frames: a quad over the whole view (the black one darkens what is drawn, the white one covers it) --
  const ink = (() => {
    const geo = new THREE.PlaneGeometry(2, 2);
    const vs = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    const dark = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `void main() { gl_FragColor = vec4(vec3(0.015), 1.0); }`, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    const white = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: `void main() { gl_FragColor = vec4(vec3(5.0), 1.0); }`, transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending }));
    for (const m of [dark, white]) { m.frustumCulled = false; m.renderOrder = 9000; m.visible = false; group.add(m); }
    return { dark, white, at: -1 };
  })();

  // ----------------------------------------------------------------------------------------------------------------
  // Where he is: the vectors king.js gave (read again every frame; live if it keeps them up to date), or, if they never
  // move, a prediction of his travel from the spec.
  const S = {
    on: false, f: 0, evF: 0, evClock: 0, yaw: 0,
    at0: new THREE.Vector3(), b0: new THREE.Vector3(), b1: new THREE.Vector3(), l0: new THREE.Vector3(), l1: new THREE.Vector3(), target: new THREE.Vector3(),
    refs: { at: null, L: null, R: null }, snap: { at: new THREE.Vector3(), L: new THREE.Vector3(), R: new THREE.Vector3() }, snapF: { at: 0, L: 0, R: 0 }, live: { at: false, L: false, R: false },
  };
  const H = 3.0;
  function bodyAt(f, out) {
    if (f < 30) return out.copy(S.at0);
    if (f < 38) return out.copy(S.b0).lerp(S.b1, easeOut3((f - 30) / 8));
    if (f < 66) return out.copy(S.b1);
    if (f < 94) {
      const s = f < 86 ? 0.8 * easeOut3((f - 66) / 20) : 0.8 + 0.2 * ((f - 86) / 8);
      const h = f < 76 ? H * easeOut3((f - 66) / 10) : f < 86 ? H * (1 - 0.05 * (f - 76) / 10) : H * 0.95 * (1 - ((f - 86) / 8) ** 2);
      out.copy(S.l0).lerp(S.l1, s); out.y += h; return out;
    }
    return out.copy(S.l1);
  }
  const _b0 = new THREE.Vector3(), _b1 = new THREE.Vector3();
  /** Where a part of him is now: his feet ('at'), or a hand ('L', 'R'). */
  function where(part, out) {
    const ref = S.refs[part];
    if (ref && !S.live[part] && ref.distanceToSquared(S.snap[part]) > 1e-8) S.live[part] = true;
    if (ref && S.live[part]) return out.copy(ref);
    // (not live: where it was, carried as far as he has gone since)
    return out.copy(S.snap[part]).add(bodyAt(S.f, _b0)).sub(bodyAt(S.snapF[part], _b1));
  }
  const fwdOf = (yaw, out) => out.set(Math.sin(yaw), 0, Math.cos(yaw));
  const rightOf = (yaw, out) => out.set(-Math.cos(yaw), 0, Math.sin(yaw));
  function take(d, name) {
    S.f = S.evF = d.frame ?? S.f; S.evClock = clock; if (name !== 'end') S.on = true;
    if (d.yaw != null) S.yaw = d.yaw;
    if (d.target) S.target.copy(d.target);
    for (const [k, v] of [['at', d.at], ['L', d.hand?.L], ['R', d.hand?.R]]) {
      if (!v) continue;
      if (S.refs[k] !== v) { S.refs[k] = v; S.live[k] = false; }
      S.snap[k].copy(v); S.snapF[k] = S.f;
    }
    void name;
  }

  // ---- the light riding the effects -------------------------------------------------------------------------------
  const light = { x: 0, y: -999, z: 0, r: 14, c: [2.6, 0.9, 0.25], power: 0 };
  const lamps = Array.from({ length: 6 }, () => ({ t0: -99, p: new THREE.Vector3(), anchor: 'P', power: 0, decay: 4, hold: 0, r: 10, c: [2.6, 0.9, 0.25], flick: 0, rise: 0 }));
  let lampN = 0;
  function lamp(p, power, { hold = 0, decay = 5, r = 10, c = [2.6, 0.9, 0.25], anchor = 'P', flick = 0, rise = 0 } = {}) {
    const L = lamps[lampN]; lampN = (lampN + 1) % lamps.length;
    Object.assign(L, { t0: clock, power, hold, decay, r, c, anchor, flick, rise }); L.p.copy(p); return L;
  }
  function updateLight() {
    let best = 0, bl = null;
    for (const L of lamps) {
      const t = clock - L.t0; if (t < 0) continue;
      let k = L.rise > 0 ? Math.min(1, t / L.rise) : 1;
      k *= t < L.hold ? 1 : Math.exp(-(t - L.hold) * L.decay);
      if (L.flick) k *= 1 - L.flick * 0.5 * (1 + Math.sin(clock * 37 + L.t0 * 5) * Math.sin(clock * 23));
      const pw = L.power * k;
      if (pw > best) { best = pw; bl = L; }
    }
    if (!bl || best < 0.01) { light.power = 0; light.y = -999; return; }
    const p = bl.anchor === 'P' ? bl.p : bl.anchor === 'F' ? where('L', tv[6]).add(where('R', tv[7])).multiplyScalar(0.5) : where(bl.anchor, tv[6]);
    light.x = p.x; light.y = p.y; light.z = p.z; light.r = bl.r; light.c = bl.c; light.power = best;
  }

  // ---- the beats' own running work (what has to be done every frame while they last) ------------------------------
  const run = {
    kindle: { on: false, acc: 0 }, pullPalm: { on: false, acc: 0 },
    line: { on: false, drawing: false, last: new THREE.Vector3(), segs: new Int32Array(64), n: 0, until: 0, drip: 0, t0: 0, synth: false },
    sweep: { on: false, t0: 0, dur: 0.113, th0: 0, sweep: 0, C: new THREE.Vector3(), F: new THREE.Vector3(), R: new THREE.Vector3(), cut: false, spk: 0, emitted: 0 },
    gather: { on: false, acc: 0, rings: 0 },
    dive: { on: false, lastL: new THREE.Vector3(), lastR: new THREE.Vector3() },
    embers: { on: false, t0: 0, C: new THREE.Vector3(), acc: 0 },
    markRun: { on: false, t0: 0, flashed: false },
  };
  const ARC = CRESCENT.arc * Math.PI / 180, ARC0 = -ARC / 2;

  function glint(slot, kind, anchor, at, size, size1, dur, c, { toward = 5, flashAt = -1, off = null } = {}) {
    const g = glints.slots[slot];
    Object.assign(g, { on: true, kind, anchor, t0: clock, dur, size, size1, c, toward, flashAt });
    if (at) g.at.copy(at);
    if (off) g.off.copy(off); else g.off.set(0, 0, 0);
    return g;
  }

  // ---- a burst of ground: crater, cracks, dust, debris, smoke -----------------------------------------------------
  function groundBurst(c, { r = 1.2, cracks = 6, crackLen = 1.4, debrisN = 10, debrisV = 6, back = null, smokeN = 3, dust = 2.6, hot = 1, scorch = true } = {}) {
    const gy = ground(c.x, c.z);
    hv[0].set(c.x, gy, c.z);
    if (scorch) { const s = scorches.reduce((a, b) => (a.until < b.until ? a : b)); s.u.uHot.value = hot; s.lay(hv[0], 2.6, r / 1.6); }
    for (let i = 0; i < cracks; i++) {
      const a0 = (i / cracks) * TAU + rr(-0.3, 0.3); let px = c.x + Math.cos(a0) * 0.15, pz = c.z + Math.sin(a0) * 0.15, a = a0;
      const seg = 3, L = crackLen * rr(0.6, 1.1);
      for (let s = 0; s < seg; s++) {
        a += rr(-0.45, 0.45); const qx = px + Math.cos(a) * L / seg, qz = pz + Math.sin(a) * L / seg;
        hv[1].set(px, ground(px, pz) + 0.03, pz); hv[2].set(qx, ground(qx, qz) + 0.03, qz);
        strokes.add(hv[1], hv[2], 2.2, 0.05 * (1 - s / seg) + 0.012, STROKE.crack, { delay: s * 0.025, draw: 0.03, w1: 0.6 });
        px = qx; pz = qz;
      }
    }
    for (let i = 0; i < debrisN; i++) {
      const a = rr(0, TAU); let vx = Math.cos(a), vz = Math.sin(a);
      if (back) { vx = vx * 0.5 + back.x; vz = vz * 0.5 + back.z; }
      const sp = debrisV * rr(0.4, 1);
      hv[1].set(c.x + vx * 0.2, gy + 0.1, c.z + vz * 0.2); hv[2].set(vx * sp * 0.6, sp * rr(0.6, 1.1), vz * sp * 0.6);
      debris.add(hv[1], hv[2], rr(1.6, 2.6), rr(0.04, 0.12), gy);
    }
    for (let i = 0; i < 14; i++) {
      const a = rr(0, TAU), sp = rr(3, 7);
      sparks.emit(c.x, gy + 0.05, c.z, Math.cos(a) * sp, rr(1.5, 4), Math.sin(a) * sp, rr(0.5, 0.9), 0.012, 0.6, 0.6, 1.2, SPARK.grit);
    }
    hv[1].set(c.x, gy + 0.06, c.z);
    rings.add(hv[1], UP, 0.42, 0.3, dust, 0.35, RING.dust, { ease: 2.5 });
    rings.add(hv[1], UP, 0.2, 0.4, dust * 1.25, 0.03, RING.shock, { intensity: 0.45 });
    smokeAround(c, gy, smokeN, r * 0.6, 0.3, 0.85, back, 0.5);
  }
  // smoke, but never between the eye and him: the puffs on the eye's side are left out
  function smokeAround(c, gy, n, r, s0, s1, back, heat, alpha = 1) {
    const cx = camera.position.x - c.x, cz = camera.position.z - c.z, cl = Math.hypot(cx, cz) || 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rr(-0.4, 0.4); let dx = Math.cos(a), dz = Math.sin(a);
      if (back) { dx = dx * 0.4 + back.x; dz = dz * 0.4 + back.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
      const toEye = (dx * cx + dz * cz) / cl;
      if (toEye > 0.55) continue;
      hv[3].set(c.x + dx * r, gy + s0 * 0.45, c.z + dz * r); hv[4].set(dx * rr(0.6, 1.4), rr(0.4, 1.0), dz * rr(0.6, 1.4));
      smoke.add(hv[3], hv[4], rr(0.9, 1.3), s0, s1 * (toEye > 0.2 ? 0.7 : 1), heat, { alpha });
    }
  }
  // speed lines past him: `n` white lines, moving at v, about his body
  function speedLines(c, n, vx, vy, vz, { r = 0.8, h0 = 0.3, h1 = 2.4, life = 0.22 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rr(0, TAU), rad = r * rr(0.8, 1.4);
      sparks.emit(c.x + Math.cos(a) * rad, c.y + rr(h0, h1), c.z + Math.sin(a) * rad, vx * rr(0.8, 1.2), vy * rr(0.8, 1.2), vz * rr(0.8, 1.2), life, 0.008, 0.05, 0, 7, SPARK.wind, rr(0, 0.05));
    }
  }

  // ----------------------------------------------------------------------------------------------------------------
  const ON = {
    regard(d) {
      S.on = true; S.at0.copy(d.at); S.b0.copy(d.at); S.b1.copy(d.at); S.l0.copy(d.at); S.l1.copy(d.at);
      const gy = ground(d.at.x, d.at.z);
      for (let i = 0; i < 10; i++) {
        const a = rr(0, TAU), r = rr(0.3, 0.9);
        sparks.emit(d.at.x + Math.cos(a) * r, gy + rr(0.05, 0.4), d.at.z + Math.sin(a) * r, Math.cos(a) * rr(0.4, 1.0), rr(0.2, 0.6), Math.sin(a) * rr(0.4, 1.0), rr(1.4, 2.2), 0.03, 0, -0.02, 1.5, SPARK.ash);
      }
      tv[0].set(d.at.x, gy + 0.05, d.at.z);
      rings.add(tv[0], UP, 0.6, 0.3, 1.7, 0.3, RING.dust, { intensity: 0.6, ease: 2 });
    },
    kindle() {
      // heat running down the forearm to the fingers; the pilot flame at the two raised fingers
      run.kindle.on = true; run.kindle.acc = 0;
      glint(G.pilot, 2, 'R', null, 0.05, 0.11, 24 / FPS, [3.0, 1.2, 0.3], { toward: 1, off: tv[0].set(0, 0.1, 0) });
      const hand = where('R', tv[1]), body = where('at', tv[2]);
      rightOf(S.yaw, tv[3]);
      tv[4].copy(body).addScaledVector(tv[3], 0.5).setY(body.y + 2.1).lerp(hand, 0.5); // the elbow, about
      for (let i = 0; i < 3; i++) {
        tv[5].set(rr(-0.04, 0.04), rr(-0.04, 0.04), rr(-0.04, 0.04));
        tv[6].copy(tv[4]).add(tv[5]); tv[7].copy(hand).add(tv[5]).setY(hand.y + 0.08);
        strokes.add(tv[6], tv[7], 0.32, 0.018, STROKE.trail, { delay: i * 0.05, draw: 0.1 });
      }
      lamp(hand, 0.35, { anchor: 'R', hold: 0.9, decay: 1.5, r: 6, flick: 0.4, rise: 0.15 });
    },
    load(d) {
      // the ground tell: under his rear foot, cracks dull and brightening until he goes; the dust drawn in to him
      const body = where('at', tv[0]); fwdOf(S.yaw, tv[1]);
      tv[2].copy(body).addScaledVector(tv[1], -0.45); const gy = ground(tv[2].x, tv[2].z); tv[2].y = gy;
      const blowAt = clock + (30 - d.frame) / FPS;
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * TAU + rr(-0.3, 0.3); let px = tv[2].x, pz = tv[2].z, a = a0;
        for (let s = 0; s < 3; s++) {
          a += rr(-0.5, 0.5); const L = rr(0.3, 0.55), qx = px + Math.cos(a) * L, qz = pz + Math.sin(a) * L;
          tv[3].set(px, ground(px, pz) + 0.03, pz); tv[4].set(qx, ground(qx, qz) + 0.03, qz);
          strokes.add(tv[3], tv[4], 2.4, 0.045 * (1 - s / 3) + 0.01, STROKE.charge, { delay: s * 0.08 + i * 0.015, draw: 0.12, w1: 0.6, cut: blowAt });
          px = qx; pz = qz;
        }
      }
      for (let i = 0; i < 16; i++) {
        const a = rr(0, TAU), r = rr(1.4, 2.6), life = rr(0.3, 0.42), k = 4;
        const sp = r * k / (1 - Math.exp(-k * life));
        sparks.emit(tv[2].x + Math.cos(a) * r, gy + rr(0.03, 0.25), tv[2].z + Math.sin(a) * r, -Math.cos(a) * sp, 0, -Math.sin(a) * sp, life, 0.014, 0.08, 0, k, SPARK.grit, rr(0, 0.3));
      }
      tv[5].set(tv[2].x, gy + 0.05, tv[2].z);
      rings.add(tv[5], UP, 0.36, 2.2, 0.35, 0.05, RING.heat, { intensity: 0.8, ease: 1.6 });
      rings.add(tv[5], UP, 0.36, 2.0, 0.3, 0.28, RING.dust, { intensity: 0.7, delay: 0.1, ease: 1.6 });
      const L = lamp(tv[2], 0.5, { hold: 0.4, decay: 6, r: 5, rise: 0.4, flick: 0.2 }); L.p.y += 0.2;
    },
    burst(d) {
      // the ground crossed in one burst: from here to 2.2 m short of them (as the warp has it)
      const start = where('at', _start);
      S.b0.copy(start); S.l0.copy(start);
      tv[1].copy(S.target).sub(start).setY(0); const dist = tv[1].length(); tv[1].normalize();
      const travel = clamp(dist - 2.2, 0, 11);
      S.b1.copy(start).addScaledVector(tv[1], travel); S.b1.y = ground(S.b1.x, S.b1.z); S.l0.copy(S.b1); S.l1.copy(S.target);
      _back.copy(tv[1]).multiplyScalar(-1);
      groundBurst(start, { r: 1.3, cracks: 5, crackLen: 1.0, debrisN: 12, debrisV: 6, back: _back, smokeN: 4, dust: 2.4 });
      // the skid of his going, scorched along the ground; speed lines behind him at head, chest and hip
      const gy = ground(start.x, start.z), dur = 8 / FPS;
      tv[3].copy(start).setY(gy + 0.03); tv[4].copy(S.b1).setY(ground(S.b1.x, S.b1.z) + 0.03);
      strokes.add(tv[3], tv[4], 1.8, 0.12, STROKE.skid, { draw: dur * 0.9, w1: 0.5 });
      rightOf(S.yaw, tv[5]);
      for (const [h, side, w] of [[2.35, 0.15, 0.03], [1.55, -0.35, 0.04], [1.0, 0.4, 0.03], [0.55, -0.2, 0.02]]) {
        tv[6].copy(start).addScaledVector(tv[5], side).setY(gy + h); tv[7].copy(S.b1).addScaledVector(tv[5], side).setY(S.b1.y + h);
        tv[7].addScaledVector(tv[1], -0.9);
        strokes.add(tv[6], tv[7], 0.3, w, STROKE.trail, { draw: dur, w1: 1.6 });
      }
      lamp(start, 0.8, { decay: 6, r: 7 }).p.y += 0.3;
    },
    'warn:palm'() {
      // the glint at the palm: a star growing for 0.33 s, then two frames of white just before it lands
      glint(G.palm, 0, 'R', null, 0.22, 0.5, 12 / FPS, [3.2, 1.6, 0.6], { toward: 6, flashAt: 10 / FPS });
      run.pullPalm.on = true; run.pullPalm.acc = 0;
    },
    arrive(d) {
      S.b1.copy(d.at); S.l0.copy(d.at);
      const gy = ground(d.at.x, d.at.z); fwdOf(S.yaw, tv[1]);
      tv[2].copy(d.at).addScaledVector(tv[1], -1.1).setY(gy + 0.03); tv[3].copy(d.at).addScaledVector(tv[1], 0.35).setY(gy + 0.03);
      strokes.add(tv[2], tv[3], 1.4, 0.16, STROKE.skid, { draw: 0.06, w1: 0.8 });
      for (let i = 0; i < 12; i++) {
        const a = rr(-0.7, 0.7), sp = rr(3, 6.5); const dx = tv[1].x * Math.cos(a) - tv[1].z * Math.sin(a), dz = tv[1].x * Math.sin(a) + tv[1].z * Math.cos(a);
        sparks.emit(tv[3].x, gy + 0.05, tv[3].z, dx * sp, rr(1.2, 3), dz * sp, rr(0.45, 0.8), 0.013, 0.5, 0.7, 1.5, SPARK.grit);
      }
      for (let i = 0; i < 4; i++) { tv[4].copy(tv[3]); tv[5].set(tv[1].x * rr(2, 4) + rr(-1, 1), rr(2, 4), tv[1].z * rr(2, 4) + rr(-1, 1)); debris.add(tv[4], tv[5], 1.8, rr(0.04, 0.08), gy); }
      tv[6].copy(tv[3]).setY(gy + 0.05);
      rings.add(tv[6], UP, 0.35, 0.3, 1.6, 0.25, RING.dust, { intensity: 0.7 });
      smokeAround(tv[3], gy, 2, 0.4, 0.25, 0.6, tv[1], 0.2, 0.7);
    },
    'hit:palm'() {
      // SUNDERING PALM: driven through them
      glints.slots[G.palm].on = false; run.pullPalm.on = false;
      const hand = where('R', tv[0]), body = where('at', tv[1]);
      tv[2].copy(S.target).sub(body).setY(0); if (tv[2].lengthSq() < 1e-4) fwdOf(S.yaw, tv[2]); tv[2].normalize();
      const F = tv[2], P = tv[3].copy(hand).addScaledVector(F, 0.2);
      glint(G.flash, 1, 'P', P, 0.32, 0.42, 0.1, [7, 5.5, 4], { toward: 6 });
      for (let i = 0; i < 3; i++) {
        tv[4].copy(P).addScaledVector(F, 0.3 + i * 0.55);
        rings.add(tv[4], F, 0.11 + i * 0.03, 0.1, 0.45 + i * 0.25, 0.028 - i * 0.006, RING.shock, { delay: i * 0.02, intensity: 1.3 - i * 0.3 });
      }
      rightOf(Math.atan2(F.x, F.z), tv[5]);
      for (let i = 0; i < 16; i++) {
        const sp = rr(18, 28), a = rr(-0.35, 0.35), b = rr(-0.25, 0.3);
        const dx = F.x * Math.cos(a) + tv[5].x * Math.sin(a), dz = F.z * Math.cos(a) + tv[5].z * Math.sin(a);
        sparks.emit(P.x + rr(-0.1, 0.1), P.y + rr(-0.15, 0.15), P.z + rr(-0.1, 0.1), dx * sp, b * sp, dz * sp, rr(0.16, 0.24), 0.01, 0.045, 0, 8, SPARK.wind);
      }
      for (let i = 0; i < 22; i++) {
        const sp = rr(5, 12), a = rr(-0.9, 0.9), b = rr(-0.2, 0.9);
        const dx = F.x * Math.cos(a) + tv[5].x * Math.sin(a), dz = F.z * Math.cos(a) + tv[5].z * Math.sin(a);
        sparks.emit(P.x, P.y, P.z, dx * sp, b * sp, dz * sp, rr(0.18, 0.36), 0.012, 0.035, 1, 3, SPARK.spark);
      }
      // the sunder: a crack driven along the ground under the blow
      const gy = ground(P.x, P.z);
      let px = body.x + F.x * 0.6, pz = body.z + F.z * 0.6, a = Math.atan2(F.z, F.x);
      for (let s = 0; s < 6; s++) {
        a += rr(-0.3, 0.3); const L = rr(0.35, 0.6), qx = px + Math.cos(a) * L, qz = pz + Math.sin(a) * L;
        tv[6].set(px, ground(px, pz) + 0.03, pz); tv[7].set(qx, ground(qx, qz) + 0.03, qz);
        strokes.add(tv[6], tv[7], 1.8, 0.06 * (1 - s / 7) + 0.012, STROKE.crack, { delay: s * 0.018, draw: 0.02, w1: 0.8 });
        if (s === 2 || s === 4) { const b2 = a + (rnd() > 0.5 ? 0.8 : -0.8); tv[6].copy(tv[7]); tv[7].set(qx + Math.cos(b2) * 0.4, 0, qz + Math.sin(b2) * 0.4); tv[7].y = ground(tv[7].x, tv[7].z) + 0.03; strokes.add(tv[6], tv[7], 1.6, 0.025, STROKE.crack, { delay: s * 0.018 + 0.02, draw: 0.03, w1: 0.4 }); }
        px = qx; pz = qz;
      }
      void gy;
      lamp(P, 1.3, { hold: 0.04, decay: 7, r: 9, c: [2.8, 1.5, 0.6] });
    },
    line(d) {
      // the fingertips draw: recorded from the hand as it goes (or, if his hand is not live, along his arm's sweep)
      const L = run.line;
      Object.assign(L, { on: true, drawing: true, n: 0, until: clock + (63 - d.frame) / FPS + 0.7, drip: 0, t0: clock, synth: !S.live.R });
      where('R', L.last);
      lamp(L.last, 0.45, { anchor: 'R', hold: 0.4, decay: 1.2, r: 6, flick: 0.3, rise: 0.06 });
    },
    'warn:crescent'(d) {
      glint(G.tip, 0, 'R', null, 0.28, 0.34, 8 / FPS, [3.4, 1.5, 0.45], { toward: 4 });
      // the crescent is timed from here: its edge passes the line first (61–62: the flash just before contact) and
      // comes round onto them at 63
      const sw = run.sweep, body = where('at', tv[0]);
      tv[1].copy(S.target).sub(body).setY(0); if (tv[1].lengthSq() < 1e-4) fwdOf(S.yaw, tv[1]); tv[1].normalize();
      sw.F.copy(tv[1]); rightOf(Math.atan2(tv[1].x, tv[1].z), sw.R);
      sw.C.copy(body); sw.C.y = ground(body.x, body.z);
      sw.dur = 3.4 / FPS; sw.th0 = ARC0; sw.sweep = ARC;
      sw.t0 = clock + (63 - d.frame) / FPS - sw.dur * 0.5;
      sw.on = true; sw.cut = false; sw.spk = 0;
    },
    coil(d) {
      // (he glides in the coil (king-verdict.js warp.coil), told every frame until the crescent is aimed: the sweep is
      // laid about where he is then, the way he faces, as the blow is judged)
      const sw = run.sweep;
      if (!sw.on || sw.cut) return;
      const body = where('at', tv[0]);
      fwdOf(d.yaw ?? S.yaw, sw.F); rightOf(d.yaw ?? S.yaw, sw.R);
      sw.C.copy(body); sw.C.y = ground(body.x, body.z);
    },
    'hit:crescent'() {
      // (the sweep itself runs on its own clock from 'warn:crescent'; here the edge passes them: the light on it)
      const sw = run.sweep;
      tv[0].copy(sw.C).addScaledVector(sw.F, 2.5); tv[0].y += 1.1;
      lamp(tv[0], 1.0, { hold: 0.05, decay: 6, r: 10, c: [2.8, 1.3, 0.4] });
      glints.slots[G.tip].on = false;
    },
    leap(d) {
      S.l0.copy(d.at); S.l1.copy(d.target ?? S.target);
      groundBurst(d.at, { r: 1.6, cracks: 7, crackLen: 1.5, debrisN: 14, debrisV: 7, smokeN: 5, dust: 3.4 });
      speedLines(d.at, 12, 0, 26, 0, { r: 0.7, h0: 0.2, h1: 2.6, life: 0.26 });
      lamp(tv[0].copy(d.at).setY(d.at.y + 0.3), 0.9, { decay: 6, r: 8 });
    },
    mark(d) {
      // where he will land, 0.6 s before it: read first, and before anything else
      const m = d.mark ?? d.target; S.l1.copy(m);
      tv[0].copy(m); tv[0].y = ground(m.x, m.z);
      mark.u.uDur.value = (94 - d.frame) / FPS; mark.u.uOff.value = 1e9; mark.u.uFlash.value = 0;
      mark.lay(tv[0], (94 - d.frame) / FPS + 0.3);
      curtain.u.uC.value.copy(tv[0]); curtain.mesh.visible = true;
      run.markRun.on = true; run.markRun.t0 = clock; run.markRun.flashed = false;
      // the fault forming under it: red lines out from the middle
      for (let i = 0; i < 9; i++) {
        let px = m.x, pz = m.z, a = (i / 9) * TAU + rr(-0.2, 0.2);
        for (let s = 0; s < 4; s++) {
          a += rr(-0.35, 0.35); const L = rr(0.85, 1.15), qx = px + Math.cos(a) * L, qz = pz + Math.sin(a) * L;
          tv[1].set(px, ground(px, pz) + 0.035, pz); tv[2].set(qx, ground(qx, qz) + 0.035, qz);
          strokes.add(tv[1], tv[2], mark.u.uDur.value + 0.12, 0.04 * (1 - s / 5), STROKE.mark, { delay: 0.04 + s * 0.07, draw: 0.08, w1: 0.7 });
          px = qx; pz = qz;
        }
      }
      tv[3].copy(tv[0]); tv[3].y += 0.06;
      rings.add(tv[3], UP, 0.25, 0.6, 4.5, 0.06, RING.heat, { intensity: 1.2, ease: 3 });
      lamp(tv[3].setY(tv[0].y + 0.6), 0.35, { hold: 0.6, decay: 8, r: 7, c: [2.8, 0.3, 0.08], rise: 0.1 });
    },
    gather(d) {
      run.gather.on = true; run.gather.acc = 0; run.gather.rings = 0;
      const dur = (86 - d.frame) / FPS;
      glint(G.fistL, 2, 'L', null, 0.1, 0.24, dur, [4.0, 2.2, 0.8], { toward: 2 });
      glint(G.fistR, 2, 'R', null, 0.1, 0.24, dur, [4.0, 2.2, 0.8], { toward: 2 });
      lamp(where('R', tv[0]), 0.9, { anchor: 'F', hold: dur + 0.27, decay: 8, r: 9, rise: dur, flick: 0.15 });
    },
    dive(d) {
      run.gather.on = false;
      run.dive.on = true; where('L', run.dive.lastL); where('R', run.dive.lastR);
      for (const s of [G.fistL, G.fistR]) { const g = glints.slots[s]; g.t0 = clock - g.dur; g.dur = (94 - d.frame) / FPS + g.dur; g.size = g.size1; }
      speedLines(where('at', tv[0]), 14, 0, -30, 0, { r: 0.9, h0: 0.0, h1: 3.0, life: 0.2 });
    },
    'hit:verdict'(d) {
      // the blow: the impact frames, and the white-hot flash at his fists
      run.dive.on = false;
      for (const s of [G.fistL, G.fistR]) glints.slots[s].on = false;
      // (one full-screen impact sequence a moment: the dive slipped at the instant (VERDICT BROKEN) is the feel
      // director's when it has taken slips over (?feel, the Gym): its answer is the held, drained world now and the
      // frames of ink on her follow-up's contact, inside its flash budget and clarity guard, so these stand down; the
      // flash at his fists stays. Anywhere else, and for a dive that lands or is only dashed out of, they are the moment's)
      if (inkFrames && !(d.broken && feelBus.owns('perfectSlip'))) ink.at = real;
      where('L', tv[0]).add(where('R', tv[1])).multiplyScalar(0.5);
      tv[0].y = Math.max(tv[0].y, ground(d.at.x, d.at.z) + 0.25);
      glint(G.flash2, 1, 'P', tv[0], 0.6, 0.85, 0.12, [7, 5.5, 4], { toward: 8 });
      mark.u.uOff.value = clock;
      run.markRun.on = false;
      lamp(tv[0], 2.0, { hold: 0.06, decay: 2.2, r: 16, c: [2.8, 1.3, 0.4] });
    },
    impact(d) {
      // the ground: the crater, cracks racing out to the ring, the fault-fire standing up along it, and the rest
      const c = d.at, gy = ground(c.x, c.z); S.l1.copy(c);
      tv[0].set(c.x, gy, c.z);
      crater.lay(tv[0], 3.6);
      wall.u.uC.value.copy(tv[0]); wall.u.uT0.value = clock; wall.mesh.visible = true; wall.until = clock + 2.0;
      for (let i = 0; i < 13; i++) {
        let px = c.x, pz = c.z, a = (i / 13) * TAU + rr(-0.2, 0.2), r = 0;
        for (let s = 0; s < 6 && r < 4.6; s++) {
          a += rr(-0.4, 0.4); const L = rr(0.65, 0.95), qx = px + Math.cos(a) * L, qz = pz + Math.sin(a) * L;
          tv[1].set(px, ground(px, pz) + 0.03, pz); tv[2].set(qx, ground(qx, qz) + 0.03, qz);
          strokes.add(tv[1], tv[2], 3.4, 0.085 * (1 - s / 7) + 0.015, STROKE.crack, { delay: s * 0.012, draw: 0.012, w1: 0.75 });
          if (rnd() < 0.45) { const b = a + (rnd() > 0.5 ? 1 : -1) * rr(0.5, 0.9); tv[3].set(qx + Math.cos(b) * L * 0.6, 0, qz + Math.sin(b) * L * 0.6); tv[3].y = ground(tv[3].x, tv[3].z) + 0.03; strokes.add(tv[2], tv[3], 3.0, 0.03, STROKE.crack, { delay: s * 0.012 + 0.012, draw: 0.02, w1: 0.3 }); }
          px = qx; pz = qz; r = Math.hypot(px - c.x, pz - c.z);
        }
      }
      tv[4].set(c.x, gy + 0.07, c.z);
      rings.add(tv[4], UP, 0.34, 0.6, 10, 0.06, RING.shock, { intensity: 1.2, ease: 2.6 });
      rings.add(tv[4], UP, 0.55, 0.8, 7.5, 0.6, RING.dust, { intensity: 1, ease: 2.2, delay: 0.03 });
      rings.add(tv[4], UP, 0.3, 4.3, 5.2, 0.12, RING.heat, { intensity: 1.4, ease: 2, delay: 0.04 });
      for (let i = 0; i < 26; i++) {
        const a = rr(0, TAU), r = rr(0.2, 1.2), sp = rr(3, 9);
        tv[5].set(c.x + Math.cos(a) * r, gy + 0.1, c.z + Math.sin(a) * r); tv[6].set(Math.cos(a) * sp * 0.6, sp * rr(0.6, 1.2), Math.sin(a) * sp * 0.6);
        debris.add(tv[5], tv[6], rr(2, 3.2), rr(0.05, 0.16), gy);
      }
      for (let i = 0; i < 16; i++) {
        const a = rr(0, TAU); tv[5].set(c.x + Math.cos(a) * 4.5, 0, c.z + Math.sin(a) * 4.5); tv[5].y = ground(tv[5].x, tv[5].z) + 0.1;
        tv[6].set(Math.cos(a) * rr(1, 3), rr(3, 6), Math.sin(a) * rr(1, 3)); debris.add(tv[5], tv[6], rr(1.8, 2.6), rr(0.04, 0.1), tv[5].y - 0.1, rr(0, 0.06));
      }
      for (let i = 0; i < 36; i++) {
        const a = rr(0, TAU), sp = rr(6, 14), b = rr(0.4, 1.2);
        sparks.emit(c.x, gy + 0.3, c.z, Math.cos(a) * sp, b * sp, Math.sin(a) * sp, rr(0.4, 0.9), 0.014, 0.035, 1, 1.6, SPARK.spark);
      }
      smokeAround(c, gy, 12, 4.6, 0.45, 1.15, null, 1.0);
      run.embers.on = true; run.embers.t0 = clock; run.embers.C.copy(tv[0]); run.embers.acc = 0;
      lamp(tv[4].setY(gy + 1.0), 1.0, { hold: 0.4, decay: 1.1, r: 14, c: [2.6, 0.85, 0.2], flick: 0.25 });
    },
    rise() {
      const gy = S.l1.y;
      for (const side of ['L', 'R']) {
        const h = where(side, tv[0]);
        for (let i = 0; i < 3; i++) { tv[1].copy(h).setY(gy + 0.1); tv[2].set(rr(-1, 1), rr(1.5, 3), rr(-1, 1)); debris.add(tv[1], tv[2], 1.6, rr(0.03, 0.06), gy); }
        for (let i = 0; i < 5; i++) sparks.emit(h.x + rr(-0.1, 0.1), h.y + rr(0, 0.2), h.z + rr(-0.1, 0.1), rr(-0.3, 0.3), rr(0, 0.6), rr(-0.3, 0.3), rr(0.5, 0.9), 0.01, 0.1, 0.5, 1, SPARK.ember, rr(0, 0.6));
      }
      for (let i = 0; i < 18; i++) {
        const a = rr(0, TAU), r = rr(0.5, 5);
        sparks.emit(S.l1.x + Math.cos(a) * r, gy + rr(2.5, 4.5), S.l1.z + Math.sin(a) * r, rr(-0.2, 0.2), rr(-0.6, -0.3), rr(-0.2, 0.2), rr(2.2, 3.2), 0.035, 0, 0.02, 0.5, SPARK.ash, rr(0, 1.2));
      }
    },
    end() { S.on = false; run.embers.on = false; },
  };

  // ----------------------------------------------------------------------------------------------------------------
  function updateRuns(dt) {
    const f = S.f;
    // kindle: ember crawling up the forearm until he goes
    if (run.kindle.on) {
      if (f >= 31) { run.kindle.on = false; glints.slots[G.pilot].on = false; }
      else {
        run.kindle.acc += dt * (f < 18 ? 14 : 26);
        const hand = where('R', tv[0]), body = where('at', tv[1]); rightOf(S.yaw, tv[2]);
        tv[3].copy(body).addScaledVector(tv[2], 0.5).setY(body.y + 2.1).lerp(hand, 0.5);
        while (run.kindle.acc >= 1) {
          run.kindle.acc -= 1; const k = rnd();
          tv[4].copy(hand).lerp(tv[3], k);
          sparks.emit(tv[4].x + rr(-0.04, 0.04), tv[4].y + rr(-0.03, 0.03), tv[4].z + rr(-0.04, 0.04), rr(-0.15, 0.15), rr(0.4, 1.0), rr(-0.15, 0.15), rr(0.5, 0.9), 0.009, 0.06, -0.03, 1.5, SPARK.ember);
        }
      }
    }
    // embers drawn into the palm while it is cocked
    if (run.pullPalm.on) {
      if (f >= 45) run.pullPalm.on = false;
      run.pullPalm.acc += dt * 40;
      const hand = where('R', tv[0]);
      while (run.pullPalm.acc >= 1) {
        run.pullPalm.acc -= 1;
        tv[1].set(rr(-1, 1), rr(-0.6, 1), rr(-1, 1)).normalize(); const r = rr(0.6, 1.0), life = rr(0.12, 0.18), k = 3;
        const sp = r * k / (1 - Math.exp(-k * life));
        sparks.emit(hand.x + tv[1].x * r, hand.y + tv[1].y * r, hand.z + tv[1].z * r, -tv[1].x * sp, -tv[1].y * sp, -tv[1].z * sp, life, 0.008, 0.035, 0, k, SPARK.pull);
      }
    }
    // the line: drawn by his fingertips as they go
    const L = run.line;
    if (L.on) {
      if (L.drawing) {
        if (f >= 53.5) L.drawing = false;
        const hand = L.synth ? synthLine((clock - L.t0) / (3.5 / FPS), tv[0]) : where('R', tv[0]);
        if (hand.distanceTo(L.last) > 0.07 && L.n < 64) {
          const i = strokes.add(L.last, hand, L.until - clock, 0.016, STROKE.line);
          L.segs[L.n++] = i;
          L.last.copy(hand);
        }
      }
      // ember dripping off it
      L.drip += dt * 18;
      while (L.drip >= 1 && L.n > 0 && clock < L.until - 0.6) {
        L.drip -= 1; const s = L.segs[Math.floor(rnd() * L.n)], A = strokes.at.aA.array, B = strokes.at.aB.array, k = rnd();
        sparks.emit(A[s * 3] + (B[s * 3] - A[s * 3]) * k, A[s * 3 + 1] + (B[s * 3 + 1] - A[s * 3 + 1]) * k, A[s * 3 + 2] + (B[s * 3 + 2] - A[s * 3 + 2]) * k, rr(-0.1, 0.1), rr(-0.3, 0.1), rr(-0.1, 0.1), rr(0.4, 0.7), 0.008, 0.08, 0.15, 1, SPARK.ember);
      }
      if (clock > L.until) L.on = false;
    }
    // the flash on the line just before contact (61–62), and the crescent
    const sw = run.sweep;
    strokes.mat.uniforms.uLineFlash.value = sw.on ? Math.max(0, 1 - Math.abs(clock - (sw.t0 - 0.02)) / 0.035) : 0;
    if (sw.on) {
      const t = clock - sw.t0;
      if (t >= -0.02 && !sw.cut) {
        // the line is cut where the edge passes it
        sw.cut = true;
        const C = crescent.u;
        C.uC.value.copy(sw.C); C.uF.value.copy(sw.F); C.uR.value.copy(sw.R); C.uTh0.value = sw.th0; C.uSweep.value = sw.sweep; C.uT0.value = sw.t0; C.uDur.value = sw.dur;
        C.uH.value.set(1.02, 1.1, 0.18);
        crescent.mesh.visible = true; crescent.until = sw.t0 + sw.dur + 0.25;
        for (let i = 0; i < L.n; i++) {
          // (recomputed now that the sweep's frame is known)
          const s = L.segs[i], A = strokes.at.aA.array, B = strokes.at.aB.array;
          tv[0].set((A[s * 3] + B[s * 3]) / 2 - sw.C.x, 0, (A[s * 3 + 2] + B[s * 3 + 2]) / 2 - sw.C.z);
          const th = Math.atan2(tv[0].dot(sw.R), tv[0].dot(sw.F));
          strokes.cutAt(s, sw.t0 + clamp((th - sw.th0) / sw.sweep, 0, 1) * sw.dur);
        }
      }
      if (t >= 0 && t < sw.dur + 0.03) {
        // sparks thrown off the edge as it passes, and the grass of the reach stirred
        const k = clamp(t / sw.dur, 0, 1), want = Math.floor(k * 46);
        while (sw.spk < want) {
          sw.spk++; const th = sw.th0 + (sw.spk / 46) * sw.sweep, r = rnd() < 0.8 ? rr(2.3, 3.45) : rr(3.5, 6.8);
          tv[1].copy(sw.F).multiplyScalar(Math.cos(th)).addScaledVector(sw.R, Math.sin(th));
          tv[2].copy(sw.F).multiplyScalar(-Math.sin(th)).addScaledVector(sw.R, Math.cos(th)); // tangent
          const sp = rr(6, 14);
          sparks.emit(sw.C.x + tv[1].x * r, sw.C.y + 1.05 + rr(-0.05, 0.08), sw.C.z + tv[1].z * r, (tv[2].x + tv[1].x * 0.4) * sp, rr(-0.5, 2), (tv[2].z + tv[1].z * 0.4) * sp, rr(0.2, 0.42), 0.011, 0.03, 0.8, 3, SPARK.spark);
        }
      }
      if (t > sw.dur + 0.8) sw.on = false;
    }
    // the fists: embers drawn in, and rings closing on them
    if (run.gather.on) {
      if (f >= 86) run.gather.on = false;
      run.gather.acc += dt * 70;
      while (run.gather.acc >= 1) {
        run.gather.acc -= 1; const hand = where(rnd() > 0.5 ? 'L' : 'R', tv[0]);
        tv[1].set(rr(-1, 1), rr(-1, 0.6), rr(-1, 1)).normalize(); const r = rr(1.0, 1.8), life = rr(0.18, 0.28), k = 3;
        const sp = r * k / (1 - Math.exp(-k * life));
        sparks.emit(hand.x + tv[1].x * r, hand.y + tv[1].y * r, hand.z + tv[1].z * r, -tv[1].x * sp, -tv[1].y * sp, -tv[1].z * sp, life, 0.01, 0.04, 0, k, SPARK.pull);
      }
      const want = f < 77 ? 0 : f < 80 ? 1 : f < 83 ? 2 : 3;
      while (run.gather.rings < want) {
        run.gather.rings++;
        const c = where('L', tv[2]).add(where('R', tv[3])).multiplyScalar(0.5); tv[4].copy(camera.position).sub(c).normalize();
        rings.add(c, tv[4], 0.28, 1.4, 0.12, 0.05, RING.gather, { intensity: 0.8 + 0.3 * run.gather.rings, ease: 1.4 });
      }
    }
    // the dive: the fists leave fire behind them; compression rings below them
    if (run.dive.on) {
      for (const [side, last] of [['L', run.dive.lastL], ['R', run.dive.lastR]]) {
        const h = where(side, tv[0]);
        if (h.distanceTo(last) > 0.12) { strokes.add(last, h, 0.3, 0.07, STROKE.trail, { w1: 1.4 }); last.copy(h); }
      }
      if (rnd() < dt * 22) { const c = where('L', tv[1]).add(where('R', tv[2])).multiplyScalar(0.5); c.y -= 0.4; rings.add(c, UP, 0.14, 0.2, 1.0, 0.035, RING.shock, { intensity: 0.7 }); }
    }
    // the mark: brightening, and white for two frames just before the blow
    if (run.markRun.on) {
      const t = (f - 76) / 18;
      strokes.mat.uniforms.uMarkK.value = clamp(t, 0, 1);
      curtain.u.uK.value = clamp(t * 1.4 + 0.3, 0, 1);
      const fl = f >= 92 && f < 93.6 ? 1 : 0;
      mark.u.uFlash.value = fl; strokes.mat.uniforms.uMarkFlash.value = fl;
    } else { strokes.mat.uniforms.uMarkFlash.value = 0; curtain.u.uK.value = Math.max(0, curtain.u.uK.value - dt * 8); }
    curtain.mesh.visible = curtain.u.uK.value > 0.001;
    // embers out of the cracks through the opening
    if (run.embers.on) {
      const t = clock - run.embers.t0;
      run.embers.acc += dt * 60 * Math.exp(-t * 1.3);
      const C = run.embers.C;
      while (run.embers.acc >= 1) {
        run.embers.acc -= 1; const a = rr(0, TAU), r = rnd() < 0.6 ? rr(4.2, 4.8) : rr(0.3, 4.2);
        sparks.emit(C.x + Math.cos(a) * r, C.y + 0.1, C.z + Math.sin(a) * r, rr(-0.3, 0.3), rr(1.2, 3.2), rr(-0.3, 0.3), rr(0.8, 1.6), 0.012, 0.1, -0.05, 1.2, SPARK.ember);
      }
      if (t > 3) run.embers.on = false;
    }
  }
  // (his fingertips' sweep, when his hand is not there to be read: from before him round to his left side, at the waist)
  function synthLine(k, out) {
    const body = where('at', tv[7]); fwdOf(S.yaw, tv[5]); rightOf(S.yaw, tv[6]);
    const th = (10 - 115 * easeOut3(clamp(k, 0, 1))) * Math.PI / 180;
    return out.copy(body).addScaledVector(tv[5], Math.cos(th) * 1.2).addScaledVector(tv[6], Math.sin(th) * 1.2).setY(body.y + 1.15);
  }

  function updateGlints() {
    const G2 = glints, iP = G2.mesh.geometry.attributes.iP, iC = G2.mesh.geometry.attributes.iC;
    let n = 0;
    for (const g of G2.slots) {
      if (!g.on) continue;
      const t = clock - g.t0;
      if (t > g.dur + 0.12) { g.on = false; continue; }
      const p = g.anchor === 'P' ? tv[0].copy(g.at) : where(g.anchor, tv[0]);
      p.add(g.off);
      let size, k;
      if (g.kind === 1) { size = g.size + (g.size1 - g.size) * easeOut3(clamp(t / g.dur, 0, 1)); k = t < 0.067 ? 1 : Math.exp(-(t - 0.067) * 30); }
      else {
        const u = clamp(t / g.dur, 0, 1);
        size = g.size + (g.size1 - g.size) * u * u; k = Math.min(1, t / 0.05) * (t > g.dur ? Math.max(0, 1 - (t - g.dur) / 0.12) : 1);
        if (g.kind === 0) k *= 0.85 + 0.15 * Math.sin(clock * 40);
      }
      let c = g.c;
      if (g.flashAt >= 0 && t >= g.flashAt && t < g.flashAt + 2 / FPS) { c = [7, 5.5, 4]; size *= 1.7; }
      iP.setXYZW(n, p.x, p.y, p.z, size);
      iC.setXYZW(n, c[0] * k, c[1] * k, c[2] * k, g.kind + 10 * g.toward);
      n++;
    }
    G2.mesh.geometry.instanceCount = n; G2.mesh.visible = n > 0;
    if (n) { iP.needsUpdate = true; iC.needsUpdate = true; }
  }

  const pools = [sparks, strokes, rings, smoke, debris];
  return {
    group, light, stats,
    get inkFrames() { return inkFrames; }, set inkFrames(v) { inkFrames = v; },
    event(name, d = {}) {
      take(d, name);
      const h = ON[name];
      if (h) h(d);
    },
    update(dt, realDt = dt) {
      clock += dt; real += realDt; U.uTime.value = clock;
      if (S.on) S.f = S.evF + (clock - S.evClock) * FPS;
      updateRuns(dt);
      updateGlints();
      updateLight();
      // the impact frames: one black, one white (the eye's time, a frame of the clip's each)
      const it = real - ink.at;
      const mode = ink.at >= 0 && it < 1 / FPS ? 1 : ink.at >= 0 && it < 2 / FPS ? 2 : 0;
      U.uInk.value = mode; ink.dark.visible = mode === 1; ink.white.visible = mode === 2;
      if (mode === 0 && ink.at >= 0 && it >= 2 / FPS) ink.at = -1;
      for (const p of pools) p.flush();
      for (const m of [crater, mark, ...scorches]) if (m.mesh.visible && clock > m.until) m.mesh.visible = false;
      if (crescent.mesh.visible && clock > crescent.until) crescent.mesh.visible = false;
      if (wall.mesh.visible && clock > wall.until) wall.mesh.visible = false;
      stats.calls = group.children.reduce((s, m) => s + (m.visible ? 1 : 0), 0);
    },
    clear() {
      for (const p of pools) p.clear();
      glints.clear();
      for (const m of [crater, mark, ...scorches]) { m.mesh.visible = false; m.until = -1; }
      crescent.mesh.visible = wall.mesh.visible = curtain.mesh.visible = false;
      for (const r of Object.values(run)) r.on = false;
      for (const L of lamps) L.t0 = -99;
      light.power = 0; light.y = -999; ink.at = -1; U.uInk.value = 0; ink.dark.visible = ink.white.visible = false;
      S.on = false;
    },
    /** Everything shown at once (for compiling its shaders before the fight), or put back. */
    warm(on) { for (const m of group.children) m.visible = on; if (!on) this.clear(); },
  };
}

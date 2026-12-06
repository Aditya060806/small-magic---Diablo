// What Orvane's craft is seen by: the lines his edges leave, the fault Sunder drives through the ground, the seam in
// the world he steps through, the lance of the Pyre and the fire it opens into. Each is one pooled mesh,
// made once; nothing is made while he fights.
//
//   cuts      slashes, as lines in the world: drawn out from one end in a few hundredths of a second, and gone. Their own
//             clock goes as the world's does (`step`), so in stopped time they hang where they were cut.
//   fault     Sunder's fault, laid on the ground about a palm: cracks out from it and rings across them, glowing.
//   rift      a seam in the air, dark, its lips glowing like embers: where he comes from and where he goes.
//   arrow     the Pyre: a lance of fire drawn out in his hand; and thrown.
//   blast     the hearth opened: a wall of fire going out over the ground, and the fire it leaves standing.
// And the duel's own signs (below): his floating blades, the fractures he lays to go off later (and the wall of fire
// he sends along the ground), the cues shown on him before a blow, the shards he throws, a parry's sparks, and the
// ash he leaves where he blinked from.
import * as THREE from 'three';
import { AIR, SUN } from './air.js';
import { createBillows } from './billows.js';
import { PROTECT } from './feel/protect.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const shared = (U) => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));

/** The kinds of line: the shimmer that comes before an edge; Rend; Sunder; the Rift; a score left on what is marked for the fire; a crack of the fault. */
export const CUT = { shimmer: 0, rend: 1, sunder: 2, rift: 3, mark: 4, crack: 5 };

export function createCuts(scene, pool = 640) {
  const g = new THREE.InstancedBufferGeometry();
  { const pos = [], idx = [], N = 14; for (let i = 0; i <= N; i++) pos.push(i / N, -1, 0, i / N, 1, 0); for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); }
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(pool * 3), 3), aB = new THREE.InstancedBufferAttribute(new Float32Array(pool * 3), 3);
  const aT = new THREE.InstancedBufferAttribute(new Float32Array(pool * 2).fill(-99), 2), aW = new THREE.InstancedBufferAttribute(new Float32Array(pool).fill(1), 1), aK = new THREE.InstancedBufferAttribute(new Float32Array(pool), 1);
  for (const a of [aA, aB, aT, aW, aK]) a.setUsage(THREE.DynamicDrawUsage);
  Object.entries({ aA, aB, aT, aW, aK }).forEach(([k, a]) => g.setAttribute(k, a));
  g.instanceCount = pool;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
    uniforms: { uClock: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aA; attribute vec3 aB; attribute vec2 aT; attribute float aW; attribute float aK; uniform float uClock;
      varying float vY; varying float vOn; varying float vX; varying float vK; varying float vU; varying float vFlare;
      void main() {
        float age = uClock - aT.x, u = age / max(aT.y, 1e-3);
        // (a slash is there all at once, its line drawn from its first end in two or three hundredths of a second)
        float draw = aK < 0.5 ? 0.12 : aK > 3.5 && aK < 4.5 ? 0.25 : 0.03;
        float head = clamp(age / draw, 0.0, 1.0), on = step(0.0, age) * step(u, 1.0) * step(-50.0, aT.x);
        on *= aK > 3.5 && aK < 4.5 ? (1.0 - smoothstep(0.85, 1.0, u)) : (1.0 - smoothstep(0.25, 1.0, u));
        vec3 p = mix(aA, aA + (aB - aA) * head, position.x);
        // (the shimmer before a slash wavers, as air does over a fire)
        if (aK < 0.5) p += normalize(cross(aB - aA + 1e-4, vec3(0.0, 1.0, 0.0)) + 1e-4) * sin(position.x * 40.0 + uClock * 60.0) * 0.03;
        vec3 across = normalize(cross(aB - aA + 1e-4, cameraPosition - p));
        float flare = 1.0 - smoothstep(0.0, 0.08, age);
        float w = aW * (0.006 + 0.0013 * distance(cameraPosition, p)) * pow(sin(3.14159 * position.x), aK > 2.5 && aK < 3.5 ? 0.35 : 1.4) * (1.0 + 0.7 * flare);
        p += across * position.y * w * on;
        vY = position.y; vOn = on; vX = position.x; vK = aK; vU = u; vFlare = flare;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vY; varying float vOn; varying float vX; varying float vK; varying float vU; varying float vFlare;
      void main() {
        if (vOn <= 0.0) discard;
        float k = 1.0 - abs(vY);
        vec3 c; float a;
        // (none of it glows much: a slash is not seen in flight, only what it leaves, and an instant of it where it cuts)
        if (vK < 0.5) { c = vec3(0.8, 0.8, 0.85); a = 0.06 * smoothstep(0.0, 0.7, k); }
        else if (vK < 1.5) {
          // Rend: a hairline of ash, its edge an ember for an instant: the air parted, and the thing behind it
          c = mix(vec3(0.03, 0.025, 0.022), vec3(1.35, 0.55, 0.16), smoothstep(0.55, 0.85, k)) + vec3(1.2, 0.8, 0.4) * vFlare * pow(k, 6.0);
          a = smoothstep(0.0, 0.3, k) * 0.85;
        } else if (vK < 2.5) {
          // Sunder: broader, molten where it bites, white-hot at its heart for an instant
          c = mix(vec3(0.06, 0.02, 0.0), vec3(1.6, 0.62, 0.12), smoothstep(0.4, 0.8, k)) + vec3(1.6, 1.3, 0.9) * pow(k, 14.0) * vFlare;
          a = smoothstep(0.0, 0.3, k);
        } else if (vK < 3.5) {
          // the Rift: a seam of white fire through everything, its lips orange, cooling to ash at the edge
          c = mix(vec3(0.05, 0.03, 0.02), mix(vec3(1.5, 0.5, 0.08), vec3(2.2, 1.9, 1.4), smoothstep(0.7, 0.95, k)), smoothstep(0.1, 0.45, k)) + vec3(1.0, 0.7, 0.4) * vFlare * k;
          a = smoothstep(0.0, 0.2, k);
        } else if (vK < 4.5) {
          // a score left on what is marked for the fire: charred, its heart an ember
          c = vec3(0.05, 0.025, 0.015) + vec3(0.9, 0.3, 0.05) * smoothstep(0.6, 1.0, k) * (0.75 + 0.25 * sin(vX * 30.0 + vU * 40.0));
          a = smoothstep(0.0, 0.4, k) * 0.85;
        } else { c = mix(vec3(0.035, 0.025, 0.02), vec3(0.9, 0.32, 0.06), smoothstep(0.7, 0.95, k)); a = smoothstep(0.0, 0.4, k) * 0.9; }
        gl_FragColor = vec4(c, a * vOn);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 11; mesh.visible = false;
  scene.add(mesh);
  let n = 0, clock = 0, lastAt = -99;
  return {
    mesh,
    get clock() { return clock; },
    /** A line from a to b, of a kind, so wide, so long lived (s of the world's time); `delay` before it is drawn. */
    add(a, b, kind, wide = 1, life = 0.3, delay = 0) {
      const i = n++ % pool;
      aA.array.set([a.x, a.y, a.z], i * 3); aB.array.set([b.x, b.y, b.z], i * 3);
      aT.array[i * 2] = clock + delay; aT.array[i * 2 + 1] = life; aW.array[i] = wide; aK.array[i] = kind;
      aA.needsUpdate = aB.needsUpdate = aT.needsUpdate = aW.needsUpdate = aK.needsUpdate = true;
      mesh.visible = true; lastAt = Math.max(lastAt, clock + delay + life);
    },
    /** The world's time goes on (none, while it is stopped). */
    step(dt) { clock += dt; mat.uniforms.uClock.value = clock; if (clock > lastAt + 0.1) mesh.visible = false; },
    clear() { aT.array.fill(-99); aT.needsUpdate = true; mesh.visible = false; lastAt = -99; },
  };
}

/** Sunder's fault on the ground: a disc laid on the land where it is (its points set on the ground when it is laid). */
export function createFault(air, scene, world) {
  const U = air.uniforms, N = 48;
  const g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  const own = { uC: { value: new THREE.Vector3() }, uR: { value: 1 }, uGrow: { value: 0 }, uK: { value: 0 }, uSeed: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    uniforms: { ...shared(U), ...own },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: AIR + /* glsl */ `
      uniform vec3 uC; uniform float uR; uniform float uGrow; uniform float uK; uniform float uSeed; varying vec3 vW;
      void main() {
        vec2 q = vW.xz - uC.xz; float r = length(q) / uR, ang = atan(q.y, q.x);
        if (r > 1.0) discard;
        // strands out from the palm, each a little crooked; and rings across them, each pulled in between strands, as a fault's are
        float n = 13.0, s = ang / 6.2832 * n + uSeed;
        float wob = aNoise(vec2(s * 3.0, r * 6.0 + uSeed)) - 0.5;
        float strand = abs(fract(s + wob * 0.18) - 0.5) * 2.0;
        float sag = 0.06 * pow(abs(sin(3.14159 * fract(s))), 1.0);
        float ringR = r + sag, ring = abs(fract(ringR * 7.0 + wob * 0.4) - 0.5) * 2.0;
        float strandLine = 1.0 - smoothstep(0.0, 0.05 + 0.06 * r, (1.0 - strand) * (n * 0.07));
        float ringLine = (1.0 - smoothstep(0.88, 0.96, ring)) * 0.0 + smoothstep(0.92, 0.985, ring) * step(0.08, r);
        float line = max(1.0 - smoothstep(0.0, 0.08, (1.0 - strand) * 3.0 * (0.4 + r)), ringLine);
        line *= step(r, uGrow) * (1.0 - smoothstep(0.85, 1.0, r));
        if (line < 0.02) discard;
        float hot = (1.0 - smoothstep(0.0, 0.15, uGrow - r)) * 1.5 + 0.35;
        vec3 c = mix(vec3(0.03, 0.015, 0.0), vec3(2.6, 0.9, 0.18) * hot, 0.65);
        gl_FragColor = vec4(c, line * uK);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false;
  scene.add(mesh);
  return {
    mesh,
    /** Laid at c, so wide (m): its points set on the ground there. */
    lay(c, r) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = c.x + p.getX(i) * r, z = c.z + p.getZ(i) * r; p.setY(i, world.ground(x, z) + 0.06 - c.y); }
      p.needsUpdate = true;
      mesh.position.set(c.x, c.y, c.z); mesh.scale.set(r, 1, r);
      own.uC.value.copy(c); own.uR.value = r; own.uSeed.value = Math.random() * 10; own.uGrow.value = 0; own.uK.value = 1; mesh.visible = true;
    },
    set grow(v) { own.uGrow.value = v; }, set k(v) { own.uK.value = v; mesh.visible = v > 0.003; },
    hide() { mesh.visible = false; },
  };
}

/** A rent in the world, standing up out of the ground: black, its lips burning red and white. */
export function createRift(scene) {
  const own = { uOpen: { value: 0 }, uNow: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.4, 1, 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: own,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uOpen; uniform float uNow; varying vec2 vU;
      float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
      float n1(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
      void main() {
        float y = vU.y, x = (vU.x - 0.5) * 2.0;
        // (its outline: pointed at both ends, widest a little above the middle, its lips ragged and moving)
        float shape = pow(sin(3.14159 * clamp((y - 0.04) / 0.92, 0.0, 1.0)), 0.7) * (0.85 + 0.15 * sin(y * 9.0));
        float lip = 0.08 * (n1(y * 23.0 + uNow * 7.0) - 0.5) + 0.05 * (n1(y * 61.0 - uNow * 11.0) - 0.5);
        float w = uOpen * shape * 0.9 + lip * uOpen, d = abs(x) - w;
        float edge = 1.0 - smoothstep(0.0, 0.12 + 0.1 * uOpen, abs(d));
        if (d > 0.14 + 0.1 * uOpen) discard;
        vec3 c = d < 0.0 ? vec3(0.0) : vec3(0.0);
        c += vec3(3.0, 1.0, 0.2) * edge + vec3(3.2, 2.8, 2.2) * pow(edge, 6.0);
        float a = d < 0.0 ? 1.0 : edge;
        gl_FragColor = vec4(c, a * smoothstep(0.0, 0.05, uOpen));
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  scene.add(mesh);
  return {
    mesh,
    /** Stood at p (its foot on the ground), turned to face `face` (a point). */
    stand(p, face) { mesh.position.set(p.x, p.y + 2.2, p.z); mesh.lookAt(face.x, p.y + 2.2, face.z); mesh.visible = true; },
    set open(v) { own.uOpen.value = v; mesh.visible = v > 0.002; },
    get open() { return own.uOpen.value; },
    step(t) { own.uNow.value = t; },
    hide() { own.uOpen.value = 0; mesh.visible = false; },
  };
}

/** The Pyre's lance: a core of white fire in a sheath of flame, tongues of it streaming back from its head. */
export function createArrow(air, scene) {
  const U = air.uniforms, LEN = 3.4;
  const own = { uForm: { value: 0 }, uFly: { value: 0 } };
  // (a spindle along +z: its head at +LEN/2)
  const prof = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, y = (t - 0.5) * LEN, r = 0.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) * (1 - 0.6 * t) + 0.012; prof.push(new THREE.Vector2(r, y)); }
  const core = new THREE.LatheGeometry(prof, 20); core.rotateX(Math.PI / 2);
  const sheathProf = prof.map((p) => new THREE.Vector2(p.x * 2.6 + 0.05, p.y));
  const sheath = new THREE.LatheGeometry(sheathProf, 28, 0, Math.PI * 2); sheath.rotateX(Math.PI / 2);
  const make = (geo, outer) => new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: outer ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...shared(U), ...own },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vV; void main() { vL = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: AIR + /* glsl */ `
      uniform float uForm; uniform float uFly; varying vec3 vL; varying vec3 vN; varying vec3 vV;
      void main() {
        float t = vL.z / ${LEN.toFixed(2)} + 0.5;
        // (formed from its head back as it is drawn out of the hands)
        if (t < 1.0 - uForm * 1.05) discard;
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${outer ? '1.4' : '0.6'});
        float flow = aNoise3(vec3(vL.x * 6.0, vL.y * 6.0, vL.z * 2.5 - uNow * (8.0 + 18.0 * uFly))) ;
        float tongue = aNoise3(vec3(vL.xy * 3.0, vL.z * 1.2 - uNow * (5.0 + 12.0 * uFly)) + 4.0);
        ${outer
          ? `float k = smoothstep(0.45, 0.85, flow * 0.6 + tongue * 0.6 - rim * 0.25) * (1.0 - rim * 0.6) * smoothstep(0.0, 0.25, t);
        vec3 c = mix(vec3(1.6, 0.12, 0.02), vec3(3.0, 1.1, 0.15), smoothstep(0.55, 0.9, flow)) * k * 1.4;
        gl_FragColor = vec4(c, k);`
          : `float k = (0.75 + 0.25 * flow) * (0.4 + 0.6 * (1.0 - rim));
        vec3 c = mix(vec3(3.4, 1.4, 0.3), vec3(4.0, 3.6, 3.0), smoothstep(0.5, 0.9, 1.0 - rim)) * k;
        gl_FragColor = vec4(c, 1.0);`}
      }`,
  }));
  const group = new THREE.Group();
  const coreMesh = make(core, false), sheathMesh = make(sheath, true);
  group.add(sheathMesh, coreMesh);
  group.visible = false; group.frustumCulled = false;
  for (const m of [coreMesh, sheathMesh]) { m.frustumCulled = false; m.renderOrder = 9; }
  scene.add(group);
  const look = V();
  return {
    group, LEN,
    /** Laid from its tail to its head (points), so far formed (0 to 1); `fly` 1 once loosed. */
    set(tail, head, form, fly = 0) {
      group.position.copy(tail).add(head).multiplyScalar(0.5);
      group.lookAt(look.copy(head));
      const l = tail.distanceTo(head);
      group.scale.set(1 + fly * 0.4, 1 + fly * 0.4, l / LEN);
      own.uForm.value = form; own.uFly.value = fly; group.visible = form > 0.002;
    },
    hide() { group.visible = false; own.uForm.value = 0; },
  };
}

/** The hearth opened: a wall of fire that goes out over the ground from where it struck, white, then yellow, then red and smoke; and over it the fire's own body (billows.js, as the Explosion's). */
export function createBlast(air, scene) {
  const U = air.uniforms;
  const own = { uC: { value: new THREE.Vector3() }, uR: { value: 0 }, uAge: { value: 0 }, uMost: { value: 40 } };
  const geo = new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared(U), ...own },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vV; uniform float uR; uniform vec3 uC; void main() { vL = position; vec4 w = vec4(uC + position * vec3(uR, uR * 0.55, uR), 1.0); vN = normalize(normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: AIR + /* glsl */ `
      uniform float uR; uniform float uAge; uniform float uMost; varying vec3 vL; varying vec3 vN; varying vec3 vV;
      void main() {
        float rim = 1.0 - abs(dot(vN, vV)), lo = 1.0 - vL.y;
        float n = aNoise3(vL * 5.0 + vec3(0.0, -uAge * 3.0, 0.0)) * 0.6 + aNoise3(vL * 13.0 - uAge * 2.0) * 0.4;
        float wall = smoothstep(0.35, 0.8, n * 0.7 + rim * 0.5) * (0.3 + 0.7 * lo);
        float heat = 1.0 - smoothstep(0.0, 1.2, uAge);
        vec3 c = mix(vec3(1.4, 0.18, 0.03), vec3(3.2, 2.0, 0.6), heat) + vec3(3.0, 3.0, 2.8) * pow(heat, 4.0);
        float fade = 1.0 - smoothstep(0.65, 1.0, uR / uMost);
        gl_FragColor = vec4(c * wall * fade, 1.0);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false;
  scene.add(mesh);
  const body = createBillows(air, scene);
  return {
    /** The front at c, so far out (m), so old (s); and the body of it, so wide and high. */
    set(c, r, age, most, R, H, bodyAge = age) {
      own.uC.value.copy(c); own.uR.value = r; own.uAge.value = age; own.uMost.value = most; mesh.visible = r > 0.1 && r < most;
      if (R > 0.05) body.set(c, R, H, bodyAge); else body.hide();
    },
    hide() { mesh.visible = false; body.hide(); },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The duel's own signs: his floating blades, the fractures he lays in the ground, the cues shown on him before a blow,
// the shards he throws, the sparks of a parry, and the ash he leaves when he blinks. Each is pooled and made once; their
// steps write into arrays they already have. What glows is drawn premultiplied: an ember over the dark it makes of what
// is behind it, so that it reads on a bright green day and not only at night.
// ---------------------------------------------------------------------------------------------------------------------

// (emissive light over a darkening of what is behind: out = colour + behind * (1 - a); the target's own alpha kept)
const LIT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor , userData: { threat: true } };
// (userData.threat: his warnings and what he throws; under the feel director they keep their colours: feel/protect.js)
const GLSL_NOISE = /* glsl */ `
  float kxH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float kxH1(float x) { return fract(sin(x * 91.7) * 43758.5453); }
  float kxSq(float x) { return x * x; }
  float kxN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kxH(i), kxH(i + vec2(1.0, 0.0)), f.x), mix(kxH(i + vec2(0.0, 1.0)), kxH(i + vec2(1.0, 1.0)), f.x), f.y); }
  // an ember's colour, cold (0: a dull red) to white-hot (1)
  vec3 kxEmber(float t) { return mix(mix(vec3(0.32, 0.03, 0.01), vec3(1.7, 0.42, 0.06), smoothstep(0.0, 0.55, t)), vec3(3.0, 2.1, 1.15), smoothstep(0.55, 1.0, t)); }
`;
// (obsidian in daylight: near black, a hard sun highlight, and the sky and the meadow in it at grazing angles; flat
// facets, from the screen's derivatives, so no normals are kept)
const GLSL_GLASS = /* glsl */ `
  uniform vec3 uSun;
  vec3 kxGlass(vec3 W, out vec3 N, out vec3 V) {
    N = normalize(cross(dFdx(W), dFdy(W))); V = normalize(cameraPosition - W); if (dot(N, V) < 0.0) N = -N;
    float diff = max(dot(N, uSun), 0.0), spec = pow(max(dot(N, normalize(uSun + V)), 0.0), 70.0);
    float fr = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 R = reflect(-V, N), env = mix(vec3(0.12, 0.16, 0.07), vec3(0.5, 0.62, 0.9), smoothstep(-0.25, 0.35, R.y));
    return vec3(0.02, 0.018, 0.02) * (0.4 + 0.6 * diff) + env * fr * 0.55 + vec3(1.2, 1.1, 0.95) * spec * 1.4;
  }
`;

// What every quick thing here is drawn with: a pool of quads on the card's clock, each worked out in its shader from
// where and when it was let go (no step writes them). Kinds:
//   0 spark      a streak along its way, white-hot to red as it cools      5 ash      a puff of grey ash, rising
//   1 flash      a round flash                                             6 star     the parry glint: a cross of light
//   2 splinter   a dark sliver, an ember along one side                    7 peril    a cracked red ring
//   3 column     a burst of light standing up from the ground              8 shatter  a ring of ember shards flying apart
//   4 ring       a thin ring going out                                     9 counter  a cool white-blue ring
const MK = { spark: 0, flash: 1, splinter: 2, column: 3, ring: 4, ash: 5, star: 6, peril: 7, shatter: 8, counter: 9 };
function createMotes(scene, cap, order = 10) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const names = ['aP', 'aV', 'aS', 'aX'], A = names.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
  const [aP, aV, aS, aX] = A;
  for (let i = 0; i < cap; i++) aP.array[i * 4 + 3] = -1e4;
  g.instanceCount = cap;
  const mat = new THREE.ShaderMaterial({
    ...LIT, side: THREE.DoubleSide,
    uniforms: { uClock: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aP; attribute vec4 aV; attribute vec4 aS; attribute vec4 aX; uniform float uClock;
      varying vec2 vC; varying float vU; varying float vK; varying float vSeed; varying float vTint; varying float vO;
      void main() {
        float age = uClock - aP.w, u = age / max(aV.w, 1e-3);
        vC = position.xy; vU = u; vK = aS.z; vSeed = aS.w; vTint = aX.z; vO = aS.y;
        if (age < 0.0 || u >= 1.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        float dr = aX.x, gr = aX.y, e = exp(-dr * age);
        vec3 disp = dr > 1e-3 ? aV.xyz * (1.0 - e) / dr : aV.xyz * age, vel = aV.xyz * e;
        disp.y -= 0.5 * gr * age * age; vel.y -= gr * age;
        vec3 p = aP.xyz + disp, toCam = normalize(cameraPosition - p);
        p += toCam * aX.w;
        vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float k = aS.z, s = aS.x, sp = length(vel); vec3 w;
        if (k < 0.5 || (k > 1.5 && k < 2.5)) {
          // (along its way: a spark's head where it is, its streak behind; a splinter about its middle)
          vec3 al = sp > 1e-3 ? vel / sp : U, side = normalize(cross(al, toCam) + vec3(1e-5));
          float len = k < 0.5 ? s * 2.0 + aS.y * sp : aS.y;
          w = p + al * (k < 0.5 ? position.y * 0.5 - 0.5 : position.y * 0.5) * len + side * position.x * s * (k < 0.5 ? 1.0 : 1.0 - 0.3 * u);
        } else if (k > 2.5 && k < 3.5) {
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCam) + vec3(1e-5));
          w = p + side * position.x * s * (1.0 - 0.55 * u) + vec3(0.0, 1.0, 0.0) * (position.y * 0.5 + 0.5) * aS.y * (0.35 + 0.65 * smoothstep(0.0, 0.3, u));
        } else {
          float grow = k < 1.5 ? 0.6 + 0.8 * u : k < 4.5 ? 0.25 + sqrt(u) : k < 5.5 ? 0.55 + 0.9 * sqrt(u)
            : k < 6.5 ? (0.3 + 0.9 * smoothstep(0.0, 0.2, u)) * (1.0 - 0.5 * smoothstep(0.4, 1.0, u))
            : k < 7.5 ? 1.2 - 0.2 * smoothstep(0.0, 0.12, u) : k < 8.5 ? 1.0 : 0.78 + 0.3 * sqrt(u);
          float an = k > 5.5 && k < 6.5 ? 0.12 + 0.5 * u : k > 6.5 ? aS.w * 6.2832 : aS.w * 6.2832 + u * (aS.w - 0.5) * 2.0;
          vec2 c = vec2(position.x * cos(an) - position.y * sin(an), position.x * sin(an) + position.y * cos(an));
          w = p + (R * c.x + U * c.y) * s * grow;
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */ `
      varying vec2 vC; varying float vU; varying float vK; varying float vSeed; varying float vTint; varying float vO;
      vec3 tinted(float heat) { return vTint > 1.5 ? mix(vec3(0.25, 0.5, 1.3), vec3(2.3, 2.7, 3.1), heat) : kxEmber(vTint > 0.5 ? heat * 0.62 : heat); }
      void main() {
        float u = vU, k = vK, r = length(vC), ang = atan(vC.y, vC.x); vec3 col = vec3(0.0); float a = 0.0;
        if (k < 0.5) {
          float across = 1.0 - abs(vC.x), along = vC.y * 0.5 + 0.5, g = pow(max(across, 0.0), 2.2) * smoothstep(0.0, 0.7, along) * (1.0 - smoothstep(0.7, 1.0, u));
          col = tinted((1.0 - u) * (0.6 + 0.4 * along)) * g * 1.3; a = g * 0.35;
        } else if (k < 1.5) {
          float g = max(exp(-r * r * 5.0) - 0.0067, 0.0), f = pow(1.0 - u, 1.5);
          col = (vTint > 1.5 ? vec3(1.9, 2.4, 3.1) : vTint > 0.5 ? vec3(1.7, 0.8, 0.3) : vec3(3.4, 3.0, 2.5)) * g * f; a = g * f * 0.3;
        } else if (k < 2.5) {
          float hw = pow(max(1.0 - abs(vC.y), 0.0), 0.7), inside = 1.0 - smoothstep(hw - 0.15, hw, abs(vC.x));
          float edge = smoothstep(hw - 0.55, hw, vC.x) * inside, hot = 1.0 - u, fade = 1.0 - smoothstep(0.7, 1.0, u);
          float glint = step(0.93, fract(u * 3.0 + vSeed * 7.0)) * 1.5;
          col = (vec3(0.04, 0.032, 0.03) + vec3(0.6, 0.6, 0.65) * glint * (1.0 - edge)) * inside + kxEmber(0.25 + 0.6 * hot) * edge * hot * 1.4;
          a = inside * 0.95; col *= fade; a *= fade;
        } else if (k < 3.5) {
          float x = vC.x, y = vC.y * 0.5 + 0.5, core = exp(-x * x * 5.0);
          float streak = 0.55 + 0.45 * kxN(vec2(x * 3.0 + vSeed * 17.0, y * 5.0 - u * 9.0));
          float g = core * streak * pow(max(1.0 - y, 0.0), 0.8) * smoothstep(0.0, 0.05, y + 0.02), f = pow(1.0 - u, 2.0);
          col = mix(kxEmber(1.0), kxEmber(0.45), y) * g * f * 1.4; a = g * f * 0.35;
        } else if (k < 4.5) {
          float jag = kxN(vec2(ang * 3.0 + vSeed * 20.0, vSeed * 5.0)), band = exp(-kxSq((r - 0.82 - 0.04 * (jag - 0.5)) / 0.07)) * (0.55 + 0.65 * jag), f = pow(1.0 - u, 1.4);
          col = tinted(1.0 - u * 0.8) * band * f; a = band * f * 0.4;
        } else if (k < 5.5) {
          float d = r + (kxN(vC * 2.4 + vSeed * 7.0 + u * 1.5) - 0.5) * 0.4, g = 1.0 - smoothstep(0.35, 1.0, d);
          float f = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.2), al = g * f * vO;
          col = vec3(0.15, 0.142, 0.138) * (0.75 + 0.35 * vC.y) * al;
          col += kxEmber(0.55) * step(0.92, kxN(vC * 16.0 + vSeed * 31.0)) * g * pow(1.0 - u, 3.0) * 0.6;
          a = al;
        } else if (k < 6.5) {
          float x = abs(vC.x), y = abs(vC.y), d1 = abs(vC.x + vC.y) * 0.7071, d2 = abs(vC.x - vC.y) * 0.7071;
          float rays = exp(-y * 22.0 / max(1.0 - x, 0.05)) * pow(max(1.0 - x, 0.0), 1.3) + exp(-x * 22.0 / max(1.0 - y, 0.05)) * pow(max(1.0 - y, 0.0), 1.3);
          rays += 0.5 * (exp(-d2 * 40.0 / max(1.0 - d1 * 1.8, 0.05)) * pow(max(1.0 - d1 * 1.8, 0.0), 1.5) + exp(-d1 * 40.0 / max(1.0 - d2 * 1.8, 0.05)) * pow(max(1.0 - d2 * 1.8, 0.0), 1.5));
          float core = exp(-r * r * 40.0) * 1.4 + 0.35 * exp(-r * r * 8.0), g = rays * 1.3 + core, f = 1.0 - smoothstep(0.55, 1.0, u);
          col = mix(vec3(2.6, 1.7, 0.45), vec3(3.8, 3.5, 3.0), clamp(core + rays * 0.35, 0.0, 1.0)) * g * f;
          a = (exp(-r * r * 7.0) * 0.38 + rays * 0.25) * f;
        } else if (k < 7.5) {
          // peril: a ring of cracked red, kinked where it is broken; a crack out of each kink and a shorter one in;
          // charred at its edges, to be read against the day; its heat beating
          float N = 17.0, s = ang / 6.2832 * N + N, seg = floor(s), fr = fract(s), sd = floor(vSeed * 50.0);
          float rA = 0.8 + 0.075 * (kxH1(mod(seg, N) + sd) - 0.5) * 2.0, rB = 0.8 + 0.075 * (kxH1(mod(seg + 1.0, N) + sd) - 0.5) * 2.0;
          float R = mix(rA, rB, fr), d = abs(r - R) * 0.92;
          float kink = min(fr, 1.0 - fr) * 6.2832 / N * r, kr = fr < 0.5 ? rA : rB, ks = fr < 0.5 ? seg : seg + 1.0;
          float lo = 0.1 + 0.2 * kxH1(mod(ks, N) * 3.1 + sd), li = 0.04 + 0.08 * kxH1(mod(ks, N) * 5.7 + sd);
          float along = r > kr ? (r - kr) / lo : (kr - r) / li, crack = (1.0 - smoothstep(0.002, 0.004 + 0.01 * (1.0 - along), kink)) * step(along, 1.0) * step(0.3, kxH1(mod(ks, N) * 1.3 + sd));
          float core = 1.0 - smoothstep(0.008, 0.022, d), line = max(1.0 - smoothstep(0.02, 0.04, d), crack);
          float beat = 0.6 + 0.4 * sin(u * 44.0), f = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.72, 1.0, u));
          col = (vec3(0.75, 0.025, 0.01) * line + vec3(2.4, 0.62, 0.08) * core * beat + vec3(1.3, 0.2, 0.03) * crack * (1.0 - along) * beat + vec3(0.4, 0.01, 0.0) * exp(-d * d * 300.0) * 0.4) * f;
          a = max(1.0 - smoothstep(0.035, 0.09, d), crack * 0.9) * 0.85 * f;
        } else if (k < 8.5) {
          // shatter: a ring broken in sixteen, its shards flying out and apart, dark, their edges embers, cooling
          float N = 16.0, s = ang / 6.2832 * N + N + floor(vSeed * 16.0), seg = floor(s), fr = fract(s), rn = kxH1(mod(seg, N) + floor(vSeed * 40.0));
          float R0 = 0.3 + 0.55 * sqrt(u), Rs = R0 * (0.85 + 0.3 * rn), gap = 0.1 + 0.45 * u;
          float span = max(1.0 - abs(fr - 0.5) * 2.0 / (1.0 - gap), 0.0), th = (0.045 + 0.04 * rn) * (1.0 - 0.45 * u) * pow(span, 0.6);
          float d = abs(r - Rs - (fr - 0.5) * 0.08 * (rn - 0.5)), inside = 1.0 - smoothstep(th - 0.006, th, d);
          float edge = smoothstep(th * 0.72, th, d) * inside, hot = 1.0 - u, f = 1.0 - smoothstep(0.75, 1.0, u);
          float shock = exp(-kxSq((r - R0 * 1.3) / 0.02)) * pow(1.0 - u, 2.5);
          col = (vec3(0.03, 0.026, 0.026) * inside + vec3(1.05, 0.3, 0.05) * edge * (0.45 + 0.55 * hot) + kxEmber(1.0) * exp(-u * 30.0) * inside * 0.5) * f + kxEmber(0.6) * shock * 0.8;
          a = inside * 0.92 * f + shock * 0.2;
        } else {
          float R = 0.8, d = abs(r - R), thin = exp(-d * d * 3000.0), glow = exp(-d * d * 140.0);
          float ticks = 0.0; for (int i = 0; i < 4; i++) { float t = float(i) * 1.5708 + 0.785; vec2 q = vec2(cos(t), sin(t)) * (R + 0.09); vec2 dd = abs(vC - q); ticks += step(dd.x + dd.y, 0.04); }
          float f = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.55, 1.0, u)), back = (exp(-d * d * 500.0) * 0.45 + ticks * 0.5) * f;
          col = (vec3(1.7, 2.3, 3.1) * (thin + ticks) + vec3(0.35, 0.7, 1.4) * glow * 0.45) * f + vec3(0.02, 0.05, 0.12) * back; a = back;
        }
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false;
  scene.add(mesh);
  let n = 0, clock = 0, until = -1;
  return {
    mesh, cap,
    get clock() { return clock; },
    /** One let go at (x, y, z) with a velocity, to live so long; its kind (MK), size (m), stretch (a spark's streak per m/s, a splinter's or column's length, ash's opacity); drag, gravity, tint (0 ember, 1 dull, 2 cool), how far it is drawn toward the eye, and a delay. */
    emit(x, y, z, vx, vy, vz, life, kind, size, stretch = 0, drag = 0, grav = 0, tint = 0, lift = 0, delay = 0, seed = Math.random()) {
      const i = (n++ % cap) * 4;
      aP.array[i] = x; aP.array[i + 1] = y; aP.array[i + 2] = z; aP.array[i + 3] = clock + delay;
      aV.array[i] = vx; aV.array[i + 1] = vy; aV.array[i + 2] = vz; aV.array[i + 3] = life;
      aS.array[i] = size; aS.array[i + 1] = stretch; aS.array[i + 2] = kind; aS.array[i + 3] = seed;
      aX.array[i] = drag; aX.array[i + 1] = grav; aX.array[i + 2] = tint; aX.array[i + 3] = lift;
      for (let k = 0; k < A.length; k++) A[k].needsUpdate = true;
      mesh.visible = true; until = Math.max(until, clock + delay + life);
    },
    step(dt) { clock += dt; mat.uniforms.uClock.value = clock; if (clock > until) mesh.visible = false; },
    clear() { for (let i = 0; i < cap; i++) aP.array[i * 4 + 3] = -1e4; aP.needsUpdate = true; until = -1; mesh.visible = false; },
  };
}
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
// (a way about `dir`, so far off it at most (radians), as unit components into `o`)
const cone = (o, dir, spread) => {
  let x = dir.x + rnd(spread), y = dir.y + rnd(spread), z = dir.z + rnd(spread); const l = Math.hypot(x, y, z) || 1;
  x /= l; y /= l; z /= l; o.x = x; o.y = y; o.z = z; return o;
};

/**
 * His floating blades: slim, a little curved, single-edged, about 1.6 m; obsidian, their edge an ember, and a faint
 * wavering of heat behind them as they move. One InstancedMesh (opaque, so depth is right; faded by dithering), and one
 * mesh for all their trails.
 *   set(i, pos, dir, { glow = 1, len = 1.6, alpha = 1, roll = 0 })   pos is the middle of the blade, dir the way its point
 *                                                                     faces; its edge is turned down (roll turns it about dir)
 *   hide(i), hideAll(), step(dt)
 */
export function createBlades(scene, n = 6) {
  const L = 1.6, SEG = 18, pos = [], edge = [];
  // (its section at t along it (0 the heel, 1 the point): x its thickness, y across it, the edge at +y)
  const section = (t) => {
    const s = THREE.MathUtils.smoothstep(t, 0.8, 1), h = 0.088 - 0.016 * t, th = 0.024 * (1 - 0.8 * s) + 0.002, bow = 0.045 * 4 * t * (1 - t);
    const eY = h / 2 * (1 - 0.1 * s), sY = THREE.MathUtils.lerp(-h / 2, eY * 0.9, Math.pow(s, 0.75)), bY = THREE.MathUtils.lerp(h * 0.08, eY * 0.95, s);
    return [[0, eY + bow, 1], [th * 0.55, bY + bow, 0.5], [th * 0.5, sY + bow, 0], [-th * 0.5, sY + bow, 0], [-th * 0.55, bY + bow, 0.5]];
  };
  const tri = (a, b, c) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); edge.push(p[3]); } };
  const rings = [];
  for (let j = 0; j <= SEG; j++) { const t = j / SEG; rings.push(section(t).map(([x, y, e]) => [x, y, (t - 0.5) * L, e])); }
  for (let j = 0; j < SEG; j++) for (let k = 0; k < 5; k++) { const a = rings[j][k], b = rings[j][(k + 1) % 5], c = rings[j + 1][(k + 1) % 5], d = rings[j + 1][k]; tri(a, b, c); tri(a, c, d); }
  const heel = rings[0], tipR = rings[SEG], tip = [0, tipR[0][1] * 0.98, L / 2 + 0.03, 1];
  for (let k = 1; k < 4; k++) tri(heel[0], heel[k + 1], heel[k]);
  for (let k = 0; k < 5; k++) tri(tipR[k], tipR[(k + 1) % 5], tip);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aE', new THREE.Float32BufferAttribute(edge, 1));
  const aG = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); aG.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aG', aG);
  const U = { uSun: { value: SUN.clone() }, uClock: { value: 0 }, uProt: PROTECT };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aE; attribute vec2 aG; varying vec3 vL; varying vec3 vW; varying float vE; varying vec2 vG;
      void main() {
        vL = position; vE = aE; vG = aG;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: GLSL_NOISE + GLSL_GLASS + /* glsl */ `
      uniform float uClock; varying vec3 vL; varying vec3 vW; varying float vE; varying vec2 vG;
      void main() {
        if (vG.y < 0.999 && kxH(floor(gl_FragCoord.xy) + fract(uClock) * 13.0) > vG.y) discard;
        vec3 N, V; vec3 c = kxGlass(vW, N, V);
        float z = vL.z / ${L.toFixed(2)} + 0.5, flick = 0.85 + 0.15 * sin(uClock * 13.0 + vL.z * 9.0);
        // the edge: an ember along the bevel, white-hot on the very line of it
        float e = smoothstep(0.55, 1.0, vE);
        vec3 em = mix(vec3(0.7, 0.08, 0.015), vec3(2.6, 1.0, 0.22), smoothstep(0.75, 1.0, vE)) * e + vec3(2.4, 1.9, 1.3) * pow(smoothstep(0.9, 1.0, vE), 4.0);
        // and fine veins of it in the flats, as in his skin
        float vein = 1.0 - smoothstep(0.0, 0.022, abs(kxN(vec2(vL.z * 16.0, vL.y * 70.0 + vL.z * 9.0)) - 0.5));
        em += vec3(0.9, 0.16, 0.02) * vein * 0.3 * (1.0 - e) * smoothstep(0.05, 0.3, z) * smoothstep(0.0, 0.3, vE);
        // (a little less of it toward the heel, which is cool and dark)
        c += em * vG.x * flick * (0.45 + 0.55 * smoothstep(0.0, 0.35, z));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false;
  mesh.instanceMatrix.array.fill(0);
  scene.add(mesh);

  // ---- their trails: what each has swept through these last frames, a faint waver of heat; and the path of its point,
  // a thin ember streak (which is what is seen when it lunges point first, and sweeps nothing) ----
  // (each sample of each blade four points: its heel and point, for the swept sheet; its point twice, pushed apart
  // across the eye's line in the shader, for the streak)
  const M = 10, VS = 4, tg = new THREE.BufferGeometry(), tPos = new Float32Array(n * M * VS * 3), tDir = new Float32Array(n * M * VS * 3), tT = new Float32Array(n * M * VS * 2), tA = new Float32Array(n * M * VS), tIdx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) {
    const b = (i * M + j) * VS, u = j / (M - 1); tT.set([u, 0, u, 1, u, 2, u, 3], b * 2);
    if (j < M - 1) tIdx.push(b, b + 1, b + VS + 1, b, b + VS + 1, b + VS, b + 2, b + 3, b + VS + 3, b + 2, b + VS + 3, b + VS + 2);
  }
  const tpA = new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage), tdA = new THREE.BufferAttribute(tDir, 3).setUsage(THREE.DynamicDrawUsage), taA = new THREE.BufferAttribute(tA, 1).setUsage(THREE.DynamicDrawUsage);
  tg.setAttribute('position', tpA); tg.setAttribute('aDir', tdA); tg.setAttribute('aT', new THREE.BufferAttribute(tT, 2)); tg.setAttribute('aA', taA); tg.setIndex(tIdx);
  const tmat = new THREE.ShaderMaterial({
    ...LIT, side: THREE.DoubleSide, uniforms: { uClock: U.uClock },
    vertexShader: /* glsl */ `
      attribute vec2 aT; attribute float aA; attribute vec3 aDir; varying float vJ; varying float vV; varying float vX; varying float vR; varying float vA;
      void main() {
        vec3 p = position; vJ = aT.x; vA = aA; vV = min(aT.y, 1.0); vR = step(1.5, aT.y); vX = aT.y < 1.5 ? 0.0 : aT.y < 2.5 ? -1.0 : 1.0;
        if (aT.y > 1.5) p += normalize(cross(aDir, cameraPosition - p) + vec3(1e-5)) * vX * 0.055 * (1.0 - 0.7 * aT.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */ `
      uniform float uClock; varying float vJ; varying float vV; varying float vX; varying float vR; varying float vA;
      void main() {
        float j = vJ;
        if (vR > 0.5) {
          float core = pow(max(1.0 - abs(vX), 0.0), 2.0) * pow(max(1.0 - j, 0.0), 1.6);
          gl_FragColor = vec4(kxEmber(0.45 + 0.5 * (1.0 - j)) * core * 1.6 * vA, core * 0.25 * vA);
          return;
        }
        // (the sheet: a faint warm waver, banded across its sweep, brightening what is behind and darkening nothing)
        float band = smoothstep(0.3, 0.9, kxN(vec2(j * 7.0 - uClock * 6.0, vV * 2.5 + uClock * 2.0)));
        float a = pow(max(1.0 - j, 0.0), 1.7) * (0.05 + 0.08 * band) * vA * (0.4 + 0.6 * vV);
        gl_FragColor = vec4(vec3(1.0, 0.75, 0.55) * a, a * 0.12);
      }`,
  });
  const trail = new THREE.Mesh(tg, tmat);
  trail.frustumCulled = false; trail.renderOrder = 8; trail.visible = false;
  scene.add(trail);

  const st = Array.from({ length: n }, () => ({ on: false, fresh: true, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, half: L / 2, glow: 1, alpha: 1 }));
  const X = V(), Y = V(), Z = V(), UP = V(0, 1, 0);
  const hide = (i) => {
    const s = st[i]; if (!s) return;
    mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); mesh.instanceMatrix.needsUpdate = true;
    s.on = false; s.fresh = true; tA.fill(0, i * M * VS, (i + 1) * M * VS); taA.needsUpdate = true;
  };
  const writeTrail = (i, j, s) => {
    const b = (i * M + j) * VS * 3, h = s.half * 0.92;
    tPos[b] = s.x - s.dx * h; tPos[b + 1] = s.y - s.dy * h; tPos[b + 2] = s.z - s.dz * h;
    for (let k = 1; k < VS; k++) { tPos[b + k * 3] = s.x + s.dx * h; tPos[b + k * 3 + 1] = s.y + s.dy * h; tPos[b + k * 3 + 2] = s.z + s.dz * h; }
    for (let k = 0; k < VS; k++) { tDir[b + k * 3] = s.dx; tDir[b + k * 3 + 1] = s.dy; tDir[b + k * 3 + 2] = s.dz; }
  };
  return {
    mesh, trail,
    set(i, p, dir, { glow = 1, len = L, alpha = 1, roll = 0 } = {}) {
      const s = st[i]; if (!s) return;
      Z.set(dir.x, dir.y, dir.z).normalize();
      X.crossVectors(UP, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      Y.crossVectors(Z, X);
      // (the edge down: turned half about its length, and then by `roll`)
      const c = Math.cos(roll + Math.PI), sn = Math.sin(roll + Math.PI), k = len / L, m = mesh.instanceMatrix.array, o = i * 16;
      const xx = X.x * c + Y.x * sn, xy = X.y * c + Y.y * sn, xz = X.z * c + Y.z * sn, yx = Y.x * c - X.x * sn, yy = Y.y * c - X.y * sn, yz = Y.z * c - X.z * sn;
      m[o] = xx; m[o + 1] = xy; m[o + 2] = xz; m[o + 3] = 0; m[o + 4] = yx; m[o + 5] = yy; m[o + 6] = yz; m[o + 7] = 0;
      m[o + 8] = Z.x * k; m[o + 9] = Z.y * k; m[o + 10] = Z.z * k; m[o + 11] = 0; m[o + 12] = p.x; m[o + 13] = p.y; m[o + 14] = p.z; m[o + 15] = 1;
      mesh.instanceMatrix.needsUpdate = true;
      aG.array[i * 2] = glow; aG.array[i * 2 + 1] = alpha; aG.needsUpdate = true;
      mesh.visible = true; s.on = alpha > 0.002; s.x = p.x; s.y = p.y; s.z = p.z; s.dx = Z.x; s.dy = Z.y; s.dz = Z.z; s.half = len / 2; s.glow = glow; s.alpha = alpha;
      if (s.fresh) { for (let j = 0; j < M; j++) writeTrail(i, j, s); s.fresh = false; tpA.needsUpdate = tdA.needsUpdate = true; }
    },
    hide,
    hideAll() { for (let i = 0; i < n; i++) hide(i); trail.visible = false; },
    step(dt) {
      U.uClock.value += dt;
      let any = false;
      for (let i = 0; i < n; i++) {
        const s = st[i]; if (!s.on) continue; any = true;
        const b = i * M * VS * 3, w = VS * 3; tPos.copyWithin(b + w, b, b + (M - 1) * w); tDir.copyWithin(b + w, b, b + (M - 1) * w); writeTrail(i, 0, s);
        tA.fill(s.alpha * (0.5 + 0.5 * Math.min(1.5, s.glow)), i * M * VS, (i + 1) * M * VS);
      }
      if (any) { tpA.needsUpdate = true; tdA.needsUpdate = true; taA.needsUpdate = true; }
      trail.visible = any; mesh.visible = any;
    },
  };
}

/**
 * Fractures laid in the ground, to go off after a while (the game does the harm; these are only seen).
 *   add(pos, r, delay, kind = 'mark') -> id
 *     'mark'  cracks at pos, so wide (r, m), set on the ground, glowing from a dull red to white-hot orange and pulsing
 *             faster as the moment nears; at `delay` (s) a burst of light, a ring along the ground, and splinters
 *     'wave'  a wall of fire about 0.8 m high going out from pos along the ground to r, over `delay`: to be jumped
 *   clear(), step(dt)
 * At most 24 marks and 6 waves at once (the oldest gives way). One mesh for the marks, one for the waves, one for what
 * they throw up.
 */
export function createSigils(scene, world) {
  // (each mark: a grid laid on the ground, and a low rim of light standing up round its bound, so that it is read
  // through grass; both in one mesh, told apart by aW: 0 the ground, 1 the rim's foot, 2 its top)
  const MAX = 24, G = 14, VP = (G + 1) * (G + 1), CR = 40, VT = VP + (CR + 1) * 2, EXT = 1.6;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(MAX * VT * 3), q = new Float32Array(MAX * VT * 2), info = new Float32Array(MAX * VT * 4), wv = new Float32Array(MAX * VT), idx = [];
  for (let s = 0; s < MAX; s++) {
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
      const v = s * VT + j * (G + 1) + i; q[v * 2] = (i / G * 2 - 1) * EXT; q[v * 2 + 1] = (j / G * 2 - 1) * EXT;
      if (i < G && j < G) idx.push(v, v + G + 1, v + 1, v + 1, v + G + 1, v + G + 2);
    }
    for (let i = 0; i <= CR; i++) for (let h = 0; h < 2; h++) {
      const v = s * VT + VP + i * 2 + h, a = (i / CR) * Math.PI * 2; q[v * 2] = Math.cos(a) * 0.97; q[v * 2 + 1] = Math.sin(a) * 0.97; wv[v] = 1 + h;
      if (i < CR && h === 0) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
    for (let v = s * VT; v < (s + 1) * VT; v++) info[v * 4] = -1e4;
  }
  const pA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), iA = new THREE.BufferAttribute(info, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pA); geo.setAttribute('aQ', new THREE.BufferAttribute(q, 2)); geo.setAttribute('aI', iA); geo.setAttribute('aW', new THREE.BufferAttribute(wv, 1)); geo.setIndex(idx);
  const clockU = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    ...LIT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uClock: clockU },
    vertexShader: /* glsl */ `
      attribute vec2 aQ; attribute vec4 aI; attribute float aW; uniform float uClock; varying vec2 vQ; varying vec4 vI; varying float vW;
      void main() {
        vQ = aQ; vI = aI; vW = aW; vec3 p = position;
        if (aW > 1.5) { float age = uClock - aI.x, k = clamp(age / max(aI.y, 0.05), 0.0, 1.0); p.y += (0.16 + 0.42 * k * k) * clamp(0.6 + 0.3 * aI.w, 0.8, 1.6); }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */ `
      uniform float uClock; varying vec2 vQ; varying vec4 vI; varying float vW;
      vec2 kxH2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      // how far from the nearest wall between cells: the lines the ground breaks along
      float cellEdge(vec2 x) {
        vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + kxH2(n + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
        md = 8.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + kxH2(n + g) - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
        return md;
      }
      void main() {
        float age = uClock - vI.x, D = max(vI.y, 0.05), k = clamp(age / D, 0.0, 1.0), after = age - D, seed = vI.z;
        if (age < 0.0 || after > 1.8) discard;
        // (pulsing at 1.5 a second at first and 16 at the end: its phase, the integral of that)
        float pulse = 0.5 + 0.5 * sin(6.2832 * (1.5 * age + 5.0 * D * k * k * k));
        // (its heat: a dull red at first, orange by half way, white-hot at the end; brighter on each beat, more so as it nears)
        vec3 hot = mix(mix(vec3(0.22, 0.016, 0.006), vec3(1.3, 0.22, 0.035), smoothstep(0.0, 0.5, k)), vec3(3.2, 1.8, 0.6), smoothstep(0.5, 1.0, k)) * (0.55 + 0.45 * pulse + 0.4 * k * pulse);
        vec2 q = vQ; float r = length(q), ang = atan(q.y, q.x);
        if (vW > 0.5) {
          // the rim: light standing up round its bound, brightest at its foot
          float v = vW - 1.0, fade = 1.0 - smoothstep(0.0, 0.12, after);
          if (fade <= 0.0) discard;
          float flick = 0.7 + 0.3 * kxN(vec2(ang * 9.0 + seed * 5.0, v * 3.0 - uClock * 3.0));
          float g = pow(max(1.0 - v, 0.0), 2.2) * (0.3 + 0.7 * k) * flick * fade;
          gl_FragColor = vec4(hot * g * 0.75, g * 0.1);
          return;
        }
        if (r > ${EXT.toFixed(2)}) discard;
        // the bound of it, jagged; strands out from the middle; and the ground broken in cells between them: each a
        // thin hot core in a charred edge
        float jag = (kxN(vec2(ang * 4.0 + seed * 7.0, seed)) - 0.5) * 0.07, rd = abs(r - 0.96 - jag), ringOn = smoothstep(0.0, 0.2, k);
        float N = 7.0 + floor(kxH1(seed) * 4.0), s = ang / 6.2832 * N + seed, wob = kxN(vec2(s * 3.0, r * 5.0 + seed)) - 0.5;
        float arc = (1.0 - abs(fract(s + wob * 0.3) - 0.5) * 2.0) * 3.1416 / N * r;
        float grow = smoothstep(0.0, 0.6, k) * 1.05, radOn = step(r, grow) * step(r, 0.98), wide = 1.3 - 0.6 * r;
        float ce = cellEdge(q * 2.6 + seed * 3.0), cellOn = step(r, grow - 0.12) * (1.0 - smoothstep(0.7, 0.92, r));
        float core = max(max((1.0 - smoothstep(0.008, 0.02, rd)) * ringOn, (1.0 - smoothstep(0.006 * wide, 0.018 * wide, arc)) * radOn), (1.0 - smoothstep(0.004, 0.012, ce)) * cellOn * 0.8);
        float edge = max(max((1.0 - smoothstep(0.02, 0.055, rd)) * ringOn, (1.0 - smoothstep(0.018 * wide, 0.05 * wide, arc)) * radOn), (1.0 - smoothstep(0.012, 0.035, ce)) * cellOn * 0.8);
        float charA = (0.14 + 0.3 * k) * (1.0 - smoothstep(0.7, 1.0, r)) * (0.7 + 0.3 * kxN(q * 5.0 + seed));
        vec3 col = hot * core + hot * edge * 0.12; float a = max(charA, edge * 0.8);
        if (after > 0.0) {
          float flash = exp(-after * 12.0), cool = 1.0 - smoothstep(0.4, 1.6, after);
          col = mix(vec3(0.6, 0.08, 0.015), vec3(3.4, 2.7, 2.0), flash) * (core + edge * 0.3 * flash) * cool;
          float Rs = 0.25 + after * 5.0, shock = exp(-kxSq((r - Rs) / (0.07 + after * 0.2))) * (1.0 - smoothstep(0.12, 0.3, after));
          col += kxEmber(0.85) * shock * 1.2 + kxEmber(1.0) * flash * (1.0 - smoothstep(0.0, 0.9, r)) * 0.8;
          a = max(charA * 1.6 * (1.0 - smoothstep(1.0, 1.8, after)), edge * 0.8 * cool) + shock * 0.3;
        }
        gl_FragColor = vec4(col, a);
      }`,
  });
  const marks = new THREE.Mesh(geo, mat);
  marks.frustumCulled = false; marks.renderOrder = 4; marks.visible = false;
  scene.add(marks);

  // ---- the waves: a ring of wall, its foot on the ground ----
  const WAVES = 6, S = 96, ROWS = [0, 0.3, 1], WV = (S + 1) * ROWS.length;
  const wg = new THREE.BufferGeometry(), wPos = new Float32Array(WAVES * WV * 3), wUV = new Float32Array(WAVES * WV * 2), wK = new Float32Array(WAVES * WV * 2), wIdx = [];
  for (let w = 0; w < WAVES; w++) for (let r = 0; r < ROWS.length; r++) for (let i = 0; i <= S; i++) {
    const v = w * WV + r * (S + 1) + i; wUV[v * 2] = i / S; wUV[v * 2 + 1] = ROWS[r];
    if (i < S && r < ROWS.length - 1) wIdx.push(v, v + 1, v + S + 2, v, v + S + 2, v + S + 1);
  }
  const wpA = new THREE.BufferAttribute(wPos, 3).setUsage(THREE.DynamicDrawUsage), wkA = new THREE.BufferAttribute(wK, 2).setUsage(THREE.DynamicDrawUsage);
  wg.setAttribute('position', wpA); wg.setAttribute('aUV', new THREE.BufferAttribute(wUV, 2)); wg.setAttribute('aK', wkA); wg.setIndex(wIdx);
  const wmat = new THREE.ShaderMaterial({
    ...LIT, side: THREE.DoubleSide, uniforms: { uClock: clockU },
    vertexShader: 'attribute vec2 aUV; attribute vec2 aK; varying vec2 vUV; varying vec2 vK; void main() { vUV = aUV; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLSL_NOISE + /* glsl */ `
      uniform float uClock; varying vec2 vUV; varying vec2 vK;
      void main() {
        float u = vUV.x, v = vUV.y, f = vK.x, around = u * 6.2832 * vK.y;
        if (f <= 0.0) discard;
        // tongues of fire going up it, white-hot along its foot; its upper part ash and smoke, its top ragged, about 0.8 m
        float n = kxN(vec2(around * 1.3, v * 1.8 - uClock * 3.5)) * 0.5 + kxN(vec2(around * 3.7 + 7.0, v * 3.5 - uClock * 7.0)) * 0.32 + kxN(vec2(around * 9.0, v * 6.0 - uClock * 11.0)) * 0.18;
        float top = 0.68 + 0.36 * n, body = 1.0 - smoothstep(top - 0.035, top, v);
        if (body < 0.01) discard;
        float tongues = smoothstep(0.45, 0.75, kxN(vec2(around * 2.6, v * 1.1 - uClock * 5.0)) * 0.7 + kxN(vec2(around * 7.0, v * 2.0 - uClock * 8.0)) * 0.3);
        float base = exp(-v * 6.0), fire = clamp(base * 1.2 + tongues * (1.0 - v) * 0.9, 0.0, 1.5);
        float smoke = smoothstep(0.3, 0.75, v) * (1.0 - fire * 0.5);
        vec3 em = mix(kxEmber(0.45), kxEmber(1.0), clamp(base * 1.3, 0.0, 1.0)) * fire * 1.2 * (1.0 - 0.8 * smoke);
        float a = body * clamp(0.45 + 0.5 * smoke + 0.3 * fire, 0.0, 0.92) * f;
        gl_FragColor = vec4(em * body * f + vec3(0.045, 0.038, 0.034) * a * smoke, a);
      }`,
  });
  const walls = new THREE.Mesh(wg, wmat);
  walls.frustumCulled = false; walls.renderOrder = 5; walls.visible = false;
  scene.add(walls);
  const motes = createMotes(scene, 320, 9);

  const slots = Array.from({ length: MAX }, () => ({ id: -1, t0: -100, delay: 0, r: 0, x: 0, y: 0, z: 0, fired: true }));
  const waves = Array.from({ length: WAVES }, () => ({ id: -1, t0: 0, delay: 0, r: 0, x: 0, y: 0, z: 0, on: false }));
  let clock = 0, nextId = 1, lastMark = -1;
  const ground = (x, z) => world?.ground ? world.ground(x, z) : 0;
  const lay = (si, s) => {
    const R = s.r * EXT, seed = (s.id * 0.618) % 10;
    for (let v = 0; v < VT; v++) {
      const k = si * VT + v, x = s.x + q[k * 2] * s.r, z = s.z + q[k * 2 + 1] * s.r;
      pos[k * 3] = x; pos[k * 3 + 1] = ground(x, z) + (v < VP ? 0.05 + 0.01 * R : -0.02); pos[k * 3 + 2] = z;
      info[k * 4] = s.t0; info[k * 4 + 1] = s.delay; info[k * 4 + 2] = seed; info[k * 4 + 3] = s.r;
    }
    pA.needsUpdate = true; iA.needsUpdate = true;
  };
  const go = (s) => {
    // the moment: a burst of light up from it, a flash, splinters and sparks thrown out
    const y = s.y + 0.05, r = s.r;
    motes.emit(s.x, y, s.z, 0, 0, 0, 0.38, MK.column, 0.3 + r * 0.25, 3.2 + r * 0.9, 0, 0, 0, 0.2);
    motes.emit(s.x, y + 0.35, s.z, 0, 0, 0, 0.14, MK.flash, 0.6 + r * 0.45, 0, 0, 0, 0, 0.3);
    const nS = Math.min(14, 6 + Math.round(r * 3));
    for (let i = 0; i < nS; i++) { const a = Math.random() * 6.283, sp = 3 + Math.random() * 5, up = 4 + Math.random() * 5; motes.emit(s.x + Math.cos(a) * r * 0.3, y + 0.1, s.z + Math.sin(a) * r * 0.3, Math.cos(a) * sp, up, Math.sin(a) * sp, 0.6 + Math.random() * 0.5, MK.splinter, 0.028 + Math.random() * 0.02, 0.16 + Math.random() * 0.14, 0.6, 14); }
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, sp = 2 + Math.random() * 6; motes.emit(s.x + Math.cos(a) * r * 0.5, y, s.z + Math.sin(a) * r * 0.5, Math.cos(a) * sp, 4 + Math.random() * 9, Math.sin(a) * sp, 0.3 + Math.random() * 0.4, MK.spark, 0.016, 0.03, 2.5, 9); }
    s.fired = true;
  };
  const placeWave = (w) => {
    const age = clock - w.t0, k = Math.min(1, age / Math.max(0.05, w.delay)), rad = THREE.MathUtils.lerp(0.4, w.r, k);
    const rise = THREE.MathUtils.smoothstep(age, 0, 0.12), fade = (1 - THREE.MathUtils.smoothstep(k, 0.9, 1)) * rise, H = 0.82 * (0.4 + 0.6 * rise);
    const b = waves.indexOf(w) * WV;
    for (let i = 0; i <= S; i++) {
      const a = (i / S) * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a), x = w.x + cx * rad, z = w.z + sz * rad, g = ground(x, z);
      for (let r = 0; r < ROWS.length; r++) {
        const v = b + r * (S + 1) + i, lean = ROWS[r] * 0.18;
        wPos[v * 3] = x + cx * lean; wPos[v * 3 + 1] = g - 0.04 + ROWS[r] * H; wPos[v * 3 + 2] = z + sz * lean;
        wK[v * 2] = fade; wK[v * 2 + 1] = Math.max(1, rad * 1.2);
      }
    }
    // (a few sparks thrown up off it as it goes)
    if (fade > 0.2) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, x = w.x + Math.cos(a) * rad, z = w.z + Math.sin(a) * rad; motes.emit(x, ground(x, z) + 0.3, z, Math.cos(a) * 2, 2.5 + Math.random() * 3, Math.sin(a) * 2, 0.35, MK.spark, 0.014, 0.03, 1.5, 6); }
    return k < 1;
  };
  return {
    marks, walls,
    add(p, r, delay, kind = 'mark') {
      const id = nextId++;
      if (kind === 'wave') {
        let w = waves.find((x) => !x.on); if (!w) w = waves.reduce((a, b) => (a.t0 < b.t0 ? a : b));
        Object.assign(w, { id, t0: clock, delay: Math.max(0.05, delay), r, x: p.x, y: ground(p.x, p.z), z: p.z, on: true });
        motes.emit(p.x, w.y + 0.1, p.z, 0, 0, 0, 0.2, MK.flash, 0.9, 0, 0, 0, 0, 0.3);
        walls.visible = true; placeWave(w); wpA.needsUpdate = wkA.needsUpdate = true;
        return id;
      }
      let si = slots.findIndex((x) => x.fired && clock - (x.t0 + x.delay) > 1.8);
      if (si < 0) { let best = Infinity; slots.forEach((x, i) => { if (x.t0 + x.delay < best) { best = x.t0 + x.delay; si = i; } }); }
      const s = slots[si];
      Object.assign(s, { id, t0: clock, delay: Math.max(0.05, delay), r, x: p.x, y: ground(p.x, p.z), z: p.z, fired: false });
      lay(si, s); marks.visible = true; lastMark = Math.max(lastMark, clock + s.delay + 1.8);
      return id;
    },
    clear() {
      for (const s of slots) s.fired = true;
      for (let v = 0; v < MAX * VT; v++) info[v * 4] = -1e4; iA.needsUpdate = true;
      for (const w of waves) w.on = false; wK.fill(0); wkA.needsUpdate = true;
      marks.visible = walls.visible = false; lastMark = -1; motes.clear();
    },
    step(dt) {
      clock += dt; clockU.value = clock;
      for (const s of slots) if (!s.fired && clock >= s.t0 + s.delay) go(s);
      let any = false;
      for (const w of waves) {
        if (!w.on) continue;
        if (placeWave(w)) any = true;
        else { w.on = false; const b = waves.indexOf(w) * WV; wK.fill(0, b * 2, (b + WV) * 2); }
      }
      if (walls.visible) { wpA.needsUpdate = wkA.needsUpdate = true; }
      walls.visible = any;
      if (clock > lastMark) marks.visible = false;
      motes.step(dt);
    },
  };
}

/**
 * What is shown on him just before a blow (never on the screen's face): flash(pos, kind, scale = 1), step(dt).
 *   'parry'    a sharp gold-white cross of light, about 0.6 m, 0.18 s: it can be parried; now
 *   'peril'    a jagged ring of cracked red about him, 1.6 m across, 0.45 s: it cannot; dodge or jump
 *   'break'    a ring of ember shards breaking apart: his posture broken
 *   'counter'  a cool white-blue ring: the one who plays has earned a counter
 * One mesh (64 quads: room for 8 cues at once, and what a break throws).
 */
export function createHalo(scene) {
  const m = createMotes(scene, 64, 12);
  return {
    mesh: m.mesh,
    flash(p, kind, scale = 1) {
      if (kind === 'parry') {
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.18, MK.star, 0.32 * scale, 0, 0, 0, 0, 0.2);
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.09, MK.flash, 0.1 * scale, 0, 0, 0, 0, 0.21);
      } else if (kind === 'peril') {
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.45, MK.peril, 1.0 * scale, 0, 0, 0, 0, 0.3);
      } else if (kind === 'break') {
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.7, MK.shatter, 2.3 * scale, 0, 0, 0, 0, 0.3);
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.12, MK.flash, 0.7 * scale, 0, 0, 0, 0, 0.35);
        for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, sp = (4 + Math.random() * 5) * scale; m.emit(p.x, p.y, p.z, Math.cos(a) * sp, rnd(3) + 1.5, Math.sin(a) * sp, 0.6 + Math.random() * 0.4, MK.splinter, 0.03 * scale, (0.16 + Math.random() * 0.16) * scale, 1.2, 8); }
        for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, sp = (5 + Math.random() * 8) * scale; m.emit(p.x, p.y, p.z, Math.cos(a) * sp, rnd(4) + 2, Math.sin(a) * sp, 0.25 + Math.random() * 0.3, MK.spark, 0.016, 0.03, 3, 8); }
      } else if (kind === 'counter') {
        m.emit(p.x, p.y, p.z, 0, 0, 0, 0.4, MK.counter, 0.9 * scale, 0, 0, 0, 2, 0.3);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; m.emit(p.x + Math.cos(a) * 0.7 * scale, p.y + rnd(0.3), p.z + Math.sin(a) * 0.7 * scale, Math.cos(a) * 0.6, 1.2 + Math.random(), Math.sin(a) * 0.6, 0.35, MK.spark, 0.012, 0.05, 2, 0, 2); }
      }
    },
    step(dt) { m.step(dt); },
  };
}

/**
 * The shards he throws: dark crystal splinters about 0.5 m, their tails an ember, a short streak behind. They go
 * straight (no gravity); the game may steer `vel` itself. Three draw calls: the crystals, their streaks, and the sparks
 * they die in.
 *   fire(from, vel, { life = 2.5 }) -> id      kill(id)      get(id) -> { pos, vel, alive, age, life } (null if gone)
 *   each(fn(state, id)) over those alive      step(dt)
 */
export function createShards(scene, n = 32) {
  // (a long, uneven, six-sided crystal along +z: its point at +0.3, a ragged back at -0.2)
  const SIDES = 6, pts = [];
  const rings = [[0.07, 0.05], [-0.1, 0.038]].map(([z, r]) => Array.from({ length: SIDES }, (_, i) => { const a = (i / SIDES) * Math.PI * 2 + 0.3 * Math.sin(i * 7.1), rr = r * (0.75 + 0.5 * Math.abs(Math.sin(i * 3.7 + z * 10))); return [Math.cos(a) * rr, Math.sin(a) * rr, z + 0.02 * Math.sin(i * 5.3)]; }));
  const tip = [0, 0, 0.3], tail = [0.006, -0.004, -0.2];
  const tri = (a, b, c) => pts.push(...a, ...b, ...c);
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES, [a0, a1] = [rings[0][i], rings[0][j]], [b0, b1] = [rings[1][i], rings[1][j]];
    tri(tip, a0, a1); tri(a0, b0, b1); tri(a0, b1, a1); tri(tail, b1, b0);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const U = { uSun: { value: SUN.clone() }, uClock: { value: 0 }, uProt: PROTECT }; // (uProt: its shader reads it; GPT review)
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vL; varying vec3 vW; void main() { vL = position; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: GLSL_NOISE + GLSL_GLASS + /* glsl */ `
      uniform float uClock; uniform float uProt; varying vec3 vL; varying vec3 vW;
      void main() {
        vec3 N, V; vec3 c = kxGlass(vW, N, V);
        float tail = smoothstep(0.02, -0.2, vL.z), seam = 1.0 - smoothstep(0.0, 0.08, abs(kxN(vec2(vL.z * 14.0, atan(vL.y, vL.x) * 2.0)) - 0.5));
        c += kxEmber(0.35 + 0.6 * tail) * (tail * 1.3 + seam * 0.4 * (0.3 + tail)) * (0.85 + 0.15 * sin(uClock * 20.0 + vL.z * 30.0));
        // (alpha out under the feel director: what he throws keeps its colours, feel/protect.js)
        gl_FragColor = vec4(c, 1.0 - uProt);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceMatrix.array.fill(0); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false;
  scene.add(mesh);
  // their streaks: a quad each, from where it is back along its way
  const sg = new THREE.InstancedBufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), aD = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('aP', aP); sg.setAttribute('aD', aD); sg.instanceCount = n;
  const smat = new THREE.ShaderMaterial({
    ...LIT, side: THREE.DoubleSide, uniforms: { uClock: U.uClock },
    vertexShader: /* glsl */ `
      attribute vec4 aP; attribute vec4 aD; varying vec2 vC;
      void main() {
        vC = position.xy;
        if (aP.w < 0.5) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vec3 toCam = normalize(cameraPosition - aP.xyz), side = normalize(cross(aD.xyz, toCam) + vec3(1e-5));
        vec3 w = aP.xyz - aD.xyz * (0.12 + position.y * aD.w) + side * position.x * 0.07 * (1.0 - 0.75 * position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */ `
      uniform float uClock; varying vec2 vC;
      void main() {
        // (an ember streak, hottest where it leaves the shard; and a faint warm haze about it)
        float across = 1.0 - abs(vC.x), along = 1.0 - vC.y, core = pow(max(across, 0.0), 3.0) * pow(max(along, 0.0), 1.4), haze = max(across, 0.0) * max(along, 0.0) * 0.25;
        gl_FragColor = vec4(kxEmber(0.4 + 0.55 * along) * core * 1.2 + vec3(1.0, 0.6, 0.35) * haze * 0.25, core * 0.18);
      }`,
  });
  const streaks = new THREE.Mesh(sg, smat);
  streaks.frustumCulled = false; streaks.renderOrder = 8; streaks.visible = false;
  scene.add(streaks);
  const motes = createMotes(scene, 128, 9);
  const st = Array.from({ length: n }, () => ({ id: -1, pos: V(), vel: V(), alive: false, age: 0, life: 0, spin: 0 }));
  let nextId = 1, cursor = 0;
  const X = V(), Y = V(), Z = V(), UP = V(0, 1, 0);
  const slotOf = (id) => { for (let i = 0; i < n; i++) if (st[i].id === id) return i; return -1; };
  const die = (i, puff) => {
    const s = st[i]; if (!s.alive) return;
    s.alive = false; mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); mesh.instanceMatrix.needsUpdate = true; aP.array[i * 4 + 3] = 0; aP.needsUpdate = true;
    if (puff) {
      const p = s.pos;
      motes.emit(p.x, p.y, p.z, 0, 0, 0, 0.08, MK.flash, 0.25, 0, 0, 0, 0, 0.1);
      for (let k = 0; k < 6; k++) motes.emit(p.x, p.y, p.z, rnd(4), rnd(3) + 1.5, rnd(4), 0.2 + Math.random() * 0.2, MK.spark, 0.014, 0.03, 3, 6);
      for (let k = 0; k < 3; k++) motes.emit(p.x, p.y, p.z, rnd(3), rnd(2) + 2, rnd(3), 0.5, MK.splinter, 0.02, 0.1, 1.5, 9);
    }
  };
  return {
    mesh, streaks,
    fire(from, vel, { life = 2.5 } = {}) {
      let i = -1;
      for (let k = 0; k < n; k++) { const j = (cursor + k) % n; if (!st[j].alive) { i = j; break; } }
      if (i < 0) { i = cursor % n; die(i, false); }
      cursor = i + 1;
      const s = st[i]; s.id = nextId++; s.pos.copy(from); s.vel.copy(vel); s.alive = true; s.age = 0; s.life = life; s.spin = Math.random() * 6.283;
      mesh.visible = streaks.visible = true;
      return s.id;
    },
    kill(id) { const i = slotOf(id); if (i >= 0) die(i, true); },
    get(id) { const i = slotOf(id); return i >= 0 && st[i].alive ? st[i] : null; },
    each(fn) { for (let i = 0; i < n; i++) if (st[i].alive) fn(st[i], st[i].id); },
    step(dt) {
      U.uClock.value += dt;
      const m = mesh.instanceMatrix.array; let any = false;
      for (let i = 0; i < n; i++) {
        const s = st[i]; if (!s.alive) continue;
        any = true; s.age += dt; s.pos.addScaledVector(s.vel, dt);
        if (s.age >= s.life) { die(i, true); continue; }
        const sp = s.vel.length(); Z.copy(s.vel).divideScalar(sp || 1); if (!sp) Z.set(0, 0, 1);
        X.crossVectors(UP, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X);
        // (turning about its way as it goes, so its facets catch the sun; grown in over its first instant)
        const a = s.spin + s.age * 9, c = Math.cos(a), sn = Math.sin(a), k = Math.min(1, s.age / 0.06) * (1 - THREE.MathUtils.smoothstep(s.age, s.life - 0.1, s.life) * 0.6), o = i * 16;
        m[o] = (X.x * c + Y.x * sn) * k; m[o + 1] = (X.y * c + Y.y * sn) * k; m[o + 2] = (X.z * c + Y.z * sn) * k; m[o + 3] = 0;
        m[o + 4] = (Y.x * c - X.x * sn) * k; m[o + 5] = (Y.y * c - X.y * sn) * k; m[o + 6] = (Y.z * c - X.z * sn) * k; m[o + 7] = 0;
        m[o + 8] = Z.x * k; m[o + 9] = Z.y * k; m[o + 10] = Z.z * k; m[o + 11] = 0; m[o + 12] = s.pos.x; m[o + 13] = s.pos.y; m[o + 14] = s.pos.z; m[o + 15] = 1;
        aP.array[i * 4] = s.pos.x; aP.array[i * 4 + 1] = s.pos.y; aP.array[i * 4 + 2] = s.pos.z; aP.array[i * 4 + 3] = 1;
        aD.array[i * 4] = Z.x; aD.array[i * 4 + 1] = Z.y; aD.array[i * 4 + 2] = Z.z; aD.array[i * 4 + 3] = Math.min(1.3, Math.min(s.age * sp, sp * 0.05) + 0.15);
      }
      if (any) { mesh.instanceMatrix.needsUpdate = true; aP.needsUpdate = true; aD.needsUpdate = true; }
      mesh.visible = streaks.visible = any;
      motes.step(dt);
    },
  };
}

/**
 * A parry, a block, a deflection: burst(pos, dir, kind = 'parry' | 'block' | 'deflect', power = 1), step(dt).
 * Sparks thrown along `dir`, a white-hot flash of about 0.06 s, short ember streaks; a block duller and smaller, a
 * deflection sprayed off to one side. One mesh (192 quads).
 */
export function createSpark(scene) {
  const m = createMotes(scene, 192, 12), d = V(), side = V(), o = V(), UP = V(0, 1, 0);
  return {
    mesh: m.mesh,
    burst(p, dir, kind = 'parry', power = 1) {
      d.copy(dir); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); d.normalize();
      const block = kind === 'block', deflect = kind === 'deflect', pw = Math.max(0.2, power), tint = block ? 1 : 0;
      m.emit(p.x, p.y, p.z, 0, 0, 0, block ? 0.07 : 0.06 + 0.02 * pw, MK.flash, (block ? 0.28 : 0.42) * Math.sqrt(pw), 0, 0, 0, tint, 0.15);
      if (kind === 'parry') { m.emit(p.x, p.y, p.z, 0, 0, 0, 0.12, MK.star, 0.45 * Math.sqrt(pw), 0, 0, 0, 0, 0.16); m.emit(p.x, p.y, p.z, 0, 0, 0, 0.16, MK.ring, 0.45 * Math.sqrt(pw), 0, 0, 0, 0, 0.1); }
      side.crossVectors(d, UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); if (Math.random() < 0.5) side.negate();
      // (sparks: fast and straight, along the way of it; or off to the side, skimming)
      const nS = Math.round((block ? 12 : deflect ? 22 : 20) * pw);
      for (let i = 0; i < nS; i++) {
        if (deflect) { o.copy(side).addScaledVector(d, 0.35 + rnd(0.3)).addScaledVector(UP, rnd(0.25)).normalize(); cone(o, o, 0.25); } else cone(o, d, block ? 0.7 : 0.5);
        const sp = (block ? 5 + Math.random() * 5 : 8 + Math.random() * 10) * (0.7 + 0.3 * pw);
        m.emit(p.x, p.y, p.z, o.x * sp, o.y * sp, o.z * sp, (block ? 0.15 : 0.14) + Math.random() * 0.2, MK.spark, block ? 0.012 : 0.014, block ? 0.02 : 0.03, 4, 7, tint);
      }
      // (embers: slower, longer, falling)
      const nE = Math.round((block ? 4 : 10) * pw);
      for (let i = 0; i < nE; i++) {
        cone(o, deflect ? side : d, 1.0); const sp = 1.5 + Math.random() * 3.5;
        m.emit(p.x, p.y, p.z, o.x * sp, o.y * sp + 1, o.z * sp, 0.4 + Math.random() * 0.5, MK.spark, 0.018, 0.02, 2, 4, block ? 1 : 0);
      }
    },
    step(dt) { m.step(dt); },
  };
}

/**
 * What he leaves where he was when he blinks: leave(mesh, opacity = 0.35, life = 0.25), step(dt).
 * Given his SkinnedMesh (or anything holding one), a ghost of him as he stood: his own geometry, drawn by a copy of
 * his bones as they were that frame, in ash, rimmed and breaking up as it goes (4 at once; one draw call each), with
 * a little ash thrown off it. Given anything else, a column of ash puffs about 2.6 m high in a man's shape.
 */
export function createAfterimage(scene) {
  const GH = 2, motes = createMotes(scene, 96, 7);
  const ghosts = Array.from({ length: GH }, () => ({ mesh: null, src: null, t: 0, life: 1, op: 0, U: { uK: { value: 0 }, uU: { value: 0 }, uSeed: { value: Math.random() * 10 } } }));
  let cursor = 0;
  const matFor = (U) => new THREE.ShaderMaterial({
    ...LIT, side: THREE.FrontSide, uniforms: U,
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vW;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vN = normalize(mat3(modelMatrix) * objectNormal); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: GLSL_NOISE + /* glsl */ `
      uniform float uK; uniform float uU; uniform float uSeed; varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float rim = pow(1.0 - abs(dot(normalize(vN), V)), 1.6);
        // (crumbling away in flakes as it goes)
        float flake = kxN(vW.xy * 9.0 + vec2(vW.z * 7.0, uSeed)) * 0.6 + kxN(vW.zy * 3.0 + uSeed) * 0.4;
        if (flake < uU * 1.1 - 0.1) discard;
        float a = min(1.0, uK * (0.75 + 0.9 * rim));
        vec3 col = vec3(0.3, 0.285, 0.275) * (0.45 + 0.8 * rim) * a + kxEmber(0.55) * step(0.93, kxN(vW.xy * 40.0 + vec2(vW.z * 31.0, uSeed))) * uK * (1.0 - uU) * 0.7;
        gl_FragColor = vec4(col, a);
      }`,
  });
  // (a man's shape in ash, as puffs [x, y, size]: legs, hips, body, shoulders, arms, neck, head)
  const ASH_MAN = [[0.14, 0.15, 0.17], [-0.14, 0.15, 0.17], [0.14, 0.5, 0.18], [-0.14, 0.5, 0.18], [0.13, 0.85, 0.2], [-0.13, 0.85, 0.2], [0, 1.15, 0.26], [0, 1.45, 0.3], [0, 1.75, 0.32],
    [0.34, 1.9, 0.2], [-0.34, 1.9, 0.2], [0.42, 1.55, 0.15], [-0.42, 1.55, 0.15], [0.46, 1.2, 0.13], [-0.46, 1.2, 0.13], [0, 2.05, 0.2], [0, 2.3, 0.19], [0, 2.5, 0.15]];
  const findSkinned = (o) => { if (o?.isSkinnedMesh) return o; let f = null; o?.traverse?.((c) => { if (!f && c.isSkinnedMesh && c.visible) f = c; }); return f; };
  const ash = (x, y, z, opacity, life, h = 2.6) => {
    // (a man's shape in ash: legs, body, shoulders, head)
    for (const [ox, oy, s] of ASH_MAN) for (let k = 0; k < 2; k++) motes.emit(x + ox + rnd(0.05), y + (oy + rnd(0.06)) * h / 2.6, z + rnd(0.05), rnd(0.15), 0.15 + Math.random() * 0.25, rnd(0.15), life * (2.2 + Math.random()), MK.ash, s * h / 2.6 * (0.8 + 0.3 * k), Math.min(1, opacity * 2.4), 1.4, -0.2);
  };
  return {
    leave(mesh, opacity = 0.35, life = 0.25) {
      const src = findSkinned(mesh);
      if (!src || !src.skeleton) {
        const p = mesh?.getWorldPosition ? mesh.getWorldPosition(V()) : mesh?.isVector3 ? mesh : null;
        if (p) ash(p.x, p.y, p.z, opacity, life);
        return;
      }
      const g = ghosts[cursor++ % GH];
      if (g.src !== src) {
        // (made once for each body it is asked of: his geometry, shared; bones of its own, held as they were)
        if (g.mesh) { scene.remove(g.mesh); g.mesh.material.dispose(); g.mesh.skeleton.boneTexture?.dispose(); }
        const sk = new THREE.Skeleton(src.skeleton.bones, src.skeleton.boneInverses);
        sk.update = () => {};
        const gm = new THREE.SkinnedMesh(src.geometry, matFor(g.U));
        gm.bindMode = src.bindMode; gm.skeleton = sk; gm.bindMatrix.copy(src.bindMatrix); gm.bindMatrixInverse.copy(src.bindMatrixInverse);
        gm.matrixAutoUpdate = false; gm.frustumCulled = false; gm.renderOrder = 7; gm.visible = false; gm.castShadow = false;
        scene.add(gm); g.mesh = gm; g.src = src;
      }
      const sk = g.mesh.skeleton, from = src.skeleton.boneMatrices;
      sk.boneMatrices.set(from.length <= sk.boneMatrices.length ? from : from.subarray(0, sk.boneMatrices.length));
      if (sk.boneTexture) sk.boneTexture.needsUpdate = true;
      g.mesh.matrix.copy(src.matrixWorld); g.mesh.matrixWorld.copy(src.matrixWorld);
      if (g.mesh.bindMode === 'attached') g.mesh.bindMatrixInverse.copy(src.matrixWorld).invert();
      g.t = 0; g.life = Math.max(0.05, life); g.op = opacity; g.U.uK.value = opacity; g.U.uU.value = 0; g.mesh.visible = true;
      // (and a little ash thrown off it)
      const e = src.matrixWorld.elements;
      for (let i = 0; i < 7; i++) motes.emit(e[12] + rnd(0.35), e[13] + 0.3 + Math.random() * 2.2, e[14] + rnd(0.35), rnd(0.4), 0.3 + Math.random() * 0.4, rnd(0.4), g.life * 3, MK.ash, 0.2 + Math.random() * 0.15, opacity * 1.2, 1.5, -0.2);
    },
    step(dt) {
      for (const g of ghosts) {
        if (!g.mesh?.visible) continue;
        g.t += dt; const u = g.t / g.life;
        if (u >= 1) { g.mesh.visible = false; continue; }
        g.U.uU.value = u; g.U.uK.value = g.op * (1 - u * u);
      }
      motes.step(dt);
    },
  };
}

/** For the look-tool (tools/king-fx-look.mjs): all of them made in a scene, as the game would. */
export function __testAll(scene, world) {
  return { blades: createBlades(scene), sigils: createSigils(scene, world), halo: createHalo(scene), shards: createShards(scene), spark: createSpark(scene), after: createAfterimage(scene) };
}
// (reached from the built page only when it is opened with ?fxtest)
if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]fxtest\b/.test(location.search)) window.__kingFxTest = __testAll;

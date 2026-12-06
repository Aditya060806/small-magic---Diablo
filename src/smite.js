// Smite: a spear of lightning, and what the sky does to whatever it is planted in.
//
// Held, it gathers on whoever casts it: arcs of blue lightning crawl over them and run out along the ground at their
// feet, the day goes dark about them, and over their head a spear of it grows: a straight white-hot shaft with
// strands of lightning wound round it, longer the longer it is held. Let go, they throw it: a burst where it left,
// and the spear is seen to fly, turning over as it goes, and plants itself upright in the place. There it stands and
// burns, for a second or two: rings go out from its foot over the ground, one after another, dust rolls away from it,
// embers rise, and the dark deepens. Then the sky comes down the spear: one bolt as thick as a tower, everything
// white, lightning thrown out from it in every direction, the ground blown open and whatever stood near thrown down;
// and the pillar stands there a while yet. How much of all this there is goes by how long it was held.
//
// It asks the physics for a tap where the spear plants and one blow (`ruin.blast`) when the sky answers, and no more.
import * as THREE from 'three';
import { createStrokes } from './stroke.js';
import { SIGIL } from './sigil.js';

/** How long it takes to gather in full (s); how long the spear flies; how long after the sky's answer it is over. */
export const FULL = 2.2, FLY = 0.42, OVER = 3.6;
// The throw is a javelin's, and has weight: let go, their arm is first drawn further back and their chest opened
// (half of WIND); then they come through, hips and chest and then the arm over the top, and it leaves their hand at
// the end of WIND; and they go on after it, FOLLOW long, their whole body tipped forward as a thrower falls after a throw.
const WIND = 0.42, FOLLOW = 0.55;
// How long the spear is held back, at the least, before it is thrown (s): let go sooner, and they still draw it back
// the whole way, and are seen so, before their arm comes through.
const POSE = 0.34;
// (its colours: the lightning, its hot core, and its embers. `RED` is what it is called from when it was red.)
const RED = [0.22, 0.75, 3.8], HOT = [1.5, 2.5, 3.9], EMBER = [0.3, 0.9, 2.8], GLOW = [0.5, 1.3, 3.6], PALE = [0.5, 0.52, 0.56];
const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();

/**
 * Smite, as it is cast: not one spear but as many as are thrown (there is no end to how many: another is made whenever
 * all there are are in use). One is in hand or lately thrown (the last begun);
 * the others are standing where they landed, or being answered. So another can be thrown as soon as the last has
 * landed, while the sky is still coming down on that one. What the page and whoever cast it are told is the most of
 * what any of them asks.
 */
export function createSmite(o) {
  let cur = null;
  // (one that is over does not hush another that is gathering)
  const one = () => createOne({ ...o, heard: (what, q) => { if (q?.what === 'end' && cur?.phase === 'charge') return; o.heard?.(what, q); } });
  const all = [one(), one(), one(), one()];
  cur = all[0];
  const most = (k) => Math.max(...all.map((s) => s[k])), top = (f) => all.reduce((m, s) => (f(s) > f(m) ? s : m));
  return {
    get phase() { return cur.phase; }, get busy() { return all.some((s) => s.busy); },
    /** Whether another can be begun: the last has landed (or there is none). */
    get free() { const p = cur.phase; return p === 'idle' || p === 'planted' || p === 'after'; },
    /** For tests: how many there are, in use or not. */
    get made() { return all.length; },
    get heat() { return cur.heat; }, get might() { return cur.might; }, get kick() { return most('kick'); },
    get centre() { return cur.centre; }, get reach() { return cur.reach; },

    // (the page is shaken by less than half of what each asks, and never past a limit: with several going off it was too much)
    get shake() { return Math.min(1.1, most('shake') * 0.42); }, get white() { return most('white'); }, get ink() { return all.find((s) => s.ink)?.ink ?? 0; }, get fov() { return most('fov'); }, get dark() { return most('dark'); },
    // (the world is slowed for a strike only while no other spear is in hand or in the air: one being aimed is not held up by the last one's strike)
    get pace() { const p = cur.phase; return p === 'charge' || p === 'throw' || p === 'thrown' ? 1 : Math.min(...all.map((s) => s.pace)); },
    get shockR() { return top((s) => s.shockP).shockR; }, get shockP() { return most('shockP'); }, get shockAt() { return top((s) => s.shockP).shockAt; },
    get light() { return top((s) => s.light.power).light; }, get dust() { return (all.find((s) => s.dust.on) ?? cur).dust; },
    get strokes() { return all.reduce((n, s) => n + s.strokes, 0); },
    who(f, tip, grip) { for (const s of all) s.who(f, tip, grip); },
    get hurl() { return cur.hurl ?? all.find((s) => s.hurl)?.hurl ?? null; },
    get leap() { return cur.leap; }, get lies() { return cur.lies; }, get view() { return most('view'); },
    get tilt() { return top((s) => Math.abs(s.tilt)).tilt; },
    mark(at, camera) { for (const s of all) if (s !== cur) s.mark(null); cur.mark(at, camera); },
    get lifts() { return all.some((s) => s.lifts); },
    begin() { if (!this.free) return; let next = all.find((s) => s.phase === 'idle'); if (!next) { next = one(); all.push(next); } cur = next; cur.begin(); },
    hold(dt, at) { cur.hold(dt, at); }, release(at, tip, on) { cur.release(at, tip, on); },
    clear() { for (const s of all) s.clear(); }, update(dt, realDt) { for (const s of all) s.update(dt, realDt); },
  };
}
function createOne({ air, world, fx, fire, ruin, scene, heard }) {
  const U = air.uniforms, rnd = fx.rnd;
  const floor = (x, z) => Math.max(world.ground(x, z), world.water);
  // its own lightning: strokes that may be as broad as they are told (a duel's are never broad, however near)
  const strokes = createStrokes(scene, floor, { most: 60, segs: 9216 });
  const down = V(0, 1, 0);
  // Where the sky's bolt is striking now. On the ground, that is the place. Up on something built, it is the place at
  // first; then, as what it struck comes down, it goes down with it to the ground under the place (`under`), and once
  // it is in the ground it spreads: out over the ground from there, far, and again and again while the bolt lasts.
  const hitAt = V(), under = V();
  let sinkT = -1, grounded = true, spreadIn = 0;
  // (thrown not at a place but at someone: where on them, kept as they move (titan-body.js, `pin`); nothing, otherwise)
  let pin = null;
  // (the blows of the sky's bolt: when each comes, s after the first; which is next; and the two paths they come down)
  const flashes = []; let flashN = 0, flashT = 0, seedA = 1, seedB = 2;
  // (the flash climbs: how long it takes from the spear to the sky, s; how far into that it is, or -1; and when what is struck is next written over with it)
  const CLIMB = 0.5, ro = new THREE.Vector3(), rd = new THREE.Vector3(); let riseT = -1, carryIn = 0;
  const gripAt = V(), aim = V(), hurl = { on: false, thrust: 0, dir: aim };
  let viewK = 0, sinceLet = -1, tilt = 0, grown = 0, letGo = false;
  /** How far their body is tipped, back (less than nothing) or forward, by how far through the throw they are. */
  const tipped = (u) => u < 0.25 ? -0.12 - 0.3 * (u / 0.25) : u < 0.5 ? -0.42 + 0.62 * ((u - 0.25) / 0.25) : u < 0.75 ? 0.2 + 0.75 * ((u - 0.5) / 0.25) : 0.95 - 0.2 * ((u - 0.75) / 0.25);
  /** The spear in their hand: along the line from their hand to the place, most of it before them, so much of it grown. */
  function inHand(g) {
    b.copy(staffed ? gripAt : a.copy(feet).setY(feet.y + 2.4)); aim.copy(C).sub(b); if (aim.lengthSq() < 0.01) aim.set(0, -0.5, 1); aim.normalize();
    head.copy(b).addScaledVector(aim, 1.0 + 3.8 * g); tail.copy(b).addScaledVector(aim, -(0.5 + 1.4 * g));
    thick0 = 0.08 + 0.1 * g;
  }
  let staffed = false, long0 = 3, thick0 = 0.1, flyFor = FLY; const leapH = 16;
  const C = V(), from = V(), sky = V(), a = V(), b = V(), feet = V(), tipAt = V(), tail = V(), head = V(), way = V(), lean = V(), was = V();
  let spearIn = 0, ringIn = 0, ringT = -1, rings = 0, whiteHold = 0, pillarFor = 0, pillarIn = 0;
  /** How long the spear stands planted before the sky answers it (s). */
  const stands = () => 0.75 + 1.0 * might;
  /** Whether the place is on the ground, or up on something built: what is done to the ground is not done to a wall. */
  const low = () => !pin && C.y - floor(C.x, C.z) < 1.2;
  // rings of light that go out over the ground from its foot: when each began (0 to 1 of its life), and how far it goes
  const waves = [-1, -1, -1, -1], wavesFar = [0, 0, 0, 0];
  // (No rings go out over the ground from it any more: a ring on the ground is what the next one is aimed with, and
  // rings pulsing where the last landed were mistaken for it. Its rings are on the spear itself now: see `lay`.)
  const wave = () => {};
  let phase = 'idle', t = 0, held = 0, might = 0, crawlIn = 0, earthIn = 0, forksIn = -1, forks = 0, struck = false, stood = false;
  // what the page is told
  let shake = 0, white = 0, ink = 0, fov = 0, dark = 0, pace = 1, kick = 0, shockR = 0, shockP = 0, hitT = -1;
  const light = { x: 0, y: -999, z: 0, r: 1, c: [1, 1, 1], power: 0 };
  const dust = { on: false, C: V(), R: 0, T: 10, power: 0, floor: 0, tall: 8 };
  const heat = () => Math.min(1, held / FULL);

  // The spear itself: two bolts of lightning plaited together. Each goes round the spear's line in crooked strokes, on
  // opposite sides of it, so that seen from anywhere they cross and cross again all down its length; toward its head
  // they close on one another and meet, and that meeting is its point. At its tail they stand open: it has one point. Each is
  // white-hot with blue at its edges, and has a glow about it. It is made three times over, each crooked another way,
  // and which is shown changes many times a second: so it writhes, as lightning does, and keeps its shape.
  const lance = new THREE.Group(), lanceMats = [], lanceLooks = [], WIDE0 = 0.05, HOOPS = 7, hoops = [];
  // (how many of its rune circles have come: as far as it has been held, 0 to 1)
  let runed = 0;
  {
    const mat = (halo) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uOn: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vY; void main() { vY = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform float uT; uniform float uOn; varying vec3 vN; varying vec3 vV; varying float vY;
        void main() {
          float f = abs(dot(normalize(vN), normalize(vV))), fl = 0.85 + 0.15 * sin(vY * 70.0 - uT * 50.0);
          vec3 c = ${'${halo}'};
          gl_FragColor = vec4(c * fl * uOn, 1.0);
        }`.replace('${halo}', halo ? 'vec3(0.1, 0.45, 2.4) * pow(f, 1.6) * 0.55' : 'mix(vec3(0.35, 1.2, 4.4), vec3(4.4, 4.6, 4.8), pow(f, 0.6))'),
    });
    const core = mat(false), glow = mat(true); lanceMats.push(core, glow);
    // (how far from the spear's line the strands are, by how far along it: nothing at the head, and less at the tail)
    const out = (u) => WIDE0 * (0.6 + 0.4 * Math.min(1, u / 0.15)) * (u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.45) ** 1.15);
    // (its shaft: one straight bright line down the middle of it, a hair thick, thinning to nothing at its head)
    {
      const prof = (u) => (0.3 + 0.7 * Math.min(1, u / 0.2)) * (u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.38) ** 1.3);
      for (const [m, wide] of [[core, 0.26], [glow, 0.7]]) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector2(Math.max(1e-4, WIDE0 * wide * prof(i / 24)), i / 24 - 0.5)); const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), m); mesh.frustumCulled = false; mesh.renderOrder = 11; lance.add(mesh); }
    }
    // (and about the shaft, not a coil: two ragged arcs that leave it and come back to it, in to it and out from it
    // by turns, each on whichever side it happens to be thrown)
    const n = 11;
    for (let look = 0; look < 3; look++) {
      const g = new THREE.Group();
      for (let strand = 0; strand < 2; strand++) {
        const pts = []; let th = Math.random() * 6.283;
        for (let i = 0; i <= n; i++) {
          const u = i / n, end = i === 0 || i === n, far = (i + strand) % 2 === 1, r = end ? 0 : out(u) * (far ? 0.55 + 0.45 * Math.random() : 0.04 + 0.16 * Math.random());
          th = far ? th + (1.6 + 3 * Math.random()) * (Math.random() < 0.5 ? -1 : 1) : th;
          pts.push(new THREE.Vector3(Math.cos(th) * r, u - 0.5 + (end ? 0 : (Math.random() - 0.5) * 0.35 / n), Math.sin(th) * r));
        }
        const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
        for (const [m, thick] of [[core, 0.0046], [glow, 0.014]]) { const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 4, thick, 5, false), m); mesh.frustumCulled = false; mesh.renderOrder = 11; g.add(mesh); }
      }
      g.visible = false; lance.add(g); lanceLooks.push(g);
    }
    lance.visible = false; scene.add(lance);
    // (its rings: thin hoops of light about the shaft, square to it, that run from its tail to its point one after
    // another, widening as they leave the tail and closing as they come to the point)
    // (each is the rune circle the ground is given where a spell is aimed: the same writing, on a disc of air)
    for (let i = 0; i < HOOPS; i++) {
      const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { ...Object.fromEntries(Object.keys(U).map((k) => [k, U[k]])), uOn: { value: 0 }, uTurn: { value: i * 1.3 } },
        vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vC; uniform sampler2D tRunes; uniform float uNow; uniform float uOn; uniform float uTurn;
          ` + SIGIL + /* glsl */ `
          void main() {
            if (length(vC) > 1.0) discard;
            float I = min(sigil(vC, 7.0, uNow * (uTurn > 3.0 ? -1.1 : 0.9) + uTurn, 1.0, max(0.014, length(fwidth(vC)))), 1.6);
            vec3 hue = vec3(0.23, 0.61, 1.0);
            gl_FragColor = vec4((hue * I * 1.6 + vec3(0.6, 0.8, 1.0) * max(I - 0.9, 0.0)) * uOn, 1.0);
          }`,
      }));
      mesh.frustumCulled = false; mesh.renderOrder = 11; lance.add(mesh); hoops.push(mesh);
    }
  }
  let lanceT = 0, lookIn = 0, lookNow = 0;
  const spin = new THREE.Quaternion();
  /** The spear lies from the tail to the head; so far out from its line do its strands go (m). */
  function lay(thick, dt) {
    a.copy(head).sub(tail); const long = a.length(); if (long < 0.01) { lance.visible = false; return; }
    lanceT += dt;
    lance.position.copy(tail).addScaledVector(a, 0.5); lance.quaternion.setFromUnitVectors(UP, a.multiplyScalar(1 / long)).multiply(spin.setFromAxisAngle(UP, lanceT * 0.9));
    lance.scale.set(thick / WIDE0, long, thick / WIDE0); lance.visible = true;
    if ((lookIn -= dt) <= 0) { lookIn = 0.1; lookNow = (lookNow + 1 + Math.floor(Math.random() * 2)) % 3; for (let i = 0; i < 3; i++) lanceLooks[i].visible = i === lookNow; }
    for (const m of lanceMats) { m.uniforms.uT.value = lanceT; m.uniforms.uOn.value = 0.85 + 0.3 * Math.random(); }
    // (the rune circles: they do not run along it. Each has its place on the shaft, the first at the point and the
    // last at the tail, and they come one at a time as it is held, point first; each that comes is bigger than the
    // one before it. Thrown, it keeps those it had.)
    for (let i = 0; i < HOOPS; i++) {
      const on = Math.min(1, Math.max(0, (runed * HOOPS - i) / 0.5)), h = hoops[i], wide = (0.2 + 0.15 * i) * (0.55 + 0.45 * on * (2 - on));
      h.visible = on > 0.001; h.position.set(0, 0.42 - 0.8 * i / (HOOPS - 1), 0); h.scale.setScalar(Math.max(1e-3, wide * WIDE0 / thick)); h.material.uniforms.uOn.value = 0.95 * on;
    }
  }
  // Its mark, on what is built: a ring with a point in it and four strokes about it, turned to the eye and drawn over
  // everything, the same size on the page however far off it is. (A circle written on the wall itself was tried: what
  // is built is not flat enough to carry one. On the ground, the ground's own circle is its mark, as for every spell.)
  const markMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uHot: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uT; uniform float uHot; varying vec2 vU;
      void main() {
        float d = length(vU), a = atan(vU.y, vU.x) + uT * 0.9;
        float ring = 1.0 - smoothstep(0.035, 0.07, abs(d - 0.72));
        float dot_ = 1.0 - smoothstep(0.07, 0.11, d);
        float tick = (1.0 - smoothstep(0.1, 0.16, abs(sin(a * 2.0)))) * (1.0 - smoothstep(0.0, 0.03, abs(d - 0.5) - 0.12));
        float inner = (1.0 - smoothstep(0.02, 0.045, abs(d - (0.72 - 0.4 * uHot)))) * uHot;
        float v = max(max(ring, dot_), max(tick, inner));
        gl_FragColor = vec4(mix(vec3(0.5, 1.5, 4.0), vec3(3.2, 3.6, 4.0), uHot) * v, 1.0);
      }`,
  }));
  markMesh.visible = false; markMesh.frustumCulled = false; markMesh.renderOrder = 13; scene.add(markMesh);
  let markLive = 0;
  /** The spear, from its tail to its head: a hot straight shaft, and strands wound round it. Drawn again every twentieth of a second, so that it writhes. (k: how great, 0 to 1.) */
  function spear(k, dt, stood = false, w = 1, wild = 1, thick = 0.2) {
    lay(thick, dt);
    if ((spearIn -= dt) > 0) return;
    spearIn = stood ? 0.06 : 0.1;
    strokes.bolt(tail, head, RED, null, { wide: (0.6 + 0.6 * k) * w, lasts: 0.12, amp: (stood ? 1.4 + 0.8 * k : 0.7) * wild, far: stood ? 2.2 : 1, forks: stood ? 1 : 0, bow: stood ? 0.25 : 0.1 });
  }
  /** The spear lands, and stands in the place. */
  function plant() {
    const p = might, onLand = world.ground(C.x, C.z) > world.water && low();
    phase = 'planted'; t = 0; ringIn = 0.12; ringT = -1; rings = 0; spearIn = 0;
    // (in someone: it lies in them as it went in, and is turned as they turn)
    if (pin) pin.keep(aim);
    lean.copy(feet).sub(C).setY(0); if (lean.lengthSq() > 0.01) lean.normalize(); lean.multiplyScalar(0.13).add(UP).normalize();
    if (low()) strokes.earth(C, RED, { far: 5 + 9 * p, lasts: 0.5, many: Math.round(8 + 6 * p), wide: 1.8 + 1.6 * p });
    for (let k = 0, n = Math.round(5 + 6 * p); k < n; k++) { const ang = Math.random() * 6.283, d = 4 + 9 * p * Math.random(); b.set(C.x + Math.cos(ang) * d, C.y + d * (0.3 + 0.9 * Math.random()), C.z + Math.sin(ang) * d); strokes.bolt(a.copy(C).setY(C.y + 0.6), b, RED, null, { wide: 0.8 + 1.2 * p, lasts: 0.3, amp: 1.5, far: 2 }); }
    white = Math.max(white, 0.55); shake = Math.max(shake, 0.7 + 0.6 * p); fov = Math.max(fov, 2 + 3 * p);
    Object.assign(light, { x: C.x, y: C.y + 2, z: C.z, r: 16 + 10 * p, c: GLOW, power: 1.3 });
    if (onLand && world.digs) world.dig(C.x, C.z, 1.1 + 1.4 * p, 0.35 + 0.5 * p, { rays: 1 });
    if (low()) world.mark?.(C.x, C.z, 2 + 3 * p, 0, 1);
    ruin?.blast?.(a.copy(C).setY(C.y + 1), 2.5 + 3.5 * p, 0.22 + 0.2 * p);
    // (the dust it throws up where it goes in, and what it throws out)
    for (let i = 0, n = Math.round(50 + 90 * p); i < n; i++) { const ang = Math.random() * 6.283, sp = 3 + 9 * Math.random(); fx.spawn({ kind: 2, x: C.x + rnd(1), y: C.y + 0.4, z: C.z + rnd(1), vx: Math.cos(ang) * sp, vy: 1 + 6 * Math.random(), vz: Math.sin(ang) * sp, life: 1.2 + 1.2 * Math.random(), size: [1, 4.5 + 3 * p], colour: PALE, alpha: 0.3, drag: 1.4 }); }
    for (let i = 0, n = Math.round(60 + 100 * p); i < n; i++) { const ang = Math.random() * 6.283, up = Math.random(), sp = 8 + 22 * Math.random(); fx.spawn({ kind: 5, x: C.x, y: C.y + 0.5, z: C.z, vx: Math.cos(ang) * sp * (1 - up * 0.6), vy: sp * up, vz: Math.sin(ang) * sp * (1 - up * 0.6), life: 0.3 + 0.4 * Math.random(), size: [0.04, 0.04], colour: Math.random() < 0.4 ? HOT : RED, alpha: 0.9, rot: 40 + 60 * Math.random() }); }
    heard?.('smite', { what: 'plant', p: C, might: p, onHim: Boolean(pin) });
  }
  /** The spear has called it, and the way is open: the flash begins at the spear and climbs to the sky, as lightning's
   *  bright stroke does; and all the while what the spear stands in carries it to the ground. */
  function rise() {
    const p = might, wide = 1.5 + 2.6 * p;
    riseT = 0; carryIn = 0;
    // (not along the spear itself: to high overhead, leaning only a little back the way the spear came)
    down.copy(aim).negate().setY(0); if (down.lengthSq() > 1e-4) down.normalize().multiplyScalar(0.32); down.y = 1; down.normalize();
    sky.copy(C).addScaledVector(down, 170);
    seedA = 1 + Math.floor(Math.random() * 1e6); seedB = 1 + Math.floor(Math.random() * 1e6);
    under.set(C.x, floor(C.x, C.z), C.z); hitAt.copy(C);
    strokes.bolt(sky, C, RED, null, { wide: wide * 2.3, lasts: 0.08, amp: 3.2, far: 9, forks: 3, seed: seedA, climb: CLIMB });
    strokes.bolt(sky, C, HOT, null, { wide: wide * 0.9, lasts: 0.08, amp: 3.2, far: 9, forks: 0, seed: seedA, climb: CLIMB });
    white = Math.max(white, 0.3); shake = Math.max(shake, 0.6 + 0.6 * p);
    heard?.('smite', { what: 'crackle', heat: 1 });
  }
  /** What is struck carries it: down its outside from where the spear stands to the ground, by a few crooked ways,
   *  each found by looking in at it from outside, lower and lower; and over the ground a little, from its foot. */
  function carry() {
    const p = might, k = Math.min(1, riseT / CLIMB);
    if (low()) { strokes.earth(C, RED, { far: (4 + 8 * p) * (0.4 + 0.6 * k), lasts: 0.14, many: Math.round(5 + 4 * p), wide: 1.3 + 1.6 * p }); return; }
    for (let j = 0; j < 3; j++) {
      let ang = Math.random() * 6.283, y = C.y; a.copy(C);
      while (y > under.y + 0.4) {
        const ny = Math.max(under.y + 0.2, y - (1.8 + 2.6 * Math.random())); ang += rnd(0.5);
        const cx = Math.cos(ang), cz = Math.sin(ang);
        ro.set(C.x + cx * 14, ny, C.z + cz * 14); rd.set(-cx, 0, -cz);
        const d = (pin ? pin.ray(ro, rd, 14) : ruin?.ray?.(ro, rd, 14)) ?? null;
        if (d === null) b.set(C.x + cx * 1.2, ny, C.z + cz * 1.2); else b.copy(ro).addScaledVector(rd, d - 0.2);
        strokes.bolt(a, b, j ? RED : HOT, null, { wide: 0.9 + 1.3 * p, lasts: 0.1, amp: 1.2, far: 1, forks: 0.4, bow: 0.3 });
        a.copy(b); y = ny;
      }
      if (j === 0) strokes.earth(a, RED, { far: (3 + 6 * p) * (0.4 + 0.6 * k), lasts: 0.14, many: 5, wide: 1.2 + 1.4 * p });
    }
    Object.assign(light, { x: C.x, y: (C.y + under.y) / 2, z: C.z, r: 20 + 20 * p, c: GLOW, power: Math.max(light.power, 1 + 0.5 * Math.random()) });
  }
  /** One blow of the sky's bolt (which, of them: the first is the greatest). */
  function flash(i) {
    const p = might, k = Math.max(0.35, 1 - 0.09 * i), first = i === 0, lasts = first ? 0.17 : 0.07 + 0.05 * Math.random(), wide = (1.5 + 2.6 * p) * k * (first ? 1.9 : 1), onGround = low();
    // the channel: its glow, and its white heart, down the one path
    strokes.bolt(sky, C, RED, null, { wide: wide * 2.3, lasts, amp: 3.2, far: 9, forks: first ? 3 : 1.2, seed: seedA });
    strokes.bolt(sky, C, HOT, null, { wide: wide * 0.9, lasts: lasts * 0.9, amp: 3.2, far: 9, forks: 0, seed: seedA });
    // another, near it, on some of them
    if (first || Math.random() < 0.45) {
      b.set(C.x + rnd(7), C.y, C.z + rnd(7)); if (onGround) b.y = floor(b.x, b.z);
      a.copy(sky); a.x += rnd(30); a.z += rnd(30);
      strokes.bolt(a, b, RED, null, { wide: wide * 0.9, lasts: lasts * 0.8, amp: 3, far: 7, forks: 1.5, seed: first ? seedB : 0 });
    }
    // through what is built, to the ground under it
    if (!onGround) for (let j = 0, n = first ? 3 : 1; j < n; j++) { a.copy(under); a.x += rnd(3.5); a.z += rnd(3.5); strokes.bolt(C, a, j ? RED : HOT, null, { wide: 1.2 + 1.8 * p, lasts: lasts + 0.05, amp: 2.2, far: 3, forks: 1.5 }); }
    // where it comes to earth: a short burst over the ground
    strokes.earth(onGround ? C : under, RED, { far: (5 + 9 * p) * k, lasts: lasts + 0.06, many: Math.round(6 + 5 * p), wide: 1.6 + 2 * p });
    if (!first) { white = Math.max(white, 0.2 + 0.3 * k * Math.random()); shake = Math.max(shake, 0.5 + 0.7 * k); heard?.('smite', { what: 'fork', p: C }); }
    Object.assign(light, { x: C.x, y: C.y + 5, z: C.z, r: 26 + 30 * p, c: GLOW, power: Math.max(light.power, (1.0 + 0.8 * p) * k) });
  }
  /** Over the ground from a place, as lightning goes into the earth: not spokes but a fern, each arm crooked and
   *  putting out lesser arms that put out lesser ones; and it is burnt into the ground where it ran. */
  function fern(o, p) {
    const arm = (x, z, ang, long, wide, depth) => {
      let far = 0;
      while (far < long) {
        const step = 2.2 + 2.6 * Math.random(); ang += (Math.random() - 0.5) * 0.9;
        const nx = x + Math.cos(ang) * step, nz = z + Math.sin(ang) * step, fade = 1 - far / long;
        a.set(x, floor(x, z) + 0.55, z); b.set(nx, floor(nx, nz) + 0.55, nz);
        strokes.bolt(a, b, !depth && far < long * 0.3 ? HOT : RED, null, { wide: wide * (0.45 + 0.55 * fade), lasts: 0.7 + 0.6 * Math.random() + 0.3 * p, amp: 1.3, bow: 0.4, far: 1, forks: 0 });
        world.mark?.(nx, nz, 0.5 + 0.6 * wide * fade, 0, 0.8);
        if (depth < 2 && Math.random() < 0.5) arm(nx, nz, ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + 0.6 * Math.random()), (long - far) * (0.45 + 0.25 * Math.random()), wide * 0.62, depth + 1);
        x = nx; z = nz; far += step;
      }
    };
    const n = Math.round(5 + 3 * p), turn = Math.random() * 6.283;
    for (let i = 0; i < n; i++) arm(o.x, o.z, turn + (i + 0.6 * Math.random()) / n * 6.283, (12 + 26 * p) * (0.6 + 0.4 * Math.random()), 1.3 + 1.3 * p, 0);
  }
  /** The sky's answer: the great bolt, the lesser ones about it, and what it does to the place. */
  function answer() {
    struck = true; hitT = 0; lance.visible = false;
    const p = might, wide = 1.6 + 6.5 * p;
    // (the flash has climbed to the sky by now: this is the sky's answer down the way it opened)
    // It is lightning, not a beam: a crooked channel, thin and white-hot with a glow about it, that is there for an
    // instant, goes dark, and is struck again down the same path, and again, each a little weaker, for about a
    // second; its branches hang down off it; and other channels come down near it on some of the blows.
    flashes.length = 0;
    { let at = 0; const n = Math.round(5 + 4 * p); for (let i = 0; i < n; i++) { flashes.push(at); at += (0.08 + 0.11 * Math.random()) * (1 + 0.6 * i / n); } }
    flashN = 0; flashT = 0; flash(0);
    // (and it goes out over the ground from where it comes to earth: at the place, or under it, down through what is built)
    fern(low() ? C : under, low() ? p : 0.75 * p);
    if (!low()) { world.mark?.(under.x, under.z, 3 + 6 * p, 0, 1); wave(18 + 26 * p); }
    forks = Math.round(8 + 12 * p); forksIn = 0.06;
    // the page
    sinkT = -1; grounded = true;
    white = 1; whiteHold = 0.05 + 0.05 * p; shake = 1.2 + 2.2 * p; fov = 5 + 9 * p; pace = 0.04; pillarFor = flashes[flashes.length - 1] + 0.3; pillarIn = 0.12; ringT = -1; wave(24 + 40 * p); wave(14 + 22 * p);
    Object.assign(light, { x: C.x, y: C.y + 6, z: C.z, r: 26 + 30 * p, c: GLOW, power: 1.1 + 0.8 * p });
    // the place
    const onLand = world.ground(C.x, C.z) > world.water && low();
    if (onLand && world.digs) world.dig(C.x, C.z, 2.6 + 6.5 * p, 0.9 + 2.6 * p, { rays: 1 });
    if (low()) world.mark?.(C.x, C.z, 5 + 15 * p, 0, 1);
    if (onLand) { fire?.scorch?.(C.x, C.z, 3 + 5 * p); if (p > 0.45) fire?.ignite?.(C.x, C.z, 2 + 2.5 * p, 0.4); }
    // (what is built bursts from within: the blow is inside it, below where the spear stood, not on its top)
    ruin?.blast?.(a.copy(C).setY(low() ? C.y + 1.5 : C.y - Math.min(3.5, (C.y - under.y) * 0.4)), 7 + 17 * p, 0.55 + 1.15 * p);
    if (onLand && world.digs) ruin?.heave?.(C.x, C.z, 2.2 + 5 * p, { sods: Math.round(8 + 14 * p), clods: Math.round(16 + 34 * p), power: 0.9 + 0.8 * p });
    // sparks thrown up and out, dust, and embers that go on falling
    for (let i = 0, n = Math.round(120 + 420 * p); i < n; i++) {
      const ang = Math.random() * 6.283, up = 0.15 + 0.85 * Math.random(), sp = (14 + 46 * p) * (0.3 + 0.7 * Math.random());
      fx.spawn({ kind: 5, x: C.x + rnd(1.5), y: C.y + 0.6, z: C.z + rnd(1.5), vx: Math.cos(ang) * sp * (1 - up * 0.6), vy: sp * up, vz: Math.sin(ang) * sp * (1 - up * 0.6), life: 0.35 + 0.6 * Math.random(), size: [0.05, 0.05], colour: Math.random() < 0.4 ? HOT : RED, alpha: 0.9, rot: 40 + 60 * Math.random() });
    }
    for (let i = 0, n = Math.round(90 + 240 * p); i < n; i++) {
      const ang = Math.random() * 6.283, d = (2 + 7 * p) * Math.sqrt(Math.random()), sp = 4 + 12 * p * Math.random();
      fx.spawn({ kind: 2, x: C.x + Math.cos(ang) * d, y: C.y + 0.4, z: C.z + Math.sin(ang) * d, vx: Math.cos(ang) * sp, vy: 1.5 + 5 * Math.random(), vz: Math.sin(ang) * sp, life: 1.6 + 1.6 * Math.random(), size: [1.2, 5.5 + 5 * p], colour: PALE, alpha: 0.34, drag: 1.2 });
    }
    heard?.('smite', { what: 'strike', p: C, might: p, onHim: Boolean(pin) });
  }

  return {
    get phase() { return phase; }, get busy() { return phase !== 'idle'; },
    /** How far it is gathered (0 to 1); how hard the last was thrown; and whether whoever cast it has just thrown. */
    get heat() { return phase === 'charge' ? heat() : 0; }, get might() { return might; }, get kick() { return kick; },
    get centre() { return C; }, get reach() { return phase === 'charge' ? 3 : 3 + 9 * might; },
    get shake() { return shake; }, get white() { return white; }, get ink() { return ink; }, get fov() { return fov; }, get dark() { return dark; }, get pace() { return pace; },
    get shockR() { return shockR; }, get shockP() { return shockP; }, get shockAt() { return C; },
    light, dust,
    /** For tests: how much lightning there is to see. */
    get strokes() { return strokes.count; },
    /** Whoever cast it: where they stand, and where the head of their staff is. */
    who(f, tip, grip) { feet.copy(f); staffed = Boolean(tip && grip); if (staffed) { tipAt.copy(tip); gripAt.copy(grip); } stood = true; },
    /** How whoever cast it holds their staff: over their shoulder, as a spear to be thrown, along `dir`; and how far through the throw their arm is. Nothing, when it is not held so. */
    get hurl() { return hurl.on ? hurl : null; },
    /** Whether it carries them up off the ground: they leap as it gathers, and throw it from the air. */
    /** How high they leap (m): high, so that the spear goes down into the place steeply, and so that they look down on where it is to go. */
    get leap() { return leapH; },
    /** For tests: where the spear lies, and where it is going. */
    get lies() { const r = (v) => [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]; return { tail: r(tail), head: r(head), to: r(C), feet: r(feet), aim: [+aim.x.toFixed(2), +aim.y.toFixed(2), +aim.z.toFixed(2)], staffed }; },
    /** How far the eye should stand back from them, and to one side (0 to 1): so that what is aimed at is seen past them. */
    get view() { return viewK; },
    /** How far their body is tipped forward (radians; back, when less than nothing). */
    get tilt() { return tilt; },
    /** Its mark is shown at a place on what is built (or not, given none), turned to the eye. For this frame: told every frame it is wanted. */
    mark(at, camera) {
      if (!at) { markLive = 0; markMesh.visible = false; return; }
      markLive = 2; markMesh.visible = true; markMesh.position.copy(at); markMesh.quaternion.copy(camera.quaternion);
      markMesh.scale.setScalar(Math.max(0.5, 0.03 * camera.position.distanceTo(at)));
      markMesh.material.uniforms.uHot.value = 0;
    },
    get lifts() { return phase === 'charge' || phase === 'throw' || phase === 'thrown' || (phase === 'planted' && t < 0.12); },
    /** It begins to gather. */
    begin() { if (phase !== 'idle') return; pin = null; phase = 'charge'; letGo = false; t = 0; held = 0; struck = false; crawlIn = 0; earthIn = 0.2; heard?.('smite', { what: 'gather' }); },
    /** Held on, toward a place. Says nothing: it is held for as long as it is held. */
    hold(dt, at) { if (phase !== 'charge' || letGo) return; held += dt; if (at) C.copy(at); },
    /** Let go: thrown at the place, from the head of the staff. */
    release(at, tip, on = null) {
      if (phase !== 'charge' || letGo) return;
      pin = on;
      if (at) C.copy(at);
      // (it goes where it is aimed: into a wall or a roof, if that is what is looked at; never under the ground)
      if (!pin) C.y = Math.max(C.y, floor(C.x, C.z));
      // (let go at once: it is no greater for it, but it is drawn back the whole way first, as any is)
      if (t < POSE) { letGo = true; return; }
      this.loose();
    },
    /** The throw begins: their arm comes through. */
    loose() {
      letGo = false;
      might = 0.2 + 0.8 * heat() ** 1.2;
      // (it does not leave yet: first the throw)
      phase = 'throw'; t = 0; sinceLet = 0; struck = false; grown = 1;
    },
    /** It leaves their hand. */
    launch() {
      phase = 'thrown'; t = 0; kick = 1;
      // it leaves in a burst, where it was held; and flies (update)
      was.copy(head); long0 = tail.distanceTo(head); aim.copy(C).sub(was).normalize(); flyFor = Math.max(0.16, Math.min(0.42, was.distanceTo(C) / 150));
      for (let k = 0, n = Math.round(5 + 4 * might); k < n; k++) { b.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(2 + 3 * might * Math.random()).add(was); strokes.bolt(was, b, k % 3 ? RED : HOT, null, { wide: 0.16 + 0.1 * might, lasts: 0.2, amp: 1.2, far: 1 }); }
      a.set(feet.x, floor(feet.x, feet.z), feet.z); strokes.earth(a, RED, { far: 3 + 4 * might, lasts: 0.35, many: 7, wide: 1.4 });
      spearIn = 0;
      Object.assign(light, { x: was.x, y: was.y, z: was.z, r: 18, c: GLOW, power: 1.4 });
      white = Math.max(white, 0.25); shake = Math.max(shake, 0.5);
      heard?.('smite', { what: 'throw', p: C, might });
    },
    clear() { pin = null; riseT = -1; sinkT = -1; grounded = true; sinceLet = -1; tilt = 0; lance.visible = false; hurl.on = false; phase = 'idle'; t = 0; held = 0; kick = 0; white = 0; ink = 0; shake = 0; fov = 0; dark = 0; pace = 1; shockP = 0; light.power = 0; dust.on = false; forksIn = -1; hitT = -1; whiteHold = 0; pillarFor = 0; ringT = -1; for (let i = 0; i < 4; i++) { if (waves[i] >= 0) U.uRing.value[i].w = 0; waves[i] = -1; } heard?.('smite', { what: 'end' }); },
    update(dt, realDt) {
      strokes.update(realDt);
      markMesh.material.uniforms.uT.value += realDt; if (markLive > 0 && --markLive === 0) markMesh.visible = false;
      if (sinceLet >= 0) { sinceLet += realDt; hurl.thrust = sinceLet < WIND ? 0.5 * sinceLet / WIND : Math.min(1, 0.5 + 0.5 * (sinceLet - WIND) / FOLLOW); hurl.on = sinceLet < WIND + FOLLOW + 0.3; if (!hurl.on) sinceLet = -1; }
      tilt += ((sinceLet >= 0 ? tipped(hurl.thrust) : phase === 'charge' ? -0.12 : 0) - tilt) * Math.min(1, realDt * (sinceLet >= 0 ? 16 : 5));
      viewK += ((phase === 'charge' || phase === 'throw' || phase === 'thrown' || phase === 'planted' ? 1 : 0) - viewK) * Math.min(1, realDt * (phase === 'idle' || phase === 'after' ? 2.2 : 5));
      for (let i = 0; i < 4; i++) { if (waves[i] < 0) continue; waves[i] += realDt / 1.1; const k = waves[i], ring = U.uRing.value[i]; if (k >= 1) { waves[i] = -1; ring.w = 0; continue; } ring.set(C.x, C.z, 1.5 + wavesFar[i] * (1 - (1 - k) ** 2), 1.6 * (1 - k) ** 1.5); U.uRingCol.value[i].set(GLOW[0], GLOW[1], GLOW[2]); U.uRingSides.value[i] = 40; }
      pace = 1; ink = 0;
      kick = Math.max(0, kick - realDt * 4);
      if (whiteHold > 0) { whiteHold -= realDt; white = 1; } else white = Math.max(0, white - realDt * (phase === 'after' ? 7 : 4.5));
      if (ringT >= 0) { ringT += realDt; const k = Math.min(1, ringT / 0.5); shockR = (4 + 18 * might) * k; shockP = 0.3 * (1 - k) ** 2; if (k >= 1) { ringT = -1; shockP = 0; } }
      shake = Math.max(0, shake - realDt * (shake > 1 ? 2.6 : 1.5));
      fov += (0 - fov) * Math.min(1, realDt * 5);
      light.power = Math.max(0, light.power - realDt * 3.2);
      if (phase === 'idle') { lance.visible = false; if (sinceLet < 0) hurl.on = false; dark += (0 - dark) * Math.min(1, realDt * 3); return; }
      t += realDt;
      // (thrown at someone: the place is where on them it was aimed, wherever they have got to; and so is all that hangs on the place)
      if (pin && (phase !== 'charge' || letGo)) { pin.at(C); under.set(C.x, floor(C.x, C.z), C.z); if (riseT >= 0 || phase === 'after') { sky.copy(C).addScaledVector(down, 170); hitAt.copy(C); } }
      if (phase === 'charge') {
        // How far it is gathered is told by one thing only: the rune circles that come on the spear, one after another.
        // The spear is whole from the first, and nothing else about them grows as it is held.
        const h = heat(); runed = Math.max(h, 0.5 / HOOPS * Math.min(1, t / 0.15));
        if (letGo && t >= POSE) { this.loose(); return; }
        dark += (0.4 - dark) * Math.min(1, realDt * 3);
        shake = Math.max(shake, 0.03);
        if (stood && (earthIn -= realDt) <= 0) { earthIn = 0.42 - 0.3 * h; heard?.('smite', { what: 'crackle', heat: h }); }
        if (stood) {
          // the spear, over their head, pointed where they look: longer the longer it is held
          // (where it is to go: the way the staff is held, and thrown)
          // (where it is to go: straight at the place, from over their shoulder; and so, from up there, downward)
          hurl.on = true; hurl.thrust = 0;
          inHand(Math.min(1, t / 0.15));
          // (it grows out of the staff along that line: its point forward and down at the place, the most of it; its tail back over their shoulder)
          spear(0.5, realDt, false, 0.16, 0.3, thick0);
        }
        if (stood) Object.assign(light, { x: feet.x, y: feet.y + 1.4, z: feet.z, r: 12, c: GLOW, power: Math.max(light.power, 0.7) });
        return;
      }
      if (phase === 'throw') {
        // the throw: it is still in their hand, drawn back with it and brought through
        inHand(grown); spear(might, realDt, false, 0.16, 0.3, thick0);
        dark += (0.6 - dark) * Math.min(1, realDt * 8);
        if (stood) Object.assign(light, { x: feet.x, y: feet.y + 1.4, z: feet.z, r: 16, c: GLOW, power: Math.max(light.power, 1) });
        if (t >= WIND) this.launch();
        return;
      }
      if (phase === 'thrown') {
        // it flies: straight at the place, as it was held and thrown, its point first; and goes in at that angle
        const k = Math.min(1, t / flyFor), long = long0 + (7 + 8 * might - long0) * k;
        head.lerpVectors(was, b.copy(C).addScaledVector(aim, 0.9), k); tail.copy(head).addScaledVector(aim, -long); a.copy(head);


        spearIn = 0; spear(might, realDt, false, 0.15 + 0.6 * k * k, 0.25 + 0.3 * k, thick0 + (0.3 + 0.2 * might - thick0) * k);
        Object.assign(light, { x: a.x, y: a.y, z: a.z, r: 14, c: GLOW, power: Math.max(light.power, 1) });
        dark += (0.6 - dark) * Math.min(1, realDt * 10);
        if (k < 1) return;
        plant(); return;
      }
      if (phase === 'planted') {
        // it stands in the place and burns: rings go out from its foot, dust rolls away, and the dark deepens
        const p = might, tall = 9 + 11 * p, q = Math.min(1, t / stands());
        // (it stands as it went in: leaning back the way it came)
        if (pin) { pin.way(aim); head.copy(C).addScaledVector(aim, 0.9); tail.copy(head).addScaledVector(aim, -(7 + 8 * p)); }
        spear(0.6 + 0.4 * p, realDt, true, 0.8, 0.6, (0.3 + 0.2 * p) * (1 + 0.1 * Math.sin(t * 19)));
        dark += (0.9 - dark) * Math.min(1, realDt * 5);
        shake = Math.max(shake, 0.08 + 0.2 * q);
        Object.assign(light, { x: C.x, y: C.y + 2.5, z: C.z, r: 14 + 14 * p, c: GLOW, power: Math.max(light.power, 0.7 + 0.5 * Math.random()) });
        if ((ringIn -= realDt) <= 0) {
          ringIn = 0.42 - 0.14 * q; ringT = 0; rings++; wave((10 + 22 * p) * (0.6 + 0.4 * q));
      if (low()) strokes.earth(C, RED, { far: (6 + 14 * p) * (0.6 + 0.4 * q), lasts: 0.45, many: Math.round(6 + 6 * p), wide: 1.4 + 1.6 * p });
          for (let i = 0, n = Math.round(26 + 30 * p); i < n; i++) { const ang = Math.random() * 6.283, d = 1.5 + 2 * Math.random(), sp = 7 + 9 * p + 4 * Math.random(), x = C.x + Math.cos(ang) * d, z = C.z + Math.sin(ang) * d; fx.spawn({ kind: 2, x, y: floor(x, z) + 0.4, z, vx: Math.cos(ang) * sp, vy: 0.4 + 1.2 * Math.random(), vz: Math.sin(ang) * sp, life: 1.3 + 0.9 * Math.random(), size: [1.2, 4.2 + 2.5 * p], colour: PALE, alpha: 0.26, drag: 1.1 }); }
          white = Math.max(white, 0.12); shake = Math.max(shake, 0.3 + 0.2 * q);
          heard?.('smite', { what: 'crackle', heat: 0.6 + 0.4 * q });
        }
        if (Math.random() < realDt * (30 + 50 * p)) { const ang = Math.random() * 6.283, d = (1 + 7 * p) * Math.random(); fx.spawn({ kind: 5, x: C.x + Math.cos(ang) * d, y: C.y + 0.3, z: C.z + Math.sin(ang) * d, vx: rnd(1.2), vy: 3 + 6 * Math.random(), vz: rnd(1.2), life: 0.6 + 0.8 * Math.random(), size: [0.035, 0.035], colour: EMBER, alpha: 0.85, rot: 20 + 30 * Math.random() }); }
        // (and in the last of it, what is to be struck reaches up: thin streamers off it, into the air)
        if (stands() - t < 0.32 && Math.random() < realDt * 45) {
          a.copy(C); a.x += rnd(2.5); a.z += rnd(2.5); if (low()) a.y = floor(a.x, a.z); b.copy(a); b.y += 3 + 9 * Math.random(); b.x += rnd(2); b.z += rnd(2);
          strokes.bolt(a, b, HOT, null, { wide: 0.5 + 0.5 * p, lasts: 0.12, amp: 1.6, far: 1.5, forks: 0.6 });
        }
        if (t < stands()) return;
        // (the flash climbs from the spear to the sky, the world all but stopped for it, and what is struck carries it
        // down; only when it has reached the sky does the sky answer, and the place break)
        if (riseT < 0) rise();
        riseT += realDt; pace = 0.1;
        if ((carryIn -= realDt) <= 0) { carryIn = 0.05; carry(); }
        if (riseT < CLIMB) return;
        riseT = -1; answer(); phase = 'after'; t = 0;
      }
      // after: everything white, the forks going out, the ring through the air, and it all dying away
      hitT += realDt;
      if (hitT < 3 / 30) pace = 0.04;
      // (and the pillar stands: its core written again and again for a while)
      // (struck again, and again, down the same path)
      if (flashN < flashes.length - 1) { flashT += realDt; while (flashN < flashes.length - 1 && flashT >= flashes[flashN + 1]) flash(++flashN); }
      if (pillarFor > 0) pillarFor -= realDt;
      dark += ((pillarFor > 0 ? 0.8 : 0) - dark) * Math.min(1, realDt * (pillarFor > 0 ? 12 : 1.6));
      if (t < 0.55) { const k = Math.min(1, t / 0.55); shockR = (5 + 22 * might) * k; shockP = (0.22 + 0.2 * might) * (1 - k) ** 2; } else if (ringT < 0) shockP = 0;
      if (forksIn >= 0 && (forksIn -= realDt) <= 0 && forks > 0) {
        // a few at a time: out over the ground, and up into the air, from where it landed
        for (let k = 0, n = Math.min(forks, 4); k < n; k++, forks--) {
          const ang = Math.random() * 6.283, up = Math.random() < 0.45, d = (10 + 34 * might) * (0.45 + 0.55 * Math.random());
          if (up) b.set(C.x + Math.cos(ang) * d * 0.7, C.y + d * (0.35 + 0.6 * Math.random()), C.z + Math.sin(ang) * d * 0.7);
          else { b.set(C.x + Math.cos(ang) * d, 0, C.z + Math.sin(ang) * d); b.y = floor(b.x, b.z) + 0.3; }
          strokes.bolt(a.copy(hitAt).setY(hitAt.y + 0.8), b, Math.random() < 0.3 ? HOT : RED, null, { wide: 0.8 + 2.2 * might * Math.random(), lasts: 0.36 + 0.3 * Math.random(), amp: 1.5, far: 3 });
          if (!up) { world.mark?.(b.x, b.z, 1.2 + 1.6 * might, 0, 0.7); fx.spawn({ kind: 2, x: b.x, y: b.y + 0.2, z: b.z, vx: rnd(1), vy: 2 + 2 * Math.random(), vz: rnd(1), life: 1 + Math.random(), size: [0.6, 2.4], colour: PALE, alpha: 0.3, drag: 1 }); }
        }
        forksIn = forks > 0 ? 0.07 + 0.05 * Math.random() : -1;
        if (forks > 0 || true) heard?.('smite', { what: 'fork', p: C });
        Object.assign(light, { x: C.x, y: C.y + 5, z: C.z, r: 22 + 24 * might, c: GLOW, power: Math.max(light.power, 0.6) });
      }
      // (embers go on rising from it for a while; and its dust swells and thins)
      if (t < 2.2 && Math.random() < realDt * (10 + 40 * might)) { const ang = Math.random() * 6.283, d = (2 + 6 * might) * Math.random(); fx.spawn({ kind: 5, x: C.x + Math.cos(ang) * d, y: C.y + 0.3, z: C.z + Math.sin(ang) * d, vx: rnd(1.2), vy: 3 + 5 * Math.random(), vz: rnd(1.2), life: 0.7 + 0.8 * Math.random(), size: [0.035, 0.035], colour: EMBER, alpha: 0.8, rot: 20 + 30 * Math.random() }); }
      if (t >= OVER) { pin = null; phase = 'idle'; t = 0; shockP = 0; dust.on = false; hitT = -1; heard?.('smite', { what: 'end' }); }
    },
  };
}

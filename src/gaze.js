// The Gaze: a pair of great eyes opens in the air over a place, and what they look at grows heavy.
//
// Pressed, they open over where the staff points, and a ball of light is drawn about that very point (on the
// ground, or up a wall): all that is inside the ball is borne down, and nothing outside it. The eyes look at its middle. While the button is held the look may be turned away from where it was first
// pointed, any way at all: the circle is as wide as the look has been turned, measured out at that distance (no
// wider than RMAX), and narrows again as the look comes back. A small circle is the heaviest; a wide one lays
// less weight on more. The weight is whole at once (what builds over FULL seconds is what is seen of it): grass lies flat,
// what is in the air comes straight down, a building gives way from its top, storey by storey, and its stones are
// pressed into a heap; trees lean, go over, and under the whole weight are broken up.
//
// The eyes are the spell's face, and they are of the game's own making: each is one of its circles, written in gold
// and turning, with an eye opened in the middle of it. The eye is the shape two circles make where they cross; it is
// drawn in line, and is open onto a night sky (indigo, mist, a few stars); its iris is the game's circle again,
// written in light; its pupil is a point of light with rays. Nothing in them is solid, and they do not burn: they
// shine. They stand level, side by side, behind what they look at. They open as a seam of light and look first at
// whoever called them; then down. As the weight comes on their gold goes to ember, the iris grows and turns faster,
// the mist in them reddens, and the pupil's rays lengthen. Each third of the way is a beat.
//
// Under them the well is drawn on the ground (air.js, wellLight): a flat disc in hard bands, red at its rim, orange
// within and yellow at its heart, more of it hot the stronger the weight; and the day goes red.
//
// A tap is one blow: the instant, the blow, and they shut; the mark stays out, so that it can be struck again and again.
// Held, down in it can be turned: the look turned aside or up, and that is the way everything in it falls.
//
// It has a pulse: once a second while it is held the weight surges, each surge harder than the last.
//
// Let go, they look at you once more and shut, and the weight comes off in one last blow.
//
//   begin(target, eye, dir)  opened, over a place on the ground, by whoever stands at `eye` looking along `dir`
//   aim(dir)               which way they look now: the further turned from the first, the wider the circle
//   hold(dt)               held a little longer; says when they can be held no more
//   release()              let go
//   update(dt, realDt, camera, grassFree)   each frame, whatever is in hand
import * as THREE from 'three';
import { AIR } from './air.js';
import { SIGIL } from './sigil.js';

/** The circle's least and greatest radius (m); how long until the whole weight (s); how long they can be held; how long they take to shut. */
export const RMIN = 8, RMAX = 26, FULL = 3, LAST = 9, SHUT = 0.6;
/** How many times its own weight a thing is borne down by at the full strength: in the smallest circle, and in the widest. */
const HEAVY = 20, LIGHT = 8, G0 = 9.8;

const EYE = AIR + /* glsl */ `
  uniform sampler2D tRunes;
  ` + SIGIL + /* glsl */ `
  uniform float uOpen; uniform float uS; uniform float uPulse; uniform float uSide; uniform float uOn; uniform float uSeed; uniform vec2 uLook; uniform vec2 uAim;
  varying vec2 vC;
  float eHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    // An eye made of light, not of flesh: the shape two circles make where they cross, drawn in the gold line the
    // game writes its circles in, and open onto a night sky. Through it: deep indigo, slow mist, a few stars. Its
    // iris is the game's own circle, written in light and turning; its pupil a point of light with rays. Nothing in
    // it is solid: the day shows faintly through it, and its ends thin away to nothing.
    // (Both are one eye and its mirror: -x is the corner by the nose.)
    vec2 p = vC; p.x *= uSide;
    float a = 0.8, b = max(0.34 * uOpen, 0.004), R = (a * a + b * b) / (2.0 * b), k = R - b;
    // (how far inside the shape: above nothing at its edge)
    float e = R - max(length(p - vec2(0.0, -k)), length(p - vec2(0.0, k)));
    float t1 = smoothstep(0.1, 0.55, uS), t2 = smoothstep(0.66, 1.0, uS);
    vec3 gold = vec3(2.3, 1.7, 0.75), ember = vec3(2.8, 0.42, 0.1), line = mix(gold, ember, smoothstep(0.35, 1.0, uS)) * (1.0 + 1.3 * uPulse);
    float ends = smoothstep(0.8, 0.5, abs(p.x));
    vec3 c = vec3(0.0); float alpha = 0.0;
    if (e > 0.0) {
      // the night in it: indigo, deeper toward its middle, with mist that drifts and stars that come and go
      float depth = smoothstep(0.0, 0.2, e);
      vec3 night = mix(vec3(0.1, 0.09, 0.3), vec3(0.015, 0.012, 0.07), depth);
      float mist = aNoise(p * 2.6 + vec2(uNow * 0.05, uSeed * 9.0)) * 0.6 + aNoise(p * 6.0 - vec2(uNow * 0.08, 3.0)) * 0.4;
      night += mix(vec3(0.16, 0.08, 0.36), vec3(0.4, 0.05, 0.1), t2) * smoothstep(0.45, 0.85, mist) * 0.8;
      vec2 cell = floor(p * 26.0), f = fract(p * 26.0) - 0.5; float h = eHash(cell + uSeed * 31.0);
      float star = step(0.9, h) * (1.0 - smoothstep(0.03, 0.14, length(f - (vec2(eHash(cell + 3.0), eHash(cell + 7.0)) - 0.5) * 0.6))) * (0.4 + 0.6 * sin(uNow * (1.0 + 3.0 * h) + h * 40.0) * 0.5 + 0.3);
      night += vec3(1.5, 1.4, 1.2) * star * depth;
      c = night; alpha = (0.62 + 0.28 * depth) * ends + 0.2 * (1.0 - ends);
      // the iris: the game's circle, written in light; a veil of its colour behind it; a fine ring round it
      vec2 q = p - uLook; float ri = (0.2 + 0.05 * uS), r = length(q) / ri;
      vec3 hue = mix(vec3(2.4, 1.5, 0.5), vec3(3.0, 0.3, 0.1), smoothstep(0.2, 0.9, uS));
      if (r < 1.5) {
        float I = sigil(q / ri, 10.0, uNow * (0.35 + 0.9 * uS), uOpen, length(fwidth(q / ri)));
        float veil = (1.0 - smoothstep(0.3, 1.0, r)) * (0.22 + 0.4 * uS);
        c = mix(c, hue * 0.5, veil * step(r, 1.0));
        c += (hue * min(I, 1.6) + vec3(1.4, 1.2, 0.9) * max(I - 0.8, 0.0)) * (0.75 + 0.5 * uS) * step(r, 1.0);
        c += hue * 0.7 * exp(-pow((r - 1.16) / 0.035, 2.0)) * (0.5 + 0.5 * t1);
        // the pupil: a point of light set toward what it looks at, with four long rays; brighter and longer the stronger
        vec2 pq = (q - uAim * ri * 0.3) / ri; float pr = length(pq);
        float rays = exp(-abs(pq.x) * 26.0) * exp(-abs(pq.y) * (5.0 - 3.0 * uS)) + exp(-abs(pq.y) * 26.0) * exp(-abs(pq.x) * (5.0 - 3.0 * uS));
        c += mix(vec3(2.6, 2.3, 1.8), vec3(4.5, 2.6, 0.9), t2) * (exp(-pr * pr * 60.0) * 1.6 + rays * (0.35 + 0.8 * uS + 1.4 * uPulse) + 2.2 * uPulse * exp(-pr * 4.0));
        alpha = max(alpha, step(r, 1.0) * 0.9);
      }
      // the edge: the line itself, and its light on the night just inside it
      c += line * 0.5 * exp(-e * 22.0);
      c = mix(c, line, (1.0 - smoothstep(0.006, 0.013, e)) * ends);
      alpha = max(alpha, (1.0 - smoothstep(0.006, 0.013, e)) * ends);
    } else {
      // outside: a second fine line a little way out; short strokes standing off the upper edge like the marks of a
      // dial; and light, soft, with no edge to it (no flame: it does not burn, it shines)
      float second = (1.0 - smoothstep(0.003, 0.007, abs(e + 0.035))) * (0.3 + 0.5 * t1) * ends;
      float tick = step(0.0, p.y) * (1.0 - smoothstep(0.0, 0.07, abs(fract(p.x * 13.0 + 0.5) - 0.5))) * smoothstep(-0.02, -0.045, e) * smoothstep(-0.12 - 0.06 * uS, -0.06, e) * ends;
      float glow = exp(e * (9.0 - 3.0 * uS)) * (0.2 + 0.3 * uS + 1.1 * uPulse) * smoothstep(1.0, 0.72, max(abs(vC.x), abs(vC.y)));
      // (shut, it is a seam of light)
      float seam = (1.0 - smoothstep(0.0, 0.2, uOpen)) * exp(-abs(p.y) * 46.0) * smoothstep(0.82, 0.3, abs(p.x));
      c = line * (0.75 + 0.25 * tick) + vec3(2.2, 1.8, 1.1) * seam;
      alpha = max(max(second, tick * 0.8), max(glow, seam));
    }
    alpha *= uOn;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(c, alpha);
  }`;

export function createGaze({ air, world, fx, fire, ruin, scene, heard }) {
  const U = air.uniforms, rnd = fx.rnd, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));
  const flat = new THREE.PlaneGeometry(2, 2);
  const eye = (side) => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...shared(), uOpen: { value: 0 }, uS: { value: 0 }, uPulse: { value: 0 }, uSide: { value: side }, uOn: { value: 0 }, uSeed: { value: side > 0 ? 0.37 : 0.81 }, uLook: { value: new THREE.Vector2() }, uAim: { value: new THREE.Vector2() } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: EYE,
    }));
    m.frustumCulled = false; m.renderOrder = 10;
    return m;
  };
  // Behind each eye, the circle it is written out of: the game's own, in gold, turning, drawn round as the eye opens.
  const wheel = (turn) => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { tRunes: U.tRunes, uNow: U.uNow, uOn: { value: 0 }, uWritten: { value: 0 }, uS: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vC; uniform sampler2D tRunes; uniform float uNow; uniform float uOn; uniform float uWritten; uniform float uS;
        ` + SIGIL + /* glsl */ `
        void main() {
          float r = length(vC);
          if (r > 1.0 || r < 0.34) discard;
          float I = sigil(vC, 10.0, uNow * ${turn.toFixed(2)}, uWritten, length(fwidth(vC)));
          vec3 c = mix(vec3(1.5, 1.05, 0.4), vec3(2.2, 0.4, 0.1), smoothstep(0.3, 1.0, uS));
          gl_FragColor = vec4((c * min(I, 1.6) + vec3(1.2, 1.0, 0.7) * max(I - 0.8, 0.0)) * uOn, 1.0);
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 9;
    return m;
  };
  const rig = new THREE.Group(), left = eye(-1), right = eye(1), wheels = [wheel(0.22), wheel(-0.22)];
  rig.add(wheels[0], wheels[1], left, right); rig.visible = false;
  scene.add(rig);

  // The ball: where the weight is. Seen as its edge against the sky and the ground, with rings of light going down
  // it, faster the stronger the weight. Its middle is the point the eyes look at.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uNow: U.uNow, uOn: { value: 0 }, uS: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uNow; uniform float uOn; uniform float uS; uniform float uPulse; varying vec3 vL; varying vec3 vN; varying vec3 vW;
      void main() {
        // It is hardly there: the faintest line where it stands against what is behind it, and a thin one where it
        // meets the ground. What shows it is what runs over it: thin rings of light that start at its crown and
        // go down it to the ground, one after another, quicker the stronger the weight; and a shiver where each passes.
        float edge = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 5.0);
        float rate = 0.45 + 0.9 * uS, lit = 0.0;
        for (int i = 0; i < 3; i++) {
          float ph = fract(uNow * rate + float(i) / 3.0), at = 1.0 - ph * 1.25, wide = 0.012 + 0.02 * ph;
          float wob = 0.012 * sin(atan(vL.z, vL.x) * 7.0 + float(i) * 2.1 + uNow * 3.0);
          lit += exp(-pow((vL.y - at - wob) / wide, 2.0)) * (1.0 - ph * 0.6) + 0.25 * exp(-pow((vL.y - at - 0.05) / 0.05, 2.0)) * (1.0 - ph);
        }
        vec3 c = mix(vec3(1.5, 0.3, 0.1), vec3(2.6, 0.2, 0.08), uS);
        gl_FragColor = vec4(c * (edge * 0.3 + lit * (0.35 + 0.35 * uS) + 0.9 * uPulse * edge) * step(-0.02, vL.y + 2.0) * uOn, 1.0);
      }`,
  }));
  ball.visible = false; ball.frustumCulled = false; ball.renderOrder = 9;
  scene.add(ball);
  // The look itself: from each iris a shaft of light goes down to the middle of the ball, thin at the eye and wide
  // where it lands, with streaks running down it. It is what says, from anywhere, which way the weight bears.
  const shaft = () => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1, 1, 28, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uNow: U.uNow, uOn: { value: 0 }, uS: { value: 0 }, uPulse: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vN; varying vec3 vW;
        void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * vec3(normal.x, 0.0, normal.z)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uNow; uniform float uOn; uniform float uS; uniform float uPulse; varying vec2 vU; varying vec3 vN; varying vec3 vW;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          // (seen through its side it is brightest; at its edge it is nothing: so it has no hard outline)
          float thick = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 1.6);
          float lane = floor(vU.x * 36.0), streak = step(0.55, h(vec2(lane, 1.0))) * smoothstep(0.75, 1.0, fract(vU.y * (1.5 + 2.0 * h(vec2(lane, 2.0))) + uNow * (1.2 + 2.6 * uS) + h(vec2(lane, 3.0))));
          float ends = smoothstep(0.0, 0.08, vU.y) * smoothstep(1.0, 0.8, vU.y);
          vec3 c = mix(vec3(1.4, 0.12, 0.05), vec3(2.6, 0.5, 0.08), uS);
          gl_FragColor = vec4(c * thick * ends * (0.05 + 0.1 * uS + 0.22 * streak * (0.4 + 0.6 * uS) + 0.2 * uPulse) * uOn, 1.0);
        }`,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 9;
    scene.add(m);
    return m;
  };
  const feet = new THREE.Vector3();
  let stood = false;
  // Where the eye is taken to while they are open (as Zenith's, and the Colossus's): back behind whoever cast it and
  // up, so that they, the place and the eyes over it are all in the picture. `k`: how far (0 not at all).
  const view = { k: 0, eye: new THREE.Vector3(), target: new THREE.Vector3() };
  // What it leaves as it is let go: a ball of dust that swells from the place (the page's dust), and wind after it.
  const dust = { on: false, C: new THREE.Vector3(), R: 0, T: 10, power: 0, floor: 0, tall: 8 };
  let afterT = -1, afterR = 0, afterK = 0, viewSet = false;
  // And the sky over it: the clouds stand back from the eyes, in a ring.
  const sky = { dir: new THREE.Vector3(0, 1, 0), wide: 0.5, k: 0 };
  const shafts = [shaft(), shaft()], UPY = new THREE.Vector3(0, 1, 0), sa = new THREE.Vector3(), sb = new THREE.Vector3();
  const C = new THREE.Vector3();
  let aimK = 0;
  // Its pulse. Once a second, for as long as it is held, the weight surges: for a third of a second everything in it
  // weighs several times what it did a moment before, and is struck downward as well; each surge harder than the last.
  let surge = 0, beats = 0;
  // Which way is down in it. Straight down as it opens; while it is held, the look turned from where it was first
  // pointed turns it: aside, and things in it fall that way; up, and they fall into the sky. `drag`: how far the look
  // has been turned, across and up, each -1 to 1. The irises go the way it is turned.
  const way = new THREE.Vector3(0, -1, 0), wayTo = new THREE.Vector3(0, -1, 0), right0 = new THREE.Vector3(1, 0, 0), drag = new THREE.Vector2();
  // A tap, not a hold: one blow, and they shut. (`tapped`: let go before the instant was over; `stomped`: the last cast was one.)
  let tapped = false, stomped = false;
  // Its mark, before it is cast: where it would open, shown on the ground, the ball faint over it.
  const M = new THREE.Vector3();
  let marking = false, marked = false, markLive = false;
  // The game's circle: round the view for the instant, and going out over the ground from the ball's foot at each beat.
  const rune = { on: 0, written: 0, turn: 0 }, waves = [-1, -1, -1];
  // The ground under it is crushed. Not thrown out, as an explosion throws it: driven in.
  //   It cracks first. As the eyes open, cracks run out from the middle through the well and past its edge, one
  //   after another; each later blow sends a few more, further.
  //   It goes down in terraces. Each blow drives in a bowl a little narrower and deeper than the last, so that the
  //   ground steps down toward the middle, a step to each band of colour on it. The first throws up a low bank of
  //   earth round the edge: what was pressed out from under.
  //   Its turf is stripped, from the middle outward, as the weight comes on; slabs of it break loose and are drawn in.
  // (All of it is the game's own ground: world.gash, world.dig, world.scour; the physics is told of it a piece a frame.)
  const TERRACE = [0.95, 0.82, 0.6, 0.36, 0.3, 0.25, 0.21, 0.18];
  const fissures = [];
  let terrace = 0, scoured = 0, crackIn = 0, tick = 0;
  const crushable = () => world.digs && rg() > 2 && way.y < -0.6 && world.ground(G.x, G.z) > world.water;
  /** So many cracks more, reaching so far (in radii of the well's foot): each a crooked line out from near the middle. */
  function cracks(n, far) {
    const foot = rg(), a0 = Math.random() * 6.283;
    for (let i = 0; i < n; i++) {
      let a = a0 + (i / n) * 6.283 + rnd(0.35), d = foot * (0.08 + 0.1 * Math.random());
      const reach = foot * far * (0.75 + 0.5 * Math.random()), pts = [];
      while (d < reach) {
        const x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d;
        if (world.ground(x, z) < world.water + 0.2) break;
        pts.push([x, z]);
        // (it goes on outward, and wanders as it goes)
        d += 1.6 + 1.6 * Math.random(); a += rnd(0.22);
      }
      if (pts.length > 2) fissures.push({ pts, w: 0.35 + 0.5 * Math.random(), depth: 0.7 + 0.9 * Math.random() });
    }
  }
  function sink(depth, sods, clods) {
    if (!crushable()) return;
    const foot = rg(), step = TERRACE[Math.min(terrace, TERRACE.length - 1)];
    world.dig(G.x, G.z, foot * step, depth, { lip: terrace === 0 ? 0.3 : 0, rays: 0, spread: terrace === 0 ? 1.5 : 1.05, later: true });
    cracks(terrace === 0 ? 7 : 3, 1.15 + 0.22 * terrace);
    terrace++;
    heard?.('gaze', { what: 'ground', p: G, depth });
  }
  /** Each frame while there is ground still to break: the next crack, the turf, and the physics told a little more. */
  function crush(dt, weight) {
    tick++;
    if (fissures.length && (crackIn -= dt) <= 0 && crushable()) {
      crackIn = 0.025 + 0.03 * Math.random();
      const c = fissures.shift();
      world.gash(c.pts, c.w, c.depth, { lip: 0.1, later: true });
      // (dust stands up along it as it opens)
      for (let k = 0; k < c.pts.length; k += 2) { const [x, z] = c.pts[k]; fx.spawn({ kind: 2, x, y: floor(x, z) + 0.2, z, vx: rnd(0.6), vy: 0.8 + Math.random(), vz: rnd(0.6), life: 1 + 0.8 * Math.random(), size: [0.5, 1.9], colour: DUST, alpha: 0.28, drag: 0.9 }); }
      heard?.('gaze', { what: 'crack', p: G });
    }
    if (weight > 0 && crushable() && world.scour) { const to = rg() * (0.25 + 0.75 * Math.min(1, weight)); if (to > scoured + 1.2) { world.scour(G.x, G.z, scoured, to, rg() * 1.02); scoured = to; } }
    // (the physics is told of the broken ground only when the eyes have shut: nothing of its own is moving there until then)
    if (phase !== 'open' && world.dugLater?.length) world.tellDug?.(1, 3, true);
  }
  const wave = () => { let i = waves.indexOf(-1); if (i < 0) i = 0; waves[i] = 0; };
  // The eyes themselves never move once they are open: where they stand, how big they are and how they lean are
  // settled as they open. Only the irises move in them: to the middle of the ball, and in small darts about it.
  const WIDE = 27, D = new THREE.Vector3(0, -1, 0), dart = new THREE.Vector2(), dartTo = new THREE.Vector2();
  // An impact frame: the picture held for a few frames in ink, black on white and then white on black, and a flash.
  // The instant it is cast, before anything moves (as the Cleave has its instant): the world all but stopped and the
  // picture in two flat colours with lines of speed, red on black for two frames and black on red for two; then two
  // frames of the day itself gone red and black, the eyes a seam of light; then a flash, the eyes open, the ground is struck, and time comes back.
  const INK = 2 / 30, INK2 = 4 / 30, DUO = 6 / 30;
  let hit = -1, pace = 1, ink = 0, white = 0, duo = false, realAge = 0, crackHit = -1;
  // What the air does: everything loose is drawn to the foot of the ball (fx.attract), and lines of air wind in to it.
  const pull = { x: 0, y: 0, z: 0, pull: 0, swirl: 0, kill: 0.7, range: 30 };
  const G = new THREE.Vector3(), E = new THREE.Vector3(), tmp = new THREE.Vector3(), first = new THREE.Vector3(0, 0, -1);
  let reach = 30;
  const light = { x: 0, y: -999, z: 0, r: 1, c: [2.4, 0.3, 0.2], power: 0 }, look = new THREE.Vector2(), lookTo = new THREE.Vector2();
  let phase = 'idle', held = 0, age = 0, since = 0, r = RMIN, rWant = RMIN, strength = 0, stage = 0, pulse = 0, open = 0, on = 0, last = 0, glance = 0;
  let dark = 0, shake = 0, fov = 0, shockR = 0, shockP = 0, bore = 0, pushing = false;
  const AMBER = [1, 0.7, 0.25], RED = [1, 0.12, 0.08], DUST = [0.78, 0.72, 0.62];
  const tone = () => { const t = Math.min(1, strength * 1.6); return [AMBER[0] + (RED[0] - AMBER[0]) * t, AMBER[1] + (RED[1] - AMBER[1]) * t, AMBER[2] + (RED[2] - AMBER[2]) * t]; };
  const floor = (x, z) => Math.max(world.ground(x, z), world.water);
  /** How wide the ball is where it meets the ground (m): nothing, if it is held clear of it. */
  const rg = () => { const h = C.y - G.y; return h < r ? Math.sqrt(r * r - h * h) : 0; };
  /** How wide the circle is, 0 (the smallest) to 1; and how many times its own weight a thing in it bears at the full strength. */
  const spread = () => (r - RMIN) / (RMAX - RMIN), weight = () => HEAVY + (LIGHT - HEAVY) * spread();

  // ---- its beats, seen ----
  // What a beat looks like on what it strikes (after the clip this spell is taken from): rings. Thin rings of gold
  // that start small at places all over what is under the eyes, one after another within a tenth of a second, and
  // open out very fast, each gone in a fifth of a second; and one great pale ring that swells from the middle out
  // past the whole circle. They are drawn over everything, facing whoever looks: it is the place itself that is
  // struck, and it is seen to be, from any side.
  const ringMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Vector3(1, 1, 1) }, uThin: { value: 0.05 }, uOn: { value: 1 } },
    vertexShader: /* glsl */ `varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uT; uniform vec3 uCol; uniform float uThin; uniform float uOn; varying vec2 vU;
      void main() {
        float d = length(vU), R = 0.06 + 0.9 * (1.0 - pow(1.0 - uT, 2.6)), w = uThin * (1.0 - 0.6 * uT);
        float line = 1.0 - smoothstep(w * 0.5, w, abs(d - R)), glow = exp(-abs(d - R) * 14.0) * 0.35;
        float life = pow(1.0 - uT, 1.3) * smoothstep(0.0, 0.06, uT);
        gl_FragColor = vec4(uCol * (line * 2.4 + glow) * life * uOn, 1.0);
      }`,
  });
  const RINGS = 12, rings = Array.from({ length: RINGS }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringMat()); m.visible = false; m.frustumCulled = false; m.renderOrder = 12; scene.add(m); return { m, t: -1, wait: 0, lasts: 0.2 }; });
  /** A beat's rings: so many small ones over what is under the eyes, and the great one (`big`: how strong, 0 to 1). */
  function beatRings(count, big) {
    const foot = rg(), tall = Math.max(2.5, Math.min(26, ruin?.squashTall || 3) * Math.max(0.12, remain));
    let free = rings.filter((q) => q.t < 0);
    const put = (x, y, z, size, wait, lasts, col, thin) => { const q = free.pop() ?? rings[Math.floor(Math.random() * RINGS)]; q.t = 0; q.wait = wait; q.lasts = lasts; q.m.position.set(x, y, z); q.m.scale.setScalar(size); q.m.material.uniforms.uCol.value.set(...col); q.m.material.uniforms.uThin.value = thin; };
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, d = foot * 0.75 * Math.sqrt(Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d; put(x, floor(x, z) + 0.4 + tall * Math.random(), z, (2.2 + 4.5 * Math.random()) * (0.7 + 0.5 * big), 0.11 * Math.random(), 0.17 + 0.08 * Math.random(), [3.4, 2.3, 0.7], 0.045); }
    put(G.x, G.y + Math.min(4, tall * 0.5) + 0.5, G.z, foot * (1.5 + 0.7 * big), 0, 0.42, [2.0, 1.25, 0.95], 0.03);
  }
  /** A wind out from the place along the ground, its front ragged as blown dust is: so many puffs and streaks, so fast. Not much of it. */
  function gust(n, speed) {
    const wide = rg(), turn = Math.random() * 6.283;
    if (wide < 1) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, tongue = Math.abs(Math.sin(a * 4.5 + turn)) ** 0.7, sp = speed * (0.45 + 0.85 * tongue) * (0.85 + 0.3 * Math.random()), d = wide * (0.95 + 0.25 * Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d;
      if (i % 3) fx.spawn({ kind: 2, x, y: floor(x, z) + 0.3, z, vx: Math.cos(a) * sp, vy: 0.3 + 0.6 * Math.random(), vz: Math.sin(a) * sp, life: 0.9 + 0.7 * Math.random(), size: [0.6, 2.6], colour: DUST, alpha: 0.2, drag: 1.5 });
      else fx.spawn({ kind: 5, x, y: floor(x, z) + 0.3 + 1.6 * Math.random() ** 2, z, vx: Math.cos(a) * sp * 1.9, vy: rnd(0.6), vz: Math.sin(a) * sp * 1.9, life: 0.28 + 0.25 * Math.random(), size: [0.03, 0.03], colour: [0.95, 0.9, 0.82], alpha: 0.45, rot: 50 + 60 * Math.random() });
    }
  }
  /** Dust driven out along the ground from the circle's rim: so many puffs, so fast. */
  function ring(n, speed, size) {
    const wide = rg();
    if (wide < 1) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = wide * (0.85 + 0.2 * Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d, sp = speed * (0.5 + Math.random());
      fx.spawn({ kind: 2, x, y: floor(x, z) + 0.25, z, vx: Math.cos(a) * sp, vy: 0.2 + 0.5 * Math.random(), vz: Math.sin(a) * sp, life: 1.1 + 0.9 * Math.random(), size: [0.4 * size, 2.0 * size], colour: DUST, alpha: 0.24, drag: 1.3 });
    }
  }
  // A beat. Everything in the circle is struck down, and the ground with it:
  //   the whole floor of the well goes down a step, all of it at once, with a wall left standing round it;
  //   inside that, the next terrace is driven in; more cracks run out, further;
  //   turf is stripped to past the rim; slabs of it and clods break loose (and are drawn in, not thrown);
  //   dust is driven out from under the rim and stands up along it; a ring goes out through the air;
  //   and the world stops for a few frames on it, as on a blow that lands.
  // `n`: which beat (1, 2, 3 at the full weight, then on). The ground stops giving at about seven metres down.
  let slamT = 0, slamAge = -1, slamK = 0, warming = 0, fovKick = 0;
  function slam(n) {
    const k = Math.min(1, 0.45 + 0.2 * n), foot = rg();
    pulse = 1; surge = 1; wave(); white = Math.max(white, 0.25 + 0.2 * k);
    slamT = 0.05 + 0.05 * k; slamAge = 0; slamK = k;
    strike(n);
    beatRings(Math.min(7, 3 + n), k); gust(Math.round(24 + 10 * Math.min(n, 4)), 11 + 2 * Math.min(n, 4)); fovKick = Math.max(fovKick, 2.2 + 1.4 * k);
    if (n <= SPENT && crushable() && (world.dugAt?.(G.x, G.z) ?? 0) > -7) {
      // (the whole floor, a step)
      world.dig(G.x, G.z, foot * 1.0, 0.3 + 0.25 * k, { lip: 0, rays: 0, spread: 1.04, later: true });
      sink(0.8 + 0.7 * k, n <= 3 ? Math.round(6 + 4 * k) : 0, n <= 3 ? Math.round(10 + 6 * k) : 0);
      if (world.scour) { const to = foot * (1.05 + 0.12 * Math.min(n, 5)); if (to > scoured) { world.scour(G.x, G.z, scoured, to, to * 1.02); scoured = to; } }
      // (dust stands up all along the rim, where the floor has dropped from the meadow)
      for (let i = 0, m = Math.round(26 + 30 * k); i < m; i++) { const a = Math.random() * 6.283, x = G.x + Math.cos(a) * foot, z = G.z + Math.sin(a) * foot; fx.spawn({ kind: 2, x, y: floor(x, z) + 0.3, z, vx: Math.cos(a) * 1.5, vy: 2.5 + 3.5 * Math.random(), vz: Math.sin(a) * 1.5, life: 1.2 + Math.random(), size: [0.7, 2.6 + 1.4 * k], colour: DUST, alpha: 0.26, drag: 1.1 }); }
    } else if (!world.digs && n === 3) world.bare(G.x, G.z, foot * 0.85);
    ring(Math.round(50 + 40 * n), 6 + 2 * Math.min(n, 5), 1.2 + 0.25 * Math.min(n, 4));
    { let trees = 0; for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (tree && Math.hypot(tree.x - G.x, tree.z - G.z) < r * REACH) trees++; } heard?.('gaze', { what: 'pulse', n, p: G, bore: Math.max(bore, carried), trees }); }
  }
  // It is a weight, and not a wind. Three things made it look like something sucking: half of it went inward, so
  // that everything slid to the middle; it came on evenly; and the air went round and in. So: nearly all of it is
  // straight down (DRAWN is how much goes inward); between the beats it is only heavy, and each beat is a blow,
  // short and very hard; and the air only falls. It also bears on more than the circle that is seen (REACH).
  const DRAWN = 0.16, REACH = 1.4;
  /** One blow on all that is in the circle: it is sent down at about so many metres a second. */
  // (The physics is the dear part of all this: a card's frame is twice as long while anything is live. So it is
  // given rest. After the fifth beat what lies flat under the weight is left lying, and the ground is broken no
  // further: the beats go on in the eyes, the light, the dust and the air, and on whatever is still moving.)
  const SPENT = 5;
  // How much of its height the weight has left what stands under it, after each beat (and between beats it sinks a
  // little more, slowly). `remain`: what it is now; `remainTo`: what the last beat set it to.
  const LEFT = [1, 0.6, 0.32, 0.11, 0.07, 0.05, 0.04];
  let remain = 1, remainTo = 1, takeIn = 0, carried = 0;
  /** What stands in the circle (and a little beyond it) is taken, to be crushed. */
  const take = () => { if (way.y < -0.6) carried += ruin?.squashTake?.(G, r * REACH, remain) ?? 0; };
  function strike(n) {
    take();
    remainTo = Math.min(remainTo, LEFT[Math.min(n, LEFT.length - 1)]);
    for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (tree && Math.hypot(tree.x - G.x, tree.z - G.z) < r * REACH + 3) { tree.shake = 1; world.treeChanged(tree); } }
  }
  function show() {
    rig.visible = on > 0.003;
    const W = WIDE, s = Math.min(1, strength), tremble = 0;
    rig.scale.setScalar(W / 2);
    // (leaning in: their inner ends low and close, their outer ends high and wide)
    const lean = 0.1;
    left.position.set(-0.98, 0, 0); right.position.set(0.98, 0, 0); left.rotation.z = -lean; right.rotation.z = lean;
    wheels.forEach((wm, i) => { wm.position.set(i ? 0.98 : -0.98, 0, -0.03); wm.scale.setScalar(1.0); const wu = wm.material.uniforms; wu.uOn.value = on * (0.5 + 0.3 * s + 0.6 * pulse); wu.uWritten.value = Math.min(1, realAge / 0.9); wu.uS.value = s; });
    rig.updateMatrixWorld(true);
    for (const m of [left, right]) {
      const u = m.material.uniforms, side = u.uSide.value;
      u.uOpen.value = open; u.uS.value = s; u.uPulse.value = pulse; u.uOn.value = on;
      // which way the middle of the ball lies from this eye, across its own face: the iris is set up the leaf, a
      // little toward it, and its heart well toward it
      // (each looks down at the ground under itself, and only a little in toward the middle: both the same way, so
      // that they are seen to look down on the place and not at one another)
      m.getWorldPosition(tmp); tmp.set(tmp.x + (C.x - tmp.x) * 0.3, C.y, tmp.z + (C.z - tmp.z) * 0.3);
      m.worldToLocal(tmp);
      const ax = tmp.x * side, ay = tmp.y, al = Math.hypot(ax, ay) || 1, dx = (ax / al) * aimK, dy = (ay / al) * aimK;
      // (the iris is carried right along the leaf toward the middle of the ball, as far as the leaf has room for it)
      // (and they go the way down has been turned: across with it, and up with it)
      const gx = drag.x * side, gy = Math.max(0, drag.y);
      u.uLook.value.set(dx * 0.1 * (1 - Math.abs(drag.x)) + gx * 0.3 + dart.x * 0.6 + rnd(tremble), Math.max(-0.07, Math.min(0.1, dy * 0.07 * (1 - gy) + gy * 0.1 + dart.y * 0.5)) + rnd(tremble));
      u.uAim.value.set(dx * (1 - Math.abs(drag.x)) + gx * 1.6, dy * (1 - gy) + gy * 1.6);
    }
    // (each shaft: from where its iris is, to the middle of the ball)
    [left, right].forEach((m, i) => {
      const sh = shafts[i], u = m.material.uniforms, su = sh.material.uniforms;
      sa.set(u.uLook.value.x * u.uSide.value, u.uLook.value.y, 0.02); m.localToWorld(sa);
      sb.copy(C).sub(sa); const len = sb.length();
      sh.visible = rig.visible && open > 0.5; sh.position.copy(sa).addScaledVector(sb, 0.5);
      sh.quaternion.setFromUnitVectors(UPY, sb.multiplyScalar(-1 / len)); sh.scale.set(r * 0.55, len, r * 0.55);
      su.uOn.value = on * Math.max(0, open * 2 - 1); su.uS.value = s; su.uPulse.value = pulse;
    });
    // (the ball itself is not drawn: where the weight is, is seen on the ground and in the ground)
    ball.visible = false;
    const bu = ball.material.uniforms; bu.uOn.value = on; bu.uS.value = s; bu.uPulse.value = pulse;
  }

  const api = {
    get busy() { return phase !== 'idle'; }, get phase() { return phase; },
    /** The middle of the ball. */
    get centre() { return C; },
    /** Where on the ground it bears; how wide (m); how strong (0 to 1); which third of the way it has come (0 to 3). */
    get ground() { return G; }, get radius() { return r; }, get strength() { return phase === 'idle' ? 0 : strength; }, get stage() { return stage; },
    /** How many pieces of buildings it bore on last. */
    get bore() { return bore; },
    /** For the page and the eye: how dark the day is, how shaken, how much wider the eye opens (degrees), and the ring it leaves. */
    /** How fast time runs (all but stopped for an impact frame); the picture in ink (1 black on white, -1 the other way, 0 not); and how white-blind. */
    get pace() { return pace; }, get ink() { return ink; }, get white() { return white; }, get duo() { return duo; },
    /** The circle round the view. */
    get rune() { return rune; },
    /** Drawn once, before anyone casts it (at a place before the eye, small, all but dark): a card builds a thing the first time it is drawn. */
    warm(p) {
      if (phase !== 'idle') return;
      warming = 1; rig.position.copy(p); rig.scale.setScalar(0.05); ball.position.copy(p); ball.scale.setScalar(0.05);
      { const q = rings[0]; q.t = 0.5; q.wait = 0; q.lasts = 0.05; q.m.position.copy(p); q.m.scale.setScalar(0.05); q.m.material.uniforms.uT.value = 0.5; q.m.visible = true; }
      for (const m of [left, right, ...wheels, ball, ...shafts]) { m.frustumCulled = false; if (m.material.uniforms.uOn) m.material.uniforms.uOn.value = 0.004; }
      shafts.forEach((m) => { m.position.copy(p); m.scale.setScalar(0.05); });
    }, /** How many beats it has struck since it opened. */ get beats() { return beats; },
    /** The eye's far place; the dust it leaves; the hole in the clouds; and its pulse now (0 to 1), for whoever casts it. */
    view, dust, sky, get pulse() { return pulse; },
    /** Whoever cast it: where they stand (the far eye stands behind them). */
    who(f) { feet.copy(f); stood = true; },
    /** Whether they are lifted for it: once the eyes are open, and not for a tap. */
    get lifts() { return phase === 'open' && hit < 0 && !tapped; },
    /** How wide the ball is at the ground (m); and where its mark lies. */
    get foot() { return phase === 'idle' ? RMIN : rg(); }, get markAt() { return M; },
    /** Which way the weight bears: from the eyes to the middle of the ball. */
    get way() { return D; },
    get dark() { return dark; }, get shake() { return shake; }, get fov() { return fov; }, get shockR() { return shockR; }, get shockP() { return shockP; },
    light,
    begin(target, eyeAt, dir) {
      phase = 'open'; held = 0; age = 0; stage = 0; strength = 0; pulse = 0; open = 0; on = 0; glance = 0.5; r = rWant = RMIN;
      C.copy(target); G.set(C.x, floor(C.x, C.z), C.z); if (C.y < G.y) C.y = G.y; aimK = 0; look.set(0, 0); dart.set(0, 0); dartTo.set(0, 0); hit = 0; realAge = 0; crackHit = -1; surge = 0; beats = 0; viewSet = false; slamT = 0; slamAge = -1; remain = 1; remainTo = 1; takeIn = 0; carried = 0; terrace = 0; scoured = 0; fissures.length = 0; crackIn = 0;
      // where the eyes stand, for good: behind the place from whoever called them, high over it, leaning out over it
      { const from = eyeAt ?? tmp.set(C.x, C.y, C.z + 30), bx = C.x - from.x, bz = C.z - from.z, bl = Math.hypot(bx, bz) || 1;
        E.set(C.x + (bx / bl) * 13, C.y + 2.5 + 0.5 * WIDE, C.z + (bz / bl) * 13);
        rig.position.copy(E); rig.lookAt(from.x, E.y, from.z); rig.rotateX(0.38);
        D.copy(C).sub(E).normalize(); }
      if (dir) { first.copy(dir).normalize(); right0.set(-first.z, 0, first.x).normalize(); }
      way.set(0, -1, 0); wayTo.set(0, -1, 0); drag.set(0, 0); tapped = false; stomped = false;
      reach = eyeAt ? Math.max(8, eyeAt.distanceTo(target)) : 30;
      heard?.('gaze', { what: 'open', p: G });
    },
    /** The mark is out, at a place on the ground; or (null) put away. */
    mark(p, live = false) { if (p) { if (!marking && !live) heard?.('gaze', { what: 'mark' }); marking = true; markLive = live; M.copy(p); } else marking = false; },
    get marking() { return marking; }, /** Whether the mark is out and time stopped for it. */ get stopping() { return marking && !markLive && phase === 'idle'; },
    aim(dir) {
      if (phase !== 'open' || !dir || pulse > 0.5) return;
      // (how far the look is turned from the first: across, and up or down; a little is nothing, twenty-five degrees is all of it)
      const across = Math.asin(Math.max(-1, Math.min(1, dir.x * right0.x + dir.z * right0.z))), up = Math.asin(Math.max(-1, Math.min(1, dir.y))) - Math.asin(Math.max(-1, Math.min(1, first.y)));
      const dead = 0.05, full = 0.42, ease = (v) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - dead) / (full - dead));
      drag.set(ease(across), ease(up));
      const sx = drag.x, sy = Math.max(0, drag.y), m = Math.min(1, Math.hypot(sx, sy));
      wayTo.set(right0.x * sx, -(1 - m) + sy, right0.z * sx);
      if (wayTo.lengthSq() < 1e-4) wayTo.set(0, -1, 0);
      wayTo.normalize();
    },
    /** Which way is down in it; and how far the look has been turned to make it so. */
    get way() { return way; }, get drag() { return drag; }, get stomped() { return stomped; },
    hold(dt) { if (phase !== 'open') return true; held += dt; return held >= LAST; },
    release() {
      // (let go before its instant was over: it is a tap. The blow falls as the instant ends, and they shut.)
      if (phase === 'open' && hit >= 0) { tapped = true; return; }
      if (phase !== 'open') return;
      phase = 'shut'; since = 0; last = strength;
      if (held > 0.5) { afterT = 0; afterR = Math.max(rg(), 4); afterK = 0.6 + 0.4 * last; }
      // (the weight comes off in one blow, as hard as it had grown)
      white = Math.max(white, 0.55);
      if (fx.attract === pull) fx.attract = null;
      if (held > 0.2) { strike(2); ring(20 + 90 * last, 4 + 9 * last, 1 + last); pulse = Math.max(pulse, 0.5 + 0.5 * last); }
      heard?.('gaze', { what: 'shut', p: G, strength: last, bore });
    },
    /** Gone at once, and nothing struck (the world is being put back). */
    clear() { for (const q of rings) { q.t = -1; q.m.visible = false; } fovKick = 0; ruin?.squashEnd?.(); fissures.length = 0; view.k = 0; dust.on = false; afterT = -1; sky.k = 0; rune.on = 0; waves.fill(-1); for (let i = 0; i < 3; i++) U.uRing.value[i].w = 0; marking = false; marked = false; U.uWellS.value = 0; U.uWell.value.w = 0; ball.visible = false; shafts[0].visible = shafts[1].visible = false; hit = -1; white = 0; duo = false; if (fx.attract === pull) fx.attract = null; phase = 'idle'; on = 0; open = 0; strength = 0; pulse = 0; shockP = 0; light.power = 0; rig.visible = false; if (pushing) { U.uPush.value[3].w = 0; pushing = false; } heard?.('gaze', { what: 'end' }); },
    update(dt, realDt, camera, grassFree = true) {
      shake = 0; light.power = 0; shockP = 0; pace = 1; ink = 0;
      duo = false;
      if (hit >= 0 && phase === 'open') {
        hit += realDt;
        rune.on = 1; rune.written = Math.min(1, hit / (DUO * 0.6)); rune.turn = Math.floor(hit * 30) * 0.26;
        if (hit < DUO) { pace = 0.03; ink = hit < INK ? 1 : hit < INK2 ? -1 : 0; duo = hit >= INK2; if (duo) dark = 1; }
        else {
          // the instant is over: a flash, and the first blow
          hit = -1; white = 1; pulse = 1; wave(); sink(0.7, 10, 16);
          heard?.('gaze', { what: 'wake', p: G });
          if (tapped) { tapped = false; stomped = true; afterT = 0; afterR = Math.max(rg(), 4); afterK = 0.7; strike(3); sink(1.0, 12, 20); ring(110, 11, 1.8); surge = 1; phase = 'shut'; since = 0; last = 1; if (fx.attract === pull) fx.attract = null; heard?.('gaze', { what: 'shut', p: G, strength: 1, bore, stomp: true }); }
          // (as they open: everything under them is taken, and gives a little)
          strike(0); remainTo = Math.min(remainTo, 0.84); ring(90, 9, 1.6); beatRings(5, 0.8); gust(46, 15);
        }
      } else if (hit >= 0) hit = -1;
      if (crackHit >= 0) { crackHit += realDt; if (crackHit < 3 / 30) { pace = 0.03; ink = crackHit < 1 / 30 ? 1 : -1; white = 1; } else crackHit = -1; }
      if (slamT > 0) { slamT -= realDt; pace = Math.min(pace, 0.05); }
      white = Math.max(0, white - realDt * 5);
      let wantDark = 0, wantFov = 0;
      pulse = Math.max(0, pulse - realDt * 2.4);
      if (phase === 'idle') { if (pushing) { U.uPush.value[3].w = 0; pushing = false; } }
      else {
        const eyeAt = camera.position, far = Math.max(0, 1 - Math.hypot(G.x - eyeAt.x, G.z - eyeAt.z) / 110);
        if (phase === 'open') {
          age += dt; realAge += realDt;
          rWant = RMIN + 7 * Math.min(1, held / FULL);
          r += (rWant - r) * Math.min(1, realDt * 7);
          const u = Math.min(1, held / FULL);
          strength = u ** 1.5;
          const now = held >= FULL ? 3 : Math.floor(held / (FULL / 3));
          // (how far down what stands there has given way: all of it at the full weight in the smallest circle; in a wider one, as it is held on)
          // The weight itself does not wait: it is whole within a quarter of a second of the eyes opening, and what
          // stands there gives way from the first moment, all of it within a second or two (sooner in a small ball).
          // What grows over FULL seconds is what is seen: the eyes, the well, the beats.
          const force = Math.min(1, age / 0.25), crush = Math.min(1, held * (0.9 - 0.4 * spread()));
          surge = Math.max(0, surge - dt * 7);
          // (turned toward where it should point at a steady rate, about an axis: going straight from down to up, a mean of the two would be nothing)
          { const ang = way.angleTo(wayTo); if (ang > 1e-3) { tmp.crossVectors(way, wayTo); if (tmp.lengthSq() < 1e-6) tmp.set(first.x, 0, first.z); way.applyAxisAngle(tmp.normalize(), Math.min(ang, realDt * 3.2)).normalize(); } }
// (they come to where a beat has sent them in about a tenth of a second: it is a blow. Between beats they sink on, slowly)
          remainTo = Math.max(0.035, remainTo - dt * 0.012 * Math.min(1, held));
          remain += (remainTo - remain) * Math.min(1, dt * 26);
          if ((takeIn -= dt) <= 0) { takeIn = 0.3; take(); }
          bore = ruin?.squashTo?.(remain, dt) ?? 0;
          if (now > stage) {
            // a beat: the eyes start wider, and all that is under them is struck
            stage = now; beats = stage; slam(stage);
            // (the full weight: one frame white on black, a flash, and the fire under it put out)
            if (stage === 3) { crackHit = 0; white = 1; rune.on = 1; rune.written = 1; if (rg() > 1) fire?.quench(G.x, G.z, rg()); }
          }
          // (and on, past the full weight: a beat every second, each harder)
          if (held >= FULL + 1 && Math.floor(held) > beats) { beats = Math.floor(held); slam(beats); }
          // (the ring each beat sends out through the air)
          if (slamAge >= 0) { slamAge += realDt; const q = slamAge / 0.5; if (q < 1) { shockR = r * (0.25 + 1.9 * q); shockP = 0.5 * slamK * (1 - q) ** 2; } else slamAge = -1; }
          // what is seen of the weight: lines of air going straight down in it, and dust creeping out from under its rim
          const tc = tone(), area = Math.min(3.2, (r / 7) ** 2), n = (40 + 420 * strength) * area * dt;
          for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
            // (anywhere in the ball, and never under the ground)
            const a = Math.random() * 6.283, cy = Math.random() * 2 - 1, d = r * Math.cbrt(Math.random()), flatD = d * Math.sqrt(1 - cy * cy), x = C.x + Math.cos(a) * flatD, z = C.z + Math.sin(a) * flatD, sp = 14 + 30 * strength;
            const y = C.y + cy * d;
            if (y < floor(x, z) + 0.6) continue;
            // (they go the way everything in it goes: down, and in to the middle)
            const tx = C.x - x, tz = C.z - z, tl = Math.hypot(tx, tz) || 1, tin = Math.min(1, tl / 2) * 0.75 * Math.max(0, -way.y);
            const sxv = (tx / tl) * tin + way.x, syv = way.y, szv = (tz / tl) * tin + way.z, sn = Math.hypot(sxv, syv, szv) || 1;
            fx.spawn({ kind: 5, x, y, z, vx: (sxv / sn) * sp, vy: (syv / sn) * sp, vz: (szv / sn) * sp, life: 0.22 + 0.2 * Math.random(), size: [0.022, 0.022], colour: tc, alpha: 0.4 + 0.4 * strength, rot: 30 + 50 * Math.random() });
          }
          // The air goes to it. Outside the ball, lines of air wind in over the ground toward its foot, faster the nearer;
          // with them what the grass gives up, and dust off the ground; at the ball's edge they turn down into it.
          if (!fx.attract || fx.attract === pull) { Object.assign(pull, { x: C.x, y: C.y - 14, z: C.z, pull: 10 + 14 * strength, range: r * REACH + 14 }); fx.attract = pull; }
          const n2 = (70 + 150 * strength) * Math.min(2.2, r / 9) * dt;
          for (let q = Math.floor(n2) + (Math.random() < n2 % 1 ? 1 : 0); q > 0; q--) {
            const a = Math.random() * 6.283, d = r * (1.15 + 1.7 * Math.random()), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, gy = floor(x, z), up = Math.random(), sp = 5 + 9 * Math.random() + 8 * strength, pick = Math.random();
            // (in, and a little round: all of it the same way round)
            const vx = -Math.cos(a) * sp - Math.sin(a) * sp * 0.45, vz = -Math.sin(a) * sp + Math.cos(a) * sp * 0.45;
            if (pick < 0.62) fx.spawn({ kind: 5, x, y: gy + 0.3 + up * up * r * 0.9, z, vx, vy: -up * 2, vz, life: 0.7 + 0.6 * Math.random(), size: [0.03, 0.03], colour: [0.95, 0.97, 1], alpha: 0.32 + 0.3 * strength, rot: 50 + 70 * Math.random() });
            else if (pick < 0.84) { if (world.grassAt(x, z) > 0.3) fx.spawn({ kind: 4, x, y: gy + 0.25, z, vx: vx * 0.7, vy: 1.5 + 2 * Math.random(), vz: vz * 0.7, life: 1.4 + Math.random(), size: [0.08, 0.1], colour: Math.random() < 0.3 ? [1, 0.6, 0.75] : [0.32, 0.62, 0.14], grav: -2, drag: 0.4, rot: Math.random() * 6.283, spin: rnd(10) }); }
            else fx.spawn({ kind: 2, x, y: gy + 0.3, z, vx: vx * 0.6, vy: 0.3, vz: vz * 0.6, life: 1.2 + 0.8 * Math.random(), size: [0.5, 1.8], colour: DUST, alpha: 0.14, drag: 0.5 });
          }
          // off the eyes themselves: motes of their light, loosed from their edges and drifting up slowly
          const n5 = (8 + 22 * strength) * dt;
          for (let q = Math.floor(n5) + (Math.random() < n5 % 1 ? 1 : 0); q > 0; q--) {
            const m = Math.random() < 0.5 ? left : right, ex = Math.random() * 1.5 - 0.75;
            tmp.set(ex, (Math.random() < 0.7 ? 0.3 : -0.3) * (1 - (ex / 0.8) ** 2), 0.05); m.localToWorld(tmp);
            fx.spawn({ kind: 3, x: tmp.x, y: tmp.y, z: tmp.z, vx: rnd(0.4), vy: 0.5 + 1.2 * Math.random(), vz: rnd(0.4), life: 1.6 + 1.4 * Math.random(), size: [0.3, 0.08], colour: strength > 0.6 ? [1, 0.45, 0.2] : [1, 0.85, 0.5] });
          }
          for (let t = 1; t < world.trees.length; t++) { const tree = world.trees[t]; if (tree && tree.clumps.length && Math.hypot(tree.x - G.x, tree.z - G.z) < r + 1) { tree.shake = Math.max(tree.shake ?? 0, 0.35 + 0.6 * strength); world.treeChanged(tree); } }
          // they open half-lidded, and wide as it grows; they look at whoever called them, then down
          open += ((hit >= 0 ? 0 : 1) - open) * Math.min(1, realDt * 22);
          if ((glance -= realDt) <= 0) { glance = 0.25 + 0.7 * Math.random(); dartTo.set(0, 0); }
          dart.lerp(dartTo, Math.min(1, realDt * 25));
          on = Math.min(1, realAge / 0.05);
          aimK += ((realAge < 0.55 ? 0 : 1) - aimK) * Math.min(1, realDt * 14);
          wantDark = 0.45 + 0.5 * strength; wantFov = 4 * strength;
          U.uWell.value.set(G.x, G.z, Math.max(rg(), 0.01), rg() > 0.5 ? Math.min(1, age / 0.25) : 0); U.uWellS.value = strength;
          shake = (0.015 + 0.07 * strength + 0.95 * pulse * pulse) * far;
          Object.assign(light, { x: C.x, y: C.y + 1, z: C.z, r: 12 + r * 2.2, c: [2.4 * tc[0], 2.4 * tc[1], 2.4 * tc[2]], power: 0.25 + 0.75 * strength });
          // (the grass lies over toward it, for some way out)
          if (grassFree) { U.uPush.value[3].set(G.x, G.z, Math.max(rg(), 0.01) * 2.3, -(1.3 + 1.5 * strength)); pushing = true; }
        } else {
          since += realDt;
          const k = Math.min(1, since / SHUT);
          // one last look, and shut
          aimK += (0 - aimK) * Math.min(1, realDt * 14);
          open *= Math.max(0, 1 - realDt * (k > 0.3 ? 16 : 0));
          on = 1 - Math.max(0, (k - 0.55) / 0.45) ** 2;
          strength = last * (1 - k);
          shockR = r * (0.7 + 2.4 * k); shockP = 0.5 * last * (1 - k) ** 2;
          U.uWell.value.w = (1 - k) ** 2; U.uWellS.value = last * (1 - k);
          shake = (0.5 * last * Math.exp(-since * 5) + 0.5 * pulse) * far;
          wantFov = -4 * last * Math.exp(-since * 7);
          Object.assign(light, { x: G.x, y: G.y + 2.5, z: G.z, r: 12 + r * 2.2, c: [2.4, 0.5, 0.3], power: last * (1 - k) });
          if (grassFree) { U.uPush.value[3].set(G.x, G.z, r * (1.12 + 1.5 * k), 3.2 * last * (1 - k)); pushing = true; }
          if (k >= 1) { ruin?.squashEnd?.(); phase = 'idle'; on = 0; strength = 0; U.uWell.value.w = 0; if (fx.attract === pull) fx.attract = null; heard?.('gaze', { what: 'end' }); }
        }
        show();
      }
      if (phase === 'idle') { const w = warming-- > 0; rig.visible = w; ball.visible = w; shafts[0].visible = shafts[1].visible = w; }
      // the eye, taken back behind them and up, while the eyes are held open
      {
        const want = phase === 'open' && hit < 0 && !tapped && stood ? 1 : 0;
        view.k += (want - view.k) * Math.min(1, realDt * (want > view.k ? 3.2 : 1.6));
        if (view.k < 0.004 && want === 0) view.k = 0;
      }
      // (shutting: what was carried comes to where the last blow sent it, and is laid there when they have shut)
      if (phase === 'shut') { remain += (remainTo - remain) * Math.min(1, dt * 26); ruin?.squashTo?.(remain, dt); }
      // the ground under it, breaking
      crush(dt, phase === 'open' ? Math.min(1, held / 2.2) : 0);
      // the clouds stand back from over it
      sky.k += ((phase === 'open' ? 0.35 + 0.65 * Math.min(1, strength) : 0) - sky.k) * Math.min(1, realDt * (phase === 'open' ? 1.2 : 0.25));
      if (phase !== 'idle') { sky.dir.set(E.x - camera.position.x, E.y + 60 - camera.position.y, E.z - camera.position.z).normalize(); sky.wide = 0.42 + 0.3 * Math.min(1, strength); }
      // what it leaves: dust swelling from the place, and wind going out after it
      if (afterT >= 0) {
        afterT += dt;
        const Rw = afterR + 24 * afterT, life = 3.4;
        dust.on = afterT < life; dust.C.set(G.x, G.y + 2, G.z); dust.R = Rw; dust.T = 16 + 0.3 * Rw; dust.floor = G.y - 4; dust.tall = 6 + 0.12 * Rw;
        dust.power = 0.34 * afterK * Math.min(1, afterT / 0.15) * Math.max(0, 1 - afterT / life);
        if (afterT < 1.8) {
          const n9 = 260 * afterK * dt;
          for (let q = Math.floor(n9) + (Math.random() < n9 % 1 ? 1 : 0); q > 0; q--) {
            const a = Math.random() * 6.283, d = Rw * (0.85 + 0.2 * Math.random()), x = G.x + Math.cos(a) * d, z = G.z + Math.sin(a) * d, sp = 26 + 14 * Math.random();
            fx.spawn({ kind: 5, x, y: floor(x, z) + 0.3 + 2.5 * Math.random() ** 2, z, vx: Math.cos(a) * sp, vy: rnd(1), vz: Math.sin(a) * sp, life: 0.3 + 0.3 * Math.random(), size: [0.03, 0.03], colour: [0.95, 0.9, 0.82], alpha: 0.5, rot: 50 + 60 * Math.random() });
          }
        }
        if (afterT >= life) { afterT = -1; dust.on = false; }
      }
      // (the circle round the view goes out after the instant; the circles on the ground go out from the foot)
      if (hit < 0) rune.on = Math.max(0, rune.on - realDt * 1.8);
      rune.turn += realDt * 0.4;
      waves.forEach((t, i) => {
        const ring = U.uRing.value[i];
        if (t < 0) { ring.w = 0; return; }
        const u = (waves[i] = t + dt) / 1.1, foot = Math.max(rg(), 3);
        if (u >= 1 || phase === 'idle') { waves[i] = -1; ring.w = 0; return; }
        ring.set(G.x, G.z, foot * (1.02 + 1.7 * (1 - (1 - u) ** 2)), 1.3 * (1 - u) ** 1.5);
        U.uRingCol.value[i].set(2.6, 1.5, 0.45); U.uRingSides.value[i] = 10;
      });
      if (phase === 'idle') {
        if (marking) {
          // (the world all but stops while the mark is out, as it does for the Cleave's)
          if (!markLive) pace = Math.min(pace, 0.08);
          marked = true; wantDark = markLive ? 0.12 : 0.3;
          U.uWell.value.w = 0;
          ball.visible = false;
          const bu = ball.material.uniforms; bu.uOn.value = 0.55; bu.uS.value = 0; bu.uPulse.value = 0;
        } else if (marked) { marked = false; U.uWell.value.w = 0; U.uWellS.value = 0; ball.visible = false; }
      } else marked = false;
      dark += (wantDark - dark) * Math.min(1, realDt * (wantDark > dark ? 3 : 2.5));
      fovKick *= Math.exp(-realDt * 9); wantFov += fovKick;
      fov += (wantFov - fov) * Math.min(1, realDt * 9);
      for (const q of rings) {
        if (q.t < 0) continue;
        if (q.wait > 0) { q.wait -= realDt; q.m.visible = false; continue; }
        q.t += realDt / q.lasts;
        if (q.t >= 1) { q.t = -1; q.m.visible = false; continue; }
        q.m.visible = true; q.m.quaternion.copy(camera.quaternion); q.m.material.uniforms.uT.value = q.t;
      }
    },
  };
  return api;
}

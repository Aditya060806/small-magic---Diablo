// The Titan: the boss. A giant of black cooled rock split by molten seams, with a sun for a head.
//
// His body is a figure with a skeleton (public/boss/titan.glb: no head, its neck a bowl); his head is the game's
// own sun, the one Zenith makes, standing in that bowl. He is painted as everything in the meadow is painted, except
// where his picture is molten: there he is lit by nothing and glows by himself, the glow crawling and slowly
// beating. His sun lights the place as a lamp, and lights him from above.
//
// (His first cut: he stands at the far end, breathes, and turns to whoever he is given to watch. No blows yet.)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AIR, GROUND } from './air.js';
import { makeSun } from './zenith.js';

const V = () => new THREE.Vector3();
const RAD = Math.PI / 180;
/** How tall he stands to the rim of his neck as he begins (m); his sun's radius; how fast he turns to watch (rad/s). */
const TALL = 19, SUN = 4.3 / 26, TURN = 0.35;
/** (`SUN`: his sun's radius as a share of his height. What was fitted to him at 26 m goes by `tall / 26` now.) */
/** How much of his sun's radius its middle stands above the rim of his neck. */
const PERCH = 0.66;
/** How he stands at rest, from the pose he was made in (degrees): his chest forward, his arms brought in, his elbows bent. */
const REST = { lean: 7, arms: 22, elbows: 24, breath: 1.4 };
/** Risen: how far each upper arm, then each forearm, is turned about itself, to open his palms up and forward (degrees). */
const RISE_TWIST = [-60, -55];

/** The meadow's paint on him, and his own fire where his picture is molten. */
function molten(air, map) {
  const m = new THREE.MeshLambertMaterial();
  const own = { tFigure: { value: map }, uStruck: { value: 0 }, uFist: { value: new THREE.Vector4(0, 0, 0, 0) }, uFistB: { value: new THREE.Vector4(0, 0, 0, 0) }, uFistR: { value: 4 }, uHead: { value: new THREE.Vector4(0, 0, 0, 1) }, uHot: { value: 1 }, uOpen: { value: 0 }, uDust: { value: new THREE.Vector4(0, 1, 0, 0) }, uMark: { value: new THREE.Vector4(0, 0, 0, 1) }, uMarkN: { value: new THREE.Vector3(0, 0, 1) }, uMarkCol: { value: new THREE.Vector3(0, 0, 0) }, uMarkSides: { value: 7 }, uMarkOn: { value: 0 }, tWound: { value: null }, uWoundHot: { value: 1 }, uWound: { value: new THREE.Vector4(0.55, 0.15, 0, 0) }, uWoundK: { value: 1 }, uWoundMend: { value: new THREE.Vector3(2, 1.5, 0.3) } };
  m.onBeforeCompile = (s) => {
    air.share(s);
    Object.assign(s.uniforms, own);
    s.vertexShader = 'varying vec3 vWorld; varying vec3 vNw; varying vec2 vAt; varying vec3 vMade;\n' + s.vertexShader
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n  vNw = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz); vAt = uv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vMade = position;');
    s.fragmentShader = AIR + GROUND + 'uniform sampler2D tFigure; uniform sampler2D tWound; uniform float uWoundHot; uniform vec4 uWound; uniform float uWoundK; uniform vec3 uWoundMend; uniform float uStruck; uniform vec4 uFist; uniform vec4 uFistB; uniform float uFistR; uniform vec4 uHead; uniform float uHot; uniform float uOpen; uniform vec4 uDust; uniform vec4 uMark; uniform vec3 uMarkN; uniform vec3 uMarkCol; uniform float uMarkSides; uniform float uMarkOn; varying vec3 vWorld; varying vec3 vNw; varying vec2 vAt; varying vec3 vMade;\n' + s.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = directionalLights[0].direction;')
      .replace('#include <opaque_fragment>', /* glsl */ `
  // (his end: above a height, ragged, he is gone to dust. uDust: that height, how ragged (m), whether)
  float dE = -9.0;
  if (uDust.z > 0.0) { dE = (vWorld.y - uDust.x) / uDust.y + (aNoise3(vWorld * 0.5) * 0.6 + aNoise3(vWorld * 2.1) * 0.4 - 0.5) * 2.0; if (dE > 0.0) discard; }
  vec3 fN = normalize(vNw), fA = texture2D(tFigure, vAt).rgb, fV = normalize(cameraPosition - vWorld);
  // (where his picture is orange he is molten: how much)
  // (how much: his seams are wider as he comes to his end, uOpen, the rock beside each going molten too)
  float fLava = smoothstep(0.1 - 0.085 * uOpen, 0.38 - 0.2 * uOpen, fA.r - fA.b * 1.6);
  // the rock: cooled, nearly black, lit as the meadow is, with a light along its edges
  vec3 fR = fA * (1.0 - fLava) * vec3(1.5, 1.22, 1.0) + vec3(0.016, 0.011, 0.008);
  float fL = smoothstep(-0.1, 0.55, dot(fN, uSun)) * outgoingLight.g;
  // (he takes less of the sky's blue than the meadow's things do: black rock, not slate)
  vec3 fC = fR * (uSunCol * fL + mix(uSkyCol, vec3(dot(uSkyCol, vec3(0.333))) * vec3(1.12, 0.98, 0.86), 0.7) * (0.42 + 0.58 * (0.35 + 0.65 * (fN.y * 0.5 + 0.5))));
  fC += fR * uSunCol * pow(1.0 - abs(dot(fN, fV)), 3.0) * 0.4 * outgoingLight.g;
  // (and by his own sun, from above: strongest on his shoulders and chest, gone by his knees)
  vec3 fH = uHead.xyz - vWorld; float fHd = length(fH);
  fC += fR * vec3(3.2, 1.9, 0.7) * max(dot(fN, fH / fHd), 0.0) * exp(-fHd / (uHead.w * 3.2)) * 2.2;
  // (the rock right by a seam is warmed by it)
  fC += vec3(0.5, 0.16, 0.02) * smoothstep(0.0, 0.1, fA.r - fA.b * 1.6) * (1.0 - fLava) * uHot;
  // the molten rock: it crawls, and beats slowly from his chest outward; hotter where his picture is yellower
  float fT = uNow * 0.16, fF = aNoise3(vWorld * 0.42 + vec3(0.0, -fT * 2.0, fT)) * 0.6 + aNoise3(vWorld * 1.3 + vec3(fT, -fT * 3.0, 0.0)) * 0.4;
  float fBeat = 0.5 + 0.5 * sin(uNow * 1.1 - fHd * 0.22);
  float fHeat = fA.g * 1.05 + 0.16 + (fF - 0.5) * 0.7 + 0.14 * fBeat + 0.25 * (uHot - 1.0) + 0.4 * uOpen;
  vec3 fM = mix(vec3(0.84, 0.17, 0.01), vec3(1.0, 0.38, 0.03), smoothstep(0.15, 0.4, fHeat));
  fM = mix(fM, vec3(1.0, 0.56, 0.06), smoothstep(0.38, 0.56, fHeat));
  fM = mix(fM, vec3(1.0, 0.78, 0.18), smoothstep(0.58, 0.78, fHeat));
  fM = mix(fM, vec3(1.0, 0.95, 0.6), smoothstep(0.82, 1.02, fHeat));
  fC = mix(fC, fM * (1.4 + 0.3 * fBeat) * uHot, fLava);
  // (what has been cut into him: a molten crack, after Geometry painter's, there at once. The picture it was painted
  //  in says how far inside the crack's edge this skin is, and when it was cut.
  //  It has depth: the eye's line is followed down into it, so its fire lies below his skin, the wall on the far
  //  side is seen and the near one is hidden, more the more from the side it is looked at; the wall is dark at the lip
  //  and lit by the fire lower down; and the rock beside it stands up a little, lit on the side turned to the sun.
  //  He mends: each place in its own time, in patches, the rock growing back in from the edges unevenly, the fire
  //  cooling as it is closed in; a burnt seam is left a while, and then that is gone too)
  vec4 wD = texture2D(tWound, vAt);
  float wSpan = uWound.x + uWound.y;
  vec3 wP1 = dFdx(vWorld), wP2 = dFdy(vWorld); vec2 wDd = vec2(dFdx(wD.r), dFdy(wD.r)) * wSpan;
  if (wD.r > 0.004) {
    float wK = uWoundK, wChip = aNoise3(vMade * 70.0), wGrain = aNoise3(vMade * 210.0);
    float wAge = max(uWound.w - wD.b, 0.0);
    float wPatch = smoothstep(0.3, 0.7, aNoise3(vMade * 5.5 + 3.1) * 0.7 + wGrain * 0.3);
    float wMend = max(wAge - (uWoundMend.x + uWoundMend.y * wPatch), 0.0);
    float wIn = wD.r * wSpan - uWound.x - wMend * uWoundMend.z * wK * (0.55 + 0.9 * wChip) + ((wChip - 0.5) * 0.04 + (wGrain - 0.5) * 0.02) * wK;
    if (wIn > -uWound.x) {
      // (which way, along his skin, the crack's middle lies: from how the picture changes across the screen)
      vec3 wNg = normalize(cross(wP1, wP2)), wQ2 = cross(wP2, wNg), wQ1 = cross(wNg, wP1);
      float wDet = dot(wP1, wQ2);
      vec3 wTo = (wQ2 * wDd.x + wQ1 * wDd.y) / (abs(wDet) > 1e-12 ? wDet : 1e-12);
      float wToL = length(wTo); wTo = wToL > 1e-3 ? wTo / wToL : vec3(0.0);
      // (the place on the crack's floor under the eye's line: how far inside the edge that is)
      vec3 wVt = fV - fN * dot(fN, fV);
      float wInF = wIn - dot(wVt, wTo) * 0.24 * wK / max(dot(fN, fV), 0.3) - 0.05 * wK;
      float wFront = (1.0 - smoothstep(0.0, 0.14, wAge)) * 1.6;
      float wAlong = dot(vMade, vec3(0.37, 0.8, 0.47)) * 10.5;
      float wPulse = sin(wAlong * 1.75 - uNow * 2.6), wFlick = 0.94 + 0.08 * sin(uNow * 9.0 + wAlong * 10.2);
      float wCen = smoothstep(0.0, 0.1 * wK, wInF);
      float wHeat = (wCen * (0.72 + 0.28 * wPulse) * wFlick * 2.5 * (0.75 + 0.25 * uWoundHot) + 1.1 * wCen * exp(-wAge * 1.3)) * (1.0 - 0.6 * smoothstep(0.0, 1.1, wMend)) + wFront;
      vec3 wC = mix(vec3(0.02, 0.004, 0.002), vec3(1.1, 0.1, 0.01), smoothstep(0.0, 0.55, wHeat));
      wC = mix(wC, vec3(2.2, 0.72, 0.08), smoothstep(0.55, 1.15, wHeat));
      wC = mix(wC, vec3(3.0, 2.5, 1.7), smoothstep(1.15, 2.1, wHeat));
      float wDown = clamp(wIn / max(wIn - wInF, 1e-4), 0.0, 1.0);
      vec3 wWall = mix(vec3(0.035, 0.014, 0.01), vec3(1.25, 0.3, 0.03) * (0.75 + 0.25 * wPulse), wDown * wDown * wDown);
      vec3 wHole = mix(wWall, wC, smoothstep(-0.012 * wK, 0.012 * wK, wInF));
      float wEdge = smoothstep(-0.012 * wK, 0.012 * wK, wIn);
      float wLip = smoothstep(-0.26 * wK, -0.03 * wK, wIn) * (1.0 - wEdge);
      float wLit = dot(normalize(fN - wTo * 0.9 * wLip), uSun) - dot(fN, uSun);
      fC *= (1.0 - wLip * (0.45 + 0.35 * step(0.5, wChip))) * clamp(1.0 + wLit * 1.4, 0.4, 1.8);
      fC += fR * uSunCol * max(wLit, 0.0) * 0.6 * wLip;
      float wFall = pow(clamp(1.0 + wIn / (0.5 * wK), 0.0, 1.0), 1.6) * (1.0 - wEdge);
      fC += vec3(1.5, 0.38, 0.05) * wFall * (0.78 + 0.22 * wPulse) * 0.9 * uWoundHot * (0.6 + 0.4 * step(wChip, 0.5)) * (1.0 - 0.7 * smoothstep(0.0, 1.4, wMend));
      fC = mix(fC, wHole, wEdge);
    }
  }
  // (what is aimed at him is written on him: the spell's own circle, as the ground is given it, laid on his skin from
  //  the side it is aimed from; and he is a little darker under it, so that it is read on his fire too)
  if (uMarkOn > 0.0) {
    vec3 kP = vWorld - uMark.xyz, kT = normalize(cross(abs(uMarkN.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), uMarkN)), kB = cross(uMarkN, kT);
    vec2 kQ = vec2(dot(kP, kT), dot(kP, kB)) / uMark.w;
    float kR = length(kQ);
    if (kR < 1.0) {
      float kF = smoothstep(-0.15, 0.3, dot(fN, uMarkN)) * (1.0 - smoothstep(uMark.w * 0.8, uMark.w * 1.5, abs(dot(kP, uMarkN))));
      float kI = min(sigil(kQ, uMarkSides, uNow * 0.45, 1.0, 0.014), 1.6);
      fC *= 1.0 - 0.5 * min(1.0, uMarkOn) * kF * (1.0 - smoothstep(0.85, 1.0, kR));
      fC += uMarkCol * kI * kF * uMarkOn;
    }
  }
  // (the fist he is about to bring down: it heats, his rock there going through orange to white-gold, most at the fist itself)
  if (uFist.w > 0.0) {
    float hK = max(uFist.w * (1.0 - smoothstep(0.12, 1.0, length(vWorld - uFist.xyz) / uFistR)), uFistB.w * (1.0 - smoothstep(0.12, 1.0, length(vWorld - uFistB.xyz) / uFistR))), hN = 0.5 + 1.0 * fF;
    vec3 hRock = mix(vec3(0.85, 0.13, 0.015), vec3(2.3, 0.95, 0.14), smoothstep(0.3, 1.0, hK * hN));
    vec3 hCrack = mix(vec3(1.9, 0.75, 0.08), vec3(2.8, 2.1, 0.9), smoothstep(0.15, 0.85, hK));
    fC = mix(fC, mix(hRock, hCrack, clamp(fLava, 0.0, 1.0)), smoothstep(0.0, 0.65, hK * hN));
  }
  // (what is about to go is ash, and its very edge his gold, lit once more)
  if (uDust.z > 0.0) { fC = mix(fC, vec3(0.3, 0.28, 0.26) * (0.25 + 0.75 * fL), 0.75 * smoothstep(-1.5, -0.45, dE)); float dG = smoothstep(-0.42, 0.0, dE); fC = mix(fC, vec3(2.6, 1.45, 0.4), dG * dG); }
  fC = mix(fC, vec3(1.0, 0.95, 0.9), uStruck);
  // (his fire is seen through the air a little less thinned than his rock is)
  gl_FragColor = vec4(mix(air(fC, vWorld), fC, 0.35 * fLava), 1.0);`);
  };
  m.customProgramCacheKey = () => 'titan';
  m.own = own;
  return m;
}

/**
 * What is cut into him: a molten crack. The look is Geometry painter's molten fissures (patch.gg/patch/geometry-painter;
 * the painting is GeometryPainterThreeJS by mohamedachrefelouafi, MIT): a crack that comes to a needle at each end, its
 * width never even, lightning-like branches off it to either side that taper and run cooler, heat in waves. There it
 * is ribbons of geometry laid on a still thing; here it is in his own skin, because he moves.
 * In metres, for him at 19 m (all of it goes by his height): `wide` half the crack's width; `needle` how long each end
 * takes to come to a point; `cell` how far apart branches may start, and `reach` their length, least and most; `out`
 * and `inn` how far outside and inside the crack's edge the picture knows about. He mends: `hold` how long a cut is
 * left as it was (s), `spread` how much longer the last patches of it are (s), `mend` how fast the rock grows back in
 * from its edges once a place has begun (m/s). `size`: how many points across the picture is.
 */
const WOUND = { wide: 0.16, needle: 0.72, cell: 0.55, reach: [0.45, 1.15], out: 0.55, inn: 0.15, hold: 2, spread: 1.5, mend: 0.3, size: 2048 };
/**
 * A cut is not asked of him every frame, however many he bears: it is painted once, as it lands, into a picture laid
 * out as his own picture is (every bit of his skin has its own place there, and no other has it), and his skin reads
 * that picture as it reads his own. It is painted from where his skin is in the world at that moment, joints turned
 * as they are: so it lies exactly where the blade went, and goes with his skin from then on. Red is how far inside a
 * crack's edge (or outside it) each point of skin is, of all the cracks there are; blue is when it was cut. His
 * mending is not painted: his skin works it out from when, each place in its own time.
 * `warm` is to be called once as the game loads: the first time anything is painted is slow (the brushes are made
 * ready by the first thing they draw), and that must not be the first cut.
 */
function makeWounds(body, own, tall) {
  let skin = null; body.traverse((o) => { if (o.isSkinnedMesh && !skin) skin = o; });
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; own.tWound.value = none;
  const U = { uEye: { value: V() }, uN: { value: V() }, uE1: { value: V() }, uE2: { value: V() }, uSpan: { value: new THREE.Vector4() }, uCrack: { value: new THREE.Vector4() }, uBand: { value: new THREE.Vector4() }, uReach: { value: new THREE.Vector2() }, uBorn: { value: 0 } };
  // (drawn twice: his skin, and the edges of every piece of it, so that no seam of the picture is left unpainted)
  const brush = (wireframe) => new THREE.ShaderMaterial({
    uniforms: U, wireframe, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vW; varying vec3 vN;
void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uEye; uniform vec3 uN; uniform vec3 uE1; uniform vec3 uE2;
// (the stroke: the angles it runs between, about the eye that made it; how far it reaches)
uniform vec4 uSpan;
// (the crack: half its width, how long its ends take to come to a point, how far apart branches start; and its own chance)
uniform vec4 uCrack;
// (how far outside and inside its edge is kept; his size, 1 at 19 m)
uniform vec4 uBand;
uniform vec2 uReach;
// (when it is cut, by his own clock)
uniform float uBorn;
varying vec3 vW; varying vec3 vN;
float h1(float n) { return fract(sin(n * 127.1 + uCrack.w * 311.7) * 43758.5453); }
float vn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  // (how far off the cut's sheet this skin is; and where along the stroke, as an angle about the eye that made it)
  vec3 q = vW - uEye; float away = dot(q, uN);
  vec3 sv = q - uN * away; float far = length(sv);
  vec3 nn = normalize(vN);
  // (only the side of him that faces the eye is cut; and the crack comes to nothing where his skin turns from it)
  float face = smoothstep(-0.35, 0.1, dot(nn, -normalize(q)));
  if (far > uSpan.z || face <= 0.0) discard;
  float ang = atan(dot(sv, uE2), dot(sv, uE1));
  // (as wide on his skin wherever it lies: where his skin runs nearly along the sheet, the sheet stays near it a long way)
  float lie = max(0.3, sqrt(max(0.0, 1.0 - pow(dot(nn, uN), 2.0))));
  float k = uBand.z, d = away / lie, s = (ang - uSpan.x) * far, total = (uSpan.y - uSpan.x) * far;
  // the crack itself: its width wanders, and each end of the stroke is a needle
  float W = uCrack.x, over = max(max(-s, s - total), 0.0);
  float sd = W * (0.6 + 0.85 * vn(s / (0.33 * k))) * pow(clamp(min(s, total - s) / uCrack.y, 0.0, 1.0), 0.65) - length(vec2(d, over));
  // its branches: each leaves it forward and to one side (the sides take turns), bends as it goes, and tapers to a point
  float cell = floor(s / uCrack.z);
  for (int j = -3; j <= 3; j++) {
    float i = cell + float(j);
    float r1 = h1(i * 5.0 + 1.0), r2 = h1(i * 5.0 + 2.0), r3 = h1(i * 5.0 + 3.0), r4 = h1(i * 5.0 + 4.0), r5 = h1(i * 5.0 + 5.0);
    float s0 = (i + 0.2 + 0.6 * r2) * uCrack.z;
    if (r1 > 0.5 || s0 < uCrack.y * 0.5 || s0 > total - uCrack.y * 0.5) continue;
    float a = 0.55 + 0.7 * r3, len = mix(uReach.x, uReach.y, r4), sgn = mod(i, 2.0) < 1.0 ? 1.0 : -1.0;
    vec2 dir = vec2(cos(a), sgn * sin(a)), p = vec2(s - s0, d);
    float al = dot(p, dir), t = clamp(al, 0.0, len);
    float e = dot(p, vec2(-dir.y, dir.x)) - (r5 - 0.5) * 0.375 / k * t * t;
    sd = max(sd, W * 0.62 * (0.7 + 0.6 * vn(s0 * 3.1 + t / (0.3 * k))) * pow(1.0 - t / len, 0.7) - length(vec2(e, al - t)));
  }
  sd -= (1.0 - face) * uBand.x * 1.2;
  if (sd <= -uBand.x) discard;
  gl_FragColor = vec4(clamp((sd + uBand.x) / (uBand.x + uBand.y), 0.0, 1.0), 0.0, uBorn, 1.0);
}`,
  });
  const paint = brush(false), seams = brush(true);
  const eye = new THREE.Camera(), was = new THREE.Color();
  // (clock: his own, begun again whenever he bears nothing; last: when he was last cut, by it)
  let target = null, gl = null, timed = true, clock = 0, count = 0, last = -99;
  /** (the picture is drawn into, and the game's own drawing is left as it was) */
  const into = (fn) => {
    const t0 = gl.getRenderTarget(), auto = gl.autoClear;
    gl.autoClear = false; gl.setRenderTarget(target);
    try { fn(); } finally { gl.setRenderTarget(t0); gl.autoClear = auto; }
    own.tWound.value = target.texture;
  };
  const draw = (material) => { const m0 = skin.material; skin.material = material; try { gl.render(skin, eye); } finally { skin.material = m0; } };
  const blank = () => into(() => { const a = gl.getClearAlpha(); gl.getClearColor(was); gl.setClearColor(0x000000, 0); gl.clear(true, false, false); gl.setClearColor(was, a); });
  const sheet = (c, reach) => {
    const k = tall() / 19;
    U.uEye.value.copy(c.eye); U.uN.value.copy(c.n); U.uE1.value.copy(c.e1); U.uE2.value.copy(c.e2);
    U.uSpan.value.set(Math.min(0, c.theta), Math.max(0, c.theta), reach, 0);
    U.uCrack.value.set(WOUND.wide * k, WOUND.needle * k, WOUND.cell * k, Math.random());
    U.uBand.value.set(WOUND.out * k, WOUND.inn * k, k, 0); U.uReach.value.set(WOUND.reach[0] * k, WOUND.reach[1] * k);
    own.uWound.value.set(WOUND.out * k, WOUND.inn * k, 0, clock); own.uWoundK.value = k;
    // (without a picture that can keep a time, he does not mend: his cracks are wiped when he has been left alone a while)
    own.uWoundMend.value.set(timed ? WOUND.hold : 1e6, WOUND.spread, WOUND.mend);
  };
  const ready = (renderer) => {
    if (target || !skin || !renderer) return Boolean(target);
    gl = renderer;
    timed = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    target = new THREE.WebGLRenderTarget(WOUND.size, WOUND.size, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: timed ? THREE.HalfFloatType : THREE.UnsignedByteType });
    return true;
  };
  /** How long after his last cut nothing of it is left (s). */
  const gone = () => WOUND.hold + WOUND.spread + (WOUND.out + WOUND.inn) / (WOUND.mend * 0.55) + 1;
  return {
    /** As the game loads: the picture is made, and both brushes draw once, at nothing. */
    warm(renderer) {
      if (!ready(renderer)) return;
      body.updateMatrixWorld(true);
      sheet({ eye: V(), n: V().set(0, 1, 0), e1: V().set(1, 0, 0), e2: V().set(0, 0, 1), theta: 1 }, 0);
      blank(); into(() => { draw(paint); draw(seams); });
    },
    /** A cut lands: its sheet (from `eye`, across `n`, from `e1` round toward `e2` by `theta`, so far) is painted where it meets his skin as he stands. */
    cut(renderer, c) {
      if (!ready(renderer)) return;
      body.updateMatrixWorld(true);
      sheet(c, c.reach); U.uBorn.value = timed ? clock : 0;
      into(() => { draw(paint); draw(seams); });
      count++; last = clock;
    },
    /** He is whole again: none of them is left. */
    heal() { if (!target || !count) return; blank(); clock = 0; count = 0; last = -99; },
    /** How hot they burn (1 as they are cut; more as he is worn down). */
    set hot(v) { own.uWoundHot.value = v; }, get hot() { return own.uWoundHot.value; },
    /** How many he bears; his clock (s); how long since the last. */
    get count() { return count; }, get clock() { return clock; }, get since() { return clock - last; }, get target() { return target; }, tune: WOUND,
    update(dt) {
      clock += dt; own.uWound.value.w = clock;
      own.uWoundMend.value.set(timed ? WOUND.hold : 1e6, WOUND.spread, WOUND.mend);
      if (count && clock - last > gone()) this.heal();
    },
  };
}

/** Loads him and stands him in the world. Without public/boss/titan.glb there is no titan: the promise fails, and the game goes on. */
export async function loadTitan({ air, world, scene, url = './boss/titan.glb', tall: asked = TALL }) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const figure = gltf.scene;
  let map = null;
  figure.traverse((o) => { if (o.isMesh && o.material.map) map = o.material.map; });
  if (map) map.anisotropy = 4;
  const material = molten(air, map), own = material.own;
  figure.traverse((o) => { if (o.isMesh) { o.material = material; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  // (how tall he was made, feet to the rim of his neck: by his skin, as he was made)
  figure.updateMatrixWorld(true);
  const made = new THREE.Box3().setFromObject(figure), madeTall = made.max.y - made.min.y;
  let tall = TALL, scale = tall / madeTall;
  const body = new THREE.Group();
  figure.position.y = -made.min.y; body.add(figure); body.scale.setScalar(scale); scene.add(body);
  const wounds = makeWounds(body, own, () => tall);

  // ---- his joints: each turned from how it was made, about a line fixed in him (x his left, y up, z the way he faces) ----
  const bones = {};
  figure.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const rest = {}, frame = {}, q = new THREE.Quaternion(), r = new THREE.Quaternion(), q0 = V();
  for (const [name, b] of Object.entries(bones)) { rest[name] = b.quaternion.clone(); frame[name] = b.parent.getWorldQuaternion(new THREE.Quaternion()); }
  const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  /** Turns a joint by so many degrees about each of those lines, from how it was made (z, then x, then y). */
  const turn = (name, x = 0, y = 0, z = 0) => {
    const b = bones[name]; if (!b) return;
    r.setFromAxisAngle(AX.y, y * RAD).multiply(q.setFromAxisAngle(AX.x, x * RAD)).multiply(q.setFromAxisAngle(AX.z, z * RAD));
    // (the turn is said in his own frame: brought into the joint's parent's, as that parent was made)
    b.quaternion.copy(frame[name]).invert().multiply(r).multiply(frame[name]).multiply(rest[name]);
  };

  // ---- his head: the sun, in the bowl of his neck ----
  const sun = makeSun(air);
  for (const m of [sun.ball, sun.crown, sun.halo]) { m.frustumCulled = false; scene.add(m); }
  sun.crown.renderOrder = 8; sun.halo.renderOrder = 6;
  sun.crown.material.uniforms.uOn.value = 1; sun.crown.material.uniforms.uSeed.value = 3.7;
  // (the fire round his head's sun stops at its tips: no flecks out in the air about it, which rode on him as he went)
  sun.crown.material.uniforms.uBare.value = 1;
  const head = V(), perch = V(), neck = bones.head ?? bones.neck_01, up = V(), chest = V(), shin = V();
  // (his sun is not always his: thrown, it is where whoever threw it says)
  let sunBy = null;
  // (nor always whole: drawn down into his hands it is two small ones, one over each palm, while his own is less)
  const palmSuns = [0, 1].map((i) => {
    const s = makeSun(air);
    for (const m of [s.ball, s.crown, s.halo]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
    s.crown.renderOrder = 8; s.halo.renderOrder = 6; s.crown.material.uniforms.uOn.value = 1; s.crown.material.uniforms.uSeed.value = 11.3 + 7.9 * i;
    return s;
  });
  const palms = [{ at: V(), r: 0 }, { at: V(), r: 0 }];
  let sunSize = 1, palmsBy = null;
  // (crushed, it is a black ball with its crown still burning round it)
  const blackBall = new THREE.Mesh(sun.ball.geometry, new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  blackBall.frustumCulled = false; blackBall.visible = false; scene.add(blackBall);
  let eclipse = false, sunGlow = 1;
  // (how far under the rim of his neck that joint is, as he was made: his sun is stood from the rim, not from the joint)
  body.updateMatrixWorld(true);
  const underK = (TALL - (neck.getWorldPosition(V()).y - body.position.y)) / TALL, neckMade = neck.getWorldQuaternion(new THREE.Quaternion()).invert();
  // (his sun is his head: it sits in the bowl of his neck and goes as that bowl's own skin goes, leaning as he leans.
  //  Stood from the joint under it, half his sun's height below, any turn of that joint swung it off his shoulders.)
  const perchJoint = V();
  const bowl = (() => {
    let mesh = null; figure.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
    const ji = mesh ? mesh.skeleton.bones.indexOf(neck) : -1;
    if (ji < 0) return null;
    // (points round the bowl: the highest of his skin in each of 24 slices about that joint, as he was made)
    const P = mesh.geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(P), H = box.max.y - box.min.y;
    const j = V().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[ji]).invert());
    const N = 24, best = new Array(N).fill(-1), top = new Array(N).fill(-Infinity);
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i); if (y < box.min.y + 0.8 * H) continue;
      const dx = P.getX(i) - j.x, dz = P.getZ(i) - j.z, r = Math.hypot(dx, dz);
      if (r < 0.04 * H || r > 0.11 * H) continue;
      const k = Math.min(N - 1, Math.floor(((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * N));
      if (y > top[k]) { top[k] = y; best[k] = i; }
    }
    const picks = []; let sumF = 0, sumS = 0;
    best.forEach((i, k) => { if (i < 0) return; const a = ((k + 0.5) / N) * 2 * Math.PI - Math.PI, p = { i, f: Math.cos(a), s: Math.sin(a) }; picks.push(p); sumF += p.f; sumS += p.s; });
    if (picks.length < 12) return null;
    // (where the bowl is and how it is turned: the middle of those points, the way from its back to its front, from its right to its left)
    const c = V(), f = V(), sd = V(), n = V(), p = V(), m4 = new THREE.Matrix4(), Q = new THREE.Quaternion();
    const frame = () => {
      c.set(0, 0, 0); f.set(0, 0, 0); sd.set(0, 0, 0);
      for (const k of picks) { mesh.getVertexPosition(k.i, p).applyMatrix4(mesh.matrixWorld); c.add(p); f.addScaledVector(p, k.f); sd.addScaledVector(p, k.s); }
      c.multiplyScalar(1 / picks.length); f.addScaledVector(c, -sumF).normalize(); sd.addScaledVector(c, -sumS);
      n.crossVectors(f, sd).normalize(); sd.crossVectors(n, f);
      Q.setFromRotationMatrix(m4.makeBasis(sd, n, f));
    };
    // (as he was made, his sun stood over that joint from the rim of the bowl: that place and that way up, kept in the bowl's own frame)
    frame();
    const inv = Q.clone().invert(), k0 = body.scale.x;
    const off = neck.getWorldPosition(V()).add(V().set(0, underK * TALL, 0)).sub(c).applyQuaternion(inv).multiplyScalar(1 / k0), axis = V().set(0, 1, 0).applyQuaternion(inv);
    return {
      points: picks.length,
      /** Puts his sun's middle in `at` (so far over the rim) and the way up from the bowl in `way`. */
      seat(at, way, over) { frame(); way.copy(axis).applyQuaternion(Q); at.copy(off).multiplyScalar(body.scale.x).applyQuaternion(Q).add(c).addScaledVector(way, over); },
    };
  })();
  /** His sun's light on the place (spells.js sets the lamp from it). */
  const light = { x: 0, y: -999, z: 0, r: 75, c: [2.7, 1.9, 0.85], power: 0 };

  const at = { x: 0, z: 0, yaw: 0 };
  let now = 0, mover = null, watch = true, turnRate = TURN, aside = 0;
  const pose = () => {
    const br = Math.sin(now * 0.9), br2 = Math.sin(now * 0.9 - 0.9);
    turn('spine_01', REST.lean * 0.5 + REST.breath * 0.4 * br, 0, 0);
    turn('spine_02', REST.lean * 0.3 + REST.breath * 0.6 * br, 0, 0);
    turn('spine_03', REST.lean * 0.2 + REST.breath * br2, 0, 0);
    turn('clavicle_l', 0, 0, 2.2 * br2); turn('clavicle_r', 0, 0, -2.2 * br2);
    turn('upperarm_l', 4 + 1.5 * br2, 0, -REST.arms - 1.2 * br); turn('upperarm_r', 4 + 1.5 * br2, 0, REST.arms + 1.2 * br);
    turn('lowerarm_l', -REST.elbows - 2 * br2, 0, 0); turn('lowerarm_r', -REST.elbows - 2 * br2, 0, 0);
  };
  // ---- risen (his last): he leaves the ground, his arms spread and his chest and neck thrown back to his star ----
  // Each limb is given the way it goes, in his own frame (x his left, y up, z before him), and how far it is turned
  // about itself (degrees); his back and neck, how far they are bent back. Laid over whatever moves him, by `risen`.
  const RISE = [
    ['thigh_l', 'calf_l', [0.05, -1, 0.05], 0], ['calf_l', 'foot_l', [0.03, -1, -0.12], 0], ['foot_l', 'ball_l', [0.02, -0.93, 0.36], 0],
    ['thigh_r', 'calf_r', [-0.07, -0.88, 0.47], 0], ['calf_r', 'foot_r', [-0.03, -0.8, -0.6], 0], ['foot_r', 'ball_r', [0, -0.97, 0.24], 0],
    ['clavicle_l', 'upperarm_l', [0.95, 0.08, -0.3], 0], ['upperarm_l', 'lowerarm_l', [0.82, -0.5, -0.28], RISE_TWIST[0]], ['lowerarm_l', 'hand_l', [0.9, -0.3, 0.3], RISE_TWIST[1]], ['hand_l', 'middle_01_l', [0.85, 0.1, 0.5], 0],
    ['clavicle_r', 'upperarm_r', [-0.95, 0.08, -0.3], 0], ['upperarm_r', 'lowerarm_r', [-0.82, -0.5, -0.28], -RISE_TWIST[0]], ['lowerarm_r', 'hand_r', [-0.9, -0.3, 0.3], -RISE_TWIST[1]], ['hand_r', 'middle_01_r', [-0.85, 0.1, 0.5], 0],
  ].filter((a) => bones[a[0]] && bones[a[1]]);
  const BACK = [['pelvis', 4], ['spine_01', -8], ['spine_02', -11], ['spine_03', -15], ['neck_01', -24]].filter((a) => bones[a[0]]);
  // ---- weighed on (the Gaze, over him): bent under it. His back and neck are bowed forward, his shoulders dropped,
  // his elbows out and his fists before him, his knees bent and his feet wide; and he shakes. Each limb also says how
  // far it gives (its last number): his legs and arms only partly, so that what he is doing is still seen. ----
  const HUNCH = [
    ['thigh_l', 'calf_l', [0.16, -0.86, 0.45], 0, 0.6], ['calf_l', 'foot_l', [0.05, -0.85, -0.5], 0, 0.6], ['foot_l', 'ball_l', [0.05, -0.61, 0.79], 0, 0.6],
    ['thigh_r', 'calf_r', [-0.16, -0.86, 0.45], 0, 0.6], ['calf_r', 'foot_r', [-0.05, -0.85, -0.5], 0, 0.6], ['foot_r', 'ball_r', [-0.05, -0.61, 0.79], 0, 0.6],
    ['clavicle_l', 'upperarm_l', [0.95, -0.22, 0.25], 0, 0.85], ['upperarm_l', 'lowerarm_l', [0.5, -0.8, 0.1], 0, 0.75], ['lowerarm_l', 'hand_l', [-0.1, -0.45, 0.88], 0, 0.75], ['hand_l', 'middle_01_l', [0, -0.3, 0.95], 0, 0.75],
    ['clavicle_r', 'upperarm_r', [-0.95, -0.22, 0.25], 0, 0.85], ['upperarm_r', 'lowerarm_r', [-0.5, -0.8, 0.1], 0, 0.75], ['lowerarm_r', 'hand_r', [0.1, -0.45, 0.88], 0, 0.75], ['hand_r', 'middle_01_r', [0, -0.3, 0.95], 0, 0.75],
  ].filter((a) => bones[a[0]] && bones[a[1]]);
  const BOWED = [['pelvis', 9], ['spine_01', 14], ['spine_02', 16], ['spine_03', 15], ['neck_01', 24]].filter((a) => bones[a[0]]);
  const kept = [...new Set([...BACK, ...RISE, ...BOWED, ...HUNCH].map((a) => bones[a[0]]))].map((b) => ({ b, q: new THREE.Quaternion() }));
  const pelvis0 = bones.pelvis ? bones.pelvis.position.clone() : null, pelvisWas = V();
  const cq = new THREE.Quaternion(), tq = new THREE.Quaternion(), pw = new THREE.Quaternion(), dq = new THREE.Quaternion(), v1 = V(), v2 = V(), v3 = V();
  let risen = 0, lift = 0, weighed = 0, raised = false;
  const unrise = () => { if (!raised) return; raised = false; for (const k of kept) k.b.quaternion.copy(k.q); if (pelvis0) bones.pelvis.position.copy(pelvisWas); };
  const keep = () => { raised = true; for (const o of kept) o.q.copy(o.b.quaternion); if (pelvis0) pelvisWas.copy(bones.pelvis.position); };
  /** Lays a pose over him by `k`: `back` (joints bent so far, degrees), then `limbs` (each the way it goes). `sway`, `shake`: degrees added to his chest. */
  const lay = (back, limbs, k, sway, level) => {
    if (pelvis0 && level) bones.pelvis.position.lerp(pelvis0, k);
    for (const [name, deg] of back) { const b = bones[name]; cq.copy(b.quaternion); turn(name, deg + (name === 'spine_03' ? sway : 0), 0, 0); tq.copy(b.quaternion); b.quaternion.copy(cq).slerp(tq, k); }
    for (const [name, child, dir, twist, give = 1] of limbs) {
      const b = bones[name]; cq.copy(b.quaternion); b.quaternion.copy(rest[name]);
      b.getWorldPosition(v1); bones[child].getWorldPosition(v2).sub(v1).normalize();
      v3.set(dir[0], dir[1] + (level && name.startsWith('upperarm') ? 0.033 * sway : 0), dir[2]).normalize().applyQuaternion(body.quaternion);
      dq.setFromUnitVectors(v2, v3); if (twist) dq.premultiply(tq.setFromAxisAngle(v3, twist * RAD));
      b.parent.getWorldQuaternion(pw);
      tq.copy(pw).invert().multiply(dq).multiply(pw).multiply(rest[name]);
      b.quaternion.copy(cq).slerp(tq, k * give);
    }
  };
  const posed = () => {
    const w = weighed * (1 - risen);
    if (w <= 0.001 && risen <= 0.001) return;
    keep();
    if (w > 0.001) lay(BOWED, HUNCH, w, 1.3 * Math.sin(now * 37) + 0.8 * Math.sin(now * 23.3), false);
    if (risen > 0.001) lay(BACK, RISE, risen, 1.5 * Math.sin(now * 1.1), true);
  };
  const settle = (camera) => {
    body.position.set(at.x, world.ground(at.x, at.z) - 0.25 * tall / 26 + lift - 0.03 * tall * weighed * (1 - risen), at.z); body.rotation.y = at.yaw;
    body.updateMatrixWorld(true);
    neck.getWorldPosition(head); up.set(0, 1, 0).applyQuaternion(neck.getWorldQuaternion(q).multiply(neckMade));
    // (the sun stands in the bowl: a third of it below the rim)
    const sunR = SUN * tall;
    head.addScaledVector(up, underK * tall + sunR * PERCH); perchJoint.copy(head);
    if (bowl) bowl.seat(head, up, sunR * PERCH);
    perch.copy(head); if (sunBy) sunBy(head);
    const shown = sunR * sunSize, whole = sunSize > 0.02;
    own.uHead.value.set(head.x, head.y, head.z, Math.max(0.12 * sunR, shown));
    sun.ball.visible = whole && !eclipse; sun.crown.visible = whole; sun.halo.visible = false; blackBall.visible = whole && eclipse;
    blackBall.position.copy(head); blackBall.scale.setScalar(shown);
    sun.ball.position.copy(head); sun.ball.scale.setScalar(shown); sun.ball.rotation.y = now * 0.3; sun.ball.rotation.x = now * 0.11;
    if (camera) {
      sun.crown.position.copy(head); sun.crown.scale.setScalar(shown * 3); sun.crown.quaternion.copy(camera.quaternion);
      sun.halo.position.copy(head); sun.halo.scale.setScalar(shown * 6); sun.halo.quaternion.copy(camera.quaternion); sun.halo.material.uniforms.uOn.value = 0.5;
    }
    light.x = head.x; light.y = head.y; light.z = head.z; light.power = eclipse ? 0.3 : 1.15 * Math.min(2.4, Math.pow(Math.max(1, sunSize), 0.6)); light.r = (75 * tall / 26) * Math.sqrt(Math.max(1, sunSize)); light.power *= sunGlow;
    if (palmsBy) palmsBy(palms);
    let inHands = 0;
    for (let i = 0; i < 2; i++) {
      const h = palms[i], s = palmSuns[i], on = h.r > 0.01;
      s.ball.visible = on; s.crown.visible = on && Boolean(camera); s.halo.visible = false;
      if (!on) continue;
      inHands++;
      s.ball.position.copy(h.at); s.ball.scale.setScalar(h.r); s.ball.rotation.y = now * 0.4 + 2 * i; s.ball.rotation.x = now * 0.17;
      if (camera) {
        s.crown.position.copy(h.at); s.crown.scale.setScalar(h.r * 3); s.crown.quaternion.copy(camera.quaternion);
        s.halo.position.copy(h.at); s.halo.scale.setScalar(h.r * 6); s.halo.quaternion.copy(camera.quaternion); s.halo.material.uniforms.uOn.value = 0.5;
      }
    }
    // (its light is where most of it is: between his hands, by as much as has left his neck)
    if (inHands === 2) {
      const k = 1 - Math.min(1, sunSize);
      light.x += ((palms[0].at.x + palms[1].at.x) / 2 - light.x) * k; light.y += ((palms[0].at.y + palms[1].at.y) / 2 - light.y) * k; light.z += ((palms[0].at.z + palms[1].at.z) / 2 - light.z) * k;
    }
    // (what is thrown at him goes for his chest; what comes up out of the ground, for his shin)
    (bones.spine_03 ?? neck).getWorldPosition(chest); (bones.calf_l ?? neck).getWorldPosition(shin).add((bones.calf_r ?? neck).getWorldPosition(q0)).multiplyScalar(0.5);
  };
  if (asked !== TALL) { tall = Math.min(60, Math.max(2, asked)); scale = tall / madeTall; body.scale.setScalar(scale); }
  pose(); settle(null);

  return {
    body, bones, light, head, perch, chest, shin, figure, at,
    /** What is cut into him, and stays: `cut(renderer, sheet)`, `heal(renderer)`, `hot`. */
    wounds,
    /** (Where his sun stood before it was seated in the bowl: over the joint under it. For checking one against the other.) */
    perchJoint, bowlPoints: bowl?.points ?? 0,
    /** Where his sun is, when it is not in his neck: a function given its place there (`perch`), which it may move. */
    set sunBy(fn) { sunBy = fn; }, get sunBy() { return sunBy; },
    /** His sun is a black ball in its crown. */
    set eclipse(v) { eclipse = Boolean(v); }, get eclipse() { return eclipse; },
    /** Another colour for his sun (x, y, z) and how much of it (w; 0: its own): zenith.js `cast`. And how much more or less it lights the place. */
    get sunCast() { return sun.cast.value; }, set sunGlow(v) { sunGlow = v; }, get sunGlow() { return sunGlow; },
    /** How much of his sun is his sun (1 whole, 0 none; more than 1, swollen: it is drawn by that much). */
    set sunSize(v) { sunSize = Math.max(0, v); }, get sunSize() { return sunSize; },
    /** His last: how far he is in the pose he rises in (0 to 1, over whatever moves him), and how far off the ground he is (m). */
    set risen(v) { risen = Math.min(1, Math.max(0, v)); }, get risen() { return risen; }, set lift(v) { lift = Math.max(0, v); }, get lift() { return lift; },
    /** The Gaze over him: how far he is bent under it (0 to 1, over whatever moves him). */
    set weighed(v) { weighed = Math.min(1, Math.max(0, v)); }, get weighed() { return weighed; },
    /** The two small suns in his hands: a function given them (`at`, a place in the world; `r`, m: none at 0), each frame, once he is posed. */
    set palmsBy(fn) { palmsBy = fn; }, get palmsBy() { return palmsBy; }, palms,
    /** How hot his seams are (1 as he is; less, he is darker). */
    set hot(v) { own.uHot.value = v; }, get hot() { return own.uHot.value; },
    /** How far his seams have split open (0 to 1: his last third). */
    set open(v) { own.uOpen.value = Math.min(1, Math.max(0, v)); }, get open() { return own.uOpen.value; },
    /** His end: above this height (m, in the world) he is gone to dust, so raggedly (m); `on`: whether. And whether he throws a shadow. */
    dustTo(y, band, on) { own.uDust.value.set(y, Math.max(0.01, band), on ? 1 : 0, 0); },
    set shadow(v) { const on = Boolean(v); figure.traverse((o) => { if (o.isMesh && o.castShadow !== on) o.castShadow = on; }); },
    /** His sun's radius (m); its middle is `head`. */
    get sunRadius() { return SUN * tall; },
    /** How tall he stands, to the rim of his neck (m): it can be changed as he stands. */
    get tall() { return tall; }, set tall(v) { tall = Math.min(60, Math.max(2, v)); scale = tall / madeTall; body.scale.setScalar(scale); },
    /** A spell's circle on his skin: at a place on him, seen along `look` (the way whoever aims is looking), so wide (m), in a colour, so bright. */
    markAt(at, look, wide, colour, on = 1, sides = 7) { own.uMark.value.set(at.x, at.y, at.z, wide); own.uMarkN.value.copy(look).negate().normalize(); own.uMarkCol.value.set(colour[0], colour[1], colour[2]); own.uMarkOn.value = on; own.uMarkSides.value = sides; },
    markOff() { own.uMarkOn.value = 0; },
    /** He is reached by something: lit white for a moment, the more the harder (0 to 1). */
    /** The fist he is winding up, in the world, and how hot it is (0: none). */
    fistAt(p, k, other = null, k2 = 0) { own.uFist.value.set(p.x, p.y, p.z, Math.max(0, k)); if (other) own.uFistB.value.set(other.x, other.y, other.z, Math.max(0, k2)); else own.uFistB.value.w = 0; own.uFistR.value = 0.22 * tall; },
    strike(k = 0.5) { own.uStruck.value = Math.max(own.uStruck.value, Math.min(1, k)); },
    /** Runs `fn` with him as he was made (at rest, unturned, his own size, at the world's middle), for fitting moves to him. */
    fitted(fn) {
      for (const [name, b] of Object.entries(bones)) b.quaternion.copy(rest[name]);
      const p0 = body.position.clone(), y0 = body.rotation.y, s0 = body.scale.x;
      body.position.set(0, 0, 0); body.rotation.y = 0; body.scale.setScalar(1); body.updateMatrixWorld(true);
      try { return fn(); } finally { body.position.copy(p0); body.rotation.y = y0; body.scale.setScalar(s0); body.updateMatrixWorld(true); }
    },
    /** What moves him, if anything does (titan-moves.js): `update(dt)` poses him and says the ground he covered, [x, z] in his own metres and frame. */
    set mover(m) { mover = m; }, get mover() { return mover; },
    /** Whether he turns to whoever he is given to watch. */
    set watch(v) { watch = v; }, get watch() { return watch; },
    /** How fast he turns to them (radians a second). */
    set turn(v) { turnRate = v; }, get turn() { return turnRate; },
    /** He faces this much to one side of them (radians): so that a fist that lands off his middle lands on them. */
    set aside(v) { aside = v; }, get aside() { return aside; },
    /** Stands him at a place, facing a way. */
    place(x, z, yaw) { at.x = x; at.z = z; at.yaw = yaw; pose(); settle(null); },
    /** A frame: he breathes, and turns to watch `whom` (a place). */
    update(dt, camera, whom) {
      now += dt; unrise();
      own.uStruck.value = Math.max(0, own.uStruck.value - dt * 3.2);
      wounds.update(dt);
      if (whom && watch) {
        const want = Math.atan2(whom.x - at.x, whom.z - at.z) + aside;
        let d = want - at.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        at.yaw += Math.sign(d) * Math.min(Math.abs(d), turnRate * dt);
      }
      if (mover) {
        const [dx, dz] = mover.update(dt), k = body.scale.x, c = Math.cos(at.yaw), sn = Math.sin(at.yaw);
        at.x += (dx * c + dz * sn) * k; at.z += (-dx * sn + dz * c) * k;
      } else pose();
      posed();
      settle(camera);
    },
    get struck() { return own.uStruck.value; }, set struck(v) { own.uStruck.value = v; },
  };
}

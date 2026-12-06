// The painted things that are not grass: leaves, and solid things (trunks, rocks, standing stones).
//
// Leaves are touches of a brush ("dabs"): small marks that face the eye. One touch lays down several leaves at
// once. A crown is a few thousand touches about its boughs, and each knows which way out of the crown it faces:
// that, and not the flat mark's own facing, is what it is lit by, so a tree is shaded as the round thing it is.
//
// Solid things are painted the way a brush would do them: a few broad planes of colour with dark lines drawn
// between (cracks in bark, the joints of rock), each plane a little lighter on the edge it turns to the sun and
// darker on the other. There is no grain or speckle anywhere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AIR, CELLS, shadowed } from './air.js';

// A dab is four corners at one place; they are set out toward the eye here.
const DAB_VERTEX = /* glsl */ `
  vec3 transformed = partAt(part, offset);
  // (a touch out of the view, or of the sun's view for its shadow, by more than a bough can sway, is not worked out:
  // it is put off the page at once. How far out it may be: as far as a bough sways, and half the breadth of the touch
  // itself (the soft masses in a big crown are more than three metres from their middle to a corner), and as far as a
  // singularity or a whirlwind drags it, which they do after this)
  {
    vec4 dClip = projectionMatrix * viewMatrix * vec4(transformed, 1.0);
    float dReach = 3.0 + 1.42 * max(dabS.x, dabS.y) * (dabB.z > 1.5 ? 1.0 : uLeafGrow * modelMatrix[3][3]) + dabB.w * (1.5 * uHole.w + uTwist.w);
    if (abs(dClip.x) > dClip.w + dReach * projectionMatrix[0][0] || abs(dClip.y) > dClip.w + dReach * projectionMatrix[1][1]) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  }
  float dSeed = fract(dabB.y);
  // what has happened to its tree: as it burns its leaves go, the outermost first and not all together
  vec4 dTree = texture2D(tTrees, vec2((tree + 0.5) / 64.0, 0.5));
  float dOwn = clamp(dTree.r * 2.0 - dSeed, 0.0, 1.0), dGone = smoothstep(0.35, 1.0, dOwn);
  vTree = dTree;
  // (stripped by wind, or shaken off as it fell: each leaf goes in its own time)
  dGone = max(dGone, smoothstep(dSeed - 0.04, dSeed + 0.04, partStrip(part) * 1.08));
  // (each leaf catches in its own time: it chars and glows just before it goes)
  vTree.r = dOwn;
  vTree.b = dTree.b * smoothstep(0.0, 0.1, dOwn) * (1.0 - smoothstep(0.3, 0.6, dOwn));
  // the bough it is on moves in the wind, and it stirs on the bough
  float dGust = aNoise(offset.xz * 0.05 - uWind.xy * uNow * 0.85);
  transformed.xz += uWind.xy * uWind.z * dabB.w * (0.05 + 0.28 * dGust * dGust) * (0.6 + 0.4 * sin(uNow * 1.3 + offset.y * 0.7 + dSeed * 6.0));
  transformed.y += dabB.w * 0.03 * sin(uNow * 2.1 + dSeed * 40.0) * uWind.z;
  // a gust that has just struck its tree throws the boughs over and sets every leaf shaking
  transformed.xz += uGustDir * dTree.a * dabB.w * (0.55 + 0.3 * sin(uNow * 11.0 + dSeed * 30.0 + offset.y));
  transformed.y += dTree.a * dabB.w * 0.12 * sin(uNow * 17.0 + dSeed * 50.0);
  // a whirlwind: the boughs are dragged round it
  if (uTwist.w > 0.0) { vec2 tv = offset.xz - uTwist.xy; float tl = length(tv); transformed.xz += (vec2(-tv.y, tv.x) * 0.8 - tv * 0.5) / max(tl, 0.1) * uTwist.w * dabB.w * 0.9 * (1.0 - smoothstep(4.0, uTwist.z * 1.5, tl)); }
  // a singularity: every leaf strains toward it
  if (uHole.w > 0.0) { vec3 dh = uHole.xyz - offset; float dhl = length(dh); transformed += (dh / max(dhl, 0.1)) * uHole.w * dabB.w * 1.5 * (1.0 - smoothstep(10.0, 36.0, dhl)); }
`;
const DAB_PROJECT = /* glsl */ `
  // (the leaves stand where they stand, whatever their mesh: the last number of its matrix says how many times bigger each
  // touch of this patch is drawn, where fewer of them are)
  vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
  {
    float a = dabB.x + dabB.w * 0.16 * sin(uNow * 1.7 + dSeed * 30.0) * uWind.z + dTree.a * 0.7 * sin(uNow * 19.0 + dSeed * 70.0);
    // (a touch is laid on upright; if its part has been turned over, the touch is turned with it)
    vec2 dUp = (viewMatrix * vec4(partTurn(part, vec3(0.0, 1.0, 0.0)), 0.0)).xy;
    if (dot(dUp, dUp) > 1e-4) a += atan(-dUp.x, dUp.y);
    vec2 o = position.xy * dabS * (dabB.z > 1.5 ? 1.0 : uLeafGrow * modelMatrix[3][3]) * (1.0 - dGone);
    mvPosition.xy += vec2(cos(a) * o.x - sin(a) * o.y, sin(a) * o.x + cos(a) * o.y);
    vC = position.xy; vDab = dabB;
  }
  gl_Position = projectionMatrix * mvPosition;`;
// The shape of a touch. r: 0 at the middle of the nearest mark in it, 1 at that mark's edge. tone: how much paint
// was on the brush for that mark, -1 to 1.
const DAB_SHAPE = /* glsl */ `
  vec2 dP = vC; float dSeed = fract(vDab.y), dK = vDab.z, dR = 2.0, dTone = 0.0;
  // (a touch seen small, a dozen or so pixels across, is one ragged round mark: its leaves or needles one by one
  // would be lost in so few pixels, and working them out was most of what a crown cost the card)
  float dFar = max(fwidth(vC.x), fwidth(vC.y));
  if (dFar > 0.12 && dK < 1.5) {
    float ang = atan(dP.y, dP.x);
    dR = length(dP) / (dK < 0.5 ? 0.8 : 0.72) * (1.0 + 0.16 * sin(ang * 3.0 + dSeed * 40.0) + 0.1 * sin(ang * 7.0 + dSeed * 91.0));
    dTone = fract(dSeed * 7.31) * 2.0 - 1.0;
  } else if (dK < 0.5) {
    // leaves: four to seven of them, each pointed at both ends and a little bent
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      if (fi > 3.5 + dSeed * 3.5) break;
      vec3 h = fract(sin(vec3(fi * 12.9898 + dSeed * 91.7, fi * 78.233 + dSeed * 47.3, fi * 37.719 + dSeed * 13.1)) * 43758.5453);
      vec2 q = dP - (h.xy - 0.5) * 1.05;
      float a = (h.z - 0.5) * 1.9, ca = cos(a), sa = sin(a);
      q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
      float s = 0.3 + 0.16 * h.x, y = q.y / s;
      float r = abs(y) < 1.0 ? abs(q.x + 0.1 * s * sin(y * 2.5 + h.y * 9.0)) / (s * 0.5 * pow(1.0 - y * y, 0.7) + 0.004) : 2.0;
      if (r < dR) { dR = r; dTone = h.z * 2.0 - 1.0; }
    }
  } else if (dK < 1.5) {
    // a spray of needles: they fan from the twig, which runs up the middle
    for (int i = 0; i < 9; i++) {
      float fi = float(i), side = mod(fi, 2.0) * 2.0 - 1.0, at = -0.85 + fi * 0.2;
      vec2 h = fract(sin(vec2(fi * 12.9898 + dSeed * 91.7, fi * 78.233 + dSeed * 47.3)) * 43758.5453);
      vec2 from = vec2(0.0, at), dir = normalize(vec2(side * (0.75 + 0.3 * h.x), -0.55 - 0.3 * h.y));
      vec2 q = dP - from; float al = dot(q, dir), len = 0.62 + 0.25 * h.x;
      float r = (al > 0.0 && al < len) ? abs(dot(q, vec2(-dir.y, dir.x))) / (0.085 * (1.0 - al / len) + 0.02) : 2.0;
      if (r < dR) { dR = r; dTone = h.y * 2.0 - 1.0; }
    }
    dR = min(dR, abs(dP.x) / 0.05 + step(0.9, abs(dP.y)) * 2.0);
  } else {
    // a soft ragged mass
    float ang = atan(dP.y, dP.x);
    dR = length(dP) * (1.0 + 0.14 * sin(ang * 3.0 + dSeed * 40.0) + 0.08 * sin(ang * 5.0 + dSeed * 91.0));
  }`;

export function createPaint(air) {
  // (how many times bigger each leaf is drawn, where a machine is given fewer of them: quality.js)
  const leafGrow = { value: 1 };
  const DAB_PARS = 'uniform float uLeafGrow; attribute vec3 offset; attribute vec3 crown; attribute vec4 dabC; attribute vec2 dabS; attribute vec4 dabB; attribute float tree; attribute float part; varying vec2 vC; flat varying vec4 vDab; flat varying vec4 vTree;';
  const leaf = shadowed(air, {
    side: THREE.DoubleSide, key: 'leaf', alphaToCoverage: true,
    vertexPars: DAB_PARS + 'flat varying vec3 vN; flat varying vec4 vCol; varying vec3 vWorld;',
    vertex: DAB_VERTEX + '  vN = partTurn(part, crown); vCol = dabC; vWorld = transformed;',
    fragmentPars: 'varying vec2 vC; flat varying vec4 vDab; flat varying vec4 vTree; flat varying vec3 vN; flat varying vec4 vCol; varying vec3 vWorld;',
    fragment: DAB_SHAPE + /* glsl */ `
  float dAA = fwidth(dR) + 1e-4, dA = 1.0 - smoothstep(1.0 - dAA, 1.0 + dAA, dR);
  // (no discard: what is outside the mark covers no samples of the sheet anyway, and a shader that can discard is run
  // in full for every leaf hidden behind others in a crown, where one that cannot is spared it by the depth test)
  vec3 dV = normalize(cameraPosition - vWorld);
  // lit as the round crown it is part of; a bough in another's shadow is darker; deep inside is darker still
  float dL = smoothstep(-0.45, 0.7, dot(vN, uSun)) * mix(0.5, 1.0, outgoingLight.g) * (0.35 + 0.65 * vCol.a);
  vec3 dAlb = vCol.rgb * (1.0 + 0.2 * dTone);
  // scorched, it browns and blackens; frozen, it is white
  dAlb = mix(dAlb, vec3(0.16, 0.07, 0.02), smoothstep(0.0, 0.2, vTree.r)); dAlb = mix(dAlb, vec3(0.02), smoothstep(0.2, 0.6, vTree.r));
  dAlb = mix(dAlb, uFrost, vTree.g * 0.85);
  vec3 dC = lit(dAlb, dL, (0.3 + 0.7 * (vN.y * 0.5 + 0.5)) * vCol.a);
  // against the sun, the leaves at a crown's edge are lit through
  dC += dAlb * uSunCol * vec3(1.0, 0.92, 0.3) * pow(max(dot(-dV, uSun), 0.0), 3.0) * vCol.a * vCol.a * 0.9;
  dC += dAlb * lamps(vWorld) + vec3(2.6, 0.7, 0.08) * vTree.b * (0.45 + 0.55 * dTone);
  gl_FragColor = vec4(air(dC, vWorld), dA);`,
  });
  leaf.onBeforeCompile = ((base) => (s) => { base(s); s.uniforms.uLeafGrow = leafGrow; s.vertexShader = s.vertexShader.replace('#include <project_vertex>', DAB_PROJECT).replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);'); })(leaf.onBeforeCompile);
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  leafDepth.onBeforeCompile = (s) => {
    air.share(s); s.uniforms.uLeafGrow = leafGrow;
    s.vertexShader = AIR + DAB_PARS + '\n' + s.vertexShader.replace('#include <begin_vertex>', DAB_VERTEX).replace('#include <project_vertex>', DAB_PROJECT);
    // (its shadow is cast by a plain round mark, not by its leaves one by one: a texel of the shadow map is some
    // centimetres across, the shape of the leaves is lost in it, and working that shape out for every texel of every
    // touch was the dearest thing the card did in a frame)
    s.fragmentShader = 'varying vec2 vC; flat varying vec4 vDab;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n  if (dot(vC, vC) > 0.56) discard;');
  };
  leafDepth.customProgramCacheKey = () => 'leaf-depth';

  // --- solid things ---
  // (`moved`: the same paint for rock that is moved about after it is made, each piece its own mesh or one of many
  // of the same: where it is in the world is worked out from where its mesh is. Such rock can be cracked (`uCrack`,
  // 0 to 1), and has the earth it came up through still on its foot)
  const solidOf = (moved) => shadowed(air, {
    key: moved ? 'solid-moved' : 'solid',
    vertexPars: moved
      ? 'attribute vec3 tint; attribute vec4 kind; flat varying vec4 vTree; varying vec3 vRest; varying vec3 vNw; varying vec3 vTint; flat varying vec4 vKind; varying vec3 vWorld;'
      : 'attribute vec3 tint; attribute vec4 kind; attribute float tree; attribute float part; flat varying vec4 vTree; varying vec3 vRest; varying vec3 vNw; varying vec3 vTint; flat varying vec4 vKind; varying vec3 vWorld;',
    vertex: moved
      ? '#include <begin_vertex>\n  vRest = position; vTint = tint; vKind = kind; vTree = vec4(0.0);\n#ifdef USE_INSTANCING\n  vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);\n#else\n  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normalize(mat3(modelMatrix) * normal);\n#endif\n'
      : '#include <begin_vertex>\n  transformed = partAt(part, transformed); vRest = position; vNw = partTurn(part, normalize(mat3(modelMatrix) * normal)); vTint = tint; vKind = kind; vWorld = transformed; vTree = texture2D(tTrees, vec2((tree + 0.5) / 64.0, 0.5));',
    fragmentPars: CELLS + (moved ? 'uniform float uCrack; ' : '') + 'varying vec3 vRest; varying vec3 vNw; varying vec3 vTint; flat varying vec4 vKind; flat varying vec4 vTree; varying vec3 vWorld;',
    fragment: /* glsl */ `
  // kind.x: 0 bark, 1 rock. kind.y: how big its planes are. kind.z: its own seed. kind.w: how much moss.
  vec3 sN = normalize(vNw);
  if (vKind.x > 0.5) { vec3 f = normalize(cross(dFdx(vWorld), dFdy(vWorld))); sN = normalize(mix(sN, f * sign(dot(f, sN)), 0.75)); }
  float sEdge; vec3 sId, sMid;
  vec3 sP = (vRest + vKind.z) * (vKind.x > 0.5 ? vec3(1.0) : vec3(1.0, 0.22, 1.0)) * vKind.y;
  cells3(sP, sEdge, sId, sMid);
  float sRock = step(0.5, vKind.x);
  vec3 sAlb = vTint * (mix(0.8, 0.9, sRock) + mix(0.4, 0.2, sRock) * sId.x);
  // each plane: lighter on the edge it turns to the sun, darker on the other; and a dark line between planes
  float sBevel = (1.0 - smoothstep(0.03, 0.26, sEdge)) * dot(normalize(-sMid + 1e-4), vKind.x > 0.5 ? uSun : normalize(uSun * vec3(1.0, 0.22, 1.0)));
  sAlb *= 1.0 + mix(0.32, 0.22, sRock) * sBevel;
  if (vKind.x > 0.5) sAlb *= 0.86 + 0.28 * smoothstep(0.35, 0.65, aNoise(vec2(dot(vRest.xz, vec2(1.7, 1.3)) * 1.6, vRest.y * 0.35) + vKind.z));
  sAlb = mix(sAlb, vTint * mix(vec3(0.3, 0.26, 0.4), vec3(0.62, 0.6, 0.66), sRock), (1.0 - smoothstep(0.012, mix(0.05, 0.03, sRock), sEdge)) * mix(1.0, 0.8, sRock));
  // moss where it faces the sky, in patches
  float sMoss = vKind.w * smoothstep(0.25, 0.75, sN.y + (aNoise3(vWorld * 1.4) - 0.5) * 0.9);
  sAlb = mix(sAlb, mix(uG4, uG2, aNoise3(vWorld * 3.0)) * 0.8, sMoss);
  // charred where its tree has burnt, rimed where it has frozen
  sAlb = mix(sAlb, vec3(0.03, 0.028, 0.03) * (0.6 + 0.8 * sId.x), vTree.r * 0.92);
  sAlb = mix(sAlb, uFrost, vTree.g * smoothstep(-0.2, 0.6, sN.y + (aNoise3(vWorld * 2.0) - 0.5)) * 0.85);
  ${moved ? `
  // the earth it came up through, dark and damp on its foot, in a ragged line
  sAlb = mix(sAlb, vec3(0.17, 0.115, 0.07) * (0.8 + 0.4 * sId.x), (1.0 - smoothstep(0.0, 0.2, vRest.y - 0.18 - 0.5 * aNoise3(vRest * 2.3 + vKind.z))) * 0.9);
  // cracked: dark lines open across it, more of them and wider the nearer it is to breaking
  if (uCrack > 0.01) { float cE; vec3 cI, cM; cells3((vRest + vKind.z * 1.7 + 0.24 * vec3(aNoise3(vRest * 2.1), aNoise3(vRest * 2.1 + 7.0), aNoise3(vRest * 2.1 + 13.0))) * 0.85, cE, cI, cM); sAlb = mix(sAlb, sAlb * vec3(0.17, 0.14, 0.13), (1.0 - smoothstep(0.003, 0.008 + 0.028 * uCrack, cE)) * smoothstep(0.0, 0.2, uCrack * 1.3 - cI.y * 0.75)); }` : ''}
  float sL = smoothstep(-0.05, 0.5, dot(sN, uSun)) * outgoingLight.g;
  vec3 sC = lit(sAlb, sL, 0.35 + 0.65 * (sN.y * 0.5 + 0.5));
  // (stone in shade is grey with a little of the sky in it, and takes some warmth up from the grass)
  if (sRock > 0.5) sC = sAlb * (uSunCol * sL + mix(uSkyCol, vec3(dot(uSkyCol, vec3(0.3333))), 0.6) * (0.7 + 0.5 * (sN.y * 0.5 + 0.5)) + vec3(0.07, 0.09, 0.03) * (1.0 - sN.y) * 0.8);
  ${moved ? `// (raised stone, on its side away from the sun: lit a little more by the sky, that it is not a dull thing from there)
  sC += sAlb * vec3(0.11, 0.13, 0.2) * (1.0 - sL);` : ''}
  sC += sAlb * lamps(vWorld) * (0.4 + 0.6 * max(dot(sN, normalize(uLamp[0].xyz - vWorld)), 0.0)) + vec3(1.6, 0.4, 0.05) * vTree.b * smoothstep(0.55, 0.8, aNoise3(vWorld * 5.0 + uNow * 0.6)) * (1.0 - sRock);
  gl_FragColor = vec4(air(sC, vWorld), 1.0);`,
  });
  const solid = solidOf(false);
  /** Rock that is moved about: a material of its own each time, so that each thing made of it cracks by itself (`.crack.value`). */
  const rock = () => { const m = solidOf(true), had = m.onBeforeCompile; m.crack = { value: 0 }; m.onBeforeCompile = (s) => { had(s); s.uniforms.uCrack = m.crack; }; return m; };
  // (the shadow of a solid thing goes with it)
  const solidDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  solidDepth.onBeforeCompile = (s) => { air.share(s); s.vertexShader = AIR + 'attribute float part;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = partAt(part, transformed);'); };
  solidDepth.customProgramCacheKey = () => 'solid-depth';
  return { leaf, leafDepth, leafGrow, solid, solidDepth, rock };
}

/** Collects touches of the brush and makes one mesh of them. */
export function createDabs(material, depth) {
  const c = new THREE.Color();
  let cap = 1 << 15, n = 0;
  const cols = { offset: 3, crown: 3, dabC: 4, dabS: 2, dabB: 4, tree: 1, part: 1 }, data = {};
  let tree = 0, part = 0;
  for (const k of Object.keys(cols)) data[k] = new Float32Array(cap * cols[k]);
  const grow = () => { cap *= 2; for (const k of Object.keys(cols)) { const more = new Float32Array(cap * cols[k]); more.set(data[k]); data[k] = more; } };
  return {
    /** Which tree what is added next belongs to (0: none that magic can touch). */
    set tree(v) { tree = v; },
    /** Which part of that tree (0: none: it stays where it is put). */
    set part(v) { part = v; },
    /** One touch at (x, y, z). w, h: half its width and height. kind: 0 leaves, 1 a spray of needles, 2 a soft mass.
     *  normal: which way out of its crown it faces. inner: 0 deep inside the crown to 1 at its surface. */
    add(x, y, z, { w, h = w, turn = 0, seed = 0.5, kind = 0, colour, normal, inner = 1, sway = 0.5 }) {
      if (n === cap) grow();
      c.set(colour);
      data.offset.set([x, y, z], n * 3); data.crown.set([normal.x, normal.y, normal.z], n * 3); data.dabC.set([c.r, c.g, c.b, inner], n * 4);
      data.dabS.set([w, h], n * 2); data.dabB.set([turn, Math.min(seed, 0.999), kind, sway], n * 4); data.tree[n] = tree; data.part[n] = part;
      n++;
    },
    /**
     * The touches, in patches: those of one tree together, and the rest (the far woods) by squares of the ground. All of
     * them lie in one run of the card's memory, and each patch is drawn from its own stretch of it. In a patch they are
     * in an order drawn by lot, the same lot every time, with the soft masses first: so the first so many of them,
     * however many, are spread over its crown as the whole are.
     *
     * A patch out of the view is not drawn, nor its shadow where that falls out of the view too. And one so far off that
     * its touches are a few points of the picture across is drawn with fewer, each so much bigger that they cover what
     * all of them would: past SHARE_AT times the breadth of its leaves, in proportion as it is further (never all at
     * once: a few leaves more or less for each step taken). Two leaves that fall in one point of the picture are one.
     */
    build({ trees, sun, ground }) {
      const keyOf = (i) => (data.tree[i] > 0 ? data.tree[i] : 1000 + (Math.floor(data.offset[i * 3] / 64) + 64) * 128 + Math.floor(data.offset[i * 3 + 2] / 64) + 64);
      const groups = new Map();
      for (let i = 0; i < n; i++) { const k = keyOf(i); let g = groups.get(k); if (!g) groups.set(k, (g = { tree: data.tree[i] > 0 ? data.tree[i] : 0, mass: [], rest: [] })); (data.dabB[i * 4 + 2] === 2 ? g.mass : g.rest).push(i); }
      const STRIDE = Object.values(cols).reduce((x, y) => x + y, 0), all = new Float32Array(n * STRIDE), buffer = new THREE.InstancedInterleavedBuffer(all, STRIDE);
      const corners = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3), faces = new THREE.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1);
      let s = 0x2545f491; const lot = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
      const group = new THREE.Group(), patches = [];
      group.matrixAutoUpdate = false;
      let at = 0;
      for (const G of groups.values()) {
        for (let i = G.rest.length - 1; i > 0; i--) { const j = Math.floor(lot() * (i + 1)), t = G.rest[i]; G.rest[i] = G.rest[j]; G.rest[j] = t; }
        const from = at, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        let broad = 0;
        for (const i of [...G.mass, ...G.rest]) {
          let o = at++ * STRIDE;
          for (const k in cols) { const c = cols[k]; for (let a = 0; a < c; a++) all[o++] = data[k][i * c + a]; }
          const big = Math.max(data.dabS[i * 2], data.dabS[i * 2 + 1]);
          for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], data.offset[i * 3 + a] - big); hi[a] = Math.max(hi[a], data.offset[i * 3 + a] + big); }
        }
        for (const i of G.rest) broad += Math.max(data.dabS[i * 2], data.dabS[i * 2 + 1]);
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', corners); g.setIndex(faces);
        { let o = from * STRIDE; for (const k in cols) { g.setAttribute(k, new THREE.InterleavedBufferAttribute(buffer, cols[k], o)); o += cols[k]; } }
        const total = G.mass.length + G.rest.length, c = lo.map((v, a) => (v + hi[a]) / 2), r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
        g.instanceCount = total;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), r);
        const mesh = new THREE.Mesh(g, material);
        mesh.customDepthMaterial = depth;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false; mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
        // (what of it is drawn, seen and in its shadow: how many touches, and how many times bigger each)
        const P = { mesh, tree: G.tree ? trees[G.tree] : null, total, mass: G.mass.length, leaf: G.rest.length ? broad / G.rest.length : 1, c, r, low: ground(c[0], c[2]) - 8, seen: total, seenGrow: 1, cast: total, castGrow: 1 };
        mesh.onBeforeShadow = () => { g.instanceCount = P.cast; mesh.matrixWorld.elements[15] = P.castGrow; };
        mesh.onAfterShadow = () => { g.instanceCount = P.seen; mesh.matrixWorld.elements[15] = P.seenGrow; };
        patches.push(P); group.add(mesh);
      }
      for (const k of Object.keys(cols)) data[k] = null;
      const SHARE_AT = 150, SHARE_LEAST = 0.3, CAST_AT = 100, CAST_LEAST = 0.3;
      let share = 1, casts = true, finer = 1;
      const few = (P, d, start, least) => Math.min(1, Math.max(least, (P.leaf * start * finer) / Math.max(d, 0.1)));
      const count = (P, k) => (k * share >= 1 ? P.total : P.mass + Math.max(1, Math.round((P.total - P.mass) * k * share)));
      /** So many of the leaves are drawn (1: all): the soft middles always, and that share of the rest. */
      group.userData.less = (v) => { share = Math.min(1, v); };
      group.userData.casts = (v) => { casts = v; };
      /** How far off a patch is before any of its touches are left out (1 as made; less, nearer). */
      group.userData.finer = (v) => { finer = v; };
      /** What of them is drawn for this view (`sway`: how far anything is dragging leaves out of their trees, m). */
      group.userData.dress = (view, sway = 0) => {
        const e = view.eye, seen = [0, 0];
        for (const P of patches) {
          const t = P.tree, c = P.c;
          // (a tree that is gone, its leaves with it; one that is down, or going round in something, is wherever it is: it is always drawn)
          if (t?.gone) { P.mesh.visible = false; continue; }
          const loose = Boolean(t?.down), r = P.r + 3.2 + sway, dx = c[0] - e.x, dy = c[1] - e.y, dz = c[2] - e.z, d = Math.max(0, Math.hypot(dx, dy, dz) - P.r);
          const inView = loose || view.ball(c[0], c[1], c[2], r);
          // (its shadow: down the sun's way to the ground under it)
          const far = Math.max(0, c[1] + r - P.low) / sun.y, inCast = casts && (loose || view.swept(c[0], c[1], c[2], r, -sun.x * far, -sun.y * far, -sun.z * far));
          P.mesh.visible = inView || inCast;
          if (!P.mesh.visible) continue;
          const ks = loose ? 1 : few(P, d, SHARE_AT, SHARE_LEAST), kc = loose ? 1 : few(P, Math.max(0, Math.hypot(dx, dz) - P.r), CAST_AT, CAST_LEAST);
          P.seen = inView ? count(P, ks) : 0; P.seenGrow = Math.sqrt(1 / ks);
          P.cast = count(P, kc); P.castGrow = Math.sqrt(1 / kc);
          P.mesh.castShadow = inCast;
          P.mesh.geometry.instanceCount = P.seen; P.mesh.matrixWorld.elements[15] = P.seenGrow;
          seen[0] += P.seen; if (inCast) seen[1] += P.cast;
        }
        return seen;
      };
      group.userData.patches = patches;
      return group;
    },
    get count() { return n; },
  };
}

/** Collects solid pieces and makes one mesh of them. bark: it is a trunk (its planes run up it). scale: how many
 *  planes to a metre. moss: 0 to 1. */
export function createSolids(material, depth) {
  const parts = [], T = new THREE.Color();
  let k = 0, tree = 0, part = 0;
  return {
    set tree(v) { tree = v; },
    set part(v) { part = v; },
    /** partOf(x, y, z): which part each of its faces belongs to, by where the face's middle is (else all of it is the part now set). */
    add(g, colour, { bark = false, scale = 1, moss = 0, partOf = null } = {}) {
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count, tint = new Float32Array(n * 3), kind = new Float32Array(n * 4), seed = (++k * 7.31) % 50;
      T.set(colour);
      for (let i = 0; i < n; i++) { tint.set([T.r, T.g, T.b], i * 3); kind.set([bark ? 0 : 1, scale, seed, moss], i * 4); }
      g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
      g.setAttribute('kind', new THREE.BufferAttribute(kind, 4));
      g.setAttribute('tree', new THREE.BufferAttribute(new Float32Array(n).fill(tree), 1));
      g.deleteAttribute('uv');
      if (g.index) g = g.toNonIndexed();
      const m = g.attributes.position.count, pa = new Float32Array(m).fill(part), p = g.attributes.position;
      if (partOf) for (let i = 0; i < m; i += 3) pa[i] = pa[i + 1] = pa[i + 2] = partOf((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3);
      g.setAttribute('part', new THREE.BufferAttribute(pa, 1));
      parts.push(g);
      return g;
    },
    build() {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    },
    get count() { return parts.length; },
  };
}

// How the painted world is finally seen.
//   1. shafts of sun: where the sun is in front of the eye and things stand between, light streams past them;
//   2. bright things glow a little into what is round them;
//   3. it is brought into the range a screen can show, kept rich in colour, and the corners are let fall away.
// The staff is drawn last, by itself, over everything.
import * as THREE from 'three';
import { SIGIL } from './sigil.js';

const QUAD = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function createPage(renderer, samples = 4) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  // (how much of the sun's glare is let through: the Shrine's wall shuts it out)
  let sunDim = 1;
  const scene = new THREE.WebGLRenderTarget(size.x, size.y, { samples, type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  scene.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
  const print = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uSwelter: { value: new THREE.Vector4() }, uAura: { value: new THREE.Vector4() }, uAuraB: { value: new THREE.Vector4() }, uAuraCol: { value: new THREE.Vector3(1, 0.7, 0.3) }, uAuraPlain: { value: 0 }, uPuff: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, uPuffB: { value: Array.from({ length: 14 }, () => new THREE.Vector2()) }, uPuffC: { value: new THREE.Vector4() }, uNova: { value: new THREE.Vector4() }, uNovaAt: { value: new THREE.Vector3(0.5, 0.5, 0.1) }, uSear: { value: new THREE.Vector4() }, uSearB: { value: new THREE.Vector4() }, uDust: { value: new THREE.Vector4() }, uDustB: { value: new THREE.Vector4(10, 0, 0, 8) }, uDustCam: { value: new THREE.Vector3() }, uDustInvVP: { value: new THREE.Matrix4() }, uDustNF: { value: new THREE.Vector2(0.12, 6000) }, uZa: { value: new THREE.Vector4(-1, 0, 0, 0) }, uZb: { value: new THREE.Vector4() }, uZc: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, tDrawn: { value: scene.texture }, tDepth: { value: scene.depthTexture }, uSize: { value: size.clone() }, uSunUv: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color('#fff0d2') }, uHeat: { value: 0 }, uCutLine: { value: new THREE.Vector4() }, uCutFx: { value: new THREE.Vector4() }, uCutRing: { value: new THREE.Vector2() }, uCutDraw: { value: new THREE.Vector4() }, uCutWorld: { value: new THREE.Vector4() }, uCutWorldN: { value: new THREE.Vector4(0, 1, 0, 0) }, uCutInvVP: { value: new THREE.Matrix4() }, uCutCam: { value: new THREE.Vector3() }, uCutMid: { value: new THREE.Vector3(0, 0, 1) }, uCutDome: { value: new THREE.Vector2(0.5, 0.5) }, uCutStep: { value: new THREE.Vector4() }, uCutPal: { value: 0 }, uShrine: { value: new THREE.Vector4() }, uShrineB: { value: new THREE.Vector3() }, uShrineInvVP: { value: new THREE.Matrix4() }, uShrineCam: { value: new THREE.Vector3() }, uShrineNF: { value: new THREE.Vector2(0.1, 1000) }, uShrineVP: { value: new THREE.Matrix4() }, tRunes: { value: null }, uDoom: { value: 0 }, uDoomWarm: { value: 0 }, uRewind: { value: 0 }, uWave: { value: 9 }, uInk: { value: 0 }, uWhite: { value: 0 }, uBlaze: { value: 0 }, uShock: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uHole: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uHoleTint: { value: new THREE.Vector3(0.45, 0.25, 1) }, uHoleB: { value: new THREE.Vector4(0, 0, 0, 0) }, uHoleC: { value: new THREE.Vector4(0.1, 1000, 1, 1) }, uDoomCol: { value: new THREE.Vector3(0.5, 0.06, 0.05) }, uDoomKeep: { value: 0.05 }, uGloom: { value: 0 }, uInkTint: { value: new THREE.Vector3(1, 1, 1) }, uAsh: { value: new THREE.Vector4() }, uHz: { value: new THREE.Vector4() }, uHzB: { value: new THREE.Vector4() }, uAberr: { value: 0 }, uProt: { value: 0 }, uImpA: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uImpB: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uInkLine: { value: 0 }, uInkNF: { value: new THREE.Vector2(0.1, 1000) } },
    vertexShader: QUAD,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uHoleTint;
      uniform sampler2D tDrawn; uniform sampler2D tDepth; uniform vec2 uSize; uniform vec3 uSunUv; uniform vec3 uSunCol; uniform float uHeat; uniform vec4 uCutLine; uniform vec4 uCutFx; uniform vec2 uCutRing; uniform vec4 uCutDraw; uniform vec4 uCutWorld; uniform vec4 uCutWorldN; uniform mat4 uCutInvVP; uniform vec3 uCutCam; uniform vec3 uCutMid; uniform vec2 uCutDome; uniform vec4 uCutStep; uniform float uCutPal; uniform vec4 uShrine; uniform vec3 uShrineB; uniform mat4 uShrineInvVP; uniform vec3 uShrineCam; uniform vec2 uShrineNF; uniform mat4 uShrineVP; uniform sampler2D tRunes; uniform float uDoom; uniform float uDoomWarm; uniform float uRewind; uniform float uWave; uniform float uInk; uniform float uWhite; uniform float uBlaze; uniform vec4 uShock; uniform vec4 uHole; uniform vec4 uHoleB; uniform vec4 uHoleC; uniform vec3 uDoomCol; uniform float uDoomKeep; uniform float uGloom; uniform vec3 uInkTint;
      // The Ashen King's presence (king-world.js): uAsh x how far the day is his (the grade), y how much it burns, z the
      // corners' fall, w grain; uHz the shimmer of the heat off him (x, y on the picture, z how far it reaches up, w how
      // strongly), uHzB x the clock, y a shimmer over all the ground (it burns), z the depth he stands at; uAberr: the
      // colours parted for a heavy instant.
      uniform vec4 uAsh; uniform vec4 uHz; uniform vec4 uHzB; uniform float uAberr;
      // The feel director's (src/feel/): uProt, whether what takes itself out of the alpha (zown) is kept from the grey,
      // the ink, the white and the dark; uImpA/uImpB, up to four impulses at once (xy where on the picture, z how far
      // out (heights of the view), w how strong; B.x 0 a ring of bent air, 1 a blur drawn in toward the place);
      // uInkLine, frames of ink drawn as lines on paper rather than turned about.
      uniform float uProt; uniform vec4 uImpA[4]; uniform vec4 uImpB[4]; uniform float uInkLine;
      // (feel/vfx2: the eye's near and far, for the ink's depth, in metres)
      uniform vec2 uInkNF;
      #define INKZ(uv) (uInkNF.x * uInkNF.y / (uInkNF.y - textureLod(tDepth, uv, 0.0).r * (uInkNF.y - uInkNF.x)))
      // Time stopping, as it is drawn in Stardust Crusaders (time.js): uZa the ring (how far out from whoever stops it, in heights
      // of the view; under 0, none), how far what is inside it is turned about, its hue, how bright the ring is; uZb how far the view bulges, how far it is
      // drawn out from there, how far what is outside the ring is stopped, and what is inside; uZc where they are.
      uniform vec4 uZa; uniform vec4 uZb; uniform vec4 uZc;
      in vec2 vUv;
      uniform vec4 uSear; uniform vec4 uSearB; uniform vec4 uSwelter; uniform vec4 uAura; uniform vec4 uAuraB; uniform vec3 uAuraCol; uniform float uAuraPlain; uniform vec4 uPuff[14]; uniform vec2 uPuffB[14]; uniform vec4 uPuffC; uniform vec4 uNova; uniform vec3 uNovaAt;
      uniform vec4 uDust; uniform vec4 uDustB; uniform vec3 uDustCam; uniform mat4 uDustInvVP; uniform vec2 uDustNF;
      layout(location = 0) out vec4 outC;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      ${SIGIL}
      // The rim of the game's own circle, as every spell writes it (sigil.js): its two rings with the marks of a dial
      // between them, its band of runes, and its broken ring. c: across the circle; r: how far out (it lies from 0.69 to 1).
      float sgBand(vec2 c, float r, float turn, float px, float rim) {
        float a = atan(c.y, c.x), I = sgLine(abs(r - 0.972), rim, px) + sgLine(abs(r - 0.9), 0.006, px);
        float ta = (a + turn * 0.3) / 6.2832 * 96.0;
        I += sgLine(abs(fract(ta) - 0.5) / 96.0 * 6.2832 * r, 0.004, px) * step(0.908, r) * step(r, 0.927 + 0.022 * step(mod(floor(ta), 8.0), 0.5));
        float k1 = (a + turn) / 6.2832 * 22.0;
        I += sgGlyph(floor(k1) * 5.0 + 3.0, vec2(fract(k1) * 1.16 - 0.08, (r - 0.757) / 0.13));
        I += sgLine(abs(r - 0.742), 0.006, px);
        I += sgLine(abs(r - 0.705), 0.005, px) * step(0.36, fract((a - turn * 0.6) / 6.2832 * 30.0));
        return I;
      }
      vec3 hueTurn(vec3 c, float a) { const vec3 k = vec3(0.57735); float ca = cos(a); return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca); }
      // turned about: light for dark, its colours thrown to the far side of the wheel and turned on from there, laid on
      // hard, with the deepest of it kept as ink
      vec3 turned(vec3 c, float hue) {
        float l = dot(c, vec3(0.299, 0.587, 0.114)), sol = smoothstep(0.02, 0.5, abs(l - 0.5) * 2.0 * 0.55 + (1.0 - l) * 0.5);
        vec3 neg = clamp(1.0 - c, 0.0, 1.0), nl = vec3(dot(neg, vec3(0.333)));
        // (the four it goes through, as they are painted there: violet under ice, rose under white, green under cream, yellow)
        neg = hueTurn(nl + (neg - nl) * 1.9, hue * 1.2);
        float h1 = clamp(hue, 0.0, 1.0), h2 = clamp(hue - 1.0, 0.0, 1.0), h3 = clamp(hue - 2.0, 0.0, 1.0);
        vec3 ink = mix(mix(mix(vec3(0.05, 0.0, 0.15), vec3(0.13, 0.01, 0.15), h1), vec3(0.0, 0.09, 0.02), h2), vec3(0.1, 0.075, 0.0), h3);
        vec3 mid = mix(mix(mix(vec3(0.34, 0.2, 0.82), vec3(0.7, 0.24, 0.8), h1), vec3(0.16, 0.66, 0.1), h2), vec3(0.82, 0.74, 0.08), h3);
        vec3 pale = mix(mix(mix(vec3(0.72, 0.84, 1.0), vec3(0.95, 0.88, 1.0), h1), vec3(0.95, 0.95, 0.72), h2), vec3(1.0, 0.96, 0.66), h3);
        vec3 grad = sol < 0.5 ? mix(ink, mid, sol * 2.0) : mix(mid, pale, sol * 2.0 - 1.0);
        return clamp(mix(grad, neg, 0.2), 0.0, 1.0);
      }
      // stopped: the colour gone to a cold grey violet, the light with it
      vec3 stopped(vec3 c) {
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        vec3 g = mix(vec3(0.035, 0.03, 0.055), vec3(0.78, 0.75, 0.84), pow(l, 1.12));
        return mix(g, c * vec3(0.8, 0.74, 0.86), 0.16) * 0.88;
      }
      vec2 dustBall(vec3 o, vec3 d, float R) { float b = dot(o, d), h = b * b - dot(o, o) + R * R; if (h < 0.0) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b - h, -b + h); }
      float sn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float vnoise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1.0, 1.7)), f); }
      // The Cleave's rings lie in the world, round the middle of the cut, each in a sheet of its own (N: which way
      // that sheet faces): where the ray through a point of the view meets it, and how far that is from the middle
      // (1e4: it does not).
      float cutR(vec2 uv, vec3 N, out vec3 P) {
        vec4 q = uCutInvVP * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(q.xyz / q.w - uCutCam);
        float dn = dot(dir, N); P = vec3(0.0);
        if (abs(dn) < 1e-5) return 1e4;
        float t = dot(uCutWorld.xyz - uCutCam, N) / dn;
        if (t <= 0.0) return 1e4;
        P = uCutCam + dir * t; return length(P - uCutWorld.xyz);
      }
      void main() {
        // a blast's ring in the air bends what is seen through it, and splits its colours a little
        vec2 at = vUv, asp0 = vec2(uSize.x / uSize.y, 1.0), sd = (vUv - uShock.xy) * asp0; float sl = length(sd), bend = 0.0;
        if (uNova.x > 2.5 && uNova.x < 3.5) { float nj = floor(uNova.z); at += (vec2(hash(vec2(nj, 11.0)), hash(vec2(nj, 12.0))) - 0.5) * vec2(0.02, 0.015); at = 0.5 + (at - 0.5) * (1.0 - 0.04 * hash(vec2(nj, 13.0))); at = clamp(at, vec2(0.001), vec2(0.999)); }
        if (uSear.w > 0.0 && textureLod(tDepth, vUv, 0.0).r > 0.011) {
          vec2 hp = vUv * asp0; float ht = uSearB.x;
          float hn = exp(-length((vUv - uSear.xy) * asp0) / max(uSear.z * 2.4, 0.06)) * uSearB.z;
          float ha = uSear.w * (0.0014 + 0.008 * hn);
          at += vec2(sn2(vec2(hp.x * 34.0, hp.y * 21.0 - ht * 2.6)) - 0.5, sn2(vec2(hp.x * 27.0 + 9.0, hp.y * 16.0 - ht * 3.4)) - 0.5) * ha * 2.0 / asp0;
          at = clamp(at, vec2(0.001), vec2(0.999));
        }
        if (uShock.w > 0.0) { float so = (sl - uShock.z) / (0.02 + uShock.z * 0.08); bend = exp(-so * so) * uShock.w; at -= (sd / max(sl, 1e-4)) / asp0 * bend * 0.035; }
        if (uSwelter.x > 0.0) {
          float wdep = textureLod(tDepth, vUv, 0.0).r;
          if (wdep > 0.011) {
            vec2 wp = vUv * asp0; float wt = uSwelter.z;
            float wSun = uSunUv.z > 0.0 ? 1.0 - smoothstep(uSwelter.y * 0.95, uSwelter.y * 1.6, length((vUv - uSunUv.xy) * asp0)) : 0.0;
            float wa = uSwelter.x * (0.00012 + 0.0005 * smoothstep(0.985, 0.9995, wdep) + 0.0014 * wSun);
            at += vec2(sn2(vec2(wp.x * 10.0, wp.y * 6.5 - wt * 0.55)) - 0.5, sn2(vec2(wp.x * 8.0 + 9.0, wp.y * 5.0 - wt * 0.75)) - 0.5) * wa * 2.0 / asp0;
            at = clamp(at, vec2(0.001), vec2(0.999));
          }
        }
        // A singularity. It has no light of its own: it is seen by what it does to the light from behind it, which is
        // bent round it (what is seen at an angle from it comes from nearer it, and close in, from its other side).
        // What stands nearer the eye than it does is left alone.
        vec2 hd = (vUv - uHole.xy) * asp0; float hl = length(hd), hdep = textureLod(tDepth, vUv, 0.0).r, hback = uHole.w > 0.0 ? step(uHoleB.y, hdep) : 0.0, hworld = uHole.w > 0.0 ? step(0.011, hdep) : 0.0;
        // (what is nearer the eye than it is left alone, its own disc where that crosses in front of it too; and from there back the bending comes on by degrees, so that there is no seam)
        if (hworld > 0.5 && hl > uHoleB.x) {
          float fall = 1.0 - smoothstep(uHole.z * 1.5, uHole.z * 6.0, hl);
          float hz = uHoleC.x * uHoleC.y / (uHoleC.y - hdep * (uHoleC.y - uHoleC.x)), hw = smoothstep(uHoleC.w - 2.4 * uHoleC.z, uHoleC.w + 0.3 * uHoleC.z, hz);
          at = clamp(uHole.xy + hd * (1.0 - (uHole.z * uHole.z) / (hl * hl) * fall * uHole.w * hw) / asp0, vec2(0.001), vec2(0.999));
        }
        // The Cleave's line on the screen: how far from it this is (in heights of the view), and how far along it
        vec2 cA = uCutLine.xy, cAB = (uCutLine.zw - uCutLine.xy) * asp0, cP = (vUv - cA) * asp0;
        float cH = clamp(dot(cP, cAB) / max(dot(cAB, cAB), 1e-6), 0.0, 1.0); vec2 cOff = cP - cAB * cH; float cD = length(cOff), cRing = 0.0;
        // After the cut: rings go out in the cut's own sheet, round its middle (the sheet is tipped a little, so that
        // the eye is just over it and sees them: flat rings hugging the cut, then great arcs as they come at the eye,
        // and far out, lines along the cut itself). First dark rings, thin, several, broken, at their own speeds;
        // through them a thick shell of glass that bends all that is seen through it and splits its colours; it is
        // past the eye in a tenth of a second, and the thin rings trail after it.
        float cutGold = 0.0, cutBand = 0.0, cutWave = 0.0, cGap = 0.0, domeRim = 0.0, domeIn = 0.0, cutSplitK = 0.16; vec2 cutDisp = vec2(0.0);
        // The cut itself is a sheet through the eye, seen as a line. The rings are ON it: each lies in a sheet through
        // the line of the cut where that crosses what was struck, turned a little about that line, some one way and some
        // the other (as rings round a planet seen nearly from their own level, each at its own slant). So together
        // they straddle the cut, the flattest of them all but lying along it, and they have a thickness to be seen by.
        if (uCutWorld.w > 0.0) {
          float age = uCutWorld.w, ce = 0.003, Dd = max(uCutStep.z, 6.0);
          // (they are there all at once, large enough to be read, and for three frames all but still: only then do
          // they burst outward, and the shell of glass with them. Seen moving from the first, they were not seen.)
          float cHold = 0.1, bu = max(age - cHold, 0.0), pop = 1.0 + 0.07 * min(age / cHold, 1.0);
          vec3 kN = uCutWorldN.xyz, kM = uCutMid, kA = normalize(cross(kN, kM));
          // (they are out in the world, not on the glass of the eye: whatever stands nearer than they do hides them)
          vec4 qf = uCutInvVP * vec4(0.0, 0.0, 1.0, 1.0); vec3 fwd = normalize(qf.xyz / qf.w - uCutCam);
          float sz0 = textureLod(tDepth, vUv, 0.0).r, sz = 0.12 * uCutDraw.w / (uCutDraw.w - sz0 * (uCutDraw.w - 0.12));
          // The shock itself: a ball of glass that swells from the middle of the cut. Seen from outside it is a lens:
          // all that is seen through it is drawn larger, and pinched hard round its edge, with facets radiating in it
          // and its colours parted; it takes in whoever stands before the eye as well as what is behind. When it has
          // passed over the eye the whole picture shudders, two or three times, its colours parting toward its edges,
          // and is still.
          if (bu > 0.0001) {
            vec3 toC = uCutWorld.xyz - uCutCam; float dist = max(length(toC), 0.5); vec3 dC = toC / dist;
            vec4 q0 = uCutInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(q0.xyz / q0.w - uCutCam);
            float Rs = Dd * (0.3 + 7.5 * bu);
            vec2 dv = (vUv - uCutDome) * asp0; float dl = max(length(dv), 1e-4); vec2 dn = dv / dl / asp0;
            if (Rs < dist) {
              float sa = Rs / dist, ct = dot(dir, dC), rho = ct > 0.0 ? sqrt(max(1.0 - ct * ct, 0.0)) / sa : 9.0;
              if (rho < 1.0) {
                // (as it comes to fill the view its middle is drawn less large, or the whole picture would leap)
                float m0 = mix(0.58, 0.86, smoothstep(0.45, 1.0, sa)), m = m0 + (1.0 - m0) * rho * rho;
                float facet = (vnoise(atan(dv.y, dv.x) * 9.0 + 3.0) - 0.5) * 0.36 * rho * (1.0 - rho);
                float rim = smoothstep(0.76, 0.96, rho) * (1.0 - smoothstep(0.96, 1.0, rho));
                cutDisp = (vUv - uCutDome) * (1.0 - m) + dn * (facet * 0.12 - rim * 0.05);
                cutWave = 0.3 + 0.7 * rim; cutSplitK = 0.05 + 0.3 * rim;
                domeRim = smoothstep(0.93, 0.985, rho) * (1.0 - smoothstep(0.985, 1.0, rho)) * 0.5;
                domeIn = 1.0 - rho * rho;
              } else cutDisp = -dn * 0.012 * exp(-(rho - 1.0) * 9.0);
            } else {
              float tw = bu - max((dist / Dd - 0.3) / 7.5, 0.0), k = exp(-tw * 15.0);
              if (k > 0.01) { cutDisp = dn * 0.022 * k * sin(dl * 24.0 - tw * 90.0); cutWave = k * (0.35 + 1.3 * smoothstep(0.15, 0.9, dl)); cutSplitK = 0.1 + 0.5 * smoothstep(0.25, 0.9, dl); }
            }
            // (never so far as to look off the edge of the picture: there it is turned back, as in a mirror)
            at -= cutDisp; at = 1.0 - abs(1.0 - abs(at));
          }
          // three of the circle's rims, one inside another, turning against each other, each going out at its own
          // speed and each at its own slant about the cut: one over the line, one under it, one all but on it
          for (int i = 0; i < 3; i++) {
            float fi = float(i), tip = i == 0 ? 0.2 : i == 1 ? -0.13 : 0.06;
            vec3 Ni = normalize(kN * cos(tip) - kM * sin(tip)), P0, P1, P2;
            float r0 = cutR(vUv, Ni, P0), r1 = cutR(vUv + vec2(ce, 0.0), Ni, P1), r2 = cutR(vUv + vec2(0.0, ce), Ni, P2);
            if (r0 > 1e3 || r1 > 1e3 || r2 > 1e3) continue;
            float Ri = Dd * ((0.52 - 0.12 * fi) * pop + (7.4 - 2.2 * fi) * bu), rn = r0 / Ri;
            if (rn < 0.6 || rn > 1.03) continue;
            float gl = max(length(vec2(r1 - r0, r2 - r0)) / ce, 1e-4), rz = dot(P0 - uCutCam, fwd), seen = smoothstep(rz - 0.9, rz - 0.15, sz);
            vec3 rel = P0 - uCutWorld.xyz; vec2 cc = vec2(dot(rel, kA), dot(rel, cross(Ni, kA)));
            float fadeI = smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(0.85, 2.3, Ri / Dd)) * (1.0 - smoothstep(0.2, 0.4, bu)) * seen;
            cutGold = max(cutGold, sgBand(cc / Ri, rn, (age * 5.0 + fi * 2.1) * (i == 1 ? -1.0 : 1.0), gl / (uSize.y * Ri), 0.008) * fadeI * 0.92);
            // (a band of shade under each, broad, and broader for the outermost: ink laid on with the flat of the brush)
            cutBand = max(cutBand, smoothstep(0.6, 0.7, rn) * (1.0 - smoothstep(0.99, 1.03, rn)) * fadeI * (i == 0 ? 0.95 : 0.7));
          }
          // and thin rings of light after them, broken, close about the cut on either side of it: far out they lie along it
          for (int i = 0; i < 5; i++) {
            float fi = float(i), h1 = hash(vec2(fi, 9.0)), h2 = hash(vec2(fi, 4.0));
            float tip = i == 0 ? 0.035 : i == 1 ? -0.06 : i == 2 ? 0.095 : i == 3 ? -0.028 : 0.15;
            vec3 Ni = normalize(kN * cos(tip) - kM * sin(tip)), P0, P1, P2;
            float r0 = cutR(vUv, Ni, P0), r1 = cutR(vUv + vec2(ce, 0.0), Ni, P1), r2 = cutR(vUv + vec2(0.0, ce), Ni, P2);
            if (r0 > 1e3 || r1 > 1e3 || r2 > 1e3) continue;
            float gl = max(length(vec2(r1 - r0, r2 - r0)) / ce, 1e-4), rz = dot(P0 - uCutCam, fwd), seen = smoothstep(rz - 0.9, rz - 0.15, sz);
            vec3 rel = P0 - uCutWorld.xyz; float ang = atan(dot(rel, cross(Ni, kA)), dot(rel, kA));
            float Ri = Dd * ((0.2 + 0.085 * fi) * pop + (8.6 - 1.5 * fi) * (0.85 + 0.3 * h1) * bu);
            float px = abs(r0 - Ri) / gl, wpx = (0.001 + 0.0018 * h2) * (0.5 + 1.0 * vnoise(ang * (3.0 + fi) + fi * 13.0));
            float gate = smoothstep(0.3, 0.5, vnoise(ang * (1.3 + 0.45 * fi) + fi * 7.3 + age * 2.0));
            float fadeI = smoothstep(0.0, 0.012, age) * (1.0 - smoothstep(1.5, 3.4, Ri / Dd)) * (1.0 - smoothstep(0.2, 0.42, bu)) * seen;
            cutGold = max(cutGold, exp(-(px * px) / (wpx * wpx)) * gate * fadeI * 0.8);
          }
        }
        // While it is aimed and drawn the eye is held on the middle of the view: the view opens wide, as through a
        // wide lens, and toward its edges goes dark and soft, its colours parting. (Dark, not pale: the world is
        // bright, and it is the dark that makes the middle shine.)
        float cFocus = uCutDraw.x, cR = length((vUv - 0.5) * asp0), cEdge = smoothstep(0.26, 0.92, cR), cLens = cFocus * 0.3;
        if (abs(cLens) > 0.001) { vec2 lq = (at - 0.5) * asp0; float lr = dot(lq, lq); at = 0.5 + lq * (1.0 - cLens * lr) / (1.0 + cLens * 0.25) / asp0; }
        // The instant: the picture itself is cut. What lies to either side of the line is moved along it, opposite ways,
        // and a little apart, and light stands in the gap. (Less beyond the ends of the stroke, and nothing far past them.)
        // (It is shown as it will happen: what is above the cut is lifted off it, by about as much as it will really
        // have risen by then, and what is below stays; only within the stroke's own length; and only what the cut can
        // reach, so the sky, and whoever stands before the eye, are left whole.)
        if (uCutStep.w > 0.0) {
          vec2 ld = normalize(cAB + vec2(1e-5)), ln = vec2(-ld.y, ld.x) * uCutDraw.z;
          float sd = dot(cP, ln), hh = dot(cP, ld) / max(length(cAB), 1e-4), win = 1.0 - smoothstep(0.0, 0.1, max(-hh, hh - 1.0));
          float dz = textureLod(tDepth, vUv, 0.0).r, zz = 0.12 * uCutDraw.w / (uCutDraw.w - dz * (uCutDraw.w - 0.12));
          float lift = 0.024 * uCutStep.w * win * smoothstep(4.5, 6.5, zz) * (1.0 - smoothstep(85.0, 95.0, zz));
          if (sd > 0.0 && lift > 0.0002) { at -= (ln * lift + ld * lift * 0.15) / asp0; cGap = 1.0 - smoothstep(lift * 0.7, lift, sd); }
        }
        // (in the dark of the instant the picture itself is knocked about: each beat it is somewhere else, and a
        // little nearer or further)
        if (uCutFx.x > 2.5 && uCutFx.x < 3.5) { float jf = floor(uCutStep.x); at += (vec2(hash(vec2(jf, 1.0)), hash(vec2(jf, 2.0))) - 0.5) * vec2(0.016, 0.012); at = 0.5 + (at - 0.5) * (1.0 - 0.03 * hash(vec2(jf, 3.0))); }
        // (time stopping: the view swells about whoever stops it, as through a glass ball, and is drawn out from them)
        vec2 zd = (vUv - uZc.xy) * asp0; float zl = length(zd), zin = 0.0, zring = 0.0;
        if (uZc.z > 0.5) {
          float za = atan(zd.y, zd.x), zr = uZa.x + 0.012 * (vnoise(za * 4.0 + 20.0) - 0.5) + 0.006 * (vnoise(za * 11.0 + 50.0) - 0.5);
          zin = uZa.x < 0.0 ? 0.0 : 1.0 - smoothstep(zr - 0.012, zr + 0.004, zl);
          zring = uZa.x < 0.0 ? 0.0 : exp(-pow((zl - zr) / (0.014 + 0.02 * uZa.x), 2.0)) * 1.5 + exp(-abs(zl - zr) / (0.05 + 0.06 * uZa.x)) * 0.5 + exp(-pow((zl - zr * 0.4) / 0.009, 2.0)) * 0.8 * step(0.05, zr);
          float zb = uZb.x * mix(0.25, 1.0, zin);
          if (zb > 0.001) at -= zd / asp0 * zb * (1.0 - smoothstep(0.0, 0.95, zl)) * 0.55;
          // (and bent hard at the ring itself)
          if (uZa.x > 0.0) at += zd / max(zl, 1e-3) / asp0 * exp(-pow((zl - zr) / 0.05, 2.0)) * -0.035 * uZa.w;
        }
        // Heat off him: the air over and about him wavers, more above (it rises), most at his shoulders and crown; and
        // when the day burns, a low shimmer over all the ground. Only what is further than he is from the eye is bent,
        // with a soft edge, so that his own outline stays clean against it.
        if (uHz.w > 0.0 || uHzB.y > 0.0) {
          float hzd = textureLod(tDepth, vUv, 0.0).r;
          vec2 hq = (vUv - uHz.xy) * asp0 / max(uHz.z, 1e-3);
          float hzK = uHz.w * exp(-dot(hq * vec2(1.6, hq.y > 0.0 ? 0.55 : 1.4), hq * vec2(1.6, hq.y > 0.0 ? 0.55 : 1.4))) * smoothstep(uHzB.z - 0.00002, uHzB.z + 0.00008, hzd);
          hzK += uHzB.y * smoothstep(0.62, 0.15, vUv.y) * step(hzd, 0.99999);
          if (hzK > 0.0005) {
            vec2 hp = vUv * vec2(uSize.x / uSize.y, 1.0) * 26.0 + vec2(0.0, -uHzB.x * 2.2);
            vec2 wob = vec2(vnoise(hp.x + vnoise(hp.y * 1.3) * 3.0 + hp.y * 0.7), vnoise(hp.y + vnoise(hp.x * 0.9) * 3.0 + 31.0)) - 0.5;
            at += wob * 0.006 * hzK;
          }
        }
        // (the feel director's rings of bent air: several at once, each about its own place)
        for (int i = 0; i < 4; i++) {
          vec4 ia = uImpA[i]; if (ia.w <= 0.0 || uImpB[i].x > 0.5) continue;
          vec2 idd = (vUv - ia.xy) * asp0; float il = length(idd), io = (il - ia.z) / (0.015 + ia.z * 0.1);
          at -= idd / max(il, 1e-4) / asp0 * exp(-io * io) * ia.w * 0.03;
        }
        at = clamp(at, vec2(0.002), vec2(0.998));
        float cLod = cEdge * cFocus * 2.4;
        if (uPuffC.x > 0.5) {
          float pdep = textureLod(tDepth, vUv, 0.0).r, pz = uPuffC.y * uPuffC.z / (uPuffC.z - pdep * (uPuffC.z - uPuffC.y)), pT = uPuffC.w;
          vec2 pSum = vec2(0.0);
          for (int i = 0; i < 14; i++) {
            if (float(i) >= uPuffC.x) break;
            vec4 pf = uPuff[i]; vec2 pd = (vUv - pf.xy) * asp0 / pf.z; float pr = dot(pd, pd);
            if (pr > 1.0 || pz < uPuffB[i].x) continue;
            bool pSun = uPuffB[i].y >= 100.0; vec2 pq = pd * (pSun ? 7.0 : 3.0) + uPuffB[i].y;
            float pw = (1.0 - pr) * (1.0 - pr) * pf.w * (0.4 + 1.0 * sn2(pq * 0.8 + vec2(0.0, -pT * 0.5)));
            if (pSun && uPuffB[i].y < 120.0) pw *= 0.1 + 1.25 * smoothstep(0.07, 0.17, pr);
            vec2 pn = vec2(sn2(vec2(pq.x * 2.4, pq.y * 1.6 - pT * 2.3)) - 0.5, sn2(vec2(pq.x * 1.9 + 7.0, pq.y * 1.4 - pT * 2.9)) - 0.5) + 0.55 * vec2(sn2(vec2(pq.x * 6.5, pq.y * 4.0 - pT * 5.5)) - 0.5, 0.0);
            pSum += pn * pw * pf.z;
          }
          at = clamp(at + pSum * 0.1 / asp0, vec2(0.001), vec2(0.999));
        }
        // The Sun That Walks, risen (his last): he is shrouded in heat. A flame of air stands about his body, widest at
        // his arms and drawn up over him into tongues, its edge licking upward on twos as a drawn one does; all that is
        // seen through it boils, him too; its edge is lit, and thin lines of light run up inside it. What stands nearer
        // the eye than he does is left alone. (uAura: where he is on the picture, half his height there, how much.)
        float aIn = 0.0, aEdge = 0.0, aLines = 0.0;
        if (uAura.w > 0.0) {
          float adep = textureLod(tDepth, vUv, 0.0).r, az = uAuraB.y * uAuraB.z / (uAuraB.z - adep * (uAuraB.z - uAuraB.y));
          vec2 aq = (vUv - uAura.xy) * asp0 / uAura.z; float aT = uAuraB.x, aTs = floor(aT * 12.0) / 12.0;
          if (az > uAuraB.w && abs(aq.x) < 2.4 && aq.y > -1.7 && aq.y < 4.4) {
            if (uAuraPlain > 0.5) {
              // (as he always is: no flame and no light, only the air over his rock wavering, most over his shoulders
              //  and his sun, and going up off him in a plume that leans and thins)
              float pWide = 1.25 * (1.0 - 0.5 * smoothstep(0.2, 3.4, aq.y)) * (0.55 + 0.45 * smoothstep(-1.4, -0.2, aq.y));
              float pM = abs(aq.x + 0.3 * (sn2(vec2(aq.y * 0.9 - aT * 0.5, 3.0)) - 0.5) * max(aq.y, 0.0)) / max(pWide, 0.05);
              float pTop = 2.5 + 0.9 * sn2(vec2(aq.x * 2.0 + 3.0, aT * 0.6));
              float pUp = (1.0 - smoothstep(pTop * 0.45, pTop, aq.y)) * smoothstep(-1.6, -0.9, aq.y) * (0.4 + 0.6 * smoothstep(-0.8, 0.7, aq.y));
              float pIn = (1.0 - smoothstep(0.35, 1.0, pM)) * pUp * uAura.w;
              vec2 pW = vec2(sn2(vec2(aq.x * 15.0, aq.y * 8.0 - aT * 5.5)) - 0.5, sn2(vec2(aq.x * 11.0 + 9.0, aq.y * 6.5 - aT * 7.0)) - 0.5) + 0.6 * vec2(sn2(vec2(aq.x * 34.0, aq.y * 19.0 - aT * 11.0)) - 0.5, 0.0);
              at = clamp(at + pW * pIn * 0.07 * uAura.z / asp0, vec2(0.001), vec2(0.999));
            } else {
            float aWide = 1.12 * (1.0 - 0.55 * smoothstep(-0.2, 2.6, aq.y)) * (0.5 + 0.5 * smoothstep(-1.4, -0.3, aq.y));
            float aLick = sn2(vec2(aq.x * 2.2 + 5.0, aq.y * 1.7 - aTs * 4.5)) * 0.65 + sn2(vec2(aq.x * 5.5, aq.y * 3.6 - aTs * 8.0)) * 0.35;
            float aM = abs(aq.x) / max(aWide, 0.05) + (aLick - 0.5) * 0.6;
            float aTop = 1.7 + 1.7 * sn2(vec2(aq.x * 3.0 + 3.0, aTs * 2.2));
            float aUp = (1.0 - smoothstep(aTop * 0.5, aTop, aq.y)) * smoothstep(-1.55, -1.15, aq.y);
            aIn = (1.0 - smoothstep(0.78, 1.0, aM)) * aUp * uAura.w;
            aEdge = smoothstep(0.66, 0.92, aM) * (1.0 - smoothstep(0.92, 1.03, aM)) * aUp * uAura.w;
            aLines = smoothstep(0.76, 0.95, sn2(vec2(aq.x * 26.0, aq.y * 0.9 - aT * 7.0))) * smoothstep(0.35, 0.7, sn2(vec2(aq.x * 9.0 + 4.0, aq.y * 1.6 - aT * 9.0))) * aIn;
            vec2 aW = vec2(sn2(vec2(aq.x * 8.0, aq.y * 4.5 - aT * 6.5)) - 0.5, sn2(vec2(aq.x * 6.0 + 9.0, aq.y * 3.5 - aT * 8.0)) - 0.5);
            at = clamp(at + (aW * (aIn + 0.7 * aEdge) * 0.09 - vec2(0.0, 0.012 * aIn)) * uAura.z / asp0, vec2(0.001), vec2(0.999));
            }
          }
        }
        vec3 c = textureLod(tDrawn, at, cLod).rgb;
        float zown = 1.0 - smoothstep(0.04, 0.3, textureLod(tDrawn, at, 0.0).a);
        // (what the feel director keeps from its grey, ink, white and dark: his warnings, his blows, what he throws)
        float prot = zown * uProt;
        // (and its blurs drawn in toward a place, short: never over what is kept)
        for (int i = 0; i < 4; i++) {
          vec4 ia = uImpA[i]; if (ia.w <= 0.0 || uImpB[i].x < 0.5) continue;
          vec2 izq = (ia.xy - at) * ia.w * 0.05 * smoothstep(0.08, 0.45, length((at - ia.xy) * asp0)); vec3 iacc = vec3(0.0); float ij = hash(gl_FragCoord.xy + float(i) * 5.0);
          for (int j = 0; j < 8; j++) iacc += textureLod(tDrawn, clamp(at + izq * ((float(j) + ij) / 8.0), vec2(0.002), vec2(0.998)), 0.0).rgb;
          c = mix(c, iacc / 8.0, 1.0 - prot);
        }
        if (uZc.z > 0.5 && uZb.y > 0.002) {
          float zj = hash(gl_FragCoord.xy + 7.0), zk = uZb.y * smoothstep(0.03, 0.4, zl) * mix(0.75, 1.0, zin); vec2 zq = (uZc.xy - at) * zk; vec3 acc = vec3(0.0);
          for (int i = 0; i < 9; i++) acc += textureLod(tDrawn, clamp(at + zq * ((float(i) + zj) / 9.0), vec2(0.002), vec2(0.998)), 0.0).rgb;
          c = mix(c, acc / 9.0, 1.0 - zown * 0.8);
        }
        // (the colours part toward the edge of the view: as it is aimed, and as it comes back from the instant)
        float cSplit = uCutFx.w + cFocus * cEdge * 2.6 + uAberr * (0.3 + 1.2 * cR);
        if (cSplit > 0.0) { vec2 fo = (vUv - 0.5) * min(cSplit, 2.6) * 0.009; c.r = textureLod(tDrawn, clamp(at + fo, vec2(0.002), vec2(0.998)), cLod).r; c.b = textureLod(tDrawn, clamp(at - fo, vec2(0.002), vec2(0.998)), cLod).b; }
        if (cFocus > 0.0) { float cl = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(cl), cEdge * cFocus * 0.35) * (1.0 - cFocus * 0.86 * pow(cEdge, 1.25)); c *= 1.0 + 0.1 * cFocus * (1.0 - cEdge); }
        if (abs(cutWave) > 0.002) {
          c.r = textureLod(tDrawn, clamp(1.0 - abs(1.0 - abs(at - cutDisp * cutSplitK)), vec2(0.002), vec2(0.998)), 0.0).r;
          c.b = textureLod(tDrawn, clamp(1.0 - abs(1.0 - abs(at + cutDisp * cutSplitK)), vec2(0.002), vec2(0.998)), 0.0).b;
          c += (0.5 + 0.5 * cos(6.2832 * (cutWave * 1.6 + vec3(0.0, 0.33, 0.67)))) * abs(cutWave) * 0.07;
        }
        // (the ball of glass: a little light held in it, and a bright line round its edge)
        if (domeIn + domeRim > 0.0) c = c * (1.0 + 0.1 * domeIn) + vec3(1.0, 0.96, 0.86) * domeRim;
        // (and for a moment after, the day is pale, as if the light had been knocked out of it)
        if (uCutWorldN.w > 0.0) { float hl = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(hl) * 1.1 + vec3(0.24, 0.2, 0.12), uCutWorldN.w * 0.3); }
        // time wound back: the colours part, more toward the edge of the view, and the picture is drawn out along the way to its middle
        if (uRewind > 0.0) {
          vec2 rd = at - 0.5, off = rd * length(rd * asp0) * 0.03 * uRewind; vec3 acc = vec3(0.0);
          for (int i = 0; i < 4; i++) { float k = float(i) / 3.0; acc += vec3(textureLod(tDrawn, at - off * (0.5 + k), 0.0).r, textureLod(tDrawn, at - off * k * 0.5, 0.0).g, textureLod(tDrawn, at + off * (0.4 + k), 0.0).b); }
          c = mix(c, acc * 0.25, min(1.0, uRewind * 1.4));
        }
        // (and all that is seen is drawn out toward it)
        if (uHoleB.z > 0.0 && hworld > 0.5) { vec2 to = (uHole.xy - at) * uHoleB.z; vec3 acc = c; float got = 1.0, hj = hash(gl_FragCoord.xy + 3.0); for (int i = 0; i < 10; i++) { vec2 q = at + to * (float(i) + hj) * 0.1; float back = step(0.011, textureLod(tDepth, q, 0.0).r); acc += textureLod(tDrawn, q, 0.0).rgb * back; got += back; } c = acc / got; }
        if (bend > 0.01) c.r = textureLod(tDrawn, at - (sd / max(sl, 1e-4)) / asp0 * bend * 0.012, 0.0).r;
        // --- shafts of sun ---
        if (uSunUv.z > 0.0) {
          vec2 asp = vec2(uSize.x / uSize.y, 1.0), to = uSunUv.xy - vUv;
          float acc = 0.0, j = hash(gl_FragCoord.xy);
          for (int i = 0; i < 24; i++) {
            vec2 uv = vUv + to * ((float(i) + j) / 24.0);
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
            // (open sky, near the sun: light comes from there)
            acc += step(0.9999999, textureLod(tDepth, uv, 0.0).r) * exp(-length((uv - uSunUv.xy) * asp) * 3.2);
          }
          // (under the Ashen King's eclipse the disc itself is black: the light streams from round it, not from it)
          float discK = uAsh.x > 0.0 ? smoothstep(0.03, 0.05, length((vUv - uSunUv.xy) * asp) / max(uAsh.x, 0.001) * 0.62) : 1.0;
          c += uSunCol * (acc / 24.0) * uSunUv.z * 0.5 * mix(1.0, discK, min(uAsh.x * 1.6, 1.0));
        }
        // --- glow ---
        vec3 glow = vec3(0.0);
        for (int i = 2; i <= 6; i++) glow += max(textureLod(tDrawn, vUv, float(i)).rgb - 0.95, 0.0) * (i < 4 ? 0.14 : 0.22);
        c += glow * (0.55 + 0.3 * uHeat);
        // the hole itself: nothing; with the last light that gets round it as a thin bright ring at its edge
        if (hback > 0.5) {
          float hpx = 1.5 / uSize.y, ho = (hl - uHoleB.x * 1.07) / (uHoleB.x * 0.04 + hpx);
          c *= smoothstep(uHoleB.x - hpx, uHoleB.x + hpx, hl);
          c += (vec3(3.4, 2.9, 2.4) * exp(-ho * ho) + uHoleTint * exp(-max(hl - uHoleB.x, 0.0) / (uHoleB.x * 0.7)) * 0.3 * step(uHoleB.x, hl)) * uHole.w;
        }
        // by a fire everything is seen a little through its light
        // (the eye closes down for it: all else is darker and redder, and the fire itself still white)
        c *= mix(vec3(1.0), vec3(0.76, 0.6, 0.52), uHeat);
        // a great spell being gathered: the day goes dark and red, and only what burns keeps its light
        float dl = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // (stopped time drains the colour from everything but what is warm: fire, embers and red flowers keep theirs)
        float warm = uDoomWarm * smoothstep(0.25, 0.6, (c.r - c.b) / max(c.r, 0.001)) * smoothstep(0.0, 0.25, (c.r - c.g) / max(c.r, 0.001)) * smoothstep(0.015, 0.06, c.r);
        c = mix(c, dl * uDoomCol + c * uDoomKeep, uDoom * (1.0 - prot) * (1.0 - smoothstep(1.5, 3.0, dl)) * (1.0 - 0.9 * warm) * (uWave > 8.0 ? 1.0 : 1.0 - smoothstep(uWave - 0.2, uWave, length((vUv - 0.5) * asp0))));
        // The Shrine, from inside it (shrine.js): what stands in it is nearly black, and cold, so that the red over it
        // and the light of its cuts are all the colour there is; what is red keeps its red; and mist lies on its floor
        // out toward its wall. (Only what is inside it: its wall, and what is beyond, are left as they were drawn.)
        if (uShrineB.x > 0.0) {
          vec4 zq = uShrineInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 zd = normalize(zq.xyz / zq.w - uShrineCam);
          vec4 zf = uShrineInvVP * vec4(0.0, 0.0, 1.0, 1.0); vec3 zfw = normalize(zf.xyz / zf.w - uShrineCam);
          float zdep = textureLod(tDepth, vUv, 0.0).r, zz = uShrineNF.x * uShrineNF.y / (uShrineNF.y - zdep * (uShrineNF.y - uShrineNF.x));
          vec3 zw = uShrineCam + zd * (zz / max(dot(zd, zfw), 0.05)) - uShrine.xyz;
          // Its floor of water (which gives nothing to the picture's alpha: that is how it is known here). What stands
          // in it is seen in it: back along the look thrown off the water, a few steps, each further than the last,
          // until something is nearer the eye than the step is; and what is drawn there is put in the water.
          if (uShrineB.y > 0.5 && zd.y < -0.02 && textureLod(tDrawn, vUv, 0.0).a < 0.5) {
            vec3 zp = zw + uShrine.xyz;
            // (the water is never quite still)
            vec2 zwob = vec2(sin(zp.x * 2.3 + zp.z * 1.1 + uShrineB.z * 1.7), sin(zp.z * 2.7 - zp.x * 0.9 - uShrineB.z * 1.3)) * 0.02;
            vec3 zr = normalize(vec3(zd.x + zwob.x, -zd.y, zd.z + zwob.y));
            float zt = 0.3, zt0 = 0.0, zhit = 0.0; vec2 zuv = vUv;
            for (int i = 0; i < 18; i++) {
              vec3 zq3 = zp + zr * zt;
              if (length(zq3 - uShrine.xyz) > uShrine.w * 0.95) break;
              vec4 zc = uShrineVP * vec4(zq3, 1.0); if (zc.w <= 0.0) break;
              vec2 zs = zc.xy / zc.w * 0.5 + 0.5; if (zs.x < 0.0 || zs.x > 1.0 || zs.y < 0.0 || zs.y > 1.0) break;
              float zsz = uShrineNF.x * uShrineNF.y / (uShrineNF.y - textureLod(tDepth, zs, 0.0).r * (uShrineNF.y - uShrineNF.x)), zqz = dot(zq3 - uShrineCam, zfw);
              if (zsz < zqz - 0.04 && zqz - zsz < 1.2 + 0.3 * zt && textureLod(tDrawn, zs, 0.0).a > 0.5) {
                // (found: and where, more nearly, between the last step and this)
                float za = zt0, zb = zt;
                for (int j = 0; j < 5; j++) {
                  float zm = 0.5 * (za + zb); vec3 zq4 = zp + zr * zm; vec4 zc4 = uShrineVP * vec4(zq4, 1.0); vec2 zs4 = zc4.xy / zc4.w * 0.5 + 0.5;
                  if (uShrineNF.x * uShrineNF.y / (uShrineNF.y - textureLod(tDepth, zs4, 0.0).r * (uShrineNF.y - uShrineNF.x)) < dot(zq4 - uShrineCam, zfw) - 0.04) { zb = zm; zs = zs4; } else za = zm;
                }
                zhit = smoothstep(0.0, 0.05, zs.y) * (1.0 - smoothstep(0.93, 1.0, zs.y)) * smoothstep(0.0, 0.04, zs.x) * (1.0 - smoothstep(0.96, 1.0, zs.x)); zuv = zs; break;
              }
              zt0 = zt;
              zt *= 1.33;
            }
            if (zhit > 0.0) c = mix(c, textureLod(tDrawn, zuv, 0.0).rgb, zhit * (0.3 + 0.7 * pow(1.0 - clamp(-zd.y, 0.0, 1.0), 3.0)) * 0.9);
          }
          float zin = 1.0 - smoothstep(0.93, 0.99, length(zw) / uShrine.w), zl = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float zred = smoothstep(0.5, 0.8, (c.r - max(c.g, c.b)) / max(c.r, 0.001)) * smoothstep(0.02, 0.1, c.r);
          vec3 zg = mix(zl * vec3(0.07, 0.2, 0.22), c, max(zred, smoothstep(1.3, 2.6, zl)));
          float zmist = smoothstep(0.4, 0.98, length(zw.xz) / uShrine.w) * exp(-max(zw.y, 0.0) / (0.06 * uShrine.w));
          zg = mix(zg, vec3(0.2, 0.33, 0.36), zmist * 0.6 * (uShrineB.y > 0.5 ? 0.03 : 1.0));
          c = mix(c, zg, uShrineB.x * zin);
        }
        // the Ten Shadows: the colour goes out of everything, the sky too, and much of the light, toward a cold grey
        // (the feel director's grey never takes what is kept; its colour returning, more than it was, takes all)
        { float gk = uGloom > 0.0 ? uGloom * (1.0 - prot) : uGloom, gl = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, vec3(gl) * vec3(0.86, 0.9, 1.04), gk * 0.82); c *= 1.0 - 0.58 * gk * smoothstep(-0.2, 1.0, gl) - 0.2 * gk; }
        // (time stopping: the edge of that wave, as it goes out from the middle of the view)
        if (uWave < 8.0) { float wd = (length((vUv - 0.5) * asp0) - uWave) / 0.018; c += vec3(1.0, 0.85, 0.55) * exp(-wd * wd) * 0.5 * (1.0 - uWave / 1.5); }
        if (uDust.w > 0.0) {
          vec4 dq = uDustInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dd = normalize(dq.xyz / dq.w - uDustCam);
          vec4 df = uDustInvVP * vec4(0.0, 0.0, 1.0, 1.0); vec3 dfw = normalize(df.xyz / df.w - uDustCam);
          float ddep = textureLod(tDepth, vUv, 0.0).r, dzz = uDustNF.x * uDustNF.y / (uDustNF.y - ddep * (uDustNF.y - uDustNF.x)), tEnd = dzz / max(dot(dd, dfw), 0.05);
          vec3 oo = uDustCam - uDust.xyz; float Rw = uDust.w, Tk = uDustB.x;
          vec2 so = dustBall(oo, dd, Rw), si = dustBall(oo, dd, max(Rw - Tk, 0.01));
          float od = 0.0, pale = 0.0, jit = hash(gl_FragCoord.xy + 7.0);
          for (int seg = 0; seg < 2; seg++) {
            if (seg == 1 && si.x >= si.y) break;
            float a0 = seg == 0 ? max(so.x, 0.0) : max(si.y, 0.0), a1 = min(seg == 0 ? (si.x < si.y ? si.x : so.y) : so.y, tEnd);
            if (a1 <= a0) continue;
            // (looked at closely where it is thick, which is just behind its front: the steps along the way are
            // short at whichever end of this stretch is nearer the front, and longer and longer away from it)
            float len = a1 - a0; bool atA = length(oo + dd * a0) > length(oo + dd * a1);
            for (int i = 0; i < 9; i++) {
              float ua = float(i) / 9.0, ub = float(i + 1) / 9.0, um = (float(i) + jit) / 9.0, st = len * (ub * ub - ua * ua), tq = len * um * um;
              vec3 pp = oo + dd * (atA ? a0 + tq : a1 - tq); float rr = max(length(pp), 0.01), sb = Rw - rr;
              float dn = smoothstep(0.0, 0.9, sb) * exp(-sb / (Tk * 0.4));
              // (not even: it is torn, in streaks that lie along the way it goes)
              dn *= 0.35 + 0.65 * (vnoise(pp.x / rr * 13.0 + sb * 0.2) + vnoise(pp.z / rr * 13.0 - sb * 0.16 + 5.0)) * (0.6 + 0.6 * vnoise(pp.y * 0.45 + pp.x / rr * 37.0));
              dn *= 0.22 + 0.78 * exp(-max(pp.y + uDust.y - uDustB.z, 0.0) / uDustB.w);
              od += dn * st; pale += dn * st * exp(-sb / 2.2);
            }
          }
          float cover = 1.0 - exp(-od * uDustB.y);
          vec3 dustC = mix(vec3(0.5, 0.41, 0.3), vec3(0.93, 0.88, 0.78), clamp(pale / max(od, 1e-3), 0.0, 1.0) * 0.7);
          c = mix(c, dustC * (0.9 + 0.25 * jit), cover * 0.98);
        }
        if (uAura.w > 0.0) c += uAuraCol * (aEdge * 0.55 + aLines * 0.4 + aIn * 0.05) + vec3(1.0, 0.96, 0.88) * aEdge * aLines * 0.5;
        if (uSearB.y > 0.0) {
          float nl = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = c * (1.0 + 0.3 * uSearB.y) * mix(vec3(1.0), vec3(1.08, 0.99, 0.82), uSearB.y) + vec3(1.0, 0.78, 0.36) * 0.2 * smoothstep(0.45, 1.1, nl) * uSearB.y;
          c += vec3(1.0, 0.72, 0.3) * exp(-length((vUv - uSear.xy) * asp0) / max(uSear.z * 1.6, 0.06)) * 0.1 * uSearB.y * uSearB.z;
        }
        // a blast's light is on everything: shade goes red-brown and the whole of what is seen is lifted toward its orange
        c = mix(c, c * vec3(0.55, 0.25, 0.16), min(1.0, uBlaze * 1.2) * (1.0 - smoothstep(1.2, 2.6, dl))) + vec3(1.0, 0.33, 0.08) * min(uBlaze, 1.2) * 0.6;
        // His day: the colour drains out of all that does not burn (embers, fire and his fissures keep theirs, and stand
        // out), the shade goes to the cold violet of ash and what is lit to a low red-gold; burning, the shade warms too.
        if (uAsh.x > 0.001) {
          float al = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float hot = smoothstep(0.25, 0.65, (c.r - c.b) / max(c.r, 0.001)) * smoothstep(0.45, 1.1, c.r);
          vec3 g = mix(vec3(al), c, 0.32 + 0.68 * hot);
          vec3 lo = mix(vec3(0.78, 0.8, 1.12), vec3(0.88, 0.7, 0.78), uAsh.y), hi = mix(vec3(1.16, 0.95, 0.78), vec3(1.25, 0.86, 0.62), uAsh.y);
          g *= mix(lo, hi, smoothstep(0.02, 0.6, al));
          c = mix(c, g, uAsh.x);
        }
        // --- seen ---
        c *= 1.02;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c *= (1.0 + l / 9.0) / (1.0 + l * 0.62);
        l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, 1.16);
        c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
        // a little more depth in the darks, and the corners eased
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
        // time stopping, and stopped: whoever stops it, and what stands by them, keep their own colours
        if (uZc.z > 0.5) {
          vec3 still = stopped(c), neg = turned(c, uZa.z);
          vec3 inC = mix(mix(c, still, uZb.w), neg, uZa.y), outC2 = mix(c, still, uZb.z);
          vec3 z = mix(outC2, inC, zin);
          // (theirs: gold, whatever is done to the rest; only at its height are they turned about with it)
          z = mix(z, mix(c, neg, uZa.y * zin * 0.35) * 1.04, zown);
          c = z + (vec3(1.0, 0.98, 1.0) * zring) * uZa.w;
          c = clamp(c, 0.0, 1.4);
        }
        // the instant it lands: ink. Black and white and nothing between, with rays from the place, then the same turned about.
        vec3 cKept = c;
        if (uInk > 1.5) {
          // (feel/vfx2: the feel director's flat frames of a break: 2 one black frame, 3 one white; what is kept stays)
          c = mix(uInk > 2.5 ? vec3(0.97, 0.95, 0.9) : vec3(0.008, 0.006, 0.01), cKept, prot);
        } else if (uInk != 0.0 && uInkLine > 0.5) {
          // (the feel director's: a frame drawn, not turned about. feel/vfx2: its lines from the depth alone, where a
          // shape stands in front of another (a step) or a surface folds (a crease), never from the light; nothing hatched;
          // foliage (green, as drawn) left out, so that the grass is not a scribble. Its deepest shade laid flat. Ink on
          // paper, then paper on ink. What is kept (his fissures, his blows) stays in colour.)
          vec2 lpx = 1.5 / uSize; vec3 LW = vec3(0.2126, 0.7152, 0.0722);
          float z0 = INKZ(at), zl = INKZ(at - vec2(lpx.x, 0.0)), zr = INKZ(at + vec2(lpx.x, 0.0)), zd = INKZ(at - vec2(0.0, lpx.y)), zu = INKZ(at + vec2(0.0, lpx.y));
          // (a step: one side much further than the other; a thin thing, nearer than both its sides, is not one)
          float stepK = max(abs(zr - zl), abs(zu - zd)) / max(z0, 0.1), thin = max(min(zl, zr), min(zu, zd)) - z0;
          float sil = smoothstep(0.07, 0.16, stepK) * (1.0 - smoothstep(0.02, 0.06, thin / max(z0, 0.1)));
          float crease = smoothstep(0.012, 0.03, max(abs(zl + zr - 2.0 * z0), abs(zu + zd - 2.0 * z0)) / max(z0, 0.1));
          float sky = step(0.9999, textureLod(tDepth, at, 0.0).r);
          vec3 d0 = textureLod(tDrawn, at, 0.0).rgb;
          float leaf = smoothstep(0.0, 0.035, d0.g - max(d0.r, d0.b) * 0.95);
          float l0 = dot(d0, LW), lumS = pow(clamp(l0 * 1.5 / (1.0 + l0), 0.0, 1.0), 0.4545);
          float inkFlat = (1.0 - smoothstep(0.07, 0.11, lumS)) * (1.0 - leaf);
          float inkK = max(max(sil, crease * 0.9) * (1.0 - leaf) * (1.0 - sky), inkFlat);
          vec3 paper = vec3(0.94, 0.91, 0.85), dark = vec3(0.045, 0.035, 0.045);
          c = (uInk > 0.0 ? mix(paper, dark, inkK) : mix(dark, paper, inkK)) * mix(vec3(1.0), uInkTint, 0.5);
          c = mix(c, cKept, prot);
        } else if (uInk != 0.0) {
          float k = smoothstep(0.3, 0.36, dot(c, vec3(0.299, 0.587, 0.114))), cell = floor(atan(sd.y, sd.x) * 44.0);
          float ray = step(0.74, hash(vec2(cell, 3.0))) * smoothstep(0.3, 0.42, sl - 0.3 * hash(vec2(cell, 9.0)));
          // (and the burst itself: a hard disc of light at the place)
          k = max(k, 1.0 - smoothstep(0.0, 0.006, sl - (uInk > 0.0 ? 0.07 : 0.13)));
          k = mix(k, 1.0 - k, ray);
          c = (uInk > 0.0 ? vec3(k) : vec3(1.0 - k)) * uInkTint;
          c = mix(c, cKept, prot);
        } else c = mix(c, vec3(1.0, 0.97, 0.9), uWhite * (1.0 - prot));
        c *= 1.0 - min(0.3 + 0.25 * uDoom + uAsh.z, 0.92) * pow(length(vUv - 0.5) * 1.25, 3.0);
        if (uAsh.w > 0.0) c += (hash(gl_FragCoord.xy + fract(uHzB.x * 7.13) * 91.0) - 0.5) * 0.045 * uAsh.w;
        // The Cleave's instant: (1) two colours, frozen, light cracking in at the edge of the view; (2) turned about:
        // white, with what is dark in black; (3) black, with white streaks bursting from the line; (4) back again
        // from white with black streaks. And as it is let go, a thin ring round the view.
        // The Cleave's own colours: the indigo and the parchment gold of the game's circles and its frames.
        // (or, struck by the Shrine, its own: black, and red)
        vec3 INDIGO = mix(vec3(0.055, 0.04, 0.12), vec3(0.018, 0.004, 0.006), uCutPal), VIOLET = mix(vec3(0.3, 0.22, 0.5), vec3(0.32, 0.02, 0.03), uCutPal), GOLD = mix(vec3(0.96, 0.84, 0.56), vec3(0.95, 0.1, 0.07), uCutPal), LIGHT = mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.32, 0.24), uCutPal);
        // (after: the rings, written in gold, on a shade of their own so that they are read against a bright day)
        if (cutBand > 0.0) c = mix(c, c * 0.42 + INDIGO * 0.5, min(cutBand * 0.72, 0.8));
        if (cutGold > 0.0) { c = mix(c, GOLD, min(cutGold, 1.0)); c += LIGHT * max(cutGold - 1.0, 0.0) * 0.5; }
        // The instant, in its own beats (cleave.js): (1) the day in two colours, indigo and gold, and light spilling
        // from the line; (2) a blink of light, all that is dark in indigo; (3) the dark: the world in indigo, its edges
        // drawn in gold, parted along the line with light in the gap and slivers of gold thrown from it; (4) the day
        // coming back through gold.
        if (uCutFx.x > 0.5) {
          float mode = uCutFx.x, lum = dot(c, vec3(0.299, 0.587, 0.114)), ky = uCutFx.y, fs = uCutStep.x, fo = floor(uCutStep.x);
          // (what the view holds, as lines: where its light changes sharply)
          vec2 px = 1.6 / uSize; float l1 = dot(textureLod(tDrawn, at + vec2(px.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l2 = dot(textureLod(tDrawn, at - vec2(px.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l3 = dot(textureLod(tDrawn, at + vec2(0.0, px.y), 0.0).rgb, vec3(0.3, 0.59, 0.11)), l4 = dot(textureLod(tDrawn, at - vec2(0.0, px.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
          float lines = smoothstep(0.3, 0.6, abs(l1 - l2) + abs(l3 - l4));
          vec2 ld = normalize(cAB + vec2(1e-5)), ln = vec2(-ld.y, ld.x);
          float sd = dot(cP, ln), hh = dot(cP, ld) / max(length(cAB), 1e-4), win = 1.0 - smoothstep(0.0, 0.45, max(-hh, hh - 1.0));
          float core = (1.0 - smoothstep(0.0022, 0.006, abs(sd))) * win;
          // (slivers: long thin splinters of light thrown off the line to both sides, lying mostly along it, further off
          // each frame; and here and there a four-pointed glint)
          float sliver = 0.0;
          for (int i = 0; i < 22; i++) {
            float fi = float(i), re = mod(fi, 2.0) > 0.5 ? fo * 1.7 : 0.0, h1 = hash(vec2(fi, 3.3 + re)), h2 = hash(vec2(fi, 8.1 + re)), sgn = h2 < 0.5 ? -1.0 : 1.0;
            vec2 pc = cAB * (0.04 + 0.92 * h1) + ln * sgn * (0.006 + (0.02 + 0.2 * fract(h2 * 7.0) * fract(h2 * 7.0)) * ky) + ld * (hash(vec2(fi, 12.7)) - 0.5) * 0.05 * ky;
            float tilt = (hash(vec2(fi, 5.5)) - 0.5) * 1.1 + sgn * 0.3 * ky + (hash(vec2(fi, fs)) - 0.5) * 0.25;
            vec2 dr = ld * cos(tilt) + ln * sin(tilt), q = cP - pc;
            float x = dot(q, dr), y = dot(q, vec2(-dr.y, dr.x)), len = 0.02 + 0.075 * hash(vec2(fi, 6.6)), wid = 0.002 + 0.0042 * hash(vec2(fi, 7.7));
            if (mod(fi, 5.0) > 3.5) sliver = max(sliver, max(step(abs(x) / (len * 0.55) + abs(y) / (wid * 0.7), 1.0), step(abs(y) / (len * 0.55) + abs(x) / (wid * 0.7), 1.0)));
            else sliver = max(sliver, step(abs(x) / len + abs(y) / wid, 1.0));
          }
          // (a burst of rays from the middle of the cut, long along it and short across, every ray new each beat)
          vec2 bq = cP - cAB * 0.5; float br = length(bq), ba = atan(dot(bq, ln), dot(bq, ld)), bt = ba / 6.2832 * 120.0 + hash(vec2(fo, 7.0));
          float rid = floor(bt), rh = hash(vec2(rid, fo + 9.0)), rr = (0.04 + 0.62 * rh * rh) * (0.22 + 0.78 * abs(cos(ba))) * (0.75 + 0.45 * ky);
          float burst = step(0.004, br) * step(br, rr) * step(0.3, rh) * step(abs(fract(bt) - 0.5) * 2.0, (0.25 + 0.6 * hash(vec2(rid, 3.0))) * (1.0 - br / rr));
          burst = max(burst, exp(-br / 0.016));
          if (mode < 1.5) {
            float tone = smoothstep(0.2, 0.26, lum) + smoothstep(0.55, 0.62, lum);
            c = tone < 1.0 ? mix(INDIGO, VIOLET, tone) : mix(VIOLET, GOLD, tone - 1.0);
            c = mix(c, INDIGO * 0.7, lines * 0.45);
            // light from the line: a sheet of it to both sides, in rays, wider at the second beat
            float ray = 0.75 + 0.25 * step(0.5, hash(vec2(floor(hh * 70.0), 2.0 + fs)));
            c = mix(c, LIGHT, exp(-abs(sd) / ((0.012 + 0.07 * ky) * ray)) * win * 0.9);
            c = mix(c, vec3(1.0), core);
          } else if (mode < 2.5) {
            // A blink of light, and the world is still there in it: what is dark in the view stays, as flat shapes of
            // indigo; what is half dark, as indigo hatched across; and the edges of things as thin lines. (All light,
            // it was the world gone for an instant, and the cut had nothing to be a cut of.) The blink after the dark
            // keeps less, and has the burst in it, dark on light.
            float after = step(0.6, ky), d0 = after > 0.5 ? 0.23 : 0.31, d1 = after > 0.5 ? 0.36 : 0.47;
            float fha = 0.9 + 1.4 * hash(vec2(fo, 6.0)), fhatch = step(0.5, fract((gl_FragCoord.x * cos(fha) + gl_FragCoord.y * sin(fha)) * (1080.0 / uSize.y) / 6.0));
            float shade = 1.0 - smoothstep(d0, d0 + 0.03, lum), half_ = (1.0 - smoothstep(d1, d1 + 0.03, lum)) * fhatch;
            c = mix(LIGHT, INDIGO, max(shade, half_ * 0.85));
            c = mix(c, mix(INDIGO, VIOLET, 0.35), lines * (after > 0.5 ? 0.35 : 0.6) * (1.0 - shade));
            c = mix(c, INDIGO, max(max(sliver, core), after * burst * 0.9));
          } else if (mode < 3.5) {
            // The dark, and no two beats of it alike. One beat the world is its edges, drawn in gold; the next it is
            // what was bright in it, as shards of gold hatched across, the hatching laid a new way; and so on by turns,
            // the dark itself deeper or paler. And from the middle of the cut a burst of rays, long along the cut and
            // short across it, every ray new each beat.
            float odd = mod(fo, 2.0), edges = smoothstep(0.15, 0.4, abs(l1 - l2) + abs(l3 - l4));
            c = mix(vec3(0.02, 0.014, 0.05), VIOLET * (0.48 + 0.26 * hash(vec2(fo, 4.0))), smoothstep(0.1, 0.8, lum));
            if (odd < 0.5) c = mix(c, GOLD * 0.9, edges * 0.8);
            else {
              float th = 0.36 + 0.2 * hash(vec2(fo, 5.0)), ha = 0.5 + 2.2 * hash(vec2(fo, 6.0));
              float hatch = step(0.4, fract((gl_FragCoord.x * cos(ha) + gl_FragCoord.y * sin(ha)) * (1080.0 / uSize.y) / 5.5));
              // (in long splinters lying the way of the hatching, here and there: the frame stays dark)
              vec2 hu = vUv * asp0, hv = vec2(dot(hu, vec2(cos(ha), sin(ha))), dot(hu, vec2(-sin(ha), cos(ha))));
              float srow = floor(hv.y * 30.0 + fo * 2.7), scol = floor(hv.x * 2.4 + hash(vec2(srow, fo)) * 7.0), sx = fract(hv.x * 2.4 + hash(vec2(srow, fo)) * 7.0);
              // (each splinter thin, and pointed at both ends)
              float strip = step(0.68, hash(vec2(scol, srow) + fo)) * step(abs(fract(hv.y * 30.0 + fo * 2.7) - 0.5) * 2.0, 4.0 * sx * (1.0 - sx));
              c = mix(c, GOLD * 0.88, smoothstep(th, th + 0.03, lum) * hatch * strip * 0.85);
              c = mix(c, GOLD * 0.9, edges * 0.3);
            }
            c += GOLD * exp(-abs(sd) / (0.018 + 0.03 * hash(vec2(fo, 8.0)))) * win * 0.35;
            c = mix(c, LIGHT, max(max(max(sliver, core), cGap), burst));
          } else {
            c = mix(LIGHT, mix(c, GOLD, 0.35 * (1.0 - ky)), smoothstep(0.0, 1.0, ky));
            c = mix(c, LIGHT, cGap);
          }
        }
        // The game's circle round the view, from the instant it is let go: written round in two frames, turning a
        // notch each beat; gold, and indigo over the blinks of light.
        if (uCutStep.y > 0.5) {
          vec2 qc = (vUv - 0.5) * asp0 / 0.47; float rn = length(qc);
          if (rn > 0.66 && rn < 1.03) {
            float written = uCutStep.y < 1.5 ? uCutFx.z : 1.0, aa = fract(atan(qc.x, qc.y) / 6.2832);
            float I = sgBand(qc, rn, floor(uCutStep.x) * 0.26, (1.0 / uSize.y) / 0.47, 0.013) * step(aa, written);
            c = mix(c, uCutStep.y > 2.5 ? INDIGO : mix(GOLD, LIGHT, 0.4), min(I, 1.0));
          }
        }
        if (uNova.x > 0.5) {
          float nm = uNova.x, nf = floor(uNova.z), nlum = dot(c, vec3(0.299, 0.587, 0.114));
          vec2 npx = 1.6 / uSize; float n1 = dot(textureLod(tDrawn, at + vec2(npx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n2 = dot(textureLod(tDrawn, at - vec2(npx.x, 0.0), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n3 = dot(textureLod(tDrawn, at + vec2(0.0, npx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11)), n4 = dot(textureLod(tDrawn, at - vec2(0.0, npx.y), 0.0).rgb, vec3(0.3, 0.59, 0.11));
          float nedge = smoothstep(0.15, 0.4, abs(n1 - n2) + abs(n3 - n4));
          vec2 nq = (vUv - uNovaAt.xy) * asp0; float nr = length(nq), na = atan(nq.y, nq.x), nR = uNovaAt.z;
          // (rays from the place, every one new each beat: some long, some short, each a wedge that widens as it goes; they leave a ragged disc clear about the place)
          float nbt = na / 6.2832 * 84.0 + hash(vec2(nf, 7.0)), nid = floor(nbt), nh = hash(vec2(nid, nf + 9.0)), nw = abs(fract(nbt) - 0.5) * 2.0;
          float nfrom = nR * (0.9 + 2.6 * nh * nh), nray = step(0.42, nh) * step(nw, 0.18 + 0.7 * hash(vec2(nid, nf + 3.0))) * step(nfrom, nr) * smoothstep(nfrom, nfrom + nR * 0.6, nr);
          // (and finer ones between, far out: lines of speed at the edges of the view)
          float nbt2 = na / 6.2832 * 260.0 + hash(vec2(nf, 17.0)), nid2 = floor(nbt2), nh2 = hash(vec2(nid2, nf + 5.0));
          float nfine = step(0.6, nh2) * step(abs(fract(nbt2) - 0.5) * 2.0, 0.5) * step(0.32 + 0.4 * nh2, nr);
          float ncore = 1.0 - smoothstep(nR * 0.82, nR, nr + (hash(vec2(nid, nf)) - 0.5) * nR * 0.45);
          vec3 INK = vec3(0.035, 0.012, 0.0), EMBER = vec3(0.72, 0.09, 0.01), FLAME = vec3(1.0, 0.44, 0.04), SUN = vec3(1.0, 0.8, 0.24), HOT = vec3(1.0, 0.98, 0.9);
          if (nm < 1.5) {
            float shade = 1.0 - smoothstep(0.3, 0.34, nlum);
            c = mix(HOT, INK, max(shade, nedge * 0.75));
            c = mix(c, INK, max(nray, nfine) * 0.96);
            c = mix(c, HOT, ncore);
            c = mix(c, INK, (1.0 - smoothstep(0.0, 0.012, abs(nr - nR * (1.05 + 0.5 * uNova.y)))) * 0.9);
          } else if (nm < 2.5) {
            c = mix(INK, EMBER * 0.55, smoothstep(0.2, 0.9, nlum) * (0.35 + 0.4 * uNova.y));
            c = mix(c, FLAME, nedge * 0.85);
            c = mix(c, SUN, nray);
            c = mix(c, FLAME * 0.8, nfine * 0.7);
            c += SUN * exp(-nr / (nR * 1.4)) * 0.55;
            c = mix(c, HOT, ncore);
          } else if (nm < 3.5) {
            float tone = smoothstep(0.2, 0.25, nlum) + smoothstep(0.48, 0.55, nlum);
            c = tone < 1.0 ? mix(EMBER * 0.32, FLAME, tone) : mix(FLAME, SUN, tone - 1.0);
            c = mix(c, INK, nedge * 0.62);
            c = mix(c, mod(nid, 2.0) < 0.5 ? HOT : INK, nray * 0.94);
            c = mix(c, INK, nfine * 0.6);
            c += SUN * exp(-nr / (nR * (1.3 + 1.2 * uNova.y))) * 0.6;
            c = mix(c, HOT, ncore);
          } else if (nm < 4.5) {
            c = mix(HOT, FLAME, nedge * 0.9);
            c = mix(c, EMBER, (1.0 - smoothstep(0.2, 0.24, nlum)) * 0.92);
            c = mix(c, EMBER, nfine * 0.5);
          } else {
            vec3 warm = mix(EMBER * 0.45, SUN, smoothstep(0.1, 0.7, nlum));
            c = mix(warm, c, uNova.y) + SUN * exp(-nr / (nR * 2.2)) * (1.0 - uNova.y) * 0.7;
          }
        }
        outC = vec4(c, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), print);
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  const flat = new THREE.Camera(), v = new THREE.Vector3(), fwd = new THREE.Vector3();
  const domeAt = new THREE.Vector3();
  return {
    depth: scene.depthTexture,
    /** (for checks: what the last pass is drawn with) */
    get uniforms() { return print.uniforms; },
    /** How much fire is in the eye, 0 to 1. */
    set heat(v) { print.uniforms.uHeat.value = v; },
    /** A great spell: how dark and red the day is, the ink of the instant it lands (1, -1 or 0), and how white-blind. */
    set doom(v) { print.uniforms.uDoom.value = v; },
    /** The Ten Shadows' grey over everything, the sky as well (0 to 1). */
    set gloom(v) { print.uniforms.uGloom.value = v; },
    set doomWarm(v) { print.uniforms.uDoomWarm.value = v; },
    set rewind(v) { print.uniforms.uRewind.value = v; },
    set wave(v) { print.uniforms.uWave.value = v; },
    /** The colour the day goes dark to. */
    doomTint(r, g, b, keep = 0.05) { print.uniforms.uDoomCol.value.set(r, g, b); print.uniforms.uDoomKeep.value = keep; },
    /** A singularity as the eye sees it: at a place in the world, of so great a radius (m), so strongly there (0 none), and how hard the view is drawn to it. */
    hole(camera, place, radius, power, pull, front = 0, tint = null) {
      if (tint) print.uniforms.uHoleTint.value.fromArray(tint); else print.uniforms.uHoleTint.value.set(0.45, 0.25, 1);
      const u = print.uniforms.uHole.value, b = print.uniforms.uHoleB.value;
      v.copy(place).project(camera);
      if (power <= 0 || v.z > 1 || v.z < -1) { u.w = 0; b.z = 0; return; }
      const k = 1 / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.position.distanceTo(place), 1));
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius * 1.6 * k, power); b.set(radius * k, v.z * 0.5 + 0.5, pull, 0);
      print.uniforms.uHoleC.value.set(camera.near, camera.far, radius, -v.copy(place).applyMatrix4(camera.matrixWorldInverse).z);
    },
    /** Time stopping (time.js): null, or { at (whoever stops it, in the world), ring, turn, hue, bright, bulge, blur, outside, inside }. */
    za(camera, o) {
      const u = print.uniforms;
      if (!o) { u.uZc.value.z = 0; return; }
      v.copy(o.at).project(camera);
      const back = v.z > 1 || v.z < -1;
      u.uZc.value.set(back ? 0.5 : v.x * 0.5 + 0.5, back ? 0.5 : v.y * 0.5 + 0.5, 1, 0);
      u.uZa.value.set(o.ring, o.turn, o.hue, o.bright); u.uZb.value.set(o.bulge, o.blur, o.outside, o.inside);
    },
    set ink(v) { print.uniforms.uInk.value = v; },
    /** The colour the frames of ink are printed in (white, as a rule; red for the Shrine's). */
    inkTint(r = 1, g = 1, b = 1) { print.uniforms.uInkTint.value.set(r, g, b); },
    /** How much of the sun's glare is let through (the Shrine's wall shuts it out). */
    set sunDim(v) { sunDim = v; },
    /** The Cleave (cleave.js → post): its line on the screen, which beat of its instant, the ring as it is let go, the colours parting, and its rings. */
    cleave(o) {
      const u = print.uniforms;
      u.uCutLine.value.set(o.a.x, o.a.y, o.b.x, o.b.y);
      u.uCutFx.value.set(o.mode, o.k, o.written, o.fringe);
      u.uCutPal.value = o.red ?? 0;
      if (o.atlas && !u.tRunes.value) u.tRunes.value = o.atlas;
      u.uCutRing.value.set(o.ring, o.ringPower);
      u.uCutDraw.value.set(o.focus, o.pulse, o.up ?? 1, o.camera?.far ?? 6000);
      u.uCutWorld.value.set(o.C.x, o.C.y, o.C.z, o.age);
      // (where the middle of the cut is on the picture: the ball of glass swells from there)
      if (o.age > 0 && o.camera) { domeAt.copy(o.C).project(o.camera); u.uCutDome.value.set(domeAt.x * 0.5 + 0.5, domeAt.y * 0.5 + 0.5); }
      u.uCutWorldN.value.set(o.N.x, o.N.y, o.N.z, o.haze); if (o.M) u.uCutMid.value.copy(o.M);
      u.uCutStep.value.set(o.frame, o.circle, o.D ?? 20, o.split);
      if (o.age > 0 && o.camera) { u.uCutInvVP.value.multiplyMatrices(o.camera.matrixWorld, o.camera.projectionMatrixInverse); u.uCutCam.value.copy(o.camera.position); }
    },
    set white(v) { print.uniforms.uWhite.value = v; },
    /** The Shrine, seen from inside it (shrine.js): o: how far (`k`), its middle `C`, how wide `R`. Nothing, and it is off. */
    shrine(camera, o) {
      const u = print.uniforms;
      if (!o || !(o.k > 0)) { u.uShrineB.value.x = 0; return; }
      u.uShrine.value.set(o.C.x, o.C.y, o.C.z, o.R); u.uShrineB.value.set(o.k, o.wet ? 1 : 0, o.now ?? 0);
      u.uShrineVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uShrineInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uShrineCam.value.copy(camera.position); u.uShrineNF.value.set(camera.near, camera.far);
    },
    set blaze(v) { print.uniforms.uBlaze.value = v; },
    /** The Ashen King's day over all of it (king-world.js): grade, burn, corners, grain. */
    ash(k, burn, corners, grain) { print.uniforms.uAsh.value.set(k, burn, corners, grain); },
    /** The heat off him: a place in the world, how tall (m), how strong; the clock; a shimmer over all the ground. */
    heatHaze(camera, place, tall, power, clock, ground = 0) {
      const u = print.uniforms.uHz.value, b = print.uniforms.uHzB.value;
      b.x = clock; b.y = ground;
      if (!(power > 0)) { u.w = 0; return; }
      v.copy(place).project(camera);
      if (v.z > 1 || v.z < -1) { u.w = 0; return; }
      const d = Math.max(camera.position.distanceTo(place), 1);
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, tall / (2 * Math.tan((camera.fov * Math.PI) / 360) * d), power);
      // (his depth on the sheet, a little nearer than his middle: what is behind that is bent)
      b.z = v.copy(place).addScaledVector(fwd.copy(camera.position).sub(place).normalize(), 0.5).project(camera).z * 0.5 + 0.5;
    },
    set aberr(v) { print.uniforms.uAberr.value = v; },
    /** The feel director's protected mask: whether what takes itself out of the alpha is kept from its grey, ink, white and dark (0 or 1). */
    set protect(v) { print.uniforms.uProt.value = v; },
    /** Frames of ink drawn as lines on paper (1) rather than turned about (0). */
    set inkLine(v) { print.uniforms.uInkLine.value = v; },
    /** The feel director's impulses (up to four): each { at (world), kind 0 a ring / 1 a blur in toward it, r (m), k }. */
    impulses(camera, list) {
      const A = print.uniforms.uImpA.value, B = print.uniforms.uImpB.value;
      print.uniforms.uInkNF.value.set(camera.near, camera.far); // (feel/vfx2: for the ink's depth)
      for (let i = 0; i < 4; i++) {
        const o = list?.[i];
        if (!o || !(o.k > 0)) { A[i].w = 0; continue; }
        v.copy(o.at).project(camera);
        if (v.z > 1 || v.z < -1) { A[i].w = 0; continue; }
        const d = Math.max(camera.position.distanceTo(o.at), 1);
        A[i].set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, (o.r ?? 0) / (2 * Math.tan((camera.fov * Math.PI) / 360) * d), o.k); B[i].set(o.kind ?? 0, 0, 0, 0);
      }
    },
    /** The colour of the sun's shafts (they go red and thin under his eclipse). */
    sunTint(r, g, b) { print.uniforms.uSunCol.value.setRGB(r, g, b); },
    /** The ring a blast sends out, as the eye sees it: round a place in the world, so far out, so strong. */
    dust(camera, o) {
      const u = print.uniforms;
      if (!o || !o.on) { u.uDust.value.w = 0; return; }
      u.uDust.value.set(o.C.x, o.C.y, o.C.z, o.R); u.uDustB.value.set(o.T, o.power, o.floor, o.tall);
      u.uDustInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uDustCam.value.copy(camera.position); u.uDustNF.value.set(camera.near, camera.far);
    },
    /** Zenith's landing (zenith.js `nova`): which frame of its instant, and where on the picture it struck. */
    nova(o) { const u = print.uniforms.uNova.value; if (!o || !o.on) { u.x = 0; return; } u.set(o.mode, o.k, o.frame, 0); print.uniforms.uNovaAt.value.set(o.at.x, o.at.y, o.r); },
    haze(camera, puffs, power, now) {
      const U = print.uniforms, C = U.uPuffC.value; let n = 0;
      if (puffs && power > 0.01) for (const q of puffs) {
        if (n >= 14) break;
        v.set(q.x, q.y, q.z); const d = Math.max(camera.position.distanceTo(v), 1), zc = -fwd.copy(v).applyMatrix4(camera.matrixWorldInverse).z;
        if (zc < 0.5) continue;
        v.project(camera); if (v.z > 1 || v.z < -1) continue;
        const rs = q.r / (2 * Math.tan((camera.fov * Math.PI) / 360) * d);
        if (v.x < -1 - rs * 4 || v.x > 1 + rs * 4 || v.y < -1 - rs * 2 || v.y > 1 + rs * 2) continue;
        U.uPuff.value[n].set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, Math.min(rs, 1.5), q.k * power); U.uPuffB.value[n].set(zc - q.r, q.seed); n++;
      }
      C.set(n, camera.near, camera.far, now % 1000);
    },
    /** The Sun That Walks, risen (titan-fight.js): the heat he is shrouded in. `place`: his chest (null: none); `tall`: his height (m); `power`: how much (0 to 1); `col`: its light (r, g, b); `now`: the world's clock. `plain`: as he always is, the air over him wavering and nothing more. */
    aura(camera, place, tall, power, col, now, plain = false) {
      const u = print.uniforms.uAura.value; print.uniforms.uAuraPlain.value = plain ? 1 : 0;
      if (!place || power <= 0) { u.w = 0; return; }
      v.copy(place); v.y -= tall * 0.2; const d = Math.max(camera.position.distanceTo(v), 1), zc = -fwd.copy(v).applyMatrix4(camera.matrixWorldInverse).z;
      v.project(camera);
      if (v.z > 1 || v.z < -1) { u.w = 0; return; }
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, (tall * 0.55) / (2 * Math.tan((camera.fov * Math.PI) / 360) * d), power);
      print.uniforms.uAuraB.value.set(now % 1000, camera.near, camera.far, zc - tall * 0.45);
      if (col) { const m = Math.max(col[0], col[1], col[2], 1e-3); print.uniforms.uAuraCol.value.set(col[0] / m, col[1] / m, col[2] / m); }
    },
    swelter(k, wide, now) { print.uniforms.uSwelter.value.set(k, wide, now, 0); },
    sear(camera, o, now) {
      const u = print.uniforms.uSear.value, b = print.uniforms.uSearB.value;
      if (!o || !o.on) { u.w = 0; b.y = 0; return; }
      v.copy(o.C).project(camera);
      const front = v.z < 1 && v.z > -1 ? 1 : 0;
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, o.R / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(camera.position.distanceTo(o.C), 1)), o.power);
      b.set(now % 1000, o.noon, front, 0);
    },

    shock(camera, place, radius, power) {
      const u = print.uniforms.uShock.value, d = camera.position.distanceTo(place);
      v.copy(place).project(camera);
      if (v.z > 1 || v.z < -1) { u.w = 0; return; }
      u.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, radius / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(d, 1)), power);
    },
    /** How many times each point of the picture is sampled, for smooth edges (it is made again at once). */
    set samples(n) { if (scene.samples !== n) { scene.samples = n; scene.dispose(); } },
    resize() {
      renderer.getDrawingBufferSize(size);
      scene.setSize(size.x, size.y);
      print.uniforms.uSize.value.copy(size);
    },
    /**
     * Has the card build what the world and the hand are drawn with, without the page waiting on it: resolves when
     * all of it is built. It is asked for as it will be drawn, onto the page's own sheet, since a thing drawn there
     * is built differently from the same thing drawn straight to the screen.
     */
    async compile(world, camera, hand) {
      renderer.setRenderTarget(scene);
      const waits = [renderer.compileAsync(world, camera)];
      if (hand) waits.push(renderer.compileAsync(hand.scene, hand.camera));
      renderer.setRenderTarget(null);
      waits.push(renderer.compileAsync(stage, flat));
      await Promise.all(waits);
    },
    /** Has the card build one thing more, come to late, as it will be drawn (onto the page's own sheet, under the world's lights). */
    compileLate(thing, camera, world) { renderer.setRenderTarget(scene); const w = renderer.compileAsync(thing, camera, world); renderer.setRenderTarget(null); return w; },
    /** world, camera: what is seen. hand: { scene, camera }, drawn over it. sun: the way to the sun. */
    render(world, camera, hand, sun) {
      this.before?.(camera);
      // where the sun is on the page, and how squarely the eye faces it
      camera.getWorldDirection(fwd);
      const facing = fwd.dot(sun);
      v.copy(camera.position).addScaledVector(sun, 1000).project(camera);
      print.uniforms.uSunUv.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, facing > 0 ? Math.min(1, facing * 1.6) * sunDim : 0);
      // (the sheet's smaller copies are what bright things glow from, and what the Cleave softens the view with: made
      // once a frame, when all of it is drawn, not again for the world and again for the hand. The sheet is made,
      // when first used and whenever it changes size, with room for all of them: made without, it could never be
      // read, since it is read as having them, and the view went black)
      scene.texture.generateMipmaps = true;
      renderer.setRenderTarget(scene);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      scene.texture.generateMipmaps = !hand;
      renderer.render(world, camera);
      scene.texture.generateMipmaps = true;
      if (hand) renderer.render(hand.scene, hand.camera);
      renderer.setRenderTarget(null);
      renderer.render(stage, flat);
    },
  };
}

// The sightline (the feel lab): what is cast, burns or billows between the eye and the foe steps back, so that it never
// hides him. Shared by fx.js (marks), flames.js (fire on the ground, tongues) and billows.js (an explosion's cloud).
// Off (w = 0) unless the feel director is on and a foe is fought (main.js sets it each frame).
import * as THREE from 'three';

/**
 * The sightline (the feel lab, src/feel/: on only while its director is): marks of light and smoke that lie between the
 * eye and the foe step back, so that what is cast never hides him. `uSight`: his chest (xyz) and how much it applies
 * (w, 0 = off); `uSightB`: x how wide the cone is at him (m), y how much of a mark is left in it.
 */
export const SIGHT = { uSight: { value: new THREE.Vector4() }, uSightB: { value: new THREE.Vector4(1.6, 0.2, 0, 0) } };
export const SIGHT_GLSL = /* glsl */ `
  uniform vec4 uSight; uniform vec4 uSightB;
  float sightK(vec3 p) {
    if (uSight.w <= 0.0) return 1.0;
    vec3 ab = uSight.xyz - cameraPosition; float L = length(ab); vec3 d = ab / max(L, 1e-4);
    float t = dot(p - cameraPosition, d);
    if (t <= 0.3 || t >= L - 0.4) return 1.0;
    float r = length(p - cameraPosition - d * t), rad = uSightB.x * (t / L) + 0.3;
    return mix(1.0, uSightB.y, uSight.w * (1.0 - smoothstep(rad * 0.7, rad * 1.35, r)));
  }`;

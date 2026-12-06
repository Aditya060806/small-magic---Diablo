// A foe picked out while whoever plays holds time still (The World): a rim of light in his own colour about his figure,
// readable at a distance against the grey of stopped time, faded in over 0.15 s as time stops and out as it moves.
//
// The rim is his own body drawn again, a little larger and from inside (an inverted hull: the same geometry and the
// same skeleton, pushed out along its normals, its back faces only), so it follows every pose and costs one draw. It
// takes its coverage out of the picture's alpha, as what keeps its colours in stopped time does (page.js `zown`,
// feel/protect.js): the grey does not touch it. Nothing is made after the first time a body is seen.
//   createOutline()                     .update(dt, on, a, aColour, b, bColour): a, b each a SkinnedMesh or null
import * as THREE from 'three';

const IN = 0.15, OUT = 0.2, WIDTH = 0.035;

export function createOutline() {
  const made = new Map();
  function hullOf(mesh, colour) {
    let h = made.get(mesh);
    if (h) return h;
    const k = { value: 0 }, w = { value: WIDTH };
    const mat = new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false });
    // (its colour over the picture as usual; its alpha out of the picture's, so stopped time's grey leaves it be)
    Object.assign(mat, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uK = k; sh.uniforms.uW = w;
      sh.vertexShader = `uniform float uW;\n${sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  transformed += normalize(objectNormal) * uW;')}`;
      sh.fragmentShader = `uniform float uK;\n${sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a *= uK;')}`;
    };
    const hull = new THREE.SkinnedMesh(mesh.geometry, mat);
    hull.bindMode = mesh.bindMode;
    hull.bind(mesh.skeleton, mesh.bindMatrix);
    hull.morphTargetInfluences = mesh.morphTargetInfluences;
    hull.frustumCulled = false; hull.renderOrder = 4; hull.visible = false;
    mesh.add(hull);
    h = { hull, k, w, at: 0 };
    made.set(mesh, h);
    return h;
  }
  function drive(h, dt, on) {
    h.at = on ? Math.min(1, h.at + dt / IN) : Math.max(0, h.at - dt / OUT);
    h.k.value = h.at * h.at * (3 - 2 * h.at);
    h.hull.visible = h.at > 0.002;
  }
  const lit = new Set();
  // (his size in the world: the rim is as wide at any scale, ~3.5 cm)
  function one(dt, on, mesh, colour) {
    if (!mesh || !mesh.skeleton) return;
    const h = hullOf(mesh, colour), s = mesh.matrixWorld.elements, scale = Math.hypot(s[0], s[1], s[2]) || 1;
    h.w.value = WIDTH / scale;
    drive(h, dt, on && mesh.visible); lit.add(h);
  }
  return {
    update(dt, on, a, aColour, b, bColour) {
      one(dt, on, a, aColour); one(dt, on, b, bColour);
      for (const h of lit) if (h.hull.parent !== a && h.hull.parent !== b) { drive(h, dt, false); if (!h.hull.visible) lit.delete(h); }
    },
  };
}

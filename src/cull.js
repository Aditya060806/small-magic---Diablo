// What of the meadow the eye can see, worked out once a frame, before anything is drawn.
//
// The leaves, the grass and the land are each laid in patches (a tree, a square of ground), and only the patches in
// the view are given to the card. Each used to be one thing, drawn whole every frame: a card threw away most of it
// itself, but only once it had fetched and placed every corner of it: seven million triangles, of which a view holds two.
import * as THREE from 'three';

const M = new THREE.Matrix4();

export function createView() {
  const frustum = new THREE.Frustum(), eye = new THREE.Vector3();
  return {
    eye,
    /** Everything is in the view, wherever it is: for a frame or two while the game loads, so that the card has drawn all of it once. */
    everything: false,
    /** The view is now what this camera sees. */
    take(camera) {
      camera.updateMatrixWorld();
      M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(M);
      eye.setFromMatrixPosition(camera.matrixWorld);
    },
    /** Whether any of a ball is in the view. */
    ball(x, y, z, r) {
      if (this.everything) return true;
      const P = frustum.planes;
      for (let i = 0; i < 6; i++) { const p = P[i], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return false; }
      return true;
    },
    /** Whether any of a ball drawn out along (dx, dy, dz) is: what a thing and its shadow lie within. */
    swept(x, y, z, r, dx, dy, dz) {
      if (this.everything) return true;
      const P = frustum.planes;
      for (let i = 0; i < 6; i++) { const p = P[i], n = p.normal, d = n.x * x + n.y * y + n.z * z + p.constant; if (Math.max(d, d + n.x * dx + n.y * dy + n.z * dz) < -r) return false; }
      return true;
    },
  };
}

/** What never moves once it is put: its place in the world is not worked out again each frame, nor that of anything in it. */
export function still(o) {
  o.updateMatrixWorld(true);
  o.traverse((c) => { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; });
  o.updateMatrixWorld = () => {};
  return o;
}
/** What is worked out only while it is shown: a figure of some hundred bones that is not in the world costs nothing. */
export function onlyShown(o) {
  const f = o.updateMatrixWorld;
  o.updateMatrixWorld = function (force) { if (this.visible) f.call(this, force); };
  return o;
}

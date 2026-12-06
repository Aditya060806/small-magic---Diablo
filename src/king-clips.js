// Orvane's authored clips: whole-body animation made in Blender on his exact skeleton (tools/blender/*, built from
// tools/dump-rig.mjs), played on the game's rig. Each clip is baked once, as it loads, into the game's own terms:
// for each bone, at 30 frames a second, the rotation it has turned through from rest in the clip's world, carried onto
// the game's bone (whose rest is unturned) and made local to its parent; the hips' shift from rest (rig units); and the
// Root's travel (metres, a suggestion of root motion). Blender's bone rolls and axes never matter.
//
//   loadClips(url) -> Promise<{ has(name), duration(name), sample(name, t, out) -> out, root(name, t) -> [x, z],
//                               events(name) }>
//   out: { q: { bone: Quaternion }, hips: [x, y, z] (units, over rest) }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { REST, PARENT, ORDER, SCALE } from './king-body.js';

const FPS = 30;

export async function loadClips(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const node = {};
  scene.traverse((o) => { if (o.name) node[o.name] = o; });
  const names = ORDER.filter((n) => node[n]);
  // (the clip's rest: each bone's world rotation, and the hips' world position, before anything plays)
  const restQ = {}, restHips = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
  const sceneInv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
  const worldOf = (o, q, v) => { const m = new THREE.Matrix4().multiplyMatrices(sceneInv, o.matrixWorld); m.decompose(v ?? tmpV, q, tmpS); return q; };
  for (const n of names) restQ[n] = worldOf(node[n], new THREE.Quaternion()).clone();
  worldOf(node.Hips, tmpQ, restHips);
  const rootRest = node.Root ? new THREE.Vector3().setFromMatrixPosition(node.Root.matrixWorld) : null;
  const mixer = new THREE.AnimationMixer(scene);
  const baked = {};
  for (const clip of gltf.animations) {
    const n = Math.max(2, Math.round(clip.duration * FPS) + 1), frames = [];
    const action = mixer.clipAction(clip); action.play();
    for (let f = 0; f < n; f++) {
      mixer.setTime(Math.min(clip.duration, f / FPS)); scene.updateMatrixWorld(true);
      const w = {}, q = {};
      for (const b of names) w[b] = worldOf(node[b], new THREE.Quaternion()).multiply(tmpQ.copy(restQ[b]).invert());
      for (const b of names) {
        // (the game's bone, unturned at rest: its world turn is the clip's turn from rest; local is its parent's inverse)
        const p = PARENT[b];
        q[b] = p && w[p] ? w[p].clone().invert().multiply(w[b]) : w[b].clone();
      }
      const hp = new THREE.Vector3(); worldOf(node.Hips, tmpQ, hp);
      const rp = node.Root ? new THREE.Vector3().setFromMatrixPosition(node.Root.matrixWorld).sub(rootRest) : new THREE.Vector3();
      // (the hips over the Root, so that travel is the Root's and the hips keep only their own shift)
      frames.push({ q, hips: [(hp.x - restHips.x - rp.x) / SCALE, (hp.y - restHips.y) / SCALE, (hp.z - restHips.z - rp.z) / SCALE], root: [rp.x, rp.z] });
    }
    action.stop(); mixer.uncacheClip(clip);
    baked[clip.name] = { frames, duration: clip.duration };
  }
  void REST;
  return {
    names: Object.keys(baked),
    has: (name) => !!baked[name],
    duration: (name) => baked[name]?.duration ?? 0,
    /** The pose at t (s), between baked frames (slerped). */
    sample(name, t, out = { q: {}, hips: [0, 0, 0] }) {
      const c = baked[name]; if (!c) return null;
      const x = Math.max(0, Math.min(c.frames.length - 1, t * FPS)), i = Math.floor(x), j = Math.min(c.frames.length - 1, i + 1), u = x - i;
      const A = c.frames[i], B = c.frames[j];
      for (const b in A.q) (out.q[b] ??= new THREE.Quaternion()).slerpQuaternions(A.q[b], B.q[b], u);
      for (let k = 0; k < 3; k++) out.hips[k] = A.hips[k] + (B.hips[k] - A.hips[k]) * u;
      return out;
    },
    /** The Root's travel at t (m, x and z in the clip's frame: +z before him). */
    root(name, t) { const c = baked[name]; if (!c) return [0, 0]; const x = Math.max(0, Math.min(c.frames.length - 1, t * FPS)), i = Math.floor(x), j = Math.min(c.frames.length - 1, i + 1), u = x - i; const A = c.frames[i].root, B = c.frames[j].root; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; },
  };
}

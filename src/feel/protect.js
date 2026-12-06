// The protected mask (AUDIOVISUAL-LANGUAGE.md §6): what the feel director's grey, ink, white and darkness never touch.
//
// It is the picture's alpha, as stopped time already uses it (page.js `zown`): whatever is drawn taking alpha out of
// the picture keeps its own colours. His warnings, his blows' trails, what he throws and his ember fissures take it
// out while the director is on (`PROTECT.value` 1); off, they leave the alpha as it was and nothing changes.
//
//   PROTECT: a uniform, shared by every shader that writes the mask (king-body.js, king-trails.js, king-fx.js).
//   protectPaint(material, on): a premultiplied material ("paint": One, OneMinusSrcAlpha) made to take its coverage
//   out of the alpha as well (on), or to leave it (off). Blend state only: no shader is built again.
import * as THREE from 'three';

export const PROTECT = { value: 0 };

/** Materials drawn as premultiplied paint that are threats (his cues, sigils, blades' streaks): marked by userData.threat. */
export function protectPaint(m, on) {
  if (!m || m.blending !== THREE.CustomBlending) return;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor;
}

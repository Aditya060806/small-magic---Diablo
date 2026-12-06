// The payoff cap (feel/vfx2): what the player's own spells look like where they land on him, while the feel director
// is on. Off (`on` false: an ordinary fight, the director off), nothing here changes anything.
//
// The critique of round 1: a stock fire billboard, a screen-filling violet orb and soft glows were the payoff of most
// answers, and hid him. Under the director, a spell that lands on him (or anywhere while a tier ≥ 2 moment plays) is
// not seen as a growing ball of fire: it is capped to his torso, and its landing is drawn in the language's shapes
// (an ember line through him, ash flakes, chips of his crust) by the feel vfx (src/feel/vfx.js sets `land`).
//
//   PAYOFF.on      the director is on and he is fought (set each frame by the feel vfx)
//   PAYOFF.foe     his chest (world)
//   PAYOFF.stage   s left of a tier ≥ 2 moment (a perfect slip, a counter, a break...): everything the player casts is capped
//   PAYOFF.land    fn({ at, kind, big, way }): the landing drawn in the language's shapes (the feel vfx)
//   capAt(p, reach): 0 (as made) .. 1 (capped): how much the landing at p is capped
import * as THREE from 'three';

export const PAYOFF = { on: false, foe: new THREE.Vector3(), has: false, stage: 0, land: null };

/** How much a spell's presentation at `p` is capped: 1 on him (within `reach` m of his chest) or in a tier ≥ 2 moment,
 *  easing to 0 by twice `reach`; 0 when the director is off. */
export function capAt(p, reach = 3) {
  if (!PAYOFF.on) return 0;
  if (PAYOFF.stage > 0) return 1;
  if (!PAYOFF.has || !p) return 0;
  const d = PAYOFF.foe.distanceTo(p);
  return d <= reach ? 1 : d >= reach * 2 ? 0 : 1 - (d - reach) / reach;
}

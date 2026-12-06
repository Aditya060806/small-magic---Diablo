// The motion of the fight seen (feel/motion2): what the eye and his figure do that is neither a recipe nor a pose.
//
//   - THE YAW GATE. Whatever turns the view that is NOT the player's own look input (the lock-on keeping the eye on
//     him, a scripted player, anything) is held to a gentle rate while she dashes, and eased back to free over a fifth
//     of a second after. An ordinary dash is tier 0: the eye follows with lag and never swings (critique 6: the river
//     became the tower in 4 frames). Through the Hung Blow's still eye it is held entirely. The player's own look
//     input is never touched: it is measured around walker.update and passes whole, on its frame.
//   - HER AFTERIMAGES, for the eye's clearance: the ghost pools are noted as they are made, so the eye is kept out of a
//     ghost as it is kept out of her (critique 8: the camera inside her afterimage, black geometry filling the screen).
//   - HIS SHAKE ('foeShake' hook): through a hit-stop, his model (only what is drawn; his hurtboxes stay) is shaken
//     sideways on screen, on twos, dying away (Sakurai). The recipe's `shake: { amp, dur, every }`.
// Nothing allocates per frame. Only made in the Gym or ?feel (main.js), and does nothing while the director is off.
import * as THREE from 'three';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createMotion({ director, walker, wizards = null, kings = null }) {
  const settings = { gate: true, dashRate: 1.4, after: 0.22 };
  // ---- the yaw gate
  let last = null, ext = 0, y0 = 0, p0 = 0, dYaw = 0, dPitch = 0, since = 9;
  const fwd = new THREE.Vector3();
  const stats = { held: 0, passedInput: 0 };
  // ---- the ghosts
  const pools = [];
  if (wizards?.ghosts) {
    const made = wizards.ghosts.bind(wizards);
    wizards.ghosts = (...a) => { const p = made(...a); if (p?.pool) pools.push(p); return p; };
  }
  const near = [];
  // ---- his shake
  const shake = { t: 9, dur: 0, amp: 0, every: 1 / 30, set: false, root: null, pos: new THREE.Vector3(), off: new THREE.Vector3() };
  const side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3();
  director.hook('foeShake', (c, inst, k) => {
    const S = inst?.r?.shake; if (!S) return;
    const amp = (S.amp ?? 0.06) * Math.min(1, k) * (director.settings.reduceMotion ? 0.3 : 1);
    Object.assign(shake, { t: 0, dur: S.dur ?? 0.12, amp, every: S.every ?? 1 / 30 });
  });

  return {
    settings, stats,
    /** At the top of the frame, before anything has turned the view: whatever turned it since the last frame ended
     * (a scripted player) is counted as not the player's look. */
    begin() { if (last != null) ext += wrap(walker.yaw - last); },
    /** Around walker.update: what it did to the yaw is the player's look input, and passes whole. */
    beforeWalk() { y0 = walker.yaw; p0 = walker.pitch; },
    afterWalk() { const d = wrap(walker.yaw - y0); dYaw = d; dPitch = walker.pitch - p0; if (Math.abs(d) > 1e-6) stats.passedInput++; last = walker.yaw; },
    /** After the director's update: the frame the still eye lets go, the aim is handed the view it held (plus this
     * frame's look input, whole), so nothing turns as it goes back and what was aimed at stays aimed at. */
    sync() {
      if (!director.on || !director.rig.takeLet(fwd)) return;
      walker.yaw = Math.atan2(fwd.x, fwd.z) + dYaw;
      walker.pitch = Math.max(-1.35, Math.min(1.35, -Math.asin(Math.max(-1, Math.min(1, fwd.y))) + dPitch));
      last = walker.yaw; ext = 0;
    },
    /** After the lock-on has turned the view: the rest of the turn this frame, gated. `dashing`: she is in a dash. */
    gate(dt, dashing) {
      if (last == null) { last = walker.yaw; ext = 0; return; }
      ext += wrap(walker.yaw - last);
      since = dashing ? 0 : since + dt;
      const still = director.still;
      let cap = Infinity;
      if (director.on && settings.gate) {
        if (still > 0.5) cap = 0;
        else if (since < settings.after) cap = settings.dashRate * (dashing ? 1 : 1 + 8 * (since / settings.after) ** 2);
      }
      const allow = Math.max(-cap * dt, Math.min(cap * dt, ext));
      if (allow !== ext) { walker.yaw -= ext - allow; stats.held++; }
      ext = 0; last = walker.yaw;
    },
    /** Her afterimages that are shown now, by their feet (for the eye's clearance). */
    ghosts() {
      near.length = 0;
      for (const p of pools) for (const g of p.pool) if (g.body?.visible) near.push(g.body.position);
      return near;
    },
    /** After he is posed for the frame, before it is drawn: his shake. */
    after(dt, camera) {
      const K = kings?.first, root = K?.figure ?? null;
      // (undo last frame's offset if nothing has put him back since)
      if (shake.set && shake.root && shake.root.position.equals(shake.pos)) shake.root.position.sub(shake.off);
      shake.set = false;
      if (!root || !director.on || shake.t >= shake.dur) { shake.t = Math.min(9, shake.t + dt); return; }
      shake.t += dt;
      const u = Math.min(1, shake.t / shake.dur), step = Math.floor(shake.t / shake.every);
      // (side to side on screen, on twos, dying away: +, -, +, … a grounded figure shakes sideways)
      const s = (step % 2 ? -1 : 1) * shake.amp * (1 - u) * (1 - u);
      side.setFromMatrixColumn(camera.matrixWorld, 0); side.y = 0;
      if (side.lengthSq() < 1e-6) return;
      side.normalize();
      at.copy(side).multiplyScalar(s);
      root.position.add(at);
      shake.root = root; shake.set = true; shake.pos.copy(root.position); shake.off.copy(at);
      void up;
    },
    get shaking() { return shake.t < shake.dur; },
  };
}

// How whoever plays gets out of the way of a blow: the dash (Shift), taken at the right moment. Made for the Ashen
// King's fight (king.js), but it knows nothing of him: whatever strikes the player asks it first (`meet`), and is told
// what came of it. There is no parry and no block: only the dodge.
//
//   A dash begun just before a blow lands (DODGE_PERFECT) slips it entirely and catches the striker in their own
//   motion: their time drags (read by them), their balance is shaken, a counter is earned, and the dash is theirs again
//   at once (its wait given back: `takeRefund`). Dashing earlier still
//   slips it (DODGE, the dash's own moment of being nowhere), but earns nothing. His glint before a blow says when.
//
//   What cannot be slipped where one stands (`peril`: fractures in the ground, walls of force, a blow from above) is
//   told by its own red cue: get out of it, or jump it. The dash's moment of being nowhere does not save you from it;
//   only where the dash takes you can (`meet` answers null for it).
//
// Every window is measured in the world's own time (the clock the blows keep), so it is the same at any frame rate.
//
//   createGuard({ player }) -> { dashed(), update(dt), meet(h) -> result, counter, counterK, spend(), lastResult, tally, clear() }
//   meet({ kind, from, late }) -> 'perfectDodge' | 'dodge' | null

/** The windows (s): the perfect dodge's, and the dash's own moment of being nowhere. */
export const GUARD = {
  DODGE_PERFECT: 0.17, DODGE: 0.34,
  /** How long a counter stays earned after a perfect dodge (s). */
  COUNTER: 1.8,
};

export function createGuard({ player = null } = {}) {
  let from = null;
  let refund = false, clock = 0, dashAt = -99, counter = 0, counterBy = null, lastResult = null, lastAt = -99, dodges = 0, slips = 0, met = 0;
  const api = {
    /** A dash begun this frame. */
    dashed(at = null) { dashAt = clock; from = at; },
    /** Where the last dash began (a point), if it was said. */
    get dashFrom() { return from; },
    /** Each frame, in the world's time. */
    update(dt) { clock += dt; counter = Math.max(0, counter - dt); if (!counter) counterBy = null; },
    /** A blow about to land on the player: whether the dash slipped it. `late`: how long ago it truly landed. */
    meet({ kind = 'parry', from = null, late = 0 } = {}) {
      if (player?.felled) return null;
      if (kind === 'peril') { met++; return null; }
      const dodge = clock - late - dashAt;
      let r = null;
      if (dodge >= -0.02 && dodge <= GUARD.DODGE_PERFECT) r = 'perfectDodge';
      else if (dodge >= 0 && dodge <= GUARD.DODGE) r = 'dodge';
      met++;
      if (r === 'perfectDodge') { counter = GUARD.COUNTER; counterBy = from; dodges++; refund = true; }
      if (r === 'dodge') slips++;
      if (r) { lastResult = r; lastAt = clock; }
      return r;
    },
    /** A perfect dodge gives the dash back at once: taken (once) by whoever keeps the dash's wait. */
    takeRefund() { const r = refund; refund = false; return r; },
    /** The counter earned, used: what it was worth (1 if it was there, 0 if not); it is gone. */
    spend() { const k = counter > 0 ? 1 : 0; counter = 0; counterBy = null; return k; },
    get counter() { return counter; }, get counterBy() { return counterBy; }, get counterK() { return counter / GUARD.COUNTER; },
    get lastResult() { return lastResult; }, get since() { return clock - lastAt; },
    get dashedAgo() { return clock - dashAt; },
    get tally() { return { perfect: dodges, slips, met }; },
    get clock() { return clock; },
    clear() { refund = false; dashAt = -99; counter = 0; counterBy = null; lastResult = null; dodges = slips = met = 0; },
  };
  return api;
}

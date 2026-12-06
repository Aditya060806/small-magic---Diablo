// What a frame may cost, and what gives way when it costs more.
//
// Sixty frames a second is 16.7 ms for all of it: the page's own work, the card's drawing, and the physics, which is
// worked by the same card. Each has a share it is meant to keep to (`MOST`). How long each takes is watched, and a
// pressure, 0 to 1, rises while any is over its share and eases off slowly once all are well under. What answers to it
// is only what is not looked at: how near the far woods begin to be drawn with fewer, larger leaves, how soon what has
// come to rest a long way off is put to rest, and how much of a great piece of work (a crater's ground) is done in one
// frame. Nothing that is near, that is being fought, or that a spell is doing is ever less for it, and it answers
// before the picture is made coarser (`sharp`, main.js) or the physics is asked for less (`stepPhysics`, ruin.js),
// which are seen.
// (How long from one frame to the next is not work: on a screen that shows sixty a second it is 16.7 ms however
// little each frame costs. So the frame's own share is a little over that, and is only over it when frames are being
// missed; while they are not, what each part takes is what says how hard pressed it is.)
export const MOST = { frame: 18.5, page: 6, card: 8.5, physics: 5 };

export function createBudget({ world, ruin, sharp }) {
  const took = { frame: 0, page: 0, card: 0, physics: 0 }, ease = (k, v, by = 0.06) => { took[k] = took[k] ? took[k] + (v - took[k]) * by : v; };
  let pressure = 0, told = -1, seen = 0;
  return {
    took,
    /** How hard pressed it is (0 to 1). */
    get pressure() { return pressure; },
    /** A frame has been made: so many milliseconds after the last, of which the page's own work took so many. */
    frame(ms, page, eye) {
      // (the first seconds, and a frame that came after a pause, say nothing)
      if (++seen < 120 || !(ms > 0) || ms > 250) return;
      ease('frame', ms); ease('page', page); ease('card', sharp?.card ?? 0);
      ease('physics', ruin && !ruin.asleep ? (ruin.card.step * Math.min(ms, 34)) / (ruin.card.every * 1000) : 0);
      const work = Math.max(took.page / MOST.page, took.card / MOST.card, took.physics / MOST.physics), over = Math.max(work, took.frame / MOST.frame);
      const dt = ms / 1000;
      if (over > 1) pressure = Math.min(1, pressure + dt * Math.min(1.2, 2 * (over - 1) + 0.1));
      else if (work < 0.82) pressure = Math.max(0, pressure - dt * 0.12);
      if (ruin) { ruin.pressure = pressure; ruin.eye = eye; }
      if (Math.abs(pressure - told) > 0.02) { told = pressure; world.leafFiner(1 - 0.35 * pressure); }
    },
    reset() { pressure = 0; seen = 0; told = -1; },
  };
}

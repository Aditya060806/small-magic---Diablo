// What a body shows of what has been done to it, owned in one place, so that what is seen of it cannot drift from what
// is true of it. Shared by the bosses (Orvane; Mahoraga's wound cap uses `woundCap`).
//
// The rule: every visible wound is a debt against life. A cut made by a blow of 300 owes 300; the sum of what the open
// wounds owe can never be more than the life that is missing. When life comes back (healing, a wind-back of time, a
// lab setter, anything), the wounds are paid down until that holds again:
//   heal  oldest first (what was cut first has been closing longest), each one's depth shrinking with what it still owes;
//   undo  newest first, and wholly (what happened in the time that was undone never happened).
// The overall look of hurt (`shown`, a 0..1 for the shader) is not its own accumulator either: it follows the missing
// life, quickly when hurt, at the pace of the healing when healed, at once when time is undone or he is put back.
//
//   createCondition({ max, full }) -> {
//     mark(debt, apply)        a wound worth `debt`; apply(f) draws it at fraction f of its first depth (1 open .. 0 gone)
//     settle(life, mode)       pay the wounds down to what is missing ('heal' | 'undo'); returns how much was paid
//     step(dt, life)           move `shown` toward what the missing life says
//     snap(life)               `shown` at once (a reset, a wind-back)
//     target(life), shown, owed, marks, clear()
//   }
//   woundCap(missing, per)     the most hurt a body may show for so much missing life (per: life for a full look of hurt)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const woundCap = (missing, per) => clamp(missing / per, 0, 1);

export function createCondition({ max, full = max * 0.47 } = {}) {
  let marks = [], shown = 0;
  const owed = () => marks.reduce((s, m) => s + m.debt, 0);
  const target = (life) => woundCap(max - life, full);
  function draw(m) { m.apply?.(m.debt0 > 0 ? Math.pow(m.debt / m.debt0, 0.7) : 0); }
  return {
    mark(debt, apply) {
      const m = { debt: Math.max(0, debt), debt0: Math.max(0, debt), apply };
      marks.push(m); draw(m);
      return m;
    },
    settle(life, mode = 'heal') {
      const missing = Math.max(0, max - life);
      let over = owed() - missing, paid = 0;
      if (over <= 1e-6) return 0;
      const order = mode === 'undo' ? marks.slice().reverse() : marks.slice();
      for (const m of order) {
        if (over <= 1e-6) break;
        const p = mode === 'undo' ? m.debt : Math.min(m.debt, over);
        m.debt -= p; over -= p; paid += p;
        draw(m);
      }
      marks = marks.filter((m) => m.debt > 1e-3);
      return paid;
    },
    step(dt, life) {
      const t = target(life);
      // (up at once with the blow; down no faster than the life it follows comes back)
      shown = t > shown ? Math.min(t, shown + dt * 8) : Math.max(t, shown - dt * 2.5);
      return shown;
    },
    snap(life) { shown = target(life); return shown; },
    target,
    get shown() { return shown; },
    get owed() { return owed(); },
    get marks() { return marks; },
    clear() { for (const m of marks) { m.debt = 0; draw(m); } marks = []; shown = 0; },
  };
}

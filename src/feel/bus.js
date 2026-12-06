// The feel bus: what happened in a fight, said once, for whatever wants to answer it with feeling.
//
// The fight says what happened (a dash, a slip, a perfect slip, a counter, a break, a great spell landing, a
// warning shown). The feel director (director.js) answers each with a recipe: time, camera, picture, sound,
// rumble. Anything else may listen too (the Gym, the why log, a test).
//
// `owns(name)`: whether the director has taken that moment over. Where it has, the fight leaves out its own old
// feedback for it (a hard-coded hit-stop, flash or jolt), so the two do not stack. Outside the Gym nothing is owned,
// and the game feels as it did.
//
//   feelBus.emit('perfectSlip', { at, foe, heavy })     feelBus.on('break', (e) => …)     feelBus.owns('break')
export function createBus() {
  const listeners = new Map(), any = new Set(), owned = new Set();
  const api = {
    on(type, fn) {
      if (typeof fn !== 'function') return () => {};
      if (type === '*') { any.add(fn); return () => any.delete(fn); }
      let set = listeners.get(type);
      if (!set) listeners.set(type, (set = new Set()));
      set.add(fn);
      return () => set.delete(fn);
    },
    emit(type, payload = {}) {
      const set = listeners.get(type);
      if (set) for (const fn of [...set]) fn(payload, type);
      if (any.size) for (const fn of [...any]) fn(payload, type);
    },
    /** Takes moments over (or gives them back, with `false`). */
    own(names, on = true) { for (const n of [].concat(names)) if (on) owned.add(n); else owned.delete(n); },
    owns(name) { return owned.has(name); },
    get owned() { return [...owned]; },
  };
  return api;
}

export const feelBus = createBus();

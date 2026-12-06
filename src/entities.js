// Whoever is in the meadow and can be struck: the one who plays, and whatever is called into it.
//
// The meadow was a place with nobody in it but whoever walks there. This is what lets others in: each is an entity,
// one shape for all of them, so that a spell strikes whatever it reaches, a creature hunts whoever it is against, and
// two creatures can fight one another as readily as either fights a player.
//
// An entity is { name, faction, alive, pos (its feet), radius, height, takes(hit), update?(dt, realDt), status? }.
// It is a capsule standing on `pos`, `height` tall and `radius` round: that is what is struck and what is in the way.
//
// Factions: 'player' (whoever plays), 'ally' (on the player's side: what they summon and is theirs), 'wild' (against
// everyone, its own kind too). Whatever strikes says who it is (`from`): nothing strikes its own side.
// And 'debris': something thrown, there to be struck out of the air (whoever plays strikes it, and only they): it hunts
// nobody, nobody hunts it, and it is not anybody's life.
//
// A hit: { kind (what it is: the phenomena of adaptation.js, or 'blow' and 'shock' for what is done with a body),
// amount, at (where it comes from), dir (which way it drives), push (m/s it drives with), from (who did it) }.
import * as THREE from 'three';
import { feelBus } from './feel/bus.js';

const V = () => new THREE.Vector3();
const side = (f) => (f === 'ally' ? 'player' : f);

/** Whether a would fight b: the wild fight everything; the rest fight whoever is on another side. */
export function hostile(a, b) {
  if (!a || !b || a === b || !a.alive || !b.alive) return false;
  if (a.faction === 'debris' || b.faction === 'debris') return a.faction === 'player' || b.faction === 'player';
  return a.faction === 'wild' || b.faction === 'wild' || side(a.faction) !== side(b.faction);
}

/** How far a point is from an entity's capsule (m; less than nothing: inside it). */
export function reachOf(e, p) {
  const y = Math.min(Math.max(p.y, e.pos.y + e.radius), e.pos.y + e.height - e.radius);
  return Math.hypot(p.x - e.pos.x, p.y - y, p.z - e.pos.z) - e.radius;
}
/** How far a segment (a to b) passes from an entity's capsule. */
export function segReachOf(e, a, b) {
  // (a few points along it, and the nearest of them looked at more closely)
  let best = Infinity, bt = 0;
  const p = V();
  for (let i = 0; i <= 8; i++) { const t = i / 8; p.copy(a).lerp(b, t); const d = reachOf(e, p); if (d < best) { best = d; bt = t; } }
  for (let i = -4; i <= 4; i++) { const t = Math.min(1, Math.max(0, bt + i / 64)); p.copy(a).lerp(b, t); best = Math.min(best, reachOf(e, p)); }
  return best;
}

/**
 * What is done to an entity over time, beside what is done to it at once: chilled (slower, 0 to 1), burning (so much
 * a second), staggered (seconds left). Any entity may have one.
 */
export function createStatus() {
  return {
    chill: 0, burning: 0, stagger: 0,
    /** How fast it can go, for what is done to it (1 as it is). */
    get pace() { return 1 - 0.6 * this.chill; },
    update(dt) { this.chill = Math.max(0, this.chill - dt * 0.35); this.burning = Math.max(0, this.burning - dt * 6); this.stagger = Math.max(0, this.stagger - dt); },
  };
}

export function createEntities() {
  const list = [];
  const p = V();
  const api = {
    list,
    /** Whether something stands between two places that nothing strikes through (the wall of the domain: domain.js). */
    between: null,
    /** Domains open in the meadow that are not the player's own (the Ashen King's Court): { owner, phase, centre, radius, contest, breakEarly(from) }. */
    domains: [],
    add(e) { if (!list.includes(e)) list.push(e); return e; },
    remove(e) { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); },
    hostile,
    /** The nearest that `e` is against, within `range` of `from` (its own feet if not given). */
    nearest(e, range = Infinity, from = e.pos) {
      let best = null, bd = range;
      for (const o of list) { if (!hostile(e, o)) continue; const d = Math.hypot(o.pos.x - from.x, o.pos.z - from.z); if (d < bd) { bd = d; best = o; } }
      return best;
    },
    /** What, not on `from`'s side, a ball of radius r at p touches (the first found), or null. */
    touches(at, r, from = null, solid = true) {
      for (const o of list) { if (!o.alive || o === from || (from && !hostile(from, o)) || (solid && !o.solid)) continue; if (reachOf(o, at) < r) return o; }
      return null;
    },
    /**
     * Something strikes, from a place outward (`r`, m) or along a line (`to`: from `at` to there, `r` wide): every entity
     * it reaches that is against whoever did it (`from`: an entity, or a faction's name) takes it, the less the further
     * from its middle (`falloff`). Says what it reached.
     */
    harm({ kind, at, r, amount, to = null, dir = null, push = 0, from = 'player', falloff = true, lift = 0, exclude = null, phenomenon = null, move = null }) {
      const by = typeof from === 'string' ? { faction: from, alive: true } : from, hit = [];
      for (const o of list) {
        if (!o.alive || exclude?.has(o) || o === by || !hostile(by, o) || !o.takes) continue;
        const d = to ? segReachOf(o, at, to) : reachOf(o, at);
        if (d > r || api.between?.(at, o.pos)) continue;
        const k = falloff ? Math.max(0.15, 1 - Math.max(0, d) / Math.max(r, 1e-3)) : 1;
        const way = dir ? dir.clone() : p.set(o.pos.x - at.x, 0, o.pos.z - at.z).normalize().clone();
        o.takes({ kind, phenomenon, amount: amount * k, at, dir: way, push: push * k, lift: lift * k, from: by, near: k, ...(move ? { move } : {}) });
        hit.push(o);
      }
      return hit;
    },
    /** How far along a ray (from o, along the unit way d) the first solid entity against `from` is, within max; or null. */
    ray(o, d, max, from = null) {
      let best = null;
      for (const e of list) {
        if (!e.alive || !e.solid || e === from || (from && !hostile(from, e))) continue;
        // (a capsule: looked for in steps of half a metre, then closely)
        const far = Math.hypot(e.pos.x - o.x, e.pos.z - o.z);
        if (far - e.radius - e.height > max) continue;
        for (let s = 0; s <= Math.min(max, far + e.height + 4); s += 0.5) {
          p.copy(d).multiplyScalar(s).add(o);
          if (reachOf(e, p) < 0) { let lo = Math.max(0, s - 0.5), hi = s; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; p.copy(d).multiplyScalar(m).add(o); if (reachOf(e, p) < 0) hi = m; else lo = m; } if (best === null || hi < best) best = hi; break; }
        }
      }
      return best;
    },
    /** Whoever walks is kept out of every solid entity, as out of a trunk. */
    block(f, who = null) {
      for (const o of list) {
        if (!o.alive || !o.solid || o === who) continue;
        if (f.y > o.pos.y + o.height || f.y + 1.8 < o.pos.y) continue;
        const dx = f.x - o.pos.x, dz = f.z - o.pos.z, d = Math.hypot(dx, dz), min = o.radius + 0.35;
        if (d < min && d > 1e-4) { f.x = o.pos.x + (dx / d) * min; f.z = o.pos.z + (dz / d) * min; }
      }
    },
    update(dt, realDt) { for (const o of list.slice()) { o.status?.update(dt); o.update?.(dt, realDt); } },
  };
  return api;
}

/**
 * The one who plays, as an entity, with a life (`most` of it, 100): whatever strikes them takes some of it and throws
 * them, and for a moment after a hit nothing takes more (`GUARD`), so that one blow is not counted twice. Out of harm's
 * way a while (`MEND_AFTER`), it comes back. At nothing they are felled: they lie where they were thrown a while
 * (`down`, and `locked`: nothing they press does anything), and then get up whole, and for a moment nothing can strike
 * them again.
 */
const byName = (h) => { const n = h.from?.name ?? (typeof h.from === 'string' ? h.from : null); return n ? n[0].toUpperCase() + n.slice(1) : '?'; };
export function createPlayer({ walker, heard, why = null }) {
  const DOWN = 4.2, SPARED = 2.5, GUARD = 0.6, MOST = 100, MEND_AFTER = 5, MEND = 9;
  let downFor = 0, spared = 0, struck = 0, felledAt = 0, clock = 0, life = MOST, hurtAt = -99, hits = 0, heldBy = null, slipLeft = 0;
  const letGo = () => me.release(heldBy);
  const me = {
    name: 'you', faction: 'player', alive: true, solid: false, radius: 0.38, height: 1.8,
    get pos() { return walker.feet; },
    /** Lying felled (and how long since, s); how hard they were last struck (0 to 1, fading); how many times struck. */
    get felled() { return downFor > 0; }, get since() { return clock - felledAt; }, get struck() { return struck; }, get hits() { return hits; },
    get locked() { return downFor > 0 || heldBy !== null; },
    /** Taken hold of by something (an entity), which carries them until it lets go (`release`), or is not there any more. Says whether it has them. */
    get held() { return heldBy !== null; },
    hold(by, { peril = false } = {}) { if (downFor > 0 || heldBy || spared > GUARD || (slipLeft > 0 && !peril)) return false; heldBy = by; walker.flying = false; return true; },
    release(by) { if (heldBy === by) { heldBy = null; walker.vel.set(0, 0, 0); walker.grounded = false; } },
    /** How much life is left, of how much; and how long since they were last hurt (s). */
    get life() { return life; }, get most() { return MOST; }, get hurt() { return clock - hurtAt; },
    /** A dash begun: for `s` seconds blows and shocks pass through them, whoever strikes, unless the blow is one that
     * must be got out of (`h.peril`). */
    slip(s) { slipLeft = Math.max(slipLeft, s); },
    get slipping() { return slipLeft > 0; },
    takes(h) {
      if (downFor > 0 || (heldBy && h.from !== heldBy)) return;
      if ((h.kind === 'blow' || h.kind === 'shock') && h.amount > 0 && slipLeft > 0 && !h.peril) { why?.slipped({ by: byName(h), move: h.move ?? h.phenomenon ?? h.kind }); feelBus.emit('slip', { at: walker.feet.clone(), foe: h.from?.pos?.clone?.() ?? null, player: walker.feet.clone(), move: h.move ?? h.phenomenon }); return; }
      // (struck again inside the guard: not hurt, and not thrown again either)
      if ((h.kind === 'blow' || h.kind === 'shock') && h.amount > 0 && spared > 0) { why?.hit({ by: byName(h), move: h.move ?? h.phenomenon ?? h.kind, amount: h.amount, absorbed: true }); return; }
      const push = h.push ?? 0, lift = h.lift ?? 0;
      if (push > 0 || lift > 0) {
        walker.vel.x += h.dir.x * push; walker.vel.z += h.dir.z * push;
        if (lift > 0) { walker.vel.y = Math.max(walker.vel.y, lift); walker.grounded = false; walker.flying = false; walker.air = 0; }
      }
      struck = Math.max(struck, Math.min(1, 0.3 + push / 30));
      if ((h.kind !== 'blow' && h.kind !== 'shock') || h.amount <= 0) return;
      life -= h.amount; hurtAt = clock; spared = GUARD; hits++;
      why?.hit({ by: byName(h), move: h.move ?? h.phenomenon ?? h.kind, amount: h.amount, peril: Boolean(h.peril), spark: Boolean(h.spark), felled: life <= 0 });
      feelBus.emit('hurt', { at: walker.feet.clone(), foe: h.from?.pos?.clone?.() ?? null, player: walker.feet.clone(), amount: h.amount, dir: h.dir?.clone?.() ?? null });
      heard?.('mahoraga', { what: 'hurtYou', big: Math.min(1, h.amount / 45) });
      if (life <= 0) {
        life = 0; downFor = DOWN; felledAt = clock; struck = 1;
        walker.flying = false;
        heard?.('mahoraga', { what: 'felled' });
      }
    },
    // (by their own time, not the world's: felled in stopped time by one who moves in it, they still get up)
    update(dt, realDt = dt) {
      const d = realDt;
      clock += d;
      if (heldBy && !heldBy.alive) letGo();
      struck = Math.max(0, struck - d * 1.5);
      spared = Math.max(0, spared - d);
      slipLeft = Math.max(0, slipLeft - d);
      if (downFor > 0) {
        // (thrown, they skid to a stop along the ground)
        if (walker.grounded) { walker.vel.x *= Math.exp(-d * 3); walker.vel.z *= Math.exp(-d * 3); }
        downFor -= d;
        if (downFor <= 0) { downFor = 0; spared = SPARED; life = MOST; }
      } else if (clock - hurtAt > MEND_AFTER) life = Math.min(MOST, life + MEND * d);
    },
    /** Up again at once, and whole (the world is being put back). */
    clear() { heldBy = null; downFor = 0; spared = 0; slipLeft = 0; struck = 0; life = MOST; hurtAt = -99; },
  };
  return me;
}

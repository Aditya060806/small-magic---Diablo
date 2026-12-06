// Domain against domain: Unlimited Void and the Shrine, open in the same place at once.
//
// Two domains cannot both be the place. Where the one stands inside the other (the Shrine drawn in narrow, inside the
// Void's wall: `inner`) they push on one another, and each eats into the other: patches of the Void's sky open in the
// Shrine's dome, and close again, with a seam of crimson and blue between, and its water gives way to the Void's floor.
// Narrowed by its vow the Shrine is the denser and the stronger; drawn wide it is thin, and the Void holds. Whichever
// is pushed out to its edge breaks, and the other has the place, and does to whoever is in it what it does.
// Where the Shrine is drawn wider than the Void (`outer`) it does not close at all: it is a domain with no wall, and its
// cuts fall on the Void's shell from outside, where a barrier is weak. The shell rings, and scars in crimson where it is
// cut; whoever made it lays it again, again; it holds or it breaks. (Shinjuku.)
// While they push, neither does what it does: the Void tells nobody anything, the Shrine cuts nobody in it, and the
// Shrine's time does not run. Each press of either domain's spell pushes; Unlimited Void held so long lets it go.
//
//   update(dt, realDt)   each frame, after the spells; push(side), concede() from them; hitShell(p, hp) from what strikes it
import * as THREE from 'three';
import { RADIUS } from './domain.js';

/** How long each kind of clash may last before it is decided as it stands (s, of the world's time). */
const MOST = 6, MOST_OUTER = 9;
/** A push: how far it moves the balance, and how often one is heard. The Shrine's even width (m). */
const PUSH = 0.07, PUSH_EVERY = 0.25, EVEN = 24;
/** The shell, outside: what it holds (out of), how often whoever made it lays it again (s), and how much. */
const SHELL = 100, REPAIR_EVERY = 1.2, REPAIR = 8;
const SCARS = 8;

export function createClash({ domain, shrine, fx, camera, time, heard }) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const rnd = fx.rnd;
  const Cv = V(), tmp = V(), tmp2 = V(), A = V(), B = V(), N = V(), T1 = V(), heavy = V();
  // phase: none, clash (they push), resolve (one has broken: the other is let have the place); mode: inner, outer
  let phase = 'none', mode = null, balance = 0, shell = SHELL, t = 0, repairT = 0, pushCool = 0, startWt = 0, won = null, after = 0, contact = 0, swing = 0, lastBal = 0;
  let shake = 0, ringAcc = 0, slashAcc = 0, heardScar = -9, clock = 0, own = 1, ink = 0, inkT = 0;
  const inks = [], cues = [];
  const scars = Array.from({ length: SCARS }, () => ({ d: V(0, 1, 0), w: 0, want: 0, k: 0 }));
  const SU = domain.own.uScars.value, CU = shrine.clashU;
  /** What the Shrine is told while they push: whether it is outside, and where the Void's shell is. */
  const contest = { outer: false, C: Cv, R: RADIUS, crack: 0 };

  /** A scar on the shell where it was struck (outside), so deep; or the deepest, near it, deeper. */
  function scar(p, w) {
    tmp.subVectors(p, Cv).normalize();
    let best = null, low = null;
    for (const s of scars) { if (s.w > 0 && s.d.dot(tmp) > 0.94 && (!best || s.d.dot(tmp) > best.d.dot(tmp))) best = s; if (!low || s.w < low.w) low = s; }
    if (best) { best.w = Math.min(1.2, best.w + w); best.d.lerp(tmp, 0.1).normalize(); } else { low.d.copy(tmp); low.w = w; }
  }
  /** The deepest scar, as a place on the shell (where it will break from). */
  function deepest(out) { let s = scars[0]; for (const x of scars) if (x.w > s.w) s = x; return out.copy(s.d).multiplyScalar(RADIUS).add(Cv); }
  function write() {
    for (let i = 0; i < SCARS; i++) { const s = scars[i]; SU[i].set(s.d.x, s.d.y, s.d.z, s.w); }
  }

  function begin() {
    const C = shrine.centre, d = Math.hypot(C.x - Cv.copy(domain.centre).x, C.z - Cv.z);
    mode = shrine.size >= RADIUS + 2 + d ? 'outer' : 'inner';
    // (never wall on wall: the Shrine drawn in the width of the Void, inside it, is drawn a little narrower)
    if (mode === 'inner' && d < 1 && shrine.size > RADIUS - 1.5) shrine.size = RADIUS - 1.5;
    phase = 'clash'; t = 0; balance = 0; lastBal = 0; shell = SHELL; repairT = 0; pushCool = 0; won = null; after = 0; contact = 0; own = 1;
    startWt = time?.wt ?? 0;
    for (const s of scars) { s.w = 0; s.want = 0; s.k = 0.6 + 0.8 * Math.random(); }
    // (inside: the cracks in the Void's wall will open where they are, as the Shrine has the better of it)
    if (mode === 'inner') for (const s of scars) { const a = Math.random() * 6.283, y = 0.15 + 0.75 * Math.random(), r = Math.sqrt(1 - y * y); s.d.set(Math.cos(a) * r, y, Math.sin(a) * r); }
    contest.outer = mode === 'outer'; contest.R = RADIUS;
    shrine.contest = contest;
    shake = 1.2; inks.push(-1, 1); inkT = 0;
    heard?.('clash', { what: 'begin', mode, p: Cv.clone() });
    cues.push('clash');
  }
  /** It is decided: by whom, from where. */
  function end(by, from = null) {
    if (phase !== 'clash') return;
    phase = 'resolve'; won = by; after = 0;
    shrine.contest = null;
    if (by === 'void') {
      // (the Shrine's dome breaks, and the Void does what it does to whoever is in it, as if it had just opened)
      shrine.breakEarly(from ?? tmp.copy(Cv));
      domain.reHit();
    } else if (domain.phase === 'open') domain.shatter('shrine', from ?? deepest(heavy));
    shake = 1.6; inks.push(1, -1, 1); inkT = 0;
    heard?.('clash', { what: 'won', by, mode });
  }
  function clear() {
    phase = 'none'; mode = null; balance = 0; shell = SHELL; won = null; shake = 0; contact = 0; own = 1; inks.length = 0; ink = 0;
    for (const s of scars) { s.w = 0; s.want = 0; }
    write();
    CU.uClash.value.set(0, 0, 0, 0); Object.assign(CU.uOwn.value, { x: 0, y: 0, z: 1 }); contest.crack = 0;
    if (shrine.contest === contest) shrine.contest = null;
  }

  const api = {
    get phase() { return phase; }, get mode() { return mode; }, get active() { return phase === 'clash'; },
    get outer() { return phase !== 'none' && mode === 'outer'; }, get inner() { return phase !== 'none' && mode === 'inner'; },
    /** -1, the Shrine has it all; 1, the Void. How much of the place each has (0 to 1). */
    get balance() { return balance; }, get shrineOwn() { return own; }, get voidOwn() { return 1 - own; },
    /** What is left of the Void's shell (outside), of 100. */
    get shell() { return shell; }, get won() { return won; }, get since() { return t; },
    /** How much of the Shrine the eye is to be given (the page's red and dark): from in the Void, only what of it is there. */
    get shrineSeen() { return phase === 'none' || !domain.inside ? 1 : mode === 'outer' ? 0 : own; },
    /** How hard they push, 0 to 1 (for the ear). */
    get contest() { return phase === 'clash' ? Math.min(1, contact) : 0; },
    get shake() { return shake; }, get ink() { return ink; }, cues, scars,
    /**
     * A press of either domain's spell, while they push: it pushes. Says whether it was a push (else it is to do what
     * it would do).
     */
    push(side) {
      if (phase !== 'clash') return false;
      if (pushCool > 0) return true;
      pushCool = PUSH_EVERY;
      if (side === 'void') {
        balance = Math.min(1, balance + PUSH); if (mode === 'outer') shell = Math.min(SHELL, shell + 6);
        // (the wall rings where the eye looks at it)
        camera.getWorldDirection(tmp); tmp2.copy(camera.position).sub(Cv); const k = tmp2.length() < RADIUS ? 1 : -1;
        domain.ringAt(A.copy(tmp).multiplyScalar(k).add(tmp2.normalize().multiplyScalar(-k * 0.3)).normalize().multiplyScalar(RADIUS).add(Cv));
      } else { balance = Math.max(-1, balance - PUSH); if (mode === 'outer') shell = Math.max(0, shell - 5); shrine.flare(1); }
      shake = Math.max(shake, 0.6);
      heard?.('clash', { what: 'push', by: side, p: camera.position.clone() });
      return true;
    },
    /** Unlimited Void held, while they push: whoever made it lets it go. */
    concede() { if (phase === 'clash') end('shrine'); },
    /** The shell struck from outside, at a place, so hard. */
    hitShell(p, hp = 18) {
      if (phase !== 'clash') return;
      if (mode === 'outer') shell = Math.max(0, shell - hp); else balance = Math.max(-1, balance - hp / 300);
      scar(p, 0.25 + hp / 60); domain.ringAt(p); shake = Math.max(shake, 0.5);
      heard?.('clash', { what: 'scar', p: p.clone(), big: true });
    },
    end, clear,
    update(dt, realDt) {
      clock += realDt;
      shake = Math.max(0, shake - realDt * 1.6);
      if (inks.length) { ink = inks[0]; inkT += realDt; if (inkT >= 1 / 24) { inkT = 0; inks.shift(); } } else ink = 0;
      // (wound back to before they met: they never did)
      if (phase !== 'none' && time?.back > 0 && time.wt < startWt) { clear(); return; }
      if (phase === 'none') {
        if (domain.phase !== 'open' || !domain.full || (shrine.phase !== 'rise' && shrine.phase !== 'live')) return;
        Cv.copy(domain.centre);
        const C = shrine.centre;
        if (Math.hypot(C.x - Cv.x, C.z - Cv.z) >= shrine.size + RADIUS) return;
        begin();
      }
      if (phase === 'clash') {
        // (ended from elsewhere: broken from within, let fall, unmade, the Shrine wound away or broken by another)
        if (domain.phase !== 'open') { if (domain.phase === 'fall') { won = 'shrine'; phase = 'resolve'; after = 0; shrine.contest = null; heard?.('clash', { what: 'won', by: 'shrine', mode }); } else { clear(); return; } }
        else if (shrine.phase !== 'rise' && shrine.phase !== 'live') { if (shrine.phase === 'fall' || shrine.phase === 'finale') { won = 'void'; phase = 'resolve'; after = 0; shrine.contest = null; domain.reHit(); heard?.('clash', { what: 'won', by: 'void', mode }); } else { clear(); return; } }
      }
      if (phase === 'clash') {
        t += dt; pushCool = Math.max(0, pushCool - realDt);
        contact = Math.min(1, contact + dt / 0.6);
        const R = shrine.size;
        if (mode === 'inner') {
          // the Shrine narrowed by its vow is the stronger; drawn wide, the weaker; and each surges and gives a little as they push
          const pS = 0.9 * (EVEN / R) ** 1.2, pV = 0.9;
          balance += dt * (0.22 * (pV - pS) + 0.05 * Math.sin(t * 2.3) * Math.sin(t * 0.71 + 1));
          balance = Math.max(-1, Math.min(1, balance));
          for (const s of scars) s.want = 0.55 * Math.max(0, -balance) * s.k;
          // (and the Shrine's wall cracks as the Void has the better of it)
          contest.crack = 0.4 * Math.max(0, balance) * contact;
          if (Math.abs(balance) >= 1 || t >= MOST) end(balance > 0 ? 'void' : 'shrine', balance > 0 ? null : deepest(heavy));
        } else {
          // outside, cut and cut; and laid again as often
          shell -= dt * 22 * (46 / R);
          repairT += dt;
          if (repairT >= REPAIR_EVERY) { repairT -= REPAIR_EVERY; shell = Math.min(SHELL, shell + REPAIR); for (const s of scars) s.w *= 0.7; heard?.('clash', { what: 'repair', p: Cv.clone() }); }
          shell = Math.max(0, shell);
          balance = shell / (SHELL / 2) - 1;
          // its cuts on the shell, so many to the second (the more, the nearer the Shrine is drawn to it), where the eye sees them
          slashAcc += dt * (40 + 80 * (46 / R));
          ringAcc = Math.max(0, ringAcc - realDt * 10);
          tmp2.copy(camera.position).sub(Cv).normalize();
          for (; slashAcc >= 1; slashAcc--) {
            // (most where it is cut already, deeper; some anywhere it is seen, a fresh wound)
            const at = scars[Math.floor(Math.random() * SCARS)];
            if (at.w > 0.05 && Math.random() < 0.75) N.copy(at.d).add(tmp.set(rnd(0.22), rnd(0.22), rnd(0.22))).normalize();
            else { N.set(rnd(1), Math.random(), rnd(1)).normalize().addScaledVector(tmp2, 0.8).normalize(); N.y = Math.abs(N.y) * 0.9 + 0.04; N.normalize(); }
            T1.set(rnd(1), rnd(1), rnd(1)).cross(N).normalize();
            const L = 2 + 3 * Math.random(), lift = RADIUS + 0.25;
            A.copy(N).multiplyScalar(RADIUS).addScaledVector(T1, -L / 2).normalize().multiplyScalar(lift).add(Cv);
            B.copy(N).multiplyScalar(RADIUS).addScaledVector(T1, L / 2).normalize().multiplyScalar(lift).add(Cv);
            shrine.mark(A, B, 1.6, 0.5);
            scar(tmp.copy(N).multiplyScalar(RADIUS).add(Cv), 0.04);
            if (ringAcc < 1) { ringAcc += 1; domain.ringAt(tmp); }
            for (let q = 0; q < 2; q++) fx.spawn({ kind: 1, x: tmp.x, y: tmp.y, z: tmp.z, vx: N.x * 6 + rnd(4), vy: N.y * 6 + rnd(4), vz: N.z * 6 + rnd(4), life: 0.25 + 0.3 * Math.random(), size: [0.07, 0.016], colour: Math.random() < 0.6 ? [1, 0.2, 0.1] : [1, 0.9, 0.85], grav: -9, drag: 1.2 });
            if (clock - heardScar > 1 / 12) { heardScar = clock; heard?.('clash', { what: 'scar', p: tmp.clone() }); }
          }
          for (const s of scars) s.want = s.w;
          if (shell <= 0) end('shrine', deepest(heavy)); else if (t >= MOST_OUTER) end('void');
        }
        // (the domains shake as the balance swings)
        swing += ((dt > 0 ? Math.abs(balance - lastBal) / dt : 0) - swing) * Math.min(1, realDt * 4); lastBal = balance;
        shake = Math.max(shake, (0.25 + 0.3 * Math.min(2, swing)) * contact);
        own = 1 - contact * (0.5 + 0.5 * balance);
      } else if (phase === 'resolve') {
        after += realDt;
        // (the Shrine that has the place takes the rest of it; the Void that has it leaves the Shrine's pieces as they were)
        if (won === 'shrine') own = Math.min(1, own + realDt * 2.5);
        for (const s of scars) s.want = won === 'shrine' ? s.w : s.w * Math.exp(-realDt * 3);
        if (won === 'shrine' ? domain.phase === 'idle' : shrine.phase === 'idle') { clear(); return; }
        if (won === 'shrine' && own >= 1 && domain.phase === 'idle') { clear(); return; }
      }
      // the scars, eased toward what they are to be
      for (const s of scars) s.w += (s.want - s.w) * Math.min(1, realDt * (mode === 'outer' ? 30 : 3));
      write();
      // the Shrine is told how much of it is its own (inside), and where the shell is (outside)
      const inner = mode === 'inner' && (phase === 'clash' || (phase === 'resolve' && !(won === 'shrine' && own >= 1)));
      CU.uClash.value.set(Cv.x, Cv.y, Cv.z, RADIUS);
      Object.assign(CU.uOwn.value, { x: inner ? 1 : 0, y: mode === 'outer' && phase !== 'none' ? 1 : 0, z: own });
    },
  };
  return api;
}

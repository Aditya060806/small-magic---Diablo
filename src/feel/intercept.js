// Interception: his magic turned, not blocked (AUDIOVISUAL-LANGUAGE.md §4, the 'intercept' moment). On in the Gym and
// in ?feel only (main.js makes it only then); an experiment, to be kept or thrown away by playing it.
//
// Three ways to answer what he throws at you (his Rends, unseen in flight but for a waver, and his shards):
//   turn   a gust (the wind spell) that meets it in the air turns it: back at him if the gust was blown his way (it
//          cuts him, shakes his balance), aside otherwise. His glint says when: a gust cast on it meets the Rend.
//   ward   G: a ward, up 0.75 s. Raised just as it arrives (its first 0.16 s), it sends it back; later, it only stops
//          it. Then a moment before it can be raised again. (F would be natural, but F holds the strafe.)
//   sever  the Cleave: a line drawn across its way, between it and you, cuts it out of the air.
// Each says so on the feel bus: feelBus.emit('deflect', { at, foe, player, how: 'turn'|'ward'|'sever', returned }),
// and the director plays the 'intercept' recipe. The ward also says 'ward' when it goes up ({ at, player, foe }), for
// whoever draws it (vfx): here it is only a closed figure of runes, the language's shape for protection.
//
//   const x = createIntercept({ kings, spells, walker, fx }); x.mount(); each frame: x.update(worldDt) (the windows keep the clock of what they meet)
import { feelBus } from './bus.js';

export const WARD = { lasts: 0.75, sharp: 0.16, every: 0.9 };
const TEAL = [0.3, 0.92, 0.85];

export function createIntercept({ kings, spells, walker, fx = null }) {
  const shots = [];
  const ward = { t: -1, wait: 0, n: 0 };
  const stats = { turn: 0, ward: 0, sever: 0, blocked: 0 };
  let cutSeen = 0, mounted = false;
  const K = () => kings?.first ?? null;
  const chest = () => ({ x: walker.feet.x, y: walker.feet.y + 1.1, z: walker.feet.z });

  function say(how, s, returned) {
    const k = K();
    stats[how]++;
    feelBus.emit('deflect', { at: s.pos.clone(), foe: k?.entity?.pos?.clone() ?? null, player: walker.feet.clone(), how, returned, shot: s.kind, king: k });
  }
  /** The ward, raised (now, if it can be). Says whether it went up. */
  function raise() {
    if (ward.t >= 0 || ward.wait > 0) return false;
    ward.t = 0; ward.n++;
    const k = K(), f = walker.feet;
    feelBus.emit('ward', { at: f.clone(), player: f.clone(), foe: k?.entity?.pos?.clone() ?? null });
    if (fx) {
      // a closed figure: six runes in a small upright ring just before you, toward him (small and faint: it is in the
      // line to him, and must not hide him; vfx may draw it properly on 'ward')
      const p = k?.entity?.pos, a0 = p ? Math.atan2(p.x - f.x, p.z - f.z) : walker.yaw, fx0 = Math.sin(a0), fz0 = Math.cos(a0);
      const cx = f.x + fx0 * 0.8, cy = f.y + 1.15, cz = f.z + fz0 * 0.8;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, r = 0.5;
        fx.spawn({ kind: 7, x: cx + Math.cos(a) * r * fz0, y: cy + Math.sin(a) * r, z: cz - Math.cos(a) * r * fx0, life: WARD.lasts, size: [0.1, 0.1], colour: TEAL, alpha: 0.6 });
      }
    }
    return true;
  }

  function gustTurns(s) {
    for (const g of spells?.gusts ?? []) {
      if (g.t >= g.life) continue;
      const rx = s.pos.x - g.x, rz = s.pos.z - g.z, along = rx * g.dx + rz * g.dz, lat = Math.abs(rx * g.dz - rz * g.dx);
      if (along > 1.5 || along < -4 || lat > g.wide * 0.8) continue;
      const k = K(), p = k?.entity?.pos;
      // (blown his way: back at him; across: aside, the way the gust goes)
      const toward = p ? ((p.x - s.pos.x) * g.dx + (p.z - s.pos.z) * g.dz) / (Math.hypot(p.x - s.pos.x, p.z - s.pos.z) || 1) : 0;
      const back = toward > 0.3;
      const way = s.pos.clone().set(g.dx, 0, g.dz);
      if (!k.shots.turn(s, { back, way })) return false;
      say('turn', s, back);
      return true;
    }
    return false;
  }
  function wardTakes(s) {
    if (ward.t < 0) return false;
    const c = chest(), d = Math.hypot(s.pos.x - c.x, s.pos.y - c.y, s.pos.z - c.z);
    const arriving = s.kind === 'rend' ? s.eta <= 0.07 || d < 3 : d < 1.7;
    if (!arriving) return false;
    const k = K();
    if (ward.t <= WARD.sharp) {
      if (!k.shots.turn(s, { back: true, hurt: 55 })) return false;
      say('ward', s, true);
    } else {
      if (!k.shots.drop(s)) return false;
      stats.blocked++;
      feelBus.emit('warded', { at: s.pos.clone(), player: walker.feet.clone(), shot: s.kind });
    }
    return true;
  }
  /** A Cleave just cut: whatever of his is in the air with its line between it and you is cut out of it. */
  function severBy(cut) {
    const k = K(); if (!k?.shots) return;
    const c = chest();
    for (const s of k.shots.list(shots)) {
      const sp = cut.n.x * (s.pos.x - cut.eye.x) + cut.n.y * (s.pos.y - cut.eye.y) + cut.n.z * (s.pos.z - cut.eye.z);
      const sq = cut.n.x * (c.x - cut.eye.x) + cut.n.y * (c.y - cut.eye.y) + cut.n.z * (c.z - cut.eye.z);
      if (sp * sq > 0) continue;
      const u = sp / (sp - sq || 1e-6), x = s.pos.x + (c.x - s.pos.x) * u, y = s.pos.y + (c.y - s.pos.y) * u, z = s.pos.z + (c.z - s.pos.z) * u;
      const mx = x - cut.eye.x, my = y - cut.eye.y, mz = z - cut.eye.z;
      if (Math.hypot(mx, my, mz) > cut.reach + 1) continue;
      const ang = Math.atan2(mx * cut.e2.x + my * cut.e2.y + mz * cut.e2.z, mx * cut.e1.x + my * cut.e1.y + mz * cut.e1.z);
      if (ang < -0.2 || ang > cut.theta + 0.2) continue;
      if (k.shots.drop(s)) say('sever', s, false);
    }
  }

  const api = {
    /** Everything let go (the meadow reset, a drill changed): the ward down, its wait over (GPT review, P2). */
    clear() { ward.t = -1; ward.wait = 0; },
    stats, ward, WARD,
    get up() { return ward.t >= 0; }, get sharp() { return ward.t >= 0 && ward.t <= WARD.sharp; },
    raise,
    /** (for the checks) as if a Cleave had just cut along `cut` ({ eye, n, e1, e2, theta, reach }). */
    sever: (cut) => severBy(cut),
    mount() {
      if (mounted || typeof addEventListener === 'undefined') return;
      mounted = true;
      addEventListener('keydown', (e) => { if (e.code === 'KeyG' && !e.repeat) raise(); });
    },
    /** Each frame, by whoever plays' own time (they are not slowed by the director). */
    update(dt) {
      if (ward.t >= 0) { ward.t += dt; if (ward.t > WARD.lasts) { ward.t = -1; ward.wait = WARD.every; } }
      else ward.wait = Math.max(0, ward.wait - dt);
      const k = K();
      if (!k?.shots || k.phase !== 'fight') return;
      const cut = spells?.cleave?.lastCut;
      if (cut && cut.id !== cutSeen) { cutSeen = cut.id; severBy(cut); }
      for (const s of k.shots.list(shots)) { if (!gustTurns(s)) wardTakes(s); }
    },
  };
  return api;
}

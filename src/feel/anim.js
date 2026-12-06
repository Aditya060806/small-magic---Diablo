// The Warden's body in a fight (feel/anim): what he does with himself when the fight says something happened.
//
// It listens to the feel bus and to what the player is doing with his spells, and plays the moves of
// warden-acts.js on him (wizard.js `act`): a slip that goes the way he went, the perfect slip's composure and the
// counter-ready stance that follows it, the counter's flick out of that stance, the elemental two-step (the frost set,
// the fire thrust), the turn and the ward, the rise when Orvane breaks, the weight of a great spell let go and the
// held aftermath of it landing, and a blow taken from the side it came from.
//
// Nothing here waits: every act starts on the frame it is asked for, and its first frame is already the move. Only
// in the Gym or ?feel (main.js makes it only there). His body runs at full speed while the director slows the world.
//
//   const anim = createFeelAnim({ me, walker, spells, guard, kings }); each frame, after me.drive: anim.update(dt)
import { feelBus } from './bus.js';
import { ACTS } from './warden-acts.js';
import { SPELLS } from '../spells.js';

export function createFeelAnim({ me, walker, spells, guard = null, kings = null }) {
  const settings = { on: true, twos: true, scarf: true };
  const spec = (n) => (ACTS[n] ? { ...ACTS[n], name: n, next: ACTS[n].next ? spec(ACTS[n].next) : undefined } : null);
  const SPEC = Object.fromEntries(Object.keys(ACTS).map((n) => [n, spec(n)]));
  let lastKick = me.is.kick ?? 0, pouring = false, warding = false, frostUntil = -1, clock = 0, queued = null;
  const log = [];
  const play = (n, o) => {
    if (!settings.on || me.is.dead) return false;
    const ok = me.act(SPEC[n], o);
    if (ok) { log.push({ t: +clock.toFixed(3), act: n }); if (log.length > 60) log.shift(); }
    return ok;
  };
  // (a way in the world, as he faces: forward and to his left)
  const local = (x, z) => { const y = walker.yaw, sy = Math.sin(y), cy = Math.cos(y); return { f: x * sy + z * cy, l: x * cy - z * sy }; };
  const busy = () => me.acting;

  // 1. the slips: the way he went, as he faces
  let lastWay = 'away';
  feelBus.on('dash', (e) => {
    if (e.up > 0 || me.is.fly) return;
    const { f, l } = local(e.way[0], e.way[1]);
    const way = Math.abs(l) > Math.abs(f) * 0.8 ? (l > 0 ? 'left' : 'right') : f > 0 ? 'forward' : 'away';
    lastWay = way;
    play(`slip ${way}`);
  });
  // 8. THE ASHEN VERDICT, from her side (king-verdict.js; the moves in warden-acts.js §8). Its perfect slips are
  // POISED: the way the dash went, tall and narrow, short (0.42 s, then ready: the next blow is already coming). The
  // dive's is the SENTENCE (VERDICT BROKEN): the finisher's stance held while the world is, legs free; the blow she
  // throws out of it is the JUDGEMENT. A jump begun while the crescent is coming is the VAULT, and the crescent passing
  // under her feet (above 0.4 m: king.js judges the same) is said on the bus as 'vault' for the director.
  const V = { crescentUntil: -1, broken: -1, vaulting: false };
  const endVerdict = () => { V.crescentUntil = V.broken = -1; if (busy() === 'sentence') me.endAct('sentence'); };
  feelBus.on('verdict', (e) => {
    const n = e?.name;
    if (n === 'hit:palm') V.crescentUntil = clock + 0.9; // (his clock may drag after a slip: generous; closed by the hit)
    else if (n === 'hit:crescent') {
      V.crescentUntil = -1;
      const f = walker.feet, gy = walker.world?.ground?.(f.x, f.z) ?? f.y;
      if (!walker.grounded && f.y - gy > 0.4 && e.result !== 'hit') feelBus.emit('vault', { at: f.clone(), player: f.clone(), foe: e.at?.clone?.() ?? null, king: e.king, verdict: true });
    } else if (n === 'rise' || n === 'end') endVerdict();
    else if (n === 'cancel') V.crescentUntil = -1; // (cut off: VERDICT BROKEN, if it was earned, is kept, and her sentence with it)
  });
  feelBus.on('hurt', () => { V.broken = -1; });
  // 2. the perfect slip: composure (the Verdict's: its poise, or its sentence), then ready for as long as the counter is earned
  feelBus.on('perfectSlip', (e) => {
    const left = guard?.counter > 0 ? guard.counter : 1.8;
    if (e?.verdictHit === 'verdict') { V.broken = clock + 3.2; play('sentence'); return; }
    if (e?.verdictHit) { play(`poise ${lastWay}`, { next: { for: Math.max(0.4, left - 0.42) } }); return; }
    play('composure', { next: { for: Math.max(0.4, left - 0.62) } });
  });
  // 6. the break: he rises (after the composure or the counter, if one is playing: it is not cut off)
  feelBus.on('break', () => { const a = busy(); if (a === 'composure' || a === 'counter' || a === 'thrust' || a === 'judgement') queued = { n: 'rise', o: { for: 2.2 }, at: clock + 0.2 }; else if (a !== 'sentence') play('rise', { for: 2.2 }); }); // (feel/motion2: 0.45 → 0.2 s: the finisher's stance comes while he is still held; the sentence is that stance already)
  feelBus.on('impact', () => play('aftermath', { for: 2.2 }));
  // 5. a turned projectile (the drills' interception verbs, when they come)
  feelBus.on('deflect', () => play('turn'));
  // 7. struck: from the side the blow came from (it drives the other way)
  feelBus.on('hurt', (e) => {
    let x = 0, z = 0;
    if (e.dir) { x = -e.dir.x; z = -e.dir.z; } else if (e.foe && e.player) { x = e.foe.x - e.player.x; z = e.foe.z - e.player.z; }
    if (!x && !z) return play('hit front');
    const { f, l } = local(x, z);
    play(`hit ${Math.abs(l) > Math.abs(f) ? (l > 0 ? 'left' : 'right') : f > 0 ? 'front' : 'back'}`);
  });

  return {
    settings, log, SPEC,
    /** Each frame, after `me.drive` and before `me.update`: what the player is doing with his spells. */
    update(dt) {
      clock += dt;
      me.is.style = settings.scarf; me.is.twos = settings.twos;
      if (queued && (clock >= queued.at || !busy())) { play(queued.n, queued.o); queued = null; }
      const key = SPELLS[spells?.selected ?? 0]?.key;
      // 4. the frost set: held as long as a spell is poured
      const pours = Boolean(me.is.pour);
      if (pours && !pouring && busy() !== 'set') play('set', { for: 30 });
      if (!pours && pouring) me.endAct('set');
      if (pours && key === 'frost') frostUntil = clock + 2.5;
      pouring = pours;
      // 5. the ward: snapped up, held while it is
      const wards = Boolean(me.is.ward);
      if (wards && !warding) play('ward', { for: 30 });
      if (!wards && warding) me.endAct('ward');
      warding = wards;
      // 8. the vault: a jump begun while the crescent is coming (the first frame off the ground is already the move)
      const air = !walker.grounded && (walker.vel?.y ?? 0) > 2.5;
      if (air && !V.vaulting && clock < V.crescentUntil && !me.is.fly) play('vault');
      V.vaulting = air || (!walker.grounded && V.vaulting);
      // a spell thrown: what it is thrown out of says how
      const kick = me.is.kick ?? 0, thrown = kick > lastKick + 0.25 && !pours;
      lastKick = kick;
      if (!thrown) return;
      const a = busy(), chilled = (kings?.first?.chill ?? 0) > 0.3;
      if (clock < V.broken && (a === 'sentence' || guard?.counter > 0)) { V.broken = -1; play('judgement'); } // 8, the reward
      else if (a === 'ready' || a === 'composure' || a?.startsWith?.('poise') || (guard?.counter > 0 && a !== 'set')) play('counter'); // 3
      else if (key === 'fire' && (clock < frostUntil || chilled)) play('thrust'); // 4, the finish
      else if (key === 'wind') play('turn'); // 5
      else if ((me.got?.gathered ?? 0) > 0.6) play('release'); // 6, a great spell let go
    },
    /** Whether he keeps facing the way he looks through a slip (main.js: the dash then does not turn him). */
    get slips() { return settings.on; },
    /** (the Ashen Verdict's state, for tests) */
    get verdict() { return { crescent: Math.max(0, V.crescentUntil - clock), broken: Math.max(0, V.broken - clock), vaulting: V.vaulting }; },
    /** The meadow put back (main.js resetMeadow). */
    clear() { queued = null; V.crescentUntil = V.broken = -1; V.vaulting = false; },
  };
}

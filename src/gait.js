// Feet that stand on the world. A footstep planner for a two-legged body, shared by the bosses (each with its own
// measures and manner): a foot on the ground stays exactly where it was put, whatever the body does above it, until it
// is lifted; a lifted foot travels on a curve to where the body will need it when it lands. The pelvis is let down as
// far as the legs need to reach their feet, so the body rises over a planted leg and sinks between two (the bob of a
// walk is the geometry of it, not a sine laid over it). Turning on the spot, being shoved, settling into a stance: the
// feet are left behind and step after it, one at a time.
//
// Why: feet drawn as a sine about a moving body slide on the ground and, sped up, blur; a heavy body is read by its
// feet staying put and its weight going from one to the other.
//
//   createGait(cfg) -> { update(dt, s) -> out, reset(), feet }
//   cfg: {
//     S            world metres per rig unit
//     hipY         the hip joints' height over the ankles when he stands straight (units)
//     hipX         the hip joints' distance from the middle (units)
//     ankle        the ankle's height over the sole (units)
//     leg          thigh + shin (units)
//     cadence(v)   steps per second at speed v (m/s), both feet
//     duty(v)      the share of a stride each foot is down (> 0.5: always one on the ground)
//     lift(v)      how high a swinging foot is lifted (m)
//   }
//   s (each frame): { x, z (where he is), yaw, vx, vz (how he is going: what he really moved), ground(x, z),
//     stance: { width (units, each foot from the middle), fore: [left, right] (units, before him) },
//     free: [bool, bool] (a foot held by a move: a kick; the planner lets it be), air (both feet off the ground),
//     hurry (0..1: a step taken quick, as when shoved or settling into a stance) }
//   out: { legs: [{ x, y, z, yaw, pitch, down }], drop (m the pelvis comes down), sway (m, toward the foot he is on),
//          steps: [{ foot, x, z, hard }] (feet set down this frame), reach (worst leg's share of its length) }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const quint = (u) => u * u * u * (u * (u * 6 - 15) + 10);

export function createGait(cfg) {
  const { S, hipY, hipX, ankle, leg } = cfg;
  const L = leg * S, H0 = hipY * S;
  const mkFoot = () => ({ mode: 'new', x: 0, y: 0, z: 0, yaw: 0, fx: 0, fz: 0, fyaw: 0, tx: 0, tz: 0, tyaw: 0, t: 0, dur: 0.3, h: 0.1, down: 0 });
  const feet = [mkFoot(), mkFoot()];
  let last = 1, since = 0, drop = 0, dropV = 0, sway = 0;
  const out = { legs: [{}, {}], drop: 0, sway: 0, steps: [], reach: 0 };

  /** Where foot i belongs under him, `ahead` s from now if he keeps going as he is going. */
  function home(i, s, ahead) {
    const k = i === 0 ? 1 : -1;
    const yaw = s.yaw + (s.yawV ?? 0) * ahead;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), lx = Math.cos(yaw), lz = -Math.sin(yaw);
    const w = (s.stance?.width ?? 0.2) * S * k, f = (s.stance?.fore?.[i] ?? 0) * S;
    return { x: s.x + s.vx * ahead + lx * w + fx * f, z: s.z + s.vz * ahead + lz * w + fz * f, yaw };
  }
  function lift(i, s, dur, aheadExtra) {
    const f = feet[i];
    // (it lands where the body will be over it halfway through its time on the ground)
    const h = home(i, s, dur + aheadExtra);
    f.mode = 'swing'; f.t = 0; f.dur = dur;
    f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; f.tx = h.x; f.tz = h.z; f.tyaw = h.yaw;
    const sp = Math.hypot(s.vx, s.vz), dist = Math.hypot(h.x - f.x, h.z - f.z);
    f.h = Math.min(cfg.lift(sp), 0.05 + dist * 0.22);
    last = i; since = 0;
  }
  function plant(i, s, x, z, yaw) { const f = feet[i]; f.mode = 'stance'; f.x = x; f.z = z; f.yaw = yaw; f.y = s.ground(x, z); }

  function update(dt, s) {
    out.steps.length = 0;
    const sp = Math.hypot(s.vx, s.vz);
    since += dt;
    // ---- what each foot does
    for (let i = 0; i < 2; i++) {
      const f = feet[i];
      if (f.mode === 'new' || (s.air && f.mode !== 'air')) {
        const h = home(i, s, 0);
        if (s.air) { f.mode = 'air'; f.x = h.x; f.z = h.z; f.yaw = h.yaw; }
        else plant(i, s, h.x, h.z, h.yaw);
      }
      if (f.mode === 'air' && !s.air) {
        // (down again: each foot set where it comes down, the harder the faster he came)
        const h = home(i, s, 0); plant(i, s, h.x * 0.6 + f.x * 0.4, h.z * 0.6 + f.z * 0.4, h.yaw);
        out.steps.push({ foot: i, x: f.x, z: f.z, hard: 1 });
      }
      if (s.free?.[i]) { if (f.mode === 'stance') f.mode = 'held'; continue; }
      if (f.mode === 'held') { f.mode = 'stance'; f.y = s.ground(f.x, f.z); }
      if (f.mode === 'air') { const h = home(i, s, 0); f.x = h.x; f.z = h.z; f.yaw = h.yaw; f.y = s.ground(f.x, f.z); continue; }
      if (f.mode === 'swing') {
        f.t = Math.min(f.dur, f.t + dt);
        // (early in the swing the landing still follows him; late in it, it is committed)
        const u = f.t / f.dur;
        if (u < 0.6) {
          const h = home(i, s, (f.dur - f.t) + (sp > 0.3 ? stanceT(sp) * 0.5 : 0));
          const k = Math.min(1, dt * 10);
          f.tx += (h.x - f.tx) * k; f.tz += (h.z - f.tz) * k; f.tyaw += wrap(h.yaw - f.tyaw) * k;
        }
        const q = quint(u);
        f.x = f.fx + (f.tx - f.fx) * q; f.z = f.fz + (f.tz - f.fz) * q; f.yaw = f.fyaw + wrap(f.tyaw - f.fyaw) * q;
        f.y = s.ground(f.x, f.z) + f.h * 16 * u * u * (1 - u) * (1 - u);
        if (f.t >= f.dur) {
          plant(i, s, f.tx, f.tz, f.tyaw);
          out.steps.push({ foot: i, x: f.x, z: f.z, hard: clamp(sp / 3, 0.25, 1) });
        }
      }
    }
    // ---- a foot about to be left out of reach goes now, whatever the rhythm (a body caught off its feet steps): if the
    // other is in the air and most of the way down, it is put down early, so this one can go
    {
      let far = -1, farD = 0;
      for (let i = 0; i < 2; i++) {
        const f = feet[i]; if (f.mode !== 'stance') continue;
        const k = i === 0 ? 1 : -1;
        const hx = s.x + Math.cos(s.yaw) * hipX * S * k, hz = s.z - Math.sin(s.yaw) * hipX * S * k;
        const d = Math.hypot(f.x - hx, f.z - hz);
        if (d > 0.6 * L && d > farD) { farD = d; far = i; }
      }
      if (far >= 0) {
        const o = feet[1 - far];
        if (o.mode === 'swing' && o.t / o.dur > 0.45) o.dur = Math.max(o.t + 1e-3, Math.min(o.dur, o.t + 0.05));
        else if (o.mode === 'stance') lift(far, s, 0.24, sp > 0.35 ? stanceT(sp) * 0.5 : 0);
      }
    }
    // ---- when the next foot goes
    const swinging = feet.some((f) => f.mode === 'swing');
    const heldOrAir = feet.some((f) => f.mode === 'held' || f.mode === 'air');
    if (!swinging && !heldOrAir) {
      if (sp > 0.35) {
        // walking: one after the other, at the cadence for the speed (the double support between them)
        // (going sideways the steps are shorter, and so more of them: legs reach less across than ahead)
        const lat = Math.abs(s.vx * Math.cos(s.yaw) - s.vz * Math.sin(s.yaw)) / sp;
        const C = Math.min(3.4, cfg.cadence(sp) / (1 - 0.42 * lat)), duty = cfg.duty(sp), stepT = 1 / C, swingT = (2 / C) * (1 - duty);
        if (since >= stepT) {
          // (the other foot, as a walk goes; unless this one has been left the further behind: going round, sideways,
          // starting off, it is not always the other's turn)
          const e0 = err(0, s), e1 = err(1, s);
          const next = 1 - last, other = last;
          lift((other === 0 ? e0 : e1) > 1.5 * (next === 0 ? e0 : e1) + 0.05 ? other : next, s, swingT, stanceT(sp) * 0.5);
        }
      } else {
        // standing: a foot steps only once he has gone off it (turned, shoved, set himself in another stance)
        let worst = -1, wErr = 0;
        for (let i = 0; i < 2; i++) {
          const h = home(i, s, 0), f = feet[i];
          const err = Math.hypot(h.x - f.x, h.z - f.z) / S + Math.abs(wrap(h.yaw - f.yaw)) * 0.25;
          if (err > wErr) { wErr = err; worst = i; }
        }
        const need = 0.16 - 0.08 * (s.hurry ?? 0);
        if (worst >= 0 && wErr > need && since > 0.08) lift(worst, s, 0.34 - 0.14 * (s.hurry ?? 0), 0);
      }
    }
    // ---- the pelvis: down as far as the feet need, never further (the legs a little short of straight)
    const lx = Math.cos(s.yaw), lz = -Math.sin(s.yaw);
    let need = 0, worstR = 0;
    for (let i = 0; i < 2; i++) {
      const f = feet[i]; if (s.free?.[i] || f.mode === 'air') continue;
      const k = i === 0 ? 1 : -1;
      const hx = s.x + lx * hipX * S * k, hz = s.z + lz * hipX * S * k;
      const dx = f.x - hx, dz = f.z - hz, horiz = Math.hypot(dx, dz);
      const ankleY = f.y + ankle * S + heel(f, s, sp), hipYw = s.ground(s.x, s.z) + ankle * S + H0;
      const maxV = Math.sqrt(Math.max(0, (0.985 * L) ** 2 - horiz * horiz));
      const d = (hipYw - ankleY) - maxV;
      // (a swinging foot asks less: its knee can bend)
      // (smoothly: nothing asked at lift-off or landing that was not asked the frame before)
      need = Math.max(need, f.mode === 'swing' ? d - 0.1 * Math.sin(Math.PI * (f.t / f.dur)) : d);
      worstR = Math.max(worstR, Math.hypot(horiz, hipYw - drop - ankleY) / L);
    }
    // (let down, never thrown: critically damped toward what is needed, quick enough to keep up with a step)
    const want = clamp(need, 0, 0.45), w = 26, a = w * w * (want - drop) - 2 * w * dropV;
    dropV += a * dt; drop += dropV * dt;
    if (drop < want) { drop = want; dropV = Math.max(0, dropV); }
    // ---- the weight toward the foot he is on
    let swayT = 0;
    for (let i = 0; i < 2; i++) if (feet[i].mode === 'swing') { const u = feet[i].t / feet[i].dur; swayT = (i === 0 ? -1 : 1) * Math.sin(Math.PI * u); }
    sway += (swayT * 0.035 * clamp(sp / 1.5, 0.3, 1) - sway) * Math.min(1, dt * 8);
    // ---- as the legs want it
    for (let i = 0; i < 2; i++) {
      const f = feet[i], o = out.legs[i];
      const hl = heel(f, s, sp);
      o.x = f.x; o.z = f.z; o.y = f.y + ankle * S + hl; o.yaw = f.yaw;
      o.down = f.mode === 'stance' || f.mode === 'held' ? 1 : 0;
      o.pitch = hl > 0 ? (((f.x - s.x) * s.vx + (f.z - s.z) * s.vz) < 0 ? -hl * 260 : hl * 220) : f.mode === 'swing' ? -14 * Math.sin(Math.PI * (f.t / f.dur)) * (f.t / f.dur < 0.5 ? 1 : -0.4) : 0;
    }
    out.drop = drop; out.sway = sway; out.reach = worstR;
    return out;
  }
  /** A foot on the ground behind him as he walks peels its heel up (the leg made longer by the foot, rolling over the
   * toe), so that the pelvis need not sink to reach it: how high its ankle comes up (m). */
  function heel(f, s, sp) {
    if (f.mode !== 'stance' || sp < 0.3) return 0;
    const along = ((f.x - s.x) * s.vx + (f.z - s.z) * s.vz) / sp;
    // (behind: the heel peeled up over the toe; ahead: struck heel-first, the toe still up, the ankle a little higher)
    return along < 0 ? clamp((-along - 0.18) * 0.55, 0, 0.15) : clamp((along - 0.2) * 0.3, 0, 0.07);
  }
  /** How far foot i is from where it belongs under him now (m). */
  function err(i, s) { const h = home(i, s, 0), f = feet[i]; return Math.hypot(h.x - f.x, h.z - f.z); }
  function stanceT(sp) { const C = cfg.cadence(sp); return (2 / C) * cfg.duty(sp); }
  function replant(pts) { for (let i = 0; i < 2; i++) { const f = feet[i], q = pts[i]; if (!q) continue; f.mode = 'stance'; f.x = q.x; f.z = q.z; f.y = q.y - ankle * S; } since = 0; }
  return { update, feet, replant, reset() { for (const f of feet) f.mode = 'new'; drop = 0; dropV = 0; sway = 0; since = 0; } };
}

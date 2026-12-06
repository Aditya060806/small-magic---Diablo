// Orvane's mind: what he notices, what he makes of it, and what he does about it. It is kept apart from his
// body so that it can be tried without a page (tools/king-mind-test.mjs). king.js tells it what he can see, each frame
// (`view`, below), and carries out what it decides; it tells it back what came of it (`hurt`, `dealt`, `landed`).
//
// What he knows is only what is there to be seen: where each of them is and how they move; what they are casting, as
// far as it shows (the barrier round a Nova Within, the lance of a Hollow Purple in flight, the words of a domain);
// the Divine General's wheel, as it turns; what his own hits did. Never what is pressed, and never before he could
// have seen it: whatever comes at him is noticed only after his reaction time (`REACT`), which is longer when he is
// worn, and longer still when he is bored.
//
// How he fights:
//   - He measures first. Contemptuous, his output is low; he probes with one Rend, toys with them, lets them run. As
//     they show him something (they hurt him, they cast what he has not seen, they nearly kill him) his interest
//     rises, and with it his output and his speed: `mood`.
//   - Something new, he stops a moment to look at, and leaves an opening as he does; after that he knows it, and
//     answers it.
//   - He predicts: he leads what he throws by how they move, less as they jink, and toward the side they dodge to.
//   - The wheel: what the General is taking apart, he stops giving it, and gives it what it does not know; what it has
//     not finished, he knocks back with something else (this game's rule, adaptation.js `interrupt`). When it has his
//     edges, he looks for something it has not learned (fire) before it heals, or opens his Court and buries it.
//   - Big things he does when they are worth doing: his Court when the fight calls for it, the Pyre on what both his
//     edges have opened or in his Court, the Rift on what nothing else will cut, with a warning first.
//   - He mends when he can afford to, not every second: his Mending costs ember and needs a moment.
//
//   observe(view, dt)        each frame: what he sees
//   decide(view, dt)         -> an intent ({ move, target, ... }) or null; reflexes come even while he is busy
//   hurt(h), dealt(o), landed(o)   what came of things
//   aim(id, travel, out)     where to send something at one of them, so that it arrives where they will be
//   lines                    what he would say, as it occurs to him (king.js says some of it)

/** Reaction time (s): fresh and interested; added when worn (strain) and when bored. */
export const REACT = 0.22, REACT_WORN = 0.12, REACT_BORED = 0.06;
/** Ranges (m): in reach of a blow; of Sunder's palm (he must touch); close; where Rend stops being worth it. */
export const MELEE = 3.4, TOUCH = 2.2, CLOSE = 10, FAR = 70;
/** His moods, and where respect turns him from one to the next. */
export const MOODS = ['contempt', 'amused', 'interested', 'serious'];
const MOOD_AT = [0.22, 0.48, 0.72];
/** How much of himself he puts into it, by mood (less when he is bored). */
export const OUTPUT = { contempt: 0.72, amused: 0.82, interested: 0.92, serious: 1 };
/** How long he lets pass between one choice and the next (s), by mood. */
const LULL = { contempt: [0.55, 1.2], amused: [0.35, 0.85], interested: [0.18, 0.5], serious: [0.06, 0.3] };
/** How long he lets pass between choices, by his way of fighting (the Duelist, the Predator, the Calamity): short; he
 * is never simply standing there. Bored adds a little; dazed, a lot. */
const LULL_PHASE = [[0.12, 0.38], [0.07, 0.26], [0.04, 0.18]];
/** His ways of fighting: pressing in; keeping them at a distance under fire; baiting a ward or a dodge out of them;
 * hunting them down (in the air, running). Which, he chooses by what has worked. */
export const STRATEGIES = ['press', 'zone', 'bait', 'hunt'];
/** Cooldowns (s) he keeps for himself, so that nothing is spammed. */
const COOL = { verdict: 10.5, fault: 11, great: 4, pyre: 40, domain: 40, rift: 38, counter: 5, taunt: 12, feint: 7, heal: 3, topple: 14, observe: 0, ward: 2, veil: 5, blink: 1.4, blades: 24, sigils: 5.5, barrage: 6.5, plunge: 10, talon: 2.5, wave: 9, step: 0.5, deflect: 0.6 };
/** What each costs him in ember (of 100), for deciding (king.js spends it). */
export const COST = { verdict: 9, rend: 1.2, great: 4, sunder: 4, fault: 7, pyre: 24, pyreDomain: 12, domain: 34, rift: 28, veil: 7, ward: 4, reset: 22, blades: 9, sigils: 6, barrage: 7, plunge: 10, wave: 6, ashfall: 30 };

const hyp = (x, z) => Math.sqrt(x * x + z * z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createMind({ random = Math.random } = {}) {
  const R = random;
  const models = new Map();
  const noticedAt = new Map(), judged = new Map();
  const recent = [];
  const cool = {};
  const lines = [];
  const said = new Map();
  let now = 0, think = 0.6, respect = 0.08, peak = 0.08, rage = 0, plan = [], focusId = null, sinceStart = 0;
  let riftUses = 0, pyreUses = 0, domainUses = 0, lastIntent = null, opened = false, wagerOn = true;
  // his way of fighting now (1 to 3); the strategy he is on, since when, and how each has gone for him; dazed
  let phaseN = 1, strat = 'press', stratAt = 0, stratEval = 0, dazedFor = 0;
  const stratOut = { press: 0, zone: 0, bait: 0, hunt: 0 };

  const model = (f) => {
    let m = models.get(f.id);
    if (!m) {
      m = { vx: 0, vz: 0, jink: 0.3, lastVx: 0, lastVz: 0, seen: new Set(), dodge: { l: 0, r: 0 }, threat: 0.3, hitMe: 0, landed: { rend: -99, sunder: -99 }, eff: {}, effAt: {}, turnsSeen: 0, adaptK: 0,
        // (their habits, remembered a while and then let go: how they meet his blows, how early they bring the staff up,
        // how much they are in the air, how far they like to be, what they cast and how often they charge something big)
        h: { parry: 0, block: 0, dodge: 0, hit: 0, whiff: 0, shotParry: 0, air: 0, range: 12, charge: 0, casts: {}, flee: 0 }, pressAt: -99, pressMet: true, lastCast: null, lastDist: 0 };
      models.set(f.id, m);
    }
    return m;
  };
  const say = (key, chance = 1, every = 8) => { if (R() > chance) return; const at = said.get(key) ?? -99; if (now - at < every) return; said.set(key, now); lines.push(key); };
  const mood = () => { const r = Math.max(respect, rage); return r >= MOOD_AT[2] ? 'serious' : r >= MOOD_AT[1] ? 'interested' : r >= MOOD_AT[0] ? 'amused' : 'contempt'; };
  const respectUp = (k) => { respect = clamp(respect + k, 0, 1); peak = Math.max(peak, respect); };
  const ready = (k) => (cool[k] ?? 0) <= 0;
  const spend = (k, t = COOL[k]) => { cool[k] = t * (0.85 + 0.3 * R()); };
  const used = (move) => recent.filter((m) => m === move).length;

  /** Its effectiveness against a General, as last seen (1 untried: he assumes the best until he sees otherwise). */
  const eff = (m, kind) => m.eff[kind] ?? 1;

  function observe(view, dt) {
    now = view.now; sinceStart += dt;
    for (const k in cool) cool[k] -= dt;
    // (interest fades a little when nothing happens; never below what they once showed him, by much)
    respect = Math.max(peak * 0.75, respect - dt * 0.004);
    rage = Math.max(0, rage - dt * 0.05);
    // (as he is worn down, he stops playing)
    respectUp(Math.max(0, (1 - view.self.life) * 0.95 - respect) * dt * 0.5);
    // (a Divine General is not a thing to play with: he gives it his attention from the first)
    if (view.foes.some((f) => f.adapt && f.alive)) { respectUp(Math.max(0, 0.52 - respect)); wagerOn = false; }
    for (const f of view.foes) {
      const m = model(f);
      // how they move, smoothed; and how much they jink (a change of way, for the speed they have)
      const a = Math.min(1, dt * 6);
      m.lastVx = m.vx; m.lastVz = m.vz;
      m.vx += (f.vel.x - m.vx) * a; m.vz += (f.vel.z - m.vz) * a;
      const dv = hyp(m.vx - m.lastVx, m.vz - m.lastVz) / Math.max(dt, 1e-3), sp = hyp(m.vx, m.vz);
      m.jink += (clamp(dv / (sp * 4 + 6), 0, 1) - m.jink) * Math.min(1, dt * 0.8);
      m.threat = Math.max(0.15, m.threat - dt * 0.01);
      // their habits: let go of slowly; added to as they show them
      const H = m.h, fade = Math.exp(-dt / 35);
      for (const k of ['parry', 'block', 'dodge', 'hit', 'whiff', 'shotParry', 'charge']) H[k] *= fade;
      for (const k in H.casts) H.casts[k] *= fade;
      H.air += ((f.airborne ? 1 : 0) - H.air) * Math.min(1, dt * 0.25);
      H.range += (f.dist - H.range) * Math.min(1, dt * 0.15);
      H.flee += ((f.dist > m.lastDist + dt * 4 && f.dist > 12 ? 1 : 0) - H.flee) * Math.min(1, dt * 1.5); m.lastDist = f.dist;
      // (a dash taken: if nothing of his meets it soon, it was taken too early; and he holds his blows back for them)
      if (f.dashAgo !== undefined && f.dashAgo < dt + 1e-3) { m.pressAt = now; m.pressMet = false; }
      if (!m.pressMet && now - m.pressAt > 0.7) { m.pressMet = true; H.whiff += 1; }
      if (f.casting && f.casting.key !== m.lastCast) { H.casts[f.casting.key] = (H.casts[f.casting.key] ?? 0) + 1; if (['atomic', 'purple', 'explosion', 'domain', 'shrine'].includes(f.casting.key)) H.charge += 1; }
      m.lastCast = f.casting?.key ?? null;
      // something cast that he has not seen before: noticed (and looked at, below)
      const key = f.casting?.key;
      if (key && !m.seen.has(key)) { m.seen.add(key); m.novel = { key, at: now }; respectUp(key === 'atomic' || key === 'domain' || key === 'shrine' || key === 'purple' || key === 'time' ? 0.12 : 0.04); }
      if (f.casting && ['atomic', 'purple', 'domain', 'shrine', 'cleave'].includes(f.casting.key)) m.threat = Math.max(m.threat, 0.5 + 0.5 * f.casting.k);
      // the wheel, turning: seen
      if (f.adapt) {
        if (f.adapt.turns > m.turnsSeen) { m.turnsSeen = f.adapt.turns; respectUp(0.06); if (m.turnsSeen >= 2) say('wheel', 0.8, 60); for (const k in m.eff) m.effAt[k] = -99; }
        m.adaptK = f.adapt.analysing ? f.adapt.k : 0;
      }
    }
    dazedFor = Math.max(0, dazedFor - dt);
    if ((view.self.phase ?? 1) > phaseN) phaseN = view.self.phase;
    for (const h of view.hazards) if (!noticedAt.has(h.id)) noticedAt.set(h.id, now);
    if (noticedAt.size > 64) for (const [id, t] of noticedAt) if (now - t > 30) noticedAt.delete(id);
  }

  /** Where to send something at a foe that takes `travel` s to get there. */
  function aim(f, travel, out = { x: 0, y: 0, z: 0 }) {
    const m = model(f), lead = travel * (1 - 0.65 * m.jink) * (mood() === 'contempt' ? 0.4 : 1);
    // (toward the side they have been dodging to)
    const sx = -m.vz, sz = m.vx, sl = hyp(sx, sz) || 1, side = (m.dodge.r - m.dodge.l) / (m.dodge.r + m.dodge.l + 3);
    out.x = f.pos.x + m.vx * lead + (sx / sl) * side * 1.2;
    out.z = f.pos.z + m.vz * lead + (sz / sl) * side * 1.2;
    out.y = f.pos.y + (f.height ?? 1.8) * 0.55;
    return out;
  }

  // ---------------------------------------------------------------------------------------------- reflexes
  const reactTime = (self) => REACT + REACT_WORN * self.strain + (mood() === 'contempt' ? REACT_BORED : 0) + (self.overload ? 9 : 0) + (dazedFor > 0 ? 0.35 : 0);
  function reflex(view) {
    const self = view.self, react = reactTime(self);
    let best = null;
    for (const h of view.hazards) {
      if (now - (noticedAt.get(h.id) ?? now) < react) continue;
      const r = answer(view, h);
      if (r && (!best || r.urgency > best.urgency)) best = r;
    }
    return best;
  }
  function away(self, p, extra = 0) { const dx = self.pos.x - p.x, dz = self.pos.z - p.z, d = hyp(dx, dz) || 1; return { x: dx / d, z: dz / d, d: d - extra }; }
  function across(self, h) {
    // perpendicular to the way it comes, to whichever side he is already on
    const sx = -h.dir.z, sz = h.dir.x, rel = (self.pos.x - h.pos.x) * sx + (self.pos.z - h.pos.z) * sz, s = rel >= 0 ? 1 : -1;
    return { x: sx * s, z: sz * s };
  }
  function answer(view, h) {
    const self = view.self, canDodge = self.legs > 0.25 && !self.airborne && self.free !== false || self.cancelable;
    const canAmp = self.canAmp, run = self.runSpeed, dash = self.dashSpeed;
    switch (h.kind) {
      case 'lance': case 'line': case 'arrow': case 'slash': case 'rift': {
        if (h.eta > (h.kind === 'rift' ? 2.2 : 0.95)) return null;
        // (too late to be out of the way of something that wide: the Null Veil, where it touches him)
        if (canAmp && h.technique && h.eta < 0.3 && (h.clear ?? 0) > 2) return { move: 'veil', urgency: 9 };
        if (canDodge) return { move: 'evade', clear: h.clear ?? 0, dir: across(self, h), style: h.eta < 0.32 || h.kind === 'slash' ? 'step' : mood() === 'serious' ? 'flip' : 'leap', urgency: 9 - h.eta, counter: mood() !== 'contempt', from: h.from };
        if (canAmp && h.technique) return { move: 'veil', urgency: 8 };
        return null;
      }
      case 'strike': {
        if (h.eta > 0.45) return null;
        // (not every blow is read in time: a General's is fast, and he is not always looking for it; once judged, it stays judged)
        if (!judged.has(h.id)) { judged.set(h.id, R() < 0.62 + 0.25 * api.focus - 0.3 * self.strain); if (judged.size > 80) judged.delete(judged.keys().next().value); }
        if (!judged.get(h.id)) return null;
        // a forearm block, or over the blade and back down on it
        const big = h.power > 0.12;
        if (canDodge && (big || mood() === 'serious' || R() < 0.55)) return { move: 'evade', dir: across(self, h), style: big ? 'flip' : 'step', urgency: 8, counter: true, from: h.from };
        return { move: 'guard', from: h.from, dur: h.eta + 0.25, urgency: 7 };
      }
      case 'bolt': {
        // a fire bolt coming at him: batted aside (not always: he must have seen it, and be free to), or stepped out of
        if (h.eta > 0.55 || h.eta < 0.06) return null;
        if (!judged.has(h.id)) { judged.set(h.id, R() < 0.3 + 0.35 * api.focus + 0.1 * phaseN + Math.min(0.2, (view.foes.find((f) => f.id === h.from) ? (models.get(h.from)?.h.casts.fire ?? 0) * 0.03 : 0)) - 0.3 * self.strain); if (judged.size > 80) judged.delete(judged.keys().next().value); }
        if (judged.get(h.id) && self.hands >= 1 && (self.free || self.cancelable) && ready('deflect')) return { move: 'deflect', ref: h.ref, urgency: 8.5 };
        if (canDodge && h.power > 0.2) return { move: 'step', side: R() < 0.5 ? -1 : 1, urgency: 7 };
        return null;
      }
      case 'burst': case 'pull': case 'storm': {
        // a place about to go up (an explosion gathering, a singularity, a tornado): out of it
        const a = away(self, h.pos, 0);
        if (a.d > h.radius + 1.5 || h.eta > 2.2) return null;
        return { move: 'escape', dir: a, dist: h.radius + 3 - a.d, urgency: 6 + (h.power ?? 0) * 3 };
      }
      case 'nova': {
        // Nova Within, gathering: put it out by hitting whoever holds it, or be out of it, or wear it
        const a = away(self, h.pos), eta = h.eta, need = h.radius + 4 - a.d;
        if (need <= 0) return null;
        const caster = view.foes.find((f) => f.id === h.from);
        if (caster && !caster.felled && h.sure !== true) {
          const reachT = Math.max(0, caster.dist - MELEE) / dash + 0.3;
          if (reachT < eta - 0.1) { respectUp(0.02); return { move: 'rush', target: caster.id, then: 'combo', urgency: 7.5, line: 'interrupt' }; }
        }
        if (need / run < eta + 0.9) return { move: 'escape', dir: a, dist: need, urgency: 7 };
        if (eta < 0.35 && canAmp) return { move: 'veil', urgency: 9, brace: true };
        return { move: 'escape', dir: a, dist: need, urgency: 6.5 };
      }
      case 'shock': {
        if (h.eta < 0.3 && canAmp) return { move: 'veil', urgency: 9.5, brace: true };
        if (h.eta < 0.3) return { move: 'guard', from: h.from, dur: 0.6, urgency: 9 };
        return null;
      }
      case 'domain': {
        // a domain being made round him. Unlimited Void: his Court answers it, if it can be up in time (they clash,
        // clash.js); or whoever is making it is struck before the sign is done (a sign broken is no domain); or he is out
        // of it. Nothing else keeps it out. A dome that does not clash (the Shrine): the ward, or out.
        if (self.domainUp) return null;
        const a = away(self, h.pos), need = h.radius + 2 - a.d;
        if (need <= 0) return null;
        const sign = 0.64 * (1 + 0.6 * self.strain);
        if (!h.noClash && self.canDomain && self.ce >= COST.domain + 6 && h.eta > sign * 0.8) return { move: 'domain', urgency: 8.5, answer: true, radius: 'wide' };
        const caster = view.foes.find((f) => f.id === h.from);
        if (!h.noClash && caster && !caster.felled && caster.dist / self.dashSpeed + 0.18 < h.eta) return { move: 'blink', target: caster.id, urgency: 8.6, line: 'interrupt' };
        if (need / (self.dashSpeed * 0.7) < h.eta + 0.2) return { move: 'escape', dir: a, dist: need, urgency: 7.5 };
        if (h.noClash && self.canWard && !self.wardUp) return { move: 'ward', urgency: 8 };
        return null;
      }
      case 'trapped': return null;
      default: return null;
    }
  }

  // ---------------------------------------------------------------------------------------------- choosing
  function pickFocus(view) {
    let best = null, bs = -Infinity;
    for (const f of view.foes) {
      if (!f.alive || f.felled) continue;
      const m = model(f);
      let s = 0.6 + m.threat + 7 / (f.dist + 3) + (f.casting ? 1.2 * f.casting.k : 0) + (f.id === focusId ? 0.7 : 0);
      if (f.adapt?.analysing) s += 0.6 + m.adaptK;
      if (f.kind === 'king') s += 0.8;
      if (s > bs) { bs = s; best = f; }
    }
    focusId = best?.id ?? null;
    return best;
  }
  const safe = (view) => !view.foes.some((f) => f.alive && !f.felled && (f.dist < (f.kind === 'general' ? 15 : 9) || (f.casting && f.casting.k > 0.3))) && !view.hazards.length;
  function canPyre(view, f, m) {
    const self = view.self;
    if (!ready('pyre') || self.burnt > 0 || self.hands < 2) return false;
    // (in his domain: once it has done its work a while, or to finish what is learning it before it has)
    if (self.domainUp) return self.ce >= COST.pyreDomain && f.dist < self.domainR && (self.domainFor > 6 || (f.adapt && model(f).adaptK > 0.3 && self.domainFor > 2.5));
    // (outside his Court, one foe at a time, and only what both his edges have opened)
    const prepped = now - m.landed.rend < 30 && now - m.landed.sunder < 30;
    // (and a General only once it has his edges: then it must be something new)
    if (f.adapt && !(eff(m, 'rend') < 0.6 && eff(m, 'sunder') < 0.6)) return false;
    return self.ce >= COST.pyre && prepped && f.crowd === 0 && f.dist > 12 && f.dist < 60;
  }
  function wantsDomain(view, f, m) {
    const self = view.self, md = mood();
    if (!self.canDomain || self.domainUp || !ready('domain') || self.ce < COST.domain + 8) return false;
    if (sinceStart < 16 && md !== 'serious') return false;
    const many = view.foes.filter((o) => o.alive && !o.felled && o.dist < 45).length >= 2;
    // (against the wheel: once it has his edges, both of them; not before)
    const wheel = f.adapt && eff(m, 'rend') < 0.55 && eff(m, 'sunder') < 0.6;
    if (f.adapt) return wheel || (many && md === 'serious');
    return md === 'serious' || (md === 'interested' && many);
  }
  function wantsRift(view, f, m) {
    const self = view.self;
    if (!self.canRift || !ready('rift') || riftUses >= 3 || self.ce < COST.rift + 4 || mood() !== 'serious') return false;
    if (f.dist < 5 || f.dist > 60) return false;
    if (f.adapt) return eff(m, 'rend') < 0.4 && eff(m, 'sunder') < 0.6;
    return respect > 0.86 && view.self.life < 0.75;
  }
  /** Which of his slashes to give a General: what it does not know, and not what it is taking apart. */
  function phenomenonFor(f, m) {
    if (!f.adapt) return null;
    const an = f.adapt.analysing;
    const opts = ['rend', 'sunder', 'impact'].filter((k) => k !== an);
    opts.sort((a, b) => eff(m, b) - eff(m, a));
    return opts[0];
  }

  function choose(view) {
    const self = view.self, md = mood(), O = OUTPUT[md];
    const f = pickFocus(view);
    const c = [];
    const add = (move, w, o = {}) => { if (w > 0) c.push({ move, w, ...o }); };
    if (!f) {
      // nobody to fight (all felled): mend, look about, wait
      if (self.life < 0.95 && self.ce > 12 && self.mend > 0.2) return { move: 'heal', dur: 1.6 };
      return { move: 'idle', dur: 1 + R() };
    }
    const m = model(f), d = f.dist, gen = Boolean(f.adapt), kind = phenomenonFor(f, m), H = m.h, ph = phaseN;
    const aggro = md === 'contempt' ? 0.75 : md === 'amused' ? 0.9 : 1.15;
    // (the strategy he is on, as weights: pressing in, keeping them off under fire, baiting, hunting)
    const S = { press: strat === 'press' ? 1.6 : 0.8, zone: strat === 'zone' ? 1.6 : 0.75, bait: strat === 'bait' ? 1.6 : 0.7, hunt: strat === 'hunt' ? 1.8 : 0.7 };
    // (who dashes early, he holds his blows back on; who slips them perfectly, he baits)
    const late = H.whiff + H.parry > H.hit + 1.2 || strat === 'bait';
    // something new: he looks (and leaves an opening as he does)
    if (m.novel && now - m.novel.at < 0.9 && md !== 'serious' && ph === 1) { const k = m.novel.key; m.novel = null; say('novel', 0.8, 10); return { move: 'observe', target: f.id, dur: 0.45 + 0.2 * R(), key: k }; }
    // the opening: a word, a gesture, and then it begins
    if (!opened && !gen) { opened = true; say('wager', 1, 999); return { move: 'taunt', target: f.id, dur: 1.3, line: 'wager' }; }
    wagerOn = false;
    if (dazedFor > 0) {
      // (dazed: the simplest things, and slowly)
      add('stalk', 1.5, { target: f.id }); if (d < MELEE) add('combo', 1.2, { target: f.id, light: true }); add('step', 0.8, { target: f.id, out: true });
    } else {
      // THE ASHEN VERDICT, his signature (king-verdict.js): from 5–10 m, in earnest, both hands his; no oftener than
      // once in ~9 s (its cooldown, ×0.85 at the least), never twice running; and after it, he regards them (king.js)
      if (d >= 5 && d <= 10 && (md === 'interested' || md === 'serious') && ready('verdict') && lastIntent?.move !== 'verdict' && self.hands >= 2 && self.burnt <= 0 && !self.ampUp && !self.wardUp && self.ce >= COST.verdict && !self.airborne && !f.airborne) add('verdict', 4.5, { target: f.id });
      add('combo', (d < MELEE + (gen ? 1.5 : 0.4) ? 3 : d < 12 ? 1.3 : gen ? 0.9 : 0.2) * aggro * S.press * (gen ? 0.6 + eff(m, 'impact') : 1), { target: f.id, phen: kind === 'impact' ? 'impact' : kind, late: late && ph >= 2 });
      if (gen && d > 9 && eff(m, 'rend') < 0.6) add('rush', 1.6, { target: f.id, then: 'combo' });
      // (footwork: a quick step aside, in or out, never stood still in their aim)
      if (d < 16 && ready('step')) add('step', (0.9 + (f.casting ? 0.8 : 0) + (d < 3 ? 0.5 : 0)) * (strat === 'zone' ? 1.3 : 1), { target: f.id, in: strat === 'press' && d > 5, out: strat === 'zone' && d < 9 });
      // the Ember Step, at them from the side
      if (ready('blink') && d > 3.5 && d < 30 && !f.airborne) add('blink', (1.3 + (d > 9 ? 0.7 : 0)) * (S.press + S.bait) * 0.5 * (gen ? 0.7 : 1), { target: f.id, late });
      const n = md === 'contempt' ? 1 : md === 'amused' ? 1 + (R() < 0.5) : md === 'interested' ? 2 + Math.floor(R() * 2) : 3 + Math.floor(R() * 3);
      add('rend', (0.9 + (d > 8 ? 0.8 : 0)) * S.zone * (gen ? eff(m, 'rend') ** 1.5 : 1) * (f.adapt?.analysing === 'rend' ? 0.3 : 1) * (1 - Math.min(0.6, H.shotParry * 0.15)), { target: f.id, count: n });
      if (ready('great') && md !== 'contempt') add('great', (d > 6 ? 0.8 : 0.3) * S.zone * (gen ? eff(m, 'rend') ** 1.5 : 1), { target: f.id });
      if (ready('topple') && f.nearStructure && md !== 'contempt') add('topple', 1.6, { target: f.id, at: f.nearStructure });
      if (d < 9 && !f.guarding) add('sunder', (d < 4 ? 2.2 : 1.1) * S.press * (gen ? 0.6 + eff(m, 'sunder') : 1) * (f.adapt?.analysing === 'sunder' ? 0.3 : 1), { target: f.id });
      if (ready('fault') && d < 12 && !f.airborne) add('fault', (0.8 + (f.nearStructure ? 0.5 : 0)) * S.zone, { target: f.id });
      // the Predator and the Calamity: blades, fractures, Skyfall, the Talon
      if (ph >= 2) {
        if (ready('blades') && !self.blades && self.ce > COST.blades + 6) add('blades', 2.4, { target: f.id });
        if (ready('sigils') && d < 32 && self.ce > COST.sigils) add('sigils', (1.1 + 0.5 * H.dodge + (d > 10 ? 0.5 : 0)) * S.zone, { target: f.id });
        if (ready('plunge') && d > 6 && d < 26 && self.ce > COST.plunge) add('plunge', (ph >= 3 ? 1.4 : 0.9) * (S.hunt + S.press) * 0.5, { target: f.id });
        if (ready('barrage') && d > 6 && self.ce > COST.barrage) add('barrage', (ph >= 3 ? 1.5 : 0.8) * S.zone, { target: f.id });
      }
      if (f.airborne && ready('talon') && d < 18) add('talon', 2.6 * S.hunt, { target: f.id });
      if (ph >= 3) {
        if (ready('wave') && d < 18 && self.ce > COST.wave) add('wave', 1.2 + 0.6 * (H.dodge > H.parry ? 1 : 0), { target: f.id });
        if (!self.ashfallUsed && self.ce > COST.ashfall && (self.life < 0.22 || (d > 14 && R() < 0.3)) && !gen) add('ashfall', 3.4, { target: f.id });
      }
      // (running from him: cut off, from ahead of them, or something sent after them)
      if (H.flee > 0.5 && d > 14) { add('blink', 2.2 * S.hunt, { target: f.id }); if (ph >= 2) add('barrage', 1.4, { target: f.id }); }
      // the wheel, knocked back: something heavy of another kind, while it is not yet through
      if (gen && f.adapt.analysing && m.adaptK > 0.12 && m.adaptK < 0.85 && ready('counter') && !self.domainUp) {
        const other = f.adapt.analysing === 'sunder' ? (d < 6 ? 'combo' : 'great') : d < 9 ? 'sunder' : 'great';
        add(other, 3.2, { target: f.id, counter: true, phen: other === 'combo' ? 'impact' : undefined });
      }
      // something dangerous being gathered in their hands: broken off before it is let go (a step in and a blow, from
      // the side; or, too far for that, something sent at them)
      if (f.casting && f.casting.k > 0.15 && md !== 'contempt' && ['purple', 'cleave', 'explosion', 'singularity', 'tornado', 'fire', 'frost', 'atomic'].includes(f.casting.key)) {
        const urgent = 1 + Math.min(1, H.charge * 0.2);
        if (d < 26 && !f.airborne) add('blink', 3.6 * urgent, { target: f.id, line: 'interrupt' });
        else if (ph >= 2) add('barrage', 3 * urgent, { target: f.id });
        else add('rend', 3.0 * urgent, { target: f.id, count: 2 });
      }
      if (canPyre(view, f, m)) add('pyre', self.domainUp ? 4 + (gen ? 2 * m.adaptK : 0) : gen ? 3.5 : 2.0, { target: f.id, inDomain: self.domainUp });
      if (wantsDomain(view, f, m) && ph >= 2) add('domain', 3.6, { radius: view.foes.filter((o) => o.alive && o.dist < 45).length >= 2 ? 'wide' : 'narrow' });
      if (wantsRift(view, f, m) && ph >= 3) add('rift', 3.8, { target: f.id });
      if (f.inHamlet && ready('pyre') && md !== 'contempt' && !gen && self.ce > COST.pyre + COST.great + COST.fault && pyreUses === 0) add('courtesy', 2.2, { target: f.id });
      if (ready('feint') && d < 12) add('feint', 0.6 * S.bait, { target: f.id });
      if (md === 'contempt' && ready('taunt') && d > 7 && ph === 1) add('taunt', 0.4, { target: f.id, dur: 1.2 });
    }
    // looking after himself
    const hurt = 1 - self.life;
    if (self.life < 0.7 && self.ce > 14 && self.mend > 0.15 && ready('heal')) add('heal', (safe(view) ? 3 : 0.6) * hurt * 2.4 * self.mend, { dur: 1.2 + hurt * 1.4 });
    if (self.hands < 2 && self.mend >= 0.95 && self.ce > 20 && safe(view)) add('regrow', 3);
    if (self.burnt > 2 && !self.resetUsed && self.ce > COST.reset + COST.domain && md === 'serious' && safe(view)) add('reset', 1.4);
    if (self.life < 0.14 && self.ce < 18 && self.mend < 0.4) add('leave', 5);
    add('stalk', 0.4 + (d > 30 ? 0.9 : 0), { target: f.id });
    // never the same thing over and over; and never quite predictable
    for (const o of c) o.w *= 0.55 ** used(o.move) * (0.78 + 0.44 * R());
    c.sort((a, b) => b.w - a.w);
    // (the best, mostly; sometimes the next)
    const pick = c.length > 1 && R() < (md === 'serious' ? 0.12 : 0.25) ? c[1] : c[0];
    return pick;
  }

  /** Which way of fighting, now: what the situation asks for, and what has gone well for him (with a little reluctance
   * to change, and never twice in a few seconds). */
  function reweigh(view) {
    if (now - stratEval < 2.5) return;
    stratEval = now;
    const f = view.foes.find((x) => x.id === focusId); if (!f) return;
    const H = model(f).h, d = f.dist;
    const want = {
      press: 1 + (d < 10 ? 0.6 : 0) + 0.25 * H.hit - 0.35 * H.parry,
      zone: 0.75 + (d > 14 ? 0.6 : 0) + 0.3 * H.parry - 0.4 * H.shotParry,
      bait: 0.35 + 0.35 * H.parry + 0.3 * H.whiff + 0.3 * H.block,
      hunt: 0.2 + 1.6 * H.air + 1.2 * H.flee,
    };
    let best = strat, bs = -Infinity;
    for (const k of STRATEGIES) { const sc = want[k] + 0.45 * clamp(stratOut[k], -2, 2) + (k === strat ? 0.35 : 0) + 0.25 * R(); if (sc > bs) { bs = sc; best = k; } }
    if (best !== strat && now - stratAt > 4) { strat = best; stratAt = now; }
  }
  function commit(o) {
    if (!o) return o;
    recent.push(o.move); if (recent.length > 5) recent.shift();
    if (COOL[o.move] !== undefined && o.move !== 'heal') spend(o.move);
    if (o.move === 'heal') spend('heal');
    if (o.counter) spend('counter');
    if (o.move === 'rift') { riftUses++; say('dodge', 1, 0); }
    if (o.move === 'pyre') pyreUses++;
    if (o.move === 'domain') { domainUses++; if (domainUses === 1) say('domain', 1, 999); }
    if (o.move === 'courtesy') { pyreUses++; spend('pyre'); }
    if (o.line === 'interrupt') say('interrupt', 0.6, 12);
    if (o.move === 'ashfall') spend('ashfall', 999);
    lastIntent = o;
    return o;
  }

  const api = {
    lines,
    get mood() { return mood(); }, get output() { return OUTPUT[mood()] * (rage > 0.5 ? 1.08 : 1); }, get respect() { return respect; },
    /** How near to the edge of himself he is fighting: the Spark comes to whoever is focused (0 to 1). */
    get focus() { return clamp((respect - 0.3) / 0.7, 0, 1); },
    get focusId() { return focusId; }, get wager() { return wagerOn; },
    get state() { return `${mood()} r${respect.toFixed(2)} p${phaseN} ${strat} ${lastIntent?.move ?? '-'}`; },
    observe,
    aim(f, travel, out) { return aim(f, travel, out); },
    /**
     * What he does now, or null to carry on. While he is busy only a reflex is given, and only if what he is doing can
     * be broken off (`view.self.cancelable`).
     */
    decide(view, dt) {
      const self = view.self;
      if (self.free || self.cancelable) { const r = reflex(view); if (r && (self.free || r.urgency >= 7)) { think = 0.05; return commit(r); } }
      if (!self.free) return null;
      if (plan.length) return commit(plan.shift());
      think -= dt;
      if (think > 0) return null;
      const [a, b] = LULL_PHASE[phaseN - 1];
      think = (a + (b - a) * R()) * (mood() === 'contempt' ? 1.5 : 1) * (dazedFor > 0 ? 2.5 : 1) + 0.15 * self.strain;
      reweigh(view);
      const o = choose(view);
      if (!o) return null;
      // some of them are more than one thing: a feint is a flick broken off, then a step round and in
      if (o.move === 'feint') { plan.push({ move: 'dash', target: o.target, side: R() < 0.5 ? -1 : 1, behind: true }, { move: 'combo', target: o.target }); return commit({ move: 'feint', target: o.target }); }
      if (o.move === 'rift') { plan.push({ ...o, move: 'rift' }); return commit({ move: 'warn', target: o.target, then: 'rift' }); }
      if (o.move === 'courtesy') { plan.push({ move: 'great', target: o.target, hamlet: true }, { move: 'fault', target: o.target, hamlet: true }, { move: 'pyre', target: o.target, hamlet: true }); return commit({ move: 'taunt', target: o.target, line: 'courtesy', dur: 1.4 }); }
      return commit(o);
    },
    /** He was hurt: by whom, how much (of his life, 0 to 1), with what. */
    hurt({ from = null, k = 0, kind = '', big = false } = {}) {
      if (from !== null) { const m = models.get(from); if (m) { m.hitMe += k; m.threat = Math.min(2, m.threat + k * 3); } }
      stratOut[strat] = stratOut[strat] * 0.92 - k * 12;
      respectUp(k * 1.7);
      if (wagerOn && k > 0.004) { wagerOn = false; say('wagerLost', 1, 999); }
      if (big) { say(k > 0.25 ? 'notBad' : 'hit', 0.9, 14); }
      if (kind === 'sever') { rage = Math.max(rage, 0.8); say('sever', 1, 20); }
    },
    /** He dodged something big that would have hurt. */
    missed(big) { if (big) { respectUp(0.03); say('missed', 0.7, 25); } },
    /** What one of his hits on a General did, of what it would have done (its adaptation, read off the result). */
    dealt({ id, kind, k }) { const m = models.get(id); if (!m || !kind) return; m.eff[kind] = m.eff[kind] === undefined ? k : m.eff[kind] * 0.4 + k * 0.6; m.effAt[kind] = now; if (k < 0.4) say('adapted', 0.7, 30); },
    /** One of his cuts reached a foe (for the Pyre's opening); or they dodged it, to which side. */
    landed({ id, kind }) { const m = models.get(id); if (m && kind) m.landed[kind] = now; },
    dodged({ id, side }) { const m = models.get(id); if (m) side > 0 ? m.dodge.r++ : m.dodge.l++; },
    /** A plan given to him from outside (the entrance; a scripted beat in the checks). */
    queue(o) { plan.push(o); },
    /** Things that tell on his mood: a Spark landed (focus), being pitied, being made to wait. */
    flash() { respectUp(0.05); },
    /** How whoever plays met one of his blows ('perfectDodge', 'dodge', or null: it landed), and what kind it was. (`parry`
     * in their habits counts the perfect dodges: the timing read right.) */
    met(r, kind) {
      const m = focusId != null ? models.get(focusId) : null; if (!m) return;
      const H = m.h;
      if (r === 'perfectDodge') { H.dodge += 1; H.parry += 1; stratOut[strat] -= 0.25; }
      else if (r === 'dodge') { H.dodge += 1; stratOut[strat] -= 0.1; }
      else { H.hit += 1; stratOut[strat] += 0.3; }
      m.pressMet = true;
    },
    /** Unlimited Void: everything at once. What he had read of them is drowned; he must read them again. */
    scramble() {
      for (const m of models.values()) { m.vx = m.vz = 0; m.jink = 0.5; m.dodge.l = m.dodge.r = 0; for (const k in m.h) if (typeof m.h[k] === 'number') m.h[k] *= 0.3; }
      plan = []; think = 0.6; judged.clear(); noticedAt.clear();
    },
    /** Slow to see and to think, for so long. */
    dazed(s) { dazedFor = Math.max(dazedFor, s); },
    /** Into his next way of fighting. */
    setPhase(n) { phaseN = n; plan = []; respectUp(0.2); for (const k of ['blades', 'sigils', 'plunge', 'barrage', 'wave']) cool[k] = Math.min(cool[k] ?? 0, 1.5); },
    get phase() { return phaseN; }, get strategy() { return strat; },
    /** What he remembers of one of them (for the checks). */
    habits(id) { return models.get(id)?.h ?? null; },
    enrage(k = 0.6) { rage = Math.max(rage, k); },
    interest(k) { respectUp(k); },
    clear() {
      models.clear(); noticedAt.clear(); recent.length = 0; lines.length = 0; said.clear(); plan = [];
      for (const k in cool) delete cool[k];
      now = 0; think = 0.6; respect = 0.08; peak = 0.08; rage = 0; focusId = null; sinceStart = 0;
      riftUses = pyreUses = domainUses = 0; lastIntent = null; opened = false; wagerOn = true;
      phaseN = 1; strat = 'press'; stratAt = 0; stratEval = 0; dazedFor = 0; for (const k of STRATEGIES) stratOut[k] = 0;
    },
  };
  return api;
}

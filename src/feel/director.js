// The feel director: each moment of a fight answered by one composed response (AUDIOVISUAL-LANGUAGE.md).
//
// The fight says what happened on the feel bus (bus.js). The director picks that moment's recipe, in the variant
// chosen (recipes.js), and plays it on one timeline from the instant it fires:
//   - time, in scopes (below), switched in on one frame and eased out;
//   - the camera (camera.js): sprung kicks along the blow, the field of view on a spring, a beat of framing toward
//     what should be seen, a lean into a dash; never random shake, never the player's aim for more than a beat;
//   - the picture: grey, white, dark, colour split, frames of ink;
//   - sound: cues at their offsets (a feel sound kit registered by whoever makes them; sound.js cues otherwise);
//   - rumble, where a pad can (dual-rumble, and the triggers' own motors for tier 2 and up);
//   - hooks: anything registered under a name (the hung blow, the gold ghost, cracks): vfx and animation.
//
// TIME SCOPES. Each clock is the lowest of the envelopes on it:
//   world  : everything but the player (`pace`, multiplied into the game's one clock);
//   foe    : his own clock, absolute: 0.1 means he runs at 0.1 of real time whatever the world does (`foeScale` is
//            what is left once the world's slowing is counted, for kings.first.feelScale);
//   player : the player's figure (her pose), never her walker, dash or input;
//   pair   : a hit-stop of the two in the exchange: foe and player held at v, the world kept at `world` (default
//            0.6: it keeps a little life). A `world`-scoped hit-stop holds everything instead. Chosen per recipe.
// The player's figure never slides: while she moves (walking, dashing) her pose runs at the walker's rate, whatever
// any clock says (poseRate), so a frozen pose is never carried across the ground.
//
// TIERS own their tools (§3), and the director enforces it when it fires: tier 0 gets no time, colour or kick (a
// lean of the view is allowed); tier 1 gets a pair hit-stop of at most 6 frames and a kick, but no world time and no
// colour; time and colour belong to tier 2 and up. Fatigue: the same event again soon gets less (tier 2: 60% within
// 4 s; tier 3+: 30% within 10 s). A tier-2+ moment cuts what lower tiers are doing to 40%.
//
// THE CLARITY GUARD runs last. It keeps every warning the fight shows ('tell', with its eta) and whether he is on
// screen. While a blow is on its way: no full-screen ink, white or darkness, little grey, kicks at 30%, hit-stops
// no longer than 0.15 s. At most 3 luminance inversions in any second, from every source (gateInk / gateWhite).
// Reduce flashing: inversions become a grey pulse, white is capped at 0.25. Reduce motion: kicks at 30%, no lean.
// Each thing it holds back is logged (`guardLog`, and the why log), so a suppression can be seen.
//
// Everything runs on the page's own time (realDt), so a hit-stop is as long at any frame rate. The combat clock that
// judges slips runs on world time, so slowing the world never makes a window unfair.
//
//   const d = createDirector({ sound, why }); d.enable(true);
//   each frame: d.update(realDt, { foe, player, look, moving }); pace *= d.pace; fov += d.fov; …; d.applyCamera(camera)
import * as THREE from 'three';
import { feelBus } from './bus.js';
import { RECIPES, MOMENTS, MOMENT_OF } from './recipes.js';
import { createRig } from './camera.js';

const smooth = (u) => u * u * (3 - 2 * u);
const KEY = 'smallmagic.feel.v1';
const FATIGUE = [null, { within: 2, k: 0.8 }, { within: 4, k: 0.6 }, { within: 10, k: 0.3 }, { within: 10, k: 0.3 }];
const HAPTIC_TIER = [0, 0.6, 1, 1, 1];
const MET = new Set(['perfectSlip', 'slip', 'hurt']);
const COLOUR = new Set(['desat', 'white', 'dark', 'gloom', 'aberr', 'fov']);

export function createDirector({ sound = null, why = null } = {}) {
  const variants = Object.fromEntries(Object.entries(MOMENTS).map(([m, o]) => [m, o.variants[0]]));
  // (the A/B pair of each moment: ' flips the drill's moment between them)
  const ab = Object.fromEntries(Object.entries(MOMENTS).map(([m, o]) => [m, [o.variants[0], o.variants[1] ?? o.variants[0]]]));
  const live = [], hooks = new Map(), kit = new Map(), last = new Map(), log = [], guardLog = [];
  const settings = {
    intensity: 1, guard: true, guardGrey: 0.5, reduceFlashing: false, reduceMotion: false,
    haptics: true, hapticK: 1, triggers: true,
    frame: true, dashLean: 1, dashFov: 1, rotCap: 0.026, posCap: 0.08, fovF: 2.4, fovZ: 0.6, clearBody: true,
    hold: true, shoulder: true, // (feel/motion2: the Hung Blow's still eye; the eye kept off the line to him)
    review: 1, replay: true,
  };
  const DEFAULTS = JSON.parse(JSON.stringify(RECIPES));
  let on = false, clock = 0, inkQ = [], inkT = 0, inkNow = 0, foeSeen = false, threat = 0, threatLive = false;
  const tells = []; // { left (s, world), kind, move }
  const inversions = [];
  const ink = { raw: 0, out: 0 }, wh = { was: 0, flash: 0 }, cutG = { raw: 0, out: 0 };
  let greyPulse = 0;
  const out = { pace: 1, foe: 1, foeAbs: 1, player: 1, fov: 0, white: 0, dark: 0, desat: 0, gloom: 0, aberr: 0, dashFov: 1 };
  const rig = createRig();
  const pend = [];
  const ctx0 = { foe: null, player: null, look: 0, moving: 0 };
  const tmp = new THREE.Vector3(), q = new THREE.Quaternion(), chest = new THREE.Vector3();
  const counts = { fired: 0, suppressed: 0 };

  /** How far into its envelope an entry is (0 to 1), at time t into its recipe. `cutAt`: when an event ended its
   * hold early ('counter'); then `snap` of it drops on that frame and the rest eases out over `cutOut` s. */
  function weight(e, t, cutAt) {
    const i = e.in ?? 0, h = e.hold ?? 0, o = Math.max(e.out ?? 0.1, 1e-3);
    if (t < 0) return 0;
    const pre = (x) => (x < i ? (i > 0 ? smooth(x / i) : 1) : 1);
    if (cutAt != null && cutAt < i + h) {
      if (t < cutAt) return pre(t);
      const w0 = pre(cutAt), co = Math.max(e.cutOut ?? o, 1e-3), u = (t - cutAt) / co;
      if (u >= 1) return 0;
      if (e.snap == null && e.cutOut == null) return w0 * (1 - smooth(u));
      return w0 * (1 - (e.snap ?? 0)) * (1 - u) * (1 - u);
    }
    if (t < i + h) return pre(t);
    const u = (t - i - h) / o;
    return u >= 1 ? 0 : 1 - smooth(u);
  }
  const envEnd = (e) => (e.in ?? 0) + (e.hold ?? 0) + Math.max(e.out ?? 0.1, e.cutOut ?? 0);
  const lengthOf = (r) => Math.max(0.2, ...[...(r.time ?? []), ...(r.post ?? [])].map(envEnd), ...(r.sound ?? []).map((s) => s.at + 0.05), (r.camera?.frame ? 0.8 : 0));

  const noted = new Map();
  /** A suppression by the guard (or the tier rules), logged at most every 0.3 s per kind, and said in the why log. */
  function note(what, text) {
    const at = noted.get(what) ?? -9;
    if (clock - at < 0.3) return;
    noted.set(what, clock);
    counts.suppressed++;
    guardLog.push({ t: +clock.toFixed(2), what, text }); if (guardLog.length > 60) guardLog.shift();
    why?.note?.(`feel guard · ${text}`, 'dim');
  }
  // (a cue of the feel kit is handed its offset as `delay` and lays it on the sound card's own clock, so layers land
  // where they are meant to whatever the frame rate, and in a film written offline too; `event`: whose cue it is)
  function playCue(s, c, k, delay = 0, event = null) {
    const fn = kit.get(s.cue);
    if (fn) { try { fn({ ...(s.o ?? {}), k, at: c.at ?? null, ctx: c, delay, event }); } catch (e) { console.error('feel sound', s.cue, e); } return; }
    if (sound?.has?.(s.cue) || sound?.cue) sound?.cue?.(s.cue, { ...(s.o ?? {}), hard: k });
  }
  /** Rumble, fired at once: both motors by the recipe, scaled by tier; the triggers' own motors (where a pad has them)
   * for tier 2 and up. */
  function rumble(h, k, tier) {
    if (!settings.haptics || typeof navigator === 'undefined') return;
    const g = k * settings.hapticK * (HAPTIC_TIER[tier] ?? 1);
    if (g <= 0.01) return;
    const weak = Math.min(1, (h.weak ?? 0) * g), strong = Math.min(1, (h.strong ?? 0) * g), duration = Math.round(h.ms ?? 80);
    for (const pad of navigator.getGamepads?.() ?? []) {
      const a = pad?.vibrationActuator;
      if (!a?.playEffect) continue;
      const trig = settings.triggers && tier >= 2 && (a.effects?.includes?.('trigger-rumble') ?? false);
      const fx = trig ? 'trigger-rumble' : 'dual-rumble';
      const p = { startDelay: 0, duration, weakMagnitude: weak, strongMagnitude: strong };
      if (trig) { p.rightTrigger = Math.min(1, (h.trigger ?? Math.max(weak, strong)) * g); p.leftTrigger = tier >= 3 ? p.rightTrigger * 0.6 : 0; }
      try { a.playEffect(fx, p)?.catch?.(() => {}); } catch { /* a pad that cannot */ }
    }
  }
  function queueKick(o, c, k, tier) {
    const foe = c.foe ?? ctx0.foe, pl = c.player ?? ctx0.player;
    let d = null;
    if ((o.dir === 'fromFoe' || o.dir === 'toFoe') && foe && pl) { d = new THREE.Vector3(pl.x - foe.x, 0, pl.z - foe.z); if (o.dir === 'toFoe') d.negate(); if (d.lengthSq() < 1e-6) d = null; else d.normalize(); }
    pend.push({ type: 'kick', world: d, dir: o.dir, rot: (o.rot ?? 0.01) * k, pos: (o.pos ?? 0.05) * k, f: o.f ?? 6, z: o.z ?? 0.5, tier });
  }

  /** The recipe as its tier allows it (§3: each tier owns its techniques; lower tiers never borrow them). */
  function disciplined(r, event) {
    const tier = r.tier ?? 0;
    if (tier >= 2) return r;
    const e = { ...r, time: [], post: [], ink: null, camera: r.camera ? { ...r.camera } : null }, cut = [];
    if (tier === 0) {
      if (r.time?.length) cut.push('time'); if (r.post?.length) cut.push('colour'); if (r.ink) cut.push('ink');
      if (r.camera?.kick) { cut.push('kick'); e.camera.kick = null; }
    } else {
      // (tier 1: a hit-stop of the pair, at most 6 frames; a kick; no world time, no colour)
      for (const t of r.time ?? []) {
        const pair = t.scope === 'world' ? { ...t, scope: 'pair', world: t.world ?? 0.85 } : { ...t };
        if (t.scope === 'world') cut.push('world time → pair');
        if ((pair.hold ?? 0) + (pair.in ?? 0) > 0.1) { pair.hold = Math.max(0, 0.1 - (pair.in ?? 0)); cut.push('hold ≤ 6 frames'); }
        e.time.push(pair);
      }
      if (r.post?.some((p) => COLOUR.has(p.ch))) cut.push('colour');
      if (r.ink) cut.push('ink');
    }
    if (cut.length) note('tier', `${event} is tier ${tier}: ${[...new Set(cut)].join(', ')} left out`);
    return e;
  }

  /** The outputs, worked out from what is live now (also at once when something fires, so a snap shows on the
   * frame it happens: the counter's contact frame). */
  function compute() {
    let pace = 1, foeAbs = 1, plr = 1, fovT = 0, white = 0, dark = 0, desat = 0, gloom = 0, aberr = 0, dashFov = 1;
    for (const inst of live) {
      const k = Math.min(1.5, inst.k);
      for (const e of inst.r.time ?? []) {
        const w = weight(e, inst.t, e.until ? inst.cut[e.until] : null) * Math.min(1, k);
        if (w <= 0) continue;
        const s = 1 - (1 - e.v) * w;
        if (e.scope === 'foe') foeAbs = Math.min(foeAbs, s);
        else if (e.scope === 'player') plr = Math.min(plr, s);
        else if (e.scope === 'pair') { foeAbs = Math.min(foeAbs, s); plr = Math.min(plr, s); pace = Math.min(pace, 1 - (1 - (e.world ?? 0.6)) * w); }
        else pace = Math.min(pace, s);
        if ((inst.r.tier ?? 0) >= 2) dashFov = Math.min(dashFov, 1 - w);
      }
      for (const e of inst.r.post ?? []) {
        const w = weight(e, inst.t, e.until ? inst.cut[e.until] : null) * k;
        if (w <= 0) continue;
        if (e.ch === 'fov') fovT += e.v * w;
        else if (e.ch === 'white') white = Math.max(white, e.v * w);
        else if (e.ch === 'dark') dark = Math.max(dark, e.v * w);
        else if (e.ch === 'desat') desat = Math.max(desat, e.v * w);
        else if (e.ch === 'aberr') aberr = Math.max(aberr, e.v * w);
        else if (e.ch === 'gloom') gloom += e.v * w;
      }
    }
    if (greyPulse > 0) desat = Math.max(desat, 0.6 * Math.min(1, greyPulse / 0.08));
    // the clarity guard: a blow is on its way
    if (settings.guard && threatLive) {
      if (white > 0.08) note('white', `white ${white.toFixed(2)} → 0.08 (${threatWhy()})`), white = 0.08;
      if (dark > 0.25) note('dark', `darkness ${dark.toFixed(2)} → 0.25 (${threatWhy()})`), dark = 0.25;
      if (desat > settings.guardGrey) note('desat', `grey ${desat.toFixed(2)} → ${settings.guardGrey} (${threatWhy()})`), desat = settings.guardGrey;
      if (gloom < -0.15) gloom = -0.15;
    }
    if (settings.reduceFlashing) white = Math.min(white, 0.25);
    Object.assign(out, { pace, foeAbs, player: plr, fovT, white, dark, desat, gloom, aberr, dashFov });
  }
  const threatWhy = () => { const t = tells[0]; return t ? `${t.kind}${t.move ? ` ${t.move}` : ''} in ${Math.max(0, t.left).toFixed(2)} s${foeSeen ? '' : ', off screen'}` : 'warning live'; };

  // ---- the owner's choices, kept (variants, A/B pairs, settings, tuned numbers)
  let saveT = null;
  function diff(a, b, path, outp) {
    if (a && typeof a === 'object') { for (const k of Object.keys(a)) diff(a[k], b?.[k], path.concat(k), outp); return; }
    if ((typeof a === 'number' || typeof a === 'string') && a !== b) outp.push([path, a]);
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try {
        const tuning = []; diff(RECIPES, DEFAULTS, [], tuning);
        localStorage.setItem(KEY, JSON.stringify({ variants, ab, settings: { ...settings, review: 1 }, tuning }));
      } catch { /* private window: not kept */ }
    }, 250);
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (!s) return;
      for (const [m, v] of Object.entries(s.variants ?? {})) if (MOMENTS[m]?.variants.includes(v)) variants[m] = v;
      for (const [m, p] of Object.entries(s.ab ?? {})) if (MOMENTS[m] && p.every((v) => MOMENTS[m].variants.includes(v))) ab[m] = p;
      for (const [k, v] of Object.entries(s.settings ?? {})) if (k in settings && typeof v === typeof settings[k]) settings[k] = v;
      settings.review = 1;
      for (const [path, v] of s.tuning ?? []) {
        let o = RECIPES; for (const k of path.slice(0, -1)) o = o?.[k];
        if (o && typeof o === 'object' && typeof o[path.at(-1)] === typeof v) o[path.at(-1)] = v;
      }
    } catch { /* nothing kept, or not readable */ }
  }
  load();

  // THE ASHEN VERDICT (recipes.js R.verdict). Which of its answers an event gets: a perfect slip by the blow it
  // slipped (king.js says it: `verdictHit`); a counter by what earned it (the palm's slip: the crisp counter; the dive's,
  // VERDICT BROKEN: the punish). The windows are kept on the page's clock, generous (the guard's own counter, 1.8 s of
  // the world's time, is what decides whether it is a counter at all), and closed when the string ends or she is hit.
  const verdict = { palm: -9, broken: -9, brokenAt: -9, last: null, live: false };
  function verdictPick(event, c) {
    if (variants.verdict !== 'measured') return null;
    // (struck inside the string: nothing of his clock may be held, or the crescent comes after her 0.6 s of grace
    // from the palm (17 of his frames, 0.57 s) runs out, and the string's promise, the palm OR the crescent, is broken)
    if (event === 'hurt' && verdict.live) return 'struck';
    if (event === 'perfectSlip' && c?.verdictHit) {
      verdict.last = c.verdictHit;
      if (c.verdictHit === 'palm') { verdict.palm = clock + 2.4; return 'palm'; }
      if (c.verdictHit === 'crescent') { verdict.palm = -9; return 'crescent'; }
      if (c.verdictHit === 'verdict') { verdict.palm = -9; verdict.broken = clock + 3.2; verdict.brokenAt = clock; return 'broken'; }
      return null;
    }
    if (event === 'counter') {
      if (clock < verdict.broken) { verdict.broken = -9; verdict.brokenAt = clock; return 'punish'; }
      if (clock < verdict.palm) { verdict.palm = -9; return 'counter'; }
    }
    return null;
  }
  // (cut off (his posture broken, VERDICT BROKEN's own +30 among the ways): the palm's counter goes with the string, but
  // VERDICT BROKEN, once earned, is kept: her follow-up is still the punish)
  feelBus.on('verdict', (e) => { const n = e?.name; verdict.live = n !== 'end' && n !== 'cancel'; if (n === 'end') verdict.palm = verdict.broken = -9; if (n === 'cancel') verdict.palm = -9; });
  feelBus.on('hurt', () => { verdict.palm = verdict.broken = -9; });

  const api = {
    variants, settings, log, hooks, guardLog, ab, rig, counts,
    /** (the Ashen Verdict's windows, for the Gym and tests) */
    get verdict() { return { palm: Math.max(0, verdict.palm - clock), broken: Math.max(0, verdict.broken - clock), last: verdict.last }; },
    get on() { return on; },
    /** On (the Gym, ?feel): every moment with a recipe is taken over from the fight's own old feedback. */
    enable(v = true) { on = Boolean(v); feelBus.own(Object.keys(MOMENT_OF), on); },
    /** A hook: something done when a recipe names it (`fn(ctx, instance, k)`). `instance.cut.counter` is set (its
     * time into the recipe) on the frame a counter ends the hold. */
    hook(name, fn) { hooks.set(name, fn); },
    /** A sound of the feel kit (`fn({ k, at, ctx, ...o })`). */
    kit(name, fn) { kit.set(name, fn); },
    /** The variant of a moment: get, set, or step through (dir ±1). */
    variant(m, v) { if (v !== undefined && MOMENTS[m]?.variants.includes(v)) { variants[m] = v; save(); } return variants[m]; },
    cycle(m, dir = 1) { const vs = MOMENTS[m]?.variants; if (!vs) return null; variants[m] = vs[(vs.indexOf(variants[m]) + dir + vs.length) % vs.length]; feelBus.emit('feel:variant', { moment: m, variant: variants[m] }); save(); return variants[m]; },
    /** A/B: flips a moment between its two chosen variants; returns which ('A' or 'B') and the variant. */
    flip(m) {
      const p = ab[m]; if (!p) return null;
      const v = variants[m] === p[0] ? p[1] : p[0]; variants[m] = v;
      feelBus.emit('feel:variant', { moment: m, variant: v, ab: v === p[0] ? 'A' : 'B' }); save();
      return { side: v === p[0] ? 'A' : 'B', variant: v };
    },
    save,
    /** Forgets every tuned number (the recipes as written), keeping variants and settings. */
    resetTuning() { (function put(a, d) { for (const k of Object.keys(d)) { if (d[k] && typeof d[k] === 'object') put(a[k], d[k]); else if (a) a[k] = d[k]; } })(RECIPES, DEFAULTS); save(); },
    /** The tuned numbers, as text to hand over. */
    tuningText() { const t = []; diff(RECIPES, DEFAULTS, [], t); return t.map(([p, v]) => `${p.join('.')} = ${JSON.stringify(v)}`).join('\n') || '(nothing tuned)'; },

    /** Plays an event's recipe now. `c`: { at, foe, player, k, … } as the fight said it. */
    fire(event, c = {}) {
      if (!on) return null;
      // (a warning is over when its blow has been met: slipped, perfectly or not, or taken; before the moment is
      // composed, so the guard does not hold back the answer to the very blow it warned of)
      if (MET.has(event)) { for (let i = tells.length - 1; i >= 0; i--) if (tells[i].left < 0.3) tells.splice(i, 1); threatLive = tells.length > 0; }
      // (feel/vfx2: a posture break cuts his blows off (king.js breakPosture: act = null): the warnings of the blows he
      // was making are over, so the guard does not refuse the break's own ink and darkness for blows that will not come.
      // What he has already thrown (a Rend, shards) is still on its way and still warned of. Only when he is broken: the
      // payload's own king says so)
      if (event === 'break' && c.king?.broken) { for (let i = tells.length - 1; i >= 0; i--) if (!/rend|barrage|shard/.test(tells[i].move ?? '')) tells.splice(i, 1); threatLive = tells.length > 0; }
      // (his posture broken by VERDICT BROKEN itself, or by the punish's contact: one ceremony, not two; the punish cracks
      // his crust)
      if (event === 'break' && clock - verdict.brokenAt < 0.3 && variants.verdict === 'measured') { note('verdict', 'break inside VERDICT BROKEN or its punish: one ceremony stands for both'); return null; }
      // (what ends a hold: time snaps back on the counter's contact)
      let snapped = false;
      for (const inst of live) for (const e of [...(inst.r.time ?? []), ...(inst.r.post ?? [])]) if (e.until === event && inst.cut[event] == null) { inst.cut[event] = inst.t; snapped = true; }
      if (snapped) rig.releaseHold(); // (feel/motion2: the counter's snap lets go of the still eye)
      // (the Ashen Verdict: its own answers in place of the moment's, chosen by which of its blows it was)
      const vk = verdictPick(event, c);
      const set = vk ? RECIPES.verdict : RECIPES[event], m = vk ? 'verdict' : MOMENT_OF[event];
      if (!set) { if (snapped) compute(); return null; }
      const variant = vk ?? (set[variants[m]] ? variants[m] : Object.keys(set)[0]), src = set[variant];
      const r = disciplined(src, event), tier = r.tier ?? 0;
      let k = (c.k ?? 1) * settings.intensity;
      // fatigue: the same again soon gets less
      const fat = src.fatigue ?? FATIGUE[tier];
      const fkey = vk ? `verdict:${vk}` : event, times = last.get(fkey) ?? []; while (times.length && clock - times[0] > (fat?.within ?? 10)) times.shift();
      if (fat && times.length) k *= fat.k ** Math.min(2, times.length);
      times.push(clock); last.set(fkey, times);
      // a higher tier takes the stage: what lower tiers are doing is cut down, and a lower one just after is quieter
      for (const o of live) {
        const ot = o.r.tier ?? 0;
        if (tier >= 2 && ot < tier && !o.pre) { o.k *= 0.4; o.pre = true; }
        if (tier < 2 && ot >= 2 && ot > tier && o.t < 0.3) k *= 0.4;
      }
      // the guard: a blow on its way allows no hit-stop longer than 0.15 s
      let rr = r;
      if (settings.guard && threatLive && (r.time ?? []).some((e) => e.v <= 0.1 && (e.hold ?? 0) > 0.15)) {
        rr = { ...r, time: r.time.map((e) => (e.v <= 0.1 && (e.hold ?? 0) > 0.15 ? { ...e, hold: 0.15 } : e)) };
        note('stop', `${event}: hit-stop held to 0.15 s (${threatWhy()})`);
      }
      const inst = { event, moment: m, variant, r: rr, src, t: 0, k, c, cut: {}, len: lengthOf(rr), at: clock };
      live.push(inst);
      const cam = rr.camera;
      if (cam?.kick) queueKick(cam.kick, c, k, tier);
      if (cam?.lean && c.way) pend.push({ type: 'lean', world: new THREE.Vector3(c.way[0], 0, c.way[1]), o: cam.lean, k });
      if (cam?.frame && settings.frame) {
        const foe = c.foe ?? ctx0.foe;
        if (foe) {
          chest.set(foe.x, foe.y + (cam.frame.h ?? 1.9), foe.z);
          if (c.at && cam.frame.blow) chest.lerp(c.at, cam.frame.blow);
          pend.push({ type: 'frame', target: chest.clone(), o: cam.frame, k });
        }
      }
      // (feel/motion2: the hold: one fixed point, between her and his frozen blow, a little toward him)
      if (cam?.hold && settings.hold) {
        const foe = c.foe ?? ctx0.foe, H = cam.hold;
        if (foe && c.at) {
          const at = c.at, t = new THREE.Vector3(at.x, at.y, at.z);
          if (c.hand && c.from) t.lerp(tmp.set((c.hand.x + c.from.x) / 2, (c.hand.y + c.from.y + 1.25) / 2, (c.hand.z + c.from.z) / 2), H.blow ?? 0.5);
          t.lerp(tmp.set(foe.x, foe.y + (H.h ?? 1.6), foe.z), H.him ?? 0.35);
          pend.push({ type: 'hold', target: t, o: H, k });
        }
      }
      for (const s of rr.sound ?? []) { if (s.at > 0 && !kit.has(s.cue)) setTimeout(() => playCue(s, c, k), s.at * 1000); else playCue(s, c, k, s.at, event); }
      if (rr.haptic) rumble(rr.haptic, k, tier);
      if (rr.ink) inkQ.push(...rr.ink);
      for (const h of rr.hooks ?? []) { const fn = hooks.get(h); if (fn) try { fn(c, inst, k); } catch (e) { console.error('feel hook', h, e); } }
      counts.fired++;
      log.push({ t: +clock.toFixed(3), event, variant, tier, k: +k.toFixed(2), threat: threatLive }); if (log.length > 300) log.shift();
      compute();
      feelBus.emit('feel:fired', { event, variant, tier, k, ...(vk ? { verdict: vk } : {}) });
      return inst;
    },

    /** Each frame, by the page's own time. `look`: how much the player moved the view this frame (rad); `moving`:
     * 0 to 1, how much her walker is carrying her (walking, dashing). */
    update(realDt, { foe = null, player = null, look = 0, moving = 0 } = {}) {
      clock += realDt; Object.assign(ctx0, { foe, player, look, moving });
      for (let i = live.length - 1; i >= 0; i--) { const inst = live[i]; inst.t += realDt; if (inst.t > inst.len + 0.05) live.splice(i, 1); }
      // (the warnings: counted down on the world's clock, as his blows are timed)
      const worldDt = realDt * out.pace * Math.min(1, out.foeAbs / Math.max(out.pace, 1e-3));
      for (let i = tells.length - 1; i >= 0; i--) { tells[i].left -= worldDt; if (tells[i].left < -0.08) tells.splice(i, 1); }
      tells.sort((a, b) => a.left - b.left);
      threat = tells.length ? Math.max(0, tells[0].left) : 9;
      threatLive = tells.length > 0;
      greyPulse = Math.max(0, greyPulse - realDt);
      // (frames of ink, each 1/24 s; gateInk decides whether they are shown)
      inkT -= realDt;
      // (each frame of ink 1/24 s of the page's time, the remainder kept: as long at 30 Hz as at 144)
      if (inkT <= 0) { inkNow = 0; while (inkT <= 0 && inkQ.length) { inkNow = inkQ.shift(); inkT += 1 / 24; } if (inkT < 0) inkT = 0; }
      compute();
      // the camera
      rig.caps.rot = settings.rotCap; rig.caps.pos = settings.posCap; rig.fovSpring.f = settings.fovF; rig.fovSpring.z = settings.fovZ;
      // (feel/motion2: a moment may ask for a quicker push (`camera.fovF`), so that it reads inside its own hold)
      for (const inst of live) { const f = inst.r.camera?.fovF; if (f && inst.t < 0.6 && f > rig.fovSpring.f) rig.fovSpring.f = f; }
      rig.fovTo(on ? out.fovT * (settings.reduceMotion ? 0.5 : 1) : 0, realDt);
      rig.update(realDt, Math.abs(look));
      api.warned = settings.guard && threatLive;
    },
    /** The kicks, framing and lean laid on the eye, after it is placed for the frame. */
    applyCamera(camera) {
      if (!camera || !on) return;
      if (pend.length) {
        q.copy(camera.quaternion).invert();
        const g0 = (settings.reduceMotion ? 0.3 : 1);
        for (const p of pend) {
          let lx = 0, ly = 0, lz = 0;
          if (p.world) { tmp.copy(p.world).applyQuaternion(q); lx = tmp.x; ly = tmp.y; lz = tmp.z; }
          if (p.type === 'kick') {
            if (!p.world) { if (p.dir === 'up') ly = 1; else if (p.dir === 'down') ly = -1; else lz = 1; } // 'back': along the view
            let g = g0;
            if (settings.guard && threatLive) { g *= 0.3; note('kick', `kick at 30% (${threatWhy()})`); }
            // (pushed along the force; the head turned with it: pitch for up/down and along the view, yaw and roll for the side)
            rig.kick((-ly + Math.abs(lz) * 0.6) * p.rot * g, -lx * p.rot * g, -lx * p.rot * 0.5 * g, lx * p.pos * g, ly * p.pos * g, lz * p.pos * g, p.f, p.z);
          } else if (p.type === 'lean') {
            if (settings.reduceMotion || settings.dashLean <= 0) continue;
            const L = p.o, g = settings.dashLean;
            // (into the way of the dash: a roll, and the view led a little toward it; critically damped, no kick)
            rig.kick(lz * (L.pitch ?? 0.004) * g, -lx * (L.lead ?? 0.012) * g, -lx * (L.roll ?? 0.01) * g, 0, 0, 0, L.f ?? 2.2, 1);
          } else if (p.type === 'hold') {
            // (feel/motion2: like the framing, only for what is already in view)
            if (!foeSeen) { note('frame', 'no hold: he is off screen'); continue; }
            rig.hold(p.target, { len: p.o.len ?? 0.45, fall: p.o.fall ?? 0.18, follow: p.o.follow ?? 0.3, dolly: (p.o.dolly ?? 0) * (settings.reduceMotion ? 0.5 : 1), most: p.o.most ?? 2 });
          } else if (p.type === 'frame') {
            // (framing only what is already in view: the eye is never swung round to him; that would take the view)
            if (!foeSeen) { note('frame', 'no framing: he is off screen'); continue; }
            const F = p.o;
            rig.lookAt(p.target, { k: (F.k ?? 0.3) * Math.min(1, p.k), cap: F.cap ?? 0.09, rise: F.rise ?? 0.05, hold: F.hold ?? 0.25, fall: F.fall ?? 0.35, side: (F.side ?? 0) * (settings.reduceMotion ? 0.5 : 1) });
          }
        }
        pend.length = 0;
      }
      rig.her(ctx0.player);
      rig.apply(camera);
      // (feel/motion2: never standing on the line to him)
      { const f = ctx0.foe, p = ctx0.player; rig.shoulder(camera, f ? tmp.set(f.x, f.y + 1.5, f.z) : null, p ? chest.set(p.x, p.y + 1.15, p.z) : null, settings.shoulder && !settings.reduceMotion); }
      // (is he on screen: for the guard, and for the log)
      const foe = ctx0.foe;
      if (foe) {
        tmp.set(foe.x, foe.y + 1.6, foe.z).project(camera);
        foeSeen = tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1;
      } else foeSeen = false;
    },
    /** After everything else has placed the eye: never inside the player's own figure. */
    clearBody(camera, feet, tall, others = null) { if (on && settings.clearBody && camera && feet) return rig.clearBody(camera, feet, tall, 0.85, others); return 0; },
    /** (feel/motion2) How much the still eye of the Hung Blow holds now (0 to 1); the yaw gate holds the aim with it. */
    get still() { return on ? rig.holdW : 0; },
    /** The player's pose clock, as a rate of real time: her own scope while she stands, her walker's rate while she
     * moves, so a held pose is never slid across the ground. `world`: the game's pace without the director's. */
    poseRate(world, walk = 1) {
      const m = Math.max(0, Math.min(1, ctx0.moving));
      return (1 - m) * world * out.player + m * walk;
    },
    /** Ink from every source, passed through the budget: ≤ 3 inversions in any second, none while a blow is on its
     * way, none under reduce flashing (a grey pulse instead). A refused frame is refused for its whole run. */
    gateInk(v) {
      if (!on) return v;
      if (!v) { ink.raw = 0; ink.out = 0; return 0; }
      if (v === ink.raw) return ink.out;
      ink.raw = v;
      while (inversions.length && clock - inversions[0] > 1) inversions.shift();
      const why = settings.reduceFlashing ? 'reduce flashing' : settings.guard && threatLive ? threatWhy() : inversions.length >= 3 ? '3 in the last second' : null;
      if (why) { ink.out = 0; greyPulse = 0.12; note('ink', `ink frame refused (${why})`); return 0; }
      inversions.push(clock); ink.out = v; return v;
    },
    /** The Cleave's own stages (page.js: 2 a blink of light, 3 the world in indigo): each turn into one counts against the
     * same budget, and is refused (held at its first, still stage) while a blow is on its way or under reduce flashing
     * (GPT review, P1). */
    gateCut(mode) {
      if (!on) return mode;
      if (mode === cutG.raw) return cutG.out;
      cutG.raw = mode;
      if (mode !== 2 && mode !== 3) { cutG.out = mode; return mode; }
      while (inversions.length && clock - inversions[0] > 1) inversions.shift();
      const why = settings.reduceFlashing ? 'reduce flashing' : settings.guard && threatLive ? threatWhy() : inversions.length >= 3 ? '3 in the last second' : null;
      if (why) { cutG.out = 1; greyPulse = 0.12; note('cut', `the Cleave's flash refused (${why})`); return 1; }
      inversions.push(clock); cutG.out = mode; return mode;
    },
    /** White from every source: a jump to a bright flash counts against the same budget; capped under reduce flashing. */
    gateWhite(w) {
      if (!on) return w;
      let o = w;
      if (settings.reduceFlashing && o > 0.25) o = 0.25;
      if (settings.guard && threatLive && o > 0.12) { note('white', `white ${o.toFixed(2)} → 0.12 (${threatWhy()})`); o = 0.12; }
      if (o > 0.3 && wh.was <= 0.3) {
        while (inversions.length && clock - inversions[0] > 1) inversions.shift();
        if (inversions.length >= 3) { wh.flash = 1; note('white', 'white flash held to 0.3 (3 inversions in the last second)'); } else { inversions.push(clock); wh.flash = 0; }
      }
      if (wh.flash && o > 0.3) o = 0.3; else if (o <= 0.3) wh.flash = 0;
      wh.was = w; return o;
    },
    get pace() { return on ? out.pace : 1; },
    /** His clock, as the game wants it (kings.first.feelScale): what is left of his own scope after the world's. */
    get foe() { return on ? Math.min(1, Math.min(out.foeAbs, out.pace) / Math.max(out.pace, 1e-4)) : 1; },
    get fov() { return on ? rig.fov : 0; },
    /** The dash's own widening of the view (main.js), let go of while a tier-2+ moment holds time. */
    get dashFov() { return on ? settings.dashFov * out.dashFov : 1; },
    get white() { return on ? out.white : 0; }, get dark() { return on ? out.dark : 0; }, get desat() { return on ? out.desat : 0; },
    get gloom() { return on ? out.gloom : 0; }, get aberr() { return on ? out.aberr : 0; }, get ink() { return on ? inkNow : 0; },
    /** The ink frame shown this frame, from every source, after the budget (what the page was given). */
    get inkShown() { return ink.out; },
    get live() { return live.map((i) => `${i.event}:${i.variant}`); },
    get clock() { return clock; },
    /** How fast the whole Gym runs, for looking at a moment slowly (; in the Gym); all but stopped under the replay. */
    get review() { return on ? (api.hold ? 0.02 : settings.review) : 1; },
    hold: false,
    /** The guard's view of the moment, for the panel and tests. */
    get guard() { return { live: threatLive, eta: threat, foeSeen, tells: tells.length, inversions: inversions.filter((t) => clock - t <= 1).length, bias: rig.biasW }; },
    get out() { return out; },
    clear() { live.length = 0; inkQ.length = 0; pend.length = 0; tells.length = 0; threatLive = false; verdict.palm = verdict.broken = verdict.brokenAt = -9; verdict.live = false; rig.clear(); compute(); },
  };
  // the fight's events, answered; warnings, remembered for the guard
  for (const ev of Object.keys(MOMENT_OF)) feelBus.on(ev, (p) => api.fire(ev, p));
  feelBus.on('tell', (p) => { if (!on) return; tells.push({ left: Math.min(1.5, p.eta ?? 0.4), kind: p.kind ?? 'tell', move: p.move ?? '' }); threatLive = true; });

  return api;
}

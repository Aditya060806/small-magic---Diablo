// The Titan's fight. So far he has one blow, the slam: he comes on until you are where his fist will land, raises it
// while he turns to you, stops turning a moment before it falls, and brings it down. Then he stands a while: that is
// your opening. Then he comes on again.
//
// Where and when the blow lands is measured from the recorded move as it plays on him (titan-moves.js, `lands`): his
// fist, not a guess. Under the fist it takes most; and a ring runs out from it over the ground that takes less, and
// is cleared by being off the ground as it passes (a jump, a dash).
//
// What is seen of the blow is a stand-in until the move itself is right: a burst and a ring of sparks, dust, a
// shaken eye, a burnt patch. (The crater, the fire and the sound come after: blendi's order.)
//
// Which recorded blow he uses, and how fast, are chosen in the walk panel (three to try, each with a speed of its
// own, kept between visits): O changes the blow, U and I its speed.
import { Vector3 } from 'three';

const STORE = 'small-magic.titan-fight.2';
const RATE = { at: 0.45, least: 0.15, most: 1.5, step: 0.05 };
/** How long he stands after a blow (s: your opening); how long between one blow's end and the next's beginning at the least (s); how long before it lands he stops turning to you (s); how fast he turns while he raises it (rad/s). */
const REST = 1.2, EVERY = 1.2, LOCK = 0.35, AIM = 0.7;
/** The crack: how long you must have kept out of his reach before he does it (s) and by how much (m beyond his reach); how far off at the most (shares of his height); how long between two (s); how fast its move is played; how far it runs (shares of his height) and what it takes; how long and how much he hurries after it. */
const CRACKS = { after: 1.3, beyond: 7, far: 4.2, every: 8, runs: 3.8, high: 1.5, harm: 30, burst: 25, hurry: 4.5, haste: 1.8 };
/** The fist's blast, all round where it lands and up as well as out: what it takes at its heart; how wide its heart
 *  is and how far it reaches (shares of his height); how fast its front runs out (m/s); and how what it takes falls
 *  off from the heart to the edge (1: evenly; more: sooner). */
const HARM = { fist: 40 }, WIDE = { fist: 0.2, ring: 1.3 }, RING = { speed: 60, falls: 1.5 };
/** His fallen sun going off: how big it swells first (times), what it takes at its heart, how wide its heart and how far it reaches (his heights), how fast its front runs (m/s), how wide its fire (his heights), how hard it throws (times a fist's), and how much ground it takes (as THROWS.might). */
/** His fallen sun rolling after you: how long it lies first (s), how fast it comes to roll (m/s) and how soon (s), how fast it can turn (rad/s), what it takes if it rolls over you, and how often it burns the ground under it (m). */
const ROLL = { waits: 0.45, speed: 10.5, gains: 0.8, turn: 1.5, harm: 20, every: 2.6 };
/** His thrown sun cut by Cleave: how long its pieces last (s), how long after the first cut another still counts (s), and how long a new sun takes to grow on his neck (s). */
const CUT = { lasts: 1.5, again: 1.2, grows: 1.8 };
const BOMB = { swell: 1.9, harm: 50, heart: 0.3, reach: 1.9, speed: 70, fire: 0.34, push: 1.7, might: 5.5 };
/** The sun throw: how far off you must be for it (shares of his height) and for how long (s); how long between two (s); how fast its move is played; for how long his sun flies at the least and the most (s: it flies as fast as his hands threw it); how wide it bursts (shares of its radius) and what it takes; how much it breaks where it lands (as Zenith's sun is measured: its radius, m); how long it lies where it fell (s: he is dark, and has no eye for you) and how long it takes to come back to him (s). */
const THROWS = { from: 2.3, after: 0.8, every: 10, rate: 0.75, least: 0.3, most: 2.4, wide: 2.8, harm: 45, might: 3.6, lies: 3.4, back: 1.0 };
/** The clap: how far off you must be for it at the least and the most (m beyond his reach; shares of his height) and for how long (s); how long between two (s); how fast its move is played; how long before his hands meet he stops turning (s); how wide the blast goes to each side of where he faces (rad) and how far (shares of his height), how fast (m/s); what it takes, and how hard and how high it throws you (m/s); how much hotter his seams burn as he draws his sun down; how long the sun made again stays between his hands (s) and how long it takes back to his neck (s). */
/** (`harm`: what it takes within `near` of his hands, shares of his height; from there it falls to `least` where it stops.) */
const CLAPS = { beyond: 5, far: 3.4, after: 1.0, every: 14, rate: 0.75, lock: 0.45, half: 0.5, runs: 5, speed: 88, harm: 40, least: 12, near: 1, throws: 26, up: 10, hot: 0.9, stays: 0.5, back: 0.9 };
/** The supernova, his last: at what share of his life he does it (once); how fast its move is played; how high over his neck his sun rises (shares of his height) and how many times its size it swells; crushed between his hands it draws you to it, so fast at the most (m/s), wholly within so far and not at all beyond (shares of his height); what lies loose or stands within so far is taken up round it (m, at first and at the last); let go, it bursts all round, so far (shares of his height), so fast (m/s); what it takes, how hard and how high it throws you (m/s); how long the sun made again stays there (s) and takes home (s); how long he stands spent after (s). */
/** (`harm`: what it takes within `full` of it, shares of his height; from there it falls to `least` at `hurts`; beyond that, as far as it is seen to run (`runs`), it takes `beyond` and throws you a little. 4 December: it took 75 to 45 all the way out to `runs`.) */
/** (`slow`: how fast its move is played once it is a black hole, which is when it draws you in.) */
/** He rises as he does it: how far off the ground at once (his height) and in how long (s), how fast he goes on rising (his height a second), how long he hangs after it goes off (s) and how fast he then falls (m/s²). */
const RISES = { quick: 0.1, in: 0.4, slow: 0.05, hangs: 0.45, falls: 34 };
const NOVAS = { at: 0.25, rate: 1.3, slow: 0.6, high: 0.6, swell: 4.5, pull: 9, near: 3.5, reach: 7.5, takes: 14, grabs: 55, runs: 9, hurts: 4, beyond: 12, speed: 120, harm: 60, least: 20, full: 1.5, throws: 34, up: 12, stays: 1.2, back: 1.6, rest: 4 };
/** The run: how far off you must be for it (shares of his height) and for how long (s); how long between two (s); how many times his walk he runs at; how fast he turns as he runs (rad/s); how long he runs at the most (s). He swipes as he arrives, without stopping: how fast that swipe is played; for what share of it he keeps his speed; how long after it lands he has come to a stand (s). */
/** How he quickens (as Ashen Vigil's boss did, in his blows and in his going both). From the first: his walk is this
 *  much quicker than its slider says, he turns to you at least this fast as he walks (rad/s), his swipes are this much
 *  quicker than their kept speed, and his rests this much shorter. And as his life goes, all of it by up to `more`
 *  again, reached when `by` of his life is gone. (4 December: `more` 0.4 to 0.7; and the waits between his great
 *  moves, the crack, the clap and the throw, and his stand after a string, are shortened by it as well. Those three
 *  moves are themselves played up to `big` quicker by then. The supernova is as it was.) */
const TEMPO = { walk: 1.3, turn: 0.9, blow: 1.8, rest: 1.25, more: 0.5, by: 0.8, big: 0.15, gap: 10 };
/** (`gap`: while his life is whole, no great move begins within so long of the last one's beginning (s); it shortens as his life goes, to nothing when `by` of it is gone. 4 December: at the beginning they came one on another.) */
const RUNS = { from: 1.4, after: 1.0, every: 4, times: 4.4, pick: 1.1, turn: 0.3, most: 7, rate: 0.85, holds: 0.05, stops: 0.2, faces: 0.2, swings: 1.0, loses: 1.0 };
/** His footfalls (`walks`: how much of a run's a walk's is): how far a foot must come down from the top of its step to count when it stops (his height), how hard one shakes you standing by it, and the distance (m) at which that is halved. */
const TREAD = { lifts: 0.045, shakes: 2.3, near: 55, walks: 0.7 };
/** His strings: how often a blow that can open one does, when his life is whole and when none is left (a chance);
 *  how many times as fast a blow that follows another is played as alone, and no slower or faster than so (times its
 *  recorded speed); how fast he turns to you between them (rad/s); how long after it lands a blow gives way to the
 *  next (s of the move); from what moment of itself the next begins (s of the move); how far he comes on in a swipe
 *  that follows, at the most (shares of his height); how long before he takes his sun made again he begins the throw
 *  (s); how long he stands when a string is done (s). */
const COMBOS = { least: 0.25, most: 0.85, quick: 1.5, slowest: 0.7, fastest: 1, turns: 1.3, eases: 0.4, cut: { swipe: 0.22, crack: 0.6 }, from: { swipe: 0.3, crack: 0.1, clap: 0.15 }, lunge: 0.3, takes: 0.6, rest: 1.6 };
/** The strings, each by its blows; and which one each blow opens. */
const CHAINS = { swipes: ['swipe', 'swipeR', 'crack'], crackClap: ['crack', 'clap'], clapThrow: ['clap', 'throw'] }, OPENS = { swipe: 'swipes', crack: 'crackClap', clap: 'clapThrow' };
// (The crack's timing is in its move now: his fist raised, the blow, his fist held in the ground, rising again are
// made in Blender, shots/work/boss/blender/moves.json. The move says when he stops turning and when it lands.)

export function createFight({ titan, moves, trial, walker, hud, fx, world, fire = null, crack = null, ruin = null, slam = null, heard = null, sunCut = null, shock = null, bench = true }) {
  // (`bench`: what was set on his bench in this browser is used, and its keys are there. Not for players: they have him as he is written here.)
  let saved = {};
  try { if (bench) saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { saved = {}; }
  const slams = moves.slams, rates = saved.rates ?? {};
  let which = Math.min(slams.length - 1, Math.max(0, saved.which ?? 0));
  const keep = () => { if (!bench) return; try { localStorage.setItem(STORE, JSON.stringify({ which, rates })); } catch { /* not kept, then */ } };
  const rateOf = (id) => rates[id] ?? RATE.at;
  let tempo = 1;

  // ---- the panel: his blow and its speed, under the walk's ----
  const part = document.createElement('div');
  part.style.cssText = 'display:flex;flex-direction:column;gap:1.1vh;padding-top:1vh;border-top:1px solid rgba(241,217,164,.25)';
  part.innerHTML = '<div class="ways"></div><div class="row"><span>Blow</span><input type="range"><b></b></div><div class="keys">U I the blow&#39;s speed</div>';
  trial.box.insertBefore(part, trial.box.querySelector('.reset'));
  const waysEl = part.querySelector('.ways'), slider = part.querySelector('input'), shown = part.querySelector('b');
  Object.assign(slider, { min: RATE.least, max: RATE.most, step: RATE.step });
  const draw = () => {
    waysEl.innerHTML = ''; waysEl.style.display = slams.length > 1 ? '' : 'none';
    slams.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.label; if (i === which) b.className = 'on'; b.onclick = () => setWhich(i); waysEl.appendChild(b); });
    slider.value = rateOf(slams[which].id); shown.textContent = `${rateOf(slams[which].id).toFixed(2)}×`;
  };
  const setWhich = (i) => { which = (i + slams.length) % slams.length; keep(); draw(); };
  const setRate = (v) => { rates[slams[which].id] = Math.round(Math.min(RATE.most, Math.max(RATE.least, v)) / RATE.step) * RATE.step; keep(); draw(); };
  slider.oninput = () => setRate(Number(slider.value));
  trial.box.querySelector('.reset').addEventListener('click', () => { for (const s of slams) delete rates[s.id]; keep(); draw(); });
  addEventListener('keydown', (e) => {
    if (!bench) return;
    if (e.code === 'KeyO' && !e.repeat) setWhich(which + 1);
    else if (e.code === 'KeyI') setRate(rateOf(slams[which].id) + RATE.step); else if (e.code === 'KeyU') setRate(rateOf(slams[which].id) - RATE.step);
    else if (e.code === 'Backspace' && !e.repeat) { for (const s of slams) delete rates[s.id]; keep(); draw(); }
  });
  draw();

  let state = 'walk', wait = 2.5, rest = 0, shake = 0, landed = false, asked = null, blow = null, reach = 0;
  // (the crack: how long you have kept off, how long before he may do it again, how long he still hurries, where you were when he stopped turning)
  let off2 = 0, crackWait = 4, hurry = 0, plantAsked = false, plantT = 0;
  // (the bench: an attack asked for again at once; and whether he fights at all, or stands)
  let again = null, active = true;
  // (his strings: the one he is in and how far into it; one asked for from the bench; how many he has done)
  let chain = null, forced = null, swipeRAsked = false, strings = 0;
  const mark = { x: 0, z: 0, set: false };
  const ring = { on: false, x: 0, y: 0, z: 0, t: 0, far: 0, struck: false, harm: HARM.fist, heart: 1, speed: RING.speed, push: 1, by: 'blow' };
  /** Where a place in his own frame is in the world (his metres as he was made, his feet at his place). */
  const out = (x, z) => { const k = titan.body.scale.x, c = Math.cos(titan.at.yaw), s = Math.sin(titan.at.yaw); return [titan.at.x + (x * c + z * s) * k, titan.at.z + (-x * s + z * c) * k]; };
  const you = () => walker.feet;

  // ---- his sun, when it is not in his neck: in his hands, thrown, lying where it fell, coming back ----
  const sun = { mode: 'on', t: 0, T: 1, arc: 0.3, s0: 1, stays: 0.5, backT: 0.9, arcB: 0.06, at: new Vector3(), a: new Vector3(), b: new Vector3(), v0: new Vector3(), v1: new Vector3(), speed: 0 };
  // (what its landing does to the place is done over a few frames; the hollow it digs is worked out as it flies)
  const cv = new Vector3(), cw = new Vector3(), wasAt = new Vector3(), flew = new Vector3();
  /** For the ear (sound.js `titanSunFeed`): whether his sun is in use, where it is, how big, and whether crushed black. */
  const voice = { on: false, x: 0, y: 0, z: 0, k: 0, dark: 0 };
  const later = []; let hollow = null, hollow2 = null, beat = 0, drawn2 = 0; const roll = { dx: 0, dz: 1, went: 0, hit: false, at: null };
  const hv = new Vector3(), sv = new Vector3(), gv = new Vector3();
  let glow = 0, glowHand = null, glowOther = null, drawn = 0, puff = 0;
  let throwWait = 5, far2 = 0, throwAsked = false, dark = 0;
  // ---- the run: he comes at you faster than you can go, and his swipe is thrown as he arrives ----
  let runDue = false, running = false, runWait = 3, far3 = 0, ranFor = 0, runAsked = false, carry = 0, carryT = 0, carryFor = 1;
  const fv = new Vector3();
  const pick0 = moves.gait.pick;
  /** How far aside of you he faces, so far off: so that he comes straight, and passes you where his fist lands (not at a fixed angle, which carried him round you). */
  const asideAt = (L, k, far) => { const full = Math.atan2(L.x, L.z); return -Math.sign(full) * Math.min(Math.abs(full), Math.asin(Math.min(1, (Math.abs(L.x) * k) / Math.max(far, 0.001)))); };
  // (each foot he puts down at a run is felt, more the nearer he is, and throws up the ground)
  const feet = [{ name: 'foot_l', up: false, base: null, peak: 0, prev: 0 }, { name: 'foot_r', up: false, base: null, peak: 0, prev: 0 }];
  let steps = 0;
  const tread = (f, dt) => {
    if (dt < 1e-5) return;
    const share = moves.gait.on ? moves.gait.running : 0;
    for (const ft of feet) {
      const b = titan.bones[ft.name]; if (!b) continue;
      b.getWorldPosition(fv);
      const h = (fv.y - titan.body.position.y) / titan.tall;
      // (it is up once it has left where it last stood; and down when, having come down this far from the top of
      //  its step, it stops coming down. Nothing here is a height above the ground: how he stands changes that.)
      if (ft.base === null) { ft.base = h; ft.prev = h; continue; }
      const sink = (h - ft.prev) / dt; ft.prev = h;
      if (!ft.up) { ft.base = Math.min(ft.base, h); if (h > ft.base + TREAD.lifts * 0.7) { ft.up = true; ft.peak = h; } }
      else if ((ft.peak = Math.max(ft.peak, h)) - h > TREAD.lifts && sink > -0.03) {
        ft.up = false; ft.base = h;
        if (titan.lift > 0.3) continue;
        const w = TREAD.walks + (1 - TREAD.walks) * share;
        steps++;
        const g = world.ground(fv.x, fv.z), d = Math.hypot(f.x - fv.x, f.z - fv.z);
        shake = Math.max(shake, (TREAD.shakes * w) / (1 + d / TREAD.near));
        heard?.('titanStep', { x: fv.x, y: g, z: fv.z, k: w });
        // (a third of his life gone, where he steps the grass is gone and the ground is left molten: titan-skin.js.
        //  Not the meadow's fire: nothing of his is.)
        if (g >= (world.water ?? -1e9) && printed?.(fv.x, g, fv.z, titan.at.yaw)) world.bare?.(fv.x + Math.sin(titan.at.yaw) * 0.03 * titan.tall, fv.z + Math.cos(titan.at.yaw) * 0.03 * titan.tall, 0.15 * titan.tall);
        // (and sparks are struck from under it)
        if (g >= (world.water ?? -1e9)) for (let i = 0; i < 6 + 12 * w; i++) { const a = Math.random() * 6.283, sp = 4 + 9 * Math.random(); fx.spawn({ kind: 1, x: fv.x + 1.2 * Math.cos(a), y: g + 0.3, z: fv.z + 1.2 * Math.sin(a), vx: Math.cos(a) * sp, vy: 2 + 5 * Math.random(), vz: Math.sin(a) * sp, life: 0.5 + 0.7 * Math.random(), size: [0.16, 0.04], colour: [1, 0.6 + 0.25 * Math.random(), 0.18], grav: -9, drag: 0.6 }); }
        if (g >= (world.water ?? -1e9)) for (let i = 0; i < 8 + 10 * w; i++) {
          const a = Math.random() * 6.283, sp = 3 + 6 * Math.random();
          fx.spawn({ kind: 2, x: fv.x + 2 * Math.cos(a), y: g + 0.5, z: fv.z + 2 * Math.sin(a), vx: Math.cos(a) * sp + Math.sin(titan.at.yaw) * 4, vy: 1.5 + 3 * Math.random(), vz: Math.sin(a) * sp + Math.cos(titan.at.yaw) * 4, life: 1.1 + Math.random(), size: [1.6, 5.5], colour: [0.56, 0.47, 0.38], alpha: 0.38, drag: 1.4 });
        }
      }
    }
  };
  /** How fast he still goes, so far into a swipe thrown at a run. */
  const carried = (t) => { const u = t / carryFor; return u >= 1 ? 0 : carry * (u < RUNS.holds ? 1 : 1 - smooth((u - RUNS.holds) / (1 - RUNS.holds))); };
  // ---- the clap: his sun drawn down into his hands, and what runs out from where they meet ----
  let clapWait = 9, off3 = 0, clapAsked = false, surge = 0, drained = 0;
  const wave = { on: false, x: 0, y: 0, z: 0, dx: 0, dz: 1, r: 0, far: 0, judged: false, next: 0, trees: [], half: CLAPS.half, speed: CLAPS.speed, harm: CLAPS.harm, throws: CLAPS.throws, up: CLAPS.up, round: false };
  const pv = new Vector3(), met = new Vector3();
  const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  titan.palmsBy = (palms) => {
    const now = moves.now, cl = state === 'clap' && blow && !landed ? moves.clapped(blow.id) : null;
    if (!cl || !now || now.id !== blow.id) { palms[0].r = palms[1].r = 0; return; }
    const r = cl.small * titan.body.scale.x * Math.pow(drained, 0.6);
    for (let i = 0; i < 2; i++) { palms[i].r = moves.palmAt(blow.id, now.time, i, palms[i].at) ? r : 0; titan.body.localToWorld(palms[i].at); }
  };
  /** Where his hands meet in such a move, in the world. */
  const meets = (cl, v) => titan.body.localToWorld(v.set(cl.at[0], cl.at[1], cl.at[2]));
  /** Where the sun made again stands: over his joined hands, clear of them. */
  const over = (cl, v) => { meets(cl, v); v.y += titan.sunRadius * titan.sunSize + 0.07 * titan.tall; return v; };
  /** His hands meet: the two suns are one burst, and it goes out before him. */
  function clap(cl) {
    meets(cl, met);
    const dx = Math.sin(titan.at.yaw), dz = Math.cos(titan.at.yaw), x = met.x, y = met.y, z = met.z, tall = titan.tall;
    shake = 2.6;
    // (the instant in frames; a ball of fire where they met; and all round, the crack of it and then its wind: titan-shock.js)
    slam?.frames?.(x, y, z, 0.3 * tall); slam?.burst(x, y, z, 1, 120, 0.22 * tall, { frames: false, much: 0.7, scorch: false });
    shock?.go(x, y, z, 0.8);
    { const f = you(), ex = f.x - x, ez = f.z - z, fl = Math.hypot(ex, ez) || 1; heard?.('sunClap', { x, y, z, speed: CLAPS.speed, inside: fl < 0.3 * tall || Math.acos(Math.min(1, Math.max(-1, (ex * dx + ez * dz) / fl))) < CLAPS.half }); }
    Object.assign(wave, { on: true, x, y, z, dx, dz, r: 0, far: CLAPS.runs * tall, judged: false, next: 0.5 * tall, half: CLAPS.half, speed: CLAPS.speed, harm: CLAPS.harm, throws: CLAPS.throws, up: CLAPS.up, round: false });
    wave.trees = [];
    for (let i = 1; i < world.trees.length; i++) {
      const tr = world.trees[i]; if (!tr) continue;
      const ex = tr.x - x, ez = tr.z - z, d = Math.hypot(ex, ez);
      if (d < wave.far && (d < 0.3 * tall || Math.acos(Math.min(1, (ex * dx + ez * dz) / (d || 1))) < CLAPS.half)) wave.trees.push({ tr, d });
    }
    wave.trees.sort((a, b) => a.d - b.d);
    // (the sun is one again where they met, small, and grows back as it goes home)
    sun.mode = 'met'; sun.t = 0; titan.sunSize = 0.12; over(cl, sun.at); sun.stays = CLAPS.stays; sun.backT = CLAPS.back; sun.arcB = 0.06;
    // the stand-in: a flash, fire and embers thrown out before him in a fan, a ring of them all round his hands
    fx.spawn({ kind: 6, x, y, z, life: 0.45, size: [10, 70], colour: [1, 0.9, 0.66], alpha: 1.3 });
    for (let i = 0; i < 120; i++) {
      const a = (Math.random() * 2 - 1) * CLAPS.half, c = Math.cos(a), sn = Math.sin(a), vx = dx * c + dz * sn, vz = dz * c - dx * sn, sp = CLAPS.speed * (0.45 + 0.55 * Math.random());
      fx.spawn({ kind: 0, x: x + vx * 2, y: y + 4 * (Math.random() - 0.5), z: z + vz * 2, vx: vx * sp, vy: -6 + 10 * Math.random(), vz: vz * sp, life: 0.35 + 0.5 * Math.random(), size: [2.4, 0.5], drag: 1.1 });
    }
    for (let i = 0; i < 200; i++) {
      const a = (Math.random() * 2 - 1) * CLAPS.half * 1.15, c = Math.cos(a), sn = Math.sin(a), vx = dx * c + dz * sn, vz = dz * c - dx * sn, sp = CLAPS.speed * (0.5 + 0.6 * Math.random());
      fx.spawn({ kind: 1, x, y: y + 3 * (Math.random() - 0.5), z, vx: vx * sp, vy: -14 + 20 * Math.random(), vz: vz * sp, life: 0.6 + 0.9 * Math.random(), size: [0.22, 0.04], colour: [1, 0.66 + 0.25 * Math.random(), 0.22], grav: -6, drag: 0.5 });
    }
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283, c = Math.cos(a), sn = Math.sin(a); fx.spawn({ kind: 1, x, y, z, vx: (dz * c) * 30 + dx * 6, vy: sn * 30, vz: (-dx * c) * 30 + dz * 6, life: 0.4 + 0.3 * Math.random(), size: [0.3, 0.05], colour: [1, 0.8, 0.4], grav: 0, drag: 1.2 }); }
  }
  // ---- the supernova: his sun held up and swollen, crushed black between his hands, let go ----
  let novaDone = false, novaAsked = false, full = 0, holds = false, grip = 0, climb = 0, hung = 0, fell = 0, starSize = 1;
  const UPV = new Vector3(0, 1, 0), core = new Vector3(), top = new Vector3();
  /** His sun lives a star's whole life as he does it: a blue giant as it swells over him; a red giant as it comes
   *  down and falls in on itself; then, held between his hands, a white dwarf, a neutron star and a black hole, each
   *  from this share of the time it is held. */
  const STAR = { white: 0.16, neutron: 0.3, black: 0.45 };
  const BLUE = [0.5, 0.74, 1.55], RED = [1.5, 0.2, 0.05], WHITE = [1.45, 1.5, 1.7], PULSAR = [0.7, 0.95, 2.3], DISC = [1.7, 1.2, 0.75];
  /** For the page: what the black hole bends of what is seen round it (page.js `hole`). */
  const lens = { at: null, radius: 1, power: 0, pull: 0, deep: 0 };
  /** For the page: the black hole painted as Doom's is (page.js `holeLook`): the star before it, the scribbled burst as it opens, its two points of light, the wind going round it. */
  const holeLook = { on: 0, glint: 0, burst: 0, boil: 0, tilt: 0.17, long: 3, points: 0, wind: 0, spin: 0, blot: 0, wide: 0, dabs: 1, negative: 0 };
  const sstep = (a, b, x) => smooth((x - a) / (b - a));
  let stage = '', blaze = 0, gloom = 0, zoom = 0;
  /** The Gaze over him (main.js says how much, 0 to 1): he is bent by it and shakes, and the air about him falls. */
  let weight = 0, jolt = 0, bent = 0;
  /** What is told where a foot of his has come down (main.js: titan-skin.js `print`, which says whether it left a mark). */
  let printed = null;
  /** For the sky (world.js `star`) and the hole's disc (titan-hole.js): how far the day has gone to the star's colour, that colour, how far it is night, how far the hole has turned, how much of its disc there is. */
  const starSky = { k: 0, col: [1, 1, 1], night: 0, spin: 0, disc: 0 };
  const skyTo = (k, a, m, night) => { starSky.k = k; starSky.col[0] = a[0] * m; starSky.col[1] = a[1] * m; starSky.col[2] = a[2] * m; starSky.night = night; };
  const tint = (a, b, k, on) => titan.sunCast.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, on);
  /** A stage of it begins (once): it is heard, and seen in a blink of its colour. */
  const told = (what, T, c) => {
    if (stage === what) return; stage = what;
    heard?.('novaStage', { what, T, x: sun.at.x, y: sun.at.y, z: sun.at.z });
    if (what === 'black') slam?.frames?.(sun.at.x, sun.at.y, sun.at.z, 0.3 * titan.tall);
    if (what !== 'blue') { fx.spawn({ kind: 6, x: sun.at.x, y: sun.at.y, z: sun.at.z, life: 0.32, size: [titan.tall * 0.3, titan.tall * (what === 'black' ? 1.2 : 2.4)], colour: [Math.min(1, c[0]), Math.min(1, c[1]), Math.min(1, c[2])], alpha: 1.3 }); shake = Math.max(shake, 1.3); }
  };
  /** Where his sun is and how big, at this moment of it (its place given as his neck's, and moved). */
  function novaSun(head) {
    const now = moves.now, nv = blow ? moves.novaOf(blow.id) : null;
    if (!now || !nv || now.id !== blow.id) return;
    const t = now.time, R = titan.sunRadius, t0 = nv.raise[0] + 0.25, rate = blow.rate, held = nv.burst - nv.down[1];
    // (it leaves his neck as his arms go up, and swells over him until they start down: a blue giant)
    const sw = smooth((t - t0) / (nv.down[0] - t0)), up = smooth((t - t0) / (nv.raise[1] + 0.3 - t0)), big = 1 + (NOVAS.swell - 1) * Math.pow(sw, 1.5);
    top.copy(head); top.y += (NOVAS.high * titan.tall + ((t < nv.down[0] ? big : starSize) - 1) * R * 0.7) * up;
    lens.power = 0; lens.at = sun.at; lens.deep = 0; Object.assign(holeLook, { on: 0, glint: 0, burst: 0, points: 0, wind: 0, blot: 0, wide: 0, dabs: 1 }); holeLook.boil = Math.floor(t * 12);
    if (t < nv.down[0]) { head.copy(top); titan.sunSize = big; titan.eclipse = false; tint(BLUE, BLUE, 0, smooth(sw * 1.6)); titan.sunGlow = 1 + 0.5 * sw; gloom = 0; skyTo(0.95 * smooth(sw * 1.6), BLUE, 1.05, 0); starSky.disc = 0; told('blue', (nv.down[0] - t) / rate, BLUE); return; }
    // (then down between his hands, falling in on itself)
    const rc = moves.coreAt(blow.id, t, core); titan.body.localToWorld(core);
    const small = Math.max(0.05, (rc * titan.body.scale.x) / R), e = smooth((t - nv.down[0]) / (nv.down[1] - nv.down[0])), h = Math.min(1, Math.max(0, (t - nv.down[1]) / held));
    head.copy(top); starSize = stage === 'black' ? lens.radius / R : titan.sunSize;
    if (h < STAR.white) {
      // a red giant: it reddens as it comes down, still great, and goes on falling in
      const k = h / STAR.white;
      titan.sunSize = t < nv.down[1] ? NOVAS.swell * Math.pow((small * 2.2) / NOVAS.swell, e) : small * (2.2 - 1.1 * k * k);
      titan.eclipse = false; tint(BLUE, RED, smooth(e * 1.8), 1); titan.sunGlow = 1.2 - 0.5 * k; gloom = 0;
      { const m = smooth(e * 1.8); skyTo(0.95, [BLUE[0] + (RED[0] - BLUE[0]) * m, BLUE[1] + (RED[1] - BLUE[1]) * m, BLUE[2] + (RED[2] - BLUE[2]) * m], 0.8, 0); }
      told('red', (nv.down[1] + STAR.white * held - t) / rate, RED);
    } else if (h < STAR.neutron) {
      // a white dwarf: small, hard and white, a star of light about it
      const k = (h - STAR.white) / (STAR.neutron - STAR.white);
      titan.sunSize = small * (1.0 - 0.2 * k); titan.eclipse = false; tint(WHITE, WHITE, 0, 1); titan.sunGlow = 2; gloom = 0; skyTo(0.85, [0.8, 0.86, 1.0], 0.55, 0.3 + 0.2 * k);
      told('white', (nv.down[1] + STAR.neutron * held - t) / rate, WHITE);
    } else if (h < STAR.black) {
      // a neutron star: smaller still, blue-white, and beating faster and faster
      const k = (h - STAR.neutron) / (STAR.black - STAR.neutron), beat = Math.sin(t * (40 + 110 * k)) > 0 ? 1 : 0.3;
      titan.sunSize = small * 0.5; titan.eclipse = false; tint(PULSAR, PULSAR, 0, 1); titan.sunCast.x *= beat; titan.sunCast.y *= beat; titan.sunCast.z *= beat; titan.sunGlow = 2.8 * beat; gloom = 0; skyTo(0.8, PULSAR, 0.22 + 0.3 * beat, 0.55 + 0.25 * k);
      told('neutron', (nv.down[1] + STAR.black * held - t) / rate, PULSAR);
    } else {
      // A black hole, as Singularity's is: black, what is seen round it bent, a disc of what it has taken turning
      // about it; it grows; and the day is gone, the stars of the night drawn round it (world.js `star`).
      const k = (h - STAR.black) / (1 - STAR.black), o = sstep(0, 0.12, k);
      lens.radius = titan.tall * (0.07 + 0.13 * smooth(k)) * (0.3 + 0.7 * o); lens.power = o; lens.pull = 0.15 * k * k; lens.deep = 0;
      // (his sun itself is gone: the black is the page's, and its light is its disc's)
      titan.sunSize = 0; titan.eclipse = true; tint(DISC, DISC, 0, 0.85); titan.sunGlow = 0.6 + 0.9 * k;
      skyTo(0.8 * (1 - o), PULSAR, 0.4, 0.8 + 0.2 * o); starSky.spin = (t - (nv.down[1] + STAR.black * held)) * 1.6; starSky.disc = o;
      gloom = o; zoom = 3 * o + 9 * k; shake = Math.max(shake, 0.25 + 0.75 * k * k);
      told('black', (nv.burst - t) / NOVAS.slow, DISC);
    }
  }
  /** A frame of it crushed between his hands: you are drawn to it, and what lies loose or stands near is taken up round it. */
  function drawIn(dt, f, t, nv) {
    const tall = titan.tall, ex = sun.at.x - f.x, ez = sun.at.z - f.z, d = Math.hypot(ex, ez);
    // (it draws you only once it is a black hole; then harder, and for as long as he holds it)
    grip = smooth((t - (nv.down[1] + STAR.black * (nv.burst - nv.down[1]))) / 0.5);
    const reach = (1 - Math.min(1, Math.max(0, (d / tall - NOVAS.near) / (NOVAS.reach - NOVAS.near)))) * grip;
    if (d > 0.3 * tall && reach > 0) { const v = NOVAS.pull * reach * dt; f.x += (ex / d) * v; f.z += (ez / d) * v; }
    const u = Math.min(1, (t - nv.down[1]) / (nv.burst - nv.down[1]));
    ruin?.orbit?.(sun.at, UPV, NOVAS.takes + (NOVAS.grabs - NOVAS.takes) * u, 3.5, smooth((t - (nv.burst - 0.7)) / 0.7), dt); holds = true;
    // the stand-in: sparks and dust off the ground all round, going in to it
    for (let i = 0, n = 4 + Math.round(10 * grip); i < n; i++) {
      const a = Math.random() * 6.283, r = (1.2 + 3.5 * Math.random()) * tall, x = sun.at.x + Math.cos(a) * r, z = sun.at.z + Math.sin(a) * r, y = world.ground(x, z) + 0.5 + 3 * Math.random(), l = Math.hypot(r, sun.at.y - y), sp = 34 + 20 * Math.random();
      fx.spawn({ kind: i < 3 ? 1 : 2, x, y, z, vx: ((sun.at.x - x) / l) * sp, vy: ((sun.at.y - y) / l) * sp, vz: ((sun.at.z - z) / l) * sp, life: (l / sp) * 0.9, size: i < 3 ? [0.22, 0.05] : [1.6, 0.6], colour: i < 3 ? [1, 0.7, 0.3] : [0.5, 0.42, 0.36], alpha: 0.35, grav: 0, drag: 0 });
    }
  }
  /** His hands burst apart: it goes off, all round. */
  function burst() {
    const x = sun.at.x, y = sun.at.y, z = sun.at.z, tall = titan.tall, g = world.ground(x, z);
    if (holds) { ruin?.fling?.(sun.at, 46); holds = false; }
    grip = 0; shake = 3.2; titan.eclipse = false; titan.sunCast.w = 0; titan.sunGlow = 1; lens.power = 0; stage = ''; blaze = 0.6; gloom = 0; skyTo(1, [1.3, 1.0, 0.55], 1, 0.35); starSky.disc = 0;
    // (the instant in all twelve of Zenith's frames; a great ball of fire; all round, the crack of it, what it bends, and its wind: titan-shock.js)
    slam?.burst(x, y, z, 1, 1, 0.9 * tall, { frames: false, much: 2.5, scorch: false }); slam?.frames?.(x, y, z, 1.2 * tall, true);
    shock?.go(x, y, z, 1.05);
    heard?.('novaBurst', { x, y, z });
    Object.assign(wave, { on: true, x, y, z, dx: 0, dz: 1, r: 0, far: NOVAS.runs * tall, judged: false, next: 1e9, half: Math.PI, speed: NOVAS.speed, harm: NOVAS.harm, throws: NOVAS.throws, up: NOVAS.up, round: true });
    wave.trees = [];
    for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (!tr) continue; const d = Math.hypot(tr.x - x, tr.z - z); if (d < wave.far) wave.trees.push({ tr, d }); }
    wave.trees.sort((a, b) => a.d - b.d);
    // (his sun is made again where it went off, small, and goes home slowly: he is dark and spent meanwhile)
    sun.mode = 'met'; sun.t = 0; titan.sunSize = 0.12; sun.stays = NOVAS.stays; sun.backT = NOVAS.back; sun.arcB = 0.1;
    later.length = 0;
    later.push(() => { if (g >= (world.water ?? -1e9)) { fire?.scorch?.(x, z, 1.2 * tall); world.mark?.(x, z, 1.4 * tall, 0, 1); } },
      () => { if (g >= (world.water ?? -1e9)) ruin?.heave?.(x, z, 0.5 * tall, { sods: 26, clods: 60, power: 1.6 }); });
    // the stand-in: a great flash, fire and embers thrown out all round
    fx.spawn({ kind: 6, x, y, z, life: 0.7, size: [30, 260], colour: [1, 0.92, 0.72], alpha: 1.5 });
    for (let i = 0; i < 220; i++) {
      const a = Math.random() * 6.283, el = (Math.random() - 0.35) * 1.6, c = Math.cos(el), sp = NOVAS.speed * (0.3 + 0.6 * Math.random());
      fx.spawn({ kind: i % 3 ? 1 : 0, x, y, z, vx: Math.cos(a) * c * sp, vy: Math.sin(el) * sp, vz: Math.sin(a) * c * sp, life: 0.6 + 1.2 * Math.random(), size: i % 3 ? [0.3, 0.05] : [3.2, 0.6], colour: [1, 0.7 + 0.25 * Math.random(), 0.3], grav: -4, drag: 0.7 });
    }
  }
  /** He comes down out of the air: the ground shakes, and dust goes out from under him. */
  function comeDown(f) {
    const x = titan.at.x, z = titan.at.z, g = world.ground(x, z), d = Math.hypot(f.x - x, f.z - z);
    climb = 0; shake = Math.max(shake, 2.6 / (1 + d / 60)); heard?.('sunImpact', { x, y: g, z, R: 5 });
    if (g >= (world.water ?? -1e9)) for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.283, sp = 6 + 12 * Math.random(), r = 0.12 * titan.tall;
      fx.spawn({ kind: 2, x: x + r * Math.cos(a), y: g + 0.5, z: z + r * Math.sin(a), vx: Math.cos(a) * sp, vy: 1.5 + 4 * Math.random(), vz: Math.sin(a) * sp, life: 1.2 + Math.random(), size: [1.8, 6.5], colour: [0.56, 0.47, 0.38], alpha: 0.4, drag: 1.4 });
    }
  }
  /** It is over before its time (one of you is dead): his sun is his again, and what it held is let fall. */
  // ---- his end: his sun goes out and his seams go dark, he stops, and from his head down he goes to dust; the day goes
  // with him, and the night is left. (ENDS: how long he takes to stand still, and his fire to go out, s; from when to
  // when he goes to dust, s; from when the night comes and how long it takes, s; how ragged the dust's edge is, of his height.) ----
  const ENDS = { stills: 1.1, out: 1.8, dust: [1.5, 9.5], night: [1.0, 6.5], band: 0.14 };
  let ended = -1; const dust = { y: 0, band: 1, k: 0, gone: 0 };
  function end(dt) {
    if (ended < 0) ended = 0;
    ended += dt;
    const out = 1 - smooth(ended / ENDS.out), T = titan.tall, g = world.ground(titan.at.x, titan.at.z);
    titan.watch = false; if (sun.mode === 'on') titan.sunSize = out; titan.sunGlow = out; titan.hot = out;
    skyTo(0, starSky.col, 1, smooth((ended - ENDS.night[0]) / ENDS.night[1])); starSky.spin = 0; starSky.disc = 0;
    const band = ENDS.band * T, top = g + titan.lift + 1.42 * T + band, low = g - band, k = Math.min(1, Math.max(0, (ended - ENDS.dust[0]) / (ENDS.dust[1] - ENDS.dust[0])));
    dust.y = top + (low - top) * k; dust.band = band; dust.k = k > 0 && k < 1 ? 1 : 0; dust.gone = k;
    titan.dustTo(dust.y, band, k > 0); titan.shadow = k < 0.3;
  }
  function unend() { ended = -1; dust.k = 0; dust.gone = 0; titan.dustTo(0, 1, false); titan.shadow = true; titan.sunSize = 1; titan.sunGlow = 1; titan.hot = 1; titan.watch = true; }

  function novaOff() {
    if (sun.mode === 'nova') { sun.mode = 'on'; titan.sunSize = 1; }
    titan.eclipse = false; grip = 0; titan.sunCast.w = 0; titan.sunGlow = 1; lens.power = 0; stage = '';
    if (holds) { ruin?.fling?.(sun.at, 8); holds = false; }
  }
  /** A frame of what runs out from the clap: it throws you as it reaches you, unless ground stands between; it breaks and burns what it passes. */
  function blast(dt, f) {
    const r0 = wave.r, r = wave.r = r0 + wave.speed * dt, tall = titan.tall, drop = wave.y - world.ground(wave.x, wave.z);
    if (!wave.judged) {
      const ex = f.x - wave.x, ey = f.y + 1.2 - wave.y, ez = f.z - wave.z, d = Math.hypot(ex, ey, ez), flat = Math.hypot(ex, ez) || 1;
      if (d <= r) {
        wave.judged = true;
        let hid = !wave.round && flat > 0.3 * tall && Math.acos(Math.min(1, Math.max(-1, (ex * wave.dx + ez * wave.dz) / flat))) > wave.half;
        // (ground between you and his hands keeps it off you: a rise, the hollow his sun dug)
        for (let i = 1; i < 12 && !hid; i++) { const u = i / 12; if (world.ground(wave.x + ex * u, wave.z + ez * u) > wave.y + ey * u + 0.4) hid = true; }
        wave.hid = hid;
        // (his clap takes most near his hands, and less the further it has run; his last, a little less; they throw you less too)
        const full = (wave.round ? NOVAS.full : CLAPS.near) * tall, least = wave.round ? NOVAS.least : CLAPS.least;
        const reach = wave.round ? NOVAS.hurts * tall : wave.far, k = 1 - Math.min(1, Math.max(0, (d - full) / (reach - full))), part = wave.round ? 0.6 + 0.4 * k : 0.45 + 0.55 * k;
        if (!hid && d < reach) strike(Math.round(least + (wave.harm - least) * k), wave.x, wave.z, wave.throws * part, wave.up * part, wave.round ? 'nova' : 'clap');
        else if (!hid && wave.round && d < wave.far) strike(NOVAS.beyond, wave.x, wave.z, wave.throws * 0.3, wave.up * 0.3, 'nova');
      }
    }
    // (over the ground under its front: dust driven out, the grass burnt in patches, trees caught as it passes them)
    const flatR = Math.sqrt(Math.max(0, r * r - drop * drop)), flat0 = Math.sqrt(Math.max(0, r0 * r0 - drop * drop));
    if (flatR > 0) for (let i = 0; i < (wave.round ? 18 : 7); i++) {
      const a = (Math.random() * 2 - 1) * wave.half, c = Math.cos(a), sn = Math.sin(a), vx = wave.dx * c + wave.dz * sn, vz = wave.dz * c - wave.dx * sn, x = wave.x + vx * flatR, z = wave.z + vz * flatR, g = world.ground(x, z);
      if (g < (world.water ?? -1e9)) continue;
      fx.spawn({ kind: 2, x, y: g + 0.8, z, vx: vx * 16, vy: 2 + 4 * Math.random(), vz: vz * 16, life: 1.4 + Math.random(), size: [2.4, 8], colour: [0.6, 0.5, 0.4], alpha: 0.4, drag: 1.4 });
      fx.spawn({ kind: 1, x, y: g + 0.5, z, vx: vx * 30, vy: 3 + 8 * Math.random(), vz: vz * 30, life: 0.5 + 0.5 * Math.random(), size: [0.2, 0.04], colour: [1, 0.65, 0.2], grav: -10, drag: 0.6 });
    }
    if (wave.round) {
      // (all round: a wall of air that tears up the nearer trees and throws down the further, and takes what is built; the nearer burn)
      if (flatR > 0) ruin?.wave?.(sv.set(wave.x, wave.y - drop, wave.z), flat0, flatR, wave.far, 34);
      while (wave.trees.length && wave.trees[0].d <= flatR) { const { tr, d } = wave.trees.shift(); if (d < 0.45 * wave.far && tr.burnt < 0.9) fire?.kindle?.(tr); }
      if (flatR > 0 && flatR < 0.4 * wave.far && fire?.ignite) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283; fire.ignite(wave.x + Math.cos(a) * flatR, wave.z + Math.sin(a) * flatR, 3 + 2 * Math.random(), 1); }
      if (r > wave.far) wave.on = false;
      return;
    }
    // (the nearer trees are torn up and thrown on as logs, alight; those further off are thrown down, away from him)
    for (let n = 0; n < 2 && wave.trees.length && wave.trees[0].d <= flatR; n++) {
      const { tr, d } = wave.trees.shift(), ex = tr.x - wave.x, ez = tr.z - wave.z, l = Math.hypot(ex, ez) || 1, ux = ex / l, uz = ez / l;
      if (d < 0.5 * wave.far) { ruin?.blast(sv.set(tr.x - ux * 2.5, world.ground(tr.x, tr.z) + 1.5, tr.z - uz * 2.5), 8, 3); if (tr.burnt < 0.9) fire?.kindle?.(tr); }
      else ruin?.gust?.(tr.x, tr.z, ux, uz, 2, 1);
    }
    // (the grass under its nearer half is left alight)
    if (flatR > 0 && flatR < 0.5 * wave.far && fire?.ignite) for (let i = 0; i < 2; i++) { const a = (Math.random() * 2 - 1) * wave.half * 0.9, c = Math.cos(a), sn = Math.sin(a); fire.ignite(wave.x + (wave.dx * c + wave.dz * sn) * flatR, wave.z + (wave.dz * c - wave.dx * sn) * flatR, 3 + 2 * Math.random(), 1); }
    // (what lies loose under its front is driven on before it)
    if (flatR > 0) ruin?.push?.(wave.x + wave.dx * flatR, wave.z + wave.dz * flatR, wave.dx, wave.dz, Math.max(5, flatR * Math.tan(wave.half)), 150 * (1 - flatR / wave.far), dt);
    if (flatR >= wave.next && wave.next < 0.55 * wave.far) {
      const x = wave.x + wave.dx * wave.next, z = wave.z + wave.dz * wave.next, g = world.ground(x, z), wide = Math.max(4, wave.next * Math.tan(CLAPS.half) * 0.8);
      if (g >= (world.water ?? -1e9)) { fire?.scorch?.(x, z, wide * 0.55); if (wave.next < 1.5 * tall) ruin?.heave?.(x, z, wide * 0.4, { sods: 10, clods: 18, power: 1.3 }); }
      wave.next += 0.85 * tall;
    }
    if (r > wave.far) wave.on = false;
  }
  /** The place midway between his hands. */
  const between = (out) => { titan.bones.hand_l.getWorldPosition(out); titan.bones.hand_r.getWorldPosition(hv); return out.add(hv).multiplyScalar(0.5); };
  titan.sunBy = (head) => {
    if (sun.mode === 'on') return;
    if (sun.mode === 'nova') { novaSun(head); sun.at.copy(head); return; }
    if (sun.mode !== 'held') { head.copy(sun.at); return; }
    // (in his hands: where the move has it, from the moment he takes it)
    const now = moves.now, th = blow ? moves.thrown(blow.id) : null;
    if (now && th && now.id === blow.id && blow.from && moves.sunAt(now.id, Math.max(now.time, th.grab), sv)) {
      // (taken from between his hands, where the clap made it again: it goes with them up to where he throws from, growing whole)
      const u = smooth((now.time - blow.from.t0) / Math.max(0.01, th.grab - blow.from.t0));
      titan.body.worldToLocal(between(head)).add(blow.from.off).lerp(sv, u * u); titan.body.localToWorld(head); titan.sunSize = blow.from.size + (1 - blow.from.size) * u;
    } else if (now && th && now.id === blow.id && now.time >= th.grab - 0.45 && moves.sunAt(now.id, Math.max(now.time, th.grab), sv)) {
      titan.body.localToWorld(sv);
      const k = Math.min(1, (now.time - (th.grab - 0.45)) / 0.45); head.lerp(sv, k * k * (3 - 2 * k));
    }
    sun.at.copy(head);
  };
  /** It leaves his hands: as fast as they were going and the way they were going, for where you are now. */
  function letGo(th) {
    const f = you(), R = titan.sunRadius, W = THROWS.might;
    sun.a.copy(sun.at); sun.b.set(f.x, world.ground(f.x, f.z) + 0.62 * R, f.z);
    const d = sun.a.distanceTo(sun.b);
    sun.v0.set(th.vel[0], th.vel[1], th.vel[2]).applyQuaternion(titan.body.quaternion).multiplyScalar(titan.body.scale.x * blow.rate);
    sun.speed = Math.max(8, sun.v0.length());
    // (it comes down steeper than it went: what is thrown falls)
    sun.v1.copy(sun.b).sub(sun.a); sun.v1.y -= 0.35 * d; sun.v1.normalize().multiplyScalar(sun.speed);
    sun.mode = 'fly'; sun.t = 0; sun.T = Math.min(THROWS.most, Math.max(THROWS.least, d / sun.speed)); flew.copy(sun.v0);
    heard?.('sunThrow', { T: sun.T });
    hollow = world.digs && world.digPlan && world.ground(f.x, f.z) >= (world.water ?? -1e9) ? world.digPlan(f.x, f.z, W * 2.2 + 1.5, Math.min(8.5, 0.6 + W * 0.75), { rays: 1 }) : null;
  }
  /** A frame of its flight: from how it left his hands to how it comes down, at the speed it was thrown. */
  function fly(dt) {
    sun.t += dt; wasAt.copy(sun.at);
    const u = Math.min(1, sun.t / sun.T), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = (u3 - 2 * u2 + u) * sun.T, h2 = -2 * u3 + 3 * u2, h3 = (u3 - u2) * sun.T;
    sun.at.set(h0 * sun.a.x + h1 * sun.v0.x + h2 * sun.b.x + h3 * sun.v1.x, h0 * sun.a.y + h1 * sun.v0.y + h2 * sun.b.y + h3 * sun.v1.y, h0 * sun.a.z + h1 * sun.v0.z + h2 * sun.b.z + h3 * sun.v1.z);
    if (dt > 1e-5 && sun.t > dt * 1.5) flew.copy(sun.at).sub(wasAt).divideScalar(dt);
    if (hollow && !hollow.done) hollow.work(1.2);
    for (let i = 0; i < 3; i++) fx.spawn({ kind: 1, x: sun.at.x, y: sun.at.y, z: sun.at.z, vx: 6 * (Math.random() - 0.5), vy: 6 * (Math.random() - 0.5), vz: 6 * (Math.random() - 0.5), life: 0.35 + 0.3 * Math.random(), size: [0.3, 0.05], colour: [1, 0.7, 0.25], grav: 0, drag: 1 });
    if (u >= 1) fall();
  }
  /** It comes down: the place is broken and burnt (as Zenith's sun does it, less of it), and you with it if you are there. */
  function fall() {
    const x = sun.b.x, z = sun.b.z, g = world.ground(x, z), wet = g < (world.water ?? -1e9), y = wet ? world.water : g, R = titan.sunRadius, W = THROWS.might, wide = THROWS.wide * R, f = you();
    shake = 2.2; sun.mode = 'down'; sun.t = 0; sun.at.copy(sun.b); beat = 0; drawn2 = 0; roll.went = 0; roll.hit = false; roll.aimed = false; roll.at = null;
    slam?.burst(x, y, z, wide * 1.7, 50, 0.16 * titan.tall, { frames: false, much: 0.5 });
    heard?.('sunFist', { x, y, z }); heard?.('sunSwell', { x, y, z }); heard?.('sunRoll', { x, y, z, T: THROWS.lies });
    if (Math.hypot(f.x - x, f.z - z) < wide && f.y - y < wide) strike(THROWS.harm, x, z, 16, 9, 'throw');
    if (world.digs && !wet && hollow) { world.dig(x, z, W * 2.2 + 1.5, Math.min(8.5, 0.6 + W * 0.75), { rays: 1, later: true, plan: hollow }); world.tellDug?.(Infinity, 2, true); }
    hollow = null;
    later.length = 0;
    later.push(() => {
      ruin?.blast(sv.set(x, y + 1, z), 5 + W * 4.2, 3 + 0.3 * W);
      if (world.digs && !wet) ruin?.heave?.(x, z, W * 1.5, { sods: 20, clods: 50, power: 1.3 });
    }, () => {
      if (!wet) { fire?.scorch?.(x, z, 2.5 + W * 2.9); world.mark?.(x, z, 4 + W * 3.6, 0, 1); world.mark?.(x, z, 4 + W * 3.6, 3, -1); }
      if (fire?.ignite) for (let n = 0; n < 10 + W * 3; n++) { const a = Math.random() * 6.283, d = (2.5 + W * 2.9) * (1 + 0.7 * Math.random()); fire.ignite(x + Math.cos(a) * d, z + Math.sin(a) * d, 2 + 2 * Math.random(), 1); }
      if (fire?.kindle) for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr && tr.burnt < 0.9 && Math.hypot(tr.x - x, tr.z - z) < 6 + W * 4) fire.kindle(tr); }
    });
    // fire thrown up and out, embers far, smoke, and a flash
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, sp = 6 + 24 * Math.random(), r0 = W * 1.2 * Math.random(); fx.spawn({ kind: 0, x: x + Math.cos(a) * r0, y: y + 0.5 + W * 0.6 * Math.random(), z: z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 4 + 18 * Math.random(), vz: Math.sin(a) * sp, life: 0.7 + 0.9 * Math.random(), size: [1.6 + W * 0.25, 0.4], drag: 1.6 }); }
    for (let i = 0; i < 160; i++) { const a = Math.random() * 6.283, sp = 10 + 40 * Math.random(); fx.spawn({ kind: 1, x: x + Math.cos(a) * W * 0.6, y: y + 0.6, z: z + Math.sin(a) * W * 0.6, vx: Math.cos(a) * sp, vy: 8 + 30 * Math.random(), vz: Math.sin(a) * sp, life: 1.4 + 2 * Math.random(), size: [0.09, 0.03], colour: [1, 0.6 + 0.3 * Math.random(), 0.2], grav: -12, drag: 0.5 }); }
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, sp = 8 + 22 * Math.random(), r0 = W * (0.5 + 1.2 * Math.random()); fx.spawn({ kind: 2, x: x + Math.cos(a) * r0, y: y + 0.6 + 1.5 * Math.random(), z: z + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: 1 + 6 * Math.random(), vz: Math.sin(a) * sp, life: 3 + 3 * Math.random(), size: [2.5, 9 + 6 * Math.random()], colour: wet ? [0.93, 0.96, 1] : [0.2, 0.16, 0.13], alpha: wet ? 0.5 : 0.42, drag: 1.2 }); }
    fx.spawn({ kind: 6, x, y: y + 3, z, life: 0.5, size: [14 + W * 2, 60 + W * 9], colour: [1, 0.86, 0.6], alpha: 1.2 });
  }
  /** His fallen sun goes off: a blast all round and up, the frames of an instant, the place broken wider and burnt. */
  function boom() {
    const x = sun.at.x, z = sun.at.z, g = world.ground(x, z), wet = g < (world.water ?? -1e9), y = wet ? world.water : g, tall = titan.tall, far = BOMB.reach * tall, W = BOMB.might;
    shake = 3;
    slam?.burst(x, y, z, far, BOMB.speed, BOMB.fire * tall, { much: 1.7 });
    heard?.('sunImpact', { x, y, z, R: 6 });
    Object.assign(ring, { on: true, x, y: y + 1, z, t: 0, far, struck: false, harm: BOMB.harm, heart: BOMB.heart * tall, speed: BOMB.speed, push: BOMB.push, by: 'throw' });
    hollow2 = world.digs && world.digPlan && !wet ? world.digPlan(x, z, W * 2.2 + 1.5, Math.min(8.5, 0.6 + W * 0.75), { rays: 1 }) : null; roll.at = hollow2 ? [x, z] : null;
    later.length = 0;
    later.push(() => {
      ruin?.blast(sv.set(x, y + 1, z), 5 + W * 4.2, 3 + 0.3 * W);
      if (world.digs && !wet) ruin?.heave?.(x, z, W * 1.5, { sods: 26, clods: 60, power: 1.6 });
    }, () => {
      if (!wet) { fire?.scorch?.(x, z, 2.5 + W * 2.9); world.mark?.(x, z, 4 + W * 3.6, 0, 1); }
      if (fire?.ignite) for (let n = 0; n < 22; n++) { const a = Math.random() * 6.283, d = (2.5 + W * 2.9) * (0.6 + 1.1 * Math.random()); fire.ignite(x + Math.cos(a) * d, z + Math.sin(a) * d, 2 + 2 * Math.random(), 1); }
      if (fire?.kindle) for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr && tr.burnt < 0.9 && Math.hypot(tr.x - x, tr.z - z) < 6 + W * 4) fire.kindle(tr); }
    });
    fx.spawn({ kind: 6, x, y: y + 3, z, life: 0.6, size: [22, 150], colour: [1, 0.9, 0.68], alpha: 1.4 });
    for (let i = 0; i < 120; i++) { const a = Math.random() * 6.283, el = Math.random() * 1.3, c = Math.cos(el), sp = 30 + 50 * Math.random(); fx.spawn({ kind: 1, x, y: y + 1, z, vx: Math.cos(a) * c * sp, vy: Math.sin(el) * sp, vz: Math.sin(a) * c * sp, life: 1 + 1.6 * Math.random(), size: [0.22, 0.04], colour: [1, 0.7 + 0.25 * Math.random(), 0.3], grav: -10, drag: 0.6 }); }
  }
  /** His fist reaches the ground: what is seen of it, and what it does to you. */
  function land() {
    const L = blow.lands, [x, z] = out(L.x - (L.rx ?? 0), L.z - (L.rz ?? 0)), y = world.ground(x, z), tall = titan.tall, f = you();
    shake = 1;
    // (dust, and what titan-slam.js shows: a small one of what Zenith's sun does where it lands)
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, r = 0.1 * tall * Math.random(); fx.spawn({ kind: 2, x: x + Math.cos(a) * r, y: y + 0.5, z: z + Math.sin(a) * r, vx: Math.cos(a) * 4, vy: 2 + 3 * Math.random(), vz: Math.sin(a) * 4, life: 1.6 + Math.random(), size: [1.6, 5], colour: [0.5, 0.42, 0.36], alpha: 0.4, drag: 1 }); }
    const far = WIDE.ring * tall;
    if (slam) slam.burst(x, y, z, far, RING.speed, 0.2 * tall); else fire?.scorch?.(x, z, 0.14 * tall);
    heard?.('sunFist', { x, y, z });
    // (what is built there is broken)
    fv.set(x, y + 1, z); if (ruin?.touches?.(fv, 0.3 * tall)) ruin.blast(fv, 0.34 * tall, 2.6);
    // (its blast: the front that runs out from it takes from you as it reaches you, less the further off you are)
    Object.assign(ring, { on: true, x, y: y + 1, z, t: 0, far, struck: false, harm: HARM.fist, heart: WIDE.fist * tall, speed: RING.speed, push: 1, by: blow.ran ? 'run' : 'blow' });
  }
  /** You are struck: so much is taken, and you are thrown from where it came. (`by`: which of his moves it was, for the game's numbers) */
  function strike(amount, x, z, throwN, up, by) {
    const f = you(), d = Math.hypot(f.x - x, f.z - z) || 1;
    hud.hurt(amount, { x: f.x, y: f.y + 1.2, z: f.z }, by);
    walker.vel.x += ((f.x - x) / d) * throwN; walker.vel.z += ((f.z - z) / d) * throwN; walker.vel.y = Math.max(walker.vel.y, up); walker.grounded = false;
  }

  // ---- his strings ----
  const chainNext = () => (chain && chain.i + 1 < chain.steps.length ? chain.steps[chain.i + 1] : null);
  /** Whether every blow of a string is ready to be played. */
  const chainReady = (name) => CHAINS[name].every((kind) => { const m = kind === 'swipe' ? slams[which] : kind === 'swipeR' ? moves.swipeR : kind === 'crack' ? (crack ? moves.plant : null) : kind === 'clap' ? moves.clap : moves.throw; return Boolean(m && moves.has(m.id)); });
  /** A blow begins that can open a string: whether it does (the bench asked for it; or by chance, more often the less of his life is left; never when the bench asked for the blow alone). */
  const opens = (kind, alone) => {
    const name = OPENS[kind], life = Math.min(1, hud.boss / Math.max(1, full));
    const does = forced === name || (!forced && !alone && active && Math.random() < COMBOS.least + (COMBOS.most - COMBOS.least) * (1 - life));
    if (forced === name) forced = null;
    chain = does && chainReady(name) ? { name, steps: CHAINS[name].slice(), i: 0 } : null;
    if (chain) strings++;
  };
  /** How long he stands after a blow: longer when it ended a string. */
  const rests = (r) => (chain && chain.i > 0 ? Math.max(r, COMBOS.rest / tempo) : r);
  /** How much quicker his great moves are played by now. */
  let greatWait = 0;
  const gap = () => TEMPO.gap * (1 - (tempo - 1) / TEMPO.more);
  const grand = () => 1 + TEMPO.big * (tempo - 1) / TEMPO.more;
  /** A blow of a string begins out of the one before. False if it cannot be done now. */
  function follow(kind, f) {
    const k = titan.body.scale.x, far = Math.hypot(f.x - titan.at.x, f.z - titan.at.z);
    if (kind === 'swipe' || kind === 'swipeR') {
      const id = kind === 'swipeR' ? moves.swipeR?.id : slams[which].id;
      if (!id || !moves.has(id)) return false;
      const L = moves.lands(id), rate = Math.min(COMBOS.fastest, Math.max(COMBOS.slowest, rateOf(slams[which].id) * TEMPO.blow * tempo * COMBOS.quick));
      state = 'blow'; landed = false; blow = { id, rate, lands: L, ran: true, follows: true };
      trial.held = true; titan.aside = asideAt(L, k, far); titan.turn = 0; titan.watch = true; moves.play(id, rate, null, COMBOS.from.swipe);
      // (you have backed off: he comes on as he swings, so far at the most, and has stopped as it lands)
      const T = (L.t - COMBOS.from.swipe) / rate, need = Math.min(COMBOS.lunge * titan.tall, Math.max(0, far - Math.hypot(L.x, L.z) * k));
      carryFor = T; carryT = 0; carry = need / (T * (RUNS.holds + (1 - RUNS.holds) * 0.5));
      return true;
    }
    if (kind === 'crack') {
      const P0 = moves.plant;
      if (!crack || !P0 || !moves.has(P0.id) || crack.lit) return false;
      const P = moves.lands(P0.id);
      state = 'plant'; landed = false; mark.set = false; plantT = 0; blow = { id: P0.id, rate: 1, lands: P, follows: true };
      trial.held = true; titan.aside = -Math.atan2(P.x, P.z); titan.turn = 0; titan.watch = true; moves.play(P0.id, 1, P, COMBOS.from.crack); off2 = 0; crackWait = CRACKS.every / tempo; greatWait = gap(); carry = 0;
      return true;
    }
    if (kind === 'clap') {
      const C0 = moves.clap;
      if (!C0 || !moves.has(C0.id) || sun.mode !== 'on' || wave.on) return false;
      const rate = Math.min(COMBOS.fastest, CLAPS.rate * COMBOS.quick);
      state = 'clap'; landed = false; drained = 0; blow = { id: C0.id, rate, lands: null, follows: true };
      trial.held = true; titan.aside = 0; titan.turn = 0; titan.watch = true; moves.play(C0.id, rate, null, COMBOS.from.clap); clapWait = CLAPS.every / tempo; greatWait = gap(); off3 = 0; carry = 0;
      return true;
    }
    if (kind === 'throw') {
      // (his sun has just been made again between his hands: he takes it from there, not from his neck)
      const T0 = moves.throw, th = T0 && moves.has(T0.id) ? moves.thrown(T0.id) : null;
      if (!th || sun.mode !== 'met') return false;
      const rate = Math.min(COMBOS.fastest, THROWS.rate * COMBOS.quick), t0 = Math.max(0, th.grab - COMBOS.takes * rate);
      state = 'throw'; blow = { id: T0.id, rate, lands: null, follows: true, from: { off: titan.body.worldToLocal(sun.at.clone()).sub(titan.body.worldToLocal(between(new Vector3()))), size: titan.sunSize, t0 } }; sun.mode = 'held'; drained = 0;
      trial.held = true; titan.aside = 0; titan.turn = 0; titan.watch = true; moves.play(T0.id, rate, null, t0); throwWait = THROWS.every / tempo; greatWait = gap(); far2 = 0; carry = 0;
      return true;
    }
    return false;
  }
  /** The blow he is in gives way to the next of his string, if there is one and it can be done: else the string ends with this blow. */
  const handOver = (f) => {
    const next = chainNext();
    if (!next) return false;
    if (!follow(next, f)) { chain.steps.length = chain.i + 1; return false; }
    chain.i++;
    return true;
  };

  return {
    /** A Cleave's cut ({ eye, n, e1, e2, theta, reach }): whether it went through his thrown sun. The first that does,
     *  while it flies, ends the throw; each one cuts it (and what the first left of it) as it went. */
    cutSun(c) {
      if (!sunCut) return false;
      const flying = sun.mode === 'fly', C = flying ? sun.at : sunCut.centre, rad = flying ? titan.sunRadius * titan.sunSize : sunCut.rad;
      if (!flying && !(sun.mode === 'cut' && sunCut.open)) return false;
      cv.copy(C).sub(c.eye); const away = cv.dot(c.n);
      if (Math.abs(away) > rad * 0.97 || cv.length() > c.reach + rad) return false;
      cw.copy(cv).addScaledVector(c.n, -away); const ang = Math.atan2(cw.dot(c.e2), cw.dot(c.e1)), m = rad / Math.max(1, cw.length());
      if (ang < Math.min(0, c.theta) - m || ang > Math.max(0, c.theta) + m) return false;
      if (flying) { sunCut.onBurst = (B, R) => { shake = Math.max(shake, 2.2); heard?.('sunImpact', { x: B.x, y: B.y, z: B.z, R: 6 }); }; sunCut.begin(sun.at, rad, flew); sun.mode = 'cut'; sun.t = 0; titan.sunSize = 0; hollow = null; shake = Math.max(shake, 1.4); heard?.('sunCut', { x: C.x, y: C.y, z: C.z }); }
      sunCut.cut(c.n, -away / rad);
      return true;
    },
    /** His end: how long since (s; -1, he is not ended), how much he still moves (1 to 0), and the dust he goes to (`y`, `band`, `k`: titan-skin.js `crumble`; `gone`, how far, 0 to 1). */
    get ending() { return ended; }, get still() { return ended < 0 ? 1 : 1 - smooth(ended / ENDS.stills); }, get dust() { return dust; },
    get state() { return state; }, get treads() { return steps; }, get voice() { return voice; }, get shake() { return shake; }, get blow() { return blow; }, get ring() { return ring; }, crack, get sun() { return sun; }, get wave() { return wave; }, get grip() { return grip; }, get lens() { return lens; }, get look() { return null; }, get sky() { return starSky; },
    /** How far he is shrouded in heat (page.js `aura`): as far as he is risen. */
    get aura() { return titan.risen; },
    /** How much the Gaze weighs on him (0 to 1). */
    set weight(v) { weight = Math.min(1, Math.max(0, v)); }, get weight() { return weight; },
    set printed(fn) { printed = fn; },
    /** A beat of the Gaze lands on him: he is driven down by it, and dust goes out from under him. */
    press() {
      jolt = 1; shake = Math.max(shake, 0.9); titan.strike(0.3);
      const x = titan.at.x, z = titan.at.z, g = world.ground(x, z), r = 0.2 * titan.tall;
      if (g >= (world.water ?? -1e9)) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + Math.random() * 0.2, sp = 9 + 6 * Math.random(); fx.spawn({ kind: 2, x: x + r * Math.cos(a), y: g + 0.4, z: z + r * Math.sin(a), vx: Math.cos(a) * sp, vy: 0.6 + Math.random(), vz: Math.sin(a) * sp, life: 0.9 + 0.6 * Math.random(), size: [1.4, 5], colour: [0.5, 0.36, 0.32], alpha: 0.4, drag: 2.2 }); }
    }, get auraCol() { return stage === 'black' || stage === '' ? DISC : starSky.col; }, get gloom() { return gloom; }, get zoom() { return zoom; }, get blaze() { return blaze; }, get stage() { return stage; }, get running() { return running; }, get runDue() { return runDue; }, get steps() { return steps; }, get chain() { return chain ? { name: chain.name, i: chain.i, of: chain.steps.length } : null; }, get strings() { return strings; }, get carry() { return carry > 0 ? carried(carryT) : 0; },
    /** For checks: he does the crack as soon as he may. */
    hasten() { crackWait = 0; off2 = 99; },
    /** The bench: an attack done again as soon as he is free ('swipe', 'crack', 'throw', 'clap', 'nova', 'run'); whether he fights, or stands and only turns to you. */
    again(what) { const c = { combo1: 'swipes', combo2: 'clapThrow', combo3: 'crackClap' }[what]; if (c) { forced = c; again = CHAINS[c][0]; } else { forced = null; again = what; } }, set active(v) { active = Boolean(v); }, get active() { return active; }, get plantT() { return plantT; },
    setWhich, setRate, get which() { return which; },
    /** A frame of the fight (dt: the meadow's time, which a spell may have stopped). */
    update(dt) {
      shake = Math.max(0, shake - dt * 1.8);
      const s = slams[which], f = you();
      // (the fist he winds up heats as it rises, and sparks are drawn in to it; it is hot through the blow, and cools after)
      if ((state === 'blow' || state === 'plant') && blow && !landed && moves.now?.id === blow.id) {
        // (which fist: the move's own record of where it lands says)
        blow.hand ??= blow.lands.hand === 'l' ? 'hand_l' : 'hand_r';
        glowHand = titan.bones[blow.hand] ?? null; glowOther = titan.bones[blow.hand === 'hand_l' ? 'hand_r' : 'hand_l'] ?? null;
        const up = Math.min(1, moves.now.time / Math.max(0.01, blow.lands.t));
        glow = Math.max(glow, Math.pow(up, 1.2));
      } else glow = Math.max(0, glow - dt * (state === 'blow' || state === 'plant' ? 0.9 : 2.4));
      if (glowHand && glow > 0.004) {
        if (glowOther) glowOther.getWorldPosition(hv); glowHand.getWorldPosition(gv); titan.fistAt?.(gv, glow, glowOther ? hv : null, 0.55 * glow);
        if ((state === 'blow' || state === 'plant') && !landed) {
          drawn += glow * 150 * dt; const tall = titan.tall;
          for (; drawn >= 1; drawn--) {
            const a = Math.random() * 6.283, cz = 2 * Math.random() - 1, sz = Math.sqrt(1 - cz * cz), r = (0.1 + 0.22 * Math.random()) * tall, sp = 13 + 10 * Math.random();
            const dx = Math.cos(a) * sz, dy = cz, dz = Math.sin(a) * sz;
            fx.spawn({ kind: 1, x: gv.x + dx * r, y: gv.y + dy * r, z: gv.z + dz * r, vx: -dx * sp, vy: -dy * sp, vz: -dz * sp, life: Math.max(0.08, (r - 0.05 * tall) / sp), size: [0.13, 0.04], colour: [1, 0.72 + 0.2 * Math.random(), 0.3], grav: 0, drag: 0 });
          }
          puff -= dt;
          if (puff <= 0) { puff = 0.07; fx.spawn({ kind: 6, x: gv.x, y: gv.y, z: gv.z, life: 0.15, size: [0.1 * tall * (0.5 + glow), 0.16 * tall * (0.5 + glow)], colour: [1, 0.72, 0.36], alpha: 0.55 * glow }); }
        }
      } else if (glowHand) { titan.fistAt?.(gv, 0); glowHand = null; }
      tread(f, dt);
      // (the blast that runs out from a blow, a ball of it: it takes from you as its front reaches you, wherever you
      // are in it, on the ground or over it; all of it at its heart, and less and less out to its edge)
      if (ring.on) {
        ring.t += dt;
        const r = 1.5 + ring.speed * ring.t, d = Math.hypot(f.x - ring.x, f.y + 1 - ring.y, f.z - ring.z), heart = ring.heart;
        if (!ring.struck && d <= r) {
          ring.struck = true;
          const k = d >= ring.far ? 0 : Math.pow(1 - Math.max(0, d - heart) / Math.max(1, ring.far - heart), RING.falls), took = Math.round(ring.harm * k);
          if (took >= 1) strike(took, ring.x, ring.z, (4 + 9 * k) * ring.push, (2 + 5 * k) * ring.push, ring.by);
        }
        if (r > ring.far) ring.on = false;
      }
      // (the crack runs on whatever he does next; it takes from you once, as its front passes)
      if (crack?.on) {
        crack.update(dt);
        const ck = crack.strikes(f), took = Math.round(CRACKS.harm * ck);
        if (took >= 1) { crack.spent(); strike(took, f.x - crack.state.dx, f.z - crack.state.dz, 6 * ck, 6 * ck, 'crack'); }
        // (and then its line bursts: the blast nearest you takes from you, once)
        const bk = crack.bursts(f), took2 = Math.round(CRACKS.burst * bk);
        if (took2 >= 1) { crack.spent2(); strike(took2, f.x - crack.state.dz * 0.01, f.z + crack.state.dx * 0.01, 5 + 8 * bk, 4 + 6 * bk, 'crack'); }
        if (crack.state.pops.length) { shake = Math.max(shake, 1.3 * Math.max(0, 1 - Math.hypot(f.x - crack.state.pops[0].x, f.z - crack.state.pops[0].z) / 45)); if (crack.state.popped === crack.state.pops.length) heard?.('sunRiftBurst', crack.state.pops[0]); }
        // (and the ground shakes as its front goes by you)
        const cs = crack.state, cf = cs.front * cs.len, near = Math.hypot(f.x - (cs.x + cs.dx * cf), f.z - (cs.z + cs.dz * cf));
        if (cs.front > 0 && cs.front < 1) shake = Math.max(shake, 1.5 * Math.max(0, 1 - near / 30));
      }
      hurry = Math.max(0, hurry - dt); tempo = 1 + TEMPO.more * Math.min(1, Math.max(0, (1 - hud.boss / Math.max(1, full)) / TEMPO.by)); trial.haste = (hurry > 0 ? CRACKS.haste : 1) * TEMPO.walk * tempo; crackWait -= dt; throwWait -= dt; clapWait -= dt; runWait -= dt; greatWait -= dt;
      // (his sun, away from him: it flies to where you were, lies there, and comes back; he is dark without it)
      if (later.length && sun.mode !== 'fly') later.shift()();
      if (hollow2 && roll.at && sun.mode !== 'down') { if (!hollow2.done) hollow2.work(1.2); else { world.dig(roll.at[0], roll.at[1], BOMB.might * 2.2 + 1.5, Math.min(8.5, 0.6 + BOMB.might * 0.75), { rays: 1, later: true, plan: hollow2 }); world.tellDug?.(Infinity, 2, true); hollow2 = null; roll.at = null; } }
      // (the Gaze over him: bent by as much as it weighs, less while he strikes so that the blow is still read, driven
      // lower at each beat; and lines of the air about him fall)
      jolt = Math.max(0, jolt - dt * 2.4);
      { const want = weight * (state === 'walk' || state === 'rest' ? 1 : 0.5) * (0.8 + 0.2 * jolt); bent += (want - bent) * Math.min(1, dt * 7); titan.weighed = bent; }
      if (weight > 0.05) {
        const n = 90 * weight * dt, tall = titan.tall, g = world.ground(titan.at.x, titan.at.z);
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * 6.283, r = (0.12 + 0.42 * Math.random()) * tall, sp = 42 + 30 * Math.random(), y = g + (0.5 + 0.85 * Math.random()) * tall; fx.spawn({ kind: 1, x: titan.at.x + Math.cos(a) * r, y, z: titan.at.z + Math.sin(a) * r, vx: 0, vy: -sp, vz: 0, life: Math.min(0.5, (y - g) / sp), size: [0.2, 0.07], colour: [1, 0.5 + 0.3 * Math.random(), 0.45], grav: 0, drag: 0 }); }
      }
      sunCut?.update(dt); blaze = Math.max(0, blaze - dt * 0.9); if (state !== 'nova' && (titan.lift > 0 || titan.risen > 0)) { titan.risen = Math.max(0, titan.risen - dt * 2.5); titan.lift = Math.max(0, titan.lift - dt * 22); climb = 0; } if (sun.mode !== 'nova') { lens.power = 0; gloom = Math.max(0, gloom - dt * 4); zoom += (0 - zoom) * Math.min(1, dt * 8); starSky.night = Math.max(0, starSky.night - dt * 3); starSky.k = Math.max(0, starSky.k - dt * 0.8); starSky.disc = 0; }
      if (sun.mode === 'fly') fly(dt);
      else if (sun.mode === 'cut') {
        // (cut apart in the air: its pieces burn out, and then a new one grows on his neck)
        sun.t += dt;
        if (sun.t >= CUT.lasts && !sunCut.on) { sun.mode = 'back'; sun.t = 0; sun.grow = true; sun.at.copy(titan.perch); sun.a.copy(titan.perch); sun.T = CUT.grows; sun.arc = 0; sun.s0 = 0.04; titan.sunSize = 0.04; }
      }
      else if (sun.mode === 'down') {
        // (it does not lie quiet: it swells and beats, quicker and quicker, sparks going in to it, and then it goes off)
        sun.t += dt;
        const u = Math.min(1, sun.t / THROWS.lies), R = titan.sunRadius, gx = sun.at.x, gz = sun.at.z, gnd = Math.max(world.ground(gx, gz), world.water ?? -1e9), was = beat;
        beat += dt * (5 + 24 * u * u);
        titan.sunSize = 1 + (BOMB.swell - 1) * Math.pow(u, 1.6) + 0.08 * u * Math.sin(beat);
        // (it lies a moment in the hollow it dug, then rolls out of it after you: turning only so fast, so it can be
        // stepped aside from; burning the ground it rolls over, breaking what it rolls into, and striking you once if it reaches you)
        const going = Math.min(1, Math.max(0, (sun.t - ROLL.waits) / ROLL.gains)), rad = R * titan.sunSize;
        if (going > 0) {
          const tx = f.x - gx, tz = f.z - gz, td = Math.hypot(tx, tz) || 1;
          if (!roll.aimed) { roll.aimed = true; roll.dx = tx / td; roll.dz = tz / td; }
          const want = Math.atan2(tx, tz), has = Math.atan2(roll.dx, roll.dz); let da = want - has; da = Math.atan2(Math.sin(da), Math.cos(da));
          const na = has + Math.max(-ROLL.turn * dt, Math.min(ROLL.turn * dt, da)); roll.dx = Math.sin(na); roll.dz = Math.cos(na);
          const step = ROLL.speed * going * going * (3 - 2 * going) * dt, nx = gx + roll.dx * step, nz = gz + roll.dz * step;
          if (!world.edge || Math.hypot(nx - (world.home?.[0] ?? 0), nz - (world.home?.[1] ?? 0)) < world.edge - rad - 1) { sun.at.x = nx; sun.at.z = nz; roll.went += step; }
          if (!roll.hit && Math.hypot(f.x - sun.at.x, f.z - sun.at.z) < rad + 0.9 && f.y - gnd < 2 * rad) { roll.hit = true; strike(ROLL.harm, sun.at.x - roll.dx, sun.at.z - roll.dz, 12, 7, 'throw'); }
          if (Math.floor(roll.went / ROLL.every) !== Math.floor((roll.went - step) / ROLL.every)) {
            const bx = sun.at.x, bz = sun.at.z, bg = world.ground(bx, bz);
            if (bg >= (world.water ?? -1e9)) { fire?.scorch?.(bx, bz, rad * 1.2); fire?.ignite?.(bx - roll.dx * rad, bz - roll.dz * rad, 3 + 2 * Math.random(), 1); }
            sv.set(bx + roll.dx * rad, bg + rad, bz + roll.dz * rad); if (ruin?.touches?.(sv, rad * 1.1)) { ruin.blast(sv, rad * 1.6, 2.4); shake = Math.max(shake, 1.2); }
            if (fire?.kindle) for (let i = 1; i < world.trees.length; i++) { const tr = world.trees[i]; if (tr && tr.burnt < 0.9 && Math.hypot(tr.x - bx, tr.z - bz) < rad + 2.5) fire.kindle(tr); }
            for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, r0 = rad * Math.random(); fx.spawn({ kind: i < 6 ? 0 : 2, x: bx - roll.dx * rad * 0.6 + Math.cos(a) * r0, y: bg + 0.5 + Math.random(), z: bz - roll.dz * rad * 0.6 + Math.sin(a) * r0, vx: -roll.dx * 3 + Math.cos(a) * 2, vy: 2 + 5 * Math.random(), vz: -roll.dz * 3 + Math.sin(a) * 2, life: i < 6 ? 0.5 + 0.5 * Math.random() : 2 + 2 * Math.random(), size: i < 6 ? [1.6, 0.4] : [2.2, 7], drag: 1.3, ...(i < 6 ? {} : { colour: [0.22, 0.18, 0.15], alpha: 0.4 }) }); }
          }
          shake = Math.max(shake, 0.7 * going * Math.max(0, 1 - Math.hypot(f.x - sun.at.x, f.z - sun.at.z) / 40));
        }
        // (in its hollow at first; on the ground, whole, once it rolls)
        sun.at.y += (Math.max(world.ground(sun.at.x, sun.at.z), world.water ?? -1e9) + (0.62 + 0.33 * going) * rad - sun.at.y) * Math.min(1, dt * 8);
        shake = Math.max(shake, 1.1 * u * u * Math.max(0, 1 - Math.hypot(f.x - gx, f.z - gz) / (BOMB.reach * titan.tall)));
        // (each beat a blink of light off it, and a ring of fire over the ground where its heart will reach)
        if (Math.floor(beat / 6.283) !== Math.floor(was / 6.283)) {
          fx.spawn({ kind: 6, x: gx, y: sun.at.y, z: gz, life: 0.16, size: [6 + 10 * u, 16 + 40 * u], colour: [1, 0.85, 0.55], alpha: 0.5 + 0.6 * u });
          const hr = BOMB.heart * titan.tall;
          for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + beat, x = gx + Math.cos(a) * hr, z = gz + Math.sin(a) * hr, y = world.ground(x, z); if (y >= (world.water ?? -1e9)) fx.spawn({ kind: 0, x, y: y + 0.4, z, vx: 0, vy: 2 + 3 * u, vz: 0, life: 0.3 + 0.2 * Math.random(), size: [0.9 + 0.8 * u, 0.2], drag: 1 }); }
        }
        drawn2 += dt * (16 + 110 * u);
        for (; drawn2 >= 1; drawn2 -= 1) { const a = Math.random() * 6.283, el = Math.random() * 1.2, r = (0.5 + 0.9 * Math.random()) * titan.tall, c = Math.cos(el), x = gx + Math.cos(a) * c * r, y = sun.at.y + Math.sin(el) * r, z = gz + Math.sin(a) * c * r, sp = 26 + 20 * Math.random(); fx.spawn({ kind: 1, x, y, z, vx: ((gx - x) / r) * sp, vy: ((sun.at.y - y) / r) * sp, vz: ((gz - z) / r) * sp, life: (r / sp) * 0.9, size: [0.2, 0.05], colour: [1, 0.75, 0.35], grav: 0, drag: 0 }); }
        if (sun.t >= THROWS.lies) { boom(); sun.mode = 'back'; sun.t = 0; sun.a.copy(sun.at); sun.T = THROWS.back; sun.arc = 0.3; sun.s0 = 0.25; titan.sunSize = 0.25; }
      } else if (sun.mode === 'back') {
        sun.t += dt;
        const u = Math.min(1, sun.t / sun.T), e = u * u * (3 - 2 * u);
        if (sun.grow) sun.a.copy(titan.perch);
        sun.at.lerpVectors(sun.a, titan.perch, e); sun.at.y += Math.sin(Math.PI * e) * sun.arc * titan.tall;
        titan.sunSize = sun.s0 + (1 - sun.s0) * e;
        if (u >= 1) { sun.mode = 'on'; titan.sunSize = 1; sun.grow = false; }
      } else if (sun.mode === 'met') {
        // (one again between his hands: it stays there a moment, growing, then goes home)
        sun.t += dt;
        const cl = blow ? moves.clapped(blow.id) : null, u = Math.min(1, sun.t / sun.stays);
        titan.sunSize = 0.12 + 0.5 * u * (2 - u);
        if (cl && state === 'clap') over(cl, sun.at);
        if (u >= 1 && !(state === 'clap' && chainNext() === 'throw')) { sun.mode = 'back'; sun.t = 0; sun.a.copy(sun.at); sun.T = sun.backT; sun.arc = sun.arcB; sun.s0 = titan.sunSize; }
      }
      if (wave.on) blast(dt, f);
      surge += ((state === 'clap' && !landed ? drained : 0) - surge) * Math.min(1, dt * 7);
      dark += ((sun.mode === 'on' || sun.mode === 'held' ? 0 : 1) - dark) * Math.min(1, dt * 4); titan.hot = 1 - 0.7 * dark + CLAPS.hot * surge;
      { const palms = state === 'clap' && !landed, used = sun.mode !== 'on' || palms, p = palms ? between(cw) : sun.mode === 'on' ? titan.perch : sun.at; voice.on = used; if (used) { voice.x = p.x; voice.y = p.y; voice.z = p.z; voice.k = palms ? 0.5 + 0.5 * drained : Math.min(1, 0.4 + 0.32 * Math.max(0, titan.sunSize - 0.2)); voice.dark = titan.eclipse ? 1 : 0; } }
      if (hud.you <= 0 || hud.boss <= 0) { if (state !== 'walk') { state = 'walk'; trial.held = false; titan.watch = true; if (sun.mode === 'held') sun.mode = 'on'; novaOff(); if (sun.mode === 'on') titan.sunSize = 1; drained = 0; } running = false; runDue = false; chain = null; trial.rush = 1; moves.gait.pick = pick0; carry = 0; wait = 2.5; trial.near = null; off2 = 0; far2 = 0; if (hud.boss <= 0) end(dt); else if (ended >= 0) unend(); return; }
      if (ended >= 0) unend();
      const T0 = moves.throw;
      if (T0 && !moves.has(T0.id) && !throwAsked) { throwAsked = true; moves.ensure(T0.id).catch((e) => console.warn('titan throw:', e?.message ?? e)); }
      const R0 = moves.run;
      if (R0 && !moves.has(R0.id) && !runAsked) { runAsked = true; moves.ensure(R0.id).catch((e) => console.warn('titan run:', e?.message ?? e)); }
      const N0 = moves.nova;
      if (N0 && !moves.has(N0.id) && !novaAsked) { novaAsked = true; moves.ensure(N0.id).catch((e) => console.warn('titan nova:', e?.message ?? e)); }
      // (his last: once, when so little of his life is left; again when his life is whole again)
      full = Math.max(full, hud.boss); if (hud.boss >= full) novaDone = false;
      const S2 = moves.swipeR;
      if (S2 && !moves.has(S2.id) && !swipeRAsked) { swipeRAsked = true; moves.ensure(S2.id).catch((e) => console.warn('titan swipe (right):', e?.message ?? e)); }
      const C0 = moves.clap;
      if (C0 && !moves.has(C0.id) && !clapAsked) { clapAsked = true; moves.ensure(C0.id).catch((e) => console.warn('titan clap:', e?.message ?? e)); }
      const P0 = moves.plant;
      if (crack && P0 && !moves.has(P0.id) && !plantAsked) { plantAsked = true; moves.ensure(P0.id).catch((e) => console.warn('titan plant:', e?.message ?? e)); }
      if (!moves.has(s.id)) { if (asked !== s.id) { asked = s.id; moves.ensure(s.id).catch((e) => console.warn('titan blow:', e?.message ?? e)); } return; }
      const L = moves.lands(s.id), k = titan.body.scale.x;
      // (a blow begun out of another: his turn to you is eased in, not set off at once)
      if (blow?.follows && state !== 'walk' && state !== 'rest') { blow.for = (blow.for ?? 0) + dt; titan.turn = COMBOS.turns * smooth(blow.for / COMBOS.eases); }
      if (state === 'walk') {
        // (he comes on until you are where his fist will land: he begins to stop that much sooner as he takes to stop;
        // and he faces a little aside, so that it is his fist that is on you, not his chest)
        chain = null;
        reach = Math.max(0.1 * titan.tall, Math.hypot(L.x, L.z) * k);
        trial.near = reach + 0.5 * moves.gait.speed * moves.gait.speed * moves.gait.pick / Math.max(moves.gait.cruise, moves.gait.speed, 0.1);
        wait -= dt;
        // (at rest he stands where he is and only turns to you; an attack asked for is still done)
        if (!active && !running) { trial.held = true; const w = trial.stride; if (moves.has(w.idle) && moves.has(w.walk)) moves.stride(w.idle, w.walk); moves.gait.want = 0; titan.watch = true; titan.turn = AIM; } else if (trial.held) trial.held = false;
        const far = Math.hypot(f.x - titan.at.x, f.z - titan.at.z);
        titan.aside = asideAt(L, k, far);
        const to = Math.atan2(f.x - titan.at.x, f.z - titan.at.z) + titan.aside, off = Math.abs(Math.atan2(Math.sin(to - titan.at.yaw), Math.cos(to - titan.at.yaw)));
        if (active) titan.turn = Math.max(titan.turn, TEMPO.turn * tempo);
        // (little of his life is left: he holds his sun up to the sky, and crushes it)
        if (N0 && moves.has(N0.id) && sun.mode === 'on' && !wave.on && (again === 'nova' || (active && !again && !novaDone && hud.boss <= NOVAS.at * full))) {
          again = null; novaDone = true;
          state = 'nova'; landed = false; stage = ''; blow = { id: N0.id, rate: NOVAS.rate, lands: null }; sun.mode = 'nova';
          trial.held = true; titan.aside = 0; titan.turn = AIM; titan.watch = true; moves.play(N0.id, NOVAS.rate);
          return;
        }
        // (how long you have stood where each of his great moves answers. One that is due comes before his run, and
        // ends it: running after someone who keeps away, he did none of them. 4 December)
        far2 = far > THROWS.from * titan.tall ? far2 + dt : 0;
        off3 = far > reach + CLAPS.beyond && far < CLAPS.far * titan.tall ? off3 + dt : 0;
        off2 = far > reach + CRACKS.beyond && far < CRACKS.far * titan.tall ? off2 + dt : 0;
        const great = active && !again && ((sun.mode === 'on' && T0 && moves.has(T0.id) && throwWait <= 0 && greatWait <= 0 && far2 >= THROWS.after) || (sun.mode === 'on' && C0 && moves.has(C0.id) && !wave.on && clapWait <= 0 && greatWait <= 0 && off3 >= CLAPS.after) || (crack && P0 && moves.has(P0.id) && !crack.lit && crackWait <= 0 && greatWait <= 0 && off2 >= CRACKS.after));
        if (great && (running || runDue)) { running = false; runDue = false; trial.rush = 1; moves.gait.pick = pick0; runWait = RUNS.every / tempo; carry = 0; }
        // (you keep far off: he breaks into a run, and swipes as he arrives without stopping)
        far3 = far > RUNS.from * titan.tall ? far3 + dt : 0;
        if (!running && !runDue && R0 && moves.has(R0.id) && (again === 'run' || (active && !again && !great && runWait <= 0 && far3 >= RUNS.after))) { again = null; runDue = true; far3 = 0; }
        // (he turns to face you first, where he stands; then he goes)
        if (runDue) {
          if (far < reach + 4) runDue = false;
          else if (off < RUNS.faces) { runDue = false; running = true; ranFor = 0; }
          else { trial.held = true; const w = trial.stride; if (moves.has(w.idle) && moves.has(w.walk)) moves.stride(w.idle, w.walk); moves.gait.want = 0; titan.watch = true; titan.turn = RUNS.swings; return; }
        }
        if (running) {
          ranFor += dt; trial.held = false; trial.rush = RUNS.times; moves.gait.pick = RUNS.pick; titan.turn = RUNS.turn; titan.watch = true;
          const w = trial.stride; if (moves.has(w.idle) && moves.has(w.walk)) moves.stride(w.idle, w.walk);
          moves.gait.want = trial.speed * (hurry > 0 ? CRACKS.haste : 1) * RUNS.times;
          // (how far he will still come before his fist lands, going as he is)
          const v = moves.gait.speed, T = L.t / RUNS.rate;
          carry = v; carryFor = T + RUNS.stops;
          let D = 0; for (let i = 0; i < 24; i++) D += carried(((i + 0.5) / 24) * T) * (T / 24);
          if (moves.gait.running > 0.5 && far < reach + D && off < 0.6) {
            running = false; trial.rush = 1; moves.gait.pick = pick0; runWait = RUNS.every / tempo; carryT = 0;
            state = 'blow'; landed = false; blow = { id: s.id, rate: RUNS.rate, lands: L, ran: true };
            trial.held = true; moves.play(s.id, blow.rate); titan.turn = RUNS.turn;
            return;
          }
          carry = 0;
          if (ranFor > RUNS.most || far < reach || off > RUNS.loses) { running = false; trial.rush = 1; moves.gait.pick = pick0; runWait = RUNS.every / tempo; }
          return;
        }
        // (you are far off: he takes his sun in his hands and throws it at you)
        if (T0 && moves.has(T0.id) && sun.mode === 'on' && (again === 'throw' || (active && !again && throwWait <= 0 && greatWait <= 0 && far2 >= THROWS.after))) {
          again = null;
          state = 'throw'; blow = { id: T0.id, rate: THROWS.rate * grand(), lands: null }; sun.mode = 'held';
          trial.held = true; titan.aside = 0; titan.turn = AIM; titan.watch = true; moves.play(T0.id, blow.rate); throwWait = THROWS.every / tempo; greatWait = gap(); far2 = 0;
          return;
        }
        // (you keep a little way off, before him: he draws his sun down into his hands and claps them at you)
        if (C0 && moves.has(C0.id) && sun.mode === 'on' && !wave.on && (again === 'clap' || (active && !again && clapWait <= 0 && greatWait <= 0 && off3 >= CLAPS.after))) {
          opens('clap', again === 'clap' && !forced); again = null;
          state = 'clap'; landed = false; drained = 0; blow = { id: C0.id, rate: CLAPS.rate * grand(), lands: null };
          trial.held = true; titan.aside = 0; titan.turn = AIM; titan.watch = true; moves.play(C0.id, blow.rate); clapWait = CLAPS.every / tempo; greatWait = gap(); off3 = 0; crackWait = Math.max(crackWait, 4);
          return;
        }
        // (you have kept out of his reach a while: he stops and drives his fist into the ground)
        if (crack && P0 && moves.has(P0.id) && !crack.lit && (again === 'crack' || (active && !again && crackWait <= 0 && greatWait <= 0 && off2 >= CRACKS.after))) {
          opens('crack', again === 'crack' && !forced); again = null;
          const P = moves.lands(P0.id);
          state = 'plant'; landed = false; mark.set = false; plantT = 0; blow = { id: P0.id, rate: grand(), lands: P };
          trial.held = true; titan.aside = -Math.atan2(P.x, P.z); titan.turn = AIM; moves.play(P0.id, blow.rate, P); off2 = 0; crackWait = CRACKS.every / tempo; greatWait = gap();
          return;
        }
        if (again === 'swipe' || (active && !again && wait <= 0 && far < reach + 4 && moves.gait.speed < 0.6 && off < 0.45)) {
          opens('swipe', again === 'swipe' && !forced); again = null;
          state = 'blow'; landed = false; blow = { id: s.id, rate: Math.min(RATE.most, rateOf(s.id) * TEMPO.blow * tempo), quick: TEMPO.blow * tempo, lands: L };
          trial.held = true; moves.play(s.id, blow.rate); titan.turn = AIM;
        }
      } else if (state === 'blow') {
        const now = moves.now;
        if (!now || now.id !== blow.id) { state = 'walk'; trial.held = false; return; }
        if (!blow.ran) moves.rate = blow.rate = Math.min(RATE.most, rateOf(blow.id) * (blow.quick ?? 1));
        else if (carry > 0) {
          // (thrown at a run: he comes on as he swings, his feet ploughing the ground, and has stopped a moment after it lands)
          carryT += dt;
          const v = carried(carryT);
          if (titan.watch) titan.aside = asideAt(blow.lands, k, Math.hypot(f.x - titan.at.x, f.z - titan.at.z));
          titan.at.x += Math.sin(titan.at.yaw) * v * dt; titan.at.z += Math.cos(titan.at.yaw) * v * dt;
          if (v > 1.5) for (const name of ['foot_l', 'foot_r']) {
            const b = titan.bones[name]; if (!b) continue;
            b.getWorldPosition(fv);
            const g = world.ground(fv.x, fv.z);
            if (g >= (world.water ?? -1e9)) fx.spawn({ kind: 2, x: fv.x + 3 * (Math.random() - 0.5), y: g + 0.6, z: fv.z + 3 * (Math.random() - 0.5), vx: Math.sin(titan.at.yaw) * v * 0.5 + 3 * (Math.random() - 0.5), vy: 2 + 3 * Math.random(), vz: Math.cos(titan.at.yaw) * v * 0.5 + 3 * (Math.random() - 0.5), life: 1.2 + Math.random(), size: [1.8, 5.5], colour: [0.56, 0.47, 0.38], alpha: 0.4, drag: 1.4 });
          }
          if (v <= 0) carry = 0;
        }
        // (he turns to you as he raises it, and stops a moment before it falls: where you were then is where it lands)
        titan.watch = now.time < blow.lands.t - LOCK * blow.rate;
        if (!landed && now.time >= blow.lands.t) { landed = true; land(); }
        if (landed && now.time >= blow.lands.t + COMBOS.cut.swipe && handOver(f)) return;
        if (now.done) { state = 'rest'; rest = rests(REST / (TEMPO.rest * tempo)); const w = trial.stride; moves.stride(w.idle, w.walk); moves.gait.want = 0; }
      } else if (state === 'plant') {
        const now = moves.now;
        if (!now || now.id !== blow.id) { state = 'walk'; trial.held = false; return; }
        // His own move, played as it was made: his fist raised while he turns to you; once the blow begins, where you
        // are is where it will run: no turning after.
        const t0 = blow.lands.lock ?? blow.lands.t * 0.8;
        plantT = now.time;
        titan.watch = plantT < t0;
        if (plantT >= t0 && !mark.set) { mark.set = true; mark.x = f.x; mark.z = f.z; }
        if (!landed && plantT >= blow.lands.t) {
          landed = true; shake = 1.6;
          const [x, z] = out(blow.lands.x - (blow.lands.rx ?? 0), blow.lands.z - (blow.lands.rz ?? 0)), tx = (mark.set ? mark.x : f.x) - x, tz = (mark.set ? mark.z : f.z) - z, d = Math.hypot(tx, tz) || 1;
          crack.begin(x, z, tx / d, tz / d, CRACKS.runs * titan.tall, CRACKS.high * titan.tall);
          heard?.('sunRift', { x, y: world.ground(x, z), z });
          // (dust thrown out all round his fist)
          for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, r = 0.08 * titan.tall; fx.spawn({ kind: 2, x: x + Math.cos(a) * r, y: world.ground(x, z) + 0.6, z: z + Math.sin(a) * r, vx: Math.cos(a) * 15, vy: 2.5 + 2 * Math.random(), vz: Math.sin(a) * 15, life: 1.3 + 0.8 * Math.random(), size: [2.2, 6.5], colour: [0.62, 0.52, 0.42], alpha: 0.42, drag: 1.6 }); }
          // (no sparks from it: seen from far off against the sky they drew dark streaks)
        }
        if (landed && plantT >= blow.lands.t + COMBOS.cut.crack && handOver(f)) return;
        if (now.done) { state = 'rest'; rest = rests(0.4); hurry = CRACKS.hurry; const w = trial.stride; moves.stride(w.idle, w.walk); moves.gait.want = 0; }
      } else if (state === 'throw') {
        const now = moves.now, th = moves.thrown(blow.id);
        if (!now || now.id !== blow.id || !th) { state = 'walk'; trial.held = false; if (sun.mode === 'held') sun.mode = 'on'; return; }
        // (he turns to you until it is over him; where you are as it leaves his hands is where it falls)
        titan.watch = now.time < th.release - 0.15;
        if (sun.mode === 'held' && now.time >= th.release) { letGo(th); fly(dt); }
        if (now.done) { if (sun.mode === 'held') sun.mode = 'on'; state = 'rest'; rest = rests(0.3); const w = trial.stride; moves.stride(w.idle, w.walk); moves.gait.want = 0; }
      } else if (state === 'clap') {
        const now = moves.now, cl = moves.clapped(blow.id);
        if (!now || now.id !== blow.id || !cl) { state = 'walk'; trial.held = false; drained = 0; if (sun.mode === 'on') titan.sunSize = 1; return; }
        // (he turns to you while it comes down into his hands and while he flings them wide; not once they start in)
        titan.watch = now.time < cl.hit - CLAPS.lock * blow.rate;
        if (!landed) {
          drained = smooth((now.time - cl.drain[0]) / (cl.drain[1] - cl.drain[0]));
          titan.sunSize = 1 - drained;
          if (!blow.told && drained > 0) { blow.told = true; heard?.('sunDraw', { T: (cl.hit - now.time) / blow.rate }); }
          if (now.time >= cl.hit) { landed = true; clap(cl); }
        }
        if (landed && sun.mode === 'met' && sun.t >= sun.stays && handOver(f)) return;
        if (now.done) { state = 'rest'; rest = rests(0.3); drained = 0; const w = trial.stride; moves.stride(w.idle, w.walk); moves.gait.want = 0; }
      } else if (state === 'nova') {
        const now = moves.now, nv = moves.novaOf(blow.id);
        if (!now || now.id !== blow.id || !nv) { novaOff(); state = 'walk'; trial.held = false; return; }
        // (he turns to you while it is over him; not once he brings it down)
        titan.watch = now.time < nv.down[0];
        { const want = stage === 'black' ? NOVAS.slow : NOVAS.rate; if (blow.rate !== want) { blow.rate = want; moves.rate = want; } }
        if (!landed) {
          // (he leaves the ground as his arms go out: a little, at once; then slowly, for as long as it lasts)
          const sr = Math.max(0, now.time - nv.raise[0]) / blow.rate; climb += RISES.slow * titan.tall * dt * smooth(sr / 0.8);
          titan.risen = smooth(sr / 0.9); titan.lift = RISES.quick * titan.tall * (1 - Math.exp(-sr / RISES.in)) + climb; hung = 0; fell = 0;
          if (now.time >= nv.down[1]) drawIn(dt, f, now.time, nv);
          if (now.time >= nv.burst + 0.04) { landed = true; burst(); }
        } else if (titan.lift > 0) {
          // (it has gone off: he hangs a moment, spent, and falls)
          hung += dt; titan.risen = 1 - smooth((hung - 0.1) / 0.7);
          if (hung > RISES.hangs) { fell += RISES.falls * dt; titan.lift = Math.max(0, titan.lift - fell * dt); if (titan.lift <= 0) comeDown(f); }
        }
        if (now.done) { state = 'rest'; rest = NOVAS.rest; const w = trial.stride; moves.stride(w.idle, w.walk); moves.gait.want = 0; }
      } else if (state === 'rest') {
        titan.watch = false; moves.gait.want = 0;
        rest -= dt;
        // (without his sun he comes on all the same: dark, he walks, runs, swipes and cracks the ground; only what is
        // done with his sun waits for it. 4 December: he stood where he was until it was his again, for seconds)
        if (rest <= 0) { state = 'walk'; trial.held = false; titan.watch = true; wait = EVERY / (TEMPO.rest * tempo); }
      }
    },
  };
}

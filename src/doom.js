// Doom: one word, said as if it were nothing, and then the end of the meadow.
//
// Whoever casts it says it: "Doom." Nothing happens. The other wizard stops what he is doing and asks what that is
// supposed to mean. Then the day goes to blood in one instant, a hole opens in the sky, and everything goes up into
// it: the grass leans to it, the leaves come off the trees, the buildings come apart and go up stone by stone, the
// trees after them, the ground in pieces, the other wizard, and last whoever said it. There is no letting go of it
// and no stopping it. When they have gone into it there is nothing; and then the meadow is as it was.
//
// The eye is taken for it (`view`, as for Zenith): behind whoever cast it, with the other wizard beyond them and
// the hole over both, and then after them into it.
//
// What is seen of the hole itself is the page's (page.js `hole`: the black of it, the light bent round it, the thin
// ring at its edge) and the sky's (world.js `doom`: the day gone red, the sky wound in about it). What it takes of
// the buildings is ruin.js `moon`, with nothing kept.
import * as THREE from 'three';

/** How long after the word before the other wizard answers (s), and how long his answer stands before it happens. */
const SAY = 1.4, ASK = 6.6;
/** Before the word, the other wizard's two spells: how long that takes (s), and when in it he casts each. */
const PRE = 2.9, FIRE_AT = 0.15, FREEZE_AT = 1.3;
/** In the answer: when what was made at the staff is let go (s), and when it is in its place in the sky. */
const RISE0 = 1.6, RISE1 = 4.4;
/** The instant it opens: how long each of its frames is (s), and which way round each is inked (0: the day, gone red). */
// (?doomfr=12 in the address holds each frame of it twelve times as long, for looking at them)
const FR = (1 / 24) * (Number(new URLSearchParams(location.search).get('doomfr')) || 1), BEATS = [-1, 1, 2, 2, 0];   // (2: the frame of its negative)
/** The hole: how far off it opens and how high (m), how big it opens and how big it gets (m), and how long it takes to open (s). */
const FAR = 64, HIGH = 46, R0 = 3.6, R1 = 7, R2 = 17, OPEN = 0.9;
/** How long it pulls before it has its full strength (s); when the other wizard loses his footing, and whoever cast it (s after it opens). */
const FULL = 7.5, HIS = 6.6, MINE = 11.8, SLIDE = 1.15, HIS_SLIDE = 5.0;
/** When, after it opens, the other wizard shouts the word (s): well apart, each a little sooner after the last. */
const SHOUTS = [2.6, 3.85, 4.9, 5.75];
/** How long the whole question takes him to scream (s): for so long he shouts nothing else. */
const PHRASE = 3.3;
/** After they are in: how long there is nothing (s), and how long the meadow takes to be seen again. */
const NOTHING = 1.3;
/** Then a hole opens in the dark, below, and they fall back into the meadow: from how high (m), and for how long (s). */
const FALL_H = 120, FALL_T = 3.4;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const out3 = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const UP = V(0, 1, 0);
/** The eye cuts in close to the other wizard while he shouts at it (?doomcuts=0: it does not). */
const CUTS = new URLSearchParams(location.search).get('doomcuts') !== '0';

/**
 * `rival`: the other wizard (wizard.js), if there is one; `quality()`: how much of it this machine is given (0 to 1);
 * `heard(what, o)`: its sounds.
 */
export function createDoom({ air, world, fx, ruin, rival = null, own = null, heard = null, quality = () => 1 }) {
  const U = air.uniforms, rnd = fx.rnd;
  const say = (what, o) => heard?.(what, o);
  const C = V(), G = V(), P0 = V(), f = V(0, 0, 1), L = V(1, 0, 0), dir = V(), tA = V(), tB = V(), eyeW = V(), tgtW = V();
  const pull = { x: 0, y: 0, z: 0, pull: 0, swirl: 0.3, kill: 1, range: 900 };
  /** Where the eye is taken to: `k` how far (0 not at all), from `eye`, looking at `target`. */
  const view = { k: 0, eye: V(), target: V() };
  /** What is said, and over whose head: `k` how plainly it stands (0 not at all). */
  const lines = { me: { text: '', k: 0, at: V(), mid: false, loud: 0, punch: 0 }, rival: { text: '', k: 0, at: V(), mid: false, loud: 0, punch: 0 } };
  /** The hole as it is painted (page.js `holeLook`). */
  const look = { on: 0, glint: 0, burst: 0, boil: 0, tilt: 0.17, long: 3, points: 0, wind: 0, spin: 0, blot: 0, wide: 0, dabs: 1, negative: 0 };
  // what is made at the staff's head, before it is the hole: where it is (and where the staff's head is, and where it was let go from)
  const M = V(), H = V(), H0 = V();
  /** The light it throws on whoever stands by it, while it is in the hand: for the meadow's lamp (spells.js). */
  const light = { x: 0, y: -999, z: 0, r: 9, c: [3.0, 0.22, 0.55], power: 0 };
  let crackle = 0, mote = 0, raise = 0, flick = 0, flung = false, since = 0, until = 0, crashIn = 0, yellIn = 0, yells = 0, hold = 0, hisKick = 0;
  // (what the other wizard says, in its order: each once)
  let spoke = 0;
  const speak = (n, text, loud, lasts) => { if (spoke >= n) return; spoke = n; lines.rival.text = text; lines.rival.loud = loud; since = clock; until = clock + lasts; say('doomLine', { n, x: his.p.x, y: his.p.y, z: his.p.z }); };

  // whoever is carried off: where they are, how fast, how far they have turned over, and whether they have gone in
  const mine = { on: false, t: 0, p: V(), v: 0, turn: 0, roll: 0, gone: false, slide: SLIDE }, his = { on: false, t: 0, p: V(), v: 0, turn: 0, roll: 0, gone: false, yaw: 0, there: false, slide: HIS_SLIDE };
  const shockAt = V();
  // the fall back: where the other wizard stood (he comes down there), how far through his fall he is, and who has landed
  const home = V(), drop = { his: false, t: 0, landed: false, mine: false, cried: false };
  let iris = 0, cried = false, soared = false;
  // the other wizard's showing off, before the word: his little bolt of fire, his puff of frost, and how he holds his staff for each
  const bolt = { on: false, p: V(), v: V(), t: 0 }, gem = V();
  // the close shots of him: which the eye is in (0: the wide one), how far gone he is (0 to 1), which way he is turned, his flinches
  let shot = 0, shotWas = 0, snap = false, tweak = 0, hisYaw = 0, hisStruck = 0, flinchIn = 0, atHole = false;
  let fired = false, froze = false, frostFor = 0, hisPour = false, hisColour = '#58d8ff';
  const shout = (text, loud, lasts) => { lines.rival.text = text; lines.rival.loud = loud; since = clock; until = clock + lasts; lines.rival.punch = 1; };
  let who = null, phase = 'idle', t = 0, to = 0, beat = -1, ink = 0, pace = 1, k = 0, Rh = 0, spin = 0, s = 0, shake = 0, fov = 0, blur = 0, black = 0, shockR = 0, shockP = 0, wantView = 0, stage = 0, yaw0 = 0, yawTo = 0;
  let digs = 0, digIn = 0, tick = 0, wants = false, asked = false, heat = 0, plunge = 0, rimK = 0, goneFor = 0, sky = 0, lit = 0, clock = 0;
  const LEAF = [[0.3, 0.62, 0.12], [0.45, 0.72, 0.16], [0.24, 0.5, 0.1], [0.7, 0.25, 0.1]], pick = (list) => list[Math.floor(Math.random() * list.length)];

  /** The world is let go of: the day, the grass, the air, whoever was held. (Not what was taken: the meadow is put back for that.) */
  function loose() {
    world.doom?.(0); k = 0; rimK = 0; sky = 0; lit = 0; look.on = 0; look.glint = 0; look.burst = 0; look.points = 0; look.wind = 0; look.blot = 0; look.wide = 0; look.dabs = 1; look.negative = 0; crackle = 0; mote = 0; raise = 0; flick = 0; light.power = 0; until = 0;
    U.uPush.value[3].w = 0;
    if (fx.attract === pull) fx.attract = null;
    if (who && who.aloft != null) { who.aloft = null; who.feet.y = world.ground(who.feet.x, who.feet.z); who.vel.y = 0; who.grounded = true; }
    if (rival && his.there) { rival.body.visible = true; rival.drive({ lean: [0, 0] }); }
    his.on = false; his.gone = false; his.there = false; mine.on = false; mine.gone = false;
    lines.me.k = 0; lines.rival.k = 0;
    shake = 0; fov = 0; blur = 0; shockP = 0; ink = 0; pace = 1; view.k = 0; wantView = 0; s = 0; Rh = 0; heat = 0; plunge = 0;
  }

  /** Someone loses their footing and goes: slid over the ground toward it first, then up and into it, turning over. */
  function carry(o, dt, from) {
    o.t += dt;
    if (o.t < o.slide) {
      // (their feet go from under them a little at a time: they are leant back against it, and it wins)
      const a = (o.t / o.slide) ** 2; o.v = 4.5 * a;
      o.p.x += f.x * o.v * dt; o.p.z += f.z * o.v * dt; o.p.y = Math.max(world.ground(o.p.x, o.p.z), world.water ?? -99);
      o.turn = -0.5 * sstep(0, o.slide, o.t) + 0.06 * Math.sin(o.t * 31) * a;
      if (Math.random() < dt * 40) fx.spawn({ kind: 2, x: o.p.x + rnd(0.3), y: o.p.y + 0.1, z: o.p.z + rnd(0.3), vx: -f.x * 2 + rnd(1), vy: 0.6 + Math.random(), vz: -f.z * 2 + rnd(1), life: 0.7 + 0.5 * Math.random(), size: [0.3, 1.1], colour: [0.5, 0.2, 0.16], alpha: 0.5, drag: 1.5 });
      return;
    }
    const u = o.t - o.slide;
    tA.copy(C).sub(o.p); const far = tA.length() || 1;
    o.v = 3 + 30 * u * u;
    // (up first, as a thing plucked: then straight at it)
    tA.multiplyScalar(1 / far); tA.y += 0.9 * Math.max(0, 1 - u * 1.6); tA.normalize();
    o.p.addScaledVector(tA, Math.min(far, o.v * dt));
    o.turn -= dt * (2.5 + 7 * Math.min(1, u)); o.roll += dt * 1.7 * Math.min(1, u);
    if (far < Math.max(2, Rh * 0.75) && !o.gone) { o.gone = true; say('doomTake', { x: o.p.x, y: o.p.y, z: o.p.z, whose: from }); }
  }

  // (is the other wizard near enough to be part of it)
  const his0 = (walker) => Boolean(rival) && rival.body.visible && Math.hypot(rival.body.position.x - walker.feet.x, rival.body.position.z - walker.feet.z) < 40 && Math.hypot(rival.body.position.x - walker.feet.x, rival.body.position.z - walker.feet.z) > 1.5;

  const api = {
    get phase() { return phase; }, get busy() { return phase !== 'idle'; },
    /** They neither walk, turn, change spell nor open the book: from the word until the meadow is back. */
    get locked() { return phase === 'pre' || phase === 'say' || phase === 'ask' || phase === 'pull' || phase === 'in' || phase === 'fall'; },
    /** The other wizard is Doom's to move, not his own rehearsal's. */
    get takes() { return (his.there || drop.his) && phase !== 'idle'; },
    /** Whoever cast it, once they are carried off: where their figure is ({ x, y, z }); else null. */
    get body() { return mine.on && !mine.gone ? mine.p : null; }, get bodyGone() { return mine.gone; },
    /** How far their figure is tipped (forward, to its left), for wizard.js `drive`. */
    get lean() { return mine.on ? [mine.turn, 0.35 * Math.sin(mine.roll)] : phase === 'fall' && !drop.mine ? [0.3 * Math.sin(t * 3.1), 0.22 * Math.cos(t * 2.3)] : [0, 0]; },
    get pace() { return pace; }, get fov() { return fov; }, get shake() { return shake; }, get ink() { return ink; },
    /** How red the whole view is (the page's `doom`), and how black (all of it, at the last). */
    get dark() { return lit; }, get black() { return black; },
    /** The hole in the dark, below: how big it is on the view (in hundredths of its height; 0: there is none). */
    get iris() { return iris; },
    get centre() { return phase === 'say' || phase === 'ask' ? M : C; }, get radius() { return Math.max(Rh, 0.03); },
    /** How far in front of it things are gone into it (m): nothing to speak of, while it is in the hand. */
    get deep() { return phase === 'pull' ? 4.5 : 0.05; },
    /** How far the staff is raised for it (the staff's `circle`), and the flick that lets it go. */
    get raise() { return raise; }, get kick() { return flick; }, light,
    /** They hold the staff out before them, calmly, while it is made at its head (the staff's `pour`). */
    get holds() { return phase === 'say' || (phase === 'ask' && t < RISE0 + 0.5); }, get power() { return Rh > 0.01 ? Math.max(0.03, Math.min(1, Rh / 2) * 0.5) : look.glint > 0 || look.burst > 0 || look.negative > 0 ? 0.03 : 0; }, get blur() { return blur; },
    /** The hole as it is painted, for the page; null while there is none of it. */
    get look() { return look.on > 0 || look.glint > 0 || look.burst > 0 || look.wind > 0 || look.negative > 0 ? look : null; },
    get shockAt() { return shockAt; }, get shockR() { return shockR; }, get shockP() { return shockP; },
    /** How full the rim of its medallion stands. */
    get heat() { return heat; },
    get strength() { return s; },
    view, lines,
    /** The meadow is to be put back now (asked once, in the dark): `took()` says it has been. */
    get wants() { return wants; }, took() { wants = false; },
    get state() { return { phase, t: +t.toFixed(2), to: +to.toFixed(2), s: +s.toFixed(2), R: +Rh.toFixed(2), k: +k.toFixed(2), black: +black.toFixed(2), view: +view.k.toFixed(2), his: his.on ? (his.gone ? 'gone' : 'going') : his.there ? 'stood' : 'none', mine: mine.on ? (mine.gone ? 'gone' : 'going') : 'stood', C: C.toArray().map((v) => +v.toFixed(1)) }; },

    /** Said. `walker`: whoever said it. */
    begin(walker) {
      if (phase !== 'idle') return false;
      who = walker; phase = his0(walker) ? 'pre' : 'say'; t = 0; to = 0; beat = -1; k = 0; Rh = 0; spin = Math.random() * 6; s = 0; digs = 0; digIn = 1.6; black = 0; wants = false; asked = false; stage = 0; plunge = 0; rimK = 0; goneFor = 0; lines.rival.mid = false; sky = 0; lit = 0; spoke = 0; clock = 0; lines.rival.loud = 0; lines.rival.k = 0; lines.rival.punch = 0; yellIn = 0; yells = 0; hold = 0; hisKick = 0; crackle = 0; mote = 0; raise = 0; flick = 0; flung = false; until = 0; light.power = 0;
      M.copy(walker.feet).setY(walker.feet.y + 2);
      P0.copy(walker.feet);
      // which way it will be: over the other wizard, if he is near; else the way they look
      his.there = Boolean(rival) && rival.body.visible && Math.hypot(rival.body.position.x - P0.x, rival.body.position.z - P0.z) < 40 && Math.hypot(rival.body.position.x - P0.x, rival.body.position.z - P0.z) > 1.5;
      if (his.there) f.set(rival.body.position.x - P0.x, 0, rival.body.position.z - P0.z).normalize(); else f.set(Math.sin(walker.yaw), 0, Math.cos(walker.yaw));
      L.set(f.z, 0, -f.x);
      G.set(P0.x + f.x * FAR, 0, P0.z + f.z * FAR); G.y = Math.max(world.ground(G.x, G.z), world.water ?? -99);
      C.set(G.x, Math.max(G.y, P0.y) + HIGH, G.z);
      yaw0 = walker.yaw; yawTo = Math.atan2(f.x, f.z);
      mine.on = false; mine.gone = false; mine.t = 0; mine.turn = 0; mine.roll = 0; his.on = false; his.gone = false; his.t = 0; his.turn = 0; his.roll = 0;
      if (his.there) { his.p.copy(rival.body.position); his.yaw = Math.atan2(P0.x - his.p.x, P0.z - his.p.z); home.copy(rival.body.position); }
      drop.his = false; drop.t = 0; drop.landed = false; drop.mine = false; drop.cried = false; iris = 0; cried = false; soared = false;
      lines.me.text = 'Doom.'; lines.rival.text = '';
      view.eye.copy(P0).addScaledVector(f, -4.4).addScaledVector(L, 2.1).setY(P0.y + 1.75); view.target.copy(P0).addScaledVector(f, 9).addScaledVector(L, 1.6).setY(P0.y + 1.35);
      shot = 0; shotWas = 0; snap = false; tweak = 0; hisStruck = 0; flinchIn = 0; atHole = false; hisYaw = rival ? rival.body.rotation.y : 0;
      fired = false; froze = false; frostFor = 0; hisPour = false; bolt.on = false; hisColour = '#58d8ff';
      if (phase === 'say') { say('doomSay'); say('doomLine', { n: 0, x: P0.x, y: P0.y, z: P0.z }); }
      return true;
    },
    /** All of it is taken back at once: the meadow has been put back, or time wound back over it. */
    clear() {
      if (phase === 'idle') return;
      // (its own putting back of the meadow, in the dark: that is not the end of it)
      if (phase === 'in' || phase === 'fall') return;
      loose(); black = 0; wants = false; phase = 'idle'; t = 0;
      // (what was on its way up is let fall where it is)
      ruin?.moonBurst?.(C, 0);
      say('doomClear');
    },

    update(dt, realDt, camera) {
      if (phase === 'idle') return;
      t += realDt; tick++; clock += realDt; look.boil = Math.floor(clock * 10);
      const q = Math.min(1, Math.max(0.3, quality()));
      // ---- first, the other wizard shows what he can do ----
      if (phase === 'pre') {
        heat = 0; lines.me.k = 0; wantView = 1; stage = 0;
        if (rival.held?.heart) rival.held.heart(gem); else gem.copy(his.p).setY(his.p.y + 1.8);
        if (!fired && t >= FIRE_AT) {
          // "Fireball!": a small one, thrown with a flourish, that falls short and goes out
          fired = true; hisKick = 1; hisColour = '#ff7a1c'; shout('Fireball!', 1, 0.95);
          bolt.on = true; bolt.t = 0; bolt.p.copy(gem); bolt.v.set((-f.x * 0.45 + L.x * 0.9) * 8.5, 2.6, (-f.z * 0.45 + L.z * 0.9) * 8.5);
          say('doomFireball', { x: gem.x, y: gem.y, z: gem.z });
        }
        if (bolt.on) {
          bolt.t += dt; bolt.v.y -= 11 * dt; bolt.p.addScaledVector(bolt.v, dt);
          for (let i = 0; i < 3; i++) fx.spawn({ kind: 0, x: bolt.p.x + rnd(0.06), y: bolt.p.y + rnd(0.06), z: bolt.p.z + rnd(0.06), vx: rnd(0.4), vy: 0.5 + Math.random(), vz: rnd(0.4), life: 0.22 + 0.2 * Math.random(), size: [0.26, 0.07], colour: [1, 1, 1], alpha: 0.9 });
          if (bolt.t > 0.5 || bolt.p.y < world.ground(bolt.p.x, bolt.p.z) + 0.25) {
            bolt.on = false;
            for (let i = 0; i < 7; i++) fx.spawn({ kind: 2, x: bolt.p.x + rnd(0.15), y: bolt.p.y + 0.1, z: bolt.p.z + rnd(0.15), vx: rnd(0.5), vy: 0.6 + 0.8 * Math.random(), vz: rnd(0.5), life: 0.9 + 0.6 * Math.random(), size: [0.2, 0.8 + 0.5 * Math.random()], colour: [0.5, 0.48, 0.46], alpha: 0.5, drag: 1.2 });
            for (let i = 0; i < 9; i++) fx.spawn({ kind: 1, x: bolt.p.x, y: bolt.p.y, z: bolt.p.z, vx: rnd(2), vy: 1 + 2 * Math.random(), vz: rnd(2), life: 0.3 + 0.3 * Math.random(), size: [0.05, 0.012], colour: [1, 0.6, 0.2], grav: -6 });
          }
        }
        if (!froze && t >= FREEZE_AT) {
          // "Freeze!": the staff held out, and a quick breath of frost from its head
          froze = true; frostFor = 0.55; hisPour = true; hisColour = '#9fe6ff'; shout('Freeze!', 1, 0.95);
          say('doomFreeze', { x: gem.x, y: gem.y, z: gem.z });
        }
        if (frostFor > 0) {
          frostFor -= dt;
          for (let i = 0; i < 4; i++) fx.spawn({ kind: 2, x: gem.x + rnd(0.08), y: gem.y + rnd(0.08), z: gem.z + rnd(0.08), vx: (-f.x * 0.4 - L.x * 0.9) * (4 + 3 * Math.random()) + rnd(1), vy: rnd(0.8), vz: (-f.z * 0.4 - L.z * 0.9) * (4 + 3 * Math.random()) + rnd(1), life: 0.5 + 0.4 * Math.random(), size: [0.16, 0.7 + 0.4 * Math.random()], colour: [0.86, 0.95, 1], alpha: 0.45, drag: 2.2 });
          if (Math.random() < 0.7) fx.spawn({ kind: 3, x: gem.x + rnd(0.1), y: gem.y + rnd(0.1), z: gem.z + rnd(0.1), vx: (-f.x * 0.4 - L.x * 0.9) * (5 + 3 * Math.random()) + rnd(1.5), vy: rnd(1), vz: (-f.z * 0.4 - L.z * 0.9) * (5 + 3 * Math.random()) + rnd(1.5), life: 0.4 + 0.3 * Math.random(), size: [0.1, 0.03], colour: [0.8, 0.95, 1] });
          if (frostFor <= 0) hisPour = false;
        }
        lines.rival.punch = Math.max(0, lines.rival.punch - realDt * 7); hisKick = Math.max(0, hisKick - realDt * 5);
        // then the word
        if (t >= PRE) { phase = 'say'; t = 0; hisPour = false; hisColour = '#58d8ff'; say('doomSay'); say('doomLine', { n: 0, x: P0.x, y: P0.y, z: P0.z }); }
      }
      // ---- the word, and the answer ----
      if (phase === 'say' || phase === 'ask') {
        // (they turn to the other wizard as they say it, without hurry)
        { let d = yawTo - who.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); who.yaw += d * Math.min(1, realDt * 3.5); }
        heat = Math.min(1, heat + realDt * 0.5);
        lines.me.k = phase === 'say' ? sstep(0.15, 0.4, t) : 1 - sstep(0.4, 0.8, t);
        // (where the staff's head is)
        if (own?.body.visible && own.held?.heart) own.held.heart(H); else H.copy(who.feet).addScaledVector(f, 0.45).addScaledVector(L, -0.35).setY(who.feet.y + 2);
        const spit = (n) => { for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = Math.random() * 6.283, b = rnd(1), sp = 1.5 + 4 * Math.random(); if (Math.random() < 0.6) fx.spawn({ kind: 1, x: M.x, y: M.y, z: M.z, vx: Math.cos(a) * sp, vy: b * sp, vz: Math.sin(a) * sp, life: 0.12 + 0.2 * Math.random(), size: [0.05, 0.012], colour: Math.random() < 0.3 ? [1, 0.7, 0.75] : [1, 0.08, 0.14], drag: 3 }); else fx.spawn({ kind: 5, x: M.x + rnd(0.12), y: M.y + rnd(0.12), z: M.z + rnd(0.12), vx: L.x * rnd(7), vy: rnd(1), vz: L.z * rnd(7), life: 0.08 + 0.08 * Math.random(), size: [0.006, 0.006], colour: [1, 0.1, 0.16], alpha: 0.9, rot: 12 }); } };
        if (phase === 'say') {
          // red crackles at the staff's head as it is said, and the staff comes up
          raise = 0.55 * sstep(0.15, 1.0, t); crackle = sstep(0.3, 0.9, t);
          M.copy(H);
          look.on = 0; look.glint = 0; look.points = 0; look.blot = 0; look.dabs = 1; look.burst = crackle * (0.022 + 0.005 * Math.sin(clock * 23));
          spit(70 * crackle * dt);
          light.power = 1.3 * crackle;
          if (t >= SAY) { phase = 'ask'; t = 0; say('doomAsk', { lasts: ASK }); say('doomForm', { x: M.x, y: M.y, z: M.z }); }
        }
        if (phase === 'ask') {
          // it draws in to a tiny hole there: black, a ring of cream, a long thin point of red to either side
          crackle = 1 - sstep(0, 0.22, t);
          const pop = sstep(0.12, 0.3, t);
          mote = 0.11 * pop * (1 + 0.5 * Math.sin(Math.min(1, t / 0.45) * Math.PI));
          if (t < RISE0) M.copy(H).addScaledVector(UP, 0.25 * sstep(0.15, RISE0, t));
          else {
            // then it is let go, with a flick of the staff: it hangs a moment, and goes up into the sky
            if (!flung) { flung = true; flick = 1.5; H0.copy(M); say('doomRise', { x: M.x, y: M.y, z: M.z }); }
            const u = Math.min(1, (t - RISE0) / (RISE1 - RISE0));
            M.copy(H0).addScaledVector(UP, 1.6 * sstep(0, 0.4, u)).lerp(C, u * u * u);
          }
          raise = t < RISE0 ? 0.55 + 0.25 * sstep(0, RISE0, t) : 0.8 * (1 - sstep(RISE0 + 0.3, RISE0 + 1.2, t));
          flick = Math.max(0, flick - realDt * 4);
          spit(40 * crackle * dt + (t < RISE0 ? 8 * pop * dt : 0));
          const far = camera.position.distanceTo(M);
          Rh = mote;
          look.on = pop; look.points = pop; look.long = 6.5 + 0.7 * Math.sin(clock * 9); look.burst = crackle * 0.024; look.blot = 0; look.dabs = 1;
          // (far off it is a glint: a small star of red, that flares at the last)
          look.glint = sstep(14, 45, far) * (0.75 + 0.13 * Math.sin(clock * 10)) * (1 + 1.4 * sstep(ASK - 0.28, ASK, t));
          light.power = 2.6 * pop * (1 - sstep(6, 34, M.distanceTo(who.feet)));
          // the other wizard: once, quietly; again, not quietly; and once more, looking up at it
          if (his.there) { if (t >= 0.35) speak(1, 'Doom?', 0, 0.9); if (t >= 1.4) speak(2, 'Doom?! DOOM?!', 1, 2.35); if (t >= 3.9) speak(3, 'Did you just say... doom?', 0, 2.5); }
          // (and round it, up there, the sky begins to redden)
          sky = 0.22 * sstep(RISE1 - 0.5, ASK, t); lit = 0.3 * sstep(RISE1 - 0.3, ASK, t);
          // (and the view opens a little, to hold it and them)
          fov += (16 * sstep(RISE1 - 0.9, RISE1 + 0.4, t) - fov) * Math.min(1, realDt * 3);
          if (t >= ASK) { phase = 'pull'; t = 0; to = 0; beat = 0; lines.me.k = 0; Rh = 0; mote = 0; light.power = 0; raise = 0; look.on = 0; look.points = 0; look.burst = 0; until = 0; say('doomOpen', { x: C.x, y: C.y, z: C.z }); }
        }
        light.x = M.x; light.y = M.y; light.z = M.z;
        // (once it is up in the sky the eye draws back and looks up, to have them and it in one view)
        wantView = 1; stage = phase === 'pull' || (phase === 'ask' && t > RISE1 - 0.9) ? 1 : 0;
      }
      // ---- it opens, and pulls ----
      if (phase === 'pull') {
        // its instant: a few frames of ink, in red, with time all but stopped; under them the day is changed
        if (beat >= 0) {
          const b = Math.min(BEATS.length - 1, Math.floor(t / FR));
          if (b !== beat) { beat = b; if (b >= 1) { k = 1; sky = 1; lit = 1; look.glint = 0; until = 0; } }
          // (two frames of ink, in red; two of the negative: black, and a pale green disc where it will be)
          const code = BEATS[b]; ink = code === 2 ? 0 : code; look.negative = code === 2 ? 0.05 : 0; pace = code !== 0 ? 0.04 : 1; shockAt.copy(C); shockR = 0.5; shockP = 0.001;
          if (code === 0) { beat = -1; to = 0; shake = 1.2; shockR = 0; shockP = 1; look.negative = 0; }
        }
        if (beat < 0) {
          to += realDt; pace = 1; ink = 0;
          s = sstep(0.4, FULL, to);
          // (a burst of scribbled red round a black blot, for an instant; and out of the blot, the hole)
          // (a ball of scribbled red, boiling, with a blot of black in it that grows; the blot is drawn out sideways; and out of that, the hole)
          look.burst = to < 0.62 ? 0.11 + 0.014 * Math.sin(clock * 31) : 0; look.dabs = 1 - sstep(0.38, 0.58, to); look.blot = to < 0.62 ? 0.12 + 0.24 * sstep(0, 0.5, to) : 0; look.wide = 1.5 * sstep(0.34, 0.5, to) * (1 - sstep(0.5, 0.62, to));
          look.on = sstep(0.5, 0.62, to); look.glint = 0;
          { const o = Math.max(0, to - 0.5) / OPEN; Rh = to < 0.5 ? 0 : R0 + (R1 - R0) * out3(o) + 0.14 * R1 * Math.sin(Math.min(1, o) * Math.PI) + (R2 - R1) * s * s; }
          look.points = sstep(0.4, 0.7, to); look.long = 3.1 + 1.6 * s + 0.25 * Math.sin(clock * 7) + 2.5 * Math.max(0, 1 - to / 0.5); look.wind = sstep(0.7, 3.2, to) * (1 - plunge); look.spin = spin * 1.3;
          // (and he goes on asking)
          // (and he shouts it, again and again: each sooner after the last, and higher; as his feet go he screams the whole
          // question; and then again, quicker still, until he is in it)
          // (he comes apart: he turns to stare at it, whips back to shout, turns to it again; he flinches and shakes, worse and worse.
          // And the eye cuts in close to him for it: before him and low; behind him, looking up at it past him; before him again, closer)
          if (his.there && !his.on && !his.gone) {
            tweak = sstep(0.4, 5, to);
            atHole = (to > 0.55 && to < 2.5) || (to > 3.3 && to < 4.76) || (to > 5.3 && to < 5.68) || (to > 6.15 && to < 6.45);
            flinchIn -= realDt; if (to > 0.5 && flinchIn <= 0) { flinchIn = 0.35 + 0.6 * Math.random() * (1.25 - tweak); hisStruck++; }
            shot = CUTS ? (to >= 4.8 ? 3 : to >= 3.7 ? 2 : to >= 2.3 ? 1 : 0) : 0;
          } else { atHole = false; shot = 0; }
          if (his.there && !his.gone && !cried && to >= 0.4) { cried = true; say('doomCry', { x: his.p.x, y: his.p.y, z: his.p.z }); hisKick = 1.3; }
          if (his.there && !his.gone && !soared && his.on && his.t > his.slide) { soared = true; say('doomSoar', { x: his.p.x, y: his.p.y, z: his.p.z }); }
          if (his.there && !his.gone) {
            if (his.on && spoke < 5) { speak(5, 'WHAT DO YOU MEAN, DOOM?!', 2, 9); lines.rival.punch = 1; hisKick = 1.2; }
            else if (!his.on && yells < SHOUTS.length && to >= SHOUTS[yells]) {
              const m = yells / SHOUTS.length; yells++;
              lines.rival.text = ['DOOM?!', 'DOOM?!', 'DOOM?!?!', 'DOOM!!'][yells - 1] ?? 'DOOM?!'; lines.rival.loud = yells > 2 ? 2 : 1; since = clock - 0.1; until = clock + 0.85; lines.rival.punch = 1; hisKick = 0.9 + 0.4 * m;
              say('doomYell', { m: 0.6 * m, rate: 1 + 0.12 * m, x: his.p.x, y: his.p.y, z: his.p.z });
            }
          } else if (his.gone && until > clock + 0.12) until = clock + 0.12;
          lines.rival.punch = Math.max(0, lines.rival.punch - realDt * 7); hisKick = Math.max(0, hisKick - realDt * 5);
          spin += realDt * (0.3 + 1.1 * s);
          // (the ring that goes out from it across the sky as it opens)
          shockR = 160 * out3(to / 1.4); shockP = Math.max(0, 1 - to / 1.4);
          heat = 1;
          // what the air carries goes to it
          pull.x = C.x; pull.y = C.y; pull.z = C.z; pull.pull = 50 + 430 * s; pull.kill = Math.max(1.5, Rh * 0.85); fx.attract = pull;
          U.uPush.value[3].set(G.x, G.z, 420, -1.5 * sstep(0, 2.2, to));
          const eye = camera.position;
          // streaks of air, all about the eye, going its way
          { const n = (30 + 230 * s) * q * dt; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { tA.set(eye.x + rnd(34), eye.y - 3 + 22 * Math.random(), eye.z + rnd(34)).addScaledVector(f, 14); tB.copy(C).sub(tA).normalize(); const sp = 45 + 60 * Math.random() + 50 * s; fx.spawn({ kind: 5, x: tA.x, y: tA.y, z: tA.z, vx: tB.x * sp, vy: tB.y * sp, vz: tB.z * sp, life: 0.28 + 0.3 * Math.random(), size: [0.03, 0.03], colour: Math.random() < 0.3 ? [1, 0.45, 0.3] : [1, 0.86, 0.8], alpha: 0.42, rot: 34 + 50 * Math.random() }); } }
          // the grass torn loose round about, and dust off the ground
          { const n = (20 + 190 * s) * q * dt; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const x = eye.x + rnd(30) + f.x * 12, z = eye.z + rnd(30) + f.z * 12, gy = world.ground(x, z); if (gy < (world.water ?? -99) || world.grassAt(x, z) < 0.4) continue; fx.spawn({ kind: 4, x, y: gy + 0.25, z, vx: f.x * 3 + rnd(2), vy: 2 + 4 * Math.random(), vz: f.z * 3 + rnd(2), life: 2.6 + 1.6 * Math.random(), size: [0.09, 0.09], colour: pick(LEAF), rot: Math.random() * 6.283, spin: rnd(11) }); } }
          { const n = (4 + 26 * s) * q * dt; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const x = eye.x + rnd(40) + f.x * 20, z = eye.z + rnd(40) + f.z * 20, gy = Math.max(world.ground(x, z), world.water ?? -99); fx.spawn({ kind: 2, x, y: gy + 0.3, z, vx: f.x * 5 + rnd(2), vy: 2.5 + 5 * Math.random(), vz: f.z * 5 + rnd(2), life: 2.2 + 1.8 * Math.random(), size: [0.8, 4 + 4 * Math.random()], colour: [0.42, 0.13, 0.1], alpha: 0.34, drag: 0.4 }); } }
          // the trees: every one of them shaken, and their leaves going
          if (tick % 3 === 0) for (let i = 1; i < world.trees.length; i++) { const tree = world.trees[i]; if (!tree.clumps?.length) continue; tree.shake = Math.max(tree.shake ?? 0, 0.5 + 0.5 * s); world.treeChanged(tree); }
          { const n = (20 + 150 * s) * q * dt, trees = world.trees; for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0 && trees.length > 1; i--) { const tree = trees[1 + Math.floor(Math.random() * (trees.length - 1))]; if (!tree.clumps?.length || tree.gone || tree.burnt > 0.8 || Math.hypot(tree.x - eye.x, tree.z - eye.z) > 150) continue; const [x, y, z, r] = pick(tree.clumps); fx.spawn({ kind: 4, x: x + rnd(r), y: y + rnd(r * 0.6), z: z + rnd(r), vx: rnd(2), vy: 2 + 3 * Math.random(), vz: rnd(2), life: 3 + 1.5 * Math.random(), size: [0.14, 0.14], colour: pick(LEAF), rot: Math.random() * 6.283, spin: rnd(9) }); } }
          // the buildings, stone by stone, and the trees whole: nothing of them is kept
          if (ruin && to > 0.5) { tA.copy(P0).lerp(G, 0.5); ruin.moon(C, 2.2, [0, 1, 0, spin], tA, 26 + 520 * s, (0.2 + 2.6 * s) * (0.5 + 0.5 * q), dt, 1 + 2.2 * s, 1, 0, Math.round(300 + 700 * q), true); }
          // the ground, in pieces
          if (world.digs && to > 1.8 && digs < Math.round(6 + 10 * q)) {
            digIn -= dt;
            if (digIn <= 0) {
              digIn = 0.35 + 0.4 * Math.random(); digs++;
              const d = 10 + 55 * Math.random(), a = rnd(0.9), x = P0.x + (f.x * Math.cos(a) - f.z * Math.sin(a)) * d, z = P0.z + (f.z * Math.cos(a) + f.x * Math.sin(a)) * d, gy = world.ground(x, z);
              if (gy > (world.water ?? -99) + 0.3 && Math.hypot(x - who.feet.x, z - who.feet.z) > 7) {
                const r = 2.5 + 3.5 * Math.random();
                world.dig(x, z, r, 0.9 + 1.5 * Math.random(), { lip: 0.03, rays: 0, spread: 1.65, later: true });
                for (let i = 0; i < 26 * q; i++) fx.spawn({ kind: 2, x: x + rnd(r), y: gy + 0.4 * Math.random(), z: z + rnd(r), vx: rnd(2), vy: 4 + 7 * Math.random(), vz: rnd(2), life: 2.4 + 1.6 * Math.random(), size: [0.7, 2.2 + 2.5 * Math.random()], colour: Math.random() < 0.6 ? [0.2, 0.09, 0.07] : [0.4, 0.15, 0.1], alpha: 0.85, drag: 0.3 });
                say('doomTear', { x, y: gy, z, size: r });
              }
            }
          }
          if (world.dugLater?.length && (tick & 1) === 0) world.tellDug(1);
          // (and all the while the buildings are heard coming apart)
          if (to > 0.9 && !mine.gone) { crashIn -= realDt; if (crashIn <= 0) { crashIn = 0.22 + 0.55 * Math.random() * (1.2 - 0.6 * s); say('doomCrash', { s }); } }
          // the other wizard loses his footing; and at the last, so do they
          if (his.there && !his.on && to >= HIS) { his.on = true; his.t = 0; say('doomSlip', { x: his.p.x, y: his.p.y, z: his.p.z, whose: 'his' }); }
          if (!mine.on && to >= MINE) { mine.on = true; mine.t = 0; mine.p.copy(who.feet); who.aloft = who.feet.y; say('doomSlip', { x: mine.p.x, y: mine.p.y, z: mine.p.z }); }
          if (his.on && !his.gone) carry(his, dt, 'his');
          if (mine.on && !mine.gone) carry(mine, dt, 'mine');
          const flying = mine.on && mine.t > SLIDE;
          stage = flying ? 2 : 1;
          if (flying) plunge = Math.min(1, plunge + realDt * 0.8);
          shake = Math.max(shake - realDt * 1.5, 0.3 + 0.75 * s + 0.6 * plunge);
          fov += ((16 + 5 * s + 24 * plunge) - fov) * Math.min(1, realDt * 3);
          // (the view is drawn out toward it only a little, until they are going into it themselves)
          blur = (0.022 * s + 0.26 * plunge * plunge) * (shot > 0 ? 0.2 : 1);
          // (in the close shots a little light is on him from where the eye is, or he is a shape against the red)
          if (shot > 0) { light.x = view.eye.x; light.y = view.eye.y + 0.6; light.z = view.eye.z; light.r = 7; light.c[0] = 2.3; light.c[1] = 1.35; light.c[2] = 1.4; light.power = 0.9; } else if (light.power > 0) { light.power = 0; light.r = 9; light.c[0] = 3.0; light.c[1] = 0.22; light.c[2] = 0.55; }
          // (the eye, gone in after them: all of it is black a little before it is there)
          const near = view.eye.distanceTo(C), dim = flying ? 1 - sstep(Rh * 0.9, Rh * 2.1, near) : 0;
          if (mine.gone) goneFor += realDt;
          black = Math.min(Math.max(dim, goneFor > 1.2 ? 1 : 0), black + realDt * 2.4);
          if (black >= 0.995) { const was = his.there; black = 1; loose(); phase = 'in'; t = 0; drop.his = Boolean(rival) && was; if (drop.his) rival.body.visible = false; say('doomIn'); }
        }
        wantView = 1;
      }
      if (phase === 'in') {
        black = 1;
        // (the meadow is put back in the dark, where the frame it takes is not seen)
        if (t > 0.35 && !asked) { wants = true; asked = true; }
        if (drop.his) rival.body.visible = false;
        if (t >= NOTHING) {
          // then, in the dark, a hole: below. They are a long way over the meadow, and falling
          phase = 'fall'; t = 0; drop.t = -0.55; who.aloft = world.ground(who.feet.x, who.feet.z) + FALL_H; who.grounded = false; view.k = 1; wantView = 1; iris = 0.01;
          view.eye.copy(who.feet).setY(who.aloft + 10); view.target.copy(who.feet).setY(who.aloft - 20).addScaledVector(f, 0.5);
          say('doomFall');
        }
      } else if (phase === 'fall') {
        const g = world.ground(who.feet.x, who.feet.z), u = Math.min(1, t / FALL_T), h = FALL_H * (1 - u ** 1.7);
        // (the hole in the dark: small, then all at once the whole view, as they go through it)
        if (iris > 0) { iris = 1.5 + 5 * t + 170 * (t / 1.5) ** 3; if (iris > 140) { iris = 0; black = 0; } }
        if (!drop.mine) {
          who.aloft = g + h;
          if (u >= 1) {
            drop.mine = true; who.aloft = null; who.feet.y = g; who.vel.y = 0; who.grounded = true; who.landed = 1; shake = 1.2;
            for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, sp = 3 + 6 * Math.random(); fx.spawn({ kind: 2, x: who.feet.x + Math.cos(a) * 0.5, y: g + 0.2, z: who.feet.z + Math.sin(a) * 0.5, vx: Math.cos(a) * sp, vy: 0.6 + 1.6 * Math.random(), vz: Math.sin(a) * sp, life: 1.2 + Math.random(), size: [0.5, 2.2 + 1.5 * Math.random()], colour: [0.86, 0.8, 0.68], alpha: 0.36, drag: 1.6 }); }
            say('doomLand', { x: who.feet.x, y: g, z: who.feet.z });
          }
        }
        // the other wizard comes down a little after, where he stood, screaming all the way
        if (drop.his && !drop.landed) {
          drop.t += realDt;
          if (drop.t >= 0) {
            const gh = world.ground(home.x, home.z), uh = Math.min(1, drop.t / FALL_T), hh = FALL_H * (1 - uh ** 1.7);
            if (!drop.cried) { drop.cried = true; say('doomFallCry', { x: home.x, y: gh + hh, z: home.z }); }
            rival.body.visible = true;
            rival.drive({ x: home.x, y: gh + hh, z: home.z, yaw: Math.atan2(who.feet.x - home.x, who.feet.z - home.z), vx: 0, vz: 0, grounded: uh >= 1, circle: 0, kick: 0, pour: false, power: 1, lean: uh >= 1 ? [0, 0] : [drop.t * 5.5, 0.4 * Math.sin(drop.t * 4)] });
            if (uh >= 1) {
              drop.landed = true; shake = Math.max(shake, 0.7);
              for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, sp = 3 + 6 * Math.random(); fx.spawn({ kind: 2, x: home.x + Math.cos(a) * 0.5, y: gh + 0.2, z: home.z + Math.sin(a) * 0.5, vx: Math.cos(a) * sp, vy: 0.6 + 1.6 * Math.random(), vz: Math.sin(a) * sp, life: 1.2 + Math.random(), size: [0.5, 2.2 + 1.5 * Math.random()], colour: [0.86, 0.8, 0.68], alpha: 0.36, drag: 1.6 }); }
              say('doomLand', { x: home.x, y: gh, z: home.z, his: true });
            }
          }
        }
        // (the eye: over them, looking down past them at the meadow coming up; and as they near it, round behind them)
        {
          const b = who.feet, e = u * u;
          eyeW.copy(b).addScaledVector(UP, 9 - 3 * e).addScaledVector(f, -1.2 - 5.5 * e).addScaledVector(L, 1.4 * e);
          tgtW.copy(b).addScaledVector(UP, -14 * (1 - e) + 1.3 * e).addScaledVector(f, 0.6 + 5 * e);
          view.eye.lerp(eyeW, Math.min(1, realDt * 12)); view.target.lerp(tgtW, Math.min(1, realDt * 12));
        }
        fov += ((drop.mine ? 0 : 14 * (1 - u)) - fov) * Math.min(1, realDt * 4);
        shake = drop.mine ? Math.max(0, shake - realDt * 2.2) : 0.22;
        wantView = drop.mine ? 0 : 1;
        // (and it is over once they are both down and the eye is their own again)
        if (drop.mine && (!drop.his || drop.landed) && view.k < 0.012) { view.k = 0; shake = 0; fov = 0; drop.his = false; phase = 'idle'; t = 0; }
      }
      // ---- the other wizard, while he is Doom's ----
      if (rival && his.there && (phase === 'pre' || phase === 'say' || phase === 'ask' || phase === 'pull')) {
        // (he turns to whoever said it, and stands; then he is looking over his shoulder at it; then he is going)
        const turned = phase === 'pre' ? sstep(0, 0.25, t) : 1;
        const want = his.yaw + (phase === 'pull' && atHole ? Math.PI : 0); let d = want - hisYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        hisYaw += d * Math.min(1, realDt * (phase === 'pull' ? 16 : 6)) * turned;
        const wild = phase === 'pull' && !his.on ? tweak : 0;
        rival.body.visible = !his.gone;
        rival.drive({ x: his.p.x, y: his.p.y, z: his.p.z, yaw: hisYaw + 0.1 * wild * Math.sin(clock * 41), vx: 0, vz: 0, grounded: !(his.on && his.t > his.slide), circle: 0, kick: phase === 'pull' || phase === 'pre' ? hisKick : 0, pour: phase === 'pre' && hisPour, colour: hisColour, power: 1, struck: hisStruck,
          lean: his.on ? [-his.turn, 0.35 * Math.sin(his.roll)] : [0.07 * wild * Math.sin(clock * 31), 0.09 * wild * Math.sin(clock * 23)] });
        lines.rival.at.copy(his.p).setY(his.p.y + 2.1);
      }
      // (what he says stands for as long as it takes to say)
      if (phase !== 'in' && phase !== 'fall') lines.rival.k = clock < until ? Math.min(1, (clock - since) / 0.1) * Math.min(1, (until - clock) / 0.18) : 0;
      // ---- the eye ----
      const body = mine.on ? mine.p : who.feet;
      lines.me.at.set(body.x, body.y + 2.1, body.z);
      if (phase === 'pre' || phase === 'say' || phase === 'ask' || phase === 'pull') {
        if (stage === 0) {
          // behind them and to their left, a little over their shoulder: they stand in the right of it, the other wizard beyond
          eyeW.copy(P0).addScaledVector(f, -4.4).addScaledVector(L, 2.1).setY(P0.y + 1.75);
          // (and as the glint grows it looks up a little, to have it in the top of the view)
          tgtW.copy(P0).addScaledVector(f, 9).addScaledVector(L, 1.6).setY(P0.y + 1.35 + (phase === 'ask' ? 0.5 + 3.7 * sstep(RISE0 + 0.2, RISE1 - 0.3, t) : 0.5 * sstep(0.4, SAY, t)));
        } else if (stage === 1 && shot > 0) {
          // close on the other wizard: (1) before him and low, the hole over his shoulder; (2) behind him and low, looking up at it past him; (3) before him again, nearer
          const R = his.p;
          if (shot === 1) { const dd = 2.1 - 0.25 * Math.min(1, (to - 2.3) / 1.4); eyeW.copy(R).addScaledVector(f, -dd).addScaledVector(L, 0.75).addScaledVector(UP, 1.1); tgtW.copy(R).addScaledVector(UP, 1.6); }
          else if (shot === 2) { eyeW.copy(R).addScaledVector(f, -2.3).addScaledVector(L, -0.75).addScaledVector(UP, 0.9); tgtW.copy(R).addScaledVector(f, 12).addScaledVector(UP, 8.7); }
          else { const dd = 1.6 - 0.35 * Math.min(1, (to - 4.8) / 1.8); eyeW.copy(R).addScaledVector(f, -dd).addScaledVector(L, -0.65).addScaledVector(UP, 1.3); tgtW.copy(R).addScaledVector(UP, 1.62); }
        } else if (stage === 1) {
          // further back and lower, looking up: them, him and the hole over both
          const back = 12 + 1.5 * s;
          eyeW.copy(body).addScaledVector(f, -back).addScaledVector(L, 2.7).setY(Math.max(world.ground(body.x - f.x * back + L.x * 2.7, body.z - f.z * back + L.z * 2.7) + 1.0, body.y + 1.15));
          const top = Math.atan2(C.y + Rh * 1.15 - eyeW.y, Math.hypot(C.x - eyeW.x, C.z - eyeW.z)), low = Math.atan2(body.y - 0.2 - eyeW.y, Math.hypot(body.x - eyeW.x, body.z - eyeW.z)), mid = low + (top - low) * 0.6;
          tgtW.copy(eyeW).addScaledVector(f, Math.cos(mid) * 30).addScaledVector(L, -1.2).addScaledVector(UP, Math.sin(mid) * 30);
        } else {
          // after them, into it
          dir.copy(C).sub(body).normalize();
          if (!mine.gone) eyeW.copy(body).addScaledVector(dir, -7).addScaledVector(L, 1.1).addScaledVector(UP, 1.7); else eyeW.copy(C);
          tgtW.copy(C);
        }
        const rate = stage === 0 ? 3 : stage === 1 ? 2.2 : mine.gone ? 1.5 + 2.5 * plunge : 6;
        if (view.k < 0.02 && stage === 0) { view.eye.copy(eyeW); view.target.copy(tgtW); }
        // (never under the ground, nor down in the grass)
        if (!mine.gone) eyeW.y = Math.max(eyeW.y, world.ground(eyeW.x, eyeW.z) + (stage === 1 && shot > 0 ? 0.8 : 1.5));
        // (a cut is a cut: from one shot to the next the eye is there at once)
        if (shot !== shotWas) { shotWas = shot; snap = true; }
        if (snap) { snap = false; view.eye.copy(eyeW); view.target.copy(tgtW); }
        else { view.eye.lerp(eyeW, Math.min(1, realDt * (shot > 0 ? 6 : rate))); view.target.lerp(tgtW, Math.min(1, realDt * (stage === 2 ? 5 : shot > 0 ? 6 : 2.6))); }
      }
      view.k += (wantView - view.k) * Math.min(1, realDt * (wantView > view.k ? 3.2 : phase === 'fall' ? 3.5 : 30));
      if (phase === 'in') { view.k = 0; wantView = 0; }
      // ---- the sky ----
      if ((phase === 'ask' || phase === 'pull') && (sky > 0 || lit > 0)) {
        dir.copy(C).sub(camera.position); const far = dir.length() || 1; dir.multiplyScalar(1 / far);
        world.doom?.(sky, dir, Math.atan2(Math.max(Rh, 0.05), far), spin, sstep(0.5, 3, to), lit);
      }
    },
  };
  return api;
}

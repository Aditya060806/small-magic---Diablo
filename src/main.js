import { createBossSelect, bossLevel, HYPERION, LEVEL_KEPT } from './boss-select.js';
import { createVermilion } from './vermilion.js';
import { createEarth } from './earth.js';
import { createConstellation } from './constellation.js';
import { createWard } from './ward.js';
import { createSmite } from './smite.js';
import { createDragon } from './dragon.js';
import { createGaze } from './gaze.js';
import { createDoom } from './doom.js';
import { createZenith } from './zenith.js';
import { createGather } from './gather.js';
// Magic: a meadow, seen through the eyes of whoever is walking in it, staff in hand.
//   ?capture       no clock: window.lab.step(dt, n) advances it (for stills and films)
//   ?patch-test=1  as Patch's test opens it: it begins by itself once loaded, never pauses, and reads no controller;
//                  the rival walks about and never attacks, so whoever is walked by the test's keys is never down
//   ?nostaff       the staff is not drawn
//   ?marks         a burnt patch and a frozen one by the start
//   ?noruin        no ruin (the thing there is to break), and so no physics
//   ?duel          the duel, in place of the sandbox (the sandbox is what opens: the meadow, its spells and its buildings)
//   ?wizard        the old wizard from Mixamo (public/people/wizard.glb, MISSING_ASSETS.md) in place of the Warden
//   ?bot=0..1      how well the other wizard fights (0.2)
//   ?calm          the other wizard begins calm: he moves and never attacks
//   ?asleep        he begins still: he stands where he is and does nothing (T goes round: fights, calm, still)
//   ?nowizard      no figure: you are only an eye, as in the sandbox before the Warden
//   ?still         the rival stands still (for stills of him)
//   ?first         begins seen through your own eyes, not from behind your wizard (V changes the view)
import * as THREE from 'three';
import { createAir, SUN } from './air.js';
import { createWorld } from './meadow/world.js';
import { createStaff } from './staff.js';
import { createView } from './cull.js';
import { createBudget } from './budget.js';
import { createPage } from './page.js';
import { GRADES, gradeNamed, qualityOf } from './quality.js';
import { Walker } from './player.js';
import { Input, lockPointer } from './input.js';
import { createFx, SIGHT } from './fx.js';
import { createFire } from './fire.js';
import { createFlames } from './flames.js';
import { createBeam } from './beam.js';
import { createRuin, physicsFor } from './ruin.js';
import { createBlast } from './blast.js';
import { createHole } from './hole.js';
import { createTwister } from './twister.js';
import { createSpells, SPELLS, AS_MADE, COLOSSUS, KEYS, CODES } from './spells.js';
import { createSound } from './sound.js';
import { createTime, CALL } from './time.js';
import { spellBar } from './hud.js';
import { DEV, devToast } from './dev.js'; // (ui/hand) the development layer
import { createBook } from './book.js';
import { loadWizard, rehearse } from './wizard.js';
import { createWarden } from './warden.js';
import { createDuel, RULES } from './duel.js';
import { createNet, invited } from './net.js';
import { createMenu } from './menu.js';
import { createMusic, createHymn, createAnthem, createDirge, createGazeBeats, createChant } from './music.js';
import { glyph, kindOf, padNow, KINDS } from './pads.js';
import { createCleave } from './cleave.js';
import { createGiant } from './giant.js';
import { createPurple } from './purple.js';
import { createAtomic } from './atomic.js';
import { createBody as lookBody } from './mahoraga-body.js';
import { createEntities, createPlayer } from './entities.js';
import { createMahoraga } from './mahoraga.js';
import { createShapeshifter } from './shapeshifter.js';
import { createStand } from './stand.js';
import { createAllyMark } from './ally-mark.js';
import { createDomain } from './domain.js';
import { createShrine } from './shrine.js';
import { createKings } from './king.js';
import { createGuard, GUARD } from './guard.js';
import { why, SLIP_RULES } from './why.js';
import { feelBus } from './feel/bus.js';
import { createDirector } from './feel/director.js';
import { createMotion } from './feel/motion.js'; // (feel/motion2)
import { createGym } from './feel/gym.js';
import { createIntercept } from './feel/intercept.js';
import { createFeelAnim } from './feel/anim.js'; // (feel/anim: the Warden's slips, composure, counters, gestures)
import { createPanel } from './feel/panel.js';
import { createReplay } from './feel/replay.js';
import { registerSfx } from './feel/sfx.js';
import { createVfx } from './feel/vfx.js';
// (this build's dash slips any blow, from anyone, but a red one)
SLIP_RULES.slip.default = GUARD.DODGE;
import { createKingSound } from './king-sound.js';
import { createClash } from './clash.js';
import { createWeb } from './web.js';
import { createCry } from './cry.js';
import { combatHud } from './combat-hud.js'; // (ui/combat)
import { BOSSES, loadoutOf, createBossFight, gradeOf } from './boss-mode.js';
import { createLimitsHud } from './boss-limits-hud.js';
import { createOutline } from './boss-outline.js';
import { createBossUi } from './boss-ui.js';
import { createBoards } from './leaderboard.js';

const q = new URLSearchParams(location.search);
const bossMode = q.get('boss') === 'hyperion', level = bossLevel(q.get('level'));
let hyperion = null;
// (how much of the meadow this machine is given: quality.js)
// (what Settings says of it, and what the game came to for itself last time, are read before anything is made)
const grade = (() => { let kept = {}, found = null; try { kept = JSON.parse(localStorage.getItem('small-magic.settings') ?? '{}'); found = localStorage.getItem('small-magic.grade'); } catch { /* nothing kept */ } return qualityOf(q, kept.quality ?? 'auto', found); })();
const capture = q.has('capture'), testing = q.has('patch-test');
// ?dev: what is there for making the game, kept from players: the rule sets (a Rules page, the keys 5 to 0 and their name
// under the round), the rival calmed or stilled with T, and Settings' menu sounds and looking about.
const dev = q.has('dev');
if (dev) document.body.classList.add('dev');
// The sandbox, unless the duel is asked for (?duel): the duel has no buildings to break, and its own spells.
// (And there is no duel without a figure to fight as. Said further down.)
let duelling = !bossMode && q.has('duel') && !q.has('nowizard');
// Boss Mode (boss-mode.js, docs/BOSS-MODE.md): ?boss=orvane or ?boss=mahoraga is a load of its own, as the duel is. A
// boss fought from the menu, with the feel director on, his fixed spells carried and nothing of them kept.
const bossAsked = !duelling && Object.hasOwn(BOSSES, q.get('boss') ?? '') ? q.get('boss') : null;
// What is missing from this copy, said where it is seen: one line at the foot of the page.
const lacking = [];
// (how many spells there are, in a word, wherever it is said: written in by hand it said eight, then ten, while there were eleven)
const spellsSaid = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'][SPELLS.length] ?? String(SPELLS.length);
const lack = (text) => { lacking.push(text); const note = document.getElementById('note'); if (note) { note.textContent = lacking.join(' · '); note.hidden = false; } };
if (q.has('shot')) document.body.classList.add('shot');
const timings = {};
let mark = performance.now();
const lap = (name) => { const now = performance.now(); timings[name] = Math.round(now - mark); mark = now; };
const loading = document.getElementById('loading');
// The cover is over everything while the meadow is made, and until they begin.
const title = document.getElementById('title'), bar = document.getElementById('sigil');
if (capture) title?.remove();
let shown = true, loaded = false, told = 0.02, begun = capture, paused = false;
// (the title, where the game is a duel: the meadow is alive behind the menu, and seen from an eye that goes slowly by)
let titled = false, titleT = 0, leaveTitle = null, menuUp = false;
// (a menu over a game: what is typed and moved is the menu's, not the wizard's, whether or not the game has stopped)
let deaf = false;
const titleEye = { position: new THREE.Vector3(), target: new THREE.Vector3() };
const say = (text) => { told = Math.min(0.95, told + 0.1); if (loading) loading.textContent = text; bar?.style.setProperty('--p', told); };
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
// If making the game fails, they are told so, and are not left looking at a circle that will never close.
let ready = false;
const failed = (e) => { if (ready || !loading?.isConnected) return; loading.textContent = 'Could not start: reload the page'; loading.classList.add('failed'); console.error('loading failed:', e?.reason ?? e?.error ?? e?.message ?? e); };
addEventListener('error', failed);
addEventListener('unhandledrejection', failed);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// If the card drops the picture (its driver reset, or the browser taking its memory back), the game goes on unseen:
// it is said so, rather than left black. three.js asks for it back, and draws again when it comes; if it does not, a
// reload is the way on.
{
  const lost = document.createElement('div'); lost.id = 'gl-lost'; lost.hidden = true; document.body.appendChild(lost);
  let longT = 0;
  renderer.domElement.addEventListener('webglcontextlost', () => {
    console.warn('The WebGL context was lost');
    lost.innerHTML = 'The picture was lost &middot; waiting for it to come back'; lost.hidden = false;
    clearTimeout(longT); longT = setTimeout(() => { lost.innerHTML = 'The picture did not come back &middot; reload the page to carry on'; }, 4000);
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => { console.warn('The WebGL context came back'); clearTimeout(longT); lost.hidden = true; });
}
renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, grade.ratio) * grade.scale);
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
// A browser with its hardware acceleration off draws on the processor: a frame takes seconds, and loading minutes.
// They are told what to change, at once, and nothing more is made. (?slow: go on all the same.)
{
  const gl = renderer.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info');
  const card = named ? String(gl.getParameter(named.UNMASKED_RENDERER_WEBGL)) : '';
  if (!capture && !q.has('slow') && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) {
    if (loading) { loading.textContent = 'Turn on hardware acceleration in your browser'; loading.classList.add('failed'); }
    console.warn('drawn on the processor:', card);
    await new Promise(() => {});
  }
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// (the shadows made only every so many frames, where a machine is given less: asked for by hand, below, before each such frame)
renderer.shadowMap.autoUpdate = capture || grade.shadowEvery <= 1;
let shadowIn = 0;
document.getElementById('view').appendChild(renderer.domElement);
// Listened for from the start, not once loaded: the page may go fullscreen while the world is still being made.
const fitting = [];
let fitW = 0, fitH = 0;
function fitView() {
  fitW = innerWidth; fitH = innerHeight;
  const now = renderer.getSize(new THREE.Vector2());
  if (now.x !== innerWidth || now.y !== innerHeight) renderer.setSize(innerWidth, innerHeight);
  for (const fit of fitting) fit();
}
addEventListener('resize', fitView);
// How finely the view is drawn, eased to what the card can keep up with. Almost all of a frame's cost is the card's,
// and most of that grows with the pixels drawn. The card is asked how long each frame took it (where the browser
// lets it be asked): when it is what holds the frames back, and they come slower than 90 a second, fewer pixels are
// drawn, down to 0.6 of each way across; when it has time to spare, a little more, a step at a time, and a step that
// proves too much is not tried again for a while. Where the card cannot be asked, only frames slower than 50 a second
// make it coarser. (?sharp=1 holds it at full.)
const sharp = (() => {
  const base = () => (capture ? 1 : Math.min(devicePixelRatio, grade.ratio) * grade.scale), fixed = capture || q.has('sharp'), MIN = 0.6, STEP = 0.9;
  const gl = renderer.getContext(), timer = fixed ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const queries = [];
  let k = 1, gap = 0, card = 0, seen = 0, heard = 0, since = 0, good = 0, slowFor = 0, hold = 5, upAt = -9, clock = 0, open = null, want = 0;
  // (a change is only asked for here, and made just before the next frame is drawn: changing the view's size wipes
  // it, and changed after a frame was drawn, the wiped view is what is shown, a frame of black)
  const set = (to) => { k = to; want = to; };
  const apply = () => {
    want = 0;
    renderer.setPixelRatio(base() * k);
    for (const fit of fitting) fit();
    // (what the card said of the old size says nothing of the new: it is heard afresh)
    heard = 0; slowFor = 0;
  };
  // (what the card has answered so far: its time for each frame, in milliseconds; none at all if it lost count)
  const listen = () => {
    while (queries.length) {
      const qy = queries[0];
      if (!gl.getQueryParameter(qy, gl.QUERY_RESULT_AVAILABLE)) break;
      queries.shift();
      const ns = gl.getQueryParameter(qy, gl.QUERY_RESULT);
      gl.deleteQuery(qy);
      if (gl.getParameter(timer.GPU_DISJOINT_EXT)) continue;
      const ms = ns / 1e6;
      card = heard++ ? card + (ms - card) * 0.08 : ms;
    }
  };
  return {
    get k() { return k; },
    get card() { return card; },
    /** A frame is about to be drawn. */
    begin() {
      if (want) apply();
      if (!timer || open || queries.length > 6) return;
      open = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, open);
    },
    /** It has been, so many milliseconds after the last. */
    judge(ms) {
      if (open) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(open); open = null; }
      if (fixed || !(ms > 0)) return;
      if (timer) listen();
      ms = Math.min(ms, 50); clock += ms / 1000;
      gap = seen++ ? gap + (ms - gap) * 0.06 : ms;
      since += ms / 1000; hold -= ms / 1000;
      // (not in the first seconds, while everything is built for the first time and frames are slow for that)
      if (seen < 40 || clock < 5 || since < 0.75 || (timer && heard < 30)) return;
      since = 0;
      // (one step finer costs about a fifth more)
      let slow, spare;
      if (timer) { slow = card > 10 && card > gap * 0.8; spare = card / (STEP * STEP) < Math.max(9, gap * 0.7); }
      else { slow = gap > 20; spare = gap < 15; }
      // (slow twice running, not once: a stutter is not a card that cannot keep up)
      slowFor = slow ? slowFor + 1 : 0;
      if (slowFor >= 2 && k > MIN) {
        // (just made finer, and it could not keep up: back, and not again for a good while)
        hold = clock - upAt < 2.5 ? 20 : Math.max(hold, 8);
        // (far over, and it goes most of the way at once: each change of size stops the view for a moment, and five
        // small ones, one after another, were five stutters in the middle of a fight)
        set(Math.max(MIN, k * (timer ? Math.max(STEP ** 3, Math.min(STEP, Math.sqrt(9 / card))) : STEP))); good = 0;
      } else if (!slow && spare && k < 1) {
        good += 0.75;
        if (good >= 3 && hold <= 0) { set(Math.min(1, k / STEP)); good = 0; upAt = clock; }
      } else good = 0;
    },
    /** As fine as it goes, at once, at the screen's own fineness (it has changed). */
    reset(now = false) { hold = 5; good = 0; heard = 0; slowFor = 0; if (now) { k = 1; want = 0; if (!capture) renderer.setPixelRatio(base()); } else if (!capture) set(1); },
  };
})();

const scene = new THREE.Scene();
lap('start');
const air = createAir();
const world = await createWorld({ air, renderer, scene, say, turn, grade });
const camera = new THREE.PerspectiveCamera(world.fov, innerWidth / innerHeight, 0.12, world.far);
fitting.push(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
// ?marks: a burnt patch and a frozen one by the start, to see that the ground takes what magic will write to it
if (q.has('marks')) { world.mark(-5, 27, 4.5, 0, 1); world.mark(5.5, 26, 4.5, 1, 1); }
lap('world');

say('Taking up the staff');
await turn();
const walker = new Walker(world);
const staff = q.has('nostaff') ? null : createStaff({ air, atlas: world.atlas });
if (staff) { staff.resize(innerWidth / innerHeight); fitting.push(() => staff.resize(innerWidth / innerHeight)); }
// Wizards: the figure every player is seen as. One is your own, seen only when the view is from behind him (V);
// the other stands for another player, and for now goes through what a player does by himself, a few paces along the way.
// (the figure is the Warden, made in warden.js, unless the old wizard is asked for)
const wizards = q.has('nowizard') ? null : await loadWizard({ air, world, scene, ...(q.has('wizard') ? {} : createWarden()) }).catch((e) => { console.warn('no wizard:', e?.message ?? e); return null; });
// (no wizard in this copy: then there is no duel, and it is the sandbox whole, with its spells and its buildings)
if (duelling && !wizards) {
  duelling = false;
  lack(`This version is the sandbox: ${spellsSaid} spells, and a hamlet to try them on`);
  console.info('Duel: none, since public/people/wizard.glb is not here. MISSING_ASSETS.md in the repo says what he is and how to get him. The sandbox plays as it is.');
}
// (in the sandbox there is no rival, only you: unless one is asked to stand still, to be looked at)
const other = duelling || q.has('still') ? wizards?.make() ?? null : null, me = wizards?.make() ?? null;
if (other) { const s = world.start; other.place(s.x + Math.sin(s.yaw) * 7, s.z + Math.cos(s.yaw) * 7, s.yaw + Math.PI); }
const drill = other && !q.has('still') && !duelling ? rehearse(other, world) : null;
// (the Warden's afterimages, left behind him as he dashes)
const shades = me && wizards?.ghosts && !q.has('wizard') ? wizards.ghosts(14, '#2fd6c8') : null;
if (me) me.body.visible = false;
let third = !q.has('first');
// (what the spell in hand is doing, as the staff is told it: your own wizard is told the same)
const spellNow = { colour: '#58d8ff', power: 1, circle: 0, kick: 0 };
if (staff) {
  const cast0 = staff.cast, tip0 = staff.tip;
  staff.cast = (colour, power, circle, kick, dt, sides) => { spellNow.colour = colour; spellNow.power = power; spellNow.circle = circle; spellNow.kick = kick; cast0(colour, power, circle, kick, dt, sides); };
  // (seen from behind, a spell leaves the staff he holds, not the one before the eye)
  staff.tip = (eye, out) => (third && me ? me.held.heart(out) : tip0(eye, out));
}
const input = new Input(renderer.domElement, { pads: !capture && !testing && !q.has('nopad') });
const post = createPage(renderer, grade.samples);
/** The measure of quality is changed, now: by Settings, or by the game finding its frames long. */
function regrade(name) {
  if (grade.name === name) return;
  Object.assign(grade, gradeNamed(name));
  ruin?.regrade?.(grade.name);
  sharp.reset(true);
  post.samples = grade.samples; world.less(grade);
  renderer.shadowMap.autoUpdate = capture || grade.shadowEvery <= 1; shadowIn = 0; renderer.shadowMap.needsUpdate = true;
  fitView();
}
world.less(grade);
// (what of the meadow is in the view is worked out just before each time it is drawn)
const seen = createView();
post.before = (camera) => { seen.take(camera); world.dress(seen); };
// With Settings at `auto`, the measure is found by trying: the scene as it stands is drawn ten times at a measure,
// shadows and all, each drawing waited for until the card has done it (so that is what a frame costs, whatever rate
// the screen keeps), and the quickest of the last eight is taken: a machine that has only just loaded has other
// things to do, and its frames then are longer than they will be (on a fast card, twice as long: taken by their
// average it was given less than it could draw). Over the most that measure may cost, the next down is tried (or
// the lowest at once, if it is far over). It is done afresh each visit, from the most, so a machine is never left
// with less than it can draw. Under a second on a slow machine, a tenth on a fast one.
const MOST = { high: 11.5, medium: 15 };
function costNow() {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  let least = Infinity;
  for (let i = 0; i < 10; i++) {
    const t = performance.now();
    renderer.shadowMap.needsUpdate = true;
    post.render(scene, camera, null, SUN);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i >= 2) least = Math.min(least, performance.now() - t);
  }
  return least;
}
function findGrade() {
  if (!grade.auto || capture || testing || document.visibilityState !== 'visible') return false;
  // (always from the most: what was kept from an earlier visit is only what is drawn until this has been done)
  regrade(GRADES[0]);
  let c = costNow(), i = 0;
  while (i < GRADES.length - 1 && c > MOST[GRADES[i]]) { i = c > MOST[GRADES[i]] * 2.6 ? GRADES.length - 1 : i + 1; regrade(GRADES[i]); if (i < GRADES.length - 1) c = costNow(); }
  try { localStorage.setItem('small-magic.grade', grade.name); } catch { /* nowhere to keep it */ }
  return true;
}
// (ui/hand) What it chose is never said in play (UI-LANGUAGE 1: no quality notices); in the development layer it is
// said once, for four seconds, as play first begins.
const gradeNote = { at: 0, done: !DEV };
function sayGrade(now) {
  if (gradeNote.done || !begun || capture || testing) return;
  gradeNote.done = true;
  devToast(`quality ${grade.name}${grade.auto ? ' (auto)' : ''}`, 4000);
  void now;
}
// The frame rate: how many frames there were in the last half second, said twice a second, small in the top left
// corner (index.html, #fps). Only when Settings says so (SET.fps, off unless they turn it on, ?dev and ?feel too).
const fps = { el: document.getElementById('fps'), on: false, n: 0, from: 0 };
function countFrame(now) {
  if (!fps.on || !fps.el) return;
  if (!fps.from) { fps.from = now; fps.n = 0; return; }
  fps.n++;
  if (now - fps.from >= 500) { fps.el.textContent = `${Math.round((fps.n * 1000) / (now - fps.from))} fps`; fps.from = now; fps.n = 0; }
}
function showFps(on) { fps.on = Boolean(on) && !capture; fps.from = 0; if (fps.el) { fps.el.hidden = !fps.on; if (!fps.on) fps.el.textContent = ''; } }
// And as a second look, in case that could not be done (the window was not being looked at as it loaded) or was wrong:
// in the first seconds of play, each time the middle frame of fifty is long (under about forty a second) twice running,
// the measure goes down one; what it comes to is kept for the next visit. Only while the window is being looked at:
// a window behind another is slowed by the browser, and that is not the machine.
const auto = { frames: [], slow: 0, left: 0 };
function autoGrade(ms) {
  if (!grade.auto || auto.left <= 0 || document.visibilityState !== 'visible' || !document.hasFocus()) return;
  auto.left--; auto.frames.push(ms);
  if (auto.frames.length < 50) return;
  const mid = auto.frames.sort((a, b) => a - b)[25]; auto.frames.length = 0;
  if (mid <= 24) { auto.slow = 0; return; }
  if (++auto.slow < 2) return;
  auto.slow = 0;
  const i = GRADES.indexOf(grade.name);
  if (i < 0 || i >= GRADES.length - 1) { auto.left = 0; return; }
  regrade(GRADES[i + 1]); auto.left = Math.max(auto.left, 400);
  try { localStorage.setItem('small-magic.grade', grade.name); } catch { /* nowhere to keep it */ }
}

// magic: what is seen of it in the air, the fire that spreads by itself, and the spells
const fx = createFx(air);
scene.add(fx.group);
// things to break: what is built in the meadow, standing on Patch's destruction physics. Where there is no WebGPU, none.
// (They are raised before the fire is made: nothing grows through their paving, so nothing burns there.)
say('Raising the walls');
await turn();
const ruin = q.has('noruin') || duelling ? null : await createRuin({ air, meadow: world, scene, fx, say, turn, slowCard: Number(q.get('slowcard')) || 1, share0: physicsFor(grade.name).share, rung0: physicsFor(grade.name).rung }).catch((e) => { console.warn('no buildings:', e); return null; });
// (what the Cleave cut off the land is stood on, with buildings or without them)
world.blockers = ruin ? (f) => { ruin.block(f); world.capBlock?.(f); } : (f) => world.capBlock?.(f);
// (and the card can take its device back mid-game: then nothing more breaks, and they are told why)
if (ruin) ruin.onLost = () => lack('The physics stopped: reload the page');
// (no WebGPU, or it failed: the meadow and the spells are all there, the buildings are not, and they are told why)
else if (!q.has('noruin') && !duelling) lack('No buildings here: this browser has no WebGPU');
lap('ruin');
const flames = createFlames(air);
scene.add(flames.mesh);
const fire = createFire({ world, air, fx, flames });
const spellsBar = spellBar(document.getElementById('spells'), SPELLS);
const beam = createBeam(air);
scene.add(beam.mesh);
// (the ground is dug where there are no duels: in one, both would have to see the same holes)
world.digs = !duelling && !q.has('nodig');
const blast = createBlast({ air, world, fx, fire, ruin, scene });
const hole = createHole({ air, world, fx, fire, ruin, scene });
const twister = createTwister({ air, world, fx, fire, ruin, scene });
const time = createTime({ air, world, fx, fire, ruin, blast, hole, twister, scene });
fitting.push(() => time.resize(innerHeight * renderer.getPixelRatio()));
// (the Cleave draws its stroke in the scene and runs its own instant; its sounds go to the sound, which is made further down)
// (what it says: how the Cleave is drawn; or, while the Shrine waits, how it is told which of its two)
// (and how wide it is to be, as it is vowed; and whether that is in Unlimited Void's wall or over it, if it stands)
// (ui/hand: COPY-AUDIT's words; the keys in them in <b>; the Void's overlap is shown by the barriers, not said)
let cutSay = 'Drag to cut', shrineSay = (r) => `<b>1</b> Slow &middot; <b>2</b> Fast &middot; <b>Scroll:</b> ${r} m`;
let bookSay = '<b>Tab</b> Spellbook', resetSay = { once: '<b>R</b> Reset', held: 'Hold to reset' };
const shrineTip = () => shrineSay(Math.round(shrine.size));
const giant = staff && !duelling && COLOSSUS ? createGiant({ air, world, ruin, fx, scene, wizards, heard: (what, o) => sound?.cue(what, o) }) : null;
const cleave = staff && !duelling ? createCleave({ air, world, ruin, fx, scene, camera, heard: (what, o) => sound?.cue(what, o) }) : null;
const purple = staff && !duelling ? createPurple({ air, world, ruin, fx, fire, scene, camera, heard: (what, o) => sound?.cue(what, o) }) : null;
const atomic = staff && !duelling ? createAtomic({ air, world, ruin, fx, fire, scene, camera, heard: (what, o) => sound?.cue(what, o) }) : null;
// Whoever is in the meadow and can be struck (entities.js): whoever plays, and whatever is called into it. The Ten
// Shadows call the first such thing: the Divine General, who is not theirs until they have brought him down (mahoraga.js).
const entities = createEntities();
const player = entities.add(createPlayer({ walker, heard: (what, o) => sound?.cue(what, o), why }));
why.mount(q.has('why'));
const mahoraga = staff && !duelling && !bossMode ? createMahoraga({ air, world, ruin, fx, fire, scene, camera, walker, entities, player, heard: (what, o) => sound?.cue(what, o), spells: { blast, hole, twister, purple, atomic, cleave, time, get ward() { return ward; }, get domain() { return domain; } }, grade, compile: (o) => renderer.compileAsync(o, camera, scene) }) : null;
const stand = spellsIn() ? createStand({ air, fx, world, ruin, entities, scene, camera, walker, heard: (what, o) => sound?.cue(what, o) }) : null;
// (whatever is theirs, known at a glance: the Warden's teal about it, ally-mark.js)
const allyMark = createAllyMark({ scene, world, entities });
// (ui/combat) where whoever plays stands on the screen, so that a great spell's name is never written over them
const cryA = new THREE.Vector3(), cryB = new THREE.Vector3();
const cry = createCry({ avoid: () => {
  if (!third) return null;
  cryA.copy(walker.feet).project(camera); cryB.copy(walker.feet).setY(walker.feet.y + 1.85).project(camera);
  if (cryA.z > 1 || cryB.z > 1) return null;
  const x = (cryA.x * 0.5 + 0.5) * innerWidth, y0 = (-cryA.y * 0.5 + 0.5) * innerHeight, y1 = (-cryB.y * 0.5 + 0.5) * innerHeight, w = Math.abs(y0 - y1) * 0.24;
  return { left: x - w, right: x + w, top: Math.min(y0, y1), bottom: Math.max(y0, y1) };
} });
const domain = spellsIn() ? createDomain({ air, world, fx, scene, camera, walker, entities, time, heard: (what, o) => sound?.cue(what, o), grade }) : null;
if (domain) { fitting.push(() => domain.resize(innerHeight * renderer.getPixelRatio())); domain.resize(innerHeight * renderer.getPixelRatio()); entities.between = (a, b) => domain.between(a, b); }
// (ui/hand) whether anything in the meadow is against whoever plays: then their hand stays out
function foeNear() { for (const e of entities.list) if (e.faction !== 'debris' && e.alive !== false && entities.hostile(player, e)) return true; return false; }
function spellsIn() { return Boolean(staff) && !duelling; }
// What is cut in stopped time hangs where it was cut, and falls when time moves: the Shrine's cuts, a Cleave's sheet (web.js)
const web = cleave ? createWeb({ fx, ruin, world, scene, camera, entities, player, cleave, heard: (what, o) => sound?.cue(what, o), thrift: () => grade.name.startsWith('low') }) : null;
// The Shrine (pmar's, from blendi/small-magic): a dome in which the Cleave cuts by itself, over and over (shrine.js)
// (how wide it was last vowed is kept, as the bar is: not while it is being looked into)
const shrine = cleave ? createShrine({ air, world, fx, ruin, scene, camera, cleave, web, keep: !capture && !testing, heard: (what, o) => sound?.cue(what, o), thrift: () => grade.name.startsWith('low') }) : null;
if (web) web.shrine = shrine;
// (while it waits to be called, where the wall of Unlimited Void stands is written on the ground, if it does)
if (shrine) shrine.voidAt = () => (domain?.isOpen && domain.full ? { x: domain.centre.x, z: domain.centre.z, r: domain.radius } : null);
// Unlimited Void and the Shrine open at once: they push on one another, and one has the place (clash.js)
const clash = domain && shrine ? createClash({ domain, shrine, fx, camera, time, heard: (what, o) => sound?.cue(what, o) }) : null;
if (domain) domain.clash = clash;
const spellScore = spellsIn() && !testing && !q.has('nosound') && !q.has('nomusic');
const ctx = () => sound?.ctx;
const hymn = spellScore ? createHymn({ ctx }) : null;
const anthem = spellScore ? createAnthem({ ctx }) : null;
const dirge = spellScore ? createDirge({ ctx, hit: 0, opens: 2.2, boost: 1.35 }) : null;
const gazeBeats = spellScore ? createGazeBeats({ ctx }) : null;
const spellCue = (what, o) => {
  hyperion?.cue(what, o);
  if (what === 'gaze' && (o?.what === 'pulse' || o?.what === 'wake')) {
    gazeBeats?.hit(o.what === 'wake' ? 0 : o.n, sound?.quiet ?? true);
    entities.harm({ kind: 'blow', at: gaze.ground, r: gaze.foot, amount: 20 });
  }
  if (what === 'gatherImpact') entities.harm({ kind: 'blow', at: new THREE.Vector3(o.x, o.y, o.z), r: 2.1 * o.R + 6, amount: 80 + o.R * 4, push: 18 });
  if (what === 'smite' && o?.what === 'strike') { entities.harm({ kind: 'shock', at: o.p, r: 3 + 9 * o.might, amount: 40 * o.might }); dragon?.area(o.p, 3 + 9 * o.might, 90 * o.might, 'lightning'); }
  sound?.cue(what, o);
};
const stared = { base: null, rise: 0, view: null };
const spearTip = new THREE.Vector3(), spearGrip = new THREE.Vector3();
const spellScene = { air, world, fx, ruin, scene, fire, camera, heard: spellCue };
const gather = spellsIn() ? createGather(spellScene) : null;
const zenith = spellsIn() ? createZenith(spellScene) : null;
const doom = !bossMode && spellsIn() ? createDoom({ ...spellScene, own: me, rival: other }) : null;
const gaze = spellsIn() ? createGaze(spellScene) : null;
const smite = spellsIn() ? createSmite(spellScene) : null;
const dragon = spellsIn() && !bossAsked && !bossMode ? await createDragon({ scene, world, walker, camera, fx, fire, ruin, time, heard: spellCue }) : null;
const ward = spellsIn() ? createWard(spellScene) : null;
const constellation = spellsIn() ? createConstellation(spellScene) : null;
const earth = spellsIn() ? createEarth({ ...spellScene, dragons: bossMode ? !q.has('pillars') : q.has('dragons') }) : null;
const vermilion = spellsIn() ? createVermilion(spellScene) : null;
if (vermilion) {
  const point = new THREE.Vector3(), ray = new THREE.Vector3();
  const enemy = () => entities.nearest(player, 100, walker.feet);
  const target = () => { const foe = enemy(); return foe ? point.copy(foe.pos).setY(foe.pos.y + foe.height * 0.5) : null; };
  vermilion.target = constellation.target = target;
  vermilion.hits = (a, b) => {
    const length = ray.subVectors(b, a).length();
    const hit = length > 0 ? entities.ray(a, ray.divideScalar(length), length, player) : null;
    return hit == null ? null : point.copy(a).addScaledVector(ray, hit);
  };
  vermilion.impact = (at) => entities.harm({ kind: 'shock', at, r: 2, amount: 8 });
  constellation.passed = (at, to, great, shot) => {
    const exclude = shot ? (shot.struckEntities ??= new Set()) : null;
    const hit = entities.harm({ kind: 'shock', at, to, r: great ? 2 : 0.5, amount: great ? 45 : 6, exclude });
    for (const e of hit) exclude?.add(e);
  };
  constellation.block = (a, b) => {
    const cell = ward.between(a, b, 1);
    return cell < 0 ? null : { at: ward.where(cell, new THREE.Vector3()), n: ward.normal(cell, new THREE.Vector3()) };
  };
  earth.rival = { get present() { return Boolean(enemy()); }, get feet() { return enemy().pos; } };
  earth.block = (a, b) => ward.between(a, b, 3) >= 0 || domain?.between(a, b);
  earth.impact = (at) => entities.harm({ kind: 'blow', at, r: 5, amount: 24, push: 22, lift: 8 });
  zenith.onLand = ({ at, might, reach }) => entities.harm({ kind: 'fire', at, r: reach, amount: 70 + 14 * might });
}
const doomSaid = doom ? ['me', 'rival'].map((w) => { const e = document.createElement('div'); e.className = `said ${w}`; e.hidden = true; document.body.appendChild(e); return { w, e, text: '' }; }) : [];
const doomDark = doom ? (() => { const e = document.createElement('div'); e.id = 'doom-dark'; e.hidden = true; renderer.domElement.after(e); return e; })() : null;
const saidAt = new THREE.Vector3();
let doomHoled = false;
const chant = shrine && !testing && !q.has('nosound') && !q.has('nomusic') ? createChant({ ctx: () => sound?.ctx }) : null;
// (who its cuts hurt: whatever in it is against whoever plays. The Divine General learns them as the Cleave's: mahoraga.js)
// (pushing on Unlimited Void from outside it, whoever is inside the Void's shell is kept from its cuts: clash.js)
// (and what they do to each is gathered a few frames at a time, and given it at once: a thing that adapts is shown the
// storm, as one thing, and not each of its thousands of cuts as too little to learn from)
const storm = new Map(), STORM_FRAMES = 12, STORM_MOST = 48;
function stormFlush(o, n) { storm.delete(o); if (n > 0 && o.alive && o.takes) o.takes({ kind: 'slash', phenomenon: 'shrine', amount: n, at: o.pos, dir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), push: 0, lift: 0, from: player, near: 1 }); }
if (shrine) shrine.victims = () => {
  for (const [o, g] of storm) if (++g.frames >= STORM_FRAMES || g.n >= STORM_MOST) stormFlush(o, g.n);
  const C = shrine.centre, R = shrine.radius, out = [], shut = clash?.outer ? domain.centre : null;
  for (const o of entities.list) {
    if (!o.alive || !o.takes || o === player || o.faction === 'debris' || !entities.hostile(player, o) || Math.hypot(o.pos.x - C.x, o.pos.z - C.z) > R || (shut && o.pos.distanceTo(shut) < domain.radius)) continue;
    out.push({ p: new THREE.Vector3(o.pos.x, o.pos.y + (o.height ?? 1.7) * 0.5, o.pos.z), hurt: (n) => { const g = storm.get(o) ?? storm.set(o, { n: 0, frames: 0 }).get(o); g.n += 6 * n; } });
  }
  return out;
};
if (shrine) shrine.victims = () => { const C = shrine.centre, R = shrine.radius, out = []; for (const o of entities.list) { if (!o.alive || !o.takes || o === player || !entities.hostile(player, o) || Math.hypot(o.pos.x - C.x, o.pos.z - C.z) > R) continue; out.push({ p: new THREE.Vector3(o.pos.x, o.pos.y + (o.height ?? 1.7) * 0.5, o.pos.z), hurt: (n) => o.takes({ kind: 'slash', phenomenon: 'slash', amount: 6 * n, at: o.pos, dir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), push: 0, lift: 0, from: player, near: 1 }) }); } return out; };
// Orvane, the Ashen King (king.js): called into the meadow from the book (or ?king), and no one's. His sounds are made in the
// game's own mix once there is one (`kingSound`, below).
let kingSound = null;
// (each King's domain meets Unlimited Void through a clash of its own, the same engine as the Shrine's: clash.js; and a
// heavy blow of his breaks whoever plays' concentration: spells.js `interrupt`)
// How whoever plays slips a blow (guard.js): Shift's dash, taken
// just before a blow lands. Whatever strikes them asks it first (the Ashen King's blows do).
const guard = createGuard({ player });
let lockOn = false;
const kings = staff && !duelling ? createKings({ guard, air, world, renderer, ruin, fx, fire, scene, camera, walker, entities, player, spells: { blast, hole, twister, purple, atomic, cleave, time, shrine, get cast() { return spells?.cast; }, get bolts() { return spells?.bolts ?? []; }, turnAside: (bolt, way) => spells?.turnAside?.(bolt, way) }, mahoraga, domain, cry, grade, compile: (o) => renderer.compileAsync(o, camera, scene), sfx: { cue: (w, o) => kingSound?.cue(w, o), stop: () => kingSound?.stop() },
  makeClash: (contender) => (domain ? createClash({ domain, shrine: contender, fx, camera, time, heard: (what, o) => sound?.cue(what, o) }) : null), interruptPlayer: () => spells?.interrupt?.() }) : null;
if (domain && kings) {
  const theShrine = clash;
  domain.clash = {
    get active() { return Boolean(theShrine?.active) || kings.clashActive; },
    push(side) { let r = false; if (theShrine?.active) r = theShrine.push(side) || r; for (const k of kings.all()) if (k.clashEngine?.active) r = k.clashEngine.push(side) || r; return r; },
    concede() { theShrine?.concede(); for (const k of kings.all()) k.clashEngine?.concede(); },
  };
}
{ const was = world.blockers; world.blockers = (f) => { was?.(f); entities.block(f); if (f === walker.feet) domain?.block(f, hop.t > 0); }; }
// Your life (ui/combat: src/combat-hud.js, a teal hairline low on the left, only while it is not full or something
// is against you), and the edges of the view red a moment when you are struck (not while felled: the fall drains the
// world instead). A fall to Orvane that ends the fight offers to call him again, at once.
const combat = duelling ? null : combatHud();
// (in Boss Mode a fall is the end of the fight, and the result says what next)
if (combat) { combat.camera = camera; combat.retry = bossAsked ? null : () => { retryKing = true; }; combat.early = Boolean(bossAsked); }
// (ui/playtest 2026-12-04: Mahoraga at their side has his bar under their life, and against them his chips in his own
// HUD: combat-hud.js, "an ally at your side", "Mahoraga against them")
if (combat && mahoraga) { combat.ally = mahoraga.ally; combat.foe = mahoraga.wild; }
// (his band and lines, the spell's name and the open fan yield to his hands, head and body when they come up under them:
// docs/UI-INTEGRATION.md 5. A boss of another kind gives its own points the same way.)
if (combat && kings) {
  // (a bone the rig no longer has, should it change, is left out from then on, never a throw a frame)
  const LIMBS = ['LHand', 'RHand', 'Head', 'Hips', 'LFoot', 'RFoot'], at = LIMBS.map(() => new THREE.Vector3()), out = LIMBS.map(() => null), gone = new Set();
  combat.keepClear = () => {
    const k = kings.first; if (!k || k.phase === 'idle') return null;
    for (let i = 0; i < LIMBS.length; i++) { out[i] = null; if (gone.has(i)) continue; try { out[i] = k.limb(LIMBS[i], at[i]); } catch { gone.add(i); } }
    return out;
  };
}
let retryKing = false;
const lifeShow = (() => {
  const hurt = document.getElementById('hurt');
  if (!combat) return null;
  let hitsWas = 0, red = 0;
  return (dt) => {
    const k = Math.max(0, Math.min(1, player.life / player.most)), want = entities.list.some((e) => e.faction !== 'debris' && entities.hostile(player, e));
    const K = kings?.first, lost = Boolean(K && K.seq === 'leave');
    combat.you(k, { felled: player.felled, since: player.since, fight: want, lost });
    if (retryKing && kings && kings.phase === 'idle' && !player.felled) { retryKing = false; kings.summon(walker.feet, walker.yaw, { skip: true }); }
    if (player.hits !== hitsWas) { hitsWas = player.hits; red = 1; }
    red = player.felled ? 0 : Math.max(0, red - dt * 1.8);
    if (hurt) hurt.style.opacity = red.toFixed(3);
  };
})();
// Which spells the staff carries, and on which keys (the bar), is the player's to choose, and is kept from one visit
// to the next, by the names the spells go by in the code.
const keptBar = !capture && !testing && !bossAsked, barKey = bossMode ? 'small-magic.bar.boss' : 'small-magic.bar';
const optInKey = 'small-magic.bar.new-spells-opt-in';
// (in Boss Mode, the boss's own nine, whatever they carry otherwise; and what they carry otherwise is left as it was kept)
let carried = bossAsked ? loadoutOf(bossAsked) : null;
try {
  let kept = keptBar ? JSON.parse(localStorage.getItem(barKey) ?? 'null') : null;
  // Earlier remixes placed these three in the first slots. Remove them once from an old saved bar;
  // after that, any of them deliberately assigned in the book stays assigned.
  if (Array.isArray(kept) && !bossMode && !localStorage.getItem(optInKey)) {
    if (['dragon', 'indra', 'shapeshifter'].every((id, i) => kept[i] === id)) {
      const oldDefault = ['dragon', 'indra', 'shapeshifter', 'fire', 'explosion', 'time', 'cleave', 'purple', 'atomic'];
      kept = oldDefault.every((id, i) => kept[i] === id) && kept.length === oldDefault.length ? [...AS_MADE] : kept.slice(3);
      for (const id of AS_MADE) if (kept.length < KEYS.length && !kept.includes(id)) kept.push(id);
      localStorage.setItem(barKey, JSON.stringify(kept));
    }
    localStorage.setItem(optInKey, '1');
  }
  if (Array.isArray(kept)) carried = kept.map((id) => SPELLS.findIndex((s) => s.key === id)).filter((i) => i >= 0);
} catch { /* nothing kept */ }
const onBar = (bar) => { spellsBar.set(bar); book?.set(bar); if (keptBar) try { localStorage.setItem(barKey, JSON.stringify(bar.map((i) => SPELLS[i].key))); if (!bossMode) localStorage.setItem(optInKey, '1'); } catch { /* nowhere to keep it */ } };
// The book of spells (book.js): the wizard's notebook, with his list of every spell there is, his study of the one
// pointed at, and those carried hanging from it on ribbons. Opened by Tab (or touchpad / View on a pad); its sounds
// are a menu's. It is the sandbox's, as the spell bar is. While it is up the number keys and the wheel are its own,
// not the spells' (`own`).
let bookSounds = 'paper', book = null, wheelHeld = false;
// (the keys spells are on, as they are said in a line; and the key one spell is on now, or its name if it is on none)
const keysSaid = () => { const n = spells?.bar.length ?? 0; return n > 11 ? '1 to 0, - and =' : n > 10 ? '1 to 0 and -' : n > 9 ? '1 to 0' : `1 to ${n}`; };
const keyOf = (key) => { const i = SPELLS.findIndex((s) => s.key === key), slot = spells?.bar.indexOf(i) ?? -1; return slot >= 0 ? KEYS[slot] : SPELLS[i]?.name ?? ''; };
const shapeshifter = staff && !duelling && !bossAsked && !bossMode ? createShapeshifter({ air, world, scene, camera, walker, me, entities, player, fx, fire, ruin, dragon, mahoraga, kings, dom: renderer.domElement, canOpen: () => begun && !paused && !menuUp && !deaf && !book?.shown }) : null;
const spells = staff && !duelling ? createSpells({ world, air, fx, fire, staff, beam, ruin, blast, hole, twister, time, cleave, giant, gather, zenith, doom, gaze, smite, ward, constellation, earth, vermilion, purple, atomic, mahoraga, dragon, shapeshifter, domain, shrine, clash, web, kings, entities, camera, walker, dom: renderer.domElement, carried, onBar, own: () => !hyperion?.outcome && !book?.shown && !shapeshifter?.active && !shapeshifter?.wheel && !paused && !menuUp && !deaf, gate: bossAsked ? (k, quiet) => bossFight?.allows(k, quiet) ?? true : null, onSelect: (i) => { spellsBar.select(i); book?.show(i); ({ gather: hymn, zenith: anthem, doom: dirge, gaze: gazeBeats, shrine: chant })[SPELLS[i]?.key]?.ready(); } }) : null;
if (spells) { spellsBar.set(spells.bar); book = createBook({ box: document.getElementById('book'), spells: SPELLS, bar: spells.bar, keys: KEYS, per: Number(q.get('leaf')) || undefined, runes: world.atlas?.image, tie: (slot, i) => spells.carry(slot, i), heard: (what) => sound?.cue('menu', { what: what === 'open' ? 'move' : what, set: bookSounds }) }); }
spellsBar.select(spells?.selected ?? 0);
// (what the book gives back is taken up, if it is not in hand already: -1 is nothing chosen)
const takeUp = (i) => { if (spells && i >= 0 && i !== spells.selected) spells.select(i); };
fitting.push(() => post.resize());
let bookW = innerWidth, bookH = innerHeight;
fitting.push(() => { if (innerWidth !== bookW || innerHeight !== bookH) { bookW = innerWidth; bookH = innerHeight; book?.resize(); } });
lap('staff');

// Sound. A film of the game is made with no clock and no sound card: then the sound is worked out alongside, frame by
// frame, only when it is asked for (?capture&sound=<seconds>).
// (If a browser will not make it, the game is played without: it is never a reason not to load.)
let onQuiet = null;
const sound = q.has('nosound') || (capture && !q.get('sound')) ? null : (() => { try { return createSound({ offline: capture ? Number(q.get('sound')) : 0, latency: q.get('latency') ?? (q.has('gym') ? 'balanced' : 'playback') }); } catch (e) { console.warn('no sound:', e); return null; } })();
kingSound = sound ? createKingSound({ sound, camera }) : null;
// The feel director, and the Gym (src/feel/): ?gym opens the Gym; ?feel turns the director on in an ordinary fight.
// Off (as made), the fight feels as it always did: nothing of the director runs.
const feelOn = Boolean(kings) && Boolean(spells) && (q.has('gym') || q.has('feel') || Boolean(bossAsked));
// (the director's own tools, its tuning panel and replay, are for ?gym / ?feel: in a boss fight a player has the director, not its keys)
const feelDev = feelOn && (q.has('gym') || q.has('feel'));
const director = createDirector({ sound, why });
// (the feel lab's sound kit, src/feel/sfx.js: its cues are only played by the director, which is off outside ?gym/?feel)
const feelSfx = registerSfx(director, sound);
if (feelOn) director.enable(true);
let skipDraw = false;
// (the interception verbs, an experiment of the Gym and ?feel: a gust turns his Rends and shards, G wards, the Cleave severs)
const intercept = feelOn ? createIntercept({ kings, spells, walker, fx }) : null;
intercept?.mount();
const gym = feelOn && q.has('gym') ? createGym({ kings, spells, walker, world, player, director, why, sound, fire, intercept, reset: () => resetMeadow() }) : null;
const feelPanel = feelDev ? createPanel({ director, here: () => ({ at: walker.feet.clone(), player: walker.feet.clone(), foe: kings?.first?.entity?.pos?.clone() ?? null, king: kings?.first ?? null }), anim: () => feelAnim }) : null;
gym?.mount();
// (the Gym's tools for looking at a moment: / the last 2 s again at 0.25×; ; the whole Gym at 0.25×, 0.1×, as it is;
// ' flips the drill's moment between its A and B variants. feel/replay.js, feel/panel.js)
const feelReplay = feelDev ? createReplay({ director, source: renderer.domElement }) : null;
if (feelDev) addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (feelReplay.key(e.code)) return;
  if (e.code === 'Backslash') feelPanel.toggle(gym?.drill.moment);
  else if (e.code === 'Slash') feelReplay.toggle();
  else if (e.code === 'Semicolon') feelPanel.review();
  else if (e.code === 'Quote' && gym) feelPanel.flip(gym.drill.moment);
});
// (feel/anim: the Warden's body answers the fight, in the Gym and ?feel only)
const feelAnim = feelOn && me ? createFeelAnim({ me, walker, spells, guard, kings }) : null;
// (the feel vfx: the shapes the moments are seen as, src/feel/vfx.js; its shaders built once he is ready)
// (feel/motion2: the yaw gate, her afterimages for the eye's clearance, his shake; made before the vfx so it sees its ghosts)
const motion = feelOn ? createMotion({ director, walker, wizards, kings }) : null;
const vfx = feelOn ? createVfx({ scene, director, wizards, me, world, fx, kings, post }) : null;
if (vfx) kings.whenReady?.then(() => vfx.warm(camera));
if (sound && !capture) {
  for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => sound.wake());
  addEventListener('keydown', (e) => { if (e.code === 'KeyM') { sound.quiet = !sound.quiet; onQuiet?.(sound.quiet); chant?.setQuiet(sound.quiet); } });
}

// (what is thrown, he can see coming)
if (spells) mahoraga?.attach(spells);
domain?.attach({ blast, purple, atomic, cleave });
if (sound && spells) spells.hear = (what, o) => sound.cue(what, o);

// The duel: you and the other wizard, by the same rules.
const duel = duelling && me && other ? createDuel({ world, air, fx, scene, camera, walker, staff, me, other, sound, dom: capture ? null : renderer.domElement, view: () => third, skill: q.has('bot') ? Math.min(1, Math.max(0, Number(q.get('bot')))) : 0.2, calm: q.has('calm') || testing, asleep: q.has('asleep'), dev, set: q.get('rules') ?? 'duel' }) : null;
// Another player to fight, where the game is played on Patch (net.js); what the page does about it is said further down.
let onNet = null;
const net = duel ? createNet({ duel, onChange: (s) => onNet?.(s) }) : null;
if (duel) { document.getElementById('spells').hidden = true; const h = document.getElementById('hint'); if (h) h.innerHTML = `WASD move &middot; Space jumps, again in the air &middot; Shift dashes, upward with Space<br>Left button throws fire, hold for more &middot; Right button wards &middot; F raises a wall &middot; Q or the wheel sets an explosion &middot; hold E for frost${dev ? ' &middot; T calms or stills the rival' : ''} &middot; V changes the view &middot; P pauses &middot; H hides this${dev ? '<br>5 6 7 8 9 0 change the rules' : ''}`; }

// The one clock. Everything that moves is a function of it; `pace` is how fast it runs (1 as a rule).
const clock = { pace: 1 };
let padCast = false, vowFor = 0;
let free = null;
let shaking = 0;
const kingShockAt = new THREE.Vector3(), blastAt = new THREE.Vector3(), behind = new THREE.Vector3(), anchor = new THREE.Vector3(), feelLag = new THREE.Vector3(), feelBack = new THREE.Vector3(), eyeAt = { position: new THREE.Vector3() }, eyeWay = new THREE.Vector3();
// The sandbox put back as it was: the buildings raised again, every tree standing, the ground unburnt and unfrozen,
// the earth untorn, no fire anywhere, nothing in the air. Whoever plays stays where they stand. (R, or the top button held.)
const state0 = world.state.data.slice(), woods0 = world.trees.map((t) => (t ? [t.burnt ?? 0, t.frost ?? 0] : null));
// (ui/hand) What they are told, one thing at a time and only when it is wanted (UI-LANGUAGE 1): the book of spells
// once, six seconds into their first play, if they have not opened it; resetting the meadow once, after it has
// taken a beating (neither while something is against them); the Cleave's "Drag to cut" until the first cut; the
// Shrine's choice while it is being made; a pad's reset while it is held. Low on the left, over a feathered ink wash, clear of the figure and of the hand.
const promptEl = document.getElementById('prompt');
const toldOnce = (() => { try { return keptBar ? JSON.parse(localStorage.getItem('small-magic.told') ?? '{}') : {}; } catch { return {}; } })();
const tell = (what) => { if (toldOnce[what]) return; toldOnce[what] = 1; if (keptBar) try { localStorage.setItem('small-magic.told', JSON.stringify(toldOnce)); } catch { /* nowhere to keep it */ } };
const promptsOn = Boolean(promptEl) && !duel && Boolean(spells) && !capture && !bossAsked && !bossMode;
const prompt = { html: '', g: -1, playing: 0, bookFor: 0, resetFor: 0 };
function sayPrompt(dt, hold) {
  if (book?.shown) tell('book');
  if (cleave?.phase === 'strike') tell('cut');
  let html = '';
  if (begun && !paused && !menuUp && !book?.shown) {
    prompt.playing += dt;
    if (shrine?.phase === 'choose') html = shrineTip();
    else if (cleave?.phase === 'aim' && !toldOnce.cut) html = cutSay;
    else if (hold > 0.02) html = resetSay.held;
    // (nothing taught while something is against them: the fight is theirs)
    else if (foeNear()) html = '';
    else if (!toldOnce.book && prompt.playing > 6) { prompt.bookFor += dt; if (prompt.bookFor > 5) tell('book'); else html = bookSay; }
    else if (!toldOnce.reset && spells.threw >= 12) { prompt.resetFor += dt; if (prompt.resetFor > 5) tell('reset'); else html = resetSay.once; }
  }
  if (html !== prompt.html) { prompt.html = html; if (html) promptEl.querySelector('.say').innerHTML = html; promptEl.classList.toggle('on', Boolean(html)); }
  const g = hold > 0.02 ? Math.round(hold * 50) / 50 : 0;
  if (g !== prompt.g) { prompt.g = g; promptEl.style.setProperty('--g', g); }
}
// ?king: the shard of the burnt crown in hand; ?king=fight, 2 or 3: he is called up at once, at that point of his fight
if (!bossMode && q.has('king') && spells && kings) {
  const i = SPELLS.findIndex((x) => x.key === 'king');
  if (!spells.bar.includes(i)) spells.carry(spells.bar.length - 1, i);
  spells.select(i);
  // (fight: as he comes; 2: half his life gone, his interest up; 3: badly hurt and serious; mirror: and another of him)
  const st = { fight: [1, 0], 1: [1, 0], 2: [0.5, 0.45], 3: [0.3, 0.8], mirror: [1, 0.5] }[q.get('king')];
  if (st) kings.whenReady.then(() => { kings.summon(walker.feet, walker.yaw, { skip: true, life: st[0], mood: st[1] }); if (q.get('king') === 'mirror') kings.rival().whenReady.then((b) => b && kings.second.summon(walker.feet, walker.yaw + 2.2, { skip: true, mood: 0.5 })); });
}
const wideQ = new THREE.Quaternion(), wideM = new THREE.Matrix4();
function resetMeadow() {
  if (!spells || duel) return;
  tell('reset');
  shapeshifter?.clear();
  spells.reset();
  dragon?.clear();
  stand?.clear(); cry?.clear(); combat?.clear(); retryKing = false; allyMark.clear(); storm.clear();
  // (the feel lab's state, all of it, at once: nothing of a moment outlives the meadow it was in; GPT review, P2)
  if (feelOn) { director.clear(); vfx?.clear(); intercept?.clear?.(); feelAnim?.clear?.(); }
  time.forget();
  // (the ground first, filled where it was dug: then what stands on it is put back)
  world.unboil(); world.unbare(0);
  ruin?.reset();
  fire.reset();
  world.state.data.set(state0); world.state.touch();
  world.trees.forEach((t, i) => { if (!t || !woods0[i]) return; t.burnt = woods0[i][0]; t.frost = woods0[i][1]; t.burning = 0; t.warm = 0; t.shake = 0; world.treeChanged(t); });
  player.clear();
}
// The boss fight, in Boss Mode: the meadow put back, the boss called, what happens tallied, the end found (boss-mode.js)
let bossUi = null;
const bossFight = bossAsked && spells && kings && mahoraga ? createBossFight({ kings, mahoraga, walker, world, player, why, spells, time, cleave, atomic, domain, shrine, twister, hole, blast, purple, reset: resetMeadow, onEnd: (r) => bossUi?.ended(r), refused: (k, st) => bossUi?.refused(k, st) }) : null;
// (and what of the spells is resting, spent or waiting for an opening, laid over the spell hand)
const outline = spellsIn() && (kings || mahoraga) ? createOutline() : null, OUTLINE = { orvane: 0xffb347, mahoraga: 0xffd27a };
const limitsHud = bossFight ? createLimitsHud({ box: document.getElementById('spells'), fight: bossFight, spells: SPELLS }) : null;
// The sandbox has the duel's dash: the same bound on a gust, as far and as fast (duel.js, RULES.dash), upward with a
// jump held, and one to spend at a time. Shift, or the right one of a pad's four. It has no medallion: it is not a spell.
// The Warden goes otherwise: not on a gust but by the dark itself, so fast that he is left behind himself, afterimages
// of him in teal light along the way he went, a streak of it and of dusk where he passed, and a ring of it at each end.
const flight = { clock: 0, space: -9, mote: 0 }, turnTo = { k: 0, off: 0 }, orderTip = { say: '', left: 0 };
let dashAsked = false;
const cutSeen = {};
// (the sandbox keeps two dashes, each back `every` s after it is spent; the duel keeps its own, RULES.dash)
const HOP = { most: 2, every: 1.4 }, SPAM_AFTER = 0.1;
const hop = { t: 0, way: [0, 0], up: 0, far: 0, wait: 0, n: HOP.most, since: 9, shade: 0 }, HOP_COLOUR = shades ? [0.3, 0.92, 0.85] : [0.75, 0.95, 1];
if (bossMode && spells) {
  say('Waking Hyperion');
  await turn();
  try {
    const { createHyperion } = await import('./hyperion.js');
    hyperion = await createHyperion({ air, world, scene, fx, fire, ruin, camera, renderer, walker, spells, blast, cleave, constellation, vermilion, earth, zenith, gaze, smite, time, sound, withMusic: spellScore, level, dash: () => hop, ended: (r) => bossUi?.ended(r) });
    walker.kit = RULES.move;
    time.only = 4;
    zenith.frees = true;
  } catch (e) {
    lack('Hyperion could not load. Leave to the title to try again.');
    console.error('Could not load Hyperion', e);
  }
}
function retryHyperion() { location.reload(); }
function requestReset() {
  if (!hyperion) { if (!bossMode) resetMeadow(); return; }
  if (hyperion.outcome) retryHyperion();
}

function stepRing(f, big = 1) {
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.5 * big, y: f.y + 0.12, z: f.z + Math.sin(a) * 0.5 * big, vx: Math.cos(a) * 3 * big, vy: 0.3, vz: Math.sin(a) * 3 * big, life: 0.45, size: [0.24, 0.3], colour: HOP_COLOUR }); }
  for (let i = 0; i < 18; i++) fx.spawn({ kind: 5, x: f.x + fx.rnd(0.3), y: f.y + 0.2 + Math.random() * 1.4, z: f.z + fx.rnd(0.3), vx: fx.rnd(5) * big, vy: 1 + Math.random() * 3, vz: fx.rnd(5) * big, life: 0.3 + 0.3 * Math.random(), size: [0.02, 0.02], colour: [0.7, 1, 0.95], alpha: 0.8, rot: 20 + 30 * Math.random() });
  fx.spawn({ kind: 6, x: f.x, y: f.y + 0.9, z: f.z, life: 0.35, size: [2.2 * big, 1.2], colour: [0.2, 0.75, 0.7], alpha: 0.3 });
}
// A warning of his is never hidden by her own dash: while one is up (a 'tell': his glint, the crescent's line, the
// Verdict's mark, until its blow is due), the dash's afterimages, wisps, streaks and motes are not drawn where they
// would lie between the eye and him, over his figure on the screen (the feel director's own afterimages step back by
// the same rule, src/feel/vfx.js stepBack).
const warnUp = { clock: 0, until: -1, drawn: 0, held: 0 }, coverA = new THREE.Vector3(), coverB = new THREE.Vector3(), coverP = new THREE.Vector3();
feelBus.on('tell', (d) => { warnUp.until = Math.max(warnUp.until, warnUp.clock + (d?.eta ?? 0.4) + 0.08); });
/** Whether something of hers about `p` (within `r` m) would be drawn over him while a warning of his is up. */
function coversHim(p, r = 1.1) {
  if (warnUp.clock > warnUp.until) return false;
  const k = kings?.first?.entity;
  if (!k?.alive) return false;
  const kp = k.pos, dk = camera.position.distanceTo(kp), dp = camera.position.distanceTo(p);
  if (dp >= dk + 0.6) return false;
  const t = Math.tan((camera.fov * Math.PI) / 360), asp = camera.aspect;
  coverP.copy(p).project(camera); coverA.copy(kp).setY(kp.y + 0.1).project(camera); coverB.copy(kp).setY(kp.y + (k.height ?? 3)).project(camera);
  const px = coverP.x * asp, py = coverP.y, ax = coverA.x * asp, ay = coverA.y, bx = coverB.x * asp - ax, by = coverB.y - ay;
  const u = Math.min(1, Math.max(0, ((px - ax) * bx + (py - ay) * by) / Math.max(bx * bx + by * by, 1e-8)));
  // (his figure, arms and all, ~1 m about his line; and the reach of what she leaves, `r`, both as the eye sees them)
  const over = Math.hypot(px - ax - bx * u, py - ay - by * u) < 1.0 / (Math.max(dk, 0.5) * t) + r / (Math.max(dp, 0.5) * t);
  if (over) warnUp.held++; else warnUp.drawn++;
  return over;
}
function gustOn(dt, inp) {
  const D = RULES.dash;
  const drop = Boolean(hyperion && inp.drop && !book?.shown && !walker.grounded && walker.aloft == null && !spells.casting);
  if (hyperion && inp.rise) { inp.dash = true; inp.jumpHeld = true; }
  if (drop) inp.dash = true;
  warnUp.clock += dt;
  if (!hyperion) {
    if (hop.n < HOP.most) { hop.wait -= dt; if (hop.wait <= 0) { hop.n++; hop.wait = hop.n < HOP.most ? HOP.every : 0; } }
    if (dashAsked && !paused && !(inp.dash && hop.t <= 0 && hop.n > 0)) why.dash({ ok: false, why: !inp.dash ? 'locked (held, felled, casting, aiming or a menu)' : hop.t > 0 ? 'already dashing' : `no dash ready (${hop.wait.toFixed(1)} s)`, n: hop.n, most: HOP.most, wait: hop.wait });
  }
  // (against Hyperion the dashes are free, and a new one may begin a moment into the last: they can be spammed)
  if (inp.dash && (hop.t <= 0 || (hyperion && hop.t < RULES.dash.takes - SPAM_AFTER)) && (hyperion || hop.n > 0) && !paused) {
    const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw), x = inp.move.y * sy - inp.move.x * cy, z = inp.move.y * cy + inp.move.x * sy, l = Math.hypot(x, z);
    if (drop) { hop.up = -1; hop.way = [0, 0]; hop.far = D.up; }
    else if (inp.jumpHeld) { hop.up = l > 0.1 ? 0.87 : 1; hop.way = l > 0.1 ? [(x / l) * 0.5, (z / l) * 0.5] : [0, 0]; hop.far = D.up; }
    else { hop.up = 0; hop.way = l > 0.1 ? [x / l, z / l] : [sy, cy]; hop.far = D.far; }
    hop.t = D.takes;
    if (!hyperion) { hop.n--; if (hop.wait <= 0) hop.wait = HOP.every; } else hyperion.dashed();
    guard.dashed(walker.feet.clone()); player.slip(GUARD.DODGE);
    feelBus.emit('dash', { at: walker.feet.clone(), way: hop.way.slice(), up: hop.up, player: walker.feet.clone(), foe: kings?.first?.entity?.pos?.clone() ?? null });
    why.dash({ ok: true, n: hop.n, most: HOP.most, wait: hop.wait });
    // (where he left: a ring of runes, and the grass's leaves thrown up)
    const f = walker.feet;
    // (under the feel director the dash is seen by its few stepped afterimages, src/feel/vfx.js: not these)
    const quiet = feelBus.owns('dash') || coversHim(coverP.copy(f).setY(f.y + 0.9));
    if (shades && !quiet) { stepRing(f); if (me?.body.visible) shades.spawn(me, 0.55); hop.shade = 0; }
    else if (!shades && !quiet) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.7, y: f.y + 0.25, z: f.z + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: 0.8, vz: Math.sin(a) * 1.5, life: 0.5, size: [0.2, 0.3], colour: HOP_COLOUR }); }
    if (!quiet) for (let i = 0; i < 14; i++) fx.spawn({ kind: 4, x: f.x + fx.rnd(0.5), y: f.y + 0.2, z: f.z + fx.rnd(0.5), vx: -hop.way[0] * 3 + fx.rnd(2), vy: 2 + 2 * Math.random(), vz: -hop.way[1] * 3 + fx.rnd(2), life: 0.9 + 0.6 * Math.random(), size: [0.07, 0.07], colour: [0.36, 0.7, 0.24], grav: -6, drag: 1, spin: fx.rnd(8) });
    sound?.cue(shades ? 'wardenStep' : 'windThrow', { charge: 0 });
  }
  // (a jump asked inside the dash (kept: player.js) lets go of its last 0.09 s, where it carries him 4 cm (0.5 % of its
  // way): he goes up out of its tail, with its carry, rather than hanging there (the Verdict's crescent comes 0.15 s
  // after a perfect slip's dash would let go: a slip then a vault is a real answer to it, at every frame rate))
  if (hop.t > 0 && hop.up === 0 && walker.asked > 0 && hop.t <= D.takes * 0.18) hop.t = Math.min(hop.t, 1e-6);
  if (hop.t > 0) {
    // (fastest as it takes him, easing as it sets him down; he does not fall while it has him. Each frame carries him
    // the whole of the way the gust covers in that time, (t/T)^3 of `far` left at t, not its speed at the frame's start
    // times dt: that over-ran at low frame rates, 8.8 m at 30 Hz against 8.2 at 144 (feel/verdict))
    const u0 = hop.t / D.takes, u1 = Math.max(0, hop.t - dt) / D.takes, step = hop.far * (u0 * u0 * u0 - u1 * u1 * u1);
    const sp = dt > 0 ? step / dt : 0, f = walker.feet;
    walker.shove(hop.way[0] * step, hop.way[1] * step);
    f.y += hop.up * step; walker.vel.y = 0; walker.hang = true;
    if (hop.up < 0) {
      const ground = (world.walk ?? world.ground)(f.x, f.z, f.y);
      if (f.y <= ground) { f.y = ground; walker.grounded = true; hop.t = dt; }
    }
    if (hop.up > 0) walker.grounded = false;
    // (the gust he rides is seen: a ribbon of light and moving air where he has just been)
    // (under the feel director, none of it: the dash is seen by its stepped afterimages, src/feel/vfx.js; nor over him
    // while a warning of his is up)
    const quiet = feelBus.owns('dash') || coversHim(coverP.copy(f).setY(f.y + 0.9));
    for (let q = Math.max(2, sp * dt * 7); q > 0; q--) {
      const back = Math.random() * sp * dt, x = f.x - hop.way[0] * back, z = f.z - hop.way[1] * back, y = f.y + 0.25 + 1.5 * Math.random();
      if (!quiet) fx.spawn({ kind: 3, x: x + fx.rnd(0.25), y, z: z + fx.rnd(0.25), vx: hop.way[0] * 2 + fx.rnd(0.6), vy: fx.rnd(0.6), vz: hop.way[1] * 2 + fx.rnd(0.6), life: 0.45 + 0.4 * Math.random(), size: [0.14, 0.03], colour: HOP_COLOUR });
      if (!quiet && q % 2 < 1) fx.spawn({ kind: 5, x, y, z, vx: hop.way[0] * 20, vy: 0, vz: hop.way[1] * 20, life: 0.22 + 0.15 * Math.random(), size: [0.016, 0.016], colour: [0.92, 1, 0.96], alpha: 0.6, rot: 30 + 30 * Math.random() });
    }
    if (!quiet) fx.spawn({ kind: 6, x: f.x, y: f.y + 1.0, z: f.z, life: 0.32, size: [1.5, 0.5], colour: HOP_COLOUR, alpha: 0.22 });
    // (an afterimage of him every few hundredths of a second, each fading; and dark motes, like dusk shaken off)
    if (shades && !quiet) {
      hop.shade -= dt;
      if (hop.shade <= 0 && me?.body.visible) { shades.spawn(me, 0.42); hop.shade = 0.035; }
      for (let i = 0; i < 3; i++) fx.spawn({ kind: 4, x: f.x + fx.rnd(0.3), y: f.y + 0.3 + Math.random() * 1.2, z: f.z + fx.rnd(0.3), vx: -hop.way[0] * 2 + fx.rnd(1), vy: 0.5 + Math.random(), vz: -hop.way[1] * 2 + fx.rnd(1), life: 0.5 + 0.4 * Math.random(), size: [0.045, 0.045], colour: [0.03, 0.08, 0.08], grav: -5, drag: 1.5, spin: fx.rnd(6) });
    }
  }
  const rode = hop.t; hop.t = Math.max(0, hop.t - dt);
  // (as it sets him down he keeps some of its speed: a jump made then goes far)
  if (rode > 0 && hop.t <= 0 && shades && !feelBus.owns('dash') && !coversHim(coverP.copy(walker.feet).setY(walker.feet.y + 0.9))) stepRing(walker.feet, 0.7);
  if (rode > 0 && hop.t <= 0) { walker.vel.x += hop.way[0] * D.carry; walker.vel.z += hop.way[1] * D.carry; if (hop.up > 0) walker.vel.y = 2; walker.hang = false; }
  hop.since = hop.t > 0 ? 0 : hop.since + dt;
}
// The World, as time is called: the eye is brought round before them and low, so that they are seen against the gold with
// it risen at their back; and back behind them as the ring goes out. (Called again soon after, the eye stays where it is.)
const cine = { view: { k: 0, eye: new THREE.Vector3(), target: new THREE.Vector3() }, cues: '' };
function cineView(dt) {
  const v = cine.view, called = time.called, on = third && me && !free && called >= 0 && !time.again;
  const want = on ? 1 : time.stopped && time.stillFor < 0.28 && v.k > 0.5 ? 1 : 0;
  v.k += (want - v.k) * Math.min(1, dt * (want ? 9 : 5.5));
  // (cut back, not carried: behind the ring, as all of it is turned about)
  if (v.k < 0.004 || (!on && time.stopped && want === 0)) v.k = 0;
  if (v.k > 0) {
    const f = walker.feet, u = called >= 0 ? Math.min(1, called / CALL) : 1, sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw), side = 1.5 - 1.1 * u, far = 4.7 - 0.5 * u;
    v.eye.set(f.x + sy * far + cy * side, Math.max(world.ground(f.x + sy * far + cy * side, f.z + cy * far - sy * side) + 0.35, f.y + 0.5), f.z + cy * far - sy * side);
    v.target.set(f.x, f.y + 1.75 + 0.2 * u, f.z);
    // (nothing between)
    if (ruin) { eyeWay.subVectors(v.eye, v.target); const d = eyeWay.length(), hit = ruin.ray(v.target, eyeWay.divideScalar(d), d); if (hit !== null) v.eye.copy(v.target).addScaledVector(eyeWay, Math.max(1.2, hit - 0.25)); }
  }
  return v;
}
/** The stance whoever plays is in for a spell that has one of its own (wizard.js): which, how far through it. */
/** The small mark over the foe the eye is kept on (X): a diamond of ember, drawn where they are seen. */
const lockEl = typeof document !== 'undefined' ? Object.assign(document.createElement('div'), { id: 'lock-mark' }) : null;
if (lockEl) { lockEl.style.cssText = 'position:fixed;left:0;top:0;width:1.3vh;height:1.3vh;margin:-0.65vh 0 0 -0.65vh;border:0.22vh solid rgba(255,170,90,0.9);transform:rotate(45deg);pointer-events:none;z-index:3;display:none;box-shadow:0 0 0.8vh rgba(255,110,30,0.7)'; document.body.appendChild(lockEl); }
const lockP = new THREE.Vector3();
function lockMark(t) {
  if (!lockEl) return;
  if (!t) { lockEl.style.display = 'none'; return; }
  lockP.set(t.x, t.y, t.z).project(camera);
  if (lockP.z > 1 || Math.abs(lockP.x) > 1.1 || Math.abs(lockP.y) > 1.1) { lockEl.style.display = 'none'; return; }
  lockEl.style.display = 'block'; lockEl.style.left = `${(lockP.x * 0.5 + 0.5) * innerWidth}px`; lockEl.style.top = `${(-lockP.y * 0.5 + 0.5) * innerHeight}px`;
}
function stanceNow() {
  if (domain?.stance) return domain.stance;
  if (stand && stand.sign > 0) return { key: 'world', t: time.called >= 0 ? (time.again ? time.called * 2.2 : time.called) : 1.2 + time.stillFor, k: time.stopped && time.stillFor > 0.9 ? 0 : 1 };
  return null;
}
// (light added over the picture leaves its alpha as it was: in stopped time that says what keeps its own colours, page.js `zown`)
function keepAlpha(root) { root.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m.blending === THREE.AdditiveBlending) Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); }); }
function standUpdate(dt, bid) {
  for (const what of time.cues) {
    if (what === 'call' || what === 'callAgain') { stand.rise(what === 'callAgain'); cry.say(what === 'call' ? 'world' : 'worldAgain'); }
    else if (what === 'resume') cry.say('moves');
    else if (what === 'go' || what === 'gone') { stand.leave(); if (what === 'gone') stand.clear(); }
    else if (what.startsWith('second')) cry.second(Number(what.slice(6)));
  }
  for (const what of domain?.cues.splice(0) ?? []) cry.say(what);
  for (const what of shrine?.cues.splice(0) ?? []) cry.say(what);
  for (const what of clash?.cues.splice(0) ?? []) cry.say(what);
  stand.update(dt, { time, strikeDown: bid, seen: third && Boolean(me), cine: cine.view.k });
}
function tick(dt) {
  dt = Math.min(dt, 1 / 20);
  motion?.begin(); // (feel/motion2: what turned the view since the last frame, not the player's look)
  // (the Gym looked at slowly: everything, the player and the director too, at review speed)
  if (feelOn) dt *= director.review;
  // (a blast all but stops time for the instant it lands)
  // (and the spell of time stops it, and winds it back)
  // (and the Cleave stops it for its instant)
  // (and the book of spells all but stops it for as long as it is up)
  // (the director's own slowing of the world, taken once for the frame: the player's body and magic run outside it, so
  // it is divided back out with this same value, never with one that changed during the frame (GPT review, P1))
  const dirPace = Math.max(0.01, director.pace);
  const pace = dirPace * clock.pace * (hyperion?.titanSlam.pace ?? 1) * (gather?.pace ?? 1) * (zenith?.pace ?? 1) * (doom?.pace ?? 1) * (gaze?.pace ?? 1) * (smite?.pace ?? 1) * blast.pace * hole.pace * time.pace * (cleave?.pace ?? 1) * (giant?.pace ?? 1) * (purple?.pace ?? 1) * (atomic?.pace ?? 1) * (mahoraga?.pace ?? 1) * (kings?.pace ?? 1) * (domain?.pace ?? 1) * (book?.pace ?? 1), back = time.back;
  // (a singularity opens the eye wider)
  const fovNow = world.fov + director.fov + (hyperion?.titanFight.zoom ?? 0) + (hyperion?.titanShock.fov ?? 0) + (gather?.fov ?? 0) + (zenith?.fov ?? 0) + (doom?.fov ?? 0) + (gaze?.fov ?? 0) + (smite?.fov ?? 0) + hole.fov + (duel?.fov ?? 0) + (cleave?.fov ?? 0) + (giant?.fov ?? 0) + (purple?.fov ?? 0) + (atomic?.fov ?? 0) + (mahoraga?.fov ?? 0) + (kings?.fov ?? 0) + time.fov + (domain?.fov ?? 0) + (shrine?.fov ?? 0) + (duel ? 0 : 9 * Math.sin(Math.PI * Math.min(1, hop.t / RULES.dash.takes)) * (feelOn ? director.dashFov : 1));
  if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  air.uniforms.uNow.value += dt * pace - dt * back;
  // (flying, a pad's d-pad down sinks him rather than drawing the eye in)
  input.flying = walker.flying;
  input.airborne = Boolean(hyperion && !walker.grounded);
  const inp = input.read(dt);
  shapeshifter?.handleInput(inp);
  dashAsked = Boolean(inp.dash) && !duel;
  if (deaf) { inp.drop = inp.dash = false; inp.move.x = inp.move.y = 0; inp.look.x = inp.look.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.cast = null; inp.spell = 0; inp.zoom = 0; inp.vow = 0; inp.duel = null; inp.view = false; inp.book = inp.bookHit = false; }
  if (hyperion?.outcome === 'lost') {
    inp.move.x = inp.move.y = 0; inp.cast = false; inp.spell = 0;
    inp.jump = inp.jumpHeld = inp.dash = inp.drop = inp.bookHit = false;
  }
  if (inp.view && me && !shapeshifter?.active) third = !third;
  if (shapeshifter?.active) third = true;
  // (the dodge's clock; and the eye kept on the foe, or let go)
  guard.update(time.stopped ? dt : dt * pace);
  if (guard.takeRefund()) { hop.n = Math.min(HOP.most, hop.n + 1); if (hop.n >= HOP.most) hop.wait = 0; }
  if (inp.lock && !deaf) lockOn = !lockOn;
  duel?.shape(inp);
  // (the book of spells: while it is up the mouse moves its point of light and the view holds still, and nothing is
  // cast under it. It does not break in on a spell that has the look to itself. What it gives back is in hand.)
  if (book && spells) {
    const kept = Boolean(cleave?.locked || giant?.locked || atomic?.locked || zenith?.locked || doom?.locked), up = book.shown;
    // (Boss Mode: the book is sealed, and says so)
    if ((bossAsked || bossMode) && inp.bookHit && !kept && !book.shown) bossUi?.sealed();
    takeUp(book.hold(false, Boolean(inp.bookHit) && !kept && !bossAsked && !bossMode, spells.selected, dt));
    // (its wheel of keys: held up by the right button of the mouse)
    if (!book.shown) wheelHeld = false;
    takeUp(book.wheel(wheelHeld));
    // (and a pad: steps through it, takes up, asks which key, shuts it; the shoulders turn its leaves. Not in the
    // frame it was opened in: what opened it is not also a step in it)
    if (up && book.shown) takeUp(book.pad({ nav: inp.nav, ok: inp.ok, back: inp.back, alt: inp.alt, leaf: inp.cast !== null ? inp.spell : 0 }));
    // (The frame it is put away in is the book's still: nothing is jumped, dashed or cast by what put it away. And
    // a button of a pad still down then is nothing until it has been let go.)
    if (up && !book.shown) { inp.jump = false; inp.dash = false; if (inp.cast !== null) inp.cast = false; if (inp.ok || inp.back || inp.alt) input.hush = true; }
    input.raw = book.shown;
    if (book.steer(inp.mouse?.x ?? 0, inp.mouse?.y ?? 0, null, dt)) { inp.look.x = 0; inp.look.y = 0; inp.jump = false; inp.dash = false; inp.strafe = false; inp.spell = 0; inp.zoom = 0; if (inp.cast !== null) { inp.cast = false; inp.move.x = 0; inp.move.y = 0; } spells.cancelHold(); }
    book.update(dt);
  }
  // (what holds him where he is holds the shoulders too: a spell is not changed out from under the sign being made)
  if (cleave?.locked || giant?.locked || (atomic?.locked && !spells?.primed) || mahoraga?.locked || domain?.locked || kings?.locked) inp.spell = 0;
  if (inp.cast !== null && spells) { if (inp.cast !== padCast) { padCast = inp.cast; if (padCast) spells.press(); else spells.release(); } if (inp.pick && shrine?.phase === 'choose') shrine.choose(inp.pick < 0 ? 0 : 1); if (inp.spell) { if (shrine?.phase === 'choose') shrine.choose(inp.spell < 0 ? 0 : 1); else spells.step(inp.spell); } }
  // (while the Shrine waits, a pad's d-pad up and down vows it wider and narrower: a step as it is struck, and on, held)
  if (shrine?.phase === 'choose' && inp.vow) { vowFor += dt; if (vowFor === dt) shrine.vow(inp.vow * 2); else if (vowFor > 0.3) shrine.vow(inp.vow * 12 * dt); } else vowFor = 0;
  if (inp.any) sound?.wake();
  // (time is let move again from anywhere, with anything in hand; with Time in hand, the right button bids The World strike)
  // (T: their own time stop is always theirs to end, held or not; starting one is as it was, and Boss Mode's limit on it)
  if (inp.timeKey && !deaf && spells && !book?.shown && (time.stopped || (!player.locked && !player.felled && !mahoraga?.locked && !domain?.locked && SPELLS[spells.selected]?.key === 'time' && (!bossFight || bossFight.allows('time'))))) time.toggle();
  if (spells) spells.alternate = !book?.shown && !paused && !deaf && inp.strafe;
  if (ward?.steer(inp.look.x, inp.look.y) || constellation?.steer(inp.look.x, inp.look.y)) inp.look.x = inp.look.y = 0;
  { const busy = Boolean(gaze?.busy) || Boolean(smite?.busy && smite.phase !== 'after');
    // (held open, it carries him up: five metres over where he stood, or over where he was in the air; he hangs
    // there, rising and sinking a hand's breadth, and comes down when it is let go)
    // (and Smite: he leaps as it gathers, hangs at the top of the leap with the spear over his shoulder, and throws it from there)
    if (gaze?.lifts || smite?.lifts) {
      const leap = !gaze?.lifts;
      // (another spear begun before he has come down from the last: he goes back up to where he hung for that one, not
      // as far again over where he has fallen to)
      if (stared.base === null) { stared.base = leap && !walker.grounded && stared.last != null ? stared.last : walker.feet.y; stared.last = stared.base; stared.from = walker.feet.y; stared.rise = 0; }
      stared.rise = Math.min(1, stared.rise + dt / (leap ? 0.55 : 0.7));
      const e = 1 - (1 - stared.rise) ** 3;
      walker.aloft = stared.from + (stared.base + (leap ? smite.leap : 5) - stared.from) * e + 0.07 * Math.sin(air.uniforms.uNow.value * 1.3) * e;
      // (hung there for the Gaze he does not move; with a spear in hand he can still dash, through the air, at the height he hangs at)
      walker.vel.x *= Math.exp(-dt * 5); walker.vel.z *= Math.exp(-dt * 5); inp.jump = false; if (!leap) inp.dash = false; else inp.jumpHeld = false;
    } else if (stared.base !== null) { stared.base = null; stared.rise = 0; walker.aloft = null; }
    if (walker.grounded && stared.base === null) stared.last = null;
    if (busy && me && stared.view === null) { stared.view = third; third = true; }
    if (!busy && stared.view !== null) { third = stared.view; stared.view = null; } }
  const bidStrike = Boolean(inp.strafe && time.stopped && spells && SPELLS[spells.selected]?.key === 'time');
  if (inp.reset && !deaf && !bossAsked) requestReset();
  // (the Divine General at their side, told how to fight: E, Q, Z; or a pad's d-pad where it is not asking which of the Shrine's two)
  { const order = deaf ? null : inp.order ?? (shrine?.phase === 'choose' ? null : inp.padOrder); if (order && mahoraga?.command(order)) { orderTip.say = { attack: 'Attack', guard: 'Guard', follow: 'Follow' }[order]; orderTip.left = 1.6; } orderTip.left = Math.max(0, orderTip.left - dt); }
  if (promptsOn) sayPrompt(dt, inp.resetHold ?? 0);
  // (while the Cleave is drawn the look moves its brush, and the view holds still)
  // (and while its brush is out he stands where he is; the right button, or a pad's left trigger, puts it away)
  if (cleave?.locked && inp.strafe) cleave.cancel();
  if (cleave?.steer(inp.look.x, inp.look.y)) { inp.look.x = 0; inp.look.y = 0; inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  // (ui/hand: what the Cleave and the Shrine ask for is said by sayPrompt, one thing at a time)
  // (while the giant stands they stand where they are, and turn: he turns with them)
  // (and while the Ten Shadows have them: the words being said, the Divine General coming, falling, or they felled)
  if (mahoraga?.locked && mahoraga.view.k > 0.3) { inp.look.x = 0; inp.look.y = 0; }
  if (kings?.locked && kings.view.k > 0.3) { inp.look.x = 0; inp.look.y = 0; }
  if (zenith?.locked || doom?.locked || giant?.locked || (atomic?.locked && !spells?.primed) || mahoraga?.locked || domain?.locked || kings?.locked) { inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  // (the Cleave's stopped and slowed time is his as well: he walks, jumps and falls as slowly as the world goes, and
  // only his look is his own. Otherwise he ran about at full speed among things hanging in the air.)
  // (the Warden flies: Space twice, quickly, takes him up into the air, and twice again lets him down)
  // (not in a boss fight: no hanging out of his reach. A jump, the dash's vault and the jump kept for later are as ever)
  if (shades && spells && !duel && !bossAsked && !bossMode) {
    flight.clock += dt;
    if (inp.jump) {
      if (flight.clock - flight.space < 0.32) { walker.fly(!walker.flying); inp.jump = false; flight.space = -9; if (walker.flying) { stepRing(walker.feet); sound?.cue('wardenStep', {}); } }
      else flight.space = flight.clock;
    }
  }
  if (hyperion && inp.jump && !walker.grounded && walker.aloft == null) { inp.rise = true; inp.jump = false; }
  const wasFlying = walker.flying;
  // (and so is the book's)
  motion?.beforeWalk(); walker.update(dt * (cleave?.pace ?? 1) * (book?.pace ?? 1), inp); motion?.afterWalk(); // (feel/motion2: the look input passes whole)
  shapeshifter?.update(dt * pace, dt);
  // (set down: a ring of it where he lands)
  if (wasFlying && !walker.flying && shades) stepRing(walker.feet, 0.6);
  // (the eye kept softly on the foe: turned toward them a little each frame, less while the look is being moved, and let
  // go of when they are gone or far; aiming stays free)
  { const t = lockOn ? kings?.lockTarget?.() : null; lockMark(t);
    if (t) { const f = walker.feet, want = Math.atan2(t.x - f.x, t.z - f.z), d = Math.hypot(t.x - f.x, t.z - f.z), wy = want - walker.yaw, w = Math.atan2(Math.sin(wy), Math.cos(wy)), free = 1 / (1 + 40 * Math.abs(inp.look.x));
      walker.yaw += w * Math.min(1, dt * 7) * free; const pw = -Math.atan2(t.y - (f.y + 1.6), d) * 0.6 + 0.1; walker.pitch += (pw - walker.pitch) * Math.min(1, dt * 2) * free * 0.5; } }
  // (afloat: a faint violet light under him, and motes of it drifting down)
  if (walker.flying && shades) {
    flight.mote -= dt;
    if (flight.mote <= 0) {
      flight.mote = 0.05;
      const f = walker.feet;
      fx.spawn({ kind: 5, x: f.x + fx.rnd(0.35), y: f.y + 0.1 + Math.random() * 0.8, z: f.z + fx.rnd(0.35), vx: fx.rnd(0.4), vy: -0.6 - Math.random(), vz: fx.rnd(0.4), life: 0.7 + 0.5 * Math.random(), size: [0.018, 0.018], colour: [0.55, 1, 0.92], alpha: 0.7, rot: 10 * Math.random() });
      fx.spawn({ kind: 6, x: f.x, y: f.y + 0.05, z: f.z, life: 0.2, size: [1.1, 0.35], colour: [0.2, 0.8, 0.75], alpha: 0.16 });
    }
  }
  if (spells && !duel) gustOn(dt * (cleave?.pace ?? 1) * (book?.pace ?? 1), inp);
  motion?.gate(dt, hop.t > 0); // (feel/motion2: no swing of the view in a dash but the player's own)
  if (spells && !duel) { why.charges(hop.n, HOP.most, hop.wait); why.draw(); }
  // (the director's clocks and eye: what the player's look did this frame lets go of any framing at once; how much she
  // is moving keeps her pose on her walker's clock, so a held pose is never slid across the ground)
  // (the sightline: what is cast steps back between the eye and him, so it never hides him; feel lab only)
  if (feelOn) { const K = kings?.first, on = K?.entity && K.phase === 'fight' && director.settings.guard !== false; if (on) { const p = K.entity.pos; SIGHT.uSight.value.set(p.x, p.y + 1.4, p.z, 1); } else SIGHT.uSight.value.w = 0; }
  if (feelOn) director.update(dt, { foe: kings?.first?.entity?.pos ?? null, player: walker.feet, look: Math.hypot(inp.look.x, inp.look.y), moving: hop.t > 0 ? 1 : Math.min(1, Math.max(0, (walker.speed - 0.25) / 1.2)) });
  motion?.sync(); // (feel/motion2: the aim handed the still eye's view as it lets go)
  // (the title's eye: behind your own wizard and to his left, a little above his shoulder, swaying slowly. It looks
  // along the way he faces and a little to the left of it, so that he stands large in the right of the view with
  // his rival beyond him, and the menu has the left.)
  if (titled && duel) {
    titleT += dt;
    const a = duel.you.feet, b = duel.foe.feet, far = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / far, dz = (b.z - a.z) / far, lx = dz, lz = -dx;
    const back = 4.3 + 0.35 * Math.sin(titleT * 0.05), side = 2.5 + 0.45 * Math.sin(titleT * 0.071 + 1), ex = a.x - dx * back + lx * side, ez = a.z - dz * back + lz * side;
    titleEye.position.set(ex, Math.max(world.ground(ex, ez) + 0.9, a.y + 1.75 + 0.12 * Math.sin(titleT * 0.09)), ez);
    titleEye.target.set(a.x + dx * 10 + lx * 4.2, a.y + 1.45, a.z + dz * 10 + lz * 4.2);
  }
  if (free) { camera.position.copy(free.position); camera.lookAt(free.target); } else walker.look(camera);
  eyeAt.position.copy(walker.feet).setY(walker.feet.y + 1.66);
  // (from behind your own wizard: back along the way you look, a little over his right shoulder, never under the ground)
  if (third && me && !free) {
    // (in a dash the eye is left behind a moment and comes after, so that he is seen to go)
    const keep = duel?.follow ?? (hop.since > 0.7 ? 0 : 6 + 39 * (hop.since / 0.7));
    if (keep > 0) {
      // (in the Gym the eye is left behind only as she goes away or across: dashing back toward it, it gives way with
      // her and keeps no more than half a metre of lag, so she never flies into it. feel/camera.js keeps it out of her)
      if (feelOn) { feelLag.copy(camera.position); anchor.lerp(feelLag, 1 - Math.exp(-dt * keep)); feelBack.set(0, 0, 1).applyQuaternion(camera.quaternion); const back = feelLag.sub(anchor).dot(feelBack) - 0.5; if (back > 0) anchor.addScaledVector(feelBack, back); camera.position.copy(anchor); }
      else camera.position.copy(anchor.lerp(camera.position, 1 - Math.exp(-dt * keep)));
    } else anchor.copy(camera.position);
    camera.updateMatrixWorld(true);
    camera.position.addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 2), shapeshifter?.form === 'orvane' ? 4.8 : shapeshifter?.active ? 8 : 3.3).addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 0), 0.62);
    camera.position.y = Math.max(camera.position.y + (shapeshifter?.form === 'orvane' ? 1.05 : shapeshifter?.active ? 2.7 : 0.22), world.ground(camera.position.x, camera.position.z) + 0.35);
    // (and never inside a wall or beyond it, with his back to one: brought in from behind him to short of the stone.
    // Else the view was the inside of the wall, and he was not to be seen.)
    const far = eyeWay.subVectors(camera.position, eyeAt.position).length(), hit = ruin && far > 0.01 ? ruin.ray(eyeAt.position, eyeWay.divideScalar(far), far + 0.3) : null;
    if (hit !== null) camera.position.copy(eyeAt.position).addScaledVector(eyeWay, Math.max(0.15, hit - 0.3));
    // (nor inside the Divine General, or anything as solid, standing behind him: brought in short of it)
    { const d2 = camera.position.distanceTo(eyeAt.position); if (d2 > 0.01) { eyeWay.subVectors(camera.position, eyeAt.position).divideScalar(d2); const body = entities.ray(eyeAt.position, eyeWay, d2 + 0.6); if (body !== null) camera.position.copy(eyeAt.position).addScaledVector(eyeWay, Math.max(0.15, body - 0.6)); } }
  } else anchor.copy(camera.position); // (kept where the eye is, so that a view changed in a dash does not come after him from where it was last behind him)
  // (the giant: the eye is taken back and up behind him, so that he, they and what he strikes are all in it)
  // (and Nova Within: up and back, to see the whole of what it does)
  // (and the summoning of the Divine General, and his fall: shot by shot)
  const wideView = [spells?.primed ? null : atomic?.view, giant?.view, zenith?.view, doom?.view, mahoraga?.view, kings?.view, domain?.view, cineView(dt)].reduce((m, v) => (v && v.k > (m?.k ?? 0) ? v : m), null);
  const wide = !free && wideView ? wideView.k : 0;
  if (wide > 0) { camera.updateMatrixWorld(true); wideQ.setFromRotationMatrix(wideM.lookAt(wideView.eye, wideView.target, camera.up)); camera.position.lerp(wideView.eye, wide); camera.quaternion.slerp(wideQ, wide); }
  // (and shakes the eye)
  const spellShake = (hyperion?.titanFight.shake ?? 0) + (hyperion?.titanShock.shake ?? 0) + (zenith?.shake ?? 0) + (gather?.shake ?? 0) + (doom?.shake ?? 0) + (gaze?.shake ?? 0) + (smite?.shake ?? 0) + (earth?.shake ?? 0) + (vermilion?.shake ?? 0) * 0.5;
  if (spellShake + blast.shake + hole.shake + twister.shake + (duel?.shake ?? 0) + (cleave?.shake ?? 0) + (giant?.shake ?? 0) + (purple?.shake ?? 0) + (atomic?.shake ?? 0) + (mahoraga?.shake ?? 0) + time.shake + (domain?.shake ?? 0) + (shrine?.shake ?? 0) + (clash?.shake ?? 0) + (web?.shake ?? 0) + (kings?.shake ?? 0) > 0.002) { const s = spellShake + time.shake * 0.6 + (domain?.shake ?? 0) * 0.6 + (shrine?.shake ?? 0) + (clash?.shake ?? 0) * 0.7 + (web?.shake ?? 0) * 0.8 + blast.shake + hole.shake + twister.shake * 0.5 + (duel?.shake ?? 0) + (cleave?.shake ?? 0) * 0.8 + (giant?.shake ?? 0) * 0.6 + (purple?.shake ?? 0) * 0.7 + (atomic?.shake ?? 0) * 0.7 + (mahoraga?.shake ?? 0) * 0.75 + (kings?.shake ?? 0) * 0.7; shaking += dt; camera.rotateX(Math.sin(shaking * 61) * Math.sin(shaking * 37 + 1) * 0.03 * s); camera.rotateY(Math.sin(shaking * 53 + 2) * Math.sin(shaking * 29) * 0.03 * s); camera.rotateZ(Math.sin(shaking * 47 + 4) * 0.018 * s); }
  // (and the Cleave's blows)
  if (cleave && (cleave.jolt.x || cleave.jolt.y || cleave.jolt.z)) { camera.rotateX(cleave.jolt.x); camera.rotateY(cleave.jolt.y); camera.rotateZ(cleave.jolt.z); }
  if (feelOn) director.applyCamera(camera);
  // (and never inside the player's own figure: the hood seen from inside, at a dash)
  if (feelOn && third && me && !free && wide < 0.5) director.clearBody(camera, walker.feet, 1.95, motion?.ghosts()); // (feel/motion2: and her afterimages)
  camera.updateMatrixWorld(true);
  vfx?.update(dt, dt * pace, camera);
  world.update(dt, walker.feet, camera, walker.speed);
  staff?.update(dt, walker, camera, world.sunAt?.(camera.position) ?? 1);
  if (me && !duel) {
    me.body.visible = (third || wide > 0.03) && !doom?.bodyGone && !shapeshifter?.active;
    if (me.body.visible) {
      // (a spell that is poured is neither gathered nor thrown: his arms are not raised for it)
      const pours = Boolean(SPELLS[spells?.selected ?? 0]?.pour);
      // (in a dash he faces the way he goes, unless it takes him up)
      // (turned toward it and back again over a moment, not in one frame; and a dash back the way he looks is a
      // step back, facing on)
      const dashing = hop.t > 0 && Boolean(shades);
      let off = Math.atan2(hop.way[0], hop.way[1]) - walker.yaw;
      off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2;
      const faceIt = dashing && hop.up === 0 && Math.abs(off) < 1.9 && !feelAnim?.slips; // (feel/anim: his slips keep him facing)
      if (faceIt) turnTo.off = off;
      turnTo.k += ((faceIt ? 1 : 0) - turnTo.k) * (1 - Math.exp(-dt * 16));
      const dashYaw = walker.yaw + turnTo.off * turnTo.k;
      const at = doom?.body ?? walker.feet;
      me.drive({ x: at.x, y: at.y, z: at.z, lean: doom?.busy ? doom.lean : undefined, yaw: dashYaw, dash: dashing, fly: walker.flying, vx: walker.vel.x, vz: walker.vel.z, grounded: walker.grounded, circle: pours ? 0 : spellNow.circle, kick: pours ? 0 : spellNow.kick, pour: Boolean(spells?.cast.pour), colour: spellNow.colour, power: spellNow.power, sign: mahoraga?.sign ?? 0, stance: stanceNow(), dead: player.felled || hyperion?.outcome === 'lost', struck: player.hits });
      feelAnim?.update(time.stopped || domain?.locked ? dt : (dt * pace) / dirPace); // (feel/anim)
      // (and in time they have stopped, they go on)
      // (in the Gym her pose keeps her walker's clock while she moves, and her own scope of the director's while she
      // stands: a pose held by a hit-stop is never slid across the ground)
      me.update(time.stopped || domain?.locked ? dt : feelOn ? dt * director.poseRate(pace / dirPace, (cleave?.pace ?? 1) * (book?.pace ?? 1)) : (dt * pace) / dirPace, camera);
      shades?.update(time.stopped ? dt : dt * pace);
    }
  }
  drill?.update(dt * pace, eyeAt);
  entities.update(dt * pace, dt);
  lifeShow?.(dt);
  combat?.frame(dt, pace, Math.min(1, Math.max(time.on ?? 0, director.desat))); // (ui/combat: the HUD in the world's time)
  // (the Ten Shadows in hand: its name says which it will be, his coming as theirs or the ritual)
  if (orderTip.left > 0) spellsBar.tip(orderTip.say);
  // (ui/hand: his standing instructions are the book's; the hand says only what he is now)
  else { if (mahoraga && spells && SPELLS[spells.selected]?.key === 'mahoraga') spellsBar.rename(mahoraga.label); spellsBar.tip(''); }
  if (!duel) other?.update(dt * pace, camera);
  // (a duel has no winding back: no history of the meadow is kept for it)
  if (!duel) time.before(dt, walker.feet);
  fx.still = time.stopped;
  if (time.moved) stand?.land();
  ruin?.update(dt * pace);
  // (what the Cleave cut off the land: hung by the clock on the wall, slid by the world's)
  world.slide?.(dt * pace, dt, fx, ruin?.heave);
  mahoraga?.update(dt * pace, dt);
  if (feelOn && kings?.first) kings.first.feelScale = director.foe;
  // (the ward's sharp window and its life run on the world's time, as what it meets does: the press itself is taken at
  // once, on the key; GPT review, P2)
  intercept?.update(dt * pace);
  kings?.update(dt * pace, dt);
  motion?.after(dt, camera); // (feel/motion2: his shake through a hit-stop, drawn only)
  gym?.update(dt * pace, dt);
  bossFight?.update(dt * pace, dt);
  limitsHud?.update();
  // (a foe picked out in his own colour while their time stop holds the world: Boss Mode and the sandbox alike)
  if (outline) { const K = kings?.first, W = mahoraga?.wild; outline.update(dt, Boolean(time.stopped), K && K.phase !== 'idle' ? K.bodyMesh : null, OUTLINE.orvane, W?.entity.alive ? W.bodyMesh : null, OUTLINE.mahoraga); }
  allyMark.update(dt, shrine ? shrine.grade * (clash?.shrineSeen ?? 1) : 0);
  // (the Shrine's storm, gathered: what is left of it given as it ends, or is wound back out of having been)
  if (storm.size && (!shrine || (shrine.phase !== 'live' && shrine.phase !== 'finale'))) { if (time.back > 0 || shrine?.phase === 'idle' && time.stopped) storm.clear(); else for (const [o, g] of storm) stormFlush(o, g.n); }
  if (cleave) cleave.frozen = time.stopped && time.back <= 0;
  if (smite?.busy) smite.who(walker.feet, third && me?.held?.heart ? me.held.heart(spearTip) : null, third && me?.held?.group ? me.held.group.getWorldPosition(spearGrip) : null);
  if (gaze?.busy) gaze.who(walker.feet);
  if (spells) spells.update((dt * pace) / dirPace, dt); else { blast.update(dt * pace, dt, camera.position); hole.update(dt * pace, dt, camera.position); twister.update(dt * pace, dt, camera.position); }
  dragon?.spells(dt * pace, { blast, cleave, zenith, gather, hole, twister, domain, doom });
  dragon?.update(dt * pace, dt);
  // (after the domains: whether they push on one another; and what hangs in stopped time, let fall as it moves)
  clash?.update(dt * pace, dt);
  web?.update(dt, time);
  fire.step(dt * pace, camera.position);
  // (what the Cleave's blast throws is not slowed by the Cleave's own slowing of the world: by everything else, it is)
  { const cp = cleave?.pace ?? 1; fx.update(dt * pace - time.went, cp > 0.02 ? (dt * pace) / cp - time.went : dt * pace - time.went, time.stopped && time.back <= 0 ? dt : 0); }
  if (!duel) time.after(dt * pace);
  duel?.update(dt * pace);
  if (stand) standUpdate(dt, bidStrike);
  if (!sound) time.heard();
  if (doom?.wants) { doom.took(); resetMeadow(); }
  hyperion?.update(dt, pace, begun && !paused && !menuUp);
  const quiet = sound?.quiet ?? true;
  // (a spell left out of this game, as Doom is from Hyperion's fight, has no piece to drive)
  if (gather) hymn?.drive(gather, quiet, dt); if (zenith) anthem?.drive(zenith, quiet, dt); if (doom) dirge?.drive(doom, quiet, dt); if (gaze) gazeBeats?.drive(gaze, quiet, dt);
  if (shrine) chant?.drive(shrine, sound ? sound.quiet : true, dt, time.stopped);
  sound?.update(dt, { ...hyperion?.audio, gather, zenith, gaze, domain, blast, hole, twister, time, ruin, camera, fire, cast: duel ? duel.cast : spells?.cast, theirs: duel?.theirs, world, walker, mahoraga, clash, web });
  // (the rim of the spell in hand fills as it is gathered, and stands full while it is poured or held open)
  if (spells) { const c = spells.cast; spellsBar.charge(c.key === 'indra' ? dragon?.charge ?? 0 : time.phase !== 'idle' ? time.left : c.holding ? c.charge : blast.charge > 0 ? blast.charge : shrine?.charge > 0 && SPELLS[spells.selected]?.key === 'shrine' ? shrine.charge : domain?.charge > 0 && SPELLS[spells.selected]?.key === 'domain' ? domain.charge : cleave?.charge > 0 ? cleave.charge : purple?.charge > 0 ? purple.charge : atomic?.charge > 0 ? atomic.charge : mahoraga?.charge > 0 ? mahoraga.charge : giant?.charge > 0 ? giant.charge : c.pour || hole.phase === 'open' || twister.phase === 'gather' || twister.phase === 'live' ? 1 : 0); }
  // (ui/hand: the hand's ink ring, how long until the staff casts again; it stays while something is against them, and greys with the world)
  if (spells) spellsBar.update(spells.wait, foeNear(), Math.max(time.stopped ? 1 : 0, director.desat ?? 0));
  // (the day goes dark red for a blast being gathered, and violet for a singularity)
  // (and the grey of a storm for a whirlwind)
  // (and the cold silver of stopped time, gold while it is wound back)
  post.doomWarm = time.dark > Math.max(twister.dark, hole.dark, blast.dark, purple?.dark ?? 0) ? 1 : 0;
  post.gloom = Math.max(domain?.inside ? 0 : mahoraga?.gloom ?? 0, domain?.dark ?? 0, director.desat, combat?.drain ?? 0) + director.gloom; // (ui/combat: a fall drains it)
  // (and a deep violet for the Void Lance, being made and thrown)
  // (and indigo while Atomic is drawn in, then its own blue light)
  // (and the grey of the Ten Shadows: the colour gone out of the day while the Divine General is in it)
  if (domain?.inside && time.back <= 0) post.doom = 0;
  else if (kings && kings.dark > Math.max(mahoraga?.dark ?? 0, atomic?.dark ?? 0, time.dark, twister.dark, hole.dark, blast.dark, purple?.dark ?? 0)) { post.doom = kings.dark; const c = kings.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (mahoraga && mahoraga.dark > Math.max(atomic?.dark ?? 0, time.dark, twister.dark, hole.dark, blast.dark, purple?.dark ?? 0)) { post.doom = mahoraga.dark; const c = mahoraga.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (atomic && atomic.dark > Math.max(time.dark, twister.dark, hole.dark, blast.dark, purple?.dark ?? 0)) { post.doom = atomic.dark; const c = atomic.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (purple && purple.dark > Math.max(time.dark, twister.dark, hole.dark, blast.dark)) { post.doom = purple.dark; post.doomTint(0.2, 0.05, 0.42, 0.3); }
  else if (time.dark > Math.max(twister.dark, hole.dark, blast.dark)) { post.doom = time.dark; const c = time.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (twister.dark > hole.dark && twister.dark > blast.dark) { post.doom = twister.dark; post.doomTint(0.2 + 0.3 * twister.fire, 0.25 - 0.08 * twister.fire, 0.34 - 0.24 * twister.fire, 0.3); }
  else if (hole.dark > blast.dark) { post.doom = hole.dark; const g = hole.gone; post.doomTint(0.07 * (1 - g), 0.035 * (1 - g), 0.3 * (1 - 0.9 * g), 0.22 * (1 - g)); } else { post.doom = blast.dark; post.doomTint(0.5, 0.06, 0.05); }
  const otherDark = Math.max(time.dark, twister.dark, hole.dark, blast.dark, purple?.dark ?? 0, atomic?.dark ?? 0, mahoraga?.dark ?? 0);
  if (smite?.dark > otherDark) { post.doom = smite.dark; post.doomTint(0.04, 0.16, 0.9, 0.12); }
  if (gaze?.dark > Math.max(otherDark, smite?.dark ?? 0)) { post.doom = gaze.dark; post.doomTint(0.7, 0.02, 0.05, 0.1); }
  if (gather?.dark > Math.max(otherDark, smite?.dark ?? 0, gaze?.dark ?? 0)) { post.doomWarm = 1; post.doom = gather.dark; post.doomTint(0.3, 0.23, 0.13, 0.55); }
  if (doom?.dark > 0) { post.doomWarm = 0; post.doom = 0.62 * doom.dark; post.doomTint(1, 0.07, 0.19, 0.45); }
  // (and red and black under the Shrine; before it rises the world goes out altogether: `black`)
  // (from inside Unlimited Void as the two push, only as much of it as is the Shrine's: clash.js)
  const shrineSeen = clash?.shrineSeen ?? 1;
  if (shrine && (shrine.black > 0 || shrine.dark > Math.max(time.dark, twister.dark, hole.dark, blast.dark))) { const b = shrine.black; post.doomWarm = 0; post.doom = Math.max(shrine.dark * shrineSeen, 0.985 * b); post.doomTint(0.5 * (1 - b), 0.03 * (1 - b), 0.035 * (1 - b), 0.14 * (1 - b)); }
  // (the feel director's darkness: the beat before a break or a great impact lands)
  if (director.dark > 0.01) { post.doomWarm = 0; post.doom = director.dark; post.doomTint(0.012, 0.012, 0.02, 0.03); }
  // (Doom: what is said stands over whoever says it, kept inside the view; and its dark)
  if (doom) {
    const b = doom.black, ir = doom.iris;
    if (doomDark.hidden !== !(b > 0)) doomDark.hidden = !(b > 0);
    if (b > 0) doomDark.style.opacity = b.toFixed(3);
    // (the hole in its dark, below them: painted as the one in the sky was, a band of cream and a band of red at its edge)
    if (ir > 0) { const r = ir.toFixed(2), r1 = (ir * 1.07 + 0.3).toFixed(2), r2 = (ir * 1.2 + 0.9).toFixed(2); doomDark.style.background = `radial-gradient(circle at 50% 50%, transparent ${r}vh, #fff1d6 ${r}vh, #fff1d6 ${r1}vh, #ff1838 ${r1}vh, #ff1838 ${r2}vh, #000 ${r2}vh)`; doomHoled = true; }
    else if (doomHoled) { doomDark.style.background = ''; doomHoled = false; }
    for (const s of doomSaid) {
      const l = doom.lines[s.w];
      if (l.k <= 0.004) { if (!s.e.hidden) s.e.hidden = true; continue; }
      if (s.text !== l.text) { s.text = l.text; s.e.textContent = l.text; s.e.dataset.loud = l.loud; }
      let x = 0.5, y = 0.5;
      if (!l.mid) { saidAt.copy(l.at).project(camera); const off = saidAt.z > 1 || saidAt.z < -1; x = off ? 0.5 : saidAt.x * 0.5 + 0.5; y = off ? 0.84 : 0.5 - saidAt.y * 0.5; x = Math.min(0.86, Math.max(0.14, x)); y = Math.min(0.86, Math.max(0.12, y)); }
      s.e.style.transform = l.punch > 0.01 ? `translate(-50%, -100%) scale(${(1 + 0.4 * l.punch).toFixed(3)})` : '';
      s.e.hidden = false; s.e.style.opacity = l.k.toFixed(3); s.e.style.left = `${(x * 100).toFixed(2)}%`; s.e.style.top = `${(y * 100).toFixed(2)}%`;
    }
  }
  post.sunDim = (1 - (shrine?.grade ?? 0) * shrineSeen) * (1 - 0.8 * (gather?.cover ?? 0)) * (1 - 0.85 * (doom?.dark ?? 0));
  // (ink: the two domains meeting, or one of them broken; what hung in stopped time let fall; the Shrine's own)
  const inkRed = doom?.ink || clash?.ink || (web?.ink && web.red) || shrine?.ink;
  if (inkRed) post.inkTint(1, 0.09, 0.06); else post.inkTint();
  post.aberr = director.aberr;
  if (vfx) post.impulses(camera, vfx.impulses);
  post.ink = director.gateInk(director.ink ? director.ink : clash?.ink ? clash.ink : web?.ink ? web.ink : shrine?.ink ? shrine.ink : (doom?.ink || gather?.ink || smite?.ink || gaze?.ink || constellation?.ink || vermilion?.ink || blast.ink || kings?.ink || mahoraga?.ink || domain?.ink || time.ink)); post.wave = 9; post.za(camera, time.za); post.rewind = Math.max(time.streak, domain?.streak ?? 0); post.white = director.gateWhite(Math.max(hyperion?.titanShock.white ?? 0, gather?.white ?? 0, zenith?.white ?? 0, smite?.white ?? 0, gaze?.white ?? 0, vermilion?.white ?? 0, blast.white, hole.white, twister.white, time.white, duel?.white ?? 0, purple?.white ?? 0, atomic?.white ?? 0, mahoraga?.white ?? 0, kings?.white ?? 0, domain?.white ?? 0, web?.white ?? 0, director.white)); post.blaze = Math.max(blast.blaze * (1 - 0.88 * time.on), gather?.blaze ?? 0, zenith?.blaze ?? 0);
  if (kings && kings.shock.P > 0.01) post.shock(camera, kingShockAt.copy(kings.shock.c).setY(kings.shock.c.y + 1.2), kings.shock.R, kings.shock.P);
  else if (atomic && atomic.shockP > 0) post.shock(camera, atomic.centre, atomic.shockR, atomic.shockP);
  else if (mahoraga && mahoraga.shockP > 0.02) post.shock(camera, blastAt.copy(mahoraga.centre).setY(mahoraga.centre.y + 1.5), mahoraga.shockR, mahoraga.shockP * 0.7);
  else if (hyperion?.titanShock.shockP > 0) post.shock(camera, hyperion.titanShock.at, hyperion.titanShock.shockR, hyperion.titanShock.shockP);
  else if (doom?.shockP > 0) post.shock(camera, doom.shockAt, doom.shockR, doom.shockP);
  else if (zenith?.shockP > 0) post.shock(camera, zenith.shockAt, zenith.shockR, zenith.shockP);
  else if (gather?.shockP > 0) post.shock(camera, gather.shockAt, gather.shockR, gather.shockP);
  else if (smite?.shockP > 0) post.shock(camera, smite.shockAt, smite.shockR, smite.shockP);
  else if (gaze?.shockP > 0) post.shock(camera, gaze.ground, gaze.shockR, gaze.shockP);
  else if (time.shockP > 0) post.shock(camera, time.centre, time.shockR, time.shockP);
  else if (hole.shockP > 0) post.shock(camera, hole.centre, hole.shockR, hole.shockP); else post.shock(camera, blastAt.copy(blast.centre).setY(blast.centre.y + 3), blast.shockR, blast.shockP);
  // (the Void Lance bends light about it as a singularity does, though less, and has no dark at its heart: the ball itself is in front of that)
  if (doom?.power > 0) post.hole(camera, doom.centre, doom.radius, doom.power, doom.blur, 0);
  else if (gather?.lens > 0) post.hole(camera, gather.centre, gather.radius * 0.75, gather.lens, gather.lensPull, 0);
  else if (purple && purple.lens > 0 && !(hole.power > 0)) post.hole(camera, purple.centre, purple.radius * 0.8, purple.lens, 0);
  else post.hole(camera, hole.centre, hole.radius, hole.power, hole.blur, hole.reach * 1.05);
  post.dust(camera, hyperion?.titanShock.dust.on ? hyperion.titanShock.dust : zenith?.dust.on ? zenith.dust : smite?.dust.on ? smite.dust : gaze?.dust.on ? gaze.dust : gather?.dust);
  post.nova(zenith?.nova.on ? zenith.nova : hyperion?.titanSlam.nova); post.sear(camera, zenith?.sear, air.uniforms.uNow.value);
  hyperion?.post(post, air.uniforms.uNow.value);
  // (the Cleave's flash stages through the feel director's budget, in the lab: a copy, its own state left alone)
  if (cleave) post.cleave(gather?.post.on ? gather.post : feelOn ? Object.assign(cutSeen, cleave.post, { mode: director.gateCut(cleave.post.mode) }) : cleave.post);
  // (the Shrine from inside it; its water is not looked into while time is stopped: whoever stopped it is drawn as the water is, for The World)
  post.shrine(camera, shrine && shrine.grade * shrineSeen > 0.003 ? { k: shrine.grade * shrineSeen, C: shrine.centre, R: shrine.radius, wet: shrine.wet && !time.stopped, now: shrine.clock } : null);
  // (in stopped time the eye has all the time it wants to get used to a glare: the blaze over the whole view and the closing of the eye for fire ease off)
  post.heat = Math.min(1, fire.glare * 0.85 + (spells?.glare ?? 0) * 0.6) * (1 - 0.6 * time.on);
  if (!capture && grade.shadowEvery > 1 && --shadowIn <= 0) { shadowIn = grade.shadowEvery; renderer.shadowMap.needsUpdate = true; }
  if (kings?.presence) kings.presence.apply(post, camera);
  // (a headless check may step the world without drawing it: tools/gym-check.mjs, between its stills)
  if (!skipDraw) { post.render(scene, camera, free || (third && me) || wide > 0.03 ? null : staff, domain?.sun(SUN) ?? SUN); feelReplay?.grab(); }
}

// (the measuring tools were written for a figure seen from behind: these are the same handles on one seen from within)
const head = new THREE.Vector3();
const lab = window.lab = {
  hyperion,
  gather, zenith, doom, gaze, smite, ward, constellation, earth, vermilion, dragon,
  get kingSound() { return kingSound; },
  /** (her dash's effects while a warning of his was up: frames drawn, frames held back for being over him) */
  dashFx: warnUp,
  combat, domain, shrine, clash, web, chant, stand, cry, guard, why, director, bossFight, bossGrade: gradeOf, get bossUi() { return bossUi; }, gym, intercept, feelBus, feelPanel, feelSfx, vfx, feelAnim, motion, set skipDraw(v) { skipDraw = Boolean(v); }, set lockOn(v) { lockOn = Boolean(v); }, get lockOn() { return lockOn; }, resetMeadow, keyIndex: (k) => SPELLS.findIndex((s) => s.key === k), grade, regrade, giant, purple, atomic, book, mahoraga, kings, shapeshifter, entities, summoner: player, THREE, camera, input, post, renderer, scene, timings, world, walker, clock, air, fx, fire, flames, spells, ruin, blast, hole, twister, time, wizard: other, me, drill, duel, net, set third(v) { third = Boolean(v); }, get third() { return third; }, way: world.way, heightAt: world.ground, ground: world.ground, counts: world.counts,
  player: walker,
  follow: { get yaw() { return walker.yaw; }, set yaw(v) { walker.yaw = v; }, get pitch() { return walker.pitch; }, set pitch(v) { walker.pitch = v; }, want: 0, distance: 0, pivot: new THREE.Vector3() },
  doll: { man: { bones: { Head: { getWorldPosition: (v) => v.copy(walker.feet).setY(walker.feet.y + 1.66) } } } },
  sharp,
  step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) tick(dt); },
  sound,
  /** One frame, and the sound of it worked out before the next (films with sound). */
  async stepSound(dt = 1 / 60) { tick(dt); await sound.advance(dt); },
  setInput(fn) { input.override = fn; },
  /** Puts them at (x, z), facing (fx, fz). */
  teleport(x, z, fx, fz) { walker.place(x, z, Math.atan2(fx - x, fz - z)); tick(1 / 60); },
  /** A fixed view for stills: eye and what it looks at. Call with nothing to see through their eyes again. */
  view(eye, target) { free = eye ? { position: new THREE.Vector3(...eye), target: new THREE.Vector3(...target) } : null; },
};
void head;

say('Letting the light in');
await turn();
keepAlpha(scene); if (staff) keepAlpha(staff.scene);
// (with what Hyperion first shows in his last move shown too, so that it is not compiled in the middle of it)
hyperion?.warm(true);
if (!capture) await post.compile(scene, camera, staff);
hyperion?.warm(false);
lap('shaders');
// The first frames are drawn before Patch is told the demo is ready, and each is waited for: the card builds a
// good deal the first time it draws a thing, after JavaScript has gone on, and that must not land after ready.
function gpuDone() {
  const gl = renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve) => {
    const poll = () => {
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(poll, 4);
      gl.deleteSync(sync);
      resolve();
    };
    poll();
  });
}
// Everything magic draws is drawn in these frames too, small, a few metres ahead and gone again at once: a card
// builds a thing the first time it is really drawn, and that must not be the first time a spell is cast.
const ahead = new THREE.Vector3();
function warmMagic() {
  camera.getWorldDirection(ahead).multiplyScalar(7).add(camera.position);
  for (let kind = 0; kind <= 7; kind++) fx.spawn({ kind, x: ahead.x + (kind - 3) * 0.2, y: ahead.y, z: ahead.z, vx: 0.1, life: 0.04, size: 0.05, alpha: 0.03 });
  flames.extra = [ahead.x, world.ground(ahead.x, ahead.z), ahead.z];
  beam.warm(ahead.clone().setY(ahead.y - 0.6), ahead);
  blast.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  hole.warm(ahead.clone());
  twister.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  purple?.warm(ahead.clone());
  atomic?.warm(ahead.clone());
  time.warm(); domain?.warm();
  world.warm?.(true);
}
timings.warm = [];
// (and the book of spells, under the cover: laid out and drawn now, not when it is first held up. It is left there
// until they begin: these few frames are too busy for the page to finish painting it, and whoever is reading the
// cover is giving it all the time it wants)
book?.warm(true);
// (and what is shown over the view when there is something to fight: painted once, all but unseen, and put away with it)
const warmOver = (on) => { mahoraga?.warmHud(on); kings?.warmHud(on); if (!duelling) for (const id of ['hurt']) document.getElementById(id)?.classList.toggle('warm', on); };
warmOver(true);
for (let i = 0; i < (capture ? 3 : 6); i++) {
  const t = performance.now();
  if (i > 0) warmMagic();
  seen.everything = i < 2;
  tick(1 / 60);
  if (!capture) { await gpuDone(); say('Letting the light in'); await turn(); }
  timings.warm.push(Math.round(performance.now() - t));
}
world.warm?.(false);
if (capture || testing) { book?.warm(false); warmOver(false); }
lap('first frames');
findGrade();
lap('its measure');

const budget = createBudget({ world, ruin, sharp });
lab.budget = budget;
let last = performance.now();
function run() {
  last = performance.now();
  // (every frame also looks at the window's size itself, in case a resize was ever missed)
  const going = shown && (begun || titled) && !paused && !capture;
  // (stopped with a menu over it, sound goes on: the menu has sounds of its own, and the world is turned down under it)
  if (sound && !capture) { if (going || (menuUp && shown)) sound.wake(); else sound.sleep(); }
  renderer.setAnimationLoop(going ? () => { if (innerWidth !== fitW || innerHeight !== fitH) fitView(); const now = performance.now(); autoGrade(now - last); sayGrade(now); countFrame(now); sharp.begin(); tick((now - last) / 1000); budget.frame(now - last, performance.now() - now, camera.position); sharp.judge(now - last); last = now; } : null);
}
fitView();
loaded = true;
run();
// (ui/hand: no wall of controls over the game; they are in the pause menu's Controls and the book)
if (sound && capture) await sound.ready;
if (!capture) {
  // Stopped: when the window is left, when the mouse is let go (Esc is Patch's, and lets it go), on P, or on a pad's
  // Start. Never while Patch tests it: its window cannot hold the mouse.
  const pauseEl = document.getElementById('pause'), resume = document.getElementById('resume'), begin = document.getElementById('begin');
  const dom = renderer.domElement;
  let byPad = false, locked = false, device = 'keys';
  // what they are told follows what they last used: a pad left plugged in changes nothing for someone on the keys
  // (and a pad is shown as the kind it is: a PlayStation pad's shapes, or another's letters; `SET.pad` can say which)
  let padKind = 'xbox';
  const kind = () => (SET.pad === 'ps' || SET.pad === 'xbox' ? SET.pad : padKind);
  const G = (b) => glyph(kind(), b), dot = ' &middot; ';
  let shownAs = '';
  const showDevice = () => {
    const as = device === 'pad' ? kind() : 'keys';
    if (as === shownAs) return;
    shownAs = as;
    bookSay = as === 'keys' ? '<b>Tab</b> Spellbook' : `${G('book')} Spellbook`;
    resetSay = as === 'keys' ? { once: '<b>R</b> Reset', held: 'Hold to reset' } : { once: `${G('north')} Hold to reset`, held: `${G('north')} Hold to reset` };
    resume.textContent = as === 'keys' ? 'Click to carry on' : 'Press Start to carry on';
    cutSay = as === 'keys' ? 'Drag to cut' : `${G('r2')} Hold &middot; ${G('rs')} Draw`;
    shrineSay = as === 'keys' ? (r) => `<b>1</b> Slow &middot; <b>2</b> Fast &middot; <b>Scroll:</b> ${r} m` : (r) => `${G('l1')} Slow &middot; ${G('r1')} Fast &middot; ${G('dpad')} Radius: ${r} m`;
    prompt.html = null; // (said again in the device's own terms)
    // (how the book is chosen from; and how its page is turned, where it has more than the one)
    { const many = (book?.leaves ?? 1) > 1, keys = as === 'keys';
      // (the book's one work is the keys (ui/playtest 2026-12-04). By the mouse: a click asks which key, the right
      // button held is the wheel of keys to flick. By a pad: stepped through, and the four on the right)
      // (ui/hand: COPY-AUDIT's footers, one to each state of the book: the input in <b>, then what it does)
      const stay = keys ? `<b>Click</b> Put on a key${dot}<b>Hold right button</b> Flick to a key${many ? `${dot}<b>Scroll</b> Page` : ''}${dot}<b>Tab</b> Close`
        : `${G('south')} Put on a key${dot}${G('west')} Put on a key, book stays${dot}${G('east')} Close${many ? `${dot}${G('l1')} ${G('r1')} Page` : ''}`;
      book?.told(keys ? 'keys' : 'pad', stay, stay, 'Choose a slot, then release', keys ? `Choose a slot${dot}<b>Click away</b> Cancel` : `${G('south')} Confirm${dot}${G('east')} Cancel`, `<b>&larr; &rarr;</b> Slot${dot}${G('south')} Confirm${dot}${G('east')} Cancel`); }
    if (duel) duel.device = as;
    menu?.foot(as === 'keys' ? `Arrows move${dot}Enter chooses${dot}Esc goes back` : `${G('dpad')} moves${dot}${G('south')} chooses${dot}${G('east')} goes back`, as === 'keys' ? `Arrows move${dot}Enter chooses` : `${G('dpad')} moves${dot}${G('south')} chooses`);
    if (menu?.shown) menu.draw();
    told();
  };
  const useDevice = (d) => { if (d !== device) device = d; showDevice(); };
  // (never while another player is being fought: their page goes on, and so must this)
  // (stopped, the menu is over it: to carry on, to see the controls, to change a setting, or to leave)
  const setPaused = (v) => {
    if (!begun || testing || v === paused || (v && net?.playing)) return;
    paused = v;
    if (menu) { menuUp = v; sound?.dull(v); if (v) page('pause'); else shut(); } else pauseEl.hidden = !v;
    // (and going on, what was pressed while stopped is not acted on: Space chooses Resume in the menu, and he jumped for it)
    // (a spell being gathered comes to nothing: stopping the game never throws it; the Shrine's music and the cries wait)
    if (v) { spells?.cancelHold(); padCast = false; } else input.forget();
    chant?.pause(v); cry?.pause(v);
    run();
  };
  // The title: the meadow alive behind the menu, the two wizards standing in the ring, the eye going slowly by.
  // (Where the game is a duel; the sandbox keeps its plain cover for now.)
  const titleOn = Boolean(duel) && !testing, online = Boolean(net?.available) || (!duel && Boolean(window.patch?.rooms));
  // The main menu first: a plain load of the page (what Patch opens: index.html) shows the main menu over the title's
  // picture as soon as it has loaded, in place of "Click to begin" (the first choice made in it is the gesture that wakes
  // the sound and takes the mouse, as that click was). Sandbox begins the sandbox here, in place; Bosses is the Bosses
  // page; the duels are the duel's own load. Leave to the title comes back to it. A link that says where it goes skips
  // it: ?sandbox, ?boss=, ?duel, ?king, ?gym, ?feel, ?verdict, ?still.
  const menuFirst = !duel && !bossMode && !bossFight && Boolean(spells) && !testing && !['sandbox', 'king', 'gym', 'feel', 'verdict', 'still'].some((k) => q.has(k));
  let covered = false;
  // (the address of the main menu is the plain one: whatever said which load this is goes once it has been acted on,
  // so that a refresh, or Patch's own launch, is the main menu again. A boss fight keeps ?boss= while it is fought)
  const plainUrl = () => { const u = new URL(location.href); for (const k of ['duel', 'then', 'sandbox', 'boss', 'level']) u.searchParams.delete(k); return u.toString(); };
  const cleanUrl = () => { try { if (location.href !== plainUrl()) history.replaceState(history.state, '', plainUrl()); } catch { /* not ours to change */ } };
  // (the duel's own load, for the duels chosen from the sandbox's menu: `then` says which to go straight into)
  const toDuelLoad = (then = '') => { const u = new URL(plainUrl()); u.searchParams.set('duel', ''); if (then) u.searchParams.set('then', then); location.href = u.toString().replace('duel=', 'duel'); };
  // (one main menu, whichever load it is: the duel's title is the same as the sandbox's, over the title's picture with
  // its painted name, the menu in the same place; the duel waits behind it, held. Not a reload of the plain page: that
  // would be a whole load each time a duel is backed out of, and the address is the plain one already)
  const showCover = () => { title.hidden = false; title.classList.remove('gone'); if (begin) begin.hidden = true; document.body.classList.add('covered'); };
  const hideCover = () => { document.body.classList.remove('covered'); title.classList.add('gone'); setTimeout(() => { if (!titled && !covered) title.hidden = true; }, 1400); };
  const toTitle = (page = 'main') => {
    titled = true; free = titleEye; titleT = 0; cleanUrl(); showCover();
    document.body.classList.add('titled'); document.body.classList.remove('menued', 'blurred');
    duel.held = true; duel.again(rulesKey);
    menuUp = true; deaf = true; duel.deaf = true; if (music) music.on = true; menu.show(page); run();
  };
  const fromTitle = () => {
    if (!titled) return;
    titled = false; free = null;
    document.body.classList.remove('titled', 'blurred'); hideCover();
    duel.held = false; menuUp = false; deaf = false; duel.deaf = false; if (music) music.on = false; menu?.hide();
  };
  leaveTitle = fromTitle;
  // (the sandbox's main menu: over the title's picture, which stays as it is; the meadow waits behind it, still)
  const toCover = (page = 'main') => {
    covered = true; cleanUrl(); showCover();
    document.body.classList.remove('menued', 'blurred');
    menuUp = true; deaf = true; if (music) music.on = true; menu.show(page); told(); run();
  };
  const fromCover = () => { if (!covered) return; covered = false; document.body.classList.remove('covered'); menuUp = false; deaf = false; if (music) music.on = false; menu.hide(); };
  const start = (pad, chosen = false) => {
    if (begun) return;
    if (menuFirst && !chosen) { if (!covered) toCover(); return; }
    fromCover();
    if (titled) { fromTitle(); if (duel) { duel.again(rulesKey); duel.forget(); } }
    if (!bossFight && !bossMode) cleanUrl();
    input.hush = true; input.forget();
    book?.warm(false); warmOver(false);
    begun = true; byPad = pad;
    title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
    if (!pad && !testing) lockPointer(dom);
    bossFight?.enter(bossAsked);
    run();
  };
  // The ways in, and the rest of what the title's menu holds. A duel with a friend (a room of your own, and a link to
  // send them) and a quick match with whoever else is looking are there where another player can be fought (the game
  // is on Patch); practice against the rival the game makes, and the sandbox, are there anywhere.
  const lobby = document.getElementById('lobby'), grab = document.getElementById('grab');
  const WHY = { left: 'Your rival left', lost: 'The connection was lost', room_full: 'That duel is full', room_not_found: 'That duel is over', room_needs_update: 'Reload the page to play', not_signed_in: 'Sign in with Patch to play another player' };
  let copied = null;
  // (in a game with the mouse let go and no menu up, they are told how to take it up again)
  const told = () => { if (grab) grab.hidden = !(begun && !paused && !locked && !menu?.shown && !testing && device !== 'pad'); };
  // (what is kept from one visit to the next)
  const SET = { sound: true, music: true, piece: 'achaidh', menu: 'paper', behind: true, look: 2, pad: 'auto', quality: 'auto', fps: false };
  const MENUS = [['paper', 'paper'], ['clicks', 'soft clicks'], ['balafon', 'a balafon'], ['off', 'none']];
  try { Object.assign(SET, JSON.parse(localStorage.getItem('small-magic.settings') ?? '{}')); } catch { /* nothing kept */ }
  const LOOK = [0.6, 0.8, 1, 1.3, 1.7], LOOKS = ['slow', 'gentle', 'as made', 'quick', 'fast'], look0 = input.sensitivity;
  let qualityWas = null;
  const settle = () => {
    showFps(SET.fps);
    // (the measure of quality: what Settings says; at `auto` the game finds it for itself, and chosen afresh it begins again from all of it)
    if (!grade.fixed && SET.quality !== qualityWas) {
      const first = qualityWas === null; qualityWas = SET.quality;
      if (GRADES.includes(SET.quality)) { grade.auto = false; regrade(SET.quality); }
      else { grade.auto = true; if (!first) { regrade('high'); findGrade(); } auto.left = 600; auto.frames.length = 0; auto.slow = 0; }
    }
    if (sound) sound.quiet = !SET.sound;
    if (music) { music.quiet = !SET.sound; music.off = !SET.music; music.piece = SET.piece; }
    if (hyperion) hyperion.music = SET.music;
    for (const score of [hymn, anthem, dirge, gazeBeats]) if (score) score.off = !SET.music;
    if (chant) { chant.off = !SET.music; chant.setQuiet(!SET.sound); }
    bookSounds = SET.menu;
    third = Boolean(SET.behind) && Boolean(me) && !q.has('first');
    input.sensitivity = look0 * (LOOK[SET.look] ?? 1); input.padLook = LOOK[SET.look] ?? 1;
    try { localStorage.setItem('small-magic.settings', JSON.stringify(SET)); } catch { /* nowhere to keep it */ }
  };
  // (what only ?dev can change is as made for everyone else, whatever was kept from a visit with ?dev)
  if (!dev) { SET.menu = 'paper'; SET.look = 2; }
  // The title's music (music.js): on while the title is up, and waiting for the first key or click as all sound must.
  const music = !testing && !q.has('nosound') && !q.has('nomusic') ? createMusic() : null;
  if (music) { for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => music.wake()); onQuiet = (v) => { SET.sound = !v; music.quiet = v; }; }
  lab.music = music;
  if (!testing) settle();
  const BACK = { do: 'back', text: 'Back' };
  const key = (k, what) => `<div><i>${k}</i><span>${what}</span></div>`;
  let bossSelect = null;
  const pages = {
    hyperion: () => ({ own: bossSelect }),
    main: () => ({
      // (why a duel did not start is said under the choices, not over them: the main menu stands in the one place always)
      // (Bosses second, under Sandbox: the two ways in that are always there to play alone, the boss fights being the new
      // one, ahead of the duels, two of which are only on Patch)
      lines: [
        { do: 'sandbox', text: 'Sandbox' },
        { do: 'bosses', text: 'Bosses' },
        { do: 'practise', text: 'Practise' },
        { do: 'friend', text: 'Play a friend', off: !online },
        { do: 'quick', text: 'Quick match', off: !online },
        dev && duel && { do: 'rules', text: 'Rules', value: duel.sets[rulesKey].name },
        { do: 'controls', text: 'Controls' },
        { do: 'settings', text: 'Settings' },
        { do: 'credits', text: 'Credits' },
      ],
      after: `${net?.state.why ? `<p><b>${WHY[net.state.why] ?? 'Could not connect'}</b></p>` : ''}${online ? '' : '<p class="small">Duels against other players are played on Patch</p>'}`,
    }),
    friend: () => ({ title: 'Play a friend', text: `<p>Send your friend the link</p>${copied && !copied.copied ? `<p class="link">${copied.link}</p>` : ''}`, lines: [{ do: 'copy', text: copied?.copied ? 'Link copied' : 'Copy link' }, BACK] }),
    // (nobody may be looking just then: the wait can be spent against the game's own rival, and the match begins
    // over it when someone comes)
    quick: () => ({ title: 'Quick match', text: '<p>Looking for a rival</p>', lines: [{ do: 'warmup', text: 'Practise while you wait' }, BACK] }),
    joining: () => ({ title: net?.state.mode === 'quick' ? 'Quick match' : 'Play a friend', text: '<p>Joining</p>', lines: [BACK] }),
    rules: () => ({ title: 'Rules', text: '<p class="small">Which rules a duel is fought by, while they are being tried</p>', lines: [...Object.entries(duel.sets).map(([k, v]) => ({ do: 'pick', rules: k, text: v.name, on: k === rulesKey })), BACK] }),
    controls: () => ({
      title: 'Controls',
      text: `<div class="keys">${(device === 'pad' ? (duel
        ? [[G('ls'), 'Move'], [G('rs'), 'Aim'], [G('south'), 'Jump, and again in the air'], [G('r2'), `Dash; upward with ${G('south')} held`], [`${G('r1')} tapped`, 'Lightning'], [`${G('r1')} held`, 'Fire, larger the longer'], [G('l2'), 'Ward'], [G('west'), 'Wall of stone'], [G('north'), 'Explosion'], [`${G('l1')} held`, 'Frost'], [G('r3'), 'Change the view'], [G('start'), 'Pause']]
        : [[G('ls'), 'Move'], [G('rs'), 'Look'], [G('l3'), 'Sprint'], [G('south'), 'Jump'], [G('east'), `Dash; upward with ${G('south')} held`], [G('r2'), 'Cast; hold for more'], ...(COLOSSUS ? [[`${G('r2')}, with the tenth spell`, 'The Colossus: hold, then let go']] : []), [`${G('l1')} ${G('r1')}`, 'Change spell, round the spells on keys'], [G('book'), `The book of spells, where spells are put on keys: ${G('ls')} or ${G('dpad')} steps through it, ${G('south')} or ${G('west')} asks which key, ${G('east')} shuts it`], [`Asked which key`, `Choose one on the ribbons with ${G('ls')} or ${G('dpad')} and press ${G('south')}: the spell is on it, and in hand (${G('west')}: the book stays); ${G('east')} leaves it`], [`${G('r2')}, then ${G('r2')} held and ${G('rs')}`, 'Cleave: time stops; draw the line, let go to cut'], [G('l2'), 'Cleave: never mind'], [`${G('r2')}, with The World`, 'Stop time, or let it move; held, wind it back'], [G('west'), 'Let time move, whatever is in hand, once it is stopped'], [`${G('l2')}, with The World`, 'The World strikes, in stopped time'], [`${G('r2')}, with Unlimited Void`, 'A fifth of a second; held through the words, it stays. Dash to step out'], [`${G('r2')} held, then ${G('l1')} ${G('r1')} or ${G('dpad')}`, `Shrine: left for the slow one, right for the fast; ${G('dpad')} up and down, how wide (10 to 60 m)`], ...(shades ? [[`${G('south')} twice`, bossFight ? 'Fly: not in a boss fight' : `Fly: ${G('south')} held rises, ${G('dpad')} down sinks, ${G('south')} twice again comes down`]] : []), [`${G('north')}, held`, 'Reset the meadow'], [G('r3'), 'Change the view'], [G('start'), 'Pause']])
        : duel ? [['W A S D', 'Move'], ['Space', 'Jump, and again in the air'], ['Shift', 'Dash; upward with Space'], ['Left button, tapped', 'Lightning'], ['Left button, held', 'Fire, larger the longer'], ['Right button', 'Ward'], ['F', 'Wall of stone'], ['Q or the wheel', 'Explosion'], ['E, held', 'Frost'], ['V', 'Change the view'], ['P or Esc', 'Pause'], ['M', 'Sound on or off']]
        : [['W A S D', 'Move'], ['Shift', 'Dash; upward with Space. Held on, sprint'], ['Space', 'Jump'], ['T', 'Stop time, or let it move: whatever is in hand, once it is stopped'], ...(shades ? [['Space twice', bossFight ? 'Fly: not in a boss fight' : 'Fly: Space held rises, C held sinks, Space twice again comes down']] : []), ['Left button', 'Cast; hold for more'], [keysSaid(), 'The spell on that key'], ['The wheel', 'Change spell, round the spells on keys'], ['Tab', 'The book of spells, where spells are put on keys; Tab again shuts it'], ['A click on a spell, in the book', 'The wheel of keys asks which key: click one, and it is on that key and in hand (what was there goes back to the book); click away, nothing changes'], ['Right button held, in the book', 'The wheel of keys: on a spell, flick to a key and let go to tie it there'], [`${keysSaid()}, in the book`, 'Tie the spell pointed at to that key at once'], ['The wheel, in the book', 'Turn the page'], ...(COLOSSUS ? [['The Colossus', 'Hold, then let go: a giant strikes where the circle is']] : []), [`${keyOf('cleave')}: click, then drag`, 'Cleave: time stops; draw the line, let go to cut'], [`${keyOf('purple')}: hold, then let go`, 'Void Lance: Draw, then Spurn, made one and thrown. Hold on for the incantation'], [`${keyOf('atomic')}: hold, then let go`, 'Nova Within: everything round you is dust. Hold on to reach everywhere'], [keyOf('mahoraga'), 'Mahoraga: select again to switch between ally and ritual'], [`${keyOf('time')}`, 'The World: press to stop time, again (or T) to let it move; hold to wind it back'], ['Right button, time stopped', 'The World strikes'], [`${keyOf('domain')}: click`, 'Unlimited Void: a fifth of a second; hold through the words and it stays. Dash to step out'], [`${keyOf('shrine')}: hold, then 1 or 2`, 'Shrine: 1 for the slow one, 2 for the fast; the wheel, how wide (10 to 60 m)'], ['Right button', 'Cleave: never mind'], ['R', 'Reset the meadow'], ['V', 'Change the view'], ['P or Esc', 'Pause'], ['M', 'Sound on or off'], ['H', 'Hide the line of controls']]).map(([a, b]) => key(a, b)).join('')}</div>`,
      lines: [BACK],
    }),
    settings: () => ({
      title: 'Settings',
      lines: [
        { do: 'sound', text: 'Sound', value: SET.sound ? 'on' : 'off' },
        dev && { do: 'menus', text: 'Menu sounds', value: MENUS.find(([k]) => k === SET.menu)?.[1] ?? 'paper', off: !SET.sound },
        music && { do: 'music', text: 'Music', value: SET.music ? 'on' : 'off' },
        music && !begun && { do: 'piece', text: 'Piece', value: music.pieces.find((p) => p.id === SET.piece)?.name ?? '', off: !SET.music || !SET.sound },
        { do: 'view', text: 'View', value: SET.behind ? 'from behind him' : 'through his eyes' },
        { do: 'quality', text: 'Quality', value: grade.fixed ? grade.name : GRADES.includes(SET.quality) ? SET.quality : `auto (${grade.name})`, off: grade.fixed },
        { do: 'fps', text: 'Show FPS', value: SET.fps ? 'on' : 'off' },
        // (once the Divine General is theirs: whether he comes as theirs, or the ritual is fought again)
        mahoraga?.tamed && { do: 'mahoraga', text: 'Mahoraga', value: mahoraga.ritual ? 'the ritual, untamed' : 'at your side' },
        dev && { do: 'look', text: 'Looking about', value: LOOKS[SET.look] ?? 'as made' },
        { do: 'padkind', text: 'Controller shown as', value: KINDS.find(([k]) => k === SET.pad)?.[1] ?? KINDS[0][1] },
        BACK,
      ],
    }),
    // (in a game: stopped, or, against another player, only the mouse let go, for their page goes on)
    pause: () => (bossFight ? {
      // (Boss Mode: Leave the fight is the Bosses page again)
      title: 'Paused', esc: 'resume',
      lines: [{ do: 'resume', text: 'Resume' }, { do: 'retry', text: 'Retry' }, { do: 'controls', text: 'Controls' }, { do: 'settings', text: 'Settings' }, { do: 'unfight', text: 'Leave the fight' }],
    } : {
      title: net?.playing ? '' : 'Paused', esc: 'resume',
      lines: [{ do: 'resume', text: 'Resume' }, hyperion?.outcome && { do: 'hyperion-retry', text: 'Fight again' }, { do: 'controls', text: 'Controls' }, { do: 'settings', text: 'Settings' }, !duel && { do: 'credits', text: 'Credits' }, !duel && spells && { do: 'bosses', text: 'Bosses' }, { do: 'leave', text: net?.playing ? 'Leave the duel' : 'Leave to the title' }],
    }),
    credits: () => ({
      title: 'Credits',
      text: '<p><b>Small Magic: Eclipse</b> is made by oddava, with Patch, from <i>Small Magic</i> by blendi. This dragon encounter remix is by Aditya Pandey.</p><p>Vahni, the Fire Dragon model, is by vinish.dev (vinish.dev/free-3d-models/dragons), CC BY 4.0. The spear model is by KayKit (kaylousberg.itch.io/fantasy-weapons-bits), CC0.</p><p>Orvane, the Ashen King: his body is modelled in Blender for this game, and the Ashen Verdict is animated on his own rig in Blender. His fire, embers and ash are made in code.</p><p>The Shrine is pmar&rsquo;s spell: the idea of it and its first making, in his remix of this game.</p><p>Music: "Achaidh Cheide", "Enchanted Valley" and "Evening Fall (Harp)" by Kevin MacLeod (incompetech.com), licensed Creative Commons: By Attribution 4.0, creativecommons.org/licenses/by/4.0. The Shrine&rsquo;s music ("shrine.ogg") is made for this game with a music model.</p><p>The meadow, the staff, the spells and their circles are made in code; so is the Warden, his body and every move, and the way a fight is staged: its stopped moments, its camera and its sound. The medallions (all but the Ashen King&rsquo;s, inked from his model), the book of spells and the frame of a life are painted with image models.</p><p>Type: IM FELL French Canon, Igino Marini&rsquo;s digitisation of the Fell types, and Alegreya by Huerta Tipogr&aacute;fica, both SIL Open Font License 1.1. The book&rsquo;s hand is "Dr Sugiyama" by Alejandro Paul (Sudtipos), SIL Open Font License 1.1.</p><p>Footsteps on grass: Kenney&rsquo;s Impact Sounds (kenney.nl), CC0. The recordings are from the Sonniss GDC Game Audio Bundles. The old wizard (?wizard) and his moves are from Mixamo.</p><p>Built on three.js, on three-avbd by Steven Bobyn, and on Patch&rsquo;s destruction block for what breaks.</p>',
      lines: [BACK],
    }),
  };
  // Boss Mode's pages: the Bosses, the Leaderboards, a fight's result (boss-ui.js). Here, in Boss Mode, a boss is fought
  // again at once; anywhere else, Boss Mode is loaded for him.
  const bossFlags = ['duel', 'king', 'gym', 'feel', 'verdict', 'model'];
  const travel = (id) => { const u = new URL(location.href); for (const k of bossFlags) u.searchParams.delete(k); u.searchParams.set('boss', id); location.href = u.toString(); };
  const playBoss = (id) => { try { const u = new URL(plainUrl()); u.searchParams.set('boss', id); history.replaceState(history.state, '', u.toString()); } catch { /* not ours to change */ } if (paused) setPaused(false); else if (menu?.shown) shut(); bossFight.enter(id); input.hush = true; input.forget(); if (device !== 'pad') lockPointer(dom); };
  const bossTitle = () => { location.href = plainUrl(); };
  bossUi = Object.assign(createBossUi({ fight: bossFight, boards: createBoards(), inBoss: Boolean(bossFight), page: (to) => { if (to === 'bosses' && bossFight) cleanUrl(); page(to); }, draw: () => menu?.draw(), current: () => menu?.page ?? null, play: playBoss, replay: () => retryHyperion(), travel, toTitle: bossTitle, sealedEl: promptEl }), {
    /** The fight is over: the world stopped under its result, and the mouse let go to choose. */
    ended(r) { document.exitPointerLock?.(); setPaused(true); if (menu) bossUi.result(r); },
  });
  Object.assign(pages, bossUi.pages);
  // (in Boss Mode with no fight going, nothing is resumed: the menu stays until a boss is chosen or the title)
  const bossHeld = () => Boolean(bossFight) && !bossFight.live;
  // Looking for a rival while practising: said on the page, and what it says when one comes.
  let warming = false, seekT = 0;
  const seek = document.getElementById('seek');
  const seekSay = (text, ms = 0) => { if (!seek) return; clearTimeout(seekT); seek.hidden = !text; seek.textContent = text ?? ''; seek.classList.toggle('here', ms > 0); if (ms) seekT = setTimeout(() => { seek.hidden = true; }, ms); };
  // (a menu over a game puts the book of spells away, with nothing taken)
  const page = (to) => { document.body.classList.toggle('blurred', to !== 'main' && !net?.playing); document.body.classList.toggle('menued', begun); if (begun) { deaf = true; if (duel) duel.deaf = true; spells?.cancelHold(); takeUp(book?.drop() ?? -1); } menu.show(to); told(); };
  // (the menu taken off a game that goes on: the keys are the wizard's again, and nothing typed meanwhile is cast)
  const shut = () => { menu.hide(); document.body.classList.remove('blurred', 'menued'); deaf = false; input.hush = true; input.forget(); if (duel) { duel.deaf = false; duel.forget(); } told(); };
  // Out of a game, back to the title. (The sandbox is a different loading of the page: it is left by loading the other.)
  const leave = () => {
    // (the sandbox, however it was come to: its main menu, here, over the title's picture, the meadow as it was left)
    if (!duel) { if (bossFight || bossMode) return bossTitle(); spells?.cancelHold(); begun = false; paused = false; sound?.dull(false); document.exitPointerLock?.(); input.forget(); toCover('main'); return; }
    if (net?.playing || warming) net.leave();
    warming = false; seekSay(null);
    begun = false; paused = false; menuUp = false; sound?.dull(false); document.exitPointerLock?.();
    if (net) net.state.why = null;
    toTitle('main');
  };
  const menu = !testing ? createMenu({
    root: lobby, name: '<span class="logo" role="img" aria-label="Small Magic: Eclipse"></span><span class="sub">Eclipse</span>', under: duel ? 'a duel of wizards' : (bossFight || bossMode) ? 'boss mode' : `a meadow, and ${spellsSaid} spells`, pages,
    hear: (what, l) => { if (l?.do !== 'menus') sound?.cue('menu', { set: SET.menu, what: what === 'choose' && ['practise', 'friend', 'quick', 'sandbox'].includes(l?.do) ? 'start' : what }); },
    act: (l, from) => {
      const act = l.do;
      if (bossUi?.act(l, from)) return;
      if (act === 'unfight') { bossFight?.leave(); page('bosses'); return; }
      if (act === 'resume') { lockPointer(dom); if (net?.playing) shut(); else setPaused(false); return; }
      if (act === 'leave') return leave();
      if (act === 'hyperion-retry') return retryHyperion();
      // (from the sandbox's menu, the duels are the duel's own load)
      if (!duel && ['practise', 'friend', 'quick'].includes(act)) return toDuelLoad(act);
      if (act === 'practise') start(device === 'pad');
      else if (act === 'friend') { copied = null; net.friend(); }
      else if (act === 'quick') net.quick();
      else if (act === 'warmup') { warming = true; seekSay('Looking for a rival'); start(device === 'pad'); }
      else if (act === 'copy') net.invite().then((r) => { copied = r; menu.draw(); });
      // (the sandbox: here, in place, from its own menu; from the duel's title, its own load, past the menu)
      else if (act === 'sandbox') { if (!duel) { lockPointer(dom); start(device === 'pad', true); } else { const u = new URL(plainUrl()); u.searchParams.set('sandbox', ''); location.href = u.toString().replace('sandbox=', 'sandbox'); } }
      else if (act === 'pick') pickRules(l.rules);
      else if (act === 'sound') { SET.sound = !SET.sound; settle(); menu.draw(); }
      else if (act === 'fps') { SET.fps = !SET.fps; settle(); menu.draw(); }
      else if (act === 'mahoraga') { mahoraga.ritual = !mahoraga.ritual; menu.draw(); }
      else if (act === 'quality') { const all = ['auto', ...GRADES.slice().reverse()]; SET.quality = all[(all.indexOf(SET.quality) + 1) % all.length]; settle(); menu.draw(); }
      else if (act === 'music') { SET.music = !SET.music; settle(); menu.draw(); }
      else if (act === 'menus') { const i = MENUS.findIndex(([k]) => k === SET.menu); SET.menu = MENUS[(i + 1) % MENUS.length][0]; settle(); menu.draw(); setTimeout(() => sound?.cue('menu', { what: 'choose', set: SET.menu }), 260); }
      else if (act === 'piece') { const all = music.pieces, i = all.findIndex((p) => p.id === SET.piece); SET.piece = all[(i + 1) % all.length].id; settle(); menu.draw(); }
      else if (act === 'view') { SET.behind = !SET.behind; settle(); menu.draw(); }
      else if (act === 'look') { SET.look = (SET.look + 1) % LOOK.length; settle(); menu.draw(); }
      else if (act === 'padkind') { const i = KINDS.findIndex(([k]) => k === SET.pad); SET.pad = KINDS[(i + 1) % KINDS.length][0]; settle(); showDevice(); menu.draw(); }
      else if (act === 'back') { if (!begun && (net?.state.phase === 'waiting' || net?.state.phase === 'joining')) net.leave(); else page(begun ? 'pause' : 'main'); }
      else if (pages[act]) page(act);
    },
  }) : null;
  if (menu) bossSelect = createBossSelect({
    root: lobby, bosses: [HYPERION], levels: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], level,
    fight: (_, difficulty) => {
      try { localStorage.setItem(LEVEL_KEPT, difficulty); } catch { /* storage is optional */ }
      const next = new URL(plainUrl());
      for (const k of bossFlags) next.searchParams.delete(k);
      next.searchParams.set('boss', 'hyperion'); next.searchParams.set('level', difficulty);
      location.href = next;
    },
    back: () => page('bosses'),
    hear: (what) => sound?.cue('menu', { set: SET.menu, what: what === 'choose' ? 'start' : what }),
  });

  showDevice();
  // (what the menu shows follows what is going on with the other player)
  const draw = () => {
    if (!menu || !titled || !net) return;
    const s = net.state, on = menu.page;
    const want = s.phase === 'joining' ? 'joining' : s.phase === 'waiting' ? (s.mode === 'quick' ? 'quick' : 'friend') : ['friend', 'quick', 'joining'].includes(on) ? 'main' : on;
    if (want !== on) page(want); else menu.draw();
  };
  // Which rules: kept from one visit to the next; in a duel, the keys 5 6 7 8 9 0 change them (the room's maker's do, for both).
  const KEYS = { Digit5: 'duel', Digit6: 'blast', Digit7: 'now', Digit8: 'ring', Digit9: 'fade', Digit0: 'spark' };
  let rulesKey = q.get('rules') ?? 'duel';
  try { if (dev && !q.has('rules')) rulesKey = localStorage.getItem('duel-rules-3') ?? 'duel'; } catch { /* nowhere to keep it */ }
  if (!duel?.sets[rulesKey]) rulesKey = 'duel';
  const pickRules = (key) => {
    rulesKey = key;
    try { localStorage.setItem('duel-rules-3', key); } catch { /* nowhere to keep it */ }
    if (net.playing) net.setRules(key); else { net.setRules(key); duel.again(key); }
    draw();
  };
  if (duel) { net.setRules(rulesKey); duel.use(rulesKey); }
  onNet = (s) => {
    if (warming && s.phase === 'playing') {
      // a rival has come while the wait was being spent practising: the match begins over the practice, from its
      // first round, whatever was going on (a menu up, the game stopped)
      warming = false;
      seekSay('Your rival is here', 3200);
      if (paused) setPaused(false);
      if (menu?.shown) shut();
      input.hush = true; duel.forget();
    } else if (warming && s.phase !== 'waiting' && s.phase !== 'joining') {
      // (the looking came to nothing: the practice goes on as plain practice)
      warming = false; seekSay(null);
    } else if (s.phase === 'playing' && !begun) {
      // the other player is here: the title goes, and the page runs whatever the mouse is doing
      fromTitle(); input.hush = true;
      begun = true; paused = false; pauseEl.hidden = true;
      title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
      lockPointer(dom);
      run();
    } else if (begun && s.phase === 'idle' && s.why) {
      // the duel ended under them: back to the title, which says why
      begun = false; document.exitPointerLock?.();
      paused = false; menuUp = false; sound?.dull(false);
      if (titleOn) toTitle('main'); else { title.hidden = false; title.classList.remove('gone'); run(); }
    }
    draw(); told();
  };
  addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { shown = !document.hidden; if (music) music.hidden = document.hidden; if (document.hidden) setPaused(true); else run(); });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === dom;
    if (locked && !now && !byPad) setPaused(true);
    // (against another player nothing stops: the menu is only laid over the fight, and goes when the mouse is taken up)
    if (menu && begun && net?.playing) { if (locked && !now) page('pause'); else if (now && menu.shown) shut(); }
    locked = now; if (now) byPad = false; told();
  });
  addEventListener('keydown', (e) => {
    useDevice('keys');
    if (!begun) { if (titleOn || covered) { if (menu.key(e)) e.preventDefault(); } else if (!['F11', 'F12'].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) start(false); return; }
    // (a menu over the game takes the keys; P carries on as it stopped)
    if (menu?.shown) { if (e.code === 'KeyP' && !e.repeat) { if (paused && !bossHeld()) setPaused(false); else if (net?.playing) shut(); } else if (menu.key(e)) e.preventDefault(); return; }
    // (P stops the game; against another player nothing can stop, and it only lets the mouse go and lays the menu over the fight)
    if (e.code === 'KeyP' && !e.repeat) { if (net?.playing) { document.exitPointerLock?.(); if (menu) page('pause'); } else setPaused(!paused); }
    if (e.code === 'KeyV' && me) third = !third;
    if (e.code === 'KeyR' && !e.repeat && spells && begun && !paused) requestReset();
    // (the book of spells up: a number key ties the spell pointed at to that key, or the one its wheel of keys is round)
    if (book?.shown && !e.repeat) { const n = CODES.indexOf(e.code); if (n >= 0) takeUp(book.key(n)); }
    // (which rules: against the game's own rival, anyone's keys; against a player, the room's maker's)
    if (dev && duel && KEYS[e.code] && !e.repeat && (!net.playing || net.state.maker)) pickRules(KEYS[e.code]);
  });
  // (the book of spells up: a click takes what is pointed at, or brings up the wheel of keys to ask which key if it
  // has none, and on that wheel chooses the key; the right button held on a spell holds that wheel up, is never mind
  // to one that is asking, and off any spell puts the book away; none of them is a cast)
  addEventListener('mousedown', (e) => { if (book?.shown && begun && !paused && !menu?.shown && e.button !== 1) { if (e.button !== 2) takeUp(book.take()); else if (book.asking) book.refuse(); else if (book.pointed >= 0 || book.wheeled) wheelHeld = true; else takeUp(book.drop()); spells.release(); } });
  addEventListener('mouseup', (e) => { if (e.button === 2) wheelHeld = false; else if (e.button === 0 && book?.shown && begun) takeUp(book.lift()); });
  addEventListener('blur', () => { wheelHeld = false; });
  addEventListener('mousedown', () => { useDevice('keys'); if (!begun) { if (!titleOn && !covered) start(false); } else if (paused) { if (!menu) { lockPointer(dom); setPaused(false); } } else if (!locked && !menu?.shown && !testing) lockPointer(dom); });
  // A pad, looked at every frame, even while the game is stopped: any of its buttons says it is what is in hand; in a
  // menu its d-pad or left stick moves, its bottom button chooses and its right one goes back; and Start stops the
  // game and starts it again (against another player, lays the menu over the fight and takes it off).
  const was = { start: false, south: false, east: false, way: 0, since: 0, last: performance.now() };
  const padWatch = () => {
    const pad = testing || q.has('nopad') ? null : padNow();
    const now = performance.now(), dt = (now - was.last) / 1000; was.last = now;
    const down = (i) => Boolean(pad?.buttons[i]?.pressed);
    const any = Boolean(pad?.buttons.some((b, i) => i !== 16 && (b.pressed || b.value > 0.4))), tilt = pad ? Math.max(...pad.axes.slice(0, 4).map(Math.abs)) : 0;
    if (pad && (any || tilt > 0.5)) { padKind = kindOf(pad.id); useDevice('pad'); if (begun) byPad = true; }
    if (any && !begun && !titleOn && !covered) start(true);
    const startDown = down(9), south = down(0), east = down(1);
    if (menu?.shown) {
      // (held, a way goes on being stepped: after a moment, and then quickly)
      const ay = pad?.axes[1] ?? 0, way = down(12) || ay < -0.6 ? -1 : down(13) || ay > 0.6 ? 1 : 0;
      if (way !== was.way) { was.since = 0; if (way) menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); }
      else if (way) { was.since += dt; if (was.since > 0.42) { was.since -= 0.13; menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); } }
      was.way = way;
      if (south && !was.south) menu.key({ code: 'Enter' });
      else if (east && !was.east) menu.key({ code: 'Escape' });
      else if (startDown && !was.start && begun) { if (paused && !bossHeld()) setPaused(false); else if (net?.playing) shut(); }
    } else if (begun && startDown && !was.start) { byPad = true; if (net?.playing) page('pause'); else setPaused(true); }
    was.start = startDown; was.south = south; was.east = east;
    requestAnimationFrame(padWatch);
  };
  requestAnimationFrame(padWatch);
  // (with a pad plugged in, they are told it can begin the game too)
  addEventListener('gamepadconnected', () => { if (!testing) begin.textContent = 'Click, or press any button, to begin'; });
  // Patch may ask for less to be drawn on a PC that struggles: it lowers the pixel ratio the page sees, so the view is fitted again
  window.patch?.addEventListener?.('qualitychange', () => { sharp.reset(true); fitView(); });
  // ready: the bar is full, and they are asked to begin
  ready = true;
  bar?.style.setProperty('--p', 1);
  loading?.remove();
  if (begin) begin.hidden = titleOn || menuFirst;
  // (a duel: the cover goes, and there is the meadow with the menu over it; and what was chosen to go into, from the
  // sandbox's menu, is gone into)
  if (titleOn) {
    toTitle('main');
    const then = q.get('then');
    if (then === 'practise') start(false); else if (then === 'friend' && online) { copied = null; net.friend(); } else if (then === 'quick' && online) net.quick();
  }
  // (the plain load: the main menu, over the title's picture, at once)
  if (menuFirst) toCover('main');
  if (testing) start(false);
  // (Patch's test holds the walking keys for a few seconds, several times over, and looks for the picture moving each
  // time: so once they have been let go a while, the duel is begun again, and he walks from his own end each time and
  // not into the ring's edge.)
  if (testing && duel) {
    const walk = new Set(); let idle = 0, from = null;
    addEventListener('keydown', (e) => { if (['KeyW', 'ArrowUp'].includes(e.code)) walk.add(e.code); });
    addEventListener('keyup', (e) => walk.delete(e.code));
    setInterval(() => {
      if (!begun || duel.game.phase !== 'fight') { from = null; idle = 0; return; }
      from ??= { x: walker.feet.x, z: walker.feet.z };
      idle = walk.size ? 0 : idle + 0.25;
      if (idle >= 2 && Math.hypot(walker.feet.x - from.x, walker.feet.z - from.z) > 3) { from = null; idle = 0; duel.again(rulesKey); }
    }, 250);
  }
  // (opened from a friend's link: straight into their room)
  net?.launched().then((code) => { if (code) net.join(code); });
  // (opened from a friend's link as the sandbox, as the game opens: the duel is loaded, and goes into their room)
  if (!duel && wizards && !testing) invited().then((code) => { if (code) toDuelLoad(); });
}
lab.reset = resetMeadow;
// (for tools/mahoraga-look.mjs: a Divine General of its own, stood up where it is told, to be looked at)
lab.lookMahoraga = () => { const b = lookBody({ air }); scene.add(b.root, b.wheelPivot); b.root.visible = true; b.wheel.visible = true; return b; };
lab.camera = camera; // (for the checks that ask what is on screen where: tools/ui-clear-check.mjs)
lab.ready = true;
// for the measuring tools
window.__block = { ready: true, timings, set() {} };
// (the measuring tools go straight in)
lab.begin = () => { if (!begun) { leaveTitle?.(); book?.warm(false); warmOver(false); begun = true; title?.remove(); run(); } };

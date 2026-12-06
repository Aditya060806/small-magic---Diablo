import * as THREE from 'three';
import { LEVELS, bossBest, HYPERION } from './boss-select.js';
import { createBossTheme } from './music.js';
import { SPELLS, KEYS } from './spells.js';
import { loadTitan } from './titan.js';
import { createTitanBody } from './titan-body.js';
import { createTitanSkin } from './titan-skin.js';
import { loadMoves } from './titan-moves.js';
import { createWalkTrial } from './titan-walk.js';
import { createBossHud } from './boss-hud.js';
import { gradeOf, moveName } from './boss-mode.js';
import { createFight } from './titan-fight.js';
import { createCrack } from './titan-crack.js';
import { createSlam } from './titan-slam.js';
import { createSunCut } from './titan-cut.js';
import { createShock } from './titan-shock.js';
import { createStarHole } from './titan-hole.js';

const BOSS = { health: 1000, shot: 2, great: 45, pillar: 12, vermilion: 4, cleave: 20, shrine: 20, blast: [90, 30, 16], sun: [70, 14, 220], gaze: [10, 20], gazeSlows: 0.55, inNova: 0.5, spear: [10, 40], spearIn: [5, 25] };
// (no meter: against him the dashes are free, main.js gustOn)
const DASHES = 0;

export async function createHyperion({ air, world, scene, fx, fire, ruin, camera, renderer, walker, spells, blast, cleave, constellation, vermilion, earth, zenith, gaze, smite, time, sound, withMusic, level, dash, ended = null }) {
  const titan = await loadTitan({ air, world, scene });
  let titanMoves;
  try { titanMoves = await loadMoves(titan, undefined, { world }); }
  catch (e) { scene.remove(titan.body); throw e; }
  const audition = createWalkTrial({ titan, moves: titanMoves, walker, bench: false });
  const walk = audition.stride;
  await titanMoves.ensure(walk.idle);
  const attacks = [titanMoves.slams[0], titanMoves.swipeR, titanMoves.plant, titanMoves.clap, titanMoves.throw, titanMoves.nova];
  const clips = [walk.walk, titanMoves.run.id, ...attacks.map(move => move.id)];
  await Promise.all(clips.map(id => titanMoves.ensure(id)));
  const titanBody = createTitanBody(titan);
  const titanSkin = createTitanSkin({ titan, fx, air, scene, world });
  titan.wounds.warm(renderer);
  const start = world.start;
  titan.place(start.x + Math.sin(start.yaw) * 52, start.z + Math.cos(start.yaw) * 52, start.yaw + Math.PI);

  const heard = (what, data) => sound?.cue(what, data);
  const bossHud = createBossHud({ camera, name: HYPERION.name, kicker: HYPERION.kicker, health: BOSS.health, yours: LEVELS[level].yours, his: LEVELS[level].his, dashes: DASHES, dash,
  carried: () => spells.bar.map((i, slot) => ({ k: SPELLS[i].key, art: SPELLS[i].art ?? String(i + 1), c: SPELLS[i].colour, key: KEYS[slot] })),
  state: (k) => { const sel = SPELLS[spells.selected]?.key === k; if (k === 'time' && time.only && time.phase === 'still') return { left: 0, sel, on: true, g: time.stopLeft }; return { left: spells.waitOf(k), sel, on: sel && spells.casting, g: sel ? spells.charge : 0 }; } });

  const titanSlam = createSlam({ air, scene, fx, fire });
  const titanHole = createStarHole({ air, scene });
  const titanShock = createShock({ air, scene, fx, world, heard });
  const titanFight = createFight({ titan, moves: titanMoves, trial: audition, bench: false, walker, hud: bossHud, fx, world, fire, ruin,
    crack: createCrack({ scene, air, world, fx, fire, ruin, slam: titanSlam }),
    slam: titanSlam, shock: titanShock, sunCut: createSunCut({ scene, air, fx, slam: titanSlam }), heard });
  titanFight.active = false;
  titanFight.printed = (x, y, z, yaw) => titanSkin.print(x, y, z, yaw);
  const theme = withMusic ? createBossTheme({ ctx: () => sound?.ctx }) : null;
  let elapsed = 0, outcome = '', weighK = 0, heat = 0, musicOn = true, themeOn = false;
  const starDir = new THREE.Vector3(), trodAt = new THREE.Vector3(), inkTo = new THREE.Vector3();
  let starOn = false, hasFootstep = false, gazeTold, smiteTold;
  // ---- what happened in the fight, for its result (boss-mode.js gradeOf, boss-ui.js) ----
  // (his moves by the names the result gives them: titan-fight.js `strike`)
  const BY = { blow: 'sunFist', run: 'run', throw: 'sunThrow', clap: 'clap', crack: 'crack', nova: 'nova' };
  const ATTACKS = new Set(['blow', 'plant', 'clap', 'throw', 'nova']), AFTER_MOVE = 1.6;
  const tally = { hits: 0, damage: 0, byMove: {}, evaded: 0, sunCuts: 0, novaUnhurt: 0, dashes: 0, casts: {} };
  // (each of his moves, from its start until a little after it, while its fronts and rings still run: evaded if none of it touched you)
  let move = null, wasState = 'walk', wasCasting = false, wasRed = null, result = null, endIn = -1;
  const after = [];
  const settle = (m) => after.push({ t: AFTER_MOVE, hit: m.hit, nova: m.nova });
  const hurt = bossHud.hurt;
  bossHud.hurt = (amount, where, by) => {
    const was = bossHud.you;
    hurt(amount, where, by);
    const took = was - bossHud.you;
    if (took > 0 && !outcome) {
      tally.hits++; tally.damage += took;
      const m = BY[by] ?? by ?? 'sunFist'; tally.byMove[m] = (tally.byMove[m] ?? 0) + 1;
      if (move) move.hit = true;
      for (const a of after) a.hit = true;
    }
    if (!spells.casting) return;
    spells.interrupt();
    const at = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(4).add(camera.position);
    at.y -= 1.5;
    bossHud.hud.word('Broken', at);
  };
  const aim = new THREE.Vector3(), from = new THREE.Vector3(), near = new THREE.Vector3(), seg = new THREE.Vector3(), mid = new THREE.Vector3(), at = new THREE.Vector3();
  // (the places on him his cracks run through, each going as he goes: what embers leave. The newest are kept)
  const scars = [], out = new THREE.Vector3(), lies = new THREE.Vector3(); let owed = 0;
  const ember = (f, quick) => {
    f.pin.at(out); f.pin.way(lies.set(0, 1, 0)); const k = titan.tall / 19, hot = Math.random();
    fx.spawn({ kind: 1, x: out.x + lies.x * 0.25 * k + fx.rnd(0.12), y: out.y + lies.y * 0.25 * k + fx.rnd(0.12), z: out.z + lies.z * 0.25 * k + fx.rnd(0.12),
      vx: lies.x * (quick ? 4 + 5 * Math.random() : 0.7 + 0.9 * Math.random()) + fx.rnd(quick ? 2.2 : 0.5), vy: lies.y * (quick ? 4 : 0.8) + (quick ? 1.5 + 3 * Math.random() : 0.5 + 0.8 * Math.random()), vz: lies.z * (quick ? 4 + 5 * Math.random() : 0.7 + 0.9 * Math.random()) + fx.rnd(quick ? 2.2 : 0.5),
      life: quick ? 0.5 + 0.7 * Math.random() : 0.9 + 1.5 * Math.random(), size: quick ? [0.09, 0.03] : [0.06 + 0.05 * Math.random(), 0.03], colour: [1, 0.4 + 0.5 * hot, 0.1 + 0.4 * hot * hot], grav: quick ? -6 : 0.5, drag: quick ? 0.6 : 0.7, wind: 0.5 });
  };
  /** A frame of them: the front passing a place throws sparks from it; after, embers rise from the cracks, more the more of them there are. */
  titan.embers = (dt) => {
    if (bossHud.boss >= BOSS.health && !titan.wounds.count) scars.length = 0;
    if (!scars.length || dt <= 0) return;
    let open = 0;
    // (a place that has mended gives none)
    for (const f of scars) { f.left -= dt; if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) for (let n = 0; n < 3; n++) ember(f, true); } else if (f.left > 0) open++; }
    while (scars.length && scars[0].left <= 0) scars.shift();
    if (!scars.length) return;
    owed += dt * Math.min(46, open * 0.22);
    for (; owed >= 1; owed -= 1) { const f = scars[Math.floor(Math.random() * scars.length)]; if (f.wait <= 0 && f.left > 0) ember(f, false); }
  };
  /** A blow reaches him: he is lit, and it is taken from his life and written there. */
  // (while time is stopped what a spell takes from him is kept, and he is given it, one blow after another, as time is let go)
  const kept = []; let keptIn = 0;
  const harm = (amount, kind, where, light) => { if (titanFight?.state === 'nova') amount = Math.max(1, Math.round(amount * BOSS.inNova)); if (time.phase !== 'idle') { kept.push([amount, kind, where.clone(), light]); return; } titan.strike(light); bossHud.hit(amount, kind, where); };
  titan.given = (dt) => { if (!kept.length || time.phase !== 'idle') return; keptIn -= dt; while (kept.length && keptIn <= 0) { const [amount, kind, where, light] = kept.shift(); titan.strike(light); bossHud.hit(amount, kind, where); keptIn += 0.08; } if (!kept.length) keptIn = 0; };
  /** The side of his chest that faces a place (where a blow from there is written). */
  const facing = (p) => at.copy(titan.chest).addScaledVector(from.copy(p).sub(titan.chest).setY(0).normalize(), 3 * titan.tall / 26);
  spells.foeBody = titanBody;
  spells.extraLight = titan.light;
  /** How far a place on the ground is from him, less how thick he is (m). */
  const off = (p) => Math.max(0, Math.hypot(p.x - titan.at.x, p.z - titan.at.z) - 0.16 * titan.tall);
  if (constellation) {
    constellation.target = () => aim.copy(titan.chest).addScaledVector(from.copy(camera.position).sub(titan.chest).setY(0).normalize(), 3.4 * titan.tall / 26);
    constellation.passed = (a, b, great, shot) => {
      if (shot?.hit) return;
      // (how near this stretch of it came to the middle of him)
      seg.copy(b).sub(a); const t = Math.min(1, Math.max(0, near.copy(titan.chest).sub(a).dot(seg) / Math.max(1e-6, seg.lengthSq())));
      if (near.copy(a).addScaledVector(seg, t).distanceTo(titan.chest) >= (great ? 6 : 4.4) * titan.tall / 26) return;
      if (shot) shot.hit = true;
      harm(great ? BOSS.great : BOSS.shot, 'constellation', facing(a), great ? 0.9 : 0.4);
    };
  }
  if (vermilion) {
    vermilion.target = () => aim.copy(titan.chest).addScaledVector(from.copy(camera.position).sub(titan.chest).setY(0).normalize(), 3.4 * titan.tall / 26);
    // (it has struck him where it comes within his thickness, between his feet and his crown)
    vermilion.hits = (a, b) => {
      const y0 = world.ground(titan.at.x, titan.at.z);
      for (const p of [mid.copy(a).lerp(b, 0.5), b]) if (p.y > y0 - 1 && p.y < y0 + titan.tall * 1.02 && Math.hypot(p.x - titan.at.x, p.z - titan.at.z) < 0.16 * titan.tall) return p;
      // (or to the middle of him, wherever he is holding it)
      seg.copy(b).sub(a); const t = Math.min(1, Math.max(0, near.copy(titan.chest).sub(a).dot(seg) / Math.max(1e-6, seg.lengthSq())));
      return near.copy(a).addScaledVector(seg, t).distanceTo(titan.chest) < 4.4 * titan.tall / 26 ? near : null;
    };
    // (how wide of him a look is: of the nearest of him to it, from his feet to his crown)
    vermilion.wide = (o, v) => {
      const y0 = world.ground(titan.at.x, titan.at.z); let least = v.angleTo(seg.copy(titan.chest).sub(o));
      for (let k = 0; k <= 6; k++) least = Math.min(least, v.angleTo(seg.set(titan.at.x, y0 + titan.tall * k / 6, titan.at.z).sub(o)));
      return least;
    };
    vermilion.impact = (p, onHim) => { if (onHim) harm(BOSS.vermilion, 'red', p.clone(), 0.5); };
  }
  if (earth) {
    const shin = { x: 0, y: 0, z: 0 };
    earth.rival = { get present() { shin.x = titan.shin.x; shin.y = titan.shin.y - 1.1; shin.z = titan.shin.z; return true; }, feet: shin, knock() {}, warded() {} };
    earth.impact = (p) => harm(BOSS.pillar, 'earth', p, 0.6);
  }
  // (the Explosion and the sun: by how near their middle is to him; most at the middle, least at their edge)
  blast.onImpact = (c, might = 1) => { const d = off(c), [most, least, wide] = BOSS.blast; if (d < wide) harm((most + (least - most) * d / wide) * (0.4 + 0.6 * might), 'blast', facing(c), 1); };
  if (zenith) zenith.onLand = ({ at: g, might, reach }) => { const d = off(g), wide = reach * 1.1; if (d < wide) harm(Math.min(BOSS.sun[2], BOSS.sun[0] + BOSS.sun[1] * might) * (1 - 0.7 * d / wide), 'sun', facing(g), 1); };
  // (the Cleave: if its sheet passes through him anywhere from his shins to his shoulders)
  // (the Gaze: its opening blow, and each beat after it, while he stands under the eyes)
  if (gaze) gazeTold = (o) => { if ((o?.what === 'wake' || o?.what === 'pulse') && off(o.p) < gaze.foot) { harm(BOSS.gaze[o.what === 'wake' ? 0 : 1], 'gaze', facing(camera.position), 0.6); titanFight?.press?.(); } };
  // (Zeus's Spear: what the sky brings down it, by how far it was gathered and how near him it stands)
  // (planted in him, it lights him as a blow does; and what the sky brings down it is all his, as if it stood at his very feet)
  if (smite) smiteTold = (o) => { if (o?.what === 'plant' && o.onHim) { const [least, most] = BOSS.spearIn; harm(least + (most - least) * Math.min(1, Math.max(0, (o.might - 0.2) / 0.8)), 'spear', at.copy(o.p), 0.45); return; } if (o?.what !== 'strike') return; const d = o.onHim ? 0 : off(o.p), wide = 3 + 9 * o.might, [least, most] = BOSS.spear; if (d < wide) harm((least + (most - least) * Math.max(0, o.might - 0.2) / 0.8) * (1 - 0.6 * d / wide), 'spear', o.onHim ? at.copy(o.p) : facing(o.p), 1); };
  if (cleave) cleave.onCut = (c) => {
    // (his thrown sun, if the line went through it as it flew: it is cut as the line went, and the throw is over)
    if (titanFight?.cutSun(c) && !outcome) tally.sunCuts++;
    // (what it does to his skin is his skin's to say: wherever its sheet meets him, it is cut into him, and stays.
    //  Where along the stroke he is met is found here, on his rounded parts: the crack's front sets off from the first
    //  of them, and each is kept as a place on him that embers leave from once the front has passed it)
    const a0 = Math.min(0, c.theta), a1 = Math.max(0, c.theta), found = []; let met = null;
    for (let i = 0; i <= 56; i++) {
      const a = a0 + (a1 - a0) * i / 56, h = titanBody.ray(c.eye, seg.copy(c.e1).multiplyScalar(Math.cos(a)).addScaledVector(c.e2, Math.sin(a)).normalize(), c.reach);
      if (!h || h.part.sun) continue;
      if (met === null) met = a;
      const pin = titanBody.pin(h); pin.keep(h.normal); found.push({ pin, wait: 0.001, left: 2.4 + 1.6 * Math.random() });
    }
    titan.wounds.cut(renderer, c);
    for (const f of found) scars.push(f);
    while (scars.length > 260) scars.shift();
    const thick = 0.16 * titan.tall, lo = Math.min(0, c.theta) - 0.05, hi = Math.max(0, c.theta) + 0.05, y0 = titan.body.position.y;
    for (let k = 1; k <= 9; k++) {
      mid.set(titan.at.x, y0 + titan.tall * k / 10, titan.at.z).sub(c.eye);
      const away = mid.dot(c.n);
      if (Math.abs(away) > thick || mid.length() > c.reach + thick) continue;
      seg.copy(mid).addScaledVector(c.n, -away);
      const ang = Math.atan2(seg.dot(c.e2), seg.dot(c.e1));
      if (ang < lo - thick / Math.max(1, seg.length()) || ang > hi + thick / Math.max(1, seg.length())) continue;
      harm(c.red ? BOSS.shrine : BOSS.cleave, 'cleave', facing(c.eye).setY(y0 + titan.tall * k / 10), 1); return;
    }
  };
  return {
    /** The supernova's black hole and burst, shown for the load's shader compile (main.js) and hidden again. */
    warm(on) { titanHole.warm(on); titanShock.warm(on); },
    titan, titanBody, titanFight, bossHud, titanSlam, titanShock,
    /** The fight's result once it is over (boss-mode.js gradeOf's, with what happened), else null. */
    get result() { return result; }, get tally() { return tally; },
    /** A dash of yours (main.js gustOn). */
    dashed() { if (!outcome && bossHud.met) tally.dashes++; },
    get outcome() { return outcome; },
    get audio() { return { titanSun: titanFight.ending > 1.8 ? null : titanFight.voice, titanBody: bossHud.boss > 0 ? titanSkin.voice : null }; },
    set music(v) { musicOn = v; },
    cue(what, data) { if (what === 'gaze') gazeTold?.(data); if (what === 'smite') smiteTold?.(data); },
    update(dt, pace, begun) {
      titanFight.active = begun;
      if (begun && bossHud.you > 0 && bossHud.boss > 0) elapsed += dt;
      const under = gaze.phase === 'open' && off(gaze.ground) < gaze.foot;
      const want = under ? Math.min(1, gaze.strength * 1.15) : 0;
      weighK += (want - weighK) * Math.min(1, dt * (want > weighK ? 4 : 2.5));
      titanFight.weight = weighK;
      const his = (1 - BOSS.gazeSlows * weighK) * pace;
      if (begun) audition.update(dt * his);
      titanFight.update(dt * his);
      const end = titanFight.ending, alive = end < 0 ? 1 : Math.max(0, 1 - end / 1.8), motion = dt * his * titanFight.still;
      titanSlam.update(dt * pace, dt, camera);
      titanShock.update(dt * pace, dt, camera);
      if (begun && !bossHud.met) bossHud.meet();
      titan.update(motion, camera, walker.feet); titan.given(dt); titanBody.update(); titan.embers(motion);
      titanSkin.update(motion, heat, camera);
      if (end >= 0) { const d = titanFight.dust; titanSkin.crumble(dt * pace, d.y, d.band, d.k); }
      const life = bossHud.boss / BOSS.health;
      titan.wounds.hot = (2 - life) * alive;
      heat += ((end >= 0 ? 0 : Math.min(1, (1 - life) * 1.5)) - heat) * Math.min(1, dt * 0.5);
      world.heat?.(Math.round(heat * 400) / 400);
      bossHud.update(dt);
      const radius = 0.16 * titan.tall, ground = world.ground(titan.at.x, titan.at.z), feet = walker.feet;
      const dx = feet.x - titan.at.x, dz = feet.z - titan.at.z, d = Math.hypot(dx, dz);
      if (feet.y < ground + 0.95 * titan.tall && d < radius + 0.4 && bossHud.boss > 0) {
        const push = radius + 0.4 - d;
        walker.shove(push * (d > 0.001 ? dx / d : Math.sin(titan.at.yaw)), push * (d > 0.001 ? dz / d : Math.cos(titan.at.yaw)));
      }
      if (!hasFootstep) { trodAt.set(titan.at.x, 0, titan.at.z); hasFootstep = true; }
      const sx = titan.at.x - trodAt.x, sz = titan.at.z - trodAt.z, went = Math.hypot(sx, sz);
      if (ruin && went > 1.5) {
        trodAt.set(titan.at.x, 0, titan.at.z);
        const wx = sx / went, wz = sz / went;
        for (const up of [0.12, 0.42]) {
          inkTo.set(titan.at.x + wx * radius * 0.5, ground + up * titan.tall, titan.at.z + wz * radius * 0.5);
          if (ruin.touches(inkTo, radius * 1.25)) ruin.blast(inkTo, radius * 1.5, 2.6);
        }
        ruin.gust(titan.at.x + wx * radius, titan.at.z + wz * radius, wx, wz, radius * 0.9, 1);
      }
      if (begun && !outcome) {
        const s = titanFight.state;
        if (ATTACKS.has(s) && (s !== wasState || !move)) { if (move) settle(move); move = { hit: false, nova: s === 'nova' }; }
        else if (!ATTACKS.has(s) && move) { settle(move); move = null; }
        wasState = s;
        for (const a of after) a.t -= dt;
        while (after.length && after[0].t <= 0) { const a = after.shift(); if (!a.hit) { tally.evaded++; if (a.nova) tally.novaUnhurt++; } }
        // (a spell is counted as its cast begins; Vermilion, which has no held cast, by each light it lets go)
        const casting = Boolean(spells.casting), k = SPELLS[spells.selected]?.key;
        if (casting && !wasCasting && k && k !== 'vermilion') tally.casts[k] = (tally.casts[k] ?? 0) + 1;
        wasCasting = casting;
        const red = vermilion?.left ?? null;
        if (red != null && wasRed != null && red < wasRed) tally.casts.vermilion = (tally.casts.vermilion ?? 0) + (wasRed - red);
        wasRed = red;
      }
      if (!outcome && (bossHud.boss <= 0 || bossHud.you <= 0)) {
        outcome = bossHud.boss <= 0 ? 'won' : 'lost';
        spells.cancelHold();
        if (outcome === 'won') {
          let best = false;
          try {
            const old = Number(localStorage.getItem(bossBest(level)));
            best = !old || elapsed < old;
            if (best && elapsed > 0) localStorage.setItem(bossBest(level), String(elapsed));
          } catch { /* the fight remains playable without storage */ }
          // (with a result page to show it, the time is said there; without one, here, under what is said)
          if (!ended) { const clock = `${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`; bossHud.took = `${best ? '<small>Personal best</small>' : ''}${clock}`; }
        }
        bossHud.again = '<span class="pb pill">R</span><span>Fight again</span><i></i><span class="pb pill">P</span><span>Menu</span>';
        const top = Object.entries(tally.byMove).sort((a, b) => b[1] - a[1])[0] ?? null;
        const r = { v: 2, boss: 'hyperion', level, name: HYPERION.name, won: outcome === 'won', time: Math.round(elapsed * 10) / 10, hits: tally.hits, damage: Math.round(tally.damage), most: top ? { move: top[0], name: moveName(top[0]), n: top[1] } : null, evaded: tally.evaded, sunCuts: tally.sunCuts, novaUnhurt: tally.novaUnhurt, dashes: tally.dashes, casts: { ...tally.casts }, loadout: spells.bar.map((i) => SPELLS[i].key) };
        Object.assign(r, gradeOf(r));
        // (his fall, or yours, is seen and said a while before the result comes over it)
        result = r; endIn = r.won ? 4.2 : 3;
      }
      if (endIn > 0) { endIn -= dt; if (endIn <= 0) ended?.(result); }
      if (theme) {
        if (life < 1 || titanFight.state !== 'walk') themeOn = true;
        theme.live = musicOn && begun && themeOn && bossHud.you > 0 && end < 9;
        theme.quiet = sound?.quiet ?? true; theme.stage = life <= 0 ? 4 : life > 2 / 3 ? 1 : life > 1 / 3 ? 2 : 3;
        theme.bend = titanFight.lens.power > 0.05 ? 'hole' : time.stopped ? 'still' : 'none';
      }
    },
    post(post, now) {
      const S = titanFight.sky, L = titanFight.lens;
      if (S.k > 0.001 || S.night > 0.001) {
        starDir.copy(titanFight.sun.at).sub(camera.position);
        const far = starDir.length(); starDir.normalize();
        world.star(S.k, starDir, S.col, S.night, S.spin, Math.atan(L.radius * 1.3 / Math.max(1, far)));
        starOn = true;
      } else if (starOn) { world.star(0); starOn = false; }
      titanHole.update(titanFight.sun.at, L.power > 0 ? L.radius : 0, S.disc, S.spin, camera);
      if (L.power > 0) post.hole(camera, L.at, L.radius, L.power, L.pull, 0, [1, 0.5, 0.16]);
      post.aura(camera, titan.chest, titan.tall, titanFight.aura, titanFight.auraCol, now);
      const alive = Math.max(0, 1 - Math.max(0, titanFight.ending) / 1.8);
      post.haze(camera, titanSkin.haze, alive * (0.85 + 0.35 * heat), now);
      post.swelter(heat, (world.giantWide ?? 0) / (2 * Math.tan(camera.fov * Math.PI / 360)), now);
    },
  };
}

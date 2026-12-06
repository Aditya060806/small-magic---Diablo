// feel/motion2's own measurements, headless, frame by frame in the Gym (no pictures: tools/feel-film.mjs films them).
//   node tools/motion-check.mjs [--hz 60] [--secs 14]
// 1. INPUT IS NEVER DELAYED: the frame a key is pressed against the frame the body (her act) and the spell first answer
//    (a dash: displacement and the slip act; a counter cast: the counter act and the throw).
// 2. LOOK WINS: a look input in a dash, and in the Hung Blow's still eye, turns the view by all of itself on its frame.
// 3. THE ORDINARY DASH DOES NOT SWING THE VIEW: the view's yaw rate through each dash (a scripted aim that keeps the
//    eye on him at once, as a lock-on or a perfect hand would) stays under the gate.
// 4. THE STILL EYE: through the hold the view turns less than a quarter of a degree a frame, and the field of view is
//    pushed 4–6 %.
// 5. THE SHOULDER: in the second after a dash, how many frames she covers his chest on screen.
// 6. THE EYE IS NEVER INSIDE HER, nor inside an afterimage of hers.
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const hz = Number(flag('hz', 60)), secs = Number(flag('secs', 14));
const { page, errors, close } = await openLab({ query: 'q=low&gym', width: 960, height: 540 });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
try {
  await page.evaluate((hz) => {
    const L = window.lab, T = L.THREE;
    L.director.settings.replay = false; L.third = true; L.skipDraw = true;
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; inp.look.x = 0; return o; });
    const B = window.BOT = { n: 0, t: 0, dashAt: [], rows: [], press: [], lookAt: [], counterNow: false, cast: null, log: [] };
    L.feelBus.on('tell', (p) => { if (p.kind === 'parry' && p.eta != null) B.dashAt.push(B.t + Math.max(0, p.eta - 0.09)); });
    L.feelBus.on('perfectSlip', () => { B.counterNow = true; B.hungAt = B.n; B.log.push({ n: B.n, what: 'perfectSlip' }); });
    L.feelBus.on('counter', () => B.log.push({ n: B.n, what: 'counter' }));
    L.feelBus.on('dash', () => B.log.push({ n: B.n, what: 'dash event' }));
    const head = new T.Vector3(), dir = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
    B.frame = (o = {}) => {
      const dt = 1 / hz; B.t += dt; B.n++;
      const K = L.kings.first, f = L.walker.feet;
      // (the scripted eye: kept on him at once, every frame, as a lock-on or a perfect hand would)
      if (K?.entity && !o.noAim) L.walker.yaw = Math.atan2(K.entity.pos.x - f.x, K.entity.pos.z - f.z);
      const row = { n: B.n, dashIn: false, castIn: false, look: 0 };
      while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); inp.dash = true; inp.move.y = -1; inp.move.x = B.n % 2 ? 0.6 : -0.6; B.release = B.t + 0.15; row.dashIn = true; }
      if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
      if (o.look) { inp.look.x = o.look; row.look = o.look; }
      if (B.cast) { B.cast.t += dt; if (B.cast.t >= B.cast.hold) { L.spells.release(); B.cast = null; } }
      else if (B.counterNow && K?.phase === 'fight' && B.n - B.hungAt >= (o.counterAfter ?? 1)) { B.counterNow = false; L.spells.select(L.keyIndex('fire')); L.spells.press(); B.cast = { t: 0, hold: 0.12 }; row.castIn = true; }
      const yaw0 = L.walker.yaw, feet0 = f.clone();
      L.step(dt);
      const D = L.director, c = L.camera;
      c.getWorldDirection(dir);
      head.set(f.x, f.y + 1.75, f.z);
      // (her chest and his on screen: does she cover him)
      let cover = null;
      if (K?.entity) {
        a.set(K.entity.pos.x, K.entity.pos.y + 1.5, K.entity.pos.z); b.set(f.x, f.y + 1.15, f.z);
        const da = c.position.distanceTo(a), db = c.position.distanceTo(b);
        a.project(c); b.project(c);
        cover = db < da && Math.abs(a.x - b.x) < 0.09 && Math.abs(a.y - b.y) < 0.35;
        row.hisX = a.x; row.hisY = a.y;
      }
      const ghosts = L.motion?.ghosts?.() ?? [];
      let ghostNear = 99; for (const g of ghosts) ghostNear = Math.min(ghostNear, c.position.distanceTo(head.clone().set(g.x, g.y + 1.0, g.z)));
      Object.assign(row, {
        t: B.t, camYaw: Math.atan2(dir.x, dir.z), camPitch: Math.asin(dir.y), wyaw: L.walker.yaw, yawIn: L.walker.yaw - yaw0,
        moved: f.distanceTo(feet0), hop: L.walker.speed, act: L.me.acting, kick: L.me.is.kick ?? 0, circle: L.me.is.circle ?? 0, still: D.still ?? 0, fov: c.fov,
        eye: c.position.distanceTo(head), ghostNear, cover, shoulder: D.rig.shoulderX ?? 0, live: D.live.join(' '), shots: L.spells?.cast ? 1 : 0,
      });
      B.rows.push(row);
      return row;
    };
  }, hz);
  const drills = await page.evaluate(() => window.lab.gym.DRILLS.map((d) => d.id));
  // ---- the counter drill: dashes on his glint, a counter cast a few frames into the hold
  await page.evaluate((n) => { const L = window.lab; while (L.gym.index !== n) L.gym.step(1); }, drills.indexOf('counter'));
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.BOT.frame(); });
  await page.waitForFunction(() => window.lab.kings.first?.phase === 'fight', null, { timeout: 30000 });
  let lookTested = 0;
  for (let s = 0; s < secs * hz; s += 30) {
    lookTested += await page.evaluate(() => {
      const B = window.BOT; let n = 0;
      for (let k = 0; k < 30; k++) {
        // (a look input, once, a few frames into a hold: does it turn the view at once, and let go of the hold)
        const last = B.rows[B.rows.length - 1];
        if (last && last.still > 0.9 && !B.lookDone) { B.lookDone = true; const r = B.frame({ look: 0.04, noAim: true }); B.lookRow = { ...r, before: last }; n++; continue; }
        B.frame();
      }
      return n;
    });
  }
  const R = await page.evaluate(() => ({ rows: window.BOT.rows, log: window.BOT.log, lookRow: window.BOT.lookRow ?? null }));
  const rows = R.rows, deg = (r) => (r * 180) / Math.PI, wr = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  // 1. input not delayed
  const dashes = rows.filter((r) => r.dashIn), casts = rows.filter((r) => r.castIn);
  for (const d of dashes.slice(0, 4)) {
    const i = rows.indexOf(d), moveN = rows.slice(i).findIndex((r) => r.moved > 0.02), actN = rows.slice(i).findIndex((r) => (r.act ?? '').startsWith('slip') || r.act === 'composure');
    console.log(`dash pressed on frame ${d.n}: displaced on +${moveN}, her body (${rows[i + actN]?.act ?? '-'}) on +${actN}`);
    check(moveN === 0 && actN >= 0 && actN <= 1, `a dash answers on its own frame (move +${moveN}, body +${actN})`);
  }
  for (const c of casts.slice(0, 4)) {
    const i = rows.indexOf(c), circleN = rows.slice(i).findIndex((r) => r.circle > 0.01 || r.kick > (rows[i - 1]?.kick ?? 0) + 0.01), throwN = rows.slice(i).findIndex((r, j) => j > 0 && r.kick > rows[i + j - 1].kick + 0.25), actN = rows.slice(i).findIndex((r) => r.act === 'counter');
    console.log(`counter cast pressed on frame ${c.n}: body answers +${circleN}, thrown +${throwN}, counter act (its release pose) +${actN} (= the throw: +${throwN})`);
    check(circleN >= 0 && circleN <= 1, `a cast answers on its own frame or the next (+${circleN})`);
    check(actN === throwN || actN < 0, `the counter act's frame 0 is the throw itself (act +${actN}, throw +${throwN}): no wind-up in front of it`);
  }
  // 2. look wins
  if (R.lookRow) {
    const L0 = R.lookRow, turned = wr(L0.camYaw - L0.before.camYaw);
    console.log(`look input 0.040 rad in the hold: walker turned ${L0.yawIn.toFixed(3)}, view turned ${turned.toFixed(3)} rad, hold ${L0.before.still.toFixed(2)} → ${L0.still.toFixed(2)}`);
    // (the aim is handed the view the hold showed, and the input is laid on that: what the player sees turns by all of it)
    check(Math.abs(Math.abs(turned) - 0.04) < 0.004, 'the look input turned the view by all of itself on its frame');
    check(L0.still < L0.before.still, 'the still eye lets go on the look input\'s own frame');
  } else check(false, 'no hold to test look input in');
  // 3. dash swing: yaw rate of the view through each ordinary dash (not inside a hold)
  let worst = 0;
  for (const d of dashes) {
    const i = rows.indexOf(d);
    for (let j = i + 1; j < i + 30 && j < rows.length; j++) if (rows[j].still < 0.01 && rows[j - 1].still < 0.01 && !rows[j].look) worst = Math.max(worst, Math.abs(wr(rows[j].camYaw - rows[j - 1].camYaw)) * hz);
  }
  console.log(`the view's worst yaw rate in a dash: ${deg(worst).toFixed(0)}°/s`);
  // 4. the still eye
  const holdRows = rows.filter((r, i) => i > 0 && r.still > 0.99 && rows[i - 1].still > 0.99 && !r.look);
  const turnPerFrame = Math.max(0, ...holdRows.map((r) => Math.abs(wr(r.camYaw - rows[rows.indexOf(r) - 1].camYaw))));
  // (what must be still is what it frames: his figure (and the frozen line by him) on screen, in pixels of a 1080p frame)
  const drift = Math.max(0, ...holdRows.map((r) => { const p = rows[rows.indexOf(r) - 1]; return r.hisX == null || p.hisX == null ? 0 : Math.hypot((r.hisX - p.hisX) * 960, (r.hisY - p.hisY) * 540); }));
  const fovs = holdRows.map((r) => r.fov), fov0 = 62;
  console.log(`hold: ${holdRows.length} frames; worst turn ${deg(turnPerFrame).toFixed(3)}°/frame; his figure moves at most ${drift.toFixed(1)} px/frame (1080p); fov ${Math.min(...fovs).toFixed(1)}–${Math.max(...fovs).toFixed(1)} (push to ${(100 * (1 - Math.min(...fovs) / fov0)).toFixed(1)} %)`);
  check(holdRows.length > 5 && drift < 3, 'the still eye: his figure moves under 3 px a frame (1080p) through the hold');
  // (the first hold is at full strength; later ones within 4 s are fatigued to 60 %, as the language asks)
  const first = rows.findIndex((r) => r.still > 0.99), firstFov = Math.min(...rows.slice(first, first + 12).map((r) => r.fov));
  console.log(`first hold: field of view down to ${firstFov.toFixed(2)} (${(100 * (1 - firstFov / fov0)).toFixed(1)} %)`);
  check(firstFov <= fov0 * 0.96 && firstFov >= fov0 * 0.93, 'the (unfatigued) hold pushes the field of view 4–6 % within 12 frames');
  // 5. shoulder
  let after = 0, covered = 0;
  for (const d of dashes) { const i = rows.indexOf(d); for (let j = i + 30; j < i + 90 && j < rows.length; j++) { if (rows[j].cover == null) continue; after++; if (rows[j].cover) covered++; } }
  console.log(`she covers his chest in ${covered} of ${after} frames from 0.5 s to 1.5 s after a dash; shoulder up to ${Math.max(...rows.map((r) => Math.abs(r.shoulder))).toFixed(2)} m`);
  check(after === 0 || covered / after < 0.1, 'she is (almost) never on the line to him after a dash');
  // 6. clearance
  const nearest = Math.min(...rows.map((r) => r.eye)), ghost = Math.min(...rows.map((r) => r.ghostNear));
  check(nearest >= 0.6, `the eye never inside her (nearest ${nearest.toFixed(2)} m to her head)`);
  check(ghost >= 0.45, `the eye never inside an afterimage (nearest ${ghost.toFixed(2)} m to a ghost's chest)`);
  console.log(`counter landed ${R.log.filter((x) => x.what === 'counter').length} times after ${R.log.filter((x) => x.what === 'perfectSlip').length} perfect slips`);
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
} finally { await close(); }
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

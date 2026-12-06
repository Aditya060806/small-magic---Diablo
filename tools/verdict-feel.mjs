// The Ashen Verdict played from her side by a scripted player, at real speed, under the feel director (?feel&verdict:
// Orvane does nothing but the Verdict, every 6 s). Each Verdict is played by the next style in turn:
//   master   perfect slip of the palm, the counter at once, perfect slip of the crescent, perfect slip of the dive
//            (VERDICT BROKEN), then the follow-up in the opening (the judgement)
//   vault    the same, but the crescent jumped on its glint
//   buffered the same, but the jump pressed in the middle of the palm's dash (kept, and made as the dash lets go)
//   jump@X   (not in the default run) the jump pressed X s after the palm's dash: --styles jump@0.1,jump@0.2,… sweeps
//            the vault's window
//   plain    every blow slipped early (an ordinary slip: no poise, no counter)
//   idle     stands there: the palm lands, the crescent must pass harmlessly (her grace after a hit)
// Each Verdict is also checked for one full-screen impact sequence per moment (the fx's own frames and the page's ink).
// It prints what happened and when (the real time from the palm's perfect slip to the counter, its contact, the world
// given back, and the crescent's window), and checks the player's side of the contract.
//   node tools/verdict-feel.mjs [--styles master,vault,buffered,plain,idle] [--film <dir>] [--dist dist-feel] [--hz 60]
// --film: every second frame from the gameplay camera kept as a PNG, put together as an mp4 per Verdict, and a contact
// sheet of each of its moments.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const styles = flag('styles', 'master,vault,buffered,plain,idle').split(',');
const film = flag('film', null), hz = Number(flag('hz', 60)), dist = flag('dist', 'dist-feel');
// (--cam side: a watcher's view from the side of the line between them, instead of the gameplay camera; --size WxH;
// --slow: every frame kept as well, put together at 30 a second as a slowed film (hz/30 times slower: --hz 120 is 0.25x);
// --tag: a suffix for the files)
// (ffmpeg's drawtext finds no fonts by itself on Windows)
const FONT = process.platform === 'win32' ? "fontfile='C\\:/Windows/Fonts/arial.ttf':" : '';
const cam = flag('cam', 'eye'), slowFilm = args.includes('--slow'), filmSize = flag('size', '960x540').split('x').map(Number), tag = flag('tag', '');
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };

// THE DASH, measured first on a page of its own (no Orvane): how far one dash carries her, and that it moves on its own
// frame, at 30, 60 and 144 Hz. The same dash must go the same way at every frame rate (within 1%).
if (!args.includes('--nodash')) {
  const lab = await openLab('?capture&nopad&nomusic&q=low&feel', { dist, size: [320, 180] });
  try {
    await lab.page.evaluate(async () => { const L = window.lab; L.begin?.(); await L.kings?.whenReady; L.renderer.setAnimationLoop(null); });
    const got = [];
    for (const rate of [30, 60, 144]) {
      got.push(await lab.page.evaluate((rate) => {
        const L = window.lab, inp = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, jump: false, jumpHeld: false, dash: false, zoom: 0, device: 'keyboard' };
        L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
        L.resetMeadow?.(); L.step(1 / rate, Math.round(rate * 2.5)); // (both dashes ready again, standing)
        const f = L.walker.feet, x0 = f.x, z0 = f.z;
        inp.dash = true; inp.move.x = 1; L.step(1 / rate);
        const first = Math.hypot(f.x - x0, f.z - z0);
        L.step(1 / rate, Math.round(rate * 0.15) - 1); inp.move.x = 0; L.step(1 / rate, Math.round(rate * 1.6));
        return { rate, first, far: Math.hypot(f.x - x0, f.z - z0) };
      }, rate));
    }
    const fars = got.map((g) => g.far), spread = (Math.max(...fars) - Math.min(...fars)) / Math.min(...fars);
    console.log(`the dash: ${got.map((g) => `${g.rate} Hz ${g.far.toFixed(2)} m (first frame ${g.first.toFixed(2)} m)`).join(' · ')}`);
    check(spread <= 0.01, `the dash goes the same way at 30, 60 and 144 Hz (spread ${(spread * 100).toFixed(2)}%)`);
    check(got.every((g) => g.first > 0.02), 'the dash moves on its own frame at every rate');
    check(lab.errors.length === 0, `no page errors on the dash page (${lab.errors.slice(0, 2).join(' | ')})`);
  } finally { await lab.close(); }
}

// (sound=45: the game's sound made, written down offline and never heard, so the Verdict's cues are laid as in play)
const { page, errors, close } = await openLab('?capture&nopad&nomusic&q=low&feel&verdict&sound=45', { dist, size: film ? filmSize : [640, 360] });
try {
  await page.evaluate(async () => { const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null); L.third = true; L.director.settings.replay = false; });
  await page.evaluate((hz) => {
    const L = window.lab, dt = 1 / hz;
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; inp.jump = false; return o; });
    // (the Verdict fx's own impact frames: its black and its white quad over the view, king-verdict-fx.js, renderOrder 9000)
    const fxQuads = []; L.scene.traverse((o) => { if (o.isMesh && o.renderOrder === 9000) fxQuads.push(o); });
    const B = window.VB = { fxQuads, t: 0, style: null, styles: [], i: -1, did: {}, ev: [], cast: null, rel: 0, jumpTo: 0, acts: [], dashAsked: [], dashSeen: [] };
    const log = (type, o = {}) => B.ev.push({ t: +B.t.toFixed(3), i: B.i, type, ...o });
    L.feelBus.on('*', (p, type) => {
      if (type === 'verdict') {
        if (p.name === 'regard') { B.i++; B.style = B.styles[B.i % B.styles.length]; B.did = {}; B.mark = null; }
        if (p.name === 'mark' && p.mark) B.mark = { x: p.mark.x, z: p.mark.z };
        // (ef: his clip's frame as it is said, which the sound's eta is counted from; clk: all the sound has been told his
        // clock lost, so far (king-sound.js vclock))
        log('v:' + p.name, { f: p.frame, ef: p.elapsedFrame, clk: L.kingSound?.vstats?.clocked ?? null, result: p.name.startsWith('hit:') ? p.result : undefined }); return;
      }
      if (type === 'feel:fired') { log('fired', { event: p.event, variant: p.variant, tier: p.tier, k: +p.k.toFixed(2) }); return; }
      if (type === 'dash') { B.dashSeen.push(B.t); log('dash'); return; }
      if (['perfectSlip', 'slip', 'counter', 'hurt', 'vault', 'break', 'tell'].includes(type)) log(type, type === 'perfectSlip' ? { hit: p.verdictHit } : type === 'tell' ? { kind: p.kind, eta: +(p.eta ?? 0).toFixed(2) } : type === 'counter' ? { amount: Math.round(p.amount) } : {});
      if (type === 'perfectSlip' && (p.verdictHit === 'palm') && B.style !== 'plain') B.castAt = B.t + 0.1; // (the counter: at once, as a player who saw it coming)
      if (type === 'perfectSlip' && p.verdictHit === 'verdict') B.castAt = B.t + 0.3; // (the follow-up: after a breath of the ceremony)
    });
    const dash = (x, y) => { inp.dash = true; inp.move.x = x; inp.move.y = y; B.rel = B.t + 0.15; B.dashAsked.push(B.t); log('ask:dash'); };
    B.frame = () => {
      B.t += dt;
      const K = L.kings.first, f = L.walker.feet, a = K?.test?.act;
      // (the eye kept on him, as a player keeps it: the view's own line brought onto him, so that what is thrown (at the
      // middle of the view) goes at him)
      if (K?.entity) {
        const c = L.camera.position, dv = B.dv ??= new L.THREE.Vector3(), p = K.entity.pos; L.camera.getWorldDirection(dv);
        let dy = Math.atan2(p.x - c.x, p.z - c.z) - Math.atan2(dv.x, dv.z); dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        inp.look.x = -0.6 * dy; // (through the look input, as a mouse would: the view's yaw gate passes it whole)
        const want = -Math.atan2(p.y + 1.4 - c.y, Math.hypot(p.x - c.x, p.z - c.z)); inp.look.y = 0.5 * (want - (L.walker.pitch ?? 0)); // (at his chest: a positive pitch looks down)
      }
      if (a?.kind === 'verdict' && B.style) {
        const fr = a.t * 30, s = B.style, once = (k, fn) => { if (!B.did[k]) { B.did[k] = true; fn(); } };
        const side = () => ((B.sideN = (B.sideN ?? 0) + 1) % 2 ? 1 : -1); // (alternating, so that a run is the same run again)
        // (the palm: just before (2.4 frames, 0.08 s) for a perfect slip, aside, keeping him in view for the counter (a slip
        // in past him leaves the eye looking away from him); 0.3 s early for a plain one, back and aside)
        if (s !== 'idle' && fr >= 46 - (s === 'plain' ? 9 : 2.4)) once('palm', () => (s === 'plain' ? dash(0.7 * side(), -1) : dash(side(), 0)));
        if ((s === 'master' || s === 'plain') && fr >= 63 - (s === 'plain' ? 9 : 2.4)) once('crescent', () => (s === 'plain' ? dash(side(), -0.3) : dash(0.5 * side(), 0.85)));
        // (between blows, back in at a run, as a player who means to finish it: inside the crescent's reach (7 m) to slip it
        // perfectly, and onto the mark when it is shown, to be in the ring when it is struck)
        const goal = fr >= 76 ? B.mark : fr > 47 && fr < 60.5 && s === 'master' ? K.entity.pos : fr >= 64 && fr < 76 ? K.entity.pos : null;
        const far = goal ? Math.hypot(goal.x - f.x, goal.z - f.z) : 0;
        const vaults = s === 'vault' || s === 'buffered' || s.startsWith('jump@');
        if ((s === 'master' || vaults) && goal && fr < 91 && !B.rel && !L.walker.hang && far > (fr >= 76 ? 1.2 : 4.5)) {
          const wx = goal.x - f.x, wz = goal.z - f.z, sy = Math.sin(L.walker.yaw), cy = Math.cos(L.walker.yaw);
          inp.move.y = (wx * sy + wz * cy) / far; inp.move.x = (-wx * cy + wz * sy) / far; inp.sprint = true; B.walking = true;
        } else if (B.walking && !B.rel) { inp.move.x = inp.move.y = 0; inp.sprint = false; B.walking = false; }
        // (the vault: on the glint, as soon as the palm's dash has set her down: a jump asked inside a dash is lost)
        const jumpNow = () => { inp.move.x = inp.move.y = 0; inp.jump = true; inp.jumpHeld = true; B.jumpTo = B.t + 0.4; log('ask:jump'); };
        if (s === 'vault' && fr >= 52 && !L.walker.hang) once('crescent', jumpNow);
        // (buffered: the jump pressed in the middle of the palm's dash, 0.25 s into it; kept, it is made as the dash lets
        // go. jump@X: pressed X s after the palm's dash was, wherever that falls: the vault's window, swept)
        const sinceDash = B.did.palm && B.dashAsked.length ? B.t - B.dashAsked.at(-1) : -1;
        if (s === 'buffered' && L.walker.hang && sinceDash >= 0.25) once('crescent', jumpNow);
        if (s.startsWith('jump@') && sinceDash >= Number(s.slice(5)) - 1e-9) once('crescent', jumpNow);
        // (the dive: out of the ring; aside)
        if (s !== 'idle' && fr >= 94 - (s === 'plain' ? 12 : 2.4)) once('dive', () => dash(side(), 0));
      }
      if (B.rel && B.t > B.rel) { inp.move.x = inp.move.y = 0; B.rel = 0; }
      if (B.jumpTo && B.t > B.jumpTo) { inp.jumpHeld = false; B.jumpTo = 0; }
      if (B.cast) { B.cast.t += dt; if (B.cast.t >= 0.12) { L.spells.release(); B.cast = null; B.aimNext = true; } }
      // (her bolt, the frame it leaves: laid straight at his chest (the bot's aim is perfect; the over-the-shoulder eye's
      // parallax at 8 m is not what is measured here)
      else if (B.aimNext && L.spells.bolts.length && K?.entity) {
        B.aimNext = false;
        const b = L.spells.bolts.at(-1), p = K.entity.pos, to = new L.THREE.Vector3(p.x - b.p.x, p.y + 1.3 - b.p.y, p.z - b.p.z), sp = b.v.length();
        const d = to.length(); b.v.copy(to.multiplyScalar(sp / d)); b.v.y += (d / sp) * 1.6;
      }
      else if (B.castAt && B.t >= B.castAt) { B.castAt = 0; L.spells.select(L.keyIndex('fire')); L.spells.press(); B.cast = { t: 0 }; log('ask:cast'); }
      L.step(dt);
      const D = L.director, o = D.out, AL = L.feelAnim?.log ?? [];
      { const fresh = []; for (let k = AL.length - 1; k >= 0 && AL[k] !== B.lastAct; k--) fresh.unshift(AL[k]); if (AL.length) B.lastAct = AL.at(-1); for (const x of fresh) log('act', { act: x.act }); }
      B.rows ??= [];
      B.rows.push({ t: +B.t.toFixed(3), i: B.i, pace: +D.pace.toFixed(3), his: +Math.min(o.foeAbs, o.pace).toFixed(3), her: +o.player.toFixed(3), desat: +D.desat.toFixed(2), white: +o.white.toFixed(2), warned: D.guard.live ? 1 : 0, acting: L.me?.acting ?? null, air: L.walker.grounded ? 0 : +(f.y - L.ground(f.x, f.z)).toFixed(2), life: Math.round(L.summoner?.life ?? 0), klife: +(K?.life ?? 0).toFixed(4), bolts: (L.spells?.bolts ?? []).length, bp: L.spells?.bolts?.[0] ? [L.spells.bolts[0].p.x, L.spells.bolts[0].p.y, L.spells.bolts[0].p.z, L.spells.bolts[0].v.x, L.spells.bolts[0].v.y, L.spells.bolts[0].v.z].map((x) => +x.toFixed(2)) : null, me: [f.x, f.y, f.z].map((x) => +x.toFixed(2)), him: K?.entity ? [K.entity.pos.x, K.entity.pos.y, K.entity.pos.z].map((x) => +x.toFixed(2)) : null, pitch: +(L.walker.pitch ?? 0).toFixed(2), kd: K?.entity ? +Math.hypot(K.entity.pos.x - f.x, K.entity.pos.z - f.z).toFixed(2) : null, fr: a?.kind === 'verdict' ? +(a.t * 30).toFixed(1) : null, fxInk: B.fxQuads.findIndex((m) => m.visible) + 1, hang: L.walker.hang ? 1 : 0, ink: L.director.inkShown ?? 0 });
    };
  }, hz);
  await page.evaluate((s) => { window.VB.styles = s; }, styles);

  // run: until each style has had its Verdict (plus the first, which may start before the bot is ready)
  const outDir = film ? resolve(film) : null;
  if (outDir) { mkdirSync(outDir, { recursive: true }); for (const f of readdirSync(outDir)) if (/^v\d+-\d+\.(png|jpg)$/.test(f)) rmSync(resolve(outDir, f)); }
  const total = Math.ceil((9 + styles.length * 7.2) * hz); // (a broken Verdict's opening is longer: room for each; and the practice's
  // first is begun once she has been put on its open ground and he has taken his distance from her there)
  let n = 0;
  const shots = [];
  for (let s = 0; s < total; s++) {
    const { i, t } = await page.evaluate(() => { window.VB.frame(); return { i: window.VB.i, t: window.VB.t }; });
    const real = s % Math.round(hz / 30) === 0;
    if (outDir && i >= 0 && i < styles.length && (real || slowFilm)) {
      if (cam === 'side') await page.evaluate(() => {
        // (a watcher: off to the side of the line between them, far enough to hold both, eased; the view only)
        const L = window.lab, K = L.kings.first, p = K.entity.pos, f = L.walker.feet, B = window.VB;
        const mx = (p.x + f.x) / 2, mz = (p.z + f.z) / 2, d = Math.hypot(p.x - f.x, p.z - f.z), a = Math.atan2(f.x - p.x, f.z - p.z) + Math.PI / 2, back = Math.max(8, d * 0.9 + 5);
        const ex = mx + Math.sin(a) * back, ez = mz + Math.cos(a) * back, ey = Math.max(L.ground(ex, ez) + 1.4, (p.y + f.y) / 2 + 2.2), ty = (p.y + f.y) / 2 + 1.2;
        const E = B.sideE ??= [ex, ey, ez], T = B.sideT ??= [mx, ty, mz], k = 0.15;
        for (const [o, v] of [[E, [ex, ey, ez]], [T, [mx, ty, mz]]]) for (let j = 0; j < 3; j++) o[j] += (v[j] - o[j]) * k;
        L.view(E.slice(), T.slice()); L.step(1e-6, 1);
      });
      const file = resolve(outDir, `v${i}-${String(n++).padStart(5, '0')}.jpg`); await page.screenshot({ path: file, type: 'jpeg', quality: 90 }); shots.push({ i, t, file, real });
      if (cam === 'side') await page.evaluate(() => window.lab.view(null));
    }
    if (i >= styles.length) break;
  }
  const { ev, rows } = await page.evaluate(() => ({ ev: window.VB.ev, rows: window.VB.rows }));
  if (outDir) writeFileSync(resolve(outDir, `verdict-feel${tag}.json`), JSON.stringify({ hz, styles, ev, rows }));

  for (let i = 0; i < styles.length; i++) {
    const s = styles[i], E = ev.filter((e) => e.i === i), R = rows.filter((r) => r.i === i);
    if (!E.length) { check(false, `${s}: a Verdict was played`); continue; }
    const t0 = E[0].t, at = (pred) => E.find(pred)?.t, rel = (t) => (t == null ? '—' : `${Math.round((t - t0) * 1000)}`);
    console.log(`\n=== Verdict ${i}: ${s} === (begun ${t0.toFixed(2)} s in)`);
    console.log(E.filter((e) => !['tell'].includes(e.type) || true).map((e) => `${rel(e.t).padStart(6)} ms  ${e.type}${e.f != null ? ` f${e.f}` : ''}${e.result ? ` → ${e.result}` : ''}${e.hit ? ` (${e.hit})` : ''}${e.event ? ` ${e.event}:${e.variant} t${e.tier} k${e.k}` : ''}${e.act ? ` ${e.act}` : ''}${e.kind ? ` ${e.kind} eta ${e.eta}` : ''}${e.amount ? ` ${e.amount}` : ''}`).join('\n'));
    // (the sound laid ahead (king-sound.js): each of these cues is given the clip's seconds to its blow (`eta`) and builds
    // to it; what the eye sees is the blow on its frame of HIS clock, which a hit-stop or a slowed world stretches. The
    // sound is told each frame his clock is held (`verdict:clock`) and holds its voices as much: where it puts the blow is
    // the cue's time + eta + what it was told since. `held` is his clock's stretch alone; `sync`, the sound's arrival
    // against the picture's, after the holding: + the blow seen late. One frame of this rate at most.)
    {
      const ahead = [['warn:palm', 'hit:palm'], ['line', 'hit:crescent'], ['warn:crescent', 'hit:crescent'], ['mark', 'hit:verdict'], ['gather', 'hit:verdict'], ['dive', 'hit:verdict']];
      const part = ahead.map(([a, b]) => {
        const A = E.find((e) => e.type === `v:${a}`), Bv = E.find((e) => e.type === `v:${b}`); if (!A || !Bv || A.clk == null) return null;
        const hf = Bv.f, laid = A.t + (hf - A.ef) / 30, held = Bv.t - laid, told = Bv.clk - A.clk;
        return { a, b: b.slice(4), held: Math.round(held * 1000), sync: (held - told) * 1000 };
      }).filter(Boolean);
      console.log(`sound laid ahead vs the blow seen (ms): ${part.map((p) => `${p.a}→${p.b} held ${p.held} sync ${p.sync.toFixed(1)}`).join(' · ')}`);
      check(part.length === ahead.length && part.every((p) => Math.abs(p.sync) <= 1000 / hz + 1), `${s}: the sound keeps to every blow, however his clock was held (worst ${Math.max(...part.map((p) => Math.abs(p.sync))).toFixed(1)} ms; held up to ${Math.max(...part.map((p) => p.held))} ms)`);
    }
    const near = (t) => { const r = t == null ? null : R.find((x) => x.t >= t - 1e-3); return r?.kd ?? '—'; };
    console.log(`distances (m) from him: at the palm ${near(at((e) => e.type === 'v:hit:palm'))} · the counter cast ${near(at((e) => e.type === 'ask:cast'))} · the crescent ${near(at((e) => e.type === 'v:hit:crescent'))} · the dive ${near(at((e) => e.type === 'v:hit:verdict'))}; bolts alive after the first cast: ${(() => { const t = at((e) => e.type === 'ask:cast'); return t == null ? '—' : R.filter((x) => x.t > t && x.t < t + 0.6 && x.bolts > 0).length; })()} frames`);
    const fired = (v) => E.some((e) => e.type === 'fired' && e.variant === v);
    const acted = (a) => E.some((e) => e.type === 'act' && e.act.startsWith(a));
    const hurt = E.filter((e) => e.type === 'hurt').length;
    if (s.startsWith('jump@')) {
      const res = E.find((e) => e.type === 'v:hit:crescent')?.result, tj = at((e) => e.type === 'ask:jump');
      // (cleared: her feet over the crescent's lower edge (0.4 m) as it lands, king.js's own test; wherever she is)
      const tc = at((e) => e.type === 'v:hit:crescent'), rc = tc == null ? null : R.find((r) => r.t >= tc - 1e-6), tdEnd = R.find((r) => r.t > (at((e) => e.type === 'ask:dash') ?? 1e9) + 0.02 && !r.hang)?.t;
      console.log(`SWEEP ${s}: jump asked ${rel(tj)} ms (the dash let go at ${rel(tdEnd)} ms) · at the crescent her feet ${rc?.air ?? '—'} m up: ${rc && rc.air > 0.4 ? 'CLEARS' : 'under'} · result ${res} · palm ${E.find((e) => e.type === 'perfectSlip')?.hit ?? 'not slipped perfectly'}`);
    } else if (s === 'master' || s === 'vault' || s === 'buffered') {
      const tP = at((e) => e.type === 'perfectSlip' && e.hit === 'palm'), tC = at((e) => e.type === 'ask:cast'), tK = at((e) => e.type === 'counter');
      const tCres = at((e) => e.type === 'v:hit:crescent');
      // (the world given back: the first frame after the counter's contact with every clock at 0.95 or more)
      const back = tK != null ? R.find((r) => r.t > tK && r.pace >= 0.95 && r.his >= 0.95 && r.her >= 0.95)?.t : null;
      // (the crescent's perfect window opens 0.17 s of his time before it lands; his clock is whole by then)
      const open = tCres != null ? tCres - 0.17 : null;
      console.log(`TIMINGS (real): palm slipped ${rel(tP)} · counter cast +${tC && tP ? Math.round((tC - tP) * 1000) : '—'} · contact +${tK && tP ? Math.round((tK - tP) * 1000) : '—'} · world whole again +${back && tP ? Math.round((back - tP) * 1000) : '—'} · crescent window opens +${open && tP ? Math.round((open - tP) * 1000) : '—'} · crescent lands +${tCres && tP ? Math.round((tCres - tP) * 1000) : '—'} → free with ${back && open ? Math.round((open - back) * 1000) : '—'} ms to spare`);
      check(tP != null, `${s}: the palm slipped perfectly`);
      check(acted('poise'), `${s}: her poise played on the palm's perfect slip`);
      check(fired('palm'), `${s}: the director answered the palm's perfect slip with R.verdict.palm`);
      check(tK != null && fired('counter') && E.some((e) => e.type === 'fired' && e.event === 'counter' && e.variant === 'counter'), `${s}: the counter landed and was answered with R.verdict.counter`);
      check(back != null && open != null && back <= open, `${s}: the world whole again before the crescent's window opens`);
      if (s === 'master') check(E.some((e) => e.type === 'perfectSlip' && e.hit === 'crescent'), `${s}: the crescent slipped perfectly`);
      if (s === 'vault' || s === 'buffered') {
        if (s === 'buffered') {
          // (asked inside the dash; made on the first frame after the dash let go of her: not before, not later)
          const tj = at((e) => e.type === 'ask:jump'), j = R.findIndex((r) => r.t >= tj - 1e-6), free = R.findIndex((r, k) => k >= j && !r.hang), up = R.findIndex((r, k) => k >= j && r.air > 0);
          check(j >= 0 && R[j].hang === 1, `buffered: the jump was asked while the dash held her (${R[j]?.hang ? 'held' : 'not held'})`);
          check(free >= 0 && up === free + 1, `buffered: the kept jump left the ground on the first frame it could (the dash let go on +${free - j}, off the ground on +${up - j} frames)`);
        }
        const jumpAct = E.find((e) => e.type === 'act' && e.act === 'vault');
        check(jumpAct != null, `vault: the vault played (${jumpAct ? rel(jumpAct.t) : '—'} ms, asked ${rel(at((e) => e.type === 'ask:jump'))} ms)`);
        check(E.some((e) => e.type === 'vault') && fired('lift'), 'vault: the crescent passed under her feet, said on the bus and answered (vault:lift)');
        // (the crescent a real question: he glides in on the coil, so that she is inside its reach when it comes, and her
        // jump is what clears it ('jumped': passed under her feet within its reach), not the distance)
        const tc = at((e) => e.type === 'v:hit:crescent');
        check(E.find((e) => e.type === 'v:hit:crescent')?.result === 'jumped', `vault: the crescent was jumped, inside its reach (${E.find((e) => e.type === 'v:hit:crescent')?.result}; ${near(tc)} m from him)`);
      }
      const tB = at((e) => e.type === 'perfectSlip' && e.hit === 'verdict');
      check(tB != null && fired('broken'), `${s}: the dive slipped perfectly: VERDICT BROKEN, answered with R.verdict.broken`);
      check(acted('sentence'), `${s}: her sentence played`);
      const tJ = at((e) => e.type === 'act' && e.act === 'judgement'), tPun = at((e) => e.type === 'fired' && e.variant === 'punish');
      check(tJ != null, `${s}: the judgement played on her follow-up (${tJ && tB ? Math.round((tJ - tB) * 1000) : '—'} ms after the slip)`);
      check(tPun != null, `${s}: the follow-up's contact answered with R.verdict.punish (${tPun && tB ? Math.round((tPun - tB) * 1000) : '—'} ms after the slip)`);
      check(hurt === 0, `${s}: never hurt (${hurt})`);
    } else if (s === 'plain') {
      check(!E.some((e) => e.type === 'perfectSlip'), 'plain: no perfect slip (early dashes)');
      check(!acted('poise') && !acted('sentence'), 'plain: no poise, no sentence (the ordinary slip is the scramble)');
      check(E.some((e) => e.type === 'slip'), `plain: ordinary slips said (${E.filter((e) => e.type === 'slip').length})`);
    } else if (s === 'idle') {
      const cres = E.find((e) => e.type === 'v:hit:crescent');
      const hurtAfterPalm = E.filter((e) => e.type === 'hurt' && cres && Math.abs(e.t - cres.t) < 0.05).length;
      check(E.some((e) => e.type === 'v:hit:palm' && e.result === 'hit'), 'idle: the palm landed');
      check(hurtAfterPalm === 0, `idle: the crescent passed harmlessly in her grace (crescent result ${cres?.result})`);
      check(!E.some((e) => e.type === 'vault'), 'idle: no vault said');
    }
    // restraint: tier-3 moments in this Verdict
    const t3 = E.filter((e) => e.type === 'fired' && e.tier >= 3).map((e) => e.variant);
    console.log(`loud moments (tier 3): ${t3.join(', ') || 'none'} · grey peak ${Math.max(0, ...R.map((r) => r.desat)).toFixed(2)} · white peak ${Math.max(0, ...R.map((r) => r.white)).toFixed(2)}`);
    // the warnings stay readable: no grey above the guard's cap, no white above 0.12, while a warning is live
    const loudWarned = R.filter((r) => r.warned && (r.desat > 0.51 || r.white > 0.121));
    check(loudWarned.length === 0, `${s}: no grey or white past the clarity guard's caps while a warning was live (${loudWarned.length} frames)`);
    // ONE impact frame sequence per moment: the fx's own black and white frames over the view (king-verdict-fx.js) and
    // the page's frames of ink (every source, through the director's budget) never within a second of each other; and
    // no more than 3 inversions in any second, the two counted together (the director's budget, which the fx's quad
    // does not pass through)
    const runs = (key) => R.filter((r, k) => r[key] && !R[k - 1]?.[key]).map((r) => r.t);
    const fxRuns = runs('fxInk'), inkRuns = runs('ink'), inv = [];
    R.forEach((r, k) => { const p = R[k - 1]; if (!p) return; if (r.fxInk && r.fxInk !== p.fxInk) inv.push(r.t); if (r.ink && r.ink !== p.ink) inv.push(r.t); });
    const most = Math.max(0, ...inv.map((t) => inv.filter((u) => u >= t && u < t + 1).length));
    const stacked = fxRuns.filter((t) => inkRuns.some((u) => Math.abs(u - t) < 1));
    console.log(`impact frames: the fx's at ${fxRuns.map(rel).join(', ') || '—'} ms · the page's ink at ${inkRuns.map(rel).join(', ') || '—'} ms · at most ${most} inversions in a second`);
    check(stacked.length === 0, `${s}: one full-screen impact sequence per moment (the fx's and the page's within a second: ${stacked.length})`);
    check(most <= 3, `${s}: no more than 3 inversions in any second, all sources (${most})`);
    if (outDir) {
      // (a sheet of each of its moments: 6 frames from 0.1 s before to 0.5 s after, at real speed)
      const moments = [['palm-slip', (e) => e.type === 'perfectSlip' && e.hit === 'palm'], ['plain-slip', (e) => e.type === 'slip'], ['counter', (e) => e.type === 'counter' && E.some((x) => x.type === 'fired' && x.variant === 'counter' && Math.abs(x.t - e.t) < 0.01)],
        ['crescent-slip', (e) => e.type === 'perfectSlip' && e.hit === 'crescent'], ['vault', (e) => e.type === 'ask:jump'], ['broken', (e) => e.type === 'perfectSlip' && e.hit === 'verdict'], ['punish', (e) => e.type === 'ask:cast' && e.t > (at((x) => x.type === 'perfectSlip' && x.hit === 'verdict') ?? 1e9)], ['struck', (e) => e.type === 'hurt']];
      for (const [name, pred] of moments) {
        const e = E.find(pred); if (!e) continue;
        const pick = [-0.1, 0, 0.1, 0.2, 0.33, 0.5].map((dt) => shots.filter((x) => x.i === i && x.real).reduce((b, x) => (Math.abs(x.t - (e.t + dt)) < Math.abs(b.t - (e.t + dt)) ? x : b)));
        const args2 = ['-y', '-loglevel', 'error']; for (const x of pick) args2.push('-i', x.file);
        args2.push('-filter_complex', `${pick.map((_, k) => `[${k}:v]scale=480:-1[s${k}]`).join(';')};${pick.map((_, k) => `[s${k}]`).join('')}xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0[o]`, '-map', '[o]', '-frames:v', '1', '-update', '1', resolve(outDir, `sheet-${s}-${name}${tag}.jpg`));
        try { execFileSync('ffmpeg', args2); console.log(`sheet: ${resolve(outDir, `sheet-${s}-${name}${tag}.jpg`)} (-0.1, 0, +0.1, +0.2, +0.33, +0.5 s)`); } catch (err) { console.log('sheet failed', String(err).slice(0, 200)); }
      }
      const mine = shots.filter((x) => x.i === i);
      for (const [cut, list0] of [['', mine.filter((x) => x.real)], ['-slow', slowFilm ? mine : []]]) {
        if (!list0.length) continue;
        const list = resolve(outDir, `v${i}${cut}.txt`), mp4 = resolve(outDir, `verdict-${s}${tag}${cut}.mp4`);
        writeFileSync(list, list0.map((x) => `file '${x.file.replace(/\\/g, '/')}'\nduration ${1 / 30}`).join('\n'));
        try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', mp4]); console.log(`film: ${mp4}`); } catch (e) { console.log('ffmpeg failed', String(e).slice(0, 200)); }
      }
      // (and the whole Verdict on one sheet: 24 real-speed frames, evenly, each with its time from the regard)
      const R1 = mine.filter((x) => x.real), pick24 = Array.from({ length: Math.min(24, R1.length) }, (_, k) => R1[Math.floor((k * (R1.length - 1)) / 23)]);
      if (pick24.length === 24) {
        const a3 = ['-y', '-loglevel', 'error']; for (const x of pick24) a3.push('-i', x.file);
        const pos = (k) => `${k % 6 ? Array.from({ length: k % 6 }, () => 'w0').join('+') : '0'}_${Math.floor(k / 6) ? Array.from({ length: Math.floor(k / 6) }, () => 'h0').join('+') : '0'}`;
        a3.push('-filter_complex', `${pick24.map((x, k) => `[${k}:v]scale=400:-1,drawtext=${FONT}text='${Math.round((x.t - t0) * 1000)} ms':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.5[s${k}]`).join(';')};${pick24.map((_, k) => `[s${k}]`).join('')}xstack=inputs=24:layout=${pick24.map((_, k) => pos(k)).join('|')}[o]`, '-map', '[o]', '-frames:v', '1', '-update', '1', resolve(outDir, `overview-${s}${tag}.jpg`));
        try { execFileSync('ffmpeg', a3); console.log(`overview: ${resolve(outDir, `overview-${s}${tag}.jpg`)}`); } catch (err) { console.log('overview failed', String(err).slice(0, 300)); }
      }
    }
  }
  // (the frames themselves are not kept: the films and the sheets are)
  if (outDir && !args.includes('--keep')) for (const f of readdirSync(outDir)) if (/^v\d+(-\d+\.(png|jpg)|(-slow)?\.txt)$/.test(f)) rmSync(resolve(outDir, f));
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
} finally { await close(); }
console.log(bad ? `\n${bad} failed` : '\nall pass');
process.exit(bad ? 1 : 0);

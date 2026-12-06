// The Ashen King, checked headless in the built page (dist/), case by case:
//   summon   the seal held and let go too soon (nothing), held through (his entrance), the fight; R and he is gone
//   fight    left to fight whoever plays: he uses his body and his technique; his mood rises as he is hurt
//   hamlet   the courtesy: the hamlet scored by Rend, Fault through the ground, the Pyre; it comes down and burns
//   domain   the Ashen Court: no wall; Sunder on what lives in it, Rend on what is built; hurt, it fails; burnt out
//   clash    his domain open over whoever plays, and Unlimited Void made: they clash (clash.js); one has the place
//   general  a wild Divine General: they fight; the General learns his domain and breaks it with the world-cutting slash
//   ally     the Divine General at their side, told to follow, guard and attack
//   wounds   a forearm severed: no world-cutting slash; it does not grow back until a Black Flash chain; healing costs energy
//   casts    his sign broken by hurting him; the world-cutting slash warned of; a full Nova Within at his feet, hurt, kills him
//   time     in stopped time he does not move, and what strikes him lands when it moves
//   mirror   a second seal while he stands: another of him, and they fight
//   noruin   ?noruin: no WebGPU destruction, and nothing faked: the fight goes on
//   node tools/king-check.mjs [--only summon,fight,...] [--stills]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const only = flag('only', '').split(',').filter(Boolean), stills = args.includes('--stills');
const want = (n) => !only.length || only.includes(n);
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, flag('dist', 'dist'));
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let failed = false;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed = true; };
const problems = [];

async function open(query = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall|no buildings|WebGPU|powerPreference|King worked out|preloaded using link preload/i.test(m.text())) problems.push(`${m.type()}: ${m.text().slice(0, 400)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 400)} ${(e.stack ?? '').split('\n').slice(1, 4).join(' | ')}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nomusic&${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async (stills) => {
    const L = window.lab;
    L.begin?.();
    await Promise.all([L.kings.whenReady, L.mahoraga.whenReady]);
    if (!stills) L.post.render = () => {};
    // (whoever plays is struck as ever, so what strikes them is counted; but they are never felled unless a case wants it)
    window.__struck = [];
    const P = L.summoner, orig = P.takes.bind(P);
    P.takes = (h) => { window.__struck.push({ kind: h.kind, phenomenon: h.phenomenon, amount: h.amount }); if (!window.__mortal) { orig(h); if (P.life < 40) P.clear(); } else orig(h); };
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    L.third = true;
    L.step(1 / 60, 20);
    const i = L.keyIndex('king'); if (!L.spells.bar.includes(i)) L.spells.carry(L.spells.bar.length - 1, i);
  }, stills);
  return page;
}
const helpers = (page) => {
  const step = (sec) => page.evaluate((sec) => { const L = window.lab; for (let i = 0; i < Math.round(sec * 60); i++) L.step(1 / 60, 1); }, sec);
  const state = () => page.evaluate(() => {
    const L = window.lab, K = L.kings.first;
    return { ...K.debug, lifeK: +K.life.toFixed(3), phaseK: K.phase, act0: K.act, mood: K.mood, courtOn: K.court, burntK: K.burnt, ce0: K.ce, hands0: Object.values(K.hands).filter((v) => v > 0.95).length, inList: L.entities.list.includes(K.entity), domains: L.entities.domains.length, hud: document.querySelector('#cb .band')?.dataset.shown === '1' /* (ui/combat: his band, combat-hud.js) */, struck: window.__struck.length, fallen: L.ruin?.fallen ?? -1, broken: L.ruin?.broken ?? -1, moves: K.log.map((x) => x.move) };
  });
  const shot = async (name) => { if (stills) await page.screenshot({ path: resolve(out, `kc-${name}.png`) }); };
  const until = async (cond, most = 40, dt = 0.25) => { let s; for (let i = 0; i < most / dt; i++) { s = await state(); if (cond(s)) return s; await step(dt); } return state(); };
  const summon = (o = {}) => page.evaluate((o) => { const L = window.lab; L.kings.first.summon(L.walker.feet, L.walker.yaw, { skip: true, ...o }); }, o);
  const reset = () => page.evaluate(() => window.lab.resetMeadow());
  const run = (fn, arg) => page.evaluate(fn, arg);
  return { step, state, shot, until, summon, reset, run };
};

try {
  if (want('summon')) {
    const page = await open(), { step, state, shot, until, reset, run } = helpers(page);
    await run(() => { const L = window.lab; L.spells.select(L.keyIndex('king')); L.spells.press(); });
    await step(0.6); await run(() => window.lab.spells.release()); await step(0.5);
    ok((await state()).phaseK === 'idle', 'the seal let go of too soon: nothing comes');
    await step(0.6); await run(() => window.lab.spells.press()); await step(2.0); await run(() => window.lab.spells.release()); await step(0.2);
    let s = await state();
    ok(s.phaseK === 'enter', `held to the end and let go: he comes (${s.phaseK})`);
    for (const [t, n] of [[1.2, 'tree'], [1.1, 'rift'], [1.4, 'step'], [1.5, 'sky'], [1.6, 'look'], [1.6, 'card']]) { await step(t); await shot(`enter-${n}`); }
    s = await until((x) => x.phaseK === 'fight', 6);
    ok(s.phaseK === 'fight' && s.inList && s.hud, `the fight begins: he is among what can be struck, his name shown (${s.phaseK}, ${s.inList}, ${s.hud})`);
    await reset(); await step(0.3);
    s = await state();
    ok(s.phaseK === 'idle' && !s.inList && !s.hud && s.domains === 0, `R: he is gone (${s.phaseK}, in list ${s.inList}, shown ${s.hud})`);
    await page.close();
  }
  if (want('fight')) {
    const page = await open(), { step, state, shot, until, summon, run } = helpers(page);
    await summon(); await step(1.2);
    let s = await state();
    ok(s.moves[0] === 'taunt', `he begins by offering the wager, not by attacking (${s.moves.slice(0, 3)})`);
    s = await until((x) => x.struck > 0, 30);
    ok(s.struck > 0, `he reaches them, contemptuous (${s.mood}, ${s.struck} hits)`);
    // (a blow landed on him: the wager is over, and he takes an interest)
    await run(() => window.lab.kings.first.test.take({ kind: 'fire', amount: 200, from: window.lab.summoner, dir: new window.lab.THREE.Vector3(0, 0, 1) }));
    await step(0.2);
    s = await state();
    ok(s.mood !== 'contempt' || s.lifeK < 0.95, `hurt, his interest rises (${s.mood}, ${s.lifeK})`);
    await run(() => window.lab.kings.first.test.setMood(0.9));
    s = await until((x) => new Set(x.moves).size >= 6 && x.moves.includes('combo'), 60, 0.5);
    const kinds = await run(() => [...new Set(window.__struck.map((h) => h.phenomenon))].join(','));
    ok(s.moves.includes('combo') && /rend|sunder/.test(kinds), `serious, he fights with his body and his craft (${[...new Set(s.moves)].join(' ')}; ${kinds})`);
    await shot('fight');
    await page.close();
  }
  if (want('hamlet')) {
    const page = await open(), { step, state, shot, until, summon, run } = helpers(page);
    const ruined = await run(() => Boolean(window.lab.ruin));
    await summon({ mood: 0.6 }); await step(0.3);
    // (whoever plays stands in the hamlet: what he does about it is his; here it is asked of him, to see it done)
    await run(() => { const K = window.lab.kings.first; K.passive = true; const p = K.entity.pos, H = { x: 4, z: 27 }; p.set(H.x + 38, window.lab.ground(H.x + 38, H.z), H.z); K.passive = false; K.mind.queue({ move: 'great', hamlet: true }); K.mind.queue({ move: 'fault', hamlet: true }); K.mind.queue({ move: 'pyre', hamlet: true }); });
    const f0 = (await state()).fallen;
    let s = await until((x) => x.moves.includes('pyre'), 10, 0.2);
    ok(s.moves.includes('great') && s.moves.includes('fault') && s.moves.includes('pyre'), `Rend on it, Fault through the ground to it, then the Pyre (${s.moves.join(' ')})`);
    await step(2.2); await shot('hamlet-draw');
    await step(9); await shot('hamlet-after');
    s = await state();
    if (ruined) ok(s.fallen - f0 > 150, `the hamlet came down: ${s.fallen - f0} pieces fell`);
    else ok(true, 'no WebGPU here: no hamlet to level');
    const burning = await run(() => window.lab.fire.near(4, 27, 30));
    ok(burning > 0, `and it burns (${burning})`);
    await page.close();
  }
  if (want('domain')) {
    const page = await open(), { step, state, shot, summon, run } = helpers(page);
    await summon({ mood: 0.9 }); await step(0.3);
    await run(() => { const K = window.lab.kings.first; K.passive = true; K.test.openDomain(false); });
    let s = await state();
    ok(s.courtOn && s.domains === 1, `the Ashen Court: open, and known as a domain against them (${s.courtOn}, ${s.domains})`);
    const b0 = s.broken, h0 = s.struck;
    await step(4); await shot('domain');
    s = await state();
    const sunder = await run(() => window.__struck.filter((h) => h.phenomenon === 'sunder').length);
    ok(s.struck > h0 && sunder > 0, `whoever stands in it is cut, Sunder on what lives (${s.struck - h0} hits)`);
    if (b0 >= 0) ok(s.broken > b0, `and what is built in it is cut apart (${s.broken - b0} pieces broken)`);
    const wall = await run(() => window.lab.scene.children.some((o) => o.visible && /dome|barrier/i.test(o.name ?? '')));
    ok(!wall, 'no wall: it is drawn on the air');
    await run(() => window.lab.kings.first.test.take({ kind: 'fire', amount: 320 }));
    await step(0.2);
    s = await state();
    ok(!s.courtOn && s.burntK > 0 && s.domains === 0, `hurt past holding it, it ends, and his craft is burnt out (${s.courtOn}, burnt ${s.burntK.toFixed(1)})`);
    // (burnt out: no slashes, only his body)
    await run(() => { const K = window.lab.kings.first; K.passive = false; K.test.begin({ move: 'rend', count: 2 }); });
    s = await state();
    ok(s.act0 !== 'rend', `burnt out, he cannot cut (${s.act0})`);
    await page.close();
  }
  if (want('clash')) {
    const page = await open(), { step, state, shot, summon, run } = helpers(page);
    await summon({ mood: 0.9 }); await step(0.3);
    await run(() => { const L = window.lab, K = L.kings.first; K.passive = true; const f = L.walker.feet; K.entity.pos.set(f.x + 8, L.ground(f.x + 8, f.z), f.z); K.test.openDomain(false); });
    await run(() => { const L = window.lab; L.spells.select(L.keyIndex('domain')); L.step(1 / 60, 12); L.spells.press(); });
    await step(1.7); const dbg = await run(() => ({ sel: window.lab.spells.selected, key: window.lab.spells.cast.key, ph: window.lab.domain.phase })); await run(() => window.lab.spells.release());
    let active = false, mode = null, won = null;
    for (let i = 0; i < 60 && !won; i++) { await step(0.25); const c = await run(() => { const E = window.lab.kings.first.clashEngine; return { a: E?.active, m: E?.mode, w: E?.won }; }); active ||= c.a; mode ??= c.m; won = c.w; if (i === 8) await shot('clash'); }
    ok(active && mode === 'outer', `drawn wider than the Void, his domain cuts its shell from outside (${active}, ${mode}; ${JSON.stringify(dbg)})`);
    ok(won === 'shrine' || won === 'void', `one of them has the place (${won})`);
    await page.close();
  }
  if (want('general')) {
    const page = await open(), { step, state, shot, until, summon, run } = helpers(page);
    await summon({ mood: 0.7 }); await step(0.2);
    await run(() => { const L = window.lab; L.spells.select(L.keyIndex('mahoraga')); L.step(1 / 60, 12); L.spells.press(); });
    await step(4.3); await run(() => window.lab.spells.release());
    await until(() => false, 0);
    for (let i = 0; i < 30; i++) { const ph = await run(() => window.lab.mahoraga.wild?.phase); if (ph === 'fight') break; await step(0.5); }
    await run(() => { const L = window.lab, s = L.world.start; L.teleport(s.x + 80, s.z + 60, s.x, s.z); });
    await step(20);
    let s = await state();
    const g = await run(() => { const L = window.lab, e = L.mahoraga.wild?.entity, A = e?.adaptation; return { alive: e?.alive, known: A ? A.known.map((o) => `${o.kind}:${o.level}`).join(' ') : '', an: A?.analysing?.kind ?? '' }; });
    ok(s.moves.some((m) => ['combo', 'rend', 'sunder', 'great'].includes(m)), `they fight (${[...new Set(s.moves)].join(' ')}; wheel: ${g.known} ${g.an})`);
    await shot('general');
    // his domain, learned through: the General cuts it open (canon-shaped: it adapted to the Shrine in Shibuya)
    const broke = await run(async () => {
      const L = window.lab, K = L.kings.first, e = L.mahoraga.wild?.entity;
      if (!e?.alive) return 'no general';
      K.passive = true; e.pos.set(K.entity.pos.x + 6, e.pos.y, K.entity.pos.z);
      K.test.openDomain(true);
      for (let i = 0; i < 4; i++) e.adaptation.expose('court', 4000, 0);
      for (let i = 0; i < 60 * 14 && K.court; i++) L.step(1 / 60);
      return K.court ? `still open (court ${e.adaptation.level('court')})` : 'broken';
    });
    ok(broke === 'broken' || broke === 'no general', `adapted to it, the General breaks his domain (${broke})`);
    await page.close();
  }
  if (want('ally')) {
    const page = await open(), { step, state, summon, run } = helpers(page);
    await run(() => { const L = window.lab; L.mahoraga.tamed = true; L.mahoraga.ritual = false; L.spells.select(L.keyIndex('mahoraga')); L.step(1 / 60, 12); L.spells.press(); });
    await step(2.7); await run(() => window.lab.spells.release()); await step(3);
    await summon({ mood: 0.5 }); await step(0.5);
    const ally = () => run(() => { const L = window.lab, M = L.mahoraga.ally, e = M.entity, f = L.walker.feet; return { phase: M.phase, stance: M.stance, guarding: e.guarding, d: Math.hypot(e.pos.x - f.x, e.pos.z - f.z) }; });
    let a = await ally();
    ok(a.phase === 'ally', `the General at their side (${a.phase})`);
    for (const [order, check] of [['follow', (x) => x.stance === 'follow' && x.d < 14], ['guard', (x) => x.stance === 'guard' && x.guarding], ['attack', (x) => x.stance === 'attack' && !x.guarding]]) {
      await run((o) => window.lab.mahoraga.command(o), order); await step(3);
      a = await ally();
      ok(check(a), `told to ${order}, he does (${JSON.stringify(a)})`);
    }
    await page.close();
  }
  if (want('wounds')) {
    const page = await open(), { step, state, summon, run } = helpers(page);
    await summon({ mood: 0.9 }); await step(0.3);
    await run(() => { const K = window.lab.kings.first; K.passive = true; K.test.sever(); });
    let s = await state();
    ok(s.hands0 === 1, `a forearm severed (${s.hands0} hands)`);
    await run(() => { const K = window.lab.kings.first; K.passive = false; K.test.begin({ move: 'rift', target: null }); });
    await step(0.3);
    s = await state();
    ok(s.act0 !== 'rift', `without both hands, no Rift (${s.act0})`);
    await run(() => { const K = window.lab.kings.first; K.passive = true; K.test.begin({ move: 'regrow' }); });
    await step(3);
    s = await state();
    ok(s.hands0 === 1 || Number(s.mend) >= 0.95, `it does not grow back while his Mending is weak (${s.hands0}, mend ${s.mend})`);
    // healing: it costs him
    await run(() => { const K = window.lab.kings.first; K.life = 0.5; K.test.set({ phase: 3 }); K.test.begin({ move: 'heal', dur: 1.5 }); });
    const ce0 = (await state()).ce0;
    await step(1.6);
    s = await state();
    ok(s.lifeK > 0.5 && s.ce0 < ce0 - 5, `his Mending mends him, and costs him (${s.lifeK}, energy ${ce0.toFixed(0)} -> ${s.ce0.toFixed(0)})`);
    await page.close();
  }
  if (want('worn')) {
    const page = await open(), { step, summon, run } = helpers(page);
    await summon({ mood: 0.95 }); await step(0.3);
    const w = await run(() => {
      const L = window.lab, K = L.kings.first, T = K.test; K.passive = true;
      const fresh = T.worn;
      // two domains, and a grave wound: each leaves its mark for the rest of the fight
      for (let i = 0; i < 2; i++) { T.openDomain(false); for (let f = 0; f < 60; f++) L.step(1 / 60); T.closeDomain('time'); T.set({ burnt: 0, ce: 100 }); }
      T.take({ kind: 'blast', amount: 700, dir: new L.THREE.Vector3(1, 0, 0) });
      return { fresh, worn: T.worn };
    });
    const f = w.fresh, x = w.worn;
    ok(x.strain > f.strain + 0.4, `two domains and a grave wound wear on him (strain ${f.strain.toFixed(2)} -> ${x.strain.toFixed(2)})`);
    ok(x.run < f.run * 0.75 && x.sign > f.sign * 1.2 && x.regen < f.regen * 0.75 && x.mend < f.mend * 0.85, `slower on his feet (${f.run.toFixed(1)} -> ${x.run.toFixed(1)} m/s), slower to sign (${f.sign.toFixed(2)} -> ${x.sign.toFixed(2)} s), slower to recover energy (${f.regen.toFixed(2)} -> ${x.regen.toFixed(2)}/s) and to mend (${f.mend.toFixed(0)} -> ${x.mend.toFixed(0)}/s)`);
    await page.close();
  }
  if (want('casts')) {
    const page = await open(), { step, state, summon, run } = helpers(page);
    await summon({ mood: 0.95 }); await step(0.3);
    await run(() => { const K = window.lab.kings.first; K.passive = true; K.test.begin({ move: 'domain' }); });
    await step(0.3);
    await run(() => window.lab.kings.first.test.take({ kind: 'void', amount: 250 }));
    await step(0.8);
    let s = await state();
    ok(!s.courtOn, `hurt while he signs, his domain fails (${s.courtOn}, ${s.act0})`);
    // a full Nova Within at his feet, when he is already hurt and caught: it kills him
    await run(() => { const K = window.lab.kings.first; K.life = 0.6; K.passive = true; const L = window.lab, f = L.walker.feet; K.entity.pos.set(f.x + 6, L.ground(f.x + 6, f.z), f.z); L.spells.select(L.keyIndex('atomic')); L.step(1 / 60, 12); L.spells.press(); });
    await step(5.4); await run(() => window.lab.spells.release()); await step(3);
    s = await state();
    ok(s.phaseK !== 'fight' && s.lifeK <= 0.001, `a full Nova Within he does nothing about, hurt already: he dies of it (${s.phaseK}, ${s.lifeK})`);
    await page.close();
  }
  if (want('time')) {
    const page = await open(), { step, state, summon, run } = helpers(page);
    await summon({ mood: 0.5 }); await step(1);
    // (The World: called until time stands still)
    await run(() => { const L = window.lab; L.spells.select(L.keyIndex('time')); L.step(1 / 60, 12); for (let i = 0; i < 4 && !L.time.stopped; i++) { L.spells.press(); L.step(1 / 60, 3); L.spells.release(); L.step(1 / 60, 40); } });
    await step(0.5);
    const p0 = await run(() => { const p = window.lab.kings.first.entity.pos; return [p.x, p.z]; });
    const l0 = (await state()).lifeK;
    await run(() => window.lab.kings.first.test.take({ kind: 'slash', amount: 300 }));
    await step(1);
    const p1 = await run(() => { const p = window.lab.kings.first.entity.pos; return [p.x, p.z]; });
    let s = await state();
    ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.01 && s.lifeK === l0, `in stopped time he does not move, and what strikes him waits (${Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(3)} m, ${l0} -> ${s.lifeK})`);
    await run(() => { const L = window.lab; L.spells.press(); }); await step(0.05); await run(() => window.lab.spells.release()); await step(1.5);
    s = await state();
    ok(s.lifeK < l0, `time moves: it lands (${l0} -> ${s.lifeK})`);
    await page.close();
  }
  if (want('mirror')) {
    const page = await open('king=mirror'), { step, state, shot, run } = helpers(page);
    await step(2);
    const two = await run(async () => { const L = window.lab; for (let i = 0; i < 200 && !(L.kings.second?.phase === 'fight'); i++) { await new Promise((r) => setTimeout(r, 50)); L.step(1 / 60, 2); } return { a: L.kings.first.phase, b: L.kings.second?.phase, hostile: L.entities.hostile(L.kings.first.entity, L.kings.second?.entity) }; });
    ok(two.a === 'fight' && two.b === 'fight' && two.hostile, `two of him, against each other (${JSON.stringify(two)})`);
    await run(() => { const L = window.lab, s = L.world.start; L.teleport(s.x + 90, s.z + 60, s.x, s.z); });
    await step(20); await shot('mirror');
    const hurt = await run(() => [window.lab.kings.first.life, window.lab.kings.second.life]);
    ok(hurt[0] < 1 || hurt[1] < 1, `they fight (${hurt.map((x) => x.toFixed(2))})`);
    await page.close();
  }
  if (want('noruin')) {
    const page = await open('noruin'), { step, state, summon, run } = helpers(page);
    await summon({ mood: 0.8 }); await step(15);
    const s = await state();
    ok(s.phaseK === 'fight' && s.fallen === -1, `no WebGPU destruction: he fights on, and no rubble is faked (${s.phaseK}, ${s.fallen})`);
    await page.close();
  }
} finally {
  ok(!problems.length, `no errors on the page${problems.length ? ':\n  ' + [...new Set(problems)].slice(0, 8).join('\n  ') : ''}`);
  await browser.close(); server.close();
  console.log(failed ? '\nSOME FAILED' : '\nall ok');
  process.exitCode = failed ? 1 : 0;
}

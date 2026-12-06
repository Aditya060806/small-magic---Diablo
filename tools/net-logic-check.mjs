// Checks the duel's side of playing another player (duel.js: `online`, `told`, `offline`) with no rooms at all: the
// other player is stood in for by this tool, which says to the page what their page would, and keeps the room's clock.
// That both falling at once is a drawn round on the page and a match drawn at the end a draw; that what is said of
// them out of its order is not taken over what is newer; that a blow said of a round already over is not counted in
// the next; and that their going, mid-round, gives the page back the game's own rival with nothing left over.
//   node tools/net-logic-check.mjs [http://127.0.0.1:5550/]
// Runs dist/ as served there (npm run serve), headless and muted, with the clock stepped by hand.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv[2] ?? 'http://127.0.0.1:5550/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
// (in the page: the room's clock, stepped with the game's; the other player made; and a way to step both)
const rig = () => {
  const L = window.lab, D = L.duel;
  window.sent = [];
  window.now = 100000;
  window.go = (n) => { for (let i = 0; i < n; i++) { window.now += 1000 / 60; L.step(1 / 60, 1); } };
  window.said = () => document.querySelector('#duel .said')?.textContent ?? '';
  D.online({ side: 0, send: (m) => window.sent.push(m), now: () => window.now, rate: () => 15, fightAt: window.now + 500, rival: 'Them', set: 'duel' });
  window.go(40);
  // (them, as their page says they are: standing at the far end)
  window.state = (n, extra = {}) => D.told({ k: 's', n, r: D.game.round, p: [D.foe.feet.x, D.foe.feet.y, D.foe.feet.z], v: [0, 0], yaw: 0, g: 1, hold: -1, gather: -1, on: [0, 0], ward: -1, frost: 0, cold: [0, 0], chill: 0, hp: D.foe.hp, ...extra });
  // (you, brought down by your own explosion; and them, said by their page to have fallen at that same moment)
  window.bothFall = () => {
    // (the circle is where the view is: it is put under you once it is gathering)
    D.you.hp = 1; D.press('blast'); window.go(1); D.you.circle.copy(D.you.feet);
    for (let i = 0; i < 200 && !D.you.dead; i++) window.go(1);
    D.told({ k: 'h', a: 100, kind: 'fire', q: 0, hp: 0, mine: 1, dead: 1, t: window.now });
    window.go(2);
  };
};
const open = async () => {
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => { console.log('pageerror', e.message.slice(0, 300)); bad++; });
  await p.goto(`${url}?duel&capture&nopad&asleep`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await p.evaluate(rig);
  return p;
};
try {
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const D = window.lab.duel, phase = D.game.phase;
      window.bothFall();
      const one = { phase: D.game.phase, won: { ...D.game.won }, said: window.said(), youDead: D.you.dead, foeDead: D.foe.dead };
      // (and so to the end of the match: each round both fall)
      for (let k = 0; k < 2; k++) { for (let i = 0; i < 400 && D.game.phase !== 'fight'; i++) window.go(1); window.bothFall(); }
      for (let i = 0; i < 400 && D.game.phase !== 'done'; i++) window.go(1);
      return { phase, one, end: { phase: D.game.phase, won: { ...D.game.won }, said: window.said() } };
    });
    check(r.phase === 'fight' && r.one.youDead && r.one.foeDead && r.one.won.you === 1 && r.one.won.foe === 1, `both fallen at once: each has the round (${JSON.stringify(r.one.won)})`);
    check(r.one.said === 'Round drawn', `and it is said to be drawn ("${r.one.said}")`);
    check(r.end.phase === 'done' && r.end.won.you === 3 && r.end.won.foe === 3 && r.end.said === 'A draw', `a match ended so is a draw ("${r.end.said}", ${JSON.stringify(r.end.won)})`);
    await p.close();
  }
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const D = window.lab.duel;
      window.state(5, { hp: 80 }); window.state(3, { hp: 100 });
      window.go(1);
      return { n: D.net.last.n, hp: D.foe.hp };
    });
    check(r.n === 5 && r.hp === 80, `said of them out of its order: the newer is kept (n ${r.n}, their life ${r.hp})`);
    await p.close();
  }
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const D = window.lab.duel;
      // a round won by you; then, as the next is counted in, a blow on you said late of that last round
      D.told({ k: 'h', a: 100, kind: 'fire', q: 0, hp: 0, mine: 1, dead: 1, t: window.now });
      for (let i = 0; i < 400 && D.game.phase !== 'ready'; i++) window.go(1);
      const round = D.game.round, won = { ...D.game.won };
      D.told({ k: 'h', a: 30, kind: 'fire', q: 0, hp: 0, mine: 1, dead: 1, t: window.now - 3000 });
      window.go(1);
      return { round, won, after: { ...D.game.won }, foeDead: D.foe.dead, phase: D.game.phase };
    });
    check(r.round === 2 && r.after.you === r.won.you && !r.foeDead && r.phase === 'ready', `a blow said late of the round before is not counted in the next (${JSON.stringify(r)})`);
    await p.close();
  }
  {
    const p = await open();
    const r = await p.evaluate(() => {
      const D = window.lab.duel;
      // fire of theirs in the air, a wall of theirs up, and their ward up, mid-round: then they go
      const at = D.foe.chest, way = D.you.chest.clone().sub(at).normalize().multiplyScalar(20);
      D.told({ k: 'f', id: '1:1', p: [at.x, at.y + 1, at.z], v: [way.x, way.y + 3, way.z], big: 0.5, to: [D.you.feet.x, D.you.feet.y, D.you.feet.z], t: window.now });
      D.told({ k: 'W', id: '1w1', x: D.foe.feet.x + 3, z: D.foe.feet.z, yaw: 0 });
      window.state(1, { ward: 0.1 });
      window.go(2);
      const mid = { bolts: D.bolts.length, walls: D.walls.list.filter((w) => w.on).length };
      D.offline();
      window.go(120);
      return { mid, bolts: D.bolts.length, walls: D.walls.list.filter((w) => w.on).length, remote: D.foe.remote, net: Boolean(D.net), phase: D.game.phase, won: D.game.won, ward: D.foe.ward, hp: [D.you.hp, D.foe.hp], round: D.game.round };
    });
    check(r.mid.bolts === 1 && r.mid.walls === 1, `their fire and their wall are there (${JSON.stringify(r.mid)})`);
    check(!r.remote && !r.net && r.bolts === 0 && r.walls === 0 && r.ward < 0 && r.round === 1 && r.won.you === 0 && r.won.foe === 0 && r.hp[0] === 100 && r.hp[1] === 100, `they go: the rival is the game's own again, from the first round, with nothing of theirs left (${JSON.stringify(r)})`);
    await p.close();
  }
} finally {
  await b.close();
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

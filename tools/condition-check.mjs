// What is true of a boss's body and what is shown of it, held to each other (src/condition.js): hurt, healing by every
// means, wind-back of time, repeated hurt and healing, long frames, an encounter reset. Pure part first (no browser),
// then Orvane in the real game.
//   CHROME=... node tools/condition-check.mjs [--dist dist]
import { createCondition } from '../src/condition.js';
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const dist = (() => { const i = args.indexOf('--dist'); return i >= 0 ? args[i + 1] : 'dist'; })();
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails++; };
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;

// ---------------------------------------------------------------- the rule itself
{
  const C = createCondition({ max: 1000, full: 500 });
  const drawn = [];
  let life = 1000;
  const hurt = (n) => { life -= n; const i = drawn.length; drawn.push(1); C.mark(n, (f) => { drawn[i] = f; }); };
  hurt(200); hurt(100); hurt(300);
  check(C.owed === 600 && drawn.every((f) => f === 1), 'three wounds owe what they took (600)');
  life += 250; C.settle(life, 'heal');
  check(C.owed === 350 && drawn[0] === 0 && drawn[1] > 0.5 && drawn[1] < 1 && drawn[2] === 1, `healed 250: oldest closed first (${drawn.map((f) => f.toFixed(2))})`);
  life -= 50; // a burn: life lost with no wound to show for it
  life += 400; C.settle(life, 'heal');
  check(C.owed <= 1000 - life + 1e-6, `owed ${C.owed} ≤ missing ${1000 - life}`);
  const D = createCondition({ max: 1000, full: 500 }), d = [];
  let l2 = 1000;
  for (const n of [100, 200, 300]) { l2 -= n; const i = d.length; d.push(1); D.mark(n, (f) => { d[i] = f; }); }
  l2 += 300; D.settle(l2, 'undo');
  check(d[2] === 0 && d[1] === 1 && d[0] === 1, `undo: the newest wound is gone wholly, the rest untouched (${d})`);
  for (let i = 0; i < 60; i++) C.step(1 / 60, 1000);
  check(C.shown === 0, 'whole again: no look of hurt');
}

// ---------------------------------------------------------------- Orvane, in the game
const { page, errors, close } = await openLab('?capture&nopad&nomusic', { dist });
try {
  const out = await page.evaluate(async () => {
    const L = window.lab; L.begin?.();
    await L.kings.whenReady;
    L.renderer.setAnimationLoop(null);
    const K = L.kings.first, T = K.test, rows = [];
    const s = L.world.start; L.teleport(s.x, s.z, s.x + 1, s.z);
    K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.2 });
    const stepN = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) L.step(dt, 1); };
    const C = () => T.condition;
    const snap = (what) => { const c = C(); rows.push({ what, ...c, hands: undefined, lost: undefined, cutDepths: c.cutDepths.map((x) => +x.toFixed(2)) }); return c; };
    const dir = new L.THREE.Vector3(1, 0, 0);
    stepN(10);
    // hurt: three heavy cuts
    for (let i = 0; i < 3; i++) { T.take({ kind: 'slash', amount: 400, dir, technique: true, from: 'player' }); stepN(4); }
    stepN(30);
    const hurt = snap('hurt 3×400');
    // healed by his Mending, as his mind would choose it
    stepN(240); // (broken by three such cuts: it runs out before he can mend)
    const fresh = () => { K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.2 }); stepN(10); };
    // (his own choices may cut a heal short: begun again whenever he is free, until it has run 3 s)
    for (let n = 0, tries = 0; n < 180 && tries < 30; ) { if (T.act?.kind !== 'heal') { T.begin({ move: 'heal', dur: 3 }); tries++; } stepN(1); n++; }
    const healed = snap('after his Mending');
    // healed from outside (a lab setter, as any future heal would)
    K.life = 1; stepN(40);
    const full = snap('life set to full');
    // repeated hurt and healing, with long frames among them
    let worst = 0, worstLook = 0;
    for (let i = 0; i < 40; i++) {
      T.take({ kind: i % 3 ? 'slash' : 'impact', amount: 80 + (i * 37) % 260, dir, technique: true, from: 'player' });
      stepN(3, i % 5 === 0 ? 1 / 12 : 1 / 60);
      if (i % 4 === 3) { K.life = Math.min(1, K.life + 0.12); }
      stepN(2, i % 7 === 0 ? 1 / 8 : 1 / 60);
      const c = C(); worst = Math.max(worst, c.owed - c.missing);
    }
    stepN(90); { const c = C(); worstLook = Math.abs(c.wound - c.woundTarget); }
    const cycles = snap('after 40 hurt/heal cycles');
    // time wound back: remembered whole, then hurt, then the world's time run back to before it
    fresh();
    let wt = 100; const time = L.time;
    const had = Object.getOwnPropertyDescriptor(time, 'wt');
    Object.defineProperty(time, 'wt', { get: () => wt, configurable: true });
    T.remember();
    const before = snap('remembered, whole');
    wt = 103; T.take({ kind: 'slash', amount: 700, dir, technique: true, from: 'player' }); T.sever(); stepN(20);
    const struck = snap('struck after (and a hand lost)');
    wt = 100.5; T.rewound(); stepN(5);
    const back = snap('time wound back');
    if (had) Object.defineProperty(time, 'wt', had); else delete time.wt;
    // a lost hand, healed whole: his mending comes back, and the hand can be grown back
    fresh(); T.sever(); T.take({ kind: 'slash', amount: 600, dir, technique: true, from: 'player' }); stepN(10);
    const lostHand = { mend: K.mend, hands: { ...C().hands } };
    K.life = 1; stepN(10);
    const mendAfter = K.mend;
    // the encounter reset
    fresh(); T.take({ kind: 'slash', amount: 500, dir, technique: true, from: 'player' }); stepN(10);
    K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.2 }); stepN(10);
    const reset = snap('summoned again');
    K.summon(L.walker.feet, L.walker.yaw, { skip: true, life: 0.4, mood: 0.2 }); stepN(10);
    const partial = snap('summoned at 40%');
    return { rows, hurt, healed, full, cycles, worst, worstLook, before, struck, back, lostHand, mendAfter, reset, partial, backHands: back.hands, structHands: struck.hands };
  });
  console.table(out.rows);
  check(out.hurt.marks >= 3 && out.hurt.wound > 0.5, `hurt: ${out.hurt.marks} wounds shown, look ${out.hurt.wound.toFixed(2)}`);
  check(out.healed.owed <= out.healed.missing + 0.5 && near(out.healed.wound, out.healed.woundTarget, 0.05), `Mending: wounds owe ${out.healed.owed.toFixed(0)} ≤ missing ${out.healed.missing.toFixed(0)}, look ${out.healed.wound.toFixed(2)} ≈ ${out.healed.woundTarget.toFixed(2)}`);
  check(out.healed.missing < out.hurt.missing, 'Mending restored life');
  check(out.full.marks === 0 && out.full.wound < 0.01 && out.full.burn < 0.01 && out.full.legs > 0.99, 'set whole from outside: no wounds, no look of hurt, no burn, no limp');
  check(out.worst <= 0.5, `40 cycles with long frames: never more owed than missing (worst over ${out.worst.toFixed(2)})`);
  check(out.worstLook < 0.03, `after them the look settles to the life (${out.worstLook.toFixed(3)})`);
  check(out.struck.marks > out.before.marks && (out.structHands.LFore < 0.5 || out.structHands.RFore < 0.5), 'struck after the remembered moment: cut, a hand lost');
  check(out.back.marks === out.before.marks && near(out.back.wound, out.before.wound) && out.backHands.LFore === 1 && out.backHands.RFore === 1, `wound back: wounds ${out.back.marks} (were ${out.before.marks}), both hands, look ${out.back.wound.toFixed(2)}`);
  check(out.mendAfter > 0.99 && out.lostHand.mend < 0.95, `a lost hand: mending ${out.lostHand.mend.toFixed(2)} hurt → ${out.mendAfter.toFixed(2)} healed (the hand can be grown back)`);
  check(out.reset.marks === 0 && out.reset.wound === 0, 'summoned again: whole');
  check(near(out.partial.wound, out.partial.woundTarget, 0.01) && out.partial.wound > 0.5, `summoned at 40%: looks it (${out.partial.wound.toFixed(2)})`);
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
} finally { await close(); }
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);

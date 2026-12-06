// (ui/combat) Stills of the combat presentation, the vertical slice's states, stepped by hand at several sizes:
// exploration; Orvane's card mid-ink and mid-crumble; his band (ghost, cracks); a perfect slip (the Hung Blow: the
// band grey, the ghost hung); the break; you hurt; The World's name; your fall (the line, then the prompt when the
// fight is lost); his fall (the line across the view). `--only day`: you hurt and his band by day, on sunlit grass.
// `--only bone`: his bar's cracks on test strips of gold and of a pale bone bar. `--only line`: his spoken line
// under the band, mid-fight.
//   CHROME=... node tools/ui-combat-shots.mjs [--out dir] [--only fight,card]
// (The spell hand, from ui/hand, is shown as it is in the slice; earlier these stills hid it, before the merge.
// the hand to the lower right, out of the band's way).
import { mkdirSync } from 'node:fs';
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const OUT = flag('out', 'C:/Users/Oddava/Projects/wizard-game-design/ui/slice/combat/new');
const only = flag('only', '').split(',').filter(Boolean), want = (k) => !only.length || only.includes(k);
mkdirSync(OUT, { recursive: true });
const ALL = [[1280, 720], [1920, 1080], [1024, 768], [2560, 1080]], WIDE = [...ALL, [2560, 1440]];

const { page: P, errors, close } = await openLab('?capture&nopad&nomusic&q=medium&feel', { size: [1280, 720] });
const run = (f, a) => P.evaluate(f, a);
const wait = (ms) => P.waitForTimeout(ms);
const shot = async (name, res = [[1280, 720]], settle = 350) => {
  for (const [w, h] of res) {
    await P.setViewportSize({ width: w, height: h }); await wait(120);
    await run(() => window.lab.step(1 / 60, 1)); await wait(settle);
    await P.screenshot({ path: `${OUT}/${name}-${w}x${h}.png` });
  }
  await P.setViewportSize({ width: 1280, height: 720 }); await wait(120); await run(() => window.lab.step(1 / 60, 1));
};
const state = () => run(() => { const L = window.lab, K = L.kings.first, b = document.querySelector('#cb .band'), r = b?.getBoundingClientRect(); return { phase: K.phase, seq: K.seq, life: +K.life.toFixed(3), posture: +K.posture.toFixed(2), hushed: L.combat.hushed, band: b?.className, bandRect: r && [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], say: [...document.querySelectorAll('#cb .say span')].map((s) => s.textContent), pace: +L.director.pace.toFixed(2), desat: +L.director.desat.toFixed(2), felled: L.summoner.felled, rite: L.combat.rite, grey: getComputedStyle(document.documentElement).getPropertyValue('--hud-grey'), you: document.querySelector('#cb .life')?.className }; });
try {
  await run(async () => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const st = document.createElement('style'); st.textContent = '#__none { display: none; }'; document.head.appendChild(st);
    const idle = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 });
    L.setInput(idle); L.third = true;
    const G = window.G = {}; const K = () => L.kings.first;
    G.step = (s, draw = true) => { L.skipDraw = !draw; L.step(1 / 60, Math.max(1, Math.round(s * 60))); L.skipDraw = false; };
    G.face = () => { const p = K().entity.pos, f = L.walker.feet; L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z); L.follow.pitch = 0.08; L.step(1 / 60, 2); };
    G.hit = (amount, kind = 'fire') => { const T = L.THREE, p = K().entity.pos, f = L.walker.feet; K().test.take({ kind, amount, from: 'player', dir: new T.Vector3(p.x - f.x, 0, p.z - f.z).normalize(), technique: true }); };
    G.fell = () => { const T = L.THREE; L.summoner.takes({ kind: 'blow', amount: 400, dir: new T.Vector3(1, 0, 0), from: K().entity }); };
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); G.step(1.0);
  });
  if (want('explore')) await shot('01-explore', ALL);
  // his coming: the card at 7.7 s
  await run(() => { const L = window.lab; L.kings.first.summon(L.walker.feet, L.walker.yaw, {}); G.step(7.7 + 0.38, false); G.step(0.02); });
  console.log('card ink', JSON.stringify(await state()));
  if (want('card')) await shot('02-card-ink', ALL, 150);
  // his line, said once the name has inked, beside it on the card
  await run(() => { G.step(1.2, false); G.step(0.02); });
  console.log('card line', JSON.stringify(await state()));
  if (want('card')) await shot('02b-card-line', ALL, 150);
  await run(() => { G.step(1.2, false); G.step(0.02); });
  if (want('card')) await shot('03-card-crumble', ALL, 150);
  await run(() => { G.step(1.4, false); G.step(0.02); });
  console.log('band arrives', JSON.stringify(await state()));
  if (want('card')) await shot('04-band-arrives', [[1280, 720]], 500);
  // the fight: the band, at gameplay distance
  await run(() => { G.step(2.5, false); G.face(); });
  console.log('fight', JSON.stringify(await state()));
  if (want('fight')) await shot('05-band', WIDE, 400);
  // a hit: the ghost held (an ordinary one: 380 fired the tier-4 'impact' moment, which hushes the HUD by design)
  await run(() => { G.hit(60); G.step(0.25); G.face(); });
  if (want('fight')) await shot('06-band-ghost', ALL, 200);
  // (`--only line`, by itself: his spoken line under the band in the fight, brought on by a blow that takes him into
  // his second phase; opt-in, as it leaves his life lower for every still after it)
  if (only.includes('line')) {
    await run(() => { for (let i = 0; i < 6 && window.lab.kings.first.phaseN < 2; i++) { G.hit(260); G.step(0.4, false); } G.step(1.6, false); G.face(); G.step(0.1); });
    console.log('line', JSON.stringify(await state()));
    await shot('06b-band-line', ALL, 200);
  }
  // The World: its name, once; the HUD grey in it, a ghost hung in it
  await run(() => { window.lab.summoner.clear(); window.lab.kings.first.test.set({ posture: 0 }); G.step(0.8, false); G.face(); G.hit(120); G.step(0.1); window.lab.time.toggle(); G.step(1.6); });
  console.log('world', JSON.stringify(await state()));
  if (want('world')) await shot('14-world-word', ALL, 250);
  await run(() => { window.lab.time.toggle(); G.step(2, false); window.lab.summoner.clear(); });
  // posture: cracks spreading
  await run(() => { G.step(0.8, false); window.lab.kings.first.test.set({ posture: 0.35 }); G.step(0.05); });
  if (want('fight')) await shot('07-cracks-35', [[1280, 720], [1920, 1080]], 200);
  await run(() => { window.lab.kings.first.test.set({ posture: 0.78 }); G.step(0.05); });
  if (want('fight')) await shot('08-cracks-78', ALL, 200);
  // (a test strip: his bar's cracks on gold and on a pale bone bar, the candidate for Mahoraga; not a band of his)
  if (want('bone')) {
    // (gold and bone at 35% (paper cracks) and 78% (warming), then gold low, for the empty rail; and your life low, at
    // its own place and on the grass by the band)
    await run(() => {
      const C = window.lab.combat, G0 = [232, 176, 74], B = [230, 223, 204];
      window.__strips = [C.strip(G0, { top: 20, posture: 0.35 }), C.strip(B, { top: 26, posture: 0.35 }), C.strip(G0, { top: 32 }), C.strip(B, { top: 38 }), C.strip(G0, { top: 44, k: 0.12, posture: 0 }), C.strip([78, 196, 186], { top: 50, k: 0.14, life: true }), C.strip([78, 196, 186], { top: 80, k: 0.14, life: true })];
    });
    await shot('08b-cracks-bone', [[1280, 720], [1920, 1080]], 200);
    await run(() => { for (const f of window.__strips) f(); });
  }
  // the Hung Blow: hit, half a second, then a perfect slip: the ghost hangs past its 600 ms while the world is slowed
  await run(() => { window.lab.kings.first.test.set({ posture: 0 }); G.step(1.5, false); G.face(); window.lab.kings.first.test.set({ posture: 0.3 }); G.hit(160); G.step(0.5); const L = window.lab, K = L.kings.first; L.director.fire('perfectSlip', { foe: K.entity.pos.clone(), player: L.walker.feet.clone(), at: K.entity.pos.clone().setY(1.8), heavy: true }); L.step(1 / 60, 18); });
  console.log('hung', JSON.stringify(await state()));
  if (want('hung')) await shot('09-hung', ALL, 150);
  await run(() => { window.lab.step(1 / 60, 40); });
  console.log('after hung', JSON.stringify(await state()));
  if (want('hung')) await shot('10-hung-after', [[1280, 720]], 150);
  // the break: the ember frame, then the band away
  await run(() => { G.step(2, false); G.face(); window.lab.kings.first.test.set({ posture: 0.9 }); G.step(0.05); window.lab.kings.first.test.breakNow(); window.lab.step(1 / 60, 1); });
  if (want('break')) await shot('11-break-ember', [[1280, 720]], 30);
  await run(() => { window.lab.step(1 / 60, 30); });
  console.log('broken', JSON.stringify(await state()));
  if (want('break')) await shot('12-break-hushed', [[1280, 720], [1920, 1080]], 300);
  // you, hurt
  await run(() => { G.step(4, false); G.face(); const L = window.lab, T = L.THREE; L.summoner.clear(); L.step(1 / 60, 2); L.summoner.takes({ kind: 'blow', amount: 35, dir: new T.Vector3(1, 0, 0), from: L.kings.first.entity }); L.step(1 / 60, 12); });
  console.log('you hurt', JSON.stringify(await state()), JSON.stringify(await run(() => { const L = window.lab, b = L.combat.bars.you, r = document.querySelector('#cb .life').getBoundingClientRect(); return { k: +b.k.toFixed(3), ghost: +b.ghost.toFixed(3), hold: +b.holdLeft.toFixed(2), rect: [r.left, r.top, r.width, r.height].map(Math.round) }; })));
  if (want('you')) await shot('13-you-hurt', ALL, 200);
  // the same by day: his day put back for the frame (presence.clear(); he takes it again at his own pace, about 1% a
  // frame), so your life and his band are seen on sunlit grass and a bright sky, not only in his dusk
  if (want('day')) {
    for (const [w, h] of ALL) {
      await P.setViewportSize({ width: w, height: h }); await wait(120);
      await run(() => { const L = window.lab; L.kings.presence?.clear(); L.step(1 / 60, 1); }); await wait(200);
      await P.screenshot({ path: `${OUT}/13b-day-${w}x${h}.png` });
    }
    await P.setViewportSize({ width: 1280, height: 720 }); await wait(120);
    console.log('day', JSON.stringify(await state()), JSON.stringify(await run(() => ({ eclipse: +window.lab.kings.presence.eclipse.toFixed(3) }))));
  }
  // your fall: the line at 1.0 s; the third fall loses the fight, and the prompt comes at 1.5 s
  // (a blow may find you in the grace after getting up: struck again until you are down, then held until its line is
  // on; ui/slice/CRITIQUE-UI-4.md found this still taken mid-fight)
  await run(() => { G.step(1, false); G.face(); for (let i = 0; i < 8 && !String(window.lab.combat.rite).startsWith('fell'); i++) { G.fell(); G.step(0.25); } for (let i = 0; i < 30 && window.lab.combat.rite !== 'fell:on'; i++) G.step(0.1); G.step(0.15); });
  console.log('fell 1', JSON.stringify(await state()));
  if (want('fell')) await shot('15-fell-line', ALL, 300);
  await run(() => { for (let i = 0; i < 6 && window.lab.kings.first.seq !== 'leave'; i++) { G.step(7.2, false); G.fell(); G.step(0.05, false); } G.step(1.55); });
  console.log('fell 3', JSON.stringify(await state()));
  if (want('fell')) await shot('16-fell-lost-prompt', ALL, 300);
  // his fall: the line across the view after the aftermath
  await run(() => { G.step(8, false); window.lab.summoner.clear(); const L = window.lab; L.kings.first.summon(L.walker.feet, L.walker.yaw, { skip: true }); G.step(1.5, false); G.face(); L.kings.first.life = 0.03; G.hit(400); G.step(0.5, false); });
  console.log('won0', JSON.stringify(await state()));
  await run(() => { G.step(5.0, false); });
  console.log('won1', JSON.stringify(await state()));
  await run(() => { for (let i = 0; i < 900 && window.lab.combat.rite !== 'won:on'; i++) window.lab.step(1 / 60, 1); G.step(0.45); });
  console.log('won', JSON.stringify(await state()));
  if (want('won')) await shot('17-victory', ALL, 500);
  console.log('errors', errors.slice(0, 8));
} catch (e) { console.log('FAILED', e.message); await P.screenshot({ path: `${OUT}/zz-fail.png` }); console.log('errors', errors.slice(0, 8)); }
await close();

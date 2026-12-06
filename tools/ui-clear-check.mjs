// (ui) Does the HUD keep out of the fight's way? A real fight with Orvane, at the sizes the slice is made for, and at
// every sample (every 0.1 s of his time, the view on him as a player keeping him in sight would hold it) where on
// screen his body is (the box of his figure), his hands (where his blows and the peril mark start) and his head, and
// where each part of the HUD that is showing is. Reports, per part of the HUD: how often it was over any of his body,
// how much of his box it covered at most and on average, and how often it was over a hand or his head.
//
//   CHROME=... node tools/ui-clear-check.mjs [--secs 40] [--sizes 1280x720,1024x768,2560x1080] [--json out.json] [--ally]
// (--ally: Mahoraga at their side first, tamed, so that his bar and chips under their life are measured too)
//
// It measures boxes, not pixels: a part of the HUD is counted over him when its box meets his, which overstates (the
// band's box is wider than its ink). Passes unless something the brief says must never happen does: the hand, the
// life line, the band or his lines over his head or hands (while more than half there) more than 2% of the time, or any part of the HUD over more than 35% of his box
// on average while it shows. (docs/UI-INTEGRATION.md 4-5: the screen contract and the yield.)
import { openLab } from './serve-lab.mjs';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const SECS = Number(flag('secs', 40)), ALLY = args.includes('--ally');
const SIZES = flag('sizes', '1280x720,1024x768,2560x1080').split(',').map((s) => s.split('x').map(Number));
const { page: P, errors, close } = await openLab('?capture&nopad&nomusic&q=medium', { size: SIZES[0] });
const run = (f, a) => P.evaluate(f, a);
const report = {};
let bad = 0;
try {
  await run(async (ally) => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const idle = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 });
    L.setInput(idle); L.third = true;
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); L.step(1 / 60, 60);
    if (ally) {
      const M = L.mahoraga; await M.whenReady; M.tamed = true; M.ritual = false;
      L.spells.select(L.keyIndex('mahoraga')); L.step(1 / 60, 12); L.spells.press(); L.step(1 / 60, 60 * 2.6); L.spells.release();
      for (let i = 0; i < 600 && M.ally.phase !== 'ally'; i++) L.step(1 / 60, 1);
      L.spells.select(L.keyIndex('fire')); L.step(1 / 60, 2);
    }
    L.kings.first.summon(L.walker.feet, L.walker.yaw, {});
    // (past his card and the band's drawing in: the fight itself)
    L.skipDraw = true; L.step(1 / 60, 60 * 13); L.skipDraw = false;
  }, ALLY);
  if (ALLY) console.log('ally:', await run(() => window.lab.mahoraga.ally.phase));
  for (const [w, h] of SIZES) {
    await P.setViewportSize({ width: w, height: h }); await P.waitForTimeout(300);
    const r = await run(({ secs }) => {
      const L = window.lab, T = L.THREE, K = L.kings.first, cam = L.camera;
      const W = innerWidth, H = innerHeight, box = new T.Box3(), v = new T.Vector3();
      const proj = (p) => { v.copy(p).project(cam); return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
      // (how much of it shows: its opacity times all its parents'; 0 if any is not displayed)
      const alpha = (el) => { let a = 1; for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; a *= Number(cs.opacity); } return a; };
      const rectOf = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const PARTS = {
        // (the band's own box is a line: its name (and the wash under it) is measured; the bar, a 0.6u line that stays
        // when the rest yields so his life is always read, is left out)
        band: () => [...document.querySelectorAll('#cb .band .nm')],
        lines: () => [...document.querySelectorAll('#cb .say span')],
        word: () => [...document.querySelectorAll('#cb .word span')],
        rite: () => [...document.querySelectorAll('#cb .rite.on span')],
        life: () => [...document.querySelectorAll('#cb canvas.life.on')],
        // (the faces of the hand, not their places: the ring at rest is dimmed on its faces, so that its beads can be brighter)
        hand: () => [...document.querySelectorAll('#spells .slot > .face')],
        name: () => [...document.querySelectorAll('#spells .label')],
        // (an ally at their side: his bar and his chips, under their life)
        ally: () => [...document.querySelectorAll('#cb .ally.on .row, #cb .ally.on .chips')],
      };
      const acc = {}; for (const k of Object.keys(PARTS)) acc[k] = { showing: 0, overBody: 0, overHandOrHead: 0, coverSum: 0, coverMax: 0 };
      let samples = 0, onScreen = 0, yielded = 0, flips = 0, was = false, fanOut = 0, folded = 0, switches = 0;
      const hit = (pt, q) => pt && pt.x >= q.l && pt.x <= q.r && pt.y >= q.t && pt.y <= q.b;
      for (let i = 0; i < secs * 10; i++) {
        // (a player keeping him in sight: the view turned to him, a little above level)
        const p = K.entity.pos, f = L.walker.feet; L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z); L.follow.pitch = 0.08;
        if (L.summoner.life < 40) L.summoner.clear();
        // (a player changing spell now and then, as they do while he winds up: the fan is out 2.5 s after each)
        if (i % 30 === 15) { const bar = L.spells.bar; L.spells.select(bar[(bar.indexOf(L.spells.selected) + 1) % bar.length]); switches++; }
        L.skipDraw = true; L.step(1 / 60, 5); L.skipDraw = false; L.step(1 / 60, 1);
        samples++;
        const y = Boolean(L.combat?.yielding); if (y) yielded++; if (y !== was) flips++; was = y;
        if (document.getElementById('spells')?.classList.contains('all')) fanOut++; if (L.combat?.folding) folded++;
        const fig = K.figure; if (!fig || !fig.visible) continue;
        box.setFromObject(fig);
        let l = 1e9, t = 1e9, r = -1e9, b = -1e9, any = false;
        for (let c = 0; c < 8; c++) { const q = proj(new T.Vector3(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z)); if (!q) continue; any = true; l = Math.min(l, q.x); r = Math.max(r, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); }
        if (!any) continue;
        l = Math.max(0, l); t = Math.max(0, t); r = Math.min(W, r); b = Math.min(H, b);
        if (r <= l || b <= t) continue;
        onScreen++;
        const area = (r - l) * (b - t);
        const pts = ['LHand', 'RHand', 'Head', 'Hips'].map((n) => { const w = K.limb(n, new T.Vector3()); return w ? proj(w) : null; });
        for (const [k, get] of Object.entries(PARTS)) {
          const els = get().map((el) => ({ a: alpha(el), q: rectOf(el) })).filter((x) => x.a >= 0.05 && x.q); if (!els.length) continue;
          const a = acc[k]; a.showing++;
          let cover = 0, over = false, key = false;
          for (const { a: op, q } of els) {
            const ix = Math.max(0, Math.min(r, q.r) - Math.max(l, q.l)), iy = Math.max(0, Math.min(b, q.b) - Math.max(t, q.t));
            if (ix * iy > 0) { over = true; cover += (ix * iy) / area; }
            // (over a hand or his head counts only while it is more than half there: receded (the yield), it does not hide them)
            if (op >= 0.5 && pts.some((pt) => hit(pt, q))) key = true;
          }
          cover = Math.min(1, cover);
          if (over) a.overBody++; if (key) a.overHandOrHead++; a.coverSum += cover; a.coverMax = Math.max(a.coverMax, cover);
        }
      }
      const out = { samples, onScreen, yieldedPct: +(100 * yielded / samples).toFixed(1), yieldFlips: flips, switches, fanOut, folded, parts: {} };
      for (const [k, a] of Object.entries(acc)) if (a.showing) out.parts[k] = { showing: a.showing, overBodyPct: +(100 * a.overBody / a.showing).toFixed(1), overHandOrHeadPct: +(100 * a.overHandOrHead / a.showing).toFixed(1), coverMeanPct: +(100 * a.coverSum / a.showing).toFixed(1), coverMaxPct: +(100 * a.coverMax).toFixed(1) };
      return out;
    }, { secs: SECS });
    report[`${w}x${h}`] = r;
    console.log(`${w}x${h}: ${r.onScreen}/${r.samples} samples with him on screen; the band yielded ${r.yieldedPct}% of the time, ${r.yieldFlips} changes; ${r.switches} spell changes, the fan out ${r.fanOut} samples, folded for him ${r.folded}`);
    for (const [k, a] of Object.entries(r.parts)) {
      const never = ['hand', 'life', 'band', 'lines'].includes(k) && a.overHandOrHeadPct > 2, smother = a.coverMeanPct > 35;
      if (never || smother) bad++;
      console.log(`  ${never || smother ? 'FAIL' : 'ok  '} ${k.padEnd(6)} showing ${String(a.showing).padStart(3)}  over him ${String(a.overBodyPct).padStart(5)}%  over a hand/head ${String(a.overHandOrHeadPct).padStart(5)}%  covers ${a.coverMeanPct}% of him on average, ${a.coverMaxPct}% at most`);
    }
  }
  const errs = errors.filter((e) => !/GL_OUT_OF_MEMORY/.test(e));
  console.log(errs.length ? `FAIL page errors: ${errs.slice(0, 3).join(' | ')}` : 'ok   no page errors');
  if (errs.length) bad++;
  if (flag('json')) writeFileSync(flag('json'), JSON.stringify(report, null, 1));
  console.log(bad ? `${bad} FAILED` : 'all pass');
} finally { await close(); }
process.exit(bad ? 1 : 0);

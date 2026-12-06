// Animation audit: films Orvane (and, briefly, Mahoraga and the player) clip by clip, frame-stepped at 120 Hz, from a
// fixed side camera and a three-quarter gameplay-height camera, and MEASURES the motion from bone world positions
// sampled every step: foot slide, cadence vs ground speed, stride, yaw rate/acceleration, root acceleration, hand
// wobble after a move ends, pose discontinuities, strike path straightness, anticipation, ground penetration/floating.
// Also the regeneration check: life vs the wound shown on him, through his Mending, a time rewind and an encounter reset.
//
// Rerunnable on any dist (the same seeds, the same setup, the same clips) for before/after:
//   export CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe"
//   node tools/anim-audit.mjs --dist <dist folder> --out <output folder> [--groups orvane,regen,player,mahoraga]
//        [--only walk,run,jab] [--size 960x540] [--no-film] [--seed 7] [--query feel]
// Outputs, in --out: films/<clip>-side.mp4 (normal speed), films/<clip>-side-x4.mp4 (4x slowed), films/<clip>-tq.mp4,
// sheets/<clip>-side.png, sheets/<clip>-tq.png, sheets/<clip>-pop.png (the worst pose jump, frame by frame),
// raw/<clip>.json (every sample), metrics.json, METRICS.md, regen.json.
// Frame numbers burned into every frame are 120 Hz sim steps ("f0123" = 1.025 s into the clip).
// Never builds and never touches src/: it only drives window.lab in the build it is pointed at.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync, rmSync, readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const DIST = resolve(here, flag('dist', 'dist'));
const OUT = resolve(flag('out', resolve(here, 'shots/anim-audit')));
const [W, H] = flag('size', '960x540').split('x').map(Number);
const FILM = !args.includes('--no-film');
const SEED = Number(flag('seed', 7));
const HZ = 120, TQ_EVERY = 4; // side camera every step (4x slow at 30 fps), three-quarter every 4th step (normal speed)
const GROUPS = flag('groups', 'orvane,regen,player,mahoraga').split(',');
const ONLY = flag('only', '').split(',').filter(Boolean);
const EXTRA_Q = flag('query', 'feel');
for (const d of ['films', 'sheets', 'raw', 'frames']) mkdirSync(resolve(OUT, d), { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ------------------------------------------------------------------------------------------------ the page
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webp': 'image/webp', '.ttf': 'font/ttf', '.css': 'text/css', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
async function openPage(query) {
  const server = createServer((req, res) => {
    let file = normalize(join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(DIST) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  // (deterministic: every Math.random in the page from one seed)
  await page.addInitScript((seed) => { let s = seed >>> 0; Math.random = () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, SEED);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}

// Everything that runs in the page: clips, cameras, sampling. Installed once per page as window.__A.
function pageLib(HZ) {
  const L = window.lab, T = L.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), DT = 1 / HZ;
  L.begin?.();
  L.renderer.setAnimationLoop(null);
  // (decorative effects down: particles hidden; the HUD hidden; the camera is ours (no director kicks reach it))
  try { L.fx.group.visible = false; } catch { /* none */ }
  const css = document.createElement('style');
  css.textContent = '#spells,#aim,#life,#hurt,#reset-tip,#book-tip,#grade-note,#fps,#hint,#king-hud,#mahoraga-hud,.hud,#why,#feel-panel,#say,#card{display:none!important} #audit-tag{position:fixed;left:8px;top:6px;z-index:99999;font:bold 15px Consolas,monospace;color:#ff0;background:rgba(0,0,0,.55);padding:2px 6px;pointer-events:none;white-space:pre}';
  document.head.appendChild(css);
  const tag = document.createElement('div'); tag.id = 'audit-tag'; document.body.appendChild(tag);
  const hideHud = () => { for (const el of document.querySelectorAll('body > *')) { if (el.id === 'audit-tag' || el.tagName === 'CANVAS' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue; if (el.querySelector?.('canvas')) continue; el.style.visibility = 'hidden'; } };
  window.__stick = { x: 0, y: 0 }; window.__btn = { dash: false, jump: false, sprint: false, walk: false };
  L.setInput(() => ({ move: { x: window.__stick.x, y: window.__stick.y }, walk: window.__btn.walk, sprint: window.__btn.sprint, strafe: false, jump: window.__btn.jump, jumpHeld: window.__btn.jump, dash: window.__btn.dash, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
  L.step(1 / 60, 20);

  // ---- a flat, open place in the meadow, and a way across it: the line he runs along (25 m back to 45 m ahead) and
  // the line across it (25 m each side, for the turns) as level as can be found, and no tree within 4 m of either
  function flatSpot() {
    const s = L.world.start, cols = (L.world.colliders ?? []).filter((c) => !c.tree?.down), water = L.world.water ?? -99;
    let best = null, bestR = Infinity;
    for (let gx = -150; gx <= 150; gx += 10) for (let gz = -150; gz <= 150; gz += 10) {
      const x = s.x + gx, z = s.z + gz, g = L.ground(x, z);
      if (!(g > water + 0.5)) continue;
      if (L.world.home && Math.hypot(x - L.world.home[0], z - L.world.home[1]) > (L.world.edge ?? 999) - 40) continue;
      for (let k = 0; k < 16; k++) {
        const yaw = k * Math.PI / 8, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
        let worst = 0, ok = true;
        const pts = [];
        for (let d = -25; d <= 45; d += 3) pts.push([x + fx * d, z + fz * d]);
        for (let d = -25; d <= 25; d += 3) pts.push([x + rx * d, z + rz * d]);
        for (const [px, pz] of pts) {
          const h = L.ground(px, pz); if (!(h > water + 0.3)) { ok = false; break; }
          worst = Math.max(worst, Math.abs(h - g) + (cols.some((c) => Math.hypot(c.x - px, c.z - pz) < c.r + 3) ? 0.4 : 0)); if (worst >= bestR) { ok = false; break; }
        }
        if (ok && worst < bestR) { bestR = worst; best = { x, z, y: g, yaw, relief: worst }; }
      }
    }
    return best ?? { x: L.world.start.x, z: L.world.start.z, y: L.ground(L.world.start.x, L.world.start.z), yaw: 0.35, relief: null };
  }
  const spot = flatSpot();

  // ---- skeletons (for Mahoraga and the player: bones found by name in the scene's skinned meshes)
  const SEM = { Hips: /(^|:|_)Hips$/, Head: /(^|:|_)Head$/, LHand: /^(L|LeftHand|mixamorig:?LeftHand)$|^LHand$|LeftHand$/, RHand: /^RHand$|RightHand$/, LFoot: /^LFoot$|LeftFoot$/, RFoot: /^RFoot$|RightFoot$/, LToe: /^LToe$|LeftToeBase$/, RToe: /^RToe$|RightToeBase$/, LFore: /^LFore$|LeftForeArm$/, RFore: /^RFore$|RightForeArm$/, Chest: /^Chest$|Spine2$/ };
  function rigsNear(p) {
    const found = [];
    L.scene.traverse((o) => { if (o.isSkinnedMesh && o.skeleton && o.visible !== false) found.push(o); });
    const rigs = found.map((m) => { const b = {}; for (const bone of m.skeleton.bones) for (const [k, re] of Object.entries(SEM)) if (!b[k] && re.test(bone.name)) b[k] = bone; return { m, b }; }).filter((r) => r.b.LFoot && r.b.RFoot && r.b.Hips);
    let best = null, bd = Infinity;
    for (const r of rigs) { const h = r.b.Hips.getWorldPosition(V()), d = Math.hypot(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; best = r; } }
    return best;
  }

  // ---- the King
  const K = L.kings.first, kb = () => { let b = null; L.scene.traverse((o) => { if (!b && o.userData?.body?.cut && o.userData.body.at) b = o.userData.body; }); return b; };
  const BONES = ['Hips', 'Chest', 'Head', 'LHand', 'RHand', 'LFore', 'RFore', 'LFoot', 'RFoot', 'LToe', 'RToe'];
  const tmp = V();
  // King's frame: x to his left (right() is (-cos, 0, sin)), z forward
  const fwdOf = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw)), rightOf = (yaw) => V(-Math.cos(yaw), 0, Math.sin(yaw));

  const A = { spot, clip: null, t: 0, n: 0, rows: [], regen: [], cutsMade: [] };
  let body = null;
  function ensureBody() {
    if (body) return body;
    body = kb();
    if (body && !body.__wrapped) {
      const orig = body.cut.bind(body); body.cut = (...a) => { const k = orig(...a); A.cutsMade.push(k); return k; };
      // (clearCuts drops the cuts without zeroing them: mark ours gone too)
      const oc = body.clearCuts.bind(body); body.clearCuts = () => { oc(); for (const k of A.cutsMade) k.depth = 0; A.cleared = (A.cleared ?? 0) + 1; };
      body.__wrapped = true;
    }
    return body;
  }
  function placeTarget(x, z) { L.walker.place(x, z, Math.atan2(K.entity.pos.x - x, K.entity.pos.z - z)); }
  function stalk(orbit) {
    let a = K.test.act;
    if (!a || a.kind !== 'stalk') { K.test.begin({ move: 'stalk' }); a = K.test.act; }
    if (a && a.kind === 'stalk') { a.dur = 1e9; a.orbit = orbit; }
  }
  function combo(chain) { K.test.begin({ move: 'combo' }); const a = K.test.act; if (a && a.kind === 'combo') { a.chain = chain.slice(); a.i = 0; a.sub = null; } }
  const P0 = () => V(spot.x, spot.y, spot.z);
  // each clip: dur (s), mood, setup(c), drive(c, t); c = { yaw0, f (fwd), r (right), at(fw, rt) }
  const at = (c, fw, rt = 0) => { const p = P0().addScaledVector(c.f, fw).addScaledVector(c.r, rt); return p; };
  const carrot = (c, dir, d) => { const p = K.entity.pos; placeTarget(p.x + dir.x * d, p.z + dir.z * d); };
  const TIM = { jab: 0.56, cross: 0.66, hook: 0.7, piston: 0.8, upper: 0.82, kick: 0.9, axe: 1.15, hammer: 0.98, pin: 1.85, guardBreak: 1.25 };
  const melee = (m) => ({ dur: 0.4 + TIM[m] + 1.5, mood: 0.95, setup: (c) => { const p = at(c, 2.6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; combo([m]); } }, move: m });
  const CLIPS = {
    'idle-contempt': { dur: 4, mood: 0, setup: (c) => { const p = at(c, 9); placeTarget(p.x, p.z); } },
    'idle-fight': { dur: 4, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); } },
    walk: { dur: 6, mood: 0, setup: (c) => { const p = at(c, 22); placeTarget(p.x, p.z); }, drive: () => stalk(0), track: true },
    'walk-fight': { dur: 5.5, mood: 0.95, setup: (c) => { const p = at(c, 8); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t < 3) carrot(c, c.f, 8); stalk(0); }, track: true },
    run: { dur: 6.5, mood: 0.95, setup: (c) => { const p = at(c, 20); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t < 3.2) carrot(c, c.f, 20); stalk(0); }, track: true },
    'turn90-run': { dur: 5, mood: 0.95, setup: (c) => { const p = at(c, 20); placeTarget(p.x, p.z); }, drive: (c, t) => { carrot(c, t < 2 ? c.f : c.r, 20); stalk(0); }, track: true },
    'turn180-run': { dur: 5, mood: 0.95, setup: (c) => { const p = at(c, 20); placeTarget(p.x, p.z); }, drive: (c, t) => { carrot(c, t < 2 ? c.f : c.f.clone().negate(), 20); stalk(0); }, track: true },
    'turn90-place': { dur: 4, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.moved) { c.moved = 1; const p = at(c, 0, 2.6); placeTarget(p.x, p.z); } if (t >= 2 && !c.go) { c.go = 1; combo(['jab']); } } },
    'turn180-place': { dur: 4, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.moved) { c.moved = 1; const p = at(c, -2.6); placeTarget(p.x, p.z); } if (t >= 2 && !c.go) { c.go = 1; combo(['jab']); } } },
    orbit: { dur: 5, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: () => stalk(1), track: true },
    'orbit-contempt': { dur: 5, mood: 0, setup: (c) => { const p = at(c, 9); placeTarget(p.x, p.z); }, drive: () => stalk(1), track: true },
    'approach-combo': { dur: 5, mood: 0.95, setup: (c) => { const p = at(c, 14); placeTarget(p.x, p.z); }, drive: (c, t) => { const d = K.entity.pos.distanceTo(L.walker.feet); if (!c.go && d < 5) { c.go = 1; combo(['jab', 'cross', 'hook']); } else if (!c.go) stalk(0); }, track: true },
    jab: melee('jab'), cross: melee('cross'), hook: melee('hook'), piston: melee('piston'), upper: melee('upper'), kick: melee('kick'), axe: melee('axe'), hammer: melee('hammer'), pin: melee('pin'), guardBreak: melee('guardBreak'),
    'combo-chain': { dur: 5.5, mood: 0.95, setup: (c) => { const p = at(c, 2.6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; combo(['jab', 'cross', 'hook', 'kick', 'hammer']); } } },
    rush: { dur: 4, mood: 0.95, setup: (c) => { const p = at(c, 12); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'rush', then: 'combo' }); } }, track: true },
    blink: { dur: 3, mood: 0.95, setup: (c) => { const p = at(c, 6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'blink' }); } }, track: true },
    'evade-step': { dur: 2.5, mood: 0.95, setup: (c) => { const p = at(c, 6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'evade', dir: c.r.clone(), style: 'step' }); } }, track: true },
    'evade-leap': { dur: 2.5, mood: 0.95, setup: (c) => { const p = at(c, 6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'evade', dir: c.r.clone(), style: 'leap' }); } }, track: true },
    flick: { dur: 2.5, mood: 0.6, setup: (c) => { const p = at(c, 9); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'rend', count: 1 }); } } },
    great: { dur: 3, mood: 0.95, setup: (c) => { const p = at(c, 8); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'great' }); } } },
    sunder: { dur: 3, mood: 0.95, setup: (c) => { const p = at(c, 4); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'sunder' }); } } },
    fault: { dur: 3.5, mood: 0.95, setup: (c) => { const p = at(c, 8); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.4 && !c.go) { c.go = 1; K.test.begin({ move: 'fault' }); } } },
    heal: { dur: 4.5, mood: 0.6, setup: (c) => { const p = at(c, 9); placeTarget(p.x, p.z); K.life = 0.75; }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.test.begin({ move: 'heal', dur: 2.5 }); } } },
    stagger: { dur: 3, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.test.take({ kind: 'impact', amount: 260, dir: c.f.clone().negate(), from: L.summoner }); } } },
    knock: { dur: 3.5, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.test.take({ kind: 'blast', amount: 800, dir: c.f.clone().negate(), push: 8, from: L.summoner }); } } },
    broken: { dur: 5.5, mood: 0.95, setup: (c) => { const p = at(c, 3.2); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.test.breakNow(); } } },
    ascend: { dur: 4, mood: 0.95, setup: (c) => { const p = at(c, 6); placeTarget(p.x, p.z); }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.life = 0.65; } } },
    defeat: { dur: 8, mood: 0.9, life: 0.05, setup: (c) => { const p = at(c, 6); placeTarget(p.x, p.z); K.test.set({ phase: 2 }); }, drive: (c, t) => { if (t >= 0.5 && !c.go) { c.go = 1; K.entity.takes?.({ kind: 'blast', amount: 9999, at: K.entity.pos.clone(), dir: c.f.clone().negate(), from: L.summoner }); } } },
    entrance: { dur: 12, entrance: true },
  };
  A.clips = Object.keys(CLIPS);

  // ---- cameras: rigid dolly (no smoothing) at a fixed angle to his facing at the clip's start
  function camFor(c, which) {
    // (tracking: whoever the clip is of; the heights over the ground where each stands, never under the grass)
    const p = c.trackRoot ? (c.ent ? c.ent() : K.entity.pos) : c.p0, y0 = c.trackRoot ? L.ground(p.x, p.z) : c.p0.y;
    const S = c.scale ?? 1, up = (e, h) => Math.max(L.ground(e.x, e.z), y0) + h;
    if (which === 'side') { const e = p.clone().addScaledVector(c.r, -5.2 * S); return [[e.x, up(e, 1.6 * S), e.z], [p.x, y0 + 1.25 * S, p.z]]; }
    const d = c.f.clone().multiplyScalar(Math.cos(0.75)).addScaledVector(c.r, -Math.sin(0.75)); const e = p.clone().addScaledVector(d, 6.4 * S);
    return [[e.x, up(e, 1.8 * S), e.z], [p.x, y0 + 1.25 * S, p.z]];
  }
  function sampleKing(c) {
    const a = K.test.act, row = { t: +c.t.toFixed(4), act: a ? a.kind : null, anim: a ? (a.kind === 'combo' ? (a.sub?.kind ?? null) : (a.anim ?? null)) : null, at: a ? +(a.kind === 'combo' ? (a.sub?.t ?? 0) : a.t).toFixed(4) : null, seq: K.seq, root: [K.entity.pos.x, K.entity.pos.y, K.entity.pos.z], fig: K.figure ? [K.figure.position.x, K.figure.position.y, K.figure.position.z] : null, yaw: K.figure ? K.figure.rotation.y : 0, mood: K.mood, life: K.life };
    row.g = L.ground(K.entity.pos.x, K.entity.pos.z);
    const b = {};
    for (const n of BONES) { const v = K.limb(n, tmp); if (v) { b[n] = [v.x, v.y, v.z, L.ground(v.x, v.z)]; } }
    row.b = b;
    return row;
  }
  function sampleRig(c, rig, ent) {
    const row = { t: +c.t.toFixed(4), root: [ent.x, ent.y, ent.z], yaw: c.yawOf ? c.yawOf() : 0, g: L.ground(ent.x, ent.z), b: {} };
    for (const n of BONES) { const bone = rig?.b[n]; if (!bone) continue; const v = bone.getWorldPosition(tmp); row.b[n] = [v.x, v.y, v.z, L.ground(v.x, v.z)]; }
    if (c.extra) Object.assign(row, c.extra());
    return row;
  }

  // ---- Orvane clips
  A.setupKing = (name) => {
    const C = CLIPS[name];
    L.summoner.takes = () => {}; // (whoever plays is a target only: no felling, no hit-stop on them)
    K.clear(); L.step(DT, 2);
    const yaw0 = spot.yaw;
    const c = { name, C, t: 0, yaw0, f: fwdOf(yaw0), r: rightOf(yaw0), trackRoot: Boolean(C.track) };
    if (C.entrance) {
      placeTarget(spot.x - Math.sin(yaw0) * 16, spot.z - Math.cos(yaw0) * 16);
      L.walker.place(spot.x - Math.sin(yaw0) * 16, spot.z - Math.cos(yaw0) * 16, yaw0);
      K.summon(L.walker.feet, yaw0);
      c.p0 = K.entity.pos.clone(); const y = Math.atan2(L.walker.feet.x - c.p0.x, L.walker.feet.z - c.p0.z); c.f = fwdOf(y); c.r = rightOf(y);
    } else {
      L.walker.place(spot.x - Math.sin(yaw0) * 9, spot.z - Math.cos(yaw0) * 9, yaw0);
      K.summon(L.walker.feet, yaw0, { skip: true, mood: C.mood ?? 0, life: C.life ?? 1 });
      K.passive = true;
      K.show(P0(), yaw0);
      C.setup?.(c);
      // (settle: springs and feet at rest before the clip starts)
      L.skipDraw = true; for (let i = 0; i < HZ * 0.8; i++) L.step(DT); L.skipDraw = false;
      if (!C.track) K.show(P0(), yaw0); // (back on the spot if the settle moved him)
      C.setup?.(c);
      c.p0 = K.entity.pos.clone();
    }
    ensureBody();
    A.clip = c; A.rows = []; A.n = 0;
    return { steps: Math.round(C.dur * HZ), spot, p0: [c.p0.x, c.p0.y, c.p0.z] };
  };
  A.advanceKing = (cams) => {
    const c = A.clip;
    L.skipDraw = true;
    c.C.drive?.(c, c.t);
    L.step(DT);
    c.t += DT; A.n++;
    A.rows.push(sampleKing(c));
    return shoot(c, cams);
  };
  function shoot(c, cams) {
    // cams: [] (no picture this step) or ['side'] or ['side','tq']; returns nothing: node takes the screenshot after each set
    L.skipDraw = false;
    A.pending = cams.slice();
    return A.pending.length;
  }
  A.view = (which) => {
    const c = A.clip, [e, t] = camFor(c, which);
    L.view(e, t); L.step(1e-6, 1); // (a re-render: never step(0), which leaves NaN in his pose in this build)
    const r = A.rows[A.rows.length - 1] ?? {};
    tag.textContent = `${c.name}  ${which}  f${String(A.n).padStart(4, '0')}  t=${c.t.toFixed(3)}s  ${r.act ?? '-'}${r.anim ? ':' + r.anim : ''}${r.seq ? ' [' + r.seq + ']' : ''}`;
  };
  A.endClip = () => { L.view(null); L.skipDraw = false; return A.rows; };

  // ---- regeneration: hurt hard (gashes), then the Mending; then time wound back; then the reset (R)
  A.setupRegen = () => {
    L.summoner.takes = () => {};
    K.clear(); L.step(DT, 2);
    const yaw0 = spot.yaw;
    L.walker.place(spot.x - Math.sin(yaw0) * 9, spot.z - Math.cos(yaw0) * 9, yaw0);
    K.summon(L.walker.feet, yaw0, { skip: true, mood: 0.6 });
    K.passive = true; K.show(P0(), yaw0);
    const c = { name: 'regen', C: { dur: 28 }, t: 0, yaw0, f: fwdOf(yaw0), r: rightOf(yaw0), p0: P0(), trackRoot: false };
    ensureBody(); A.cutsMade.length = 0;
    A.clip = c; A.rows = []; A.n = 0; A.regen = []; A.events = [];
    return { steps: Math.round(c.C.dur * HZ) };
  };
  A.advanceRegen = (cams) => {
    const c = A.clip, t = c.t, ev = (s) => { if (!c[s]) { c[s] = 1; A.events.push({ t: +t.toFixed(3), what: s, life: K.life }); return true; } return false; };
    // 0.5, 1.3, 2.1: three heavy slashes (with the knock each brings); hold back in place after
    for (const [i, ts] of [[0, 0.5], [1, 1.3], [2, 2.1]]) if (t >= ts && ev(`slash${i}`)) K.test.take({ kind: 'slash', amount: 900, dir: c.r.clone().multiplyScalar(i % 2 ? 1 : -1), from: L.summoner });
    // his Mending, as soon as he is free to (the hurt also breaks his posture and drives him into his next phase)
    if (t >= 3.6 && t < 10.5 && !c.healing) { const k = K.test.act?.kind; if (!k || k === 'stalk') { K.test.begin({ move: 'heal', dur: 4 }); if (K.test.act?.kind === 'heal') { c.healing = 1; ev('heal'); } } }
    if (c.healing === 1 && K.test.act?.kind !== 'heal') { c.healing = 2; ev('healEnd'); }
    // a fresh gash (12.6 s), then time: called at 13.4 s (held: stops, then winds back), let go at 17.9 s; pressed and
    // let go again to move it at 18.8 s. The rewind takes his life back to before the gashes; does his body follow?
    if (t >= 12.6 && ev('slash3')) K.test.take({ kind: 'slash', amount: 500, dir: c.r.clone(), from: L.summoner });
    if (t >= 13.4 && ev('timeCall')) { L.spells.select(L.keyIndex('time')); L.spells.press(); }
    if (t >= 17.9 && ev('timeRelease')) L.spells.release();
    if (t >= 18.8 && ev('timeGoPress')) L.spells.press();
    if (t >= 18.9 && ev('timeGoRelease')) L.spells.release();
    // and at 23 s the reset (R), with the gash of 12.6 s still on him
    if (t >= 23 && ev('reset')) L.resetMeadow();
    if (t >= 24.5 && ev('resummon')) { K.summon(L.walker.feet, c.yaw0, { skip: true, mood: 0.6 }); K.passive = true; K.show(P0(), c.yaw0); }
    L.skipDraw = true;
    L.step(DT);
    c.t += DT; A.n++;
    const o = body?.own, cm = A.cutsMade.filter((k) => k.depth > 0);
    const rr = { t: +c.t.toFixed(4), life: K.life, phase: K.phase, act: K.test.act?.kind ?? null, uWound: o?.uWound.value ?? null, uHeal: o?.uHeal.value ?? null, cutsOpen: cm.length, cutDepthSum: cm.reduce((s, k) => s + k.depth, 0), cutDepthMax: cm.reduce((s, k) => Math.max(s, k.depth), 0), timePhase: L.time?.stopped ? (L.time.back > 0 ? 'back' : 'stopped') : 'running', visible: K.figure?.visible ?? null };
    A.regen.push(rr);
    A.rows.push({ t: rr.t, act: rr.act });
    return shoot(c, cams);
  };
  A.regenOut = () => ({ rows: A.regen, events: A.events });

  // ---- the player (and Mahoraga): their own rigs
  A.setupPlayer = (name) => {
    L.third = true;
    const s = spot, yaw0 = spot.yaw;
    window.__stick.x = 0; window.__stick.y = 0; Object.assign(window.__btn, { dash: false, sprint: false });
    L.walker.place(s.x, s.z, yaw0); L.walker.vel?.set?.(0, 0, 0);
    L.skipDraw = true; for (let i = 0; i < HZ; i++) L.step(DT); L.skipDraw = false;
    L.walker.yaw = yaw0;
    const c = { name, C: { dur: { 'player-run': 4.5, 'player-sprint': 4.5, 'player-turn180': 4.5, 'player-dash': 3.5, 'player-turn90': 4 }[name] }, t: 0, yaw0, f: fwdOf(yaw0), r: rightOf(yaw0), p0: L.walker.feet.clone(), trackRoot: true, scale: 0.75 };
    c.yawOf = () => L.walker.yaw;
    c.ent = () => L.walker.feet;
    c.extra = () => ({ speed: Math.hypot(L.walker.vel?.x ?? 0, L.walker.vel?.z ?? 0) });
    A.clip = c; A.rows = []; A.n = 0;
    return { steps: Math.round(c.C.dur * HZ) };
  };
  // (the stick is in their camera's frame; with a fixed free camera the walker still reads it against its own yaw, so
  // forward = their facing. The script only uses forward/back/side and dash)
  A.advancePlayer = (cams) => {
    const c = A.clip, t = c.t, n = c.name; A.playerRan = true;
    let sx = 0, sy = 0, dash = false, sprint = false;
    if (n === 'player-run') { sy = t > 0.3 && t < 3 ? 1 : 0; }
    if (n === 'player-sprint') { sy = t > 0.3 && t < 3 ? 1 : 0; sprint = sy > 0; }
    if (n === 'player-turn180') { sy = t > 0.3 && t < 2 ? 1 : t >= 2 && t < 3.6 ? -1 : 0; }
    if (n === 'player-turn90') { sy = t > 0.3 && t < 1.8 ? 1 : 0; sx = t >= 1.8 && t < 3.2 ? 1 : 0; }
    if (n === 'player-dash') { sy = t > 0.3 && t < 2.6 ? 1 : 0; dash = t > 1.2 && t < 1.25; }
    window.__stick.x = sx; window.__stick.y = sy; window.__btn.dash = dash; window.__btn.sprint = sprint;
    L.skipDraw = true; L.step(DT); c.t += DT; A.n++;
    if (!c.rig) c.rig = rigsNear(L.walker.feet);
    A.rows.push(sampleRig(c, c.rig, c.ent()));
    return shoot(c, cams);
  };
  let c0 = 0;
  A.setupMahoraga = async () => {
    const M = L.mahoraga; if (!M) return { steps: 0, error: 'no mahoraga' };
    await M.whenReady; // (his body is made in a worker: nothing comes of the ritual before it is ready)
    try { localStorage.removeItem('small-magic.mahoraga'); } catch { /* */ }
    M.tamed = false; L.third = true;
    L.summoner.takes = () => {};
    const s = spot, yaw0 = spot.yaw;
    L.walker.place(s.x, s.z, yaw0);
    L.skipDraw = true;
    let i = 0, tries = 0; const phase0 = M.wild.phase;
    for (; i < 60 * 60 && M.wild.phase !== 'fight'; i++) {
      // (pressed and held ~4.5 s; pressed again if nothing came of it)
      if (i % 600 === 0 && (i === 0 || M.wild.phase === phase0) && tries < 4) { tries++; L.spells.select(L.keyIndex('mahoraga')); L.spells.press(); c0 = i; }
      if (i - c0 === 270) L.spells.release();
      L.step(1 / 60);
    }
    for (let j = 0; j < 60; j++) L.step(1 / 60);
    L.skipDraw = false;
    const e = M.wild.entity, c = { name: 'mahoraga-fight', C: { dur: 10 }, t: 0, yaw0, f: fwdOf(yaw0), r: rightOf(yaw0), p0: e.pos.clone(), trackRoot: true, scale: 2.1 };
    c.ent = () => e.pos;
    c.yawOf = () => { const d = M.wild.debug; return Number(d?.yaw ?? 0); };
    c.extra = () => { const a = M.wild.debug?.act; return { act: a && a !== '-' ? a.split(' ')[0] : null, vel: Number(M.wild.debug?.vel ?? 0) }; };
    // the side camera at right angles to the line between them
    const to = V(L.walker.feet.x - e.pos.x, 0, L.walker.feet.z - e.pos.z).normalize(); c.f = to; c.r = V(-to.z, 0, to.x);
    A.clip = c; A.rows = []; A.n = 0;
    return { steps: Math.round(c.C.dur * HZ), waited: i / 60, phase: M.wild.phase, phase0, tries };
  };
  A.advanceMahoraga = (cams) => {
    const c = A.clip, t = c.t, M = L.mahoraga, e = M.wild.entity, f = L.walker.feet;
    // whoever plays: keeps 9-14 m off him, circling one way then the other, so that he walks, runs, turns and strikes
    const dx = f.x - e.pos.x, dz = f.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    L.walker.yaw = Math.atan2(-dx, -dz); // (facing him)
    window.__stick.y = d < 9 ? -1 : d > 14 ? 1 : 0; window.__stick.x = t < 5 ? 1 : -1;
    L.skipDraw = true; L.step(DT); c.t += DT; A.n++;
    if (!c.rig || (A.n % 60 === 0)) c.rig = rigsNear(e.pos);
    A.rows.push(sampleRig(c, c.rig, e.pos));
    return shoot(c, cams);
  };
  window.__A = A;
  hideHud();
  return { spot, clips: A.clips };
}

// ------------------------------------------------------------------------------------------------ metrics
const MOVE_HIT = { jab: [0.3], cross: [0.36], hook: [0.38], piston: [0.32, 0.43, 0.54], upper: [0.46], kick: [0.5], axe: [0.78], hammer: [0.6], pin: [0.72, 0.9, 1.08], guardBreak: [0.8], flick: [0.2], great: [0.56], sunder: [0.55], fault: [0.52], blink: [0.42] };
const wrapA = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const r2 = (v, k = 2) => (v == null || !Number.isFinite(v) ? null : +v.toFixed(k));
function localOf(row, p) {
  // a point in his own frame (x left, y up from the ground under his root, z forward)
  const dx = p[0] - row.root[0], dz = p[2] - row.root[2], s = Math.sin(row.yaw), c = Math.cos(row.yaw);
  return [dx * -c + dz * s, p[1] - row.g, dx * s + dz * c];
}
function analyse(rows, { restFoot = null, restToe = null, name = '', kind = 'king' } = {}) {
  const n = rows.length; if (n < 3) return {};
  const dt = 1 / HZ, out = { frames: n, secs: r2(n / HZ) };
  // ---- root: speed, acceleration, jerk (horizontal)
  const vx = [], vz = [];
  for (let i = 0; i < n; i++) { const a = rows[Math.max(0, i - 1)].root, b = rows[Math.min(n - 1, i + 1)].root, span = (Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * dt; vx.push((b[0] - a[0]) / span); vz.push((b[2] - a[2]) / span); }
  const speed = vx.map((v, i) => Math.hypot(v, vz[i]));
  const acc = []; for (let i = 1; i < n - 1; i++) acc.push(Math.hypot(vx[i + 1] - vx[i - 1], vz[i + 1] - vz[i - 1]) / (2 * dt));
  // (smoothed over 5 steps so that the numbers are of the motion, not of a single step's rounding)
  const sm = (a, k = 2) => a.map((_, i) => { let s = 0, c = 0; for (let j = i - k; j <= i + k; j++) if (j >= 0 && j < a.length) { s += a[j]; c++; } return s / c; });
  const accS = sm(acc);
  out.speedMax = r2(Math.max(...speed)); out.speedMean = r2(speed.reduce((s, v) => s + v, 0) / n);
  out.rootAccMax = r2(Math.max(...accS)); out.rootAccMaxAt = accS.indexOf(Math.max(...accS)) + 1;
  const jerk = []; for (let i = 1; i < accS.length; i++) jerk.push(Math.abs(accS[i] - accS[i - 1]) / dt);
  out.rootJerkMax = r2(Math.max(...sm(jerk)), 0);
  // ---- yaw
  const yaw = [rows[0].yaw]; for (let i = 1; i < n; i++) yaw.push(yaw[i - 1] + wrapA(rows[i].yaw - rows[i - 1].yaw));
  const yr = []; for (let i = 1; i < n; i++) yr.push((yaw[i] - yaw[i - 1]) / dt * 57.2958);
  const yrS = sm(yr, 1), ya = []; for (let i = 1; i < yrS.length; i++) ya.push((yrS[i] - yrS[i - 1]) / dt);
  const absMax = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  out.yawTotalDeg = r2((yaw[n - 1] - yaw[0]) * 57.2958, 0); out.yawRateMax = r2(absMax(yrS), 0); out.yawRateMaxAt = yrS.findIndex((v) => Math.abs(v) === absMax(yrS)) + 1;
  out.yawAccMax = r2(absMax(sm(ya, 1)), 0);
  // facing vs travel: how far his facing is off his direction of travel while moving (strafe honesty)
  const off = []; for (let i = 0; i < n; i++) if (speed[i] > 1) { off.push(Math.abs(wrapA(Math.atan2(vx[i], vz[i]) - rows[i].yaw)) * 57.2958); }
  out.facingOffTravelMeanDeg = off.length ? r2(off.reduce((s, v) => s + v, 0) / off.length, 0) : null;
  // ---- feet
  const feet = {};
  const hasB = (b) => rows.every((r) => r.b && r.b[b]);
  for (const [F, Toe] of [['LFoot', 'LToe'], ['RFoot', 'RToe']]) {
    if (!hasB(F)) continue;
    const h = rows.map((r) => r.b[F][1] - r.b[F][3]);
    const rest = restFoot ?? [...h].sort((a, b) => a - b)[Math.floor(n * 0.03)];
    const ht = hasB(Toe) ? rows.map((r) => r.b[Toe][1] - r.b[Toe][3]) : null;
    const restT = restToe ?? (ht ? [...ht].sort((a, b) => a - b)[Math.floor(n * 0.03)] : 0);
    const contact = h.map((v) => v - rest < 0.035);
    let slide = 0, contactT = 0, maxSlideV = 0, slideFrames = 0; const stances = []; let cur = null;
    for (let i = 1; i < n; i++) {
      if (contact[i] && contact[i - 1]) {
        const a = rows[i - 1].b[F], b = rows[i].b[F], d = Math.hypot(b[0] - a[0], b[2] - a[2]);
        slide += d; contactT += dt; maxSlideV = Math.max(maxSlideV, d / dt); if (d / dt > 0.15) slideFrames++;
        if (!cur) cur = { from: i - 1, slide: 0 }; cur.slide += d;
      } else if (cur) { cur.to = i - 1; stances.push(cur); cur = null; }
    }
    if (cur) { cur.to = n - 1; stances.push(cur); }
    const downs = []; for (let i = 1; i < n; i++) if (contact[i] && !contact[i - 1]) { let air = 0; for (let j = i - 1; j >= 0 && !contact[j]; j--) air++; if (air >= HZ * 0.04) downs.push(i); }
    const strides = []; for (let i = 1; i < downs.length; i++) { const a = rows[downs[i - 1]].b[F], b = rows[downs[i]].b[F]; strides.push(Math.hypot(b[0] - a[0], b[2] - a[2])); }
    // penetration (below rest while in contact) and the toe through the ground
    let pen = 0, toePen = 0; for (let i = 0; i < n; i++) { if (contact[i]) pen = Math.min(pen, h[i] - rest); if (ht) toePen = Math.min(toePen, ht[i] - restT); }
    const worst = stances.sort((a, b) => b.slide - a.slide)[0];
    feet[F] = { restHeight: r2(rest, 3), slideCm: r2(slide * 100, 1), contactSecs: r2(contactT), slideCmPerContactSec: r2(contactT ? slide * 100 / contactT : 0, 1), slideSpeedMax: r2(maxSlideV), slidingFrames: slideFrames, stances: stances.length, worstStance: worst ? { from: worst.from, to: worst.to, slideCm: r2(worst.slide * 100, 1) } : null, touchdowns: downs.length, touchdownFrames: downs, strideMean: strides.length ? r2(strides.reduce((s, v) => s + v, 0) / strides.length) : null, penetrationCm: r2(pen * 100, 1), toeBelowRestCm: r2(toePen * 100, 1), contact };
  }
  // cadence while moving (both feet), vs ground speed
  const moving = speed.map((v) => v > 0.6), movT = moving.filter(Boolean).length * dt;
  const downsMoving = Object.values(feet).reduce((s, f) => s + f.touchdownFrames.filter((i) => moving[i]).length, 0);
  out.movingSecs = r2(movT);
  if (movT > 0.4) {
    const sp = speed.filter((_, i) => moving[i]); out.movingSpeedMean = r2(sp.reduce((s, v) => s + v, 0) / sp.length);
    out.cadenceStepsPerSec = r2(downsMoving / movT); out.stepLengthImplied = out.cadenceStepsPerSec ? r2(out.movingSpeedMean / out.cadenceStepsPerSec) : null;
    // foot slide while moving, relative to the ground covered
    let sl = 0, dist = 0; for (let i = 1; i < n; i++) { if (!moving[i]) continue; dist += speed[i] * dt; for (const f of Object.values(feet)) if (f.contact[i] && f.contact[i - 1]) { const F = f === feet.LFoot ? 'LFoot' : 'RFoot', a = rows[i - 1].b[F], b = rows[i].b[F]; sl += Math.hypot(b[0] - a[0], b[2] - a[2]); } }
    out.movingSlidePerMetre = r2(dist ? sl / dist : 0, 3); out.movingDistance = r2(dist);
  }
  // floating: root on the ground, but neither foot within 3.5 cm of its rest height
  if (feet.LFoot && feet.RFoot) {
    let fl = 0, flMax = 0;
    for (let i = 0; i < n; i++) {
      const lifted = rows[i].fig ? rows[i].fig[1] - rows[i].g > 0.05 : false; if (lifted) continue;
      const hl = rows[i].b.LFoot[1] - rows[i].b.LFoot[3] - feet.LFoot.restHeight, hr = rows[i].b.RFoot[1] - rows[i].b.RFoot[3] - feet.RFoot.restHeight, m = Math.min(hl, hr);
      if (m > 0.035) { fl++; flMax = Math.max(flMax, m); }
    }
    out.floatingFrames = fl; out.floatingMaxCm = r2(flMax * 100, 1);
  }
  for (const f of Object.values(feet)) delete f.contact;
  out.feet = feet;
  // ---- pose discontinuities: joint speed in his own frame, step to step
  const pops = []; const jointMax = {};
  for (const J of Object.keys(rows[0].b ?? {})) {
    let m = 0, at = 0;
    for (let i = 1; i < n; i++) {
      if (!rows[i].b[J] || !rows[i - 1].b[J]) continue;
      const a = localOf(rows[i - 1], rows[i - 1].b[J]), b = localOf(rows[i], rows[i].b[J]), v = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / dt;
      if (v > m) { m = v; at = i; }
      // a jump: this step's movement > 4x the larger of its neighbours' and > 6 cm, or > 14 m/s
      if (i > 1 && i < n - 1) {
        const a0 = localOf(rows[i - 2], rows[i - 2].b[J]), c0 = localOf(rows[i + 1], rows[i + 1].b[J]);
        const dPrev = Math.hypot(a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]), dNext = Math.hypot(c0[0] - b[0], c0[1] - b[1], c0[2] - b[2]), d = v * dt;
        if ((d > 0.06 && d > 4 * Math.max(dPrev, dNext, 0.005)) || v > 14) pops.push({ joint: J, frame: i, cm: r2(d * 100, 1), mps: r2(v, 1), prevCm: r2(dPrev * 100, 1), nextCm: r2(dNext * 100, 1) });
      }
    }
    jointMax[J] = { mps: r2(m, 1), frame: at };
  }
  out.jointSpeedMax = jointMax;
  out.pops = pops.sort((a, b) => b.cm - a.cm).slice(0, 12);
  // ---- moves: per anim, the striking hand's path, anticipation, the hit, and the settle after
  const moves = [];
  for (let i = 0; i < n; i++) {
    const an = rows[i].anim; if (!an || (i > 0 && rows[i - 1].anim === an && rows[i - 1].at <= rows[i].at)) continue;
    let j = i; while (j + 1 < n && rows[j + 1].anim === an && rows[j + 1].at >= rows[j].at) j++;
    const seg = { anim: an, from: i, to: j, secs: r2((j - i + 1) * dt) };
    const hits = MOVE_HIT[an];
    if (hits && rows[0].b?.LHand) {
      // the striking limb: the hand (or foot, for kicks) whose local reach forward grows the most
      const limbs = an === 'kick' || an === 'axe' ? ['RFoot', 'LFoot'] : ['LHand', 'RHand'];
      let best = null;
      for (const lb of limbs) { const zs = []; for (let k = i; k <= j; k++) zs.push(localOf(rows[k], rows[k].b[lb])); const gain = Math.max(...zs.map((p) => p[2])) - zs[0][2] + (an === 'axe' || an === 'hammer' || an === 'guardBreak' ? Math.max(...zs.map((p) => p[1])) - zs[0][1] : 0); if (!best || gain > best.gain) best = { lb, zs, gain }; }
      const zs = best.zs, hitK = Math.min(zs.length - 1, Math.round(hits[0] * HZ));
      // the wind-up: the farthest back (or highest, for downward blows) before the hit; the strike from there to the hit
      const down = an === 'hammer' || an === 'axe' || an === 'guardBreak';
      let apex = 0; for (let k = 0; k <= hitK; k++) if (down ? zs[k][1] > zs[apex][1] : zs[k][2] < zs[apex][2]) apex = k;
      let path = 0; for (let k = apex + 1; k <= hitK; k++) path += Math.hypot(zs[k][0] - zs[k - 1][0], zs[k][1] - zs[k - 1][1], zs[k][2] - zs[k - 1][2]);
      const chord = Math.hypot(zs[hitK][0] - zs[apex][0], zs[hitK][1] - zs[apex][1], zs[hitK][2] - zs[apex][2]);
      // the deviation from the straight line, at most
      let dev = 0; const A = zs[apex], B = zs[hitK], ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
      for (let k = apex; k <= hitK; k++) { const ap = [zs[k][0] - A[0], zs[k][1] - A[1], zs[k][2] - A[2]], u = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)); dev = Math.max(dev, Math.hypot(ap[0] - ab[0] * u, ap[1] - ab[1] * u, ap[2] - ab[2] * u)); }
      // hand speeds: held (still) time in the wind-up, peak speed, and where the peak falls relative to the hit
      const sp = []; for (let k = 1; k < zs.length; k++) sp.push(Math.hypot(zs[k][0] - zs[k - 1][0], zs[k][1] - zs[k - 1][1], zs[k][2] - zs[k - 1][2]) / dt);
      let held = 0; for (let k = 1; k <= hitK; k++) if (sp[k - 1] < 0.4) held += dt;
      const peak = Math.max(...sp.slice(0, Math.min(sp.length, hitK + 12))), peakAt = sp.indexOf(peak) + 1;
      // after the hit: does the limb keep going (follow-through) or stop dead / bounce back
      const after = sp.slice(hitK, hitK + Math.round(0.1 * HZ)), atHit = sp[Math.max(0, hitK - 1)] ?? 0;
      Object.assign(seg, { limb: best.lb, hitAt: r2(hits[0]), windupApexAt: r2(apex * dt), windupSecs: r2(apex * dt), strikeSecs: r2((hitK - apex) * dt), stillInWindupSecs: r2(held), pathStraightness: r2(chord / (path || 1)), pathDevCm: r2(dev * 100, 1), strikeChordM: r2(chord), limbPeakMps: r2(peak, 1), limbPeakAt: r2(peakAt * dt), limbSpeedAtHit: r2(atHit, 1), limbSpeed100msAfter: r2(after.length ? after.reduce((s, v) => s + v, 0) / after.length : 0, 1), reachGainM: r2(best.gain) });
    }
    moves.push(seg);
  }
  out.moves = moves;
  // ---- settle after each act ends: hand wobble (reversals) and the time to come to rest, in his own frame
  const settles = [];
  for (let i = 1; i < n; i++) {
    if (!(rows[i - 1].act && rows[i - 1].act !== 'stalk' && rows[i].act !== rows[i - 1].act)) continue;
    const end = Math.min(n - 1, i + Math.round(1.2 * HZ));
    if (end - i < HZ * 0.5) continue;
    for (const hb of ['LHand', 'RHand']) {
      if (!rows[i].b?.[hb]) continue;
      const ps = []; for (let k = i; k <= end; k++) ps.push(localOf(rows[k], rows[k].b[hb]));
      const fin = ps[ps.length - 1];
      let rev = 0, prev = null, settle = 0, over = 0;
      for (let k = 1; k < ps.length; k++) {
        const v = [ps[k][0] - ps[k - 1][0], ps[k][1] - ps[k - 1][1], ps[k][2] - ps[k - 1][2]], m = Math.hypot(...v) / dt;
        if (m > 0.08) { if (prev && v[0] * prev[0] + v[1] * prev[1] + v[2] * prev[2] < 0) rev++; prev = v; }
        if (Math.hypot(ps[k][0] - fin[0], ps[k][1] - fin[1], ps[k][2] - fin[2]) > 0.01) settle = k * dt;
      }
      // overshoot: the farthest the hand goes past where it ends, along the way it was going back
      const d0 = [fin[0] - ps[0][0], fin[1] - ps[0][1], fin[2] - ps[0][2]], L0 = Math.hypot(...d0) || 1;
      for (const p of ps) { const u = ((p[0] - ps[0][0]) * d0[0] + (p[1] - ps[0][1]) * d0[1] + (p[2] - ps[0][2]) * d0[2]) / L0; over = Math.max(over, u - L0); }
      settles.push({ after: rows[i - 1].act, frame: i, hand: hb, reversals: rev, settleSecs: r2(settle), overshootCm: r2(over * 100, 1), travelCm: r2(L0 * 100, 1) });
    }
  }
  out.settles = settles;
  return out;
}

// ------------------------------------------------------------------------------------------------ film helpers
function sheet(files, outPng, title, cols = 6, tileW = 400) {
  if (!files.length) return;
  const py = `
from PIL import Image, ImageDraw
files=${JSON.stringify(files.map((f) => f.replace(/\\/g, '/')))}
cols=${cols}; tw=${tileW}
im0=Image.open(files[0]); W,H=im0.size
# crop to the middle 70% across (he is in the middle), keep the full height
cx0=int(W*0.15); cx1=int(W*0.85); th=int(tw*H/(cx1-cx0))
rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(cols*tw,rows*th+28),(16,16,16))
d=ImageDraw.Draw(sheet); d.text((8,8),${JSON.stringify(title)},fill=(255,255,255))
for i,f in enumerate(files):
  im=Image.open(f).convert('RGB')
  # keep the burned-in tag (top-left) visible: paste it over the crop
  tagim=im.crop((0,0,int(W*0.62),26))
  im=im.crop((cx0,0,cx1,H)); im.paste(tagim.crop((0,0,min(tagim.size[0],cx1-cx0),26)),(0,0))
  im=im.resize((tw,th))
  sheet.paste(im,((i%cols)*tw,(i//cols)*th+28))
sheet.save(r'${outPng.replace(/\\/g, '/')}')
`;
  execFileSync('python', ['-c', py]);
}
function mp4(pattern, fps, out, extra = []) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', pattern, ...extra, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out]);
}

async function film(page, name, steps, advance, { setupInfo = {} } = {}) {
  const dir = resolve(OUT, 'frames', name), sideDir = resolve(dir, 'side'), tqDir = resolve(dir, 'tq');
  if (FILM) { rmSync(dir, { recursive: true, force: true }); mkdirSync(sideDir, { recursive: true }); mkdirSync(tqDir, { recursive: true }); }
  const t0 = Date.now();
  let sideN = 0, tqN = 0;
  // (no film: everything simulated in one go, in the page)
  if (!FILM) { await page.evaluate(([adv, steps]) => { for (let i = 0; i < steps; i++) window.__A[adv]([]); }, [advance, steps]); }
  else for (let i = 0; i < steps; i++) {
    const cams = i % TQ_EVERY === 0 ? ['side', 'tq'] : ['side'];
    await page.evaluate(([adv, cams]) => { window.__A[adv](cams); window.__A.view('side'); }, [advance, cams]);
    await page.screenshot({ path: resolve(sideDir, `${String(sideN++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
    if (cams.includes('tq')) {
      await page.evaluate(() => window.__A.view('tq'));
      await page.screenshot({ path: resolve(tqDir, `${String(tqN++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
    }
  }
  const rows = await page.evaluate(() => window.__A.endClip());
  log(`${name}: ${steps} steps in ${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(setupInfo));
  if (FILM) {
    const F = resolve(OUT, 'films');
    mp4(resolve(sideDir, '%05d.jpg'), HZ, resolve(F, `${name}-side.mp4`), ['-r', '30']);
    mp4(resolve(sideDir, '%05d.jpg'), 30, resolve(F, `${name}-side-x4.mp4`));
    mp4(resolve(tqDir, '%05d.jpg'), 30, resolve(F, `${name}-tq.mp4`));
    const S = resolve(OUT, 'sheets');
    const pick = (dirp, k) => { const all = readdirSync(dirp).filter((f) => f.endsWith('.jpg')).sort(); const step = Math.max(1, Math.ceil(all.length / k)); return all.filter((_, i) => i % step === 0).map((f) => resolve(dirp, f)); };
    sheet(pick(sideDir, 36), resolve(S, `${name}-side.png`), `${name} - side camera, every ${Math.max(1, Math.ceil(sideN / 36))} steps of 1/120 s`);
    sheet(pick(tqDir, 24), resolve(S, `${name}-tq.png`), `${name} - three-quarter camera, every ${Math.max(1, Math.ceil(tqN / 24))} frames of 1/30 s`);
  }
  return rows;
}
function popSheet(name, frame) {
  if (!FILM) return null;
  const sideDir = resolve(OUT, 'frames', name, 'side'), files = [];
  for (let k = frame - 5; k <= frame + 4; k++) { const f = resolve(sideDir, `${String(k - 1).padStart(5, '0')}.jpg`); if (k >= 1 && existsSync(f)) files.push(f); }
  const out = resolve(OUT, 'sheets', `${name}-pop.png`);
  sheet(files, out, `${name} - around the largest pose jump (f${frame}), every 1/120 s step`, 5, 400);
  return out;
}
function eventSheet(name, from, to, label, k = 15) {
  if (!FILM) return null;
  const sideDir = resolve(OUT, 'frames', name, 'side'), files = [];
  const step = Math.max(1, Math.round((to - from) / k));
  for (let f = from; f <= to; f += step) { const p = resolve(sideDir, `${String(f - 1).padStart(5, '0')}.jpg`); if (f >= 1 && existsSync(p)) files.push(p); }
  const out = resolve(OUT, 'sheets', `${name}-${label}.png`);
  sheet(files, out, `${name} - ${label}: f${from}..f${to}, every ${step} steps of 1/120 s`, 5, 400);
  return out;
}

// ------------------------------------------------------------------------------------------------ run
const results = existsSync(resolve(OUT, 'metrics.json')) ? JSON.parse(readFileSync(resolve(OUT, 'metrics.json'), 'utf8')) : { clips: {} };
results.dist = DIST; results.seed = SEED; results.hz = HZ; results.when = new Date().toISOString(); results.size = [W, H];
const save = () => writeFileSync(resolve(OUT, 'metrics.json'), JSON.stringify(results, null, 1));
const want = (n) => !ONLY.length || ONLY.includes(n);
const KING_REST_FOOT = 0.092 * 1.37, KING_REST_TOE = 0.022 * 1.37;

if (GROUPS.includes('orvane') || GROUPS.includes('regen')) {
  const { page, errors, close } = await openPage(`?capture&nopad&nomusic&nowizard&noruin&${EXTRA_Q}`);
  try {
    const info = await page.evaluate(pageLib, HZ);
    await page.evaluate(() => window.lab.kings.whenReady);
    log('spot', JSON.stringify(info.spot));
    results.spot = info.spot;
    if (flag('probe', '')) { const [clip, steps, expr] = flag('probe').split('|'); await page.evaluate(([c]) => window.__A.setupKing(c), [clip]); for (let i = 0; i < Number(steps); i++) await page.evaluate(() => window.__A.advanceKing([])); console.log(JSON.stringify(await page.evaluate((e) => (0, eval)(e), expr), null, 1)); await close(); process.exit(0); }
    if (GROUPS.includes('orvane')) for (const name of info.clips) {
      if (!want(name)) continue;
      const s = await page.evaluate((n) => window.__A.setupKing(n), name);
      const rows = await film(page, name, s.steps, 'advanceKing', { setupInfo: s });
      writeFileSync(resolve(OUT, 'raw', `${name}.json`), JSON.stringify(rows));
      const m = analyse(rows, { restFoot: KING_REST_FOOT, restToe: KING_REST_TOE, name });
      if (m.pops?.length) m.popSheet = popSheet(name, m.pops[0].frame);
      results.clips[name] = { who: 'orvane', ...m };
      save();
    }
    if (GROUPS.includes('regen') && want('regen')) {
      const s = await page.evaluate(() => window.__A.setupRegen());
      await film(page, 'regen', s.steps, 'advanceRegen', { setupInfo: s });
      const R = await page.evaluate(() => window.__A.regenOut());
      writeFileSync(resolve(OUT, 'regen.json'), JSON.stringify(R));
      // a compact log: every 0.25 s
      results.regen = { events: R.events, every250ms: R.rows.filter((_, i) => i % 30 === 29).map((r) => ({ t: r2(r.t), life: r2(r.life, 3), uWound: r2(r.uWound, 3), uHeal: r2(r.uHeal, 2), cutsOpen: r.cutsOpen, cutDepthSum: r2(r.cutDepthSum, 3), act: r.act, time: r.timePhase, phase: r.phase })) };
      const evT = (w) => R.events.find((e) => e.what === w)?.t, fr = (t) => Math.max(1, Math.round(t * HZ));
      const heal0 = evT('heal'), heal1 = evT('healEnd') ?? (heal0 != null ? heal0 + 4 : null);
      const spans = [['hurt', 1, fr(3.2)], heal0 != null && ['mending', fr(heal0 - 0.3), fr(heal1 + 0.6)], ['rewind', fr(12.3), fr(19.6)], ['reset', fr(22.5), fr(27.5)]].filter(Boolean);
      for (const [label, a, b] of spans) eventSheet('regen', a, b, label);
      save();
    }
    if (errors.length) { results.errorsKing = errors.slice(0, 20); save(); }
  } finally { await close(); }
}
if (GROUPS.includes('player') || GROUPS.includes('mahoraga')) {
  const { page, errors, close } = await openPage(`?capture&nopad&nomusic&noruin&${EXTRA_Q}`);
  try {
    await page.evaluate(pageLib, HZ);
    if (GROUPS.includes('player')) for (const name of ['player-run', 'player-sprint', 'player-turn90', 'player-turn180', 'player-dash']) {
      if (!want(name)) continue;
      const s = await page.evaluate((n) => window.__A.setupPlayer(n), name);
      const rows = await film(page, name, s.steps, 'advancePlayer', { setupInfo: s });
      writeFileSync(resolve(OUT, 'raw', `${name}.json`), JSON.stringify(rows));
      const m = analyse(rows, { name, kind: 'rig' });
      if (m.pops?.length) m.popSheet = popSheet(name, m.pops[0].frame);
      results.clips[name] = { who: 'player', ...m };
      save();
    }
    if (GROUPS.includes('mahoraga') && want('mahoraga-fight')) {
      const s = await page.evaluate(() => window.__A.setupMahoraga());
      if (s.steps) {
        const rows = await film(page, 'mahoraga-fight', s.steps, 'advanceMahoraga', { setupInfo: s });
        writeFileSync(resolve(OUT, 'raw', 'mahoraga-fight.json'), JSON.stringify(rows));
        const m = analyse(rows, { name: 'mahoraga-fight', kind: 'rig' });
        if (m.pops?.length) m.popSheet = popSheet('mahoraga-fight', m.pops[0].frame);
        results.clips['mahoraga-fight'] = { who: 'mahoraga', ...m };
        save();
      } else log('mahoraga:', JSON.stringify(s));
    }
    if (errors.length) { results.errorsRig = errors.slice(0, 20); save(); }
  } finally { await close(); }
}

// ------------------------------------------------------------------------------------------------ METRICS.md
const md = [];
md.push(`# Animation audit metrics`, '', `Build: \`${results.dist}\`  `, `Seed ${results.seed}, sampled at ${results.hz} Hz, ${results.when}. Spot: ${JSON.stringify(results.spot)}`, '');
md.push('Units: speeds m/s, accelerations m/s², yaw deg/s and deg/s², slide cm. "Slide/m travelled" = metres of planted-foot slide per metre the root travelled while moving (0 = feet locked, 1 = feet skate as far as he goes). A foot is "planted" when its ankle is within 3.5 cm of its rest height. Frames (f) are 120 Hz steps from the clip start.', '');
md.push('## Locomotion and body', '', '| clip | who | secs | speed max | mean moving speed | cadence steps/s | implied step m | slide L cm | slide R cm | slide/m travelled | max foot slide speed | yaw rate max | yaw acc max | root acc max | facing off travel ° | floating frames (max cm) | penetration cm L/R | worst pop |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [n, c] of Object.entries(results.clips)) {
  const L = c.feet?.LFoot ?? {}, R = c.feet?.RFoot ?? {}, p = c.pops?.[0];
  md.push(`| ${n} | ${c.who} | ${c.secs} | ${c.speedMax} | ${c.movingSpeedMean ?? '-'} | ${c.cadenceStepsPerSec ?? '-'} | ${c.stepLengthImplied ?? '-'} | ${L.slideCm ?? '-'} | ${R.slideCm ?? '-'} | ${c.movingSlidePerMetre ?? '-'} | ${Math.max(L.slideSpeedMax ?? 0, R.slideSpeedMax ?? 0)} | ${c.yawRateMax} (f${c.yawRateMaxAt}) | ${c.yawAccMax} | ${c.rootAccMax} (f${c.rootAccMaxAt}) | ${c.facingOffTravelMeanDeg ?? '-'} | ${c.floatingFrames ?? '-'} (${c.floatingMaxCm ?? '-'}) | ${L.penetrationCm ?? '-'}/${R.penetrationCm ?? '-'} | ${p ? `${p.joint} ${p.cm} cm @f${p.frame}` : '-'} |`);
}
md.push('', '## Strikes', '', '| clip | anim | limb | wind-up (s) | still in wind-up (s) | strike (s) | hit at (s) | path straightness (chord/path) | max dev from line cm | limb peak m/s (at s) | limb speed at hit | mean speed 100 ms after hit | reach gain m |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [n, c] of Object.entries(results.clips)) for (const m of c.moves ?? []) if (m.limb) md.push(`| ${n} | ${m.anim} | ${m.limb} | ${m.windupSecs} | ${m.stillInWindupSecs} | ${m.strikeSecs} | ${m.hitAt} | ${m.pathStraightness} | ${m.pathDevCm} | ${m.limbPeakMps} (${m.limbPeakAt}) | ${m.limbSpeedAtHit} | ${m.limbSpeed100msAfter} | ${m.reachGainM} |`);
md.push('', '## Settle after a move ends (hands, his own frame, 1.2 s window)', '', '| clip | after | hand | frame | travel cm | overshoot cm | direction reversals | settle s |', '|---|---|---|---|---|---|---|---|');
for (const [n, c] of Object.entries(results.clips)) for (const s of c.settles ?? []) md.push(`| ${n} | ${s.after} | ${s.hand} | f${s.frame} | ${s.travelCm} | ${s.overshootCm} | ${s.reversals} | ${s.settleSecs} |`);
md.push('', '## Pose jumps (top per clip)', '', '| clip | joint | frame | jump cm | m/s | prev step cm | next step cm |', '|---|---|---|---|---|---|---|');
for (const [n, c] of Object.entries(results.clips)) for (const p of (c.pops ?? []).slice(0, 4)) md.push(`| ${n} | ${p.joint} | f${p.frame} | ${p.cm} | ${p.mps} | ${p.prevCm} | ${p.nextCm} |`);
if (results.regen) {
  md.push('', '## Regeneration: life vs the wound shown', '', 'Events: ' + results.regen.events.map((e) => `${e.what}@${e.t}s (life ${(e.life * 100).toFixed(0)}%)`).join(', '), '', '| t | life | uWound | uHeal | open cuts | sum of cut depth | act | time | phase |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of results.regen.every250ms.filter((_, i) => i % 2 === 0)) md.push(`| ${r.t} | ${(r.life * 100).toFixed(1)}% | ${r.uWound} | ${r.uHeal} | ${r.cutsOpen} | ${r.cutDepthSum} | ${r.act ?? '-'} | ${r.time} | ${r.phase} |`);
}
writeFileSync(resolve(OUT, 'METRICS.md'), md.join('\n'));
if (FILM && !args.includes('--keep-frames')) { /* frames are kept: the sheets and pop sheets are made from them; delete OUT/frames by hand if space matters */ }
log('done:', resolve(OUT, 'METRICS.md'));

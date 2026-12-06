// The whole game measured, in real time, in the built page: how long frames take (average, 1% lows, spikes), what of
// that is the processor's and what the card's, what is drawn, what the physics has to do, and what is kept in memory.
//   node tools/bench.mjs [--dist dist] [--size 1920x1080] [--scenes peaceful,summon,...] [--query ""] [--out file.json]
//                        [--profile] [--top 25] [--serial] [--free]
// Each scene is played in a page freshly loaded, with the same seed of chance, so that one build can be put beside
// another. Frames come at the screen's rate (60 a second, headless), as
// a player's do: so what a frame has to spare is in `cpu` and `gpu50`. --serial lifts that, and waits for the card after
// each frame: frames are then as long as the two together, and say how much room there is. The picture is held at full size (?sharp=1, so that
// a faster frame is not a smaller picture) unless --free. --profile says where the processor's time went.
// CHROME names the browser to use.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const has = (name) => args.includes(`--${name}`);
const root = resolve(here, flag('dist', 'dist'));
const [width, height] = flag('size', '1920x1080').split('x').map(Number);
const SCENES = ['peaceful', 'summon', 'combat', 'mirror', 'destroy', 'atomic', 'overlap', 'resummon', 'restore'];
const scenes = flag('scenes', SCENES.join(',')).split(',');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu', '--js-flags=--expose-gc', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', ...(has('serial') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });

// in the page: what wraps the game's own parts and writes down every frame
const instrument = () => {
  const L = window.lab, R = L.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const B = (window.__bench = { on: false, frames: [], parts: new Map(), gpu: [], sent: 0, uploads: 0, programs0: 0, marks: [] });
  R.info.autoReset = false;
  // (the processor's time by part; what a part spends inside another is counted as that other's)
  const stack = [];
  const wrap = (o, k, name) => {
    if (!o || typeof o[k] !== 'function') return;
    const f = o[k];
    o[k] = function (...a) {
      if (!B.on) return f.apply(this, a);
      const t = performance.now(); stack.push(0);
      try { return f.apply(this, a); } finally {
        const d = performance.now() - t, inner = stack.pop();
        if (stack.length) stack[stack.length - 1] += d;
        B.parts.set(name, (B.parts.get(name) ?? 0) + d - inner);
        if (B.now) B.now[name] = (B.now[name] ?? 0) + d - inner;
      }
    };
  };
  wrap(L.walker, 'update', 'walker'); wrap(L.world, 'update', 'world'); wrap(L.entities, 'update', 'entities'); wrap(L.time, 'before', 'time'); wrap(L.time, 'after', 'time');
  wrap(L.ruin, 'update', 'ruin'); wrap(L.ruin?.world, 'update', 'physics'); wrap(L.mahoraga, 'update', 'mahoraga'); wrap(L.spells, 'update', 'spells'); wrap(L.fire, 'step', 'fire'); wrap(L.fx, 'update', 'fx');
  wrap(L.sound, 'update', 'sound'); wrap(L.sound, 'cue', 'cue'); wrap(L.post, 'render', 'render'); wrap(L.ruin, 'ray', 'ruin.ray'); wrap(L.ruin, 'touches', 'ruin.touches'); wrap(L.ruin, 'blast', 'ruin.blast'); wrap(L.ruin, 'hollow', 'ruin.hollow'); wrap(L.ruin, 'heave', 'ruin.heave'); wrap(L.ruin, 'block', 'ruin.block'); wrap(L.world, 'dig', 'world.dig'); wrap(L.world, 'ground', 'world.ground');
  wrap(R.shadowMap, 'render', 'shadows');
  // what is sent to the card
  for (const k of ['bufferSubData', 'bufferData', 'texSubImage2D', 'texImage2D']) { const f = gl[k].bind(gl); gl[k] = (...a) => { if (B.on) { B.uploads++; const d = a.find((x) => ArrayBuffer.isView(x)); B.sent += d ? (k.startsWith('buffer') && a[4] ? a[4] * (d.BYTES_PER_ELEMENT ?? 1) : d.byteLength) : 0; } return f(...a); }; }
  { const f = gl.linkProgram.bind(gl); gl.linkProgram = (...a) => { if (B.on) B.marks.push(['program linked', performance.now() - B.t0]); return f(...a); }; }
  // the card's time for what is drawn
  const open = []; let cur = null;
  const step0 = L.renderer.setAnimationLoop;
  void step0;
  const rnd = L.post.render;
  L.post.render = function (...a) {
    if (!B.on || cur || open.length > 8) return rnd.apply(this, a);
    if (L.sharp && !window.__sharpFixed) return rnd.apply(this, a);
    const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); cur = q;
    try { return rnd.apply(this, a); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push(q); cur = null; }
  };
  if (window.__serial) { const inner = L.post.render, px = new Uint8Array(4); L.post.render = function (...a) { const r = inner.apply(this, a); if (B.on) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return r; }; }
  let last = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();
    while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) { const q = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) B.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
    if (B.on && last) {
      const f = { t: now - B.t0, ms: now - last, calls: R.info.render.calls, tris: R.info.render.triangles, parts: B.now, sent: B.sent };
      const r = L.ruin;
      if (r) { f.phys = r.card.step; f.live = r.asleep ? 0 : r.memory.live; f.movers = r.asleep ? 0 : r.movers ?? (() => { let n = 0; const b = r.structure.bodies; for (let i = 0; i < b.length; i++) if (b[i] && !b[i].fixed) n++; return n; })(); f.rung = r.card.rung; f.share = r.card.share; f.behind = r.card.behind; }
      B.frames.push(f);
      // (and what the collector has taken back: the heap gone down since the last frame)
      const h = performance.memory.usedJSHeapSize; f.heap = h;
    }
    B.now = {}; B.sent = 0;
    R.info.reset();
    last = now;
  };
  requestAnimationFrame(tick);
  B.start = () => { B.frames = []; B.parts = new Map(); B.gpu = []; B.uploads = 0; B.marks = []; B.t0 = performance.now(); last = 0; B.on = true; };
  B.stop = () => {
    B.on = false;
    const F = B.frames.slice(2), ms = F.map((f) => f.ms).sort((a, b) => a - b), n = ms.length, q = (a, p) => a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))], mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), r2 = (v) => +(+v).toFixed(2);
    const worst = ms.slice(Math.floor(n * 0.99)), gpu = [...B.gpu].sort((a, b) => a - b), total = ms.reduce((x, y) => x + y, 0);
    const out = { frames: n, seconds: r2(total / 1000), fps: r2(1000 / mean(ms)), low1: r2(1000 / mean(worst)), p50: r2(q(ms, 0.5)), p95: r2(q(ms, 0.95)), p99: r2(q(ms, 0.99)), max: r2(ms[n - 1]), over16: ms.filter((v) => v > 16.7).length, over33: ms.filter((v) => v > 33.4).length, over100: ms.filter((v) => v > 100).length,
      slowTime: r2((100 * ms.filter((v) => v > 16.7).reduce((x, y) => x + y, 0)) / total), gpu50: r2(q(gpu, 0.5)), gpu95: r2(q(gpu, 0.95)), gpuMax: r2(gpu[gpu.length - 1] ?? 0),
      calls: Math.round(mean(F.map((f) => f.calls))), callsMax: Math.max(...F.map((f) => f.calls)), tris: Math.round(mean(F.map((f) => f.tris)) / 1000), trisMax: Math.round(Math.max(...F.map((f) => f.tris)) / 1000),
      sentMB: r2(mean(F.map((f) => f.sent)) / 1048576), physStep: r2(mean(F.map((f) => f.phys ?? 0))), physMax: r2(Math.max(...F.map((f) => f.phys ?? 0))), live: Math.round(mean(F.map((f) => f.live ?? 0))), liveMax: Math.max(...F.map((f) => f.live ?? 0)), movers: Math.round(mean(F.map((f) => f.movers ?? 0))), moversMax: Math.max(...F.map((f) => f.movers ?? 0)), rungMax: Math.max(...F.map((f) => f.rung ?? 0)), behindMax: r2(Math.max(...F.map((f) => f.behind ?? 0))) };
    let gcN = 0, alloc = 0; for (let i = 1; i < F.length; i++) { const d = F[i].heap - F[i - 1].heap; if (d < -262144) gcN++; else if (d > 0) alloc += d; }
    out.gcs = gcN; out.allocMBs = r2(alloc / 1048576 / (total / 1000));
    const parts = {}; let cpu = 0; for (const [k, v] of B.parts) { parts[k] = r2(v / Math.max(1, n)); cpu += v; } out.cpu = r2(cpu / Math.max(1, n));
    out.parts = Object.fromEntries(Object.entries(parts).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 0.02));
    // (the worst frames, and which part took longest in each)
    out.spikes = [...F].sort((a, b) => b.ms - a.ms).slice(0, 6).map((f) => { const p = Object.entries(f.parts ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '); return `${(f.t / 1000).toFixed(1)}s ${f.ms.toFixed(0)}ms (${p})`; });
    out.linked = B.marks.length;
    return out;
  };
  B.kept = () => { window.gc?.(); window.gc?.(); const m = R.info.memory; const P = L.ruin?.world; return { heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geometries: m.geometries, textures: m.textures, programs: R.info.programs.length, objects: (() => { let n = 0; L.scene.traverse(() => n++); return n; })(), bodies: P?.bodies.length, entities: L.entities.list.length, timeEntries: L.time.entries, voices: L.sound?.voices ?? null }; };
};

// what is played in each scene; run in the page, between start and stop (S: helpers)
const helpers = () => {
  const L = window.lab, M = L.mahoraga, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), still = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 };
  const S = (window.__S = { wait, input: (o = {}) => L.setInput(() => ({ ...still, ...(typeof o === 'function' ? o() : o) })), takes0: L.summoner.takes, immortal() { L.summoner.takes = () => {}; },
    async summon() { L.spells.select(11); L.spells.press(); const t0 = performance.now(); while (performance.now() - t0 < 8000 && !['summon', 'rise', 'fight', 'ally'].includes(M.phase)) { await wait(0.05); } L.spells.release(); },
    async until(phases, s = 20) { const t0 = performance.now(); while (performance.now() - t0 < s * 1000 && !phases.includes(M.phase)) await wait(0.05); return M.phase; },
    face(p) { const f = L.walker.feet; L.walker.yaw = Math.atan2(p.x - f.x, p.z - f.z); },
    home() { const s = L.world.start; L.walker.place(s.x, s.z, s.yaw); } });
  void S;
};

const PLAY = {
  // walking about the hamlet, nothing happening
  async peaceful() {
    const S = window.__S, t0 = performance.now();
    S.input(() => ({ move: { x: 0, y: 0.6 }, look: { x: 0.004, y: 0 } }));
    __bench.start(); await S.wait(15); void t0; return __bench.stop();
  },
  // the words, the summoning, his coming
  async summon() {
    const S = window.__S; S.immortal(); S.input(); await S.wait(1);
    __bench.start(); await S.summon(); await S.until(['fight'], 25); await S.wait(0.5); return __bench.stop();
  },
  // a long fight: they run about him and throw what they have at him
  async combat(seconds) {
    const S = window.__S, L = window.lab, M = L.mahoraga; S.immortal(); S.input();
    await S.summon(); await S.until(['fight'], 25);
    // (he does not fall in it: each time he is nearly down he is as he was)
    const t0 = performance.now();
    S.input(() => { const t = (performance.now() - t0) / 1000; S.face(M.at); return { move: { x: Math.sin(t * 0.9), y: Math.sin(t * 0.37) * 0.7 }, sprint: true }; });
    __bench.start();
    const casts = [[0, 0.9], [2, 0.9], [1, 1.2], [0, 0.4], [4, 1.9], [0, 0.9], [9, 2.6]];
    { const f = M.entity.takes; M.entity.takes = (h) => f({ ...h, amount: h.amount * 0.35 }); }
    let i = 0; const acts = new Set();
    while (performance.now() - t0 < seconds * 1000) {
      const [spell, hold] = casts[i++ % casts.length];
      L.spells.select(spell); L.spells.press(); await S.wait(hold); L.spells.release(); await S.wait(1.1);
      acts.add(String(M.debug.act).split(' ')[0]);
    }
    const out = __bench.stop(); out.phase = M.phase; out.life = M.life; out.acts = [...acts].join(','); return out;
  },
  // theirs and the wild one at each other, by the hamlet
  async mirror(seconds) {
    const S = window.__S, L = window.lab, M = L.mahoraga; S.immortal(); S.input();
    M.tamed = true; M.ritual = false;
    await S.summon(); await S.until(['ally'], 25);
    M.ritual = true; await S.summon(); await S.until(['fight'], 25);
    const t0 = performance.now();
    S.input(() => { const a = M.wild.at, f = L.walker.feet; S.face(a); const d = Math.hypot(a.x - f.x, a.z - f.z); return { move: { x: 0.3, y: d > 16 ? 1 : d < 9 ? -1 : 0 } }; });
    __bench.start(); let both = 0, n = 0;
    while (performance.now() - t0 < seconds * 1000) { await S.wait(0.25); n++; if (M.wild.phase === 'fight' && M.ally.phase === 'ally') both++; }
    const out = __bench.stop(); out.bothFighting = +(both / n).toFixed(2); out.end = `${M.wild.phase} ${M.ally.phase}`; return out;
  },
  // every building blown apart, trees felled, holes dug
  async destroy() {
    const S = window.__S, L = window.lab, V = L.THREE.Vector3; S.input();
    L.walker.place(2, 34, Math.PI);
    __bench.start();
    for (const [x, z] of [[-22, 17], [-10, 30], [22.5, 20.5], [27, 42]]) {
      const p = new V(x, L.ground(x, z), z); S.face(p);
      L.world.dig(x + 2, z, 7.2, 2.7); L.ruin.blast(p.clone().setY(p.y + 2), 9, 3); L.ruin.heave(x + 2, z, 6, { power: 1 });
      L.ruin.gust(x, z, 1, 0, 14, 1); L.fire.ignite(x, z, 4, 1);
      await S.wait(2.5);
    }
    await S.wait(6);
    const out = __bench.stop(); out.fallen = L.ruin.fallen; out.broken = L.ruin.broken; return out;
  },
  // Nova Within, over and over
  async atomic() {
    const S = window.__S, L = window.lab; S.input(); L.walker.place(-12, 26, 0);
    __bench.start();
    for (let i = 0; i < 4; i++) { L.spells.select(window.__spellIndex.atomic); L.spells.press(); const t0 = performance.now(); while (L.atomic.charge < 0.99 && performance.now() - t0 < 6000) await S.wait(0.05); await S.wait(0.2); L.spells.release(); await S.wait(9); }
    const out = __bench.stop(); out.erased = L.ruin.erased; return out;
  },
  // many spells at once by the hamlet
  async overlap() {
    const S = window.__S, L = window.lab, I = window.__spellIndex; S.input(); L.walker.place(2, 36, Math.PI); L.walker.pitch = -0.02;
    __bench.start();
    const cast = async (k, hold, after) => { L.spells.select(I[k]); L.spells.press(); await S.wait(hold); L.spells.release(); await S.wait(after); };
    for (const [x, z] of [[-22, 17], [-10, 30], [22.5, 20.5]]) L.fire.ignite(x, z, 6, 1);
    for (let r = 0; r < 2; r++) {
      S.face({ x: -10, z: 30 }); await cast('tornado', 1.4, 1.2);
      S.face({ x: 22, z: 21 }); await cast('fire', 1.0, 0.4); await cast('fire', 1.0, 0.4);
      await cast('explosion', 1.9, 1.0);
      S.face({ x: -22, z: 17 }); await cast('singularity', 2.2, 1.4); await cast('wind', 0.9, 0.6); await cast('frost', 1.2, 0.5);
    }
    return __bench.stop();
  },
  // called and sent away, over and over: what is kept after each
  async resummon() {
    const S = window.__S, L = window.lab, M = L.mahoraga; S.immortal(); S.input();
    M.tamed = true; M.ritual = false; await S.wait(1);
    const kept = [__bench.kept()], speeds = [];
    const n = window.__rounds ?? 6;
    for (let i = 0; i < n; i++) {
      __bench.start(); await S.summon(); await S.until(['ally'], 25); await S.wait(1.5);
      // (and every other one is the ritual, brought down)
      if (i % 2) { M.ritual = true; await S.summon(); await S.until(['fight'], 25); await S.wait(3); M.entity.takes({ kind: 'nova', amount: 9000 }); const t0 = performance.now(); while (M.wild.phase !== 'idle' && performance.now() - t0 < 20000) await S.wait(0.1); M.ritual = false; }
      M.clear(); await S.wait(0.5); L.reset(); await S.wait(2.5);
      const b = __bench.stop(); speeds.push({ fps: b.fps, p95: b.p95, p99: b.p99, max: b.max, over33: b.over33 }); kept.push(__bench.kept());
    }
    return { speeds, kept };
  },
  // broken whole, then R: the frames of putting it back, and after
  async restore() {
    const S = window.__S, L = window.lab, V = L.THREE.Vector3; S.input(); L.walker.place(2, 34, Math.PI);
    const kept = [__bench.kept()], rounds = [];
    for (let r = 0; r < 3; r++) {
      for (const [x, z] of [[-22, 17], [-10, 30], [22.5, 20.5], [27, 42]]) { const p = new V(x, L.ground(x, z) + 2, z); L.world.dig(x + 2, z, 7.2, 2.7); L.ruin.blast(p, 9, 3); L.ruin.gust(x, z, 1, 0, 14, 1); L.ruin.heave(x + 2, z, 6, { power: 1 }); }
      await S.wait(4);
      const fallen = L.ruin.fallen;
      __bench.start(); L.reset(); await S.wait(4); const b = __bench.stop();
      rounds.push({ fallen, left: L.ruin.fallen, broken: L.ruin.broken, trees: L.ruin.treesDown, fps: b.fps, max: b.max, p99: b.p99, spikes: b.spikes.slice(0, 2) }); kept.push(__bench.kept());
    }
    return { rounds, kept };
  },
};

const results = {};
try {
  for (const scene of scenes) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(flag('dpr', 1)) });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message.slice(0, 300)));
    page.on('console', (m) => { if ((m.type() === 'error' && !/404/.test(m.text())) || /WGSL|is invalid due to|Invalid CommandBuffer|validating/i.test(m.text())) problems.push(m.text().slice(0, 300)); });
    await page.addInitScript(() => {
      // (the same chance every time)
      let s = 12345; Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      localStorage.removeItem('small-magic.mahoraga'); localStorage.setItem('small-magic.settings', JSON.stringify({ quality: 'high' }));
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/?nopad&nomusic&q=${flag('grade', 'high')}${has('free') ? '' : '&sharp=1'}&${flag('query', '')}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
    await page.evaluate(`window.__sharpFixed = ${!has('free')}; window.__serial = ${has('serial')}; (${instrument.toString()})(); (${helpers.toString()})(); window.__PLAY = { ${Object.entries(PLAY).map(([k, f]) => `${k}: ${f.toString().replace(/^async [a-z]+/, 'async function')}`).join(',\n')} }; window.__rounds = ${Number(flag('rounds', 6))};`);
    await page.evaluate(async () => {
      const L = window.lab; L.begin(); L.sound?.wake?.(); L.third = true;
      window.__spellIndex = Object.fromEntries(['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'purple', 'atomic', 'mahoraga'].map((k, i) => [k, i]));
      await L.mahoraga?.whenReady; window.__S.home();
      await new Promise((r) => setTimeout(r, 2500));
    });
    const gpu = await page.evaluate(() => { const gl = window.lab.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return { card: gl.getParameter(e.UNMASKED_RENDERER_WEBGL), size: [gl.drawingBufferWidth, gl.drawingBufferHeight], ruin: Boolean(window.lab.ruin), me: Boolean(window.lab.me) }; });
    if (!results.machine) gpu.physics = await page.evaluate(async () => { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); return a ? `${a.info.vendor} ${a.info.architecture} ${a.info.device} ${a.info.description}` : null; });
    if (!results.machine) { results.machine = gpu; console.log(JSON.stringify(gpu)); }
    const cdp = has('profile') ? await page.context().newCDPSession(page) : null;
    if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
    const r = await page.evaluate(([scene, seconds]) => window.__PLAY[scene](seconds), [scene, Number(flag('seconds', 40))]);
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n])); let total = 0;
      profile.samples.forEach((id, k) => { const f = byId.get(id).callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber + 1}`, d = profile.timeDeltas[k] ?? 0; total += d; if (!/^\(idle\)|^\(program\)/.test(key)) self.set(key, (self.get(key) ?? 0) + d); else self.set(key, (self.get(key) ?? 0) + d); });
      for (const [k, v] of [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(flag('top', 30)))) console.log(`  ${((100 * v) / total).toFixed(1).padStart(5)}%  ${k}`);
    }
    r.problems = [...new Set(problems)].slice(0, 4);
    results[scene] = r;
    console.log(scene.padEnd(9), JSON.stringify(r));
    await page.close();
  }
  if (flag('out')) writeFileSync(resolve(here, flag('out')), JSON.stringify(results, null, 1));
} finally { await browser.close(); server.close(); }

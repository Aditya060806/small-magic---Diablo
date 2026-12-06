// Orvane's duel effects (king-fx.js: blades, sigils, halo, shards, spark, afterimage) looked at in the meadow, and his
// duel sounds (king-sound.js) worked out with no sound card: stills to shots/work/kfx-*.png, and each cue to
// shots/work/kfx-<cue>.wav with how loud, how long and how bright it is.
//   node tools/king-fx-look.mjs [--dist dist] [--size 1280x720] [--only blades,sigils,...] [--nosound] [--noshots]
// Runs a build (npm run build first; or `--dist dir`), served here, opened with ?fxtest: king-fx.js and king-sound.js
// then put what they make on window.__kingFxTest / __kingSoundTest, and the effects are made in the lab's own scene.
//   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/king-fx-look.mjs
import { mkdirSync, createReadStream, existsSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const only = flag('only', '').split(',').filter(Boolean), want = (n) => !only.length || only.includes(n);
const out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const root = resolve(here, flag('dist', 'dist'));
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if (m.text().startsWith('afterimage')) console.log(m.text()); if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall|no buildings|WebGPU|powerPreference/i.test(m.text())) problems.push(`${m.type()}: ${m.text().slice(0, 600)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 400)} ${(e.stack ?? '').split('\n').slice(1, 4).join(' | ')}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&fxtest`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const made = await page.evaluate(async () => {
    const L = window.lab, T = L.THREE;
    L.begin?.();
    await L.kings?.whenReady;
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    L.step(1 / 60, 10);
    if (!window.__kingFxTest) throw new Error('no window.__kingFxTest: was the page built from this tree, and opened with ?fxtest?');
    const before = new Set(L.scene.children);
    const fx = window.__fx = window.__kingFxTest(L.scene, L.world);
    // (what each made: its meshes, draw calls and triangles at most)
    const mine = L.scene.children.filter((o) => !before.has(o));
    const tris = (m) => { const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; return n * (m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); };
    // (the place: 12 m before where they start, he facing back toward them; the eye given in its own measures, x to his left, z toward them)
    const P = new T.Vector3(s.x + Math.sin(s.yaw) * 12, 0, s.z + Math.cos(s.yaw) * 12); P.y = L.world.ground(P.x, P.z);
    const yaw = s.yaw + Math.PI;
    window.__at = (q) => new T.Vector3(P.x + q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), P.y + q[1], P.z - q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw));
    window.__look = (eye, at) => { const a = window.__at(eye), b = window.__at(at); L.view([a.x, a.y, a.z], [b.x, b.y, b.z]); };
    window.__run = (dt, n) => { for (let i = 0; i < n; i++) { for (const f of Object.values(fx)) f.step(dt); L.step(dt, 1); } };
    window.__yaw = yaw; window.__P = P;
    return mine.map((m) => ({ name: m.type + (m.material?.type ? '/' + m.material.type : ''), tris: tris(m), instanced: Boolean(m.isInstancedMesh || m.geometry?.isInstancedBufferGeometry) }));
  });
  console.log('made (mesh, triangles at most):', JSON.stringify(made));
  const shot = (name) => page.screenshot({ path: resolve(out, `kfx-${name}.png`) });
  const run = (fn, arg) => page.evaluate(fn, arg);

  if (!args.includes('--noshots')) {
    if (want('blades')) {
      // six about a point 2.2 m up, points out; one of them swung through an arc, to leave its trail
      await run(() => {
        const fx = window.__fx, T = window.lab.THREE, A = window.__at, c = A([0, 2.2, 0]);
        window.__bladeAt = (t) => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + t * 0.6, p = A([Math.cos(a) * 1.6, 2.2 + Math.sin(a) * 0.9, -0.3 + Math.sin(a * 2) * 0.3]);
            const d = p.clone().sub(c).normalize().add(new T.Vector3(0, 0.15, 0)).normalize();
            if (i === 1) { const s = Math.min(1, t * 1.6), ang = -1.2 + 2.6 * s; const q = A([Math.cos(ang) * 1.3 - 0.4, 1.6 + Math.sin(ang) * 0.6, 1.6]); fx.blades.set(i, q, A([Math.cos(ang + 1.4) - 0.4, 1.6 + Math.sin(ang + 1.4) * 0.6 - 0.3, 1.6]).sub(q).normalize(), { glow: 1.5 }); }
            else fx.blades.set(i, p, d, { glow: 1 });
          }
        };
        for (let k = 0; k < 24; k++) { window.__bladeAt(k / 60); window.__run(1 / 60, 1); }
        window.__look([0.4, 2.0, 6.2], [0, 1.9, 0]);
        window.__run(1 / 60, 1);
      });
      await shot('blades');
      await run(() => { window.__look([1.6, 2.4, 2.2], [0.9, 2.25, 0.1]); window.__bladeAt(0.42); window.__run(1 / 60, 1); });
      await shot('blades-close');
      await run(() => { window.__fx.blades.hideAll(); window.__run(1 / 60, 2); });
    }
    if (want('lunge')) {
      // one blade driven point first, fast, toward the eye's left: its point's streak behind it
      await run(() => {
        const fx = window.__fx, A = window.__at, from = A([2.5, 2.4, -1.5]), to = A([-1.5, 1.3, 2.0]), d = to.clone().sub(from).normalize();
        for (let k = 0; k <= 12; k++) { fx.blades.set(0, from.clone().lerp(to, Math.min(1, k / 14)), d, { glow: 1.6 }); window.__run(1 / 60, 1); }
        window.__look([0.6, 1.9, 6.0], [0.3, 1.8, 0]);
        window.__run(1 / 60, 1);
      });
      await shot('blades-lunge');
      await run(() => { window.__fx.blades.hideAll(); window.__run(1 / 60, 2); });
    }
    if (want('sigils')) {
      // five marks, laid half a second apart, each going off two and a half seconds after it was laid (so that each
      // is further on than the last); and a wave going out
      await run(() => {
        const fx = window.__fx, A = window.__at;
        const spots = [[-3.5, 0, 1], [-1.2, 0, -1.5], [1.2, 0, 1.2], [3.6, 0, -0.8], [0.2, 0, 3.4]];
        for (let i = 0; i < spots.length; i++) { fx.sigils.add(A(spots[i]), 1.3 + 0.3 * (i % 2), 2.5); window.__run(1 / 60, 30); }
        window.__run(1 / 60, 3);
        window.__look([0, 6.5, 11], [0, 0, -0.5]);
        window.__run(1 / 60, 1);
      });
      await shot('sigils');
      await run(() => { window.__look([0.5, 1.6, 7.5], [0, 0.3, 0]); window.__run(1 / 60, 1); });
      await shot('sigils-low');
      // the moment one goes off, and a little after
      await run(() => { window.__fx.sigils.clear(); window.__fx.sigils.add(window.__at([0, 0, 0]), 1.5, 0.5); window.__run(1 / 60, 32); window.__look([0.5, 2.6, 7.5], [0, 1.2, 0]); window.__run(1 / 60, 1); });
      await shot('sigils-boom');
      await run(() => { window.__run(1 / 60, 7); });
      await shot('sigils-boom2');
      // a wave, near: to be jumped
      await run(() => { window.__fx.sigils.clear(); window.__fx.sigils.add(window.__at([0, 0, -3]), 12, 2.0, 'wave'); window.__run(1 / 60, 60); window.__look([0.5, 1.3, 5.5], [0, 0.6, 0]); window.__run(1 / 60, 1); });
      await shot('sigils-wave');
      await run(() => { window.__fx.sigils.clear(); window.__run(1 / 60, 2); });
    }
    if (want('halo')) {
      // on him, at his chest: each cue at the moment it is plainest
      await run(() => { const L = window.lab; L.kings?.show(window.__P, window.__yaw); window.__run(1 / 60, 4); window.__look([0.3, 1.9, 5.6], [0, 1.6, 0]); window.__run(1 / 60, 1); });
      for (const [kind, at, frames] of [['parry', [0.45, 1.75, 0.5], 3], ['peril', [0, 1.55, 0], 8], ['break', [0, 1.55, 0], 6], ['break', [0, 1.55, 0], 16], ['counter', [0, 1.55, 0], 8]]) {
        await run(([kind, at, frames]) => { window.__fx.halo.flash(window.__at(at), kind); window.__run(1 / 60, frames); }, [kind, at, frames]);
        await shot(`halo-${kind}${kind === 'break' && frames > 10 ? '2' : ''}`);
        if (kind === 'peril') { await run(() => { window.__look([0.2, 1.7, 3.0], [0, 1.55, 0]); window.__fx.halo.flash(window.__at([0, 1.55, 0]), 'peril'); window.__run(1 / 60, 9); }); await shot('halo-peril-close'); await run(() => { window.__run(1 / 60, 40); window.__look([0.3, 1.9, 5.6], [0, 1.6, 0]); window.__run(1 / 60, 1); }); }
        await run(() => window.__run(1 / 60, 50));
      }
    }
    if (want('shards')) {
      await run(() => {
        const fx = window.__fx, A = window.__at, from = A([-3, 2.0, -1]);
        for (let i = 0; i < 10; i++) { const to = A([2 + Math.random() * 2, 0.8 + Math.random() * 2.4, 1 + Math.random() * 3]); fx.shards.fire(from.clone().addScaledVector(to.clone().sub(from).normalize(), i * 0.45), to.sub(from).normalize().multiplyScalar(14), { life: 2 }); }
        window.__run(1 / 60, 10);
        window.__look([0.5, 1.9, 6.0], [-0.5, 1.9, 0]);
        window.__run(1 / 60, 1);
      });
      await shot('shards');
      await run(() => { let k = 0; window.__fx.shards.each((s, id) => { if (k++ % 2 === 0) window.__fx.shards.kill(id); }); window.__run(1 / 60, 3); });
      await shot('shards-kill');
      await run(() => window.__run(1 / 60, 160));
    }
    if (want('spark')) {
      for (const [kind, frames] of [['parry', 2], ['parry', 6], ['block', 3], ['deflect', 4]]) {
        await run(([kind, frames]) => {
          const fx = window.__fx, A = window.__at, p = A([0.15, 1.7, 0.6]);
          window.__look([0.3, 1.8, 3.2], [0, 1.65, 0]);
          fx.spark.burst(p, A([0.8, 1.9, 1]).sub(p), kind, 1);
          window.__run(1 / 60, frames);
        }, [kind, frames]);
        await shot(`spark-${kind}-${frames}`);
        await run(() => window.__run(1 / 60, 60));
      }
    }
    if (want('after')) {
      const ok = await run(() => {
        const L = window.lab, fx = window.__fx; let src = null;
        L.kings?.show(window.__P, window.__yaw); window.__run(1 / 60, 3);
        L.scene.traverse((o) => { if (o.isSkinnedMesh && o.material?.customProgramCacheKey?.() === 'king' && o.visible) src = o; });
        // (whether he is drawn at all: his root is hidden when he is not called)
        let seen = Boolean(src); for (let o = src; o; o = o.parent) if (!o.visible) seen = false;
        if (!src || !seen) return false;
        fx.after.leave(src, 0.45, 0.4);
        console.log('afterimage ghost: one draw call of', (src.geometry.index ? src.geometry.index.count : src.geometry.attributes.position.count) / 3, 'triangles');
        const q = window.__at([2.6, 0, -0.6]); L.kings.show(q, window.__yaw);
        window.__run(1 / 60, 4);
        window.__look([0.8, 1.8, 6.2], [1.2, 1.4, 0]);
        window.__run(1 / 60, 1);
        return true;
      });
      await shot(ok ? 'after' : 'after-none');
      // and the fallback: ash in a man's shape, for whatever is not a skinned mesh
      await run(() => { const A = window.__at; window.lab.kings?.show(A([30, 0, -30]), window.__yaw); window.__fx.after.leave(A([-1.5, 0, 0]), 0.45, 0.3); window.__run(1 / 60, 8); window.__look([0.8, 1.8, 6.2], [0, 1.4, 0]); window.__run(1 / 60, 1); });
      await shot('after-ash');
    }
  }

  if (!args.includes('--nosound')) {
    // each cue played into a sound card of its own that is never heard, and written down
    const cues = ['parry', 'block', 'deflect', 'peril', 'glint', 'blink', 'bladeIn', 'bladeHum', 'sigil', 'sigilBoom', 'shard', 'postureBreak', 'phase', 'phase3', 'counter'];
    for (const c of cues) {
      const r = await page.evaluate(async (c) => {
        const L = window.lab, RATE = 44100, secs = c.startsWith('phase') ? 3.6 : c === 'sigil' ? 2.4 : 1.6;
        const ctx = new OfflineAudioContext(2, Math.ceil(RATE * secs), RATE), mix = ctx.createGain(); mix.connect(ctx.destination);
        const ks = window.__kingSoundTest({ sound: { ctx, mix }, camera: L.camera });
        const p = L.camera.position.clone().add(new L.THREE.Vector3(1.5, 0, -4).applyQuaternion(L.camera.quaternion));
        ks.cue(c === 'phase3' ? 'phase' : c, { p, power: 1, n: c === 'phase3' ? 3 : 2, hold: 0.9, ...(c === 'sigil' ? { delay: 1.6 } : {}) });
        const buf = await ctx.startRendering(), d0 = buf.getChannelData(0), d1 = buf.getChannelData(1);
        let peak = 0, sum = 0, last = 0, bad = 0;
        for (let i = 0; i < d0.length; i++) { const v = Math.max(Math.abs(d0[i]), Math.abs(d1[i])); if (!Number.isFinite(v)) bad++; if (v > peak) peak = v; sum += d0[i] * d0[i]; if (v > 0.003) last = i; }
        // (how bright: the centre of its spectrum, from a few windows where it is loudest)
        const N = 2048, win = new Float32Array(N); let num = 0, den = 0;
        for (let w0 = 0; w0 + N < Math.min(d0.length, last + N); w0 += N) {
          for (let n = 0; n < N; n++) win[n] = d0[w0 + n] * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / N));
          for (let k = 2; k < N / 2; k += 3) { let re = 0, im = 0; const w = (2 * Math.PI * k) / N; for (let n = 0; n < N; n++) { re += win[n] * Math.cos(w * n); im -= win[n] * Math.sin(w * n); } const m = re * re + im * im; num += m * (k * RATE / N); den += m; }
        }
        // (a WAV, 16 bit, both channels)
        const n = d0.length, bytes = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, s) => { for (let i = 0; i < s.length; i++) bytes.setUint8(o + i, s.charCodeAt(i)); };
        str(0, 'RIFF'); bytes.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true); bytes.setUint32(24, RATE, true); bytes.setUint32(28, RATE * 4, true); bytes.setUint16(32, 4, true); bytes.setUint16(34, 16, true); str(36, 'data'); bytes.setUint32(40, n * 4, true);
        for (let i = 0; i < n; i++) { bytes.setInt16(44 + i * 4, Math.max(-1, Math.min(1, d0[i])) * 32767, true); bytes.setInt16(46 + i * 4, Math.max(-1, Math.min(1, d1[i])) * 32767, true); }
        let bin = ''; const u8 = new Uint8Array(bytes.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
        return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4), lasts: +(last / RATE).toFixed(2), centroid: Math.round(num / (den || 1)), bad, wav: btoa(bin) };
      }, c);
      writeFileSync(resolve(out, `kfx-${c}.wav`), Buffer.from(r.wav, 'base64'));
      console.log(`sound ${c.padEnd(13)} peak ${r.peak}  rms ${r.rms}  lasts ${r.lasts}s  centroid ${r.centroid} Hz${r.bad ? `  NON-FINITE ${r.bad}` : ''}`);
    }
  }
  if (problems.length) console.log('problems:\n  ' + problems.slice(0, 16).join('\n  '));
} finally {
  await browser.close();
  server.close();
}

// Plays a page for a while, looking about and moving, and reads a few points of every finished frame as it is drawn:
// reports any frame that came out (nearly) black, and when the view's fineness changed.
//   node tools/flash-check.mjs [url] [seconds] [--shift] [--cast] [--big] [--only=key] [--control]
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://127.0.0.1:5550/?nopad', secs = +(process.argv[3] ?? 20), shift = process.argv.includes('--shift'), cast = process.argv.includes('--cast'), control = process.argv.includes('--control'), big = process.argv.includes('--big'), only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7);
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: big ? { width: 2560, height: 1440 } : { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 300)); });
await page.goto(url);
await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 }).catch(() => errs.push('no lab.ready'));
await page.evaluate(() => {
  const L = window.lab, r = L.renderer, gl = r.getContext(), px = new Uint8Array(4);
  const log = (window.__frames = []);
  // (a wiped view that was shown: its size changed and nothing was drawn after, by the time the browser could show it)
  let seq = 0, resized = -1, drawn = -1; window.__wiped = 0;
  for (const f of ['setSize', 'setPixelRatio']) { const o = r[f].bind(r); r[f] = (...a) => { resized = seq++; return o(...a); }; }
  new MutationObserver(() => { if (resized > drawn) window.__wiped++; }).observe(r.domElement, { attributes: true, attributeFilter: ['width', 'height'] });
  const draw = r.render.bind(r);
  r.render = (s, c) => {
    const last = r.getRenderTarget() === null;
    draw(s, c);
    if (!last) return;
    drawn = seq++;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    let sum = 0, dark = 0;
    for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) {
      gl.readPixels(Math.floor(w * i / 4), Math.floor(h * j / 4), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const l = (px[0] + px[1] + px[2]) / 3; sum += l; if (l < 6) dark++;
    }
    log.push({ t: performance.now(), l: sum / 9, dark, k: L.sharp?.k, w, cut: r.getPixelRatio(), sp: L.spells?.selected, what: (s.name || s.type) + ':' + s.children.length + ':' + (c.type), pd: +(L.purple?.dark ?? 0).toFixed(2), ad: +(L.atomic?.dark ?? 0).toFixed(2), aw: +(L.atomic?.white ?? 0).toFixed(2), pw: +(L.purple?.white ?? 0).toFixed(2) });
  };
});
await page.mouse.click(800, 450);
await page.keyboard.press('h');
const t0 = Date.now();
let x = 800, i = 0;
await page.keyboard.down('w');
while (Date.now() - t0 < secs * 1000) {
  // (look about: wide sweeps, and now and then up into the air)
  for (let s = 0; s < 10; s++) { x += (i % 2 ? -1 : 1) * 60; await page.mouse.move(x, 450 + 40 * Math.sin(s)); await page.waitForTimeout(30); }
  if (i % 4 === 1) { await page.keyboard.press('Space'); await page.keyboard.press('Space'); }
  // (--shift: change how finely it is drawn, as the scaler does, every few sweeps)
  if (shift && i % 2 === 0) await page.evaluate(() => window.lab.sharp.reset());
  // (--control: change it straight away, outside a frame, as 2.4.1's scaler did: should be caught)
  if (control && i % 2 === 0) await page.evaluate((k) => window.lab.renderer.setPixelRatio(k), [1, 0.9][(i / 2) % 2]);
  // (--cast: every spell in turn, held a while)
  if (cast) {
    const keys = only ? [only] : ['1', '2', '3', '4', '5', '6', '7', '8', '0', '-', '9'], key = keys[i % keys.length];
    await page.keyboard.press(key); await page.mouse.down(); await page.waitForTimeout(key === '0' || key === '-' ? 2500 : 500);
    if (key === '9') await page.mouse.move(x + 200, 300, { steps: 5 });
    await page.mouse.up();
  }
  i++;
}
await page.keyboard.up('w');
const frames = await page.evaluate(() => window.__frames);
await page.waitForTimeout(200);
const bad = frames.map((f, n) => ({ n, ...f })).filter((f) => f.dark >= 7 && f.l < 3);
const ks = []; let lastK;
frames.forEach((f, n) => { if (`${f.k} ${f.w}` !== lastK) { ks.push(`#${n} k=${f.k} w=${f.w}`); lastK = `${f.k} ${f.w}`; } });
console.log(`frames ${frames.length}, black ${bad.length}, wiped and shown ${await page.evaluate(() => window.__wiped)}`);
console.log('fineness:', ks.join(' | '));
for (const b of bad.slice(0, 30)) {
  console.log(`  black #${b.n} t=${(b.t - frames[0].t).toFixed(0)}ms l=${b.l.toFixed(1)} k=${b.k} w=${b.w} spell=${b.sp} ${b.what}`);
  for (let n = Math.max(0, b.n - 3); n <= Math.min(frames.length - 1, b.n + 3); n++) { const f = frames[n]; console.log(`     #${n} dt=${(f.t - (frames[n - 1]?.t ?? f.t)).toFixed(1)} l=${f.l.toFixed(1)} spell=${f.sp} pd=${f.pd} pw=${f.pw} ad=${f.ad} aw=${f.aw}`); }
}
console.log(errs.slice(0, 15).join('\n'));
await browser.close();

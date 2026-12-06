// Opens a page (the live game, by default) as a player would, clicks to begin, lets it run, and reports where the eye
// and the walker are, with a still and any errors.
import { chromium } from 'playwright-core';
const url = process.argv[2], out = process.argv[3] ?? 'shots/work/live.png';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text().slice(0, 300)); });
await page.goto(url);
await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 }).catch(() => errs.push('no lab.ready'));
await page.mouse.click(800, 450);
const states = [];
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(1000);
  states.push(await page.evaluate(() => { const L = window.lab; if (!L) return null; const c = L.camera.position, f = L.player.feet; return { cam: [c.x, c.y, c.z].map((v) => +v.toFixed(2)), feet: [f.x, f.y, f.z].map((v) => +v.toFixed(2)), ground: +L.ground(f.x, f.z).toFixed(2), yaw: +L.player.yaw.toFixed(2), pitch: +L.player.pitch.toFixed(2), flying: L.player.flying, k: L.sharp?.k, px: L.renderer.getPixelRatio() }; }));
}
await page.setViewportSize({ width: 1280, height: 720 });
await page.waitForTimeout(1500);
await page.screenshot({ path: out.replace('.png', '-resized.png') });
await page.setViewportSize({ width: 1600, height: 900 });
await page.waitForTimeout(1500);
await page.screenshot({ path: out });
console.log(JSON.stringify(states, null, 0));
console.log(errs.slice(0, 15).join('\n'));
await browser.close();

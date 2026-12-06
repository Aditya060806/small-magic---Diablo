// What each thing that strikes Mahoraga leaves on him, looked at: he is put before whoever plays (no ritual), standing,
// and struck in the chest by each in turn; a still of each, seen from before him, close (shots/maho-wound-<kind>.png),
// and all of them on one sheet (shots/maho-wounds.jpg). Runs dist/ as served (npm run serve).
//   node tools/mahoraga-wounds.mjs [--url http://127.0.0.1:5550/] [--amount 220] [--kinds impact,blast,...]
// Default kinds are this remix's phenomena. pmar's marks (stone, zoltraak, blue, space, barrage, ...) can be passed in --kinds.
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const val = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const url = val('url', 'http://127.0.0.1:5550/'), amount = Number(val('amount', '220'));
const kinds = val('kinds', 'impact,blast,nova,void,gravity,wind,fire,cold,slash,shrine').split(',');
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 720, height: 720 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message.slice(0, 400)));
p.on('console', (m) => { const t = m.text(); if (/Shader Error|not compiled|program not valid/.test(t)) errors.push(t.slice(0, 700)); });
await p.addInitScript(() => { try { localStorage.removeItem('small-magic.mahoraga'); } catch { /* */ } });
await p.goto(`${url}?capture&nopad&nosound`);
await p.waitForFunction(() => window.lab?.mahoraga?.ready, null, { timeout: 400000 });
await p.evaluate(() => { const hide = document.createElement('style'); hide.textContent = 'body > *:not(#view) { display: none !important; }'; document.head.appendChild(hide); window.lab.begin?.(); });
for (const kind of kinds) {
  await p.evaluate(({ kind, amount }) => {
    const { lab, lab: { THREE } } = window, m = lab.mahoraga.wild;
    lab.summoner.clear(); lab.walker.place(10, 40, Math.PI);
    m.trial({ x: 10, z: 34 }, 0); m.still = true; lab.step(1 / 60, 30);
    const t = m.trace, g = lab.ground(t.x, t.z), chest = new THREE.Vector3(t.x, g + 3.0, t.z + 0.6);
    // (struck from before him, in the chest; and once more, lower and to one side)
    m.harm(kind, amount, chest, new THREE.Vector3(0, 0, -1));
    m.harm(kind, amount * 0.5, chest.clone().add(new THREE.Vector3(0.55, -0.9, 0)), new THREE.Vector3(0, 0, -1));
    lab.view([t.x + 0.5, g + 3.1, t.z + 4.4], [t.x, g + 2.75, t.z]);
    lab.step(1 / 60, 14);
  }, { kind, amount });
  await p.screenshot({ path: `shots/maho-wound-${kind}.png` });
}
await b.close();
const cols = Math.ceil(kinds.length / 2), ins = kinds.flatMap((k) => ['-i', `shots/maho-wound-${k}.png`]);
const lay = kinds.map((k, i) => `[${i}:v]scale=420:420,drawtext=fontfile=/Windows/Fonts/palab.ttf:text='${k}':fontsize=30:fontcolor=white:borderw=3:bordercolor=black:x=10:y=10[v${i}]`).join(';');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', `${lay};${kinds.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${kinds.length}:layout=${kinds.map((_, i) => `${(i % cols) * 420}_${Math.floor(i / cols) * 420}`).join('|')}:fill=black`, '-frames:v', '1', '-q:v', '3', 'shots/maho-wounds.jpg']);
console.log('shots/maho-wounds.jpg');
console.log(errors.length ? `ERRORS:\n${[...new Set(errors)].join('\n')}` : 'no errors on the page');

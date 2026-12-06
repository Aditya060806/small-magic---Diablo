// Checks that the duel's sound lets its voices go: practising against an awake rival in real time, while this tool
// casts every spell of yours in turn, it counts the sounds begun on the sound card (sources: tones, noise, recordings)
// and those that have ended. What is still sounding should not go on growing as rounds come and go; and nothing
// cast or paused should throw. P pauses and carries on part way through, and M silences and lets the sound back.
//   node tools/voices-check.mjs [http://127.0.0.1:5550/] [--seconds 90]
// Runs dist/ as served there (npm run serve), headless and muted, in real time.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const args = process.argv.slice(2), url = args.find((a) => a.startsWith('http')) ?? 'http://127.0.0.1:5550/';
const seconds = Number(args[args.indexOf('--seconds') + 1] || 90) || 90;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
// (in the page, before anything of it: every source begun is counted, and counted off when it ends)
const count = () => {
  const live = { begun: 0, ended: 0, looping: 0 };
  window.voices = live;
  // (a recording's source has a start of its own; tones and the rest have the one they share)
  for (const kind of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const start = kind.prototype.start;
    kind.prototype.start = function (...a) {
      if (this.counted) return start.apply(this, a);
      this.counted = true; live.begun++;
      const looped = Boolean(this.loop); if (looped) live.looping++;
      this.addEventListener('ended', () => { live.ended++; if (looped) live.looping--; }, { once: true });
      return start.apply(this, a);
    };
  }
};
try {
  const c = await b.newContext({ viewport: { width: 640, height: 400 } });
  c.setDefaultTimeout(240000);
  await c.addInitScript(count);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  // (the recordings are not in every copy: their list not being found is no fault)
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`${url}?duel&nopad&nomusic&bot=0.6`);
  await p.waitForFunction(() => window.lab?.ready && document.body.classList.contains('titled'), null, { timeout: 240000 });
  await p.mouse.click(600, 40);
  await p.evaluate(() => document.querySelector('#lobby [data-do="practise"]')?.click());
  // (your spells, one after another, a few times a second: in the page's own time, so that it goes on as frames do)
  await p.evaluate(() => {
    const D = window.lab.duel, all = ['bolt', 'tap', 'ward', 'frost', 'blast', 'wall', 'dash'];
    let k = 0;
    window.caster = setInterval(() => {
      const what = all[k++ % all.length];
      if (what === 'tap') { D.press('bolt', true); setTimeout(() => D.press('bolt', false), 30); }
      else if (what === 'bolt' || what === 'ward' || what === 'frost') { D.press(what, true); setTimeout(() => D.press(what, false), 700); }
      else D.press(what);
      D.you.hp = Math.max(D.you.hp, 40);
    }, 450);
  });
  const look = () => p.evaluate(() => ({ ...window.voices, live: window.voices.begun - window.voices.ended, ctx: window.lab.sound?.ctx.state, round: window.lab.duel.game.round, won: { ...window.lab.duel.game.won }, heard: window.lab.duel.game.heard.length }));
  const marks = [];
  for (let s = 0; s < seconds; s += 10) {
    await p.waitForTimeout(10000);
    if (s === 30) { await p.keyboard.press('KeyP'); await p.waitForTimeout(2500); await p.keyboard.press('KeyP'); }
    if (s === 50) { await p.keyboard.press('KeyM'); await p.waitForTimeout(1500); await p.keyboard.press('KeyM'); }
    const m = await look(); marks.push(m);
    console.log(`  ${s + 10} s: ${m.live} sounding (${m.looping} looping) of ${m.begun} begun; sound ${m.ctx}; round ${m.round}, ${JSON.stringify(m.won)}`);
  }
  await p.evaluate(() => clearInterval(window.caster));
  // (let go of everything, and a few seconds to let it ring out)
  await p.evaluate(() => { const D = window.lab.duel; for (const w of ['bolt', 'ward', 'frost']) D.press(w, false); });
  await p.waitForTimeout(6000);
  const end = await look();
  const first = marks[1] ?? marks[0];
  check(end.begun > 500, `the duel's sound was busy (${end.begun} sounds begun)`);
  check(end.live <= Math.max(60, first.live * 1.5), `what is still sounding at the end (${end.live}, ${end.looping} looping) has not grown from early on (${first.live})`);
  check(end.ctx === 'running', `the sound card is running after a pause and M twice (${end.ctx})`);
  check(errors.length === 0, `no errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
} finally {
  await b.close();
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

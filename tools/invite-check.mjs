// Checks a friend's invite link, with a stand-in for what Patch gives the page (`window.patch`, saying it was opened
// with a room): the game opens as the sandbox, so it must load the duel and go into that room; and once it has, the
// sandbox can still be gone to without being sent back into the duel.
//   node tools/invite-check.mjs [http://127.0.0.1:5550/]
// Runs dist/ as served there (npm run serve), headless and muted, in real time.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const url = process.argv[2] ?? 'http://127.0.0.1:5550/';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
// (the stand-in: rooms that are never got into, and a launch with the room ABCD; what was joined is written down)
const standIn = () => {
  const none = () => new Promise(() => {});
  window.patch = {
    rooms: { create: none, quickMatch: none, join: (code) => { localStorage.setItem('joined', `${localStorage.getItem('joined') ?? ''}${code};`); return none(); } },
    getLaunch: async () => ({ room: 'ABCD' }),
  };
};
try {
  const c = await b.newContext({ viewport: { width: 640, height: 400 } });
  c.setDefaultTimeout(240000);
  await c.addInitScript(standIn);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)));
  await p.goto(`${url}?nopad&nomusic`);
  await p.waitForFunction(() => window.lab?.ready && window.lab.duel && localStorage.getItem('joined'), null, { timeout: 240000 }).catch(() => {});
  const first = await p.evaluate(() => ({ search: location.search, duel: Boolean(window.lab?.duel), joined: localStorage.getItem('joined') }));
  check(first.duel && first.joined === 'ABCD;', `opened from the link as the sandbox, the duel is loaded and the room joined (${JSON.stringify(first)})`);
  // the sandbox, chosen afterwards in the same tab: it stays the sandbox
  await p.goto(`${url}?nopad&nomusic`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await p.waitForTimeout(3000);
  const after = await p.evaluate(() => ({ search: location.search, duel: Boolean(window.lab?.duel), joined: localStorage.getItem('joined') }));
  check(!after.duel && after.search.indexOf('duel') < 0, `the sandbox gone to afterwards stays the sandbox (${JSON.stringify(after)})`);
} finally {
  await b.close();
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

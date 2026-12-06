// (ui) His band is there when you fight him, however the fight began. ?king=fight summons Orvane while the page is
// still loading, before the first click; that click ends the HUD's load-time pre-paint (warm), which used to un-ask
// his band, and nothing asked again (ui/slice/CRITIQUE-UI-4.md B1). As a playtester meets it: the page opened, the
// title waited on a while (or not), a click, and then: is his band on, at full opacity, with his life on it?
//
//   CHROME=... node tools/ui-band-check.mjs [--dist dir]
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2), at = args.indexOf('--dist'), dist = at >= 0 ? args[at + 1] : 'dist';

let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `: ${more}` : ''}`); };
for (const [w, h, titleWait] of [[1280, 720, 3000], [1920, 1080, 200], [1024, 768, 3000], [2560, 1080, 200]]) {
  const { page: P, errors, close } = await openLab('?king=fight&nopad&nomusic', { size: [w, h], dist });
  try {
    await P.waitForTimeout(titleWait);
    await P.mouse.click(w / 2, h / 2);
    await P.waitForTimeout(2500);
    const s = await P.evaluate(() => {
      const b = document.querySelector('#cb .band'), cs = b && getComputedStyle(b), hud = getComputedStyle(document.querySelector('#cb .cb-hud'));
      return { on: Boolean(b?.classList.contains('on')), opacity: cs ? Number(cs.opacity) : 0, hud: Number(hud.opacity), warm: document.getElementById('cb').classList.contains('warm'), phase: window.lab.kings.first.phase, hushed: window.lab.combat.hushed };
    });
    const fighting = s.phase === 'fight' || s.phase === 'enter';
    check(!s.warm && s.hud > 0.9, `${w}x${h}, clicked after ${titleWait} ms: the pre-paint is over`, JSON.stringify({ warm: s.warm, hud: s.hud }));
    check(!fighting || s.hushed || (s.on && s.opacity > 0.9), `${w}x${h}: his band is on while he fights`, JSON.stringify(s));
    check(!errors.length, `${w}x${h}: no page errors`, errors.slice(0, 2).join(' | '));
  } finally { await close(); }
}
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);

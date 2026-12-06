// The Ashen King, probed: a scenario run headless and his state printed as it goes (for finding out why, not for passing).
//   node tools/king-probe.mjs uv|perf|world|gravity|frost
import { openLab } from './king-harness.mjs';
const what = process.argv[2] ?? 'uv';
const { page, errors, close } = await openLab();
try {
  if (what === 'uv') {
    const out = await page.evaluate(() => {
      const L = window.lab, H = window.H, K = L.kings.first, rows = [];
      H.place(10); K.test.setMood(0.8);
      const row = (tag) => { const d = K.debug; rows.push(`${tag.padEnd(10)} act=${d.act.padEnd(16)} life=${d.life} ce=${d.ce} ward=${d.ward} mind=${d.mind} dom=${L.domain.phase} open=${L.domain.isOpen} clash=${L.kings.clashActive} trapped=${L.domain.trapped?.has?.(K.entity)} court=${K.court}`); };
      row('before');
      L.spells.select(L.keyIndex('domain')); H.step(0.15); H.face(); L.spells.press();
      for (let t = 0; t < 1.8; t += 0.3) { H.step(0.3); row(`hold ${t.toFixed(1)}`); }
      L.spells.release();
      for (let t = 0; t < 8; t += 0.5) { H.step(0.5); row(`open ${t.toFixed(1)}`); }
      return rows;
    });
    console.log(out.join('\n'));
  } else if (what === 'perf') {
    const out = await page.evaluate(() => {
      const L = window.lab, H = window.H, K = L.kings.first;
      H.place(14); K.test.setMood(0.9);
      const P = L.summoner, orig = P.takes.bind(P); P.takes = (h) => { orig(h); if (P.life < 30) P.clear(); };
      const ku = L.kings.update.bind(L.kings); let kt = 0, n = 0; L.kings.update = (a, b) => { const t0 = performance.now(); ku(a, b); kt += performance.now() - t0; n++; };
      const t0 = performance.now(); for (let i = 0; i < 60 * 30; i++) L.step(1 / 60); const all = performance.now() - t0;
      L.kings.update = ku;
      return { frames: n, kingMsPerFrame: +(kt / n).toFixed(3), stepMsPerFrame: +(all / (60 * 30)).toFixed(3), moves: [...new Set(K.log.map((x) => x.move))].join(' ') };
    });
    console.log(JSON.stringify(out));
  }
} finally { if (errors.length) console.log('errors:', errors.slice(0, 5)); await close(); }

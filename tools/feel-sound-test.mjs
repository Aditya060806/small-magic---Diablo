// Tests of the feel lab's sound plumbing (sound.js), written down offline and measured, no ears needed:
//   1. the master limiter changes nothing below its threshold (a tone at -10 dBFS comes out at -10), and holds a tone
//      at +6 dBFS under full scale;
//   2. duck lanes: a short duck laid over a long one leaves the long one down (the deepest wins: no jump back to full,
//      no overwrite), and the world comes back after both;
//   3. a warning (sound.feel.tells) is not ducked;
//   4. voices: over budget, a sound that matters more takes the place of one that matters less; one that matters
//      less is dropped.
//   node tools/feel-sound-test.mjs
import { openLab } from './king-harness.mjs';

const { page, errors, close } = await openLab({ query: 'q=low&sound=6', width: 320, height: 180 });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
try {
  const got = await page.evaluate(async () => {
    const L = window.lab, S = L.sound, ctx = S.ctx, F = S.feel;
    const tone = (to, amp, at, until, f = 440) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = amp; o.connect(g).connect(to); o.start(at); o.stop(until); };
    // 1. limiter: -10 dBFS from 0.5 to 1.5 s, +6 dBFS from 2.0 to 3.0 s, on the feel bus (to the master, nothing else)
    tone(F.bus, Math.pow(10, -10 / 20), 0.5, 1.5); tone(F.bus, 2.0, 2.0, 3.0);
    // 4. voices: budget 4 while written down; 6 plain recordings (prio 1), then one of prio 4, then one of prio 0
    const out = { stolen0: S.stats.stolen, dropped0: S.stats.dropped };
    for (let fr = 0; fr < 5.5 * 60; fr++) {
      if (fr === Math.round(1.0 * 60)) {
        const v0 = S.stats.voices; out.v0 = v0; S.limits.offline = true; S.limits.over = v0 + 3;
        for (let i = 0; i < 6; i++) F.play('thump', { prio: 1, gain: 0.001 });
        out.vAfterSix = S.stats.voices - v0; out.droppedAfterSix = S.stats.dropped - out.dropped0;
        out.highPlayed = Boolean(F.play('thump', { prio: 4, gain: 0.001 })); out.stolenAfterHigh = S.stats.stolen - out.stolen0;
        out.lowPlayed = Boolean(F.play('thump', { prio: 0, gain: 0.001 })); out.droppedAfterLow = S.stats.dropped - out.dropped0;
        S.limits.offline = false; S.limits.over = 72;
      }
      await L.stepSound(1 / 60);
    }
    const { wav } = await S.finish();
    return { ...out, wav, has: S.has('thump') };
  });
  // read the wav
  const b = Buffer.from(got.wav, 'base64'), rate = b.readUInt32LE(24);
  let o = 12; while (b.toString('ascii', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const n = b.readUInt32LE(o + 4) / 4, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(o + 8 + i * 4) / 32768;
  const peak = (a, z) => { let p = 0; for (let i = Math.floor(a * rate); i < Math.floor(z * rate); i++) p = Math.max(p, Math.abs(x[i])); return p; };
  const dbv = (v) => 20 * Math.log10(v);
  // (the meadow is in the mix too, quietly; the feel bus tone dominates the stretches measured)
  // (the tone's own amplitude, by Goertzel at 440 Hz: the meadow's sounds under it do not count)
  const amp = (a, z, f = 440) => { const i0 = Math.floor(a * rate), N = Math.floor((z - a) * rate); let re = 0, im = 0; for (let i = 0; i < N; i++) { const w = 2 * Math.PI * f * (i0 + i) / rate; re += x[i0 + i] * Math.cos(w); im += x[i0 + i] * Math.sin(w); } return Math.hypot(re, im) / N * 2; };
  const quiet = dbv(amp(0.8, 1.3)), loud = dbv(peak(2.3, 2.9));
  check(Math.abs(quiet + 10) < 0.2, `limiter leaves a -10 dBFS tone alone: ${quiet.toFixed(2)} dBFS (440 Hz amplitude)`);
  check(loud <= 0.01 && loud > -3, `limiter holds +6 dBFS under full scale: ${loud.toFixed(2)} dBFS`);
  if (got.has) {
    check(got.droppedAfterSix >= 2 && got.vAfterSix <= 4, `over budget, plain sounds are dropped (dropped ${got.droppedAfterSix}, voices +${got.vAfterSix})`);
    check(got.highPlayed && got.stolenAfterHigh === 1, `a feel-lab sound (prio 4) takes a plain one's place (stolen ${got.stolenAfterHigh})`);
    check(!got.lowPlayed, 'a sound that matters less (prio 0) is dropped, not taking a place');
  } else console.log('skip  voices (no recordings in public/audio)');
  console.log(JSON.stringify({ ...got, wav: undefined }));
  check(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ')})`);
} finally { await close(); }

// lanes: a steady tone in the world's mix and another on the warnings' way, each measured through two ducks
{
  const { page, errors, close } = await openLab({ query: 'q=low&sound=4', width: 320, height: 180 });
  try {
    const curve = await page.evaluate(async () => {
      const L = window.lab, S = L.sound, ctx = S.ctx, F = S.feel;
      // the world's mix gets a steady tone; its level through lanes is what is measured, against tells', not ducked
      const tw = ctx.createOscillator(), tg = ctx.createGain(); tw.frequency.value = 200; tg.gain.value = 0.2; tw.connect(tg).connect(S.mix); tw.start(0.2);
      const tt = ctx.createOscillator(), ttg = ctx.createGain(); tt.frequency.value = 3000; ttg.gain.value = 0.05; tt.connect(ttg).connect(F.tells); tt.start(0.2);
      for (let fr = 0; fr < 3.6 * 60; fr++) {
        if (fr === 60) F.lane(ctx.currentTime, 0.25, { a: 0.012, h: 1.0, r: 0.2 });
        if (fr === 78) F.lane(ctx.currentTime, 0.5, { a: 0.012, h: 0.05, r: 0.1 });
        await L.stepSound(1 / 60);
      }
      const { wav } = await S.finish();
      return { wav };
    });
    const b = Buffer.from(curve.wav, 'base64'), rate = b.readUInt32LE(24);
    let o = 12; while (b.toString('ascii', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
    const n = b.readUInt32LE(o + 4) / 4, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(o + 8 + i * 4) / 32768;
    // (the 200 Hz tone's level and the 3 kHz tone's, by Goertzel, in 50 ms windows)
    const level = (f, a) => { const i0 = Math.floor(a * rate), N = Math.floor(0.05 * rate); let re = 0, im = 0; for (let i = 0; i < N; i++) { const w = 2 * Math.PI * f * (i0 + i) / rate; re += x[i0 + i] * Math.cos(w); im += x[i0 + i] * Math.sin(w); } return 20 * Math.log10(Math.hypot(re, im) / N * 2 + 1e-9); };
    const at = (s) => ({ s, world: +level(200, s).toFixed(1), tell: +level(3000, s).toFixed(1) });
    const rows = [0.8, 1.05, 1.25, 1.35, 1.5, 1.9, 2.1, 2.3, 2.6, 3.0].map(at);
    console.log(rows.map((r) => `${r.s}s world ${r.world} tell ${r.tell}`).join('\n'));
    const before = rows[0].world, inLong = rows[2].world, inShortOverLong = rows[3].world, afterShort = rows[5].world, back = rows[9].world;
    check(inLong - before < -10, `a long duck to 0.25 takes the world down ~12 dB (${(inLong - before).toFixed(1)} dB)`);
    check(Math.abs(inShortOverLong - inLong) < 1.5, `a shorter, shallower duck over it does not lift it (${(inShortOverLong - inLong).toFixed(1)} dB)`);
    check(Math.abs(afterShort - inLong) < 1.5, `after the short one ends, the long one still holds (${(afterShort - inLong).toFixed(1)} dB)`);
    check(Math.abs(back - before) < 1, `after both, the world is back (${(back - before).toFixed(1)} dB)`);
    check(Math.max(...rows.map((r) => r.tell)) - Math.min(...rows.map((r) => r.tell)) < 1, 'a warning (tells) is never ducked');
    check(errors.length === 0, `no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally { await close(); }
}
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);

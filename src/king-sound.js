// What Orvane, the Ashen King, sounds like, made the way every sound in this game is made (sound.js): tones and filtered noise,
// built at the moment they are wanted, on the sound card's own clock, into the game's own mix (so they are hushed,
// dulled, pressed and heard in the same air as everything else). No recordings.
//
//   Rend       a dry tick as two fingers flick; then the cut itself, an instant tear of air with a glassy ring over it
//   Sunder     a breath drawn in; then one deep, wet cut: a low tear, a ring of metal, and a thump under it
//   the fault  a crack running out through the ground, and the ground giving
//   the Pyre   the fire kindled (a rising roar), the lance drawn (a held, swelling roar), thrown (a whip-crack), and
//              landing (a boom that reaches whoever hears it as late as it would, at the speed of sound, then silence)
//   his Court  a drum, a held chord that does not resolve, and the endless fine hiss of the cuts
//   the Rift   the air drawn out of everything, and then one tear through all of it
//   his laugh  breath, in a rhythm; it is written on the screen, not spoken
//   the duel   parry, block, deflect; peril and glint (the cues before a blow); blink; bladeIn, bladeHum; sigil (its
//              charge: o.delay is how long it lasts, not when it starts) and sigilBoom; shard; postureBreak; phase
//              (o.n 2 or 3); counter
//   the Verdict  his signature exchange (king-verdict.js): `verdict:<event>`, one cue per event of the spec (below)
import { VERDICT, sec } from './king-verdict.js';
import { feelBus } from './feel/bus.js';

const SPEED_OF_SOUND = 343;

export function createKingSound({ sound, camera }) {
  if (!sound?.ctx || !sound.mix) return null;
  const ctx = sound.ctx, mixIn = sound.mix, RATE = ctx.sampleRate;
  // (`out` is the world's mix, except while a warning is made: then the way past every duck (sound.js `tells`), so
  // that no duck, hush before a blow, or stopped time of the feel lab ever hides one; a reverb tail still goes to the mix)
  let out = mixIn;
  const t = () => ctx.currentTime;
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; for (const p of [b.frequency, b.Q]) try { p.automationRate = 'k-rate'; } catch { /* not settable */ } return b; };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const P = (pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); return p; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const env = (param, at, pts, curve = false) => {
    param.cancelScheduledValues(at); param.setValueAtTime(pts[0][1], at + pts[0][0]);
    for (let i = 1; i < pts.length; i++) { if (curve && pts[i][1] > 0 && pts[i - 1][1] > 0) param.exponentialRampToValueAtTime(pts[i][1], at + pts[i][0]); else param.linearRampToValueAtTime(pts[i][1], at + pts[i][0]); }
  };
  // (white noise, a few seconds of it, made once)
  const noise = (() => { const b = ctx.createBuffer(1, RATE * 3, RATE), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const N = (at, lasts, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = noise; s.playbackRate.value = rate; s.loop = true; s.start(at, Math.random() * 2); s.stop(at + lasts + 0.05); return s; };
  const shaper = (k) => { const w = ctx.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } w.curve = c; return w; };
  // (a short room: the meadow's own air round about, for what is near; `room` is where a voice's air is sent, the
  // world's, except while the Verdict is made: then a room of its own, on the Verdict's bus, so it is carved with it)
  const roomIR = (() => {
    const len = Math.floor(RATE * 1.4), b = ctx.createBuffer(2, len, RATE);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < RATE * 0.012 ? 0.3 : 1); }
    return b;
  })();
  const makeRoom = (to) => { const c = ctx.createConvolver(); c.buffer = roomIR; const g = G(0.32); c.connect(g).connect(to); return c; };
  const roomMix = makeRoom(mixIn);
  let room = roomMix;
  /** Where a place is heard from: how far across (-1 to 1), and how loud for how far (and how late). */
  const place = (p) => {
    if (!p || !camera) return { pan: 0, near: 1, late: 0, far: 0 };
    const m = camera.matrixWorld.elements, dx = p.x - camera.position.x, dy = p.y - camera.position.y, dz = p.z - camera.position.z, d = Math.hypot(dx, dy, dz) || 1;
    return { pan: Math.max(-0.9, Math.min(0.9, (dx * m[0] + dz * m[2]) / d)), near: 1 / (1 + d / 14), late: d / SPEED_OF_SOUND, far: d };
  };
  /** A burst of filtered noise: through a filter swept from f0 to f1 over its length, shaped by an envelope. */
  const hiss = (at, { lasts, f0, f1, q = 1, type = 'bandpass', level, pan = 0, wet = 0.3, rate = 1, curve = 'down' }) => {
    const s = N(at, lasts, rate), f = F(type, f0, q), g = G(0), p = P(pan);
    chain(s, f, g, p, out); if (wet) g.connect(room);
    env(f.frequency, at, [[0, f0], [lasts, Math.max(20, f1)]], true);
    env(g.gain, at, curve === 'swell' ? [[0, 0.0001], [lasts * 0.85, level], [lasts, 0.0001]] : [[0, 0.0001], [0.004, level], [lasts, 0.0001]], true);
  };
  const ring = (at, f, level, lasts, pan = 0) => {
    for (const [k, l] of [[1, 1], [2.76, 0.4], [5.4, 0.18]]) {
      const o = O('sine', f * k), g = G(0), p = P(pan); chain(o, g, p, out); g.connect(room);
      env(g.gain, at, [[0, 0.0001], [0.003, level * l], [lasts / k, 0.0001]], true); o.start(at); o.stop(at + lasts + 0.05);
    }
  };
  const thump = (at, f, level, lasts, pan = 0, drop = 0.5) => {
    const o = O('sine', f), g = G(0), p = P(pan); chain(o, g, p, out);
    env(o.frequency, at, [[0, f * 1.6], [lasts, f * drop]], true); env(g.gain, at, [[0, 0.0001], [0.006, level], [lasts, 0.0001]], true);
    o.start(at); o.stop(at + lasts + 0.05);
  };
  // (embers: four seconds of sparse cracks, some sharp and some soft, made once and looped; never two alike close together)
  let crackleBuf = null;
  const crackle = () => {
    if (crackleBuf) return crackleBuf;
    const len = RATE * 4, b = ctx.createBuffer(1, len, RATE), d = b.getChannelData(0);
    for (let t0 = 0; t0 < len;) {
      t0 += Math.floor(RATE * (0.012 + Math.random() * Math.random() * 0.16));
      const a = Math.random() ** 2.5 * (Math.random() < 0.08 ? 1 : 0.4), n = Math.floor(RATE * (0.0015 + Math.random() * 0.006)), k = 1 / n;
      for (let i = 0; i < n && t0 + i < len; i++) d[t0 + i] += (Math.random() * 2 - 1) * a * Math.exp(-i * k * 4);
    }
    return (crackleBuf = b);
  };
  // (what goes on until it is stopped: the drawn lance's roar, the Court's chord and hiss)
  let draw = null, court = null;
  const stopVoice = (v, over = 0.3) => { if (!v) return; const at = t(); v.g.gain.cancelScheduledValues(at); v.g.gain.setTargetAtTime(0, at, over / 3); for (const s of v.stuff) { try { s.stop(at + over * 2 + 0.05); } catch { /* done */ } } };

  // ---- the duel's sounds (parries, blades, sigils, shards, the phases): every voice here is a one-shot, stopped on
  // the card's clock when it is made, and every node of it let go of when its source has ended (no LFO is ever left
  // running: each is stopped with the voice it moves) ----
  const live = { sigil: 0 }, rnd = (a) => (Math.random() * 2 - 1) * a;
  const after = (src, nodes, then) => { src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch { /* gone */ } } try { src.disconnect(); } catch { /* gone */ } then?.(); }; };
  /** A tone: f0 swept to f1 over its length, through a lowpass if `lp`, rising over `attack` and gone by `lasts`. */
  const tone = (at, { type = 'sine', f0, f1 = f0, level, attack = 0.003, lasts, pan = 0, wet = 0.2, lp = 0, detune = 0 }) => {
    const o = O(type, f0), g = G(0), p = P(pan), f = lp ? F('lowpass', lp, 0.8) : null;
    o.detune.value = detune;
    if (f) chain(o, f, g, p, out); else chain(o, g, p, out);
    if (wet) g.connect(room);
    if (f1 !== f0) env(o.frequency, at, [[0, f0], [lasts, f1]], true);
    env(g.gain, at, [[0, 0.0001], [attack, Math.max(1e-4, level)], [lasts, 0.0001]], true);
    o.start(at); o.stop(at + lasts + 0.05); after(o, f ? [f, g, p] : [g, p]);
    return o;
  };
  /** Filtered noise, as `hiss`, but let go of when done; `swell` rises to its end instead of falling from its start. */
  const breath = (at, { lasts, f0, f1 = f0, q = 1, type = 'bandpass', level, pan = 0, wet = 0.25, rate = 1, swell = false, peak = 0.85 }) => {
    const s = N(at, lasts, rate), f = F(type, f0, q), g = G(0), p = P(pan);
    chain(s, f, g, p, out); if (wet) g.connect(room);
    if (f1 !== f0) env(f.frequency, at, [[0, f0], [lasts, Math.max(20, f1)]], true);
    env(g.gain, at, swell ? [[0, 0.0001], [lasts * Math.min(0.995, peak), Math.max(1e-4, level)], [lasts, 0.0001]] : [[0, 0.0001], [0.003, Math.max(1e-4, level)], [lasts, 0.0001]], true);
    after(s, [f, g, p]);
  };
  /** Struck metal: partials [frequency, level, how long], each a pair a few hertz apart so that it shimmers. */
  const metal = (at, partials, k, pan = 0, wet = 0.35) => {
    for (const [f, l, d] of partials) { tone(at, { f0: f, level: l * k, lasts: d, pan, wet, attack: 0.0015 }); tone(at, { f0: f + 2.5 + f * 0.0012, level: l * k * 0.5, lasts: d * 0.8, pan, wet, attack: 0.0015 }); }
  };
  const boom = (at, f, level, lasts, pan = 0, drop = 0.45) => tone(at, { f0: f * 1.7, f1: f * drop, level, lasts, pan, wet: 0, attack: 0.005 });
  /** Noise driven hard through a lowpass: the body of a crack or a blast. */
  const grit = (at, { lasts, f0 = 1200, f1 = f0, level, pan = 0, drive = 4 }) => {
    const s = N(at, lasts), f = F('lowpass', f0, 1.0), sh = shaper(drive), g = G(0), p = P(pan);
    chain(s, f, sh, g, p, out); g.connect(room);
    if (f1 !== f0) env(f.frequency, at, [[0, f0], [lasts, f1]], true);
    env(g.gain, at, [[0, 0.0001], [0.006, Math.max(1e-4, level)], [lasts, 0.0001]], true);
    after(s, [f, sh, g, p]);
  };

  // (his eclipse, held: a low wind that does not move, and under it two notes a hair apart, beating slowly)
  let drone = null;
  const cues = {
    // the seal broken and the day going: the air drawn out of the meadow, a pressure under it that swells and holds
    hush(o, at, w) {
      sound.still?.(1, 2.4);
      breath(at, { lasts: 3.6, f0: 2400, f1: 300, q: 0.6, type: 'lowpass', level: 0.16, pan: w.pan, wet: 0.5, swell: true });
      tone(at, { f0: 34, f1: 30, level: 0.45, attack: 2.6, lasts: 4.2, wet: 0 });
      tone(at + 0.4, { type: 'triangle', f0: 55, f1: 52, level: 0.12, attack: 2.4, lasts: 4, wet: 0.3, lp: 160 });
    },
    // he is lit: a blow of air out of him that goes over whoever hears it; a roar under it; the crackle of the ground
    // taking fire as the ring runs out
    ignite(o, at, w) {
      const late = Math.min(w.late, 0.08);
      boom(at + late, 48, 0.9, 2.8);
      boom(at + late, 96, 0.35, 0.8);
      grit(at + late, { lasts: 2.4, f0: 900, f1: 120, level: 0.42, pan: w.pan, drive: 6 });
      breath(at + late, { lasts: 1.2, f0: 300, f1: 5200, q: 0.7, level: 0.22, pan: w.pan, wet: 0.5 });
      for (let i = 0; i < 26; i++) { const d = 0.15 + Math.random() * 1.9; hiss(at + late + d, { lasts: 0.03 + Math.random() * 0.04, f0: 2500 + Math.random() * 3000, f1: 1500, q: 2, level: 0.05 * (1 - d / 2.2), pan: rnd(0.8), wet: 0.3 }); }
      metal(at + late + 0.05, [[110, 0.08, 3.2], [233, 0.04, 2.2], [415, 0.02, 1.6]], 1, w.pan, 0.6);
    },
    // and over it, the sound of him burning: a slow roar of air drawn into a fire, and the crackle of embers in it
    // (what a small speaker can carry: the drone under it is felt more than heard)
    drone(o, at) {
      if (drone) return;
      const g = G(0), dg = G(0.07), lp = F('lowpass', 220, 0.7), stuff = [];
      chain(lp, dg, g, out); g.connect(room);
      for (const [f, d] of [[41.2, -4], [41.2, 5], [61.7, 0]]) { const v = O('sawtooth', f); v.detune.value = d; const vg = G(f > 50 ? 0.25 : 0.5); chain(v, vg, lp); v.start(at); stuff.push(v); }
      const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; const nf = F('bandpass', 380, 0.5), ng = G(0.5); chain(n, nf, ng, dg); n.start(at); stuff.push(n);
      const r = ctx.createBufferSource(); r.buffer = noise; r.loop = true; r.playbackRate.value = 0.5;
      const rf = F('bandpass', 520, 0.9), rg = G(0.05), rl = O('sine', 0.31), rd = G(0.02); chain(r, rf, rg, g); chain(rl, rd, rg.gain);
      r.start(at, 0.7); rl.start(at); stuff.push(r, rl);
      const c = ctx.createBufferSource(); c.buffer = crackle(); c.loop = true; const cf = F('highpass', 900, 0.6), cg = G(0.16), cp = P(0);
      chain(c, cf, cg, cp, g); c.start(at); stuff.push(c);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 4);
      drone = { g, stuff };
    },
    droneOff(o) { stopVoice(drone, o.over ?? 3); drone = null; sound.still?.(0, 6); },
    // two fingers flicked: dry, close
    flick(o, at, w) { hiss(at, { lasts: 0.05, f0: 3800, f1: 2400, q: 3, level: 0.12 * w.near, pan: w.pan, wet: 0.1 }); },
    // the shimmer before a slash: the air pulled thin
    shimmer(o, at, w) { hiss(at, { lasts: 0.18, f0: 9000, f1: 6000, q: 4, level: 0.025 * w.near, pan: w.pan, wet: 0.2, curve: 'swell' }); },
    // Rend: the tear, and the ring over it; a heavy one ("great") lower and longer, a building's worth
    cut(o, at, w) {
      const big = o.big ? 1 : 0;
      hiss(at, { lasts: 0.07 + 0.2 * big, f0: 9000, f1: 1200 - 600 * big, q: 1.4, level: (0.35 + 0.3 * big) * w.near, pan: w.pan });
      hiss(at, { lasts: 0.025, f0: 6000, f1: 6000, q: 0.5, type: 'highpass', level: 0.25 * w.near, pan: w.pan, wet: 0 });
      ring(at + 0.005, 2900 - 900 * big + Math.random() * 400, 0.05 * w.near, 0.6 + big, w.pan);
      if (big) thump(at, 70, 0.35 * w.near, 0.6, w.pan);
    },
    // Sunder: the breath first
    inhale(o, at, w) { hiss(at, { lasts: 0.45, f0: 500, f1: 1400, q: 1.5, level: 0.06 * w.near, pan: w.pan, curve: 'swell' }); },
    sunder(o, at, w) {
      hiss(at, { lasts: 0.32, f0: 4200, f1: 260, q: 1.1, level: 0.6 * w.near, pan: w.pan });
      const s = N(at, 0.25), f = F('lowpass', 900, 1.2), sh = shaper(4), g = G(0), p = P(w.pan); chain(s, f, sh, g, p, out);
      env(g.gain, at, [[0, 0.0001], [0.01, 0.28 * w.near], [0.25, 0.0001]], true);
      ring(at, 1300, 0.08 * w.near, 1.1, w.pan); thump(at, 55, 0.6 * w.near, 0.5, w.pan, 0.4);
    },
    // a blow of his body, with the slashes in it
    blow(o, at, w) { thump(at, 90, 0.4 * w.near, 0.18, w.pan, 0.6); hiss(at, { lasts: 0.08, f0: 2500, f1: 600, q: 0.8, level: 0.2 * w.near, pan: w.pan }); },
    // the black flash: space bent at the moment of the blow
    flash(o, at, w) {
      thump(at, 40, 0.9 * w.near, 0.9, w.pan, 0.3);
      const s = N(at, 0.5), f = F('bandpass', 180, 0.8), sh = shaper(12), g = G(0), p = P(w.pan); chain(s, f, sh, g, p, out); g.connect(room);
      env(g.gain, at, [[0, 0.0001], [0.004, 0.5 * w.near], [0.5, 0.0001]], true);
      for (let i = 0; i < 6; i++) hiss(at + i * 0.018 + Math.random() * 0.01, { lasts: 0.03, f0: 7000, f1: 2000, q: 2, level: 0.18 * w.near, pan: w.pan + (Math.random() - 0.5) * 0.4, wet: 0 });
    },
    // the fault: a crack runs out through the ground, and it gives
    fault(o, at, w) {
      for (let i = 0; i < 14; i++) hiss(at + i * 0.022, { lasts: 0.05, f0: 2600 - i * 120, f1: 300, q: 2.5, level: 0.14 * w.near, pan: w.pan + (Math.random() - 0.5) * 0.6 });
      thump(at + 0.08, 48, 0.7 * w.near, 1.1, w.pan, 0.5);
      hiss(at + 0.1, { lasts: 1.6, f0: 400, f1: 80, q: 0.6, type: 'lowpass', level: 0.35 * w.near, pan: w.pan });
    },
    // a step of his, or a glide
    glide(o, at, w) { hiss(at, { lasts: 0.22, f0: 1600, f1: 300, q: 0.7, level: 0.12 * w.near, pan: w.pan }); },
    // the rent in the world
    tear(o, at, w) {
      hiss(at, { lasts: 1.1, f0: 200, f1: 5200, q: 1.2, level: 0.25 * w.near, pan: w.pan, curve: 'swell' });
      thump(at + 1.05, 60, 0.4 * w.near, 0.8, w.pan); ring(at + 1.05, 740, 0.05 * w.near, 2.2, w.pan);
    },
    // his laugh: breath in a rhythm
    laugh(o, at, w) {
      const n = o.long ? 7 : 4;
      for (let i = 0; i < n; i++) { const a = at + i * (0.16 + 0.03 * Math.random()); hiss(a, { lasts: 0.12, f0: 900, f1: 600, q: 3, level: (0.09 - i * 0.006) * w.near, pan: w.pan }); thump(a, 120 - i * 4, 0.05 * w.near, 0.1, w.pan); }
    },
    // the fire kindled: "Kindle"
    kamino(o, at, w) {
      hiss(at, { lasts: 1.2, f0: 150, f1: 1800, q: 0.7, type: 'lowpass', level: 0.45 * w.near, pan: w.pan, curve: 'swell' });
      thump(at, 50, 0.4 * w.near, 1.2, w.pan, 1.2);
    },
    // the arrow drawn: a roar that swells while it is held ("Fūga")
    draw(o, at, w) {
      stopVoice(draw, 0.05);
      const s = N(at, 12), f = F('lowpass', 300, 0.9), sh = shaper(2.5), g = G(0), p = P(w.pan); chain(s, f, sh, g, p, out); g.connect(room);
      const hum = O('sawtooth', 55), hf = F('lowpass', 220, 1.5), hg = G(0.0); chain(hum, hf, hg, g);
      env(g.gain, at, [[0, 0.0001], [0.4, 0.25 * w.near]], true); env(f.frequency, at, [[0, 300], [3, 1800]], true); env(hg.gain, at, [[0, 0.0001], [2.5, 0.4]], true);
      hum.start(at); hum.stop(at + 12);
      draw = { g, stuff: [s, hum] };
    },
    drawEnd() { stopVoice(draw, 0.08); draw = null; },
    // loosed: a whip-crack
    release(o, at, w) {
      stopVoice(draw, 0.04); draw = null;
      hiss(at, { lasts: 0.09, f0: 7000, f1: 900, q: 0.9, level: 0.7 * w.near, pan: w.pan });
      thump(at, 110, 0.5 * w.near, 0.22, w.pan, 0.4);
      hiss(at + 0.04, { lasts: 1.4, f0: 1200, f1: 200, q: 0.7, type: 'lowpass', level: 0.3 * w.near, pan: w.pan });
    },
    // the arrow landing: heard late by the distance; huge, then nothing
    boom(o, at, w) {
      const a = at + w.late, k = Math.max(0.35, w.near * 3);
      thump(a, 32, Math.min(1.2, 1.1 * k), 3.2, w.pan, 0.45);
      const s = N(a, 4), f = F('lowpass', 1800, 0.6), sh = shaper(3), g = G(0), p = P(w.pan); chain(s, f, sh, g, p, out); g.connect(room);
      env(f.frequency, a, [[0, 2400], [4, 160]], true); env(g.gain, a, [[0, 0.0001], [0.02, Math.min(0.9, 0.8 * k)], [4, 0.0001]], true);
      for (let i = 0; i < 10; i++) hiss(a + 0.3 + Math.random() * 2.5, { lasts: 0.4, f0: 2000, f1: 300, q: 0.6, level: 0.08 * k, pan: w.pan + (Math.random() - 0.5) });
    },
    // the domain: a drum, and a chord that will not resolve, and the cuts' hiss under it all, until it ends
    court(o, at, w) {
      stopVoice(court, 0.1);
      thump(at, 46, 0.9, 1.8, 0, 0.6); thump(at + 0.02, 92, 0.35, 0.6, 0);
      const g = G(0); g.connect(out); g.connect(room);
      const stuff = [];
      for (const f of [73.4, 77.8, 110, 116.5, 155.6, 220]) { const osc = O('sawtooth', f), lp = F('lowpass', 700, 0.7), og = G(0.05); chain(osc, lp, og, g); osc.start(at); stuff.push(osc); }
      const s = N(at, 60), hp = F('highpass', 5200, 0.6), sg = G(0.22); chain(s, hp, sg, g); stuff.push(s);
      env(g.gain, at, [[0, 0.0001], [1.4, 0.5]], true);
      court = { g, stuff, sg };
    },
    courtHiss(o) { if (court) court.sg.gain.setTargetAtTime(0.1 + 0.35 * (o.k ?? 1), t(), 0.1); },
    courtEnd() { stopVoice(court, 0.9); court = null; },
    // the Court breaking: stone
    shatter(o, at, w) {
      for (let i = 0; i < 22; i++) { const a = at + Math.random() * 0.9; hiss(a, { lasts: 0.09, f0: 3000 + Math.random() * 3000, f1: 800, q: 4, level: 0.08 * w.near, pan: w.pan + (Math.random() - 0.5) }); }
      thump(at, 50, 0.7 * w.near, 1.4, w.pan, 0.5);
    },
    // the Rift: everything drawn in, then torn through
    gather(o, at, w) { hiss(at, { lasts: 2.4, f0: 60, f1: 900, q: 0.8, type: 'lowpass', level: 0.35, pan: w.pan, curve: 'swell' }); },
    rift(o, at, w) {
      hiss(at, { lasts: 1.6, f0: 12000, f1: 80, q: 0.8, level: 0.95, pan: w.pan });
      thump(at, 30, 1.2, 3.4, w.pan, 0.4);
      ring(at, 520, 0.1, 4, w.pan); ring(at, 1560, 0.05, 3, -w.pan);
    },
    // the Null Veil: a dark hum as a spell dies against him
    veil(o, at, w) { thump(at, 64, 0.35 * w.near, 0.7, w.pan, 0.8); hiss(at, { lasts: 0.6, f0: 300, f1: 80, q: 2, level: 0.2 * w.near, pan: w.pan }); },
    // his Mending closing a wound
    heal(o, at, w) { for (const f of [880, 1320, 1760]) ring(at + Math.random() * 0.1, f, 0.02 * w.near, 1.4, w.pan); },
    // the wheel knocked back: steel and a brake
    jolt(o, at, w) { ring(at, 880, 0.12 * w.near, 0.9, w.pan); hiss(at, { lasts: 0.35, f0: 3200, f1: 500, q: 3, level: 0.3 * w.near, pan: w.pan }); thump(at, 70, 0.4 * w.near, 0.4, w.pan); },
    // what he cut, coming apart after he has gone
    after(o, at, w) { for (let i = 0; i < (o.n ?? 6); i++) cues.cut({ big: Math.random() < 0.2 }, at + i * 0.07 + Math.random() * 0.05, w); },

    // ---- the duel ----
    // a parry: a sharp strike, a cluster of ringing metal between 2 and 4 kHz dying in about 0.6 s, a thump under it, and a glitter of air over it (o.power)
    parry(o, at, w) {
      const k = Math.max(0.3, Math.min(1.5, o.power ?? 1)) * w.near, b = 2240 * (0.96 + Math.random() * 0.08);
      breath(at, { lasts: 0.014, f0: 6500, type: 'highpass', q: 0.5, level: 0.5 * k, pan: w.pan, wet: 0 });
      tone(at, { type: 'triangle', f0: 4400, f1: 1400, level: 0.22 * k, lasts: 0.025, pan: w.pan, wet: 0, attack: 0.001 });
      breath(at, { lasts: 0.07, f0: 3000, f1: 900, q: 0.9, level: 0.28 * k, pan: w.pan });
      metal(at + 0.002, [[b * 0.62, 0.05, 0.7], [b, 0.09, 0.62], [b * 1.183, 0.07, 0.52], [b * 1.402, 0.06, 0.45], [b * 1.597, 0.045, 0.36], [b * 1.79, 0.035, 0.3]], k, w.pan);
      breath(at + 0.01, { lasts: 0.5, f0: 9000, f1: 5200, q: 6, level: 0.045 * k, pan: w.pan, wet: 0.5 });
      boom(at, 82, 0.45 * k, 0.2, w.pan, 0.6);
    },
    // a block: a dull, short clank
    block(o, at, w) {
      const k = Math.max(0.3, Math.min(1.5, o.power ?? 1)) * w.near;
      breath(at, { lasts: 0.09, f0: 1400, f1: 300, type: 'lowpass', q: 0.8, level: 0.35 * k, pan: w.pan, wet: 0.15 });
      metal(at, [[620, 0.08, 0.2], [905, 0.06, 0.16], [1340, 0.04, 0.12], [1710, 0.025, 0.09]], k, w.pan, 0.15);
      boom(at, 70, 0.4 * k, 0.13, w.pan, 0.7);
    },
    // a deflection: a whip, and a ping going off
    deflect(o, at, w) {
      const k = Math.max(0.3, Math.min(1.5, o.power ?? 1)) * w.near, side = w.pan + (Math.random() < 0.5 ? -0.25 : 0.25);
      breath(at, { lasts: 0.11, f0: 9000, f1: 1200, q: 1.2, level: 0.4 * k, pan: w.pan, wet: 0.1 });
      tone(at + 0.004, { f0: 2600, f1: 3300, level: 0.12 * k, lasts: 0.38, pan: side, wet: 0.4, attack: 0.001 });
      tone(at + 0.004, { f0: 7180, f1: 8400, level: 0.03 * k, lasts: 0.15, pan: side, wet: 0.3, attack: 0.001 });
      boom(at, 120, 0.15 * k, 0.07, w.pan);
    },
    // peril: a low ominous thrum, rising, about 0.4 s
    peril(o, at, w) {
      const k = Math.max(0.45, w.near), L = 0.42, g = G(0), trem = G(0.5), lp = F('lowpass', 220, 2.2), p = P(w.pan), lfo = O('sine', 22), depth = G(0.5);
      chain(g, lp, trem, p, out); trem.connect(room);
      chain(lfo, depth); depth.connect(trem.gain);
      env(lfo.frequency, at, [[0, 20], [L, 34]], true); env(lp.frequency, at, [[0, 220], [L, 900]], true);
      env(g.gain, at, [[0, 0.0001], [L * 0.75, 0.22 * k], [L, 0.0001]], true);
      const saws = [52, 55.4, 78].map((f) => { const s = O('sawtooth', f); env(s.frequency, at, [[0, f], [L, f * 1.5]], true); s.connect(g); s.start(at); s.stop(at + L + 0.05); return s; });
      lfo.start(at); lfo.stop(at + L + 0.05);
      after(lfo, [depth]); after(saws[0], [g, lp, trem, p]); after(saws[1], []); after(saws[2], []);
      tone(at, { f0: 40, f1: 62, level: 0.35 * k, lasts: L, attack: L * 0.7, pan: w.pan, wet: 0 });
    },
    // a glint: a tiny high ting
    glint(o, at, w) {
      const f = 5200 * (0.95 + Math.random() * 0.1);
      tone(at, { f0: f, level: 0.06 * w.near, lasts: 0.22, pan: w.pan, wet: 0.4, attack: 0.001 }); tone(at, { f0: f * 1.5, level: 0.025 * w.near, lasts: 0.12, pan: w.pan, wet: 0.4, attack: 0.001 });
    },
    // a blink: the air drawn in to where he was (a soft whoomp), and a hiss of ash after
    blink(o, at, w) {
      breath(at, { lasts: 0.17, f0: 200, f1: 1400, type: 'lowpass', q: 1.2, level: 0.32 * w.near, pan: w.pan, swell: true, wet: 0.3 });
      tone(at, { f0: 55, f1: 130, level: 0.32 * w.near, lasts: 0.19, attack: 0.15, pan: w.pan, wet: 0 });
      breath(at + 0.15, { lasts: 0.4, f0: 3800, f1: 5200, type: 'highpass', q: 0.6, level: 0.05 * w.near, pan: w.pan, wet: 0.3 });
    },
    // a blade lunging: a rising whoosh, and the shing of its edge
    bladeIn(o, at, w) {
      breath(at, { lasts: 0.2, f0: 700, f1: 3800, q: 1.5, level: 0.28 * w.near, pan: w.pan, swell: true, wet: 0.15 });
      tone(at + 0.17, { f0: 3150, f1: 3050, level: 0.05 * w.near, lasts: 0.4, pan: w.pan, wet: 0.4 }); tone(at + 0.17, { f0: 4730, level: 0.025 * w.near, lasts: 0.25, pan: w.pan, wet: 0.4 });
      boom(at + 0.17, 90, 0.18 * w.near, 0.12, w.pan, 0.55);
    },
    // a blade's hum: a swell and away (o.hold seconds, 0.9 if not said; it always ends itself)
    bladeHum(o, at, w) {
      const hold = Math.max(0.2, Math.min(4, o.hold ?? 0.9)), k = w.near;
      for (const [f, l] of [[110, 0.05], [110.8, 0.05]]) tone(at, { type: 'sawtooth', f0: f, f1: f * 1.04, level: l * k, lasts: hold, attack: hold * 0.4, lp: 650, pan: w.pan, wet: 0.2 });
      for (const f of [880, 883.5]) tone(at, { f0: f, level: 0.012 * k, lasts: hold, attack: hold * 0.5, pan: w.pan, wet: 0.3 });
    },
    // a sigil charging: a hum that rises and pulses faster until it goes off (o.delay: how long, s; four at once at most)
    sigil(o, at, w) {
      if (live.sigil >= 4) return;
      const D = Math.max(0.2, Math.min(6, o.delay ?? 1)), k = w.near, f0 = 170 * (0.95 + Math.random() * 0.1);
      const a = O('triangle', f0), b = O('sine', f0 * 2.01), e = G(0), trem = G(0.5), lp = F('lowpass', 900, 1.5), p = P(w.pan), lfo = O('sine', 3), depth = G(0.5);
      const bg = G(0.35); chain(a, e); chain(b, bg, e); chain(e, lp, trem, p, out); trem.connect(room);
      chain(lfo, depth); depth.connect(trem.gain);
      for (const [o2, f] of [[a, f0], [b, f0 * 2.01]]) env(o2.frequency, at, [[0, f], [D, f * 2.2]], true);
      env(lfo.frequency, at, [[0, 3], [D, 17]], true); env(lp.frequency, at, [[0, 500], [D, 3200]], true);
      env(e.gain, at, [[0, 0.0001], [D * 0.92, 0.07 * k], [D, 0.0001]], true);
      for (const s of [a, b, lfo]) { s.start(at); s.stop(at + D + 0.05); }
      live.sigil++;
      after(a, [e, lp, trem, p], () => { live.sigil--; }); after(b, [bg]); after(lfo, [depth]);
      breath(at, { lasts: D, f0: 800, f1: 3000, q: 3, level: 0.02 * k, pan: w.pan, swell: true, wet: 0.3 });
    },
    // a sigil going off
    sigilBoom(o, at, w) {
      const k = w.near;
      boom(at, 45, 0.7 * k, 0.7, w.pan);
      breath(at, { lasts: 0.12, f0: 5000, f1: 800, q: 0.8, level: 0.5 * k, pan: w.pan });
      grit(at, { lasts: 0.4, f0: 1500, f1: 300, level: 0.3 * k, pan: w.pan });
      for (let i = 0; i < 5; i++) breath(at + 0.03 + Math.random() * 0.3, { lasts: 0.05, f0: 4000 + Math.random() * 3000, q: 5, level: 0.05 * k, pan: w.pan + rnd(0.4), wet: 0.3 });
    },
    // a shard thrown: a quick hiss
    shard(o, at, w) {
      breath(at, { lasts: 0.14, f0: 5200 * (0.9 + Math.random() * 0.2), f1: 1600, q: 1.3, level: 0.2 * w.near, pan: w.pan, wet: 0.12 });
      tone(at, { f0: 1800, f1: 900, level: 0.03 * w.near, lasts: 0.05, pan: w.pan, wet: 0 });
    },
    // his posture broken: a heavy, shattering crack, and a thump under it
    postureBreak(o, at, w) {
      const k = Math.max(0.5, w.near);
      breath(at, { lasts: 0.05, f0: 2000, type: 'highpass', q: 0.6, level: 0.6 * k, pan: w.pan, wet: 0.1 });
      breath(at, { lasts: 0.28, f0: 3500, f1: 600, q: 0.9, level: 0.45 * k, pan: w.pan });
      grit(at, { lasts: 0.6, f0: 800, f1: 150, level: 0.4 * k, pan: w.pan, drive: 6 });
      for (let i = 0; i < 18; i++) breath(at + 0.02 + Math.pow(Math.random(), 1.5) * 0.55, { lasts: 0.05, f0: 3000 + Math.random() * 5000, q: 6, level: 0.07 * k, pan: w.pan + rnd(0.5), wet: 0.35 });
      metal(at, [[520, 0.05, 1.0], [1310, 0.04, 0.7], [1990, 0.03, 0.55], [2870, 0.02, 0.4]], k, w.pan);
      boom(at, 38, 0.8 * k, 0.9, w.pan, 0.8);
    },
    // a phase of the fight: a deep roar swelling, and a choir's chord that will not resolve, about 2.5 s (o.n: 2 or 3)
    phase(o, at, w) {
      const n = o.n === 3 ? 3 : 2, k = Math.max(0.6, w.near), L = 2.6;
      // (the roar)
      const s = N(at, L), lp = F('lowpass', 120, 0.9), sh = shaper(2.5), rg = G(0), p = P(w.pan);
      chain(s, lp, sh, rg, p, out); rg.connect(room);
      env(lp.frequency, at, [[0, 120], [L * 0.65, 900], [L, 300]], true); env(rg.gain, at, [[0, 0.0001], [L * 0.62, 0.32 * k], [L, 0.0001]], true);
      after(s, [lp, sh, rg, p]);
      tone(at, { f0: 34, f1: 48, level: 0.5 * k, lasts: L, attack: L * 0.55, pan: w.pan, wet: 0 });
      boom(at, 42, 0.55 * k, 1.4, w.pan, 0.7);
      // (the choir: sawtooth voices, a little apart, through the formants of an open "ah")
      const notes = n === 3 ? [146.8, 155.6, 207.65, 220, 311.1, 329.6] : [146.8, 155.6, 207.65, 293.7];
      const bus = G(1), cg = G(0), cp = P(w.pan), forms = [[700, 6, 1], [1150, 8, 0.6], [2600, 10, 0.35]].map(([f, q, l]) => { const b = F('bandpass', f, q), bg = G(l); chain(bus, b, bg, cg); return [b, bg]; });
      chain(cg, cp, out); cg.connect(room);
      env(cg.gain, at, [[0, 0.0001], [L * 0.5, 1.1 * k], [L * 0.85, 0.9 * k], [L, 0.0001]], true);
      const oscs = [];
      for (const f of notes) for (const dt of [-7, 6]) { const v = O('sawtooth', f); v.detune.value = dt; env(v.detune, at, [[0, dt - 25], [L, dt + 12]]); const vg = G(0.11); chain(v, vg, bus); v.start(at + Math.random() * 0.15); v.stop(at + L + 0.05); oscs.push(v); after(v, [vg]); }
      const last = oscs[oscs.length - 1], was = last.onended;
      last.onended = () => { was?.(); for (const x of [bus, cg, cp, ...forms.flat()]) { try { x.disconnect(); } catch { /* gone */ } } };
    },
    // the counter window open: a short crystalline whoosh
    counter(o, at, w) {
      breath(at, { lasts: 0.28, f0: 1500, f1: 7500, q: 2, level: 0.16 * w.near, pan: w.pan, swell: true, wet: 0.3 });
      [2637, 3136, 3951, 5274].forEach((f, i) => tone(at + 0.08 + i * 0.035, { f0: f, level: 0.04 * w.near, lasts: 0.4, pan: w.pan + (i - 1.5) * 0.15, wet: 0.5, attack: 0.002 }));
    },
  };
  // ---- THE ASHEN VERDICT (king-verdict.js): one cue for each event of the spec, `verdict:<event>`, fired by king.js
  // on its frame (`sound('verdict:<event>', { p, eta })`; o.eta, if given, is the seconds from this event to the next
  // blow (king.js `verdictEta`), read by the warnings, the line, the mark, the gather and the dive; else the spec's frames). Heard as one phrase, 4.8 s:
  //   regard   the meadow holds its breath; his weight settles          kindle  a low ember breath in the forearm
  //   load     a breath drawn sharp through the teeth, the ground straining under him, cut off by the burst
  //   burst    a displacement crack, the air rushing at you             arrive  the front foot planted, heavy
  //   warn:palm      (TELL) an ember-iron tang, F#5, and the air pulled toward his palm, rising to the blow
  //   hit:palm       the palm's concussion, a dull heavy body, the unseen cut's tear and the tang's note rung back
  //   line           (TELL) the ember line in the air: a high singing edge, a semitone of tension climbing in it
  //   warn:crescent  (TELL) two high glints, rising; the edge sings harder
  //   hit:crescent   the edge cut off dead, and the crescent sweeping across you left to right, the line's note struck
  //   leap     a push off the ground, the body going up                 rise    the weight of a big body got up again
  //   mark     (TELL) the ground tone: low, rising a fifth to the dive, three throbs closing in (dash on the third)
  //   gather   the ember drawn into his fists, building                 dive    the air torn by his fall
  //   (the hush: 75 ms before the Verdict lands, everything his and the world's mix cut to nothing)
  //   hit:verdict    the fists into the ground: a crack, the slam, a sub that falls for two seconds, the judgement's bell
  //   impact         what follows it: the fault running out, the fault-fire's roar, stone and ember falling back
  //   end      an exhale; the meadow let go
  // The three warnings sit in three registers, so they are told apart by ear: the palm in the middle (0.5–1.5 kHz),
  // the crescent high (2.3–7 kHz), the Verdict low (40–260 Hz); each warning's note comes back in its own blow. They go
  // the warnings' way, past every duck (`tells`). Everything else goes on the Verdict's own bus into the world's mix,
  // and steps aside when the player answers a blow (below): a slip a little, a perfect slip far, so the answer is heard.
  const VEV = Object.fromEntries(VERDICT.events.map(([f, n]) => [n, sec(f)]));
  const VHIT = Object.fromEntries(VERDICT.hits.map((h) => [h.id, sec(h.frame)]));
  const HUSH = 0.075, THROBS = [0.6, 0.36, 0.16];
  const VTELLS = new Set(['verdict:warn:palm', 'verdict:line', 'verdict:warn:crescent', 'verdict:mark']);
  const vbus = G(1), vcarve = F('lowpass', 20000, 0.5); chain(vbus, vcarve, mixIn);
  let vroom = null;
  /** How loud for how far: the Verdict is fought close, and is heard whole a little way off. */
  const vk = (w) => Math.min(1, 0.45 + 0.75 * w.near);
  // (what is held until a frame ends it: each a gain of its own and an air of its own, cut by `vcut`, and let go of
  // when its longest part could have ended)
  const vheld = {};
  // (a level held now and taken from there; only ever asked for now: a hold laid in the future gives the ramp after
  // it no point to start from, so it would run from the voice's start: a held voice is cut by a stage of its own, below)
  const holdAt = (param, at) => { at = Math.max(at, t()); if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at); else param.cancelScheduledValues(at); param.setValueAtTime(param.value, at); };
  // (`boost`: the voice's own level, free to move; `g`, `gr`: its cut, 1 until the cut and then nothing, so the cut can
  // be laid at any time ahead exactly)
  // Each held voice is heard through a delay of its own (`D`, 0 as it is laid): when his clock is held or slowed
  // (`verdict:clock`, king.js: a hit-stop, stopped or turned-back time, the cold) the delay grows by as much, so that
  // everything the voice laid ahead (its swell, its throbs, its own cut) comes that much later, with the blow; held
  // still, it is silent while it is (`gp`, after the delay), and goes on from where it was.
  const VMAXD = 2.9;
  function vhold(name, at, lasts, build) {
    if (vheld[name]) { vheld[name].cutAt = null; vcut(name, at, 0.004); delete vheld[name]; }
    const boost = G(1), g = G(1), gr = G(1), dl = ctx.createDelay(VMAXD + 0.1), dr = ctx.createDelay(VMAXD + 0.1), gp = G(1), gpr = G(1), was = [out, room], end = ctx.createConstantSource();
    chain(boost, g, dl, gp, out); chain(gr, dr, gpr, room); out = boost; room = gr;
    try { build(); } finally { [out, room] = was; }
    end.offset.value = 0; end.connect(g); end.start(at); end.stop(at + lasts + VMAXD + 0.4);
    const v = { boost, g, gr, dl, dr, gp, gpr, D: 0, cutAt: null, post: false, muted: false };
    end.onended = () => { if (vheld[name] === v) delete vheld[name]; for (const n of [end, boost, g, gr, dl, dr, gp, gpr]) { try { n.disconnect(); } catch { /* gone */ } } };
    return (vheld[name] = v);
  }
  // (a cut laid ahead keeps the voice listed, so that an earlier one, a blow landing sooner, can still come before it.
  // `at` is when it is heard: one laid ahead is laid in the voice's own time, before its delay, so that it is held with
  // the rest of it; one for now is laid after the delay)
  function vcut(name, at = t(), over = 0.006) {
    const v = vheld[name]; if (!v) return;
    at = Math.max(at, t());
    if (v.cutAt != null && at >= v.cutAt) return;
    v.cutAt = at; if (at <= t() + 0.003) delete vheld[name];
    const ahead = at - v.D > t() + 0.02, when = ahead ? at - v.D : at;
    if (!ahead) v.post = true;
    for (const p of ahead ? [v.g.gain, v.gr.gain] : [v.gp.gain, v.gpr.gain]) { holdAt(p, when); p.linearRampToValueAtTime(0, when + over); }
  }
  /** His clock lost `by` s against `real` s of the world's: every held voice is held as much (and the hush laid ahead). */
  function vclock(by, real) {
    const now = t(), rate = 1 - by / Math.max(real, 1e-4);
    for (const [name, v] of Object.entries(vheld)) {
      if (v.post) continue;
      if (v.D + by > VMAXD) { vcut(name, now, 0.06); continue; }
      const D1 = Math.max(0, v.D + by);
      for (const p of [v.dl.delayTime, v.dr.delayTime]) { holdAt(p, now); p.linearRampToValueAtTime(D1, now + real); }
      if (v.cutAt != null) v.cutAt += D1 - v.D;
      v.D = D1;
      // (held, or turned back: a stopped tape is not heard; slowed, it is heard slowed)
      const mute = rate < 0.3;
      if (mute || v.muted) for (const p of [v.gp.gain, v.gpr.gain]) {
        holdAt(p, now);
        if (mute) { p.linearRampToValueAtTime(0, now + 0.008); p.setValueAtTime(0, now + real); p.linearRampToValueAtTime(1, now + real + 0.012); } else p.linearRampToValueAtTime(1, now + 0.012);
      }
      v.muted = mute;
    }
    if (vhush && vhush.at > now + 0.002 && sound.feel?.lane) {
      sound.feel.laneEnd?.(vhush.L, now, 0.005);
      vhush.at += by; vhush.L = sound.feel.lane(vhush.at, 0.05, { a: 0.006, h: HUSH - 0.014, r: 0.006, tag: 'verdict-hush' });
    }
    vclocked += by;
  }
  let vhush = null, vclocked = 0;
  // (for the checks: what each voice is held by, and what it was when each blow came)
  const vstats = { blows: [], get clocked() { return vclocked; } };
  const vblow = (id) => { vstats.blows.push({ id, at: t(), clocked: vclocked, D: Object.fromEntries(Object.entries(vheld).map(([k, v]) => [k, v.D])) }); if (vstats.blows.length > 30) vstats.blows.shift(); };
  /** A tone held, not dying: in over `a`, swelling to `k`× by `hold`, ended by its voice's cut (or by `hold` + 0.25 s). */
  const sing = (at, { f0, f1 = f0, level, a = 0.1, hold, k = 1.4, type = 'sine', pan = 0, wet = 0.25, lp = 0 }) => {
    const o = O(type, f0), g = G(0), p = P(pan), f = lp ? F('lowpass', lp, 0.7) : null;
    if (f) chain(o, f, g, p, out); else chain(o, g, p, out);
    if (wet) g.connect(room);
    if (f1 !== f0) env(o.frequency, at, [[0, f0], [hold, f1]], true);
    env(g.gain, at, [[0, 0.0001], [a, level], [hold, level * k], [hold + 0.25, 0.0001]], true);
    o.start(at); o.stop(at + hold + 0.3); after(o, f ? [f, g, p] : [g, p]);
    return { o, g, f };
  };
  /** Embers crackling for `lasts` s, `level` at their loudest (`swell`: growing to the end). */
  const embers = (at, lasts, level, { pan = 0, hp = 1100, swell = false, rate = 1 } = {}) => {
    const s = ctx.createBufferSource(), f = F('highpass', hp, 0.6), g = G(0), p = P(pan);
    s.buffer = crackle(); s.loop = true; s.playbackRate.value = rate; chain(s, f, g, p, out); g.connect(room);
    env(g.gain, at, swell ? [[0, 0.0001], [lasts * 0.92, level], [lasts, 0.0001]] : [[0, 0.0001], [0.05, level], [lasts, 0.0001]], true);
    s.start(at, Math.random() * 3); s.stop(at + lasts + 0.05); after(s, [f, g, p]);
  };
  /** A recording made here once (a buffer), played: through a lowpass if `lp`. */
  const play = (at, b, { level, rate = 1, pan = 0, lp = 0 }) => {
    const s = ctx.createBufferSource(), g = G(level), p = P(pan), f = lp ? F('lowpass', lp, 0.7) : null;
    s.buffer = b; s.playbackRate.value = rate; if (f) chain(s, f, g, p, out); else chain(s, g, p, out); g.connect(room);
    s.start(at); after(s, f ? [f, g, p] : [g, p]); return s;
  };
  // (made once, the first time the Verdict is heard, not in the middle of it: the fault running out through the
  // ground, a run of cracks each a few ms, quick at first and thinning; and the debris, stone and ember falling back
  // over two and a half seconds, a few heavy knocks among many small)
  let faultBuf = null, debrisBuf = null;
  const onePole = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / RATE);
  function vbuffers() {
    if (faultBuf) return;
    const L1 = Math.floor(RATE * 1.3); faultBuf = ctx.createBuffer(2, L1, RATE);
    const a = faultBuf.getChannelData(0), b = faultBuf.getChannelData(1);
    for (let i = 0; i < 46; i++) {
      const t0 = Math.floor(RATE * (0.95 * Math.pow(i / 46, 1.5) + 0.006 * Math.random())), n = Math.floor(RATE * (0.002 + 0.007 * Math.random())), amp = (0.35 + 0.65 * Math.random()) * Math.pow(1 - i / 52, 1.4), side = Math.random(), k = onePole(1800 + 5000 * Math.random());
      let y = 0, prev = 0;
      for (let j = 0; j < n && t0 + j < L1; j++) { y += k * (Math.random() * 2 - 1 - y); const v = (y - prev * 0.6) * amp * Math.exp((-4 * j) / n); prev = y; a[t0 + j] += v * (1 - side * 0.7); b[t0 + j] += v * (0.3 + side * 0.7); }
    }
    const L2 = Math.floor(RATE * 2.7); debrisBuf = ctx.createBuffer(2, L2, RATE);
    const c = debrisBuf.getChannelData(0), d = debrisBuf.getChannelData(1);
    for (let i = 0; i < 70; i++) {
      const s = 0.12 + 2.3 * Math.pow(Math.random(), 1.7), t0 = Math.floor(RATE * s), big = Math.random() < 0.12, n = Math.floor(RATE * (big ? 0.03 : 0.004 + 0.01 * Math.random()));
      const amp = (big ? 1 : 0.25 + 0.45 * Math.random()) * Math.pow(1 - s / 2.7, 1.6), k = onePole(big ? 700 : 1500 + 4000 * Math.random()), side = Math.random();
      let y = 0;
      for (let j = 0; j < n && t0 + j < L2; j++) { y += k * (Math.random() * 2 - 1 - y); const v = y * amp * Math.exp((-5 * j) / n) * (big ? 2.2 : 1); c[t0 + j] += v * (1.2 - side); d[t0 + j] += v * (0.2 + side); }
      if (big) { const f = 70 + 60 * Math.random(); for (let j = 0; j < RATE * 0.09 && t0 + j < L2; j++) { const v = 0.6 * amp * Math.sin((2 * Math.PI * f * j) / RATE) * Math.exp(-j / (RATE * 0.025)); c[t0 + j] += v; d[t0 + j] += v; } }
    }
    for (const B of [faultBuf, debrisBuf]) { let p = 0; for (let ch = 0; ch < 2; ch++) for (const v of B.getChannelData(ch)) p = Math.max(p, Math.abs(v)); if (p > 0) for (let ch = 0; ch < 2; ch++) { const x = B.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] *= 0.9 / p; } }
  }

  // ---- the player's answers to a blow of the Verdict: the Verdict steps aside so the answer is heard (the feel lab's
  // slip and perfect slip, src/feel/sfx.js, or, without it, his own `counter` cue). A slip: the Verdict's bus 4 dB down
  // and its top above 2.5 kHz taken off, for a breath. A perfect slip: far down and dulled to below 800 Hz for as long
  // as stopped time holds (with the feel lab on, its own duck already takes the world down: then less of ours), and the
  // Verdict's aftermath cut short, so that when time comes back it does not come back with it; the fault-fire gutters.
  let vlastHit = null, vanswer = null, vbroken = -9;
  function vanswerTo(kind, hit, at) {
    if (hit.answered) return; hit.answered = kind;
    const perfect = kind === 'perfect', owned = feelBus.owns(perfect ? 'perfectSlip' : 'slip');
    // (the palm's and the crescent's perfect slips are short, as the feel lab keeps them: the next blow is coming)
    const big = perfect && hit.id === 'verdict';
    const depth = perfect ? (owned ? 0.6 : 0.3) : 0.62, top = perfect ? 800 : 2500, hold = big ? 0.6 : perfect ? 0.16 : 0.12, back = big ? 0.5 : 0.25;
    const g = vbus.gain, f = vcarve.frequency;
    for (const p of [g, f]) holdAt(p, at);
    g.linearRampToValueAtTime(depth, at + 0.01); g.setValueAtTime(depth, at + hold); g.linearRampToValueAtTime(1, at + hold + back);
    f.exponentialRampToValueAtTime(top, at + 0.01); f.setValueAtTime(top, at + hold); f.exponentialRampToValueAtTime(20000, at + hold + back);
    if (!perfect) {
      // (an ordinary slip, with no feel lab to say it: his blow going past you, a rush and away)
      if (!owned) { out = mixIn; breath(at, { lasts: 0.2, f0: 3400, f1: 700, q: 1.1, level: 0.12, pan: hit.pan + 0.3, wet: 0.15 }); }
      return;
    }
    if (!big) return;
    // (the Verdict broken: its aftermath let go of under the stopped time, and the fire guttering out after it)
    vcut('tail', at + 0.05, 0.3);
    out = vbus; room = vroom ?? roomMix;
    try {
      breath(at + hold + 0.05, { lasts: 0.7, f0: 1600, f1: 180, type: 'lowpass', q: 1.4, level: 0.14, pan: hit.pan });
      embers(at + hold + 0.05, 0.6, 0.12, { pan: hit.pan, hp: 1800, rate: 0.7 });
    } finally { out = mixIn; room = roomMix; }
  }
  function vanswered(kind) {
    const now = t(); vanswer = { kind, at: now };
    if (vlastHit && now - vlastHit.at < 0.25 && now - vlastHit.at > -0.05) vanswerTo(kind, vlastHit, Math.max(now, vlastHit.at));
  }
  feelBus.on('slip', () => vanswered('slip'));
  feelBus.on('perfectSlip', () => vanswered('perfect'));
  /** A blow of the Verdict lands now: an answer said a moment before it is honoured on its frame. */
  const vhit = (id, at, w) => { vlastHit = { id, at, pan: w.pan * 0.5 }; if (vanswer && at - vanswer.at < 0.2 && at >= vanswer.at - 0.01) { const k = vanswer.kind; queueMicrotask(() => vanswerTo(k, vlastHit, at)); } };

  Object.assign(cues, {
    'verdict:regard'(o, at, w) {
      vbuffers();
      const k = vk(w), pn = w.pan * 0.5;
      sound.still?.(1, 0.8);
      boom(at, 50, 0.28 * k, 0.42, pn, 0.55);
      breath(at + 0.01, { lasts: 0.32, f0: 900, f1: 240, type: 'lowpass', q: 0.7, level: 0.12 * k, pan: pn, wet: 0.2 });
      breath(at + 0.05, { lasts: 0.24, f0: 1900, f1: 1100, q: 1.2, level: 0.03 * k, pan: pn, wet: 0.2 });
    },
    'verdict:kindle'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      breath(at, { lasts: 0.75, f0: 160, f1: 1100, type: 'lowpass', q: 0.9, level: 0.15 * k, pan: pn, swell: true, peak: 0.7, wet: 0.35 });
      tone(at, { f0: 52, f1: 60, level: 0.13 * k, attack: 0.45, lasts: 0.85, wet: 0, pan: pn });
      embers(at + 0.12, 0.9, 0.09 * k, { pan: pn });
      breath(at + 0.1, { lasts: 0.55, f0: 3200, f1: 4200, q: 3, level: 0.016 * k, swell: true, pan: pn, wet: 0.3 });
    },
    'verdict:load'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5, e = VEV.burst - VEV.load; // (cut by the burst; o.eta is to the palm)
      vhold('load', at, e + 0.1, () => {
        breath(at, { lasts: e, f0: 700, f1: 2800, q: 1.6, level: 0.15 * k, swell: true, peak: 0.97, pan: pn, wet: 0.15 });
        tone(at, { type: 'sawtooth', f0: 34, f1: 41, level: 0.22 * k, attack: e * 0.85, lasts: e + 0.05, lp: 170, wet: 0, pan: pn });
        breath(at, { lasts: e, f0: 110, f1: 170, q: 5, level: 0.3 * k, swell: true, peak: 0.95, wet: 0, pan: pn });
        for (let i = 0; i < 5; i++) breath(at + 0.05 + Math.random() * e * 0.85, { lasts: 0.025, f0: 1800 + Math.random() * 1800, q: 4, level: 0.035 * k, pan: pn + rnd(0.3), wet: 0.2 });
      });
    },
    'verdict:burst'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      vcut('load', at, 0.004);
      breath(at, { lasts: 0.008, f0: 1500, type: 'highpass', q: 0.5, level: 0.7 * k, pan: pn, wet: 0 });
      boom(at, 62, 0.7 * k, 0.45, pn, 0.45);
      grit(at, { lasts: 0.32, f0: 2200, f1: 180, level: 0.3 * k, pan: pn, drive: 5 });
      breath(at + 0.01, { lasts: 0.25, f0: 500, f1: 2600, q: 0.9, level: 0.22 * k, swell: true, peak: 0.9, pan: pn * 0.4, wet: 0.1 });
      for (let i = 0; i < 6; i++) breath(at + 0.02 + Math.random() * 0.25, { lasts: 0.03, f0: 1500 + Math.random() * 2500, q: 4, level: 0.04 * k, pan: pn + rnd(0.4), wet: 0.25 });
    },
    'verdict:warn:palm'(o, at, w) {
      const e = o.eta ?? VHIT.palm - VEV['warn:palm'];
      vhold('palmWarn', at, e + 0.1, () => {
        breath(at, { lasts: 0.012, f0: 2500, q: 1.5, level: 0.16, pan: w.pan, wet: 0 });
        metal(at, [[740, 0.14, 0.34], [1110, 0.06, 0.24], [1480, 0.04, 0.16]], 1, w.pan, 0.15);
        breath(at + 0.06, { lasts: e - 0.06, f0: 380, f1: 1300, q: 2.2, level: 0.16, swell: true, peak: 0.97, pan: w.pan, wet: 0 });
      });
    },
    'verdict:arrive'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      boom(at, 46, 0.36 * k, 0.32, pn, 0.5);
      breath(at, { lasts: 0.2, f0: 1200, f1: 300, type: 'lowpass', q: 0.7, level: 0.1 * k, pan: pn, wet: 0.2 });
    },
    'verdict:hit:palm'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      vblow('palm');
      vcut('palmWarn', at, 0.004); vhit('palm', at, w);
      breath(at, { lasts: 0.01, f0: 1800, type: 'highpass', q: 0.5, level: 0.6 * k, pan: pn, wet: 0 });
      boom(at, 58, 0.85 * k, 0.55, pn, 0.45);
      grit(at, { lasts: 0.22, f0: 1400, f1: 220, level: 0.36 * k, pan: pn, drive: 6 });
      breath(at + 0.008, { lasts: 0.34, f0: 4200, f1: 260, q: 1.1, level: 0.36 * k, pan: pn });
      metal(at + 0.004, [[740, 0.05, 0.9], [1480, 0.025, 0.5]], k, pn, 0.4);
      breath(at + 0.02, { lasts: 0.55, f0: 2400, f1: 400, type: 'lowpass', q: 0.7, level: 0.14 * k, pan: pn, wet: 0.4 });
      embers(at + 0.03, 0.6, 0.07 * k, { pan: pn });
    },
    'verdict:line'(o, at, w) {
      const e = o.eta ?? VHIT.crescent - VEV.line;
      vhold('line', at, e + 0.3, () => {
        sing(at, { f0: 2349, f1: 2489, level: 0.04, a: 0.12, hold: e, k: 1.3, pan: w.pan, wet: 0.25 });
        sing(at, { f0: 2362, f1: 2503, level: 0.03, a: 0.14, hold: e, k: 1.3, pan: w.pan, wet: 0.25 });
        sing(at, { f0: 4698, f1: 4978, level: 0.008, a: 0.2, hold: e, k: 1.6, pan: w.pan, wet: 0.25 });
        breath(at, { lasts: e + 0.05, f0: 6000, f1: 7500, q: 3, level: 0.016, swell: true, peak: 0.95, pan: w.pan, wet: 0.2 });
      });
    },
    'verdict:warn:crescent'(o, at, w) {
      const e = o.eta ?? VHIT.crescent - VEV['warn:crescent'], L = vheld.line;
      // (on the line's own time: it may have been held)
      if (L) { L.boost.gain.setValueAtTime(1, Math.max(t(), at - L.D)); L.boost.gain.linearRampToValueAtTime(1.6, Math.max(t() + 0.01, at + e - L.D)); }
      vhold('crescentWarn', at, e + 0.1, () => {
        tone(at, { f0: 4186, level: 0.1, lasts: 0.16, attack: 0.001, wet: 0.3, pan: w.pan });
        tone(at, { f0: 6272, level: 0.028, lasts: 0.09, attack: 0.001, wet: 0.3, pan: w.pan });
        tone(at + 0.075, { f0: 4699, level: 0.095, lasts: 0.22, attack: 0.001, wet: 0.3, pan: w.pan });
        tone(at + 0.075, { f0: 7040, level: 0.025, lasts: 0.12, attack: 0.001, wet: 0.3, pan: w.pan });
      });
    },
    'verdict:hit:crescent'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      vblow('crescent');
      vcut('line', at, 0.003); vcut('crescentWarn', at, 0.004); vhit('crescent', at, w);
      breath(at, { lasts: 0.025, f0: 6000, type: 'highpass', q: 0.5, level: 0.4 * k, pan: pn, wet: 0 });
      // (the crescent sweeping across, a spinning backhand seven metres wide: left to right)
      const s = N(at, 0.4), f = F('bandpass', 7000, 1.1), g = G(0), p = P(-0.8);
      chain(s, f, g, p, out); g.connect(room);
      env(f.frequency, at, [[0, 7000], [0.34, 900]], true); env(g.gain, at, [[0, 0.0001], [0.015, 0.5 * k], [0.36, 0.0001]], true); env(p.pan, at, [[0, -0.8], [0.3, 0.8]]);
      after(s, [f, g, p]);
      metal(at + 0.004, [[2489, 0.05, 1.0], [2489 * 2.76, 0.014, 0.4]], k, pn, 0.5);
      boom(at, 75, 0.45 * k, 0.25, pn, 0.5);
      grit(at, { lasts: 0.18, f0: 3000, f1: 600, level: 0.16 * k, pan: pn });
    },
    'verdict:leap'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      boom(at, 44, 0.42 * k, 0.45, pn, 0.5);
      grit(at, { lasts: 0.2, f0: 700, f1: 150, level: 0.22 * k, pan: pn });
      breath(at + 0.03, { lasts: 0.32, f0: 250, f1: 1500, type: 'lowpass', q: 0.8, level: 0.15 * k, pan: pn, wet: 0.2 });
    },
    'verdict:mark'(o, at, w) {
      const e = o.eta ?? VHIT.verdict - VEV.mark, end = Math.max(0.05, e - HUSH);
      vhold('mark', at, e + 0.1, () => {
        // (the ground tone: two saws a hair apart rising a fifth, A1 to E2, opening as it climbs; a sine under them.
        // It pumps with the throbs: drawn back just before each, and pushed on it, so the three are felt as beats)
        const lp = F('lowpass', 150, 1.2), g = G(0), p = P(w.pan); chain(lp, g, p, out);
        env(lp.frequency, at, [[0, 150], [end, 520]], true);
        const base = (s) => 0.09 + 0.08 * Math.min(1, s / end), pts = [[0, 0.0001], [0.06, base(0.06)]];
        for (const d of THROBS) { const s = Math.max(0.07, e - d); if (s > end) continue; pts.push([s - 0.035, base(s) * 0.4], [s + 0.006, base(s) * 1.6], [s + 0.09, base(s)]); }
        pts.push([end, base(end)], [end + 0.2, 0]);
        env(g.gain, at, pts.sort((x, y) => x[0] - y[0]));
        const saws = [-6, 6].map((d) => { const v = O('sawtooth', 41.2); v.detune.value = d; env(v.frequency, at, [[0, 41.2], [end, 61.7]], true); v.connect(lp); v.start(at); v.stop(at + end + 0.25); return v; });
        after(saws[0], [lp, g, p]); after(saws[1], []);
        tone(at, { f0: 41.2, f1: 61.7, level: 0.12, attack: end * 0.9, lasts: end + 0.15, wet: 0, pan: w.pan });
        breath(at, { lasts: end, f0: 90, f1: 260, q: 3, level: 0.12, swell: true, peak: 0.98, pan: w.pan, wet: 0.1 });
        // (three throbs closing in: a sub knock, a knock at 260 Hz for a small speaker, and the crack of the ground at
        // its front; each louder than the last)
        for (const [i, d] of THROBS.entries()) {
          const a2 = at + Math.max(0, e - d), l = 0.7 + 0.2 * i;
          boom(a2, 58, 0.36 * l, 0.14, w.pan, 0.6);
          breath(a2, { lasts: 0.075, f0: 260, q: 2.5, level: 0.55 * l, pan: w.pan, wet: 0.1 });
          breath(a2, { lasts: 0.018, f0: 1100, q: 2, level: 0.12 * l, pan: w.pan, wet: 0 });
        }
      });
      vcut('mark', at + end, 0.006);
    },
    'verdict:gather'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5, e = o.eta ?? VHIT.verdict - VEV.gather, end = Math.max(0.05, e - HUSH);
      vhold('gather', at, e + 0.1, () => {
        breath(at, { lasts: end + 0.01, f0: 220, f1: 2600, type: 'lowpass', q: 1.1, level: 0.38 * k, swell: true, peak: 0.99, pan: pn, wet: 0.3 });
        embers(at, end + 0.01, 0.2 * k, { pan: pn, swell: true });
        sing(at, { type: 'sawtooth', f0: 123.5, f1: 185, level: 0.025 * k, a: 0.2, hold: end, k: 2.5, lp: 900, pan: pn, wet: 0.2 });
      });
      vcut('gather', at + end, 0.006);
    },
    'verdict:dive'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5, e = o.eta ?? VHIT.verdict - VEV.dive, h = at + Math.max(0, e - HUSH);
      vhold('dive', at, e + 0.1, () => {
        breath(at, { lasts: Math.max(0.05, e - HUSH), f0: 400, f1: 3200, q: 0.8, level: 0.42 * k, swell: true, peak: 0.995, pan: pn, wet: 0.1 });
        tone(at, { f0: 140, f1: 70, level: 0.2 * k, attack: Math.max(0.03, e - HUSH - 0.02), lasts: Math.max(0.05, e - HUSH), wet: 0, pan: pn });
      });
      // the hush: his own cut to nothing, and the world's mix taken down 26 dB, for the 70 ms before the Verdict lands
      for (const n of ['mark', 'gather', 'dive']) vcut(n, h, 0.006);
      const L = sound.feel?.lane?.(h, 0.05, { a: 0.006, h: HUSH - 0.014, r: 0.006, tag: 'verdict-hush' });
      vhush = L ? { at: h, L } : null;
    },
    // his clock held or slowed (king.js, every frame it is): what is laid ahead is held with it
    'verdict:clock'(o) { vclock(o.by ?? 0, o.real ?? 1 / 60); },
    // VERDICT BROKEN (king.js says it on the dive's frame, before the blow, when the player slipped it perfectly):
    // the blow still lands, but badly; its bell and its aftermath are not given (`hit:verdict`, `impact` read it)
    'verdict:broken'(o, at) { vbroken = at; },
    // the Verdict cut off (he was knocked out of it): what is held let go, the hush taken back, the meadow let go
    'verdict:cancel'(o, at) {
      for (const n of Object.keys(vheld)) vcut(n, at, n === 'tail' ? 0.4 : 0.06);
      vhush = null;
      sound.feel?.laneEnd?.('verdict-hush', at, 0.02);
      if (!drone) sound.still?.(0, 2);
    },
    'verdict:hit:verdict'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5, broken = Math.abs(at - vbroken) < 0.1;
      vblow('verdict'); vhush = null;
      for (const n of ['mark', 'gather', 'dive']) vcut(n, at, 0.004);
      sound.feel?.laneEnd?.('verdict-hush', at, 0.004);
      vhit('verdict', at, w);
      breath(at, { lasts: 0.012, f0: 700, type: 'highpass', q: 0.5, level: 0.95 * k, pan: pn, wet: 0 });
      breath(at, { lasts: 0.04, f0: 2200, q: 0.8, level: 0.45 * k, pan: pn, wet: 0 });
      boom(at, 50, 1.05 * k, 2.0, pn, 0.42);
      tone(at, { f0: 41.2, f1: 30, level: 0.6 * k, attack: 0.004, lasts: 2.4, wet: 0, pan: pn });
      grit(at, { lasts: 0.75, f0: 2600, f1: 140, level: 0.6 * k, pan: pn, drive: 7 });
      // (the judgement's bell: the mark's top note, E2, rung in the ground, low and inharmonic; not when it is broken)
      if (!broken) metal(at + 0.006, [[123.5, 0.09, 2.2], [247, 0.05, 1.6], [341, 0.035, 1.2], [667, 0.018, 0.8]], k, pn, 0.5);
    },
    'verdict:impact'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      vbuffers();
      // (broken: he lands badly, a grinding skid of his weight in the ground, and nothing rises from it)
      if (Math.abs(at - vbroken) < 0.1) { grit(at + 0.03, { lasts: 0.45, f0: 500, f1: 90, level: 0.2 * k, pan: pn, drive: 3 }); return; }
      vhold('tail', at, 3, () => {
        play(at + 0.01, faultBuf, { level: 0.34 * k, pan: pn });
        breath(at + 0.02, { lasts: 1.7, f0: 1800, f1: 260, type: 'lowpass', q: 0.8, level: 0.26 * k, pan: pn, wet: 0.4 });
        grit(at + 0.05, { lasts: 2.1, f0: 320, f1: 70, level: 0.24 * k, pan: pn, drive: 3 });
        embers(at + 0.08, 2.4, 0.16 * k, { pan: pn, hp: 900 });
        play(at + 0.1, debrisBuf, { level: 0.3 * k, pan: pn, lp: 6000 });
      });
    },
    'verdict:rise'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5, e = VEV.end - VEV.rise;
      tone(at, { type: 'sawtooth', f0: 33, f1: 40, level: 0.16 * k, attack: e * 0.5, lasts: e, lp: 150, wet: 0, pan: pn });
      breath(at, { lasts: e * 0.85, f0: 300, f1: 1100, type: 'lowpass', q: 0.8, level: 0.08 * k, swell: true, peak: 0.6, pan: pn, wet: 0.3 });
      for (let i = 0; i < 4; i++) breath(at + 0.05 + Math.random() * 0.35, { lasts: 0.04, f0: 500 + Math.random() * 900, q: 2.5, level: 0.05 * k, pan: pn + rnd(0.3), wet: 0.2 });
      boom(at + e * 0.75, 46, 0.42 * k, 0.4, pn, 0.5);
      breath(at + e * 0.75, { lasts: 0.18, f0: 1000, f1: 300, type: 'lowpass', q: 0.7, level: 0.08 * k, pan: pn, wet: 0.2 });
    },
    'verdict:end'(o, at, w) {
      const k = vk(w), pn = w.pan * 0.5;
      for (const n of Object.keys(vheld)) if (n !== 'tail') vcut(n, at, 0.1);
      breath(at, { lasts: 0.7, f0: 900, f1: 200, type: 'lowpass', q: 0.7, level: 0.06 * k, pan: pn, wet: 0.3 });
      if (!drone) sound.still?.(0, 3);
    },
  });

  // (o.delay is when a cue starts, but for these it is how long the cue lasts: they start at once)
  const LASTS = new Set(['sigil']);
  // (his warnings: heard past every duck)
  const TELLS = new Set(['peril', 'glint']);
  return {
    cue(what, o = {}) {
      const c = cues[what]; if (!c) return;
      if ((TELLS.has(what) || VTELLS.has(what)) && sound.feel?.tells) out = sound.feel.tells;
      // (the rest of the Verdict on its own bus, with its own air, so that it can step aside for the player's answer)
      else if (what.startsWith('verdict:')) { out = vbus; room = vroom ??= makeRoom(vbus); }
      try { c(o, t() + (LASTS.has(what) ? 0 : o.delay ?? 0), place(o.p)); } catch (e) { console.warn('king sound:', what, e?.message ?? e); } finally { out = mixIn; room = roomMix; }
    },
    vstats,
    stop() { stopVoice(draw, 0.1); stopVoice(court, 0.3); stopVoice(drone, 0.5); draw = court = drone = null; for (const n of Object.keys(vheld)) vcut(n, t(), 0.1); sound.still?.(0, 3); },
  };
}

// (for the look-tool, tools/king-fx-look.mjs: reached from the built page only when it is opened with ?fxtest, to be
// played into a sound card of its own that is never heard)
if (typeof window !== 'undefined' && typeof location !== 'undefined' && /[?&]fxtest\b/.test(location.search)) window.__kingSoundTest = createKingSound;

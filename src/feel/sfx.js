// The feel lab's sound kit: what each answer of a fight sounds like (AUDIOVISUAL-LANGUAGE.md §3, §4, §5).
//
// Registered with the director as kit cues (`director.kit(name, fn)`); its recipes (recipes.js) name them with an
// offset. Each cue is handed `{ k, delay, event, ctx, ...o }` and lays its layers on the sound card's own clock:
//   transient (0) · body (+10 to 30 ms) · sub (on the picture's impact frame) · tail
// Everything is made the way sound.js makes things (tones and filtered noise, made at the moment they are wanted),
// with the recordings of public/audio laid over where they are there (MISSING_ASSETS.md); without them each cue
// still sounds, from its own parts.
//
// The grammar it keeps:
//   - each answer has its own signature: a slip, an airy rush and a click; the perfect slip, the world dropping into
//     stopped time (a sub on the switch frame, the world thinned to a high-passed tail, one dry clock tick); the
//     counter, time snapping back (the hit, then a reversed-cymbal inhale onto a sharp click); quench, a hiss and a
//     crack; a turn, a bright reversed ring; a sever, a tearing chord; a break, silence and then glass and stone; a
//     great impact, a near-silent beat, then everything, and a long tail.
//   - ordinary and exceptional differ in layers and loudness, not length: a dash ~-26 dBFS at its peak, a plain slip
//     ~-19, a perfect slip ~-6 with a sub under it (+13 dB), a counter, break or great impact up to the limiter.
//   - silence is a technique (the pre-impact hush on a heavy blow, the beat before a break or a catastrophe), but a
//     warning is never hidden: his warnings reach the mix past every duck (sound.feel.tells, king-sound.js).
//   - player-centred: no distance, no speed-of-sound delay.
//   - voices: tier 2 at most 8 at once, tier 3/4 at most 12 (each cue's count is in its comment).
// No one on the team can hear: every level here was set from renders (tools/feel-hear.mjs) and waits for ears.
import { feelBus } from './bus.js';

// (how much later a picture is seen than it is drawn: a frame, and the compositor's; the sound card's lead beyond it
// is taken off a cue laid ahead (a delay), so what is pre-timed is heard with what is seen)
const DISPLAY = 0.025;
const dB = (d) => Math.pow(10, d / 20);
/** Each cue's level, dB (0: its loudest layer near full scale before the limiter). One place to tune by ear; live in
 *  the page as `lab.feelSfx.levels`. The ladder, by momentary loudness heard alone (tools/feel-hear.mjs): a dash
 *  ~-36 LUFS, a plain slip ~-29, a perfect slip ~-19, a counter ~-13, a break or a catastrophe ~-9 (at the limiter). */
export const LEVELS = {
  feelWhoosh: -14, feelSlip: -12, feelTick: -4, feelTickRing: 3, feelCounter: 0, feelQuench: -3, feelShatter: -5,
  feelTurn: -4, feelSever: -6, feelRing: -30, feelBreak: -3, feelGlint: -26, feelBoom: -2, feelUnmake: -3,
};

export function registerSfx(director, sound) {
  const S = sound?.feel;
  if (!S || !director) return null;
  const ctx = sound.ctx, RATE = ctx.sampleRate, bus = S.bus;
  const now = () => ctx.currentTime;
  const R = Math.random;
  const levels = { ...LEVELS }, lv = (name) => dB(levels[name] ?? 0);
  /** When a cue's layer at `d` s after the director fired should start, on the sound card's clock. */
  const when = (d = 0) => {
    const t0 = now();
    if (!(d > 0)) return t0;
    return t0 + Math.max(0, d - Math.max(0, (sound.lead ?? 0) - DISPLAY));
  };

  // ---- the parts (as sound.js: a gain, a filter, a tone, a pan, in a row)
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const P = (pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); return p; };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return S.track(o); };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  /** A level over time: [[s after `at`, value], ...]; `curve`: falling away as sounds do. */
  const env = (param, at, pts, curve = true) => {
    param.cancelScheduledValues(at);
    param.setValueAtTime(Math.max(curve ? 0.0001 : 0, pts[0][1]), at + pts[0][0]);
    for (let i = 1; i < pts.length; i++) { const v = pts[i][1], w = at + pts[i][0]; if (curve && v > 0 && pts[i - 1][1] > 0) param.exponentialRampToValueAtTime(v, w); else param.linearRampToValueAtTime(v, w); }
  };
  /** Noise (white, pink, brown), from `at` for `lasts` s. */
  const N = (kind, at, lasts) => { const s = S.track(ctx.createBufferSource()); s.buffer = S.noise(kind); s.loop = true; s.start(at, R() * 2.5); s.stop(at + lasts + 0.02); return s; };
  /** One of the buffers made here, once. */
  const B = (b, at, { gain = 1, rate = 1, from = 0, to = bus, pan = 0, until = 0 } = {}) => {
    const s = S.track(ctx.createBufferSource()), g = G(gain); s.buffer = b; s.playbackRate.value = rate;
    chain(s, g, P(pan), to); s.start(at, from); if (until) s.stop(until); return s;
  };
  /** A tone: from f0 to f1 over its length, struck (attack `a` s) and dying (`lasts` s). */
  const tone = (at, { f0, f1 = f0, type = 'sine', level, a = 0.003, lasts, to = bus, pan = 0, glide = lasts }) => {
    const o = O(type, f0), g = G(0);
    if (f1 !== f0) env(o.frequency, at, [[0, f0], [glide, f1]]);
    env(g.gain, at, [[0, 0.0001], [a, level], [lasts, 0.0001]]);
    chain(o, g, P(pan), to); o.start(at); o.stop(at + lasts + 0.02);
    return { o, g };
  };
  /** A burst of filtered noise: its filter swept f0 to f1, struck (`a`) and dying (`lasts`); `swell`: grows to its end. */
  const burst = (at, { kind = 'white', type = 'bandpass', f0, f1 = f0, q = 0.8, level, a = 0.002, lasts, to = bus, pan = 0, swell = false }) => {
    const s = N(kind, at, lasts), f = F(type, f0, q), g = G(0);
    if (f1 !== f0) env(f.frequency, at, [[0, f0], [lasts, f1]]);
    env(g.gain, at, swell ? [[0, 0.0001], [lasts * 0.92, level], [lasts, 0.0001]] : [[0, 0.0001], [a, level], [lasts, 0.0001]]);
    chain(s, f, g, P(pan), to);
    return { s, f, g };
  };
  /** A recording, if it is there (MISSING_ASSETS.md); null if not, so a part made here can stand in. */
  const rec = (name, at, o = {}) => (S.buffer(name) ? S.play(name, { at, to: bus, ...o }) : null);
  /** The crack at the front of an impact: a few ms of everything. */
  const crack = (at, level, hp = 1200, lasts = 0.006) => burst(at, { type: 'highpass', f0: hp, q: 0.5, level, a: 0.0005, lasts });
  /** A sub: a low sine falling, on the frame it is wanted. */
  const sub = (at, { f0 = 60, f1 = 36, level, lasts = 0.45, a = 0.003, to = bus }) => tone(at, { f0, f1, level, lasts, a, to, glide: lasts * 0.7 });

  // ---- buffers made once (not in the middle of a fight)
  /** Time-glass: a few dozen small high glass notes falling over ~1 s, densest at first, on a crack. */
  const glassBuf = (() => {
    const L = Math.floor(RATE * 1.3), b = ctx.createBuffer(2, L, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < RATE * 0.006; i++) d[i] += (R() * 2 - 1) * (1 - i / (RATE * 0.006));
      for (let n = 0; n < 46; n++) {
        const t0 = Math.floor(RATE * 1.0 * R() ** 2.3), f = 2400 + 6400 * R(), tau = 0.02 + 0.11 * R(), amp = (0.25 + 0.75 * R()) * (1 - t0 / L) * (c === (n & 1) ? 1 : 0.55);
        const end = Math.min(L, t0 + Math.floor(RATE * tau * 6));
        for (let i = t0; i < end; i++) { const s = (i - t0) / RATE; d[i] += amp * Math.exp(-s / tau) * (Math.sin(6.2832 * f * s) + 0.4 * Math.sin(6.2832 * f * 2.41 * s)); }
      }
    }
    return norm(b, 0.9);
  })();
  /** A cymbal turned round: hiss swelling to its loudest at the very end (an inhale), 0.6 s of it. */
  const inhaleBuf = (() => {
    const L = Math.floor(RATE * 0.6), b = ctx.createBuffer(2, L, RATE);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0, prev = 0;
      for (let i = 0; i < L; i++) {
        const s = (L - 1 - i) / RATE, w = R() * 2 - 1;
        // (a cymbal's hiss: bright, a shimmer of partials; darkening as it would have died)
        lp += (0.5 - 0.35 * Math.min(1, s / 0.6)) * (w - lp);
        const hp = lp - prev; prev = lp;
        d[i] = hp * Math.exp(-s / 0.16) * (1 + 0.25 * Math.sin(6.2832 * 5800 * s) * Math.sin(6.2832 * 8300 * s));
      }
      // (a millisecond's fade at its end, so the cut is the sound's own and not a click of the card's)
      for (let i = 0; i < RATE * 0.001; i++) d[L - 1 - i] *= i / (RATE * 0.001);
    }
    return norm(b, 0.9);
  })();
  /** A bell turned round: a bright ring swelling to where it was struck, 0.4 s. */
  const ringBuf = (() => {
    const L = Math.floor(RATE * 0.4), b = ctx.createBuffer(2, L, RATE), f0 = 1760;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < L; i++) {
        const s = (L - 1 - i) / RATE;
        d[i] = [[1, 1, 0.5], [2.76, 0.5, 0.25], [5.4, 0.25, 0.12], [8.93, 0.12, 0.07]].reduce((a, [k, l, tau]) => a + l * Math.exp(-s / tau) * Math.sin(6.2832 * f0 * k * (1 + (c ? 0.002 : 0)) * s), 0);
      }
    }
    return norm(b, 0.9);
  })();
  function norm(b, to) {
    let p = 0; for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) p = Math.max(p, Math.abs(v));
    if (p > 0) for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= to / p; }
    return b;
  }

  // ---- stopped time, while it holds (a perfect slip): ended by the counter's contact, or by its own length
  let held = null;
  /** The world back to full and the stopped-time tail cut, at `at` (the snap) or let go over `over` s. */
  function timeBack(at = now(), over = 0.03) {
    S.laneEnd('perfectSlip', at, over);
    const th = S.thin.gain; th.cancelScheduledValues(at); th.setValueAtTime(th.value, at); th.linearRampToValueAtTime(0, at + over);
    if (held) { const h = held; held = null; for (const g of h.gains) { g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(g.gain.value, at); g.gain.linearRampToValueAtTime(0, at + over); } for (const s of h.stuff) { try { s.stop(at + over + 0.02); } catch { /* done */ } } }
  }
  /** The world thinned to a high-passed tail: its lows shelved down by `depth` dB, at once, for `hold` s, back over `r`. */
  function thinWorld(at, depth, hold, r) {
    const th = S.thin.gain; th.cancelScheduledValues(at); th.setValueAtTime(th.value, at);
    th.linearRampToValueAtTime(-depth, at + 0.012); th.setValueAtTime(-depth, at + 0.012 + hold); th.linearRampToValueAtTime(0, at + 0.012 + hold + r);
  }

  const kit = {
    // An ordinary dash (tier 0): a dry transient of cloth and air. No sub, no tail. 2 voices.
    feelWhoosh({ k = 1, delay = 0 }) {
      const at = when(delay), p = 0.92 + 0.16 * R(), L = lv('feelWhoosh') * Math.min(1.2, k);
      burst(at, { f0: 900 * p, f1: 2700 * p, q: 0.9, level: 1.6 * L, a: 0.006, lasts: 0.16 });
      burst(at, { kind: 'pink', type: 'lowpass', f0: 1300 * p, f1: 500, q: 0.6, level: 0.9 * L, a: 0.003, lasts: 0.075 });
    },
    // A plain slip (tier 1): an airy rush swept round (doubled against itself a hair late, as sound.js sweeps air), and
    // a small dry click: the stopped-time click, small. ~7 dB over a dash. 4 voices.
    feelSlip({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelSlip') * Math.min(1.2, k), lasts = 0.24;
      const s = N('white', at, lasts), band = F('bandpass', 700, 1.1), late = ctx.createDelay(0.02), e = G(0);
      env(band.frequency, at, [[0, 700], [lasts * 0.45, 4600], [lasts, 1900]]);
      env(late.delayTime, at, [[0, 0.006], [lasts * 0.6, 0.0012], [lasts, 0.004]], false);
      env(e.gain, at, [[0, 0.0001], [0.03, 1.4 * L], [lasts, 0.0001]]);
      chain(s, band, e, bus); chain(band, late, e);
      burst(at, { type: 'highpass', f0: 6500, level: 0.35 * L, a: 0.02, lasts: 0.2 });
      // (the click: a wood tick's body and its edge, dry)
      burst(at + 0.004, { f0: 540, q: 6, level: 1.0 * L, a: 0.001, lasts: 0.03 });
      burst(at + 0.004, { f0: 2400, q: 3, level: 0.6 * L, a: 0.0005, lasts: 0.008 });
    },
    // The perfect slip (tier 2): the world dropping into stopped time. On the switch frame: a bright stop of glass and a
    // sub falling under it; the world thinned at once to a high-passed tail (its lows shelved 20 dB down) with a held
    // air over it; then one dry clock tick, the World's own (sound.js tock), drier. Ended on the counter's contact.
    // o.style: 'hung' (default) · 'ring' (Wuthering Waves: subtle, short, no thinning) · 'witch' (a long sliver, the
    // sub rising and held). o.hold: how long stopped time holds (s). 6 voices (witch 7).
    feelTick({ k = 1, delay = 0, style = 'hung', hold = 0.35 }) {
      const at = when(delay), ring = style === 'ring', witch = style === 'witch', kk = Math.min(1.2, k), L = lv('feelTick') * (ring ? lv('feelTickRing') : 1) * kk;
      timeBack(at, 0.01);
      // the switch frame: glass stopping (transient) and the sub
      crack(at, (ring ? 0.25 : 0.45) * L, 3500, 0.004);
      tone(at, { f0: 4186, f1: 4150, level: (ring ? 0.18 : 0.12) * L, a: 0.0008, lasts: ring ? 0.25 : 0.09 });
      sub(at, { f0: 66, f1: 40, level: (ring ? 0.5 : 1.2) * L, lasts: ring ? 0.22 : witch ? 0.6 : 0.42 });
      // the tick: dry, a beat after the drop (the World's clock, tock: 540 Hz wood, drier and shorter)
      const tk = at + (ring ? 0.03 : 0.065);
      burst(tk, { f0: 540, q: 6, level: 0.9 * L, a: 0.001, lasts: 0.045 });
      burst(tk, { f0: 1900, q: 4, level: 0.5 * L, a: 0.0005, lasts: 0.012 });
      if (ring) return;
      // the high-passed tail: the world thinned, and a held air over it (stopped until the counter, or `hold`)
      thinWorld(at, 20 * Math.min(1, kk), hold, 0.25);
      const air = burst(at, { type: 'highpass', f0: 5200, q: 0.5, level: 0.0001, lasts: hold + 0.6 });
      env(air.g.gain, at, [[0, 0.0001], [0.05, 0.1 * L], [hold, 0.06 * L], [hold + 0.45, 0.0001]]);
      const gains = [air.g], stuff = [air.s];
      // (Witch Time: the sub climbs on the switch frame and is held, the whole pressing under you)
      if (witch) { const w = tone(at, { f0: 38, f1: 44, level: 0.0001, lasts: hold + 0.5, glide: hold }); env(w.g.gain, at, [[0, 0.0001], [0.45, 0.5 * L], [hold, 0.4 * L], [hold + 0.45, 0.0001]]); gains.push(w.g); stuff.push(w.o); }
      held = { gains, stuff };
    },
    // A duck lane on the world (`to`, `hold`, `release`, `attack`); the deepest lane wins, a warning is never ducked.
    // A perfect slip's is ended by the counter's contact.
    feelDuck({ k = 1, delay = 0, event = null, to = 0.5, hold = 0.1, release = 0.2, attack = 0.008 }) {
      const depth = 1 - (1 - to) * Math.min(1, k);
      S.lane(when(delay), depth, { a: attack, h: hold, r: release, tag: event });
    },
    // The counter landing (tier 2): its hit on the contact frame (a crack, the snap, a sub, the body 15 ms on); and
    // time snapping back: the stopped world let go at once, a reversed cymbal drawn in over `inhale` s onto a sharp
    // click as it locks, and a little time-glass. o.big (surge): more sub, a longer inhale. 7 voices.
    feelCounter({ k = 1, delay = 0, big = 0, inhale = 0.14 }) {
      const at = when(delay), kk = Math.min(1.3, k), L = lv('feelCounter') * kk, inh = inhale + 0.06 * big;
      timeBack(at, 0.025);
      crack(at, 0.55 * L, 1800, 0.005);
      if (!rec('snap', at, { gain: 0.8 * L, rate: 1.1 })) burst(at, { f0: 1500, q: 1.2, level: 0.9 * L, a: 0.001, lasts: 0.06 });
      sub(at, { f0: 62, f1: 34, level: (0.8 + 0.3 * big) * L, lasts: 0.5 + 0.2 * big });
      if (!rec('hit', at + 0.015, { gain: 0.55 * L, rate: 0.95 })) burst(at + 0.015, { kind: 'pink', type: 'lowpass', f0: 900, f1: 200, level: 0.9 * L, a: 0.003, lasts: 0.22 });
      // the inhale: the end of a cymbal turned round, so it swells to its loudest at the lock and stops there
      const lock = at + inh;
      B(inhaleBuf, at, { gain: 0.32 * L, from: inhaleBuf.duration - inh, until: lock + 0.005 });
      burst(lock, { f0: 2600, q: 2.5, level: 0.8 * L, a: 0.0004, lasts: 0.02 });
      B(glassBuf, lock, { gain: 0.16 * L, rate: 1.25, until: lock + 0.8 });
    },
    // Thermal shock (tier 2): the cold drawn out (a hiss rising for 60 ms, the drain), then the crack with the white
    // frame (ice struck, a crack, a sub), and steam hissing away (the ice burnt). 6 voices.
    feelQuench({ k = 1, delay = 0, big = 0 }) {
      const at = when(delay), kk = Math.min(1.3, k), L = lv('feelQuench') * kk, c = at + 0.06;
      burst(at, { type: 'highpass', f0: 2500, f1: 6000, q: 0.7, level: 0.35 * L, lasts: 0.065, swell: true });
      crack(c, 0.6 * L, 1500, 0.005);
      if (!rec('ice3', c, { gain: 0.8 * L, rate: 1.2 })) burst(c, { f0: 3200, q: 2, level: 0.7 * L, a: 0.001, lasts: 0.12 });
      sub(c, { f0: 72, f1: 38, level: (0.75 + 0.35 * big) * L, lasts: 0.45 + 0.2 * big });
      if (!rec('iceburn', c + 0.012, { gain: 0.9 * L, high: 1200, shape: [[0, 1], [0.25, 0.5], [0.9, 0.001]] })) burst(c + 0.012, { f0: 4000, f1: 2200, q: 0.9, level: 0.3 * L, a: 0.01, lasts: 0.9 });
      burst(c + 0.012, { f0: 6500, f1: 2600, q: 0.6, level: 0.4 * L, a: 0.006, lasts: 0.85 });
    },
    // Time-glass, or ice, shattering (tier 2): a crack, glass falling, the smash of ice, a sub. 5 voices.
    feelShatter({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelShatter') * Math.min(1.3, k);
      crack(at, 0.5 * L, 2000, 0.004);
      B(glassBuf, at, { gain: 0.55 * L });
      rec('ice2', at, { gain: 0.6 * L, rate: 1.1 });
      if (!rec('ice4', at + 0.012, { gain: 0.5 * L, rate: 0.9 })) burst(at + 0.012, { f0: 2400, q: 1.5, level: 0.5 * L, a: 0.002, lasts: 0.2 });
      sub(at, { f0: 58, f1: 32, level: 0.75 * L, lasts: 0.4 });
    },
    // His magic turned (tier 2): the whip of the turn, a bright ring heard backwards as it comes about, and a clean
    // ping as it goes back the way it came. 6 voices.
    feelTurn({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelTurn') * Math.min(1.3, k), back = 0.2;
      burst(at, { f0: 9000, f1: 1200, q: 1.2, level: 0.8 * L, a: 0.001, lasts: 0.1 });
      sub(at, { f0: 90, f1: 50, level: 0.45 * L, lasts: 0.16 });
      B(ringBuf, at, { gain: 0.45 * L, from: ringBuf.duration - back, until: at + back + 0.004 });
      tone(at + back, { f0: 2637, level: 0.25 * L, a: 0.001, lasts: 0.55 });
      tone(at + back, { f0: 3951, level: 0.1 * L, a: 0.001, lasts: 0.3 });
      tone(at, { f0: 5274, level: 0.12 * L, a: 0.0006, lasts: 0.06 });
    },
    // His magic severed (tier 2): a tearing chord (seconds against each other, pushed until they tear), a tear of
    // noise ripped down through it, the blade's ring. 8 voices.
    feelSever({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelSever') * Math.min(1.3, k), lasts = 0.5;
      const bp = F('bandpass', 3200, 1.6), sh = ctx.createWaveShaper(), e = G(0);
      sh.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i - 512) / 512) * 3));
      env(bp.frequency, at, [[0, 3200], [lasts, 700]]); env(e.gain, at, [[0, 0.0001], [0.002, 0.55 * L], [0.12, 0.3 * L], [lasts, 0.0001]]);
      chain(bp, sh, e, bus);
      for (const f of [220, 233.08, 329.63, 349.23]) { const o = O('sawtooth', f * (1 + 0.004 * (R() - 0.5))); env(o.detune, at, [[0, 0], [lasts, -180]], false); o.connect(bp); o.start(at); o.stop(at + lasts + 0.02); }
      burst(at, { f0: 7500, f1: 900, q: 1.3, level: 0.9 * L, a: 0.001, lasts: 0.26 });
      if (!rec('slash', at + 0.01, { gain: 0.35 * L, rate: 1.25 })) tone(at + 0.01, { f0: 3136, level: 0.1 * L, lasts: 0.4 });
      sub(at, { f0: 75, f1: 40, level: 0.6 * L, lasts: 0.25 });
    },
    // The break's first beat (tier 3): the world cut to nothing but a high ringing (the music cut to a ringing tail),
    // held until the shatter. 2 voices.
    feelRing({ k = 1, delay = 0, lasts = 2.4 }) {
      const at = when(delay), L = lv('feelRing') * Math.min(1.2, k);
      tone(at, { f0: 2960, level: L, a: 0.006, lasts });
      tone(at, { f0: 3322, level: 0.6 * L, a: 0.006, lasts: lasts * 0.8 });
    },
    // The posture break (tier 3), after its silence: glass and stone shattering together, the weight under them, and
    // a sub. The longest and loudest of the answers short of a catastrophe. 6 voices (8 with its ring).
    feelBreak({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelBreak') * Math.min(1.2, k);
      S.steal(4, Math.max(0, S.voices - 60));
      crack(at, 0.6 * L, 900, 0.008);
      B(glassBuf, at, { gain: 0.5 * L, rate: 0.82 });
      if (!rec('rockbreak', at, { gain: 0.8 * L })) burst(at, { kind: 'pink', f0: 700, f1: 200, q: 0.8, level: 1.2 * L, a: 0.002, lasts: 0.6 });
      rec('bricks', at + 0.01, { gain: 0.55 * L, rate: 0.95 });
      if (!rec('thump', at + 0.018, { gain: 0.8 * L, rate: 0.7 })) burst(at + 0.018, { kind: 'brown', type: 'lowpass', f0: 300, level: 1.5 * L, a: 0.004, lasts: 0.5 });
      sub(at, { f0: 52, f1: 28, level: 1.0 * L, lasts: 1.2 });
    },
    // The beat of darkness before a catastrophe: a glint growing out of near-silence, cut where the impact lands. 2 voices.
    feelGlint({ k = 1, delay = 0, lasts = 0.17 }) {
      const at = when(delay), L = lv('feelGlint') * Math.min(1.2, k);
      for (const [f, l] of [[3520, 1], [5274, 0.5]]) { const o = O('sine', f), g = G(0); env(o.frequency, at, [[0, f * 0.97], [lasts, f * 1.02]]); env(g.gain, at, [[0, 0.0001], [lasts - 0.004, l * L], [lasts, 0.0001]]); chain(o, g, bus); o.start(at); o.stop(at + lasts + 0.01); }
    },
    // A catastrophe (tier 4): after the near-silent beat (the recipe's duck), everything at once: the crack, the blast's
    // body and a deep cinematic hit, a sub that falls for seconds, the weight of a deep explosion, and a long tail that
    // rolls away (and the hills' return of it); the dust after. Then near-silence while the world is held. 9 voices.
    feelBoom({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelBoom') * Math.min(1.2, k);
      S.steal(4, Math.max(0, S.voices - 56));
      crack(at, 0.7 * L, 600, 0.012);
      rec('snap', at, { gain: 0.7 * L, rate: 0.75 });
      if (!rec('boom', at + 0.01, { gain: 0.85 * L, rate: 0.9 })) burst(at + 0.01, { kind: 'brown', type: 'lowpass', f0: 600, f1: 120, level: 2.2 * L, a: 0.004, lasts: 1.8 });
      rec('cuthit', at + 0.012, { gain: 0.6 * L });
      sub(at, { f0: 40, f1: 22, level: 1.1 * L, lasts: 2.4, a: 0.004 });
      rec('deep', at + 0.02, { gain: 0.6 * L, rate: 0.8, low: 400 });
      rec('tail', at + 0.05, { gain: 0.45 * L, low: 2400, shape: [[0, 1], [1.2, 0.35], [3.5, 0.001]] })?.stop(at + 3.6);
      rec('far', at + 0.6, { gain: 0.22 * L, low: 1200 });
      rec('dust', at + 0.5, { gain: 0.25 * L, shape: [[0, 1], [1.5, 0.3], [2.5, 0.001]] });
    },
    // A heavy blow's pre-impact hush (his weight): the world 6 dB down for the 75 ms before it lands, back on the frame
    // it does. Scheduled from the blow's known time (`eta`, s). His warnings are not touched (they pass every duck).
    feelHush({ delay = 0, eta = null, ctx: c = {}, depth = 0.5, before = 0.075 }) {
      const e = eta ?? c?.eta;
      if (!(e > before + 0.02)) return;
      S.lane(when(delay) + e - before, depth, { a: 0.008, h: before - 0.02, r: 0.012, tag: 'hush' });
    },
    // His incantation unmade (for the counterspell, when it comes): his chord bent down and cut off mid-word, under the
    // clean tone of your answer. 5 voices.
    feelUnmake({ k = 1, delay = 0 }) {
      const at = when(delay), L = lv('feelUnmake') * Math.min(1.3, k), cut = 0.24;
      const form = F('bandpass', 750, 4), e = G(0);
      env(e.gain, at, [[0, 0.4 * L], [cut - 0.01, 0.25 * L], [cut, 0.0001]]);
      chain(form, e, bus);
      for (const f of [146.8, 155.6, 207.65]) { const o = O('sawtooth', f); env(o.frequency, at, [[0, f], [cut, f * 0.5]]); o.connect(form); o.start(at); o.stop(at + cut + 0.01); }
      tone(at + 0.01, { f0: 880, level: 0.35 * L, a: 0.004, lasts: 0.8 });
      tone(at + 0.01, { f0: 1760, level: 0.12 * L, a: 0.004, lasts: 0.5 });
      S.lane(at, 0.4, { a: 0.01, h: 0.25, r: 0.4, tag: 'unmake' });
    },
  };
  for (const [name, fn] of Object.entries(kit)) director.kit(name, fn);
  // (his heavy blows: the pre-impact hush laid from his warning's own time, in the Gym and with ?feel only; the
  // peril warnings are his heavy ones, the great blow, the fault, the sigils, the wave, the pin)
  feelBus.on('tell', (p) => { if (director.on && p.kind === 'peril' && p.eta > 0.12) kit.feelHush({ eta: p.eta }); });
  return { kit, levels, timeBack, buffers: { glass: glassBuf, inhale: inhaleBuf, ring: ringBuf } };
}

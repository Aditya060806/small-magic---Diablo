// The World. Time, stopped, as DIO stops it.
//
// Pressed: it is called (`call`: the gold burning up round whoever calls it, The World risen at their back, stand.js),
// and then time stops. A ring of light goes out from them and the world inside it is turned about, light for dark, its
// hues running from violet through green to yellow, swollen as in a glass ball; the ring comes in again, and behind it
// everything is grey and nothing moves: stones in the air, fire, smoke, leaves, the grass in mid sway. They alone go on,
// in their own colours, and may take up any other spell: what they throw goes a little way of its own and then hangs
// where it is (`grace`), and what they strike is struck when time moves again. There is no end to it but theirs: pressed
// again (or T, whatever is in hand), time moves again (`going`), and all of it goes at once.
//
// Held, time is wound back: what fell flies up and sets itself where it was, welds close, trees stand, burnt ground is
// green again, smoke goes back down into its fire. Let go, it stands still again at that moment.
//
// How: while time runs, what changes is written down thirty times a second, each entry holding what it changed
// from and to (the pieces that moved, the trees, the ground and its fire, how many welds had gone). Nothing is
// written while nothing happens, so winding back goes straight from one thing happening to the one before it.
// Winding back undoes entries from the last; when time is let go the physics is put where the pieces then are,
// going as they were, and the welds that had not yet broken are made again (ruin.js `memory`).
//
// What is drawn of it: threads of light that hang in the stopped air, and motes, all of them where they were when it
// stopped, so that walking among them shows that nothing else moves; and, only while time is wound back, a great dial
// of runes across the sky, turning backward as time does. The colours of it are page.js's (`za`).
import * as THREE from 'three';
import { SIGIL } from './sigil.js';

const RATE = 30;            // entries a second while things are happening
const MOST = 140e6;         // bytes of it kept; the oldest goes first
const CELLS_EVERY = 3;      // the ground is looked at every so many entries

/** How long it is called before time stops (s), and when it was let go only a little while ago; how long its ring is out; how long time takes to move again. */
export const CALL = 1.3, CALL_AGAIN = 0.55, RING = 1.4, RESUME = 0.62;
/** How long what is thrown in stopped time goes on of its own (s). */
export const GRACE = 0.62;
/** How much of its own time a thing thrown so long ago (s) has left to go in, of one: all of it, then less, then none. */
export const grace = (t) => { const u = Math.max(0, 1 - t / GRACE); return u * u * (2 - u); };

export function createTime({ air, world, fx, fire, ruin, blast, hole, twister, scene }) {
  const U = air.uniforms, shared = () => Object.fromEntries(Object.keys(U).map((k) => [k, U[k]]));
  const M = ruin?.memory ?? null, F = fire.memory, S = world.state, data = S.data, N = S.N;

  // --- what is written down ---
  // (`wt` is the world's own time, in seconds: each entry is stamped with it, and winding back runs it down)
  let log = [], bytes = 0, acc = 0, since = 0, wt = 0, forgetting = 0;
  const lastPos = M ? M.pos.slice() : null, lastRot = M ? M.rot.slice() : null;
  const sig = (o) => `${o.state}|${o.O.map((v) => v.toFixed(3))}|${o.Q.map((v) => v.toFixed(4))}|${o.strip.toFixed(3)}|${o.burnt.toFixed(2)}|${o.frost.toFixed(2)}|${o.burning.toFixed(2)}`;
  let lastTrees = M ? M.trees() : [], lastSigs = lastTrees.map(sig);
  const lastData = data.slice(), lastHeat = F.heat.slice(), lastFuel = F.fuel.slice(), lastReach = F.reach.slice();
  let keptNow = M ? M.breaks.length : 0;
  // (the great spells as they are, each as one line of text: written down when it changes, and put back; and how
  // many times the earth has been torn bare)
  const big = { b: blast, h: hole, t: twister }, lastBig = { b: JSON.stringify(blast.memory()), h: JSON.stringify(hole.memory()), t: JSON.stringify(twister.memory()) };
  const WHOLE = new Set(['struck', 'seed', 'nextFlash', 'flashes', 'ink', 'pace']);
  let bareNow = world.bared, went = 0;
  // (every tree's fire: how burnt, how frozen, whether it burns and how near to catching it is. All of them, those that cannot be felled too.)
  const woods = world.trees, lastFire = woods.map((w) => (w ? [w.burnt ?? 0, w.frost ?? 0, w.burning ?? 0, w.warm ?? 0] : null));
  const scratch = M ? new Uint16Array(M.count) : null;

  function note(dt) {
    const e = { t: wt, dt, idx: null, a: null, b: null, trees: null, fires: null, cells: null, big: null, bareA: bareNow, bareB: bareNow, keptA: keptNow, keptB: keptNow, size: 64 };
    let any = false;
    if (M) {
      const { pos, rot, count } = M;
      let n = 0;
      for (let k = 0; k < count; k++) {
        const p = k * 3, q = k * 4;
        if (Math.abs(pos[p] - lastPos[p]) + Math.abs(pos[p + 1] - lastPos[p + 1]) + Math.abs(pos[p + 2] - lastPos[p + 2]) > 4e-4 || Math.abs(rot[q] - lastRot[q]) + Math.abs(rot[q + 1] - lastRot[q + 1]) + Math.abs(rot[q + 2] - lastRot[q + 2]) + Math.abs(rot[q + 3] - lastRot[q + 3]) > 4e-4) scratch[n++] = k;
      }
      if (n) {
        e.idx = scratch.slice(0, n); e.a = new Float32Array(n * 7); e.b = new Float32Array(n * 7);
        for (let i = 0; i < n; i++) {
          const k = scratch[i], p = k * 3, q = k * 4, o = i * 7;
          e.a[o] = lastPos[p]; e.a[o + 1] = lastPos[p + 1]; e.a[o + 2] = lastPos[p + 2]; e.a[o + 3] = lastRot[q]; e.a[o + 4] = lastRot[q + 1]; e.a[o + 5] = lastRot[q + 2]; e.a[o + 6] = lastRot[q + 3];
          e.b[o] = lastPos[p] = pos[p]; e.b[o + 1] = lastPos[p + 1] = pos[p + 1]; e.b[o + 2] = lastPos[p + 2] = pos[p + 2]; e.b[o + 3] = lastRot[q] = rot[q]; e.b[o + 4] = lastRot[q + 1] = rot[q + 1]; e.b[o + 5] = lastRot[q + 2] = rot[q + 2]; e.b[o + 6] = lastRot[q + 3] = rot[q + 3];
        }
        e.size += n * 58; any = true;
      }
      const trees = M.trees();
      for (let g = 0; g < trees.length; g++) {
        const s = sig(trees[g]);
        if (s === lastSigs[g]) continue;
        (e.trees ??= []).push([g, lastTrees[g], trees[g]]);
        lastTrees[g] = trees[g]; lastSigs[g] = s; e.size += 600; any = true;
      }
      if (M.breaks.length !== keptNow) { e.keptB = keptNow = M.breaks.length; any = true; }
    }
    for (const key in big) { const s = JSON.stringify(big[key].memory()); if (s !== lastBig[key]) { (e.big ??= {})[key] = [JSON.parse(lastBig[key]), JSON.parse(s)]; lastBig[key] = s; e.size += 900; any = true; } }
    if (world.bared !== bareNow) { e.bareB = bareNow = world.bared; any = true; }
    for (let i = 1; i < woods.length; i++) {
      const w = woods[i], l = lastFire[i];
      if (!w || !l || ((w.burnt ?? 0) === l[0] && (w.frost ?? 0) === l[1] && (w.burning ?? 0) === l[2])) continue;
      const now = [w.burnt ?? 0, w.frost ?? 0, w.burning ?? 0, w.warm ?? 0];
      (e.fires ??= []).push([i, l, now]); lastFire[i] = now; e.size += 80; any = true;
    }
    if (++since >= CELLS_EVERY) {
      since = 0;
      const ks = [];
      for (let k = 0; k < N * N; k++) { const o = k * 4; if (data[o] !== lastData[o] || data[o + 1] !== lastData[o + 1] || data[o + 2] !== lastData[o + 2] || data[o + 3] !== lastData[o + 3] || F.heat[k] !== lastHeat[k] || F.fuel[k] !== lastFuel[k]) ks.push(k); }
      if (ks.length) {
        const n = ks.length, c = { k: Uint32Array.from(ks), da: new Uint8Array(n * 4), db: new Uint8Array(n * 4), fa: new Float32Array(n * 3), fb: new Float32Array(n * 3) };
        for (let i = 0; i < n; i++) {
          const k = ks[i], o = k * 4;
          for (let j = 0; j < 4; j++) { c.da[i * 4 + j] = lastData[o + j]; c.db[i * 4 + j] = lastData[o + j] = data[o + j]; }
          c.fa[i * 3] = lastHeat[k]; c.fa[i * 3 + 1] = lastFuel[k]; c.fa[i * 3 + 2] = lastReach[k];
          c.fb[i * 3] = lastHeat[k] = F.heat[k]; c.fb[i * 3 + 1] = lastFuel[k] = F.fuel[k]; c.fb[i * 3 + 2] = lastReach[k] = F.reach[k];
        }
        e.cells = c; e.size += n * 36; any = true;
      }
    }
    // (while it is forgetting, what has changed is taken as how things are, and not written down)
    if (forgetting > 0) { forgetting -= dt; since = CELLS_EVERY; return; }
    if (!any) return;
    log.push(e); bytes += e.size;
    while (bytes > MOST && log.length > 1) bytes -= log.shift().size;
  }

  // --- going back over it ---
  let phase = 'idle', frac = 0, speed = 0, wound = false, backFor = 0, pressed = false, heldFor = 0, fresh = false, woundNow = false, most = 1;
  const treeNow = new Map();
  const put = (e, f) => {
    // the pieces of an entry, somewhere between as it left them (f 0) and as it found them (f 1)
    const g = 1 - f;
    // (a great spell, between as it was left and as it was found: its numbers between the two, the rest from the nearer)
    if (e.big && f > 0 && f < 1) for (const key in e.big) { const [a, b] = e.big[key], o = {}; for (const n in b) o[n] = typeof b[n] === 'number' && typeof a[n] === 'number' && !WHOLE.has(n) ? b[n] * g + a[n] * f : f < 0.5 ? b[n] : a[n]; big[key].recall(o); }
    if (!e.idx) return;
    const { pos, rot } = M;
    for (let i = 0; i < e.idx.length; i++) {
      const k = e.idx[i], p = k * 3, q = k * 4, o = i * 7;
      pos[p] = e.b[o] * g + e.a[o] * f; pos[p + 1] = e.b[o + 1] * g + e.a[o + 1] * f; pos[p + 2] = e.b[o + 2] * g + e.a[o + 2] * f;
      const d = e.a[o + 3] * e.b[o + 3] + e.a[o + 4] * e.b[o + 4] + e.a[o + 5] * e.b[o + 5] + e.a[o + 6] * e.b[o + 6] < 0 ? -1 : 1;
      let x = e.b[o + 3] * g + d * e.a[o + 3] * f, y = e.b[o + 4] * g + d * e.a[o + 4] * f, z = e.b[o + 5] * g + d * e.a[o + 5] * f, w = e.b[o + 6] * g + d * e.a[o + 6] * f;
      const l = Math.hypot(x, y, z, w) || 1;
      rot[q] = x / l; rot[q + 1] = y / l; rot[q + 2] = z / l; rot[q + 3] = w / l;
    }
    if (e.trees && f > 0 && f < 1) for (const [n, a, b] of e.trees) {
      if (a.state !== b.state) continue;
      const O = b.O.map((v, i) => v * g + a.O[i] * f), d = a.Q[0] * b.Q[0] + a.Q[1] * b.Q[1] + a.Q[2] * b.Q[2] + a.Q[3] * b.Q[3] < 0 ? -1 : 1, Q = b.Q.map((v, i) => v * g + d * a.Q[i] * f), l = Math.hypot(...Q) || 1;
      M.setTree(n, { ...b, O, Q: Q.map((v) => v / l), strip: b.strip * g + a.strip * f }, false);
    }
  };
  const undo = (e) => {
    put(e, 1);
    if (e.trees) for (const [n, a] of e.trees) { M.setTree(n, a, false); treeNow.set(n, a); }
    if (e.cells) {
      const c = e.cells;
      for (let i = 0; i < c.k.length; i++) {
        const k = c.k[i], o = k * 4;
        data[o] = c.da[i * 4]; data[o + 1] = c.da[i * 4 + 1]; data[o + 2] = c.da[i * 4 + 2]; data[o + 3] = c.da[i * 4 + 3];
        F.heat[k] = c.fa[i * 3]; F.fuel[k] = c.fa[i * 3 + 1]; F.reach[k] = c.fa[i * 3 + 2];
        if (F.heat[k] > 0) F.active.add(k); else F.active.delete(k);
      }
      S.touch();
    }
    if (e.big) for (const key in e.big) big[key].recall(e.big[key][0]);
    if (e.bareA !== e.bareB) world.unbare(e.bareA);
    bareNow = e.bareA;
    if (e.fires) for (const [i, a] of e.fires) { const w = woods[i]; w.burnt = a[0]; w.frost = a[1]; w.burning = a[2]; w.warm = a[3]; lastFire[i] = a; world.treeChanged(w); }
    keptNow = e.keptA;
  };
  /** Time is let go: if it was wound back, the world is made to be as it is now drawn. */
  function make() {
    if (wound && M) {
      if (frac > 0 && log.length) { const e = log.pop(); undo(e); wt = e.t - e.dt; frac = 0; }
      const vel = new Float32Array(M.count * 3), spin = new Float32Array(M.count * 3), e = log[log.length - 1];
      if (e?.idx && e.dt >= 0.5 / RATE) for (let i = 0; i < e.idx.length; i++) {
        const k = e.idx[i], o = i * 7, a = e.a, b = e.b;
        vel[k * 3] = (b[o] - a[o]) / e.dt; vel[k * 3 + 1] = (b[o + 1] - a[o + 1]) / e.dt; vel[k * 3 + 2] = (b[o + 2] - a[o + 2]) / e.dt;
        // (how it was turning: twice the vector part of what turned it from then to now, over the time)
        let x = b[o + 6] * -a[o + 3] + b[o + 3] * a[o + 6] + b[o + 4] * -a[o + 5] - b[o + 5] * -a[o + 4], y = b[o + 6] * -a[o + 4] - b[o + 3] * -a[o + 5] + b[o + 4] * a[o + 6] + b[o + 5] * -a[o + 3], z = b[o + 6] * -a[o + 5] + b[o + 3] * -a[o + 4] - b[o + 4] * -a[o + 3] + b[o + 5] * a[o + 6];
        const w = b[o + 6] * a[o + 6] + b[o + 3] * a[o + 3] + b[o + 4] * a[o + 4] + b[o + 5] * a[o + 5], sgn = w < 0 ? -2 : 2;
        spin[k * 3] = Math.max(-12, Math.min(12, (sgn * x) / e.dt)); spin[k * 3 + 1] = Math.max(-12, Math.min(12, (sgn * y) / e.dt)); spin[k * 3 + 2] = Math.max(-12, Math.min(12, (sgn * z) / e.dt));
      }
      for (const [n, o] of treeNow) M.setTree(n, o, true);
      M.replay = false;
      M.restore(vel, spin, keptNow);
      // (what is written down goes on from here)
      lastPos.set(M.pos); lastRot.set(M.rot); lastTrees = M.trees(); lastSigs = lastTrees.map(sig);
      lastData.set(data); lastHeat.set(F.heat); lastFuel.set(F.fuel); lastReach.set(F.reach);
      bytes = log.reduce((s, x) => s + x.size, 0);
    }
    // (a whirlwind or a singularity gone back to has nobody holding it now: it is let go, and ends as it would)
    if (wound) { if (twister.phase !== 'idle' && twister.phase !== 'lift') twister.release(); if (hole.phase === 'open') hole.release(); for (const key in big) lastBig[key] = JSON.stringify(big[key].memory()); bareNow = world.bared; }
    treeNow.clear();
  }
  function letGo() {
    make();
    phase = 'idle'; wound = false; speed = 0; frac = 0; acc = 0; going = -1; lastGo = real; shake = 1; moved = true;
  }
  let moved = false;

  // --- what is seen of it ---
  // The dial: a clock across the whole sky, a hundred metres up and four hundred across, so that its far side stands
  // over the horizon when they look level and its middle is overhead. A rim of three rings with sixty marks, every
  // fifth long; twelve great runes for the hours, in a band that creeps round; a rosette of twelve petals; rings
  // about a hub; and two hands of light. Stopped, nothing on it moves. Wound back, its hands run backward as fast
  // as time does, and rings of light run in from its rim to its hub. It brings a dusk of its own with it (the sky
  // behind it is darkened), so that it is gold against dark by day as well, and not white on white.
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const dial = (radius, height) => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { ...shared(), uOn: { value: 0 }, uWritten: { value: 0 }, uHands: { value: 0 }, uSpin: { value: 0 }, uGold: { value: 0 }, uRipple: { value: 0 }, uReal: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vC; uniform sampler2D tRunes; uniform float uOn; uniform float uWritten; uniform float uHands; uniform float uSpin; uniform float uGold; uniform float uRipple; uniform float uReal;
        ` + SIGIL + /* glsl */ `
        const float TAU = 6.2831853;
        float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
        float hand(vec2 c, float ang, float len, float w, float px) {
          vec2 d = vec2(cos(ang), sin(ang)); float along = dot(c, d), across = abs(dot(c, vec2(-d.y, d.x))), u = along / len;
          // a blade, with a lozenge near its point, a bar across it, and a ring for its tail
          float hw = w * (0.5 - 0.3 * clamp(u, 0.0, 1.0)) + w * 2.2 * max(0.0, 1.0 - abs(u - 0.74) / 0.09);
          float I = sgLine(across, hw, px) * step(0.0, along) * step(along, len);
          I = max(I, sgLine(abs(along - len * 0.52), w * 0.35, px) * step(across, w * 2.6));
          return max(I, sgLine(abs(length(c + d * len * 0.1) - w * 2.4), w * 0.4, px));
        }
        void main() {
          float r0 = length(vC);
          if (r0 > 1.0) discard;
          float a = atan(vC.y, vC.x), px = length(fwidth(vC)), I = 0.0;
          // (drawn by a hand, not turned on a lathe: its rings waver a little)
          float r = r0 + (nz(vec2(a * 9.0, 1.7)) - 0.5) * 0.007 + (nz(vec2(a * 31.0, 5.3)) - 0.5) * 0.003;
          // the rim: a heavy ring and a fine one, with the minutes between
          I += sgLine(abs(r - 0.985), 0.008, px) + sgLine(abs(r - 0.952), 0.004, px);
          float m60 = abs(fract(a / TAU * 60.0) - 0.5) * r * TAU / 60.0, m12 = abs(fract(a / TAU * 12.0) - 0.5) * r * TAU / 12.0;
          I += 0.8 * sgLine(m60, 0.0028, px) * step(0.93, r) * step(r, 0.952) + sgLine(m12, 0.007, px) * step(0.918, r) * step(r, 0.975);
          // a line of small script inside the rim, creeping the other way
          float as = a - uSpin * 0.6, ks = floor(as / TAU * 72.0), os = as - (ks + 0.5) / 72.0 * TAU;
          I += 0.85 * sgGlyph(ks * 7.0 + 1.0, vec2(r * sin(os) / 0.05 * 0.5 + 0.5, (r * cos(os) - 0.868) / 0.045)) * step(0.865, r) * step(r, 0.916);
          I += 0.7 * sgLine(abs(r - 0.86), 0.0028, px);
          // the hours: twelve runes, each in a ring of its own, on a broken ring
          float ar = a + uSpin, k = floor(ar / TAU * 12.0), off = ar - (k + 0.5) / 12.0 * TAU;
          vec2 hc = vec2(r * sin(off), r * cos(off) - 0.772); float hd = length(hc);
          I += 1.15 * sgGlyph(k * 5.0 + 3.0, vec2(hc.x / 0.1 * 0.5 + 0.5, hc.y / 0.12 + 0.5));
          I += sgLine(abs(hd - 0.078), 0.0045, px) + 0.6 * sgLine(abs(hd - 0.092), 0.002, px);
          I += sgLine(abs(r - 0.772), 0.003, px) * step(0.1, hd) * step(0.3, fract(ar / TAU * 36.0 + 0.1));
          // a toothed ring, as of a wheel in a clock, turning
          float aw = a - uSpin * 2.0, tooth = step(0.5, fract(aw / TAU * 60.0));
          I += sgLine(abs(r - (0.668 + 0.014 * tooth)), 0.003, px) + sgLine(abs(fract(aw / TAU * 120.0 + 0.5) - 0.5) * r * TAU / 120.0, 0.0022, px) * step(0.668, r) * step(r, 0.682);
          I += 0.8 * sgLine(abs(r - 0.648), 0.0028, px);
          // its middle: the circle every spell of this staff is written with, of twelve sides
          if (r0 < 0.635) I += sigil(vC / 0.635, 12.0, uSpin * 2.0, uWritten, px / 0.635);
          // ink: it runs thin in places, and the light in it is not even, and moves
          float dry = smoothstep(0.16, 0.34, nz(vec2(a * 13.0 + floor(r0 * 50.0) * 3.1, r0 * 26.0)));
          I *= (0.5 + 0.5 * dry) * (0.8 + 0.4 * nz(vec2(a * 5.0 - uReal * 0.35, r0 * 9.0 + uReal * 0.2)));
          // (it is written from its rim inward)
          I *= smoothstep(0.0, 0.14, r0 - (1.0 - uWritten * 1.16));
          // the hands, last
          I = max(I, 1.5 * max(hand(vC, uHands, 0.6, 0.011, px), hand(vC, uHands / 12.0 + 2.2, 0.38, 0.014, px)) * smoothstep(0.75, 1.0, uWritten));
          // wound back: rings of light run in from the rim
          float rip = fract(uRipple), ring2 = fract(uRipple + 0.5);
          I += uGold * (0.55 * sgLine(abs(r0 - (1.0 - rip)), 0.006, px) * (1.0 - rip) + 0.55 * sgLine(abs(r0 - (1.0 - ring2)), 0.006, px) * (1.0 - ring2));
          vec3 gold = mix(vec3(1.0, 0.75, 0.34), vec3(1.0, 0.66, 0.22), uGold) * 1.25;
          vec3 col = gold * min(I, 1.3) + vec3(1.0, 0.95, 0.85) * max(I - 0.85, 0.0) * 0.5;
          // its dusk: deepest about its middle, gone at its rim
          float dusk = 0.62 * (1.0 - smoothstep(0.3, 1.0, r0)) * uOn;
          // (each stroke covers what is behind it, so that it is gold over bright cloud too, and not gold added to white)
          gl_FragColor = vec4(col * uOn + vec3(0.012, 0.014, 0.05) * dusk, max(dusk, min(I, 1.0) * 0.92 * uOn));
        }`,
    }));
    m.scale.setScalar(radius); m.userData.h = height; m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
    scene.add(m);
    return m;
  };
  const dials = [dial(215, 100)];
  // (motes that hang in the stopped air: they do not move, so walking among them shows that nothing else does either)
  const MOTES = 900, mp = new Float32Array(MOTES * 3), ms = new Float32Array(MOTES);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('seed', new THREE.BufferAttribute(ms, 1));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOn: { value: 0 }, uReal: { value: 0 }, uTall: { value: 720 }, uHue: { value: new THREE.Vector3(1.1, 1.0, 1.35) } },
    vertexShader: /* glsl */ `attribute float seed; uniform float uTall; uniform float uReal; varying float vA;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float tw = 0.55 + 0.45 * sin(uReal * (0.7 + 1.6 * seed) + seed * 40.0); vA = tw * smoothstep(0.6, 2.5, -mv.z) * (1.0 - smoothstep(22.0, 34.0, -mv.z)); gl_PointSize = uTall * (0.03 + 0.06 * seed * seed) / max(0.6, -mv.z); }`,
    fragmentShader: /* glsl */ `uniform float uOn; uniform vec3 uHue; varying float vA; void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; float a = exp(-r * r * 5.0) + 0.6 * exp(-r * 26.0); gl_FragColor = vec4(uHue * a * vA * uOn, 1.0); }`,
  }));
  motes.frustumCulled = false; motes.visible = false; motes.renderOrder = 9;
  scene.add(motes);

  // (threads of light, hung in the air about the place in long slow curves: each a ribbon turned to the eye, all of them one thing drawn)
  const THREADS = 13, SEGS = 72, tn = THREADS * (SEGS + 1) * 2, tp = new Float32Array(tn * 3), td = new Float32Array(tn * 3), ts = new Float32Array(tn * 2), ti = [];
  for (let k = 0; k < THREADS; k++) for (let i = 0; i < SEGS; i++) { const a = (k * (SEGS + 1) + i) * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('along', new THREE.BufferAttribute(td, 3)); tg.setAttribute('at', new THREE.BufferAttribute(ts, 2)); tg.setIndex(ti);
  const threads = new THREE.Mesh(tg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 }, uReal: { value: 0 } },
    vertexShader: /* glsl */ `attribute vec3 along; attribute vec2 at; varying vec2 vAt; varying float vFar;
      void main() { vec3 v = cameraPosition - position, s = normalize(cross(along, v) + vec3(1e-5)); vFar = length(v); vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(position + s * at.y * (0.035 + 0.0035 * vFar), 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uOn; uniform float uReal; varying vec2 vAt; varying float vFar;
      void main() { float a = exp(-vAt.y * vAt.y * 5.0) * (1.0 - vAt.y * vAt.y) * smoothstep(0.0, 0.25, vAt.x) * smoothstep(1.0, 0.75, vAt.x) * (0.75 + 0.25 * sin(vAt.x * 30.0 - uReal * 0.5)) * smoothstep(0.5, 2.2, vFar); gl_FragColor = vec4(vec3(0.86, 0.8, 0.95) * a * uOn * 0.62, 1.0); }`,
  }));
  threads.frustumCulled = false; threads.visible = false; threads.renderOrder = 9;
  scene.add(threads);
  function hang(feet) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let k = 0; k < THREADS; k++) {
      const r = 4 + 20 * Math.random(), a0 = Math.random() * 6.283, turn = (Math.random() < 0.5 ? -1 : 1) * (1.2 + 1.6 * Math.random()), h0 = 0.8 + 7 * Math.random() ** 1.4, w1 = 1 + 3 * Math.random(), f1 = Math.random() * 6.3, rise = (Math.random() - 0.4) * 6, pull = (Math.random() - 0.5) * 9;
      const at = (u, o) => { const t = a0 + turn * u, rr = r + pull * u + 1.4 * Math.sin(u * w1 * 4 + f1); o.set(feet.x + Math.cos(t) * rr, feet.y + Math.max(0.5, h0 + rise * u + 0.9 * Math.sin(u * w1 * 5 + f1 * 2)), feet.z + Math.sin(t) * rr); };
      for (let i = 0; i <= SEGS; i++) {
        const u = i / SEGS; at(u, a); at(u + 0.01, b); b.sub(a).normalize();
        for (let e = 0; e < 2; e++) { const n = (k * (SEGS + 1) + i) * 2 + e; tp[n * 3] = a.x; tp[n * 3 + 1] = a.y; tp[n * 3 + 2] = a.z; td[n * 3] = b.x; td[n * 3 + 1] = b.y; td[n * 3 + 2] = b.z; ts[n * 2] = u; ts[n * 2 + 1] = e ? 1 : -1; }
      }
    }
    for (const k of ['position', 'along', 'at']) tg.attributes[k].needsUpdate = true;
  }

  let hands = 0.9, spin = 0, ripple = 0, streak = 0, wave = 9;
  let warming = 0, on = 0, written = 0, angle = 0, real = 0, ring = -1, flash = 0, gold = 0;
  const centre = new THREE.Vector3();
  const cues = [];
  let only = 0, stood = 0;

  // (called, for so long; time moving again, for so long; stopped, for so long; and when it last moved again)
  let call = -1, callFor = CALL, going = -1, stillFor = 0, lastGo = -99, shake = 0, fov = 0, counted = 0, lateNotes = 0;
  const za = { at: new THREE.Vector3(), ring: -1, turn: 0, hue: 0, bright: 0, bulge: 0, blur: 0, outside: 0, inside: 0 };
  const feetAt = new THREE.Vector3();
  const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  function stop(feet, tip) {
    // (what has happened since the last entry is written down first, the ground with it, so that nothing is left out of what can be gone back over)
    since = CELLS_EVERY; note(Math.max(acc, 1e-3)); acc = 0;
    stood = 0; phase = 'still'; frac = 0; speed = 0; wound = false; backFor = 0; most = Math.max(1, log.length);
    centre.set(feet.x, feet.y + 1.1, feet.z);
    call = -1; going = -1; stillFor = 0; counted = 0; lateNotes = 0; wave = 9; shake = 1; hang(feet);
    for (let i = 0; i < MOTES; i++) {
      const a = Math.random() * 6.283, r = 1.2 + 22 * Math.random() ** 0.7, x = feet.x + Math.cos(a) * r, z = feet.z + Math.sin(a) * r;
      mp[i * 3] = x; mp[i * 3 + 1] = world.ground(x, z) + 0.2 + 5.5 * Math.random() ** 1.6; mp[i * 3 + 2] = z; ms[i] = Math.random();
    }
    mg.attributes.position.needsUpdate = true; mg.attributes.seed.needsUpdate = true;
    for (const m of dials) m.position.set(feet.x, feet.y + m.userData.h, feet.z);
    written = 0;
    cues.push('stop');
  }
  /** Time is called on: the words are said, and then it stops. */
  function begin() { if (phase !== 'idle' || call >= 0) return; call = 0; callFor = real - lastGo < 16 ? CALL_AGAIN : CALL; cues.push(callFor < CALL ? 'callAgain' : 'call'); }
  /** Time is let move again: a moment, and then all of it goes. */
  function move() { if (phase === 'idle' || going >= 0) return; if (phase === 'back') { phase = 'still'; speed = 0; } going = 0; cues.push('resume'); }
  /** What was wound back is made so, and time goes on standing still: what is cast now is cast on the world as it is seen. */
  function settle() { if (phase === 'idle' || !wound) return; if (phase === 'back') { speed = 0; cues.push('still'); } make(); wound = false; frac = 0; phase = 'still'; most = Math.max(1, log.length); }

  // What is done to the picture, beat by beat (s from when it stopped; from the anime's own, frame by frame): the ring out
  // (0.28), all of it turned about and its hues run through (to 1.0), the ring in (to 1.4). And as time moves again, all
  // of that quickly and the other way: the world floods back out from them.
  let zaOut = 0;
  function colours(dt) {
    za.ring = -1; za.turn = za.hue = za.bright = za.bulge = za.blur = za.outside = za.inside = 0; fov = 0;
    if (phase === 'idle' && call < 0) {
      // (let go: the ring goes out, and everything in it is itself again)
      if (zaOut > 0) { zaOut = Math.max(0, zaOut - dt); const u = 1 - zaOut / 0.5, o = u * (2 - u); za.ring = 0.08 + 1.6 * o; za.inside = 0; za.outside = 1; za.bright = 1.1 * (1 - u); za.blur = 0.5 * (1 - u); za.bulge = 0.45 * (1 - u) ** 2; fov = 7 * (1 - u) ** 2; }
      return;
    }
    if (call >= 0) { const u = call / callFor, k = ease((u - 0.7) / 0.3); za.blur = 0.16 * k; za.bulge = -0.1 * k; fov = -7 * ease(u); return; }
    const T = stillFor;
    za.outside = za.inside = 1;
    if (T < RING) {
      if (T < 0.28) { const u = T / 0.28; za.ring = 0.05 + 1.75 * u * u * (1.6 - 0.6 * u); za.outside = 0; za.bright = 1.25; za.blur = 0.55; za.bulge = 0.75 * u; za.turn = 1; za.hue = 0; }
      else if (T < 1.0) {
        const u = (T - 0.28) / 0.72;
        za.ring = 9; za.turn = 1;
        // (held a while at violet, then through rose and green to yellow)
        za.hue = u < 0.3 ? 0.3 * u : 0.09 + 2.91 * ease((u - 0.3) / 0.66);
        za.bulge = 0.75 + 0.25 * Math.sin(u * 3.1416); za.blur = 0.3 * Math.max(Math.exp(-u * 14), Math.exp(-Math.abs(u - 0.42) * 16) * 0.8, Math.exp(-(1 - u) * 12));
      } else { const u = (T - 1.0) / 0.4; za.ring = 1.75 * (1 - ease(u)) - 0.02; za.turn = 1; za.hue = 3; za.bright = 1.2 * (1 - 0.4 * u); za.bulge = 0.75 * (1 - u); za.blur = 0.6 * (1 - u); }
      fov = 9 * Math.sin(Math.min(1, T / RING) * 3.1416);
    }
    if (going >= 0) { const u = Math.min(1, going / RESUME); za.ring = 1.5 * (1 - ease(u)); za.turn = 0.85 * ease(u * 3); za.hue = 3 - 3 * u; za.inside = 1; za.outside = 1; za.bright = 0.9 * u; za.blur = 0.35 * u; za.bulge = -0.35 * ease(u); fov = -9 * ease(u); }
  }

  return {
    get phase() { return phase; },
    /** How fast the world's own time runs: not at all while it is stopped or wound back. (As it is called, the last of it goes slowly.) */
    get pace() { return phase !== 'idle' ? 0 : call >= 0 ? 1 - 0.9 * ease((call - callFor + 0.3) / 0.3) : 1; },
    /** It stands still (wound back or not). */
    get stopped() { return phase !== 'idle'; },
    /** The world's own time (s): run down as it is wound back. */
    get wt() { return wt; },
    /** How far it is called (0 to 1; 0 when it is not); whether it was called only a moment ago; how far time has come to moving again (0: it is not). */
    get calling() { return call < 0 ? 0 : Math.min(1, call / callFor); }, get again() { return callFor < CALL; }, get called() { return call; },
    get going() { return going < 0 ? 0 : Math.min(1, going / RESUME); },
    /** How long it has stood still (s), as they who walk in it have it. */
    get stillFor() { return phase === 'idle' ? 0 : stillFor; },
    /** Whether time was let go this frame: taken once. */
    get moved() { const m = moved; moved = false; return m; },
    /** Begun, or let go, whatever is in hand. */
    set only(v) { only = v; },
    get only() { return only; },
    get stopLeft() { return only > 0 && phase === 'still' ? Math.max(0, 1 - stood / only) : 0; },
    toggle() { if (only) return; if (phase !== 'idle') move(); else begin(); },
    settle, resume: move,
    /** The picture of it, for page.js: null when there is none. */
    get za() { return phase === 'idle' && call < 0 && zaOut <= 0 ? null : za; },
    get shake() { return shake * shake * 0.9 + (call >= 0 ? 0.25 * (call / callFor) ** 2 : 0); }, get fov() { return fov; },
    /** How fast it is being wound back, in seconds of the world a second (0 when it is not). */
    get back() { return phase === 'back' && log.length ? speed : 0; },
    /** How much of what is written down is still ahead of where time now stands (1: none wound back; 0: all of it). */
    get left() { return phase === 'idle' ? 0 : Math.min(1, log.length / most); },
    // (the colour is drained by half, toward a cold silver, so that fire is still fire; toward old gold while it winds back)
    get dark() { return on * gold * 0.7; },
    get tint() { return [0.4 + 0.2 * gold, 0.47 + 0.02 * gold, 0.62 - 0.32 * gold, 0.5]; },
    get white() { return flash * 0.35; },
    get shockR() { return ring < 0 ? 0 : ring; },
    get shockP() { return ring < 0 ? 0 : Math.max(0, 1 - ring / 90) * 0.8; },
    get centre() { return centre; },
    get on() { return on; },
    /** A frame of ink as it stops: 1, then -1, then none. */
    get ink() { return 0; },
    /** How far out from the middle of the view the colour has gone (9: all of it). */
    get wave() { return wave; },
    /** How much the picture is drawn out and its colours parted, while it is wound back. */
    get streak() { return streak; },
    /** How much of the world's time was gone back over this frame, in seconds (stretches skipped and all). */
    get went() { return went; },
    /** What has just happened, for the sound: 'stop', 'back', 'still', 'go'. Taken once. */
    heard() { return cues.splice(0); },
    /** The same, to be looked at and not taken (before the sound takes it). */
    get cues() { return cues; },
    get entries() { return log.length; },
    get bytes() { return bytes; },

    /** The button, each frame, while this spell is in hand. */
    hold(down, dt, feet, tip) {
      if (only) { if (down && !pressed && phase === 'idle' && call < 0) begin(feet, tip); pressed = Boolean(down); return; }
      void feet; void tip;
      if (down && !pressed) {
        pressed = true; heldFor = 0;
        if (phase === 'idle') { begin(); fresh = true; } else fresh = false;
      } else if (!down && pressed) {
        pressed = false;
        // (a press that wound time back leaves it stopped; only a short press of its own lets it go)
        if (phase === 'back') { phase = 'still'; speed = 0; cues.push('still'); }
        else if (phase === 'still' && !fresh && !woundNow) move();
        woundNow = false;
      }
      if (down && phase !== 'idle') {
        heldFor += dt;
        if (phase === 'still' && going < 0 && heldFor > (fresh ? RING + 0.2 : 0.25) && log.length) { phase = 'back'; backFor = 0; woundNow = true; if (!wound) { wound = true; if (M) M.replay = true; } cues.push('back'); }
      }
    },
    /** Another spell is taken in hand: time is let go. */
    /** What has been written down is thrown away, and nothing is written for a moment: the world has been put back
     *  as it first was, and there is nothing before that to go back to. */
    // (nothing is made of what was wound back, and nothing is let go that would land: the world is being put back by
    // other hands, and whatever it stands behind only goes)
    forget(secs = 2.5) {
      const was = phase !== 'idle' || call >= 0;
      if (wound && M) M.replay = false;
      pressed = false; woundNow = false; call = -1; phase = 'idle'; wound = false; speed = 0; frac = 0; acc = 0; going = -1; zaOut = 0; treeNow.clear();
      if (was) cues.push('gone');
      log = []; bytes = 0; forgetting = secs; since = CELLS_EVERY;
    },
    end() { pressed = false; call = -1; if (phase !== 'idle') { letGo(); cues.push('go'); } },
    /** Another spell is taken in hand: time stays as it is, and the button is no longer its. */
    letBe() { if (phase === 'back') { phase = 'still'; speed = 0; cues.push('still'); } pressed = false; woundNow = false; },

    /** Before the world is drawn: if time is being wound back, the world is put back by so much. */
    before(dt, feet = null) {
      if (only && phase === 'still' && (stood += dt) >= only && going < 0) move();
      real += dt; went = 0;
      if (feet) feetAt.copy(feet);
      za.at.copy(feetAt).setY(feetAt.y + 1.15);
      if (call >= 0) { call += dt; if (call >= callFor) stop(feetAt); }
      else if (phase !== 'idle') {
        stillFor += dt;
        if (going >= 0) { going += dt; if (going >= RESUME) { letGo(); cues.push('go'); zaOut = 0.5; } }
        else if (phase === 'still' && Math.floor(stillFor) > counted && counted < 9) { counted = Math.floor(stillFor); cues.push(`second${counted}`); }
      }
      colours(dt);
      if (phase === 'back') {
        backFor += dt;
        speed = 0.6 + 2.6 * Math.min(1, backFor / 3.5) ** 1.5;
        let by = speed * dt;
        wt -= by;
        // (a stretch in which nothing happened is not waited through: time goes straight to the last thing that did)
        const top = log[log.length - 1];
        if (top && wt > top.t + 0.12) { by += wt - top.t - 0.12; wt = top.t + 0.12; }
        while (log.length && wt <= log[log.length - 1].t - log[log.length - 1].dt) undo(log.pop());
        frac = 0;
        if (!log.length) { phase = 'still'; speed = 0; cues.push('still'); }
        else { const e = log[log.length - 1]; if (wt < e.t) { frac = Math.min(1, (e.t - wt) / e.dt); if (M) put(e, frac); } }
        went = by;
      }
      // what is seen
      const want = phase === 'idle' ? 0 : 1;
      on += (want - on) * Math.min(1, dt * (want ? 9 : 3.5));
      gold += ((phase === 'back' ? 1 : 0) - gold) * Math.min(1, dt * 5);
      if (phase !== 'idle') written = Math.min(1, written + dt * 1.5);
      // (its hands run back as far as time has; its band of hours creeps; rings of light run in while it is wound)
      hands -= went * 1.15; spin += went * 0.1; if (phase === 'back') ripple += dt * 0.75;
      streak += ((phase === 'back' ? 0.5 + 0.17 * speed : 0) - streak) * Math.min(1, dt * 6);
      if (wave < 9) { wave += dt * 3.4; if (wave > 1.5) wave = 9; }
      if (ring >= 0) { ring += dt * 150; if (ring > 90) ring = -1; }
      shake = Math.max(0, shake - dt * 2.4);
      flash = Math.max(0, flash - dt * 4);
      const show = on > 0.004 || warming-- > 0;
      // (the dial is only there while time is wound back)
      const dialOn = on * Math.min(1, gold * 1.2);
      dials.forEach((m) => { m.visible = dialOn > 0.004 || warming > 0; if (m.visible) m.position.set(feetAt.x, feetAt.y + m.userData.h, feetAt.z); const u = m.material.uniforms; u.uOn.value = dialOn; u.uWritten.value = written; u.uHands.value = hands; u.uSpin.value = spin; u.uGold.value = gold; u.uRipple.value = ripple; u.uReal.value = real; });
      threads.visible = show; threads.material.uniforms.uOn.value = on * ease((stillFor - 1.15) / 0.5) * (1 - ease(going / 0.3)); threads.material.uniforms.uReal.value = real;
      U.uMine.value = phase === 'idle' && call < 0 && zaOut <= 0 ? 1 : 0;
      motes.visible = show; motes.material.uniforms.uOn.value = on * 0.55; motes.material.uniforms.uReal.value = real;
    },
    /** After the world has moved on by dt of its own time: it is written down. */
    after(dt) {
      // (where the pieces are comes back from the physics a frame or two late: what arrives after time has stopped is
      // written down too, until it is first wound back, or it would be left out of what can be undone)
      if (phase === 'still' && !wound) { if (stillFor < 0.4 || ++lateNotes % 8 === 0) { since = CELLS_EVERY; note(1e-3); } return; }
      if (phase !== 'idle' || dt <= 0) return;
      acc += dt; wt += dt;
      if (acc >= 1 / RATE) { note(acc); acc = 0; }
    },
    /** Drawn once, unseen, while the game loads: the card builds what it needs for them then, and not at the first cast. */
    warm() { warming = 2; },
    resize(tall) { motes.material.uniforms.uTall.value = tall; },
  };
}

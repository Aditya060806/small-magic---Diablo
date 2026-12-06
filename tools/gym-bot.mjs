// The Feel Gym's scripted player, shared by tools/gym-check.mjs and tools/gym-reel.mjs: put on the page with
// `await page.evaluate(GYM_BOT, opts)`, then `window.BOT.frame(dt)` steps one frame of the world with it playing.
//
// What it does, by drill (it reads his warnings off the feel bus, as a player reads the glint):
//   slip        dashes on every warning: every other one early (a plain slip), the rest on the glint (perfect)
//   hung        dashes on the glint, then fire at him (the counter)            counter   the same
//   break       dashes on the glint, fire after                                weight    dashes on the glint
//   reaction    frost held on him until the cold is in him (or 3.5 s), then fire; dashes his Rend
//   intercept   his Rend: a gust cast on the glint (turn), or the ward raised as it arrives (G), in turn; his shards
//               likewise, as they come near
//   impact      the Void Lance, held and let go, now and then
//   spar        dashes on the glint, fire now and then
// It records every event on the feel bus (`B.events`), what the director fired (`B.fired`) and when a still is due.
export const GYM_BOT = (opts = {}) => {
  const L = window.lab;
  const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
  L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
  const B = window.BOT = { t: 0, plan: [], fired: [], events: {}, log: [], cast: null, castCool: 1, shotAt: [], slipN: 0, cutN: 0, release: 0, seen: new Set(), opts };
  const id = () => L.gym.drill.id;
  const at = (t, what, o = {}) => { B.plan.push({ t, what, ...o }); B.plan.sort((a, b) => a.t - b.t); };
  L.feelBus.on('*', (p, type) => {
    B.events[type] = (B.events[type] ?? 0) + 1;
    if (type === 'deflect') B.log.push({ t: +B.t.toFixed(2), type, how: p.how, returned: p.returned, shot: p.shot });
    else if (['slip', 'perfectSlip', 'counter', 'thermalShock', 'break', 'impact', 'heavyWindup', 'gym:exchange', 'warded', 'hurt'].includes(type)) B.log.push({ t: +B.t.toFixed(2), type, ...(type === 'heavyWindup' ? { eta: +p.eta.toFixed(2) } : {}), ...(type === 'gym:exchange' ? { n: p.n, move: p.move } : {}) });
  });
  L.feelBus.on('perfectSlip', () => { if (['hung', 'counter', 'break', 'spar'].includes(id())) B.counterAt = B.t + 0.12; });
  L.feelBus.on('tell', (p) => {
    const d = id(), eta = p.eta ?? 0.5;
    if (p.kind === 'peril') { at(B.t + Math.max(0, eta - 0.25), 'dash'); return; }
    if (p.kind !== 'parry') return;
    if (d === 'intercept') {
      // (his glint, not the waver of the Rend already flying: one answer to each Rend, a gust and a ward in turn)
      if (eta < 0.2) return;
      B.cutN++;
      if (B.cutN % 2) at(B.t + Math.max(0, eta - 0.3), 'gust'); else at(B.t + Math.max(0, eta - 0.05), 'ward');
      return;
    }
    if (d === 'impact') return;
    const early = d === 'slip' && (B.slipN++ % 2 === 0);
    at(B.t + Math.max(0, eta - (early ? 0.3 : 0.09)), 'dash');
  });
  L.feelBus.on('feel:fired', (f) => { B.fired.push({ t: +B.t.toFixed(2), ...f }); if (f.tier >= 1) B.shotAt.push({ at: B.t + 0.05, name: `${f.event}-${f.variant}` }); });
  function press(key, hold) { const i = L.keyIndex(key); if (i < 0) return; L.spells.select(i); L.spells.press(); B.cast = { t: 0, hold, key }; }
  B.frame = (dt = 1 / 60) => {
    B.t += dt;
    const K = L.kings.first, f = L.walker.feet, d = id();
    // (the eye on him, as a player keeps it: the view's own line brought onto his chest, so that what is aimed lands on him)
    if (K?.entity) {
      const c = L.camera.position, dv = B.dv ??= new L.THREE.Vector3(), p = K.entity.pos; L.camera.getWorldDirection(dv);
      const tx = p.x - c.x, ty = p.y + 1.2 - c.y, tz = p.z - c.z, h = Math.hypot(tx, tz);
      let dy = Math.atan2(tx, tz) - Math.atan2(dv.x, dv.z); dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
      L.walker.yaw += 0.6 * dy;
      if (L.walker.pitch != null) L.walker.pitch = Math.max(-0.6, Math.min(0.6, L.walker.pitch + 0.6 * (Math.atan2(-ty, h) + Math.asin(Math.max(-1, Math.min(1, dv.y))))));
    }
    while (B.plan.length && B.plan[0].t <= B.t) {
      const p = B.plan.shift();
      // (close in, a dash back and aside; at range, aside, so that he stays in reach of what is poured on him)
      if (p.what === 'dash') { const far = (L.gym.drill.near ?? 4) > 6; inp.dash = true; inp.move.y = far ? 0 : -1; inp.move.x = (Math.random() < 0.5 ? 1 : -1) * (far ? 1 : 0.6); B.release = B.t + 0.15; }
      else if (p.what === 'gust') { if (B.cast) L.spells.release(); press('wind', 0.06); }
      else if (p.what === 'ward') L.intercept?.raise();
    }
    if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
    // (at range, walked back toward where the drill wants you when a dash has taken you too far)
    if (!B.release && K?.entity && (L.gym.drill.near ?? 4) > 6) { const dd = Math.hypot(K.entity.pos.x - f.x, K.entity.pos.z - f.z); inp.move.y = dd > L.gym.drill.near + 2.5 ? 1 : 0; }
    // his shards (the intercept drill): turned or warded as they come
    if (d === 'intercept' && K?.shots) for (const s of K.shots.list()) {
      if (s.kind !== 'shard' || B.seen.has(s.ref)) continue;
      if (s.eta < 0.3) { B.seen.add(s.ref); B.cutN++; if (B.cutN % 2) { if (B.cast) L.spells.release(); press('wind', 0.04); } else at(B.t + Math.max(0, s.eta - 0.06), 'ward'); }
    }
    // casting what the drill hands you
    B.castCool -= dt;
    if (B.cast) {
      B.cast.t += dt;
      const done = B.cast.key === 'frost' ? (K?.chill ?? 0) > 0.55 || B.cast.t >= 3.5 : B.cast.t >= B.cast.hold;
      if (done) { L.spells.release(); B.cast = null; }
    } else if (K?.phase === 'fight') {
      if (B.counterAt && B.t >= B.counterAt) { B.counterAt = 0; press('fire', 0.12); B.castCool = 1.2; }
      else if (B.castCool <= 0) {
        if (d === 'reaction') { if ((K.chill ?? 0) > 0.45) { press('fire', 0.12); B.castCool = 2.4; } else { press('frost', 9); B.castCool = 0.2; } }
        else if (d === 'impact' && K.broken) { press('purple', 2.0); B.castCool = 3.5; }
        else if (d === 'spar') { press('fire', 0.35); B.castCool = 1.6; }
      }
    }
    L.step(dt);
  };
};

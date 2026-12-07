// A playable boss body and four direct attacks for each of the meadow's three bosses.
// The boss AI and its entity are deliberately separate: the player drives this body.
import * as THREE from 'three';
import { createBody as createGeneralBody } from './mahoraga-body.js';
import { createBody as createKingBody } from './king-body.js';
import { loadModel as loadKingModel } from './king-model.js';
import { loadTitan } from './titan.js';

const FORMS = [
  { id: 'mahoraga', name: 'Mahoraga', title: 'The Divine General', image: 'ui/12.webp', tint: '#e9d4a6', moves: ['Extermination Blade', 'Burst Step', 'Crushing Stomp', 'World-Cutting Slash', 'Stone Hurl', 'Wheel Guard'], waits: [0.8, 3.5, 5.5, 14, 3.5, 12] },
  { id: 'orvane', name: 'Orvane', title: 'The Ashen King', image: 'ui/15.webp', tint: '#ed7943', moves: ['Rend', 'Sunder', 'The Pyre', 'Ashen Court', 'The Rift', 'Null Veil'], waits: [0.65, 3.5, 5.5, 18, 13, 12] },
  { id: 'hyperion', name: 'Hyperion', title: 'The Sun That Walks', image: 'ui/boss-sun-medal.webp', tint: '#ffd277', moves: ['Thrown Sun', 'Solar Sweep', 'Titan Stomp', 'Supernova', 'Twin Suns', 'Eclipse'], waits: [1.4, 4, 6, 20, 8, 17] },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;

export function createShapeshifter({ air, world, scene, camera, walker, me, entities, player, fx, fire, ruin, dragon, mahoraga, kings, dom, canOpen }) {
  const style = document.createElement('style');
  style.textContent = `
    #shape-wheel[hidden],#shape-bar[hidden]{display:none!important}
    #shape-wheel{position:fixed;inset:0;z-index:80;background:radial-gradient(circle at 50% 45%,#1b1726ee,#06070aee 75%);display:flex;align-items:center;justify-content:center;color:#f6eddb;font-family:Georgia,serif;pointer-events:auto}
    #shape-wheel .wrap{width:min(950px,94vw);text-align:center}
    #shape-wheel h2{font-size:clamp(32px,4vw,54px);font-weight:400;margin:0 0 5px;letter-spacing:.07em}
    #shape-wheel .sub{font:12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.24em;color:#c7bba5;margin-bottom:26px}
    #shape-wheel .forms{display:flex;gap:clamp(8px,2vw,26px);align-items:center;justify-content:center}
    #shape-wheel button.form{width:min(29vw,248px);aspect-ratio:1;border-radius:50%;border:2px solid color-mix(in srgb,var(--tone),transparent 24%);background:radial-gradient(circle,#28222b 0 48%,#0a0b11 74%);color:#fff5e7;cursor:pointer;box-shadow:0 0 0 8px #ffffff0a,inset 0 0 35px #000,0 0 30px color-mix(in srgb,var(--tone),transparent 75%);transition:transform .18s,box-shadow .18s;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:15px}
    #shape-wheel button.form:hover,#shape-wheel button.form:focus-visible,#shape-wheel button.form.chosen{transform:scale(1.07);box-shadow:0 0 0 8px color-mix(in srgb,var(--tone),transparent 80%),0 0 55px color-mix(in srgb,var(--tone),transparent 50%);outline:0}
    #shape-wheel img{width:34%;height:34%;object-fit:contain;filter:drop-shadow(0 0 14px var(--tone))}
    #shape-wheel strong{font-size:clamp(16px,2vw,24px);font-weight:400;margin-top:5px}
    #shape-wheel small{font:10px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.13em;color:var(--tone);margin-top:5px}
    #shape-wheel .moves{font:11px/1.6 system-ui,sans-serif;color:#d9d1c8;margin-top:12px;min-height:54px;max-width:88%}
    #shape-wheel .foot{font:12px system-ui,sans-serif;color:#a79f9c;margin-top:28px}
    #shape-bar{position:fixed;z-index:31;bottom:26px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;max-width:96vw;overflow:auto;background:#090a12d9;border:1px solid #f5e5ca55;border-radius:12px;padding:8px 10px;color:#f9f0e0;font:12px system-ui,sans-serif;backdrop-filter:blur(10px)}
    #shape-bar .name{font:18px Georgia,serif;padding:0 12px;color:var(--tone);white-space:nowrap}
    #shape-bar button{background:#25212b;border:1px solid #9f8a6b88;border-radius:6px;color:#f6eddb;min-height:36px;padding:4px 9px;cursor:pointer;white-space:nowrap}
    #shape-bar button.on{border-color:var(--tone);background:#564633}
    #shape-bar button[disabled]{opacity:.45;cursor:default}
    #shape-bar .cd{font-size:10px;opacity:.8}
    @media(max-width:700px){#shape-wheel .forms{gap:4px}#shape-wheel button.form{width:31vw;padding:7px}#shape-wheel .moves{display:none}#shape-bar{max-width:94vw;overflow:auto;bottom:8px}#shape-bar .name{font-size:14px}}
  `;
  const wheel = document.createElement('div'); wheel.id = 'shape-wheel'; wheel.hidden = true;
  wheel.innerHTML = `<div class="wrap"><h2>Choose your shape</h2><div class="sub">Three wills · one body</div><div class="forms">${FORMS.map((f, i) => `<button class="form" data-form="${i}" style="--tone:${f.tint}"><img src="${f.image}" alt=""><strong>${f.name}</strong><small>${f.title}</small><span class="moves">${f.moves.join(' · ')}</span></button>`).join('')}</div><div class="foot">Click a wheel or press 1–3 · Esc to return · 1–6 choose attacks · 0 returns to Warden</div></div>`;
  const bar = document.createElement('div'); bar.id = 'shape-bar'; bar.hidden = true;
  document.body.append(style, wheel, bar);
  let form = null, chosen = 0, ability = 0, castDown = false, shown = false, t = 0, attack = 0, shield = 0, court = 0, courtPulse = 0, eclipse = 0, loading = false;
  const bodies = {}, waits = Object.fromEntries(FORMS.map((f) => [f.id, f.moves.map(() => 0)]));
  const adapted = new Map(), shots = [], look = V(), start = V(), end = V(), temp = V();
  const takes = player.takes.bind(player);
  player.takes = (hit) => {
    if (shield > 0 && form && hit.amount > 0) { player.slip(.2); return; }
    if (form === 'mahoraga' && hit.amount > 0) {
      const key = hit.phenomenon ?? hit.kind ?? 'impact', n = adapted.get(key) ?? 0;
      hit = { ...hit, amount: hit.amount * Math.max(0.2, 1 - n * 0.18) };
      adapted.set(key, Math.min(4, n + 1));
      if (n < 4) pulse(walker.feet.clone().add(V(0, 4.9, 0)), [1, .85, .52], 18, 3);
    }
    takes(hit);
  };
  const pulse = (p, colour, count = 35, radius = 6) => {
    for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2, speed = radius * (1.2 + Math.random()); fx.spawn({ kind: 5, x: p.x, y: p.y + .15, z: p.z, vx: Math.cos(a) * speed, vy: .7 + Math.random() * 3, vz: Math.sin(a) * speed, life: .35 + Math.random() * .5, size: [.035, .035], colour, alpha: .9 }); }
  };
  const trail = (a, b, colour, count = 36) => {
    for (let i = 0; i < count; i++) { const p = temp.copy(a).lerp(b, i / Math.max(1, count - 1)); fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * 2, vy: Math.random() * 2, vz: (Math.random() - .5) * 2, life: .35 + Math.random() * .25, size: [.13, .06], colour }); }
  };
  const aim = (distance = 32) => { camera.getWorldDirection(look); start.copy(walker.feet).add(V(0, 3, 0)); end.copy(start).addScaledVector(look, distance); return end; };
  const harm = (kind, at, r, amount, to = null, push = 4) => { const hit = entities.harm({ kind, at, r, amount, to, push, from: player, falloff: !to }); if (dragon?.active) { if (to) dragon.projectile(at.clone(), to.clone(), amount * .5); else dragon.area(at, r, amount * .5, kind); } return hit; };
  const explode = (at, radius, amount, kind, colour, { burn = false, dig = true } = {}) => {
    harm(kind, at, radius, amount, null, 9); pulse(at, colour, 72, radius); if (dig) { if (world.digs) world.dig(at.x, at.z, Math.min(radius * .5, 6), Math.min(radius * .17, 2)); ruin?.blast(at.clone().add(V(0, 1, 0)), radius * 1.6, 2.5); } if (burn) { world.mark(at.x, at.z, radius * .75, 0, .8); fire.ignite(at.x, at.z, radius * .8); }
  };
  const line = (kind, length, width, amount, colour) => { aim(length); trail(start, end, colour, 52); harm(kind, start.clone(), width, amount, end.clone(), 7); return end.clone(); };
  const shoot = (kind, speed, radius, amount, colour) => { aim(40); shots.push({ kind, p: start.clone(), d: look.clone(), target: end.clone(), speed, radius, amount, colour, life: 0 }); pulse(start, colour, 20, 2); };
  async function bodyFor(id) {
    if (bodies[id]) return bodies[id];
    if (id === 'mahoraga') { const data = await mahoraga?.shape; const b = createGeneralBody({ air, ...(data ? { data } : {}) }); b.root.visible = false; b.wheel.visible = true; b.wheelPivot.position.y = 6.5; b.root.add(b.wheelPivot); scene.add(b.root); return (bodies[id] = b); }
    if (id === 'orvane') { const data = await loadKingModel('./king/orvane_model.glb').catch(() => kings?.first?.bodyData); const b = createKingBody({ air, ...(data ? { data } : {}), ground: (x, z) => world.ground(x, z) }); b.root.visible = false; scene.add(b.root); return (bodies[id] = b); }
    const b = await loadTitan({ air, world, scene, tall: 6 }); b.body.visible = false; b.sunSize = 0; b.update(0, camera, null); return (bodies[id] = b);
  }
  const paintBar = () => {
    if (!form) { bar.hidden = true; return; }
    const f = FORMS.find((x) => x.id === form); bar.hidden = false; bar.style.setProperty('--tone', f.tint);
    bar.innerHTML = `<span class="name">${f.name}</span>${f.moves.map((move, i) => `<button data-move="${i}" class="${ability === i ? 'on' : ''}" ${waits[form][i] > 0 ? 'disabled' : ''}><b>${i + 1}</b> ${move}${waits[form][i] > 0 ? ` <span class="cd">${waits[form][i].toFixed(1)}s</span>` : ''}</button>`).join('')}<button data-wheel="1">Change form</button><button data-human="1">Warden</button>`;
  };
  function close() { shown = false; wheel.hidden = true; }
  function open() { if (!canOpen() || loading) return false; shown = true; wheel.hidden = false; chosen = Math.max(0, FORMS.findIndex((f) => f.id === form)); wheel.querySelectorAll('.form').forEach((b, i) => b.classList.toggle('chosen', i === chosen)); document.exitPointerLock?.(); return true; }
  function clear() { close(); form = null; castDown = false; shots.length = 0; court = 0; shield = 0; eclipse = 0; document.getElementById('spells').style.opacity = ''; for (const [id, b] of Object.entries(bodies)) { if (id === 'hyperion') { b.sunSize = 0; b.eclipse = false; b.update(0, camera, null); b.body.visible = false; } else b.root.visible = false; } bar.hidden = true; }
  async function choose(i) {
    if (!shown || loading || i < 0 || i >= FORMS.length) return;
    loading = true; const id = FORMS[i].id; wheel.querySelector('.sub').textContent = `Becoming ${FORMS[i].name}…`;
    try {
      const b = await bodyFor(id); clear(); form = id; ability = 0; castDown = true; t = 0; adapted.clear(); document.getElementById('spells').style.opacity = '0';
      if (id === 'hyperion') { b.sunSize = 1; b.body.visible = true; } else b.root.visible = true;
      pulse(walker.feet.clone().add(V(0, 1, 0)), id === 'hyperion' ? [1, .72, .22] : id === 'orvane' ? [1, .35, .12] : [1, .85, .55], 100, 8);
      paintBar();
    } catch (e) { console.error('Shapeshifter form failed:', e); wheel.querySelector('.sub').textContent = 'This form could not load. Choose another.'; }
    finally { loading = false; }
  }
  function cast() {
    if (!form || shown || !canOpen() || waits[form][ability] > 0 || player.felled) return false;
    const a = ability, p = walker.feet.clone(), forward = V(Math.sin(walker.yaw), 0, Math.cos(walker.yaw));
    waits[form][a] = FORMS.find((f) => f.id === form).waits[a]; attack = 1;
    if (form === 'mahoraga') {
      if (a === 0) line('slash', 10, 1.8, 145, [1, .91, .7]);
      if (a === 1) { const from = p.clone().add(V(0, 2, 0)); walker.shove(forward.x * 10, forward.z * 10); shield = .75; const to = walker.feet.clone().add(V(0, 2, 0)); trail(from, to, [1, .85, .58], 60); harm('impact', from, 2.3, 135, to, 12); }
      if (a === 2) explode(p, 8, 180, 'impact', [1, .75, .45]);
      if (a === 3) { line('slash', 52, 3.5, 430, [1, .95, .8]); ruin?.blast(end, 8, 4); if (world.digs) world.dig(end.x, end.z, 6, 1.5); }
      if (a === 4) shoot('impact', 28, 4.5, 190, [.85, .72, .52]);
      if (a === 5) { shield = 3.5; pulse(p.clone().add(V(0, 5, 0)), [1, .85, .55], 90, 7); }
    } else if (form === 'orvane') {
      if (a === 0) line('rend', 28, 1.4, 125, [1, .35, .18]);
      if (a === 1) explode(p.clone().addScaledVector(forward, 4), 5.5, 200, 'sunder', [1, .45, .18]);
      if (a === 2) shoot('fire', 32, 6, 215, [1, .36, .12]);
      if (a === 3) { court = 7; courtPulse = 0; pulse(p, [1, .29, .12], 100, 16); }
      if (a === 4) { line('rift', 58, 4.2, 390, [1, .32, .16]); ruin?.blast(end, 10, 4); }
      if (a === 5) { shield = 3.5; pulse(p.clone().add(V(0, 2, 0)), [.85, .23, .12], 70, 6); }
    } else {
      if (a === 0) shoot('fire', 24, 5.5, 185, [1, .83, .36]);
      if (a === 1) line('fire', 38, 3, 220, [1, .88, .47]);
      if (a === 2) explode(p, 9, 200, 'impact', [1, .76, .24], { burn: true });
      if (a === 3) explode(p.clone().addScaledVector(forward, 8), 17, 500, 'fire', [1, .93, .54], { burn: true });
      if (a === 4) { shoot('fire', 31, 5, 160, [1, .82, .32]); shoot('fire', 31, 5, 160, [1, .82, .32]); shots.at(-2).d.applyAxisAngle(V(0, 1, 0), -.13); shots.at(-1).d.applyAxisAngle(V(0, 1, 0), .13); }
      if (a === 5) { eclipse = 6; courtPulse = 0; bodies.hyperion.eclipse = true; pulse(p.clone().add(V(0, 5, 0)), [1, .64, .2], 100, 14); }
    }
    paintBar(); return true;
  }
  wheel.addEventListener('click', (e) => { const b = e.target.closest('[data-form]'); if (b) { choose(Number(b.dataset.form)); dom.requestPointerLock?.().catch?.(() => {}); } });
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.move != null) { ability = Number(b.dataset.move); paintBar(); } else if (b.dataset.wheel) open(); else if (b.dataset.human) clear(); });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    if (shown) { if (/^Digit[1-3]$/.test(e.code)) { choose(Number(e.code.at(-1)) - 1); dom.requestPointerLock?.().catch?.(() => {}); e.preventDefault(); } else if (e.code === 'Escape' || e.code === 'KeyG') { close(); e.preventDefault(); } return; }
    if (!canOpen()) return;
    if (e.code === 'KeyG') { open(); e.preventDefault(); }
    else if (form && /^Digit[1-6]$/.test(e.code)) { ability = Number(e.code.at(-1)) - 1; paintBar(); e.preventDefault(); }
    else if (form && e.code === 'Digit0') { clear(); e.preventDefault(); }
  });
  dom.addEventListener('mousedown', (e) => { if (e.button === 0 && form && !shown && document.pointerLockElement === dom) cast(); });
  function handleInput(inp) {
    if (shown) {
      if (inp.nav?.x) chosen = (chosen + Math.sign(inp.nav.x) + 3) % 3;
      if (inp.spell) chosen = (chosen + Math.sign(inp.spell) + 3) % 3;
      wheel.querySelectorAll('.form').forEach((b, i) => b.classList.toggle('chosen', i === chosen));
      if (inp.ok || inp.cast) choose(chosen);
      else if (inp.back || inp.bookHit) close();
      inp.move.x = inp.move.y = inp.look.x = inp.look.y = 0; inp.jump = inp.dash = inp.bookHit = false; inp.cast = false; inp.spell = inp.zoom = 0; inp.order = inp.padOrder = null;
      return;
    }
    if (!form) return;
    if (inp.bookHit) { open(); inp.bookHit = false; }
    if (inp.spell) { ability = (ability + Math.sign(inp.spell) + 6) % 6; inp.spell = 0; paintBar(); }
    if (inp.cast != null) { if (inp.cast && !castDown) cast(); castDown = inp.cast; inp.cast = false; }
    inp.order = inp.padOrder = null;
  }
  function update(dt, realDt = dt) {
    t += realDt; attack = Math.max(0, attack - realDt * 2.4); shield = Math.max(0, shield - realDt); eclipse = Math.max(0, eclipse - dt);
    for (const row of Object.values(waits)) for (let i = 0; i < row.length; i++) row[i] = Math.max(0, row[i] - realDt);
    if (form && Math.floor(t * 4) !== Math.floor((t - realDt) * 4)) paintBar();
    if (form === 'mahoraga' && shield > 0) player.slip(.16);
    if (court > 0) { court = Math.max(0, court - dt); courtPulse -= dt; if (courtPulse <= 0) { courtPulse = .45; const p = walker.feet.clone(); harm('court', p, 14, 65); pulse(p, [1, .28, .13], 30, 14); } }
    if (eclipse > 0 && form === 'hyperion') { courtPulse -= dt; if (courtPulse <= 0) { courtPulse = .6; explode(walker.feet.clone(), 10, 85, 'fire', [1, .65, .2], { burn: true, dig: false }); } }
    if (eclipse <= 0 && bodies.hyperion) bodies.hyperion.eclipse = false;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], prev = s.p.clone(); s.p.addScaledVector(s.d, s.speed * dt); s.life += dt;
      if (Math.random() < .8) fx.spawn({ kind: 3, x: s.p.x, y: s.p.y, z: s.p.z, life: .35, size: [.4, .25], colour: s.colour });
      const ground = Math.max(world.ground(s.p.x, s.p.z), world.water), struck = s.p.y <= ground + .5 || s.life > 1.4 || !!entities.touches(s.p, s.radius * .5, player) || !!dragon?.projectile(prev, s.p, s.amount * .25) || !!ruin?.touches(s.p, s.radius * .4);
      if (struck) { explode(s.p, s.radius, s.amount, s.kind, s.colour, { burn: s.kind === 'fire' }); shots.splice(i, 1); }
    }
    if (!form) return;
    const b = bodies[form], feet = walker.feet, moving = Math.min(1, walker.speed / 7), step = Math.sin(t * (4 + moving * 5)) * moving, yaw = walker.yaw;
    if (form === 'hyperion') { b.at.x = feet.x; b.at.z = feet.z; b.at.yaw = yaw; b.lift = Math.max(0, feet.y - world.ground(feet.x, feet.z)); b.body.visible = true; b.update(dt, camera, null); }
    else {
      const sy = Math.sin(yaw), cy = Math.cos(yaw), foot = (side, phase) => ({ at: V(feet.x + cy * side * .65 + sy * phase * .34, feet.y + .1, feet.z - sy * side * .65 + cy * phase * .34), bend: [0, 0, 1] });
      b.pose({ at: feet, yaw, hips: [0, .04 * Math.sin(t * 3), 0], spine: [moving * 4, 0, 2 * step], chest: [attack * -8, 0, -2 * step], head: [0, 0, 0], armL: { at: [.65, 1.1 + .1 * step, .45], bend: [0, -.3, -1] }, armR: { at: [-.7, 1.15 - .1 * step, .7 + attack * .35], bend: [0, -.3, -1] }, legL: foot(1, step), legR: foot(-1, -step), ...(form === 'orvane' ? { jaw: attack * .7, brow: .5 } : {}) });
      b.root.visible = true; b.clothStep?.(dt, { x: .1, z: .2, k: moving });
      if (form === 'mahoraga') { b.wheelPivot.rotation.y += dt * (.45 + adapted.size * .2); b.wheelOwn.uGlow.value = .75; }
    }
    if (me) me.body.visible = false;
  }
  return { open, close, clear, choose, cast, handleInput, update, get active() { return Boolean(form); }, get wheel() { return shown; }, get form() { return form; }, get ability() { return ability; } };
}

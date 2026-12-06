// What is seen of a boss fight: your life at the top left, the boss's across the foot of the view with his name over
// it, and what each blow took written where it landed.
//
// Yours is the duel's own painted life (duel-hud.js), with no rival beside it and no round; the sandbox's bar of
// spells hangs under it. His is made here, in the same hand: a long slim life in his own colours between two gold
// rules, his name in the middle over it. What the best of such fights show is kept:
//   - what a blow took stays a moment, struck white, then burns down: you see how much it was;
//   - a string of blows is added up in one number over the end of his life, which goes when you stop;
//   - his life is not there until he is met: his name comes, and the life runs along to full;
//   - nothing else. No numbers on him but those, no markers, no boxes.
import { createDuelHud } from './duel-hud.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** How long what was lost waits before it burns down (s); how long a string of blows is kept after its last (s); how long his life takes to run to full when he is met (s). */
const HOLD = 0.5, STRING = 1.8, ARRIVE = 1.5;
/** He is ended: from when to when it is said (s; his sun is out by the first). */
const SAID = [1.8, 7.5];

const CSS = `
  /* (no rival, no round, no second aim: the sandbox has its own) */
  #duel.boss .life.foe, #duel.boss .round, #duel.boss .aim, #duel.boss .life .gems { display: none; }
  /* (yours: the fight's own life, a third smaller; its spells are in its sockets) */
  #duel.boss { --lw: min(29vw, calc(var(--u) * 410)); }
  #duel.boss .life .name { opacity: 0; }
  /* his: a thin line across the foot of the view, his name small over its left end */
  #duel.boss .his { position: absolute; left: 50%; bottom: calc(var(--u) * 64); width: min(52vw, calc(var(--u) * 800)); transform: translateX(-50%); opacity: 0; transition: opacity .9s ease; --hi: #ffe2b0; --core: #f7a23a; --mid: #e2621c; --deep: #a8300f; --dark: #5a160a; --hot: #ffb060; }
  #duel.boss .his.on { opacity: .94; }
  #duel.boss .his .over { position: relative; height: calc(var(--u) * 22); }
  #duel.boss .his .name { position: absolute; left: calc(var(--u) * 2); bottom: calc(var(--u) * 5); font-size: calc(var(--u) * 15); font-weight: 400; letter-spacing: .06em; color: #f1e3c4; text-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 3) rgba(11,7,22,.95), 0 0 calc(var(--u) * 8) rgba(11,7,22,.8); white-space: nowrap; }
  #duel.boss .his .kick, #duel.boss .his .hp { display: none; }
  #duel.boss .his .track { position: relative; height: calc(var(--u) * 6.5); box-shadow: 0 0 0 calc(var(--u) * 1) rgba(214,180,112,.55), 0 0 0 calc(var(--u) * 2) rgba(11,7,22,.7), 0 calc(var(--u) * 2) calc(var(--u) * 6) rgba(6,4,16,.6); }
  #duel.boss .his .rule, #duel.boss .his .cap { display: none; }
  #duel.boss .his .bar { position: absolute; inset: 0; overflow: hidden; }
  #duel.boss .his .bar > * { position: absolute; top: 0; bottom: 0; left: 0; }
  #duel.boss .his .bed { right: 0; background: rgba(11,7,22,.72); }
  #duel.boss .his .lost { background: linear-gradient(#ffd9c9, #e2463a 60%, #8c1318); }
  #duel.boss .his .left { background: linear-gradient(var(--hi) 0%, var(--core) 22%, var(--mid) 55%, var(--deep) 85%, var(--dark) 100%); overflow: hidden; }
  #duel.boss .his .left > * { position: absolute; }
  #duel.boss .his .flow, #duel.boss .his .gloss, #duel.boss .his .foot { display: none; }
  #duel.boss .his .edge { width: calc(var(--u) * 1.6); margin-left: calc(var(--u) * -1.6); background: #fff6e0; box-shadow: 0 0 calc(var(--u) * 5) calc(var(--u) * 1.5) var(--hot); }
  #duel.boss .his .shine { background: #fff; opacity: 0; }
  /* a string of blows, added up: small, over the right end of his life */
  #duel.boss .his .dealt { position: absolute; right: calc(var(--u) * 2); bottom: calc(var(--u) * 5); font-size: calc(var(--u) * 15); font-weight: 400; letter-spacing: .04em; color: #fff3cf; opacity: 0; transition: opacity .35s; text-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 3) rgba(11,7,22,.95); font-variant-numeric: tabular-nums; }
  #duel.boss .his .dealt.on { opacity: 1; transition: opacity .08s; }
  /* your dashes: one bar under your life, a part of it for each dash; what was just spent is seen a moment, white */
  #duel.boss .dashes { position: absolute; left: calc(var(--u) * 14 + var(--lw) * .03); top: calc(var(--u) * 8 + var(--lw) * .32); width: calc(var(--lw) * .6); height: calc(var(--lw) * .032); border-radius: calc(var(--lw) * .016); background: linear-gradient(#fff8dc, #f3d58c 35%, #c99a45 65%, #7d5a22); box-shadow: 0 0 0 calc(var(--u) * 1) #2a1a08, 0 calc(var(--u) * 1) calc(var(--u) * 4) rgba(6,4,16,.85); }
  #duel.boss .dashes .in { position: absolute; inset: calc(var(--lw) * .006); border-radius: calc(var(--lw) * .01); overflow: hidden; background: linear-gradient(#05030c, #1b1235 62%, #140d29); box-shadow: inset 0 calc(var(--u) * 2) calc(var(--u) * 3) rgba(0,0,0,.85); transition: background .2s; }
  #duel.boss .dashes .in > i { position: absolute; top: 0; bottom: 0; left: 0; }
  #duel.boss .dashes .lost { background: #fff; opacity: .7; }
  #duel.boss .dashes .left { background: linear-gradient(#f4fdff, #a9e4f7 40%, #4fa3c6 85%, #2f6f8e); }
  #duel.boss .dashes.low .left { background: linear-gradient(#c3ced3, #7f97a2 40%, #4b6470 85%, #33464f); }
  #duel.boss .dashes .in > i.tick { width: calc(var(--u) * 1.4); margin-left: calc(var(--u) * -.7); background: rgba(11,7,22,.75); }
  #duel.boss .dashes.full { box-shadow: 0 0 0 calc(var(--u) * 1) #2a1a08, 0 0 calc(var(--u) * 6) rgba(150,225,255,.6); }
  #duel.boss .dashes.no { animation: boss-dash-no .35s; }
  #duel.boss .dashes.no .in { background: #7a1616; transition: none; }
  @keyframes boss-dash-no { 0%, 100% { transform: none; } 20% { transform: translateX(calc(var(--u) * -4)); } 50% { transform: translateX(calc(var(--u) * 4)); } 80% { transform: translateX(calc(var(--u) * -2)); } }
  /* (fallen: how to have the fight again, under what is said; and the dark that comes over it all as it begins again) */
  #duel.boss .again { position: absolute; top: calc(27% + clamp(28px, 5.4vh, 64px) * 1.9); left: 0; right: 0; display: flex; justify-content: center; align-items: center; gap: .55em; line-height: 1; font-size: clamp(15px, 2.4vh, 28px); font-weight: 400; letter-spacing: .08em; color: #f6ead0; opacity: 0; transition: opacity .6s ease; }
  #duel.boss .again.on { opacity: 1; }
  #duel.boss .again .pb { vertical-align: baseline; letter-spacing: 0; }
  #duel.boss .took { position: absolute; top: 27%; left: 0; right: 0; text-align: center; line-height: 1; font-size: clamp(28px, 5.4vh, 64px); font-weight: 400; letter-spacing: .14em; text-indent: .14em; color: #f1d9a4; font-variant-numeric: tabular-nums; opacity: 0; transition: opacity 1.6s ease; text-shadow: 0 2px 14px rgba(6,4,16,.9), 0 0 30px rgba(6,4,16,.6); }
  #duel.boss .took.on { opacity: 1; }
  #duel.boss .took small { display: block; margin-top: .9em; font-size: 30%; letter-spacing: .34em; text-indent: .34em; text-transform: uppercase; opacity: .8; }
  #duel.boss .again i { width: .9em; }
  #duel.boss .veil { position: absolute; inset: 0; background: #05030a; opacity: 0; }
  /* (what is said of the fight's end comes and goes slowly) */
  #duel.boss .said { transition: opacity 1.2s ease; padding: 0 6vw; }
  body.shot #duel.boss { display: none; }
  #duel.boss .life .face { background: radial-gradient(circle at 50% 40%, var(--mid) 0 15%, transparent 16%), radial-gradient(ellipse 34% 30% at 50% 92%, var(--deep) 0 97%, transparent 100%), #0b0716; }`;

export function createBossHud({ camera, name, kicker = '', health, you = 100, carried = () => [], state = null, dashes = 0, dash = null, yours = 1, his: hisIs = 1 }) {
  // (`carried`: the spells in hand, as the fight's life has them: [{ k, art, c, key }]; `state(k)`: how each stands)
  let hud = null, el = null, built = null;
  const style = document.createElement('style'); style.textContent = CSS;
  const jewel = (id) => `<svg class="cap ${id}" viewBox="-13 -13 26 26"><defs><linearGradient id="boss-gold-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8dc"/><stop offset=".35" stop-color="#f3d58c"/><stop offset=".65" stop-color="#c99a45"/><stop offset="1" stop-color="#7d5a22"/></linearGradient></defs>
    <path fill="url(#boss-gold-${id})" stroke="#2a1a08" stroke-width="1.2" stroke-linejoin="round" d="M-12 0 L0 -12 L12 0 L0 12 Z"/><path class="gem" fill="#ff8a2a" d="M-6.6 0 L0 -6.6 L6.6 0 L0 6.6 Z"/><path fill="#fff" opacity=".55" d="M-6.6 0 L0 -6.6 L6.6 0 Z"/></svg>`;
  const his = document.createElement('div'); his.className = 'his';
  his.innerHTML = `<div class="over"><span class="kick"></span><span class="name"></span><span class="hp"></span><span class="dealt"></span></div>
    <div class="track"><i class="rule t"></i><i class="rule b"></i><div class="bar"><i class="bed"></i><i class="lost"></i><i class="left"><i class="flow"></i><i class="gloss"></i><i class="foot"></i></i><i class="edge"></i><i class="shine"></i></div>${jewel('l')}${jewel('r')}</div>`;
  // (`dashes`: how many dashes a full bar is; `dash()`: { left: how many are had, no: over nought while one was asked for and there was none })
  const pips = document.createElement('div'); pips.className = 'dashes';
  pips.innerHTML = `<div class="in"><i class="lost"></i><i class="left"></i>${Array.from({ length: Math.max(0, dashes - 1) }, (_, i) => `<i class="tick" style="left:${(100 * (i + 1) / dashes).toFixed(3)}%"></i>`).join('')}</div>`;
  const again = document.createElement('div'); again.className = 'again'; let againIs = '';
  const took = document.createElement('div'); took.className = 'took'; let tookIs = '';
  const veil = document.createElement('div'); veil.className = 'veil';
  const meter = { left: pips.querySelector('.left'), lost: pips.querySelector('.lost'), had: -1, shown: dashes, hold: 0, w: '', lw: '' };
  /** Your life, made with the spells now carried (made again whenever they are changed in the book). */
  const build = () => {
    const list = carried();
    hud?.el.remove();
    hud = createDuelHud({ rules: { health: you, spark: { on: false } }, camera, spells: list, state });
    el = hud.el; el.classList.add('boss'); el.appendChild(style); el.appendChild(his); if (dashes && dash) el.appendChild(pips); el.appendChild(took); el.appendChild(again); el.appendChild(veil);
    built = list.map((b) => b.k).join();
  };
  build();
  const q = (s) => his.querySelector(s), E = { name: q('.name'), kick: q('.kick'), hp: q('.hp'), dealt: q('.dealt'), left: q('.left'), lost: q('.lost'), edge: q('.edge'), shine: q('.shine') };
  E.name.textContent = name; E.kick.textContent = kicker;

  // (the sandbox's own row of spells is put away: they are in your life's sockets; and its two lines of how to play)
  for (const id of ['spells', 'hint']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }

  const B = { hp: health, shown: health, hold: 0, flash: 0, met: false, into: 0, string: 0, since: 9, over: -1 };
  const me = { hp: you, hurt: 0 };
  let said = '', practice = false;
  const pc = (v) => `${(100 * clamp(v / health, 0, 1)).toFixed(2)}%`;

  return {
    get hud() { return hud; }, get el() { return el; },
    get boss() { return B.hp; }, get you() { return me.hp; }, get met() { return B.met; },
    /** He is met: his name comes, and his life runs along to full. */
    meet() { if (B.met) return; B.met = true; B.into = 0; his.classList.add('on'); },
    /** A blow of yours takes so much from him, there (kind: constellation, earth, blast, sun, cleave: how it is written). Says whether it ended him. */
    hit(amount, kind, at) {
      if (B.hp <= 0 || amount <= 0) return false;
      amount *= yours;   // (the fight's level: main.js `LEVELS`)
      this.meet();
      const was = B.hp; B.hp = Math.max(0, B.hp - amount);
      B.hold = HOLD; B.flash = 1; B.string += was - B.hp; B.since = 0;
      const slain = B.hp <= 0;
      hud.harm({ who: 'foe', amount: was - B.hp, kind, at, mine: true, slain });
      if (slain) B.over = 0;
      return slain;
    },
    /** A blow of his takes so much from you. */
    /** Practice: his blows are shown but take nothing from you. */
    set practice(v) { practice = Boolean(v); }, get practice() { return practice; },
    hurt(amount, at) { if (me.hp <= 0 || B.hp <= 0) return; amount *= hisIs; if (practice) { me.hurt = 0.6; hud.harm({ who: 'you', amount, kind: 'fire', at, mine: false }); return; } me.hp = Math.max(0, me.hp - amount); me.hurt = 1; hud.harm({ who: 'you', amount, kind: 'fire', at, mine: false }); if (me.hp <= 0) { B.over = 0; said = 'You fell'; } },
    /** Fallen: how the fight is had again (what is written under what is said; nothing, it goes). And how dark it all is (0 to 1). */
    set again(html) { if (html === againIs) return; againIs = html; if (html) again.innerHTML = html; again.classList.toggle('on', Boolean(html)); },
    /** He is ended: how long it took, written where it was said (nothing, it goes). */
    set took(html) { if (html === tookIs) return; tookIs = html; if (html) took.innerHTML = html; took.classList.toggle('on', Boolean(html)); },
    set veil(k) { veil.style.opacity = clamp(k, 0, 1).toFixed(3); },
    /** For trying his end: he has only so much life left. */
    set life(v) { const n = Math.min(health, Math.max(1, Number(v) || health)); B.hp = B.shown = n; },
    /** Both whole again (the fight begun again). */
    reset() { if (B.met) his.classList.add('on'); B.hp = B.shown = health; B.string = 0; B.over = -1; B.into = 0; said = ''; me.hp = you; },
    update(dt) {
      if (carried().map((b) => b.k).join() !== built) build();
      // (he is ended: a while, and then it can all be had again: there is no more to the fight yet)
      if (B.over >= 0) { B.over += dt; if (B.hp <= 0) { said = B.over > SAID[0] && B.over < SAID[1] ? 'The sun has set' : ''; if (B.over > SAID[1]) his.classList.remove('on'); } }
      B.hold -= dt; B.since += dt;
      if (B.hold <= 0) B.shown = Math.max(B.hp, B.shown - Math.max(health * 0.12, (B.shown - B.hp) * 5) * dt);
      B.flash = Math.max(0, B.flash - dt * 5);
      if (B.met) B.into = Math.min(1, B.into + dt / ARRIVE);
      const k = 1 - (1 - B.into) ** 3;
      E.left.style.width = pc(B.hp * k); E.lost.style.width = pc(B.shown * k); E.shine.style.width = pc(B.shown * k); E.shine.style.opacity = (0.9 * B.flash).toFixed(3);
      E.edge.style.left = pc(B.hp * k); E.edge.style.opacity = B.hp > 0 && (B.hp < health - 0.5 || k < 1) ? 1 : 0;
      E.hp.textContent = `${Math.ceil(B.hp)} / ${health}`;
      if (B.since > STRING) B.string = 0;
      E.dealt.classList.toggle('on', B.string >= 1 && B.since < STRING - 0.4);
      if (B.string >= 1) E.dealt.textContent = String(Math.round(B.string));
      if (dashes && dash) {
        const d = dash();
        // (what was spent stays white a moment, then runs down to what is left)
        if (meter.had >= 0 && d.left < meter.had - 0.5) meter.hold = 0.3;
        meter.had = d.left; meter.hold -= dt;
        if (d.left >= meter.shown) meter.shown = d.left; else if (meter.hold <= 0) meter.shown = Math.max(d.left, meter.shown - dashes * 1.5 * dt);
        const w = `${(100 * clamp(d.left / dashes, 0, 1)).toFixed(1)}%`, lw = `${(100 * clamp(meter.shown / dashes, 0, 1)).toFixed(1)}%`;
        if (w !== meter.w) { meter.w = w; meter.left.style.width = w; }
        if (lw !== meter.lw) { meter.lw = lw; meter.lost.style.width = lw; }
        pips.classList.toggle('low', d.left < 1); pips.classList.toggle('full', d.left >= dashes - 1e-3);
        pips.classList.toggle('no', d.no > 0);
      }
      me.hurt = Math.max(0, me.hurt - dt * 2.2);
      hud.update(dt, { you: { hp: me.hp, chilled: 0 }, foe: { hp: 0, dead: false }, mind: {}, biting: false, game: { won: { you: 0, foe: 0 }, hurt: me.hurt, phase: 'fight', round: 1, rules: '', rival: '', say: said } });
    },
  };
}

// (ui/combat) What is written over a fight, in the game's own hand: ink and paper, living in the world's time
// (ui/UI-LANGUAGE.md, "Ink in stopped time"). One of it for the page (`combatHud()`), driven once a frame by main.js.
//
//   His band      top centre (28-72vw): his name in Fell SC and his epithet beside it, small and dim; a gold bar on ash
//                 (44vw x 0.6u, drawn with the ink kit, ink.js: a pen stroke, its nib the depletion edge) with a ghost
//                 of what he just lost (paper-white, held 600 ms, collapsed in 120 ms; it hangs while the world's time
//                 does and collapses on the frame it moves again), fine paper-white cracks spreading through it as his
//                 posture goes (warming toward ember), one ember frame when it breaks; his spoken lines under it, in his
//                 colour, on the wash.
//   Your life     a teal pen stroke low on the left, unframed, on a soft stroke of ink, with the same ghost; only
//                 while it is not full, or a boss is fighting you.
//   His (an ally) Mahoraga at your side: under your life, smaller (src/combat-hud.js, "an ally at your side"): his
//                 name, his life in pale bronze with the same ghost, the wheel of what he has learned, and a chip for
//                 each phenomenon he is learning (an enemy's blows among them), with how far he has come with it.
//   His card      "The Ashen King" / "Orvane", low in the left third: inked in, held, and crumbled to ash from the right
//                 (a canvas: the ink front of ink.js lets them in, and takes them away again as flakes of ash).
//
// One ink-in for all of it: the ink front (ink.js, `inkFront`), slid from left to right with solid ink behind it, a
// darker wet lip just behind its edge; on a canvas for the card, as a CSS mask (`.ink`) for every word in the DOM. One
// wash under all of it (ink.js, `inkWash`): a brushed stroke of ink, its edges the bristles' tracks, never a blur.
//   Words         a great spell's name, said once (cry.js), low, on a wash, never over whoever plays.
//   Ceremony      his fall: one line on a feathered ink band across the view. Yours: the world drained, the HUD gone,
//                 one crimson line on black, and (when the fight is lost) a quick way to call him again.
//   Peril         a crimson-on-black ink mark at his striking hand from the tell to the release.
//
// The HUD is hushed (fades out in 200 ms) under a title card, the director's tier-3/4 moments and while felled; it
// comes back 600 ms after the colour has. It greys with stopped time (`--hud-grey`, for anything else that wants to).
// Nothing in here lays the page out again per frame: canvases, opacity, transforms; values written only on change.

import { feelBus } from './feel/bus.js';
import { inkPath, wobble, rng, inkURL, inkFront, inkWash, ashFlakes, FRONT } from './ink.js';
import { PHENOMENA, stepsTo } from './adaptation.js';

// (his one epithet, as the copy has it: on his card and in his band)
const EPITHET = 'The Ashen King';
const INK = [14, 16, 22], PAPER = [237, 230, 214], GOLD = [232, 176, 74], EMBER = [255, 110, 40], ASH = [141, 138, 131], TEAL = [78, 196, 186];
// (an ally's colour: Mahoraga's own pale bronze, not your teal nor his enemy's gold, and dark enough that the paper
// ghost still reads on it)
const ALLY = [204, 182, 136];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// (a small fixed noise: the same ragged edges every time)
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const grey = (c, g, out, dim = 1) => { const l = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * (1 - (1 - dim) * g); out[0] = c[0] + (l - c[0]) * g; out[1] = c[1] + (l - c[1]) * g; out[2] = c[2] + (l - c[2]) * g; return out; };
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;
// (the one wash for text on the scene: ink.js's brushed wash, 'lens', three times the width of what it is under and 2.4
// times its line height, its core the text's own middle third; the ceremonies' is its 'band', across the frame: a firm
// core 5u high, 3u of brushed feather above and below. Never an oval, a box, a pill or a blur. On a bright scene the
// words keep their contrast by a pixel's ink edge of their own (--ink-edge), not by a heavier wash)

const CSS = `
  @property --ink-p { syntax: '<number>'; inherits: false; initial-value: 1; }
  /* (the frame: a centred 16:9 inside a wider view, so that at 21:9 nothing of this runs out to the far edges) */
  #cb { position: fixed; inset: 0; pointer-events: none; z-index: 3; --u: min(1vh, 0.61vw); --fw: min(100vw, calc(100vh * 16 / 9)); --fx: calc((100vw - var(--fw)) / 2);
    --ink-fw: calc(${FRONT.w} * var(--u)); --ink-fh: calc(${FRONT.h} * var(--u)); --ink-edge: rgba(${INK.join(',')},0.42); }
  /* (positioned over the whole view: the grey filter in stopped time makes it the containing block of what is in it,
     and a static, zero-height one put your life bar above the top of the screen) */
  #cb .hud { position: absolute; inset: 0; transition: opacity 0.2s cubic-bezier(.2,.7,.2,1); }
  body.hud-hush #cb .hud { opacity: 0 !important; }
  /* (ui/combat) the hand hides with the rest of the HUD; ui/hand may take this over with its own rule */
  body.hud-hush #spells, body.hud-hush #aim { opacity: 0 !important; transition: opacity 0.2s cubic-bezier(.2,.7,.2,1); }
  /* the one wash for text on the scene (SOFT, above): 3x the text's width (never under 10u past it), 2.4x its line height */
  #cb .wash::before, #cb .band .nm .w::before, #cb .say span::before, #cb .word span::before, #cb .rite b::before {
    content: ''; position: absolute; z-index: -1; top: -70%; bottom: -70%; left: min(-100%, calc(-10 * var(--u))); right: min(-100%, calc(-10 * var(--u)));
    background: rgb(${INK.join(',')}); -webkit-mask: var(--cb-wash) 0 0 / 100% 100% no-repeat; mask: var(--cb-wash) 0 0 / 100% 100% no-repeat; opacity: var(--wa, 0.45); pointer-events: none; }
  /* the words' own edge: a pixel of ink round each letter (four hairline offsets), so they hold on sunlit grass or sky */
  #cb .band .nm em, #cb .say em, #cb .word em, #cb .rite span, #cb .rite b { filter: drop-shadow(1px 0 0 var(--ink-edge)) drop-shadow(-1px 0 0 var(--ink-edge)) drop-shadow(0 1px 0 var(--ink-edge)) drop-shadow(0 -1px 0 var(--ink-edge)); }
  #cb .band { position: absolute; left: calc(var(--fx) + 0.28 * var(--fw)); width: calc(0.44 * var(--fw)); top: 0; opacity: 0; transition: opacity 0.18s cubic-bezier(.2,.7,.2,1); }
  #cb .band.on { opacity: 1; }
  #cb .band .nm { position: absolute; left: 0; right: 0; top: calc(8.2vh - 4.5 * var(--u)); text-align: center; font: calc(3 * var(--u)) / 1 var(--f-sc); color: var(--paper); white-space: nowrap; }
  #cb .band .nm .w { position: relative; display: inline-block; --wa: 0.45; }
  /* his epithet, beside the name: small, dim paper; it inks in a beat after the name, and again when it changes */
  #cb .band .nm .ep { font: calc(1.6 * var(--u)) / 1 var(--f-sc); font-style: normal; color: var(--paper-dim); letter-spacing: 0.06em; margin-left: calc(1.2 * var(--u)); }
  #cb .band .nm .ep em { animation-delay: 0.16s; }
  #cb .band canvas { position: absolute; left: 0; top: calc(8.2vh - 1.5 * var(--u)); width: 100%; height: calc(3 * var(--u)); }
  #cb .say { position: absolute; left: 50%; top: calc(8.2vh + 2.2 * var(--u)); transform: translateX(-50%); width: calc(0.56 * var(--fw)); display: flex; flex-direction: column; align-items: center; gap: calc(0.4 * var(--u)); }
  #cb .say span { position: relative; font: italic calc(2.6 * var(--u)) / 1.25 var(--f-name); color: var(--gold); white-space: nowrap; transition: opacity 0.15s cubic-bezier(.2,.7,.2,1); --wa: 0.45; }
  /* (the band and his lines yield to what must be read under them: his hands, his head, a telegraph's start; 22% while
     anything is there, back 250 ms after it has gone; never hushed, only receded: you still see where his life is) */
  /* (the wash goes first, the name recedes, the bar stays: what he has left is never what hides a blow, being a
     line; ui/slice/CRITIQUE-UI-4.md, rule 1. The spell's name at the foot of the view yields the same way to what
     is at the player's feet) */
  #cb .band > .nm, #cb .band .nm .w::before, #cb .word { transition: opacity 0.12s cubic-bezier(.2,.7,.2,1); }
  #cb.yield .band > .nm { opacity: 0.45; }
  #cb.yield .band .nm .w::before { opacity: 0; }
  #cb.yield .say span, #cb.yield-word .word { opacity: 0.22; }
  #cb .say span.old { opacity: 0.45; }
  #cb .say span.gone { opacity: 0; }
  /* (his line at his arrival: beside the name on his card, not across the view from it) */
  #cb .say.bycard { left: 0; top: 0; width: auto; transform: none; align-items: flex-start; }
  #cb .say.bycard span { --wa: 0; }
  /* the ink-in: the ink front (a tile --ink-fw x --ink-fh, repeated down) slid from left to right with solid ink behind
     it; --ink-p 0..1 carries it from just before the word to just past it. Behind its edge a wet lip a little darker
     than the word, gone by the end */
  #cb .ink { --ink-l: calc(var(--ink-p) * 100% + (var(--ink-p) - ${1 - FRONT.lip}) * var(--ink-fw)); --ink-lip: color-mix(in srgb, currentColor 72%, rgb(${INK.join(',')}));
    -webkit-mask-image: var(--cb-ink), linear-gradient(#000, #000); mask-image: var(--cb-ink), linear-gradient(#000, #000);
    -webkit-mask-size: var(--ink-fw) var(--ink-fh), max(0px, calc(var(--ink-p) * 100% + (var(--ink-p) - ${1 - FRONT.solid}) * var(--ink-fw))) 100%; mask-size: var(--ink-fw) var(--ink-fh), max(0px, calc(var(--ink-p) * 100% + (var(--ink-p) - ${1 - FRONT.solid}) * var(--ink-fw))) 100%;
    -webkit-mask-repeat: repeat-y, no-repeat; mask-repeat: repeat-y, no-repeat;
    -webkit-mask-position: calc(var(--ink-p) * 100% + (2 * var(--ink-p) - 1) * var(--ink-fw)) 0, 0 0; mask-position: calc(var(--ink-p) * 100% + (2 * var(--ink-p) - 1) * var(--ink-fw)) 0, 0 0;
    background-image: linear-gradient(90deg, currentColor calc(var(--ink-l) - 1.4 * var(--u)), var(--ink-lip) calc(var(--ink-l) - 0.3 * var(--u)), var(--ink-lip) calc(var(--ink-l) + 0.4 * var(--u)), currentColor calc(var(--ink-l) + 1.1 * var(--u)));
    -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
    animation: cbInk var(--ink-t, 0.28s) cubic-bezier(.3,.6,.3,1) both; }
  #cb em.ink, #cb .nm em { display: inline-block; font-style: inherit; }
  .smc .chip em { display: inline-block; font-style: normal; }
  /* (an italic's last letter leans out past its box, and the ink mask is the box: room for it, taken back outside;
     "The World" lost its d to this. ui/slice/CRITIQUE-UI-4.md S1) */
  #cb .word em, #cb .say em, #cb .nm em, #cb .rite span { padding-right: 0.3em; margin-right: -0.3em; }
  @keyframes cbInk { from { --ink-p: 0; } to { --ink-p: 1; } }
  #cb .life { position: absolute; left: calc(var(--fx) + 0.04 * var(--fw)); bottom: calc(7vh - 1.5 * var(--u)); width: calc(0.18 * var(--fw)); height: calc(3 * var(--u)); opacity: 0; transition: opacity 0.18s cubic-bezier(.2,.7,.2,1); }
  #cb .life.on { opacity: 1; }
  /* (an ally at your side: under your life and smaller, in his own pale bronze; the wheel of what he has learned, his
     name, his life; under them a chip for each phenomenon he is learning. ui/playtest 2026-12-04) */
  #cb .ally { position: absolute; left: calc(var(--fx) + 0.04 * var(--fw)); bottom: calc(7vh - 6.6 * var(--u)); opacity: 0; transition: opacity 0.3s cubic-bezier(.2,.7,.2,1); --al: rgb(${ALLY.join(',')}); }
  #cb .ally.on { opacity: 1; }
  /* (a shadow of ink under the words, as a filter: a text-shadow would lie over ink-in's clipped fill) */
  #cb .ally :is(.row, .smc) { filter: drop-shadow(0 0 1.5px rgba(${INK.join(',')}, 0.95)) drop-shadow(0 1px 2px rgba(${INK.join(',')}, 0.7)); }
  #cb .ally .row { display: flex; align-items: center; gap: calc(0.6 * var(--u)); height: calc(2.4 * var(--u)); }
  #cb .ally .nm { font: 500 max(calc(1.35 * var(--u)), 10px) / 1 var(--f-label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--al); white-space: nowrap; }
  #cb .ally canvas { width: calc(0.1 * var(--fw)); height: calc(2.4 * var(--u)); margin-left: calc(-0.3 * var(--u)); }
  /* (cut apart, he is dimmed; mending, his life breathes) */
  #cb .ally.cut canvas { opacity: 0.45; }
  #cb .ally.mend canvas { animation: cbMend 1.1s ease-in-out infinite; }
  @keyframes cbMend { 50% { opacity: 0.45; } }
  #cb .ally .row svg { flex: none; overflow: visible; fill: none; stroke-linecap: round; }
  #cb .ally .row svg .tr { stroke: rgba(${ASH.join(',')}, 0.55); stroke-width: 1.6; }
  #cb .ally .row svg .pr { stroke: var(--al); stroke-width: 1.8; stroke-dasharray: 1; transform: rotate(-90deg); }
  #cb .ally .row svg .sp { stroke: rgba(${ASH.join(',')}, 0.7); stroke-width: 1.3; }
  #cb .ally .row svg .sp.lit { stroke: var(--al); }
  #cb .ally .row svg .hub { fill: var(--al); }
  #cb .ally .row svg .sh { stroke: rgba(${INK.join(',')}, 0.85); stroke-width: 4; }
  #cb .ally .wh { width: calc(2.4 * var(--u)); height: calc(2.4 * var(--u)); }
  /* (the chips: one per phenomenon he is learning; the ally's under his bar, the foe's in Mahoraga's own HUD, #mh, in the
     place of its older list of what he has learned) */
  .smc { --u: min(1vh, 0.61vw); display: flex; align-items: center; gap: calc(0.9 * var(--u)); height: calc(2 * var(--u)); transition: opacity 0.25s ease; }
  #cb .ally .smc { margin-top: calc(0.2 * var(--u)); }
  .smc .chip { display: flex; align-items: center; gap: calc(0.35 * var(--u)); font: 500 max(calc(1.15 * var(--u)), 9px) / 1 var(--f-label); letter-spacing: 0.08em; text-transform: none; color: var(--paper-dim, #b9b2a3); white-space: nowrap; }
  .smc svg { flex: none; overflow: visible; fill: none; stroke-linecap: round; width: calc(1.8 * var(--u)); height: calc(1.8 * var(--u)); }
  .smc svg .tr { stroke: rgba(${ASH.join(',')}, 0.55); stroke-width: 1.6; }
  .smc svg .pr { stroke: var(--al, rgb(${ALLY.join(',')})); stroke-width: 1.8; stroke-dasharray: 1; transform: rotate(-90deg); }
  .smc svg .sp { stroke: rgba(${ASH.join(',')}, 0.7); stroke-width: 1.3; }
  .smc svg .sp.lit { stroke: var(--al, rgb(${ALLY.join(',')})); }
  .smc svg .hub { fill: var(--al, rgb(${ALLY.join(',')})); }
  .smc svg .sh { stroke: rgba(${INK.join(',')}, 0.85); stroke-width: 4; }
  .smc .chip b { font-weight: 500; opacity: 0.75; }
  .smc .chip.now { color: var(--paper, #ede6d6); }
  .smc .chip.done { color: rgb(${GOLD.join(',')}); }
  .smc .chip.done svg :is(.pr, .sp) { stroke: rgb(${GOLD.join(',')}); }
  .smc .chip.done svg .hub { fill: rgb(${GOLD.join(',')}); }
  .smc .more { font: 500 max(calc(1.15 * var(--u)), 9px) / 1 var(--f-label); color: var(--paper-dim, #b9b2a3); opacity: 0.8; }
  .smc .more:empty { display: none; }
  /* (the foe's, in his own HUD: centred over his bar where his older list was; the HUD's hush, grey and yield) */
  #mh.smc-host .a { display: none; }
  #mh .smc.foe { order: -1; justify-content: center; margin-bottom: 1vh; --al: #e2d8c2; filter: grayscale(var(--hud-grey, 0)) drop-shadow(0 0 1.5px rgba(${INK.join(',')}, 0.95)) drop-shadow(0 1px 2px rgba(${INK.join(',')}, 0.7)); }
  body.hud-hush #mh .smc.foe { opacity: 0; }
  #mh .smc.foe.yield { opacity: 0.22; }
  /* (he heals as he learns: when his wheel turns for a thing, most of the harm it did him is undone (adaptation.js,
     mahoraga.js turned()). While his life comes back the bar glows with it, and the chip that turned says how much:
     so a refilling bar reads as what it is, his healing, not as the bar coming and going) */
  #mh .b .now { transition: box-shadow 0.25s ease, filter 0.25s ease; }
  #mh .b.mended .now { box-shadow: 0 0 0.9vh 0.15vh rgba(150, 235, 200, 0.85); filter: brightness(1.15) sepia(0.25) hue-rotate(95deg) saturate(1.6); }
  #cb .ally canvas { transition: filter 0.25s ease; }
  #cb .ally.mended canvas { filter: drop-shadow(0 0 4px rgba(150, 235, 200, 0.95)) brightness(1.12); }
  .smc .chip.heal b { color: rgb(150, 235, 200); opacity: 1; }
  #cb .card { position: absolute; left: 0; top: 0; width: 100vw; height: 100vh; }
  /* a great spell's name: bottom centre, in the player's hand, underlined in their teal (which stopped time does not take) */
  #cb .word { position: absolute; bottom: 6vh; left: 50vw; transform: translateX(-50%); }
  #cb .word span { position: relative; display: block; font: italic calc(3 * var(--u)) / 1.2 var(--f-name); color: var(--paper); white-space: nowrap; transition: opacity 0.45s ease-out; --wa: 0.55; }
  #cb .word i { position: absolute; left: 0; right: 0; bottom: calc(-0.4 * var(--u)); height: max(1.5px, calc(0.22 * var(--u))); background: var(--teal); transform-origin: left; transform: scaleX(0); transition: transform 0.32s cubic-bezier(.2,.7,.2,1) 0.18s; }
  #cb .word.on i { transform: scaleX(1); }
  #cb .word.out span { opacity: 0; }
  /* (the letterbox: less of it when the view is already tall, as at 4:3) */
  #cb .bars::before, #cb .bars::after { content: ''; position: fixed; left: 0; right: 0; height: 0; background: #000; transition: height 0.7s cubic-bezier(0.3, 0.8, 0.3, 1); }
  #cb .bars::before { top: 0; } #cb .bars::after { bottom: 0; }
  #cb .bars.on::before, #cb .bars.on::after { height: max(3.5vh, calc(9vh - 0.22 * max(0px, 100vh - 56.25vw))); }
  /* the ceremonies: one line on a feathered ink band across the frame, at 46vh */
  #cb .rite { position: absolute; left: var(--fx); width: var(--fw); top: 46vh; transform: translateY(-50%); height: calc(11 * var(--u)); display: grid; place-items: center; opacity: 0; isolation: isolate; }
  #cb .rite.on { opacity: 1; }
  #cb .rite.out { opacity: 0; transition: opacity 0.9s ease-out; }
  /* (an ink band, brushed across the frame: 11u high, a firm core of 5u at 72%, 3u of the brush's dry edge above and
     below, its two ends where the bristles lifted; a band of ink, not haze) */
  #cb .rite::before { content: ''; position: absolute; z-index: -1; inset: 0; opacity: 0.72; background: rgb(${INK.join(',')}); -webkit-mask: var(--cb-band) 0 0 / 100% 100% no-repeat; mask: var(--cb-band) 0 0 / 100% 100% no-repeat; }
  #cb .rite span { position: relative; font: italic calc(4.8 * var(--u)) / 1.2 var(--f-name); color: var(--gold); white-space: nowrap; }
  #cb .rite.fell::before { opacity: 0.9; background: rgb(3,3,5); }
  #cb .rite.fell span { font: calc(7 * var(--u)) / 1 var(--f-name); color: var(--peril); }
  #cb .rite b { position: absolute; left: 50%; top: calc(100% + 2.4 * var(--u)); transform: translateX(-50%); font: 500 calc(2.2 * var(--u)) / 1.2 var(--f-label); --wa: 0.5; letter-spacing: 0.12em; color: var(--paper); white-space: nowrap; opacity: 0; transition: opacity 0.15s cubic-bezier(.2,.7,.2,1); }
  #cb .rite b.on { opacity: 1; }
  #cb .rite b em { font-style: normal; color: var(--paper); border-bottom: 1px solid var(--paper); padding: 0 0.15em; margin-right: 0.6em; }
  #cb .marks { position: absolute; inset: 0; width: 100vw; height: 100vh; }
  #cb.warm .hud, #cb.warm .say span { opacity: 0.012 !important; transition: none !important; }
  body.shot #cb, body.titled #cb, body.menued #cb { display: none; }
`;

// ---- a bar: what is left, what was just lost (the ghost), and (his) the cracks of his posture ----
// Drawn with the ink kit (ink.js), a stroke at a time, so it reads as made by the hand that writes the rest: ink under
// it (no frame: only so that it reads on sunlit grass or a bright sky), the rail as one dry-brush stroke in ash (never a
// gap, its end lifting away to a point), the ghost, then what is left, the pen entering at the left and its nib
// (heavier, with a blot) at the depletion edge, one paper-white hair on the nib where the loss is. `anchor`: the pen's
// touch-down, an ink blot at the left origin that what is left comes out of. Each bar keeps its seeds: the same wobble
// every frame, nothing boils.
function createBar(canvas, colour, { cracks = false, seed = 1, anchor = false } = {}) {
  const g = canvas.getContext('2d');
  const s = { k: 1, ghost: 1, holdLeft: 0, fall: 0, fallFrom: 1, w: 0, h: 0, u: 1, dpr: 1, dirty: true, reveal: 1, posture: 0, ember: 0, grey: 0, runs: null, total: 0, hungWas: false, hungFor: 0 };
  const c1 = [0, 0, 0], c2 = [0, 0, 0], c3 = [0, 0, 0], pts = [], line = [];
  // (a stroke along the bar from a to b: not ruled, its line wanders a little, the same wander for every stroke on it
  // with the same seed, so fill and ghost lie exactly on one another)
  const wander = {};
  function along(a, b, y, sd, amp) {
    const wv = (wander[sd] ??= wobble(sd * 97 + 5, 1 / 90));
    line.length = 0; const n = Math.max(1, Math.ceil((b - a) / 16));
    for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; line.push([x, y + amp * wv(x)]); }
    return line;
  }
  function layout(u) {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    s.w = r.width; s.h = r.height; s.u = u; s.dpr = dpr;
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
    if (cracks) makeCracks();
    s.dirty = true;
  }
  // (the stroke's run: room at the left for the pen's entry, at the right for the nib's blot)
  const span = () => { const x0 = Math.max(1, (anchor ? 0.8 : 0.15) * s.u), x1 = s.w - Math.max(2, 0.35 * s.u); return [x0, x1 - x0]; };
  // (his cracks: fractures that start at the damage edge (where the gold ends) and run back into what he has left,
  // through the middle of the bar, forking as they go, with now and then a short spur biting out over its edge; later,
  // two more start further in. Kept as offsets from that edge, so they go where it goes. Each run is revealed by how far
  // along it is from where it began, so they spread as his posture goes, rather than appear)
  function makeCracks() {
    const u = s.u, L = span()[1], half = Math.max(4, 0.6 * u) / 2, runs = [];
    let seed = 1, spurs = 0; const rnd = () => hash(seed++ * 1.618);
    // (a thorn clears the bar by 3-4 px at 720p, above and below by turns)
    const over = () => Math.max(3, 0.42 * u) + rnd() * Math.max(1, 0.14 * u);
    const run = (x, y, reach, key0, depth) => {
      const p = [[x, y, key0]]; let d = 0;
      while (d < reach) {
        const step = (0.55 + 0.7 * rnd()) * u;
        x -= step; y = clamp(y + (rnd() - 0.5) * 0.5 * u, -half * 0.55, half * 0.55); d += step; p.push([x, y, key0 + d]);
        // (a spur out over the edge, short and sharp)
        if (rnd() < 0.16) { const up = (spurs++ + (rnd() < 0.25 ? 1 : 0)) % 2 ? 1 : -1; runs.push({ pts: [[x, y, key0 + d], [x - (0.2 + 0.5 * rnd()) * u, up * (half + over()), key0 + d + 0.4 * u]], seed: 60 + runs.length }); }
        // (a fork, which runs on a while beside the first)
        if (depth < 2 && rnd() < 0.1) run(x, y, reach * (0.18 + 0.2 * rnd()), key0 + d, depth + 1);
      }
      runs.push({ pts: p, seed: 60 + runs.length });
    };
    const origins = [[0, 0, 0.62], [0.24, 0.2, 0.2], [0.46, 0.34, 0.16]];
    for (const [back, late, reach] of origins) run(-back * L, (rnd() - 0.5) * half * 0.5, L * reach, late * L, 0);
    s.runs = runs; s.total = runs.reduce((m, r) => Math.max(m, r.pts[r.pts.length - 1][2]), 0);
  }
  // (how much of a run is there at `upTo`, placed at the damage edge `kx`: into `pts`)
  function part(r, upTo, kx, mid) {
    pts.length = 0; const P = r.pts;
    if (P[0][2] >= upTo) return pts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p[2] <= upTo) { pts.push([kx + p[0], mid + p[1]]); continue; }
      const q = P[i - 1], f = (upTo - q[2]) / (p[2] - q[2]);
      pts.push([kx + q[0] + (p[0] - q[0]) * f, mid + q[1] + (p[1] - q[1]) * f]); break;
    }
    return pts;
  }
  function draw() {
    const { w: W, h: H, u, dpr } = s; if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (s.reveal <= 0) return;
    const mid = H / 2, bh = cracks ? Math.max(4, 0.6 * u) : Math.max(3, 0.45 * u), [x0, L] = span(), R = x0 + L * s.reveal;
    const gy = s.grey, taper = 1.1 * u, nib = Math.max(1.2, 0.22 * u), jit = Math.max(0.35, 0.07 * u);
    const kx = Math.min(R, x0 + L * s.k), gx = Math.min(R, x0 + L * s.ghost);
    // ink under it, a little wider (yours with a softer second stroke wider still: it has the brightest grass under it)
    const amp = 0.06 * u, lift = 1.4 * u;
    if (!cracks) { g.fillStyle = rgba(INK, 0.24); inkPath(g, along(x0 - 2, R + 2, mid, seed + 4, amp), { w: bh + 10, taper: taper * 2, nib: 0, jitter: jit * 2, seed: seed + 4, end: lift * 1.4 }); }
    g.fillStyle = rgba(INK, cracks ? 0.5 : 0.6); inkPath(g, along(x0 - 1, R + 1, mid, seed, amp), { w: bh + (cracks ? 3 : 4), taper: taper * 1.2, nib: 0, jitter: jit * 1.4, seed: seed + 1, end: lift * 1.2 });
    // the rail: one dry stroke of ash at 55%, its weight breathing a pixel or so along it and its edges frayed, never
    // broken; its end lifts away to a point
    // (ui/slice/CRITIQUE-UI-4.md S2: the dry stroke at 55% averaged 1.2:1 on night ground, so the bristles are closer and
    // the ash fuller, the ink under it still giving it an edge)
    g.fillStyle = rgba(grey(ASH, gy, c1), 0.8); inkPath(g, along(x0, R, mid, seed + 2, amp), { w: bh * 0.9, taper, nib: 0, jitter: jit, seed: seed + 2, dry: 0.3, end: lift });
    // (yours) where the pen came down: a blot of ink at the left origin (about 1.2u), the colour pooled darker in it,
    // a little drop flicked off it
    if (anchor) {
      const r = rng(seed * 7 + 1), bx = x0 + 0.05 * u, rr = 0.6 * u, by = mid + 0.04 * u, ax = rr * (0.95 + 0.1 * r()), ay = rr * (0.74 + 0.1 * r()), rot = -0.25 + 0.2 * r();
      g.fillStyle = rgba(INK, 0.92); g.beginPath(); g.ellipse(bx, by, ax, ay, rot, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(bx - 0.3 * rr, mid + 0.35 * rr, rr * 0.55, rr * 0.45, 0.4, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(bx - 1.15 * rr, mid - 0.7 * rr, Math.max(0.8, 0.13 * u), 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 3; i++) c1[i] = colour[i] * 0.34 + INK[i] * 0.66;
      g.fillStyle = rgba(grey(c1, gy, c2, 0.62), 1); g.beginPath(); g.ellipse(bx + 0.1 * rr, by - 0.06 * rr, ax * 0.5, ay * 0.46, rot, 0, Math.PI * 2); g.fill();
    }
    // the ghost: what was just lost, paper-white: the same stroke as what is left, a touch taller, and its end the nib's
    // own weight cut on a slant (no blot: a round end read as a cotton bud); only what lies past the fill's nib is drawn
    if (gx - kx >= 0.5) { g.save(); g.beginPath(); g.rect(kx - 0.5, 0, W, H); g.clip(); g.fillStyle = rgba(grey(PAPER, gy, c2), 0.95); inkPath(g, along(x0, gx, mid, seed, amp), { w: bh + 2, taper, nib, jitter: jit, seed, chisel: 0.5 * (bh + 2) }); g.restore(); }
    // what is left: his gold, your teal (greyed with stopped time, it darkens, so the paper ghost stays the brightest thing on it)
    if (kx - x0 > 0.5) { g.fillStyle = rgba(grey(s.ember ? EMBER : colour, gy, c3, 0.62), 1); inkPath(g, along(x0, kx, mid, seed, amp), { w: bh, taper, nib, jitter: jit, seed }); }
    // the leading edge: a paper-white hair on the nib's far side, so the point of loss reads
    if (kx > x0 + 0.5 && kx < R - 0.5) { const hx = Math.round((kx + 0.32 * (bh + nib)) * dpr) / dpr; g.fillStyle = rgba(PAPER, 1); g.fillRect(hx - 0.5, mid - bh / 2 - 1.5, 1, bh + 3); }
    if (cracks && s.runs && s.posture > 0.001) {
      // (1.5 px at 720p, through the bar: an ink cut a pixel wider all round under it, so it reads on the gold, or on a
      // pale bar; the crack over it, paper, warming toward ember as his posture goes (about 70% of the way by
      // three-quarters), all ember on the frame it breaks)
      const upTo = s.posture * s.total, warm = s.ember ? 1 : 0.7 * sstep((s.posture - 0.42) / 0.36) + 0.3 * sstep((s.posture - 0.85) / 0.15);
      for (let i = 0; i < 3; i++) c1[i] = PAPER[i] + (EMBER[i] - PAPER[i]) * warm;
      const cw = Math.max(1.5, 0.21 * u);
      g.save(); g.beginPath(); g.rect(x0, 0, R - x0, H); g.clip();
      for (let pass = 0; pass < 2; pass++) {
        g.fillStyle = pass ? rgba(grey(c1, gy * (1 - warm), c2), 0.97) : rgba(INK, 0.92);
        for (const r of s.runs) {
          part(r, upTo, kx, mid); if (pts.length < 2) continue;
          pts.reverse(); // (from the tip it has reached, thin, to the damage edge it broke from)
          inkPath(g, pts, { w: pass ? cw : cw + 2, taper: 0.7 * u, nib: 0.25 * cw, jitter: 0.12, seed: r.seed, blot: false });
        }
      }
      g.restore();
    }
  }
  return {
    s, layout,
    /** What is left (0..1): a loss leaves its ghost. */
    set(k) {
      k = clamp(k, 0, 1); if (Math.abs(k - s.k) < 0.0005) return;
      if (k < s.k) { if (s.fall > 0) { s.fall = 0; } s.ghost = Math.max(s.ghost, s.k); s.holdLeft = 0.6; } else s.ghost = Math.max(s.ghost, k);
      s.k = k; s.dirty = true;
    },
    full(k) { s.k = s.ghost = clamp(k, 0, 1); s.holdLeft = 0; s.fall = 0; s.dirty = true; },
    posture(p) { if (Math.abs(p - s.posture) > 0.002) { s.posture = p; s.dirty = true; } },
    /** Each frame: `hung` holds the ghost where it is; when it lets go, the ghost collapses on that frame. */
    tick(dt, hung, greyK) {
      if (Math.abs(greyK - s.grey) > 0.02 || (greyK === 0 && s.grey !== 0)) { s.grey = greyK; s.dirty = true; }
      if (s.ember) { s.ember--; s.dirty = true; }
      if (s.ghost > s.k + 0.0005) {
        if (s.fall > 0) { s.fall = Math.min(1, s.fall + dt / 0.12); s.ghost = s.fallFrom + (s.k - s.fallFrom) * sstep(s.fall); if (s.fall >= 1 || s.ghost - s.k <= 0.0005) { s.ghost = s.k; s.fall = 0; } s.dirty = true; }
        // (a hit's own few frames of hit-stop do not count as the world hanging: only a real hang (a quarter second or
        // more) lets the ghost go on the frame time moves again; otherwise it keeps its 600 ms)
        else if (!hung) { s.holdLeft -= dt; if (s.holdLeft <= 0 || (s.hungWas && s.hungFor >= 0.25)) { s.fall = 1e-4; s.fallFrom = s.ghost; } }
      }
      else if (s.ghost !== s.k) { s.ghost = s.k; s.fall = 0; s.dirty = true; } // (never a sliver of ghost left behind: that was the stray tick on his bar)
      s.hungFor = hung ? (s.hungWas ? s.hungFor : 0) + dt : s.hungFor;
      s.hungWas = hung;
      if (s.dirty) { s.dirty = false; draw(); }
    },
  };
}

// ---- his card: inked in from the left, held, crumbled to ash from the right ----
// (the ink front of every other word (ink.js, the `.ink` mask), here on a canvas: its tile, leaning a little forward at
// the top, slid across the block with solid ink behind it and a darker wet lip just behind its edge, the epithet a
// beat ahead of the name. The crumble is the same front going back from the right, its edge charred toward ash; where
// it has passed, the letters' ink goes as flakes of ash (ink.js): soft-edged and irregular, 2-4 px at 1080p and a few
// larger, drifting down and to the right 1-2u as they fade from paper to ash, now and then one still an ember)
const ASHES = [PAPER, [216, 210, 197], [194, 189, 178], [168, 164, 155], ASH, EMBER, [226, 136, 80]];
function createCard(canvas) {
  const g = canvas.getContext('2d');
  let src = null, srcG = null, mk = null, mkG = null, cut = null, cutG = null, sc = null, scG = null, flakes = null, t = -1, W = 0, H = 0, dpr = 1, box = null, u = 1, said = null, split = 0, nameW = 0;
  // (the epithet inks first; the name 120 ms behind it, over the same 700 ms)
  const INK_T = 0.7, LAG = 0.12, HOLD = 1.8, CRUMBLE = 0.5, END = INK_T + LAG + HOLD + CRUMBLE + 0.45;
  const SK = 0.16; // (the front's lean: its top a little ahead of its foot)
  const sheet = () => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; return [c, c.getContext('2d')]; };
  function build(name, epithet) {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    u = Math.min(innerHeight / 100, innerWidth * 0.0061);
    // (the words, set once on a sheet of their own, at the page's own scale)
    const big = 9 * u, small = 2.2 * u, cs = getComputedStyle(document.documentElement);
    const fName = cs.getPropertyValue('--f-name').trim() || 'serif', fSc = cs.getPropertyValue('--f-sc').trim() || 'serif';
    src = document.createElement('canvas'); srcG = src.getContext('2d', { willReadFrequently: true });
    srcG.font = `${big}px ${fName}`; const wName = srcG.measureText(name).width; nameW = wName;
    srcG.font = `${small}px ${fSc}`; if ('letterSpacing' in srcG) srcG.letterSpacing = `${0.2 * small}px`; const wEp = srcG.measureText(epithet).width;
    const bw = Math.ceil(Math.max(wName, wEp) + 2 * u), bh = Math.ceil(big * 1.25 + small * 1.6 + u);
    src.width = Math.round(bw * dpr); src.height = Math.round(bh * dpr); srcG.scale(dpr, dpr);
    srcG.fillStyle = `rgb(${PAPER.join(',')})`; srcG.textBaseline = 'alphabetic';
    srcG.font = `${small}px ${fSc}`; if ('letterSpacing' in srcG) srcG.letterSpacing = `${0.2 * small}px`;
    srcG.globalAlpha = 0.86; srcG.fillText(epithet, 0.35 * u, small * 1.15);
    srcG.globalAlpha = 1; if ('letterSpacing' in srcG) srcG.letterSpacing = '0px'; srcG.font = `${big}px ${fName}`; srcG.fillText(name, 0, small * 1.6 + big * 0.95);
    // (lower left third of the 16:9 frame: the name's left at 9% of it, its foot at 74vh)
    const fw = Math.min(innerWidth, innerHeight * 16 / 9), fx = (innerWidth - fw) / 2;
    box = { x: fx + 0.09 * fw, y: 0.74 * innerHeight - (small * 1.6 + big * 0.95), w: bw, h: bh };
    split = small * 1.6 + 0.1 * big; // (the rows above this are the epithet's)
    [mk, mkG] = sheet(); [cut, cutG] = sheet(); [sc, scG] = sheet();
    // (the flakes it will break into, where there is ink: placed once, about one to every 0.6u square of ink)
    const c = Math.max(4, 0.6 * u), data = srcG.getImageData(0, 0, src.width, src.height).data, sw = src.width;
    flakes = [];
    for (let y = 0; y < bh; y += c) for (let x = 0; x < bw; x += c) {
      const px = Math.min(sw - 1, Math.round((x + c / 2) * dpr)), py = Math.min(src.height - 1, Math.round((y + c / 2) * dpr));
      if (data[(py * sw + px) * 4 + 3] < 40) continue;
      const n = flakes.length, big = hash(n * 3.1 + 7) < 0.08;
      flakes.push({ x: x + c / 2 + (hash(n * 4.9 + 6) - 0.5) * 0.7 * c, y: y + c / 2 + (hash(n * 5.9 + 8) - 0.5) * 0.7 * c, al: 0.6 + 0.35 * hash(n * 6.7 + 2), sz: Math.max(1.8, (big ? 0.48 + 0.18 * hash(n * 7.7 + 4) : 0.21 + 0.17 * hash(n * 7.7 + 4)) * u), a0: hash(n * 2.3) * 6.28, rx: hash(n * 1.7 + 3), ry: hash(n * 2.9 + 5), rs: hash(n * 4.3 + 9), rr: hash(n * 8.3 + 2) - 0.5, em: hash(n * 6.1) < 0.035, sh: Math.floor(hash(n * 5.3 + 1) * 7.999) });
    }
  }
  // (where the front's tile stands at p: wholly before the block at 0 (nothing in), wholly past it at 1 (all of it))
  const lean = () => (SK * box.h) / 2;
  const at = (p) => { const f = FRONT.w * u; return -0.8 * f - lean() + p * (box.w + 0.68 * f + 2 * lean()); };
  const lay = (m, y0, y1) => { m.save(); m.beginPath(); m.rect(-2, y0, box.w + 4, y1 - y0); m.clip(); m.transform(1, 0, -SK, 1, lean(), 0); };
  // the front at x over rows y0..y1, with solid ink behind it (`drop`: which part of its tile, in u)
  function front(m, x, y0, y1, drop = 0) {
    const f = FRONT.w * u, fh = FRONT.h * u, tile = inkFront();
    lay(m, y0, y1);
    m.fillRect(-box.w - 2 * f, y0 - 2, box.w + 2 * f + x + FRONT.solid * f, y1 - y0 + 4);
    for (let ty = -((drop * u) % fh) - fh; ty < y1 + 1; ty += fh) m.drawImage(tile, x, ty, f, fh);
    m.restore();
  }
  // the wet lip (or, going, the char): a band of `c` just behind the front's edge
  function lip(m, x, y0, y1, c, a) {
    const xl = x + FRONT.lip * FRONT.w * u, gr = m.createLinearGradient(xl - 1.4 * u, 0, xl + 1.1 * u, 0);
    gr.addColorStop(0, rgba(c, 0)); gr.addColorStop(0.44, rgba(c, a)); gr.addColorStop(0.72, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
    lay(m, y0, y1); m.fillStyle = gr; m.fillRect(xl - 1.4 * u, y0 - 2, 2.5 * u, y1 - y0 + 4); m.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (t < 0 || !src) return;
    const pIn = clamp(t / INK_T, 0, 1), pName = clamp((t - LAG) / INK_T, 0, 1), pC = clamp((t - INK_T - LAG - HOLD) / CRUMBLE, 0, 1);
    // the wash under it (the one wash, ink.js's brushed 'lens': three times the block's width, its height and half
    // again, down past the name, where his line sits), in with the ink, out with the ash
    const wa = 0.5 * sstep(pIn * 1.4) * (1 - sstep(pC * 1.2));
    if (wa > 0.003) { const hh = box.h + 4 * u, cx = box.x + box.w / 2, cy = box.y + hh / 2; g.globalAlpha = wa; g.drawImage(inkWash('lens'), cx - 1.5 * box.w, cy - 0.8 * hh, 3 * box.w, 1.6 * hh); g.globalAlpha = 1; }
    // the ink: let in by the front (the epithet's rows a beat ahead), and while it crumbles taken back by it from the
    // right; the letters drawn through that, then the wet lip (or the char) laid over them only where they are
    const xe = at(sstep(pIn)), xn = at(sstep(pName)), xc = at(1 - pC);
    mkG.setTransform(dpr, 0, 0, dpr, 0, 0); mkG.globalCompositeOperation = 'source-over'; mkG.clearRect(0, 0, box.w, box.h); mkG.fillStyle = '#fff';
    front(mkG, xe, 0, split); front(mkG, xn, split, box.h);
    if (pC > 0) {
      cutG.setTransform(dpr, 0, 0, dpr, 0, 0); cutG.clearRect(0, 0, box.w, box.h); cutG.fillStyle = '#fff'; front(cutG, xc, 0, box.h, 5);
      mkG.setTransform(1, 0, 0, 1, 0, 0); mkG.globalCompositeOperation = 'destination-in'; mkG.drawImage(cut, 0, 0); mkG.globalCompositeOperation = 'source-over';
    }
    scG.setTransform(1, 0, 0, 1, 0, 0); scG.globalCompositeOperation = 'source-over'; scG.clearRect(0, 0, sc.width, sc.height);
    scG.drawImage(src, 0, 0); scG.globalCompositeOperation = 'destination-in'; scG.drawImage(mk, 0, 0);
    scG.globalCompositeOperation = 'source-atop'; scG.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (pIn < 1) lip(scG, xe, 0, split, INK, 0.28);
    if (pName < 1) lip(scG, xn, split, box.h, INK, 0.28);
    if (pC > 0) lip(scG, xc, 0, box.h, [96, 93, 88], 0.6);
    scG.globalCompositeOperation = 'source-over';
    g.drawImage(sc, box.x, box.y, sc.width / dpr, sc.height / dpr);
    // the ash: each flake, once the front's edge has passed it, falls away down and to the right (1-2u over its life,
    // slowing as the air takes it), turning a little, paper going to ash as it goes; now and then one still an ember
    if (pC > 0) {
      const tc = t - INK_T - LAG - HOLD, f = FRONT.w * u, A = at(1), B = at(0), sprites = ashFlakes(ASHES), tail = clamp((END - t) / 0.2, 0, 1);
      for (const fl of flakes) {
        // (when the edge passed it: where the tile stood when its edge, leaning, crossed this flake's row and x)
        // (a flake leaves at once, quickest at first, and is already going grey: the letter does not stand in dots)
        const target = fl.x - FRONT.base * f + SK * fl.y - lean(), age = tc - clamp((A - target) / (A - B), 0, 1) * CRUMBLE, life = 0.4 + 0.3 * fl.rs;
        if (age <= 0 || age > life) continue;
        const k = age / life, e = 1 - (1 - k) ** 3, dx = (1 + fl.rx) * u * e, dy = (0.4 + fl.ry) * u * e + 0.6 * u * k * k;
        const al = Math.pow(1 - k, 1.3) * fl.al * tail; if (al < 0.01) continue;
        const ci = fl.em && k < 0.6 ? (k < 0.3 ? 5 : 6) : Math.min(4, Math.floor(clamp(0.25 + k * 1.6 + 0.2 * fl.rs, 0, 1) * 4.999));
        const sz = fl.sz * (1 - 0.3 * k) * 1.5, ang = fl.a0 + fl.rr * 2.4 * k, ca = Math.cos(ang) * dpr * sz, sa = Math.sin(ang) * dpr * sz;
        g.globalAlpha = al; g.setTransform(ca, sa, -sa, ca, (box.x + fl.x + dx) * dpr, (box.y + fl.y + dy) * dpr);
        g.drawImage(sprites[ci][fl.sh], -0.5, -0.5, 1, 1);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalAlpha = 1;
    }
  }
  return {
    start(name, epithet) { said = [name, epithet]; build(name, epithet); t = 0; draw(); },
    /** The window changed size under it: set again at the new scale, where it had got to. */
    relayout() { if (t >= 0 && said) { build(said[0], said[1]); draw(); } },
    stop() { t = -1; draw(); },
    get on() { return t >= 0; },
    /** How far through (s), or -1. */
    get t() { return t; },
    get crumbled() { return t >= INK_T + LAG + HOLD + CRUMBLE; },
    /** Where the name sits (page px): the right end of the name and its baseline, for a line said beside it. */
    get nameEnd() { return box ? { left: box.x, x: box.x + nameW, y: box.y + box.h, foot: 0.74 * innerHeight, u } : null; },
    /** 0 while held; 0..1 through the crumble. */
    get crumble() { return t < 0 ? 1 : clamp((t - INK_T - LAG - HOLD) / CRUMBLE, 0, 1); },
    tick(dt) { if (t < 0) return; t += dt; if (t > END) { t = -1; } draw(); },
  };
}

// ---- what Mahoraga has learned, as chips (ui/playtest 2026-12-04) ----
// One chip for each phenomenon he has been shown (adaptation.js: what it really tracks), in the order he met them: a
// small wheel filling toward its next step, a spoke lit per step, all gold once he has it whole; its name, and how much
// less of it reaches him. Six at most, and "+N". A new one inks in; its wheel ticks when it turns for it. Read a few
// times a second (adapt.known); written only when what a chip says has changed.
//   Theirs (an ally): under his bar, named as the phenomena are (an enemy's blows among them: Orvane's Rend, Sunder,
//   the Rift and his Court, besides whatever else is thrown).
//   Against them (the ritual): in his own HUD (#mh, mahoraga.js), over his bar, in the place of its older list (hidden:
//   the same thing twice), named as their spells are, so they see which of theirs to change from.
const SHORT = { court: 'Court', rift: 'Rift', shrine: 'Shrine', limitless: 'Void', time: 'Time', slash: 'Cleave', nova: 'Nova', void: 'Erasure' };
const SPELLWORD = { fire: 'Fire', cold: 'Frost', wind: 'Wind', impact: 'Blows', blast: 'Explosion', gravity: 'Singularity', time: 'The World', limitless: 'Unlimited Void', slash: 'Cleave', void: 'Void Lance', nova: 'Nova Within', shrine: 'Shrine' };
const SPOKES = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; });
function wheelSvg(cls) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-10 -10 20 20'); if (cls) svg.setAttribute('class', cls);
  const add = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; };
  add('circle', { r: 8, class: 'sh' });
  add('circle', { r: 8, class: 'tr' });
  const pr = add('circle', { r: 8, class: 'pr', pathLength: 1, 'stroke-dashoffset': 1 });
  const sp = SPOKES.map(([x, y]) => add('line', { x1: (x * 2.6).toFixed(2), y1: (y * 2.6).toFixed(2), x2: (x * 5.6).toFixed(2), y2: (y * 5.6).toFixed(2), class: 'sp' }));
  add('circle', { r: 1.7, class: 'hub' });
  return { svg, pr, sp, lit: -1, p: -1 };
}
function setWheel(w, lit, p) {
  lit = Math.max(0, Math.min(8, lit)); p = Math.round(Math.max(0, Math.min(1, p)) * 40) / 40;
  if (lit !== w.lit) { w.sp.forEach((e, k) => e.classList.toggle('lit', k < lit)); w.lit = lit; }
  if (p !== w.p) { w.pr.setAttribute('stroke-dashoffset', (1 - p).toFixed(3)); w.p = p; }
}
const pulse = (e) => e.animate?.([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
const inkAgain = (e, t) => { e.classList.remove('ink'); void e.offsetWidth; e.style.setProperty('--ink-t', `${t}s`); e.classList.add('ink'); };
/** A row of chips in `el`, named by `words` (phenomenon -> what it is called here); `inked`: a new one inks in (in #cb,
 * where the ink front is), or else comes up by a short fade (in his own HUD). */
function createChips(el, words, SHOWN = 6, inked = true) {
  const chips = new Map(), moreEl = document.createElement('span'); moreEl.className = 'more';
  let order = [], lastUp = null, noteUntil = 0;
  const said = [];
  function chip(k) {
    const c = document.createElement('span'); c.className = 'chip';
    const w = wheelSvg(''); c.appendChild(w.svg);
    const t = document.createElement('em'); t.textContent = words[k] ?? PHENOMENA[k]?.name ?? k; c.appendChild(t);
    const pct = document.createElement('b'); c.appendChild(pct);
    const o = { el: c, w, t, pct, level: -1, key: '' };
    chips.set(k, o); order.push(k);
    el.insertBefore(c, moreEl.parentNode === el ? moreEl : null);
    if (inked) inkAgain(t, 0.3); else c.animate?.([{ opacity: 0, transform: 'translateY(0.3vh)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
    return o;
  }
  return {
    said,
    read(a) {
      said.length = 0;
      for (const o of a.known) {
        const c = chips.get(o.kind) ?? chip(o.kind), steps = o.steps ?? stepsTo(o.kind), done = o.level >= steps;
        const less = Math.round((1 - a.resist(o.kind)) * 100);
        const key = `${o.level}|${Math.round(o.toward * 20)}|${o.analysing ? 1 : 0}|${less}`;
        if (key !== c.key) {
          if (c.level >= 0 && o.level > c.level) { pulse(c.w.svg); lastUp = c; }
          c.key = key; c.level = o.level;
          setWheel(c.w, Math.round((o.level / steps) * 8), done ? 1 : o.toward);
          c.el.classList.toggle('done', done); c.el.classList.toggle('now', Boolean(o.analysing));
          if (!(c.el.classList.contains('heal') && performance.now() < noteUntil)) c.pct.textContent = less > 0 ? `\u2212${less}%` : '';
        }
        said.push(`${o.kind}:${o.level}/${steps}:${o.toward.toFixed(2)}${o.analysing ? '*' : ''}${less ? ` -${less}%` : ''}`);
      }
      // (six at most: the first met; the rest counted)
      order.forEach((k, i) => { const c = chips.get(k), vis = i < SHOWN; if (c.el.hidden === vis) c.el.hidden = !vis; });
      const more = order.length > SHOWN ? `+${order.length - SHOWN}` : '';
      if (moreEl.textContent !== more) { moreEl.textContent = more; if (more && moreEl.parentNode !== el) el.appendChild(moreEl); }
    },
    reset() { for (const c of chips.values()) c.el.remove(); chips.clear(); order = []; moreEl.textContent = ''; said.length = 0; lastUp = null; },
    /** His life came back by `k` (0..1) as the wheel turned: the chip that last turned says so a while. */
    healed(k) {
      const c = lastUp; if (!c || k < 0.01) return;
      c.pct.textContent = `healed +${Math.round(k * 100)}%`; c.el.classList.add('heal'); c.key = ''; noteUntil = performance.now() + 2200;
      clearTimeout(c.healT); c.healT = setTimeout(() => { c.el.classList.remove('heal'); c.key = ''; }, 2200);
    },
  };
}
// (his life coming back: while it rises the bar glows (`set`), and once it has risen the heal is told on the chip that
// turned; nothing new a frame, only numbers)
function createMend(set, chips) {
  let last = -1, rise = 0, glow = 0, on = false;
  return {
    reset(k) { last = k; rise = 0; glow = 0; if (on) { on = false; set(false); } },
    tick(dt, k) {
      if (last < 0) last = k;
      if (k > last + 0.0005) { rise += k - last; glow = 0.45; } else if (rise > 0 && glow <= 0) { chips.healed(rise); rise = 0; }
      if (k < last - 0.0005 && rise > 0) { chips.healed(rise); rise = 0; }
      last = k; glow -= dt;
      const want = glow > 0;
      if (want !== on) { on = want; set(on); }
    },
  };
}

// ---- an ally at your side (ui/playtest 2026-12-04) ----
// Mahoraga when he is theirs: under their life and smaller, since he is theirs, never with the enemy's band at the top.
// The wheel of what he has learned (a spoke lit for each turn, up to eight; round it, how far he is with what he is
// taking apart now), his name, his life (pale bronze, the same ink stroke and ghost as theirs); under them his chips.
// Cut apart, his life dims; mending, it breathes. He is read four times a second (his life every frame).
// Self-contained: nothing else here knows of it but its calls (layout, tick, `ally` set).
function createAlly(hudEl) {
  const el = document.createElement('div'); el.className = 'ally';
  const row = document.createElement('div'); row.className = 'row'; el.appendChild(row);
  const wheel = wheelSvg('wh'); row.appendChild(wheel.svg);
  const nm = document.createElement('span'); nm.className = 'nm'; const nmText = document.createElement('em'); nmText.textContent = 'Mahoraga'; nm.appendChild(nmText); row.appendChild(nm);
  const cv = document.createElement('canvas'); row.appendChild(cv);
  const chipsEl = document.createElement('div'); chipsEl.className = 'smc'; el.appendChild(chipsEl);
  hudEl.appendChild(el);
  const bar = createBar(cv, ALLY, { seed: 37 }), chips = createChips(chipsEl, SHORT);
  const mend = createMend((on) => el.classList.toggle('mended', on), chips);
  let who = null, on = false, drawing = 0, poll = 0, turns = -1, state = '';
  const shown = { on: false, life: 1, turns: 0, chips: chips.said };
  function read() {
    const a = who.adapt;
    if (a.turns !== turns) { if (turns >= 0 && a.turns > turns) pulse(wheel.svg); turns = a.turns; }
    const now = a.analysing;
    setWheel(wheel, turns, now ? now.k : 0);
    chips.read(a);
    const cut = who.cut, st = cut?.on ? (cut.mending ? 'mend' : 'cut') : '';
    if (st !== state) { el.classList.toggle('cut', st === 'cut'); el.classList.toggle('mend', st === 'mend'); state = st; }
    shown.turns = turns;
  }
  return {
    shown,
    of(w) { who = w ?? null; },
    layout(u) { bar.layout(u); },
    tick(dt, hung, grey, hushed) {
      const want = Boolean(who) && who.phase === 'ally';
      if (want !== on) {
        on = want;
        if (on) { chips.reset(); mend.reset(who.life); turns = -1; setWheel(wheel, 0, 0); bar.full(who.life); bar.s.reveal = 0; drawing = 1e-4; inkAgain(nmText, 0.36); poll = 0; }
        shown.on = on;
      }
      const vis = on && !hushed;
      if (vis !== el.classList.contains('on')) el.classList.toggle('on', vis);
      if (!on) return;
      if (drawing > 0) { drawing = Math.min(1, drawing + dt / 0.4); bar.s.reveal = sstep(drawing); bar.s.dirty = true; if (drawing >= 1) drawing = 0; }
      const k = who.life; bar.set(k); shown.life = k; mend.tick(dt, k);
      bar.tick(dt, hung, grey);
      poll -= dt; if (poll <= 0) { poll = 0.25; read(); }
    },
  };
}

// ---- Mahoraga against them: his chips, in his own HUD (ui/playtest 2026-12-04) ----
// While the ritual is fought (the wild one's phase 'fight'): put into his HUD (#mh) over his bar, centred, in the place of
// its older list. Hushed and greyed with the rest (CSS), and it recedes when what is to be read comes up under it
// (`yield`, set by the frame from where it was measured when it came up).
function createFoe() {
  const el = document.createElement('div'); el.className = 'smc foe';
  const chips = createChips(el, SPELLWORD, 6, false);
  let who = null, on = false, poll = 0, barEl = null;
  const mend = createMend((on) => barEl?.classList.toggle('mended', on), chips);
  const shown = { on: false, chips: chips.said };
  return {
    el, shown,
    of(w) { who = w ?? null; },
    get on() { return on; },
    tick(dt) {
      const want = Boolean(who) && who.phase === 'fight';
      if (want !== on) {
        on = want; shown.on = on;
        if (on) { chips.reset(); mend.reset(who.life); poll = 0; const host = document.getElementById('mh'); barEl = host?.querySelector('.b') ?? null; if (host && el.parentNode !== host) { host.appendChild(el); host.classList.add('smc-host'); } }
      }
      if (!on) return;
      mend.tick(dt, who.life);
      poll -= dt; if (poll <= 0) { poll = 0.25; chips.read(who.adapt); }
    },
  };
}

let one = null;
/** The page's one combat HUD (made the first time it is asked for). */
export function combatHud() {
  if (one || typeof document === 'undefined') return one;
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  for (const k of ['ink', 'wash', 'band']) document.documentElement.style.setProperty(`--cb-${k}`, `url(${inkURL(k === 'ink' ? 'front' : k)})`);
  const root = document.createElement('div'); root.id = 'cb';
  root.innerHTML = '<div class="bars"></div><canvas class="card"></canvas><canvas class="marks"></canvas><div class="hud cb-hud"></div><div class="say"></div><div class="word"></div><div class="rite"><span></span><b></b></div>';
  document.body.appendChild(root);
  const hudEl = root.querySelector('.cb-hud'), sayEl = root.querySelector('.say'), wordEl = root.querySelector('.word'), riteEl = root.querySelector('.rite'), barsEl = root.querySelector('.bars');
  const riteText = riteEl.querySelector('span'), ritePrompt = riteEl.querySelector('b');
  const card = createCard(root.querySelector('.card'));
  const marks = root.querySelector('.marks'), mg = marks.getContext('2d');
  // your life: a hairline, low on the left
  const lifeEl = document.createElement('canvas'); lifeEl.className = 'life'; hudEl.appendChild(lifeEl);
  const lifeBar = createBar(lifeEl, TEAL, { seed: 23, anchor: true });
  const ally = createAlly(hudEl), foe = createFoe();
  let foeZone = null, foeUntil = -1, foeYield = false;
  // his bands (a second Orvane gets one under the first)
  const bands = [], strips = [];
  let u = 1;
  const layout = () => {
    u = Math.min(innerHeight / 100, innerWidth * 0.0061);
    lifeBar.layout(u); ally.layout(u); foeZone = null; for (const b of bands) b.bar.layout(u); for (const b of strips) b.layout(u); card.relayout();
    const dpr = Math.min(2, devicePixelRatio || 1); marks.width = Math.round(innerWidth * dpr); marks.height = Math.round(innerHeight * dpr); markDpr = dpr;
    zoneAt = -1;
  };
  // ---- the yield: where the band and his lines are (measured when laid out, never per frame), and what they yield to ----
  let zoneAt = -1, zone = null, yieldUntil = -1, yielding = false, keepClear = null;
  let wordZone = null, wordUntil = -1, wordYield = false, fanZone = null, fanSeen = '', folding = false, foldUntil = -1;
  const spellsEl = typeof document !== 'undefined' ? document.getElementById('spells') : null;
  // (the fan's place, from where hud.js laid its discs (their left/top/width, set as styles: no layout read), the set
  // being out; with a margin of 1u)
  function measureFan() {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const el of spellsEl.querySelectorAll('.slot')) { const x = parseFloat(el.style.left), y = parseFloat(el.style.top), w = parseFloat(el.style.width); if (!(w > 0)) continue; l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + w); b = Math.max(b, y + w); }
    return r > l ? { l: l - u, t: t - u, r: r + u, b: b + u } : null;
  }
  const clearOf = [], yv = { x: 0, y: 0, z: 0 };
  function measureZone() {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const el of root.querySelectorAll('.band > .nm .w, .band > canvas')) { const q = el.getBoundingClientRect(); if (q.width < 1) continue; l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
    // (and his lines under it, up to two: 7u more; a margin of 2u all round, so a hand coming up is seen before it is under)
    zone = r > l ? { l: l - 2 * u, t: 0, r: r + 2 * u, b: b + 7 * u } : null; zoneAt = clock;
  }
  function under(p, Z = zone) {
    if (!p || !camera || !Z) return false;
    const v = yv; v.x = p.x; v.y = p.y; v.z = p.z; const e = camera.matrixWorldInverse.elements, m = camera.projectionMatrix.elements;
    const x = e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12], y = e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13], z = e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14];
    if (z > -0.01) return false;
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15], sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * 0.5 + 0.5) * innerWidth, sy = (-(m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * 0.5 + 0.5) * innerHeight;
    return sx >= Z.l && sx <= Z.r && sy >= Z.t && sy <= Z.b;
  }
  let markDpr = 1, laid = false;
  addEventListener('resize', () => requestAnimationFrame(layout));

  // ---- the hush: the HUD out of the way of a moment; back 600 ms after the colour is ----
  let clock = 0, hushMin = 0, needCalm = false, calmSince = 0, hushed = false, greyNow = 0, greyShown = -1, drain = 0;
  const hush = (s, calm = true) => { hushMin = Math.max(hushMin, clock + s); if (calm) needCalm = true; };

  // ---- his spoken lines: inked in, the one before dropped back, then gone ----
  const lines = [];
  let byCard = false, byAt = '';
  function placeByCard() {
    const nb = card.nameEnd; if (!nb) return;
    const at = `${(nb.left + 0.2 * nb.u).toFixed(0)}|${(nb.foot + 1.6 * nb.u).toFixed(0)}`;
    if (at !== byAt) { byAt = at; const [l, t] = at.split('|'); sayEl.style.left = `${l}px`; sayEl.style.top = `${t}px`; }
  }
  function say(text, ink = 0.28) {
    // (said while his card is up: part of the name block, just under the name and aligned with it (to its right it
    // would sit on whoever plays at 4:3), gone with it as it crumbles)
    if (text && card.on) { if (!byCard) { byCard = true; sayEl.classList.add('bycard'); } placeByCard(); }
    for (const l of lines) if (!l.old) { l.old = true; l.el.classList.add('old'); l.until = Math.min(l.until, clock + 1.2); }
    if (!text) { for (const l of lines) l.until = Math.min(l.until, clock); return; }
    const el = document.createElement('span'), t = document.createElement('em'); t.className = 'ink'; t.style.setProperty('--ink-t', `${ink}s`); t.textContent = text; el.appendChild(t); sayEl.appendChild(el);
    lines.push({ el, old: false, until: Infinity, goneAt: 0 });
    // (two on screen at most)
    while (lines.filter((l) => !l.goneAt).length > 2) { const l = lines.find((x) => !x.goneAt); l.until = clock; tickLines(); }
  }
  function tickLines() {
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i];
      if (!l.goneAt && clock >= l.until) { l.goneAt = clock; l.el.classList.add('gone'); }
      if (l.goneAt && clock - l.goneAt > 0.2) { l.el.remove(); lines.splice(i, 1); }
    }
  }

  // ---- a band for one Orvane ----
  function band(slot) {
    const el = document.createElement('div'); el.className = 'band';
    if (slot) el.style.transform = `translateY(${slot * 7}vh)`;
    el.innerHTML = `<div class="nm"><span class="w"><em>Orvane${slot ? ' II' : ''}</em><i class="ep"><em>${EPITHET}</em></i></span></div><canvas></canvas>`;
    hudEl.appendChild(el);
    const b = { el, nm: el.querySelector('.nm em'), ep: el.querySelector('.nm .ep em'), bar: createBar(el.querySelector('canvas'), GOLD, { cracks: true, seed: 11 + 40 * slot }), want: false, drawing: 0, state: '', slot };
    b.bar.layout(u || Math.min(innerHeight / 100, innerWidth * 0.0061));
    bands.push(b);
    return b;
  }
  const show = (b, on) => {
    if (on === b.want) return; b.want = on; b.el.dataset.shown = on ? '1' : ''; // (asked for: it shows once no card or hush is over it)
    if (on) { b.bar.s.reveal = 0; b.drawing = 1e-4; inkIn(b.nm, 0.4); inkIn(b.ep, 0.32); }
  };
  // (ink a word in again: the mask restarted)
  const inkIn = (el, t) => { el.classList.remove('ink'); void el.offsetWidth; el.style.setProperty('--ink-t', `${t}s`); el.classList.add('ink'); };

  // ---- the card, the ceremonies ----
  let cardWant = false, rite = null, word = null, retry = null, fellAt = -1, fellLost = false, early = false;
  const words = new Set();
  function ceremony(kind, text, { delay = 0, hold = 2.4 } = {}) { rite = { kind, text, at: clock + delay, hold, st: 'wait' }; }

  // ---- the peril mark: at his hand, from the tell to the release ----
  const perils = [];
  let camera = null;
  const pv = { x: 0, y: 0, z: 0 };
  function drawMarks() {
    const W = innerWidth, H = innerHeight;
    mg.setTransform(markDpr, 0, 0, markDpr, 0, 0); mg.clearRect(0, 0, W, H);
    if (!perils.length || !camera || hushed) return;
    for (const p of perils) {
      const v = p.v; v.copy(p.at).project(camera);
      if (v.z > 1) continue;
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H, r = 1.6 * u, a = Math.min(1, (clock - p.from) / 0.06) * (p.until - clock < 0.08 ? (p.until - clock) / 0.08 : 1);
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      // (a brushed diamond: black under, crimson over, the stroke heavier on its down-strokes)
      mg.globalAlpha = a; mg.lineJoin = 'miter';
      for (let pass = 0; pass < 2; pass++) {
        mg.beginPath(); mg.moveTo(x, y - r * 1.15); mg.lineTo(x + r * 0.78, y); mg.lineTo(x, y + r * 1.15); mg.lineTo(x - r * 0.78, y); mg.closePath();
        mg.strokeStyle = pass === 0 ? 'rgba(3,3,5,0.85)' : 'rgb(200,32,44)'; mg.lineWidth = pass === 0 ? 0.75 * u : 0.32 * u; mg.stroke();
      }
      mg.fillStyle = 'rgb(200,32,44)'; mg.beginPath(); mg.arc(x, y, 0.22 * u, 0, Math.PI * 2); mg.fill();
    }
    mg.globalAlpha = 1;
  }

  one = {
    /** For king.js: a band of his, with the face the old one had (show, life, posture, say, card, bars, warm, clear). */
    boss(slot = 0) {
      const b = band(slot);
      // (what the fight has asked for, apart from what the load-time pre-paint (warm) forces: so the end of the
      // pre-paint gives the band back if he was already fighting (?king=fight, summoned before the first click))
      let asked = false, lifeK = 1;
      return {
        show(on) { asked = Boolean(on); show(b, on); },
        life(k) { lifeK = k; if (!b.want && b.bar.s.reveal === 0) b.bar.full(k); else b.bar.set(k); },
        /** His balance (0..1); `state`: '' / 'hot' / 'broke'. Broken: the cracks flash ember for a frame, then the band goes for the break. */
        posture(k, state = '') {
          b.bar.posture(state === 'broke' ? 1 : k);
          if (state !== b.state) { if (state === 'broke' && b.state !== 'broke') { b.bar.s.ember = 2; b.bar.s.dirty = true; hush(1.2); } b.state = state; }
        },
        say(text, o = {}) { if (slot && text) return; say(text, o.ink); },
        /** A phase's epithet in his band: it changes and inks in. (king.js has none yet: the one he is introduced with stays.) */
        epithet(text) { if (!text || text === b.ep.textContent) return; b.ep.textContent = text; if (b.want) inkIn(b.ep, 0.32); },
        card(on) { if (slot) return; if (on && !cardWant) { cardWant = true; hush(early ? 2.8 : 3.1, false); card.start('Orvane', EPITHET); } else if (!on && cardWant) { cardWant = false; } },
        bars(on) { if (!slot) barsEl.classList.toggle('on', Boolean(on)); },
        warm(on) { root.classList.toggle('warm', on); if (on) { say('You fought well.'); b.bar.full(0.6); show(b, true); } else { say(null); b.bar.full(asked ? lifeK : 1); show(b, false); if (asked) show(b, true); } },
        clear() { asked = false; show(b, false); say(null); if (!slot) barsEl.classList.remove('on'); },
        /** His fall, after the aftermath: one line across the view. */
        fallen(text, delay = 0) { ceremony('won', text, { delay }); },
        /** A tell of a blow that cannot be met: the mark at `at` (a world point, kept by reference) until `eta` s. */
        peril(at, eta) { if (perils.length > 3) perils.shift(); perils.push({ at: at.clone(), from: clock, until: clock + Math.max(0.15, eta ?? 0.4), v: at.clone() }); },
      };
    },
    /** A great spell's name, said once in the whole visit (the first full cast); `avoid`: where whoever plays is on screen. */
    word(key, text, avoid = null) {
      if (!text || words.has(key)) return; words.add(key);
      wordEl.className = 'word'; wordEl.innerHTML = '';
      const span = document.createElement('span'), t = document.createElement('em'); t.className = 'ink'; t.style.setProperty('--ink-t', '0.32s'); t.textContent = text; span.appendChild(t);
      const line = document.createElement('i'); span.appendChild(line); wordEl.appendChild(span);
      // (bottom centre, the same place every time: the player's own words)
      word = { until: clock + 2.2, span };
      requestAnimationFrame(() => wordEl.classList.add('on'));
    },
    /** For main.js: you, your life, whether you lie felled (and since when), whether a boss fight is on, and whether it is lost. */
    you(k, { felled = false, since = 0, fight = false, lost = false, want = false } = {}) {
      lifeBar.set(k);
      const on = !felled && !hushed && (k < 0.999 || fight || want);
      if (on !== lifeEl.classList.contains('on')) lifeEl.classList.toggle('on', on);
      if (felled && fellAt < 0) { fellAt = clock - since; fellLost = false; }
      if (felled) { fellLost = fellLost || lost; }
      if (!felled && fellAt >= 0) { fellAt = -1; if (rite?.kind === 'fell') { rite.st = 'out'; rite.outAt = clock; riteEl.classList.add('out'); } }
    },
    /**
     * An ally at your side (Mahoraga's `ally`, src/mahoraga.js): his bar under your life while he is (`phase` 'ally'),
     * read from him a few times a second and his life each frame. null: none.
     */
    set ally(who) { ally.of(who); },
    /** (for the checks and the stills) what the ally's bar shows. */
    get allyShown() { return ally.shown; },
    /** Mahoraga against them (his `wild`): his chips in his own HUD while the ritual is fought. */
    set foe(who) { foe.of(who); },
    get foeShown() { return foe.shown; },
    /** (Boss Mode) his band may ink in as his card crumbles, not only once it is gone. */
    set early(v) { early = Boolean(v); },
    /** What calls him again when the fight is lost (Enter, once the prompt is up). */
    set retry(fn) { retry = fn; },
    /** How much of the colour has gone out of the world for a fall (for page.js's gloom). */
    get drain() { return drain; },
    get hushed() { return hushed; },
    /** (for the checks) the bars' state: yours, and his. */
    get bars() { return { you: lifeBar.s, his: bands.map((b) => b.bar.s) }; },
    get rite() { return rite ? `${rite.kind}:${rite.st}` : null; },
    /** (for the stills) a strip of his band's bar in another colour, `top` vh down (a pale bar: do the cracks read on
     * it?), or (`life`) of your life's; returns a function that takes it away. */
    strip(rgb, { posture = 0.78, k = 0.62, top = 30, life = false } = {}) {
      const c = document.createElement('canvas'); c.style.cssText = `position:absolute;left:calc(var(--fx) + ${life ? '0.04' : '0.28'} * var(--fw));width:calc(${life ? 0.18 : 0.44} * var(--fw));top:${top}vh;height:calc(3 * var(--u))`;
      root.appendChild(c); const b = createBar(c, rgb, life ? { seed: 23, anchor: true } : { cracks: true, seed: 11 }); b.layout(u); b.full(k); b.posture(posture); b.tick(0, false, 0); strips.push(b);
      return () => { c.remove(); strips.splice(strips.indexOf(b), 1); };
    },
    set camera(c) { camera = c; },
    /** Each frame: `pace` (the world's), `grey` (how much colour it has lost), by the frame's own `dt`. */
    frame(dt, pace = 1, greyK = 0) {
      clock += dt;
      if (!laid) { laid = true; layout(); }
      // the fall: the world drained, the HUD gone; the line at 1.0 s, the prompt at 1.5 s
      const down = fellAt >= 0, ft = down ? clock - fellAt : 0;
      drain += ((down ? 0.92 : 0) - drain) * Math.min(1, dt * (down ? 3.2 : 4));
      if (drain < 0.003) drain = 0;
      if (down) { hushMin = Math.max(hushMin, clock + 0.05); needCalm = true; }
      if (down && ft >= 1.0 && (!rite || rite.kind !== 'fell')) { rite = { kind: 'fell', text: 'Felled', at: clock, hold: 1e9, st: 'wait' }; }
      if (rite?.kind === 'fell' && down && ft >= 1.5 && fellLost && !ritePrompt.classList.contains('on')) { ritePrompt.innerHTML = '<em>Enter</em>Try again'; ritePrompt.classList.add('on'); }
      // (the hush)
      greyNow = Math.max(greyK, drain); if (greyNow < 0.02) greyNow = 0; // (and all the way back: no grey left on at 3%)
      // (Boss Mode, `early`: the card stops holding the HUD back once it is half crumbled, so his band inks in as his
      // name goes to ash, within 3 s of his standing: docs/BOSS-MODE.md. Elsewhere it holds it to the last flake.)
      const cardOn = card.on && !(early && card.crumble >= 0.5);
      const calmNow = greyNow < 0.03 && pace > 0.97 && !cardOn;
      if (!calmNow) calmSince = clock;
      const h = clock < hushMin || cardOn || down || (needCalm && clock - calmSince < 0.6);
      if (!h) needCalm = false;
      if (h !== hushed) { hushed = h; document.body.classList.toggle('hud-hush', h); }
      // (the HUD greys with the world: written only when it has changed enough)
      if (Math.abs(greyNow - greyShown) > 0.03 || (greyNow === 0 && greyShown !== 0)) {
        greyShown = greyNow; const v = greyShown.toFixed(2);
        document.documentElement.style.setProperty('--hud-grey', v);
        const f = greyShown > 0.01 ? `grayscale(${v})` : '';
        hudEl.style.filter = f; sayEl.style.filter = f; // (not the word: the player's teal is kept in stopped time)
      }
      // the card, then the band drawn in after it
      card.tick(dt);
      const hung = pace < 0.35;
      for (const b of bands) {
        const visible = b.want && !hushed && !cardOn;
        if (visible !== b.el.classList.contains('on')) b.el.classList.toggle('on', visible);
        if (b.want && b.drawing > 0 && !cardOn) { b.drawing = Math.min(1, b.drawing + dt / 0.4); b.bar.s.reveal = sstep(b.drawing); b.bar.s.dirty = true; if (b.drawing >= 1) b.drawing = 0; }
        b.bar.tick(dt, hung, greyShown);
      }
      lifeBar.tick(dt, hung, greyShown); ally.tick(dt, hung, greyShown, hushed); foe.tick(dt); for (const b of strips) b.tick(dt, false, 0);
      // (the yield: what must be read is never under the band, his lines, the spell's name or the open fan. The band's
      // place is measured when laid out (again once a band has drawn in, or after a resize); the word's when it is said;
      // the fan's from hud.js's own numbers when it opens)
      for (let i = clearOf.length - 1; i >= 0; i--) if (clock > clearOf[i].until) clearOf.splice(i, 1);
      const pts = keepClear && camera && !hushed ? keepClear() : null;
      const anyUnder = (Z) => { if (!Z) return false; if (pts) for (const p of pts) if (under(p, Z)) return true; for (const p of perils) if (under(p.at, Z)) return true; for (const c of clearOf) if (under(c.at, Z)) return true; return false; };
      if (bands.some((b) => b.want) && !hushed) {
        if (zoneAt < 0 || (zoneAt < clock - 0.5 && bands.some((b) => b.drawing > 0))) measureZone();
        if (anyUnder(zone)) yieldUntil = clock + 0.25;
      }
      const y = clock < yieldUntil && !hushed;
      if (y !== yielding) { yielding = y; root.classList.toggle('yield', y); }
      if (word && !wordZone) { const q = word.span.getBoundingClientRect(); wordZone = { l: q.left - 2 * u, t: q.top - 2 * u, r: q.right + 2 * u, b: q.bottom + 2 * u }; }
      if (!word) wordZone = null;
      if (wordZone && anyUnder(wordZone)) wordUntil = clock + 0.25;
      const wy = clock < wordUntil && !!word;
      if (wy !== wordYield) { wordYield = wy; root.classList.toggle('yield-word', wy); }
      // (the fan: folded back to the hand in hud.js, which ends the set's 2.5 s out; ui/slice/CRITIQUE-UI-4.md rule 3)
      const fanOut = Boolean(spellsEl?.classList.contains('all'));
      if (fanOut) { if (!fanZone || fanSeen !== spellsEl.style.cssText) { fanZone = measureFan(); fanSeen = spellsEl.style.cssText; } if (anyUnder(fanZone)) foldUntil = clock + 0.3; } else fanZone = null;
      // (his chips, against them: measured once they are up, and receding while something to be read is under them)
      if (foe.on && !hushed) { if (!foeZone) { const q = foe.el.getBoundingClientRect(); if (q.width > 1) foeZone = { l: q.left - u, t: q.top - u, r: q.right + u, b: q.bottom + u }; } if (anyUnder(foeZone)) foeUntil = clock + 0.25; } else if (!foe.on) foeZone = null;
      const fy = clock < foeUntil && foe.on;
      if (fy !== foeYield) { foeYield = fy; foe.el.classList.toggle('yield', fy); }
      const fd = clock < foldUntil;
      if (fd !== folding) { folding = fd; document.body.classList.toggle('hand-fold', fd); }
      tickLines();
      if (byCard) {
        const c = card.on ? card.crumble : 1;
        if (card.on) placeByCard();
        sayEl.style.opacity = (1 - sstep(c)).toFixed(3);
        if (!card.on) { byCard = false; say(null); sayEl.classList.remove('bycard'); sayEl.style.left = sayEl.style.top = sayEl.style.opacity = ''; byAt = ''; for (const l of lines) l.until = clock; }
      }
      if (word && clock > word.until) { wordEl.classList.add('out'); word = null; }
      // the ceremonies
      if (rite) {
        if (rite.st === 'wait' && clock >= rite.at) {
          rite.st = 'on'; rite.onAt = clock; riteEl.className = `rite on ${rite.kind}`; ritePrompt.className = ''; ritePrompt.textContent = '';
          riteText.className = 'ink'; riteText.style.setProperty('--ink-t', rite.kind === 'fell' ? '0.22s' : '0.32s'); riteText.textContent = rite.text;
          if (rite.kind === 'won') hush(rite.hold + 0.9);
        } else if (rite.st === 'on' && clock - rite.onAt > rite.hold) { rite.st = 'out'; rite.outAt = clock; riteEl.classList.add('out'); }
        else if (rite.st === 'out' && clock - rite.outAt > 0.95) { riteEl.className = 'rite'; rite = null; }
      }
      for (let i = perils.length - 1; i >= 0; i--) if (clock > perils[i].until) perils.splice(i, 1);
      if (perils.length || marks.dirty) { drawMarks(); marks.dirty = perils.length > 0; }
    },
    /** What the band and his lines yield to, asked each frame: a function giving world points (THREE.Vector3s, kept
     * by the caller; nulls skipped), e.g. his hands and head (main.js). */
    set keepClear(fn) { keepClear = typeof fn === 'function' ? fn : null; },
    /** A world point the band and his lines yield to for `s` seconds (a telegraph's start, an overhead wind-up). */
    clearFor(at, s = 0.6) { if (at) clearOf.push({ at: at.clone ? at.clone() : at, until: clock + Math.min(6, s) }); },
    get yielding() { return yielding; },
    get folding() { return folding; },
    /** The HUD out of the way for `s` seconds (at most 6): the same as feelBus.emit('hud:hush', { s, calm }). */
    hush(s = 1, calm = false) { hush(clamp(Number(s) || 0, 0, 6), calm); },
    clear() { say(null); card.stop(); cardWant = false; rite = null; riteEl.className = 'rite'; perils.length = 0; clearOf.length = 0; yieldUntil = wordUntil = foldUntil = -1; fellAt = -1; drain = 0; hushMin = 0; needCalm = false; },
  };
  // (the director's tier-3/4 ceremonies, and a posture break even without it: the HUD out of their way)
  feelBus.on('feel:fired', (e) => { if ((e?.tier ?? 0) >= 3) hush(1.0); });
  feelBus.on('break', () => hush(1.2));
  // (a boss's own cinematic moment, or anything else that wants the screen clear for a while, without importing this:
  // feelBus.emit('hud:hush', { s: 1.6 }); the HUD fades out in 200 ms and is back `s` seconds on (at most 6), or 600 ms
  // after the colour is back if `calm`. docs/UI-INTEGRATION.md)
  feelBus.on('hud:clear', (e) => { if (e?.at) one.clearFor(e.at, e.s ?? 0.6); });
  feelBus.on('hud:hush', (e) => hush(clamp(Number(e?.s ?? 1) || 0, 0, 6), Boolean(e?.calm)));
  addEventListener('keydown', (e) => { if (e.code === 'Enter' && ritePrompt.classList.contains('on') && retry) { ritePrompt.classList.remove('on'); retry(); } });
  return one;
}

// What is drawn over the picture while they play, of the staff: the spell hand, lower right (spellBar, below; ui/hand),
// and the medallions the book of spells is made of (medallion). Each medallion is a painting (public/ui/1.webp to
// 15.webp, made with an image model in the style of the cover); under each is a plain one drawn here, a dark disc with
// a gold rim and the spell's emblem in line work, which is what is seen where a painting is missing. The hand, and
// the ribbons at the foot of the book, show each spell otherwise: its glyph written by the book's pen on a wash of
// ink (GLYPHS, face), one family with the book's own hand.
import { KEYS, CODES } from './spells.js';
import { inkPath, wobble, rng } from './ink.js';

const NS = 'http://www.w3.org/2000/svg';
const P = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
const TAU = Math.PI * 2;

// The emblems, in a square of 24 with its middle at 0, 0. Each is a list of paths; `fill` ones are filled in.
const EMBLEMS = {
  dragon: [{ d: 'M-10 6L-9-6L-3-1L0-9L3-1L9-6L10 6L4 2L1 8L-2 4L-5 8M0-9L4-10L6-6L3-4' }],
  indra: [{ d: 'M3-11L-5 1H0L-3 11L6-2H1ZM-9 8L-5 4M7-7L10-10' }],
  // a flame, and the heart of it
  fire: [
    { d: 'M0.4 -9.6 C4.6 -5.8 7.4 -2.6 7.4 2 A7.4 7.4 0 0 1 -7.4 2 C-7.4 -0.6 -6 -2.6 -4.4 -4.4 C-3.6 -2.6 -2.6 -1.6 -1.6 -1.2 C-0.2 -3.6 0.8 -6.4 0.4 -9.6 Z' },
    { d: 'M0.3 9.2 C-2.4 9.2 -3.6 7 -2.8 4.8 C-2.2 3.2 -0.6 2.4 0 0.4 C1.8 2.2 3.4 4 3.2 6.2 C3 8 1.8 9.2 0.3 9.2 Z', fill: true },
  ],
  // a snow crystal: six arms, each forked
  frost: [{ d: Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU - Math.PI / 2; return `M0 0L${P(9.6, a)}M${P(5.6, a)}L${P(8.4, a - 0.36)}M${P(5.6, a)}L${P(8.4, a + 0.36)}M${P(2.8, a)}L${P(4.6, a - 0.5)}M${P(2.8, a)}L${P(4.6, a + 0.5)}`; }).join('') }],
  // three lines of moving air, two of them curling over
  wind: [{ d: 'M-9.4 -3.4 H2.6 A3.1 3.1 0 1 0 -0.5 -6.5 M-9.4 1 H6.2 A3.3 3.3 0 1 1 2.9 4.3 M-9.4 5.4 H-1.6' }],
  // a shoot with two leaves
  growth: [
    { d: 'M0 9.6 C0 5 0 2 0.4 -1.4' },
    { d: 'M0.2 3.4 C-5.4 3.6 -8.6 0.4 -8.8 -4.6 C-3.8 -4.8 -0.2 -1.6 0.2 3.4 Z' },
    { d: 'M0.4 -1.2 C0.4 -6.2 3.6 -9.4 8.8 -9.6 C8.8 -4.4 5.6 -1.2 0.4 -1.2 Z' },
  ],
  // a burst: eight rays, long and short by turns, round a bright middle
  explosion: [
    { d: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2; return `M${P(4.4, a)}L${P(k % 2 ? 7.4 : 10, a)}`; }).join('') },
    { d: 'M0 -2.4 A2.4 2.4 0 1 1 0 2.4 A2.4 2.4 0 1 1 0 -2.4 Z', fill: true },
  ],
  // a dark ball with a ring of light round it, tipped
  singularity: [
    { d: 'M-9.8 2.2 C-8.6 -1.6 -3.2 -4.6 2.6 -5.2 C7.4 -5.6 10.2 -4 9.8 -2.2', thin: true },
    { d: 'M0 -4.6 A4.6 4.6 0 1 1 0 4.6 A4.6 4.6 0 1 1 0 -4.6 Z', dark: true },
    { d: 'M9.8 -2.2 C8.6 1.6 3.2 4.6 -2.6 5.2 C-7.4 5.6 -10.2 4 -9.8 2.2' },
  ],
  // an hourglass, with the sand that has run
  time: [
    { d: 'M-6.4 -9 H6.4 M-6.4 9 H6.4 M-5 -9 C-5 -3.4 -1.2 -1.6 0 0 C1.2 -1.6 5 -3.4 5 -9 M-5 9 C-5 3.4 -1.2 1.6 0 0 C1.2 1.6 5 3.4 5 9' },
    { d: 'M-3.4 8 Q0 2.6 3.4 8 Z', fill: true },
  ],
  // the Shrine: a dome over the ground, and cuts across it
  shrine: [
    { d: 'M-9.4 5.4 H9.4 M-7.6 5.4 A7.6 7.6 0 0 1 7.6 5.4' },
    { d: 'M-5.6 -1.6 L5.8 2.2', thin: true },
    { d: 'M-4.4 3.6 L3.8 -5', thin: true },
  ],
  // a cut across the disc: the line drawn through it, and the two halves of it come apart along the line
  cleave: [
    { d: 'M-10.6 10.6 L10.6 -10.6', thin: true },
    { d: 'M-1.4 -1.4 L-7.6 4.8 A8.8 8.8 0 0 1 4.8 -7.6 Z' },
    { d: 'M1.4 1.4 L7.6 -4.8 A8.8 8.8 0 0 1 -4.8 7.6 Z' },
  ],
  // the Void Lance: Draw and Spurn made one, a ball of it thrown, and the clean trench it leaves behind it
  purple: [
    { d: 'M3.4 -9 A5.6 5.6 0 1 1 3.4 2.2 A5.6 5.6 0 1 1 3.4 -9 Z' },
    { d: 'M3.4 -5.6 A2.2 2.2 0 1 1 3.4 -1.2 A2.2 2.2 0 1 1 3.4 -5.6 Z', fill: true },
    { d: 'M7.4 0.6 L1.6 6.4 M-0.6 -7.4 L-6.4 -1.6 M-0.6 0.6 L-9.4 9.4' },
  ],
  // Nova Within: the barrier about you, open at four places where the magic is drawn in, and the star it makes in
  // the middle (once three orbits, which read as something else entirely)
  atomic: [
    { d: Array.from({ length: 4 }, (_, k) => { const a = (k / 4) * TAU - Math.PI / 4 + 0.36, b = a + TAU / 4 - 0.72; return `M${P(9.8, a)}A9.8 9.8 0 0 1 ${P(9.8, b)}`; }).join(''), thin: true },
    { d: Array.from({ length: 4 }, (_, k) => { const a = (k / 4) * TAU - Math.PI / 4; return `M${P(11, a)}L${P(7.2, a)}`; }).join('') },
    { d: 'M0 -6.4 Q0.9 -0.9 6.4 0 Q0.9 0.9 0 6.4 Q-0.9 0.9 -6.4 0 Q-0.9 -0.9 0 -6.4 Z', fill: true },
  ],
  // the Ashen King: a crown, broken off on the right, and an ember still in it
  king: [
    { d: 'M-8.8 6.6 H3.4 L5.2 4.2 L3.6 2.2 L6 -0.2 L4.4 -2.8 L2.8 0.6 L-0.6 -8 L-4.4 1 L-8.8 -3.4 Z' },
    { d: 'M-2.2 2.6 A1.5 1.5 0 1 1 -2.2 5.6 A1.5 1.5 0 1 1 -2.2 2.6 Z', fill: true },
  ],
  // the Colossus: a giant standing, his staff raised to come down
  colossus: [
    { d: 'M-1.6 -9.4 A2.2 2.2 0 1 1 -1.6 -5 A2.2 2.2 0 1 1 -1.6 -9.4 Z', fill: true },
    { d: 'M-6 9.6 L-4 -2.6 Q-1.6 -4.2 0.8 -2.6 L2.6 9.6 M-1.6 -3.6 L-1.6 9.6' },
    { d: 'M0.6 -2 L6.4 -6.2 M3.8 -10.2 L8.6 2.8', thin: true },
  ],
  // the eight-handled wheel: a hub, eight spokes, a ring through them, and a ball at the end of each
  mahoraga: [
    { d: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2; return `M${P(2.2, a)}L${P(7.6, a)}`; }).join(''), thin: true },
    { d: 'M0 -4.9 A4.9 4.9 0 1 1 0 4.9 A4.9 4.9 0 1 1 0 -4.9 Z', thin: true },
    { d: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2, [x, y] = [9 * Math.cos(a), 9 * Math.sin(a)]; return `M${(x - 1.55).toFixed(2)} ${y.toFixed(2)}A1.55 1.55 0 1 1 ${(x + 1.55).toFixed(2)} ${y.toFixed(2)}A1.55 1.55 0 1 1 ${(x - 1.55).toFixed(2)} ${y.toFixed(2)}Z`; }).join(''), fill: true },
    { d: 'M0 -2 A2 2 0 1 1 0 2 A2 2 0 1 1 0 -2 Z', fill: true },
  ],
  // a dark with a ring about it, and a blot across them
  domain: [
    { d: 'M0 -4.4 A4.4 4.4 0 1 1 0 4.4 A4.4 4.4 0 1 1 0 -4.4 Z', dark: true },
    { d: 'M0 -7.6 A7.6 7.6 0 1 1 0 7.6 A7.6 7.6 0 1 1 0 -7.6 Z M0 -4.4 A4.4 4.4 0 1 1 0 4.4 A4.4 4.4 0 1 1 0 -4.4 Z' },
    { d: 'M0 -10 A10 10 0 1 1 0 10 A10 10 0 1 1 0 -10 Z', thin: true },
    { d: 'M-7.2 6.2 A1.7 1.7 0 1 1 -4 6.8 A1.2 1.2 0 1 1 -2.6 5.4 A1 1 0 1 1 -3.6 3.8 Z', fill: true },
  ],
  // a funnel: bands of it, narrowing and leaning as they go down
  tornado: [{ d: 'M-9 -8 Q0 -5.4 9 -8 M-7 -4.2 Q0.4 -1.8 7.4 -4.4 M-4.6 -0.4 Q0.8 1.6 5.6 -0.6 M-2.4 3.4 Q1 5 4 3.2 M-0.4 7 Q1.2 8.2 2.6 7' }],
};

const el = (tag, at, to) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); to?.appendChild(e); return e; };

/**
 * One spell's medallion: the painted one over the one drawn here, and the key that calls it on a bead at its foot
 * (`key`: what the bead says, as `KEYS` has them; null, and there is no bead). `i`: its place among all the spells.
 * The spell bar is a row of them, and the book of spells (book.js) is made of the same ones.
 */
export function medallion(s, i, art = 'ui/', key = KEYS[i]) {
  const it = document.createElement('div');
  it.className = 'spell'; it.style.setProperty('--c', s.colour);
  const svg = el('svg', { viewBox: '-20 -20 40 40' }, null);
  el('circle', { r: 18.6, class: 'disc' }, svg);
  el('circle', { r: 18.6, class: 'rim' }, svg);
  el('circle', { r: 15.8, class: 'rim in' }, svg);
  // (a mark on the rim for each side of the spell's own circle, as it is drawn in the meadow)
  for (let k = 0; k < s.sides; k++) { const a = (k / s.sides) * TAU - Math.PI / 2; el('path', { d: `M${P(15.8, a)}L${P(18.6, a)}`, class: 'tick' }, svg); }
  el('circle', { r: 18.6, class: 'gathered', pathLength: 1, transform: 'rotate(-90)' }, svg);
  const g = el('g', { class: 'emblem', transform: 'scale(1.02)' }, svg);
  for (const p of EMBLEMS[s.key] ?? []) el('path', { d: p.d, class: p.fill ? 'full' : p.dark ? 'dark' : p.thin ? 'thin' : '' }, g);
  it.appendChild(svg);
  // The painted medallion, over what is drawn here. If its picture is not there, the drawn one stands in for it.
  // (every spell has one now: the Void Lance's, Nova Within's and Mahoraga's are drawn from the game's own renders,
  // tools/spell-medallions.py; the Colossus, unfinished, falls back to what is drawn here)
  {
  if (s.art !== false) {
    const img = document.createElement('img');
    img.alt = ''; img.draggable = false; img.decoding = 'async';
    img.addEventListener('load', () => it.classList.add('painted'));
    img.addEventListener('error', () => img.remove());
    img.src = `${art}${s.art ?? i + 1}.webp`;
    it.appendChild(img);
  }
  }
  // (and the face the hand shows, which only the foot of the book wears: the ribbons carry what is in the hand)
  const f = face(s, i * 31 + 5, true); it.appendChild(f); watch(f);
  const bead = document.createElement('i'); bead.textContent = key ?? ''; it.appendChild(bead);
  return it;
}

const PAPER = [237, 230, 214], INKC = [14, 16, 22];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// ---- (ui/hand) the glyphs: each spell as the Warden's pen writes it ----
// The same pen as the book's own letters (book.js, penned): a broad nib held aslant at 35 degrees, thick down the
// stave and thin along the nib, so every stroke goes thick to thin as it turns; it lands a little light, lifts away
// open (no round caps), wanders off its line by a hair, and is pressed harder in one place than another. A dot is a
// blot. Each shape is the painted plate's emblem (public/ui), drawn again in a few strokes, the way his margin
// sketches are. Drawn once for each size it is shown at, in white, offscreen, and copied in the one colour it is shown
// in (its own, lit, or dim paper): never an image encoded, so that nothing waits on one.
const f2 = (v) => v.toFixed(2);
const poly = (pts) => `M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}`;
// (a circle as a hand goes round one: from a0, so far round, a little more than once to close it)
const turn = (cx, cy, r, a0 = -2.3, sweep = TAU + 0.3, ry = r, tilt = 0, n = 44) => poly(Array.from({ length: n + 1 }, (_, k) => {
  const a = a0 + (sweep * k) / n, x = Math.cos(a) * r, y = Math.sin(a) * ry;
  return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
}));
const LINE = (r0, r1, a) => `M${P(r0, a)}L${P(r1, a)}`;
const GLYPHS = {
  // a flame in one stroke, up the left and down the right, open at its foot; its heart a blot
  fire: [
    { d: 'M-4.2 8.8 C-8.8 5.8 -8.4 0.2 -4.8 -3.8 C-4.3 -1.7 -3.3 -0.5 -2 0 C-2.9 -3.9 -0.7 -7.9 1.6 -10.4 C2.3 -6.9 5.7 -4.5 6.9 -0.7 C8.3 3.8 6.3 8.1 1.8 9.3' },
    { d: 'M0.6 8.1 C-1.8 8.1 -2.9 6 -2.1 4.2 C-1.5 2.8 -0.2 2.2 0.2 0.3 C1.9 2.2 3.1 3.8 2.9 5.6 C2.7 7.2 1.8 8.1 0.6 8.1 Z', fill: true },
  ],
  // six arms from the middle outward, each with a fork near its end
  frost: Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU - Math.PI / 2; return [{ d: LINE(1.4, 10, a) }, { d: `M${P(8.6, a - 0.46)}L${P(6, a)}L${P(8.6, a + 0.46)}`, w: 0.8 }]; }).flat(),
  // three lines of moving air, two curling over at their ends
  wind: [
    { d: 'M-9.8 -3 C-5 -3.8 0 -2.8 3 -3.6 C5.8 -4.4 5.6 -7.9 2.8 -7.9 C1.1 -7.9 0.5 -6.3 1.4 -5.3' },
    { d: 'M-9.4 1.4 C-4 0.6 2 1.8 6 0.8 C8.8 0.2 9.6 3.8 7.2 4.9 C5.5 5.6 4.2 4.3 4.9 3.3' },
    { d: 'M-7.8 6 C-5 5.4 -2.5 6.2 0 5.6', w: 0.85 },
  ],
  // a shoot: the stem drawn up, a leaf either side, each in one loop of the pen, a vein in the larger
  growth: [
    { d: 'M0.6 10 C-0.4 5.8 0.2 1.6 1.2 -1.8' },
    { d: 'M0.3 3.8 C-3.9 3.9 -8.1 1.2 -8.9 -4.6 C-4 -4.6 -0.7 -1.2 0.3 3.8' },
    { d: 'M-0.2 3 C-2.8 1.2 -4.9 -0.8 -6.6 -2.8', w: 0.6 },
    { d: 'M1.1 -1.6 C1.5 -6.8 4.7 -9.8 9.1 -10 C8.7 -5.1 5.7 -1.9 1.1 -1.6' },
  ],
  // a burst: eight rays thrown outward, long and short by turns, from a blot
  explosion: [
    ...Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2 + (k % 3 - 1) * 0.04; return { d: LINE(4.8, k % 2 ? 8 : 10.6, a), w: k % 2 ? 0.85 : 1.05 }; }),
    { dot: [0, 0, 3.1] },
  ],
  // a dark world, its ring tipped across it: behind it the ring is thin, in front of it the pen presses
  singularity: [
    { d: turn(0, 0, 4.8, -2.6, TAU + 0.2), w: 0.95 },
    { d: 'M-9.9 2 C-9.6 0 -7.6 -1.8 -5.2 -2.9', w: 0.55 },
    { d: 'M4.9 -5 C7.8 -5.4 10.3 -4.2 9.9 -2.2', w: 0.55 },
    { d: 'M9.9 -2.2 C8.6 1.7 3.2 4.7 -2.6 5.3 C-7.5 5.7 -10.3 4 -9.9 2', w: 1.1 },
    { d: 'M1.6 -2.6 C3 -1.6 3.4 0 3 1.4', w: 0.5 },
  ],
  // a whirlwind in one scribble, back and forth and narrowing, to its tail on the ground
  tornado: [{ d: 'M-9.6 -8.4 C-3 -6.2 4 -6.6 9.6 -8.6 C4 -4.9 -3.4 -5.1 -7.4 -4.6 C-2.4 -2.1 3 -2.7 7.2 -4.3 C3.6 -1.2 -1.4 -1.2 -4.5 -0.6 C-1.2 1 2.2 0.6 4.9 -0.4 C2.6 2.1 0 2.7 -1.6 3.1 C0 4.1 1.8 3.9 3.1 3.3 C2 5.1 0.8 6.6 1.8 9.4' }],
  // The World: an hourglass, its sides drawn in toward the waist, the sand that has run, and a grain falling
  time: [
    { d: 'M-7 -9.2 C-2.2 -9.7 2.6 -8.8 7 -9.3' },
    { d: 'M-7 9.3 C-2.4 8.8 2.4 9.6 7 9.1' },
    { d: 'M-5.2 -8.6 C-5 -3.6 -1.1 -2 -0.7 0 C-1.1 2 -5 3.6 -5.2 8.6', w: 0.9 },
    { d: 'M5.2 -8.6 C5 -3.6 1.1 -2 0.7 0 C1.1 2 5 3.6 5.2 8.6', w: 0.9 },
    { d: 'M-3.7 8.5 C-2.2 5.4 -0.8 4 0 3.8 C0.8 4 2.2 5.4 3.7 8.5 Z', fill: true },
    { d: 'M0 0.8 L0 3.4', w: 0.5 },
  ],
  // the Shrine: the ground, a dome drawn over it in one stroke, and the cuts through it
  shrine: [
    { d: 'M-10 5.6 C-3.2 5.1 3 5.9 10 5.3' },
    { d: 'M-7.8 5.2 C-7.9 -4.8 7.7 -5.2 7.7 5.1' },
    { d: 'M-6.8 -2.4 L7.2 2.4', w: 0.7 },
    { d: 'M-5.2 4.4 L4.6 -6.6', w: 0.7 },
  ],
  // the Cleave: one long cut, and the two halves of the disc it went through pulled apart along it
  cleave: [
    { d: 'M-9.4 9.2 C-3.6 3.6 3.2 -3.2 9.4 -9.4', w: 1.15 },
    { d: turn(-1.3, -1.3, 7.6, Math.PI * 0.78, Math.PI * 0.94, 7.6, 0, 26), w: 0.9 },
    { d: turn(1.3, 1.3, 7.6, -Math.PI * 0.22, Math.PI * 0.94, 7.6, 0, 26), w: 0.9 },
  ],
  // the Void Lance: a ball thrown, its heart a blot, and the trench it leaves behind it
  purple: [
    { d: turn(3.4, -3.4, 5.4, -2.4, TAU + 0.25) },
    { dot: [3.4, -3.4, 1.9] },
    { d: 'M-0.6 1.4 L-8.8 9.2' },
    { d: 'M-2.4 -2.6 L-8.6 3', w: 0.6 },
    { d: 'M1.6 2.8 L-4 8.6', w: 0.6 },
  ],
  // Nova Within: a four-pointed star at the heart, and the barrier round it open at four places
  atomic: [
    { d: 'M0 -7.2 Q0.9 -0.9 7.2 0 Q0.9 0.9 0 7.2 Q-0.9 0.9 -7.2 0 Q-0.9 -0.9 0 -7.2 Z', fill: true },
    ...Array.from({ length: 4 }, (_, k) => { const a = (k / 4) * TAU - Math.PI / 4 + 0.34; return { d: turn(0, 0, 10, a, TAU / 4 - 0.68, 10, 0, 14), w: 0.75 }; }),
  ],
  // the Ashen King: a crown in one zigzag, broken off on the right where it cracked, and an ember still in it
  king: [
    { d: 'M-9 6.6 C-4.4 6.2 -0.4 6.9 3.4 6.4' },
    { d: 'M-8.6 6 L-9.2 -3.8 L-4.6 1.2 L-0.6 -8.8 L3 0.4 L5 -2.6', w: 0.95 },
    { d: 'M5 -2.6 L6.4 0 L4 2.2 L5.6 4.4 L3.6 6.4', w: 0.6 },
    { dot: [-2.4, 3.8, 1.6] },
  ],
  // the Colossus: a giant standing, his staff raised to come down
  colossus: [
    { dot: [-1.6, -7.6, 2.1] },
    { d: 'M-6.2 9.8 L-4 -2.6 C-2.4 -4.2 -0.6 -4.2 0.9 -2.6 L2.8 9.8' },
    { d: 'M-1.6 -3.4 L-1.4 9.8', w: 0.6 },
    { d: 'M0.6 -2 L6.4 -6.4', w: 0.8 },
    { d: 'M3.6 -10.6 L8.8 3', w: 0.9 },
  ],
  // the eight-handled wheel, as a helm is drawn: a hub, a ring pressed hard, eight handles out through it each with
  // a knob, and inside the ring the spokes (drawn only where there is room for them: at the 4.6u of the set out on a
  // small screen they would fill the ring, and the wheel would read as a burst; ui/slice/CRITIQUE-UI-3.md 8)
  mahoraga: [
    { dot: [0, 0, 1.9] },
    ...Array.from({ length: 8 }, (_, k) => ({ d: LINE(2.8, 5.4, (k / 8) * TAU - Math.PI / 2), w: 0.6, big: true })),
    { d: turn(0, 0, 6, -2, TAU + 0.25), w: 1.05 },
    ...Array.from({ length: 8 }, (_, k) => ({ d: LINE(6.6, 8.4, (k / 8) * TAU - Math.PI / 2), w: 0.8 })),
    ...Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2; return { dot: [9.4 * Math.cos(a), 9.4 * Math.sin(a), 1.4] }; }),
  ],
  // Unlimited Void: a spiral wound in without end, to a blot at its heart
  domain: [
    { d: poly(Array.from({ length: 121 }, (_, k) => { const t = k / 120, a = -2.4 + t * 2.6 * TAU, r = 10 - 8.4 * Math.pow(t, 0.85); return [Math.cos(a) * r, Math.sin(a) * r * 0.94]; })) },
    { dot: [0.2, -0.3, 1.5] },
  ],
};

// (a path is read for its points once, on a path element no one sees)
let probe = null;
const strokes = new Map();
function strokesOf(key) {
  if (strokes.has(key)) return strokes.get(key);
  if (!probe) { const svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute;width:0;height:0;overflow:hidden' }, document.body); probe = el('path', {}, svg); }
  const out = [];
  for (const it of GLYPHS[key] ?? []) {
    if (it.dot) { out.push({ dot: it.dot, big: it.big }); continue; }
    for (const d of it.d.split(/(?=M)/)) {
      probe.setAttribute('d', d);
      const L = probe.getTotalLength(), n = Math.max(4, Math.ceil(L / 0.6)), pts = [];
      for (let k = 0; k <= n; k++) { const p = probe.getPointAtLength((L * k) / n); pts.push([p.x, p.y]); }
      out.push({ pts, w: it.w ?? 1, fill: Boolean(it.fill), big: it.big });
    }
  }
  strokes.set(key, out);
  return out;
}
const hash = (s) => { let h = 2166136261; for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619); return h >>> 0; };
// the nib: its edge held at 35 degrees, up and to the right, as the book's letters have it
const NIBX = Math.cos(0.61), NIBY = -Math.sin(0.61);

/** One stroke of the broad nib along `P` (px): `B` its breadth, `hair` the line its edge leaves. */
function nibStroke(g, P, B, hair, seed) {
  const n = P.length; if (n < 2) return;
  const D = [0];
  for (let k = 1; k < n; k++) D[k] = D[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
  const L = D[n - 1]; if (L < 0.4) return;
  const wob = wobble(seed, 1 / Math.max(3, B * 3)), ent = Math.min(L * 0.3, B * 1.3), ext = Math.min(L * 0.4, B * 2.6);
  // (it lands a little light, swells, and lifts away open: no cap, the line thins out to nothing much)
  const press = (d) => { const a = Math.min(1, d / ent), b = Math.max(0, Math.min(1, (L - d) / ext)); return (0.55 + 0.45 * a * a * (3 - 2 * a)) * (0.2 + 0.8 * Math.sqrt(b)); };
  const h = D.map((d) => 0.5 * B * press(d) * (1 + 0.18 * wob(d)));
  // (the nib's print from each point to the next, every one wound the same way, so that one fill is their union)
  g.beginPath();
  for (let k = 0; k < n - 1; k++) {
    const [x0, y0] = P[k], [x1, y1] = P[k + 1], len = D[k + 1] - D[k] || 1, tx = ((x1 - x0) / len) * 0.45, ty = ((y1 - y0) / len) * 0.45;
    const ax = x0 - tx, ay = y0 - ty, bx = x1 + tx, by = y1 + ty;
    const q = [[ax + NIBX * h[k], ay + NIBY * h[k]], [bx + NIBX * h[k + 1], by + NIBY * h[k + 1]], [bx - NIBX * h[k + 1], by - NIBY * h[k + 1]], [ax - NIBX * h[k], ay - NIBY * h[k]]];
    if ((bx - ax) * NIBY - (by - ay) * NIBX > 0) q.reverse();
    g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.lineTo(q[2][0], q[2][1]); g.lineTo(q[3][0], q[3][1]); g.closePath();
  }
  g.fill('nonzero');
  // (the hairline: where the stroke runs along the nib's edge, this is all there is of it)
  g.lineWidth = hair; g.lineCap = 'butt'; g.lineJoin = 'round';
  const a0 = Math.min(n - 1, Math.round(n * 0.02)), a1 = Math.max(a0 + 1, n - 1 - Math.round(n * 0.04));
  g.beginPath(); for (let k = a0; k <= a1; k++) { if (k === a0) g.moveTo(P[k][0], P[k][1]); else g.lineTo(P[k][0], P[k][1]); }
  g.stroke();
}
/** A blot: a pressed dot of ink, never quite round. */
function blot(g, x, y, r, seed) {
  const R = rng(seed), k = 9, pts = Array.from({ length: k }, (_, j) => { const a = (j / k) * TAU + R() * 0.3, rr = r * (0.86 + 0.26 * R()); return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  g.beginPath();
  for (let j = 0; j <= k; j++) { const p = pts[j % k], q = pts[(j + 1) % k], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!j) g.moveTo(mx, my); else g.quadraticCurveTo(p[0], p[1], mx, my); }
  g.closePath(); g.fill();
}

const HAIR = 1.6;
/** The glyph for `key` at `css` px across (the disc's size), in white on clear, on `g` (scaled to css px already). */
function drawGlyph(g, key, css) {
  const unit = css * 0.0295, c = css / 2, seed0 = hash(key);
  // (the nib's breadth: about 2.2 px at an 8u medallion on a 720p screen, a little heavier, for its size, when small;
  // and no line it leaves, even along the nib's edge, under 1.6 px, at any size: ui/slice/CRITIQUE-UI-3.md 8)
  const B = Math.max(1.5, 2.7 * Math.pow(css / 57.6, 0.72)), hair = Math.max(HAIR, B * 0.3);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  strokesOf(key).forEach((s, j) => {
    const seed = seed0 + j * 977;
    // (a stroke marked `big` is left out under 44 px, where it would only thicken the rest)
    if (s.big && css < 44) return;
    if (s.dot) { blot(g, c + s.dot[0] * unit, c + s.dot[1] * unit, Math.max(1.1, s.dot[2] * unit), seed); return; }
    // (the pen wanders off its line by a hair, the same way each time)
    const wan = wobble(seed + 11, 1 / 3.2), P = s.pts.map(([x, y], k, A) => {
      const p = A[Math.max(0, k - 1)], q = A[Math.min(A.length - 1, k + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, o = 0.16 * wan(k * 0.2);
      return [c + (x - (dy / l) * o) * unit, c + (y + (dx / l) * o) * unit];
    });
    if (s.fill) { g.beginPath(); P.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); nibStroke(g, P, B * 0.55, hair, seed); return; }
    nibStroke(g, P, Math.max(HAIR, B * s.w), Math.max(HAIR, hair * Math.min(1, s.w + 0.2)), seed);
  });
}

/** The disc a glyph is written on: a wash of ink, never quite round, the ink pooled a little darker at its edge. */
function drawDisc(g, css, seed, tint = null) {
  const c = css / 2, r = css / 2 - 0.8, n = 96, wb = wobble(seed, 1 / (r * 0.55)), wb2 = wobble(seed + 5, 1 / (r * 0.18));
  const tilt = (seed % 5) * 0.6, pts = Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU, rr = r * (1 - 0.03 - 0.022 * wb(a * r) - 0.006 * wb2(a * r) + 0.014 * Math.cos(2 * (a - tilt))); return [c + Math.cos(a) * rr, c + Math.sin(a) * rr]; });
  const path = () => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const gr = g.createRadialGradient(c - r * 0.08, c - r * 0.12, 0, c, c, r);
  // (in the hand, the wash takes a breath of the spell's own colour at its heart, so each reads as its own at a glance)
  const ink = (k) => (tint ? INKC.map((v, j) => Math.round(v + (tint[j] - v) * k)) : INKC);
  gr.addColorStop(0, rgba(ink(0.26), 0.9)); gr.addColorStop(0.7, rgba(ink(0.13), 0.86)); gr.addColorStop(1, rgba(INKC, 0.8));
  path(); g.fillStyle = gr; g.fill();
  // (where the wash dried, its edge: a little more ink, uneven)
  g.save(); path(); g.clip();
  g.lineWidth = Math.max(1, css * 0.045); g.strokeStyle = rgba(INKC, 0.5); path(); g.stroke();
  g.restore();
}

const dprNow = () => Math.min(2, devicePixelRatio || 1);
const sheets = new Map();
/** An image drawn once for each thing and size, offscreen, in white or in ink: what is shown is copied from it. */
function made(id, css, draw) {
  const px = Math.max(8, Math.round(css * dprNow())), k = `${id}|${px}`;
  let cv = sheets.get(k);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = px;
  const g = cv.getContext('2d'); g.setTransform(px / css, 0, 0, px / css, 0, 0);
  draw(g);
  sheets.set(k, cv);
  return cv;
}
/** `src` copied onto the canvas `cv` shown, in `tint` if it is given (the image's own colour, otherwise). */
function put(cv, src, tint = null) {
  if (cv.width !== src.width) cv.width = cv.height = src.width;
  const g = cv.getContext('2d');
  g.globalCompositeOperation = 'copy'; g.drawImage(src, 0, 0);
  if (tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = tint; g.fillRect(0, 0, cv.width, cv.height); }
  g.globalCompositeOperation = 'source-over';
}
// (the glyph's colour in hand and ready: the spell's own, drawn toward paper; dim paper otherwise)
const mixHex = (hex, to, k) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; return `rgb(${c.map((v, j) => Math.round(v * k + to[j] * (1 - k))).join(',')})`; };
const DIM = '#b9b2a3', TEALS = '#4ec4ba';
// (a spell's colour as the hand shows it: its own hue (spells.js `colour`, the colour its light and medallion have),
// at least half saturated and between 56% and 80% light, so that the near-white ones (Wind, Cleave, Mahoraga) still
// say what they are, and none is lost on the dark wash or on sunlit grass)
function vividOf(hex) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
  let h = 0, l = (hi + lo) / 2, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (d) h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  sat = Math.max(sat, 0.5); l = Math.min(0.8, Math.max(0.56, l));
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [a, bb, cc] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return [a, bb, cc].map((v) => Math.round((v + m) * 255));
}
const rgbOf = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const toward = (c, to, k) => c.map((v, j) => Math.round(v * k + to[j] * (1 - k)));

// ---- (ui/hand) the ring: a pen stroke of the ink kit (src/ink.js), never a circle ----
// (where the pen sets down: a breath before twelve, so that the closing stroke runs past it and overlaps)
const RING0 = -Math.PI / 2 - 0.06, RING_FULL = TAU + 0.2;
/** The points of a ring drawn by hand about (cx, cy), radius `r`, from RING0 so far round (0 to 1): off round a little, and not the same twice. */
function ringPts(cx, cy, r, p, seed) {
  const a1 = RING0 + p * RING_FULL, n = Math.max(6, Math.ceil(((a1 - RING0) * r) / 1.2)), wb = wobble(seed * 3 + 1, 1 / Math.max(6, r * 0.8)), tilt = (seed % 7) * 0.4;
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = RING0 + ((a1 - RING0) * k) / n, rr = r * (1 + 0.016 * wb(a * r) + 0.01 * Math.cos(2 * (a - tilt))) + 0.0025 * r * (a - RING0);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
}
/** The ring, on `g`, a canvas `size` px across: drawn from twelve clockwise as far as `p`, `w` px wide, in `col`; under it the same line in ink, wider, so it is seen on snow. */
function inkRing(g, size, r, p, w, col, alpha, seed) {
  g.clearRect(0, 0, size, size);
  if (p <= 0.002) return;
  const pts = ringPts(size / 2, size / 2, r, Math.min(1, p), seed), o = { w, taper: Math.max(5, w * 4), nib: w * 0.5, jitter: w * 0.16, seed };
  g.fillStyle = rgba(INKC, 0.42 * alpha); inkPath(g, pts, { ...o, w: w + 2.2, nib: o.nib + 0.5 });
  g.fillStyle = rgba(col, alpha); inkPath(g, pts, o);
}

/**
 * A spell's face, as the hand shows it and the foot of the book: the disc, and its glyph twice, dim and lit (CSS
 * shows the one it is); and, for the book's foot (`ringed`), where no pen goes round it, its ring in paper and in teal.
 */
function face(s, seed, ringed = false, hued = false) {
  const f = document.createElement('div');
  f.className = 'face';
  const cv = (cls) => { const c = document.createElement('canvas'); c.className = cls; f.appendChild(c); return c; };
  // (`hued`, the hand's: every face in its own colour, the one in hand at full, the rest drawn a little toward paper;
  // the book's foot keeps the one family, dim paper until it is in hand)
  const v = vividOf(s.colour ?? '#ede6d6');
  const m = { key: s.key, seed, css: 0, rgb: v, tint: hued ? v : null, lit: hued ? rgbOf(v) : mixHex(s.colour ?? '#ede6d6', PAPER, 0.62), quiet: hued ? rgbOf(toward(v, PAPER, 0.74)) : DIM, disc: cv('ground'), dim: cv('glyph dim'), on: cv('glyph lit') };
  if (ringed) { m.rp = cv('ring paper'); m.rt = cv('ring teal'); }
  f._sm = m;
  return f;
}
/** The face drawn for its size (css px). */
function dress(f, css) {
  const m = f._sm; if (!m || css < 4 || Math.abs(css - m.css) < 0.5) return;
  m.css = css;
  put(m.disc, made(`disc${m.seed}${m.tint ? 'h' : ''}`, css, (g) => drawDisc(g, css, m.seed, m.tint)));
  const w = made(`glyph-${m.key}`, css, (g) => drawGlyph(g, m.key, css));
  put(m.dim, w, m.quiet); put(m.on, w, m.lit);
  if (m.rp) {
    // (the ring sits just outside the disc: its image is a little larger than the face)
    const big = css * 1.24, r = made(`ring${m.seed}`, big, (g) => { g.fillStyle = '#fff'; inkPath(g, ringPts(big / 2, big / 2, css / 2 + Math.max(1, css * 0.025), 1, m.seed), { w: Math.max(1.1, css * 0.022), taper: 5, nib: 0.7, jitter: 0.2, seed: m.seed }); });
    put(m.rp, r, DIM); put(m.rt, r, TEALS);
  }
}
/** The face made ready, unseen, at a size it may be given next (the hand: held and not). */
function warm(f, css) { const m = f._sm; if (!m || css < 4) return; made(`disc${m.seed}${m.tint ? 'h' : ''}`, css, (g) => drawDisc(g, css, m.seed, m.tint)); made(`glyph-${m.key}`, css, (g) => drawGlyph(g, m.key, css)); }
// (the faces in the book are drawn when they are given a size: those not shown have none, and are not drawn)
let sized = null;
function watch(f) {
  if (typeof ResizeObserver !== 'function') return;
  sized ??= new ResizeObserver((all) => { for (const e of all) dress(e.target, e.contentRect.width); });
  sized.observe(f);
}


// ---- (ui/hand) the spell hand: what of the staff is shown over the picture while they play ----
// Lower right (ui/UI-LANGUAGE.md, section 4; ui/playtest 2026-12-04, the owner's redesign): the spell in hand, large
// (10.8u), the one focal point, its name just under it; and about it, while they are changing spell, the spells on
// keys, 1 to 9, round it like a clock (1 at the top, on clockwise), evenly, with room between them and between them
// and it, each in a place of its own that does not move. Outside the ring, by 4 and 5, a quiet "+N": how many spells
// have no key (they are taken up in the book, Tab; the wheel goes round the keys alone). One in hand with no key is
// shown large in the middle, and nothing on the ring is lit. The whole of it keeps to the corner, clear of the staff
// as it is held in the near view.
// The one in hand is marked on the ring by its rim, bright in its colour, and by its size, a fifth larger; changing
// spell, the one changed to grows to that and the one before eases back (a CSS transition on transform alone, 140 ms,
// eased out, taken up from wherever it is by a quicker press), and the middle shows the new one in the same frame.
// Nothing slides, sweeps or turns. At rest the whole ring stays where it is, dimmed (its faces at 50%, its beads at
// 70%, its name with it), and the middle at full; a change of spell, a key of one or the wheel bring it up to full in
// 120 ms, and 1.5 s after the last it dims again over 400 ms. The fold (his body or a hand under it) hides the ring.
// Readiness is a pen stroke (the ink kit, src/ink.js) drawn round the spell in hand from twelve, clockwise, as the
// staff recovers, landing with a taper and closing a little past where it began, in paper; ready, the ring is the
// spell's own colour; a charge held thickens the line. It greys with the world in stopped time.
// Every spell is one family: its glyph written by the book's pen (GLYPHS above) on a wash of ink; in the hand each is
// in its own colour (vividOf), the one in hand at full and the rest drawn a little toward paper; each on the ring has
// one even rim (index.html), in its colour.
// (in u; and the least each may be, in px, so that the smallest still reads on a small screen)
const HELD = 10.8, NEAR = 5.5, MIN = { held: 76, near: 40 };
// (the one in hand, out on the ring: a fifth larger than the rest, and grown to that in 140 ms)
const ON = 1.2;
// (room on the ring, in ring faces (d) and the middle's (D): between the centres of two neighbours 1.5d, which leaves
// 0.4d between one grown and the next; from the middle's centre to the ring's at least D/2 + 1.15d, which leaves more
// than half a ring face between the middle and the ring, the grown one too)
const PITCH = 1.5, INSIDE = 1.15;
// (the most of the screen's height the whole of it may take, its name under it too: past that, all of it is smaller)
const TALLEST = 0.42;
// (the margin it keeps from the screen's right edge and from its foot alike, in u: 43px at 1080p)
const CORNER = 4;
// (where the "+N" is: outside the ring, between 4 and 5, in degrees clockwise from the top)
const MORE_AT = 140;

/** A face made for another spell: its colours, and drawn again at its size when next dressed. */
function reface(f, s, seed) {
  const m = f._sm, v = vividOf(s.colour ?? '#ede6d6');
  m.key = s.key; m.seed = seed; m.css = 0; m.rgb = v; m.tint = v; m.lit = rgbOf(v); m.quiet = rgbOf(toward(v, PAPER, 0.74));
}

/**
 * The hand, in `box` (#spells): the spells on keys (`bar`: which of `spells`, by key) on the ring, and any spell at all
 * in hand. Gives back
 * `select(i)`, `charge(v)` (how far the spell in hand is gathered, 0 to 1), `set(bar)` when the keys change,
 * `rename(text)` and `tip(text)` (what the spell in hand is called for now, and a short line under it), and
 * `update(wait, fight, grey)` once a frame: how long until the staff casts again (s), whether something in the
 * meadow is against them, and how grey the world is (0 to 1).
 */
export function spellBar(box, spells, bar = spells.slice(0, KEYS.length).map((_, i) => i), ART = 'ui/') {
  const none = { select() {}, charge() {}, set() {}, rename() {}, tip() {}, update() {} };
  if (!box) return none;
  box.innerHTML = '';
  box.classList.add('hand');
  // (the name, over a band of ink feathered out to either side: the one wash the HUD has, ui/UI-LANGUAGE.md 2)
  const label = document.createElement('div'); label.className = 'label'; box.appendChild(label);
  const name = document.createElement('div'); name.className = 'name'; label.appendChild(name);
  const tipEl = document.createElement('div'); tipEl.className = 'tip'; label.appendChild(tipEl);
  // (how many have no key: outside the ring, by 4 and 5)
  const more = document.createElement('div'); more.className = 'more'; box.appendChild(more);
  // (a name arrives as ink: wiped on from the left, quickly, never slid or faded in)
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inkIn = (e) => { if (!still) e.animate?.([{ maskPosition: '100% 0' }, { maskPosition: '0% 0' }], { duration: 160, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
  let fan = [], keys = [], now = -1, gathered = 0, u = 0, w0 = 0, h0 = 0, dHeld = 0, dNear = 0;
  // (the ring: drawn again only when what it shows has changed)
  const ring = { p: 1, of: 0, dp: -1, dw: -1, dsize: -1 };
  const show = { switched: -1e9, busy: -1e9, said: -1e9, fight: false, grey: -1, bits: -1, top: -1 };

  // One face with its ring canvas and its bead: 'fan' (a key's place on the ring) or 'held' (the one in hand, dressed
  // again for each spell taken up).
  // (each face shows the spell's painted medallion (public/ui; the owner's choice, ui/playtest 2026-12-04) over the
  // glyph drawn here, which stands in only where a picture will not load: the middle the whole medallion, its ring and
  // all; the ring's faces only the painting inside it, in a thin gold rim of their own (index.html), since at 5u the
  // whole ring would leave little of the painting and make them all alike. All of them loaded and decoded at once, so
  // that a change of spell only shows one already there.)
  const artOf = (i) => spells[i]?.art === false ? null : `${ART}${spells[i]?.art ?? i + 1}.webp`;
  for (let i = 0; i < spells.length; i++) { const src = artOf(i); if (!src) continue; const im = new Image(); im.decoding = 'async'; im.src = src; im.decode?.().catch(() => {}); }
  const paint = (it, f, i) => {
    let img = f.querySelector('img.art');
    const src = artOf(i);
    if (!src) { img?.remove(); it.classList.remove('painted'); return; }
    if (!img) {
      img = document.createElement('img'); img.className = 'art'; img.alt = ''; img.draggable = false;
      img.addEventListener('load', () => it.classList.add('painted'));
      img.addEventListener('error', () => it.classList.remove('painted'));
      f.appendChild(img);
    }
    if (img.getAttribute('src') !== src) img.src = src;
  };
  const make = (i, kind, bead = '') => {
    const it = document.createElement('div'); it.className = `slot ${kind}`;
    const f = face(spells[i], i * 31 + 5, false, true); it.appendChild(f); paint(it, f, i);
    const ink = document.createElement('canvas'); ink.className = 'ink'; it.appendChild(ink);
    const key = document.createElement('i'); key.textContent = bead; it.appendChild(key);
    box.insertBefore(it, label);
    return { i, it, f, ink, key, g: ink.getContext('2d'), px: 0, size: 0, seed: i * 31 + 5, rgb: f._sm.rgb, col: rgbOf(f._sm.rgb), bead, anim: null };
  };
  const hand = make(0, 'held');
  hand.i = -1;
  const lay = (to) => {
    keys = [...to];
    to.forEach((i, slot) => {
      const bead = KEYS[slot] ?? '';
      if (fan[slot]?.i === i && fan[slot].bead === bead) return;
      const m = make(i, 'fan', bead);
      if (fan[slot]) fan[slot].it.replaceWith(m.it);
      fan[slot] = m;
    });
    while (fan.length > to.length) fan.pop().it.remove();
    const n = spells.length - to.length;
    more.textContent = n > 0 ? `+${n}` : '';
    place(true);
    mark();
  };
  // (every spell's face made ready, unseen, at the size the middle shows it, one an idle moment, so that the first
  // change to any of them draws nothing new in its frame)
  let warmed = '';
  const warmAll = () => {
    const key = `${Math.round(dHeld)}`; if (warmed === key) return; warmed = key;
    let i = 0;
    const one = () => { if (warmed !== key || i >= spells.length) return; const s = spells[i], seed = i * 31 + 5, v = vividOf(s.colour ?? '#ede6d6'); made(`disc${seed}h`, dHeld, (g) => drawDisc(g, dHeld, seed, v)); made(`glyph-${s.key}`, dHeld, (g) => drawGlyph(g, s.key, dHeld)); i++; later(one); };
    later(one);
  };
  const later = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 30));
  // Where each is: worked out when the window's size or the keys change, never at a change of spell. The ring as
  // small as its room allows (PITCH, INSIDE), and the whole of it (the ring with a face grown and the beads, the "+N",
  // the line of the name) in the bottom-right corner of the screen, as far from its right edge as from its foot
  // (CORNER, in u), at any shape of screen; nothing in it moves when the name or the grown face changes, its room is
  // kept for it. In the corner, the staff, held low on the right in the near view, stays clear of it. A layout is
  // shown in one frame (`snap`), its fades given back after.
  let snap = 0, top = { rest: 0, out: 0 };
  const place = (redraw = false) => {
    if (innerWidth !== w0 || innerHeight !== h0) { w0 = innerWidth; h0 = innerHeight; redraw = true; }
    if (!redraw) return;
    // (its size is of a centred 16:9 frame, so that a wide screen does not make it larger; its place is the corner)
    const fw = Math.min(w0, h0 * 16 / 9);
    const n = Math.max(1, fan.length), step = (2 * Math.PI) / n;
    // (all of it in u, and once more smaller if it would be taller than TALLEST of the screen: the same proportions)
    let dH = 0, dN = 0, bead = 0, R = 0, right = 0, down = 0, up = 0, low = 0, line = 0;
    const size = (uu) => {
      u = uu; dH = Math.max(HELD * u, MIN.held); dN = Math.max(NEAR * u, MIN.near); bead = Math.max(2.6 * u, 19);
      R = Math.max(n > 1 ? (PITCH * dN) / (2 * Math.sin(step / 2)) : 0, dH / 2 + dN * INSIDE);
      // (how far it reaches each way from the middle of the one in hand, exactly: a face grown (ON), and its bead on its
      // rim, outward, grown with it; `c`, the way out of the ring's centre toward that side)
      const reach = (c) => R * c + Math.max((dN * ON) / 2, ((dN * ON) / 2) * c + (bead * ON) / 2);
      right = 0; low = 0; up = 0;
      for (let k = 0; k < n; k++) { const a = Math.PI / 2 - k * step; right = Math.max(right, reach(Math.cos(a))); low = Math.max(low, reach(-Math.sin(a))); up = Math.max(up, reach(Math.sin(a))); }
      // (and under the ring, its name: its line, a little off the lowest faces; and the "+N" outside the ring)
      const mf = Math.max(1.7 * u, 13);
      line = mf * 1.15; down = low + Math.max(4, u * 0.5) + line;
      const a = (MORE_AT * Math.PI) / 180, r = R + dN * 0.95 + bead * 0.3, mw = (more.textContent.length || 1) * mf * 0.36;
      right = Math.max(right, r * Math.sin(a) + mw); down = Math.max(down, -r * Math.cos(a) + mf * 0.5);
    };
    size(Math.min(h0 * 0.01, fw * 0.0061));
    if (up + down > h0 * TALLEST) size((u * h0 * TALLEST) / (up + down));
    box.style.setProperty('--u', `${u}px`);
    dHeld = dH; dNear = dN;
    const edge = Math.max(16, CORNER * u), xr = w0 - edge, yb = h0 - edge, hx = xr - right, hy = yb - down, out = up;
    const lay1 = (m, x, y, size, kx = 0.707, ky = 0.707) => {
      m.it.style.cssText = `left:${(x - size / 2).toFixed(1)}px;top:${(y - size / 2).toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--kx:${kx.toFixed(3)};--ky:${ky.toFixed(3)};--c:${m.col};transition-property:opacity`;
    };
    lay1(hand, hx, hy, dH);
    fan.forEach((m, slot) => {
      const a = Math.PI / 2 - slot * step;
      const x = hx + R * Math.cos(a), y = hy - R * Math.sin(a);
      lay1(m, x, y, dN, Math.cos(a), -Math.sin(a));
      dress(m.f, dN);
    });
    { const a = (MORE_AT * Math.PI) / 180, r = R + dN * 0.95 + bead * 0.3; more.style.cssText = `left:${(hx + r * Math.sin(a)).toFixed(1)}px;top:${(hy - r * Math.cos(a)).toFixed(1)}px`; }
    top = { rest: hy - dH / 2 - 6, out: hy - out - 6 };
    // (the name: outside the ring, under it, centred on the middle, a little off the lowest faces and their beads)
    box.style.setProperty('--lx', `${hx.toFixed(1)}px`);
    box.style.setProperty('--lt', `${(hy + low + Math.max(4, u * 0.5)).toFixed(1)}px`);
    document.documentElement.style.setProperty('--hand-right', `${(hx + right).toFixed(0)}px`);
    warmAll();
    label.style.transitionProperty = 'opacity'; snap = 2; ring.dsize = -1; show.top = -1;
    dressHand(true);
  };
  // The one in hand, dressed for the spell taken up (`sized`: and for its size now).
  const dressHand = (sized = false) => {
    if (now < 0) return;
    const m = hand;
    if (m.i !== now) { m.i = now; m.seed = now * 31 + 5; reface(m.f, spells[now], m.seed); m.rgb = m.f._sm.rgb; m.col = rgbOf(m.rgb); m.it.style.setProperty('--c', m.col); paint(m.it, m.f, now); dress(m.f, dHeld); }
    else if (sized) dress(m.f, dHeld);
    const c = Math.round(dHeld * 1.36), dpr = dprNow();
    if (m.size !== c || sized) { m.size = c; m.px = Math.round(c * dpr); m.ink.width = m.ink.height = m.px; m.ink.style.width = m.ink.style.height = `${c}px`; }
    ring.dsize = -1;
  };
  // (which on the ring is in hand, and which are its neighbours, shown put away in a fight)
  const mark = () => {
    const at = keys.indexOf(now);
    fan.forEach((m, slot) => {
      m.it.classList.toggle('on', slot === at);
    });
  };
  const drawRing = () => {
    const m = hand, ready = ring.p >= 1, w = (1.5 + 2 * gathered) * Math.max(1, u / 7.2);
    // (no new string or object a frame: what was drawn is kept as numbers)
    if (Math.abs(ring.p - ring.dp) < 0.002 && Math.abs(w - ring.dw) < 0.02 && m.size === ring.dsize && ready === ring.dp >= 1) return;
    ring.dp = ring.p; ring.dw = w; ring.dsize = m.size;
    const dpr = m.px / m.size;
    m.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // (ready, the ring is the spell's own colour, at full; recovering, it is drawn round in paper)
    // (just outside the medallion's gold ring, which is the face's edge)
    inkRing(m.g, m.size, dHeld * 0.52 + w / 2, ring.p, w, ready ? m.rgb : PAPER, ready ? 1 : 0.92, m.seed);
    m.it.classList.toggle('waiting', !ready);
  };
  addEventListener('resize', () => place());
  lay(bar);

  // Which of the hand is shown (box classes, index.html): worked out each frame, and at once on a change of spell.
  // The ring is always there (`all`: combat-hud.js measures it for the fold), dimmed at rest, and `lit` for LIT ms
  // after the last change of spell, or a key of one pressed, or the wheel turned; `named` while a line is said. The
  // fold (body.hand-fold: his body, a hand, a telegraph under it; ui/slice/CRITIQUE-UI-4.md rule 3) hides the ring
  // (index.html), and it comes back dimmed.
  const LIT = 1500;
  const mode = (t) => {
    if (t - show.switched < LIT && document.body.classList.contains('hand-fold')) show.switched = -1e9;
    const lit = t - show.switched < LIT, said = t - show.said < 2500;
    // (the classes as bits, and their string made only when they change: nothing new a frame)
    const bits = 1 | (lit ? 2 : 0) | (said ? 4 : 0);
    if (bits !== show.bits) { show.bits = bits; box.className = `hand all held${lit ? ' lit' : ''}${said ? ' named' : ''}`; }
    return lit;
  };
  // (a key of a spell pressed, or the wheel turned, lights the ring even where nothing changes: the same spell again)
  const wake = () => { show.switched = performance.now(); mode(show.switched); };
  addEventListener('keydown', (e) => { if (CODES.includes(e.code)) wake(); });
  addEventListener('wheel', wake, { passive: true });

  return {
    select(i) {
      if (i === now) return;
      now = i;
      mark();
      // (the name changed in the same frame, with no wipe: a change of spell is to be seen at once, and nothing in its
      // path but transform and opacity is animated)
      name.textContent = spells[i]?.name ?? '';
      box.style.setProperty('--hc', rgbOf(vividOf(spells[i]?.colour ?? '#ede6d6')));
      dressHand();
      show.switched = performance.now();
      mode(show.switched);
    },
    /** A line under the name, saying what else the spell in hand does ('' for none). */
    tip(text) { if (tipEl.textContent === text) return; tipEl.textContent = text; if (text) { show.said = performance.now(); inkIn(tipEl); } },
    /** The name of the spell in hand, said otherwise. */
    rename(text) { if (name.textContent === text) return; name.textContent = text; show.said = performance.now(); inkIn(name); },
    charge(v) { gathered = Math.max(0, Math.min(1, v)); },
    set: lay,
    update(wait = 0, fight = false, grey = 0) {
      const t = performance.now();
      place();
      // (how far round the pen has come: a wait under half a second is a breath between casts, and not drawn)
      if (wait > 0.5 && wait > ring.of * (1 - ring.p) + 0.05) ring.of = wait;
      ring.p = ring.of > 0 && wait > 0 ? 1 - wait / ring.of : 1;
      if (ring.p >= 1) ring.of = 0;
      if (ring.p < 1 || gathered > 0.01) show.busy = t;
      drawRing();
      show.fight = fight;
      mode(t);
      // (a layout drawn once in its place, its fades given back; and how high the hand reaches now, for dev.js)
      if (snap && !--snap) { for (const m of fan) m.it.style.transitionProperty = ''; hand.it.style.transitionProperty = ''; label.style.transitionProperty = ''; }
      const reach = Math.round(top.out);
      if (reach !== show.top) { show.top = reach; document.documentElement.style.setProperty('--hand-top', `${reach}px`); }
      // (the world greys, and so does the hand)
      const gk = Math.round(Math.max(0, Math.min(1, grey)) * 20) / 20;
      if (gk !== show.grey) { show.grey = gk; box.style.filter = gk > 0 ? `grayscale(${gk})` : ''; }
    },
  };
}

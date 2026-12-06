// The book of spells: the notebook of the wizard who made them, open over the picture.
//
// There will be more spells than keys. So the staff carries as many as there are keys, one to a key, and all of
// them are in the book. It is held open (Tab, or a shoulder of a pad held on) and the world all but stops
// under it. Its left page is his list: every spell, twenty to a page, each with its painted medallion and its name
// in his hand; the wheel turns the page. Its right page is his study of whichever one is pointed at: its name, what
// it does and how it is cast, its own circle ruled up in ink (sigil.js draws it, and it writes itself afresh each
// time), his drawing of what it does, and whatever else he could not help writing there (notes.js). Under the book
// those carried hang on ribbons, each with its key.
//
// A point of light is moved by the mouse or the right stick. The book's one work is the keys (ui/playtest 2026-12-04):
// let go on a spell, or click one, and the wheel of keys comes up round it and asks which key (see below); a spell
// is taken up in play only by its key, the wheel or a pad's shoulders. Tab struck and let go at once leaves the book up to be read at leisure;
// Tab again, or the right button off any spell, puts it away with nothing taken.
//
// A spell is tied to a key by the wheel of keys: a paper wheel that comes up round it with the keys about it and
// what is on each. What was on the key chosen comes off, or changes places with the spell if that was carried
// too. It comes up two ways. A click on any spell (or letting go on it) brings the wheel up to ask which key, and it
// waits, the key it is on now marked; a click on a key, or that key's number, ties it there (its own key: nothing
// moves) and it is in hand, and a click off every key, or Esc, is never mind. And the right button held on any spell
// (or a trigger of a pad) holds the wheel up for as long as it is held: the light is flicked to a key and let go,
// and the book stays open, for setting more. A number key with no wheel up ties the spell pointed at, at once.
// A spell that is carried has its key on the bead of its medallion, in his list as on the bar.
//
// The book, his drawings and his doodles are pictures (public/book), and his hand is a face (public/book/DrSugiyama-Regular.ttf:
// what he scrawls is set in it, each word a little off the line and paler as the pen runs dry; what the book says
// plainly of a spell stays in the page's own lettering, to be read at a glance). The rest is made here: his lines
// are drawn with a hand's unsteadiness, the same each time for the same page, and the letters nobody else reads
// are the world's runes written again with his pen (`penned`). Nothing on a page is blended with what is under
// it: the ink has its own clear ground.
import { SIGIL } from './sigil.js';
import { medallion } from './hud.js';
import { rng } from './noise.js';
import { NOTES, FEET } from './notes.js';

const NS = 'http://www.w3.org/2000/svg';
/** The book is 157 of its own measure across (--u in the page's styles: a hundredth of the window's height, where the window is wide enough for that). Its pages, in that measure. */
const WIDE = 157, LEFT = { w: 62.17, h: 71.85 }, RIGHT = { w: 61.54, h: 71.85 };
/** How many spells to a page of the list (unless it is told otherwise), and across it. */
const PER = 20, ACROSS = 5;
/** His inks: his usual brown and a paler one, red chalk, the blue he uses when he is cross with himself, and the page. */
const INK = '#35261a', INK2 = '#6a5138', RED = '#8e2f1b', BLUE = '#3b3287', PAPER = '#ecdcb6';
/** How fast the world goes under it; how long Tab may be down and still be a tap (s); how fast a stick moves the point, in heights of the window a second. */
const SLOW = 0.05, TAP = 0.22, STICK = 1.1;
/** The wheel of keys, in the book's measure: how far it is across from its middle, how far out its ten stones are and the figures of their keys, and how far the point of light must be from the middle to be on one. */
const WHEEL = { r: 15.6, stones: 11.1, keys: 6.9, dead: 4.6 };
/** His hand, as the page's styles name it (--hand), and how much larger than its own measure it is set: a quill's letters are small in theirs. */
const HAND = 'Small Magic Hand', HAND_FILE = 'DrSugiyama-Regular.ttf', HAND_SIZE = '130%';

const VERT = /* glsl */ `attribute vec2 p; varying vec2 vC; void main() { vC = vec2(p.x, -p.y) * 1.04; gl_Position = vec4(p, 0.0, 1.0); }`;
// (a spell's circle as every circle in the game is drawn, but in ink: where the light would be, there is ink)
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tRunes; uniform float uSides, uTurn, uWritten, uPx; uniform vec3 uInk; varying vec2 vC;
${SIGIL}
void main() { float a = min(1.0, min(sigil(vC, uSides, uTurn, uWritten, uPx), 1.4) * 0.84); gl_FragColor = vec4(uInk * a, a); }
`;

const el = (tag, cls, to, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; to?.appendChild(e); return e; };
const put = (e, x, y, { w, rot = 0 } = {}) => { e.style.left = `calc(var(--u) * ${x.toFixed(2)})`; e.style.top = `calc(var(--u) * ${y.toFixed(2)})`; if (w) e.style.width = `calc(var(--u) * ${w})`; if (rot) e.style.transform = `rotate(${rot.toFixed(1)}deg)`; return e; };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A number as he would write it (he does not write figures for a count). */
const words = (n) => (n < 20 ? WORDS[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${WORDS[n % 10]}` : '') : String(n));
const roman = (n) => [['x', 10], ['ix', 9], ['v', 5], ['iv', 4], ['i', 1]].reduce((out, [r, v]) => { while (n >= v) { out += r; n -= v; } return out; }, '');
// (how it is cast, a step to a line: where there is a semicolon the steps part there, and otherwise at each comma)
const steps = (cast) => (cast.includes(';') ? cast.split(/;\s*/) : cast.split(/,\s*/)).map((t) => `${t[0].toUpperCase()}${t.slice(1)}.`);

/**
 * His own letters: the world's runes (its atlas, eight by four), written again as his pen writes them. Each is
 * thinned to the line the pen follows, leant over and let wander as a hand does, and then gone along with a broad
 * nib held aslant: thick down the stave, thin along the pen. One canvas, twice the atlas's size, made once.
 */
function penned(atlas, S = 2) {
  const W = atlas.width * S, H = atlas.height * S, cw = W / 8, ch = H / 4, n = W * H;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(atlas, 0, 0, W, H);
  const img = g.getImageData(0, 0, W, H), d = img.data;
  let a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = d[i * 4 + 3] / 255;
  // (thinned: twice, by its nearest neighbours and then by those beside and above it)
  for (let pass = 0; pass < 2; pass++) {
    b.fill(0);
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      if (!a[i]) continue;
      let m = Math.min(a[i], a[i - 1], a[i + 1], a[i - W], a[i + W]);
      if (!pass) m = Math.min(m, a[i - W - 1], a[i - W + 1], a[i + W - 1], a[i + W + 1]);
      b[i] = m;
    }
    [a, b] = [b, a];
  }
  // (each letter leant, turned a little, and let wander: no two alike, and the same each time)
  const R = rng(4177), sx = new Float32Array(cw), sy = new Float32Array(ch);
  b.fill(0);
  for (let k = 0; k < 32; k++) {
    const x0 = (k % 8) * cw, y0 = Math.floor(k / 8) * ch, mx = cw / 2, my = ch / 2;
    const lean = 0.07 + R() * 0.2, turn = (R() - 0.5) * 0.2, kx = 0.94 + R() * 0.14, ky = 0.92 + R() * 0.16, co = Math.cos(turn), si = Math.sin(turn);
    const ax = (1 + R() * 1.7) * S / 2, ay = (0.9 + R() * 1.5) * S / 2, fx = (Math.PI * 2) / ((22 + R() * 24) * S), fy = (Math.PI * 2) / ((20 + R() * 26) * S), p1 = R() * 6.283, p2 = R() * 6.283, dry = 0.2 + R() * 0.25, p3 = R() * 6.283;
    for (let x = 0; x < cw; x++) sx[x] = Math.sin(x * fx + p2) * ay;
    for (let y = 0; y < ch; y++) sy[y] = Math.sin(y * fy + p1) * ax;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const ux = (x - mx) * kx, uy = (y - my) * ky, qx = mx + ux * co - uy * si + lean * uy + sy[y], qy = my + ux * si + uy * co + sx[x];
      if (qx < 0 || qy < 0 || qx >= cw - 1 || qy >= ch - 1) continue;
      const ix = Math.floor(qx), iy = Math.floor(qy), tx = qx - ix, ty = qy - iy, i = (y0 + iy) * W + x0 + ix;
      const v = (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + W] * (1 - tx) + a[i + W + 1] * tx) * ty;
      // (and the ink is not all one weight: the pen runs dry toward a letter's foot, some more than others)
      if (v > 0.01) b[(y0 + y) * W + x0 + x] = v * (1 - dry * (0.5 + 0.5 * Math.sin(y * fy * 0.7 + p3)) * (y / ch));
    }
  }
  // (the nib: every inked place is gone over by a pen's breadth, aslant)
  const NIB = 4.4 * S, taps = Math.ceil(NIB) + 1, nx = Math.cos(0.61), ny = -Math.sin(0.61);
  a.fill(0);
  for (let y = 6; y < H - 6; y++) for (let x = 6, i = y * W + 6; x < W - 6; x++, i++) {
    const v = b[i];
    if (!v) continue;
    for (let t = 0; t < taps; t++) { const o = (t / (taps - 1) - 0.5) * NIB, j = Math.round(y + o * ny) * W + Math.round(x + o * nx); if (a[j] < v) a[j] = v; }
  }
  for (let i = 0; i < n; i++) { const v = Math.round(Math.min(1, a[i] * 1.15) * 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = v; }
  g.putImageData(img, 0, 0);
  return cv;
}

/**
 * Fills `box` with the book. `spells`: every spell; `bar`: which of them are carried, by key, and `keys` what each
 * key is called, in the same order (the bar is as long as it will be: a key is never added); `per`: how many spells
 * to a page of his list, where that is not to be twenty; `runes`: the world's
 * rune atlas (a canvas); `art`: where the medallions are, and `pictures` the book's own; `heard(what)`: told of its
 * opening, of every move ('move'), choice ('choose') and going back ('back'); `tie(slot, i)`: asked to put spell
 * `i` on a key (`slot`, as the bar counts them), and to tell the book of it by `set`.
 */
export function createBook({ box: root, spells, bar: bar0, keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='], per: asked = PER, runes: atlas = null, art = 'ui/', pictures = 'book/', heard = () => {}, tie = () => {} }) {
  if (!root || !spells?.length) return null;
  let bar = [...(bar0 ?? spells.slice(0, 10).map((_, i) => i))];
  const per = asked >= 1 ? Math.floor(asked) : PER, n = spells.length, leaves = Math.ceil(n / per);
  root.innerHTML = '';
  // (the ribbons first: they come out from under the book's foot)
  const hangs = el('div', 'hangs', root), nb = el('div', 'nb', root), plate = el('div', 'plate', nb), L = el('div', 'pg l', nb), R = el('div', 'pg r', nb), magic = el('div', 'magic', nb);
  const shade = el('div', 'shade', root), wheelBox = el('div', 'wheel', root), wheelIn = el('div', 'turns', wheelBox);
  const mark = el('div', 'mark', root), tip = el('div', 'tip', root);
  plate.style.setProperty('--plate', `url(${pictures}book.webp)`);
  // (his letters: the world's runes in his own pen; the world's own, should a page refuse to give up its pixels)
  let runes = atlas;
  try { if (atlas) runes = penned(atlas); } catch (e) { console.warn('the book of spells has the runes as they are cut, not as he writes them:', e?.message ?? e); }

  // ---- a hand's lines: never quite straight, gone over twice where it mattered, and the same each time for a page ----
  let rnd = rng(1);
  const jit = (a) => (rnd() * 2 - 1) * a, unit = () => nb.getBoundingClientRect().width / WIDE || 1;
  const inked = (page, size) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'ink'); s.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`); s.setAttribute('preserveAspectRatio', 'none'); page.appendChild(s); return s; };
  const stroke = (svg, d, { w = 0.17, c = INK, o = 0.86 } = {}) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('stroke-width', w); p.setAttribute('opacity', o); p.style.stroke = c; svg.appendChild(p); return p; };
  const through = (pts) => { let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`; for (let i = 1; i < pts.length - 1; i++) d += `Q${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)} ${((pts[i][0] + pts[i + 1][0]) / 2).toFixed(2)} ${((pts[i][1] + pts[i + 1][1]) / 2).toFixed(2)}`; const l = pts[pts.length - 1]; return `${d}L${l[0].toFixed(2)} ${l[1].toFixed(2)}`; };
  const line = (x0, y0, x1, y1, k = 6, amp = 0.12) => through(Array.from({ length: k + 1 }, (_, i) => [x0 + (x1 - x0) * (i / k) + jit(amp), y0 + (y1 - y0) * (i / k) + jit(amp)]));
  const loop = (cx, cy, rx, ry, turns = 1.12) => through(Array.from({ length: 34 }, (_, k) => { const a = -2.2 + (k / 33) * Math.PI * 2 * turns, g = 1 + jit(0.035) + k * 0.0016; return [cx + Math.cos(a) * rx * g, cy + Math.sin(a) * ry * g]; }));
  // (where a thing he has written lies on its page, in the book's own measure: for what is drawn under or through it)
  const where = (e, page) => { const r = e.getBoundingClientRect(), p = page.getBoundingClientRect(), u = unit(); return { x: (r.left - p.left) / u, y: (r.top - p.top) / u, w: r.width / u, h: r.height / u }; };
  // (a scrawl: each word a little off the line, as a hand in a hurry writes)
  const scrawl = (page, text, x, y, { size = 1.95, rot = 0, c = '', w = 0 } = {}) => {
    const e = put(el('div', `note ${c}${w ? ' wrap' : ''}`, page), x, y, { rot: rot + jit(1.4), w: w || undefined });
    e.style.fontSize = `calc(var(--u) * ${size})`;
    // (His capitals are a flourish apiece, and a row of them cannot be read. So what he shouts is written large
    // and underlined instead: any run of words in capitals with a long one in it. The short ones stand: NOT, NO.)
    const said = text.split(' '), caps = said.map((word) => { const core = word.replace(/[^A-Za-z]/g, ''); return core.length > 1 && core === core.toUpperCase(); }), loud = said.map(() => false);
    for (let i = 0; i < said.length; i++) { if (!caps[i]) continue; let j = i; while (j < said.length && caps[j]) j++; if (said.slice(i, j).some((word) => word.replace(/[^A-Za-z]/g, '').length > 3)) loud.fill(true, i, j); i = j; }
    // (the pen is dipped, and writes paler until it is dipped again)
    let ink = 1;
    said.forEach((word, k) => { if (k) e.appendChild(document.createTextNode(' ')); const sp = el('span', loud[k] ? 'loud' : '', e, loud[k] ? word.toLowerCase() : word); sp.style.transform = `translateY(${jit(0.1).toFixed(2)}em) rotate(${jit(3.4).toFixed(1)}deg) scale(${(0.95 + rnd() * 0.12).toFixed(2)})`; sp.style.opacity = ink.toFixed(2); ink -= 0.05 + rnd() * 0.08; if (ink < 0.66 || rnd() < 0.2) ink = 1; });
    return e;
  };
  const lined = (svg, page, e, k = 1, c = INK) => { const b = where(e, page); for (let i = 0; i < k; i++) stroke(svg, line(b.x - 0.2 + i * 0.4, b.y + b.h + 0.05 + i * 0.55, b.x + b.w - 0.6 - i * 0.9, b.y + b.h + i * 0.55 + jit(0.25)), { c, w: 0.17 - i * 0.02 }); };
  const struck = (svg, page, e, c = INK) => { const b = where(e, page); stroke(svg, line(b.x - 0.5, b.y + b.h * 0.6, b.x + b.w + 0.2, b.y + b.h * 0.5, 5, 0.16), { c, w: 0.15, o: 0.8 }); };
  const arrow = (svg, x0, y0, x1, y1, { c = INK2, bend = 0.18 } = {}) => {
    const mx = (x0 + x1) / 2 - (y1 - y0) * bend, my = (y0 + y1) / 2 + (x1 - x0) * bend, a = Math.atan2(y1 - my, x1 - mx);
    stroke(svg, through([[x0, y0], [(x0 + mx) / 2 + jit(0.1), (y0 + my) / 2], [mx, my], [(mx + x1) / 2, (my + y1) / 2 + jit(0.1)], [x1, y1]]), { c, w: 0.15 });
    for (const side of [-1, 1]) stroke(svg, line(x1, y1, x1 - Math.cos(a + side * 0.5) * 1.1, y1 - Math.sin(a + side * 0.5) * 1.1, 2, 0.03), { c, w: 0.15 });
  };
  const tally = (svg, x, y, k, c = INK) => { for (let i = 0; i < k; i++) { const g = Math.floor(i / 5), j = i % 5; if (j < 4) stroke(svg, line(x + g * 3.4 + j * 0.55, y + jit(0.1), x + g * 3.4 + j * 0.55 + jit(0.12), y + 1.7, 2, 0.04), { c, w: 0.15 }); else stroke(svg, line(x + g * 3.4 - 0.4, y + 1.35, x + g * 3.4 + 2.1, y + 0.3, 2, 0.05), { c, w: 0.15 }); } };
  const star = (svg, x, y, r, c = INK) => stroke(svg, `M${Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + k * ((Math.PI * 4) / 5); return `${(x + Math.cos(a) * r * (1 + jit(0.1))).toFixed(2)} ${(y + Math.sin(a) * r * (1 + jit(0.1))).toFixed(2)}`; }).join('L')}`, { c, w: 0.15 });
  const dot = (svg, x, y, rx, ry, c, o = 0.85) => { const e = document.createElementNS(NS, 'ellipse'); e.setAttribute('cx', x.toFixed(2)); e.setAttribute('cy', y.toFixed(2)); e.setAttribute('rx', rx.toFixed(2)); e.setAttribute('ry', ry.toFixed(2)); e.setAttribute('opacity', o); e.style.fill = c; e.style.stroke = 'none'; svg.appendChild(e); };
  // (a blot of ink. He has given it a face, and a name.)
  const blot = (svg, x, y, r) => { dot(svg, x, y, r, r * 0.92, INK); for (let k = 0; k < 6; k++) { const a = rnd() * 6.283, d = r * (0.9 + rnd() * 0.9), rr = r * (0.1 + rnd() * 0.22); dot(svg, x + Math.cos(a) * d, y + Math.sin(a) * d, rr, rr, INK); } dot(svg, x - r * 0.34, y - r * 0.18, r * 0.13, r * 0.16, PAPER, 1); dot(svg, x + r * 0.3, y - r * 0.2, r * 0.13, r * 0.16, PAPER, 1); stroke(svg, through([[x - r * 0.4, y + r * 0.22], [x, y + r * 0.55], [x + r * 0.42, y + r * 0.2]]), { c: PAPER, w: 0.1, o: 1 }); };
  // (where the cat walked over it before it was dry)
  const paws = (svg, x0, y0, x1, y1, k) => { const a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < k; i++) { const t = i / (k - 1), side = i % 2 ? 1 : -1, cx = x0 + (x1 - x0) * t - Math.sin(a) * side * 0.75, cy = y0 + (y1 - y0) * t + Math.cos(a) * side * 0.75, at = (dx, dy, r) => dot(svg, cx + Math.cos(a) * dx - Math.sin(a) * dy, cy + Math.sin(a) * dx + Math.cos(a) * dy, r, r * 0.85, INK2, 0.5); at(0, 0, 0.42); at(0.62, -0.42, 0.17); at(0.8, -0.13, 0.17); at(0.8, 0.2, 0.17); at(0.6, 0.48, 0.17); } };
  const picture = (page, name, cls) => { const e = el('img', cls, page); e.alt = ''; e.draggable = false; e.decoding = 'async'; e.addEventListener('error', () => e.remove()); e.src = `${pictures}${name}.${name === 'study-dragon' || name === 'study-indra' ? 'svg' : 'webp'}`; return e; };
  const doodle = (page, name, x, y, w, rot = 0) => put(picture(page, `doodle-${name}`, 'doodle'), x, y, { w, rot });
  // (One of his letters, set down by a pen: at x, y on a canvas, `size` high, turned by `rot`, as dark as `ink`.)
  const letter = (g, q, x, y, size, rot = 0, ink = 1) => { const cw = runes.width / 8, ch = runes.height / 4; g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = ink; g.drawImage(runes, (q % 8) * cw, Math.floor(q / 8) * ch, cw, ch, -size / 2, -size / 2, size, size); g.restore(); };
  // (and what is set down, inked: the letters are white on nothing until then)
  const inkIn = (g, c) => { g.globalCompositeOperation = 'source-in'; g.globalAlpha = 1; g.fillStyle = c; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.globalCompositeOperation = 'source-over'; };
  // (His own letters, which nobody else reads: a line of them, so many to a word, drawn on one small canvas. No two
  // are the same size or the same way up, and the pen is not always full.)
  const runed = (to, lens, { size = 1.7, c = '#4a3624' } = {}) => {
    const dense = unit() * Math.min(devicePixelRatio || 1, 2), cell = size * dense, count = lens.reduce((a, k) => a + k, 0), wide = (count * 0.62 + (lens.length - 1) * 0.5 + 0.7) * cell, high = cell * 1.8;
    const cv = el('canvas', 'runes', to), g = cv.getContext('2d');
    cv.width = Math.max(1, Math.ceil(wide)); cv.height = Math.max(1, Math.ceil(high));
    cv.style.width = `calc(var(--u) * ${(wide / dense).toFixed(2)})`; cv.style.height = `calc(var(--u) * ${(high / dense).toFixed(2)})`;
    if (!runes || !g) return cv;
    let x = cell * 0.55;
    lens.forEach((k, w) => { if (w) x += cell * 0.5; for (let i = 0; i < k; i++) { letter(g, Math.floor(rnd() * 32), x + jit(0.05) * cell, high / 2 + jit(0.13) * cell, cell * (0.8 + rnd() * 0.5), jit(0.17), 0.6 + rnd() * 0.4); x += cell * 0.62; } });
    inkIn(g, c);
    return cv;
  };

  // ---- the circle of the spell pointed at, in ink: one canvas, set into whichever page is his study of it ----
  const canvas = document.createElement('canvas');
  let gl = null, U = null;
  try {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (gl) {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      U = Object.fromEntries(['uSides', 'uTurn', 'uWritten', 'uPx', 'uInk', 'tRunes'].map((k) => [k, gl.getUniformLocation(prog, k)]));
      // (the runes: his, the same way up as the meadow has the world's)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (runes) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, runes); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(U.tRunes, 0); gl.uniform3f(U.uInk, 0.208, 0.149, 0.102);
      gl.clearColor(0, 0, 0, 0);
      // (a card that lets the canvas go: the study goes on without its circle)
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; canvas.remove(); });
    }
  } catch (e) { console.warn('the book of spells has no circle:', e?.message ?? e); gl = null; }

  let shown = false, at = -1, from = -1, sticky = false, byKey = false, was = false, heldFor = 0, moved = false, leaf = 0, over = null;
  let px = 0, py = 0, written = 0, turned = 0, pace = 1, clock = 0, lastMove = -1, lastLeaf = -1, hiding = 0, device = 'keys';
  let Ls = null, ring = null, hand = -1;
  const tips = { held: 'Let go to take it up', stay: 'Click to take it up', wheel: 'Flick to a key, and let go', ask: 'Click a key', key: 'Left and right for the key' };
  // (on a pad: the spell that is being given a key on the ribbons, whether it is being taken up by that, and the key the choice is on)
  let keying = null, slot = 0;
  const keyNote = el('div', 'keynote', root);
  // (the wheel of keys: whether it is up, where its middle is, the spell it is round, the key the light is on, where the light was, and whether what holds it open was down)
  let wheelOn = false, wx = 0, wy = 0, wi = -1, pick = -1, home = null, byStick = false, wheelWas = false, stickHeld = false;
  // (and whether it is up to ask which key a spell being taken up is to go on, when it waits and is not held; and whether the button that brought it up so is still down)
  let asking = false, armed = false;
  const entries = new Map(), targets = [];
  const keyOf = (i) => { const k = bar.indexOf(i); return k < 0 ? null : keys[k]; };
  const hung = [];

  /** Those carried, hanging under the book: each on a ribbon of its own colour, with its key. */
  function hang() {
    hangs.innerHTML = ''; hung.length = 0;
    bar.forEach((i) => { const h = el('div', `hang${i === hand ? ' on' : ''}`, hangs); h.style.setProperty('--c', spells[i].colour); const m = medallion(spells[i], i, art, keyOf(i)); if (i === at) m.classList.add('on'); h.appendChild(m); hung.push({ i, el: h, med: m }); });
  }
  /** His list: the spells of one page of it, set down by hand; and what else he has left there. */
  function list() {
    rnd = rng(900 + leaf * 37);
    L.innerHTML = ''; entries.clear();
    Ls = inked(L, LEFT);
    put(el('div', 'h', L, 'Spells'), 0, 0).style.fontSize = 'calc(var(--u) * 5.2)';
    stroke(Ls, line(0, 6.5, 17, 6.5 + jit(0.25))); stroke(Ls, line(0.6, 7.12, 15.8, 7.05 + jit(0.25)), { w: 0.14 });
    const count = put(el('div', 'note', L, `${words(n)} of them, so far.`), 0, 2.6, { rot: -2 }), cw = where(count, L).w;
    put(count, (leaf === 0 ? 53.4 : 61) - cw, 2.6, { rot: -2 });
    if (leaf === 0) { doodle(L, 'cat', 54.6, -2.2, 7.6, 5); const e = scrawl(L, 'the cat ate one.', 0, 5.9, { size: 1.75, rot: 2, c: 'red' }), w = where(e, L).w; e.style.left = `calc(var(--u) * ${(51.6 - w).toFixed(2)})`; arrow(Ls, 52.2, 6.6, 55.2, 4.9, { c: RED, bend: -0.2 }); }
    for (let k = 0; k < per && leaf * per + k < n; k++) {
      const i = leaf * per + k, s = spells[i], x = (k % ACROSS) * 12.3 + jit(0.4), y = 12.2 + Math.floor(k / ACROSS) * 14.3 + jit(0.4), key = keyOf(i), e = put(el('div', 'ent', L), x, y, { rot: jit(2.4) });
      const m = medallion(s, i, art, key); e.appendChild(m); el('div', 'nm', e, s.name);
      entries.set(i, { el: e, med: m, x, y });
      // (what he has put beside it in the list: a word, a mark)
      const by = NOTES[s.key]?.by;
      // (with an arrow: it is written above, between this spell and its neighbour, and points down at it)
      if (by?.arrow) { const left = x > 6, e = scrawl(L, by.say, left ? x - 5 : x + 7.5, y - 3.6, { size: 1.7, rot: left ? -3 : 3, c: by.ink ?? '' }), b = where(e, L); arrow(Ls, left ? b.x + b.w * 0.5 : b.x + b.w * 0.3, b.y + b.h + 0.1, x + (left ? 1.6 : 10.6), y + 2.6, { c: by.ink === 'blue' ? BLUE : by.ink === 'red' ? RED : INK2, bend: left ? 0.25 : -0.25 }); }
      else if (by?.say) scrawl(L, by.say, x + (by.big ? 10.6 : 8), y - (by.big ? 0 : 2.9), { size: by.big ? 3.3 : 1.5, rot: by.big ? 9 : -6, c: by.ink ?? '' });
      if (by?.mark === 'star') star(Ls, x + 10.9, y + 0.9, 1.15, by.ink === 'red' ? RED : INK);
    }
    // (at its foot: something of his, turn about; and the leaf's number, with the ways on and back)
    const foot = FEET[leaf % FEET.length];
    if (foot.hand) doodle(L, 'hand', 36.4, 65.5, 5.2, -4);
    doodle(L, foot.doodle, 41.8, 66.3, 4.6, -7);
    lined(Ls, L, scrawl(L, foot.say, 46.9, 66.9, { size: 1.7, rot: -2, c: 'red' }), 1, RED);
    scrawl(L, foot.small, 48.6, 69.8, { size: 1.35, rot: -1 });
    put(runed(L, [4, 2, 5, 3]), 0, 68.7);
    put(el('div', 'folio', L, roman(leaf + 1)), 29.6, 69.8).style.width = 'calc(var(--u) * 3)';
    for (const by of [-1, 1]) if (leaf + by >= 0 && leaf + by < leaves) put(el('div', 'leafward', L, by < 0 ? '‹' : '›'), by < 0 ? 25.8 : 33.4, 68.3).dataset.by = by;
    ringed();
  }
  /** The spell pointed at is ringed in ink in his list, twice round. */
  function ringed() {
    ring?.remove(); ring = null;
    for (const [i, e] of entries) { e.el.classList.toggle('on', i === at); e.med.classList.toggle('on', i === at); }
    const e = entries.get(at);
    if (!e || !Ls) return;
    rnd = rng(31 + at * 7);
    ring = document.createElementNS(NS, 'g'); Ls.appendChild(ring);
    stroke(ring, loop(e.x + 6.2, e.y + 5.5, 6.9, 7.3), { w: 0.2 }); stroke(ring, loop(e.x + 6.3, e.y + 5.6, 7.3, 7.0, 0.55), { w: 0.14, o: 0.6 });
  }
  /** His study of a spell: its name, what it does and how it is cast, its circle ruled up, his drawing of it, and his margins. */
  function study(i) {
    const s = spells[i], N = NOTES[s.key] ?? {}, key = keyOf(i);
    rnd = rng(77 + i * 131);
    canvas.remove(); R.innerHTML = '';
    const svg = inked(R, RIGHT);
    const title = put(el('div', 'h', R, s.name), 0, -0.6), wide = where(title, R).w;
    stroke(svg, through([[0, 6.7], [wide * 0.5, 7 + jit(0.2)], [wide + 0.6, 6.5], [wide + 2.2, 5.6], [wide + 1.2, 5.3], [wide + 0.8, 6.4]]), { w: 0.2 });
    // (the names he tried for it, struck out, and what he thought of each)
    (N.tried ?? []).forEach(([name, verdict], k) => { const e = scrawl(R, name, Math.max(24.2, wide + 3.6) + k * 1.1, 0.2 + k * 3.05, { size: 2.1, rot: k % 2 ? 2 : -3 }); struck(svg, R, e); const b = where(e, R); scrawl(R, verdict, b.x + b.w + 0.9, b.y - 0.4 + jit(0.3), { size: verdict === verdict.toUpperCase() ? 2 : 1.8, rot: -1 + jit(3.5), c: 'red' }); });
    let top = 9;
    const says = put(el('div', 'says', R, s.says ?? ''), 0.4, top, { w: 34.5 }); top += where(says, R).h + 1.4;
    const how = put(el('div', 'how', R), 0.4, top, { w: 24.5 });
    for (const t of steps((typeof s.cast === 'string' ? s.cast : s.cast?.[device] ?? s.cast?.keys) ?? '')) el('div', '', how).innerHTML = `&mdash; <b>${t}</b>`;
    if (N.then) el('div', 'red', how).innerHTML = `&mdash; ${N.then}`;
    top += where(how, R).h;
    if (N.pet) { doodle(R, N.pet[0], 26.2, 21.4, 9, 10); scrawl(R, N.pet[1], 26.4, 30.4, { size: 1.6, rot: -3, w: 11.5 }); arrow(svg, 26.2, 30.6, 21.4, 36.2); }
    // its own circle: a wash of its colour, the circle in ink (written afresh), its medallion at the heart, and what a hand would rule round it
    const cx = 48.65, cy = 21.05, c = put(el('div', 'circle', R), 37.4, 9.8, { w: 22.5 }), r = 13.3, faint = { c: INK2, w: 0.1, o: 0.55 };
    c.style.setProperty('--c', s.colour); el('div', 'wash', c); if (gl) c.appendChild(canvas);
    const m = medallion(s, i, art, null); m.classList.add('on'); c.appendChild(m);
    stroke(svg, line(cx - r * 1.16, cy, cx + r * 1.16, cy, 8, 0.06), faint); stroke(svg, line(cx, cy - r * 1.14, cx, cy + r * 1.14, 8, 0.06), faint);
    stroke(svg, line(cx - r, cy - r, cx + r, cy - r, 6, 0.07) + line(cx + r, cy - r, cx + r, cy + r, 6, 0.07) + line(cx + r, cy + r, cx - r, cy + r, 6, 0.07) + line(cx - r, cy + r, cx - r, cy - r, 6, 0.07), { ...faint, o: 0.4 });
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stroke(svg, through(Array.from({ length: 7 }, (_, k) => { const a = Math.atan2(sy, sx) + (k / 6 - 0.5) * 0.5; return [cx + Math.cos(a) * r * 1.33, cy + Math.sin(a) * r * 1.33]; })), faint);
    put(runed(R, [1]), cx - 1.1, cy - r * 1.14 - 2.6); put(runed(R, [3]), cx - r - 0.8, cy + r - 0.2);
    let y = 37.6;
    if (N.gold) { const e = scrawl(R, N.gold, 45.8, 34.6, { size: 1.6, rot: -2, c: 'gold', w: 15.6 }); y = Math.max(y, 34.6 + where(e, R).h + 0.7); }
    // his drawing of what it does (one he has not drawn yet has a word instead)
    const down = Math.max(32.4, top + 1.2);
    if (s.key === 'mahoraga') scrawl(R, 'Watch the wheel. Change your attack when it turns.', 5, down + 2, { size: 2.2, rot: -3, w: 32 });
    if (['gaze', 'smite', 'ward', 'constellation', 'earth', 'vermilion'].includes(s.key)) scrawl(R, '(not drawn yet. ask me later.)', 5, down + 2, { size: 2.2, rot: -4, w: 30 });
    if (s.key === 'king') scrawl(R, 'He has no walls: walk out. He leads his cuts: change your way. Hurt him while he signs.', 5, down + 2, { size: 2.2, rot: -3, w: 32 });
    else { const d = put(picture(R, `study-${s.key}`, 'drawing'), -1.4, down, { w: 46, rot: -0.8 }), none = scrawl(R, '(not drawn yet. ask me later.)', 5, 44, { size: 2.2, rot: -4, w: 30 }); none.hidden = true; d.addEventListener('error', () => { none.hidden = false; }); }
    // down the edge of the page: his warning, what he added, what he stuck in, his second thought, his tally
    if (N.warn) { const e = scrawl(R, N.warn, 42, y, { size: 2.05, rot: 3, c: 'red', w: 18.6 }); lined(svg, R, e, 3, RED); y += where(e, R).h + 1.7; }
    if (N.after) { const e = scrawl(R, N.after, 44.2, y, { size: 1.5, rot: 2, w: 17 }); y += where(e, R).h + 0.6; }
    if (N.stuck && y < 47) { doodle(R, N.stuck, 52.4, y, 8, 6); y += 7.4; }
    if (N.red) { const e = scrawl(R, N.red, 43.6, y + 0.6, { size: 1.75, rot: -2, c: 'red', w: 15.6 }); y += where(e, R).h + 1.9; }
    if (N.count && y < 63.4) { const e = scrawl(R, N.count[0], 44, y, { size: 1.6 }), b = where(e, R); if (N.count[1]) tally(svg, b.x + b.w + 0.6, y + 0.25, N.count[1]); else scrawl(R, 'none.', b.x + b.w + 0.5, y - 0.1, { size: 1.7, rot: -3, c: 'red' }); if (N.count[2]) scrawl(R, N.count[2], b.x + b.w + 1 + Math.ceil(N.count[1] / 5) * 3.4, y, { size: 1.4, rot: 3, c: 'red' }); y += 2.9; }
    if (y < 62.6) put(runed(R, [5, 2, 3]), 43.6, y - 0.4, { rot: -2 });
    if (key !== null) { const e = put(el('div', 'note', R, 'tied to ribbon'), 44.4, 66.4, { rot: -1 }), kx = 44.4 + where(e, R).w + 1.3, fig = put(el('div', 'note num', R, String(key)), kx, 66), f = where(fig, R); stroke(svg, loop(f.x + f.w / 2, f.y + f.h / 2 + 0.1, 1.5, 1.6, 1.08), { w: 0.15 }); }
    // up the edge, in the blue ink; at the foot of his drawing; where the cat went; and the blot
    if (N.side) { const e = scrawl(R, N.side, 60.9, Math.min(66, 4 + N.side.length * 0.68), { size: 1.45, c: 'blue' }); e.style.transformOrigin = '0 0'; e.style.transform = 'rotate(-90deg)'; }
    if (N.foot) { doodle(R, N.foot[0], 22.4, 59.8, 6.6, -2); scrawl(R, N.foot[1], 21.6, 66.8, { size: 1.5, rot: -2, c: 'blue' }); }
    if (N.paws) { paws(svg, 0.6, 69, 16.8, 64.2, 6); scrawl(R, N.paws, 0.4, 70.2, { size: 1.35, rot: -1 }); }
    if (N.blot) { blot(svg, 34.6, 70.5, 0.82); scrawl(R, N.blot, 36.2, 69.7, { size: 1.35, rot: -1.5 }); }
    put(el('div', 'folio', R, roman(leaves + i + 1)), 28, 70.4);
    written = 0;
    if (gl) { gl.uniform1f(U.uSides, s.sides); const side = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 1.5)); if (side > 0 && canvas.width !== side) { canvas.width = canvas.height = side; gl.viewport(0, 0, side, side); } }
  }
  function draw() {
    if (!gl || !canvas.width || !canvas.isConnected) return;
    gl.uniform1f(U.uTurn, turned); gl.uniform1f(U.uWritten, written); gl.uniform1f(U.uPx, 2.08 / canvas.width);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Where what can be pointed at is, in the window: the spells of this page of the list, those on their ribbons, and the ways on and back. */
  function measure() {
    targets.length = 0;
    const add = (e, what, pad = 0) => { const r = e.getBoundingClientRect(); targets.push({ l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad, ...what }); };
    const mid = (e) => { const r = e.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
    for (const [i, e] of entries) add(e.el, { i, ...mid(e.med) });
    for (const h of hung) add(h.med, { i: h.i, hung: true, ...mid(h.med) }, 4);
    for (const e of L.querySelectorAll('.leafward')) add(e, { by: Number(e.dataset.by) }, 10);
  }
  /** Both pages set down again as they are: when his hand has come (the face), and when the window is another size. */
  const relay = () => { if (root.hidden) return; list(); const i = at; at = -1; to(i, false); measure(); };
  const under = () => targets.find((t) => px >= t.l && px <= t.r && py >= t.t && py <= t.b) ?? null;
  const place = () => { mark.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; };
  function to(i, sound = true) {
    if (i === at || !spells[i]) return;
    at = i;
    study(i); ringed();
    for (const h of hung) h.med.classList.toggle('on', h.i === at);
    if (sound && clock - lastMove > 0.05) { lastMove = clock; heard('move'); }
  }
  /** The list turned on a leaf, or back. */
  function turn(by) {
    const next = Math.max(0, Math.min(leaves - 1, leaf + Math.sign(by)));
    if (wheelOn || next === leaf || clock - lastLeaf < 0.14) return;
    leaf = next; lastLeaf = clock;
    list(); measure(); over = under();
    heard('choose');
  }
  function open(i, held = true) {
    if (shown) return;
    keyOff();
    clearTimeout(hiding);
    shown = true; sticky = !held; from = i; heldFor = 0; moved = false; at = -1; over = null;
    root.hidden = false; void root.offsetWidth; root.classList.add('up'); document.body.classList.add('booked');
    tip.innerHTML = sticky ? tips.stay : tips.held;
    leaf = Math.floor(i / per); hand = i;
    for (const h of hung) h.el.classList.toggle('on', h.i === hand);
    list(); to(i, false); measure();
    // (the point of light begins on the spell in hand, in his list)
    const e = entries.get(i)?.med.getBoundingClientRect();
    px = e ? e.left + e.width * 0.62 : innerWidth / 2; py = e ? e.top + e.height * 0.62 : innerHeight / 2; place();
    draw();
    heard('open');
  }
  function close(take) {
    if (!shown) return -1;
    wheelOff(); keyOff();
    shown = false; sticky = false;
    root.classList.remove('up'); document.body.classList.remove('booked');
    hiding = setTimeout(() => { root.hidden = true; }, 220);
    heard(take && at !== from ? 'choose' : 'back');
    return take ? at : -1;
  }
  // (the wheel turns the leaves of his list while the book is up; the spells do not take it then)
  addEventListener('wheel', (e) => { if (shown) turn(e.deltaY); });

  // ---- the wheel of keys: a paper wheel pinned over the page, round the spell to be tied; the keys about it ----
  /** How far round the wheel it is from one key to the next, in degrees. */
  const TURN = 360 / bar.length;
  el('div', 'paper', wheelIn);
  { rnd = rng(5);
    const s = document.createElementNS(NS, 'svg'), R = WHEEL.r; s.setAttribute('class', 'ink'); s.setAttribute('viewBox', `${-R} ${-R} ${R * 2} ${R * 2}`); wheelIn.appendChild(s);
    // (its rings are a pair of compasses' work, and true: it is the one thing in the book he made with care)
    for (const [r, w, o] of [[R - 0.6, 0.2, 0.86], [R - 1.2, 0.1, 0.6], [5.6, 0.12, 0.6]]) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', r); c.setAttribute('stroke-width', w); c.setAttribute('opacity', o); c.style.stroke = INK; s.appendChild(c); }
    // (a line between each key and the next, from his own rule)
    for (let k = 0; k < bar.length; k++) { const a = ((-90 + (k + 0.5) * TURN) * Math.PI) / 180; stroke(s, line(Math.cos(a) * 5.6, Math.sin(a) * 5.6, Math.cos(a) * (R - 1.2), Math.sin(a) * (R - 1.2), 4, 0.05), { w: 0.1, o: 0.45 }); } }
  const wheelMid = el('div', 'mid', wheelIn), spot = (e, k, r) => { const a = ((-90 + k * TURN) * Math.PI) / 180; e.style.left = `calc(var(--u) * ${(Math.cos(a) * r).toFixed(2)})`; e.style.top = `calc(var(--u) * ${(Math.sin(a) * r).toFixed(2)})`; return e; };
  // (the first key at its head, and on round as a clock goes: each key's name, and beyond it what is on that key now)
  const figures = bar.map((_, k) => spot(el('div', /\d/.test(keys[k]) ? 'key' : 'key sign', wheelIn, keys[k]), k, WHEEL.keys)), stones = bar.map((_, k) => spot(el('div', 'stone', wheelIn), k, WHEEL.stones));
  // (and the stones are no larger than there is room for, where there are many keys)
  wheelBox.style.setProperty('--stone', Math.min(5, ((Math.PI * 2 * WHEEL.stones) / bar.length) * 0.8).toFixed(2));
  const slip = el('div', 'slip', wheelIn), saying = el('div', 'note', slip), more = el('div', 'note red', slip);
  /** What is on each key now, set on the wheel. */
  function keyed() { stones.forEach((s, k) => { s.innerHTML = ''; s.appendChild(medallion(spells[bar[k]], bar[k], art, null)); }); }
  /** What the slip under the wheel says: which key the light is on, and what becomes of the spell that is on it. */
  function speak() {
    const mine = bar.indexOf(wi);
    stones.forEach((s, k) => { s.classList.toggle('pick', k === pick); s.classList.toggle('own', k === mine); s.firstChild?.classList.toggle('on', k === pick); figures[k].classList.toggle('pick', k === pick); });
    // (A key's figure is set in the page's own lettering, in his writing too: it is to be read at a glance. A key
    // that is not a figure is called a key: "the - key".)
    const fig = (k) => { const b = el('b', '', null, keys[k]); return /\d/.test(keys[k]) ? [b] : ['the ', b, ' key']; };
    if (pick < 0) { saying.replaceChildren('which key?'); more.replaceChildren(...(mine < 0 ? [] : ['(it is on ', ...fig(mine), ' now.)'])); }
    else if (pick === mine) { saying.replaceChildren('on ', ...fig(pick), ' already.'); more.replaceChildren(); }
    else { saying.replaceChildren('on ', ...fig(pick), '.'); more.replaceChildren(...(mine < 0 ? [`${spells[bar[pick]].name} comes off.`] : [`${spells[bar[pick]].name} goes to `, ...fig(mine), '.'])); }
  }
  /** The wheel brought up round a spell (`i`), its middle on that spell where the window has room for all of it. `ask`: it is up to ask which key, and waits. */
  function wheelUp(i, cx, cy, ask = false) {
    const u = unit(), room = WHEEL.r * u + 6;
    wheelOn = true; asking = ask; armed = false; wi = i; pick = -1; byStick = false; home = { x: px, y: py };
    wx = Math.max(room, Math.min(innerWidth - room, cx)); wy = Math.max(room, Math.min(innerHeight - room - 6.4 * u, cy));
    wheelBox.style.transform = `translate(${wx.toFixed(1)}px, ${wy.toFixed(1)}px)`;
    shade.style.setProperty('--x', `${wx.toFixed(1)}px`); shade.style.setProperty('--y', `${wy.toFixed(1)}px`);
    wheelMid.innerHTML = ''; const m = medallion(spells[i], i, art, null); m.classList.add('on'); wheelMid.appendChild(m);
    speak();
    root.classList.add('wheeled'); tip.innerHTML = ask ? tips.ask : tips.wheel;
    // (the light goes to its middle, and comes back to where it was when the wheel is done with)
    px = wx; py = wy; place();
    heard('move');
  }
  /** The wheel put away, and the light back on the spell. */
  function wheelOff() {
    if (!wheelOn) return;
    wheelOn = false; asking = false; armed = false; root.classList.remove('wheeled'); tip.innerHTML = sticky ? tips.stay : tips.held;
    // (and a stick still pushed over moves nothing until it has been let go)
    px = home.x; py = home.y; place(); over = under(); stickHeld = byStick;
  }
  /**
   * The key the light is on is chosen: the spell is tied to it. If the wheel was asking (the spell was being taken
   * up), the book is shut with the spell in hand, and it is given back. Otherwise -1, and the book stays.
   */
  function chosen() {
    if (!wheelOn || pick < 0) return -1;
    const slot = pick, i = wi, taking = asking;
    wheelOff();
    if (bar[slot] !== i) tie(slot, i); else heard('back');
    return taking ? close(true) : -1;
  }
  /** The wheel put away with nothing tied. If it was asking, and nothing holds the book open, the book goes with it. */
  function refused() {
    if (!wheelOn) return;
    const taking = asking;
    wheelOff(); heard('back');
    if (taking && !sticky && !was) close(false);
  }
  /** A spell is being taken up: the wheel comes up round it, where it is in his list, to ask which key (the one it is on now marked). `pressed`: by a button still down. */
  function ask(i, pressed = false) {
    if (wheelOn && wi === i) { asking = true; tip.innerHTML = tips.ask; } else { const t = over?.i === i ? over : targets.find((t) => t.i === i); wheelUp(i, t?.cx ?? px, t?.cy ?? py, true); }
    armed = pressed;
  }
  keyed();

  // ---- on a pad: no light to steer. The spells of his list are stepped through, and a key is chosen on the ribbons. ----
  /** The light, and his study, put on a spell of the list (the leaf turned to where it is). */
  function focus(i, sound = true) {
    if (!spells[i]) return;
    const lf = Math.floor(i / per);
    if (lf !== leaf) { leaf = lf; lastLeaf = clock; list(); measure(); if (sound) heard('choose'); }
    const r = entries.get(i)?.med.getBoundingClientRect();
    if (r) { px = r.left + r.width * 0.62; py = r.top + r.height * 0.62; place(); }
    over = under(); moved = true; to(i, sound);
  }
  /** A step from the spell the study is of to the next one that way in his list: along its row, up or down a row, and off the end of a row on to the next leaf. */
  function hop(dx, dy) {
    const i = spells[at] ? at : leaf * per, k = i % per, col = k % ACROSS;
    let to_ = i;
    if (dx > 0) to_ = col < ACROSS - 1 || leaf < leaves - 1 ? i + 1 : i;
    else if (dx < 0) to_ = col > 0 || leaf > 0 ? i - 1 : i;
    else if (dy > 0) to_ = k + ACROSS < per ? Math.min(i + ACROSS, Math.min(n, (Math.floor(i / per) + 1) * per) - 1) : i;
    else if (dy < 0) to_ = k - ACROSS >= 0 ? i - ACROSS : i;
    // (down from the row above the last, where the last is a short one: to the last spell there is, if that is a row down)
    if (dy > 0 && Math.floor((to_ % per) / ACROSS) === Math.floor(k / ACROSS)) to_ = i;
    if (to_ !== i && to_ >= 0 && to_ < n) focus(to_);
  }
  /** What the ribbons show while a key is chosen: the one the choice is on let down, and under the book what will come of it. */
  function keyShow() {
    const i = keying.i, mine = bar.indexOf(i), b = (k) => `<b>${keys[k]}</b>`;
    hung.forEach((h, k) => h.el.classList.toggle('pick', k === slot));
    keyNote.innerHTML = slot === mine ? `${spells[i].name} is on ${b(slot)} already<span class="sub">nothing changes</span>` : `${spells[i].name} on ${b(slot)}<span class="sub">${mine < 0 ? `${spells[bar[slot]].name} comes off` : `${spells[bar[slot]].name} goes to ${b(mine)}`}</span>`;
    keyNote.innerHTML += `<span class="how">${tips.key}</span>`;
  }
  /** A spell is to be given a key: the choice begins on the key it has, or on the key of the spell in hand. `taking`: it is being taken up by this. */
  function keyOn(i, taking) {
    keying = { i, taking };
    slot = Math.max(0, bar.indexOf(i) >= 0 ? bar.indexOf(i) : bar.indexOf(hand));
    root.classList.add('keying'); tip.innerHTML = tips.key;
    keyShow(); heard('move');
  }
  function keyOff() {
    if (!keying) return;
    keying = null; root.classList.remove('keying'); for (const h of hung) h.el.classList.remove('pick');
    tip.innerHTML = sticky ? tips.stay : tips.held;
  }
  /** Yes to the key the choice is on: the spell is tied there. If it was being taken up, the book is shut with it in hand, and it is given back. */
  function keyYes() {
    const { i, taking } = keying, k = slot;
    keyOff();
    if (bar[k] !== i) tie(k, i); else heard('back');
    if (taking) { at = i; return close(true); }
    focus(i, false);
    return -1;
  }

  // ---- what will not stay on the paper: motes of magic rising out of the book, and runes lifting off his circle ----
  { let seed = 7; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let k = 0; k < 16; k++) { const m = el('div', 'mote', magic); m.style.cssText = `left:${(4 + 92 * dice()).toFixed(1)}%;top:${(16 + 74 * dice()).toFixed(1)}%;--d:${(8 + 9 * dice()).toFixed(1)}s;--w:${(-17 * dice()).toFixed(1)}s;--x:${(-3 + 6 * dice()).toFixed(1)}vh;--o:${(0.4 + 0.5 * dice()).toFixed(2)}`; }
    for (let k = 0; k < 6; k++) { const lift = el('div', 'lift', magic), cv = el('canvas', '', lift), g = cv.getContext('2d'); cv.width = cv.height = 56; if (runes && g) { letter(g, Math.floor(dice() * 32), 28, 28, 56); inkIn(g, '#b9780c'); } lift.style.cssText = `left:${(84 + 6 * dice()).toFixed(1)}%;top:${(22 + 5 * dice()).toFixed(1)}%;--d:${(5.5 + 3 * dice()).toFixed(1)}s;--w:${(-8 * dice()).toFixed(1)}s;--x:${(-2.5 + 5 * dice()).toFixed(1)}vh;--r:${(-30 + 60 * dice()).toFixed(0)}deg`; } }

  hang();
  root.hidden = true;
  // (his hand: until it has come, and where it never does, he writes in the page's own lettering)
  try { const face = new FontFace(HAND, `url(${pictures}${HAND_FILE})`, { sizeAdjust: HAND_SIZE }); document.fonts.add(face); face.load().then(() => { relay(); written = 1; draw(); }, () => {}); } catch { /* never mind */ }
  return {
    get shown() { return shown; },
    /** The spell the point of light is on, or was last on: the one his study is of. */
    get at() { return at; },
    /** Whether it stays up by itself (Tab was only struck), to be chosen from by a click. */
    get sticky() { return sticky; },
    /** How fast the world goes: all but stopped while the book is up. */
    get pace() { return pace; },
    /** Where the point of light is, in the window. */
    get point() { return { x: px, y: py }; },
    /** Whether the runes are written with his pen (they are the world's, as they are cut, where a page will not give up its pixels). */
    get penned() { return Boolean(runes) && runes !== atlas; },
    /** Which leaf of his list is open, and how many there are. */
    get leaf() { return leaf; }, leaves,
    open, close, turn,
    /**
     * A click. On a way on or back in his list, the leaf is turned. Otherwise it is the spell the light was last on
     * that is meant, on a key or not: the wheel of keys comes up round it and asks which, and a click on a key of that
     * ties it there (or, its own, leaves it) and takes it up, and a click off every key is never mind. -1 wherever
     * nothing is taken.
     */
    take() {
      if (!shown) return -1;
      if (wheelOn) { if (!asking) return -1; armed = false; if (pick >= 0) return chosen(); refused(); return -1; }
      if (over?.by) { turn(over.by); return -1; }
      if (spells[at]) { ask(at, true); return -1; }
      return -1;
    },
    /** The button of that click let go. If it was held on from the spell to a key of the wheel that asked, that key is chosen, as `take` gives back. */
    lift() { if (!(wheelOn && asking && armed)) return -1; armed = false; return pick >= 0 ? chosen() : -1; },
    /** A number key, with the book up: the spell the wheel of keys is round is tied to that key, as if it were chosen there; with no wheel up, the spell pointed at is, and the book stays. Gives back a spell taken up by it, or -1. */
    key(n) {
      if (!shown || !(n >= 0 && n < bar.length)) return -1;
      if (wheelOn) { pick = n; return chosen(); }
      if (spells[at] && bar[n] !== at) tie(n, at);
      return -1;
    },
    /** Whether the wheel of keys is up to ask which key, and waits. Then `choose` is yes to the key the light is on (and gives back the spell taken up), and `refuse` is never mind. */
    get asking() { return wheelOn && asking; },
    choose() { return wheelOn && asking ? chosen() : -1; },
    refuse() { refused(); },
    /**
     * A pad, each frame. `nav`: a step ({ x, y }, one of them -1 or 1), or nothing; `ok`, `back`, `alt`: the bottom,
     * the right and the left one of its four, struck; `leaf`: a shoulder struck, back or on. In his list a step
     * moves to the next spell that way, `ok` asks which key for the one the study is of, on the ribbons (the
     * key it is on now first), and yes there ties it and takes it up, `alt` asks which key it is to be on and leaves the book up, `back` shuts the book. Asked which key,
     * a step left or right moves along the ribbons, `ok` is yes and `back` never mind. Gives back a spell taken up, or -1.
     */
    pad({ nav = null, ok = false, back = false, alt = false, leaf: by = 0 } = {}) {
      if (!shown) return -1;
      // (the wheel of keys, brought up with the mouse: yes and never mind, as they were)
      if (wheelOn) { if (asking && ok) return chosen(); if (asking && back) refused(); return -1; }
      if (keying) {
        if (nav?.x) { slot = (slot + nav.x + bar.length) % bar.length; keyShow(); if (clock - lastMove > 0.04) { lastMove = clock; heard('move'); } }
        if (ok) return keyYes();
        if (back || alt) { const i = keying.i; keyOff(); heard('back'); focus(i, false); }
        return -1;
      }
      if (by) { const was = leaf; turn(by); if (leaf !== was) focus(Math.min(n - 1, leaf * per + (spells[at] ? at % per : 0)), false); }
      if (nav) hop(nav.x, nav.y);
      if (ok) { if (spells[at]) keyOn(at, true); return -1; }
      if (alt && spells[at]) keyOn(at, false);
      else if (back) close(false);
      return -1;
    },
    /** Whether a key is being chosen on the ribbons, and which the choice is on. */
    get keying() { return Boolean(keying); }, get slot() { return keying ? slot : -1; },
    /** Shut, and never mind: nothing is taken. */
    drop() { close(false); return -1; },
    /** What is carried has changed: the ribbons, and the keys marked in his list and his study. */
    set(to) {
      // (a spell pointed at on its ribbon may have gone to another ribbon by this: the light goes with it)
      const ribbon = shown && !wheelOn && over?.hung && over.i === at;
      keyOff(); bar = [...to]; hang(); keyed();
      if (!shown) return;
      wheelOff();
      const i = at; list(); at = -1; this.show(i, true); measure();
      if (ribbon) { const r = hung.find((h) => h.i === i)?.med.getBoundingClientRect(); if (r) { px = r.left + r.width * 0.56; py = r.top + r.height * 0.56; place(); } }
      over = under(); heard('choose');
    },
    /** The spell the point of light is on now, where the wheel of keys would come up: -1 if it is on none, or the wheel is up already. */
    get pointed() { return shown && !wheelOn && over?.i !== undefined ? over.i : -1; },
    /** Whether the wheel of keys is up, and the key the light is on in it (0 to 9 as the bar counts them; -1, none). */
    get wheeled() { return wheelOn; }, get picked() { return wheelOn ? pick : -1; },
    /**
     * The wheel of keys held up, each frame. `down`: what holds it is down (the right button; a trigger of a pad).
     * It comes up round the spell the light is on, and let go with the light on a key the spell is tied there. If
     * the wheel is up asking, what would hold it, struck, is yes to the key the light is on. Gives back a spell
     * taken up by that, or -1.
     */
    wheel(down) {
      const struck = down && !wheelWas, let_ = !down && wheelWas;
      wheelWas = down;
      if (!shown) return -1;
      if (wheelOn && asking) return struck && pick >= 0 ? chosen() : -1;
      if (struck && !wheelOn && over?.i !== undefined) wheelUp(over.i, over.cx, over.cy);
      else if (let_ && wheelOn) { if (pick >= 0) chosen(); else refused(); }
      return -1;
    },
    /**
     * Each frame while it may be opened. `down`: what holds it open is down; `hit`: Tab was struck this frame;
     * `hand`: the spell in hand. Gives back the spell just chosen, or -1.
     */
    hold(down, hit, hand, dt) {
      let took = -1;
      const struck = hit || (down && !was);
      was = down;
      // (opened by a key struck, it stays: it is shut by the key again, and nothing is taken by that)
      if (!shown) { if (!struck) return -1; open(hand, !(hit && !down)); byKey = Boolean(hit); if (sticky) return -1; }
      // (left up to be read, or waiting to be told which key: it is shut by what opened it, and nothing is taken by that)
      else if (sticky || (wheelOn && asking)) { if (struck) close(false); return -1; }
      if (down) heldFor += dt;
      // (let go: what is pointed at is taken; unless Tab was only tapped, and then the book stays to be read)
      else if (byKey && heldFor < TAP && !moved) { sticky = true; tip.innerHTML = tips.stay; }
      // (let go on a spell: the wheel of keys comes up, and asks which; off every spell, nothing is taken)
      else if (spells[at]) ask(at);
      else close(false);
      return took;
    },
    /**
     * The pointing. `dx`, `dy`: how far the mouse has gone this frame; `stick`: where a pad's right stick is held,
     * if one is. True while the book is up: the look is the book's then, and the view holds still.
     */
    steer(dx, dy, stick, dt = 0) {
      if (!shown) return false;
      // (The wheel of keys up: a stick pushed over points straight at a key, and comes back to the middle let go;
      // the mouse moves the light as ever. Past the middle, the light is on whichever key it is nearest the way of:
      // however far, while the wheel is held (a flick goes where it likes); but where it waits to be clicked, only
      // on the wheel itself, so that a click anywhere else is never mind.)
      if (wheelOn) {
        const u = unit(), push = stick ? Math.hypot(stick.x, stick.y) : 0;
        if (push > 0.3) { px = wx + stick.x * WHEEL.stones * u; py = wy + stick.y * WHEEL.stones * u; byStick = true; } else if (byStick) { px = wx; py = wy; byStick = false; }
        px = Math.max(4, Math.min(innerWidth - 4, px + dx)); py = Math.max(4, Math.min(innerHeight - 4, py + dy));
        place();
        const ax = px - wx, ay = py - wy, far = Math.hypot(ax, ay), on = far > WHEEL.dead * u && (!asking || armed || far < WHEEL.r * 1.04 * u) ? ((Math.round(((Math.atan2(ay, ax) * 180) / Math.PI + 90) / TURN) % bar.length) + bar.length) % bar.length : -1;
        if (on !== pick) { pick = on; speak(); if (pick >= 0 && clock - lastMove > 0.04) { lastMove = clock; heard('move'); } }
        return true;
      }
      if (stickHeld && !(stick && Math.hypot(stick.x, stick.y) > 0.25)) stickHeld = false;
      if (stick && !stickHeld && Math.hypot(stick.x, stick.y) > 0.2) { dx += stick.x * STICK * innerHeight * dt; dy += stick.y * STICK * innerHeight * dt; }
      px = Math.max(4, Math.min(innerWidth - 4, px + dx)); py = Math.max(4, Math.min(innerHeight - 4, py + dy));
      place();
      over = under();
      if (over && over.i !== undefined && over.i !== at) { moved = true; to(over.i); }
      return true;
    },
    /** A spell taken up some other way while the book is up: it is the one his study is of. */
    show(i, quiet = false) { if (shown && i !== at) { moved = true; to(i, !quiet); } },
    /** What is in hand to play with, 'keys' or 'pad', and what is said under the book for each way of choosing. */
    told(as, held, stay, wheel = tips.wheel, ask = tips.ask, key = tips.key) { device = as === 'pad' ? 'pad' : 'keys'; tips.held = held; tips.stay = stay; tips.wheel = wheel; tips.ask = ask; tips.key = key; if (shown) { tip.innerHTML = keying ? key : wheelOn ? (asking ? ask : wheel) : sticky ? stay : held; const i = at; at = -1; to(i, false); } },
    /** Each frame, by the clock on the wall. */
    update(dt) {
      pace += ((shown ? SLOW : 1) - pace) * Math.min(1, dt * (shown ? 16 : 9));
      if (!shown) return;
      clock += dt; turned += dt * 0.5;
      written = Math.min(1, written + dt / 0.7);
      draw();
    },
    resize() { if (shown) { wheelOff(); keyOff(); px = Math.min(px, innerWidth - 4); py = Math.min(py, innerHeight - 4); place(); relay(); written = 1; draw(); } },
    /**
     * While the game loads, under its cover: the book is laid out and painted, and its circle drawn, once. A page
     * and a card build a thing the first time it is really drawn, and that is not to be the first time the book is
     * asked for. Called with true, and with false as they begin.
     */
    warm(on) {
      if (shown) return;
      root.hidden = !on; root.classList.toggle('up', on);
      if (!on) { at = -1; return; }
      leaf = 0; list(); to(bar[0], false); written = 1; draw();
    },
  };
}

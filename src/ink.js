// The ink kit: one pen for the whole interface. Every stroke the HUD draws (his band, your life, the readiness ring,
// rules, glyph marks) goes through here, so all of it reads as made by the same hand as the spellbook.
// A stroke has an entry taper, a body that breathes a little, and a nib at its end, a touch heavier and irregular;
// for a bar that nib is the depletion edge. Strokes are seeded: an element keeps its seed, so the same stroke always
// has the same wobble and nothing boils from frame to frame. Callers set ctx.fillStyle (and any DPR scale).

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// smooth seeded value noise in [-1, 1]; freq is per pixel
export function wobble(seed, freq = 1 / 12) {
  const r = rng(seed), v = Array.from({ length: 64 }, () => r() * 2 - 1);
  return (x) => {
    const t = x * freq, i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f);
    const a = v[((i % 64) + 64) % 64], b = v[(((i + 1) % 64) + 64) % 64];
    return a + (b - a) * s;
  };
}

const PEN = { w: 3, taper: 7, nib: 1.5, jitter: 0.5, seed: 1, step: 1, blot: true, dry: 0, bristles: 0, end: 0, chisel: 0 };

// Fill one pen stroke along a polyline [[x, y], ...]. Options:
//   w       body width in px
//   taper   px over which the stroke swells from 35% to full width at its start
//   nib     px of extra weight gathered over the last few px, and the blot at the end
//   jitter  ± px of width variation along the body (seeded, static)
//   seed    the element's seed
//   blot    false to end without the nib's blot (a stroke that continues under something else)
//   dry     0 (default) a full stroke; 0..1 a dry brush: one continuous stroke (never a gap through it) whose pressure
//           breathes along its length and whose two edges fray where the outer bristles skipped; more of both toward 1.
//           Seeded and static like the rest; a dry stroke has no blot.
//   bristles how fine the fray is (0: the default grain; more bristles, a finer fray)
//   end     0 (default) the stroke ends at full weight; else px over which it tapers away to a point (the brush lifted)
//   chisel  0 (default); else px over which the end is cut on a slant, from the lower edge up to the upper (a broad
//           nib's cut end, in place of the round blot)
export function inkPath(ctx, pts, opts = {}) {
  const o = { ...PEN, ...opts };
  if (!pts || pts.length < 2) return;
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(L); total += L;
  }
  if (total < 0.5) return;
  const n = Math.max(2, Math.ceil(total / o.step));
  const S = [];
  let seg = 0, start = 0;
  for (let k = 0; k <= n; k++) {
    const d = (k / n) * total;
    while (seg < segs.length - 1 && d > start + segs[seg]) { start += segs[seg]; seg++; }
    const a = pts[seg], b = pts[seg + 1], L = segs[seg] || 1, f = Math.min(1, (d - start) / L);
    const tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L;
    S.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -ty, tx, d]);
  }
  const wob = wobble(o.seed), drift = wobble(o.seed * 7 + 3, 1 / 5);
  const reach = o.nib * 2.5;
  const width = (d) => {
    const into = Math.min(1, d / Math.max(0.01, o.taper)), swell = 0.35 + 0.65 * into * into * (3 - 2 * into);
    const left = total - d, heavy = left < reach ? (o.nib / o.w) * (1 - left / reach) : 0;
    const lift = o.end > 0 && left < o.end ? 0.12 + 0.88 * smooth(left / o.end) : 1;
    return Math.max(0.3, (o.w * swell * (1 + heavy) + o.jitter * wob(d)) * lift);
  };
  if (o.dry > 0) { dryPath(ctx, S, width, drift, o); return; }
  // (the chisel: over its last px the lower edge climbs to the upper, so the end is a slanted cut with its point on top)
  const cut = (d) => (o.chisel > 0 ? 2 * Math.min(1, (total - d) / o.chisel) - 1 : 1);
  ctx.beginPath();
  for (const [x, y, nx, ny, d] of S) { const h = width(d) / 2, c = 0.25 * o.jitter * drift(d); ctx.lineTo(x + nx * (h + c), y + ny * (h + c)); }
  for (let i = S.length - 1; i >= 0; i--) { const [x, y, nx, ny, d] = S[i], h = width(d) / 2 * cut(d), c = 0.25 * o.jitter * drift(d); ctx.lineTo(x - nx * (h - c), y - ny * (h - c)); }
  ctx.closePath();
  ctx.fill();
  if (o.blot && o.nib > 0 && !o.chisel && !o.end) {
    const [ex, ey] = S[S.length - 1], r = rng(o.seed * 13 + 5), bw = width(total) * 0.42 + o.nib * 0.2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, bw * (1 + 0.2 * r()), bw * (0.85 + 0.2 * r()), r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

// (the dry brush: one outline, so never a gap or a step through it. The pressure breathes slowly along it (the whole
// width), and each edge frays on its own, quick and fine where the outer bristles skipped and slower where the brush
// rolled; an edge never comes in past a quarter of the half-width, so the stroke never closes)
function dryPath(ctx, S, width, drift, o) {
  const d = Math.min(1, o.dry), grain = o.bristles ? Math.max(1.6, 4.4 - 0.12 * o.bristles) : 3.4;
  const press = wobble(o.seed * 17 + 3, 1 / 38), up = wobble(o.seed * 29 + 11, 1 / grain), dn = wobble(o.seed * 43 + 5, 1 / (grain * 1.1));
  const up2 = wobble(o.seed * 53 + 1, 1 / 11), dn2 = wobble(o.seed * 59 + 9, 1 / 13);
  const edge = (f, f2, dd) => Math.max(0.25, 1 - d * (0.3 * (0.5 + 0.5 * f(dd)) + 0.2 * (0.5 + 0.5 * f2(dd))));
  const half = (dd) => (width(dd) / 2) * (1 - 0.3 * d * (0.5 + 0.5 * press(dd)));
  ctx.beginPath();
  for (const [x, y, nx, ny, dd] of S) { const h = half(dd) * edge(up, up2, dd), c = 0.25 * o.jitter * drift(dd); ctx.lineTo(x + nx * (h + c), y + ny * (h + c)); }
  for (let i = S.length - 1; i >= 0; i--) { const [x, y, nx, ny, dd] = S[i], h = half(dd) * edge(dn, dn2, dd), c = 0.25 * o.jitter * drift(dd); ctx.lineTo(x - nx * (h - c), y - ny * (h - c)); }
  ctx.closePath();
  ctx.fill();
}

// A stroke along a circle, from angle a0 to a1 (radians, canvas convention: 0 is +x, positive is clockwise on screen;
// twelve o'clock is -PI/2). For a ring that reads as drawn, start a little before twelve and let the end overlap it.
export function inkArc(ctx, cx, cy, r, a0, a1, opts = {}) {
  const span = a1 - a0, n = Math.max(2, Math.ceil(Math.abs(span) * r / 2));
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (span * i) / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  inkPath(ctx, pts, opts);
}

// A straight rule from (x0, y) to (x1, y): the bars and dividers.
export function inkRule(ctx, x0, x1, y, opts = {}) {
  inkPath(ctx, [[x0, y], [x1, y]], opts);
}

// ---- the materials: the ink front, the wash, the ash (each made once, the first time it is asked for, and kept) ----
// The same three serve every place that writes on the scene: words ink in behind the front, sit on the wash, and
// crumble into the ash. Each is a canvas: draw it, or take `inkURL(name)` for CSS (a mask, or a background).

const made = new Map();
const keep = (key, f) => { if (!made.has(key)) made.set(key, f()); return made.get(key); };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pen2d = (c) => c.getContext('2d', { willReadFrequently: true });
/** A material as a data URL, for CSS (`inkURL('front')`, `inkURL('wash')`, `inkURL('band')`). */
export function inkURL(name) { return keep(`url:${name}`, () => ({ front: inkFront, wash: () => inkWash('lens'), band: () => inkWash('band') })[name]().toDataURL('image/png')); }

// (a soft box blur of an alpha field, in place: rows, then columns; `wrapY` for a tile that repeats down)
function soften(a, w, h, r, wrapY = false) {
  const t = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[y * w + Math.min(w - 1, Math.max(0, x + k))]; t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) { const yy = wrapY ? (y + k + h) % h : Math.min(h - 1, Math.max(0, y + k)); s += t[yy * w + x]; } a[y * w + x] = s / n; }
}
const toAlpha = (g, w, h) => { const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; return a; };
const fromAlpha = (g, w, h, a, rgb) => { const img = g.createImageData(w, h); for (let i = 0; i < a.length; i++) { img.data[i * 4] = rgb[0]; img.data[i * 4 + 1] = rgb[1]; img.data[i * 4 + 2] = rgb[2]; img.data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, a[i]))); } g.putImageData(img, 0, 0); };

// The ink front: how wet ink arrives. A tile FRONT.w x FRONT.h (in u, the HUD's unit), opaque at its left, the edge
// near FRONT.base of its width: a slow lean, then fibres run ahead along the stroke (left to right), each 0.3-0.9u
// long (3-6 px at 1080p, a few longer) and about a pixel thick, tapering to a point, a few broken off ahead of the
// rest; a pixel's feather on all of it. It repeats down without a seam. Slid from left to right (with solid ink
// behind it, up to FRONT.solid of its width) it inks a word in; slid back from the right, it takes one away.
export const FRONT = { w: 5, h: 12, base: 0.35, solid: 0.12, lip: 0.3 };
export function inkFront() {
  return keep('front', () => {
    const P = 32, W = FRONT.w * P, H = FRONT.h * P, c = sheet(W, H), g = pen2d(c), r = rng(9173);
    const ph = [r() * 6.283, r() * 6.283, r() * 6.283], wave = (y, k, p) => Math.sin((y / H) * Math.PI * 2 * k + p);
    const base = (y) => FRONT.base * W + P * (0.3 * wave(y, 1, ph[0]) + 0.16 * wave(y, 3, ph[1]) + 0.08 * wave(y, 7, ph[2]));
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(0, -1); for (let y = 0; y <= H; y += 2) g.lineTo(base(y), y); g.lineTo(base(H), H + 1); g.lineTo(0, H + 1); g.closePath(); g.fill();
    const fibre = (x, y, len, th, a, bend) => {
      g.globalAlpha = a;
      for (const dy of [-H, 0, H]) {
        const yy = y + dy; if (yy < -th - 4 || yy > H + th + 4) continue;
        g.beginPath(); g.moveTo(x, yy - th / 2);
        g.quadraticCurveTo(x + len * 0.55, yy - th * 0.42 + bend * 0.5, x + len, yy + bend);
        g.quadraticCurveTo(x + len * 0.55, yy + th * 0.42 + bend * 0.5, x, yy + th / 2);
        g.closePath(); g.fill();
      }
    };
    const n = Math.round(FRONT.h / 0.06);
    for (let i = 0; i < n; i++) {
      const y = r() * H, long = r() < 0.14, loose = r() < 0.18;
      const len = P * (long ? 0.75 + 0.35 * r() : 0.35 + 0.35 * r()), th = P * (0.08 + 0.07 * r()), bend = (r() - 0.5) * th * 0.8;
      const x = loose ? base(y) + P * (0.1 + 0.4 * r()) : base(y) - P * (0.05 + 0.2 * r());
      fibre(x, y, loose ? len * 0.6 : len, loose ? th * 0.85 : th, loose ? 0.55 + 0.3 * r() : 0.85 + 0.15 * r(), bend);
    }
    g.globalAlpha = 1;
    const a = toAlpha(g, W, H); soften(a, W, H, 1, true);
    fromAlpha(g, W, H, a, [255, 255, 255]);
    return c;
  });
}

// The wash: ink laid on with a broad brush, never a blur. A horizontal stroke with a firm core and edges that break
// into the brush's bristle tracks (long horizontal streaks, more of them dry toward the edge), its two ends breaking up
// the same way where the bristles lifted at different points. Ink-coloured; its alpha is the shape (use it as a mask
// to tint it). 'lens': under a line of text (the core its middle third, the text's height); 'band': across the frame
// for a ceremony (the core 5/11 of its height, 3/11 of brushed feather each side, the ends a few percent of its width).
export function inkWash(kind = 'lens') {
  return keep(`wash:${kind}`, () => {
    const band = kind === 'band', W = band ? 1024 : 768, H = band ? 88 : 112, c = sheet(W, H), g = pen2d(c), r = rng(band ? 4127 : 6581);
    const core = band ? 5 / 11 : 0.4, endZ = band ? 0.07 : 0.34, a = new Float32Array(W * H);
    let y = 0;
    while (y < H) {
      const bh = 1 + Math.floor(r() * 2.4), sd = Math.floor(r() * 1e6), streak = wobble(sd, 1 / (22 + 70 * r())), grain = wobble(sd + 7, 1 / (5 + 6 * r()));
      const s = 0.62 + 0.38 * r(), x0 = r() * (band ? 0.035 : 0.07), x1 = 1 - r() * (band ? 0.035 : 0.07), cb = core + (r() - 0.5) * (band ? 0.1 : 0.16);
      for (let k = 0; k < bh && y < H; k++, y++) {
        // (each bristle's core ends at its own height, so the core has no ruled edge, only the brush's)
        const v = Math.abs((y + 0.5) / H - 0.5) * 2, out = Math.max(0, (v - core) / (1 - core));
        const C = 1 - smooth((v - cb + 0.1) / 0.24), F = 1 - smooth(out), thr = 0.38 + 0.42 * out;
        for (let x = 0; x < W; x++) {
          const t = (x / W - x0) / (x1 - x0); if (t <= 0 || t >= 1) continue;
          const m = Math.min(t, 1 - t), q = 1 - Math.min(1, m / endZ);
          const n = 0.5 + 0.5 * streak(x) * 0.8 + 0.1 * grain(x), wet = smooth((n - thr) / 0.18 + 0.5);
          const body = C * (0.9 + 0.1 * n) + (1 - C) * F * wet * s;
          const env = smooth(m / endZ) * (1 - q * q * (1 - smooth((n - 0.3 - 0.4 * q) / 0.15 + 0.5)));
          a[y * W + x] = body * env;
        }
      }
    }
    soften(a, W, H, 1);
    fromAlpha(g, W, H, a, [14, 16, 22]);
    return c;
  });
}

// The ash: flakes for a word that crumbles. `kinds` shapes, each an irregular, slightly long shard of four to seven
// corners with a soft edge, made once in each of `colours` ([[r, g, b], ...]); `ashFlakes(colours)[colour][shape]`
// is a canvas to draw at the flake's size (it fills its square, the flake about two thirds of it).
export function ashFlakes(colours, kinds = 8) {
  return keep(`ash:${colours.map((c) => c.join('.')).join('|')}:${kinds}`, () => {
    const S = 20, r = rng(2741), shapes = [];
    for (let k = 0; k < kinds; k++) {
      const c = sheet(S, S), g = pen2d(c), n = 4 + Math.floor(r() * 4), long = 1 + 0.7 * r(), turn = r() * Math.PI;
      g.translate(S / 2, S / 2); g.rotate(turn); g.fillStyle = '#fff'; g.beginPath();
      for (let j = 0; j < n; j++) { const an = ((j + 0.3 * (r() - 0.5)) / n) * Math.PI * 2, rad = (0.5 + 0.5 * r()) * S * 0.3; g.lineTo(Math.cos(an) * rad * long, Math.sin(an) * rad); }
      g.closePath(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
      const a = toAlpha(g, S, S); soften(a, S, S, 1);
      shapes.push(a);
    }
    return colours.map((rgb) => shapes.map((a) => { const c = sheet(S, S); fromAlpha(pen2d(c), S, S, a, rgb); return c; }));
  });
}

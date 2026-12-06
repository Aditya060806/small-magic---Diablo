// The last two seconds again, at a quarter speed (/ in the Gym): what was on screen, frame by frame, as it was seen.
//
// Not a re-simulation (the fight is not deterministic, and rewinding it would change it): the picture itself. Each
// frame drawn is copied, small, into a ring of 2D canvases right after it is rendered (before the browser shows
// it, so the WebGL buffer is still there). Opened, the ring plays in an overlay at 0.25× of the time it was recorded
// in (a moment that took 0.4 s takes 1.6 s), looping, with what the director fired marked on its timeline. The fight
// underneath all but stops while it is open.
//   /        open / close             , .   a frame back / on (and pause)          ;   0.25× / 0.1× / paused
// 120 frames of 480 px wide: about 60 MB of canvases, only in the Gym and only while `settings.replay` is on.
import { feelBus } from './bus.js';

export function createReplay({ director, source }) {
  const N = 120, W = 480;
  const ring = [], times = new Float64Array(N), marks = [];
  let n = 0, head = 0, lastAt = -1, open = false, el = null, view = null, info = null, play = 0, speed = 0.25, paused = false, raf = 0, prev = 0, H = 270;

  function ensure() {
    if (ring.length || typeof document === 'undefined') return;
    H = Math.round((W * (source.height || 9)) / (source.width || 16));
    for (let i = 0; i < N; i++) { const c = document.createElement('canvas'); c.width = W; c.height = H; ring.push({ c, g: c.getContext('2d', { alpha: false }) }); }
  }
  feelBus.on('feel:fired', (f) => { marks.push({ at: now(), text: `${f.event} · ${f.variant}` }); if (marks.length > 30) marks.shift(); });

  /** Right after each frame is rendered. At most 60 copies a second whatever the display's rate. */
  function grab() {
    if (open || !director.settings.replay || !director.on) return;
    const t = now();
    if (t - lastAt < 15.5) return;
    ensure(); if (!ring.length) return;
    lastAt = t;
    const s = ring[head];
    try { s.g.drawImage(source, 0, 0, W, H); } catch { return; }
    times[head] = t; head = (head + 1) % N; n = Math.min(N, n + 1);
  }
  // (the game's own time, in ms: the director's clock, which runs as the page does and stops with a paused tab)
  const now = () => director.clock * 1000;
  const at = (i) => (head - n + i + N) % N; // (the i-th oldest)

  function draw() {
    if (!open || !n) return;
    const t0 = times[at(0)], t1 = times[at(n - 1)];
    const want = t0 + play;
    let i = 0; while (i < n - 1 && times[at(i + 1)] <= want) i++;
    view.getContext('2d').drawImage(ring[at(i)].c, 0, 0, view.width, view.height);
    const ago = (times[at(i)] - t1) / 1000;
    const near = marks.filter((m) => m.at >= t0 - 50 && m.at <= t1 + 50).map((m) => `${((m.at - t1) / 1000).toFixed(2)} s ${m.text}`);
    const fired = marks.filter((m) => Math.abs(m.at - times[at(i)]) < 34).map((m) => m.text);
    info.textContent = `REPLAY  ${paused ? 'paused' : `${speed}×`}   frame ${i + 1}/${n}   ${ago.toFixed(3)} s${fired.length ? `   ◆ ${fired.join(', ')}` : ''}\n${near.join('   ·   ') || '(nothing fired in these two seconds)'}\n/ close   , . frame back / on   ; speed`;
    bar.style.width = `${(100 * (times[at(i)] - t0)) / Math.max(1, t1 - t0)}%`;
    ticks.innerHTML = '';
    for (const m of marks) if (m.at >= t0 && m.at <= t1) { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${(100 * (m.at - t0)) / Math.max(1, t1 - t0)}%;top:-4px;width:2px;height:12px;background:#e2e2e2`; ticks.append(d); }
  }
  let bar = null, ticks = null;
  function loop(now) {
    if (!open) return;
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    const span = n ? times[at(n - 1)] - times[at(0)] : 1;
    if (!paused) { play += dt * 1000 * speed; if (play > span + 250) play = 0; }
    draw();
    raf = requestAnimationFrame(loop);
  }
  function show() {
    if (!n) return;
    if (!el) {
      el = document.createElement('div');
      // (ui/hand) in the development layer's style (dev.js): its monospace and greys, square, hidden with the layer
      el.className = 'dev-over';
      el.style.cssText = 'position:fixed;inset:0;z-index:30;background:rgba(17,17,17,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;font:11px/1.4 ui-monospace,Consolas,monospace;color:#9a9a9a';
      view = document.createElement('canvas'); view.width = W * 2; view.height = H * 2;
      view.style.cssText = 'width:min(86vw,150vh);aspect-ratio:' + `${W}/${H}` + ';image-rendering:auto;border:1px solid #2a2a2a';
      const track = document.createElement('div'); track.style.cssText = 'position:relative;width:min(86vw,150vh);height:4px;background:#222';
      bar = document.createElement('div'); bar.style.cssText = 'height:100%;background:#9a9a9a';
      ticks = document.createElement('div'); ticks.style.cssText = 'position:absolute;inset:0';
      track.append(bar, ticks);
      info = document.createElement('div'); info.style.cssText = 'white-space:pre;text-align:center';
      el.append(view, track, info);
      document.body.append(el);
    }
    el.style.display = 'flex'; open = true; director.hold = true; paused = false;
    // (from 1.2 s before the last thing fired, if it is in the ring; else from the start)
    const t0 = times[at(0)], lastMark = marks.at(-1);
    play = lastMark && lastMark.at > t0 ? Math.max(0, lastMark.at - t0 - 1200) : 0;
    prev = performance.now(); raf = requestAnimationFrame(loop);
  }
  function hide() { open = false; director.hold = false; if (el) el.style.display = 'none'; cancelAnimationFrame(raf); n = 0; head = 0; }
  function stepFrame(d) {
    if (!open || !n) return;
    paused = true;
    const t0 = times[at(0)], want = t0 + play;
    let i = 0; while (i < n - 1 && times[at(i + 1)] <= want) i++;
    i = Math.max(0, Math.min(n - 1, i + d));
    play = times[at(i)] - t0 + 0.01;
  }
  return {
    grab,
    get open() { return open; },
    toggle() { if (open) hide(); else show(); },
    key(code) {
      if (!open) return false;
      if (code === 'Comma') stepFrame(-1); else if (code === 'Period') stepFrame(1);
      else if (code === 'Semicolon') { if (paused) { paused = false; speed = 0.25; } else if (speed === 0.25) speed = 0.1; else paused = true; }
      else return false;
      return true;
    },
    get frames() { return n; },
  };
}

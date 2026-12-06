// (ui/hand) The development layer: everything there for making the game and none of it for playing it. The frame
// rate, the quality the game chose, the why log (why.js), the Gym's drill line (feel/gym.js), the tuning panel
// (feel/panel.js) and the tools' few words (the VFX look, A/B, review speed, replay).
//
// It exists only with ?dev, ?gym, ?why (or ?feel, the lab's own flag): without one of them nothing here is made, and
// whatever asks for a place in it is given none. Its style is its own and never the game's: a fixed monospace at
// 11 px, #9a9a9a on #111 at 85%, square corners, one stack in the top-right corner, below his band (which reaches
// 16vh: the stack never covers it) and above the spell hand: where the stack would come down over the hand, it ends
// above how high the hand reaches now (--hand-top and --hand-right, set by hud.js: put away, or the set out while
// changing spell), and the tuning panel, last in it, gives up its height first and scrolls. ` (Backquote) hides or
// shows all of it at once; Shift+` still saves the why log.
const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const DEV = ['dev', 'gym', 'why', 'feel'].some((k) => q.has(k));

const CSS = `
#dev-stack { position: fixed; top: calc(16vh + 8px); right: 8px; z-index: 40; width: 360px; max-width: calc(100vw - 16px);
  /* (to the screen's foot, unless the hand is under it: then to above the hand; the last term is hugely negative
     exactly when the stack's left edge, 368px in, is left of the hand's right edge) */
  max-height: max(calc(var(--hand-top, 100vh) - 16vh - 16px), min(calc(84vh - 16px), calc((100vw - 368px - var(--hand-right, 0px)) * 1000)));
  display: flex; flex-direction: column; align-items: stretch; gap: 2px; overflow: hidden; pointer-events: none;
  font: 11px/1.4 ui-monospace, Consolas, 'Courier New', monospace; font-variant-numeric: tabular-nums; color: #9a9a9a; text-align: left; letter-spacing: 0; text-transform: none; }
#dev-stack > .dev-block { background: rgba(17, 17, 17, 0.85); padding: 4px 6px; border-radius: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
#dev-stack > .dev-block:empty, #dev-stack > .dev-block[hidden] { display: none; }
#dev-stack .dev-hi { color: #d6d6d6; }
#dev-stack .dev-lo { color: #6c6c6c; }
#dev-stack > .lil-gui.root { pointer-events: auto; width: 100%; max-height: 62vh; overflow-y: auto; flex: 0 1 auto; min-height: 0;
  --background-color: rgba(17, 17, 17, 0.85); --text-color: #9a9a9a; --title-background-color: #1b1b1b; --title-text-color: #c4c4c4;
  --widget-color: #2a2a2a; --hover-color: #333; --focus-color: #3d3d3d; --number-color: #c4c4c4; --string-color: #c4c4c4;
  --font-size: 11px; --input-font-size: 11px; --font-family: ui-monospace, Consolas, 'Courier New', monospace; --font-family-mono: ui-monospace, Consolas, monospace;
  --widget-border-radius: 0; --padding: 3px; --spacing: 3px; --widget-height: 18px; --title-height: 20px; }
body.dev-off #dev-stack, body.dev-off .dev-over { display: none !important; }
.dev-over { font: 11px/1.4 ui-monospace, Consolas, 'Courier New', monospace !important; color: #9a9a9a !important; }
`;

let stack = null, toastEl = null, toastT = 0;
const order = [];

/** The stack, made the first time it is asked for (null outside the development layer). */
export function devStack() {
  if (!DEV || typeof document === 'undefined') return null;
  if (stack) return stack;
  const style = document.createElement('style'); style.id = 'dev-style'; style.textContent = CSS; document.head.appendChild(style);
  stack = document.createElement('div'); stack.id = 'dev-stack'; document.body.appendChild(stack);
  addEventListener('keydown', (e) => { if (e.code === 'Backquote' && !e.shiftKey && !e.repeat) document.body.classList.toggle('dev-off'); });
  return stack;
}

/**
 * A block of the stack, kept in the order of `rank` (lower higher up): the frame rate 0, toasts 1, the Gym 2, the why
 * log 3, the tuning panel 9. Null outside the development layer: whoever asks must cope with having no place.
 */
export function devBlock(id, rank = 5, el = null) {
  const s = devStack();
  if (!s) return null;
  el ??= document.createElement('div');
  if (!el.classList.contains('lil-gui')) el.classList.add('dev-block');
  if (id) el.id = id;
  el.dataset.rank = String(rank);
  const after = order.find((o) => Number(o.dataset.rank) > rank && o.parentNode === s);
  s.insertBefore(el, after ?? null);
  order.push(el); order.sort((a, b) => Number(a.dataset.rank) - Number(b.dataset.rank));
  return el;
}

/** A few words for a moment, in the stack (and nothing at all outside the development layer). */
export function devToast(text, ms = 1600) {
  if (!DEV || typeof document === 'undefined') return;
  toastEl ??= devBlock('dev-toast', 1);
  if (!toastEl) return;
  toastEl.textContent = text; toastEl.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, ms);
}

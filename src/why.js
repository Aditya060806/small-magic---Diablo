// Why you were hurt: a small log of what reached whoever plays, and of what they asked for.
//
// It records every blow that reached them or was slipped: what it was, what warned of it and how long before it
// landed, and where their dash was at that moment. It also records every dash they asked for, whether taken or
// refused, and why. A playtest diagnostic, not part of the game.
//
// It is part of the development layer (dev.js, ui/hand): it is made only with ?why (shown from the start), ?gym or ?dev,
// in the layer's stack; Backquote (`) hides or shows the whole layer; Shift+Backquote saves the whole log as JSON.
// Everything kept is in `lab.why.entries`.
//
// Times are the page's own (real) time, which is what a person feels. A hit-stop or slow motion is lived through,
// not skipped.
import { devBlock } from './dev.js';

const real = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;
const f2 = (s) => (s < 0.995 ? s.toFixed(2) : s.toFixed(1));

/** What protects a dash, by who strikes (s). Set by the page, so a build says what its own dash does. */
export const SLIP_RULES = { perfect: 0.17, slip: { Orvane: 0.34, default: 0 }, peril: 'none' };

export function createWhy() {
  const entries = [], lines = [], listeners = new Set();
  const tells = new Map(), tellers = new Set(['Orvane']);
  let lastDash = null, lastRefused = null, shown = false, el = null, head = null, list = null, dirty = true;
  let charges = { n: 1, most: 1, wait: 0 };
  const tally = { hits: 0, damage: 0, perfect: 0, slips: 0, refused: 0, absorbed: 0, unwarned: 0 };
  const t0 = real();

  function push(e, line, tone) {
    e.t = +(real() - t0).toFixed(3);
    entries.push(e); if (entries.length > 3000) entries.shift();
    for (const fn of listeners) fn(e);
    if (line) { lines.push({ line, tone, at: real() }); if (lines.length > 9) lines.shift(); }
    dirty = true;
  }
  const slipFor = (by) => SLIP_RULES.slip[by] ?? SLIP_RULES.slip.default;

  /** How the dash stood at the instant a blow arrived. */
  function dashNote(by, peril) {
    const now = real();
    if (peril) return 'peril (red): the dash does not slip it where you stand; get out of it or jump it';
    if (lastRefused && now - lastRefused.at < 0.6) return `dash pressed ${f2(now - lastRefused.at)} s before but refused (${lastRefused.why})`;
    if (!lastDash || now - lastDash.at > 1.2) return 'no dash';
    const ago = now - lastDash.at, slip = slipFor(by);
    if (slip <= 0) return `dashed ${f2(ago)} s before: in this build the dash gives no protection against ${by}`;
    if (ago > slip) return `dashed ${f2(ago)} s before: too early (a slip lasts ${slip} s)`;
    return `dashed ${f2(ago)} s before (inside the slip; reached anyway)`;
  }
  function warnNote(by) {
    if (!tellers.has(by)) return `(${by}'s warnings are not logged)`;
    const w = tells.get(by);
    if (!w || real() - w.at > 1.6) { tally.unwarned++; return 'no warning in the 1.6 s before'; }
    return `warned ${f2(real() - w.at)} s before (${w.kind === 'peril' ? 'red ring' : 'glint'})`;
  }

  const api = {
    entries, tally,
    /** Told of every entry as it is kept (Boss Mode's tally, boss-mode.js); gives back what stops it. */
    listen(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get shown() { return shown; },
    /** A dash asked for: taken (`ok`), or refused and why. `n`/`most`: dashes left and how many are kept. `wait`: until the next. */
    dash({ ok, why: reason = '', n = 0, most = 1, wait = 0 } = {}) {
      charges = { n, most, wait };
      if (ok) { lastDash = { at: real() }; lastRefused = null; push({ type: 'dash', ok: true, n, most }, null); }
      else { lastRefused = { at: real(), why: reason }; tally.refused++; push({ type: 'dash', ok: false, why: reason, wait }, `· dash refused: ${reason}`, 'warn'); }
    },
    /** How many dashes are ready, each frame (for the pips). */
    charges(n, most, wait) { if (n !== charges.n || most !== charges.most) dirty = true; charges = { n, most, wait }; },
    /** A warning shown: `eta` is how long until it lands (world time), if known. */
    tell({ by = '?', kind = 'parry', eta = null, move = '' } = {}) {
      tells.set(by, { at: real(), kind, eta, move }); tellers.add(by);
      push({ type: 'tell', by, kind, eta, move }, null);
    },
    /** A blow met by the dash (guard.js): 'perfectDodge', 'dodge', or null. `ago`: the dash's age (s, world). */
    met({ by = '?', move = '', result = null, ago = null, peril = false, from = 'here' } = {}) {
      if (!result) return;
      const a = ago != null ? `${f2(ago)} s` : '?';
      if (result === 'perfectDodge') { tally.perfect++; push({ type: 'met', by, move, result, ago, peril, from }, `◆ PERFECT slip · ${move || by} · dashed ${a} before${from === 'start' ? ' (judged from where you dashed)' : ''}`, 'perfect'); }
      else { tally.slips++; push({ type: 'met', by, move, result, ago, peril }, `◇ slip · ${move || by} · dashed ${a} before (perfect needs ≤ ${SLIP_RULES.perfect} s)`, 'slip'); }
    },
    /** Slipped by the dash's protection in the player's own body (any striker). */
    slipped({ by = '?', move = '' } = {}) { tally.slips++; const ago = lastDash ? real() - lastDash.at : null; push({ type: 'slip', by, move, ago }, `◇ slip · ${move || by}${ago != null ? ` · dashed ${f2(ago)} s before` : ''}`, 'slip'); },
    /** A blow that reached them. `absorbed`: taken by the moment of grace after a hit (no harm). */
    hit({ by = '?', move = '', amount = 0, absorbed = false, peril = false, spark = false, felled = false } = {}) {
      if (absorbed) { tally.absorbed++; push({ type: 'absorbed', by, move, amount }, `· ${move || by} absorbed (0.6 s grace after a hit)`, 'dim'); return; }
      tally.hits++; tally.damage += amount;
      const d = dashNote(by, peril), w = warnNote(by);
      push({ type: 'hit', by, move, amount, peril, spark, felled, dash: d, warn: w }, `✗ ${move || by} −${Math.round(amount)}${spark ? ' (SPARK ×2.6)' : ''} · ${d} · ${w}`, 'hit');
      if (felled) push({ type: 'felled', by, move }, `☠ felled by ${by}: ${move}`, 'hit');
    },
    /** Anything else worth a line. */
    note(text, tone = 'dim', data = {}) { push({ type: 'note', text, ...data }, text, tone); },

    /** Puts it on the page (hidden unless `on`); Backquote toggles; Shift+Backquote saves. */
    mount(on = false) {
      if (el || typeof document === 'undefined') return;
      el = document.createElement('div');
      // (ui/hand) in the development layer's stack, in its style; nowhere at all in plain play
      if (!devBlock('why-log', 3, el)) { el = null; return; }
      head = document.createElement('div'); head.className = 'dev-hi'; head.style.marginBottom = '3px';
      list = document.createElement('div');
      el.append(head, list);
      addEventListener('keydown', (e) => {
        if (e.code !== 'Backquote') return;
        if (e.shiftKey) api.save(); // (plain Backquote is the whole layer's: dev.js)
      });
      api.show(on);
    },
    show(v) { shown = Boolean(v); if (el) el.style.display = shown ? 'block' : 'none'; dirty = true; },
    /** Redrawn when something changed (once a frame at most). */
    draw() {
      if (!shown || !el) return;
      const now = real();
      if (!dirty && !lines.some((l) => now - l.at < 0.25)) return;
      dirty = false;
      const pips = '●'.repeat(charges.n) + '○'.repeat(Math.max(0, charges.most - charges.n));
      head.textContent = `dash ${pips}${charges.n < charges.most && charges.wait > 0 ? ` (${charges.wait.toFixed(1)} s)` : ''}  ·  hits ${tally.hits} (−${Math.round(tally.damage)})  ·  perfect ${tally.perfect}  ·  slips ${tally.slips}  ·  refused ${tally.refused}  ·  unwarned ${tally.unwarned}   [\` hide · ⇧\` save]`;
      // (ui/hand) the layer's greys, never the game's colours: brighter for what hurt, darker for what did not matter
      const col = { hit: '#e2e2e2', perfect: '#ffffff', slip: '#bdbdbd', warn: '#c8c8c8', dim: '#6c6c6c', good: '#bdbdbd' };
      list.innerHTML = '';
      for (const l of lines) {
        const d = document.createElement('div');
        const age = now - l.at;
        d.style.cssText = `color:${col[l.tone] ?? '#9a9a9a'};opacity:${age < 8 ? 1 : 0.55}`;
        d.textContent = l.line;
        list.appendChild(d);
      }
    },
    /** The whole log, as a file. */
    save() {
      const blob = new Blob([JSON.stringify({ build: SLIP_RULES, tally, entries }, null, 1)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `small-magic-why-${new Date().toISOString().replace(/[:.]/g, '-')}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    clear() { entries.length = 0; lines.length = 0; tells.clear(); lastDash = lastRefused = null; for (const k in tally) tally[k] = 0; dirty = true; },
  };
  return api;
}

export const why = createWhy();

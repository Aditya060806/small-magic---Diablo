// The tuning panel for the feel director (\ in the Gym; Esc first, to have the mouse back). lil-gui comes with three's
// examples: no new dependency.
//   - Variants: which variant each moment plays, and its A/B pair (' in the Gym flips the drill's moment between them);
//   - Recipe: the live numbers of the moment's recipe in its variant (time scopes, envelopes, the snap on a counter,
//     the camera's kick, framing and lean, rumble), editable while it is felt;
//   - Settings: intensity, the clarity guard, reduce flashing and motion, rumble, the camera's caps and springs;
//   - Review: the whole Gym at 0.25× or 0.1× (; in the Gym), the replay of the last 2 s (/), fire any moment here;
//   - Guard: what the clarity guard is doing now, and what it held back (the last few, newest first).
// Every choice is kept in the browser (localStorage) and comes back next time; "copy tuning" puts the changed
// numbers on the clipboard as text to hand over; "reset tuning" goes back to the recipes as written.
import GUI from 'three/addons/libs/lil-gui.module.min.js';
import { MOMENTS, RECIPES } from './recipes.js';
import { devBlock, devStack, devToast } from '../dev.js'; // (ui/hand)

const REVIEW = [1, 0.25, 0.1];

export function createPanel({ director, here = () => ({}), anim = null /* (feel/anim) () => the Warden's body */ }) {
  let gui = null, recipeFolder = null, guardEl = null, shownM = null, timer = 0;
  const save = () => director.save();
  const S = director.settings;

  // (ui/hand) its few words go to the development layer's stack (dev.js), in its style
  const toast = (text) => devToast(text, 1400);

  function build() {
    // (ui/hand) at the foot of the development layer's stack, in its style (dev.js); as lil-gui places itself without one
    const stack = devStack();
    gui = new GUI({ title: 'Feel director', ...(stack ? { container: stack } : {}) });
    if (stack) devBlock(null, 9, gui.domElement); else gui.domElement.style.zIndex = 9;
    const s = gui.addFolder('Settings');
    s.add(S, 'intensity', 0, 2, 0.05).onChange(save);
    s.add(S, 'guard').name('clarity guard').onChange(save);
    s.add(S, 'guardGrey', 0, 1, 0.05).name('grey while warned').onChange(save);
    s.add(S, 'reduceFlashing').name('reduce flashing').onChange(save);
    s.add(S, 'reduceMotion').name('reduce motion').onChange(save);
    const h = s.addFolder('Rumble'); h.close();
    h.add(S, 'haptics').name('rumble').onChange(save);
    h.add(S, 'hapticK', 0, 2, 0.05).name('rumble strength').onChange(save);
    h.add(S, 'triggers').name('trigger motors (tier 2+)').onChange(save);
    const c = s.addFolder('Camera'); c.close();
    c.add(S, 'frame').name('frame him (perfect slip, break)').onChange(save);
    c.add(S, 'dashLean', 0, 3, 0.05).name('dash lean').onChange(save);
    c.add(S, 'dashFov', 0, 1.5, 0.05).name('dash widening').onChange(save);
    c.add(S, 'rotCap', 0.005, 0.08, 0.001).name('kick cap (rad)').onChange(save);
    c.add(S, 'posCap', 0.01, 0.3, 0.005).name('kick cap (m)').onChange(save);
    c.add(S, 'fovF', 0.5, 8, 0.1).name('FOV spring (Hz)').onChange(save);
    c.add(S, 'fovZ', 0.1, 1.5, 0.01).name('FOV damping').onChange(save);
    c.add(S, 'clearBody').name('keep out of her figure').onChange(save);

    // (feel/anim: the Warden's body: his moves on twos, his scarf on a spring, his acts at all)
    const A = anim?.();
    if (A) { const a = gui.addFolder('Warden body'); a.add(A.settings, 'on').name('feel moves'); a.add(A.settings, 'twos').name('on twos'); a.add(A.settings, 'scarf').name('scarf streams'); }

    const r = gui.addFolder('Review');
    r.add(S, 'review', REVIEW).name('Gym speed (;)').listen();
    r.add(S, 'replay').name('keep last 2 s (/ replays)').onChange(save);
    r.add({ copy: () => { const t = director.tuningText(); navigator.clipboard?.writeText(t).then(() => toast('tuning copied'), () => console.log(t)); console.log(t); } }, 'copy').name('copy tuning');
    r.add({ reset: () => { director.resetTuning(); if (shownM) showRecipe(shownM); toast('tuning reset to the recipes as written'); } }, 'reset').name('reset tuning');
    const f = r.addFolder('Fire here');
    for (const ev of Object.keys(RECIPES)) f.add({ [ev]: () => director.fire(ev, here()) }, ev);
    f.close();

    const v = gui.addFolder('Variants');
    for (const [m, o] of Object.entries(MOMENTS)) {
      v.add(director.variants, m, o.variants).name(o.label).onChange(() => { save(); showRecipe(m); }).listen();
      if (o.variants.length > 1) {
        const p = director.ab[m], g = { A: p[0], B: p[1] };
        const row = v.addFolder(`${o.label}: A/B`); row.close();
        row.add(g, 'A', o.variants).onChange((x) => { p[0] = x; save(); });
        row.add(g, 'B', o.variants).onChange((x) => { p[1] = x; save(); });
      }
    }
    v.close();

    // (the guard, live)
    const gd = gui.addFolder('Clarity guard (live)');
    guardEl = document.createElement('div');
    guardEl.style.cssText = 'font:11px/1.35 ui-monospace,Consolas,monospace;white-space:pre-wrap;padding:4px 8px;color:#9a9a9a;max-height:220px;overflow:auto';
    gd.$children.append(guardEl);
    timer = setInterval(drawGuard, 150);
  }
  function drawGuard() {
    if (!guardEl || gui._hidden) return;
    const g = director.guard, o = director.out;
    const lines = [
      `warning ${g.live ? `LIVE, lands in ${g.eta.toFixed(2)} s` : 'none'} · he is ${g.foeSeen ? 'on screen' : 'off screen'} · tells ${g.tells}`,
      `inversions in the last second ${g.inversions}/3 · framing ${g.bias.toFixed(2)}`,
      `world ${o.pace.toFixed(2)} · his ${Math.min(o.foeAbs, o.pace).toFixed(2)} · her figure ${o.player.toFixed(2)} · fov ${director.fov.toFixed(2)}°`,
      `live: ${director.live.join(', ') || '-'}`,
      `fired ${director.counts.fired} · held back ${director.counts.suppressed}`,
      ...director.guardLog.slice(-8).reverse().map((e) => `${e.t.toFixed(2)}  ${e.text}`),
    ];
    guardEl.textContent = lines.join('\n');
  }
  /** The numbers of a moment's recipe in its current variant, editable live. */
  function showRecipe(m) {
    if (!gui) return;
    shownM = m;
    recipeFolder?.destroy();
    recipeFolder = gui.addFolder(`Recipe: ${MOMENTS[m].label} · ${director.variants[m]}`);
    for (const ev of MOMENTS[m].events) {
      const r = RECIPES[ev]?.[director.variants[m]];
      if (!r) continue;
      const g = recipeFolder.addFolder(`${ev} (tier ${r.tier ?? 0})`);
      (r.time ?? []).forEach((e, n) => {
        const h = g.addFolder(`time ${n}`);
        h.add(e, 'scope', ['world', 'pair', 'foe', 'player']).onChange(() => { save(); showRecipe(m); });
        h.add(e, 'v', 0, 1, 0.005).name('speed').onChange(save);
        if (e.scope === 'pair') { e.world ??= 0.6; h.add(e, 'world', 0, 1, 0.01).name('world (pair)').onChange(save); }
        for (const k of ['in', 'hold', 'out']) h.add(e, k, 0, 1.5, 0.005).onChange(save);
        if (e.snap != null) h.add(e, 'snap', 0, 1, 0.01).name(`snap on ${e.until}`).onChange(save);
        if (e.cutOut != null) h.add(e, 'cutOut', 0, 1.5, 0.005).name(`ease after ${e.until}`).onChange(save);
      });
      (r.post ?? []).forEach((e, n) => {
        const h = g.addFolder(`post ${n} (${e.ch})`);
        h.add(e, 'v', e.ch === 'fov' ? -12 : e.ch === 'gloom' ? -1 : 0, e.ch === 'fov' ? 12 : e.ch === 'aberr' ? 3 : 1, 0.01).onChange(save);
        for (const k of ['in', 'hold', 'out']) h.add(e, k, 0, 1.5, 0.005).onChange(save);
        if (e.cutOut != null) h.add(e, 'cutOut', 0, 1.5, 0.005).name(`ease after ${e.until}`).onChange(save);
      });
      const cam = r.camera;
      if (cam?.kick) { const h = g.addFolder('camera kick'); h.add(cam.kick, 'dir', ['fromFoe', 'toFoe', 'up', 'down', 'back']).onChange(save); h.add(cam.kick, 'rot', 0, 0.06, 0.001).onChange(save); h.add(cam.kick, 'pos', 0, 0.4, 0.005).onChange(save); h.add(cam.kick, 'f', 1, 20, 0.1).onChange(save); h.add(cam.kick, 'z', 0.05, 1.5, 0.01).onChange(save); }
      if (cam?.frame) { const h = g.addFolder('camera framing'); for (const [k, a, b] of [['k', 0, 1], ['cap', 0, 0.25], ['h', 0, 3], ['blow', 0, 1], ['side', 0, 1.5], ['rise', 0, 0.5], ['hold', 0, 1.5], ['fall', 0, 1.5]]) if (cam.frame[k] != null) h.add(cam.frame, k, a, b, 0.005).onChange(save); }
      if (cam?.lean) { const h = g.addFolder('dash lean'); for (const k of ['roll', 'lead', 'pitch']) h.add(cam.lean, k, 0, 0.06, 0.001).onChange(save); h.add(cam.lean, 'f', 0.5, 8, 0.1).onChange(save); }
      if (r.haptic) { const h = g.addFolder('rumble'); for (const k of ['weak', 'strong']) h.add(r.haptic, k, 0, 1, 0.01).onChange(save); if (r.haptic.trigger != null) h.add(r.haptic, 'trigger', 0, 1, 0.01).onChange(save); h.add(r.haptic, 'ms', 0, 600, 5).onChange(save); }
    }
  }
  return {
    // (the first \ builds it shown; each after hides or shows it)
    toggle(m) { if (!gui) build(); else gui.show(gui._hidden); if (!gui._hidden && m) showRecipe(m); },
    show(m) { if (!gui) build(); gui.show(); if (m) showRecipe(m); },
    get shown() { return Boolean(gui && !gui._hidden); },
    /** ; in the Gym: the whole Gym at 0.25×, 0.1×, then as it is. */
    review() { S.review = REVIEW[(REVIEW.indexOf(S.review) + 1) % REVIEW.length]; toast(S.review === 1 ? 'Gym at full speed' : `Gym at ${S.review}× (; again to change)`); },
    /** ' in the Gym: the drill's moment flipped between its A and B variants. */
    flip(m) { const f = director.flip(m); if (!f) return; toast(`${MOMENTS[m].label}: ${f.side} · ${f.variant}`); if (gui && !gui._hidden && shownM === m) showRecipe(m); },
    toast,
  };
}

// Boss Mode's limits, shown on the spell hand (hud.js draws the hand; this only lays a mark over its faces, from outside,
// and is gone with Boss Mode): a spell resting is dimmed under a sweep of ink that wanes as it comes back, with the
// seconds left; one with charges wears how many are left (and, spent, is dimmed for good); one waiting for an opening
// wears a lock, and the lock opens (gold) while an opening lasts. Styles: index.html `#spells .bl`.
//   createLimitsHud({ box, fight, spells })  box: #spells; fight: boss-mode.js createBossFight; spells: SPELLS
//   .update()   each frame (it writes the page a few times a second at most)
import { BOSSES } from './boss-mode.js';

const LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5.2a3.5 3.5 0 0 1 7 0V7" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="7" width="10" height="7.2" rx="1.4" fill="currentColor"/></svg>';

export function createLimitsHud({ box, fight, spells }) {
  if (!box || !fight) return { update() {} };
  // (each face is known by its painted medallion: hud.js names it ui/<n>.webp, n its art or its place among the spells)
  const byArt = new Map(spells.map((s, i) => [`${s.art ?? i + 1}.webp`, s.key]));
  const keyOf = (slot) => { const src = slot.querySelector('img.art')?.getAttribute('src') ?? ''; return byArt.get(src.slice(src.lastIndexOf('/') + 1)) ?? null; };
  let at = 0;
  return {
    update() {
      const now = performance.now();
      if (now - at < 120) return; at = now;
      const limits = BOSSES[fight.id]?.limits ?? {};
      for (const slot of box.querySelectorAll('.slot')) {
        const key = keyOf(slot), L = key ? limits[key] : null;
        let el = slot.querySelector(':scope > .bl');
        if (!L || fight.phase === 'idle') { if (el) el.remove(); continue; }
        if (!el) { el = document.createElement('div'); el.className = 'bl'; el.innerHTML = '<span class="bl-l"></span><span class="bl-t"></span><span class="bl-c"></span>'; slot.appendChild(el); }
        const st = fight.status(key), state = st.ok ? (L.opening ? 'open' : 'ready') : st.why;
        if (el.dataset.state !== state) el.dataset.state = state;
        el.style.setProperty('--k', st.why === 'cool' ? Math.max(0, Math.min(1, st.left / st.of)).toFixed(3) : '0');
        const t = st.why === 'cool' ? String(Math.ceil(st.left)) : '';
        const b = el.children[1]; if (b.textContent !== t) b.textContent = t;
        // (the charges left, for a spell that has them; and the lock, for one that waits on an opening)
        const c = L.charges ? String(st.charges ?? L.charges) : '';
        const s = el.children[2]; if (s.textContent !== c) s.textContent = c;
        const i = el.children[0], lock = L.opening ? LOCK : '';
        if (i.dataset.lock !== String(Boolean(lock))) { i.dataset.lock = String(Boolean(lock)); i.innerHTML = lock; }
      }
    },
  };
}

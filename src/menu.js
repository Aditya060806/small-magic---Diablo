// The title's menu: the game's name, and under it one line of choices down the left of the view, so that the meadow
// has the rest. A small light marks the choice. It is told what its pages are and nothing else: each page is asked
// for afresh whenever it is drawn (`pages[name]()`), and gives back
//   title   a word for the page, written small under the name ('' on the first page)
//   text    what is written above its choices (HTML), if anything
//   lines   its choices: { do, text, value, off, on, rules }
//             do      what choosing it does (handed to `act`); 'back' is also what Esc does
//             value   what it is set to now, written beside it
//             off     it cannot be chosen (and is passed over)
//             on      it is the one in force (of a list to pick one from)
//   after   what is written under them (HTML)
//   esc     what Esc does here, if not 'back' (the name of one of its choices' `do`)
// Moved by the arrows or W and S, chosen by Enter or Space, left by Esc; or by the mouse. `hear(what)` is told of
// every move, choice and going back, for whoever makes a sound of it.
// A page's text longer than the room under the name (Controls, Credits) scrolls in its own panel, its choices kept
// under it and clear of the foot: by the wheel, by dragging it, by Page Up and Down, Home and End, and by the arrows
// (and a pad's d-pad, which comes as the arrows) where the page has only one choice to move between. It fades where
// it is cut (index.html, #lobby .text).
export function createMenu({ root, name, under = '', pages, act, hear = () => {} }) {
  let page = null, at = 0, lines = [], esc = 'back', footAll = '', footTop = '', own = null;
  const kept = {};
  root.innerHTML = `<div class="col"><h1>${name}</h1><div class="under">${under}</div><div class="page"></div><div class="body"></div></div><div class="foot">Arrows move &middot; Enter chooses &middot; Esc goes back</div>`;
  const el = { col: root.querySelector('.col'), page: root.querySelector('.page'), body: root.querySelector('.body'), foot: root.querySelector('.foot'), text: null };
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // (whether the text runs past its panel, and which of its ends are cut: those are faded)
  const fit = () => {
    const t = el.text; if (!t) return;
    const over = t.scrollHeight > t.clientHeight + 2;
    t.classList.toggle('over', over);
    t.classList.toggle('up', over && t.scrollTop > 2);
    t.classList.toggle('down', over && t.scrollTop + t.clientHeight < t.scrollHeight - 2);
  };
  const scrollText = (by) => { const t = el.text; if (!t || !t.classList.contains('over')) return false; t.scrollBy({ top: by * t.clientHeight, behavior: still ? 'auto' : 'smooth' }); return true; };
  root.addEventListener('scroll', fit, true);
  addEventListener('resize', fit);
  // (dragged with the mouse, as a page is; a touch scrolls it by itself)
  let drag = null;
  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest?.('.text');
    if (!t || e.pointerType === 'touch' || e.button !== 0 || !t.classList.contains('over')) return;
    drag = { id: e.pointerId, y: e.clientY, top: t.scrollTop, t }; t.setPointerCapture?.(e.pointerId); t.classList.add('dragged'); e.preventDefault();
  });
  root.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) drag.t.scrollTop = drag.top - (e.clientY - drag.y); });
  const undrag = (e) => { if (!drag || e.pointerId !== drag.id) return; drag.t.classList.remove('dragged'); drag = null; };
  root.addEventListener('pointerup', undrag); root.addEventListener('pointercancel', undrag);
  const can = (i) => lines[i] && !lines[i].off;
  const mark = () => { for (const b of el.body.querySelectorAll('button')) b.classList.toggle('at', Number(b.dataset.i) === at); };
  function draw() {
    if (!page || !pages[page]) return;
    const p = pages[page]();
    if (own && own !== p.own) own.hide();
    own = p.own ?? null;
    root.classList.toggle('own', Boolean(own));
    el.col.inert = Boolean(own);
    if (own) root.dataset.page = page;
    if (own) { lines = []; own.show(); return; }
    lines = (p.lines ?? []).filter(Boolean); esc = p.esc ?? 'back';
    // (where it was left; or, the first time, on the one in force, if the page is a list to pick one from)
    at = kept[page] ?? Math.max(0, lines.findIndex((l) => l.on));
    if (!can(at)) { const i = lines.findIndex((l) => !l.off); at = i < 0 ? 0 : i; }
    el.page.textContent = p.title ?? '';
    const same = root.dataset.page === page, top = same ? el.text?.scrollTop ?? 0 : 0;
    root.dataset.page = page;
    el.body.innerHTML = `${p.text ? `<div class="text">${p.text}</div>` : ''}<div class="list">${lines.map((l, i) => `<button data-i="${i}"${l.do ? ` data-do="${l.do}"` : ''}${l.rules ? ` data-rules="${l.rules}"` : ''}${l.off ? ' disabled' : ''}${l.on ? ' class="on"' : ''}>${l.text}${l.value ? `<small>${l.value}</small>` : ''}</button>`).join('')}</div>${p.after ?? ''}`;
    mark();
    // (the foot says Esc goes back only where it does: not on a page with nothing to go back to, such as the main one)
    el.foot.innerHTML = lines.some((l) => l.do === esc && !l.off) ? footAll : footTop;
    // (a page drawn again keeps where its text was scrolled to; a new one begins at its top)
    el.text = el.body.querySelector('.text');
    if (el.text) el.text.scrollTop = top;
    fit();
  }
  function go(to) { if (to === at || !can(to)) return; at = to; kept[page] = at; mark(); hear('move'); }
  function step(by) { for (let k = 1; k <= lines.length; k++) { const i = (at + by * k + lines.length * k) % lines.length; if (can(i)) return go(i); } }
  function choose(i = at) {
    const l = lines[i];
    if (!l || l.off) return;
    kept[page] = i;
    hear(l.do === 'back' ? 'back' : 'choose', l);
    act(l, page);
  }
  const back = () => { const i = lines.findIndex((l) => l.do === esc && !l.off); if (i >= 0) choose(i); };
  root.addEventListener('mousemove', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled) go(Number(b.dataset.i)); });
  root.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && !b.disabled) choose(Number(b.dataset.i)); });
  let hiding = 0;
  return {
    get page() { return page; },
    get shown() { return page !== null; },
    /** Shows a page (its choice is where it was left). */
    show(to) { clearTimeout(hiding); const fresh = page === null; page = to; root.hidden = false; if (fresh) { void root.offsetWidth; } root.classList.remove('gone'); draw(); },
    /** What is written at its foot: how it is moved and chosen in, by what is in hand; `top`, where Esc has nothing to go back to. */
    foot(html, top = html) { footAll = html; footTop = top; el.foot.innerHTML = lines.some((l) => l.do === esc && !l.off) || !page ? html : top; },
    /** Draws the page again: what it says has changed. */
    draw,
    hide() { if (page === null) return; own?.hide(); own = null; root.classList.remove('own'); page = null; root.classList.add('gone'); hiding = setTimeout(() => { root.hidden = true; }, 700); },
    /** A key: true if the menu took it. */
    key(e) {
      if (page === null) return false;
      if (own) return own.key(e);
      const c = e.code, one = lines.filter((l) => !l.off).length <= 1;
      if (c === 'PageUp' || c === 'PageDown') scrollText(c === 'PageUp' ? -0.85 : 0.85);
      else if ((c === 'Home' || c === 'End') && el.text?.classList.contains('over')) el.text.scrollTo({ top: c === 'Home' ? 0 : el.text.scrollHeight, behavior: still ? 'auto' : 'smooth' });
      else if (one && (c === 'ArrowUp' || c === 'KeyW' || c === 'ArrowDown' || c === 'KeyS') && scrollText(c === 'ArrowUp' || c === 'KeyW' ? -0.3 : 0.3)) { /* scrolled */ }
      else if (c === 'ArrowUp' || c === 'KeyW') step(-1);
      else if (c === 'ArrowDown' || c === 'KeyS') step(1);
      else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!e.repeat) choose(); }
      else if (c === 'Escape' || c === 'Backspace') { if (!e.repeat) back(); }
      else return false;
      return true;
    },
  };
}

// The Titan's walk, tried on its own: he stands, turns to you, walks to you, and stops when he is near. Back off and
// he comes on again. Three things to choose: which way of standing and walking, how fast he walks, how fast he turns.
//
// As Ashen Vigil's boss went: one idle and one walk; the walk is played just as fast as the ground goes by, so his
// feet hold at whatever speed is chosen; no move between standing and walking, only a blend; turning is turning.
//
// [ and ] (or the d-pad's left and right) change the way of walking; - and = (the d-pad's down and up) his speed;
// ; and ' how fast he turns; Backspace (or a click of the right stick) puts both sliders back as they began. What is chosen is kept between visits.
const STORE = 'small-magic.titan-walk.3';
/** His speed over the ground (m/s) and how fast he turns (degrees a second): where they start, and how far they go. */
const SPEED = { at: 4.5, least: 0.5, most: 20, step: 0.5 }, TURN = { at: 20, least: 5, most: 90, step: 5 };
/** How tall he is, to the rim of his neck (m). */
const SIZE = { at: 19, least: 6, most: 30, step: 1 };
/** How near he comes before he stops, and how much further you must be for him to set off again (m, for one 26 m tall: less for less of him). */
const NEAR = 22, AGAIN = 8;

/** Which of his walks he has when none was chosen on the bench: the second, Vigil, which the fight was made with. (build.mjs sends out that one's files.) */
export const WAY = 1;
export function createWalkTrial({ titan, moves, walker, parent = document.body, pads = true, bench = true }) {
  // (`bench`: its panel, its keys and its pad are there. Not for players: the fight has it without them.)
  if (!bench) pads = false;
  let saved = {};
  try { if (bench) saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {}; } catch { saved = {}; }
  const walks = moves.walks;
  let way = Math.min(walks.length - 1, Math.max(0, saved.way ?? WAY)), speed = saved.speed ?? SPEED.at, turn = saved.turn ?? TURN.at, size = saved.size ?? SIZE.at, close = true, asked = -1, near = null, stayed = false, haste = 1, rush = 1, padOn = true;
  const failed = new Set();
  const keep = () => { if (!bench) return; try { localStorage.setItem(STORE, JSON.stringify({ way, speed, turn, size })); } catch { /* not kept, then */ } };

  const style = document.createElement('style');
  style.textContent = `
    #twalk { position: fixed; right: 2.2vh; top: 15vh; z-index: 55; width: 32vh; display: flex; flex-direction: column; gap: 1.1vh; padding: 1.6vh 1.8vh; border-radius: 1.4vh;
      background: rgba(17,12,34,.82); box-shadow: inset 0 0 0 1px rgba(241,217,164,.35); color: #f1d9a4; font-size: 1.7vh; letter-spacing: .03em; user-select: none; }
    body.shot #twalk { display: none; }
    #twalk .ways { display: flex; gap: .6vh; }
    #twalk button { font: inherit; color: inherit; background: none; border: 0; border-radius: .7vh; padding: .5vh 1vh; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(241,217,164,.3); opacity: .75; }
    #twalk button.on { background: rgba(241,217,164,.9); color: #1a1230; opacity: 1; }
    #twalk .row { display: flex; align-items: center; gap: 1vh; }
    #twalk .row span { width: 6vh; }
    #twalk .row input { flex: 1; accent-color: #e7b85a; }
    #twalk .row b { width: 8vh; text-align: right; color: #ffd27a; }
    #twalk .keys { font-size: 1.35vh; opacity: .65; line-height: 1.5; }
    #twalk .reset { align-self: flex-start; opacity: 1; box-shadow: inset 0 0 0 1px rgba(241,217,164,.55); }`;
  document.head.appendChild(style);
  const box = document.createElement('div'); box.id = 'twalk';
  box.innerHTML = '<div class="ways"></div><div class="row"><span>Speed</span><input type="range" class="s"><b class="sv"></b></div><div class="row"><span>Turn</span><input type="range" class="t"><b class="tv"></b></div><div class="row"><span>Size</span><input type="range" class="z"><b class="zv"></b></div><div class="keys">[ ] walk &middot; &minus; = speed &middot; ; &#39; turn &middot; , . size<br>Backspace reset<br>D-pad: walk and speed &middot; R3 reset</div><button class="reset">Reset</button>';
  parent.appendChild(box); if (!bench) box.style.display = 'none';
  for (const ev of ['mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
  const waysEl = box.querySelector('.ways'), s = box.querySelector('.s'), t = box.querySelector('.t'), sv = box.querySelector('.sv'), tv = box.querySelector('.tv'), z = box.querySelector('.z'), zv = box.querySelector('.zv');
  Object.assign(s, { min: SPEED.least, max: SPEED.most, step: SPEED.step }); Object.assign(t, { min: TURN.least, max: TURN.most, step: TURN.step }); Object.assign(z, { min: SIZE.least, max: SIZE.most, step: SIZE.step });
  const draw = () => {
    waysEl.innerHTML = '';
    walks.forEach((w, i) => { const b = document.createElement('button'); b.textContent = w.label; if (i === way) b.className = 'on'; b.onclick = () => setWay(i); waysEl.appendChild(b); });
    s.value = speed; t.value = turn; sv.textContent = `${speed.toFixed(1)} m/s`; tv.textContent = `${turn.toFixed(0)}°/s`; z.value = size; zv.textContent = `${size.toFixed(0)} m`;
  };
  const clamp = (v, r) => Math.round(Math.min(r.most, Math.max(r.least, v)) / r.step) * r.step;
  const setWay = (i) => { way = (i + walks.length) % walks.length; keep(); draw(); };
  const setSpeed = (v) => { speed = clamp(v, SPEED); keep(); draw(); };
  const setTurn = (v) => { turn = clamp(v, TURN); keep(); draw(); };
  const setSize = (v) => { size = clamp(v, SIZE); keep(); draw(); };
  /** The sliders back as they began (the way of walking stays as chosen). */
  const reset = () => { speed = SPEED.at; turn = TURN.at; size = SIZE.at; keep(); draw(); };
  s.oninput = () => setSpeed(Number(s.value)); t.oninput = () => setTurn(Number(t.value)); z.oninput = () => setSize(Number(z.value));
  box.querySelector('.reset').onclick = reset;
  addEventListener('keydown', (e) => {
    if (!bench) return;
    if (e.code === 'BracketRight' && !e.repeat) setWay(way + 1); else if (e.code === 'BracketLeft' && !e.repeat) setWay(way - 1);
    else if (e.code === 'Equal') setSpeed(speed + SPEED.step); else if (e.code === 'Minus') setSpeed(speed - SPEED.step);
    else if (e.code === 'Quote') setTurn(turn + TURN.step); else if (e.code === 'Semicolon') setTurn(turn - TURN.step);
    else if (e.code === 'Period') setSize(size + SIZE.step); else if (e.code === 'Comma') setSize(size - SIZE.step);
    else if (e.code === 'Backspace' && !e.repeat) reset();
  });
  draw();

  const was = [false, false, false, false]; let held = 0, wasR3 = false;
  const pad = (dt) => {
    const p = pads && padOn ? [...(navigator.getGamepads?.() ?? [])].find(Boolean) : null;
    const on = [12, 13, 14, 15].map((i) => Boolean(p?.buttons[i]?.pressed));
    if (on[2] && !was[2]) setWay(way - 1); if (on[3] && !was[3]) setWay(way + 1);
    if (on[0] || on[1]) { const first = !(was[0] || was[1]); held = first ? 0 : held + dt; if (first || held > 0.4) { setSpeed(speed + (on[0] ? SPEED.step : -SPEED.step)); if (!first) held = 0.28; } }
    for (let i = 0; i < 4; i++) was[i] = on[i];
    const r3 = Boolean(p?.buttons[11]?.pressed); if (r3 && !wasR3) reset(); wasR3 = r3;
  };

  return {
    get way() { return way; }, get speed() { return speed; }, get turn() { return turn; }, get size() { return size; }, setWay, setSpeed, setTurn, setSize, reset, box,
    /** How near he comes before he stops (m), if the fight says (titan-fight.js); and whether he is held from walking (he is in a blow). */
    set near(v) { near = v; }, get close() { return close; }, set held(v) { stayed = Boolean(v); }, get held() { return stayed; },
    /** Whether the d-pad is the walk's (the bench takes it when it is there). */
    set pads(v) { padOn = Boolean(v); },
    /** How many times his chosen speed he walks at (the fight hurries him after some blows). */
    set haste(v) { haste = v; }, get haste() { return haste; },
    /** How many times his walk he goes at (above it he runs: the fight says when). */
    set rush(v) { rush = v; }, get rush() { return rush; },
    /** The way of standing and walking now chosen: { idle, walk }. */
    get stride() { return walks[way]; },
    /** A frame: the way of walking that is chosen is taken up (fetched first, if need be), and he is told how fast to go. */
    update(dt) {
      pad(dt);
      const w = walks[way];
      if (stayed) return;
      if (moves.has(w.idle) && moves.has(w.walk)) moves.stride(w.idle, w.walk);
      else if (asked !== way && !failed.has(way)) { const i = way; asked = i; Promise.all([moves.ensure(w.idle), moves.ensure(w.walk)]).catch((e) => { failed.add(i); console.warn('titan walk:', e?.message ?? e); }).finally(() => { if (asked === i) asked = -1; }); }
      const feet = walker.feet, far = Math.hypot(feet.x - titan.at.x, feet.z - titan.at.z);
      if (titan.tall !== size) titan.tall = size;
      // (how near he comes: the fight says, if there is one; else by his height)
      close = near != null ? far < (close ? near + 1.5 : near) : far < (close ? NEAR + AGAIN : NEAR) * Math.max(0.6, titan.tall / 26);
      titan.watch = true; titan.turn = turn * Math.PI / 180;
      moves.gait.cruise = speed * haste; moves.gait.want = close ? 0 : speed * haste * rush;
    },
  };
}

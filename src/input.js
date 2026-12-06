// Keyboard, mouse and gamepad, read once a frame into one plain state.
//   move: {x, y} (x right, y forward, length 0..1), walk, sprint, strafe (held),
//   jump (pressed this frame), look: {x, y} (radians this frame), zoom (wheel steps this frame)
/**
 * Takes the mouse for looking: its raw movement where the browser gives it (no pointer acceleration, and none of the
 * jumps Chrome on Windows sometimes reports with it), else as it comes.
 */
export function lockPointer(el) {
  const plain = () => el.requestPointerLock?.()?.catch?.(() => {});
  try {
    const p = el.requestPointerLock?.({ unadjustedMovement: true });
    p?.catch?.(plain);
  } catch { plain(); }
}

export class Input {
  constructor(el, { pads = true } = {}) {
    this.el = el;
    this.pads = pads; // off in headless checks: this PC's real gamepad shows up in headless browsers too
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, wheel: 0, right: false, drag: false, usual: 0, held: null };
    this.walkToggle = false;
    this.pad = { a: false, l3: false, sprint: false, lb: false, rb: false, bookB: false, navWay: 0, navFor: 0, start: false, any: false, b: false, x: false, y: false, r3: false };
    this.padLook = 1;    // how fast the right stick turns the view, as a part of how it was made
    this.hush = false;   // buttons held from before (a menu was up) do nothing until all are let go
    this.sensitivity = 0.0022;
    this.override = null; // scripted input for captures
    this.lockable = true;
    this.airborne = false;
    this.flying = false; // told by the page: while the Warden flies, the d-pad's down is a sinking, not a zoom
    this.raw = false;    // while a 2D overlay (the book of spells) takes mouse deltas directly, never hold back large moves
    const typing = () => document.activeElement?.tagName === 'INPUT';
    const down = (e) => {
      if (typing()) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab', 'AltLeft', 'AltRight'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === 'CapsLock') this.walkToggle = !this.walkToggle;
    };
    const up = (e) => this.keys.delete(e.code);
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    // (the window left: whatever was held is let go, the right button too, whose letting go is not seen from outside it)
    addEventListener('blur', () => { this.keys.clear(); this.mouse.right = false; });
    el.addEventListener('mousedown', (e) => {
      if (e.button === 2) this.mouse.right = true;
      // a click locks the mouse for looking, except while a panel or the replay wants the mouse
      if (e.button === 0 && this.lockable && document.pointerLockElement !== el) lockPointer(el);
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.mouse.right = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === el || this.mouse.right) {
        // (now and then the browser reports a move of hundreds of pixels the mouse never made, often straight back the
        // way it came, and the view is thrown back where it was: one far out of line with the moves before it is dropped)
        // (it is held back a move, not dropped at once: if the next goes on the same way, and is not far smaller, the
        // hand did make it, a quick turn begun, and both are taken. Dropped outright, a quick turn begun from a slow
        // one was lost whole, every move of it as far out of line as the first.)
        const mx = e.movementX, my = e.movementY, big = Math.max(Math.abs(mx), Math.abs(my)), held = this.mouse.held;
        const odd = !this.raw && big > 250 && big > 6 * this.mouse.usual + 60;
        const goesOn = held && held.x * mx + held.y * my > 0 && big * 4 >= held.big;
        if (odd && !goesOn) { this.mouse.held = { x: mx, y: my, big }; return; }
        this.mouse.held = null;
        if (goesOn) { this.mouse.usual += (held.big - this.mouse.usual) * 0.25; this.mouse.x += held.x; this.mouse.y += held.y; }
        this.mouse.usual += (big - this.mouse.usual) * 0.25;
        this.mouse.x += mx; this.mouse.y += my;
      }
    });
    el.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  }

  /** What was pressed and moved while the game was not reading it (stopped, or a menu up): none of it is acted on. */
  forget() {
    this.pressed.clear();
    this.mouse.x = this.mouse.y = this.mouse.wheel = 0; this.mouse.held = null;
  }

  read(dt) {
    if (this.override) return this.override(dt);
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    const s = {
      move: { x, y },
      walk: this.walkToggle !== (k.has('AltLeft') || k.has('AltRight')),
      sprint: k.has('ShiftLeft') || k.has('ShiftRight'),
      strafe: (this.mouse.right && document.pointerLockElement === this.el) || k.has('KeyF'),
      timeKey: this.pressed.has('KeyT'),
      jump: this.pressed.has('Space'), jumpHeld: k.has('Space'), sink: k.has('KeyC'), padSink: false,
      // (the sandbox: Shift pressed is a dash, and held on is a sprint; a duel reads its own keys)
      dash: this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight'), resetHold: 0,
      drop: this.pressed.has('KeyQ'),
      look: { x: this.mouse.x * this.sensitivity, y: this.mouse.y * this.sensitivity },
      zoom: this.mouse.wheel,
      device: 'keyboard',
      // (from a pad only: the cast held, a step to the next spell or the last, pause pressed, any button down;
      // the view changed; and the duel's own buttons, `duel`: fire, ward and frost held, the rest pressed this frame)
      cast: null, spell: 0, pause: false, any: false, view: false, duel: null,
      // (`pick`: a pad's d-pad struck left (-1) or right (1): which of a spell's two, where it has two: the Shrine)
      pick: 0,
      // (`vow`: a pad's d-pad held up (1) or down (-1): while the Shrine waits, how wide it is to be)
      vow: 0,
      // (the book of spells, in the sandbox: `bookHit`, Tab struck this frame, which opens it or shuts it;
      // `mouse`, how far the mouse itself has gone this frame, whatever the looking is set to: the book's pointer goes by it;
      // `nav`, `ok`, `back`, `alt`: stepping through the book on a pad)
      book: false, bookHit: this.pressed.has('Tab'), mouse: { x: this.mouse.x, y: this.mouse.y }, nav: null, ok: false, back: false, alt: false,
      // (the Divine General at their side, told how to fight: E attack, Q guard, Z follow; `padOrder` the same from a pad's d-pad, read only where the d-pad is not asking which)
      // (X: the eye kept softly on the foe, or let go (`lock`). The dodge is Shift's dash: guard.js reads it from the dash)
      lock: this.pressed.has('KeyX'),
      order: this.pressed.has('KeyE') ? 'attack' : this.pressed.has('KeyQ') ? 'guard' : this.pressed.has('KeyZ') ? 'follow' : null, padOrder: null,
    };
    this.mouse.x = this.mouse.y = this.mouse.wheel = 0;
    this.pressed.clear();

    // gamepad: left stick moves (its tilt sets the speed), right stick looks, pressing the left stick sprints, the
    // bottom button jumps (held, in flight, rises), the right trigger casts, the shoulders change spell, the touchpad is
    // the book of spells, Start pauses; X / Square is T (time), the d-pad's down held in flight sinks (C)
    const pad = this.pads ? [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.connected) : null;
    if (pad) {
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : Math.sign(v) * (Math.abs(v) - 0.15) / 0.85);
      let px = dz(pad.axes[0] ?? 0), py = -dz(pad.axes[1] ?? 0);
      const pl = Math.hypot(px, py);
      if (pl > 1) { px /= pl; py /= pl; }
      const btn = (i) => !!pad.buttons[i]?.pressed;
      if (pl > 0.01) { s.move = { x: px, y: py }; s.device = 'pad'; s.walk = false; }
      const rx = dz(pad.axes[2] ?? 0), ry = dz(pad.axes[3] ?? 0);
      s.look.x += rx * Math.abs(rx) * 3.2 * dt * this.padLook;
      s.look.y += ry * Math.abs(ry) * 2.2 * dt * this.padLook;
      // (buttons that were down when a menu went: nothing is made of them until every one is let go)
      const held = pad.buttons.some((b, i) => i !== 16 && (b.pressed || b.value > 0.4));
      if (this.hush && !held) this.hush = false;
      if (this.hush) { s.any = true; if (rx || ry || pl > 0.01) s.device = 'pad'; return s; }
      if (btn(10) && !this.pad.l3) { if (this.airborne) s.drop = true; else this.pad.sprint = !this.pad.sprint; }
      if (pl < 0.2) this.pad.sprint = false;
      if (this.pad.sprint) s.sprint = true;
      s.cast = (pad.buttons[7]?.value ?? 0) > 0.4;
      // (a shoulder struck is a step to the next spell carried, or the last)
      if (btn(5) && !this.pad.rb) s.spell = 1; else if (btn(4) && !this.pad.lb) s.spell = -1;
      this.pad.rb = btn(5); this.pad.lb = btn(4);
      if (btn(14) && !this.pad.dl) s.pick = -1; else if (btn(15) && !this.pad.dr) s.pick = 1;
      // (the d-pad's right struck: attack; its left let go of soon: guard; held on: follow)
      if (btn(15) && !this.pad.dr) s.padOrder = 'attack';
      if (btn(14)) { this.pad.dlFor = (this.pad.dlFor ?? 0) + dt; if (this.pad.dlFor >= 0.5 && !this.pad.dlDone) { this.pad.dlDone = true; s.padOrder = 'follow'; } }
      else { if (this.pad.dl && !this.pad.dlDone && (this.pad.dlFor ?? 0) < 0.5) s.padOrder = 'guard'; this.pad.dlFor = 0; this.pad.dlDone = false; }
      this.pad.dl = btn(14); this.pad.dr = btn(15);
      // (the book of spells: the touchpad pressed, or the button where an Xbox pad has View, opens it and shuts it)
      { const b = btn(8) || btn(17); if (b && !this.pad.bookB) s.bookHit = true; this.pad.bookB = b; }
      // (`nav`: a step up, down, left or right, by the d-pad or the left stick pushed over: one as it is pushed,
      // and held on, another after a third of a second and then eight a second. The book is stepped through by it.)
      { const lx = pad.axes[0] ?? 0, ly = pad.axes[1] ?? 0, far = Math.max(Math.abs(lx), Math.abs(ly)) > 0.6;
        const way = btn(14) ? 1 : btn(15) ? 2 : btn(12) ? 3 : btn(13) ? 4 : !far ? 0 : Math.abs(lx) > Math.abs(ly) ? (lx < 0 ? 1 : 2) : ly < 0 ? 3 : 4;
        if (way !== this.pad.navWay) { this.pad.navWay = way; this.pad.navFor = 0; if (way) s.nav = way; }
        else if (way) { const was = this.pad.navFor; this.pad.navFor += dt; if (this.pad.navFor > 0.34 && Math.floor((this.pad.navFor - 0.34) / 0.125) !== Math.floor((Math.max(was, 0.34) - 0.34) / 0.125)) s.nav = way; }
        if (s.nav) s.nav = { x: s.nav === 1 ? -1 : s.nav === 2 ? 1 : 0, y: s.nav === 3 ? -1 : s.nav === 4 ? 1 : 0 }; }
      if (btn(9) && !this.pad.start) s.pause = true;
      s.any = pad.buttons.some((b, i) => i !== 16 && b.pressed);
      this.pad.start = btn(9);
      s.ok = btn(0) && !this.pad.a; s.back = btn(1) && !this.pad.b; s.alt = btn(2) && !this.pad.x;
      if (btn(0) && !this.pad.a) s.jump = true;
      if (btn(0)) s.jumpHeld = true;
      if ((pad.buttons[6]?.value ?? 0) > 0.4) s.strafe = true;
      if (btn(12)) s.zoom -= 4 * dt;
      // (the d-pad's down, held: in flight, a sinking, as C is; on the ground, the view drawn back)
      // (`padSink`: read by the walker only while he flies; `flying`, told by the page, keeps it from zooming too)
      if (btn(13)) { s.padSink = true; if (!this.flying) s.zoom += 4 * dt; }
      s.vow = (btn(12) ? 1 : 0) - (btn(13) && !this.flying ? 1 : 0);
      // (the left one of the four, in the sandbox: T's, stopped time let go of, or called with The World in hand.
      // A duel reads it as a wall, and the book of spells as its own)
      if (btn(2) && !this.pad.x) s.timeKey = true;
      // A duel: the right trigger is a dash, the left the ward; the right shoulder is fire (let go at once,
      // lightning), the left frost while held; of the four on the right, the left one a wall and the top one an explosion.
      const rt = (pad.buttons[7]?.value ?? 0) > 0.4;
      s.duel = { fire: btn(5), ward: (pad.buttons[6]?.value ?? 0) > 0.4, frost: btn(4), dash: rt && !this.pad.rt, wall: btn(2) && !this.pad.x, blast: btn(3) && !this.pad.y };
      // (the top one of the four, held for half a second: everything is put back as it was. Once a hold.)
      this.pad.yFor = btn(3) ? (this.pad.yFor ?? 0) + dt : 0;
      if (this.pad.yFor >= 0.5 && !this.pad.yDone) { s.reset = true; this.pad.yDone = true; }
      s.resetHold = this.pad.yDone ? 0 : Math.min(1, this.pad.yFor / 0.5);
      // (the right one of the four: a dash, in the sandbox)
      if (btn(1) && !this.pad.b) s.dash = true;
      this.pad.b = btn(1);
      if (!btn(3)) this.pad.yDone = false;
      if (btn(11) && !this.pad.r3) s.view = true;
      this.pad.rt = rt; this.pad.x = btn(2); this.pad.y = btn(3); this.pad.r3 = btn(11);
      this.pad.a = btn(0); this.pad.l3 = btn(10);
      if (rx || ry || pl > 0.01 || s.any) s.device = 'pad';
    }
    return s;
  }
}

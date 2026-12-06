# Integration notes: feat/cursed-king ↔ feat/sandbox-phase1

This branch owns **Orvane, the Ashen King** (`src/king*.js`): his AI, moveset, animation and reactions to spells. It
also owns how the player's **dodge and perfect dodge, and his posture,** behave and feel (`src/guard.js`, plus the
posture and phase logic in `src/king.js`).

The shared plumbing belongs to `feat/sandbox-phase1` (see its `ENVIRONMENT.md`):

- the fixed-timestep combat clock;
- the input buffer and the parry/dodge input seam;
- the unified `entities.harm` and its status hooks;
- the hooks in `time.js` and `domain.js`;
- the hit-stop, slow-motion, shake and audio APIs;
- perf tooling and the harness.

Wherever this branch needed a piece of that plumbing before it existed, the change below is minimal and additive: a
thin adapter, meant to be swapped onto the sandbox API when the branches merge. Nothing here rewrites `time.js`,
`domain.js` or the `entities.harm` path.

## 1. Unlimited Void did nothing to him: the root cause and the fix

**Symptom.** Inside Unlimited Void the King barely reacted. He lost about 1–2 HP per second, his animation looked
normal, and from the outside he seemed unaffected.

**Root causes.** There were three, all in `src/king.js`. `domain.js` was not at fault: it calls `voidHit()` correctly
every frame.

1. **A hit-stop that froze the world.** `takes()` called `stop(1)` on every hit, however small. `stop()` sets the
   King's `pace` to 0.04, and `main.js` multiplies the global pace by it. The Void's ongoing damage arrives through
   `takes()` every frame, so the hit-stop was renewed every frame and the whole game ran at 4% speed. The Void's
   ongoing damage, and everything else, crawled. Burning, gravity, wind and the Court's storm had the same bug.
   - Fix: hit-stop now applies only to discrete blows (`amount >= 15 && !h.dot`). Damage applied every frame is marked
     `dot: true`.
2. **The Ember Ward made him immune.** While he had ember, the Ward drained it and returned early from `voidHit()`, so
   the Void could do nothing to him for up to about 50 s.
   - Fix: no ward keeps the Void out. His fair answers are moved to before it closes (see `king-mind.js`): counter it
     with his Court if it can be up in time (they clash), strike the caster mid-sign, or get out.
3. **Nothing showed it.** He stood in his idle pose with nothing showing he was affected.
   - Fix: a dedicated `overrun` act and pose (head thrown back, arms slack). It is re-asserted for as long as he is
     trapped.
   - It cancels everything of his in flight (`cancelCraft`).
   - It drowns his read of the player (`mind.scramble()`).
   - It adds steady damage of 45/s and posture of 9/s.
   - On release he reels and is dazed: his reactions slow and he only does simple things.

**On merge:** the hit-stop should move to the sandbox's hit-stop API, which should only fire for discrete hits.
Damage applied every frame should go through `entities.harm` with whatever flag the sandbox uses for damage over
time, in place of `dot: true`.

## 2. The dodge input seam (`src/input.js`, `src/main.js`)

There is no parry or block: the player's only defence is the dodge, which is Shift's existing dash, timed. V stays the
view toggle.

**`input.js`: additive only.** One field was added to the state that `read()` returns: `lock`, X pressed (the soft
lock-on). No existing binding was changed. There is no gamepad binding for the lock-on yet.

**`main.js`.** It creates `guard = createGuard({ player })` and wires it in three places:

- `guard.dashed()` where the dash starts, in `gustOn`;
- `guard.update(dt)` each frame (world time, unscaled while time is stopped);
- `guard` passed to `createKings` and exposed on `window.lab`.

**On merge:**

- `guard.dashed()` should be fed from the sandbox's buffered dodge event.
- `guard.update()` should run on the fixed combat clock.
- `guard.meet()` compares times on that clock, so it should carry over unchanged.

## 3. How his blows reach the player

`king.js` `strikePlayer()` asks the guard first (`guard.meet({ kind: 'parry'|'peril'|'shot', from })`; the kind is only
how the blow is cued and remembered). It then applies the result through the existing `player.takes()`. A perfect dodge
or a dodge deals nothing. A perfect dodge also shakes his posture, drags his own clock (`lag`) and earns a counter.
No change was made to `entities.harm` or `player.takes()`.

**On merge:** route this through the unified `entities.harm`, with the guard's answer as a status hook.

## 4. Hit-stop, slow motion, shake

These still use the King's own module-local mechanisms:

- `stop(frames)` gives `pace` 0.04;
- `lag(s, k)` slows only his own clock; this is the perfect-dodge "his time drags" effect;
- `jolt()` sets shake.

They are exposed through `kings.pace`, `kings.shake` and `kings.white`, as before.

**On merge:**

- `stop`, `jolt` and `white` should become calls to the sandbox's hit-stop, shake and flash APIs.
- `lag` stays his own: it is a slow-down of the target, not of the world.

## 5. Time

- **The World:** his clock (`myClock`) does not advance while `time.stopped`. Blades, fractures, shards and waves all
  step on `myDt`, so they hang where they are.
- **Winding back:** `king.js` keeps its own ring buffer of his state (position, life, posture, ember, strain), stamped
  with `time.wt`. While `time.back > 0` he is restored to the matching entry and his in-flight craft is cancelled. This
  reads only `time.wt`, `time.back` and `time.stopped`; `time.js` was not changed.

**On merge:** if the sandbox gives `time.js` a snapshot or restore hook for entities, replace `remember()` and
`rewound()` with it.

## 6. Mahoraga (`src/mahoraga.js`)

The change is small: a `STORMS` set, so `'court'` (the King's domain storm) is treated like `'shrine'`. Adaptation
puts the storm he stands in at the front of the queue (`stormFirst()`), and `strikeIn` was exposed earlier.

## 7. Spells he reads (`src/main.js` → `createKings` deps)

`spells.bolts` and `spells.turnAside(bolt, way)` were added to the spell dependencies he receives, so that he can bat
fire bolts aside. Both already existed on `createSpells`; this only passes them through.

## 8. His presence in the world (`src/king-world.js`)

The eclipse, the ash and the rest are additive, and touch shared state in these places only:

- **The air's light** (`air.js` uniforms `uSunCol`, `uSkyCol`, `uHaze`, `uHazeSun`, `uAirK`): laid over the day's own.
  The day's light to go back to is kept on `air.base` (created by `createPresence`); while Unlimited Void holds the
  light it sets `air.held`, and `domain.js` lights from and returns to `air.base` instead of the values it captured at
  load. On merge: if the sandbox gets a lighting stack, this is one layer of it, and the Void another.
- **The wind's strength** (`uWind.z`): hushed during his entrance only, restored after (as `twister.js` and
  `mahoraga.js` do).
- **Grass pushes**: `uPush` grew from 4 to 6 entries (`air.js`, the loop in `grass.js`); 4 and 5 are his (his feet,
  the heat blown out of him). Slot 1 was shared with `spells.js` before and he lost every frame.
- **The sky and the water**: `world.skyU.uEcl` (a new uniform in the sky shader: the disc, its corona, the burning
  sky) and `world.waterU` (the reflected sky's two colours).
- **The page** (`page.js`): new uniforms `uAsh` (grade, burn, corners, grain), `uHz`/`uHzB` (heat shimmer off him,
  and over the ground), `uAberr`, and `sunTint()` for the sun shafts' colour. `main.js` calls
  `kings.presence.apply(post, camera)` before rendering, and `kings.shock` joins the chain that feeds `post.shock`.
- **The ground's state**: rings of fire and his hottest footprints write to the burnt channel through `world.mark`.

## 9. Animation stability (`src/king-anim.js`)

His pose springs are integrated in substeps short enough for the stiffest (ω 46) to stay stable. Before, a frame
longer than about 1/23 s (a slow machine, a hitch) made them diverge and his skeleton flew apart.

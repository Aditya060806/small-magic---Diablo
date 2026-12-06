# UI slice: integration handoff for the boss team

From the UI slice (`feat/ui-slice`, frozen at tag `ui-slice-frozen`) to the boss production branch
(`feat/presence`: Orvane's Blender-authored animation, the Ashen Verdict, its VFX and sound). Its purpose is to let
both land on one branch without regressions or conflicting changes. Written 2026-12-04 against `feat/presence` at
`e59d94b`, plus its uncommitted work at that time.

## 1. Where the two branches stand

- **Common base:** `6d86c9d` (the feel lab merge).
- **Trial merges are clean** (`git merge-tree`, nothing written to either branch), both against:
  - `feat/presence` as committed;
  - a snapshot of its working tree with its uncommitted edits (`git stash create`; its stash list untouched).
- **The only file both edit is `src/king.js`.** The edits are in different regions:
  - UI: how his HUD is made (`createHud`), and his lines and great words (§4);
  - boss: animation, the Verdict, condition.
- **Each side also edits different files under `src/feel/`:**
  - UI: `gym.js`, `panel.js`, `replay.js`, `vfx.js`;
  - boss: `anim.js`, `director.js`, `recipes.js`, `warden-acts.js`.

**Recommended order:** merge `feat/ui-slice` into the integration branch first, then `feat/presence` on top. The
UI is frozen and small; the boss work is large and still moving, so its later commits rebase or merge onto a stable
HUD.

**Line endings are part of the contract** (a whole-file churn otherwise, and the merge stops being clean):

| CRLF | LF |
|---|---|
| `src/combat-hud.js` | `src/main.js` |
| `src/king.js` | `src/hud.js` |
| | `src/ink.js` |
| | `src/dev.js` |
| | `src/mahoraga.js` |
| | `src/feel/*.js` |
| | `index.html` |

Write files back as they were read.

## 2. Who owns what

- **The UI owns these; change them only through the API below, or ask:**
  - `src/combat-hud.js`: his band, your life line, his card, his spoken lines, a spell's name, the ceremonies, the
    peril mark, the hush;
  - `src/ink.js`: the shared pen, the ink front, washes and ash;
  - `src/hud.js`: the spell hand;
  - `src/dev.js`: the development stack;
  - the `#spells` and dev CSS in `index.html`;
  - `public/fonts/`.
- **The boss team owns:**
  - everything Orvane does and shows in the world: `king*.js`, `king-verdict*.js`, `condition.js`, `gait.js`;
  - the feel director's recipes.
- **`src/king.js` is shared.** The UI's part of it:
  - the `createHud(slot)` line;
  - the `LINES` table, cut to one line per beat by the copy audit (`ui/copy/COPY-AUDIT.md` in the design repo);
  - `WORDS`, the Rift's three beats and the first-cast names.

  Keep these as they are. Add lines to `LINES` only with the same economy (he is assured, and says little).

## 3. The API a boss uses

**`combatHud().boss(slot)`** (king.js `createHud`) gives a face with these methods:

| Method | Use |
|---|---|
| `show(on)` | his band, inked in when shown |
| `life(k)` | his life, 0..1. The ghost and the hang in stopped time are the HUD's own. |
| `posture(k, state)` | `state` is `''`, `'hot'` or `'broke'`. A break flashes ember for one frame and clears the HUD for 1.2 s. |
| `say(text)` | his line under the band, two at most. While his card is up, it sits under his name. |
| `epithet(text)` | a phase's title in his band, inked in |
| `card(on)` | his title card (the HUD is cleared for it) |
| `bars(on)` | letterbox |
| `fallen(text, delay)` | his fall: one line across the view |
| `peril(at, eta)` | **the mark for a blow that cannot be met** (crimson diamond at a world point) from the tell to the release. Use it for unblockable and unslippable blows only; it means "do not be there". |

**Clearing the screen for a cinematic moment.** Either way is enough; don't do both:
- `feelBus.emit('hud:hush', { s: 1.6, calm: false })`, which needs no import;
- `combatHud().hush(s, calm)`.

What it clears and for how long:
- It clears everything: the band, your life line, the spell hand and the aim mark, in 200 ms.
- They come back after `s` seconds (at most 6). With `calm`, they return 600 ms after the world's colour is back.

**Keeping a telegraph readable under the band:**
- `feelBus.emit('hud:clear', { at, s })` or `combatHud().clearFor(at, s)` posts one point for a while;
- `combat.keepClear = () => [Vector3…]` sets the points checked every frame.

See §5.

**Already automatic, so don't duplicate it:**
- the director's tier-3/4 moments, which include the Verdict's `broken` and `punish`;
- a posture `break`;
- his card;
- your fall;
- his fall.

**`cry.js` and `combatHud().word(key, text)`:** a great spell's name, once per visit, low on the screen. This is for
the player's own words. His great words go through `WORDS` in king.js.

## 4. The screen contract (what the HUD occupies, and what it leaves the fight)

All in `u` = min(1vh, 0.61vw); 16:9 numbers at 1280×720.

| Part | Where | When |
|---|---|---|
| His band | top centre, 28–72vw, within the top 16vh | his fight, unless hushed |
| His lines | under the band, centred | when he speaks (two at most) |
| His card | low in the left third | his coming (the rest of the HUD is hushed) |
| A spell's name | bottom centre | once per great spell per visit, 2.2 s |
| Your life | low left, a hairline | hurt, or in a boss fight |
| The spell hand | low right corner; the set fans out only while changing spell | always (the neighbours only in fights) |
| Peril mark | at his striking hand, in the world | tell → release |
| Dev stack | top right, below 16vh, above the hand (`?dev`/`?gym`/`?why` only) | dev only |

Measured in a real fight (`tools/ui-clear-check.mjs`, 40 s at 1280×720, 1024×768 and 2560×1080):
- **His hands and head:**
  - never under the life line or the spell hand;
  - under the band 0% of the time at 16:9 and 4:3, and 1.8% at 21:9 (him close, a hand raised high) before the
    yield; 0 at every size after it (§5).
- **His figure's screen box:** covered by the HUD under 1% on average, at most 4%.

**For the boss team, so the fight keeps the screen it needs:**
- **Telegraphs that start high, above his head**, such as the Verdict's leap or an overhead wind-up: post their origin
  with `hud:clear` and the band yields (§5). If the whole top of the screen must be clear, emit `hud:hush` for its
  duration instead.
- **Ground telegraphs** (rings, the crescent's reach line) are not covered at any aspect ratio, except at the screen's
  extreme bottom corners, where the life line and the hand sit. Don't start a telegraph's readable edge in the bottom
  10% of the screen.
- **Cinematic framing:** compose inside the centre. The HUD's edges are fixed. A moment that wants the whole frame uses
  `hud:hush`, or a tier-3/4 director moment.
- **Don't draw text in the world or on screen for a boss.** His words go through the HUD (`say`, `WORDS`), so they
  are inked, budgeted, and placed where the screen contract allows.

## 5. The band yields to telegraphs (round 4)

When something that must be read comes up under part of the HUD, that part gets out of its way and comes back 250 ms
after it has gone:

| HUD part | What it does |
|---|---|
| His band | the wash under his name goes, and the name recedes to 45%. The bar (a 0.6u line) stays, so his life is always read. |
| His lines | recede to 22% |
| The spell's name at the foot of the view | recedes to 22% |
| The open spell fan (the set out for 2.5 s after a change of spell) | folds back to the resting hand at once (`hud.js` ends its time out). At 4:3 it used to sit on his cloak and legs. |

**What counts as something that must be read:**
- **His hands, head, hips and feet,** every frame (`main.js` gives `combat.keepClear` a function returning those
  world points).
  - If the rig loses one of those bones, it is dropped from then on and never throws.
  - A boss of another kind sets its own points.
  - Mahoraga isn't wired yet (§7).
- **The origin of any active peril mark.**
- **Any point a boss posts:**
  - `feelBus.emit('hud:clear', { at: Vector3, s: 0.6 })`, or `combatHud().clearFor(at, s)`;
  - use it for a telegraph that starts high, such as a leap's apex, an overhead sigil or a falling strike's origin,
    for the length of its wind-up.

**How it's done:** the zone is measured when laid out, never per frame, and only a few points are projected each
frame.

**Measured** (`tools/ui-clear-check.mjs`: 40 s fights, a spell change every 3 s so the fan is tested open):
- his hands, head and hips under an opaque band, line, life line or hand went from 1.8% of the fight at 21:9 to 0 at
  every size;
- the band yielded 1–3% of the time, in single clean episodes, with no flicker;
- at 4:3 the fan folded for him when he came under it.

**Rules the boss team should hold to** (critique 4 §4; these yields are what keep them true):
- **A line is never more important than a tell.** Don't have him speak (`say`) in the wind-up of an overhead blow;
  say it after the release. At most one line while a telegraph is live.
- **The card and the victory line own their thirds while they're up:**
  - the card: lower left, 9–31vw by 62–77vh, during his coming;
  - the victory line: 43–53vh, for 3.3 s after he falls.
  
  Nothing essential belongs there then.
- **A cinematic moment longer than the hush's 6 s needs a decision with the UI owner,** not a second hush.

## 6. After merging: what to run

```
node build.mjs && node tools/serve.mjs dist 5550 & node tools/serve.mjs dist 5556 &
CHROME=... node tools/king-check.mjs          # Orvane's encounter, his band read through the HUD
CHROME=... node tools/king-mind-test.mjs      # his mind (19)
CHROME=... node tools/feel-ui-check.mjs       # the feel panel and Gym UI
CHROME=... node tools/gym-check.mjs
CHROME=... node tools/book-keys.mjs 5556      # the book of spells and the hand's keys (18)
CHROME=... node tools/ui-band-check.mjs       # his band is on in a ?king=fight fight, however long the title was waited on
CHROME=... node tools/ui-clear-check.mjs      # the HUD keeps out of his way (fails if any part covers his hands/head/hips while opaque, or smothers him)
CHROME=... node tools/ui-combat-shots.mjs --out <dir>   # the HUD's stills, for eyes
```

Plus the boss team's own: `verdict-check`, `condition-check`, and the others they own.

**Known environmental failures** (they occur on the slice's base build too, and are not regressions):
- **`hud-check` and `resize-check` time out when the GPU is shared** with another headless browser:
  - `hud-check`'s screenshot waits for a frame that never comes;
  - `resize-check` gives the game only 60 s to be ready, and a cold load under contention measured 95–105 s on both
    builds.
- **Run checks one at a time.** Two sessions' checks on one GPU have caused `GL_OUT_OF_MEMORY`.
- **`book-keys` used to fail cold** (10 failures) because it waited by the clock. It now waits for the game's frames,
  and passes with every frame delayed 600 ms.

## 7. Known and deliberately left

These are not blocking. They are in `ui/slice/CRITIQUE-UI-4.md` in the design repo, and wait for playtest evidence:

- **P1:** detached streaks in the daylight wash read as a smear.
- **P2:** the fight neighbours are very quiet. Raise their glyphs from 45% to 60% if playtesters can't tell what comes
  next.
- **P3:** a rim for the life line's ink anchor.
- **P4:** ember cracks are paler than the ember token.
- **P5:** the epithet is small at 4:3.
- **P6:** the book still has two icon systems.
- **Critique 4 rule 4:** the spell's name moving off the ground to the hand when a ground telegraph is at the
  player's feet. It yields instead for now (§5).
- **Mahoraga isn't on the slice's HUD.** He keeps his older one (`mahoraga.js`, `sharedHud`), and nothing yields to
  him yet. Wire his points with `keepClear` when his band moves over, after his colour is chosen.

## 8. Open decisions (the owner's)

- **Mahoraga's colour.** His band is not yet the slice's; he still has his own older HUD (`mahoraga.js`,
  `sharedHud`). Bone (`#e6dfcc`) with bronze (`#a88a5a`) is suggested. The cracks are tested legible on a bone bar
  (`08b`).
- **Defeat wording** ("Felled") and the "Try again" prompt.

# Boss Mode

A boss fought on purpose: **Bosses** on the title menu (and in the sandbox's pause menu) opens a page with a card for
each boss. Choose one and the fight begins in full ceremony. When it ends, a result shows what happened, a grade, your
best, and the boss's leaderboard on Patch.

Code: `src/boss-mode.js` (bosses, loadouts, the fight, the tally, the grade), `src/boss-ui.js` (the pages),
`src/leaderboard.js` (Patch), hooks in `src/main.js`; styles in `index.html` (`#lobby[data-page="bosses" | "boards" |
"result"]`). Check: `tools/boss-mode-check.mjs` (the whole flow) and `tools/boss-board-check.mjs` (Patch's leaderboards,
under `pch dev`).

## The main menu, and the address bar

A plain load of the page (what Patch launches, `index.html` with nothing after it) shows the **main menu over the title
picture as soon as loading ends**, in place of "Click to begin". The first choice made in it, by click, Enter or a pad,
is the gesture that wakes the sound and takes the mouse.

The menu, in order: Sandbox, **Bosses**, Practise, Play a friend, Quick match, Controls, Settings, Credits.
- Bosses is second, right under Sandbox. The two always-there ways to play alone lead, the new mode is easy to see,
  and it stays ahead of the duels, two of which only work on Patch.
- **Sandbox** begins the sandbox in place, with no reload.
- **Bosses** opens the Bosses page.
- **The duels** load the duel's own page and go straight into the one chosen (`?duel&then=practise|friend|quick`).
  Play a friend and Quick match are live wherever Patch's rooms are (`window.patch.rooms`). Practise works anywhere.
- **Leave to the title** from the sandbox, a duel or a boss fight comes back to this menu.

The address stays plain on the main menu. `?duel`, `?then`, `?sandbox` and `?boss` are taken out of it
(`history.replaceState`) once acted on, so a refresh or Patch's own launch is always the main menu. A boss fight keeps
`?boss=…` while it's fought, and going back to Bosses cleans it.

Links that say where they go skip the menu: `?sandbox`, `?boss=…`, `?duel`, `?king=…`, `?gym`, `?feel`, `?verdict`,
`?still`.

## How it is loaded

Boss Mode is its own load of the page, `?boss=orvane` or `?boss=mahoraga`, as the duel is `?duel`. The sandbox's own
load is untouched; everything Boss Mode changes is behind `bossAsked` in `main.js`:

- **The feel director is on** (what `?feel` does: the Hung Blow, counters, posture-break ceremonies, the clarity guard,
  the answers of `src/feel/intercept.js`), without `?feel`'s development layer.
- **Orvane wears his authored body and its aura** (`king.js` `MODEL`: any `?boss` load).
- **The boss's nine spells are on keys 1 to 9.** Nothing is written to `small-magic.bar`, so the player's own loadout is
  exactly as they left it when they go back to the sandbox. There is nothing to restore, because it is never replaced.
- **The limits only ever stop a spell from starting.** Going on with one, or ending one already under way, is never
  refused:
  - The World pressed again, or T, lets time move, even while Mahoraga holds you (that trap is fixed in the sandbox
    too);
  - Unlimited Void let fall;
  - the Shrine's choice;
  - the Cleave's drag;
  - a held spell let go.
  
  The limit is asked again while the button is held, silently, so a button held from a free spell onto a resting one
  casts nothing. Each spell's rest, charges and opening belong to the spell (Boss Mode's own state, by its key):
  switching away and back changes nothing, and the spell hand shows every slot's rest counting down. **The World's rest
  begins when its time stop ends.** **The limits' clock stands still while your own time stop holds the world**, so
  The World is never a way to wait out a rest or stretch an opening. Retry, a new fight, resets them all.
- **A foe wears a rim of light while your time stop holds** (`src/boss-outline.js`, Boss Mode and the sandbox alike):
  - in his own colour: Orvane ember gold, Mahoraga pale gold;
  - an inverted hull on his own skinned body, so it follows every pose;
  - its alpha taken out of the picture (as the feel director's protected colours are), so the grey of stopped time
    doesn't touch it;
  - in over 0.15 s and out over 0.2 s, with nothing made per frame.

  His frozen projectiles aren't rimmed yet.
- **No flying.** Space twice doesn't take you up (the sandbox keeps it). A jump, the dash (and its upward vault, the
  answer to Orvane's crescent) and the kept jump are as ever. A fight begun while flying sets you down. The Controls
  page says so in Boss Mode.
- **The book is sealed.** Tab says so in the prompt's place ("The book is sealed · a boss fight's spells are fixed"),
  and the Bosses page says it under the cards. R (reset the meadow) does nothing in a fight.
- **Each fight starts clean:** the meadow put back (no fire, no frost, no scars, the hamlet standing), whoever plays at
  the meadow's start, the why log cleared.
  - **Orvane:** called without `skip`, so his whole arrival plays (9.8 s), then the fight. In Boss Mode his band inks in
    as his name card crumbles (`combat.early`): about **2.3 s after he has risen**, measured in game time. The sandbox
    keeps the card's full hold.
  - **Mahoraga:** the untamed ritual. Boss Mode says the words for you (4 s, you are held as in the sandbox); he comes up
    out of the shadow, and the fight. Beating him here doesn't subjugate him in the sandbox: the result is shown before
    his subjugation beat, and the meadow is put back.
- **Pause** (P, Esc, Start): Resume, Retry, Controls, Settings, **Leave the fight** (the Bosses page again, in place).
  On the Bosses page in Boss Mode, Esc does nothing; **Leave to the title** is its own line.
- **Retry** and choosing the other boss happen in place, with nothing loaded again. Only going between the title and
  Boss Mode loads the page.

**A fall ends the fight.** Orvane's own rule (three falls and he leaves bored) is for the sandbox. In Boss Mode the
first fall is the defeat: the drained world and "Felled" play, then the result.

## The loadouts, and their limits

Fixed for now (the owner's call). The rule both obey: **never both Unlimited Void and Nova Within.** The audit's
degenerate route (Void → posture break → Nova: 2,720 of 4,061 damage) needs both. Neither boss gets Nova Within (3,200
at the heart, a one-shot).

**Why there are limits.** The owner's playtest killed Mahoraga in **15 s** with the Shrine, plus six Cleaves, taking
no damage. That was a B. Fixed spells alone don't make a boss fight: the strongest of them, cast back to back, end it
before any of its mechanics can happen. So in a boss fight (never in the sandbox) every spell of weight has a limit,
and every boss has a guard on what can reach him. Both are shown to the player.

**The limits** (`BOSSES[id].limits` in `src/boss-mode.js`; checked as the cast button goes down, `spells.js` `gate`):
- **Light spells** (Fire, Frost, Wind) are free. They're what you fight with between answers.
- **The Cleave rests 8 s** after each cut, so it can't be chained.
- **Great spells rest between casts:** Tornado 25 s, Singularity 30 s, The World 35 s, Explosion 45 s, Void Lance 45 s.
- **Each boss's domain-level spell has one charge per fight, and only in an opening** (BRIEF §4.4: openings come from
  skill). An opening lasts 8 s.
  - **Orvane: Unlimited Void.** His openings are a posture break, a thermal shock, Verdict Broken, or his Ashen Court
    opened. The Void is the counter to his Court, so his Court opening it is the domain clash the brief wants.
  - **Mahoraga: the Shrine.** His openings are a jammed wheel, or him cut apart. This is the brief's "feed him a cheap
    element on purpose to make a turn, then jam it with your great spell", with the Shrine as that great spell.
- **On the spell hand** (`src/boss-limits-hud.js`, an overlay on hud.js's faces from outside):
  - a resting spell is dimmed under an ink sweep that wanes as it comes back, with the seconds left;
  - a spell with charges wears its count;
  - an opening-gated spell wears a lock, which turns gold while an opening lasts;
  - pressing a spell that can't be cast says why, in the prompt's place: "Cleave · ready in 5 s", "Shrine · needs an
    opening: his wheel jammed, or him cut apart", "… spent for this fight".
- **The Bosses card** says it: "Unlimited Void (or Shrine): one charge, opened by a break (a jammed wheel) · the rest of
  the great spells rest between casts".

**The guard on what reaches a boss** (`RAIL`, `createRail`, hooked into `king.js` and `mahoraga.js` `takes` through
`api.limit`, and set only while a Boss Mode fight is fought):
- **No single hit takes more than 12% of his life.** That's 360 for Orvane and 312 for Mahoraga. Nova Within would have
  been 3,200, the Void Lance 1,100, a Cleave 480.
- **No more than 15% of his life in any 3 s.** A storm (the Shrine's cuts, gathered) or a chain of answers can't melt
  him.
- **No phase skipping** (BRIEF §5.3). At two thirds and one third of his life he's held for 3.5 s: damage past the line
  waits there while his phase turns (Orvane's ascent; the General's wheel).
- **His adaptation matters again.** A fight now lasts minutes, so Mahoraga's wheel turns against whatever is repeated,
  and repeating a spell visibly loses value.
- **Mahoraga in the arena takes 1.6× and heals a quarter as much at a turn** (`rail.takes.mahoraga` 1.6, `turnHeal`
  0.25, through `api.healK`). The sandbox heals 75% of what that element did since its last step. The limits took away
  the burst that used to outrun his healing, and without this he out-healed any varied fight. The scale comes first and
  the guard after it, so the Shrine one-shot stays impossible. He still learns, resists what's repeated, and heals; jams
  still turn the grey into real damage.

  The skilled bot's results as these were tuned, at 6.5 minutes:
  - sandbox healing: about 70% left;
  - healing 0.5: 31% left;
  - 1.3× and 0.25: 22% left;
  - 1.6× and 0.25: 1% left.

  That bot severed him once in 38 Cleaves and never threw a Lance, so a person should clear him well inside that.

**All of it is in one block, `BOSS_TUNING` at the top of `src/boss-mode.js`:** the limits, the opening's length, the
rail, Mahoraga's scale and turn-heal, and the grade's weights, parts, pars, answer thresholds, grade floors and least
clear. It is commented for retuning after a playtest.

### Orvane, the Ashen King: answers to his kit (BRIEF §5.3, §7.1)

| Key | Spell | Limit | Why |
|---|---|---|---|
| 1 | Fire | free | The counter after a perfect slip (×1.5, posture), and thermal shock's second half. |
| 2 | Frost | free | Quenches his fire tells, builds chill, freezes him for the shatter: the fight's biggest posture. |
| 3 | Wind | free | A gust turns his Rends and shards (the interception answer). |
| 4 | Explosion | 45 s | Slow and huge: it only lands in his openings (Skyfall's landing, the Verdict's absorb, a break). |
| 5 | Singularity | 30 s | Terrain and control: held open where he means to go. |
| 6 | Tornado | 25 s | Area denial and a moving wall against his strings. |
| 7 | The World | 35 s | The Hung answer: his blow hangs, and you strike it back. |
| 8 | Cleave | 8 s | Sever: cuts his sigils and Rends; capped like everything else on him. |
| 9 | Unlimited Void | 1, opening | The counter-incantation and the domain clash against his Ashen Court. |

Left out: **Nova Within** (the degenerate route). **Void Lance** (a Void-overrun King can't dodge it: the same route
at 1,100). **The Shrine** (a sure-hit storm on top of the Void). **Mahoraga** (an ally would quietly fight him for you,
BRIEF §7.2).

### Mahoraga, the Divine General: a spread that tests his adaptation (BRIEF §7.2)

| Key | Spell | Limit | Why |
|---|---|---|---|
| 1 | Fire | free | Cheap and fast: the element to feed him on purpose, to make the wheel turn. |
| 2 | Frost | free | A different element for the jam. |
| 3 | Wind | free | Turns his thrown slab aside (one of its four answers). |
| 4 | Explosion | 45 s | A heavy different element to jam a turn with. |
| 5 | Singularity | 30 s | Another element, and it holds him. |
| 6 | The World | 35 s | Strike the slab in stopped time and it goes back at him for 420 (another of its answers). |
| 7 | Cleave | 8 s | Cuts him apart (an opening), and splits the slab. Once every 8 s, not six in a row. |
| 8 | Void Lance | 45 s | Erases the slab; a great spell to land when the wheel turns. |
| 9 | Shrine | 1, opening | The storm that cuts him apart; now his finisher, earned by a jam or a cut, and capped. |

Rethought after the playtest: the Shrine and the Cleave stay, because cutting him apart is his fight's signature. They
now cost what they're worth: the Shrine is one earned finisher, not an opener; the Cleave is an answer every 8 s, not a
weapon. **Left out:** Nova Within (it one-shot his phases); Unlimited Void (Void → Nova again, and the Void and the
Shrine clash with each other).

## What the result shows

The numbers are counted while the fight is on: from his first moment of fighting to his fall or yours. Counting stops
there; the after (his fall's ceremony, your Felled) isn't counted.

| Line | From |
|---|---|
| Result, time | Real time while fighting. A hit-stop or slow motion is lived through, as the why log counts it. |
| Damage taken, hits taken | Every `why.hit` that wasn't absorbed by the 0.6 s grace (the why log's own numbers; `why.listen`). |
| Struck most by | The move named most often in those hits. Mahoraga's strikes now carry their move's name (`entities.harm` `move`). |
| Perfect dodges | `why.met` with `perfectDodge` (Orvane). |
| Blows slipped | Mahoraga's: the dash's slip (`why.slipped`). His blows have no "perfect" yet. |
| Counters landed | feel bus `counter` (Orvane). |
| Posture breaks | feel bus `break` (Orvane). |
| Verdict Broken | feel bus `verdict` with `name: 'broken'`: the Verdict's last blow perfectly slipped. |
| Times cut apart | Mahoraga sundered (Cleave or the Shrine's great cuts): each time he goes into pieces. |
| Adaptations he reached | His wheel's turns (`adapt.turns`), the most he reached. |
| Wheel jammed | His jolts (a different element at the turn), `mahoraga.wild.jolts`. |
| Spells cast | Each spell's own moment of casting. Fire, Wind, the Lance, Singularity and Explosion count as they are thrown (`spells.threw`). Frost counts as it starts pouring. Tornado, The World (stopping time), Cleave (the cut), Unlimited Void and the Shrine (opening) count on their own state. |

## The grade

A **score out of 1000**, in three parts. A loss gets no score and no grade. **Answers** are the things a boss is
beaten by, counted:
- **Orvane:** perfect dodges, counters, posture breaks, Verdict Broken, thermal shocks, deflections.
- **Mahoraga:** wheel jams, times cut apart, deflections, and one per three blows slipped.

```
points  = 30·perfect + 45·counters + 70·breaks + 80·verdictBroken + 40·thermal + 30·deflects     (Orvane)
        = 12·slipped + 60·cutApart + 70·wheelJammed + 30·deflects                               (Mahoraga)
victory = 150                                       a win is worth something on its own
answers = 400 · (1 − e^(−points / 300))             the skill, saturating
unhurt  = 250 · clamp(1 − damage / D, 0, 1)         D: Orvane 300, Mahoraga 600 (230 against him is an ordinary clear)
time    = 200 · clamp((slow − t) / (slow − fast), 0, 1) · min(1, answers / 6)
          Orvane: fast 150 s, slow 480 s · Mahoraga: fast 120 s, slow 420 s
score   = round(victory + answers + unhurt + time)
grade   = S ≥ 850 · A ≥ 720 · B ≥ 560 · C ≥ 400 · D below
then    fewer than 3 answers: C at most · fewer than 6: A at most
        a win is a C at least, unless it barely counts (fewer than 3 answers and slower than the slow par)
```

- **Re-scored (playtest, 2026-12-05): the owner's first Mahoraga clear** (3:26.8, 231 damage, 16 hits, 11 slips, one
  cut, no jams) was a D at 375. It is now a **B at 588**: Victory 150, Answers 189 (4), Unhurt 154, Time 95.
- **The result says why, in one line:** what lifted the grade most, then the one thing to do next. That's the weakest
  part's advice:
  - Mahoraga: "Jam his wheel: change element before it turns", "Cut him apart with the Cleave", "Slip the Shockwave";
  - Orvane: "Slip on his glint for a perfect dodge, then counter with fire", "Frost, then fire: thermal shock breaks his
    posture", "Spend each opening".

  The breakdown reads "Victory 150 · Answers 189 (4) · Unhurt 154 · Time 95".
- **Other reference runs under it:**
  - the 15 s Shrine cheese: C 506 (held to C, one answer);
  - the skilled bot's 1:47 Orvane: S 929;
  - an honest 5-minute Orvane with 7 answers and 160 damage: B 624;
  - a 9-minute win with one answer: D 205, the only kind of win that can still be a D.
- **Speed alone earns nothing.** Time points are only paid in proportion to the answers that earned them (full with
  six or more).
- **A clear without real answers is held down.** The 15 s Shrine clear is a **C** at best; with the limits it can't
  happen in 15 s anyway.
- The result shows the answer count and the three parts under the score, and says when the grade was held down and
  why.
- The weights and pars are in `BOSS_TUNING` in `src/boss-mode.js`. `tools/boss-balance.mjs`
  measures them.

**Personal best:** per boss, in this browser (`small-magic.boss-best`; storage is in `try`, so private windows just
don't keep it). A better score replaces it and the result says **New best!**. The boss's card shows the best, its grade
and its time.

## The leaderboard (Patch)

- **One stat per boss** in the game's settings on Patch: `boss-orvane` and `boss-mahoraga`. Each is a number, higher
  is better, the best kept, no period, and written by the player's own game (`patch.score`). The value is the
  **score** (0 to 1000). The grade comes from the score, so each row shows both. This beats a fastest time: it rewards
  how you fought, not only how quickly.
- **After a clear:**
  - signed in: the score is posted and the result says "Posted to the leaderboard: #n";
  - a guest: the result says "Sign in with Patch to post your score" and offers **Sign in and post**.
  - The Leaderboards page (from the Bosses page or the result) shows each boss's top 8, with name, grade and score, and
    your own row marked (and added below if you're further down). The Bosses card shows your place on Patch.
- **Hyperion** (his own load, `?boss=hyperion&level=`, `src/hyperion.js`) has **a board for each level**:
  `boss-hyperion-easy`, `boss-hyperion-normal` and `boss-hyperion-hard`, made the same way (score 0 to 1000, the best
  kept, written by players). His result is graded by the same formula (`gradeOf`) with his own answers: **blows
  evaded** (one of his moves that never touched you, counted 1.6 s after it ends, while its fronts still run; 25),
  **his thrown sun cut** out of the air with the Cleave (80), and **his supernova come through untouched** (90). Your
  life is 100, so `unhurtAt` is 100; his pars and least believable clears are his level's (`hyperionPar`,
  `hyperionLeast` in BOSS_TUNING). He is kept out of `BOSSES` (main.js reads a boss named there as a Boss Mode fight):
  `HYPERION_BOSS`, `bossOf(id)`, and `BOARDS` (each board by its id) stand for him. His result page's Retry loads his
  fight again; his best per level is kept as `hyperion-<level>` in the bests, beside the old best times.
- **Off Patch** (local, a plain host): `window.patch` isn't there. The boards say "Leaderboards appear when playing on
  Patch" and nothing is called. Everything else (results, grades, bests) works the same.
- **Sanity before posting** (`sane()`): only a win; a whole score from 0 to 1000; damage and hits not negative; a fight
  time between the least believable clear (60 s of fighting, for both: below the rail's own floor of about 25 s of
  perfect damage, with the cooldowns, the floors' holds and his mending on top) and an hour. Anything else
  says "This clear cannot be posted". A stat that players write can still be forged by someone determined. Making that
  impossible needs room code to referee a single-player fight, which would be out of proportion here.
  `remove_leaderboard_score` takes out a bad one.
- **Tested against Patch's sandbox** with `pch dev` and its test players (`tools/boss-board-check.mjs`):
  - two players' posts ranked in order;
  - a lower later clear left the best in place (checked with `get_leaderboard`);
  - a guest asked to sign in, and nothing posted;
  - a 9 s clear refused.

  The sandbox was wiped afterwards (`reset_sandbox`). Live players' boards start empty and fill the same way once a
  release with Boss Mode is published.

## Balance, measured (tools/boss-balance.mjs)

Real-time fights through the game's own inputs, the bot mortal, with the final tuning (1.6× and 0.25 for Mahoraga).

| Boss | Bot | Result |
|---|---|---|
| Orvane | skilled (slips on the glint, counters, frost then fire, Cleave, the resting spells, the Void in an opening) | **won in 1:47, S 897**: 17 answers, 49 damage taken, 5 breaks, 2 holds at a phase floor |
| Orvane | spam (the Void, Cleave, Explosion on cooldown, nothing else) | **lost at 21 s**: no clear, no grade |
| Mahoraga | skilled (dodges as his blow is due, varied elements, jams the turning wheel, Shrine in an opening) | no clear in 6.5 min: **1% left**, 3 holds |
| Mahoraga | spam (the Shrine and Cleave, nothing else) | **lost at 37 s**: one cut, the Shrine never opened |

Caveats: the bot is a weak proxy for a person. Its Cleave severs rarely (1 in 38) and its Void Lance never fired. Its
Orvane fight is close to perfect play (7 perfect dodges, no missed slips), so a person's clear should be slower than
1:47. Against Mahoraga it should be faster than the bot's 6.5 minutes. The owner's playtest decides the next tuning.

## Left for later

- His arrival's cinematic shows the spell hand over it (as in the sandbox).
- The pars are guesses until people play it.
- Mahoraga has no perfect-dodge rule yet, so his fight counts slips instead.
- The loadouts are fixed. A choose-your-nine mode would need its own leaderboard, or the scores would stop comparing.

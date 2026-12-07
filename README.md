---
kind: game
engine: three.js
---

# Small Magic: Eclipse

## Dragon encounter remix

This fork keeps Eclipse's existing spells and bosses, and adds **Dragon Summon** and **Indra's Spear** to the sandbox spellbook. On a fresh spell bar, **1** summons Vahni and **2** equips the spear. Existing saved bars stay as they were; use **Tab** to assign the new spells.

**Shapeshifter** is the third spell on a fresh sandbox bar. Cast it to open three wheels and become **Mahoraga**, **Orvane**, or **Hyperion**. Existing saved bars can assign it through the spellbook (**Tab**). Each form uses the boss's body and has six direct attacks or defenses, with its own cooldowns. Mahoraga's wheel adapts to repeated damage; Orvane can sustain his Court and raise the Null Veil; Hyperion can eclipse his sun. While transformed, move and dash as usual, press **1–6** to choose a power and left click to use it. Press **G** or **Tab** to switch forms, or **0** to return to the Warden. On a controller, use the shoulders to choose powers, the right trigger to use one, and View to change form.

Vahni flies, climbs to a 120 m sky ceiling, dives, lands, and attacks with fireball volleys, fire breath, and a shockwave. The World stops the dragon and its projectiles; its neck tilts as time freezes. Hold Indra's Spear for **3.5 seconds** to charge a visible lightning wrapped weapon, then release to throw it. Two full hits defeat Vahni. Cast Dragon Summon again after the fight to retry, or press **R** to reset the meadow.

Build with `npm ci` and `npm run build`; run `node tools/eclipse-dragon-check.mjs` for browser encounter checks. The new Fire Dragon model is by vinish.dev, CC BY 4.0; the spear is by KayKit, CC0.

Staff magic in a painted meadow, in two ways.

- **The duel:** one wizard against one, with another player on Patch (a friend by a link, or a quick match) or
  against a rival the game makes. Lightning, fire, a ward, a wall of stone, an explosion, frost and a dash; the
  first to win three rounds.
- **The sandbox:** alone, with twenty-seven spells, from a fire bolt to a tornado, a black hole, the stopping and winding
  back of time, the Cleave, a line drawn across the view that cuts everything along it, and the Void Lance, Draw and
  Spurn made one and thrown, which erases whatever it passes through and leaves a round trench to the edge of the land,
  and Nova Within, which turns everything round its caster to dust and leaves them standing under a barrier in a crater; a hamlet whose
  buildings and trees really come apart; and ground that breaks with them: an explosion leaves a crater that stones come to rest in, the Cleave
  leaves a small ravine where it meets the meadow, and on the hill at the north end it takes the whole top off:
  that slides away with its grass still on it and breaks into blocks that can be climbed,
  cut again and blasted. R puts it all back. The twelfth spell calls Mahoraga, who hunts you through the meadow
  and learns from the spells you use against him; the thirteenth is Unlimited Void, the fourteenth the Shrine, and the
  fifteenth breaks the seal on a shard of a burnt crown, and Orvane, the Ashen King, steps into the meadow to fight you.
  The book also carries Gather, Zenith, Doom, Gaze, Zeus's Spear, Ward, Constellation, Earth and Vermilion.
  Earth raises stone pillars by default. Add `?dragons` to the sandbox URL for its earth-dragon variant.

The meadow is drawn by code. Hyperion has his own model and animation clips. The figure every player is seen as, the Warden, is
made in code too (`src/warden.js`), so a fresh copy has the duel as well as the sandbox. What is painted or recorded:
the spell medallions, the frame of the life bar, the book of spells, the music, and recordings laid over the sound.
**The recordings, and the old Mixamo wizard (`?wizard`), are not in this repo** (below); without them the game is
whole, and sounds more plainly.

![The explosion being gathered over the keep](docs/rune-circles.jpg)

[Play Small Magic: Eclipse on Patch](https://patch.gg/games/oddava/small-magic)

## Boss fights

Choose **Bosses**, then **Hyperion** at the title to challenge Hyperion, the Sun That Walks, on Easy, Normal or Hard.
His encounter has a separate nine-slot spellbook and free dashes. A clear is graded and scored like the other bosses, with its own leaderboard on Patch for each difficulty.
Press Space in the air to dash up or Q to dash down. On a controller, use the jump button in the air to dash up and press the left stick to dash down.
Press R after the fight to retry or P for the menu.

## Mahoraga and the Book of Spells

In the sandbox, open the Book of Spells and put **Mahoraga** on one of your nine spell slots. Hold cast through
the entire incantation to summon the Eight-Handled Sword Divergent Sila Divine General Mahoraga. Releasing
early cancels the ritual. Keep an eye on your life bar. If Mahoraga fells you, the ritual ends.

The wheel turns as Mahoraga adapts. He recovers some of the damage and becomes harder to hurt with the same
spell. A heavy hit can break his left forearm, taking away his punch and throw until the wheel repairs it.
Change spells when the wheel turns and use his recovery after an attack to make space. For Hollow Purple, equip
**Void Lance**, hold cast until Draw and Spurn merge into a violet orb, then release toward Mahoraga. Hold
through the full incantation for a larger shot.

Defeating Mahoraga unlocks him as an ally and saves the unlock in your browser. Summon him again, tap cast to
send him where you aim, or hold cast to dismiss him. With Mahoraga selected, press his assigned number key
again to switch between the ally and the ritual, or use Settings. If you start the ritual while your ally is
out, the two will fight.

## The Ashen King

Orvane, the Ashen King: a sorcerer-king out of the ashes of a burnt kingdom, this game's own, made in code like
everything else here. Tall, ash-grey skin crossed by fissures that glow like embers, a crown of black horn grown out of
his skull, a long ragged mantle over bare arms. Put **The Ashen King** on a slot from the Book of Spells (it is not
carried by default), hold cast until the seal on the crown-shard breaks, and let go. He is no one's: he fights you, any
Mahoraga in the meadow, and another of himself if you break a second seal while he stands. `?king` puts the shard in
hand; `?king=fight` calls him at once, `?king=2` half-hurt and interested, `?king=3` badly hurt and serious,
`?king=mirror` two of him. `?king-r=200` widens his Court.

He is not a pattern. He sees what there is to see (where you are and how you move, what you are casting as far as it
shows, Mahoraga's wheel as it turns, what his own edges did) with a reaction time, and decides:

- **He measures you first.** Bored, his output is low; he lets you strike first and toys with you. Hurt him, show him
  something new or nearly kill him and his interest rises: he gets quicker, harder and more ruthless. Meeting a spell
  for the first time he stops a moment to look at it; that is your opening.
- **His craft.** Rend is an unseen edge: a gesture (or none), a faint waver in the air, and the cut where you *will*
  be, led by how you move; it can be outrun, and what is built stops it (and is cut). Sunder needs his touch: he lunges
  for it, and a miss leaves him open. Fault cracks the ground out from his palm. The Pyre, a lance of fire drawn from
  his chest and thrown, only at what both edges have opened, one foe at a time; hide in the hamlet and he will score it
  and burn it down. The Rift needs both hands drawn apart along its line and three words, and he warns you first. Hurt
  him while he signs or speaks and it fails.
- **His body.** Combinations, kicks, an axe kick from the air, a grab at the throat and a slam. The Spark is never
  chosen: it comes to his blows, more as he focuses, and in runs.
- **The Ashen Court.** A ring of black stones and a throne rise behind him. No wall: Sunder on whatever lives in reach,
  Rend on everything else, buildings and trees coming apart. You can walk out of it. Answer it with Unlimited Void and
  the two clash; hurt him enough and it fails; after it his craft is burnt out and he fights with his body.
- **He is mortal.** No life floors, no automatic shields. He survives by not being there (he dodges, blocks with his
  forearms, gets out of what he sees gathering, rushes whoever is gathering it), by the Null Veil against a spell
  (which he cannot hold while he cuts) and an Ember Ward against a domain. His Mending costs ember and a quiet moment;
  it weakens as he is hurt, and a severed forearm stays gone until two Sparks close together restore it. His Court,
  the Rift and grave wounds wear on him for the rest of the fight. A full Nova Within he fails to avoid nearly kills
  him; if he was already hurt, it does.
- **Mahoraga.** He reads the wheel by what his edges do to it: he stops giving it what it is learning, knocks back what
  it has not finished (this game's rule), and when it has his edges he finds something new (fire) or buries it in his
  Court before it adapts. If it adapts to the Court, it cuts it open.

**He takes the day.** As the seal breaks the wind dies and a black disc slides over the sun; the light goes low and
red, the sky drains to the grey of cold ash, the far hills fall into a smouldering horizon, and ash begins to fall
(embers rising through it). Where he will stand (chosen so that whoever called him sees him whole, the eclipse over
him) the falling ash is drawn in on turning strands into a column; a kneeling shape of soot forms in it; the last
sliver of the sun goes out and he is lit from the heart outward, a front of white fire running through him, the column
blown off him as embers and the heat running out over the meadow (the grass flattened, a ring of it charred). He rises,
head last, his eyes last of all; he walks toward you with his feet burning into the grass. In his day only what burns
keeps its colour: his fissures, his fire, embers. Each of his ways of fighting deepens it (the corona flares, a blast
of heat throws the grass flat), and at his last the sky itself burns. The World stops the falling ash in the air. When
he falls his ash is drawn off him in strands, the disc slides off the sun, and the day comes back.

His mantle is cloth, simulated each frame: it swings as he moves, the wind lifts it, blows and blasts throw it. His
hands and feet leave ember in the air when they move fast, so every blow is drawn as it is made. **Thermal shock:**
fire on him while your frost is in him quenches his fissures: they crack white and go dark, and for a few seconds he
is only ash and stone, hurt more and off balance. He knows it: let the cold sit in him a moment and he burns it out
(his hands open, his fissures flare, steam blown off him), so the fire must come quickly.

Order your Mahoraga at any time: **E** attack, **Q** guard (he stands between you and the threat with his arms crossed,
takes cuts meant for you, and the wheel is knocked back half as far), **Z** follow. On a pad: d-pad right, left, and
left held.

## Playing

The duel:

| | Keyboard and mouse | Controller |
| --- | --- | --- |
| Move, aim | WASD, mouse | left stick, right stick |
| Jump, and again in the air | Space | bottom button |
| Dash (upward with jump held) | Shift | right trigger |
| Lightning (tap), fire (hold for more) | left button | right shoulder |
| Ward | right button | left trigger |
| Wall of stone | F | left of the four |
| Explosion | Q, or press the wheel | top of the four |
| Frost (hold) | E | left shoulder |
| Change the view | V | press the right stick |
| Menu (the fight goes on against another player) | P | Start |

The sandbox:

| | Keyboard and mouse | Controller |
| --- | --- | --- |
| Move, look | WASD, mouse | left stick, right stick |
| Cast (hold for more) | left button | right trigger |
| Change spell | 1 to 9, or the wheel | shoulders |
| Book of spells | Tab (click to take up; hold right button on a spell, or press a key, to tie it to a key) | touchpad (PlayStation) or View (Xbox): left stick or d-pad steps, bottom button takes up, left puts on a key, right shuts |
| Dash (upward with jump held) | Shift | right one of the four |
| Sprint, jump | Shift held on, Space | press the left stick, bottom button |
| Fly (the Warden): up, rise, sink, come down | Space twice; Space held; C held; Space twice again | bottom button twice; held; d-pad down held; twice again |
| Stop time, or let it move (any spell in hand, once stopped) | T | left one of the four |
| The World strikes (time stopped, The World in hand) | right button | left trigger |
| The Cleave | click to stop time, then drag a line and let go; right button to put it away | right trigger, then right trigger held and the right stick; left trigger |
| Void Lance | hold: Draw, then Spurn, then the two made one; let go to throw it. Held on, the incantation is said, a line at a time, up to 200% | right trigger, the same way |
| Nova Within | hold: the magic is drawn in and a barrier closes over you; let go once it is full. Held on: everywhere, twice as far | right trigger, the same way |
| Unlimited Void | click for a fifth of a second; hold through the words and it stays until you click again; dash to step out | right trigger, the same way; the right one of the four to step out |
| Shrine | hold, then 1 for the slow one or 2 for the fast; the wheel while it waits, how wide (10 to 60 m) | right trigger held, then a shoulder or the d-pad: left slow, right fast; d-pad up and down, how wide |
| Mahoraga | hold left button through the incantation. With your ally out, click to order a strike or hold to dismiss. Press his assigned number key again to switch between ally and ritual | right trigger to summon, order a strike or dismiss. Use Settings to switch between ally and ritual |
| The Ashen King | hold until the seal on the crown-shard breaks, then let go | right trigger, the same way |
| Mahoraga at your side: attack, guard, follow | E, Q, Z | d-pad right; d-pad left; d-pad left held |
| Reset the meadow | R | hold the top one of the four |
| Change the view | V | press the right stick |
| Sound on or off | M | Settings (Start), Sound |
| Hide the line of controls | H | |
| Pause | P | Start |

What is shown on screen follows what was last used: the keys and mouse, or the controller's own marks. Menus work
with either. Two players need Patch (rooms are Patch's: `src/net.js`), so a match is tried there, on a version's
test link; locally the title offers practice and the sandbox.

Fire and wind are gathered while held and thrown when let go. Frost and growth pour for as long as they are held.
The explosion is held until it goes; the singularity stays open while held; the tornado follows where you aim.
The World: a press calls it, and time stops for everything but you. Walk on, and cast what you like with any spell in hand:
what you throw flies a little way and hangs, what you strike is struck when time moves, what you prepare waits. It lasts
until you let it go: press again (or T, from any spell, or its number key again), and all of it goes at once. Held, time winds back
and what was broken mends. With it in hand and time stopped, the right button bids The World strike.
Unlimited Void: click for a domain a fifth of a second long; hold through the words and it stays until you click again.
Whoever is in it is told everything, and can do nothing (it is not a stopping of time), and is slow to mend after. Its wall holds
them in and stops what is thrown at it; a great enough spell from outside breaks it; a dash takes you through it.
The Divine General learns it in five turns of the wheel, and at the fifth cuts it down.
M turns the sound on and off.

Settings (in the title's menu and the pause menu) also has Quality: auto, low, medium or high. It is how much of the
meadow a machine is given to draw: the picture's size and smoothing, how many of the trees' leaves and the blades of
grass, how fine the shadows are and how often they are made (`src/quality.js`). High is all of it. At auto, which is
how it is made, the game finds the measure for itself while it loads: it draws some frames at high, times them, and
steps down while they take too long (under a second on a slow machine). Where that gave less than high it says so once,
small, as play begins. It can be changed at any time, and changes at once. For looking into it the address can say:
`?q=low`, `?q=medium`, `?q=high`, and `?qv=leaves:0.5,shadow:2048` to set single things.

And Settings has Frame rate: shown, a small count of the frames in a second stands in the corner under Reset. As made
it is hidden.

## For agents: read this before changing or publishing it

**Two things are not in this repo: the old Mixamo wizard (optional), and recordings laid over the sound.**
`MISSING_ASSETS.md` has both in full; in short:

- **The old wizard** (`public/people/`, optional): a figure and 16 recorded moves from Mixamo, free to use in a game
  but not to pass on as files. **The game does not need him:** the Warden (`src/warden.js`) is made in code and is
  every player's figure by default, so the duel works out of the box. The wizard is only seen with `?wizard` in the
  address; without `public/people/portrait.webp` the life bar draws a plain head and shoulders in the player's colour.
  To get him the person must sign in to Mixamo themselves and download 17 files; then
  `blender -b --factory-startup -P tools/wizard.py -- mixamo/raw public/people` makes the game's file. Never commit
  `mixamo/` or `public/people/`.

**The sound has two parts, and only one of them is in this repo.**

- **In the repo:** every sound is built in layers in `src/sound.js`, and each has a part made in code. Five footsteps
  on grass (`public/sfx`, CC0) are here too. So a fresh copy plays and sounds, with nothing added.
- **Not in the repo:** the published game also plays 78 recordings from the Sonniss GDC Game Audio Bundles, which make
  it sound far fuller. Their licence lets a game use them but does not let anyone pass the files on, so they are left
  out, and `.gitignore` keeps them out.

To get them, **ask the person first** (it downloads about 1 GB from Sonniss's official mirror), then:

```sh
node tools/sounds.mjs fetch    # downloads the 78 recordings and cuts them into public/audio (needs ffmpeg)
node tools/sounds.mjs check    # lists every sound file as ok or MISSING; exits 0 when all are there
npm run build
```

Rules: never commit `public/audio/*.ogg` or `sonniss/` to a repo others can read; a game you publish may play them;
say so in its credits and don't call its sound CC0 or CC BY. `MISSING_ASSETS.md` has the reasons, every recording by
name with what it is for, and how to swap in your own. Open the game with `?bare` to hear it without them.

## Building and running

```sh
npm install
npm run build      # writes dist/, with the licence files and the list of recordings that are there
npm run serve      # serves dist/ at http://127.0.0.1:5550/
```

Node 20 or later. `dist/` is what is published: `index.html` at its top, every path relative, nothing from other hosts.

## How it is made

| Where | What |
| --- | --- |
| `src/main.js` | the page: loading, the title and its menus, the one clock, pause, what is drawn each frame |
| `src/duel.js`, `src/duel-hud.js`, `src/net.js` | the duel: its rules, both wizards and the rival's mind; what is shown of it; another player over Patch's rooms |
| `src/warden.js`, `src/wizard.js`, `src/wall.js`, `src/stroke.js` | the Warden, every player's figure, made in code; how a figure's moves are mixed (the Warden's, or the old Mixamo wizard's with `?wizard`); the wall of stone; lightning |
| `src/menu.js`, `src/pads.js`, `src/music.js` | the menus, a controller's marks, the title's music and the Shrine's (`createChant`: it waits while the game is paused or time is stopped) |
| `src/quality.js` | the measures of quality (low, medium, high) and what each is made of; `regrade` and `findGrade` in `src/main.js` change it and find it |
| `src/cull.js`, `src/budget.js` | what of the meadow is in the view (trees, squares of grass and land: only those are drawn, the far woods with fewer and larger leaves), and what a frame may cost and what gives way when it costs more |
| `src/meadow/world.js`, `src/structures.js` | the meadow, its trees, and the hamlet built piece by piece; `world.dig`, `gash` and `cap` are the ground being dug, a ravine cut and a hilltop taken off; `world.slide` moves what was taken off, as blocks worked out by hand, not by the engine; grass rides them (`PLACE` in `src/grass.js`) |
| `src/spells.js` | casting; `blast.js`, `hole.js`, `twister.js`, `cleave.js`, `giant.js` are the explosion, the singularity, the tornado, the Cleave, and the Colossus (a tenth spell, not finished: a giant who brings his staff down; only with `?colossus` in the address) |
| `src/purple.js` | the Void Lance: Draw and Spurn made and brought together, the incantation, and the ball thrown; what it passes through is put out of the world (`ruin.hollow`) and the ground taken out in its shape (`world.bore`). Both are put back by time and by R |
| `src/atomic.js` | Nova Within: the gathering (circuits of light in the air and over the sky, the halo, the barrier), the dome, the pillar and the eye taken up to see it; what it reaches is dust (`ruin.hollow`, outward) and the ground a crater (`world.scoop`). Both are put back by time and by R |
| `src/time.js` | The World: time called, stopped and let go, how long what is cast in it has to go (`grace`), and the picture of it (`za`, drawn in `src/page.js`); what is written down as the world runs, and how it is put back |
| `src/stand.js`, `src/cry.js` | The World itself, felt and not seen: the gold that burns up as it is called, its marks, and its fists out of whoever called it, along the way they look; and what is said of a great spell, written over the view |
| `src/domain.js`, `src/void-sky.js` | Unlimited Void: the sign, the burst, the wall (its inside, its outside, and its fall, all one mesh of plates), what it does to whoever is in it; and what is seen in it, worked out ray by ray |
| `src/shrine.js` | the Shrine, pmar's (from blendi/small-magic): held, it waits to be told which kind (1 slow, 2 fast); a dome of dark red rises over a floor of black water that mirrors it, and everything in it is cut over and over by the Cleave (`cleave.strike`) and by thin slashes (`ruin.slash`); then a fan of great Cleaves, and it breaks. How wide it is is vowed while it waits (narrower, denser and stronger), and kept as `small-magic.shrine.r`. Stopped with everything else by The World, which hangs its cuts in the air instead |
| `src/clash.js` | Unlimited Void and the Shrine open at once: inside the Void the two push, patches of each eating into the other, and the narrower Shrine is the stronger; drawn wider than the Void it cuts at its shell from outside (Shinjuku), scarring it, as it is laid again; neither's sure hit lands until one breaks. Presses push; the Void held lets go |
| `src/web.js` | what is cut in stopped time hangs where it was cut: the Shrine's slashes, a cage of them through whoever stands in it, its great Cleaves and a Cleave's own sheet, all in colour in the grey; as time moves it all falls at once, in the order it was laid, and cuts. Wound back or put back, none of it was ever there |
| `src/entities.js` | whoever is in the meadow and can be struck: factions (the player, their allies, the wild), targeting, damage that spells and creatures deal through one call (`harm`), what is in the way (`ray`, `touches`, `block`), what is done over time (`createStatus`), and the player as one of them, thrown and felled (`createPlayer`). Anything summoned later is an entity too, and can fight the player or another entity |
| `src/mahoraga.js`, `src/mahoraga-body.js`, `src/mahoraga-worker.js` | wild and allied summoning, combat, damage and subjugation (saved as `small-magic.mahoraga`). Both forms share a procedurally sculpted body baked in a worker as the page loads. In the Shrine he is cut to pieces, then walks through it, then turns its cuts aside, and at the fourth turn cuts it open; a heavy blow of something else knocks the wheel out of what it is taking apart; different spells one after another hurt him more than one spell over and over; in the hamlet he tears out what is built and throws it, and a stone he throws, struck in stopped time, is sent back at him |
| `src/king.js`, `src/king-mind.js`, `src/king-anim.js` | Orvane, the Ashen King: his body's life, ember, strain and wounds; his craft carried out by its rules; his Court and its clash; his mind (perception with a reaction time, mood, utility choices, reflexes, a model of each foe); his keyed, sprung animation |
| `src/king-body.js`, `src/king-worker.js`, `src/king-court.js` | his body, sculpted in code (ash skin and ember fissures drawn in the shader, his crown, his mantle), baked in a worker; and the Ashen Court's ring of stones and throne |
| `src/king-world.js`, `src/king-cloth.js`, `src/king-trails.js` | his presence in the world: the eclipse laid over the day's light (air, sky, water, the grade), falling ash, the column of ash he is made of, fire run out over the ground, his burning footprints; his mantle as cloth (a coarse Verlet net over the sculpted mantle, kept out of his body); the ember his hands and feet leave in the air |
| `src/king-fx.js`, `src/king-sound.js` | his edges as lines in the world, the Fault, the seam he steps through, the Pyre's lance and its fire; and every sound of him |
| `src/mahoraga-mind.js`, `src/adaptation.js` | Mahoraga's attack and recovery decisions and the four stages of damage resistance and healing for each kind of spell (the Shrine its own, slower to learn), what knocks the wheel back, and the chain of different things struck at him |
| `src/ally-mark.js` | whatever is on the player's side, known at a glance: crescents of the Warden's teal on the ground about it and ribbons of it rising round it, in its own colour in stopped time |
| `src/fire.js`, `src/flames.js`, `src/billows.js`, `src/fx.js` | fire that spreads, its flames, an explosion's billows, and every particle |
| `src/ruin.js`, `src/physics/`, `vendor/three-avbd` | destruction: what breaks, the engine that works it out, and what rests until it is touched; where the ground is dug its solid floor is laid again as tiles (`relay`), and sods and clods are thrown out as pieces (`heave`) |
| `src/sound.js` | all sound: spells, fire, footsteps, the place, and how it answers what is done to it |
| `src/staff.js`, `src/sigil.js`, `src/page.js`, `src/hud.js` | the staff, the rune circles, the finishing pass over the picture, and the spell bar |
| `src/book.js`, `src/notes.js` | the book of spells: the wizard's notebook of every spell, his studies, margin notes, and wheel of keys |

Address flags, for looking at one thing: `?sandbox`, `?wizard` (the old Mixamo wizard in place of the Warden), `?nowizard` (no figure), `?bot=0..1` (the rival's skill), `?asleep` (he stands still),
`?rules=<name>` (`SETS` in `src/duel.js`), `?first` (first person), `?bare` (no recordings), `?nosound`, `?noruin` (nothing to break),
`?shot` (nothing drawn over the picture), `?capture` (no clock: `window.lab.step(dt, n)` advances it).

## Tools

Browser tools run the built page headless and muted without taking the mouse (`CHROME` names the browser to use).

| | |
| --- | --- |
| `tools/cast.mjs` | casts spells with the clock stepped by hand, for stills and films; `--sound` puts the sound on the film |
| `tools/hear.mjs` | writes down what would be heard, with no sound card: a WAV, a picture of it, loudness by the second |
| `tools/bench.mjs` | the whole game measured in real time, scene by scene (walking, the summoning, a fight, two Generals, destruction, Nova Within, many spells at once, calling and sending away, R): frames and 1% lows, the processor's and the card's time, draw calls, the physics, what is kept in memory. `--dist` to put another build beside this one, `--profile` for where the time goes |
| `tools/gaps.mjs` | plays in real time and reports any frame slower than 30 ms, and any error |
| `tools/screens.mjs` | a still of each screen: loading, title, playing, paused |
| `tools/mahoraga-check.mjs` | plays the Ten Shadows through headless and says what happened: the words let go too soon, the summoning, the hunt and a summoner felled, adaptation, his fall and subjugation (kept), the tamed summoning, an order, dismissal, the ritual again from Settings, and R mid-fight. `--stills` for pictures of each beat |
| `tools/king-check.mjs` | plays the Ashen King through headless: the seal and his entrance, the wager and his rising interest, the hamlet burned, his domain (no wall, Sunder and Rend, broken by hurt, burnt out after), its clash with Unlimited Void, a wild Mahoraga breaking it, Mahoraga's orders, a severed forearm, a broken sign, a Nova Within that kills him, The World, two of him, and without WebGPU (`noruin`). `--stills` for pictures |
| `tools/king-balance.mjs` | every spell at him at each charge, standing and fighting; then fights against a wild Mahoraga, another of him, and a scripted player who plays well, counted |
| `tools/king-moves.mjs`, `tools/king-smoke.mjs` | each of his moves photographed at its telling moment from two sides; a fight played headless with his state printed each second |
| `tools/king-perf.mjs` | what he costs a frame, with the eye on him: the meadow alone, him fighting, his shrine open, the hamlet coming down (each frame waited for by reading a pixel back) |
| `tools/king-reel.mjs` | films him frame by frame (the clock stepped by hand, so every frame is whole on any machine) to an MP4 and contact sheets: `--scene entrance\|fight\|phase\|defeat\|dodge`, from whoever plays' eye or a watcher's (`--cam side`); `--sound` works out what would have been heard and puts it on the film (the recordings in `public/audio` must be in `dist/audio` for the full sound), `--lead` films the day before he is called, `--clean` puts their own HUD away, `--fade in,out` |
| `tools/king-mind-test.mjs`, `tools/king-look.mjs`, `tools/king-portrait.mjs`, `tools/king-ink.py` | his decisions and the wheel's knock-back, without a browser; stills of his body from about him; and his book art, drawn in ink from renders of him |
| `tools/mahoraga-mind-test.mjs` | checks attack reach, recovery, counters and adaptation without opening a browser |
| `tools/book-keys.mjs`, `tools/book-pad.mjs` | check spell selection and rebinding through the Spellbook with mouse and keyboard or a simulated controller |
| `tools/world-look.mjs` | plays a list of what is done when (`--do`), stepped by hand, with stills and logs: The World and Unlimited Void were looked at with it |
| `tools/shrine-check.mjs` | the Shrine in real time: both kinds through to the day put back, let go untold, its width vowed by the wheel and a pad's d-pad, R in the middle, time stopped in the middle, Unlimited Void clashing with it, a pad's shoulders and d-pad, and its frame times |
| `tools/clash-check.mjs` | Unlimited Void and the Shrine at once, stepped by hand: outside on the shell and inside, each way round, narrow and wide, a tapped Void, a push; the picture read back from in the Void, in the Shrine and outside; R after (`--stills`) |
| `tools/web-check.mjs` | stopped time and what hangs in it, stepped by hand: a Cleave's sheet, the Shrine's cuts and a General caged in them, falling as time moves; wound back and R, nothing falls (`--stills`, `--no-general`) |
| `tools/stopped-cast-check.mjs` | every spell cast in stopped time and then time let go, set beside the same cast in running time: what it did to the buildings and the meadow (`--via bar` lets time go by taking up The World again) |
| `tools/mahoraga-look.mjs`, `tools/mahoraga-probe.mjs` | stills of the Divine General from about him; and what the summoning does to the eye and the world, printed as it goes |
| `tools/scene.mjs` | plays a list of casts and writes down every change of state (what fell, what broke): for checking a sequence, above all time wound back and let go. Needs `npm run serve` |
| `tools/firebench.mjs` | keeps one patch alight and takes stills from 45 m to inside it: where fire is judged. Needs `npm run serve` |
| `tools/sounds.mjs` | the recordings: `fetch`, `check`, `cut`, `list` |
| `tools/wizard.py`, `tools/portrait.mjs` | make the optional old wizard's file from Mixamo's (Blender), and take his portrait |
| `tools/duel-check.mjs`, `rules-check.mjs`, `wall-check.mjs`, `move-check.mjs`, `pad-check.mjs` | play the duel by its rules, headless, and say what happened. Need `npm run serve` |
| `tools/rig.mjs`, `tools/duel-net-check.mjs` | two players on one PC, and a check of a whole match between them. Only for those with a checkout of Patch's own game host (`PATCH_REPO`) |

## Licence

The game is under the Patch licence (`LICENSE`), as Patch's terms set it out at https://patch.gg/terms. Versions up to
2.2.1 were published under MIT. Work by others inside it keeps its own licence. What everything is and where it came from: `SOURCES.md`. Credits: `public/CREDITS.md`.

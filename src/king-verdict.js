// THE ASHEN VERDICT: Orvane's signature exchange, and the one shared timing for everyone who makes it. The animation
// (one Blender clip, `Verdict`, on his own skeleton: tools/blender/clips/verdict.py), the blows and their warnings
// (king.js `verdict`), the effects (king-verdict-fx.js), the sound (king-sound.js `verdict:*`) and the player's answers
// all read the frames below, and nothing else. Change a time here and every part moves with it.
//
// Times are in frames at 30 a second from the start of the clip (f / 30 = seconds). The clip's Root bone carries his
// travel: the burst (`cross`) and the leap (`leap`/`dive`) are authored for a nominal distance and warped at run time
// to where the player is (only inside their windows; the rest of the clip is played as authored).
//
// The beats (4.8 s in all), what the player must read, and how it may be answered:
//   regard   0–18     he stops and squares to them; the right hand opens at his side and two fingers rise (the Rend
//                     gesture); the fissures of his right forearm kindle. A held, still pose: the threat.
//   load     18–30    the burst loaded: rear knee bent, pelvis ~15 cm down, chest pitched 35–45°, arms swept back.
//   cross    30–38    the ground crossed in one burst (nominal 6 m; warped to stop 1.9 m short of them).
//   arrive   38–42    over a bent front knee, shoulder carried at them; the right palm cocked at the hip.
//   palm     42–46    SUNDERING PALM: the palm driven through them, rear foot pushing, pelvis forward. HIT 1 at 46.
//   coil     46–58    the recoil becomes the coil: he turns away, the right arm swept back across his body, his
//                     fingertips drawing a line of ember in the air at waist height; HELD still 52–58. Held, he
//                     GLIDES (48–59, warped): his Root carried toward where they are, tracked, at up to `speed` m/s,
//                     to stop `keep` m from them, `max` m at most, still by 59 (the crescent is aimed at 59.4); not
//                     after one who is going away from him (dashing or running, faster than `letGo` m/s): he waits out
//                     the slip's dash and closes in its tail (~54–59), a blink of a step. Whoever slipped the palm
//                     (aside, back or through) and stays is inside the crescent's reach at 63 (aside ~4.3 m, back ~6 m,
//                     verdict-check d, g); one who runs on is not (~9.8 m, f).
//   crescent 58–66    CRESCENT REND: he unwinds in a spinning backhand and the line he drew is cut through: a
//                     crescent edge ~7 m wide at waist height. HIT 2 at 63.
//   leap     66–76    up: knees driven, both fists raised over the crown (warped toward them; his Root comes down
//                     `short` m before the mark's middle, so that his fists, not his body, fall on it).
//   apex     76–86    hung at the top, ember gathered in both fists; where he will land is marked on the ground at 76
//                     (the player's place then), red.
//   dive     86–94    down: both fists into the ground. HIT 3 (VERDICT) at 94: a ring of fault-fire 4.5 m, cracks.
//   absorb   94–112   the landing taken in the legs: down on one knee, fists in the ground. THE OPENING (punish).
//   rise     112–144  up again, the weight carried, the head last; regard. Back to his stance.
//
// Answers (the fairness contract: every warning >= 0.34 s before its blow; a perfect slip is judged as everywhere):
//   HIT 1 palm      warned at 34 (glint at the palm, 0.4 s); slipped perfectly -> he is overreached: the string
//                   still goes on, but the player's counter in the next 1.8 s lands x1.5 and takes posture.
//   HIT 2 crescent  warned from 50 (the line in the air, 0.43 s; the glint at 52); jumped or slipped through, or
//                   outrun (running on away from him after the palm: he glides only `warp.coil.max`).
//   HIT 3 verdict   warned at 76 (the landing mark, 0.6 s); dashed out of the ring; whoever it finds is thrown
//                   away from the mark's middle, clear of where he kneels. Slipped perfectly: VERDICT
//                   BROKEN, he lands badly: posture +30 and the opening (absorb) lasts 0.5 s longer.
//   The opening     94–124: hits on him there take posture x1.6.
export const FPS = 30;
export const VERDICT = {
  clip: 'Verdict',
  frames: 144,
  beats: { regard: [0, 18], load: [18, 30], cross: [30, 38], arrive: [38, 42], palm: [42, 46], coil: [46, 58], crescent: [58, 66], leap: [66, 76], apex: [76, 86], dive: [86, 94], absorb: [94, 112], rise: [112, 144] },
  // where the clip's travel is warped to the world: [from, to] frames, and what to
  warp: { cross: { frames: [30, 38], stopShort: 1.9, nominal: 6, max: 11 }, coil: { frames: [48, 59], keep: 3.5, max: 4.5, speed: 36, letGo: 5 }, leap: { frames: [66, 94], nominal: 3, max: 6, target: 'markAt76', short: 1.5 } },
  hits: [
    { id: 'palm', frame: 46, warn: 34, kind: 'sunder', reach: 2.6, arc: 70, dmg: [14, 160, 120], heavy: false },
    { id: 'crescent', frame: 63, warn: 50, kind: 'rend', reach: 7, arc: 200, height: [0.4, 1.6], dmg: [12, 140, 110], heavy: false, jumpable: true },
    { id: 'verdict', frame: 94, warn: 76, kind: 'fault', radius: 4.5, dmg: [20, 260, 180], heavy: true },
  ],
  opening: { frames: [94, 124], posture: 1.6, brokenExtra: 15 },
  // what each specialist hangs their work on (fx and sound subscribe by name; see feelBus 'verdict')
  events: [
    [0, 'regard'], [6, 'kindle'], [18, 'load'], [30, 'burst'], [34, 'warn:palm'], [38, 'arrive'], [46, 'hit:palm'],
    [50, 'line'], [52, 'warn:crescent'], [63, 'hit:crescent'], [66, 'leap'], [76, 'mark'], [76, 'gather'], [86, 'dive'],
    [94, 'hit:verdict'], [94, 'impact'], [112, 'rise'], [144, 'end'],
  ],
};
/** Seconds of a frame. */
export const sec = (f) => f / FPS;

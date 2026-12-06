// What is said of a great spell, as it is said. (ui/combat) In the game's own hand now: the spell's one name, as the
// book has it, written low in the view on an ink wash and underlined in the player's teal, on its first full casting in
// a visit only, and never over whoever plays (src/combat-hud.js `word`). No translation, no phonetic echo, no count of
// the seconds, no card for a quick or repeated cast, none for two domains meeting: the spells, their sound and the
// barriers carry those (ui/copy/COPY-AUDIT.md). The Ashen King's words are his own, in his band (king.js).
import { combatHud } from './combat-hud.js';

const NAMES = { world: 'The World', void: 'Unlimited Void', shrine: 'Shrine' };

export function createCry({ avoid = null } = {}) {
  if (typeof document === 'undefined') return { say() {}, second() {}, clear() {}, pause() {} };
  return {
    say(key) { const n = NAMES[key]; if (n) combatHud()?.word(key, n, avoid); },
    second() {},
    clear() {},
    pause() {},
  };
}

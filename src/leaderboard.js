// The bosses' leaderboards, on Patch (docs/BOSS-MODE.md): one stat a boss (`boss-orvane`, `boss-mahoraga`), its value
// the fight's score (0..1000, higher is better, the best kept), written by the player's own game (`patch.score`).
//
// `window.patch` is only there where the game is played on Patch (or on a test link, or `pch dev`): anywhere else
// every call here answers quietly that there is no board, and the page says that leaderboards appear on Patch. Nothing
// here ever throws.
const patchNow = () => {
  const p = typeof window !== 'undefined' ? window.patch : null;
  return p && typeof p.leaderboard === 'function' && typeof p.score === 'function' ? p : null;
};
// (what a page of a board is, whichever shape it comes in: a list, or a list under one of these names)
const rowsOf = (page) => (Array.isArray(page) ? page : page?.entries ?? page?.rows ?? page?.items ?? page?.scores ?? page?.leaderboard ?? []);
const nameOf = (r) => r?.player?.name ?? r?.player?.display_name ?? r?.player?.username ?? r?.name ?? r?.display_name ?? r?.username ?? 'A wizard';
const clean = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])).slice(0, 40);
function row(r, i, meId) {
  const id = r?.player?.id ?? r?.player_id ?? r?.id ?? null;
  return { rank: Number(r?.rank ?? r?.position ?? i + 1), name: clean(nameOf(r)), value: Number(r?.value ?? r?.score ?? 0), me: Boolean(r?.me ?? r?.is_me ?? r?.self ?? (meId && id === meId)) };
}

export function createBoards() {
  let player, playerAt = 0;
  const cache = new Map();
  async function who(signIn = false) {
    const p = patchNow(); if (!p) return null;
    if (!signIn && player !== undefined && performance.now() - playerAt < 15000) return player;
    try { player = (await p.getPlayer(signIn ? { signIn: true } : undefined)) ?? null; } catch { player = null; }
    playerAt = performance.now();
    return player;
  }
  const api = {
    /** Whether there are boards here at all (on Patch). */
    get on() { return Boolean(patchNow()); },
    /** Whoever plays, signed in with Patch, or null (a guest, or no Patch). */
    who,
    /** Asks them to sign in with Patch (a guest's score cannot be kept). */
    signIn: () => who(true),
    /** Posts a score: { ok, kept } or { ok: false, why: 'offline' | 'guest' | <Patch's code> }. */
    async submit(stat, value) {
      const p = patchNow(); if (!p) return { ok: false, why: 'offline' };
      try { const kept = await p.score(stat, value); cache.delete(stat); return { ok: true, kept }; }
      catch (e) { const code = e?.code ?? e?.message ?? 'failed'; return { ok: false, why: code === 'not_signed_in' ? 'guest' : String(code) }; }
    },
    /** The top of a board, and whoever plays' own place on it: { rows, mine } (null when there is no board, or on a failure). */
    async read(stat, limit = 8) {
      const p = patchNow(); if (!p) return null;
      const held = cache.get(stat); if (held && performance.now() - held.at < 12000) return held.v;
      try {
        const me = await who(), meId = me?.id ?? null;
        const top = rowsOf(await p.leaderboard(stat, { limit })).map((r, i) => row(r, i, meId));
        let mine = top.find((r) => r.me) ?? null;
        if (!mine && me) { try { mine = rowsOf(await p.leaderboard(stat, { around: 'me', limit: 3 })).map((r, i) => row(r, i, meId)).find((r) => r.me) ?? null; } catch { mine = null; } }
        const v = { rows: top, mine, signedIn: Boolean(me) };
        cache.set(stat, { at: performance.now(), v });
        return v;
      } catch (e) { console.info('leaderboard not read:', e?.code ?? e?.message ?? e); return null; }
    },
    /** A board read again next time it is asked for. */
    forget(stat) { cache.delete(stat); },
  };
  return api;
}

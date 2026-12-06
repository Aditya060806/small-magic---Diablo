// Boss Mode's pages in the menu (menu.js): the Bosses page (a card a boss: the medallion, name and epithet, a line,
// the nine spells carried, the best and its grade, the place on Patch's board), the Leaderboards, and the result
// of a fight (index.html's #lobby styles, under [data-page="bosses" | "boards" | "result"]). docs/BOSS-MODE.md.
//
// createBossUi({ fight, boards, inBoss, page, draw, current, play, replay, travel, toTitle, sealedEl })
//   fight     the fight (boss-mode.js createBossFight), in the Boss Mode load; null elsewhere
//   boards    the leaderboards (leaderboard.js)
//   page(to)  shows a page of the menu; draw() draws it again; current() is the one shown
//   play(id)  the fight, begun again here (the Boss Mode load); travel(id) loads Boss Mode for it (anywhere else)
//   replay()  Hyperion's fight had again (his own load, hyperion.js): his result's Retry
//   toTitle() back to the title
// gives { pages, act(line) -> handled, result(r), sealed() }
import { BOSSES, BOSS_ORDER, BOARDS, BOARD_ORDER, HYPERION_BOSS, HYPERION_LEVELS, bossOf, boardOf, artOf, nameOf, bests, keepBest, sane, gradeFor } from './boss-mode.js';
import { bossBest } from './boss-select.js';

const clock = (s) => { if (!Number.isFinite(s)) return '–'; const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; };

export function createBossUi({ fight, boards, inBoss, page, draw, current, play, replay, travel, toTitle, sealedEl }) {
  const ranks = {}; // (each board, by its id (boss-mode.js BOARDS), as last read: { rows, mine, signedIn } or null)
  let showing = BOSS_ORDER[0], boardsFrom = 'bosses', last = null, post = { state: '', rank: null };
  const reread = (id) => {
    if (!boards.on) return;
    boards.read(BOARDS[id].stat).then((v) => { ranks[id] = v; if (['bosses', 'boards', 'result'].includes(current())) draw(); });
  };
  const loadout = (B) => `<span class="bc-k">${B.loadout.map((k, i) => `<span class="bc-s"><img src="${artOf(k)}" alt="" draggable="false"><b>${i + 1}</b><span>${nameOf(k)}</span></span>`).join('')}</span>`;
  const bestLine = (id) => { const b = bests[id]; return b ? `Best <em class="g g-${b.grade}">${b.grade}</em> ${b.score} &middot; ${clock(b.time)}` : 'Not yet cleared'; };
  const rankLine = (id) => {
    if (!boards.on) return '';
    const v = ranks[id]; if (!v) return '';
    if (v.mine) return ` &middot; #${v.mine.rank} on Patch`;
    return v.rows.length ? ` &middot; best on Patch ${v.rows[0].value}` : '';
  };
  // (Hyperion's best at each level: its grade and score, or only its time where it was cleared before he was graded)
  const hyperionBest = () => {
    const kept = HYPERION_LEVELS.map(([lv, name]) => {
      const b = bests[`hyperion-${lv}`];
      if (b) return `${name} <em class="g g-${b.grade}">${b.grade}</em> ${b.score}`;
      let t = NaN; try { t = Number(localStorage.getItem(bossBest(lv)) ?? NaN); } catch { /* nothing kept */ }
      return t > 0 ? `${name} ${clock(t)}` : null;
    }).filter(Boolean);
    return kept.length ? `Best ${kept.join(' &middot; ')}` : 'Not yet cleared';
  };
  const hyperionCard = () => {
    const H = HYPERION_BOSS;
    return `<span class="bc"><img class="bc-m" src="${H.art}" alt="" draggable="false"><span class="bc-t"><span class="bc-n">${H.name}<i>${H.epithet}</i></span><span class="bc-l">${H.line}</span>${loadout(H)}<span class="bc-r">${H.rule}</span><span class="bc-b">${hyperionBest()}</span></span></span>`;
  };
  const card = (id) => {
    const B = BOSSES[id];
    return `<span class="bc"><img class="bc-m" src="${B.art}" alt="" draggable="false"><span class="bc-t"><span class="bc-n">${B.name}<i>${B.epithet}</i></span><span class="bc-l">${B.line}</span>${loadout(B)}<span class="bc-r">${B.rule} &middot; the rest of the great spells rest between casts</span><span class="bc-b">${bestLine(id)}${rankLine(id)}</span></span></span>`;
  };
  const board = (id) => {
    if (!boards.on) return '<p class="small">Leaderboards appear when playing on Patch</p>';
    const v = ranks[id];
    if (v === undefined) return '<p class="small">Reading the board&hellip;</p>';
    if (v === null) return '<p class="small">The board could not be read just now</p>';
    if (!v.rows.length) return `<p class="small">No one has cleared ${BOARDS[id].name} on Patch yet</p>`;
    const rows = v.rows.map((r) => `<div class="${r.me ? 'me' : ''}"><i>${r.rank}</i><span>${r.name}</span><em class="g g-${gradeFor(r.value)}">${gradeFor(r.value)}</em><b>${r.value}</b></div>`).join('');
    const mine = v.mine && !v.rows.some((r) => r.me) ? `<div class="me gap"><i>${v.mine.rank}</i><span>${v.mine.name}</span><em class="g g-${gradeFor(v.mine.value)}">${gradeFor(v.mine.value)}</em><b>${v.mine.value}</b></div>` : '';
    return `<div class="lb">${rows}${mine}</div>${v.signedIn ? '' : '<p class="small">Sign in with Patch to be on it</p>'}`;
  };
  const row = (k, v) => `<div><i>${k}</i><span>${v}</span></div>`;
  function resultHtml(r) {
    const B = bossOf(r.boss), lv = r.boss === 'hyperion' ? ` &middot; ${HYPERION_LEVELS.find(([k]) => k === r.level)?.[1] ?? r.level}` : '';
    const head = r.won
      ? `<div class="br-head"><div class="br-grade g-${r.grade}">${r.grade}</div><div><div class="br-word">${B.name} falls</div><div class="br-sub">Score ${r.score} &middot; ${clock(r.time)}${lv}</div>${r.best ? '<div class="br-best">New best!</div>' : ''}</div></div>`
      : `<div class="br-head lost"><div class="br-grade none">&ndash;</div><div><div class="br-word">Felled</div><div class="br-sub">by ${B.name}, ${clock(r.time)} in${lv} &middot; a grade is for a clear</div></div></div>`;
    const rows = [row('Time', clock(r.time)), row('Damage taken', r.damage), row('Hits taken', r.hits), row('Struck most by', r.most ? `${r.most.name} &times;${r.most.n}` : 'nothing')];
    if (r.boss === 'orvane') rows.push(row('Perfect dodges', r.perfect), row('Counters landed', r.counters), row('Posture breaks', r.breaks), row('Verdict Broken', r.verdictBroken));
    else if (r.boss === 'hyperion') rows.push(row('Blows evaded', r.evaded), row('Thrown sun cut', r.sunCuts), row('Supernova unhurt', r.novaUnhurt), row('Dashes', r.dashes));
    else rows.push(row('Blows slipped', r.slips), row('Times cut apart', r.cuts), row('Adaptations he reached', r.adaptations), row('Wheel jammed', r.jams));
    const casts = r.loadout.map((k) => `<span class="br-c${r.casts[k] ? '' : ' none'}"><img src="${artOf(k)}" alt="" draggable="false"><b>${r.casts[k] ?? 0}</b><span>${nameOf(k)}</span></span>`).join('');
    const parts = r.won ? `<div class="br-parts">Victory ${r.parts.won} &middot; Answers ${r.parts.answers} (${r.answers}) &middot; Unhurt ${r.parts.unhurt} &middot; Time ${r.parts.time}${r.capped ? ` &middot; held to ${r.grade}: ${r.grade === 'C' ? 'a higher grade needs 3 answers' : 'an S needs 6 answers'}` : ''}</div>` : '';
    const tip = r.tip ? `<div class="br-tip">${r.tip}</div>` : '';
    return `<div class="br ${r.won ? 'won' : 'lost'}">${head}${parts}${tip}<div class="br-stats">${rows.join('')}</div><div class="br-cast-t">Spells cast</div><div class="br-casts">${casts}</div></div>`;
  }
  /** What became of the score: said under the result's choices. */
  function postLine() {
    const said = { '': '', offline: 'Leaderboards appear when playing on Patch', guest: 'Sign in with Patch to post your score', posting: 'Posting your score&hellip;', posted: `Posted to the leaderboard${post.rank ? `: #${post.rank}` : ''}`, insane: 'This clear cannot be posted', failed: 'The score could not be posted just now' }[post.state] ?? '';
    return said ? `<p class="small br-board">${said}</p>` : '';
  }
  async function submit(r, signIn = false) {
    if (!r.won) return;
    if (!boards.on) { post.state = 'offline'; draw(); return; }
    if (!sane(r)) { post.state = 'insane'; draw(); return; }
    post.state = 'posting'; draw();
    const me = signIn ? await boards.signIn() : await boards.who();
    if (!me) { post.state = 'guest'; draw(); return; }
    const id = boardOf(r), stat = BOARDS[id].stat;
    const sent = await boards.submit(stat, r.score);
    if (!sent.ok) { post.state = sent.why === 'guest' ? 'guest' : 'failed'; draw(); return; }
    post.state = 'posted'; draw();
    boards.forget(stat);
    const v = await boards.read(stat); ranks[id] = v; post.rank = v?.mine?.rank ?? null; if (current() === 'result') draw();
  }
  const pages = {
    bosses: () => {
      if (!pages.bosses.read) { pages.bosses.read = true; for (const id of BOARD_ORDER) reread(id); }
      return {
        title: 'Bosses',
        lines: [...BOSS_ORDER.map((id) => ({ do: 'fight', boss: id, text: card(id) })), { do: 'hyperion', text: hyperionCard() }, { do: 'boards', text: 'Leaderboards' }, inBoss ? { do: 'title', text: 'Leave to the title' } : { do: 'back', text: 'Back' }],
        after: '<p class="small">Each boss is fought with nine spells of his own, and the book is sealed</p>',
        // (in Boss Mode, Esc leaves nothing: going to the title is a choice, made on its line)
        esc: inBoss ? 'none' : 'back',
      };
    },
    boards: () => ({
      title: 'Leaderboards',
      text: `<p class="small">Each boss's best scores: a clear's score, out of 1000, and its grade</p>${board(showing)}`,
      lines: [...BOARD_ORDER.map((id) => ({ do: 'board', boss: id, text: BOARDS[id].name, on: showing === id })), { do: 'unboards', text: 'Back' }],
      esc: 'unboards',
    }),
    result: () => ({
      title: last?.won ? 'Victory' : 'Defeat',
      text: last ? resultHtml(last) : '',
      lines: [{ do: 'retry', text: 'Retry' }, { do: 'tobosses', text: 'Back to Bosses' }, last?.won && post.state === 'guest' && { do: 'signin', text: 'Sign in and post' }, boards.on && { do: 'boards', text: 'Leaderboard' }],
      after: last?.won ? postLine() : '',
      esc: 'tobosses',
    }),
  };
  let sealedT = 0;
  const say = (html) => {
    if (!sealedEl) return;
    sealedEl.querySelector('.say').innerHTML = html;
    sealedEl.classList.add('on'); clearTimeout(sealedT); sealedT = setTimeout(() => sealedEl.classList.remove('on'), 2600);
  };
  return {
    pages,
    /** A choice made on one of these pages (or the main page's Bosses): true if it was this one's. */
    act(l, from) {
      switch (l.do) {
        case 'bosses': for (const id of BOARD_ORDER) reread(id); page('bosses'); return true;
        case 'fight': if (fight) play(l.boss); else travel(l.boss); return true;
        case 'boards': boardsFrom = from === 'result' ? 'result' : 'bosses'; showing = from === 'result' && last ? boardOf(last) : showing; reread(showing); page('boards'); return true;
        case 'board': showing = l.boss; if (ranks[showing] === undefined) reread(showing); draw(); return true;
        case 'unboards': page(boardsFrom); return true;
        case 'retry': { if (!fight && last?.boss === 'hyperion') { replay?.(); return true; } const id = fight?.id ?? last?.boss; if (id) play(id); return true; }
        case 'tobosses': page('bosses'); return true;
        case 'signin': if (last) submit(last, true); return true;
        case 'title': toTitle(); return true;
        default: return false;
      }
    },
    /** A fight's end, its after played: its result shown, kept if best, posted if it may be. */
    result(r) {
      last = r; post = { state: '', rank: null };
      r.best = keepBest(r);
      page('result');
      submit(r);
    },
    /** The book asked for in a boss fight: said in the prompt's place, a moment, that it is sealed. */
    sealed() { say('The book is sealed &middot; a boss fight&rsquo;s spells are fixed'); },
    /** A spell asked for that is resting, spent or waiting for an opening: said, a moment, in the prompt's place. */
    refused(key, st) {
      const B = BOSSES[fight?.id], n = nameOf(key);
      say(st.why === 'cool' ? `${n} &middot; ready in ${Math.ceil(st.left)} s` : st.why === 'spent' ? `${n} &middot; spent for this fight` : `${n} &middot; needs an opening: ${B?.opens ?? 'one earned'}`);
    },
    get last() { return last; },
  };
}

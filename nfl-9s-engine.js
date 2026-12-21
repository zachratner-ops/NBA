/* NFL Playoff 9s — cash engine.
   Reads each playoff game's scoring plays (as parsed by nfl-playoffs-scoring.js from ESPN summaries),
   finds every time an owned team lands on a score ending in 9, and runs the pot ledger.
   Works in the browser (window.NINES) and in Node (require) for the server and tests.

   How to cash (from the rules sheet):
     Easy  — a TD puts the team on X9, then the PAT / 2-pt try moves them off it.   9% of the pot
     Hard  — any score leaves the team on X9 and no successful try moves them off.  19% of the pot
     Final — the game ends with the team on X9 (on top of any Hard cash).           29% of the pot
   Percentages are of the original pot. A cash bigger than what is left takes the remainder and
   a new pot is bought into by everyone. After the Super Bowl the last casher takes what's left;
   a pot nobody cashed from is refunded. */
(function (root) {
  'use strict';

  const ROUNDS = [
    { key: 'WC', week: 1, label: 'Wild Card', short: 'WC' },
    { key: 'DIV', week: 2, label: 'Divisional', short: 'DIV' },
    { key: 'CONF', week: 3, label: 'Conference', short: 'CONF' },
    { key: 'SB', week: 5, label: 'Super Bowl', short: 'SB' },
  ];
  const KINDS = {
    easy: { label: 'Easy Way', short: 'Easy', pct: 9 },
    hard: { label: 'Hard Way', short: 'Hard', pct: 19 },
    final: { label: 'Final Way', short: 'Final', pct: 29 },
    sweep: { label: 'Last to cash', short: 'Sweep', pct: 0 },
  };
  const isNine = n => n > 0 && n % 10 === 9;
  const money = n => Math.round(n * 100) / 100;

  // A try was attempted and it failed (only matters when ESPN shows a bare +6).
  const TRY_FAILED = /(fail|no good|missed|blocked|aborted|no try|wide (left|right)|unsuccessful)/i;
  // A separate scoring play that is only the try after a TD.
  const IS_TRY = /(extra point|two[- ]point|2[- ]pt|conversion|\bpat\b|\bkick\)?$)/i;

  function sides(sched) {
    const teams = (sched && sched.teams) || [];
    const away = teams.find(t => t.homeAway === 'away') || teams[0] || {};
    const home = teams.find(t => t.homeAway === 'home') || teams[1] || {};
    return { away, home };
  }
  function clockLabel(p) {
    if (!p) return '';
    const q = p.period > 4 ? (p.period === 5 ? 'OT' : (p.period - 4) + 'OT') : 'Q' + p.period;
    return p.clock ? q + ' ' + p.clock : q;
  }

  /* Every cash in one game, in order.
     sched: scoreboard game {id, date, state, teams:[{abbr, homeAway, score, winner}]}
     parsed: summary game {feed:[{id, seq, text, type, period, clock, team, away, home}]}
     Returns { events: [...], pending: [...], onNine: [abbr], steps: [...] } */
  function gameCashes(sched, parsed, week) {
    const { away, home } = sides(sched);
    const A = away.abbr, H = home.abbr;
    const state = (sched && sched.state) || (parsed && parsed.state) || 'pre';
    const feed = ((parsed && parsed.feed) || []).slice().sort((x, y) => x.seq - y.seq);
    const events = [], pending = [], steps = [];
    let pa = 0, ph = 0;
    for (let i = 0; i < feed.length; i++) {
      let p = feed[i];
      let dA = p.away - pa, dH = p.home - ph;
      // ESPN sometimes lists the try as its own scoring play: fold it into the TD.
      const nx = feed[i + 1];
      if (nx && ((dA === 6 && dH === 0 && nx.home === p.home && [1, 2].includes(nx.away - p.away)) ||
                 (dH === 6 && dA === 0 && nx.away === p.away && [1, 2].includes(nx.home - p.home))) &&
          (IS_TRY.test(nx.text || '') || /^(XP|PAT|2PT|EP|TP)$/i.test(nx.type || ''))) {
        p = { ...p, text: p.text + ' · ' + nx.text, away: nx.away, home: nx.home, _merged: nx.id };
        dA = p.away - pa; dH = p.home - ph; i++;
      }
      const later = i < feed.length - 1;
      const step = { play: p, before: { [A]: pa, [H]: ph }, after: { [A]: p.away, [H]: p.home }, cashes: [] };
      [[A, H, pa, ph, dA, p.away, p.home], [H, A, ph, pa, dH, p.home, p.away]].forEach(([team, opp, prev, oppPrev, d, post, oppPost]) => {
        if (d <= 0 || !team) return;
        const base = { gameId: sched.id, playId: p.id, seq: p.seq, week, team, opp, period: p.period, clock: p.clock, when: clockLabel(p), text: p.text };
        if (d >= 6) {
          // Touchdown: the team stands on prev+6 before the try.
          const pre = prev + 6, conv = d - 6;
          if (isNine(pre)) {
            if (conv > 0) events.push({ ...base, id: `${sched.id}:${p.id}:easy`, kind: 'easy', score: pre, oppScore: oppPrev, after: post, how: `TD to ${pre}, ${conv === 2 ? '2-pt try' : 'PAT'} good → ${post}` });
            else if (state === 'post' || later || TRY_FAILED.test(p.text || '')) events.push({ ...base, id: `${sched.id}:${p.id}:hard`, kind: 'hard', score: pre, oppScore: oppPost, after: post, how: TRY_FAILED.test(p.text || '') ? 'TD, try no good' : 'TD, no successful try' });
            else pending.push({ ...base, id: `${sched.id}:${p.id}:pending`, kind: 'pending', score: pre, oppScore: oppPost });
          }
          if (conv > 0 && isNine(post)) events.push({ ...base, id: `${sched.id}:${p.id}:hard`, kind: 'hard', score: post, oppScore: oppPost, after: post, how: `TD, then the ${conv === 2 ? '2-pt try' : 'PAT'} put them on ${post}` });
        } else if (isNine(post)) {
          const how = d === 3 ? 'Field goal' : d === 2 ? (/safety/i.test(p.text || '') ? 'Safety' : 'Two points') : d === 1 ? 'One-point safety' : 'Score';
          events.push({ ...base, id: `${sched.id}:${p.id}:hard`, kind: 'hard', score: post, oppScore: oppPost, after: post, how });
        }
      });
      events.forEach(e => { if (e.playId === p.id && !step.cashes.includes(e)) step.cashes.push(e); });
      steps.push(step);
      pa = p.away; ph = p.home;
    }
    // Final Way: the scoreboard's final score is the one that counts. Loser cashes first.
    const sa = parseInt(away.score, 10) || 0, sh = parseInt(home.score, 10) || 0;
    if (state === 'post') {
      const fin = [[A, H, sa, sh], [H, A, sh, sa]].filter(x => x[0] && isNine(x[2]));
      fin.sort((x, y) => (x[2] - x[3]) - (y[2] - y[3]));
      fin.forEach(([team, opp, s, o]) => events.push({ gameId: sched.id, playId: 'final', seq: 1e6, week, team, opp, when: 'Final', text: `Final: ${team} ${s}, ${opp} ${o}`, id: `${sched.id}:final:${team}`, kind: 'final', score: s, oppScore: o, how: 'Game ended on it' }));
    }
    const onNine = state === 'in' ? [[A, sa], [H, sh]].filter(x => isNine(x[1])).map(x => x[0]) : [];
    return { events, pending, onNine, steps };
  }

  /* All cashes across the playoffs in the order they happened.
     weeks: {1: {schedule, games}, 2: ..., 3: ..., 5: ...}
     fixes: { exclude: {eventId: true}, add: {key: {gameId, team, kind, note}} } */
  function allCashes(weeks, fixes) {
    fixes = fixes || {};
    const exclude = fixes.exclude || {};
    const adds = Object.entries(fixes.add || {}).map(([k, v]) => ({ key: k, ...v }));
    const games = [];
    ROUNDS.forEach(rd => {
      const w = (weeks && weeks[rd.week]) || {};
      const byId = {}; (w.games || []).forEach(g => { byId[g.id] = g; });
      (w.schedule || []).forEach(s => games.push({ rd, sched: s, parsed: byId[s.id] || null }));
    });
    games.sort((x, y) => (new Date(x.sched.date) - new Date(y.sched.date)) || String(x.sched.id).localeCompare(String(y.sched.id)));
    const out = [], pending = [], perGame = {};
    games.forEach(({ rd, sched, parsed }) => {
      const r = gameCashes(sched, parsed, rd.week);
      perGame[sched.id] = r;
      const manual = adds.filter(a => String(a.gameId) === String(sched.id)).map(a => {
        const { away, home } = sides(sched);
        const opp = a.team === away.abbr ? home.abbr : away.abbr;
        return { gameId: sched.id, playId: 'manual', seq: a.kind === 'final' ? 1e6 + 1 : 9e5, week: rd.week, team: a.team, opp, when: a.kind === 'final' ? 'Final' : 'Added', text: a.note || 'Added by the commissioner', id: 'manual:' + a.key, kind: a.kind, score: a.score || null, manual: true };
      });
      const evs = r.events.concat(manual).sort((x, y) => x.seq - y.seq);
      evs.forEach(e => { e.excluded = !!exclude[e.id]; e.date = sched.date; e.round = rd; out.push(e); });
      r.pending.forEach(e => { e.round = rd; pending.push(e); });
    });
    return { events: out, pending, perGame, games };
  }

  /* Run the money.
     opts = { events (from allCashes), owners: [..], teamOwner: {abbr: owner}, buyIn: 25,
              pcts: {easy: 9, hard: 19, final: 29}, seasonOver: bool } */
  function ledger(opts) {
    const owners = opts.owners || [];
    const buyIn = opts.buyIn == null ? 25 : opts.buyIn;
    const pcts = Object.assign({ easy: 9, hard: 19, final: 29 }, opts.pcts || {});
    const potSize = money(buyIn * owners.length);
    const teamOwner = opts.teamOwner || {};
    const pots = [{ no: 1, size: potSize, remaining: potSize, cashes: [] }];
    let pot = pots[0];
    const cashes = [];
    const byOwner = {};
    owners.forEach(o => { byOwner[o] = { owner: o, cashed: 0, count: 0, easy: 0, hard: 0, final: 0, sweep: 0, potsIn: 0, net: 0, last: null }; });
    let lastCasher = null;
    (opts.events || []).forEach(e => {
      const owner = teamOwner[e.team] || null;
      const row = { ...e, owner, pot: pot.no };
      if (e.excluded) { row.amount = 0; cashes.push(row); return; }
      if (!owner || potSize <= 0) { row.amount = 0; row.unowned = !owner; cashes.push(row); return; }
      const want = money(potSize * (pcts[e.kind] || 0) / 100);
      const amount = money(Math.min(want, pot.remaining));
      pot.remaining = money(pot.remaining - amount);
      row.amount = amount; row.want = want; row.short = amount < want; row.potLeft = pot.remaining;
      pot.cashes.push(row); cashes.push(row);
      const b = byOwner[owner] || (byOwner[owner] = { owner, cashed: 0, count: 0, easy: 0, hard: 0, final: 0, sweep: 0, potsIn: 0, net: 0, last: null });
      b.cashed = money(b.cashed + amount); b.count++; b[e.kind] = (b[e.kind] || 0) + 1; b.last = row;
      lastCasher = owner;
      if (pot.remaining <= 0.004) {
        row.emptied = true;
        pot = { no: pot.no + 1, size: potSize, remaining: potSize, cashes: [] };
        pots.push(pot);
      }
    });
    // After the Super Bowl: the last casher takes the rest; an untouched pot goes back to everyone.
    let sweep = null;
    if (opts.seasonOver) {
      if (pot.cashes.length && lastCasher && pot.remaining > 0) {
        sweep = { id: 'sweep:' + pot.no, kind: 'sweep', owner: lastCasher, amount: pot.remaining, pot: pot.no, potLeft: 0, when: 'After the Super Bowl', text: `${lastCasher} cashed last, so takes the rest of pot ${pot.no}` };
        byOwner[lastCasher].cashed = money(byOwner[lastCasher].cashed + pot.remaining); byOwner[lastCasher].sweep++;
        pot.remaining = 0; pot.cashes.push(sweep); cashes.push(sweep);
      }
      if (!pot.cashes.length) pot.refunded = true;
    }
    const charged = pots.filter(p => !p.refunded).length;
    owners.forEach(o => { const b = byOwner[o]; b.potsIn = charged; b.paid = money(charged * buyIn); b.net = money(b.cashed - b.paid); });
    const standings = Object.values(byOwner).sort((a, b) => b.net - a.net || b.count - a.count || a.owner.localeCompare(b.owner));
    return { potSize, pots, current: pot, cashes, byOwner, standings, sweep, charged, buyIn, pcts };
  }

  // Snake draft order for N picks.
  function snake(order, picks) {
    const seq = [];
    for (let r = 0; seq.length < picks; r++) {
      const row = r % 2 === 0 ? order : order.slice().reverse();
      row.forEach(o => { if (seq.length < picks) seq.push({ round: r + 1, owner: o }); });
    }
    return seq;
  }

  // Teams still playing (not beaten in a finished game), from the scoreboards.
  function eliminated(weeks) {
    const out = {};
    ROUNDS.forEach((rd, ri) => ((weeks && weeks[rd.week] && weeks[rd.week].schedule) || []).forEach(g => { if (g.state === 'post' && g.loser) out[g.loser] = ri; }));
    return out;
  }

  const API = { ROUNDS, KINDS, isNine, gameCashes, allCashes, ledger, snake, eliminated, clockLabel, money };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NINES = API;
})(typeof window !== 'undefined' ? window : globalThis);

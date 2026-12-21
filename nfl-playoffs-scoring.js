/* NFL Playoff Fantasy — scoring engine.
   Turns ESPN game summaries into fantasy points, builds each manager's
   weekly best-ball lineup, and runs the cumulative-points elimination.
   Works in the browser (window.NFLP) and in Node (require) for testing.

   ESPN endpoints used (public, CORS-enabled):
     scoreboard  site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=3&week=N&dates=SEASON
     summary     site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=ID
     roster      site.api.espn.com/apis/site/v2/sports/football/nfl/teams/ABBR/roster
   Postseason weeks: 1 Wild Card, 2 Divisional, 3 Conference, 4 Pro Bowl (skipped), 5 Super Bowl. */
(function (root) {
  'use strict';

  const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';

  const ROUNDS = [
    { key: 'WC', week: 1, label: 'Wild Card', short: 'WC' },
    { key: 'DIV', week: 2, label: 'Divisional', short: 'DIV' },
    { key: 'CONF', week: 3, label: 'Conference', short: 'CONF' },
    { key: 'SB', week: 5, label: 'Super Bowl', short: 'SB' },
  ];

  // Weekly best-ball lineup: 1 QB, 1 RB, 2 WR, 1 TE, 1 K.
  const SLOTS = [
    { slot: 'QB1', pos: 'QB' }, { slot: 'RB1', pos: 'RB' },
    { slot: 'WR1', pos: 'WR' }, { slot: 'WR2', pos: 'WR' },
    { slot: 'TE1', pos: 'TE' }, { slot: 'K1', pos: 'K' },
  ];
  const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'K'];

  // Scoring, exactly as in the RULES sheet.
  const PTS = {
    passYd: 0.04, passTd: 4, int: -2, pass2pt: 2,
    rushYd: 0.1, rec: 1, recYd: 0.1, td: 6, two2pt: 2, fumLost: -2,
    fgUnder40: 3, fg40s: 4, fg50s: 5, fg60plus: 6, fgMissUnder50: -1,
    xp: 1, xpMiss: -1, retTd: 6,
  };

  function emptyStats() {
    return {
      passYd: 0, passTd: 0, int: 0, pass2pt: 0,
      rushYd: 0, rushTd: 0, rec: 0, recYd: 0, recTd: 0, two2pt: 0, fumLost: 0,
      fgMade: [], fgMadeUnknown: 0, fgMissShort: 0, fgMissLong: 0, fgMissUnknown: 0,
      xpMade: 0, xpMiss: 0, retTd: 0,
    };
  }

  function fgPoints(d) {
    if (d >= 60) return PTS.fg60plus;
    if (d >= 50) return PTS.fg50s;
    if (d >= 40) return PTS.fg40s;
    return PTS.fgUnder40;
  }

  // All fantasy points are kept to one decimal: each player's score is rounded
  // to the tenth, so lineup and cumulative totals add up exactly as displayed.
  function round1(n) { return Math.sign(n) * Math.round(Math.abs(n) * 10 + 1e-9) / 10; }

  function points(s) {
    if (!s) return 0;
    let p = 0;
    p += s.passYd * PTS.passYd + s.passTd * PTS.passTd + s.int * PTS.int + s.pass2pt * PTS.pass2pt;
    p += s.rushYd * PTS.rushYd + s.rec * PTS.rec + s.recYd * PTS.recYd;
    p += (s.rushTd + s.recTd) * PTS.td + s.two2pt * PTS.two2pt + s.fumLost * PTS.fumLost;
    s.fgMade.forEach(d => { p += fgPoints(d); });
    p += s.fgMadeUnknown * PTS.fgUnder40;
    p += s.fgMissShort * PTS.fgMissUnder50;
    p += s.xpMade * PTS.xp + s.xpMiss * PTS.xpMiss + s.retTd * PTS.retTd;
    return round1(p);
  }

  // Short stat line for display, e.g. "21/30 254 YD 2 TD · 4-31 RU".
  function statLine(s) {
    if (!s) return '';
    const out = [];
    if (s.passYd || s.passTd || s.int) out.push(`${s.passYd} PaYD${s.passTd ? ' ' + s.passTd + ' TD' : ''}${s.int ? ' ' + s.int + ' INT' : ''}`);
    if (s.rushYd || s.rushTd) out.push(`${s.rushYd} RuYD${s.rushTd ? ' ' + s.rushTd + ' TD' : ''}`);
    if (s.rec || s.recYd || s.recTd) out.push(`${s.rec} REC ${s.recYd} YD${s.recTd ? ' ' + s.recTd + ' TD' : ''}`);
    const fgs = s.fgMade.length + s.fgMadeUnknown;
    if (fgs || s.fgMissShort || s.fgMissLong || s.fgMissUnknown) {
      const dist = s.fgMade.length ? ' (' + s.fgMade.join(', ') + ')' : '';
      const miss = s.fgMissShort + s.fgMissLong + s.fgMissUnknown;
      out.push(`FG ${fgs}/${fgs + miss}${dist}`);
    }
    if (s.xpMade || s.xpMiss) out.push(`XP ${s.xpMade}/${s.xpMade + s.xpMiss}`);
    if (s.two2pt + s.pass2pt) out.push(`${s.two2pt + s.pass2pt} 2PT`);
    if (s.retTd) out.push(`${s.retTd} RET TD`);
    if (s.fumLost) out.push(`${s.fumLost} FUM`);
    return out.join(' · ');
  }

  // ── Names ───────────────────────────────────────────────────────
  function normName(name) {
    return String(name || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, '')
      .replace(/[^a-z ]/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  // "J.Hurts", "Jalen Hurts" and "A.J. Brown" all → "j hurts" / "a brown" style key
  function initialKey(name) {
    const raw = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const m = raw.match(/^([A-Za-z])[A-Za-z']*\.?\s*(?:[A-Za-z]\.\s*)?(.+)$/);
    if (!m) return normName(raw);
    return m[1].toLowerCase() + ' ' + normName(m[2]).split(' ').pop();
  }

  // ── Parse an ESPN summary into per-player stat lines ────────────
  function statVal(keys, stats, key) {
    const i = keys.indexOf(key);
    if (i < 0) return null;
    return stats[i];
  }
  function num(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function madeAtt(v) {
    const m = String(v || '').match(/(\d+)\s*\/\s*(\d+)/);
    return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : [0, 0];
  }

  function parseGame(summary) {
    const comp = summary && summary.header && summary.header.competitions && summary.header.competitions[0];
    const game = {
      id: summary && summary.header ? summary.header.id : null,
      state: comp ? comp.status.type.state : 'pre',          // pre | in | post
      detail: comp ? (comp.status.type.shortDetail || comp.status.type.detail) : '',
      teams: [], winner: null, loser: null, players: {}, warnings: [],
    };
    if (comp) {
      comp.competitors.forEach(c => {
        game.teams.push({ abbr: c.team.abbreviation, id: c.team.id, score: c.score, homeAway: c.homeAway, winner: !!c.winner, logo: c.team.logo || (c.team.logos && c.team.logos[0] && c.team.logos[0].href) });
      });
      if (game.state === 'post') {
        const w = game.teams.find(t => t.winner);
        const l = game.teams.find(t => !t.winner);
        if (w && l) { game.winner = w.abbr; game.loser = l.abbr; }
      }
    }

    const teamById = {};
    const kickersByTeam = {};
    const box = (summary && summary.boxscore && summary.boxscore.players) || [];

    function player(a, teamAbbr) {
      const id = String(a.athlete.id);
      if (!game.players[id]) {
        game.players[id] = { id, name: a.athlete.displayName, team: teamAbbr, stats: emptyStats(), pts: 0 };
      }
      return game.players[id];
    }

    box.forEach(tb => {
      const abbr = tb.team.abbreviation;
      teamById[String(tb.team.id)] = abbr;
      (tb.statistics || []).forEach(cat => {
        const keys = cat.keys || [];
        (cat.athletes || []).forEach(a => {
          const s = player(a, abbr).stats;
          const st = a.stats || [];
          const v = k => statVal(keys, st, k);
          switch (cat.name) {
            case 'passing':
              s.passYd += num(v('passingYards'));
              s.passTd += num(v('passingTouchdowns'));
              s.int += num(v('interceptions'));
              break;
            case 'rushing':
              s.rushYd += num(v('rushingYards'));
              s.rushTd += num(v('rushingTouchdowns'));
              break;
            case 'receiving':
              s.rec += num(v('receptions'));
              s.recYd += num(v('receivingYards'));
              s.recTd += num(v('receivingTouchdowns'));
              break;
            case 'fumbles':
              s.fumLost += num(v('fumblesLost'));
              break;
            case 'kicking': {
              const [fm, fa] = madeAtt(v('fieldGoalsMade/fieldGoalAttempts'));
              const [xm, xa] = madeAtt(v('extraPointsMade/extraPointAttempts'));
              s._boxFgMade = fm; s._boxFgAtt = fa;
              s.xpMade += xm; s.xpMiss += Math.max(0, xa - xm);
              (kickersByTeam[abbr] = kickersByTeam[abbr] || []).push(String(a.athlete.id));
              break;
            }
            case 'kickReturns':
              s.retTd += num(v('kickReturnTouchdowns'));
              break;
            case 'puntReturns':
              s.retTd += num(v('puntReturnTouchdowns'));
              break;
          }
        });
      });
    });

    // Name lookup for play-by-play text (full names and "J.Hurts" style).
    const byFull = {}, byInitial = {};
    Object.values(game.players).forEach(p => {
      byFull[normName(p.name)] = p;
      const k = initialKey(p.name);
      byInitial[k] = byInitial[k] === undefined ? p : null; // null = ambiguous
    });
    function findPlayer(name) {
      if (!name) return null;
      return byFull[normName(name)] || byInitial[initialKey(name)] || null;
    }

    // Two-point conversions: only visible in play text.
    const seen2pt = new Set();
    function apply2pt(text, playId) {
      if (!text || seen2pt.has(playId)) return;
      if (/fail|no good|unsuccessful|intercept/i.test(text)) return;
      let m = text.match(/\(?([A-Z][\w.'\- ]+?) pass to ([A-Z][\w.'\- ]+?) for (?:the )?two-point conversion/i);
      if (m) {
        const qb = findPlayer(m[1]), rc = findPlayer(m[2]);
        if (qb) qb.stats.pass2pt += 1;
        if (rc) rc.stats.two2pt += 1;
        if (!qb || !rc) game.warnings.push('2PT name not matched: ' + text);
        seen2pt.add(playId); return;
      }
      m = text.match(/\(?([A-Z][\w.'\- ]+?) (?:run|rush) for (?:the )?two-point conversion/i);
      if (m) {
        const rb = findPlayer(m[1]);
        if (rb) rb.stats.two2pt += 1; else game.warnings.push('2PT name not matched: ' + text);
        seen2pt.add(playId); return;
      }
      // Play-by-play style: "TWO-POINT CONVERSION ATTEMPT. J.Hurts pass to D.Goedert is complete. ATTEMPT SUCCEEDS."
      if (/two-point conversion attempt/i.test(text) && /succeeds/i.test(text)) {
        m = text.match(/ATTEMPT\.\s*([A-Z][\w.'\-]+(?: [\w.'\-]+)?) pass to ([A-Z][\w.'\-]+(?: [\w.'\-]+)?) is complete/i);
        if (m) {
          const qb = findPlayer(m[1]), rc = findPlayer(m[2]);
          if (qb) qb.stats.pass2pt += 1;
          if (rc) rc.stats.two2pt += 1;
          seen2pt.add(playId); return;
        }
        m = text.match(/ATTEMPT\.\s*([A-Z][\w.'\-]+(?: [\w.'\-]+)?) (?:rushes|runs|scrambles|left|right|up)/i);
        if (m) {
          const rb = findPlayer(m[1]);
          if (rb) rb.stats.two2pt += 1;
          seen2pt.add(playId);
        }
      }
    }
    (summary.scoringPlays || []).forEach(sp => apply2pt(sp.text, 'sp' + sp.id));

    // Field goals: distance and makes/misses come from the drive plays.
    const pbpFg = {}; // kickerId -> {made:[], missShort, missLong}
    const drives = ((summary.drives && summary.drives.previous) || []).slice();
    if (summary.drives && summary.drives.current) drives.push(summary.drives.current);
    drives.forEach(dr => {
      const driveTeam = dr.team ? (dr.team.abbreviation || teamById[String(dr.team.id)]) : null;
      (dr.plays || []).forEach(pl => {
        const type = (pl.type && pl.type.text) || '';
        const text = pl.text || '';
        if (/no play/i.test(text)) return;
        const isFg = /field goal/i.test(type) && !/fake/i.test(type);
        if (!isFg) return;
        const dm = text.match(/(\d+)\s*(?:-?\s*yd|-?\s*yard)/i);
        const dist = dm ? parseInt(dm[1], 10) : null;
        // Kicker: name at start of text, else the drive team's only kicker.
        let kicker = null;
        const nm = text.match(/^\(?[^)]*?\)?\s*([A-Z][\w.'\-]+(?: [A-Z][\w.'\-]+)*?)\s+\d+\s*(?:-?\s*yd|-?\s*yard)/i);
        if (nm) kicker = findPlayer(nm[1]);
        const team = driveTeam || (pl.start && pl.start.team && teamById[String(pl.start.team.id)]);
        if (!kicker && team && kickersByTeam[team] && kickersByTeam[team].length === 1) kicker = game.players[kickersByTeam[team][0]];
        if (!kicker) { game.warnings.push('FG kicker not matched: ' + text); return; }
        const rec = pbpFg[kicker.id] = pbpFg[kicker.id] || { made: [], missShort: 0, missLong: 0, missUnknown: 0 };
        const good = /good/i.test(type) && !/blocked|missed|no good/i.test(type);
        if (good) rec.made.push(dist);
        else if (dist === null) rec.missUnknown++;
        else if (dist < 50) rec.missShort++;
        else rec.missLong++;
      });
    });

    // Reconcile play-by-play with the box score (box score wins on counts).
    Object.values(game.players).forEach(p => {
      const s = p.stats;
      if (s._boxFgAtt === undefined) return;
      const rec = pbpFg[p.id] || { made: [], missShort: 0, missLong: 0, missUnknown: 0 };
      const known = rec.made.filter(d => d !== null);
      s.fgMade = known.slice(0, s._boxFgMade);
      s.fgMadeUnknown = Math.max(0, s._boxFgMade - s.fgMade.length);
      const boxMiss = s._boxFgAtt - s._boxFgMade;
      s.fgMissShort = Math.min(rec.missShort, boxMiss);
      s.fgMissLong = Math.min(rec.missLong, boxMiss - s.fgMissShort);
      s.fgMissUnknown = Math.max(0, boxMiss - s.fgMissShort - s.fgMissLong);
      if (s.fgMadeUnknown || s.fgMissUnknown) game.warnings.push(`FG distances incomplete for ${p.name}`);
      delete s._boxFgMade; delete s._boxFgAtt;
    });

    Object.values(game.players).forEach(p => { p.pts = points(p.stats); });
    return game;
  }

  // ── Scoreboard ──────────────────────────────────────────────────
  function parseScoreboard(sb) {
    return (sb.events || []).map(ev => {
      const comp = ev.competitions[0];
      const teams = comp.competitors.map(c => ({ abbr: c.team.abbreviation, id: c.team.id, score: c.score, homeAway: c.homeAway, winner: !!c.winner, logo: c.team.logo }));
      const state = comp.status.type.state;
      const w = state === 'post' ? teams.find(t => t.winner) : null;
      const l = state === 'post' ? teams.find(t => !t.winner) : null;
      return { id: ev.id, date: ev.date, state, detail: comp.status.type.shortDetail, teams, winner: w ? w.abbr : null, loser: l ? l.abbr : null };
    });
  }

  // ── Rosters & matching ──────────────────────────────────────────
  // A drafted player: {id (ESPN athlete id, optional), name, pos, team}
  function weekPlayerStats(player, games) {
    for (const g of games) {
      if (player.id && g.players[String(player.id)]) return { game: g, line: g.players[String(player.id)] };
    }
    const n = normName(player.name);
    for (const g of games) {
      for (const p of Object.values(g.players)) {
        if (normName(p.name) === n && (!player.team || p.team === player.team)) return { game: g, line: p };
      }
    }
    return null;
  }

  function bestBall(scored) {
    // scored: [{player, pts, played}] → {starters: [{slot, ...}], bench: [...], total}
    const pool = scored.filter(x => x.played).slice().sort((a, b) => b.pts - a.pts);
    const used = new Set();
    const starters = SLOTS.map(sl => {
      const pick = pool.find(x => x.player.pos === sl.pos && !used.has(x));
      if (pick) used.add(pick);
      return { slot: sl.slot, pos: sl.pos, entry: pick || null };
    });
    const bench = scored.filter(x => !used.has(x));
    const total = round1(starters.reduce((t, s) => t + (s.entry ? s.entry.pts : 0), 0));
    return { starters, bench, total };
  }

  /* Run the whole contest.
     input = {
       owners: ['Theo', ...],
       rosters: { Theo: [player, ...] },
       weeks: { 1: { games: [parsedSummary...], schedule: [scoreboardGame...] }, 2: ..., 3: ..., 5: ... },
       elimCounts: [2, 1, 1],                  // after WC, DIV, CONF
       adjustments: { 1: { 'id:123': {pts: 2, note} } },
       elimOverrides: { 0: ['Jake','Evan'] },   // replaces computed eliminations for that round
       forceComplete: { 0: true },             // treat a round as final
     } */
  function computeContest(input) {
    const owners = input.owners.slice();
    const elimCounts = input.elimCounts || [2, 1, 1];
    const cum = {}; owners.forEach(o => { cum[o] = 0; });
    let alive = owners.slice();
    const eliminatedTeams = {}; // NFL team abbr -> round index it lost in
    const rounds = [];
    let currentRound = 0;

    ROUNDS.forEach((rd, ri) => {
      const wk = (input.weeks && input.weeks[rd.week]) || { games: [], schedule: [] };
      const games = wk.games || [];
      const schedule = wk.schedule && wk.schedule.length ? wk.schedule : games.map(g => ({ id: g.id, state: g.state, teams: g.teams, winner: g.winner, loser: g.loser }));
      const started = schedule.some(g => g.state !== 'pre');
      const complete = !!(input.forceComplete && input.forceComplete[ri]) || (schedule.length > 0 && schedule.every(g => g.state === 'post'));
      if (started || complete) currentRound = ri;
      const playingTeams = {}; schedule.forEach(g => g.teams.forEach(t => { playingTeams[t.abbr] = g.state; }));
      const adj = (input.adjustments && input.adjustments[rd.week]) || {};

      const byOwner = {};
      owners.forEach(o => {
        const roster = (input.rosters && input.rosters[o]) || [];
        const scored = roster.map(pl => {
          const key = pl.id ? 'id:' + pl.id : 'n:' + normName(pl.name);
          const hit = weekPlayerStats(pl, games);
          const a = adj[key];
          let pts = hit ? hit.line.pts : 0;
          if (a) pts = round1(pts + (a.pts || 0));
          const teamState = playingTeams[pl.team];
          const teamOut = eliminatedTeams[pl.team] !== undefined;
          const played = !!hit || !!a;
          return {
            player: pl, key, pts, played,
            line: hit ? hit.line : null,
            stat: hit ? statLine(hit.line.stats) : '',
            adjust: a || null,
            gameState: hit ? hit.game.state : (teamState || null),
            yetToPlay: !teamOut && teamState === 'pre',
            live: (hit && hit.game.state === 'in') || teamState === 'in',
            teamOut,
          };
        });
        const isAlive = alive.indexOf(o) !== -1;
        const bb = bestBall(scored);
        const left = scored.filter(x => x.yetToPlay || x.live).length;
        byOwner[o] = { scored, ...bb, total: isAlive ? bb.total : 0, alive: isAlive, left };
      });

      alive.forEach(o => { cum[o] = round1(cum[o] + byOwner[o].total); });
      const standings = alive.slice().sort((a, b) => cum[b] - cum[a]).map(o => ({ owner: o, cum: cum[o], week: byOwner[o].total, left: byOwner[o].left }));
      const outCount = ri < elimCounts.length ? Math.min(elimCounts[ri], Math.max(0, alive.length - 1)) : 0;
      let eliminated = standings.slice(standings.length - outCount).map(s => s.owner);
      const override = input.elimOverrides && input.elimOverrides[ri];
      if (override && override.length) eliminated = override.filter(o => alive.indexOf(o) !== -1);
      // Ties on the cut line are flagged for the commissioner.
      let cutTie = false;
      if (outCount && standings.length > outCount) {
        const lastSafe = standings[standings.length - outCount - 1];
        const firstOut = standings[standings.length - outCount];
        cutTie = lastSafe.cum === firstOut.cum;
      }

      rounds.push({ ...rd, index: ri, started, complete, schedule, byOwner, standings, eliminated, projected: !complete, cutTie, aliveAtStart: alive.slice() });

      schedule.forEach(g => { if (g.state === 'post' && g.loser) eliminatedTeams[g.loser] = ri; });
      if (complete) alive = alive.filter(o => eliminated.indexOf(o) === -1);
    });

    const last = rounds[rounds.length - 1];
    const champion = last.complete && last.standings.length ? last.standings[0].owner : null;
    return { rounds, currentRound, cumulative: cum, alive, champion, eliminatedTeams };
  }

  // ── Snake draft ─────────────────────────────────────────────────
  function snakeOrder(order, rounds) {
    const seq = [];
    for (let r = 0; r < rounds; r++) {
      const row = r % 2 === 0 ? order : order.slice().reverse();
      row.forEach(o => seq.push({ round: r + 1, owner: o }));
    }
    return seq;
  }

  const API = {
    ESPN, ROUNDS, SLOTS, POSITIONS, PTS,
    emptyStats, points, statLine, normName, initialKey,
    parseGame, parseScoreboard, bestBall, computeContest, snakeOrder, round1,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NFLP = API;
})(typeof window !== 'undefined' ? window : globalThis);

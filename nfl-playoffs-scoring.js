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

    // Live win probability (last data point) and scoring plays for the feed.
    const wp = summary.winprobability;
    if (wp && wp.length && game.state === 'in') game.homeWinPct = wp[wp.length - 1].homeWinPercentage;
    // Pregame betting line (kept after the game, unlike the scoreboard's), used when replaying a season.
    const pc = summary.pickcenter && summary.pickcenter[0];
    const hm = game.teams.find(t => t.homeAway === 'home'), aw = game.teams.find(t => t.homeAway === 'away');
    if (pc && pc.details && hm && aw) game.line = parseOdds(pc.details, hm.abbr, aw.abbr);
    game.feed = (summary.scoringPlays || []).map((sp, i) => ({
      id: sp.id, seq: i, text: sp.text || '', type: sp.type ? sp.type.abbreviation || sp.type.text : '',
      period: sp.period ? sp.period.number : 0, clock: sp.clock ? sp.clock.displayValue : '',
      team: sp.team ? sp.team.abbreviation : '', away: sp.awayScore, home: sp.homeScore,
    }));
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
      const home = teams.find(t => t.homeAway === 'home'), away = teams.find(t => t.homeAway === 'away');
      const o = comp.odds && comp.odds[0];
      return {
        id: ev.id, date: ev.date, state, detail: comp.status.type.shortDetail, teams, winner: w ? w.abbr : null, loser: l ? l.abbr : null,
        period: comp.status.period || 0, clock: comp.status.clock || 0, neutral: !!comp.neutralSite,
        odds: o && home && away ? parseOdds(o.details, home.abbr, away.abbr) : null,
      };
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
      if (override && override.length && complete) eliminated = override.filter(o => alive.indexOf(o) !== -1);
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

    // Current round = the first one not finished yet (the Super Bowl once everything is final).
    const firstOpen = rounds.findIndex(r => !r.complete);
    currentRound = firstOpen === -1 ? rounds.length - 1 : firstOpen;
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

  // ═══════════════════════════════════════════════════════════════
  //  Bracket, win odds, projections, simulation, cut-line math
  // ═══════════════════════════════════════════════════════════════
  const SPREAD_SD = 13.45;   // NFL final margin vs. spread, in points
  const HOME_EDGE = 1.5;     // points
  const POS_DEFAULT_PPG = { QB: 16, RB: 10, WR: 9, TE: 6.5, K: 7.5 };

  function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  // "KC -10.5" → expected home margin. "EVEN"/"PK" → 0.
  function parseOdds(details, home, away) {
    if (!details) return null;
    if (/^(even|pk|pick)/i.test(details.trim())) return { homeMargin: 0, details };
    const m = String(details).match(/^([A-Z]{2,4})\s*([+-]?\d+(?:\.\d+)?)/);
    if (!m) return null;
    const line = Math.abs(parseFloat(m[2]));
    if (m[1] === home) return { homeMargin: line, details };
    if (m[1] === away) return { homeMargin: -line, details };
    return null;
  }

  function matchKey(week, a, b) { return week + ':' + [a, b].sort().join('-'); }

  // Probability the home team wins: final result → live ESPN win % → betting line → team ratings.
  function winProb(home, away, ctx) {
    const g = ctx.game;
    if (g && g.state === 'post' && g.winner) return g.winner === home ? 1 : 0;
    if (g && g.state === 'in' && typeof g.homeWinPct === 'number') {
      const homeIsHome = !g.teams || (g.teams.find(t => t.homeAway === 'home') || {}).abbr === home;
      return homeIsHome ? g.homeWinPct : 1 - g.homeWinPct;
    }
    if (g && g.odds && typeof g.odds.homeMargin === 'number') {
      const realHome = g.teams && (g.teams.find(t => t.homeAway === 'home') || {}).abbr;
      const margin = realHome && realHome !== home ? -g.odds.homeMargin : g.odds.homeMargin;
      return normCdf(margin / SPREAD_SD);
    }
    const r = ctx.seeds || {};
    const rh = r[home] ? r[home].rating || 0 : 0, ra = r[away] ? r[away].rating || 0 : 0;
    return normCdf((rh - ra + (ctx.neutral ? 0 : HOME_EDGE)) / SPREAD_SD);
  }

  // Seeds from ESPN standings → {ABBR: {seed, conf, rating}}; rating = point differential per game.
  function parseSeeds(standings) {
    const out = {};
    (standings.children || []).forEach(conf => {
      const confName = conf.abbreviation || (/american/i.test(conf.name) ? 'AFC' : 'NFC');
      ((conf.standings && conf.standings.entries) || []).forEach(e => {
        const st = {}; (e.stats || []).forEach(x => { st[x.name] = x.value; });
        const games = (st.wins || 0) + (st.losses || 0) + (st.ties || 0);
        if (st.playoffSeed >= 1 && st.playoffSeed <= 7) {
          out[e.team.abbreviation] = { seed: st.playoffSeed, conf: confName, rating: games ? round1((st.pointDifferential || 0) / games) : 0 };
        }
      });
    });
    return out;
  }

  /* Build the bracket. decide(roundIndex, home, away) returns the winner's abbr or null (undecided).
     Wild Card: 2v7, 3v6, 4v5 (1 seed has a bye). Divisional: 1 seed hosts the lowest remaining seed.
     Higher seed hosts through the conference final; the Super Bowl is neutral. */
  function buildBracket(seeds, decide) {
    const rounds = [[], [], [], []];
    const mk = (ri, conf, home, away) => {
      const g = { round: ri, week: ROUNDS[ri].week, conf, home: home || null, away: away || null, winner: null, neutral: ri === 3 };
      if (home && away) g.winner = decide(ri, home, away) || null;
      rounds[ri].push(g);
      return g;
    };
    const champs = {};
    ['AFC', 'NFC'].forEach(conf => {
      const bySeed = {};
      Object.entries(seeds || {}).forEach(([t, s]) => { if (s.conf === conf) bySeed[s.seed] = t; });
      const seedOf = t => (seeds[t] ? seeds[t].seed : 99);
      const wc = [[2, 7], [3, 6], [4, 5]].map(([h, a]) => mk(0, conf, bySeed[h], bySeed[a]));
      const wcW = wc.map(g => g.winner);
      let div;
      if (wcW.every(Boolean)) {
        const rem = wcW.slice().sort((x, y) => seedOf(x) - seedOf(y));
        div = [mk(1, conf, bySeed[1], rem[2]), mk(1, conf, rem[0], rem[1])];
      } else {
        div = [mk(1, conf, bySeed[1], null), mk(1, conf, null, null)];
      }
      const dW = div.map(g => g.winner);
      const cf = dW.every(Boolean) ? (seedOf(dW[0]) < seedOf(dW[1]) ? mk(2, conf, dW[0], dW[1]) : mk(2, conf, dW[1], dW[0])) : mk(2, conf, null, null);
      champs[conf] = cf.winner;
    });
    mk(3, 'SB', champs.AFC, champs.NFC);
    return { rounds, champion: rounds[3][0].winner };
  }

  // Find a real scheduled game between two teams in a week.
  function findGame(weeks, week, a, b) {
    const w = weeks && weeks[week];
    if (!w) return null;
    return (w.schedule || []).find(g => g.teams.some(t => t.abbr === a) && g.teams.some(t => t.abbr === b)) || null;
  }

  // Season fantasy points per game from ESPN's statistics/byathlete feed (one page).
  function parseSeasonStats(json) {
    const names = {}; (json.categories || []).forEach(c => { names[c.name] = c.names || []; });
    const out = {};
    (json.athletes || []).forEach(a => {
      const cat = {};
      (a.categories || []).forEach(c => {
        const nm = names[c.name] || [];
        const vals = {}; nm.forEach((n, i) => { vals[n] = num(String((c.totals || [])[i]).replace(/,/g, '')); });
        cat[c.name] = vals;
      });
      const g = n => (k) => (cat[n] && cat[n][k]) || 0;
      const pa = g('passing'), ru = g('rushing'), re = g('receiving'), sc = g('scoring'), ki = g('kicking'), gen = g('general'), rt = g('returning');
      let pts = pa('passingYards') * PTS.passYd + pa('passingTouchdowns') * PTS.passTd + pa('interceptions') * PTS.int
        + ru('rushingYards') * PTS.rushYd + re('receptions') * PTS.rec + re('receivingYards') * PTS.recYd
        + (ru('rushingTouchdowns') + re('receivingTouchdowns')) * PTS.td
        + (ru('rushingFumblesLost') + re('receivingFumblesLost')) * PTS.fumLost
        + sc('totalTwoPointConvs') * PTS.two2pt + (rt('kickReturnTouchdowns') + rt('puntReturnTouchdowns')) * PTS.retTd;
      const made39 = ki('fieldGoalsMade1_19') + ki('fieldGoalsMade20_29') + ki('fieldGoalsMade30_39');
      const att49 = ki('fieldGoalAttempts1_19') + ki('fieldGoalAttempts20_29') + ki('fieldGoalAttempts30_39') + ki('fieldGoalAttempts40_49');
      pts += made39 * PTS.fgUnder40 + ki('fieldGoalsMade40_49') * PTS.fg40s + ki('fieldGoalsMade50') * PTS.fg50s;
      pts += (att49 - made39 - ki('fieldGoalsMade40_49')) * PTS.fgMissUnder50;
      pts += ki('extraPointsMade') * PTS.xp + (ki('extraPointAttempts') - ki('extraPointsMade')) * PTS.xpMiss;
      const gp = gen('gamesPlayed');
      if (!gp) return;
      out[String(a.athlete.id)] = { gp, pts: round1(pts), ppg: round1(pts / gp) };
    });
    return out;
  }

  /* Expected points per game for a drafted player: season PPG (or a position default), blended with
     playoff games already played so recent form counts. */
  function projectPlayer(pl, seasonStats, playoffPts) {
    const st = pl.id && seasonStats ? seasonStats[String(pl.id)] : null;
    const base = st && st.gp >= 3 ? st.ppg : POS_DEFAULT_PPG[pl.pos] || 8;
    const n = playoffPts.length;
    return (base * 2 + playoffPts.reduce((t, x) => t + x, 0)) / (2 + n);
  }

  // Seeded random so the same inputs give the same odds on every screen.
  function rng(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  /* Monte Carlo over the rest of the playoffs.
     opts = { input (computeContest input), contest (its output), seeds, seasonStats, picks: {matchKey: winnerAbbr}, n }
     Returns per-owner odds to survive the current round, make the Super Bowl round and win, plus, for each
     undecided game this round, how much each owner's title odds move with each winner. */
  function simulate(opts) {
    const { input, contest, seeds = {}, seasonStats = {}, picks = {}, n = 2000 } = opts;
    const owners = input.owners;
    const rand = rng(opts.seed || 12345);
    const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const cur = contest.currentRound;
    const elimCounts = input.elimCounts || [2, 1, 1];

    // Projection per player (by roster key).
    const means = {};
    owners.forEach(o => (contest.rounds[0].byOwner[o].scored || []).forEach(e => {
      const played = [];
      contest.rounds.forEach(r => { const x = r.byOwner[o].scored.find(y => y.key === e.key); if (x && x.played && x.gameState === 'post') played.push(x.pts); });
      means[e.key] = projectPlayer(e.player, seasonStats, played);
    }));
    const sample = mean => Math.max(-4, mean + gauss() * Math.max(3, mean * 0.6));
    const elapsedFrac = g => {
      if (!g || g.state !== 'in') return 0;
      if (g.period > 4) return 0.97;
      return Math.min(1, ((Math.max(1, g.period) - 1) * 900 + (900 - (g.clock || 0))) / 3600);
    };

    const res = {}; owners.forEach(o => { res[o] = { survive: 0, final: 0, champ: 0, cum: 0 }; });
    const swing = {}; // gameKey -> {teams:[a,b], wins:{abbr: count}, champ:{abbr:{owner:count}}}

    for (let it = 0; it < n; it++) {
      const memo = {};
      const decide = (ri, h, a) => {
        const k = matchKey(ROUNDS[ri].week, h, a);
        if (k in memo) return memo[k];
        const g = findGame(input.weeks, ROUNDS[ri].week, h, a);
        let w;
        if (g && g.state === 'post' && g.winner) w = g.winner;
        else if (picks[k]) w = picks[k];
        else w = rand() < winProb(h, a, { game: g, seeds, neutral: ri === 3 }) ? h : a;
        memo[k] = w;
        return w;
      };
      const br = buildBracket(seeds, decide);
      let alive = owners.slice();
      const cum = {}; owners.forEach(o => { cum[o] = 0; });
      let survivedCur = null;
      for (let ri = 0; ri < ROUNDS.length; ri++) {
        const real = contest.rounds[ri];
        if (real.complete) {
          alive.forEach(o => { cum[o] = round1(cum[o] + real.byOwner[o].total); });
          alive = alive.filter(o => real.eliminated.indexOf(o) === -1);
          continue;
        }
        // Who plays this round, and in what state.
        const games = br.rounds[ri].filter(g => g.home && g.away);
        const teamGame = {};
        games.forEach(g => {
          const real = findGame(input.weeks, ROUNDS[ri].week, g.home, g.away);
          [g.home, g.away].forEach(t => { teamGame[t] = real || { state: 'pre' }; });
        });
        // Real schedule games not in our bracket (e.g. seeds missing) still count.
        ((input.weeks && input.weeks[ROUNDS[ri].week] && input.weeks[ROUNDS[ri].week].schedule) || []).forEach(g => g.teams.forEach(t => { if (!teamGame[t.abbr]) teamGame[t.abbr] = g; }));
        const week = {};
        alive.forEach(o => {
          const scored = real.byOwner[o].scored.map(e => {
            const g = teamGame[e.player.team];
            if (!g) return { ...e, played: false, pts: 0 };
            if (g.state === 'post') return e;
            if (g.state === 'in') return { ...e, played: true, pts: (e.played ? e.pts : 0) + sample(means[e.key] * (1 - elapsedFrac(g))) };
            return { ...e, played: true, pts: sample(means[e.key]) };
          });
          week[o] = bestBall(scored).total;
          cum[o] += week[o];
        });
        const order = alive.slice().sort((a, b) => (cum[b] - cum[a]) || (rand() - 0.5));
        const outN = ri < elimCounts.length ? Math.min(elimCounts[ri], Math.max(0, alive.length - 1)) : 0;
        const out = order.slice(order.length - outN);
        if (ri === cur) survivedCur = order.slice(0, order.length - outN);
        if (ri === 3) {
          const champ = order[0];
          res[champ].champ++;
          order.forEach(o => { res[o].final++; });
          // Rooting interest: current-round games still undecided.
          br.rounds[cur].forEach(g => {
            if (!g.home || !g.away) return;
            const real = findGame(input.weeks, ROUNDS[cur].week, g.home, g.away);
            if (real && real.state === 'post') return;
            const k = matchKey(ROUNDS[cur].week, g.home, g.away);
            const sw = swing[k] = swing[k] || { home: g.home, away: g.away, wins: {}, champ: {} };
            sw.wins[g.winner] = (sw.wins[g.winner] || 0) + 1;
            const c = sw.champ[g.winner] = sw.champ[g.winner] || {};
            c[champ] = (c[champ] || 0) + 1;
          });
        }
        alive = alive.filter(o => out.indexOf(o) === -1);
      }
      if (survivedCur) survivedCur.forEach(o => { res[o].survive++; });
      owners.forEach(o => { res[o].cum += cum[o]; });
    }
    owners.forEach(o => {
      const r = res[o];
      r.survive /= n; r.final /= n; r.champ /= n; r.cum = round1(r.cum / n);
      if (contest.rounds[cur] && contest.rounds[cur].aliveAtStart.indexOf(o) === -1) r.survive = 0;
    });
    // Title odds if each team wins, per owner.
    const rooting = Object.entries(swing).map(([k, sw]) => {
      const byTeam = {};
      [sw.home, sw.away].forEach(t => {
        const w = sw.wins[t] || 0;
        byTeam[t] = { p: w / n, champ: {} };
        owners.forEach(o => { byTeam[t].champ[o] = w ? ((sw.champ[t] || {})[o] || 0) / w : null; });
      });
      return { key: k, home: sw.home, away: sw.away, byTeam };
    });
    return { owners: res, rooting, round: cur, n, means };
  }

  /* Cut-line math for a round in progress (ignores the rare negative score).
     Returns owner → {state: clinched|safe|bubble|chasing|out|done, need, lead, left: [names]} */
  function cutLine(round) {
    const st = round.standings;
    const outN = round.eliminated.length;
    const res = {};
    if (!round.started && !round.complete) return res;
    if (!outN) {
      st.forEach((s, i) => { res[s.owner] = { state: 'final', lead: i ? null : round1(s.cum - (st[1] ? st[1].cum : 0)), left: leftNames(round, s.owner) }; });
      return res;
    }
    const safeN = st.length - outN;
    const lastSafe = st[safeN - 1], firstOut = st[safeN];
    st.forEach((s, i) => {
      const left = leftNames(round, s.owner);
      const ahead = st.filter(x => x.owner !== s.owner && x.cum > s.cum).length;
      const behindDone = st.filter(x => x.owner !== s.owner && x.cum < s.cum && x.left === 0).length;
      const r = { left };
      if (round.complete) r.state = i < safeN ? 'safe' : 'out';
      else if (behindDone >= outN) r.state = 'clinched';
      else if (s.left === 0 && ahead >= safeN) r.state = 'out';
      else if (i < safeN) { r.state = 'bubble'; r.lead = round1(s.cum - firstOut.cum); }
      else { r.state = 'chasing'; r.need = round1(lastSafe.cum - s.cum + 0.1); }
      res[s.owner] = r;
    });
    return res;
  }
  /* ── Replay ─────────────────────────────────────────────────────
     Every finished playoff game in kickoff order: [{id, week, ri, date, label}]. */
  function timeline(weeks) {
    const out = [];
    ROUNDS.forEach((rd, ri) => ((weeks[rd.week] || {}).schedule || []).forEach(g => {
      if (g.state !== 'post') return;
      const a = g.teams.find(t => t.homeAway === 'away') || g.teams[0], h = g.teams.find(t => t.homeAway === 'home') || g.teams[1];
      out.push({ id: g.id, week: rd.week, ri, date: g.date, away: a.abbr, home: h.abbr, awayScore: a.score, homeScore: h.score, winner: g.winner });
    }));
    return out.sort((x, y) => new Date(x.date) - new Date(y.date) || String(x.id).localeCompare(String(y.id)));
  }
  /* What ESPN showed after the first `keep` games of the timeline: later games go back to "not started"
     with their pregame line, and a later-round game only appears once both its teams are known. */
  function rewind(weeks, keep, seeds) {
    const tl = timeline(weeks);
    const kept = new Set(tl.slice(0, keep).map(g => g.id));
    const lines = {};
    Object.values(weeks).forEach(w => (w.games || []).forEach(g => { if (g.line) lines[g.id] = g.line; }));
    const won = {};   // round index → teams that won a kept game that round
    const out = {};
    ROUNDS.forEach((rd, ri) => {
      const w = weeks[rd.week];
      won[ri] = new Set();
      if (!w) return;
      // Reseeding means a matchup is only set once the previous round is over in that conference.
      const confOf = t => seeds && seeds[t] ? seeds[t].conf : '?';
      const prevDone = conf => ri === 0 || ((weeks[ROUNDS[ri - 1].week] || {}).schedule || []).filter(g => ri === 3 || g.teams.some(t => confOf(t.abbr) === conf)).every(g => kept.has(g.id));
      const known = t => ri === 0 || (prevDone(confOf(t)) && ((ri === 1 && seeds && seeds[t] && seeds[t].seed === 1) || won[ri - 1].has(t)));
      const schedule = [];
      w.schedule.forEach(g => {
        if (kept.has(g.id)) { schedule.push(g); if (g.winner) won[ri].add(g.winner); return; }
        if (!g.teams.every(t => known(t.abbr))) return;
        schedule.push({ ...g, state: 'pre', detail: '', winner: null, loser: null, period: 0, clock: 0, homeWinPct: undefined,
          teams: g.teams.map(t => ({ ...t, score: '0', winner: false })), odds: g.odds || lines[g.id] || null });
      });
      out[rd.week] = { schedule, games: (w.games || []).filter(g => kept.has(g.id)) };
    });
    return out;
  }

  /* Everything a finished season's replay needs, with box scores cut down to drafted players.
     Saved with the history so a replay never depends on ESPN still serving that season. */
  function buildSnapshot({ config, picks, elimOverrides, adjustments, forceComplete, seasonStats, weeks }) {
    const ids = new Set(), names = new Set();
    picks.forEach(p => { if (p.player.id) ids.add(String(p.player.id)); names.add(normName(p.player.name) + '|' + (p.player.team || '')); });
    const keep = pl => ids.has(String(pl.id)) || names.has(normName(pl.name) + '|' + (pl.team || ''));
    const w2 = {};
    Object.entries(weeks || {}).forEach(([wk, w]) => {
      w2[wk] = { schedule: w.schedule, games: (w.games || []).map(g => {
        const players = {};
        Object.entries(g.players || {}).forEach(([k, pl]) => { if (keep(pl)) players[k] = pl; });
        return { ...g, players, homeWinPct: undefined };
      }) };
    });
    const stats = {};
    ids.forEach(id => { if (seasonStats && seasonStats[id]) stats[id] = seasonStats[id]; });
    const c = config;
    return JSON.parse(JSON.stringify({
      v: 1, savedAt: Date.now(),
      config: { title: c.title, owners: c.owners, order: c.order || c.owners, rounds: c.rounds, espnSeason: c.espnSeason, teams: c.teams || [], elimCounts: c.elimCounts, seeds: c.seeds || null, payout: c.payout || '' },
      picks: picks.map(p => ({ owner: p.owner, player: { id: p.player.id || null, name: p.player.name, pos: p.player.pos, team: p.player.team || '' } })),
      elimOverrides: elimOverrides || {}, adjustments: adjustments || {}, forceComplete: forceComplete || {}, seasonStats: stats, weeks: w2,
    }));
  }

  function leftNames(round, owner) {
    return round.byOwner[owner].scored.filter(e => e.yetToPlay || e.live).map(e => e.player.name);
  }

  const API = {
    ESPN, ROUNDS, SLOTS, POSITIONS, PTS,
    emptyStats, points, statLine, normName, initialKey,
    parseGame, parseScoreboard, bestBall, computeContest, snakeOrder, round1,
    normCdf, parseOdds, matchKey, winProb, parseSeeds, buildBracket, findGame, parseSeasonStats,
    projectPlayer, simulate, cutLine, POS_DEFAULT_PPG, timeline, rewind, buildSnapshot,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NFLP = API;
})(typeof window !== 'undefined' ? window : globalThis);

/* NBA Playoff Points — the season: reading ESPN's games, points per player and round, standings, the race.
   Shared by the page (window.NBAS) and the server (require). No database code here.
   A saved game (Firebase nba_playoffs/drafts/<slug>/scores/games/<ESPN id>):
     { r: round 1-4, day: '20270417', at, state: 'pre'|'in'|'post', detail, a: {t, s}, h: {t, s}, pts: {athleteId: points} } */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const N = node ? require('./nba-playoffs-rules.js') : root.NBAP, D = node ? require('./nba-playoffs-draft.js') : root.NBAD;
  const ROUNDS = ['First round', 'Second round', 'Conference finals', 'NBA Finals'], SHORT = ['R1', 'R2', 'CF', 'Finals'], SERIES = [8, 4, 2, 1];

  // ── ESPN ──
  function roundOf(headline) {
    const h = String(headline || '');
    return /1st round|first round/i.test(h) ? 1 : /semifinal|2nd round|second round/i.test(h) ? 2 : /nba finals/i.test(h) ? 4 : /finals/i.test(h) ? 3 : 0;
  }
  // A playoff game from the scoreboard, or null (play-in, postponed, not a playoff game).
  function parseEvent(e, day) {
    if (!e.season || e.season.type !== 3 || /POSTPONED|CANCELED/.test(e.status.type.name || '')) return null;
    const c = e.competitions[0], r = roundOf(((c.notes || [])[0] || {}).headline); if (!r) return null;
    const side = w => { const x = c.competitors.find(k => k.homeAway === w); return { t: D.abbr(x.team.abbreviation), s: Number(x.score) || 0 }; };
    return { r, day, at: Date.parse(e.date), state: e.status.type.state, detail: e.status.type.shortDetail || '', a: side('away'), h: side('home') };
  }
  // Points for everyone who played.
  function parseBox(summary) {
    const pts = {};
    (((summary || {}).boxscore || {}).players || []).forEach(t => {
      const st = (t.statistics || [])[0]; if (!st) return;
      const i = (st.names || st.labels || []).indexOf('PTS');
      (st.athletes || []).forEach(a => { if (i >= 0 && a.stats && a.stats.length) pts[a.athlete.id] = Number(a.stats[i]) || 0; });
    });
    return pts;
  }

  // ── Season ──
  const list = games => Object.entries(games || {}).map(([id, g]) => Object.assign({ id }, g, { pts: g.pts || {} })).sort((x, y) => x.at - y.at);
  // Every series, with who's through. First to four.
  function seriesOf(gs) {
    const m = {};
    gs.forEach(g => {
      const k = g.r + ':' + [g.a.t, g.h.t].sort().join('-'), s = m[k] = m[k] || { r: g.r, teams: [g.a.t, g.h.t].sort(), wins: { [g.a.t]: 0, [g.h.t]: 0 }, won: null, lost: null };
      if (g.state !== 'post' || g.a.s === g.h.s) return;
      const [w, l] = g.a.s > g.h.s ? [g.a.t, g.h.t] : [g.h.t, g.a.t];
      if (++s.wins[w] >= 4) { s.won = w; s.lost = l; }
    });
    return Object.values(m);
  }
  function build(S) {
    const gs = list(S.games), series = seriesOf(gs), out = new Set(series.map(s => s.lost).filter(Boolean));
    const doneRounds = SERIES.map((n, i) => series.filter(s => s.r === i + 1 && s.won).length >= n);
    const champ = (series.find(s => s.r === 4 && s.won) || {}).won || null, live = gs.filter(g => g.state === 'in');
    const ids = {}; S.pool.forEach(p => { ids[N.norm(p.name)] = p.id; });
    S.picks.forEach(p => p.lines.forEach(l => { if (l.id) ids[N.norm(l.player)] = l.id; }));
    const byOwner = {}; S.config.order.forEach(o => { byOwner[o] = []; });
    N.resolve(S.field, S.picks).forEach(r => {
      const p = { name: r.player || r.maybe.join(' / '), team: r.team, id: r.player ? String(ids[N.norm(r.player)] || '') : '', pts: 0, gp: 0, rounds: [0, 0, 0, 0], live: null, out: !!r.team && out.has(r.team), open: !r.player };
      if (p.id) gs.forEach(g => {
        if (!(p.id in g.pts)) return;
        const v = g.pts[p.id]; p.pts += v; p.gp++; p.rounds[g.r - 1] += v; if (g.state === 'in') p.live = v;
      });
      if (byOwner[r.owner]) byOwner[r.owner].push(p);
    });
    const rows = Object.entries(byOwner).map(([owner, players]) => ({ owner, players, total: sum(players.map(p => p.pts)), left: players.filter(p => !p.out).length,
      rounds: [0, 1, 2, 3].map(i => sum(players.map(p => p.rounds[i]))), live: players.some(p => p.live !== null) }));
    rows.sort((a, b) => b.total - a.total || b.left - a.left);
    rows.forEach(r => { r.place = 1 + rows.filter(x => x.total > r.total).length; });
    const started = gs.some(g => g.state !== 'pre');
    const round = gs.filter(g => g.state !== 'pre').reduce((m, g) => Math.max(m, g.r), 0);
    return { games: gs, series, out, rows, live, started, round, doneRounds, champ, done: !!champ && !live.length, money: N.payouts(S.config, rows) };
  }
  const sum = a => a.reduce((t, x) => t + x, 0);

  // Running totals after each day: [{ day, totals: { owner: points } }]
  function race(S, Z) {
    const mine = {}; Z.rows.forEach(r => r.players.forEach(p => { if (p.id) mine[p.id] = r.owner; }));
    const tot = {}; Z.rows.forEach(r => { tot[r.owner] = 0; });
    const days = [...new Set(Z.games.filter(g => g.state !== 'pre').map(g => g.day))].sort();
    return days.map(day => {
      Z.games.filter(g => g.day === day).forEach(g => Object.entries(g.pts).forEach(([id, v]) => { if (mine[id]) tot[mine[id]] += v; }));
      return { day, totals: Object.assign({}, tot) };
    });
  }
  const names = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const leaders = Z => Z.rows.filter(r => r.place === 1).map(r => r.owner);

  // The line Home shows for this bet, from setup to the final.
  function summary(S, slug) {
    const c = S.config, base = { season: slug, title: 'NBA Playoff Points', href: 'nba-playoffs.html', joined: c.entrants.flatMap(e => e.members) };
    const stakes = {}; c.entrants.forEach(e => e.members.forEach(m => { stakes[m] = Math.round(c.buyIn / e.members.length * 100) / 100; }));
    if (c.status === 'setup') return Object.assign(base, { status: 'soon', line: 'Draft not started yet' });
    const oc = D.onClock(S), t = D.slotTurn(S), who = (oc && oc.owner) || t, e = who && D.entrantOf(S, who);
    if (c.status !== 'complete') return Object.assign(base, { status: 'open', stakes, clock: e ? (e.members.length === 1 ? e.members[0] : e.name) : null, clockFor: e ? e.members : [],
      line: oc ? `Draft live · pick ${oc.index + 1} of ${D.sequence(S).length}` : t ? 'Choosing draft spots' : 'Draft order is set' });
    const Z = build(S);
    if (!Z.started) return Object.assign(base, { status: 'live', stakes, line: 'Draft done · waiting for the playoffs' });
    return Object.assign(base, { status: Z.done ? 'final' : 'live', stakes, live: Z.live.length > 0, unit: 'points',
      line: Z.done ? names(leaders(Z)) + (leaders(Z).length > 1 ? ' split the pot' : ' wins') : ROUNDS[Z.round - 1],
      ready: settled(S, Z),   // the Commissioner page asks to finish it
      rows: Z.rows.map(r => Object.assign({ name: r.owner, members: (D.entrantOf(S, r.owner) || { members: [r.owner] }).members, rank: r.place, value: r.total.toLocaleString('en-US') + ' pts' },
        Z.done ? { net: Z.money.teams[r.owner] } : { note: r.left + ' still playing' })) });   // net: All-time picks the season up from here
  }

  // ESPN's corrections are in once the last game's day is closed; then the season can be finished.
  const settled = (S, Z) => Z.done && Z.games.length > 0 && !!S.days[Z.games[Z.games.length - 1].day];
  // What a finished season leaves in the history (nba_playoffs/history/<year>).
  function record(S, at) {
    const Z = build(S), top = leaders(Z);
    return { year: S.config.year, buyIn: S.config.buyIn, pot: Z.money.pot, winners: top, people: Z.money.people, finishedAt: at,
      owners: S.config.order.map((o, i) => { const r = Z.rows.find(x => x.owner === o), e = D.entrantOf(S, o); return { name: o, members: e ? e.members : [o], pick: i + 1, score: r.total, players: r.players.map(p => ({ name: p.name, team: p.team, pts: p.pts })) }; }) };
  }

  // Where a team stands in the latest series it has started: { w, l, opp, r, over: 'won' | 'lost' | null }.
  function standing(Z, team) {
    const s = Z.series.filter(x => x.teams.includes(team)).sort((a, b) => b.r - a.r)[0]; if (!s) return null;
    const opp = s.teams.find(t => t !== team);
    return { w: s.wins[team], l: s.wins[opp], opp, r: s.r, over: s.won === team ? 'won' : s.lost === team ? 'lost' : null };
  }
  // What the latest day of games did to each team: points, ground gained on the leader (for the leader,
  // on second place), and places moved up. Null until there are two days to compare.
  function trend(S, Z) {
    const d = race(S, Z); if (d.length < 2) return null;
    const was = d[d.length - 2].totals, is = d[d.length - 1].totals, best = (t, not) => Math.max(...Object.keys(t).filter(o => o !== not).map(o => t[o]));
    const place = (t, o) => 1 + Object.values(t).filter(v => v > t[o]).length, by = {};
    Object.keys(is).forEach(o => { by[o] = { pts: is[o] - was[o], up: place(was, o) - place(is, o), gained: Object.keys(is).length < 2 ? 0 : (is[o] - best(is, o)) - (was[o] - best(was, o)) };
      if (place(is, o) > 1) by[o].gained = (best(was) - was[o]) - (best(is) - is[o]); });
    return { day: d[d.length - 1].day, by };
  }

  // ── Practice: play out a round with made-up games ──
  function simRound(S, rnd) {
    const Z = build(S), r = Z.doneRounds.indexOf(false) + 1; if (!r) return {};
    const seeds = Object.assign({}, S.seeds), games = {};
    ['east', 'west'].forEach(k => { const f = S.field[k]; if (f) { seeds[f.g78] = Object.assign({}, seeds[f.g78], { seed: 7 }); seeds[f.g8] = Object.assign({}, seeds[f.g8], { seed: 8 }); } });
    const inIt = Object.keys(seeds).filter(t => (S.field.teams.includes(t) || ['east', 'west'].some(k => S.field[k] && [S.field[k].g78, S.field[k].g8].includes(t))) && !Z.out.has(t));
    // 1-8 plays 4-5, 2-7 plays 3-6
    const SLOT = { 1: 0, 8: 0, 4: 1, 5: 1, 3: 2, 6: 2, 2: 3, 7: 3 }, groups = {};
    inIt.forEach(t => { const x = seeds[t], k = r === 4 ? 'F' : x.conf + (SLOT[x.seed] >> (r - 1)); (groups[k] = groups[k] || []).push(t); });
    const last = Z.games.length ? Z.games[Z.games.length - 1].at : Date.UTC(S.config.year, 3, 16, 23);
    Object.values(groups).forEach((g, si) => {
      const [hi, lo] = g.sort((a, b) => seeds[a].seed - seeds[b].seed), w = { [hi]: 0, [lo]: 0 };
      for (let n = 0; w[hi] < 4 && w[lo] < 4; n++) {
        const at = last + (1 + si % 2 + n * 2) * 864e5, pts = {}, sc = {};
        const day = new Date(at).toISOString().slice(0, 10).replace(/-/g, '');
        [hi, lo].forEach(t => { sc[t] = 0; S.pool.filter(p => p.team === t && !/^out/i.test(p.inj || '')).slice(0, 9).forEach(p => { const v = Math.max(0, Math.round(p.ppg * (.55 + rnd() * .9))); pts[p.id] = v; sc[t] += v; }); });
        sc[hi] += Math.round((seeds[lo].seed - seeds[hi].seed) * 1.5); if (sc[hi] === sc[lo]) sc[hi]++;
        w[sc[hi] > sc[lo] ? hi : lo]++;
        games['p' + r + '_' + si + '_' + n] = { r, day, at, state: 'post', detail: 'Final', a: { t: lo, s: sc[lo] }, h: { t: hi, s: sc[hi] }, pts };
      }
    });
    return games;
  }

  const API = { ROUNDS, SHORT, roundOf, parseEvent, parseBox, seriesOf, build, race, names, leaders, summary, settled, record, standing, trend, simRound };
  if (node) module.exports = API; else root.NBAS = API;
})(typeof window !== 'undefined' ? window : globalThis);

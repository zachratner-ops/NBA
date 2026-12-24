/* NBA Playoff Points — running the draft: whose turn, the clock, saved lists, automatic picks, ESPN data.
   Shared by the page (window.NBAD) and the server (require), so both always agree. No database code here.

   A draft (Firebase nba_playoffs/drafts/<slug>):
     config   { year, entrants, order, rounds, buyIn, clockMinutes, quiet: {from, to} | null, status,
                slotOrder, slots, startedAt, clockFrom, paused }
              status: setup → slots (choosing draft spots) → ready → drafting → complete
     field    { teams, east: {seeds, g78, g910, g8}, west }     seeds { TEAM: {conf, seed} }
     pool     [{ id, name, team, ppg, gp, pos, inj }]           picks [{ owner, lines, at, auto }]
     lists    { owner: { items: [{ lines }], auto } }           zones { owner: 'America/New_York' } */
(function (root) {
  'use strict';
  const N = typeof module !== 'undefined' && module.exports ? require('./nba-playoffs-rules.js') : root.NBAP;
  const HOME_ZONE = 'America/New_York', MIN = 60000;
  const DEFAULTS = { status: 'setup', rounds: 8, buyIn: 50, clockMinutes: 60, quiet: { from: 22, to: 8 } };

  const arr = v => !v ? [] : Array.isArray(v) ? v.filter(Boolean) : Object.keys(v).sort((a, b) => a - b).map(k => v[k]).filter(Boolean);
  const key = s => String(s).replace(/[.#$/[\]]/g, '_');           // names used as database keys
  // The playoffs a date belongs to: from July on, next spring's.
  const seasonYear = now => { const d = new Date(now); return d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0); };

  // Fill in whatever the database left out (it drops empty lists and nulls).
  function read(d) {
    d = d || {};
    const c = Object.assign({}, DEFAULTS, d.config);
    if (d.config && d.config.quiet === false) c.quiet = null;
    c.entrants = arr(c.entrants).map(e => ({ name: e.name, members: arr(e.members).length ? arr(e.members) : [e.name] }));
    c.order = arr(c.order); c.slotOrder = arr(c.slotOrder); c.slots = c.slots || {};
    if (!c.order.length) c.order = c.entrants.map(e => e.name);
    const conf = x => x && x.seeds ? Object.assign({}, x, { seeds: arr(x.seeds) }) : undefined;
    const f = d.field || {}, lists = {};
    Object.entries(d.lists || {}).forEach(([k, l]) => { lists[k] = { auto: !!l.auto, items: arr(l.items).map(cleanPick) }; });
    return { config: c, field: { teams: arr(f.teams), east: conf(f.east), west: conf(f.west) }, seeds: d.seeds || {},
      pool: arr(d.pool), picks: arr(d.picks).map(p => Object.assign({}, p, cleanPick(p))), lists, zones: d.zones || {}, poolAt: d.poolAt || 0,
      games: (d.scores && d.scores.games) || {}, days: (d.scores && d.scores.days) || {} };
  }
  // Only what a pick needs, and nothing the database would refuse (undefined).
  function cleanPick(p) {
    return { lines: arr(p.lines).map(l => { const o = { player: l.player, team: l.team }; if (l.id) o.id = String(l.id); if (l.seed) o.seed = l.seed; return o; }) };
  }

  const entrantOf = (S, person) => S.config.entrants.find(e => e.name === person || e.members.includes(person)) || null;
  const sequence = S => N.snake(S.config.order, S.config.rounds);
  function onClock(S) {
    if (S.config.status !== 'drafting') return null;
    const seq = sequence(S), i = S.picks.length;
    return i < seq.length ? Object.assign({ index: i }, seq[i]) : null;
  }
  // Who chooses their draft spot next.
  const slotTurn = S => S.config.status === 'slots' ? S.config.slotOrder.find(n => !S.config.slots[key(n)]) || null : null;
  // Take a spot; the last person gets what's left. Returns the changed config, or throws a readable error.
  function takeSlot(S, name, slot) {
    const c = S.config, n = c.slotOrder.length;
    if (slotTurn(S) !== name) throw new Error('It isn’t ' + name + '’s turn.');
    if (Object.values(c.slots).includes(slot) || slot < 1 || slot > n) throw new Error('Spot ' + slot + ' is taken.');
    const slots = Object.assign({}, c.slots, { [key(name)]: slot });
    const left = c.slotOrder.filter(x => !slots[key(x)]);
    if (left.length === 1) slots[key(left[0])] = c.slotOrder.map((_, i) => i + 1).find(s => !Object.values(slots).includes(s));
    const done = left.length <= 1, byName = {};
    c.slotOrder.forEach(x => { byName[x] = slots[key(x)]; });
    return done ? { slots, order: N.orderFromSlots(c.slotOrder, byName), status: 'ready' } : { slots };
  }

  // ── Clock ──────────────────────────────────────────────────────
  // The clock stops overnight where the person picking is, so nobody is timed out asleep.
  const fmts = {};
  function localMinutes(ts, tz) {
    let f = fmts[tz];
    if (!f) { try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }); } catch (e) { return localMinutes(ts, HOME_ZONE); } fmts[tz] = f; }
    const p = {}; f.formatToParts(new Date(ts)).forEach(x => { p[x.type] = +x.value; });
    return p.hour * 60 + p.minute + (Math.floor(ts / 1000) % 60) / 60;
  }
  // Minutes until quiet hours end (0 = not quiet now).
  function quietLeft(ts, tz, q) {
    if (!q || q.from === q.to) return 0;
    const m = localMinutes(ts, tz), from = q.from * 60, to = q.to * 60;
    const inside = from < to ? m >= from && m < to : m >= from || m < to;
    return inside ? (to - m + 1440) % 1440 : 0;
  }
  function deadline(start, minutes, tz, q) {
    let t = start, left = minutes;
    for (let i = 0; i < 60 && left > 1e-9; i++) {
      const ql = quietLeft(t, tz, q);
      if (ql) { t += ql * MIN; continue; }
      const run = q && q.from !== q.to ? Math.min(left, (q.from * 60 - localMinutes(t, tz) + 1440) % 1440 || 1440) : left;
      t += run * MIN; left -= run;
    }
    return Math.round(t);
  }
  const zoneOf = (S, owner) => S.zones[key(owner)] || HOME_ZONE;
  // The clock for the current pick: { start, deadline, quiet, paused, tz } or null.
  function clock(S, now) {
    const oc = onClock(S); if (!oc) return null;
    const c = S.config, last = S.picks[S.picks.length - 1], tz = zoneOf(S, oc.owner);
    const start = Math.max(c.startedAt || 0, c.clockFrom || 0, (last && last.at) || 0);
    return { start, tz, paused: !!c.paused, quiet: quietLeft(now, tz, c.quiet) > 0, deadline: deadline(start, c.clockMinutes, tz, c.quiet) };
  }

  // ── Picking ────────────────────────────────────────────────────
  // Add a pick to the picks list as it stands. expected = the pick number the person was looking at.
  function addPick(S, expected, pick) {
    const oc = onClock(S);
    if (!oc || oc.index !== expected) return { error: 'Someone just picked. Take another look and try again.' };
    if (pick.owner !== oc.owner) return { error: 'It’s ' + oc.owner + '’s pick.' };
    const p = cleanPick(pick), r = N.checkPick(S.field, S.picks, { owner: pick.owner, lines: p.lines });
    if (!r.ok) return { error: r.errors[0] };
    const made = { owner: pick.owner, lines: p.lines.filter(l => !r.unused.includes(l)), at: pick.at };
    if (pick.auto) made.auto = pick.auto;
    return { picks: S.picks.concat(made), made };
  }
  // The first thing on their saved list that's still allowed.
  function fromList(S, owner) {
    const l = S.lists[key(owner)];
    const hit = l && l.items.find(x => N.checkPick(S.field, S.picks, { owner, lines: x.lines }).ok);
    return hit ? { owner, lines: hit.lines, auto: 'list' } : null;
  }
  // When time runs out: their list, else the best scorer who's in the playoffs and not ruled out.
  function autoPick(S, owner) {
    const l = fromList(S, owner); if (l) return l;
    const sorted = S.pool.filter(p => S.field.teams.includes(p.team)).sort((a, b) => (/^out/i.test(a.inj || '') - /^out/i.test(b.inj || '')) || b.ppg - a.ppg);
    for (const p of sorted) {
      const lines = [{ player: p.name, team: p.team, id: p.id }];
      if (N.checkPick(S.field, S.picks, { owner, lines }).ok) return { owner, lines, auto: 'best' };
    }
    return null;
  }
  // "Tyrese Maxey" or "Tyrese Maxey (7) / Paolo Banchero (8)"
  const label = p => arr(p.lines).map(l => l.player + (l.seed ? ' (if ' + l.seed + ')' : '')).join(' / ');

  // ── ESPN ───────────────────────────────────────────────────────
  const FIX = { NY: 'NYK', SA: 'SAS', GS: 'GSW', NO: 'NOP', UTAH: 'UTA', WSH: 'WAS' };
  const abbr = t => FIX[t] || t;
  const espnAbbr = t => (Object.keys(FIX).find(k => FIX[k] === t) || t).toLowerCase();
  const URLS = {
    standings: y => 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings?season=' + y,
    stats: y => 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&limit=600&sort=offensive.avgPoints%3Adesc&seasontype=2&season=' + y,
    injuries: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries',
    game: id => 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=' + id,
    day: d => 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=' + d,
  };
  function fieldFromStandings(json) {
    const field = { teams: [] }, seeds = {};
    json.children.forEach(ch => {
      const conf = /^e/i.test(ch.abbreviation || ch.name) ? 'East' : 'West';
      const rows = ch.standings.entries.map(e => ({ team: abbr(e.team.abbreviation), seed: (e.stats.find(s => s.name === 'playoffSeed') || {}).value }))
        .filter(r => r.seed >= 1 && r.seed <= 10).sort((a, b) => a.seed - b.seed);
      if (rows.length !== 10) throw new Error('ESPN has ' + rows.length + ' seeds for the ' + conf + ', not 10.');
      rows.forEach(r => { seeds[r.team] = { conf, seed: r.seed }; });
      field.teams.push(...rows.slice(0, 6).map(r => r.team));
      field[conf.toLowerCase()] = { seeds: rows.slice(6).map(r => r.team) };
    });
    return { field, seeds };
  }
  function poolFromStats(stats, injuries, seeds) {
    const inj = {};
    ((injuries && injuries.injuries) || []).forEach(t => (t.injuries || []).forEach(i => { if (i.athlete && i.status) inj[N.norm(i.athlete.displayName)] = i.status; }));
    const names = {}; (stats.categories || []).forEach(c => { names[c.name] = c.names || []; });
    const val = (a, cat, n) => { const c = a.categories.find(x => x.name === cat), i = names[cat].indexOf(n); return c && i >= 0 ? Number(c.values[i]) || 0 : 0; };
    return stats.athletes.map(a => {
      const p = { id: String(a.athlete.id), name: a.athlete.displayName, team: abbr(a.athlete.teamShortName), pos: (a.athlete.position || {}).abbreviation || '',
        ppg: Math.round(val(a, 'offensive', 'avgPoints') * 10) / 10, gp: Math.round(val(a, 'general', 'gamesPlayed')) };
      const i = inj[N.norm(p.name)]; if (i) p.inj = i;
      return p;
    }).filter(p => seeds[p.team] && p.gp > 0).sort((a, b) => b.ppg - a.ppg);
  }
  // Fill in play-in winners from ESPN's games. Returns a new field, or null if nothing changed.
  function applyPlayIn(field, events) {
    const out = JSON.parse(JSON.stringify(field)); let changed = false;
    const wins = events.filter(e => e.season && e.season.type === 5 && e.status && e.status.type && e.status.type.completed)
      .sort((a, b) => a.date < b.date ? -1 : 1).map(e => e.competitions[0].competitors).map(cs => ({ teams: cs.map(c => abbr(c.team.abbreviation)), winner: abbr((cs.find(c => c.winner) || { team: {} }).team.abbreviation) }));
    for (const k of ['east', 'west']) {
      const c = out[k]; if (!c || !c.seeds) continue;
      const is = (g, x, y) => g.teams.includes(x) && g.teams.includes(y), [a, b, d, e] = c.seeds;
      const put = (f, g) => { if (g && g.winner && c[f] !== g.winner) { c[f] = g.winner; changed = true; } };
      put('g78', wins.find(g => is(g, a, b))); put('g910', wins.find(g => is(g, d, e)));
      if (c.g78 && c.g910) put('g8', wins.find(g => is(g, c.g78 === a ? b : a, c.g910)));
    }
    return changed ? out : null;
  }

  const API = { DEFAULTS, HOME_ZONE, arr, key, seasonYear, read, cleanPick, entrantOf, sequence, onClock, slotTurn, takeSlot, quietLeft, deadline,
    zoneOf, clock, addPick, fromList, autoPick, label, abbr, espnAbbr, URLS, fieldFromStandings, poolFromStats, applyPlayIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NBAD = API;
})(typeof window !== 'undefined' ? window : globalThis);

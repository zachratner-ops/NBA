/* NBA Playoff Points — the rules, with no page or database code.
   Browser: window.NBAP. Node: require('./nba-playoffs-rules.js'). Tests: node --test

   Snake draft, 8 players each, at most one per NBA team, total playoff points (play-in games don't count).

   Play-in picks. A pick is a list of lines: { player, team, seed }, best first. seed is 7, 8 or null (either).
   The pick becomes the first line that comes true. Before the play-in ends there are only a few ways a
   conference can finish, so every pick is worked out in each of them, in draft order. In any one finish a
   player has one owner and an owner has one player per team. So a player claimed "as the 8" is still open
   "as the 7", and backups a pick never needs stay open to everyone. */
(function (root) {
  'use strict';

  const DEFAULTS = { rounds: 8, buyIn: 50, clockMinutes: 60 };

  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
  const idOf = line => norm(line.player);

  // ── Season ─────────────────────────────────────────────────────
  // entrants: [{ name, members: [..] }]; a solo entrant is its own only member.
  function makeSeason(input) {
    const s = Object.assign({}, DEFAULTS, input);
    s.entrants = (input.entrants || []).map(e => typeof e === 'string' ? { name: e, members: [e] }
      : { name: e.name, members: e.members && e.members.length ? e.members.slice() : [e.name] });
    s.order = (input.order || s.entrants.map(e => e.name)).slice();
    const errors = [], names = s.entrants.map(e => e.name);
    if (!Number.isInteger(s.year)) errors.push('Pick a year.');
    if (names.length < 2) errors.push('Add at least two teams.');
    if (names.some(n => !n)) errors.push('Every team needs a name.');
    if (new Set(names.map(norm)).size !== names.length) errors.push('Two teams have the same name.');
    const people = s.entrants.flatMap(e => e.members).map(norm);
    if (new Set(people).size !== people.length) errors.push('Someone is on two teams.');
    if (s.order.length !== names.length || names.some(n => !s.order.includes(n))) errors.push('The draft order must list every team once.');
    if (!Number.isInteger(s.rounds) || s.rounds < 1 || s.rounds > 16) errors.push('Rounds must be from 1 to 16.');
    if (!(s.buyIn >= 0)) errors.push('The buy-in can’t be negative.');
    if (!(s.clockMinutes > 0)) errors.push('The clock must be more than 0 minutes.');
    return { season: s, errors };
  }

  // People choose their draft slot in a random order. choices: { name: slot } → draft order.
  function orderFromSlots(names, choices) {
    const out = Array(names.length).fill(null);
    for (const n of names) {
      const slot = choices[n];
      if (!Number.isInteger(slot) || slot < 1 || slot > names.length) throw new Error(n + ' needs a slot.');
      if (out[slot - 1]) throw new Error('Slot ' + slot + ' is taken.');
      out[slot - 1] = n;
    }
    return out;
  }

  function snake(order, rounds) {
    const seq = [];
    for (let r = 0; r < rounds; r++)
      (r % 2 ? order.slice().reverse() : order).forEach(owner => seq.push({ round: r + 1, pick: seq.length + 1, owner }));
    return seq;
  }

  // ── Play-in ────────────────────────────────────────────────────
  // One conference: { seeds: [7th, 8th, 9th, 10th], g78, g910, g8 }; each g is the winner once known.
  function finishes(conf) {
    if (!conf || !conf.seeds) return [{}];
    const [a, b, c, d] = conf.seeds, out = [];
    for (const seven of conf.g78 ? [conf.g78] : [a, b]) {
      const loser = seven === a ? b : a;
      for (const from910 of conf.g910 ? [conf.g910] : [c, d])
        for (const eight of conf.g8 ? [conf.g8] : [loser, from910])
          if ((eight === loser || eight === from910) && !out.some(o => o[7] === seven && o[8] === eight))
            out.push({ 7: seven, 8: eight });
    }
    return out;
  }

  // field: { teams: [locked-in teams], east, west }
  const confOf = (field, team) => ['east', 'west'].find(k => field[k] && field[k].seeds && field[k].seeds.includes(team)) || null;
  function worlds(field) {
    const out = [];
    for (const east of finishes(field.east)) for (const west of finishes(field.west)) out.push({ east, west });
    return out;
  }
  function seedIn(field, world, team) {
    if ((field.teams || []).includes(team)) return 'in';
    const k = confOf(field, team);
    return !k ? null : world[k][7] === team ? 7 : world[k][8] === team ? 8 : null;
  }
  function lineTrue(field, world, line) {
    const s = seedIn(field, world, line.team);
    return s === 'in' || (s !== null && (!line.seed || line.seed === s));
  }

  // Who owns whom if the play-in finishes this way. Returns, per pick, the line it becomes (or null).
  function settle(field, world, picks) {
    const taken = new Set(), teams = {};
    return picks.map(p => {
      const mine = teams[p.owner] || (teams[p.owner] = new Set());
      const i = p.lines.findIndex(l => lineTrue(field, world, l) && !taken.has(idOf(l)) && !mine.has(l.team));
      if (i < 0) return null;
      taken.add(idOf(p.lines[i])); mine.add(p.lines[i].team);
      return p.lines[i];
    });
  }

  const describe = (field, world, conf) => world[conf][7] + ' 7, ' + world[conf][8] + ' 8';

  // Check a new pick against the picks before it. preview says who you'd get in each finish.
  function checkPick(field, picks, pick) {
    const lines = pick.lines || [], errors = [];
    const fail = e => ({ ok: false, errors: [].concat(e), preview: [], unused: [], missing: [] });
    if (!lines.length) return fail('Pick a player.');
    const confs = new Set();
    for (const l of lines) {
      const k = confOf(field, l.team);
      if (!k && !(field.teams || []).includes(l.team)) return fail(l.player + '’s team isn’t in the playoffs.');
      if (l.seed && !k) return fail(l.player + '’s team is already in, so there’s no seed to choose.');
      confs.add(k || 'in');
    }
    if (lines.length > 1 && (confs.size > 1 || confs.has('in'))) return fail('A play-in list has to stay in one conference’s play-in.');
    const all = worlds(field), conf = confs.has('in') ? null : [...confs][0];
    const used = new Set(), preview = new Map(); let missing = [];
    for (const w of all) {
      const got = settle(field, w, picks.concat(pick))[picks.length];
      if (got) used.add(got);
      const key = conf ? describe(field, w, conf) : '';
      if (got) { if (!preview.has(key)) preview.set(key, got); } else { missing.push(key); }
    }
    missing = [...new Set(missing)];
    if (missing.length) {
      if (!conf) {
        const l = lines[0], w = all[0];
        const own = settle(field, w, picks).some((x, i) => x && picks[i].owner === pick.owner && x.team === l.team);
        errors.push(own ? 'You already have a player from ' + l.team + '.' : l.player + ' is taken.');
      } else errors.push('You’d have nobody if it finishes ' + missing.join(' or ') + '.');
    }
    return { ok: !errors.length, errors, preview: [...preview].map(([when, l]) => ({ when, player: l.player, team: l.team })),
      unused: errors.length ? [] : lines.filter(l => !used.has(l)), missing: conf ? missing : [] };
  }

  // Is a player open, and for which seeds? → { open, seeds } (seeds: [7, 8], or null for a locked-in team).
  // openness works the finishes out once, for checking a whole player pool.
  function openness(field, picks) {
    const runs = worlds(field).map(w => ({ w, taken: new Set(settle(field, w, picks).filter(Boolean).map(idOf)) }));
    return line => {
      const seeds = new Set(); let open = false;
      for (const r of runs) {
        const s = seedIn(field, r.w, line.team);
        if (s === null || r.taken.has(idOf(line))) continue;
        open = true; if (s !== 'in') seeds.add(s);
      }
      return { open, seeds: seeds.size ? [...seeds].sort() : null };
    };
  }
  const availability = (field, picks, line) => openness(field, picks)(line);

  // What each pick is right now. player is null until every remaining finish agrees.
  function resolve(field, picks) {
    const runs = worlds(field).map(w => settle(field, w, picks));
    return picks.map((p, i) => {
      const got = [...new Map(runs.map(r => [r[i] ? idOf(r[i]) : '', r[i]])).values()];
      return { owner: p.owner, player: got.length === 1 && got[0] ? got[0].player : null,
        team: got.length === 1 && got[0] ? got[0].team : null, maybe: got.filter(Boolean).map(l => l.player) };
    });
  }

  // ── Scoring and money ──────────────────────────────────────────
  // rosters: { owner: [player names] }, points: { player name: total } → best first; ties share a place.
  function standings(rosters, points) {
    const pts = {}; Object.entries(points).forEach(([n, v]) => { pts[norm(n)] = Number(v) || 0; });
    const rows = Object.entries(rosters).map(([owner, ps]) => ({ owner,
      players: ps.map(n => ({ name: n, pts: pts[norm(n)] || 0, found: norm(n) in pts })),
      total: ps.reduce((t, n) => t + (pts[norm(n)] || 0), 0) }));
    rows.sort((a, b) => b.total - a.total);
    rows.forEach(r => { r.place = 1 + rows.filter(x => x.total > r.total).length; });
    return rows;
  }

  // Winner takes all; a tie for first splits the pot. A shared team splits its result evenly.
  function payouts(season, rows) {
    const pot = season.buyIn * season.entrants.length, first = rows.filter(r => r.place === 1).map(r => r.owner);
    const teams = {}, people = {};
    season.entrants.forEach(e => {
      teams[e.name] = (first.includes(e.name) ? pot / first.length : 0) - season.buyIn;
      e.members.forEach(m => { people[m] = teams[e.name] / e.members.length; });
    });
    return { pot, winners: first, teams, people };
  }

  const API = { DEFAULTS, norm, makeSeason, orderFromSlots, snake, finishes, worlds, settle, confOf, checkPick,
    openness, availability, resolve, standings, payouts };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.NBAP = API;
})(typeof window !== 'undefined' ? window : globalThis);

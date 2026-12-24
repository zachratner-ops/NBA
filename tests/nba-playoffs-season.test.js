const test = require('node:test'), assert = require('node:assert');
const D = require('../nba-playoffs-draft.js'), Z = require('../nba-playoffs-season.js'), makeServer = require('../nba-draft-server.js');
const T0 = Date.parse('2027-04-17T16:00:00Z'), DAY = 864e5;
const day = i => new Date(T0 + i * DAY).toISOString().slice(0, 10).replace(/-/g, '');
const base = () => ({ config: { year: 2027, status: 'complete', buyIn: 50, entrants: [{ name: 'Zach' }, { name: 'Max' }, { name: 'Throuple', members: ['Mike', 'Adam'] }], order: ['Zach', 'Max', 'Throuple'], rounds: 1, startedAt: T0 },
  field: { teams: ['OKC', 'BOS', 'DEN', 'NYK'] }, pool: [],
  picks: [['Zach', 'SGA', 'OKC', '1'], ['Max', 'Tatum', 'BOS', '2'], ['Throuple', 'Jokic', 'DEN', '3']].map(([owner, player, team, id]) => ({ owner, lines: [{ player, team, id }], at: 1 })) });
const g = (r, i, a, as, h, hs, pts, state) => ({ r, day: day(i), at: T0 + i * DAY, state: state || 'post', a: { t: a, s: as }, h: { t: h, s: hs }, pts });

test('rounds are read from ESPN’s labels', () => assert.deepEqual(['East 1st Round - Game 1', 'West Semifinals - Game 6', 'East Finals - Game 7', 'NBA Finals - Game 2', 'East Play-In'].map(Z.roundOf), [1, 2, 3, 4, 0]));
test('points by round, who is out, places and money', () => {
  const S = D.read(base()); S.games = {};
  for (let i = 0; i < 4; i++) S.games['x' + i] = g(1, i, 'BOS', 90, 'OKC', 100, { 1: 30, 2: 20 });
  S.games.y = g(2, 9, 'DEN', 90, 'OKC', 80, { 1: 10, 3: 41 }, 'in');
  const z = Z.build(S), by = Object.fromEntries(z.rows.map(r => [r.owner, r]));
  assert.deepEqual([by.Zach.total, by.Zach.rounds, by.Zach.players[0].live, by.Zach.players[0].gp], [130, [120, 10, 0, 0], 10, 5]);
  assert.deepEqual([by.Max.left, by.Max.place, by.Throuple.left], [0, 2, 1]);
  assert.deepEqual(z.money.teams, { Zach: 100, Max: -50, Throuple: -50 });
  assert.deepEqual(Z.race(S, z).at(-1).totals, { Zach: 130, Max: 80, Throuple: 41 });
  assert.equal(z.done, false);
});
test('practice: four made-up rounds give one champion and full brackets', () => {
  const teams = [...'ABCDEFGHIJKLMNOP'].map(x => x + x + x), S = D.read(base()); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  S.field = { teams }; S.seeds = {}; teams.forEach((t, i) => { S.seeds[t] = { conf: i < 8 ? 'East' : 'West', seed: i % 8 + 1 }; });
  S.pool = teams.flatMap(t => [25, 18, 12].map((ppg, i) => ({ id: t + i, name: t + i, team: t, ppg }))); S.picks = [{ owner: 'Zach', lines: [{ player: 'AAA0', team: 'AAA', id: 'AAA0' }] }];
  for (let r = 1; r <= 4; r++) { Object.assign(S.games, Z.simRound(S, rnd)); const z = Z.build(S); assert.equal(z.series.filter(s => s.r === r).length, [8, 4, 2, 1][r - 1]); assert.equal(z.doneRounds[r - 1], true); }
  const z = Z.build(S); assert.ok(z.champ && z.done); assert.equal(z.out.size, 15); assert.deepEqual(Z.simRound(S, rnd), {});
});

// ── Server: games appear, go live, finish, get corrected ──
const ev = (id, i, state, as, hs, head, name) => ({ id, date: new Date(T0 + i * DAY).toISOString(), season: { type: 3 }, status: { type: { state, name: name || '', shortDetail: state } }, competitions: [{ notes: [{ headline: head || 'East 1st Round - Game 1' }], competitors: [{ homeAway: 'home', team: { abbreviation: 'OKC' }, score: String(hs) }, { homeAway: 'away', team: { abbreviation: 'BOS' }, score: String(as) }] }] });
const box = p => ({ boxscore: { players: [{ statistics: [{ names: ['MIN', 'PTS'], athletes: Object.entries(p).map(([id, v]) => ({ athlete: { id }, stats: v == null ? [] : ['30', String(v)] })) }] }] } });
test('server: saves live points, fixes late corrections, closes the day, tells Home and Activity', async () => {
  const db = { 2027: base() }, subs = [], feed = [], dash = []; let t = T0, days = {}, boxes = {}, asked = [];
  const cl = v => v === undefined ? null : JSON.parse(JSON.stringify(v)), get = p => p.split('/').reduce((o, k) => o == null ? undefined : o[k], db);
  const put = (p, v) => { const ks = p.split('/'), l = ks.pop(); let o = db; ks.forEach(k => { o = o[k] = o[k] || {}; }); o[l] = cl(v); subs.forEach(s => s.fn({ val: () => cl(get(s.p)) })); };
  const ref = p => ({ on: (e, fn) => { subs.push({ p, fn }); fn({ val: () => cl(get(p)) }); }, set: async v => put(p, v), transaction: async fn => { const v = fn(cl(get(p))); if (v === undefined) return { committed: false }; put(p, v); return { committed: true }; } });
  const srv = makeServer({ ref, now: () => t, log: m => { throw new Error(m); }, sendPush: async () => {}, feedOnce: async (id, x) => { feed.push(x.t); }, setDash: async (id, s) => { dash.push([id, s]); },
    getJSON: async u => { asked.push(u); const d = u.match(/dates=(\d+)/); return d ? { events: days[d[1]] || [] } : boxes[u.match(/event=(\w+)/)[1]]; } });
  const at = async x => { t = x; asked = []; await srv.minute(); await new Promise(r => setTimeout(r, 5)); }, G = () => db[2027].scores.games.a;
  days[day(0)] = [ev('a', 0, 'in', 40, 44), ev('b', 0, 'post', 0, 0, null, 'STATUS_POSTPONED')]; boxes.a = box({ 1: 12, 2: 9, 8: null });
  await at(T0); assert.deepEqual([G().state, G().pts, db[2027].scores.games.b], ['in', { 1: 12, 2: 9 }, undefined]);
  assert.deepEqual([dash.at(-1)[1].status, dash.at(-1)[1].rows[0]], ['live', { name: 'Zach', members: ['Zach'], rank: 1, value: '12 pts', note: '1 still playing' }]);
  days[day(0)][0] = ev('a', 0, 'post', 90, 100); boxes.a = box({});                    // final, box score not up yet
  await at(T0 + 60000); assert.deepEqual([G().state, G().pts], ['in', { 1: 12, 2: 9 }]);
  boxes.a = box({ 1: 31, 2: 20 }); await at(T0 + 120000); assert.deepEqual([G().state, G().pts[1]], ['post', 31]);
  await at(T0 + 180000); assert.equal(asked.length, 0);                                 // nothing on: checks every 10 minutes
  boxes.a = box({ 1: 33, 2: 20 }); await at(T0 + 2 * DAY); assert.equal(G().pts[1], 33); assert.equal(db[2027].scores.days[day(0)], 1);
  await at(T0 + 2 * DAY + 11 * 60000); assert.ok(!asked.some(u => u.includes(day(0)) || u.includes('event=')));
  // the Finals end
  for (let i = 3; i < 7; i++) { days[day(i)] = [ev('f' + i, i, 'post', 80, 99, 'NBA Finals - Game ' + (i - 2))]; boxes['f' + i] = box({ 1: 25, 2: 10 }); }
  await at(T0 + 7 * DAY);
  assert.deepEqual(feed.filter(x => /wins/.test(x)), ['Zach wins NBA Playoff Points']); assert.equal(dash.at(-1)[1].status, 'final');
});

test('2026 file: the real draft and games give the final scores', () => {
  const S = D.read(require('../nba-playoffs-2026.json')), z = Z.build(S);
  assert.deepEqual(z.rows.map(r => [r.owner, r.total]), [['Zach', 2364], ['Max', 1767], ['Jared', 1659], ['Andrew', 1649], ['Throuple', 1331]]);
  assert.equal(z.champ, 'NYK'); assert.equal(S.picks.length, 40); assert.equal(z.games.length, 85);
  S.picks.forEach((p, i) => assert.equal(p.owner, D.sequence(S)[i].owner));
});
test('finishing: only once corrections are in; a tie and a shared team split the money', () => {
  const S = D.read(base()); S.games = {};
  for (let i = 0; i < 4; i++) S.games['f' + i] = g(4, i, 'BOS', 90, 'OKC', 100, { 1: 10, 3: 10, 2: 1 });
  assert.equal(Z.settled(S, Z.build(S)), false); S.days[day(3)] = 1; assert.equal(Z.settled(S, Z.build(S)), true);
  const r = Z.record(S, 5); assert.deepEqual(r.winners.slice().sort(), ['Throuple', 'Zach']);
  assert.deepEqual(r.people, { Zach: 25, Max: -50, Mike: 12.5, Adam: 12.5 });
  assert.deepEqual(r.owners.map(o => [o.name, o.pick, o.score]), [['Zach', 1, 40], ['Max', 2, 4], ['Throuple', 3, 40]]);
});

test('series: up, down, out and through; and what the last day changed', () => {
  const S = D.read(base()); S.games = {};
  for (let i = 0; i < 3; i++) S.games['f' + i] = g(1, i, 'BOS', 90, 'OKC', 100, i < 2 ? { 1: 10, 3: 5 } : { 1: 2, 3: 30 });
  let z = Z.build(S);
  assert.deepEqual(Z.standing(z, 'OKC'), { w: 3, l: 0, opp: 'BOS', r: 1, over: null });
  assert.deepEqual([Z.standing(z, 'BOS').l, Z.standing(z, 'LAL')], [3, null]);
  const t = Z.trend(S, z); assert.equal(t.day, day(2));
  const is = Object.fromEntries(z.rows.map(r => [r.owner, r])); Object.keys(t.by).forEach(o => assert.ok(t.by[o].pts <= is[o].total));
  assert.equal(t.by.Throuple.pts, 30); assert.equal(t.by.Throuple.up, 1); assert.equal(t.by.Zach.up, -1);
  assert.equal(t.by.Throuple.gained, 28); assert.equal(t.by.Zach.gained, -18);
  S.games.f3 = g(1, 3, 'BOS', 90, 'OKC', 100, {}); z = Z.build(S);
  assert.deepEqual([Z.standing(z, 'OKC').over, Z.standing(z, 'BOS').over], ['won', 'lost']);
});

test('rosters stay in the order they were drafted', () => {
  const S = D.read(require('../nba-playoffs-2026.json')), z = Z.build(S);
  assert.deepEqual(z.rows.find(r => r.owner === 'Max').players.map(p => p.name)[0], 'Shai Gilgeous-Alexander');
  S.config.order.forEach(o => { const picks = S.picks.filter(p => p.owner === o), got = z.rows.find(r => r.owner === o).players;
    assert.equal(got.length, 8); picks.forEach((p, i) => assert.ok(p.lines.some(l => l.player === got[i].name), o + ' round ' + (i + 1))); });
});

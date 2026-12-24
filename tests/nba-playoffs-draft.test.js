const test = require('node:test'), assert = require('node:assert');
const N = require('../nba-playoffs-rules.js'), D = require('../nba-playoffs-draft.js'), makeServer = require('../nba-draft-server.js');
const H = 3600000, M = 60000, Q = { from: 22, to: 8 }, NY = 'America/New_York', SYD = 'Australia/Sydney';
const at = s => Date.parse(s);
const L = (player, team, seed) => { const o = { player, team }; if (seed) o.seed = seed; return o; };

test('clock: runs straight through the day', () =>
  assert.equal(D.deadline(at('2027-04-13T18:00:00Z'), 60, NY, Q), at('2027-04-13T19:00:00Z')));
test('clock: stops at 10pm and carries on at 8am', () => {   // 9:40pm ET: 20 min tonight, 40 min tomorrow
  assert.equal(D.deadline(at('2027-04-14T01:40:00Z'), 60, NY, Q), at('2027-04-14T12:40:00Z'));
  assert.equal(D.deadline(at('2027-04-14T05:00:00Z'), 60, NY, Q), at('2027-04-14T13:00:00Z'));   // up at 1am → 9am
});
test('clock: follows the person, so someone in Sydney isn’t timed out asleep', () => {
  const start = at('2027-04-13T15:00:00Z');                   // 11am in New York, 1am in Sydney
  assert.equal(D.deadline(start, 60, NY, Q), start + H);
  assert.equal(D.deadline(start, 60, SYD, Q), at('2027-04-13T23:00:00Z'));      // 9am in Sydney
});
test('clock: no quiet hours, long clocks, and a bad time zone', () => {
  const s = at('2027-04-14T03:00:00Z');
  assert.equal(D.deadline(s, 2, NY, null), s + 2 * M);
  assert.equal(D.deadline(at('2027-04-13T12:00:00Z'), 24 * 60, NY, Q), at('2027-04-14T22:00:00Z'));   // 14h, sleep, 10h
  assert.equal(D.deadline(s, 60, 'Not/AZone', Q), D.deadline(s, 60, NY, Q));
});
test('season year rolls over in July', () => {
  assert.equal(D.seasonYear(new Date(2026, 11, 24)), 2027); assert.equal(D.seasonYear(new Date(2027, 5, 20)), 2027); assert.equal(D.seasonYear(new Date(2027, 6, 1)), 2028);
});

const base = () => ({
  config: { year: 2027, status: 'drafting', entrants: [{ name: 'Zach' }, { name: 'Max' }, { name: 'Throuple', members: ['Mike', 'Adam'] }], order: ['Zach', 'Max', 'Throuple'], rounds: 2, clockMinutes: 60, startedAt: at('2027-04-13T15:00:00Z') },
  field: { teams: ['OKC', 'BOS', 'DEN'], east: { seeds: ['PHI', 'ORL', 'CHA', 'MIA'] } },
  pool: [{ id: 9, name: 'Tyrese Maxey', team: 'PHI', ppg: 40 }, { id: 1, name: 'Hurt Star', team: 'BOS', ppg: 35, inj: 'Out' }, { id: 2, name: 'SGA', team: 'OKC', ppg: 32 }, { id: 3, name: 'Jokic', team: 'DEN', ppg: 28 }, { id: 4, name: 'White', team: 'BOS', ppg: 18 }, { id: 5, name: 'Chet', team: 'OKC', ppg: 17 }, { id: 6, name: 'Murray', team: 'DEN', ppg: 16 }],
});
test('automatic pick: the list first, skipping what isn’t allowed, else the best healthy scorer', () => {
  const S = D.read(base());
  assert.equal(D.autoPick(S, 'Zach').lines[0].player, 'SGA');
  S.lists.Zach = { items: [{ lines: [L('Tyrese Maxey', 'PHI')] }, { lines: [L('Jokic', 'DEN')] }] };   // Maxey alone could miss out
  assert.deepEqual([D.autoPick(S, 'Zach').lines[0].player, D.autoPick(S, 'Zach').auto], ['Jokic', 'list']);
});
test('picks: turn, number and rules are all checked', () => {
  const S = D.read(base()), good = { owner: 'Zach', lines: [L('SGA', 'OKC')], at: 5 };
  assert.match(D.addPick(S, 0, Object.assign({}, good, { owner: 'Max' })).error, /Zach/);
  S.picks = D.addPick(S, 0, good).picks;
  assert.match(D.addPick(S, 0, good).error, /just picked/);
  assert.match(D.addPick(S, 1, { owner: 'Max', lines: [L('SGA', 'OKC')] }).error, /taken/);
});
test('draft spots: chosen in turn, last one filled in', () => {
  let S = D.read({ config: { entrants: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], status: 'slots', slotOrder: ['B', 'C', 'A'] } });
  assert.equal(D.slotTurn(S), 'B'); assert.throws(() => D.takeSlot(S, 'A', 1));
  Object.assign(S.config, D.takeSlot(S, 'B', 3)); assert.throws(() => D.takeSlot(S, 'C', 3));
  Object.assign(S.config, D.takeSlot(S, 'C', 1));
  assert.deepEqual([S.config.status, S.config.order], ['ready', ['C', 'A', 'B']]);
});
const ev = (home, hs, away, as, date) => ({ date, season: { type: 5 }, status: { type: { completed: true } }, competitions: [{ competitors: [{ team: { abbreviation: home }, winner: hs > as }, { team: { abbreviation: away }, winner: as > hs }] }] });
test('play-in results read from ESPN (the real 2026 games)', () => {
  const f = { teams: [], east: { seeds: ['PHI', 'ORL', 'CHA', 'MIA'] }, west: { seeds: ['PHX', 'POR', 'LAC', 'GSW'] } };
  const g = [ev('CHA', 127, 'MIA', 126, '1'), ev('PHX', 110, 'POR', 114, '2'), ev('PHI', 109, 'ORL', 97, '3'), ev('LAC', 121, 'GS', 126, '4'), ev('ORL', 121, 'CHA', 90, '5'), ev('PHX', 111, 'GS', 96, '6')];
  const half = D.applyPlayIn(f, g.slice(0, 2)); assert.equal(half.east.g910, 'CHA'); assert.equal(half.east.g8, undefined);
  const done = D.applyPlayIn(f, g);
  assert.deepEqual([N.finishes(done.east), N.finishes(done.west)], [[{ 7: 'PHI', 8: 'ORL' }], [{ 7: 'POR', 8: 'PHX' }]]);
  assert.equal(D.applyPlayIn(done, g), null);
});

// ── Server, against a small stand-in for the database ──
function world(data, slug) {
  const db = JSON.parse(JSON.stringify({ [slug]: data })), subs = [], pushes = [], feed = []; let t = 0;
  const get = p => p.split('/').reduce((o, k) => o == null ? undefined : o[k], db);
  const put = (p, v) => { const ks = p.split('/'), last = ks.pop(); let o = db; ks.forEach(k => { o = o[k] = o[k] || {}; }); o[last] = JSON.parse(JSON.stringify(v)); };
  const fire = () => subs.forEach(s => s.fn({ val: () => { const v = get(s.p); return v === undefined ? null : JSON.parse(JSON.stringify(v)); } }));
  const ref = p => ({ on: (e, fn) => { subs.push({ p, fn }); fire(); }, set: async v => { put(p, v); fire(); },
    transaction: async fn => { const cur = get(p), v = fn(cur === undefined ? null : JSON.parse(JSON.stringify(cur))); if (v === undefined) return { committed: false }; put(p, v); fire(); return { committed: true }; } });
  const srv = makeServer({ ref, now: () => t, log: () => {}, sendPush: async (o, m) => { pushes.push([o.names.join('+'), m.title, m.body]); }, feedOnce: async (id, i) => { if (!feed.some(f => f[0] === id)) feed.push([id, i.t]); }, getJSON: async () => ({ events: [] }) });
  return { db, pushes, feed, put, fire, at: async x => { t = x; await srv.minute(); await new Promise(r => setTimeout(r, 15)); } };
}
test('server: up, 15-minute warning, then an automatic pick; each sent once', async () => {
  const w = world(base(), '2027'), s = base().config.startedAt;
  await w.at(s + M); await w.at(s + 2 * M); await w.at(s + 46 * M); await w.at(s + 47 * M);
  assert.deepEqual(w.pushes.map(p => p[1]), ['⛹️ You’re on the clock', '⏳ 14 minutes left']);
  await w.at(s + 61 * M);
  assert.equal(w.db['2027'].picks.length, 1); assert.equal(w.db['2027'].picks[0].auto, 'best');
  assert.match(w.pushes[2][2], /best scorer/); assert.equal(w.pushes[3][0], 'Max');
  assert.ok(w.feed.some(f => f[1] === 'Zach took SGA'));
});
test('server: “pick for me” goes straight away; a shared team is told together; the draft fills up legally', async () => {
  const d = base(); d.lists = { Zach: { auto: true, items: [{ lines: [L('Jokic', 'DEN')] }] }, Max: { auto: true, items: [{ lines: [L('Jokic', 'DEN')] }, { lines: [L('SGA', 'OKC')] }] } };
  const w = world(d, '2027'), s = d.config.startedAt; await w.at(s + M);
  assert.deepEqual(w.db['2027'].picks.map(p => p.lines[0].player), ['Jokic', 'SGA']);
  assert.equal(w.pushes.at(-1)[0], 'Mike+Adam');
  for (let i = 1; i < 12; i++) await w.at(s + i * 24 * H);
  const picks = w.db['2027'].picks; assert.equal(picks.length, 6); assert.equal(w.db['2027'].config.status, 'complete');
  assert.equal(new Set(picks.map(p => p.lines[0].player)).size, 6);
});
test('server: nobody is woken up, and a paused draft waits', async () => {
  const d = base(); d.config.startedAt = at('2027-04-14T04:00:00Z');         // midnight in New York
  const w = world(d, '2027'); await w.at(d.config.startedAt + M); assert.equal(w.pushes.length, 0);
  await w.at(at('2027-04-14T12:01:00Z')); assert.equal(w.pushes.length, 1);
  w.db['2027'].config.paused = true; w.fire(); await w.at(at('2027-04-15T20:00:00Z')); assert.ok(!w.db['2027'].picks);
});
test('server: a rehearsal says Test and stays out of Activity', async () => {
  const w = world(base(), 'test'); await w.at(base().config.startedAt + 61 * M);
  assert.ok(w.pushes.every(p => p[1].startsWith('Test · '))); assert.equal(w.feed.length, 0); assert.equal(w.db.test.picks.length, 1);
});

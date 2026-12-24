const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const N = require('../nba-playoffs-rules.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const L = (player, team, seed) => ({ player, team, seed: seed || null });
const P = (owner, ...lines) => ({ owner, lines });
const names = r => r.map(x => x.player);

// ── 2026, replayed pick by pick ──
const LOCKED = ['OKC','SAS','DEN','LAL','HOU','MIN','DET','BOS','NYK','CLE','TOR','ATL','POR'];
// When the seed picks were made, Charlotte had beaten Miami; Philadelphia–Orlando was still to play.
const field = () => ({ teams: LOCKED, east: { seeds: ['PHI','ORL','CHA','MIA'], g910: 'CHA' } });
const DRAFT = [
  ['Max','Shai Gilgeous-Alexander','OKC'],['Throuple','Jaylen Brown','BOS'],['Andrew','Jayson Tatum','BOS'],['Jared','Donovan Mitchell','CLE'],['Zach','Victor Wembanyama','SAS'],
  ['Zach','Jalen Brunson','NYK'],['Jared','Nikola Jokic','DEN'],['Andrew','Cade Cunningham','DET'],['Throuple','Jamal Murray','DEN'],['Max',"De'Aaron Fox",'SAS'],
  ['Max','Karl-Anthony Towns','NYK'],['Throuple','Jalen Duren','DET'],['Andrew','Jalen Williams','OKC'],['Jared','Kevin Durant','HOU'],['Zach','Chet Holmgren','OKC'],
  ['Zach','Anthony Edwards','MIN'],['Jared','Stephon Castle','SAS'],['Andrew','Aaron Gordon','DEN'],['Throuple','OG Anunoby','NYK'],['Max','Derrick White','BOS'],
  ['Max','James Harden','CLE'],['Throuple','Brandon Ingram','TOR'],['Andrew','Evan Mobley','CLE'],['Jared','Payton Pritchard','BOS'],['Zach','Amen Thompson','HOU'],
  ['Zach','Tobias Harris','DET'],['Jared','Jalen Johnson','ATL'],['Andrew','Alperen Sengun','HOU'],['Throuple','Devin Vassell','SAS'],['Max','Cameron Johnson','DEN'],
  ['Max','Jabari Smith Jr.','HOU'],['Throuple','Ajay Mitchell','OKC'],['Andrew','Mikal Bridges','NYK'],
  ['Jared', [L('Tyrese Maxey','PHI',8), L('LaMelo Ball','CHA',8), L('Paolo Banchero','ORL',8)]],
  ['Zach', [L('Tyrese Maxey','PHI',7), L('Franz Wagner','ORL',8), L('Paolo Banchero','ORL',7)]],
  ['Zach','LeBron James','LAL'],['Jared','Julius Randle','MIN'],['Andrew','Dylan Harper','SAS'],['Throuple','Luka Doncic','LAL'],['Max','Deni Avdija','POR'],
].map(([o, a, t]) => Array.isArray(a) ? P(o, ...a) : P(o, L(a, t)));

test('2026: every pick was in snake order and legal', () => {
  const seq = N.snake(['Max','Throuple','Andrew','Jared','Zach'], 8);
  DRAFT.forEach((p, i) => {
    assert.equal(p.owner, seq[i].owner, 'pick ' + (i + 1));
    const r = N.checkPick(field(), DRAFT.slice(0, i), p);
    assert.ok(r.ok, 'pick ' + (i + 1) + ' ' + r.errors);
  });
});

test('2026: the rulings made during the draft', () => {
  const f = field(), after = DRAFT.slice(0, 34);           // Jared has just taken the East 8 seed
  assert.deepEqual(N.availability(f, after, L('Tyrese Maxey','PHI')), { open: true, seeds: [7] });
  assert.deepEqual(N.availability(f, after, L('Paolo Banchero','ORL')), { open: true, seeds: [7] });
  assert.equal(N.availability(f, after, L('LaMelo Ball','CHA')).open, false);
  const z = N.checkPick(f, after, DRAFT[34]);
  assert.deepEqual(z.unused.map(l => l.player), ['Franz Wagner']);   // "redundant"
  const later = DRAFT.slice(0, 35);
  assert.equal(N.availability(f, later, L('Tyrese Maxey','PHI')).open, false);
  assert.equal(N.availability(f, later, L('Paolo Banchero','ORL')).open, false);
  assert.deepEqual(N.availability(f, later, L('Franz Wagner','ORL')), { open: true, seeds: [7, 8] });
  // The other kind of pick explained in the chat: Maxey, then LaMelo, any seed. LaMelo and Paolo stay open.
  const any = [P('Jared', L('Tyrese Maxey','PHI'), L('LaMelo Ball','CHA'), L('Paolo Banchero','ORL'))];
  assert.equal(N.availability(f, any, L('LaMelo Ball','CHA')).open, true);
  assert.equal(N.availability(f, any, L('Paolo Banchero','ORL')).open, true);
});

test('2026: final rosters match the site', () => {
  const f = field(); f.east.g78 = 'PHI'; f.east.g8 = 'ORL';
  const got = {}; N.resolve(f, DRAFT).forEach(r => (got[r.owner] = got[r.owner] || []).push(r.player));
  const src = read('nba-playoffs-2026.html'), a = src.indexOf('var OWNERS = [');
  const body = src.slice(a, src.indexOf('\n];', a) + 3);
  const want = {}; const re = /name:\s*(?:'([^']+)'|"([^"]+)")(,\s*team)?/g; let m, cur;
  while ((m = re.exec(body))) { const n = m[1] || m[2]; if (m[3]) want[cur].push(n); else want[cur = n] = []; }
  assert.equal(Object.keys(want).length, 5);
  for (const o in want) assert.deepEqual(got[o].slice().sort(), want[o].slice().sort(), o);
});

// ── Play-in rules ──
const open = () => ({ teams: ['BOS'], east: { seeds: ['PHI','ORL','CHA','MIA'] }, west: { seeds: ['PHX','LAC','GSW','MEM'] } });
test('six finishes before any play-in game, two for the last one, one at the end', () => {
  const s = ['PHI','ORL','CHA','MIA'];
  assert.equal(N.finishes({ seeds: s }).length, 6);
  assert.equal(N.finishes({ seeds: s, g910: 'CHA' }).length, 4);
  assert.equal(N.finishes({ seeds: s, g910: 'CHA', g78: 'PHI' }).length, 2);
  assert.deepEqual(N.finishes({ seeds: s, g910: 'CHA', g78: 'PHI', g8: 'CHA' }), [{ 7: 'PHI', 8: 'CHA' }]);
});
test('a list must cover every finish, and seeds are respected', () => {
  const r = N.checkPick(open(), [], P('A', L('Tyrese Maxey','PHI',7), L('Paolo Banchero','ORL',8)));
  assert.equal(r.ok, false); assert.match(r.errors[0], /nobody if it finishes/);
  assert.equal(N.checkPick(open(), [], P('A', L('Tyrese Maxey','PHI'))).ok, false);
  const full = P('A', L('Tyrese Maxey','PHI',7), L('Paolo Banchero','ORL',8), L('Tyrese Maxey','PHI'), L('Paolo Banchero','ORL'));
  assert.equal(N.checkPick(open(), [], full).ok, true);
});
test('the earlier pick keeps the player and the later one moves down its list', () => {
  const a = P('A', L('Tyrese Maxey','PHI'), L('Paolo Banchero','ORL'));
  const b = P('B', L('Paolo Banchero','ORL'));
  assert.equal(N.checkPick(open(), [a], b).ok, false);
  const b2 = P('B', L('Paolo Banchero','ORL'), L('Franz Wagner','ORL'), L('Joel Embiid','PHI'));
  assert.equal(N.checkPick(open(), [a], b2).ok, true);
  const f = open(); f.east = { seeds: f.east.seeds, g78: 'ORL', g910: 'MIA', g8: 'MIA' };
  assert.deepEqual(names(N.resolve(f, [a, b2])), ['Paolo Banchero', 'Franz Wagner']);
});
test('locked-in teams: no repeats, one per team, no mixing', () => {
  const t = [P('A', L('Jaylen Brown','BOS'))];
  assert.match(N.checkPick(open(), t, P('B', L('jaylen brown','BOS'))).errors[0], /is taken/);
  assert.match(N.checkPick(open(), t, P('A', L('Jayson Tatum','BOS'))).errors[0], /already have/);
  assert.equal(N.checkPick(open(), [], P('A', L('Jaylen Brown','BOS',7))).ok, false);
  assert.equal(N.checkPick(open(), [], P('A', L('Tyrese Maxey','PHI'), L('Jayson Tatum','BOS'))).ok, false);
  assert.equal(N.checkPick(open(), [], P('A', L('Zach LaVine','SAC'))).ok, false);
});
test('random drafts: one owner per player, one per team, nobody empty-handed, results never change a settled pick', () => {
  let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return Math.floor(seed / 2147483647 * n); };
  let accepted = 0;
  for (let g = 0; g < 150; g++) {
    const f = open(), picks = [];
    for (let k = 0; k < 40; k++) {
      const bos = rnd(6) === 0, teams = bos ? ['BOS'] : f[rnd(2) ? 'east' : 'west'].seeds;
      const line = (t, seed) => L(t + ' ' + rnd(4), t, seed);
      // a few seed-specific wishes, then (usually) someone from every team
      const lines = bos ? [line('BOS')] : Array.from({ length: rnd(4) }, () => line(teams[rnd(4)], [null, 7, 8][rnd(3)]))
        .concat(teams.filter(() => rnd(12)).map(t => line(t)));
      const p = P('ABCD'[rnd(4)], ...lines);
      if (N.checkPick(f, picks, p).ok) { picks.push(p); accepted++; }
    }
    for (const w of N.worlds(f)) {
      const got = N.settle(f, w, picks); assert.ok(got.every(Boolean));
      assert.equal(new Set(got.map(l => l.player)).size, got.length);
      assert.equal(new Set(got.map((l, i) => picks[i].owner + l.team)).size, got.length);
    }
    const before = N.resolve(f, picks); f.east.g78 = 'ORL'; f.east.g910 = 'CHA'; const after = N.resolve(f, picks);
    before.forEach((b, i) => { if (b.player) assert.equal(after[i].player, b.player); });
  }
  assert.ok(accepted > 900, 'accepted ' + accepted);
});

// ── Past seasons, season setup and money ──
test('2018–2026: totals and winners match the history page', () => {
  const src = read('nba-history.html'), a = src.indexOf('let SEASONS = ['), ctx = {};
  vm.runInNewContext(src.slice(a, src.indexOf('\n];', a) + 3).replace('let SEASONS', 'SEASONS'), ctx);
  const past = ctx.SEASONS.filter(s => !s.live); assert.equal(past.length, 9);
  for (const s of past) {
    const rosters = {}, pts = {};
    for (const o in s.owners) { rosters[o] = s.owners[o].players.map(p => p.name); s.owners[o].players.forEach(p => { pts[p.name] = p.pts; }); }
    const rows = N.standings(rosters, pts);
    rows.forEach(r => assert.equal(r.total, s.owners[r.owner].score, s.year + ' ' + r.owner));
    assert.deepEqual(rows.filter(r => r.place === 1).map(r => r.owner), [s.winner], String(s.year));
  }
});
test('season setup catches mistakes; slots become the order', () => {
  const ok = N.makeSeason({ year: 2027, entrants: ['Zach', 'Max', { name: 'Throuple', members: ['Mike', 'Adam', 'Mark'] }] });
  assert.deepEqual(ok.errors, []); assert.equal(ok.season.buyIn, 50); assert.equal(ok.season.rounds, 8);
  assert.ok(N.makeSeason({ year: 2027, entrants: ['Zach', { name: 'Duo', members: ['Zach', 'Max'] }] }).errors.length);
  assert.ok(N.makeSeason({ year: 2027, entrants: ['Zach', 'Max'], order: ['Zach'] }).errors.length);
  assert.deepEqual(N.orderFromSlots(['A', 'B', 'C'], { A: 3, B: 1, C: 2 }), ['B', 'C', 'A']);
  assert.throws(() => N.orderFromSlots(['A', 'B'], { A: 1, B: 1 }));
});
test('ties split the pot; shared teams split their share', () => {
  const { season } = N.makeSeason({ year: 2027, entrants: ['Zach', 'Max', 'Andrew', { name: 'Throuple', members: ['Mike', 'Adam'] }] });
  const rows = N.standings({ Zach: ['a'], Max: ['b'], Andrew: ['c'], Throuple: ['d'] }, { a: 10, b: 5, c: 3, d: 10 });
  assert.deepEqual(rows.map(r => r.place), [1, 1, 3, 4]);
  const p = N.payouts(season, rows);
  assert.deepEqual(p.teams, { Zach: 50, Max: -50, Andrew: -50, Throuple: 50 }); assert.equal(p.people.Mike, 25);
  assert.equal(Object.values(p.people).reduce((x, y) => x + y, 0), 0);
});

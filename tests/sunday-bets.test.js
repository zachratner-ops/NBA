'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const win = {}; new Function('window', read('bbqc-core.js'))(win); const B = win.BBQC;
// The server works out the same exposure for its GroupMe post, in its own code.
const srv = read('server.js'), a = srv.indexOf('function bbqcMatchups(w)'), b = srv.indexOf('const bbqcGradedIds', a);
const matchups = new Function('bbqcDecodePick', 'BBQC_BASE', 'BBQC_LINE_IDS', srv.slice(a, b) + ';return bbqcMatchups')(e => e, 10, ['l1', 'l2', 'l3', 'l4', 'l5']);
const board = o => Object.assign({ status: 'locked', house: 'Marc', lines: { l1: {}, l2: {}, l3: {}, l4: {}, l5: {} }, picks: {
  Zach: { sides: { l1: 'a', l2: 'a', l3: 'a' }, press: 'l1' }, Max: { sides: { l1: 'b' }, press: 'l1' }, Ben: { sides: { l1: 'b', l2: 'a', l4: 'b' } } } }, o);

test('at risk: presses double, the Backstop covers a one-sided bet, graded bets drop off', () => {
  assert.deepEqual(B.atRisk(board()), { Ben: 40, Max: 40, Zach: 80, Marc: 40 });
  assert.deepEqual(B.atRisk(board({ lines: { l1: { result: 'a' }, l2: {}, l3: {}, l4: {}, l5: {} } })), { Ben: 20, Max: 0, Zach: 20, Marc: 40 });
  assert.deepEqual(B.atRisk(board({ status: 'open' })), {});
});
test('at risk agrees with the server on 300 random boards', () => {
  let n = 7; const rnd = k => (n = (n * 48271) % 2147483647) % k;
  for (let i = 0; i < 300; i++) {
    const picks = {}; B.MEMBERS.filter(m => m !== 'Marc' && rnd(3)).forEach(m => { const sides = {}; B.LINE_IDS.filter(() => rnd(2)).forEach(l => { sides[l] = 'ab'[rnd(2)]; }); const k = Object.keys(sides); if (k.length) picks[m] = { sides, press: rnd(2) ? k[0] : null }; });
    const w = board({ picks, house: rnd(4) ? 'Marc' : null }), got = B.atRisk(w), want = matchups(w).exp;
    Object.keys(got).forEach(m => assert.equal(got[m], want[m] || 0));
  }
});
test('Home summary: locked boards carry stakes, open ones give nothing away', () => {
  assert.equal(B.summary({ w: board() }).stakes.Zach, 80); assert.ok(B.summary({ w: board() }).joined.includes('Marc'));
  assert.deepEqual(B.summary({ w: board({ status: 'open' }) }).stakes, {});
});

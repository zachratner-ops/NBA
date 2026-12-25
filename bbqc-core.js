/* BBQC Sunday Bets money math, shared by sunday-bets.html and the home
   dashboard (index.html) so both always agree on who's up and by how much.
   Classic script: defines window.BBQC. */
(function () {
const MEMBERS = ['Adam','Andrew','Ben','Jared','Marc','Mark','Matt','Max','Mike','Zach'];
const BASE = 10, SWEEP = 20;
// Seasons. site_config/bbqcSeasons = { current: '<key>', seasons: { <key>: { label, status:
// 'active'|'closed', closedAt, final: {name: net} } } }. Boards live at
// bbqc/<key>/weeks. The first season was keyed '2026' before seasons had
// names; the group calls it the 2027 season, so that's its label.
const SEASON = '2026';                        // fallback current season key
const LABELS = { '2026': '2027' };
const currentSeason = meta => (meta && meta.current) || SEASON;
const seasonInfo = (key, meta) => (meta && meta.seasons && meta.seasons[key]) || {};
const seasonLabel = (key, meta) => seasonInfo(key, meta).label || LABELS[key] || key;
const isClosed = (key, meta) => seasonInfo(key, meta).status === 'closed';
function seasonList(meta) {
  const keys = new Set([SEASON, currentSeason(meta), ...Object.keys((meta && meta.seasons) || {})]);
  return [...keys].sort((a, b) => (+seasonLabel(b, meta) || 0) - (+seasonLabel(a, meta) || 0));
}
const LINE_IDS = ['l1','l2','l3','l4','l5'];
const OBF_KEY = 'bbqc-seal-v1';
function deobf(b64, salt) {
  try {
    const s = atob(b64), k = salt + OBF_KEY;
    let out = '';
    for (let i = 0; i < s.length; i++) out += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length));
    return JSON.parse(out);
  } catch { return null; }
}
// Decode every sealed entry for scoring/reveal (legacy plain entries pass through)
function decodedPicks(w) {
  const out = {};
  Object.entries(w.picks || {}).forEach(([n, e]) => {
    if (!e) return;
    if (e.sides) { out[n] = { sides: e.sides, press: e.press || null }; return; }
    const d = e.seal ? deobf(e.seal, e.salt || '') : null;
    if (d && d.sides) out[n] = { sides: d.sides, press: d.press || null };
  });
  return out;
}

// ── Money math ─────────────────────────────────────────────────────
// Peer-to-peer: every pair on opposite sides of a graded line owes
// $10 × 2^(presses on that line among the pair). Sweep = 5 picks, 5 wins.
// House (optional, one per slate): doesn't pick. On any bet where the whole
// field lands on one side, the house takes the other side and pairs off with
// each of them ($10 × their press). House sits out sweep entirely and its
// results are tracked separately (per[house].isHouse).
function computeWeek(w) {
  const picks = decodedPicks(w);
  const houseName = w.house || null;
  const players = MEMBERS.filter(m => m !== houseName && picks[m] && picks[m].sides && Object.keys(picks[m].sides).length);
  const per = {}; // name → {net, wins, losses, pushes, count, press, sweep}
  const pair = {}; // 'A|B' (A<B) → net for A
  const pairAdd = (a, b, amt) => { // a gains amt from b
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    pair[key] = (pair[key] || 0) + (a < b ? amt : -amt);
  };
  players.forEach(m => per[m] = { net: 0, wins: 0, losses: 0, pushes: 0, count: Object.keys(picks[m].sides).length, press: picks[m].press || null, sweep: false });
  const house = houseName ? { net: 0, wins: 0, losses: 0, bets: [] } : null; // bets: {id, side, win, amt}

  LINE_IDS.forEach(id => {
    const r = w.lines?.[id]?.result;
    if (!r) return;
    const onLine = players.filter(m => picks[m].sides[id]);
    if (r === 'push') { onLine.forEach(m => per[m].pushes++); return; }
    const winners = onLine.filter(m => picks[m].sides[id] === r);
    const losers = onLine.filter(m => picks[m].sides[id] !== r);
    winners.forEach(m => per[m].wins++);
    losers.forEach(m => per[m].losses++);
    winners.forEach(wn => losers.forEach(ls => {
      const stake = BASE * (picks[wn].press === id ? 2 : 1) * (picks[ls].press === id ? 2 : 1);
      per[wn].net += stake; per[ls].net -= stake;
      pairAdd(wn, ls, stake);
    }));

    // House backstop: only when the whole field on this bet agrees.
    if (house && onLine.length) {
      const sides = new Set(onLine.map(m => picks[m].sides[id]));
      if (sides.size === 1) {
        const fieldSide = [...sides][0];
        const fieldWon = (r === fieldSide);
        let amt = 0; // house's net on this bet
        onLine.forEach(m => {
          const stake = BASE * (picks[m].press === id ? 2 : 1);
          if (fieldWon) { per[m].net += stake; amt -= stake; pairAdd(m, houseName, stake); }
          else { per[m].net -= stake; amt += stake; pairAdd(houseName, m, stake); }
        });
        house.net += amt;
        if (fieldWon) house.losses++; else house.wins++;
        house.bets.push({ id, side: fieldSide === 'a' ? 'b' : 'a', win: !fieldWon, amt });
      }
    }
  });

  // Sweep bonus: 5 picks, 5 wins (a push already breaks wins===5). House excluded.
  const sweepers = players.filter(m => per[m].count === 5 && per[m].wins === 5);
  sweepers.forEach(s => {
    per[s].sweep = true;
    players.forEach(p => {
      if (p === s) return;
      per[s].net += SWEEP; per[p].net -= SWEEP;
      pairAdd(s, p, SWEEP);
    });
  });

  if (house) per[houseName] = { net: house.net, wins: house.wins, losses: house.losses, pushes: 0, count: 0, press: null, sweep: false, isHouse: true, houseBets: house.bets };
  return { per, pair, players, houseName, house };
}


// What each person can still lose on a locked board: $10 (doubled by presses) against everyone on
// the other side of each bet that isn't graded yet, the Backstop included. Sweeps aren't counted.
// Only for locked boards: on an open one this would give away who picked what.
function atRisk(w) {
  const out = {}; if (!w || w.status !== 'locked') return out;
  const picks = decodedPicks(w), hn = w.house || null, players = MEMBERS.filter(m => m !== hn && picks[m] && Object.keys(picks[m].sides).length);
  players.concat(hn || []).forEach(m => { out[m] = 0; });
  LINE_IDS.forEach(id => {
    if (!(w.lines && w.lines[id]) || w.lines[id].result) return;
    const on = players.filter(m => picks[m].sides[id]), x = m => picks[m].press === id ? 2 : 1;
    const A = on.filter(m => picks[m].sides[id] === 'a'), B = on.filter(m => picks[m].sides[id] === 'b');
    A.forEach(a => B.forEach(b => { const st = BASE * x(a) * x(b); out[a] += st; out[b] += st; }));
    if (hn && on.length && (!A.length || !B.length)) on.forEach(m => { out[m] += BASE * x(m); out[hn] += BASE * x(m); });
  });
  return out;
}

// Dashboard summary: season net through finalized weeks + this week's board.
function summary(weeks, opt) {
  opt = opt || {};
  const entries = Object.entries(weeks && typeof weeks === 'object' ? weeks : {}).filter(([, w]) => w && typeof w === 'object').map(([id, w]) => Object.assign({ id }, w))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created || 0) - (a.created || 0));
  const active = entries.filter(w => w.status !== 'final'), finals = entries.filter(w => w.status === 'final');
  if (!entries.length) return null;
  const tot = {};
  finals.forEach(w => { let per = {}; try { per = computeWeek(w).per; } catch (e) { console.error('BBQC week', w.id, e); } Object.entries(per).forEach(([n, r]) => tot[n] = (tot[n] || 0) + r.net); });
  const money = n => n === 0 ? '$0' : (n > 0 ? '+$' : '-$') + Math.abs(n).toLocaleString();
  const rows = Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([n, v], i) => ({ name: n, rank: i + 1, net: v, value: money(v) }));
  const open = active.find(w => w.status === 'open'), live = active.find(w => w.status === 'locked');
  const last = finals[0], stakes = {};
  active.forEach(w => Object.entries(atRisk(w)).forEach(([n, v]) => { stakes[n] = (stakes[n] || 0) + v; }));
  if (opt.closed) {
    const champ = rows[0];
    return { title: 'Sunday Bets ' + (opt.label || ''), href: 'sunday-bets.html', status: 'final',
      line: `Books closed${champ ? ' · ' + champ.name + ' won, ' + champ.value : ''}`, unit: 'season net', rows };
  }
  return { title: 'Sunday Bets', href: 'sunday-bets.html', status: open ? 'open' : live ? 'live' : 'idle',  // idle: in season, between boards
    line: open ? `${open.title || 'This week'}: board is open, picks are blind`
      : live ? `${live.title || 'This week'}: board locked, games in progress`
      : `${last && last.title ? last.title + ' is final' : finals.length + ' weeks in the books'} · next board soon`,
    joined: open ? Object.keys(open.picks || {}) : live ? Object.keys(atRisk(live)) : null, stakes, unit: 'season net', rows };
}
window.BBQC = { MEMBERS, BASE, SWEEP, SEASON, LABELS, currentSeason, seasonInfo, seasonLabel, isClosed, seasonList, LINE_IDS, OBF_KEY, deobf, decodedPicks, computeWeek, atRisk, summary };
})();

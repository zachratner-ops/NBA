/* NBA Playoff Points — the server's half. Draft: tells people when they're up, warns them before time
   runs out, and picks for them if it does (their saved list, else the best scorer left).
   Season: saves every playoff game's points as it's played, and keeps Home and Activity up to date.
   Watches this spring's draft and the shared rehearsal (?slug=test). Rehearsals never post to Activity. */
const D = require('./nba-playoffs-draft.js'), Z = require('./nba-playoffs-season.js');
const WARN = 15 * 60000;

module.exports = function ({ ref, sendPush, feedOnce, setDash, getJSON, log, now }) {
  now = now || Date.now; log = log || console.log;
  const live = {};                                        // slug → { S, busy, again, fed, checkedAt }

  async function tick(slug) {
    const L = live[slug]; if (!L || !L.S) return;
    if (L.busy) { L.again = true; return; }
    L.busy = true;
    try { do { L.again = false; await step(slug, L); } while (L.again); }
    catch (e) { log('[NBA draft] ' + slug + ': ' + e.message); }
    finally { L.busy = false; }
  }

  const real = slug => /^\d{4}$/.test(slug);
  const url = slug => 'nba-playoffs.html' + (real(slug) ? '' : '?slug=' + slug);
  const members = (S, owner) => (D.entrantOf(S, owner) || { members: [owner] }).members;
  // True the first time only, even across restarts.
  async function once(slug, k) { return (await ref(slug + '/notify/' + k).transaction(v => v ? undefined : now())).committed; }
  const push = (S, slug, owner, title, body) => Promise.resolve(sendPush({ topic: 'clock', names: members(S, owner) },
    { title: (real(slug) ? '' : 'Test · ') + title, body, url: url(slug), tag: 'nbap-clock' })).catch(() => {});

  async function step(slug, L) {
    const S = L.S, t = now();
    if (real(slug)) { await feed(slug, L); await dash(slug, L); }
    const st = D.slotTurn(S);
    if (st && !D.quietLeft(t, D.zoneOf(S, st), S.config.quiet) && await once(slug, 'slot_' + D.key(st) + '_' + (S.config.slotsAt || 0)))
      await push(S, slug, st, '⛹️ Choose your draft spot', 'NBA Playoff Points: ' + S.config.slotOrder.length + ' spots, you’re next.');
    const oc = D.onClock(S), c = D.clock(S, t);
    if (!oc) {
      if (S.config.status === 'drafting' && !S.config.paused && S.picks.length && S.picks.length >= D.sequence(S).length) await ref(slug + '/config/status').set('complete');
      return;
    }
    const k = oc.index + '_' + c.start;
    if (!c.paused) {
      const list = S.lists[D.key(oc.owner)];
      const early = list && list.auto ? D.fromList(S, oc.owner) : null;
      const pick = early || (t >= c.deadline ? D.autoPick(S, oc.owner) : null);
      if (pick) {
        let made = null;
        const r = await ref(slug + '/picks').transaction(cur => {
          const x = D.addPick(Object.assign({}, S, { picks: D.arr(cur) }), oc.index, Object.assign({ at: now() }, pick));
          if (x.error) { made = null; return; }
          made = x.made; return x.picks;
        });
        if (r.committed && made) {
          log('[NBA draft] ' + slug + ' auto pick ' + (oc.index + 1) + ': ' + oc.owner + ' ' + D.label(made));
          await push(S, slug, oc.owner, '⛹️ ' + D.label(made), early ? 'Picked from your list the moment you were up.'
            : made.auto === 'list' ? 'Your clock ran out, so we took the next name on your list.' : 'Your clock ran out and your list was empty, so you got the best scorer left.');
          return;                                         // the new pick comes back through the listener
        }
      }
    }
    if (c.quiet || c.paused) return;                      // tell them in the morning
    if (await once(slug, 'up_' + k)) {
      const last = S.picks[S.picks.length - 1];
      await push(S, slug, oc.owner, '⛹️ You’re on the clock', 'Pick ' + (oc.index + 1) + ' in NBA Playoff Points.' + (last ? ' ' + last.owner + ' took ' + D.label(last) + '.' : ''));
    } else if (S.config.clockMinutes * 60000 > 2 * WARN && c.deadline - t <= WARN && c.deadline > t && await once(slug, 'warn_' + k))
      await push(S, slug, oc.owner, '⏳ ' + Math.ceil((c.deadline - t) / 60000) + ' minutes left', 'Then your list picks for you. Pick ' + (oc.index + 1) + ' in NBA Playoff Points.');
  }

  async function feed(slug, L) {
    const S = L.S, seq = D.sequence(S), n = S.picks.length;
    if (L.fed > n) L.fed = n;                             // a pick was undone
    for (let i = Math.max(L.fed || 0, n - 3); i < n; i++) {
      const p = S.picks[i], what = D.label(p);
      if (i === 0) await feedOnce('nbap-' + slug + '-start', { kind: 'draft', icon: '⛹️', t: 'NBA Playoff Points draft is underway', s: S.config.order.length + ' teams · ' + S.config.order[0] + ' picked first', url: url(slug) });
      await feedOnce('nbap-' + slug + '-' + i + '-' + what.replace(/[^A-Za-z]/g, '').slice(0, 40), { kind: 'draft', icon: '⛹️', who: p.owner, t: p.owner + ' took ' + what,
        s: 'Pick ' + (i + 1) + ' · NBA Playoff Points' + (seq[i + 1] ? ' · ' + seq[i + 1].owner + ' is up' : ''), url: url(slug) });
      if (i + 1 === seq.length) await feedOnce('nbap-' + slug + '-done', { kind: 'draft', icon: '✅', t: 'NBA Playoff Points draft is done', s: seq.length + ' picks', url: url(slug) });
    }
    L.fed = n;
  }

  // Home's line for this bet.
  async function dash(slug, L) {
    if (!setDash) return;
    const sum = JSON.parse(JSON.stringify(Z.summary(L.S, slug))), k = JSON.stringify(sum);
    if (k !== L.dash) { await setDash('nba-playoffs-' + slug, sum); L.dash = k; }
  }

  // Points. Each day's games are saved as they're played; two days later the day is checked once more
  // for ESPN's corrections and closed. Works through any days it missed.
  const etDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: D.HOME_ZONE }).replace(/-/g, '');
  async function scores(slug) {
    const L = live[slug], S = L && L.S, t = now();
    if (!S || !S.picks.length || !['drafting', 'complete'].includes(S.config.status) || L.scoring || t < (L.scoreAt || 0)) return;
    if (!S.config.startedAt || t - S.config.startedAt > 120 * 864e5) return;
    L.scoring = true; let soon = false;
    try {
      const today = etDay(t), yesterday = etDay(t - 864e5), days = [];
      for (let x = S.config.startedAt; etDay(x) <= today; x += 864e5) days.push(etDay(x));
      if (!days.includes(today)) days.push(today);
      if (Z.build(S).done && days.every(d => d >= yesterday || S.days[d])) { L.scoreAt = t + 60 * 60000; return; }
      for (const day of days) {
        if (S.days[day]) continue;
        const closing = day < yesterday, evs = (await getJSON(D.URLS.day(day))).events || []; let open = false;
        for (const e of evs) {
          const g = Z.parseEvent(e, day), old = S.games[e.id]; if (!g) continue;
          if (g.state !== 'post') open = true;
          if (g.state === 'in' || (g.state === 'pre' && g.at - t < 12 * 60000)) soon = true;
          const pts = g.state === 'pre' ? {} : g.state === 'in' || closing || !old || old.state !== 'post' ? Z.parseBox(await getJSON(D.URLS.game(e.id))) : old.pts || {};
          // A finished game whose box score isn't up yet: keep what we have, ask again in a minute.
          if (g.state === 'post' && !Object.keys(pts).length) { soon = true; open = true; g.state = 'in'; }
          g.pts = Object.keys(pts).length ? pts : (old && old.pts) || {};
          const clean = JSON.stringify(g, (k, v) => k === 'pts' && !Object.keys(v).length ? undefined : v);
          if (!old || clean !== L.saved?.[e.id]) { await ref(slug + '/scores/games/' + e.id).set(JSON.parse(clean)); (L.saved = L.saved || {})[e.id] = clean; }
        }
        if (closing && !open) await ref(slug + '/scores/days/' + day).set(1);
      }
      L.scoreAt = t + (soon ? 45000 : 10 * 60000);
    } catch (e) { L.scoreAt = t + 2 * 60000; throw e; }
    finally { L.scoring = false; }
    if (real(slug)) await news(slug, L);
  }
  // Activity: the end of each round, and the winner.
  async function news(slug, L) {
    const S = L.S, z = Z.build(S), say = async (k, item) => { L.said = L.said || {}; if (!L.said[k]) { await feedOnce('nbap-' + slug + '-' + k, Object.assign({ kind: 'result', url: url(slug) }, item)); L.said[k] = 1; } };
    if (S.config.status !== 'complete' || !z.started) return;
    const top = Z.leaders(z), first = z.rows[0], next = z.rows.find(r => r.place > 1), by = next ? ' by ' + (first.total - next.total) : '';
    if (z.done) return say('champ', { icon: '🏆', who: top.length === 1 ? top[0] : null, t: top.length === 1 ? top[0] + ' wins NBA Playoff Points' : Z.names(top) + ' tie and split the pot', s: first.total.toLocaleString('en-US') + ' points · $' + z.money.pot + ' pot' });
    const r = z.doneRounds.lastIndexOf(true);
    if (r >= 0 && r < 3) await say('r' + (r + 1), { icon: '⛹️', t: Z.ROUNDS[r] + (r === 2 ? ' are over: ' : ' is over: ') + Z.names(top) + (top.length > 1 ? ' tied for the lead' : ' leads' + by), s: 'NBA Playoff Points' });
  }

  // Play-in results, every 5 minutes from the end of the season until all are known.
  async function playIn(slug) {
    const L = live[slug], S = L && L.S; if (!S || !['drafting', 'complete'].includes(S.config.status)) return;
    if (!['east', 'west'].some(k => S.field[k] && !S.field[k].g8)) return;
    if (L.checkedAt && now() - L.checkedAt < 5 * 60000) return;
    L.checkedAt = now();
    const events = [];
    for (let d = 0; d < 7; d++) {                         // play-in week, by Eastern date
      const day = new Date(now() - d * 864e5).toLocaleDateString('en-CA', { timeZone: D.HOME_ZONE }).replace(/-/g, '');
      events.push(...((await getJSON(D.URLS.day(day))).events || []));
    }
    const f = D.applyPlayIn(S.field, events);
    if (f) { await ref(slug + '/field').set(f); log('[NBA draft] ' + slug + ' play-in updated'); }
  }

  function watch(slug) {
    if (live[slug]) return;
    live[slug] = { S: null };
    ref(slug).on('value', snap => { const v = snap.val(); live[slug].S = v && v.config ? D.read(v) : null; tick(slug); }, e => log('[NBA draft] ' + slug + ' listen: ' + e.message));
  }
  async function minute() {
    watch(String(D.seasonYear(now()))); watch('test');
    for (const slug of Object.keys(live)) { await tick(slug); await playIn(slug).catch(e => log('[NBA draft] play-in: ' + e.message)); await scores(slug).catch(e => log('[NBA] scores: ' + e.message)); }
  }
  return { minute, watch, tick, scores, live };
};

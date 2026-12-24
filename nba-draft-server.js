/* NBA Playoff Points draft — the server's half: tells people when they're up, warns them before time
   runs out, and picks for them if it does (their saved list, else the best scorer left).
   Watches this spring's draft and the shared rehearsal (?slug=test). Rehearsals never post to Activity. */
const D = require('./nba-playoffs-draft.js');
const WARN = 15 * 60000;

module.exports = function ({ ref, sendPush, feedOnce, getJSON, log, now }) {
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
    if (real(slug)) await feed(slug, L);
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
    for (const slug of Object.keys(live)) { await tick(slug); await playIn(slug).catch(e => log('[NBA draft] play-in: ' + e.message)); }
  }
  return { minute, watch, tick, live };
};

/* Every bet the group runs is an EVENT that recurs, with SEASONS inside it.
   Names never carry a year; the season does. Home, the menu, the archive and
   each page's season picker all read from this one list.

     id       stable key
     name     what it's called everywhere (no year)
     icon     emoji
     sport    groups it in the home page archive; NFL, NBA and Golf have their own heading,
              anything else (or none) goes under Other
     kicker   the small label above the page title
     href     where the event opens by default
     pages    page files that belong to the event (for the season picker)
     cards    home card ids (site_config/cards) that mean "this event is on"
     dash     dash/ report ids that belong to it (a prefix ending in * matches many)
     ledger   the name the all-time money uses for it
     seasons  newest first: { label, href, upcoming?, live?, current? }
              (current: the only season so far and not finished yet)
              For events whose history page shows every year (NBA playoffs,
              golf), the page adds its years itself; only special seasons are here.
     oneOff   a single bet, not a series (no picker)
     open     still being decided: listed with the active bets, not the archive                          */
(function () {
  // NBA Playoff Points seasons roll over by themselves: from July 1 the page is next spring's, and the last
  // one moves into the list. 2026 was the first with its own page.
  const now = new Date(), NBA = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0), playing = now.getFullYear() === NBA && now.getMonth() >= 3;
  const nbaSeasons = [{ label: String(NBA), href: 'nba-playoffs.html', [playing ? 'live' : 'upcoming']: true }];
  for (let y = NBA - 1; y >= 2026; y--) nbaSeasons.push({ label: String(y), href: 'nba-playoffs.html?season=' + y });
  const E = [
    { id: 'sunday', sport: 'NFL', name: 'Sunday Bets', icon: '🔥', kicker: 'NFL · Every Sunday', href: 'sunday-bets.html',
      pages: ['sunday-bets.html', 'sunday-bets-archive.html'], cards: ['sunday-lines'], dash: ['sunday-bets'], ledger: 'Sunday Bets' },
      // Sunday Bets keeps its own seasons in Firebase (bbqcSeasons) and has its own season switcher.
    { id: 'nba-ous', sport: 'NBA', name: 'NBA Over/Under', icon: '🏀', kicker: 'NBA · Regular season', href: 'nba-ous.html',
      pages: ['nba-ous.html'], cards: ['nba-ous'], dash: ['nba-ous'], ledger: 'NBA Over/Under',
      seasons: [
        { label: '2026-27', href: 'nba-ous.html', live: true },
        { label: '2025-26', href: 'nba-ous.html?season=2025-26' },
        { label: '2024-25', href: 'nba-ous.html?season=2024-25' },
        { label: '2023-24', href: 'nba-ous.html?season=2023-24' },
        { label: '2022-23', href: 'nba-ous.html?season=2022-23' },
      ],
      // Final win-total scores from the spreadsheets, before this site ran the game.
      finals: {
        '2022-23': { Zach: 67, Jared: 42, Max: 31, Andrew: 23, Mark: 22, Mike: -8, Adam: -13, Ben: -19 },
        '2023-24': { Zach: 52, Ben: 35, Jared: 31, Andrew: 17, Max: 15, Mike: 8, Adam: -4 },
        '2024-25': { Marc: 70, Jared: 51, Ben: 40, Max: 36, Andrew: 14, Zach: -19, Mike: -21, Matt: -22 },
        '2025-26': { Mike: 65, Matt: 55, Jared: 35, Ben: 33, Zach: 24, Max: 12, Marc: -2, Andrew: -27, Adam: -30 },
      } },
    { id: 'nfl-playoffs', sport: 'NFL', name: 'NFL Playoff Fantasy', icon: '🏈', kicker: 'NFL · Playoffs', href: 'nfl-playoffs.html',
      pages: ['nfl-playoffs.html'], cards: ['nfl-playoffs'], dash: ['nfl-playoffs'], ledger: 'NFL Playoff Fantasy',
      seasons: [
        { label: '2026-27', href: 'nfl-playoffs.html', upcoming: true },
        { label: '2025-26', href: 'nfl-playoffs.html?archive=nflp26' },
      ] },
    { id: 'nfl-9s', sport: 'NFL', name: 'NFL Playoff 9s', icon: '💰', kicker: 'NFL · Playoffs', href: 'nfl-9s.html',
      pages: ['nfl-9s.html'], cards: ['nfl-9s'], dash: ['nfl-9s'], ledger: 'NFL Playoff 9s',
      seasons: [
        { label: '2026-27', href: 'nfl-9s.html', upcoming: true },
        { label: '2025-26', href: 'nfl-9s.html?archive=9s26' },
        { label: '2024-25', href: 'nfl-9s.html?archive=9s25' },
      ] },
    { id: 'nba-playoffs', sport: 'NBA', name: 'NBA Playoff Points', icon: '⛹️', kicker: 'NBA · Playoffs', href: 'nba-playoffs.html',
      pages: ['nba-playoffs.html', 'nba-history.html', 'nba-playoffs-2026.html'], cards: ['nba-playoff-' + NBA], dash: ['nba-playoffs*'], ledger: 'NBA Playoff Points',
      allPage: 'nba-history.html',
      seasons: nbaSeasons },
    { id: 'golf', sport: 'Golf', name: 'Golf Majors', icon: '⛳', kicker: 'Golf · The four majors', href: 'golf.html',
      pages: ['golf.html', 'golf-live.html'], cards: ['masters-27'], dash: ['golf*'], ledger: 'Golf Majors',
      allPage: 'golf.html',
      seasons: [{ label: '2027', href: 'golf.html', upcoming: true }] },
    { id: 'midterms', sport: 'Politics', name: 'Midterms', icon: '🗳️', kicker: 'Politics · Every two years', href: 'midterms.html',
      pages: ['midterms.html'], cards: ['midterms-2026'], dash: ['midterms-2026'], ledger: 'Midterms',
      seasons: [{ label: '2026', href: 'midterms.html', current: true }] },
    { id: 'world-cup', sport: 'Soccer', name: 'World Cup', icon: '⚽', kicker: 'Soccer · Every four years', href: 'wc-draft.html?slug=wc2026',
      pages: ['wc-draft.html', 'wc.html'], cards: [], dash: ['wc-*'], ledger: 'World Cup',
      seasons: [{ label: '2026', href: 'wc-draft.html?slug=wc2026' }] },
    { id: 'drinks', name: 'Drink Log', icon: '🍺', kicker: "Everyone's log", href: 'drinks.html',
      pages: ['drinks.html'], cards: ['drinks'], dash: ['drinks'], ledger: 'Drink Log' },
    { id: 'charlie', sport: 'Golf', name: 'The Charlie Woods Bet', icon: '🐯', kicker: 'One-off · 2026 to 2030', href: 'charlie.html',
      pages: ['charlie.html'], cards: [], dash: ['charlie-woods'], ledger: 'Charlie Woods Bet', oneOff: true, open: true },
    // Bets run in spreadsheets before this site. Their seasons live here as records
    // (record.html shows them): scores, and money once the stakes are known.
    //   records[season] = { unit, scores: {name: n}, detail?: {name: text}, money?: {name: $net}, note? }
    { id: 'nfl-ous', sport: 'NFL', name: 'NFL Over/Under', icon: '🏈', kicker: 'NFL · Regular season', href: 'record.html?e=nfl-ous&s=2023',
      pages: [], cards: [], dash: [], ledger: 'NFL Over/Under',
      rules: 'Pick 10 teams over or under their season win total. A right pick is worth 1 point plus 1 for every win past the line; a wrong one costs the same. $50 in, winner take all.',
      seasons: [{ label: '2023', href: 'record.html?e=nfl-ous&s=2023' }],
      records: {
        '2023': { unit: 'pts', scores: { Andrew: 11, Max: -1, Marc: -3, Matt: -5, Jared: -7, Zach: -8, Ben: -11 },
          detail: { Andrew: '7 of 10 right', Max: '5 of 10', Marc: '4 of 10', Matt: '3 of 10', Jared: '4 of 10', Zach: '5 of 10', Ben: '2 of 10' },
          money: { Andrew: 300, Max: -50, Marc: -50, Matt: -50, Jared: -50, Zach: -50, Ben: -50 } },
      } },
    { id: 'cfb', sport: 'College football', name: 'College Football Wins', icon: '🎓', kicker: 'College football · Season wins', href: 'record.html?e=cfb&s=2019',
      pages: [], cards: [], dash: [], ledger: 'College Football Wins',
      rules: 'Pick one team from each FBS conference plus two wildcards. Most total wins across your 12 teams takes the pot: $75 in for 2018, $50 for 2019.',
      seasons: [{ label: '2019', href: 'record.html?e=cfb&s=2019' }, { label: '2018', href: 'record.html?e=cfb&s=2018' }],
      records: {
        // Winner take all: $50 x 7 in 2019, $75 x 5 in 2018.
        '2019': { unit: 'wins', scores: { Andrew: 104, Jared: 90, Zach: 90, Max: 88, Ben: 86, Matt: 83, Marc: 82 },
          money: { Andrew: 300, Jared: -50, Zach: -50, Max: -50, Ben: -50, Matt: -50, Marc: -50 } },
        '2018': { unit: 'wins', scores: { Zach: 96, Marc: 95, Ben: 86, Andrew: 86, Matt: 68 },
          money: { Zach: 300, Marc: -75, Ben: -75, Andrew: -75, Matt: -75 } },
      } },
    { id: 'triceratops', sport: 'NFL', name: "Zach vs. Jared Pick'em", icon: '🦕', kicker: 'NFL · Every game against the spread', href: 'record.html?e=triceratops&s=2024-25',
      pages: [], cards: [], dash: [], ledger: "Zach vs. Jared Pick'em",
      rules: 'Jared picks every regular-season game against the spread and Zach takes the other side: $10 a game, with a $15 vig off the top.',
      seasons: [{ label: '2024-25', href: 'record.html?e=triceratops&s=2024-25' }],
      records: {
        '2024-25': { unit: 'record', scores: { Jared: 105, Zach: -105 }, detail: { Jared: '142–130 against the spread', Zach: 'Took the other side' },
          money: { Jared: 105, Zach: -105 }, note: 'Jared won: $10 × 142 wins − $10 × 130 losses − $15 = +$105.' },
      } },
    { id: 'bernie', name: 'The Bernie Bet', icon: '☠️', kicker: 'One-off · 2016 to 2026', href: 'bernie.html',
      pages: ['bernie.html'], cards: [], dash: [], ledger: 'Bernie Bet', oneOff: true },
  ];
  const page = h => String(h || '').split('#')[0].split('?')[0];
  const match = (pat, id) => pat.endsWith('*') ? id.startsWith(pat.slice(0, -1)) : pat === id;
  window.GAYI_EVENTS = E;
  window.gayiEvent = {
    all: E,
    nbaYear: NBA,
    byId: id => E.find(e => e.id === id),
    byCard: id => E.find(e => e.cards.includes(id)),
    byDash: id => E.find(e => e.dash.some(p => match(p, id))),
    byPage: href => E.find(e => e.pages.includes(page(href))),
    byLedger: n => E.find(e => e.ledger === n),
    // The event a page shows: by a season link that matches this exact address (record.html?e=...), else by its file.
    forUrl: (file, search) => E.find(e => (e.seasons || []).some(x => x.href === file + search)) || E.find(e => (e.seasons || []).some(x => x.href.split('&s=')[0] === (file + search).split('&s=')[0] && x.href.includes('record.html'))) || E.find(e => e.pages.includes(page(file))),
  };
})();

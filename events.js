/* Every bet the group runs is an EVENT that recurs, with SEASONS inside it.
   Names never carry a year; the season does. Home, the menu, the archive and
   each page's season picker all read from this one list.

     id       stable key
     name     what it's called everywhere (no year)
     icon     emoji
     kicker   the small label above the page title
     href     where the event opens by default
     pages    page files that belong to the event (for the season picker)
     cards    home card ids (site_config/cards) that mean "this event is on"
     dash     dash/ report ids that belong to it (a prefix ending in * matches many)
     ledger   the name the all-time money uses for it
     seasons  newest first: { label, href, upcoming?, live? }
              For events whose history page shows every year (NBA playoffs,
              golf), the page adds its years itself; only special seasons are here.
     oneOff   a single bet, not a series (no picker)
     open     still being decided: listed with the active bets, not the archive                          */
(function () {
  const E = [
    { id: 'sunday', name: 'Sunday Bets', icon: '🔥', kicker: 'NFL · Every Sunday', href: 'sunday-bets.html',
      pages: ['sunday-bets.html', 'sunday-bets-archive.html'], cards: ['sunday-lines'], dash: ['sunday-bets'], ledger: 'Sunday Bets' },
      // Sunday Bets keeps its own seasons in Firebase (bbqcSeasons) and has its own season switcher.
    { id: 'nba-ous', name: 'NBA Over/Under', icon: '🏀', kicker: 'NBA · Regular season', href: 'nba-ous.html',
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
    { id: 'nfl-playoffs', name: 'NFL Playoff Fantasy', icon: '🏈', kicker: 'NFL · Playoffs', href: 'nfl-playoffs.html',
      pages: ['nfl-playoffs.html'], cards: ['nfl-playoffs'], dash: ['nfl-playoffs'], ledger: 'NFL Playoff Fantasy',
      seasons: [
        { label: '2026-27', href: 'nfl-playoffs.html', upcoming: true },
        { label: '2025-26', href: 'nfl-playoffs.html?archive=nflp26' },
      ] },
    { id: 'nfl-9s', name: 'NFL Playoff 9s', icon: '💰', kicker: 'NFL · Playoffs', href: 'nfl-9s.html',
      pages: ['nfl-9s.html'], cards: ['nfl-9s'], dash: ['nfl-9s'], ledger: 'NFL Playoff 9s',
      seasons: [
        { label: '2026-27', href: 'nfl-9s.html', upcoming: true },
        { label: '2025-26', href: 'nfl-9s.html?archive=9s26' },
        { label: '2024-25', href: 'nfl-9s.html?archive=9s25' },
      ] },
    { id: 'nba-playoffs', name: 'NBA Playoff Points', icon: '🏀', kicker: 'NBA · Playoffs', href: 'nba-history.html',
      pages: ['nba-history.html', 'nba-playoffs-2026.html'], cards: ['nba-playoff-2027'], dash: ['nba-playoffs*'], ledger: 'NBA Playoff Points',
      allPage: 'nba-history.html',
      seasons: [
        { label: '2027', href: 'nba-history.html', upcoming: true },
        { label: '2026', href: 'nba-playoffs-2026.html' },
      ] },
    { id: 'golf', name: 'Golf Majors', icon: '⛳', kicker: 'Golf · The four majors', href: 'golf.html',
      pages: ['golf.html', 'golf-live.html'], cards: ['masters-27'], dash: ['golf*'], ledger: 'Golf Majors',
      allPage: 'golf.html',
      seasons: [{ label: '2027', href: 'golf.html', upcoming: true }] },
    { id: 'midterms', name: 'Midterms', icon: '🗳️', kicker: 'Politics · Every two years', href: 'midterms.html',
      pages: ['midterms.html'], cards: ['midterms-2026'], dash: ['midterms-2026'], ledger: 'Midterms',
      seasons: [{ label: '2026', href: 'midterms.html' }] },
    { id: 'world-cup', name: 'World Cup', icon: '⚽', kicker: 'Soccer · Every four years', href: 'wc-draft.html?slug=wc2026',
      pages: ['wc-draft.html', 'wc.html'], cards: [], dash: ['wc-*'], ledger: 'World Cup',
      seasons: [{ label: '2026', href: 'wc-draft.html?slug=wc2026' }] },
    { id: 'drinks', name: 'Drink Log', icon: '🍺', kicker: "Everyone's log", href: 'drinks.html',
      pages: ['drinks.html'], cards: ['drinks'], dash: ['drinks'], ledger: 'Drink Log' },
    { id: 'matt-goals', name: "Matt's Goals", icon: '🦌', kicker: 'Goals', href: 'dunlap.html',
      pages: ['dunlap.html'], cards: ['dunlap-2026'], dash: ['dunlap*'], ledger: "Matt's Goals",
      seasons: [{ label: '2026', href: 'dunlap.html' }] },
    { id: 'charlie', name: 'The Charlie Woods Bet', icon: '🐯', kicker: 'One-off · 2026 to 2030', href: 'charlie.html',
      pages: ['charlie.html'], cards: [], dash: ['charlie-woods'], ledger: 'Charlie Woods Bet', oneOff: true, open: true },
    { id: 'bernie', name: 'The Bernie Bet', icon: '☠️', kicker: 'One-off · 2016 to 2026', href: 'bernie.html',
      pages: ['bernie.html'], cards: [], dash: [], ledger: 'Bernie Bet', oneOff: true },
  ];
  const page = h => String(h || '').split('#')[0].split('?')[0];
  const match = (pat, id) => pat.endsWith('*') ? id.startsWith(pat.slice(0, -1)) : pat === id;
  window.GAYI_EVENTS = E;
  window.gayiEvent = {
    all: E,
    byId: id => E.find(e => e.id === id),
    byCard: id => E.find(e => e.cards.includes(id)),
    byDash: id => E.find(e => e.dash.some(p => match(p, id))),
    byPage: href => E.find(e => e.pages.includes(page(href))),
    byLedger: n => E.find(e => e.ledger === n),
  };
})();

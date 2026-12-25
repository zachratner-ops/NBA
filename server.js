const express = require('express');
const https = require('https');
const http = require('http');
const { WebSocketServer, WebSocket } = require('ws');
const admin = require('firebase-admin');
const cron = require('node-cron');
const app = express();

app.use(express.json());
app.use(express.static('.'));

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ── Firebase Admin ────────────────────────────────────────────────
let firebaseReady = false;
try {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId:   process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey:  (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    }),
    databaseURL: 'https://giesener-bets-default-rtdb.firebaseio.com',
  });
  firebaseReady = true;
  console.log('Firebase Admin initialized');
} catch (e) {
  console.error('Firebase Admin init failed:', e.message);
}

// ── HTTP helper ───────────────────────────────────────────────────
function httpsGet(hostname, path, headers, timeoutMs) {
  timeoutMs = timeoutMs || 15000;
  return new Promise(function(resolve, reject) {
    const req = https.request({ hostname: hostname, path: path, method: 'GET', headers: headers }, function(r) {
      let body = '';
      r.on('data', function(chunk) { body += chunk; });
      r.on('end', function() { resolve({ status: r.statusCode, body: body }); });
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, function() {
      req.destroy();
      reject(new Error('Request to ' + hostname + ' timed out after ' + timeoutMs + 'ms'));
    });
    req.end();
  });
}

// ── Name normalizer ──────────────────────────────────────────────
// Strips diacritics so BBRef's "Nikola Jokić" matches our "Nikola Jokic"
// and sanitizes Firebase key-illegal characters
function normalizeName(name) {
  return name
    .normalize('NFD')                    // decompose accents
    .replace(/[̀-ͯ]/g, '')     // strip combining diacritics
    .replace(/\./g, '_')                 // dots -> underscore (Jr. etc)
    .replace(/[#$\/\[\]]/g, '_');        // other Firebase-illegal chars
}

// ── BallDontLie API ──────────────────────────────────────────────
const BDLK = 'a99fff51-9e0a-408a-a5d3-88b53588c599';

function fetchBDL(path) {
  return httpsGet('api.balldontlie.io', path, {
    'Authorization': BDLK,
    'Accept': 'application/json'
  });
}

// ── Read round start config from Firebase ────────────────────────
async function getRoundStart() {
  if (!firebaseReady) return null;
  try {
    const snap = await admin.database().ref('nba26_live/config/roundStart').get();
    return snap.exists() ? snap.val() : null;
  } catch(e) { return null; }
}

// ── Series standings from BallDontLie ────────────────────────────
async function getSeriesStandings(roundStart) {
  try {
    const result = await fetchBDL('/nba/v1/games?seasons[]=2025&postseason=true&per_page=100');
    if (result.status !== 200) throw new Error('BDL games returned ' + result.status);
    const data = JSON.parse(result.body);
    let games = data.data || [];

    // Filter to only games on or after the current round start date (set by commissioner)
    if (roundStart) {
      games = games.filter(function(g) { return (g.date || '').slice(0, 10) >= roundStart; });
      console.log('Round start filter ' + roundStart + ': ' + games.length + ' games');
    }

    // Today's date in ET (UTC-4 during EDT)
    const nowET = new Date(Date.now() - 4 * 60 * 60 * 1000);
    const todayET = nowET.toISOString().slice(0, 10);
    const playingToday = new Set();

    // Sort chronologically so we can detect when teams switch to a new round matchup
    games.sort(function(a, b) { return (a.date || '').localeCompare(b.date || ''); });

    // Track which matchup key each team most recently appeared in.
    // When a team shows up in a new pairing (new round), we drop the old one.
    const teamToKey = {};
    const matchups = {};

    games.forEach(function(g) {
      // Collect teams playing today (not yet final)
      const gameDate = (g.date || '').slice(0, 10);
      if (gameDate === todayET && g.status !== 'Final') {
        playingToday.add(g.home_team.abbreviation);
        playingToday.add(g.visitor_team.abbreviation);
      }
      if (g.status !== 'Final') return;
      const home = g.home_team.abbreviation;
      const away = g.visitor_team.abbreviation;
      const key = [home, away].sort().join('-');

      // If either team has moved to a new matchup (new round), clear the old one
      [home, away].forEach(function(team) {
        const prevKey = teamToKey[team];
        if (prevKey && prevKey !== key) {
          delete matchups[prevKey];
        }
        teamToKey[team] = key;
      });

      if (!matchups[key]) matchups[key] = {};
      matchups[key][home] = (matchups[key][home] || 0);
      matchups[key][away] = (matchups[key][away] || 0);
      if (g.home_team_score > g.visitor_team_score) {
        matchups[key][home]++;
      } else {
        matchups[key][away]++;
      }
    });

    const standings = {};
    const winsMap = {};
    const eliminated = new Set();
    Object.values(matchups).forEach(function(m) {
      const teams = Object.keys(m);
      const t1 = teams[0], t2 = teams[1];
      const lead = m[t1] - m[t2];
      standings[t1] = lead;
      standings[t2] = -lead;
      winsMap[t1] = { w: m[t1], l: m[t2] };
      winsMap[t2] = { w: m[t2], l: m[t1] };
      if (m[t1] === 4) eliminated.add(t2);
      if (m[t2] === 4) eliminated.add(t1);
    });

    return { standings: standings, winsMap: winsMap, eliminated: [...eliminated], playingToday: [...playingToday] };
  } catch(e) {
    console.error('getSeriesStandings error:', e.message);
    return { standings: {}, winsMap: {}, eliminated: [] };
  }
}

// NOTE: golf-live.html does NOT use the /golf routes here. Live golf runs on its own server, repo
// zachratner-ops/Golf-Proxy (saves drafts to Firebase, polls ESPN, posts to GroupMe). Change golf there.
// ── Golf state ────────────────────────────────────────────────────
const drafts = {};
const historyStore = {};
const GOLF_OWNERS = ['Mark','Marc','Jared','Andrew','Zach','Ben','Matt'];

function getOrCreateDraft(slug) {
  if (!drafts[slug]) {
    drafts[slug] = {
      slug: slug, name: '', status: 'setup',
      field: [], autopickList: [],
      owners: GOLF_OWNERS,
      pickOrder: [], altOrder: [],
      pickSequence: [], altSequence: [],
      picks: {}, currentPickIndex: 0,
      currentPhase: 'main',
      subs: [], pot: 25 * 7,
      timerStart: null, timerDuration: 7200,
      locked: false, undoStack: [], redoStack: [],
      espnEventId: null
    };
    GOLF_OWNERS.forEach(function(o) { drafts[slug].picks[o] = { golfers: [], alternate: null }; });
  }
  return drafts[slug];
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generatePickSequence(order) {
  const seq = [];
  for (let r = 0; r < 4; r++) {
    const round = r % 2 === 0 ? [...order] : [...order].reverse();
    round.forEach(function(o) { seq.push({ owner: o, round: r + 1 }); });
  }
  return seq;
}

// ── ESPN golf scores ──────────────────────────────────────────────
async function fetchGolfScores(eventId) {
  try {
    const result = await httpsGet(
      'site.api.espn.com',
      '/apis/site/v2/sports/golf/pga/leaderboard?event=' + eventId,
      { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://www.espn.com/' }
    );
    if (result.status !== 200) return { error: 'ESPN returned ' + result.status };
    const parsed = JSON.parse(result.body);
    const players = {};
    const competitors = (parsed && parsed.events && parsed.events[0] && parsed.events[0].competitions && parsed.events[0].competitions[0] && parsed.events[0].competitions[0].competitors) || [];
    competitors.forEach(function(c) {
      const name = c.athlete && c.athlete.displayName;
      const statusName = (c.status && c.status.type && c.status.type.name) || '';
      const linescores = c.linescores || [];
      let toPar = 0;
      linescores.forEach(function(ls) { toPar += (ls.value || 0); });
      const displayScore = toPar === 0 ? 'E' : (toPar > 0 ? '+' + toPar : '' + toPar);
      if (name) players[name] = { score: toPar, display: displayScore, cut: statusName.includes('CUT') || statusName.includes('WD'), status: statusName };
    });
    return { players: players, updated: new Date().toISOString() };
  } catch(e) {
    return { error: e.message };
  }
}

// ── NBA BBRef scraper ─────────────────────────────────────────────
async function fetchNBAScores() {
  try {
    const result = await httpsGet(
      'www.basketball-reference.com',
      '/playoffs/NBA_2026_totals.html',
      {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.basketball-reference.com/playoffs/',
      }
    );

    if (result.status !== 200) return { error: 'BBRef returned ' + result.status };

    const body = result.body;
    const players = {};

    const trRegex = /<tr[^>]*class="full_table"[^>]*>([\s\S]*?)<\/tr>/g;
    let trMatch;
    while ((trMatch = trRegex.exec(body)) !== null) {
      const row = trMatch[1];
      const nameMatch = row.match(/data-stat="player"[^>]*><a[^>]*>([^<]+)<\/a>/);
      if (!nameMatch) continue;
      const name = nameMatch[1].trim();
      if (!name || name === 'Player') continue;
      const ptsMatch = row.match(/data-stat="pts"[^>]*>\s*(\d+)\s*<\/td>/);
      if (!ptsMatch) continue;
      const pts = parseInt(ptsMatch[1], 10);
      if (isNaN(pts)) continue;
      const mappedName = mapPlayerName(name);
      if (!players[mappedName] || pts > players[mappedName]) players[mappedName] = pts;
    }

    console.log('BBRef scrape: found ' + Object.keys(players).length + ' players');
    if (Object.keys(players).length === 0) console.log('BBRef body preview:', body.slice(0, 300));

    return { players: players, eliminated: [], injured: [], seriesStandings: {}, seriesWins: {}, updated: new Date().toISOString() };
  } catch(e) {
    console.error('fetchNBAScores error:', e.message);
    return { error: e.message };
  }
}

// ── NBA name map — BBRef spelling -> our canonical name ──────────
// Add entries here whenever BBRef uses a different spelling
const NBA_NAME_MAP = {
  'Jabari Smith':      'Jabari Smith Jr.',
  'Jabari Smith Jr.':  'Jabari Smith Jr.',
};

function mapPlayerName(bbrefName) {
  return NBA_NAME_MAP[bbrefName] || bbrefName;
}

// ── NBA owners for snapshot totals ────────────────────────────────
const NBA_OWNERS = [
  { name: 'Max',     players: ['Shai Gilgeous-Alexander', "De'Aaron Fox", 'Karl-Anthony Towns', 'Derrick White', 'James Harden', 'Cameron Johnson', 'Jabari Smith Jr.', 'Deni Avdija'] },
  { name: 'Throuple',players: ['Jaylen Brown', 'Jamal Murray', 'Jalen Duren', 'OG Anunoby', 'Brandon Ingram', 'Devin Vassell', 'Ajay Mitchell', 'Luka Doncic'] },
  { name: 'Andrew',  players: ['Jayson Tatum', 'Cade Cunningham', 'Jalen Williams', 'Aaron Gordon', 'Evan Mobley', 'Alperen Sengun', 'Mikal Bridges', 'Dylan Harper'] },
  { name: 'Jared',   players: ['Donovan Mitchell', 'Nikola Jokic', 'Kevin Durant', 'Stephon Castle', 'Payton Pritchard', 'Jalen Johnson', 'Paolo Banchero', 'Julius Randle'] },
  { name: 'Zach',    players: ['Victor Wembanyama', 'Jalen Brunson', 'Chet Holmgren', 'Anthony Edwards', 'Amen Thompson', 'Tobias Harris', 'Tyrese Maxey', 'LeBron James'] },
];

// ── GroupMe bot ──────────────────────────────────────────────────
const GROUPME_BOT_ID = process.env.GROUPME_BOT_ID || 'af8ec9a284c08aa0c9d0c2e231';
const GROUPME_DRY_RUN = process.env.GROUPME_DRY_RUN === 'true';

async function postGroupMe(totals, botId) {
  botId = botId || GROUPME_BOT_ID;
  const ranked = Object.entries(totals)
    .sort(function(a, b) { return b[1] - a[1]; });
  const leader = ranked[0][1];
  const medals = ['🏆','2️⃣ ','3️⃣ ','4️⃣ ','5️⃣ '];
  const lines = ranked.map(function(entry, i) {
    const name = entry[0], pts = entry[1];
    const behind = i === 0 ? 'leading' : '-' + (leader - pts) + ' pts';
    return medals[i] + ' ' + name + ' — ' + pts.toLocaleString() + ' pts  (' + behind + ')';
  });
  const now = new Date();
  const dateStr = (now.getMonth()+1) + '/' + now.getDate();
  const msg = [
    '🏀 Playoff Standings — ' + dateStr,
    '',
    ...lines,
    '',
    '💰 $250 pot · Winner takes all',
    '',
    '🔗 📊 gyou.in/nba-playoffs-2026.html',
  ].join('\n');

  if (GROUPME_DRY_RUN || !GROUPME_BOT_ID) {
    console.log('[GroupMe DRY RUN] Would post:\n' + msg);
    return;
  }
  try {
    const body = JSON.stringify({ bot_id: botId, text: msg });
    await new Promise(function(resolve, reject) {
      const req = https.request({
        hostname: 'api.groupme.com',
        path: '/v3/bots/post',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
      }, function(r) {
        r.resume();
        r.on('end', resolve);
      });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    console.log('GroupMe post sent OK');
  } catch(e) {
    console.error('GroupMe post failed:', e.message);
  }
}

// ── NBA injury scraper ───────────────────────────────────────────
async function fetchNBAInjuries() {
  try {
    const result = await httpsGet(
      'www.basketball-reference.com',
      '/friv/injuries.fcgi',
      {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Referer': 'https://www.basketball-reference.com/',
      }
    );
    if (result.status !== 200) return {};
    const body = result.body;
    const injuredMap = {};
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
    let m;
    while ((m = trRegex.exec(body)) !== null) {
      const row = m[1];
      const nameMatch = row.match(/data-stat="player"[^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/);
      const noteMatch = row.match(/data-stat="note"[^>]*>([^<]+)<\/td>/);
      if (nameMatch && noteMatch && noteMatch[1].trim().length > 0) {
        const name = normalizeName(nameMatch[1].trim());
        injuredMap[name] = noteMatch[1].trim();
      }
    }
    console.log('Injuries found: ' + Object.keys(injuredMap).length);
    return injuredMap;
  } catch(e) {
    console.error('fetchNBAInjuries error:', e.message);
    return [];
  }
}

// ── Push NBA scores to Firebase ───────────────────────────────────
async function pushNBAToFirebase() {
  if (!firebaseReady) return { error: 'Firebase not initialized' };
  console.log('Fetching NBA scores, injuries, and series standings...');
  const roundStart = await getRoundStart();
  const [scoreData, injuredList, seriesResult] = await Promise.all([
    fetchNBAScores(),
    fetchNBAInjuries(),
    getSeriesStandings(roundStart),
  ]);
  if (scoreData.error) return scoreData;
  try {
    const db = admin.database();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    // Normalize names: strip accents + sanitize Firebase-illegal chars
    // e.g. "Nikola Jokić" -> "Nikola Jokic", "Jabari Smith Jr." -> "Jabari Smith Jr_"
    const sanitizedPlayers = {};
    Object.keys(scoreData.players).forEach(function(name) {
      const safeKey = normalizeName(name);
      sanitizedPlayers[safeKey] = scoreData.players[name];
    });

    // Merge eliminated — never remove a team once knocked out
    const existingElimSnap = await db.ref('nba26_live/scores/eliminated').get();
    const existingElimList = existingElimSnap.exists() ? (existingElimSnap.val() || []) : [];
    const mergedElimList = [...new Set([...existingElimList, ...(seriesResult.eliminated || [])])];

    await db.ref('nba26_live/scores').set({
      players: sanitizedPlayers,
      eliminated: mergedElimList,
      injuredMap: injuredList || {},
      seriesStandings: seriesResult.standings || {},
      seriesWins: seriesResult.winsMap || {},
      playingToday: seriesResult.playingToday || [],
      updated: now,
    });
    const totals = {};
    NBA_OWNERS.forEach(function(o) {
      totals[o.name] = o.players.reduce(function(sum, p) {
        // Look up using sanitized key to match what we wrote to Firebase
        const safeP = normalizeName(p);
        return sum + (sanitizedPlayers[safeP] || 0);
      }, 0);
    });
    const snapKey = today.replace(/-/g, '');
    await db.ref('nba26_live/snapshots/' + snapKey).set({ date: now, totals: totals });
    const playerCount = Object.keys(scoreData.players).length;
    console.log('NBA push complete — ' + playerCount + ' players, snapshot ' + snapKey);

    return { ok: true, players: playerCount, snapshot: snapKey, updated: now };
  } catch(e) {
    console.error('Firebase write error:', e.message);
    return { error: e.message };
  }
}

// ── 7am ET daily cron (11:00 UTC) ────────────────────────────────
// Off since the 2026 season ended: nba-draft-server.js saves scores for every season after it.
const NBA26_DAILY = false;
if (NBA26_DAILY) cron.schedule('0 14 * * *', async function() {
  console.log('Cron: daily NBA push starting...');
  const result = await pushNBAToFirebase();
  console.log('Cron: NBA push result:', result);
});

// node-cron uses the server's local timezone unless told otherwise; pin to ET
// so these fire at the intended Eastern clock times regardless of host TZ.
const ET_TZ = { timezone: 'America/New_York' };
const inWCWindow = function() {
  const todayET = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); // YYYY-MM-DD
  return todayET >= '2026-06-11' && todayET <= '2026-07-19';
};

// ── 9am ET daily WC GroupMe — runs Jun 11 – Jul 19 only ──
cron.schedule('0 9 * * *', async function() {
  if (!inWCWindow()) return;
  console.log('Cron: WC daily GroupMe starting...');
  const result = await postWCDailyGroupMe();
  console.log('Cron: WC daily GroupMe result:', result);
}, ET_TZ);

// ── WC live score refresh — every 5 min, 10:00–02:59 ET, Jun 11–Jul 19 ──
// Covers game windows across all WC 2026 host cities.
cron.schedule('*/5 10-23,0-2 * * *', async function() {
  if (!inWCWindow() || !firebaseReady) return;
  const result = await pushWCMatchesToFirebase();
  if (result.ok) {
    console.log('WC live cron: ' + result.matchCount + ' matches synced');
    try { await admin.database().ref('wc26_live/cronStatus/liveSync').set(new Date().toISOString()); } catch (e) {}
  } else if (result.error) console.error('WC live cron error:', result.error);
}, ET_TZ);

// ── 8am ET daily WC full schedule load — runs Jun 11 – Jul 19 only ──
cron.schedule('0 8 * * *', async function() {
  if (!inWCWindow()) return;
  console.log('Cron: WC morning schedule load starting...');
  const result = await runWCScheduleLoad();
  console.log('Cron: WC schedule load:', result.ok ? (result.total + ' matches') : result.error);
  try { await admin.database().ref('wc26_live/cronStatus/scheduleLoad').set({ at: new Date().toISOString(), ok: !!result.ok, total: result.total || 0 }); } catch (e) {}
}, ET_TZ);

// Startup diagnostic — confirms cron registration and reveals the host clock/TZ
console.log('[cron] WC crons registered | server=' + new Date().toString() +
  ' | resolvedTZ=' + (Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown') +
  ' | ET=' + new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }) +
  ' | inWCWindow=' + inWCWindow());

// ══════════════════════════════════════════════════════════════════
// BBQC SUNDAY BETS — GroupMe bot (slate / lock-ins / reminder / reveal)
// ══════════════════════════════════════════════════════════════════
// Posts to a dedicated Sunday Bets GroupMe group. Set BBQC_GROUPME_BOT_ID
// on Railway to go live; until then it dry-runs (logs instead of posts).
const BBQC_GROUPME_BOT_ID = process.env.BBQC_GROUPME_BOT_ID || '';
const BBQC_DRY_RUN = process.env.BBQC_DRY_RUN === 'true' || !BBQC_GROUPME_BOT_ID;
// Current Sunday Bets season: site_config/bbqcSeasons/current (set from the page when the
// commissioner starts a new season), else BBQC_SEASON, else '2026'.
let BBQC_SEASON = process.env.BBQC_SEASON || '2026';
const BBQC_MEMBERS = ['Adam','Andrew','Ben','Jared','Marc','Mark','Matt','Max','Mike','Zach'];
const BBQC_LINE_IDS = ['l1','l2','l3','l4','l5'];
const BBQC_PAGE = 'gyou.in/sunday-bets.html';
const BBQC_BOOT = Date.now(); // only announce boards/locks that happen after this process starts
const bbqcRef = (p) => admin.database().ref('bbqc/' + BBQC_SEASON + '/' + p);
const bbqcTodayET = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); // YYYY-MM-DD

// Epoch (ms) of a given wall-clock time in America/New_York, DST-aware.
function bbqcEtWallToEpoch(y, mo, d, h, mi) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, 0);
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(guess)).reduce(function(a, x) { a[x.type] = x.value; return a; }, {});
  const etAsUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, 0);
  return guess - (etAsUTC - guess); // subtract ET's offset from UTC
}
// Reveal/lock time for a board (ET wall clock, "HH:MM"); default 1:00pm.
function bbqcRevealHM(w) {
  const p = String((w && w.revealET) || '13:00').split(':');
  return { h: Math.min(23, Math.max(0, parseInt(p[0], 10) || 13)), m: Math.min(59, Math.max(0, parseInt(p[1], 10) || 0)) };
}
function bbqcFmtTime(h, m) {
  const ap = h < 12 ? 'am' : 'pm'; let hh = h % 12; if (hh === 0) hh = 12;
  return hh + ':' + String(m).padStart(2, '0') + ap + ' ET';
}
// Key epochs for a board, derived from its date + reveal time — any weekday:
// slate window opens 10pm ET the night before, reminder 2h before reveal,
// reveal/lock at the board's own time. Dateless boards post immediately.
function bbqcBoardTimes(w) {
  if (!w.date) return { slateStart: 0, reminder: 0, reveal: Infinity };
  const parts = w.date.split('-').map(Number);
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const prev = new Date(day.getTime()); prev.setUTCDate(prev.getUTCDate() - 1);
  const hm = bbqcRevealHM(w);
  const reveal = bbqcEtWallToEpoch(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), hm.h, hm.m);
  return {
    slateStart: bbqcEtWallToEpoch(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate(), 22, 0),
    reminder: reveal - 2 * 3600 * 1000,
    finalCall: reveal - 30 * 60 * 1000,
    reveal: reveal
  };
}
function bbqcSlateWindow(w) {
  if (!w.date) return { start: 0, end: Infinity };
  const t = bbqcBoardTimes(w);
  return { start: t.slateStart, end: t.reveal };
}
// Post the slate once, only inside its window (10pm Sat → 1pm Sun ET).
async function bbqcTrySlate(weekId, w) {
  if (!w || w.status !== 'open') return;
  const now = Date.now(), win = bbqcSlateWindow(w);
  if (now < win.start || now > win.end) return;
  const notifyRef = bbqcRef('notify/' + weekId);
  if ((await notifyRef.child('slate').get()).val()) return;
  await bbqcPost(bbqcSlateMsg(w));
  await notifyRef.child('slate').set(true);
  await feedOnce('sunday-slate-' + weekId, { kind: 'sunday', icon: '🔥', t: (w.title || "This week's") + ' board is open', s: (w.poster ? w.poster + ' Edition · ' : '') + 'picks close at ' + bbqcRevealLabel(w),
    lines: bbqcSlateLines(w), url: 'sunday-bets.html' });
  // Phones: the board is open, for everyone who hasn't picked yet.
  const notIn = bbqcStillOut(w);
  if (notIn.length) await sendPush({ topic: 'sunday', names: notIn }, { title: '🔥 Sunday Bets: ' + (w.title || "this week's board") + ' is open',
    body: (w.poster ? w.poster + ' Edition. ' : '') + 'Pick a side on 1, 3 or 5. Picks close at ' + bbqcRevealLabel(w) + '.', url: 'sunday-bets.html', tag: 'bbqc-open-' + weekId }).catch(function(e) { console.error('[BBQC] open push error:', e.message); });
  console.log('[BBQC] slate posted for ' + (w.title || weekId));
}

// "masters-27" → "Masters 2027" for feed lines.
function golfEventName(slug) {
  const m = String(slug).match(/^([a-z-]+?)-?(\d{2,4})$/); if (!m) return String(slug);
  const N = { masters: 'Masters', pga: 'PGA Championship', usopen: 'U.S. Open', 'us-open': 'U.S. Open', open: 'The Open', british: 'The Open' };
  return (N[m[1]] || m[1].replace(/(^|-)(\w)/g, function(_, a, c) { return (a ? ' ' : '') + c.toUpperCase(); })) + ' ' + (m[2].length === 2 ? '20' + m[2] : m[2]);
}
// ── Activity feed (home page's Activity tab) ──
// feed/<push id> = { at, icon, t, s, url, kind: sunday|locks|draft|cash|result, who }
// The page reads the newest 100. Never throws.
function feedAdd(item) {
  if (!firebaseReady) return Promise.resolve();
  const clean = {}; Object.keys(item).forEach(function(k) { if (item[k] != null && item[k] !== '') clean[k] = item[k]; });
  return admin.database().ref('feed').push(Object.assign({ at: Date.now() }, clean)).catch(function(e) { console.error('[feed] write failed:', e.message); });
}
// Post once per id, shared with pages' GAYI.feed (feed_ids/<id>), so the page and server never both post it.
async function feedOnce(id, item) {
  if (!firebaseReady) return;
  try {
    const ref = admin.database().ref('feed_ids/' + String(id).replace(/[.#$\[\]\/]/g, '_'));
    const r = await ref.transaction(function(v) { return v ? undefined : Date.now(); });
    if (r.committed) await feedAdd(item);
  } catch (e) { console.error('[feed] once failed:', e.message); }
}
// Fire-and-forget GroupMe text post.
function bbqcPost(text) {
  if (BBQC_DRY_RUN) { console.log('[BBQC GroupMe DRY RUN]\n' + text + '\n'); return Promise.resolve(); }
  const body = JSON.stringify({ bot_id: BBQC_GROUPME_BOT_ID, text: text });
  return new Promise(function(resolve) {
    const req = https.request({
      hostname: 'api.groupme.com', path: '/v3/bots/post', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, function(r) { r.resume(); r.on('end', resolve); });
    req.on('error', function(e) { console.error('[BBQC GroupMe] post failed:', e.message); resolve(); });
    req.write(body); req.end();
  });
}

// Decode a sealed pick entry (mirrors the client XOR-obfuscation in sunday-bets.html).
const BBQC_OBF_KEY = 'bbqc-seal-v1';
function bbqcDeobf(b64, salt) {
  try {
    const s = Buffer.from(b64, 'base64').toString('latin1');
    const k = salt + BBQC_OBF_KEY;
    let out = '';
    for (let i = 0; i < s.length; i++) out += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length));
    return JSON.parse(out);
  } catch (e) { return null; }
}
function bbqcDecodePick(e) {
  if (!e) return null;
  if (e.sides) return { sides: e.sides, press: e.press || null }; // legacy plaintext
  if (e.seal) { const d = bbqcDeobf(e.seal, e.salt || ''); if (d && d.sides) return { sides: d.sides, press: d.press || null }; }
  return null;
}

// Peer-to-peer money math — mirrors computeWeek() in sunday-bets.html.
// Each pair on opposite sides of a graded bet trades $10 * 2^(presses in the
// pair); a 5-for-5 sweep collects $20 from every other bettor.
const BBQC_BASE = 10, BBQC_SWEEP = 20;
function bbqcComputeWeek(w) {
  const houseName = w.house || null;
  const picks = {};
  Object.entries(w.picks || {}).forEach(function(pair) {
    if (pair[0] === houseName) return; // the house doesn't pick
    const d = bbqcDecodePick(pair[1]);
    if (d && d.sides && Object.keys(d.sides).length) picks[pair[0]] = d;
  });
  const players = Object.keys(picks);
  const per = {};
  players.forEach(function(m) {
    per[m] = { net: 0, wins: 0, losses: 0, pushes: 0, count: Object.keys(picks[m].sides).length, press: picks[m].press || null, sweep: false };
  });
  const house = houseName ? { net: 0, wins: 0, losses: 0, bets: [] } : null;
  BBQC_LINE_IDS.forEach(function(id) {
    const r = w.lines && w.lines[id] && w.lines[id].result;
    if (!r) return;
    const onLine = players.filter(function(m) { return picks[m].sides[id]; });
    if (r === 'push') { onLine.forEach(function(m) { per[m].pushes++; }); return; }
    const winners = onLine.filter(function(m) { return picks[m].sides[id] === r; });
    const losers = onLine.filter(function(m) { return picks[m].sides[id] !== r; });
    winners.forEach(function(m) { per[m].wins++; });
    losers.forEach(function(m) { per[m].losses++; });
    winners.forEach(function(wn) { losers.forEach(function(ls) {
      const stake = BBQC_BASE * (picks[wn].press === id ? 2 : 1) * (picks[ls].press === id ? 2 : 1);
      per[wn].net += stake; per[ls].net -= stake;
    }); });
    // House backstop: only when the whole field on this bet agrees.
    if (house && onLine.length) {
      const sides = {}; onLine.forEach(function(m) { sides[picks[m].sides[id]] = 1; });
      if (Object.keys(sides).length === 1) {
        const fieldSide = Object.keys(sides)[0];
        const fieldWon = (r === fieldSide);
        let amt = 0;
        onLine.forEach(function(m) {
          const stake = BBQC_BASE * (picks[m].press === id ? 2 : 1);
          if (fieldWon) { per[m].net += stake; amt -= stake; }
          else { per[m].net -= stake; amt += stake; }
        });
        house.net += amt;
        if (fieldWon) house.losses++; else house.wins++;
        house.bets.push({ id: id, side: fieldSide === 'a' ? 'b' : 'a', win: !fieldWon, amt: amt });
      }
    }
  });
  players.filter(function(m) { return per[m].count === 5 && per[m].wins === 5; }).forEach(function(s) {
    per[s].sweep = true;
    players.forEach(function(p) { if (p === s) return; per[s].net += BBQC_SWEEP; per[p].net -= BBQC_SWEEP; });
  });
  if (house) per[houseName] = { net: house.net, wins: house.wins, losses: house.losses, pushes: 0, count: 0, press: null, sweep: false, isHouse: true };
  return { per: per, players: players, houseName: houseName, house: house };
}
function bbqcSeasonTotals(weeks) {
  const tot = {};
  Object.values(weeks || {}).forEach(function(w) {
    if (!w || w.status !== 'final') return;
    const fin = bbqcComputeWeek(w);
    Object.entries(fin.per).forEach(function(p) { tot[p[0]] = (tot[p[0]] || 0) + p[1].net; });
  });
  return tot;
}
const bbqcMoney = function(n) { return n === 0 ? '$0' : (n > 0 ? '+$' : '-$') + Math.abs(n); };

// Per-bet sides, pairwise matchups, per-player exposure, and $ on each bet
// (mirrors weekMatchupData in sunday-bets.html; stakes ignore results).
function bbqcMatchups(w) {
  const hn = w.house || null;
  const picks = {};
  Object.entries(w.picks || {}).forEach(function(p) {
    if (p[0] === hn) return;
    const d = bbqcDecodePick(p[1]);
    if (d && d.sides && Object.keys(d.sides).length) picks[p[0]] = d;
  });
  const players = Object.keys(picks);
  const byBet = {}, pairs = {}, exp = {};
  function addPair(a, b, st) {
    const s = [a, b].sort(), k = s.join('\u0001');
    if (!pairs[k]) pairs[k] = { a: s[0], b: s[1], total: 0, bets: 0 };
    pairs[k].total += st; pairs[k].bets++;
    exp[a] = (exp[a] || 0) + st; exp[b] = (exp[b] || 0) + st;
  }
  BBQC_LINE_IDS.forEach(function(id) {
    const ln = w.lines && w.lines[id]; if (!ln) return;
    const on = players.filter(function(m) { return picks[m].sides[id]; });
    const A = on.filter(function(m) { return picks[m].sides[id] === 'a'; });
    const B = on.filter(function(m) { return picks[m].sides[id] === 'b'; });
    let onLine = 0;
    A.forEach(function(x) { B.forEach(function(y) { const st = BBQC_BASE * (picks[x].press === id ? 2 : 1) * (picks[y].press === id ? 2 : 1); addPair(x, y, st); onLine += st; }); });
    let houseSide = null;
    if (hn && on.length) {
      const ss = {}; on.forEach(function(m) { ss[picks[m].sides[id]] = 1; });
      if (Object.keys(ss).length === 1) {
        houseSide = Object.keys(ss)[0] === 'a' ? 'b' : 'a';
        on.forEach(function(m) { const st = BBQC_BASE * (picks[m].press === id ? 2 : 1); addPair(m, hn, st); onLine += st; });
      }
    }
    byBet[id] = { A: A, B: B, onLine: onLine, houseSide: houseSide };
  });
  return { picks: picks, players: players, hn: hn, byBet: byBet, exp: exp,
    pairs: Object.values(pairs).sort(function(x, y) { return y.total - x.total; }) };
}
const bbqcGradedIds = function(w) { return BBQC_LINE_IDS.filter(function(id) { return w.lines && w.lines[id] && w.lines[id].result; }); };

// ── Message builders ──────────────────────────────────────────────
// The five bets as short lines, for the Activity feed.
function bbqcSlateLines(w) {
  return BBQC_LINE_IDS.map(function(lid) { const ln = w.lines && w.lines[lid]; return ln ? (ln.header ? ln.header + ': ' : '') + ln.a + ' vs ' + ln.b : null; }).filter(Boolean);
}
function bbqcSlateMsg(w) {
  const bets = BBQC_LINE_IDS.map(function(lid, i) {
    const ln = w.lines && w.lines[lid];
    if (!ln) return null;
    return (i + 1) + '. ' + (ln.header ? ln.header + ': ' : '') + ln.a + ' vs ' + ln.b;
  }).filter(Boolean);
  const houseLine = w.house ? ['', '🏠 Backstop this week: ' + w.house + ' — takes the empty side of any bet the field is unanimous on.'] : [];
  const title = w.title || 'This week';
  const head = w.poster ? '🔥 Sunday Bets — ' + w.poster + ' Edition' : '🔥 Sunday Bets — ' + title + ' is up!';
  const sub = (w.poster ? title + ' is up! ' : '') + 'Pick a side on 1, 3, or 5. Blind until the 1pm ET reveal.';
  return [head, sub, '']
    .concat(bets).concat(houseLine).concat(['', '🔗 ' + BBQC_PAGE]).join('\n');
}
function bbqcLockMsg(name, count, lockedCount, w) {
  return '🔒 ' + name + ' is in with ' + count + ' pick' + (count > 1 ? 's' : '') +
    ' for ' + (w.title || 'this week') + ' — ' + lockedCount + ' participant' +
    (lockedCount > 1 ? 's' : '') + ' locked in so far.';
}
// Members (not the Backstop) who haven't sealed picks on this board.
function bbqcStillOut(w) {
  const inNames = Object.keys(w.picks || {});
  return BBQC_MEMBERS.filter(function(m) { return m !== w.house && inNames.indexOf(m) === -1; });
}
function bbqcRevealLabel(w) { const hm = bbqcRevealHM(w); return bbqcFmtTime(hm.h, hm.m); }
// #1 Reveal — who's on each side, with the $ riding on every bet.
function bbqcOnTheLineMsg(w) {
  const d = bbqcMatchups(w);
  const tag = function(m, id) { return m + (d.picks[m].press === id ? '🔥' : ''); };
  const total = d.pairs.reduce(function(s, p) { return s + p.total; }, 0);
  const out = ["🎯 What's on the line — " + (w.title || ''), '$' + total + ' riding across the board.', ''];
  BBQC_LINE_IDS.forEach(function(id, i) {
    const ln = w.lines && w.lines[id]; if (!ln) return;
    const b = d.byBet[id] || { A: [], B: [], onLine: 0, houseSide: null };
    const A = b.A.map(function(m) { return tag(m, id); });
    const B = b.B.map(function(m) { return tag(m, id); });
    if (b.houseSide === 'a') A.push('🏠 ' + d.hn);
    if (b.houseSide === 'b') B.push('🏠 ' + d.hn);
    out.push((i + 1) + '. ' + (ln.header || (ln.a + ' vs ' + ln.b)) + '  —  $' + b.onLine);
    out.push('   • ' + ln.a + ': ' + (A.length ? A.join(', ') : '—'));
    out.push('   • ' + ln.b + ': ' + (B.length ? B.join(', ') : '—'));
  });
  out.push('', '🔥 = pressed · 🔗 ' + BBQC_PAGE);
  return out.join('\n');
}
// #2 Money on the line — biggest head-to-heads + who's most exposed.
function bbqcMoneyLineMsg(w) {
  const d = bbqcMatchups(w);
  if (!d.pairs.length) return null;
  const total = d.pairs.reduce(function(s, p) { return s + p.total; }, 0);
  const nm = function(n) { return (n === d.hn ? '🏠 ' : '') + n; };
  const top = d.pairs.slice(0, 5).map(function(p) { return '• ' + nm(p.a) + ' vs ' + nm(p.b) + ' — $' + p.total + (p.bets > 1 ? '  (' + p.bets + ' bets)' : ''); });
  const medals = ['🥇', '🥈', '🥉'];
  const exposed = Object.entries(d.exp).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 3).map(function(e, i) { return '  ' + medals[i] + ' ' + nm(e[0]) + '  $' + e[1] + ' in play'; });
  return ['💸 Money on the line — ' + (w.title || ''), '$' + total + ' across ' + d.pairs.length + ' head-to-head' + (d.pairs.length === 1 ? '' : 's') + '.', '', 'Biggest matchups:']
    .concat(top).concat(['', 'Most at risk:']).concat(exposed).concat(['', '🔗 ' + BBQC_PAGE]).join('\n');
}
// #3 Live P&L — running tab as bets settle; newIds = bets settled since last post.
function bbqcLiveMsg(w, newIds) {
  const fin = bbqcComputeWeek(w);
  const graded = bbqcGradedIds(w).length;
  const ranked = Object.keys(fin.per).sort(function(a, b) { return fin.per[b].net - fin.per[a].net; });
  const rows = ranked.map(function(n) {
    const r = fin.per[n], dot = r.net > 0 ? '🟢' : r.net < 0 ? '🔴' : '⚪';
    return dot + ' ' + (n === fin.houseName ? '🏠 ' : '') + n + '  ' + bbqcMoney(r.net);
  });
  const justIn = (newIds || []).map(function(id) {
    const ln = w.lines[id], r = ln.result;
    return (ln.header || (ln.a + ' vs ' + ln.b)) + ' → ' + (r === 'push' ? 'Push' : r === 'a' ? ln.a : ln.b);
  });
  return ['📊 ' + (w.title || '') + ' — ' + graded + ' of 5 in']
    .concat(justIn.length ? ['✅ Just in: ' + justIn.join(' · ')] : [])
    .concat(['', 'Running tab:']).concat(rows.length ? rows : ['(no bets)'])
    .concat(['', (5 - graded) + ' bet' + (5 - graded === 1 ? '' : 's') + ' still live.', '🔗 ' + BBQC_PAGE]).join('\n');
}
function bbqcFinalMsg(w, weeks) {
  const fin = bbqcComputeWeek(w);
  // Graded bets recap
  const results = BBQC_LINE_IDS.map(function(id, i) {
    const ln = w.lines && w.lines[id]; if (!ln) return null;
    const r = ln.result;
    const res = r === 'push' ? 'PUSH 🤝' : r === 'a' ? ln.a + ' ✅' : r === 'b' ? ln.b + ' ✅' : '—';
    return (i + 1) + '. ' + (ln.header || (ln.a + ' vs ' + ln.b)) + ' → ' + res;
  }).filter(Boolean);
  // Week money, ranked
  const ranked = fin.players.slice().sort(function(a, b) { return fin.per[b].net - fin.per[a].net; });
  const medals = ['🥇', '🥈', '🥉'];
  const money = ranked.map(function(n, i) {
    const r = fin.per[n];
    const tag = r.net > 0 ? (medals[i] || '▫️') : (r.net < 0 ? '🔻' : '➖');
    const rec = r.wins + '-' + r.losses + (r.pushes ? '-' + r.pushes + 'p' : '') + (r.sweep ? ' 🎰' : '');
    return tag + ' ' + n + '  ' + bbqcMoney(r.net) + '  (' + rec + ')';
  });
  const sweepers = ranked.filter(function(n) { return fin.per[n].sweep; });
  // House line (separate from the ranked field)
  const H = fin.house, houseName = fin.houseName;
  const houseLines = H ? ['', '🏠 Backstop — ' + houseName + '  ' + bbqcMoney(H.net) + '  (' + H.wins + '-' + H.losses + ' as Backstop, ' + H.bets.length + ' bet' + (H.bets.length === 1 ? '' : 's') + ')'] : [];
  // Season leader after this week
  const season = bbqcSeasonTotals(weeks);
  const seasonRanked = Object.entries(season).sort(function(a, b) { return b[1] - a[1]; });
  const leaderLine = seasonRanked.length ? '📊 Season leader: ' + seasonRanked[0][0] + ' ' + bbqcMoney(seasonRanked[0][1]) : '';
  return ['🏁 ' + (w.title || 'This week') + ' — FINAL', 'Results are in.', '']
    .concat(results)
    .concat(['', '💰 Week results:']).concat(money.length ? money : ['(no bets this week)'])
    .concat(houseLines)
    .concat(sweepers.length ? ['', '🎰 ' + sweepers.join(' & ') + ' swept all 5 — everyone else pays up!'] : [])
    .concat(['', leaderLine, '🔗 ' + BBQC_PAGE].filter(Boolean))
    .join('\n');
}

// ── Event-driven posts: slate set + each player locking in ────────
// child_added/child_changed fire for existing boards on connect too, so guards
// (created/ts >= BBQC_BOOT, plus per-week notify flags) prevent backfill spam.
async function bbqcHandleWeek(weekId, w) {
  if (!w || !firebaseReady) return;
  try {
    const notifyRef = bbqcRef('notify/' + weekId);
    const nsnap = await notifyRef.get();
    const notify = nsnap.exists() ? (nsnap.val() || {}) : {};

    // Slate announcement — held until its 10pm-Sat → 1pm-Sun ET window.
    await bbqcTrySlate(weekId, w);

    // Lock-in announcements — only for picks sealed after boot.
    const picks = w.picks || {};
    const locks = notify.locks || {};
    const lockedCount = Object.keys(picks).filter(function(n) { return n !== w.house; }).length;
    for (const name of Object.keys(picks)) {
      const e = picks[name];
      if (name === w.house || !e || locks[name] || (e.ts || 0) < BBQC_BOOT) continue;
      const d = bbqcDecodePick(e);
      const count = d ? Object.keys(d.sides).length : 0;
      if (!count) continue;
      // Lock-ins go to the GroupMe, and to the phones of everyone else who wants them.
      await notifyRef.child('locks/' + name).set(true);
      await bbqcPost(bbqcLockMsg(name, count, lockedCount, w));
      await feedAdd({ kind: 'sunday', icon: '🔒', who: name, t: name + ' locked in Sunday picks', s: (w.title ? w.title + ' · ' : '') + lockedCount + ' in so far', url: 'sunday-bets.html' });
      await sendPush({ topic: 'locks', names: BBQC_MEMBERS.filter(function(m) { return m !== name; }) },
        { title: '🔒 ' + name + ' is in', body: bbqcLockMsg(name, count, lockedCount, w), url: 'sunday-bets.html', tag: 'bbqc-lock-' + weekId })
        .catch(function(e) { console.error('[BBQC] lock push error:', e.message); });
    }

    // Live P&L as bets settle — debounced so a burst of grades posts once.
    if (w.status === 'locked') {
      const gradedLines = bbqcGradedIds(w);
      const posted = (notify.live && notify.live.lines) || {};
      const hasNew = gradedLines.some(function(id) { return !posted[id]; });
      if (hasNew && gradedLines.length < 5) bbqcScheduleLive(weekId);
    }

    // Finalized-week results summary — once per board, only for a fresh
    // finalize (client stamps finalizedAt) after this process booted.
    if (w.status === 'final' && !notify.final && (w.finalizedAt || 0) >= BBQC_BOOT) {
      const weeks = (await bbqcRef('weeks').get()).val() || {};
      await bbqcPost(bbqcFinalMsg(w, weeks));
      await notifyRef.child('final').set(true);
      await feedAdd((function() { const fin = bbqcComputeWeek(w); const top = fin.players.slice().sort(function(a, b) { return fin.per[b].net - fin.per[a].net; }).slice(0, 3);
        return { kind: 'sunday', icon: '🏁', t: (w.title || 'This week') + ' final', s: top.map(function(n) { return n + ' ' + bbqcMoney(fin.per[n].net); }).join(' · '), url: 'sunday-bets.html' }; })());
      await bbqcPushResults(weekId, w).catch(function(e) { console.error('[BBQC] result push error:', e.message); });
      console.log('[BBQC] finalize summary posted for ' + (w.title || weekId));
    }
  } catch (e) { console.error('[BBQC] handleWeek error:', e.message); }
}

// Phones: each player hears their own week, once the commissioner finalizes.
async function bbqcPushResults(weekId, w) {
  const fin = bbqcComputeWeek(w);
  const rows = fin.players.map(function(n) { const r = fin.per[n]; return [n, r.net, r.wins + '-' + r.losses + (r.pushes ? '-' + r.pushes : '')]; });
  if (fin.house) rows.push([fin.houseName, fin.house.net, fin.house.wins + '-' + fin.house.losses + ' as Backstop']);
  for (const [n, net, rec] of rows) {
    await sendPush({ topic: 'sunday', names: [n] }, { title: '🏁 ' + (w.title || 'Sunday Bets') + ': ' + (net > 0 ? 'you won ' : net < 0 ? 'you lost ' : 'you broke even') + (net ? '$' + Math.abs(net) : ''),
      body: 'You went ' + rec + '. Tap for the full results.', url: 'sunday-bets.html', tag: 'bbqc-result-' + weekId });
  }
}
// Debounced live-P&L post: grades landing within the window collapse into one
// message. If a batch completes the board (5/5), the Finalize post covers it.
const BBQC_LIVE_DEBOUNCE_MS = 90 * 1000;
const _bbqcLiveTimers = {};
function bbqcScheduleLive(weekId) {
  clearTimeout(_bbqcLiveTimers[weekId]);
  _bbqcLiveTimers[weekId] = setTimeout(function() { bbqcPostLive(weekId); }, BBQC_LIVE_DEBOUNCE_MS);
}
async function bbqcPostLive(weekId) {
  if (!firebaseReady) return;
  try {
    const w = (await bbqcRef('weeks/' + weekId).get()).val();
    if (!w || w.status !== 'locked') return;
    const gradedLines = bbqcGradedIds(w);
    if (gradedLines.length >= 5) return; // complete week → finalize post covers it
    const notifyRef = bbqcRef('notify/' + weekId);
    const notify = (await notifyRef.get()).val() || {};
    const posted = (notify.live && notify.live.lines) || {};
    const newIds = gradedLines.filter(function(id) { return !posted[id]; });
    if (!newIds.length) return;
    await bbqcPost(bbqcLiveMsg(w, newIds));
    await feedAdd({ kind: 'sunday', icon: '📊', t: (w.title || 'Sunday Bets') + ': ' + gradedLines.length + ' of 5 in',
      s: newIds.map(function(id) { const ln = w.lines[id], r = ln.result; return (ln.header || (ln.a + ' vs ' + ln.b)) + ' → ' + (r === 'push' ? 'Push' : r === 'a' ? ln.a : ln.b); }).join(' · '), url: 'sunday-bets.html' });
    const lines = {}; gradedLines.forEach(function(id) { lines[id] = true; });
    await notifyRef.child('live/lines').set(lines);
    console.log('[BBQC] live P&L posted for ' + (w.title || weekId) + ' (' + gradedLines.length + '/5)');
  } catch (e) { console.error('[BBQC] live post error:', e.message); }
}

if (firebaseReady) {
  let weeksRef = null;
  const onWeek = function(snap) { bbqcHandleWeek(snap.key, snap.val()); };
  const attach = function() {
    if (weeksRef) { weeksRef.off('child_added', onWeek); weeksRef.off('child_changed', onWeek); }
    weeksRef = bbqcRef('weeks');
    weeksRef.on('child_added', onWeek);
    weeksRef.on('child_changed', onWeek);
    console.log('[BBQC] Sunday Bets listeners attached for season ' + BBQC_SEASON + ' | dryRun=' + BBQC_DRY_RUN);
  };
  let attached = false;
  admin.database().ref('site_config/bbqcSeasons/current').on('value', function(snap) {
    const k = snap.val();
    if (k && k !== BBQC_SEASON) { BBQC_SEASON = String(k); attach(); attached = true; }
    else if (!attached) { attach(); attached = true; }
  }, function(e) { console.error('[BBQC] meta listen error:', e.message); if (!attached) { attach(); attached = true; } });
}

// ═══════════════════════════════════════════════════════════════════
// NBA OVER/UNDER — GroupMe lock-in posts (same bot + group as Sunday Bets)
// ═══════════════════════════════════════════════════════════════════
// Picks live at nba_ous/<season>/picks/<name> (sealed; the post never reveals
// them). One post per lock-in, flagged at notify/locks/<name>; a commissioner
// unlock removes the pick, which clears the flag so a re-lock posts again.
const NBAOUS_SEASON = process.env.NBAOUS_SEASON || '2026-27';
const NBAOUS_MEMBERS = ['Adam','Andrew','Ben','Jared','Marc','Matt','Max','Mike','Zach'];
const NBAOUS_PAGE = 'gyou.in/nba-ous.html';
const nbaousRef = (p) => admin.database().ref('nba_ous/' + NBAOUS_SEASON + '/' + p);

async function nbaousHandleLock(name, e) {
  if (!firebaseReady || !e || (e.ts || 0) < BBQC_BOOT) return; // skip backfill on connect
  try {
    const flag = nbaousRef('notify/locks/' + name);
    if ((await flag.get()).exists()) return;
    const [picksSnap, cfgSnap] = await Promise.all([nbaousRef('picks').get(), nbaousRef('config').get()]);
    const inNames = Object.keys(picksSnap.val() || {});
    const out = NBAOUS_MEMBERS.filter(function(m) { return inNames.indexOf(m) === -1; });
    const lockAt = (cfgSnap.val() || {}).lockAt;
    const when = lockAt ? new Date(lockAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET' : 'opening tip';
    await flag.set(true);
    await feedAdd({ kind: 'locks', icon: '🏀', who: name, t: name + ' locked in NBA Over/Under picks', s: inNames.length + ' of ' + NBAOUS_MEMBERS.length + ' in', url: 'nba-ous.html' });
    await sendPush({ topic: 'locks', names: NBAOUS_MEMBERS.filter(function(m) { return m !== name; }) },
      { title: '🔒 ' + name + ' is in', body: nbaousLockMsg(name, inNames.length, out, when).split('\n').slice(0, 2).join(' '), url: 'nba-ous.html', tag: 'nbaous-lock' });
  } catch (err) { console.error('[NBA O/U] lock post error:', err.message); }
}
function nbaousLockMsg(name, inCount, out, when) {
  return ['🏀 ' + name + ' is locked in for NBA Over/Under (' + inCount + '/' + NBAOUS_MEMBERS.length + ' in).',
    out.length ? 'Still out: ' + out.join(', ') + '. Picks lock ' + when + '.' : 'Everyone is in! Picks reveal at ' + when + '.',
    '🔗 ' + NBAOUS_PAGE].join('\n');
}

if (firebaseReady) {
  const picksRef = nbaousRef('picks');
  picksRef.on('child_added', function(snap) { nbaousHandleLock(snap.key, snap.val()); });
  picksRef.on('child_changed', function(snap) { nbaousHandleLock(snap.key, snap.val()); });
  picksRef.on('child_removed', function(snap) { nbaousRef('notify/locks/' + snap.key).remove().catch(function() {}); });
  console.log('[NBA O/U] lock-in listener attached | season=' + NBAOUS_SEASON + ' | dryRun=' + BBQC_DRY_RUN);
}

// ═══════════════════════════════════════════════════════════════════
// 2026 MIDTERMS — GroupMe lock-in posts (same bot, same scheme as NBA O/U)
// ═══════════════════════════════════════════════════════════════════
const MIDTERMS_PAGE = 'gyou.in/midterms.html';
const midtermsRef = (p) => admin.database().ref('midterms/2026/' + p);

async function midtermsHandleLock(name, e) {
  if (!firebaseReady || !e || (e.ts || 0) < BBQC_BOOT) return; // skip backfill on connect
  try {
    const flag = midtermsRef('notify/locks/' + name);
    if ((await flag.get()).exists()) return;
    const [picksSnap, cfgSnap] = await Promise.all([midtermsRef('picks').get(), midtermsRef('config').get()]);
    const inNames = Object.keys(picksSnap.val() || {});
    const out = BBQC_MEMBERS.filter(function(m) { return inNames.indexOf(m) === -1; });
    const lockAt = (cfgSnap.val() || {}).lockAt || '2026-11-03T12:00:00Z';
    const when = new Date(lockAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) + ' ET';
    await flag.set(true);
    await feedAdd({ kind: 'locks', icon: '🗳️', who: name, t: name + ' locked in Midterms picks', s: inNames.length + ' of ' + BBQC_MEMBERS.length + ' in', url: 'midterms.html' });
    await sendPush({ topic: 'locks', names: BBQC_MEMBERS.filter(function(m) { return m !== name; }) },
      { title: '🔒 ' + name + ' is in', body: ['🗳️ ' + name + ' is locked in for the Midterms (' + inNames.length + '/' + BBQC_MEMBERS.length + ' in).',
        out.length ? 'Still out: ' + out.join(', ') + '. Picks lock ' + when + '.' : 'Everyone is in! Picks reveal at ' + when + '.'].join(' '), url: 'midterms.html', tag: 'midterms-lock' });
  } catch (err) { console.error('[Midterms] lock post error:', err.message); }
}

if (firebaseReady) {
  const picksRef = midtermsRef('picks');
  picksRef.on('child_added', function(snap) { midtermsHandleLock(snap.key, snap.val()); });
  picksRef.on('child_changed', function(snap) { midtermsHandleLock(snap.key, snap.val()); });
  picksRef.on('child_removed', function(snap) { midtermsRef('notify/locks/' + snap.key).remove().catch(function() {}); });
  console.log('[Midterms] lock-in listener attached | dryRun=' + BBQC_DRY_RUN);
}

// ═══════════════════════════════════════════════════════════════════
// PUSH NOTIFICATIONS — the installed app (sw.js) shows these
// Subscriptions: push/subs/<sha1 of endpoint> = {name, sub, topics, ua, at}
// Topics: clock (your draft pick), mine (your team cashes), all9s (every 9s cash),
//   sunday (Sunday board open, 30-min final call, your result), locks (someone locks in picks).
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (npx web-push generate-vapid-keys).
// Without them, sends are only logged.
// ═══════════════════════════════════════════════════════════════════
let webpush = null;
try { webpush = require('web-push'); } catch (e) { console.warn('[PUSH] web-push not installed'); }
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const pushReady = !!(webpush && VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://gyou.in', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
console.log('[PUSH] ' + (pushReady ? 'ready' : 'not configured (set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)'));
const pushKey = function(endpoint) { return require('crypto').createHash('sha1').update(String(endpoint)).digest('hex'); };
const PUSH_TOPICS = ['clock', 'mine', 'all9s', 'sunday', 'locks'];

/* Send to everyone who wants this topic, optionally only these names.
   msg = { title, body, url, tag } */
async function sendPush(opts, msg) {
  if (!firebaseReady) return { sent: 0 };
  const subs = (await admin.database().ref('push/subs').get()).val() || {};
  const targets = Object.entries(subs).filter(function(e) {
    const s = e[1];
    if (!s || !s.sub) return false;
    if (opts.endpoint) return s.sub.endpoint === opts.endpoint;
    if (opts.names && opts.names.indexOf(s.name) === -1) return false;
    if (opts.topic && !(s.topics && s.topics[opts.topic])) return false;
    return true;
  });
  if (!pushReady) { if (targets.length) console.log('[PUSH] (not configured) would send to ' + targets.map(function(t) { return t[1].name; }).join(', ') + ': ' + msg.title + ' · ' + msg.body); return { sent: 0, wouldSend: targets.length }; }
  const payload = JSON.stringify(msg);
  let sent = 0;
  await Promise.all(targets.map(async function(e) {
    try { await webpush.sendNotification(e[1].sub, payload, { TTL: 3600, urgency: 'high' }); sent++; }
    catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await admin.database().ref('push/subs/' + e[0]).remove().catch(function() {});
      else console.error('[PUSH] send error', err.statusCode || '', err.message);
    }
  }));
  return { sent: sent };
}
app.get('/push/key', function(req, res) { res.json({ publicKey: VAPID_PUBLIC_KEY || null }); });
app.post('/push/subscribe', async function(req, res) {
  try {
    const b = req.body || {};
    if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
    if (!b.sub || !b.sub.endpoint || !/^https:\/\//.test(b.sub.endpoint) || !b.sub.keys) return res.status(400).json({ error: 'bad subscription' });
    const topics = {}; PUSH_TOPICS.forEach(function(t) { topics[t] = !!(b.topics && b.topics[t]); });
    const name = String(b.name || '').slice(0, 40);
    await admin.database().ref('push/subs/' + pushKey(b.sub.endpoint)).set({ name: name, sub: { endpoint: b.sub.endpoint, keys: { p256dh: String(b.sub.keys.p256dh || ''), auth: String(b.sub.keys.auth || '') } }, topics: topics, ua: String(b.ua || '').slice(0, 120), at: Date.now() });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post('/push/unsubscribe', async function(req, res) {
  try { if (firebaseReady && req.body && req.body.endpoint) await admin.database().ref('push/subs/' + pushKey(req.body.endpoint)).remove(); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.post('/push/test', async function(req, res) {
  try {
    if (!req.body || !req.body.endpoint) return res.status(400).json({ error: 'endpoint required' });
    // Samples of each real notification, sent only to the device that asked.
    const SAMPLES = {
      basic: { title: '🔔 Notifications are on', body: "You'll hear about your picks and your cashes here.", url: 'index.html' },
      clock: { title: "🏈 You're on the clock", body: 'Pick 7 in the NFL 9s. Mark just took the Bills. (test)', url: 'nfl-9s.html?tab=draft' },
      cash: { title: '💰 You cashed $9', body: 'Chiefs Easy Way · KC 9, BUF 7 (test)', url: 'nfl-9s.html' },
      other: { title: '💰 Max cashes $9', body: 'Eagles Hard Way · PHI 19, DAL 10 (test)', url: 'nfl-9s.html' },
    };
    const m = SAMPLES[req.body.kind] || SAMPLES.basic;
    const r = await sendPush({ endpoint: req.body.endpoint }, Object.assign({ tag: 'test-' + (req.body.kind || 'basic') }, m));
    if (!pushReady) return res.status(503).json({ error: 'push is not set up on the server yet' });
    if (!r.sent) return res.status(404).json({ error: 'this device is not subscribed' });
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ═══════════════════════════════════════════════════════════════════
// NFL PLAYOFF FANTASY — GroupMe post for every draft pick
// Picks live at nflp/<slug>/picks/<index>. Posts go to the NFL group's own
// bot: set NFLP_GROUPME_BOT_ID. Without it, posts are only logged (dry run).
// Only the real league slug posts; ?slug=test leagues never do.
// ═══════════════════════════════════════════════════════════════════
const NFLP_SLUG = process.env.NFLP_SLUG || 'nflp27';
const NFLP_GROUPME_BOT_ID = process.env.NFLP_GROUPME_BOT_ID || '';
const NFLP_DRY_RUN = process.env.NFLP_DRY_RUN === 'true' || !NFLP_GROUPME_BOT_ID;
const NFLP_PAGE = 'gyou.in/nfl-playoffs.html';
const nflpRef = (p) => admin.database().ref('nflp/' + NFLP_SLUG + '/' + p);

function nflpPost(text) {
  if (NFLP_DRY_RUN) { console.log('[NFLP] (dry run) would post:\n' + text); return Promise.resolve(); }
  const body = JSON.stringify({ bot_id: NFLP_GROUPME_BOT_ID, text: text });
  return new Promise(function(resolve) {
    const req = https.request({ hostname: 'api.groupme.com', path: '/v3/bots/post', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, function(res) { res.resume(); res.on('end', resolve); });
    req.on('error', function(e) { console.error('[NFLP] GroupMe error:', e.message); resolve(); });
    req.write(body); req.end();
  });
}

function nflpSnake(order, rounds) {
  const seq = [];
  for (let r = 0; r < rounds; r++) (r % 2 === 0 ? order : order.slice().reverse()).forEach(function(o) { seq.push({ round: r + 1, owner: o }); });
  return seq;
}

async function nflpHandlePick(key, pick) {
  if (!firebaseReady || !pick || !pick.player || (pick.at || 0) < BBQC_BOOT) return; // skip backfill on connect
  try {
    const flag = nflpRef('notify/picks/' + key);
    if ((await flag.get()).exists()) return;
    const cfg = (await nflpRef('config').get()).val() || {};
    const order = (cfg.order && cfg.order.length ? cfg.order : cfg.owners) || [];
    const seq = nflpSnake(order, cfg.rounds || 12);
    const i = parseInt(key, 10);
    const p = pick.player;
    const lines = ['🏈 Pick ' + (i + 1) + ' (Rd ' + (seq[i] ? seq[i].round : '?') + '): ' + pick.owner + ' takes ' + p.name + ' (' + p.pos + ', ' + p.team + ')'];
    if (i + 1 >= seq.length) lines.push('That\'s the draft! Standings go live at Wild Card kickoff.');
    else {
      lines.push('⏰ On the clock: ' + seq[i + 1].owner);
      const next = seq.slice(i + 2, i + 4).map(function(x) { return x.owner; });
      if (next.length) lines.push('Up next: ' + next.join(', '));
    }
    lines.push('🔗 ' + NFLP_PAGE);
    await nflpPost(lines.join('\n'));
    await flag.set(true);
    if (i === 0) await feedAdd({ kind: 'draft', icon: '🏈', t: 'NFL Playoff Fantasy draft is underway', s: order.length + ' teams · ' + order[0] + ' picked first', url: 'nfl-playoffs.html' });
    await feedAdd({ kind: 'draft', icon: '🏈', who: pick.owner, t: pick.owner + ' took ' + p.name + ' (' + p.pos + ', ' + p.team + ')', s: 'Pick ' + (i + 1) + ' · NFL Playoff Fantasy' + (seq[i + 1] ? ' · ' + seq[i + 1].owner + ' is up' : ''), url: 'nfl-playoffs.html' });
    if (i + 1 >= seq.length) await feedAdd({ kind: 'draft', icon: '✅', t: 'NFL Playoff Fantasy draft is done', s: seq.length + ' picks · standings go live at Wild Card kickoff', url: 'nfl-playoffs.html' });
    if (seq[i + 1]) sendPush({ topic: 'clock', names: [seq[i + 1].owner] }, { title: "🏈 You're on the clock", body: 'Pick ' + (i + 2) + ' in NFL Playoff Fantasy. ' + pick.owner + ' just took ' + p.name + '.', url: 'nfl-playoffs.html', tag: 'nflp-clock' }).catch(function() {});
  } catch (err) { console.error('[NFLP] pick post error:', err.message); }
}

if (firebaseReady) {
  const picksRef = nflpRef('picks');
  picksRef.on('child_added', function(snap) { nflpHandlePick(snap.key, snap.val()); });
  picksRef.on('child_removed', function(snap) { nflpRef('notify/picks/' + snap.key).remove().catch(function() {}); });
  console.log('[NFLP] draft pick listener attached | slug=' + NFLP_SLUG + ' | dryRun=' + NFLP_DRY_RUN);
}

// ═══════════════════════════════════════════════════════════════════
// NBA PLAYOFF POINTS — draft alerts, the clock, automatic picks, play-in results,
// and every playoff game's points. All in nba-draft-server.js; rules shared with the page.
// ═══════════════════════════════════════════════════════════════════
if (firebaseReady) {
  const nbaDraft = require('./nba-draft-server.js')({
    ref: function(p) { return admin.database().ref('nba_playoffs/drafts/' + p); },
    sendPush: sendPush, feedOnce: feedOnce,
    setDash: function(id, sum) { return admin.database().ref('dash/' + id).set(Object.assign({ at: Date.now() }, sum)); },
    getJSON: async function(u) {
      const x = new URL(u), r = await httpsGet(x.hostname, x.pathname + x.search, { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' });
      if (r.status !== 200) throw new Error('ESPN ' + r.status);
      return JSON.parse(r.body);
    },
  });
  nbaDraft.minute();
  cron.schedule('* * * * *', nbaDraft.minute);
  console.log('[NBA draft] watching');
}

// ═══════════════════════════════════════════════════════════════════
// NFL PLAYOFF 9s — GroupMe posts for every draft pick and every cash
// State: nfl9s/<slug>/{config, picks, fixes}. While playoff games are on,
// the server polls ESPN, runs nfl-9s-engine.js (the same engine the page
// uses), and posts each new cash once (flags at nfl9s/<slug>/notify).
// Posts go to the 9s group's bot: set N9_GROUPME_BOT_ID. Without it,
// posts are only logged (dry run). Only the real pool slug posts.
// ═══════════════════════════════════════════════════════════════════
const NINES = require('./nfl-9s-engine.js');
const NFLP_ENGINE = require('./nfl-playoffs-scoring.js');
const N9_SLUG = process.env.N9_SLUG || '9s27';
const N9_GROUPME_BOT_ID = process.env.N9_GROUPME_BOT_ID || '';
const N9_DRY_RUN = process.env.N9_DRY_RUN === 'true' || !N9_GROUPME_BOT_ID;
const N9_PAGE = 'gyou.in/nfl-9s.html';
const n9Ref = (p) => admin.database().ref('nfl9s/' + N9_SLUG + '/' + p);
const N9_NAMES = { ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears', CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers', HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LAC: 'Chargers', LAR: 'Rams', LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants', NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers', TEN: 'Titans', WSH: 'Commanders' };
const n9Name = function(t) { return N9_NAMES[t] || t; };
const n9Money = function(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); };
const n9Key = function(id) { return String(id).replace(/[.#$/[\]]/g, '_'); };

function n9Post(text) {
  if (N9_DRY_RUN) { console.log('[N9] (dry run) would post:\n' + text); return Promise.resolve(); }
  const body = JSON.stringify({ bot_id: N9_GROUPME_BOT_ID, text: text });
  return new Promise(function(resolve) {
    const req = https.request({ hostname: 'api.groupme.com', path: '/v3/bots/post', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, function(res) { res.resume(); res.on('end', resolve); });
    req.on('error', function(e) { console.error('[N9] GroupMe error:', e.message); resolve(); });
    req.write(body); req.end();
  });
}
const n9Arr = function(v) { if (!v) return []; if (Array.isArray(v)) return v.filter(Boolean); return Object.keys(v).sort(function(a, b) { return a - b; }).map(function(k) { return v[k]; }).filter(Boolean); };

// ── Draft picks ──
async function n9HandlePick(key, pick) {
  if (!firebaseReady || !pick || !pick.team || (pick.at || 0) < BBQC_BOOT) return; // skip backfill on connect
  try {
    const flag = n9Ref('notify/picks/' + key);
    if ((await flag.get()).exists()) return;
    const cfg = (await n9Ref('config').get()).val() || {};
    const order = (cfg.order && cfg.order.length ? cfg.order : cfg.owners) || [];
    const seq = NINES.snake(order, (cfg.teams || []).length);
    const i = parseInt(key, 10);
    const lines = ['🏈 Pick ' + (i + 1) + ' (Rd ' + (seq[i] ? seq[i].round : '?') + '): ' + pick.owner + ' takes the ' + n9Name(pick.team)];
    if (i + 1 >= seq.length) lines.push("That's the draft! Every 9 cashes from Wild Card kickoff.");
    else {
      lines.push('⏰ On the clock: ' + seq[i + 1].owner);
      const next = seq.slice(i + 2, i + 4).map(function(x) { return x.owner; });
      if (next.length) lines.push('Up next: ' + next.join(', '));
    }
    lines.push('🔗 ' + N9_PAGE);
    await n9Post(lines.join('\n'));
    await flag.set(true);
    if (i === 0) await feedAdd({ kind: 'draft', icon: '💰', t: 'NFL Playoff 9s draft is underway', s: order.length + ' players · ' + order[0] + ' picked first', url: 'nfl-9s.html' });
    if (i + 1 >= seq.length) await feedAdd({ kind: 'draft', icon: '✅', t: 'NFL Playoff 9s draft is done', s: seq.length + ' teams taken · every 9 cashes from Wild Card kickoff', url: 'nfl-9s.html' });
    await feedAdd({ kind: 'draft', icon: '💰', who: pick.owner, t: pick.owner + ' took the ' + n9Name(pick.team), s: 'Pick ' + (i + 1) + ' · NFL Playoff 9s' + (seq[i + 1] ? ' · ' + seq[i + 1].owner + ' is up' : ''), url: 'nfl-9s.html' });
    if (seq[i + 1]) sendPush({ topic: 'clock', names: [seq[i + 1].owner] }, { title: "🏈 You're on the clock", body: 'Pick ' + (i + 2) + ' in the NFL 9s. ' + pick.owner + ' just took the ' + n9Name(pick.team) + '.', url: 'nfl-9s.html?tab=draft', tag: 'n9-clock' }).catch(function() {});
  } catch (err) { console.error('[N9] pick post error:', err.message); }
}
if (firebaseReady) {
  const n9Picks = n9Ref('picks');
  n9Picks.on('child_added', function(snap) { n9HandlePick(snap.key, snap.val()); });
  n9Picks.on('child_removed', function(snap) { n9Ref('notify/picks/' + snap.key).remove().catch(function() {}); });
  console.log('[N9] draft pick listener attached | slug=' + N9_SLUG + ' | dryRun=' + N9_DRY_RUN);
}

// ── Scores ──
const n9 = { summaries: {}, weeks: {}, season: null, lastFetch: 0, busy: false };
async function n9Espn(path) {
  const r = await httpsGet('site.api.espn.com', '/apis/site/v2/sports/football/nfl' + path, { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' });
  if (r.status !== 200) throw new Error('ESPN ' + r.status + ' ' + path);
  return JSON.parse(r.body);
}
async function n9FetchWeeks(season) {
  if (n9.season !== season) { n9.summaries = {}; n9.weeks = {}; n9.season = season; }
  for (const rd of NINES.ROUNDS) {
    const schedule = NFLP_ENGINE.parseScoreboard(await n9Espn('/scoreboard?seasontype=3&week=' + rd.week + '&dates=' + season));
    const games = [];
    for (const g of schedule) {
      if (g.state === 'pre') continue;
      const cached = n9.summaries[g.id];
      if (cached && cached.state === 'post' && g.state === 'post') { games.push(cached); continue; }
      try {
        const parsed = NFLP_ENGINE.parseGame(await n9Espn('/summary?event=' + g.id));
        n9.summaries[g.id] = { id: parsed.id, state: parsed.state, teams: parsed.teams, feed: parsed.feed };
        games.push(n9.summaries[g.id]);
      } catch (e) { console.warn('[N9] summary', g.id, e.message); if (cached) games.push(cached); }
    }
    n9.weeks[rd.week] = { schedule: schedule, games: games };
  }
  n9.lastFetch = Date.now();
  return n9.weeks;
}
function n9Compute(cfg, picks, fixes, weeks) {
  const teamOwner = {}; picks.forEach(function(p) { teamOwner[p.team] = p.owner; });
  const cash = NINES.allCashes(weeks, fixes || {});
  const sb = weeks[5] && weeks[5].schedule;
  const seasonOver = !!(sb && sb.length && sb.every(function(g) { return g.state === 'post'; }));
  const L = NINES.ledger({ events: cash.events, owners: cfg.owners || [], teamOwner: teamOwner, buyIn: cfg.buyIn == null ? 25 : cfg.buyIn, pcts: cfg.pcts, seasonOver: seasonOver });
  return { cash: cash, L: L, seasonOver: seasonOver };
}
function n9CashMsg(x, L, cfg) {
  if (x.kind === 'sweep') return '🧹 That\'s the Super Bowl. ' + x.owner + ' cashed last, so takes the rest of pot ' + x.pot + ': ' + n9Money(x.amount) + '.';
  const K = { easy: 'EASY WAY', hard: 'HARD WAY', final: 'FINAL WAY' };
  const pct = (cfg.pcts && cfg.pcts[x.kind]) || NINES.KINDS[x.kind].pct;
  const lines = [];
  lines.push('💰 ' + K[x.kind] + ' · ' + n9Name(x.team) + (x.kind === 'final' ? ' finish on ' : ' on ') + x.score);
  lines.push(x.team + ' ' + x.score + ', ' + x.opp + ' ' + x.oppScore + ' · ' + (x.kind === 'final' ? 'Final' : x.when) + ' · ' + (x.round ? x.round.label : '') + (x.how && x.kind !== 'final' ? '\n' + x.how : ''));
  if (x.short) lines.push(x.owner + ' cashes ' + n9Money(x.amount) + ', the rest of pot ' + x.pot + ' (' + pct + '% would be ' + n9Money(x.want) + ')');
  else lines.push(x.owner + ' cashes ' + n9Money(x.amount) + ' (' + pct + '%)');
  const nextPot = L.pots[x.pot];   // pots are numbered from 1, so this is the one after x.pot
  if (x.emptied && nextPot && nextPot.refunded) lines.push('🏁 That empties pot ' + x.pot + ', and the season\'s over: no re-buy.');
  else if (x.emptied) lines.push('🔄 Pot ' + x.pot + ' is empty. Everyone re-buys $' + L.buyIn + ' for pot ' + (x.pot + 1) + '.');
  else lines.push('🏦 Pot ' + x.pot + ': ' + n9Money(x.potLeft) + ' left');
  lines.push('🔗 ' + N9_PAGE);
  return lines.join('\n');
}
function n9StandingsMsg(L) {
  const sgn = function(n) { return n === 0 ? '$0' : (n > 0 ? '+' : '-') + n9Money(Math.abs(n)); };
  return ['🏁 Final 9s standings (' + L.charged + ' pot' + (L.charged === 1 ? '' : 's') + ' × $' + L.buyIn + ')']
    .concat(L.standings.map(function(s, i) { return (i + 1) + '. ' + s.owner + ' ' + sgn(s.net) + ' (' + s.count + ' cash' + (s.count === 1 ? '' : 'es') + ')'; }))
    .concat(['🔗 ' + N9_PAGE]).join('\n');
}
// Push: the casher hears "you cashed"; everyone else in the pool who wants every cash hears about it too.
async function n9PushCash(x, cfg) {
  const K = { easy: 'Easy Way', hard: 'Hard Way', final: 'Final Way' };
  const what = x.kind === 'sweep' ? 'last to cash, the rest of pot ' + x.pot : n9Name(x.team) + ' ' + K[x.kind] + ' · ' + x.team + ' ' + x.score + ', ' + x.opp + ' ' + x.oppScore;
  const tag = 'n9-' + n9Key(x.id);
  await sendPush({ topic: 'mine', names: [x.owner] }, { title: '💰 You cashed ' + n9Money(x.amount), body: what, url: 'nfl-9s.html', tag: tag });
  const others = (cfg.owners || []).filter(function(o) { return o !== x.owner; });
  if (others.length) await sendPush({ topic: 'all9s', names: others }, { title: '💰 ' + x.owner + ' cashes ' + n9Money(x.amount), body: what, url: 'nfl-9s.html', tag: tag });
}
// Home dashboard summary (same shape nfl-9s.html sends via GAYI.report), so the
// dashboard stays live through games even when nobody has the 9s page open.
async function n9Dash(r) {
  const L = r.L, over = r.seasonOver;
  const m2 = function(n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  const sum = { title: 'NFL Playoff 9s', href: 'nfl-9s.html', status: over ? 'final' : 'live',
    line: over ? 'Season over' : 'Pot ' + L.current.no + ': ' + m2(L.current.remaining) + ' left', unit: 'net',
    rows: L.standings.map(function(x, i) { return { name: x.owner, rank: i + 1, net: x.net, value: (x.net >= 0 ? '+' : '-') + m2(Math.abs(x.net)), note: x.count ? x.count + ' cash' + (x.count === 1 ? '' : 'es') : '' }; }) };
  const key = JSON.stringify(sum);
  if (key === n9.dashKey) return;
  sum.at = Date.now();
  await admin.database().ref('dash/nfl-9s').set(sum);
  n9.dashKey = key;
}
async function n9Tick(force) {
  if (!firebaseReady || n9.busy) return { skipped: true };
  n9.busy = true;
  try {
    const cfg = (await n9Ref('config').get()).val();
    if (!cfg || cfg.status === 'setup') return { skipped: 'setup' };
    // Only hit ESPN when something could be happening: a game live, one due to start, or every 15 minutes.
    const now = Date.now();
    const sched = [].concat.apply([], Object.values(n9.weeks).map(function(w) { return w.schedule || []; }));
    const hot = sched.some(function(g) { return g.state === 'in' || (g.state === 'pre' && new Date(g.date).getTime() - now < 10 * 60 * 1000 && now - new Date(g.date).getTime() < 6 * 3600 * 1000); });
    if (!force && !hot && now - n9.lastFetch < 15 * 60 * 1000) return { skipped: 'quiet' };
    const weeks = await n9FetchWeeks(cfg.espnSeason || 2026);
    const picks = n9Arr((await n9Ref('picks').get()).val());
    if (!picks.length) return { skipped: 'no picks' };
    const fixes = (await n9Ref('fixes').get()).val() || {};
    const r = n9Compute(cfg, picks, fixes, weeks);
    if (cfg.status !== 'drafting') await n9Dash(r).catch(function(e) { console.error('[N9] dash error:', e.message); });
    const notify = (await n9Ref('notify').get()).val() || {};
    const flags = notify.cashes || {};
    const due = r.L.cashes.filter(function(x) { return x.owner && (x.amount > 0 || x.kind === 'sweep') && !flags[n9Key(x.id)]; });
    // First run for a pool: mark what's already happened as posted, so a deploy mid-playoffs doesn't replay it.
    if (!notify.seeded) {
      const upd = { seeded: true };
      due.forEach(function(x) { upd['cashes/' + n9Key(x.id)] = true; });
      if (r.seasonOver) upd.final = true;
      await n9Ref('notify').update(upd);
      return { seeded: due.length };
    }
    for (const x of due) {
      await n9Post(n9CashMsg(x, r.L, cfg));
      await n9Ref('notify/cashes/' + n9Key(x.id)).set(true);
      await feedAdd({ kind: 'cash', icon: '💰', who: x.owner, t: x.owner + ' cashed ' + n9Money(x.amount),
        s: x.kind === 'sweep' ? 'Last to cash: the rest of pot ' + x.pot : n9Name(x.team) + ' ' + ({ easy: 'Easy Way', hard: 'Hard Way', final: 'Final Way' })[x.kind] + ' · ' + x.team + ' ' + x.score + ', ' + x.opp + ' ' + x.oppScore, url: 'nfl-9s.html' });
      await n9PushCash(x, cfg).catch(function(e) { console.error('[N9] push error:', e.message); });
    }
    if (r.seasonOver && !notify.final) {
      await n9Post(n9StandingsMsg(r.L)); await n9Ref('notify/final').set(true);
      const top = r.L.standings[0];
      if (top) await feedAdd({ kind: 'result', icon: '🏁', t: 'NFL Playoff 9s final', s: top.owner + ' wins, ' + (top.net >= 0 ? '+' : '-') + n9Money(Math.abs(top.net)), url: 'nfl-9s.html' });
    }
    return { posted: due.length, cashes: r.L.cashes.length };
  } catch (e) {
    console.error('[N9] tick error:', e.message);
    return { error: e.message };
  } finally { n9.busy = false; }
}
// Every minute in January and February (ET); quiet minutes cost nothing.
cron.schedule('* * * * *', function() { const m = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', month: 'numeric' }); if (m === '1' || m === '2') n9Tick(false); }, ET_TZ);
app.post('/nfl9s/refresh', async function(req, res) { res.json(await n9Tick(true)); });
// What the server sees: cashes, pot and standings (no posting).
app.get('/nfl9s/status', async function(req, res) {
  try {
    if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
    const cfg = (await n9Ref('config').get()).val() || {};
    const picks = n9Arr((await n9Ref('picks').get()).val());
    const fixes = (await n9Ref('fixes').get()).val() || {};
    if (!n9.lastFetch || Date.now() - n9.lastFetch > 60 * 1000) await n9FetchWeeks(cfg.espnSeason || 2026);
    const r = n9Compute(cfg, picks, fixes, n9.weeks);
    res.json({ slug: N9_SLUG, dryRun: N9_DRY_RUN, seasonOver: r.seasonOver, pot: r.L.current, standings: r.L.standings,
      cashes: r.L.cashes.map(function(x) { return { id: x.id, kind: x.kind, team: x.team, owner: x.owner, score: x.score, when: x.when, amount: x.amount, pot: x.pot, potLeft: x.potLeft }; }),
      pending: r.cash.pending.map(function(p) { return { team: p.team, score: p.score, when: p.when }; }) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── Standings: ESPN regular-season W-L → nba_ous/<season>/standings ─
// Pulled every 15 min through the evening game window (pages subscribe, so
// they update live), plus a 3am ET pull that also writes the finished day to
// history/<date>, one point per day for the points race.
const NBAOUS_ESPN_SEASON = process.env.NBAOUS_ESPN_SEASON || '2027'; // ESPN keys a season by its ending year
async function nbaousFetchStandings() {
  const r = await httpsGet('site.api.espn.com', '/apis/v2/sports/basketball/nba/standings?season=' + NBAOUS_ESPN_SEASON + '&seasontype=2', { 'Accept': 'application/json' });
  if (r.status !== 200) throw new Error('ESPN standings HTTP ' + r.status);
  const teams = {};
  (JSON.parse(r.body).children || []).forEach(function(c) {
    ((c.standings || {}).entries || []).forEach(function(e) {
      const stat = function(n) { return ((e.stats || []).find(function(s) { return s.name === n; }) || {}).value || 0; };
      teams[e.team.abbreviation] = [stat('wins'), stat('losses')];
    });
  });
  if (Object.keys(teams).length !== 30) throw new Error('ESPN returned ' + Object.keys(teams).length + ' teams');
  return teams;
}
async function nbaousStandingsJob(snapshotDate) {
  if (!firebaseReady) return { error: 'Firebase not initialized' };
  try {
    const teams = await nbaousFetchStandings();
    await nbaousRef('standings').set({ teams: teams, updatedAt: Date.now() });
    const played = Object.values(teams).some(function(t) { return t[0] + t[1] > 0; });
    if (snapshotDate && played) await nbaousRef('history/' + snapshotDate).set(teams);
    return { ok: true, snapshot: snapshotDate && played ? snapshotDate : null };
  } catch (e) {
    console.error('[NBA O/U] standings pull failed:', e.message);
    return { error: e.message };
  }
}
// NBA regular season runs mid-Oct → mid-Apr; stay quiet in the offseason.
const nbaousInSeason = function() { const m = new Date().getMonth() + 1; return m >= 10 || m <= 4; };
// ET date of the day that just finished (the 3am pull belongs to yesterday).
const nbaousYesterdayET = function() { return new Date(Date.now() - 12 * 3600 * 1000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); };

cron.schedule('*/15 18-23,0-1 * * *', function() { if (nbaousInSeason()) nbaousStandingsJob(null); }, ET_TZ);
cron.schedule('0 3 * * *', async function() {
  if (!nbaousInSeason()) return;
  console.log('[NBA O/U] nightly standings + snapshot:', JSON.stringify(await nbaousStandingsJob(nbaousYesterdayET())));
}, ET_TZ);
if (firebaseReady && nbaousInSeason()) nbaousStandingsJob(null); // fresh numbers on boot

// Manual pull, e.g. POST /nba-ous/refresh?snapshot=2026-10-21 to backfill a day.
app.post('/nba-ous/refresh', async function(req, res) {
  const snap = /^\d{4}-\d{2}-\d{2}$/.test(req.query.snapshot || '') ? req.query.snapshot : null;
  res.json(await nbaousStandingsJob(snap));
});

// ═══════════════════════════════════════════════════════════════════
// THE BERNIE BET — final-day countdown posts (Sunday Bets bot)
// ═══════════════════════════════════════════════════════════════════
// bernie.html counts down to midnight ET starting Oct 22, 2026. Posts at 24h
// left, then every 6 hours from 8am ET on the last day (each with an absurd-but-true
// Bernie fact), then a deadline post at zero that sends people to the page;
// the server can't know the outcome, so it never declares a winner.
// Each post is flagged at bernie_bet/notify/<id> so redeploys don't repeat it.
// A post missed while the server was down goes out on boot only if it's under
// 2 hours late, so a restart never dumps a backlog.
const BERNIE_END = new Date('2026-10-22T04:00:00Z'); // midnight ET, Oct 22
const BERNIE_LATE_MS = 2 * 3600 * 1000;
const BERNIE_LINK = '🔗 gyou.in/bernie.html';
const bernieAt = function(hoursLeft) { return new Date(BERNIE_END.getTime() - hoursLeft * 3600 * 1000); };
const BERNIE_POSTS = [
  { id: 'h24', at: bernieAt(24), text: ['☠️ THE BERNIE BET: 24 HOURS REMAIN ☠️', '',
    'October 22, 2016. Max and Andrew shake on $100 and one question: will Bernie Sanders still be alive in ten years?', '',
    '3,651 days down. One to go.', '',
    'Bernie is 85. The actuarial tables give him a 99.97% chance of seeing midnight. But actuarial tables have been wrong before.', '',
    'At 12:00am ET Thursday, it\'s over. One man collects. One man pays.', '',
    '🕯️ Watch the final countdown: gyou.in/bernie.html'] },
  { id: 'h16', at: bernieAt(16), text: ['☠️ BERNIE WATCH · 16 HOURS REMAIN', '',
    'Absurd but true: in 1987, Bernie Sanders released a folk album called "We Shall Overcome." He does not sing on it. He talks.', '',
    'Somewhere, that album is playing. Somewhere, Max and Andrew are refreshing.', '',
    '⏳ Bet ends 12:00am ET tonight', BERNIE_LINK] },
  { id: 'h10', at: bernieAt(10), text: ['☠️ BERNIE WATCH · 10 HOURS REMAIN', '',
    'Absurd but true: Bernie\'s first-ever election win was the 1981 Burlington mayor\'s race. He won by 10 votes. Ten.', '',
    'A decade-long bet. $100 on the line. It could come down to the wire, and Bernie knows all about the wire.', '',
    '⏳ 10 hours left', BERNIE_LINK] },
  { id: 'h4', at: bernieAt(4), text: ['☠️ BERNIE WATCH · 4 HOURS REMAIN', '',
    'Absurd but true: in 2016, a small bird landed on Bernie\'s podium mid-speech in Portland. The crowd went berserk. The internet named it Birdie Sanders.', '',
    'Max, Andrew: no bird can save you now. Only time.', '',
    '⏳ Bet ends at midnight ET', BERNIE_LINK] },
  { id: 'end', at: BERNIE_END, text: ['⏰ IT\'S MIDNIGHT. IT\'S OVER. IS HE DEAD?', '',
    'Ten years. 3,652 days. One question.', '',
    'Check the proof of life, then Max and Andrew settle up:', BERNIE_LINK] },
];
async function bernieSend(post) {
  if (!firebaseReady) return;
  try {
    const flag = admin.database().ref('bernie_bet/notify/' + post.id);
    if ((await flag.get()).exists()) return;
    await bbqcPost(post.text.join('\n'));
    await flag.set(new Date().toISOString());
    console.log('[Bernie] posted ' + post.id);
  } catch (e) { console.error('[Bernie] post ' + post.id + ' failed:', e.message); }
}
if (firebaseReady) {
  BERNIE_POSTS.forEach(function(post) {
    const wait = post.at.getTime() - Date.now();
    if (wait > 0) setTimeout(function() { bernieSend(post); }, wait);
    else if (-wait < BERNIE_LATE_MS) bernieSend(post); // missed while the server was down
  });
  const upcoming = BERNIE_POSTS.filter(function(p) { return p.at.getTime() > Date.now(); }).map(function(p) { return p.id; });
  if (upcoming.length) console.log('[Bernie] scheduled: ' + upcoming.join(', ') + ' | dryRun=' + BBQC_DRY_RUN);
}
// Preview every post's text and send time.
app.get('/bernie/preview', function(req, res) {
  res.type('text').send(BERNIE_POSTS.map(function(p) {
    return '── ' + p.id + ' @ ' + p.at.toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' ET ──\n' + p.text.join('\n');
  }).join('\n\n'));
});

// ── Timed posts: 11am ET reminder + 1pm ET reveal (Sundays) ───────
// Post the reminder once for a board (who's in / still out, when picks close).
async function bbqcDoReminder(id, w) {
  const notifyRef = bbqcRef('notify/' + id);
  if ((await notifyRef.child('reminder').get()).val()) return;
  const inNames = Object.keys(w.picks || {}).filter(function(n) { return n !== w.house; });
  const missing = BBQC_MEMBERS.filter(function(m) { return m !== w.house && inNames.indexOf(m) === -1; });
  const hm = bbqcRevealHM(w);
  const msg = ['⏰ Last call — Sunday Bets ' + (w.title || ''),
    'Picks close at ' + bbqcFmtTime(hm.h, hm.m) + ', then everything reveals.',
    w.house ? ('🏠 Backstop: ' + w.house) : '',
    inNames.length ? ('✅ In: ' + inNames.join(', ')) : '',
    missing.length ? ('🕐 Still out: ' + missing.join(', ')) : '🎉 Everyone is in!',
    '', '🔗 ' + BBQC_PAGE].filter(Boolean).join('\n');
  await bbqcPost(msg);
  await notifyRef.child('reminder').set(true);
  console.log('[BBQC] reminder posted for ' + (w.title || id));
}
// Final call, 30 min before the reveal: GroupMe names who's still out, and their phones get a nudge.
async function bbqcDoFinalCall(id, w) {
  const notifyRef = bbqcRef('notify/' + id);
  if ((await notifyRef.child('finalcall').get()).val()) return;
  await notifyRef.child('finalcall').set(true);
  const out = bbqcStillOut(w);
  if (!out.length) return;   // everyone's in: nothing to chase
  await feedAdd({ kind: 'sunday', icon: '🚨', t: 'Final call: Sunday picks close in 30 minutes', s: 'Still out: ' + out.join(', '), url: 'sunday-bets.html' });
  await bbqcPost(['🚨 Final call — Sunday Bets ' + (w.title || ''), 'Picks close in 30 minutes (' + bbqcRevealLabel(w) + ').',
    '🕐 Still out: ' + out.join(', '), '', '🔗 ' + BBQC_PAGE].join('\n'));
  await sendPush({ topic: 'sunday', names: out }, { title: '🚨 30 minutes to get your Sunday picks in', body: 'Picks close at ' + bbqcRevealLabel(w) + ', then everything reveals.', url: 'sunday-bets.html', tag: 'bbqc-final-' + id })
    .catch(function(e) { console.error('[BBQC] final-call push error:', e.message); });
  console.log('[BBQC] final call posted for ' + (w.title || id));
}
// Post the reveal (what's on the line + money on the line) once and lock the board.
async function bbqcDoReveal(id, w) {
  const notifyRef = bbqcRef('notify/' + id);
  if ((await notifyRef.child('reveal').get()).val()) return;
  await bbqcPost(bbqcOnTheLineMsg(w));            // #1 what's on the line (per bet + $)
  try { const tot = bbqcMatchups(w).pairs.reduce(function(t, x) { return t + x.total; }, 0);
    await feedAdd({ kind: 'sunday', icon: '🎯', t: (w.title || 'Sunday Bets') + ' revealed', s: '$' + tot + ' riding across the board', url: 'sunday-bets.html' }); } catch (e) {}
  const ml = bbqcMoneyLineMsg(w);                 // #2 money on the line (matchups + exposure)
  if (ml) await bbqcPost(ml);
  await notifyRef.child('reveal').set(true);
  await bbqcRef('weeks/' + id + '/status').set('locked'); // auto-lock so the site reveals too
  console.log('[BBQC] reveal posted + board locked for ' + (w.title || id));
}
// Manual "do it now" jobs behind the /bbqc/reminder and /bbqc/reveal endpoints
// (no time gate — fire for any open board dated today ET).
async function bbqcReminderJob() {
  if (!firebaseReady) return;
  const today = bbqcTodayET(), weeks = (await bbqcRef('weeks').get()).val() || {};
  for (const [id, w] of Object.entries(weeks)) if (w && w.status === 'open' && w.date === today) await bbqcDoReminder(id, w);
}
async function bbqcRevealJob() {
  if (!firebaseReady) return;
  const today = bbqcTodayET(), weeks = (await bbqcRef('weeks').get()).val() || {};
  for (const [id, w] of Object.entries(weeks)) if (w && w.status === 'open' && w.date === today) await bbqcDoReveal(id, w);
}
async function bbqcSlateJob() {
  if (!firebaseReady) return;
  const weeks = (await bbqcRef('weeks').get()).val() || {};
  for (const [id, w] of Object.entries(weeks)) await bbqcTrySlate(id, w);
}
// Unified scheduler: runs often and fires each board's slate / reminder / reveal
// when its OWN date + time arrive — works any weekday (Sunday, Thanksgiving
// Thursday, a Monday nighter). Idempotent via notify flags.
async function bbqcTick() {
  if (!firebaseReady) return;
  const now = Date.now(), today = bbqcTodayET();
  const weeks = (await bbqcRef('weeks').get()).val() || {};
  for (const [id, w] of Object.entries(weeks)) {
    if (!w || w.status !== 'open') continue;
    await bbqcTrySlate(id, w);              // slate: only inside its 10pm-night-before → reveal window
    if (w.date !== today) continue;         // reminder/reveal only on the board's game day
    const t = bbqcBoardTimes(w);
    const notify = (await bbqcRef('notify/' + id).get()).val() || {};
    if (now >= t.reminder && now < t.finalCall && !notify.reminder) await bbqcDoReminder(id, w);
    if (now >= t.finalCall && now < t.reveal && !notify.finalcall) await bbqcDoFinalCall(id, w);
    if (now >= t.reveal && !notify.reveal) await bbqcDoReveal(id, w);
  }
}
cron.schedule('*/2 * * * *', bbqcTick, ET_TZ); // every 2 min: per-board slate/reminder/reveal by its own date + time

// Manual triggers for testing (dry-run unless BBQC_GROUPME_BOT_ID is set).
app.post('/bbqc/slate', async function(req, res) { await bbqcSlateJob(); res.json({ ok: true, dryRun: BBQC_DRY_RUN }); });
app.post('/bbqc/reminder', async function(req, res) { await bbqcReminderJob(); res.json({ ok: true, dryRun: BBQC_DRY_RUN }); });
app.post('/bbqc/reveal', async function(req, res) { await bbqcRevealJob(); res.json({ ok: true, dryRun: BBQC_DRY_RUN }); });
app.get('/bbqc/preview/:weekId', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  const w = (await bbqcRef('weeks/' + req.params.weekId).get()).val();
  if (!w) return res.status(404).json({ error: 'week not found' });
  const weeks = (await bbqcRef('weeks').get()).val() || {};
  res.json({ dryRun: BBQC_DRY_RUN, slate: bbqcSlateMsg(w), onTheLine: bbqcOnTheLineMsg(w),
    moneyLine: bbqcMoneyLineMsg(w), live: bbqcLiveMsg(w, bbqcGradedIds(w)), final: bbqcFinalMsg(w, weeks) });
});

// ── WebSocket ─────────────────────────────────────────────────────
const clients = {};
function broadcast(slug, msg) {
  if (!clients[slug]) return;
  const str = JSON.stringify(msg);
  clients[slug].forEach(function(ws) { if (ws.readyState === WebSocket.OPEN) ws.send(str); });
}

// ══════════════════════════════════════════════════════════════════
// ROUTES — all functions defined above before any routes
// ══════════════════════════════════════════════════════════════════

app.get('/health', function(req, res) { res.json({ ok: true, service: 'golf', firebaseReady: firebaseReady }); });

// NBA: scrape only, no Firebase
app.get('/nba/scrape-only', async function(req, res) {
  const result = await fetchNBAScores();
  if (result.error) return res.status(502).json(result);
  res.json({ playerCount: Object.keys(result.players).length, sample: Object.entries(result.players).slice(0, 10), updated: result.updated });
});

// NBA: debug raw BBRef
app.get('/nba/debug', async function(req, res) {
  try {
    const r = await httpsGet('www.basketball-reference.com', '/playoffs/NBA_2026_totals.html', {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
      'Referer': 'https://www.basketball-reference.com/playoffs/',
    });
    const body = r.body;
    let sampleRow = 'none found';
    const rows = body.split('<tr');
    for (const row of rows) {
      if (row.includes('data-stat="player"') && row.includes('data-stat="pts"') && !row.includes('>Player<')) {
        sampleRow = row.slice(0, 1200);
        break;
      }
    }
    res.json({ status: r.status, bodyLength: body.length, hasPlayerStat: body.includes('data-stat="player"'), hasPtsStat: body.includes('data-stat="pts"'), hasFullTable: body.includes('class="full_table"'), sampleRow: sampleRow });
  } catch(e) { res.json({ error: e.message }); }
});

// NBA: push to Firebase — GET works from browser tab directly
app.get('/nba/push', async function(req, res) {
  const result = await pushNBAToFirebase();
  if (result.error) return res.status(502).json(result);
  res.json(result);
});

app.post('/nba/push', async function(req, res) {
  const result = await pushNBAToFirebase();
  if (result.error) return res.status(502).json(result);
  res.json(result);
});

// NBA: refresh live scores only — NO snapshot written (manual refresh from frontend)
app.get('/nba/refresh-only', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  const roundStart = await getRoundStart();
  const [scoreData, injuredList, seriesResult] = await Promise.all([
    fetchNBAScores(),
    fetchNBAInjuries(),
    getSeriesStandings(roundStart),
  ]);
  if (scoreData.error) return res.status(502).json(scoreData);
  try {
    const db = admin.database();
    const now = new Date().toISOString();
    const sanitizedPlayers = {};
    Object.keys(scoreData.players).forEach(function(name) {
      sanitizedPlayers[normalizeName(name)] = scoreData.players[name];
    });
    // Merge eliminated — never remove a team once they've been knocked out
    const existingSnap = await db.ref('nba26_live/scores/eliminated').get();
    const existingElim = existingSnap.exists() ? (existingSnap.val() || []) : [];
    const mergedElim = [...new Set([...existingElim, ...(seriesResult.eliminated || [])])];

    await db.ref('nba26_live/scores').set({
      players: sanitizedPlayers,
      eliminated: mergedElim,
      injuredMap: injuredList || {},
      seriesStandings: seriesResult.standings || {},
      seriesWins: seriesResult.winsMap || {},
      playingToday: seriesResult.playingToday || [],
      updated: now,
    });
    // No snapshot write — chart data stays cron-only
    console.log('NBA refresh-only complete — ' + Object.keys(scoreData.players).length + ' players');
    res.json({ ok: true, players: Object.keys(scoreData.players).length, updated: now });
  } catch(e) {
    console.error('Firebase refresh-only error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// NBA: set/get round start date (commissioner only)
app.post('/nba/config/round-start', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  const { date } = req.body;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Invalid date — use YYYY-MM-DD' });
  try {
    await admin.database().ref('nba26_live/config/roundStart').set(date);
    console.log('Round start set to:', date);
    res.json({ ok: true, roundStart: date });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/nba/config', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  try {
    const snap = await admin.database().ref('nba26_live/config').get();
    res.json(snap.exists() ? snap.val() : {});
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// NBA: reset series scores — wipes seriesStandings, seriesWins, eliminated (commissioner only)
app.post('/nba/reset-series', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  try {
    const db = admin.database();
    await db.ref('nba26_live/scores').update({
      seriesStandings: {},
      seriesWins: {},
      playingToday: [],
      // eliminated intentionally preserved — knocked-out teams stay grayed out
    });
    console.log('NBA series reset by commissioner');
    res.json({ ok: true });
  } catch(e) {
    console.error('Series reset error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// NBA: post standings to GroupMe on demand (commissioner button)
app.post('/nba/groupme', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  try {
    const db = admin.database();
    const snap = await db.ref('nba26_live/scores').get();

    if (!snap.exists()) return res.status(404).json({ error: 'No score data in Firebase yet' });
    const data = snap.val();
    const sanitizedPlayers = data.players || {};
    if (Object.keys(sanitizedPlayers).length === 0) return res.status(400).json({ error: 'Score data is empty — run a scrape first' });
    const totals = {};
    NBA_OWNERS.forEach(function(o) {
      totals[o.name] = o.players.reduce(function(sum, p) {
        return sum + (sanitizedPlayers[normalizeName(p)] || 0);
      }, 0);
    });
    const botId = req.body && req.body.botId ? req.body.botId : GROUPME_BOT_ID;
    await postGroupMe(totals, botId);
    res.json({ ok: true, totals: totals, botId: botId });
  } catch(e) {
    console.error('On-demand GroupMe error:', e.message);
    res.status(500).json({ error: e.message });
  }
});


// NBA: save end-of-round snapshot to Firebase (commissioner only, read-only once saved)
app.post('/nba/rounds/:round', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  const round = req.params.round; // e.g. "R1", "R2", "R3"
  if (!['R1','R2','R3','R4'].includes(round)) return res.status(400).json({ error: 'Invalid round — use R1, R2, R3, or R4' });
  try {
    const db = admin.database();
    // Check if already saved — read-only once written
    const existing = await db.ref('nba26_live/rounds/' + round).get();
    if (existing.exists()) {
      return res.status(409).json({ error: round + ' already saved. Round snapshots are read-only once written.' });
    }
    // Read current live scores
    const snap = await db.ref('nba26_live/scores').get();
    if (!snap.exists()) return res.status(404).json({ error: 'No live score data found' });
    const data = snap.val();
    const now = new Date().toISOString();
    await db.ref('nba26_live/rounds/' + round).set({
      players: data.players || {},
      eliminated: data.eliminated || [],
      seriesStandings: data.seriesStandings || {},
      seriesWins: data.seriesWins || {},
      savedAt: now,
      round: round,
    });
    console.log('Round snapshot saved: ' + round + ' at ' + now);
    res.json({ ok: true, round: round, savedAt: now });
  } catch(e) {
    console.error('Save round error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// NBA: get all saved round snapshots
app.get('/nba/rounds', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  try {
    const db = admin.database();
    const snap = await db.ref('nba26_live/rounds').get();
    res.json(snap.exists() ? snap.val() : {});
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// NBA: save final season results to history (commissioner only, read-only once written)
app.post('/nba/save-season/:year', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  const year = parseInt(req.params.year, 10);
  if (isNaN(year) || year < 2018 || year > 2050) return res.status(400).json({ error: 'Invalid year' });
  try {
    const db = admin.database();
    const existing = await db.ref('nba_history/' + year).get();
    if (existing.exists()) {
      return res.status(409).json({ error: year + ' already saved. Season history is read-only once written.' });
    }
    const snap = await db.ref('nba26_live/scores').get();
    if (!snap.exists()) return res.status(404).json({ error: 'No live score data found' });
    const liveData = snap.val();
    const sanitizedPlayers = liveData.players || {};

    const owners = {};
    NBA_OWNERS.forEach(function(o) {
      const playerList = o.players.map(function(p) {
        return { name: p, pts: sanitizedPlayers[normalizeName(p)] || 0 };
      });
      owners[o.name] = {
        score: playerList.reduce(function(sum, p) { return sum + p.pts; }, 0),
        players: playerList,
      };
    });

    const winner = (req.body && req.body.winner)
      ? req.body.winner
      : Object.entries(owners).sort(function(a, b) { return b[1].score - a[1].score; })[0][0];
    const pot = (req.body && req.body.pot) ? Number(req.body.pot) : 250;

    const record = { year: year, pot: pot, winner: winner, savedAt: new Date().toISOString(), owners: owners };
    await db.ref('nba_history/' + year).set(record);
    console.log('Season history saved: ' + year + ', winner: ' + winner);
    res.json({ ok: true, year: year, winner: winner, pot: pot });
  } catch(e) {
    console.error('Save season error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// NBA: read all saved season history from Firebase
app.get('/nba/history', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not initialized' });
  try {
    const snap = await admin.database().ref('nba_history').get();
    res.json(snap.exists() ? snap.val() : {});
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// Legacy
app.get('/all', async function(req, res) {
  const scoreData = await fetchNBAScores();
  if (scoreData.error) return res.status(502).json(scoreData);
  if (firebaseReady) pushNBAToFirebase().catch(function(e) { console.error('Background push failed:', e.message); });
  res.json(scoreData);
});

// Golf routes
app.get('/golf/:slug', function(req, res) {
  if (req.params.slug === 'history') return res.json(Object.values(historyStore).sort(function(a,b) { return b.year - a.year; }));
  res.json(getOrCreateDraft(req.params.slug));
});

app.post('/golf/:slug/setup', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  const { name, field, autopickList, owners } = req.body;
  if (name) draft.name = name;
  if (field) draft.field = field;
  if (autopickList) draft.autopickList = autopickList;
  if (owners && owners.length >= 2) {
    draft.owners = owners;
    draft.picks = {};
    owners.forEach(function(o) { draft.picks[o] = { golfers: [], alternate: null }; });
  }
  draft.pot = draft.owners.length * 25;
  draft.status = 'lobby';
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/golf/:slug/start', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  if (draft.status !== 'lobby') return res.status(400).json({ error: 'Not in lobby' });
  const owners = draft.owners;
  draft.pickOrder = (req.body && req.body.pickOrder) || shuffle(owners);
  draft.altOrder = (req.body && req.body.altOrder) || shuffle(owners);
  draft.pickSequence = generatePickSequence(draft.pickOrder);
  draft.altSequence = draft.altOrder.map(function(o) { return { owner: o, round: 5 }; });
  draft.currentPickIndex = 0;
  draft.currentPhase = 'main';
  draft.status = 'drafting';
  draft.timerStart = Date.now();
  feedAdd({ kind: 'draft', icon: '⛳', t: 'Golf Majors draft is underway', s: golfEventName(req.params.slug) + ' · ' + draft.pickOrder[0] + ' picks first', url: 'golf-live.html?slug=' + encodeURIComponent(req.params.slug) });
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/golf/:slug/reset', function(req, res) {
  delete drafts[req.params.slug];
  const fresh = getOrCreateDraft(req.params.slug);
  broadcast(req.params.slug, { type: 'state', draft: fresh });
  res.json(fresh);
});

app.post('/golf/:slug/pick', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  if (draft.status !== 'drafting') return res.status(400).json({ error: 'Not drafting' });
  const { owner, golfer, isAutopick } = req.body;
  const wasAlt = draft.currentPhase !== 'main', gUrl = 'golf-live.html?slug=' + encodeURIComponent(req.params.slug);
  draft.undoStack.push({ field: [...draft.field], picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, currentPhase: draft.currentPhase, status: draft.status });
  draft.redoStack = [];
  draft.field = draft.field.filter(function(p) { return p.name !== golfer.name; });
  if (draft.currentPhase === 'main') {
    draft.picks[owner].golfers.push({ ...golfer, isAutopick: !!isAutopick });
  } else {
    draft.picks[owner].alternate = { ...golfer, isAutopick: !!isAutopick };
  }
  draft.currentPickIndex++;
  const seq = draft.currentPhase === 'main' ? draft.pickSequence : draft.altSequence;
  if (draft.currentPickIndex >= seq.length) {
    if (draft.currentPhase === 'main') { draft.currentPhase = 'alternate'; draft.currentPickIndex = 0; }
    else { draft.status = 'complete'; draft.locked = true; }
  }
  feedAdd({ kind: 'draft', icon: '⛳', who: owner, t: owner + ' took ' + golfer.name + (wasAlt ? ' as an alternate' : ''), s: golfEventName(req.params.slug), url: gUrl });
  if (draft.status === 'complete') feedAdd({ kind: 'draft', icon: '✅', t: 'Golf Majors draft is done', s: golfEventName(req.params.slug) + ' · teams are set', url: gUrl });
  draft.timerStart = Date.now();
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/golf/:slug/undo', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  if (!draft.undoStack.length) return res.status(400).json({ error: 'Nothing to undo' });
  draft.redoStack.push({ field: [...draft.field], picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, currentPhase: draft.currentPhase, status: draft.status });
  const prev = draft.undoStack.pop();
  Object.assign(draft, prev);
  draft.timerStart = Date.now();
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/golf/:slug/redo', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  if (!draft.redoStack.length) return res.status(400).json({ error: 'Nothing to redo' });
  draft.undoStack.push({ field: [...draft.field], picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, currentPhase: draft.currentPhase, status: draft.status });
  const next = draft.redoStack.pop();
  Object.assign(draft, next);
  draft.timerStart = Date.now();
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/golf/:slug/sub', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  const { owner, from, to, round } = req.body;
  const cost = round === 1 ? 5 : 15;
  draft.subs.push({ owner: owner, from: from, to: to, round: round, cost: cost, ts: new Date().toISOString() });
  draft.pot += cost;
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

const ODDS_API_KEY = 'cfabbf2a7a75831719d5b9e0938b6b4b';

async function fetchGolfOdds() {
  try {
    const r = await httpsGet('api.the-odds-api.com', '/v4/sports/golf_pga/odds?apiKey=' + ODDS_API_KEY + '&regions=us&markets=outrights&bookmakers=draftkings,fanduel', { 'Accept': 'application/json' });
    if (r.status === 404) return { error: 'No active golf event found' };
    if (r.status === 401) return { error: 'Invalid Odds API key' };
    if (r.status !== 200) return { error: 'Odds API returned ' + r.status };
    const parsed = JSON.parse(r.body);
    if (!parsed.length) return { error: 'No golf odds available right now' };
    const odds = {};
    parsed.forEach(function(event) {
      (event.bookmakers || []).forEach(function(bm) {
        (bm.markets || []).forEach(function(market) {
          (market.outcomes || []).forEach(function(outcome) {
            if (!odds[outcome.name]) odds[outcome.name] = {};
            if (bm.key === 'draftkings') odds[outcome.name].dk = outcome.price > 0 ? '+' + outcome.price : '' + outcome.price;
            if (bm.key === 'fanduel')    odds[outcome.name].fd = outcome.price > 0 ? '+' + outcome.price : '' + outcome.price;
          });
        });
      });
    });
    return { odds: odds, updated: new Date().toISOString() };
  } catch(e) { return { error: e.message }; }
}

app.post('/golf/:slug/odds', async function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  const result = await fetchGolfOdds();
  if (result.error) return res.status(502).json(result);
  const matched = [], unmatched = [];
  draft.oddsCache = result.odds;
  draft.field = draft.field.map(function(p) {
    const exact = result.odds[p.name];
    if (exact) { matched.push(p.name); return Object.assign({}, p, { odds_dk: exact.dk, odds_fd: exact.fd }); }
    const lastName = p.name.split(' ').pop().toLowerCase();
    const matchKey = Object.keys(result.odds).find(function(k) { return k.split(' ').pop().toLowerCase() === lastName; });
    if (matchKey) { matched.push(p.name); return Object.assign({}, p, { odds_dk: result.odds[matchKey].dk, odds_fd: result.odds[matchKey].fd }); }
    unmatched.push({ name: p.name });
    return p;
  });
  broadcast(req.params.slug, { type: 'state', draft: draft });
  const availableOdds = Object.entries(result.odds).map(function(e) { return { name: e[0], dk: e[1].dk, fd: e[1].fd }; }).sort(function(a,b) { return a.name.localeCompare(b.name); });
  res.json({ matched: matched.length, unmatched: unmatched, availableOdds: availableOdds, updated: result.updated });
});

app.post('/golf/:slug/odds/manual', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  const { fieldName, oddsName } = req.body;
  if (!draft.oddsCache) return res.status(400).json({ error: 'No odds cache' });
  const odds = draft.oddsCache[oddsName];
  if (!odds) return res.status(404).json({ error: 'Odds not found for: ' + oddsName });
  draft.field = draft.field.map(function(p) { return p.name === fieldName ? Object.assign({}, p, { odds_dk: odds.dk, odds_fd: odds.fd }) : p; });
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json({ ok: true });
});

app.get('/golf/:slug/scores', async function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  if (!draft.espnEventId) return res.status(400).json({ error: 'No ESPN event ID configured' });
  const scores = await fetchGolfScores(draft.espnEventId);
  res.json(scores);
});

app.post('/golf/:slug/eventid', function(req, res) {
  const draft = getOrCreateDraft(req.params.slug);
  draft.espnEventId = req.body.eventId;
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json({ ok: true });
});

app.get('/history', function(req, res) { res.json(Object.values(historyStore).sort(function(a,b) { return b.year - a.year; })); });
app.post('/history', function(req, res) { historyStore[req.body.slug] = req.body; res.json({ ok: true }); });

// ── WC GroupMe draft announcements ───────────────────────────────
const WC_GROUPME_BOT_ID = '8445fbf5c50a56a0be94d9e488';

// Member IDs — combined entries tag both people
const WC_GROUPME_MEMBERS = {
  'Marc':       ['5774512'],
  'Matt':       ['4584150'],
  'Andrew':     ['5774515'],
  'Zach':       ['5774513'],
  'Jared':      ['5774445'],
  'Mike':       ['5774511'],
  'Ben + Mark': ['5774514', '104265229'],
  'Adam + Max': ['5774510', '2921868'],
};

function flagEmojiWC(code) {
  if (!code || code.length !== 2) return '';
  const u = code.toUpperCase();
  return String.fromCodePoint(0x1F1E6 + u.charCodeAt(0) - 65) +
         String.fromCodePoint(0x1F1E6 + u.charCodeAt(1) - 65);
}

async function postWCPickGroupMe(draft, team, pickerOwner, pickIndex) {
  const seq = draft.pickSequence || [];
  const total = seq.length;
  const round = (seq[pickIndex] || {}).round || '?';
  const nextPick = seq[pickIndex + 1];
  const nextOwner = nextPick ? nextPick.owner : null;
  const flag = flagEmojiWC(team.flag || '');
  const mentionTag = nextOwner ? ('@' + nextOwner) : '';

  const lines = [
    '⚽ Pick ' + (pickIndex + 1) + ' of ' + total + ' · Round ' + round,
    '',
    pickerOwner + ' selects ' + team.name + (flag ? ' ' + flag : '') + ' (Group ' + team.group + ')',
    '',
    nextOwner ? ('On the clock: ' + mentionTag) : '🎉 Draft complete!',
  ];
  const text = lines.join('\n');

  const attachments = [];
  if (nextOwner && mentionTag) {
    const ids = WC_GROUPME_MEMBERS[nextOwner] || [];
    if (ids.length > 0) {
      const start = text.indexOf(mentionTag);
      attachments.push({
        type: 'mentions',
        user_ids: ids,
        loci: ids.map(function() { return [start, mentionTag.length]; }),
      });
    }
  }

  const body = JSON.stringify({ bot_id: WC_GROUPME_BOT_ID, text: text, attachments: attachments });
  try {
    await new Promise(function(resolve, reject) {
      const req = https.request({
        hostname: 'api.groupme.com',
        path: '/v3/bots/post',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, function(r) { r.resume(); r.on('end', resolve); });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    console.log('WC GroupMe pick ' + (pickIndex + 1) + ' posted');
    feedAdd({ kind: 'draft', icon: '⚽', who: pickerOwner, t: pickerOwner + ' took ' + team.name, s: 'Pick ' + (pickIndex + 1) + ' of ' + total + ' · World Cup' + (nextOwner ? ' · ' + nextOwner + ' is up' : ''), url: 'wc-draft.html?slug=' + (draft.slug || 'wc2026') });
  } catch(e) {
    console.error('WC GroupMe post failed:', e.message);
  }
}

// ── World Cup 2026 state ──────────────────────────────────────────
const WC_TEAMS = [
  { name: 'Mexico', group: 'A', flag: 'mx' }, { name: 'South Africa', group: 'A', flag: 'za' }, { name: 'South Korea', group: 'A', flag: 'kr' }, { name: 'Czechia', group: 'A', flag: 'cz' },
  { name: 'Canada', group: 'B', flag: 'ca' }, { name: 'Bosnia-Herzegovina', group: 'B', flag: 'ba' }, { name: 'Qatar', group: 'B', flag: 'qa' }, { name: 'Switzerland', group: 'B', flag: 'ch' },
  { name: 'Brazil', group: 'C', flag: 'br' }, { name: 'Morocco', group: 'C', flag: 'ma' }, { name: 'Haiti', group: 'C', flag: 'ht' }, { name: 'Scotland', group: 'C', flag: 'gb-sct' },
  { name: 'United States', group: 'D', flag: 'us' }, { name: 'Paraguay', group: 'D', flag: 'py' }, { name: 'Australia', group: 'D', flag: 'au' }, { name: 'Türkiye', group: 'D', flag: 'tr' },
  { name: 'Germany', group: 'E', flag: 'de' }, { name: 'Curaçao', group: 'E', flag: 'cw' }, { name: 'Ivory Coast', group: 'E', flag: 'ci' }, { name: 'Ecuador', group: 'E', flag: 'ec' },
  { name: 'Netherlands', group: 'F', flag: 'nl' }, { name: 'Japan', group: 'F', flag: 'jp' }, { name: 'Sweden', group: 'F', flag: 'se' }, { name: 'Tunisia', group: 'F', flag: 'tn' },
  { name: 'Belgium', group: 'G', flag: 'be' }, { name: 'Egypt', group: 'G', flag: 'eg' }, { name: 'Iran', group: 'G', flag: 'ir' }, { name: 'New Zealand', group: 'G', flag: 'nz' },
  { name: 'Spain', group: 'H', flag: 'es' }, { name: 'Cape Verde', group: 'H', flag: 'cv' }, { name: 'Saudi Arabia', group: 'H', flag: 'sa' }, { name: 'Uruguay', group: 'H', flag: 'uy' },
  { name: 'France', group: 'I', flag: 'fr' }, { name: 'Senegal', group: 'I', flag: 'sn' }, { name: 'Iraq', group: 'I', flag: 'iq' }, { name: 'Norway', group: 'I', flag: 'no' },
  { name: 'Argentina', group: 'J', flag: 'ar' }, { name: 'Algeria', group: 'J', flag: 'dz' }, { name: 'Austria', group: 'J', flag: 'at' }, { name: 'Jordan', group: 'J', flag: 'jo' },
  { name: 'Portugal', group: 'K', flag: 'pt' }, { name: 'Congo DR', group: 'K', flag: 'cd' }, { name: 'Uzbekistan', group: 'K', flag: 'uz' }, { name: 'Colombia', group: 'K', flag: 'co' },
  { name: 'England', group: 'L', flag: 'gb-eng' }, { name: 'Croatia', group: 'L', flag: 'hr' }, { name: 'Ghana', group: 'L', flag: 'gh' }, { name: 'Panama', group: 'L', flag: 'pa' }
];

const wcDrafts = {};
const ALL_WC_OWNERS = ['Ben + Mark','Marc','Jared','Andrew','Zach','Adam + Max','Matt','Mike'];
let lastWCScheduleLoadTime = 0;
// Throttle the post-match full schedule load. Each load hits ~38 date queries,
// so firing it too often risks ESPN blocking the cloud IP. 10 min keeps the
// bracket fresh without hammering ESPN (the every-5-min live cron still syncs
// today's scores in between).
const WC_SCHEDULE_LOAD_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes

function getOrCreateWCDraft(slug) {
  if (!wcDrafts[slug]) {
    wcDrafts[slug] = {
      slug: slug, name: '', status: 'setup',
      teams: JSON.parse(JSON.stringify(WC_TEAMS)),
      owners: ALL_WC_OWNERS,
      pickOrder: [], pickSequence: [],
      picks: {}, currentPickIndex: 0,
      undoStack: [], redoStack: []
    };
    ALL_WC_OWNERS.forEach(function(o) { wcDrafts[slug].picks[o] = []; });
  }
  return wcDrafts[slug];
}

function generateWCPickSequence(order, numTeams) {
  const seq = [];
  let round = 0;
  while (seq.length < numTeams) {
    const roundOrder = round % 2 === 0 ? [...order] : [...order].reverse();
    for (let i = 0; i < roundOrder.length; i++) {
      if (seq.length >= numTeams) break;
      seq.push({ owner: roundOrder[i], round: round + 1 });
    }
    round++;
  }
  return seq;
}

// ── ESPN World Cup match fetch ─────────────────────────────────────

// ESPN uses official FIFA display names which differ from our internal names
const ESPN_WC_NAME_MAP = {
  'Korea Republic':               'South Korea',
  'Turkey':                       'Türkiye',
  'Bosnia and Herzegovina':       'Bosnia-Herzegovina',
  'Bosnia & Herzegovina':         'Bosnia-Herzegovina',
  "Côte d'Ivoire":                'Ivory Coast',
  "Cote d'Ivoire":                'Ivory Coast',
  'Cabo Verde':                   'Cape Verde',
  'DR Congo':                     'Congo DR',
  'Congo, DR':                    'Congo DR',
  'Democratic Republic of Congo': 'Congo DR',
  'Curacao':                      'Curaçao',
  'Czech Republic':               'Czechia',
  'USA':                          'United States',
  'U.S.A.':                       'United States',
};
function normalizeWCTeamName(name) {
  if (!name) return name;
  return ESPN_WC_NAME_MAP[name] || name;
}

const TEAM_TO_GROUP = {};
WC_TEAMS.forEach(function(t) { TEAM_TO_GROUP[t.name] = t.group; });

function parseESPNEvents(events) {
  const matches = {};
  events.forEach(function(event) {
    const comp = event.competitions && event.competitions[0];
    if (!comp) return;
    const competitors = comp.competitors || [];
    const home = competitors.find(function(c) { return c.homeAway === 'home'; });
    const away = competitors.find(function(c) { return c.homeAway === 'away'; });
    if (!home || !away) return;
    const statusName = (comp.status && comp.status.type && comp.status.type.name) || '';
    const statusDetail = (comp.status && comp.status.type && comp.status.type.detail) || '';
    const isFinal = statusName === 'STATUS_FINAL' || statusName === 'STATUS_FULL_TIME' || statusName === 'STATUS_FINAL_PEN';
    const isLive = statusName === 'STATUS_IN_PROGRESS'
      || statusName === 'STATUS_FIRST_HALF'
      || statusName === 'STATUS_SECOND_HALF'
      || statusName === 'STATUS_HALFTIME'
      || statusName === 'STATUS_END_PERIOD'
      || statusName === 'STATUS_EXTRA_TIME'
      || statusName === 'STATUS_OVERTIME'
      || statusName === 'STATUS_PENALTY';
    let group = null, stage = 'group';
    let stageFromNotes = false;
    (comp.notes || []).forEach(function(n) {
      const txt = (n.headline || n.text || '').toLowerCase();
      const gm = txt.match(/group ([a-l])/);
      if (gm) { group = gm[1].toUpperCase(); stage = 'group'; stageFromNotes = true; }
      else if (txt.includes('round of 32')) { stage = 'r32'; stageFromNotes = true; }
      else if (txt.includes('round of 16')) { stage = 'r16'; stageFromNotes = true; }
      else if (txt.includes('quarter')) { stage = 'qf'; stageFromNotes = true; }
      else if (txt.includes('semi')) { stage = 'sf'; stageFromNotes = true; }
      else if (txt.includes('final')) { stage = 'final'; stageFromNotes = true; }
    });
    // ESPN returns empty notes for knockout rounds — fall back to event.season.slug
    if (!stageFromNotes) {
      const slug = ((event.season && event.season.slug) || '').toLowerCase();
      if (slug.includes('round-of-32')) stage = 'r32';
      else if (slug.includes('round-of-16')) stage = 'r16';
      else if (slug.includes('quarter')) stage = 'qf';
      else if (slug.includes('semi')) stage = 'sf';
      else if (slug.includes('3rd-place') || slug.includes('third-place')) stage = 'third';
      else if (slug === 'final') stage = 'final';
    }
    // 3rd-place playoff: ESPN may surface it via slug or the event name
    if (stage === 'group' && /third place|3rd place|play-?off for third/i.test(event.name || '')) {
      stage = 'third';
    }
    const detailLower = statusDetail.toLowerCase();
    const espnPK = detailLower.includes('pen') || detailLower.includes('p.k') || detailLower === 'f/p';
    const displayClock = (comp.status && comp.status.displayClock) || null;
    const clockLabel = statusName === 'STATUS_HALFTIME' ? 'HT'
      : (statusName === 'STATUS_END_PERIOD' || statusName === 'STATUS_EXTRA_TIME' || statusName === 'STATUS_OVERTIME') ? 'ET'
      : statusName === 'STATUS_PENALTY' ? 'PK'
      : (isLive && displayClock) ? displayClock
      : null;
    // Normalize ESPN display names to our internal WC team names
    const homeTeamName = normalizeWCTeamName(home.team && home.team.displayName);
    const awayTeamName = normalizeWCTeamName(away.team && away.team.displayName);
    // ESPN notes are empty for scheduled games — derive group from our team list
    if (!group && stage === 'group') {
      group = TEAM_TO_GROUP[homeTeamName] || TEAM_TO_GROUP[awayTeamName] || null;
    }
    // Also detect group from name if still missing — only for actual group stage matches
    if (!group && stage === 'group') {
      const evtNameLower = (event.name || '').toLowerCase();
      const gm2 = evtNameLower.match(/group ([a-l])/);
      if (gm2) { group = gm2[1].toUpperCase(); }
    }
    // Pre-match betting odds (ESPN populates these only for scheduled matches;
    // they clear once a match kicks off). 3-way moneyline + over/under.
    let odds = null;
    const oArr = comp.odds || [];
    const o = oArr.find(function(x) { return x != null; });
    if (o) {
      // In the scoreboard feed the 3-way moneyline lives under o.moneyline.{home,away,draw}
      // as strings (e.g. "+450"); homeTeamOdds/awayTeamOdds are usually null here.
      const ml = o.moneyline || {};
      const pickML = function(side) {
        const s = ml[side] || {};
        const v = (s.close && s.close.odds) != null ? s.close.odds : (s.open && s.open.odds);
        if (v == null) return null;
        const n = parseInt(String(v), 10);
        return isNaN(n) ? null : n;
      };
      let hML = pickML('home'), aML = pickML('away'), dML = pickML('draw');
      if (hML == null && o.homeTeamOdds) hML = o.homeTeamOdds.moneyLine != null ? o.homeTeamOdds.moneyLine : null;
      if (aML == null && o.awayTeamOdds) aML = o.awayTeamOdds.moneyLine != null ? o.awayTeamOdds.moneyLine : null;
      if (dML == null && o.drawOdds) dML = o.drawOdds.moneyLine != null ? o.drawOdds.moneyLine : null;
      if (hML != null || aML != null || dML != null) {
        odds = {
          home: (hML != null ? hML : null),
          away: (aML != null ? aML : null),
          draw: (dML != null ? dML : null),
          ou: (o.overUnder != null ? o.overUnder : null),
          provider: (o.provider && o.provider.name) || null
        };
      }
    }
    matches[event.id] = {
      id: event.id,
      date: event.date,
      name: event.name,
      stage: stage,
      group: group,
      homeTeam: homeTeamName,
      awayTeam: awayTeamName,
      homeScore: (isFinal || isLive) ? parseInt(home.score || '0', 10) : null,
      awayScore: (isFinal || isLive) ? parseInt(away.score || '0', 10) : null,
      status: isFinal ? 'final' : isLive ? 'live' : 'scheduled',
      clock: clockLabel,
      isPenaltyShootout: espnPK && stage !== 'group',
      homeAdvanced: home.advance ?? null,
      awayAdvanced: away.advance ?? null,
      odds: odds,
    };
  });
  return matches;
}

let lastEspnFetch = { at: null, status: null, host: null }; // visibility into ESPN reachability
async function fetchWCMatchesForDate(dateStr) {
  // dateStr: YYYYMMDD, or null/undefined for today's scoreboard
  const path = '/apis/site/v2/sports/soccer/fifa.world/scoreboard' + (dateStr ? '?dates=' + dateStr : '');
  const hosts = ['site.api.espn.com', 'site.web.api.espn.com']; // ESPN blocks cloud IPs intermittently; try edges
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Referer': 'https://www.espn.com/soccer/',
    'Origin': 'https://www.espn.com'
  };
  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const host = hosts[Math.min(attempt, hosts.length - 1)];
    try {
      const result = await httpsGet(host, path, headers);
      lastStatus = result.status;
      if (result.status === 200) {
        const events = (JSON.parse(result.body).events) || [];
        if (events.length || !dateStr) {
          lastEspnFetch = { at: new Date().toISOString(), status: 200, host: host };
          return parseESPNEvents(events);
        }
      }
    } catch(e) {
      lastStatus = -1;
      console.error('fetchWCMatchesForDate ' + dateStr + ' (' + host + ') attempt ' + (attempt + 1) + ': ' + e.message);
    }
    await new Promise(function(r) { setTimeout(r, 400 * (attempt + 1)); });
  }
  lastEspnFetch = { at: new Date().toISOString(), status: lastStatus, host: 'all-failed' };
  console.error('fetchWCMatchesForDate ' + dateStr + ': all attempts failed (last status ' + lastStatus + ')');
  return {};
}

async function fetchWCMatches() {
  try {
    const matches = await fetchWCMatchesForDate(null);
    return { matches: matches, updated: new Date().toISOString() };
  } catch(e) {
    return { error: e.message };
  }
}

async function pushWCMatchesToFirebase() {
  if (!firebaseReady) return { error: 'Firebase not ready' };
  const result = await fetchWCMatches();
  if (result.error) return result;
  try {
    const db = admin.database();
    const fullSnap = await db.ref('wc26_live').get();
    const fullData = fullSnap.exists() ? (fullSnap.val() || {}) : {};
    const existing = fullData.matches || {};
    const teamOwners = fullData.teamOwners || {};
    const config = fullData.config || {};
    const participants = config.participants || ALL_WC_OWNERS;
    const notified = fullData.notifiedTies || {};

    // Start from existing (preserves full schedule), overlay today's fresh results
    const merged = Object.assign({}, existing, result.matches);
    // Protect against status downgrades from stale ESPN data
    Object.keys(existing).forEach(function(id) {
      if (!merged[id]) return;
      const existStatus = existing[id].status;
      const mergedStatus = merged[id].status;
      // Never downgrade a final match — keep existing data entirely
      if (existStatus === 'final' && mergedStatus !== 'final') {
        merged[id] = existing[id];
        return;
      }
      // Never downgrade live → scheduled (ESPN can transiently return stale status)
      if (existStatus === 'live' && mergedStatus === 'scheduled') {
        merged[id].status = 'live';
        merged[id].homeScore = existing[id].homeScore;
        merged[id].awayScore = existing[id].awayScore;
        if (existing[id].clock) merged[id].clock = existing[id].clock;
      }
      // Preserve manual isPenaltyShootout override
      if (existing[id].isPenaltyShootout && !merged[id].isPenaltyShootout) {
        merged[id].isPenaltyShootout = true;
      }
    });

    // Safety net: if ESPN goes unreachable (cloud-IP block), a finished game can
    // get stuck on 'live' with its last in-play score. Finalize any match still
    // 'live' well past kickoff using that last-known score so results/bracket
    // keep progressing. Group games have no extra time; knockout can run longer.
    const nowMs = Date.now();
    Object.values(merged).forEach(function(m) {
      if (!m || m.status !== 'live' || !m.date) return;
      const ageH = (nowMs - new Date(m.date).getTime()) / 3600000;
      if (ageH >= (m.stage === 'group' ? 2.5 : 3.75)) {
        m.status = 'final';
        m.clock = null;
      }
    });

    await db.ref('wc26_live/matches').set(merged);
    await db.ref('wc26_live/updated').set(result.updated);
    try { await db.ref('wc26_live/cronStatus/lastEspnFetch').set(lastEspnFetch); } catch (e) {}
    console.log('WC matches push: ' + Object.keys(merged).length + ' matches | espn=' + JSON.stringify(lastEspnFetch));


    // Detect newly completed ties and fire GroupMe notifications
    const newTies = Object.values(merged).filter(function(m) {
      if (!m || !m.id) return false;
      const before = existing[m.id];
      if (!before || before.status === 'final') return false; // didn't just become final
      if (m.status !== 'final') return false;
      if (notified[m.id]) return false; // already notified (prevents duplicate fires)
      const hs = m.homeScore, as_ = m.awayScore;
      return (m.stage === 'group' && hs === as_) || (m.stage !== 'group' && m.isPenaltyShootout);
    });

    if (newTies.length > 0) {
      // Write notified flags first to prevent double-posting if cron and manual refresh overlap
      const notifyUpdates = {};
      newTies.forEach(function(m) { notifyUpdates[m.id] = true; });
      await db.ref('wc26_live/notifiedTies').update(notifyUpdates);

      const fin = computeWCFinancials(merged, teamOwners, participants);
      for (const tie of newTies) {
        await postWCTieGroupMe(tie, teamOwners, fin.tiePotTotal);
        feedAdd({ kind: 'cash', icon: '🚨', t: "There's been a tie: " + tie.homeTeam + ' ' + tie.homeScore + '–' + tie.awayScore + ' ' + tie.awayTeam, s: 'World Cup tie pot', url: 'wc-draft.html?slug=wc2026' });
      }
    }

    // Trigger a full schedule load when matches complete — picks up new knockout fixtures
    const justFinished = Object.values(merged).filter(function(m) {
      if (!m || !m.id) return false;
      const before = existing[m.id];
      return before && before.status !== 'final' && m.status === 'final';
    });
    if (justFinished.length > 0 && Date.now() - lastWCScheduleLoadTime >= WC_SCHEDULE_LOAD_THROTTLE_MS) {
      lastWCScheduleLoadTime = Date.now(); // set early to prevent concurrent triggers
      console.log('WC: ' + justFinished.length + ' match(es) completed — triggering schedule load');
      runWCScheduleLoad().then(function(r) {
        console.log('WC post-match schedule load:', r.ok ? (r.total + ' matches') : r.error);
      }).catch(function(e) { console.error('WC post-match schedule load error:', e.message); });
    }

    return { ok: true, matchCount: Object.keys(merged).length, updated: result.updated, newTies: newTies.length };
  } catch(e) {
    return { error: e.message };
  }
}

// ── WC daily standings GroupMe ────────────────────────────────────

function computeWCFinancials(matches, teamOwners, participants) {
  const n = participants.length;
  const net = {}, tieCount = {};
  let tiePotTotal = 0;
  participants.forEach(function(p) { net[p] = 0; tieCount[p] = 0; });
  Object.values(matches || {}).filter(function(m) { return m.status === 'final'; }).forEach(function(m) {
    const ho = teamOwners[m.homeTeam], ao = teamOwners[m.awayTeam];
    const hs = m.homeScore || 0, as_ = m.awayScore || 0;
    if (ho !== undefined && hs > 0) {
      net[ho] += hs * (n - 1);
      participants.forEach(function(p) { if (p !== ho) net[p] -= hs; });
    }
    if (ao !== undefined && as_ > 0) {
      net[ao] += as_ * (n - 1);
      participants.forEach(function(p) { if (p !== ao) net[p] -= as_; });
    }
    const isTie = (m.stage === 'group' && hs === as_) || (m.stage !== 'group' && m.isPenaltyShootout);
    if (isTie) {
      if (ho !== undefined && ao !== undefined && ho === ao) {
        net[ho] -= 20; tieCount[ho] += 2; tiePotTotal += 20;
      } else {
        if (ho !== undefined) { net[ho] -= 10; tieCount[ho]++; tiePotTotal += 10; }
        if (ao !== undefined) { net[ao] -= 10; tieCount[ao]++; tiePotTotal += 10; }
      }
    } else if (ho !== undefined && ao !== undefined && ho !== ao) {
      const wo = hs > as_ ? ho : ao, lo = hs > as_ ? ao : ho;
      net[wo] += 10; net[lo] -= 10;
    }
  });
  return { net, tieCount, tiePotTotal };
}

// Mirrors the tie pot clinch logic in wc-draft.html so the daily alert
// and the site always agree on who has locked up each half of the pot.
function computeWCTiePotClinch(matches, teamOwners, participants, fin) {
  const halfPot = Math.round(fin.tiePotTotal / 2);
  const tieVals = participants.map(function(p) { return fin.tieCount[p] || 0; });
  const maxTies = Math.max.apply(null, tieVals.concat([0]));
  const minTies = Math.min.apply(null, tieVals);
  const mostTied = participants.filter(function(p) { return (fin.tieCount[p] || 0) === maxTies && maxTies > 0; });
  const leastTied = fin.tiePotTotal > 0 ? participants.filter(function(p) { return (fin.tieCount[p] || 0) === minTies; }) : [];

  // Ceiling on additional ties each owner could still gain. Per team, every
  // remaining group match can be a tie, and an alive KO team can reach PKs in
  // every round it could still play — counted by stage math so unfilled
  // placeholder fixtures (e.g. "Winner R16 #5") are included.
  const STAGE_POT = { r32: 5, r16: 4, qf: 3, sf: 2, final: 1, third: 1, '3rd': 1 };
  const allMatches = Object.values(matches || {});
  const groupDone = allMatches.filter(function(m) { return m.stage === 'group'; }).every(function(m) { return m.status === 'final'; });
  const thirdDone = allMatches.some(function(m) { return (m.stage === 'third' || m.stage === '3rd') && m.status === 'final'; });
  const koLost = new Set(), sfLost = new Set();
  const teamTiePot = {};
  Object.keys(teamOwners).forEach(function(t) { teamTiePot[t] = 0; });
  allMatches.filter(function(m) { return m.stage === 'group' && m.status !== 'final'; }).forEach(function(m) {
    [m.homeTeam, m.awayTeam].forEach(function(t) { if (t && teamOwners[t] !== undefined) teamTiePot[t]++; });
  });
  const pendingKO = {}, wonAfter = {}, koSeen = new Set();
  allMatches.filter(function(m) { return m.stage !== 'group'; }).forEach(function(m) {
    [m.homeTeam, m.awayTeam].forEach(function(t) { if (t && teamOwners[t] !== undefined) koSeen.add(t); });
    if (m.status !== 'final') {
      [m.homeTeam, m.awayTeam].forEach(function(t) {
        if (t && teamOwners[t] !== undefined) {
          const v = STAGE_POT[m.stage] || 0;
          if (!(t in pendingKO) || v > pendingKO[t]) pendingKO[t] = v;
        }
      });
    } else {
      let w = null, l = null;
      if (m.isPenaltyShootout) {
        if (m.homeAdvanced === true) { w = m.homeTeam; l = m.awayTeam; }
        else if (m.awayAdvanced === true) { w = m.awayTeam; l = m.homeTeam; }
      } else if ((m.homeScore || 0) > (m.awayScore || 0)) { w = m.homeTeam; l = m.awayTeam; }
      else if ((m.awayScore || 0) > (m.homeScore || 0)) { w = m.awayTeam; l = m.homeTeam; }
      if (l) { if (m.stage === 'sf') sfLost.add(l); else koLost.add(l); } // SF losers still play the 3rd place game
      if (w && teamOwners[w] !== undefined) {
        const after = (STAGE_POT[m.stage] || 1) - 1;
        if (!(w in wonAfter) || after < wonAfter[w]) wonAfter[w] = after;
      }
    }
  });
  Object.keys(teamOwners).forEach(function(t) {
    if (koLost.has(t)) return;
    if (sfLost.has(t)) { if (!thirdDone) teamTiePot[t] += 1; return; }
    if (t in pendingKO) teamTiePot[t] += pendingKO[t];
    else if (t in wonAfter) teamTiePot[t] += wonAfter[t];
    else if (!koSeen.has(t) && !groupDone) teamTiePot[t] += 5; // group ongoing: could still reach R32
  });
  const maxMoreTies = {};
  participants.forEach(function(p) { maxMoreTies[p] = 0; });
  Object.entries(teamOwners).forEach(function(e) { if (maxMoreTies[e[1]] !== undefined) maxMoreTies[e[1]] += teamTiePot[e[0]]; });
  // Most clinched: NO other owner can reach the leader even if every possible remaining game ties
  const mostClinched = mostTied.length === 1 && fin.tiePotTotal > 0 &&
    participants.filter(function(p) { return p !== mostTied[0]; })
      .every(function(p) { return (fin.tieCount[p] || 0) + (maxMoreTies[p] || 0) < maxTies; });
  // Fewest clinched: even if all the leader's possible remaining games tie, still fewer than everyone else
  const othersMin = Math.min.apply(null, participants.filter(function(p) { return p !== (leastTied[0] || null); })
    .map(function(p) { return fin.tieCount[p] || 0; }));
  const leastClinched = leastTied.length === 1 && fin.tiePotTotal > 0 &&
    (minTies + (maxMoreTies[leastTied[0]] || 0)) < othersMin;

  const creditFor = function(p) {
    return (mostClinched && mostTied[0] === p ? halfPot : 0) + (leastClinched && leastTied[0] === p ? halfPot : 0);
  };
  return { halfPot, maxTies, minTies, mostTied, leastTied, mostClinched, leastClinched, creditFor };
}

function wcDateInET(isoStr) {
  return new Date(new Date(isoStr).getTime() - 4 * 3600000).toISOString().slice(0, 10);
}

function wcTimeInET(isoStr) {
  const d = new Date(new Date(isoStr).getTime() - 4 * 3600000);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return h12 + (m ? ':' + String(m).padStart(2, '0') : '') + ' ' + ap + ' ET';
}

function wcStageName(m) {
  if (m.stage === 'group') return m.group ? 'Group ' + m.group : 'Group';
  if (m.stage === 'r32') return 'R32';
  if (m.stage === 'r16') return 'R16';
  if (m.stage === 'qf') return 'QF';
  if (m.stage === 'sf') return 'SF';
  if (m.stage === 'final') return 'Final';
  return '';
}

async function postWCDailyGroupMe() {
  if (!firebaseReady) return { error: 'Firebase not ready' };

  await pushWCMatchesToFirebase();

  const db = admin.database();
  const snap = await db.ref('wc26_live').get();
  if (!snap.exists()) return { error: 'No WC data in Firebase' };
  const data = snap.val();
  const matches = data.matches || {};
  const teamOwners = data.teamOwners || {};
  const config = data.config || {};
  const participants = config.participants || ALL_WC_OWNERS;

  const fin = computeWCFinancials(matches, teamOwners, participants);

  const nowET = new Date(Date.now() - 4 * 3600000);
  const todayET = nowET.toISOString().slice(0, 10);
  const ydDate = new Date(nowET);
  ydDate.setUTCDate(ydDate.getUTCDate() - 1);
  const yesterdayET = ydDate.toISOString().slice(0, 10);

  const allMatches = Object.values(matches);
  const finalYest = allMatches
    .filter(function(m) { return m.status === 'final' && wcDateInET(m.date) === yesterdayET; })
    .sort(function(a, b) { return new Date(a.date) - new Date(b.date); });
  const todayMatches = allMatches
    .filter(function(m) { return wcDateInET(m.date) === todayET && m.status !== 'final'; })
    .sort(function(a, b) { return new Date(a.date) - new Date(b.date); });

  const WC_FLAG_MAP = {};
  WC_TEAMS.forEach(function(t) { WC_FLAG_MAP[t.name] = t.flag || ''; });
  function tl(team) { return flagEmojiWC(WC_FLAG_MAP[team] || '') + ' ' + team; }

  const MO = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const DO = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const todayDt = new Date(todayET + 'T12:00:00Z');
  const ydDt = new Date(yesterdayET + 'T12:00:00Z');

  const lines = [
    '⚽ WC2026 Daily Update — ' + DO[todayDt.getUTCDay()] + ' ' + MO[todayDt.getUTCMonth()] + ' ' + todayDt.getUTCDate(),
  ];

  lines.push('');
  if (finalYest.length > 0) {
    lines.push('📋 Yesterday\'s Results (' + MO[ydDt.getUTCMonth()] + ' ' + ydDt.getUTCDate() + ')');
    finalYest.forEach(function(m) {
      const ho = teamOwners[m.homeTeam], ao = teamOwners[m.awayTeam];
      const hs = m.homeScore, as_ = m.awayScore;
      const isTie = (m.stage === 'group' && hs === as_) || (m.stage !== 'group' && m.isPenaltyShootout);
      const suffix = m.isPenaltyShootout && m.stage !== 'group' ? ' (PKs)' : isTie ? ' (TIE)' : '';
      let ownerStr = '';
      if (ho && ao && ho !== ao) ownerStr = '  (' + ho + ' vs ' + ao + ')';
      else if (ho) ownerStr = '  (' + ho + ')';
      else if (ao) ownerStr = '  (' + ao + ')';
      lines.push(tl(m.homeTeam) + ' ' + hs + '-' + as_ + ' ' + tl(m.awayTeam) + suffix + ownerStr);
    });
  } else {
    lines.push('📋 No matches played yesterday (' + MO[ydDt.getUTCMonth()] + ' ' + ydDt.getUTCDate() + ')');
  }

  lines.push('');
  if (todayMatches.length > 0) {
    lines.push('📅 Today\'s Matches (' + MO[todayDt.getUTCMonth()] + ' ' + todayDt.getUTCDate() + ')');
    todayMatches.forEach(function(m) {
      const ho = teamOwners[m.homeTeam], ao = teamOwners[m.awayTeam];
      let ownerStr = '';
      if (ho && ao && ho !== ao) ownerStr = '  (' + ho + ' vs ' + ao + ')';
      else if (ho) ownerStr = '  (' + ho + ')';
      else if (ao) ownerStr = '  (' + ao + ')';
      const timeStr = m.status === 'live' ? ' 🔴 LIVE' : '  ' + wcTimeInET(m.date);
      lines.push(tl(m.homeTeam) + ' vs ' + tl(m.awayTeam) + timeStr + ownerStr);
    });
  } else {
    lines.push('📅 No matches today (' + MO[todayDt.getUTCMonth()] + ' ' + todayDt.getUTCDate() + ')');
  }

  // Fold clinched tie pot winnings into the standings, matching the site
  const clinch = computeWCTiePotClinch(matches, teamOwners, participants, fin);
  const netWithPot = function(p) { return (fin.net[p] || 0) + clinch.creditFor(p); };
  const ranked = [...participants].sort(function(a, b) { return netWithPot(b) - netWithPot(a); });
  lines.push('');
  lines.push('🏆 Standings');
  const medals = ['🥇','🥈','🥉'];
  ranked.forEach(function(p, i) {
    const val = netWithPot(p);
    const valStr = val > 0 ? '+$' + val : val < 0 ? '-$' + Math.abs(val) : '$0';
    const potNote = clinch.creditFor(p) > 0 ? ' (incl. $' + clinch.creditFor(p) + ' pot ✅)' : '';
    lines.push((i < 3 ? medals[i] : (i + 1) + '.') + ' ' + p + '  ' + valStr + potNote);
  });

  lines.push('');
  lines.push('⚖️ Tie pot: $' + fin.tiePotTotal);
  if (fin.tiePotTotal > 0) {
    if (clinch.maxTies > 0) {
      const mostStr = clinch.mostTied.map(function(p) { return p + ' (' + (fin.tieCount[p] || 0) + ')'; }).join(', ');
      lines.push('  Most ties: ' + mostStr + (clinch.mostClinched ? ' ✅ CLINCHED +$' + clinch.halfPot : ' — ~$' + clinch.halfPot));
    }
    if (clinch.minTies < clinch.maxTies) {
      const leastStr = clinch.leastTied.map(function(p) { return p + ' (' + (fin.tieCount[p] || 0) + ')'; }).join(', ');
      lines.push('  Fewest ties: ' + leastStr + (clinch.leastClinched ? ' ✅ CLINCHED +$' + clinch.halfPot : ' — ~$' + clinch.halfPot));
    }
  }

  lines.push('');
  lines.push('🔗 gyou.in/wc.html');

  const text = lines.join('\n');
  console.log('WC daily GroupMe:\n' + text);

  const body = JSON.stringify({ bot_id: WC_GROUPME_BOT_ID, text: text });
  try {
    await new Promise(function(resolve, reject) {
      const req = https.request({
        hostname: 'api.groupme.com',
        path: '/v3/bots/post',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, function(r) { r.resume(); r.on('end', resolve); });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    console.log('WC daily GroupMe posted — ' + finalYest.length + ' results, ' + todayMatches.length + ' upcoming');
    return { ok: true, matchesYesterday: finalYest.length, matchesToday: todayMatches.length };
  } catch(e) {
    console.error('WC daily GroupMe failed:', e.message);
    return { error: e.message };
  }
}

async function postWCTieGroupMe(match, teamOwners, tiePotTotal) {
  const WC_FLAG_MAP = {};
  WC_TEAMS.forEach(function(t) { WC_FLAG_MAP[t.name] = t.flag || ''; });
  function tl(team) { return flagEmojiWC(WC_FLAG_MAP[team] || '') + ' ' + team; }

  const ho = teamOwners[match.homeTeam];
  const ao = teamOwners[match.awayTeam];
  const hs = match.homeScore, as_ = match.awayScore;
  const isPK = match.isPenaltyShootout && match.stage !== 'group';
  const stageStr = match.group ? 'Group ' + match.group.toUpperCase() : (match.stage || 'Knockout');

  const contextStr = isPK ? 'Penalty Shootout' : stageStr;

  const lines = ['🚨 THERE\'S BEEN A TIE! 🚨'];
  lines.push(contextStr + ' · ' + tl(match.homeTeam) + ' ' + hs + '–' + as_ + ' ' + tl(match.awayTeam));
  lines.push('');

  const affected = [];
  if (ho) affected.push(ho);
  if (ao && ao !== ho) affected.push(ao);
  if (affected.length > 0) {
    lines.push('💸 ' + affected.join(' & ') + ' each -$10 → Pot: $' + tiePotTotal);
  } else {
    lines.push('Tie pot: $' + tiePotTotal);
  }

  const text = lines.join('\n');
  console.log('WC tie GroupMe:\n' + text);

  if (GROUPME_DRY_RUN || !WC_GROUPME_BOT_ID) {
    console.log('[DRY RUN] Would post tie notification');
    return;
  }
  const body = JSON.stringify({ bot_id: WC_GROUPME_BOT_ID, text: text });
  try {
    await new Promise(function(resolve, reject) {
      const req = https.request({
        hostname: 'api.groupme.com',
        path: '/v3/bots/post',
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, function(r) { r.resume(); r.on('end', resolve); });
      req.on('error', reject);
      req.write(body);
      req.end();
    });
    console.log('WC tie GroupMe posted: ' + match.homeTeam + ' vs ' + match.awayTeam);
  } catch(e) {
    console.error('WC tie GroupMe failed:', e.message);
  }
}

// ── WC full schedule load: fetch all tournament dates from ESPN into Firebase ──
async function runWCScheduleLoad() {
  if (!firebaseReady) return { error: 'Firebase not ready' };

  const startDate = new Date('2026-06-11');
  const endDate   = new Date('2026-07-19');
  const dates = [];
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const dy = String(d.getDate()).padStart(2, '0');
    dates.push('' + y + mo + dy);
  }

  console.log('WC schedule load: fetching ' + dates.length + ' dates from ESPN...');
  const allFetched = {};
  const BATCH = 5;
  for (let i = 0; i < dates.length; i += BATCH) {
    const batch = dates.slice(i, i + BATCH);
    const results = await Promise.all(batch.map(function(d) { return fetchWCMatchesForDate(d); }));
    results.forEach(function(r) { Object.assign(allFetched, r); });
    if (i + BATCH < dates.length) await new Promise(function(r) { setTimeout(r, 300); });
  }

  console.log('WC schedule load: ESPN returned ' + Object.keys(allFetched).length + ' matches across all dates');
  try {
    const db = admin.database();
    const existingSnap = await db.ref('wc26_live/matches').get();
    const existing = existingSnap.exists() ? (existingSnap.val() || {}) : {};

    const merged = Object.assign({}, allFetched);
    Object.keys(existing).forEach(function(id) {
      if (merged[id]) {
        if (existing[id].isPenaltyShootout && !merged[id].isPenaltyShootout) merged[id].isPenaltyShootout = true;
        if (existing[id].status === 'final' && merged[id].status !== 'final') merged[id] = existing[id];
      } else {
        merged[id] = existing[id];
      }
    });

    await db.ref('wc26_live/matches').set(merged);
    await db.ref('wc26_live/updated').set(new Date().toISOString());


    const byStatus = { scheduled: 0, live: 0, final: 0, other: 0 };
    Object.values(merged).forEach(function(m) {
      byStatus[m.status] !== undefined ? byStatus[m.status]++ : byStatus.other++;
    });

    lastWCScheduleLoadTime = Date.now();
    console.log('WC schedule load complete:', Object.keys(merged).length, 'total matches, byStatus:', byStatus);
    return { ok: true, total: Object.keys(merged).length, byStatus: byStatus, updated: new Date().toISOString() };
  } catch(e) {
    console.error('WC schedule load error:', e.message);
    return { error: e.message };
  }
}

// WC static routes (before parameterized to avoid collision)
app.get('/wc/matches', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  try {
    const snap = await admin.database().ref('wc26_live').get();
    res.json(snap.exists() ? snap.val() : {});
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/wc/matches/seed', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  const SEED_GROUPS = {
    A:['Mexico','South Africa','South Korea','Czechia'],
    B:['Canada','Bosnia-Herzegovina','Qatar','Switzerland'],
    C:['Brazil','Morocco','Haiti','Scotland'],
    D:['United States','Paraguay','Australia','Türkiye'],
    E:['Germany','Curaçao','Ivory Coast','Ecuador'],
    F:['Netherlands','Japan','Sweden','Tunisia'],
    G:['Belgium','Egypt','Iran','New Zealand'],
    H:['Spain','Cape Verde','Saudi Arabia','Uruguay'],
    I:['France','Senegal','Iraq','Norway'],
    J:['Argentina','Algeria','Austria','Jordan'],
    K:['Portugal','Congo DR','Uzbekistan','Colombia'],
    L:['England','Croatia','Ghana','Panama']
  };
  // Weighted random goal count: skewed toward 0-2 goals
  function randGoals() {
    const r = Math.random();
    if (r < 0.20) return 0;
    if (r < 0.50) return 1;
    if (r < 0.75) return 2;
    if (r < 0.90) return 3;
    return 4;
  }
  const matches = {};
  let id = 9000;
  const baseDate = new Date('2026-06-11T18:00:00Z');
  Object.entries(SEED_GROUPS).forEach(function([group, teams]) {
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const d = new Date(baseDate);
        d.setDate(d.getDate() + id - 9000);
        matches['seed_' + id] = {
          id: 'seed_' + id,
          date: d.toISOString(),
          name: teams[i] + ' vs ' + teams[j],
          stage: 'group', group: group,
          homeTeam: teams[i], awayTeam: teams[j],
          homeScore: randGoals(), awayScore: randGoals(),
          status: 'final', isPenaltyShootout: false
        };
        id++;
      }
    }
  });
  try {
    await admin.database().ref('wc26_live/matches').set(matches);
    await admin.database().ref('wc26_live/updated').set(new Date().toISOString());
    res.json({ ok: true, matchCount: Object.keys(matches).length });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/wc/matches/seed-full', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });

  const GROUPS = {
    A:['Mexico','South Africa','South Korea','Czechia'],
    B:['Canada','Bosnia-Herzegovina','Qatar','Switzerland'],
    C:['Brazil','Morocco','Haiti','Scotland'],
    D:['United States','Paraguay','Australia','Türkiye'],
    E:['Germany','Curaçao','Ivory Coast','Ecuador'],
    F:['Netherlands','Japan','Sweden','Tunisia'],
    G:['Belgium','Egypt','Iran','New Zealand'],
    H:['Spain','Cape Verde','Saudi Arabia','Uruguay'],
    I:['France','Senegal','Iraq','Norway'],
    J:['Argentina','Algeria','Austria','Jordan'],
    K:['Portugal','Congo DR','Uzbekistan','Colombia'],
    L:['England','Croatia','Ghana','Panama']
  };

  function rg() { const r=Math.random(); return r<.20?0:r<.50?1:r<.75?2:r<.90?3:4; }
  function shuffleArr(a) { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];} return b; }
  function mkDate(daysFromStart, slot) {
    const d = new Date('2026-06-11T00:00:00Z');
    d.setDate(d.getDate() + daysFromStart);
    d.setUTCHours(15 + (slot % 3) * 3); // 15:00, 18:00, 21:00 UTC
    return d.toISOString();
  }

  const matches = {};
  let mid = 8000;
  const stats = {}; // team -> { mp,w,d,l,gf,ga,pts }
  Object.values(GROUPS).flat().forEach(t => { stats[t] = {mp:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}; });

  // ── Group stage (days 0–16) ──────────────────────────────────────
  let gDay = 0, slotInDay = 0;
  Object.entries(GROUPS).forEach(([grp, teams]) => {
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const hs = rg(), as_ = rg();
        const id = 'fs_g_' + (mid++);
        matches[id] = { id, date: mkDate(gDay, slotInDay), stage: 'group', group: grp,
          homeTeam: teams[i], awayTeam: teams[j], homeScore: hs, awayScore: as_, status: 'final', isPenaltyShootout: false };
        stats[teams[i]].mp++; stats[teams[j]].mp++;
        stats[teams[i]].gf += hs; stats[teams[i]].ga += as_;
        stats[teams[j]].gf += as_; stats[teams[j]].ga += hs;
        if (hs > as_) { stats[teams[i]].w++; stats[teams[i]].pts += 3; stats[teams[j]].l++; }
        else if (as_ > hs) { stats[teams[j]].w++; stats[teams[j]].pts += 3; stats[teams[i]].l++; }
        else { stats[teams[i]].d++; stats[teams[i]].pts++; stats[teams[j]].d++; stats[teams[j]].pts++; }
        slotInDay++;
        if (slotInDay >= 4) { slotInDay = 0; gDay++; }
      }
    }
    gDay++; slotInDay = 0; // gap day between groups
  });

  // ── Determine advancing teams ────────────────────────────────────
  function sortTeams(teams) {
    return [...teams].sort((a, b) => {
      const sa = stats[a], sb = stats[b];
      if (sb.pts !== sa.pts) return sb.pts - sa.pts;
      const gda = sa.gf - sa.ga, gdb = sb.gf - sb.ga;
      if (gdb !== gda) return gdb - gda;
      return sb.gf - sa.gf;
    });
  }

  const winners = [], runners = [], thirds = [];
  Object.entries(GROUPS).forEach(([, teams]) => {
    const s = sortTeams(teams);
    winners.push(s[0]); runners.push(s[1]); thirds.push(s[2]);
  });
  const best8thirds = sortTeams(thirds).slice(0, 8);
  const r32teams = shuffleArr([...winners, ...runners, ...best8thirds]); // 32 teams, random bracket

  // ── Knockout helper ──────────────────────────────────────────────
  function ko(home, away, stage, day, slot) {
    const hs = rg(), as_ = rg();
    const isPK = (hs === as_); // draws in knockout → PK
    const winner = isPK ? (Math.random() < 0.5 ? home : away) : (hs > as_ ? home : away);
    const id = 'fs_' + stage + '_' + (mid++);
    matches[id] = { id, date: mkDate(day, slot), stage, homeTeam: home, awayTeam: away,
      homeScore: hs, awayScore: as_, status: 'final', isPenaltyShootout: isPK };
    return winner;
  }

  // R32 — days 17–22 (16 matches, 3/day)
  let cur = r32teams, nxt = [];
  for (let i = 0; i < cur.length; i += 2)
    nxt.push(ko(cur[i], cur[i+1], 'r32', 17 + Math.floor(i / 6), i % 3));

  // R16 — days 23–26 (8 matches, 2/day)
  cur = nxt; nxt = [];
  for (let i = 0; i < cur.length; i += 2)
    nxt.push(ko(cur[i], cur[i+1], 'r16', 23 + Math.floor(i / 2), i % 2));

  // QF — days 27–29 (4 matches)
  cur = nxt; nxt = [];
  for (let i = 0; i < cur.length; i += 2)
    nxt.push(ko(cur[i], cur[i+1], 'qf', 27 + i, 0));

  // SF — days 33–34 (2 matches); track losers for 3rd place
  cur = nxt; nxt = []; const sfLosers = [];
  for (let i = 0; i < cur.length; i += 2) {
    const hs = rg(), as_ = rg(), isPK = (hs === as_);
    const winner = isPK ? (Math.random() < 0.5 ? cur[i] : cur[i+1]) : (hs > as_ ? cur[i] : cur[i+1]);
    sfLosers.push(winner === cur[i] ? cur[i+1] : cur[i]);
    const id = 'fs_sf_' + (mid++);
    matches[id] = { id, date: mkDate(33 + Math.floor(i/2), 0), stage: 'sf',
      homeTeam: cur[i], awayTeam: cur[i+1], homeScore: hs, awayScore: as_, status: 'final', isPenaltyShootout: isPK };
    nxt.push(winner);
  }

  // 3rd place — day 37
  ko(sfLosers[0], sfLosers[1], 'sf', 37, 0);

  // Final — day 38
  ko(nxt[0], nxt[1], 'final', 38, 0);

  const bySt = {};
  Object.values(matches).forEach(m => { bySt[m.stage] = (bySt[m.stage]||0) + 1; });

  try {
    await admin.database().ref('wc26_live/matches').set(matches);
    await admin.database().ref('wc26_live/updated').set(new Date().toISOString());
    res.json({ ok: true, total: Object.keys(matches).length, byStage: bySt });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/wc/matches/refresh', async function(req, res) {
  const result = await pushWCMatchesToFirebase();
  if (result.error) return res.status(502).json(result);
  res.json(result);
});

// Force-refresh a specific date from ESPN — bypasses the live→scheduled guard so hung games can be resolved
app.post('/wc/matches/refresh-date', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  const { date } = req.body; // YYYYMMDD
  if (!date || !/^\d{8}$/.test(date)) return res.status(400).json({ error: 'date required in YYYYMMDD format' });
  try {
    const fetched = await fetchWCMatchesForDate(date);
    if (!Object.keys(fetched).length) return res.json({ ok: true, fetched: 0, note: 'ESPN returned no matches for ' + date });
    const db = admin.database();
    const snap = await db.ref('wc26_live/matches').get();
    const existing = snap.exists() ? (snap.val() || {}) : {};
    const merged = Object.assign({}, existing, fetched);
    Object.keys(existing).forEach(function(id) {
      if (!merged[id]) return;
      // Still protect confirmed finals from regressing to scheduled (ESPN transient stale data)
      if (existing[id].status === 'final' && merged[id].status === 'scheduled') {
        merged[id] = existing[id];
        return;
      }
      // Preserve manual PK override
      if (existing[id].isPenaltyShootout && !merged[id].isPenaltyShootout) {
        merged[id].isPenaltyShootout = true;
      }
    });
    await db.ref('wc26_live/matches').set(merged);
    await db.ref('wc26_live/updated').set(new Date().toISOString());
    console.log('WC refresh-date ' + date + ': ' + Object.keys(fetched).length + ' matches fetched from ESPN');
    res.json({ ok: true, fetched: Object.keys(fetched).length, date: date, updated: new Date().toISOString() });
  } catch(e) {
    console.error('WC refresh-date error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

app.post('/wc/groupme', async function(req, res) {
  const result = await postWCDailyGroupMe();
  if (result.error) return res.status(502).json(result);
  res.json(result);
});

app.post('/wc/matches/clear', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  try {
    await admin.database().ref('wc26_live/matches').remove();
    await admin.database().ref('wc26_live/updated').set(new Date().toISOString());
    console.log('WC matches cleared by commissioner');
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/wc/matches/manual', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  const match = req.body;
  if (!match.id || !match.homeTeam || !match.awayTeam) return res.status(400).json({ error: 'id, homeTeam, awayTeam required' });
  try {
    await admin.database().ref('wc26_live/matches/' + match.id).set(match);
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/wc/matches/:id/pk', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  try {
    await admin.database().ref('wc26_live/matches/' + req.params.id + '/isPenaltyShootout').set(!!req.body.isPenaltyShootout);
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// WC: raw ESPN response — ?date=YYYYMMDD optional, defaults to today
app.get('/wc/matches/raw', async function(req, res) {
  try {
    const dateStr = req.query.date || null;
    const path = '/apis/site/v2/sports/soccer/fifa.world/scoreboard' + (dateStr ? '?dates=' + dateStr : '');
    const result = await httpsGet(
      'site.api.espn.com',
      path,
      { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://www.espn.com/' }
    );
    const parsed = result.status === 200 ? JSON.parse(result.body) : null;
    const events = parsed ? (parsed.events || []) : [];
    res.json({
      status: result.status,
      date: dateStr || 'today',
      eventCount: events.length,
      matchesParsed: parseESPNEvents(events),
      raw: parsed
    });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// WC: load full tournament schedule from ESPN into Firebase
app.post('/wc/schedule/load', async function(req, res) {
  const result = await runWCScheduleLoad();
  if (result.error) return res.status(result.error === 'Firebase not ready' ? 503 : 500).json(result);
  res.json(result);
});

// WC draft routes
app.get('/wc/:slug', function(req, res) { res.json(getOrCreateWCDraft(req.params.slug)); });

app.post('/wc/:slug/setup', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  const { name, owners } = req.body;
  if (name) draft.name = name;
  if (owners && owners.length >= 2) {
    draft.owners = owners;
    draft.picks = {};
    owners.forEach(function(o) { draft.picks[o] = []; });
  }
  draft.status = 'lobby';
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/wc/:slug/start', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  if (draft.status !== 'lobby') return res.status(400).json({ error: 'Not in lobby' });
  draft.pickOrder = (req.body && req.body.pickOrder) || shuffle(draft.owners);
  const teamsPerOwner = Math.floor(WC_TEAMS.length / draft.owners.length);
  const totalToPick = teamsPerOwner * draft.owners.length;
  draft.pickSequence = generateWCPickSequence(draft.pickOrder, totalToPick);
  draft.currentPickIndex = 0;
  draft.status = 'drafting';
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/wc/:slug/reset', function(req, res) {
  delete wcDrafts[req.params.slug];
  const fresh = getOrCreateWCDraft(req.params.slug);
  broadcast(req.params.slug, { type: 'state', draft: fresh });
  res.json(fresh);
});

app.post('/wc/:slug/pick', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  if (draft.status !== 'drafting') return res.status(400).json({ error: 'Not drafting' });
  const { owner, team } = req.body;
  draft.undoStack.push({ teams: JSON.parse(JSON.stringify(draft.teams)), picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, status: draft.status });
  draft.redoStack = [];
  draft.teams = draft.teams.filter(function(t) { return t.name !== team.name; });
  if (!draft.picks[owner]) draft.picks[owner] = [];
  draft.picks[owner].push(team);
  const justPickedIndex = draft.currentPickIndex;
  draft.currentPickIndex++;
  if (draft.currentPickIndex >= draft.pickSequence.length) draft.status = 'complete';
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
  // Post to GroupMe after responding (non-blocking)
  postWCPickGroupMe(draft, team, owner, justPickedIndex).catch(function(e) { console.error('WC GroupMe error:', e.message); });
});

app.post('/wc/:slug/undo', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  if (!draft.undoStack.length) return res.status(400).json({ error: 'Nothing to undo' });
  draft.redoStack.push({ teams: JSON.parse(JSON.stringify(draft.teams)), picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, status: draft.status });
  const prev = draft.undoStack.pop();
  Object.assign(draft, prev);
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/wc/:slug/redo', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  if (!draft.redoStack.length) return res.status(400).json({ error: 'Nothing to redo' });
  draft.undoStack.push({ teams: JSON.parse(JSON.stringify(draft.teams)), picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, status: draft.status });
  const next = draft.redoStack.pop();
  Object.assign(draft, next);
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/wc/:slug/seed', function(req, res) {
  const draft = getOrCreateWCDraft(req.params.slug);
  if (draft.status !== 'drafting') return res.status(400).json({ error: 'Not drafting' });
  draft.undoStack.push({ teams: JSON.parse(JSON.stringify(draft.teams)), picks: JSON.parse(JSON.stringify(draft.picks)), currentPickIndex: draft.currentPickIndex, status: draft.status });
  draft.redoStack = [];
  const remaining = shuffle([...draft.teams]);
  const seq = draft.pickSequence;
  let ri = 0;
  for (let i = draft.currentPickIndex; i < seq.length; i++) {
    const owner = seq[i].owner;
    const team = remaining[ri++];
    if (!team) break;
    if (!draft.picks[owner]) draft.picks[owner] = [];
    draft.picks[owner].push(team);
  }
  draft.teams = [];
  draft.currentPickIndex = seq.length;
  draft.status = 'complete';
  broadcast(req.params.slug, { type: 'state', draft: draft });
  res.json(draft);
});

app.post('/wc/:slug/finalize', async function(req, res) {
  if (!firebaseReady) return res.status(503).json({ error: 'Firebase not ready' });
  const draft = getOrCreateWCDraft(req.params.slug);
  const teamOwners = {};
  Object.keys(draft.picks).forEach(function(owner) {
    (draft.picks[owner] || []).forEach(function(team) { teamOwners[team.name] = owner; });
  });
  try {
    const db = admin.database();
    await db.ref('wc26_live/teamOwners').set(teamOwners);
    await db.ref('wc26_live/config').set({ participants: draft.owners, draftName: draft.name, finalizedAt: new Date().toISOString() });
    draft.status = 'finalized';
    broadcast(req.params.slug, { type: 'state', draft: draft });
    res.json({ ok: true, teamOwners: teamOwners, participants: draft.owners });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ── Server + WebSocket ────────────────────────────────────────────
const server = http.createServer(app);
const wss = new WebSocketServer({ server: server });

wss.on('connection', function(ws, req) {
  const url = new URL(req.url, 'http://localhost');
  const slug = url.searchParams.get('slug');
  const type = url.searchParams.get('type');
  if (!slug) return ws.close();
  if (!clients[slug]) clients[slug] = new Set();
  clients[slug].add(ws);
  const draft = type === 'wc' ? getOrCreateWCDraft(slug) : getOrCreateDraft(slug);
  ws.send(JSON.stringify({ type: 'state', draft: draft }));
  ws.on('close', function() { clients[slug].delete(ws); });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, function() { console.log('Golf server running on port ' + PORT); });

/* gyou.in shared behaviors: site menu + shared helpers.
   Load with <script src="site.js" defer></script> after the sitebar markup.

   The Active section of the menu mirrors the homepage: it reads the same
   Firebase site_config the commissioner panel writes, so activating a
   card on the home page adds its link here automatically. */

(function () {
  const FIREBASE_BASE = 'https://giesener-bets-default-rtdb.firebaseio.com';

  /* Menu metadata per homepage card id (index.html CARDS). Cards without
     a page yet are simply absent — add an entry when the page exists. */
  const MENU_CARDS = {
    'dunlap-2026': { href: 'dunlap.html', label: "Matt's 2026 Goals", icon: '🦌' },
    'sunday-lines': { href: 'sunday-bets.html', label: 'Sunday Bets', icon: '🔥' },
    'nba-ous': { href: 'nba-ous.html', label: 'NBA Over/Under', icon: '🏀' },
    'midterms-2026': { href: 'midterms.html', label: '2026 Midterms', icon: '🗳️' },
    'nfl-playoffs': { href: 'nfl-playoffs.html', label: 'NFL Playoff Fantasy', icon: '🏈' },
    'nfl-9s': { href: 'nfl-9s.html', label: 'NFL Playoff 9s', icon: '💰' },
  };
  const HISTORY = [
    { href: 'bernie.html', label: 'The Bernie Bet', icon: '☠️' },
    { href: 'nba-history.html', label: 'NBA Playoff History', icon: '🏀' },
    { href: 'golf.html', label: 'Golf Major History', icon: '⛳' },
    { href: 'wc-draft.html?slug=wc2026', label: 'World Cup 2026', icon: '⚽' },
    { href: 'nfl-9s.html?archive=9s26', label: 'NFL 9s 2025-26', icon: '💰' },
  ];
  /* Same fallback the homepage uses when Firebase is unreachable. */
  const DEFAULT_ACTIVE = [];

  let menu = null;

  function itemHtml(item, here) {
    const current = item.href.split('?')[0] === here ? ' class="current"' : '';
    return `<a href="${item.href}"${current}><span>${item.icon}</span>${item.label}</a>`;
  }

  function setMenu(activeIds) {
    if (!menu) return;
    const here = (location.pathname.split('/').pop() || 'index.html');
    const active = activeIds.filter(id => MENU_CARDS[id]).map(id => MENU_CARDS[id]);
    const meName = window.GAYI && GAYI.me();
    menu.innerHTML = [
      `<a href="#" data-you><span>👤</span>${meName ? meName : 'Who are you?'}<em class="sb-you-sub">${notifyLabel()}</em></a>`,
      itemHtml({ href: 'index.html', label: 'Home', icon: '🏠' }, here),
      active.length ? '<div class="sb-group">Active</div>' : '',
      ...active.map(i => itemHtml(i, here)),
      '<div class="sb-group">History</div>',
      ...HISTORY.map(i => itemHtml(i, here)),
    ].join('');
  }

  function loadActiveCards() {
    fetch(`${FIREBASE_BASE}/site_config.json`)
      .then(r => r.json())
      .then(cfg => {
        cfg = cfg || {};
        const states = cfg.cards || {};
        const hidden = cfg.cardHidden || {};
        DEFAULT_ACTIVE.forEach(id => { if (!(id in states)) states[id] = true; });
        // A custom card switched on for a page that has a menu entry turns that entry on.
        const page = h => String(h || '').split('#')[0].split('?')[0];
        Object.entries(cfg.customCards || {}).forEach(([cid, c]) => {
          if (!c || states[cid] !== true || hidden[cid]) return;
          const id = Object.keys(MENU_CARDS).find(k => MENU_CARDS[k].href === page(c.href));
          if (id) states[id] = true;
        });
        const order = Array.isArray(cfg.cardOrder) ? cfg.cardOrder : [];
        const ids = Object.keys(MENU_CARDS)
          .filter(id => states[id] === true && !hidden[id])
          .sort((a, b) => ((order.indexOf(a) + 1) || 999) - ((order.indexOf(b) + 1) || 999));
        setMenu(ids);
      })
      .catch(() => {});
  }

  /* Line icons for the bar (18px, currentColor). Pages keep writing emoji
     in their markup; init() swaps the known ones so every page matches. */
  const svg = d => `<svg class="sb-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    bulb: svg('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z"/>'),
    refresh: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
    book: svg('<path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 17v4H6"/>'),
  };
  const EMOJI_ICON = { '🏠': 'home', '☰': 'menu', '⚙': 'gear', '⚙️': 'gear', '💡': 'bulb', '📖': 'book' };
  function iconify(el) {
    const k = EMOJI_ICON[el.textContent.trim()];
    if (k) { el.innerHTML = ICONS[k]; el.classList.add('sb-icon'); }
  }

  /* Large title: on subpages the bar repeats the page's big heading. Hide
     the bar copy while that heading is on screen and fade it in once it
     scrolls away, like an iOS app. */
  function collapseTitle(bar) {
    const t = bar.querySelector('.sb-title');
    if (!t || !bar.querySelector('.sb-home') || !('IntersectionObserver' in window)) return;
    const words = s => (s.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
    const mine = new Set(words(t.textContent));
    const h = [...document.querySelectorAll('h1, [class*="title"]')].find(el => {
      if (bar.contains(el) || el.closest('.pw-gate, .modal, .modal-bg, .gy-wrap, [id*="modal"], [class*="modal"]') || !el.offsetParent) return false;
      return parseFloat(getComputedStyle(el).fontSize) >= 22 && words(el.textContent).some(w => mine.has(w));
    });
    if (!h) return;
    t.classList.add('sb-collapsible');
    new IntersectionObserver(([e]) => t.classList.toggle('sb-shown', !e.isIntersecting && e.boundingClientRect.top < 60), { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` }).observe(h);
  }

  // iPhone/iPad zoom in when a text box is tapped and stay zoomed. A viewport
  // capped at scale 1 stops that, and iOS still allows pinch-zoom with it.
  // (Android would lose pinch-zoom, so it's iOS only; there the 16px rule
  // in site.css does the job.)
  (function noTapZoom() {
    const iOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!iOS) return;
    let m = document.querySelector('meta[name=viewport]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    const c = (m.content || 'width=device-width, initial-scale=1').replace(/,?\s*maximum-scale=[^,]*/g, '');
    m.content = c + ', maximum-scale=1';
  })();

  /* The mark: Giesener in one white line (icons/giesener.svg). Home page: coin +
     wordmark. Every other page: the coin is the home button. */
  const FACE = `<svg class="sb-face-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.3 27 C17.2 21.5 17.6 16 21 12.6 C23.2 10.4 25.8 9.6 28 9.8 C30.6 7.6 35.6 7 40 8.8 C44.6 10.6 47.2 14.6 46.8 19.6 C46.6 22.2 46.2 24.6 45.6 27"/> <path d="M19.3 26.4 C19.8 22.6 21.6 20.2 24.2 19.6 C28 18.7 31 18.4 34.2 16.9 C37.8 15.3 42.6 16 44.6 19.6 C45.3 21.2 45.6 23.6 45.6 26.4"/> <path d="M23.6 18.6 C24.6 15.2 27.2 13 30.4 12.6" stroke-width="1.4"/> <path d="M29.4 17.2 C32.2 13.4 37.2 11.8 42 13.6" stroke-width="1.4"/> <path d="M19.3 26.4 C19.1 36.4 21.6 44.4 26.1 48.9 C29.6 52.4 34.4 52.4 37.9 48.9 C42.4 44.4 44.9 36.4 45.6 26.4"/> <path d="M19.4 29.6 C16.5 28.4 15.4 31.4 16.2 34.4 C16.9 36.8 18.1 37.8 20 37.4"/> <path d="M45.4 29.6 C48.3 28.4 49.4 31.4 48.6 34.4 C47.9 36.8 46.7 37.8 44.8 37.4"/> <g stroke-width="1.4"> <rect x="20.8" y="27" width="10.2" height="7" rx="2.8"/> <rect x="33.8" y="27" width="10.2" height="7" rx="2.8"/> <path d="M31 29.1 C31.9 28.4 32.9 28.4 33.8 29.1 M20.8 28.6 L19.4 28.3 M44 28.6 L45.4 28.3"/> </g> <path d="M32.8 34.4 C32.4 35.9 31.8 37.1 31.2 38.2 C32 38.9 33.1 39 34.1 38.5" stroke-width="1.6"/> <path d="M25.2 42.2 C28.6 43.4 35.6 43.4 39 42.2 C37.8 45.9 35.2 47.6 32.1 47.6 C29 47.6 26.4 45.9 25.2 42.2 Z" stroke-width="1.7"/> <path d="M26.4 43.3 C28.7 45 35.5 45 37.8 43.3" stroke-width="1.1"/> <path d="M27 51 L26.6 55.4 M37 51 L37.4 55.4"/> <path d="M26.6 55.4 L29.4 61 L32 57.4 L34.6 61 L37.4 55.4"/> <path d="M26.6 55.4 C21.5 56 16.5 58 13.5 61.5 M37.4 55.4 C42.5 56 47.5 58 50.5 61.5"/> <path d="M23.4 56.3 L28.5 64 M40.6 56.3 L35.5 64" stroke-width="1.6"/></svg>`;
  function brand(bar) {
    const home = bar.querySelector('.sb-home');
    if (home) {
      home.classList.add('sb-coin'); home.classList.remove('sb-icon');
      home.innerHTML = FACE;
      home.setAttribute('aria-label', 'Home');
      return;
    }
    const t = bar.querySelector('.sb-title');
    if (!t || !/giesener/i.test(t.textContent)) return;
    const a = document.createElement('a');
    a.className = 'sb-coin'; a.href = 'index.html'; a.setAttribute('aria-label', 'Giesener, are you in?');
    a.innerHTML = FACE;
    bar.insertBefore(a, t);
    t.classList.add('sb-word');
    t.innerHTML = '<b>Giesener</b><span>, are you in</span><i>?</i>';
  }

  function init() {
    const bar = document.querySelector('.sitebar');
    if (!bar) return;
    const actions = bar.querySelector('.sb-actions');
    if (!actions) return;
    bar.querySelectorAll('.sb-home, .sb-btn').forEach(iconify);
    brand(bar);
    // Wait a beat: most pages paint their heading from script after load.
    setTimeout(() => collapseTitle(bar), 600);

    const btn = document.createElement('button');
    btn.className = 'sb-btn sb-icon';
    btn.setAttribute('aria-label', 'Site menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = ICONS.menu;

    menu = document.createElement('nav');
    menu.className = 'sb-menu';
    menu.setAttribute('aria-label', 'All bets');
    setMenu(DEFAULT_ACTIVE);
    loadActiveCards();

    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', e => {
      if (!menu.contains(e.target)) {
        menu.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    // In the installed app there's no browser reload button (and no pull to
    // refresh on iPhone), so give it one: check for a new version, then reload.
    if (standalone()) {
      const rb = document.createElement('button');
      rb.className = 'sb-btn sb-icon sb-refresh';
      rb.setAttribute('aria-label', 'Refresh');
      rb.innerHTML = ICONS.refresh;
      rb.addEventListener('click', async () => {
        rb.classList.add('spin');
        try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await Promise.race([reg.update(), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
        // Drop the saved copies (all but the offline page) so this load comes straight from the server.
        try { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (!/offline\.html$/.test(r.url)) await c.delete(r); } } catch (e) {}
        sessionStorage.setItem('gayi_upd', Date.now());
        location.reload();
      });
      actions.appendChild(rb);
      // Coming back to the app after a while: start fresh.
      let hiddenAt = 0;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000) location.reload();
      });
    }
    actions.appendChild(btn);
    bar.appendChild(menu);
    menu.addEventListener('click', e => {
      const you = e.target.closest('[data-you]');
      if (!you) return;
      e.preventDefault();
      menu.classList.remove('open');
      openYou();
    });
    if (new URLSearchParams(location.search).get('you') === '1') openYou();
  }


  /* Shared helpers — adopt in pages as they get touched. */
  window.GAYI = window.GAYI || {};
  window.GAYI.fmtMoney = function (n) {
    return n === 0 ? '$0' : (n > 0 ? '+$' : '-$') + Math.abs(n).toLocaleString();
  };
  GAYI.color = n => (window.gayiColor ? gayiColor(n) : '#888');

  /* Home dashboard feed. A bet page calls GAYI.report(id, summary) once it
     has worked out its standings; the home page reads dash/ to show where
     you stand everywhere without re-implementing every bet's scoring.
       summary = { title, href, status: 'live'|'open'|'final', line,
                   rows: [{ name, value, net? , rank? , note? }],
                   next?: { label, at } }   (at = ms timestamp)
     Writes only when the summary changed (or every 6h, to refresh "as of"). */
  GAYI.report = function (id, summary) {
    try {
      const body = JSON.stringify(summary);
      const key = 'gayi_rep_' + id, prev = JSON.parse(localStorage.getItem(key) || 'null');
      if (prev && prev.b === body && Date.now() - prev.t < 6 * 3600 * 1000) return;
      fetch(`${FIREBASE_BASE}/dash/${encodeURIComponent(id)}.json`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, summary, { at: Date.now() })),
      }).then(r => { if (r.ok) localStorage.setItem(key, JSON.stringify({ b: body, t: Date.now() })); }).catch(() => {});
    } catch (e) {}
  };

  /* ── App layer: one identity across every bet, push notifications, install ──
     Identity: localStorage gayi_me. Bet pages fall back to it when they don't
     have their own saved name yet, and set it when you pick a name there.
     Push: the server (server.js /push/*) stores subscriptions and sends them. */
  const API = localStorage.getItem('gayi_api') || 'https://reasonable-illumination-production-6e9a.up.railway.app';
  const PEOPLE = ['Adam', 'Andrew', 'Ben', 'Evan', 'Jake', 'Jared', 'Lex', 'Marc', 'Mark', 'Matt', 'Max', 'Mike', 'Theo', 'Zach'];
  const TOPICS = [
    ['clock', "When I'm on the clock in a draft"],
    ['mine', 'When one of my teams cashes'],
    ['all9s', 'Every cash in the NFL 9s'],
  ];
  GAYI.PEOPLE = PEOPLE;
  GAYI.me = () => localStorage.getItem('gayi_me') || '';
  GAYI.setMe = function (name) {
    if (name) localStorage.setItem('gayi_me', name); else localStorage.removeItem('gayi_me');
    syncSub();
    if (menu) loadActiveCards();
    window.dispatchEvent(new CustomEvent('gayi-me', { detail: name }));
  };
  GAYI.api = API;

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; paintYou(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
    // A new version took over: reload right away if nobody's looking, else on the next return.
    let hadController = !!navigator.serviceWorker.controller, stale = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; } // first install, not an update
      if (document.visibilityState === 'hidden') location.reload(); else stale = true;
    });
    document.addEventListener('visibilitychange', () => { if (stale && document.visibilityState === 'visible') location.reload(); });
    // The worker found a newer copy of this page or its files: reload now if the
    // page only just opened, otherwise as soon as it's out of sight or refocused.
    const opened = Date.now();
    navigator.serviceWorker.addEventListener('message', e => {
      if (!e.data || e.data.type !== 'gayi-updated') return;
      const last = +sessionStorage.getItem('gayi_upd') || 0;
      if (Date.now() - last < 30000) return; // at most one automatic reload every 30s
      const go = () => { sessionStorage.setItem('gayi_upd', Date.now()); location.reload(); };
      if (Date.now() - opened < 4000 || document.visibilityState === 'hidden') go(); else stale = true;
    });
  }

  function topics() { try { return Object.assign({ clock: true, mine: true, all9s: false }, JSON.parse(localStorage.getItem('gayi_topics') || '{}')); } catch (e) { return { clock: true, mine: true, all9s: false }; } }
  function notifyOn() { return localStorage.getItem('gayi_push') === 'on' && pushSupported() && Notification.permission === 'granted'; }
  function notifyLabel() { return notifyOn() ? '🔔 on' : ''; }
  async function currentSub() {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }
  function b64ToBytes(b64) {
    const pad = '='.repeat((4 - b64.length % 4) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }
  async function post(path, body) {
    const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Server ' + r.status);
    return j;
  }
  // Keep the server's copy of this phone's name and choices up to date.
  async function syncSub() {
    if (!notifyOn()) return;
    try { const sub = await currentSub(); if (sub) await post('/push/subscribe', { name: GAYI.me(), sub: sub.toJSON(), topics: topics(), ua: navigator.userAgent.slice(0, 120) }); } catch (e) {}
  }
  async function enablePush() {
    if (!GAYI.me()) { toastYou('Pick your name first.'); return; }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toastYou(perm === 'denied' ? 'Notifications are blocked. Allow them for this site in Settings.' : 'Notifications not turned on.'); paintYou(); return; }
      const { publicKey } = await (await fetch(API + '/push/key')).json();
      if (!publicKey) throw new Error('the server has no push key yet');
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
      localStorage.setItem('gayi_push', 'on');
      await post('/push/subscribe', { name: GAYI.me(), sub: sub.toJSON(), topics: topics(), ua: navigator.userAgent.slice(0, 120) });
      toastYou('🔔 Notifications on');
    } catch (e) { localStorage.removeItem('gayi_push'); toastYou("Couldn't turn on notifications: " + e.message); }
    paintYou(); loadActiveCards();
  }
  async function disablePush() {
    try { const sub = await currentSub(); if (sub) { await post('/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
    localStorage.removeItem('gayi_push');
    paintYou(); loadActiveCards();
  }
  async function testPush() {
    try { const sub = await currentSub(); if (!sub) throw new Error('not subscribed'); await post('/push/test', { endpoint: sub.endpoint }); toastYou('Test sent. It should pop up in a few seconds.'); }
    catch (e) { toastYou('Test failed: ' + e.message); }
  }

  // ── "You" panel ──
  let you = null;
  function openYou() {
    if (!you) {
      you = document.createElement('div');
      you.className = 'gy-wrap';
      you.addEventListener('click', e => {
        const t = e.target.closest('[data-act]');
        if (e.target === you || e.target.classList.contains('gy-bg')) return closeYou();
        if (!t) return;
        const act = t.dataset.act;
        if (act === 'close') closeYou();
        else if (act === 'name') { GAYI.setMe(t.dataset.v === GAYI.me() ? '' : t.dataset.v); paintYou(); }
        else if (act === 'on') enablePush();
        else if (act === 'off') disablePush();
        else if (act === 'test') testPush();
        else if (act === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; paintYou(); }); }
      });
      you.addEventListener('change', e => {
        const t = e.target.closest('[data-topic]');
        if (!t) return;
        const tp = topics(); tp[t.dataset.topic] = t.checked;
        localStorage.setItem('gayi_topics', JSON.stringify(tp));
        syncSub();
      });
      document.body.appendChild(you);
    }
    paintYou();
    requestAnimationFrame(() => you.classList.add('open'));
  }
  function closeYou() { if (you) you.classList.remove('open'); }
  function toastYou(msg) { const el = you && you.querySelector('.gy-msg'); if (el) { el.textContent = msg; el.classList.add('show'); } }
  function paintYou() {
    if (!you) return;
    const me = GAYI.me();
    let push;
    if (!pushSupported()) push = isIOS && !standalone()
      ? `<div class="gy-note">On iPhone, notifications work once this site is on your Home Screen: tap <b>Share</b> <span class="gy-share">⎋</span> then <b>Add to Home Screen</b>, and open it from there.</div>`
      : `<div class="gy-note">This browser can't do notifications.</div>`;
    else if (isIOS && !standalone()) push = `<div class="gy-note">On iPhone, notifications work once this site is on your Home Screen: tap <b>Share</b> then <b>Add to Home Screen</b>, and open it from there.</div>`;
    else if (Notification.permission === 'denied') push = `<div class="gy-note">Notifications are blocked for this site. Allow them in your phone or browser settings, then come back.</div>`;
    else if (notifyOn()) {
      const tp = topics();
      push = `<div class="gy-topics">${TOPICS.map(([k, l]) => `<label class="gy-tog"><span>${l}</span><input type="checkbox" data-topic="${k}" ${tp[k] ? 'checked' : ''}><i></i></label>`).join('')}</div>
        <div class="gy-row"><button class="gy-btn ghost" data-act="test">Send a test</button><button class="gy-btn ghost" data-act="off">Turn off</button></div>`;
    } else push = `<button class="gy-btn" data-act="on" ${me ? '' : 'disabled'}>🔔 Turn on notifications</button>${me ? '' : '<div class="gy-note">Pick your name first, so the right alerts reach you.</div>'}`;
    let install = '';
    if (!standalone()) {
      if (deferredInstall) install = `<button class="gy-btn ghost" data-act="install">📲 Install the app</button>`;
      else if (isIOS) install = `<div class="gy-note">Add it to your Home Screen for the full-screen app: <b>Share</b> → <b>Add to Home Screen</b>.</div>`;
    }
    you.innerHTML = `<div class="gy-bg"></div><div class="gy" role="dialog" aria-label="You">
      <button class="gy-x" data-act="close" aria-label="Close">✕</button>
      <div class="gy-h">${me ? 'Hey, ' + me : 'Who are you?'}</div>
      <div class="gy-s">Used across every bet on the site, so pages know which picks and teams are yours. Saved on this device.</div>
      <div class="gy-names">${PEOPLE.map(n => `<button class="gy-name${n === me ? ' on' : ''}" data-act="name" data-v="${n}">${n}</button>`).join('')}</div>
      <div class="gy-sec">Notifications</div>
      ${push}
      ${install ? `<div class="gy-sec">App</div>${install}` : ''}
      <div class="gy-msg"></div>
    </div>`;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeYou(); });

  // Last, so everything above is defined before the menu first paints.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

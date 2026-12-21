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
    'oneoff-bets': { href: 'bets.html', label: 'One-Off Bets', icon: '🤝' },
    'bernie-bet': { href: 'bernie.html', label: 'The Bernie Bet', icon: '☠️' },
    'dunlap-2026': { href: 'dunlap.html', label: "Matt's 2026 Goals", icon: '🦌' },
    'sunday-lines': { href: 'sunday-bets.html', label: 'BBQC Sunday Bets', icon: '🔥' },
    'nba-ous': { href: 'nba-ous.html', label: 'NBA Over/Under', icon: '🏀' },
    'midterms-2026': { href: 'midterms.html', label: '2026 Midterms', icon: '🗳️' },
    'nfl-playoffs': { href: 'nfl-playoffs.html', label: 'NFL Playoff Fantasy', icon: '🏈' },
    'nfl-9s': { href: 'nfl-9s.html', label: 'NFL Playoff 9s', icon: '💰' },
  };
  const HISTORY = [
    { href: 'nba-history.html', label: 'NBA Playoff History', icon: '🏀' },
    { href: 'golf.html', label: 'Golf Major History', icon: '⛳' },
    { href: 'wc-draft.html?slug=wc2026', label: 'World Cup 2026', icon: '⚽' },
    { href: 'nfl-9s.html?archive=9s26', label: 'NFL 9s 2025-26', icon: '💰' },
  ];
  /* Same fallback the homepage uses when Firebase is unreachable. */
  const DEFAULT_ACTIVE = ['oneoff-bets', 'bernie-bet'];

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
        const order = Array.isArray(cfg.cardOrder) ? cfg.cardOrder : [];
        const ids = Object.keys(MENU_CARDS)
          .filter(id => states[id] === true && !hidden[id])
          .sort((a, b) => ((order.indexOf(a) + 1) || 999) - ((order.indexOf(b) + 1) || 999));
        setMenu(ids);
      })
      .catch(() => {});
  }

  function init() {
    const bar = document.querySelector('.sitebar');
    if (!bar) return;
    const actions = bar.querySelector('.sb-actions');
    if (!actions) return;

    const btn = document.createElement('button');
    btn.className = 'sb-btn';
    btn.setAttribute('aria-label', 'Site menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = '☰';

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

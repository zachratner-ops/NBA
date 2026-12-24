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
    'drinks': { href: 'drinks.html', label: 'Drinks', icon: '🍺' },
    'sunday-lines': { href: 'sunday-bets.html', label: 'Sunday Bets', icon: '🔥' },
    'nba-ous': { href: 'nba-ous.html', label: 'NBA Over/Under', icon: '🏀' },
    'midterms-2026': { href: 'midterms.html', label: 'Midterms', icon: '🗳️' },
    'nfl-playoffs': { href: 'nfl-playoffs.html', label: 'NFL Playoff Fantasy', icon: '🏈' },
    'nfl-9s': { href: 'nfl-9s.html', label: 'NFL Playoff 9s', icon: '💰' },
  };
  const EV = window.gayiEvent;
  const OPEN_ONEOFFS = EV ? EV.all.filter(e => e.open).map(e => ({ href: e.href, label: e.name, icon: e.icon })) : [];
  /* Same fallback the homepage uses when Firebase is unreachable. */
  const DEFAULT_ACTIVE = [];

  let menu = null;
  // Page tools (suggest a bet, commissioner mode, rules) live in the menu, not the bar,
  // so every page's bar is the same: coin, title, menu. The original buttons stay in the
  // page (hidden) and the menu items press them, so each page's own handlers still run.
  let TOOLS = [], lastActive = [];
  const TOOL_ICON = { 'Suggest a bet': '💡', 'Commissioner mode': '⚙️', 'Rules': '📖' };

  function itemHtml(item, here) {
    const current = item.href.split('?')[0] === here ? ' class="current"' : '';
    return `<a href="${item.href}"${current}><span>${item.icon}</span>${item.label}</a>`;
  }

  function setMenu(activeIds) {
    if (!menu) return;
    lastActive = activeIds;
    const here = (location.pathname.split('/').pop() || 'index.html');
    const active = activeIds.filter(id => MENU_CARDS[id] && id !== 'drinks').map(id => MENU_CARDS[id]);   // Drinks has its own spot below
    const meName = window.GAYI && GAYI.me();
    menu.innerHTML = [
      `<a href="#" data-you><span>👤</span>${meName ? meName : 'Who are you?'}<em class="sb-you-sub">${notifyLabel()}</em></a>`,
      itemHtml({ href: 'index.html', label: 'Home', icon: '🏠' }, here),
      // Past bets all live in the archive (All-time → Group), so the menu needs just the one link.
      '<a href="index.html#archive"><span>🗄️</span>Archive</a>',
      // Not a bet with a season: everyone's drink log is always one tap away.
      itemHtml({ href: 'drinks.html', label: 'Drinks', icon: '🍺' }, here),
      active.length || OPEN_ONEOFFS.length ? '<div class="sb-group">Active</div>' : '',
      ...active.map(i => itemHtml(i, here)),
      ...OPEN_ONEOFFS.map(i => itemHtml(i, here)),
      TOOLS.length ? '<div class="sb-group">This page</div>' : '',
      ...TOOLS.map((b, i) => { const l = b.getAttribute('aria-label'); return `<a href="#" data-tool="${i}"><span>${TOOL_ICON[l] || '•'}</span>${l}${b.classList.contains('active') ? '<em class="sb-you-sub">On</em>' : ''}</a>`; }),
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

  /* Line icons for the bar (1.125rem, currentColor). Pages keep writing emoji
     in their markup; init() swaps the known ones so every page matches. */
  const svg = d => `<svg class="sb-ic" viewBox="0 0 24 24" width="1.125rem" height="1.125rem" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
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

  /* Pull to refresh (installed app only; browsers have their own). Drag down
     from the top of the page: the header slides down and a refresh icon turns
     in the gap above it. Let go past the line and the page reloads fresh. */
  function hardRefresh() {
    return (async () => {
      try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await Promise.race([reg.update(), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
      // Fetch fresh copies of the pages and code into the saved set, then reload from it.
      // Fonts and the logo stay as saved, so the new page paints whole in one go
      // instead of in stages (no backup font, no empty coin).
      try {
        const keys = (await caches.keys()).filter(k => /^gayi-/.test(k));
        const c = keys.length && await caches.open(keys[keys.length - 1]);
        if (c) {
          const here = location.href.split('#')[0];
          const reqs = (await c.keys()).filter(r => !/\.(png|jpe?g|svg|woff2)(\?|$)/.test(r.url));
          if (!reqs.some(r => r.url === here)) reqs.push(new Request(here));
          await Promise.race([
            Promise.all(reqs.map(r => fetch(r.url, { cache: 'no-store' }).then(res => res.ok && c.put(r, res)).catch(() => {}))),
            new Promise(r => setTimeout(r, 4000)),
          ]);
        }
      } catch (e) {}
      sessionStorage.setItem('gayi_upd', Date.now());
      location.reload();
    })();
  }
  function pullToRefresh() {
    const root = document.documentElement, body = document.body;
    root.classList.add('gy-standalone');
    // The gap and icon live outside <body>, so moving the page is one transform on <body>.
    const fill = document.createElement('div');
    fill.className = 'gy-ptr-fill';
    root.appendChild(fill);
    const ptr = document.createElement('div');
    ptr.className = 'gy-ptr';
    // iOS activity spinner: 8 spokes that appear one by one as you pull, then spin.
    ptr.innerHTML = `<span class="gy-ptr-ic"><svg viewBox="0 0 28 28" width="1.75rem" height="1.75rem" aria-hidden="true">${
      Array.from({ length: 8 }, (_, i) => `<line x1="14" y1="3.5" x2="14" y2="8.5" transform="rotate(${i * 45} 14 14)" style="--i:${i}"/>`).join('')}</svg></span>`;
    root.appendChild(ptr);
    const ic = ptr.firstChild, spokes = [...ic.querySelectorAll('line')];
    const LINE = 70, MAX = 130, HOLD = 56;
    let y0 = null, x0 = 0, pull = 0, active = false, busy = false, ready = false, raf = 0;
    // Rubber band: follows the finger at first, then stiffens smoothly toward MAX.
    const band = d => MAX * (1 - Math.exp(-d / (MAX * 1.5)));
    const draw = () => {
      raf = 0;
      const p = Math.min(1, pull / LINE);
      const y = Math.round(pull);                       // whole pixels: no seam between gap and header
      body.style.transform = y ? `translate3d(0,${y}px,0)` : '';
      fill.style.transform = `translate3d(0,${y - 240}px,0)`;  // dark fill; its bottom edge rides on the header
      // Like Safari: the spinner stays put near the top and the page pulls away to reveal it.
      if (!busy) {
        // Spokes fill in clockwise from 12 o'clock as the pull nears the line.
        const shown = p * 8;
        spokes.forEach((l, i) => { l.style.opacity = Math.max(0, Math.min(1, shown - i)); });
        ic.style.opacity = Math.min(1, pull / 20);
      }
    };
    const set = px => { pull = px; if (!raf) raf = requestAnimationFrame(draw); };
    const animate = on => root.classList.toggle('gy-ptr-anim', on);
    const blocked = t => {
      if (!(t instanceof Element)) return true;
      if (body.style.overflow === 'hidden' || root.style.overflow === 'hidden') return true;
      if (t.closest('.ql')) return true;   // dragging the 🍺 button isn't a pull
      if (document.querySelector('.gy-wrap.open, .sheet-wrap.open, .sb-menu.open, .ql.open, .modal.open, .modal-bg.open, .modal-bg[style*="flex"], .modal-bg[style*="block"]')) return true;
      if (t.closest('[role=dialog], input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;
      for (let el = t; el && el !== body; el = el.parentElement) if (el.scrollTop > 0) return true; // inside something scrolled
      return false;
    };
    document.addEventListener('touchstart', e => {
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; active = false;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (y0 === null) return;
      const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (!active) {
        if (dy < 0 || dx > Math.abs(dy)) { y0 = null; return; } // scrolling up or sideways
        if (dy < 6) return;
        active = true; animate(false); root.classList.add('gy-pulling'); ready = false;
      }
      e.preventDefault();
      set(band(dy - 6));
      if ((pull >= LINE) !== ready) { ready = pull >= LINE; ptr.classList.toggle('ready', ready); }
    }, { passive: false });
    const end = () => {
      if (!active) { y0 = null; return; }
      y0 = null; active = false;
      animate(true);
      if (pull >= LINE) {
        busy = true;
        spokes.forEach(l => { l.style.opacity = ''; });  // hand over to the spinning fade
        ic.style.opacity = 1;
        ptr.classList.add('spin');
        set(HOLD);
        setTimeout(hardRefresh, 300);                    // let it settle before the reload
      } else {
        set(0);
        setTimeout(() => { if (!active && !pull) { animate(false); root.classList.remove('gy-pulling'); ptr.classList.remove('ready'); } }, 320);
      }
    };
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
  }

  /* Large title: on subpages the bar repeats the page's big heading. Hide
     the bar copy while that heading is on screen and fade it in once it
     scrolls away, like an iOS app. */
  function collapseTitle(bar) {
    const t = bar.querySelector('.sb-title');
    if (!t || !bar.querySelector('.sb-home')) return true;
    if (t.classList.contains('sb-collapsible')) return true;
    if (!('IntersectionObserver' in window)) { t.classList.add('sb-static'); return true; }
    const words = s => (s.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
    const mine = new Set(words(t.textContent));
    const h = [...document.querySelectorAll('h1, [class*="title"]')].find(el => {
      if (bar.contains(el) || el.closest('.pw-gate, .modal, .modal-bg, .gy-wrap, [id*="modal"], [class*="modal"]') || !el.offsetParent) return false;
      return parseFloat(getComputedStyle(el).fontSize) >= 22 && words(el.textContent).some(w => mine.has(w));
    });
    if (!h) return false;
    t.classList.add('sb-collapsible');
    new IntersectionObserver(([e]) => t.classList.toggle('sb-shown', !e.isIntersecting && e.boundingClientRect.top < 60), { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` }).observe(h);
    return true;
  }

  // iPhone/iPad zoom in when a text box is tapped and stay zoomed. A viewport
  // capped at scale 1 stops that, and iOS still allows pinch-zoom with it.
  // (Android would lose pinch-zoom, so it's iOS only; there the 1rem rule
  // in site.css does the job.)
  // Phones: a text box in a pop-up (commissioner password, site password,
  // any modal) shouldn't end up under the keyboard. iOS doesn't move fixed
  // pop-ups when the keyboard opens, so when a box in one is focused and
  // would be covered, slide that pop-up up just enough, and back after.
  (function keepFieldsAboveKeyboard() {
    const vv = window.visualViewport;
    if (!vv) return;
    let box = null;
    const fixedParent = el => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return n; return null; };
    const reset = () => { if (box) { box.style.translate = ''; box.dataset.kbUp = ''; } box = null; };
    function adjust() {
      const el = document.activeElement;
      if (!el || !el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select')) return reset();
      const fx = fixedParent(el);
      if (!fx) return reset();
      let b = el; while (b.parentElement && b.parentElement !== fx) b = b.parentElement;   // the dialog inside the overlay
      if (box && box !== b) reset();
      const up = +(b.dataset.kbUp || 0);
      const visTop = vv.offsetTop, visBottom = vv.offsetTop + vv.height;
      const box0 = b.getBoundingClientRect(), field = el.getBoundingClientRect().bottom + up;   // where things sit when not moved
      const top0 = box0.top + up, bottom0 = box0.bottom + up;
      // The whole pop-up (its buttons too) when it fits above the keyboard; on a short screen, at least the box.
      const needField = field + 20 - visBottom;
      const needAll = Math.min(bottom0 + 12 - visBottom, top0 - (visTop + 8));
      const need = Math.max(0, Math.ceil(Math.max(needField, needAll)));
      if (need === up) return;
      b.style.transition = b.style.transition || 'translate .2s ease';
      b.style.translate = need ? `0 ${-need}px` : '';
      b.dataset.kbUp = need || '';
      box = need ? b : null;
    }
    let t = 0;
    const soon = () => { clearTimeout(t); t = setTimeout(adjust, 60); };
    vv.addEventListener('resize', soon);
    vv.addEventListener('scroll', soon);
    document.addEventListener('focusin', soon);
    document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) reset(); }, 120));
  })();

  (function noTapZoom() {
    const iOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!iOS) return;
    let m = document.querySelector('meta[name=viewport]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    const c = (m.content || 'width=device-width, initial-scale=1').replace(/,?\s*maximum-scale=[^,]*/g, '');
    m.content = c + ', maximum-scale=1';
  })();

  /* The mark: Giesener in white line (icons/giesener.svg, drawn as a CSS mask
     so it's cached once and takes any color). Home page: coin + wordmark.
     Every other page: the coin is the home button. */
  function brand(bar) {
    const home = bar.querySelector('.sb-home');
    if (home) {
      home.classList.add('sb-coin'); home.classList.remove('sb-icon');
      home.innerHTML = '';
      home.setAttribute('aria-label', 'Home');
      return;
    }
    if (bar.querySelector('.sb-coin')) return;  // already in the page's markup
    const t = bar.querySelector('.sb-title');
    if (!t || !/giesener/i.test(t.textContent)) return;
    const a = document.createElement('a');
    a.className = 'sb-coin'; a.href = 'index.html'; a.setAttribute('aria-label', 'Giesener, are you in?');
    bar.insertBefore(a, t);
    t.classList.add('sb-word');
    t.innerHTML = '<span class="sb-w1">Giesener,</span><span class="sb-w2">Are you in<i>?</i></span>';
  }

  // On a finished season's page: where ✕ goes (that bet's season list, or the archive). Else ''.
  function archiveHref() {
    if (!EV) return '';
    const file = location.pathname.split('/').pop() || 'index.html', here = file + location.search;
    const ev = EV.forUrl(file, location.search); if (!ev || ev.open || file === 'index.html') return '';
    const past = (ev.seasons || []).filter(x => !x.upcoming && !x.live && !x.current);
    if (!(ev.oneOff || file === ev.allPage || past.some(x => x.href === here) || (ev.records && file === 'record.html'))) return '';
    return 'index.html#' + (ev.allPage || past.length > 1 ? 'seasons-' + ev.id : 'archive');
  }

  /* The bottom tab bar on every page but Home, which has its own (index.html; keep the two in step).
     No tab is lit: a bet page isn't one of the four. Installed on an iPhone, the page itself must not
     scroll or iOS lets the bar drift up the screen, so <body> scrolls inside a fixed frame, as on Home. */
  function tabBar() {
    const root = document.documentElement, body = document.body;
    if (document.getElementById('tabbar')) return;
    const T = [['home', 'Home', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'], ['activity', 'Activity', '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>'],
      ['alltime', 'All-time', '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M10 17h4"/>'], ['you', 'You', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>']];
    const nav = document.createElement('nav');
    nav.className = 'tabbar'; nav.id = 'tabbar'; nav.setAttribute('aria-label', 'Sections');
    nav.innerHTML = T.map(([id, label, d]) => `<a href="index.html#${id}"><svg viewBox="0 0 24 24" width="1.5rem" height="1.5rem">${d}</svg><span>${label}</span></a>`).join('');
    root.appendChild(nav);   // outside <body>, so pull-to-refresh doesn't drag it along
    root.classList.add('has-tabs', 'tabs-out'); body.classList.add('has-tabs');
    if (!(matchMedia('(display-mode: standalone)').matches || navigator.standalone)) return;
    root.classList.add('shell');
    window.__scroller = body;
    ['scrollY', 'pageYOffset'].forEach(k => Object.defineProperty(window, k, { configurable: true, get: () => body.scrollTop }));
    window.scrollTo = window.scroll = function (x, y) { if (x && typeof x === 'object') body.scrollTo(x); else body.scrollTo(+x || 0, +y || 0); };
    body.addEventListener('scroll', () => window.dispatchEvent(new Event('scroll')), { passive: true });
  }

  function init() {
    const bar = document.querySelector('.sitebar');
    if (!bar) return;
    const actions = bar.querySelector('.sb-actions');
    if (!actions) return;
    bar.querySelectorAll('.sb-home, .sb-btn').forEach(iconify);
    brand(bar);
    tabBar();
    // Wait a beat: most pages paint their heading from script after load.
    // Try now (heading in the markup); else again once scripts have painted it; else just show the title.
    if (!collapseTitle(bar)) setTimeout(() => { if (!collapseTitle(bar)) { const t = bar.querySelector('.sb-title'); t && t.classList.add('sb-static'); } }, 600);

    TOOLS = [...actions.querySelectorAll('.sb-btn')].filter(b => TOOL_ICON[b.getAttribute('aria-label') || '']);
    TOOLS.forEach(b => { b.style.display = 'none'; });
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
      if (!menu.classList.contains('open') && TOOLS.length) setMenu(lastActive);  // fresh "On" state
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
    // refresh on iPhone), so give it one: pull down from the top of the page
    // to check for a new version, then reload.
    if (standalone()) pullToRefresh();
    if (standalone()) {
      // Coming back to the app after a while: start fresh.
      let hiddenAt = 0;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000) location.reload();
      });
    }
    actions.appendChild(btn);
    const close = archiveHref();
    if (close) {   // a finished season: the same ✕ as the season lists, back to where it was opened from
      const x = document.createElement('a');
      x.className = 'sb-btn sb-icon sb-close'; x.href = close; x.setAttribute('aria-label', 'Close');
      x.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>');
      actions.appendChild(x);
    }
    bar.appendChild(menu);
    menu.addEventListener('click', e => {
      const tool = e.target.closest('[data-tool]');
      if (tool) { e.preventDefault(); e.stopPropagation(); menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); TOOLS[+tool.dataset.tool].click(); return; }
      const you = e.target.closest('[data-you]');
      if (!you) { if (e.target.closest('a')) { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } return; }
      e.preventDefault();
      menu.classList.remove('open');
      openYou();
    });
    if (new URLSearchParams(location.search).get('you') === '1') openYou();
  }


  /* Season picker under an event page's title (events.js): every event recurs,
     so its page shows one season at a time and can switch to any other. */
  function seasonPicker() {
    const EV = window.gayiEvent; if (!EV) return;
    const file = location.pathname.split('/').pop() || 'index.html';
    const ev = EV.forUrl ? EV.forUrl(file, location.search) : EV.byPage(file);
    if (!ev || ev.oneOff || ev.id === 'sunday' || ev.id === 'drinks') return;   // Sunday Bets has its own switcher
    const title = document.querySelector('h1.hero-title, h1.page-title') || document.querySelector('.hero-title, .main > .page-title'); if (!title) return;
    const norm = h => { const u = new URL(h, location.href); return u.pathname.split('/').pop() + u.search; };
    const here = file + location.search;
    const opts = [];
    if (ev.allPage) opts.push({ label: 'All seasons', href: ev.allPage, sel: here === ev.allPage && !hashYear() });
    (ev.seasons || []).forEach(x => opts.push({ label: x.label + (x.upcoming ? ' · up next' : x.live ? ' · now' : ''), href: x.href, year: x.label, sel: !ev.allPage || x.href !== ev.allPage ? norm(x.href) === here : false }));
    if (ev.allPage && file === ev.allPage) document.querySelectorAll('[id^="year-"]').forEach(el => {
      const y = el.id.slice(5); if (opts.some(o => o.year === y)) return;
      opts.push({ label: y, href: ev.allPage + '#year-' + y, year: y, sel: hashYear() === y });
    });
    opts.sort((a, b) => (a.year ? 1 : 0) - (b.year ? 1 : 0) || String(b.year).localeCompare(String(a.year)));
    if (!opts.length) return;
    if (!opts.some(o => o.sel)) {
      const m = opts.find(o => o.year && file !== ev.allPage && norm(o.href).split('?')[0] === file);
      if (!m && file !== ev.allPage) return;   // a page of the event that isn't a season view (golf-live, wc.html)
      (m || opts[0]).sel = true;
    }
    let box = document.querySelector('.gy-season');
    if (!box) { box = document.createElement('div'); box.className = 'gy-season'; title.insertAdjacentElement('afterend', box); }
    const cur = opts.find(o => o.sel);
    box.innerHTML = opts.length < 2 ? `<span class="gy-season-pill">${cur.label}</span>`
      : `<label class="gy-season-pill"><span>${cur.label}</span><svg viewBox="0 0 12 12" width="0.625rem" height="0.625rem" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
         <select aria-label="Season">${opts.map((o, i) => `<option value="${i}"${o.sel ? ' selected' : ''}>${o.label}</option>`).join('')}</select></label>`;
    const sel = box.querySelector('select');
    if (sel) sel.onchange = () => {
      const o = opts[+sel.value], u = new URL(o.href, location.href);
      if (u.pathname === location.pathname && u.search === location.search && u.hash) {
        history.replaceState(null, '', u.hash); goToHash();
        box.querySelector('span').textContent = o.label;
      } else location.href = o.href;
    };
  }
  /* Links to a year or a single major on a history page (#year-2019, #major-pga-26),
     and to the archive on Home.
     Results are drawn by script and the newest arrive late from Firebase, so the
     browser's own jump misses or gets pushed off. Open the target, scroll to it, and
     stay on it while the page fills in, until you scroll or tap. */
  /* Scroll the page so el sits at the top (minus its scroll-margin-top), but never past the end.
     iPhone's scrollIntoView, asked to bring the last thing on a page to the top, shifts the
     visible area instead, and fixed bars (the tab bar) float up mid-screen. */
  function scrollToEl(el) {
    const m = parseFloat(getComputedStyle(el).scrollMarginTop) || 0, sc = window.__scroller || document.documentElement;
    const max = Math.max(0, sc.scrollHeight - sc.clientHeight);
    window.scrollTo(0, Math.max(0, Math.min(max, Math.round(el.getBoundingClientRect().top + scrollY - m))));
  }
  (window.GAYI = window.GAYI || {}).scrollToEl = scrollToEl;
  const HASH = /^#((year|major)-|archive$)/;
  const hashTarget = () => HASH.test(location.hash) ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  function hashYear() { const t = hashTarget(), y = t && t.closest('[id^="year-"]'); return y ? y.id.slice(5) : ''; }
  let stopFollow = null;
  function goToHash() {
    if (stopFollow) stopFollow();
    if (!HASH.test(location.hash)) return;
    let last = null;
    const go = () => {
      const t = hashTarget(); if (!t) return;
      if (t !== last) { last = t; const d = t.closest('details'); if (d) d.open = true; seasonPicker(); }   // opened once, so you can close it
      scrollToEl(t);
    };
    const ro = new ResizeObserver(go), ends = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const stop = () => { ro.disconnect(); clearTimeout(timer); ends.forEach(n => removeEventListener(n, stop, true)); stopFollow = null; };
    const timer = setTimeout(stop, 6000);
    ends.forEach(n => addEventListener(n, stop, { capture: true, passive: true }));
    stopFollow = stop; ro.observe(document.body); go();
  }
  addEventListener('hashchange', () => { goToHash(); seasonPicker(); });
  // The same link tapped twice changes no address, so catch the tap too.
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href*="#"]'); if (a && HASH.test(a.hash) && a.href === location.href) { e.preventDefault(); goToHash(); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', goToHash); else goToHash();

  const runPicker = () => { seasonPicker(); setTimeout(seasonPicker, 800); setTimeout(seasonPicker, 2500); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runPicker); else runPicker();

  /* A page still showing loading placeholders after 8s says so, with a Retry,
     rather than shimmering forever. Clears itself if the data shows up late. */
  function watchLoading() {
    const stuck = () => [...document.querySelectorAll('.gy-skel, .status-pill, .page-sub, .empty, .pol-loading, p')]
      .some(el => el.offsetParent && (el.classList.contains('gy-skel') || /^Loading(…|\.\.\.)$/.test(el.textContent.trim())));
    let note = null;
    const check = () => {
      const bad = stuck();
      if (bad && !note) {
        note = document.createElement('div');
        note.className = 'gy-stuck'; note.setAttribute('role', 'status');
        note.innerHTML = `<span>${navigator.onLine === false ? "You're offline." : "Couldn't load this page's data."}</span><button type="button">Retry</button>`;
        note.querySelector('button').onclick = () => { note.querySelector('button').textContent = 'Retrying…'; (GAYI.hardRefresh || (() => location.reload()))(); };
        document.body.appendChild(note);
      } else if (!bad && note) { note.remove(); note = null; }
    };
    setTimeout(() => { check(); setInterval(check, 3000); }, 8000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLoading); else watchLoading();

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

  /* Activity feed from a page: GAYI.feed(id, item) posts item once ever, however many
     people open the page. id names the happening ('nba-ous-final-2026-27'); item is
     { icon, t, s, url, kind: draft|cash|result|bets, who?, names?, at? }. Anything older than
     3 days is history, not news, so it's skipped (pages see old results on every load). */
  GAYI.feed = async function (id, item) {
    try {
      const key = String(id).replace(/[.#$\[\]\/]/g, '_'), seen = 'gayi_feed_' + key;
      if (localStorage.getItem(seen)) return;
      const at = item.at || Date.now();
      if (Date.now() - at > 3 * 864e5) return;
      const u = `${FIREBASE_BASE}/feed_ids/${encodeURIComponent(key)}.json`;
      if (await (await fetch(u, { cache: 'no-store' })).json()) { localStorage.setItem(seen, '1'); return; }
      await fetch(u, { method: 'PUT', body: JSON.stringify(Date.now()) });
      const clean = {}; Object.entries(Object.assign({}, item, { at })).forEach(([k, v]) => { if (v != null && v !== '') clean[k] = v; });
      await fetch(`${FIREBASE_BASE}/feed.json`, { method: 'POST', body: JSON.stringify(clean) });
      localStorage.setItem(seen, '1');
    } catch (e) {}
  };

  /* ── App layer: one identity across every bet, push notifications, install ──
     Identity: localStorage gayi_me. Bet pages fall back to it when they don't
     have their own saved name yet, and set it when you pick a name there.
     Push: the server (server.js /push/*) stores subscriptions and sends them. */
  const API = localStorage.getItem('gayi_api') || 'https://reasonable-illumination-production-6e9a.up.railway.app';
  // Who can pick themselves (home chips + the You panel). Theo, Jake, Evan and Lex
  // only play NFL Fantasy, so they're left off.
  const VERSION = '72';  // keep in step with sw.js CACHE (gayi-v72), so we can tell what a phone is running
  const PEOPLE = ['Adam', 'Andrew', 'Ben', 'Jared', 'Marc', 'Mark', 'Matt', 'Max', 'Mike', 'Zach'];
  const TOPICS = [
    ['clock', "When I'm on the clock in a draft"],
    ['mine', 'When one of my teams cashes'],
    ['all9s', 'Every cash in the NFL 9s'],
    ['sunday', 'Sunday Bets: board open, last call, my result'],
    ['locks', 'When someone locks in their picks'],
  ];
  GAYI.PEOPLE = PEOPLE;
  GAYI.me = () => localStorage.getItem('gayi_me') || '';
  GAYI.hardRefresh = hardRefresh;
  GAYI.setMe = function (name) {
    if (name) localStorage.setItem('gayi_me', name); else localStorage.removeItem('gayi_me');
    syncSub();
    if (menu) loadActiveCards();
    window.dispatchEvent(new CustomEvent('gayi-me', { detail: name }));
  };
  GAYI.api = API;
  GAYI.openYou = () => openYou();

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
      if (Date.now() - opened < 4000 || document.visibilityState === 'hidden') (window.GYIntro || Promise.resolve()).then(go); else stale = true;  // let the opening intro finish first
    });
  }

  function topics() { try { return Object.assign({ clock: true, mine: true, all9s: false, sunday: true, locks: true }, JSON.parse(localStorage.getItem('gayi_topics') || '{}')); } catch (e) { return { clock: true, mine: true, all9s: false }; } }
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
  // Every step has a time limit and a plain reason, so the button never just sits there.
  const within = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]);
  let busy = false;
  async function enablePush() {
    if (!GAYI.me()) { toastYou('Pick your name first.'); return; }
    if (busy) return;
    busy = true; paintYou(); toastYou('Turning on…');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error(perm === 'denied' ? 'notifications are blocked for this app. Turn them on in Settings → Notifications, then try again.' : 'you didn\'t allow notifications.');
      let keyRes;
      try { keyRes = await within(fetch(API + '/push/key'), 10000, 'timeout'); }
      catch (e) { throw new Error("the notification server isn't answering. Try again in a minute."); }
      const { publicKey } = await keyRes.json().catch(() => ({}));
      if (!publicKey) throw new Error('the server has no push key set yet (VAPID keys in Railway).');
      if (!navigator.serviceWorker.controller) await navigator.serviceWorker.register('sw.js').catch(() => {});
      const reg = await within(navigator.serviceWorker.ready, 10000, "the app's background service isn't running. Close the app fully, reopen it and try again.");
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await within(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }), 15000, "your phone didn't hand back a notification address. Try again.");
      await within(post('/push/subscribe', { name: GAYI.me(), sub: sub.toJSON(), topics: topics(), ua: navigator.userAgent.slice(0, 120) }), 10000, "the notification server isn't answering. Try again in a minute.");
      localStorage.setItem('gayi_push', 'on');
      youMsg = '🔔 Notifications on. ';
    } catch (e) { localStorage.removeItem('gayi_push'); youMsg = "Couldn't turn on notifications: " + e.message; }
    busy = false;
    paintYou(); loadActiveCards();
  }
  async function disablePush() {
    try { const sub = await currentSub(); if (sub) { await post('/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) {}
    localStorage.removeItem('gayi_push');
    paintYou(); loadActiveCards();
  }
  async function testPush(kind) {
    try { const sub = await currentSub(); if (!sub) throw new Error('not subscribed'); await post('/push/test', { endpoint: sub.endpoint, kind: kind || 'basic', name: GAYI.me() }); return 'Test sent to this phone only. It should pop up in a few seconds.'; }
    catch (e) { return 'Test failed: ' + e.message; }
  }

  // ── "You" panel ──
  let you = null;
  // Home's You tab shows the same panel inline (GAYI.mountYou); anywhere else it opens as a sheet.
  let youInline = false;
  GAYI.mountYou = function (el) {
    if (you && !youInline) you.remove();
    you = el; youInline = true; youWire(el); paintYou();
  };
  GAYI.tools = () => TOOLS.map(b => ({ label: b.getAttribute('aria-label'), icon: TOOL_ICON[b.getAttribute('aria-label')] || '•', on: b.classList.contains('active'), click: () => b.click() }));
  // Tap "Version" on the You tab: what this phone is really running and how iOS sizes the screen.
  // Read-only; it changes nothing. For screenshots when something looks off on a phone.
  function showDiag() {
    const old = document.getElementById('gy-diag'); if (old) { old.remove(); return; }
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.documentElement.appendChild(probe);
    const ps = getComputedStyle(probe), pr = probe.getBoundingClientRect();
    const r = n => Math.round(n * 100) / 100, vv = window.visualViewport || {};
    const de = document.documentElement, bd = document.body;
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller ? navigator.serviceWorker.controller.scriptURL.split('/').pop() : 'none';
    const rows = [
      ['Version', VERSION], ['Service worker', sw],
      ['Standalone', String(!!(matchMedia('(display-mode: standalone)').matches || navigator.standalone))],
      ['Screen', `${screen.width} × ${screen.height} @${devicePixelRatio}x`],
      ['Window', `${r(innerWidth)} × ${r(innerHeight)}`],
      ['Visual viewport', `${r(vv.width)} × ${r(vv.height)} · offset ${r(vv.offsetLeft)}, ${r(vv.offsetTop)} · scale ${r(vv.scale)}`],
      ['Fixed box', `${r(pr.width)} × ${r(pr.height)} at ${r(pr.left)}, ${r(pr.top)}`],
      ['Safe area', `top ${ps.paddingTop} · right ${ps.paddingRight} · bottom ${ps.paddingBottom} · left ${ps.paddingLeft}`],
      ['Page (html)', `${de.clientWidth} × ${de.clientHeight} · scroll ${de.scrollWidth} × ${de.scrollHeight}`],
      ['Content (body)', `${r(bd.getBoundingClientRect().width)} wide · scroll ${bd.scrollWidth}`],
      ['Scroll', `${r(scrollX)}, ${r(scrollY)}`],
      ['Viewport tag', (document.querySelector('meta[name=viewport]') || {}).content || ''],
      ['Status bar', (document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]') || {}).content || ''],
      ['Browser', navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')],
    ];
    probe.remove();
    // What sticks out: pin the page to the screen's width for a moment and list whatever still reaches past it.
    const W = screen.width, keep = de.style.width, wide = [];
    de.style.width = W + 'px';
    document.querySelectorAll('body *, html > *:not(body):not(head)').forEach(e => {
      if (e.id === 'gy-diag') return;
      const b = e.getBoundingClientRect();
      if (getComputedStyle(e).position === 'fixed' && b.left <= 1 && Math.abs(b.right - innerWidth) <= 1) return;   // full-width bars just follow the window
      if (b.width && b.right > W + 1 && !(e.parentElement && e.parentElement.getBoundingClientRect().right > W + 1 && e.parentElement !== bd)) {
        const name = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '');
        const txt = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        wide.push(`${name} → ${r(b.left)}..${r(b.right)} ${getComputedStyle(e).position}${txt ? ' "' + txt + '"' : ''}`);
      }
    });
    de.style.width = keep;
    rows.splice(2, 0, ['Sticks out past ' + W, wide.length ? wide.slice(0, 8).join('\n') : 'nothing']);
    const d = document.createElement('div');
    d.id = 'gy-diag';
    d.style.cssText = 'position:fixed;left:.625rem;right:.625rem;top:calc(env(safe-area-inset-top) + .625rem);z-index:20000;background:#fff;color:#111;border-radius:.875rem;box-shadow:0 .5rem 1.875rem rgba(0,0,0,.3);padding:.875rem 1rem;font:.75rem/1.45 ui-monospace,Menlo,monospace;max-height:80vh;overflow:auto;';
    d.innerHTML = '<b style="font:700 .875rem -apple-system,sans-serif">Screen check</b><span style="float:right;font:600 .8125rem -apple-system,sans-serif;color:#888">tap to close</span>' +
      rows.map(([k, v]) => `<div style="margin-top:.375rem"><span style="color:#888">${k}</span><br>${String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>')}</div>`).join('');
    d.addEventListener('click', () => d.remove());
    document.documentElement.appendChild(d);
  }
  function youWire(el) {
      el.addEventListener('click', e => {
        const t = e.target.closest('[data-act]');
        if (!youInline && (e.target === you || e.target.classList.contains('gy-bg'))) return closeYou();
        if (!t) return;
        const act = t.dataset.act;
        if (act === 'close') closeYou();
        else if (act === 'name') { GAYI.setMe(t.dataset.v === GAYI.me() ? '' : t.dataset.v); paintYou(); }
        else if (act === 'on') enablePush();
        else if (act === 'off') disablePush();
        else if (act === 'install' && deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; paintYou(); }); }
      });
      el.addEventListener('change', e => {
        if (e.target.matches('[data-fab]')) { if (e.target.checked) localStorage.setItem('gayi_fab', 'on'); else localStorage.removeItem('gayi_fab'); qlMount(); return; }
        const t = e.target.closest('[data-topic]');
        if (!t) return;
        const tp = topics(); tp[t.dataset.topic] = t.checked;
        localStorage.setItem('gayi_topics', JSON.stringify(tp));
        syncSub();
      });
  }
  function openYou() {
    if (youInline) { location.hash = '#you'; return; }
    if (!you) {
      you = document.createElement('div');
      you.className = 'gy-wrap';
      youWire(you);
      document.body.appendChild(you);
    }
    paintYou();
    requestAnimationFrame(() => you.classList.add('open'));
  }
  GAYI.VERSION = VERSION; GAYI.showDiag = showDiag;
  // The commissioner page's test buttons; each sends a sample to this phone only.
  GAYI.mountTests = function (el) {
    const ok = notifyOn();
    el.innerHTML = `<div class="gy-row gy-tests">${[['basic', '🔔 Basic'], ['clock', '⏰ On the clock'], ['cash', '💰 You cashed'], ['other', '💰 Someone cashed']].map(([k, l]) => `<button class="gy-btn ghost" data-v="${k}" ${ok ? '' : 'disabled'}>${l}</button>`).join('')}</div><div class="gy-note">${ok ? 'Lock the phone or switch apps to see it pop up.' : 'Turn on notifications on the You tab first.'}</div>`;
    el.onclick = async e => { const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; const n = el.querySelector('.gy-note'); n.textContent = 'Sending…'; n.textContent = await testPush(b.dataset.v); };
  };
  GAYI.repaintYou = () => { if (you) paintYou(); };

  // ═══ Commissioner mode: one login for every page ═══════════════════════
  // On until turned off, on this phone. It keeps honest people honest; it isn't security.
  // A bet page starts like it does for anyone, with a strip to show its controls. Manage links
  // (?manage=1) open with them showing, and a refresh keeps them that way.
  (function commissioner() {
    const KEY = 'gayi_comm', PASS = '625fe74cad4600b5e8b76a9283333eb79052ae50d6af7f660feb4831d87af5d2';
    const page = location.pathname.split('/').pop() || 'index.html', isHome = page === 'index.html';
    const MANAGE = 'gayi_manage_' + page;
    const on = () => localStorage.getItem(KEY) === '1';
    const q = new URLSearchParams(location.search);
    if (q.has('manage')) {
      if (on()) sessionStorage.setItem(MANAGE, '1');
      q.delete('manage');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
    const past = q.has('archive') || q.has('season');              // past seasons are read-only: no controls
    const shown = () => on() && !past && (isHome || sessionStorage.getItem(MANAGE) === '1');
    function paint() {
      const bar = document.querySelector('.sitebar'); if (!bar) return;
      const btn = document.getElementById('comm-toggle'); if (btn) btn.classList.toggle('active', on());
      let pill = bar.querySelector('.sb-comm');
      if (on() && !pill) {
        pill = document.createElement('a'); pill.className = 'sb-comm'; pill.href = 'index.html#commissioner'; pill.textContent = '⚙ On';
        pill.setAttribute('aria-label', 'Commissioner mode is on: open the commissioner page');
        bar.querySelector('.sb-actions').prepend(pill);
      } else if (!on() && pill) pill.remove();
      let strip = document.querySelector('.gy-cstrip');
      if (!on() || isHome || !btn || past) { if (strip) strip.remove(); return; }
      if (!strip) {
        strip = document.createElement('div'); strip.className = 'gy-cstrip'; bar.after(strip);
        strip.addEventListener('click', e => { if (!e.target.closest('button')) return; if (shown()) sessionStorage.removeItem(MANAGE); else sessionStorage.setItem(MANAGE, '1'); apply(); });
      }
      strip.innerHTML = `<div><b>Commissioner</b><small>${shown() ? 'Controls are showing' : 'Seeing this like everyone else'}</small></div><button type="button">${shown() ? 'Hide controls' : 'Show controls'}</button>`;
    }
    function apply() { paint(); if (window.__commApply) window.__commApply(shown()); }
    async function login(pw) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(pw).trim().toLowerCase()));
      if ([...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') !== PASS) return false;
      localStorage.setItem(KEY, '1'); if (!isHome) sessionStorage.setItem(MANAGE, '1');
      apply(); return true;
    }
    function ask() {
      let d = document.getElementById('gy-comm'); if (d) d.remove();
      d = document.createElement('div'); d.id = 'gy-comm';
      d.innerHTML = `<form><h3>Commissioner</h3><p>Log in once. It stays on for every page on this device until you turn it off.</p>
        <!-- Not type=password: that makes the browser offer to save it every time. CSS shows dots instead. -->
        <input type="text" class="gy-dots" name="gy-code" placeholder="Commissioner code" aria-label="Commissioner code" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-bwignore><div class="err" role="alert"></div>
        <div class="gy-row"><button type="button" class="gy-btn ghost">Cancel</button><button class="gy-btn">Log in</button></div></form>`;
      const inp = d.querySelector('input'), close = () => d.remove();
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('.ghost')) close(); });
      d.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
      d.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        if (await login(inp.value)) { close(); if (isHome) location.hash = '#commissioner'; }
        else { d.querySelector('.err').textContent = 'Wrong code.'; inp.value = ''; inp.focus(); }
      });
      document.body.appendChild(d); inp.focus();
    }
    function off() { localStorage.removeItem(KEY); Object.keys(sessionStorage).filter(k => k.startsWith('gayi_manage_')).forEach(k => sessionStorage.removeItem(k)); apply(); }
    GAYI.comm = { on, ask, off };
    // Each page's "Commissioner mode" menu item presses its (hidden) ⚙ button, which calls this.
    window.toggleComm = window.toggleCommMode = () => { if (!on()) ask(); else if (isHome) location.hash = '#commissioner'; else location.href = 'index.html#commissioner'; };
    window.addEventListener('storage', e => { if (e.key === KEY) apply(); });
    const start = () => { if (on()) apply(); };
    if (document.readyState === 'complete' || document.readyState === 'interactive' && window.__commApply) start(); else document.addEventListener('DOMContentLoaded', start);
  })();
  function closeYou() { if (you && !youInline) you.classList.remove('open'); if (!busy) youMsg = ''; }
  let youMsg = '';
  function toastYou(msg) { youMsg = msg; const el = you && you.querySelector('.gy-msg'); if (el) { el.textContent = msg; el.classList.add('show'); } }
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
        <div class="gy-row"><button class="gy-btn ghost" data-act="off">Turn off</button></div>`;
    } else push = `<button class="gy-btn" data-act="on" ${me && !busy ? '' : 'disabled'}>${busy ? 'Turning on…' : '🔔 Turn on notifications'}</button>${me ? '' : '<div class="gy-note">Pick your name first, so the right alerts reach you.</div>'}`;
    let install = '';
    if (!standalone()) {
      if (deferredInstall) install = `<button class="gy-btn ghost" data-act="install">📲 Install the app</button>`;
      else if (isIOS) install = `<div class="gy-note">Add it to your Home Screen for the full-screen app: <b>Share</b> → <b>Add to Home Screen</b>.</div>`;
    }
    you.innerHTML = `${youInline ? '' : '<div class="gy-bg"></div>'}<div class="gy${youInline ? ' gy-inline' : ''}"${youInline ? '' : ' role="dialog" aria-label="You"'}>
      ${youInline ? '' : '<button class="gy-x" data-act="close" aria-label="Close">✕</button>'}
      <div class="gy-h">${me ? 'Hey, ' + me : 'Who are you?'}</div>
      <div class="gy-s">Used across every bet on the site, so pages know which picks and teams are yours. Saved on this device.</div>
      <div class="gy-names">${PEOPLE.map(n => `<button class="gy-name${n === me ? ' on' : ''}" data-act="name" data-v="${n}">${n}</button>`).join('')}</div>
      <div class="gy-sec">Notifications</div>
      ${push}
      <div class="gy-sec">Drinks</div>
      <div class="gy-topics"><label class="gy-tog"><span>🍺 Quick-log button on every page<small class="gy-tog-sub">A button in the corner to log any day's drinks. Drag it to switch sides.</small></span><input type="checkbox" data-fab ${localStorage.getItem('gayi_fab') === 'on' ? 'checked' : ''} ${me ? '' : 'disabled'}><i></i></label></div>
      ${me ? '' : '<div class="gy-note">Pick your name first.</div>'}
      ${install ? `<div class="gy-sec">App</div>${install}` : ''}
      <div class="gy-msg${youMsg ? ' show' : ''}">${youMsg.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div>
    </div>`;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeYou(); });

  /* ── Quick drink log ──
     Opt-in (You panel → Drinks): a 🍺 button bottom-right on every page that
     opens a small card to log any day's drinks. Writes the same records and
     uses the same offline queue as drinks.html. The badge counts the days
     before today you haven't filled in since your last entry. */
  const QL_KEY = 'gayi_fab', DQ_KEY = 'gayi_drinks_q', QL_ROLL = 4;
  const qlOn = () => localStorage.getItem(QL_KEY) === 'on' && !!GAYI.me();
  const q2 = n => String(n).padStart(2, '0');
  const qIso = d => `${d.getFullYear()}-${q2(d.getMonth() + 1)}-${q2(d.getDate())}`;
  const qDate = iso => new Date(iso + 'T00:00:00');
  const qAdd = (iso, n) => { const d = qDate(iso); d.setDate(d.getDate() + n); return qIso(d); };
  const qToday = () => qIso(new Date(Date.now() - QL_ROLL * 3600e3));   // until 4am it's still last night
  const qFmt = (iso, o) => qDate(iso).toLocaleDateString('en-US', o || { weekday: 'short', month: 'short', day: 'numeric' });
  const qQueue = () => { try { return JSON.parse(localStorage.getItem(DQ_KEY) || '{}'); } catch (e) { return {}; } };
  const qPath = p => `${FIREBASE_BASE}/drinks/${p.split('/').map(encodeURIComponent).join('/')}.json`;
  let ql = null, qlDays = {}, qlDay = null, qlVal = null, qlMsg = '', qlFlushing = false;

  async function qlFlush() {
    if (qlFlushing) return; qlFlushing = true;
    try {
      const q = qQueue();
      for (const p of Object.keys(q)) {
        const r = await fetch(qPath(p), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q[p]) });
        if (!r.ok) throw new Error(r.status);
        const now = qQueue(); if (JSON.stringify(now[p]) === JSON.stringify(q[p])) { delete now[p]; localStorage.setItem(DQ_KEY, JSON.stringify(now)); }
      }
    } catch (e) {} finally { qlFlushing = false; }
  }
  const qlGet = iso => { const x = qlDays[iso]; return x && typeof x.n === 'number' ? x : null; };
  async function qlLoad() {
    const me = GAYI.me(); if (!me) return;
    try { const r = await fetch(`${FIREBASE_BASE}/drinks/people/${encodeURIComponent(me)}/days.json`, { cache: 'no-store' }); if (r.ok) qlDays = (await r.json()) || {}; } catch (e) {}
    const q = qQueue(), pre = `people/${me}/days/`;          // not-yet-sent taps still count
    Object.keys(q).forEach(p => { if (p.startsWith(pre)) { const iso = p.slice(pre.length); if (q[p] == null) delete qlDays[iso]; else qlDays[iso] = q[p]; } });
    if (Object.keys(q).length) qlFlush();
    qlPaint();
  }
  const qlLast = () => Object.keys(qlDays).filter(qlGet).sort().pop() || null;
  // The first day after your last entry (null when you're caught up through today).
  function qlNext() { const l = qlLast(), t = qToday(); if (!l) return t; const n = qAdd(l, 1); return n <= t ? n : null; }
  function qlBehind() { const n = qlNext(), t = qToday(); if (!n || !qlLast()) return 0; let k = 0; for (let d = n; d < t; d = qAdd(d, 1)) k++; return k; }
  // After a save: the next unlogged day after this one, up to today.
  function qlAfter(iso) { const t = qToday(); for (let d = qAdd(iso, 1); d <= t; d = qAdd(d, 1)) if (!qlGet(d)) return d; return null; }

  function qlMount() {
    const here = location.pathname.split('/').pop() || 'index.html';
    if (!qlOn() || here === 'drinks.html') { if (ql) { ql.remove(); ql = null; } return; }
    if (!ql) {
      ql = document.createElement('div');
      ql.className = 'ql';
      ql.innerHTML = `<div class="ql-dim" data-q="close"></div><div class="ql-card" role="dialog" aria-label="Quick drink log"></div><button class="ql-fab" aria-label="Log drinks"><span class="ql-ico">🍺</span><span class="ql-badge"></span></button>`;
      document.documentElement.appendChild(ql);   // outside <body>, so pull-to-refresh doesn't drag it along
      ql.querySelector('.ql-fab').addEventListener('click', () => { if (qlDragged) return; ql.classList.contains('open') ? qlClose() : qlOpen(); });
      qlDrag(ql);
      ql.addEventListener('click', qlClick);
      ql.addEventListener('change', e => { if (e.target.matches('.ql-pick') && e.target.value) qlGo(e.target.value > qToday() ? qToday() : e.target.value); });
      document.addEventListener('click', e => { if (ql && ql.classList.contains('open') && !e.composedPath().includes(ql)) qlClose(); });   // the path, not e.target: the tapped button may be redrawn away
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && ql && ql.classList.contains('open')) qlClose(); });
      window.addEventListener('online', qlFlush);
    }
    qlLoad();
  }
  // Drag the button sideways and let go: it snaps to whichever side is nearer, and stays there.
  let qlDragged = false;
  function qlDrag(ql) {
    const fab = ql.querySelector('.ql-fab'), SIDE = 'gayi_fab_side';
    if (localStorage.getItem(SIDE) === 'left') ql.classList.add('ql-left');
    let x0 = null, id = null, on = false;
    fab.addEventListener('pointerdown', e => {
      if (ql.classList.contains('open') || (e.pointerType === 'mouse' && e.button)) return;
      x0 = e.clientX; id = e.pointerId; on = false;
    });
    fab.addEventListener('pointermove', e => {
      if (x0 === null || e.pointerId !== id) return;
      const d = e.clientX - x0;
      if (!on && Math.abs(d) > 8) { on = true; ql.classList.add('ql-drag'); ql.classList.remove('ql-snap'); try { fab.setPointerCapture(id); } catch (er) {} }
      if (on) fab.style.transform = `translateX(${d}px) scale(1.06)`;
    });
    const up = e => {
      if (x0 === null || (e && e.pointerId !== id)) return;
      const was = on; x0 = null; on = false;
      if (!was) return;
      qlDragged = true; setTimeout(() => { qlDragged = false; }, 50);   // the click that follows a drag isn't a tap
      const r0 = fab.getBoundingClientRect(), left = r0.left + r0.width / 2 < innerWidth / 2;
      ql.classList.remove('ql-drag');
      fab.style.transform = '';
      ql.classList.toggle('ql-left', left);
      if (left) localStorage.setItem(SIDE, 'left'); else localStorage.removeItem(SIDE);
      // Glide from where it was let go to its new spot.
      const r1 = fab.getBoundingClientRect();
      fab.style.transform = `translateX(${r0.left - r1.left}px)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { ql.classList.add('ql-snap'); fab.style.transform = ''; setTimeout(() => ql.classList.remove('ql-snap'), 360); }));
    };
    fab.addEventListener('pointerup', up);
    fab.addEventListener('pointercancel', e => { if (on) up(e); else x0 = null; });
  }
  function qlOpen() { qlMsg = ''; qlGo(qlNext() || qToday()); ql.classList.add('open'); qlLoad(); }
  function qlClose() { ql.classList.remove('open'); }
  function qlGo(iso) { qlDay = iso; const x = qlGet(iso); qlVal = x ? x.n : 0; qlPaint(); }   // an empty day starts at 0: Save logs a dry day
  function qlClick(e) {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const a = b.dataset.q, t = qToday();
    if (a === 'close') qlClose();
    else if (a === 'prev') qlGo(qAdd(qlDay, -1));
    else if (a === 'next' && qlDay < t) qlGo(qAdd(qlDay, 1));
    else if (a === 'day') qlGo(b.dataset.v);
    else if (a === 'today') qlGo(t);
    else if (a === 'fill') qlGo(qlNext() || t);
    else if (a === 'plus') { qlVal = qlVal == null ? 1 : Math.min(60, qlVal + 1); qlPaint(); }
    else if (a === 'minus') { qlVal = qlVal == null ? 0 : Math.max(0, qlVal - 1); qlPaint(); }
    else if (a === 'save') qlSave();
  }
  function qlSave() {
    if (qlVal == null) return;
    const me = GAYI.me(), iso = qlDay, cur = qlGet(iso);
    const rec = { n: qlVal, note: (cur && cur.note) || '', ts: Date.now() };
    qlDays[iso] = rec;
    const q = qQueue(); q[`people/${me}/days/${iso}`] = rec; localStorage.setItem(DQ_KEY, JSON.stringify(q));
    qlFlush();
    const nxt = qlAfter(iso);
    qlMsg = `Saved ${qFmt(iso, { weekday: 'short' })}: ${rec.n} drink${rec.n === 1 ? '' : 's'}` + (nxt ? '' : ' · all caught up ✓');
    if (nxt) qlGo(nxt); else qlPaint();
  }
  function qlPaint() {
    if (!ql) return;
    const b = qlBehind(), badge = ql.querySelector('.ql-badge');
    badge.textContent = b > 9 ? '9+' : b || '';
    badge.style.display = b ? '' : 'none';
    ql.querySelector('.ql-fab').setAttribute('aria-label', b ? `Log drinks · ${b} day${b === 1 ? '' : 's'} to fill` : 'Log drinks');
    if (!ql.classList.contains('open') && qlDay == null) return;
    const t = qToday(), d = qlDay || t, x = qlGet(d), nx = qlNext();
    const end = qAdd(d, 3) > t ? t : qAdd(d, 3);
    let strip = '';
    for (let i = 6; i >= 0; i--) { const s = qAdd(end, -i), v = qlGet(s); strip += `<button data-q="day" data-v="${s}" class="ql-chip${v ? '' : ' miss'}${s === d ? ' sel' : ''}"><small>${qFmt(s, { weekday: 'short' }).slice(0, 2)}</small><b>${v ? v.n : '–'}</b></button>`; }
    const label = d === t ? 'Today' : d === qAdd(t, -1) ? 'Yesterday' : qFmt(d, { weekday: 'long' });
    const changed = !x || x.n !== qlVal;
    const after = qlAfter(d);
    ql.querySelector('.ql-card').innerHTML = `
      <div class="ql-top"><b>🍺 Log drinks</b><a href="drinks.html#me">Open Drinks</a><button data-q="close" aria-label="Close">✕</button></div>
      <div class="ql-date">
        <button data-q="prev" aria-label="Day before">‹</button>
        <label class="ql-d"><b>${label}</b><small>${qFmt(d)} · ${x ? 'logged' : 'not logged'}</small><input type="date" class="ql-pick" max="${t}" value="${d}"></label>
        <button data-q="next" aria-label="Day after" ${d >= t ? 'disabled' : ''}>›</button>
      </div>
      <div class="ql-count"><button data-q="minus" aria-label="One less">−</button><div class="ql-n${x || qlVal ? '' : ' empty'}">${qlVal}</div><button data-q="plus" aria-label="One more">+</button></div>
      <div class="ql-hint">${qlVal === 0 ? (x ? 'Dry day 🌵' : 'Not logged yet · Save for a dry day 🌵') : `drink${qlVal === 1 ? '' : 's'}${x ? '' : ' · not saved yet'}`}</div>
      <div class="ql-strip">${strip}</div>
      <div class="ql-jump">
        <button data-q="today" class="${d === t ? 'on' : ''}">Today</button>
        ${nx && nx !== t ? `<button data-q="fill" class="${d === nx ? 'on' : ''}">Next to fill · ${qFmt(nx, { month: 'short', day: 'numeric' })}</button>` : `<span class="ql-ok">${qlLast() ? 'Caught up ✓' : ''}</span>`}
      </div>
      <button class="ql-save" data-q="save">${!changed && x ? (after ? 'Next day to fill' : 'Saved') : 'Save' + (after ? ` · then ${qFmt(after, { weekday: 'short' })}` : '')}</button>
      <div class="ql-msg">${qlMsg}</div>`;
    if (!changed && x) { const s = ql.querySelector('.ql-save'); if (after) { s.dataset.q = 'day'; s.dataset.v = after; } else s.disabled = true; }
  }
  GAYI.quickLog = qlMount;
  window.addEventListener('gayi-me', () => { qlDays = {}; qlDay = null; qlMount(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ql) qlLoad(); });

  // Last, so everything above is defined before the menu first paints.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { init(); qlMount(); });
  else { init(); qlMount(); }
})();

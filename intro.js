/* Opening intro (Home only): "Who's got it better than us?!"
   Plays once per fresh open of the installed app. Never on a reload, and never
   when coming back to Home from another page. A tap skips it.
   To see it in a normal browser tab: index.html?intro
   Loaded at the very top of <body>, not deferred, so the dark cover is up
   before Home paints. window.GYIntro is a promise that settles when it's over
   (undefined when it isn't playing). */
(function () {
  const forced = new URLSearchParams(location.search).has('intro');
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let seen = false;
  try { seen = !!sessionStorage.getItem('gayi_intro'); sessionStorage.setItem('gayi_intro', '1'); } catch (e) { seen = true; }
  const fromSite = document.referrer.startsWith(location.origin + '/');
  if (!forced && (!installed || seen || fromSite)) return;
  if (!Element.prototype.animate) return;

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = `
#gy-intro { --u: min(1vw, .5vh, 5px); position: fixed; inset: 0; z-index: 10000; overflow: hidden; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; }
#gy-intro .bg { position: absolute; inset: 0; background: #141414; }
#gy-intro .glow, #gy-intro .coin, #gy-intro .c { position: absolute; left: 50%; top: 36%; }
#gy-intro .glow { width: calc(150*var(--u)); height: calc(150*var(--u)); margin: calc(-75*var(--u)); background: radial-gradient(closest-side, #f9a82545, #f9a82500); opacity: 0; }
#gy-intro .shake { position: absolute; inset: 0; }
#gy-intro .coin { width: calc(62*var(--u)); height: calc(62*var(--u)); margin: calc(-31*var(--u)); border-radius: 50%; overflow: hidden; will-change: transform; }
#gy-intro .coin svg { display: block; width: 100%; height: 100%; }
#gy-intro .sheen { position: absolute; inset: -10%; background: linear-gradient(115deg, #fff0 42%, #ffe6aebb 50%, #fff0 58%); transform: translateX(-100%); }
#gy-intro .words { position: absolute; left: 0; right: 0; top: calc(36% + 44*var(--u)); text-align: center; color: #fff; font: 800 calc(15*var(--u))/.92 'GY Barlow', 'Arial Narrow', sans-serif; text-transform: uppercase; }
#gy-intro .words span { display: block; opacity: 0; }
#gy-intro .words .big { font-size: calc(27*var(--u)); line-height: .84; color: #f9a825; }
#gy-intro .c { width: calc(11*var(--u)); height: calc(11*var(--u)); margin: calc(-5.5*var(--u)); opacity: 0; }
#gy-intro .c i { display: block; position: relative; width: 100%; height: 100%; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffd98a, #f9a825 45%, #c77f0c); box-shadow: inset 0 0 0 calc(.7*var(--u)) #ffcf6b, inset 0 0 0 var(--u) #b8740a; }
#gy-intro .c i::after { content: ''; position: absolute; inset: 12%; background: #5a3600; -webkit-mask: url(icons/giesener.svg) center / 100% no-repeat; mask: url(icons/giesener.svg) center / 100% no-repeat; }`;

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'gy-intro';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="bg"></div><div class="glow"></div><div class="shake">' +
    '<div class="c"><i></i></div>'.repeat(18) +
    '<div class="coin"></div><div class="words"><span>Who’s got it</span><span class="big">better</span><span>than us?!</span></div></div>';
  document.body.prepend(el);
  document.documentElement.classList.add('gy-intro-on');   // Home hides its tab bar and 🍺 button while this plays
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];

  let over = false, settle;
  window.GYIntro = new Promise(r => { settle = r; });
  function end() { if (over) return; over = true; el.remove(); document.documentElement.classList.remove('gy-intro-on'); style.remove(); settle(); }
  const SPEED = .87;  // overall pace: 1 is the times written below, lower is slower
  const go = (node, frames, delay, duration, easing) => {
    const a = node.animate(frames, { delay, duration, easing: easing || 'ease-out', fill: 'both' });
    a.playbackRate = SPEED;
    return a;
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function fadeOut(ms) { go(el, [{ opacity: 1 }, { opacity: 0 }], 0, ms).onfinish = end; setTimeout(end, ms + 200); }

  // A drag on the cover mustn't start Home's pull to refresh
  ['touchstart', 'touchmove', 'touchend'].forEach(t => el.addEventListener(t, e => { e.stopPropagation(); if (t === 'touchmove') e.preventDefault(); }, { passive: false }));
  el.addEventListener('click', () => fadeOut(150));
  setTimeout(end, 7000);  // whatever happens, never leave Home covered

  function drawLogo(face) {
    // Each pen line of the logo is its own stroke, so they all draw at once
    const lines = face.split(/(?=M)/).map(d => `<path class="ln" d="${d}" fill="none" stroke="#fff" stroke-width="5" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>`).join('');
    $('.coin').innerHTML = `<svg viewBox="152 92 720 720"><circle cx="512" cy="452" r="360" fill="#1f1f1f"/><path class="fill" fill="#fff" fill-rule="evenodd" d="${face}"/>${lines}<circle class="ring" cx="512" cy="452" r="346" fill="none" stroke="#f9a825" stroke-width="28" pathLength="1" stroke-dasharray="1 1" transform="rotate(-90 512 452)"/></svg><div class="sheen"></div>`;
  }

  function open() {
    const W = Math.min(el.clientWidth, 700), H = el.clientHeight;
    const words = $$('.words span');
    if (calm) { words.forEach(w => { w.style.opacity = 1; }); setTimeout(() => fadeOut(300), 1500); return; }

    // 1. The logo draws itself
    go($('.ring'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 0, 650, 'cubic-bezier(.6,0,.2,1)');
    $$('.ln').forEach((p, i) => {
      go(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 60 + i * 7, 520, 'ease-in-out');
      go(p, [{ opacity: 1 }, { opacity: 0 }], 780, 180);
    });
    go($('.fill'), [{ opacity: 0 }, { opacity: 1 }], 600, 220);

    // 2. The phrase lands
    [[620, 2.4], [900, 3], [1200, 2.4]].forEach(([t, from], i) => go(words[i], [
      { opacity: 0, transform: `scale(${from})` }, { opacity: 1, transform: 'scale(.95)', offset: .7 }, { opacity: 1, transform: 'scale(1)' },
    ], t, 240, 'cubic-bezier(.3,0,.3,1)'));

    // 3. Coins burst out on the last hit
    const hit = 1370;
    go($('.shake'), [0, -7, 6, -4, 3, 0].map((y, i) => ({ transform: `translate(${i % 2 ? y * .6 : 0}px,${y}px)` })), hit, 280);
    go($('.glow'), [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .45 }], hit, 900);
    go($('.sheen'), [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], hit + 60, 650, 'ease-in-out');
    $$('.c').forEach((c, i, all) => {
      const r = k => ((Math.sin((i + 1) * k) * 1e4) % 1 + 1) % 1;  // same scatter every time
      const vx = ((i + .5) / all.length * 2 - 1) * W * (.75 + .3 * r(12.9)), up = H * (.75 + .5 * r(78.2)), g = H * 2.3, s = .7 + .7 * r(37.7);
      const arc = [];
      for (let k = 0; k <= 14; k++) { const t = k / 14 * 1.6; arc.push({ opacity: 1, transform: `translate(${vx * t}px,${-up * t + g * t * t / 2}px) rotate(${vx * t * .35}deg) scale(${s})` }); }
      go(c, arc, hit + r(5.3) * 60, 1600, 'linear');
      go(c.firstChild, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(.08)' }, { transform: 'scaleX(1)' }], hit, 260 + r(9.1) * 220, 'ease-in-out').effect.updateTiming({ iterations: 8 });
    });

    go(el, [{ opacity: 1 }, { opacity: 1 }], 0, 2350).onfinish = land;
  }

  // 4. The logo flies to its spot in Home's top bar
  function land() {
    if (over) return;
    const home = document.querySelector('.sitebar .sb-coin'), gate = document.querySelector('.pw-gate.show');
    const h = home && !gate && home.getBoundingClientRect();
    if (!h || !h.width) return fadeOut(350);
    const c = $('.coin').getBoundingClientRect();
    const x = h.left + h.width / 2 - c.left - c.width / 2, y = h.top + h.height / 2 - c.top - c.height / 2;
    go($('.words'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(24px)' }], 0, 200, 'ease-in');
    go($('.glow'), [{ opacity: .45 }, { opacity: 0 }], 0, 250);
    go($('.bg'), [{ opacity: 1 }, { opacity: 0 }], 170, 330);
    go($('.coin'), [{ transform: 'none' }, { transform: 'scale(1.05)', offset: .18 }, { transform: `translate(${x}px,${y}px) scale(${h.width / c.width})` }], 0, 560, 'cubic-bezier(.5,0,.15,1)').onfinish = end;
  }

  // The logo and lettering are saved on the phone, so this is near instant.
  // If they don't turn up quickly, skip the intro rather than hold Home up.
  const logo = fetch('icons/giesener.svg').then(r => r.ok ? r.text() : Promise.reject()).then(t => t.match(/\sd="([^"]+)"/)[1]);
  const font = new FontFace('GY Barlow', 'url(fonts/barlow-condensed-latin-800-normal.woff2)', { weight: '800' }).load().then(f => document.fonts.add(f));
  Promise.race([Promise.all([logo, font]), wait(1500).then(() => Promise.reject())])
    .then(([face]) => { if (!over) { drawLogo(face); open(); } })
    .catch(() => fadeOut(150));
})();

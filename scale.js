/* Phones: the whole site at 85% size, so more fits on a screen.
   Loaded right after the viewport tag, before anything is drawn. It asks for a page a bit wider
   than the phone (393 → 462) and lets the phone shrink it to fit exactly, which leaves no gap at the
   edge the way a browser's own 85% zoom does. Sideways, tablets and computers stay at full size.
   Labels under 11px opt back up to their old size with var(--tiny), set in site.css. */
(function () {
  var SCALE = 0.85;
  var m = document.querySelector('meta[name=viewport]');
  if (!m || !matchMedia('(pointer: coarse)').matches) return;
  var portraitW = Math.min(screen.width, screen.height);
  if (portraitW > 500) return;                                   // tablets
  var iOS = /iP(hone|od|ad)/.test(navigator.userAgent);
  var cover = /viewport-fit=cover/.test(m.content) ? ', viewport-fit=cover' : '';
  function sideways() {
    var o = screen.orientation && screen.orientation.type;        // not a width/height test: the keyboard can fool that
    return o ? o.indexOf('landscape') === 0 : Math.abs(window.orientation || 0) === 90;
  }
  function apply() {
    var side = sideways(), w = Math.round(portraitW / SCALE);
    var s = side ? 1 : Math.ceil(portraitW / w * 1e5) / 1e5;      // rounded up, never short of the edge
    // iPhones: capping the scale stops the zoom-in when a text box is tapped (pinch still works there).
    m.content = 'width=' + (side ? 'device-width' : w) + ', initial-scale=' + s + ', minimum-scale=' + s + (iOS ? ', maximum-scale=' + s : '') + cover;
    document.documentElement.classList.toggle('compact', !side);
    window.__pageW = side ? 0 : w;
  }
  window.__scaled = true;
  apply();
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', apply);
  else addEventListener('orientationchange', apply);
})();

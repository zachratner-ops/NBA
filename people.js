/* gyou.in people: one color per person, every page.
   Loaded without defer in each page's <head>, so page scripts can read it
   while they parse. Edit a color here and it changes everywhere. */
(function () {
  var C = {
    Adam:   '#455A64', // slate
    Andrew: '#E65100', // orange
    Ben:    '#C62828', // red
    Evan:   '#9E9D24', // olive
    Jake:   '#5C6BC0', // periwinkle
    Jared:  '#2E7D32', // green
    Lex:    '#8D6E63', // taupe
    Marc:   '#C98A00', // amber (dark enough for white text)
    Mark:   '#7B1FA2', // purple
    Matt:   '#AD1457', // magenta
    Max:    '#4E342E', // brown
    Mike:   '#00838F', // teal
    Theo:   '#F06292', // pink
    Zach:   '#1565C0', // blue
    // Teams that entered as one
    'Throuple': '#5E35B1', 'Triplets': '#5E35B1',
    'Ben + Mark': '#C62828', 'Adam + Max': '#4E342E',
  };
  // Light fills need dark text on them.
  var LIGHT = {};
  var spare = ['#546E7A', '#6D4C41', '#00695C', '#283593', '#827717'];
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  window.GAYI_COLORS = C;
  window.gayiColor = function (name) { name = String(name || ''); return C[name] || spare[hash(name) % spare.length]; };
  window.gayiInk = function (name) { return LIGHT[name] ? '#1a1a1a' : '#fff'; };
})();

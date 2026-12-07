// assembl lab home · scroll-tied motion for the tool cards. Native scroll only, nothing is hijacked.
// Each piece (a card, a group heading, the section heads) gets --q from 0 to 1 by where it sits in the viewport: it rises
// and fades in as it comes up from the bottom edge, and goes back the same way if you scroll up. The value is damped each
// frame so a wheel notch reads as one fluid move. With no script, or with reduced motion asked for, the page is simply
// in place. Kept apart from flight.js so the cards still work if WebGL or three.js do not load.
(function () {
  var root = document.documentElement;
  var index = document.getElementById('index');
  // the top bar gets its paper band once the hero has gone by
  function bar() { if (index) root.classList.toggle('past-hero', index.getBoundingClientRect().top < 64); }
  bar();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !index) { addEventListener('scroll', bar, { passive: true }); return; }

  var els = [].slice.call(document.querySelectorAll('.ix__head, .ix__ghead, .ix__row, .ix__more, .close__in > .chap-k, .close__in > h2, .close__in > .close__p, .close__in > .close__go'));
  var items = els.map(function (el) { el.setAttribute('data-rise', ''); return { el: el, y: 0, col: 0, q: -1, to: 0 }; });
  var vh = innerHeight, running = false, last = 0;

  // where each piece sits on the page (transforms do not move offsetTop), and which column it is in, for the stagger
  function measure() {
    vh = innerHeight;
    items.forEach(function (it) {
      // a pinned heading reports where it is stuck, so it is placed by its group instead
      var y = 0, x = 0, n = it.el.classList.contains('ix__ghead') ? it.el.parentNode : it.el;
      while (n) { y += n.offsetTop; x += n.offsetLeft; n = n.offsetParent; }
      it.y = y; it.x = x;
    });
    var rows = {};
    items.forEach(function (it) {
      if (!it.el.classList.contains('ix__row')) { it.col = 0; return; }
      var k = it.el.parentNode.id || (it.el.parentNode.__k = it.el.parentNode.__k || Math.random());
      var key = k + ':' + Math.round(it.y);
      rows[key] = rows[key] || [];
      rows[key].push(it);
    });
    Object.keys(rows).forEach(function (k) { rows[k].sort(function (a, b) { return a.x - b.x; }).forEach(function (it, i) { it.col = i; }); });
  }

  function frame(t) {
    var dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t;
    var k = 1 - Math.exp(-dt * 9), y0 = scrollY, moving = false;
    bar();
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      // 0 as its top edge meets the bottom of the viewport (a little later for each column), 1 about a quarter-screen on
      // (the homepage's own numbers, so the two pages move alike)
      var x = Math.min(1, Math.max(0, (y0 + vh * 0.97 - it.y - it.col * vh * 0.04) / (vh * 0.3)));
      var to = x * x * (3 - 2 * x);
      if (it.q < 0) it.q = to; else it.q += (to - it.q) * k;
      if (Math.abs(to - it.q) < 0.002) it.q = to; else moving = true;
      if (it.q !== it.set) { it.set = it.q; it.el.style.setProperty('--q', it.q.toFixed(3)); }
    }
    if (moving) requestAnimationFrame(frame); else { running = false; last = 0; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  measure();
  root.classList.add('cards-on');
  kick();
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', function () { measure(); kick(); });
  addEventListener('load', function () { measure(); kick(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); kick(); });
})();

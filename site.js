var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Mobile menu + scroll progress line ----------
(function(){
  var nav = document.querySelector('nav');
  if (!nav) return;
  var btn = nav.querySelector('.menu-btn');
  if (btn) {
    btn.addEventListener('click', function(){
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
    nav.querySelectorAll('ul a').forEach(function(a){
      a.addEventListener('click', function(){ nav.classList.remove('open'); btn.setAttribute('aria-expanded', false); });
    });
  }
  var bar = nav.querySelector('.progress');
  if (bar) {
    var update = function(){
      var max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max) : 0);
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  }
})();

// ---------- Reveal on scroll; items in the same group appear one after another ----------
(function(){
  var els = document.querySelectorAll('.reveal');
  els.forEach(function(e){
    var sibs = Array.prototype.filter.call(e.parentNode.children, function(s){ return s.classList.contains('reveal'); });
    e.style.setProperty('--d', Math.min(sibs.indexOf(e), 6) * 80 + 'ms');
  });
  if (!('IntersectionObserver' in window)) { els.forEach(function(e){ e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .12 });
  els.forEach(function(e){ io.observe(e); });
})();

// ---------- Cards: a soft glow follows the cursor ----------
document.querySelectorAll('.glow').forEach(function(el){
  el.addEventListener('pointermove', function(ev){
    var r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
    el.style.setProperty('--my', (ev.clientY - r.top) + 'px');
  });
});

// ---------- Numbers count up when they scroll into view ----------
(function(){
  var nums = document.querySelectorAll('[data-count]');
  if (!nums.length) return;
  function run(el){
    var end = +el.dataset.count, t0 = null;
    if (still) { el.textContent = end; return; }
    function tick(ts){
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / 1200), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(end * eased);
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if (!('IntersectionObserver' in window)) { nums.forEach(run); return; }
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
  }, { threshold: .6 });
  nums.forEach(function(n){ n.textContent = '0'; io.observe(n); });
})();

// ---------- Neurons behind the name ----------
// Each neuron has a cell body (soma) and branching dendrites. Axons curve from one
// neuron to its neighbours. A spike travels down an axon, the next neuron lights up,
// and sometimes passes the signal on. Moving the mouse near a neuron makes it fire.
(function(){
  var c = document.getElementById('net'); if (!c) return;
  var x = c.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0, neurons = [], axons = [], spikes = [], sparks = [];
  var t = 0, last = 0, spawn = 0, running = false, visible = true;
  var ink = '#151311', accent = '#2F5BE0', dim = 1;

  function colours(){
    ink = getComputedStyle(document.body).color;
    accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || accent;
  }
  function rand(a, b){ return a + Math.random() * (b - a); }

  // Grow a dendrite: each branch is a list of points from the soma outwards
  function grow(paths, path, ang, len, depth){
    var p = path[path.length - 1], pts = path.slice(), a = ang;
    for (var s = 0; s < 3; s++) {   // a few short wiggly steps per branch
      a += rand(-.25, .25);
      pts.push({ x: p.x + Math.cos(a) * len / 3, y: p.y + Math.sin(a) * len / 3 });
      p = pts[pts.length - 1];
    }
    if (depth === 0 || Math.random() < .15) { paths.push(pts); return; }
    var n = Math.random() < .7 ? 2 : 1;
    for (var i = 0; i < n; i++) grow(paths, pts, a + (n === 1 ? rand(-.3, .3) : (i ? 1 : -1) * rand(.35, .7)), len * rand(.6, .8), depth - 1);
  }

  function build(){
    W = c.clientWidth; H = c.clientHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    // keep the neurons to the right of the text if there's room; otherwise spread them out, faint
    var lede = document.querySelector('.hero .lede');
    var textRight = lede ? lede.getBoundingClientRect().right - c.getBoundingClientRect().left : W * .5;
    // the right edge of the page's content column, so the neurons line up with the nav above
    var col = c.parentNode.querySelector('.wrap');
    var colRight = col ? col.getBoundingClientRect().right - c.getBoundingClientRect().left - 24 : W - 20;
    var wide = W >= 820 && colRight - textRight > 340;
    dim = wide ? 1 : .38;                     // fainter on phones so the text stays easy to read
    var x0 = wide ? textRight + 70 : 10, x1 = wide ? Math.min(W - 40, colRight) : W - 20, y0 = H * .12, y1 = H * .88;
    var area = (x1 - x0) * (y1 - y0);         // more room means more neurons
    var target = wide ? Math.max(5, Math.min(9, Math.round(area / 30000))) : 6, minD = wide ? 110 : 95, scale = wide ? 1 : .75;
    neurons = []; axons = []; spikes = []; sparks = [];
    for (var tries = 0; tries < 400 && neurons.length < target; tries++) {
      var px = rand(x0, x1), py = rand(y0, y1), ok = true;
      for (var j = 0; j < neurons.length; j++) if (Math.hypot(neurons[j].bx - px, neurons[j].by - py) < minD) { ok = false; break; }
      if (!ok) continue;
      var paths = [], k = 3 + Math.floor(Math.random() * 3), off = rand(0, 6.283);
      for (var b = 0; b < k; b++) grow(paths, [{ x: 0, y: 0 }], off + b * 6.283 / k + rand(-.3, .3), rand(30, 46) * scale, 2);
      neurons.push({ bx: px, by: py, x: px, y: py, ph: rand(0, 6.283), sp: rand(.2, .45), amp: rand(2, 5),
        r: rand(3.5, 5.5) * scale, glow: 0, cool: 0, paths: paths, out: [] });
    }
    // connect each neuron to its 2 nearest neighbours
    neurons.forEach(function(n, i){
      var near = neurons.map(function(m, j){ return { j: j, d: Math.hypot(m.bx - n.bx, m.by - n.by) }; })
        .filter(function(o){ return o.j !== i; }).sort(function(a, b){ return a.d - b.d; }).slice(0, 2);
      near.forEach(function(o){
        var a = { a: n, b: neurons[o.j], bend: rand(-.35, .35), len: o.d };
        axons.push(a); n.out.push(a);
      });
    });
  }

  // point along the curved axon (quadratic curve), k from 0 to 1
  function along(a, k){
    var mx = (a.a.x + a.b.x) / 2 - (a.b.y - a.a.y) * a.bend, my = (a.a.y + a.b.y) / 2 + (a.b.x - a.a.x) * a.bend;
    var u = 1 - k;
    return { x: u * u * a.a.x + 2 * u * k * mx + k * k * a.b.x, y: u * u * a.a.y + 2 * u * k * my + k * k * a.b.y, mx: mx, my: my };
  }

  function fire(n, chance){
    if (n.cool > 0) return;          // refractory period, like a real neuron
    n.glow = 1; n.cool = .6;
    // a little signal runs in along one dendrite too
    sparks.push({ n: n, path: n.paths[Math.floor(Math.random() * n.paths.length)], p: 1 });
    n.out.forEach(function(a){
      if (Math.random() < chance && spikes.length < 30) spikes.push({ a: a, p: 0, v: 130 / a.len });
    });
  }

  function step(dt){
    t += dt; spawn -= dt;
    if (spawn <= 0) { fire(neurons[Math.floor(Math.random() * neurons.length)], .9); spawn = rand(.9, 1.8); }
    neurons.forEach(function(n){
      n.x = n.bx + Math.sin(t * n.sp + n.ph) * n.amp;
      n.y = n.by + Math.cos(t * n.sp * .8 + n.ph) * n.amp;
      n.glow = Math.max(0, n.glow - dt * 1.2);
      n.cool = Math.max(0, n.cool - dt);
    });
    for (var i = spikes.length - 1; i >= 0; i--) {
      var s = spikes[i]; s.p += s.v * dt;
      if (s.p >= 1) { spikes.splice(i, 1); fire(s.a.b, .55); }
    }
    for (var k = sparks.length - 1; k >= 0; k--) { sparks[k].p -= dt * 1.6; if (sparks[k].p <= 0) sparks.splice(k, 1); }
  }

  function strokePath(n, pts, upto){
    x.moveTo(n.x + pts[0].x, n.y + pts[0].y);
    for (var i = 1; i < pts.length && i <= upto; i++) x.lineTo(n.x + pts[i].x, n.y + pts[i].y);
  }

  function draw(){
    x.clearRect(0, 0, W, H);
    x.lineCap = 'round'; x.lineJoin = 'round';
    // dendrites
    x.strokeStyle = ink; x.lineWidth = .8; x.globalAlpha = .2 * dim;
    x.beginPath();
    neurons.forEach(function(n){ n.paths.forEach(function(p){ strokePath(n, p, p.length); }); });
    x.stroke();
    // axons
    x.lineWidth = .9; x.globalAlpha = .16 * dim; x.setLineDash([2, 4]);
    x.beginPath();
    axons.forEach(function(a){ var m = along(a, .5); x.moveTo(a.a.x, a.a.y); x.quadraticCurveTo(m.mx, m.my, a.b.x, a.b.y); });
    x.stroke(); x.setLineDash([]);
    // signals running in along dendrites
    x.strokeStyle = accent; x.lineWidth = 1.6;
    sparks.forEach(function(s){
      x.globalAlpha = s.p * .8 * dim; x.beginPath();
      strokePath(s.n, s.path, Math.ceil(s.p * (s.path.length - 1))); x.stroke();
    });
    // spikes travelling along axons, with a short fading tail
    spikes.forEach(function(s){
      for (var k = 0; k < 6; k++) {
        var q = s.p - k * .025; if (q < 0) break;
        var pt = along(s.a, q);
        x.globalAlpha = (1 - k / 6) * .9 * dim; x.fillStyle = accent;
        x.beginPath(); x.arc(pt.x, pt.y, 2.4 - k * .3, 0, 6.283); x.fill();
      }
    });
    // cell bodies
    neurons.forEach(function(n){
      if (n.glow > 0) {
        x.globalAlpha = n.glow * .25 * dim; x.fillStyle = accent;
        x.beginPath(); x.arc(n.x, n.y, n.r + 6 + n.glow * 12, 0, 6.283); x.fill();
      }
      x.globalAlpha = (.45 + n.glow * .5) * dim; x.fillStyle = n.glow > .05 ? accent : ink;
      x.beginPath(); x.arc(n.x, n.y, n.r + n.glow * 1.5, 0, 6.283); x.fill();
    });
    x.globalAlpha = 1;
  }

  function paintStill(){ neurons.forEach(function(n){ if (Math.random() < .3) n.glow = .8; }); draw(); }
  function frame(ts){
    if (!running) return;
    var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    step(dt); draw(); requestAnimationFrame(frame);
  }
  function start(){ if (still || running || !visible || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop(){ running = false; }

  colours(); build();
  if (still) paintStill(); else start();

  // move the mouse near a neuron to make it fire
  var header = c.parentNode;
  header.addEventListener('pointermove', function(ev){
    if (still) return;
    var r = c.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    neurons.forEach(function(n){ if (Math.hypot(n.x - mx, n.y - my) < 28) fire(n, .9); });
  });

  var rw = W;
  addEventListener('resize', function(){ if (Math.abs(c.clientWidth - rw) < 2) return; rw = c.clientWidth; build(); if (still) paintStill(); });
  document.addEventListener('visibilitychange', function(){ if (document.hidden) stop(); else start(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function(es){ visible = es[0].isIntersecting; if (visible) start(); else stop(); }).observe(c);
  var mq = matchMedia('(prefers-color-scheme: dark)');
  var onScheme = function(){ colours(); if (still) draw(); };
  if (mq.addEventListener) mq.addEventListener('change', onScheme); else if (mq.addListener) mq.addListener(onScheme);
})();

// Chia tiền một buổi, cùng công thức với app: mỗi người trả theo hệ số chơi
// (cả buổi 1, nửa buổi 0,5, vắng 0), làm tròn LÊN 1.000đ.
(function (root) {
  'use strict';

  var ROUND = 1000;

  function split(total, weights) {
    var sum = weights.reduce(function (a, b) { return a + b; }, 0);
    return weights.map(function (w) {
      if (!sum || !w) return 0;
      var share = Math.round((total * w / sum) * 1e6) / 1e6;
      return Math.ceil(share / ROUND) * ROUND;
    });
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { split: split }; return; }

  var NAMES = ['Đạt', 'Phúc', 'Hà', 'Khánh', 'Thế Anh', 'Thu', 'Linh', 'Tuấn', 'Hải', 'Quân', 'Minh', 'Ngọc', 'Trang', 'Sơn', 'Vy', 'Long'];
  var STATES = [
    { w: 1, label: 'Cả buổi', cls: 'is-full' },
    { w: 0.5, label: 'Nửa buổi', cls: 'is-half' },
    { w: 0, label: 'Vắng', cls: 'is-off' }
  ];
  var COSTS = {
    court: { n: 2, price: 240000, min: 0, max: 6 },
    shuttle: { n: 8, price: 25000, min: 0, max: 40 },
    water: { n: 100000, price: 1, step: 10000, min: 0, max: 1000000 },
    people: { n: 14, min: 2, max: 16 }
  };
  var states = NAMES.map(function (n) { return n === 'Thế Anh' ? 1 : 0; });

  var wheel = document.getElementById('wheel');
  if (!wheel) return;
  var feathersG = document.getElementById('feathers');
  var list = document.getElementById('players');
  var $ = function (id) { return document.getElementById(id); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var vnd = function (n) { return n.toLocaleString('vi-VN') + 'đ'; };
  var feathers = [], chips = [], open = reduce ? 1 : 0, amounts = [];

  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function vane(w) {
    var h = w / 2;
    return 'M-3 -112C' + -h * 0.62 + ' -132 ' + -h * 0.86 + ' -172 ' + -h + ' -222C' + -h * 1.04 + ' -254 ' + -h * 0.5 +
      ' -270 0 -271C' + h * 0.5 + ' -270 ' + h * 1.04 + ' -254 ' + h + ' -222C' + h * 0.86 + ' -172 ' + h * 0.62 + ' -132 3 -112Z';
  }

  function barbs(w) {
    var d = '', h = w / 2;
    for (var y = -140; y > -244; y -= 13) {
      var k = Math.min(1, 0.45 + (-y - 140) / 130) * 0.72;
      d += 'M0 ' + y + 'L' + (-h * k) + ' ' + (y - 11) + 'M0 ' + y + 'L' + (h * k) + ' ' + (y - 11);
    }
    return d;
  }

  function build() {
    var n = COSTS.people.n;
    var w = Math.min(124, 2 * 236 * Math.tan(Math.PI / Math.max(n, 4)) * 1.06);
    feathersG.textContent = ''; list.textContent = '';
    feathers = []; chips = [];
    for (var i = 0; i < n; i++) (function (i) {
      var arm = svg('g', { 'class': 'feather' }, feathersG);
      var body = svg('g', { 'class': 'feather__body' }, arm);
      svg('path', { d: vane(w), 'class': 'feather__vane' }, body);
      svg('path', { d: barbs(w), 'class': 'feather__barbs' }, body);
      svg('path', { d: 'M-3.2 -50L-1.2 -262L1.2 -262L3.2 -50Z', 'class': 'feather__shaft' }, body);
      var side = Math.sin(i / n * 2 * Math.PI);
      var name = svg('text', { 'class': 'feather__name', 'text-anchor': side > 0.25 ? 'start' : side < -0.25 ? 'end' : 'middle', 'dominant-baseline': 'middle' }, arm);
      name.textContent = NAMES[i];
      arm.addEventListener('click', function () { cycle(i); });
      arm.addEventListener('pointerenter', function () { hot(i, true); });
      arm.addEventListener('pointerleave', function () { hot(i, false); });
      feathers.push({ arm: arm, name: name });

      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      b.innerHTML = '<span class="chip__name"></span><span class="chip__state"></span><span class="chip__sum sc-nums"></span>';
      b.children[0].textContent = NAMES[i];
      b.addEventListener('click', function () { cycle(i); });
      ['pointerenter', 'focus'].forEach(function (t) { b.addEventListener(t, function () { hot(i, true); }); });
      ['pointerleave', 'blur'].forEach(function (t) { b.addEventListener(t, function () { hot(i, false); }); });
      li.appendChild(b); list.appendChild(li); chips.push(b);
    })(i);
    pose(); update();
  }

  function hot(i, on) {
    if (feathers[i]) feathers[i].arm.classList.toggle('is-hot', on);
    if (chips[i]) chips[i].classList.toggle('is-hot', on);
  }

  function cycle(i) { states[i] = (states[i] + 1) % STATES.length; update(); }

  // Xoè dần theo cuộn: các lông xếp chồng thành một hoá đơn, rồi tách thành từng người
  function pose() {
    var n = feathers.length;
    feathers.forEach(function (f, i) {
      var a = (i / n) * 360 * open;
      f.arm.setAttribute('transform', 'rotate(' + a.toFixed(2) + ')');
      f.name.setAttribute('transform', 'translate(0 -290) rotate(' + (-a).toFixed(2) + ')');
      f.name.style.opacity = open > 0.97 ? 1 : 0;
    });
  }

  function total() {
    return COSTS.court.n * COSTS.court.price + COSTS.shuttle.n * COSTS.shuttle.price + COSTS.water.n;
  }

  function update() {
    var n = COSTS.people.n, T = total();
    var w = states.slice(0, n).map(function (s) { return STATES[s].w; });
    amounts = split(T, w);
    var full = 0, half = 0;
    amounts.forEach(function (a, i) {
      var s = STATES[states[i]];
      if (s.w === 1) full = a; if (s.w === 0.5) half = a;
      STATES.forEach(function (x) {
        feathers[i].arm.classList.toggle(x.cls, x === s);
        chips[i].classList.toggle(x.cls, x === s);
      });
      chips[i].children[1].textContent = s.label;
      chips[i].children[2].textContent = vnd(a);
      chips[i].setAttribute('aria-label', NAMES[i] + ', ' + s.label.toLowerCase() + ', ' + vnd(a) + '. Bấm để đổi.');
    });
    var main = full || half;
    $('hub-sum').textContent = main ? vnd(main) : '0đ';
    $('hub-note').textContent = !main ? 'chưa có ai chơi' : full ? 'mỗi người' : 'nửa buổi';
    $('total').textContent = vnd(T);
    $('out-court').textContent = COSTS.court.n + ' sân';
    $('out-shuttle').textContent = COSTS.shuttle.n + ' quả';
    $('out-water').textContent = vnd(COSTS.water.n);
    $('out-people').textContent = n + ' người';
    $('sum-court').textContent = vnd(COSTS.court.n * COSTS.court.price);
    $('sum-shuttle').textContent = vnd(COSTS.shuttle.n * COSTS.shuttle.price);
    $('sum-water').textContent = vnd(COSTS.water.n);
    document.querySelectorAll('[data-step]').forEach(function (b) {
      var c = COSTS[b.dataset.step], d = +b.dataset.dir;
      b.disabled = d < 0 ? c.n <= c.min : c.n >= c.max;
    });
  }

  document.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = COSTS[b.dataset.step];
      c.n = Math.min(c.max, Math.max(c.min, c.n + (+b.dataset.dir) * (c.step || 1)));
      if (b.dataset.step === 'people') build(); else update();
      $('live').textContent = 'Tổng ' + $('total').textContent + ', ' + $('hub-sum').textContent + ' ' + $('hub-note').textContent;
    });
  });

  function summary() {
    var n = COSTS.people.n, by = [[], [], []], sums = [0, 0, 0];
    for (var i = 0; i < n; i++) { by[states[i]].push(NAMES[i]); sums[states[i]] = amounts[i]; }
    var out = ['🏸 Chia tiền buổi cầu lông',
      'Sân ' + $('sum-court').textContent + ', cầu ' + $('sum-shuttle').textContent + ', nước ' + $('sum-water').textContent,
      'Tổng: ' + $('total').textContent];
    STATES.forEach(function (s, k) {
      if (by[k].length) out.push(s.label + (s.w ? ' ' + vnd(sums[k]) + '/người' : '') + ': ' + by[k].join(', '));
    });
    return out.join('\n');
  }

  var copy = $('copy'), copyT;
  copy.addEventListener('click', function () {
    var done = function (ok) {
      copy.textContent = ok ? 'Đã copy' : 'Chưa copy được';
      $('live').textContent = ok ? 'Đã copy tổng kết, dán vào nhóm chat nhé' : 'Trình duyệt không cho copy';
      clearTimeout(copyT); copyT = setTimeout(function () { copy.textContent = 'Copy tổng kết'; }, 2400);
    };
    if (!navigator.clipboard) return done(false);
    navigator.clipboard.writeText(summary()).then(function () { done(true); }, function () { done(false); });
  });

  build();
  if (!reduce) {
    var tick = false;
    var read = function () {
      tick = false;
      var r = wheel.getBoundingClientRect(), vh = innerHeight;
      if (r.bottom < -vh || r.top > vh * 2) return;
      var t = Math.min(1, Math.max(0, (vh * 0.86 - r.top) / (vh * 0.62)));
      var next = 1 - Math.pow(1 - t, 3);
      if (next > 0.995) next = 1;
      if (Math.abs(next - open) > 0.0005) { open = next; pose(); }
    };
    addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(read); } }, { passive: true });
    addEventListener('resize', read);
    read();
  }
})(this);

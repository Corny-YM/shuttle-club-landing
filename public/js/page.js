// Engine cuộn, chuyển sáng/tối, một buổi theo bước, ca khó, gộp nợ.
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) document.querySelectorAll('.hero, .merge, .more, .close').forEach(function (a) { a.setAttribute('data-sc-span', '1.2'); });
  ScrollCraft.mount(document.body);

  var $ = function (s) { return document.querySelector(s); };
  var all = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var clamp01 = function (n) { return Math.min(1, Math.max(0, n)); };
  var smooth = function (t) { t = clamp01(t); return t * t * (3 - 2 * t); };

  /* --- sáng / tối: đổi màu lan ra từ nút bấm --- */
  var btn = $('#theme'), meta = $('meta[name="theme-color"]');
  function paintTheme() {
    var dark = root.dataset.theme === 'dark';
    btn.setAttribute('aria-label', dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
    meta.content = dark ? '#060d09' : '#0a4a2d';
    dispatchEvent(new Event('themechange'));
  }
  new MutationObserver(paintTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  btn.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    var apply = function () { root.dataset.theme = next; paintTheme(); };
    try { localStorage.setItem('sc-theme', next); } catch (e) { /* bỏ qua */ }
    if (reduce || !document.startViewTransition) return apply();
    var b = btn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(apply).ready.then(function () {
      root.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 520, easing: 'cubic-bezier(.3,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(function () { /* trình duyệt bỏ qua hiệu ứng */ });
  });
  paintTheme();

  var menu = $('#menu');
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.hidePopover(); });

  /* --- mục đang đọc trên thanh đầu trang --- */
  var links = all('.nav a').map(function (a) { return { a: a, t: $(a.getAttribute('href')) }; }), here = null;

  /* --- một buổi: sáu bước, màn hình điện thoại đổi theo --- */
  var day = $('#mot-buoi'), steps = all('.steps li', day), screens = all('.screen', day), step = -1;
  function setStep(i) {
    if (i === step) return;
    step = i;
    steps.forEach(function (s, k) {
      s.classList.toggle('is-on', k === i); s.classList.toggle('is-done', k < i);
      if (k === i) s.firstElementChild.setAttribute('aria-current', 'step'); else s.firstElementChild.removeAttribute('aria-current');
    });
    screens.forEach(function (s, k) { s.classList.toggle('is-on', k === i); s.classList.toggle('is-past', k < i); });
  }
  steps.forEach(function (s, i) {
    s.firstElementChild.addEventListener('click', function () {
      var room = day.offsetHeight - innerHeight;
      scrollTo({ top: day.getBoundingClientRect().top + scrollY + room * (i + 0.5) / steps.length, behavior: 'instant' });
      setStep(i);
    });
  });

  /* --- ca khó --- */
  var cases = all('.case');
  function openCase(i, force) {
    cases.forEach(function (c, k) {
      var on = k === i && (force || !c.classList.contains('is-on') || innerWidth > 860);
      c.classList.toggle('is-on', on);
      c.firstElementChild.setAttribute('aria-expanded', on);
    });
  }
  cases.forEach(function (c, i) { c.firstElementChild.addEventListener('click', function () { openCase(i); }); });
  openCase(0, true);

  /* --- gộp nợ: từng khoản trượt vào tổng, tổng cộng dồn đúng số --- */
  var merge = $('#gop-no'), rows = all('.debt', merge), sumRow = $('.debt-sum'), sumEl = $('#debt-total'), book = $('.merge__book');
  var values = rows.map(function (r) { return +r.dataset.v; }), last = -1, dist = [];
  function measure() {
    book.style.transform = ''; rows.forEach(function (r) { r.style.transform = ''; });
    var s = sumRow.getBoundingClientRect();
    dist = rows.map(function (r) { return s.top - r.getBoundingClientRect().top; });
  }

  function read() {
    queued = false;
    var vh = innerHeight, cur = null;
    links.forEach(function (l) { var b = l.t.getBoundingClientRect(); if (b.top < vh * 0.4 && b.bottom > vh * 0.4) cur = l; });
    if (cur !== here) {
      if (here) here.a.removeAttribute('aria-current');
      if (cur) cur.a.setAttribute('aria-current', 'true');
      here = cur;
    }
    var d = day.getBoundingClientRect();
    if (d.bottom > -vh && d.top < vh * 2) setStep(Math.min(5, Math.floor(clamp01(-d.top / Math.max(d.height - vh, 1)) * 6)));

    var r = merge.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    var p = reduce ? 1 : clamp01(-r.top / Math.max(r.height - vh, 1)), sum = 0;
    rows.forEach(function (row, i) {
      var t = smooth((p - 0.1 - i * 0.15) / 0.22);
      if (t > 0.9) sum += values[i];
      if (reduce) return;
      row.style.transform = 'translate3d(0,' + (dist[i] * t).toFixed(1) + 'px,0) scale(' + (1 - 0.06 * t).toFixed(3) + ')';
      row.style.opacity = t < 0.75 ? 1 : (1 - (t - 0.75) / 0.25).toFixed(3);
    });
    if (!reduce) book.style.transform = 'translate3d(0,' + (-dist[0] / 2 * smooth((p - 0.2) / 0.62)).toFixed(1) + 'px,0)';
    if (sum !== last) {
      last = sum; sumEl.textContent = sum.toLocaleString('vi-VN') + 'đ';
      merge.classList.toggle('is-merged', sum === 507000);
    }
  }
  var queued = false;
  var queue = function () { if (!queued) { queued = true; requestAnimationFrame(read); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', function () { measure(); queue(); });
  document.fonts.ready.then(function () { measure(); read(); });
  measure(); setStep(0); read();
})();

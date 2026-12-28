// Engine cuộn, chuyển sáng/tối, một buổi theo bước, ca khó, gộp nợ.
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) document.querySelectorAll('.hero, .merge, .more, .close').forEach(function (a) { a.setAttribute('data-sc-span', '1.2'); });
  // Màn hẹp: quãng cuộn dài hơn để đà vuốt từ phần trên không trôi quá bước đầu
  if (matchMedia('(max-width: 860px)').matches) document.querySelector('.day').setAttribute('data-sc-span', '5');
  var craft = ScrollCraft.mount(document.body);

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

  /* --- ảnh màn hình: tải trước khi tới nơi, chỉ tải ảnh của giao diện đang dùng --- */
  var near = new Set();
  function warm(el) {
    all('img[loading="lazy"]', el).forEach(function (img) { if (getComputedStyle(img).display !== 'none') { img.loading = 'eager'; if (img.decode) img.decode().catch(function () {}); } });
  }
  var ahead = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { near.add(e.target); warm(e.target); ahead.unobserve(e.target); } });
  }, { rootMargin: '250% 0px' });
  all('.hero, .day, .roles, .more').forEach(function (s) { ahead.observe(s); });
  addEventListener('themechange', function () { near.forEach(warm); });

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
  function goStep(i, behavior) {
    var room = day.offsetHeight - day.querySelector('[data-sc-stage]').offsetHeight;
    scrollTo({ top: day.getBoundingClientRect().top + scrollY + room * (i + 0.5) / steps.length, behavior: behavior });
    setStep(i);
  }
  steps.forEach(function (s, i) {
    s.firstElementChild.addEventListener('click', function () { goStep(i, 'instant'); });
  });

  /* Màn cảm ứng hẹp: mỗi lần vuốt đổi đúng một bước, mạnh hay nhẹ cũng vậy.
     Ở bước đầu vuốt xuống hoặc bước cuối vuốt lên thì trả về cuộn thường để ra khỏi phần này. */
  var narrow = matchMedia('(max-width: 860px) and (pointer: coarse)'), swipe = null, held = 0;
  function pinned() { var r = day.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; }
  // Điểm dừng chỉ bật khi đang vuốt về phía phần này; vuốt ra xa thì tắt, kẻo bị kéo ngược lại
  var from = null;
  addEventListener('touchstart', function (e) { from = narrow.matches && !pinned() ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (from === null || e.touches[0].clientY === from) return;
    var down = e.touches[0].clientY < from;
    root.style.scrollSnapType = down === (day.getBoundingClientRect().top > 0) ? 'y proximity' : 'none';
    from = null;
  }, { passive: true });
  day.addEventListener('touchstart', function (e) {
    swipe = narrow.matches && e.touches.length === 1 && pinned() ? { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: '' } : null;
  }, { passive: true });
  day.addEventListener('touchmove', function (e) {
    if (!swipe) return;
    if (e.touches.length > 1) { swipe = null; return; }
    var dy = swipe.y - e.touches[0].clientY, dx = swipe.x - e.touches[0].clientX, dir = dy > 0 ? 1 : -1;
    if (!swipe.mode) {
      if (!dy && !dx) return;
      if (Math.abs(dx) > Math.abs(dy) || !e.cancelable) { swipe = null; return; }
      if (!steps[step + dir]) { root.style.scrollSnapType = 'none'; swipe = null; return; }
      swipe.mode = 'hold';
    }
    e.preventDefault();
    if (swipe.mode === 'hold' && Math.abs(dy) > 18) {
      swipe.mode = 'done';
      if (!steps[step + dir]) return;
      held = performance.now() + 700; // trong lúc trượt tới nơi, vị trí cuộn không được đổi bước
      goStep(step + dir, reduce ? 'instant' : 'smooth');
    }
  }, { passive: false });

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

  /* --- dải tính năng: lướt êm theo cuộn ---
     Engine chỉ dời dải khi có sự kiện cuộn, iOS báo không đều nên dải khựng. Ở đây mỗi khung hình đều tiến một phần. */
  var pan = craft && craft.acts.filter(function (a) { return a.rail; })[0];
  if (pan && !reduce) {
    var rail = pan.rail, extra = 1 + (pan.railExtra || 0), over = 0, cur = null, at = 0, gliding = false;
    pan.rail = null;
    var glide = function (now) {
      var r = pan.el.getBoundingClientRect(), vh = innerHeight;
      var to = clamp01(-r.top / Math.max(r.height - vh, 1)) * over;
      if (cur === null || r.top > vh || r.bottom < 0) cur = to;
      else cur += (to - cur) * (1 - Math.exp(-Math.min(now - at, 100) / 90));
      at = now;
      if (Math.abs(to - cur) < 0.2) cur = to;
      rail.style.transform = 'translate3d(' + (-cur).toFixed(2) + 'px,0,0)';
      gliding = cur !== to;
      if (gliding) requestAnimationFrame(glide);
    };
    var wakeRail = function () { if (!gliding) { gliding = true; at = performance.now(); requestAnimationFrame(glide); } };
    var measureRail = function () { over = Math.max(rail.scrollWidth - innerWidth, 0) * extra; wakeRail(); };
    addEventListener('scroll', wakeRail, { passive: true });
    addEventListener('resize', measureRail);
    document.fonts.ready.then(measureRail);
    measureRail();
  }

  /* --- gộp nợ: từng khoản trượt vào tổng, tổng cộng dồn đúng số --- */
  var merge = $('#gop-no'), rows = all('.debt', merge), sumRow = $('.debt-sum'), sumEl = $('#debt-total'), book = $('.merge__book');
  var slim = matchMedia('(max-width: 860px)'), values = rows.map(function (r) { return +r.dataset.v; }), last = -1, dist = [];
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
    if (performance.now() > held && d.bottom > -vh && d.top < vh * 2) setStep(Math.min(5, Math.floor(clamp01(-d.top / Math.max(d.height - vh, 1)) * 6)));

    var r = merge.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    var p = reduce ? 1 : clamp01(-r.top / Math.max(r.height - vh, 1)), sum = 0;
    rows.forEach(function (row, i) {
      var t = smooth((p - 0.1 - i * 0.15) / 0.22);
      if (t > 0.9) sum += values[i];
      row.classList.toggle('is-in', t > 0.9);
      if (reduce) return;
      if (slim.matches) { // màn hẹp: khoản đã gộp mờ đi tại chỗ, không để trống nửa màn hình
        row.style.transform = 'scale(' + (1 - 0.03 * t).toFixed(3) + ')'; row.style.opacity = (1 - 0.5 * t).toFixed(3);
        return;
      }
      row.style.transform = 'translate3d(0,' + (dist[i] * t).toFixed(1) + 'px,0) scale(' + (1 - 0.06 * t).toFixed(3) + ')';
      row.style.opacity = t < 0.75 ? 1 : (1 - (t - 0.75) / 0.25).toFixed(3);
    });
    if (slim.matches) book.style.transform = '';
    else if (!reduce) book.style.transform = 'translate3d(0,' + (-dist[0] / 2 * smooth((p - 0.2) / 0.62)).toFixed(1) + 'px,0)';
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

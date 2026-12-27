// Khởi động engine, thanh trạng thái buổi, và màn gộp nợ.
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Giảm chuyển động: các màn này đứng yên nên không cần quãng cuộn dài
  if (reduce) document.querySelectorAll('.hero, .merge, .more, .close').forEach(function (a) { a.setAttribute('data-sc-span', '1.2'); });
  ScrollCraft.mount(document.body);

  var clamp01 = function (n) { return Math.min(1, Math.max(0, n)); };
  var smooth = function (t) { t = clamp01(t); return t * t * (3 - 2 * t); };

  // Bốn trạng thái thật của một buổi trong app, đổi theo phần đang đọc
  var steps = [].map.call(document.querySelectorAll('.status a'), function (a) {
    return { a: a, target: document.querySelector(a.getAttribute('href')) };
  });
  var now = document.getElementById('status-now'), current = -1;

  // Gộp nợ: từng khoản trượt vào tổng, tổng cộng dồn đúng số
  var merge = document.getElementById('gop-no');
  var rows = [].slice.call(merge.querySelectorAll('.debt'));
  var sumRow = merge.querySelector('.debt-sum');
  var sumEl = document.getElementById('debt-total');
  var values = rows.map(function (r) { return +r.dataset.v; });
  var book = merge.querySelector('.merge__book'), last = -1, dist = [];

  function measure() {
    book.style.transform = '';
    rows.forEach(function (r) { r.style.transform = ''; });
    var s = sumRow.getBoundingClientRect();
    dist = rows.map(function (r) { return s.top - r.getBoundingClientRect().top; });
  }

  function read() {
    queued = false;
    var idx = 0;
    steps.forEach(function (s, i) { if (s.target.getBoundingClientRect().top < innerHeight * 0.5) idx = i; });
    if (idx !== current) {
      current = idx;
      steps.forEach(function (s, i) {
        s.a.classList.toggle('is-done', i < idx);
        if (i === idx) s.a.setAttribute('aria-current', 'step'); else s.a.removeAttribute('aria-current');
      });
      now.textContent = steps[idx].a.textContent;
    }

    var r = merge.getBoundingClientRect();
    if (r.bottom < -innerHeight || r.top > innerHeight * 2) return;
    var p = reduce ? 1 : clamp01(-r.top / Math.max(r.height - innerHeight, 1));
    var sum = 0;
    rows.forEach(function (row, i) {
      var t = smooth((p - 0.1 - i * 0.15) / 0.22);
      if (t > 0.9) sum += values[i];
      if (reduce) return;
      row.style.transform = 'translate3d(0,' + (dist[i] * t).toFixed(1) + 'px,0) scale(' + (1 - 0.06 * t).toFixed(3) + ')';
      row.style.opacity = t < 0.75 ? 1 : (1 - (t - 0.75) / 0.25).toFixed(3);
    });
    // Khi các khoản đã nhập vào tổng, đưa ô tổng về giữa khung
    if (!reduce) book.style.transform = 'translate3d(0,' + (-dist[0] / 2 * smooth((p - 0.2) / 0.62)).toFixed(1) + 'px,0)';
    if (sum !== last) {
      last = sum;
      sumEl.textContent = sum.toLocaleString('vi-VN') + 'đ';
      merge.classList.toggle('is-merged', sum === 507000);
    }
  }

  var queued = false;
  var queue = function () { if (!queued) { queued = true; requestAnimationFrame(read); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', function () { measure(); queue(); });
  document.fonts.ready.then(function () { measure(); read(); });
  measure(); read();
})();

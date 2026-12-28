// Đặt giao diện trước khi trang vẽ, để không bị chớp sáng khi người dùng chọn tối.
(function () {
  var root = document.documentElement, saved = null;
  root.classList.add('js');
  try { saved = localStorage.getItem('sc-theme'); } catch (e) { /* bị chặn lưu trữ */ }
  root.dataset.theme = saved || root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();

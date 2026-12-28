# ShuttleClub landing

Trang giới thiệu [ShuttleClub](https://shuttle-club-kit.vercel.app), web app quản lý sinh hoạt CLB cầu lông.

## Chạy trên máy

Cần Node 22 trở lên.

```bash
npm install
npm run dev     # http://127.0.0.1:4500
npm test        # công thức chia tiền
npm run build   # đóng gói cảnh 3D ra public/js/scene.js
```

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `public/index.html` | Toàn bộ nội dung trang |
| `public/css/site.css` | Giao diện sáng và tối, màu lấy từ logo app |
| `public/img/*-light.webp`, `*-dark.webp` | Ảnh màn hình app cho từng giao diện |
| `public/img/og-card.jpg` | Ảnh thẻ xem trước khi gửi link qua Messenger, Zalo (1200×630, nền lấy từ ảnh bìa `neon-shuttle` của app) |
| `public/js/split.js` | Bảng chia tiền: hệ số 1 / 0,5 / 0, làm tròn lên 1.000đ như trong app |
| `public/js/page.js` | Các bước của một buổi, ca khó, màn gộp nợ, nút sáng / tối |
| `public/js/theme.js` | Chọn giao diện sáng / tối trước khi trang vẽ |
| `src/scene.js` | Sân và quả cầu 3D, có bản ban ngày và ban đêm (three.js, dựng bằng code) |
| `public/js/scrollcraft.js`, `public/css/scrollcraft.css` | Engine cuộn của [scroll-craft](https://github.com/nateherkai/scroll-craft), giữ nguyên bản |

Ảnh màn hình lấy từ trang hướng dẫn của app, chụp với dữ liệu mẫu. Giấy phép của thư viện và font nằm trong `licenses/`.

## Deploy

Bản đang chạy: https://shuttle-club-landing.netlify.app

Netlify đọc cấu hình ở `netlify.toml`. Mỗi lần push lên `main`, Netlify tự build và đưa bản mới lên.

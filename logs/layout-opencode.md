# Đề xuất bố trí video/GIF — rubik-trainer

## 1. Vị trí đặt

Đặt trong màn `learn` hiện có, **không tạo màn/modal mới**.

- Chèn một khối `<AlgorithmDemoMedia>` vào `src/App.tsx`, bên trong `<aside className="panel learn-panel">` → `<div className="lesson-detail">`, **ngay sau `.lesson-step-body`** (sau dòng `{currentDemo.algorithm?.fingerTrick...}`) và **trước `.button-row`** (nút Bước trước/Bước tiếp).
- Lý do: đây là nơi đã hiển thị lời giải thích của đúng bước đang học (`currentStep` + `currentDemo.algorithm`), không đẩy khối 3D/nút Phát–Lùi–Tiến ra khỏi màn hình như nếu chèn vào `.viewport-card`.
- Điều kiện render: chỉ render khi `currentDemo.algorithm?.id` có file media **và** bước không ghi đè `currentStep.moves` khác notation của thuật toán. Ví dụ `basic-1-notation` bước 2 có `moves: "R R'"` nhưng `algorithmId: 'algo-notation-demo'` (video là cả chuỗi 13 nước) → không chiếu video full cho bước này. Bước text-only (`currentDemo.algorithm === null`) thì không render gì.
- Không dùng chung khối với `CubeViewport`; 3D là công cụ tương tác, video chỉ là minh hoạ phụ. Không cần hiện ở `home`, `timer`, `freeplay`.

Kích thước thực tế của cột phải:
- Desktop 1280px: `.app-page` nội dung 1216px, `.workspace` chia `1.35fr / 0.9fr`, gap 20px → cột phải ≈ 478px; trừ padding `.panel` 1.25rem × 2 → nội dung ≈ 436px.
- Mobile 360px: `.app-page` padding 0.75rem × 2, `.panel` padding 1rem × 2 → nội dung ≈ 302px.

## 2. Responsive + CSS

- Wrapper giữ tỉ lệ bằng `aspect-ratio: 16 / 9`, rộng 100%, trần **440px** (vừa khít cột phải desktop 436px; dưới 640px tự co còn ~302px → cao ~170px; desktop ~436×245px).
- Không đặt `width`/`height` cứng theo pixel của file 1280×720.
- Caption tiếng Việt: đặt dưới media, `font-size: 0.8rem`, `overflow-wrap: anywhere`, không cắt chữ. Dùng notation hiện có dạng `Video minh hoạ: {name} — {notation}`.
- Media và caption nằm trong `<figure className="algo-media">` (`margin: 0`).

```css
.algo-media {
  margin: 0;
  width: 100%;
  max-width: 440px;
  min-width: 0;
}

.algo-media-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: #000;
}

.algo-media-frame video,
.algo-media-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain; /* video 16:9 khớp khung, không crop chữ/khối */
}

.algo-media figcaption {
  margin-top: 0.4rem;
  color: var(--text-secondary);
  font-size: 0.8rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .algo-media {
    max-width: 100%;
  }
  .learn-panel {
    min-width: 0;
  }
}
```

## 3. Chọn MP4 / GIF theo thiết bị

Nguyên tắc: **MP4 là mặc định trên mọi thiết bị** (1,3–7,3MB/file, h264 phổ biến). GIF 1280 hiện tại thực tế 6,9–24MB/file (không chỉ ~8MB), giải mã tốn CPU/RAM → **không bao giờ tự tải GIF 1280**.

- Mọi màn hình: dùng `<video>` MP4 1280×720 (hoặc bản 640×360 nếu muốn tiết kiệm data mobile), `muted playsinline loop controls`, `preload="none"`.
- Desktop ≥768px, không reduced-motion, không saveData: có thể autoplay muted loop **hoặc** để người dùng bấm Play; nếu autoplay phải có nút Pause/Play rõ ràng.
- Mobile <768px hoặc `prefers-reduced-motion: reduce` hoặc `navigator.connection?.saveData === true` hoặc `effectiveType` là `slow-2g/2g/3g`: chỉ hiện poster + nút “Phát video minh hoạ”, không autoplay.
- Nút “Xem chậm 0.25x”: mặc định dùng chính MP4 với `video.playbackRate = 0.25` (không tải thêm file). Chỉ tải GIF chậm khi người dùng bấm chọn, `min-width: 768px`, không saveData, `downlink > 5 Mbps` (nếu API có), và **chỉ dùng bản GIF đã resize 640×360**.
- Nếu vẫn muốn GIF cho mobile: tạo thêm bộ `videos-gif-640/<algo-id>-slow025.gif` (640×360, mục tiêu ≤ 2–3MB/file) và chỉ gán `src` khi người dùng yêu cầu xem chậm; không dùng GIF 1280 cho khung hiển thị 302–440px.

Rule rút gọn: `MP4 mặc định → slow = playbackRate 0.25; GIF 640 chỉ khi bấm chủ động trên desktop mạng nhanh`.

## 4. Tải lazy / poster

- Không import/không gắn `src` cho cả 28 video lúc mở app. Chỉ render component khi `route === 'learn'` và bước hiện tại có media; đổi bài/bước thì unmount, xóa `src` để dừng tải/giải mã (`key={algorithm.id}`).
- Dùng `IntersectionObserver` (rootMargin `200px`) mới gán `src`/`poster` khi khung media gần vào viewport; trước đó chỉ hiện placeholder đúng `aspect-ratio: 16/9` (nền `--surface-secondary`).
- Thuộc tính: `<video preload="none" muted loop playsinline controls poster="/videos/posters/<id>.webp">`. Không dùng `autoplay` khi chưa qua IntersectionObserver.
- Poster: trích frame đầu (hoặc frame giữa có khối rõ) resize 640×360 WebP quality ~70, mỗi ảnh ~15–30KB; 28 poster ~0,5–0,9MB tổng, cũng chỉ tải khi gần viewport.
- GIF chỉ gắn `<img loading="lazy" decoding="async">` sau khi người dùng bật “Xem chậm”.
- Lưu ý asset phải nằm trong thư mục được Vite serve/copy (`public/...` hoặc import URL) và tôn trọng `VITE_BASE`; hiện file đang ở thư mục gốc repo `videos/`, `videos-gif/` sẽ không tự có URL khi build.

## 5. A11y

- Dùng `reducedMotion` đã có sẵn trong `App.tsx` (matchMedia `prefers-reduced-motion`): khi `true` thì không autoplay, chỉ poster + nút Play.
- Video có `controls` và nếu autoplay thì bắt buộc có nút Pause/Play (WCAG 2.2.2); `aria-label` tiếng Việt:
  `aria-label="Video minh hoạ thuật toán {name}: {notation}"`.
- Caption tiếng Việt đã burn vào video **không đọc được bởi screen reader**. Cần mô tả thay thế bằng text: notation trong `AlgorithmScrambleBar` đã có, bổ sung `<figcaption>` hoặc phần `visually-hidden` mô tả ngắn “Video minh hoạ {name}, ký hiệu {notation}” và liên kết `aria-describedby`.
- GIF (nếu dùng): `<img alt="Minh hoạ chậm 0,25x thuật toán {name}: {notation}">`; không có cơ chế pause nên chỉ hiện sau thao tác người dùng.

## 6. Rủi ro vỡ layout cần tránh

1. **Tràn cột grid**: video có intrinsic width 1280px có thể đẩy cột `.workspace` phình ngang. Bắt buộc wrapper `width: 100%; max-width: 440px; min-width: 0`, và `.learn-panel { min-width: 0 }`; không set width/height pixel cố định.
2. **Nhảy layout (CLS) / vỡ tỉ lệ**: đặt `aspect-ratio: 16/9` lên wrapper trước khi media tải; không set đồng thời `height` cố định + `aspect-ratio` (gây méo/crop), dùng `object-fit: contain`. Giữ khung 16/9 ổn định khi đổi poster/video/GIF.
3. **Nặng máy / sai nội dung khi đổi bước**: không để `<video>` hoặc GIF cũ còn mounted khi chọn bài/bước khác hoặc bước text-only; key theo `algorithm.id`, unmount khi rời `learn`. Không tự tải GIF 1280 (6,9–24MB); không phát `algo-notation-demo` cho bước có `moves` rút gọn (`basic-1-notation` bước 2) vì lệch nội dung với AlgorithmScrambleBar.

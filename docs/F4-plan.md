# F4 Plan — Rà logic học thuật toán + hướng dẫn chi tiết + video Hyperframes

> Trạng thái: ĐÃ DUYỆT bởi Tuan 2026-12-15 — video theo thuật toán (~20 video,
> tái dùng nhiều step), không lời đọc, viết lại chi tiết toàn bộ 16 bài.
> Orchestrator: master-orc (default). agy bỏ qua (hết quota).
> Ngày lập: 2026-12-15. Repo: rubik-trainer (`shared/curriculum.ts` là nguồn sự thật).

## 1. Hiện trạng (đã kiểm chứng bằng code)

- **Curriculum**: 16 bài — 7 `basic` (l.504+), 5 `intermediate` (l.943+), 4 `advanced` (l.1272+).
  Mỗi bài: 3 steps + 2 quizzes (bài 1 có 3 steps + 2 quizzes mẫu rõ).
- **Algorithms**: bảng `ALGORITHMS` (l.46) ~20 thuật toán, mỗi cái: `id`, notation (chuỗi nước),
  mô tả, gắn `lessonIds`.
- **Logic học đã có trong engine**: `algorithmOrder()`, `evaluateAlgorithmCheck()` (kiểm tra
  thực hành thuật toán, hiện dùng ở bài practice), `isSolved/isFaceSolved/isWhiteCrossSolved/
  isFirstLayerSolved` (check theo stage).
- **Thiếu**: (a) hướng dẫn chi tiết từng bước cho trẻ (body ngắn, thiếu phân rã
  "setup → trigger → setup-đóng" theo nguyên lý chunking); (b) video minh họa cho từng step;
  (c) kiểm chứng notation của ALGORITHMS khớp engine (order đúng, không phá khối solved khi
  lặp đủ vòng).

## 2. Việc rà soát logic học (content, KHÔNG đổi engine)

Với mỗi bài (16) và mỗi algorithm (~20):

1. **Notation audit**: chạy `algorithmOrder(notation)` — thuật toán phải có order hữu hạn
   (≤ 24) và áp dụng đúng order lên khối scrambled phải quay về đúng trạng thái trước đó
   (trừ thuật toán nhận dạng/OLL chỉ đúng trên trạng thái đúng điều kiện). Bất kỳ notation
   nào có order > 24 hoặc phá trạng thái → ghi vào bảng lỗi, sửa notation theo WCA.
2. **Chunking**: tách notation thành các cụm có tên (ví dụ Sexy Move `R U R' U'` =
   "setup R U" + "undo R' U'"); mỗi step trong bài phải tương ứng 1 cụm + kiểm tra trung gian.
3. **Stage check**: mỗi step dùng `moves` demo + (nếu có) kiểm tra stage tương ứng
   (vd bước dấu cộng vàng → `isWhiteCrossSolved`/`isFaceSolved 'U'`).
4. **Quiz**: mỗi quiz phải có 1 đáp án đúng suy ra trực tiếp từ body của step tương ứng
   (không hỏi ngoài bài).

Đầu ra của mục 2: bảng audit trong file này (mục 8) — chỉ ghi những gì chạy thật cho thấy.

## 3. Hướng dẫn chi tiết hơn (sửa `shared/curriculum.ts`)

Mỗi step hiện có `title/body/tip/moves/algorithmId?`. Nâng cấp, giữ nguyên các field cũ
(backward compatible — App.tsx và test không đổi shape):

- `body`: viết lại theo mẫu **"Mục tiêu → Cách làm (đánh số) → Kiểm tra"**, mỗi bước 1 câu
  ngắn cho trẻ 8–12 tuổi, thuật ngữ tiếng Việt nhất quán (mặt trên/dưới/trái/phải/trước/sau).
- Thêm `sayIt` (câu đọc to khi bấm "Nghe"? — KHÔNG, giữ đơn giản): thêm field `hint`
  = mẹo nhận biết trạng thái đã đúng (dùng để render gợi ý trong lúc luyện).
- Quiz `explanation`: bắt buộc giải thích tại sao đúng + tại sao các lựa chọn khác sai
  (1 câu mỗi lựa chọn sai quan trọng).

## 4. Video Hyperframes — thiết kế

**Nguyên tắc bắt buộc (theo skill hyperframes):** mỗi video là 1 composition HTML với
`data-*` timing, seekable, render bằng HyperFrames CLI. Không dùng MP4 quay màn hình.

**Mẫu video (template chung, tái dùng cho mọi step):** 1280×720, 30fps, ~12–20s/step.
- Khung: nền tối giống app, khối Rubik 2D isometric vẽ bằng SVG/CSS transform theo đúng
  `AXIS_CONVENTION` (cùng quy ước trục với three.js — không tự chế quy ước mới).
- Mỗi nước đi = 1 "beat" 0.6–0.9s: lớp quay theo trục, viền sáng lớp đang quay, ký hiệu
  nước (vd `R'`) hiện to góc dưới.
- Chữ tiếng Việt: tên bước + câu hướng dẫn của step (lấy từ `body` đã nâng cấp mục 3).
- Cuối video: trạng thái đích + dấu ✓.

**Nhúng vào app**: không nhúng video vào bundle lúc đầu. Mỗi step thêm field tuỳ chọn
`video?: string` (đường dẫn `videos/<lesson>-<step>.mp4`). App render `<video controls>`
khi field tồn tại; thiếu video thì không hiện gì (không lỗi). Render hàng loạt bằng
HyperFrames CLI sau khi template duyệt.

**Việc Hyperframes cần làm trước khi sản xuất (theo workflow skill):**
1. `npx hyperframes usage --json` — kiểm tra quota render.
2. Nếu project chưa có: `npx hyperframes init` trong thư mục `videos-src/` (tách khỏi app).
3. Route: đây là explainer không lời/ít lời quanh 1 thuật toán → theo bảng route của skill
   là `faceless-explainer` (giải thích chủ đề bằng hình tự dựng) cho từng bài; nếu thấy
   nặng, gộp theo thuật toán (1 video/algorithm dùng chung cho các step liên quan) thay vì
   1 video/step — cần Tuan chốt ở mục 7.

## 5. Phân việc (tri-tool)

| Giai đoạn | Ai | Việc | Đầu ra |
|---|---|---|---|
| 0 | master-orc | Plan này + chốt mục 7 với Tuan | File này được duyệt |
| 1 | opencode | Notation audit bằng test: chạy `algorithmOrder` + apply-loop cho mọi ALGORITHMS; viết nội dung nâng cấp (body/hint/explanation) vào `shared/curriculum.ts` | Test `tests/unit/curriculum-audit.test.ts`; bảng kết quả |
| 2 | saq | Verify audit: chạy lại test độc lập, đối chiếu bảng; viết `docs/F4-audit.md` tóm tắt lỗi tìm thấy + đã sửa | `docs/F4-audit.md` |
| 3 | master-orc | Review nội dung 16 bài (đọc body đã sửa), chạy `npm run verify` | Quyết định duyệt template video |
| 4 | master-orc + hyperframes skill | Dựng template video cho **1 step mẫu** (basic-1-step-1), render xem thật | `videos-src/` + mp4 mẫu |
| 5 | opencode (batch) | Sản xuất video còn lại theo template đã duyệt; thêm field `video` vào curriculum | Các mp4 + curriculum cập nhật |
| 6 | saq | Verify cuối: `npm run verify`, kiểm tra mọi step có video tồn tại thật trên đĩa | Báo cáo |

Quy tắc chồng chéo: curriculum.ts chỉ opencode sửa (giai đoạn 1, 5); saq chỉ viết test/docs;
video qua master-orc duyệt template trước khi batch.

## 6. Tiêu chí xong (verify gate)

- `npm run verify` EXIT 0 sau mỗi giai đoạn sửa curriculum (typecheck/lint/unit/integration/
  storage/build/E2E đều xanh; nếu E2E kiểm tra số bước/bài thì cập nhật test theo nội dung mới,
  không nới lỏng assert).
- Bảng audit: mọi algorithm order ≤ 24 hoặc có ghi chú "order vô hạn — chỉ dùng nhận dạng".
- Video: mỗi mp4 mở được, đúng 1280×720, thời lượng 8–25s, có ít nhất 1 beat cho mỗi nước.

## 7. Điểm đã chốt (Tuan, 2026-12-15)

1. **Độ phủ video**: (b) 1 video/algorithm (~20 video, tái dùng cho các step liên quan).
2. **Lời đọc**: (a) không lời, chỉ chữ trên màn hình.
3. **Mức chi tiết body**: viết lại toàn bộ 16 bài theo mẫu mục 3.

## 8. Bảng audit (điền sau giai đoạn 1 — chỉ ghi kết quả chạy thật)

| Algorithm | Notation | Order | Kết quả |

## 9. Ngoài phạm vi

- Không đổi `shared/cubeEngine.ts` (quy ước trục giữ nguyên).
- Không thêm dependency mới vào app; Hyperframes CLI chỉ ở `videos-src/`.
- Không động tới F1/F2/F3 đã xong.

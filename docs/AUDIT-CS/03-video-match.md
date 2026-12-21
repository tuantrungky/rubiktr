# Audit Video Batch vs Curriculum — Branch `client-side` (`rubik-trainer`)

- **Baseline commit**: `7893b9a` (kế tiếp commit `7749831` — `chore(render): commit hyperframes cache/state + curriculum.js đã render`)
- **Phương pháp**: Kiểm tra **100% data-driven** (không xem tay mp4):
  1. So sánh field-by-field `shared/curriculum.ts` ↔ `videos-src/rubik-batch/.engine-build/curriculum.js`.
  2. Đối chiếu `algo-config.js`, `index.html`, `pose-model.js`, `cube3d.js` trong cả 28 thư mục `videos-src/rubik-batch/algo-*/` với `_template/` và `CubeEngine` tại **mọi mốc kết thúc nước + trạng thái đầu (`t=0.5`)**.
  3. Đối chiếu sha256 của từng file trên đĩa với `.hyperframes/video-state.json`, diff blob lịch sử trong `~/.cache/hyperframes/history/`, kiểm tra `.hyperframes/cache/check.json` (`ok`, `lint`, `runtime`, `layout`, `contrast`, `craft`).
  4. Đối chiếu sha256 giữa `videos/*.mp4`, `src/assets/videos/*.mp4`, `logs/batch-manifest.json`, và kiểm tra poster `*.webp` + coverage theo từng bước `LESSONS`.

## Tóm tắt số lượng finding

| Severity | Count |
|---|---:|
| **P0** | 1 |
| **P1** | 2 |
| **P2** | 3 |
| **Tổng** | **6** |

## Danh sách video CẦN RENDER LẠI

| # | Video ID | Lý do xác minh bằng hash & blob diff | Mức độ |
|---:|---|---|---|
| 1 | **`algo-right-hand`** | Render ngày `2026-12-16` với `pose-model.js` cũ (`234e21bf9068`) — **chưa áp `setupMoves = "R U R' U'"`**; `algo-config.js` cũ (`b5adfd8d00b7`) thiếu trường `setupMoves`. Không có trong `logs/batch-manifest.json`. | **P0 — Bắt buộc render lại** |
| 2 | **`algo-f2l-pair-1`** | Render ngày `2026-12-16` với `pose-model.js` cũ (`234e21bf9068`) — **chưa áp `setupMoves = "R U R'"`**, nên video bắt đầu từ solved → kết thúc bị xáo thay vì từ thế ghép → solved; `algo-config.js` cũ (`106ed4a5f4d2`) thiếu `setupMoves`. Không có trong `logs/batch-manifest.json`. | **P0 — Bắt buộc render lại** |
| 3 | **`algo-h-perm`** | Render ngày `2026-12-16` với `pose-model.js` cũ (`234e21bf9068`) — **chưa áp `setupMoves = "M2 U M2 U2 M2 U M2"`**, nên video bắt đầu từ solved → kết thúc ở thế H-Perm thay vì giải về solved; `algo-config.js` cũ (`402df2ccf608`) thiếu `setupMoves`. Không có trong `logs/batch-manifest.json`. | **P0 — Bắt buộc render lại** |

> 25 video còn lại (`--rest`, render ngày `2026-12-18`) **KHÔNG lệch logic/state** — khớp hoàn toàn `pose-model.js` mới (`786900525b89`), `algo-config.js` có `setupMoves`, `check.json` hard gates pass, `video-state.json` `pendingChanges: false`, `renders.latest.revision === currentRevision`, `videos/*.mp4` khớp sha256 với `src/assets/videos/*.mp4` và `logs/batch-manifest.json`.

---

## Kiểm chứng tổng quan (invariants PASS)

| Hạng mục | Kết quả |
|---|---|
| `shared/curriculum.ts` ↔ `.engine-build/curriculum.js` | **PASS** — `28/28` algos, `16/16` lessons, **0 diff** |
| `algo-config.js` trên đĩa ↔ `shared/curriculum.ts` | **PASS** — `28/28` khớp `id`, `name`, `englishName`, `notation`, `setupMoves`, `check`, `order`, `moves`, `tEnd` |
| `cube3d.js` & `pose-model.js` trên đĩa ↔ `_template/` | **PASS** — `28/28` khớp hash (0 drift) |
| `poseAt(0.5)` + mọi mốc sau từng move ↔ `CubeEngine` (trên file nguồn đĩa) | **PASS** — `28/28` khớp 54 sticker tại `t=0.5`, mọi mốc trung gian và cuối |
| `index.html` duration & finale text | **PASS** — `28/28` khớp |
| `.hyperframes/cache/check.json` hard gates (`ok`, `lint`, `runtime`, `layout`, `contrast`) | **PASS** — `28/28` (`0` error) |
| `videos/*.mp4` ↔ `src/assets/videos/*.mp4` sha256 | **PASS** — `28/28` trùng khớp byte-for-byte |
| Poster `src/assets/videos/posters/algo-*.webp` | **PASS** — `28/28` tồn tại (tổng `325.1 KB`) |
| `video-state.json` hash ↔ file trên đĩa | **FAIL (3/28)** — `algo-right-hand`, `algo-f2l-pair-1`, `algo-h-perm` |
| `logs/batch-manifest.json` độ phủ | **FAIL (25/28)** — thiếu 3 video trên |

---

## P0

### VD-P0-01 — 3 video `--test3` được render bằng `pose-model.js` cũ không chạy `setupMoves`
- **File**:
  - [algo-right-hand/video-state.json](file:///home/tpine/Documents/13-12-2026/rubik-trainer/videos-src/rubik-batch/algo-right-hand/.hyperframes/video-state.json)
  - [algo-f2l-pair-1/video-state.json](file:///home/tpine/Documents/13-12-2026/rubik-trainer/videos-src/rubik-batch/algo-f2l-pair-1/.hyperframes/video-state.json)
  - [algo-h-perm/video-state.json](file:///home/tpine/Documents/13-12-2026/rubik-trainer/videos-src/rubik-batch/algo-h-perm/.hyperframes/video-state.json)
- **Severity**: P0 (video `.mp4` đang phục vụ người dùng sai trạng thái khối đầu–cuối so với bài học và khối 3D)
- **Bằng chứng xác minh**:
  - Ngày `2026-12-18`, `_template/pose-model.js` được cập nhật từ hash `234e21bf9068` sang `786900525b89` để **thêm `SETUP_MOVES` vào `poseAt(t)`** (trước đó luôn bắt đầu từ `createCubies()` solved); cùng lúc `algo-config.js` thêm field `"setupMoves"`.
  - 25 video `--rest` được re-render ngày `2026-12-18` bằng bản mới.
  - 3 video `--test3` **chưa được re-render**, file `.mp4` trong cả `videos/` và `src/assets/videos/` vẫn là bản `2026-12-16`:

| Video | Render timestamp (`video-state.json`) | `algo-config.js` (`vs` → `disk`) | `pose-model.js` (`vs` → `disk`) |
|---|---|---|---|
| `algo-f2l-pair-1` | `2026-12-16T00:27:05.704Z` | `106ed4a5f4d2` → `bdb883f0be76` | `234e21bf9068` → `786900525b89` |
| `algo-h-perm` | `2026-12-16T00:27:13.998Z` | `402df2ccf608` → `dac0b3d66d2a` | `234e21bf9068` → `786900525b89` |
| `algo-right-hand` | `2026-12-16T08:33:42.977Z` | `b5adfd8d00b7` → `a8e65881cc89` | `234e21bf9068` → `786900525b89` |

- **Cách tái hiện**: Chạy `diff` giữa blob `234e21bf9068` và `786900525b89` trong `~/.cache/hyperframes/history/.../blobs/` hoặc so sánh sha256 file đĩa với `video-state.json.files`. (Lưu ý: audit này KHÔNG tự render.)
- **Đề xuất cụ thể**: Chạy `node tools/batch-videos.mjs --test3` (hoặc `--only=algo-right-hand,algo-f2l-pair-1,algo-h-perm`), copy 3 `.mp4` mới sang `src/assets/videos/`, cập nhật poster `.webp` nếu cần, và chạy lại bước verify manifest.

---

## P1

### VD-P1-01 — `logs/batch-manifest.json` và `logs/batch-render/` thiếu hoàn toàn 3 video `--test3`
- **File**: [batch-manifest.json](file:///home/tpine/Documents/13-12-2026/rubik-trainer/logs/batch-manifest.json)
- **Severity**: P1 (mất khả năng truy vết/gate render tự động cho 3 video cốt lõi nhất)
- **Mô tả**: `batch-manifest.json` hiện chỉ có `total: 25, pass: 25, fail: 0` (cập nhật `2026-12-18T05:37:19.942Z`). Không có entry hay log `logs/batch-render/*.log` cho `algo-right-hand`, `algo-f2l-pair-1`, `algo-h-perm`. Đây chính là lý do đợt kiểm tra nhanh dễ bỏ sót `VD-P0-01`.
- **Cách tái hiện**: Kiểm tra `ids` trong `logs/batch-manifest.json` và `ls logs/batch-render/`.
- **Đề xuất cụ thể**: Khi chạy lại `VD-P0-01`, bảo đảm `batch-videos.mjs` merge/upsert đủ `28/28` entry vào `logs/batch-manifest.json` (và thêm check `manifest.total === ALGORITHMS.length`).

### VD-P1-02 — 11 bước Case khớp 100% thuật toán nhưng không gắn `algorithmId` (không hiện video); 9 thuật toán không có bước trỏ trực tiếp
- **File**: [curriculum.ts](file:///home/tpine/Documents/13-12-2026/rubik-trainer/shared/curriculum.ts), [App.tsx](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/App.tsx#L1372-L1380)
- **Severity**: P1 (lãng phí tài nguyên video đã render & trải nghiệm thiếu đồng nhất)
- **Mô tả**: Trong `72` bước học có `32` bước hiển thị `<AlgorithmDemoMedia>`, `18` bước text-only, `11` bước moves tự do (1 nước đơn hoặc chu kỳ lặp), và **`11` bước Case** có cả `moves` lẫn `setup` khớp **nguyên văn** 1 thuật toán trong `ALGORITHMS` nhưng thiếu `algorithmId` nên không render video:
  - `basic-1-case-demo` (`algo-notation-demo`)
  - `basic-2-case-flip` (`algo-cross-flip`), `basic-2-case-land` (`algo-cross-land`)
  - `basic-3-case-slot` (`algo-f2l-pair-1`)
  - `basic-4-case-right` (`algo-second-layer-right`), `basic-4-case-left` (`algo-second-layer-left`)
  - `basic-5-case-line` (`algo-yellow-cross`), `basic-5-case-l` (`algo-oll-cross-l`), `basic-5-case-dot` (`algo-oll-cross-dot`)
  - `basic-6-case-sune` (`algo-sune`)
  - `basic-7-case-ua` (`algo-ua-perm`)
- Đồng thời, **9 thuật toán** không có bất kỳ bước bài học nào đặt `algorithmId` trực tiếp (chỉ xem được nếu bé tự bấm dropdown ở desktop):
  - `adv-3-oll-2look`: `algo-antisune`, `algo-oll-h`, `algo-oll-pi`, `algo-oll-u`, `algo-oll-t`, `algo-oll-l`
  - `adv-4-pll-2look`: `algo-y-perm`, `algo-ub-perm`, `algo-z-perm`
- **Đề xuất cụ thể**: Gắn `algorithmId` cho 11 bước Case khớp 100% (tự động hiển thị video + giữ đúng `setup` đã có), và bổ sung 1 bước học/case ngắn cho từng thuật toán trong 9 công thức `2-Look OLL/PLL` (hoặc đồng bộ selector với khối 3D như `UX-P1-03`).

---

## P2

### VD-P2-01 — File video mồ côi `src/assets/videos/sexy-move.mp4` (`1.76 MB`)
- **File**: [sexy-move.mp4](file:///home/tpine/Documents/13-12-2026/rubik-trainer/src/assets/videos/sexy-move.mp4)
- **Severity**: P2
- **Mô tả**: Không có bất kỳ tham chiếu nào trong `src/`, `shared/`, `tests/`, `scripts/`. Glob `../assets/videos/algo-*.mp4` trong `AlgorithmDemoMedia.tsx:4` bỏ qua file này. Khác hash với `algo-right-hand.mp4` (`67cd04ab4529` vs `5fb002379514`).
- **Cách tái hiện**: `grep -rn "sexy-move" src/ tests/ scripts/ shared/`.
- **Đề xuất cụ thể**: Xoá khỏi `src/assets/videos/` sau khi xác nhận không còn dùng ở nhánh/tài liệu khác.

### VD-P2-02 — 488 cảnh báo `line_unread` trong `check.json` (tốc độ caption nhanh với trẻ em)
- **File**: `videos-src/rubik-batch/algo-*/.hyperframes/cache/check.json`, [batch-videos.mjs](file:///home/tpine/Documents/13-12-2026/rubik-trainer/tools/batch-videos.mjs#L218-L220)
- **Severity**: P2 (craft/đọc hiểu — không phải lỗi kỹ thuật)
- **Mô tả**: Tất cả `28/28` composition đều pass hard gates nhưng có tổng cộng **`488` warning `line_unread`** và **`8` warning `film_silent`**. Nguyên nhân: mỗi nhịp cố định `beatDur = 1.4s` (chữ xuất hiện `~1.17s`), dưới sàn đọc khuyến nghị (`2.17s–3.07s` cho caption tiếng Việt 8–12 từ + dòng `Mẹo:` lặp lại mỗi nhịp). Ngoài ra `tipTruncated = []` (không có tip nào bị cắt `…`).
- **Đề xuất cụ thể**: Không cần render lại 25 video `--rest` ngay; nhưng khi quyết định tái thiết kế nhịp cho trẻ dưới 15 tuổi, tăng `beatDur` (hoặc giữ `Mẹo:` cố định cả video thay vì ẩn/hiện theo từng nhịp) và ghi đè chỉ số mới.

### VD-P2-03 — Trùng lặp lưu trữ `videos/` và `src/assets/videos/` (~`87.56 MB` mỗi nơi)
- **File**: `src/assets/videos/` (`89.32 MB` tổng gồm `sexy-move.mp4`), `videos/`
- **Severity**: P2
- **Mô tả**: Repo giữ song song cả `videos/` (output từ `tools/batch-videos.mjs`) và `src/assets/videos/` (asset bundle Vite). Dễ xảy ra lệch phiên bản như `VD-P0-01` khi copy thiếu file.
- **Đề xuất cụ thể**: Chọn 1 nguồn duy nhất (single source of truth) khi đưa video lên static hosting / CDN, hoặc dùng script sync kiểm tra sha256 `28/28` trước khi build/deploy.

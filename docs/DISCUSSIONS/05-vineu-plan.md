# Kế hoạch thiết kế mục 5 — Client-side VieNeu TTS (Offline, Song ngữ VI–EN)

- **Dự án:** Rubik Trainer (`/home/tpine/Documents/13-12-2026/rubik-trainer`)
- **Phạm vi:** Thiết kế & đánh giá khả thi kỹ thuật (Plan-only — **không sửa code ứng dụng**)
- **Mục tiêu:** Giọng nữ tiếng Việt VieNeu chạy **trực tiếp trên thiết bị người dùng** (Chrome PC + Android Chrome), hoạt động **offline** sau khi có model/giọng đọc, mặc định **chỉ tiếng Việt**, có nút **"EN"** để nghe tiếng Anh trên cùng một ứng dụng song ngữ.
- **Ngày lập:** 2026-12-14

---

## 1. Thực trạng Runtime trình duyệt của VieNeu-TTS (Không giả định)

### 1.1 Kết luận nhanh
- **Chính chủ (`pnnbao97/VieNeu-TTS`, `pnnbao-ump` trên Hugging Face, `vieneu.io`):** **KHÔNG có JS/TS SDK, gói npm, WASM/WebGPU browser runtime, hay Android/iOS native SDK chính thức.**
  - Runtime on-device chính thức là **Python SDK (`pip install vieneu`)** chạy trên CPU qua native ONNX Runtime (`fp32` / `int8`, không cần PyTorch) hoặc GPU qua PyTorch/CUDA.
  - Ngoài ra có `VieNeu-TTS.cpp` (native C++) và **VieNeu Cloud API** (`https://api.vieneu.io/api/v1/audio/speech`, tương thích OpenAI) — nhưng Cloud API là server-side online, **trái yêu cầu chạy trên client và offline**.
  - Bộ chuyển chữ sang âm vị (G2P) chính thức **`pnnbao97/sea-g2p`** viết bằng **Rust** (binding Python/C, từ điển đầy đủ `sea_g2p.bin` ~50 MB) — hiện **chưa có gói WASM/npm chính thức** từ tác giả.
- **Cộng đồng (Unofficial Browser Ports — CÓ THẬT, nhưng chưa chính thức & cần kiểm chứng thực tế):**
  - Đã có các kho artifact cộng đồng trên Hugging Face (ví dụ `duyquangnvx/vieneu-tts-web-models`, `duyquangnvx/vieneu-web-models`, `geminicuasoc/ai-free`) đóng gói **VieNeu-TTS v3 Turbo** sang bộ file ONNX phẳng chạy trên trình duyệt qua **`onnxruntime-web` (WASM / WebGPU)**:
    - Graph lõi: `vieneu_prefill.onnx`, `vieneu_decode_step.onnx`, `vieneu_acoustic_cached.onnx`, `text_head_gather.onnx`, `audio_head_0..15.onnx`.
    - Bộ giải mã âm thanh: **`MOSS-Audio-Tokenizer-Nano-ONNX`** (48 kHz; phần decoder ~45.3 MB gồm `moss_audio_tokenizer_decode_shared.data` ~44.2 MB + `decode_full.onnx`/`decode_step.onnx` ~1.1 MB; phần encoder ~45.3 MB chỉ cần cho voice cloning nên **có thể bỏ** nếu dùng embedding giọng nữ dựng sẵn).
    - Từ điển `sea_g2p.bin` đã lược gọn + `manifest.json` chứa kích thước & SHA-256 từng shard.
    - Yêu cầu trình duyệt bật **Cross-Origin Isolation** (`COOP: same-origin` + `COEP: require-corp`) để chạy WASM đa luồng (`SharedArrayBuffer`).

### 1.2 So sánh các biến thể VieNeu-TTS cho trình duyệt

| Biến thể | Tham số | Tần số lấy mẫu | Dung lượng ONNX ước tính (không encoder cloning) | Chất lượng VI & EN | Nhận xét cho Chrome PC + Android Chrome |
|---|---|---|---|---|---|
| **VieNeu-TTS v3 Turbo (INT8)** | ~0.1B (~131M) | 48 kHz | **~160–210 MB** (~104 MB backbone + ~45 MB MOSS decode + ~10–50 MB `sea_g2p` rút gọn + <1 MB voice prompt) | Rất tốt tiếng Việt; hỗ trợ song ngữ EN–VI tự nhiên | **Ứng viên số 1** về cân bằng dung lượng & chất lượng, nhưng **BẮT BUỘC kiểm tra lỗi méo tiếng INT8** trên CPU không có VNNI / ARM64 Android. |
| **VieNeu-TTS v3 Turbo (FP32 / FP16)** | ~0.1B (~131M) | 48 kHz | **~470–520 MB** (~415 MB backbone + ~45 MB MOSS decode + G2P) | Cao nhất, ổn định nhất | Chạy ổn trên PC Chrome (WebGPU/WASM), nhưng **rất nặng RAM & băng thông trên Android Chrome** (nguy cơ OOM cao). |
| **VieNeu-TTS v3 Nano (Preview)** | 48M (non-AR OT-CFM) | 24 kHz | **~280–310 MB** (FP32: `vector_estimator` ~155 MB + `codec_decoder` ~99 MB + `speaker_encoder` ~28 MB + `text_encoder` ~26.5 MB) | Nhanh ~3× trên CPU yếu, nhưng **upstream cảnh báo tiếng Anh & song ngữ yếu rõ rệt**, ít giọng mẫu hơn | Không đạt yêu cầu song ngữ EN–VI chất lượng tốt trừ khi chấp nhận tách engine riêng cho EN; dung lượng FP32 thực tế lớn hơn v3 Turbo INT8. |
| **VieNeu-TTS 0.3B / v2 GGUF Q4** | 0.3B | 24 kHz | ~200 MB+ GGUF + NeuCodec | Tốt VI, cũ hơn v3 | Thiết kế cho `llama.cpp` native, ghép codec trên trình duyệt phức tạp hơn ONNX Runtime Web. |

### 1.3 Nếu VieNeu thuần trình duyệt không đạt: Các phương án Bridge / Wrapper & Blocker

| Phương án | Cách hoạt động | Đáp ứng yêu cầu Tuấn? | Blocker thực tế |
|---|---|---|---|
| **A. Pure Browser (`onnxruntime-web` + tự đóng gói pipeline TS + `sea-g2p` WASM)** | Toàn bộ inference chạy trong Web Worker trên Chrome PC & Android Chrome | **CÓ (100%)** | Không có SDK chính chủ; phải tự bảo trì wrapper inference + biên dịch `sea-g2p` Rust→WASM (hoặc xác minh bản cộng đồng); nguy cơ OOM/RTF chậm trên Android tầm trung. **Cần Gate 0 Spike 1–2 ngày để xác nhận trước khi code app.** |
| **B. Capacitor / TWA + Native Android ONNX Runtime / `VieNeu-TTS.cpp` (JNI)** | Đóng gói web thành app Android `.apk`, gọi native C++/ONNX qua bridge | **KHÔNG** (yêu cầu chạy trên Android Chrome, không phải cài app native riêng) | Phải build/ký/cài đặt APK ngoài Play Store; mất tính web app thuần; tăng gấp đôi chi phí bảo trì. |
| **C. Local Native Companion / LAN Python Server (`pip install vieneu`)** | Máy tính chạy FastAPI VieNeu, điện thoại gọi HTTP qua LAN | **KHÔNG** (tạo audio trên server, không tạo trên thiết bị Android; mất mạng LAN là tắt) | Vi phạm ràng buộc cốt lõi *"generates audio on the client device, not on the server"*. Chạy Python qua Termux trên Android không phù hợp cho trẻ em. |
| **D. Đổi sang engine TTS nhẹ thuần trình duyệt (Piper VITS / Sherpa-ONNX WASM)** | Chạy `vi_VN-vais1000-medium` (~63 MB ONNX) + model EN nhẹ trong WASM | Một phần (đúng client-side offline, nhưng **không phải giọng VieNeu**) | Chất lượng giọng nữ và ngữ điệu tự nhiên kém VieNeu v3 Turbo rõ rệt; vẫn là phương án dự phòng hợp lý nhất nếu Android OOM. |
| **E. Audio tĩnh tạo sẵn bằng VieNeu lúc build (Pre-rendered Opus pack)** | Tạo sẵn clip giọng nữ VieNeu cho toàn bộ 16 bài học + 38 thuật ngữ + 18 move cơ bản (~15–30 MB tổng), đóng gói offline | **KHÔNG** (không tổng hợp động trên client) | Chỉ dùng được nếu Tuấn đồng ý nới lỏng yêu cầu "tạo audio trên thiết bị" để đổi lấy 0 ms độ trễ, chất lượng VieNeu 48 kHz tuyệt đối và 0% rủi ro Android OOM. |

---

## 2. Phương án kiến trúc Client-side Offline TTS

### 2.1 Làm rõ ràng buộc trình duyệt Chrome về "lần mở đầu tiên"
> **Thực tế bắt buộc của Web Chrome (PC & Android):** Trình duyệt web **không thể** tự cài sẵn model AI 160–500 MB lên máy người dùng trước khi trang web được mở lần đầu. Mọi ứng dụng web offline đều phải nhận dữ liệu model qua **một lần tải ban đầu** (từ Internet hoặc từ máy chủ LAN cục bộ), lưu vào bộ nhớ bền vững của trình duyệt (OPFS / Cache API), và từ lần sau trở đi hoạt động **100% offline**.

### 2.2 So sánh 3 phương án phân phối model

| Tiêu chí | Option 1: Tải lần đầu từ CDN/HTTPS công cộng + Cache trình duyệt | Option 2: Đóng gói sẵn vào `dist/` (Bundled + SW Precache) | Option 3 (Khuyến nghị): Tự host trên máy chủ cục bộ LAN + Tải lười lần đầu vào OPFS |
|---|---|---|---|
| **Trải nghiệm mở trang lần đầu** | Trang chính (<2 MB) mở ngay lập tức; tải model khi bé bật giọng đọc | **Rất chậm** hoặc treo SW precache vì ép tải 160–500 MB ngay khi mở app | Trang chính mở ngay; khi bé bấm Nghe lần đầu, tải 160–210 MB **tốc độ Wi-Fi LAN (5–15 giây)**, không cần Internet công cộng |
| **Kích thước repo / build** | Gọn; model host ngoài | Phình `dist/` thêm 160–500 MB (không thể commit vào repo) | `dist/` gọn; thư mục riêng `server/models/vieneu/<ver>/` (ignore khỏi repo, tải bằng script setup trên PC) |
| **Khả năng offline hoàn toàn sau lần đầu** | Có (nếu origin HTTPS hợp lệ) | Có (nếu origin HTTPS hợp lệ) | Có **với điều kiện khắc phục chứng chỉ HTTPS tự ký cho Service Worker** (xem mục 2.3) |
| **Phù hợp với Rubik Trainer** | Phù hợp nếu deploy public HTTPS (Cloudflare Pages / GitHub Pages) | Không khuyến nghị | **Phù hợp nhất** với kiến trúc LAN-only hiện tại (`server/index.ts`, `DECISIONS.md`) |

### 2.3 Hai điểm xung đột kỹ thuật PHÁT HIỆN TRỰC TIẾP trong repo hiện tại (Bắt buộc xử lý)

1. **Xung đột với `scripts/check-no-browser-storage.mjs` & `DECISIONS.md`:**
   - Hiện tại `DECISIONS.md` và `scripts/check-no-browser-storage.mjs` cấm `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie` trong `src/` và `shared/`. Test `tests/e2e/app.spec.ts` cũng assert `localStorage`/`sessionStorage` trống.
   - **Giải pháp tương thích sạch:**
     - Toàn bộ **cài đặt người dùng** (`tts_enabled`, `tts_voice_id`, `tts_muted`, `tts_lang_hint`) tiếp tục lưu trong **SQLite qua `PUT /api/state`** (bổ sung whitelist trong `server/db.ts` `DEFAULT_STATE` và `server/routes.ts`).
     - Toàn bộ **dữ liệu nhị phân lớn** (trọng số ONNX ~160–210 MB + bộ đệm âm thanh sinh ra) lưu bằng **OPFS (`navigator.storage.getDirectory()`)** và **Cache API (`caches.open`)** cho app shell. Hai API này **không đụng vào `localStorage`/`sessionStorage`/`indexedDB`/`document.cookie`**, vẫn giữ nguyên kỷ luật không lưu trạng thái nghiệp vụ ở trình duyệt — nhưng **vẫn cần Tuấn xác nhận chấp thuận ngoại lệ lưu cache nhị phân trên thiết bị**.
2. **Blocker nghiêm trọng: Chứng chỉ HTTPS tự ký (`scripts/gen-cert.sh`) chặn Service Worker trên Chrome PC & Android Chrome:**
   - Hiện tại `server/index.ts` chạy `https://127.0.0.1:8443` / `https://<LAN_IP>:8443` bằng chứng chỉ self-signed (`server/certs/dev.crt`).
   - **Chrome PC và Android Chrome TỪ CHỐI đăng ký Service Worker** trên trang có chứng chỉ tự ký chưa tin cậy (`SecurityError: SSL certificate error`).
   - Hệ quả: Nếu không có Service Worker, khi điện thoại Android tắt Wi-Fi / mất kết nối LAN và **mở mới hoặc tải lại trang (cold start offline)**, trình duyệt sẽ báo lỗi không tải được `index.html` — kể cả khi model VieNeu đã nằm sẵn trong OPFS! (Chỉ khi tab vẫn đang mở sẵn mới dùng offline tiếp được).
   - **Lộ trình xử lý (cần Tuấn chọn):**
     - *Cách 1 (Khuyến nghị cho LAN):* Dùng `mkcert` tạo Root CA cục bộ, cài chứng chỉ Root CA lên PC và Android (Settings → Security → Install CA certificate) → Chrome tin cậy HTTPS LAN → Service Worker + OPFS + offline cold start hoạt động 100%.
     - *Cách 2 (Khuyến nghị nếu không muốn cài CA trên Android):* Host phần static PWA + model trên HTTPS công cộng tin cậy (Cloudflare Pages / GitHub Pages / Tailscale HTTPS) để Service Worker chạy chuẩn không cần cấu hình máy; API lưu tiến độ vẫn đồng bộ khi online hoặc tùy chọn.
   - Ngoài ra, `server/static.ts` (và `vite.config.ts`) cần bổ sung header **Cross-Origin Isolation** để bật `SharedArrayBuffer` (WASM đa luồng):
     - `Cross-Origin-Opener-Policy: same-origin`
     - `Cross-Origin-Embedder-Policy: require-corp`
     - `Cross-Origin-Resource-Policy: same-origin` (trên tất cả asset static & shard model).

### 2.4 Kiến trúc Runtime & Luồng xử lý âm thanh (Audio Pipeline)

```text
[React UI: Lesson / Algo / Glossary]
   │  (speechJobId, text, lang: 'vi' | 'en', mode: 'lesson' | 'move')
   ▼
[shared/ttsNormalizer.ts]  ── Chuẩn hóa ký hiệu Rubik (U/U'/R2/F/D/L/B, OLL/PLL) + tách câu (≤120 ký tự)
   │
   ▼
[src/tts/ttsService.ts]    ── Kiểm tra Cache L1 (RAM LRU) → Cache L2 (OPFS)
   │ (nếu cache miss)
   ▼
[Dedicated Web Worker: src/tts/vieneu.worker.ts]   (KHÔNG chặn UI React & Three.js 60fps)
   ├─ 1. G2P: sea-g2p (WASM) + sea_g2p.bin (đọc từ OPFS)
   ├─ 2. Voice prompt: precomputed female speaker embedding (Trúc Ly / Ngọc Linh)
   ├─ 3. ONNX Runtime Web (WebGPU → WASM SIMD MT → WASM ST)
   │     prefill → decode_step (với watchdog timeout) → acoustic/MOSS codec decode
   └─ 4. Trả Float32Array PCM (transferable ArrayBuffer, zero-copy) + ghi Cache L2 (OPFS)
   ▼
[Web Audio Playback: src/tts/audioPlayer.ts]
   ├─ AudioContext dùng chung hoặc phối hợp gọn với src/sound.ts (playChime)
   ├─ GainNode (hỗ trợ Mute tức thì không cắt đứt trạng thái)
   ├─ AnalyserNode (dùng cho UI sóng âm & tự kiểm chứng tín hiệu khác 0)
   └─ Đồng bộ Promise với CubeSceneController.applyMove()
```

### 2.5 Chính sách chọn Execution Provider & Quản lý vòng đời Worker
- **Chrome PC:**
  1. Thử `webgpu` (kiểm tra `navigator.gpu`, `adapter.limits.maxStorageBufferBindingSize`, chạy 1 mẫu kiểm tra nội bộ không NaN/im lặng).
  2. Dự phòng `wasm` đa luồng (SIMD + `SharedArrayBuffer`, `numThreads = Math.min(4, Math.max(2, hardwareConcurrency - 2))` để chừa CPU cho Three.js).
  3. Dự phòng cuối: `wasm` đơn luồng (khi thiếu COOP/COEP).
- **Android Chrome:**
  1. Kiểm tra `navigator.deviceMemory` (nếu `< 4 GB`, cảnh báo chế độ tiết kiệm/chỉ chạy WASM có giới hạn luồng).
  2. Thử `webgpu` (Chrome ≥ 121) **chỉ khi** buffer limit đủ và vượt qua bài test ổn định trong Gate 0; nếu GPU di động bị giới hạn `maxStorageBufferBindingSize` (thường 128 MB) hoặc gây tranh chấp VRAM với WebGL của `CubeSceneController.ts`, ưu tiên `wasm` SIMD với số luồng giới hạn (`Math.min(2..4, cores - 1)`).
- **Quản lý bộ nhớ chặt chẽ:**
  - Nạp lười (lazy-load): KHÔNG khởi tạo ONNX session khi người dùng chỉ mở trang chủ/bấm giờ mà chưa dùng giọng đọc.
  - Gọi `.dispose()` trên mọi `ort.Tensor` ngay sau mỗi bước decode.
  - Tự giải phóng ONNX session (giữ nguyên file trong OPFS) sau **3 phút không dùng trên Android** (5 phút trên PC) hoặc khi `document.visibilityState === 'hidden'` quá 30 giây để tránh Android Chrome giết tab vì ngốn RAM.

### 2.6 Chiến lược Cache Audio đã sinh (Generated Audio Cache)
Nội dung Rubik Trainer có tính lặp lại rất cao (hiện tại repo có **16 bài học, 51 bước học, 32 câu hỏi quiz, 28 thuật toán, 38 thuật ngữ glossary** và **18 nước xoay mặt cơ bản** `U/U'/U2 ... B/B'/B2`):
- **Khóa cache xác định (deterministic key):**
  `sha256(modelVersion + '|' + voiceId + '|' + lang + '|' + speedTag + '|' + normalizedText)`
- **Cache 2 tầng:**
  - **L1 (RAM LRU trong tab):** Tối đa 20 `AudioBuffer` (~15–25 MB), ưu tiên giữ sẵn 18 nước xoay cơ bản → phát lại trong **< 5 ms** khi đồng bộ xoay khối 3D.
  - **L2 (OPFS `tts-audio-cache/`):** Lưu dạng **Int16 mono 24 kHz** (~48 KB/giây âm thanh — nhỏ hơn 4× so với Float32 48 kHz mà giọng nói cho trẻ vẫn rất rõ). 100 đoạn hướng dẫn × 5 giây chỉ tốn **~24 MB**.
  - **Giới hạn dung lượng LRU:** Tối đa **50 MB trên Android**, **150 MB trên PC**; tự xóa mục ít dùng nhất khi vượt ngưỡng.
- **Pre-warm thông minh khi rảnh:** Sau khi model đã tải và bé bấm bật giọng đọc, âm thầm tổng hợp sẵn 12–18 lệnh xoay cơ bản (`U`, `U'`, `U2`... `B2`) theo hàng đợi ưu tiên thấp (tạm dừng ngay nếu bé bấm nghe câu mới) để chế độ chạy demo 3D mượt tuyệt đối.

### 2.7 Lưu trữ, Dọn dẹp & Quản lý Phiên bản (Storage / Cleanup / Versioning)
- **Kiểm tra dung lượng trước khi tải:** Gọi `navigator.storage.estimate()`, yêu cầu còn trống tối thiểu **2.5× dung lượng gói model** (ví dụ ≥ 500 MB trống trước khi tải gói ~200 MB).
- **Chống bị trình duyệt tự xóa:** Gọi `navigator.storage.persist()` ngay sau khi người dùng đồng ý tải model; nếu trình duyệt trả `false`, hiển thị nhắc nhỏ trên Android (thêm ra màn hình chính / PWA giúp Chrome ưu tiên giữ cache).
- **Tải nguyên tử & toàn vẹn (Atomic + SHA-256):**
  - Đọc `manifest.json` được ghim phiên bản (ví dụ `vieneu-v3-turbo-int8-2026.12.1`).
  - Tải từng shard vào thư mục tạm `opfs:/vieneu/staging/<version>/` (hỗ trợ resume từng file nếu rớt mạng giữa chừng), kiểm tra `crypto.subtle.digest('SHA-256', bytes)` khớp manifest.
  - Chỉ khi đủ 100% file hợp lệ mới cập nhật `opfs:/vieneu/active.json` sang `<version>` và xóa thư mục phiên bản cũ + xóa các entry audio cache thuộc `modelVersion` cũ.
- **Dọn dẹp minh bạch cho người dùng:** Trong phần Cài đặt giọng đọc hiển thị rõ:
  - Dung lượng model đang dùng (VD: `182 MB`) + bộ nhớ đệm âm thanh (`14 MB`).
  - Nút **"Xóa bộ nhớ đệm câu đọc"** (giữ lại model, chỉ xóa cache L2).
  - Nút **"Gỡ bỏ giọng đọc offline"** (giải phóng worker, xóa toàn bộ OPFS `vieneu/` + `tts-audio-cache/`).

---

## 3. Phân tích 12 thách thức kỹ thuật & biện pháp giảm thiểu

### 3.1 Kích thước model & yêu cầu Offline
- **Thách thức:** Gói VieNeu v3 Turbo INT8 vẫn ~160–210 MB (FP32 ~500 MB). Trên mạng di động 4G hoặc máy Android dung lượng trống ít, tải lần đầu dễ đứt quãng hoặc dính `QuotaExceededError`. Ngoài ra, như đã chỉ ra ở mục 2.3, chứng chỉ self-signed hiện tại chặn Service Worker nên không thể cold-start offline nếu chưa đổi cấu hình HTTPS.
- **Giảm thiểu:** Chia shard ≤ 25–40 MB/file để tải có tiến trình & resume theo từng shard; bỏ hoàn toàn encoder voice cloning (~45 MB); cảnh báo nếu phát hiện mạng dữ liệu di động (`navigator.connection?.saveData`); bắt buộc chốt phương án HTTPS tin cậy cho SW.

### 3.2 Khác biệt giữa Chrome PC và Android Chrome
- **Thách thức:**
  - *RAM per-tab:* PC thoải mái 2–4 GB; Android Chrome (nhất là máy 4–6 GB RAM hoặc bản Chrome 32-bit) thường giết tab ngay khi tổng bộ nhớ tab (DOM + Three.js WebGL + ONNX WASM heap + model buffer) vượt ~600 MB–1.2 GB.
  - *WebGPU:* Android Chrome hỗ trợ WebGPU từ v121 trên nhiều GPU Adreno/Mali, nhưng `maxStorageBufferBindingSize` thường bị giới hạn ở **128 MB** và dùng chung RAM hệ thống với WebGL.
  - *Vòng đời tab:* Android Chrome đóng băng hoặc thu hồi tab ngay khi trẻ chuyển sang app khác vài chục giây.
- **Giảm thiểu:** Tự động phát hiện thiết bị di động (`deviceMemory`, `maxStorageBufferBindingSize`), ưu tiên model INT8 nhỏ hơn, giải phóng ONNX session khi ẩn tab, không giữ song song nhiều session không dùng.

### 3.3 Bộ nhớ, Pin và Nhiệt độ (Memory / Battery / Thermal)
- **Thách thức:** Model autoregressive (v3 Turbo) chạy liên tục trên CPU/GPU điện thoại sẽ làm nóng máy sau 2–3 phút, dẫn đến thermal throttling (tốc độ suy luận tụt 2–3×) và hao pin nhanh.
- **Giảm thiểu:**
  - Bộ nhớ đệm L2 OPFS: câu nào đã đọc một lần sẽ **không bao giờ suy luận lại** → trong thực tế sử dụng lặp lại bài học/thuật toán, tỷ lệ cache hit nhanh chóng đạt >80%.
  - Chia nhỏ câu (≤ 120 ký tự), chỉ tổng hợp câu người dùng đang nghe (không prefetch ồ ạt cả 16 bài học cùng lúc).
  - Giới hạn số luồng WASM trên di động, tự xả session khi rảnh.

### 3.4 Độ trễ (Latency: Cold Start & Synthesis)
- **Thách thức:**
  - *Cold start nạp model từ OPFS + biên dịch graph ONNX:* Ước tính 3–10 giây trên PC, **8–25 giây trên Android**.
  - *Thời gian chờ âm thanh đầu tiên (TTFA):* Ước tính 0.5–2 giây trên PC, **1.5–5 giây trên Android** cho câu chưa cache.
- **Giảm thiểu:**
  - Tách câu dài thành các mệnh đề ngắn và phát gối đầu (câu 1 phát ngay trong khi worker tổng hợp câu 2).
  - Hiển thị trạng thái rõ ràng (*"Đang chuẩn bị giọng đọc..."* / *"Đang tạo câu đọc..."*) kèm nút Hủy — không để người dùng tưởng nút bị hỏng rồi bấm liên tục.
  - Pre-warm 18 lệnh xoay ngắn khi rảnh để đồng bộ 3D có độ trễ ~0 ms.

### 3.5 Chính sách Autoplay của trình duyệt
- **Thách thức:** Chrome PC và Android Chrome chặn phát âm thanh nếu `AudioContext` không được khởi tạo/resume trực tiếp trong sự kiện thao tác người dùng (click/tap). Đặc biệt, nếu bé bấm "Nghe" lần đầu và phải chờ tải model 15 giây, "user activation window" đã hết hạn khi tải xong → `audioContext.resume()` có thể bị chặn!
- **Giảm thiểu:**
  - Khởi tạo & `resume()` `AudioContext` **ngay trong handler `onClick`** (trước khi `await` worker).
  - Giữ `AudioContext` sống trong suốt phiên; nếu sau khi tải model dài mà `context.state === 'suspended'`, hiển thị nút lớn thân thiện **"Giọng đọc đã sẵn sàng — Bấm để nghe"** thay vì im lặng.
  - Không bao giờ tự đọc ngay khi mới mở trang.

### 3.6 Lỗi tổng hợp & cơ chế dự phòng (Synthesis Failure / Fallback)
- **Thách thức:** WebGPU `device.lost`, WASM OOM/trap, worker treo quá 15 giây, file OPFS hỏng checksum, hoặc lỗi INT8 méo tiếng trên CPU cũ.
- **Giảm thiểu (Chuỗi dự phòng có kiểm soát, không bao giờ im lặng):**
  1. Watchdog timeout (15s/câu) → terminate & khởi động lại worker 1 lần.
  2. Tự hạ backend: `WebGPU` → `WASM đa luồng` → `WASM đơn luồng`.
  3. Nếu file OPFS lỗi checksum → xóa riêng shard hỏng và đề xuất bấm **"Tải lại phần bị lỗi"**.
  4. Nếu thiết bị không thể chạy VieNeu (OOM lặp lại 2 lần): hiện thông báo rõ ràng bằng tiếng Việt cho trẻ/phụ huynh, giữ toàn bộ nội dung chữ + highlight đồng bộ 3D hoạt động bình thường, và cho phép lựa chọn tùy chọn dự phòng (Web Speech API hệ thống nếu máy có sẵn giọng, hoặc tắt giọng đọc).

### 3.7 Phát âm ký hiệu Rubik (`U / U' / U2 / R / R' / R2 / F / D / L / B` và mở rộng)
- **Thách thức:** Nếu đưa nguyên chuỗi `"R U R' U'"`, `"F2"`, `"U'"`, `"OLL"`, `"Ao5"` vào VieNeu-TTS:
  - Dấu nháy đơn `'` thường bị bỏ qua hoặc đọc sai (`R'` đọc giống hệt `R` → **nguy hiểm về mặt sư phạm** vì xoay ngược thành xoay thuận!).
  - Các chữ đơn lẻ `U, R, F, D, L, B` đặt trong câu tiếng Việt dễ bị đọc lộn xộn giữa âm Việt và âm Anh.
  - Số `2` dính chữ (`R2`, `U2`) có thể bị đọc lệch nhịp hoặc mất rõ ràng.
- **Giải pháp: Bộ chuẩn hóa xác định `shared/ttsNormalizer.ts` (thuần TS, unit-test 100%)** với 2 chế độ đọc:
  - **Chế độ `move` (ngắn gọn, dùng khi chạy đồng bộ từng bước xoay 3D):**

| Ký hiệu | Đọc tiếng Việt (`vi`, ngắn gọn) | Đọc tiếng Anh (`en`, ngắn gọn) |
|---|---|---|
| `U` / `U'` / `U2` | "U thuận" / "U ngược" / "U hai lần" *(hoặc tùy chọn thân thiện trẻ: "Trên thuận" / "Trên ngược" / "Trên nửa vòng")* | "U, clockwise" / "U prime" / "U two" |
| `D` / `D'` / `D2` | "Dê thuận" / "Dê ngược" / "Dê hai lần" *(hoặc "Dưới thuận / Dưới ngược / Dưới nửa vòng")* | "D, clockwise" / "D prime" / "D two" |
| `R` / `R'` / `R2` | "Rờ thuận" / "Rờ ngược" / "Rờ hai lần" *(hoặc "Phải thuận / Phải ngược / Phải nửa vòng")* | "R, clockwise" / "R prime" / "R two" |
| `L` / `L'` / `L2` | "Lờ thuận" / "Lờ ngược" / "Lờ hai lần" *(hoặc "Trái thuận / Trái ngược / Trái nửa vòng")* | "L, clockwise" / "L prime" / "L two" |
| `F` / `F'` / `F2` | "Ép thuận" / "Ép ngược" / "Ép hai lần" *(hoặc "Trước thuận / Trước ngược / Trước nửa vòng")* | "F, clockwise" / "F prime" / "F two" |
| `B` / `B'` / `B2` | "Bê thuận" / "Bê ngược" / "Bê hai lần" *(hoặc "Sau thuận / Sau ngược / Sau nửa vòng")* | "B, clockwise" / "B prime" / "B two" |
| `M/E/S` | "Lát giữa Mờ / E / Ét" + thuận/ngược/hai lần | "M / E / S slice" + prime/two |
| `r/l/u/d/f/b` | "Xoay rộng" + tên mặt + chiều | "Wide R / L / U / D / F / B" + prime/two |
| `x/y/z` | "Xoay cả khối theo trục X / Y / Z" | "Rotate cube X / Y / Z" |

  - **Chế độ `lesson` (giải thích trong đoạn văn):** Tự động thay các token ký hiệu đứng độc lập bằng cách đọc đầy đủ (VD: `R'` → `"Rờ phẩy, xoay mặt phải ngược chiều kim đồng hồ"` ở bài đầu `basic-1-notation`, rút gọn `"Rờ ngược"` ở bài sau), chuẩn hóa `3x3` → `"ba nhân ba"`, `180°` → `"một trăm tám mươi độ"`, `90°` → `"chín mươi độ"`, `OLL` → `"Ô Eo Eo"`, `PLL` → `"Pi Eo Eo"`, `F2L` → `"Ép hai Lờ"`, `Ao5` → `"trung bình năm lượt"`, `+2` → `"cộng hai giây"`, `DNF` → `"không hoàn thành"`.
  - **Lưu ý quan trọng:** Phiên âm chữ cái (`Rờ`, `Ép`, `Bê`, `Dê`, `Lờ`) cần **nghe thử trực tiếp trên VieNeu v3 Turbo trong Gate 0 Spike** để chỉnh dấu/chính tả cho ra phát âm tự nhiên nhất, không bị ngọng.

### 3.8 Chất lượng giọng nữ tiếng Việt VieNeu
- **Lựa chọn giọng preset chính chủ (Apache 2.0):** VieNeu v3 Turbo có nhiều giọng nữ chất lượng cao (Editor's picks): **Trúc Ly**, **Ngọc Huyền**, **Ngọc Linh** (sáng, miền Bắc), **Đoan Trang** (miền Bắc), **Ngọc Lan** (dịu nhẹ), **Thục Đoan** (miền Nam).
- **Khuyến nghị cho trẻ dưới 15 tuổi:** Nghe thử A/B 3 ứng viên sáng, ấm, rõ chữ (**Trúc Ly**, **Ngọc Linh**, **Ngọc Lan**) trong Gate 0 để Tuấn chốt 1 giọng mặc định.
- **Rủi ro INT8:** Tài liệu VieNeu cảnh báo nhánh `int8` trên CPU không có tập lệnh VNNI có thể sinh rè/méo tiếng. Do đó **bắt buộc thử nghe thực tế** trên cả PC lẫn điện thoại Android mục tiêu trước khi chốt INT8.

### 3.9 Hành vi song ngữ VI / EN (Trên cùng 1 ứng dụng)
- **Không tách app:** Mở rộng schema dữ liệu hiện có trong `shared/types.ts`, `shared/curriculum.ts`, `shared/glossary.ts` bằng các trường tùy chọn tiếng Anh (`en?: { title, body, tip, description, short, definition }`). Giao diện app mặc định vẫn 100% tiếng Việt cho trẻ Việt Nam.
- **Hành vi khi bấm "EN":**
  - Chỉ phát phần văn bản tiếng Anh tương ứng của thẻ bài học / bước học / thuật toán / thuật ngữ đang mở (và hiện phụ đề ngắn tiếng Anh trong hộp đang phát để bé vừa nghe vừa nhìn).
  - Không đổi ngôn ngữ toàn app, không reload trang.
  - Nếu đang đọc tiếng Việt mà bấm "EN" → hủy ngay lượt đọc VI (`speechJobId++`, dừng `AudioBufferSourceNode`) và đọc EN ngay.
- **Lưu ý chất lượng tiếng Anh của VieNeu:** VieNeu v3 Turbo xử lý tốt song ngữ EN–VI (tốt hơn hẳn v3 Nano), nhưng ngữ điệu tiếng Anh câu dài có thể hơi mang âm sắc song ngữ Việt–Anh so với model thuần Anh. Cần Tuấn nghe duyệt mẫu câu tiếng Anh trong Gate 0 để xác nhận đạt chuẩn kỳ vọng.

### 3.10 Khả năng tiếp cận (Accessibility — WCAG 2.1 AA)
- Giữ chuẩn đã chốt trong `SYNTHESIS.md` (`@axe-core/playwright` 0 lỗi `color-contrast`, nút cảm ứng ≥ 44×44 px trên mobile 360–390 px).
- Trạng thái tải model / đang phát / lỗi phải nằm trong vùng `aria-live="polite"` (hoặc `role="status"`).
- Nút **Nghe**, **EN**, **Tạm dừng**, **Tắt tiếng** có `aria-label` tiếng Việt rõ ràng và `aria-pressed` đúng trạng thái.
- Luôn giữ phụ đề/văn bản hiển thị song song (người dùng khiếm thính hoặc đang tắt loa vẫn học đầy đủ).
- Tôn trọng `prefers-reduced-motion`: bật giảm chuyển động chỉ đổi animation 3D sang highlight 250ms, **không tắt giọng đọc** nếu người dùng chủ động bật.
- Phím tắt bàn phím (nếu thêm cho điều khiển đọc) không được xung đột với `Space`/`Enter`/`Escape` của Timer hoặc các phím xoay mặt khối Rubik (Plan 1–4).

### 3.11 Bản quyền & Giấy phép (License)
| Thành phần | Giấy phép xác minh | Yêu cầu tuân thủ |
|---|---|---|
| **`pnnbao-ump/VieNeu-TTS-v3-Turbo` & preset voices** | **Apache 2.0** | Cho phép dùng tự do kể cả thương mại; cần giữ file LICENSE/NOTICE ghi công tác giả. |
| **`MOSS-Audio-Tokenizer` (OpenMOSS)** | **Apache 2.0** | Tương tự, giữ NOTICE/LICENSE. |
| **`onnxruntime-web` (Microsoft)** | **MIT** | Giữ bản quyền MIT trong bundle/notice. |
| **`pnnbao97/sea-g2p`** | **Cần kiểm tra file LICENSE trực tiếp trên GitHub trong Gate 0** | Xác nhận tương thích trước khi biên dịch WASM/đóng gói `sea_g2p.bin`. |
| **Artifact cộng đồng (`duyquangnvx/vieneu-tts-web-models`)** | Không chính thức | **Không phụ thuộc mù quáng** vào repo cá nhân bên thứ 3; nên kiểm tra license từng file hoặc tự xuất ONNX có tái lập từ nguồn Apache 2.0 chính chủ `pnnbao-ump/VieNeu-TTS-v3-Turbo` + `MOSS-Audio-Tokenizer-Nano`. |
| *(Cảnh báo)* Một số checkpoint VieNeu cũ / fine-tune LoRA | **CC BY-NC 4.0** (phi thương mại) | **Tránh sử dụng** các checkpoint CC BY-NC nếu dự án có khả năng phát hành rộng rãi/thương mại. |

---

## 4. Luồng UX chi tiết

### 4.1 Nguyên tắc cốt lõi
1. **Mặc định tiếng Việt, không tự phát tiếng:** Khi mở app lần đầu, màn hình khối 3D và hướng dẫn hiện ra ngay lập tức; không ép tải 200 MB và không tự động nói.
2. **Nút "EN" đặt cạnh nút Nghe:** Gọn, dễ hiểu cho trẻ:
   - `[ 🔊 Nghe ]` (mặc định đọc tiếng Việt) + `[ EN ]` (bấm để nghe tiếng Anh cùng nội dung) + `[ ⏸ / ▶ ]` khi đang phát.
   - Ở thanh trên cùng / Cài đặt: nút **Tắt tiếng giọng đọc (Mute)** tách bạch rõ với tiếng bíp Timer (`sound_enabled` trong `src/sound.ts`), hoặc liên kết rõ ràng trong hộp Cài đặt âm thanh.

### 4.2 Kịch bản lần đầu tải model (First-run Download Flow)
1. Bé bấm `[ 🔊 Nghe ]` hoặc `[ EN ]` lần đầu khi chưa có model trong OPFS.
2. Hiện thẻ xác nhận gọn ngay trong panel (không chặn khối 3D):
   - *"Tải giọng đọc cô giáo (VieNeu, ~180 MB) một lần để nghe cả khi không có mạng?"*
   - Hiển thị dung lượng trống trên máy & nhắc nhẹ nếu đang dùng mạng di động.
   - Hai nút lớn (≥ 44 px): **[ Tải ngay ]** và **[ Để sau ]**.
3. Trong lúc tải:
   - Thanh tiến trình thật theo byte: `Đang tải giọng đọc… 62% (112 / 180 MB)` + nút **[ Hủy ]**.
   - Tiếp theo: `Đang kiểm tra & khởi tạo giọng đọc…` (xác minh SHA-256 + compile ONNX).
4. Hoàn tất:
   - Tự lưu vào OPFS + gọi `persist()`.
   - Nếu `AudioContext` vẫn mở → phát ngay câu bé vừa bấm; nếu trình duyệt khóa autoplay sau thời gian tải → hiện nút nổi bật **[ 🔊 Đã sẵn sàng — Bấm để nghe ]**.

### 4.3 Điều khiển Play / Pause / Retry & Không bao giờ lỗi im lặng
| Trạng thái | Hiển thị UI | Hành động người dùng |
|---|---|---|
| `idle` (chưa tải) | `[ 🔊 Nghe ]` `[ EN ]` (kèm biểu tượng tải nhỏ) | Bấm → mở thẻ tải lần đầu |
| `downloading` | Thanh tiến trình `%` + MB | Bấm `[ Hủy ]` (giữ shard đã xong để resume) |
| `initializing` | Spinner nhẹ *"Đang mở giọng đọc..."* | Vô hiệu hóa bấm trùng; có nút Hủy |
| `synthesizing` | Nút đổi thành *"Đang tạo tiếng..."* (timeout 15s) | Bấm Hủy → tăng `speechJobId`, dừng ngay |
| `playing` | `[ ⏸ Tạm dừng ]` `[ ⏹ Dừng ]`, highlight câu/move đang đọc, nút `VI`/`EN` đang phát sáng viền | Bấm Tạm dừng → tạm dừng phát + tạm dừng demo 3D; bấm `EN` khi đang phát VI → ngắt VI, phát EN ngay |
| `paused` | `[ ▶ Tiếp tục ]` `[ ⏹ Dừng ]` | Bấm Tiếp tục → phát tiếp đúng vị trí |
| `error` | **Khung cảnh báo rõ ràng bằng tiếng Việt** (VD: *"Chưa có mạng để tải giọng đọc lần đầu"*, *"Bộ nhớ máy hơi đầy"*, *"Không tạo được âm thanh"*) + nút **[ Thử lại ]** + nút **[ Đọc chữ không cần tiếng ]** | Không bao giờ im lặng hoặc đứng hình |

### 4.4 Đồng bộ giọng đọc với Animation khối Rubik 3D (`src/App.tsx` + `src/cube3d/CubeSceneController.ts`)
Hiện tại ở chế độ Học (`route === 'learn'`), `src/App.tsx` chạy Play/Pause bằng `setTimeout(..., 700)` cố định và `CubeSceneController.applyMove()` xoay 1 bước trong `380ms / speed`. Khi bật giọng đọc trong chế độ demo công thức:
1. **Khi giọng đọc TẮT hoặc Mute:** Giữ nguyên nhịp cũ (`700ms` / `380ms`) — **0% thay đổi hành vi hiện tại**.
2. **Khi giọng đọc BẬT (VI hoặc EN) ở chế độ Play demo:**
   - Với mỗi bước `moveIndex` (`token` như `R`, `U'`, `R2`):
     1. Lấy audio từ cache L1/L2 (hoặc tổng hợp xong mới bắt đầu bước, không để khối xoay trước khi tiếng kịp ra).
     2. Highlight chip ký hiệu tương ứng trên `AlgorithmScrambleBar`.
     3. Phát âm thanh lệnh xoay **song song** với `controller.applyMove(token)` (lệch trễ nhỏ ~80–120 ms để tai bé kịp nghe tên mặt trước khi khối xoay xong).
     4. Chờ **`Promise.all([animationPromise, speechPromise])`** + khoảng nghỉ nhỏ (`250ms / speed`) rồi mới tăng `moveIndex`.
     5. Nhờ đó, kể cả ở tốc độ `1.5x`/`2x` hay câu đọc dài hơn `380ms`, **khối 3D không bao giờ chạy nhanh hơn giọng đọc**, và giọng đọc không bị chồng chéo giữa 2 bước liên tiếp.
3. **Hủy đồng bộ an toàn (Cancellation):**
   - Mọi thao tác `Reset`, `Tráo khối`, `Tua bước (seekLearnMove)`, `Đổi bài`, `Đổi bước`, `Bấm Tạm dừng`, `Chuyển tab` đều đồng thời tăng `jobRef.current` (của 3D) **và** `speechJobIdRef.current` (của TTS), gọi `audioPlayer.stop()` ngay lập tức.
   - Bấm từng bước thủ công (**Bước tiếp / Lùi bước** hoặc bấm nút xoay mặt `U/U'/R/R'...`): nếu bật chế độ đọc lệnh xoay, chỉ đọc đúng bước mới nhất (ngắt ngay tiếng của bước trước đó để không dồn hàng đợi khi trẻ bấm nhanh).

---

## 5. Kế hoạch kiểm chứng (Verification Plan — Không chỉ dựa vào console log)

### 5.1 Ma trận thiết bị kiểm thử thực tế
1. **PC Chrome** (Linux/Windows/macOS, Chrome mới nhất): cả trường hợp có WebGPU và ép tắt WebGPU (`--disable-unsafe-webgpu` / chọn backend WASM) để đo đường dự phòng.
2. **Android Chrome (máy tầm trung 4–6 GB RAM, Chrome ≥ 121):** ưu tiên kiểm tra RAM, nhiệt, tốc độ WASM/WebGPU thực tế.
3. **Android Chrome (máy hiện đại ≥ 8 GB RAM, Chrome ≥ 121):** kiểm tra trần chất lượng tốt nhất trên phần cứng hiện tại.

### 5.2 Kiểm chứng âm thanh THẬT (Bắt buộc — Cấm chỉ xem `console.log`)
Mọi ca test phát âm thanh phải qua **2 lớp xác minh**:
1. **Xác minh tín hiệu số tự động (Audio Signal Assertion):**
   - Gắn `AnalyserNode` / đọc trực tiếp `Float32Array` PCM trả về từ worker để kiểm tra:
     - **RMS > 0.005** (chặn lỗi buffer toàn số 0 / im lặng).
     - **Không chứa `NaN` / `Infinity`**, đỉnh tín hiệu `|peak| <= 1.0` (chặn lỗi méo/vỡ tiếng).
     - **Độ dài hợp lệ** (VD: 1 lệnh xoay `0.3s – 2.5s`; 1 câu hướng dẫn `1.0s – 15.0s`).
     - **Năng lượng phổ không phẳng / không phải nhiễu trắng** (zero-crossing rate & band energy trong dải giọng nói 100 Hz – 4 kHz → phát hiện lỗi rè/nhiễu tĩnh khi INT8 sai trên CPU không có VNNI!).
   - Trên Playwright (PC Chrome): chạy với audio output giả lập/ghi nhận Web Audio buffer qua hook kiểm thử, xác nhận trạng thái `AudioContext.state === 'running'` và `ended` event khớp đúng thời lượng PCM.
2. **Nghe thẩm định bằng tai người thật (Human Ear Checklist — ghi âm đối chiếu):**
   - Nghe trực tiếp trên loa PC và loa điện thoại Android (không đeo tai nghe giả lập):
     - Giọng nữ tiếng Việt tự nhiên, đúng dấu thanh (sắc, huyền, hỏi, ngã, nặng), không rè/robot.
     - Toàn bộ 18 ký hiệu cơ bản (`U, U', U2, D, D', D2, L, L', L2, R, R', R2, F, F', F2, B, B', B2`) phát âm **phân biệt rõ ràng** giữa thuận / ngược (`'`) / nửa vòng (`2`).
     - Nút **EN** phát câu tiếng Anh dễ nghe, rõ từ, đúng thuật ngữ (`clockwise`, `counter-clockwise`, `U prime`, `R two`, `white cross`).

### 5.3 Danh sách kịch bản kiểm thử bắt buộc

| # | Kịch bản | Môi trường | Cách kiểm chứng | Tiêu chí đạt (Pass) |
|---|---|---|---|---|
| V1 | **Lần đầu tải model + hủy & tải tiếp** | PC + Android | Xóa dữ liệu site → bấm Nghe → đồng ý tải → ngắt Wi-Fi ở 40% → bật lại → bấm Thử lại | Hiện tiến trình %/MB chính xác, báo lỗi rõ khi mất mạng, resume không hỏng file, SHA-256 khớp 100%. |
| V2 | **Offline hoàn toàn (Airplane Mode) + Cold Start** | Android thật + PC (tắt server) | Sau khi tải xong: bật Chế độ máy bay trên Android, đóng hẳn tab Chrome, mở lại URL app | Trang mở được offline (SW hoạt động), nạp model từ OPFS không cần mạng, tổng hợp & phát tiếng thành công. *(Nếu vẫn dùng self-signed cert chưa cài CA → ca này sẽ FAIL và được ghi rõ là blocker HTTPS).* |
| V3 | **Đo hiệu năng: Cold Load & Latency** | PC + Android | Đo đồng hồ thật cho: (a) thời gian khởi tạo ONNX từ OPFS, (b) TTFA câu mới ~80 ký tự, (c) độ trễ phát lại câu đã cache L2 | PC: init ≤ 8s, TTFA ≤ 2s, cached ≤ 50ms. Android: init ≤ 15s, TTFA ≤ 3.5s, cached ≤ 80ms. |
| V4 | **Phát âm ký hiệu Rubik** | PC + Android | Chạy bài `basic-1-notation` (`R R' U U' F F' L L' D D' B B' R2`) bằng cả VI và EN + nghe bằng tai | 100% bước phân biệt rõ thuận/ngược/2 lần, không nuốt dấu `'`, không đọc sai số `2`. |
| V5 | **Nút EN & ngắt giữa chừng** | PC + Android | Bấm Nghe (VI) → sau 1 giây bấm `[ EN ]` → sau 1 giây bấm `[ ⏸ ]` → `[ ▶ ]` | Ngắt VI tức thì (<100ms), không có 2 giọng nói đè nhau, UI vẫn giữ tiếng Việt, phát đúng nội dung EN. |
| V6 | **Autoplay bị chặn & Mute** | PC + Android | Tải lại trang mới, thử phát khi chưa chạm màn hình; sau đó bấm Nghe rồi bấm Mute giữa câu | Không crash/unhandled rejection; nút Mute im tiếng ngay lập tức trong khi khối 3D vẫn xoay bình thường. |
| V7 | **Đồng bộ animation 3D** | PC + Android | Bật giọng đọc + bấm Play trên công thức `R U R' U'` ở tốc độ `0.5x`, `1x`, `2x` và bật `reduced_motion` | Khối 3D đợi khớp từng câu lệnh, chip highlight khớp mặt đang xoay, 3D và `CubeEngine` giữ `synced = true`. |
| V8 | **Kiểm thử bền bỉ RAM & Nhiệt (Soak test)** | Android Chrome thật | Chạy 25–30 lượt tổng hợp liên tiếp (VI + EN) trong khi xoay khối 3D bằng cảm ứng; theo dõi `adb shell dumpsys meminfo com.android.chrome` | 0 lần crash tab/OOM, RAM ổn định sau khi xả session lúc ẩn tab, ứng dụng vẫn phản hồi mượt. |
| V9 | **Lỗi tổng hợp & Không im lặng** | PC + Android | Giả lập hỏng 1 shard OPFS / hết quota / worker timeout | Hiện thông báo tiếng Việt thân thiện + nút Thử lại / Xóa cache, không có trạng thái treo im lặng. |
| V10 | **Cổng chất lượng repo hiện tại** | PC CI | `npm run verify` (`typecheck`, `lint`, `test:unit`, `test:integration`, `check:storage`, `build`, `test:e2e`, `verify:p1p2`) + `@axe-core/playwright` | EXIT 0, 0 lỗi `color-contrast`, `localStorage`/`sessionStorage` vẫn bằng 0. |

---

## 6. Rủi ro, Gate 0 Spike và Cây quyết định (Decision Tree)

### 6.1 Bảng rủi ro chính

| # | Rủi ro | Mức độ | Khả năng | Tác động | Giảm thiểu / Cổng kiểm soát |
|---|---|---|---|---|---|
| R1 | **Không có VieNeu browser SDK chính chủ** — phải tự ghép `onnxruntime-web` + `sea-g2p` WASM | **Cao** | **Chắc chắn** | Khó debug, phụ thuộc port cộng đồng có thể lỗi phiên bản | Chạy **Gate 0 Spike (1–2 ngày)** độc lập trước khi chạm vào app; tự lưu bản build ONNX + `sea-g2p` WASM nội bộ có SHA-256. |
| R2 | **Android Chrome OOM hoặc quá chậm (TTFA > 4–5s / RTF > 1.5)** | **Cao** | **Trung bình–Cao** | Trẻ bấm Nghe chờ lâu hoặc văng tab Chrome trên điện thoại tầm trung | Đo thật trên máy Android 4–6 GB RAM ngay ở Gate 0; dùng INT8 + bỏ cloning encoder + xả session khi rảnh + L2 cache. |
| R3 | **Chứng chỉ HTTPS tự ký chặn Service Worker** | **Cao** | **Chắc chắn** (với cấu hình hiện tại) | Không mở lại được trang khi điện thoại offline (cold start fail) | Chốt sớm với Tuấn: cài `mkcert` Root CA trên thiết bị LAN hoặc deploy static trên HTTPS tin cậy. |
| R4 | **INT8 méo/rè tiếng trên CPU không có VNNI / ARM64** | **Trung bình–Cao** | **Trung bình** | Giọng nữ rè/khó nghe, buộc quay lại FP32 (~500 MB) quá nặng cho Android | Kiểm tra bằng tai + phân tích phổ trong Gate 0 trên đúng điện thoại Android mục tiêu. |
| R5 | **Xung đột quy định không dùng browser storage** | **Trung bình** | **Chắc chắn** | Vi phạm `DECISIONS.md` nếu không thống nhất rõ | Chỉ dùng OPFS + Cache API cho binary model/audio cache; giữ nguyên SQLite cho mọi state người dùng; xin Tuấn phê duyệt bằng văn bản trước khi code. |
| R6 | **Giọng tiếng Anh của VieNeu v3 Turbo chưa đủ chuẩn ngữ điệu** | **Thấp–Trung bình** | **Trung bình** | Nút EN nghe hơi nặng giọng Việt | Nghe duyệt 5 câu EN mẫu ngay ở Gate 0; nếu chưa đạt, cân nhắc model EN phụ nhẹ (~40 MB) hoặc phương án thay thế. |
| R7 | **Giấy phép sub-component chưa khớp (`sea-g2p` / repo cộng đồng)** | **Trung bình** | **Thấp–Trung bình** | Rủi ro pháp lý khi phát hành | Kiểm tra file LICENSE của từng thành phần gốc trước khi đóng gói; chỉ dùng weights Apache 2.0. |

### 6.2 Gate 0 — Spike kiểm chứng bắt buộc (Trước khi viết bất kỳ dòng code app nào)
Dành **1–2 ngày** tạo bản thử nghiệm tách biệt (không sửa Rubik Trainer) chạy VieNeu-TTS v3 Turbo INT8 trên `onnxruntime-web` với 1 giọng nữ (VD: *Trúc Ly* hoặc *Ngọc Linh*) để đo trên **PC Chrome + 1 máy Android Chrome thật**:
- **Ngưỡng ĐẠT (GO) để đi tiếp VieNeu client-side:**
  1. Tải & nạp từ OPFS thành công, hoạt động offline trong tab (và cold-start nếu đã có HTTPS tin cậy).
  2. Khởi tạo ONNX trên Android Chrome ≤ **15 giây**, TTFA câu ~60 ký tự ≤ **3.5 giây**.
  3. Không OOM / không crash tab sau **20 câu liên tiếp** trên Android Chrome (RAM tab đỉnh ≤ **700 MB**).
  4. Tuấn nghe trực tiếp mẫu VI (có ký hiệu `R U R' U' F2`) và mẫu EN đạt chất lượng ≥ **4/5**, không bị rè/méo INT8.

### 6.3 Cây quyết định (Decision Tree)

```text
[Bắt đầu: Yêu cầu VieNeu Client-side Offline trên PC Chrome + Android Chrome]
   │
   ├─► Bước 0: Chạy Gate 0 Spike (VieNeu v3 Turbo INT8 + MOSS decode + sea-g2p WASM)
   │      trên PC Chrome & Android Chrome thật
   │
   ├──► [Spike ĐẠT trên cả PC & Android?]
   │       │
   │       ├─ CÓ ──► Chọn Kiến trúc phân phối model:
   │       │           ├─ Dùng LAN nội bộ + cài được mkcert CA?
   │       │           │    └─► Option 3: Host model trên LAN server + tải lần đầu vào OPFS + SW offline
   │       │           ├─ Deploy HTTPS công cộng (Cloudflare/GH Pages)?
   │       │           │    └─► Option 1: CDN HTTPS công cộng + tải lần đầu vào OPFS + SW offline
   │       │           └─ Không nên chọn Option 2 (bundle cứng trong dist/) vì làm phình build 200+ MB
   │       │
   │       └─ KHÔNG (OOM / TTFA > 4s / INT8 méo tiếng trên Android / sea-g2p WASM vướng blocker)
   │               │
   │               ├─► Hỏi Tuấn ưu tiên nào quan trọng hơn?
   │               │     ├─ Ưu tiên 1: BẮT BUỘC tạo audio động trên thiết bị (Client-side TTS)
   │               │     │    └─► Đổi sang TTS nhẹ thuần WASM: Piper VITS (`vi_VN-vais1000-medium` ~63 MB)
   │               │     │        + model EN Piper/Kokoro (~40 MB), chấp nhận giọng kém tự nhiên hơn VieNeu
   │               │     │
   │               │     ├─ Ưu tiên 2: BẮT BUỘC đúng giọng nữ VieNeu chất lượng cao + offline Android mượt
   │               │     │    └─► Chuyển sang gói Audio tĩnh tạo sẵn bằng VieNeu (Pre-rendered Opus ~15–30 MB)
   │               │     │        cho 16 bài học + 38 thuật ngữ + 18 move (0 ms độ trễ, 0% OOM, đổi lại không đọc văn bản tự do)
   │               │     │
   │               │     └─ Ưu tiên 3: Hybrid theo thiết bị
   │               │          └─► PC Chrome chạy VieNeu client-side; Android yếu dùng gói audio tĩnh VieNeu
   │               │              hoặc Piper WASM nhẹ
```

---

## 7. Các câu hỏi cần chốt với Tuấn trước khi triển khai

1. **Tải lần đầu & HTTPS cho Offline Cold Start trên Android:**
   - Tuấn xác nhận chấp nhận **tải model 1 lần duy nhất (~160–210 MB)** qua Wi-Fi/LAN khi bật giọng đọc lần đầu?
   - Để Android Chrome mở lại được app khi **tắt mạng hoàn toàn (cold start)**, Service Worker cần chứng chỉ HTTPS tin cậy (chứng chỉ self-signed hiện tại bị Chrome chặn SW). Tuấn muốn: **(a)** cài `mkcert` Root CA trên PC + Android LAN, **(b)** host phần web app lên HTTPS công cộng tin cậy, hay **(c)** tạm giữ self-signed LAN (chấp nhận offline chỉ hoạt động khi tab đang mở sẵn)?
2. **Ngoại lệ chính sách lưu trữ trình duyệt:**
   - Tuấn có đồng ý cho phép dùng **OPFS + Cache API** riêng cho file model AI và cache âm thanh TTS (trong khi vẫn giữ 100% cài đặt & kết quả giải Rubik ở SQLite và giữ nguyên `check:storage` cấm `localStorage`/`sessionStorage`/`cookie`/`indexedDB`)?
3. **Phương án dự phòng nếu Gate 0 Spike không đạt trên Android Chrome:**
   - Nếu VieNeu v3 Turbo trên Android Chrome bị OOM hoặc chậm > 4 giây/câu, Tuấn ưu tiên hướng nào: **(A)** Đổi sang Piper VITS WASM nhẹ (~63 MB VI + ~40 MB EN), **(B)** Dùng gói audio tĩnh tạo sẵn bằng giọng nữ VieNeu (~20 MB Opus, instant & siêu mượt trên mọi máy Android), hay **(C)** Hybrid (PC chạy VieNeu live, Android dùng gói audio VieNeu tạo sẵn)?
4. **Giọng nữ & phong cách đọc ký hiệu Rubik:**
   - Tuấn thích giọng nữ vùng miền nào làm mặc định (**Bắc** như *Ngọc Linh / Trúc Ly / Đoan Trang* hay **Nam** như *Thục Đoan*)?
   - Khi đồng bộ từng bước xoay 3D, Tuấn muốn giọng đọc ưu tiên **tên ký hiệu** (*"Rờ thuận / Rờ ngược / Rờ hai lần"*) hay **mô tả hướng tiếng Việt cho trẻ nhỏ** (*"Phải thuận / Phải ngược / Phải nửa vòng"*)?
5. **Phạm vi nội dung song ngữ EN cho đợt 1:**
   - Dịch và thêm trường tiếng Anh (`en`) cho toàn bộ **16 bài học + 28 thuật toán + 38 thuật ngữ** ngay từ đầu, hay làm trước **7 bài Cơ bản + ký hiệu xoay + bộ thuật toán cơ bản**?

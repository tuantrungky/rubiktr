# B — Rubik Trainer lên Vercel + Firebase Firestore

> **Trạng thái: PLAN ONLY.** Chưa code B. Tuan duyệt từng phase trước khi làm tiếp.

**Goal:** Đưa Rubik Trainer chạy public trên Vercel, dữ liệu bền trên Firebase Firestore, bảo vệ bằng Vercel Password Protection (nếu plan có), giữ test xanh; reset dữ liệu hiện có (backup trước).

**Architecture:** Vite build `dist/` tĩnh trên Vercel; API `/api/*` là Vercel Functions Node dùng Firebase Admin + Firestore; client `src/api.ts` vẫn gọi `/api`; không dùng Firebase client SDK, không `node:sqlite` trên Vercel. SQLite giữ cho LAN/rollback; chọn backend bằng env, không migration.

**Tech Stack:** Vite/React 19/TS strict, Vercel Functions (Node), Firebase Admin/Firestore, Vitest/Playwright, Firebase Emulator.

---

## 0. Trạng thái hiện tại

- Repo: `/home/tpine/Documents/13-12-2026/rubik-trainer`; **không git**. `npm run verify` đã xanh: 56 PASS/0 FAIL; unit 45/45; integration 7/7; e2e 6/6.
- Server review đang chạy: `https://10.170.112.115:8443` (bind `0.0.0.0`; cert SAN có LAN IP). Log: `.hermes/logs/rubik-review.log`. Backup trước khi restart: `.hermes/backups/rubik-20261214-182507`.
- `server/db.ts` SQLite 470 lines; `server/routes.ts` 425; `server/index.ts` 168; `src/api.ts` 258; integration `tests/integration/api.test.ts` 149.
- Chưa có `vercel.json`, Firebase project/config, `vercel` CLI/login. Chưa có env Firebase.
- DB hiện 4KB + seed; có thể reset. Không có dữ liệu thật để giữ.

## 1. Ràng buộc & quyết định

- Tuan chọn **B**: Firebase (Firestore) + Vercel + Vercel Password Protection nếu plan có; DB reset được.
- Giả định **Firebase Firestore**, không phải Realtime Database. Nếu là Realtime DB thì dừng lại chốt schema.
- App public, nhưng không để mở: Password Protection. Nếu plan không có → dùng đăng nhập app; **không** deploy public không bảo vệ.
- Client không gọi Firebase trực tiếp; chỉ gọi `/api`; API dùng Firebase Admin SDK.
- Không migration/schema; không feature/copy ngoài cần; không thêm `localStorage`/`sessionStorage`/`IndexedDB`; dữ liệu bền qua Firestore server-side.
- Reset dữ liệu; backup `app.db*` trước; seed default profile; không port dữ liệu cũ.
- Giữ gate SQLite hiện tại xanh; thêm gate Firestore, không thay bằng giả định.
- Vercel Function Node, không Edge; không dùng `node:sqlite`.
- Không git → deploy bằng Vercel CLI/directory; backup tay; không commit/rollback giả.

## 2. Kiến trúc đề xuất

- Vercel: static `dist/` + Functions `api/**`. Một catch-all `api/[...path].ts` (hoặc route tường minh nếu catch-all lỗi method/body/path) nhận request, tạo Firebase Admin/Firestore, gọi lại `createApiHandler(store)`.
- `server/index.ts` giữ cho LAN HTTPS/SQLite; `api/` dùng Firestore. Nếu muốn một entrypoint, tạo `createStore()` chọn backend theo env; Vercel luôn Firestore, LAN có thể SQLite.
- Tạo `ApiStore` interface trong `server/routes.ts` (hoặc `server/store.ts`) gồm các method hiện có của `Store`, tất cả `Promise`. `SqliteStore` vẫn là `Store`; `FirestoreStore` implements `ApiStore`. `createApiHandler(store: ApiStore)` và `dispatch` `await` mọi call; không đổi response/validation/UI.
- `FirestoreStore`:
  - `profiles/{default}` — name, emoji, createdAt.
  - `solves/{docId}` — profileId, timeMs, status, scramble, algorithm, clientId?, createdAt; index `(profileId, createdAt desc)`.
  - `progress/{profileId}_{lessonId}` — stepIndex, completed, updatedAt; transaction/read-modify-write để `MAX`.
  - `app_state/{key}` — value JSON; `getAllState` đọc các key đã biết.
  - Idempotency: `clientId` là doc ID khi có; khi không có, sinh clientId/server ID; test concurrent duplicate. Firestore không unique constraint; phải chặn trùng bằng doc ID/transaction.
- **Quyết định ID (làm trước):** hiện `Solve.id` là `number`. Options:
  1. Giữ `number`: Firestore counter transaction tăng ID; thêm write `solves` + counter; phức tạp hơn.
  2. Đổi sang string doc ID: sửa `src/api.ts`, `App.tsx`, types/tests; ít schema nhưng nhiều chỗ.
  Chọn một, không giả định; nếu đổi type, cập nhật toàn bộ call site và test.
- Stats: `GET /api/stats` hiện lấy toàn bộ solves và `computeStats`; Firestore query all (app nhỏ). Nếu sắp xếp/limit cần index; không thêm tính năng.
- Security: service account chỉ trong env Vercel; không commit JSON; `firestore.rules` deny client writes (hoặc allow nếu cần); client không có Firebase config/API key; CORS same-origin; Password Protection ở deployment. Test direct `/api` URL nếu có thể; nếu bị bypass, cần defense-in-depth.

## 3. Checklist làm B (từng phase, dừng sau mỗi phase)

### Phase 0 — Gate & quyết định
- [ ] Xác nhận Firebase project, Firestore, plan/quota; tạo service account (hoặc dùng service account có sẵn).
- [ ] Xác nhận Vercel plan + Password Protection; nếu không có chốt app login.
- [ ] Chốt Firestore vs Realtime (mặc định Firestore).
- [ ] Chốt ID strategy (number/string) và data reset scope.
- [ ] Backup `server/data/app.db*`; freeze code hiện tại; ghi lại e2e 6/6.
- [ ] Dừng server review hoặc tách cổng để test Firestore; không dùng chung DB review.

### Phase 1 — Schema & test mẫu
- [ ] Viết schema Firestore + mapping SQLite→Firestore (fields, timestamps, id, status, progress, state).
- [ ] Tạo `firestore.rules` deny client; `firestore.indexes.json` nếu cần; `.env.example` (không secret).
- [ ] Thêm `firebase-admin` (runtime) và Firebase CLI/emulator (dev) nếu chưa có.
- [ ] Viết test fail-first: mapping profile/solve/progress/state, idempotent duplicate, PATCH/DELETE, stats; chạy với emulator/fake, thấy FAIL.
- [ ] Chốt ID strategy bằng test nhỏ (numeric counter hoặc string doc ID).

### Phase 2 — Adapter Firestore
- [ ] Tạo `server/firestore-store.ts` implements `ApiStore`; mở Firestore, seed default; map doc→type; handle errors/404.
- [ ] Implement `listSolves`, `allSolvesAsc`, `addSolve` (idempotent), `updateSolveStatus`, `deleteSolve`, progress MAX, get/set state, `schemaVersion`, `close`.
- [ ] Sửa `server/routes.ts`: type `ApiStore`, `await` mọi store call; giữ nguyên logic/validation.
- [ ] Sửa `server/index.ts`/`api` chọn backend; log rõ SQLite/Firestore; không để `node:sqlite` chạy trên Vercel.
- [ ] Chạy unit/integration SQLite hiện tại; chạy integration Firestore emulator; sửa until xanh.

### Phase 3 — Vercel Functions & config
- [ ] Tạo `api/[...path].ts` (hoặc routes tường minh) dùng Firebase Admin + `FirestoreStore` + `createApiHandler`; init app một lần per instance.
- [ ] Tạo `vercel.json` nếu cần (build `dist`, functions, rewrites/routing); chạy `vercel build`/preview; kiểm tra `/api/health`, POST/PATCH/DELETE, method/body/path.
- [ ] Đặt env Vercel: `FIREBASE_SERVICE_ACCOUNT` (JSON/fields), project ID; không secret trong chat/code; kiểm tra env không lộ.
- [ ] Deploy rules/indexes; test emulator; kiểm tra `firestore.rules` deny client.
- [ ] Kiểm tra build không còn `node:sqlite`; bundle/function không chứa service account.

### Phase 4 — Gate & test
- [ ] Thêm `test:firestore`/một bước vào `verify.sh` (Firestore emulator hoặc fake), giữ gate SQLite hiện tại.
- [ ] Chạy: typecheck, lint, unit, integration (SQLite + Firestore), `check:storage`, build, e2e, `verify:p1p2`, firestore gate.
- [ ] API test: health, profile, duplicate save, PATCH/DELETE, history, stats, progress, state; concurrent duplicate; 404/400; time/penalty.
- [ ] E2E: home, cube/WebGL, scramble, timer save, settings reload, no storage, mobile 375/1280; console error = 0.
- [ ] Test Vercel preview/function: health, save/patch/delete, mobile; Password Protection gate (nếu plan có); không test qua chính bảo vệ làm hỏng e2e.
- [ ] Kiểm tra dữ liệu reset/seed; count/profile/progress/state đúng; không dữ liệu cũ.

### Phase 5 — Deploy & review
- [ ] Link Vercel project, deploy preview; thêm env; bật Password Protection; kiểm tra public URL/redirect.
- [ ] Deploy production; smoke: home, practice, timer save, history, stats, mobile; log lỗi.
- [ ] Backup/rollback: Vercel deployment trước; Firestore export; nếu lỗi, rollback deployment và/hoặc reset/seed; không xoá backup.
- [ ] Cập nhật `DECISIONS.md`/`HUONG-DAN`/README nếu cần; báo Tuan URL, env, bảo vệ, dữ liệu, cách rollback.
- [ ] Dừng B sau deploy review; không tự thêm feature.

## 4. Files likely to change

- Create: `server/firestore-store.ts`, `api/[...path].ts`, `firestore.rules`, `firestore.indexes.json`, `.env.example`, `vercel.json` (nếu cần), test Firestore.
- Modify: `server/routes.ts` (`ApiStore`, await), `server/index.ts` (backend select/log), `tests/integration/api.test.ts` hoặc thêm test Firestore, `verify.sh`/script gate, `package.json` deps/scripts.
- Optional: `DECISIONS.md`, `HUONG-DAN-SU-DUNG.md`, `README.md`.
- Không sửa `src/App.tsx`/UI trừ khi ID type đổi buộc phải sửa; không feature.

## 5. Tests / validation

- Gate hiện tại: `npm run verify` (typecheck, lint, unit, integration, check:storage, build, e2e, verify:p1p2) → 56 PASS/0 FAIL; e2e 6/6.
- Firestore gate: emulator + integration/e2e subset; duplicate concurrent; PATCH/DELETE 404; stats; progress MAX; state; mobile; no `node:sqlite`.
- Vercel: `vercel build`/preview; API smoke; Password Protection; production smoke; rollback.
- Acceptance: public URL protected; API CRUD đúng; data seed; test xanh; không secret/client Firebase; rollback đã biết.

## 6. Risks / open questions

- Firestore là NoSQL; `id` number/string và idempotent concurrency phải chốt; không giả định.
- Async refactor mọi store call; một call quên `await` là bug; test integration.
- Vercel Function timeout/cold start; API nhỏ, nhưng test latency.
- Password Protection có thể không áp cho direct function URL; kiểm tra/thêm defense.
- Firebase plan/quota; Firestore writing cost; app nhỏ.
- Vercel deploy không git; cần CLI/directory và backup; rollback bằng deployment.
- Data reset; backup; không giữ dữ liệu cũ.
- Không có `vercel` CLI/login; cần Tuan/credential; không đoán.

## 7. Stop point

Chỉ tạo plan/checklist này; **không code B**. Sau khi Tuan duyệt phase 0, làm từng phase và báo trước khi deploy/public.

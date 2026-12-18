# Learn Page UI/UX Redesign Plan

## Current Issues
1. Buttons scattered across screen — must scroll down to see cube, then up to click
2. Large buttons obstruct the rubik cube view
3. No color coding or intuitive labels for kids
4. Step notation (U U' F F') not displayed in context
5. No mobile/responsive consideration
6. No user customization of button positions

## Redesign Goals
1. **Group buttons by function** into collapsible side panels
2. **Keep cube always visible** — no obstruction
3. **Add step notation display** inside/near cube frame showing current algorithm (U U' F F')
4. **Color-code by function**: navigation=blue, action=green, settings=orange
5. **Mobile-first**: bottom tab bar for tiny screens (375×812)
6. **User customization**: toggle visibility, drag position, save preferences to SQLite `/api/state`
7. **Lightweight icons** — use existing SVGs or simple CSS-generated icons

## Layout Structure

### Desktop (1280×900+)
```
┌────────────────────────────────────────────────────┐
│ header: nav + sound + theme                          │
├────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌────────────────────────┐      │
│  │  LEFT PANEL │  │     CUBE VIEWPORT      │      │
│  │             │  │  + step notation bar   │      │
│  │  (collapsed │  │                        │      │
│  │   by default)│  │                        │      │
│  └─────────────┘  └────────────────────────┘      │
│  ┌─────────────┐  ┌────────────────────────┐      │
│  │  RIGHT PANEL│  │                        │      │
│  │ (expanded)  │  │  step controls +       │      │
│  │             │  │  face labels + speed   │      │
│  └─────────────┘  └────────────────────────┘      │
│  ┌──────────────────────────────────────────────┤
│  │          BOTTOM: progress + lesson nav       │
└────────────────────────────────────────────────────┘
```

### Mobile (375×812)
```
│ header: tab bar [Home|Learn|Freeplay|Timer|History] │
│                                                                 │
│  ┌───────────────────────────────────────────────┐ │
│  │                 CUBE                          │ │
│  │  + step notation at top                       │ │
│  │                                                                 │ │
│  │  [Lesson cards grid]                          │ │
│  │                                                                 │ │
│  │  [Bottom: prev step│next step]              │ │
│  └───────────────────────────────────────────────┘ │
```

## Panel Details

### Left Panel (Navigation + Actions) — collapsed by default
- **Prev step** button (←) — blue background
- **Play/Pause** button — green background when playing
- **Reset lesson** button — green background
- **Random scramble** — green background with 🎲
- **Step indicator** — shows current step number out of total

### Right Panel (Settings + Controls) — expanded
- **Face labels toggle** — "Hiện nhãn mặt U D L R F B" — orange toggle
- **Speed picker** — orange setting
- **Step forward** button (→) — blue background
- **Step notation display** — small bar showing current algorithm: `U U' F F'` etc.

### Step Notation Bar (above cube or in header)
- Shows current step's algorithm notation
- Format: `R U R' U'` or `algo-sune: R U R' U R U2 R'`
- Click to copy, or click to replay

### Bottom Tab Bar (mobile only)
- [Prev] [Step #/Total] [Next]
- Large touch targets

## Technical Implementation

### Files to Modify
1. `src/App.tsx` — restructure learn-workspace layout, add side panels
2. `src/components/Stepper.tsx` or create `StepNotationBar.tsx` — new component for step notation
3. `src/components/LessonQuiz.tsx` — may need adjustments
4. `server/db.ts` / `server/routes.ts` — add user preference endpoints for button layout
5. `src/components/ControlBar.tsx` — adapt existing control bar for new layout

### New Components to Create
1. `src/components/StepNotationBar.tsx` — displays current step algorithm
2. `src/components/LearnSidePanels.tsx` — left + right panel layout
3. `src/components/ButtonCustomizationModal.tsx` — modal for toggling/hiding buttons

### State Management
- Store button visibility/position preferences in SQLite via `/api/state`
- Preferences persist across sessions
- Default: left panel collapsed, right panel expanded, all buttons visible

### CSS Changes
- Add `.side-panel` class for collapsible panels
- Add `.step-notation` class for notation display
- Color variables: `--nav-blue`, `--action-green`, `--setting-orange`
- Media queries for mobile breakpoint at 768px

## Acceptance Criteria
- [ ] Cube always visible — no button obscures the rubik 3D view
- [ ] Step notation displays current algorithm (e.g., "U U' F F'")
- [ ] Left panel: prev/play/reset/random/step indicator (collapsible)
- [ ] Right panel: face labels/toggle + speed setting
- [ ] Color-coding: navigation=blue, action=green, settings=orange
- [ ] Mobile: bottom tab bar works at 375×812
- [ ] User preferences persist (toggle remembers next session)
- [ ] No Axe accessibility violations
- [ ] `npm run verify` passes fully
- [ ] Build succeeds with only chunk size warning (not error)

## Risks & Mitigations
- **Risk**: Collapsing panels hide important buttons
  - **Mitigation**: Keep essential buttons (prev/next) always visible; secondary settings in collapsible panel
- **Risk**: Mobile layout too compact
  - **Mitigation**: Bottom tab bar for absolute essentials; expandable side panels on landscape
- **Risk**: Customization preferences get corrupted
  - **Mitigation**: JSON schema validation on save; fallback to defaults on parse error

## Next Steps (Delegate to saq)
1. Create `StepNotationBar.tsx` component
2. Create `LearnSidePanels.tsx` component  
3. Create `ButtonCustomizationModal.tsx` component
4. Restructure `src/App.tsx` learn-workspace layout
5. Add preference storage in `/api/state`
6. Update CSS with new layout and color variables
7. Test on desktop (1280×900) and mobile (375×812)
8. Run full verify gate

---

## 10. Refine 2026-12-18 (post-merge): backward animate, replay, control free/timer, bỏ quiz/axis/cubeHint, mobile

Sau khi gộp redesign, bản refine thứ hai xử lý các bug UX còn lại và dọn phần dư thừa ở màn Học. Đã được master-orc commit `188375f` (feat(learn): refine UI — animated backward seek, replay, step dropdown, remove quiz/axis/cube-hint, collapsible panel); saq chạy verify độc lập trên HEAD này.

### 10.1. Bug seek ngược: `seekLearnMove` animate, không jump

- **Trước:** bấm lui / chọn bước trước đó = jump tức thì tới chỉ số → khối "nháy" một cái, mất dấu vết các bước đã đi.
- **Sau:** `seekLearnMove(target, options?)` trong `App.tsx`:
  - Forward (target lớn hơn): animate các nước còn lại bằng `runMoves` (`onBeforeStep`/`onProgress` cập nhật `moveIndex` từng nước).
  - Backward: animate **ngược** — lấy `learnMoves.slice(target, moveIndex)`, đảo chiều + `invert()` từng token, chạy lần lượt theo thứ tự ngược.
  - Chỉ jump tức thì (`{ immediate: true }`) khi: đang busy, đang free cube, còn nửa vòng R2 chờ (`halfTurnPending`), hoặc target == chỉ số hiện tại.
  - `runMoves` nhận thêm callback `onBeforeStep` để đồng bộ `moveIndex`/progress trong lúc animate.
- Step dot / move chip cũng đi qua `seekLearnMove` nên cùng behavior animate.
- Bonus nhất quán: `stepBackwardOnce` ở Free Solve cũng animate 1 nước ngược (thay vì pop tức thì).

### 10.2. Play → Replay ở cuối công thức

- `handleTogglePlayPause`: nếu `moveIndex >= learnMoves.length` (đã hết công thức) → seek về bước 1 (immediate, không animate lại toàn bộ) rồi play lại từ đầu.
- Nhãn nút: **"Chơi lại"** (icon reset) khi không chạy và đã ở cuối — cả Learn rail (`LearnSidePanels`) lẫn `Stepper`; khi đang chạy là "Tạm dừng".

### 10.3. Control Bar cho Free Solve / Timer + mobile

- `FreeSolvePage` giờ có `ControlBar` (speed 0,5×–2×, Ngẫu nhiên, Đặt lại) thay cho hàng quick-actions cũ; prop mới `resetLabel` cho phép đổi nhãn (paint mode dùng "Xoá").
- Timer và Home vốn đã có `ControlBar` + FacePad — giữ nguyên.
- Mobile (≤640px): `.control-bar` chuyển cột, speed một hàng, Ngẫu nhiên+Đặt lại một hàng full-width, nút min-height 44px — **không bao giờ ẩn button** (bỏ cơ chế ẩn theo breakpoint cũ).
- Learn mobile: **Đặt lại / Ngẫu nhiên luôn hiện** trong `.learn-mobile-quick-actions` (grid 2 cột, ≥44px), không còn nằm trong "Thêm nút & cài đặt"; phần collapse chỉ còn bật/tắt nhãn mặt + speed.

### 10.4. Bỏ quiz / axis-demo / cubeHint ở màn Học

- `LessonQuiz` + `LessonQuizState`/`buildQuizFromStep` gỡ khỏi Learn (`App.tsx` không còn import/render). File `LessonQuiz.tsx` **giữ lại** vì `tests/unit/quiz.test.ts` vẫn test logic sinh quiz.
- `AxisDemoPanel.tsx` **đã xóa** cùng CSS (`.axis-demo*`) và type `AxisDemoState`/`getAxisDemoState` — không còn nơi nào dùng.
- `cubeHint` gỡ khỏi **Learn và Home** (follow-up cùng ngày trong `188375f`); chỉ **Timer** còn giữ hint cũ. Gate P1/P2 (`scripts/verify-p1p2.mjs`) được đổi từ "cube-hint hiện trên home" thành assert `cube-hint count === 0` ở 360/375/1280; `tests/e2e/app.spec.ts` cũng assert `.cube-hint` count 0 trên Trang chủ.
- Panel "Học công thức" bên phải: mobile (≤768px) gập được qua nút `.learn-panel-toggle` (`aria-expanded`, mặc định gập); desktop hiển thị bình thường.
- Trong lesson panel: cặp nút "Bước trước / Bước tiếp" thay bằng **dropdown bước** (`.lesson-step-select`, nhãn "Bước: N/M") trong learn rail; điều khiển chính vẫn là rail trái/phải + step dot + move chip.

### 10.5. Mobile overflow & khối 3D

- `.learn-workspace` (và khung tự do): `min-width: 0`, `max-width: 100%`, `overflow: hidden` — hết tràn ngang.
- `.cube-viewport`: `max-width: 100%` — khối 3D không giãn/lệ khi solved banner + solutions panel xuất hiện ở 360/375px.
- `.algo-media` (AlgorithmDemoMedia): `display: none` ở ≤768px — video minh họa chỉ hiện desktop.

### 10.6. Test

- `tests/e2e/learn-redesign.spec.ts` giờ có **9 test**:
  1. Learn desktop 1280x900 (cũ)
  2. Learn customization modal (cũ)
  3. Learn mobile 375x812 (cũ)
  4. Learn tablet 820x900 (cũ)
  5. Backward seek animates + restore state, Play→Replay cuối, cleanup & dropdown (agy)
  6. Learn mobile 375: panel collapsible, `.algo-media` hidden, Reset/Random ≥44px (agy)
  7. Freeplay mobile 360 & 375: ControlBar ≥44px, solved cube không tràn/giãn (agy)
  8. **Backward seek ANIMATES (no jump)** — saq: quan sát ≥3 trạng thái cube nối tiếp qua `data-cube-state` + Next bị khóa (busy) trong lúc animate → chứng minh không jump. Dùng speed 0,5× (760ms/nước) để bắt intermediate state; lesson basic-1 bước 2 có `R R'` triệt tiêu nên advance 3 nước (`R R' U`) trước khi seek ngược.
  9. **Learn mobile 360x800** — saq: Đặt lại/Ngẫu nhiên ≥44px, không tràn ngang, panel gập mặc định.
- Tổng e2e sau refine: **25 test** (app.spec 14 — trong đó assertion `.cube-hint` count 0 trên HOME thêm ở `188375f`; free-solve 2; learn-redesign 9). Gate `verify:p1p2` cũng đổi sang dropdown `#lesson-step-select` + chờ lâu hơn cho nút Lùi (animate) + assert home không còn cube-hint.
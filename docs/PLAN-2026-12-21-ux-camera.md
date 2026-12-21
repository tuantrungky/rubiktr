# Plan: In-Frame Cube Controls, Face Labels, Free-Color Fixes, Camera Scan & iPhone UX

**Date:** 2026-12-21
**Branch:** `client-side` (client-only, `localStorage` via `src/api.ts` only, no server/DB changes)
**Goal (1 sentence):** Add touch-friendly in-frame 3D controls (fullscreen, rotate-lock, zoom, reset, face labels), unify and fix the 2D free-color editor with undo/center-protection/live validation, and ship an on-device guided 6-face camera scanner with manual confirm and fallback — all tuned for iPhone Safari and keeping `npm run verify` green.

---

## Executive Summary (10 lines)

1. **In-frame 3D controls:** Add fullscreen (CSS viewport-full fallback for iPhone + progressive native Fullscreen API), camera rotate-lock, zoom `+`/`−`, and face-label toggle next to existing reset-view inside `CubeStage` (all ≥44×44px).
2. **Universal face labels:** Unlock existing 3D center labels (`U/D/L/R/F/B`) across Home, Learn, Timer, and Free Solve (currently restricted to `basic-1-notation`), plus subtle center-letter badges on 2D net/editor stickers.
3. **Free-color ("tô màu tự do") fixes:** Extract shared sticker/validation helpers, add Undo/Redo (making `Xoá trắng` undoable without breaking its instant-clear test), default-lock center stickers (with unlock toggle), add live center-scheme & per-face count feedback, and stop silent discard on mode switch/scramble.
4. **On-device camera scan:** Build a zero-dependency guided 6-face scanner (`getUserMedia` + offscreen `<canvas>` + CIE Lab trimmed-median sampling calibrated from the cube's 6 center stickers), with quality/glare warnings, uncertain-cell (`?`) confirmation in `CubeNet2D`, per-face retake, file-upload capture fallback, and `Tô màu 2D` fallback.
5. **iPhone/iOS polish:** Add `--safe-top`/`--safe-left`/`--safe-right` CSS variables, `100dvh`/`100svh` fullscreen handling, `playsInline` camera video, `touch-action: manipulation`, no hover-only controls, and a non-blocking Add-to-Home-Screen hint.
6. **Zero new dependencies:** Uses existing `three`, React 19, TypeScript, browser Canvas/MediaDevices APIs, and existing `src/api.ts` storage namespace (`rubik-trainer-state`).
7. **Legacy untouched:** Zero changes to `server/*.ts`, `tests/integration/`, or Vite `/api` proxy.
8. **Effort:** ~4–5 engineering days split into 5 small, independently verifiable phases (P1: ~0.5d, P2: ~0.5d, P3: ~1d, P4: ~1.5–2d, P5: ~0.5d).
9. **Risk:** Medium — main risks are camera color drift under harsh indoor lighting (mitigated by center-sticker Lab calibration + mandatory confirm screen + manual fallback) and compact-viewport HUD overlap on 375×640 / Learn 124–220px canvas (mitigated by horizontal pill layout + Playwright bounding-box assertions).
10. **Gate:** `npm run verify` stays green throughout; `tests/e2e/clear-paint.spec.ts`, `tests/e2e/mobile-cube-controls.spec.ts`, and `scripts/verify-p1p2.mjs` invariants remain preserved without weakening assertions.

---

## Baseline Facts & Assumptions

### Confirmed from codebase
- `src/cube3d/CubeSceneController.ts` uses `OrbitControls` (`minDistance=4.5`, `maxDistance=12`, `enablePan=false`, `DEFAULT_CAMERA_POS=[4.8, 4.0, 5.4]`, distance ≈ `8.26`) and already implements `setFaceLabels(boolean)` on the 6 center stickers using `CanvasTexture`.
- `src/App.tsx:201-203` forces `effectiveFaceLabels = false` outside `basic-1-notation`; `src/components/FreeSolvePage.tsx` (re-exported by `src/pages/FreeSolvePage.tsx`) does not pass `showFaceLabels` to `CubeViewport`.
- `scripts/verify-p1p2.mjs:165-171` tests checkbox label `'Hiện nhãn mặt U D L R F B'` and `rubik-trainer-state.show_face_labels` in `localStorage`.
- `scripts/check-no-browser-storage.mjs` forbids `localStorage` outside `src/api.ts` (prefix `rubik-trainer-`) and bans `sessionStorage`, `indexedDB`, `document.cookie` everywhere.
- `tests/e2e/mobile-cube-controls.spec.ts` asserts `stripTop >= canvasBottom - 1`, `stripTop - canvasBottom <= 16`, `stripBottom <= safeLimit + 1` on `375×640`/`390×664`/`430×710`, `|Δ| <= 1px` across all 4 tabs, all non-`.cube-net-sticker` buttons `>=44×44px`, and 0 horizontal overflow.
- `tests/e2e/clear-paint.spec.ts` asserts clicking `Xoá trắng` immediately sets `data-cube-state` to `'.'.repeat(54)` and has size `>=48×48px`, `touch-action: manipulation`, `user-select: none`.
- `src/styles/layout.css` defines `--safe-bottom`, but does NOT yet define `--safe-top`, `--safe-left`, `--safe-right`. `.learn-workspace .cube-viewport` can shrink to `124px–220px` tall on short mobile viewports.
- `index.html` already has `viewport-fit=cover`, `apple-touch-icon`, `manifest.webmanifest`, and `apple-mobile-web-app-capable="yes"`.
- `shared/cubeEngine.ts:71-96` defines exact face orientation:
  - `U`: row 0 = back (`z=-1`), col 0 = left (`x=-1`)
  - `F`: row 0 = top (`y=+1`), col 0 = left (`x=-1`)
  - `R`: row 0 = top (`y=+1`), col 0 = front (`z=+1`)
  - `D`: row 0 = front (`z=+1`), col 0 = left (`x=-1`)
  - `L`: row 0 = top (`y=+1`), col 0 = back (`z=-1`)
  - `B`: row 0 = top (`y=+1`), col 0 = right (`x=+1`)

### Explicit assumptions (opinionated defaults)
1. **Rotate-lock meaning:** In the 3D frame, "rotate-lock" locks the **camera orbit & pinch-zoom gestures** (`controls.enableRotate = false`, `controls.enableZoom = false`) so kids do not accidentally spin the viewing angle while tapping face-turn buttons or scrolling. Face-turn buttons (`FacePad`) and `+`/`−` zoom buttons continue to work.
2. **Persistence:**
   - `show_face_labels` (`boolean`): persisted via existing `src/api.ts` `putState('show_face_labels', ...)` key. Keep `basic-1-notation` defaulting to `true` until user toggles it (preserves `verify-p1p2.mjs`). Outside `basic-1-notation`, default to `false` until user toggles it, then follow the saved boolean across routes.
   - `rotateLocked`: **session-only (not persisted)** so a user never reopens the app confused why dragging doesn't move the cube.
   - `zoomDistance`: **session-only (not persisted)**; resets to `DEFAULT_CAMERA_POS` on reload or reset-view.
   - `isFullscreen`: **ephemeral** (never persisted; browsers forbid auto-fullscreen on load).
3. **Camera scan mode:** **Guided 6-face capture** (one face at a time in `F → R → B → L → U → D` order) with manual shutter default (optional auto-capture toggle later). Single-shot capture cannot see all 6 faces, so it is rejected.
4. **Scanner center colors:** Assume the user holds their cube with a fixed front face (`F`) and top face (`U`), then follows the on-screen flip arrows. Color clustering anchors on the 6 captured centers, so non-standard or slightly shifted lighting schemes still work cleanly via `deriveScheme`.
5. **No confirmation dialog on `Xoá trắng`:** Keep instant clear to honor `tests/e2e/clear-paint.spec.ts`, and protect users with an Undo stack + inline `"Hoàn tác"` button.

---

## Architecture & Data Flow

### 1. In-Frame Cube Controls & Fullscreen

```text
App.tsx (owns showFaceLabels, faceLabelsTouched, rotateLocked)
  ├─ CubeStage (props: rotateLocked, onToggleRotateLocked, showFaceLabels, onToggleFaceLabels, ...)
  │   ├─ useCubeFullscreen(stageRef) -> { isFullscreen, toggleFullscreen, exitFullscreen, usesNativeFullscreen }
  │   ├─ .cube-stage-viewport-wrap (position: relative; unchanged layout box when NOT fullscreen)
  │   │   ├─ CubeViewport (props: stateString, speed, reducedMotion, showFaceLabels, rotateLocked, controllerRef)
  │   │   ├─ Top-left HUD:  [U] Face labels toggle (44×44)
  │   │   ├─ Top-right HUD: [⤢] Fullscreen  [🔒] Rotate-lock  [↺] Reset view (44×44 each, horizontal row)
  │   │   └─ Bottom-right HUD: [−] Zoom out  [+] Zoom in (44×44 each, horizontal row)
  │   └─ FacePad mode="strip" (stays visible inside fullscreen!)
  └─ FreeSolvePage (receives same rotateLocked/showFaceLabels props from App.tsx)
```

**`CubeSceneController` API additions (minimal):**
- `zoomIn(factor = 0.85): void` — scales camera offset vector toward target, clamped to `controls.minDistance` (`4.5`), calls `controls.update()`.
- `zoomOut(factor = 1 / 0.85): void` — scales outward, clamped to `controls.maxDistance` (`12`), calls `controls.update()`.
- `getCameraDistance(): number` / `setCameraDistance(distance: number): void` — clamped `[4.5, 12]`.
- `setRotateLocked(locked: boolean): void` / `isRotateLocked(): boolean` — sets `controls.enableRotate = !locked` and `controls.enableZoom = !locked`. Button zoom still works while locked.
- **Double-tap reset view (pointer-based, safe on iOS):** Inside `CubeViewport`, listen on container `pointerdown`/`pointerup` for two single-finger taps within `280ms` and `<8px` movement (only when `!rotateLocked` and target is `canvas`) → calls `controller.resetView()`. Does not trigger on drags or button taps.

**Fullscreen state & fallback flow:**
- `useCubeFullscreen(containerRef)`:
  - Always toggles React `isFullscreen` state → adds `.is-fullscreen` class on `.cube-stage` (`position: fixed; inset: 0; width: 100vw; height: 100dvh; z-index: 100;` with `env(safe-area-inset-*)` padding) and sets `body.style.overflow = 'hidden'` while active.
  - On browsers supporting Element Fullscreen (`document.fullscreenEnabled && typeof el.requestFullscreen === 'function'`), additionally calls `el.requestFullscreen()` and listens to `fullscreenchange` to keep state synced. Any rejection (e.g., iOS Safari quirks, embedded webviews) is swallowed so CSS fullscreen keeps working identically.
  - Listens for `Escape` key to exit.
  - Restores focus to the fullscreen toggle button on exit.
  - Existing `ResizeObserver` in `CubeSceneController` resizes WebGL automatically with zero remount and zero state loss.
  - Landscape fullscreen reuses the side-by-side grid (cube on left, 2×6 `FacePad` on right).

**HUD collision guarantee on short viewports (e.g. Learn mobile 124–220px canvas):**
- Top-left (`[U]`), top-right (`[⤢][🔒][↺]`), and bottom-right (`[−][+]`) are **horizontal** rows of `44×44px` buttons anchored with `top: 4px` / `bottom: 4px` (`left: 4px` / `right: 4px`).
- Worst-case vertical footprint: `4 + 44` (top) + `4 + 44` (bottom) = `96px`, leaving clear space even on a `124px` canvas. Horizontal width at `360px` card (`~340px` viewport): top row `44 + 140 = 184px << 340px`.
- When `rotateLocked === true`, show a tiny non-interactive status badge inside top-center (`"Đã khóa góc"`) on viewports `>= 360px` wide (or tint the lock button amber with `aria-pressed="true"` on narrow/short frames so nothing overlaps the cube).
- Every HUD button calls `onPointerDown={(e) => e.stopPropagation()}` and sets `touch-action: manipulation`, `-webkit-user-select: none`.

**Z-index hierarchy (respects existing `layout.css` / `components.css`):**
- Sticky stage: `10`
- Bottom `.app-nav`: `60`
- Header settings popover: `70`
- `.cube-stage.is-fullscreen`: `100`
- Camera scanner modal: `110`
- `.leave-confirm-backdrop`: `120`

---

### 2. Face Symbols / Labels (`U/D/L/R/F/B`)

- **3D Cube:**
  - Keep existing `CanvasTexture` center badges in `CubeSceneController.ts` (dark `#111827` circle + crisp white bold letter — high contrast on all 6 WCA colors including yellow & white).
  - Add tiny subtle contrast ring (`rgba(255,255,255,0.85)`, 4px stroke) so the badge reads cleanly even against dark blue/green stickers in dark/neon themes.
  - Remove the `isNotationLesson`-only lock in `src/App.tsx`:
    - `effectiveFaceLabels = faceLabelsTouched ? showFaceLabels : isNotationLesson`
    - Pass `showFaceLabels={effectiveFaceLabels}` and `onToggleFaceLabels={handleFaceLabelsToggle}` to ALL 4 3D routes (`home`, `learn`, `timer`, `freeplay`) via `CubeStage`.
    - Keep the existing checkbox `'Hiện nhãn mặt U D L R F B'` inside `LearnSidePanels` wired to the exact same `handleFaceLabelsToggle` so `verify-p1p2.mjs` stays green.
- **2D Net & FaceletEditor:**
  - Keep `{face} · {FACE_LABELS[face]}` headers on `CubeNet2D` and `FaceletEditor`.
  - Add an optional/default-on subtle letter badge (`U`, `R`, `F`, `D`, `L`, `B`) inside each **center sticker** (`cell === 4`) using `data-face-label` / pseudo-element or `<span class="center-letter" aria-hidden="true">` with high-contrast pill behind it (matches 3D cube visually).
  - On `CubeNet2D` mobile tabs, append sticker completion badge in `paint` mode (e.g., `U · 9/9 ✓` or `F · 7/9` dot) and make the mini 4×3 preview faces clickable buttons to jump directly to that face.

---

### 3. Free-Color ("tô màu tự do") Audit & Fixes

#### Concrete bugs & edge cases found in current code
| # | File & Location | Bug / Edge Case | Impact |
|---|----------------|-----------------|--------|
| 1 | `src/components/FreeSolvePage.tsx:197-205` | `handlePaintChange` only updates `engineRef` and 3D controller when `!nextState.includes('.')`. Switching back to `Xoay mặt` (`switchToRotate`, lines 441-452) silently discards partial edits and restores old `engineRef`. | User loses hours/minutes of painted stickers with no warning. |
| 2 | `src/components/FreeSolvePage.tsx:171-189` | Clicking `Ngẫu nhiên` in `paint` mode immediately calls `setInputMode('rotate')` and overwrites painted state with no undo. | Accidental tap wipes manual cube entry. |
| 3 | `CubeNet2D.tsx` & `FaceletEditor.tsx` | **No Undo/Redo stack.** Clicking `Xoá trắng` or mis-tapping a sticker cannot be undone. | Frustrating on touchscreens for kids. |
| 4 | `CubeNet2D.tsx:151-154` & `FaceletEditor.tsx:143-146` | Painting a color when `counts[color] >= 9` is hard-blocked; user must switch to Eraser, erase, switch back, paint, repeat. `FaceletEditor` also lacks `Xoá trắng`. | Clunky swap/fix workflow. |
| 5 | `CubeNet2D.tsx` & `FaceletEditor.tsx` | **Center stickers (4, 13, 22, 31, 40, 49) are unlocked by default** and easily overwritten by accidental taps. No live center-scheme check while painting — only fires on submit. | Confusing late error messages; impossible states easy to create by mistake. |
| 6 | `src/solver/solve.ts:96-114` | `validateSchemeColors` checks opposite pairs aren't identical and 6 colors are unique, NOT chirality/handedness. Swapped adjacent centers trigger cryptic corner/edge errors. | Hard for kids to diagnose center mismatch. |
| 7 | `CubeNet2D.tsx` mobile (`<=640px`) | Mini 4×3 preview faces are non-interactive; tabs don't show `x/9` completion; palette scrolls out of view above the preview. | Extra scrolling & poor progress awareness on iPhone. |
| 8 | `CubeNet2D.tsx` & `FaceletEditor.tsx` | Duplicated `parseStickers`, `encodeStickers`, `PALETTE_ORDER`, `COLOR_NAMES`, `CENTER_INDEX`, paint logic. | Fixes drift between the two editors. |
| 9 | `FreeSolvePage.tsx:197-205` | When painting the 54th sticker, `new CubeEngine(nextState)` runs even when 3D isn't visible or centers are invalid. | Minor unnecessary work; engine can hold invalid state. |
| 10 | `CubeNet2D.tsx:128-131` | `activeMove` effect changes `mobileFace` unconditionally (should guard `mode === 'rotate'`). | Unexpected tab jump if `activeMove` is stale. |

#### Minimal robust behavior changes
1. **Shared pure helper module `src/utils/faceletModel.ts`:**
   - Single source of truth for `FACE_ORDER`, `CENTER_INDICES`, `PALETTE_ORDER`, `COLOR_NAMES`, `FACE_LABELS_VI`, `EMPTY`, `parseStickers`, `encodeStickers`, `countColors`, `countFaceFilled`, `isCenterIndex`, `validateCenterScheme`, `applyPaintAction` (handles paint, erase, center-lock guard, count cap, and optional `allowSwapWithEmpty` — wait: keep 9-cap simple and clear, add **Swap** UX cleanly by showing which color is at `9/9` with a subtle `✓` and tapping an already-painted sticker with the *same* color acts as no-op, OR optional quick-toggle Eraser).
   - Add **live chirality warning** in `validateCenterScheme`? Keep existing `validateCenterScheme(state)` return messages unchanged (so `tests/unit/facelet-editor.test.ts` matches `/đối diện/` and `/tâm/`). Add a separate helper `getPaintDiagnostics(state)` returning `{ emptyCount, counts, centerError, faceCounts, nextIncompleteFace }` for non-blocking live UI hints.
2. **Undo / Redo stack in `FreeSolvePage` (and shared hook `src/hooks/usePaintHistory.ts`):**
   - Bounded ring stack (max 30 snapshots) for paint actions (`paintSticker`, `Xoá trắng`, `Tô sẵn solved`, `Áp dụng từ camera`).
   - Buttons: **`↶ Hoàn tác`** and **`↷ Làm lại`** (`44×44px` min, disabled when empty).
   - Clicking `Xoá trắng` still clears immediately to `'.'.repeat(54)` (keeps `clear-paint.spec.ts` green!) AND pushes the previous state onto Undo + shows a 1-line inline toast: `"Đã xoá trắng — bấm Hoàn tác để khôi phục"`.
   - Clicking `Ngẫu nhiên` in `paint` mode also pushes previous painted state onto Undo before switching to `rotate` (if user switches back to `Tô màu 2D`? Better: keep a `paintDraft` ref so switching `Tô màu 2D` ↔ `Xoay mặt` preserves the incomplete draft cleanly until user clicks `Về solved` or `Giải khối`, with a 1-line note `"Đang giữ bản tô màu dở dang"` when returning!).
3. **Center sticker lock (ON by default in `paint` mode):**
   - Compact toggle pill: **`Khóa tâm`** (`aria-pressed="true"` by default in `CubeNet2D` paint mode; in `FaceletEditor` leave unlocked or opt-in? Make it a prop `lockCentersDefault = true` so `FaceletEditor` remains backwards compatible if a test clicks a center, while `CubeNet2D` locks centers by default!).
   - Wait — verify `tests/e2e/free-solve.spec.ts`: it clicks `.cube-net-face-u .cube-net-sticker.first()` (index `0`, NOT center index `4`). Verify `clear-paint.spec.ts`: clicks `.cube-net-sticker.first()` (index `0`). Both pass cleanly!
   - When user taps a locked center sticker, show a gentle 1-line message: `"Viên tâm đã khóa — bấm 'Mở khóa tâm' để đổi sơ đồ màu."`
4. **Mobile `CubeNet2D` improvements:**
   - Make mini 4×3 preview faces clickable `<button>` elements (skipping 44px check via `cube-net-preview-btn`? Wait: `free-solve.spec.ts` checks ALL visible buttons `>=44px` on mobile! **Keep mini-preview non-button or give each preview face `>=44×44px`!** 4 columns × 44px = 176px — fits comfortably inside 340px mobile width! Even cleaner: `grid-template-columns: repeat(4, minmax(44px, 56px))` -> `4×44 = 176px`, max `224px`!).
   - Show completion count on mobile face tabs (`U 9/9`, `F 7/9` + subtle border highlight for incomplete faces).
   - Guard `activeMove` auto-tab switch with `if (isMobile && mode === 'rotate' && activeFace)`.
   - Compact sticky/tight color palette with clear `9/9 ✓` state (dim slightly when full so kids spot missing colors immediately).
   - On `FaceletEditor`, keep all existing props/exports/labels intact; reuse `faceletModel.ts`.
5. **Solver guard fix:**
   - In `FreeSolvePage.tsx`, only rebuild `engineRef.current` inside `handleSolve` (after `validateAndCanonicalize` succeeds) or when leaving `paint` mode with a complete valid 54-char non-`.` state.
   - Guard `handleExtendImpossible` against missing/invalid `solveStartState` cleanly.

---

### 4. Camera Solve Feature (Client-Side, Zero Heavy ML)

```text
[FreeSolvePage: "📷 Quét camera" button]
       │
       ▼
CameraScannerModal.tsx  (role="dialog", z-index: 110, 100dvh, safe-area padded)
  ├─ Capability gate:
  │   ├─ Secure context + navigator.mediaDevices.getUserMedia? → Live Camera Mode
  │   └─ Blocked / denied / HTTP / in-app browser? → Photo Upload Mode (<input accept="image/*" capture="environment">) + "Chỉnh tay (Tô màu 2D)"
  │
  ├─ Step 1: Guided 6-Face Capture (order: F → R → B → L → U → D)
  │   ├─ <video playsInline muted autoPlay /> + 3×3 square reticle overlay
  │   ├─ Flip guide arrow + Vietnamese cue (matches shared/cubeEngine.ts geometryFor exactly)
  │   ├─ Live throttled (6 Hz) offscreen <canvas> sampling via src/camera/colorClassifier.ts
  │   │   ├─ Quality checks: luminance (dark), clipped pixels (glare), center stability
  │   │   └─ Inner-40% trimmed-median CIE Lab vector per cell (9 Lab vectors / face)
  │   ├─ Big Shutter button (>=64px), Skip-to-upload, Manual-edit, Retake-prev
  │   └─ Visibility listener: stops tracks on tab hide / close / unmount
  │
  ├─ Step 2: Global Calibration & Classification (src/camera/colorClassifier.ts)
  │   ├─ Uses the 6 captured center Lab vectors as cluster anchors (adapts to lighting!)
  │   ├─ Checks pairwise ΔE between centers (flags too-close centers)
  │   ├─ Maps clusters to canonical WCA color codes {U, D, L, R, F, B} by nearest Lab hue
  │   ├─ Assigns remaining 48 stickers with count-balancing cap (9 per color)
  │   └─ Computes confidence margin per sticker -> marks low-confidence cells as uncertainIndices
  │
  └─ Step 3: Mandatory Confirm & Fix Screen
      ├─ Renders CubeNet2D (mode="paint", uncertainIndices highlighted with "?" + dashed border)
      ├─ Summary: "Đã quét 6/6 mặt · Cần kiểm tra X ô (?)"
      ├─ Actions:
      │   ├─ "Chụp lại mặt [X]" (jumps to Step 1 for that single face, keeps other 5!)
      │   ├─ "Chỉnh tay (Tô màu 2D)" (closes modal, copies draft into FreeSolvePage paint mode)
      │   └─ "Áp dụng & Giải" (runs validateAndCanonicalize -> closes modal -> triggers worker solver)
      └─ Error states: clear Vietnamese explanation for invalid count/twist/flip/parity
```

#### Camera orientation guide (exact match to `shared/cubeEngine.ts` `geometryFor`)
1. **F (Trước):** Hold cube facing you; remember which color is on top (`U`). Capture.
2. **R (Phải):** Turn cube **left** 90° (bring right side to front; top stays `U`). Capture.
3. **B (Sau):** Turn cube **left** 90° again (bring back side to front; top stays `U`). Capture.
4. **L (Trái):** Turn cube **left** 90° again (bring left side to front; top stays `U`). Capture.
5. **U (Trên):** Turn cube **left** 90° (back to `F`), then tilt **forward/down** 90° so top faces camera (`F` is now at bottom). Capture.
6. **D (Dưới):** From `U`, tilt **up** 180° (pass through `F`, bring bottom to front; `F` is now at top). Capture.

> Because `shared/cubeEngine.ts` stores `U` (row 0 = back, row 2 = front), `D` (row 0 = front, row 2 = back), and `B` (col 0 = right, col 2 = left when viewed from behind), this exact physical sequence maps 1-to-1 with **zero** post-rotation matrix bugs! We will write a unit test proving a simulated cube captured with this sequence reconstructs the exact 54-char state string.

#### Color classification & quality heuristics (`src/camera/colorClassifier.ts`, ~180 LOC pure TS)
- **`rgbToLab(r, g, b)`:** sRGB → linear → XYZ (D65) → CIE Lab. (~30 lines, pure math, zero deps.)
- **`deltaE(a, b)`:** CIE76 Euclidean distance in Lab (fast and sufficient for 6 distinct cube stickers; optional `deltaE` chroma boost for orange vs red discrimination where hue matters most).
- **`sampleFaceGrid(imageData, gridRect)`:**
  - Divides square `gridRect` into 3×3 cells.
  - Samples only the inner `40% × 40%` patch of each cell (avoids black plastic bevels & shadows).
  - Drops darkest 20% and brightest 20% pixels by L* (trimmed median suppresses glare spots & sticker dust).
  - Computes `{ meanL, glareRatio, samples[9] }`:
    - `meanL < 22`: `"Thiếu sáng — hãy bật thêm đèn hoặc di chuyển ra chỗ sáng hơn."`
    - `glareRatio > 0.20` (L* > 95 & low chroma): `"Mặt khối bị chói sáng — nghiêng nhẹ để tránh phản xạ đèn."`
- **`classifyCubeFromLab(facesLab54)`:**
  - Validates 6 centers have minimum pairwise `deltaE >= 12` (otherwise returns `centerWarning` with the two colliding face letters).
  - Runs nearest-centroid classification to the 6 center anchors, then count-balances colors exceeding 9 stickers by reassigning the lowest-margin cells to the nearest under-9 cluster.
  - Marks cells with margin `(d2 - d1) / (d2 + d1) < 0.18` OR cells moved by balancing in `uncertainIndices`.
  - Maps the 6 clusters onto `{U, D, L, R, F, B}` via greedy min-cost assignment against canonical WCA Lab references (`#FACC15`, `#F8FAFC`, `#16A34A`, `#2563EB`, `#DC2626`, `#F97316`), preserving `deriveScheme` compatibility.
  - **Privacy:** Only the 54 Lab triples + optional in-memory small preview thumbnails live in React state. Never sent over network, never written to `localStorage`.

#### Photo-upload fallback (`<input type="file" accept="image/*" capture="environment">`)
- Used automatically when `getUserMedia` is unavailable, denied, or blocked (HTTP LAN, Zalo/Messenger in-app browser, older WebKit).
- Loads selected image into an `HTMLImageElement` → draws center-cropped square onto `<canvas>` with a 3×3 guide → calls the exact same `sampleFaceGrid` function.
- Never crashes on EXIF rotation: modern Safari/Chrome honor `createImageBitmap(file, { imageOrientation: 'from-image' })` with `Image` fallback.

---

### 5. Files to Create / Modify

#### Create
| File | Purpose |
|------|---------|
| `src/hooks/useCubeFullscreen.ts` | Manages CSS viewport-full immersive mode + progressive native Fullscreen API, `Escape` key, body scroll lock, focus restoration. |
| `src/hooks/usePaintHistory.ts` | Bounded undo/redo stack (30 snapshots) for 2D free-color painting & camera edits. |
| `src/utils/faceletModel.ts` | Single source of truth for sticker parsing/encoding, color counts, face completion, center indices, `validateCenterScheme`, `getPaintDiagnostics`, and paint action helpers. |
| `src/camera/colorClassifier.ts` | Pure TS sRGB→Lab converter, trimmed-median 3×3 grid sampler, glare/darkness heuristics, center-anchored constrained classifier with confidence scores, and WCA color mapping. |
| `src/camera/orientationGuide.ts` | Exact `F → R → B → L → U → D` sequence metadata, Vietnamese flip cues, and cube-geometry mapping helper (unit-testable). |
| `src/components/CameraScannerModal.tsx` | Full-viewport guided 6-face camera scanner with live reticle, quality hints, photo-upload fallback, error recovery states, and confirm screen wrapping `CubeNet2D`. |
| `tests/unit/color-classifier.test.ts` | Unit tests for `rgbToLab`, `sampleFaceGrid`, glare/darkness detection, center-anchored classification (incl. shifted lighting / red-orange), and orientation mapping. |
| `tests/unit/facelet-model.test.ts` | Unit tests for `faceletModel.ts` (counts, center lock, paint diagnostics, undo/redo bounds). |
| `tests/e2e/cube-controls-ux.spec.ts` | E2E tests for fullscreen (CSS fallback + Escape), rotate-lock, zoom `+`/`−`, universal face labels, HUD non-overlap on 375×640 & 1280×900, and free-color undo/redo + center lock. |
| `tests/e2e/camera-scanner.spec.ts` | E2E tests mocking `getUserMedia` (synthetic canvas stream or fallback photo-upload) verifying guided 6-face flow, uncertain-cell confirm screen, error fallback UI, and `Tô màu 2D` handoff. |

#### Modify
| File | Why |
|------|-----|
| `src/cube3d/CubeSceneController.ts` | Add `zoomIn`, `zoomOut`, `getCameraDistance`, `setCameraDistance`, `setRotateLocked`, `isRotateLocked`; add subtle contrast ring on center face-label texture. |
| `src/components/CubeViewport.tsx` | Accept optional `rotateLocked` prop, sync to controller, add pointer-based double-tap-to-reset-view handler (respects `rotateLocked` & drag threshold). |
| `src/components/CubeStage.tsx` | Add in-frame HUD buttons (`[U]` labels, `[⤢]` fullscreen, `[🔒]` rotate-lock, `[↺]` reset, `[−][+]` zoom), integrate `useCubeFullscreen`, preserve exact non-fullscreen canvas/strip geometry. |
| `src/App.tsx` | Lift `rotateLocked` session state; allow `showFaceLabels` toggle on all 4 3D routes (preserving `basic-1-notation` default `true` and `verify-p1p2.mjs` checkbox sync); pass props to `CubeStage` and `FreeSolvePage`; add subtle dismissible iOS Add-to-Home-Screen tip (persisted via `src/api.ts` key `pwa_hint_dismissed`, non-intrusive). |
| `src/components/FreeSolvePage.tsx` | Accept `rotateLocked`, `onToggleRotateLocked`, `showFaceLabels`, `onToggleFaceLabels`; add `usePaintHistory` (Undo/Redo + draft preservation across `paint` ↔ `rotate` and `Ngẫu nhiên`); add `📷 Quét camera` button opening `CameraScannerModal`; fix `engineRef` rebuild timing; guard `handleExtendImpossible`. |
| `src/components/CubeNet2D.tsx` | Reuse `src/utils/faceletModel.ts`; add center-letter badges, default-on `Khóa tâm` toggle, live `getPaintDiagnostics` banner, clickable mobile preview faces (`>=44px`), tab completion counts (`9/9`), optional `uncertainIndices` prop (`?` badge), optional Undo/Redo slot, and guard `activeMove` tab jump to `mode === 'rotate'`. |
| `src/components/FaceletEditor.tsx` | Reuse `src/utils/faceletModel.ts`; add optional center-letter badges and `lockCentersDefault` prop (default `false` for backward compatibility); keep all existing exports/labels/ARIA intact. |
| `src/styles/layout.css` | Add `--safe-top`, `--safe-left`, `--safe-right` variables; apply safe-area padding cleanly for fullscreen and camera modal. |
| `src/styles/components.css` | Styles for `.cube-stage-hud-*`, `.cube-stage.is-fullscreen` (portrait + landscape), `.cube-net-center-label`, `.cube-net-sticker.uncertain`, `.cube-net-preview-btn`, `.camera-scanner-*`; ensure `touch-action: manipulation`, `-webkit-user-select: none`, and `@media (hover: hover)` guards. |
| `index.html` | Optional minor audit only: already has `viewport-fit=cover`, icons, manifest. **Do NOT add storage scripts** (`check:storage` scans `index.html`). |

**Explicitly NOT modified:**
- `server/*.ts`, `tests/integration/`, `vite.config.ts` `/api` proxy, `scripts/check-no-browser-storage.mjs`, `public/sw.js` (avoid offline cache staleness bugs in this PR).
- `src/solver/kociemba/*` and `src/solver/worker/*` (unchanged; scanner outputs standard 54-char state string).

---

## Phased Implementation Order

### Phase 1 — 3D Controller API & Safe-Area Tokens (0.5d)
- Add zoom & rotate-lock methods to `CubeSceneController.ts` + contrast ring on face labels.
- Add `--safe-top`/`--safe-left`/`--safe-right` in `src/styles/layout.css`.
- Add `src/hooks/useCubeFullscreen.ts`.
- Add double-tap-to-reset & `rotateLocked` prop to `CubeViewport.tsx`.
- **Verify:** `npm run typecheck && npm run lint && npm run test:unit && npm run build`.

### Phase 2 — In-Frame HUD & Universal Face Labels (0.5d)
- Update `CubeStage.tsx` with horizontal top-left (`[U]`), top-right (`[⤢][🔒][↺]`), and bottom-right (`[−][+]`) HUD controls (all `44×44px`) + `.is-fullscreen` CSS (portrait + landscape).
- Wire `rotateLocked` and universal `showFaceLabels` through `App.tsx` and `FreeSolvePage.tsx` (preserving `basic-1-notation` default and `LearnSidePanels` checkbox sync).
- Write & run `tests/e2e/cube-controls-ux.spec.ts` (covers HUD overlap, fullscreen + Escape, rotate-lock, zoom, face labels).
- **Verify:** `npm run typecheck && npm run lint && npm run build && npx playwright test tests/e2e/cube-controls-ux.spec.ts tests/e2e/mobile-cube-controls.spec.ts && npm run verify:p1p2`.

### Phase 3 — Free-Color Model, Undo/Redo & UX Fixes (1d)
- Create `src/utils/faceletModel.ts` and `src/hooks/usePaintHistory.ts`.
- Update `CubeNet2D.tsx` and `FaceletEditor.tsx` (center letters, default center-lock on `CubeNet2D`, live diagnostics, Undo/Redo, clickable mobile preview faces `>=44px`, tab counts, `uncertainIndices` prop, `activeMove` guard).
- Update `FreeSolvePage.tsx` (draft preservation across mode switches, Undo toast on `Xoá trắng`, fix `engineRef` rebuild timing, guard `handleExtendImpossible`).
- Write `tests/unit/facelet-model.test.ts`; extend `tests/e2e/cube-controls-ux.spec.ts` with paint Undo/Redo & center-lock cases.
- **Verify:** `npm run typecheck && npm run lint && npm run test:unit && npm run check:storage && npx playwright test tests/e2e/clear-paint.spec.ts tests/e2e/free-solve.spec.ts tests/e2e/cube-controls-ux.spec.ts`.

### Phase 4 — Guided 6-Face Camera Scanner (1.5–2d)
- Create `src/camera/orientationGuide.ts` and `src/camera/colorClassifier.ts` + `tests/unit/color-classifier.test.ts`.
- Create `src/components/CameraScannerModal.tsx` (live `getUserMedia`, `playsInline`, quality hints, photo-upload fallback, error states, visibility cleanup, confirm screen with `CubeNet2D` + per-face retake).
- Wire `📷 Quét camera` button into `FreeSolvePage.tsx` (also reachable from `Tô màu 2D` and intro panel).
- Write `tests/e2e/camera-scanner.spec.ts` (both denied-camera fallback and mocked capture flow).
- **Verify:** `npm run typecheck && npm run lint && npm run test:unit && npm run check:storage && npm run build && npx playwright test tests/e2e/camera-scanner.spec.ts tests/e2e/free-solve.spec.ts`.

### Phase 5 — iPhone UX Polish & Full Gate (0.5d)
- Add subtle dismissible iOS Add-to-Home-Screen hint (shown only when `!standalone` and iOS Safari UA, stored via `src/api.ts` `putState('pwa_hint_dismissed', true)`).
- Audit all new & modified buttons for `>=44×44px`, `touch-action: manipulation`, `:focus-visible`, `@media (hover: hover)`, Vietnamese copy clarity, and Axe contrast (`0` violations).
- Run full **`npm run verify`** + test on a real iPhone over HTTPS (`npm run cert` + LAN preview) if available.

---

## iOS / iPhone Safari Decisions & Tradeoffs

| Feature / Constraint | Does it work on iPhone Safari? | Plan / Fallback |
|----------------------|-------------------------------|-----------------|
| Element Fullscreen API (`el.requestFullscreen()`) | **NO** (unsupported on iPhone Safari; only `<video>` supports native fullscreen). | Primary mode is **CSS viewport-full immersive** (`position: fixed; inset: 0; height: 100dvh; z-index: 100` + safe-area padding). Native Fullscreen API is progressive enhancement only on desktop/Android Chrome. |
| `screen.orientation.lock()` | **NO** (unsupported on iOS Safari). | Support both portrait & landscape cleanly via CSS grid (`@media (orientation: landscape)`). |
| `navigator.mediaDevices.getUserMedia` | **YES, with strict rules:** HTTPS required, direct user gesture, `<video playsInline muted autoPlay>`, `facingMode: { ideal: 'environment' }`. | Without `playsInline`, iOS opens native video player and hides the 3×3 reticle! Also stop tracks on `visibilitychange`. Provide `<input type="file" accept="image/*" capture="environment">` fallback when blocked/HTTP/in-app browser. |
| Permission re-prompt after Deny | **NO** (user must reset in iOS Settings → Safari → Camera or `aA` menu). | Show explicit Vietnamese steps to re-enable + immediate one-tap fallback to photo upload or `Tô màu 2D`. |
| Haptics (`navigator.vibrate`) | **NO** (unsupported on iOS Safari). | Never depend on haptics; use visual pulse/badge + optional Web Audio chime (`src/sound.ts` when `soundEnabled`). |
| Notch / Dynamic Island / Home bar | Requires `viewport-fit=cover` (present) + `env(safe-area-inset-*)`. | Add `--safe-top`, `--safe-left`, `--safe-right` in `layout.css`; pad fullscreen & camera modals on all 4 sides. |
| `100vh` address bar jump | Buggy on iOS Safari. | Use `100svh` / `100dvh` with `100vh` fallback. |
| Double-tap / auto-zoom on inputs | Rapid taps can zoom page; inputs `<16px` auto-zoom. | `touch-action: manipulation` on all interactive buttons; `font-size >= 16px` on form controls. |
| Hover-only UI | **NO** hover on touchscreens. | Wrap `:hover` styles in `@media (hover: hover)`; communicate states with color, border, icon, and `aria-pressed`. |
| Camera frame CPU / battery | High-res 60fps `getImageData` drains battery & heats phone. | Downscale offscreen canvas to `240×240` for preview sampling at **6 Hz** max; run full classification once per capture/completion. |
| PWA Install prompt | **NO** `beforeinstallprompt` event on iOS Safari. | Show compact, dismissible Vietnamese hint (`Chia sẻ ⎙ → Thêm vào MH chính`) only on iOS Safari when not `display-mode: standalone`. |

---

## Test Plan & "Done" Measurements

### New / Updated Tests
- **Unit (`tests/unit/facelet-model.test.ts`):**
  - `parseStickers`/`encodeStickers` round-trip and `.` handling.
  - `countColors`, `countFaceFilled`, `getPaintDiagnostics` (empty, cap 9, center error, next incomplete face).
  - Center-lock prevents painting indices `4,13,22,31,40,49` when locked; allows when unlocked.
  - `usePaintHistory` / undo-redo helper (push, undo, redo, branch discard on new edit, max cap 30).
- **Unit (`tests/unit/color-classifier.test.ts`):**
  - `rgbToLab` reference colors & `deltaE` ordering.
  - `sampleFaceGrid` ignores dark outer border & rejects bright specular glare pixels via trimmed median.
  - `meanL < 22` triggers darkness warning; `glareRatio > 0.20` triggers glare warning.
  - `classifyCubeFromLab` recovers exact 54-char state under warm/cool global tint shift using center anchoring.
  - Red vs orange close-lighting case flags uncertain sticker(s) instead of silently inventing an invalid count.
  - Count-balancing guarantees exactly 9 of each color (or emits center warning if centers collide).
  - `orientationGuide` simulated 6-face capture from a scrambled `CubeEngine` matches `engine.getStateString()` **bit-for-bit**.
- **E2E (`tests/e2e/cube-controls-ux.spec.ts`):**
  - Desktop `1280×900` & mobile `375×640` / `390×664` across `Trang chủ`, `Học`, `Tự do`, `Bấm giờ`:
    - All HUD buttons visible, `>=44×44px`, **0px overlap** with each other and with `.face-strip`.
    - Fullscreen toggle expands `.cube-stage` to viewport (`width ≈ innerWidth`, `height ≈ innerHeight`), `Escape` exits, cube state preserved.
    - Rotate-lock toggles `aria-pressed`, shows locked indicator; dragging canvas does NOT move camera angle while locked; `+`/`−` zoom buttons still work.
    - Face labels toggle works on `Tự do` and `Trang chủ` (and persists across reload).
    - `Tô màu 2D`: center sticker locked by default (click doesn't change center), unlock allows change, `Xoá trắng` + `Hoàn tác` restores exact prior 54-char state, `Làm lại` clears again; switching `Tô màu 2D` ↔ `Xoay mặt` preserves partial draft.
    - Zero Axe violations.
- **E2E (`tests/e2e/camera-scanner.spec.ts`):**
  - Opening `📷 Quét camera` when `getUserMedia` rejects (`NotAllowedError`) shows clear Vietnamese recovery guidance + photo-upload input + `Chỉnh tay (Tô màu 2D)` button; no uncaught console error.
  - Opening scanner with mocked `getUserMedia` stream (or injected test canvas frames) captures all 6 faces (`F → R → B → L → U → D`), reaches confirm screen with `CubeNet2D`, supports `Chụp lại` for 1 face, and clicking `Áp dụng & Giải` triggers the solver or shows clear Vietnamese validation error.
  - `localStorage` audit confirms **no** camera images/raw frames stored and all keys remain `rubik-trainer-*`.
- **Existing tests kept green (NO weakening):**
  - `tests/unit/facelet-editor.test.ts` (all exports/labels/ARIA intact).
  - `tests/e2e/clear-paint.spec.ts` (instant clear to `'.'.repeat(54)`, `>=48×48px`, `touch-action: manipulation`).
  - `tests/e2e/mobile-cube-controls.spec.ts` (exact strip geometry, `|Δ| <= 1px`, no-scroll tap on 375/390/430, landscape 844×390).
  - `tests/e2e/free-solve.spec.ts` (4 plans, impossible `<=21`, 2D rotate/paint, Axe = 0, storage check).
  - `tests/e2e/learn-redesign.spec.ts` & `scripts/verify-p1p2.mjs` (`Hiện nhãn mặt U D L R F B` checkbox & persistence).

### Exact verification commands & expected results
```bash
npm run typecheck      # exit 0, 0 TS errors (client + server configs)
npm run lint           # exit 0, 0 ESLint errors
npm run test:unit      # exit 0, all existing + facelet-model + color-classifier tests pass
npm run test:integration # exit 0, legacy integration suite untouched & passing
npm run check:storage  # exit 0, OK: localStorage only in src/api.ts with prefix 'rubik-trainer-'
npm run build          # exit 0, dist/ built with zero Vite/TS errors
npm run test:e2e       # exit 0, all existing + cube-controls-ux + camera-scanner specs pass
npm run verify:p1p2    # exit 0, all P1/P2 checks pass (incl. face labels checkbox & storage)
npm run verify         # exit 0, prints "PASS: gate P0/P1/P2 xanh."
```

*Note on real-device verification (manual, post-gate):* Run `npm run cert && npm run dev` (HTTPS on LAN) and test on a physical iPhone (Safari + Add-to-Home-Screen standalone): verify fullscreen CSS layout with Dynamic Island/Home indicator, rotate-lock while tapping FacePad, camera `playsInline` live reticle, red-vs-orange indoor lighting accuracy, permission-denied recovery, and thermal/battery feel during a 6-face scan.

---

## Risks, Unknowns & Rollback Plan

| Risk / Unknown | Likelihood | Impact | Mitigation |
|----------------|------------|--------|------------|
| **Red vs Orange / Yellow vs White misclassified** under warm LED/tungsten indoor lighting | High | Medium | Anchor Lab clusters on the 6 captured centers; run count-balancing; flag low-margin cells with `?`; mandatory confirm screen with 1-tap `Chụp lại mặt` and `Tô màu 2D` handoff. |
| **HUD buttons overlap cube or each other** on 124px–220px Learn mobile canvas | Medium | High | Horizontal pill rows (`44px` tall top + `44px` tall bottom); verify exact bounding-box non-overlap in Playwright on `375×640` and `360×800`. |
| **iOS Safari camera black screen / stops after backgrounding** | Medium | Medium | Strict `playsInline muted autoPlay`, listen to `visibilitychange` + `track.onended`, stop tracks cleanly, offer 1-tap restart + photo-upload fallback. |
| **Mocked `getUserMedia` flakiness in headless Chromium E2E** | Medium | Low | Use deterministic canvas `captureStream()` or file-upload input in `camera-scanner.spec.ts`; test color math thoroughly in pure unit tests (`color-classifier.test.ts`). |
| **`verify-p1p2.mjs` breaks if face-label checkbox changes** | Low | High | Preserve exact checkbox label `'Hiện nhãn mặt U D L R F B'`, `basic-1-notation` default `true`, and `show_face_labels` key. |
| **Storage check fails** if new code reads `localStorage` directly | Low | Medium | Route every persisted pref (`show_face_labels`, `pwa_hint_dismissed`) solely through `src/api.ts` `getState`/`putState`. |
| **Unknown:** Does target physical cube have stickerless bright colors, glossy stickers, or dark/carbon-fiber borders? | Unknown | Medium | Inner-40% cell sampling ignores borders; trimmed median ignores specular highlights; confirm screen catches remaining edge cases. |
| **Unknown:** How many users open the app inside Zalo/Messenger in-app webviews (which may block `getUserMedia`)? | Unknown | Medium | Automatic fallback to `<input type="file" capture="environment">` + `Tô màu 2D` + prompt `"Mở bằng Safari để quét camera trực tiếp"`. |

**Rollback plan:**
- Each phase (P1–P5) is an independent commit on `client-side` that leaves `npm run verify` green.
- If camera scanning (P4) proves unreliable in the wild, hide/remove the single `📷 Quét camera` button in `FreeSolvePage.tsx` (or revert the P4 commit) — P1–P3 remain completely unaffected and functional.
- Revert any single phase cleanly via `git revert <phase-commit>` (no schema migrations, no server state, no breaking `localStorage` key format changes).

---

## Out of Scope
- Server-side image processing, cloud vision APIs, or ML/ONNX/OpenCV.js dependencies.
- Real-time AR cube-tracking / auto-detecting rotated cubes at arbitrary perspective angles (single-shot 3-face detection or 3D pose estimation).
- Modifying `server/*.ts`, `tests/integration/`, or Vite `/api` proxy.
- Rewriting Kociemba solver (`src/solver/kociemba/*`) or changing `public/sw.js` offline asset caching strategy.
- Non-3×3 cubes (2×2, 4×4, Pyraminx) or custom sticker themes beyond WCA 6 colors.
- Persisting camera photos or captured thumbnails to `localStorage`.

---

Ready for implementation: yes

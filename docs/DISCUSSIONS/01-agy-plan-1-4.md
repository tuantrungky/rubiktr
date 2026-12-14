# Plan 1–4 — Home cube, Random/Reset + resume fix, face controls, top layout

**Type:** plan-only (no app code in this task). **Baseline verified by reader:**
`npm run test:unit` → 45/45 in 10 files (re-run during this review).
Note: `STATUS.md:8` / `checklist.md:61` still say 43 unit tests — stale docs, fix in Phase 4.

**Requirements:** (1) Home shows a large interactive cube + short visual guide, no scrolling to see it.
(2) Add Random + Reset; fix resume so it never lands on a completed/text-only step as if it were a
solvable algorithm cube; Random must produce a new solvable cube.
(3) Mouse drag stays, plus clear face-turn buttons/tiles + keyboard for
`U U' R R' F F' D D' L L' B B'`; discoverable, accessible, visible on mobile.
(4) Cube + short instruction together near the top; child-friendly, high-contrast, ≥44px targets.

---

## 0. Evidence — current state (file:line)

| # | Finding | Evidence |
|---|---------|----------|
| H1 | **Home renders no cube at all.** `viewport` JSX is only mounted in learn/timer/freeplay branches. Home = hero panel → dismissible guide-card → feature grid. | `src/App.tsx:654-662, 736-804` |
| H2 | Home hero is big (`padding: clamp(1.5rem,4vw,2.75rem)`, h2 up to 2.5rem) and the only guide is the timer-oriented 3-item text card below it. | `layout.css:101-128`, `App.tsx:773-787` |
| R1 | **Resume root cause (a) — fallback demo:** `lessonDemo()` falls back to `lesson.algorithmIds[0]` when a step has neither `moves` nor `algorithmId`, and applies that algorithm's `setupMoves`. Text/check steps therefore masquerade as algorithm steps. | `App.tsx:81-87` |
| R2 | **Resume root cause (b) — raw saved index:** boot (`applyLessonStep(lesson, progress.stepIndex ?? 0)`) and lesson select use the stored index unfiltered. | `App.tsx:284, 621` |
| R3 | **Resume root cause (c) — saved index is max-reached:** `selectLessonStep` saves `MAX(clamped, prev)` and sets `completed` at the last step; server upsert keeps `MAX(step_index)`. So landing on a terminal text step permanently poisons resume. | `App.tsx:632,641-646`; `server/db.ts:419-430` |
| R4 | Of 54 lesson steps, 39 are explicit-move steps; 15 are text-only steps that today show the fallback algorithm (see §3.2 table). Terminal text steps: basic-5/6/7, inter-3, inter-5. | `shared/curriculum.ts` (parsed) |
| C1 | **Drag ≠ face turn today.** The only pointer interaction is `OrbitControls` (orbit camera, pinch zoom, pan disabled). There is no raycast face-drag. "Drag remains" therefore means: drag = look around. | `CubeSceneController.ts:162-171` |
| C2 | Face buttons exist **only** in the freeplay aside (4-col grid, 44px). No face pad on home/learn/timer; no keyboard face moves anywhere (only timer Space/Enter/Escape inside `TimerDisplay`, mounted only on timer route). | `App.tsx:1098-1112`; `TimerDisplay.tsx:163-209` |
| C3 | `controller.resetView()` exists but is never called from UI. | `CubeSceneController.ts:583-587` |
| S1 | Existing scramble machinery is sufficient: `generateScramble()` = 20 WCA moves, no two consecutive on same axis (`shared/scramble.ts:84-105`); `prepareTimerScramble()` already applies instantly via `setCubeState` (`App.tsx:390-405`). The animated `handleScramble()` (20 × 380ms ≈ 7.6s lock) is used by timer/freeplay. | `App.tsx:375-387`, `ControlBar.tsx:22-27` |
| S2 | Cube sizing: `clamp(320px,52vh,540px)` desktop, `clamp(240px,37vh,300px)` ≤640px. Bottom fixed nav ≤767px. | `components.css:116-125,756-759`; `layout.css:486-514` |
| S3 | `StepIndicator` with `total=0` prints "0 / 0 bước" — must be hidden for text steps after the fallback removal. `AlgorithmScrambleBar` already hides itself when tokens empty. | `StepIndicator.tsx:26`; `AlgorithmScrambleBar.tsx:36` |

**Frozen scope decisions (defaults; Tuan may override, implementer must not block on them):**

- **No server/API/DB change.** `src/api.ts`, `server/routes.ts`, `server/db.ts`, `shared/types.ts`,
  `shared/notation.ts`, `shared/cubeEngine.ts` unchanged. Resume resolution is view-only (no PUT);
  Random is client-only. No new `/api/state` keys (whitelist in `routes.ts:16` untouched), no storage.
- **No code change in `CubeSceneController.ts`.** No raycast face-drag in this batch (conflicts with
  OrbitControls; separate design later). Drag-to-orbit wording must say "nhìn quanh", not "xoay mặt".
- Random is **instant** everywhere (reuse `prepareTimerScramble` pattern), replacing animated scramble.
- Random also appears in Learn, destructive-but-reversible: it sets a `freeCube` flag + notice,
  and the existing Learn "Đặt lại" restores the lesson demo.
- Manually clicking a text-only step tab still shows that step's text, but with a neutral solved
  cube and no chips (no fake algorithm). Only *resume* (boot/select-lesson) remaps.

---

## 1. File ownership (one owner per file) and sequence

| File | Owner | Phase | Change |
|------|-------|-------|--------|
| `shared/curriculum.ts` | A — Logic | 0 | Add `stepExplicitMoves`, `getStepDemo`, `resolveResumeStepIndex` (§3.2). Pure, no DOM. |
| `shared/scramble.ts` | A — Logic | 0 | Add `createRandomScrambledCube()` (§3.3). |
| `tests/unit/curriculum.test.ts` | A | 0 | Resume/demo table tests (§6.1). |
| `tests/unit/scramble.test.ts` | A | 0 | Random-cube guarantee tests (§6.1). |
| `src/components/FacePad.tsx` | B — Controls | 1 | **New.** Tokens, `moveForKey`, tiles, keyboard `<details>` (§4). |
| `tests/unit/facepad.test.ts` | B | 1 | Pure mapper tests (precedent: `timer-state.test.ts` imports from a component file). |
| `src/components/ControlBar.tsx` | B | 1 | Label `Tráo khối` → `🎲 Ngẫu nhiên` only. |
| `src/styles/components.css` | B | 1, then 3 | §5 class contract: `.face-pad*`, `.keyboard-help`, `.cube-hint*`, `.face-legend*`, home cube height overrides, `:focus-visible` additions, dvh lines. |
| `src/App.tsx` | C — Integrator | 2 | **Single writer.** Home cube, boot/select resume wiring, `lessonDemo` deletion, unified `handleRandom`, `freeCube` + `timerRunning` state, keyboard effect, FacePad placement per route, freeplay aside dedupe, `resetView` button. |
| `src/components/CubeViewport.tsx` | C | 2 | Defensive state sync effect only (§7 risk R-1); pass route-specific `label` from App (prop already exists). |
| `src/styles/layout.css` | D — Layout | 3 | `.home-workspace` grid, `.home-hero` compact, breakpoints (§5). |
| `tests/e2e/app.spec.ts` | E — QA | 4 | Update breaking assertions; add home/keyboard/pad/resume cases (§6.2). |
| `scripts/verify-p1p2.mjs` | E | 4 | Home no-scroll metrics, resume API case, renamed button (§6.3). |
| `checklist.md`, `STATUS.md` | C | 4 | Record results; fix stale "43" → actual count. |

**Explicit no-change:** `CubeSceneController.ts`, `cubeEngine.ts`, `notation.ts`, `types.ts`,
`api.ts`, `server/routes.ts`, `server/db.ts`, `TimerDisplay.tsx`, `AlgorithmScrambleBar.tsx`,
`StepIndicator.tsx` (hidden from App instead), `GlossaryPopover.tsx`, `HistoryPage.tsx`,
`main.tsx`, `package.json` (no new deps). `TimerDisplay`'s Space/Enter handling is untouched —
the new keyboard handler only consumes single letters (see §4.2).

**Sequence:** Phase 0 (A) ∥ Phase 1 (B) → Phase 2 (C, freezes DOM class names) →
Phase 3 (D layout.css; B finishes components.css additions) → Phase 4 (E tests, then full gate).
Each phase ends with `npm run typecheck` + `npm run test:unit` green before the next starts.

---

## 2. Requirement 1 + 4 — Home layout and visual guide (Owners C + D + B)

### 2.1 New home DOM (App.tsx, order = visual order, no CSS `order` hacks)

```text
<section class="home-page">
  <div class="hero-panel home-hero">            slim: eyebrow + h2 + 1-sentence copy + hero-actions (3 CTAs unchanged)
  <section class="home-workspace">              grid like .workspace (1.35fr / 0.9fr, 1fr ≤980px)
    <div class="viewport-card">
      {viewport}                                NEW on home (shared `viewport` element)
      <div class="cube-hint"> 3 chips (§2.2) </div>
      <ControlBar onScramble={handleRandom} onReset={handleReset} ... />   NEW on home (Random/Reset/speed)
      <FacePad onFaceMove={handleFaceMove} disabled={busy} />             NEW
      {timerScramble && <div class="scramble-row">Khối ngẫu nhiên <code/></div>}
    </div>
    <aside class="panel">
      face legend (§2.2) · existing dismissible guide-card (unchanged copy + guide_dismissed logic)
    </aside>
  </section>
  <div class="feature-grid"> unchanged, below the fold is fine </div>
</section>
```

Boot/route behaviour that makes this correct (Owner C, App.tsx):

- **Boot:** in `loadServerSettings`, replace `applyLessonStep(lesson, …)` (today line 284) with
  *state-only* resume: `setSelectedLessonId(lesson.id); setLessonStepIndex(resolveResumeStepIndex(lesson, saved)); setMoveIndex(0)`.
  Boot route is always `home` (`App.tsx:94`, no router), so the home cube mounts solved and is not
  overwritten by lesson setup. `navigate('learn')` already re-applies the lesson cube on entry (`App.tsx:536-538`).
- **`navigate('home')`:** add a branch mirroring freeplay (lines 539-547): `jobRef++`, engine+controller
  reset, `setStateString(SOLVED)`, `setTimerScramble('')`, `setFreeCube(false)`, `setTimerRunning(false)` —
  before `setRoute`, so the freshly mounted `CubeViewport` captures solved as `initialState`.

### 2.2 Short visual guide (no paragraph; Vietnamese strings frozen)

Hint strip directly under the cube (always visible on home, Owner C markup, Owner B CSS):

1. `🖐️ Kéo khối: nhìn quanh`
2. `↻ Bấm nút mặt: xoay mặt đó`
3. `🎲 Ngẫu nhiên: tráo khối mới`

Side panel: face legend — a CSS cube-net (cross) with coloured squares labelled
`U Trên · R Phải · F Trước · L Trái · B Sau · D Dưới`, colours from `WCA_COLORS`
(`src/cube3d/constants.ts`, dot/border only, never text background). Decorative net is
`aria-hidden`; screen-reader text: "U trên, D dưới, L trái, R phải, F trước, B sau".
The existing dismissible guide-card (timer tips, `guide_dismissed` server state) stays below the
legend — its heading/behaviour are asserted by `verify-p1p2.mjs:67-75`, do not rename.

### 2.3 Sizing acceptance (measured, not eyeballed)

| Viewport | Assertion |
|----------|-----------|
| 1280×800 | home cube `getBoundingClientRect()`: `top ≥ 0`, `bottom ≤ 800`, `height ≥ 320`; `.cube-hint` top `< 800` |
| 360×800, 375×812 | same fully-visible assertion, `height ≥ 280`; `scrollWidth ≤ innerWidth`; every visible button ≥44px tall (existing sweep) |

CSS to achieve it: `.home-hero` padding `1rem 1.25rem`, h2 `clamp(1.4rem,2.5vw,2rem)`;
`.home-workspace .cube-viewport { height: clamp(320px,48vh,500px); height: clamp(320px,48dvh,500px) }`,
≤640px override `clamp(280px,40dvh,360px)` placed after the existing mobile block. dvh line always
second (vh fallback first for old Chrome). Cube + hint visible without scrolling is the requirement;
FacePad may extend below the fold on small phones but must be the next thing on scroll.

---

## 3. Requirement 2 — Resume fix and Random

### 3.1 Exact resume algorithm (Owner A, `shared/curriculum.ts`)

```ts
export function stepExplicitMoves(step: LessonStep): string {
  // moves wins; else the step's OWN algorithm. Never lesson.algorithmIds[0].
  if (step.moves?.trim()) return step.moves;
  return (step.algorithmId ? ALGORITHMS_BY_ID.get(step.algorithmId)?.notation : undefined) ?? '';
}

export function getStepDemo(lesson: Lesson, stepIndex: number): StepDemo {
  const i = clamp(trunc(stepIndex) || 0, 0, lesson.steps.length - 1);
  const step = lesson.steps[i];
  if (!step) return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false };
  if (step.moves?.trim())
    return { notation: step.moves, setupMoves: '',
             algorithm: step.algorithmId ? getAlgorithmById(step.algorithmId) ?? null : null,
             hasExplicitMoves: parseMoves(step.moves).length > 0 };
  const algo = step.algorithmId ? getAlgorithmById(step.algorithmId) : undefined;
  if (algo) return { notation: algo.notation, setupMoves: algo.setupMoves, algorithm: algo,
                     hasExplicitMoves: parseMoves(algo.notation).length > 0 };
  return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false }; // TEXT step
}

export function resolveResumeStepIndex(lesson: Lesson, saved: number): number {
  if (lesson.steps.length === 0) return 0;
  const n = Number.isFinite(saved) ? Math.trunc(saved) : 0;
  const clamped = Math.max(0, Math.min(n, lesson.steps.length - 1));
  for (let i = clamped; i >= 0; i--) {
    try { if (parseMoves(stepExplicitMoves(lesson.steps[i])).length > 0) return i; }
    catch { /* invalid notation in data counts as no-move; curriculum tests guard data */ }
  }
  return 0; // no movable step at/before saved: first step (reading step, neutral cube)
}
```

Rules: (a) scan **backwards from clamped saved index**, first step with a non-empty explicit move
list wins; (b) no fallback to `lesson.algorithmIds[0]` anywhere; (c) result is **view-only** —
never PUT the corrected index (server `MAX()` would ignore it anyway; avoids offline noise/loops);
(d) manual tab clicks are **not** remapped — only boot load and `selectLesson` (App.tsx:284, 621)
call the resolver. `selectLessonStep`, progress saving, `completed` logic, lesson-card status text
(`Bước N+1` / `✓ Đã học`, App.tsx:898-902) all unchanged.

App.tsx change: delete local `lessonDemo` (lines 73-89); import `getStepDemo`/`resolveResumeStepIndex`
from curriculum; `currentDemo = useMemo(() => getStepDemo(currentLesson, lessonStepIndex), …)`.
Text steps then yield `learnMoves=[]` → Play already disabled (`App.tsx:816`), chips auto-hide,
and App renders `StepIndicator` only when `learnMoves.length > 0` (fixes "0 / 0 bước").
`applyLessonStep` on a text step shows the solved cube — reading step, not a solvable cube. ✔

### 3.2 Step mapping for all 16 lessons (verified by parsing curriculum.ts)

Explicit-move step indices (E) vs text-only (T). "Saved→Resume" shows only changed cases (★).

| Lesson (steps) | E / T by index | Saved→Resume notes |
|---|---|---|
| basic-1 (3) | T E(moves) E(moves) | 2→2, 1→1, 0→0 |
| basic-2 (3) | T E E | identity; 0→0 |
| basic-3 (3) | T E E | identity; 0→0 |
| basic-4 (3) | T E E | identity; 0→0 |
| basic-5 (3) | T E **T-check** | **2→1 ★** (was: fallback yellow-cross setup) |
| basic-6 (3) | E E **T-check** | **2→1 ★** (was: fallback sune setup) |
| basic-7 (3) | T E **T** | **2→1 ★** (was: fallback final-corners on solved cube) |
| inter-1 (3) | T E E | identity; 0→0 |
| inter-2 (4) | T E E E | identity; 0→0 |
| inter-3 (3) | T E **T** | **2→1 ★** |
| inter-4 (3) | T E E | identity; 0→0 |
| inter-5 (3) | E E **T** | **2→1 ★** (was: fallback final-corners) |
| adv-1 (3) | E **T** E | **1→0 ★**; 2→2 |
| adv-2 (3) | T E E | identity; 0→0 |
| adv-3 (4) | E E E E | identity (all explicit, incl. step 4 "Luyện nhận diện") |
| adv-4 (4) | T E E E | 0→0 (now neutral cube, was fallback T-perm setup); 3→3 ("Hoàn thành" is explicit H-perm, stays) |

Edge: saved=0 on a lesson whose step 0 is text returns 0 — the reading step with neutral cube;
that is correct ("no movable step yet"), not a solvable-cube claim. `setupMoves=''` algorithms
(right/left-hand, niklas, final-corners) legitimately start from solved — that is their designed
trigger-demo start (`moveIndex=0`, notation not yet applied), distinct from the bug.

### 3.3 Random = new solvable cube, instant (Owners A + C)

`shared/scramble.ts` addition (Owner A):

```ts
export interface ScrambledCube { scramble: string; tokens: readonly string[]; stateString: string }
export function createRandomScrambledCube(options: ScrambleOptions = {}): ScrambledCube {
  for (let attempt = 0; attempt < 10; attempt++) {
    const scramble = generateScramble({ length: 20, seed: options.seed });
    const stateString = createSolvedCube().applyMoves(scramble).getStateString();
    if (stateString !== SOLVED_STATE_STRING && isScrambleValid(scramble))
      return { scramble, tokens: scramble.split(' '), stateString };
  }
  throw new Error('Không sinh được khối ngẫu nhiên hợp lệ');
}
```

Solvability: any face-move sequence from solved is solvable by its inverse;
`validateScramble` guarantees 20 tokens, faces `UDLRFB` only, no same-axis neighbours.
Retry loop makes "accidentally solved" impossible to display.

App.tsx (Owner C): one unified handler (replaces animated `handleScramble`, lines 375-387;
`prepareTimerScramble` refactored onto the same helper):

```ts
const handleRandom = useCallback(() => {
  if (pendingResult) return;                              // unsaved solve must be saved/discarded first
  if (route === 'timer' && timerRunning) return;          // never re-scramble mid-solve
  const { scramble, stateString: next } = createRandomScrambledCube();
  jobRef.current += 1; busyRef.current = false; setBusy(false); setIsPlaying(false); // cancel any animation
  engineRef.current = createSolvedCube().applyMoves(scramble);
  controllerRef.current?.setCubeState(next);              // controller generation++ cancels its tween
  setSynced(!controllerRef.current || controllerRef.current.getStickerColors() === next);
  setStateString(next); setTimerScramble(scramble);
  setFreeCube(route === 'learn');
  if (route === 'learn') { setMoveIndex(0); }
}, [pendingResult, route, timerRunning]);
```

**Reset semantics per route (frozen):**

| Route | Ngẫu nhiên | Đặt lại |
|---|---|---|
| home | instant random cube (above) | solved cube, `timerScramble=''`, `freeCube=false` |
| learn | instant random cube, `freeCube=true`, notice shown (§4.3) | `applyLessonStep(currentLesson, lessonStepIndex)` (existing button) → lesson setup, `freeCube=false` |
| timer | instant new 20-move scramble (same as today entry) | same new scramble (existing behaviour; ControlBar label stays "Đặt lại" but in timer it re-scrambles — documented, test-pinned) |
| freeplay | instant random cube | solved cube (existing) |

`freeCube` setters checklist (Owner C must wire **all**): `true` ← `handleRandom` in learn,
learn off-script face turn (§4.3); `false` ← `applyLessonStep`, `seekLearnMove`, `handleReset`
(home/freeplay), `navigate` (home), `handleRandom` on non-learn routes. `timerRunning` state:
set `true` in `handleTimerStart`, `false` in `handleTimerStop` and in `navigate.proceed()`.

---

## 4. Requirement 3 — FacePad + keyboard (Owners B + C)

### 4.1 On-screen pad (`src/components/FacePad.tsx`, new)

Contract (frozen props):

```tsx
export const FACE_MOVE_TOKENS = ['U',"U'",'D',"D'",'L',"L'",'R',"R'",'F',"F'",'B',"B'"] as const;
export type FaceMoveToken = typeof FACE_MOVE_TOKENS[number];
export function moveForKey(key: string): FaceMoveToken | null;
export interface FacePadProps {
  onFaceMove: (token: FaceMoveToken) => void;
  disabled?: boolean;
  expectedToken?: string | null;   // Learn only: highlights the next required tile
  showKeyboardHints?: boolean;     // hide <kbd> on touch-only (CSS also hides via @media hover:none)
}
```

- Grid: `repeat(4, 1fr)`, tiles `min-height:56px`, gap 8px, order = existing `FACE_MOVES`
  (App.tsx:91; freeplay tests/order unchanged). Each tile: coloured dot (`WCA_COLORS[face]`,
  aria-hidden) + big token + direction arrow (`↻` clockwise / `↺` prime, aria-hidden) +
  tiny face name. Face names VI: `U Trên, D Dưới, L Trái, R Phải, F Trước, B Sau`.
- `aria-label` per tile: `` `Xoay mặt ${name} ${token} ${direction}` `` where direction =
  `theo chiều kim đồng hồ` / `ngược chiều kim đồng hồ`; expected tile appends `, bước tiếp theo`.
  Group: `role="group" aria-label="Nút xoay mặt"`. Expected tile gets `.expected` outline
  (pulse animation removed under `prefers-reduced-motion`). Disabled = `busy` (single-flight
  `runMoves` already drops overlaps; tiles must not queue).
- Footer `<details class="keyboard-help">` — `<summary>⌨️ Phím tắt bàn phím</summary>`,
  body: "Bấm U D L R F B để xoay theo chiều kim đồng hồ; phím thường u d l r f b (= Shift + phím) để xoay ngược
  như R'. Bấm R hai lần = R2. Trên điện thoại, bấm các nút mặt." (final copy Owner B, Vietnamese, no TECH words).
- Placement: directly under the cube on **home/learn/timer/freeplay** (inside `.viewport-card`,
  after `ControlBar`/learn-controls so the cube stays first). Freeplay: **move** the existing
  aside grid (App.tsx:1098-1112) and duplicate reset button (1114-1123) into the card; aside keeps
  intro text + sync badge. History route: no pad.
- Small `↺ Nhìn lại` ghost button next to `.cube-hint` (home) / in cube card (all routes) calling
  `controllerRef.current?.resetView()` — recovers orientation after orbit drag. No controller change.

### 4.2 Keyboard mapping (Owner C handler in App.tsx; pure mapper Owner B)

| Key (`event.key`) | Move | Notes |
|---|---|---|
| `U` `D` `L` `R` `F` `B` (Shift+letter or CapsLock) | `U` … `B` clockwise | `event.key` is uppercase when Shift held |
| `u` `d` `l` `r` `f` `b` (lowercase) | `U'` … `B'` prime | same result as Shift+letter |
| `'` alone, `2`, digits, arrows, Space, Enter | — ignored | no `'`-sequence state machine; R2 = press R twice |
| Ctrl/Meta/Alt + anything | — untouched | browser shortcuts (e.g. Ctrl+R reload) must pass |

`moveForKey`: `key.length!==1 → null`; `/^[UDLRFB]$/ → key`; `/^[udlrfb]$/ → key.toUpperCase()+"'"`; else null.

Handler (single `useEffect(…, [handleFaceMove])` in App, cleanup removes listener), guard order:

1. `e.metaKey || e.ctrlKey || e.altKey || e.repeat` → return (repeat would flood the 380ms queue).
2. Typing target (`INPUT|SELECT|TEXTAREA`, `isContentEditable`) → return (pattern from `TimerDisplay.tsx:165-171`).
3. `token = moveForKey(e.key)`; null → return **without** `preventDefault` (Space/Enter stay timer/native-button).
4. `route === 'history'` → return (no cube mounted there).
5. `busyRef.current` → return (drop, like `runMoves`).
6. `e.preventDefault()` only now, then `handleFaceMove(token)` (shared path with pad clicks → one behaviour).

Discoverability: tile `<kbd>` hints (`R` / `Shift+R` for prime tiles) shown only under
`@media (hover:hover) and (pointer:fine)`; the `<details>` help is always reachable by tap on
Android Chrome. No virtual keyboard is ever opened (no input focused by design; tiles are
`type="button"`). Bluetooth/USB keyboards on Android Chrome hit the same handler.

### 4.3 Per-route face-turn behaviour (single `handleFaceMove` in App)

```ts
if (busyRef.current) return;
if (route === 'timer' && (pendingResult || timerRunning)) return;
if (route === 'learn' && !freeCube) {
  setIsPlaying(false);                                   // stop auto-play race with the 700ms timer
  if (token === learnMoves[moveIndex]?.token) { advanceMove(); return; }  // guided: expected tile acts as "Tiến bước"
  setFreeCube(true); void runMoves([token]); return;     // exploration allowed, but off-script
}
void runMoves([token]);                                  // home / freeplay / timer / learn-free
```

Learn UI while `freeCube`: notice (reusing `.sync-badge.warn`, `role="status"`):
"Khối đã khác bài học — bấm Đặt lại để về bước {moveIndex+1}."; chips + `StepIndicator` + Play
disabled/hidden; `expectedToken=null`. Note: wide/slice tokens in some notations (`r`, `f`, `M`)
are not on the pad — those moves advance only via Play/Tiến bước (pad covers the 12 required face
moves, per requirements). Timer route: pad turns are the on-screen solve moves (allowed while
running, blocked when `pendingResult`); Random/Reset stay blocked while running.

| Route | Pad | Keyboard | Random | Reset |
|---|---|---|---|---|
| home | free turns | free turns | instant | solved |
| learn | guided (§4.3) | guided (same fn) | free cube + notice | lesson setup |
| timer | free (not while pending) | free (not while pending) | instant, blocked while running/pending | new scramble |
| freeplay | free | free | instant | solved |
| history | — | ignored | — | — |

---

## 5. Requirement 4 — CSS/layout spec (Owners D layout.css, B components.css)

Class contract (C freezes in Phase 2 DOM; B/D implement exactly these names):
`.home-workspace .home-hero .cube-hint .cube-hint-chip .face-pad .face-pad-grid .face-pad-tile
.face-u/.face-d/.face-l/.face-r/.face-f/.face-b .face-pad-dot .face-pad-token .face-pad-dir
.face-pad-name .face-pad-tile.expected .keyboard-help .face-legend .face-legend-net .face-legend-cell`

- `layout.css` (D): `.home-workspace{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(320px,.9fr);gap:1.25rem;align-items:start}`
  (mirrors `.workspace`); `@media(max-width:980px){.home-workspace{grid-template-columns:1fr}}`;
  `.home-hero` compact sizing; ≤640px hero shrink (keep above-fold metrics §2.3).
- `components.css` (B): pad grid/tiles (≥56px, `:focus-visible` added to the existing focus ring list
  at line ~466), `.expected` outline (3px `var(--focus-ring)` colour, no animated glow),
  `@media (hover:none){.face-pad kbd{display:none}}`, `@media (prefers-reduced-motion:reduce){.face-pad-tile.expected{animation:none}}`,
  `.cube-hint` chips (wrap, ≥44px tall chips are informational text, not buttons — no target rule needed,
  but the `↺ Nhìn lại` button beside them is ≥44px), `.face-legend` net using CSS grid cross
  (`grid-template-areas` U/LFRB/D), home cube-height overrides + dvh cascade (§2.3).
- Contrast: token text always `var(--text-primary)` on tile surface; face colour is a dot/border
  only (decorative). No purple gradients, no emoji in button labels except the `🎲`/`⌨️` glyphs
  already used in-app. Existing ≥44px sweep in e2e/verify must stay green with 12 new tiles.

---

## 6. Tests and verification (Owner E)

### 6.1 Unit (baseline 45 → target ≈ 45+13+5+13)

- `curriculum.test.ts` — `resolveResumeStepIndex` full table from §3.2 (assert every lesson × every
  saved index 0..len−1 plus 99 clamp, −1, `NaN` → mapped values; ★ cases named as regressions:
  basic-5/6/7, inter-3/5 saved=last → previous explicit; adv-1 saved=1 → 0); `getStepDemo`:
  text step → `{notation:'',setupMoves:''}` (no fallback), `moves` step → `setupMoves:''`,
  algo step → `setupMoves === algo.setupMoves`; synthetic lesson with zero explicit steps → 0.
- `scramble.test.ts` — `createRandomScrambledCube`: 200 iterations (seeded loop) →
  `isScrambleValid(scramble)`, `stateString !== SOLVED_STATE_STRING`,
  `createSolvedCube().applyMoves(scramble).getStateString() === stateString`, 20 tokens.
- `facepad.test.ts` (new) — `FACE_MOVE_TOKENS` = the 12 tokens in frozen order;
  `moveForKey`: all 6 uppercase → clockwise, all 6 lowercase → prime, `'`, `2`, `x`, ` `, `''`,
  `Đ`, `Enter` → null.

### 6.2 E2E `tests/e2e/app.spec.ts` — existing assertions that **will break** (update, don't delete intent)

1. `'home loads…'` (l.13-26): currently clicks `Luyện tập` to reach a canvas. Rewrite: canvas +
   `.cube-hint` visible on `/` with no click; screenshot byte check stays.
2. Scramble test (l.58-68): button name `Tráo khối` → `/Ngẫu nhiên/`; **remove** the
   `toBeDisabled()`→enabled-within-20s expectation (instant random: assert enabled within 2s and
   20 tokens + `data-cube-state` (CubeViewport prop, `CubeViewport.tsx:78`) not uniform-solved).
3. Responsive test (l.187-231) still passes unchanged (timer route) — keep; home metrics go to verify script.

New cases: home pad click `F` changes `[data-cube-state]`; keyboard `r` then `R` returns to solved
uniform state, `Shift+R` turns again; click each of 12 tiles (wait enabled between, animation lock);
Learn guided: basic-1 step 2, click expected tile `R` → step summary advances; click wrong tile →
notice visible → `Đặt lại` clears it; Random mid-Play in Learn → `freeCube` notice, cube non-solved.

### 6.3 `scripts/verify-p1p2.mjs` additions

- Home no-scroll metrics (360×800, 375×812, 1280×800): cube fully in viewport **before any click**,
  no horizontal overflow, no button <44px (mirror lines 281-311 but stay on home).
- Resume case: `PUT /api/progress {lessonId:'basic-5-yellow-cross', stepIndex:2, completed:true}` →
  reload → Học → active step tab reads `Bước 2` (not 3), algorithm chips present (6 tokens).
  Existing basic-1 restore check (l.102-112, saved=1 → Bước 2) must still pass — resolver keeps 1.
- Guide-card checks (l.66-75) unchanged; button-name occurrences of `Tráo khối` → `/Ngẫu nhiên/`.
  New UI copy must avoid TECH regex (`Phase N|Three.js|npm start|cubeEngine|controller|cubie`, l.23)
  on all routes — "Shift"/"phím tắt" are safe.

### 6.4 Gates (run by implementer per phase; final = full)

```bash
npm run typecheck && npm run lint && npm run test:unit && npm run test:integration \
  && npm run check:storage && npm run build && npm run test:e2e && npm run verify:p1p2
# = npm run verify
```

Manual smoke (PC Chrome + Android Chrome, LAN build): home cube visible immediately, drag orbits,
pad `R` turns face, keys `r`/`Shift+R` work, Ngẫu nhiên instant + visibly scrambled, Đặt lại per route,
Learn expected-tile advance, timer: pad works while running, Random blocked while running,
375px no sideways scroll, bottom nav doesn't cover pad (scroll clears it), reload resumes per §3.2.

---

## 7. Risks and mitigations

| ID | Risk | Mitigation (owner) |
|----|------|--------------------|
| R-1 | `CubeViewport` captures `initialState` only at mount (`useRef(stateString)`, l.29); route remounts/boot race could show stale cube on home. | Boot change (§2.1) + `navigate('home')` reset before route change (C). Defensive sync in CubeViewport: effect on `stateString` → if controller exists and `getStickerColors() !== stateString` then `setCubeState(stateString)`. Safe because all existing paths call `setCubeState` before `setStateString` (sync → no-op) and `runMoves` awaits animation before updating state. Verify by e2e canvas-state assertions. |
| R-2 | Instant random breaks e2e "disabled during scramble" expectation and any muscle memory of 7.6s animation. | Intentional; E updates assertion (§6.2). No partial-animation state to desync. |
| R-3 | Text-step visual change: steps that showed a fallback algorithm now show neutral cube + no chips. Richer-looking before, correct now. | Product-accepted by Tuan's rule ("don't treat completed/quiz step as solvable"); call out in Phase-4 summary to Tuan with before/after screenshots (375 + 1280). |
| R-4 | `freeCube`/`timerRunning` flag forgotten in one path → stuck notice or Random mid-solve. | Setter checklist §3.3 is exhaustive (grep `setFreeCube`, `setTimerRunning` in review); e2e covers learn entering/leaving free mode. |
| R-5 | Keyboard handler conflicts: TimerDisplay Space (no — letters only, no preventDefault on null), focused pad button + Space re-click (native a11y, correct), Glossary popover (non-modal; turning cube behind it is harmless, typing-target guard covers its none inputs), History (route guard). | Guard order §4.2 frozen; test `r`/`R` round-trip. |
| R-6 | Mobile: `touch-action:none` on cube blocks page scroll starting on cube (pre-existing); FacePad below fold might be missed. | Hint chip under cube + pad immediately after controls; §2.3 metrics keep pad reachable in ≤1 scroll. Do not add scrolling tricks. |
| R-7 | StrictMode double-mount in dev creates/disposes WebGL twice (pre-existing); home now mounts cube on first paint → more visible in dev console only. | No change needed; production unaffected. Note in smoke only. |
| R-8 | Offline boot: progress load fails → resolver with no saved progress → step 0; home solved cube + Random/pad/keyboard are fully local. | Covered by boot change (state-only); offline banner path unchanged. |

## 8. Acceptance checklist (done = all boxes)

- [ ] Req1: 1280×800 and 360×800/375×812 — cube + hint strip fully visible on home without scrolling; child sees drag/button/random chips, no paragraph.
- [ ] Req2: saved last-step progress on basic-5/6/7, inter-3/5 resumes on previous explicit algorithm step (setup state, `moveIndex=0`); manual text-step click shows text + neutral cube; Ngẫu nhiên on home/learn/timer/freeplay instantly yields a valid non-solved 20-move cube; Reset per §3.3 table.
- [ ] Req3: 12 tiles (≥56px, labelled, focus-visible) on home/learn/timer/freeplay; keyboard table §4.2 works in Chrome desktop + Android Chrome (pad primary); drag still orbits; `↺ Nhìn lại` restores view.
- [ ] Req4: cube+instruction at top in DOM and visually on all routes; no horizontal overflow; all buttons ≥44px; high-contrast text unchanged tokens.
- [ ] Gates: `npm run verify` EXIT 0 (typecheck, lint, unit >45, integration, check:storage, build, e2e, verify:p1p2) — counts recorded in `checklist.md`/`STATUS.md`.

# Rubik-Trainer: implement F1 → F3 → F2

Workdir: /home/tpine/Documents/13-12-2026/rubik-trainer
Stack: React 19 + TypeScript + Vite, three ^0.187.0, Tailwind 4, Vitest + Playwright.
Shared cube logic lives in shared/cubeEngine.ts (Face = 'U'|'D'|'L'|'R'|'F'|'B', CubeEngine, applyMoves(), isSolved(), permutation-based moves); UI state in src/App.tsx; FacePad keyboard mapper at src/components/FacePad.tsx export moveForKey().

UI copy must be Vietnamese. Accessibility is non-negotiable (WCAG). Follow existing code patterns (hooks, CSS files in src/, components co-located). No new npm dependencies unless unavoidable (three addons are bundled with `three`, import from 'three/addons/...').

## F1: Custom rotation key binding (default WASDFX)

- In FacePad.tsx: replace hard-coded key mapping with a keymap prop. `moveForKey(key, keymap)` where keymap maps each of the 12 FaceMoveTokens (U, U', D, D', L, L', R, R', F, F', B, B') to a single character (case-insensitive match). Default keymap = WASDFX scheme: F→W? NO — use this exact default: F='W', B='X' is wrong. Default: U='W', D='S'? STOP — use this explicit table (clockwise = lowercase key as typed, prime = Shift+same key, matching current App.tsx shift convention):
  - U: 'w', U': Shift+W
  - D: 'x', D': Shift+X
  - F: 'a', F': Shift+A
  - B: 'd', B': Shift+D
  - L: 's', L': Shift+S
  - R: 'f', R': Shift+F
  i.e. 6 keys W,A,S,D,F,X bound to faces U,F,L,B,R,D. shift+key = prime.
- Add `src/components/KeyMapEditor.tsx`: a settings panel (like the existing GuideToggle), 6 rows (Tên mặt U Mặt trên, D Mặt dưới, L Trái, R Phải, F Trước, B Sau), each has a button showing current key; click → "nhấn phím..." capture next keydown (single char a-z/0-9, ignore modifiers except Shift detection not needed since prime=Shift+key; store letter lowercase); validate uniqueness, reject duplicate with inline message; "Đặt lại mặc định" button; accessible labels in Vietnamese.
- App.tsx: state `keymap` loaded from localStorage key 'rubik-keymap' via existing loadFromLocalStorage/saveToLocalStorage helpers (keys MUST keep prefix rubik-; check:storage script allows only lines containing 'rubik-'). Default state = WASDFX default above. Pass keymap into keydown handler + FacePad. IMPORTANT: App.tsx keydown currently uses event.key + shiftKey to build token; refactor to: if no ctrl/meta/alt and key is single char → look up lowercase key in map; prime if shiftKey. Keep existing guards (ignore when focus in input/button? check current handler and preserve).
- FacePad tiles: show the bound key as small hint text under label when showKeyboardHints (reuse existing prop if present).
- Editor must NOT be triggered when focus is in an input/textarea (guard). 

## F3: Solver by user colors (paint state + choose scheme)

- Create `src/components/FaceletEditor.tsx`: 6 faces rendered as 3×3 grids (54 stickers). User picks a color from palette (6 WCA colors + eraser/reset), then clicks sticker to paint. Constraints: each color used exactly 9 times total (enforce: painting over the limit shows message "Mỗi màu chỉ có 9 viên"); center stickers define the color scheme (opposite pairs valid: U/D, F/B, L/R must not share colors — if violated on "Giải", show error message in Vietnamese). "Đặt lại" button resets to solved state. Component emits the 54-char state string (FACE_ORDER U,R,F,D,L,B; row-major as in FACELET_GEOMETRY) via onChange.
- Create solver module `src/solver/solve.ts` (keep out of shared/ if shared is server-imported; check shared usage first — if shared/cubeEngine is imported by server.ts, put solver in src/solver/ importing from shared/). Approach: implement solveCube(stickers54, scheme) returning MoveToken[] that solves to the given scheme. Convert painted colors → face letters via scheme (center color of each face = that face's solved color). Validate then solve with a deterministic human method (beginner layer-by-layer) OR Kociemba-style search is too complex — prefer a robust approach: use known algorithm sequences per stage. If full solver is too large, implement: white cross, first layer corners, second layer edges, yellow cross, yellow face, final permute using standard beginner algorithms, working on the CubeEngine permutation model directly (manipulate cubie positions). Must be deterministic and terminate. Also handle "already solved" → empty solution. Invalid state (impossible cube) → throw/return error with Vietnamese message.
- App.tsx: add a "Giải theo màu" entry (button in practice view or its own small panel): opens FaceletEditor + scheme note; on "Giải" click → run solver, show solution moves text, then animate them sequentially via the existing Cube3DView turnQueue (applyMove); disable editor while animating; show progress "Đang giải: R U R' ...". Also "Áp dụng trạng thái đã tô lên khối 3D" button: set cube from painted state instantly (CubeSceneController has setState-like method — reuse applyStateValue path in App.tsx).
- Colors: palette = WCA_COLORS from src/cube3d/constants.ts.

## F2: Three.js orbit controls

- In src/cube3d/CubeSceneController.ts: add OrbitControls from 'three/addons/controls/OrbitControls.js'; enable damping; rotate camera by dragging empty canvas area; MUST NOT break: (a) pivot-group move animation, (b) click-vs-drag on canvas (do not add click handlers), (c) generation/dispose lifecycle, (d) reduced motion behavior. OrbitControls listens on renderer.domElement; our move animation rotates a pivot group, not the camera — compatible. Add guards: if OrbitControls import fails in tests (jsdom), wrap in try/catch. Persist nothing.

## Constraints (must keep verify green)

- npm run verify must pass: typecheck, lint, unit tests, integration (server), check:storage, build, E2E (playwright, webServer on 4173), verify:p1p2. If E2E breaks due to UI changes, fix the app (don't weaken tests except the storage test which already allows rubik-* keys).
- check:storage: any new localStorage usage must be in lines containing 'rubik-' (use the existing helpers).
- server.ts /api/state: do NOT add user data to localStorage; keymap is UI preference only — allowed.
- Tests: keep existing unit tests green; add unit tests for keymap lookup (moveForKey with custom map incl. WASDFX default + prime via shift) in tests/unit or wherever FacePad tests live. Solver: add a unit test solving a known scramble (applyMoves then solve → solved state; assert by applying solution with CubeEngine and isSolved).
- Write final summary: files changed, test results, any limitation.

Order: F1 first (small), then F3, then F2. Verify after each feature with `npx tsc --noEmit` and relevant unit tests. Do NOT touch F4 (learning content/videos). Do NOT run the full E2E suite repeatedly (slow) — run once at end if time permits; report honestly if a step failed.

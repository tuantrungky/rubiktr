# Opencode Task 1/3 — Foundation (shared engine + tests)

Read first:
- `/home/tpine/Documents/13-12-2026/rubik-trainer/SPEC.md` (full)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/DECISIONS.md`
- `/home/tpine/Documents/13-12-2026/rubik-trainer/PROMPT_AGY.md` (optional context)

You are the Foundation worker. Implement ONLY this phase. Do NOT implement UI/3D (`src/**`), backend (`server/**`), E2E (`tests/e2e/**`), or README/VERIFY/verify.sh (saq will do those). Write `STATUS.md` at the end.

## Scope — create
- `package.json` + `package-lock.json` (run `npm install`)
- `tsconfig.json`, `tsconfig.shared.json`, `tsconfig.server.json`, `vite.config.ts`, `index.html`, `.gitignore`, `vitest.config.ts` (if needed)
- `shared/types.ts`, `shared/notation.ts`, `shared/cubeEngine.ts`, `shared/scramble.ts`, `shared/stats.ts`, `shared/glossary.ts`, `shared/curriculum.ts`
- `scripts/check-no-browser-storage.mjs`
- `tests/unit/cubeEngine.test.ts`, `tests/unit/algorithms.test.ts`, `tests/unit/stats.test.ts`
- `STATUS.md` (final report; see Output)

Do NOT create `server/**`, `src/**` app files, `tests/e2e/**`, README/VERIFY/verify.sh. Do not add browser storage. No CDN/fonts/assets. No Express, no better-sqlite3. Use built-in `node:sqlite` later if needed; unit phase is pure.

Dependencies: react, react-dom, three; dev: typescript, vite, @vitejs/plugin-react, @types/react, @types/react-dom, @types/three, vitest, @playwright/test, eslint + typescript-eslint + globals + @eslint/js. Install them now. Do not download Playwright browsers; use system `/usr/bin/chromium` later via config.

## Non-negotiables
- `shared/cubeEngine.ts` is pure TypeScript, no DOM/Three.js. Full 3x3 state (54 facelets or equivalent). Support `U D L R F B`, `'`, `2`, middle `M E S`, wide `r l u d f b`, whole-cube `x y z`. All moves must be mathematically correct.
- Engine invariants: apply(M) x4 = solved; apply(M) then inverse = original; apply(M) twice = apply(M2); 50 random moves must not throw; axes/conventions exactly SPEC §8.2 (`R`/`U`/`F` negative, `L`/`D`/`B` positive; M/E/S as specified). Export a clear `AXIS_CONVENTION` for the 3D worker.
- Full 16-lesson curriculum (basic 7, intermediate 5, advanced 4) with Vietnamese titles/objectives/steps/tips/quiz and an algorithm library. Every algorithm declares `setupMoves` and `expectedCheck`. The SPEC's 2-Look OLL/PLL strings (including `f`, `r`, `M`, `E/S`) and basic algorithms must pass simulation tests.
- `scramble.ts`: 20 moves, valid notation, no consecutive same-axis turns (WCA-ish), deterministic seed support optional.
- `stats.ts`: Best, Mean, Ao5/Ao12 WCA with +2/DNF. One DNF in window -> DNF; >=2 DNF -> DNF/null. Round ms. Correct.
- No `localStorage`, `sessionStorage`, `indexedDB`, or `document.cookie` anywhere in shared/ or scripts. The check script must scan and return 0 matches.
- Tests must pass 100%; do not weaken tests. If a SPEC algorithm fails, investigate; if the SPEC string is wrong, add setupMoves or correct the algorithm and document in STATUS.md. The final app must use validated algorithms.
- Unit tests must cover: engine invariants and random sequences; all algorithms in the curriculum with their checks; scramble validity; stats Ao5/Ao12/+2/DNF and edge cases.
- Keep the file tree and names from SPEC §4/§3.3 for shared/. The 3D worker will consume `shared/cubeEngine.ts` and `shared/types.ts`; export clean types/functions (reset, applyMoves, isSolved, facelet helpers, check predicates).

## Verify (real, before summary)
Run and capture actual results:
1. `npm install`
2. `npm run typecheck:shared` (or `tsc -p tsconfig.shared.json --noEmit`) — exit 0
3. `npm run test:unit` — 100% pass; print counts
4. `node scripts/check-no-browser-storage.mjs` — 0 matches
5. A quick engine smoke: random 200 moves, apply inverse sequence returns to solved; report pass/fail.
If something fails, fix and rerun. Do not finish with failing tests. If blocked, write exact blocker in STATUS.md and stop (do not invent results).

## Output
- `STATUS.md`: files created, versions/commands, test counts, deviations, assumptions, open items for Phase 2/3.
- Final summary: concise, with exact test results, any failures/blockers, and what Phase 2/3 can rely on.
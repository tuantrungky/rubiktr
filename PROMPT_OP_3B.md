# Opencode Task 3b/3 — Three.js 3D cube controller + integration

Read first:
- `/home/tpine/Documents/13-12-2026/rubik-trainer/SPEC.md` (full, especially §7/§8/§9/§10)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/DECISIONS.md`
- `/home/tpine/Documents/13-12-2026/rubik-trainer/PROMPT_OP_3A.md` (it defines the `CubeViewport`/placeholder props and pages)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/shared/cubeEngine.ts` and `shared/types.ts` (foundation; do NOT modify `shared/**`)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/mwg_guidance.txt`

You own the 3D cube implementation and its integration into the pages. Do NOT modify `shared/**`, `server/**`, `tests/**` (saq writes E2E/docs), README/VERIFY/verify.sh. Do NOT write final E2E. Fix UI/3D issues you find in `src/cube3d/**` and the minimal page wiring in `src/pages/**`/`src/components/**` only if needed; report any cross-file issue instead of editing other workers' files.

Create/replace:
- `src/cube3d/constants.ts` (axis convention from SPEC §8.2: R/U/F negative, L/D/B positive, M/E/S, cubie sizes/colors/grid; export `AXIS_CONVENTION`)
- `src/cube3d/CubeSceneController.ts` (Three.js vanilla: renderer/scene/camera/OrbitControls, 26 cubies + black core, 1.0 grid/0.94 cubies, WCA colors, pivot groups, easeInOutCubic 380ms at 1x, snap to 90°/integer after tween, seek reset+instant, reduced motion 0 + 250ms highlight, pixelRatio <=2, context lost/fallback, dispose)
- `src/cube3d/CubeViewport.tsx` (real controller; expose the props OP_3a defined: face state/moves/labels/onMove/onReset/speed/reducedMotion/onError; optional dev-only `getFacelets`/`__rubikDebug` for smoke tests)
- `src/cube3d/CubeNetFallback2D.tsx` (2D net/fallback, accessible, no canvas)
- Integrate the real controller into lesson demos, practice/timer scramble preview, algorithm seek, settings/3D view reset; keep the 2D fallback when WebGL/context fails; ensure only one canvas is active and off-screen processing pauses (efficient background processing guidance; general 3D a11y/background guidance only — NO canvas-html/Origin Trial).
- The engine is authoritative: compute facelets via `shared/cubeEngine`/`shared/notation`; map cubies/faces consistently with the SPEC §8.2 axes. After moves, the 3D final cubie state must match the engine facelets; add a dev-only runtime assertion/debug hook and use it in a Playwright smoke (do not weaken the engine). Verify with a real Playwright smoke (system Chromium `/usr/bin/chromium`) through `/`, `/learn/basic-3-first-corners`, `/practice` Timer/Drill, and a seek/play/reset; check no console/page errors, no 5xx, 3D canvas visible/renders, responsive 390/768/1024/1440 no overflow, reduced motion works, offline banner if API down.
- Before 3D code, run pinned `modern-web-guidance` searches/retrieves for the relevant general 3D/canvas a11y/background/context guidance; do not use canvas-html/Origin Trial. Apply the UI pipeline: unslop snapshot, hallmark sloplint, design-taste gate on `dist/index.html`; fix FAIL/REFLEX; record counts/findings and the gate line.
- Verify with real commands: `npm install` if needed, `npm run typecheck`, `npm run lint`, `npm run build`, start server with temp DB, Playwright smoke, and the 3D/engine consistency check. Fix issues; do not stop with failing tests/build. If a shared/server bug blocks, write `BLOCKED.md` with exact command/output and stop; do not edit shared/server.

## Output
`STATUS.md`: files, build/typecheck/lint results, Playwright/3D smoke results, engine-vs-3D consistency evidence, UI pipeline counts/findings + gate line, deviations/assumptions, open items for saq/master. Final summary concise with real evidence and any blockers.
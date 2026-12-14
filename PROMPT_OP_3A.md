# Opencode Task 3a/3 — Frontend UI shell/pages/components (React + CSS)

Read first:
- `/home/tpine/Documents/13-12-2026/rubik-trainer/SPEC.md` (full, especially §3/§5/§9/§10)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/DECISIONS.md`
- `/home/tpine/Documents/13-12-2026/rubik-trainer/mwg_guidance.txt`
- `/home/tpine/Documents/13-12-2026/rubik-trainer/PROMPT_OP_2.md` (backend contract; it may still be running/available — do not modify `server/**`)

You own the frontend UI: React + TypeScript + Vite + CSS. Backend/shared are not yours. Do NOT modify `shared/**`, `server/**`, `scripts/gen-cert.sh`, `tests/**` (saq writes E2E/docs). Do NOT write README/VERIFY/verify.sh (saq). Write `STATUS.md` at the end. Sequential: this phase may run after OP_2; if backend APIs are missing, implement against the SPEC contract and report, do not edit server files.

Create:
- `src/main.tsx`, `src/App.tsx`, `src/api/client.ts`, `src/context/AppDataContext.tsx`, `src/vite-env.d.ts`
- `src/cube3d/CubeViewport.tsx` + `src/cube3d/CubeNetFallback2D.tsx` — minimal placeholder now (2D net/flat view with the same props the pages need); OP_3b replaces with Three.js real controller. Do not implement the full Three.js controller here.
- `src/components/AppLayout.tsx`, `OfflineBanner.tsx`, `CubeControls.tsx`, `AlgorithmChips.tsx`, `GlossaryPopover.tsx`, `StarRating.tsx`, `TrendChartSvg.tsx`
- `src/pages/HomePage.tsx`, `LearnPage.tsx`, `LessonDetailPage.tsx`, `PracticePage.tsx`, `DrillTab.tsx`, `TimerTab.tsx`, `TipsTab.tsx`, `StatsPage.tsx`
- `src/styles/tokens.css`, `global.css`, `layout.css`, `components.css`
- Any small supporting `src/**` needed for the UI; keep the SPEC file tree/name if possible.

UI/UX requirements (SPEC §9/§10): Vietnamese, kid-friendly under-15, large touch targets >=44/48px, high contrast AA, mobile-first responsive at 390/768/1024/1440, no horizontal overflow, container max ~1240, bottom nav mobile/top nav desktop, cards/bento/glass only where useful, calm palette, system fonts, no external CDN/fonts/assets. Pages: Home (hero, streak/quick start, last lesson, stats snapshot), Learn (3 stages/16 lessons, progress/stars), LessonDetail (objectives, steps, demo cube, algorithm chips with seek, quiz 1–3 stars, practice CTA), Practice with Drill/Timer/Tips tabs, Stats (Best/Mean/Ao5/Ao12/Mean, recent trend, history table responsive, drill summary, total/max stars). Implement API-backed profile/stats/progress/attempts/drills/settings via `api/client.ts` + `AppDataContext`; reload persistence from SQLite; offline banner with retry; no browser storage. Timer: scramble via shared/scramble, 3D preview, hold/tap, stop, +2/DNF/reset, record; Drill: algorithm selection, reps 5/10/15, per-rep timer, best/avg, save/stars. Quiz: 1–3 questions per lesson, save max stars/best. Settings/profile rename/emoji, reduced motion, face labels, sound (Web Audio default off; no assets), timer hold/tap, animation speed; state via API. 3D placeholder must expose the props the pages need (face state / moves / labels / onMove / onReset / speed / reducedMotion / onError) so OP_3b can swap in the real controller.

Before UI code: run the pinned `modern-web-guidance` CLI (e.g. `~/.local/bin/modern-web-guidance search ...` / `retrieve ...`) for the patterns you need; `mwg_guidance.txt` is pre-retrieved. Do NOT use canvas-html / expose-canvas-content-to-browser-features (Origin Trial) — standard Three.js/WebGL only. Apply relevant guides (responsive tables, accessible dialogs/light dismiss, motion/reduced motion, forms/settings, tabs/navbar, focus visible, timer/elapsed time, 3D a11y/background/context general guidance). Use native `<dialog>`/popover where appropriate, semantic tables with `<th scope>`, visible focus, `aria-live` for steps/results, `prefers-reduced-motion`, OS text scale. No console errors, no overflow.

Verify with real commands (fix until green):
1. `npm install` if needed; `npm run typecheck` (or a UI-only typecheck that includes `src/**`) — exit 0.
2. `npm run lint` — 0 errors.
3. `npm run build` — `dist/` produced, exit 0.
4. Start the server (`npm start`) with a temp DB/static if needed; run a one-off Playwright smoke with system Chromium (`/usr/bin/chromium`) through `/`, `/learn`, `/learn/basic-3-first-corners`, `/practice` (Drill/Timer/Tips), `/stats`; check console/page errors, HTTP 5xx, key flows (lesson progress save/reload, quiz star, timer record if practical, drill save if practical, offline banner, reduced motion), and viewport 390/768/1024/1440 (`scrollWidth <= innerWidth`). Do not write final `tests/e2e/app.spec.ts`; saq does that. A one-off script outside `tests/` is fine.
5. UI pipeline: run `~/.hermes/skills/unslop/scripts/snapshot.mjs` on the built page, then `hallmark sloplint` on source and `design-taste gate` on `dist/index.html`; fix FAIL/REFLEX issues, record counts and findings. The gate line is required in the report.

## Output
`STATUS.md`: files, build/typecheck/lint/test results, Playwright smoke results, UI pipeline counts/findings, deviations/assumptions, open items for OP_3b/saq/master. Final summary concise, with real evidence and any blockers. Do not claim "OK" without commands/output.
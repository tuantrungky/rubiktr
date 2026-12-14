# Opencode Task 2/3 — Backend (HTTPS + SQLite + REST API)

Read first:
- `/home/tpine/Documents/13-12-2026/rubik-trainer/SPEC.md` (full, especially §3/§4/§6/§12)
- `/home/tpine/Documents/13-12-2026/rubik-trainer/DECISIONS.md`
- `/home/tpine/Documents/13-12-2026/rubik-trainer/PROMPT_OP_1.md`

Foundation (Phase 1) is expected to provide `shared/types.ts`, `shared/notation.ts`, `shared/cubeEngine.ts`, `shared/scramble.ts`, `shared/stats.ts`, `shared/glossary.ts`, `shared/curriculum.ts`. Do NOT modify `shared/**` unless a blocker is severe and documented in `BLOCKED.md`; if blocked, write the exact issue and stop. Do NOT implement UI/3D (`src/**`), E2E (`tests/e2e/**`), README/VERIFY/verify.sh (saq does those). Sequential worker: your files are `server/**`, `scripts/gen-cert.sh`, `tests/integration/**`, and any missing backend script/docs entry. If you must update `package.json` scripts, do it coherently and report it; OP_3 may still need a frontend script later.

## Scope — create
- `server/index.ts` (HTTPS server, routes, graceful shutdown), `server/config.ts`, `server/db.ts`, `server/migrations.ts`, `server/validation.ts`, `server/routes.ts`, `server/static.ts`
- `scripts/gen-cert.sh` (self-signed cert, SAN localhost + 127.0.0.1, optional LAN_IP; outputs `certs/dev.crt`/`dev.key`; idempotent-ish)
- `tests/integration/api-sqlite.test.ts`
- Update `package.json` scripts: `start` = run compiled server (`node dist-server/server/index.js`), `build:server` = `tsc -p tsconfig.server.json`, `test:integration`, `gen-cert`; keep/avoid changing OP_1 scripts unless needed. The final `npm run build` (frontend) is OP_3's concern; your server must work with a `dist/` built by OP_3 or a temp static dir in tests.

Requirements:
- Node 26 `https` + built-in `node:sqlite` (`DatabaseSync`). SQLite file default `data/rubik-trainer.sqlite`; WAL, `PRAGMA foreign_keys=ON`, `busy_timeout=5000`; prepared statements and parameterized SQL only; migrations with `user_version`; seed profile `default` and app_state defaults: `reduced_motion=false`, `animation_speed=1`, `show_face_labels=false`, `timer_hold_mode='hold'`, `sound_enabled=false`, `last_lesson_id='basic-1-notation'`.
- HTTPS on `127.0.0.1:8443` by default; env `HOST`, `PORT`, `DB_PATH`, `CERT_PATH`, `KEY_PATH`, `STATIC_DIR`, `SCHEMA_VERSION`. Graceful shutdown on SIGINT/SIGTERM.
- Static server: serve `dist/` safely (reject `..`, absolute paths, symlinks outside root), correct MIME, no directory listing, SPA fallback for GET/HEAD non-`/api` routes to `index.html`; do not intercept `/api/*`.
- REST exactly per SPEC §6: `GET /api/health`; `GET|PATCH /api/profile`; `GET|POST /api/attempts`; `PATCH|DELETE /api/attempts/:id`; `GET|POST /api/drills`; `GET|PUT /api/progress/:lessonId`; `GET /api/stats`; `GET|PUT /api/state/:key`. JSON UTF-8; validation errors `{error, code}` 400; unknown route 404; correct 201/200. Use shared modules for notation/scramble/stats/curriculum/types. Server-side validation; recompute `effectiveMs` (+2 = +2000, DNF = null); progress max stars/best quiz stars; state whitelist; pagination `limit <= 200`; DELETE returns 204; CORS not required (single origin).
- `GET /api/stats`: totalSolves, validSolves, bestMs, meanMs, currentAo5Ms/bestAo5Ms/currentAo12Ms/bestAo12Ms (null when insufficient/DNF), totalStars/maxStars, lessonsCompleted/totalLessons, totalDrillReps, recentTrend, drillSummary. Use shared/stats for Ao5/Ao12; document interpretation in a comment. Keep response shape per SPEC §6.2/§6.5.
- Integration test: temp DB + temp static dir; start the HTTPS server on an ephemeral port using the generated self-signed cert (or a test-safe HTTP mode only if documented; prefer HTTPS with `rejectUnauthorized: false` in the test helper); exercise health, profile patch, attempts POST/PATCH/DELETE, drills, progress upsert/max stars, state whitelist/validation, 404/validation, static SPA fallback, and persistence after restart. Use a helper that disables cert verification only in the test; do not weaken production code. Run `npm run test:integration` and ensure pass.
- Verify with real commands: `npm install` if needed, `npm run typecheck:server`, `npm run test:integration`, `npm run gen-cert`, then `curl -k https://127.0.0.1:8443/api/health` (start server with temp DB/static if needed) and a POST/PATCH smoke. Fix issues; do not stop with failing tests. If a shared/backend blocker remains, write `BLOCKED.md` with exact command/output and stop.
- Do not use Express, better-sqlite3, or browser storage. Do not write README/VERIFY/verify.sh.

## Output
`STATUS.md` (or append a Phase 2 section if it exists): files, scripts, commands, exact test counts/results, any deviations/assumptions, open items for OP_3/saq. Final summary: concise, with pass/fail and evidence.
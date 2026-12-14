#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

step() { printf '\n== %s ==\n' "$1"; }

step typecheck
npm run typecheck

step lint
npm run lint

step test:unit
npm run test:unit

step test:integration
npm run test:integration

step check:storage
npm run check:storage

step build
npm run build

step test:e2e
npm run test:e2e

step verify:p1p2
npm run verify:p1p2

printf '\nPASS: gate P0/P1/P2 xanh.\n'
# ARCHITECTURE — Rubik Trainer

## Tổng quan module

```
┌─────────────────────────────────────────────────────┐
│                    Browser (client)                  │
│  ┌─────────────┐   ┌──────────────────────────┐     │
│  │  React 19   │   │  Three.js CubeScene      │     │
│  │  UI (pages/ │◄──►  Controller (cube3d/)    │     │
│  │  components)│   │  - 26 cubies + core      │     │
│  └──────┬──────┘   │  - PivotGroup rotation   │     │
│         │          │  - OrbitControls         │     │
│         │          └────────────┬─────────────┘     │
│         │                       │ applyMove()       │
│  ┌──────▼───────────────────────▼─────────────┐     │
│  │        shared/ (engine thuần TS)           │     │
│  │  cubeEngine.ts  — trạng thái 54 sticker    │     │
│  │  notation.ts    — parseMoves/serialize     │     │
│  │  stats.ts       — Ao5/Ao100/Mean (WCA)     │     │
│  └──────┬─────────────────────────────────────┘     │
└─────────┼───────────────────────────────────────────┘
          │ fetch /api/* (HTTPS nội bộ)
┌─────────▼───────────────────────────────────────────┐
│              Node.js 26 server (Phase 3)            │
│  https + node:sqlite (DatabaseSync)                 │
│  - solves, profiles, app_state, curriculum progress │
└─────────────────────────────────────────────────────┘
```

## Luồng dữ liệu (move → render)

1. User bấm move (hoặc scramble) → `parseMoves(str)` từ `shared/notation.ts`
2. `applyMoves(cube, moves)` trong `shared/cubeEngine.ts` cập nhật trạng thái 54 sticker
3. `CubeSceneController.applyMove(move)` animate lớp tương ứng (PivotGroup, 380ms)
4. React UI cập nhật (history, timer, stats)

**Nguyên tắc:** engine là nguồn thật (source of truth). 3D chỉ là view — mỗi move engine apply phải được controller animate y hệt, snap ma trận chính xác sau mỗi bước.

## Quyết định kỹ thuật (từ DECISIONS.md)

| Quyết định | Giá trị | Lý do |
|------------|---------|-------|
| Màu WCA | U=#FACC15, D=#F8FAFC, F=#16A34A, B=#2563EB, R=#DC2626, L=#F97316 | Chuẩn quốc tế, dễ phân biệt |
| Animation | 380ms mặc định, speeds [0.5, 1, 1.5, 2] | Mượt mà, kid-friendly |
| Reduced motion | Highlight 250ms, không xoay | Tiếp cận (accessibility) |
| Lưu trữ | SQLite server, KHÔNG localStorage | Hard constraint SPEC |
| HTTPS | 127.0.0.1:8443 nội bộ, không public | Bảo mật LAN |
| Âm thanh | Web Audio nhẹ, mặc định TẮT | Không phụ thuộc file ngoài |
| Nhãn mặt 3D | Toggle, mặc định BẬT ở bài basic-1-notation | Pedagogical |

## Các phase triển khai

| Phase | Phạm vi | Trạng thái |
|-------|---------|-----------|
| 1 | Foundation: tsconfig, build, WCA stats fix, React 19 mount | ✅ Xong |
| 2 | Core 3D Engine: cube3d refactor, components tách, engine↔3D sync | ✅ Xong |
| 3 | Server: Node.js HTTPS + node:sqlite API (solves, stats, progress) | ✅ Xong |
| 4 | Frontend đầy đủ: giáo trình 16 bài, timer drill, thống kê | ⏳ |
| 5 | Responsive polish + E2E (Playwright) | ⏳ |

## Quy ước code

- **TypeScript strict** everywhere (`noEmit`, target ES2022, jsx react-jsx)
- **Không dùng** any/escape hatch trong shared/
- **CSS thuần** theo tokens (design system tối thiểu: màu, spacing, radius)
- **Test**: Vitest, unit tests trong `tests/unit/` — engine, stats, notation, scramble
- **Worker discipline**: 1 file = 1 owner, không 2 worker cùng sửa 1 file
import { describe, expect, it } from 'vitest'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import {
  createPaintHistory,
  pushPaintSnapshot,
  redoPaintSnapshot,
  undoPaintSnapshot,
} from '../../src/hooks/usePaintHistory'
import {
  CENTER_LOCKED_MESSAGE,
  EMPTY,
  applyPaintAction,
  countColors,
  countFaceFilled,
  encodeStickers,
  findOtherCenterWithColor,
  getDuplicateCenterMessage,
  getPaintDiagnostics,
  isCenterIndex,
  isSolvedState,
  parseStickers,
  validateCenterScheme,
} from '../../src/utils/faceletModel'

describe('faceletModel', () => {
  it('parseStickers / encodeStickers round-trip và xử lý dấu chấm', () => {
    expect(encodeStickers(parseStickers(SOLVED_STATE_STRING))).toBe(SOLVED_STATE_STRING)

    const partial = `${EMPTY.repeat(9)}${SOLVED_STATE_STRING.slice(9)}`
    const parsed = parseStickers(partial)
    expect(parsed.slice(0, 9).every((c) => c === null)).toBe(true)
    expect(parsed[9]).toBe('R')
    expect(encodeStickers(parsed)).toBe(partial)
  })

  it('countColors, countFaceFilled và getPaintDiagnostics báo đúng trạng thái', () => {
    const solvedDiag = getPaintDiagnostics(SOLVED_STATE_STRING)
    expect(solvedDiag.emptyCount).toBe(0)
    expect(solvedDiag.centerError).toBeNull()
    expect(solvedDiag.nextIncompleteFace).toBeNull()
    expect(solvedDiag.counts).toEqual({ U: 9, R: 9, F: 9, D: 9, L: 9, B: 9 })
    expect(solvedDiag.faceCounts).toEqual({ U: 9, R: 9, F: 9, D: 9, L: 9, B: 9 })

    const partial = `${EMPTY.repeat(3)}${SOLVED_STATE_STRING.slice(3)}`
    const partialDiag = getPaintDiagnostics(partial)
    expect(partialDiag.emptyCount).toBe(3)
    expect(partialDiag.faceCounts.U).toBe(6)
    expect(partialDiag.nextIncompleteFace).toBe('U')
    expect(countFaceFilled(parseStickers(partial)).R).toBe(9)
    expect(countColors(parseStickers(partial)).U).toBe(6)
  })

  it('khóa tâm chặn sửa 6 ô tâm (4, 13, 22, 31, 40, 49) và cho phép khi mở khóa', () => {
    for (const idx of [4, 13, 22, 31, 40, 49]) {
      expect(isCenterIndex(idx)).toBe(true)
    }
    expect(isCenterIndex(0)).toBe(false)

    const stickers = parseStickers(SOLVED_STATE_STRING)
    const counts = countColors(stickers)

    const lockedResult = applyPaintAction({
      stickers,
      counts,
      index: 4,
      tool: 'erase',
      lockCenters: true,
    })
    expect(lockedResult.changed).toBe(false)
    expect(lockedResult.error).toBe(CENTER_LOCKED_MESSAGE)
    expect(lockedResult.nextState).toBe(SOLVED_STATE_STRING)

    const unlockedResult = applyPaintAction({
      stickers,
      counts,
      index: 4,
      tool: 'erase',
      lockCenters: false,
    })
    expect(unlockedResult.changed).toBe(true)
    expect(unlockedResult.error).toBeNull()
    expect(unlockedResult.nextState[4]).toBe(EMPTY)
    expect(validateCenterScheme(unlockedResult.nextState)).toMatch(/tâm/)
  })

  it('tôn trọng giới hạn tối đa 9 viên mỗi màu (tính cả viên tâm)', () => {
    const partial = `.${SOLVED_STATE_STRING.slice(1)}`
    const stickers = parseStickers(partial)
    const counts = countColors(stickers)
    const res = applyPaintAction({
      stickers,
      counts,
      index: 0,
      tool: 'R',
      lockCenters: false,
    })
    expect(res.changed).toBe(false)
    expect(res.error).toMatch(/9 viên/)
  })

  it('tô viên tâm: cho phép màu chưa dùng, chặn màu trùng tâm khác, tẩy giúp giải phóng màu', () => {
    const emptyState = EMPTY.repeat(54)
    const emptyStickers = parseStickers(emptyState)

    // Tô tâm U (4) bằng Xanh lá (F) trên bảng trống -> hợp lệ
    const first = applyPaintAction({
      stickers: emptyStickers,
      counts: countColors(emptyStickers),
      index: 4,
      tool: 'F',
    })
    expect(first.changed).toBe(true)
    expect(first.error).toBeNull()
    expect(first.nextState[4]).toBe('F')

    // Tô tâm U (4) lại bằng chính màu F -> no-op
    const s1 = parseStickers(first.nextState)
    const sameColor = applyPaintAction({
      stickers: s1,
      counts: countColors(s1),
      index: 4,
      tool: 'F',
    })
    expect(sameColor.changed).toBe(false)
    expect(sameColor.error).toBeNull()

    // Tô tâm F (22) bằng Xanh lá (F) đang ở tâm U -> bị chặn
    expect(findOtherCenterWithColor(s1, 22, 'F')).toBe(4)
    const duplicate = applyPaintAction({
      stickers: s1,
      counts: countColors(s1),
      index: 22,
      tool: 'F',
    })
    expect(duplicate.changed).toBe(false)
    expect(duplicate.nextState).toBe(first.nextState)
    expect(duplicate.error).toBe(getDuplicateCenterMessage('F'))
    expect(duplicate.error).toBe('Màu Xanh lá đã dùng ở viên tâm khác — chọn màu khác.')

    // Tẩy tâm U (4) -> giải phóng màu F
    const erased = applyPaintAction({
      stickers: s1,
      counts: countColors(s1),
      index: 4,
      tool: 'erase',
    })
    expect(erased.changed).toBe(true)
    expect(erased.error).toBeNull()
    expect(erased.nextState[4]).toBe(EMPTY)

    // Bây giờ tâm F (22) tô Xanh lá (F) được
    const s2 = parseStickers(erased.nextState)
    const freed = applyPaintAction({
      stickers: s2,
      counts: countColors(s2),
      index: 22,
      tool: 'F',
    })
    expect(freed.changed).toBe(true)
    expect(freed.error).toBeNull()
    expect(freed.nextState[22]).toBe('F')

    // Kiểm tra trên khối solved: chặn trùng tâm F ngay cả khi count F đang = 9
    const solvedStickers = parseStickers(SOLVED_STATE_STRING)
    const dupSolved = applyPaintAction({
      stickers: solvedStickers,
      counts: countColors(solvedStickers),
      index: 4,
      tool: 'F',
    })
    expect(dupSolved.changed).toBe(false)
    expect(dupSolved.error).toBe('Màu Xanh lá đã dùng ở viên tâm khác — chọn màu khác.')
  })

  it('isSolvedState chấp nhận sơ đồ tâm tùy chỉnh hợp lệ và từ chối bảng lỗi/trộn', () => {
    expect(isSolvedState(SOLVED_STATE_STRING)).toBe(true)

    // Sơ đồ hợp lệ tùy chỉnh: đổi chỗ mặt U (Vàng) và D (Trắng)
    const customValid =
      'D'.repeat(9) +
      'R'.repeat(9) +
      'F'.repeat(9) +
      'U'.repeat(9) +
      'L'.repeat(9) +
      'B'.repeat(9)
    expect(customValid).not.toBe(SOLVED_STATE_STRING)
    expect(isSolvedState(customValid)).toBe(true)

    // Bảng trống / thiếu ô
    expect(isSolvedState(EMPTY.repeat(54))).toBe(false)
    expect(isSolvedState(`.${SOLVED_STATE_STRING.slice(1)}`)).toBe(false)

    // Mặt bị trộn màu
    const mixed = [...SOLVED_STATE_STRING]
    ;[mixed[0], mixed[9]] = [mixed[9], mixed[0]]
    expect(isSolvedState(mixed.join(''))).toBe(false)

    // 6 mặt đồng màu nhưng 2 tâm trùng nhau
    const dupCenters =
      'U'.repeat(9) +
      'R'.repeat(9) +
      'F'.repeat(9) +
      'U'.repeat(9) +
      'L'.repeat(9) +
      'B'.repeat(9)
    expect(isSolvedState(dupCenters)).toBe(false)

    // Chuỗi sai độ dài hoặc ký tự không hợp lệ
    expect(isSolvedState(SOLVED_STATE_STRING.slice(0, 53))).toBe(false)
    expect(isSolvedState(`X${SOLVED_STATE_STRING.slice(1)}`)).toBe(false)
  })
})

describe('paintHistory (undo/redo bounded stack)', () => {
  it('hoàn tác/làm lại được thao tác tô và tẩy viên tâm', () => {
    const stickers0 = parseStickers(SOLVED_STATE_STRING)
    const erased = applyPaintAction({
      stickers: stickers0,
      counts: countColors(stickers0),
      index: 4,
      tool: 'erase',
    })
    let h = createPaintHistory(SOLVED_STATE_STRING, 30)
    h = pushPaintSnapshot(h, erased.nextState)
    expect(h.present[4]).toBe(EMPTY)

    h = undoPaintSnapshot(h)
    expect(h.present).toBe(SOLVED_STATE_STRING)

    h = redoPaintSnapshot(h)
    expect(h.present[4]).toBe(EMPTY)
  })
  it('push, undo, redo và xóa nhánh future khi có chỉnh sửa mới', () => {
    let h = createPaintHistory('A', 30)
    h = pushPaintSnapshot(h, 'B')
    h = pushPaintSnapshot(h, 'B') // bỏ qua trùng liên tiếp
    h = pushPaintSnapshot(h, 'C')
    expect(h.present).toBe('C')
    expect(h.past).toEqual(['A', 'B'])

    h = undoPaintSnapshot(h)
    expect(h.present).toBe('B')
    expect(h.future).toEqual(['C'])

    h = redoPaintSnapshot(h)
    expect(h.present).toBe('C')
    expect(h.future).toEqual([])

    h = undoPaintSnapshot(h)
    h = pushPaintSnapshot(h, 'D')
    expect(h.present).toBe('D')
    expect(h.future).toEqual([])
  })

  it('giữ tối đa 30 snapshot gần nhất', () => {
    let h = createPaintHistory('s0', 30)
    for (let i = 1; i <= 40; i += 1) {
      h = pushPaintSnapshot(h, `s${i}`)
    }
    expect(h.present).toBe('s40')
    expect(h.past.length).toBe(30)
    expect(h.past[0]).toBe('s10')
  })
})

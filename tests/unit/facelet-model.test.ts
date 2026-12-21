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
  getPaintDiagnostics,
  isCenterIndex,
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

  it('tôn trọng giới hạn tối đa 9 viên mỗi màu', () => {
    const partial = `.${SOLVED_STATE_STRING.slice(1)}`
    const stickers = parseStickers(partial)
    const counts = countColors(stickers)
    const res = applyPaintAction({
      stickers,
      counts,
      index: 0,
      tool: 'R',
      lockCenters: true,
    })
    expect(res.changed).toBe(false)
    expect(res.error).toMatch(/9 viên/)
  })
})

describe('paintHistory (undo/redo bounded stack)', () => {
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

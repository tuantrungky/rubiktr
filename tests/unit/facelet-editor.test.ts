import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import FaceletEditor, {
  FaceletEditor as NamedFaceletEditor,
  validateCenterScheme,
} from '../../src/components/FaceletEditor'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'

describe('FaceletEditor render', () => {
  it('render 6 mặt × 9 ô = 54 sticker, đủ palette, nút Giải và Về Solved', () => {
    expect(NamedFaceletEditor).toBe(FaceletEditor)
    const html = renderToStaticMarkup(
      createElement(FaceletEditor, { onChange: vi.fn(), onSolve: vi.fn() }),
    )
    expect((html.match(/data-sticker-index=/g) ?? []).length).toBe(54)
    for (const label of ['U (Trên)', 'R (Phải)', 'F (Trước)', 'D (Dưới)', 'L (Trái)', 'B (Sau)']) {
      expect(html).toContain(label)
    }
    for (const name of ['Vàng', 'Trắng', 'Cam', 'Đỏ', 'Xanh lá', 'Xanh dương']) {
      expect(html).toContain(name)
    }
    expect(html).toContain('>9/9</span>')
    expect(html).toContain('>Giải</button>')
    expect(html).toContain('>Về Solved</button>')
  })

  it('disabled khóa toàn bộ nút tô màu và nút hành động', () => {
    const html = renderToStaticMarkup(
      createElement(FaceletEditor, {
        onChange: vi.fn(),
        onSolve: vi.fn(),
        disabled: true,
      }),
    )
    const stickers = html.match(/class="facelet-sticker[^>]*>|<button[^>]*class="facelet-sticker[^"]*"[^>]*>/g) ?? []
    expect(stickers.length).toBe(54)
    for (const button of stickers) expect(button).toContain('disabled=""')
    expect(html).toContain('disabled=""')
  })
})

describe('validateCenterScheme', () => {
  it('chấp nhận 6 tâm khác nhau và từ chối cặp đối diện trùng màu', () => {
    expect(validateCenterScheme(SOLVED_STATE_STRING)).toBeNull()

    const duplicate = [...SOLVED_STATE_STRING]
    ;[duplicate[4], duplicate[27]] = [duplicate[27], duplicate[4]]
    expect(validateCenterScheme(duplicate.join(''))).toMatch(/đối diện/)

    const unpainted = [...SOLVED_STATE_STRING]
    unpainted[4] = '.'
    expect(validateCenterScheme(unpainted.join(''))).toMatch(/tâm/)
  })
})

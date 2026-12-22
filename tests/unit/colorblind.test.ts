import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import CubeNet2D from '../../src/components/CubeNet2D'
import FacePad from '../../src/components/FacePad'
import { COLORBLIND_SYMBOLS, WCA_COLORS } from '../../src/cube3d/constants'

describe('COLORBLIND_SYMBOLS', () => {
  it('có đủ 6 ký hiệu chuẩn U D F B R L duy nhất và không rỗng cho 6 màu WCA', () => {
    const colorKeys = Object.keys(WCA_COLORS)
    const symbolKeys = Object.keys(COLORBLIND_SYMBOLS)
    expect(symbolKeys.sort()).toEqual([...colorKeys].sort())

    const values = Object.values(COLORBLIND_SYMBOLS)
    expect(values).toHaveLength(6)
    for (const value of values) {
      expect(typeof value).toBe('string')
      expect(value.trim().length).toBeGreaterThan(0)
    }
    expect(new Set(values).size).toBe(6)
    expect(COLORBLIND_SYMBOLS).toEqual({
      U: 'U',
      D: 'D',
      F: 'F',
      B: 'B',
      R: 'R',
      L: 'L',
    })
  })
})

describe('CubeNet2D colorBlindMode', () => {
  it('ẩn ký hiệu màu khi colorBlindMode=false và giữ nguyên nhãn tâm mặc định', () => {
    const html = renderToStaticMarkup(
      createElement(CubeNet2D, {
        stateString: SOLVED_STATE_STRING,
        mode: 'paint',
        colorBlindMode: false,
      }),
    )
    expect(html).toContain('data-colorblind="false"')
    expect(html.match(/class="cube-net-colorblind-badge"/g) ?? []).toHaveLength(0)
    expect(html.match(/class="cube-net-center-label"/g) ?? []).toHaveLength(6)
    expect(html.match(/palette-color is-colorblind/g) ?? []).toHaveLength(0)
  })

  it('hiện đủ 54 ký hiệu trên 54 sticker và 6 ký hiệu trên palette khi colorBlindMode=true', () => {
    const html = renderToStaticMarkup(
      createElement(CubeNet2D, {
        stateString: SOLVED_STATE_STRING,
        mode: 'paint',
        colorBlindMode: true,
      }),
    )
    expect(html).toContain('data-colorblind="true"')
    const badges = html.match(/class="cube-net-colorblind-badge"[^>]*>([UDFBRL])<\/span>/g) ?? []
    expect(badges).toHaveLength(54)

    const paletteSymbols =
      html.match(/class="palette-color is-colorblind"[^>]*>([UDFBRL])<\/span>/g) ?? []
    expect(paletteSymbols).toHaveLength(6)
    for (const symbol of Object.values(COLORBLIND_SYMBOLS)) {
      expect(paletteSymbols.some((entry) => entry.includes(`>${symbol}<`))).toBe(true)
    }
  })

  it('giữ cả dấu ? uncertain và ký hiệu màu cùng tồn tại mà không bỏ sót ô nào', () => {
    const uncertain = new Set<number>([0, 4, 20])
    const html = renderToStaticMarkup(
      createElement(CubeNet2D, {
        stateString: SOLVED_STATE_STRING,
        mode: 'paint',
        colorBlindMode: true,
        uncertainIndices: uncertain,
      }),
    )
    expect(html.match(/class="cube-net-colorblind-badge"/g) ?? []).toHaveLength(54)
    expect(html.match(/class="cube-net-uncertain-badge"/g) ?? []).toHaveLength(3)
  })

  it('không gắn badge ký hiệu cho ô chưa tô (.)', () => {
    const partial = `.${SOLVED_STATE_STRING.slice(1)}`
    const html = renderToStaticMarkup(
      createElement(CubeNet2D, {
        stateString: partial,
        mode: 'paint',
        colorBlindMode: true,
      }),
    )
    expect(html.match(/class="cube-net-colorblind-badge"/g) ?? []).toHaveLength(53)
  })
})

describe('FacePad colorBlindMode', () => {
  it('hiện ký hiệu U D F B R L trên 12 nút ở cả mode full và strip khi bật', () => {
    const offFull = renderToStaticMarkup(
      createElement(FacePad, { onFaceMove: vi.fn(), colorBlindMode: false }),
    )
    expect(offFull.match(/face-pad-dot is-colorblind/g) ?? []).toHaveLength(0)

    const onFull = renderToStaticMarkup(
      createElement(FacePad, { onFaceMove: vi.fn(), colorBlindMode: true }),
    )
    expect(onFull.match(/face-pad-dot is-colorblind/g) ?? []).toHaveLength(12)
    for (const symbol of Object.values(COLORBLIND_SYMBOLS)) {
      expect(onFull).toContain(`data-symbol="${symbol}"`)
    }

    const onStrip = renderToStaticMarkup(
      createElement(FacePad, { mode: 'strip', onFaceMove: vi.fn(), colorBlindMode: true }),
    )
    expect(onStrip.match(/face-pad-dot is-colorblind/g) ?? []).toHaveLength(12)
  })
})

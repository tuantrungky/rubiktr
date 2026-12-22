import { describe, expect, it } from 'vitest'
import { createSolvedCube, FACELET_GEOMETRY, SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import {
  classifyCubeFromLab,
  deltaE,
  rgbToLab,
  sampleFaceGrid,
  type LabColor,
} from '../../src/camera/colorClassifier'
import {
  CAMERA_FACE_BASIS,
  SCAN_ORDER,
  assembleFacesToCanonical,
} from '../../src/camera/orientationGuide'
import { WCA_COLORS } from '../../src/cube3d/constants'
import { FACE_ORDER, type FaceLetter } from '../../src/utils/faceletModel'

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function makeSyntheticFaceImage(
  cellColors: readonly [number, number, number][],
  options: { size?: number; borderColor?: [number, number, number]; glareCell?: number; glareFraction?: number } = {},
): { data: Uint8ClampedArray; width: number; height: number } {
  const size = options.size ?? 90
  const data = new Uint8ClampedArray(size * size * 4)
  const cellSize = size / 3
  const border = options.borderColor ?? [15, 15, 20]

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const col = Math.min(2, Math.floor(x / cellSize))
      const row = Math.min(2, Math.floor(y / cellSize))
      const cellIdx = row * 3 + col
      const localX = (x - col * cellSize) / cellSize
      const localY = (y - row * cellSize) / cellSize

      const inBorder = localX < 0.15 || localX > 0.85 || localY < 0.15 || localY > 0.85
      let rgb = inBorder ? border : cellColors[cellIdx]

      if (!inBorder && options.glareCell === cellIdx) {
        const gf = options.glareFraction ?? 0.15
        if (localX > 0.3 && localX < 0.3 + gf && localY > 0.3 && localY < 0.7) {
          rgb = [255, 255, 255]
        }
      }

      const off = (y * size + x) * 4
      data[off] = rgb[0]
      data[off + 1] = rgb[1]
      data[off + 2] = rgb[2]
      data[off + 3] = 255
    }
  }
  return { data, width: size, height: size }
}

describe('rgbToLab & deltaE', () => {
  it('tính Lab hợp lệ và sắp xếp khoảng cách màu trực giác', () => {
    const red = rgbToLab(...hexToRgb(WCA_COLORS.R))
    const orange = rgbToLab(...hexToRgb(WCA_COLORS.L))
    const blue = rgbToLab(...hexToRgb(WCA_COLORS.B))
    const white = rgbToLab(...hexToRgb(WCA_COLORS.D))

    expect(white[0]).toBeGreaterThan(95)
    expect(deltaE(red, orange)).toBeLessThan(deltaE(red, blue))
    expect(deltaE(red, red)).toBe(0)
  })
})

describe('sampleFaceGrid', () => {
  it('bỏ qua viền nhựa đen ngoài rìa và loại đốm chói nhẹ bằng trimmed median', () => {
    const green = hexToRgb(WCA_COLORS.F)
    const cells = Array.from({ length: 9 }, () => green)
    const img = makeSyntheticFaceImage(cells, {
      borderColor: [5, 5, 5],
      glareCell: 4,
      glareFraction: 0.08, // nhỏ hơn 20% vùng lõi nên trimmed median loại sạch
    })
    const res = sampleFaceGrid(img)
    const greenLab = rgbToLab(...green)
    expect(deltaE(res.samples[4], greenLab)).toBeLessThan(2)
    expect(res.warning).toBeNull()
  })

  it('không báo chói giả với mặt Trắng WCA sạch', () => {
    const white = hexToRgb(WCA_COLORS.D)
    const img = makeSyntheticFaceImage(Array.from({ length: 9 }, () => white))
    const res = sampleFaceGrid(img)
    expect(res.warning).toBeNull()
  })

  it('cảnh báo thiếu sáng khi meanL < 22 và cảnh báo chói khi glareRatio > 0.20', () => {
    const darkImg = makeSyntheticFaceImage(
      Array.from({ length: 9 }, () => [12, 12, 14] as [number, number, number]),
      { borderColor: [10, 10, 10] },
    )
    const darkRes = sampleFaceGrid(darkImg)
    expect(darkRes.meanL).toBeLessThan(22)
    expect(darkRes.warning?.kind).toBe('dark')

    // Cố tình tạo >20% pixel cháy sáng (255,255,255) trên nhiều ô
    const glareImg = makeSyntheticFaceImage(
      Array.from({ length: 9 }, () => [255, 255, 255] as [number, number, number]),
    )
    const glareRes = sampleFaceGrid(glareImg)
    expect(glareRes.glareRatio).toBeGreaterThan(0.2)
    expect(glareRes.warning?.kind).toBe('glare')
  })
})

describe('classifyCubeFromLab', () => {
  function buildFacesLabFromState(
    state: string,
    shiftRgb: (rgb: [number, number, number]) => [number, number, number] = (x) => x,
  ): Record<FaceLetter, LabColor[]> {
    const byFace = {} as Record<FaceLetter, LabColor[]>
    for (let f = 0; f < FACE_ORDER.length; f += 1) {
      const face = FACE_ORDER[f]
      const list: LabColor[] = []
      for (let cell = 0; cell < 9; cell += 1) {
        const colorCode = state[f * 9 + cell] as FaceLetter
        const shifted = shiftRgb(hexToRgb(WCA_COLORS[colorCode]))
        list.push(rgbToLab(...shifted))
      }
      byFace[face] = list
    }
    return byFace
  }

  it('khôi phục chính xác 54 ký tự kể cả khi ánh sáng ngả ấm/lạnh toàn cục nhờ neo 6 tâm', () => {
    const scrambled = createSolvedCube().applyMoves("R U R' U' F2 D' L B2").getStateString()
    // Ngả vàng ấm toàn ảnh (+18 R, +10 G, -22 B)
    const warmLab = buildFacesLabFromState(scrambled, ([r, g, b]) => [
      Math.min(255, r + 18),
      Math.min(255, g + 10),
      Math.max(0, b - 22),
    ])

    const result = classifyCubeFromLab(warmLab)
    expect(result.centerWarning).toBeNull()
    expect(result.stateString).toBe(scrambled)
  })

  it('đánh dấu ? (uncertainIndices) khi màu Đỏ/Cam bị lệch gần nhau và vẫn đảm bảo đủ 9 mỗi màu', () => {
    const lab = buildFacesLabFromState(SOLVED_STATE_STRING)
    // Làm 1 ô mặt R (ô 0) có màu nằm giữa Đỏ và Cam
    const redLab = rgbToLab(...hexToRgb(WCA_COLORS.R))
    const orangeLab = rgbToLab(...hexToRgb(WCA_COLORS.L))
    const midRedOrange: LabColor = [
      (redLab[0] + orangeLab[0]) / 2,
      (redLab[1] + orangeLab[1]) / 2,
      (redLab[2] + orangeLab[2]) / 2,
    ]
    lab.R[0] = midRedOrange

    const result = classifyCubeFromLab(lab)
    // Ô index 9 (mặt R ô 0) phải bị gắn cờ nghi ngờ ?
    expect(result.uncertainIndices.has(9)).toBe(true)

    // Mọi màu vẫn đúng 9 viên
    const counts: Record<string, number> = {}
    for (const ch of result.stateString) counts[ch] = (counts[ch] ?? 0) + 1
    expect(counts).toEqual({ U: 9, R: 9, F: 9, D: 9, L: 9, B: 9 })
  })

  it('cảnh báo khi 2 viên tâm có deltaE < 12', () => {
    const lab = buildFacesLabFromState(SOLVED_STATE_STRING)
    lab.L[4] = lab.R[4] // tâm Cam giống hệt tâm Đỏ
    const result = classifyCubeFromLab(lab)
    expect(result.centerWarning).toContain('tâm')
    expect(result.minCenterDeltaE).toBeLessThan(12)
  })

  it('vượt qua bẫy greedy dây chuyền Đỏ/Cam/Vàng dưới ánh sáng ấm, giữ đúng 9 ô/màu, 6 tâm bất biến và gắn cờ ?', () => {
    const lab = buildFacesLabFromState(SOLVED_STATE_STRING)
    // Trong không gian Lab, Cam (L) nằm giữa Vàng (U) và Đỏ (R).
    // Dưới ánh sáng ấm:
    // - L[0] (thật là Cam L) bị lệch nhẹ sang Vàng U -> top-1 = U, top-2 = L, rất xa R.
    // - R[0] (thật là Đỏ R) bị lệch nhẹ sang Cam L -> top-1 = L, top-2 = R, rất xa U.
    // Top-1 đếm được: U=10 (+1), L=9 (0), R=8 (-1).
    // Greedy chỉ đổi trực tiếp từ màu thừa (U) sang màu thiếu (R) nên gán sai nặng;
    // Hungarian dịch dây chuyền L[0] -> L và R[0] -> R, khôi phục đúng khối.
    const redLab = rgbToLab(...hexToRgb(WCA_COLORS.R))
    const yellowLab = rgbToLab(...hexToRgb(WCA_COLORS.U))
    const orangeLab = rgbToLab(...hexToRgb(WCA_COLORS.L))

    const warmOrangeNearYellow: LabColor = [
      orangeLab[0] * 0.47 + yellowLab[0] * 0.53,
      orangeLab[1] * 0.47 + yellowLab[1] * 0.53,
      orangeLab[2] * 0.47 + yellowLab[2] * 0.53,
    ]
    const warmRedNearOrange: LabColor = [
      redLab[0] * 0.47 + orangeLab[0] * 0.53,
      redLab[1] * 0.47 + orangeLab[1] * 0.53,
      redLab[2] * 0.47 + orangeLab[2] * 0.53,
    ]

    lab.L[0] = warmOrangeNearYellow
    lab.R[0] = warmRedNearOrange

    const result = classifyCubeFromLab(lab)

    // Đúng 9 viên mỗi màu
    const counts: Record<string, number> = {}
    for (const ch of result.stateString) counts[ch] = (counts[ch] ?? 0) + 1
    expect(counts).toEqual({ U: 9, R: 9, F: 9, D: 9, L: 9, B: 9 })

    // 6 viên tâm bất biến
    expect(result.stateString[4]).toBe('U')
    expect(result.stateString[13]).toBe('R')
    expect(result.stateString[22]).toBe('F')
    expect(result.stateString[31]).toBe('D')
    expect(result.stateString[40]).toBe('L')
    expect(result.stateString[49]).toBe('B')

    // Hungarian khôi phục đúng cả chuỗi R[0]=R (index 9) và L[0]=L (index 36)
    expect(result.stateString).toBe(SOLVED_STATE_STRING)

    // Cả 2 ô bị thuật toán kéo lại từ top-1 sai phải mang cờ ?
    expect(result.uncertainIndices.has(9)).toBe(true)
    expect(result.uncertainIndices.has(36)).toBe(true)
  })

  it('vẫn phân bổ đúng 9 ô/màu, giữ tâm bất biến và gắn cờ ? khi có ô Lab bị NaN/Infinity', () => {
    const lab = buildFacesLabFromState(SOLVED_STATE_STRING)
    lab.F[0] = [Number.NaN, Number.POSITIVE_INFINITY, 0]

    const result = classifyCubeFromLab(lab)
    const counts: Record<string, number> = {}
    for (const ch of result.stateString) counts[ch] = (counts[ch] ?? 0) + 1
    expect(counts).toEqual({ U: 9, R: 9, F: 9, D: 9, L: 9, B: 9 })
    expect(result.stateString[22]).toBe('F')
    // F[0] ứng với canonical index 18
    expect(result.uncertainIndices.has(18)).toBe(true)
  })
})

describe('orientationGuide 3D simulation', () => {
  it('mô phỏng quét 6 mặt F -> R -> B -> L -> U -> D khớp từng bit với CubeEngine', () => {
    const cube = createSolvedCube().applyMoves("R U2 F' L D B2 R' U")
    const expected = cube.getStateString()

    // Giả lập camera chiếu các sticker thật trong 3D lên lưới 3×3 ở mỗi bước trong SCAN_ORDER
    const captured = {} as Record<FaceLetter, string[]>
    for (const face of SCAN_ORDER) {
      const basis = CAMERA_FACE_BASIS[face]
      const grid = new Array<string>(9)
      for (const f of FACELET_GEOMETRY) {
        if (
          f.normal.x !== basis.normal.x ||
          f.normal.y !== basis.normal.y ||
          f.normal.z !== basis.normal.z
        ) {
          continue
        }
        const col =
          f.position.x * basis.right.x +
          f.position.y * basis.right.y +
          f.position.z * basis.right.z +
          1
        const row =
          f.position.x * basis.down.x +
          f.position.y * basis.down.y +
          f.position.z * basis.down.z +
          1
        grid[row * 3 + col] = expected[f.index]
      }
      captured[face] = grid
    }

    const assembled = assembleFacesToCanonical(captured).join('')
    expect(assembled).toBe(expected)
  })
})

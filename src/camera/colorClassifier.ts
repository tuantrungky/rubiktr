import { WCA_COLORS } from '../cube3d/constants'
import { CENTER_INDEX, FACE_ORDER, type FaceLetter, type PaletteColor } from '../utils/faceletModel'
import { solveHungarian } from './hungarian'
import { assembleFacesToCanonical } from './orientationGuide'

export type LabColor = readonly [number, number, number]

export type ScanQualityWarningKind = 'dark' | 'glare'

export interface ScanQualityWarning {
  kind: ScanQualityWarningKind
  message: string
}

export interface GridRect {
  x: number
  y: number
  size: number
}

export interface SampleFaceResult {
  samples: readonly LabColor[]
  previewRgb: readonly (readonly [number, number, number])[]
  meanL: number
  glareRatio: number
  warning: ScanQualityWarning | null
}

export interface ClassifyCubeResult {
  stateString: string
  uncertainIndices: ReadonlySet<number>
  centerWarning: string | null
  minCenterDeltaE: number
  faceCenterToColor: Readonly<Record<FaceLetter, PaletteColor>>
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, v))
}

function srgbToLinear(channel255: number): number {
  const c = clampByte(channel255) / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

function labPivot(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
}

/** Chuyển sRGB (0..255) sang không gian màu CIE Lab (D65). */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)

  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883

  const fx = labPivot(x)
  const fy = labPivot(y)
  const fz = labPivot(z)

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

/** Khoảng cách CIE76 trong không gian Lab. */
export function deltaE(a: LabColor, b: LabColor): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '')
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

const WCA_LAB_REF: Readonly<Record<PaletteColor, LabColor>> = {
  U: rgbToLab(...hexToRgb(WCA_COLORS.U)),
  D: rgbToLab(...hexToRgb(WCA_COLORS.D)),
  F: rgbToLab(...hexToRgb(WCA_COLORS.F)),
  B: rgbToLab(...hexToRgb(WCA_COLORS.B)),
  R: rgbToLab(...hexToRgb(WCA_COLORS.R)),
  L: rgbToLab(...hexToRgb(WCA_COLORS.L)),
}

function median(sorted: readonly number[]): number {
  if (sorted.length === 0) return 0
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Lấy mẫu 3×3 ô từ ảnh/khung hình camera:
 * - Chỉ lấy vùng 40%×40% ở chính giữa mỗi ô để né viền nhựa đen.
 * - Dùng trung vị cắt 20% đầu/cuối theo L* để loại đốm chói đèn và bụi.
 */
export function sampleFaceGrid(
  imageData: { data: Uint8ClampedArray; width: number; height: number },
  rect?: GridRect,
): SampleFaceResult {
  const { data, width, height } = imageData
  const defaultSize = Math.min(width, height)
  const gx = Math.max(0, Math.floor(rect?.x ?? (width - defaultSize) / 2))
  const gy = Math.max(0, Math.floor(rect?.y ?? (height - defaultSize) / 2))
  const rawSize = rect?.size ?? defaultSize
  const size = Math.max(9, Math.min(rawSize, width - gx, height - gy))
  const cellSize = size / 3

  const samples: LabColor[] = []
  const previewRgb: (readonly [number, number, number])[] = []
  let totalL = 0
  let totalPixels = 0
  let glarePixels = 0

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const x0 = Math.floor(gx + col * cellSize + cellSize * 0.3)
      const x1 = Math.max(x0 + 1, Math.floor(gx + col * cellSize + cellSize * 0.7))
      const y0 = Math.floor(gy + row * cellSize + cellSize * 0.3)
      const y1 = Math.max(y0 + 1, Math.floor(gy + row * cellSize + cellSize * 0.7))

      const stepX = Math.max(1, Math.floor((x1 - x0) / 16))
      const stepY = Math.max(1, Math.floor((y1 - y0) / 16))

      const cellPixels: { L: number; a: number; b: number; r: number; g: number; bl: number }[] = []

      for (let py = y0; py < y1; py += stepY) {
        for (let px = x0; px < x1; px += stepX) {
          const offset = (py * width + px) * 4
          const r = data[offset]
          const g = data[offset + 1]
          const bl = data[offset + 2]
          const [L, a, b] = rgbToLab(r, g, bl)
          totalL += L
          totalPixels += 1
          const chroma = Math.hypot(a, b)
          // Điểm phản xạ chói đèn thường cháy sáng (L > 98.5, độ bão hòa rất thấp),
          // giữ được phân biệt với sticker trắng WCA (#F8FAFC có L ≈ 98.2).
          if (L > 98.5 && chroma < 8) {
            glarePixels += 1
          }
          cellPixels.push({ L, a, b, r, g, bl })
        }
      }

      if (cellPixels.length === 0) {
        samples.push([0, 0, 0])
        previewRgb.push([0, 0, 0])
        continue
      }

      cellPixels.sort((p1, p2) => p1.L - p2.L)
      const drop = cellPixels.length >= 5 ? Math.floor(cellPixels.length * 0.2) : 0
      const trimmed = cellPixels.slice(drop, cellPixels.length - drop || cellPixels.length)

      const ls = trimmed.map((p) => p.L).sort((u, v) => u - v)
      const as = trimmed.map((p) => p.a).sort((u, v) => u - v)
      const bs = trimmed.map((p) => p.b).sort((u, v) => u - v)
      const rs = trimmed.map((p) => p.r).sort((u, v) => u - v)
      const gs = trimmed.map((p) => p.g).sort((u, v) => u - v)
      const bls = trimmed.map((p) => p.bl).sort((u, v) => u - v)

      samples.push([median(ls), median(as), median(bs)])
      previewRgb.push([Math.round(median(rs)), Math.round(median(gs)), Math.round(median(bls))])
    }
  }

  const meanL = totalPixels > 0 ? totalL / totalPixels : 0
  const glareRatio = totalPixels > 0 ? glarePixels / totalPixels : 0

  let warning: ScanQualityWarning | null = null
  if (meanL < 22) {
    warning = {
      kind: 'dark',
      message: 'Thiếu sáng — hãy bật thêm đèn hoặc di chuyển ra chỗ sáng hơn.',
    }
  } else if (glareRatio > 0.2) {
    warning = {
      kind: 'glare',
      message: 'Mặt khối bị chói sáng — nghiêng nhẹ để tránh phản xạ đèn.',
    }
  }

  return {
    samples,
    previewRgb,
    meanL,
    glareRatio,
    warning,
  }
}

function permuteColors(items: readonly PaletteColor[]): PaletteColor[][] {
  if (items.length <= 1) return [[...items]]
  const result: PaletteColor[][] = []
  for (let i = 0; i < items.length; i += 1) {
    const head = items[i]
    const rest = [...items.slice(0, i), ...items.slice(i + 1)]
    for (const tail of permuteColors(rest)) {
      result.push([head, ...tail])
    }
  }
  return result
}

const ALL_COLOR_PERMUTATIONS = permuteColors(FACE_ORDER)

/**
 * Ánh xạ 6 viên tâm đã chụp vào 6 mã màu WCA chuẩn (U, R, F, D, L, B) bằng ghép cặp
 * tối thiểu tổng Delta-E (6! = 720 hoán vị, đảm bảo tối ưu toàn cục kể cả khi lệch ánh sáng).
 */
function assignCentersToWcaColors(
  centers: Readonly<Record<FaceLetter, LabColor>>,
): Record<FaceLetter, PaletteColor> {
  let bestCost = Number.POSITIVE_INFINITY
  let bestPerm = ALL_COLOR_PERMUTATIONS[0]

  for (const perm of ALL_COLOR_PERMUTATIONS) {
    let cost = 0
    for (let i = 0; i < FACE_ORDER.length; i += 1) {
      const face = FACE_ORDER[i]
      cost += deltaE(centers[face], WCA_LAB_REF[perm[i]])
    }
    if (cost < bestCost) {
      bestCost = cost
      bestPerm = perm
    }
  }

  const mapping = {} as Record<FaceLetter, PaletteColor>
  for (let i = 0; i < FACE_ORDER.length; i += 1) {
    mapping[FACE_ORDER[i]] = bestPerm[i]
  }
  return mapping
}

/**
 * Phân loại 54 ô Lab (6 mặt × 9 ô) dùng 6 viên tâm làm neo thích nghi ánh sáng,
 * cân bằng số lượng tối đa/đúng 9 viên mỗi màu và đánh dấu các ô nghi ngờ (?).
 */
export function classifyCubeFromLab(
  facesLabByFace: Readonly<Record<FaceLetter, readonly LabColor[]>>,
): ClassifyCubeResult {
  const centers = {} as Record<FaceLetter, LabColor>
  for (const face of FACE_ORDER) {
    centers[face] = facesLabByFace[face][4]
  }

  let minCenterDeltaE = Number.POSITIVE_INFINITY
  let closePair: [FaceLetter, FaceLetter] | null = null
  for (let i = 0; i < FACE_ORDER.length; i += 1) {
    for (let j = i + 1; j < FACE_ORDER.length; j += 1) {
      const d = deltaE(centers[FACE_ORDER[i]], centers[FACE_ORDER[j]])
      if (d < minCenterDeltaE) {
        minCenterDeltaE = d
        closePair = [FACE_ORDER[i], FACE_ORDER[j]]
      }
    }
  }

  const centerWarning =
    minCenterDeltaE < 12 && closePair
      ? `Màu tâm mặt ${closePair[0]} và ${closePair[1]} quá giống nhau — hãy kiểm tra ánh sáng hoặc chụp lại.`
      : null

  const faceCenterToColor = assignCentersToWcaColors(centers)
  const anchors = {} as Record<PaletteColor, LabColor>
  for (const face of FACE_ORDER) {
    anchors[faceCenterToColor[face]] = centers[face]
  }

  const samples54 = assembleFacesToCanonical(facesLabByFace)
  const centerIndexToColor = new Map<number, PaletteColor>()
  for (const face of FACE_ORDER) {
    centerIndexToColor.set(CENTER_INDEX[face], faceCenterToColor[face])
  }

  const assigned: PaletteColor[] = new Array<PaletteColor>(54)
  const uncertainIndices = new Set<number>()
  const nonCenterIndices: number[] = []
  const top1ColorByIndex = new Map<number, PaletteColor>()

  for (let i = 0; i < 54; i += 1) {
    const fixedCenter = centerIndexToColor.get(i)
    if (fixedCenter) {
      assigned[i] = fixedCenter
      continue
    }

    nonCenterIndices.push(i)
    const distances = FACE_ORDER.map((color) => ({
      color,
      dist: deltaE(samples54[i], anchors[color]),
    })).sort((a, b) => a.dist - b.dist)

    const best = distances[0]
    const second = distances[1]
    top1ColorByIndex.set(i, best.color)

    const margin = (second.dist - best.dist) / Math.max(1e-6, second.dist + best.dist)
    if (!Number.isFinite(margin) || margin < 0.18) {
      uncertainIndices.add(i)
    }
  }

  // Cân bằng ràng buộc tối ưu toàn cục (48 ô × 6 màu × 8 slot = 48×48) bằng Hungarian:
  // mỗi màu giữ nguyên 1 viên tâm và nhận thêm đúng 8 viên còn lại (tổng đúng 9 viên/màu).
  const slotsPerColor = 8
  const n = nonCenterIndices.length
  const costMatrix = new Float64Array(n * n)
  for (let r = 0; r < n; r += 1) {
    const stickerIdx = nonCenterIndices[r]
    const rowOffset = r * n
    for (let colorIdx = 0; colorIdx < FACE_ORDER.length; colorIdx += 1) {
      const cost = deltaE(samples54[stickerIdx], anchors[FACE_ORDER[colorIdx]])
      const colStart = colorIdx * slotsPerColor
      for (let slot = 0; slot < slotsPerColor; slot += 1) {
        costMatrix[rowOffset + colStart + slot] = cost
      }
    }
  }

  const { assignment } = solveHungarian(costMatrix, n)
  for (let r = 0; r < n; r += 1) {
    const stickerIdx = nonCenterIndices[r]
    const assignedColor = FACE_ORDER[Math.floor(assignment[r] / slotsPerColor)]
    assigned[stickerIdx] = assignedColor
    if (assignedColor !== top1ColorByIndex.get(stickerIdx)) {
      uncertainIndices.add(stickerIdx)
    }
  }

  return {
    stateString: assigned.join(''),
    uncertainIndices,
    centerWarning,
    minCenterDeltaE,
    faceCenterToColor,
  }
}

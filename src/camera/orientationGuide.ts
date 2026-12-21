import type { Vec3 } from '../../shared/types'
import { FACE_BASE_INDEX, type FaceLetter } from '../utils/faceletModel'

/** Thứ tự quét 6 mặt cố định: 4 mặt quanh thân (F -> R -> B -> L) rồi Trên (U) -> Dưới (D). */
export const SCAN_ORDER: readonly FaceLetter[] = ['F', 'R', 'B', 'L', 'U', 'D']

export interface ScanStepMeta {
  readonly face: FaceLetter
  readonly stepNumber: number
  readonly title: string
  readonly shortCue: string
  readonly flipCue: string
  readonly arrowGlyph: string
  readonly topHint: string
  readonly leftHint: string
}

export const SCAN_STEPS: readonly ScanStepMeta[] = [
  {
    face: 'F',
    stepNumber: 1,
    title: 'Mặt Trước (F)',
    shortCue: 'Giữ mặt Trước hướng thẳng vào khung lưới 3×3.',
    flipCue: 'Chọn 1 mặt làm Trước (F) và nhớ màu ở trên cùng (U).',
    arrowGlyph: '🎯',
    topHint: 'Mép trên: mặt U',
    leftHint: 'Mép trái: mặt L',
  },
  {
    face: 'R',
    stepNumber: 2,
    title: 'Mặt Phải (R)',
    shortCue: 'Xoay cả khối sang TRÁI 90° để mặt Phải hướng về camera.',
    flipCue: 'Từ mặt Trước (F), xoay ngang cả khối sang trái 90° (giữ nguyên mặt Trên U).',
    arrowGlyph: '⬅️',
    topHint: 'Mép trên: mặt U',
    leftHint: 'Mép trái: mặt F',
  },
  {
    face: 'B',
    stepNumber: 3,
    title: 'Mặt Sau (B)',
    shortCue: 'Tiếp tục xoay cả khối sang TRÁI 90° để mặt Sau hướng về camera.',
    flipCue: 'Từ mặt Phải (R), xoay ngang cả khối sang trái thêm 90° (giữ nguyên mặt Trên U).',
    arrowGlyph: '⬅️',
    topHint: 'Mép trên: mặt U',
    leftHint: 'Mép trái: mặt R',
  },
  {
    face: 'L',
    stepNumber: 4,
    title: 'Mặt Trái (L)',
    shortCue: 'Tiếp tục xoay cả khối sang TRÁI 90° để mặt Trái hướng về camera.',
    flipCue: 'Từ mặt Sau (B), xoay ngang cả khối sang trái thêm 90° (giữ nguyên mặt Trên U).',
    arrowGlyph: '⬅️',
    topHint: 'Mép trên: mặt U',
    leftHint: 'Mép trái: mặt B',
  },
  {
    face: 'U',
    stepNumber: 5,
    title: 'Mặt Trên (U)',
    shortCue: 'Xoay về mặt Trước (F), rồi ngửa mặt Trên xuống hướng vào camera.',
    flipCue: 'Quay lại mặt Trước (F), sau đó nghiêng đỉnh khối về phía camera 90°.',
    arrowGlyph: '⬇️',
    topHint: 'Mép trên: mặt B',
    leftHint: 'Mép trái: mặt L',
  },
  {
    face: 'D',
    stepNumber: 6,
    title: 'Mặt Dưới (D)',
    shortCue: 'Từ mặt Trên (U), lật ngược khối lên 180° để mặt Dưới hướng vào camera.',
    flipCue: 'Từ mặt Trên (U), lật ngược lên 180° (đi qua mặt Trước F) để thấy mặt Dưới.',
    arrowGlyph: '⬆️',
    topHint: 'Mép trên: mặt F',
    leftHint: 'Mép trái: mặt L',
  },
]

export const SCAN_STEP_BY_FACE: Readonly<Record<FaceLetter, ScanStepMeta>> = {
  F: SCAN_STEPS[0],
  R: SCAN_STEPS[1],
  B: SCAN_STEPS[2],
  L: SCAN_STEPS[3],
  U: SCAN_STEPS[4],
  D: SCAN_STEPS[5],
}

/**
 * Hệ trục 3D (col+, row+, normal) khớp chính xác hướng nhìn người dùng khi cầm khối
 * theo `SCAN_STEPS` và khớp `geometryFor` trong `shared/cubeEngine.ts`.
 */
export const CAMERA_FACE_BASIS: Readonly<
  Record<FaceLetter, { right: Vec3; down: Vec3; normal: Vec3 }>
> = {
  F: { right: { x: 1, y: 0, z: 0 }, down: { x: 0, y: -1, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
  R: { right: { x: 0, y: 0, z: -1 }, down: { x: 0, y: -1, z: 0 }, normal: { x: 1, y: 0, z: 0 } },
  B: { right: { x: -1, y: 0, z: 0 }, down: { x: 0, y: -1, z: 0 }, normal: { x: 0, y: 0, z: -1 } },
  L: { right: { x: 0, y: 0, z: 1 }, down: { x: 0, y: -1, z: 0 }, normal: { x: -1, y: 0, z: 0 } },
  U: { right: { x: 1, y: 0, z: 0 }, down: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
  D: { right: { x: 1, y: 0, z: 0 }, down: { x: 0, y: 0, z: -1 }, normal: { x: 0, y: -1, z: 0 } },
}

/** Ghép 6 lưới 3×3 (theo thứ tự quét) thành mảng 54 phần tử chuẩn U, R, F, D, L, B. */
export function assembleFacesToCanonical<T>(
  capturedByFace: Readonly<Record<FaceLetter, readonly T[]>>,
): T[] {
  const result = new Array<T>(54)
  for (const face of SCAN_ORDER) {
    const cells = capturedByFace[face]
    const base = FACE_BASE_INDEX[face]
    for (let i = 0; i < 9; i += 1) {
      result[base + i] = cells[i]
    }
  }
  return result
}

/** WCA Standard Cube Colors (bright, easy to distinguish for children) */
export const WCA_COLORS = {
  U: '#FACC15', // Yellow
  D: '#F8FAFC', // White
  F: '#16A34A', // Green
  B: '#2563EB', // Blue
  R: '#DC2626', // Red
  L: '#F97316', // Orange
} as const

/** Ký hiệu phân biệt màu (Color-blind mode) chuẩn cubing U D F B R L cho 6 màu WCA. */
export const COLORBLIND_SYMBOLS = {
  U: 'U',
  D: 'D',
  F: 'F',
  B: 'B',
  R: 'R',
  L: 'L',
} as const satisfies Record<keyof typeof WCA_COLORS, string>

export const AXIS_COLORS = {
  X: '#DC2626', // Red axis
  Y: '#10B981', // Green axis
  Z: '#2563EB', // Blue axis
} as const

/** Khoảng cách giữa tâm các cubie. */
export const CUBE_SIZE = 1.0
export const CUBIE_GRID = 3
/** Kích thước một cubie (hơi nhỏ hơn 1 để có khe hở màu đen). */
export const CUBIE_SIZE = 0.94
/** Kích thước sticker phủ trên mặt cubie. */
export const STICKER_SIZE = 0.78
/** Sticker nằm nhô ra ngoài mặt nhựa một chút để không bị z-fighting. */
export const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.006
/**
 * Bán kính lõi đen bên trong giúp che khe hở khi xoay lớp.
 * Dùng hình cầu để bất biến mọi góc xoay: 1.42 < 1.47 (mặt nhựa ngoài),
 * đồng thời vẫn che rãnh cubie x = 0.50 tới sqrt(1.42² - 0.50²) ≈ 1.33.
 */
export const CORE_RADIUS = 1.42
export const PLASTIC_COLOR = '#14161C'

export const MOVE_DURATION_MS = 380 // base at 1x speed
export const SPEEDS = [0.5, 1, 1.5, 2] as const

export const REDUCED_MOTION_EASING = 250 // highlight duration when reduced motion
export const DEFAULT_CAMERA_POS: readonly [number, number, number] = [4.8, 4.0, 5.4]

/** Pixel ratio an toàn cho cả môi trường không có `window` (SSR/test). */
export function getPixelRatio(): number {
  if (typeof window === 'undefined') return 1
  return Math.min(window.devicePixelRatio || 1, 2)
}

export type Speed = (typeof SPEEDS)[number]

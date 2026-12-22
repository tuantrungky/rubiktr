/**
 * src/cube3d/dragTurn.ts
 *
 * Toán học thuần (không phụ thuộc DOM) để đổi cử chỉ kéo trên một sticker 3D
 * thành đúng nước xoay 1 lớp ngoài (`U/U'/D/D'/L/L'/R/R'/F/F'/B/B'`) theo
 * `AXIS_CONVENTION` trong `shared/cubeEngine.ts`.
 */

import * as THREE from 'three'
import { AXIS_CONVENTION } from '../../shared/cubeEngine'
import type { Axis, Face, Vec3 } from '../../shared/types'

export type FaceMoveToken = Face | `${Face}'`

export interface DragVec2 {
  readonly x: number
  readonly y: number
}

export interface ResolveDragTurnInput {
  /** Vị trí nguyên của cubie trong lưới {-1, 0, 1}³ theo hệ toạ độ khối. */
  readonly cubiePosition: Vec3
  /** Pháp tuyến mặt của sticker trong hệ toạ độ khối (một trong ±X, ±Y, ±Z). */
  readonly faceNormal: Vec3
  /** Vector kéo trên màn hình theo pixel (+x phải, +y xuống). */
  readonly screenDrag: DragVec2
  /** Camera Three.js hiện tại. */
  readonly camera: THREE.Camera
  /** Điểm va chạm 3D trên sticker (tuỳ chọn; mặc định tâm mặt sticker). */
  readonly hitPoint?: Vec3
  /** Tỉ lệ width/height của viewport (mặc định lấy camera.aspect nếu có). */
  readonly aspect?: number
}

const OUTER_FACES: readonly Face[] = ['U', 'D', 'L', 'R', 'F', 'B']
const AXES: readonly Axis[] = ['x', 'y', 'z']
const PROBE_STEP = 0.25

const tmpP0 = new THREE.Vector3()
const tmpP1 = new THREE.Vector3()
const tmpP2 = new THREE.Vector3()

function snapUnitNormal(v: Vec3): Vec3 | null {
  const ax = Math.abs(v.x)
  const ay = Math.abs(v.y)
  const az = Math.abs(v.z)
  const max = Math.max(ax, ay, az)
  if (!Number.isFinite(max) || max < 0.5) return null
  if (ax >= ay && ax >= az) return { x: Math.sign(v.x), y: 0, z: 0 }
  if (ay >= ax && ay >= az) return { x: 0, y: Math.sign(v.y), z: 0 }
  return { x: 0, y: 0, z: Math.sign(v.z) }
}

function snapCubiePosition(v: Vec3): Vec3 | null {
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
    return null
  }
  const x = Math.round(v.x)
  const y = Math.round(v.y)
  const z = Math.round(v.z)
  if (x < -1 || x > 1 || y < -1 || y > 1 || z < -1 || z > 1) return null
  if (x === 0 && y === 0 && z === 0) return null
  return { x, y, z }
}

function tangentAxesForNormal(normal: Vec3): readonly [Vec3, Vec3] {
  if (normal.x !== 0) {
    return [
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ]
  }
  if (normal.y !== 0) {
    return [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
    ]
  }
  return [
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
  ]
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

function resolveAspect(camera: THREE.Camera, explicit?: number): number {
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) {
    return explicit
  }
  if (camera instanceof THREE.PerspectiveCamera && Number.isFinite(camera.aspect) && camera.aspect > 0) {
    return camera.aspect
  }
  return 1
}

function projectScreenDelta(
  origin: THREE.Vector3,
  tangent: Vec3,
  camera: THREE.Camera,
  aspect: number,
  originNdc: THREE.Vector3,
): DragVec2 {
  tmpP1
    .set(
      origin.x + tangent.x * PROBE_STEP,
      origin.y + tangent.y * PROBE_STEP,
      origin.z + tangent.z * PROBE_STEP,
    )
    .project(camera)
  return {
    x: (tmpP1.x - originNdc.x) * aspect,
    y: -(tmpP1.y - originNdc.y),
  }
}

/** Trả `true` nếu cubie nằm ở tâm mặt (hoặc lõi) — có ít nhất 2 toạ độ bằng 0. */
export function isCenterCubiePosition(pos: Vec3): boolean {
  const cx = Math.round(pos.x)
  const cy = Math.round(pos.y)
  const cz = Math.round(pos.z)
  return (cx === 0 ? 1 : 0) + (cy === 0 ? 1 : 0) + (cz === 0 ? 1 : 0) >= 2
}

/**
 * Quy đổi vector kéo màn hình trên một sticker thành `FaceMoveToken` của 1 trong 6 lớp ngoài.
 * Trả `null` nếu kéo hàng giữa (`M/E/S`), vector kéo quá nhỏ hoặc dữ liệu không hợp lệ.
 */
export function resolveDragTurn(input: ResolveDragTurnInput): FaceMoveToken | null {
  const { screenDrag, camera, hitPoint } = input
  if (!Number.isFinite(screenDrag.x) || !Number.isFinite(screenDrag.y)) return null
  if (Math.hypot(screenDrag.x, screenDrag.y) < 1e-6) return null

  const normal = snapUnitNormal(input.faceNormal)
  const cubie = snapCubiePosition(input.cubiePosition)
  if (!normal || !cubie) return null

  camera.updateMatrixWorld(true)
  const aspect = resolveAspect(camera, input.aspect)

  if (hitPoint && Number.isFinite(hitPoint.x) && Number.isFinite(hitPoint.y) && Number.isFinite(hitPoint.z)) {
    tmpP0.set(hitPoint.x, hitPoint.y, hitPoint.z)
  } else {
    tmpP0.set(
      cubie.x + 0.5 * normal.x,
      cubie.y + 0.5 * normal.y,
      cubie.z + 0.5 * normal.z,
    )
  }
  tmpP2.copy(tmpP0).project(camera)

  const [t1, t2] = tangentAxesForNormal(normal)
  const d1 = projectScreenDelta(tmpP0, t1, camera, aspect, tmpP2)
  const d2 = projectScreenDelta(tmpP0, t2, camera, aspect, tmpP2)

  const len1 = Math.hypot(d1.x, d1.y)
  const len2 = Math.hypot(d2.x, d2.y)
  if (len1 < 1e-5 && len2 < 1e-5) return null

  const dot1 = len1 >= 1e-5 ? (screenDrag.x * d1.x + screenDrag.y * d1.y) / len1 : 0
  const dot2 = len2 >= 1e-5 ? (screenDrag.x * d2.x + screenDrag.y * d2.y) / len2 : 0
  if (Math.max(Math.abs(dot1), Math.abs(dot2)) < 1e-6) return null

  const useFirst = Math.abs(dot1) >= Math.abs(dot2)
  const axisVec = useFirst ? t1 : t2
  const sign = (useFirst ? dot1 : dot2) >= 0 ? 1 : -1
  const dragDir: Vec3 = {
    x: axisVec.x * sign,
    y: axisVec.y * sign,
    z: axisVec.z * sign,
  }

  // Quy tắc bàn tay phải: kéo mặt pháp tuyến N theo hướng D tương ứng quay quanh trục A = N × D.
  const rotVec = cross(normal, dragDir)
  const rotAxis = AXES.find((axis) => rotVec[axis] !== 0)
  if (!rotAxis) return null

  const layerCoord = cubie[rotAxis]
  if (layerCoord !== 1 && layerCoord !== -1) {
    // Kéo hàng giữa (M/E/S) -> bỏ qua theo thiết kế P1f.
    return null
  }

  const face = OUTER_FACES.find((candidate) => {
    const spec = AXIS_CONVENTION.moves[candidate]
    return spec.axis === rotAxis && spec.min === layerCoord && spec.max === layerCoord
  })
  if (!face) return null

  const rotSign = Math.sign(rotVec[rotAxis])
  const specSign = Math.sign(AXIS_CONVENTION.moves[face].angleRad)
  return rotSign === specSign ? face : `${face}'`
}

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  AXIS_CONVENTION,
  FACE_NORMALS,
  FACELET_GEOMETRY,
  createSolvedCube,
  faceletIndex,
  rotateVecAroundAxis,
} from '../../shared/cubeEngine'
import { parseMoves } from '../../shared/notation'
import type { Face, Vec3 } from '../../shared/types'
import {
  isCenterCubiePosition,
  resolveDragTurn,
  type DragVec2,
  type FaceMoveToken,
} from '../../src/cube3d/dragTurn'

function makeCamera(pos: readonly [number, number, number], aspect = 1.5): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100)
  camera.position.set(pos[0], pos[1], pos[2])
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  return camera
}

/**
 * Chiếu một hướng thế giới từ tâm sticker lên toạ độ pixel màn hình (+x phải, +y xuống)
 * để tạo vector kéo chuẩn cho camera bất kỳ.
 */
function projectWorldDirToScreen(
  cubiePosition: Vec3,
  faceNormal: Vec3,
  worldDir: Vec3,
  camera: THREE.PerspectiveCamera,
  scalePx = 48,
): DragVec2 {
  const origin = new THREE.Vector3(
    cubiePosition.x + 0.5 * faceNormal.x,
    cubiePosition.y + 0.5 * faceNormal.y,
    cubiePosition.z + 0.5 * faceNormal.z,
  )
  const tip = origin.clone().add(new THREE.Vector3(worldDir.x * 0.25, worldDir.y * 0.25, worldDir.z * 0.25))
  const oNdc = origin.project(camera)
  const tNdc = tip.project(camera)
  const dx = (tNdc.x - oNdc.x) * camera.aspect
  const dy = -(tNdc.y - oNdc.y)
  const len = Math.hypot(dx, dy)
  if (len < 1e-8) return { x: 0, y: 0 }
  return { x: (dx / len) * scalePx, y: (dy / len) * scalePx }
}

/**
 * Đối chiếu kết quả `resolveDragTurn` trực tiếp với `CubeEngine.applyMove`:
 * - Sticker tại `(cubiePosition, faceNormal)` phải đi tới vị trí và pháp tuyến mới
 *   sau `applyMove(token)` và mang đúng màu gốc trên `getStateString()`.
 * - Hướng pháp tuyến mới chiếu lên màn hình phải cùng chiều với vector kéo.
 */
function verifyTokenAgainstEngine(
  cubiePosition: Vec3,
  faceNormal: Vec3,
  screenDrag: DragVec2,
  camera: THREE.PerspectiveCamera,
  token: FaceMoveToken,
): void {
  const move = parseMoves(token)[0]
  const spec = AXIS_CONVENTION.moves[move.base]
  const angle = spec.angleRad * move.amount

  const nextPos = rotateVecAroundAxis(cubiePosition, spec.axis, angle)
  const nextNormal = rotateVecAroundAxis(faceNormal, spec.axis, angle)

  const srcFacelet = FACELET_GEOMETRY.find(
    (f) =>
      f.position.x === cubiePosition.x &&
      f.position.y === cubiePosition.y &&
      f.position.z === cubiePosition.z &&
      f.normal.x === faceNormal.x &&
      f.normal.y === faceNormal.y &&
      f.normal.z === faceNormal.z,
  )
  expect(srcFacelet).toBeDefined()

  const dstFacelet = FACELET_GEOMETRY.find(
    (f) =>
      f.position.x === nextPos.x &&
      f.position.y === nextPos.y &&
      f.position.z === nextPos.z &&
      f.normal.x === nextNormal.x &&
      f.normal.y === nextNormal.y &&
      f.normal.z === nextNormal.z,
  )
  expect(dstFacelet).toBeDefined()

  const movedState = createSolvedCube().applyMove(token).getStateString()
  expect(movedState[faceletIndex(dstFacelet!.face, dstFacelet!.row, dstFacelet!.col)]).toBe(
    srcFacelet!.face,
  )

  const expectedScreenDir = projectWorldDirToScreen(cubiePosition, faceNormal, nextNormal, camera, 1)
  const dot = expectedScreenDir.x * screenDrag.x + expectedScreenDir.y * screenDrag.y
  expect(dot).toBeGreaterThan(0)
}

describe('resolveDragTurn', () => {
  it('matches known front-face examples against AXIS_CONVENTION and CubeEngine', () => {
    const frontCam = makeCamera([0, 0, 8])

    // Kéo phải trên hàng trên mặt F -> U'
    const topRightF = { x: 1, y: 1, z: 1 }
    const dragRight = { x: 50, y: 0 }
    const uPrime = resolveDragTurn({
      cubiePosition: topRightF,
      faceNormal: FACE_NORMALS.F,
      screenDrag: dragRight,
      camera: frontCam,
    })
    expect(uPrime).toBe("U'")
    verifyTokenAgainstEngine(topRightF, FACE_NORMALS.F, dragRight, frontCam, uPrime!)

    // Kéo lên trên cột phải mặt F -> R
    const dragUp = { x: 0, y: -50 }
    const rMove = resolveDragTurn({
      cubiePosition: topRightF,
      faceNormal: FACE_NORMALS.F,
      screenDrag: dragUp,
      camera: frontCam,
    })
    expect(rMove).toBe('R')
    verifyTokenAgainstEngine(topRightF, FACE_NORMALS.F, dragUp, frontCam, rMove!)
  })

  it('resolves all 6 faces x 4 drag directions across multiple camera angles and verifies via applyMove', () => {
    const faceConfigs: ReadonlyArray<{
      face: Face
      cameraPos: readonly [number, number, number]
      corner: Vec3
      tangents: readonly [Vec3, Vec3, Vec3, Vec3]
    }> = [
      {
        face: 'F',
        cameraPos: [0.4, 0.3, 8],
        corner: { x: 1, y: 1, z: 1 },
        tangents: [
          { x: 1, y: 0, z: 0 },
          { x: -1, y: 0, z: 0 },
          { x: 0, y: 1, z: 0 },
          { x: 0, y: -1, z: 0 },
        ],
      },
      {
        face: 'R',
        cameraPos: [8, 0.4, 0.3],
        corner: { x: 1, y: 1, z: -1 },
        tangents: [
          { x: 0, y: 1, z: 0 },
          { x: 0, y: -1, z: 0 },
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 0, z: -1 },
        ],
      },
      {
        face: 'L',
        cameraPos: [-8, 0.4, 0.3],
        corner: { x: -1, y: -1, z: 1 },
        tangents: [
          { x: 0, y: 1, z: 0 },
          { x: 0, y: -1, z: 0 },
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 0, z: -1 },
        ],
      },
      {
        face: 'B',
        cameraPos: [0.3, 0.4, -8],
        corner: { x: -1, y: 1, z: -1 },
        tangents: [
          { x: 1, y: 0, z: 0 },
          { x: -1, y: 0, z: 0 },
          { x: 0, y: 1, z: 0 },
          { x: 0, y: -1, z: 0 },
        ],
      },
      {
        face: 'U',
        cameraPos: [0.3, 8, 2.2],
        corner: { x: 1, y: 1, z: 1 },
        tangents: [
          { x: 1, y: 0, z: 0 },
          { x: -1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 0, z: -1 },
        ],
      },
      {
        face: 'D',
        cameraPos: [0.3, -8, 2.2],
        corner: { x: -1, y: -1, z: 1 },
        tangents: [
          { x: 1, y: 0, z: 0 },
          { x: -1, y: 0, z: 0 },
          { x: 0, y: 0, z: 1 },
          { x: 0, y: 0, z: -1 },
        ],
      },
    ]

    for (const cfg of faceConfigs) {
      const camera = makeCamera(cfg.cameraPos)
      const normal = FACE_NORMALS[cfg.face]
      const seen = new Set<FaceMoveToken>()

      for (const tangent of cfg.tangents) {
        const drag = projectWorldDirToScreen(cfg.corner, normal, tangent, camera)
        const token = resolveDragTurn({
          cubiePosition: cfg.corner,
          faceNormal: normal,
          screenDrag: drag,
          camera,
        })
        expect(token, `face=${cfg.face} tangent=${JSON.stringify(tangent)}`).not.toBeNull()
        verifyTokenAgainstEngine(cfg.corner, normal, drag, camera, token!)
        seen.add(token!)
      }

      // 4 hướng trên 1 sticker góc luôn tạo ra đúng 4 move khác nhau (2 trục × thuận/ngược).
      expect(seen.size).toBe(4)
    }
  })

  it('works accurately from rotated 90°, bottom-up, and default isometric camera angles', () => {
    // Camera mặc định [4.8, 4.0, 5.4] nhìn góc U-R-F
    const defaultCam = makeCamera([4.8, 4.0, 5.4], 16 / 9)
    const cornerURF = { x: 1, y: 1, z: 1 }

    // Kéo ngang sang phải trên F(1,1,1) -> U'
    const rightOnF = resolveDragTurn({
      cubiePosition: cornerURF,
      faceNormal: FACE_NORMALS.F,
      screenDrag: { x: 50, y: 0 },
      camera: defaultCam,
    })
    expect(rightOnF).toBe("U'")
    verifyTokenAgainstEngine(cornerURF, FACE_NORMALS.F, { x: 50, y: 0 }, defaultCam, rightOnF!)

    // Kéo dọc lên trên F(1,1,1) -> R
    const upOnF = resolveDragTurn({
      cubiePosition: cornerURF,
      faceNormal: FACE_NORMALS.F,
      screenDrag: { x: 0, y: -50 },
      camera: defaultCam,
    })
    expect(upOnF).toBe('R')
    verifyTokenAgainstEngine(cornerURF, FACE_NORMALS.F, { x: 0, y: -50 }, defaultCam, upOnF!)

    // Camera xoay 90° sang mặt R: kéo phải trên hàng trên R(1,1,1) (hướng -Z) -> U'
    const rightCam = makeCamera([8, 1.5, 0])
    const rightOnR = resolveDragTurn({
      cubiePosition: cornerURF,
      faceNormal: FACE_NORMALS.R,
      screenDrag: { x: 50, y: 0 },
      camera: rightCam,
    })
    expect(rightOnR).toBe("U'")
    verifyTokenAgainstEngine(cornerURF, FACE_NORMALS.R, { x: 50, y: 0 }, rightCam, rightOnR!)

    // Camera nhìn từ dưới lên mặt D: kéo phải ở cạnh trước D(0,-1,1) -> F'
    const bottomCam = makeCamera([0, -6, 4])
    const frontEdgeD = { x: 0, y: -1, z: 1 }
    const rightOnD = resolveDragTurn({
      cubiePosition: frontEdgeD,
      faceNormal: FACE_NORMALS.D,
      screenDrag: { x: 50, y: 0 },
      camera: bottomCam,
    })
    expect(rightOnD).toBe("F'")
    verifyTokenAgainstEngine(frontEdgeD, FACE_NORMALS.D, { x: 50, y: 0 }, bottomCam, rightOnD!)
  })

  it('returns null when dragging middle slices (M/E/S) and allows outer-layer axis on edges', () => {
    const frontCam = makeCamera([0, 0, 8])

    // Tâm mặt F: mọi hướng đều nằm trên lát giữa (M hoặc E) -> null
    for (const drag of [
      { x: 40, y: 0 },
      { x: -40, y: 0 },
      { x: 0, y: -40 },
      { x: 0, y: 40 },
    ]) {
      expect(
        resolveDragTurn({
          cubiePosition: { x: 0, y: 0, z: 1 },
          faceNormal: FACE_NORMALS.F,
          screenDrag: drag,
          camera: frontCam,
        }),
      ).toBeNull()
    }

    // Viên cạnh trên-giữa của F (0, 1, 1): kéo dọc = lát M -> null; kéo ngang = tầng U -> U'
    expect(
      resolveDragTurn({
        cubiePosition: { x: 0, y: 1, z: 1 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 0, y: -40 },
        camera: frontCam,
      }),
    ).toBeNull()
    expect(
      resolveDragTurn({
        cubiePosition: { x: 0, y: 1, z: 1 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 40, y: 0 },
        camera: frontCam,
      }),
    ).toBe("U'")

    // Viên cạnh phải-giữa của F (1, 0, 1): kéo ngang = lát E -> null; kéo dọc = tầng R -> R
    expect(
      resolveDragTurn({
        cubiePosition: { x: 1, y: 0, z: 1 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 40, y: 0 },
        camera: frontCam,
      }),
    ).toBeNull()
    expect(
      resolveDragTurn({
        cubiePosition: { x: 1, y: 0, z: 1 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 0, y: -40 },
        camera: frontCam,
      }),
    ).toBe('R')

    // Viên cạnh trên-phải (1, 1, 0) trên mặt U: kéo lên/xuống màn hình (trục Z) vẫn xoay R,
    // nhưng kéo ngang màn hình (trục X -> xoay quanh Z với z=0 = lát S) -> null.
    const topCam = makeCamera([0, 8, 2.5])
    expect(
      resolveDragTurn({
        cubiePosition: { x: 1, y: 1, z: 0 },
        faceNormal: FACE_NORMALS.U,
        screenDrag: { x: 40, y: 0 },
        camera: topCam,
      }),
    ).toBeNull()
  })

  it('returns null for zero/invalid vectors or core coordinates', () => {
    const cam = makeCamera([4.8, 4.0, 5.4])
    expect(
      resolveDragTurn({
        cubiePosition: { x: 1, y: 1, z: 1 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 0, y: 0 },
        camera: cam,
      }),
    ).toBeNull()
    expect(
      resolveDragTurn({
        cubiePosition: { x: 0, y: 0, z: 0 },
        faceNormal: FACE_NORMALS.F,
        screenDrag: { x: 40, y: 0 },
        camera: cam,
      }),
    ).toBeNull()
    expect(
      resolveDragTurn({
        cubiePosition: { x: 1, y: 1, z: 1 },
        faceNormal: { x: 0, y: 0, z: 0 },
        screenDrag: { x: 40, y: 0 },
        camera: cam,
      }),
    ).toBeNull()
  })

  it('identifies center cubies and core (>=2 zero coords) vs edges and corners', () => {
    const centers: Vec3[] = [
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: -1 },
      { x: 0, y: 0, z: 0 },
    ]
    for (const pos of centers) {
      expect(isCenterCubiePosition(pos)).toBe(true)
    }

    const nonCenters: Vec3[] = [
      { x: 1, y: 1, z: 1 },
      { x: -1, y: 1, z: -1 },
      { x: 0, y: 1, z: 1 },
      { x: 1, y: 0, z: 1 },
      { x: 1, y: 1, z: 0 },
    ]
    for (const pos of nonCenters) {
      expect(isCenterCubiePosition(pos)).toBe(false)
    }
  })
})

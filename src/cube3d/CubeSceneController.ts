/**
 * CubeSceneController — Rubik 3x3 renderer dùng Three.js.
 *
 * - 26 cubie nhựa đen + 54 sticker phẳng (đúng màu WCA).
 * - Mỗi move lấy quy ước trục từ `shared/cubeEngine.ts` (nguồn sự thật duy nhất),
 *   gom đúng lớp cubie vào pivot, tween 380ms rồi snap về lưới nguyên.
 * - Animation lock: các move được xếp hàng tuần tự, không chồng chéo.
 * - Lớp đang xoay luôn được highlight từ lúc bắt đầu tới khi tween xong.
 * - Reduced motion: không xoay, chỉ highlight lớp vừa đổi trong 250ms.
 * - `getStickerColors()` đọc màu thật từ 54 sticker để đối chiếu với CubeEngine.
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  AXIS_CONVENTION,
  FACELET_GEOMETRY,
  SOLVED_STATE_STRING,
} from '../../shared/cubeEngine'
import { parseMoves } from '../../shared/notation'
import type { Face, Move, StickerColor } from '../../shared/types'
import {
  COLORBLIND_SYMBOLS,
  CORE_RADIUS,
  CUBIE_SIZE,
  DEFAULT_CAMERA_POS,
  MOVE_DURATION_MS,
  PLASTIC_COLOR,
  REDUCED_MOTION_EASING,
  SPEEDS,
  STICKER_OFFSET,
  STICKER_SIZE,
  WCA_COLORS,
  getPixelRatio,
  type Speed,
} from './constants'
import { isCenterCubiePosition, resolveDragTurn, type FaceMoveToken } from './dragTurn'

export interface CubeSceneControllerOptions {
  /** Container DOM element for the canvas */
  container: HTMLElement
  /** Trạng thái 54 sticker ban đầu (mặc định: đã giải) */
  initialState?: string
  /** Tốc độ animation (1 = 380ms) */
  speed?: Speed
  /** Có giảm chuyển động không */
  reducedMotion?: boolean
  /** Hiện chữ U/D/L/R/F/B trên 6 viên tâm */
  showFaceLabels?: boolean
  /** Bật ký hiệu U D F B R L trên cả 54 sticker để hỗ trợ phân biệt màu */
  colorBlindMode?: boolean
  /** Khóa xoay/zoom camera bằng tay */
  rotateLocked?: boolean
  /** Tập vị trí cubie `"x,y,z"` giữ sáng khi bật chế độ X-ray (null = tắt X-ray) */
  xrayTargets?: ReadonlySet<string> | null
  /** Bật kéo trực tiếp trên sticker 3D để xoay lớp (mặc định: true) */
  dragTurnEnabled?: boolean
  /** Callback nhận token khi người dùng kéo trên sticker vượt ngưỡng 14px */
  onDragMove?: (token: FaceMoveToken) => void
}

export interface CubeSceneController {
  /** Xoay một hoặc nhiều move, resolve khi animation xong */
  applyMove: (move: string) => Promise<void>
  /** Đặt màu 54 sticker ngay lập tức (không animate) */
  setCubeState: (stickers: string) => void
  /** Về trạng thái đã giải */
  reset: () => void
  /** Đọc 54 màu sticker theo thứ tự U R F D L B */
  getStickerColors: () => string
  setSpeed: (speed: Speed) => void
  setReducedMotion: (value: boolean) => void
  /** Bật/tắt nhãn chữ trên 6 viên tâm. */
  setFaceLabels: (value: boolean) => void
  /** Bật/tắt ký hiệu phân biệt màu U D F B R L trên cả 54 sticker. */
  setColorBlindMode: (enabled: boolean) => void
  /** Bật/tắt chế độ X-ray: làm mờ cubie ngoài `positions`, giữ sáng viên đích; `null` để tắt và dispose material. */
  setXrayTargets: (positions: ReadonlySet<string> | null) => void
  /** Khóa/mở khóa xoay & zoom camera bằng cử chỉ tay. */
  setRotateLocked: (locked: boolean) => void
  isRotateLocked: () => boolean
  /** Bật/tắt chế độ kéo sticker xoay lớp. */
  setDragTurnEnabled: (enabled: boolean) => void
  /** Cập nhật callback nhận nước xoay khi kéo sticker. */
  setOnDragMove: (handler: ((token: FaceMoveToken) => void) | null) => void
  zoomIn: (factor?: number) => void
  zoomOut: (factor?: number) => void
  getCameraDistance: () => number
  setCameraDistance: (distance: number) => void
  resetView: () => void
  isBusy: () => boolean
  dispose: () => void
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly controls: OrbitControls
}

const MIN_CAMERA_DISTANCE = 4.5
const MAX_CAMERA_DISTANCE = 12

interface FacePlacement {
  readonly face: Face
  readonly axis: 'x' | 'y' | 'z'
  readonly sign: 1 | -1
  readonly local: readonly [number, number, number]
  readonly rotation: readonly [number, number, number]
}

const FACE_PLACEMENTS: readonly FacePlacement[] = [
  { face: 'R', axis: 'x', sign: 1, local: [STICKER_OFFSET, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { face: 'L', axis: 'x', sign: -1, local: [-STICKER_OFFSET, 0, 0], rotation: [0, -Math.PI / 2, 0] },
  { face: 'U', axis: 'y', sign: 1, local: [0, STICKER_OFFSET, 0], rotation: [-Math.PI / 2, 0, 0] },
  { face: 'D', axis: 'y', sign: -1, local: [0, -STICKER_OFFSET, 0], rotation: [Math.PI / 2, 0, 0] },
  { face: 'F', axis: 'z', sign: 1, local: [0, 0, STICKER_OFFSET], rotation: [0, 0, 0] },
  { face: 'B', axis: 'z', sign: -1, local: [0, 0, -STICKER_OFFSET], rotation: [0, Math.PI, 0] },
]

const FACE_KEYS = new Set<string>(Object.keys(WCA_COLORS))

function keyOf(position: THREE.Vector3, normal: THREE.Vector3): string {
  return `${Math.round(position.x)},${Math.round(position.y)},${Math.round(position.z)}|${Math.round(normal.x)},${Math.round(normal.y)},${Math.round(normal.z)}`
}

function buildFaceletIndexMap(): ReadonlyMap<string, number> {
  const map = new Map<string, number>()
  for (const geometry of FACELET_GEOMETRY) {
    map.set(
      `${geometry.position.x},${geometry.position.y},${geometry.position.z}|${geometry.normal.x},${geometry.normal.y},${geometry.normal.z}`,
      geometry.index,
    )
  }
  return map
}

/** Làm tròn vị trí về {-1,0,1} và ma trận xoay về bội số 90° gần nhất. */
function snapCubieTransform(cubie: THREE.Object3D): void {
  cubie.position.set(
    Math.round(cubie.position.x),
    Math.round(cubie.position.y),
    Math.round(cubie.position.z),
  )

  const matrix = new THREE.Matrix4().makeRotationFromQuaternion(cubie.quaternion)
  const e = matrix.elements
  const snapped = new THREE.Matrix4().set(
    Math.round(e[0]), Math.round(e[4]), Math.round(e[8]), 0,
    Math.round(e[1]), Math.round(e[5]), Math.round(e[9]), 0,
    Math.round(e[2]), Math.round(e[6]), Math.round(e[10]), 0,
    0, 0, 0, 1,
  )
  cubie.quaternion.setFromRotationMatrix(snapped)
  cubie.updateMatrix()
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/**
 * Điều khiển tối thiểu khi OrbitControls không khởi tạo được (ví dụ môi
 * trường không có DOM đầy đủ): giữ nguyên góc nhìn, vẫn đủ API để render
 * loop/resetView/dispose chạy an toàn.
 */
function createFallbackControls(camera: THREE.PerspectiveCamera): OrbitControls {
  const target = new THREE.Vector3(0, 0, 0)
  const fallback = {
    enabled: false,
    target,
    enableDamping: false,
    dampingFactor: 0,
    enablePan: false,
    enableRotate: false,
    enableZoom: false,
    minDistance: 0,
    maxDistance: 0,
    minPolarAngle: 0,
    maxPolarAngle: Math.PI,
    update: () => {
      camera.lookAt(target)
      return true
    },
    dispose: () => undefined,
  }
  return fallback as unknown as OrbitControls
}

/** Create a Rubik's cube 3D scene controller using Three.js */
export function createCubeSceneController(
  options: CubeSceneControllerOptions,
): CubeSceneController {
  const {
    container,
    initialState = SOLVED_STATE_STRING,
    speed: initialSpeed = 1,
    reducedMotion: initialReducedMotion = false,
    showFaceLabels: initialShowFaceLabels = false,
    colorBlindMode: initialColorBlindMode = false,
    rotateLocked: initialRotateLocked = false,
    xrayTargets: initialXrayTargets = null,
    dragTurnEnabled: initialDragTurnEnabled = true,
    onDragMove: initialOnDragMove,
  } = options

  let speed: Speed = initialSpeed
  let reducedMotion = initialReducedMotion
  let showFaceLabels = initialShowFaceLabels
  let colorBlindMode = initialColorBlindMode
  let rotateLocked = initialRotateLocked
  let dragTurnEnabled = initialDragTurnEnabled
  let onDragMoveHandler: ((token: FaceMoveToken) => void) | null = initialOnDragMove ?? null
  let disposed = false

  /* ------------------------------------------------------------------------ */
  /* Renderer / scene / camera                                                 */
  /* ------------------------------------------------------------------------ */

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(getPixelRatio())
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(...DEFAULT_CAMERA_POS)
  camera.lookAt(0, 0, 0)

  let controls: OrbitControls
  try {
    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = !reducedMotion
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minDistance = MIN_CAMERA_DISTANCE
    controls.maxDistance = MAX_CAMERA_DISTANCE
    controls.minPolarAngle = 0.15
    controls.maxPolarAngle = Math.PI - 0.15
    controls.enableRotate = !rotateLocked
    controls.enableZoom = !rotateLocked
    controls.target.set(0, 0, 0)
    controls.update()
  } catch (cause) {
    console.warn('Không khởi tạo được điều khiển xoay khối, dùng góc nhìn tĩnh:', cause)
    controls = createFallbackControls(camera)
    controls.target.set(0, 0, 0)
    controls.update()
  }

  /* ------------------------------------------------------------------------ */
  /* Ánh sáng                                                                  */
  /* ------------------------------------------------------------------------ */

  scene.add(new THREE.AmbientLight(0xffffff, 1.1))

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6)
  keyLight.position.set(6, 8, 10)
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight(0xffffff, 1)
  fillLight.position.set(-8, -5, -9)
  scene.add(fillLight)

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.7)
  rimLight.position.set(-6, 8, -8)
  scene.add(rimLight)

  /* ------------------------------------------------------------------------ */
  /* Cube geometry                                                             */
  /* ------------------------------------------------------------------------ */

  const ownedGeometries: THREE.BufferGeometry[] = []
  const ownedMaterials: THREE.Material[] = []
  const ownedTextures: THREE.Texture[] = []
  const cubies: THREE.Mesh[] = []
  const stickerMeshes: THREE.Mesh[] = []
  const faceLabelMeshes: THREE.Mesh[] = []
  const faceLabelMaterials = new Map<Face, THREE.MeshBasicMaterial>()
  const colorBlindTextures = new Map<StickerColor, THREE.CanvasTexture>()

  const boxGeometry = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE)
  const stickerGeometry = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE)
  // Hình cầu: bán kính không đổi ở mọi góc xoay nên không thể xuyên mặt cubie.
  const coreGeometry = new THREE.SphereGeometry(CORE_RADIUS, 24, 16)
  ownedGeometries.push(boxGeometry, stickerGeometry, coreGeometry)

  const plasticMaterial = new THREE.MeshStandardMaterial({
    color: PLASTIC_COLOR,
    roughness: 0.72,
    metalness: 0.05,
  })
  ownedMaterials.push(plasticMaterial)

  const faceletIndexByKey = buildFaceletIndexMap()

  const cubeRoot = new THREE.Group()
  cubeRoot.name = 'cubeRoot'
  scene.add(cubeRoot)

  const pivotGroup = new THREE.Group()
  pivotGroup.name = 'pivotGroup'
  cubeRoot.add(pivotGroup)

  const core = new THREE.Mesh(coreGeometry, plasticMaterial)
  core.name = 'core'
  cubeRoot.add(core)

  /** Texture chữ cái nền tròn tối, chữ trắng — đọc rõ trên mọi màu mặt. */
  const makeFaceLabelMaterial = (face: Face): THREE.MeshBasicMaterial => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (context) {
      context.clearRect(0, 0, size, size)
      context.fillStyle = '#111827'
      context.beginPath()
      context.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2)
      context.fill()
      context.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      context.lineWidth = 4
      context.stroke()
      context.fillStyle = '#ffffff'
      context.font = `bold ${Math.round(size * 0.56)}px system-ui, -apple-system, sans-serif`
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(face, size / 2, size / 2 + 2)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    ownedTextures.push(texture)

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    ownedMaterials.push(material)
    return material
  }

  /**
   * Tạo và cache tối đa 6 CanvasTexture (1/màu): nền khớp màu WCA của sticker,
   * pill tròn tối ở giữa có viền sáng + chữ trắng U/D/F/B/R/L tương phản cao.
   */
  const getColorBlindTexture = (color: StickerColor): THREE.CanvasTexture => {
    const existing = colorBlindTextures.get(color)
    if (existing) return existing

    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = WCA_COLORS[color]
      context.fillRect(0, 0, size, size)

      const radius = size * 0.25
      context.fillStyle = 'rgba(17, 24, 39, 0.88)'
      context.beginPath()
      context.arc(size / 2, size / 2, radius, 0, Math.PI * 2)
      context.fill()
      context.strokeStyle = 'rgba(255, 255, 255, 0.85)'
      context.lineWidth = 3
      context.stroke()

      context.fillStyle = '#ffffff'
      context.font = `bold ${Math.round(size * 0.34)}px system-ui, -apple-system, sans-serif`
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(COLORBLIND_SYMBOLS[color], size / 2, size / 2 + 1)
    }

    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 4
    ownedTextures.push(texture)
    colorBlindTextures.set(color, texture)
    return texture
  }

  const makeSticker = (cubie: THREE.Mesh, slot: number, face: Face): void => {
    const material = new THREE.MeshStandardMaterial({
      color: WCA_COLORS[face],
      roughness: 0.48,
      metalness: 0.02,
      emissive: 0x000000,
      emissiveIntensity: 0,
    })
    ownedMaterials.push(material)

    const placement = FACE_PLACEMENTS.find((item) => item.face === face)
    if (!placement) return
    const sticker = new THREE.Mesh(stickerGeometry, material)
    sticker.position.set(...placement.local)
    sticker.rotation.set(...placement.rotation)
    sticker.userData.isSticker = true
    sticker.userData.slot = slot
    sticker.userData.color = face
    stickerMeshes.push(sticker)
    cubie.add(sticker)

    // Chỉ 6 viên tâm (hai toạ độ còn lại bằng 0) mới được gắn nhãn chữ.
    const isFaceCenter =
      (placement.axis === 'x' && cubie.position.y === 0 && cubie.position.z === 0) ||
      (placement.axis === 'y' && cubie.position.x === 0 && cubie.position.z === 0) ||
      (placement.axis === 'z' && cubie.position.x === 0 && cubie.position.y === 0)
    if (!isFaceCenter) return

    let labelMaterial = faceLabelMaterials.get(face)
    if (!labelMaterial) {
      labelMaterial = makeFaceLabelMaterial(face)
      faceLabelMaterials.set(face, labelMaterial)
    }
    const label = new THREE.Mesh(stickerGeometry, labelMaterial)
    label.position.copy(sticker.position)
    label.position[placement.axis] += placement.sign * 0.004
    label.rotation.copy(sticker.rotation)
    label.visible = showFaceLabels
    label.renderOrder = 2
    label.userData.isFaceLabel = true
    faceLabelMeshes.push(label)
    cubie.add(label)
  }

  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        if (x === 0 && y === 0 && z === 0) continue

        const cubie = new THREE.Mesh(boxGeometry, plasticMaterial)
        cubie.name = `cubie-${x}-${y}-${z}`
        cubie.position.set(x, y, z)
        cubie.userData.home = new THREE.Vector3(x, y, z)

        for (const placement of FACE_PLACEMENTS) {
          if (cubie.position[placement.axis] !== placement.sign) continue
          const normal = new THREE.Vector3()
          normal[placement.axis] = placement.sign
          const slot = faceletIndexByKey.get(
            `${x},${y},${z}|${normal.x},${normal.y},${normal.z}`,
          )
          if (slot === undefined) continue
          makeSticker(cubie, slot, placement.face)
        }

        cubies.push(cubie)
        cubeRoot.add(cubie)
      }
    }
  }

  /* ------------------------------------------------------------------------ */
  /* State helpers                                                             */
  /* ------------------------------------------------------------------------ */

  let generation = 0
  let busy = false
  let queueTail: Promise<void> = Promise.resolve()
  let tweenFrame = 0
  let tweenResolve: (() => void) | null = null
  let highlightTimer = 0
  let highlightedMaterials: THREE.MeshStandardMaterial[] = []
  let activeXrayTargets: ReadonlySet<string> | null = initialXrayTargets
  let xrayPlasticMaterial: THREE.MeshStandardMaterial | null = null
  const xrayPosTmp = new THREE.Vector3()

  const disposeXrayPlasticMaterial = (): void => {
    if (!xrayPlasticMaterial) return
    xrayPlasticMaterial.dispose()
    xrayPlasticMaterial = null
  }

  const getOrCreateXrayPlasticMaterial = (): THREE.MeshStandardMaterial => {
    if (!xrayPlasticMaterial) {
      xrayPlasticMaterial = new THREE.MeshStandardMaterial({
        color: PLASTIC_COLOR,
        roughness: 0.72,
        metalness: 0.05,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    }
    return xrayPlasticMaterial
  }

  const applyXrayState = (): void => {
    if (activeXrayTargets === null) {
      core.visible = true
      for (const cubie of cubies) {
        if (cubie.material !== plasticMaterial) cubie.material = plasticMaterial
        cubie.renderOrder = 0
        for (const child of cubie.children) {
          if (child.userData.isSticker) {
            const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
            if (mat.transparent || mat.opacity !== 1 || !mat.depthWrite) {
              mat.transparent = false
              mat.opacity = 1
              mat.depthWrite = true
              mat.needsUpdate = true
            }
            child.renderOrder = 0
          }
        }
      }
      disposeXrayPlasticMaterial()
      return
    }

    core.visible = false
    const dimmedPlastic = getOrCreateXrayPlasticMaterial()
    cubeRoot.updateMatrixWorld(true)

    for (const cubie of cubies) {
      cubie.getWorldPosition(xrayPosTmp)
      const key = `${Math.round(xrayPosTmp.x)},${Math.round(xrayPosTmp.y)},${Math.round(xrayPosTmp.z)}`
      const focused = activeXrayTargets.has(key)

      const nextPlastic = focused ? plasticMaterial : dimmedPlastic
      if (cubie.material !== nextPlastic) cubie.material = nextPlastic
      cubie.renderOrder = focused ? 1 : 0

      for (const child of cubie.children) {
        if (child.userData.isSticker) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial
          const targetTransparent = !focused
          const targetOpacity = focused ? 1 : 0.2
          const targetDepthWrite = focused
          if (
            mat.transparent !== targetTransparent ||
            mat.opacity !== targetOpacity ||
            mat.depthWrite !== targetDepthWrite
          ) {
            mat.transparent = targetTransparent
            mat.opacity = targetOpacity
            mat.depthWrite = targetDepthWrite
            mat.needsUpdate = true
          }
          child.renderOrder = focused ? 1 : 0
        }
      }
    }
  }

  const applyStickerVisual = (sticker: THREE.Mesh, color: StickerColor): void => {
    const material = sticker.material as THREE.MeshStandardMaterial
    if (colorBlindMode) {
      const texture = getColorBlindTexture(color)
      const mapChanged = material.map !== texture
      material.map = texture
      material.color.setHex(0xffffff)
      if (mapChanged) material.needsUpdate = true
    } else {
      const mapChanged = material.map !== null
      material.map = null
      material.color.set(WCA_COLORS[color])
      if (mapChanged) material.needsUpdate = true
    }
  }

  const setStickerColor = (sticker: THREE.Mesh, color: StickerColor): void => {
    sticker.userData.color = color
    applyStickerVisual(sticker, color)
  }

  const applyStateString = (state: string): void => {
    const chars = [...state]
    if (chars.length !== 54) {
      throw new RangeError(`Trạng thái phải có đúng 54 sticker (nhận ${chars.length})`)
    }
    for (const char of chars) {
      if (!FACE_KEYS.has(char)) {
        throw new RangeError(`Màu sticker không hợp lệ: "${char}"`)
      }
    }
    for (const sticker of stickerMeshes) {
      const slot = sticker.userData.slot as number
      setStickerColor(sticker, chars[slot] as StickerColor)
    }
  }

  const resetTransforms = (): void => {
    pivotGroup.rotation.set(0, 0, 0)
    for (const cubie of cubies) {
      if (cubie.parent !== cubeRoot) cubeRoot.add(cubie)
      const home = cubie.userData.home as THREE.Vector3
      cubie.position.copy(home)
      cubie.quaternion.identity()
      cubie.updateMatrix()
    }
    pivotGroup.updateMatrixWorld(true)
    cubeRoot.updateMatrixWorld(true)
  }

  const cancelActiveTween = (): void => {
    if (tweenFrame !== 0) {
      cancelAnimationFrame(tweenFrame)
      tweenFrame = 0
    }
    const resolve = tweenResolve
    tweenResolve = null
    if (resolve) resolve()
  }

  /* ------------------------------------------------------------------------ */
  /* Move animation                                                            */
  /* ------------------------------------------------------------------------ */

  const finishLayerRotation = (layer: readonly THREE.Mesh[]): void => {
    pivotGroup.updateMatrixWorld(true)
    for (const cubie of layer) {
      cubeRoot.attach(cubie)
      snapCubieTransform(cubie)
    }
    pivotGroup.rotation.set(0, 0, 0)
    pivotGroup.updateMatrixWorld(true)
    cubeRoot.updateMatrixWorld(true)
  }

  /** Tắt ngay mọi sticker đang highlight và hủy timeout cũ (tránh kẹt trắng). */
  const clearHighlight = (): void => {
    if (highlightTimer !== 0) {
      window.clearTimeout(highlightTimer)
      highlightTimer = 0
    }
    for (const material of highlightedMaterials) {
      material.emissive.setHex(0x000000)
      material.emissiveIntensity = 0
    }
    highlightedMaterials = []
  }

  /**
   * Bật highlight cho một lớp sticker.
   * `autoClearMs = null` giữ sáng cho tới khi gọi `clearHighlight()` (dùng cho
   * tween thường, để lớp đang xoay sáng suốt cả animation thay vì tắt giữa chừng).
   */
  const highlightLayer = (
    layer: readonly THREE.Mesh[],
    autoClearMs: number | null = REDUCED_MOTION_EASING,
  ): void => {
    // Phải reset lớp trước khi bật lớp mới, nếu không timeout mới sẽ bỏ quên
    // các material của lớp cũ và chúng sáng trắng vĩnh viễn.
    clearHighlight()

    const materials: THREE.MeshStandardMaterial[] = []
    for (const cubie of layer) {
      cubie.traverse((object) => {
        if (!object.userData.isSticker) return
        const material = (object as THREE.Mesh).material as THREE.MeshStandardMaterial
        material.emissive.setHex(0xffffff)
        material.emissiveIntensity = 0.32
        materials.push(material)
      })
    }
    highlightedMaterials = materials

    if (autoClearMs === null) return

    highlightTimer = window.setTimeout(() => {
      for (const material of highlightedMaterials) {
        material.emissive.setHex(0x000000)
        material.emissiveIntensity = 0
      }
      highlightedMaterials = []
      highlightTimer = 0
    }, autoClearMs)
  }

  const tweenRotation = (
    axis: 'x' | 'y' | 'z',
    targetAngle: number,
    durationMs: number,
    generationAtStart: number,
  ): Promise<void> =>
    new Promise((resolve) => {
      tweenResolve = resolve
      const startedAt = performance.now()

      const frame = (now: number): void => {
        tweenFrame = 0
        if (disposed || generationAtStart !== generation) {
          tweenResolve = null
          resolve()
          return
        }
        const progress = Math.min(1, (now - startedAt) / durationMs)
        pivotGroup.rotation[axis] = targetAngle * easeInOutCubic(progress)
        if (progress < 1) {
          tweenFrame = requestAnimationFrame(frame)
        } else {
          tweenResolve = null
          resolve()
        }
      }

      tweenFrame = requestAnimationFrame(frame)
    })

  const animateMove = async (move: Move, generationAtStart: number): Promise<void> => {
    if (disposed || generationAtStart !== generation) return

    const spec = AXIS_CONVENTION.moves[move.base]
    const targetAngle = spec.angleRad * move.amount
    const layer = cubies.filter((cubie) => {
      const value = Math.round(cubie.position[spec.layerAxis])
      return value >= spec.min && value <= spec.max
    })

    busy = true
    pivotGroup.rotation.set(0, 0, 0)
    pivotGroup.updateMatrixWorld(true)
    for (const cubie of layer) pivotGroup.attach(cubie)

    if (reducedMotion) {
      pivotGroup.rotation[spec.axis] = targetAngle
      pivotGroup.updateMatrixWorld(true)
      finishLayerRotation(layer)
      // Highlight ngay khi bắt đầu pha chờ (không có tween ở chế độ này).
      highlightLayer(layer)
      try {
        await new Promise<void>((resolve) => window.setTimeout(resolve, REDUCED_MOTION_EASING))
      } finally {
        clearHighlight()
        if (!disposed && generationAtStart === generation) busy = false
      }
      return
    }

    // Highlight ngay khi bắt đầu tween và giữ sáng tới khi tween kết thúc.
    highlightLayer(layer, null)
    try {
      await tweenRotation(spec.axis, targetAngle, MOVE_DURATION_MS / speed, generationAtStart)
      if (disposed || generationAtStart !== generation) return
      finishLayerRotation(layer)
    } finally {
      // Mọi đường thoát (xong, generation đổi, cancelActiveTween, lỗi) đều tắt
      // highlight để sticker không bị kẹt trắng.
      clearHighlight()
      busy = false
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Public API                                                                */
  /* ------------------------------------------------------------------------ */

  const applyMove = (input: string): Promise<void> => {
    if (disposed) return Promise.resolve()
    const moves = parseMoves(input)
    const generationAtStart = generation

    const run = async (): Promise<void> => {
      for (const move of moves) {
        if (disposed || generationAtStart !== generation) return
        await animateMove(move, generationAtStart)
      }
    }

    const task = queueTail.then(run)
    queueTail = task.catch(() => undefined)
    return task
  }

  const setCubeState = (stickers: string): void => {
    generation += 1
    cancelActiveTween()
    clearHighlight()
    busy = false
    resetTransforms()
    applyStateString(stickers)
    if (activeXrayTargets !== null) applyXrayState()
  }

  const reset = (): void => {
    setCubeState(SOLVED_STATE_STRING)
  }

  const getStickerColors = (): string => {
    const colors: string[] = new Array<string>(54).fill('')
    const position = new THREE.Vector3()
    const quaternion = new THREE.Quaternion()
    const normal = new THREE.Vector3()

    for (const sticker of stickerMeshes) {
      const cubie = sticker.parent
      if (!cubie) continue
      cubie.getWorldPosition(position)
      sticker.getWorldQuaternion(quaternion)
      normal.set(0, 0, 1).applyQuaternion(quaternion)
      const slot = faceletIndexByKey.get(keyOf(position, normal))
      if (slot === undefined) continue
      colors[slot] = sticker.userData.color as string
    }

    return colors.join('')
  }

  const setSpeed = (nextSpeed: Speed): void => {
    if (!SPEEDS.includes(nextSpeed)) return
    speed = nextSpeed
  }

  const setReducedMotion = (value: boolean): void => {
    if (value === reducedMotion) return
    // Đổi chế độ giữa lúc highlight: tắt ngay để không kẹt emissive trắng.
    clearHighlight()
    reducedMotion = value
    controls.enableDamping = !value
  }

  const setFaceLabels = (value: boolean): void => {
    if (value === showFaceLabels) return
    showFaceLabels = value
    for (const label of faceLabelMeshes) label.visible = value
  }

  const setColorBlindMode = (enabled: boolean): void => {
    if (enabled === colorBlindMode) return
    colorBlindMode = enabled
    for (const sticker of stickerMeshes) {
      applyStickerVisual(sticker, sticker.userData.color as StickerColor)
    }
  }

  const setXrayTargets = (positions: ReadonlySet<string> | null): void => {
    if (positions === null && activeXrayTargets === null) return
    activeXrayTargets = positions
    applyXrayState()
  }

  const setRotateLocked = (locked: boolean): void => {
    rotateLocked = locked
    controls.enableRotate = !locked && !rotateSuspendedForDrag
    controls.enableZoom = !locked
  }

  const isRotateLocked = (): boolean => rotateLocked

  const getCameraDistance = (): number => camera.position.distanceTo(controls.target)

  const setCameraDistance = (distance: number): void => {
    const clamped = Math.min(MAX_CAMERA_DISTANCE, Math.max(MIN_CAMERA_DISTANCE, distance))
    const offset = camera.position.clone().sub(controls.target)
    if (offset.lengthSq() < 1e-6) {
      offset.set(...DEFAULT_CAMERA_POS)
    }
    offset.setLength(clamped)
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }

  const zoomIn = (factor = 0.85): void => {
    setCameraDistance(getCameraDistance() * factor)
  }

  const zoomOut = (factor = 1 / 0.85): void => {
    setCameraDistance(getCameraDistance() * factor)
  }

  const resetView = (): void => {
    const prevDamping = controls.enableDamping
    controls.enableDamping = false
    controls.update()
    camera.position.set(...DEFAULT_CAMERA_POS)
    controls.target.set(0, 0, 0)
    controls.update()
    controls.enableDamping = prevDamping
  }

  applyStateString(initialState)
  if (activeXrayTargets !== null) applyXrayState()

  /* ------------------------------------------------------------------------ */
  /* Drag-to-turn raycaster & pointer lifecycle                                */
  /* ------------------------------------------------------------------------ */

  const DRAG_TURN_THRESHOLD_PX = 14
  const raycaster = new THREE.Raycaster()
  const rayNdc = new THREE.Vector2()
  const hitCubiePos = new THREE.Vector3()
  const hitStickerQuat = new THREE.Quaternion()
  const hitNormal = new THREE.Vector3()
  const activeTouchPointers = new Set<number>()

  interface DragSession {
    pointerId: number
    startX: number
    startY: number
    cubiePosition: { x: number; y: number; z: number }
    faceNormal: { x: number; y: number; z: number }
    hitPoint: { x: number; y: number; z: number }
    triggered: boolean
  }

  let dragSession: DragSession | null = null
  let rotateSuspendedForDrag = false

  const restoreRotateAfterDrag = (): void => {
    if (!rotateSuspendedForDrag) return
    rotateSuspendedForDrag = false
    controls.enableRotate = !rotateLocked
  }

  const cancelDragSession = (): void => {
    dragSession = null
    restoreRotateAfterDrag()
  }

  const suspendRotateForDrag = (): void => {
    if (rotateSuspendedForDrag) return
    rotateSuspendedForDrag = true
    controls.enableRotate = false
  }

  const onPointerDownCapture = (event: PointerEvent): void => {
    if (disposed) return
    if (event.target !== renderer.domElement) return
    if (event.pointerType === 'mouse' && event.button !== 0) return

    if (event.pointerType === 'touch') {
      activeTouchPointers.add(event.pointerId)
      if (activeTouchPointers.size > 1) {
        // Multi-touch (pinch-zoom): hủy drag sticker ngay và trả quyền xoay/zoom cho OrbitControls.
        cancelDragSession()
        return
      }
    }

    if (!dragTurnEnabled || !onDragMoveHandler || busy) return
    if (dragSession !== null) return

    const rect = renderer.domElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    rayNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    camera.updateMatrixWorld(true)
    cubeRoot.updateMatrixWorld(true)
    raycaster.setFromCamera(rayNdc, camera)

    const hits = raycaster.intersectObjects(stickerMeshes, false)
    if (hits.length === 0) return

    const hit = hits[0]
    const sticker = hit.object as THREE.Mesh
    const cubie = sticker.parent
    if (!cubie) return

    cubie.getWorldPosition(hitCubiePos)
    if (isCenterCubiePosition(hitCubiePos)) {
      // Viên tâm không thể xoay lớp ngoài theo drag-turn -> nhường cho OrbitControls xoay góc nhìn.
      return
    }
    sticker.getWorldQuaternion(hitStickerQuat)
    hitNormal.set(0, 0, 1).applyQuaternion(hitStickerQuat)

    suspendRotateForDrag()
    dragSession = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      cubiePosition: {
        x: Math.round(hitCubiePos.x),
        y: Math.round(hitCubiePos.y),
        z: Math.round(hitCubiePos.z),
      },
      faceNormal: {
        x: Math.round(hitNormal.x),
        y: Math.round(hitNormal.y),
        z: Math.round(hitNormal.z),
      },
      hitPoint: {
        x: hit.point.x,
        y: hit.point.y,
        z: hit.point.z,
      },
      triggered: false,
    }
  }

  const onWindowPointerMove = (event: PointerEvent): void => {
    if (disposed || !dragSession) return
    if (event.pointerId !== dragSession.pointerId) return
    if (event.pointerType === 'touch' && activeTouchPointers.size > 1) {
      cancelDragSession()
      return
    }
    if (dragSession.triggered) return

    const dx = event.clientX - dragSession.startX
    const dy = event.clientY - dragSession.startY
    if (Math.hypot(dx, dy) <= DRAG_TURN_THRESHOLD_PX) return

    dragSession.triggered = true
    if (!dragTurnEnabled || !onDragMoveHandler || busy) return

    const rect = renderer.domElement.getBoundingClientRect()
    const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : camera.aspect
    const token = resolveDragTurn({
      cubiePosition: dragSession.cubiePosition,
      faceNormal: dragSession.faceNormal,
      screenDrag: { x: dx, y: dy },
      camera,
      hitPoint: dragSession.hitPoint,
      aspect,
    })
    if (token) {
      onDragMoveHandler(token)
    }
  }

  const onWindowPointerEnd = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') {
      activeTouchPointers.delete(event.pointerId)
    }
    if (dragSession && event.pointerId === dragSession.pointerId) {
      cancelDragSession()
    }
  }

  const onWindowBlur = (): void => {
    activeTouchPointers.clear()
    cancelDragSession()
  }

  container.addEventListener('pointerdown', onPointerDownCapture, { capture: true })
  if (typeof window !== 'undefined') {
    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerEnd)
    window.addEventListener('blur', onWindowBlur)
  }

  const setDragTurnEnabled = (enabled: boolean): void => {
    dragTurnEnabled = enabled
    if (!enabled) cancelDragSession()
  }

  const setOnDragMove = (handler: ((token: FaceMoveToken) => void) | null): void => {
    onDragMoveHandler = handler
    if (!handler) cancelDragSession()
  }

  /* ------------------------------------------------------------------------ */
  /* Render loop / resize / dispose                                            */
  /* ------------------------------------------------------------------------ */

  const resize = (): void => {
    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  resize()
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container)

  let lastCameraPosAttr = ''
  const syncCameraPosAttr = (): void => {
    const next = `${camera.position.x.toFixed(3)},${camera.position.y.toFixed(3)},${camera.position.z.toFixed(3)}`
    if (next === lastCameraPosAttr) return
    lastCameraPosAttr = next
    container.setAttribute('data-camera-pos', next)
  }
  syncCameraPosAttr()
  const onControlsChange = (): void => {
    syncCameraPosAttr()
  }
  if (typeof (controls as { addEventListener?: unknown }).addEventListener === 'function') {
    controls.addEventListener('change', onControlsChange)
  }

  let renderFrameId = 0
  const renderFrame = (): void => {
    if (disposed) return
    controls.update()
    renderer.render(scene, camera)
    renderFrameId = requestAnimationFrame(renderFrame)
  }
  renderFrame()

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    generation += 1
    cancelDragSession()
    activeTouchPointers.clear()
    container.removeEventListener('pointerdown', onPointerDownCapture, { capture: true })
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', onWindowPointerMove)
      window.removeEventListener('pointerup', onWindowPointerEnd)
      window.removeEventListener('pointercancel', onWindowPointerEnd)
      window.removeEventListener('blur', onWindowBlur)
    }
    cancelActiveTween()
    if (renderFrameId !== 0) cancelAnimationFrame(renderFrameId)
    clearHighlight()
    resizeObserver.disconnect()
    if (typeof (controls as { removeEventListener?: unknown }).removeEventListener === 'function') {
      controls.removeEventListener('change', onControlsChange)
    }
    controls.dispose()
    renderer.dispose()
    for (const geometry of ownedGeometries) geometry.dispose()
    for (const material of ownedMaterials) material.dispose()
    disposeXrayPlasticMaterial()
    for (const texture of ownedTextures) texture.dispose()
    colorBlindTextures.clear()
    scene.clear()
    renderer.domElement.remove()
  }

  return {
    applyMove,
    setCubeState,
    reset,
    getStickerColors,
    setSpeed,
    setReducedMotion,
    setFaceLabels,
    setColorBlindMode,
    setXrayTargets,
    setRotateLocked,
    isRotateLocked,
    setDragTurnEnabled,
    setOnDragMove,
    zoomIn,
    zoomOut,
    getCameraDistance,
    setCameraDistance,
    resetView,
    isBusy: () => busy,
    dispose,
    renderer,
    scene,
    camera,
    controls,
  }
}

export default createCubeSceneController

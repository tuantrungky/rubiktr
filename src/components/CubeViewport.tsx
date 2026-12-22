import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { CubeSceneController } from '../cube3d/CubeSceneController'
import type { Speed } from '../cube3d/constants'
import type { FaceMoveToken } from '../cube3d/dragTurn'

export interface CubeViewportProps {
  /** Trạng thái 54 sticker lúc mount; thay đổi sau đó do controller animate, effect dưới đồng bộ phòng hờ */
  stateString: string
  speed: Speed
  reducedMotion: boolean
  /** Hiện chữ U/D/L/R/F/B trên 6 viên tâm. */
  showFaceLabels?: boolean
  /** Bật ký hiệu phân biệt màu U D F B R L trên cả 54 sticker. */
  colorBlindMode?: boolean
  /** Tập vị trí cubie `"x,y,z"` giữ sáng trong chế độ X-ray; `null` để tắt. */
  xrayTargets?: ReadonlySet<string> | null
  /** Khóa xoay/zoom bằng cử chỉ tay (không ảnh hưởng double-tap khi đang mở khóa). */
  rotateLocked?: boolean
  /** Bật kéo trực tiếp trên sticker 3D để xoay lớp (mặc định: true). */
  dragTurnEnabled?: boolean
  /** Callback nhận nước xoay khi người dùng kéo trên sticker vượt 14px. */
  onDragMove?: (token: FaceMoveToken) => void
  controllerRef: { current: CubeSceneController | null }
  label?: string
}

/** Wrapper React cho CubeSceneController — chỉ khởi tạo WebGL một lần. */
export default function CubeViewport({
  stateString,
  speed,
  reducedMotion,
  showFaceLabels = false,
  colorBlindMode = false,
  xrayTargets = null,
  rotateLocked = false,
  dragTurnEnabled = true,
  onDragMove,
  controllerRef,
  label = 'Khối Rubik 3D',
}: CubeViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const rotateLockedRef = useRef(rotateLocked)
  rotateLockedRef.current = rotateLocked
  const latestPropsRef = useRef({
    stateString,
    speed,
    reducedMotion,
    showFaceLabels,
    colorBlindMode,
    xrayTargets,
    rotateLocked,
    dragTurnEnabled,
    onDragMove,
  })
  latestPropsRef.current = {
    stateString,
    speed,
    reducedMotion,
    showFaceLabels,
    colorBlindMode,
    xrayTargets,
    rotateLocked,
    dragTurnEnabled,
    onDragMove,
  }
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let controller: CubeSceneController | null = null

    void import('../cube3d/CubeSceneController')
      .then(({ createCubeSceneController }) => {
        if (cancelled) return
        const props = latestPropsRef.current
        controller = createCubeSceneController({
          container,
          initialState: props.stateString,
          speed: props.speed,
          reducedMotion: props.reducedMotion,
          showFaceLabels: props.showFaceLabels,
          colorBlindMode: props.colorBlindMode,
          xrayTargets: props.xrayTargets,
          rotateLocked: props.rotateLocked,
          dragTurnEnabled: props.dragTurnEnabled,
          onDragMove: props.onDragMove,
        })
        controllerRef.current = controller
        if (controller.getStickerColors() !== latestPropsRef.current.stateString) {
          controller.setCubeState(latestPropsRef.current.stateString)
        }
      })
      .catch((cause) => {
        if (cancelled) return
        console.error('Không khởi tạo được WebGL cho khối Rubik:', cause)
        setError(
          'Thiết bị hoặc trình duyệt của bạn chưa vẽ được khối 3D. Bạn hãy thử chuyển sang Tô màu 2D, hoặc bật tăng tốc phần cứng trong cài đặt trình duyệt rồi tải lại trang.',
        )
        controllerRef.current = null
      })

    return () => {
      cancelled = true
      controller?.dispose()
      if (controllerRef.current === controller) controllerRef.current = null
    }
    // Chỉ khởi tạo một lần; speed/reducedMotion/rotateLocked được cập nhật bên dưới.
  }, [controllerRef])

  // Double-tap / double-click lên canvas để về góc nhìn ban đầu (an toàn cho iOS & chuột).
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let activeDown: { id: number; x: number; y: number; time: number } | null = null
    let lastTap: { x: number; y: number; time: number } | null = null

    const onPointerDown = (event: PointerEvent) => {
      if (rotateLockedRef.current) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (!(event.target instanceof HTMLCanvasElement)) return
      if (activeDown && activeDown.id !== event.pointerId) {
        // Multi-touch (pinch): hủy double-tap.
        activeDown = null
        lastTap = null
        return
      }
      activeDown = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
      }
    }

    const onPointerUp = (event: PointerEvent) => {
      if (!activeDown || activeDown.id !== event.pointerId) return
      const down = activeDown
      activeDown = null
      if (rotateLockedRef.current) return
      if (!(event.target instanceof HTMLCanvasElement)) return

      const now = performance.now()
      const moveDist = Math.hypot(event.clientX - down.x, event.clientY - down.y)
      if (moveDist >= 8 || now - down.time >= 300) {
        lastTap = null
        return
      }

      if (
        lastTap &&
        now - lastTap.time <= 280 &&
        Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24
      ) {
        lastTap = null
        controllerRef.current?.resetView()
        return
      }

      lastTap = { x: event.clientX, y: event.clientY, time: now }
    }

    const onPointerCancel = () => {
      activeDown = null
      lastTap = null
    }

    container.addEventListener('pointerdown', onPointerDown)
    container.addEventListener('pointerup', onPointerUp)
    container.addEventListener('pointercancel', onPointerCancel)
    return () => {
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointerup', onPointerUp)
      container.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [controllerRef])

  // Phòng hờ lệch trạng thái (remount/navigate): chỉ set lại khi màu thật khác prop.
  useEffect(() => {
    const controller = controllerRef.current
    if (controller && controller.getStickerColors() !== stateString) {
      controller.setCubeState(stateString)
    }
  }, [controllerRef, stateString])

  useEffect(() => {
    controllerRef.current?.setSpeed(speed)
  }, [controllerRef, speed])

  useEffect(() => {
    controllerRef.current?.setReducedMotion(reducedMotion)
  }, [controllerRef, reducedMotion])

  useEffect(() => {
    controllerRef.current?.setFaceLabels(showFaceLabels)
  }, [controllerRef, showFaceLabels])

  useEffect(() => {
    controllerRef.current?.setColorBlindMode(colorBlindMode)
  }, [controllerRef, colorBlindMode])

  useEffect(() => {
    controllerRef.current?.setXrayTargets(xrayTargets ?? null)
  }, [controllerRef, xrayTargets])

  useLayoutEffect(() => {
    controllerRef.current?.setRotateLocked(rotateLocked)
  }, [controllerRef, rotateLocked])

  useLayoutEffect(() => {
    controllerRef.current?.setDragTurnEnabled(dragTurnEnabled)
  }, [controllerRef, dragTurnEnabled])

  useLayoutEffect(() => {
    controllerRef.current?.setOnDragMove(onDragMove ?? null)
  }, [controllerRef, onDragMove])

  // Phím mũi tên xoay góc nhìn quanh khối; Shift+mũi tên lên/xuống và +/- phóng to/thu nhỏ.
  const handleViewportKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const controller = controllerRef.current
    if (!controller || rotateLockedRef.current) return

    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      controller.zoomIn()
      return
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      controller.zoomOut()
      return
    }
    if (!event.key.startsWith('Arrow')) return

    if (event.shiftKey) {
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        controller.zoomIn()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        controller.zoomOut()
      }
      return
    }

    event.preventDefault()
    const target = controller.controls.target
    const offset = controller.camera.position.clone().sub(target)
    const radius = offset.length()
    if (radius < 1e-6) return
    let theta = Math.atan2(offset.x, offset.z)
    let phi = Math.acos(Math.min(1, Math.max(-1, offset.y / radius)))
    const step = 0.15
    switch (event.key) {
      case 'ArrowLeft':
        theta += step
        break
      case 'ArrowRight':
        theta -= step
        break
      case 'ArrowUp':
        phi -= step
        break
      case 'ArrowDown':
        phi += step
        break
      default:
        return
    }
    phi = Math.min(Math.PI - 0.15, Math.max(0.15, phi))
    controller.camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    )
    controller.controls.update()
  }

  return (
    <div className="cube-viewport-wrap">
      <div
        ref={containerRef}
        className="cube-viewport"
        role="img"
        tabIndex={0}
        aria-label={
          rotateLocked
            ? `${label} (đang khóa góc nhìn)`
            : `${label}. Dùng phím mũi tên để xoay góc nhìn, phím + hoặc - để phóng to, thu nhỏ.`
        }
        data-cube-state={stateString}
        onKeyDown={handleViewportKeyDown}
      />
      {error && (
        <p className="cube-viewport-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

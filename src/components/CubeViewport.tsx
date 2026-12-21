import { useEffect, useRef, useState } from 'react'
import {
  createCubeSceneController,
  type CubeSceneController,
} from '../cube3d/CubeSceneController'
import type { Speed } from '../cube3d/constants'

export interface CubeViewportProps {
  /** Trạng thái 54 sticker lúc mount; thay đổi sau đó do controller animate, effect dưới đồng bộ phòng hờ */
  stateString: string
  speed: Speed
  reducedMotion: boolean
  /** Hiện chữ U/D/L/R/F/B trên 6 viên tâm. */
  showFaceLabels?: boolean
  /** Khóa xoay/zoom bằng cử chỉ tay (không ảnh hưởng double-tap khi đang mở khóa). */
  rotateLocked?: boolean
  controllerRef: { current: CubeSceneController | null }
  label?: string
}

/** Wrapper React cho CubeSceneController — chỉ khởi tạo WebGL một lần. */
export default function CubeViewport({
  stateString,
  speed,
  reducedMotion,
  showFaceLabels = false,
  rotateLocked = false,
  controllerRef,
  label = 'Khối Rubik 3D',
}: CubeViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const initialState = useRef(stateString)
  const rotateLockedRef = useRef(rotateLocked)
  rotateLockedRef.current = rotateLocked
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let controller: CubeSceneController | null = null
    try {
      controller = createCubeSceneController({
        container,
        initialState: initialState.current,
        speed,
        reducedMotion,
        showFaceLabels,
        rotateLocked,
      })
      controllerRef.current = controller
    } catch (cause) {
      console.error('Không khởi tạo được WebGL cho khối Rubik:', cause)
      setError('Trình duyệt chưa hỗ trợ WebGL nên không thể vẽ khối 3D.')
      controllerRef.current = null
    }

    return () => {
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
    controllerRef.current?.setRotateLocked(rotateLocked)
  }, [controllerRef, rotateLocked])

  return (
    <div className="cube-viewport-wrap">
      <div
        ref={containerRef}
        className="cube-viewport"
        role="img"
        aria-label={label}
        data-cube-state={stateString}
      />
      {error && <p className="cube-viewport-error">{error}</p>}
    </div>
  )
}

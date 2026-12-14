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
  controllerRef: { current: CubeSceneController | null }
  label?: string
}

/** Wrapper React cho CubeSceneController — chỉ khởi tạo WebGL một lần. */
export default function CubeViewport({
  stateString,
  speed,
  reducedMotion,
  showFaceLabels = false,
  controllerRef,
  label = 'Khối Rubik 3D',
}: CubeViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const initialState = useRef(stateString)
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
    // Chỉ khởi tạo một lần; speed/reducedMotion được cập nhật bên dưới.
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

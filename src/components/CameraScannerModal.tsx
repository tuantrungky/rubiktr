import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { usePaintHistory } from '../hooks/usePaintHistory'
import { SolveError, deriveScheme, validateAndCanonicalize } from '../solver/solve'
import { playChime } from '../sound'
import { FACE_LABELS_VI, type FaceLetter } from '../utils/faceletModel'
import {
  classifyCubeFromLab,
  sampleFaceGrid,
  type LabColor,
  type SampleFaceResult,
} from '../camera/colorClassifier'
import { SCAN_ORDER, SCAN_STEP_BY_FACE } from '../camera/orientationGuide'
import CubeNet2D from './CubeNet2D'

const SAMPLE_CANVAS_SIZE = 240
const SAMPLE_INTERVAL_MS = 166

export interface CameraScannerModalProps {
  open: boolean
  soundEnabled?: boolean
  colorBlindMode?: boolean
  onClose: () => void
  onApplyAndSolve: (stateString: string) => void
  onEditManual: (stateString: string | null, uncertainIndices: ReadonlySet<number>) => void
}

type ScannerPhase = 'capture' | 'confirm'

const SOLVE_ERROR_GUIDANCE: readonly { readonly pattern: RegExp; readonly message: string }[] = [
  {
    pattern: /góc bị xoắn|hướng góc/i,
    message:
      'Có một viên góc bị xoắn sai hướng nên không thể giải — bạn hãy chạm vào ô có dấu ? ở góc đó để chỉnh lại màu hoặc chụp lại mặt nhé.',
  },
  {
    pattern: /cạnh bị lật|hướng cạnh/i,
    message:
      'Có một viên cạnh bị lật ngược màu nên không thể giải — bạn hãy chạm vào ô có dấu ? ở cạnh đó để đổi lại hoặc chụp lại mặt nhé.',
  },
  {
    pattern: /chẵn lẻ|hoán vị góc và cạnh/i,
    message:
      'Vị trí hai viên góc hoặc hai viên cạnh bị lệch tính chẵn lẻ (bất khả thi trên Rubik thật) — bạn hãy chạm vào ô có dấu ? để kiểm tra lại hoặc chụp lại mặt bị nhầm nhé.',
  },
  {
    pattern: /viên góc mang màu không thể|viên góc thiếu màu/i,
    message:
      'Có viên góc mang bộ 3 màu không thể tồn tại trên khối Rubik thật — bạn hãy chạm vào ô có dấu ? ở góc để sửa màu hoặc chụp lại mặt đó nhé.',
  },
  {
    pattern: /viên cạnh mang cặp màu không thể/i,
    message:
      'Có viên cạnh mang cặp màu đối diện không thể có trên Rubik thật — bạn hãy chạm vào ô có dấu ? ở cạnh để sửa màu hoặc chụp lại mặt đó nhé.',
  },
  {
    pattern: /viên bị trùng hoặc thiếu/i,
    message:
      'Có hai viên góc hoặc cạnh bị trùng màu nhau — bạn hãy chạm vào ô có dấu ? để sửa lại màu bị nhầm hoặc chụp lại mặt nhé.',
  },
  {
    pattern: /9 viên|chưa đủ màu/i,
    message:
      'Mỗi màu cần có đúng 9 ô (hiện đang thừa hoặc thiếu màu) — bạn hãy chạm vào các ô sai (hoặc ô có dấu ?) để chỉnh lại cho đủ 9 ô mỗi màu nhé.',
  },
  {
    pattern: /tâm|sơ đồ màu/i,
    message:
      'Màu của 6 viên tâm chưa đúng (6 tâm phải khác màu nhau và đúng cặp đối diện) — bạn hãy kiểm tra lại 6 ô tâm hoặc chụp lại mặt bị nhầm nhé.',
  },
  {
    pattern: /54 viên màu|6 màu WCA/i,
    message:
      'Khối chưa đủ 54 ô màu hợp lệ — bạn hãy chạm vào ô còn trống hoặc ô có dấu ? để tô đủ màu rồi thử lại nhé.',
  },
]

export function describeConfirmSolveError(error: unknown): string {
  if (error instanceof SolveError) {
    const matched = SOLVE_ERROR_GUIDANCE.find((rule) => rule.pattern.test(error.message))
    if (matched) return matched.message
    return `${error.message} Bạn hãy chạm vào ô có dấu ? để sửa lại màu hoặc chụp lại mặt bị nhầm nhé.`
  }
  return 'Khối vừa quét chưa hợp lệ — bạn hãy chạm vào ô có dấu ? để sửa lại màu hoặc chụp lại mặt bị nhầm rồi thử lại nhé.'
}

function supportsLiveCamera(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  )
}

function describeCameraError(cause: unknown): string {
  const name =
    cause && typeof cause === 'object' && 'name' in cause
      ? String((cause as { name?: unknown }).name)
      : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Trình duyệt chưa được cấp quyền camera. Trên iPhone: mở Cài đặt → Safari → Camera → Cho phép (hoặc bấm biểu tượng aA trên thanh địa chỉ), hoặc chọn chụp/tải ảnh bên dưới.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Không tìm thấy camera trên thiết bị. Bạn có thể tải ảnh từng mặt hoặc chuyển sang Tô màu 2D.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng kia rồi thử lại, hoặc chọn ảnh bên dưới.'
  }
  return 'Không mở được camera trực tiếp. Bạn hãy thử mở lại, tải ảnh từng mặt, hoặc chuyển sang Tô màu 2D.'
}

async function drawFileToSquareCanvas(
  file: File,
  canvas: HTMLCanvasElement,
): Promise<ImageData | null> {
  canvas.width = SAMPLE_CANVAS_SIZE
  canvas.height = SAMPLE_CANVAS_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      try {
        const side = Math.min(bitmap.width, bitmap.height)
        const sx = Math.floor((bitmap.width - side) / 2)
        const sy = Math.floor((bitmap.height - side) / 2)
        ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
        return ctx.getImageData(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
      } finally {
        bitmap.close()
      }
    } catch {
      // Fallback sang HTMLImageElement bên dưới nếu createImageBitmap lỗi.
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Không đọc được ảnh đã chọn.'))
      el.src = url
    })
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height)
    const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2)
    const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
    return ctx.getImageData(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function CameraScannerModal({
  open,
  soundEnabled = false,
  colorBlindMode = false,
  onClose,
  onApplyAndSolve,
  onEditManual,
}: CameraScannerModalProps) {
  const [phase, setPhase] = useState<ScannerPhase>('capture')
  const [activeFace, setActiveFace] = useState<FaceLetter>('F')
  const [retakeMode, setRetakeMode] = useState(false)
  const [facesLab, setFacesLab] = useState<Partial<Record<FaceLetter, readonly LabColor[]>>>({})
  const [liveSample, setLiveSample] = useState<SampleFaceResult | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraRetryKey, setCameraRetryKey] = useState(0)

  const [confirmState, setConfirmState] = useState<string>('')
  const [uncertainIndices, setUncertainIndices] = useState<ReadonlySet<number>>(new Set())
  const [centerWarning, setCenterWarning] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const confirmHistory = usePaintHistory('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  // Trap Tab thủ công ở hai đầu danh sách focusable để focus không rời dialog
  // khi Tab vòng qua nút cuối (kể cả khi trình duyệt trả focus về <body>).
  const handleDialogKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.tabIndex >= 0)
    if (focusable.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    const atBoundary = event.shiftKey ? active === first : active === last
    if (atBoundary || active === dialog || active === document.body) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    }
  }
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const stopCameraStream = useCallback(() => {
    const stream = streamRef.current
    if (stream) {
      for (const track of stream.getTracks()) {
        track.onended = null
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraReady(false)
  }, [])

  // Reset trạng thái mỗi khi mở modal.
  useEffect(() => {
    if (!open) {
      stopCameraStream()
      return
    }
    setPhase('capture')
    setActiveFace('F')
    setRetakeMode(false)
    setFacesLab({})
    setLiveSample(null)
    setCameraError(null)
    setConfirmState('')
    setUncertainIndices(new Set())
    setCenterWarning(null)
    setConfirmError(null)
  }, [open, stopCameraStream])

  // Mở/đóng bằng <dialog> gốc như ButtonCustomizationModal: showModal() tự
  // trap Tab + inert nền, Esc đi qua onCancel; đóng xong trả focus về nút mở.
  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && !el.open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      el.showModal()
    } else if (!open && el.open) {
      el.close()
      const target = returnFocusRef.current
      if (target?.isConnected) target.focus()
      returnFocusRef.current = null
    }
    return () => {
      if (el.open) el.close()
    }
  }, [open])

  // Khởi động / dừng camera theo phase & visibilitychange.
  useEffect(() => {
    if (!open || phase !== 'capture') {
      stopCameraStream()
      return
    }

    if (!supportsLiveCamera()) {
      setCameraError(
        'Kết nối hiện tại chưa hỗ trợ camera trực tiếp — hãy chụp/tải ảnh từng mặt bên dưới hoặc mở bằng HTTPS trên Safari.',
      )
      setCameraReady(false)
      return
    }

    let cancelled = false
    setCameraError(null)
    setCameraReady(false)

    void navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        streamRef.current = stream
        for (const track of stream.getTracks()) {
          track.onended = () => {
            if (!cancelled) {
              setCameraReady(false)
              setCameraError('Luồng camera đã bị ngắt. Bấm "Thử mở lại camera" hoặc tải ảnh.')
            }
          }
        }
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          void video
            .play()
            .then(() => {
              if (!cancelled) setCameraReady(true)
            })
            .catch(() => {
              if (!cancelled) setCameraReady(true)
            })
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setCameraError(describeCameraError(cause))
          setCameraReady(false)
        }
      })

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopCameraStream()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      stopCameraStream()
    }
  }, [cameraRetryKey, open, phase, stopCameraStream])

  const getOffscreenCanvas = useCallback((): HTMLCanvasElement => {
    if (!canvasRef.current) {
      const c = document.createElement('canvas')
      c.width = SAMPLE_CANVAS_SIZE
      c.height = SAMPLE_CANVAS_SIZE
      canvasRef.current = c
    }
    return canvasRef.current
  }, [])

  const sampleCurrentVideoFrame = useCallback((): SampleFaceResult | null => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null
    }
    const canvas = getOffscreenCanvas()
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    const side = Math.min(video.videoWidth, video.videoHeight)
    const sx = Math.floor((video.videoWidth - side) / 2)
    const sy = Math.floor((video.videoHeight - side) / 2)
    ctx.drawImage(video, sx, sy, side, side, 0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
    const imageData = ctx.getImageData(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE)
    const inset = Math.round(SAMPLE_CANVAS_SIZE * 0.08)
    return sampleFaceGrid(imageData, {
      x: inset,
      y: inset,
      size: SAMPLE_CANVAS_SIZE - inset * 2,
    })
  }, [getOffscreenCanvas])

  // Lấy mẫu live tối đa 6 Hz để hiển thị gợi ý sáng/chói và lưới preview 3×3.
  useEffect(() => {
    if (!open || phase !== 'capture' || !cameraReady) return
    const timer = window.setInterval(() => {
      const sample = sampleCurrentVideoFrame()
      if (sample) setLiveSample(sample)
    }, SAMPLE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [cameraReady, open, phase, sampleCurrentVideoFrame])

  const finalizeAllFaces = useCallback(
    (nextFaces: Partial<Record<FaceLetter, readonly LabColor[]>>) => {
      const complete = {} as Record<FaceLetter, readonly LabColor[]>
      for (const face of SCAN_ORDER) {
        const entry = nextFaces[face]
        if (!entry) return
        complete[face] = entry
      }
      const classified = classifyCubeFromLab(complete)
      setConfirmState(classified.stateString)
      setUncertainIndices(classified.uncertainIndices)
      setCenterWarning(classified.centerWarning)
      setConfirmError(null)
      confirmHistory.reset(classified.stateString)
      stopCameraStream()
      setPhase('confirm')
    },
    [confirmHistory, stopCameraStream],
  )

  const recordFaceSample = useCallback(
    (face: FaceLetter, sample: SampleFaceResult) => {
      if (soundEnabled) playChime()
      const nextFaces = { ...facesLab, [face]: sample.samples }
      setFacesLab(nextFaces)
      setLiveSample(sample)

      if (retakeMode && SCAN_ORDER.every((f) => Boolean(nextFaces[f]))) {
        setRetakeMode(false)
        finalizeAllFaces(nextFaces)
        return
      }

      const currentIdx = SCAN_ORDER.indexOf(face)
      const nextMissing =
        SCAN_ORDER.slice(currentIdx + 1).find((f) => !nextFaces[f]) ??
        SCAN_ORDER.find((f) => !nextFaces[f])
      if (nextMissing) {
        setActiveFace(nextMissing)
      } else {
        finalizeAllFaces(nextFaces)
      }
    },
    [facesLab, finalizeAllFaces, retakeMode, soundEnabled],
  )

  const handleCaptureShutter = () => {
    const fresh = sampleCurrentVideoFrame() ?? liveSample
    if (!fresh) {
      setCameraError('Camera chưa sẵn sàng khung hình — đợi 1 giây rồi bấm lại nhé.')
      return
    }
    recordFaceSample(activeFace, fresh)
  }

  const handleUploadFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const canvas = getOffscreenCanvas()
      const imageData = await drawFileToSquareCanvas(file, canvas)
      if (!imageData) {
        setCameraError('Không xử lý được ảnh vừa chọn.')
        return
      }
      const sample = sampleFaceGrid(imageData)
      setCameraError(null)
      recordFaceSample(activeFace, sample)
    } catch {
      setCameraError('Không đọc được ảnh vừa chọn — bạn hãy thử ảnh khác hoặc Tô màu 2D.')
    }
  }

  const handleRetakeFace = (face: FaceLetter) => {
    setActiveFace(face)
    setRetakeMode(true)
    setLiveSample(null)
    setCameraError(null)
    setPhase('capture')
  }

  const handleConfirmChangeState = (nextState: string) => {
    confirmHistory.push(nextState)
    setConfirmState(nextState)
    setConfirmError(null)
    // Xóa dấu ? ở các ô vừa được người dùng sửa tay.
    setUncertainIndices((prev) => {
      if (prev.size === 0) return prev
      const updated = new Set(prev)
      for (const idx of prev) {
        if (nextState[idx] !== confirmState[idx]) {
          updated.delete(idx)
        }
      }
      return updated
    })
  }

  const handleConfirmApply = () => {
    try {
      validateAndCanonicalize(confirmState, deriveScheme(confirmState))
    } catch (error) {
      setConfirmError(describeConfirmSolveError(error))
      return
    }
    stopCameraStream()
    onApplyAndSolve(confirmState)
  }

  const stepMeta = SCAN_STEP_BY_FACE[activeFace]
  const capturedCount = useMemo(
    () => SCAN_ORDER.filter((face) => Boolean(facesLab[face])).length,
    [facesLab],
  )

  return (
    <dialog
      ref={dialogRef}
      className="camera-scanner-modal"
      aria-label="Quét Rubik bằng camera"
      onKeyDown={handleDialogKeyDown}
      onCancel={(event) => {
        event.preventDefault()
        stopCameraStream()
        onClose()
      }}
    >
        <header className="camera-scanner-header">
          <div>
            <h2>
              {phase === 'capture'
                ? `Quét mặt ${stepMeta.stepNumber}/6 · ${stepMeta.title}`
                : 'Kiểm tra & xác nhận màu'}
            </h2>
            <p className="muted camera-scanner-subtitle">
              {phase === 'capture'
                ? stepMeta.shortCue
                : uncertainIndices.size > 0
                  ? `Đã quét 6/6 mặt · Cần kiểm tra ${uncertainIndices.size} ô (?)`
                  : 'Đã quét 6/6 mặt · Kiểm tra lại màu trước khi giải'}
            </p>
          </div>
          <button
            type="button"
            className="button camera-scanner-close"
            aria-label="Đóng quét camera"
            onClick={() => {
              stopCameraStream()
              onClose()
            }}
          >
            ✕ Đóng
          </button>
        </header>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          aria-label="Chọn hoặc chụp ảnh mặt Rubik"
          onChange={handleUploadFile}
        />

        {phase === 'capture' ? (
          <div className="camera-scanner-capture">
            <div className="camera-step-pills" role="group" aria-label="Tiến độ 6 mặt">
              {SCAN_ORDER.map((face) => {
                const done = Boolean(facesLab[face])
                const active = face === activeFace
                return (
                  <button
                    key={face}
                    type="button"
                    className={`camera-step-pill${active ? ' active' : ''}${done ? ' done' : ''}`}
                    aria-pressed={active}
                    aria-label={`Mặt ${face} ${FACE_LABELS_VI[face]}${done ? ' đã chụp' : ''}`}
                    onClick={() => setActiveFace(face)}
                  >
                    {face}
                    {done ? ' ✓' : ''}
                  </button>
                )
              })}
            </div>

            <div className="camera-flip-guide" role="status">
              <span className="camera-flip-arrow" aria-hidden="true">
                {stepMeta.arrowGlyph}
              </span>
              <div>
                <strong>{stepMeta.flipCue}</strong>
                <div className="camera-edge-hints">
                  <span>{stepMeta.topHint}</span>
                  <span>·</span>
                  <span>{stepMeta.leftHint}</span>
                </div>
              </div>
            </div>

            <div className="camera-stage-frame">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="camera-scanner-video"
              />
              <div className="camera-reticle" aria-hidden="true">
                {Array.from({ length: 9 }, (_, cell) => {
                  const rgb = liveSample?.previewRgb[cell]
                  const bg = rgb ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` : 'transparent'
                  return (
                    <span
                      key={cell}
                      className={`camera-reticle-cell${cell === 4 ? ' is-center' : ''}`}
                    >
                      <span
                        className="camera-reticle-dot"
                        style={{ '--dot-color': bg } as CSSProperties}
                      />
                    </span>
                  )
                })}
              </div>
            </div>

            {liveSample?.warning ? (
              <p className="camera-quality-hint is-warn" role="status">
                {liveSample.warning.message}
              </p>
            ) : cameraReady ? (
              <p className="camera-quality-hint is-ok" role="status">
                Đặt 9 ô vừa khít lưới rồi bấm Chụp ({capturedCount}/6 mặt)
              </p>
            ) : null}

            {cameraError && (
              <div className="camera-error-box" role="alert">
                <p>{cameraError}</p>
                <div className="camera-error-actions">
                  {supportsLiveCamera() && (
                    <button
                      type="button"
                      className="button"
                      onClick={() => setCameraRetryKey((k) => k + 1)}
                    >
                      🔄 Thử mở lại camera
                    </button>
                  )}
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    📷 Chụp / Tải ảnh mặt {activeFace}
                  </button>
                </div>
              </div>
            )}

            <div className="camera-capture-actions">
              <button
                type="button"
                className="button camera-action-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                📁 Tải ảnh
              </button>
              <button
                type="button"
                className="button primary camera-shutter-btn"
                disabled={!cameraReady}
                onClick={handleCaptureShutter}
              >
                📸 Chụp mặt {activeFace}
              </button>
              <button
                type="button"
                className="button camera-action-btn"
                onClick={() => {
                  stopCameraStream()
                  onEditManual(confirmState.length === 54 ? confirmState : null, uncertainIndices)
                }}
              >
                🎨 Tô màu 2D
              </button>
            </div>
          </div>
        ) : (
          <div className="camera-scanner-confirm">
            {centerWarning && (
              <p className="facelet-message" role="alert">
                {centerWarning}
              </p>
            )}
            {confirmError && (
              <p className="facelet-message" role="alert">
                {confirmError}
              </p>
            )}

            <CubeNet2D
              stateString={confirmState}
              mode="paint"
              colorBlindMode={colorBlindMode}
              uncertainIndices={uncertainIndices}
              canUndo={confirmHistory.canUndo}
              canRedo={confirmHistory.canRedo}
              onUndo={() => {
                const prev = confirmHistory.undo()
                if (prev !== null) {
                  setConfirmState(prev)
                  setConfirmError(null)
                }
              }}
              onRedo={() => {
                const next = confirmHistory.redo()
                if (next !== null) {
                  setConfirmState(next)
                  setConfirmError(null)
                }
              }}
              onChangeState={handleConfirmChangeState}
            />

            <div className="camera-retake-bar" role="group" aria-label="Chụp lại từng mặt">
              <span className="camera-retake-label">Chụp lại mặt:</span>
              {SCAN_ORDER.map((face) => (
                <button
                  key={face}
                  type="button"
                  className="button camera-retake-btn"
                  aria-label={`Chụp lại mặt ${face}`}
                  onClick={() => handleRetakeFace(face)}
                >
                  ↻ {face}
                </button>
              ))}
            </div>

            <div className="camera-confirm-actions">
              <button
                type="button"
                className="button"
                onClick={() => {
                  stopCameraStream()
                  onEditManual(confirmState, uncertainIndices)
                }}
              >
                🎨 Chỉnh tay (Tô màu 2D)
              </button>
              <button type="button" className="button primary" onClick={handleConfirmApply}>
                ✨ Áp dụng &amp; Giải
              </button>
            </div>
          </div>
        )}
    </dialog>
  )
}

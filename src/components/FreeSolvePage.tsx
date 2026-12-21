import { useCallback, useEffect, useRef, useState } from 'react'
import { createSolvedCube, CubeEngine, SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { invertMove, parseMoves } from '../../shared/notation'
import { generateScramble } from '../../shared/scramble'
import type { Speed } from '../cube3d/constants'
import type { CubeSceneController } from '../cube3d/CubeSceneController'
import { createMultiPlanClient, type MultiPlanClient } from '../solver/planClient'
import type { PlanKind, SolvePlan } from '../solver/multiplan'
import { deriveScheme, SolveError, validateAndCanonicalize } from '../solver/solve'
import ControlBar from './ControlBar'
import CubeNet2D from './CubeNet2D'
import CubeStage from './CubeStage'
import CubeViewport from './CubeViewport'
import { moveForKey, type KeyMap } from './FacePad'
import { useFaceMoveQueue } from '../hooks/useFaceMoveQueue'
import { usePaintHistory } from '../hooks/usePaintHistory'
import { EMPTY } from '../utils/faceletModel'
import CameraScannerModal from './CameraScannerModal'
import SolutionsPanel from './SolutionsPanel'

export type FreeSolveView = '3d' | '2d'
export type FreeSolveInputMode = 'rotate' | 'paint'

export interface FreeSolvePageProps {
  view: FreeSolveView
  onViewChange: (view: FreeSolveView) => void
  speed: Speed
  onSpeedChange: (speed: Speed) => void
  reducedMotion: boolean
  keymap: KeyMap
  rotateLocked?: boolean
  onToggleRotateLocked?: () => void
  showFaceLabels?: boolean
  onToggleFaceLabels?: () => void
  soundEnabled?: boolean
  onOpenLesson?: (lessonId: string) => void
}

const DEFAULT_ACTIVE_PLAN: PlanKind = 'fast'

export default function FreeSolvePage({
  view,
  onViewChange,
  speed,
  onSpeedChange,
  reducedMotion,
  keymap,
  rotateLocked: rotateLockedProp,
  onToggleRotateLocked,
  showFaceLabels: showFaceLabelsProp,
  onToggleFaceLabels,
  soundEnabled = false,
  onOpenLesson,
}: FreeSolvePageProps) {
  const [localRotateLocked, setLocalRotateLocked] = useState(false)
  const [localShowFaceLabels, setLocalShowFaceLabels] = useState(false)
  const rotateLocked = rotateLockedProp ?? localRotateLocked
  const showFaceLabels = showFaceLabelsProp ?? localShowFaceLabels
  const handleToggleRotateLocked = onToggleRotateLocked ?? (() => setLocalRotateLocked((p) => !p))
  const handleToggleFaceLabels = onToggleFaceLabels ?? (() => setLocalShowFaceLabels((p) => !p))
  const engineRef = useRef<CubeEngine>(createSolvedCube())
  const controllerRef = useRef<CubeSceneController | null>(null)
  const workerClientRef = useRef<MultiPlanClient | null>(null)
  const cancelSolveRef = useRef<(() => void) | null>(null)
  const jobRef = useRef(0)
  const busyRef = useRef(false)

  const [inputMode, setInputMode] = useState<FreeSolveInputMode>('rotate')
  const [stateString, setStateString] = useState(SOLVED_STATE_STRING)
  const [busy, setBusy] = useState(false)
  const [activeMove, setActiveMove] = useState<string | null>(null)

  const [showSolutions, setShowSolutions] = useState(false)
  const [solveStartState, setSolveStartState] = useState<string | null>(null)
  const [plans, setPlans] = useState<Partial<Record<PlanKind, SolvePlan>>>({})
  const [activePlan, setActivePlan] = useState<PlanKind>(DEFAULT_ACTIVE_PLAN)
  const [solving, setSolving] = useState(false)
  const [extendingImpossible, setExtendingImpossible] = useState(false)
  const [progressText, setProgressText] = useState<string | null>(null)
  const [solveError, setSolveError] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  const [stepIndex, setStepIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [manualCancelToast, setManualCancelToast] = useState<string | null>(null)
  const [paintNotice, setPaintNotice] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [uncertainIndices, setUncertainIndices] = useState<ReadonlySet<number>>(new Set())
  const [queueResetCount, setQueueResetCount] = useState(0)

  const paintHistory = usePaintHistory(SOLVED_STATE_STRING)
  const paintDraftRef = useRef<string | null>(null)
  const hasUnsavedPaintDraftRef = useRef(false)

  const activePlanObj = plans[activePlan] ?? null
  const isSolved = stateString === SOLVED_STATE_STRING

  // Khởi tạo Worker lazily khi vào tab Tự do và warm-up bảng pruning.
  useEffect(() => {
    const client = createMultiPlanClient()
    workerClientRef.current = client
    client.warmup()
    return () => {
      cancelSolveRef.current?.()
      client.dispose()
      if (workerClientRef.current === client) workerClientRef.current = null
    }
  }, [])

  const applyImmediateState = useCallback((nextState: string) => {
    jobRef.current += 1
    busyRef.current = false
    setBusy(false)
    setIsPlaying(false)
    setActiveMove(null)
    engineRef.current = new CubeEngine(nextState)
    controllerRef.current?.setCubeState(nextState)
    setStateString(nextState)
  }, [])

  const clearSolutions = useCallback(() => {
    cancelSolveRef.current?.()
    cancelSolveRef.current = null
    setShowSolutions(false)
    setSolveStartState(null)
    setPlans({})
    setSolving(false)
    setExtendingImpossible(false)
    setProgressText(null)
    setStepIndex(0)
    setIsPlaying(false)
  }, [])

  /** Chạy một nước xoay đồng bộ lên cả engine, 3D controller và 2D activeMove highlight. */
  const animateSingleMove = useCallback(
    async (token: string, expectedJob: number): Promise<boolean> => {
      if (expectedJob !== jobRef.current) return false
      setActiveMove(token)

      const controller = controllerRef.current
      if (controller && view === '3d' && inputMode === 'rotate') {
        engineRef.current.applyMove(token)
        await controller.applyMove(token)
        if (expectedJob !== jobRef.current) return false
        setStateString(engineRef.current.getStateString())
        setActiveMove(null)
        return true
      }

      // Chế độ 2D: highlight mặt đang xoay rồi cập nhật net 2D.
      const waitMs = reducedMotion ? 0 : Math.round(240 / speed)
      if (waitMs > 0) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, waitMs))
        if (expectedJob !== jobRef.current) return false
      }
      engineRef.current.applyMove(token)
      const nextState = engineRef.current.getStateString()
      controllerRef.current?.setCubeState(nextState)
      setStateString(nextState)
      setActiveMove(null)
      return true
    },
    [inputMode, reducedMotion, speed, view],
  )

  useEffect(() => {
    if (!manualCancelToast) return
    const timer = window.setTimeout(() => setManualCancelToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [manualCancelToast])

  const handleFaceMove = useCallback(
    (token: string) => {
      if (busyRef.current || solving || isPlaying) return
      setSolveError(null)
      setStatusNotice(null)
      // Nếu người dùng tự xoay tay khi đang mở lời giải, ẩn lời giải cũ và báo toast 1 dòng.
      if (showSolutions) {
        clearSolutions()
        setManualCancelToast('Đã hủy lời giải vì bạn xoay thủ công.')
      }

      const job = ++jobRef.current
      busyRef.current = true
      setBusy(true)
      void animateSingleMove(token, job).finally(() => {
        if (job === jobRef.current) {
          busyRef.current = false
          setBusy(false)
          setActiveMove(null)
        }
      })
    },
    [animateSingleMove, clearSolutions, isPlaying, showSolutions, solving],
  )

  const handleRandom = useCallback(() => {
    setSolveError(null)
    setStatusNotice(null)
    setManualCancelToast(null)
    setPaintNotice(null)
    setQueueResetCount((count) => count + 1)
    clearSolutions()
    if (inputMode === 'paint' && hasUnsavedPaintDraftRef.current) {
      paintDraftRef.current = stateString
    }
    setInputMode('rotate')
    const scramble = generateScramble(20)
    const cube = createSolvedCube().applyMoves(scramble)
    applyImmediateState(cube.getStateString())
  }, [applyImmediateState, clearSolutions, inputMode, stateString])

  const handleReset = useCallback(() => {
    setSolveError(null)
    setStatusNotice(null)
    setManualCancelToast(null)
    setPaintNotice(null)
    setQueueResetCount((count) => count + 1)
    clearSolutions()
    hasUnsavedPaintDraftRef.current = false
    paintDraftRef.current = null
    setUncertainIndices(new Set())
    if (inputMode === 'paint') {
      paintHistory.push(SOLVED_STATE_STRING)
    } else {
      paintHistory.reset(SOLVED_STATE_STRING)
    }
    applyImmediateState(SOLVED_STATE_STRING)
  }, [applyImmediateState, clearSolutions, inputMode, paintHistory])

  const handlePaintChange = useCallback(
    (nextState: string) => {
      setSolveError(null)
      setStatusNotice(null)
      if (showSolutions) clearSolutions()
      paintHistory.push(nextState)
      paintDraftRef.current = nextState
      hasUnsavedPaintDraftRef.current = true
      setUncertainIndices((prev) => {
        if (prev.size === 0) return prev
        const updated = new Set(prev)
        for (const idx of prev) {
          if (nextState[idx] !== stateString[idx]) updated.delete(idx)
        }
        return updated
      })
      const clearedAll = EMPTY.repeat(54)
      if (nextState === clearedAll && stateString !== clearedAll) {
        setPaintNotice('Đã xoá trắng — bấm Hoàn tác để khôi phục')
      } else {
        setPaintNotice(null)
      }
      setStateString(nextState)
    },
    [clearSolutions, paintHistory, showSolutions, stateString],
  )

  const handlePaintUndo = useCallback(() => {
    const restored = paintHistory.undo()
    if (restored === null) return
    setSolveError(null)
    setStatusNotice(null)
    setPaintNotice(null)
    paintDraftRef.current = restored
    hasUnsavedPaintDraftRef.current = true
    setStateString(restored)
  }, [paintHistory])

  const handlePaintRedo = useCallback(() => {
    const restored = paintHistory.redo()
    if (restored === null) return
    setSolveError(null)
    setStatusNotice(null)
    setPaintNotice(null)
    paintDraftRef.current = restored
    hasUnsavedPaintDraftRef.current = true
    setStateString(restored)
  }, [paintHistory])

  const solveForState = useCallback((targetState: string) => {
    setSolveError(null)
    setStatusNotice(null)

    let canonicalState: string
    let scheme
    try {
      const validated = validateAndCanonicalize(targetState, deriveScheme(targetState))
      canonicalState = validated.canonical
      scheme = validated.scheme
    } catch (cause) {
      setSolveError(
        cause instanceof SolveError
          ? cause.message
          : 'Trạng thái khối chưa hợp lệ — bé kiểm tra lại màu các mặt nhé!',
      )
      return
    }

    if (canonicalState === SOLVED_STATE_STRING) {
      setStatusNotice('Khối đã giải xong — hãy bấm Ngẫu nhiên hoặc xoay thử nhé!')
      return
    }

    const client = workerClientRef.current
    if (!client) return

    cancelSolveRef.current?.()
    jobRef.current += 1
    busyRef.current = false
    setBusy(false)
    setIsPlaying(false)
    setActiveMove(null)

    const snapshot = targetState
    engineRef.current = new CubeEngine(snapshot)
    controllerRef.current?.setCubeState(snapshot)
    setStateString(snapshot)
    hasUnsavedPaintDraftRef.current = false
    paintDraftRef.current = null
    setPaintNotice(null)
    setUncertainIndices(new Set())

    setInputMode('rotate')
    setSolveStartState(snapshot)
    setShowSolutions(true)
    setPlans({})
    setActivePlan('fast')
    setStepIndex(0)
    setSolving(true)
    setExtendingImpossible(false)
    setProgressText('Đang tính 4 phương án giải…')
    setManualCancelToast(null)
    setQueueResetCount((count) => count + 1)

    cancelSolveRef.current = client.solve(
      {
        state: snapshot,
        colorScheme: scheme,
        plans: ['lesson', 'easy', 'fast', 'impossible'],
        timeBudgetMs: 2000,
      },
      {
        onPlan: (plan) => {
          setPlans((prev) => ({ ...prev, [plan.kind]: plan }))
        },
        onProgress: (p) => {
          if (p.plan === 'impossible') {
            setProgressText(`Đang tìm lời giải ≤21 bước (độ sâu ${p.depth1})…`)
          }
        },
        onDone: () => {
          setSolving(false)
          setProgressText(null)
        },
        onError: (message) => {
          setSolving(false)
          setProgressText(null)
          setSolveError(message)
        },
      },
    )
  }, [])

  const handleSolve = useCallback(() => {
    solveForState(stateString)
  }, [solveForState, stateString])

  const handleCameraApplyAndSolve = useCallback(
    (scannedState: string) => {
      setCameraOpen(false)
      paintHistory.reset(scannedState)
      solveForState(scannedState)
    },
    [paintHistory, solveForState],
  )

  const handleCameraEditManual = useCallback(
    (scannedState: string | null, uncertain: ReadonlySet<number>) => {
      setCameraOpen(false)
      clearSolutions()
      setSolveError(null)
      setPaintNotice(null)
      setInputMode('paint')
      if (scannedState && scannedState.length === 54) {
        paintHistory.push(scannedState)
        paintDraftRef.current = scannedState
        hasUnsavedPaintDraftRef.current = true
        setUncertainIndices(uncertain)
        setStateString(scannedState)
        setStatusNotice('Đã chuyển ảnh quét sang Tô màu 2D — chạm các ô ? để chỉnh lại.')
      } else {
        setUncertainIndices(new Set())
      }
    },
    [clearSolutions, paintHistory],
  )

  const handleExtendImpossible = useCallback(() => {
    if (!solveStartState || solveStartState.includes('.') || extendingImpossible) return
    const client = workerClientRef.current
    if (!client) return
    let scheme
    try {
      scheme = deriveScheme(solveStartState)
    } catch {
      return
    }

    const currentLen = plans.impossible?.length ?? 25
    const nextTarget = Math.min(21, Math.max(1, currentLen - 1))
    setExtendingImpossible(true)
    cancelSolveRef.current?.()

    cancelSolveRef.current = client.solve(
      {
        state: solveStartState,
        colorScheme: scheme,
        plans: ['impossible'],
        timeBudgetMs: 3000,
        maxImpossibleMoves: nextTarget,
      },
      {
        onPlan: (plan) => {
          setPlans((prev) => {
            const existing = prev.impossible
            if (existing && existing.length <= plan.length) return prev
            return { ...prev, impossible: plan }
          })
        },
        onDone: () => setExtendingImpossible(false),
        onError: () => setExtendingImpossible(false),
      },
    )
  }, [extendingImpossible, plans.impossible, solveStartState])

  /** Nhảy tức thì tới bước `targetIndex` của phương án đang chọn. */
  const seekToStep = useCallback(
    (targetIndex: number, planOverride?: SolvePlan | null) => {
      const plan = planOverride ?? activePlanObj
      if (!plan || !solveStartState) return
      const clamped = Math.max(0, Math.min(targetIndex, plan.moves.length))
      const cube = new CubeEngine(solveStartState)
      if (clamped > 0) cube.applyMoves(plan.moves.slice(0, clamped))
      applyImmediateState(cube.getStateString())
      setStepIndex(clamped)
    },
    [activePlanObj, applyImmediateState, solveStartState],
  )

  const handleSelectPlan = useCallback(
    (kind: PlanKind) => {
      setActivePlan(kind)
      const nextPlan = plans[kind]
      if (nextPlan && solveStartState) {
        seekToStep(0, nextPlan)
      } else {
        setIsPlaying(false)
        setStepIndex(0)
      }
    },
    [plans, seekToStep, solveStartState],
  )

  const stepForwardOnce = useCallback(() => {
    if (!activePlanObj || busyRef.current) return
    if (stepIndex >= activePlanObj.moves.length) return
    const token = activePlanObj.moves[stepIndex]
    const job = ++jobRef.current
    busyRef.current = true
    setBusy(true)
    void animateSingleMove(token, job).then((ok) => {
      if (job !== jobRef.current) return
      busyRef.current = false
      setBusy(false)
      if (ok) setStepIndex((prev) => prev + 1)
    })
  }, [activePlanObj, animateSingleMove, stepIndex])

  const stepBackwardOnce = useCallback(() => {
    if (!activePlanObj || stepIndex <= 0) return
    if (busyRef.current) {
      seekToStep(stepIndex - 1)
      return
    }
    const prevToken = activePlanObj.moves[stepIndex - 1]
    const inverseToken = invertMove(parseMoves(prevToken)[0]).token
    const job = ++jobRef.current
    busyRef.current = true
    setBusy(true)
    setIsPlaying(false)
    setStepIndex((prev) => Math.max(0, prev - 1))
    void animateSingleMove(inverseToken, job).finally(() => {
      if (job === jobRef.current) {
        busyRef.current = false
        setBusy(false)
      }
    })
  }, [activePlanObj, animateSingleMove, seekToStep, stepIndex])

  const handleReplay = useCallback(() => {
    if (!activePlanObj) return
    seekToStep(0)
    setIsPlaying(true)
  }, [activePlanObj, seekToStep])

  const handleTogglePlay = useCallback(() => {
    if (!activePlanObj || activePlanObj.moves.length === 0) return
    if (isPlaying) {
      if (busyRef.current) seekToStep(stepIndex)
      else setIsPlaying(false)
      return
    }
    if (stepIndex >= activePlanObj.moves.length) {
      seekToStep(0)
    }
    setIsPlaying(true)
  }, [activePlanObj, isPlaying, seekToStep, stepIndex])

  // Auto-play loop
  useEffect(() => {
    if (!isPlaying || !activePlanObj) return
    if (stepIndex >= activePlanObj.moves.length) {
      setIsPlaying(false)
      return
    }
    if (busyRef.current) return

    let cancelled = false
    const token = activePlanObj.moves[stepIndex]
    const job = ++jobRef.current
    busyRef.current = true
    setBusy(true)

    const timer = window.setTimeout(() => {
      if (cancelled || job !== jobRef.current) return
      void animateSingleMove(token, job).then((ok) => {
        if (job !== jobRef.current) return
        busyRef.current = false
        setBusy(false)
        if (ok) setStepIndex((prev) => prev + 1)
        else setIsPlaying(false)
      })
    }, 80)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [activePlanObj, animateSingleMove, isPlaying, stepIndex])

  const switchToPaint = useCallback(() => {
    clearSolutions()
    setInputMode('paint')
    setSolveError(null)
    setPaintNotice(null)
    if (hasUnsavedPaintDraftRef.current && paintDraftRef.current !== null) {
      if (paintDraftRef.current !== stateString) {
        setStateString(paintDraftRef.current)
        setStatusNotice('Đang giữ bản tô màu dở dang')
      }
    } else {
      paintHistory.reset(stateString)
      paintDraftRef.current = stateString
    }
  }, [clearSolutions, paintHistory, stateString])

  const switchToRotate = useCallback(
    (nextView?: FreeSolveView) => {
      setInputMode('rotate')
      setSolveError(null)
      setPaintNotice(null)
      if (inputMode === 'paint') {
        if (stateString.includes('.')) {
          paintDraftRef.current = stateString
          hasUnsavedPaintDraftRef.current = true
          const fallback = engineRef.current.getStateString()
          controllerRef.current?.setCubeState(fallback)
          setStateString(fallback)
        } else {
          engineRef.current = new CubeEngine(stateString)
          controllerRef.current?.setCubeState(stateString)
        }
      }
      if (nextView) onViewChange(nextView)
    },
    [inputMode, onViewChange, stateString],
  )

  const is2DShown = view === '2d' || inputMode === 'paint'
  const enqueueFaceMove = useFaceMoveQueue({
    busy,
    enabled: inputMode === 'rotate' && !solving && !isPlaying && !is2DShown,
    onMove: handleFaceMove,
    resetKey: `${queueResetCount}:${inputMode}:${view}`,
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (inputMode !== 'rotate') return
      if (event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) {
          return
        }
      }
      const token = moveForKey(event.key, keymap, event.shiftKey)
      if (!token || busyRef.current) return
      event.preventDefault()
      handleFaceMove(token)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleFaceMove, inputMode, keymap])

  return (
    <section className="workspace free-solve-workspace" aria-label="Chế độ Tự do">
      <div className="viewport-card free-solve-stage">
        <div className="free-solve-toolbar">
          <div className="segmented-group" role="tablist" aria-label="Góc nhìn khối">
            <button
              type="button"
              role="tab"
              aria-selected={!is2DShown}
              className={`segmented-btn${!is2DShown ? ' active' : ''}`}
              disabled={busy}
              onClick={() => switchToRotate('3d')}
            >
              3D
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={is2DShown}
              className={`segmented-btn${is2DShown ? ' active' : ''}`}
              disabled={busy}
              onClick={() => onViewChange('2d')}
            >
              2D
            </button>
          </div>

          <div className="segmented-group" role="tablist" aria-label="Cách nhập khối">
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'rotate'}
              className={`segmented-btn${inputMode === 'rotate' ? ' active' : ''}`}
              disabled={busy}
              onClick={() => switchToRotate()}
            >
              Xoay mặt
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'paint'}
              className={`segmented-btn${inputMode === 'paint' ? ' active' : ''}`}
              disabled={busy}
              onClick={switchToPaint}
            >
              Tô màu 2D
            </button>
          </div>
        </div>

        {!is2DShown ? (
          <CubeStage
            sticky
            viewport={
              <CubeViewport
                stateString={stateString}
                speed={speed}
                reducedMotion={reducedMotion}
                showFaceLabels={showFaceLabels}
                rotateLocked={rotateLocked}
                controllerRef={controllerRef}
                label="Khối Rubik 3D tự do"
              />
            }
            onFaceMove={enqueueFaceMove}
            faceMoveDisabled={solving || isPlaying}
            showStrip={inputMode === 'rotate'}
            showKeyboardHints={false}
            keymap={keymap}
            onResetView={() => controllerRef.current?.resetView()}
            onZoomIn={() => controllerRef.current?.zoomIn()}
            onZoomOut={() => controllerRef.current?.zoomOut()}
            rotateLocked={rotateLocked}
            onToggleRotateLocked={handleToggleRotateLocked}
            showFaceLabels={showFaceLabels}
            onToggleFaceLabels={handleToggleFaceLabels}
          />
        ) : (
          <CubeNet2D
            stateString={stateString}
            mode={inputMode}
            activeMove={activeMove}
            disabled={busy}
            uncertainIndices={uncertainIndices}
            canUndo={paintHistory.canUndo}
            canRedo={paintHistory.canRedo}
            onUndo={handlePaintUndo}
            onRedo={handlePaintRedo}
            paintNotice={paintNotice}
            onFaceMove={handleFaceMove}
            onChangeState={handlePaintChange}
          />
        )}

        <ControlBar
          speed={speed}
          onSpeedChange={onSpeedChange}
          onScramble={handleRandom}
          onReset={handleReset}
          disabled={busy}
          resetLabel={inputMode === 'paint' ? 'Về solved' : 'Đặt lại'}
        />

        {isSolved && showSolutions && (
          <p className="solved-banner" role="status">
            <span aria-hidden="true">🎉</span> Đã giải xong khối!
          </p>
        )}

        {manualCancelToast && (
          <p className="free-solve-toast" role="status">
            {manualCancelToast}
          </p>
        )}

        {solveError && (
          <p className="facelet-message" role="alert">
            {solveError}
          </p>
        )}

        {statusNotice && (
          <p className="facelet-status" role="status">
            {statusNotice}
          </p>
        )}

        <div className="free-solve-cta-row">
          <button
            type="button"
            className="button primary free-solve-cta"
            disabled={busy || solving}
            onClick={handleSolve}
          >
            {inputMode === 'paint' ? '✨ Áp dụng & Giải' : '✨ Giải khối'}
          </button>
          <button
            type="button"
            className="button free-solve-camera-btn"
            disabled={busy || solving}
            onClick={() => setCameraOpen(true)}
          >
            📷 Quét camera
          </button>
        </div>
      </div>

      <CameraScannerModal
        open={cameraOpen}
        soundEnabled={soundEnabled}
        onClose={() => setCameraOpen(false)}
        onApplyAndSolve={handleCameraApplyAndSolve}
        onEditManual={handleCameraEditManual}
      />

      {showSolutions ? (
        <SolutionsPanel
          visible={showSolutions}
          plans={plans}
          activePlan={activePlan}
          solving={solving}
          extendingImpossible={extendingImpossible}
          progressText={progressText}
          currentIndex={stepIndex}
          isPlaying={isPlaying}
          speed={speed}
          busy={busy}
          onSelectPlan={handleSelectPlan}
          onExtendImpossible={handleExtendImpossible}
          onPrev={stepBackwardOnce}
          onNext={stepForwardOnce}
          onSeek={(idx) => seekToStep(idx)}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onSpeedChange={onSpeedChange}
          onOpenLesson={onOpenLesson}
        />
      ) : (
        <aside className="panel free-solve-intro-panel">
          <p className="eyebrow">Tự do &amp; Giải thông minh</p>
          <h2>Thử nghiệm &amp; so sánh 4 cách giải</h2>
          <p className="muted">
            Bấm <strong>🎲 Ngẫu nhiên</strong>, tự xoay mặt, hoặc chuyển sang{' '}
            <strong>Tô màu 2D</strong> để nhập khối Rubik thật của bé. Sau đó bấm{' '}
            <strong>✨ Giải khối</strong> để xem 4 phương án từ <em>Theo bài học</em> đến{' '}
            <em>Không tưởng ≤21 bước</em>.
          </p>
        </aside>
      )}
    </section>
  )
}

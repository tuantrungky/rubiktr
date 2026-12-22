import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { createSolvedCube, CubeEngine, SOLVED_STATE_STRING } from '../shared/cubeEngine'
import { createRandomScrambledCube, generateScramble } from '../shared/scramble'
import {
  ALGORITHMS_BY_ID,
  getStepDemo,
  LESSONS,
  LESSONS_BY_ID,
  LESSONS_BY_STAGE,
  resolveResumeStepIndex,
  STAGE_LABELS,
  TOTAL_LESSONS,
} from '../shared/curriculum'
import { invertMove, parseMoves } from '../shared/notation'
import { formatTimeMs } from '../shared/stats'
import {
  DEFAULT_LEARN_UI_PREFS,
  normalizeLearnUiPrefs,
  type LearnUiPrefs,
  type Lesson,
  type Stage,
} from '../shared/types'
import {
  generateClientId,
  getProgressList,
  getState,
  getStats,
  postSolve,
  putProgress,
  putState,
  type Progress,
  type SolveStatus,
  type Stats,
} from './api'
import { SPEEDS, type Speed } from './cube3d/constants'
import type { CubeSceneController } from './cube3d/CubeSceneController'
import AlgorithmDemoMedia from './components/AlgorithmDemoMedia'
import AlgorithmScrambleBar from './components/AlgorithmScrambleBar'
import ButtonCustomizationModal from './components/ButtonCustomizationModal'
import ControlBar from './components/ControlBar'
import CubeStage from './components/CubeStage'
import CubeViewport from './components/CubeViewport'
import { useFaceMoveQueue } from './hooks/useFaceMoveQueue'
import { useMediaQuery } from './hooks/useMediaQuery'
import {
  DEFAULT_KEYMAP,
  moveForKey,
  parseKeyMap,
  type KeyMap,
} from './components/FacePad'
import KeyMapEditor from './components/KeyMapEditor'
import GlossaryPopover from './components/GlossaryPopover'
import { LearnSidePanels } from './components/LearnSidePanels'
import LessonQuiz from './components/LessonQuiz'
import { StepNotationBar } from './components/StepNotationBar'
import PbCelebration from './components/PbCelebration'
import TimerDisplay from './components/TimerDisplay'
import FreeSolvePage, { type FreeSolveView } from './pages/FreeSolvePage'
import HistoryPage from './pages/HistoryPage'
import { playChime, playPbFanfare } from './sound'
import { detectNewPb, effectiveSolveMs, type PbCelebrationState } from './utils/pb'

type Route = 'home' | 'learn' | 'timer' | 'history' | 'freeplay'

interface PendingResult {
  /** Idempotency key sinh một lần cho mỗi lượt, giữ nguyên khi retry/double-click. */
  clientId: string
  timeMs: number
  scramble: string
  algorithm: string | null
}

const STATE_CHANNEL = 'rubik-trainer-state'

type Theme = 'light' | 'dark' | 'neon'

const THEME_OPTIONS = [
  { id: 'light', label: 'Sáng' },
  { id: 'dark', label: 'Tối' },
  { id: 'neon', label: 'Neon' },
] as const

const THEME_META_COLORS: Record<Theme, string> = {
  light: '#ffffff',
  dark: '#111827',
  neon: '#0B1226',
}

/** Gắn data-theme trên <html> và cập nhật meta theme-color. */
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', THEME_META_COLORS[theme])
}

function parseTheme(value: unknown): Theme | null {
  return value === 'light' || value === 'dark' || value === 'neon' ? value : null
}

function parseFreeSolveView(value: unknown): FreeSolveView | null {
  return value === '3d' || value === '2d' ? value : null
}

function parseSpeed(value: unknown): Speed | null {
  if (typeof value !== 'number') return null
  return SPEEDS.includes(value as Speed) ? (value as Speed) : null
}

function formatStat(value: number | null | undefined, isDnf = false): string {
  if (isDnf) return 'DNF'
  return value === null || value === undefined ? '—' : formatTimeMs(value)
}

/** Nhắc nhẹ khi thời gian bất thường — không bao giờ chặn bé lưu lượt. */
function resultWarning(timeMs: number): string | null {
  if (timeMs < 150) {
    return 'Lượt này ngắn hơn 0,15 giây — có thể bạn bấm nhầm. Bạn vẫn có thể Lưu, hoặc chọn Bỏ lượt.'
  }
  if (timeMs > 10 * 60 * 1000) {
    return 'Lượt này dài hơn 10 phút — có thể đồng hồ bị bấm nhầm. Bạn vẫn có thể Lưu, hoặc chọn Bỏ lượt.'
  }
  return null
}

export default function App() {
  const [route, setRoute] = useState<Route>('home')

  const engineRef = useRef<CubeEngine>(createSolvedCube())
  const controllerRef = useRef<CubeSceneController | null>(null)
  const busyRef = useRef(false)
  const jobRef = useRef(0)

  const [stateString, setStateString] = useState(SOLVED_STATE_STRING)
  const [speed, setSpeed] = useState<Speed>(1)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [busy, setBusy] = useState(false)
  const [halfTurnPending, setHalfTurnPending] = useState<string | null>(null)

  const [selectedLessonId, setSelectedLessonId] = useState(LESSONS[0].id)
  const [lessonStepIndex, setLessonStepIndex] = useState(0)
  const [moveIndex, setMoveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progressMap, setProgressMap] = useState<Record<string, Progress>>({})

  const [timerScramble, setTimerScramble] = useState('')
  /** Khối đã lệch khỏi demo bài học (xoay tự do/ngẫu nhiên ở màn Học). */
  const [freeCube, setFreeCube] = useState(false)
  /** Đồng hồ đang chạy một lượt giải thật ở màn Bấm giờ. */
  const [timerRunning, setTimerRunning] = useState(false)
  /** Khối đã bị xáo trộn ở lượt này — để hiện băng "Đã giải xong!" khi bé giải lại được. */
  const [wasScrambled, setWasScrambled] = useState(false)

  /** Đã đọc xong cài đặt lần đầu chưa — tránh nháy thẻ hướng dẫn đã ẩn. */
  const [stateLoaded, setStateLoaded] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [colorBlindMode, setColorBlindMode] = useState(false)
  const [showFaceLabels, setShowFaceLabels] = useState(false)
  const [faceLabelsTouched, setFaceLabelsTouched] = useState(false)
  const [rotateLocked, setRotateLocked] = useState(false)
  const [guideDismissed, setGuideDismissed] = useState(false)
  const [pwaHintDismissed, setPwaHintDismissed] = useState(false)
  const [keymap, setKeymap] = useState<KeyMap>(DEFAULT_KEYMAP)
  const [theme, setTheme] = useState<Theme>('light')
  const [freeSolveView, setFreeSolveView] = useState<FreeSolveView>('3d')
  const [learnUiPrefs, setLearnUiPrefs] = useState<LearnUiPrefs>(DEFAULT_LEARN_UI_PREFS)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [learnPanelOpen, setLearnPanelOpen] = useState(false)
  const [mobileHeaderSettingsOpen, setMobileHeaderSettingsOpen] = useState(false)
  const [selectedAlgorithmId, setSelectedAlgorithmId] = useState<string | null>(null)
  const [leaveConfirmRoute, setLeaveConfirmRoute] = useState<Route | null>(null)
  const isMobile = useMediaQuery('(max-width: 768px)')

  const [stats, setStats] = useState<Stats | null>(null)
  const [pendingResult, setPendingResult] = useState<PendingResult | null>(null)
  const [pbCelebration, setPbCelebration] = useState<PbCelebrationState | null>(null)
  const [savingSolve, setSavingSolve] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  /** Ref chặn double-click ngay cả trước khi React kịp render `savingSolve`. */
  const savingIdRef = useRef<string | null>(null)
  const stateQueueRef = useRef<Map<string, Promise<void>>>(new Map())
  const broadcastRef = useRef<BroadcastChannel | null>(null)
  const themeButtonsRef = useRef<Partial<Record<Theme, HTMLButtonElement | null>>>({})
  const leaveDialogRef = useRef<HTMLDialogElement>(null)
  const leaveReturnFocusRef = useRef<HTMLElement | null>(null)

  const pendingWarning = pendingResult ? resultWarning(pendingResult.timeMs) : null
  /** Khối 54 mặt đã về đúng trạng thái giải — chỉ để thông báo, không đụng data-cube-state. */
  const isSolvedCube = stateString === SOLVED_STATE_STRING

  const currentLesson = LESSONS_BY_ID.get(selectedLessonId) ?? LESSONS[0]
  const currentStep = currentLesson.steps[lessonStepIndex] ?? currentLesson.steps[0]
  const currentDemo = useMemo(
    () => getStepDemo(currentLesson, lessonStepIndex),
    [currentLesson, lessonStepIndex],
  )
  const activeAlgorithm = useMemo(() => {
    if (selectedAlgorithmId && currentLesson.algorithmIds.includes(selectedAlgorithmId)) {
      const selected = ALGORITHMS_BY_ID.get(selectedAlgorithmId)
      if (selected) return selected
    }
    return currentDemo.algorithm
  }, [currentDemo.algorithm, currentLesson.algorithmIds, selectedAlgorithmId])
  const activeNotation = activeAlgorithm?.notation ?? currentDemo.notation
  const learnMoves = useMemo(() => parseMoves(activeNotation), [activeNotation])
  const currentStepHint = (currentStep as { readonly hint?: string } | undefined)?.hint ?? null

  /** Bài Làm quen mặc định bật nhãn mặt khi bé chưa chỉnh; các tab khác mặc định tắt rồi giữ theo lựa chọn đã lưu. */
  const isNotationLesson = route === 'learn' && selectedLessonId === 'basic-1-notation'
  const effectiveFaceLabels = faceLabelsTouched ? showFaceLabels : isNotationLesson

  const refreshStats = useCallback(async () => {
    try {
      setStats(await getStats())
    } catch (cause) {
      console.warn('Không tải được thống kê từ server:', cause)
    }
  }, [])

  /** Ghi cài đặt tuần tự theo từng khóa để tab mới nhất thắng (last-write-wins). */
  const queueStatePut = useCallback((key: string, value: unknown) => {
    const previous = stateQueueRef.current.get(key) ?? Promise.resolve()
    const task = previous.catch(() => undefined).then(async () => {
      try {
        await putState(key, value)
        // PUT thành công: gỡ trạng thái "mất kết nối" — không để banner offline
        // dính nguyên kể cả khi lần thử sau cùng thành công.
      } catch (cause) {
        console.warn(`Không lưu được cài đặt "${key}":`, cause)
      }
    })
    stateQueueRef.current.set(key, task)
    void task.finally(() => {
      if (stateQueueRef.current.get(key) === task) stateQueueRef.current.delete(key)
    })
  }, [])

  /** Áp dụng giá trị cài đặt nhận từ server hoặc tab khác (không ghi ngược lại). */
  const applyStateValue = useCallback((key: string, value: unknown) => {
    switch (key) {
      case 'sound_enabled':
        if (typeof value === 'boolean') setSoundEnabled(value)
        break
      case 'colorblind_mode':
        if (typeof value === 'boolean') setColorBlindMode(value)
        break
      case 'animation_speed': {
        const nextSpeed = parseSpeed(value)
        if (nextSpeed !== null) setSpeed(nextSpeed)
        break
      }
      case 'show_face_labels':
        if (typeof value === 'boolean') {
          setShowFaceLabels(value)
          setFaceLabelsTouched(true)
        }
        break
      case 'guide_dismissed':
        if (typeof value === 'boolean') setGuideDismissed(value)
        break
      case 'pwa_hint_dismissed':
        if (typeof value === 'boolean') setPwaHintDismissed(value)
        break
      case 'theme': {
        const nextTheme = parseTheme(value)
        if (nextTheme) setTheme(nextTheme)
        break
      }
      case 'keymap': {
        const nextKeymap = parseKeyMap(value)
        if (nextKeymap) setKeymap(nextKeymap)
        break
      }
      case 'free_solve_view': {
        const nextView = parseFreeSolveView(value)
        if (nextView) setFreeSolveView(nextView)
        break
      }
      case 'learn_ui_prefs':
        setLearnUiPrefs(normalizeLearnUiPrefs(value))
        break
      default:
        break
    }
  }, [])

  const updateAppState = useCallback(
    (key: string, value: unknown) => {
      applyStateValue(key, value)
      broadcastRef.current?.postMessage({ key, value })
      queueStatePut(key, value)
    },
    [applyStateValue, queueStatePut],
  )

  const applyLessonStep = useCallback((lesson: Lesson, rawIndex: number) => {
    jobRef.current += 1
    busyRef.current = false
    setBusy(false)
    setIsPlaying(false)

    const index = Math.max(0, Math.min(rawIndex, lesson.steps.length - 1))
    const demo = getStepDemo(lesson, index)
    const cube = createSolvedCube()
    if (demo.setupMoves) cube.applyMoves(demo.setupMoves)

    engineRef.current = cube
    const nextState = cube.getStateString()
    controllerRef.current?.setCubeState(nextState)
    setStateString(nextState)
    setLessonStepIndex(index)
    setMoveIndex(0)
    setHalfTurnPending(null)
    setSelectedAlgorithmId(null)
    setFreeCube(false)
    setWasScrambled(false)
  }, [])

  const loadLesson = useCallback(
    (lesson: Lesson, stepIndex: number) => {
      setSelectedLessonId(lesson.id)
      applyLessonStep(lesson, stepIndex)
      updateAppState('last_lesson_id', lesson.id)
    },
    [applyLessonStep, updateAppState],
  )

  const loadServerSettings = useCallback(async () => {
    let values: Record<string, unknown> = {}
    try {
      const state = await getState()
      values = state.values
    } catch (cause) {
      console.warn('Không đọc được cài đặt từ server, dùng mặc định:', cause)
    }
    setStateLoaded(true)

    if (typeof values.sound_enabled === 'boolean') setSoundEnabled(values.sound_enabled)
    if (typeof values.colorblind_mode === 'boolean') setColorBlindMode(values.colorblind_mode)
    const savedSpeed = parseSpeed(values.animation_speed)
    if (savedSpeed !== null) setSpeed(savedSpeed)
    if (typeof values.show_face_labels === 'boolean') {
      // Chỉ boolean mới là lựa chọn thủ công của bé (khớp seed null trong
      // server/db.ts); nhờ vậy reload không bật lại nhãn bé đã tắt.
      setShowFaceLabels(values.show_face_labels)
      setFaceLabelsTouched(true)
    }
    const savedTheme = parseTheme(values.theme)
    if (savedTheme) setTheme(savedTheme)
    const savedKeymap = parseKeyMap(values.keymap)
    if (savedKeymap) setKeymap(savedKeymap)
    const savedFreeSolveView = parseFreeSolveView(values.free_solve_view)
    if (savedFreeSolveView) setFreeSolveView(savedFreeSolveView)
    if (typeof values.guide_dismissed === 'boolean') setGuideDismissed(values.guide_dismissed)
    if (typeof values.pwa_hint_dismissed === 'boolean') {
      setPwaHintDismissed(values.pwa_hint_dismissed)
    }
    if (values.learn_ui_prefs !== undefined) {
      setLearnUiPrefs(normalizeLearnUiPrefs(values.learn_ui_prefs))
    }

    let loadedProgress: Record<string, Progress> = {}
    try {
      const page = await getProgressList()
      loadedProgress = Object.fromEntries(page.items.map((item) => [item.lessonId, item]))
    } catch (cause) {
      console.warn('Không tải được tiến độ bài học:', cause)
    }
    setProgressMap(loadedProgress)

    const lastLessonId =
      typeof values.last_lesson_id === 'string' ? values.last_lesson_id : LESSONS[0].id
    const lesson = LESSONS_BY_ID.get(lastLessonId) ?? LESSONS[0]
    // Boot luôn ở Trang chủ: chỉ khôi phục lựa chọn bài/bước (resume đã lọc
    // bước text-only), không áp setup lên khối — khối Trang chủ giữ nguyên solved.
    setSelectedLessonId(lesson.id)
    setLessonStepIndex(
      resolveResumeStepIndex(lesson, loadedProgress[lesson.id]?.stepIndex ?? 0),
    )
    setMoveIndex(0)

    await refreshStats()
  }, [refreshStats])

  useEffect(() => {
    void loadServerSettings()
  }, [loadServerSettings])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return

    const channel = new BroadcastChannel(STATE_CHANNEL)
    broadcastRef.current = channel
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { key?: unknown; value?: unknown } | null
      if (!data || typeof data.key !== 'string' || !Object.hasOwn(data, 'value')) return
      applyStateValue(data.key, data.value)
    }

    return () => {
      channel.close()
      if (broadcastRef.current === channel) broadcastRef.current = null
    }
  }, [applyStateValue])

  /** Gắn data-theme lên <html> và cập nhật meta theme-color. */
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  /** Cảnh báo rời trang khi còn kết quả bấm giờ chưa lưu. */
  useEffect(() => {
    if (!pendingResult && !savingSolve) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [pendingResult, savingSolve])

  /**
   * Áp dụng lần lượt từng move lên engine và controller.
   * `jobRef` tăng khi reset/scramble/tua bước để hủy chuỗi đang chạy.
   */
  const runMoves = useCallback(
    async (
      tokens: readonly string[],
      onProgress?: (completed: number, token: string) => void,
      onBeforeStep?: (stepIndex: number, token: string) => void,
    ): Promise<boolean> => {
      if (tokens.length === 0) return true
      if (busyRef.current) return false

      const job = jobRef.current
      busyRef.current = true
      setBusy(true)

      try {
        for (let index = 0; index < tokens.length; index += 1) {
          const token = tokens[index]
          if (job !== jobRef.current) return false
          onBeforeStep?.(index, token)

          engineRef.current.applyMove(token)
          const controller = controllerRef.current
          if (controller) {
            await controller.applyMove(token)
            if (job !== jobRef.current) return false

            const visual = controller.getStickerColors()
            const expected = engineRef.current.getStateString()
            if (visual !== expected) {
              console.warn('3D chưa khớp engine', { token, visual, expected })
            }
          }

          setStateString(engineRef.current.getStateString())
          onProgress?.(index + 1, token)
        }
        return job === jobRef.current
      } catch (cause) {
        console.error('Không áp dụng được move:', cause)
        return false
      } finally {
        if (job === jobRef.current) {
          busyRef.current = false
          setBusy(false)
          setStateString(engineRef.current.getStateString())
        }
      }
    },
    [],
  )

  /** Áp một khối ngẫu nhiên mới ngay lập tức (không animation); hủy chuỗi tween đang chạy. */
  const applyRandomScramble = useCallback(() => {
    const { scramble, stateString: next } = createRandomScrambledCube()

    jobRef.current += 1
    busyRef.current = false
    setBusy(false)
    setIsPlaying(false)
    engineRef.current = createSolvedCube().applyMoves(scramble)
    controllerRef.current?.setCubeState(next)
    setStateString(next)
    setTimerScramble(scramble)
    setWasScrambled(true)
  }, [])

  /** Nút Ngẫu nhiên ở mọi màn có khối; màn Học chuyển sang khối tự do, các màn khác tự do = false. */
  const handleRandom = useCallback(() => {
    if (pendingResult) return
    if (route === 'timer' && timerRunning) return
    applyRandomScramble()
    setHalfTurnPending(null)
    setFreeCube(route === 'learn')
    if (route === 'learn') setMoveIndex(0)
  }, [applyRandomScramble, pendingResult, route, timerRunning])

  /** Scramble 20 bước cho màn Bấm giờ khi vào màn, bắt đầu lượt hoặc Đặt lại. */
  const prepareTimerScramble = useCallback(() => {
    applyRandomScramble()
    setFreeCube(false)
  }, [applyRandomScramble])

  // Bấm giờ luôn có sẵn scramble 20 bước khi vào màn.
  useEffect(() => {
    if (route === 'timer') prepareTimerScramble()
  }, [route, prepareTimerScramble])

  const handleReset = useCallback(() => {
    if (route === 'timer' && (timerRunning || pendingResult)) return

    jobRef.current += 1
    busyRef.current = false
    setBusy(false)
    setIsPlaying(false)

    if (route === 'timer') {
      prepareTimerScramble()
      return
    }

    engineRef.current.reset()
    controllerRef.current?.reset()
    setStateString(SOLVED_STATE_STRING)
    setTimerScramble('')
    setMoveIndex(0)
    setHalfTurnPending(null)
    setFreeCube(false)
    setWasScrambled(false)
  }, [pendingResult, prepareTimerScramble, route, timerRunning])

  const seekLearnMove = useCallback(
    (target: number, options?: { immediate?: boolean }) => {
      const clamped = Math.max(0, Math.min(learnMoves.length, target))
      const shouldJump =
        Boolean(options?.immediate) ||
        busyRef.current ||
        freeCube ||
        halfTurnPending !== null ||
        clamped === moveIndex

      if (shouldJump) {
        jobRef.current += 1
        busyRef.current = false
        setBusy(false)
        setIsPlaying(false)

        const cube = createSolvedCube()
        const setupMoves = activeAlgorithm?.setupMoves ?? currentDemo.setupMoves
        if (setupMoves) cube.applyMoves(setupMoves)
        if (clamped > 0) cube.applyMoves(learnMoves.slice(0, clamped))

        engineRef.current = cube
        const nextState = cube.getStateString()
        controllerRef.current?.setCubeState(nextState)
        setStateString(nextState)
        setMoveIndex(clamped)
        setHalfTurnPending(null)
        setFreeCube(false)
        // Tua công thức không dùng scramble của màn Bấm giờ.
        setTimerScramble('')
        return
      }

      setIsPlaying(false)
      setHalfTurnPending(null)
      setFreeCube(false)
      setTimerScramble('')

      const startIndex = moveIndex
      if (clamped < startIndex) {
        const inverseTokens = learnMoves
          .slice(clamped, startIndex)
          .reverse()
          .map((move) => invertMove(move).token)
        void runMoves(inverseTokens, undefined, (stepOffset) => {
          setMoveIndex(startIndex - stepOffset - 1)
        })
      } else {
        const forwardTokens = learnMoves.slice(startIndex, clamped).map((move) => move.token)
        void runMoves(forwardTokens, (completed) => {
          setMoveIndex(startIndex + completed)
        })
      }
    },
    [activeAlgorithm?.setupMoves, currentDemo.setupMoves, freeCube, halfTurnPending, learnMoves, moveIndex, runMoves],
  )

  const advanceMove = useCallback(() => {
    if (moveIndex >= learnMoves.length) {
      setIsPlaying(false)
      return
    }
    const token = learnMoves[moveIndex].token
    // Bé đã xoay nửa vòng đầu (vd R) rồi mới bấm Tiến/Phát/chip R2:
    // chỉ chạy nốt nửa còn lại, không chạy lại cả R2 thành 270°.
    if (token.endsWith('2') && halfTurnPending !== null) {
      const pendingToken = halfTurnPending
      setHalfTurnPending(null)
      void runMoves([pendingToken]).then((ok) => {
        if (!ok) return
        setMoveIndex((current) => Math.min(learnMoves.length, current + 1))
      })
      return
    }
    void runMoves([token]).then((ok) => {
      if (!ok) return
      setMoveIndex((current) => Math.min(learnMoves.length, current + 1))
    })
  }, [halfTurnPending, learnMoves, moveIndex, runMoves])

  // Play/Pause: tự tiến từng bước cho tới hết công thức.
  useEffect(() => {
    if (!isPlaying || route !== 'learn') return
    if (moveIndex >= learnMoves.length) {
      setIsPlaying(false)
      return
    }
    const timer = window.setTimeout(() => advanceMove(), 700)
    return () => window.clearTimeout(timer)
  }, [advanceMove, isPlaying, learnMoves.length, moveIndex, route])

  /**
   * Xoay một mặt từ FacePad/bàn phím. Ở màn Học đang theo bài: đúng bước tiếp
   * theo thì tiến bước, khác bước thì chuyển khối tự do; màn Bấm giờ chỉ khóa
   * khi còn lượt chưa lưu, nhưng cho phép xoay mặt khi đang chạy.
   */
  const handleFaceMove = useCallback(
    (token: string) => {
      if (busyRef.current) return
      if (route === 'timer' && pendingResult) return
      if (route === 'learn' && !freeCube) {
        setIsPlaying(false)
        const expected = learnMoves[moveIndex]?.token
        if (expected && expected.endsWith('2')) {
          const base = expected.slice(0, -1)
          if (token === base || token === `${base}'`) {
            if (halfTurnPending === null) {
              setHalfTurnPending(token)
              void runMoves([token])
              return
            }
            if (halfTurnPending === token) {
              setHalfTurnPending(null)
              void runMoves([token]).then((ok) => {
                if (ok) setMoveIndex((current) => Math.min(learnMoves.length, current + 1))
              })
              return
            }
            // Nhấn ngược chiều (R rồi R') -> hủy nửa vòng chờ, khối về trước bước R2.
            setHalfTurnPending(null)
            void runMoves([token])
            return
          }
        }
        if (token === expected) {
          setHalfTurnPending(null)
          advanceMove()
          return
        }
        setHalfTurnPending(null)
        setFreeCube(true)
        void runMoves([token])
        return
      }
      void runMoves([token])
    },
    [advanceMove, freeCube, halfTurnPending, learnMoves, moveIndex, pendingResult, route, runMoves],
  )

  const queueEnabled =
    route === 'home' || (route === 'timer' && !pendingResult) || (route === 'learn' && freeCube)
  const enqueueFaceMove = useFaceMoveQueue({
    busy,
    enabled: queueEnabled,
    onMove: handleFaceMove,
    resetKey: `${route}:${timerScramble}:${selectedLessonId}:${lessonStepIndex}:${freeCube}`,
  })

  // Phím U/D/L/R/F/B (hoa thường) xoay mặt; chỉ chặn phím khi đã chắc chắn xoay được.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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
      if (!token) return
      if (route === 'history' || route === 'freeplay') return

      event.preventDefault()
      enqueueFaceMove(token)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enqueueFaceMove, keymap, route])

  /** Trả true khi POST đã được server xác nhận; false khi lỗi/đang lưu. */
  const saveSolve = useCallback(
    async (status: SolveStatus): Promise<boolean> => {
      const current = pendingResult
      if (!current) return false
      if (savingIdRef.current !== null) return false

      const prevBestMs = stats?.bestMs ?? null
      savingIdRef.current = current.clientId
      setSavingSolve(true)
      setSaveMessage(null)
      try {
        const result = await postSolve({
          timeMs: current.timeMs,
          status,
          scramble: current.scramble,
          algorithm: current.algorithm,
          clientId: current.clientId,
        })
        if (!result.ok) throw new Error('Không lưu được lượt giải.')
        if (detectNewPb(prevBestMs, current.timeMs, status) && prevBestMs !== null) {
          const effectiveMs = effectiveSolveMs(current.timeMs, status)
          if (effectiveMs !== null) {
            setPbCelebration({
              id: current.clientId,
              ms: effectiveMs,
              deltaMs: prevBestMs - effectiveMs,
            })
            if (soundEnabled) playPbFanfare()
          }
        }
        // Chỉ xóa đúng lượt vừa lưu; nếu bé đã kịp tạo lượt mới thì giữ nguyên.
        setPendingResult((prev) => (prev?.clientId === current.clientId ? null : prev))
        setSaveMessage(
          status === 'plus2'
            ? 'Đã lưu lượt giải với +2 giây.'
            : status === 'dnf'
              ? 'Đã lưu lượt DNF.'
              : 'Đã lưu lượt giải.',
        )
        await refreshStats()
        if (route === 'timer') prepareTimerScramble()
        return true
      } catch {
        setSaveMessage('Không lưu được lượt giải. Bạn thử lưu lại nhé.')
        return false
      } finally {
        savingIdRef.current = null
        setSavingSolve(false)
      }
    },
    [pendingResult, prepareTimerScramble, refreshStats, route, soundEnabled, stats?.bestMs],
  )

  const discardPendingResult = useCallback(() => {
    setPendingResult(null)
    setSaveMessage('Đã bỏ lượt — không lưu vào lịch sử.')
    if (route === 'timer') prepareTimerScramble()
  }, [prepareTimerScramble, route])

  useEffect(() => {
    if (!confirmDiscard) return
    const timer = window.setTimeout(() => setConfirmDiscard(false), 3000)
    return () => window.clearTimeout(timer)
  }, [confirmDiscard])

  useEffect(() => {
    setConfirmDiscard(false)
  }, [pendingResult])

  // Hộp thoại rời trang dùng <dialog> gốc như ButtonCustomizationModal:
  // showModal() tự trap Tab + inert nền, Esc đi qua onCancel (= Ở lại),
  // đóng xong trả focus về nút điều hướng đã mở hộp thoại.
  const leaveOpen = leaveConfirmRoute !== null && pendingResult !== null
  useEffect(() => {
    const el = leaveDialogRef.current
    if (!el) return
    if (leaveOpen && !el.open) {
      leaveReturnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      el.showModal()
    } else if (!leaveOpen && el.open) {
      el.close()
      const target = leaveReturnFocusRef.current
      if (target?.isConnected) target.focus()
      leaveReturnFocusRef.current = null
    }
    return () => {
      if (el.open) el.close()
    }
  }, [leaveOpen])

  const handleLeaveDialogKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return
    const dialog = leaveDialogRef.current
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

  const handleDiscardClick = useCallback(() => {
    if (confirmDiscard) {
      setConfirmDiscard(false)
      discardPendingResult()
    } else {
      setConfirmDiscard(true)
    }
  }, [confirmDiscard, discardPendingResult])

  const performNavigate = useCallback(
    (next: Route) => {
      setIsPlaying(false)
      setTimerRunning(false)
      setPbCelebration(null)
      setLeaveConfirmRoute(null)
      if (next === 'home') {
        jobRef.current += 1
        busyRef.current = false
        setBusy(false)
        engineRef.current.reset()
        controllerRef.current?.reset()
        setStateString(SOLVED_STATE_STRING)
        setTimerScramble('')
        setFreeCube(false)
        setTimerRunning(false)
        setWasScrambled(false)
      }
      if (next === 'learn') {
        applyLessonStep(currentLesson, lessonStepIndex)
      }
      if (next === 'freeplay') {
        jobRef.current += 1
        busyRef.current = false
        setBusy(false)
        engineRef.current.reset()
        controllerRef.current?.reset()
        setStateString(SOLVED_STATE_STRING)
        setFreeCube(false)
        setWasScrambled(false)
      }
      setRoute(next)
    },
    [applyLessonStep, currentLesson, lessonStepIndex],
  )

  const navigate = useCallback(
    (next: Route) => {
      if (busyRef.current || next === route) return
      if (leaveConfirmRoute !== null) return
      // Rời trang khi còn kết quả chưa lưu: hỏi rõ Lưu hợp lệ / DNF / Bỏ lượt / Ở lại.
      if (pendingResult) {
        setLeaveConfirmRoute(next)
        return
      }
      performNavigate(next)
    },
    [leaveConfirmRoute, pendingResult, performNavigate, route],
  )

  const handleLeaveSave = useCallback(
    async (status: 'ok' | 'dnf') => {
      const next = leaveConfirmRoute
      if (!next) return
      const saved = await saveSolve(status)
      if (!saved) return
      setLeaveConfirmRoute(null)
      performNavigate(next)
    },
    [leaveConfirmRoute, performNavigate, saveSolve],
  )

  const handleLeaveDiscard = useCallback(() => {
    const next = leaveConfirmRoute
    if (!next) return
    discardPendingResult()
    setLeaveConfirmRoute(null)
    performNavigate(next)
  }, [discardPendingResult, leaveConfirmRoute, performNavigate])

  const handleLeaveStay = useCallback(() => {
    setLeaveConfirmRoute(null)
  }, [])

  const handleTimerStop = useCallback(
    (elapsedMs: number) => {
      setTimerRunning(false)
      if (soundEnabled) playChime()
      setSaveMessage(null)

      let scrambleToSave = timerScramble.trim()
      if (scrambleToSave.split(/\s+/).filter(Boolean).length !== 20) {
        scrambleToSave = generateScramble()
        setTimerScramble(scrambleToSave)
      }

      setPendingResult({
        clientId: generateClientId(),
        timeMs: Math.max(1, Math.round(elapsedMs)),
        scramble: scrambleToSave,
        algorithm: null,
      })
    },
    [soundEnabled, timerScramble],
  )

  /** Chặn lượt mới khi lượt trước chưa lưu; giữ nguyên scramble bé đang nhìn. */
  const handleTimerStart = useCallback(() => {
    if (pendingResult) return
    setPbCelebration(null)
    if (timerScramble.trim().split(/\s+/).filter(Boolean).length !== 20) {
      prepareTimerScramble()
    }
    setTimerRunning(true)
  }, [pendingResult, prepareTimerScramble, timerScramble])

  const dismissGuide = useCallback(() => {
    setGuideDismissed(true)
    updateAppState('guide_dismissed', true)
  }, [updateAppState])

  const dismissPwaHint = useCallback(() => {
    setPwaHintDismissed(true)
    updateAppState('pwa_hint_dismissed', true)
  }, [updateAppState])

  const showIosPwaHint = useMemo(() => {
    if (!stateLoaded || pwaHintDismissed) return false
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
    const ua = navigator.userAgent
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const isSafari =
      /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua)
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as { standalone?: boolean }).standalone === true
    return isIos && isSafari && !isStandalone
  }, [pwaHintDismissed, stateLoaded])

  const handleSoundToggle = useCallback(() => {
    const next = !soundEnabled
    setSoundEnabled(next)
    if (next) playChime()
    updateAppState('sound_enabled', next)
  }, [soundEnabled, updateAppState])

  const handleColorBlindToggle = useCallback(() => {
    const next = !colorBlindMode
    setColorBlindMode(next)
    updateAppState('colorblind_mode', next)
  }, [colorBlindMode, updateAppState])

  const handleSpeedChange = useCallback(
    (next: Speed) => {
      setSpeed(next)
      updateAppState('animation_speed', next)
    },
    [updateAppState],
  )

  const handleFaceLabelsToggle = useCallback(() => {
    const next = !effectiveFaceLabels
    setShowFaceLabels(next)
    setFaceLabelsTouched(true)
    updateAppState('show_face_labels', next)
  }, [effectiveFaceLabels, updateAppState])

  const handleToggleRotateLocked = useCallback(() => {
    setRotateLocked((prev) => !prev)
  }, [])

  const handleThemeChange = useCallback(
    (next: Theme) => {
      setTheme(next)
      updateAppState('theme', next)
    },
    [updateAppState],
  )

  const handleKeymapChange = useCallback(
    (next: KeyMap) => {
      setKeymap(next)
      updateAppState('keymap', next)
    },
    [updateAppState],
  )

  const handleFreeSolveViewChange = useCallback(
    (next: FreeSolveView) => {
      setFreeSolveView(next)
      updateAppState('free_solve_view', next)
    },
    [updateAppState],
  )

  const handleLearnUiPrefsChange = useCallback(
    (next: LearnUiPrefs) => {
      const normalized = normalizeLearnUiPrefs(next)
      setLearnUiPrefs(normalized)
      updateAppState('learn_ui_prefs', normalized)
    },
    [updateAppState],
  )

  const handleTogglePlayPause = useCallback(() => {
    if (isPlaying) {
      // Tween đang chạy: Tạm dừng phải ngắt animation thay vì chờ;
      // seekLearnMove({ immediate: true }) dựng lại khối ở đúng bước hiện tại.
      if (busyRef.current) seekLearnMove(moveIndex, { immediate: true })
      else setIsPlaying(false)
      return
    }
    if (learnMoves.length === 0) return
    if (moveIndex >= learnMoves.length) {
      seekLearnMove(0, { immediate: true })
      setIsPlaying(true)
      return
    }
    if (busyRef.current) seekLearnMove(moveIndex, { immediate: true })
    setIsPlaying(true)
  }, [isPlaying, learnMoves.length, moveIndex, seekLearnMove])

  const selectLesson = useCallback(
    (lessonId: string) => {
      const lesson = LESSONS_BY_ID.get(lessonId)
      if (!lesson) return
      loadLesson(
        lesson,
        resolveResumeStepIndex(lesson, progressMap[lesson.id]?.stepIndex ?? 0),
      )
    },
    [loadLesson, progressMap],
  )

  const selectLessonStep = useCallback(
    (index: number) => {
      const lesson = currentLesson
      const clamped = Math.max(0, Math.min(index, lesson.steps.length - 1))
      applyLessonStep(lesson, clamped)

      const completed = clamped >= lesson.steps.length - 1
      setProgressMap((prev) => ({
        ...prev,
        [lesson.id]: {
          profileId: prev[lesson.id]?.profileId ?? 1,
          lessonId: lesson.id,
          // Server upsert luôn giữ MAX (upsertProgress trong server/db.ts):
          // local cũng không được tụt, nếu không card bài học sẽ quay về
          // "Bước 1" sau khi bấm Bước trước hoặc reload.
          stepIndex: Math.max(clamped, prev[lesson.id]?.stepIndex ?? 0),
          completed: (prev[lesson.id]?.completed ?? false) || completed,
          updatedAt: prev[lesson.id]?.updatedAt ?? null,
        },
      }))
      void putProgress({ lessonId: lesson.id, stepIndex: clamped, completed }).catch((cause) =>
        console.warn('Không lưu được tiến độ:', cause),
      )
      void queueStatePut('last_lesson_id', lesson.id)
    },
    [applyLessonStep, currentLesson, queueStatePut],
  )

  const selectLessonAlgorithm = useCallback(
    (algorithmId: string) => {
      if (!currentLesson.algorithmIds.includes(algorithmId)) return
      const algorithm = ALGORITHMS_BY_ID.get(algorithmId)
      if (!algorithm) return
      jobRef.current += 1
      busyRef.current = false
      setBusy(false)
      setIsPlaying(false)
      const cube = createSolvedCube()
      if (algorithm.setupMoves) cube.applyMoves(algorithm.setupMoves)
      engineRef.current = cube
      const nextState = cube.getStateString()
      controllerRef.current?.setCubeState(nextState)
      setStateString(nextState)
      setSelectedAlgorithmId(algorithmId)
      setMoveIndex(0)
      setHalfTurnPending(null)
      setFreeCube(false)
      setWasScrambled(false)
    },
    [currentLesson.algorithmIds],
  )

  const viewport = (
    <CubeViewport
      stateString={stateString}
      speed={speed}
      reducedMotion={reducedMotion}
      showFaceLabels={effectiveFaceLabels}
      colorBlindMode={colorBlindMode}
      rotateLocked={rotateLocked}
      controllerRef={controllerRef}
      label={
        route === 'learn'
          ? 'Khối Rubik 3D bài học'
          : route === 'timer'
            ? 'Khối Rubik 3D bấm giờ'
            : route === 'freeplay'
              ? 'Khối Rubik 3D chơi tự do'
              : 'Khối Rubik 3D'
      }
    />
  )

  const activeLearnExpectedToken = useMemo(() => {
    if (freeCube) return null
    const token = learnMoves[moveIndex]?.token ?? null
    if (!token) return null
    if (token.endsWith('2')) {
      return halfTurnPending ?? token.slice(0, -1)
    }
    return token
  }, [freeCube, halfTurnPending, learnMoves, moveIndex])

  const themePicker = (
    <div
      className="theme-group"
      role="radiogroup"
      aria-label="Giao diện"
      onKeyDown={(event) => {
        const index = THEME_OPTIONS.findIndex((option) => option.id === theme)
        let nextTheme: Theme | null = null
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          nextTheme = THEME_OPTIONS[(index + 1) % THEME_OPTIONS.length].id
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          nextTheme = THEME_OPTIONS[(index - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length].id
        } else if (event.key === 'Home') {
          nextTheme = THEME_OPTIONS[0].id
        } else if (event.key === 'End') {
          nextTheme = THEME_OPTIONS[THEME_OPTIONS.length - 1].id
        }
        if (nextTheme) {
          event.preventDefault()
          handleThemeChange(nextTheme)
          themeButtonsRef.current[nextTheme]?.focus()
        }
      }}
    >
      {THEME_OPTIONS.map((option) => (
        <button
          key={option.id}
          ref={(node) => {
            themeButtonsRef.current[option.id] = node
          }}
          type="button"
          role="radio"
          aria-checked={theme === option.id}
          className="theme-button"
          onClick={() => handleThemeChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand-block">
          <h1>Rubik Trainer</h1>
          <p className="app-subtitle">Học giải Rubik 3x3 theo từng bước</p>
        </div>

        <div className="header-actions">
          <nav className="app-nav" aria-label="Điều hướng chính">
            {(
              [
                ['home', 'Trang chủ'],
                ['learn', 'Học'],
                ['freeplay', 'Tự do'],
                ['timer', 'Bấm giờ'],
                ['history', 'Lịch sử'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`nav-button${route === value ? ' active' : ''}`}
                aria-current={route === value ? 'page' : undefined}
                disabled={busy}
                onClick={() => navigate(value)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="header-settings-mobile-bar">
            <button
              type="button"
              className="button header-settings-trigger"
              aria-expanded={mobileHeaderSettingsOpen}
              aria-label="Âm thanh, ký hiệu màu và giao diện"
              title="Âm thanh, ký hiệu màu và giao diện"
              onClick={() => setMobileHeaderSettingsOpen((prev) => !prev)}
            >
              ⚙
            </button>
          </div>

          <div className={`header-settings-group${mobileHeaderSettingsOpen ? ' open' : ''}`}>
            <button
              type="button"
              className={`sound-toggle${soundEnabled ? ' active' : ''}`}
              aria-pressed={soundEnabled}
              onClick={handleSoundToggle}
            >
              {soundEnabled ? '🔊 Âm thanh' : '🔇 Âm thanh'}
            </button>
            <button
              type="button"
              className={`sound-toggle colorblind-toggle${colorBlindMode ? ' active' : ''}`}
              aria-pressed={colorBlindMode}
              title="Hiện ký hiệu U D F B R L trên từng ô màu"
              onClick={handleColorBlindToggle}
            >
              🔤 Ký hiệu màu
            </button>
            {themePicker}
          </div>
        </div>
      </header>

      <main className="app-page">
        {route === 'home' && (
          <section className="home-page">
            <div className="hero-panel home-hero">
              <h2>Học giải Rubik 3×3</h2>
              <div className="hero-actions">
                <button
                  type="button"
                  className="button primary home-cta-btn"
                  disabled={busy}
                  onClick={() => navigate('learn')}
                >
                  Bắt đầu học
                </button>
              </div>
            </div>

            {stateLoaded && !guideDismissed && (
              <article className="guide-card" aria-labelledby="guide-title">
                <div>
                  <h3 id="guide-title">3 điều bạn cần biết trước khi bắt đầu</h3>
                  <ol className="guide-list">
                    <li>Chọn Học để bắt đầu học từng bước.</li>
                    <li>Kéo khối bằng chuột hoặc ngón tay để nhìn các mặt.</li>
                    <li>Làm sai thì bấm Làm lại từ đầu để thử lại.</li>
                  </ol>
                </div>
                <button type="button" className="button" onClick={dismissGuide}>
                  Tôi hiểu rồi
                </button>
              </article>
            )}

            <section className="home-workspace">
              <div className="viewport-card">
                <CubeStage
                  viewport={viewport}
                  onFaceMove={enqueueFaceMove}
                  faceMoveDisabled={false}
                  showKeyboardHints
                  keymap={keymap}
                  onResetView={() => controllerRef.current?.resetView()}
                  onZoomIn={() => controllerRef.current?.zoomIn()}
                  onZoomOut={() => controllerRef.current?.zoomOut()}
                  rotateLocked={rotateLocked}
                  onToggleRotateLocked={handleToggleRotateLocked}
                  showFaceLabels={effectiveFaceLabels}
                  onToggleFaceLabels={handleFaceLabelsToggle}
                  colorBlindMode={colorBlindMode}
                />
                {isSolvedCube && wasScrambled && (
                  <p className="solved-banner" role="status">
                    <span aria-hidden="true">🎉</span> Đã giải xong!
                  </p>
                )}
                <ControlBar
                  speed={speed}
                  onSpeedChange={handleSpeedChange}
                  onScramble={handleRandom}
                  onReset={handleReset}
                  disabled={busy}
                />
                {timerScramble && (
                  <div className="scramble-row">
                    <span className="row-label">Khối ngẫu nhiên</span>
                    <code>{timerScramble}</code>
                  </div>
                )}
              </div>

              <aside className="panel">
                <details className="home-advanced" open>
                  <summary>Phím tắt &amp; Mặt khối</summary>
                  <div className="face-legend">
                    <div className="face-legend-net" aria-hidden="true">
                      <span className="face-legend-cell face-u">U Trên</span>
                      <span className="face-legend-cell face-l">L Trái</span>
                      <span className="face-legend-cell face-f">F Trước</span>
                      <span className="face-legend-cell face-r">R Phải</span>
                      <span className="face-legend-cell face-b">B Sau</span>
                      <span className="face-legend-cell face-d">D Dưới</span>
                    </div>
                    <p className="visually-hidden">
                      U trên, D dưới, L trái, R phải, F trước, B sau
                    </p>
                  </div>
                  <KeyMapEditor keymap={keymap} onChange={handleKeymapChange} disabled={busy} />
                </details>
              </aside>
            </section>

            {showIosPwaHint && (
              <aside className="ios-pwa-hint" aria-label="Mẹo cài đặt trên iPhone">
                <p>
                  <strong>Mẹo iPhone:</strong> Bấm <strong>Chia sẻ ⎙</strong> →{' '}
                  <strong>Thêm vào MH chính</strong> để mở toàn màn hình như ứng dụng.
                </p>
                <button
                  type="button"
                  className="button ios-pwa-hint-dismiss"
                  onClick={dismissPwaHint}
                >
                  Đã hiểu
                </button>
              </aside>
            )}

          </section>
        )}

        {route === 'learn' && (
          <section className="workspace learn-workspace">
            <div className="viewport-card learn-viewport-card">
              <div className="learn-mobile-header">
                <div className="learn-mobile-title-row">
                  <h2>{currentLesson.title}</h2>
                  <span className="learn-mobile-part-badge">
                    Phần {lessonStepIndex + 1}/{currentLesson.steps.length}
                  </span>
                </div>
                <p className="learn-mobile-goal">{currentStep.body}</p>
                <div className="learn-part-bar">
                  <label htmlFor="lesson-step-select" className="visually-hidden">
                    Chọn phần bài học
                  </label>
                  <select
                    id="lesson-step-select"
                    className="lesson-step-select"
                    value={lessonStepIndex}
                    onChange={(event) => selectLessonStep(Number(event.target.value))}
                  >
                    {currentLesson.steps.map((step, index) => (
                      <option key={step.id} value={index}>
                        Phần {index + 1}/{currentLesson.steps.length}: {step.title}
                      </option>
                    ))}
                  </select>
                  {lessonStepIndex < currentLesson.steps.length - 1 && (
                    <button
                      type="button"
                      className="button primary learn-next-part-btn"
                      onClick={() => selectLessonStep(lessonStepIndex + 1)}
                    >
                      Phần tiếp ›
                    </button>
                  )}
                </div>
              </div>

              {learnUiPrefs.notationPlacement === 'outside' && (
                <StepNotationBar
                  moveIndex={moveIndex}
                  totalMoves={learnMoves.length}
                  learnMoves={learnMoves}
                  onNotationClick={() => {
                    void advanceMove()
                  }}
                  freeCube={freeCube}
                  busy={busy}
                />
              )}

              <LearnSidePanels
                moveIndex={moveIndex}
                totalMoves={learnMoves.length}
                learnMoves={learnMoves}
                freeCube={freeCube}
                busy={busy}
                isPlaying={isPlaying}
                prefs={learnUiPrefs}
                onToggleLeftCollapsed={() =>
                  handleLearnUiPrefsChange({
                    ...learnUiPrefs,
                    leftCollapsed: !learnUiPrefs.leftCollapsed,
                  })
                }
                speeds={SPEEDS}
                speed={speed}
                onSpeedChange={handleSpeedChange}
                showFaceLabelsToggle={isNotationLesson}
                effectiveFaceLabels={effectiveFaceLabels}
                onFaceLabelsToggle={handleFaceLabelsToggle}
                onPrevStep={() => seekLearnMove(moveIndex - 1)}
                onNextStep={() => {
                  void advanceMove()
                }}
                onPlayPause={handleTogglePlayPause}
                onResetLesson={() => applyLessonStep(currentLesson, lessonStepIndex)}
                onRandom={handleRandom}
                onOpenCustomize={() => setCustomizeOpen(true)}
                cubeFrame={
                  <div className="learn-cube-frame">
                    <CubeStage
                      sticky
                      viewport={viewport}
                      onFaceMove={enqueueFaceMove}
                      faceMoveDisabled={!freeCube && busy}
                      expectedToken={activeLearnExpectedToken}
                      showKeyboardHints={false}
                      keymap={keymap}
                      onResetView={() => controllerRef.current?.resetView()}
                      onZoomIn={() => controllerRef.current?.zoomIn()}
                      onZoomOut={() => controllerRef.current?.zoomOut()}
                      rotateLocked={rotateLocked}
                      onToggleRotateLocked={handleToggleRotateLocked}
                      showFaceLabels={effectiveFaceLabels}
                      onToggleFaceLabels={handleFaceLabelsToggle}
                      colorBlindMode={colorBlindMode}
                      header={
                        learnUiPrefs.notationPlacement === 'inside' ? (
                          <StepNotationBar
                            moveIndex={moveIndex}
                            totalMoves={learnMoves.length}
                            learnMoves={learnMoves}
                            onNotationClick={() => {
                              void advanceMove()
                            }}
                            freeCube={freeCube}
                            busy={busy}
                          />
                        ) : undefined
                      }
                    />
                  </div>
                }
              >
                {learnUiPrefs.visibleButtons.glossary && (
                  <div className="learn-utility-row">
                    <GlossaryPopover />
                  </div>
                )}

                <p className="muted learn-goal-note">
                  {currentStep.body.startsWith('Mục tiêu:')
                    ? `${currentStep.body.split('. ')[0]}. `
                    : ''}
                  Làm lại từ đầu = đưa khối về đầu phần này.
                </p>

                {freeCube && (
                  <p className="sync-badge warn" role="status">
                    Khối đã khác bài học — bấm Làm lại từ đầu để về nước {moveIndex + 1}.
                  </p>
                )}

                {!freeCube && (
                  <AlgorithmScrambleBar
                    algorithm={activeNotation}
                    activeIndex={moveIndex}
                    onStepClick={seekLearnMove}
                  />
                )}
              </LearnSidePanels>

              <ButtonCustomizationModal
                open={customizeOpen}
                prefs={learnUiPrefs}
                onChange={handleLearnUiPrefsChange}
                onResetDefaults={() => handleLearnUiPrefsChange(DEFAULT_LEARN_UI_PREFS)}
                onClose={() => setCustomizeOpen(false)}
              />
            </div>

            <aside className="panel learn-panel">
              <div>
                <p className="eyebrow">Học công thức</p>
                <h2>{currentLesson.title}</h2>
                <p>{currentLesson.subtitle}</p>
                <p className="muted">
                  Bài {currentLesson.order} / {TOTAL_LESSONS} · {STAGE_LABELS[currentLesson.stage]} ·
                  khoảng {currentLesson.estimatedMinutes} phút
                </p>
              </div>

              <button
                type="button"
                className="button learn-panel-toggle"
                aria-expanded={learnPanelOpen}
                aria-controls="learn-panel-body"
                onClick={() => setLearnPanelOpen((prev) => !prev)}
              >
                <span>
                  Danh sách bài học · Phần {lessonStepIndex + 1}/{currentLesson.steps.length}
                </span>
                <span aria-hidden="true">{learnPanelOpen ? '▲' : '▼'}</span>
              </button>

              <div
                id="learn-panel-body"
                className={`learn-panel-body${learnPanelOpen ? '' : ' collapsed'}`}
              >
                <div className="lesson-stage-list">
                  {(Object.keys(LESSONS_BY_STAGE) as Stage[]).map((stage) => {
                    const cards = LESSONS_BY_STAGE[stage].map((lesson) => {
                      const progress = progressMap[lesson.id]
                      const active = lesson.id === currentLesson.id
                      const status = progress?.completed
                        ? '✓ Đã học'
                        : progress
                          ? `Phần ${Math.min(progress.stepIndex + 1, lesson.steps.length)}`
                          : 'Chưa học'
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          className={`lesson-card${active ? ' active' : ''}`}
                          aria-current={active ? 'true' : undefined}
                          onClick={() => selectLesson(lesson.id)}
                        >
                          <span className="lesson-card-order">{lesson.order}</span>
                          <span className="lesson-card-title">{lesson.title}</span>
                          <span className="lesson-card-meta">{status}</span>
                        </button>
                      )
                    })
                    if (stage === currentLesson.stage) {
                      return (
                        <div key={stage} className="lesson-stage">
                          <h3>{STAGE_LABELS[stage]}</h3>
                          <div className="lesson-grid">{cards}</div>
                        </div>
                      )
                    }
                    return (
                      <details key={stage} className="lesson-stage lesson-stage-other">
                        <summary>{STAGE_LABELS[stage]} — chọn bài khác</summary>
                        <div className="lesson-grid">{cards}</div>
                      </details>
                    )
                  })}
                </div>

                <div className="lesson-detail">
                  <p>{currentLesson.description}</p>

                  <details className="lesson-info-details" open={!isMobile}>
                    <summary>Mục tiêu &amp; mẹo bài học</summary>
                    <div className="lesson-info-body">
                      <div>
                        <h4>Mục tiêu</h4>
                        <ul className="lesson-objectives-list">
                          {currentLesson.objectives.map((objective) => (
                            <li key={objective}>{objective}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4>Mẹo học</h4>
                        <ul className="lesson-tips-list">
                          {currentLesson.tips.map((tip) => (
                            <li key={tip}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </details>

                  <div className="lesson-step-tabs" role="group" aria-label="Các phần bài học">
                    {currentLesson.steps.map((step, index) => (
                      <button
                        key={step.id}
                        type="button"
                        className={`lesson-step-tab${index === lessonStepIndex ? ' active' : ''}`}
                        aria-current={index === lessonStepIndex ? 'step' : undefined}
                        onClick={() => selectLessonStep(index)}
                      >
                        Phần {index + 1}: {step.title}
                      </button>
                    ))}
                  </div>

                  <div className="lesson-step-body">
                    <h3>{currentStep.title}</h3>
                    <p>{currentStep.body}</p>
                    {currentStepHint && (
                      <p className="lesson-step-hint">💡 Gợi ý: {currentStepHint}</p>
                    )}
                    {currentStep.tip && <p className="tip-text">💡 {currentStep.tip}</p>}
                    {activeAlgorithm?.fingerTrick && (
                      <p className="muted">🖐️ {activeAlgorithm.fingerTrick}</p>
                    )}
                    {currentDemo.algorithm &&
                      (!currentStep.moves ||
                        currentStep.moves.replace(/\s+/g, ' ') ===
                          currentDemo.algorithm.notation.replace(/\s+/g, ' ')) && (
                        <AlgorithmDemoMedia
                          key={currentDemo.algorithm.id}
                          algorithmId={activeAlgorithm?.id ?? currentDemo.algorithm.id}
                          name={activeAlgorithm?.name ?? currentDemo.algorithm.name}
                          notation={activeNotation}
                          lessonAlgorithms={currentLesson.algorithmIds
                            .map((id) => ALGORITHMS_BY_ID.get(id))
                            .filter((item): item is NonNullable<typeof item> => Boolean(item))}
                          onSelectAlgorithm={selectLessonAlgorithm}
                        />
                      )}
                    {lessonStepIndex < currentLesson.steps.length - 1 && (
                      <div className="lesson-next-part-row">
                        <button
                          type="button"
                          className="button primary learn-next-part-btn"
                          onClick={() => selectLessonStep(lessonStepIndex + 1)}
                        >
                          Phần tiếp ›
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="lesson-quiz-wrap">
                    <LessonQuiz key={currentLesson.id} quiz={currentLesson.quiz} />
                  </div>
                </div>
              </div>
            </aside>
          </section>
        )}

        {route === 'timer' && (
          <section className="workspace timer-workspace">
            <div className="viewport-card">
              <CubeStage
                viewport={viewport}
                onFaceMove={enqueueFaceMove}
                faceMoveDisabled={pendingResult !== null}
                showKeyboardHints
                keymap={keymap}
                onResetView={() => controllerRef.current?.resetView()}
                onZoomIn={() => controllerRef.current?.zoomIn()}
                onZoomOut={() => controllerRef.current?.zoomOut()}
                rotateLocked={rotateLocked}
                onToggleRotateLocked={handleToggleRotateLocked}
                showFaceLabels={effectiveFaceLabels}
                onToggleFaceLabels={handleFaceLabelsToggle}
                colorBlindMode={colorBlindMode}
              />
              {isSolvedCube && wasScrambled && (
                <p className="solved-banner" role="status">
                  <span aria-hidden="true">🎉</span> Đã giải xong!
                </p>
              )}
              <ControlBar
                speed={speed}
                onSpeedChange={handleSpeedChange}
                onScramble={handleRandom}
                onReset={handleReset}
                resetLabel={route === 'timer' ? 'Đặt lại' : 'Về Solved'}
                disabled={
                  busy ||
                  (route === 'timer' &&
                    (timerRunning || pendingResult !== null))
                }
              />
            </div>

            <aside className="panel timer-panel">
              <div className="timer-panel-intro">
                <p className="eyebrow">Bấm giờ 3×3</p>
                <h2>Sẵn sàng giải chưa?</h2>
                <p>
                  Nhấn giữ nút đồng hồ, thả ra khi đèn xanh để bắt đầu. Giải xong thì chạm
                  đồng hồ để dừng.
                </p>
                <p className="muted">Đặt lại = xáo trộn mới cho lượt giải tiếp theo.</p>
              </div>

              <div className="scramble-row">
                <span className="row-label">Scramble 20 bước (tráo khối ngẫu nhiên)</span>
                {timerScramble ? (
                  <code>{timerScramble}</code>
                ) : (
                  <span className="muted">Đang chuẩn bị scramble cho bạn…</span>
                )}
              </div>

              <div className="timer-block">
                <TimerDisplay
                  onStart={handleTimerStart}
                  onStop={handleTimerStop}
                  disabled={busy || pendingResult !== null}
                />

                {pbCelebration && (
                  <PbCelebration
                    key={pbCelebration.id}
                    ms={pbCelebration.ms}
                    deltaMs={pbCelebration.deltaMs}
                    reducedMotion={reducedMotion}
                    onDismiss={() => setPbCelebration(null)}
                  />
                )}

                {pendingResult && (
                  <div className="result-card" role="status">
                    <p className="result-time">{formatTimeMs(pendingResult.timeMs)}</p>
                    {pendingWarning && (
                      <p className="result-warning" role="status">
                        {pendingWarning}
                      </p>
                    )}
                    <p className="muted">Lượt vừa xong — chọn hình phạt rồi lưu.</p>
                    <div className="button-row">
                      <button
                        type="button"
                        className="button primary"
                        disabled={savingSolve}
                        onClick={() => void saveSolve('ok')}
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        className="button"
                        disabled={savingSolve}
                        onClick={() => void saveSolve('plus2')}
                      >
                        +2 giây (lỗi)
                      </button>
                      <button
                        type="button"
                        className="button"
                        disabled={savingSolve}
                        onClick={() => void saveSolve('dnf')}
                      >
                        Không tính (DNF)
                      </button>
                      <button
                        type="button"
                        className="button danger"
                        disabled={savingSolve}
                        onClick={handleDiscardClick}
                      >
                        {confirmDiscard ? 'Bỏ lượt?' : 'Bỏ lượt'}
                      </button>
                      </div>
                      <p className="muted rule-note">
                      Luật WCA: +2 giây = thêm 2 giây vì lỗi nhỏ; Không tính (DNF) = lượt không được tính thành tích.
                      </p>
                  </div>
                )}

                {saveMessage && (
                  <p className="save-message" role="status">
                    {saveMessage}
                  </p>
                )}

                <div className="stat-row">
                  <span>Tốt nhất: {formatStat(stats?.bestMs)}</span>
                  <span aria-live="polite">Số lần: {stats?.totalSolves ?? '—'}</span>
                  <details className="stats-details">
                    <summary>Thành tích chi tiết</summary>
                    <span>Ao5: {formatStat(stats?.currentAo5Ms, stats?.currentAo5IsDnf)}</span>
                    <span>Ao12: {formatStat(stats?.currentAo12Ms, stats?.currentAo12IsDnf)}</span>
                    <span>Trung bình: {formatStat(stats?.meanMs)}</span>
                  </details>
                </div>
              </div>
            </aside>
          </section>
        )}

        {route === 'freeplay' && (
          <FreeSolvePage
            view={freeSolveView}
            onViewChange={handleFreeSolveViewChange}
            speed={speed}
            onSpeedChange={handleSpeedChange}
            reducedMotion={reducedMotion}
            keymap={keymap}
            rotateLocked={rotateLocked}
            onToggleRotateLocked={handleToggleRotateLocked}
            showFaceLabels={effectiveFaceLabels}
            onToggleFaceLabels={handleFaceLabelsToggle}
            colorBlindMode={colorBlindMode}
            soundEnabled={soundEnabled}
            onOpenLesson={(lessonId) => {
              const target = LESSONS_BY_ID.get(lessonId)
              if (target) {
                setRoute('learn')
                loadLesson(target, 0)
              }
            }}
          />
        )}

        {route === 'history' && <HistoryPage onChanged={refreshStats} />}
      </main>

      <dialog
        ref={leaveDialogRef}
        className="leave-confirm-card"
        aria-labelledby="leave-confirm-title"
        onKeyDown={handleLeaveDialogKeyDown}
        onCancel={(event) => {
          event.preventDefault()
          handleLeaveStay()
        }}
      >
        {pendingResult && (
          <>
            <h2 id="leave-confirm-title">Rời trang khi còn lượt chưa lưu?</h2>
            <p>
              Lượt <strong>{formatTimeMs(pendingResult.timeMs)}</strong> chưa được lưu vào lịch
              sử. Bạn chọn cách xử lý trước khi rời trang Bấm giờ.
            </p>
            {pendingWarning && (
              <p className="result-warning" role="status">
                {pendingWarning}
              </p>
            )}
            {saveMessage && (
              <p className="save-message" role="status">
                {saveMessage}
              </p>
            )}
            <div className="button-row leave-confirm-actions">
              <button
                type="button"
                className="button primary"
                disabled={savingSolve}
                onClick={() => void handleLeaveSave('ok')}
              >
                Lưu hợp lệ
              </button>
              <button
                type="button"
                className="button"
                disabled={savingSolve}
                onClick={() => void handleLeaveSave('dnf')}
              >
                DNF
              </button>
              <button
                type="button"
                className="button"
                disabled={savingSolve}
                onClick={handleLeaveDiscard}
              >
                Bỏ lượt
              </button>
              <button
                type="button"
                className="button"
                disabled={savingSolve}
                onClick={handleLeaveStay}
              >
                Ở lại
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createSolvedCube, CubeEngine, SOLVED_STATE_STRING } from '../shared/cubeEngine'
import { createRandomScrambledCube, generateScramble } from '../shared/scramble'
import {
  getStepDemo,
  LESSONS,
  LESSONS_BY_ID,
  LESSONS_BY_STAGE,
  resolveResumeStepIndex,
  STAGE_LABELS,
  TOTAL_LESSONS,
} from '../shared/curriculum'
import { parseMoves } from '../shared/notation'
import { formatTimeMs } from '../shared/stats'
import type { Lesson, Stage } from '../shared/types'
import {
  getHealth,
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
import AxisDemoPanel from './components/AxisDemoPanel'
import ControlBar from './components/ControlBar'
import CubeViewport from './components/CubeViewport'
import FacePad, {
  DEFAULT_KEYMAP,
  moveForKey,
  parseKeyMap,
  type KeyMap,
} from './components/FacePad'
import KeyMapEditor from './components/KeyMapEditor'
import FaceletEditor from './components/FaceletEditor'
import { deriveScheme, solveCube } from './solver/solve'
import GlossaryPopover from './components/GlossaryPopover'
import LessonQuiz from './components/LessonQuiz'
import StepIndicator from './components/StepIndicator'
import TimerDisplay from './components/TimerDisplay'
import HistoryPage from './pages/HistoryPage'
import { playChime } from './sound'

type Route = 'home' | 'learn' | 'timer' | 'history' | 'freeplay'
type ServerStatus = 'checking' | 'ok' | 'offline'

interface PendingResult {
  /** Idempotency key sinh một lần cho mỗi lượt, giữ nguyên khi retry/double-click. */
  clientId: string
  timeMs: number
  scramble: string
  algorithm: string | null
}

const STATE_CHANNEL = 'rubik-trainer-state'

/** Lưu tiến độ giao diện vào localStorage namespace rubik-* (chỉ UI state, không phải dữ liệu cá nhân). */
function saveToLocalStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(`rubik-${key}`, JSON.stringify(value))
  } catch {
    /* ignore quota/safari-private-mode errors */
  }
}

/** Đọc tiến độ giao diện từ localStorage namespace rubik-*. */
function loadFromLocalStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(`rubik-${key}`)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

type Theme = 'light' | 'dark' | 'neon'

const THEME_OPTIONS = [
  { id: 'light', label: 'Sáng' },
  { id: 'dark', label: 'Tối' },
  { id: 'neon', label: 'Neon' },
] as const

const THEME_META_COLORS: Record<Theme, string> = {
  light: '#ffffff',
  dark: '#111827',
  neon: '#070A16',
}

/** Đọc theme đã chọn (namespace rubik-*, cùng keymap/lessonStepIndex). */
function readTheme(): Theme {
  try {
    const saved = window.localStorage.getItem('rubik-theme')
    return saved === 'dark' || saved === 'neon' ? saved : 'light'
  } catch {
    return 'light'
  }
}

/** Gắn data-theme trên <html> và cập nhật meta theme-color. */
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', THEME_META_COLORS[theme])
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
    return 'Lượt này ngắn hơn 0,15 giây — có thể bé bấm nhầm. Bé vẫn có thể Lưu, hoặc chọn Bỏ lượt.'
  }
  if (timeMs > 10 * 60 * 1000) {
    return 'Lượt này dài hơn 10 phút — có thể đồng hồ bị bấm nhầm. Bé vẫn có thể Lưu, hoặc chọn Bỏ lượt.'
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
  const [synced, setSynced] = useState(true)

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

  const [serverStatus, setServerStatus] = useState<ServerStatus>('checking')
  /** Đã đọc xong cài đặt lần đầu chưa — tránh nháy thẻ hướng dẫn đã ẩn. */
  const [stateLoaded, setStateLoaded] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [showFaceLabels, setShowFaceLabels] = useState(false)
  const [faceLabelsTouched, setFaceLabelsTouched] = useState(false)
  const [guideDismissed, setGuideDismissed] = useState(false)
  const [keymap, setKeymap] = useState<KeyMap>(
    () => parseKeyMap(loadFromLocalStorage<unknown>('keymap')) ?? DEFAULT_KEYMAP,
  )
  const [theme, setTheme] = useState<Theme>(readTheme)

  /** Bảng "Giải theo màu": người dùng tô 54 viên rồi áp dụng/giải. */
  const [showColorSolver, setShowColorSolver] = useState(false)
  const [faceletState, setFaceletState] = useState(SOLVED_STATE_STRING)
  const [faceletError, setFaceletError] = useState<string | null>(null)
  const [faceletSuccess, setFaceletSuccess] = useState<string | null>(null)
  const [solverSolution, setSolverSolution] = useState<string[]>([])
  const [solutionProgress, setSolutionProgress] = useState(0)
  const [solveStatus, setSolveStatus] = useState<string | null>(null)
  const [solvingByColor, setSolvingByColor] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)
  const [pendingResult, setPendingResult] = useState<PendingResult | null>(null)
  const [savingSolve, setSavingSolve] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  /** Ref chặn double-click ngay cả trước khi React kịp render `savingSolve`. */
  const savingIdRef = useRef<string | null>(null)
  const stateQueueRef = useRef<Map<string, Promise<void>>>(new Map())
  const broadcastRef = useRef<BroadcastChannel | null>(null)
  const themeButtonsRef = useRef<Partial<Record<Theme, HTMLButtonElement | null>>>({})

  const pendingWarning = pendingResult ? resultWarning(pendingResult.timeMs) : null
  /** Khối 54 mặt đã về đúng trạng thái giải — chỉ để thông báo, không đụng data-cube-state. */
  const isSolvedCube = stateString === SOLVED_STATE_STRING

  const currentLesson = LESSONS_BY_ID.get(selectedLessonId) ?? LESSONS[0]
  const currentStep = currentLesson.steps[lessonStepIndex] ?? currentLesson.steps[0]
  const currentDemo = useMemo(
    () => getStepDemo(currentLesson, lessonStepIndex),
    [currentLesson, lessonStepIndex],
  )
  const learnMoves = useMemo(() => parseMoves(currentDemo.notation), [currentDemo.notation])

  /** Mặc định bật nhãn mặt ở bài đầu; bé bật/tắt tay thì tôn trọng lựa chọn đó. */
  const effectiveFaceLabels =
    faceLabelsTouched
      ? showFaceLabels
      : route === 'learn' && selectedLessonId === 'basic-1-notation'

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
        setServerStatus('ok')
      } catch (cause) {
        console.warn(`Không lưu được cài đặt "${key}":`, cause)
        setServerStatus('offline')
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
    setFreeCube(false)
    setSynced(true)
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
    setServerStatus('checking')
    try {
      await getHealth()
    } catch (cause) {
      console.warn('Server chưa sẵn sàng:', cause)
      setServerStatus('offline')
      setStateLoaded(true)
      return
    }

    setServerStatus('ok')
    let values: Record<string, unknown> = {}
    try {
      const state = await getState()
      values = state.values
    } catch (cause) {
      console.warn('Không đọc được cài đặt từ server, dùng mặc định:', cause)
    }
    setStateLoaded(true)

    if (typeof values.sound_enabled === 'boolean') setSoundEnabled(values.sound_enabled)
    const savedSpeed = parseSpeed(values.animation_speed)
    if (savedSpeed !== null) setSpeed(savedSpeed)
    if (typeof values.show_face_labels === 'boolean') {
      // Chỉ boolean mới là lựa chọn thủ công của bé (khớp seed null trong
      // server/db.ts); nhờ vậy reload không bật lại nhãn bé đã tắt.
      setShowFaceLabels(values.show_face_labels)
      setFaceLabelsTouched(true)
    }
    if (typeof values.guide_dismissed === 'boolean') setGuideDismissed(values.guide_dismissed)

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

  /** Áp theme vào DOM và lưu lựa chọn (chỉ UI, không phải dữ liệu cá nhân). */
  useEffect(() => {
    applyTheme(theme)
    try {
      window.localStorage.setItem('rubik-theme', theme)
    } catch {
      /* ignore quota/private-mode */
    }
  }, [theme])

  /** Đồng bộ theme sang tab khác (storage chỉ bắn ở tab khác, không lặp). */
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'rubik-theme') return
      if (event.newValue === 'light' || event.newValue === 'dark' || event.newValue === 'neon') {
        setTheme(event.newValue)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  /** Đẩy tiến độ giao diện vào localStorage namespace rubik-* khi state thay đổi. */
  useEffect(() => {
    saveToLocalStorage('lessonStepIndex', lessonStepIndex)
  }, [lessonStepIndex])

  useEffect(() => {
    saveToLocalStorage('timerScramble', timerScramble)
  }, [timerScramble])

  useEffect(() => {
    saveToLocalStorage('guideDismissed', guideDismissed)
  }, [guideDismissed])

  useEffect(() => {
    saveToLocalStorage('keymap', keymap)
  }, [keymap])

  /** Khôi phục UI state từ localStorage namespace rubik-* khi mount. */
  useEffect(() => {
    const savedStep = loadFromLocalStorage<number>('lessonStepIndex')
    const savedScramble = loadFromLocalStorage<string>('timerScramble')
    const savedGuide = loadFromLocalStorage<boolean>('guideDismissed')
    if (savedStep !== null) setLessonStepIndex(savedStep)
    if (savedScramble !== null) setTimerScramble(savedScramble)
    if (savedGuide !== null) setGuideDismissed(savedGuide)
  }, [])

  /** Ghi vào localStorage namespace rubik-* khi rời trang nếu đang giải đang chạy. */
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

          engineRef.current.applyMove(token)
          const controller = controllerRef.current
          if (controller) {
            await controller.applyMove(token)
            if (job !== jobRef.current) return false

            const visual = controller.getStickerColors()
            const expected = engineRef.current.getStateString()
            setSynced(visual === expected)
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
    setSynced(!controllerRef.current || controllerRef.current.getStickerColors() === next)
    setStateString(next)
    setTimerScramble(scramble)
    setWasScrambled(true)
  }, [])

  /** Nút Ngẫu nhiên ở mọi màn có khối; màn Học chuyển sang khối tự do, các màn khác tự do = false. */
  const handleRandom = useCallback(() => {
    if (pendingResult) return
    if (route === 'timer' && timerRunning) return
    applyRandomScramble()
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
    setFreeCube(false)
    setSynced(true)
    setWasScrambled(false)
  }, [pendingResult, prepareTimerScramble, route, timerRunning])

  /** Đưa trạng thái 54 màu người dùng tô lên cả engine và khối 3D (không animation). */
  const applyCubeStateString = useCallback((nextState: string): boolean => {
    if (busyRef.current) return false
    if (nextState.length !== 54 || nextState.includes('.')) {
      setFaceletError('Bé hãy tô đủ 54 viên màu trước khi áp dụng lên khối 3D nhé.')
      return false
    }
    try {
      const cube = new CubeEngine(nextState)
      jobRef.current += 1
      busyRef.current = false
      setBusy(false)
      setIsPlaying(false)
      engineRef.current = cube
      const resolved = cube.getStateString()
      controllerRef.current?.setCubeState(resolved)
      setStateString(resolved)
      setSynced(!controllerRef.current || controllerRef.current.getStickerColors() === resolved)
      setTimerScramble('')
      setFreeCube(true)
      setFaceletError(null)
      return true
    } catch (cause) {
      setFaceletError(
        cause instanceof Error ? cause.message : 'Không áp dụng được trạng thái đã tô.',
      )
      return false
    }
  }, [])

  const handleFaceletChange = useCallback((nextState: string) => {
    setFaceletState(nextState)
    setFaceletError(null)
    setFaceletSuccess(null)
    setSolveStatus(null)
    setSolverSolution([])
    setSolutionProgress(0)
  }, [])

  const handleApplyFacelets = useCallback(() => {
    if (busyRef.current || solvingByColor) return
    setFaceletSuccess(null)
    setSolveStatus(null)
    setSolverSolution([])
    setSolutionProgress(0)
    if (applyCubeStateString(faceletState)) {
      setFaceletSuccess('Đã áp dụng trạng thái đã tô lên khối 3D.')
    }
  }, [applyCubeStateString, faceletState, solvingByColor])

  const handleSolveFacelets = useCallback(
    async (state: string) => {
      if (busyRef.current || solvingByColor) return
      setFaceletError(null)
      setFaceletSuccess(null)
      setSolverSolution([])
      setSolutionProgress(0)

      let solution: string[]
      try {
        solution = solveCube(state, deriveScheme(state))
      } catch (cause) {
        setSolveStatus(null)
        setFaceletError(
          cause instanceof Error ? cause.message : 'Không giải được trạng thái đã tô.',
        )
        return
      }

      if (!applyCubeStateString(state)) return
      setSolverSolution(solution)
      if (solution.length === 0) {
        setSolveStatus('Khối đã giải theo màu tâm — không cần xoay thêm.')
        return
      }

      const job = jobRef.current
      setSolvingByColor(true)
      setSolveStatus(`Đang giải: 0/${solution.length}`)
      const finished = await runMoves(solution, (completed) => {
        if (jobRef.current !== job) return
        setSolutionProgress(completed)
        setSolveStatus(`Đang giải: ${completed}/${solution.length}`)
      })
      setSolvingByColor(false)
      if (jobRef.current !== job) {
        setSolveStatus(null)
        return
      }
      setSolveStatus(
        finished
          ? `Đã giải xong theo màu đã tô (${solution.length} nước).`
          : 'Đã dừng giải.',
      )
    },
    [applyCubeStateString, runMoves, solvingByColor],
  )

  const seekLearnMove = useCallback(
    (target: number) => {
      jobRef.current += 1
      busyRef.current = false
      setBusy(false)
      setIsPlaying(false)

      const clamped = Math.max(0, Math.min(learnMoves.length, target))
      const cube = createSolvedCube()
      if (currentDemo.setupMoves) cube.applyMoves(currentDemo.setupMoves)
      if (clamped > 0) cube.applyMoves(learnMoves.slice(0, clamped))

      engineRef.current = cube
      const nextState = cube.getStateString()
      controllerRef.current?.setCubeState(nextState)
      setStateString(nextState)
      setMoveIndex(clamped)
      setFreeCube(false)
      setSynced(true)
      // Tua công thức không dùng scramble của màn Bấm giờ.
      setTimerScramble('')
    },
    [currentDemo.setupMoves, learnMoves],
  )

  const advanceMove = useCallback(() => {
    if (moveIndex >= learnMoves.length) {
      setIsPlaying(false)
      return
    }
    const token = learnMoves[moveIndex].token
    void runMoves([token]).then((ok) => {
      if (!ok) return
      setMoveIndex((current) => Math.min(learnMoves.length, current + 1))
    })
  }, [learnMoves, moveIndex, runMoves])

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
        if (token === learnMoves[moveIndex]?.token) {
          advanceMove()
          return
        }
        setFreeCube(true)
        void runMoves([token])
        return
      }
      void runMoves([token])
    },
    [advanceMove, freeCube, learnMoves, moveIndex, pendingResult, route, runMoves, timerRunning],
  )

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
      if (route === 'history') return
      if (busyRef.current) return

      event.preventDefault()
      handleFaceMove(token)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleFaceMove, keymap])

  /** Trả true khi POST đã được server xác nhận; false khi lỗi/đang lưu. */
  const saveSolve = useCallback(
    async (status: SolveStatus): Promise<boolean> => {
      const current = pendingResult
      if (!current) return false
      if (savingIdRef.current !== null) return false

      savingIdRef.current = current.clientId
      setSavingSolve(true)
      setSaveMessage(null)
      try {
        await postSolve({
          timeMs: current.timeMs,
          status,
          scramble: current.scramble,
          algorithm: current.algorithm,
          clientId: current.clientId,
        })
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
        return true
      } catch (cause) {
        setSaveMessage(cause instanceof Error ? cause.message : 'Không lưu được lượt giải.')
        return false
      } finally {
        savingIdRef.current = null
        setSavingSolve(false)
      }
    },
    [pendingResult, refreshStats],
  )

  const discardPendingResult = useCallback(() => {
    setPendingResult(null)
    setSaveMessage('Đã bỏ lượt — không lưu vào lịch sử.')
  }, [])

  const navigate = useCallback(
    (next: Route) => {
      if (busyRef.current || next === route) return

      const proceed = () => {
        setIsPlaying(false)
        setTimerRunning(false)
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
          setSynced(true)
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
          setSynced(true)
          setWasScrambled(false)
        }
        setRoute(next)
      }

      // Rời trang khi còn kết quả chưa lưu: chỉ đi tiếp khi server đã nhận.
      if (pendingResult) {
        void saveSolve('ok').then((saved) => {
          if (saved) proceed()
        })
      } else {
        proceed()
      }
    },
    [applyLessonStep, currentLesson, lessonStepIndex, pendingResult, route, saveSolve],
  )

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
        clientId: crypto.randomUUID(),
        timeMs: Math.max(1, Math.round(elapsedMs)),
        scramble: scrambleToSave,
        algorithm: null,
      })
    },
    [soundEnabled, timerScramble],
  )

  /** Chặn lượt mới khi lượt trước chưa lưu; sau đó sinh scramble mới và đánh dấu đang bấm giờ. */
  const handleTimerStart = useCallback(() => {
    if (pendingResult) return
    prepareTimerScramble()
    setTimerRunning(true)
  }, [pendingResult, prepareTimerScramble])

  const dismissGuide = useCallback(() => {
    setGuideDismissed(true)
    updateAppState('guide_dismissed', true)
  }, [updateAppState])

  const handleSoundToggle = useCallback(() => {
    const next = !soundEnabled
    setSoundEnabled(next)
    if (next) playChime()
    updateAppState('sound_enabled', next)
  }, [soundEnabled, updateAppState])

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

  const viewport = (
    <CubeViewport
      stateString={stateString}
      speed={speed}
      reducedMotion={reducedMotion}
      showFaceLabels={effectiveFaceLabels}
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

  const cubeHint = (
    <div className="cube-hint">
      <span className="cube-hint-chip">
        <span aria-hidden="true">🖐️</span> Kéo khối để nhìn quanh · Bấm nút mặt để xoay ·{' '}
        <span aria-hidden="true">🎲</span> Ngẫu nhiên để tráo khối mới
      </span>
      <button
        type="button"
        className="button cube-hint-reset"
        aria-label="Nhìn lại khối Rubik"
        onClick={() => controllerRef.current?.resetView()}
      >
        ↺ Nhìn lại
      </button>
    </div>
  )

  const facePad = (
    <FacePad
      onFaceMove={handleFaceMove}
      disabled={busy}
      expectedToken={
        route === 'learn' && !freeCube ? (learnMoves[moveIndex]?.token ?? null) : null
      }
      showKeyboardHints
      keymap={keymap}
    />
  )

  // FacePad riêng cho trang Học: tắt hint phím (kbd + khối ⌨️ trợ giúp) vì trang
  // chủ đã có KeyMapEditor; giữ nguyên default showKeyboardHints=true của prop.
  const learnFacePad = (
    <FacePad
      onFaceMove={handleFaceMove}
      disabled={busy}
      expectedToken={!freeCube ? (learnMoves[moveIndex]?.token ?? null) : null}
      showKeyboardHints={false}
      keymap={keymap}
    />
  )

  const axisDemoPanel = (
    <AxisDemoPanel onMove={handleFaceMove} disabled={busy} />
  )

  const speedPicker = (
    <div className="speed-group" role="group" aria-label="Tốc độ xoay">
      {SPEEDS.map((value) => (
        <button
          key={value}
          type="button"
          className={`speed-button${value === speed ? ' active' : ''}`}
          aria-pressed={value === speed}
          onClick={() => handleSpeedChange(value)}
          disabled={busy}
        >
          {`${String(value).replace('.', ',')}×`}
        </button>
      ))}
    </div>
  )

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
          setTheme(nextTheme)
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
          onClick={() => setTheme(option.id)}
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

          <button
            type="button"
            className={`sound-toggle${soundEnabled ? ' active' : ''}`}
            aria-pressed={soundEnabled}
            onClick={handleSoundToggle}
          >
            {soundEnabled ? '🔊 Âm thanh' : '🔇 Âm thanh'}
          </button>
          {themePicker}
        </div>
      </header>

      <main className="app-page">
        {serverStatus === 'offline' && (
          <div className="server-banner" role="alert">
            <span>
              Không kết nối được máy chủ lưu điểm. Bé vẫn xem bài và xoay khối được, nhưng
              kết quả mới sẽ chưa được lưu. Nhờ bố mẹ kiểm tra Wi-Fi giúp bé nhé!
            </span>
            <button type="button" className="button" onClick={() => void loadServerSettings()}>
              Thử kết nối lại
            </button>
          </div>
        )}

        {route === 'home' && (
          <section className="home-page">
            <div className="hero-panel home-hero">
              <p className="eyebrow">Chào bé, cùng chơi Rubik nhé!</p>
              <h2>Học giải Rubik 3×3 từng bước thật vui</h2>
              <p className="hero-copy">
                Có khối Rubik 3D để xoay thử, 16 bài học dễ hiểu và đồng hồ bấm giờ để bé
                xem mình giải nhanh hơn mỗi ngày.
              </p>
              <div className="hero-actions">
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() => navigate('learn')}
                >
                  Học bài
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => navigate('timer')}
                >
                  Bấm giờ
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => navigate('freeplay')}
                >
                  Chơi tự do
                </button>
              </div>
              <p className="hero-secondary">
                <button
                  type="button"
                  className="hero-secondary-link"
                  disabled={busy || solvingByColor}
                  aria-expanded={showColorSolver}
                  aria-controls="color-solver-panel"
                  onClick={() => setShowColorSolver((open) => !open)}
                >
                  Giải theo màu
                </button>
                <span className="muted"> — mục nâng cao, bé hãy học các bài cơ bản trước.</span>
              </p>
            </div>

            {stateLoaded && !guideDismissed && (
              <article className="guide-card" aria-labelledby="guide-title">
                <div>
                  <h3 id="guide-title">3 điều bé cần biết trước khi bắt đầu</h3>
                  <ol className="guide-list">
                    <li>Chạm nút có viền đỏ và chữ “Làm bước này” để đi bước tiếp theo.</li>
                    <li>Kéo khối bằng chuột hoặc ngón tay để nhìn các mặt.</li>
                    <li>Làm sai thì bấm Đặt lại để làm lại bước đó.</li>
                  </ol>
                </div>
                <button type="button" className="button primary" onClick={dismissGuide}>
                  Tôi hiểu rồi
                </button>
              </article>
            )}

            <section className="home-workspace">
              <div className="viewport-card">
                {viewport}
                {cubeHint}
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
                {facePad}
                {timerScramble && (
                  <div className="scramble-row">
                    <span className="row-label">Khối ngẫu nhiên</span>
                    <code>{timerScramble}</code>
                  </div>
                )}
              </div>

              <aside className="panel">
                <details className="home-advanced">
                  <summary>Cài đặt nâng cao</summary>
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
                  <KeyMapEditor keymap={keymap} onChange={setKeymap} disabled={busy} />
                </details>
              </aside>
            </section>

            {showColorSolver && (
              <details className="color-solver-details" open>
                <summary>Nâng cao — Giải theo màu</summary>
              <section
                id="color-solver-panel"
                className="panel color-solver-panel"
                aria-labelledby="color-solver-title"
              >
                <div>
                  <p className="eyebrow">Giải theo màu</p>
                  <h2 id="color-solver-title">Tô màu 6 mặt khối Rubik</h2>
                  <p>
                    Chọn một màu rồi chạm vào từng viên để tô đúng màu bé đang thấy trên khối
                    thật. Màu ở giữa mỗi mặt (viên tâm) quy định sơ đồ màu của khối.
                  </p>
                  <p className="muted">
                    Mục nâng cao: hãy học và chơi thoải mái với các bài cơ bản trước; mục này
                    chỉ dành cho bé đã quen xoay khối.
                  </p>
                </div>
                <FaceletEditor
                  value={faceletState}
                  onChange={handleFaceletChange}
                  onSolve={(state) => void handleSolveFacelets(state)}
                  disabled={busy || solvingByColor}
                />
                <div className="button-row">
                  <button
                    type="button"
                    className="button"
                    disabled={busy || solvingByColor}
                    onClick={handleApplyFacelets}
                  >
                    Áp dụng trạng thái đã tô lên khối 3D
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={busy || solvingByColor}
                    onClick={() => setShowColorSolver(false)}
                  >
                    Đóng bảng tô màu
                  </button>
                </div>
                {faceletError && (
                  <p className="facelet-message" role="alert">
                    {faceletError}
                  </p>
                )}
                {faceletSuccess && (
                  <p className="facelet-success" role="status">
                    {faceletSuccess}
                  </p>
                )}
                {solveStatus && (
                  <p className="facelet-status" role="status" aria-live="polite">
                    {solveStatus}
                  </p>
                )}
                {solverSolution.length > 0 && (
                  <div className="facelet-solution">
                    <p className="muted">Lời giải ({solverSolution.length} nước):</p>
                    <code className="facelet-solution-code">{solverSolution.join(' ')}</code>
                    {solvingByColor && (
                      <p className="muted">
                        Đang giải: {solutionProgress}/{solverSolution.length}
                      </p>
                    )}
                  </div>
                )}
              </section>
              </details>
            )}

            <div className="feature-grid">
              <article className="feature-card">
                <h3>Khối Rubik 3D</h3>
                <p>Xoay thử từng mặt bằng chuột hoặc ngón tay, nhìn rõ mọi góc của khối.</p>
              </article>
              <article className="feature-card">
                <h3>Bài học dễ hiểu</h3>
                <p>16 bài chia làm 3 chặng, có mẹo nhỏ và từ điển thuật ngữ ngay bên cạnh.</p>
              </article>
              <article className="feature-card">
                <h3>Bấm giờ vui</h3>
                <p>Đồng hồ đếm chính xác, lưu lại thành tích để bé thấy mình tiến bộ.</p>
              </article>
            </div>
          </section>
        )}

        {route === 'learn' && (
          <section className="workspace learn-workspace">
            <div className="viewport-card">
              {viewport}
              {cubeHint}
              <details className="axis-demo-details">
                <summary>Xem cách xoay từng trục</summary>
                {axisDemoPanel}
              </details>

              <div className="learn-controls">
                <div className="control-group">
                  <button
                    type="button"
                    className="button primary"
                    disabled={learnMoves.length === 0 || freeCube}
                    onClick={() => {
                      // Tween đang chạy: Phát/Tạm dừng phải dừng animation thay
                      // vì bị khóa bởi busy; seekLearnMove tăng jobRef để ngắt
                      // tween và dựng lại khối ở đúng bước hiện tại.
                      if (busyRef.current) seekLearnMove(moveIndex)
                      setIsPlaying(!isPlaying)
                    }}
                  >
                    {isPlaying ? 'Tạm dừng' : 'Phát'}
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => applyLessonStep(currentLesson, lessonStepIndex)}
                  >
                    Đặt lại
                  </button>
                  <button type="button" className="button" onClick={handleRandom}>
                    🎲 Ngẫu nhiên
                  </button>
                </div>

                <div className="learn-tools">
                  <details className="learn-settings">
                    <summary>Nhanh chậm &amp; nhãn mặt</summary>
                    {speedPicker}
                    <label className="label-toggle">
                      <input
                        type="checkbox"
                        checked={effectiveFaceLabels}
                        onChange={handleFaceLabelsToggle}
                      />
                      <span>Hiện nhãn mặt U D L R F B</span>
                    </label>
                  </details>
                  <GlossaryPopover />
                </div>
              </div>

              <p className="muted learn-goal-note">
                {currentStep.body.startsWith('Mục tiêu:')
                  ? `${currentStep.body.split('. ')[0]}. `
                  : ''}
                Đặt lại = làm lại bước này từ đầu.
              </p>

              {freeCube && (
                <p className="sync-badge warn" role="status">
                  Khối đã khác bài học — bấm Đặt lại để về bước {moveIndex + 1}.
                </p>
              )}

              {learnFacePad}

              <div className="learn-step-controls button-row">
                <button
                  type="button"
                  className="button"
                  disabled={moveIndex === 0}
                  onClick={() => seekLearnMove(moveIndex - 1)}
                >
                  Lùi bước
                </button>
                <button
                  type="button"
                  className="button"
                  disabled={busy || freeCube || moveIndex >= learnMoves.length}
                  onClick={advanceMove}
                >
                  Tiến bước
                </button>
              </div>

              {!freeCube && (
                <AlgorithmScrambleBar
                  algorithm={currentDemo.notation}
                  activeIndex={moveIndex}
                  onStepClick={seekLearnMove}
                />
              )}
              {learnMoves.length > 0 && !freeCube && (
                <StepIndicator
                  total={learnMoves.length}
                  current={moveIndex}
                  label="Các bước"
                  onSelect={seekLearnMove}
                />
              )}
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

              <div className="lesson-stage-list">
                {(Object.keys(LESSONS_BY_STAGE) as Stage[]).map((stage) => {
                  const cards = LESSONS_BY_STAGE[stage].map((lesson) => {
                    const progress = progressMap[lesson.id]
                    const active = lesson.id === currentLesson.id
                    const status = progress?.completed
                      ? '✓ Đã học'
                      : progress
                        ? `Bước ${Math.min(progress.stepIndex + 1, lesson.steps.length)}`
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

                <div className="lesson-step-tabs" role="group" aria-label="Các bước bài học">
                  {currentLesson.steps.map((step, index) => (
                    <button
                      key={step.id}
                      type="button"
                      className={`lesson-step-tab${index === lessonStepIndex ? ' active' : ''}`}
                      aria-current={index === lessonStepIndex ? 'step' : undefined}
                      onClick={() => selectLessonStep(index)}
                    >
                      Bước {index + 1}: {step.title}
                    </button>
                  ))}
                </div>

                <div className="lesson-step-body">
                  <h3>{currentStep.title}</h3>
                  <p>{currentStep.body}</p>
                  {currentStep.tip && <p className="tip-text">💡 {currentStep.tip}</p>}
                  {currentDemo.algorithm?.fingerTrick && (
                    <p className="muted">🖐️ {currentDemo.algorithm.fingerTrick}</p>
                  )}
                  {currentDemo.algorithm &&
                    (!currentStep.moves ||
                      currentStep.moves.replace(/\s+/g, ' ') ===
                        currentDemo.algorithm.notation.replace(/\s+/g, ' ')) && (
                      <AlgorithmDemoMedia
                        key={currentDemo.algorithm.id}
                        algorithmId={currentDemo.algorithm.id}
                        name={currentDemo.algorithm.name}
                        notation={currentDemo.algorithm.notation}
                      />
                    )}
                  {currentLesson.quiz.length > 0 && (
                    <LessonQuiz key={currentLesson.id} quiz={currentLesson.quiz} />
                  )}
                </div>

                <div className="button-row">
                  <button
                    type="button"
                    className="button"
                    disabled={lessonStepIndex === 0}
                    onClick={() => selectLessonStep(lessonStepIndex - 1)}
                  >
                    Bước trước
                  </button>
                  <button
                    type="button"
                    className="button primary"
                    disabled={lessonStepIndex >= currentLesson.steps.length - 1}
                    onClick={() => selectLessonStep(lessonStepIndex + 1)}
                  >
                    Bước tiếp
                  </button>
                </div>
              </div>
            </aside>
          </section>
        )}

        {route === 'timer' && (
          <section className="workspace">
            <div className="viewport-card">
              {viewport}
              {cubeHint}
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
                disabled={
                  busy ||
                  (route === 'timer' &&
                    (timerRunning || pendingResult !== null))
                }
              />
              {facePad}

              <div className="scramble-row">
                <span className="row-label">Scramble 20 bước (tráo khối ngẫu nhiên)</span>
                {timerScramble ? (
                  <code>{timerScramble}</code>
                ) : (
                  <span className="muted">Đang chuẩn bị scramble cho bé…</span>
                )}
              </div>
            </div>

            <aside className="panel">
              <div>
                <p className="eyebrow">Bấm giờ 3×3</p>
                <h2>Sẵn sàng giải chưa?</h2>
                <p>
                  Nhấn giữ nút đồng hồ, thả ra khi đèn xanh để bắt đầu. Giải xong thì chạm
                  đồng hồ để dừng.
                </p>
                <p className="muted">Đặt lại = xáo trộn mới cho lượt giải tiếp theo.</p>
              </div>

              <div className="timer-block">
                <TimerDisplay
                  onStart={handleTimerStart}
                  onStop={handleTimerStop}
                  disabled={busy || pendingResult !== null}
                />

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
                        className="button"
                        disabled={savingSolve}
                        onClick={discardPendingResult}
                      >
                        Bỏ lượt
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
          <section className="workspace">
            <div className="viewport-card">
              {viewport}
              {cubeHint}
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
              {facePad}
              <div className="button-row">
                <button type="button" className="button" disabled={busy} onClick={handleReset}>
                  Về khối đã giải
                </button>
              </div>
            </div>

            <aside className="panel">
              <div>
                <p className="eyebrow">Chơi tự do</p>
                <h2>Khám phá từng nước xoay</h2>
                <p>
                  Bấm các nút mặt U, D, L, R, F, B để xoay khối. Bé cứ thử thoải mái, không
                  sợ sai đâu!
                </p>
              </div>

              <p
                className={`sync-badge${synced ? ' ok' : ' warn'}`}
                data-sync={synced ? 'ok' : 'mismatch'}
              >
                {synced ? '✓ Khối 3D đang khớp với bài học' : '⚠ Khối 3D chưa khớp, bé bấm Đặt lại nhé'}
              </p>
            </aside>
          </section>
        )}

        {route === 'history' && <HistoryPage onChanged={refreshStats} />}
      </main>
    </div>
  )
}

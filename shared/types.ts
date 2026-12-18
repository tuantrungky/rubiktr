/**
 * shared/types.ts
 *
 * Kiểu dữ liệu dùng chung cho frontend (React/Three.js), backend (Node/SQLite)
 * và unit test. File này KHÔNG được import DOM, Three.js hay bất kỳ thư viện
 * runtime nào — chỉ TypeScript thuần.
 */

/* -------------------------------------------------------------------------- */
/*                              Cube / notation                                */
/* -------------------------------------------------------------------------- */

/** Sáu mặt của khối Rubik 3x3. */
export type Face = 'U' | 'D' | 'L' | 'R' | 'F' | 'B';

/**
 * Màu sticker được biểu diễn bằng chữ cái của mặt màu đó ở trạng thái đã giải:
 * U = vàng, D = trắng, F = xanh lá, B = xanh dương, R = đỏ, L = cam.
 */
export type StickerColor = Face;

/** Hướng xoay của một move. */
export type MoveSuffix = '' | "'" | '2';

/** Toàn bộ move cơ bản mà engine hỗ trợ. */
export type BaseMove =
  | 'U'
  | 'D'
  | 'L'
  | 'R'
  | 'F'
  | 'B'
  | 'M'
  | 'E'
  | 'S'
  | 'r'
  | 'l'
  | 'u'
  | 'd'
  | 'f'
  | 'b'
  | 'x'
  | 'y'
  | 'z';

/** Trục toạ độ. */
export type Axis = 'x' | 'y' | 'z';

/** Vector 3 chiều bằng số nguyên trong {-1, 0, 1} cho mô hình khối 3x3. */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Một move đã được parse, ví dụ "R'", "U2", "M", "r". */
export interface Move {
  /** Token gốc sau khi chuẩn hoá, ví dụ "R'". */
  readonly token: string;
  /** Move cơ bản, ví dụ "R". */
  readonly base: BaseMove;
  /** Hậu tố: "", "'" hoặc "2". */
  readonly suffix: MoveSuffix;
  /** 1 = thuận, -1 = ngược, 2 = nửa vòng. */
  readonly amount: 1 | -1 | 2;
}

/** Mô tả hình học của một sticker (facelet) trên khối đã giải. */
export interface FaceletGeometry {
  /** Chỉ số 0..53 trong mảng 54 sticker. */
  readonly index: number;
  /** Mặt chứa sticker. */
  readonly face: Face;
  /** Hàng 0..2 khi nhìn trực diện mặt đó (0 = trên cùng của lưới net). */
  readonly row: number;
  /** Cột 0..2 khi nhìn trực diện mặt đó (0 = trái của lưới net). */
  readonly col: number;
  /** Toạ độ tâm sticker trong không gian 3D: x/y/z ∈ {-1, 0, 1}. */
  readonly position: Vec3;
  /** Vector pháp tuyến hướng ra ngoài của mặt. */
  readonly normal: Vec3;
}

/** Quy ước một move cơ bản dùng cho cả engine và Three.js worker. */
export interface AxisMoveSpec {
  readonly base: BaseMove;
  /** Trục quay (right-handed). */
  readonly axis: Axis;
  /** Trục dùng để chọn lớp cubie (thường trùng axis). */
  readonly layerAxis: Axis;
  /** Toạ độ nhỏ nhất (bao gồm) của lớp bị xoay theo layerAxis. */
  readonly min: number;
  /** Toạ độ lớn nhất (bao gồm) của lớp bị xoay theo layerAxis. */
  readonly max: number;
  /** Góc quay 1 bước theo quy ước right-handed quanh trục dương. */
  readonly angleRad: number;
  /** Mô tả tiếng Việt ngắn. */
  readonly description: string;
}

/** Bảng quy ước trục đầy đủ, nguồn sự thật duy nhất cho engine + 3D. */
export interface AxisConvention {
  readonly coordinateSystem: 'right-handed';
  readonly axes: {
    readonly x: { readonly direction: 'right'; readonly face: 'R' };
    readonly y: { readonly direction: 'up'; readonly face: 'U' };
    readonly z: { readonly direction: 'toward-viewer'; readonly face: 'F' };
  };
  readonly faces: Readonly<
    Record<
      Face,
      {
        readonly normal: Vec3;
        readonly center: Vec3;
      }
    >
  >;
  readonly moves: Readonly<Record<BaseMove, AxisMoveSpec>>;
  /** Các quan hệ hữu ích để test/3D worker đối chiếu. */
  readonly identities: Readonly<Record<string, string>>;
}

/* -------------------------------------------------------------------------- */
/*                           Lesson / algorithm model                          */
/* -------------------------------------------------------------------------- */

export type Stage = 'basic' | 'intermediate' | 'advanced';

export type AlgorithmCategory =
  | 'demo'
  | 'trigger'
  | 'cross'
  | 'first-layer'
  | 'second-layer'
  | 'f2l'
  | 'oll-cross'
  | 'oll-corners'
  | 'oll'
  | 'pll-corners'
  | 'pll-edges'
  | 'pll'
  | 'drill';

/**
 * Điều kiện kiểm chứng sau khi chạy setupMoves + algorithm.
 * Được khai báo dạng dữ liệu (không phải function) để curriculum có thể
 * serialize gửi qua API nếu cần.
 */
export type AlgorithmCheck =
  | { readonly kind: 'solved' }
  | { readonly kind: 'whiteCross' }
  | { readonly kind: 'firstLayer' }
  | { readonly kind: 'firstTwoLayers' }
  | { readonly kind: 'yellowCross' }
  | { readonly kind: 'yellowFace' }
  | { readonly kind: 'preservesFirstTwoLayers' }
  | { readonly kind: 'preservesOll' }
  | { readonly kind: 'notSolved' }
  | { readonly kind: 'order'; readonly value: number };

export interface Algorithm {
  /** ID ổn định, dùng trong DB drill_results.algorithm_id. */
  readonly id: string;
  /** Tên tiếng Việt thân thiện. */
  readonly name: string;
  /** Tên tiếng Anh/chuẩn cubing (nếu có). */
  readonly englishName?: string;
  readonly category: AlgorithmCategory;
  /** Chuỗi move chuẩn, ví dụ "R U R' U'". */
  readonly notation: string;
  /** Chuỗi đưa khối từ solved về đúng thế của bài toán (có thể rỗng). */
  readonly setupMoves: string;
  /** Điều kiện phải đúng sau khi chạy setupMoves + notation. */
  readonly expectedCheck: AlgorithmCheck;
  /** Bậc của thuật toán (nếu biết): lặp order lần thì trở về ban đầu. */
  readonly order?: number;
  /** Gợi ý ngón tay ngắn gọn. */
  readonly fingerTrick?: string;
  /** Mô tả mục đích của thuật toán. */
  readonly description: string;
  /** Các bài học có dùng thuật toán này. */
  readonly lessonIds: readonly string[];
  readonly difficulty: 1 | 2 | 3;
  readonly tags?: readonly string[];
}

export interface LessonStep {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  /** ID thuật toán để hiển thị demo 3D/chips. */
  readonly algorithmId?: string;
  /** Chuỗi move ngắn nếu bước chỉ cần minh hoạ nhanh. */
  readonly moves?: string;
  readonly tip?: string;
}

export interface QuizQuestion {
  readonly id: string;
  readonly question: string;
  readonly options: readonly string[];
  /** Chỉ số đáp án đúng trong options. */
  readonly correctIndex: number;
  readonly explanation: string;
}

export interface Lesson {
  readonly id: string;
  readonly stage: Stage;
  /** Thứ tự 1..16 trong toàn giáo trình. */
  readonly order: number;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly objectives: readonly string[];
  readonly steps: readonly LessonStep[];
  readonly tips: readonly string[];
  readonly quiz: readonly QuizQuestion[];
  readonly algorithmIds: readonly string[];
  readonly estimatedMinutes: number;
}

export interface GlossaryTerm {
  readonly term: string;
  readonly english?: string;
  readonly aliases?: readonly string[];
  readonly short: string;
  readonly definition: string;
  readonly example?: string;
}

/* -------------------------------------------------------------------------- */
/*                                  Profile                                    */
/* -------------------------------------------------------------------------- */

export interface Profile {
  readonly id: string;
  readonly displayName: string;
  readonly avatarEmoji: string;
  readonly createdAt?: number;
  readonly updatedAt?: number;
}

/* -------------------------------------------------------------------------- */
/*                                   Timer                                     */
/* -------------------------------------------------------------------------- */

export type Penalty = 'NONE' | 'PLUS2' | 'DNF';

export interface Attempt {
  readonly id: number;
  readonly profileId: string;
  readonly scramble: string;
  readonly timeMs: number;
  readonly penalty: Penalty;
  /** timeMs + 2000 nếu PLUS2; null nếu DNF. */
  readonly effectiveMs: number | null;
  readonly note: string;
  readonly createdAt: number;
  /** ID phía client (idempotency key) để không lưu trùng một lượt. */
  readonly clientId?: string | null;
}

export interface CreateAttemptInput {
  readonly scramble: string;
  readonly timeMs: number;
  readonly penalty?: Penalty;
  readonly note?: string;
  /** ID phía client (idempotency key), ví dụ crypto.randomUUID(). */
  readonly clientId?: string;
}

export interface UpdateAttemptInput {
  readonly penalty: Penalty;
}

/* -------------------------------------------------------------------------- */
/*                                   Drill                                     */
/* -------------------------------------------------------------------------- */

export interface DrillResult {
  readonly id: number;
  readonly profileId: string;
  readonly algorithmId: string;
  readonly targetReps: number;
  readonly completedReps: number;
  readonly totalTimeMs: number;
  readonly bestRepMs: number;
  readonly avgRepMs: number;
  readonly starsEarned: number;
  readonly createdAt: number;
}

export interface CreateDrillResultInput {
  readonly algorithmId: string;
  readonly targetReps: number;
  readonly completedReps: number;
  readonly totalTimeMs: number;
  readonly bestRepMs: number;
  readonly avgRepMs: number;
}

/* -------------------------------------------------------------------------- */
/*                              Lesson progress                                */
/* -------------------------------------------------------------------------- */

export type LessonStatus = 'not_started' | 'in_progress' | 'completed';

export interface LessonProgress {
  readonly profileId: string;
  readonly lessonId: string;
  readonly status: LessonStatus;
  readonly stars: number;
  readonly bestQuizScore: number;
  readonly lastStepIndex: number;
  readonly completedAt: number | null;
  readonly updatedAt: number;
}

export interface UpdateLessonProgressInput {
  readonly status?: LessonStatus;
  readonly stars?: number;
  readonly quizScore?: number;
  readonly lastStepIndex?: number;
}

/* -------------------------------------------------------------------------- */
/*                               App settings                                  */
/* -------------------------------------------------------------------------- */

export type AnimationSpeed = 0.5 | 1 | 1.5 | 2;

export type LearnPlacement = 'inside' | 'outside';

export type LearnButtonKey =
  | 'prev'
  | 'next'
  | 'play'
  | 'reset'
  | 'random'
  | 'faceLabels'
  | 'speed'
  | 'glossary';

export type LearnVisibleButtons = { readonly [K in LearnButtonKey]: boolean };

export interface LearnUiPrefs {
  readonly panelPlacement: LearnPlacement;
  readonly notationPlacement: LearnPlacement;
  readonly leftCollapsed: boolean;
  readonly visibleButtons: LearnVisibleButtons;
}

export const LEARN_BUTTON_KEYS: readonly LearnButtonKey[] = [
  'prev',
  'next',
  'play',
  'reset',
  'random',
  'faceLabels',
  'speed',
  'glossary',
];

export const DEFAULT_LEARN_UI_PREFS: LearnUiPrefs = {
  panelPlacement: 'inside',
  notationPlacement: 'inside',
  leftCollapsed: false,
  visibleButtons: {
    prev: true,
    next: true,
    play: true,
    reset: true,
    random: true,
    faceLabels: true,
    speed: true,
    glossary: true,
  },
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Kiểm tra schema cho `learn_ui_prefs` trước khi ghi vào SQLite.
 * Chặn ẩn đồng thời cả nút Lùi và nút Tiến (anti-lockout).
 */
export function validateLearnUiPrefs(value: unknown): string | null {
  if (!isPlainRecord(value)) {
    return 'learn_ui_prefs phải là object.';
  }
  if (value.panelPlacement !== 'inside' && value.panelPlacement !== 'outside') {
    return 'panelPlacement phải là "inside" hoặc "outside".';
  }
  if (value.notationPlacement !== 'inside' && value.notationPlacement !== 'outside') {
    return 'notationPlacement phải là "inside" hoặc "outside".';
  }
  if (typeof value.leftCollapsed !== 'boolean') {
    return 'leftCollapsed phải là true/false.';
  }
  if (!isPlainRecord(value.visibleButtons)) {
    return 'visibleButtons phải là object.';
  }
  for (const key of LEARN_BUTTON_KEYS) {
    if (typeof value.visibleButtons[key] !== 'boolean') {
      return `visibleButtons.${key} phải là true/false.`;
    }
  }
  if (value.visibleButtons.prev === false && value.visibleButtons.next === false) {
    return 'Không thể ẩn cùng lúc cả nút Lùi và nút Tiến.';
  }
  return null;
}

/** Chuẩn hoá `learn_ui_prefs` an toàn, giữ mặc định và bảo đảm không khoá cả Lùi lẫn Tiến. */
export function normalizeLearnUiPrefs(value: unknown): LearnUiPrefs {
  if (!isPlainRecord(value)) return DEFAULT_LEARN_UI_PREFS;

  const panelPlacement: LearnPlacement =
    value.panelPlacement === 'outside' ? 'outside' : 'inside';
  const notationPlacement: LearnPlacement =
    value.notationPlacement === 'outside' ? 'outside' : 'inside';
  const leftCollapsed =
    typeof value.leftCollapsed === 'boolean'
      ? value.leftCollapsed
      : DEFAULT_LEARN_UI_PREFS.leftCollapsed;

  const rawButtons = isPlainRecord(value.visibleButtons) ? value.visibleButtons : {};
  const visibleButtons: Record<LearnButtonKey, boolean> = {
    ...DEFAULT_LEARN_UI_PREFS.visibleButtons,
  };
  for (const key of LEARN_BUTTON_KEYS) {
    if (typeof rawButtons[key] === 'boolean') {
      visibleButtons[key] = rawButtons[key];
    }
  }
  if (!visibleButtons.prev && !visibleButtons.next) {
    visibleButtons.next = true;
  }

  return {
    panelPlacement,
    notationPlacement,
    leftCollapsed,
    visibleButtons,
  };
}

export interface AppStateValues {
  readonly reduced_motion: boolean;
  readonly animation_speed: AnimationSpeed;
  readonly show_face_labels: boolean;
  readonly timer_hold_mode: 'hold' | 'tap';
  readonly sound_enabled: boolean;
  readonly last_lesson_id: string;
  readonly learn_ui_prefs: LearnUiPrefs;
}

export type AppStateKey = keyof AppStateValues;

export type AppStateValue = AppStateValues[AppStateKey];

export interface AppStateResponse {
  readonly values: AppStateValues;
}

/* -------------------------------------------------------------------------- */
/*                                   Stats                                     */
/* -------------------------------------------------------------------------- */

/** Một lượt giải đầu vào cho các hàm thống kê (thời gian gốc, chưa +2). */
export interface SolveRecord {
  readonly timeMs: number;
  readonly penalty?: Penalty;
}

/** Một lượt giải đã chuẩn hoá. */
export interface NormalizedSolve {
  readonly timeMs: number;
  readonly penalty: Penalty;
  readonly effectiveMs: number | null;
  readonly isDnf: boolean;
}

export interface StatsSummary {
  readonly totalSolves: number;
  readonly validSolves: number;
  readonly bestMs: number | null;
  readonly meanMs: number | null;
  readonly currentAo5Ms: number | null;
  /** True khi cửa sổ Ao5 hiện tại có >= 2 DNF (phân biệt với "chưa đủ lượt"). */
  readonly currentAo5IsDnf?: boolean;
  readonly bestAo5Ms: number | null;
  readonly currentAo12Ms: number | null;
  /** True khi cửa sổ Ao12 hiện tại có >= 2 DNF (phân biệt với "chưa đủ lượt"). */
  readonly currentAo12IsDnf?: boolean;
  readonly bestAo12Ms: number | null;
}

export interface TrendPoint {
  readonly id: number;
  readonly effectiveMs: number | null;
  readonly createdAt: number;
}

export interface DrillSummaryItem {
  readonly algorithmId: string;
  readonly runs: number;
  readonly bestRepMs: number;
  readonly avgRepMs: number;
}

export interface StatsResponse extends StatsSummary {
  readonly totalStars: number;
  readonly maxStars: number;
  readonly lessonsCompleted: number;
  readonly totalLessons: number;
  readonly totalDrillReps: number;
  readonly recentTrend: readonly TrendPoint[];
  readonly drillSummary: readonly DrillSummaryItem[];
}

/* -------------------------------------------------------------------------- */
/*                                API envelope                                 */
/* -------------------------------------------------------------------------- */

export interface ApiErrorBody {
  readonly error: string;
  readonly code: string;
}

export interface ApiHealthResponse {
  readonly ok: boolean;
  readonly db: 'connected' | 'unavailable';
  readonly schemaVersion: number;
  readonly serverTime: number;
}

export interface AttemptsResponse {
  readonly items: readonly Attempt[];
  readonly total: number;
}

export interface DrillsResponse {
  readonly items: readonly DrillResult[];
}

export interface ProgressResponse {
  readonly lessons: readonly LessonProgress[];
  readonly totalStars: number;
  readonly maxStars: number;
}

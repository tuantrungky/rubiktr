/**
 * shared/curriculum.ts
 *
 * Giáo trình 16 bài (7 Cơ bản + 5 Trung cấp + 4 Nâng cao) và thư viện thuật toán
 * dùng cho Demo 3D, Drill và kiểm chứng tự động.
 *
 * Mỗi thuật toán khai báo `setupMoves` + `notation` + `expectedCheck`. Quy ước:
 *  - Với thuật toán giải một thế cụ thể, `setupMoves` là nghịch đảo của `notation`
 *    (đưa khối từ solved về đúng thế bài toán), sau đó chạy `notation`.
 *  - Không gán `solved` cho thuật toán chỉ định hướng/hoán vị tầng cuối; dùng
 *    `yellowFace`, `preservesOll` hoặc `preservesFirstTwoLayers` đúng bản chất.
 *  - Mọi entry đều phải pass `runAlgorithmCheck` trong unit test.
 */

import type {
  Algorithm,
  AlgorithmCheck,
  Lesson,
  LessonStep,
  Stage,
} from './types.js';
import { invertAlgorithm, parseMoves } from './notation.js';

/** setupMoves = nghịch đảo chính xác của notation (thế bài toán chuẩn). */
function inverseSetup(notation: string): string {
  return invertAlgorithm(notation);
}

const check = {
  solved: { kind: 'solved' } as const,
  whiteCross: { kind: 'whiteCross' } as const,
  firstLayer: { kind: 'firstLayer' } as const,
  firstTwoLayers: { kind: 'firstTwoLayers' } as const,
  yellowCross: { kind: 'yellowCross' } as const,
  yellowFace: { kind: 'yellowFace' } as const,
  preservesFirstTwoLayers: { kind: 'preservesFirstTwoLayers' } as const,
  preservesOll: { kind: 'preservesOll' } as const,
  notSolved: { kind: 'notSolved' } as const,
  order: (value: number): AlgorithmCheck => ({ kind: 'order', value }),
} satisfies Record<string, AlgorithmCheck | ((value: number) => AlgorithmCheck)>;

/* -------------------------------------------------------------------------- */
/*                              Thư viện thuật toán                            */
/* -------------------------------------------------------------------------- */

export const ALGORITHMS: readonly Algorithm[] = [
  {
    id: 'algo-notation-demo',
    name: 'Chuỗi minh hoạ ký hiệu',
    englishName: 'Notation demo',
    category: 'demo',
    notation: "R R' U U' F F' L L' D D' B B' R2",
    setupMoves: '',
    expectedCheck: check.order(2),
    order: 2,
    fingerTrick: 'Xoay chậm từng mặt, nhìn kỹ chiều mũi tên trước khi xoay.',
    description:
      'Minh hoạ từng mặt và cặp bước thuận–ngược triệt tiêu nhau; kết thúc bằng R2 để thấy xoay 180°.',
    lessonIds: ['basic-1-notation'],
    difficulty: 1,
    tags: ['notation', 'demo'],
  },
  {
    id: 'algo-right-hand',
    name: 'Tay phải (Right Trigger)',
    englishName: 'Right trigger',
    category: 'trigger',
    notation: "R U R' U'",
    setupMoves: '',
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Ngón trỏ phải đẩy U, cổ tay phải xoay R, rồi đẩy U\' và R\'.',
    description:
      'Cụm 4 bước quan trọng nhất của Rubik. Lặp 6 lần sẽ đưa khối về trạng thái ban đầu.',
    lessonIds: ['basic-3-first-corners', 'inter-1-finger-tricks', 'inter-3-lookahead', 'inter-5-common-mistakes'],
    difficulty: 1,
    tags: ['trigger', 'finger-trick'],
  },
  {
    id: 'algo-left-hand',
    name: 'Tay trái (Left Trigger)',
    englishName: 'Left trigger',
    category: 'trigger',
    notation: "L' U' L U",
    setupMoves: '',
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Ngón trỏ trái đẩy U\', cổ tay trái xoay L\'.',
    description:
      'Bản đối xứng của Tay phải, giúp giải bên trái mà không cần xoay cả khối. Cũng có bậc 6.',
    lessonIds: ['basic-3-first-corners', 'inter-1-finger-tricks', 'inter-4-efficiency'],
    difficulty: 1,
    tags: ['trigger', 'finger-trick'],
  },
  {
    id: 'algo-cross-flip',
    name: 'Lật cạnh trắng xuống chữ thập',
    englishName: 'Cross edge flip',
    category: 'cross',
    notation: "F' U L' U'",
    setupMoves: inverseSetup("F' U L' U'"),
    expectedCheck: check.whiteCross,
    order: 10,
    fingerTrick: 'Xoay F\' bằng ngón trỏ phải, giữ khối chắc để không lệch tâm.',
    description:
      'Ví dụ ghép một cạnh trắng bị lật từ tầng trên xuống đúng chữ thập trắng ở mặt D.',
    lessonIds: ['basic-2-white-cross', 'adv-2-cross-bottom'],
    difficulty: 2,
    tags: ['cross', 'white'],
  },
  {
    id: 'algo-cross-land',
    name: 'Hạ cánh chữ thập bằng bước 180°',
    englishName: 'Cross landing',
    category: 'cross',
    notation: 'F2 R2 B2 L2',
    setupMoves: inverseSetup('F2 R2 B2 L2'),
    expectedCheck: check.whiteCross,
    order: 6,
    fingerTrick: 'Dùng hai ngón đẩy liên tiếp cho mỗi bước 180°, giữ nhịp đều.',
    description:
      'Minh hoạ đưa các cạnh trắng xuống mặt D bằng các bước 180°; lặp 6 lần trở về ban đầu.',
    lessonIds: ['basic-2-white-cross', 'adv-2-cross-bottom'],
    difficulty: 2,
    tags: ['cross', 'white', '180'],
  },
  {
    id: 'algo-second-layer-right',
    name: 'Rẽ phải tầng 2',
    englishName: 'Second layer right insert',
    category: 'second-layer',
    notation: "U R U' R' U' F' U F",
    setupMoves: inverseSetup("U R U' R' U' F' U F"),
    expectedCheck: check.firstTwoLayers,
    order: 15,
    fingerTrick: 'Căn chữ T ngược, đẩy U rồi thực hiện cặp R–F liền mạch.',
    description:
      'Đưa cạnh tầng 2 từ tầng trên vào khe bên phải khi màu cạnh khớp tâm phải.',
    lessonIds: ['basic-4-second-edges'],
    difficulty: 2,
    tags: ['second-layer', 'edge'],
  },
  {
    id: 'algo-second-layer-left',
    name: 'Rẽ trái tầng 2',
    englishName: 'Second layer left insert',
    category: 'second-layer',
    notation: "U' L' U L U F U' F'",
    setupMoves: inverseSetup("U' L' U L U F U' F'"),
    expectedCheck: check.firstTwoLayers,
    order: 15,
    fingerTrick: 'Dùng tay trái cho L\', tay phải cho F để tránh regrip.',
    description:
      'Đưa cạnh tầng 2 vào khe bên trái khi màu cạnh khớp tâm trái.',
    lessonIds: ['basic-4-second-edges'],
    difficulty: 2,
    tags: ['second-layer', 'edge'],
  },
  {
    id: 'algo-yellow-cross',
    name: 'Tạo chữ thập vàng',
    englishName: 'Yellow cross (line)',
    category: 'oll-cross',
    notation: "F R U R' U' F'",
    setupMoves: inverseSetup("F R U R' U' F'"),
    expectedCheck: check.yellowCross,
    order: 6,
    fingerTrick: 'F bằng ngón trỏ phải, kết thúc F\' bằng ngón cái phải.',
    description:
      'Công thức cho thế "thanh ngang" để tạo chữ thập vàng ở mặt U, giữ nguyên hai tầng dưới.',
    lessonIds: ['basic-5-yellow-cross', 'adv-3-oll-2look'],
    difficulty: 2,
    tags: ['oll', 'cross'],
  },
  {
    id: 'algo-oll-cross-l',
    name: 'Chữ thập vàng — thế chữ L',
    englishName: 'OLL cross L case',
    category: 'oll-cross',
    notation: "f R U R' U' f'",
    setupMoves: inverseSetup("f R U R' U' f'"),
    expectedCheck: check.yellowCross,
    order: 6,
    fingerTrick: 'Xoay rộng f bằng cả hai lớp, đặt chữ L ở góc 9 giờ.',
    description:
      'Biến thế chữ L (góc 9 giờ) thành chữ thập vàng. Dùng xoay rộng f thay vì F + S.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 2,
    tags: ['oll', 'cross', 'wide'],
  },
  {
    id: 'algo-oll-cross-dot',
    name: 'Chữ thập vàng — thế chấm',
    englishName: 'OLL cross dot case',
    category: 'oll-cross',
    notation: "F R U R' U' F' f R U R' U' f'",
    setupMoves: inverseSetup("F R U R' U' F' f R U R' U' f'"),
    expectedCheck: check.yellowCross,
    order: 6,
    fingerTrick: 'Chạy liền hai nửa: thanh ngang trước, chữ L sau, không dừng tay.',
    description:
      'Thế chấm tròn được giải bằng cách ghép hai công thức chữ thập: đường thẳng rồi chữ L.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 'cross', 'dot'],
  },
  {
    id: 'algo-sune',
    name: 'Con cá (Sune)',
    englishName: 'Sune',
    category: 'oll-corners',
    notation: "R U R' U R U2 R'",
    setupMoves: inverseSetup("R U R' U R U2 R'"),
    expectedCheck: check.yellowFace,
    order: 6,
    fingerTrick: 'U2 bằng hai ngón trỏ–giữa, giữ nhịp R–U đều.',
    description:
      'Công thức định hướng 3 góc vàng, cũng dùng để xếp cạnh vàng trong phương pháp cơ bản.',
    lessonIds: ['basic-6-yellow-align', 'adv-3-oll-2look'],
    difficulty: 2,
    tags: ['oll', 'sune'],
  },
  {
    id: 'algo-antisune',
    name: 'Con cá ngược (Antisune)',
    englishName: 'Antisune',
    category: 'oll-corners',
    notation: "R U2 R' U' R U' R'",
    setupMoves: inverseSetup("R U2 R' U' R U' R'"),
    expectedCheck: check.yellowFace,
    order: 6,
    fingerTrick: 'Bắt đầu bằng U2, sau đó R\' U\' R U\' R\'.',
    description: 'Bản ngược chiều của Sune cho thế góc đối xứng.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 2,
    tags: ['oll', 'antisune'],
  },
  {
    id: 'algo-oll-h',
    name: 'OLL thế H',
    englishName: 'OLL H',
    category: 'oll-corners',
    notation: "R U2 R' U' R U R' U' R U' R'",
    setupMoves: inverseSetup("R U2 R' U' R U R' U' R U' R'"),
    expectedCheck: check.yellowFace,
    order: 3,
    fingerTrick: 'Chuỗi R–U lặp đều, chú ý U2 đầu tiên.',
    description: 'Định hướng cả bốn góc khi hai cặp góc đối xứng cùng thế.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 'h'],
  },
  {
    id: 'algo-oll-pi',
    name: 'OLL thế Pi',
    englishName: 'OLL Pi',
    category: 'oll-corners',
    notation: "R U2 R2 U' R2 U' R2 U2 R",
    setupMoves: inverseSetup("R U2 R2 U' R2 U' R2 U2 R"),
    expectedCheck: check.yellowFace,
    order: 6,
    fingerTrick: 'Dùng ngón trỏ đẩy R2, giữ khối không xoay cổ tay.',
    description: 'Định hướng bốn góc khi các ô vàng xếp thành hình chữ Pi.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 'pi'],
  },
  {
    id: 'algo-oll-u',
    name: 'OLL thế U',
    englishName: 'OLL U',
    category: 'oll-corners',
    notation: "R2 D R' U2 R D' R' U2 R'",
    setupMoves: inverseSetup("R2 D R' U2 R D' R' U2 R'"),
    expectedCheck: check.yellowFace,
    order: 3,
    fingerTrick: 'D và D\' bằng ngón áp út, giữ tay phải liên tục.',
    description: 'Định hướng bốn góc khi hai cặp ô vàng tạo hình chữ U.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 'u'],
  },
  {
    id: 'algo-oll-t',
    name: 'OLL thế T',
    englishName: 'OLL T',
    category: 'oll-corners',
    notation: "r U R' U' r' F R F'",
    setupMoves: inverseSetup("r U R' U' r' F R F'"),
    expectedCheck: check.yellowFace,
    order: 3,
    fingerTrick: 'Xoay rộng r rồi r\' bằng cổ tay phải, F bằng ngón trỏ.',
    description: 'Định hướng góc cho thế T với một hàng ô vàng ở giữa.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 't', 'wide'],
  },
  {
    id: 'algo-oll-l',
    name: 'OLL thế L',
    englishName: 'OLL L',
    category: 'oll-corners',
    notation: "F' r U R' U' r' F R",
    setupMoves: inverseSetup("F' r U R' U' r' F R"),
    expectedCheck: check.yellowFace,
    order: 3,
    fingerTrick: 'Bắt đầu F\' bằng ngón trỏ phải, kết thúc R bằng cổ tay.',
    description: 'Định hướng góc cho thế L, dùng một xoay rộng r ở giữa.',
    lessonIds: ['adv-3-oll-2look'],
    difficulty: 3,
    tags: ['oll', 'l', 'wide'],
  },
  {
    id: 'algo-niklas',
    name: 'Niklas — đổi vị trí góc',
    englishName: 'Niklas',
    category: 'pll-corners',
    notation: "U R U' L' U R' U' L",
    setupMoves: '',
    expectedCheck: check.preservesFirstTwoLayers,
    order: 3,
    fingerTrick: 'Giữ tay trái cho L\', tay phải cho R; không xoay cả khối.',
    description:
      'Hoán vị 3 góc tầng cuối trong phương pháp cơ bản, giữ nguyên hai tầng dưới. Không dùng thay cho 2-Look PLL.',
    lessonIds: ['basic-6-yellow-align'],
    difficulty: 3,
    tags: ['corner-perm', 'beginner'],
  },
  {
    id: 'algo-final-corners',
    name: 'Xoay góc cuối R\' D\' R D',
    englishName: 'Corner twist',
    category: 'oll-corners',
    notation: "R' D' R D",
    setupMoves: '',
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Chỉ xoay R và D, tuyệt đối không xoay cả khối; U để đổi góc.',
    description:
      'Lặp R\' D\' R D để lật một góc vàng. Chỉ xoay mặt U để đưa góc kế tiếp vào, không xoay cả khối.',
    lessonIds: ['basic-7-final-solve', 'inter-5-common-mistakes'],
    difficulty: 2,
    tags: ['corner', 'beginner', 'final'],
  },
  {
    id: 'algo-f2l-pair-1',
    name: 'F2L — cặp cơ bản 1',
    englishName: 'F2L basic pair 1',
    category: 'f2l',
    notation: "R U' R'",
    setupMoves: inverseSetup("R U' R'"),
    expectedCheck: check.firstTwoLayers,
    order: 4,
    fingerTrick: 'R rồi U\' bằng ngón trỏ, kết thúc R\' bằng cổ tay.',
    description:
      'Một trong các thế ghép cặp F2L đơn giản: góc và cạnh đã ghép sẵn, chỉ cần đưa vào khe.',
    lessonIds: ['inter-2-f2l-intro'],
    difficulty: 2,
    tags: ['f2l', 'pair'],
  },
  {
    id: 'algo-f2l-pair-2',
    name: 'F2L — cặp cơ bản 2',
    englishName: 'F2L basic pair 2',
    category: 'f2l',
    notation: "R U R'",
    setupMoves: inverseSetup("R U R'"),
    expectedCheck: check.firstTwoLayers,
    order: 4,
    fingerTrick: 'Giữ nhịp R–U–R\' đều, mắt nhìn khe đích.',
    description: 'Thế ghép cặp F2L thứ hai, luyện cảm giác đưa cặp vào đúng khe.',
    lessonIds: ['inter-2-f2l-intro'],
    difficulty: 2,
    tags: ['f2l', 'pair'],
  },
  {
    id: 'algo-f2l-pair-3',
    name: 'F2L — cặp cơ bản 3',
    englishName: 'F2L basic pair 3',
    category: 'f2l',
    notation: "F' U' F",
    setupMoves: inverseSetup("F' U' F"),
    expectedCheck: check.firstTwoLayers,
    order: 4,
    fingerTrick: 'F\' bằng ngón trỏ phải, U\' bằng ngón trỏ trái.',
    description:
      'Thế ghép cặp F2L phía trước, dùng F thay vì R để tránh xoay cả khối.',
    lessonIds: ['inter-2-f2l-intro'],
    difficulty: 2,
    tags: ['f2l', 'pair'],
  },
  {
    id: 'algo-t-perm',
    name: 'T-Perm',
    englishName: 'T permutation',
    category: 'pll-corners',
    notation: "R U R' U' R' F R2 U' R' U' R U R' F'",
    setupMoves: inverseSetup("R U R' U' R' F R2 U' R' U' R U R' F'"),
    expectedCheck: check.preservesOll,
    order: 2,
    fingerTrick: 'Chạy như Tay phải rồi chèn F R2; kết thúc F\' bằng ngón cái.',
    description:
      'Đổi hai góc kề ở tầng cuối (bước xếp góc của 2-Look PLL), giữ nguyên OLL và hai tầng dưới.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'corner'],
  },
  {
    id: 'algo-y-perm',
    name: 'Y-Perm',
    englishName: 'Y permutation',
    category: 'pll-corners',
    notation: "F R U' R' U' R U R' F' R U R' U' R' F R F'",
    setupMoves: inverseSetup("F R U' R' U' R U R' F' R U R' U' R' F R F'"),
    expectedCheck: check.preservesOll,
    order: 2,
    fingerTrick: 'Bắt đầu bằng F, giữ nhịp R–U; kiên nhẫn luyện từng cụm.',
    description:
      'Đổi hai góc chéo ở tầng cuối, dùng khi không tìm thấy cặp đèn pha.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'corner'],
  },
  {
    id: 'algo-ua-perm',
    name: 'Ua-Perm',
    englishName: 'Ua permutation',
    category: 'pll-edges',
    notation: "R U' R U R U R U' R' U' R2",
    setupMoves: inverseSetup("R U' R U R U R U' R' U' R2"),
    expectedCheck: check.preservesOll,
    order: 3,
    fingerTrick: 'Chuỗi R–U dài, giữ tay phải không rời khối; R2 bằng ngón trỏ.',
    description:
      'Xoay ba cạnh tầng cuối ngược chiều kim đồng hồ, giữ nguyên bốn góc đã xếp.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'edge'],
  },
  {
    id: 'algo-ub-perm',
    name: 'Ub-Perm',
    englishName: 'Ub permutation',
    category: 'pll-edges',
    notation: "R2 U R U R' U' R' U' R' U R'",
    setupMoves: inverseSetup("R2 U R U R' U' R' U' R' U R'"),
    expectedCheck: check.preservesOll,
    order: 3,
    fingerTrick: 'Mở đầu R2 bằng ngón trỏ, sau đó giữ nhịp U–R đều.',
    description:
      'Xoay ba cạnh tầng cuối theo chiều kim đồng hồ, giữ nguyên bốn góc đã xếp.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'edge'],
  },
  {
    id: 'algo-h-perm',
    name: 'H-Perm',
    englishName: 'H permutation',
    category: 'pll-edges',
    notation: 'M2 U M2 U2 M2 U M2',
    setupMoves: inverseSetup('M2 U M2 U2 M2 U M2'),
    expectedCheck: check.preservesOll,
    order: 2,
    fingerTrick: 'M2 bằng ngón giữa phải; giữ khối chắc vì có xoay lát giữa.',
    description:
      'Hoán đổi hai cặp cạnh đối diện ở tầng cuối, giữ nguyên góc và hai tầng dưới.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'edge', 'slice'],
  },
  {
    id: 'algo-z-perm',
    name: 'Z-Perm',
    englishName: 'Z permutation',
    category: 'pll-edges',
    notation: "M2 U M2 U M' U2 M2 U2 M' U2",
    setupMoves: inverseSetup("M2 U M2 U M' U2 M2 U2 M' U2"),
    expectedCheck: check.preservesOll,
    order: 2,
    fingerTrick: 'Luyện riêng M\' và U2 trước khi ghép cả chuỗi.',
    description:
      'Hoán đổi hai cặp cạnh kề ở tầng cuối, giữ nguyên góc và hai tầng dưới.',
    lessonIds: ['adv-4-pll-2look'],
    difficulty: 3,
    tags: ['pll', 'edge', 'slice'],
  },
];

export const ALGORITHMS_BY_ID: ReadonlyMap<string, Algorithm> = new Map(
  ALGORITHMS.map((algorithm) => [algorithm.id, algorithm]),
);

export function getAlgorithmById(id: string): Algorithm | undefined {
  return ALGORITHMS_BY_ID.get(id);
}

/* -------------------------------------------------------------------------- */
/*                                 16 bài học                                  */
/* -------------------------------------------------------------------------- */

export const LESSONS: readonly Lesson[] = [
  {
    id: 'basic-1-notation',
    stage: 'basic',
    order: 1,
    title: 'Làm quen Rubik & Ký hiệu xoay',
    subtitle: 'Tâm, cạnh, góc và cách đọc công thức',
    description:
      'Bé làm quen với khối Rubik 3x3, phân biệt tâm–cạnh–góc, nhớ màu đối diện và đọc được các ký hiệu xoay cơ bản.',
    objectives: [
      'Phân biệt viên tâm (1 màu), viên cạnh (2 màu), viên góc (3 màu).',
      'Nhớ các cặp màu đối diện: Trắng–Vàng, Đỏ–Cam, Xanh lá–Xanh dương.',
      'Đọc đúng R, R\', R2 và biết chiều xoay khi nhìn thẳng vào mặt.',
    ],
    steps: [
      {
        id: 'basic-1-step-1',
        title: 'Ba loại viên của khối Rubik',
        body: 'Tâm là viên 1 màu ở giữa mặt và không đổi chỗ. Cạnh có 2 màu. Góc có 3 màu. Con hãy chỉ vào từng loại viên trên khối thật.',
        tip: 'Tâm vàng luôn đối diện tâm trắng — đây là la bàn của khối.',
      },
      {
        id: 'basic-1-step-2',
        title: 'Đọc ký hiệu xoay',
        body: 'Chữ cái là mặt cần xoay. Dấu \' là xoay ngược chiều kim đồng hồ khi nhìn thẳng vào mặt đó. Số 2 là xoay 180°.',
        moves: "R R' U U' F F' L L' D D' B B' R2",
        algorithmId: 'algo-notation-demo',
        tip: 'Mỗi cặp thuận–ngược như R rồi R\' sẽ trả khối về như cũ.',
      },
      {
        id: 'basic-1-step-3',
        title: 'Thử ngay',
        body: 'Xoay R rồi R\'. Khối trở lại như ban đầu. Làm tương tự với U, F, L, D, B để tay quen ký hiệu.',
        moves: "R R'",
      },
    ],
    tips: [
      'Nhìn thẳng vào mặt cần xoay để xác định chiều kim đồng hồ.',
      'Không cần học thuộc lòng; cứ xoay chậm và đọc to ký hiệu.',
      'Khi mới học, đặt khối trên bàn và xoay từng mặt một.',
    ],
    quiz: [
      {
        id: 'basic-1-quiz-1',
        question: 'Ký hiệu R\' nghĩa là gì?',
        options: [
          'Xoay mặt phải 90° ngược chiều kim đồng hồ',
          'Xoay mặt phải 180°',
          'Xoay mặt trái 90° thuận chiều kim đồng hồ',
          'Xoay cả khối sang phải',
        ],
        correctIndex: 0,
        explanation: 'R là mặt phải; dấu \' đảo chiều xoay, nên R\' là 90° ngược chiều kim đồng hồ.',
      },
      {
        id: 'basic-1-quiz-2',
        question: 'Viên nào có 3 màu?',
        options: ['Viên tâm', 'Viên cạnh', 'Viên góc', 'Viên lõi'],
        correctIndex: 2,
        explanation: 'Viên góc nằm ở góc khối và có 3 màu; viên cạnh có 2 màu, viên tâm có 1 màu.',
      },
    ],
    algorithmIds: ['algo-notation-demo'],
    estimatedMinutes: 10,
  },
  {
    id: 'basic-2-white-cross',
    stage: 'basic',
    order: 2,
    title: 'Tạo Chữ thập trắng',
    subtitle: 'Bông hoa cúc rồi hạ cánh xuống mặt trắng',
    description:
      'Bé tạo 4 cánh trắng quanh tâm vàng (Bông hoa cúc), sau đó xoay 180° để hạ xuống mặt trắng thành chữ thập đúng màu.',
    objectives: [
      'Tạo được Bông hoa cúc với 4 cạnh trắng quanh tâm vàng.',
      'Căn màu hông của từng cạnh khớp tâm bên cạnh trước khi hạ xuống.',
      'Hoàn thành chữ thập trắng ở mặt D với 4 màu hông đúng.',
    ],
    steps: [
      {
        id: 'basic-2-step-1',
        title: 'Bông hoa cúc',
        body: 'Đặt tâm vàng ở trên. Tìm 4 cạnh trắng và đưa chúng lên quanh tâm vàng sao cho mặt trắng hướng lên.',
        tip: 'Cứ để tâm vàng ở trên cho dễ nhìn; chưa cần quan tâm màu hông.',
      },
      {
        id: 'basic-2-step-2',
        title: 'Lật cạnh bị ngược',
        body: 'Nếu cạnh trắng nằm sai hướng, dùng một công thức ngắn để lật nó lên đúng.',
        algorithmId: 'algo-cross-flip',
        tip: 'Chậm mà chắc: xoay đúng chiều quan trọng hơn xoay nhanh.',
      },
      {
        id: 'basic-2-step-3',
        title: 'Hạ cánh',
        body: 'Với mỗi cánh trắng, xoay mặt U cho màu hông khớp tâm bên cạnh, rồi xoay 180° để cạnh xuống mặt D.',
        algorithmId: 'algo-cross-land',
        tip: 'Kiểm tra: 4 cạnh trắng trên mặt D phải tạo thành dấu cộng và 4 màu hông đúng tâm.',
      },
    ],
    tips: [
      'Bông hoa cúc giúp bé nhìn thấy 4 cạnh trắng rõ ràng trước khi hạ xuống.',
      'Luôn căn màu hông trước khi xoay 180°, nếu không chữ thập sẽ sai màu.',
      'Nếu một cạnh đã ở mặt D nhưng sai màu, đưa nó lên lại bằng một bước 180°.',
    ],
    quiz: [
      {
        id: 'basic-2-quiz-1',
        question: 'Bông hoa cúc là hình gì?',
        options: [
          '4 cạnh trắng quanh tâm vàng',
          '4 góc trắng quanh tâm vàng',
          '4 cạnh vàng quanh tâm trắng',
          'Cả mặt trắng đã giải',
        ],
        correctIndex: 0,
        explanation: 'Bông hoa cúc có 4 cạnh trắng hướng lên quanh tâm vàng, giống 4 cánh hoa.',
      },
      {
        id: 'basic-2-quiz-2',
        question: 'Trước khi hạ một cánh trắng xuống mặt D, bé cần làm gì?',
        options: [
          'Xoay cả khối cho đẹp',
          'Căn màu hông của cạnh khớp với tâm bên cạnh',
          'Xoay mặt D thật nhanh',
          'Tháo viên cạnh ra',
        ],
        correctIndex: 1,
        explanation: 'Căn màu hông khớp tâm giúp chữ thập trắng có đúng màu ở cả 4 cạnh.',
      },
    ],
    algorithmIds: ['algo-cross-flip', 'algo-cross-land'],
    estimatedMinutes: 15,
  },
  {
    id: 'basic-3-first-corners',
    stage: 'basic',
    order: 3,
    title: 'Hoàn thiện 4 góc tầng 1',
    subtitle: 'Chiêu tay phải đưa góc trắng về nhà',
    description:
      'Bé dùng Tay phải R U R\' U\' (và Tay trái L\' U\' L U) để đưa 4 góc trắng từ tầng trên xuống đúng ô ở tầng 1.',
    objectives: [
      'Nhận biết góc trắng cần đưa xuống và vị trí đích của nó.',
      'Thực hiện Tay phải 1, 3 hoặc 5 lần để góc vào đúng chỗ.',
      'Hoàn thành cả mặt trắng và hàng màu của 4 mặt hông.',
    ],
    steps: [
      {
        id: 'basic-3-step-1',
        title: 'Tìm góc trắng',
        body: 'Chọn một góc có màu trắng ở tầng trên. Xác định 2 màu còn lại để biết góc thuộc khe nào ở tầng 1.',
      },
      {
        id: 'basic-3-step-2',
        title: 'Chiêu tay phải',
        body: 'Đưa góc về phía trước–phải, rồi lặp R U R\' U\' cho đến khi góc xuống đúng và mặt trắng hướng xuống.',
        algorithmId: 'algo-right-hand',
        tip: 'Lặp 1, 3 hoặc 5 lần là góc sẽ vào; kiên nhẫn đếm to.',
      },
      {
        id: 'basic-3-step-3',
        title: 'Chiêu tay trái',
        body: 'Nếu góc nằm bên trái, dùng L\' U\' L U để đưa xuống mà không cần xoay cả khối.',
        algorithmId: 'algo-left-hand',
      },
    ],
    tips: [
      'Không xoay cả khối khi đang lặp Tay phải — chỉ xoay U để đổi góc.',
      'Nếu góc đã ở tầng 1 nhưng sai hướng, đưa nó lên bằng một lần Tay phải rồi làm lại.',
      'Mặt trắng là mặt D; khi góc đúng, sticker trắng phải hướng xuống dưới.',
    ],
    quiz: [
      {
        id: 'basic-3-quiz-1',
        question: 'Tay phải (Right Trigger) là chuỗi nào?',
        options: ["R U R' U'", "L' U' L U", "R' D' R D", "F R U R' U' F'"],
        correctIndex: 0,
        explanation: 'Tay phải là R U R\' U\', chuỗi 4 bước dùng để đưa góc trắng xuống tầng 1.',
      },
      {
        id: 'basic-3-quiz-2',
        question: 'Khi góc trắng đã đúng chỗ, sticker trắng hướng về đâu?',
        options: ['Lên trên', 'Xuống dưới (mặt D)', 'Sang phải', 'Ra phía trước'],
        correctIndex: 1,
        explanation: 'Tầng 1 là mặt D, nên sticker trắng của góc đúng phải hướng xuống dưới.',
      },
    ],
    algorithmIds: ['algo-right-hand', 'algo-left-hand'],
    estimatedMinutes: 15,
  },
  {
    id: 'basic-4-second-edges',
    stage: 'basic',
    order: 4,
    title: 'Giải 4 cạnh tầng 2',
    subtitle: 'Căn chữ T ngược rồi rẽ phải hoặc trái',
    description:
      'Bé tìm cạnh không chứa màu vàng ở tầng trên, căn thành chữ T ngược rồi dùng công thức rẽ phải hoặc rẽ trái để đưa cạnh vào tầng 2.',
    objectives: [
      'Tìm đúng cạnh tầng 2 (cạnh không có màu vàng).',
      'Căn màu cạnh khớp tâm để tạo chữ T ngược.',
      'Chọn công thức rẽ phải hoặc rẽ trái đúng hướng.',
    ],
    steps: [
      {
        id: 'basic-4-step-1',
        title: 'Tìm cạnh không vàng',
        body: 'Ở tầng trên, tìm viên cạnh không có màu vàng. Xoay U để màu hông của cạnh khớp với tâm cùng màu, tạo thành chữ T ngược.',
      },
      {
        id: 'basic-4-step-2',
        title: 'Rẽ phải',
        body: 'Nếu cạnh cần đi sang khe bên phải, chạy U R U\' R\' U\' F\' U F.',
        algorithmId: 'algo-second-layer-right',
        tip: 'Nhìn màu trên cùng của cạnh: nó cho biết cạnh sẽ đi sang phải hay trái.',
      },
      {
        id: 'basic-4-step-3',
        title: 'Rẽ trái',
        body: 'Nếu cạnh cần đi sang khe bên trái, chạy U\' L\' U L U F U\' F\'.',
        algorithmId: 'algo-second-layer-left',
      },
    ],
    tips: [
      'Nếu tầng 2 còn cạnh sai, dùng một công thức rẽ để đưa nó lên tầng trên rồi làm lại.',
      'Không cần xoay cả khối; Tay trái giúp bé xử lý bên trái gọn hơn.',
      'Sau mỗi cạnh, kiểm tra hàng giữa của 4 mặt hông đã đồng màu chưa.',
    ],
    quiz: [
      {
        id: 'basic-4-quiz-1',
        question: 'Cạnh tầng 2 cần tìm là cạnh như thế nào?',
        options: [
          'Có màu vàng',
          'Không có màu vàng',
          'Có màu trắng',
          'Chỉ có một màu',
        ],
        correctIndex: 1,
        explanation: 'Cạnh tầng 2 không chứa màu vàng vì màu vàng thuộc tầng cuối (mặt U).',
      },
      {
        id: 'basic-4-quiz-2',
        question: 'Chữ T ngược giúp bé xác định điều gì?',
        options: [
          'Cạnh đã vào đúng tầng 2',
          'Màu hông của cạnh đã khớp tâm',
          'Khối đã giải xong',
          'Cần xoay cả khối',
        ],
        correctIndex: 1,
        explanation: 'Chữ T ngược cho thấy màu hông của cạnh đã khớp với tâm bên cạnh, sẵn sàng rẽ vào tầng 2.',
      },
    ],
    algorithmIds: ['algo-second-layer-right', 'algo-second-layer-left'],
    estimatedMinutes: 20,
  },
  {
    id: 'basic-5-yellow-cross',
    stage: 'basic',
    order: 5,
    title: 'Tạo Chữ thập vàng mặt trên',
    subtitle: 'Chấm tròn → Chữ L → Thanh ngang → Chữ thập',
    description:
      'Bé nhận diện 3 hình ở mặt vàng và dùng công thức F R U R\' U\' F\' để lần lượt biến Chấm thành Chữ L, Chữ L thành Thanh ngang, Thanh ngang thành Chữ thập.',
    objectives: [
      'Nhận diện Chấm tròn, Chữ L và Thanh ngang ở mặt U.',
      'Đặt đúng hướng hình trước khi chạy công thức.',
      'Tạo được chữ thập vàng mà không phá hai tầng dưới.',
    ],
    steps: [
      {
        id: 'basic-5-step-1',
        title: 'Nhìn mặt vàng',
        body: 'Chỉ có 4 cạnh vàng có thể tạo chữ thập. Quan sát hình: Chấm (chưa có cạnh nào), Chữ L (2 cạnh kề), Thanh ngang (2 cạnh đối).',
      },
      {
        id: 'basic-5-step-2',
        title: 'Đặt hình đúng hướng',
        body: 'Chữ L đặt ở góc 9 giờ; Thanh ngang đặt nằm ngang. Nếu là Chấm, chạy công thức một lần sẽ thành Chữ L, rồi làm tiếp.',
        algorithmId: 'algo-yellow-cross',
        tip: 'Công thức này giữ nguyên hai tầng dưới, nên cứ yên tâm chạy.',
      },
      {
        id: 'basic-5-step-3',
        title: 'Kiểm tra chữ thập',
        body: 'Khi 4 cạnh vàng đều hướng lên, mặt U có hình dấu cộng vàng. Chưa cần các góc vàng đúng hướng.',
      },
    ],
    tips: [
      'Luôn đặt Chữ L ở góc 9 giờ trước khi chạy công thức.',
      'Nếu công thức làm mất chữ thập, kiểm tra lại hướng đặt hình.',
      'Chữ thập vàng chỉ nói về 4 cạnh, không nói về 4 góc.',
    ],
    quiz: [
      {
        id: 'basic-5-quiz-1',
        question: 'Công thức tạo chữ thập vàng là gì?',
        options: ["F R U R' U' F'", "R U R' U'", "R' D' R D", "M2 U M2 U2 M2 U M2"],
        correctIndex: 0,
        explanation: 'F R U R\' U\' F\' là công thức cơ bản để tạo chữ thập vàng.',
      },
      {
        id: 'basic-5-quiz-2',
        question: 'Chữ L nên đặt ở hướng nào?',
        options: ['Góc 12 giờ', 'Góc 9 giờ', 'Nằm ngang', 'Không cần đặt'],
        correctIndex: 1,
        explanation: 'Chữ L cần đặt ở góc 9 giờ để công thức biến nó thành thanh ngang.',
      },
    ],
    algorithmIds: ['algo-yellow-cross'],
    estimatedMinutes: 15,
  },
  {
    id: 'basic-6-yellow-align',
    stage: 'basic',
    order: 6,
    title: 'Xếp cạnh & vị trí góc vàng',
    subtitle: 'Sune xếp cạnh, Niklas đổi chỗ góc',
    description:
      'Bé dùng Sune để xếp 4 cạnh vàng khớp màu hông, sau đó dùng Niklas đưa 4 góc vàng về đúng "nhà" (chưa cần đúng hướng).',
    objectives: [
      'Dùng Sune xoay các cạnh vàng cho màu hông khớp tâm.',
      'Dùng Niklas đổi vị trí 3 góc tầng cuối.',
      'Giữ nguyên hai tầng dưới trong suốt bước này.',
    ],
    steps: [
      {
        id: 'basic-6-step-1',
        title: 'Xếp cạnh vàng',
        body: 'Tìm cạnh vàng có màu hông khớp tâm. Dùng Sune R U R\' U R U2 R\' để xoay các cạnh còn lại về đúng chỗ.',
        algorithmId: 'algo-sune',
        tip: 'Sune là công thức rất quan trọng, sẽ gặp lại ở 2-Look OLL.',
      },
      {
        id: 'basic-6-step-2',
        title: 'Đưa góc về đúng nhà',
        body: 'Tìm một góc đã đúng vị trí (3 màu khớp 3 mặt), đặt nó ở góc sau–phải rồi chạy Niklas U R U\' L\' U R\' U\' L.',
        algorithmId: 'algo-niklas',
        tip: 'Bước này chỉ cần đúng vị trí, chưa cần mặt vàng hướng lên.',
      },
      {
        id: 'basic-6-step-3',
        title: 'Kiểm tra',
        body: '4 góc đã nằm đúng khe và 4 cạnh vàng đã khớp màu hông. Chỉ còn việc lật các góc cho mặt vàng hướng lên.',
      },
    ],
    tips: [
      'Đừng lo nếu góc vàng chưa hướng lên — bài 7 sẽ lật chúng.',
      'Niklas không làm hỏng hai tầng dưới nếu bé giữ đúng hướng khối.',
      'Nếu không có góc nào đúng, chạy Niklas một lần rồi tìm lại.',
    ],
    quiz: [
      {
        id: 'basic-6-quiz-1',
        question: 'Công thức Sune là gì?',
        options: [
          "R U R' U R U2 R'",
          "R U2 R' U' R U' R'",
          "U R U' L' U R' U' L",
          "R' D' R D",
        ],
        correctIndex: 0,
        explanation: 'Sune là R U R\' U R U2 R\', dùng để xoay góc/cạnh vàng.',
      },
      {
        id: 'basic-6-quiz-2',
        question: 'Niklas dùng để làm gì trong bài này?',
        options: [
          'Lật mặt vàng lên',
          'Đổi vị trí các góc tầng cuối',
          'Tạo chữ thập trắng',
          'Giải tầng 2',
        ],
        correctIndex: 1,
        explanation: 'Niklas hoán vị 3 góc tầng cuối, giữ nguyên hai tầng dưới.',
      },
    ],
    algorithmIds: ['algo-sune', 'algo-niklas'],
    estimatedMinutes: 20,
  },
  {
    id: 'basic-7-final-solve',
    stage: 'basic',
    order: 7,
    title: 'Hoàn thiện khối Rubik!',
    subtitle: 'Lật góc cuối bằng R\' D\' R D',
    description:
      'Bé giữ mặt vàng ở trên, đưa từng góc sai hướng về vị trí trước–phải và lặp R\' D\' R D cho đến khi mặt vàng hướng lên. Chỉ xoay U để đổi góc, tuyệt đối không xoay cả khối.',
    objectives: [
      'Lật đúng hướng từng góc vàng bằng R\' D\' R D.',
      'Chỉ xoay U để đưa góc kế tiếp vào vị trí, không xoay cả khối.',
      'Hoàn thành khối Rubik và hiểu vì sao không được xoay cả khối.',
    ],
    steps: [
      {
        id: 'basic-7-step-1',
        title: 'Giữ vàng ở trên',
        body: 'Đặt khối với mặt vàng hướng lên. Chọn một góc chưa đúng hướng, đưa nó về vị trí trước–phải (UFR).',
      },
      {
        id: 'basic-7-step-2',
        title: 'Lật góc',
        body: 'Lặp R\' D\' R D cho đến khi sticker vàng của góc đó hướng lên trên. Có thể cần 2 hoặc 4 lần.',
        algorithmId: 'algo-final-corners',
        tip: 'Trong lúc lặp, hai tầng dưới có thể trông như bị phá — cứ bình tĩnh làm đủ chu kỳ.',
      },
      {
        id: 'basic-7-step-3',
        title: 'Đổi góc bằng U',
        body: 'Sau khi một góc đúng, CHỈ xoay mặt U để đưa góc sai kế tiếp vào vị trí trước–phải. Không xoay cả khối.',
        tip: 'Cảnh báo lớn: xoay cả khối ở bước này sẽ làm lệch các góc đã lật.',
      },
    ],
    tips: [
      'R\' D\' R D có bậc 6: lặp đủ 6 lần sẽ trở về trạng thái trước khi lật góc.',
      'Chỉ xoay U giữa các góc; không xoay R, L, F, B tùy tiện.',
      'Khi cả 4 góc vàng hướng lên, xoay U để 4 mặt hông đồng màu là xong.',
    ],
    quiz: [
      {
        id: 'basic-7-quiz-1',
        question: 'Sau khi lật xong một góc, bé được phép xoay mặt nào để đổi góc?',
        options: ['Mặt R', 'Mặt U', 'Cả khối', 'Mặt D'],
        correctIndex: 1,
        explanation: 'Chỉ xoay U để đưa góc kế tiếp vào vị trí; xoay cả khối sẽ làm lệch các góc đã lật.',
      },
      {
        id: 'basic-7-quiz-2',
        question: 'R\' D\' R D lặp bao nhiêu lần thì về trạng thái ban đầu?',
        options: ['2 lần', '4 lần', '6 lần', '8 lần'],
        correctIndex: 2,
        explanation: 'Chuỗi R\' D\' R D có bậc 6, nên lặp 6 lần sẽ trở về trạng thái trước đó.',
      },
    ],
    algorithmIds: ['algo-final-corners'],
    estimatedMinutes: 15,
  },
  {
    id: 'inter-1-finger-tricks',
    stage: 'intermediate',
    order: 8,
    title: 'Luyện ngón tay (Finger Tricks)',
    subtitle: 'Xoay bằng ngón, không xoay cả cổ tay',
    description:
      'Bé học cách dùng từng ngón tay đẩy từng mặt, luyện Tay phải và Tay trái đều nhịp để xoay nhanh mà không mỏi tay.',
    objectives: [
      'Biết ngón nào đẩy U, U\', R, R\', D, D\', F.',
      'Luyện R U R\' U\' đều nhịp ít nhất 20 lần liên tiếp.',
      'Giảm số lần phải đổi cách cầm khối (regrip).',
    ],
    steps: [
      {
        id: 'inter-1-step-1',
        title: 'Bản đồ ngón tay',
        body: 'Đẩy U bằng ngón trỏ phải, U\' bằng ngón trỏ trái. R/R\' bằng cổ tay phải. D/D\' bằng ngón áp út. F bằng ngón trỏ phải.',
      },
      {
        id: 'inter-1-step-2',
        title: 'Luyện Tay phải',
        body: 'Lặp R U R\' U\' chậm rồi tăng dần tốc độ, giữ cho 4 bước đều nhau.',
        algorithmId: 'algo-right-hand',
        tip: 'Dùng metronome hoặc đếm 1–2–3–4 để giữ nhịp.',
      },
      {
        id: 'inter-1-step-3',
        title: 'Luyện Tay trái',
        body: 'Lặp L\' U\' L U để tay trái cũng quen, tránh phải xoay cả khối khi gặp bên trái.',
        algorithmId: 'algo-left-hand',
      },
    ],
    tips: [
      'Tay thả lỏng, chỉ dùng đầu ngón tay đẩy — không bóp chặt khối.',
      'Luyện chậm đều trước, tốc độ sẽ tự đến.',
      'Nếu mỏi tay, nghỉ 30 giây rồi luyện tiếp.',
    ],
    quiz: [
      {
        id: 'inter-1-quiz-1',
        question: 'Ngón nào thường đẩy mặt U?',
        options: ['Ngón cái phải', 'Ngón trỏ phải', 'Ngón áp út trái', 'Cả bàn tay'],
        correctIndex: 1,
        explanation: 'Ngón trỏ phải đẩy U; ngón trỏ trái đẩy U\'.',
      },
      {
        id: 'inter-1-quiz-2',
        question: 'Mục tiêu chính của Finger Tricks là gì?',
        options: [
          'Xoay thật mạnh',
          'Giảm regrip và xoay đều, nhanh hơn',
          'Học thêm 57 công thức',
          'Xoay cả khối nhiều hơn',
        ],
        correctIndex: 1,
        explanation: 'Finger Tricks giúp giảm regrip và giữ nhịp xoay đều, từ đó nhanh và mượt hơn.',
      },
    ],
    algorithmIds: ['algo-right-hand', 'algo-left-hand'],
    estimatedMinutes: 15,
  },
  {
    id: 'inter-2-f2l-intro',
    stage: 'intermediate',
    order: 9,
    title: 'Nhập môn F2L trực giác',
    subtitle: 'Ghép cặp góc–cạnh trước khi đưa xuống',
    description:
      'Bé làm quen với ý tưởng ghép sẵn một cặp góc + cạnh rồi đưa cả cặp vào đúng khe, thay vì giải tầng 1 rồi tầng 2 riêng lẻ.',
    objectives: [
      'Hiểu F2L là ghép cặp góc–cạnh ngay trên tầng trên.',
      'Nhận biết 4 thế ghép cơ bản.',
      'Đưa được một cặp F2L vào đúng khe mà không phá Cross.',
    ],
    steps: [
      {
        id: 'inter-2-step-1',
        title: 'Cặp F2L là gì?',
        body: 'Một cặp F2L gồm một góc trắng và một cạnh không vàng. Hai viên này thuộc cùng một khe ở hai tầng đầu.',
      },
      {
        id: 'inter-2-step-2',
        title: 'Bốn thế ghép cơ bản',
        body: 'Khác màu ở mặt trên; cùng màu tách nhau; gắn sẵn sai cạnh; cất góc để ghép. Mỗi thế có cách xoay riêng nhưng đều bắt đầu bằng việc đưa cặp về gần khe đích.',
        algorithmId: 'algo-f2l-pair-1',
      },
      {
        id: 'inter-2-step-3',
        title: 'Thực hành 3 cặp mẫu',
        body: 'Luyện các cặp mẫu R U\' R\', R U R\', F\' U\' F để tay quen cảm giác ghép cặp.',
        algorithmId: 'algo-f2l-pair-2',
        tip: 'Đừng học thuộc từng thế; hãy quan sát cặp đang ở đâu và đưa nó về gần khe.',
      },
      {
        id: 'inter-2-step-4',
        title: 'Cặp phía trước',
        body: 'Khi cặp nằm phía trước, dùng F\' U\' F để đưa vào khe mà không cần xoay cả khối.',
        algorithmId: 'algo-f2l-pair-3',
      },
    ],
    tips: [
      'F2L trực giác cần quan sát, không cần thuộc 41 công thức.',
      'Giữ Cross ở mặt D và không phá nó khi ghép cặp.',
      'Nếu bí, cứ giải tầng 1 rồi tầng 2 theo cách cơ bản — vẫn tốt!',
    ],
    quiz: [
      {
        id: 'inter-2-quiz-1',
        question: 'Một cặp F2L gồm những viên nào?',
        options: [
          'Hai viên cạnh',
          'Một viên góc và một viên cạnh cùng khe',
          'Hai viên tâm',
          'Ba viên góc',
        ],
        correctIndex: 1,
        explanation: 'Cặp F2L gồm một góc và một cạnh thuộc cùng một khe ở hai tầng đầu.',
      },
      {
        id: 'inter-2-quiz-2',
        question: 'F2L giúp tiết kiệm thời gian nhờ đâu?',
        options: [
          'Ghép tầng 1 và tầng 2 cùng lúc theo cặp',
          'Xoay cả khối nhanh hơn',
          'Bỏ qua bước Cross',
          'Dùng 57 công thức OLL',
        ],
        correctIndex: 0,
        explanation: 'F2L ghép cặp góc–cạnh và đưa vào khe, giải hai tầng đầu cùng lúc thay vì làm riêng.',
      },
    ],
    algorithmIds: ['algo-f2l-pair-1', 'algo-f2l-pair-2', 'algo-f2l-pair-3'],
    estimatedMinutes: 20,
  },
  {
    id: 'inter-3-lookahead',
    stage: 'intermediate',
    order: 10,
    title: 'Lookahead — Mắt nhìn trước tay',
    subtitle: 'Không dừng tay để tìm cặp tiếp theo',
    description:
      'Bé tập nhìn trước cặp F2L tiếp theo trong lúc tay đang hoàn thành cặp hiện tại, giảm thời gian dừng giữa các bước.',
    objectives: [
      'Hiểu Lookahead là nhìn trước, không phải xoay nhanh hơn.',
      'Tập xoay chậm đều và không dừng tay.',
      'Tìm được cặp tiếp theo trước khi hoàn thành cặp hiện tại.',
    ],
    steps: [
      {
        id: 'inter-3-step-1',
        title: 'Chậm mà đều',
        body: 'Giảm tốc độ tay một chút để mắt có thời gian tìm cặp tiếp theo. Mục tiêu là không có khoảng dừng.',
      },
      {
        id: 'inter-3-step-2',
        title: 'Bài tập metronome',
        body: 'Lặp R U R\' U\' theo nhịp đều. Khi đã quen, thêm một cặp F2L và cố không dừng giữa các bước.',
        algorithmId: 'algo-right-hand',
        tip: 'Đếm nhịp thành tiếng giúp bé giữ đều hơn.',
      },
      {
        id: 'inter-3-step-3',
        title: 'Nhìn trước một bước',
        body: 'Trong lúc tay đang làm bước cuối của cặp hiện tại, mắt tìm góc/cạnh của cặp kế tiếp.',
      },
    ],
    tips: [
      'Lookahead tốt thường nhanh hơn xoay tay siêu nhanh nhưng hay dừng.',
      'Tập với 2 cặp F2L trước, rồi tăng dần lên 4 cặp.',
      'Nếu rối, quay lại xoay chậm và nhìn kỹ từng viên.',
    ],
    quiz: [
      {
        id: 'inter-3-quiz-1',
        question: 'Lookahead nghĩa là gì?',
        options: [
          'Xoay tay thật nhanh',
          'Nhìn tìm viên tiếp theo trong lúc tay đang xoay',
          'Nhắm mắt xoay',
          'Học thuộc mọi công thức',
        ],
        correctIndex: 1,
        explanation: 'Lookahead là dùng mắt dẫn trước, tìm cặp tiếp theo khi tay vẫn đang hoàn thành cặp hiện tại.',
      },
      {
        id: 'inter-3-quiz-2',
        question: 'Cách luyện Lookahead hiệu quả nhất là gì?',
        options: [
          'Xoay thật chậm và đều, không dừng',
          'Xoay thật nhanh rồi dừng',
          'Chỉ nhìn mặt trước',
          'Đổi khối liên tục',
        ],
        correctIndex: 0,
        explanation: 'Xoay chậm đều giúp mắt có thời gian quan sát và hình thành thói quen nhìn trước.',
      },
    ],
    algorithmIds: ['algo-right-hand'],
    estimatedMinutes: 15,
  },
  {
    id: 'inter-4-efficiency',
    stage: 'intermediate',
    order: 11,
    title: 'Xoay ít bước hơn (Efficiency)',
    subtitle: 'Dùng tay trái thay vì xoay cả khối',
    description:
      'Bé học cách giảm số bước thừa và số lần xoay cả khối bằng cách dùng tay trái, quan sát mặt sau và chọn hướng xoay hợp lý.',
    objectives: [
      'Nhận biết khi nào nên dùng Tay trái thay vì xoay cả khối y.',
      'Giảm các bước U/U\' thừa trước khi ghép cặp.',
      'Quan sát góc/cạnh ở mặt sau mà không cần xoay khối.',
    ],
    steps: [
      {
        id: 'inter-4-step-1',
        title: 'Đừng xoay khối quá nhiều',
        body: 'Mỗi lần xoay cả khối y mất thời gian và dễ mất dấu. Ưu tiên xoay U để đưa viên cần dùng ra trước mặt.',
      },
      {
        id: 'inter-4-step-2',
        title: 'Tay trái thay thế',
        body: 'Khi cặp nằm bên trái, dùng L\' U\' L U thay vì xoay khối rồi làm Tay phải.',
        algorithmId: 'algo-left-hand',
        tip: 'Tay trái không yếu hơn tay phải — chỉ cần luyện.',
      },
      {
        id: 'inter-4-step-3',
        title: 'Nhìn mặt sau',
        body: 'Nghiêng nhẹ khối hoặc dùng ngón tay cảm nhận để biết viên ở mặt sau, tránh xoay cả khối chỉ để nhìn.',
        algorithmId: 'algo-right-hand',
      },
    ],
    tips: [
      'Đếm số bước của một cặp F2L và thử tìm cách ngắn hơn 1–2 bước.',
      'Không cần tối ưu tuyệt đối; giảm dần là được.',
      'Tay trái linh hoạt giúp giảm regrip rất nhiều.',
    ],
    quiz: [
      {
        id: 'inter-4-quiz-1',
        question: 'Khi cặp F2L nằm bên trái, cách nào hiệu quả hơn?',
        options: [
          'Xoay cả khối y rồi làm Tay phải',
          'Dùng Tay trái L\' U\' L U',
          'Tháo viên ra',
          'Xoay mặt B liên tục',
        ],
        correctIndex: 1,
        explanation: 'Dùng Tay trái giúp tránh xoay cả khối và giữ mạch giải.',
      },
      {
        id: 'inter-4-quiz-2',
        question: 'Xoay cả khối quá nhiều gây ra điều gì?',
        options: [
          'Khối tự giải',
          'Mất thời gian và dễ mất dấu viên',
          'Tăng số sao',
          'Không ảnh hưởng gì',
        ],
        correctIndex: 1,
        explanation: 'Xoay cả khối tốn thời gian và làm bé khó theo dõi vị trí các viên.',
      },
    ],
    algorithmIds: ['algo-left-hand', 'algo-right-hand'],
    estimatedMinutes: 15,
  },
  {
    id: 'inter-5-common-mistakes',
    stage: 'intermediate',
    order: 12,
    title: '5 lỗi thường gặp & cách sửa',
    subtitle: 'Nhận biết và sửa lỗi nhanh',
    description:
      'Bé học 5 lỗi phổ biến khi giải Rubik: xoay cả khối ở bước cuối, dùng ngón sai, không nhìn đủ 4 cạnh Cross, đổi góc nhìn quá nhiều ở F2L và bỏ qua 15 giây Inspection.',
    objectives: [
      'Nhận ra lỗi xoay cả khối khi lật góc cuối.',
      'Biết cách dùng ngón phù hợp để tránh vấp khối.',
      'Lập kế hoạch Cross trong 15 giây Inspection.',
    ],
    steps: [
      {
        id: 'inter-5-step-1',
        title: 'Lỗi 1: xoay cả khối khi lật góc',
        body: 'Ở bước R\' D\' R D, chỉ được xoay U giữa các góc. Xoay cả khối sẽ làm lệch các góc đã lật.',
        algorithmId: 'algo-final-corners',
      },
      {
        id: 'inter-5-step-2',
        title: 'Lỗi 2: dùng ngón sai',
        body: 'Xoay U bằng cả cổ tay dễ vấp. Tập đẩy U bằng ngón trỏ, U\' bằng ngón trỏ trái.',
        algorithmId: 'algo-right-hand',
      },
      {
        id: 'inter-5-step-3',
        title: 'Lỗi 3–5: Cross, F2L và Inspection',
        body: 'Nhìn đủ 4 cạnh trắng trước khi làm Cross; hạn chế xoay khối ở F2L; dùng 15 giây Inspection để lên kế hoạch thay vì bắt đầu ngay.',
      },
    ],
    tips: [
      'Lỗi là chuyện bình thường; quan trọng là nhận ra và sửa từng lỗi một.',
      'Quay video tay mình giải để thấy lỗi rõ hơn.',
      'Inspection 15 giây là kỹ năng, không phải gian lận.',
    ],
    quiz: [
      {
        id: 'inter-5-quiz-1',
        question: 'Trong bước R\' D\' R D, được phép xoay mặt nào để đổi góc?',
        options: ['Mặt R', 'Mặt U', 'Cả khối', 'Mặt F'],
        correctIndex: 1,
        explanation: 'Chỉ xoay U để đưa góc kế tiếp vào; xoay cả khối sẽ làm hỏng các góc đã lật.',
      },
      {
        id: 'inter-5-quiz-2',
        question: '15 giây Inspection dùng để làm gì?',
        options: [
          'Nghỉ tay',
          'Quan sát và lên kế hoạch Cross',
          'Xoay thử thật nhanh',
          'Đếm số sao',
        ],
        correctIndex: 1,
        explanation: 'Inspection là thời gian quan sát để lên kế hoạch, đặc biệt là Cross.',
      },
    ],
    algorithmIds: ['algo-final-corners', 'algo-right-hand'],
    estimatedMinutes: 15,
  },
  {
    id: 'adv-1-cfop-overview',
    stage: 'advanced',
    order: 13,
    title: 'Tổng quan phương pháp CFOP',
    subtitle: 'Cross – F2L – OLL – PLL',
    description:
      'Bé hiểu bức tranh tổng thể của CFOP: Cross, F2L, OLL, PLL, so sánh với phương pháp cơ bản và biết mục tiêu thời gian cho từng bước.',
    objectives: [
      'Giải thích được 4 chữ cái C–F–O–P.',
      'So sánh CFOP với phương pháp giải từng tầng.',
      'Biết phân bổ thời gian mục tiêu cho mốc Sub-30.',
    ],
    steps: [
      {
        id: 'adv-1-step-1',
        title: 'Bốn bước của CFOP',
        body: 'C = Cross (chữ thập), F = F2L (hai tầng đầu), O = OLL (định hướng tầng cuối), P = PLL (hoán vị tầng cuối).',
        algorithmId: 'algo-right-hand',
      },
      {
        id: 'adv-1-step-2',
        title: 'So với phương pháp cơ bản',
        body: 'Phương pháp cơ bản giải từng tầng riêng lẻ; CFOP ghép cặp F2L và dùng công thức tầng cuối để giảm số bước.',
      },
      {
        id: 'adv-1-step-3',
        title: 'Mốc Sub-30',
        body: 'Ví dụ mục tiêu Sub-30: Cross 4 giây, F2L 16 giây, OLL 5 giây, PLL 5 giây. Bé không cần đạt ngay, chỉ cần biết mình đang ở đâu.',
        algorithmId: 'algo-sune',
        tip: 'Đừng học hết 57 OLL/21 PLL; bắt đầu với 2-Look OLL và 2-Look PLL.',
      },
    ],
    tips: [
      'CFOP không bắt buộc phải học thuộc tất cả ngay.',
      'Bé có thể dùng phương pháp cơ bản đến khi thoải mái rồi mới nâng cấp.',
      'Mục tiêu thời gian chỉ là kim chỉ nam, không phải áp lực.',
    ],
    quiz: [
      {
        id: 'adv-1-quiz-1',
        question: 'Chữ O trong CFOP là gì?',
        options: [
          'Orientation of the Last Layer (định hướng tầng cuối)',
          'Open the cube',
          'Only one layer',
          'Orange face',
        ],
        correctIndex: 0,
        explanation: 'O là OLL — Orientation of the Last Layer, bước làm cả mặt vàng cùng màu.',
      },
      {
        id: 'adv-1-quiz-2',
        question: 'Thứ tự đúng của CFOP là gì?',
        options: ['F2L → Cross → PLL → OLL', 'Cross → F2L → OLL → PLL', 'OLL → PLL → Cross → F2L', 'Cross → OLL → F2L → PLL'],
        correctIndex: 1,
        explanation: 'CFOP đi theo thứ tự Cross, F2L, OLL, PLL.',
      },
    ],
    algorithmIds: ['algo-right-hand', 'algo-sune'],
    estimatedMinutes: 15,
  },
  {
    id: 'adv-2-cross-bottom',
    stage: 'advanced',
    order: 14,
    title: 'Giải Cross ở mặt đáy (≤ 8 bước)',
    subtitle: 'Không cần Bông hoa cúc, tận dụng Inspection',
    description:
      'Bé học cách giải chữ thập trắng trực tiếp ở mặt D trong tối đa 8 bước, không cần làm Bông hoa cúc và không lật khối, tận dụng 15 giây Inspection.',
    objectives: [
      'Lập kế hoạch Cross trực tiếp ở mặt D trong Inspection.',
      'Giải Cross trong tối đa 8 bước cho các thế phổ biến.',
      'Giữ khối ở hướng chuẩn, không xoay cả khối.',
    ],
    steps: [
      {
        id: 'adv-2-step-1',
        title: 'Nhìn thẳng vào mặt D',
        body: 'Trong 15 giây Inspection, tìm 4 cạnh trắng và tưởng tượng đường đi của chúng xuống mặt D. Không cần đưa lên tâm vàng trước.',
      },
      {
        id: 'adv-2-step-2',
        title: 'Đưa từng cạnh xuống',
        body: 'Dùng các bước 90° hoặc 180° để đưa cạnh trắng xuống đúng khe, ưu tiên cạnh nào ít bước nhất.',
        algorithmId: 'algo-cross-flip',
        tip: 'Mỗi cạnh chỉ nên mất 1–3 bước; cả Cross lý tưởng dưới 8 bước.',
      },
      {
        id: 'adv-2-step-3',
        title: 'Kiểm tra màu hông',
        body: 'Sau khi hạ, kiểm tra 4 màu hông của chữ thập khớp tâm. Dùng bước 180° để chỉnh nếu cần.',
        algorithmId: 'algo-cross-land',
      },
    ],
    tips: [
      'Cross trực tiếp khó hơn Bông hoa cúc lúc đầu, nhưng nhanh hơn khi đã quen.',
      'Đừng cố tối ưu hoàn hảo; 8 bước là mục tiêu tốt cho người mới nâng cao.',
      'Tập nhắm mắt tưởng tượng đường đi trong Inspection.',
    ],
    quiz: [
      {
        id: 'adv-2-quiz-1',
        question: 'Mục tiêu số bước cho Cross nâng cao là bao nhiêu?',
        options: ['Tối đa 2 bước', 'Tối đa 8 bước', 'Tối đa 20 bước', 'Không giới hạn'],
        correctIndex: 1,
        explanation: 'Cross nâng cao hướng đến tối đa 8 bước, lý tưởng là 4–6 bước.',
      },
      {
        id: 'adv-2-quiz-2',
        question: 'Cross nâng cao giải trực tiếp ở mặt nào?',
        options: ['Mặt U', 'Mặt D', 'Mặt F', 'Mặt B'],
        correctIndex: 1,
        explanation: 'Cross trắng được giải trực tiếp ở mặt D, không cần làm Bông hoa cúc ở mặt U.',
      },
    ],
    algorithmIds: ['algo-cross-flip', 'algo-cross-land'],
    estimatedMinutes: 20,
  },
  {
    id: 'adv-3-oll-2look',
    stage: 'advanced',
    order: 15,
    title: '2-Look OLL & Nhận diện nhanh',
    subtitle: '10 công thức phủ mọi thế định hướng tầng cuối',
    description:
      'Bé học 2-Look OLL: bước 1 tạo chữ thập vàng bằng 3 công thức, bước 2 định hướng 7 thế góc bằng Sune, Antisune, H, Pi, U, T, L.',
    objectives: [
      'Nhận diện nhanh thế chữ thập vàng: Chấm, Chữ L, Thanh ngang.',
      'Nhận diện 7 thế góc của 2-Look OLL.',
      'Thực hiện đúng 10 công thức và hiểu chúng giữ nguyên F2L.',
    ],
    steps: [
      {
        id: 'adv-3-step-1',
        title: 'Bước 1 — Chữ thập vàng',
        body: 'Thanh ngang dùng F R U R\' U\' F\'; Chữ L dùng f R U R\' U\' f\'; Chấm dùng ghép cả hai công thức.',
        algorithmId: 'algo-yellow-cross',
        tip: 'Luôn đặt đúng hướng hình trước khi chạy công thức.',
      },
      {
        id: 'adv-3-step-2',
        title: 'Bước 1 — Hai thế còn lại',
        body: 'Chữ L và Chấm có công thức riêng; đừng dùng công thức thanh ngang cho chữ L.',
        algorithmId: 'algo-oll-cross-l',
      },
      {
        id: 'adv-3-step-3',
        title: 'Bước 2 — 7 thế góc',
        body: 'Sune, Antisune, H, Pi, U, T, L phủ mọi thế góc còn lại. Nhìn các ô vàng trên mặt U để chọn công thức.',
        algorithmId: 'algo-sune',
      },
      {
        id: 'adv-3-step-4',
        title: 'Luyện nhận diện',
        body: 'Drill từng công thức 5–10 lần, sau đó trộn ngẫu nhiên để luyện nhận diện. Mục tiêu là nhìn ra thế trong 1–2 giây.',
        algorithmId: 'algo-oll-cross-dot',
        tip: 'Không cần học 57 OLL; 10 công thức của 2-Look OLL là đủ cho MVP.',
      },
    ],
    tips: [
      '2-Look OLL có thể giải mọi thế tầng cuối trong tối đa 2 lần nhìn.',
      'Đừng học thuộc máy móc; gắn mỗi công thức với một hình dạng.',
      'Luyện Drill để tay nhớ công thức, mắt nhớ hình.',
    ],
    quiz: [
      {
        id: 'adv-3-quiz-1',
        question: '2-Look OLL gồm mấy bước chính?',
        options: ['1 bước', '2 bước', '3 bước', '4 bước'],
        correctIndex: 1,
        explanation: '2-Look OLL gồm 2 bước: tạo chữ thập vàng, rồi định hướng các góc.',
      },
      {
        id: 'adv-3-quiz-2',
        question: 'Công thức nào dùng cho thế chữ L ở bước 1?',
        options: ["F R U R' U' F'", "f R U R' U' f'", "R U R' U R U2 R'", "M2 U M2 U2 M2 U M2"],
        correctIndex: 1,
        explanation: 'Thế chữ L dùng f R U R\' U\' f\'; thế thanh ngang dùng F R U R\' U\' F\'.',
      },
    ],
    algorithmIds: [
      'algo-yellow-cross',
      'algo-oll-cross-l',
      'algo-oll-cross-dot',
      'algo-sune',
      'algo-antisune',
      'algo-oll-h',
      'algo-oll-pi',
      'algo-oll-u',
      'algo-oll-t',
      'algo-oll-l',
    ],
    estimatedMinutes: 30,
  },
  {
    id: 'adv-4-pll-2look',
    stage: 'advanced',
    order: 16,
    title: '2-Look PLL & Nhận diện đèn pha',
    subtitle: 'Xếp góc trước, xếp cạnh sau',
    description:
      'Bé học 2-Look PLL: bước 1 đưa góc về đúng chỗ bằng T-Perm hoặc Y-Perm, bước 2 đưa cạnh về đúng chỗ bằng Ua, Ub, H hoặc Z-Perm.',
    objectives: [
      'Nhận diện "đèn pha" — hai góc cùng màu trên một mặt bên.',
      'Chọn T-Perm hoặc Y-Perm để xếp góc tầng cuối.',
      'Chọn Ua, Ub, H hoặc Z-Perm để xếp cạnh tầng cuối.',
    ],
    steps: [
      {
        id: 'adv-4-step-1',
        title: 'Tìm đèn pha',
        body: 'Ngay sau OLL, nhìn 4 mặt bên của tầng cuối. Nếu có hai góc kề cùng màu hướng ra ngoài, đó là đèn pha. Đặt đèn pha bên trái.',
        tip: 'Không có đèn pha thì dùng Y-Perm để tạo ra đèn pha.',
      },
      {
        id: 'adv-4-step-2',
        title: 'Bước 1 — Xếp góc',
        body: 'Có đèn pha: dùng T-Perm. Không có đèn pha: dùng Y-Perm. Sau bước này, 4 góc đã đúng vị trí.',
        algorithmId: 'algo-t-perm',
        tip: 'Chỉ cần góc đúng vị trí; màu vàng đã hướng lên từ OLL.',
      },
      {
        id: 'adv-4-step-3',
        title: 'Bước 2 — Xếp cạnh',
        body: 'Nhìn 4 cạnh tầng cuối: xoay ba cạnh dùng Ua hoặc Ub; hai cặp đối diện dùng H-Perm; hai cặp kề dùng Z-Perm.',
        algorithmId: 'algo-ua-perm',
      },
      {
        id: 'adv-4-step-4',
        title: 'Hoàn thành',
        body: 'Sau khi xếp cạnh, xoay U để 4 mặt hông đồng màu là khối đã giải. Luyện thêm Y-Perm, Ub, H, Z để phủ mọi thế.',
        algorithmId: 'algo-h-perm',
        tip: '2-Look PLL chỉ cần 6 công thức, không cần học đủ 21 PLL.',
      },
    ],
    tips: [
      'Đèn pha là manh mối quan trọng nhất của PLL.',
      'T-Perm và Y-Perm xử lý góc; Ua/Ub/H/Z xử lý cạnh.',
      'Luyện Drill từng công thức rồi ghép thành chuỗi 2 bước.',
    ],
    quiz: [
      {
        id: 'adv-4-quiz-1',
        question: 'Đèn pha là gì?',
        options: [
          'Hai góc kề cùng màu trên một mặt bên',
          'Hai cạnh đối diện cùng màu',
          'Tâm vàng ở giữa',
          'Một góc bị lật',
        ],
        correctIndex: 0,
        explanation: 'Đèn pha là hai góc kề ở tầng cuối có cùng màu hướng ra một mặt bên, giúp chọn T-Perm.',
      },
      {
        id: 'adv-4-quiz-2',
        question: '2-Look PLL bước 2 dùng công thức nào để xếp cạnh?',
        options: [
          'Sune và Antisune',
          'Ua, Ub, H và Z-Perm',
          'T-Perm và Y-Perm',
          'R U R\' U\'',
        ],
        correctIndex: 1,
        explanation: 'Bước 2 xếp cạnh dùng Ua, Ub, H hoặc Z-Perm; bước 1 xếp góc dùng T/Y-Perm.',
      },
    ],
    algorithmIds: [
      'algo-t-perm',
      'algo-y-perm',
      'algo-ua-perm',
      'algo-ub-perm',
      'algo-h-perm',
      'algo-z-perm',
    ],
    estimatedMinutes: 30,
  },
];

export const LESSONS_BY_ID: ReadonlyMap<string, Lesson> = new Map(
  LESSONS.map((lesson) => [lesson.id, lesson]),
);

export function getLessonById(id: string): Lesson | undefined {
  return LESSONS_BY_ID.get(id);
}

export const LESSONS_BY_STAGE: Readonly<Record<Stage, readonly Lesson[]>> = {
  basic: LESSONS.filter((lesson) => lesson.stage === 'basic'),
  intermediate: LESSONS.filter((lesson) => lesson.stage === 'intermediate'),
  advanced: LESSONS.filter((lesson) => lesson.stage === 'advanced'),
};

export const STAGE_LABELS: Readonly<Record<Stage, string>> = {
  basic: 'Cơ bản',
  intermediate: 'Trung cấp',
  advanced: 'Nâng cao',
};

export const TOTAL_LESSONS = LESSONS.length;
export const MAX_STARS = TOTAL_LESSONS * 3;

/** Các bài học dùng một thuật toán (đảo ngược từ quan hệ hai chiều). */
export function lessonsForAlgorithm(algorithmId: string): readonly Lesson[] {
  return LESSONS.filter((lesson) => lesson.algorithmIds.includes(algorithmId));
}

/* -------------------------------------------------------------------------- */
/*                     Demo theo bước & resume (view-only)                     */
/* -------------------------------------------------------------------------- */

/** Demo 3D của một bước: bước text-only có notation rỗng, không mượn thuật toán khác. */
export interface StepDemo {
  readonly notation: string;
  readonly setupMoves: string;
  readonly algorithm: Algorithm | null;
  readonly hasExplicitMoves: boolean;
}

/** Move tường minh của chính bước: `moves` thắng; không fallback `lesson.algorithmIds[0]`. */
export function stepExplicitMoves(step: LessonStep): string {
  if (step.moves?.trim()) return step.moves;
  return (step.algorithmId ? ALGORITHMS_BY_ID.get(step.algorithmId)?.notation : undefined) ?? '';
}

export function getStepDemo(lesson: Lesson, stepIndex: number): StepDemo {
  if (lesson.steps.length === 0) {
    return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false };
  }
  const i = Math.max(0, Math.min(Math.trunc(stepIndex) || 0, lesson.steps.length - 1));
  const step = lesson.steps[i];
  if (!step) return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false };
  if (step.moves?.trim()) {
    return {
      notation: step.moves,
      setupMoves: '',
      algorithm: step.algorithmId ? (getAlgorithmById(step.algorithmId) ?? null) : null,
      hasExplicitMoves: parseMoves(step.moves).length > 0,
    };
  }
  const algo = step.algorithmId ? getAlgorithmById(step.algorithmId) : undefined;
  if (algo) {
    return {
      notation: algo.notation,
      setupMoves: algo.setupMoves,
      algorithm: algo,
      hasExplicitMoves: parseMoves(algo.notation).length > 0,
    };
  }
  return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false }; // TEXT step
}

/**
 * Chỉ số resume: quét ngược từ chỉ số đã lưu (đã clamp), bước tường minh gần nhất thắng.
 * Không ghi ngược lên server — caller chỉ dùng để hiển thị.
 */
export function resolveResumeStepIndex(lesson: Lesson, saved: number): number {
  if (lesson.steps.length === 0) return 0;
  const n = Number.isFinite(saved) ? Math.trunc(saved) : 0;
  const clamped = Math.max(0, Math.min(n, lesson.steps.length - 1));
  for (let i = clamped; i >= 0; i -= 1) {
    const step = lesson.steps[i];
    if (!step) continue;
    try {
      if (parseMoves(stepExplicitMoves(step)).length > 0) return i;
    } catch {
      // Invalid notation trong dữ liệu coi như bước không-move; test curriculum guard dữ liệu thật.
    }
  }
  return 0;
}

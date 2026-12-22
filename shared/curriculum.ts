/**
 * shared/curriculum.ts
 *
 * Giáo trình 16 bài (7 Cơ bản + 5 Trung cấp + 4 Nâng cao) và thư viện thuật toán
 * dùng cho Demo 3D, Drill và kiểm chứng tự động.
 *
 * Mỗi thuật toán khai báo `setupMoves` + `notation` + `expectedCheck`. Quy ước:
 *  - Với thuật toán giải một thế cụ thể, `setupMoves` là nghịch đảo của `notation`
 *    (đưa khối từ solved về đúng thế bài toán), sau đó chạy `notation`.
 *  - Ngoại lệ 4 drill chu kỳ (right-hand, left-hand, niklas, final-corners):
 *    `setupMoves` lấy đúng thế case ở mục 3 của audit (khối CHƯA solved sau setup),
 *    `expectedCheck` dạng order/preserves vẫn pass `runAlgorithmCheck`.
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
} from './types.ts';
import { invertAlgorithm, parseMoves } from './notation.ts';

/**
 * Step có thêm gợi ý kiểm tra `hint` và thế mở bài `setup` (field tuỳ chọn, bổ
 * sung — không đổi shape cũ). `setup` đưa khối từ solved về thế CHƯA solved của
 * bước (dùng cho bước text/moves không mượn setupMoves của algorithm).
 * Khai báo cục bộ để không phải sửa shared/types.ts dùng chung.
 */
export type CurriculumStep = LessonStep & { readonly hint?: string; readonly setup?: string };

/** Lesson với step mang thêm `hint`; vẫn gán được cho `Lesson` ở nơi khác. */
export type CurriculumLesson = Omit<Lesson, 'steps'> & {
  readonly steps: readonly CurriculumStep[];
};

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
    // §3 "chuỗi demo order-2": nghịch đảo của chính chuỗi = cùng thế (bậc 2) nên
    // sau setup khối CHƯA solved; chạy notation một lần là về solved.
    setupMoves: inverseSetup("R R' U U' F F' L L' D D' B B' R2"),
    expectedCheck: check.order(2),
    order: 2,
    fingerTrick: 'Xoay chậm từng mặt, nhìn kỹ chiều mũi tên trước khi xoay.',
    description: "Minh hoạ từng mặt và cặp bước thuận–ngược triệt tiêu nhau; kết thúc bằng R2 để thấy xoay 180°. Phân rã: 6 cặp bước thuận–ngược (R R', U U', ...) triệt tiêu nhau, kết bằng R2.",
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
    // §3 basic-3 "góc bị twist, chu kỳ trigger phải": thế case thật (bậc 6).
    setupMoves: "R U R' U'",
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Ngón trỏ phải đẩy U, cổ tay phải xoay R, rồi đẩy U\' và R\'.',
    description: "Cụm 4 bước quan trọng nhất của Rubik. Lặp 6 lần sẽ đưa khối về trạng thái ban đầu. Phân rã: R mở đường → U đưa viên → R' hạ → U' trả lại.",
    lessonIds: ['basic-3-first-corners', 'inter-1-finger-tricks', 'inter-3-lookahead', 'inter-4-efficiency', 'inter-5-common-mistakes', 'adv-1-cfop-overview'],
    difficulty: 1,
    tags: ['trigger', 'finger-trick'],
  },
  {
    id: 'algo-left-hand',
    name: 'Tay trái (Left Trigger)',
    englishName: 'Left trigger',
    category: 'trigger',
    notation: "L' U' L U",
    // §3 basic-3 "góc bị twist, chu kỳ trigger trái": thế case thật (bậc 6).
    setupMoves: "L' U' L U",
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Ngón trỏ trái đẩy U\', cổ tay trái xoay L\'.',
    description: "Bản đối xứng của Tay phải, giúp giải bên trái mà không cần xoay cả khối. Cũng có bậc 6. Phân rã: L' mở đường → U' đưa viên → L hạ → U trả lại.",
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
    description: "Ví dụ ghép một cạnh trắng bị lật từ tầng trên xuống đúng chữ thập trắng ở mặt D. Phân rã: F' mở đường → U xoay → L' hạ cạnh → U' đóng lại.",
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
    description: "Minh hoạ đưa các cạnh trắng xuống mặt D bằng các bước 180°; lặp 6 lần trở về ban đầu. Phân rã: hai cặp bước 180° F2–R2 và B2–L2, mỗi cặp hạ một cạnh.",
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
    description: "Đưa cạnh tầng 2 từ tầng trên vào khe bên phải khi màu cạnh khớp tâm phải. Phân rã: U R U' R' đưa cạnh vào khe, U' F' U F khóa cạnh lại.",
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
    description: "Đưa cạnh tầng 2 vào khe bên trái khi màu cạnh khớp tâm trái. Phân rã: U' L' U L đưa cạnh vào khe, U F U' F' khóa cạnh lại.",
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
    description: "Công thức cho thế \"thanh ngang\" để tạo chữ thập vàng ở mặt U, giữ nguyên hai tầng dưới. Phân rã: F mở → R U R' U' (trigger phải) đổi hướng cạnh → F' đóng.",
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
    fingerTrick: 'Xoay rộng f bằng cả hai lớp, đặt chữ L ở khoảng 3–6 giờ (trước–phải).',
    description: "Biến thế chữ L (khoảng 3–6 giờ, góc trước–phải) thành chữ thập vàng. Dùng xoay rộng f thay vì F + S. Phân rã: f mở rộng → R U R' U' → f' đóng lại.",
    lessonIds: ['basic-5-yellow-cross', 'adv-3-oll-2look'],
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
    description: "Thế chấm tròn được giải bằng cách ghép hai công thức chữ thập: đường thẳng rồi chữ L. Phân rã: nửa thanh ngang (F R U R' U' F') rồi nửa chữ L (f R U R' U' f').",
    lessonIds: ['basic-5-yellow-cross', 'adv-3-oll-2look'],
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
    description: "Công thức định hướng 3 góc vàng, cũng dùng để xếp cạnh vàng trong phương pháp cơ bản. Phân rã: R U R' U đưa góc, R U2 R' lật và trả góc về.",
    lessonIds: ['basic-6-yellow-align', 'adv-1-cfop-overview', 'adv-3-oll-2look'],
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
    description: "Bản ngược chiều của Sune cho thế góc đối xứng. Phân rã: R U2 R' lật góc, U' R U' R' trả góc về.",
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
    description: "Định hướng cả bốn góc khi hai cặp góc đối xứng cùng thế. Phân rã: hai cụm R U2 R' và R U R' xen nhau qua các bước U'.",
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
    description: "Định hướng bốn góc khi các ô vàng xếp thành hình chữ Pi. Phân rã: R U2 R2 U' R2 U' R2 U2 R — hai nửa đối xứng nhau.",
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
    description: "Định hướng hai góc trước khi hai góc sau đã vàng tạo hình chữ U (đèn pha phía trước). Phân rã: R2 D đưa góc xuống → R' U2 R → D' trả góc lên → R' U2 R' kết thúc.",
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
    description: "Định hướng góc cho thế T với một hàng ô vàng ở giữa. Phân rã: r U R' U' r' mở khối, F R F' đóng lại.",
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
    description: "Định hướng góc cho thế L, dùng một xoay rộng r ở giữa. Phân rã: F' mở → r U R' U' r' → F R đóng lại.",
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
    // §3 basic-6 "3 góc vàng bị đổi vị trí": thế case thật (Niklas bậc 3).
    setupMoves: "U R U' L' U R' U' L",
    expectedCheck: check.preservesFirstTwoLayers,
    order: 3,
    fingerTrick: 'Giữ tay trái cho L\', tay phải cho R; không xoay cả khối.',
    description: "Hoán vị 3 góc tầng cuối trong phương pháp cơ bản, giữ nguyên hai tầng dưới. Không dùng thay cho 2-Look PLL. Phân rã: U R U' L' đưa viên và U R' U' L hoán vị 3 góc.",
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
    // §3 basic-7 "góc cuối bị twist": thế case thật (bậc 6).
    setupMoves: "R' D' R D",
    expectedCheck: check.order(6),
    order: 6,
    fingerTrick: 'Chỉ xoay R và D, tuyệt đối không xoay cả khối; U để đổi góc.',
    description: "Lặp R' D' R D để lật một góc vàng. Chỉ xoay mặt U để đưa góc kế tiếp vào, không xoay cả khối. Phân rã: R' D' R D lặp 2 hoặc 4 lần cho một góc, xoay U để đổi góc.",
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
    description: "Một trong các thế ghép cặp F2L đơn giản: góc và cạnh đã ghép sẵn, chỉ cần đưa vào khe. Phân rã: R mở khe → U' ghép cặp → R' đưa cặp vào khe.",
    lessonIds: ['basic-3-first-corners', 'inter-2-f2l-intro'],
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
    description: "Thế ghép cặp F2L thứ hai, luyện cảm giác đưa cặp vào đúng khe. Phân rã: R mở khe → U ghép cặp → R' đưa cặp vào khe.",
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
    description: "Thế ghép cặp F2L phía trước, dùng F thay vì R để tránh xoay cả khối. Phân rã: F' mở khe → U' ghép cặp → F đưa cặp vào khe.",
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
    description: "Đổi hai góc kề ở tầng cuối (bước xếp góc của 2-Look PLL), giữ nguyên OLL và hai tầng dưới. Phân rã: R U R' U' R' F R2 đưa góc, U' R' U' R U R' F' hoàn tất.",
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
    description: "Đổi hai góc chéo ở tầng cuối, dùng khi không tìm thấy cặp đèn pha. Phân rã: F R U' R' U' R U R' F' (nửa đầu) + R U R' U' R' F R F' (nửa sau).",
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
    description: "Xoay ba cạnh tầng cuối ngược chiều kim đồng hồ, giữ nguyên bốn góc đã xếp. Phân rã: chuỗi R U' R U R U R U' R' rồi U' R2 khóa lại.",
    lessonIds: ['basic-7-final-solve', 'adv-4-pll-2look'],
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
    description: "Xoay ba cạnh tầng cuối theo chiều kim đồng hồ, giữ nguyên bốn góc đã xếp. Phân rã: R2 mở → U R U R' U' R' U' R' → U R' kết thúc.",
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
    description: "Hoán đổi hai cặp cạnh đối diện ở tầng cuối, giữ nguyên góc và hai tầng dưới. Phân rã: bốn lần M2 xen các bước U và U2.",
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
    description: "Hoán đổi hai cặp cạnh kề ở tầng cuối, giữ nguyên góc và hai tầng dưới. Phân rã: M2 U M2 U rồi M' U2 M2 U2 M' U2 — hai nửa đối xứng.",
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

export const LESSONS: readonly CurriculumLesson[] = [
  {
    id: 'basic-1-notation',
    stage: 'basic',
    order: 1,
    title: 'Làm quen Rubik & Ký hiệu xoay',
    subtitle: 'Tâm, cạnh, góc và cách đọc công thức',
    description:
      'Bạn làm quen với khối Rubik 3x3, phân biệt tâm–cạnh–góc, nhớ màu đối diện và đọc được các ký hiệu xoay cơ bản.',
    objectives: [
      'Phân biệt viên tâm (1 màu), viên cạnh (2 màu), viên góc (3 màu).',
      'Nhớ các cặp màu đối diện: Trắng–Vàng, Đỏ–Cam, Xanh lá–Xanh dương.',
      'Đọc đúng R, R\', R2 và biết chiều xoay khi nhìn thẳng vào mặt.',
    ],
    steps: [
      {
        id: 'basic-1-step-1',
        title: 'Ba loại viên của khối Rubik',
        body: "Mục tiêu: nhận ra ba loại viên trên khối. Cách làm: 1) Tìm viên giữa mỗi mặt chỉ có 1 màu — đó là viên tâm. 2) Tìm viên có 2 màu nằm giữa hai tâm — đó là viên cạnh. 3) Tìm viên ở góc khối có 3 màu — đó là viên góc. Kiểm tra: chỉ vào khối thật và gọi đúng tên 1 tâm, 1 cạnh, 1 góc.",
        hint: "Con gọi đúng tên mà không cần nhìn màu.",
        setup: 'U',
        tip: 'Tâm vàng luôn đối diện tâm trắng — đây là la bàn của khối.',
      },
      {
        id: 'basic-1-step-2',
        title: 'Đọc ký hiệu xoay',
        body: "Mục tiêu: đọc được một bước xoay. Cách làm: 1) Chữ cái là mặt cần xoay: R = mặt phải, L = mặt trái, U = mặt trên, D = mặt dưới, F = mặt trước, B = mặt sau. 2) Không có dấu là xoay 90° theo chiều kim đồng hồ khi nhìn vào mặt đó. 3) Dấu ' là xoay ngược chiều kim đồng hồ khi nhìn vào mặt đó. 4) Số 2 là xoay 180°. Kiểm tra: đọc to R, R', R2 rồi xoay đúng ba kiểu.",
        hint: "Con nhìn thẳng vào mặt cần xoay và tay xoay đúng chiều.",
        moves: "R R' U U' F F' L L' D D' B B' R2",
        algorithmId: 'algo-notation-demo',
        tip: 'Mỗi cặp thuận–ngược như R rồi R\' sẽ trả khối về như cũ.',
      },
      {
        id: 'basic-1-step-3',
        title: 'Thử ngay',
        body: "Mục tiêu: thấy một bước và bước ngược của nó triệt tiêu nhau. Cách làm: 1) Xoay R 90° theo chiều kim đồng hồ khi nhìn vào mặt phải. 2) Xoay R' 90° ngược chiều kim đồng hồ khi nhìn vào mặt phải. 3) Làm lại với U, F, L, D, B. Kiểm tra: khối trở về đúng như lúc đầu, không lệch màu nào.",
        hint: "Sáu mặt vẫn đồng màu như trước khi thử.",
        moves: "R R'",
      },
      {
        id: 'basic-1-case-u',
        title: 'Case: xoay mặt U sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt U. Thế mở bài: mặt U đã bị xoay lệch (U). Cách làm: 1) Nhìn thẳng mặt U. 2) Chạy U' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Chỉ cần 1 bước U' là khối về như cũ.",
        setup: 'U',
        moves: "U'",
      },
      {
        id: 'basic-1-case-d',
        title: 'Case: xoay mặt D sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt D. Thế mở bài: mặt D đã bị xoay lệch (D). Cách làm: 1) Nhìn thẳng mặt D. 2) Chạy D' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Mặt D trở lại đồng màu chỉ sau 1 bước.",
        setup: 'D',
        moves: "D'",
      },
      {
        id: 'basic-1-case-l',
        title: 'Case: xoay mặt L sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt L. Thế mở bài: mặt L đã bị xoay lệch (L). Cách làm: 1) Nhìn thẳng mặt L. 2) Chạy L' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Mặt L trở lại đồng màu chỉ sau 1 bước.",
        setup: 'L',
        moves: "L'",
      },
      {
        id: 'basic-1-case-r',
        title: 'Case: xoay mặt R sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt R. Thế mở bài: mặt R đã bị xoay lệch (R). Cách làm: 1) Nhìn thẳng mặt R. 2) Chạy R' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Mặt R trở lại đồng màu chỉ sau 1 bước.",
        setup: 'R',
        moves: "R'",
      },
      {
        id: 'basic-1-case-f',
        title: 'Case: xoay mặt F sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt F. Thế mở bài: mặt F đã bị xoay lệch (F). Cách làm: 1) Nhìn thẳng mặt F. 2) Chạy F' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Mặt F trở lại đồng màu chỉ sau 1 bước.",
        setup: 'F',
        moves: "F'",
      },
      {
        id: 'basic-1-case-b',
        title: 'Case: xoay mặt B sai hướng',
        body: "Mục tiêu: sửa một bước xoay sai ở mặt B. Thế mở bài: mặt B đã bị xoay lệch (B). Cách làm: 1) Nhìn thẳng mặt B. 2) Chạy B' để xoay ngược lại. Kiểm tra: khối về solved, 6 mặt đồng màu.",
        hint: "Mặt B trở lại đồng màu chỉ sau 1 bước.",
        setup: 'B',
        moves: "B'",
      },
      {
        id: 'basic-1-case-demo',
        title: 'Case: chuỗi minh hoạ bậc 2',
        body: "Mục tiêu: thấy chuỗi 13 nước của bài có bậc 2. Thế mở bài: khối đã bị chính chuỗi minh hoạ làm lệch. Cách làm: 1) Chạy lại đúng chuỗi R R' U U' F F' L L' D D' B B' R2 một lần nữa. Kiểm tra: khối về solved như lúc đầu.",
        hint: "Lặp chuỗi lần thứ hai thì khối về như cũ.",
        setup: inverseSetup("R R' U U' F F' L L' D D' B B' R2"),
        moves: "R R' U U' F F' L L' D D' B B' R2",
        algorithmId: 'algo-notation-demo',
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
        explanation: "Đáp án đúng: Xoay mặt phải 90° ngược chiều kim đồng hồ. R là mặt phải; dấu ' đảo chiều xoay khi nhìn thẳng vào mặt phải. Loại 'Xoay mặt phải 180°' vì 180° phải viết là R2. Loại 'Xoay mặt trái 90° thuận chiều' vì mặt trái là L, không phải R. Loại 'Xoay cả khối sang phải' vì xoay cả khối ký hiệu là x, không phải R'.",
      },
      {
        id: 'basic-1-quiz-2',
        question: 'Viên nào có 3 màu?',
        options: ['Viên tâm', 'Viên cạnh', 'Viên góc', 'Viên lõi'],
        correctIndex: 2,
        explanation: "Đáp án đúng: Viên góc. Viên góc nằm ở góc khối nên chạm 3 mặt và có 3 màu. Loại viên tâm vì tâm chỉ có 1 màu. Loại viên cạnh vì cạnh nằm giữa hai tâm, chỉ có 2 màu. Loại 'viên lõi' vì lõi nằm bên trong, không phải viên nhìn thấy trên khối.",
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
      'Bạn tạo 4 cánh trắng quanh tâm vàng (Bông hoa cúc), sau đó xoay 180° để hạ xuống mặt trắng thành chữ thập đúng màu.',
    objectives: [
      'Tạo được Bông hoa cúc với 4 cạnh trắng quanh tâm vàng.',
      'Căn màu hông của từng cạnh khớp tâm bên cạnh trước khi hạ xuống.',
      'Hoàn thành chữ thập trắng ở mặt D với 4 màu hông đúng.',
    ],
    steps: [
      {
        id: 'basic-2-step-1',
        title: 'Bông hoa cúc',
        body: "Mục tiêu: đưa 4 cạnh trắng lên quanh tâm vàng. Cách làm: 1) Giữ mặt vàng ở trên (mặt U). 2) Tìm một cạnh trắng ở bất kỳ đâu. 3) Xoay để mặt trắng của cạnh hướng lên trên và cạnh nằm cạnh tâm vàng. 4) Làm đủ 4 cạnh. Kiểm tra: mặt trên có 4 cánh trắng quanh tâm vàng, giống bông hoa cúc.",
        hint: "Con đếm được đủ 4 cánh trắng hướng lên.",
        setup: 'L2 R2 F2 B2',
        tip: 'Cứ để tâm vàng ở trên cho dễ nhìn; chưa cần quan tâm màu hông.',
      },
      {
        id: 'basic-2-step-2',
        title: 'Lật cạnh bị ngược',
        body: "Mục tiêu: lật cạnh trắng bị ngược xuống đúng chữ thập trắng ở mặt D. Cách làm: 1) Tìm cạnh trắng bị lật, mặt trắng hướng ra hông. 2) Đưa cạnh đó về mặt trước (mặt F). 3) Chạy F' U L' U' để hạ cạnh xuống đúng hướng. Kiểm tra: cạnh trắng nằm trong chữ thập ở mặt D, màu hông khớp tâm.",
        hint: "Mặt trắng của cạnh hướng xuống mặt D, khớp tâm bên cạnh.",
        algorithmId: 'algo-cross-flip',
        tip: 'Chậm mà chắc: xoay đúng chiều quan trọng hơn xoay nhanh.',
      },
      {
        id: 'basic-2-step-3',
        title: 'Hạ cánh',
        body: "Mục tiêu: đưa 4 cánh trắng xuống mặt dưới thành chữ thập đúng màu. Cách làm: 1) Chọn một cánh trắng trên mặt trên (mặt U). 2) Xoay U cho màu hông của cạnh khớp tâm bên cạnh. 3) Xoay mặt bên đó 180°. 4) Làm đủ 4 cánh. Kiểm tra: mặt dưới (mặt D) có dấu cộng trắng và 4 màu hông khớp tâm.",
        hint: "Chữ thập trắng ở mặt dưới và 4 màu hông đúng tâm.",
        algorithmId: 'algo-cross-land',
        tip: 'Kiểm tra: 4 cạnh trắng trên mặt D phải tạo thành dấu cộng và 4 màu hông đúng tâm.',
      },
      {
        id: 'basic-2-case-flip',
        title: 'Case: cạnh trắng bị lật',
        body: "Mục tiêu: lật một cạnh trắng bị ngược ở tầng giữa xuống đúng chữ thập trắng ở mặt D. Thế mở bài: cạnh trắng nằm ở tầng giữa, mặt trắng hướng ra hông (U L U' F). Cách làm: 1) Đưa cạnh về mặt trước (mặt F). 2) Chạy F' U L' U' để hạ cạnh xuống đúng chữ thập trắng ở mặt D. Kiểm tra: chữ thập trắng đủ 4 cánh ở mặt D và màu hông khớp tâm.",
        hint: "Mặt trắng của cạnh hướng xuống mặt D, đủ 4 cánh chữ thập trắng đúng màu.",
        setup: "U L U' F",
        moves: "F' U L' U'",
        algorithmId: 'algo-cross-flip',
      },
      {
        id: 'basic-2-case-land',
        title: 'Case: hạ cánh sai chỗ (bước 180°)',
        body: "Mục tiêu: đưa 4 cánh trắng xuống mặt D bằng bước 180°. Thế mở bài: các cạnh trắng chưa xuống đúng chỗ (L2 B2 R2 F2). Cách làm: 1) Căn màu hông của cạnh với tâm. 2) Chạy F2 R2 B2 L2 để hạ cánh. Kiểm tra: mặt D có dấu cộng trắng, 4 màu hông đúng tâm.",
        hint: "4 cạnh trắng nằm trên mặt D đúng màu.",
        setup: 'L2 B2 R2 F2',
        moves: 'F2 R2 B2 L2',
        algorithmId: 'algo-cross-land',
      },
    ],
    tips: [
      'Bông hoa cúc giúp bạn nhìn thấy 4 cạnh trắng rõ ràng trước khi hạ xuống.',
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
        explanation: "Đáp án đúng: 4 cạnh trắng quanh tâm vàng. Bông hoa cúc có 4 cạnh trắng hướng lên, giống 4 cánh hoa. Loại '4 góc trắng' vì góc có 3 màu, không tạo thành cánh hoa. Loại '4 cạnh vàng quanh tâm trắng' vì bước này đang đưa cạnh trắng lên, tâm vàng ở trên. Loại 'Cả mặt trắng đã giải' vì Bông hoa cúc mới là bước chuẩn bị, chưa hạ cánh.",
      },
      {
        id: 'basic-2-quiz-2',
        question: 'Trước khi hạ một cánh trắng xuống mặt D, bạn cần làm gì?',
        options: [
          'Xoay cả khối cho đẹp',
          'Căn màu hông của cạnh khớp với tâm bên cạnh',
          'Xoay mặt D thật nhanh',
          'Tháo viên cạnh ra',
        ],
        correctIndex: 1,
        explanation: "Đáp án đúng: Căn màu hông của cạnh khớp với tâm bên cạnh. Làm vậy trước khi hạ để chữ thập trắng đúng màu ở cả 4 cạnh. Loại 'Xoay cả khối cho đẹp' vì xoay khối không làm màu khớp tâm. Loại 'Xoay mặt dưới thật nhanh' vì xoay mặt dưới không đổi màu hông của cạnh trên. Loại 'Tháo viên cạnh ra' vì tháo khối là hỏng khối, không phải cách giải.",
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
      'Bạn dùng Tay phải R U R\' U\' (và Tay trái L\' U\' L U) để đưa 4 góc trắng từ tầng trên xuống đúng ô ở tầng 1.',
    objectives: [
      'Nhận biết góc trắng cần đưa xuống và vị trí đích của nó.',
      'Thực hiện Tay phải 1, 3 hoặc 5 lần để góc vào đúng chỗ.',
      'Hoàn thành cả mặt trắng và hàng màu của 4 mặt hông.',
    ],
    steps: [
      {
        id: 'basic-3-step-1',
        title: 'Tìm góc trắng',
        body: "Mục tiêu: tìm góc trắng và biết nó thuộc khe nào. Cách làm: 1) Tìm một viên góc có màu trắng ở tầng trên. 2) Đọc 2 màu còn lại của góc. 3) Tìm hai tâm cùng hai màu đó; khe giữa chúng là nhà của góc. Kiểm tra: chỉ đúng khe mà góc sẽ về.",
        hint: "Con nói được tên hai tâm tạo thành khe của góc.",
        setup: "R U R' U'",
      },
      {
        id: 'basic-3-step-2',
        title: 'Chiêu tay phải',
        body: "Mục tiêu: đưa góc trắng xuống đúng khe bằng tay phải. Cách làm: 1) Xoay U đưa góc về phía trước–phải, ngay trên khe của nó. 2) Chạy R U R' U'. 3) Nếu góc chưa vào, lặp lại 3 hoặc 5 lần. Kiểm tra: góc nằm ở tầng dưới và mặt trắng hướng xuống mặt dưới (mặt D).",
        hint: "Mặt trắng của góc hướng xuống mặt dưới và 3 màu khớp 3 mặt.",
        algorithmId: 'algo-right-hand',
        tip: 'Lặp 1, 3 hoặc 5 lần là góc sẽ vào; kiên nhẫn đếm to.',
      },
      {
        id: 'basic-3-step-3',
        title: 'Chiêu tay trái',
        body: "Mục tiêu: đưa góc bên trái xuống bằng tay trái. Cách làm: 1) Xoay U đưa góc về phía trước–trái. 2) Chạy L' U' L U. 3) Lặp đến khi góc vào đúng khe. Kiểm tra: góc vào đúng khe mà không cần xoay cả khối.",
        hint: "Góc vào đúng khe mà khối vẫn giữ nguyên hướng.",
        algorithmId: 'algo-left-hand',
      },
      {
        id: 'basic-3-case-right-twist',
        title: 'Case: góc twist — chu kỳ Tay phải',
        body: "Mục tiêu: đưa góc trắng về nhà bằng Tay phải. Thế mở bài: góc đã bị 1 lần Tay phải làm lệch (R U R' U'). Cách làm: 1) Chạy R U R' U' đủ 5 lần (cộng 1 lần setup = đúng bậc 6). Kiểm tra: khối về solved, mặt trắng hướng xuống dưới.",
        hint: "Lặp Tay phải đủ chu kỳ bậc 6 là khối về.",
        setup: "R U R' U'",
        moves: "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'",
      },
      {
        id: 'basic-3-case-left-twist',
        title: 'Case: góc twist — chu kỳ Tay trái',
        body: "Mục tiêu: đưa góc trắng về nhà bằng Tay trái. Thế mở bài: góc đã bị 1 lần Tay trái làm lệch (L' U' L U). Cách làm: 1) Chạy L' U' L U đủ 5 lần (cộng 1 lần setup = đúng bậc 6). Kiểm tra: khối về solved mà không xoay cả khối.",
        hint: "Tay trái chạy đủ chu kỳ bậc 6 là khối về.",
        setup: "L' U' L U",
        moves: "L' U' L U L' U' L U L' U' L U L' U' L U L' U' L U",
      },
      {
        id: 'basic-3-case-slot',
        title: 'Case: góc chưa vào đúng nhà',
        body: "Mục tiêu: đưa một góc trắng ở tầng trên xuống đúng khe. Thế mở bài: góc trắng ở tầng trên tại vị trí trước–trái (UFL), sẵn sàng kéo về khe trước–phải (R U R'). Cách làm: 1) Chạy R U' R' để mở khe phải, đưa góc qua và hạ xuống. Kiểm tra: góc nằm trong khe tầng 1, hai tầng dưới khớp màu.",
        hint: "Góc vào khe chỉ với 3 bước R U' R'.",
        setup: "R U R'",
        moves: "R U' R'",
        algorithmId: 'algo-f2l-pair-1',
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
        explanation: "Đáp án đúng: Tay phải là R U R' U', chuỗi 4 bước dùng đưa góc trắng xuống tầng 1. Loại L' U' L U vì đó là Tay trái. Loại R' D' R D vì đó là công thức lật góc của bài 7. Loại F R U R' U' F' vì đó là công thức tạo chữ thập vàng.",
      },
      {
        id: 'basic-3-quiz-2',
        question: 'Khi góc trắng đã đúng chỗ, sticker trắng hướng về đâu?',
        options: ['Lên trên', 'Xuống dưới (mặt D)', 'Sang phải', 'Ra phía trước'],
        correctIndex: 1,
        explanation: "Đáp án đúng: Xuống dưới (mặt D). Tầng 1 là mặt dưới nên góc đúng phải có sticker trắng hướng xuống dưới. Loại 'Lên trên' vì đó là mặt trên, nơi chưa giải xong. Loại 'Sang phải' và 'Ra phía trước' vì trắng hướng ngang nghĩa là góc bị lật, chưa đúng.",
      },
    ],
    algorithmIds: ['algo-right-hand', 'algo-left-hand', 'algo-f2l-pair-1'],
    estimatedMinutes: 15,
  },
  {
    id: 'basic-4-second-edges',
    stage: 'basic',
    order: 4,
    title: 'Giải 4 cạnh tầng 2',
    subtitle: 'Căn chữ T ngược rồi rẽ phải hoặc trái',
    description:
      'Bạn tìm cạnh không chứa màu vàng ở tầng trên, căn thành chữ T ngược rồi dùng công thức rẽ phải hoặc rẽ trái để đưa cạnh vào tầng 2.',
    objectives: [
      'Tìm đúng cạnh tầng 2 (cạnh không có màu vàng).',
      'Căn màu cạnh khớp tâm để tạo chữ T ngược.',
      'Chọn công thức rẽ phải hoặc rẽ trái đúng hướng.',
    ],
    steps: [
      {
        id: 'basic-4-step-1',
        title: 'Tìm cạnh không vàng',
        body: "Mục tiêu: tìm cạnh thuộc tầng 2 và căn chữ T ngược. Cách làm: 1) Nhìn tầng trên, tìm cạnh không có màu vàng. 2) Xoay U cho màu hông của cạnh khớp tâm cùng màu. 3) Cạnh và tâm tạo thành chữ T ngược. Kiểm tra: màu hông khớp tâm và cạnh đứng ngay trên khe cần đi.",
        hint: "Chữ T ngược hiện rõ ở mặt trước.",
        setup: "F' U' F U R U R' U'",
      },
      {
        id: 'basic-4-step-2',
        title: 'Rẽ phải',
        body: "Mục tiêu: đưa cạnh vào khe bên phải ở tầng 2. Cách làm: 1) Đặt cạnh đã căn chữ T ở mặt trước (mặt F). 2) Nhìn màu trên cùng: nếu khớp tâm phải thì cạnh đi sang phải. 3) Chạy U R U' R' U' F' U F. Kiểm tra: cạnh nằm ở tầng 2 bên phải, hai màu khớp hai tâm.",
        hint: "Hàng giữa bên phải đồng màu với tâm.",
        algorithmId: 'algo-second-layer-right',
        tip: 'Nhìn màu trên cùng của cạnh: nó cho biết cạnh sẽ đi sang phải hay trái.',
      },
      {
        id: 'basic-4-step-3',
        title: 'Rẽ trái',
        body: "Mục tiêu: đưa cạnh vào khe bên trái ở tầng 2. Cách làm: 1) Đặt cạnh đã căn chữ T ở mặt trước (mặt F). 2) Nhìn màu trên cùng: nếu khớp tâm trái thì cạnh đi sang trái. 3) Chạy U' L' U L U F U' F'. Kiểm tra: cạnh nằm ở tầng 2 bên trái, hai màu khớp hai tâm.",
        hint: "Hàng giữa bên trái đồng màu với tâm.",
        algorithmId: 'algo-second-layer-left',
      },
      {
        id: 'basic-4-case-right',
        title: 'Case: cạnh tầng 2 — sai nhà, rẽ phải',
        body: "Mục tiêu: đưa cạnh tầng 2 vào khe bên phải. Thế mở bài: cạnh sai nhà đã căn chữ T ngược (F' U' F U R U R' U'). Cách làm: 1) Chạy U R U' R' U' F' U F. Kiểm tra: cạnh nằm ở tầng 2 bên phải, hai màu khớp hai tâm.",
        hint: "Cạnh phải vào khe mà chữ thập trắng vẫn nguyên.",
        setup: "F' U' F U R U R' U'",
        moves: "U R U' R' U' F' U F",
        algorithmId: 'algo-second-layer-right',
      },
      {
        id: 'basic-4-case-left',
        title: 'Case: cạnh tầng 2 — sai nhà, rẽ trái',
        body: "Mục tiêu: đưa cạnh tầng 2 vào khe bên trái. Thế mở bài: cạnh sai nhà đã căn chữ T ngược (F U F' U' L' U' L U). Cách làm: 1) Chạy U' L' U L U F U' F'. Kiểm tra: cạnh nằm ở tầng 2 bên trái, hai màu khớp hai tâm.",
        hint: "Cạnh trái vào khe mà không xoay cả khối.",
        setup: "F U F' U' L' U' L U",
        moves: "U' L' U L U F U' F'",
        algorithmId: 'algo-second-layer-left',
      },
    ],
    tips: [
      'Nếu tầng 2 còn cạnh sai, dùng một công thức rẽ để đưa nó lên tầng trên rồi làm lại.',
      'Không cần xoay cả khối; Tay trái giúp bạn xử lý bên trái gọn hơn.',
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
        explanation: "Đáp án đúng: Không có màu vàng. Vàng thuộc tầng cuối ở mặt trên nên cạnh tầng 2 không có màu vàng. Loại 'Có màu vàng' vì cạnh vàng còn phải để dành cho tầng cuối. Loại 'Có màu trắng' vì trắng đã nằm ở tầng 1. Loại 'Chỉ có một màu' vì viên một màu là viên tâm, không phải cạnh.",
      },
      {
        id: 'basic-4-quiz-2',
        question: 'Chữ T ngược giúp bạn xác định điều gì?',
        options: [
          'Cạnh đã vào đúng tầng 2',
          'Màu hông của cạnh đã khớp tâm',
          'Khối đã giải xong',
          'Cần xoay cả khối',
        ],
        correctIndex: 1,
        explanation: "Đáp án đúng: Màu hông của cạnh đã khớp tâm. Chữ T ngược xuất hiện khi cạnh sẵn sàng rẽ vào tầng 2. Loại 'Cạnh đã vào đúng tầng 2' vì cạnh vẫn còn ở tầng trên. Loại 'Khối đã giải xong' vì mới xong hai tầng đầu. Loại 'Cần xoay cả khối' vì chữ T giúp tránh phải xoay khối.",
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
      'Bạn nhận diện 3 hình ở mặt vàng và dùng công thức F R U R\' U\' F\' để lần lượt biến Chấm thành Chữ L, Chữ L thành Thanh ngang, Thanh ngang thành Chữ thập.',
    objectives: [
      'Nhận diện Chấm tròn, Chữ L và Thanh ngang ở mặt U.',
      'Đặt đúng hướng hình trước khi chạy công thức.',
      'Tạo được chữ thập vàng mà không phá hai tầng dưới.',
    ],
    steps: [
      {
        id: 'basic-5-step-1',
        title: 'Nhìn mặt vàng',
        body: "Mục tiêu: nhận ra hình của 4 cạnh vàng trên mặt trên (mặt U). Cách làm: 1) Nhìn mặt trên, chỉ quan tâm 4 cạnh vàng. 2) Chấm = chưa có cạnh vàng nào hướng lên. 3) Chữ L = 2 cạnh vàng kề nhau. 4) Thanh ngang = 2 cạnh vàng đối nhau. Kiểm tra: gọi đúng tên hình đang có mà không cần chạm tay vào khối.",
        hint: "Con chỉ đúng hình mà không cần chạm tay vào khối.",
        setup: "F U R U' R' F'",
      },
      {
        id: 'basic-5-step-2',
        title: 'Đặt hình đúng hướng',
        body: "Mục tiêu: đặt hình đúng hướng rồi tạo chữ thập vàng. Cách làm: 1) Thanh ngang: đặt nằm ngang (9–3 giờ) rồi chạy F R U R' U' F' để tạo chữ thập vàng. 2) Chữ L: đặt ở góc 9–12 giờ (sau–trái) nếu chạy F R U R' U' F' (ra thanh ngang rồi chạy thêm lần nữa), hoặc đặt ở khoảng 3–6 giờ (trước–phải) nếu dùng công thức rộng f R U R' U' f' (ra thẳng chữ thập). 3) Chấm: chạy F R U R' U' F' một lần để thành chữ L rồi làm tiếp. Kiểm tra: 4 cạnh vàng hướng lên thành dấu cộng.",
        hint: "Mặt trên có dấu cộng vàng, hai tầng dưới vẫn nguyên.",
        algorithmId: 'algo-yellow-cross',
        tip: 'Công thức này giữ nguyên hai tầng dưới, nên cứ yên tâm chạy.',
      },
      {
        id: 'basic-5-step-3',
        title: 'Kiểm tra chữ thập',
        body: "Mục tiêu: chắc chắn chữ thập vàng đã xong. Cách làm: 1) Nhìn 4 cạnh của mặt trên (mặt U). 2) Kiểm tra cả 4 cạnh đều vàng. 3) Bỏ qua 4 góc, chưa cần vàng. Kiểm tra: mặt trên có hình chữ thập vàng.",
        hint: "Đủ 4 cạnh vàng, góc có thể còn màu khác.",
      },
      {
        id: 'basic-5-case-line',
        title: 'Case: chữ thập vàng — thế thanh ngang',
        body: "Mục tiêu: biến thanh ngang thành chữ thập vàng. Thế mở bài: 2 cạnh vàng đối nhau, chưa có chữ thập (F U R U' R' F'). Cách làm: 1) Đặt thanh ngang nằm ngang. 2) Chạy F R U R' U' F'. Kiểm tra: 4 cạnh vàng hướng lên, hai tầng dưới nguyên.",
        hint: "Một công thức là xong, hai tầng dưới không đổi.",
        setup: "F U R U' R' F'",
        moves: "F R U R' U' F'",
        algorithmId: 'algo-yellow-cross',
      },
      {
        id: 'basic-5-case-l',
        title: 'Case: chữ thập vàng — thế chữ L',
        body: "Mục tiêu: biến thế chữ L thành chữ thập vàng. Thế mở bài: 2 cạnh vàng kề nhau, chưa có chữ thập (f U R U' R' f'). Cách làm: 1) Đặt chữ L ở khoảng 3–6 giờ (trước–phải). 2) Chạy f R U R' U' f'. Kiểm tra: chữ L thành chữ thập vàng ngay, hai tầng dưới nguyên.",
        hint: "Đặt chữ L ở khoảng 3–6 giờ (trước–phải) rồi chạy công thức rộng f.",
        setup: "f U R U' R' f'",
        moves: "f R U R' U' f'",
        algorithmId: 'algo-oll-cross-l',
      },
      {
        id: 'basic-5-case-dot',
        title: 'Case: chữ thập vàng — thế chấm',
        body: "Mục tiêu: biến thế chấm thành chữ thập vàng. Thế mở bài: chưa có cạnh vàng nào hướng lên (f U R U' R' f' F U R U' R' F'). Cách làm: 1) Chạy công thức thanh ngang. 2) Chạy công thức chữ L. Kiểm tra: mặt U có dấu cộng vàng.",
        hint: "Ghép hai công thức: thanh ngang trước, chữ L sau.",
        setup: "f U R U' R' f' F U R U' R' F'",
        moves: "F R U R' U' F' f R U R' U' f'",
        algorithmId: 'algo-oll-cross-dot',
      },
    ],
    tips: [
      'Luôn đặt Chữ L ở khoảng 3–6 giờ (trước–phải) trước khi chạy công thức rộng f.',
      'Nếu công thức làm mất chữ thập, kiểm tra lại hướng đặt hình.',
      'Chữ thập vàng chỉ nói về 4 cạnh, không nói về 4 góc.',
    ],
    quiz: [
      {
        id: 'basic-5-quiz-1',
        question: 'Công thức tạo chữ thập vàng là gì?',
        options: ["F R U R' U' F'", "R U R' U'", "R' D' R D", "M2 U M2 U2 M2 U M2"],
        correctIndex: 0,
        explanation: "Đáp án đúng: F R U R' U' F' là công thức tạo chữ thập vàng từ thanh ngang. Loại R U R' U' vì đó là Tay phải, không tạo chữ thập. Loại R' D' R D vì đó là công thức lật góc ở bài 7. Loại M2 U M2 U2 M2 U M2 vì đó là H-Perm xếp cạnh tầng cuối.",
      },
      {
        id: 'basic-5-quiz-2',
        question: "Khi dùng công thức rộng f R U R' U' f', Chữ L nên đặt ở hướng nào?",
        options: ['Góc 12 giờ', 'Khoảng 3–6 giờ (trước–phải)', 'Nằm ngang', 'Không cần đặt'],
        correctIndex: 1,
        explanation: "Đáp án đúng: Khoảng 3–6 giờ (trước–phải). Đặt chữ L ở hướng này để công thức rộng f biến nó thành chữ thập vàng. Loại 'Góc 12 giờ' vì đặt sai hướng sẽ ra hình khác. Loại 'Nằm ngang' vì đó là hướng của thanh ngang, không phải chữ L. Loại 'Không cần đặt' vì hướng đặt quyết định kết quả.",
      },
    ],
    algorithmIds: ['algo-yellow-cross', 'algo-oll-cross-l', 'algo-oll-cross-dot'],
    estimatedMinutes: 15,
  },
  {
    id: 'basic-6-yellow-align',
    stage: 'basic',
    order: 6,
    title: 'Xếp cạnh & vị trí góc vàng',
    subtitle: 'Sune xếp cạnh, Niklas đổi chỗ góc',
    description:
      'Bạn dùng Sune để xếp 4 cạnh vàng khớp màu hông, sau đó dùng Niklas đưa 4 góc vàng về đúng "nhà" (chưa cần đúng hướng).',
    objectives: [
      'Dùng Sune xoay các cạnh vàng cho màu hông khớp tâm.',
      'Dùng Niklas đổi vị trí 3 góc tầng cuối.',
      'Giữ nguyên hai tầng dưới trong suốt bước này.',
    ],
    steps: [
      {
        id: 'basic-6-step-1',
        title: 'Xếp cạnh vàng',
        body: "Mục tiêu: xếp 4 cạnh vàng khớp màu hông. Cách làm: 1) Tìm một cạnh vàng đã khớp tâm bên cạnh. 2) Giữ cạnh đó ở phía trước (mặt F). 3) Chạy Sune R U R' U R U2 R'. 4) Xoay U để kiểm tra, lặp nếu cần. Kiểm tra: 4 màu hông của 4 cạnh vàng khớp 4 tâm.",
        hint: "Cả 4 cạnh vàng đứng đúng màu với tâm bên cạnh.",
        algorithmId: 'algo-sune',
        tip: 'Sune là công thức rất quan trọng, sẽ gặp lại ở 2-Look OLL.',
      },
      {
        id: 'basic-6-step-2',
        title: 'Đưa góc về đúng nhà',
        body: "Mục tiêu: đưa 4 góc vàng về đúng nhà. Cách làm: 1) Tìm một góc đã đúng vị trí (3 màu khớp 3 mặt). 2) Đặt góc đó ở trước–phải (UFR). 3) Chạy Niklas U R U' L' U R' U' L — công thức đổi vị trí 3 góc tầng cuối. 4) Nếu chưa đủ, làm lại một lần. Kiểm tra: 4 góc nằm đúng khe, chưa cần vàng hướng lên.",
        hint: "Mỗi góc đúng khe dù mặt vàng có thể chưa hướng lên.",
        algorithmId: 'algo-niklas',
        tip: 'Bước này chỉ cần đúng vị trí, chưa cần mặt vàng hướng lên.',
      },
      {
        id: 'basic-6-step-3',
        title: 'Kiểm tra',
        body: "Mục tiêu: kiểm tra đã sẵn sàng sang bài 7. Cách làm: 1) Nhìn 4 góc xem đã đúng khe chưa. 2) Nhìn 4 cạnh xem đã khớp màu hông chưa. 3) Nếu sai, quay lại bước 1 hoặc bước 2. Kiểm tra: chỉ còn các góc chưa lật vàng.",
        hint: "Chỉ còn góc cần lật, cạnh đã xong.",
      },
      {
        id: 'basic-6-case-sune',
        title: 'Case: góc vàng sai định hướng (Sune)',
        body: "Mục tiêu: định hướng góc vàng bằng Sune. Thế mở bài: 3 góc vàng sai định hướng (R U2 R' U' R U' R'). Cách làm: 1) Đặt thế Sune đúng hướng. 2) Chạy R U R' U R U2 R'. Kiểm tra: cả mặt vàng hướng lên.",
        hint: "Một lần Sune là mặt vàng hoàn chỉnh.",
        setup: "R U2 R' U' R U' R'",
        moves: "R U R' U R U2 R'",
        algorithmId: 'algo-sune',
      },
      {
        id: 'basic-6-case-niklas',
        title: 'Case: 3 góc vàng bị đổi vị trí (Niklas)',
        body: "Mục tiêu: đưa 3 góc vàng về đúng nhà. Thế mở bài: 3 góc bị đổi vị trí, 1 góc đã đúng (U R U' L' U R' U' L). Cách làm: 1) Đặt góc đúng ở trước–phải (UFR). 2) Chạy Niklas U R U' L' U R' U' L đủ 2 lần (cộng 1 lần setup = bậc 3). Kiểm tra: 4 góc đúng khe, hai tầng dưới nguyên.",
        hint: "Niklas lặp đúng bậc 3 thì 4 góc về đúng nhà.",
        setup: "U R U' L' U R' U' L",
        moves: "U R U' L' U R' U' L U R U' L' U R' U' L",
      },
    ],
    tips: [
      'Đừng lo nếu góc vàng chưa hướng lên — bài 7 sẽ lật chúng.',
      'Niklas không làm hỏng hai tầng dưới nếu bạn giữ đúng hướng khối.',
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
        explanation: "Đáp án đúng: Sune là R U R' U R U2 R'. Loại R U2 R' U' R U' R' vì đó là Antisune. Loại U R U' L' U R' U' L vì đó là Niklas đổi vị trí góc. Loại R' D' R D vì đó là công thức lật góc ở bài 7.",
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
        explanation: "Đáp án đúng: Đổi vị trí các góc tầng cuối. Niklas hoán vị 3 góc tầng cuối, giữ nguyên hai tầng dưới. Loại 'Lật mặt vàng lên' vì lật góc là việc của bài 7. Loại 'Tạo chữ thập trắng' vì chữ thập trắng làm ở bài 2. Loại 'Giải tầng 2' vì tầng 2 đã xong từ bài 4.",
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
      'Bạn giữ mặt vàng ở trên, đưa từng góc sai hướng về vị trí trước–phải và lặp R\' D\' R D cho đến khi mặt vàng hướng lên. Chỉ xoay U để đổi góc, tuyệt đối không xoay cả khối.',
    objectives: [
      'Lật đúng hướng từng góc vàng bằng R\' D\' R D.',
      'Chỉ xoay U để đưa góc kế tiếp vào vị trí, không xoay cả khối.',
      'Hoàn thành khối Rubik và hiểu vì sao không được xoay cả khối.',
    ],
    steps: [
      {
        id: 'basic-7-step-1',
        title: 'Giữ vàng ở trên',
        body: "Mục tiêu: đưa góc sai hướng đầu tiên vào vị trí trước–phải. Cách làm: 1) Giữ mặt vàng ở trên (mặt U). 2) Tìm góc chưa có vàng hướng lên. 3) Xoay U đưa góc đó về trước–phải (vị trí UFR). Kiểm tra: góc sai nằm ngay trước–phải.",
        hint: "Góc sai nằm ở vị trí trước–phải, sẵn sàng lật.",
        setup: "R' U2 R U R' U R L U2 L' U' L U' L'",
      },
      {
        id: 'basic-7-step-2',
        title: 'Lật góc',
        body: "Mục tiêu: lật góc cho vàng hướng lên. Cách làm: 1) Chạy R' D' R D. 2) Đếm đủ 2 hoặc 4 lần. 3) Dừng ngay khi vàng của góc hướng lên. Cả chuỗi có bậc 6: lặp 6 lần thì về trạng thái trước khi lật. Kiểm tra: sticker vàng của góc đó hướng lên trên.",
        hint: "Sticker vàng của góc đã hướng lên, dù hai tầng dưới trông lộn xộn.",
        algorithmId: 'algo-final-corners',
        tip: 'Trong lúc lặp, hai tầng dưới có thể trông như bị phá — cứ bình tĩnh làm đủ chu kỳ.',
      },
      {
        id: 'basic-7-step-3',
        title: 'Đổi góc bằng U',
        body: "Mục tiêu: đổi sang góc kế tiếp mà không phá góc đã lật. Cách làm: 1) Chỉ xoay U. 2) Đưa góc sai kế tiếp về trước–phải. 3) Lặp R' D' R D. 4) Không xoay cả khối. Kiểm tra: cả 4 góc vàng hướng lên; xoay U là khối solved.",
        hint: "Xoay U một vòng, bốn mặt hông đồng màu.",
        tip: 'Cảnh báo lớn: xoay cả khối ở bước này sẽ làm lệch các góc đã lật.',
      },
      {
        id: 'basic-7-case-twist',
        title: 'Case: góc cuối bị twist (R\' D\' R D)',
        body: "Mục tiêu: lật góc vàng bằng chu kỳ R' D' R D. Thế mở bài: khối đã bị 1 lần R' D' R D làm lệch góc trước–phải (UFR) và hàng đáy (R' D' R D). Cách làm: 1) Chạy R' D' R D đủ 5 lần (cộng 1 lần setup = đúng bậc 6). Kiểm tra: khối về solved, cả 6 mặt đồng màu.",
        hint: "Lật xong góc thì chạy đủ chu kỳ bậc 6 để khối về.",
        setup: "R' D' R D",
        moves: "R' D' R D R' D' R D R' D' R D R' D' R D R' D' R D",
      },
      {
        id: 'basic-7-case-ua',
        title: 'Case: đổi vị trí 3 cạnh bằng U-Perm',
        body: "Mục tiêu: hoán vị 3 cạnh tầng cuối mà giữ nguyên OLL. Thế mở bài: 3 cạnh sai vị trí, mặt vàng vẫn hướng lên (R2 U R U R' U' R' U' R' U R'). Cách làm: 1) Chạy R U' R U R U R U' R' U' R2. Kiểm tra: 4 cạnh đúng vị trí, 4 góc và mặt vàng giữ nguyên.",
        hint: "U-Perm giữ nguyên mặt vàng và 4 góc, chỉ đổi 3 cạnh.",
        setup: "R2 U R U R' U' R' U' R' U R'",
        moves: "R U' R U R U R U' R' U' R2",
        algorithmId: 'algo-ua-perm',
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
        question: 'Sau khi lật xong một góc, bạn được phép xoay mặt nào để đổi góc?',
        options: ['Mặt R', 'Mặt U', 'Cả khối', 'Mặt D'],
        correctIndex: 1,
        explanation: "Đáp án đúng: Mặt U. Chỉ xoay U để đưa góc kế tiếp vào trước–phải. Loại 'Mặt R' và 'Mặt D' vì xoay R hoặc D sẽ phá góc vừa lật. Loại 'Cả khối' vì xoay cả khối làm lệch các góc đã lật.",
      },
      {
        id: 'basic-7-quiz-2',
        question: 'R\' D\' R D lặp bao nhiêu lần thì về trạng thái ban đầu?',
        options: ['2 lần', '4 lần', '6 lần', '8 lần'],
        correctIndex: 2,
        explanation: "Đáp án đúng: R' D' R D có bậc 6, lặp 6 lần thì về trạng thái trước khi lật. Loại 2 lần và 4 lần vì đó là số lần để lật xong một góc, không phải bậc của chuỗi. Loại 8 lần vì vượt quá bậc 6.",
      },
    ],
    algorithmIds: ['algo-final-corners', 'algo-ua-perm'],
    estimatedMinutes: 15,
  },
  {
    id: 'inter-1-finger-tricks',
    stage: 'intermediate',
    order: 8,
    title: 'Luyện ngón tay (Finger Tricks)',
    subtitle: 'Xoay bằng ngón, không xoay cả cổ tay',
    description:
      'Bạn học cách dùng từng ngón tay đẩy từng mặt, luyện Tay phải và Tay trái đều nhịp để xoay nhanh mà không mỏi tay.',
    objectives: [
      'Biết ngón nào đẩy U, U\', R, R\', D, D\', F.',
      'Luyện R U R\' U\' đều nhịp ít nhất 20 lần liên tiếp.',
      'Giảm số lần phải đổi cách cầm khối (regrip).',
    ],
    steps: [
      {
        id: 'inter-1-step-1',
        title: 'Bản đồ ngón tay',
        body: "Mục tiêu: biết ngón nào đẩy mặt nào. Cách làm: 1) U bằng ngón trỏ phải. 2) U' bằng ngón trỏ trái. 3) R và R' bằng cổ tay phải. 4) D và D' bằng ngón áp út. 5) F bằng ngón trỏ phải. Kiểm tra: làm từng bước chậm mà khối không bị tuột.",
        hint: "Mỗi bước xoay đúng mặt, tay không phải đổi cách cầm.",
        setup: "R U R' U'",
      },
      {
        id: 'inter-1-step-2',
        title: 'Luyện Tay phải',
        body: "Mục tiêu: luyện tay phải đều nhịp và bớt đổi cách cầm khối (regrip). Cách làm: 1) Chạy R U R' U' thật chậm. 2) Đếm 1–2–3–4 thành tiếng. 3) Tăng tốc khi đã đều. Kiểm tra: 20 lần liên tiếp không vấp, không dừng.",
        hint: "Bốn bước đều nhau như tiếng metronome.",
        algorithmId: 'algo-right-hand',
        tip: 'Dùng metronome hoặc đếm 1–2–3–4 để giữ nhịp.',
      },
      {
        id: 'inter-1-step-3',
        title: 'Luyện Tay trái',
        body: "Mục tiêu: luyện tay trái đều nhịp. Cách làm: 1) Chạy L' U' L U thật chậm. 2) Giữ nhịp đều như tay phải. 3) Không xoay cả khối. Kiểm tra: tay trái chạy 20 lần mà không cần nhìn.",
        hint: "Tay trái xoay mượt, khối vẫn giữ hướng.",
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
        explanation: "Đáp án đúng: Ngón trỏ phải. Ngón trỏ phải đẩy U, ngón trỏ trái đẩy U'. Loại 'Ngón cái phải' vì ngón cái thường giữ khối hoặc đẩy F'. Loại 'Ngón áp út trái' vì áp út dùng cho D/D'. Loại 'Cả bàn tay' vì xoay cả bàn tay là sai kỹ thuật finger trick.",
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
        explanation: "Đáp án đúng: Giảm regrip và xoay đều, nhanh hơn. Finger tricks giúp tay không phải bỏ khối để đổi thế, nhờ vậy xoay đều và mượt hơn. Loại 'Xoay thật mạnh' vì mạnh tay dễ vấp và mỏi. Loại 'Học thêm 57 công thức' vì đó là OLL, không phải mục tiêu finger trick. Loại 'Xoay cả khối nhiều hơn' vì càng xoay khối càng chậm.",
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
      'Bạn làm quen với ý tưởng ghép sẵn một cặp góc + cạnh rồi đưa cả cặp vào đúng khe, thay vì giải tầng 1 rồi tầng 2 riêng lẻ.',
    objectives: [
      'Hiểu F2L là ghép cặp góc–cạnh ngay trên tầng trên.',
      'Nhận biết 4 thế ghép cơ bản.',
      'Đưa được một cặp F2L vào đúng khe mà không phá Cross.',
    ],
    steps: [
      {
        id: 'inter-2-step-1',
        title: 'Cặp F2L là gì?',
        body: "Mục tiêu: hiểu một cặp F2L là gì. Cách làm: 1) Chọn một góc trắng. 2) Tìm cạnh không vàng cùng khe với góc. 3) Hai viên này là một cặp F2L. Ghép cặp giúp giải hai tầng đầu cùng lúc thay vì làm tầng 1 rồi tầng 2 riêng. Kiểm tra: chỉ ra được góc và cạnh của cùng một khe.",
        hint: "Góc và cạnh có chung hai màu, cùng thuộc một khe.",
        setup: "R U R'",
      },
      {
        id: 'inter-2-step-2',
        title: 'Bốn thế ghép cơ bản',
        body: "Mục tiêu: nhận ra 4 thế ghép cơ bản. Cách làm: 1) Khác màu ở mặt trên. 2) Cùng màu tách nhau. 3) Gắn sẵn nhưng sai khe. 4) Cất góc rồi ghép. Mỗi thế đều bắt đầu bằng đưa cặp về gần khe đích. Kiểm tra: gọi tên đúng thế đang có.",
        hint: "Con nhận ra thế chỉ sau vài giây nhìn.",
        algorithmId: 'algo-f2l-pair-1',
      },
      {
        id: 'inter-2-step-3',
        title: 'Thực hành 3 cặp mẫu',
        body: "Mục tiêu: luyện 3 cặp mẫu. Cách làm: 1) Chạy R U' R'. 2) Chạy R U R'. 3) Chạy F' U' F. 4) Lặp mỗi chuỗi 5 lần. Kiểm tra: tay chạy đúng chuỗi và cặp vào khe.",
        hint: "Cặp góc–cạnh vào khe mà Cross vẫn nguyên.",
        algorithmId: 'algo-f2l-pair-2',
        tip: 'Đừng học thuộc từng thế; hãy quan sát cặp đang ở đâu và đưa nó về gần khe.',
      },
      {
        id: 'inter-2-step-4',
        title: 'Cặp phía trước',
        body: "Mục tiêu: đưa cặp phía trước vào khe. Cách làm: 1) Đặt cặp ở mặt trước (mặt F). 2) Căn cặp ngay trên khe. 3) Chạy F' U' F. Kiểm tra: cặp vào đúng khe mà không phải xoay cả khối.",
        hint: "Cặp đã vào khe và mặt trắng vẫn ở dưới.",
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
        explanation: "Đáp án đúng: Một viên góc và một viên cạnh cùng khe. Cặp F2L gồm một góc và một cạnh thuộc cùng một khe ở hai tầng đầu. Loại 'Hai viên cạnh' vì hai cạnh không tạo thành cặp góc–cạnh. Loại 'Hai viên tâm' vì tâm không di chuyển. Loại 'Ba viên góc' vì mỗi khe chỉ có một góc.",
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
        explanation: "Đáp án đúng: Ghép tầng 1 và tầng 2 cùng lúc theo cặp. F2L ghép cặp góc–cạnh rồi đưa vào khe, giải hai tầng đầu cùng lúc. Loại 'Xoay cả khối nhanh hơn' vì xoay khối làm chậm. Loại 'Bỏ qua bước Cross' vì Cross vẫn phải làm trước. Loại 'Dùng 57 công thức OLL' vì OLL thuộc tầng cuối.",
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
      'Bạn tập nhìn trước cặp F2L tiếp theo trong lúc tay đang hoàn thành cặp hiện tại, giảm thời gian dừng giữa các bước.',
    objectives: [
      'Hiểu Lookahead là nhìn trước, không phải xoay nhanh hơn.',
      'Tập xoay chậm đều và không dừng tay.',
      'Tìm được cặp tiếp theo trước khi hoàn thành cặp hiện tại.',
    ],
    steps: [
      {
        id: 'inter-3-step-1',
        title: 'Chậm mà đều',
        body: "Mục tiêu: hiểu lookahead là nhìn trước. Cách làm: 1) Giảm tốc tay một chút. 2) Trong lúc tay xoay, mắt tìm cặp tiếp theo. 3) Cố không dừng tay. Kiểm tra: giải 2 cặp liền mà không dừng giữa chừng.",
        hint: "Tay chậm hơn nhưng không có khoảng dừng.",
        setup: "R U' R'",
      },
      {
        id: 'inter-3-step-2',
        title: 'Bài tập metronome',
        body: "Mục tiêu: luyện nhịp đều với metronome. Cách làm: 1) Chạy R U R' U' theo nhịp. 2) Giữ đúng một bước mỗi nhịp. 3) Thêm một cặp F2L khi đã quen. Kiểm tra: 10 nhịp liên tiếp không lệch.",
        hint: "Tiếng đếm và tiếng xoay khớp nhau.",
        algorithmId: 'algo-right-hand',
        tip: 'Đếm nhịp thành tiếng giúp bạn giữ đều hơn.',
      },
      {
        id: 'inter-3-step-3',
        title: 'Nhìn trước một bước',
        body: "Mục tiêu: nhìn trước một bước. Cách làm: 1) Làm bước cuối của cặp hiện tại. 2) Mắt tìm góc của cặp kế tiếp. 3) Chuyển tay ngay khi xong. Kiểm tra: biết cặp kế ở đâu trước khi tay dừng.",
        hint: "Con nói được vị trí cặp tiếp theo trước khi xoay xong.",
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
        explanation: "Đáp án đúng: Nhìn tìm viên tiếp theo trong lúc tay đang xoay. Mắt chạy trước tay nên không phải dừng lại để tìm cặp tiếp theo. Loại 'Xoay tay thật nhanh' vì nhanh mà dừng vẫn chậm. Loại 'Nhắm mắt xoay' vì phải nhìn mới tìm được cặp. Loại 'Học thuộc mọi công thức' vì lookahead là kỹ năng quan sát.",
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
        explanation: "Đáp án đúng: Xoay thật chậm và đều, không dừng. Cách này giúp mắt kịp quan sát và hình thành thói quen nhìn trước. Loại 'Xoay thật nhanh rồi dừng' vì dừng tay là mất lookahead. Loại 'Chỉ nhìn mặt trước' vì phải quan sát cả 4 mặt bên. Loại 'Đổi khối liên tục' vì đổi khối không luyện được lookahead.",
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
      'Bạn học cách giảm số bước thừa và số lần xoay cả khối bằng cách dùng tay trái, quan sát mặt sau và chọn hướng xoay hợp lý.',
    objectives: [
      'Nhận biết khi nào nên dùng Tay trái thay vì xoay cả khối y.',
      'Giảm các bước U/U\' thừa trước khi ghép cặp.',
      'Quan sát góc/cạnh ở mặt sau mà không cần xoay khối.',
    ],
    steps: [
      {
        id: 'inter-4-step-1',
        title: 'Đừng xoay khối quá nhiều',
        body: "Mục tiêu: bớt xoay cả khối. Cách làm: 1) Trước khi xoay cả khối, thử xoay U. 2) Đưa viên cần dùng ra trước mặt. 3) Chỉ xoay khối khi thật cần. Xoay cả khối tốn thời gian và dễ mất dấu viên. Kiểm tra: một lần giải dùng ít lần xoay khối hơn lần trước.",
        hint: "Con đếm được số lần xoay khối giảm xuống.",
        setup: "F' U F",
      },
      {
        id: 'inter-4-step-2',
        title: 'Tay trái thay thế',
        body: "Mục tiêu: dùng tay trái thay vì xoay khối. Cách làm: 1) Khi cặp ở bên trái, đừng xoay khối. 2) Chạy L' U' L U. 3) Giữ mạch giải. Kiểm tra: cặp bên trái vào khe mà không xoay khối.",
        hint: "Cặp bên trái được giải bằng tay trái.",
        algorithmId: 'algo-left-hand',
        tip: 'Tay trái không yếu hơn tay phải — chỉ cần luyện.',
      },
      {
        id: 'inter-4-step-3',
        title: 'Nhìn mặt sau',
        body: "Mục tiêu: quan sát mặt sau mà không xoay khối. Cách làm: 1) Nghiêng nhẹ khối. 2) Dùng ngón tay cảm nhận viên ở mặt sau (mặt B). 3) Đoán màu rồi kiểm tra. Kiểm tra: biết viên mặt sau là gì mà không xoay cả khối.",
        hint: "Con đoán đúng màu viên ở mặt sau.",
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
        explanation: "Đáp án đúng: Dùng Tay trái L' U' L U. Cách này giúp tránh xoay cả khối và giữ mạch giải. Loại 'Xoay cả khối y rồi làm Tay phải' vì xoay khối tốn thời gian. Loại 'Tháo viên ra' vì tháo khối là hỏng khối. Loại 'Xoay mặt sau liên tục' vì xoay mặt sau không đưa cặp vào khe.",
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
        explanation: "Đáp án đúng: Mất thời gian và dễ mất dấu viên. Mỗi lần xoay khối là thêm một động tác thừa và dễ nhìn nhầm viên. Loại 'Khối tự giải' vì không có chuyện tự giải. Loại 'Tăng số sao' vì sao là điểm học tập, không liên quan. Loại 'Không ảnh hưởng gì' vì xoay khối làm chậm và dễ sai.",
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
      'Bạn học 5 lỗi phổ biến khi giải Rubik: xoay cả khối ở bước cuối, dùng ngón sai, không nhìn đủ 4 cạnh Cross, đổi góc nhìn quá nhiều ở F2L và bỏ qua 15 giây Inspection.',
    objectives: [
      'Nhận ra lỗi xoay cả khối khi lật góc cuối.',
      'Biết cách dùng ngón phù hợp để tránh vấp khối.',
      'Lập kế hoạch Cross trong 15 giây Inspection.',
    ],
    steps: [
      {
        id: 'inter-5-step-1',
        title: 'Lỗi 1: xoay cả khối khi lật góc',
        body: "Mục tiêu: tránh lỗi xoay cả khối khi lật góc. Cách làm: 1) Ở bước R' D' R D, chỉ xoay U giữa các góc. 2) Không xoay R, L, F, B tùy tiện. 3) Không xoay cả khối. Kiểm tra: các góc đã lật vẫn vàng hướng lên.",
        hint: "Góc đã lật không bị lệch khi đổi góc.",
        algorithmId: 'algo-final-corners',
      },
      {
        id: 'inter-5-step-2',
        title: 'Lỗi 2: dùng ngón sai',
        body: "Mục tiêu: dùng ngón đúng để không vấp. Cách làm: 1) U bằng ngón trỏ phải. 2) U' bằng ngón trỏ trái. 3) Không xoay U bằng cả cổ tay. Kiểm tra: U và U' chạy nhanh mà khối không lệch.",
        hint: "Mặt trên xoay gọn bằng một ngón.",
        algorithmId: 'algo-right-hand',
      },
      {
        id: 'inter-5-step-3',
        title: 'Lỗi 3–5: Cross, F2L và Inspection',
        body: "Mục tiêu: sửa 3 lỗi còn lại. Cách làm: 1) Nhìn đủ 4 cạnh trắng trước khi làm Cross. 2) Hạn chế xoay khối ở F2L. 3) Dùng 15 giây Inspection để lập kế hoạch. Kiểm tra: Cross xong trong 8 bước và ít xoay khối.",
        hint: "Con lập được kế hoạch Cross trước khi bấm giờ.",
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
        explanation: "Đáp án đúng: Mặt U. Chỉ xoay U để đổi góc trong lúc lật bằng R' D' R D. Loại 'Mặt R' và 'Mặt F' vì xoay R hoặc F sẽ phá góc vừa lật. Loại 'Cả khối' vì xoay khối làm lệch các góc đã lật.",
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
        explanation: "Đáp án đúng: Quan sát và lên kế hoạch Cross. 15 giây Inspection là lúc nhìn khối và tính trước các bước Cross. Loại 'Nghỉ tay' vì đó không phải mục đích. Loại 'Xoay thử thật nhanh' vì Inspection không được xoay. Loại 'Đếm số sao' vì sao không liên quan.",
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
      'Bạn hiểu bức tranh tổng thể của CFOP: Cross, F2L, OLL, PLL, so sánh với phương pháp cơ bản và biết mục tiêu thời gian cho từng bước.',
    objectives: [
      'Giải thích được 4 chữ cái C–F–O–P.',
      'So sánh CFOP với phương pháp giải từng tầng.',
      'Biết phân bổ thời gian mục tiêu cho mốc Sub-30.',
    ],
    steps: [
      {
        id: 'adv-1-step-1',
        title: 'Bốn bước của CFOP',
        body: "Mục tiêu: nhớ 4 bước của CFOP. Cách làm: 1) C = Cross (chữ thập). 2) F = F2L (hai tầng đầu). 3) O = OLL (định hướng tầng cuối). 4) P = PLL (hoán vị tầng cuối). Kiểm tra: đọc đúng 4 chữ theo thứ tự.",
        hint: "Con đọc C–F–O–P không cần nhìn giấy.",
        algorithmId: 'algo-right-hand',
      },
      {
        id: 'adv-1-step-2',
        title: 'So với phương pháp cơ bản',
        body: "Mục tiêu: so CFOP với cách giải từng tầng. Cách làm: 1) Cách cơ bản giải tầng 1 rồi tầng 2 riêng. 2) CFOP ghép cặp F2L ngay từ đầu. 3) Tầng cuối dùng công thức OLL và PLL. Kiểm tra: nói được một điểm CFOP nhanh hơn.",
        hint: "Con giải thích được vì sao CFOP ít bước hơn.",
      },
      {
        id: 'adv-1-step-3',
        title: 'Mốc Sub-30',
        body: "Mục tiêu: biết mốc thời gian Sub-30. Cách làm: 1) Cross 4 giây. 2) F2L 16 giây. 3) OLL 5 giây. 4) PLL 5 giây. Kiểm tra: cộng lại đúng 30 giây và biết mình đang chậm ở bước nào.",
        hint: "Con biết bước nào của mình đang chậm nhất.",
        algorithmId: 'algo-sune',
        tip: 'Đừng học hết 57 OLL/21 PLL; bắt đầu với 2-Look OLL và 2-Look PLL.',
      },
    ],
    tips: [
      'CFOP không bắt buộc phải học thuộc tất cả ngay.',
      'Bạn có thể dùng phương pháp cơ bản đến khi thoải mái rồi mới nâng cấp.',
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
        explanation: "Đáp án đúng: Orientation of the Last Layer (định hướng tầng cuối). O là OLL, bước làm cả mặt vàng cùng màu. Loại 'Open the cube' và 'Only one layer' vì không phải thuật ngữ CFOP. Loại 'Orange face' vì màu cam chỉ là một màu, không phải bước giải.",
      },
      {
        id: 'adv-1-quiz-2',
        question: 'Thứ tự đúng của CFOP là gì?',
        options: ['F2L → Cross → PLL → OLL', 'Cross → F2L → OLL → PLL', 'OLL → PLL → Cross → F2L', 'Cross → OLL → F2L → PLL'],
        correctIndex: 1,
        explanation: "Đáp án đúng: CFOP đi theo thứ tự Cross → F2L → OLL → PLL. Loại 'F2L → Cross → PLL → OLL' vì Cross phải làm trước F2L. Loại 'OLL → PLL → Cross → F2L' vì tầng cuối làm sau cùng. Loại 'Cross → OLL → F2L → PLL' vì F2L phải xong trước OLL.",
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
      'Bạn học cách giải chữ thập trắng trực tiếp ở mặt D trong tối đa 8 bước, không cần làm Bông hoa cúc và không lật khối, tận dụng 15 giây Inspection.',
    objectives: [
      'Lập kế hoạch Cross trực tiếp ở mặt D trong Inspection.',
      'Giải Cross trong tối đa 8 bước cho các thế phổ biến.',
      'Giữ khối ở hướng chuẩn, không xoay cả khối.',
    ],
    steps: [
      {
        id: 'adv-2-step-1',
        title: 'Nhìn thẳng vào mặt D',
        body: "Mục tiêu: nhìn thẳng vào mặt dưới (mặt D) để lập kế hoạch. Cách làm: 1) Trong 15 giây Inspection, tìm 4 cạnh trắng. 2) Tưởng tượng đường đi của từng cạnh xuống mặt dưới. 3) Không cần đưa lên tâm vàng. Kiểm tra: nói được bước đầu tiên trước khi xoay.",
        hint: "Con có kế hoạch cho ít nhất 2 cạnh trắng.",
        setup: "U L U' F",
      },
      {
        id: 'adv-2-step-2',
        title: 'Đưa từng cạnh xuống',
        body: "Mục tiêu: đưa từng cạnh trắng xuống đúng khe. Cách làm: 1) Chọn cạnh cần ít bước nhất. 2) Dùng bước 90° hoặc 180°. 3) Đưa cạnh xuống mặt dưới (mặt D). 4) Làm tiếp 3 cạnh còn lại. Cả Cross lý tưởng dưới 8 bước. Kiểm tra: mỗi cạnh chỉ mất 1–3 bước.",
        hint: "Cả Cross xong trong tối đa 8 bước.",
        algorithmId: 'algo-cross-flip',
        tip: 'Mỗi cạnh chỉ nên mất 1–3 bước; cả Cross lý tưởng dưới 8 bước.',
      },
      {
        id: 'adv-2-step-3',
        title: 'Kiểm tra màu hông',
        body: "Mục tiêu: kiểm tra màu hông của Cross. Cách làm: 1) Nhìn 4 màu hông của chữ thập. 2) So với 4 tâm bên cạnh. 3) Dùng bước 180° để chỉnh nếu lệch. Kiểm tra: 4 màu hông khớp 4 tâm.",
        hint: "Chữ thập trắng đúng màu ở cả 4 cạnh.",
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
        explanation: "Đáp án đúng: Tối đa 8 bước. Cross nâng cao hướng đến mức này, lý tưởng là 4–6 bước. Loại 'Tối đa 2 bước' vì quá ít cho 4 cạnh. Loại 'Tối đa 20 bước' vì quá nhiều, mất lợi thế. Loại 'Không giới hạn' vì mục tiêu là có giới hạn số bước.",
      },
      {
        id: 'adv-2-quiz-2',
        question: 'Cross nâng cao giải trực tiếp ở mặt nào?',
        options: ['Mặt U', 'Mặt D', 'Mặt F', 'Mặt B'],
        correctIndex: 1,
        explanation: "Đáp án đúng: Mặt D. Cross trắng được giải trực tiếp ở mặt dưới, không cần Bông hoa cúc ở mặt trên. Loại 'Mặt U' vì đó là nơi làm Bông hoa cúc ở cách cơ bản. Loại 'Mặt F' và 'Mặt B' vì Cross không nằm ở mặt bên.",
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
      'Bạn học 2-Look OLL: bước 1 tạo chữ thập vàng bằng 3 công thức, bước 2 định hướng 7 thế góc bằng Sune, Antisune, H, Pi, U, T, L.',
    objectives: [
      'Nhận diện nhanh thế chữ thập vàng: Chấm, Chữ L, Thanh ngang.',
      'Nhận diện 7 thế góc của 2-Look OLL.',
      'Thực hiện đúng 10 công thức và hiểu chúng giữ nguyên F2L.',
    ],
    steps: [
      {
        id: 'adv-3-step-1',
        title: 'Bước 1 — Chữ thập vàng',
        body: "Mục tiêu: tạo chữ thập vàng ở bước 1. Cách làm: 1) Thanh ngang: chạy F R U R' U' F'. 2) Chữ L: chạy f R U R' U' f'. 3) Chấm: ghép cả hai công thức. 2-Look OLL có 2 bước: bước 1 tạo chữ thập vàng, bước 2 định hướng góc. Kiểm tra: 4 cạnh vàng hướng lên mặt trên (mặt U).",
        hint: "Mặt trên có chữ thập vàng, F2L vẫn nguyên.",
        algorithmId: 'algo-yellow-cross',
        tip: 'Luôn đặt đúng hướng hình trước khi chạy công thức.',
      },
      {
        id: 'adv-3-step-2',
        title: 'Bước 1 — Hai thế còn lại',
        body: "Mục tiêu: dùng đúng công thức cho chữ L và Chấm. Cách làm: 1) Chữ L đặt ở khoảng 3–6 giờ (trước–phải). 2) Chữ L chạy f R U R' U' f' để ra thẳng chữ thập vàng. 3) Chấm chạy công thức thanh ngang (F R U R' U' F') rồi công thức chữ L (f R U R' U' f'). Kiểm tra: không dùng nhầm công thức thanh ngang cho chữ L.",
        hint: "Chữ L đặt ở 3–6 giờ biến thành chữ thập vàng chỉ sau một công thức f R U R' U' f'.",
        algorithmId: 'algo-oll-cross-l',
      },
      {
        id: 'adv-3-step-3',
        title: 'Bước 2 — 7 thế góc',
        body: "Mục tiêu: định hướng 7 thế góc. Cách làm: 1) Nhìn các ô vàng trên mặt trên (mặt U). 2) Chọn đúng một trong Sune, Antisune, H, Pi, U, T, L. 3) Chạy công thức đó. Kiểm tra: cả mặt trên đều vàng.",
        hint: "Toàn bộ mặt trên vàng sau tối đa 2 lần nhìn.",
        algorithmId: 'algo-sune',
      },
      {
        id: 'adv-3-step-4',
        title: 'Luyện nhận diện',
        body: "Mục tiêu: luyện nhận diện nhanh. Cách làm: 1) Drill từng công thức 5–10 lần. 2) Trộn ngẫu nhiên các thế. 3) Nhìn ra thế trong 1–2 giây. Kiểm tra: gọi đúng tên thế trước khi chạy.",
        hint: "Con nhận ra thế trong 1–2 giây.",
        algorithmId: 'algo-oll-cross-dot',
        tip: 'Không cần học 57 OLL; 10 công thức của 2-Look OLL là đủ cho MVP.',
      },
      {
        id: 'adv-3-case-antisune',
        title: 'Case: OLL thế Antisune',
        body: "Mục tiêu: định hướng góc vàng bằng Antisune. Thế mở bài: 3 góc vàng sai hướng theo thế đối xứng của Sune. Cách làm: 1) Đặt đúng thế Antisune. 2) Chạy R U2 R' U' R U' R'. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "Một lần R U2 R' U' R U' R' là mặt vàng hoàn chỉnh.",
        algorithmId: 'algo-antisune',
      },
      {
        id: 'adv-3-case-oll-h',
        title: 'Case: OLL thế H',
        body: "Mục tiêu: định hướng cả bốn góc vàng bằng OLL H. Thế mở bài: hai cặp góc đối xứng cùng sai hướng. Cách làm: 1) Nhận diện thế H. 2) Chạy R U2 R' U' R U R' U' R U' R'. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "Nhận ra thế H rồi chạy đúng chuỗi R U2 R'.",
        algorithmId: 'algo-oll-h',
      },
      {
        id: 'adv-3-case-oll-pi',
        title: 'Case: OLL thế Pi',
        body: "Mục tiêu: định hướng bốn góc vàng bằng OLL Pi. Thế mở bài: các ô vàng xếp thành hình chữ Pi. Cách làm: 1) Nhận diện thế Pi. 2) Chạy R U2 R2 U' R2 U' R2 U2 R. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "Chuỗi R2 lặp đều tay, nhớ U2 ở hai đầu.",
        algorithmId: 'algo-oll-pi',
      },
      {
        id: 'adv-3-case-oll-u',
        title: 'Case: OLL thế U',
        body: "Mục tiêu: định hướng góc vàng bằng OLL U. Thế mở bài: hai góc sau đã vàng, hai góc trước tạo hình chữ U. Cách làm: 1) Đặt đèn pha phía trước. 2) Chạy R2 D R' U2 R D' R' U2 R'. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "D và D' chỉ đưa góc xuống rồi trả lên.",
        algorithmId: 'algo-oll-u',
      },
      {
        id: 'adv-3-case-oll-t',
        title: 'Case: OLL thế T',
        body: "Mục tiêu: định hướng góc vàng bằng OLL T. Thế mở bài: một hàng ô vàng nằm giữa, hai góc bên sai hướng. Cách làm: 1) Nhận diện thế T. 2) Chạy r U R' U' r' F R F'. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "r là xoay rộng cả hai lớp bên phải.",
        algorithmId: 'algo-oll-t',
      },
      {
        id: 'adv-3-case-oll-l',
        title: 'Case: OLL thế L',
        body: "Mục tiêu: định hướng góc vàng bằng OLL L. Thế mở bài: các ô vàng tạo hình chữ L, cần dùng xoay rộng r. Cách làm: 1) Nhận diện thế L. 2) Chạy F' r U R' U' r' F R. Kiểm tra: cả mặt vàng hướng lên, F2L nguyên.",
        hint: "Mở bằng F' rồi đóng bằng F R.",
        algorithmId: 'algo-oll-l',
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
        explanation: "Đáp án đúng: 2-Look OLL gồm 2 bước: tạo chữ thập vàng rồi định hướng các góc. Loại '1 bước' vì phải làm hai lần nhìn. Loại '3 bước' và '4 bước' vì 2-Look chỉ có hai bước.",
      },
      {
        id: 'adv-3-quiz-2',
        question: 'Công thức nào dùng cho thế chữ L ở bước 1?',
        options: ["F R U R' U' F'", "f R U R' U' f'", "R U R' U R U2 R'", "M2 U M2 U2 M2 U M2"],
        correctIndex: 1,
        explanation: "Đáp án đúng: thế chữ L dùng f R U R' U' f'. Loại F R U R' U' F' vì đó là công thức thanh ngang. Loại R U R' U R U2 R' vì đó là Sune cho góc. Loại M2 U M2 U2 M2 U M2 vì đó là H-Perm xếp cạnh.",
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
      'Bạn học 2-Look PLL: bước 1 đưa góc về đúng chỗ bằng T-Perm hoặc Y-Perm, bước 2 đưa cạnh về đúng chỗ bằng Ua, Ub, H hoặc Z-Perm.',
    objectives: [
      'Nhận diện "đèn pha" — hai góc cùng màu trên một mặt bên.',
      'Chọn T-Perm hoặc Y-Perm để xếp góc tầng cuối.',
      'Chọn Ua, Ub, H hoặc Z-Perm để xếp cạnh tầng cuối.',
    ],
    steps: [
      {
        id: 'adv-4-step-1',
        title: 'Tìm đèn pha',
        body: "Mục tiêu: tìm đèn pha. Cách làm: 1) Nhìn 4 mặt bên của tầng cuối. 2) Tìm hai góc kề cùng màu hướng ra ngoài. 3) Đặt đèn pha bên trái. Kiểm tra: chỉ đúng cặp đèn pha.",
        hint: "Con tìm được đèn pha trong vài giây.",
        setup: "F R U' R' U R U R2 F' R U R U' R'",
        tip: 'Không có đèn pha thì dùng Y-Perm để tạo ra đèn pha.',
      },
      {
        id: 'adv-4-step-2',
        title: 'Bước 1 — Xếp góc',
        body: "Mục tiêu: xếp 4 góc tầng cuối. Cách làm: 1) Có đèn pha: chạy T-Perm. 2) Không có đèn pha: chạy Y-Perm. 3) Xoay U kiểm tra. Kiểm tra: 4 góc đúng vị trí và vàng vẫn hướng lên.",
        hint: "Bốn góc đứng đúng chỗ, chỉ còn cạnh.",
        algorithmId: 'algo-t-perm',
        tip: 'Chỉ cần góc đúng vị trí; màu vàng đã hướng lên từ OLL.',
      },
      {
        id: 'adv-4-step-3',
        title: 'Bước 2 — Xếp cạnh',
        body: "Mục tiêu: xếp 4 cạnh tầng cuối. Cách làm: 1) Ba cạnh xoay vòng: chạy Ua hoặc Ub-Perm. 2) Hai cặp đối diện: chạy H-Perm. 3) Hai cặp kề: chạy Z-Perm. Kiểm tra: 4 cạnh đúng vị trí.",
        hint: "Chỉ còn một bước xoay U cuối cùng.",
        algorithmId: 'algo-ua-perm',
      },
      {
        id: 'adv-4-step-4',
        title: 'Hoàn thành',
        body: "Mục tiêu: hoàn thành khối. Cách làm: 1) Xoay U cho 4 mặt hông đồng màu. 2) Luyện thêm Y, Ub, H, Z-Perm. 3) Ghép hai bước thành chuỗi. Kiểm tra: cả 6 mặt đồng màu.",
        hint: "Khối đã giải, không còn viên nào sai.",
        algorithmId: 'algo-h-perm',
        tip: '2-Look PLL chỉ cần 6 công thức, không cần học đủ 21 PLL.',
      },
      {
        id: 'adv-4-case-y-perm',
        title: 'Case: PLL góc chéo — Y-Perm',
        body: "Mục tiêu: đổi hai góc chéo ở tầng cuối bằng Y-Perm. Thế mở bài: không có đèn pha, các góc cần hoán vị chéo. Cách làm: 1) Nhận diện không có đèn pha. 2) Chạy F R U' R' U' R U R' F' R U R' U' R' F R F'. Kiểm tra: bốn góc đúng vị trí, F2L nguyên.",
        hint: "Không có đèn pha thì dùng Y-Perm để tạo đèn pha.",
        algorithmId: 'algo-y-perm',
      },
      {
        id: 'adv-4-case-ub-perm',
        title: 'Case: PLL cạnh — Ub-Perm',
        body: "Mục tiêu: xoay vòng ba cạnh tầng cuối bằng Ub-Perm. Thế mở bài: bốn góc đã đúng vị trí, ba cạnh xoay theo chiều kim đồng hồ. Cách làm: 1) Nhận diện hướng xoay của ba cạnh. 2) Chạy R2 U R U R' U' R' U' R' U R'. Kiểm tra: bốn cạnh đúng vị trí, F2L nguyên.",
        hint: "Ub-Perm xếp cạnh theo chiều kim đồng hồ.",
        algorithmId: 'algo-ub-perm',
      },
      {
        id: 'adv-4-case-z-perm',
        title: 'Case: PLL cạnh — Z-Perm',
        body: "Mục tiêu: đổi hai cặp cạnh kề bằng Z-Perm. Thế mở bài: bốn góc đã đúng, hai cặp cạnh kề bị đổi chỗ. Cách làm: 1) Nhận diện hai cặp cạnh kề. 2) Chạy M2 U M2 U M' U2 M2 U2 M' U2. Kiểm tra: bốn cạnh đúng vị trí, F2L nguyên.",
        hint: "Luyện riêng M' và U2 trước khi ghép cả chuỗi.",
        algorithmId: 'algo-z-perm',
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
        explanation: "Đáp án đúng: Hai góc kề cùng màu trên một mặt bên. Đèn pha nằm ở tầng cuối, nhìn thấy khi hai góc kề hướng cùng màu ra một mặt bên. Loại 'Hai cạnh đối diện cùng màu' vì đó là mô tả cạnh, không phải góc. Loại 'Tâm vàng ở giữa' vì tâm luôn ở giữa. Loại 'Một góc bị lật' vì góc lật thuộc OLL, không phải đèn pha.",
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
        explanation: "Đáp án đúng: Ua, Ub, H và Z-Perm. Bước 2 xếp cạnh dùng các công thức này. Loại 'Sune và Antisune' vì đó là OLL. Loại 'T-Perm và Y-Perm' vì đó là bước 1 xếp góc. Loại R U R' U' vì đó là Tay phải, không xếp cạnh tầng cuối.",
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

/**
 * Demo theo bước. Thế mở bài lấy theo thứ tự: `step.setup` (field bổ sung của
 * CurriculumStep) thắng; nếu thiếu thì text/moves step dùng '' và algorithm step
 * dùng `algorithm.setupMoves` (pattern f2l-pair hiện có).
 */
export function getStepDemo(lesson: Lesson, stepIndex: number): StepDemo {
  if (lesson.steps.length === 0) {
    return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false };
  }
  const i = Math.max(0, Math.min(Math.trunc(stepIndex) || 0, lesson.steps.length - 1));
  const step = lesson.steps[i];
  if (!step) return { notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false };
  const stepSetup = (step as CurriculumStep).setup ?? '';
  if (step.moves?.trim()) {
    const algo = step.algorithmId ? (getAlgorithmById(step.algorithmId) ?? null) : null;
    return {
      notation: step.moves,
      setupMoves: stepSetup || algo?.setupMoves || '',
      algorithm: algo,
      hasExplicitMoves: parseMoves(step.moves).length > 0,
    };
  }
  const algo = step.algorithmId ? getAlgorithmById(step.algorithmId) : undefined;
  if (algo) {
    return {
      notation: algo.notation,
      setupMoves: stepSetup || algo.setupMoves,
      algorithm: algo,
      hasExplicitMoves: parseMoves(algo.notation).length > 0,
    };
  }
  return { notation: '', setupMoves: stepSetup, algorithm: null, hasExplicitMoves: false }; // TEXT step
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
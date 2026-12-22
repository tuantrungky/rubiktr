/**
 * shared/glossary.ts
 *
 * Từ điển thuật ngữ Rubik thân thiện với trẻ em Việt Nam.
 * Mỗi mục có: thuật ngữ, từ tiếng Anh (nếu có), định nghĩa ngắn, giải thích
 * đầy đủ và một ví dụ cụ thể. Dữ liệu thuần, không phụ thuộc DOM.
 */

import type { GlossaryTerm } from './types.ts';

export const GLOSSARY: readonly GlossaryTerm[] = [
  {
    term: 'Rubik 3x3',
    english: '3x3 cube',
    aliases: ['khối Rubik', 'khối lập phương'],
    short: 'Khối lập phương 6 mặt, mỗi mặt 3x3 ô màu.',
    definition:
      'Khối Rubik 3x3 có 6 mặt, mỗi mặt gồm 9 ô màu. Có 6 viên tâm cố định, 12 viên cạnh (2 màu) và 8 viên góc (3 màu).',
    example: 'Khối Rubik tiêu chuẩn có 54 ô màu và 26 viên có thể xoay quanh lõi.',
  },
  {
    term: 'Mặt',
    english: 'Face',
    aliases: ['U', 'D', 'L', 'R', 'F', 'B'],
    short: 'Một trong 6 phía của khối: Trên, Dưới, Trái, Phải, Trước, Sau.',
    definition:
      'Sáu mặt được ký hiệu U (Up – trên), D (Down – dưới), L (Left – trái), R (Right – phải), F (Front – trước), B (Back – sau).',
    example: 'Mặt U là mặt vàng khi khối ở hướng chuẩn; mặt D là mặt trắng.',
  },
  {
    term: 'Tâm',
    english: 'Center',
    aliases: ['viên tâm', 'center piece'],
    short: 'Viên có 1 màu ở giữa mỗi mặt, không bao giờ đổi vị trí tương đối.',
    definition:
      'Sáu viên tâm nằm ở giữa mỗi mặt. Chúng cố định và quyết định màu của mặt đó, nên ta dùng màu tâm để nhận biết mặt.',
    example: 'Tâm vàng luôn đối diện tâm trắng, tâm đỏ đối diện tâm cam.',
  },
  {
    term: 'Cạnh',
    english: 'Edge',
    aliases: ['viên cạnh'],
    short: 'Viên có 2 màu, nằm giữa hai góc trên một cạnh của khối.',
    definition:
      'Có 12 viên cạnh, mỗi viên có 2 màu. Cạnh nằm ở đường biên giữa hai mặt và cần được đưa về đúng cặp màu.',
    example: 'Cạnh trắng–xanh lá thuộc mặt trắng và mặt xanh lá.',
  },
  {
    term: 'Góc',
    english: 'Corner',
    aliases: ['viên góc'],
    short: 'Viên có 3 màu, nằm ở góc của khối.',
    definition:
      'Có 8 viên góc, mỗi viên có 3 màu. Góc chỉ đúng khi cả 3 màu hướng về đúng 3 mặt.',
    example: 'Góc trắng–đỏ–xanh lá nằm giữa ba mặt trắng, đỏ và xanh lá.',
  },
  {
    term: 'Ký hiệu xoay',
    english: 'Move notation',
    aliases: ['notation', 'công thức'],
    short: 'Cách viết tắt các bước xoay, ví dụ R, U\', F2.',
    definition:
      'Chữ cái là mặt cần xoay. Dấu \' nghĩa là xoay ngược chiều kim đồng hồ (nhìn thẳng vào mặt đó). Số 2 nghĩa là xoay 180°.',
    example: 'R = xoay mặt phải 90° thuận; R\' = xoay ngược; R2 = xoay 180°.',
  },
  {
    term: 'R / R\' / R2',
    english: 'R move family',
    short: 'Xoay mặt phải 90° thuận, 90° ngược hoặc 180°.',
    definition:
      'R là xoay mặt phải theo chiều kim đồng hồ khi nhìn từ bên phải. R\' là ngược lại. R2 là xoay nửa vòng, hai lần R.',
    example: 'R U R\' U\' là chuỗi bốn bước quen thuộc gọi là Tay phải.',
  },
  {
    term: 'M / E / S',
    english: 'Slice moves',
    aliases: ['lát giữa', 'slice'],
    short: 'Xoay lớp giữa theo hướng của L, D, F.',
    definition:
      'M xoay lát giữa đứng theo hướng mặt L; E xoay lát giữa ngang theo hướng mặt D; S xoay lát giữa trước-sau theo hướng mặt F.',
    example: 'H-Perm dùng M2 U M2 U2 M2 U M2 để hoán đổi các cạnh tầng cuối.',
  },
  {
    term: 'Xoay rộng',
    english: 'Wide move',
    aliases: ['r', 'l', 'u', 'd', 'f', 'b', 'Rw'],
    short: 'Xoay 2 lớp cùng lúc, ví dụ r = R + M.',
    definition:
      'Chữ thường r, l, u, d, f, b là xoay rộng: xoay mặt tương ứng cùng lớp giữa bên trong. Có thể viết Rw, Lw… với ý nghĩa tương đương.',
    example: 'r U R\' U\' r\' F R F\' là một công thức OLL dùng xoay rộng.',
  },
  {
    term: 'Xoay cả khối',
    english: 'Cube rotation',
    aliases: ['x', 'y', 'z'],
    short: 'Xoay toàn bộ khối để đổi góc nhìn, không đổi trạng thái giải.',
    definition:
      'x xoay cả khối theo hướng R, y theo hướng U, z theo hướng F. Xoay cả khối không làm hỏng khối, chỉ đổi mặt nào đang hướng về mình.',
    example: 'y đưa mặt trước thành mặt phải; x đưa mặt trên thành mặt trước.',
  },
  {
    term: 'Scramble',
    english: 'Scramble',
    aliases: ['tráo khối'],
    short: 'Chuỗi 20 bước ngẫu nhiên chuẩn để mọi người thi cùng một thế khối.',
    definition:
      'Scramble là chuỗi bước xoay ngẫu nhiên có kiểm soát (thường 20 bước, không xoay cùng trục liên tiếp) dùng trước khi bấm giờ.',
    example: 'Một scramble hợp lệ: R U2 F\' L D2 B R\' U F2 … (đủ 20 bước).',
  },
  {
    term: 'Algorithm',
    english: 'Algorithm',
    aliases: ['công thức', 'thuật toán'],
    short: 'Một chuỗi bước xoay đã học thuộc để giải một thế cụ thể.',
    definition:
      'Algorithm là công thức cố định, ví dụ Sune hoặc T-Perm. Trong app, mỗi công thức có chuỗi bước, cách setup thế và bài kiểm tra tự động.',
    example: 'Sune: R U R\' U R U2 R\'.',
  },
  {
    term: 'Trigger',
    english: 'Trigger',
    aliases: ['Tay phải', 'Tay trái', 'sexy move'],
    short: 'Cụm 4 bước ngắn dễ xoay nhanh, ví dụ R U R\' U\'.',
    definition:
      'Trigger là nhóm bước ngắn được lặp đi lặp lại trong nhiều công thức. Tay phải là R U R\' U\'; Tay trái là L\' U\' L U.',
    example: 'Lặp R U R\' U\' 6 lần sẽ đưa khối về trạng thái ban đầu.',
  },
  {
    term: 'Finger Tricks',
    english: 'Finger tricks',
    aliases: ['luyện ngón', 'ngón tay'],
    short: 'Dùng từng ngón tay đẩy mặt thay vì xoay cả cổ tay.',
    definition:
      'Finger Tricks là kỹ thuật dùng ngón trỏ, ngón giữa, ngón áp út để đẩy các mặt U, D, F… giúp xoay nhanh và đều hơn.',
    example: 'Đẩy U bằng ngón trỏ phải, U\' bằng ngón trỏ trái.',
  },
  {
    term: 'Lookahead',
    english: 'Lookahead',
    aliases: ['nhìn trước'],
    short: 'Mắt tìm cặp tiếp theo trong lúc tay đang xoay cặp hiện tại.',
    definition:
      'Lookahead là kỹ năng quan sát trước: không dừng tay để tìm viên tiếp theo mà để mắt dẫn đường, giúp giảm thời gian dừng.',
    example: 'Khi đang tra cặp F2L đầu tiên, mắt đã nhìn cạnh của cặp thứ hai.',
  },
  {
    term: 'Inspection',
    english: 'Inspection',
    aliases: ['quan sát', '15 giây'],
    short: '15 giây quan sát khối trước khi bắt đầu bấm giờ.',
    definition:
      'Trong thi đấu WCA, người giải có 15 giây xem khối trước khi bấm giờ. Dùng thời gian này để lên kế hoạch Cross hoặc bước đầu tiên.',
    example: 'Nhìn 4 cạnh trắng và chọn cách làm Cross ngắn nhất trong 15 giây.',
  },
  {
    term: '+2',
    english: 'Plus two',
    aliases: ['cộng 2 giây', 'phạt 2 giây'],
    short: 'Bị cộng 2 giây khi khối lệch một bước 90°.',
    definition:
      'Nếu khi dừng đồng hồ khối chỉ lệch một góc hoặc một lớp khoảng 45°–90°, lượt giải bị cộng 2 giây vào thời gian.',
    example: 'Thời gian 30.00 giây bị +2 sẽ thành 32.00 giây.',
  },
  {
    term: 'DNF',
    english: 'Did Not Finish',
    aliases: ['không hoàn thành'],
    short: 'Lượt giải không hợp lệ vì chưa giải xong hoặc lỗi quá nặng.',
    definition:
      'DNF (Did Not Finish) là lượt không được tính thành tích, ví dụ chưa giải xong khi dừng đồng hồ hoặc khối lệch quá mức cho phép.',
    example: 'Trong Ao5, một DNF bị coi là lượt chậm nhất và bị loại; hai DNF thì cả average là DNF.',
  },
  {
    term: 'Best',
    english: 'Best',
    aliases: ['thành tích tốt nhất', 'PB'],
    short: 'Thời gian hợp lệ nhỏ nhất trong lịch sử lượt giải.',
    definition:
      'Best là lượt giải nhanh nhất không bị DNF, đã tính +2 nếu có. Đây là kỷ lục cá nhân (PB) của bạn.',
    example: 'Các lượt 40s, 35s, 32s có Best = 32s.',
  },
  {
    term: 'Mean',
    english: 'Mean',
    aliases: ['trung bình'],
    short: 'Trung bình cộng của tất cả lượt giải.',
    definition:
      'Mean là tổng thời gian chia cho số lượt. Nếu có bất kỳ DNF nào thì Mean cũng là DNF (không tính được).',
    example: 'Ba lượt 30s, 40s, 50s có Mean = 40s.',
  },
  {
    term: 'Ao5',
    english: 'Average of 5',
    aliases: ['trung bình 5'],
    short: 'Trung bình 5 lượt gần nhất sau khi bỏ lượt nhanh nhất và chậm nhất.',
    definition:
      'Ao5 lấy 5 lượt gần nhất, bỏ 1 nhanh nhất và 1 chậm nhất, rồi lấy trung bình 3 lượt còn lại. Cần đủ 5 lượt mới tính được.',
    example: '5 lượt 30, 32, 34, 36, 40 → bỏ 30 và 40 → Ao5 = (32+34+36)/3 = 34 giây.',
  },
  {
    term: 'Ao12',
    english: 'Average of 12',
    aliases: ['trung bình 12'],
    short: 'Trung bình 12 lượt gần nhất sau khi bỏ lượt nhanh nhất và chậm nhất.',
    definition:
      'Ao12 giống Ao5 nhưng lấy 12 lượt gần nhất, bỏ 1 nhanh nhất và 1 chậm nhất, rồi trung bình 10 lượt còn lại.',
    example: 'Ao12 thường ổn định hơn Ao5 và phản ánh trình độ thật hơn.',
  },
  {
    term: 'Cross',
    english: 'Cross',
    aliases: ['chữ thập', 'dấu cộng'],
    short: 'Bốn cạnh cùng màu tạo thành hình chữ thập ở một mặt.',
    definition:
      'Cross là bước đầu của phương pháp Layer-by-Layer và CFOP: đưa 4 cạnh trắng xuống mặt D, màu hông khớp với tâm bên cạnh.',
    example: 'Chữ thập trắng có 4 cạnh trắng trên mặt D và 4 màu hông đúng tâm.',
  },
  {
    term: 'F2L',
    english: 'First Two Layers',
    aliases: ['hai tầng đầu'],
    short: 'Ghép đồng thời tầng 1 và tầng 2 theo từng cặp góc–cạnh.',
    definition:
      'F2L (First Two Layers) là kỹ thuật ghép sẵn một cặp góc + cạnh rồi đưa vào đúng chỗ, thay vì giải tầng 1 rồi tầng 2 riêng lẻ.',
    example: 'Một cặp F2L gồm góc trắng–đỏ–xanh lá và cạnh đỏ–xanh lá.',
  },
  {
    term: 'OLL',
    english: 'Orientation of the Last Layer',
    aliases: ['định hướng tầng cuối'],
    short: 'Bước làm cho cả mặt trên (vàng) cùng một màu.',
    definition:
      'OLL là bước định hướng tầng cuối: đưa mọi ô vàng trên mặt U về đúng mặt, chưa cần đúng vị trí. MVP dạy 2-Look OLL gồm 10 công thức.',
    example: 'Sune và Antisune là hai công thức OLL phổ biến cho thế góc.',
  },
  {
    term: 'PLL',
    english: 'Permutation of the Last Layer',
    aliases: ['hoán vị tầng cuối'],
    short: 'Bước đưa các viên tầng cuối về đúng vị trí sau khi đã định hướng.',
    definition:
      'PLL là bước hoán vị tầng cuối: sắp xếp góc và cạnh vàng về đúng chỗ. MVP dạy 2-Look PLL với các công thức phổ biến, không học đủ 21 PLL.',
    example: 'T-Perm đổi hai góc kề; Ua-Perm xoay ba cạnh tầng cuối.',
  },
  {
    term: 'CFOP',
    english: 'Cross – F2L – OLL – PLL',
    short: 'Phương pháp giải nâng cao gồm Cross, F2L, OLL, PLL.',
    definition:
      'CFOP là phương pháp giải 4 bước: Cross (chữ thập), F2L (hai tầng đầu), OLL (định hướng tầng cuối), PLL (hoán vị tầng cuối).',
    example: 'Mục tiêu Sub-30 có thể chia khoảng 4s Cross, 16s F2L, 5s OLL, 5s PLL.',
  },
  {
    term: '2-Look OLL',
    english: 'Two-look OLL',
    aliases: ['OLL 2 bước'],
    short: 'Giải OLL trong tối đa 2 lần nhìn: làm chữ thập vàng rồi xoay góc.',
    definition:
      '2-Look OLL chia OLL thành 2 bước: (1) tạo chữ thập vàng, (2) định hướng 7 thế góc. Chỉ cần khoảng 10 công thức thay vì 57.',
    example: 'Bước 1 dùng F R U R\' U\' F\'; bước 2 dùng Sune, Antisune, H, Pi, U, T, L.',
  },
  {
    term: '2-Look PLL',
    english: 'Two-look PLL',
    aliases: ['PLL 2 bước'],
    short: 'Giải PLL trong tối đa 2 lần nhìn: xếp góc rồi xếp cạnh.',
    definition:
      '2-Look PLL chia PLL thành 2 bước: (1) đưa góc về đúng chỗ (T-Perm hoặc Y-Perm), (2) đưa cạnh về đúng chỗ (Ua, Ub, H, Z-Perm).',
    example: 'Tìm "đèn pha" — hai góc cùng màu — rồi dùng T-Perm để xếp góc.',
  },
  {
    term: 'Sune',
    english: 'Sune',
    aliases: ['Con cá'],
    short: 'Công thức OLL phổ biến: R U R\' U R U2 R\'.',
    definition:
      'Sune là công thức xoay 3 góc tầng cuối, thường dùng trong bước 2 của 2-Look OLL. Có bậc 6: lặp 6 lần trở về ban đầu.',
    example: 'Sune: R U R\' U R U2 R\'.',
  },
  {
    term: 'Niklas',
    english: 'Niklas',
    short: 'Công thức đổi vị trí 3 góc tầng cuối: U R U\' L\' U R\' U\' L.',
    definition:
      'Niklas là công thức hoán vị góc dùng trong phương pháp cơ bản, giữ nguyên hai tầng dưới. Không cần học thuộc nếu đã dùng 2-Look PLL.',
    example: 'Niklas: U R U\' L\' U R\' U\' L.',
  },
  {
    term: 'T-Perm',
    english: 'T permutation',
    short: 'Hoán vị hai góc kề ở tầng cuối: R U R\' U\' R\' F R2 U\' R\' U\' R U R\' F\'.',
    definition:
      'T-Perm đổi chỗ hai góc kề và hai cạnh kề ở tầng cuối, rất hay dùng trong 2-Look PLL bước xếp góc. Có bậc 2.',
    example: 'Khi tìm thấy "đèn pha", đặt đèn pha bên trái rồi chạy T-Perm.',
  },
  {
    term: 'Ua / Ub-Perm',
    english: 'Ua / Ub permutation',
    short: 'Xoay ba cạnh tầng cuối theo chiều thuận hoặc ngược.',
    definition:
      'Ua-Perm và Ub-Perm là hai công thức hoán vị 3 cạnh tầng cuối. Mỗi công thức có bậc 3: lặp 3 lần trở về ban đầu.',
    example: 'Ua: R U\' R U R U R U\' R\' U\' R2. Ub: R2 U R U R\' U\' R\' U\' R\' U R\'.',
  },
  {
    term: 'H-Perm',
    english: 'H permutation',
    short: 'Hoán đổi từng cặp cạnh đối diện ở tầng cuối: M2 U M2 U2 M2 U M2.',
    definition:
      'H-Perm đổi chỗ hai cặp cạnh đối diện ở tầng cuối, giữ nguyên góc. Có bậc 2.',
    example: 'H-Perm: M2 U M2 U2 M2 U M2.',
  },
  {
    term: 'Z-Perm',
    english: 'Z permutation',
    short: 'Hoán đổi hai cặp cạnh kề ở tầng cuối: M2 U M2 U M\' U2 M2 U2 M\' U2.',
    definition:
      'Z-Perm đổi chỗ các cặp cạnh kề nhau ở tầng cuối, giữ nguyên góc. Có bậc 2.',
    example: 'Z-Perm: M2 U M2 U M\' U2 M2 U2 M\' U2.',
  },
  {
    term: 'Drill',
    english: 'Drill',
    aliases: ['luyện công thức'],
    short: 'Lặp một công thức nhiều lần để luyện tay và đo tốc độ.',
    definition:
      'Drill là chế độ luyện tập: chọn công thức, chọn số lần lặp (5, 10, 15), bấm giờ từng lượt và xem tốc độ tốt nhất/trung bình.',
    example: 'Drill Sune 10 lần, mỗi lần bấm giờ, cuối buổi xem best và average.',
  },
  {
    term: 'Regrip',
    english: 'Regrip',
    short: 'Đổi cách cầm khối giữa chừng, thường làm chậm thời gian.',
    definition:
      'Regrip là việc phải thả tay ra đổi vị trí cầm khối. Giảm regrip bằng cách dùng ngón và xoay mặt phù hợp giúp giải mượt hơn.',
    example: 'Dùng L\' U\' L U thay vì xoay cả khối y rồi làm R U R\' U\'.',
  },
  {
    term: 'Đèn pha',
    english: 'Headlights',
    short: 'Hai góc kề ở tầng cuối có cùng màu hướng ra một mặt bên.',
    definition:
      'Đèn pha là dấu hiệu nhận biết trong PLL: hai góc cạnh nhau có sticker cùng màu trên cùng một mặt bên. Dùng để chọn T-Perm hoặc Y-Perm.',
    example: 'Nếu có một cặp đèn pha, đặt nó bên trái và chạy T-Perm để xếp góc.',
  },
];

const GLOSSARY_BY_TERM: ReadonlyMap<string, GlossaryTerm> = new Map(
  GLOSSARY.flatMap((entry) => {
    const keys = [entry.term.toLowerCase()];
    if (entry.english) keys.push(entry.english.toLowerCase());
    for (const alias of entry.aliases ?? []) keys.push(alias.toLowerCase());
    return keys.map((key) => [key, entry] as const);
  }),
);

/** Tra cứu thuật ngữ theo tên, tên tiếng Anh hoặc alias (không phân biệt hoa thường). */
export function getGlossaryTerm(term: string): GlossaryTerm | undefined {
  return GLOSSARY_BY_TERM.get(term.trim().toLowerCase());
}

/** Toàn bộ thuật ngữ đã sắp xếp theo alphabet để hiển thị danh sách. */
export const GLOSSARY_SORTED: readonly GlossaryTerm[] = [...GLOSSARY].sort((a, b) =>
  a.term.localeCompare(b.term, 'vi'),
);

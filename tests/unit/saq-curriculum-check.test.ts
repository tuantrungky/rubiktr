/**
 * tests/unit/saq-curriculum-check.test.ts
 *
 * saq — KIỂM CHỨNG ĐỘC LẬP docs/F4-audit.md (không dựa vào
 * tests/unit/curriculum-audit.test.ts của opencode).
 *
 * Cách làm:
 *  A. Với mỗi algorithm: tự tính bậc thật của notation từ khối solved
 *     (lặp notation, tìm số lần nhỏ nhất n để isSolved), so với `order`
 *     khai báo; đồng thời áp đúng `order` lần thì phải về solved.
 *  B. Cấu trúc giáo trình: 16 bài, mỗi bài >= 3 steps + >= 2 quizzes,
 *     tổng steps/quizzes so với claim của opencode (51/32).
 *  C. Mọi step có `hint` không rỗng.
 *  D. Mọi quiz explanation dẫn ra đáp án đúng: đo 3 mức — nguyên văn,
 *     không phân biệt hoa/thường, hoặc paraphrase có mẫu "Đáp án đúng:".
 *  E. Mọi algorithmId trong steps tồn tại trong ALGORITHMS (không tham
 *     chiếu hỏng).
 */
import { describe, expect, it } from 'vitest';
import { ALGORITHMS, LESSONS } from '../../shared/curriculum';
import { createSolvedCube } from '../../shared/cubeEngine';
import type { Algorithm, QuizQuestion } from '../../shared/types';

/** Trần tìm bậc; order Rubik 3x3 tối đa 1260 nhưng giáo trình cam kết <= 24. */
const MAX_ORDER_PROBE = 48;

/** Bậc thật của notation từ khối solved (tính độc lập, không dùng algorithmOrder). */
function trueNotationOrder(notation: string): number | null {
  const cube = createSolvedCube();
  for (let n = 1; n <= MAX_ORDER_PROBE; n += 1) {
    cube.applyMoves(notation);
    if (cube.isSolved()) return n;
  }
  return null;
}

/** Áp notation đúng `times` lần từ solved rồi kiểm tra isSolved. */
function solvedAfterRepeats(notation: string, times: number): boolean {
  const cube = createSolvedCube();
  for (let i = 0; i < times; i += 1) cube.applyMoves(notation);
  return cube.isSolved();
}

describe('A — order: bậc thật của notation khớp order khai báo', () => {
  it('28/28 algorithm: notation^order về solved VÀ bậc thật = order khai báo', () => {
    expect(ALGORITHMS.length).toBe(28);

    const mismatches: string[] = [];
    for (const algo of ALGORITHMS) {
      if (typeof algo.order !== 'number' || !Number.isInteger(algo.order) || algo.order <= 0) {
        mismatches.push(`${algo.id}: thiếu/không hợp lệ field order`);
        continue;
      }
      const trueOrder = trueNotationOrder(algo.notation);
      if (trueOrder !== algo.order) {
        mismatches.push(
          `${algo.id}: khai báo order=${algo.order}, bậc thật=${trueOrder ?? `>${MAX_ORDER_PROBE}`}`,
        );
      }
      // Áp đúng order lần từ solved phải về solved (yêu cầu của audit).
      if (!solvedAfterRepeats(algo.notation, algo.order)) {
        mismatches.push(`${algo.id}: áp ${algo.order} lần notation KHÔNG về solved`);
      }
      // expectedCheck dạng order phải nhất quán với field order.
      if (algo.expectedCheck.kind === 'order' && algo.expectedCheck.value !== algo.order) {
        mismatches.push(
          `${algo.id}: expectedCheck.order=${algo.expectedCheck.value} != field order=${algo.order}`,
        );
      }
    }
    expect(mismatches, mismatches.join('\n')).toEqual([]);
  });

  it('mọi bậc thật <= 24 (giới hạn audit)', () => {
    const over: string[] = [];
    for (const algo of ALGORITHMS) {
      const trueOrder = trueNotationOrder(algo.notation);
      if (trueOrder === null || trueOrder > 24) over.push(`${algo.id}: order=${trueOrder}`);
    }
    expect(over, over.join('\n')).toEqual([]);
  });
});

describe('B — cấu trúc giáo trình', () => {
  it('16 bài, mỗi bài >= 3 steps và >= 2 quizzes', () => {
    expect(LESSONS.length).toBe(16);
    const bad: string[] = [];
    for (const lesson of LESSONS) {
      if (lesson.steps.length < 3) bad.push(`${lesson.id}: ${lesson.steps.length} steps (<3)`);
      if (lesson.quiz.length < 2) bad.push(`${lesson.id}: ${lesson.quiz.length} quizzes (<2)`);
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });

  it('tổng steps/quizzes khớp claim opencode (51/32) — kiểm chứng độc lập', () => {
    const totalSteps = LESSONS.reduce((acc, l) => acc + l.steps.length, 0);
    const totalQuizzes = LESSONS.reduce((acc, l) => acc + l.quiz.length, 0);
    expect(totalSteps, `tổng steps thực tế = ${totalSteps}`).toBe(51);
    expect(totalQuizzes, `tổng quizzes thực tế = ${totalQuizzes}`).toBe(32);
  });

  it('phân bố stage: 7 basic + 5 intermediate + 4 advanced', () => {
    const byStage = LESSONS.reduce<Record<string, number>>((acc, l) => {
      acc[l.stage] = (acc[l.stage] ?? 0) + 1;
      return acc;
    }, {});
    expect(byStage).toEqual({ basic: 7, intermediate: 5, advanced: 4 });
  });
});

describe('C — hint cho mọi step', () => {
  it('mọi step có hint không rỗng', () => {
    const bad: string[] = [];
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        if (typeof step.hint !== 'string' || step.hint.trim().length === 0) {
          bad.push(`${lesson.id}/${step.id}: hint rỗng hoặc thiếu`);
        }
      }
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });
});

describe('D — quiz explanation nhắc đáp án đúng', () => {
  it('semantic: mọi explanation dẫn ra đáp án đúng (khách quan: literal / caseless / marker "Đáp án đúng:")', () => {
    const bad: string[] = [];
    let literal = 0; // chuỗi đáp án đúng xuất hiện nguyên văn
    let caseless = 0; // khớp khi bỏ qua hoa/thường
    let markerOnly = 0; // paraphrase nhưng có mẫu "Đáp án đúng:"
    const caselessIds: string[] = [];
    const markerIds: string[] = [];
    LESSONS.forEach((lesson) => {
      lesson.quiz.forEach((quiz: QuizQuestion) => {
        if (
          !Number.isInteger(quiz.correctIndex) ||
          quiz.correctIndex < 0 ||
          quiz.correctIndex >= quiz.options.length
        ) {
          bad.push(`${lesson.id}/${quiz.id}: correctIndex=${quiz.correctIndex} ngoài phạm vi options`);
          return;
        }
        const correctText = quiz.options[quiz.correctIndex];
        if (quiz.explanation.includes(correctText)) {
          literal += 1;
        } else if (quiz.explanation.toLowerCase().includes(correctText.toLowerCase())) {
          caseless += 1;
          caselessIds.push(`${lesson.id}/${quiz.id}`);
        } else if (/Đáp án đúng/i.test(quiz.explanation)) {
          markerOnly += 1;
          markerIds.push(`${lesson.id}/${quiz.id}`);
        } else {
          bad.push(`${lesson.id}/${quiz.id}: explanation không dẫn ra đáp án đúng "${correctText}"`);
        }
      });
    });
    console.log(
      `D tiers: literal=${literal}/32, caseless-only=${caseless}, marker-only=${markerOnly}, ` +
        `total=${literal + caseless + markerOnly}`,
    );
    console.log(`D caseless ids: ${caselessIds.join(', ')}`);
    console.log(`D marker-only ids: ${markerIds.join(', ')}`);
    expect(bad, bad.join('\n')).toEqual([]);
  });
});

describe('E — tham chiếu algorithmId không hỏng', () => {
  it('mọi algorithmId trong steps tồn tại trong ALGORITHMS', () => {
    const known = new Set(ALGORITHMS.map((a: Algorithm) => a.id));
    const bad: string[] = [];
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        if (step.algorithmId !== undefined && !known.has(step.algorithmId)) {
          bad.push(`${lesson.id}/${step.id}: algorithmId "${step.algorithmId}" không tồn tại`);
        }
      }
      for (const algoId of lesson.algorithmIds) {
        if (!known.has(algoId)) bad.push(`${lesson.id}: algorithmIds chứa "${algoId}" không tồn tại`);
      }
    }
    expect(bad, bad.join('\n')).toEqual([]);
  });
});
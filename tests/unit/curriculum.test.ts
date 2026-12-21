import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS,
  ALGORITHMS_BY_ID,
  LESSONS,
  LESSONS_BY_ID,
  LESSONS_BY_STAGE,
  MAX_STARS,
  TOTAL_LESSONS,
  getAlgorithmById,
  getLessonById,
  getStepDemo,
  lessonsForAlgorithm,
  resolveResumeStepIndex,
  stepExplicitMoves,
} from '../../shared/curriculum';
import type { Lesson, LessonStep } from '../../shared/types';
import { GLOSSARY, GLOSSARY_SORTED, getGlossaryTerm } from '../../shared/glossary';
import { createSolvedCube, isSolved, runAlgorithmCheck } from '../../shared/cubeEngine';

describe('curriculum', () => {
  it('has 16 lessons in 7/5/4 stages with unique ids and orders', () => {
    expect(TOTAL_LESSONS).toBe(16);
    expect(LESSONS).toHaveLength(16);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(16);
    expect(LESSONS.map((lesson) => lesson.order)).toEqual(Array.from({ length: 16 }, (_, index) => index + 1));
    expect(LESSONS_BY_ID.size).toBe(16);
    expect(LESSONS_BY_STAGE.basic).toHaveLength(7);
    expect(LESSONS_BY_STAGE.intermediate).toHaveLength(5);
    expect(LESSONS_BY_STAGE.advanced).toHaveLength(4);
    expect(MAX_STARS).toBe(48);
    for (const lesson of LESSONS) {
      expect(getLessonById(lesson.id)).toBe(lesson);
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(lesson.quiz.length).toBeGreaterThan(0);
      expect(lesson.estimatedMinutes).toBeGreaterThan(0);
      for (const step of lesson.steps) expect(step.id).toBeTruthy();
      for (const question of lesson.quiz) {
        expect(question.correctIndex).toBeGreaterThanOrEqual(0);
        expect(question.correctIndex).toBeLessThan(question.options.length);
      }
    }
  });

  it('references only existing algorithms and every algorithm passes its check', () => {
    for (const lesson of LESSONS) {
      for (const algorithmId of lesson.algorithmIds) {
        expect(ALGORITHMS_BY_ID.has(algorithmId)).toBe(true);
        const algorithm = getAlgorithmById(algorithmId);
        expect(algorithm).toBeDefined();
        expect(runAlgorithmCheck(algorithm!)).toBe(true);
      }
    }
    for (const algorithm of ALGORITHMS) {
      expect(ALGORITHMS_BY_ID.has(algorithm.id)).toBe(true);
      expect(runAlgorithmCheck(algorithm)).toBe(true);
      expect(LESSONS.some((lesson) => lesson.algorithmIds.includes(algorithm.id))).toBe(true);
    }
    expect(lessonsForAlgorithm('algo-sune').length).toBeGreaterThan(0);
    expect(lessonsForAlgorithm('does-not-exist')).toHaveLength(0);
  });

  it('reverse-invariant: every algorithm lessonId exists and references the algorithm back', () => {
    for (const algorithm of ALGORITHMS) {
      for (const lessonId of algorithm.lessonIds) {
        const lesson = LESSONS_BY_ID.get(lessonId);
        expect(lesson, `${algorithm.id} -> missing lesson ${lessonId}`).toBeDefined();
        expect(
          lesson!.algorithmIds,
          `${algorithm.id} <-> ${lessonId} not bidirectional`,
        ).toContain(algorithm.id);
      }
    }
  });

  it('guard: mọi lesson step0 mở bằng thế CHƯA solved (setupMoves khác rỗng)', () => {
    for (const lesson of LESSONS) {
      const demo = getStepDemo(lesson, 0);
      const cube = createSolvedCube();
      if (demo.setupMoves) cube.applyMoves(demo.setupMoves);
      const solvedAfterSetup = isSolved(cube);
      // setupMoves khác rỗng → trạng thái sau setup phải CHƯA solved. Nếu setup rỗng
      // thì nhánh "explicit moves" cũng thất bại: trạng thái sau setup chính là solved.
      const ok = demo.setupMoves !== ''
        ? !solvedAfterSetup
        : demo.hasExplicitMoves && !solvedAfterSetup;
      expect(
        ok,
        `${lesson.id}: setupMoves="${demo.setupMoves}" hasExplicitMoves=${demo.hasExplicitMoves} solvedAfterSetup=${solvedAfterSetup}`,
      ).toBe(true);
    }
  });

  it('guard: 21 case step (có cả setup lẫn moves) giải về solved bằng CubeEngine', () => {
    let checked = 0;
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        if (!step.setup || !step.moves?.trim()) continue;
        checked += 1;
        const cube = createSolvedCube().applyMoves(step.setup).applyMoves(step.moves);
        expect(
          isSolved(cube),
          `${lesson.id}/${step.id}: setup="${step.setup}" moves="${step.moves}"`,
        ).toBe(true);
      }
    }
    expect(checked).toBe(21);
  });

  it('stepExplicitMoves prefers own moves, then own algorithm, never lesson fallback', () => {
    const rightHand = getAlgorithmById('algo-right-hand')!;
    expect(stepExplicitMoves({ id: 's1', title: 't', body: 'b', moves: "R R'", algorithmId: 'algo-right-hand' })).toBe("R R'");
    expect(stepExplicitMoves({ id: 's2', title: 't', body: 'b', algorithmId: 'algo-right-hand' })).toBe(rightHand.notation);
    expect(stepExplicitMoves({ id: 's3', title: 't', body: 'b', moves: '   ', algorithmId: 'algo-right-hand' })).toBe(rightHand.notation);
    expect(stepExplicitMoves({ id: 's4', title: 't', body: 'b' })).toBe('');
    expect(stepExplicitMoves({ id: 's5', title: 't', body: 'b', algorithmId: 'does-not-exist' })).toBe('');
  });

  it('getStepDemo distinguishes text, moves and algorithm steps', () => {
    const basic5 = getLessonById('basic-5-yellow-cross')!;
    // Text/check step: notation rỗng dù bài có algorithmIds[0] (không fallback như lessonDemo cũ).
    expect(getStepDemo(basic5, 2)).toEqual({ notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false });
    // Step0 text của basic-1 mang thế mở bài `setup` (không mở bằng khối solved).
    expect(getStepDemo(getLessonById('basic-1-notation')!, 0)).toEqual({
      notation: '',
      setupMoves: 'U',
      algorithm: null,
      hasExplicitMoves: false,
    });

    // Bước moves: setup rỗng; algorithm chỉ khi bước tự khai algorithmId.
    const movesWithAlgo = getStepDemo(getLessonById('basic-1-notation')!, 1);
    expect(movesWithAlgo.notation).toBe("R R' U U' F F' L L' D D' B B' R2");
    expect(movesWithAlgo.setupMoves).toBe(getAlgorithmById('algo-notation-demo')!.setupMoves);
    expect(movesWithAlgo.hasExplicitMoves).toBe(true);
    expect(movesWithAlgo.algorithm?.id).toBe('algo-notation-demo');
    expect(getStepDemo(getLessonById('basic-1-notation')!, 2)).toEqual({
      notation: "R R'",
      setupMoves: '',
      algorithm: null,
      hasExplicitMoves: true,
    });

    // Bước algorithm: notation + setupMoves đúng thuật toán của chính bước.
    const crossFlip = getAlgorithmById('algo-cross-flip')!;
    const algoDemo = getStepDemo(getLessonById('basic-2-white-cross')!, 1);
    expect(algoDemo.notation).toBe(crossFlip.notation);
    expect(algoDemo.setupMoves).toBe(crossFlip.setupMoves);
    expect(algoDemo.setupMoves).not.toBe('');
    expect(algoDemo.algorithm).toBe(crossFlip);
    expect(algoDemo.hasExplicitMoves).toBe(true);

    // Algorithm step không khai setup riêng: lấy setupMoves của thuật toán —
    // right-hand mang thế case §3 "R U R' U'" (không còn bắt đầu từ solved).
    const rightHandDemo = getStepDemo(getLessonById('basic-3-first-corners')!, 1);
    expect(rightHandDemo.setupMoves).toBe("R U R' U'");
    expect(rightHandDemo.notation).toBe(getAlgorithmById('algo-right-hand')!.notation);
    expect(rightHandDemo.hasExplicitMoves).toBe(true);

    // Clamp/trunc ở biên: index vượt trên kẹp về case cuối của bài.
    expect(getStepDemo(basic5, 99).notation).toBe(
      getStepDemo(basic5, basic5.steps.length - 1).notation,
    );
    expect(getStepDemo(basic5, 99).notation).not.toBe('');
    expect(getStepDemo(basic5, -3)).toEqual(getStepDemo(basic5, 0));
    expect(getStepDemo(basic5, Number.NaN)).toEqual(getStepDemo(basic5, 0));
    expect(getStepDemo(basic5, 1.9).notation).toBe(getAlgorithmById('algo-yellow-cross')!.notation);
  });

  it('looks up glossary terms and sorts them', () => {
    expect(GLOSSARY.length).toBeGreaterThan(20);
    expect(GLOSSARY_SORTED).toEqual([...GLOSSARY].sort((left, right) => left.term.localeCompare(right.term, 'vi')));
    expect(getGlossaryTerm('sune')?.term).toBe('Sune');
    expect(getGlossaryTerm('Con cá')?.term).toBe('Sune');
    expect(getGlossaryTerm('khong co')).toBeUndefined();
  });
});

function lessonWithSteps(steps: readonly LessonStep[]): Lesson {
  return { ...LESSONS[0], steps };
}

describe('resolveResumeStepIndex', () => {
  // Bảng §3.2 của plan: expected[saved] cho từng bài, saved chạy 0..steps.length-1.
  const RESUME_TABLE: readonly (readonly [string, readonly number[]])[] = [
    // basic-1..7 có thêm case steps ở cuối (§3) — các bước text/alg cũ giữ nguyên chỉ số.
    ['basic-1-notation', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
    ['basic-2-white-cross', [0, 1, 2, 3, 4]],
    ['basic-3-first-corners', [0, 1, 2, 3, 4, 5]],
    ['basic-4-second-edges', [0, 1, 2, 3, 4]],
    ['basic-5-yellow-cross', [0, 1, 1, 3, 4, 5]],
    ['basic-6-yellow-align', [0, 1, 1, 3, 4]],
    ['basic-7-final-solve', [0, 1, 1, 3, 4]],
    ['inter-1-finger-tricks', [0, 1, 2]],
    ['inter-2-f2l-intro', [0, 1, 2, 3]],
    ['inter-3-lookahead', [0, 1, 1]],
    ['inter-4-efficiency', [0, 1, 2]],
    ['inter-5-common-mistakes', [0, 1, 1]],
    ['adv-1-cfop-overview', [0, 0, 2]],
    ['adv-2-cross-bottom', [0, 1, 2]],
    ['adv-3-oll-2look', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
    ['adv-4-pll-2look', [0, 1, 2, 3, 4, 5, 6]],
  ];

  it('maps every saved index of all 16 lessons per §3.2 table', () => {
    expect(RESUME_TABLE).toHaveLength(16);
    for (const [lessonId, expected] of RESUME_TABLE) {
      const lesson = getLessonById(lessonId);
      expect(lesson, lessonId).toBeDefined();
      expect(lesson!.steps.length, lessonId).toBe(expected.length);
      for (let saved = 0; saved < expected.length; saved += 1) {
        expect(resolveResumeStepIndex(lesson!, saved), `${lessonId} saved=${saved}`).toBe(expected[saved]);
      }
      // Biên: clamp trên, âm và NaN.
      expect(resolveResumeStepIndex(lesson!, 99), `${lessonId} saved=99`).toBe(expected[expected.length - 1]);
      expect(resolveResumeStepIndex(lesson!, -1), `${lessonId} saved=-1`).toBe(0);
      expect(resolveResumeStepIndex(lesson!, Number.NaN), `${lessonId} saved=NaN`).toBe(0);
    }
  });

  it('regression: saved text/check cuối bài rơi về bước explicit liền trước', () => {
    const cases: readonly (readonly [string, number, number])[] = [
      ['basic-5-yellow-cross', 2, 1],
      ['basic-6-yellow-align', 2, 1],
      ['basic-7-final-solve', 2, 1],
      ['inter-3-lookahead', 2, 1],
      ['inter-5-common-mistakes', 2, 1],
      ['adv-1-cfop-overview', 1, 0],
    ];
    for (const [lessonId, saved, expected] of cases) {
      expect(resolveResumeStepIndex(getLessonById(lessonId)!, saved), lessonId).toBe(expected);
    }
    // adv-3/adv-4 có bước explicit ở cuối bài: giữ nguyên.
    expect(resolveResumeStepIndex(getLessonById('adv-3-oll-2look')!, 3)).toBe(3);
    expect(resolveResumeStepIndex(getLessonById('adv-4-pll-2look')!, 3)).toBe(3);
    // Trunc: 1.9 -> 1 (adv-1 saved=1 là text -> 0).
    expect(resolveResumeStepIndex(getLessonById('adv-1-cfop-overview')!, 1.9)).toBe(0);
  });

  it('returns 0 for lessons without steps or without explicit moves', () => {
    const empty = lessonWithSteps([]);
    expect(resolveResumeStepIndex(empty, 0)).toBe(0);
    expect(resolveResumeStepIndex(empty, 99)).toBe(0);
    expect(getStepDemo(empty, 3)).toEqual({ notation: '', setupMoves: '', algorithm: null, hasExplicitMoves: false });

    const textOnly = lessonWithSteps([
      { id: 't1', title: 'Đọc', body: 'đọc thôi' },
      { id: 't2', title: 'Đọc tiếp', body: 'đọc tiếp' },
    ]);
    expect(resolveResumeStepIndex(textOnly, 1)).toBe(0);
    expect(resolveResumeStepIndex(textOnly, 99)).toBe(0);
  });

  it('treats invalid notation / unknown algorithm as no-move instead of throwing', () => {
    const lesson = lessonWithSteps([
      { id: 'v1', title: 'Một bước', body: 'b', moves: 'R' },
      { id: 'v2', title: 'Hỏng', body: 'b', moves: 'R Q' },
      { id: 'v3', title: 'Text', body: 'b' },
    ]);
    expect(resolveResumeStepIndex(lesson, 2)).toBe(0);
    expect(resolveResumeStepIndex(lesson, 1)).toBe(0);
    expect(resolveResumeStepIndex(lesson, 0)).toBe(0);

    const unknownAlgo = lessonWithSteps([
      { id: 'u1', title: 'Một bước', body: 'b', moves: 'R' },
      { id: 'u2', title: 'Lạ', body: 'b', algorithmId: 'does-not-exist' },
    ]);
    expect(resolveResumeStepIndex(unknownAlgo, 1)).toBe(0);
  });
});
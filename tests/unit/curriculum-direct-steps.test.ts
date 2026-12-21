import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS,
  ALGORITHMS_BY_ID,
  LESSONS,
  LESSONS_BY_ID,
  getStepDemo,
  resolveResumeStepIndex,
} from '../../shared/curriculum';
import { parseMoves } from '../../shared/notation';
import type { LessonStep } from '../../shared/types';

const EXPECTED_CASE_ALGORITHMS: readonly (readonly [string, string, string])[] = [
  ['basic-1-notation', 'basic-1-case-demo', 'algo-notation-demo'],
  ['basic-2-white-cross', 'basic-2-case-flip', 'algo-cross-flip'],
  ['basic-2-white-cross', 'basic-2-case-land', 'algo-cross-land'],
  ['basic-3-first-corners', 'basic-3-case-slot', 'algo-f2l-pair-1'],
  ['basic-4-second-edges', 'basic-4-case-right', 'algo-second-layer-right'],
  ['basic-4-second-edges', 'basic-4-case-left', 'algo-second-layer-left'],
  ['basic-5-yellow-cross', 'basic-5-case-line', 'algo-yellow-cross'],
  ['basic-5-yellow-cross', 'basic-5-case-l', 'algo-oll-cross-l'],
  ['basic-5-yellow-cross', 'basic-5-case-dot', 'algo-oll-cross-dot'],
  ['basic-6-yellow-align', 'basic-6-case-sune', 'algo-sune'],
  ['basic-7-final-solve', 'basic-7-case-ua', 'algo-ua-perm'],
];

describe('curriculum direct algorithm steps & invariants (VD-P1-02)', () => {
  it('gán đúng algorithmId cho 11 case step còn thiếu', () => {
    for (const [lessonId, stepId, algorithmId] of EXPECTED_CASE_ALGORITHMS) {
      const lesson = LESSONS_BY_ID.get(lessonId)!;
      const step = lesson.steps.find((item) => item.id === stepId);
      expect(step, `${lessonId}/${stepId}`).toBeDefined();
      expect(step!.algorithmId, `${lessonId}/${stepId}`).toBe(algorithmId);
    }
  });

  it('mọi thuật toán đều có ít nhất một step dùng trực tiếp algorithmId', () => {
    const usedByStep = new Set<string>();
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        if (step.algorithmId) usedByStep.add(step.algorithmId);
      }
    }
    const missing = ALGORITHMS.filter((algorithm) => !usedByStep.has(algorithm.id)).map(
      (algorithm) => algorithm.id,
    );
    expect(missing).toEqual([]);
  });

  it('adv-3 (10 OLL) và adv-4 (6 PLL) phủ đủ algorithmIds bằng step trực tiếp', () => {
    for (const lessonId of ['adv-3-oll-2look', 'adv-4-pll-2look']) {
      const lesson = LESSONS_BY_ID.get(lessonId)!;
      const stepAlgorithmIds = new Set(
        lesson.steps.map((step) => step.algorithmId).filter(Boolean),
      );
      for (const algorithmId of lesson.algorithmIds) {
        expect(stepAlgorithmIds.has(algorithmId), `${lessonId} -> ${algorithmId}`).toBe(true);
      }
      expect(lesson.steps.length).toBe(lessonId === 'adv-3-oll-2look' ? 10 : 7);
    }
  });

  it('giữ invariant 2 chiều algorithmIds ↔ lessonIds và step.algorithmId hợp lệ', () => {
    for (const lesson of LESSONS) {
      for (const algorithmId of lesson.algorithmIds) {
        const algorithm = ALGORITHMS_BY_ID.get(algorithmId);
        expect(algorithm, `${lesson.id} -> ${algorithmId}`).toBeDefined();
        expect(
          algorithm!.lessonIds.includes(lesson.id),
          `${algorithmId}.lessonIds thiếu ${lesson.id}`,
        ).toBe(true);
      }
      for (const algorithm of ALGORITHMS) {
        if (algorithm.lessonIds.includes(lesson.id)) {
          expect(
            lesson.algorithmIds.includes(algorithm.id),
            `${lesson.id}.algorithmIds thiếu ${algorithm.id}`,
          ).toBe(true);
        }
      }
      for (const step of lesson.steps) {
        if (!step.algorithmId) continue;
        const algorithm = ALGORITHMS_BY_ID.get(step.algorithmId);
        expect(algorithm, `${lesson.id}/${step.id}`).toBeDefined();
        expect(
          lesson.algorithmIds.includes(step.algorithmId),
          `${lesson.id}.algorithmIds thiếu ${step.algorithmId} (dùng ở ${step.id})`,
        ).toBe(true);
        expect(
          algorithm!.lessonIds.includes(lesson.id),
          `${step.algorithmId}.lessonIds thiếu ${lesson.id} (dùng ở ${step.id})`,
        ).toBe(true);
      }
    }
    for (const algorithm of ALGORITHMS) {
      for (const lessonId of algorithm.lessonIds) {
        const lesson = LESSONS_BY_ID.get(lessonId);
        expect(lesson, `${algorithm.id} -> ${lessonId}`).toBeDefined();
        expect(
          lesson!.algorithmIds.includes(algorithm.id),
          `${lessonId}.algorithmIds thiếu ${algorithm.id}`,
        ).toBe(true);
      }
    }
  });

  it('step có algorithmId (case step) dùng đúng notation thuật toán và setup/moves giải về solved', () => {
    for (const lesson of LESSONS) {
      for (let index = 0; index < lesson.steps.length; index += 1) {
        const step = lesson.steps[index] as LessonStep;
        if (!step.algorithmId) continue;
        const algorithm = ALGORITHMS_BY_ID.get(step.algorithmId)!;
        if (step.moves) {
          const normalizedStep = step.moves.replace(/\s+/g, ' ').trim();
          const normalizedAlgo = algorithm.notation.replace(/\s+/g, ' ').trim();
          expect(normalizedStep, `${lesson.id}/${step.id}`).toBe(normalizedAlgo);
        }
        const demo = getStepDemo(lesson, index);
        expect(demo.algorithm?.id, `${lesson.id}/${step.id}`).toBe(step.algorithmId);
        expect(parseMoves(demo.notation).length, `${lesson.id}/${step.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('resolveResumeStepIndex giữ đúng các step explicit mới thêm ở adv-3/adv-4', () => {
    const adv3 = LESSONS_BY_ID.get('adv-3-oll-2look')!;
    const adv4 = LESSONS_BY_ID.get('adv-4-pll-2look')!;
    const adv3StepIds = adv3.steps.map((step) => step.id);
    const adv4StepIds = adv4.steps.map((step) => step.id);

    for (const expectedId of [
      'adv-3-case-antisune',
      'adv-3-case-oll-h',
      'adv-3-case-oll-pi',
      'adv-3-case-oll-u',
      'adv-3-case-oll-t',
      'adv-3-case-oll-l',
    ]) {
      expect(adv3StepIds, expectedId).toContain(expectedId);
    }
    for (const expectedId of [
      'adv-4-case-y-perm',
      'adv-4-case-ub-perm',
      'adv-4-case-z-perm',
    ]) {
      expect(adv4StepIds, expectedId).toContain(expectedId);
    }

    expect(resolveResumeStepIndex(adv3, adv3.steps.length - 1)).toBe(adv3.steps.length - 1);
    expect(resolveResumeStepIndex(adv4, adv4.steps.length - 1)).toBe(adv4.steps.length - 1);
    for (const [lessonId, stepId] of [
      ['adv-3-oll-2look', 'adv-3-case-oll-pi'],
      ['adv-4-pll-2look', 'adv-4-case-z-perm'],
      ['basic-3-first-corners', 'basic-3-case-slot'],
      ['basic-5-yellow-cross', 'basic-5-case-dot'],
      ['basic-7-final-solve', 'basic-7-case-ua'],
    ] as const) {
      const lesson = LESSONS_BY_ID.get(lessonId)!;
      const index = lesson.steps.findIndex((step) => step.id === stepId);
      expect(index, `${lessonId}/${stepId}`).toBeGreaterThanOrEqual(0);
      expect(resolveResumeStepIndex(lesson, index), `${lessonId}/${stepId}`).toBe(index);
    }
  });

  it('không có step id trùng trong toàn bộ curriculum', () => {
    const seen = new Set<string>();
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        expect(seen.has(step.id), step.id).toBe(false);
        seen.add(step.id);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  ALGORITHMS,
  ALGORITHMS_BY_ID,
  LESSONS,
  LESSONS_BY_ID,
  getStepDemo,
  type CurriculumStep,
} from '../../shared/curriculum';
import { parseMoves } from '../../shared/notation';
import {
  CubeEngine,
  SOLVED_STATE_STRING,
  isFirstLayerSolved,
  isFirstTwoLayersSolved,
  isSolved,
  isWhiteCrossSolved,
  isYellowCrossSolved,
  isYellowFaceSolved,
  runAlgorithmCheck,
} from '../../shared/cubeEngine';
import type { Face } from '../../shared/types';

function face(state: string, name: Face): string[][] {
  const base: Record<Face, number> = { U: 0, R: 9, F: 18, D: 27, L: 36, B: 45 };
  const start = base[name];
  const rows: string[][] = [];
  for (let r = 0; r < 3; r += 1) {
    rows.push(state.slice(start + r * 3, start + r * 3 + 3).split(''));
  }
  return rows;
}

function stateAfter(setup: string, moves = ''): string {
  const cube = new CubeEngine(SOLVED_STATE_STRING);
  if (setup.trim()) cube.applyMoves(setup);
  if (moves.trim()) cube.applyMoves(moves);
  return cube.getStateString();
}

function yellowEdgesOnU(state: string): { UB: boolean; UR: boolean; UF: boolean; UL: boolean } {
  const u = face(state, 'U');
  return {
    UB: u[0][1] === 'U',
    UR: u[1][2] === 'U',
    UF: u[2][1] === 'U',
    UL: u[1][0] === 'U',
  };
}

function yellowEdgeCount(state: string): number {
  const edges = yellowEdgesOnU(state);
  return Object.values(edges).filter(Boolean).length;
}

function isCornerColors(
  state: string,
  uPos: readonly [Face, number, number],
  aPos: readonly [Face, number, number],
  bPos: readonly [Face, number, number],
  expectedSet: readonly [string, string, string],
): boolean {
  const actual = [
    face(state, uPos[0])[uPos[1]][uPos[2]],
    face(state, aPos[0])[aPos[1]][aPos[2]],
    face(state, bPos[0])[bPos[1]][bPos[2]],
  ].sort();
  return actual.join('') === [...expectedSet].sort().join('');
}

describe('curriculum sync — 7 bài lỗi (step text + setupMoves + targetState + moveSequence)', () => {
  it('basic-1: toàn bộ 10 bước khớp setupMoves, số nước (13) và trạng thái đích', () => {
    const lesson = LESSONS_BY_ID.get('basic-1-notation')!;

    // Step 1: text + setup mở bài không solved
    const demo0 = getStepDemo(lesson, 0);
    expect(demo0.setupMoves).toBe('U');
    expect(demo0.notation).toBe('');
    expect(isSolved(new CubeEngine(stateAfter(demo0.setupMoves)))).toBe(false);

    // Step 2: kế thừa setupMoves từ algo-notation-demo, 13 nước, giải về solved
    const demo1 = getStepDemo(lesson, 1);
    const algo = ALGORITHMS_BY_ID.get('algo-notation-demo')!;
    expect(demo1.algorithm).toBe(algo);
    expect(demo1.setupMoves).toBe(algo.setupMoves);
    expect(parseMoves(demo1.notation)).toHaveLength(13);
    const start1 = stateAfter(demo1.setupMoves);
    expect(isSolved(new CubeEngine(start1))).toBe(false);
    expect(stateAfter(demo1.setupMoves, demo1.notation)).toBe(SOLVED_STATE_STRING);

    // Step 3: R rồi R' triệt tiêu nhau
    const demo2 = getStepDemo(lesson, 2);
    expect(demo2.setupMoves).toBe('');
    expect(demo2.notation).toBe("R R'");
    expect(isSolved(new CubeEngine(stateAfter('', 'R')))).toBe(false);
    expect(stateAfter('', demo2.notation)).toBe(SOLVED_STATE_STRING);

    // 6 face cases: U, D, L, R, F, B
    const faceCases: readonly (readonly [string, string, string])[] = [
      ['basic-1-case-u', 'U', "U'"],
      ['basic-1-case-d', 'D', "D'"],
      ['basic-1-case-l', 'L', "L'"],
      ['basic-1-case-r', 'R', "R'"],
      ['basic-1-case-f', 'F', "F'"],
      ['basic-1-case-b', 'B', "B'"],
    ];
    for (const [stepId, setupMove, solveMove] of faceCases) {
      const idx = lesson.steps.findIndex((s) => s.id === stepId);
      const step = lesson.steps[idx] as CurriculumStep;
      const demo = getStepDemo(lesson, idx);
      expect(demo.setupMoves).toBe(setupMove);
      expect(demo.notation).toBe(solveMove);
      expect(step.body).toContain(`(${setupMove})`);
      expect(step.body).toContain(solveMove);
      expect(isSolved(new CubeEngine(stateAfter(demo.setupMoves)))).toBe(false);
      expect(stateAfter(demo.setupMoves, demo.notation)).toBe(SOLVED_STATE_STRING);
    }

    // Case demo: đúng 13 nước (không phải 14 nước) và bậc 2 về solved
    const demoCaseIdx = lesson.steps.findIndex((s) => s.id === 'basic-1-case-demo');
    const caseDemo = lesson.steps[demoCaseIdx]!;
    const demo9 = getStepDemo(lesson, demoCaseIdx);
    expect(caseDemo.body).toContain('13 nước');
    expect(caseDemo.body).not.toContain('14 nước');
    expect(parseMoves(demo9.notation)).toHaveLength(13);
    expect(isSolved(new CubeEngine(stateAfter(demo9.setupMoves)))).toBe(false);
    expect(stateAfter(demo9.setupMoves, demo9.notation)).toBe(SOLVED_STATE_STRING);
  });

  it('basic-2: daisy L2 R2 F2 B2, lật cạnh xuống mặt D và hạ cánh 180° khớp text + 3D', () => {
    const lesson = LESSONS_BY_ID.get('basic-2-white-cross')!;

    // Step 1: Bông hoa cúc — 4 cạnh trắng (D) quanh tâm vàng (U)
    const step0 = lesson.steps[0] as CurriculumStep;
    expect(step0.setup).toBe('L2 R2 F2 B2');
    const daisyState = stateAfter(step0.setup!, '');
    expect(face(daisyState, 'U')[1][1]).toBe('U');
    expect(face(daisyState, 'U')[0][1]).toBe('D');
    expect(face(daisyState, 'U')[1][0]).toBe('D');
    expect(face(daisyState, 'U')[1][2]).toBe('D');
    expect(face(daisyState, 'U')[2][1]).toBe('D');
    expect(face(daisyState, 'U')[0][0]).toBe('U');
    expect(face(daisyState, 'U')[0][2]).toBe('U');
    expect(face(daisyState, 'U')[2][0]).toBe('U');
    expect(face(daisyState, 'U')[2][2]).toBe('U');

    // Step 2 (algo-cross-flip) + basic-2-case-flip: hạ cạnh trắng tầng giữa xuống mặt D
    for (const stepId of ['basic-2-step-2', 'basic-2-case-flip']) {
      const idx = lesson.steps.findIndex((s) => s.id === stepId);
      const step = lesson.steps[idx] as CurriculumStep;
      const demo = getStepDemo(lesson, idx);
      expect(demo.setupMoves).toBe("U L U' F");
      expect(demo.notation).toBe("F' U L' U'");
      const start = stateAfter(demo.setupMoves);
      expect(isWhiteCrossSolved(new CubeEngine(start))).toBe(false);
      // Cạnh trắng đang ở tầng giữa (FL/BL) hướng ra hông
      expect(face(start, 'L')[1][2]).toBe('D');
      expect(face(start, 'B')[1][2]).toBe('D');
      const after = stateAfter(demo.setupMoves, demo.notation);
      expect(isWhiteCrossSolved(new CubeEngine(after))).toBe(true);
      expect(after).toBe(SOLVED_STATE_STRING);

      const copy = `${step.body} ${step.hint ?? ''}`;
      expect(copy, stepId).toMatch(/chữ thập trắng/i);
      expect(copy, stepId).toMatch(/mặt D/);
      expect(copy, stepId).not.toMatch(/quanh tâm vàng/i);
      expect(copy, stepId).not.toMatch(/lật cạnh lên/i);
    }

    // Step 3 (algo-cross-land) + basic-2-case-land: hạ 4 cánh trên U xuống D
    for (const stepId of ['basic-2-step-3', 'basic-2-case-land']) {
      const idx = lesson.steps.findIndex((s) => s.id === stepId);
      const demo = getStepDemo(lesson, idx);
      expect(demo.setupMoves).toBe('L2 B2 R2 F2');
      expect(demo.notation).toBe('F2 R2 B2 L2');
      const start = stateAfter(demo.setupMoves);
      expect(isWhiteCrossSolved(new CubeEngine(start))).toBe(false);
      // 4 cạnh trắng ở mặt U, màu hông đã khớp tâm F/R/B/L
      expect(face(start, 'F')[0][1]).toBe('F');
      expect(face(start, 'R')[0][1]).toBe('R');
      expect(face(start, 'B')[0][1]).toBe('B');
      expect(face(start, 'L')[0][1]).toBe('L');
      const after = stateAfter(demo.setupMoves, demo.notation);
      expect(isWhiteCrossSolved(new CubeEngine(after))).toBe(true);
      expect(after).toBe(SOLVED_STATE_STRING);
    }
  });

  it('basic-3: 4 góc tầng 1 — tìm góc, tay phải, tay trái, twist bậc 6 và case-slot tại UFL', () => {
    const lesson = LESSONS_BY_ID.get('basic-3-first-corners')!;

    // Step 1: tìm góc trắng — setup R U R' U' đưa góc DFR lên UFR, cross vẫn nguyên
    const demo0 = getStepDemo(lesson, 0);
    expect(demo0.setupMoves).toBe("R U R' U'");
    const start0 = stateAfter(demo0.setupMoves);
    expect(isWhiteCrossSolved(new CubeEngine(start0))).toBe(true);
    expect(isFirstLayerSolved(new CubeEngine(start0))).toBe(false);
    expect(isCornerColors(start0, ['U', 2, 2], ['F', 0, 2], ['R', 0, 0], ['D', 'F', 'R'])).toBe(true);

    // Step 2 (algo-right-hand) + case-right-twist: lặp 5 lần sau 1 lần setup = bậc 6 -> solved
    const demo1 = getStepDemo(lesson, 1);
    expect(demo1.setupMoves).toBe("R U R' U'");
    expect(demo1.notation).toBe("R U R' U'");
    const caseRightIdx = lesson.steps.findIndex((s) => s.id === 'basic-3-case-right-twist');
    const demoRightCase = getStepDemo(lesson, caseRightIdx);
    const rightSolved = stateAfter(demoRightCase.setupMoves, demoRightCase.notation);
    expect(isFirstLayerSolved(new CubeEngine(rightSolved))).toBe(true);
    expect(rightSolved).toBe(SOLVED_STATE_STRING);

    // Step 3 (algo-left-hand) + case-left-twist: góc DFL lên UFL, lặp 5 lần -> solved
    const demo2 = getStepDemo(lesson, 2);
    expect(demo2.setupMoves).toBe("L' U' L U");
    expect(demo2.notation).toBe("L' U' L U");
    const startLeft = stateAfter(demo2.setupMoves);
    expect(isWhiteCrossSolved(new CubeEngine(startLeft))).toBe(true);
    expect(isFirstLayerSolved(new CubeEngine(startLeft))).toBe(false);
    expect(isCornerColors(startLeft, ['U', 2, 0], ['F', 0, 0], ['L', 0, 2], ['D', 'F', 'L'])).toBe(true);
    const caseLeftIdx = lesson.steps.findIndex((s) => s.id === 'basic-3-case-left-twist');
    const demoLeftCase = getStepDemo(lesson, caseLeftIdx);
    const leftSolved = stateAfter(demoLeftCase.setupMoves, demoLeftCase.notation);
    expect(isFirstLayerSolved(new CubeEngine(leftSolved))).toBe(true);
    expect(leftSolved).toBe(SOLVED_STATE_STRING);

    // basic-3-case-slot: setup R U R' đặt góc DFR tại UFL (trước–trái), R U' R' đưa vào khe DFR
    const slotIdx = lesson.steps.findIndex((s) => s.id === 'basic-3-case-slot');
    const slotStep = lesson.steps[slotIdx]!;
    const slotDemo = getStepDemo(lesson, slotIdx);
    expect(slotDemo.setupMoves).toBe("R U R'");
    expect(slotDemo.notation).toBe("R U' R'");
    const slotStart = stateAfter(slotDemo.setupMoves);
    expect(isFirstLayerSolved(new CubeEngine(slotStart))).toBe(false);
    expect(face(slotStart, 'U')[2][0]).toBe('F');
    expect(face(slotStart, 'F')[0][0]).toBe('R');
    expect(face(slotStart, 'L')[0][2]).toBe('D');
    expect(slotStep.body).toMatch(/trước–trái \(UFL\)/);
    const slotEnd = stateAfter(slotDemo.setupMoves, slotDemo.notation);
    expect(isFirstLayerSolved(new CubeEngine(slotEnd))).toBe(true);
    expect(slotEnd).toBe(SOLVED_STATE_STRING);
  });

  it('basic-5: phân biệt đúng hướng chữ L cho F (9–12 giờ) vs f (3–6 giờ) và mọi case', () => {
    const lesson = LESSONS_BY_ID.get('basic-5-yellow-cross')!;

    // Step 1: setup F U R U' R' F' tạo thanh ngang (UL + UR)
    const demo0 = getStepDemo(lesson, 0);
    const start0 = stateAfter(demo0.setupMoves);
    expect(isFirstTwoLayersSolved(new CubeEngine(start0))).toBe(true);
    expect(yellowEdgesOnU(start0)).toEqual({ UB: false, UR: true, UF: false, UL: true });

    // Step 2: text nêu rõ 9–12 giờ cho F và 3–6 giờ cho f
    const step2 = lesson.steps.find((s) => s.id === 'basic-5-step-2')!;
    expect(step2.body).toMatch(/9–12 giờ/);
    expect(step2.body).toMatch(/3–6 giờ/);
    const demo1 = getStepDemo(lesson, 1);
    expect(stateAfter(demo1.setupMoves, demo1.notation)).toBe(SOLVED_STATE_STRING);

    // Chứng minh toán học 4 tổ hợp đặt chữ L:
    // L ở 3–6 giờ (UR + UF)
    const lAt3_6 = stateAfter("f U R U' R' f'");
    expect(yellowEdgesOnU(lAt3_6)).toEqual({ UB: false, UR: true, UF: true, UL: false });
    // f ở 3–6 giờ -> chữ thập ngay lập tức
    expect(isYellowCrossSolved(new CubeEngine(new CubeEngine(lAt3_6).applyMoves("f R U R' U' f'").getStateString()))).toBe(true);
    // F ở 3–6 giờ -> thanh dọc (UB + UF), không ra thanh ngang
    expect(yellowEdgesOnU(new CubeEngine(lAt3_6).applyMoves("F R U R' U' F'").getStateString())).toEqual({
      UB: true,
      UR: false,
      UF: true,
      UL: false,
    });

    // L ở 9–12 giờ (UB + UL = U2 từ 3–6 giờ)
    const lAt9_12 = new CubeEngine(lAt3_6).applyMoves('U2').getStateString();
    expect(yellowEdgesOnU(lAt9_12)).toEqual({ UB: true, UR: false, UF: false, UL: true });
    // F ở 9–12 giờ -> thanh ngang (UL + UR) -> F lần nữa -> chữ thập
    const afterFOnce = new CubeEngine(lAt9_12).applyMoves("F R U R' U' F'").getStateString();
    expect(yellowEdgesOnU(afterFOnce)).toEqual({ UB: false, UR: true, UF: false, UL: true });
    const afterFTwice = new CubeEngine(afterFOnce).applyMoves("F R U R' U' F'").getStateString();
    expect(isYellowCrossSolved(new CubeEngine(afterFTwice))).toBe(true);
    // f ở 9–12 giờ -> mất hết cạnh vàng (thế chấm = 0 cạnh)
    expect(yellowEdgeCount(new CubeEngine(lAt9_12).applyMoves("f R U R' U' f'").getStateString())).toBe(0);

    // Case line, L, dot
    const lineIdx = lesson.steps.findIndex((s) => s.id === 'basic-5-case-line');
    const lineDemo = getStepDemo(lesson, lineIdx);
    expect(yellowEdgesOnU(stateAfter(lineDemo.setupMoves))).toEqual({ UB: false, UR: true, UF: false, UL: true });
    expect(stateAfter(lineDemo.setupMoves, lineDemo.notation)).toBe(SOLVED_STATE_STRING);

    const lIdx = lesson.steps.findIndex((s) => s.id === 'basic-5-case-l');
    const lStep = lesson.steps[lIdx]!;
    const lDemo = getStepDemo(lesson, lIdx);
    expect(lStep.body).toMatch(/3–6 giờ/);
    expect(yellowEdgesOnU(stateAfter(lDemo.setupMoves))).toEqual({ UB: false, UR: true, UF: true, UL: false });
    expect(stateAfter(lDemo.setupMoves, lDemo.notation)).toBe(SOLVED_STATE_STRING);

    const dotIdx = lesson.steps.findIndex((s) => s.id === 'basic-5-case-dot');
    const dotDemo = getStepDemo(lesson, dotIdx);
    const dotStart = stateAfter(dotDemo.setupMoves);
    expect(yellowEdgeCount(dotStart)).toBe(0);
    expect(isFirstTwoLayersSolved(new CubeEngine(dotStart))).toBe(true);
    const dotMid = new CubeEngine(dotStart).applyMoves("F R U R' U' F'").getStateString();
    expect(yellowEdgesOnU(dotMid)).toEqual({ UB: false, UR: true, UF: true, UL: false });
    expect(stateAfter(dotDemo.setupMoves, dotDemo.notation)).toBe(SOLVED_STATE_STRING);

    // Quiz 2 nêu rõ công thức rộng f R U R' U' f'
    const quiz2 = lesson.quiz.find((q) => q.id === 'basic-5-quiz-2')!;
    expect(quiz2.question).toContain("f R U R' U' f'");
  });

  it('basic-6: Sune giữ cạnh trước (UF) & lật mặt vàng; Niklas giữ góc trước–phải (UFR)', () => {
    const lesson = LESSONS_BY_ID.get('basic-6-yellow-align')!;
    const sune = ALGORITHMS_BY_ID.get('algo-sune')!;
    const niklas = ALGORITHMS_BY_ID.get('algo-niklas')!;

    // Step 1 + basic-6-case-sune
    const step1 = lesson.steps[0]!;
    expect(step1.body).toMatch(/phía trước/);
    expect(step1.body).not.toMatch(/phía sau/);
    const demo0 = getStepDemo(lesson, 0);
    expect(demo0.setupMoves).toBe(sune.setupMoves);
    expect(demo0.notation).toBe(sune.notation);
    const suneStart = stateAfter(demo0.setupMoves);
    expect(isFirstTwoLayersSolved(new CubeEngine(suneStart))).toBe(true);
    expect(isYellowCrossSolved(new CubeEngine(suneStart))).toBe(true);
    expect(isYellowFaceSolved(new CubeEngine(suneStart))).toBe(false);
    // Sune giữ cố định cạnh trước (UF), hoán vị 3 cạnh còn lại (UR, UB, UL)
    expect(face(suneStart, 'F')[0][1]).toBe('F');
    expect(face(suneStart, 'R')[0][1]).not.toBe('R');
    expect(face(suneStart, 'B')[0][1]).not.toBe('B');
    expect(face(suneStart, 'L')[0][1]).not.toBe('L');

    const suneEnd = stateAfter(demo0.setupMoves, demo0.notation);
    expect(isYellowFaceSolved(new CubeEngine(suneEnd))).toBe(true);
    expect(suneEnd).toBe(SOLVED_STATE_STRING);

    const suneCase = lesson.steps.find((s) => s.id === 'basic-6-case-sune')!;
    expect(suneCase.body).toMatch(/3 góc vàng/);
    expect(suneCase.body).toContain("R U R' U R U2 R'");

    // Step 2 + basic-6-case-niklas
    const step2 = lesson.steps[1] as CurriculumStep;
    expect(step2.body).toMatch(/trước–phải \(UFR\)/);
    expect(step2.body).not.toMatch(/sau–phải/);
    const niklasStart = stateAfter(niklas.setupMoves);
    expect(isFirstTwoLayersSolved(new CubeEngine(niklasStart))).toBe(true);
    // 4 cạnh U vẫn khớp tâm
    expect(face(niklasStart, 'F')[0][1]).toBe('F');
    expect(face(niklasStart, 'R')[0][1]).toBe('R');
    expect(face(niklasStart, 'B')[0][1]).toBe('B');
    expect(face(niklasStart, 'L')[0][1]).toBe('L');
    // Góc UFR giữ nguyên tại chỗ, 3 góc còn lại bị đổi chỗ
    expect(face(niklasStart, 'U')[2][2]).toBe('U');
    expect(face(niklasStart, 'F')[0][2]).toBe('F');
    expect(face(niklasStart, 'R')[0][0]).toBe('R');
    expect(isSolved(new CubeEngine(stateAfter(niklas.setupMoves, niklas.notation)))).toBe(false);

    const niklasCaseIdx = lesson.steps.findIndex((s) => s.id === 'basic-6-case-niklas');
    const niklasCase = lesson.steps[niklasCaseIdx]!;
    const niklasDemo = getStepDemo(lesson, niklasCaseIdx);
    expect(niklasCase.body).toMatch(/3 góc/);
    expect(niklasCase.body).toMatch(/trước–phải \(UFR\)/);
    expect(niklasCase.body).not.toMatch(/sau–phải/);
    expect(stateAfter(niklasDemo.setupMoves, niklasDemo.notation)).toBe(SOLVED_STATE_STRING);
  });

  it('basic-7: step-1 dùng thế twist thuần 2 góc ở tầng U; case-twist và case-ua (3 cạnh) khớp hoàn toàn', () => {
    const lesson = LESSONS_BY_ID.get('basic-7-final-solve')!;

    // Step 1: giữ mặt vàng ở trên (F2L nguyên, chữ thập vàng + cạnh U đúng, UFR & UBR bị twist tại chỗ)
    const demo0 = getStepDemo(lesson, 0);
    const start0 = stateAfter(demo0.setupMoves);
    expect(isFirstTwoLayersSolved(new CubeEngine(start0))).toBe(true);
    expect(isYellowCrossSolved(new CubeEngine(start0))).toBe(true);
    expect(isYellowFaceSolved(new CubeEngine(start0))).toBe(false);
    // 4 cạnh U đúng màu hông
    expect(face(start0, 'F')[0][1]).toBe('F');
    expect(face(start0, 'R')[0][1]).toBe('R');
    expect(face(start0, 'B')[0][1]).toBe('B');
    expect(face(start0, 'L')[0][1]).toBe('L');
    // UFR và UBR đúng khe nhưng sai hướng vàng
    expect(isCornerColors(start0, ['U', 2, 2], ['F', 0, 2], ['R', 0, 0], ['U', 'F', 'R'])).toBe(true);
    expect(face(start0, 'U')[2][2]).not.toBe('U');
    expect(isCornerColors(start0, ['U', 0, 2], ['B', 0, 0], ['R', 0, 2], ['U', 'B', 'R'])).toBe(true);
    expect(face(start0, 'U')[0][2]).not.toBe('U');
    // Giải được bằng R' D' R D và chỉ xoay U đổi góc
    const rd = "R' D' R D";
    const solvedFromStep1 = new CubeEngine(start0)
      .applyMoves([rd, rd, rd, rd, 'U', rd, rd, "U'"].join(' '))
      .getStateString();
    expect(solvedFromStep1).toBe(SOLVED_STATE_STRING);

    // Step 2: algo-final-corners bậc 6
    const demo1 = getStepDemo(lesson, 1);
    expect(demo1.algorithm?.id).toBe('algo-final-corners');
    expect(runAlgorithmCheck(demo1.algorithm!)).toBe(true);

    // Case twist: không tuyên bố sai "1 góc vàng bị lật", setup + 5x (R' D' R D) về solved
    const twistIdx = lesson.steps.findIndex((s) => s.id === 'basic-7-case-twist');
    const twistStep = lesson.steps[twistIdx]!;
    const twistDemo = getStepDemo(lesson, twistIdx);
    expect(twistStep.body).not.toContain('1 góc vàng bị lật sai hướng');
    expect(twistStep.body).toContain('UFR');
    expect(isSolved(new CubeEngine(stateAfter(twistDemo.setupMoves)))).toBe(false);
    expect(stateAfter(twistDemo.setupMoves, twistDemo.notation)).toBe(SOLVED_STATE_STRING);

    // Case Ua-Perm: chỉ hoán vị 3 CẠNH, giữ nguyên 4 góc và mặt vàng
    const uaIdx = lesson.steps.findIndex((s) => s.id === 'basic-7-case-ua');
    const uaStep = lesson.steps[uaIdx] as CurriculumStep;
    const uaDemo = getStepDemo(lesson, uaIdx);
    expect(uaStep.title).toMatch(/3 cạnh/);
    expect(uaStep.body).toMatch(/3 cạnh sai vị trí/);
    expect(uaStep.body).not.toMatch(/3 góc/);
    expect(uaStep.hint).toMatch(/3 cạnh/);
    expect(uaStep.hint).not.toMatch(/3 góc/);
    expect(uaDemo.setupMoves).toBe("R2 U R U R' U' R' U' R' U R'");
    expect(uaDemo.notation).toBe("R U' R U R U R U' R' U' R2");

    const uaStart = stateAfter(uaDemo.setupMoves);
    expect(isFirstTwoLayersSolved(new CubeEngine(uaStart))).toBe(true);
    expect(isYellowFaceSolved(new CubeEngine(uaStart))).toBe(true);
    // 4 góc tầng U đứng yên tại nhà, 3 cạnh F/L/R hoán vị vòng
    expect(face(uaStart, 'F')[0].join('')).toBe('FRF');
    expect(face(uaStart, 'L')[0].join('')).toBe('LFL');
    expect(face(uaStart, 'R')[0].join('')).toBe('RLR');
    expect(face(uaStart, 'B')[0].join('')).toBe('BBB');
    expect(stateAfter(uaDemo.setupMoves, uaDemo.notation)).toBe(SOLVED_STATE_STRING);
  });

  it('adv-3: đủ 10 công thức 2-Look OLL + 4 step đồng bộ text, setupMoves và targetState', () => {
    const lesson = LESSONS_BY_ID.get('adv-3-oll-2look')!;
    expect(lesson.algorithmIds).toHaveLength(10);

    // Step 2: chữ L ở 3–6 giờ biến thẳng thành chữ thập vàng (không phải thanh ngang)
    const step2 = lesson.steps[1] as CurriculumStep;
    expect(step2.body).toMatch(/3–6 giờ/);
    expect(step2.body).not.toMatch(/9 giờ/);
    expect(step2.body).toMatch(/chữ thập vàng/);
    expect(step2.hint).toMatch(/chữ thập vàng/);
    expect(step2.hint).not.toMatch(/thanh ngang/);

    // Tất cả 4 step trong adv-3 đều giải từ thế setup (không solved) về F2L + OLL solved
    for (let i = 0; i < lesson.steps.length; i += 1) {
      const demo = getStepDemo(lesson, i);
      expect(demo.hasExplicitMoves).toBe(true);
      const start = stateAfter(demo.setupMoves);
      expect(isSolved(new CubeEngine(start)), lesson.steps[i]!.id).toBe(false);
      expect(isFirstTwoLayersSolved(new CubeEngine(start)), lesson.steps[i]!.id).toBe(true);
      const end = stateAfter(demo.setupMoves, demo.notation);
      expect(isFirstTwoLayersSolved(new CubeEngine(end)), lesson.steps[i]!.id).toBe(true);
      expect(isYellowFaceSolved(new CubeEngine(end)), lesson.steps[i]!.id).toBe(true);
      expect(end, lesson.steps[i]!.id).toBe(SOLVED_STATE_STRING);
    }

    // Kiểm tra chi tiết cả 10 thuật toán OLL của adv-3
    const crossIds = new Set(['algo-yellow-cross', 'algo-oll-cross-l', 'algo-oll-cross-dot']);
    for (const algoId of lesson.algorithmIds) {
      const algo = ALGORITHMS_BY_ID.get(algoId)!;
      const start = stateAfter(algo.setupMoves);
      const end = stateAfter(algo.setupMoves, algo.notation);
      expect(isFirstTwoLayersSolved(new CubeEngine(start)), algoId).toBe(true);
      expect(isSolved(new CubeEngine(start)), algoId).toBe(false);
      if (crossIds.has(algoId)) {
        expect(isYellowCrossSolved(new CubeEngine(start)), algoId).toBe(false);
        expect(isYellowCrossSolved(new CubeEngine(end)), algoId).toBe(true);
      } else {
        expect(isYellowCrossSolved(new CubeEngine(start)), algoId).toBe(true);
        expect(isYellowFaceSolved(new CubeEngine(start)), algoId).toBe(false);
        expect(isYellowFaceSolved(new CubeEngine(end)), algoId).toBe(true);
      }
      expect(isFirstTwoLayersSolved(new CubeEngine(end)), algoId).toBe(true);
      expect(runAlgorithmCheck(algo), algoId).toBe(true);
    }

    // algo-oll-u: 2 góc sau đã vàng, 2 góc trước có đèn pha phía trước (F[0][0] & F[0][2])
    const ollU = ALGORITHMS_BY_ID.get('algo-oll-u')!;
    const ollUStart = stateAfter(ollU.setupMoves);
    expect(face(ollUStart, 'U')[0][0]).toBe('U');
    expect(face(ollUStart, 'U')[0][2]).toBe('U');
    expect(face(ollUStart, 'U')[2][0]).not.toBe('U');
    expect(face(ollUStart, 'U')[2][2]).not.toBe('U');
    expect(face(ollUStart, 'F')[0][0]).toBe('U');
    expect(face(ollUStart, 'F')[0][2]).toBe('U');
    expect(ollU.description).toMatch(/hai góc trước/i);
    expect(ollU.description).toMatch(/đèn pha/i);
  });
});

describe('curriculum sync — invariants toàn cục', () => {
  it('mọi lesson.algorithmIds hợp lệ và mọi algorithm đều được tham chiếu', () => {
    const referenced = new Set<string>();
    for (const lesson of LESSONS) {
      expect(lesson.algorithmIds.length).toBeGreaterThan(0);
      for (const id of lesson.algorithmIds) {
        const algo = ALGORITHMS_BY_ID.get(id);
        expect(algo, `${lesson.id} -> ${id}`).toBeDefined();
        expect(algo!.notation.trim().length).toBeGreaterThan(0);
        referenced.add(id);
      }
    }
    for (const algo of ALGORITHMS) {
      expect(referenced.has(algo.id), `${algo.id} không được bài nào tham chiếu`).toBe(true);
    }
  });

  it('28/28 algorithms có setupMoves không rỗng, parseMoves hợp lệ và pass runAlgorithmCheck', () => {
    expect(ALGORITHMS).toHaveLength(28);
    for (const algo of ALGORITHMS) {
      expect(typeof algo.setupMoves, `${algo.id} thiếu setupMoves`).toBe('string');
      expect(algo.setupMoves.trim().length, `${algo.id} setupMoves rỗng`).toBeGreaterThan(0);
      expect(parseMoves(algo.setupMoves).length, `${algo.id} parseMoves`).toBeGreaterThan(0);
      expect(runAlgorithmCheck(algo), `${algo.id} runAlgorithmCheck`).toBe(true);
    }
  });

  it('mọi bước của 7 bài lỗi đều parse được setupMoves và moveSequence hợp lệ', () => {
    const targetLessonIds = [
      'basic-1-notation',
      'basic-2-white-cross',
      'basic-3-first-corners',
      'basic-5-yellow-cross',
      'basic-6-yellow-align',
      'basic-7-final-solve',
      'adv-3-oll-2look',
    ];
    for (const lessonId of targetLessonIds) {
      const lesson = LESSONS_BY_ID.get(lessonId)!;
      for (let i = 0; i < lesson.steps.length; i += 1) {
        const demo = getStepDemo(lesson, i);
        if (demo.setupMoves) {
          expect(parseMoves(demo.setupMoves).length, `${lessonId}/${lesson.steps[i]!.id} setup`).toBeGreaterThan(0);
        }
        if (demo.notation) {
          expect(parseMoves(demo.notation).length, `${lessonId}/${lesson.steps[i]!.id} notation`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('không còn lỗi đánh máy dính số trong toàn bộ 72 step', () => {
    const typo = /đưa4|với3|góc9|cả6|đổi3/;
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        expect(step.title, `${lesson.id}/${step.id} title`).not.toMatch(typo);
        expect(step.body, `${lesson.id}/${step.id} body`).not.toMatch(typo);
        expect(step.hint, `${lesson.id}/${step.id} hint`).not.toMatch(typo);
      }
    }
  });
});

/**
 * Audit ký hiệu (notation) của toàn bộ ALGORITHMS trong shared/curriculum.ts.
 *
 * Mục đích: bắt lỗi notation thật, không che. Với mỗi thuật toán:
 *  1. Bậc (order) phải hữu hạn và <= 24. `algorithmOrder` trả null khi vượt 24.
 *  2. Thuật toán "giải thế" (có lessonIds và không phải thuật toán nhận dạng)
 *     phải đưa khối từ solved về solved sau đúng `order` lần lặp.
 *     Thuật toán nhận dạng (lessonIds rỗng hoặc mô tả nói rõ là nhận dạng) chỉ
 *     cần order hữu hạn — không ép apply-order về solved.
 *
 * Engine là nguồn sự thật: test chỉ đọc shared/cubeEngine.ts, không sửa engine.
 */

import { describe, expect, it } from 'vitest';
import { ALGORITHMS } from '../../shared/curriculum';
import { algorithmOrder, applyMoves, createSolvedCube, isSolved } from '../../shared/cubeEngine';
import type { Algorithm } from '../../shared/types';

const MAX_ORDER = 24;

/** Thuật toán chỉ để nhận dạng/định hướng, không phải chuỗi giải một thế. */
function isRecognitionAlgorithm(algorithm: Algorithm): boolean {
  if (algorithm.lessonIds.length === 0) return true;
  const description = algorithm.description.toLowerCase();
  return ['nhận dạng', 'nhận diện', 'dấu hiệu'].some((keyword) => description.includes(keyword));
}

describe('notation audit — ALGORITHMS', () => {
  it('có ít nhất một thuật toán để audit (tránh test rỗng)', () => {
    expect(ALGORITHMS.length).toBeGreaterThan(0);
  });

  for (const algorithm of ALGORITHMS) {
    const recognition = isRecognitionAlgorithm(algorithm);
    const note = recognition ? ' [nhận dạng: chỉ yêu cầu order hữu hạn]' : ' [giải thế: phải về solved]';

    it(`${algorithm.id} — "${algorithm.notation}" order <= ${MAX_ORDER}${note}`, () => {
      const order = algorithmOrder(algorithm.notation, MAX_ORDER);

      // 1) Order phải hữu hạn: null nghĩa là > 24 (hoặc notation không hợp lệ).
      expect(
        order,
        `${algorithm.id} ("${algorithm.notation}") có order null (> ${MAX_ORDER}) — notation sai hoặc quá dài`,
      ).not.toBeNull();

      // 2) Thuật toán giải thế phải quay về solved sau đúng order lần lặp.
      if (!recognition) {
        const cube = createSolvedCube();
        for (let i = 0; i < (order ?? 0); i += 1) applyMoves(cube, algorithm.notation);
        expect(
          isSolved(cube),
          `${algorithm.id} ("${algorithm.notation}") không về solved sau ${order} lần lặp`,
        ).toBe(true);
      }
    });
  }

  it('mọi order khai báo trong dữ liệu khớp với engine (khi có khai báo)', () => {
    for (const algorithm of ALGORITHMS) {
      if (algorithm.order === undefined) continue;
      const order = algorithmOrder(algorithm.notation, MAX_ORDER);
      expect(order, `${algorithm.id} ("${algorithm.notation}")`).toBe(algorithm.order);
    }
  });
});

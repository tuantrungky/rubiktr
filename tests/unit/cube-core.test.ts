import { describe, expect, it } from 'vitest';
import {
  CORE_RADIUS,
  CUBIE_SIZE,
  CUBIE_GRID,
  CUBE_SIZE,
} from '../../src/cube3d/constants';

describe('cube 3D core geometry', () => {
  it('uses a sphere that cannot pierce the outer plastic layer', () => {
    const outerSurface = CUBE_SIZE + CUBIE_SIZE / 2; // 1.47
    expect(CORE_RADIUS).toBeCloseTo(1.42, 5);
    expect(CORE_RADIUS).toBeLessThan(outerSurface);
    // Bán kính cầu không đổi ở mọi góc xoay nên chỉ cần so với mặt phẳng ngoài.
  });

  it('still covers the cubie groove at x = 0.50 better than the old 2.6 box', () => {
    const halfGrid = CUBE_SIZE / 2; // 0.5 — rãnh giữa hai cubie
    const cover = Math.sqrt(CORE_RADIUS ** 2 - halfGrid ** 2);
    expect(CUBIE_GRID).toBe(3);
    expect(cover).toBeGreaterThan(1.3); // Box(2.6) cũ che tới 1.30
  });
});

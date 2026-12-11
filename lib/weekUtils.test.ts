import { describe, expect, it } from 'vitest';
import { formatWeekRange } from './weekUtils';

describe('formatWeekRange', () => {
  it.each([
    ['2026-12-07', '26.12.07~13'],
    ['2026-09-28', '26.09.28~10.04'],
    ['2026-12-28', '26.12.28~27.01.03'],
  ])('formats the week starting %s', (weekStart, label) => {
    expect(formatWeekRange(weekStart)).toBe(label);
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WeekGrid from './WeekGrid';

vi.mock('@/store/useScheduleStore', () => ({
  useScheduleStore: () => ({ upsertSchedule: vi.fn(), deleteSchedule: vi.fn(), deleteSchedules: vi.fn(), syncDaySchedules: vi.fn() }),
}));

afterEach(() => window.localStorage.clear());

describe('WeekGrid view toggle', () => {
  it('switches between table and cards and remembers the choice', () => {
    const view = render(<WeekGrid weekStart="2026-12-07" schedules={[]} employees={[]} onBreakClick={vi.fn()} />);
    expect(screen.getByRole('table', { name: '직원별 주간 근무표' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '카드' }));
    expect(screen.queryByRole('table', { name: '직원별 주간 근무표' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '카드' })).toHaveAttribute('aria-pressed', 'true');

    view.unmount();
    render(<WeekGrid weekStart="2026-12-07" schedules={[]} employees={[]} onBreakClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: '카드' })).toHaveAttribute('aria-pressed', 'true');
  });
});

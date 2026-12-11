import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WeekTable from './WeekTable';
import type { Employee, WorkSchedule } from '@/types';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/store/useScheduleStore', () => ({
  useScheduleStore: () => ({ upsertSchedule: save, deleteSchedule: vi.fn(), deleteSchedules: vi.fn(), syncDaySchedules: vi.fn() }),
}));

const employee: Employee = { id: 'e', name: '테스트직원', available_roles: ['cashier'], available_days: [1], default_shift_types: ['close'], is_deleted: false, created_at: '' };
const schedule: WorkSchedule = {
  id: 's', employee_id: 'e', work_date: '2026-12-07', shift_type: 'open', start_time: '10:30', end_time: '20:00',
  break_start_time: null, break_end_time: null, created_at: '', updated_at: '', employee,
};

beforeEach(() => save.mockReset().mockResolvedValue(undefined));

describe('WeekTable', () => {
  it('shows the weekly total and edits an existing shift', () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    expect(screen.getByText('8시간')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: '근무 삭제' })).toBeInTheDocument();
  });

  it('opens the day card from the column header', () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    fireEvent.click(screen.getByRole('button', { name: '12월 7일 근무 보기' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName('12/07 (월) 근무');
    expect(within(dialog).getByRole('button', { name: /근무자 추가/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: '전체 선택' })).toBeInTheDocument();
  });

  it('adds a shift with the default type only after saving', async () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    fireEvent.click(screen.getByRole('button', { name: '테스트직원 8일 근무 추가' }));
    expect(save).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: '근무 삭제' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /저장/ }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: '', employee_id: 'e', work_date: '2026-12-08', shift_type: 'close' })));
  });
});

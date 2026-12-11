import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WeekTable from './WeekTable';
import type { Employee, WorkSchedule } from '@/types';

const { save, remove } = vi.hoisted(() => ({ save: vi.fn(), remove: vi.fn() }));
vi.mock('@/store/useScheduleStore', () => ({
  useScheduleStore: () => ({ upsertSchedule: save, deleteSchedule: remove, deleteSchedules: vi.fn(), syncDaySchedules: vi.fn() }),
}));

const employee: Employee = { id: 'e', name: '테스트직원', available_roles: ['cashier'], available_days: [1], default_shift_types: ['close'], is_deleted: false, created_at: '' };
const schedule: WorkSchedule = {
  id: 's', employee_id: 'e', work_date: '2026-12-07', shift_type: 'open', start_time: '10:30', end_time: '20:00',
  break_start_time: null, break_end_time: null, created_at: '', updated_at: '', employee,
};

beforeEach(() => {
  save.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
});

describe('WeekTable', () => {
  it('shows the weekly total and edits an existing shift', () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    expect(screen.getByText('8시간')).toBeInTheDocument();
    fireEvent.doubleClick(screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: '근무 삭제' })).toBeInTheDocument();
  });

  it('shows the daily headcount with the type breakdown in the last row', () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    const row = screen.getByRole('row', { name: /^인원/ });
    expect(within(row).getByText('1명')).toBeInTheDocument();
    expect(within(row).getAllByText('0명')).toHaveLength(6);
    expect(row).toHaveTextContent('오픈 1');
  });

  it('emphasizes only times that differ from the shift default', () => {
    const early: WorkSchedule = { ...schedule, id: 't', work_date: '2026-12-08', end_time: '17:00' };
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule, early]} employees={[employee]} />);
    expect(screen.getByText('10:30~17:00')).toHaveClass('week-table__time--changed');
    expect(screen.getByText('10:30~20:00')).not.toHaveClass('week-table__time--changed');
  });

  it('selects on a single click without opening', () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    const cell = screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' });
    fireEvent.click(cell, { detail: 1 });
    expect(cell).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('moves with arrow keys and opens with Enter', async () => {
    const second: Employee = { ...employee, id: 'f', name: '하직원' };
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee, second]} />);
    screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: '테스트직원 8일 근무 추가' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: '하직원 8일 근무 추가' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}{ArrowUp}{ArrowLeft}');
    expect(screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('deletes the selected shift with the Delete key only after confirmation', async () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    screen.getByRole('button', { name: '테스트직원 7일 오픈 10:30~20:00 수정' }).focus();
    await userEvent.keyboard('{Delete}');
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('s'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('ignores the Delete key on an empty cell', async () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    screen.getByRole('button', { name: '테스트직원 8일 근무 추가' }).focus();
    await userEvent.keyboard('{Delete}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a shift with the default type only after saving', async () => {
    render(<WeekTable weekStart="2026-12-07" schedules={[schedule]} employees={[employee]} />);
    fireEvent.doubleClick(screen.getByRole('button', { name: '테스트직원 8일 근무 추가' }));
    expect(save).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: '근무 삭제' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /저장/ }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: '', employee_id: 'e', work_date: '2026-12-08', shift_type: 'close' })));
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import EmployeeRow from './EmployeeRow';
import type { WorkSchedule } from '@/types';

vi.mock('@/store/useScheduleStore', () => ({ useScheduleStore: () => ({ upsertSchedule: vi.fn(), deleteSchedule: vi.fn() }) }));

const schedule: WorkSchedule = {
  id: 's', employee_id: 'e', work_date: '2026-12-07', shift_type: 'open', start_time: '10:30', end_time: '20:00',
  break_start_time: null, break_end_time: null, created_at: '', updated_at: '',
  employee: { id: 'e', name: '테스트직원', available_roles: [], available_days: [1], default_shift_types: ['open'], is_deleted: false, created_at: '' },
};

describe('keyboard access to a shift row', () => {
  it('opens the editor with Enter on the employee name', async () => {
    render(<EmployeeRow schedule={schedule} isSelected={false} onToggleSelect={vi.fn()} variant="mobile" />);
    screen.getByRole('button', { name: '테스트직원' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('selects the row from the avatar with Space without opening the editor', async () => {
    const select = vi.fn();
    render(<EmployeeRow schedule={schedule} isSelected={false} onToggleSelect={select} variant="mobile" />);
    screen.getByRole('button', { name: '테스트직원 선택' }).focus();
    await userEvent.keyboard(' ');
    expect(select).toHaveBeenCalledWith('s');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

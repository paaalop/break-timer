import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmployeeRow from './EmployeeRow';
import DayCard from './DayCard';
import type { WorkSchedule } from '@/types';

const { save, remove, removeMany } = vi.hoisted(() => ({ save: vi.fn(), remove: vi.fn(), removeMany: vi.fn() }));
vi.mock('@/store/useScheduleStore', () => ({
  useScheduleStore: () => ({ upsertSchedule: save, deleteSchedule: remove, deleteSchedules: removeMany, syncDaySchedules: vi.fn() }),
}));

const schedule: WorkSchedule = {
  id: 'schedule', employee_id: 'employee', work_date: '2026-12-07', shift_type: 'open',
  start_time: '10:30', end_time: '17:00', break_start_time: null, break_end_time: null,
  created_at: '', updated_at: '',
  employee: { id: 'employee', name: '테스트직원', available_roles: ['cashier'], available_days: [1], default_shift_types: ['open'], is_deleted: false, created_at: '' },
};

function openEditor(entry: WorkSchedule = schedule) {
  render(<EmployeeRow schedule={entry} isSelected={false} onToggleSelect={vi.fn()} variant="mobile" />);
  fireEvent.click(screen.getByText('테스트직원'));
  return screen.getByRole('dialog');
}

beforeEach(() => {
  save.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  removeMany.mockReset().mockResolvedValue(undefined);
});

describe('shift time editing', () => {
  it('shows the stored times of a fixed-type shift and keeps them when switching to custom', async () => {
    const dialog = openEditor();
    expect(within(dialog).getByRole('button', { name: '17:00' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '직접입력' }));
    expect(within(dialog).getByRole('button', { name: '17:00' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '변경사항 저장' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ shift_type: 'open', start_time: '10:30', end_time: '17:00' })));
  });

  it('restores the default times on request without changing the type', async () => {
    const dialog = openEditor();
    fireEvent.click(within(dialog).getByRole('button', { name: /기본 시간으로 되돌리기/ }));
    expect(within(dialog).getByRole('button', { name: '20:00' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /기본 시간으로 되돌리기/ })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '변경사항 저장' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ shift_type: 'open', end_time: '20:00' })));
  });

  it('blocks saving when the end time is not after the start time', () => {
    const dialog = openEditor({ ...schedule, start_time: '17:00', end_time: '17:00' });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('종료 시간을 시작 시간보다 늦게');
    expect(within(dialog).getByRole('button', { name: '변경사항 저장' })).toBeDisabled();
  });
});

describe('failures stay visible', () => {
  it('keeps the editor open with a message when saving fails', async () => {
    save.mockRejectedValue(new Error('network'));
    const dialog = openEditor();
    fireEvent.click(within(dialog).getByRole('button', { name: '변경사항 저장' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('저장하지 못했습니다');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('keeps the delete confirmation open with a message when deleting fails', async () => {
    remove.mockRejectedValue(new Error('network'));
    fireEvent.click(within(openEditor()).getByRole('button', { name: '근무 삭제' }));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(await screen.findByText(/삭제하지 못했습니다/)).toBeInTheDocument();
  });
});

describe('bulk delete', () => {
  it('deletes only after confirmation', async () => {
    render(<DayCard date="2026-12-07" schedules={[schedule]} employees={[schedule.employee!]} />);
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '삭제 (1)' }));
    expect(removeMany).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(removeMany).toHaveBeenCalledWith(['schedule']));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('editor context', () => {
  it('shows the date in the dialog title and the employee name in the body', () => {
    const dialog = openEditor();
    expect(dialog).toHaveAccessibleName(/근무 수정\s*12\/07 \(월\)/);
    expect(within(dialog).getByText('테스트직원')).toBeInTheDocument();
  });
});

describe('initial focus', () => {
  it('does not start on the delete button in the mobile sheet', async () => {
    const dialog = openEditor();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(within(dialog).getByRole('button', { name: '근무 삭제' }));
  });
});

describe('desktop time typing', () => {
  const desktop = () => vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  afterEach(() => vi.unstubAllGlobals());

  it('accepts digits without a colon and saves with Enter', async () => {
    desktop();
    const dialog = openEditor();
    const end = within(dialog).getByRole('textbox', { name: '종료 시간' });
    fireEvent.change(end, { target: { value: '1830' } });
    fireEvent.keyDown(end, { key: 'Enter' });
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ start_time: '10:30', end_time: '18:30' })));
  });

  it.each([
    ['25:00', '처럼 입력해 주세요'],
    ['23:00', '영업시간'],
    ['10:30', '늦게 설정'],
  ])('blocks saving the end time %s', (value, message) => {
    desktop();
    const dialog = openEditor();
    fireEvent.change(within(dialog).getByRole('textbox', { name: '종료 시간' }), { target: { value } });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(message);
    expect(within(dialog).getByRole('button', { name: '저장' })).toBeDisabled();
  });
});

describe('focus when opened by touch', () => {
  afterEach(() => { delete document.documentElement.dataset.input; });

  it('focuses the sheet itself so no button looks selected', async () => {
    render(<EmployeeRow schedule={schedule} isSelected={false} onToggleSelect={vi.fn()} variant="mobile" />);
    fireEvent.pointerDown(screen.getByText('테스트직원'));
    document.documentElement.dataset.input = 'pointer';
    fireEvent.click(screen.getByText('테스트직원'));
    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(dialog).toHaveFocus());
  });
});

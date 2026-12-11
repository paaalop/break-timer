import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WeekTable from './WeekTable';
import UndoShortcut from './UndoShortcut';
import DayCard from './DayCard';
import { clearHistory } from '@/lib/scheduleHistory';
import type { Employee, WorkSchedule } from '@/types';

const { save, remove, removeMany } = vi.hoisted(() => ({ save: vi.fn(), remove: vi.fn(), removeMany: vi.fn() }));
vi.mock('@/store/useScheduleStore', () => ({
  useScheduleStore: () => ({ upsertSchedule: save, deleteSchedule: remove, deleteSchedules: removeMany, syncDaySchedules: vi.fn() }),
}));

const employee: Employee = { id: 'e', name: '테스트직원', available_roles: ['cashier'], available_days: [1], default_shift_types: ['close'], is_deleted: false, created_at: '' };
const schedule: WorkSchedule = {
  id: 's', employee_id: 'e', work_date: '2026-12-07', shift_type: 'open', start_time: '10:30', end_time: '20:00',
  break_start_time: null, break_end_time: null, created_at: '', updated_at: '', employee,
};

beforeEach(() => {
  clearHistory();
  save.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  removeMany.mockReset().mockResolvedValue(undefined);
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

describe('WeekTable multiple selection', () => {
  const second: Employee = { ...employee, id: 'f', name: '하직원' };
  const schedules: WorkSchedule[] = [
    schedule,
    { ...schedule, id: 's2', work_date: '2026-12-09' },
    { ...schedule, id: 's3', employee_id: 'f', employee: second },
  ];
  const renderTable = () => render(<WeekTable weekStart="2026-12-07" schedules={schedules} employees={[employee, second]} />);
  const cell = (name: RegExp) => screen.getByRole('button', { name });
  const selectedCount = () => document.querySelectorAll('[data-selected="true"]').length;

  async function confirmDelete() {
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }

  it('selects a rectangle by dragging and deletes only the shifts inside it', async () => {
    renderTable();
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseEnter(cell(/^하직원 9일/));
    fireEvent.mouseUp(window);
    expect(selectedCount()).toBe(6);
    fireEvent.mouseEnter(cell(/^하직원 12일/));
    expect(selectedCount()).toBe(6);

    fireEvent.keyDown(cell(/^하직원 9일/), { key: 'Delete' });
    expect(screen.getByRole('dialog')).toHaveTextContent('근무 3건을 삭제하시겠습니까?');
    expect(removeMany).not.toHaveBeenCalled();
    await confirmDelete();
    expect(removeMany).toHaveBeenCalledWith(['s', 's2', 's3']);
    expect(selectedCount()).toBe(0);
  });

  it('extends with Shift and arrow keys', async () => {
    renderTable();
    cell(/^테스트직원 7일/).focus();
    await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
    expect(selectedCount()).toBe(3);
    await userEvent.keyboard('{Delete}');
    await confirmDelete();
    expect(removeMany).toHaveBeenCalledWith(['s', 's2']);
  });

  it('adds and removes single cells with Ctrl+click and extends with Shift+click', () => {
    renderTable();
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseDown(cell(/^하직원 7일/), { ctrlKey: true });
    expect(selectedCount()).toBe(2);
    fireEvent.mouseDown(cell(/^하직원 7일/), { ctrlKey: true });
    expect(selectedCount()).toBe(1);
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseDown(cell(/^테스트직원 10일/), { shiftKey: true });
    expect(selectedCount()).toBe(4);
  });

  it('clears the selection with Escape or a click outside the table', () => {
    renderTable();
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.keyDown(cell(/^테스트직원 7일/), { key: 'Escape' });
    expect(selectedCount()).toBe(0);
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseDown(document.body);
    expect(selectedCount()).toBe(0);
  });
});

describe('WeekTable copy and paste', () => {
  const second: Employee = { ...employee, id: 'f', name: '하직원' };
  const vacation: WorkSchedule = { ...schedule, id: 's2', work_date: '2026-12-08', shift_type: 'close', custom_label: '월차', start_time: '12:00', end_time: '17:00' };
  const renderTable = () => render(<WeekTable weekStart="2026-12-07" schedules={[schedule, vacation]} employees={[employee, second]} />);
  const cell = (name: RegExp) => screen.getByRole('button', { name });
  const press = (target: HTMLElement, key: 'c' | 'v') => fireEvent.keyDown(target, { key, code: `Key${key.toUpperCase()}`, ctrlKey: true });

  it('fills every selected empty cell with the copied shift without asking', async () => {
    renderTable();
    press(cell(/^테스트직원 7일/), 'c');
    fireEvent.mouseDown(cell(/^하직원 7일/));
    fireEvent.mouseDown(cell(/^하직원 9일/), { shiftKey: true });
    fireEvent.mouseUp(window);
    press(cell(/^하직원 9일/), 'v');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3));
    expect(save.mock.calls.map(([input]) => [input.employee_id, input.work_date, input.shift_type, input.id])).toEqual([
      ['f', '2026-12-07', 'open', undefined],
      ['f', '2026-12-08', 'open', undefined],
      ['f', '2026-12-09', 'open', undefined],
    ]);
  });

  it('keeps the copied shape and custom label when pasting several shifts', async () => {
    renderTable();
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseDown(cell(/^테스트직원 8일/), { shiftKey: true });
    fireEvent.mouseUp(window);
    press(cell(/^테스트직원 8일/), 'c');
    fireEvent.mouseDown(cell(/^하직원 10일/));
    fireEvent.mouseUp(window);
    press(cell(/^하직원 10일/), 'v');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({
      employee_id: 'f', work_date: '2026-12-11', shift_type: 'close', custom_label: '월차', start_time: '12:00', end_time: '17:00',
    }));
  });

  it('asks before overwriting an existing shift', async () => {
    renderTable();
    press(cell(/^테스트직원 7일/), 'c');
    fireEvent.mouseDown(cell(/^테스트직원 8일/));
    fireEvent.mouseUp(window);
    press(cell(/^테스트직원 8일/), 'v');
    expect(screen.getByRole('dialog')).toHaveTextContent('기존 근무 1건이 바뀝니다');
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '바꾸기' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 's2', shift_type: 'open', custom_label: null })));
  });
});

describe('WeekTable undo and selection outline', () => {
  const props = { weekStart: '2026-12-07', employees: [employee] };
  const cell = (name: RegExp) => screen.getByRole('button', { name });
  const pressUndo = () => fireEvent.keyDown(document.body, { key: 'z', code: 'KeyZ', ctrlKey: true });
  const withUndo = (schedules: WorkSchedule[]) => (
    <>
      <WeekTable {...props} schedules={schedules} />
      <UndoShortcut weekStart={props.weekStart} schedules={schedules} />
    </>
  );

  it('restores shifts deleted from the card view', async () => {
    const card = (schedules: WorkSchedule[]) => (
      <>
        <DayCard date="2026-12-07" schedules={schedules} employees={props.employees} />
        <UndoShortcut weekStart={props.weekStart} schedules={schedules} />
      </>
    );
    const view = render(card([schedule]));
    fireEvent.click(screen.getByRole('checkbox', { name: '전체 선택' }));
    fireEvent.click(screen.getByRole('button', { name: '삭제 (1)' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    view.rerender(card([]));
    pressUndo();
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ work_date: '2026-12-07', shift_type: 'open' })));
  });

  it('restores a deleted shift', async () => {
    const view = render(withUndo([schedule]));
    fireEvent.keyDown(cell(/^테스트직원 7일/), { key: 'Delete' });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    view.rerender(withUndo([]));
    pressUndo();
    await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({
      id: undefined, work_date: '2026-12-07', shift_type: 'open', start_time: '10:30', end_time: '20:00',
    })));
  });

  it('removes pasted shifts', async () => {
    const view = render(withUndo([schedule]));
    fireEvent.keyDown(cell(/^테스트직원 7일/), { key: 'c', code: 'KeyC', ctrlKey: true });
    fireEvent.mouseDown(cell(/^테스트직원 8일/));
    fireEvent.mouseUp(window);
    fireEvent.keyDown(cell(/^테스트직원 8일/), { key: 'v', code: 'KeyV', ctrlKey: true });
    await waitFor(() => expect(save).toHaveBeenCalled());
    view.rerender(withUndo([schedule, { ...schedule, id: 'pasted', work_date: '2026-12-08' }]));
    pressUndo();
    await waitFor(() => expect(removeMany).toHaveBeenCalledWith(['pasted']));
  });

  it('skips an editor that was closed without saving', async () => {
    render(withUndo([schedule]));
    fireEvent.doubleClick(cell(/^테스트직원 7일/));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    pressUndo();
    expect(await screen.findByText('되돌릴 작업이 없습니다.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(removeMany).not.toHaveBeenCalled();
  });

  it('draws the selection border only around the outside', () => {
    render(<WeekTable {...props} schedules={[schedule]} />);
    fireEvent.mouseDown(cell(/^테스트직원 7일/));
    fireEvent.mouseDown(cell(/^테스트직원 8일/), { shiftKey: true });
    expect(cell(/^테스트직원 7일/)).toHaveAttribute('data-edge-right', 'false');
    expect(cell(/^테스트직원 7일/)).toHaveAttribute('data-edge-left', 'true');
    expect(cell(/^테스트직원 8일/)).toHaveAttribute('data-edge-left', 'false');
    expect(cell(/^테스트직원 8일/)).toHaveAttribute('data-edge-right', 'true');
  });
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import EmployeeFormModal from './EmployeeForm';
import EmployeeTable from './EmployeeTable';
import type { Employee } from '@/types';

const employee = {
  id: 'e1',
  name: '김철수',
  available_roles: ['kitchen'],
  available_days: [1, 2],
  default_shift_types: ['open'],
  is_minor: false,
} as unknown as Employee;

describe('EmployeeFormModal', () => {
  it.each(['panel', 'sheet'] as const)('shows validation errors when empty (%s)', async (presentation) => {
    const onSave = vi.fn();
    render(<EmployeeFormModal mode="add" presentation={presentation} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.click(screen.getByRole('button', { name: /등록/ }));
    expect(await screen.findByText('이름을 입력해 주세요.')).toBeTruthy();
    expect(screen.getByText('근무 요일을 1개 이상 선택해 주세요.')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves edited values (panel)', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<EmployeeFormModal mode="edit" presentation="panel" emp={employee} onClose={onClose} onSave={onSave} onDelete={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText('이름 입력'), { target: { value: '김영희' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ name: '김영희', available_days: [1, 2] }));
  });

  it('asks for confirmation before deleting (panel)', async () => {
    const onDelete = vi.fn();
    render(<EmployeeFormModal mode="edit" presentation="panel" emp={employee} onClose={vi.fn()} onSave={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(await screen.findByText('직원을 삭제하시겠습니까?')).toBeTruthy();
  });

  it.each(['panel', 'sheet'] as const)('keeps the form open with an error when saving fails (%s)', async (presentation) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onClose = vi.fn();
    const onSave = vi.fn().mockRejectedValue(new Error('network'));
    render(<EmployeeFormModal mode="edit" presentation={presentation} emp={employee} onClose={onClose} onSave={onSave} />);
    fireEvent.change(screen.getByRole('textbox', { name: '이름' }), { target: { value: '김영희' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했습니다');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: '이름' })).toHaveValue('김영희');
    vi.restoreAllMocks();
  });

  it('shows an error inside the form when deleting fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onDelete = vi.fn().mockRejectedValue(new Error('network'));
    render(<EmployeeFormModal mode="edit" presentation="panel" emp={employee} onClose={vi.fn()} onSave={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    const confirm = await screen.findByRole('dialog', { name: '직원을 삭제하시겠습니까?' });
    fireEvent.click(within(confirm).getByRole('button', { name: '삭제' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('삭제하지 못했습니다');
    vi.restoreAllMocks();
  });

  it('saves with Enter and only when something changed (panel)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const form = (emp: Employee) => (
      <EmployeeFormModal mode="edit" presentation="panel" emp={emp} onClose={onClose} onSave={onSave} />
    );
    const view = render(form(employee));
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: '이름' }), '수{Enter}');
    expect(onSave).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    // 저장에 성공하면 스토어가 갱신된 직원을 내려 준다.
    view.rerender(form({ ...employee, name: '김철수수' }));
    expect(await screen.findByText('저장했습니다.')).toBeInTheDocument();
  });

  it('keeps the stored roles even though the form no longer shows them', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<EmployeeFormModal mode="edit" presentation="sheet" emp={employee} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ available_roles: ['kitchen'] })));
  });

  it('does not give the delete button the first focus in the sheet', async () => {
    document.documentElement.dataset.input = 'keyboard';
    render(<EmployeeFormModal mode="edit" presentation="sheet" emp={employee} onClose={vi.fn()} onSave={vi.fn()} onDelete={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('textbox', { name: '이름' })).toHaveFocus());
  });
});

describe('EmployeeTable', () => {
  it('keeps what is being typed while the list is loading again', () => {
    const props = {
      employees: [employee], selectedIds: [], onToggleSelectAll: vi.fn(), onToggleSelectOne: vi.fn(),
      isAdding: true, onOpenAdd: vi.fn(), onDeleteSelected: vi.fn(), onCancelAdd: vi.fn(),
      onSaveNew: vi.fn(), onUpdate: vi.fn(),
    };
    const view = render(<EmployeeTable {...props} />);
    fireEvent.change(screen.getByRole('textbox', { name: '이름' }), { target: { value: '입력 중' } });
    view.rerender(<EmployeeTable {...props} isLoading />);
    expect(screen.getByRole('textbox', { name: '이름' })).toHaveValue('입력 중');
  });
});

describe('EmployeeTable on PC', () => {
  const second = { ...employee, id: 'e2', name: '박영수' } as Employee;
  const props = {
    employees: [employee, second], selectedIds: [], onToggleSelectAll: vi.fn(), onToggleSelectOne: vi.fn(),
    isAdding: false, onOpenAdd: vi.fn(), onDeleteSelected: vi.fn(), onCancelAdd: vi.fn(),
    onSaveNew: vi.fn(), onUpdate: vi.fn(),
  };

  it('asks before switching employees with unsaved changes', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    render(<EmployeeTable {...props} />);
    const name = () => screen.getByRole('textbox', { name: '이름' });
    // 첫 직원(가나다순)이 바로 열려 있다.
    expect(name()).toHaveValue('김철수');
    fireEvent.change(name(), { target: { value: '김철' } });
    const other = screen.getAllByRole('button', { name: /박영수/ }).at(-1)!;
    fireEvent.click(other);
    expect(await screen.findByText('저장하지 않고 넘어갈까요?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '넘어가기' }));
    expect(name()).toHaveValue('박영수');
    window.matchMedia = original;
  });
});

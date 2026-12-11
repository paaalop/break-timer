'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { WorkSchedule, Employee, ShiftType, UpsertScheduleInput } from '@/types';
import { getShiftDisplay, SHIFT_DEFAULTS, SHIFT_LABELS } from '@/lib/constants';
import { formatDateToYYYYMMDD, formatDayLabel, getWeekDates, parseDate } from '@/lib/weekUtils';
import { formatTimeHHMM } from '@/lib/timeUtils';
import { formatHours, getPaidMinutes } from '@/lib/workHours';
import { copyShifts, planPaste, type CopiedShift } from '@/lib/scheduleClipboard';
import { recordSnapshot, restoreSnapshot, takeUndo, type CellRef } from '@/lib/scheduleHistory';
import { useScheduleStore } from '@/store/useScheduleStore';
import { cellKey, useCellSelection, type Cell } from '@/hooks/useCellSelection';
import EmployeeBadges from '@/components/ui/EmployeeBadges';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { ShiftBottomSheet } from './EmployeeRow';
import { SyncBottomSheet } from './DayCard';

interface WeekTableProps {
  weekStart: string;
  schedules: WorkSchedule[];
  employees: Employee[];
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const SHIFT_ORDER: ShiftType[] = ['open', 'close', 'oma', 'part_open', 'part_close', 'part'];

const ARROW_STEPS: Record<string, [row: number, col: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** 방향키 방향의 다음 칸. 비활성 칸은 건너뛴다. */
function findNextCell(body: HTMLElement, from: Cell, [rowStep, colStep]: [number, number]) {
  let row = from.row + rowStep;
  let col = from.col + colStep;
  for (;;) {
    const next = body.querySelector<HTMLButtonElement>(`[data-row="${row}"][data-col="${col}"]`);
    if (!next) return null;
    if (!next.disabled) return { element: next, cell: { row, col } };
    row += rowStep;
    col += colStep;
  }
}

// 주를 넘겨서도 붙여넣을 수 있도록 컴포넌트 밖에 둔다.
let clipboard: CopiedShift[] = [];

const toCell = (key: string): Cell => {
  const [row, col] = key.split('-').map(Number);
  return { row, col };
};

function newSchedule(employee: Employee, date: string): WorkSchedule {
  const shift = employee.default_shift_types[0] ?? 'open';
  return {
    id: '',
    employee_id: employee.id,
    work_date: date,
    shift_type: shift,
    custom_label: null,
    start_time: SHIFT_DEFAULTS[shift].start,
    end_time: SHIFT_DEFAULTS[shift].end,
    break_start_time: null,
    break_end_time: null,
    created_at: '',
    updated_at: '',
    employee,
  };
}

export default function WeekTable({ weekStart, schedules, employees }: WeekTableProps) {
  const { syncDaySchedules, deleteSchedule, deleteSchedules, upsertSchedule } = useScheduleStore();
  const selection = useCellSelection();
  const [editing, setEditing] = useState<WorkSchedule | null>(null);
  const [fillDate, setFillDate] = useState<string | null>(null);
  const [isFilling, setIsFilling] = useState(false);
  const [deleting, setDeleting] = useState<WorkSchedule[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [overwriting, setOverwriting] = useState<UpsertScheduleInput[]>([]);
  const [isPasting, setIsPasting] = useState(false);
  const [pasteError, setPasteError] = useState(false);
  const [notice, setNotice] = useState('');
  const isUndoing = useRef(false);
  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const today = formatDateToYYYYMMDD(new Date());

  // 재직 직원 전체 + 이번 주에 근무가 남아 있는 삭제된 직원
  const rows = useMemo(() => {
    const byId = new Map(employees.map((e) => [e.id, e]));
    schedules.forEach((s) => {
      if (s.employee && !byId.has(s.employee_id)) byId.set(s.employee_id, s.employee);
    });
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }, [employees, schedules]);

  const remember = (cells: CellRef[]) => recordSnapshot(weekStart, cells, schedules);

  const undo = async () => {
    if (isUndoing.current) return;
    const step = takeUndo(weekStart, schedules);
    if (!step) {
      setNotice('되돌릴 작업이 없습니다.');
      return;
    }
    if ('otherWeek' in step) {
      setNotice('직전 작업은 다른 주에서 했습니다. 그 주로 이동한 뒤 Ctrl+Z를 누르세요.');
      return;
    }
    isUndoing.current = true;
    setNotice('되돌리는 중...');
    try {
      if (step.removeIds.length > 0) await deleteSchedules(step.removeIds);
      for (const input of step.upserts) await upsertSchedule(input);
      selection.clear();
      setNotice('직전 작업을 되돌렸습니다.');
    } catch {
      restoreSnapshot(step.snapshot);
      setNotice('되돌리지 못했습니다. 근무표를 확인한 뒤 Ctrl+Z를 다시 눌러 주세요.');
    } finally {
      isUndoing.current = false;
    }
  };

  // 표에 포커스가 없어도 되돌릴 수 있도록 창 전체에서 받는다. 팝업이나 입력칸에서는 무시한다.
  const undoRef = useRef(undo);
  useEffect(() => {
    undoRef.current = undo;
  });
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.code !== 'KeyZ' && event.key.toLowerCase() !== 'z') return;
      if ((event.target as Element).closest?.('input, textarea') || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      void undoRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const closeDeleteConfirm = () => {
    setDeleting([]);
    setDeleteError(false);
  };

  const handleDelete = async () => {
    if (deleting.length === 0) return;
    setIsDeleting(true);
    setDeleteError(false);
    remember(deleting);
    try {
      if (deleting.length === 1) await deleteSchedule(deleting[0].id);
      else await deleteSchedules(deleting.map((s) => s.id));
      closeDeleteConfirm();
      selection.clear();
    } catch {
      setDeleteError(true);
    } finally {
      setIsDeleting(false);
    }
  };

  const schedulesInCell = (key: string) => {
    const { row, col } = toCell(key);
    const employee = rows[row];
    if (!employee) return [];
    return schedules
      .filter((s) => s.employee_id === employee.id && s.work_date === dates[col])
      .map((s) => ({ ...s, employee }));
  };

  const copy = (cells: Cell[]) => {
    const copied = copyShifts(cells, (cell) => schedulesInCell(cellKey(cell))[0]);
    if (copied.length === 0) return;
    clipboard = copied;
    setNotice(`근무 ${copied.length}건을 복사했습니다. 붙여넣을 칸을 선택하고 Ctrl+V를 누르세요.`);
  };

  const closePasteConfirm = () => {
    setOverwriting([]);
    setPasteError(false);
  };

  const savePaste = async (inputs: UpsertScheduleInput[]) => {
    setIsPasting(true);
    setPasteError(false);
    remember(inputs);
    try {
      for (const input of inputs) await upsertSchedule(input);
      closePasteConfirm();
      setNotice(`근무 ${inputs.length}건을 붙여넣었습니다.`);
    } catch {
      setPasteError(true);
      setNotice('붙여넣기를 끝내지 못했습니다. 일부만 저장됐을 수 있으니 근무표를 확인해 주세요.');
    } finally {
      setIsPasting(false);
    }
  };

  const paste = (cells: Cell[]) => {
    if (isPasting) return;
    const inputs = planPaste(clipboard, cells).flatMap(({ cell, shift }): UpsertScheduleInput[] => {
      const employee = rows[cell.row];
      const date = dates[cell.col];
      if (!employee || !date || employee.is_deleted) return [];
      const existing = schedulesInCell(cellKey(cell))[0];
      const isSame = existing
        && existing.shift_type === shift.shift_type
        && (existing.custom_label ?? null) === shift.custom_label
        && existing.start_time === shift.start_time
        && existing.end_time === shift.end_time;
      if (isSame) return [];
      return [{
        id: existing?.id,
        employee_id: employee.id,
        work_date: date,
        shift_type: shift.shift_type,
        custom_label: shift.custom_label,
        start_time: shift.start_time,
        end_time: shift.end_time,
        break_start_time: null,
        break_end_time: null,
      }];
    });
    if (inputs.length === 0) return;
    // 기존 근무가 바뀔 때만 먼저 묻는다.
    if (inputs.some((input) => input.id)) setOverwriting(inputs);
    else void savePaste(inputs);
  };

  const handleCellKeys = (event: React.KeyboardEvent<HTMLTableSectionElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-row]');
    if (!target || event.altKey) return;
    const current = { row: Number(target.dataset.row), col: Number(target.dataset.col) };
    const chosen = selection.selected.size > 0 ? [...selection.selected].map(toCell) : [current];

    if (event.ctrlKey || event.metaKey) {
      // 한글 입력 상태에서도 동작하도록 물리 키(code)로 확인한다.
      if (event.code === 'KeyC' || event.key.toLowerCase() === 'c') {
        event.preventDefault();
        copy(chosen);
      } else if (event.code === 'KeyV' || event.key.toLowerCase() === 'v') {
        event.preventDefault();
        paste(chosen);
      }
      return;
    }

    if (event.key === 'Escape') {
      selection.clear();
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      // 선택한 칸이 있으면 전부, 없으면 지금 있는 칸만. 빈 칸은 건수에 들어가지 않는다.
      const targets = chosen.map(cellKey).flatMap(schedulesInCell);
      if (targets.length > 0) setDeleting(targets);
      return;
    }

    const step = ARROW_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = findNextCell(event.currentTarget, current, step);
    if (!next) return;
    next.element.focus();
    selection.move(current, next.cell, event.shiftKey);
  };

  const todayClass = (date: string) => (date === today ? 'week-table__today' : undefined);

  return (
    <>
      <div className="week-table-scroll">
        <table className="week-table" aria-label="직원별 주간 근무표">
          <thead>
            <tr>
              <th scope="col">직원</th>
              {dates.map((date) => {
                const d = parseDate(date);
                const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                return (
                  <th key={date} scope="col" className={todayClass(date)} aria-current={date === today ? 'date' : undefined}>
                    <span className="week-table__date" style={isWeekend ? { color: 'var(--color-weekend)' } : undefined}>
                      <span className="week-table__date-label">{DAY_NAMES[d.getDay()]} {d.getDate()}</span>
                    </span>
                    <button
                      type="button"
                      className="week-table__fill ui-touch"
                      aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일 채우기`}
                      onClick={() => setFillDate(date)}
                    >
                      채우기
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="week-table__total">주간 합계</th>
            </tr>
          </thead>
          <tbody onKeyDown={handleCellKeys}>
            {rows.map((employee, rowIndex) => {
              const own = schedules.filter((s) => s.employee_id === employee.id);
              const totalMinutes = own.reduce((sum, s) => sum + getPaidMinutes({ ...s, employee }), 0);
              return (
                <tr key={employee.id}>
                  <th scope="row" className="week-table__name">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                      <span className="ui-label" style={{ fontWeight: 700 }}>{employee.name}</span>
                      <EmployeeBadges roles={[]} isMinor={employee.is_minor} />
                    </span>
                  </th>
                  {dates.map((date, colIndex) => {
                    const entries = own.filter((s) => s.work_date === date);
                    const dateLabel = `${employee.name} ${parseDate(date).getDate()}일`;
                    return (
                      <td key={date} className={todayClass(date)}>
                        {/* 빈 칸과 근무 칸이 같은 버튼을 재사용해야 저장 후에도 선택이 유지된다. */}
                        {(entries.length > 0 ? entries : [null]).map((entry, entryIndex) => {
                          const display = entry && getShiftDisplay(entry.shift_type, entry.custom_label);
                          const time = entry && `${formatTimeHHMM(entry.start_time)}~${formatTimeHHMM(entry.end_time)}`;
                          const defaults = entry && SHIFT_DEFAULTS[entry.shift_type];
                          const isChangedTime = !!defaults && time !== `${defaults.start}~${defaults.end}`;
                          const cell = { row: rowIndex, col: colIndex };
                          const isSelected = selection.selected.has(cellKey(cell));
                          const open = () => {
                            // 저장하지 않고 닫으면 바뀐 게 없으므로 되돌리기에서 건너뛴다.
                            remember([{ employee_id: employee.id, work_date: date }]);
                            setEditing(entry ? { ...entry, employee } : newSchedule(employee, date));
                          };
                          const edge = (rowStep: number, colStep: number) =>
                            isSelected && !selection.selected.has(cellKey({ row: rowIndex + rowStep, col: colIndex + colStep }));
                          return (
                            <button
                              key={entryIndex}
                              type="button"
                              className="week-table__cell"
                              data-row={rowIndex}
                              data-col={colIndex}
                              aria-label={display ? `${dateLabel} ${display.label} ${time} 수정` : `${dateLabel} 근무 추가`}
                              title="더블클릭·Enter로 열기 / 드래그·Shift·Ctrl로 여러 칸 선택 / Ctrl+C·V로 복사·붙여넣기 / Delete로 삭제 / Ctrl+Z로 되돌리기"
                              data-selected={isSelected}
                              data-edge-top={edge(-1, 0)}
                              data-edge-bottom={edge(1, 0)}
                              data-edge-left={edge(0, -1)}
                              data-edge-right={edge(0, 1)}
                              aria-pressed={isSelected}
                              disabled={!entry && employee.is_deleted}
                              onMouseDown={(event) => {
                                if (event.button !== 0) return;
                                selection.press(cell, { extend: event.shiftKey, toggle: event.ctrlKey || event.metaKey });
                              }}
                              onMouseEnter={() => selection.dragTo(cell)}
                              onClick={(event) => {
                                // 한 번 클릭은 선택만 한다. 키보드로 누른 클릭(detail 0)은 연다.
                                if (event.detail === 0) open();
                                else event.currentTarget.focus();
                              }}
                              onDoubleClick={(event) => {
                                if (!event.shiftKey && !event.ctrlKey && !event.metaKey) open();
                              }}
                            >
                              {display ? (
                                <>
                                  <span className="week-table__shift" style={{ color: display.color }}>{display.label}</span>
                                  <span className={isChangedTime ? 'week-table__time week-table__time--changed' : 'week-table__time'}>{time}</span>
                                </>
                              ) : (
                                <span className="week-table__add" aria-hidden="true">+</span>
                              )}
                            </button>
                          );
                        })}
                      </td>
                    );
                  })}
                  <td className="week-table__total">
                    <span className="ui-label" style={{ display: 'block' }}>{formatHours(totalMinutes)}시간</span>
                    <span className="week-table__meta ui-caption">{own.length}일</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">인원</th>
              {dates.map((date) => {
                const daySchedules = schedules.filter((s) => s.work_date === date);
                return (
                  <td key={date}>
                    {/* 총원을 위에 두어야 타입 수가 달라도 요일끼리 같은 높이에 온다. */}
                    <div className="week-table__headcount">{daySchedules.length}명</div>
                    {SHIFT_ORDER.map((type) => {
                      const count = daySchedules.filter((s) => s.shift_type === type).length;
                      return count > 0 ? <div key={type}>{SHIFT_LABELS[type]} {count}</div> : null;
                    })}
                  </td>
                );
              })}
              <td className="week-table__total" />
            </tr>
          </tfoot>
        </table>
      </div>

      <p role="status" className="ui-caption week-table__notice">{notice}</p>

      {editing && (
        <ShiftBottomSheet
          key={editing.id || `${editing.employee_id}-${editing.work_date}`}
          schedule={editing}
          isNew={!editing.id}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={deleting.length > 0}
        title={deleting.length > 1 ? `근무 ${deleting.length}건을 삭제하시겠습니까?` : '이 근무를 삭제하시겠습니까?'}
        description={
          deleting.length > 0 && (
            <>
              {deleting.length > 1
                ? `직원 ${new Set(deleting.map((d) => d.employee_id)).size}명의 선택한 근무가 삭제됩니다. 삭제한 뒤 Ctrl+Z로 되돌릴 수 있습니다.`
                : `${deleting[0].employee?.name}님의 ${formatDayLabel(deleting[0].work_date)} 근무가 삭제됩니다. 삭제한 뒤 Ctrl+Z로 되돌릴 수 있습니다.`}
              {deleteError && (
                <div role="alert" className="ui-alert ui-alert--danger" style={{ marginTop: 12 }}>
                  삭제하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.
                </div>
              )}
            </>
          )
        }
        confirmLabel="삭제"
        danger
        pending={isDeleting}
        onClose={closeDeleteConfirm}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={overwriting.length > 0}
        title={`기존 근무 ${overwriting.filter((input) => input.id).length}건이 바뀝니다`}
        description={
          <>
            붙여넣으면 이미 등록된 근무의 타입과 시간이 복사한 내용으로 바뀝니다.
            {pasteError && (
              <div role="alert" className="ui-alert ui-alert--danger" style={{ marginTop: 12 }}>
                붙여넣기를 끝내지 못했습니다. 근무표를 확인한 뒤 다시 시도해 주세요.
              </div>
            )}
          </>
        }
        confirmLabel="바꾸기"
        pending={isPasting}
        onClose={closePasteConfirm}
        onConfirm={() => savePaste(overwriting)}
      />

      {fillDate && (
        <SyncBottomSheet
          date={fillDate}
          isSyncing={isFilling}
          onClose={() => setFillDate(null)}
          onSync={async (mode) => {
            setIsFilling(true);
            remember(rows.map((employee) => ({ employee_id: employee.id, work_date: fillDate })));
            try {
              await syncDaySchedules(fillDate, mode, employees);
            } finally {
              setIsFilling(false);
            }
          }}
        />
      )}
    </>
  );
}

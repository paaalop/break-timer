'use client';

import { useMemo, useState } from 'react';
import type { WorkSchedule, Employee, ShiftType } from '@/types';
import { getShiftDisplay, SHIFT_DEFAULTS, SHIFT_LABELS } from '@/lib/constants';
import { formatDateToYYYYMMDD, formatDayLabel, getWeekDates, parseDate } from '@/lib/weekUtils';
import { formatTimeHHMM } from '@/lib/timeUtils';
import { formatHours, getPaidMinutes } from '@/lib/workHours';
import { useScheduleStore } from '@/store/useScheduleStore';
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

/** 방향키로 이웃 칸으로 이동한다. 비활성 칸은 건너뛴다. */
function moveBetweenCells(event: React.KeyboardEvent<HTMLTableSectionElement>) {
  const step = ARROW_STEPS[event.key];
  const current = (event.target as HTMLElement).closest<HTMLElement>('[data-row]');
  if (!step || !current || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();

  let row = Number(current.dataset.row) + step[0];
  let col = Number(current.dataset.col) + step[1];
  for (;;) {
    const next = event.currentTarget.querySelector<HTMLButtonElement>(`[data-row="${row}"][data-col="${col}"]`);
    if (!next) return;
    if (!next.disabled) {
      next.focus();
      return;
    }
    row += step[0];
    col += step[1];
  }
}

/** 한 번 클릭은 칸 선택, 더블클릭이나 Enter·Space는 열기 */
function cellHandlers(open: () => void) {
  return {
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      // 키보드로 누른 클릭은 detail이 0이다.
      if (event.detail === 0) open();
      else event.currentTarget.focus();
    },
    onDoubleClick: open,
  };
}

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
  const { syncDaySchedules, deleteSchedule } = useScheduleStore();
  const [editing, setEditing] = useState<WorkSchedule | null>(null);
  const [fillDate, setFillDate] = useState<string | null>(null);
  const [isFilling, setIsFilling] = useState(false);
  const [deleting, setDeleting] = useState<WorkSchedule | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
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

  const closeDeleteConfirm = () => {
    setDeleting(null);
    setDeleteError(false);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    setDeleteError(false);
    try {
      await deleteSchedule(deleting.id);
      closeDeleteConfirm();
    } catch {
      setDeleteError(true);
    } finally {
      setIsDeleting(false);
    }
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
          <tbody onKeyDown={moveBetweenCells}>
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
                          return (
                            <button
                              key={entryIndex}
                              type="button"
                              className="week-table__cell"
                              data-row={rowIndex}
                              data-col={colIndex}
                              aria-label={display ? `${dateLabel} ${display.label} ${time} 수정` : `${dateLabel} 근무 추가`}
                              title="더블클릭 또는 Enter로 열기, Delete로 삭제"
                              onKeyDown={(event) => {
                                if (!entry || (event.key !== 'Delete' && event.key !== 'Backspace')) return;
                                event.preventDefault();
                                setDeleting({ ...entry, employee });
                              }}
                              disabled={!entry && employee.is_deleted}
                              {...cellHandlers(() => setEditing(entry ? { ...entry, employee } : newSchedule(employee, date)))}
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
              <th scope="row">타입별 인원</th>
              {dates.map((date) => (
                <td key={date}>
                  {SHIFT_ORDER.map((type) => {
                    const count = schedules.filter((s) => s.work_date === date && s.shift_type === type).length;
                    return count > 0 ? <div key={type}>{SHIFT_LABELS[type]} {count}</div> : null;
                  })}
                </td>
              ))}
              <td className="week-table__total" />
            </tr>
            <tr className="week-table__headcount">
              <th scope="row">총원</th>
              {dates.map((date) => (
                <td key={date}>{schedules.filter((s) => s.work_date === date).length}명</td>
              ))}
              <td className="week-table__total" />
            </tr>
          </tfoot>
        </table>
      </div>

      {editing && (
        <ShiftBottomSheet
          key={editing.id || `${editing.employee_id}-${editing.work_date}`}
          schedule={editing}
          isNew={!editing.id}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="이 근무를 삭제하시겠습니까?"
        description={
          deleting && (
            <>
              {deleting.employee?.name}님의 {formatDayLabel(deleting.work_date)} 근무가 삭제됩니다.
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

      {fillDate && (
        <SyncBottomSheet
          date={fillDate}
          isSyncing={isFilling}
          onClose={() => setFillDate(null)}
          onSync={async (mode) => {
            setIsFilling(true);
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

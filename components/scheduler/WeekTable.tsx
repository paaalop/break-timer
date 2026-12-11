'use client';

import { useId, useMemo, useState } from 'react';
import type { WorkSchedule, Employee, ShiftType } from '@/types';
import { getShiftDisplay, SHIFT_DEFAULTS, SHIFT_LABELS } from '@/lib/constants';
import { formatDateToYYYYMMDD, formatDayLabel, getWeekDates, parseDate } from '@/lib/weekUtils';
import { formatTimeHHMM } from '@/lib/timeUtils';
import { formatHours, getPaidMinutes } from '@/lib/workHours';
import { useScheduleStore } from '@/store/useScheduleStore';
import EmployeeBadges from '@/components/ui/EmployeeBadges';
import Dialog from '@/components/ui/Dialog';
import { ShiftBottomSheet } from './EmployeeRow';
import DayCard, { SyncBottomSheet } from './DayCard';

interface WeekTableProps {
  weekStart: string;
  schedules: WorkSchedule[];
  employees: Employee[];
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];
const SHIFT_ORDER: ShiftType[] = ['open', 'close', 'oma', 'part_open', 'part_close', 'part'];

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
  const { syncDaySchedules } = useScheduleStore();
  const [editing, setEditing] = useState<WorkSchedule | null>(null);
  const [fillDate, setFillDate] = useState<string | null>(null);
  const [isFilling, setIsFilling] = useState(false);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const dayTitleId = useId();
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
                    <button
                      type="button"
                      className="week-table__day"
                      aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일 근무 보기`}
                      onClick={() => setOpenDate(date)}
                    >
                      <span className="week-table__date" style={isWeekend && date !== today ? { color: 'var(--color-weekend)' } : undefined}>
                        {DAY_NAMES[d.getDay()]} {d.getDate()} ›
                      </span>
                      <span className="week-table__meta">{schedules.filter((s) => s.work_date === date).length}명</span>
                    </button>
                    <button
                      type="button"
                      className="ui-button ui-button--quiet ui-button--sm"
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
          <tbody>
            {rows.map((employee) => {
              const own = schedules.filter((s) => s.employee_id === employee.id);
              const totalMinutes = own.reduce((sum, s) => sum + getPaidMinutes({ ...s, employee }), 0);
              return (
                <tr key={employee.id}>
                  <th scope="row" className="week-table__name">
                    <span className="ui-label" style={{ display: 'block', fontWeight: 700 }}>{employee.name}</span>
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      <EmployeeBadges roles={employee.available_roles ?? []} isMinor={employee.is_minor} />
                    </span>
                  </th>
                  {dates.map((date) => {
                    const entries = own.filter((s) => s.work_date === date);
                    const dateLabel = `${employee.name} ${parseDate(date).getDate()}일`;
                    return (
                      <td key={date} className={todayClass(date)}>
                        {entries.length === 0 ? (
                          <button
                            type="button"
                            className="week-table__cell"
                            aria-label={`${dateLabel} 근무 추가`}
                            disabled={employee.is_deleted}
                            onClick={() => setEditing(newSchedule(employee, date))}
                          >
                            <span className="week-table__add" aria-hidden="true">+</span>
                          </button>
                        ) : (
                          entries.map((entry) => {
                            const display = getShiftDisplay(entry.shift_type, entry.custom_label);
                            const time = `${formatTimeHHMM(entry.start_time)}~${formatTimeHHMM(entry.end_time)}`;
                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className="week-table__cell"
                                aria-label={`${dateLabel} ${display.label} ${time} 수정`}
                                onClick={() => setEditing({ ...entry, employee })}
                              >
                                <span className="week-table__shift" style={{ color: display.color }}>{display.label}</span>
                                <span className="week-table__time">{time}</span>
                              </button>
                            );
                          })
                        )}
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
          </tfoot>
        </table>
      </div>

      {openDate && (
        <Dialog onClose={() => setOpenDate(null)} titleId={dayTitleId} maxWidth={520}>
          <div className="emp-modal">
            <div className="emp-modal__header">
              <h2 id={dayTitleId} className="ui-overlay-title">{formatDayLabel(openDate)} 근무</h2>
              <button type="button" className="emp-modal__close" onClick={() => setOpenDate(null)} aria-label="닫기">✕</button>
            </div>
            <div style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              <DayCard
                key={openDate}
                date={openDate}
                schedules={schedules.filter((s) => s.work_date === openDate)}
                employees={employees}
              />
            </div>
          </div>
        </Dialog>
      )}

      {editing && (
        <ShiftBottomSheet
          key={editing.id || `${editing.employee_id}-${editing.work_date}`}
          schedule={editing}
          isNew={!editing.id}
          onClose={() => setEditing(null)}
        />
      )}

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

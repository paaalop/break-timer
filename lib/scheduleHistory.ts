/**
 * scheduleHistory.ts — 주간 표의 되돌리기
 *
 * 작업 직전에 영향을 받는 칸의 근무를 기억해 두고, 되돌릴 때 현재 상태와 비교해 필요한 변경만 만든다.
 */
import type { UpsertScheduleInput, WorkSchedule } from '@/types';

export interface CellRef {
  employee_id: string;
  work_date: string;
}

export interface Snapshot {
  weekStart: string;
  cells: CellRef[];
  before: WorkSchedule[];
}

const LIMIT = 30;
// 주를 넘겨도 남도록 컴포넌트 밖에 둔다.
const stack: Snapshot[] = [];

const cellId = (cell: CellRef) => `${cell.employee_id}|${cell.work_date}`;

export function recordSnapshot(weekStart: string, cells: CellRef[], schedules: WorkSchedule[]) {
  if (cells.length === 0) return;
  const ids = new Set(cells.map(cellId));
  stack.push({ weekStart, cells, before: schedules.filter((s) => ids.has(cellId(s))) });
  if (stack.length > LIMIT) stack.shift();
}

function toInput(s: WorkSchedule, id?: string): UpsertScheduleInput {
  return {
    id,
    employee_id: s.employee_id,
    work_date: s.work_date,
    shift_type: s.shift_type,
    custom_label: s.custom_label ?? null,
    start_time: s.start_time,
    end_time: s.end_time,
    break_start_time: s.break_start_time,
    break_end_time: s.break_end_time,
  };
}

const content = (s: WorkSchedule) => JSON.stringify(toInput(s));

export function diffSnapshot(snapshot: Snapshot, schedules: WorkSchedule[]) {
  const ids = new Set(snapshot.cells.map(cellId));
  const current = new Map(schedules.filter((s) => ids.has(cellId(s))).map((s) => [s.id, s]));
  const beforeIds = new Set(snapshot.before.map((s) => s.id));

  const removeIds = [...current.keys()].filter((id) => !beforeIds.has(id));
  const upserts = snapshot.before.flatMap((previous) => {
    const now = current.get(previous.id);
    if (!now) return [toInput(previous)];
    return content(now) === content(previous) ? [] : [toInput(previous, previous.id)];
  });
  return { removeIds, upserts };
}

/**
 * 이번 주에서 되돌릴 수 있는 가장 최근 작업을 꺼낸다.
 * 취소한 편집처럼 아무것도 바뀌지 않은 기록은 건너뛴다.
 */
export function takeUndo(weekStart: string, schedules: WorkSchedule[]) {
  while (stack.length > 0) {
    const snapshot = stack[stack.length - 1];
    if (snapshot.weekStart !== weekStart) return { otherWeek: true as const };
    stack.pop();
    const changes = diffSnapshot(snapshot, schedules);
    if (changes.removeIds.length > 0 || changes.upserts.length > 0) return { snapshot, ...changes };
  }
  return null;
}

/** 되돌리기에 실패한 기록은 다시 시도할 수 있게 넣어 둔다. */
export function restoreSnapshot(snapshot: Snapshot) {
  stack.push(snapshot);
}

export function clearHistory() {
  stack.length = 0;
}

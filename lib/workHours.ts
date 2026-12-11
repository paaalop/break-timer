/**
 * workHours.ts — 인정 근무시간 계산 (휴게 제외)
 */
import type { WorkSchedule } from '@/types';
import { getBreakDurationMinutes, toMinutes } from '@/lib/autoBreakAlgo';
import { isPartShift, SHIFT_DEFAULTS } from '@/lib/constants';

/** 성인이 오픈·마감·오마를 기본 시간보다 짧게 일한 날의 휴게 (임시 규칙) */
const SHORTENED_SHIFT_BREAK_MINUTES = 30;

export function getPaidMinutes(schedule: WorkSchedule): number {
  const workMinutes = toMinutes(schedule.end_time) - toMinutes(schedule.start_time);
  let breakMinutes = getBreakDurationMinutes(schedule);

  if (!schedule.employee?.is_minor && !isPartShift(schedule.shift_type) && breakMinutes > 0) {
    const defaults = SHIFT_DEFAULTS[schedule.shift_type];
    if (workMinutes < toMinutes(defaults.end) - toMinutes(defaults.start)) {
      breakMinutes = SHORTENED_SHIFT_BREAK_MINUTES;
    }
  }

  return Math.max(0, workMinutes - breakMinutes);
}

/** 480 → '8', 510 → '8.5' */
export function formatHours(minutes: number): string {
  return String(Math.round(minutes / 6) / 10);
}

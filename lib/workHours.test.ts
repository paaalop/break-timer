import { describe, expect, it } from 'vitest';
import { formatHours, getPaidMinutes } from './workHours';
import type { ShiftType, WorkSchedule } from '@/types';

function shift(shiftType: ShiftType, start: string, end: string, isMinor = false): WorkSchedule {
  return {
    id: '1', employee_id: '1', work_date: '2026-12-07', shift_type: shiftType, start_time: start, end_time: end,
    break_start_time: null, break_end_time: null, created_at: '', updated_at: '',
    employee: { id: '1', name: '직원', available_roles: [], available_days: [1], default_shift_types: [shiftType], is_minor: isMinor, is_deleted: false, created_at: '' },
  };
}

describe('getPaidMinutes', () => {
  it.each([
    ['open', '10:30', '20:00', '8'],
    ['close', '12:00', '21:30', '8'],
    ['oma', '10:30', '21:30', '9.5'],
    ['open', '10:30', '17:00', '6'], // 일찍 퇴근: 휴게 30분
    ['close', '11:30', '21:30', '8.5'], // 기본보다 길면 휴게 1시간 30분
    ['part', '10:30', '14:30', '3.5'],
    ['part_close', '18:30', '21:30', '3'],
  ] as const)('%s %s~%s → %s시간', (type, start, end, hours) => {
    expect(formatHours(getPaidMinutes(shift(type, start, end)))).toBe(hours);
  });

  it('keeps a minor at seven hours on a full shift', () => {
    expect(formatHours(getPaidMinutes(shift('close', '12:00', '21:30', true)))).toBe('7');
  });
});

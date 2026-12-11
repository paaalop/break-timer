/**
 * scheduleClipboard.ts — 주간 표의 근무 복사·붙여넣기
 */
import type { ShiftType, WorkSchedule } from '@/types';
import type { Cell } from '@/hooks/useCellSelection';

export interface CopiedShift {
  /** 복사한 영역의 왼쪽 위 칸에서 떨어진 거리 */
  rowOffset: number;
  colOffset: number;
  shift_type: ShiftType;
  custom_label: string | null;
  start_time: string;
  end_time: string;
}

const topLeft = (cells: Cell[]): Cell => ({
  row: Math.min(...cells.map((c) => c.row)),
  col: Math.min(...cells.map((c) => c.col)),
});

/** 선택한 칸의 근무를 위치 관계와 함께 복사한다. 빈 칸은 담지 않는다. */
export function copyShifts(cells: Cell[], getShift: (cell: Cell) => WorkSchedule | undefined): CopiedShift[] {
  if (cells.length === 0) return [];
  const origin = topLeft(cells);
  return cells.flatMap((cell) => {
    const shift = getShift(cell);
    if (!shift) return [];
    return [{
      rowOffset: cell.row - origin.row,
      colOffset: cell.col - origin.col,
      shift_type: shift.shift_type,
      custom_label: shift.custom_label ?? null,
      start_time: shift.start_time,
      end_time: shift.end_time,
    }];
  });
}

/**
 * 어느 칸에 무엇을 넣을지 정한다.
 * 하나만 복사했으면 선택한 모든 칸에, 여러 개면 선택 영역의 왼쪽 위부터 같은 모양으로 넣는다.
 */
export function planPaste(copied: CopiedShift[], targets: Cell[]): { cell: Cell; shift: CopiedShift }[] {
  if (copied.length === 0 || targets.length === 0) return [];
  if (copied.length === 1) return targets.map((cell) => ({ cell, shift: copied[0] }));
  const origin = topLeft(targets);
  return copied.map((shift) => ({
    cell: { row: origin.row + shift.rowOffset, col: origin.col + shift.colOffset },
    shift,
  }));
}

'use client';

import { useEffect, useRef, useState } from 'react';
import type { WorkSchedule } from '@/types';
import { restoreSnapshot, takeUndo } from '@/lib/scheduleHistory';
import { useScheduleStore } from '@/store/useScheduleStore';

interface UndoShortcutProps {
  weekStart: string;
  schedules: WorkSchedule[];
}

/** 표와 카드 보기에서 공통으로 쓰는 Ctrl+Z 되돌리기. 결과를 한 줄로 알려준다. */
export default function UndoShortcut({ weekStart, schedules }: UndoShortcutProps) {
  const { upsertSchedule, deleteSchedules } = useScheduleStore();
  const [notice, setNotice] = useState('');
  const isUndoing = useRef(false);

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
      setNotice('직전 작업을 되돌렸습니다.');
    } catch {
      restoreSnapshot(step.snapshot);
      setNotice('되돌리지 못했습니다. 근무표를 확인한 뒤 Ctrl+Z를 다시 눌러 주세요.');
    } finally {
      isUndoing.current = false;
    }
  };

  const undoRef = useRef(undo);
  useEffect(() => {
    undoRef.current = undo;
  });

  // 어디에 포커스가 있어도 받되, 팝업이나 입력칸에서는 무시한다.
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

  return <p role="status" className="ui-caption week-table__notice">{notice}</p>;
}

'use client';

import { useCallback, useSyncExternalStore } from 'react';

export type ScheduleView = 'table' | 'card';

const STORAGE_KEY = 'schedule_view';
const CHANGE_EVENT = 'schedule-view-change';
// 저장소를 쓸 수 없는 환경에서도 전환은 동작하도록 메모리에도 보관한다.
let memoryView: ScheduleView = 'table';

function readView(): ScheduleView {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'table' || stored === 'card') return stored;
  } catch {
    // 저장소 접근 불가
  }
  return memoryView;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** PC 주간 근무표의 보기 방식. 브라우저에 저장해 다음 방문에도 유지한다. */
export function useStoredView(): [ScheduleView, (view: ScheduleView) => void] {
  const view = useSyncExternalStore(subscribe, readView, () => 'table' as const);

  const setView = useCallback((next: ScheduleView) => {
    memoryView = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장소 접근 불가
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [view, setView];
}

'use client';

import { forwardRef, useState, useEffect, useMemo } from 'react';
import type { WorkSchedule, Employee } from '@/types';
import DayCard from './DayCard';
import WeekTable from './WeekTable';
import UndoShortcut from './UndoShortcut';
import { useStoredView } from '@/hooks/useStoredView';
import { getWeekDates, parseDate, formatDateToYYYYMMDD, formatWeekRange } from '@/lib/weekUtils';

interface WeekGridProps {
  weekStart: string;
  schedules: WorkSchedule[];
  employees: Employee[];
  onBreakClick: (schedule: WorkSchedule) => void;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  emptyState?: React.ReactNode;
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

const WeekGrid = forwardRef<HTMLDivElement, WeekGridProps>(function WeekGrid(
  { weekStart, schedules, employees, onBreakClick, onPrevWeek, onNextWeek, emptyState },
  ref
) {
  const dates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const [view, setView] = useStoredView();

  // 기본 활성 날짜: 오늘 날짜가 해당 주차에 포함되면 오늘, 아니면 첫째 날(월요일)
  const [activeDate, setActiveDate] = useState<string>(() => {
    const today = formatDateToYYYYMMDD(new Date());
    return dates.includes(today) ? today : dates[0];
  });

  // 주차가 변경될 때 활성 날짜 재설정
  useEffect(() => {
    const today = formatDateToYYYYMMDD(new Date());
    setActiveDate(dates.includes(today) ? today : dates[0]);
  }, [dates]);

  return (
    <div ref={ref}>
      {/* 1. 모바일 전용 UI (< md): [주 선택바 + 요일선택바 통합 카드] + [선택된 요일 카드 1개] */}
      <div className="block md:hidden">
        {/* 통합 네비게이터 (배경 없음, 플랫 스타일) */}
        <div className="px-3 sm:px-0" style={{ marginBottom: 12 }}>
          {/* 1단: 주 선택 — 화살표가 날짜 텍스트 바로 양옆에 위치 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              padding: '6px 0 4px',
            }}
          >
            <button
              type="button"
              className="ui-touch"
              onClick={onPrevWeek}
              style={{
                border: 'none',
                background: 'transparent',
            color: 'var(--color-text-muted)',
                fontSize: 'var(--text-overlay-title-size)',
                cursor: 'pointer',
                padding: '2px 4px',
                lineHeight: 1,
              }}
              aria-label="이전 주"
            >
              ‹
            </button>
            <span
              style={{
                fontSize: 'var(--text-body-size)',
                fontWeight: 600,
                color: 'var(--color-neutral-dark)',
                letterSpacing: '-0.02em',
              }}
            >
              {formatWeekRange(weekStart)}
            </span>
            <button
              type="button"
              className="ui-touch"
              onClick={onNextWeek}
              style={{
                border: 'none',
                background: 'transparent',
            color: 'var(--color-text-muted)',
                fontSize: 'var(--text-page-title-size)',
                cursor: 'pointer',
                padding: '2px 4px',
                lineHeight: 1,
              }}
              aria-label="다음 주"
            >
              ›
            </button>
          </div>

          {/* 2단: 요일 선택 — 배경 없음, 선택된 블럭 전체 하단 밑줄 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              padding: '4px 0 0',
            }}
          >
            {dates.map((date) => {
              const d = parseDate(date);
              const dayNum = d.getDay();
              const dayName = DAY_NAMES[dayNum];
              const dateNum = d.getDate();
              const isWeekend = dayNum === 0 || dayNum === 6;
              const isActive = activeDate === date;
              const dayScheduleCount = schedules.filter((s) => s.work_date === date).length;

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setActiveDate(date)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '6px 2px 8px',
                    border: 'none',
                    borderBottom: isActive ? '2px solid var(--color-neutral-dark)' : '2px solid transparent',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: isActive
                      ? 'var(--color-neutral-dark)'
                      : isWeekend
                    ? 'var(--color-weekend)'
                    : 'var(--color-text-muted)',
                    transition: 'color 0.12s ease, border-color 0.12s ease',
                  }}
                >
                  {/* 요일 */}
                  <span
                    style={{
                      fontSize: 'var(--text-data-micro-size)',
                      fontWeight: isActive ? 700 : 500,
                      lineHeight: 1.2,
                      marginBottom: 3,
                    }}
                  >
                    {dayName}
                  </span>
                  {/* 날짜 — 선택 시 볼드 */}
                  <span
                    style={{
                      fontSize: 'var(--text-section-title-size)',
                      fontWeight: isActive ? 800 : 500,
                      lineHeight: 1.2,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {dateNum}
                  </span>
                  {/* 인원수 */}
                  <span
                    style={{
                      fontSize: 'var(--text-data-micro-size)',
                      fontWeight: isActive ? 600 : 400,
                      marginTop: 3,
                      opacity: dayScheduleCount > 0 ? 1 : 0,
                      lineHeight: 1.2,
                      minHeight: 13,
                      display: 'block',
                    }}
                  >
                    {dayScheduleCount > 0 ? `${dayScheduleCount}명` : '\u00A0'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 비어있는 주차 안내 카드 (주력 바로 아래 위치) */}
        {emptyState}

        {/* 선택된 요일의 단일 카드 */}
        <DayCard
          key={activeDate}
          date={activeDate}
          schedules={schedules.filter((s) => s.work_date === activeDate)}
          employees={employees}
          onBreakClick={onBreakClick}
        />
      </div>

      {/* 2. 데스크톱 전용 UI (md: 이상): 직원 × 요일 표 또는 요일 카드 */}
      <div className="hidden md:block">
        {emptyState}
        <div className="view-toggle" role="group" aria-label="보기 방식">
          {([['table', '표'], ['card', '카드']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="view-toggle__button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {view === 'table' ? (
          <WeekTable key={weekStart} weekStart={weekStart} schedules={schedules} employees={employees} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
            {dates.map((date) => (
              <DayCard
                key={date}
                date={date}
                schedules={schedules.filter((s) => s.work_date === date)}
                employees={employees}
                onBreakClick={onBreakClick}
              />
            ))}
          </div>
        )}
      </div>

      {/* 표·카드 공통 Ctrl+Z */}
      <div className="hidden md:block">
        <UndoShortcut weekStart={weekStart} schedules={schedules} />
      </div>
    </div>
  );
});

export default WeekGrid;

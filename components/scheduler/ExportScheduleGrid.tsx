'use client';

import { forwardRef } from 'react';
import type { WorkSchedule, Employee } from '@/types';
import { getShiftDisplay } from '@/lib/constants';
import { getWeekDates, formatDayLabel, formatWeekRange } from '@/lib/weekUtils';

function formatHHMM(timeStr?: string | null): string {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

interface ExportScheduleGridProps {
  weekStart: string;
  schedules: WorkSchedule[];
  employees: Employee[];
}

const ExportScheduleGrid = forwardRef<HTMLDivElement, ExportScheduleGridProps>(
  function ExportScheduleGrid({ weekStart, schedules }, ref) {
    const dates = getWeekDates(weekStart);

    return (
      <div
        ref={ref}
        style={{
          width: 360,
          background: 'var(--color-surface)',
          padding: '10px 8px 12px',
          boxSizing: 'border-box',
          fontFamily:
            'Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
          color: 'var(--color-neutral-dark)',
          fontVariantLigatures: 'none',
          fontFeatureSettings: '"liga" 0',
          textRendering: 'optimizeLegibility',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          WebkitTextSizeAdjust: '100%',
          textSizeAdjust: '100%',
        }}
      >
        {/* 상단 타이틀 바 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginBottom: 7,
            paddingBottom: 5,
            borderBottom: '1.5px solid var(--color-primary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
            <span
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: 'var(--color-primary)',
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
              }}
            >
              코지하우스 사직점
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--color-text-subtle)',
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
              }}
            >
              주간 근무표
            </span>
          </div>
          <span
            style={{
              fontSize: 10,
              fontWeight: 500,
              color: 'var(--color-text-muted)',
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
            }}
          >
            {formatWeekRange(weekStart)}
          </span>
        </div>

        {/* 4행 2열 그리드 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 5,
          }}
        >
          {dates.map((date) => {
            const daySchedules = schedules
              .filter((s) => s.work_date === date)
              .sort((a, b) => {
                const sc = a.start_time.localeCompare(b.start_time);
                if (sc !== 0) return sc;
                const ec = a.end_time.localeCompare(b.end_time);
                if (ec !== 0) return ec;
                return (a.employee?.name || '').localeCompare(b.employee?.name || '', 'ko');
              });

            const dayOfWeek = new Date(date + 'T00:00:00').getDay();
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

            return (
              <div
                key={date}
                style={{
                  border: '1px solid var(--color-border)',
                  borderRadius: 6,
                  background: 'var(--color-surface)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 115,
                }}
              >
                {/* 날짜 헤더 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    height: 24,
                    padding: '0 7px',
                    borderBottom: '1px solid var(--color-border)',
                    background: 'var(--color-surface-subtle)',
                    boxSizing: 'border-box',
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: isWeekend ? 'var(--color-weekend)' : 'var(--color-neutral-dark)',
                      letterSpacing: '-0.02em',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatDayLabel(date)}
                  </span>
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 500,
                      color: 'var(--color-text-muted)',
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {daySchedules.length > 0 ? `${daySchedules.length}명` : ''}
                  </span>
                </div>

                {/* 근무자 목록 */}
                <div style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1 }}>
                  {daySchedules.length === 0 ? (
                    <div
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--color-disabled)',
                        fontSize: 10.5,
                        whiteSpace: 'nowrap',
                        minHeight: 80,
                        lineHeight: 1.2,
                      }}
                    >
                      근무자 없음
                    </div>
                  ) : (
                    daySchedules.map((s, idx) => (
                      <div
                        key={s.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          height: 23,
                          padding: '0 7px',
                          borderBottom: idx === daySchedules.length - 1 ? 'none' : '1px solid var(--color-muted-bg)',
                          background: 'transparent',
                          gap: 4,
                          boxSizing: 'border-box',
                        }}
                      >
                        {/* 이름 */}
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: 'var(--color-neutral-dark)',
                            lineHeight: 1.2,
                            flex: '0 0 auto',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {s.employee?.name ?? ''}
                        </span>

                        {/* 구분 뱃지 */}
                        <span
                          style={{
                            fontSize: 9.5,
                            fontWeight: 700,
                            color: getShiftDisplay(s.shift_type, s.custom_label).color,
                            lineHeight: 1.2,
                            flex: '0 0 auto',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {getShiftDisplay(s.shift_type, s.custom_label).label}
                        </span>

                        {/* 근무시간 (우측 정렬) */}
                        <span
                          style={{
                            fontSize: 9.5,
                            color: 'var(--color-text-subtle)',
                            lineHeight: 1.2,
                            letterSpacing: '-0.02em',
                            marginLeft: 'auto',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatHHMM(s.start_time)}~{formatHHMM(s.end_time)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}

          {/* 8번째 카드: 안내사항 */}
          <div
            style={{
              border: '1px solid var(--color-border)',
              borderRadius: 6,
              background: 'var(--color-surface-subtle)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 115,
            }}
          >
            <div
              style={{
                height: 24,
                padding: '0 7px',
                borderBottom: '1px solid var(--color-border)',
                background: 'var(--color-muted-bg)',
                display: 'flex',
                alignItems: 'center',
                boxSizing: 'border-box',
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--color-primary)',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                안내사항 / 메모
              </span>
            </div>
            <div
              style={{
                padding: '7px 7px',
                fontSize: 9.5,
                color: 'var(--color-text-subtle)',
                lineHeight: 1.45,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ wordBreak: 'keep-all' }}>
                <strong className="ui-data-micro" style={{ color: 'var(--color-primary)', display: 'block', marginBottom: 2 }}>
                  공지
                </strong>
                <div style={{ whiteSpace: 'nowrap', color: 'var(--color-text-subtle)' }}>
                  근무 변경 및 대타는 사전 연락 필수
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

export default ExportScheduleGrid;

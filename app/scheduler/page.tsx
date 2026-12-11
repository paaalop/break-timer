'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import Header from '@/components/layout/Header';
import WeekGrid from '@/components/scheduler/WeekGrid';
import ExportScheduleGrid from '@/components/scheduler/ExportScheduleGrid';
import BreakWarningBanner from '@/components/scheduler/BreakWarningBanner';
import ManualBreakModal from '@/components/scheduler/ManualBreakModal';
import DateNavigator from '@/components/ui/DateNavigator';
import PageHeader from '@/components/ui/PageHeader';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useScheduleStore, getAutoFillTargets } from '@/store/useScheduleStore';
import { useEmployeeStore } from '@/store/useEmployeeStore';
import { shiftWeek, formatWeekRange } from '@/lib/weekUtils';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import type { WorkSchedule } from '@/types';

export default function SchedulerPage() {
  const {
    selectedWeekStart,
    schedules,
    breakWarnings,
    isLoading,
    error,
    setWeekStart,
    fetchSchedules,
    autoFillWeekSchedules,
  } = useScheduleStore();
  const { employees, fetchEmployees } = useEmployeeStore();
  const captureRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [manualBreakTarget, setManualBreakTarget] = useState<WorkSchedule | null>(null);
  const [showAutoFillConfirm, setShowAutoFillConfirm] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const autoFillCount = showAutoFillConfirm
    ? getAutoFillTargets(selectedWeekStart, schedules, employees).length
    : 0;
  // 조회에 실패한 상태에서는 근무가 없는 것으로 보이므로 자동 채우기를 막는다.
  const loadFailed = !!error && schedules.length === 0;
  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchSchedules(selectedWeekStart);
  }, [selectedWeekStart, fetchSchedules]);

  // 탭 복귀 / 창 포커스 시 조용히 최신 DB 상태로 동기화 (stale data 방지)
  useRefetchOnFocus(
    useCallback(() => {
      fetchSchedules(selectedWeekStart, true);
    }, [selectedWeekStart, fetchSchedules])
  );

  const handlePrevWeek = useCallback(() => {
    setWeekStart(shiftWeek(selectedWeekStart, -1));
  }, [selectedWeekStart, setWeekStart]);

  const handleNextWeek = useCallback(() => {
    setWeekStart(shiftWeek(selectedWeekStart, 1));
  }, [selectedWeekStart, setWeekStart]);

  const handleDownload = useCallback(async () => {
    const targetElement = exportRef.current || captureRef.current;
    if (!targetElement) return;
    setIsExporting(true);
    setExportFailed(false);
    try {
      // 폰트 완전 로딩 보장
      if (typeof document !== 'undefined' && document.fonts) {
        await document.fonts.ready;
      }
      // dynamic import (SSR 방지 및 네이티브 SVG 렌더러 기반 캡처)
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(targetElement, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim(),
        skipFonts: true,
        width: targetElement.offsetWidth,
        height: targetElement.offsetHeight,
      });
      const link = document.createElement('a');
      link.download = `schedule_${selectedWeekStart}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('이미지 다운로드 실패:', err);
      setExportFailed(true);
    } finally {
      setIsExporting(false);
    }
  }, [selectedWeekStart]);

  const handleBreakClick = useCallback((schedule: WorkSchedule) => {
    setManualBreakTarget(schedule);
  }, []);

  const handleCloseModal = useCallback(() => {
    setManualBreakTarget(null);
    // 모달 닫힌 후 스케줄 silent 재로드 (스크롤 유지)
    fetchSchedules(selectedWeekStart, true);
  }, [selectedWeekStart, fetchSchedules]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)' }}>
      <Header />

      <main className="page-main max-w-[1400px] mx-auto px-0 pt-3 pb-20 sm:px-8 md:px-10 sm:pt-4 sm:pb-24">
        <div className="md:hidden">
          <PageHeader
            title="주간 근무표"
            actions={(
              <button
                id="download-schedule-btn-mobile"
                onClick={handleDownload}
                disabled={isExporting}
                title="주간 근무표 이미지 저장"
                className="ui-button ui-button--quiet ui-button--sm"
              >
                {isExporting ? '추출 중...' : '이미지 추출'}
              </button>
            )}
          />
        </div>

        {/* 데스크톱 통합 상단 툴바 (md 이상): 좌(제목) - 중(크고 뚜렷한 날짜 피커) - 우(이미지 추출 & 자동 채우기) */}
        <div className="hidden md:flex items-center justify-between mb-6 min-h-[44px]">
          <div className="flex-1">
            <h1 className="ui-page-title text-[22px]">주간 근무표</h1>
          </div>

          <div className="flex items-center justify-center">
            <DateNavigator
              className="ui-date-navigator--lg"
              label={formatWeekRange(selectedWeekStart)}
              onPrevious={handlePrevWeek}
              onNext={handleNextWeek}
              previousLabel="이전 주"
              nextLabel="다음 주"
            />
          </div>

          <div className="flex-1 flex items-center justify-end gap-2">
            <button
              id="download-schedule-btn"
              onClick={handleDownload}
              disabled={isExporting}
              title="주간 근무표 이미지 저장"
              className="ui-button ui-button--secondary ui-button--sm"
            >
              {isExporting ? '추출 중...' : '이미지 추출'}
            </button>
            <button
              id="autofill-schedule-btn"
              className="ui-button ui-button--primary ui-button--sm"
              onClick={() => setShowAutoFillConfirm(true)}
              disabled={isLoading || loadFailed || employees.length === 0}
              title="직원별 근무 가능 요일과 기본 근무로 이 주의 근무를 채웁니다"
            >
              자동 채우기
            </button>
          </div>
        </div>

        {/* 에러 배너 */}
        {error && (
          <div
            role="alert"
            className="ui-alert ui-alert--danger mx-4 sm:mx-0"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}
          >
            <span>{error}</span>
            <button
              type="button"
              className="ui-button ui-button--secondary ui-button--sm"
              style={{ flexShrink: 0 }}
              onClick={() => fetchSchedules(selectedWeekStart)}
            >
              다시 불러오기
            </button>
          </div>
        )}

        {exportFailed && (
          <div role="alert" className="ui-alert ui-alert--danger mx-4 sm:mx-0" style={{ marginBottom: 16 }}>
            이미지를 만들지 못했습니다. 이미지 추출을 다시 눌러 주세요.
          </div>
        )}

        {/* 경고 배너 */}
        {breakWarnings.length > 0 && (
          <div className="mx-4 sm:mx-0" style={{ marginBottom: 16 }}>
            <BreakWarningBanner warnings={breakWarnings} />
          </div>
        )}

        {/* 주간 그리드 */}
        {isLoading && schedules.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 60, fontSize: 'var(--text-body-size)', color: 'var(--color-text-muted)' }}>
            불러오는 중...
          </div>
        ) : (
          <WeekGrid
            ref={captureRef}
            weekStart={selectedWeekStart}
            schedules={schedules}
            employees={employees.filter((e) => !e.is_deleted)}
            onBreakClick={handleBreakClick}
            onPrevWeek={handlePrevWeek}
            onNextWeek={handleNextWeek}
            emptyState={
              !isLoading && !error && schedules.length === 0 ? (
                <div
                  className="mx-4 sm:mx-0"
                  style={{
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-surface)',
                    borderRadius: 'var(--radius-xl)',
                    padding: '28px 20px',
                    marginBottom: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)' }}>
                    이 주에 등록된 근무가 없습니다
                  </div>
                  <div style={{ fontSize: 'var(--text-label-size)', color: 'var(--color-text-subtle)', maxWidth: 480, lineHeight: 1.5 }}>
                    직원별 근무 가능 요일과 기본 근무로<br />한 번에 채울 수 있습니다.
                  </div>
                  <button
                    id="empty-autofill-btn"
                    type="button"
                    className="ui-button ui-button--primary"
                    style={{ marginTop: 6 }}
                    onClick={() => setShowAutoFillConfirm(true)}
                    disabled={isLoading || employees.length === 0}
                  >
                    자동 채우기
                  </button>
                </div>
              ) : null
            }
          />
        )}
      </main>

      <ConfirmDialog
        open={showAutoFillConfirm}
        title={autoFillCount > 0 ? `근무 ${autoFillCount}건을 추가하시겠습니까?` : '추가할 근무가 없습니다'}
        description={
          autoFillCount > 0
            ? `${formatWeekRange(selectedWeekStart)}에 직원별 근무 가능 요일과 기본 근무 타입으로 채웁니다. 이미 등록된 근무는 바뀌지 않지만, 일부러 뺀 직원도 근무 가능 요일이면 다시 추가됩니다.`
            : '근무 가능한 직원이 모두 배정되어 있습니다.'
        }
        confirmLabel={autoFillCount > 0 ? '추가' : '확인'}
        onClose={() => setShowAutoFillConfirm(false)}
        onConfirm={() => {
          setShowAutoFillConfirm(false);
          if (autoFillCount > 0) void autoFillWeekSchedules(selectedWeekStart, employees);
        }}
      />

      {/* 수동 휴게 수정 모달 */}
      {manualBreakTarget && (
        <ManualBreakModal
          schedule={manualBreakTarget}
          onClose={handleCloseModal}
        />
      )}

      {/* ── 이미지 추출 전용 2행 4열 그리드 (화면 바깥 렌더링) ── */}
      <div
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '-9999px',
          zIndex: -9999,
          pointerEvents: 'none',
        }}
      >
        <ExportScheduleGrid
          ref={exportRef}
          weekStart={selectedWeekStart}
          schedules={schedules}
          employees={employees}
        />
      </div>
    </div>
  );
}

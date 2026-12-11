'use client';

import { useState, useMemo, useId } from 'react';
import type { WorkSchedule, Employee, ShiftType } from '@/types';
import { SHIFT_DEFAULTS, SHIFT_LABELS, SHIFT_TEXT_COLOR } from '@/lib/constants';
import { formatDayLabel, getWeekStartFromDate, parseDate } from '@/lib/weekUtils';
import { recordSnapshot } from '@/lib/scheduleHistory';
import { useScheduleStore } from '@/store/useScheduleStore';
import EmployeeRow from './EmployeeRow';
import EmployeeBadges from '@/components/ui/EmployeeBadges';
import BottomSheet from '@/components/ui/BottomSheet';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Dialog from '@/components/ui/Dialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface DayCardProps {
  date: string;
  schedules: WorkSchedule[];
  employees: Employee[];
  onBreakClick?: (schedule: WorkSchedule) => void;
}

export default function DayCard({ date, schedules, employees }: DayCardProps) {
  const { upsertSchedule, deleteSchedules, syncDaySchedules } = useScheduleStore();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  // Ctrl+Z로 되돌릴 수 있도록 바꾸기 직전의 근무를 기록한다.
  const remember = (employeeIds: string[]) => recordSnapshot(
    getWeekStartFromDate(parseDate(date)),
    employeeIds.map((employeeId) => ({ employee_id: employeeId, work_date: date })),
    schedules,
  );

  // 스케줄 목록 정렬: 1. 근무시간 오름차순 (시작시간 -> 종료시간), 2. 이름 오름차순
  const sortedSchedules = useMemo(() => {
    return [...schedules].sort((a, b) => {
      const startCompare = a.start_time.localeCompare(b.start_time);
      if (startCompare !== 0) return startCompare;
      const endCompare = a.end_time.localeCompare(b.end_time);
      if (endCompare !== 0) return endCompare;
      const nameA = a.employee?.name || '';
      const nameB = b.employee?.name || '';
      return nameA.localeCompare(nameB, 'ko');
    });
  }, [schedules]);

  // 해당 날짜에 이미 배정된 직원 ID
  const assignedIds = useMemo(
    () => new Set(schedules.map((s) => s.employee_id)),
    [schedules],
  );

  // 배정 가능한 직원 (is_deleted=false, 아직 미배정, 이름 오름차순)
  const availableEmployees = useMemo(
    () =>
      employees
        .filter((e) => !e.is_deleted && !assignedIds.has(e.id))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    [employees, assignedIds]
  );

  const handleToggleSelectAll = () => {
    if (schedules.length === 0) return;
    if (selectedScheduleIds.length === schedules.length) {
      setSelectedScheduleIds([]);
    } else {
      setSelectedScheduleIds(schedules.map((s) => s.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedScheduleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddEmployees = async (selectedEmployees: Employee[]) => {
    if (selectedEmployees.length === 0) return;
    setIsAdding(true);
    remember(selectedEmployees.map((employee) => employee.id));

    try {
      // 일부가 실패해도 나머지 저장이 끝난 뒤에 알린다.
      const results = await Promise.allSettled(
        selectedEmployees.map((employee) => {
          const defaultShift: ShiftType =
            (employee.default_shift_types[0] as ShiftType | undefined) ?? 'open';
          const defaults = SHIFT_DEFAULTS[defaultShift];
          return upsertSchedule({
            employee_id: employee.id,
            work_date: date,
            shift_type: defaultShift,
            start_time: defaults.start,
            end_time: defaults.end,
            break_start_time: null,
            break_end_time: null,
          });
        })
      );
      if (results.some((result) => result.status === 'rejected')) {
        throw new Error('근무자 추가 실패');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedScheduleIds.length === 0) return;
    setIsBulkDeleting(true);
    setBulkDeleteError(false);
    remember(schedules.filter((s) => selectedScheduleIds.includes(s.id)).map((s) => s.employee_id));
    try {
      await deleteSchedules(selectedScheduleIds);
      setSelectedScheduleIds([]);
      setShowBulkDeleteConfirm(false);
    } catch {
      setBulkDeleteError(true);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const isSelectionMode = selectedScheduleIds.length > 0;

  const handleLongPress = (id: string) => {
    if (!selectedScheduleIds.includes(id)) {
      setSelectedScheduleIds((prev) => [...prev, id]);
    }
  };

  const dayOfWeek = new Date(date + 'T00:00:00').getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isAllSelected =
    schedules.length > 0 && selectedScheduleIds.length === schedules.length;

  return (
    <div
      className="md:border md:rounded-none"
      style={{
        borderColor: 'var(--color-border)',
        background: 'var(--color-surface)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* ── 날짜 헤더 바 ─────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 14px',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {/* 날짜 라벨 */}
          <span
            style={{
              fontSize: 'var(--text-caption-size)',
              fontWeight: 600,
              color: isWeekend ? 'var(--color-weekend)' : 'var(--color-neutral-dark)',
              letterSpacing: '-0.02em',
            }}
          >
            {formatDayLabel(date)}
          </span>
          {isSelectionMode && (
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="ui-touch hover:bg-[var(--color-muted-bg)] transition-colors"
              style={{
                background: 'none',
                border: 'none',
                padding: '2px 6px',
                fontSize: 'var(--text-data-micro-size)',
                fontWeight: 600,
                color: 'var(--color-primary)',
                cursor: 'pointer',
                letterSpacing: '-0.02em',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {isAllSelected ? '전체 해제' : '전체 선택'}
            </button>
          )}
        </div>

        {/* 우측 액션: 선택 모드 시 [취소] + [선택 삭제] / 평상시 [채우기] */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {isSelectionMode ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedScheduleIds([])}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 2px',
                  fontSize: 'var(--text-caption-size)',
                  fontWeight: 500,
                  color: 'var(--color-text-subtle)',
                  cursor: 'pointer',
                  letterSpacing: '-0.02em',
                }}
                className="ui-touch hover:opacity-80 transition-opacity"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(true)}
                title="선택한 직원 삭제"
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '4px 2px',
                  fontSize: 'var(--text-caption-size)',
                  fontWeight: 600,
                  color: 'var(--color-danger)',
                  cursor: 'pointer',
                  letterSpacing: '-0.02em',
                }}
                className="ui-touch hover:opacity-80 transition-opacity"
              >
                삭제 ({selectedScheduleIds.length})
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              disabled={isSyncing}
              title="직원별 기본 근무로 이 날 채우기"
              style={{
                background: 'transparent',
                border: 'none',
                padding: '4px 2px',
                fontSize: 'var(--text-caption-size)',
                fontWeight: 500,
                color: 'var(--color-primary)',
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                opacity: isSyncing ? 0.5 : 0.8,
                letterSpacing: '-0.02em',
              }}
              className="ui-touch hover:opacity-100 transition-opacity"
            >
              채우기
            </button>
          )}
        </div>
      </div>

      {/* ── 모바일: 카드 리스트 뷰 (md 미만) ─────────────────────────── */}
      <div className="block md:hidden">
        {sortedSchedules.length === 0 ? (
          <p
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: 'var(--color-text-muted)',
              fontSize: 'var(--text-label-size)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            근무자 없음
          </p>
        ) : (
          sortedSchedules.map((s, idx) => (
            <EmployeeRow
              key={s.id}
              schedule={s}
              isSelected={selectedScheduleIds.includes(s.id)}
              isSelectionMode={isSelectionMode}
              onToggleSelect={handleToggleSelectOne}
              onOpenEditor={() => remember([s.employee_id])}
              onLongPress={handleLongPress}
              isLast={idx === sortedSchedules.length - 1}
              variant="mobile"
            />
          ))
        )}
      </div>

      {/* ── 데스크톱: 테이블 뷰 (md 이상) ────────────────────────────── */}
      <div className="hidden md:block">
        <table
          style={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'collapse',
            background: 'var(--color-surface)',
          }}
        >
          <thead>
            <tr>
              {/* 체크박스 (전체 선택) */}
              <th style={{ ...thStyle, width: 28, padding: '4px 2px' }}>
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={handleToggleSelectAll}
                  disabled={schedules.length === 0}
                  style={{ cursor: schedules.length === 0 ? 'default' : 'pointer', margin: 0 }}
                  aria-label="전체 선택"
                />
              </th>
              {/* 이름 */}
              <th style={{ ...thStyle, width: '22%' }}>이름</th>
              {/* 근무 타입 */}
              <th style={{ ...thStyle, width: '24%' }}>근무 타입</th>
              {/* 근무 시간 (마지막 칼럼 우측 선 없음) */}
              <th style={{ ...thStyle, width: '54%', borderRight: 'none' }}>근무 시간</th>
            </tr>
          </thead>
          <tbody>
            {sortedSchedules.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  style={{
                    padding: '24px 0',
                    textAlign: 'center',
                    color: 'var(--color-text-muted)',
                    fontSize: 'var(--text-caption-size)',
                    borderBottom: 'none',
                  }}
                >
                  근무자 없음
                </td>
              </tr>
            ) : (
              sortedSchedules.map((s, idx) => (
                <EmployeeRow
                  key={s.id}
                  schedule={s}
                  isSelected={selectedScheduleIds.includes(s.id)}
                  onToggleSelect={handleToggleSelectOne}
                  onOpenEditor={() => remember([s.employee_id])}
                  isLast={idx === sortedSchedules.length - 1}
                  variant="desktop"
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── 하단: 직원 추가 버튼 ── */}
      <div
        style={{
          position: 'relative',
          padding: '12px 16px',
          background: 'var(--color-surface)',
        }}
      >
        {/* 양쪽 여백이 있는 초미세 인셋 구분선 */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 16,
            right: 16,
            height: 1,
            background: 'var(--color-surface-subtle)',
            pointerEvents: 'none',
          }}
        />
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          disabled={isAdding || availableEmployees.length === 0}
          title={availableEmployees.length === 0 ? '추가 가능한 직원이 없습니다' : '직원 추가'}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              fontSize: 'var(--text-caption-size)',
              lineHeight: 'var(--text-caption-line)',
              fontWeight: 600,
            background: availableEmployees.length === 0 ? 'var(--color-surface-subtle)' : 'var(--color-muted-bg)',
            color: availableEmployees.length === 0 ? 'var(--color-text-muted)' : 'var(--color-primary)',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            cursor: availableEmployees.length === 0 ? 'not-allowed' : 'pointer',
            letterSpacing: '-0.02em',
          }}
            className={`ui-touch w-full flex items-center justify-center gap-1.5 rounded-md transition-colors h-[32px] ${availableEmployees.length === 0 ? '' : 'hover:bg-[var(--color-muted-bg-hover)]'
            }`}
        >
            <span style={{ fontSize: 'inherit', lineHeight: 1 }}>+</span>
          근무자 추가
        </button>
      </div>

      <ConfirmDialog
        open={showBulkDeleteConfirm}
        title={`근무 ${selectedScheduleIds.length}건을 삭제하시겠습니까?`}
        description={
          <>
            {formatDayLabel(date)}의 선택한 근무가 삭제{isDesktop ? '됩니다. 삭제한 뒤 Ctrl+Z로 되돌릴 수 있습니다.' : '되며 되돌릴 수 없습니다.'}
            {bulkDeleteError && (
              <div role="alert" className="ui-alert ui-alert--danger" style={{ marginTop: 12 }}>
                삭제하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.
              </div>
            )}
          </>
        }
        confirmLabel="삭제"
        danger
        pending={isBulkDeleting}
        onClose={() => {
          setShowBulkDeleteConfirm(false);
          setBulkDeleteError(false);
        }}
        onConfirm={handleDeleteSelected}
      />

      {/* ── 채우기 방식 선택 바텀시트 ── */}
      {showSyncModal && (
        <SyncBottomSheet
          date={date}
          onClose={() => setShowSyncModal(false)}
          onSync={async (mode) => {
            setIsSyncing(true);
            remember([...new Set([...employees.map((e) => e.id), ...schedules.map((s) => s.employee_id)])]);
            try {
              await syncDaySchedules(date, mode, employees);
            } finally {
              setIsSyncing(false);
            }
          }}
          isSyncing={isSyncing}
        />
      )}

      {/* ── 직원 추가 바텀시트 ── */}
      {showAddModal && (
        <AddEmployeeBottomSheet
          date={date}
          availableEmployees={availableEmployees}
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddEmployees}
        />
      )}
    </div>
  );
}

// ─── 채우기 방식 바텀시트 ───────────────────────────────────────────────────────────
interface SyncBottomSheetProps {
  date: string;
  onClose: () => void;
  onSync: (mode: 'missing_only' | 'reset_all') => Promise<void>;
  isSyncing: boolean;
}

export function SyncBottomSheet({ date, onClose, onSync, isSyncing }: SyncBottomSheetProps) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const titleId = useId();
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const runSync = async (mode: 'missing_only' | 'reset_all') => {
    setSyncError(false);
    try {
      await onSync(mode);
      setShowResetConfirm(false);
      onClose();
    } catch {
      setSyncError(true);
    }
  };

  const errorMessage = syncError && (
    <div role="alert" className="ui-alert ui-alert--danger" style={{ marginTop: 12 }}>
      근무를 채우지 못했습니다. 근무표를 확인한 뒤 다시 시도해 주세요.
    </div>
  );

  const content = (
    <>
      <div style={{ marginBottom: 12, marginTop: 8 }}>
        <h3 id={titleId} style={{ fontSize: 'var(--text-overlay-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)', margin: 0 }}>
          {formatDayLabel(date)} 근무 채우기
        </h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* 옵션 1: 누락된 직원만 추가 */}
        <button
          type="button"
          onClick={() => runSync('missing_only')}
          disabled={isSyncing}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            padding: '12px 0',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            width: '100%',
          }}
        >
          <div style={{ marginBottom: 4 }}>
            <span style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)' }}>
              빠진 직원만 추가
            </span>
          </div>
          <span className="ui-caption" style={{ color: 'var(--color-text-subtle)' }}>
            등록된 근무는 그대로 두고,<br />이 요일에 근무할 수 있는데 빠진 직원을 추가합니다.
          </span>
        </button>

        {/* 옵션 2: 전체 기본값으로 재설정 */}
        <button
          type="button"
          onClick={() => setShowResetConfirm(true)}
          disabled={isSyncing}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            padding: '12px 0',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            width: '100%',
          }}
        >
          <div style={{ marginBottom: 4 }}>
            <span style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-danger)' }}>
              모두 지우고 다시 채우기
            </span>
          </div>
          <span className="ui-caption" style={{ color: 'var(--color-text-subtle)' }}>
            이 날 근무를 모두 삭제하고 직원별 기본 근무로 다시 만듭니다.
          </span>
        </button>
      </div>

      {errorMessage}

      <button
        type="button"
        onClick={onClose}
        style={{
          width: '100%',
          padding: '12px 0',
          marginTop: 14,
          fontSize: 'var(--text-label-size)',
          fontWeight: 600,
          color: 'var(--color-text-subtle)',
          border: 'none',
          background: 'var(--color-muted-bg)',
          borderRadius: 'var(--radius-lg)',
          cursor: 'pointer',
        }}
      >
        취소
      </button>
    </>
  );

  return (
    <>
      {isDesktop ? (
        <Dialog onClose={onClose} titleId={titleId} maxWidth={420}>
          <div style={{ padding: '16px 24px 24px' }}>{content}</div>
        </Dialog>
      ) : (
        <BottomSheet onClose={onClose} titleId={titleId} maxHeight="90vh" padding="10px 20px 32px">
          {content}
        </BottomSheet>
      )}
      <ConfirmDialog
        open={showResetConfirm}
        title="모두 지우고 다시 채우시겠습니까?"
        description={
          <>
            {formatDayLabel(date)}의 근무가 모두 삭제되고 직원별 기본 근무로 다시 채워집니다. 직접 고친 시간은 사라집니다.
            {errorMessage}
          </>
        }
        confirmLabel="다시 채우기"
        danger
        pending={isSyncing}
        zIndex={600}
        onClose={() => {
          setShowResetConfirm(false);
          setSyncError(false);
        }}
        onConfirm={() => runSync('reset_all')}
      />
    </>
  );
}

// ─── 직원 추가 바텀시트 (1안 플랫 리스트 + 다중 선택) ─────────────────────────
interface AddEmployeeBottomSheetProps {
  date: string;
  availableEmployees: Employee[];
  onClose: () => void;
  onAdd: (employees: Employee[]) => Promise<void>;
}

function AddEmployeeBottomSheet({ date, availableEmployees, onClose, onAdd }: AddEmployeeBottomSheetProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addError, setAddError] = useState(false);
  const titleId = useId();
  // 일부만 저장된 뒤에는 저장된 직원이 목록에서 빠지므로, 남아 있는 선택만 센다.
  const selectedEmps = availableEmployees.filter((e) => selectedIds.includes(e.id));
  const selectedCount = selectedEmps.length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedCount === availableEmployees.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(availableEmployees.map((e) => e.id));
    }
  };

  const handleSubmit = async () => {
    if (selectedCount === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setAddError(false);
    try {
      await onAdd(selectedEmps);
      onClose();
    } catch {
      setAddError(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAllSelected =
    availableEmployees.length > 0 && selectedCount === availableEmployees.length;

  const errorMessage = addError && (
    <div role="alert" className="ui-alert ui-alert--danger" style={{ margin: '12px 16px 0' }}>
      일부 직원을 추가하지 못했습니다. 목록에 남은 직원을 다시 추가해 주세요.
    </div>
  );

  const employeeList = (
    <>
      {availableEmployees.length === 0 ? (
        <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--text-label-size)' }}>
          배정 가능한 직원이 없습니다.
        </div>
      ) : (
        availableEmployees.map((emp) => {
          const shiftType = emp.default_shift_types[0] as ShiftType | undefined;
          const shiftDefaults = shiftType ? SHIFT_DEFAULTS[shiftType] : undefined;
          const roles = emp.available_roles ?? [];
          const sortedRoles = (['manager', 'cashier', 'pass'] as const).filter((r) => roles.includes(r));
          const isSelected = selectedIds.includes(emp.id);

          return (
            <div
              key={emp.id}
              role="checkbox"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => toggleSelect(emp.id)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                toggleSelect(emp.id);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '7px 16px',
                borderRadius: 0,
                border: 'none',
                borderBottom: '1px solid var(--color-border)',
                cursor: 'pointer',
                background: isSelected ? 'var(--color-surface-subtle)' : 'transparent',
                transition: 'background 0.12s ease',
                position: 'relative',
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              {/* 좌측: 아바타 + (1행: 이름, 직무뱃지, 미성년자 / 2행: 근무타입, 시간) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                {/* 미니 원형 아바타 (28px) */}
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: 'var(--color-muted-bg)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 'var(--text-data-micro-size)',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {emp.name.slice(-2)}
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  {/* 1행: 이름 + 직무 통합 뱃지 + 미성년자 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', overflow: 'hidden' }}>
                    <span
                      style={{
                        fontSize: 'var(--text-label-size)',
                        fontWeight: 700,
                        color: 'var(--color-neutral-dark)',
                        letterSpacing: '-0.02em',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {emp.name}
                    </span>

                    <EmployeeBadges roles={sortedRoles} isMinor={emp.is_minor} />
                  </div>

                  {/* 2행: 기본 근무타입(컬러 텍스트) + 시간 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 1 }}>
                    {shiftType ? (
                      <>
                        <span
                          style={{
                            fontSize: 'var(--text-data-micro-size)',
                            fontWeight: 700,
                            color: SHIFT_TEXT_COLOR[shiftType] ?? 'var(--color-text-subtle)',
                            letterSpacing: '-0.02em',
                          }}
                        >
                          {SHIFT_LABELS[shiftType] ?? shiftType}
                        </span>
                        {shiftDefaults && (
                          <span className="ui-caption" style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-data-micro-size)' }}>
                            {shiftDefaults.start}~{shiftDefaults.end}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="ui-caption" style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-data-micro-size)' }}>기본 근무 미설정</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 우측: 체크박스 인디케이터 */}
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 'var(--radius-sm)',
                  border: isSelected ? 'none' : '1.5px solid var(--color-border-strong)',
                  background: isSelected ? 'var(--color-primary)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginLeft: 10,
                  transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out)',
                }}
              >
                {isSelected && (
                  <svg width="10" height="8" viewBox="0 0 12 9" fill="none">
                    <path d="M1.5 4.5L4.5 7.5L10.5 1.5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
            </div>
          );
        })
      )}
    </>
  );

  if (isDesktop) {
    return (
      <Dialog onClose={onClose} titleId={titleId} maxWidth={480}>
        <div className="emp-modal">
          {/* 헤더 */}
          <div className="emp-modal__header">
            <div>
              <h3 id={titleId} className="ui-overlay-title" style={{ margin: 0 }}>
                근무자 추가
              </h3>
              <span style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)', marginTop: 2, display: 'block' }}>
                {formatDayLabel(date)} · 배정 가능 {availableEmployees.length}명
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {availableEmployees.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontSize: 'var(--text-label-size)',
                    fontWeight: 600,
                    color: 'var(--color-primary)',
                    cursor: 'pointer',
                    padding: '4px 6px',
                  }}
                >
                  {isAllSelected ? '선택 해제' : '전체 선택'}
                </button>
              )}
              <button type="button" className="emp-modal__close" onClick={onClose} aria-label="닫기">
                ✕
              </button>
            </div>
          </div>

          {/* 본문: 직원 목록 */}
          <div
            className="emp-modal__body"
            style={{ padding: 0, maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 0 }}
          >
            {employeeList}
          </div>

          {errorMessage}

          {/* 푸터: 액션 버튼 */}
          <div className="emp-modal__footer" style={{ justifyContent: 'stretch' }}>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={selectedCount === 0 || isSubmitting}
              className="ui-button ui-button--primary"
              style={{ width: '100%', minHeight: 42 }}
            >
              {isSubmitting
                ? '추가하는 중...'
                : selectedCount > 0
                ? `${selectedCount}명 근무표에 추가`
                : '추가할 직원을 선택해주세요'}
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <BottomSheet
      onClose={onClose}
      titleId={titleId}
      maxWidth={480}
      maxHeight="88vh"
      padding="12px 0 24px"
      gap={0}
      style={{ overflow: 'hidden' }}
    >
      {/* 헤더 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
          marginTop: 4,
          paddingInline: 20,
          flexShrink: 0,
        }}
      >
        <div>
          <h3 id={titleId} style={{ fontSize: 'var(--text-overlay-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)', margin: 0 }}>
            근무자 추가
          </h3>
          <span style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)', marginTop: 2, display: 'block' }}>
            {formatDayLabel(date)} · 배정 가능 {availableEmployees.length}명
          </span>
        </div>

        {availableEmployees.length > 0 && (
          <button
            type="button"
            onClick={handleToggleSelectAll}
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: 'var(--text-label-size)',
              fontWeight: 600,
              color: 'var(--color-primary)',
              cursor: 'pointer',
              padding: '6px 4px',
            }}
          >
            {isAllSelected ? '선택 해제' : '전체 선택'}
          </button>
        )}
      </div>

      {/* 직원 목록 (플랫 리스트) */}
      <div
        style={{
          overflowY: 'auto',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {employeeList}
      </div>

      {errorMessage}

      {/* 하단 일괄 추가 액션 버튼 */}
      <div style={{ marginTop: 14, paddingInline: 20, flexShrink: 0 }}>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={selectedCount === 0 || isSubmitting}
          style={{
            width: '100%',
            padding: '14px 0',
            fontSize: 'var(--text-body-size)',
            fontWeight: 700,
            border: 'none',
            borderRadius: 'var(--radius-lg)',
            background: selectedCount > 0 ? 'var(--color-primary)' : 'var(--color-muted-bg)',
            color: selectedCount > 0 ? 'var(--color-on-primary)' : 'var(--color-text-muted)',
            cursor: selectedCount > 0 ? 'pointer' : 'not-allowed',
            transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out)',
            letterSpacing: '-0.02em',
          }}
        >
          {isSubmitting
            ? '추가하는 중...'
            : selectedCount > 0
            ? `${selectedCount}명 근무표에 추가`
            : '추가할 직원을 선택해주세요'}
        </button>
      </div>
    </BottomSheet>
  );
}

const thStyle: React.CSSProperties = {
  padding: '6px 4px',
  fontSize: 'var(--text-caption-size)',
  fontWeight: 600,
  lineHeight: 1.35,
  textAlign: 'center',
  color: 'var(--color-text-muted)',
  borderBottom: '1px solid var(--color-border)',
  borderRight: '1px solid var(--color-border)',
  background: 'var(--color-surface-subtle)',
  whiteSpace: 'nowrap',
};

'use client';

import { Fragment, useState, useRef, useId } from 'react';
import type { WorkSchedule, ShiftType } from '@/types';
import { SHIFT_LABELS, SHIFT_DEFAULTS, CUSTOM_LABEL_MAX_LENGTH, getShiftTimes, isFixedPartShift, isPartShift, getShiftDisplay, normalizeCustomLabel } from '@/lib/constants';
import { useScheduleStore } from '@/store/useScheduleStore';
import BottomSheet from '@/components/ui/BottomSheet';
import Dialog from '@/components/ui/Dialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import ShiftTypePicker from '@/components/ui/ShiftTypePicker';
import EmployeeBadges from '@/components/ui/EmployeeBadges';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import TimeWheelPickerModal from '@/components/ui/TimeWheelPickerModal';
import { formatTimeHHMM, parseTimeInput } from '@/lib/timeUtils';
import { formatDayLabel } from '@/lib/weekUtils';
import { isBreakOutsideWorkHours } from '@/lib/scheduleValidation';
import BreakWarningBanner from './BreakWarningBanner';


// ─── 아바타 ↔ 체크박스 전환 컴포넌트 ────────────────────────────────────────
interface FlipAvatarCheckboxProps {
  name: string;
  isSelected: boolean;
  isSelectionMode: boolean;
  onClick?: (e: React.MouseEvent | React.TouchEvent) => void;
}

function FlipAvatarCheckbox({
  name,
  isSelected,
  isSelectionMode,
  onClick,
}: FlipAvatarCheckboxProps) {
  const initials = name.length >= 2 ? name.slice(-2) : name;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${name} 선택`}
      aria-pressed={isSelected}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.currentTarget.click();
      }}
      style={{
        width: 32,
        height: 32,
        flexShrink: 0,
        cursor: 'pointer',
        // 보이는 크기는 32px, 누를 수 있는 영역은 44px
        padding: 6,
        margin: -6,
        boxSizing: 'content-box',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
        }}
      >
        {/* 앞면: 아바타 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: isSelectionMode ? 0 : 1,
            transition: 'opacity 150ms ease',
            borderRadius: '50%',
            background: 'var(--color-muted-bg)',
            color: 'var(--color-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--text-data-micro-size)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            userSelect: 'none',
          }}
        >
          {initials}
        </div>

        {/* 뒷면: 체크박스 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: isSelectionMode ? 1 : 0,
            transform: isSelectionMode ? 'scale(1)' : 'scale(0.9)',
            borderRadius: '50%',
            background: isSelected ? 'var(--color-primary)' : 'var(--color-surface)',
            border: isSelected ? '1.5px solid var(--color-primary)' : '1.5px solid var(--color-border-strong)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'opacity 150ms ease, transform 150ms var(--ease-out), background-color 150ms ease, border-color 150ms ease',
            boxSizing: 'border-box',
          }}
        >
          {isSelected && (
            <svg width="12" height="9" viewBox="0 0 12 9" fill="none">
              <path
                d="M1 4.2L4.2 7.5L10.5 1.2"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

const OPEN_TIME = '10:30';
const CLOSE_TIME = '21:30';

// ─── 근무 타입 바텀시트 ──────────────────────────────────────────────────────
interface ShiftBottomSheetProps {
  schedule: WorkSchedule;
  onClose: () => void;
  /** 아직 저장되지 않은 새 근무 (id가 비어 있음) */
  isNew?: boolean;
}

export function ShiftBottomSheet({ schedule, onClose, isNew = false }: ShiftBottomSheetProps) {
  const { upsertSchedule, deleteSchedule } = useScheduleStore();
  const [shiftType, setShiftType] = useState<ShiftType>(schedule.shift_type);
  const [isCustom, setIsCustom] = useState(!!schedule.custom_label?.trim());
  const [customLabel, setCustomLabel] = useState(schedule.custom_label?.trim() ?? '');
  const [startTime, setStartTime] = useState(formatTimeHHMM(schedule.start_time) || SHIFT_DEFAULTS[schedule.shift_type].start);
  const [endTime, setEndTime] = useState(formatTimeHHMM(schedule.end_time) || SHIFT_DEFAULTS[schedule.shift_type].end);
  const [isSaving, setIsSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'start' | 'end' | null>(null);
  const [showDeleteConfirmDialog, setShowDeleteConfirmDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const titleId = useId();
  const employeeName = schedule.employee?.name ?? '';
  const dayLabel = formatDayLabel(schedule.work_date);
  const editorTitle = (
    <>
      {isNew ? '근무 추가' : '근무 수정'}
      <span style={{ marginLeft: 8, fontSize: 'var(--text-label-size)', fontWeight: 500, color: 'var(--color-text-subtle)' }}>{dayLabel}</span>
    </>
  );

  // 오파·마파는 저장 시 시간이 고정값으로 덮어써지므로 수정할 수 없다.
  const isFixedTime = !isCustom && isFixedPartShift(shiftType);
  // 오픈·마감·오마의 기본 시간. 시간을 고쳐도 타입은 유지한다.
  const defaultTimes = !isCustom && !isPartShift(shiftType) ? SHIFT_DEFAULTS[shiftType] : null;
  const start = parseTimeInput(startTime);
  const end = parseTimeInput(endTime);
  const isTimeChanged = !!defaultTimes && (start !== defaultTimes.start || end !== defaultTimes.end);
  // 이미 저장돼 있던 값은 영업시간 밖이어도 그대로 저장할 수 있게 한다.
  const isOutOfHours = (time: string, saved: string) =>
    time !== formatTimeHHMM(saved) && (time < OPEN_TIME || time > CLOSE_TIME);
  const timeError = isFixedTime ? null
    : !start || !end ? '시간은 17:30 또는 1730처럼 입력해 주세요.'
      : isOutOfHours(start, schedule.start_time) || isOutOfHours(end, schedule.end_time)
        ? `영업시간(${OPEN_TIME}~${CLOSE_TIME}) 안에서 입력해 주세요.`
        : start >= end ? '종료 시간을 시작 시간보다 늦게 설정해 주세요.'
          : null;
  const canSave = !isSaving && !isDeleting && !(isCustom && !customLabel.trim()) && !timeError;

  const closeDeleteConfirm = () => {
    setShowDeleteConfirmDialog(false);
    setDeleteError(false);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteError(false);
    try {
      await deleteSchedule(schedule.id);
      onClose();
    } catch {
      setDeleteError(true);
    } finally {
      setIsDeleting(false);
    }
  };

  // ── 근무 타입 변경 ─────────────────────────────────────────────────────────
  const handleShiftSelect = (newShift: ShiftType) => {
    const defaults = getShiftTimes(newShift, shiftType, { start: startTime, end: endTime });
    setIsCustom(false);
    setShiftType(newShift);
    setStartTime(defaults.start);
    setEndTime(defaults.end);
  };

  // 직접입력 선택: 기본 텍스트는 직전 근무 타입의 라벨, 시간은 그대로 유지
  const handleSelectCustom = () => {
    if (isCustom) return;
    setIsCustom(true);
    setCustomLabel(SHIFT_LABELS[shiftType]);
  };

  // ── 저장 ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    setSaveError(false);
    try {
      const labeled = isCustom
        ? normalizeCustomLabel(customLabel, shiftType)
        : { shift_type: shiftType, custom_label: null };
      await upsertSchedule({
        id: schedule.id,
        employee_id: schedule.employee_id,
        work_date: schedule.work_date,
        shift_type: labeled.shift_type,
        custom_label: labeled.custom_label,
        start_time: start ?? startTime,
        end_time: end ?? endTime,
        break_start_time: schedule.break_start_time,
        break_end_time: schedule.break_end_time,
      });
      onClose();
    } catch {
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  };

  const isDesktop = useMediaQuery('(min-width: 768px)');

  const fields = (
    <>
      {/* 이름 입력 형태 (라벨 + 밑줄 형태) */}
      <div>
        <label style={labelStyle}>
          이름
        </label>
        <div
          style={{
            padding: '8px 0',
            fontSize: 'var(--text-page-title-size)',
            fontWeight: 700,
            color: 'var(--color-neutral-dark)',
            borderBottom: '1.5px solid var(--color-border)',
            letterSpacing: '-0.02em',
            lineHeight: 1.2,
          }}
        >
          {employeeName}
        </div>
      </div>

      {/* 근무 타입 (단일 선택: 세그먼트 컨트롤) */}
      <div>
        <label style={labelStyle}>
          근무 타입
        </label>
        <ShiftTypePicker value={shiftType} onChange={handleShiftSelect} disabled={isSaving} customActive={isCustom} onSelectCustom={handleSelectCustom} />
        {isCustom && (
          <input
            type="text"
            value={customLabel}
            maxLength={CUSTOM_LABEL_MAX_LENGTH}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="근무 타입 입력 (예: 월차)"
            aria-label="근무 타입 직접입력"
            disabled={isSaving}
            style={{ ...sheetUnderlineButtonStyle, marginTop: 12, fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)', width: '100%', boxSizing: 'border-box' }}
          />
        )}
      </div>

      {/* 근무 시간: 오파·마파는 고정, 그 외에는 수정 가능 */}
      {isFixedTime && (
        <div>
          <label style={labelStyle}>근무 시간</label>
          <div style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)', fontVariantNumeric: 'tabular-nums' }}>
            {startTime} ~ {endTime}
          </div>
        </div>
      )}
      {!isFixedTime && (
        <div>
          <label style={labelStyle}>근무 시간</label>
          {isDesktop ? (
            // PC에서는 휠 대신 직접 입력한다.
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
              {([
                ['시작 시간', startTime, setStartTime],
                ['종료 시간', endTime, setEndTime],
              ] as const).map(([label, value, setValue], index) => (
                <Fragment key={label}>
                  {index === 1 && <span style={{ color: 'var(--color-text-muted)', flexShrink: 0 }}>~</span>}
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={label}
                    value={value}
                    maxLength={5}
                    disabled={isSaving}
                    style={{ ...sheetUnderlineButtonStyle, flex: 1, minWidth: 0, cursor: 'text', fontVariantNumeric: 'tabular-nums' }}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setValue(e.target.value)}
                    onBlur={() => setValue(parseTimeInput(value) ?? value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSave();
                    }}
                  />
                </Fragment>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
              {/* 시작 시간 버튼 */}
              <div style={{ position: 'relative', flex: 1 }}>
                <button
                  type="button"
                  onClick={() => setPickerTarget('start')}
                  style={sheetUnderlineButtonStyle}
                >
                  <span style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)' }}>
                    {startTime}
                  </span>
                  <div
                    style={{
                      color: 'var(--color-text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
                      <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </button>
              </div>

              <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-body-size)', flexShrink: 0 }}>~</span>

              {/* 종료 시간 버튼 */}
              <div style={{ position: 'relative', flex: 1 }}>
                <button
                  type="button"
                  onClick={() => setPickerTarget('end')}
                  style={sheetUnderlineButtonStyle}
                >
                  <span style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)' }}>
                    {endTime}
                  </span>
                  <div
                    style={{
                      color: 'var(--color-text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
                      <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </button>
              </div>
            </div>
          )}
          {timeError && (
            <p role="alert" className="ui-caption" style={{ color: 'var(--color-danger)', margin: '8px 0 0' }}>
              {timeError}
            </p>
          )}
          {isTimeChanged && defaultTimes && (
            <button
              type="button"
              className="ui-button ui-button--quiet ui-button--sm"
              style={{ marginTop: 8 }}
              disabled={isSaving}
              onClick={() => {
                setStartTime(defaultTimes.start);
                setEndTime(defaultTimes.end);
              }}
            >
              기본 시간으로 되돌리기 ({defaultTimes.start}~{defaultTimes.end})
            </button>
          )}
        </div>
      )}

      {saveError && (
        <div role="alert" className="ui-alert ui-alert--danger">
          저장하지 못했습니다. 인터넷 연결을 확인하고 다시 저장해 주세요.
        </div>
      )}
    </>
  );

  return (
    <>
      {isDesktop ? (
        <Dialog onClose={onClose} titleId={titleId} maxWidth={480}>
          <div className="emp-modal">
            <div className="emp-modal__header">
              <h2 id={titleId} className="ui-overlay-title">{editorTitle}</h2>
              <button type="button" className="emp-modal__close" onClick={onClose} aria-label="닫기">✕</button>
            </div>
            <div className="emp-modal__body">{fields}</div>
            <div className="emp-modal__footer">
              {!isNew && (
                <button
                  type="button"
                  className="ui-button ui-button--secondary emp-modal__delete"
                  onClick={() => setShowDeleteConfirmDialog(true)}
                  disabled={isSaving || isDeleting}
                >
                  근무 삭제
                </button>
              )}
              <div className="emp-modal__footer-actions" style={{ marginLeft: 'auto' }}>
                <button
                  type="button"
                  className="ui-button ui-button--primary"
                  onClick={handleSave}
                  disabled={!canSave}
                >
                  {isSaving ? '저장 중...' : '저장'}
                </button>
              </div>
            </div>
          </div>
        </Dialog>
      ) : (
        <BottomSheet
          onClose={onClose}
          titleId={titleId}
          maxWidth={480}
          maxHeight="92vh"
          padding="10px 20px 36px"
          gap={20}
        >
          {/* 헤더: 제목 + (우상단 근무 삭제) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: 12,
              minHeight: 28,
            }}
          >
            <h2 id={titleId} style={{ fontSize: 'var(--text-section-title-size)', fontWeight: 700, color: 'var(--color-neutral-dark)', margin: 0, lineHeight: 1.3 }}>
              {editorTitle}
            </h2>
            {!isNew && (
              <button
                type="button"
                className="ui-touch"
                data-skip-autofocus
                onClick={() => setShowDeleteConfirmDialog(true)}
                disabled={isSaving || isDeleting}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px 0',
                  color: 'var(--color-danger)',
                  fontSize: 'var(--text-label-size)',
                  fontWeight: 600,
                  opacity: isSaving || isDeleting ? 0.4 : 1,
                  letterSpacing: '-0.02em',
                }}
              >
                근무 삭제
              </button>
            )}
          </div>

          {fields}

          {/* 저장 버튼 */}
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            style={{
              width: '100%',
              padding: '14px 0',
              fontSize: 'var(--text-body-size)',
              fontWeight: 700,
              border: 'none',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              cursor: canSave ? 'pointer' : 'not-allowed',
              opacity: canSave ? 1 : 0.6,
              marginTop: 6,
              transition: 'opacity 0.15s',
              letterSpacing: '-0.02em',
            }}
          >
            {isSaving ? '저장 중...' : '변경사항 저장'}
          </button>
        </BottomSheet>
      )}

      {/* 30분 단위 다이얼 휠 타임 피커 */}
      <TimeWheelPickerModal
        isOpen={pickerTarget !== null}
        value={pickerTarget === 'start' ? startTime : endTime}
        title={pickerTarget === 'start' ? '근무 시작 시간을 알려주세요' : '근무 종료 시간을 알려주세요'}
        minTime={OPEN_TIME}
        maxTime={CLOSE_TIME}
        zIndex={400}
        onClose={() => setPickerTarget(null)}
        onConfirm={(newTime) => {
          if (pickerTarget === 'start') {
            setStartTime(newTime);
          } else if (pickerTarget === 'end') {
            setEndTime(newTime);
          }
          setPickerTarget(null);
        }}
      />

      <ConfirmDialog
        open={showDeleteConfirmDialog}
        title="이 근무를 삭제하시겠습니까?"
        description={
          <>
            {employeeName}님의 {dayLabel} 근무가 삭제됩니다.
            {deleteError && (
              <div role="alert" className="ui-alert ui-alert--danger" style={{ marginTop: 12 }}>
                삭제하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.
              </div>
            )}
          </>
        }
        confirmLabel="삭제"
        danger
        pending={isDeleting}
        zIndex={600}
        onClose={closeDeleteConfirm}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

// ─── EmployeeRow 인터페이스 ──────────────────────────────────────────────────
interface EmployeeRowProps {
  schedule: WorkSchedule;
  isSelected: boolean;
  isSelectionMode?: boolean;
  onToggleSelect: (id: string) => void;
  /** 편집창을 열기 직전에 호출한다 (되돌리기 기록용) */
  onOpenEditor?: () => void;
  onLongPress?: (id: string) => void;
  onBreakClick?: (schedule: WorkSchedule) => void;
  /** 모바일 카드 리스트에서 마지막 아이템 여부 (하단 divider 제거) */
  isLast?: boolean;
  /** 렌더링 모드: HTML 명세(DOM nesting) 준수를 위해 카드형(div)과 테이블형(tr) 분리 */
  variant?: 'mobile' | 'desktop';
}

export default function EmployeeRow(props: EmployeeRowProps) {
  const { schedule } = props;

  return (
    <EmployeeRowContent
      key={`${schedule.id}-${schedule.shift_type}-${schedule.custom_label ?? ''}-${schedule.start_time}-${schedule.end_time}`}
      {...props}
    />
  );
}

function EmployeeRowContent({
  schedule,
  isSelected,
  isSelectionMode = false,
  onToggleSelect,
  onOpenEditor,
  onLongPress,
  isLast = false,
  variant,
}: EmployeeRowProps) {
  const shiftType = schedule.shift_type;
  const shiftDisplay = getShiftDisplay(shiftType, schedule.custom_label);
  const [startTime] = useState(schedule.start_time);
  const [endTime] = useState(schedule.end_time);
  const [showSheet, setShowSheet] = useState(false);

  const openEditor = () => {
    onOpenEditor?.();
    setShowSheet(true);
  };

  // ── 롱프레스 제스처 핸들링 ──────────────────────────────────────────────────
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const isLongPressRef = useRef(false);

  const startPress = (e: React.TouchEvent | React.MouseEvent) => {
    if (isSelectionMode) return;
    isLongPressRef.current = false;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    startPosRef.current = { x: clientX, y: clientY };

    timerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate(40); } catch {}
      }
      onLongPress?.(schedule.id);
    }, 450);
  };

  const cancelPress = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!startPosRef.current || !timerRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - startPosRef.current.x);
    const dy = Math.abs(touch.clientY - startPosRef.current.y);
    if (dx > 10 || dy > 10) {
      cancelPress();
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!startPosRef.current || !timerRef.current) return;
    const dx = Math.abs(e.clientX - startPosRef.current.x);
    const dy = Math.abs(e.clientY - startPosRef.current.y);
    if (dx > 10 || dy > 10) {
      cancelPress();
    }
  };

  const handleClick = () => {
    if (isLongPressRef.current) {
      isLongPressRef.current = false;
      return;
    }
    if (isSelectionMode) {
      onToggleSelect(schedule.id);
    } else {
      openEditor();
    }
  };

  const roles = schedule.employee?.available_roles ?? [];
  const sortedRoles = (['manager', 'cashier', 'pass'] as const).filter((r) => roles.includes(r));
  const hasBreakWarning = isBreakOutsideWorkHours({
    start_time: startTime,
    end_time: endTime,
    break_start_time: schedule.break_start_time,
    break_end_time: schedule.break_end_time,
  });

  return (
    <>
      {/* ── 모바일: 카드 행 (md 미만) ─────────────────────────────────── */}
      {(!variant || variant === 'mobile') && (
        <div
          className={variant === 'mobile' ? 'flex items-center' : 'flex md:hidden items-center'}
          onClick={handleClick}
          onTouchStart={startPress}
          onTouchEnd={cancelPress}
          onTouchCancel={cancelPress}
          onTouchMove={handleTouchMove}
          onMouseDown={startPress}
          onMouseUp={cancelPress}
          onMouseLeave={cancelPress}
          onMouseMove={handleMouseMove}
          onContextMenu={(e) => {
            if (isLongPressRef.current) {
              e.preventDefault();
            }
          }}
          style={{
            position: 'relative',
            padding: '12px 16px',
            gap: 12,
            background: isSelected ? 'var(--color-surface-subtle)' : 'var(--color-surface)',
            cursor: 'pointer',
            transition: 'background 0.15s ease',
            boxSizing: 'border-box',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
          }}
        >
          {/* 아바타 ↔ 체크박스 3D 뒤집힘 플립 컴포넌트 */}
          <FlipAvatarCheckbox
            name={schedule.employee?.name ?? ''}
            isSelected={isSelected}
            isSelectionMode={isSelectionMode}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(schedule.id);
            }}
          />

          {/* 이름 + 직무 뱃지 (+ 미성년자) */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', overflow: 'hidden' }}>
              <button
                type="button"
                className="ui-row-button"
                style={{
                  fontSize: 'var(--text-section-title-size)',
                  fontWeight: 700,
                  color: 'var(--color-neutral-dark)',
                  letterSpacing: '-0.02em',
                  whiteSpace: 'nowrap',
                }}
              >
                {schedule.employee?.name ?? '알 수 없음'}
              </button>

              <EmployeeBadges roles={sortedRoles} isMinor={schedule.employee?.is_minor} />
            </div>
            {hasBreakWarning && (
              <div style={{ marginTop: 4 }}>
                <BreakWarningBanner
                  warnings={[]}
                  message="휴게시간이 근무시간을 벗어났습니다."
                  compact
                />
              </div>
            )}
          </div>

          {/* 우측: 근무타입 칩 + 근무 시간 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {/* 근무타입 (뱃지 없이 글자 색상으로만 구분) */}
            <span
              style={{
                fontSize: 'var(--text-caption-size)',
                fontWeight: 700,
                color: shiftDisplay.color,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
              }}
            >
              {shiftDisplay.label}
            </span>

            {/* 근무 시간 (정갈한 tabular-nums 정렬) */}
            <span
              style={{
                fontSize: 'var(--text-caption-size)',
                fontWeight: 500,
                color: 'var(--color-text-subtle)',
                whiteSpace: 'nowrap',
                letterSpacing: '-0.02em',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatTimeHHMM(startTime)}~{formatTimeHHMM(endTime)}
            </span>
          </div>

          {/* 우측 화살표 (선택 모드 아닐 때만 노출) */}
          <span
            style={{
              color: 'var(--color-border-strong)',
              fontSize: 'var(--text-section-title-size)',
              flexShrink: 0,
              width: isSelectionMode ? 0 : 10,
              opacity: isSelectionMode ? 0 : 1,
              overflow: 'hidden',
              transition: 'background-color 150ms ease',
              marginLeft: isSelectionMode ? 0 : 2,
            }}
          >
            ›
          </span>

          {/* A안: 눈에 거슬리지 않는 극도로 은은한 초미세 헤어라인 (마지막 항목 제외) */}
          {!isLast && (
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 16,
                right: 16,
                height: 1,
                background: 'var(--color-surface-subtle)',
                pointerEvents: 'none',
              }}
            />
          )}
        </div>
      )}

      {/* ── 데스크톱: 테이블 행 (md 이상) ────────────────────────────── */}
      {(!variant || variant === 'desktop') && (
        <>
          <tr
            className={variant === 'desktop' ? 'cursor-pointer hover:bg-[var(--color-surface-subtle)]' : 'hidden md:table-row cursor-pointer hover:bg-[var(--color-surface-subtle)]'}
            onClick={openEditor}
            style={{
              background: isSelected ? 'var(--color-surface-subtle)' : 'transparent',
              transition: 'background 0.15s ease',
              cursor: 'pointer',
            }}
            title="클릭하여 근무 수정"
          >
            {/* 선택 체크박스 */}
            <td
              onClick={(e) => e.stopPropagation()}
              style={{ ...tdStyle, width: 28, padding: '4px 2px' }}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(schedule.id)}
                style={{ cursor: 'pointer', margin: 0 }}
                aria-label={`${schedule.employee?.name ?? ''} 선택`}
              />
            </td>

            {/* 직원 이름 */}
            <td
              style={{
                ...tdStyle,
                fontWeight: 600,
                color: 'var(--color-neutral-dark)',
                width: '22%',
              }}
            >
              <button type="button" className="ui-row-button">{schedule.employee?.name ?? '알 수 없음'}</button>
            </td>

            {/* 근무 타입 */}
            <td style={{ ...tdStyle, width: '24%' }}>
              <span
                style={{ display: 'inline-block', fontSize: 'var(--text-label-size)', fontWeight: 600, color: shiftDisplay.color }}
              >
                {shiftDisplay.label}
              </span>
            </td>

            {/* 근무 시간 */}
            <td style={{ ...tdStyle, width: '54%', borderRight: 'none' }}>
              <span style={{ fontSize: 'var(--text-label-size)', color: 'var(--color-text-subtle)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimeHHMM(startTime)}~{formatTimeHHMM(endTime)}
              </span>
            </td>
          </tr>
          {hasBreakWarning && (
            <tr className={variant === 'desktop' ? undefined : 'hidden md:table-row'}>
              <td colSpan={4} style={{ padding: '4px 8px 6px', border: 'none' }}>
                <BreakWarningBanner
                  warnings={[]}
                  message="휴게시간이 근무시간을 벗어났습니다."
                  compact
                />
              </td>
            </tr>
          )}
        </>
      )}

      {/* 근무 수정 바텀시트 / 모달 */}
      {showSheet && (
        <ShiftBottomSheet
          schedule={{ ...schedule, shift_type: shiftType, start_time: startTime, end_time: endTime }}
          onClose={() => setShowSheet(false)}
        />
      )}
    </>
  );
}

const tdStyle: React.CSSProperties = {
  padding: '6px 4px',
  fontSize: 'var(--text-label-size)',
  lineHeight: 1.35,
  textAlign: 'center',
  borderBottom: '1px solid var(--color-border)',
  borderRight: '1px solid var(--color-border)',
  verticalAlign: 'middle',
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
  fontSize: 'var(--text-caption-size)',
  fontWeight: 600,
  color: 'var(--color-text-muted)',
  marginBottom: 8,
  letterSpacing: '-0.02em',
};

const sheetUnderlineButtonStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 8px 8px 0',
  fontSize: 'var(--text-section-title-size)',
  fontWeight: 600,
  border: 'none',
  borderBottom: '1.5px solid var(--color-border)',
  borderRadius: 0,
  background: 'transparent',
  color: 'var(--color-neutral-dark)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
  boxSizing: 'border-box',
  letterSpacing: '-0.02em',
};

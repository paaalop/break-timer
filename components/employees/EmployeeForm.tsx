'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import type { Employee, DayOfWeek, ShiftType, CreateEmployeeInput } from '@/types';
import { DAY_LABELS, SHIFT_DEFAULTS, SHIFT_LABELS } from '@/lib/constants';
import ShiftTypePicker from '@/components/ui/ShiftTypePicker';
import Input from '@/components/ui/Input';
import BottomSheet from '@/components/ui/BottomSheet';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

// DAY_OPTIONS 순서 그대로 (월~일)
const DAY_TOGGLE_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

/** 저장할 값이 바뀌었는지 비교하기 위한 문자열 */
function toSignature(name: string, days: Iterable<DayOfWeek>, shift: ShiftType, isMinor: boolean) {
  return JSON.stringify([name.trim(), [...days].sort(), shift, isMinor]);
}

export interface EmployeeFormModalProps {
  mode: 'edit' | 'add';
  /** sheet: 모바일 바텀시트, panel: PC 목록 오른쪽의 상세 영역 */
  presentation: 'sheet' | 'panel';
  emp?: Employee;
  onClose: () => void;
  onSave: (data: CreateEmployeeInput) => Promise<void>;
  onDelete?: () => void | Promise<void>;
  /** 저장하지 않은 변경이 생기거나 없어질 때 알려 준다. */
  onDirtyChange?: (dirty: boolean) => void;
}

// ─── 직원 정보 모달 (수정 및 신규 등록 공용) ────────────────────────────────────
export default function EmployeeFormModal({
  mode,
  presentation,
  emp,
  onClose,
  onSave,
  onDelete,
  onDirtyChange,
}: EmployeeFormModalProps) {
  const isEdit = mode === 'edit';
  const isPanel = presentation === 'panel';
  const id = useId();
  const titleId = `${id}-title`;
  const nameId = `${id}-name`;
  const nameErrorId = `${id}-name-error`;
  const dayLabelId = `${id}-days`;
  const [name, setName] = useState(emp?.name ?? '');
  const [days, setDays] = useState<Set<DayOfWeek>>(new Set(emp ? emp.available_days : []));
  const [shiftType, setShiftType] = useState<ShiftType>(emp?.default_shift_types[0] ?? 'open');
  const [isMinor, setIsMinor] = useState<boolean>(emp?.is_minor ?? false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [dayError, setDayError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirmDialog, setShowDeleteConfirmDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isSaved, setIsSaved] = useState(false);

  // 상세 영역은 저장 후에도 열려 있으므로, 마지막으로 저장된 값과 비교해 변경 여부를 판단한다.
  const incoming = emp
    ? toSignature(emp.name, emp.available_days, emp.default_shift_types[0] ?? 'open', emp.is_minor ?? false)
    : null;
  const current = toSignature(name, days, shiftType, isMinor);
  const [baseline, setBaseline] = useState(incoming);
  if (incoming !== null && incoming !== baseline) {
    // 손대지 않은 상태에서 서버 값이 바뀌면 화면도 따라간다.
    if (emp && current === baseline) {
      setName(emp.name);
      setDays(new Set(emp.available_days));
      setShiftType(emp.default_shift_types[0] ?? 'open');
      setIsMinor(emp.is_minor ?? false);
    }
    setBaseline(incoming);
  }
  const isDirty = isEdit && current !== baseline;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // ── 폼 핸들러 ──────────────────────────────────────────────────────────────
  const toggleDay = (d: DayOfWeek) => {
    setDays((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      if (next.size > 0) setDayError(null);
      return next;
    });
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving || isDeleting) return;
    let hasError = false;
    setNameError(null);
    setDayError(null);
    setGeneralError(null);

    if (!name.trim()) {
      setNameError('이름을 입력해 주세요.');
      hasError = true;
    }
    if (days.size === 0) {
      setDayError('근무 요일을 1개 이상 선택해 주세요.');
      hasError = true;
    }
    if (hasError) return;

    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        // 직무는 화면에서 쓰지 않지만 저장되어 있던 값은 그대로 둔다.
        available_roles: emp?.available_roles ?? [],
        available_days: [...days] as DayOfWeek[],
        default_shift_types: [shiftType],
        is_minor: isMinor,
      });
      if (isPanel && isEdit) setIsSaved(true);
      else onClose();
    } catch (err: unknown) {
      console.error(err);
      setGeneralError(`${isEdit ? '저장' : '등록'}하지 못했습니다. 입력한 내용은 그대로 있으니, 연결을 확인한 뒤 다시 눌러 주세요.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    setGeneralError(null);
    try {
      await onDelete();
    } catch (err: unknown) {
      console.error(err);
      setGeneralError('삭제하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirmDialog(false);
    }
  };

  const labelStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    fontSize: isPanel ? 'var(--text-body-size)' : 'var(--text-caption-size)',
    fontWeight: 600,
    color: 'var(--color-text-muted)',
    marginBottom: 8,
    letterSpacing: '-0.02em',
  };

  const title = isEdit ? '직원 정보 수정' : '직원 추가';
  const times = SHIFT_DEFAULTS[shiftType];
  const saveLabel = isEdit
    ? (isSaving ? '저장 중...' : '저장')
    : (isSaving ? '등록 중...' : '등록');
  const errorAlert = generalError && (
    <div role="alert" className="ui-alert ui-alert--danger">{generalError}</div>
  );

  const fields = (
    <>
      {/* 이름 입력 */}
      <div>
        <label htmlFor={nameId} style={labelStyle}>이름</label>
        <Input
          id={nameId}
          className="emp-name-input"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? nameErrorId : undefined}
          variant="underline"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (e.target.value.trim()) setNameError(null);
          }}
          placeholder="이름 입력"
          style={{ padding: '8px', minHeight: 44, fontSize: 'var(--text-section-title-size)', fontWeight: 700 }}
          autoFocus={isPanel && !isEdit}
        />
        {nameError && (
          <p id={nameErrorId} className="ui-caption" style={{ color: 'var(--color-danger)', margin: '6px 0 0', fontWeight: 500 }}>
            {nameError}
          </p>
        )}
      </div>

      {/* 근무 요일 (다중 선택) */}
      <div>
        <span style={labelStyle}>
          <span id={dayLabelId}>근무 요일</span>
          <span style={{ fontWeight: 400 }}>여러 개 선택</span>
        </span>
        <div role="group" aria-labelledby={dayLabelId} className="emp-days">
          {DAY_TOGGLE_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              className="emp-days__button"
              onClick={() => toggleDay(d)}
              aria-pressed={days.has(d)}
            >
              {DAY_LABELS[d]}
            </button>
          ))}
        </div>
        {dayError && (
          <p role="alert" className="ui-caption" style={{ color: 'var(--color-danger)', margin: '6px 0 0', fontWeight: 500 }}>
            {dayError}
          </p>
        )}
      </div>

      {/* 근무 타입 */}
      <div>
        <span style={labelStyle}>근무 타입</span>
        <ShiftTypePicker value={shiftType} onChange={setShiftType} showFixedTime disabled={isSaving} />
      </div>

      {/* 미성년자 */}
      <div>
        <button
          type="button"
          onClick={() => setIsMinor((prev) => !prev)}
          className="emp-switch"
          aria-pressed={isMinor}
        >
          <span>미성년자</span>
          <span className="emp-switch__track" aria-hidden="true">
            <span className="emp-switch__thumb" />
          </span>
        </button>
        {isMinor && (
          <p className="ui-caption" style={{ color: 'var(--color-text-muted)', marginTop: 'var(--space-1)' }}>
            총 근무시간에서 7시간을 뺀 시간(최소 30분)이 휴게시간으로 자동 적용됩니다.
          </p>
        )}
      </div>
    </>
  );

  const confirmDialog = (
    <ConfirmDialog
      open={showDeleteConfirmDialog}
      title="직원을 삭제하시겠습니까?"
      description="기존에 배정된 스케줄 기록은 유지됩니다."
      confirmLabel="삭제"
      danger
      pending={isDeleting}
      zIndex={600}
      onClose={() => setShowDeleteConfirmDialog(false)}
      onConfirm={handleConfirmDelete}
    />
  );

  if (isPanel) {
    return (
      <>
        <form className="emp-detail" onSubmit={handleSave} noValidate aria-labelledby={titleId}>
          <div className="emp-detail__header">
            <div>
              <h2 id={titleId} className="emp-detail__title">{isEdit ? emp?.name : title}</h2>
              {isEdit && (
                <p className="ui-body" style={{ color: 'var(--color-text-muted)' }}>
                  주 {days.size}일 · {SHIFT_LABELS[shiftType]} {times.start}~{times.end}
                </p>
              )}
            </div>
            {isEdit && onDelete ? (
              <button
                type="button"
                className="ui-button ui-button--secondary ui-button--sm emp-modal__delete"
                onClick={() => setShowDeleteConfirmDialog(true)}
                disabled={isSaving || isDeleting}
              >
                삭제
              </button>
            ) : null}
          </div>

          {fields}

          {errorAlert}

          <div className="emp-detail__footer">
            <span role="status" className="ui-caption" style={{ color: 'var(--color-text-muted)' }}>
              {isDirty ? '저장하지 않은 변경이 있습니다.' : isSaved ? '저장했습니다.' : ''}
            </span>
            {!isEdit && (
              <button type="button" className="ui-button ui-button--secondary" onClick={onClose} disabled={isSaving}>
                취소
              </button>
            )}
            <button type="submit" className="ui-button ui-button--primary" disabled={isSaving || (isEdit && !isDirty)}>
              {saveLabel}
            </button>
          </div>
        </form>
        {confirmDialog}
      </>
    );
  }

  return (
    <>
      <BottomSheet onClose={onClose} maxWidth={480} maxHeight="92vh" padding="10px 20px 36px" titleId={titleId}>
        <form onSubmit={handleSave} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          {/* 헤더: 제목 + (수정 모드일 때만 우상단 삭제) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
            <h2 id={titleId} className="ui-section-title">{title}</h2>
            {isEdit && onDelete && (
              <button
                type="button"
                data-skip-autofocus
                className="ui-button ui-button--sm emp-modal__delete"
                onClick={() => setShowDeleteConfirmDialog(true)}
                disabled={isSaving || isDeleting}
                style={{ background: 'transparent', justifyContent: 'flex-end', paddingInline: 0 }}
              >
                삭제
              </button>
            )}
          </div>

          {fields}

          {errorAlert}

          <button type="submit" className="ui-button ui-button--primary" disabled={isSaving} style={{ width: '100%', minHeight: 48 }}>
            {saveLabel}
          </button>
        </form>
      </BottomSheet>
      {confirmDialog}
    </>
  );
}

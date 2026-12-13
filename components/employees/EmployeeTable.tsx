'use client';

import { useState, useMemo, useCallback } from 'react';
import type { Employee, DayOfWeek, ShiftType, CreateEmployeeInput, UpdateEmployeeInput } from '@/types';
import { DAY_LABELS, SHIFT_LABELS, SHIFT_TEXT_COLOR } from '@/lib/constants';
import Input from '@/components/ui/Input';
import Avatar from '@/components/ui/Avatar';
import EmployeeBadges from '@/components/ui/EmployeeBadges';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmployeeFormModal from '@/components/employees/EmployeeForm';
import { useMediaQuery } from '@/hooks/useMediaQuery';


// 월요일부터 일요일 순서
const WEEK_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

/** 월요일부터 일요일 순서의 '월·화·수' 문자열 */
function formatDays(days: DayOfWeek[]) {
  return WEEK_DAYS.filter((d) => days.includes(d)).map((d) => DAY_LABELS[d]).join('·') || '요일 없음';
}

interface EmployeeTableProps {
  employees: Employee[];
  selectedIds: string[];
  onToggleSelectAll: () => void;
  onToggleSelectOne: (id: string) => void;
  isAdding: boolean;
  onOpenAdd: () => void;
  onDeleteSelected: () => void;
  onDeleteSingle?: (id: string) => Promise<void>;
  onCancelAdd: () => void;
  onSaveNew: (data: CreateEmployeeInput) => Promise<void>;
  onUpdate: (id: string, data: UpdateEmployeeInput) => Promise<void>;
  isLoading?: boolean;
  loadFailed?: boolean;
}

// ─── 메인 컴포넌트 ──────────────────────────────────────────────────────────────
export default function EmployeeTable({
  employees,
  selectedIds,
  onToggleSelectAll,
  onToggleSelectOne,
  isAdding,
  onOpenAdd,
  onDeleteSelected,
  onDeleteSingle,
  onCancelAdd,
  onSaveNew,
  onUpdate,
  isLoading,
  loadFailed,
}: EmployeeTableProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [query, setQuery] = useState('');
  // 모바일은 열려 있는 시트의 직원, PC는 오른쪽에 보이는 직원
  const [openId, setOpenId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const emptyMessage = loadFailed ? '직원 목록을 불러오지 못했습니다.' : '등록된 직원이 없습니다.';

  // 이름 오름차순 (가나다순) 정렬
  const sortedEmployees = useMemo(() => {
    return [...employees].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }, [employees]);

  const isAllSelected = sortedEmployees.length > 0 && sortedEmployees.every((emp) => selectedIds.includes(emp.id));

  const filteredEmployees = sortedEmployees.filter((e) =>
    e.name.includes(query.trim())
  );

  const openEmp = employees.find((e) => e.id === openId) ?? null;
  // PC에서는 아무도 고르지 않았으면 첫 직원을 보여 준다.
  const panelEmp = openEmp ?? sortedEmployees[0] ?? null;
  const panelId = panelEmp?.id ?? null;

  const handleDirtyChange = useCallback((dirty: boolean) => {
    setIsDirty(dirty);
    // 고치는 중에는 목록 순서가 바뀌어도 같은 직원을 계속 보여 준다.
    if (dirty) setOpenId(panelId);
  }, [panelId]);

  const selectInPanel = (id: string) => {
    if (id === panelId) return;
    if (isDirty) setPendingId(id);
    else setOpenId(id);
  };

  // 삭제 (단건). 실패하면 폼을 열어 둔 채 던져 그 안에 오류가 보이게 한다.
  const handleDelete = async (id: string) => {
    if (onDeleteSingle) {
      await onDeleteSingle(id);
    }
    setOpenId(null);
    setIsDirty(false);
  };

  const selectedDeleteButton = selectedIds.length > 0 && (
    <button type="button" onClick={onDeleteSelected} className="ui-button ui-button--sm ui-button--danger">
      선택 삭제 ({selectedIds.length}명)
    </button>
  );

  return (
    <>
      {isLoading ? (
        <div className="ui-body" style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>
          불러오는 중...
        </div>
      ) : (
        <>
      {/* ── 2. 검색창 + 추가 버튼 (모바일 전용) ─── */}
      <div className="emp-search flex md:hidden items-center gap-2 mb-3 px-4 sm:px-0">
        <Input
          variant="borderless"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="이름으로 검색"
          aria-label="이름으로 검색"
          containerStyle={{ flex: 1 }}
          style={{
            padding: '10px 14px',
            minHeight: 44,
            fontSize: 'var(--text-section-title-size)',
            background: 'var(--color-muted-bg)',
          }}
        />
        <button
          type="button"
          onClick={onOpenAdd}
          disabled={isAdding}
          aria-label="직원 추가"
          className="ui-button ui-button--primary ui-touch"
          style={{ width: 44, height: 44, padding: 0, flexShrink: 0, fontSize: 22 }}
        >
          +
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          모바일 단일 블럭 리스트 뷰 (md 미만: 박스 내부에 총 직원 수 헤더 포함)
      ═══════════════════════════════════════════════════════════════════════ */}
      <div className="block md:hidden">
        <div
          style={{
            background: 'var(--color-surface)',
            borderRadius: 0,
            overflow: 'hidden',
          }}
        >
          {/* 박스 내부 상단: 총 직원 수 헤더 */}
          <div
            style={{
              padding: '14px 16px 4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-muted)', letterSpacing: '-0.02em' }}>
              {query.trim()
                ? `검색 결과 ${filteredEmployees.length}명 / 총 ${employees.length}명`
                : `총 ${employees.length}명`}
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={onDeleteSelected}
                className="ui-button ui-button--sm ui-button--danger"
              >
                선택 삭제 ({selectedIds.length}명)
              </button>
            )}
          </div>

          {filteredEmployees.length === 0 && !isAdding && (
            <p className="ui-label" style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              {query ? '검색 결과가 없어요' : emptyMessage}
            </p>
          )}
          {filteredEmployees.map((emp) => {
            const shiftType = emp.default_shift_types[0] as ShiftType | undefined;

            return (
              <button
                key={emp.id}
                onClick={() => setOpenId(emp.id)}
                style={{
                  display: 'flex',
                  width: '100%',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 16px',
                  background: 'var(--color-surface)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: 'none',
                  boxSizing: 'border-box',
                  transition: 'background-color 0.12s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface-subtle)')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-surface)')}
              >
                {/* 큼직한 아바타 서클: 오른쪽 텍스트들의 시각적 앵커 역할 */}
                <Avatar name={emp.name} size={52} />

                {/* 정보 영역: 아바타에 귀속된 단일 그룹으로 인지 */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {/* 1행: 이름 · 미성년자 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden' }}>
                    <span className="ui-section-title" style={{ whiteSpace: 'nowrap' }}>
                      {emp.name}
                    </span>
                    <EmployeeBadges roles={[]} isMinor={emp.is_minor} />
                  </div>

                  {/* 2행: 근무타입(컬러 텍스트) | 근무 가능 요일 */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 500,
                      color: 'var(--color-text-muted)',
                      letterSpacing: '-0.02em',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {shiftType && (
                      <>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontWeight: 600,
                            color: SHIFT_TEXT_COLOR[shiftType] ?? 'var(--color-text-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {SHIFT_LABELS[shiftType]}
                        </span>
                        <span aria-hidden="true" style={{ color: 'var(--color-border-strong)', fontSize: 'var(--text-data-micro-size)' }}>|</span>
                      </>
                    )}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {formatDays(emp.available_days)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
        </>
      )}

      {/* PC: 왼쪽 목록 + 오른쪽 상세 (md 이상) */}
      <div className="hidden md:grid emp-split">
        <div className="emp-list">
          <div className="emp-list__tools">
            <Input
              variant="borderless"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="이름으로 검색"
              aria-label="직원 검색"
              style={{ padding: '8px 12px', fontSize: 'var(--text-label-size)', background: 'var(--color-muted-bg)' }}
              containerStyle={{ width: '100%' }}
            />
            <span className="ui-label" style={{ color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
              총 {employees.length}명
            </span>
            {selectedDeleteButton}
          </div>

          <div className="emp-list__scroll">
            <table className="emp-grid" aria-label="직원 목록">
              <thead>
                <tr>
                  <th className="emp-grid__check">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={onToggleSelectAll}
                      style={{ cursor: 'pointer', margin: 0 }}
                      aria-label="전체 선택"
                    />
                  </th>
                  <th scope="col">이름</th>
                  <th scope="col" className="emp-grid__shift">타입</th>
                  <th scope="col" className="emp-grid__days">근무 요일</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp) => {
                  const shift = emp.default_shift_types[0] as ShiftType | undefined;
                  const isChecked = selectedIds.includes(emp.id);
                  const isActive = !isAdding && emp.id === panelId;
                  return (
                    <tr
                      key={emp.id}
                      className="emp-grid__row"
                      data-active={isActive}
                      data-selected={isChecked}
                      onClick={() => !isAdding && selectInPanel(emp.id)}
                    >
                      <td className="emp-grid__check" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => onToggleSelectOne(emp.id)}
                          style={{ cursor: 'pointer', margin: 0 }}
                          aria-label={`${emp.name} 선택`}
                        />
                      </td>
                      <td>
                        <span className="emp-grid__name">
                          {/* 행 전체가 클릭되고, 키보드로는 이름 버튼으로 들어온다. */}
                          <button type="button" className="ui-row-button" aria-current={isActive} disabled={isAdding}>
                            {emp.name}
                          </button>
                          <EmployeeBadges roles={[]} isMinor={emp.is_minor} />
                        </span>
                      </td>
                      <td className="emp-grid__shift" style={shift ? { color: SHIFT_TEXT_COLOR[shift] } : undefined}>
                        {shift ? SHIFT_LABELS[shift] : '-'}
                      </td>
                      <td className="emp-grid__days">
                        {/* 요일마다 자리를 고정해 위아래로 비교할 수 있게 하고, 안 되는 날은 흐리게 둔다. */}
                        <span className="emp-grid__week" role="img" aria-label={formatDays(emp.available_days)}>
                          {WEEK_DAYS.map((d) => (
                            <span key={d} data-on={emp.available_days.includes(d)} data-weekend={d === 0 || d === 6}>
                              {DAY_LABELS[d]}
                            </span>
                          ))}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={4} className="emp-grid__empty">{query.trim() ? '검색 결과가 없어요' : emptyMessage}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="emp-split__detail">
          {isDesktop && isAdding && (
            <EmployeeFormModal mode="add" presentation="panel" onClose={onCancelAdd} onSave={onSaveNew} />
          )}
          {/* 추가하는 동안에도 숨기기만 해서 고치던 내용이 남게 한다. */}
          {isDesktop && panelEmp && (
            <div hidden={isAdding}>
              <EmployeeFormModal
                key={panelEmp.id}
                mode="edit"
                presentation="panel"
                emp={panelEmp}
                onClose={() => setOpenId(null)}
                onSave={async (data) => {
                  setOpenId(panelEmp.id);
                  await onUpdate(panelEmp.id, data);
                }}
                onDelete={() => handleDelete(panelEmp.id)}
                onDirtyChange={handleDirtyChange}
              />
            </div>
          )}
        </div>
      </div>

      {/* 모바일: 수정/추가 바텀시트 */}
      {!isDesktop && openEmp && (
        <EmployeeFormModal
          key={openEmp.id}
          mode="edit"
          presentation="sheet"
          emp={openEmp}
          onClose={() => setOpenId(null)}
          onSave={(data) => onUpdate(openEmp.id, data)}
          onDelete={() => handleDelete(openEmp.id)}
        />
      )}
      {!isDesktop && isAdding && (
        <EmployeeFormModal mode="add" presentation="sheet" onClose={onCancelAdd} onSave={onSaveNew} />
      )}

      <ConfirmDialog
        open={pendingId !== null}
        title="저장하지 않고 넘어갈까요?"
        description={`${panelEmp?.name ?? ''}님의 변경한 내용이 사라집니다.`}
        confirmLabel="넘어가기"
        onClose={() => setPendingId(null)}
        onConfirm={() => {
          setIsDirty(false);
          setOpenId(pendingId);
          setPendingId(null);
        }}
      />
    </>
  );
}

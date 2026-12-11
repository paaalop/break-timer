'use client';

import type { ShiftType } from '@/types';
import { isPartShift, isFixedPartShift, PART_SHIFT_OPTIONS, SHIFT_OPTIONS, SHIFT_DEFAULTS } from '@/lib/constants';

interface ShiftTypePickerProps {
  value: ShiftType;
  onChange: (value: ShiftType) => void;
  compact?: boolean;
  disabled?: boolean;
  showFixedTime?: boolean;
  customActive?: boolean;
  onSelectCustom?: () => void;
}

export default function ShiftTypePicker({ value, onChange, compact = false, disabled = false, showFixedTime = false, customActive = false, onSelectCustom }: ShiftTypePickerProps) {
  const isPart = isPartShift(value) && !customActive;
  const renderOptions = (options: { value: ShiftType; label: string }[], secondary = false) => {
    const withCustom = !secondary && !!onSelectCustom;
    const columns = options.length + (withCustom ? 1 : 0);
    return (
    <div role="group" aria-label={secondary ? '파트 유형' : '근무 타입'} style={{
      display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      width: '100%', padding: 3, borderRadius: 'var(--radius-lg)', gap: 3, boxSizing: 'border-box',
      background: secondary ? 'var(--color-surface-subtle)' : 'var(--color-muted-bg)',
    }}>
      {options.map((option) => {
        const active = secondary ? value === option.value : customActive ? false : (option.value === 'part' ? isPart : value === option.value);
        return <button key={option.value} type="button" aria-pressed={active} disabled={disabled}
          onClick={() => onChange(!secondary && option.value === 'part' && isPart ? value : option.value)}
          style={{
            minWidth: 0, minHeight: compact ? undefined : 44, borderRadius: 'var(--radius-md)', padding: compact ? '6px 0' : secondary ? '8px 0' : '10px 0',
            fontSize: compact ? 'var(--text-data-micro-size)' : secondary ? 'var(--text-caption-size)' : 'var(--text-label-size)', fontWeight: active ? 700 : 500,
            background: active ? 'var(--color-surface)' : 'transparent',
            color: active ? 'var(--color-primary)' : 'var(--color-text-muted)',
            cursor: disabled ? 'default' : 'pointer', textAlign: 'center', whiteSpace: compact ? 'normal' : 'nowrap',
            letterSpacing: '-0.02em', transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out)', opacity: disabled ? 0.6 : 1,
            border: active ? '1px solid var(--color-border)' : '1px solid transparent',
          }}>{option.label}</button>;
      })}
      {withCustom && <button type="button" aria-pressed={customActive} disabled={disabled} onClick={onSelectCustom}
        style={{
          minWidth: 0, minHeight: compact ? undefined : 44, borderRadius: 'var(--radius-md)', padding: compact ? '6px 0' : '10px 0',
          fontSize: compact ? 'var(--text-data-micro-size)' : 'var(--text-label-size)', fontWeight: customActive ? 700 : 500,
          background: customActive ? 'var(--color-surface)' : 'transparent',
          color: customActive ? 'var(--color-primary)' : 'var(--color-text-muted)',
          cursor: disabled ? 'default' : 'pointer', textAlign: 'center', whiteSpace: 'nowrap',
          letterSpacing: '-0.02em', transition: 'background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out)', opacity: disabled ? 0.6 : 1,
          border: customActive ? '1px solid var(--color-border)' : '1px solid transparent',
        }}>직접입력</button>}
    </div>
    );
  };

  return <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 6 : 12 }}>
    {renderOptions(SHIFT_OPTIONS)}
    {isPart && <div>
      <div style={{ fontSize: compact ? 'var(--text-data-micro-size)' : 'var(--text-caption-size)', fontWeight: 600, color: 'var(--color-text-muted)', marginBottom: 6 }}>파트 유형</div>
      {renderOptions(PART_SHIFT_OPTIONS, true)}
    </div>}
    {showFixedTime && isFixedPartShift(value) && <div style={{ fontSize: compact ? 'var(--text-data-micro-size)' : 'var(--text-label-size)', color: 'var(--color-text-subtle)', fontVariantNumeric: 'tabular-nums' }}>
      근무 시간 {SHIFT_DEFAULTS[value].start} ~ {SHIFT_DEFAULTS[value].end}
    </div>}
  </div>;
}

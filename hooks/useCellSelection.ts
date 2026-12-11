'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export interface Cell {
  row: number;
  col: number;
}

export const cellKey = ({ row, col }: Cell) => `${row}-${col}`;

function range(from: Cell, to: Cell): Set<string> {
  const keys = new Set<string>();
  for (let row = Math.min(from.row, to.row); row <= Math.max(from.row, to.row); row++) {
    for (let col = Math.min(from.col, to.col); col <= Math.max(from.col, to.col); col++) {
      keys.add(cellKey({ row, col }));
    }
  }
  return keys;
}

/** 표의 여러 칸 선택: 드래그, Shift+클릭·방향키(범위), Ctrl/⌘+클릭(하나씩) */
export function useCellSelection() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const anchor = useRef<Cell | null>(null);
  const isDragging = useRef(false);

  const clear = useCallback(() => {
    anchor.current = null;
    setSelected((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  useEffect(() => {
    const stopDragging = () => { isDragging.current = false; };
    // 표 바깥을 누르면 선택을 해제한다. 확인창 안을 누르는 것은 제외한다.
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('[data-row], .ui-backdrop')) clear();
    };
    window.addEventListener('mouseup', stopDragging);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('mouseup', stopDragging);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [clear]);

  const press = useCallback((cell: Cell, { extend, toggle }: { extend: boolean; toggle: boolean }) => {
    if (toggle) {
      anchor.current = cell;
      setSelected((prev) => {
        const next = new Set(prev);
        if (!next.delete(cellKey(cell))) next.add(cellKey(cell));
        return next;
      });
      return;
    }
    if (!extend || !anchor.current) anchor.current = cell;
    isDragging.current = true;
    setSelected(range(anchor.current, cell));
  }, []);

  const dragTo = useCallback((cell: Cell) => {
    const start = anchor.current;
    if (!isDragging.current || !start) return;
    // React가 갱신을 미루면 선택이 마우스보다 한 프레임 늦게 따라오므로 바로 반영한다.
    flushSync(() => setSelected(range(start, cell)));
  }, []);

  const move = useCallback((from: Cell, to: Cell, extend: boolean) => {
    if (!extend) anchor.current = to;
    else if (!anchor.current) anchor.current = from;
    setSelected(range(anchor.current!, to));
  }, []);

  return { selected, press, dragTo, move, clear };
}

import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from './useMediaQuery';

afterEach(() => vi.unstubAllGlobals());

describe('useMediaQuery', () => {
  it('returns the real value from the very first render', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const values: boolean[] = [];
    renderHook(() => values.push(useMediaQuery('(min-width: 768px)')));
    expect(values[0]).toBe(true);
    expect(values).not.toContain(false);
  });
});

'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * CSS 미디어 쿼리 일치 여부. SSR과 하이드레이션 중에는 false다.
 * 클라이언트에서 새로 마운트될 때는 첫 렌더부터 실제 값을 돌려준다.
 * (팝업이 모바일 시트로 한 번 그려졌다가 바뀌면 방문 기록이 남아 상위 팝업까지 닫힌다.)
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    if (typeof window.matchMedia !== 'function') return () => undefined;
    const media = window.matchMedia(query);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);

  return useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  );
}

import { useCallback, useSyncExternalStore } from 'react';

export type Orientation = 'landscape' | 'portrait';

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?: (type: string, listener: (event: MediaQueryListEvent) => void) => void;
  removeEventListener?: (type: string, listener: (event: MediaQueryListEvent) => void) => void;
  addListener?: (listener: (event: MediaQueryListEvent) => void) => void;
  removeListener?: (listener: (event: MediaQueryListEvent) => void) => void;
}

export type MatchMediaLike = (query: string) => MediaQueryListLike;

const PORTRAIT_QUERY = '(orientation: portrait)';

export function resolveOrientation(isPortrait: boolean): Orientation {
  return isPortrait ? 'portrait' : 'landscape';
}

function getMatchMedia(matchMediaFn?: MatchMediaLike): MatchMediaLike | undefined {
  const mm = matchMediaFn ?? (typeof window !== 'undefined' ? window.matchMedia : undefined);
  return typeof mm === 'function' ? mm : undefined;
}

function detectOrientation(matchMediaFn?: MatchMediaLike): Orientation {
  try {
    const mm = getMatchMedia(matchMediaFn);
    if (mm) return resolveOrientation(mm(PORTRAIT_QUERY).matches);
  } catch {
    // Sin matchMedia (jsdom/tests): fallback por dimensiones del viewport.
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
    return resolveOrientation(window.innerHeight > window.innerWidth);
  }
  return 'landscape';
}

/**
 * Orientación del viewport vía `matchMedia('(orientation: portrait)')`.
 * Inyectable (`matchMediaFn`) para tests; sin `matchMedia` cae a las
 * dimensiones de `window` y, en última instancia, a `landscape`.
 * Usa `useSyncExternalStore`: sin efectos ni setState en cascada.
 */
export function useOrientation(matchMediaFn?: MatchMediaLike): Orientation {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      let mql: MediaQueryListLike | null = null;
      try {
        const mm = getMatchMedia(matchMediaFn);
        if (!mm) return () => undefined;
        mql = mm(PORTRAIT_QUERY);
      } catch {
        return () => undefined;
      }
      if (!mql) return () => undefined;
      const onChange = () => onStoreChange();
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        return () => mql?.removeEventListener?.('change', onChange);
      }
      if (typeof mql.addListener === 'function') {
        mql.addListener(onChange);
        return () => mql?.removeListener?.(onChange);
      }
      return () => undefined;
    },
    [matchMediaFn],
  );

  const getSnapshot = useCallback(() => detectOrientation(matchMediaFn), [matchMediaFn]);
  const getServerSnapshot = useCallback((): Orientation => 'landscape', []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

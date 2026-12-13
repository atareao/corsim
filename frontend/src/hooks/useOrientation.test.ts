import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveOrientation, useOrientation } from './useOrientation';

interface MockMql {
  matches: boolean;
  media: string;
  onchange: null;
  addEventListener: (t: string, cb: (e: MediaQueryListEvent) => void) => void;
  removeEventListener: (t: string, cb: (e: MediaQueryListEvent) => void) => void;
  addListener: (cb: (e: MediaQueryListEvent) => void) => void;
  removeListener: (cb: (e: MediaQueryListEvent) => void) => void;
  dispatchEvent: () => boolean;
  fire: (next: boolean) => void;
}

function mockMql(initialPortrait: boolean): MockMql {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const mql: MockMql = {
    matches: initialPortrait,
    media: '(orientation: portrait)',
    onchange: null,
    addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb),
    addListener: (cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
    removeListener: (cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb),
    dispatchEvent: () => true,
    fire(next: boolean) {
      mql.matches = next;
      listeners.forEach((cb) => cb({ matches: next } as MediaQueryListEvent));
    },
  };
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
  return mql;
}

describe('useOrientation (issue #17)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('resolveOrientation mapea matches portrait', () => {
    expect(resolveOrientation(true)).toBe('portrait');
    expect(resolveOrientation(false)).toBe('landscape');
  });

  it('devuelve landscape cuando matchMedia dice no-portrait y reacciona al cambio', () => {
    const mql = mockMql(false);
    const { result } = renderHook(() => useOrientation());
    expect(result.current).toBe('landscape');

    act(() => mql.fire(true));
    expect(result.current).toBe('portrait');
  });

  it('sin matchMedia cae a landscape sin lanzar', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useOrientation());
    expect(result.current).toBe('landscape');
  });
});

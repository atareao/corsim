import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Rhythm } from '../generated/Rhythm';
import { useRhythmEpisodes } from './useRhythmEpisodes';

describe('useRhythmEpisodes', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('crea episodio inicial cuando hay ritmo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result } = renderHook(() => useRhythmEpisodes('Sinusal' as Rhythm));

    expect(result.current.current?.rhythm).toBe('Sinusal');
    expect(result.current.episodes).toHaveLength(1);
    expect(result.current.episodes[0].end).toBeNull();
    expect(result.current.episodes[0].start).toBe(Date.now());
  });

  it('cambio de ritmo cierra el anterior y abre uno nuevo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const t0 = Date.now();
    const { result, rerender } = renderHook(
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes(rhythm),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
    const t1 = Date.now();
    rerender({ rhythm: 'Fv' as Rhythm });

    expect(result.current.episodes).toHaveLength(2);
    // más reciente primero
    expect(result.current.episodes[0].rhythm).toBe('Fv');
    expect(result.current.episodes[0].start).toBe(t1);
    expect(result.current.episodes[0].end).toBeNull();
    expect(result.current.episodes[1].rhythm).toBe('Sinusal');
    expect(result.current.episodes[1].start).toBe(t0);
    expect(result.current.episodes[1].end).toBe(t1);
    expect(result.current.current?.rhythm).toBe('Fv');
  });

  it('sin cambio de ritmo no duplica episodios', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result, rerender } = renderHook(
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes(rhythm),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    rerender({ rhythm: 'Sinusal' as Rhythm });
    rerender({ rhythm: 'Sinusal' as Rhythm });

    expect(result.current.episodes).toHaveLength(1);
  });

  it('sin ritmo inicial no crea episodios', () => {
    const { result } = renderHook(() => useRhythmEpisodes(null));
    expect(result.current.episodes).toEqual([]);
    expect(result.current.current).toBeNull();
  });
});

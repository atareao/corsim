import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Rhythm } from '../generated/Rhythm';
import { useRhythmEpisodes, type RhythmEpisodesResult } from './useRhythmEpisodes';

describe('useRhythmEpisodes', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('crea episodio inicial cuando hay ritmo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result } = renderHook(() => useRhythmEpisodes({ rhythm: 'Sinusal' as Rhythm }));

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
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes({ rhythm }),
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
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes({ rhythm }),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    rerender({ rhythm: 'Sinusal' as Rhythm });
    rerender({ rhythm: 'Sinusal' as Rhythm });

    expect(result.current.episodes).toHaveLength(1);
  });

  it('sin ritmo inicial no crea episodios', () => {
    const { result } = renderHook(() => useRhythmEpisodes({ rhythm: null }));
    expect(result.current.episodes).toEqual([]);
    expect(result.current.current).toBeNull();
  });

  it('rhythm === null pausa sin borrar historial', () => {
    vi.useFakeTimers();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result, rerender } = renderHook<RhythmEpisodesResult, { rhythm: Rhythm | null }>(
      (props) => useRhythmEpisodes({ rhythm: props.rhythm }),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    expect(result.current.episodes).toHaveLength(1);

    // Cambiar a null - debe pausar, no borrar
    rerender({ rhythm: null });
    expect(result.current.episodes).toHaveLength(1);
    expect(result.current.current).toBeNull();

    // Volver a tener ritmo - debe continuar desde donde estaba
    vi.setSystemTime(new Date('2026-01-01T00:02:00Z'));
    const t2 = Date.now();
    rerender({ rhythm: 'FV' as Rhythm });
    expect(result.current.episodes).toHaveLength(2);
    expect(result.current.episodes[0].rhythm).toBe('FV');
    expect(result.current.episodes[0].start).toBe(t2);
    expect(result.current.episodes[1].rhythm).toBe('Sinusal');

    vi.useRealTimers();
  });

  it('reset al cambiar sessionId limpia episodios', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result, rerender } = renderHook(
      ({ rhythm, sid }: { rhythm: Rhythm | null; sid: string }) =>
        useRhythmEpisodes({ rhythm, sessionId: sid }),
      { initialProps: { rhythm: 'Sinusal' as Rhythm, sid: 's1' } },
    );

    expect(result.current.episodes).toHaveLength(1);

    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
    rerender({ rhythm: 'FV' as Rhythm, sid: 's1' });
    expect(result.current.episodes).toHaveLength(2);

    // Cambiar sessionId - debe resetear
    rerender({ rhythm: 'FV' as Rhythm, sid: 's2' });
    expect(result.current.episodes).toHaveLength(1);
    expect(result.current.episodes[0].rhythm).toBe('FV');

    vi.useRealTimers();
  });

  it('reset() manual limpia episodios', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result, rerender } = renderHook(
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes({ rhythm }),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
    rerender({ rhythm: 'FV' as Rhythm });
    expect(result.current.episodes).toHaveLength(2);

    act(() => {
      result.current.reset();
    });
    expect(result.current.episodes).toEqual([]);
    expect(result.current.current).toBeNull();

    vi.useRealTimers();
  });

  it('orden de episodios: más reciente primero (explícito)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const { result, rerender } = renderHook(
      ({ rhythm }: { rhythm: Rhythm | null }) => useRhythmEpisodes({ rhythm }),
      { initialProps: { rhythm: 'Sinusal' as Rhythm } },
    );

    const times: number[] = [];
    times.push(Date.now()); // t0

    vi.setSystemTime(new Date('2026-01-01T00:01:00Z'));
    times.push(Date.now()); // t1
    rerender({ rhythm: 'FV' as Rhythm });

    vi.setSystemTime(new Date('2026-01-01T00:02:00Z'));
    times.push(Date.now()); // t2
    rerender({ rhythm: 'VT' as Rhythm });

    vi.setSystemTime(new Date('2026-01-01T00:03:00Z'));
    times.push(Date.now()); // t3
    rerender({ rhythm: 'Asistolia' as Rhythm });

    // Verificar orden: más reciente primero (índice 0 = Asistolia, índice 3 = Sinusal)
    expect(result.current.episodes).toHaveLength(4);
    expect(result.current.episodes[0].rhythm).toBe('Asistolia');
    expect(result.current.episodes[0].start).toBe(times[3]);
    expect(result.current.episodes[1].rhythm).toBe('VT');
    expect(result.current.episodes[1].start).toBe(times[2]);
    expect(result.current.episodes[2].rhythm).toBe('FV');
    expect(result.current.episodes[2].start).toBe(times[1]);
    expect(result.current.episodes[3].rhythm).toBe('Sinusal');
    expect(result.current.episodes[3].start).toBe(times[0]);

    vi.useRealTimers();
  });
});

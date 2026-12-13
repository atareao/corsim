import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { RescueSummary } from '../utils/summaryExport';
import { useRescueSummary } from './useRescueSummary';

const fixture: RescueSummary = {
  session_id: 'sess-1',
  patient_profile: 'Adulto',
  started_at: '2026-12-12T10:00:00Z',
  ended_at: null,
  events: [
    { at: '2026-12-12T10:00:00Z', kind: 'PowerOn', payload: {} },
    { at: '2026-12-12T10:01:00Z', kind: 'Adrenaline', payload: {} },
    { at: '2026-12-12T10:03:00Z', kind: 'Shock', payload: { julios: 200, modo: 'Manual' } },
  ],
};

describe('useRescueSummary', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('hace GET /api/sessions/{id}/summary y devuelve el resumen', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => fixture,
    }));

    const { result } = renderHook(() => useRescueSummary('sess-1', fetchFn));

    await waitFor(() => {
      expect(result.current.summary?.session_id).toBe('sess-1');
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/api/sessions/sess-1/summary', expect.objectContaining({ signal: expect.anything() }));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.summary?.events[2].payload).toEqual({ julios: 200, modo: 'Manual' });
  });

  it('reload vuelve a pedir el resumen', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => fixture,
    }));

    const { result } = renderHook(() => useRescueSummary('sess-1', fetchFn));
    await waitFor(() => {
      expect(result.current.summary).not.toBeNull();
    });

    result.current.reload();

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });
  });

  it('sin sessionId no hace fetch y devuelve estado vacío', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => fixture,
    }));

    const { result } = renderHook(() => useRescueSummary(null, fetchFn));

    expect(result.current.summary).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('al cambiar sessionId aborta la petición anterior (AbortController)', async () => {
    const signals: AbortSignal[] = [];
    const resolvers: Array<(v: { ok: boolean; status: number; json: () => Promise<unknown> }) => void> = [];
    const fetchFn = vi.fn((_input: string, init?: RequestInit) => {
      signals.push(init?.signal as AbortSignal);
      return new Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>((resolve) => {
        resolvers.push(resolve);
      });
    });

    const { rerender } = renderHook(
      ({ sid, fn }: { sid: string | null; fn: typeof fetchFn }) => useRescueSummary(sid, fn),
      { initialProps: { sid: 's1' as string | null, fn: fetchFn } },
    );

    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    rerender({ sid: 's2', fn: fetchFn });

    expect(signals[0]?.aborted).toBe(true);
    expect(signals).toHaveLength(2);

    // Resuelve las promesas pendientes para no dejar trabajo colgando.
    for (const resolve of resolvers) {
      resolve({ ok: true, status: 200, json: async () => fixture });
    }
  });

  it('un cambio de fetchFn se tiene en cuenta: reload usa el fetchFn más reciente', async () => {
    const fetchA = vi.fn(async () => ({ ok: true, status: 200, json: async () => fixture }));
    const fetchB = vi.fn(async () => ({ ok: true, status: 200, json: async () => fixture }));

    const { result, rerender } = renderHook(
      ({ fn }: { fn: typeof fetchA }) => useRescueSummary('sess-1', fn),
      { initialProps: { fn: fetchA } },
    );

    await waitFor(() => {
      expect(result.current.summary).not.toBeNull();
    });
    expect(fetchA).toHaveBeenCalledTimes(1);
    expect(fetchB).not.toHaveBeenCalled();

    rerender({ fn: fetchB });
    result.current.reload();

    await waitFor(() => {
      expect(fetchB).toHaveBeenCalledTimes(1);
    });
  });

  it('expone error si la respuesta no es ok', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: false,
      status: 404,
      json: async () => ({}),
    }));

    const { result } = renderHook(() => useRescueSummary('missing', fetchFn));

    await waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });
    expect(result.current.summary).toBeNull();
    expect(result.current.loading).toBe(false);
  });
});

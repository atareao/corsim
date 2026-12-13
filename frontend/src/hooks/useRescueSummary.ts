import { useCallback, useEffect, useRef, useState } from 'react';

import type { RescueSummary } from '../utils/summaryExport';

/** `fetch` mínimo para leer el resumen (inyectable en tests). */
export type SummaryFetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; status: number; json?: () => Promise<unknown> }>;

export interface RescueSummaryResult {
  summary: RescueSummary | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

interface LoadedState {
  sessionId: string;
  reloadCount: number;
  summary: RescueSummary | null;
  error: string | null;
}

/**
 * Carga el resumen de rescate (`GET /api/sessions/{id}/summary`) de una sesión.
 * `reload` fuerza una nueva petición; el error se expone como texto amigable.
 * `fetchFn` se lee desde una ref actualizada en cada render (patrón
 * `useLatest`): un cambio de identidad no refetchea por sí solo, pero el
 * siguiente fetch (`reload`/cambio de sesión) usa el `fetchFn` más reciente
 * sin depender de closures obsoletas. Cada petición lleva un
 * `AbortController` que se aborta al cambiar de sesión/reload-count.
 */
export function useRescueSummary(
  sessionId: string | null,
  fetchFn?: SummaryFetchLike,
): RescueSummaryResult {
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<LoadedState | null>(null);

  // Ref al último `fetchFn` (actualizada antes del efecto de fetch).
  const fetchRef = useRef<SummaryFetchLike | undefined>(fetchFn);
  useEffect(() => {
    fetchRef.current = fetchFn;
  }, [fetchFn]);

  const reload = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    let alive = true;
    const doFetch: SummaryFetchLike =
      fetchRef.current ?? ((input, init) => globalThis.fetch(input, init));

    void (async () => {
      try {
        const response = await doFetch(`/api/sessions/${encodeURIComponent(sessionId)}/summary`, { signal });
        if (!alive) return;
        if (!response.ok) {
          throw new Error(`No se pudo cargar el resumen (${response.status})`);
        }
        if (!response.json) {
          throw new Error('Respuesta de resumen sin cuerpo JSON');
        }
        const data = (await response.json()) as RescueSummary;
        if (!alive) return;
        setLoaded({ sessionId, reloadCount, summary: data, error: null });
      } catch (err) {
        if (!alive) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setLoaded({
          sessionId,
          reloadCount,
          summary: null,
          error: err instanceof Error ? err.message : 'No se pudo cargar el resumen',
        });
      }
    })();

    return () => {
      alive = false;
      controller.abort();
    };
  }, [sessionId, reloadCount]);

  const matchesCurrent = sessionId !== null && loaded?.sessionId === sessionId && loaded?.reloadCount === reloadCount;

  if (!sessionId) {
    return { summary: null, loading: false, error: null, reload };
  }

  if (!matchesCurrent) {
    // Mantiene el último resumen de ESTA sesión mientras recarga; si cambió de sesión, vacía.
    const sameSession = loaded?.sessionId === sessionId;
    return {
      summary: sameSession ? (loaded?.summary ?? null) : null,
      loading: true,
      error: sameSession ? (loaded?.error ?? null) : null,
      reload,
    };
  }

  return { summary: loaded.summary, loading: false, error: loaded.error, reload };
}

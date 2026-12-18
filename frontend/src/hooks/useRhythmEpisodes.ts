import { useCallback, useEffect, useRef, useState } from 'react';

import type { Rhythm } from '../generated/Rhythm';

/** Episodio de ritmo: intervalo en el que el ritmo se mantuvo constante. */
export interface RhythmEpisode {
  rhythm: Rhythm;
  /** Inicio del episodio (ms epoch). */
  start: number;
  /** Fin del episodio (ms epoch) o null si es el actual. */
  end: number | null;
}

export interface UseRhythmEpisodesOptions {
  /** Ritmo actual del estado SSE (null si no hay ritmo). */
  rhythm: Rhythm | null;
  /**
   * Clave de sesión. Cuando cambia, los episodios se resetean automáticamente
   * (mismo comportamiento que useVitalsBuffer al cambiar de sesión).
   */
  sessionId?: string | null;
}

export interface RhythmEpisodesResult {
  /** Episodios en orden cronológico inverso (más reciente primero). */
  episodes: RhythmEpisode[];
  /** Episodio actual (abierto) o null si no hay ritmo. */
  current: RhythmEpisode | null;
  /** Limpia los episodios y reinicia el estado. */
  reset: () => void;
}

/**
 * Registra episodios de ritmo a partir del ritmo SSE actual.
 * - Cada cambio de ritmo abre un episodio nuevo y cierra el anterior.
 * - Sin cambios no hay duplicados.
 * - Más reciente primero.
 * - Cuando rhythm === null: pausa (no crea/ciierra episodios, conserva historial).
 * - Reset automático al cambiar sessionId.
 */
export function useRhythmEpisodes({
  rhythm,
  sessionId,
}: UseRhythmEpisodesOptions): RhythmEpisodesResult {
  const [episodes, setEpisodes] = useState<RhythmEpisode[]>([]);
  const prevRhythmRef = useRef<Rhythm | null>(null);
  const initializedRef = useRef(false);
  const prevSessionIdRef = useRef<string | null>(null);

  const reset = useCallback(() => {
    setEpisodes([]);
    prevRhythmRef.current = null;
    initializedRef.current = false;
  }, []);

  // Reset automático cuando cambia la sesión (solo si había sesión previa).
  useEffect(() => {
    if (prevSessionIdRef.current !== null && prevSessionIdRef.current !== sessionId) {
      setEpisodes([]);
      prevRhythmRef.current = null;
      initializedRef.current = false;
      // Si hay ritmo actual, crear nuevo episodio para la nueva sesión
      if (rhythm !== null) {
        initializedRef.current = true;
        prevRhythmRef.current = rhythm;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEpisodes([{ rhythm, start: Date.now(), end: null }]);
      }
    }
    prevSessionIdRef.current = sessionId ?? null;
  }, [sessionId, rhythm]);

  useEffect(() => {
    if (rhythm === null) {
      // Sin ritmo: pausar, NO borrar historial
      prevRhythmRef.current = null;
      return;
    }

    // Primer ritmo observado: abrir episodio inicial
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevRhythmRef.current = rhythm;
      setEpisodes([{ rhythm, start: Date.now(), end: null }]);
      return;
    }

    // Sin cambio: no duplicar
    if (prevRhythmRef.current === rhythm) {
      return;
    }

    // Cambio de ritmo: cerrar anterior y abrir nuevo
    const now = Date.now();
    const nextRhythm = rhythm;
    setEpisodes((prev) => {
      if (prev.length === 0) {
        return [{ rhythm: nextRhythm, start: now, end: null }];
      }
      const [current, ...rest] = prev;
      const closed: RhythmEpisode = { ...current, end: now };
      const opened: RhythmEpisode = { rhythm: nextRhythm, start: now, end: null };
      return [opened, closed, ...rest];
    });
    prevRhythmRef.current = nextRhythm;
  }, [rhythm]);

  // current es null cuando rhythm === null (pausado), aunque haya historial
  const current = rhythm !== null && episodes.length > 0 ? episodes[0] : null;
  return { episodes, current, reset };
}

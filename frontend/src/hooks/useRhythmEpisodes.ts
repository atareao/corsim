import { useEffect, useRef, useState } from 'react';

import type { Rhythm } from '../generated/Rhythm';

/** Episodio de ritmo: intervalo en el que el ritmo se mantuvo constante. */
export interface RhythmEpisode {
  rhythm: Rhythm;
  /** Inicio del episodio (ms epoch). */
  start: number;
  /** Fin del episodio (ms epoch) o null si es el actual. */
  end: number | null;
}

export interface RhythmEpisodesResult {
  /** Episodios en orden cronológico inverso (más reciente primero). */
  episodes: RhythmEpisode[];
  /** Episodio actual (abierto) o null si no hay ritmo. */
  current: RhythmEpisode | null;
}

/**
 * Registra episodios de ritmo a partir del ritmo SSE actual.
 * - Cada cambio de ritmo abre un episodio nuevo y cierra el anterior.
 * - Sin cambios no hay duplicados.
 * - Más reciente primero.
 */
export function useRhythmEpisodes(rhythm: Rhythm | null): RhythmEpisodesResult {
  const [episodes, setEpisodes] = useState<RhythmEpisode[]>([]);
  const prevRhythmRef = useRef<Rhythm | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (rhythm === null) {
      // Sin ritmo: no crear episodios (estado inicial/vacío)
      prevRhythmRef.current = null;
      initializedRef.current = false;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEpisodes([]);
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

  const current = episodes.length > 0 ? episodes[0] : null;
  return { episodes, current };
}

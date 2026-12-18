import { useCallback, useEffect, useRef, useState } from 'react';

import type { RoomState } from '../generated/RoomState';

/** Muestra de constantes vitales en el buffer rodante. */
export type VitalsSample = {
  /** Marca de tiempo relativa al inicio de sesión (ms). */
  t: number;
  /** Frecuencia cardíaca (ppm) o null si no disponible. */
  hr: number | null;
  /** SpO2 (%) o null si no disponible. */
  spo2: number | null;
  /** Frecuencia respiratoria (rpm) o null si no disponible. */
  resp: number | null;
};

export interface UseVitalsBufferOptions {
  /** Estado SSE actual de la sala (null mientras no haya estado). */
  state: RoomState | null;
  /** Instante de inicio de sesión en ms (epoch). Usado para `t` relativo. */
  sessionStartMs: number;
  /**
   * Clave de sesión. Cuando cambia, el buffer se resetea automáticamente
   * (mismo comportamiento que useRoomStream al cambiar de sesión).
   */
  sessionId?: string | null;
}

export interface VitalsBufferResult {
  /** Muestras en orden cronológico (inmutable). */
  samples: VitalsSample[];
  /** Limpia el buffer y reinicia el throttle. */
  reset: () => void;
}

const MAX_SAMPLES = 3600;
const THROTTLE_MS = 1000;
const MAX_WINDOW_MS = 30 * 60 * 1000; // 30 minutos

function sampleFromState(state: RoomState, sessionStartMs: number): VitalsSample {
  return {
    t: Date.now() - sessionStartMs,
    hr: state.hrPpm ?? null,
    spo2: state.spo2Percent ?? null,
    resp: state.respRpm ?? null,
  };
}

function pushSample(prev: VitalsSample[], next: VitalsSample, sessionStartMs: number): VitalsSample[] {
  const merged = [...prev, next];
  const now = Date.now();
  const windowStart = now - sessionStartMs - MAX_WINDOW_MS;

  // Evicción por ventana temporal (30 min) y por capacidad (3600 muestras) — lo que ocurra primero
  let result = merged.filter((s) => s.t >= windowStart);
  if (result.length > MAX_SAMPLES) {
    result = result.slice(result.length - MAX_SAMPLES);
  }
  return result;
}

/**
 * Buffer rodante de constantes vitales muestreadas del estado SSE.
 * - Throttle: máx. 1 muestra/segundo (la primera entra inmediata).
 * - Capacidad: 3600 muestras (~1 h) Y ventana temporal 30 min; al desbordar descarta las más antiguas.
 * - Reset: al cambiar `sessionId` o al llamar `reset()`.
 *
 * Nota: Solo muestreo cuando los campos relevantes del state cambian
 * (no en cada render por referencia de objeto).
 */
export function useVitalsBuffer({
  state,
  sessionStartMs,
  sessionId,
}: UseVitalsBufferOptions): VitalsBufferResult {
  const [samples, setSamples] = useState<VitalsSample[]>([]);
  const lastSampleAtRef = useRef<number>(-Infinity);
  const prevSessionIdRef = useRef<string | null>(null);

  // Track previous state values for shallow comparison
  const prevStateRef = useRef<RoomState | null>(null);

  const reset = useCallback(() => {
    setSamples([]);
    lastSampleAtRef.current = -Infinity;
    prevStateRef.current = null;
  }, []);

  // Reset automático cuando cambia la sesión (solo si había sesión previa).
  useEffect(() => {
    if (prevSessionIdRef.current !== null && prevSessionIdRef.current !== sessionId) {
      setSamples([]);
      lastSampleAtRef.current = -Infinity;
    }
    prevSessionIdRef.current = sessionId ?? null;
  }, [sessionId]);

  // Muestreo con throttle ante cambios reales de estado SSE.
  useEffect(() => {
    if (!state) return;

    // Solo proceder si los valores relevantes realmente cambiaron
    if (
      prevStateRef.current &&
      prevStateRef.current.hrPpm === state.hrPpm &&
      prevStateRef.current.spo2Percent === state.spo2Percent &&
      prevStateRef.current.respRpm === state.respRpm
    ) {
      // No hay cambio real en los valores de muestreo
      return;
    }

    prevStateRef.current = { ...state }; // snapshot for next comparison

    const now = Date.now();
    if (now - lastSampleAtRef.current < THROTTLE_MS) {
      // Still in throttle window, but update prevState so next diff works
      return;
    }
    lastSampleAtRef.current = now;

    const next = sampleFromState(state, sessionStartMs);
    setSamples((prev) => pushSample(prev, next, sessionStartMs));
  }, [state, sessionStartMs]);

  return { samples, reset };
}

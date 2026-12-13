import { createContext, useContext, useSyncExternalStore } from 'react';

import type { ClientCommand } from '../generated/ClientCommand';
import type { RoomStreamState, WaveBuffer, WaveStore } from './useRoomStream';

/** Envía un comando de cliente a la sala (`POST /api/session/{id}/command`). */
export type SendCommand = (command: ClientCommand) => Promise<void>;

/** Estado "lento" de la sala (sin ondas). Las ondas van por WaveStore separado. */
export type RoomStateContextValue = RoomStreamState;

export const RoomStateContext = createContext<RoomStateContextValue | null>(null);

/** Store de ondas (estable). No provoca re-render del estado lento. */
export const WaveStoreContext = createContext<WaveStore | null>(null);

/** Contexto de comandos: estable (`useCallback`), no re-renderiza al cambiar el estado. */
export const SendCommandContext = createContext<SendCommand | null>(null);

const EMPTY_WAVES: WaveBuffer = { ecg: [], pleth: [], resp: [], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };

/**
 * Estado reactivo de la sala: `{ state, logs, connection, errorMessage }`.
 * NO incluye ondas (van por `useWaves()`/`useWaveStore()` para no re-renderizar
 * el chasis a la frecuencia de muestreo). Debe usarse dentro de `<RoomProvider>`.
 */
export function useRoomState(): RoomStateContextValue {
  const value = useContext(RoomStateContext);
  if (value === null) {
    throw new Error('useRoomState debe usarse dentro de <RoomProvider>');
  }
  return value;
}

/** Versión opcional: devuelve `null` si no hay `RoomProvider` (p. ej. tests del chasis). */
export function useOptionalRoomState(): RoomStateContextValue | null {
  return useContext(RoomStateContext);
}

/**
 * Store de ondas estable (API lista para Fase 6). Permite `getSnapshot()` /
 * `subscribe()` sin acoplar el canvas al estado lento.
 */
export function useWaveStore(): WaveStore {
  const value = useContext(WaveStoreContext);
  if (value === null) {
    throw new Error('useWaveStore debe usarse dentro de <RoomProvider>');
  }
  return value;
}

/**
 * Snapshot reactivo de ondas. SOLO el componente que lo llama se re-renderiza
 * con cada chunk; el estado lento (`useRoomState`) no se ve afectado.
 * (Consumo real en Fase 6; aquí queda la API y el aislamiento de renders.)
 */
export function useWaves(): WaveBuffer {
  const store = useWaveStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/** Lectura puntual sin suscripción (no re-renderiza). Útil para pruebas/imperativo. */
export function useOptionalWaveStore(): WaveStore | null {
  return useContext(WaveStoreContext);
}

/** Snapshot de ondas por defecto cuando no hay provider (tests aislados). */
export function getEmptyWaveBuffer(): WaveBuffer {
  return EMPTY_WAVES;
}

/** Función estable para despachar comandos a la sala. */
export function useSendCommand(): SendCommand {
  const value = useContext(SendCommandContext);
  if (value === null) {
    throw new Error('useSendCommand debe usarse dentro de <RoomProvider>');
  }
  return value;
}

/** Versión opcional: devuelve `null` si no hay `RoomProvider`. */
export function useOptionalSendCommand(): SendCommand | null {
  return useContext(SendCommandContext);
}

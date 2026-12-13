import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

import type { LogEntry } from '../generated/LogEntry';
import type { Role } from '../generated/Role';
import type { Alarm } from '../generated/Alarm';
import type { AlarmLimits } from '../generated/AlarmLimits';
import type { RoomState } from '../generated/RoomState';
import type { ServerEvent } from '../generated/ServerEvent';

export type ConnectionState = 'connecting' | 'open' | 'error';

/** Buffer de muestras de onda (ventana deslizante acotada, 3 señales alineadas). */
export interface WaveBuffer {
  ecg: number[];
  pleth: number[];
  resp: number[];
  startTick: number;
  sampleRateHz: number;
  /** Marcas de onda R por muestra (Sync cardioversión); alineado con `ecg`. */
  rWaveMarks: boolean[];
  /** Picos de pacing por muestra (marcapasos transcutáneo); alineado con `ecg`. */
  pacingSpikes: number[];
}

/**
 * Ventana máxima de muestras ECG en memoria (~12 s a 100 Hz).
 * Capamos para evitar crecimiento sin cota a 100 Hz.
 */
export const MAX_WAVE_SAMPLES = 1200;

/** Estado "lento" de la sala (sin ondas): cambia con state/log/connection/error. */
export interface RoomStreamState {
  state: RoomState | null;
  logs: LogEntry[];
  connection: ConnectionState;
  errorMessage: string | null;
  /** Alarmas activas del servidor (evento `alarms` o campo runtime en `state`). */
  alarms: Alarm[];
  /** Límites de alarma del servidor (evento `alarmLimits` o `state.alarmLimits`). */
  alarmLimits: AlarmLimits | null;
}

/**
 * Store externo de ondas (no pasa por React state): solo re-renderiza a los
 * consumidores que se suscriben (p. ej. el canvas de Fase 6), no al resto del
 * chasis. API lista para Fase 6; no se consume en esta fase.
 */
export interface WaveStore {
  /** Snapshot actual (referencia estable mientras no haya chunks nuevos). */
  getSnapshot: () => WaveBuffer;
  /** Suscripción estilo useSyncExternalStore. */
  subscribe: (listener: () => void) => () => void;
}

export interface EventSourceLike {
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void;
  close(): void;
  onopen: ((event: Event) => void) | null;
  onerror: ((event: Event) => void) | null;
}

export type EventSourceFactory = (url: string) => EventSourceLike;

type Action =
  | { type: 'reset' }
  | { type: 'connection'; connection: ConnectionState }
  | { type: 'state'; state: RoomState }
  | { type: 'log'; entry: LogEntry }
  | { type: 'serverError'; message: string }
  | { type: 'alarms'; alarms: Alarm[] }
  | { type: 'alarmLimits'; limits: AlarmLimits };

const initialState: RoomStreamState = {
  state: null,
  logs: [],
  connection: 'connecting',
  errorMessage: null,
  alarms: [],
  alarmLimits: null,
};

function reducer(current: RoomStreamState, action: Action): RoomStreamState {
  switch (action.type) {
    case 'reset':
      return initialState;
    case 'connection':
      if (current.connection === action.connection) {
        return current;
      }
      return {
        ...current,
        connection: action.connection,
        errorMessage: action.connection === 'open' ? null : current.errorMessage,
      };
    case 'state':
      return { ...current, state: action.state };
    case 'log':
      return { ...current, logs: [...current.logs, action.entry] };
    case 'serverError':
      return { ...current, errorMessage: action.message };
    case 'alarms':
      return { ...current, alarms: action.alarms };
    case 'alarmLimits':
      return { ...current, alarmLimits: action.limits };
    default:
      return current;
  }
}

function emptyWaveBuffer(): WaveBuffer {
  return { ecg: [], pleth: [], resp: [], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };
}

function appendWave(
  buffer: WaveBuffer,
  ecg: number[],
  pleth: number[],
  resp: number[],
  rWaveMarks: boolean[],
  pacingSpikes: number[],
  startTick: number,
  sampleRateHz: number,
): WaveBuffer {
  const marks = rWaveMarks.length === ecg.length ? rWaveMarks : ecg.map((_, i) => rWaveMarks[i] ?? false);
  const spikes = pacingSpikes.length === ecg.length ? pacingSpikes : ecg.map((_, i) => pacingSpikes[i] ?? 0);
  const mergedEcg = buffer.ecg.length === 0 ? ecg.slice() : buffer.ecg.concat(ecg);
  const overflow = mergedEcg.length - MAX_WAVE_SAMPLES;
  const cap = <T,>(values: T[]) => (overflow > 0 ? values.slice(overflow) : values);
  const mergedMarks = buffer.rWaveMarks.length === 0 ? marks.slice() : buffer.rWaveMarks.concat(marks);
  const mergedSpikes = buffer.pacingSpikes.length === 0 ? spikes.slice() : buffer.pacingSpikes.concat(spikes);
  return {
    ecg: cap(mergedEcg),
    pleth: cap(buffer.pleth.length === 0 ? pleth.slice() : buffer.pleth.concat(pleth)),
    resp: cap(buffer.resp.length === 0 ? resp.slice() : buffer.resp.concat(resp)),
    startTick,
    sampleRateHz,
    rWaveMarks: cap(mergedMarks),
    pacingSpikes: cap(mergedSpikes),
  };
}

function defaultFactory(url: string): EventSourceLike {
  const Ctor = (globalThis as unknown as { EventSource?: new (u: string) => EventSourceLike })
    .EventSource;
  if (Ctor) {
    try {
      return new Ctor(url);
    } catch {
      // Constructor presente pero inutilizable (p. ej. jsdom): stub inerte.
    }
  }
  // Entornos sin EventSource (jsdom): stub inerte (se queda en connecting).
  return {
    addEventListener() {},
    close() {},
    onopen: null,
    onerror: null,
  };
}

function parseServerEvent(data: string): ServerEvent | null {
  try {
    return JSON.parse(data) as ServerEvent;
  } catch {
    return null;
  }
}

export interface RoomStreamResult extends RoomStreamState {
  /**
   * Store de ondas (estable, no reactivo): suscríbete con `useWaves()` /
   * `useSyncExternalStore` para re-renderizar SOLO el consumidor de ondas.
   * No se consume en Fase 5 (Fase 6 dibujará el canvas).
   */
  waveStore: WaveStore;
  /** Snapshot actual de ondas (lectura puntual, no reactiva). */
  getWaves: () => WaveBuffer;
}

/**
 * Suscribe al stream SSE de una sala y reduce `state`/`log`/`error`
 * a estado React. Las ondas se acumulan en un store externo acotado
 * (`MAX_WAVE_SAMPLES`) para no forzar re-render global a ~100 Hz.
 * Cierra el EventSource en cleanup y resetea el estado al cambiar de sala.
 *
 * @param createEventSource Fábrica inyectable (tests); por defecto usa el
 *   `EventSource` global. Se lee desde ref para no reconectar por identidad.
 */
export function useRoomStream(
  sessionId: string,
  role: Role,
  createEventSource: EventSourceFactory = defaultFactory,
): RoomStreamResult {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Factory estable via ref (evita teardown/reconexión por identidad inline).
  // Se sincroniza en efecto (nunca durante el render).
  const factoryRef = useRef(createEventSource);
  useEffect(() => {
    factoryRef.current = createEventSource;
  }, [createEventSource]);

  // Store de ondas externo (sin React state) + notificación a suscriptores.
  const waveBufferRef = useRef<WaveBuffer>(emptyWaveBuffer());
  const waveListenersRef = useRef(new Set<() => void>());
  const notifyWaves = useCallback(() => {
    for (const listener of waveListenersRef.current) {
      listener();
    }
  }, []);

  const getWaves = useCallback(() => waveBufferRef.current, []);
  const subscribeWaves = useCallback((listener: () => void) => {
    waveListenersRef.current.add(listener);
    return () => {
      waveListenersRef.current.delete(listener);
    };
  }, []);

  // waveStore estable (identidad constante) para no re-renderizar consumidores.
  const waveStore = useMemo<WaveStore>(
    () => ({ getSnapshot: getWaves, subscribe: subscribeWaves }),
    [getWaves, subscribeWaves],
  );

  useEffect(() => {
    // Reset al (re)conectar por cambio de sesión/rol: evita estado/logs/ondas stale.
    dispatch({ type: 'reset' });
    waveBufferRef.current = emptyWaveBuffer();
    notifyWaves();

    const url = `/api/session/${encodeURIComponent(sessionId)}/stream?role=${encodeURIComponent(role)}`;
    const es = factoryRef.current(url);

    es.onopen = () => {
      dispatch({ type: 'connection', connection: 'open' });
    };
    es.onerror = (event) => {
      // Un evento SSE nombrado `error` (MessageEvent con data) lo procesa
      // el listener `error`; `onerror` solo refleja fallos de transporte.
      const data = (event as MessageEvent<string>).data;
      if (typeof data === 'string' && data.length > 0) {
        return;
      }
      dispatch({ type: 'connection', connection: 'error' });
    };

    es.addEventListener('state', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'state') {
        dispatch({ type: 'state', state: parsed.state });
        // alarmLimits viaja en el RoomState (join y actualizaciones).
        dispatch({ type: 'alarmLimits', limits: parsed.state.alarmLimits });
      }
    });

    es.addEventListener('alarms', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'alarms') {
        dispatch({ type: 'alarms', alarms: parsed.alarms });
      }
    });

    es.addEventListener('alarmLimits', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'alarmLimits') {
        dispatch({ type: 'alarmLimits', limits: parsed.limits });
      }
    });

    es.addEventListener('wave', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'waveChunk') {
        waveBufferRef.current = appendWave(
          waveBufferRef.current,
          parsed.ecg,
          parsed.pleth ?? [],
          parsed.resp ?? [],
          parsed.rWaveMarks ?? [],
          parsed.pacingSpikes ?? [],
          Number(parsed.startTick),
          parsed.sampleRateHz,
        );
        notifyWaves();
      }
    });

    es.addEventListener('log', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'logAppended') {
        dispatch({ type: 'log', entry: parsed.entry });
      }
    });

    es.addEventListener('error', (event) => {
      const parsed = parseServerEvent(event.data);
      if (parsed && parsed.type === 'error') {
        dispatch({ type: 'serverError', message: parsed.message });
      }
    });

    return () => {
      es.close();
    };
  }, [sessionId, role, notifyWaves]);

  return {
    state: state.state,
    logs: state.logs,
    connection: state.connection,
    errorMessage: state.errorMessage,
    alarms: state.alarms,
    alarmLimits: state.alarmLimits,
    waveStore,
    getWaves,
  };
}

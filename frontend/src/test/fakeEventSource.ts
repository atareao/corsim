import type { Alarm } from '../generated/Alarm';
import type { AlarmLimits } from '../generated/AlarmLimits';
import type { RoomState } from '../generated/RoomState';
import type { EventSourceFactory, EventSourceLike } from '../hooks/useRoomStream';

type Listener = (event: MessageEvent<string>) => void;

/** Límites de alarma por defecto para los fakes (los tests pueden sobrescribir). */
export const DEFAULT_ALARM_LIMITS: AlarmLimits = { hr: [120, 50], spo2: [100, 90], resp: [30, 8] };

/**
 * Estado de sala completo con los campos de terapia/alarmas de la Fase 7.
 * Los tests antiguos que emiten `state` parciales siguen funcionando (el fake
 * serializa JSON); este factoría tipa los nuevos.
 */
export function makeFakeRoomState(overrides: Partial<RoomState> = {}): RoomState {
  return {
    rhythm: 'Sinusal',
    accessory: 'Elect',
    patientProfile: 'Adult',
    energy: { joules: 200 },
    chargeState: 'Idle',
    timeTicks: 0n,
    hrPpm: 80,
    spo2Percent: 98,
    respRpm: 16,
    therapyMode: 'manual',
    deaState: null,
    manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    pacerState: null,
    alarmLimits: DEFAULT_ALARM_LIMITS,
    frozen: false,
    ...overrides,
  };
}

/**
 * Fake mínimo de `EventSource` para tests (jsdom no lo implementa).
 * Registra instancias, permite emitir eventos con nombre llevando un
 * payload JSON (como hace el backend SSE) y simular open/error de transporte.
 */
export class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = [];

  readonly url: string;
  closed = false;
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  private readonly listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  close(): void {
    this.closed = true;
  }

  /** Emite un evento SSE con nombre; `payload` se serializa como `data:`. */
  emit(type: string, payload: unknown): void {
    const data = JSON.stringify(payload, (_k, v) => (typeof v === 'bigint' ? Number(v) : v));
    const event = new MessageEvent(type, { data });
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }

  /** Emite un `state` SSE con el `RoomState` completo (campos Fase 7). */
  emitState(state: RoomState): void {
    this.emit('state', { type: 'state', state });
  }

  /** Emite límites de alarma del servidor (evento dedicado `alarmLimits`). */
  emitAlarmLimits(limits: AlarmLimits): void {
    this.emit('alarmLimits', { type: 'alarmLimits', limits });
  }

  /** Emite alarmas activas del servidor (evento dedicado `alarms`). */
  emitAlarms(alarms: Alarm[]): void {
    this.emit('alarms', { type: 'alarms', alarms });
  }

  /** Emite un chunk de onda con marcas R / spikes de pacing opcionales. */
  emitWaveChunk(chunk: {
    ecg: number[];
    startTick?: number;
    sampleRateHz?: number;
    rWaveMarks?: boolean[];
    pacingSpikes?: number[];
  }): void {
    this.emit('wave', {
      type: 'waveChunk',
      ecg: chunk.ecg,
      startTick: chunk.startTick ?? 0,
      sampleRateHz: chunk.sampleRateHz ?? 100,
      ...(chunk.rWaveMarks ? { rWaveMarks: chunk.rWaveMarks } : {}),
      ...(chunk.pacingSpikes ? { pacingSpikes: chunk.pacingSpikes } : {}),
    });
  }

  emitOpen(): void {
    this.onopen?.(new Event('open'));
  }

  emitTransportError(): void {
    this.onerror?.(new Event('error'));
  }
}

export const fakeEventSourceFactory: EventSourceFactory = (url) =>
  new FakeEventSource(url);

export function resetFakeEventSources(): void {
  FakeEventSource.instances = [];
}

export function lastFakeEventSource(): FakeEventSource {
  const source = FakeEventSource.instances[FakeEventSource.instances.length - 1];
  if (!source) {
    throw new Error('Se esperaba al menos una instancia de FakeEventSource');
  }
  return source;
}

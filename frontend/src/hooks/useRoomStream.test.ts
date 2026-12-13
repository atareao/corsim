import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  FakeEventSource,
  fakeEventSourceFactory,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { MAX_WAVE_SAMPLES, useRoomStream } from './useRoomStream';

describe('useRoomStream (8.1/8.2/8.3/8.7)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
  });

  it('abre EventSource a /api/session/{id}/stream?role=monitor y lo cierra en cleanup', () => {
    const { unmount } = renderHook(() =>
      useRoomStream('abc123', 'monitor', fakeEventSourceFactory),
    );

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].url).toBe(
      '/api/session/abc123/stream?role=monitor',
    );
    expect(FakeEventSource.instances[0].closed).toBe(false);

    unmount();

    expect(FakeEventSource.instances[0].closed).toBe(true);
  });

  it('un evento state actualiza el estado de la sala (energía/accesorio/chargeState/ritmo)', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));

    const es = FakeEventSource.instances[0];
    act(() => {
      es.emit('state', {
        type: 'state',
        state: {
          rhythm: 'Sinusal',
          accessory: 'Elect',
          energy: { joules: 200 },
          chargeState: 'Idle',
          timeTicks: 0,
          hrPpm: 80,
        },
      });
    });

    await waitFor(() => {
      expect(result.current.state).not.toBeNull();
    });
    expect(result.current.state?.energy.joules).toBe(200);
    expect(result.current.state?.accessory).toBe('Elect');
    expect(result.current.state?.chargeState).toBe('Idle');
    expect(result.current.state?.rhythm).toBe('Sinusal');
  });

  it('eventos wave acumulan muestras en el buffer', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    act(() => {
      es.emit('wave', {
        type: 'waveChunk',
        ecg: [0.1, 0.2, 0.3],
        startTick: 10,
        sampleRateHz: 100,
      });
      es.emit('wave', {
        type: 'waveChunk',
        ecg: [0.4],
        startTick: 13,
        sampleRateHz: 100,
      });
    });

    await waitFor(() => {
      expect(result.current.getWaves().ecg).toEqual([0.1, 0.2, 0.3, 0.4]);
    });
    expect(result.current.getWaves().sampleRateHz).toBe(100);
  });

  it('fallo del stream expone conexión degradada y open la marca conectada', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    expect(result.current.connection).toBe('connecting');

    act(() => {
      es.emitOpen();
    });
    await waitFor(() => {
      expect(result.current.connection).toBe('open');
    });

    act(() => {
      es.emitTransportError();
    });
    await waitFor(() => {
      expect(result.current.connection).toBe('error');
    });
  });
  it('el evento SSE nombrado log (logAppended) se reduce a logs[]', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    act(() => {
      es.emit('log', {
        type: 'logAppended',
        entry: { id: 7, kind: 'Adrenaline', at: '2026-12-12T10:00:00Z', payload: { mg: 1 } },
      });
    });

    await waitFor(() => {
      expect(result.current.logs).toHaveLength(1);
    });
    expect(result.current.logs[0].kind).toBe('Adrenaline');
  });

  it('el evento SSE nombrado error se reduce a errorMessage', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    act(() => {
      es.emit('error', { type: 'error', message: 'Ritmo no soportado' });
    });

    await waitFor(() => {
      expect(result.current.errorMessage).toBe('Ritmo no soportado');
    });
  });

  it('el buffer de ondas está acotado a MAX_WAVE_SAMPLES (descarta las muestras más antiguas)', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];
    const total = MAX_WAVE_SAMPLES + 5;

    act(() => {
      es.emit('wave', {
        type: 'waveChunk',
        ecg: Array.from({ length: total }, (_, i) => i),
        startTick: 0,
        sampleRateHz: 100,
      });
    });

    await waitFor(() => {
      expect(result.current.getWaves().ecg).toHaveLength(MAX_WAVE_SAMPLES);
    });
    const waves = result.current.getWaves();
    expect(waves.ecg[0]).toBe(5);
    expect(waves.ecg[MAX_WAVE_SAMPLES - 1]).toBe(total - 1);
  });

  it('una factory inline nueva no provoca teardown ni reconexión', () => {
    const { rerender } = renderHook(
      ({ factory }: { factory: typeof fakeEventSourceFactory }) =>
        useRoomStream('s1', 'monitor', factory),
      { initialProps: { factory: fakeEventSourceFactory } },
    );

    expect(FakeEventSource.instances).toHaveLength(1);

    rerender({ factory: (url: string) => fakeEventSourceFactory(url) });

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].closed).toBe(false);
  });


  it('recibe alarmLimits al join y alarmas (incluida limpieza con lista vacía)', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    act(() => {
      es.emit('alarmLimits', { type: 'alarmLimits', limits: { hr: [120, 50], spo2: [100, 90], resp: [30, 8] } });
      es.emit('alarms', { type: 'alarms', alarms: [{ hr: { high: true, value: 150 } }] });
    });

    await waitFor(() => {
      expect(result.current.alarmLimits?.hr).toEqual([120, 50]);
      expect(result.current.alarms).toHaveLength(1);
    });

    // limpieza: servidor emite lista vacía
    act(() => {
      es.emit('alarms', { type: 'alarms', alarms: [] });
    });
    await waitFor(() => {
      expect(result.current.alarms).toEqual([]);
    });
  });

  it('retiene rWaveMarks y pacingSpikes alineados con las muestras ECG', async () => {
    const { result } = renderHook(() => useRoomStream('s1', 'monitor', fakeEventSourceFactory));
    const es = FakeEventSource.instances[0];

    act(() => {
      es.emit('wave', {
        type: 'waveChunk',
        ecg: [0.1, 0.2, 0.3, 0.4],
        startTick: 10,
        sampleRateHz: 100,
        rWaveMarks: [false, true, false, false],
        pacingSpikes: [0, 0, 5, 0],
      });
    });

    await waitFor(() => {
      expect(result.current.getWaves().ecg).toHaveLength(4);
    });
    const waves = result.current.getWaves();
    expect(waves.rWaveMarks).toEqual([false, true, false, false]);
    expect(waves.pacingSpikes).toEqual([0, 0, 5, 0]);
  });
  it('al cambiar de sesión se resetea estado, logs y ondas', async () => {
    const { result, rerender } = renderHook(
      ({ sessionId }: { sessionId: string }) => useRoomStream(sessionId, 'monitor', fakeEventSourceFactory),
      { initialProps: { sessionId: 's1' } },
    );
    const first = FakeEventSource.instances[0];

    act(() => {
      first.emit('state', {
        type: 'state',
        state: {
          rhythm: 'Sinusal',
          accessory: 'Elect',
          energy: { joules: 200 },
          chargeState: 'Idle',
          timeTicks: 0,
          hrPpm: 80,
        },
      });
      first.emit('log', {
        type: 'logAppended',
        entry: { id: 1, kind: 'Shock', at: '2026-12-12T10:00:00Z' },
      });
      first.emit('wave', { type: 'waveChunk', ecg: [0.1, 0.2], startTick: 0, sampleRateHz: 100 });
    });
    await waitFor(() => {
      expect(result.current.state).not.toBeNull();
      expect(result.current.logs).toHaveLength(1);
      expect(result.current.getWaves().ecg).toEqual([0.1, 0.2]);
    });

    rerender({ sessionId: 's2' });

    expect(FakeEventSource.instances).toHaveLength(2);
    expect(first.closed).toBe(true);
    expect(lastCreatedUrl()).toBe('/api/session/s2/stream?role=monitor');
    await waitFor(() => {
      expect(result.current.state).toBeNull();
    });
    expect(result.current.logs).toEqual([]);
    expect(result.current.getWaves().ecg).toEqual([]);
  });

});

function lastCreatedUrl(): string {
  return FakeEventSource.instances[FakeEventSource.instances.length - 1].url;
}

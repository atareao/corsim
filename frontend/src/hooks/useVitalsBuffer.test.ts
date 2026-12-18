import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Accessory } from '../generated/Accessory';
import type { AlarmLimits } from '../generated/AlarmLimits';
import type { ChargeState } from '../generated/ChargeState';
import type { Energy } from '../generated/Energy';
import type { PatientProfile } from '../generated/PatientProfile';
import type { Rhythm } from '../generated/Rhythm';
import type { RoomState } from '../generated/RoomState';
import type { TherapyMode } from '../generated/TherapyMode';

import { useVitalsBuffer } from './useVitalsBuffer';

const baseRoomState: RoomState = {
  rhythm: 'Sinusal' as Rhythm,
  accessory: 'Electrodos' as Accessory,
  patientProfile: 'Adulto' as PatientProfile,
  energy: { joules: 200 } as Energy,
  chargeState: 'Idle' as ChargeState,
  timeTicks: 0n,
  hrPpm: 80,
  therapyMode: 'Monitor' as TherapyMode,
  deaState: null,
  manualState: null,
  pacerState: null,
  alarmLimits: { hr: [120, 50], spo2: [100, 90], resp: [30, 8] } as AlarmLimits,
  frozen: false,
  spo2Percent: 98,
  respRpm: 16,
};

const fixtureState = baseRoomState;

describe('useVitalsBuffer', () => {
  afterEach(() => {
    cleanup();
  });

  it('crea buffer vacío por defecto', () => {
    const { result } = renderHook(() => useVitalsBuffer({ state: null, sessionStartMs: 0 }));

    expect(result.current.samples).toEqual([]);
    expect(typeof result.current.reset).toBe('function');
  });

  it('agrega una muestra inicial al montar con estado válido', () => {
    const { result } = renderHook(() =>
      useVitalsBuffer({ state: fixtureState, sessionStartMs: 1000 }),
    );

    expect(result.current.samples).toHaveLength(1);
    const first = result.current.samples[0];
    expect(first).toMatchObject({
      hr: 80,
      spo2: 98,
      resp: 16,
    });
    expect(typeof first.t).toBe('number');
  });

  it('no agrega más de una muestra por segundo (throttle)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const base = Date.now();
    const { result, rerender } = renderHook(
      ({ hr }: { hr: number }) =>
        useVitalsBuffer({
          state: { ...fixtureState, hrPpm: hr },
          sessionStartMs: base,
        }),
      { initialProps: { hr: 80 } },
    );

    // muestra inicial
    expect(result.current.samples).toHaveLength(1);

    // cambios rápidos dentro del mismo segundo: no deben crear muestras extra
    vi.setSystemTime(new Date('2026-01-01T00:00:00.200Z'));
    rerender({ hr: 81 });
    vi.setSystemTime(new Date('2026-01-01T00:00:00.500Z'));
    rerender({ hr: 82 });

    expect(result.current.samples.length).toBeLessThanOrEqual(2);

    // tras pasar 1s, sí debe muestrear
    vi.setSystemTime(new Date('2026-01-01T00:00:01.100Z'));
    rerender({ hr: 90 });
    expect(result.current.samples.length).toBeGreaterThanOrEqual(2);
    const last = result.current.samples[result.current.samples.length - 1];
    expect(last.hr).toBe(90);

    vi.useRealTimers();
  });

  it('mantiene capacidad máxima de 3600 muestras', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const base = Date.now();
    const { result, rerender } = renderHook(
      ({ hr }: { hr: number }) =>
        useVitalsBuffer({
          state: { ...fixtureState, hrPpm: hr },
          sessionStartMs: base,
        }),
      { initialProps: { hr: 0 } },
    );

    // Generar 3605 muestras avanzando 1s cada vez
    for (let i = 1; i <= 3605; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: i });
    }

    expect(result.current.samples).toHaveLength(3600);
    vi.useRealTimers();
  });

  it('descarta las muestras más antiguas al superar capacidad', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const base = Date.now();
    const { result, rerender } = renderHook(
      ({ hr }: { hr: number }) =>
        useVitalsBuffer({
          state: { ...fixtureState, hrPpm: hr },
          sessionStartMs: base,
        }),
      { initialProps: { hr: 0 } },
    );

    for (let i = 1; i <= 3605; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: i });
    }

    expect(result.current.samples).toHaveLength(3600);
    // la más antigua conservada debe corresponder a hr=6 (se descartaron 0..5)
    expect(result.current.samples[0].hr).toBe(6);
    expect(result.current.samples[result.current.samples.length - 1].hr).toBe(3605);
    vi.useRealTimers();
  });

  it('reset() limpia el buffer', () => {
    const { result } = renderHook(() =>
      useVitalsBuffer({ state: fixtureState, sessionStartMs: 0 }),
    );

    expect(result.current.samples.length).toBeGreaterThanOrEqual(1);
    act(() => {
      result.current.reset();
    });
    expect(result.current.samples).toEqual([]);
  });

  it('cambio de sessionId resetea el buffer automáticamente', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const base = Date.now();
    const { result, rerender } = renderHook(
      ({ hr, sid }: { hr: number; sid: string }) =>
        useVitalsBuffer({
          state: { ...fixtureState, hrPpm: hr },
          sessionStartMs: base,
          sessionId: sid,
        }),
      { initialProps: { hr: 80, sid: 's1' } },
    );

    // Agregar muestras con sesión 1 - cada segundo un nuevo valor de hr
    for (let i = 1; i <= 5; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: 80 + i, sid: 's1' });
    }

    // 1 inicial + 5 cambios = 6 muestras (una por cambio real de hr)
    expect(result.current.samples).toHaveLength(6);

    // Cambiar sesión - buffer debe resetearse (la muestra de la nueva sesión se toma)
    rerender({ hr: 90, sid: 's2' });
    // Tras reset + primer estado de la nueva sesión, queda 1 muestra (la nueva)
    expect(result.current.samples).toHaveLength(1);
    expect(result.current.samples[0].hr).toBe(90);

    // Primera muestra con nuevo sessionId entra inmediata (throttle permite first tras reset)
    vi.setSystemTime(new Date(base + 11000));
    rerender({ hr: 95, sid: 's2' });
    expect(result.current.samples).toHaveLength(2);

    vi.useRealTimers();
  });
});

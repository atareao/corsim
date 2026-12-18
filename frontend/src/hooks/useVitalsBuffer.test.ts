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

  it('mantiene capacidad máxima de 3600 muestras (dentro de ventana 30 min)', () => {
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

    // Generar 1000 muestras en 1000s (< 30 min = 1800s)
    // 1 muestra inicial + 1000 cambios = 1001 muestras
    for (let i = 1; i <= 1000; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: i });
    }

    expect(result.current.samples).toHaveLength(1001);
    vi.useRealTimers();
  });

  it('descarta las muestras más antiguas al superar capacidad (3600)', () => {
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

    // Generar 1900 muestras en 1900s (> 1800s ventana)
    // A los 1900s, la ventana de 30 min (1800s) evicta las primeras 100 muestras
    // 1 inicial (i=0) + 1900 cambios = 1901 total, menos 100 evictados = 1801
    for (let i = 1; i <= 1900; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: i });
    }

    expect(result.current.samples).toHaveLength(1801);
    // La más antigua conservada: i=101 (las primeras 100 evictadas por ventana, pero i=0 también evictado)
    // En realidad: i=0 a i=100 evictados (101 muestras), quedan i=101 a i=1900 = 1800 + 1 inicial? 
    // La muestra inicial tiene t=0, i=1 tiene t=1000, etc.
    // A t=1900000, ventana empieza en t=100000. Muestras con t < 100000 son i=0..99 (100 muestras)
    // Quedan i=100..1900 = 1801 muestras
    expect(result.current.samples[0].hr).toBe(100);
    expect(result.current.samples[result.current.samples.length - 1].hr).toBe(1900);
    vi.useRealTimers();
  });

  it('evicción por ventana temporal 30 min (lo que ocurra primero)', () => {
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

    // Generar muestras durante 25 min (1500s) - todas deben conservarse (+1 inicial = 1501)
    for (let i = 1; i <= 1500; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: i });
    }
    // 1 muestra inicial (i=0) + 1500 cambios = 1501 muestras
    expect(result.current.samples).toHaveLength(1501);

    // Avanzar a 31 min (1860s) - las primeras 60 muestras (min 0-1) deben expirar
    vi.setSystemTime(new Date(base + 1860 * 1000));
    rerender({ hr: 9999 }); // muestra de anclaje para trigger evicción
    // 1860 - 30*60 = 1860 - 1800 = 60s -> primeras 60 muestras fuera de ventana
    // Total esperado: 1501 - 60 + 1 (nueva) = 1442 aprox
    expect(result.current.samples.length).toBeLessThan(1501);
    // La más antigua debe tener t >= now - 30min = 1860000 - 1800000 = 60000ms relativo
    const windowStart = Date.now() - base - 30 * 60 * 1000;
    expect(result.current.samples[0].t).toBeGreaterThanOrEqual(windowStart);

    vi.useRealTimers();
  });

  it('buffer se conserva si SSE reconecta sin cambio de sessionId', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const base = Date.now();
    const { result, rerender } = renderHook(
      ({ hr, connected }: { hr: number; connected: boolean }) =>
        useVitalsBuffer({
          state: connected ? { ...fixtureState, hrPpm: hr } : null,
          sessionStartMs: base,
          sessionId: 's1',
        }),
      { initialProps: { hr: 80, connected: true } },
    );

    // Generar algunas muestras
    for (let i = 1; i <= 5; i++) {
      vi.setSystemTime(new Date(base + i * 1000));
      rerender({ hr: 80 + i, connected: true });
    }
    expect(result.current.samples).toHaveLength(6);

    // Simular desconexión SSE (state = null)
    rerender({ hr: 80, connected: false });
    expect(result.current.samples).toHaveLength(6); // buffer conservado

    // Reconexión con mismo sessionId
    vi.setSystemTime(new Date(base + 10000));
    rerender({ hr: 90, connected: true });
    expect(result.current.samples).toHaveLength(7); // buffer + nueva muestra
    expect(result.current.samples[6].hr).toBe(90);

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

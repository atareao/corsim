import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useAlarms } from './useAlarms';
import type { Alarm } from '../generated/Alarm';
import type { AlarmLimits } from '../generated/AlarmLimits';

describe('useAlarms (bloque 4.2)', () => {
  afterEach(() => cleanup());

  const defaultLimits: AlarmLimits = { hr: [120, 50], spo2: [100, 90], resp: [30, 8] };

  it('devuelve estado vacío cuando no hay alarmas', () => {
    const { result } = renderHook(() => useAlarms([], defaultLimits));

    expect(result.current.alarmsByChannel).toEqual({ hr: null, spo2: null, resp: null });
    expect(result.current.hasCritical).toBe(false);
    expect(result.current.bannerMessage).toBeNull();
    expect(result.current.bannerSeverity).toBe('neutral');
    expect(result.current.limits).toEqual(defaultLimits);
  });

  it('devuelve estado vacío cuando alarms es undefined', () => {
    const { result } = renderHook(() => useAlarms(undefined, defaultLimits));

    expect(result.current.alarmsByChannel).toEqual({ hr: null, spo2: null, resp: null });
    expect(result.current.hasCritical).toBe(false);
    expect(result.current.bannerMessage).toBeNull();
  });

  it('detecta alarma crítica HR alta y genera banner rojo', () => {
    const alarms: Alarm[] = [{ hr: { high: true, value: 150 } }];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.hasCritical).toBe(true);
    expect(result.current.bannerSeverity).toBe('critical');
    expect(result.current.bannerMessage).toContain('FC');
    expect(result.current.bannerMessage).toContain('150');
    expect(result.current.alarmsByChannel.hr).toHaveLength(1);
  });

  it('detecta alarma crítica HR baja', () => {
    const alarms: Alarm[] = [{ hr: { high: false, value: 30 } }];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.hasCritical).toBe(true);
    expect(result.current.bannerSeverity).toBe('critical');
  });

  it('detecta alarma crítica SpO2 baja', () => {
    const alarms: Alarm[] = [{ spo2: { high: false, value: 85 } }];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.hasCritical).toBe(true);
    expect(result.current.bannerMessage).toContain('SpO2');
  });

  it('detecta alarma crítica Resp alta', () => {
    const alarms: Alarm[] = [{ resp: { high: true, value: 40 } }];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.hasCritical).toBe(true);
    expect(result.current.bannerMessage).toContain('FR');
  });

  it('usa límites del servidor (no hardcoded)', () => {
    const customLimits: AlarmLimits = { hr: [100, 60], spo2: [98, 92], resp: [25, 10] };
    const { result } = renderHook(() => useAlarms([], customLimits));

    expect(result.current.limits).toEqual(customLimits);
    expect(result.current.limits?.hr).toEqual([100, 60]);
  });

  it('agrupa alarmas por canal', () => {
    const alarms: Alarm[] = [
      { hr: { high: true, value: 130 } },
      { spo2: { high: false, value: 88 } },
      { resp: { high: true, value: 35 } },
    ];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.alarmsByChannel.hr).toHaveLength(1);
    expect(result.current.alarmsByChannel.spo2).toHaveLength(1);
    expect(result.current.alarmsByChannel.resp).toHaveLength(1);
  });

  it('múltiples alarmas críticas se concatenan en banner', () => {
    const alarms: Alarm[] = [
      { hr: { high: true, value: 150 } },
      { spo2: { high: false, value: 85 } },
    ];
    const { result } = renderHook(() => useAlarms(alarms, defaultLimits));

    expect(result.current.bannerMessage).toContain('FC');
    expect(result.current.bannerMessage).toContain('SpO2');
    expect(result.current.bannerMessage).toContain('|');
  });
});

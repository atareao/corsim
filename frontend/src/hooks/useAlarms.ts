import { useMemo } from 'react';

import type { Alarm } from '../generated/Alarm';
import type { AlarmLimits } from '../generated/AlarmLimits';

/** Alarmas agrupadas por canal. */
export interface AlarmsByChannel {
  hr: Alarm[] | null;
  spo2: Alarm[] | null;
  resp: Alarm[] | null;
}

/** Resultado del hook useAlarms. */
export interface UseAlarmsResult {
  /** Alarmas agrupadas por canal. */
  alarmsByChannel: AlarmsByChannel;
  /** Indica si hay alguna alarma fuera de los límites del servidor. */
  hasCritical: boolean;
  /** Mensaje para el banner central (crítico tiene prioridad). */
  bannerMessage: string | null;
  /** Severidad del banner: 'critical' | 'warning' | 'neutral'. */
  bannerSeverity: 'critical' | 'warning' | 'neutral';
  /** Límites de alarma recibidos del servidor (nunca hardcoded). */
  limits: AlarmLimits | null;
}

/**
 * Criticidad derivada de los límites DEL SERVIDOR.
 * Si no hay límites aún, `high === true` (fuera del límite alto según el
 * servidor) se trata como crítica; el lado bajo sin límites es warning.
 */
function isCritical(alarm: Alarm, limits: AlarmLimits | null): boolean {
  if ('hr' in alarm) {
    return limits ? alarm.hr.value > limits.hr[0] || alarm.hr.value < limits.hr[1] : alarm.hr.high;
  }
  if ('spo2' in alarm) {
    return limits ? alarm.spo2.value > limits.spo2[0] || alarm.spo2.value < limits.spo2[1] : alarm.spo2.high;
  }
  return limits ? alarm.resp.value > limits.resp[0] || alarm.resp.value < limits.resp[1] : alarm.resp.high;
}

function describe(alarm: Alarm): string {
  if ('hr' in alarm) return `FC ${alarm.hr.high ? 'alta' : 'baja'} (${alarm.hr.value} ppm)`;
  if ('spo2' in alarm) return `SpO2 ${alarm.spo2.high ? 'alta' : 'baja'} (${alarm.spo2.value}%)`;
  return `FR ${alarm.resp.high ? 'alta' : 'baja'} (${alarm.resp.value} rpm)`;
}

/**
 * Hook para consumir alarmas y límites desde el servidor.
 * No computa alarmas localmente ni usa límites hardcoded: la criticidad se
 * deriva de `AlarmLimits` recibido del servidor.
 */
export function useAlarms(alarms: Alarm[] | undefined, alarmLimits: AlarmLimits | null): UseAlarmsResult {
  const alarmsByChannel = useMemo<AlarmsByChannel>(() => {
    const hr: Alarm[] = [];
    const spo2: Alarm[] = [];
    const resp: Alarm[] = [];
    if (alarms) {
      for (const alarm of alarms) {
        if ('hr' in alarm) hr.push(alarm);
        else if ('spo2' in alarm) spo2.push(alarm);
        else resp.push(alarm);
      }
    }
    return {
      hr: hr.length > 0 ? hr : null,
      spo2: spo2.length > 0 ? spo2 : null,
      resp: resp.length > 0 ? resp : null,
    };
  }, [alarms]);

  const hasCritical = useMemo(
    () => (alarms ?? []).some((alarm) => isCritical(alarm, alarmLimits)),
    [alarms, alarmLimits],
  );

  const bannerMessage = useMemo(() => {
    if (!alarms || alarms.length === 0) return null;
    const critical = alarms.filter((alarm) => isCritical(alarm, alarmLimits));
    const chosen = critical.length > 0 ? critical : alarms;
    return chosen.map(describe).join(' | ');
  }, [alarms, alarmLimits]);

  const bannerSeverity = useMemo((): 'critical' | 'warning' | 'neutral' => {
    if (!alarms || alarms.length === 0) return 'neutral';
    return (alarms ?? []).some((alarm) => isCritical(alarm, alarmLimits)) ? 'critical' : 'warning';
  }, [alarms, alarmLimits]);

  return {
    alarmsByChannel,
    hasCritical,
    bannerMessage,
    bannerSeverity,
    limits: alarmLimits,
  };
}

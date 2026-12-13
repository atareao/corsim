import { colors, typography } from '../../theme/tokens';

export type VitalChannel = 'hr' | 'spo2' | 'resp';

export interface VitalNumberProps {
  /** Canal vital: 'hr' (FC), 'spo2' (SpO2), 'resp' (FR). */
  channel: VitalChannel;
  /** Valor numérico; null/undefined/0 (para SpO2) muestra '--'. */
  value: number | null | undefined;
  /** Ganancia mostrada junto a la etiqueta (p. ej. '1 mV', 'x2'). */
  gain?: string;
  /** Fuente de señal mostrada (p. ej. 'Elect', 'Parche', 'Palas'). */
  signalSource?: string;
}

/** Límites de alarma por canal (incluyendo límites altos/bajos). */
const ALARM_LIMITS: Record<VitalChannel, { low: number; high: number }> = {
  hr: { low: 50, high: 120 },
  spo2: { low: 90, high: 100 },
  resp: { low: 8, high: 30 },
};

/** Etiquetas por canal según terminología del equipo. */
const CHANNEL_LABELS: Record<VitalChannel, string> = {
  hr: 'HR',
  spo2: 'Plet',
  resp: 'Resp Autom II',
};

/** Unidades por canal. */
const CHANNEL_UNITS: Record<VitalChannel, string> = {
  hr: 'ppm',
  spo2: '%',
  resp: 'rpm',
};

/** Colores base por canal (estado normal). */
const CHANNEL_COLORS: Record<VitalChannel, string> = {
  hr: colors.ecg,
  spo2: colors.spo2,
  resp: colors.resp,
};

/** Test IDs por canal. */
const CHANNEL_TEST_IDS: Record<VitalChannel, string> = {
  hr: 'vital-hr',
  spo2: 'vital-spo2',
  resp: 'vital-resp',
};

/**
 * Componente numérico vital con estado de alarma según límites clínicos.
 *
 * - HR: 50–120 ppm (alarma fuera de rango)
 * - SpO2: 90–100 % (alarma fuera de rango; 0 = no medible → '--')
 * - Resp: 8–30 rpm (alarma fuera de rango)
 *
 * En estado normal usa el color del canal (tokens); en alarma usa `colors.alarmCritical`.
 * Etiquetas, unidades y ganancia fieles al dispositivo Mindray BeneHeart D30.
 *
 * Accesibilidad: anuncia cambios de alarma vía `aria-live`.
 */
export function VitalNumber({ channel, value, gain, signalSource }: VitalNumberProps) {
  const label = CHANNEL_LABELS[channel];
  const unit = CHANNEL_UNITS[channel];
  const baseColor = CHANNEL_COLORS[channel];
  const testId = CHANNEL_TEST_IDS[channel];
  const limits = ALARM_LIMITS[channel];

  // Determinar valor mostrado y si está en alarma
  const isNullish = value === null || value === undefined || (channel === 'spo2' && value === 0);
  const displayValue = isNullish ? '--' : String(value);

  // Evaluar alarma solo si hay valor numérico válido
  let isAlarm = false;
  if (!isNullish && typeof value === 'number') {
    isAlarm = value < limits.low || value > limits.high;
  }

  const valueColor = isAlarm ? colors.alarmCritical : baseColor;

  // Texto para lectores de pantalla cuando hay alarma
  const alarmText = isAlarm ? `Alarma: ${label} ${displayValue} ${unit}, fuera de rango` : `${label} ${displayValue} ${unit}`;

  return (
    <div
      data-testid={testId}
      role="status"
      aria-live={isAlarm ? 'assertive' : 'polite'}
      aria-atomic="true"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        fontFamily: typography.fontFamily,
      }}
    >
      {/* Etiqueta + ganancia + fuente */}
      <div
        data-testid={`${testId}-label`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          fontSize: typography.fontSize.sm,
          color: colors.textMuted,
        }}
      >
        <span data-testid={`${testId}-label-text`} style={{ fontWeight: typography.fontWeight.bold }}>
          {label}
        </span>
        {gain && (
          <span data-testid={`${testId}-gain`} style={{ fontSize: typography.fontSize.xs }}>
            {gain}
          </span>
        )}
        {signalSource && (
          <span data-testid={`${testId}-source`} style={{ fontSize: typography.fontSize.xs }}>
            {signalSource}
          </span>
        )}
      </div>

      {/* Valor numérico grande */}
      <span
        data-testid={`${testId}-value`}
        style={{
          fontSize: typography.fontSize.numeric,
          fontWeight: typography.fontWeight.bold,
          color: valueColor,
          lineHeight: 1,
        }}
      >
        {displayValue}
      </span>

      {/* Unidad */}
      <span
        data-testid={`${testId}-unit`}
        style={{
          fontSize: typography.fontSize.sm,
          color: colors.textMuted,
        }}
      >
        {unit}
      </span>

      {/* Anuncio para lectores de pantalla */}
      <span
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          padding: 0,
          margin: '-1px',
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
        aria-live={isAlarm ? 'assertive' : 'polite'}
        aria-atomic="true"
      >
        {alarmText}
      </span>
    </div>
  );
}
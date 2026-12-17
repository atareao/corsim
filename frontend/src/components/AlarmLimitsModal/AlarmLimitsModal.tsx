import { useState } from 'react';

import type { AlarmLimits } from '../../generated/AlarmLimits';
import { useTheme } from '../Theme/ThemeProvider';

export interface AlarmLimitsModalProps {
  initialLimits?: AlarmLimits;
  onConfirm: (limits: AlarmLimits) => void;
  onClose: () => void;
}

const DEFAULT_LIMITS: AlarmLimits = { hr: [120, 50], spo2: [100, 90], resp: [30, 8] };

function isInvalidPair(high: number, low: number): boolean {
  return !Number.isFinite(high) || !Number.isFinite(low) || high < low;
}

export function AlarmLimitsModal({ initialLimits, onConfirm, onClose }: AlarmLimitsModalProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  const initial = initialLimits ?? DEFAULT_LIMITS;
  const [hrHigh, setHrHigh] = useState<number>(initial.hr[0]);
  const [hrLow, setHrLow] = useState<number>(initial.hr[1]);
  const [spo2High, setSpo2High] = useState<number>(initial.spo2[0]);
  const [spo2Low, setSpo2Low] = useState<number>(initial.spo2[1]);
  const [respHigh, setRespHigh] = useState<number>(initial.resp[0]);
  const [respLow, setRespLow] = useState<number>(initial.resp[1]);

  const invalid =
    isInvalidPair(hrHigh, hrLow) ||
    isInvalidPair(spo2High, spo2Low) ||
    isInvalidPair(respHigh, respLow);

  const handleConfirm = () => {
    if (invalid) return;
    onConfirm({ hr: [hrHigh, hrLow], spo2: [spo2High, spo2Low], resp: [respHigh, respLow] });
  };

  function numberField(
    label: string,
    value: number,
    onChange: (value: number) => void,
  ) {
    return (
      <label style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
        <span style={{ minWidth: 72 }}>{label}</span>
        <input
          type="number"
          aria-label={label}
          value={Number.isFinite(value) ? value : ''}
          onChange={(event) => {
            onChange(event.target.value === '' ? Number.NaN : Number(event.target.value));
          }}
          style={{
            width: 80,
            padding: `${spacing.xs}px ${spacing.sm}px`,
            border: `1px solid ${colors.controlBorder}`,
            borderRadius: radii.sm,
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
          }}
        />
      </label>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Límites de alarma"
      data-testid="alarm-limits-modal"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        style={{
          backgroundColor: colors.screenBackground,
          padding: spacing.lg,
          borderRadius: radii.md,
          color: colors.textPrimary,
          fontFamily: typography.fontFamily,
          maxWidth: '400px',
          width: '90%',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Límites de alarma</h2>
        <div>
          <h3 style={{ marginBottom: spacing.sm }}>FC (ppm)</h3>
          {numberField('FC alta', hrHigh, setHrHigh)}
          {numberField('FC baja', hrLow, setHrLow)}
        </div>
        <div>
          <h3 style={{ marginBottom: spacing.sm }}>SpO2 (%)</h3>
          {numberField('SpO2 alta', spo2High, setSpo2High)}
          {numberField('SpO2 baja', spo2Low, setSpo2Low)}
        </div>
        <div>
          <h3 style={{ marginBottom: spacing.sm }}>FR (rpm)</h3>
          {numberField('FR alta', respHigh, setRespHigh)}
          {numberField('FR baja', respLow, setRespLow)}
        </div>
        {invalid ? (
          <p role="alert" style={{ color: colors.alarmCritical, marginTop: spacing.md, marginBottom: 0 }}>
            El límite superior debe ser mayor o igual que el inferior
          </p>
        ) : null}
        <div style={{ marginTop: spacing.lg, display: 'flex', gap: spacing.sm, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} data-testid="alarm-limits-cancel">
            Cancelar
          </button>
          <button type="button" onClick={handleConfirm} disabled={invalid} data-testid="alarm-limits-confirm">
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

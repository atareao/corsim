import { useMemo } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { VitalsSample } from '../../hooks/useVitalsBuffer';

// Default timestamp captured once on mount (stable across re-renders)
const defaultNowRef = { current: 0 } as { current: number };
if (defaultNowRef.current === 0) {
  defaultNowRef.current = Date.now();
}

export interface TabularTrendsModalProps {
  samples: VitalsSample[];
  windowMs: number;
  onClose: () => void;
  onWindowChange: (windowMs: number) => void;
  /** Timestamp de referencia (ms epoch). Por defecto `Date.now()`. Se inyecta en tests para usar fake timers. */
  now?: number;
}

const WINDOW_OPTIONS = [
  { value: 5 * 60 * 1000, label: '5 min' },
  { value: 15 * 60 * 1000, label: '15 min' },
  { value: 30 * 60 * 1000, label: '30 min' },
] as const;

interface VitalStats {
  min: number | null;
  max: number | null;
  mean: number | null;
}

function computeStats(samples: VitalsSample[], windowMs: number, now: number, field: keyof Omit<VitalsSample, 't'>): VitalStats {
  const windowStart = now - windowMs;
  const values = samples
    .filter((s) => s.t >= windowStart && s[field] !== null)
    .map((s) => s[field] as number);

  if (values.length === 0) {
    return { min: null, max: null, mean: null };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = Math.round(values.reduce((a, b) => a + b, 0) / values.length);

  return { min, max, mean };
}

function formatValue(stats: VitalStats): string {
  if (stats.min === null) return '—';
  return `${stats.min} / ${stats.max} / ${stats.mean}`;
}

export function TabularTrendsModal({
  samples,
  windowMs,
  onClose,
  onWindowChange,
  now: nowProp,
}: TabularTrendsModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;

  const now = nowProp ?? defaultNowRef.current;

  const hrStats = useMemo(() => computeStats(samples, windowMs, now, 'hr'), [samples, windowMs, now]);
  const spo2Stats = useMemo(() => computeStats(samples, windowMs, now, 'spo2'), [samples, windowMs, now]);
  const respStats = useMemo(() => computeStats(samples, windowMs, now, 'resp'), [samples, windowMs, now]);

  const hasData = hrStats.min !== null || spo2Stats.min !== null || respStats.min !== null;

  const handleClose = () => onClose();
  const handleWindowChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onWindowChange(Number(e.target.value));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') handleClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Tend. tabulares"
      data-testid="tabular-trends-modal"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        style={{
          backgroundColor: colors.screenBackground,
          padding: spacing.lg,
          borderRadius: radii.lg,
          color: colors.textPrimary,
          fontFamily: typography.fontFamily,
          minWidth: 400,
          maxWidth: '90vw',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <h2 style={{ margin: 0, fontSize: typography.fontSize.lg }}>Tend. tabulares</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs, fontSize: typography.fontSize.sm }}>
            Ventana
            <select
              value={String(windowMs)}
              onChange={handleWindowChange}
              aria-label="Ventana temporal"
              role="combobox"
              style={{
                padding: `${spacing.xs}px ${spacing.sm}px`,
                borderRadius: radii.sm,
                border: `1px solid ${colors.controlBorder}`,
                backgroundColor: colors.buttonFace,
                color: colors.buttonText,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.sm,
              }}
            >
              {WINDOW_OPTIONS.map((opt) => (
                <option key={opt.value} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {hasData ? (
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: typography.fontSize.sm,
              fontFamily: typography.fontFamily,
            }}
          >
            <thead>
              <tr style={{ borderBottom: `1px solid ${colors.controlBorder}` }}>
                <th style={{ textAlign: 'left', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Constante</th>
                <th style={{ textAlign: 'right', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Mín / Máx / Media</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: `1px solid ${colors.controlBorder}` }}>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.ecg, fontWeight: typography.fontWeight.medium }}>FC</td>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatValue(hrStats)}</td>
              </tr>
              <tr style={{ borderBottom: `1px solid ${colors.controlBorder}` }}>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.spo2, fontWeight: typography.fontWeight.medium }}>SpO2</td>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatValue(spo2Stats)}</td>
              </tr>
              <tr>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.resp, fontWeight: typography.fontWeight.medium }}>Resp</td>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatValue(respStats)}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <div style={{ textAlign: 'center', padding: spacing.xl, color: colors.textMuted }}>
            Sin datos
          </div>
        )}

        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            data-testid="tabular-trends-close"
            onClick={handleClose}
            style={{
              padding: `${spacing.xs}px ${spacing.md}px`,
              borderRadius: radii.sm,
              border: `1px solid ${colors.controlBorder}`,
              backgroundColor: colors.buttonFace,
              color: colors.buttonText,
              cursor: 'pointer',
              fontFamily: typography.fontFamily,
              fontSize: typography.fontSize.sm,
            }}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useMemo, useRef, useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import { useUplot, type UPlotAlignedData, type UPlotFactory } from '../../hooks/useUplot';
import { derive12Leads } from '../../utils/derive12Leads';

const LEAD_LABELS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;
type LeadLabel = (typeof LEAD_LABELS)[number];

const GAIN_STEPS = [0.5, 1, 2] as const;
type GainStep = (typeof GAIN_STEPS)[number];

const WINDOW_SECONDS = 5;

function nextGain(current: GainStep): GainStep {
  const idx = GAIN_STEPS.indexOf(current);
  return GAIN_STEPS[(idx + 1) % GAIN_STEPS.length];
}

function formatGain(g: GainStep): string {
  if (g === 0.5) return '0.5×';
  if (g === 1) return '1×';
  return '2×';
}

function sliceWindow(values: number[], sampleRateHz: number, windowSeconds: number): number[] {
  const maxSamples = Math.max(1, Math.round(sampleRateHz * windowSeconds));
  if (values.length <= maxSamples) return values;
  return values.slice(values.length - maxSamples);
}

function toAlignedData(values: number[], sampleRateHz: number, gain: GainStep): UPlotAlignedData {
  const x: number[] = new Array(values.length);
  const y: (number | null)[] = new Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    x[i] = i / sampleRateHz;
    y[i] = values[i] * gain;
  }
  return [x, y];
}

export interface Ecg12LeadModalProps {
  ecg: number[];
  sampleRateHz: number;
  onClose: () => void;
  /** Factoría uPlot inyectable para tests. */
  uPlotFactory?: UPlotFactory;
}

interface LeadCellProps {
  label: LeadLabel;
  values: number[];
  sampleRateHz: number;
  gain: GainStep;
  uPlotFactory?: UPlotFactory;
  onCycleGain: (label: LeadLabel) => void;
}

function LeadCell({
  label,
  values,
  sampleRateHz,
  gain,
  uPlotFactory,
  onCycleGain,
}: LeadCellProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const data = useMemo(
    () => toAlignedData(values, sampleRateHz, gain),
    [values, sampleRateHz, gain],
  );

  useUplot(containerRef, data, {
    color: colors.ecg,
    width: 240,
    height: 90,
    label,
    uPlotFactory,
    showGrid: true,
  });

  return (
    <div
      data-testid={`ecg12-cell-${label}`}
      style={{
        border: `1px solid ${colors.controlBorder}`,
        borderRadius: radii.sm,
        padding: spacing.xs,
        backgroundColor: colors.screenBackground,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.xs,
          marginBottom: spacing.xs,
        }}
      >
        <span
          style={{
            fontSize: typography.fontSize.sm,
            fontWeight: typography.fontWeight.bold,
            color: colors.ecg,
            fontFamily: typography.fontFamily,
          }}
        >
          {label}
        </span>
        <button
          type="button"
          aria-label={`Ganancia ${label}`}
          data-testid={`ecg12-gain-${label}`}
          onClick={() => onCycleGain(label)}
          style={{
            padding: `2px ${spacing.xs}px`,
            borderRadius: radii.sm,
            border: `1px solid ${colors.controlBorder}`,
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            cursor: 'pointer',
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.xs,
            minWidth: 40,
          }}
          title="Cicla ganancia 0.5× / 1× / 2×"
        >
          {formatGain(gain)}
        </button>
      </div>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          minHeight: 90,
          backgroundColor: colors.screenBackground,
          borderRadius: radii.sm,
          overflow: 'hidden',
        }}
      />
    </div>
  );
}

/**
 * Modal de ECG de 12 derivaciones (REQ-E12-2/3).
 * - Rejilla 3×4 con 12 trazados canvas (uPlot), uno por derivación.
 * - Ventana temporal fija de 5 s (cola más reciente), refresco en vivo.
 * - Botón Congelar pausa el refresco; reanudar lo reactiva.
 * - Ganancia por derivación: 0.5× / 1× / 2× (default 1×), solo escala render.
 */
export function Ecg12LeadModal({
  ecg,
  sampleRateHz,
  onClose,
  uPlotFactory,
}: Ecg12LeadModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;
  const [frozen, setFrozen] = useState(false);
  const [frozenEcg, setFrozenEcg] = useState<number[] | null>(null);
  const [gains, setGains] = useState<Record<LeadLabel, GainStep>>(() => ({
    I: 1,
    II: 1,
    III: 1,
    aVR: 1,
    aVL: 1,
    aVF: 1,
    V1: 1,
    V2: 1,
    V3: 1,
    V4: 1,
    V5: 1,
    V6: 1,
  }));

  const handleClose = useCallback(() => onClose(), [onClose]);
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') handleClose();
  };

  const handleCycleGain = useCallback((label: LeadLabel) => {
    setGains((prev) => ({ ...prev, [label]: nextGain(prev[label]) }));
  }, []);

  const handleToggleFreeze = useCallback(() => {
    setFrozen((prev) => {
      const next = !prev;
      if (next) {
        // Snapshot current ECG on freeze; live updates pause until resume.
        setFrozenEcg(ecg);
      } else {
        setFrozenEcg(null);
      }
      return next;
    });
  }, [ecg]);

  const displayEcg = frozen && frozenEcg !== null ? frozenEcg : ecg;
  const windowed = useMemo(
    () => sliceWindow(displayEcg, sampleRateHz, WINDOW_SECONDS),
    [displayEcg, sampleRateHz],
  );
  const leads = useMemo(() => derive12Leads(windowed, sampleRateHz), [windowed, sampleRateHz]);
  const hasData = ecg.length > 0;

  return (
    <div
      role="dialog"
      aria-label="ECG 12 derivaciones"
      data-testid="ecg-12-lead-modal"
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
          minWidth: 720,
          maxWidth: '96vw',
          maxHeight: '92vh',
          overflow: 'auto',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: spacing.md,
            marginBottom: spacing.md,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: typography.fontSize.lg }}>ECG 12 Derivaciones</h2>
            <div style={{ fontSize: typography.fontSize.xs, color: colors.textMuted, marginTop: spacing.xs }}>
              Ventana: {WINDOW_SECONDS} s · 10 mm/mV base · Ganancia por derivación
            </div>
          </div>
          <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center' }}>
            <button
              type="button"
              aria-pressed={frozen}
              data-testid="ecg12-freeze"
              onClick={handleToggleFreeze}
              style={{
                padding: `${spacing.xs}px ${spacing.md}px`,
                borderRadius: radii.sm,
                border: `1px solid ${colors.controlBorder}`,
                backgroundColor: frozen ? colors.ecg : colors.buttonFace,
                color: frozen ? '#000' : colors.buttonText,
                cursor: 'pointer',
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.sm,
                fontWeight: typography.fontWeight.semibold,
                minHeight: 44,
              }}
            >
              {frozen ? 'Reanudar' : 'Congelar'}
            </button>
            <button
              type="button"
              data-testid="ecg12-close"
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
                minHeight: 44,
              }}
            >
              Cerrar
            </button>
          </div>
        </div>

        {hasData ? (
          <div
            data-testid="ecg12-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: spacing.sm,
            }}
          >
            {LEAD_LABELS.map((label) => {
              const leadValues = leads[label] ?? [];
              return (
                <LeadCell
                  key={label}
                  label={label}
                  values={leadValues}
                  sampleRateHz={sampleRateHz}
                  gain={gains[label]}
                  uPlotFactory={uPlotFactory}
                  onCycleGain={handleCycleGain}
                />
              );
            })}
          </div>
        ) : (
          <div
            style={{
              textAlign: 'center',
              padding: spacing.xl,
              color: colors.textMuted,
              fontSize: typography.fontSize.base,
            }}
          >
            Sin datos
          </div>
        )}
      </div>
    </div>
  );
}

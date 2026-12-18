import { useMemo, useRef, useEffect } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import { useUplot, type UPlotFactory, type UPlotAlignedData } from '../../hooks/useUplot';
import type { VitalsSample } from '../../hooks/useVitalsBuffer';

// Default timestamp captured once on mount (stable across re-renders)
const defaultNowRef = { current: 0 } as { current: number };
if (defaultNowRef.current === 0) {
  defaultNowRef.current = Date.now();
}

export interface GraphicalTrendsModalProps {
  samples: VitalsSample[];
  windowMs: number;
  onClose: () => void;
  onWindowChange: (windowMs: number) => void;
  uPlotFactory?: UPlotFactory;
  /** Timestamp de referencia (ms epoch). Por defecto `Date.now()`. Se inyecta en tests para usar fake timers. */
  now?: number;
}

const WINDOW_OPTIONS = [
  { value: 5 * 60 * 1000, label: '5 min' },
  { value: 15 * 60 * 1000, label: '15 min' },
  { value: 30 * 60 * 1000, label: '30 min' },
] as const;

function filterSamplesByWindow(samples: VitalsSample[], windowMs: number, now: number): VitalsSample[] {
  const windowStart = now - windowMs;
  return samples.filter((s) => s.t >= windowStart);
}

function createAlignedData(samples: VitalsSample[], field: keyof Omit<VitalsSample, 't'>): UPlotAlignedData {
  const x: number[] = [];
  const y: (number | null)[] = [];

  for (const sample of samples) {
    x.push(sample.t);
    const value = sample[field];
    y.push(value ?? null);
  }

  return [x, y];
}

export function GraphicalTrendsModal({
  samples,
  windowMs,
  onClose,
  onWindowChange,
  uPlotFactory,
  now: nowProp,
}: GraphicalTrendsModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii, layout } = tokens;

  const now = nowProp ?? defaultNowRef.current;
  const filteredSamples = useMemo(() => filterSamplesByWindow(samples, windowMs, now), [samples, windowMs, now]);
  const hasData = filteredSamples.length > 0;

  const hrContainerRef = useRef<HTMLDivElement | null>(null);
  const spo2ContainerRef = useRef<HTMLDivElement | null>(null);
  const respContainerRef = useRef<HTMLDivElement | null>(null);

  // Prepare aligned data for each series
  const alignedData = useMemo(() => ({
    hr: createAlignedData(filteredSamples, 'hr'),
    spo2: createAlignedData(filteredSamples, 'spo2'),
    resp: createAlignedData(filteredSamples, 'resp'),
  }), [filteredSamples]);

  // Create uPlot instances for each series
  const hrPlot = useUplot(
    hrContainerRef,
    alignedData.hr,
    { color: colors.ecg, width: layout.waveformWidth, height: layout.waveformRowHeightEcg, label: 'FC', uPlotFactory, showGrid: true }
  );
  const spo2Plot = useUplot(
    spo2ContainerRef,
    alignedData.spo2,
    { color: colors.spo2, width: layout.waveformWidth, height: layout.waveformRowHeightPleth, label: 'SpO2', uPlotFactory, showGrid: true }
  );
  const respPlot = useUplot(
    respContainerRef,
    alignedData.resp,
    { color: colors.resp, width: layout.waveformWidth, height: layout.waveformRowHeightResp, label: 'Resp', uPlotFactory, showGrid: true }
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      hrPlot?.destroy();
      spo2Plot?.destroy();
      respPlot?.destroy();
    };
  }, [hrPlot, spo2Plot, respPlot]);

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
      aria-label="Tend. gráficas"
      data-testid="graphical-trends-modal"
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
          minWidth: 500,
          maxWidth: '95vw',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <h2 style={{ margin: 0, fontSize: typography.fontSize.lg }}>Tend. gráficas</h2>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: spacing.sm,
                  fontSize: typography.fontSize.sm,
                  fontWeight: typography.fontWeight.medium,
                  color: colors.ecg,
                }}
              >
                <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: colors.ecg }} />
                FC (ppm)
              </div>
              <div
                ref={hrContainerRef}
                style={{
                  width: '100%',
                  minHeight: layout.waveformRowHeightEcg,
                  backgroundColor: colors.screenBackground,
                  borderRadius: radii.sm,
                }}
                data-testid="trends-chart-hr"
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: spacing.sm,
                  fontSize: typography.fontSize.sm,
                  fontWeight: typography.fontWeight.medium,
                  color: colors.spo2,
                }}
              >
                <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: colors.spo2 }} />
                SpO2 (%)
              </div>
              <div
                ref={spo2ContainerRef}
                style={{
                  width: '100%',
                  minHeight: layout.waveformRowHeightPleth,
                  backgroundColor: colors.screenBackground,
                  borderRadius: radii.sm,
                }}
                data-testid="trends-chart-spo2"
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: spacing.sm,
                  fontSize: typography.fontSize.sm,
                  fontWeight: typography.fontWeight.medium,
                  color: colors.resp,
                }}
              >
                <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: colors.resp }} />
                Resp (rpm)
              </div>
              <div
                ref={respContainerRef}
                style={{
                  width: '100%',
                  minHeight: layout.waveformRowHeightResp,
                  backgroundColor: colors.screenBackground,
                  borderRadius: radii.sm,
                }}
                data-testid="trends-chart-resp"
              />
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: spacing.xl, color: colors.textMuted }}>
            Sin datos
          </div>
        )}

        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            data-testid="graphical-trends-close"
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

import { useMemo } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { Rhythm } from '../../generated/Rhythm';
import type { RhythmEpisode } from '../../hooks/useRhythmEpisodes';

const defaultNowRef = { current: 0 } as { current: number };
if (defaultNowRef.current === 0) {
  defaultNowRef.current = Date.now();
}

/** Mapeo de códigos de ritmo a etiquetas legibles en español. */
function rhythmToLabel(rhythm: Rhythm): string {
  const labels: Record<Rhythm, string> = {
    Sinusal: 'Sinusal',
    Fv: 'Fibrilación Ventricular',
    Tv: 'Taquicardia Ventricular',
    Asistolia: 'Asistolia',
    Pea: 'Actividad Eléctrica Sin Pulso',
  };
  return labels[rhythm] ?? `Ritmo: ${rhythm}`;
}

/** Formatea segundos a minutos (ej. "2m", "1m 30s") o segundos para valores pequeños. */
function formatDuration(seconds: number): string {
  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (s === 0) return `${m}m`;
    return `${m}m ${s}s`;
  }
  return `${seconds}s`;
}

export interface ArrhythmiaStatsModalProps {
  episodes: RhythmEpisode[];
  onClose: () => void;
  /** Timestamp de referencia (ms epoch). Se inyecta en tests para usar fake timers. */
  now?: number;
}

export function ArrhythmiaStatsModal({
  episodes,
  onClose,
  now: nowProp,
}: ArrhythmiaStatsModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;

  const now = nowProp ?? defaultNowRef.current;

  // Agrupar episodios por tipo de ritmo, excluyendo Sinusal
  const grouped = useMemo(() => {
    const groups: Record<string, { count: number; totalDurationMs: number }> = {};

    episodes.forEach((ep) => {
      // Excluir Sinusal (no es arritmia)
      if (ep.rhythm === 'Sinusal') return;

      const label = rhythmToLabel(ep.rhythm as Rhythm);
      const durationMs = ep.end !== null ? ep.end - ep.start : now - ep.start;

      if (!groups[label]) {
        groups[label] = { count: 0, totalDurationMs: 0 };
      }
      groups[label].count += 1;
      groups[label].totalDurationMs += durationMs;
    });

    return groups;
  }, [episodes, now]);

  // Calcular total de arritmias (excluyendo Sinusal)
  const totalEpisodes = useMemo(() => {
    let count = 0;
    episodes.forEach((ep) => {
      if (ep.rhythm !== 'Sinusal') count += 1;
    });
    return count;
  }, [episodes]);

  // Calcular duración total en ms
  const totalDurationMs = useMemo(() => {
    let duration = 0;
    episodes.forEach((ep) => {
      if (ep.rhythm !== 'Sinusal') {
        duration += ep.end !== null ? ep.end - ep.start : now - ep.start;
      }
    });
    return duration;
  }, [episodes, now]);

  const handleClose = () => onClose();
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') handleClose();
  };

  const hasData = Object.keys(grouped).length > 0 || totalEpisodes > 0;

  return (
    <div
      role="dialog"
      aria-label="Estadísticas arritmias"
      data-testid="arrhythmia-stats-modal"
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
          <h2 style={{ margin: 0, fontSize: typography.fontSize.lg }}>Estadísticas arritmias</h2>
          <button
            type="button"
            data-testid="arrhythmia-stats-close"
            onClick={handleClose}
            style={{
              padding: `${spacing.xs}px ${spacing.sm}px`,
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
                <th style={{ textAlign: 'left', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Arritmia</th>
                <th style={{ textAlign: 'right', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Episodios</th>
                <th style={{ textAlign: 'right', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Duración</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(grouped).map(([label, stats], index) => (
                <tr key={index} style={{ borderBottom: `1px solid ${colors.controlBorder}` }}>
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.ecg, fontWeight: typography.fontWeight.medium }}>
                    {label}
                  </td>
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {stats.count}
                  </td>
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatDuration(stats.totalDurationMs / 1000)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: `1px solid ${colors.controlBorder}`, fontWeight: typography.fontWeight.medium }}>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'left' }}>Total</td>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {totalEpisodes}
                </td>
                <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatDuration(totalDurationMs / 1000)}
                </td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <div style={{ textAlign: 'center', padding: spacing.xl, color: colors.textMuted }}>
            Sin datos
          </div>
        )}

        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            data-testid="arrhythmia-stats-close-footer"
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
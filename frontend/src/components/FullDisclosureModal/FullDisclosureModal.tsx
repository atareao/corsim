import { useMemo } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { RescueSummary } from '../../utils/summaryExport';
import type { RhythmEpisode } from '../../hooks/useRhythmEpisodes';
import type { Rhythm } from '../../generated/Rhythm';
import { deriveRescueEvents } from '../../hooks/deriveRescueEvents';
import { formatEventTime } from '../../utils/formatTime';

export interface FullDisclosureModalProps {
  summary: RescueSummary;
  rhythmEpisodes: RhythmEpisode[];
  onClose: () => void;
  /** Timestamp de referencia (ms epoch). Por defecto `Date.now()`. Se inyecta en tests para usar fake timers. */
  now?: number;
}

// Default timestamp captured once on mount (stable across re-renders)
const defaultNowRef = { current: 0 } as { current: number };
if (defaultNowRef.current === 0) {
  defaultNowRef.current = Date.now();
}

/** Mapeo de códigos de ritmo a etiquetas legibles en español. */
function rhythmToLabel(rhythm: Rhythm): string {
  const labels: Record<Rhythm, string> = {
    Sinusal: 'Ritmo: Sinusal',
    Fv: 'Ritmo: Fibrilación Ventricular',
    Tv: 'Ritmo: Taquicardia Ventricular',
    Asistolia: 'Ritmo: Asistolia',
    Pea: 'Ritmo: Actividad Eléctrica Sin Pulso',
  };
  return labels[rhythm] ?? `Ritmo: ${rhythm}`;
}

/** Evento unificado para la lista fusionada. */
interface UnifiedEvent {
  t: number;           // epoch ms para ordenación
  tDisplay: string;    // HH:MM:SS para mostrar
  kind: string;        // tipo canónico
  label: string;       // etiqueta legible
  isRhythm: boolean;   // distingue visualmente
}

/** Convierte los eventos del summary (vía deriveRescueEvents) a eventos unificados. */
function summaryToUnifiedEvents(summary: RescueSummary): UnifiedEvent[] {
  const events = deriveRescueEvents(summary).map((event) => ({
    t: new Date(event.t).getTime(),
    tDisplay: formatEventTime(event.t),
    kind: event.kind,
    label: event.label,
    isRhythm: false,
  }));
  // deriveRescueEvents devuelve [] cuando no hay events aunque exista ended_at;
  // preservar comportamiento previo: mostrar "Rescate finalizado" si ended_at está presente.
  if (summary.ended_at && !events.some((event) => event.kind === 'rescue-end')) {
    events.push({
      t: new Date(summary.ended_at).getTime(),
      tDisplay: formatEventTime(summary.ended_at),
      kind: 'rescue-end',
      label: 'Rescate finalizado',
      isRhythm: false,
    });
  }
  return events;
}

/** Convierte episodios de ritmo a eventos unificados. */
function rhythmEpisodesToUnifiedEvents(episodes: RhythmEpisode[]): UnifiedEvent[] {
  return episodes.map((ep) => ({
    t: ep.start,
    tDisplay: formatEventTime(new Date(ep.start).toISOString()),
    kind: 'rhythm',
    label: rhythmToLabel(ep.rhythm),
    isRhythm: true,
  }));
}

export function FullDisclosureModal(
  props: FullDisclosureModalProps
) {
  const { summary, rhythmEpisodes, onClose, now: _nowProp } = props;
  // now se mantiene en la interfaz para consistencia con otros modales y tests con fake timers
  // En este modal no se usa para filtrado temporal (muestra todos los eventos)
  void _nowProp;
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;

  // Fusionar TODOS los eventos del summary + episodios de ritmo
  const summaryEvents = useMemo(() => summaryToUnifiedEvents(summary), [summary]);
  const rhythmEvents = useMemo(() => rhythmEpisodesToUnifiedEvents(rhythmEpisodes), [rhythmEpisodes]);

  // Fusionar y ordenar descendente (más reciente primero)
  // (deriveRescueEvents ya incluye el evento de fin de rescate cuando ended_at está presente)
  const allEvents = useMemo(() => {
    const merged = [...summaryEvents, ...rhythmEvents];
    return merged.sort((a, b) => b.t - a.t);
  }, [summaryEvents, rhythmEvents]);

  const handleClose = () => onClose();

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') handleClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Full Disclosure"
      data-testid="full-disclosure-modal"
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
          maxWidth: '90vw',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
      >
        <h2 style={{ marginTop: 0, marginBottom: spacing.md, fontSize: typography.fontSize.lg }}>Full Disclosure</h2>

        {allEvents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: spacing.xl, color: colors.textMuted }}>
            Sin eventos
          </div>
        ) : (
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
                <th style={{ textAlign: 'left', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted, width: '80px' }}>Hora</th>
                <th style={{ textAlign: 'left', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted, width: '120px' }}>Tipo</th>
                <th style={{ textAlign: 'left', padding: `${spacing.xs}px ${spacing.sm}px`, color: colors.textMuted }}>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {allEvents.map((event, index) => (
                <tr
                  key={`${event.t}-${index}`}
                  data-testid="event-row"
                  style={{
                    borderBottom: `1px solid ${colors.controlBorder}`,
                    backgroundColor: event.isRhythm ? `${colors.ecg}15` : 'transparent',
                  }}
                >
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, fontVariantNumeric: 'tabular-nums', color: colors.textMuted }}>
                    {event.tDisplay}
                  </td>
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px`, fontWeight: typography.fontWeight.medium, color: event.isRhythm ? colors.ecg : colors.textPrimary }}>
                    {event.kind === 'rhythm' ? 'Ritmo' : event.kind === 'power-on' ? 'Sistema' : event.kind === 'drug' ? 'Fármaco' : event.kind === 'intubation' ? 'Vía aérea' : event.kind === 'shock' ? 'Descarga' : event.kind === 'rescue-end' ? 'Fin' : event.kind === 'treatment' ? 'Tratamiento' : event.kind === 'vitals-snapshot' ? 'Constantes' : event.kind}
                  </td>
                  <td style={{ padding: `${spacing.xs}px ${spacing.sm}px` }}>
                    {event.label}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            data-testid="full-disclosure-close"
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

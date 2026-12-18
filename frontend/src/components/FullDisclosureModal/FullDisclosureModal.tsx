import { useMemo } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { RescueSummary } from '../../utils/summaryExport';
import type { RhythmEpisode } from '../../hooks/useRhythmEpisodes';
import type { Rhythm } from '../../generated/Rhythm';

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

/** Formatea timestamp ISO a HH:MM:SS en hora local. */
function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('es-ES', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Formatea timestamp epoch (ms) a HH:MM:SS en hora local. */
function formatTimeMs(ms: number): string {
  const date = new Date(ms);
  return date.toLocaleTimeString('es-ES', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Evento unificado para la lista fusionada. */
interface UnifiedEvent {
  t: number;           // epoch ms para ordenación
  tDisplay: string;    // HH:MM:SS para mostrar
  kind: string;        // tipo canónico
  label: string;       // etiqueta legible
  isRhythm: boolean;   // distingue visualmente
}

/** Deriva TODOS los eventos del summary SIN filtrar (Full Disclosure = sin exclusiones). */
function deriveAllEventsFromSummary(summary: RescueSummary): UnifiedEvent[] {
  if (!summary?.events || summary.events.length === 0) {
    return [];
  }

  return summary.events
    .map((event) => {
      const t = new Date(event.at).getTime();
      const kind = event.kind;
      const payload = event.payload ?? null;

      let label: string;
      let canonicalKind: string;

      // PowerOn
      if (kind === 'PowerOn') {
        label = 'Encendido';
        canonicalKind = 'power-on';
        return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
      }

      // Fármacos
      if (kind === 'Adrenaline' || kind === 'Amiodarona' || kind === 'Atropina') {
        const drugLabels: Record<string, string> = {
          Adrenaline: 'Adrenalina',
          Amiodarona: 'Amiodarona',
          Atropina: 'Atropina',
        };
        const drugLabel = drugLabels[kind] ?? kind;
        if (payload === null || payload === undefined || (typeof payload === 'object' && Object.keys(payload).length === 0)) {
          label = drugLabel;
        } else if (typeof payload === 'object') {
          const record = payload as Record<string, unknown>;
          const filtered = Object.fromEntries(
            Object.entries(record).filter(([k]) => k !== 'julios' && k !== 'modo')
          );
          if (Object.keys(filtered).length === 0) {
            label = drugLabel;
          } else {
            label = `${drugLabel} ${JSON.stringify(filtered)}`;
          }
        } else {
          label = String(payload);
        }
        canonicalKind = 'drug';
        return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
      }

      // Intubación
      if (kind === 'Intubacion') {
        if (payload === null || payload === undefined) {
          label = 'Intubación';
        } else if (typeof payload === 'string') {
          label = `Intubación: ${payload}`;
        } else {
          label = `Intubación: ${JSON.stringify(payload)}`;
        }
        canonicalKind = 'intubation';
        return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
      }

      // Shock
      if (kind === 'Shock') {
        if (typeof payload === 'object' && payload !== null) {
          const record = payload as Record<string, unknown>;
          const julios = 'julios' in record ? `${String(record.julios)} J` : '';
          const modo = 'modo' in record ? String(record.modo) : '';
          label = [julios, modo].filter(Boolean).join(' ');
          if (!label) label = 'Descarga';
        } else if (typeof payload === 'string') {
          label = payload;
        } else {
          label = 'Descarga';
        }
        canonicalKind = 'shock';
        return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
      }

      // Evento de fin de rescate (se añade aparte si hay ended_at)
      if (kind === 'RescueEnd' || kind === 'rescue-end') {
        label = 'Rescate finalizado';
        canonicalKind = 'rescue-end';
        return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
      }

      // Eventos desconocidos - INCLUIRLOS TODOS (Full Disclosure = sin filtrar)
      if (payload === null || payload === undefined) {
        label = kind;
      } else if (typeof payload === 'object') {
        label = JSON.stringify(payload);
      } else {
        label = String(payload);
      }
      canonicalKind = kind;
      return { t, tDisplay: formatTime(event.at), kind: canonicalKind, label, isRhythm: false };
    })
    .filter((e): e is UnifiedEvent => !!e.t && !!e.label);
}

/** Convierte episodios de ritmo a eventos unificados. */
function rhythmEpisodesToUnifiedEvents(episodes: RhythmEpisode[]): UnifiedEvent[] {
  return episodes.map((ep) => ({
    t: ep.start,
    tDisplay: formatTimeMs(ep.start),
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
  const summaryEvents = useMemo(() => deriveAllEventsFromSummary(summary), [summary]);
  const rhythmEvents = useMemo(() => rhythmEpisodesToUnifiedEvents(rhythmEpisodes), [rhythmEpisodes]);

  // Añadir evento de fin de rescate si ended_at está presente
  const rescueEndEvent = useMemo(() => {
    if (summary.ended_at) {
      const t = new Date(summary.ended_at).getTime();
      return [{
        t,
        tDisplay: formatTime(summary.ended_at),
        kind: 'rescue-end',
        label: 'Rescate finalizado',
        isRhythm: false,
      } as UnifiedEvent];
    }
    return [];
  }, [summary.ended_at]);

  // Fusionar y ordenar descendente (más reciente primero)
  const allEvents = useMemo(() => {
    const merged = [...summaryEvents, ...rhythmEvents, ...rescueEndEvent];
    return merged.sort((a, b) => b.t - a.t);
  }, [summaryEvents, rhythmEvents, rescueEndEvent]);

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
                    {event.kind === 'rhythm' ? 'Ritmo' : event.kind === 'power-on' ? 'Sistema' : event.kind === 'drug' ? 'Fármaco' : event.kind === 'intubation' ? 'Vía aérea' : event.kind === 'shock' ? 'Descarga' : event.kind === 'rescue-end' ? 'Fin' : event.kind}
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
import { useCallback, useEffect, useRef } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { DesignTokens } from '../../theme/tokens';
import { deriveRescueEvents } from '../../hooks/deriveRescueEvents';
import { formatEventTime } from '../../utils/formatTime';
import { useRescueSummary } from '../../hooks/useRescueSummary';
import type { SummaryFetchLike } from '../../hooks/useRescueSummary';

export interface RescueRecordModalProps {
  onClose: () => void;
  sessionId?: string | null;
  onLogEvent?: (kind: string, payload?: unknown) => void | Promise<void>;
  vitals?: { fc: number | null; spo2: number | null; fr: number | null };
  onPrint?: () => void;
  fetchFn?: SummaryFetchLike;
}

const DRUGS = [
  { label: 'Adrenalina 1 mg', kind: 'Adrenaline' },
  { label: 'Amiodarona 300 mg', kind: 'Amiodarone' },
  { label: 'Lidocaína 100 mg', kind: 'Lidocaine' },
  { label: 'Atropina 1 mg', kind: 'Atropine' },
  { label: 'Adenosina 6 mg', kind: 'Adenosine' },
  { label: 'Dopamina 400 mg', kind: 'Dopamine' },
  { label: 'Aminofilina 250 mg', kind: 'Aminophylline' },
  { label: 'Naloxona 0,4 mg', kind: 'Naloxone' },
] as const;

const TREATMENTS = [
  { label: 'Inhalación de oxígeno', kind: 'Oxygen' },
  { label: 'Ventilación', kind: 'Ventilation' },
  { label: 'Intubación traqueal', kind: 'Intubation' },
  { label: 'Soporte para el cuello', kind: 'CervicalSupport' },
  { label: 'Detener la hemorragia', kind: 'Hemostasis' },
  { label: 'Vendado', kind: 'Bandage' },
  { label: 'Inmovilizado', kind: 'Immobilization' },
] as const;

function ActionButton({
  label,
  onClick,
  tokens,
}: {
  label: string;
  onClick?: () => void;
  tokens: DesignTokens;
}) {
  const { colors, radii, spacing, typography } = tokens;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: `${spacing.sm}px ${spacing.sm}px`,
        border: `1px solid ${colors.controlBorder}`,
        borderRadius: radii.sm,
        backgroundColor: colors.buttonFace,
        color: colors.buttonText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.sm,
        fontWeight: typography.fontWeight.medium,
        textAlign: 'center',
        cursor: 'pointer',
        minHeight: 36,
      }}
    >
      {label}
    </button>
  );
}

export function RescueRecordModal({
  onClose,
  sessionId,
  onLogEvent = () => {},
  vitals,
  onPrint,
  fetchFn,
}: RescueRecordModalProps) {
  const { tokens } = useTheme();
  const { colors, effects, radii, spacing, typography } = tokens;
  const dialogRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  const { summary, loading, error, reload } = useRescueSummary(
    sessionId ?? null,
    fetchFn,
  );

  useEffect(() => {
    if (dialogRef.current) {
      dialogRef.current.focus();
    }
  }, []);

  // After each logEvent, reload the summary to refresh history
  const handleLogEvent = useCallback(
    async (kind: string, payload?: unknown) => {
      if (payload === undefined) {
        await onLogEvent(kind);
      } else {
        await onLogEvent(kind, payload);
      }
      reload();
    },
    [onLogEvent, reload],
  );

  const handlePrint = useCallback(() => {
    onPrint?.();
  }, [onPrint]);

  // Scroll helpers
  const scrollUp = useCallback(() => {
    if (historyRef.current) {
      ;(historyRef.current as HTMLDivElement).scrollTop -= 80;
    }
  }, []);

  const scrollDown = useCallback(() => {
    if (historyRef.current) {
      ;(historyRef.current as HTMLDivElement).scrollTop += 80;
    }
  }, []);

  const scrollToTop = useCallback(() => {
    if (historyRef.current) {
      ;(historyRef.current as HTMLDivElement).scrollTop = 0;
    }
  }, []);

  // Derive events from summary
  const events = summary ? deriveRescueEvents(summary) : [];
  const showLoadingHistory = loading && !summary;
  const showErrorHistory = !showLoadingHistory && error !== null;
  const emptyState = !showLoadingHistory && !showErrorHistory && events.length === 0;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      data-testid="rescue-record-modal"
      role="dialog"
      aria-label="Registro Rescate"
      aria-modal="true"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: colors.bodyLight,
        color: colors.chargeTextDark,
        fontFamily: typography.fontFamily,
        borderRadius: radii.md,
        overflow: 'hidden',
        boxShadow: effects.chassisShadow,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${spacing.sm}px ${spacing.md}px`,
          backgroundColor: colors.statusBar,
          color: colors.statusBarText,
          borderBottom: `1px solid ${colors.bezel}`,
        }}
      >
        <span style={{ fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.semibold }}>
          Registro Rescate
        </span>
        <button
          type="button"
          data-testid="rescue-record-close"
          aria-label="Cerrar registro de rescate"
          onClick={onClose}
          style={{
            minWidth: 32,
            minHeight: 32,
            padding: `${spacing.xs}px ${spacing.sm}px`,
            border: `1px solid ${colors.controlBorder}`,
            borderRadius: radii.sm,
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            fontWeight: typography.fontWeight.bold,
            cursor: 'pointer',
            lineHeight: 1,
          }}
        >
          X
        </button>
      </div>

      <div
        ref={historyRef}
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
          gap: spacing.md,
          padding: spacing.md,
          overflow: 'auto',
          minHeight: 0,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.md, minWidth: 0 }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            <div
              style={{
                fontSize: typography.fontSize.sm,
                fontWeight: typography.fontWeight.bold,
                color: colors.chargeTextDark,
              }}
            >
              Medicina habitual
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: spacing.sm,
              }}
            >
              {DRUGS.map((drug) => (
                <ActionButton
                  key={drug.label}
                  label={drug.label}
                  tokens={tokens}
                  onClick={() => handleLogEvent(drug.kind)}
                />
              ))}
            </div>
          </section>

          <section style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            <div
              style={{
                fontSize: typography.fontSize.sm,
                fontWeight: typography.fontWeight.bold,
                color: colors.chargeTextDark,
              }}
            >
              Medic. tratamiento
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: spacing.sm,
              }}
            >
              {TREATMENTS.map((treatment) => (
                <ActionButton
                  key={treatment.label}
                  label={treatment.label}
                  tokens={tokens}
                  onClick={() => handleLogEvent(treatment.kind)}
                />
              ))}
            </div>
          </section>
        </div>

        <aside
          style={{
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            border: `1px solid ${colors.controlBorder}`,
            borderRadius: radii.sm,
            backgroundColor: colors.bodyLight,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: `${spacing.sm}px ${spacing.sm}px`,
              backgroundColor: colors.statusBar,
              color: colors.statusBarText,
              fontSize: typography.fontSize.sm,
              fontWeight: typography.fontWeight.semibold,
            }}
          >
            Hist. clínica
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {showLoadingHistory ? (
              <span style={{ padding: `${spacing.sm}px ${spacing.sm}px` }}>Cargando historial...</span>
            ) : null}
            {showErrorHistory ? (
              <span style={{ padding: `${spacing.sm}px ${spacing.sm}px` }}>No se pudo cargar el resumen</span>
            ) : null}
            {!showLoadingHistory && !showErrorHistory
              ? events.map((event, index) => (
                  <div
                    key={index}
                    data-testid="rescue-history-row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1fr',
                      gap: spacing.sm,
                      padding: `${spacing.sm}px ${spacing.sm}px`,
                      borderBottom: `1px solid ${colors.controlBorder}`,
                      fontSize: typography.fontSize.xs,
                      color: colors.chargeTextDark,
                      alignItems: 'start',
                    }}
                  >
                    <span style={{ whiteSpace: 'nowrap' }}>{formatEventTime(event.t)}</span>
                    <span>{event.label}</span>
                  </div>
                ))
              : null}
            {emptyState ? (
              <span style={{ padding: `${spacing.sm}px ${spacing.sm}px` }}>Sin eventos registrados</span>
            ) : null}
          </div>
        </aside>
      </div>

      <div
        style={{
          display: 'flex',
          gap: spacing.sm,
          padding: `${spacing.sm}px ${spacing.md}px`,
          borderTop: `1px solid ${colors.controlBorder}`,
          backgroundColor: colors.bodyLight,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <ActionButton label="Revisar" tokens={tokens} onClick={scrollToTop} />
        <ActionButton
          label="Registro de constantes vitales"
          tokens={tokens}
          onClick={() => handleLogEvent('VitalsSnapshot', vitals ?? { fc: null, spo2: null, fr: null })}
        />
        <ActionButton label="▲" tokens={tokens} onClick={scrollUp} />
        <ActionButton label="▼" tokens={tokens} onClick={scrollDown} />
        <ActionButton label="Imprimir" tokens={tokens} onClick={handlePrint} />
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={() => {
            reload();
            onClose();
          }}
          style={{
            padding: `${spacing.sm}px ${spacing.lg}px`,
            border: `1px solid ${colors.controlBorder}`,
            borderRadius: radii.sm,
            backgroundColor: colors.controlBgActive,
            color: colors.controlTextActive,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.sm,
            fontWeight: typography.fontWeight.bold,
            cursor: 'pointer',
            minHeight: 36,
          }}
        >
          Guardar
        </button>
      </div>
    </div>
  );
}
import { useEffect, useRef } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { DesignTokens } from '../../theme/tokens';

export interface RescueRecordModalProps {
  onClose: () => void;
}

const DRUGS = [
  'Adrenalina 1 mg',
  'Amiodarona 300 mg',
  'Lidocaína 100 mg',
  'Atropina 1 mg',
  'Adenosina 6 mg',
  'Dopamina 400 mg',
  'Aminofilina 250 mg',
  'Naloxona 0,4 mg',
] as const;

const TREATMENTS = [
  'Inhalación de oxígeno',
  'Ventilación',
  'Intubación traqueal',
  'Soporte para el cuello',
  'Detener la hemorragia',
  'Vendado',
  'Inmovilizado',
  '',
] as const;

const HISTORY_ROWS = [
  { time: '08:16:00', text: 'Iniciar rescate' },
  { time: '14:05:27', text: 'Controlar el ritmo  Monitor' },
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

export function RescueRecordModal({ onClose }: RescueRecordModalProps) {
  const { tokens } = useTheme();
  const { colors, effects, radii, spacing, typography } = tokens;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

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
        outline: 'none',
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
                <ActionButton key={drug} label={drug} tokens={tokens} />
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
              Medici. tratamiento
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: spacing.sm,
              }}
            >
              {TREATMENTS.map((treatment, index) =>
                treatment ? (
                  <ActionButton key={treatment} label={treatment} tokens={tokens} />
                ) : (
                  <div key={`empty-${index}`} />
                ),
              )}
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
            {HISTORY_ROWS.map((row) => (
              <div
                key={`${row.time}-${row.text}`}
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
                <span style={{ whiteSpace: 'nowrap' }}>{row.time}</span>
                <span>{row.text}</span>
              </div>
            ))}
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
        <ActionButton label="Revisar" tokens={tokens} />
        <ActionButton label="Registro de constantes vitales" tokens={tokens} />
        <ActionButton label="▲" tokens={tokens} />
        <ActionButton label="▼" tokens={tokens} />
        <ActionButton label="Imprimir" tokens={tokens} />
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={onClose}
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

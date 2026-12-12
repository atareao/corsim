import type { ReactNode } from 'react';

import { colors, radii, spacing, typography } from '../../theme/tokens';

import { THERAPY_MODES } from './therapyModes';
import type { TherapyMode } from './therapyModes';

export type { TherapyMode } from './therapyModes';

export interface TherapyTabsProps {
  open?: boolean;
  mode: TherapyMode;
  onModeChange: (mode: TherapyMode) => void;
  onClose?: () => void;
  /** Energía seleccionada (J) mostrada en el panel Manual. */
  energyJoules?: number;
  /** Contenido clínico: en esta fase es placeholder (Fase 7). */
  children?: ReactNode;
}

/** Área inferior de terapia con pestañas DEA/Manual/Marcap (placeholder clínico). */
export function TherapyTabs({
  open = true,
  mode,
  onModeChange,
  onClose,
  energyJoules,
  children,
}: TherapyTabsProps) {
  if (!open) {
    return null;
  }

  return (
    <section
      data-testid="therapy-panel"
      style={{
        backgroundColor: colors.therapyPanel,
        borderRadius: radii.md,
        margin: `${spacing.sm}px ${spacing.md}px`,
        padding: spacing.md,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}
      >
        <div role="tablist" aria-label="Modo de terapia" style={{ display: 'flex', gap: spacing.sm }}>
          {THERAPY_MODES.map((tab) => {
            const selected = tab === mode;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`therapy-tab-${tab.toLowerCase()}`}
                aria-selected={selected}
                aria-controls={`therapy-panel-content-${tab.toLowerCase()}`}
                onClick={() => onModeChange(tab)}
                style={{
                  padding: `${spacing.xs}px ${spacing.md}px`,
                  border: 'none',
                  borderRadius: radii.sm,
                  backgroundColor: selected ? colors.statusBar : colors.buttonFace,
                  color: colors.textPrimary,
                  fontFamily: typography.fontFamily,
                  fontSize: typography.fontSize.base,
                  fontWeight: selected ? typography.fontWeight.bold : typography.fontWeight.medium,
                  cursor: 'pointer',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Cerrar panel de terapia"
          data-testid="therapy-close"
          onClick={onClose}
          style={{
            padding: `${spacing.xs}px ${spacing.sm}px`,
            border: 'none',
            borderRadius: radii.sm,
            backgroundColor: colors.buttonFace,
            color: colors.textPrimary,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
      </div>

      <div
        role="tabpanel"
        id={`therapy-panel-content-${mode.toLowerCase()}`}
        aria-labelledby={`therapy-tab-${mode.toLowerCase()}`}
        style={{ marginTop: spacing.md }}
      >
        {children ?? <TherapyPanelPlaceholder mode={mode} energyJoules={energyJoules} />}
      </div>
    </section>
  );
}

function TherapyPanelPlaceholder({ mode, energyJoules }: { mode: TherapyMode; energyJoules?: number }) {
  if (mode === 'Manual') {
    return (
      <div>
        <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Selecc energía</div>
        <div
          data-testid="therapy-energy"
          style={{
            fontSize: typography.fontSize.display,
            fontWeight: typography.fontWeight.bold,
          }}
        >
          {energyJoules ?? 200} J
        </div>
      </div>
    );
  }
  return (
    <div style={{ fontSize: typography.fontSize.base, color: colors.textMuted }}>
      {mode === 'DEA' ? 'Modo DEA' : 'Modo Marcapasos'}
    </div>
  );
}

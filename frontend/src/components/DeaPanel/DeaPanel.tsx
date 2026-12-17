import type { CSSProperties } from 'react';

import type { DeaStateView } from '../../generated/DeaStateView';
import type { DeaState } from '../../generated/DeaState';
import { useTheme } from '../Theme/ThemeProvider';
import { PadPlacementGraphic } from '../PadPlacementGraphic/PadPlacementGraphic';

export interface DeaPanelProps {
  deaState: DeaStateView | null;
  onStartAnalysis?: () => void;
  onShock?: () => void;
  onCancel?: () => void;
}

const STATE_TEXT: Record<DeaState, string> = {
  idle: 'Conecte cable eléctr.',
  padsConnect: 'Aplique parches.',
  analyzing: 'Analizando. No toque al paciente.',
  shockAdvised: 'Descarga recomendada.',
  noShockAdvised: 'Descarga no recomendada.',
  charging: 'Descarga recomendada.',
  armed: 'No toque al paciente. Pulse «Shock».',
  delivered: 'Descarga aplicada.',
  cancelled: 'Carga anulada.',
};

export function DeaPanel({ deaState, onStartAnalysis, onShock, onCancel }: DeaPanelProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const state = deaState?.state ?? 'idle';
  const shockCount = deaState?.shockCount ?? 0;
  const text = STATE_TEXT[state];
  const energyLabel = state === 'shockAdvised' || state === 'charging' || state === 'armed' ? '200 J' : '--';

  function buttonStyle(bg: string, fg: string): CSSProperties {
    return {
      backgroundColor: bg,
      color: fg,
      border: 'none',
      borderRadius: radii.sm,
      padding: `${spacing.sm}px ${spacing.md}px`,
      fontFamily: typography.fontFamily,
      fontSize: typography.fontSize.base,
      fontWeight: typography.fontWeight.semibold,
      cursor: 'pointer',
    };
  }

  return (
    <div data-testid="dea-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm, minHeight: 0 }}>
      <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <PadPlacementGraphic />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
          <div
            style={{
              fontSize: typography.fontSize.sm,
              color: colors.textMuted,
              display: 'flex',
              gap: spacing.lg,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <span>
              Energía:{' '}
              <span data-testid="dea-energy" style={{ color: colors.textPrimary, fontWeight: typography.fontWeight.bold }}>
                {energyLabel}
              </span>
            </span>
            <span>
              Desc:{' '}
              <span data-testid="dea-shock-count" style={{ color: colors.textPrimary, fontWeight: typography.fontWeight.bold }}>
                {shockCount}
              </span>
            </span>
            <input
              type="range"
              aria-label="Energía DEA"
              disabled
              readOnly
              value={200}
              min={0}
              max={360}
              style={{ accentColor: colors.tabPeach, width: layout.deaSliderWidth }}
            />
          </div>
          <div
            data-testid="dea-state-text"
            style={{
              marginTop: spacing.xs,
              fontSize: typography.fontSize.xl,
              fontWeight: typography.fontWeight.bold,
              color: colors.textPrimary,
              textAlign: 'center',
              padding: `${spacing.xs}px 0`,
            }}
          >
            {text}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap' }}>
        <button
          type="button"
          aria-label="Analizar ritmo"
          onClick={onStartAnalysis}
          style={buttonStyle(colors.therapyPanel, colors.buttonText)}
        >
          Analizar ritmo
        </button>
        <button
          type="button"
          aria-label="Cancelar DEA"
          data-testid="dea-cancel-button"
          disabled={state === 'idle' || state === 'padsConnect' || state === 'delivered' || state === 'cancelled'}
          onClick={onCancel}
          style={buttonStyle(colors.therapyPanel, colors.buttonText)}
        >
          Cancelar
        </button>
        <button
          type="button"
          aria-label="Aplicar descarga DEA"
          data-testid="dea-shock-button"
          disabled={state !== 'armed'}
          onClick={onShock}
          style={{
            ...buttonStyle(colors.shock, colors.textPrimary),
            opacity: state === 'armed' ? 1 : layout.opacityDisabled,
            animation: state === 'armed' ? 'shock-flash 1s infinite' : 'none',
          }}
        >
          Shock
        </button>
      </div>
    </div>
  );
}

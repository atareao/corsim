import type { CSSProperties } from 'react';

import type { DeaStateView } from '../../generated/DeaStateView';
import type { DeaState } from '../../generated/DeaState';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';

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
  const state = deaState?.state ?? 'idle';
  const shockCount = deaState?.shockCount ?? 0;
  const text = STATE_TEXT[state];
  const energyLabel = state === 'shockAdvised' || state === 'charging' || state === 'armed' ? '200 J' : '--';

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

function PadPlacementGraphic() {
  return (
    <svg
      data-testid="dea-pad-graphic"
      width={layout.deaPadGraphicWidth}
      height={layout.deaPadGraphicHeight}
      viewBox="0 0 170 132"
      aria-label="Colocación de parches"
      role="img"
      style={{ flexShrink: 0 }}
    >
      <rect x="6" y="6" width="158" height="120" rx="10" fill={colors.screenBackground} stroke={colors.statusBar} strokeWidth="1.5" />
      <ellipse cx="82" cy="68" rx="30" ry="48" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1.2" />
      <circle cx="82" cy="18" r="10" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1" />
      <rect x="102" y="28" width="38" height="28" rx="5" fill={colors.textPrimary} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <rect x="28" y="76" width="38" height="28" rx="5" fill={colors.spo2} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <path d="M 121 56 C 140 72, 132 96, 104 104" fill="none" stroke={colors.textMuted} strokeWidth="1.8" />
      <circle cx="121" cy="56" r="3.5" fill={colors.textMuted} />
      <text x="121" y="44" textAnchor="middle" fontSize={layout.deaPadLabelFontSize} fill={colors.textPrimary} fontFamily={typography.fontFamily}>Apex</text>
      <text x="47" y="120" textAnchor="middle" fontSize={layout.deaPadLabelFontSize} fill={colors.textPrimary} fontFamily={typography.fontFamily}>Sternum</text>
    </svg>
  );
}

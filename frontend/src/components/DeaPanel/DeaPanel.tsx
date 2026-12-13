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
  idle: 'Conectar parches',
  padsConnect: 'Conectar parches',
  analyzing: 'Analizando...',
  shockAdvised: 'Descarga aconsejada',
  noShockAdvised: 'No aconseja descarga',
  charging: 'Descarga aconsejada',
  armed: 'Pulse Shock',
  delivered: 'Descarga aplicada',
  cancelled: 'Conectar parches',
};

export function DeaPanel({ deaState, onStartAnalysis, onShock, onCancel }: DeaPanelProps) {
  const state = deaState?.state ?? 'idle';
  const shockCount = deaState?.shockCount ?? 0;
  const text = STATE_TEXT[state];

  return (
    <div data-testid="dea-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm, minHeight: 0 }}>
      <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'flex-start' }}>
        <PadPlacementGraphic />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted, display: 'flex', gap: spacing.lg, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>
              Energía: <span data-testid="dea-energy" style={{ color: colors.textPrimary }}>{state === 'shockAdvised' || state === 'charging' || state === 'armed' ? '200 J' : '--'}</span>
            </span>
            <span>
              Desc: <span data-testid="dea-shock-count" style={{ color: colors.textPrimary }}>{shockCount}</span>
            </span>
            <input type="range" aria-label="Energía DEA" disabled readOnly value={200} min={0} max={360} style={{ accentColor: colors.tabPeach, width: layout.deaSliderWidth }} />
          </div>
          <div
            data-testid="dea-state-text"
            style={{
              marginTop: spacing.md,
              fontSize: typography.fontSize.xl,
              fontWeight: typography.fontWeight.bold,
              color: colors.textPrimary,
              textAlign: 'center',
            }}
          >
            {text}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm }}>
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
      width="118"
      height="92"
      viewBox="0 0 140 110"
      aria-label="Colocación de parches"
      role="img"
      style={{ flexShrink: 0 }}
    >
      <rect x="10" y="10" width="120" height="90" rx="8" fill={colors.screenBackground} stroke={colors.statusBar} strokeWidth="1" />
      <ellipse cx="70" cy="55" rx="24" ry="38" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1" />
      <rect x="82" y="24" width="30" height="22" rx="4" fill={colors.textPrimary} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <rect x="28" y="60" width="30" height="22" rx="4" fill={colors.spo2} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <path d="M 97 46 C 110 60, 105 78, 86 84" fill="none" stroke={colors.textMuted} strokeWidth="1.5" />
      <circle cx="97" cy="46" r="3" fill={colors.textMuted} />
    </svg>
  );
}

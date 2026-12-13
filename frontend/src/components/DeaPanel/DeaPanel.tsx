import type { CSSProperties } from 'react';

import type { DeaStateView } from '../../generated/DeaStateView';
import type { DeaState } from '../../generated/DeaState';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';

export interface DeaPanelProps {
  /** Estado DEA actual (o null si no hay sala). */
  deaState: DeaStateView | null;
  /** Callback al pulsar "Analizar ritmo" / iniciar análisis. */
  onStartAnalysis?: () => void;
  /** Callback al pulsar Shock en estado armed. */
  onShock?: () => void;
  /** Callback al cancelar (deaCancel). */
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

/** Panel DEA: gráfico de parches, estado guiado, energía y contador. */
export function DeaPanel({ deaState, onStartAnalysis, onShock, onCancel }: DeaPanelProps) {
  const state = deaState?.state ?? 'idle';
  const shockCount = deaState?.shockCount ?? 0;
  const text = STATE_TEXT[state];

  return (
    <div data-testid="dea-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
      <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'center' }}>
        <PadPlacementGraphic />
        <div style={{ flex: 1 }}>
          <div
            data-testid="dea-state-text"
            style={{
              fontSize: typography.fontSize.lg,
              fontWeight: typography.fontWeight.bold,
              color: state === 'armed' ? colors.shock : colors.textPrimary,
            }}
          >
            {text}
          </div>
          <div style={{ marginTop: spacing.sm, fontSize: typography.fontSize.base, color: colors.textMuted }}>
            Energía: <span data-testid="dea-energy">{state === 'shockAdvised' || state === 'charging' || state === 'armed' ? '200 J' : '--'}</span>
          </div>
          <div style={{ marginTop: spacing.xs, fontSize: typography.fontSize.base, color: colors.textMuted }}>
            Descargas: <span data-testid="dea-shock-count">{shockCount}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm }}>
        <button
          type="button"
          aria-label="Analizar ritmo"
          onClick={onStartAnalysis}
          style={buttonStyle(colors.buttonFace, colors.buttonText)}
        >
          Analizar ritmo
        </button>
        <button
          type="button"
          aria-label="Cancelar DEA"
          data-testid="dea-cancel-button"
          disabled={state === 'idle' || state === 'padsConnect' || state === 'delivered' || state === 'cancelled'}
          onClick={onCancel}
          style={buttonStyle(colors.buttonFace, colors.buttonText)}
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
      width="140"
      height="100"
      viewBox="0 0 140 100"
      aria-label="Colocación de parches"
      role="img"
      style={{ flexShrink: 0 }}
    >
      <rect x="10" y="10" width="120" height="80" rx="8" fill={colors.screenBackground} stroke={colors.statusBar} strokeWidth="1" />
      {/* Torso estilizado */}
      <ellipse cx="70" cy="50" rx="22" ry="34" fill={colors.therapyPanel} stroke={colors.textMuted} strokeWidth="1" />
      {/* Parche esternón (arriba derecha) */}
      <rect x="82" y="22" width="28" height="20" rx="4" fill={colors.spo2} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <text x="96" y="35" textAnchor="middle" fontSize="8" fill={colors.screenBackground} fontFamily={typography.fontFamily}>S</text>
      {/* Parche ápice (izquierda) */}
      <rect x="28" y="55" width="28" height="20" rx="4" fill={colors.shock} fillOpacity={layout.opacityPadFill} stroke={colors.screenBackground} strokeWidth="1" />
      <text x="42" y="68" textAnchor="middle" fontSize="8" fill={colors.screenBackground} fontFamily={typography.fontFamily}>A</text>
    </svg>
  );
}

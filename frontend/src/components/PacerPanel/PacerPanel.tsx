import type { PacerStateView } from '../../generated/PacerStateView';
import type { Accessory } from '../../generated/Accessory';
import { useTheme } from '../Theme/ThemeProvider';
import type { CSSProperties } from 'react';
import { useOptionalSendCommand } from '../../hooks/useRoom';

export interface PacerPanelProps {
  /** Estado actual del pacer. */
  pacerState: PacerStateView | null;
  /** Accesorio actual (para banner electrodos). */
  accessory: Accessory;
  /** Callback al cambiar modo Fixed/Demand. */
  onSetMode?: (mode: 'Fijo' | 'Demanda') => void;
  /** Callback al cambiar rate. */
  onSetRate?: (ratePpm: number) => void;
  /** Callback al cambiar output. */
  onSetOutput?: (outputMa: number) => void;
  /** Callback al activar/desactivar pacer. */
  onSetEnabled?: (enabled: boolean) => void;
  /** Callback "Bloq. pant." */
  onBlockScreen?: () => void;
  /** Callback "Rest. alarma" */
  onResetAlarm?: () => void;
  /** Callback "Menú principal" (opcional; si no, envía LogEvent MainMenu). */
  onMainMenu?: () => void;
}

export const PACER_RATE_MIN = 30;
export const PACER_RATE_MAX = 210;
export const PACER_OUTPUT_MIN = 0;
export const PACER_OUTPUT_MAX = 200;
export const PACER_RATE_DEFAULT = 70;
export const PACER_OUTPUT_DEFAULT = 30;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Panel Marcapasos: toggle Fixed/Demand, steppers Rate/Output, banner electrodos, Bloq/Rest. */
export function PacerPanel({
  pacerState,
  accessory,
  onSetMode,
  onSetRate,
  onSetOutput,
  onSetEnabled,
  onBlockScreen,
  onResetAlarm,
  onMainMenu,
}: PacerPanelProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const mode = pacerState?.mode ?? 'Demanda';
  const ratePpm = pacerState?.ratePpm ?? PACER_RATE_DEFAULT;
  const outputMa = pacerState?.outputMa ?? PACER_OUTPUT_DEFAULT;
  const enabled = pacerState?.enabled ?? false;
  const ecgWarning = pacerState ? pacerState.ecgElectrodesWarning : accessory !== 'Elect';
  const sendCommand = useOptionalSendCommand();

  const btnStyle: CSSProperties = {
    backgroundColor: colors.therapyPanel,
    color: colors.buttonText,
    border: 'none',
    borderRadius: radii.sm,
    padding: `${spacing.sm}px ${spacing.md}px`,
    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.semibold,
    cursor: 'pointer',
  };

  const activeBtnStyle: CSSProperties = {
    ...btnStyle,
    backgroundColor: colors.success,
    color: colors.screenBackground,
  };

  // Step helpers con clamp correcto
  const handleRateDown = () => {
    const next = clamp(ratePpm - 5, PACER_RATE_MIN, PACER_RATE_MAX);
    onSetRate?.(next);
  };
  const handleRateUp = () => {
    const next = clamp(ratePpm + 5, PACER_RATE_MIN, PACER_RATE_MAX);
    onSetRate?.(next);
  };
  const handleOutputDown = () => {
    const next = clamp(outputMa - 5, PACER_OUTPUT_MIN, PACER_OUTPUT_MAX);
    onSetOutput?.(next);
  };
  const handleOutputUp = () => {
    const next = clamp(outputMa + 5, PACER_OUTPUT_MIN, PACER_OUTPUT_MAX);
    onSetOutput?.(next);
  };

  const handleMainMenu = () => {
    if (onMainMenu) {
      onMainMenu();
      return;
    }
    if (sendCommand) {
      void sendCommand({ type: 'logEvent', kind: 'MainMenu' }).catch(() => undefined);
    }
  };


  return (
    <div data-testid="pacer-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
      {ecgWarning ? (
        <div
          data-testid="pacer-electrodes-warning"
          role="alert"
          style={{
            backgroundColor: colors.alarmYellow,
            color: colors.screenBackground,
            borderRadius: radii.sm,
            padding: `${spacing.lg}px ${spacing.md}px`,
            fontSize: typography.fontSize.xl,
            fontWeight: typography.fontWeight.bold,
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 72,
            letterSpacing: 0.5,
          }}
        >
          Aplique electrodos ECG
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Modo</span>
        <button
          type="button"
          aria-label="Pacer fijo"
          data-testid="pacer-mode-fixed"
          aria-pressed={mode === 'Fijo'}
          onClick={() => onSetMode?.('Fijo')}
          style={mode === 'Fijo' ? activeBtnStyle : btnStyle}
        >
          Fijo
        </button>
        <button
          type="button"
          aria-label="Pacer demanda"
          data-testid="pacer-mode-demand"
          aria-pressed={mode === 'Demanda'}
          onClick={() => onSetMode?.('Demanda')}
          style={mode === 'Demanda' ? activeBtnStyle : btnStyle}
        >
          Demanda
        </button>
      </div>

      <div style={{ display: 'flex', gap: spacing.lg, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Frec marcap (ppm)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs }}>
            <button type="button" aria-label="Disminuir frecuencia marcapasos" data-testid="pacer-rate-down" onClick={handleRateDown} style={btnStyle}>−</button>
            <span data-testid="pacer-rate-value" style={{ fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold, color: colors.textPrimary, minWidth: layout.pacerValueMinWidth, textAlign: 'center' }}>
              {ratePpm} ppm
            </span>
            <button type="button" aria-label="Aumentar frecuencia marcapasos" data-testid="pacer-rate-up" onClick={handleRateUp} style={btnStyle}>+</button>
          </div>
          <div style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>30–210 ppm</div>
        </div>

        <div>
          <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Salida marcap (mA)</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs }}>
            <button type="button" aria-label="Disminuir salida marcapasos" data-testid="pacer-output-down" onClick={handleOutputDown} style={btnStyle}>−</button>
            <span data-testid="pacer-output-value" style={{ fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold, color: colors.textPrimary, minWidth: layout.pacerValueMinWidth, textAlign: 'center' }}>
              {outputMa} mA
            </span>
            <button type="button" aria-label="Aumentar salida marcapasos" data-testid="pacer-output-up" onClick={handleOutputUp} style={btnStyle}>+</button>
          </div>
          <div style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>0–200 mA</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          aria-label="Activar marcapasos"
          data-testid="pacer-enabled-toggle"
          aria-pressed={enabled}
          onClick={() => onSetEnabled?.(!enabled)}
          style={enabled ? activeBtnStyle : btnStyle}
        >
          {enabled ? 'Marcap ON' : 'Marcap OFF'}
        </button>
        <button type="button" aria-label="Bloq. pant." onClick={onBlockScreen} style={btnStyle}>
          Bloq. pant.
        </button>
        <button type="button" aria-label="Rest. alarma" onClick={onResetAlarm} style={btnStyle}>
          Rest. alarma
        </button>
        <button type="button" aria-label="Menú principal" onClick={handleMainMenu} style={btnStyle}>
          Menú principal
        </button>
      </div>
    </div>
  );
}

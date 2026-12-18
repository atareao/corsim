import type { ManualStateView } from '../../generated/ManualStateView';
import type { Accessory } from '../../generated/Accessory';
import { useTheme } from '../Theme/ThemeProvider';
import { ENERGY_VALUES, stepEnergy } from './energyLadder';
import { RcpEventBar } from '../RcpEventBar/RcpEventBar';

export interface ManualPanelProps {
  /** Estado manual actual. */
  manualState: ManualStateView | null;
  /** Accesorio/fuente actual. */
  accessory: Accessory;
  /** Ritmo de compresiones (CPM) para el gauge. */
  cpm?: number;
  /** Segundos restantes del ciclo RCP (regresivo, por defecto 120 = 2:00). */
  cycleSecondsRemaining?: number;
  /** Callback al cambiar energía. */
  onSetEnergy?: (joules: number) => void;
  /** Callback al alternar Sync. */
  onSetSync?: (sync: boolean) => void;
  /** Callback al pulsar Charge (debe arrancar tono). */
  onCharge?: () => void;
  /** Callback al pulsar Shock. */
  onShock?: () => void;
  /** Callback al pulsar «Resumen de rescate» (abre panel de resumen). */
  onRescueSummary?: () => void;
}

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mm = Math.floor(clamped / 60);
  const ss = clamped % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/** Panel Manual: gauge CPM, timer 2:00, selector energía, impedancia, Sync, Charge/Shock, regla palas. */
export function ManualPanel({
  manualState,
  accessory,
  cpm = 0,
  cycleSecondsRemaining = 120,
  onSetEnergy,
  onSetSync,
  onCharge,
  onShock,
  onRescueSummary,
}: ManualPanelProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const energyJ = manualState?.energyJ ?? 200;
  const chargeState = manualState?.chargeState ?? 'idle';
  const sync = manualState?.sync ?? false;
  const pendingSyncedShock = manualState?.pendingSyncedShock ?? false;
  const impedanceOhm = manualState?.impedanceOhm ?? 51;

  const paddlesRule = accessory === 'Palas';
  const armed = chargeState === 'armed';
  const charging = chargeState === 'charging';
  const charged = chargeState === 'charged';

  const stepBtnStyle = {
    backgroundColor: colors.therapyPanel,
    color: colors.buttonText,
    border: `1px solid ${colors.controlBorder}`,
    borderRadius: radii.sm,
    minWidth: layout.stepperMinSize,
    minHeight: layout.stepperMinSize,
    padding: `${spacing.xs}px ${spacing.sm}px`,
    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize.lg,
    fontWeight: typography.fontWeight.bold,
    cursor: 'pointer' as const,
  };

  return (
    <div data-testid="manual-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
      <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs, alignItems: 'center' }}>
          <CpmGauge cpm={cpm} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Inic. temp.</div>
            <div
              data-testid="manual-cycle-timer"
              style={{ fontSize: typography.fontSize.xl, fontWeight: typography.fontWeight.bold, color: colors.textPrimary }}
            >
              {formatTime(cycleSecondsRemaining)}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm, minWidth: 0, flex: '1 1 220px' }}>
          <div>
            <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Selecc energía (J)</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.xs }}>
              <button
                type="button"
                aria-label="Bajar energía"
                data-testid="manual-energy-down"
                onClick={() => onSetEnergy?.(stepEnergy(energyJ, -1))}
                style={stepBtnStyle}
              >
                −
              </button>
              <span data-testid="therapy-energy" style={{ minWidth: layout.manualEnergyValueMinWidth, textAlign: 'center' }}>
                <span
                  data-testid="manual-energy-value"
                  style={{
                    fontSize: typography.fontSize.display,
                    fontWeight: typography.fontWeight.bold,
                    color: colors.textPrimary,
                    lineHeight: 1,
                  }}
                >
                  {energyJ} J
                </span>
              </span>
              <button
                type="button"
                aria-label="Subir energía"
                data-testid="manual-energy-up"
                onClick={() => onSetEnergy?.(stepEnergy(energyJ, 1))}
                style={stepBtnStyle}
              >
                +
              </button>
              <button
                type="button"
                aria-label="Charge Manual"
                data-testid="manual-charge-button"
                data-charge-state={chargeState}
                onClick={onCharge}
                style={{
                  backgroundColor: colors.charge,
                  color: colors.chargeTextDark,
                  border: 'none',
                  borderRadius: radii.sm,
                  padding: `${spacing.sm}px ${spacing.lg}px`,
                  fontFamily: typography.fontFamily,
                  fontSize: typography.fontSize.base,
                  fontWeight: typography.fontWeight.bold,
                  cursor: 'pointer',
                }}
              >
                {charging ? 'Cargando…' : charged || armed ? 'Cargado' : 'Carga'}
              </button>
            </div>
            <select
              data-testid="manual-energy-select"
              aria-label="Selección de energía"
              value={energyJ}
              onChange={(e) => onSetEnergy?.(Number(e.target.value))}
              style={{
                marginTop: spacing.xs,
                backgroundColor: colors.therapyPanel,
                color: colors.buttonText,
                borderRadius: radii.sm,
                padding: `${spacing.xs}px ${spacing.sm}px`,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.sm,
              }}
            >
              {ENERGY_VALUES.map((v) => (
                <option key={v} value={v}>
                  {v} J
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Impedancia</div>
              <div
                data-testid="manual-impedance"
                style={{ fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold, color: colors.textPrimary }}
              >
                {impedanceOhm} Ω
              </div>
            </div>

            <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                role="switch"
                aria-checked={sync}
                aria-label="Sincronizar cardioversión"
                data-testid="manual-sync-toggle"
                onClick={() => onSetSync?.(!sync)}
                style={{
                  backgroundColor: sync ? colors.success : colors.therapyPanel,
                  color: sync ? colors.screenBackground : colors.buttonText,
                  border: 'none',
                  borderRadius: radii.sm,
                  padding: `${spacing.sm}px ${spacing.md}px`,
                  fontFamily: typography.fontFamily,
                  fontSize: typography.fontSize.base,
                  fontWeight: typography.fontWeight.semibold,
                  cursor: 'pointer',
                }}
              >
                {sync ? 'Sync ON' : 'Activar sinc.'}
              </button>
              <span data-testid="manual-sync-state" style={{ color: colors.textMuted, fontSize: typography.fontSize.base }}>
                {sync ? 'Sincronizado' : 'No sincronizado'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          aria-label="Shock Manual"
          data-testid="manual-shock-button"
          data-armed={armed ? 'true' : 'false'}
          disabled={paddlesRule}
          onClick={onShock}
          style={{
            backgroundColor: colors.shock,
            color: colors.textPrimary,
            border: 'none',
            borderRadius: radii.sm,
            padding: `${spacing.sm}px ${spacing.lg}px`,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            fontWeight: typography.fontWeight.bold,
            cursor: paddlesRule ? 'not-allowed' : 'pointer',
            opacity: paddlesRule ? layout.opacityDisabled : armed ? 1 : layout.opacitySoft,
            animation: armed && !paddlesRule ? 'shock-flash 1s infinite' : 'none',
          }}
        >
          ⚡ Shock
        </button>
        {(charged || armed) ? (
          <div data-testid="manual-ready" style={{ color: colors.success, fontWeight: typography.fontWeight.bold, fontSize: typography.fontSize.base }}>
            LISTO
          </div>
        ) : null}
        {pendingSyncedShock ? (
          <div data-testid="manual-pending-synced" style={{ color: colors.alarmYellow, fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold }}>
            Descarga sincronizada pendiente (próxima onda R)
          </div>
        ) : null}
        {paddlesRule ? (
          <div data-testid="manual-paddles-warning" style={{ color: colors.alarmYellow, fontSize: typography.fontSize.sm }}>
            Shock solo con palas (ambos botones)
          </div>
        ) : null}
      </div>

      <RcpEventBar
        events={[
          { label: 'Adrenalina 1 mg', kind: 'Adrenaline' },
          { label: 'Amiodarona 300 mg', kind: 'Amiodarone' },
          { label: 'Atropina', kind: 'Atropine' },
          { label: 'Intubación traqueal', kind: 'Intubation' },
          { label: 'Resumen de rescate', kind: 'RescueSummary' },
        ]}
        showVolume={false}
        onRescueSummary={onRescueSummary}
      />
    </div>
  );
}

function CpmGauge({ cpm }: { cpm: number }) {
  const { tokens } = useTheme();
  const { colors, layout, typography } = tokens;
  const clamped = Math.min(150, Math.max(0, cpm));
  // Arco SVG semicircular 0-150: ángulo 180..0
  const arc = describeArc(70, 70, 56, 0, 150, clamped);
  const inTarget = cpm >= 100 && cpm <= 120;

  return (
    <div data-testid="cpm-gauge" style={{ textAlign: 'center' }}>
      <svg width={layout.gaugeWidth} height={layout.gaugeHeight} viewBox="0 0 140 90" role="img" aria-label={`CPM ${cpm}`} style={{ display: 'block' }}>
        {/* Fondo arco 0-150 */}
        <path d={describeArc(70, 70, 56, 0, 150, 150)} fill="none" stroke={colors.buttonFace} strokeWidth={layout.gaugeStrokeWidth} strokeLinecap="round" />
        {/* Zona objetivo 100-120 */}
        <path d={describeArc(70, 70, 56, 0, 150, 120, 100)} fill="none" stroke={colors.success} strokeWidth={layout.gaugeStrokeWidth} />
        {/* Valor actual */}
        {clamped > 0 ? (
          <path d={arc} fill="none" stroke={inTarget ? colors.success : colors.ecg} strokeWidth={layout.gaugeStrokeWidth} strokeLinecap="round" />
        ) : null}
        <text x="70" y="58" textAnchor="middle" fontSize={layout.gaugeLabelFontSize} fontWeight="bold" fill={colors.textPrimary} fontFamily={typography.fontFamily}>{cpm}</text>
        <text x="70" y="74" textAnchor="middle" fontSize={layout.gaugeUnitFontSize} fill={colors.textMuted} fontFamily={typography.fontFamily}>Val. cpm</text>
      </svg>
      <div style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>0 – 150 cpm · objetivo 100–120</div>
    </div>
  );
}

/**
 * Describe un arco SVG (semicírculo superior) entre dos valores 0..150.
 * Si se omite `from`, el arco va de 0 a `to`.
 */
function describeArc(cx: number, cy: number, r: number, rangeMin: number, rangeMax: number, to: number, from?: number): string {
  const startVal = from ?? rangeMin;
  const angleFor = (v: number) => Math.PI - ((v - rangeMin) / (rangeMax - rangeMin)) * Math.PI;
  const a1 = angleFor(startVal);
  const a2 = angleFor(to);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy - r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2);
  const y2 = cy - r * Math.sin(a2);
  const largeArc = Math.abs(a2 - a1) > Math.PI ? 1 : 0;
  const sweep = a2 < a1 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

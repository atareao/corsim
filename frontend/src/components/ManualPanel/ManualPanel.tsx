import type { ManualStateView } from '../../generated/ManualStateView';
import type { Accessory } from '../../generated/Accessory';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';
import { ENERGY_STEPS } from '../PhysicalPanel/energySteps';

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
}

export const ENERGY_VALUES: readonly number[] = ENERGY_STEPS;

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
}: ManualPanelProps) {
  const energyJ = manualState?.energyJ ?? 200;
  const chargeState = manualState?.chargeState ?? 'idle';
  const sync = manualState?.sync ?? false;
  const pendingSyncedShock = manualState?.pendingSyncedShock ?? false;
  const impedanceOhm = manualState?.impedanceOhm ?? 51;

  const paddlesRule = accessory === 'Palas';
  const armed = chargeState === 'armed';
  const charging = chargeState === 'charging';
  const charged = chargeState === 'charged';

  return (
    <div data-testid="manual-panel" style={{ display: 'flex', flexDirection: 'column', gap: spacing.md }}>
      <div style={{ display: 'flex', gap: spacing.lg, alignItems: 'flex-start' }}>
        <CpmGauge cpm={cpm} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
          <div>
            <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Ciclo RCP</div>
            <div
              data-testid="manual-cycle-timer"
              style={{ fontSize: typography.fontSize.display, fontWeight: typography.fontWeight.bold, color: colors.textPrimary }}
            >
              {formatTime(cycleSecondsRemaining)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Impedancia</div>
            <div data-testid="manual-impedance" style={{ fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold, color: colors.textPrimary }}>
              {impedanceOhm} Ω
            </div>
          </div>
        </div>
      </div>

      <div>
        <div style={{ fontSize: typography.fontSize.sm, color: colors.textMuted }}>Selecc energía</div>
        <select
          data-testid="manual-energy-select"
          aria-label="Selección de energía"
          value={energyJ}
          onChange={(e) => onSetEnergy?.(Number(e.target.value))}
          style={{
            backgroundColor: colors.therapyPanel,
            color: colors.buttonText,
            borderRadius: radii.sm,
            padding: spacing.sm,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
          }}
        >
          {ENERGY_VALUES.map((v) => (
            <option key={v} value={v}>
              {v} J
            </option>
          ))}
        </select>
        <span data-testid="therapy-energy" style={{ marginLeft: spacing.sm }}>
          <span data-testid="manual-energy-value" style={{ fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.bold, color: colors.textPrimary }}>
            {energyJ} J
          </span>
        </span>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm, alignItems: 'center' }}>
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
          Sync {sync ? 'ON' : 'OFF'}
        </button>
        <span data-testid="manual-sync-state" style={{ color: colors.textMuted, fontSize: typography.fontSize.base }}>
          {sync ? 'Sincronizado' : 'No sincronizado'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: spacing.sm }}>
        <button
          type="button"
          aria-label="Charge Manual"
          data-testid="manual-charge-button"
          data-charge-state={chargeState}
          onClick={onCharge}
          style={{
            backgroundColor: colors.charge,
            color: colors.bodyCharcoal,
            border: 'none',
            borderRadius: radii.sm,
            padding: `${spacing.sm}px ${spacing.lg}px`,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            fontWeight: typography.fontWeight.bold,
            cursor: 'pointer',
          }}
        >
          {charging ? 'Cargando…' : charged || armed ? 'Cargado' : 'Charge'}
        </button>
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
      </div>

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

      {(charged || armed) ? (
        <div data-testid="manual-ready" style={{ color: colors.success, fontWeight: typography.fontWeight.bold, fontSize: typography.fontSize.base }}>
          LISTO
        </div>
      ) : null}
    </div>
  );
}

function CpmGauge({ cpm }: { cpm: number }) {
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
        <text x="70" y="62" textAnchor="middle" fontSize={layout.gaugeLabelFontSize} fontWeight="bold" fill={colors.textPrimary} fontFamily={typography.fontFamily}>{cpm}</text>
        <text x="70" y="78" textAnchor="middle" fontSize={layout.gaugeUnitFontSize} fill={colors.textMuted} fontFamily={typography.fontFamily}>cpm</text>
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

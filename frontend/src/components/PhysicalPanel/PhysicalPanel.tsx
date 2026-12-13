import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import type { ChargeState } from '../../generated/ChargeState';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';
import { PowerButton } from '../PowerButton/PowerButton';
import { DEFAULT_ENERGY_JOULES, ENERGY_STEPS } from './energySteps';

export interface PhysicalPanelProps {
  poweredOn: boolean;
  onPowerToggle: () => void;
  /** Energía controlada (J). Si se omite, el panel gestiona su propio valor. */
  energyJoules?: number;
  /** Se llama al cambiar de peldaño (con el nuevo valor en J). */
  onSetEnergy?: (joules: number) => void;
  /** Estado de carga procedente de la sala. */
  chargeState?: ChargeState;
  onCharge?: () => void;
  onShock?: () => void;
  onAedSelect?: () => void;
  /** Regla palas: deshabilita el Shock frontal cuando la fuente es Palas. */
  shockDisabled?: boolean;
  /** Contenido adicional (raro). */
  children?: ReactNode;
}

function clampToStep(joules: number): number {
  let best = ENERGY_STEPS[0];
  for (const step of ENERGY_STEPS) {
    if (Math.abs(step - joules) < Math.abs(best - joules)) {
      best = step;
    }
  }
  return best;
}

function nextStep(current: number, direction: 1 | -1): number {
  const snapped = clampToStep(current);
  const index = ENERGY_STEPS.indexOf(snapped);
  const nextIndex = Math.min(Math.max(index + direction, 0), ENERGY_STEPS.length - 1);
  return ENERGY_STEPS[nextIndex];
}

/** Columna de botonería física (~25%, derecha), siempre visible. */
export function PhysicalPanel({
  poweredOn,
  onPowerToggle,
  energyJoules,
  onSetEnergy,
  chargeState = 'Idle',
  onCharge,
  onShock,
  onAedSelect,
  shockDisabled = false,
  children,
}: PhysicalPanelProps) {
  const [localEnergy, setLocalEnergy] = useState<number>(DEFAULT_ENERGY_JOULES);
  const energy = energyJoules ?? localEnergy;

  const armed = chargeState === 'Charged';
  const charging = chargeState === 'Charging';

  const changeEnergy = (direction: 1 | -1) => {
    const next = nextStep(energy, direction);
    if (next === energy) {
      return;
    }
    if (energyJoules === undefined) {
      setLocalEnergy(next);
    }
    onSetEnergy?.(next);
  };

  const buttonBase = useMemo(
    () => ({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      padding: `${spacing.md}px ${spacing.sm}px`,
      border: 'none',
      borderRadius: radii.md,
      backgroundColor: colors.buttonFace,
      color: colors.buttonText,
      fontFamily: typography.fontFamily,
      fontSize: typography.fontSize.base,
      fontWeight: typography.fontWeight.semibold,
      cursor: 'pointer' as const,
    }),
    [],
  );

  return (
    <aside
      data-testid="physical-panel"
      aria-label="Botonera física"
      style={{
        flexBasis: '25%',
        flexGrow: 0,
        flexShrink: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: spacing.md,
        backgroundColor: colors.physicalPanel,
        padding: spacing.md,
      }}
    >
      <PowerButton poweredOn={poweredOn} onToggle={onPowerToggle} />

      <div style={{ display: 'flex', gap: spacing.sm }}>
        <button
          type="button"
          aria-label="Disminuir energía"
          data-testid="energy-minus"
          onClick={() => changeEnergy(-1)}
          style={buttonBase}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Aumentar energía"
          data-testid="energy-plus"
          onClick={() => changeEnergy(1)}
          style={buttonBase}
        >
          +
        </button>
      </div>

      <div
        data-testid="physical-energy"
        aria-label="Energía seleccionada"
        style={{
          textAlign: 'center',
          color: colors.textPrimary,
          fontFamily: typography.fontFamily,
          fontSize: typography.fontSize.lg,
          fontWeight: typography.fontWeight.bold,
        }}
      >
        {energy} J
      </div>

      <button
        type="button"
        aria-label="Charge"
        data-testid="charge-button"
        data-charge-state={chargeState}
        onClick={onCharge}
        style={{
          ...buttonBase,
          backgroundColor: colors.charge,
          color: colors.bodyCharcoal,
          boxShadow: charging ? `0 0 0 2px ${colors.charge}` : 'none',
        }}
      >
        {charging ? 'Cargando…' : armed ? 'Cargado' : 'Charge'}
      </button>

      <button
        type="button"
        aria-label="Shock"
        data-testid="shock-button"
        data-armed={armed ? 'true' : 'false'}
        data-paddles-rule={shockDisabled ? 'true' : 'false'}
        disabled={shockDisabled}
        onClick={onShock}
        style={{
          ...buttonBase,
          backgroundColor: colors.shock,
          color: colors.textPrimary,
          cursor: shockDisabled ? 'not-allowed' : 'pointer',
          opacity: shockDisabled ? layout.opacityDisabled : 1,
          animation: armed && !shockDisabled ? 'shock-flash 1s infinite' : 'none',
        }}
      >
        <span aria-hidden="true" style={{ marginRight: spacing.xs }}>
          ⚡
        </span>
        Shock
      </button>

      <button
        type="button"
        aria-label="AED"
        data-testid="aed-button"
        onClick={onAedSelect}
        style={buttonBase}
      >
        AED
      </button>

      <div
        data-testid="nav-dial"
        aria-label="Dial de navegación"
        role="group"
        style={{
          width: '100%',
          aspectRatio: '1 / 1',
          borderRadius: radii.round,
          backgroundColor: colors.buttonFace,
          border: `4px solid ${colors.bezel}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: colors.textMuted,
          fontFamily: typography.fontFamily,
          fontSize: typography.fontSize.sm,
          marginTop: spacing.sm,
        }}
      >
        OK
      </div>

      {children}

    </aside>
  );
}

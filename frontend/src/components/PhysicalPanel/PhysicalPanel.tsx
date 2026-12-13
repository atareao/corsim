import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import type { ChargeState } from '../../generated/ChargeState';
import { colors, effects, layout, radii, responsive, spacing, typography } from '../../theme/tokens';
import type { Orientation } from '../../hooks/useOrientation';
import { PowerButton } from '../PowerButton/PowerButton';
import { DEFAULT_ENERGY_JOULES, ENERGY_STEPS } from './energySteps';

export interface PhysicalPanelProps {
  poweredOn: boolean;
  onPowerToggle: () => void;
  energyJoules?: number;
  onSetEnergy?: (joules: number) => void;
  chargeState?: ChargeState;
  onCharge?: () => void;
  onShock?: () => void;
  onAedSelect?: () => void;
  shockDisabled?: boolean;
  /** Orientación del chasis: columna a la derecha o fila inferior. */
  orientation?: Orientation;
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
  orientation = 'landscape',
  children,
}: PhysicalPanelProps) {
  const isPortrait = orientation === 'portrait';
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
      minWidth: responsive.minTouchTarget,
      minHeight: responsive.minTouchTarget,
      touchAction: 'manipulation' as const,
      userSelect: 'none' as const,
      padding: `${responsive.controlPaddingY} ${responsive.controlPaddingX}`,
      border: 'none',
      borderRadius: radii.md,
      backgroundColor: colors.buttonFace,
      color: colors.buttonText,
      fontFamily: typography.fontFamily,
      fontSize: typography.fontSize.sm,
      fontWeight: typography.fontWeight.semibold,
      cursor: 'pointer' as const,
    }),
    [],
  );

  return (
    <aside
      data-testid="physical-panel"
      data-orientation={orientation}
      aria-label="Botonera física"
      style={{
        flexBasis: isPortrait ? 'auto' : responsive.landscapePanelBasis,
        flexGrow: 0,
        flexShrink: 0,
        minWidth: 0,
        minHeight: isPortrait ? responsive.portraitPanelMinHeight : undefined,
        width: isPortrait ? '100%' : undefined,
        display: 'flex',
        flexDirection: isPortrait ? 'row' : 'column',
        flexWrap: isPortrait ? 'wrap' : 'nowrap',
        gap: spacing.sm,
        backgroundColor: colors.physicalPanel,
        padding: spacing.md,
        alignItems: 'center',
        touchAction: 'manipulation',
        userSelect: 'none',
      }}
    >
      <PowerButton poweredOn={poweredOn} onToggle={onPowerToggle} />

      <div style={{ display: 'flex', gap: spacing.sm, width: '100%' }}>
        <button
          type="button"
          aria-label="Disminuir energía"
          data-testid="energy-minus"
          onClick={() => changeEnergy(-1)}
          style={{ ...buttonBase, flex: 1, padding: `${responsive.controlPaddingY} 0`, fontSize: typography.fontSize.lg }}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Aumentar energía"
          data-testid="energy-plus"
          onClick={() => changeEnergy(1)}
          style={{ ...buttonBase, flex: 1, padding: `${responsive.controlPaddingY} 0`, fontSize: typography.fontSize.lg }}
        >
          +
        </button>
      </div>

      <div
        data-testid="physical-energy"
        data-energy={energy}
        aria-label={`Energía seleccionada: ${energy} J`}
        style={{ display: 'none' }}
      />

      <button
        type="button"
        aria-label="Charge"
        data-testid="charge-button"
        data-charge-state={chargeState}
        onClick={onCharge}
        style={{
          ...buttonBase,
          backgroundColor: colors.charge,
          color: colors.chargeTextDark,
          boxShadow: charging ? `0 0 0 2px ${colors.charge}` : 'none',
          padding: `${responsive.controlPaddingY} ${responsive.controlPaddingX}`,
          fontSize: typography.fontSize.base,
          fontWeight: typography.fontWeight.bold,
          borderRadius: radii.md,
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
          width: layout.shockButtonSize,
          height: layout.shockButtonSize,
          minWidth: responsive.minTouchTarget,
          minHeight: responsive.minTouchTarget,
          touchAction: 'manipulation',
          userSelect: 'none',
          borderRadius: '50%',
          border: 'none',
          backgroundColor: colors.shock,
          color: colors.textPrimary,
          cursor: shockDisabled ? 'not-allowed' : 'pointer',
          opacity: shockDisabled ? 0.45 : 1,
          animation: armed && !shockDisabled ? 'shock-flash 1s infinite' : 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: layout.shockIconFontSize,
          lineHeight: 1,
          boxShadow: armed ? `0 0 12px ${colors.shock}` : effects.buttonShadow,
        }}
      >
        <span aria-hidden="true">⚡</span>
      </button>

      <button
        type="button"
        aria-label="AED"
        data-testid="aed-button"
        onClick={onAedSelect}
        style={{
          ...buttonBase,
          backgroundColor: colors.buttonFace,
          border: `1px solid ${colors.textMuted}`,
          padding: `${responsive.controlPaddingY} ${responsive.controlPaddingX}`,
        }}
      >
        AED
      </button>

      <div
        data-testid="nav-dial"
        aria-label="Dial de navegación"
        role="group"
        style={{
          width: layout.dialSize,
          height: layout.dialSize,
          minWidth: responsive.minTouchTarget,
          minHeight: responsive.minTouchTarget,
          touchAction: 'manipulation',
          userSelect: 'none',
          borderRadius: '50%',
          background: effects.dialGradient,
          border: `6px solid ${colors.dialBorder}`,
          boxShadow: effects.dialInsetShadow,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: spacing.sm,
        }}
      >
        <div
          style={{
            width: layout.dialCenterSize,
            height: layout.dialCenterSize,
            borderRadius: '50%',
            border: `2px solid ${colors.buttonText}`,
            backgroundColor: colors.buttonFace,
          }}
        />
      </div>

      {children}
    </aside>
  );
}

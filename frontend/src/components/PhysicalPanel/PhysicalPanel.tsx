import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { ChargeState } from '../../generated/ChargeState';
import type { Orientation } from '../../hooks/useOrientation';
import { PowerButton } from '../PowerButton/PowerButton';
import { DEFAULT_ENERGY_JOULES, nextStep } from './energySteps';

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
  onDialRotate?: (delta: number) => void;
  onDialPress?: () => void;
  children?: ReactNode;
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
  onDialRotate,
  onDialPress,
  children,
}: PhysicalPanelProps) {
  const { tokens } = useTheme();
  const { colors, effects, layout, radii, responsive, spacing, typography } = tokens;

  const isPortrait = orientation === 'portrait';
  const [localEnergy, setLocalEnergy] = useState<number>(DEFAULT_ENERGY_JOULES);
  const [dialFocused, setDialFocused] = useState(false);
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
    [colors.buttonFace, colors.buttonText, radii.md, responsive.controlPaddingX, responsive.controlPaddingY, responsive.minTouchTarget, typography.fontFamily, typography.fontSize.sm, typography.fontWeight.semibold],
  );

  return (
    <aside
      data-testid="physical-panel"
      data-orientation={orientation}
      aria-label="Botonera física"
      style={
        isPortrait
          ? {
              flexBasis: 'auto',
              flexGrow: 0,
              flexShrink: 0,
              minWidth: 0,
              width: '100%',
              maxHeight: responsive.portraitDockMaxHeight,
              overflow: 'hidden',
              display: 'grid',
              gridTemplateColumns: responsive.portraitDockColumns,
              gap: spacing.sm,
              justifyItems: 'center',
              alignItems: 'center',
              backgroundColor: colors.physicalPanel,
              padding: spacing.md,
              touchAction: 'manipulation',
              userSelect: 'none',
            }
          : {
              flexBasis: responsive.landscapePanelBasis,
              flexGrow: 0,
              flexShrink: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: spacing.sm,
              backgroundColor: colors.physicalPanel,
              padding: spacing.md,
              alignItems: 'center',
              touchAction: 'manipulation',
              userSelect: 'none',
            }
      }
    >
      <PowerButton poweredOn={poweredOn} onToggle={onPowerToggle} widthPct={isPortrait ? layout.portraitControlWidthPct : undefined} square={!isPortrait} />

      <div style={{ display: 'flex', gap: spacing.sm, width: isPortrait ? layout.portraitControlWidthPct : layout.energyPairWidthPct, justifyContent: 'center' }}>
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
          width: isPortrait ? layout.portraitControlWidthPct : layout.chargeButtonWidthPct,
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
          width: isPortrait ? layout.portraitControlWidthPct : layout.aedButtonWidthPct,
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
        role="button"
        tabIndex={0}
        onClick={() => onDialPress?.()}
        onWheel={(event) => {
          if (!onDialRotate) return;
          onDialRotate(event.deltaY > 0 ? 1 : -1);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
            event.preventDefault();
            onDialRotate?.(1);
            return;
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
            event.preventDefault();
            onDialRotate?.(-1);
            return;
          }
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onDialPress?.();
          }
        }}
        onFocus={() => setDialFocused(true)}
        onBlur={() => setDialFocused(false)}
        style={{
          width: isPortrait ? layout.portraitDialSize : layout.dialWidthPct,
          height: isPortrait ? layout.portraitDialSize : undefined,
          aspectRatio: isPortrait ? undefined : '1 / 1',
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
          marginTop: isPortrait ? 0 : spacing.sm,
          outline: dialFocused ? `2px solid ${colors.controlBgActive}` : 'none',
          outlineOffset: 2,
          cursor: 'pointer',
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
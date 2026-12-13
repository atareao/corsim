import { useState } from 'react';
import type { ReactNode } from 'react';

import type { Accessory } from '../../generated/Accessory';
import type { ChargeState } from '../../generated/ChargeState';
import { useOptionalRoomState } from '../../hooks/useRoom';
import { colors, effects, layout, radii, spacing, typography } from '../../theme/tokens';
import { PhysicalPanel } from '../PhysicalPanel/PhysicalPanel';
import type { StatusAlert } from '../StatusBar/StatusBar';
import { StatusBar } from '../StatusBar/StatusBar';

export interface ChassisProps {
  children?: ReactNode;
  accessory?: Accessory;
  alert?: StatusAlert | null;
  energyJoules?: number;
  onSetEnergy?: (joules: number) => void;
  chargeState?: ChargeState;
  onCharge?: () => void;
  onShock?: () => void;
  onAedSelect?: () => void;
  shockDisabled?: boolean;
  /** Estado de encendido controlado externamente (para propagar a trazados). */
  poweredOn?: boolean;
  /** Callback al cambiar el estado de encendido. */
  onPowerToggle?: () => void;
}

export function Chassis({
  children,
  accessory,
  alert,
  energyJoules,
  onSetEnergy,
  chargeState,
  onCharge,
  onShock,
  onAedSelect,
  shockDisabled = false,
  poweredOn: controlledPoweredOn,
  onPowerToggle,
}: ChassisProps) {
  const [internalPoweredOn, setInternalPoweredOn] = useState(false);
  const room = useOptionalRoomState();

  // Controlled vs uncontrolled pattern
  const isControlled = controlledPoweredOn !== undefined;
  const poweredOn = isControlled ? controlledPoweredOn : internalPoweredOn;
  const handlePowerToggle = isControlled ? onPowerToggle ?? (() => {}) : () => setInternalPoweredOn((on) => !on);

  const source: Accessory = accessory ?? room?.state?.accessory ?? 'Elect';
  const energy = energyJoules ?? room?.state?.energy.joules;
  const charge = chargeState ?? room?.state?.chargeState ?? 'Idle';

  return (
    <div
      data-testid="chassis-body"
      style={{
        minHeight: '100vh',
        backgroundColor: colors.deskBackground,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        padding: spacing.lg,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1100,
          aspectRatio: '4 / 3',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.bodyCharcoal,
          borderRadius: radii.lg,
          padding: spacing.md,
          boxShadow: effects.chassisShadow,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            padding: `0 ${spacing.sm}px ${spacing.sm}px`,
          }}
        >
          <span
            style={{
              fontSize: typography.fontSize.xl,
              fontWeight: typography.fontWeight.bold,
              letterSpacing: 1,
              color: colors.textPrimary,
              textTransform: 'lowercase',
            }}
          >
            mindray
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.xs, fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.semibold, color: colors.textPrimary }}>
            BeneHeart D30
            <span style={{ backgroundColor: colors.badgeOrange, color: colors.screenOff, fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.bold, borderRadius: radii.sm, padding: `0 ${spacing.xs}px`, lineHeight: 1.4 }}>360</span>
          </span>
        </div>

        <div
          data-testid="chassis-bezel"
          style={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
            alignItems: 'stretch',
            backgroundColor: colors.bezel,
            borderRadius: radii.md,
            padding: spacing.md,
            gap: spacing.md,
          }}
        >
          <section
            data-testid="touchscreen"
            data-powered={poweredOn ? 'on' : 'off'}
            aria-label="Pantalla táctil"
            style={{
              flexBasis: '72%',
              flexGrow: 0,
              flexShrink: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRadius: radii.md,
              overflow: 'hidden',
              backgroundColor: poweredOn ? colors.screenBackground : colors.screenOff,
              border: `3px solid ${colors.bezel}`,
            }}
          >
            {poweredOn ? (
              <>
                <StatusBar poweredOn={poweredOn} accessory={source} alert={alert} />
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
                  {children}
                </div>
              </>
            ) : null}
          </section>

          <PhysicalPanel
            poweredOn={poweredOn}
            onPowerToggle={handlePowerToggle}
            energyJoules={energy}
            onSetEnergy={onSetEnergy}
            chargeState={charge}
            onCharge={onCharge}
            onShock={onShock}
            onAedSelect={onAedSelect}
            shockDisabled={shockDisabled}
          />
        </div>

        <div
          aria-hidden="true"
          style={{
            marginTop: spacing.sm,
            height: 18,
            borderRadius: radii.sm,
            backgroundColor: colors.chassisStrip,
            backgroundImage: effects.chassisStripPattern,
            backgroundSize: `${layout.speakerDotSpacing}px ${layout.speakerDotSpacing}px`,
          }}
        />
      </div>
    </div>
  );
}

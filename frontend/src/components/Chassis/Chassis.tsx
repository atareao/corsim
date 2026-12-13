import { useState } from 'react';
import type { ReactNode } from 'react';

import type { Accessory } from '../../generated/Accessory';
import type { ChargeState } from '../../generated/ChargeState';
import { useOptionalRoomState } from '../../hooks/useRoom';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';
import { PhysicalPanel } from '../PhysicalPanel/PhysicalPanel';
import type { StatusAlert } from '../StatusBar/StatusBar';
import { StatusBar } from '../StatusBar/StatusBar';

export interface ChassisProps {
  /** Contenido de la pantalla táctil cuando el equipo está encendido. */
  children?: ReactNode;
  /** Accesorio/fuente para la barra de estado. Si se omite, se deriva de la sala. */
  accessory?: Accessory;
  /** Alerta para la barra de estado; sin alerta se muestra el banner neutro. */
  alert?: StatusAlert | null;
  /** Energía mostrada en la botonería. Si se omite, se deriva de la sala. */
  energyJoules?: number;
  onSetEnergy?: (joules: number) => void;
  /** Estado de carga. Si se omite, se deriva de la sala. */
  chargeState?: ChargeState;
  onCharge?: () => void;
  onShock?: () => void;
  onAedSelect?: () => void;
  /** Regla palas: Shock frontal deshabilitado si la fuente es Palas. */
  shockDisabled?: boolean;
}

/**
 * Carcasa del BeneHeart D30: cuerpo + bezel, branding y composición
 * ~75% pantalla táctil (izquierda) + ~25% botonería física (derecha).
 * Arranca apagado; Power enciende/apaga mostrando/ocultando la
 * monitorización (barra de estado + `children`) sobre pantalla en negro.
 */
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
}: ChassisProps) {
  const [poweredOn, setPoweredOn] = useState(false);
  const room = useOptionalRoomState();

  const source: Accessory = accessory ?? room?.state?.accessory ?? 'Elect';
  const energy = energyJoules ?? room?.state?.energy.joules;
  const charge = chargeState ?? room?.state?.chargeState ?? 'Idle';

  return (
    <div
      data-testid="chassis-body"
      style={{
        minHeight: '100vh',
        backgroundColor: colors.bodyCharcoal,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        padding: spacing.lg,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          padding: `0 ${spacing.sm}px ${spacing.md}px`,
        }}
      >
        <span
          style={{
            fontSize: typography.fontSize.xl,
            fontWeight: typography.fontWeight.bold,
            letterSpacing: layout.brandLetterSpacing,
          }}
        >
          mindray
        </span>
        <span style={{ fontSize: typography.fontSize.lg, fontWeight: typography.fontWeight.semibold }}>
          BeneHeart D30
        </span>
      </div>

      <div
        data-testid="chassis-bezel"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          backgroundColor: colors.bezel,
          borderRadius: radii.lg,
          padding: spacing.md,
          gap: spacing.md,
        }}
      >
        <section
          data-testid="touchscreen"
          data-powered={poweredOn ? 'on' : 'off'}
          aria-label="Pantalla táctil"
          style={{
            flexBasis: '75%',
            flexGrow: 0,
            flexShrink: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 480,
            borderRadius: radii.md,
            overflow: 'hidden',
            backgroundColor: poweredOn ? colors.screenBackground : colors.screenOff,
          }}
        >
          {poweredOn ? (
            <>
              <StatusBar poweredOn={poweredOn} accessory={source} alert={alert} />
              {children}
            </>
          ) : null}
        </section>

        <PhysicalPanel
          poweredOn={poweredOn}
          onPowerToggle={() => setPoweredOn((on) => !on)}
          energyJoules={energy}
          onSetEnergy={onSetEnergy}
          chargeState={charge}
          onCharge={onCharge}
          onShock={onShock}
          onAedSelect={onAedSelect}
          shockDisabled={shockDisabled}
        />
      </div>
    </div>
  );
}

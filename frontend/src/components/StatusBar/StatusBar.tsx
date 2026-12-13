import { useContext } from 'react';
import type { ReactNode } from 'react';

import type { Accessory } from '../../generated/Accessory';
import { RoomStateContext } from '../../hooks/useRoom';
import { colors, spacing, typography } from '../../theme/tokens';
import { AlertBanner } from './AlertBanner';
import { PatientProfile } from './PatientProfile';
import { ResuscitationTimer } from './ResuscitationTimer';
import { SignalSource } from './SignalSource';
import { StatusClock } from './StatusClock';

export interface StatusAlert {
  message: string;
  critical?: boolean;
}

export interface StatusBarProps {
  poweredOn: boolean;
  /**
   * Accesorio/fuente de señal. Si no se pasa, se deriva de
   * `RoomState.accessory` cuando hay `RoomProvider`.
   */
  accessory?: Accessory;
  gain?: string;
  /** Alerta crítica activa (p. ej. `Alarm desac`); sin ella, banner neutro. */
  alert?: StatusAlert | null;
  children?: ReactNode;
}

/**
 * Barra de estado superior, siempre visible con el equipo encendido:
 * perfil de paciente, temporizador de reanimación, fuente/gain,
 * banner central de alerta y reloj (con batería/red).
 */
export function StatusBar({ poweredOn, accessory, gain = 'x2', alert, children }: StatusBarProps) {
  const room = useContext(RoomStateContext);
  const source: Accessory = accessory ?? room?.state?.accessory ?? 'Elect';

  if (!poweredOn) {
    return null;
  }

  const alarmLimits = room?.state?.alarmLimits;
  const alarmLimitsAttr = alarmLimits
    ? `hr:${alarmLimits.hr[0]}/${alarmLimits.hr[1]} spo2:${alarmLimits.spo2[0]}/${alarmLimits.spo2[1]} resp:${alarmLimits.resp[0]}/${alarmLimits.resp[1]}`
    : undefined;

  return (
    <header
      data-testid="status-bar"
      data-alarm-limits={alarmLimitsAttr}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        backgroundColor: colors.statusBar,
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        padding: `${spacing.sm}px ${spacing.md}px`,
      }}
    >
      <PatientProfile />
      <ResuscitationTimer poweredOn={poweredOn} />
      <SignalSource accessory={source} gain={gain} />
      <AlertBanner message={alert?.message} critical={alert?.critical} />
      <span aria-label="Batería" data-testid="status-battery" style={{ fontSize: typography.fontSize.sm }}>
        {'▮▮▮▯'}
      </span>
      <span aria-label="Red" data-testid="status-network" style={{ fontSize: typography.fontSize.sm }}>
        {'▂▄▅'}
      </span>
      <StatusClock poweredOn={poweredOn} />
      {children}
    </header>
  );
}

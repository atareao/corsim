import { useContext } from 'react';
import type { ReactNode } from 'react';

import type { Accessory } from '../../generated/Accessory';
import { RoomStateContext } from '../../hooks/useRoom';
import { useTheme } from '../Theme/ThemeProvider';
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
  accessory?: Accessory;
  gain?: string;
  alert?: StatusAlert | null;
  children?: ReactNode;
}

export function StatusBar({ poweredOn, accessory, gain = 'x2', alert, children }: StatusBarProps) {
  const { tokens } = useTheme();
  const { colors, effects, layout, spacing, typography } = tokens;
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
        gap: spacing.sm,
        background: effects.statusBarGradient,
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        padding: `${spacing.xs}px ${spacing.sm}px`,
        minHeight: layout.statusBarMinHeight,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: spacing.sm, flexShrink: 0 }}>
        <PatientProfile />
      </div>
      <ResuscitationTimer poweredOn={poweredOn} />
      <SignalSource accessory={source} gain={gain} data-testid="status-signal-source" />
      <AlertBanner message={alert?.message} critical={alert?.critical} />
      <span aria-label="Batería" data-testid="status-battery" style={{ fontSize: typography.fontSize.xs, flexShrink: 0 }}>
        {'▮▮▮▯'}
      </span>
      <span aria-label="Red" data-testid="status-network" style={{ fontSize: typography.fontSize.xs, flexShrink: 0 }}>
        {'▂▄▅'}
      </span>
      <StatusClock poweredOn={poweredOn} />
      {children}
    </header>
  );
}

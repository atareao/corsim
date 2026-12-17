import { useResuscitationTimer } from '../../hooks/useResuscitationTimer';
import { useTheme } from '../Theme/ThemeProvider';

export interface ResuscitationTimerProps {
  /** Si el equipo está encendido, el temporizador cuenta. */
  poweredOn: boolean;
}

/** Temporizador de reanimación (`mm:ss`) de la barra de estado superior. */
export function ResuscitationTimer({ poweredOn }: ResuscitationTimerProps) {
  const { tokens } = useTheme();
  const formatted = useResuscitationTimer(poweredOn);

  return (
    <span
      role="timer"
      aria-label="Temporizador de reanimación"
      data-testid="resuscitation-timer"
      style={{
        color: tokens.colors.statusBarText,
        backgroundColor: tokens.colors.screenOff,
        fontFamily: tokens.typography.fontFamily,
        fontSize: tokens.typography.fontSize.display,
        fontWeight: tokens.typography.fontWeight.bold,
        fontVariantNumeric: 'tabular-nums',
        borderRadius: tokens.radii.sm,
        padding: `${tokens.spacing.xs}px ${tokens.spacing.sm}px`,
        lineHeight: 1,
      }}
    >
      {formatted}
    </span>
  );
}

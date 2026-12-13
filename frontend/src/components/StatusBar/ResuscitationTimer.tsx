import { useResuscitationTimer } from '../../hooks/useResuscitationTimer';
import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface ResuscitationTimerProps {
  /** Si el equipo está encendido, el temporizador cuenta. */
  poweredOn: boolean;
}

/** Temporizador de reanimación (`mm:ss`) de la barra de estado superior. */
export function ResuscitationTimer({ poweredOn }: ResuscitationTimerProps) {
  const formatted = useResuscitationTimer(poweredOn);

  return (
    <span
      role="timer"
      aria-label="Temporizador de reanimación"
      data-testid="resuscitation-timer"
      style={{
        color: colors.statusBarText,
        backgroundColor: colors.screenOff,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.display,
        fontWeight: typography.fontWeight.bold,
        fontVariantNumeric: 'tabular-nums',
        borderRadius: radii.sm,
        padding: `${spacing.xs}px ${spacing.sm}px`,
        lineHeight: 1,
      }}
    >
      {formatted}
    </span>
  );
}

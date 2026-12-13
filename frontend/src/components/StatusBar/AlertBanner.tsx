import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface AlertBannerProps {
  /** Mensaje crítico activo, p. ej. `Alarm desac`. Si no hay, se muestra el neutro. */
  message?: string;
  critical?: boolean;
  neutralMessage?: string;
}

/** Área central de alerta: neutra por defecto, roja si hay alerta crítica. */
export function AlertBanner({ message, critical = false, neutralMessage = 'Monitorización' }: AlertBannerProps) {
  const isCritical = critical && Boolean(message);
  const text = isCritical ? (message as string) : neutralMessage;
  return (
    <span
      role={isCritical ? 'alert' : 'status'}
      aria-live={isCritical ? 'assertive' : 'polite'}
      aria-atomic="true"
      data-testid="alert-banner"
      data-alert={isCritical ? 'critical' : 'neutral'}
      style={{
        flex: '1 1 auto',
        textAlign: 'center',
        backgroundColor: isCritical ? colors.bannerCriticalBg : colors.bannerInfoBg,
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.base,
        fontWeight: isCritical ? typography.fontWeight.bold : typography.fontWeight.medium,
        borderRadius: radii.sm,
        padding: `${spacing.xs}px ${spacing.sm}px`,
        minWidth: 0,
      }}
    >
      {text}
    </span>
  );
}

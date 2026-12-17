import { useTheme } from '../Theme/ThemeProvider';

export interface AlertBannerProps {
  message?: string;
  critical?: boolean;
  neutralMessage?: string;
}

export function AlertBanner({ message, critical = false, neutralMessage }: AlertBannerProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  const isCritical = critical && Boolean(message);
  const text = isCritical ? (message as string) : neutralMessage;

  const isAlertActive = Boolean(text);

  // Siempre renderiza el span con ARIA para live region; cuando no hay alerta lo oculta con display:none
  if (!isAlertActive) {
    return (
      <span
        role={critical ? 'alert' : 'status'}
        aria-live={critical ? 'assertive' : 'polite'}
        aria-atomic="true"
        data-testid="alert-banner"
        data-alert={critical ? 'critical' : 'neutral'}
        style={{ display: 'none' }}
      />
    );
  }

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
        fontSize: typography.fontSize.sm,
        fontWeight: isCritical ? typography.fontWeight.bold : typography.fontWeight.medium,
        borderRadius: radii.sm,
        padding: `${spacing.xs}px ${spacing.sm}px`,
        minWidth: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
      }}
    >
      <span aria-hidden="true" data-testid="alert-mute-icon">
        {'🔕'}
      </span>
      <span data-testid="alert-banner-text">{text}</span>
    </span>
  );
}

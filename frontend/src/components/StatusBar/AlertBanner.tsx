import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface AlertBannerProps {
  message?: string;
  critical?: boolean;
  neutralMessage?: string;
}

export function AlertBanner({ message, critical = false, neutralMessage }: AlertBannerProps) {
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
      {text ? (
        <span aria-hidden="true" data-testid="alert-mute-icon">
          {'🔕'}
        </span>
      ) : null}
      {text ? <span data-testid="alert-banner-text">{text}</span> : null}
    </span>
  );
}

import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface AlertBannerProps {
  message?: string;
  critical?: boolean;
  neutralMessage?: string;
}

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
        backgroundColor: isCritical ? colors.bannerCriticalBg : 'transparent',
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.sm,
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

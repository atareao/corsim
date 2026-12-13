import type { Accessory } from '../../generated/Accessory';
import { colors, typography } from '../../theme/tokens';

export interface SignalSourceProps {
  accessory: Accessory;
  gain?: string;
}

export function SignalSource({ accessory, gain = 'x2' }: SignalSourceProps) {
  return (
    <span
      data-testid="signal-source"
      aria-label={`Fuente de señal ${accessory}, ganancia ${gain}`}
      style={{
        color: colors.ecg,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.xs,
        fontWeight: typography.fontWeight.medium,
      }}
    >
      {accessory} {gain}
    </span>
  );
}

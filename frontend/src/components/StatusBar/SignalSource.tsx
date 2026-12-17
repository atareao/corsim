import type { Accessory } from '../../generated/Accessory';
import { useTheme } from '../Theme/ThemeProvider';

export interface SignalSourceProps {
  accessory: Accessory;
  gain?: string;
  'data-testid'?: string;
}

export function SignalSource({ accessory, gain = 'x2', 'data-testid': dataTestId = 'signal-source' }: SignalSourceProps) {
  const { tokens } = useTheme();
  return (
    <span
      data-testid={dataTestId}
      aria-label={`Fuente de señal ${accessory}, ganancia ${gain}`}
      style={{
        color: tokens.colors.ecg,
        fontFamily: tokens.typography.fontFamily,
        fontSize: tokens.typography.fontSize.xs,
        fontWeight: tokens.typography.fontWeight.medium,
      }}
    >
      {accessory} {gain}
    </span>
  );
}

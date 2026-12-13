import { useEffect, useState } from 'react';

import { colors, typography } from '../../theme/tokens';

export interface StatusClockProps {
  poweredOn: boolean;
}

function formatClock(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hours}:${minutes}`;
}

export function StatusClock({ poweredOn }: StatusClockProps) {
  const [now, setNow] = useState(() => new Date());
  const [prevPoweredOn, setPrevPoweredOn] = useState(poweredOn);

  if (poweredOn !== prevPoweredOn) {
    setPrevPoweredOn(poweredOn);
    if (poweredOn) {
      setNow(new Date());
    }
  }

  useEffect(() => {
    if (!poweredOn) {
      return;
    }
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [poweredOn]);

  return (
    <span
      data-testid="status-clock"
      aria-label="Reloj"
      style={{
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.xs,
        fontWeight: typography.fontWeight.medium,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {poweredOn ? formatClock(now) : '--:--'}
    </span>
  );
}

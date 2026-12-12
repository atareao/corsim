import { useEffect, useState } from 'react';

import { colors, typography } from '../../theme/tokens';

export interface StatusClockProps {
  poweredOn: boolean;
}

function formatClock(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Reloj de la barra de estado superior (`hh:mm`). Al apagar muestra
 * `--:--` (sin hora stale) y al encender refresca inmediatamente.
 */
export function StatusClock({ poweredOn }: StatusClockProps) {
  const [now, setNow] = useState(() => new Date());
  const [prevPoweredOn, setPrevPoweredOn] = useState(poweredOn);

  // Al encender, refresca la hora durante el render (patrón adjust-state),
  // sin setState en efecto ni hora stale tras apagar.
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
        fontSize: typography.fontSize.base,
        fontWeight: typography.fontWeight.semibold,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {poweredOn ? formatClock(now) : '--:--'}
    </span>
  );
}

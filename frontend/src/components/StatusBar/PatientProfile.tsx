import { useState } from 'react';

import { colors, typography } from '../../theme/tokens';
import type { PatientProfile as PatientProfileValue } from '../../generated/PatientProfile';

export interface PatientProfileProps {
  /** Perfil inicial. Por defecto `Adult`. */
  profile?: PatientProfileValue;
  /** Callback opcional al conmutar. */
  onChange?: (profile: PatientProfileValue) => void;
}

const LABELS: Record<PatientProfileValue, string> = {
  Adult: 'Adulto',
  Pediatric: 'Pediátrico',
};

/** Selector de perfil de paciente (`Adulto`/`Pediátrico`) de la barra de estado. */
export function PatientProfile({ profile, onChange }: PatientProfileProps) {
  const [current, setCurrent] = useState<PatientProfileValue>(profile ?? 'Adult');

  const toggle = () => {
    const next: PatientProfileValue = current === 'Adult' ? 'Pediatric' : 'Adult';
    setCurrent(next);
    onChange?.(next);
  };

  return (
    <button
      type="button"
      aria-label={`Perfil de paciente: ${LABELS[current]}`}
      aria-pressed={current === 'Pediatric'}
      data-testid="patient-profile"
      data-profile={current}
      onClick={toggle}
      style={{
        background: 'transparent',
        border: 'none',
        color: colors.statusBarText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.base,
        fontWeight: typography.fontWeight.semibold,
        cursor: 'pointer',
        padding: 0,
      }}
    >
      {LABELS[current]}
    </button>
  );
}

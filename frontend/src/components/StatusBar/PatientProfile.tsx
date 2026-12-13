import { useState } from 'react';

import { colors, spacing, typography } from '../../theme/tokens';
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
        display: 'flex',
        alignItems: 'center',
        gap: spacing.xs,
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
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5v1H4z" />
      </svg>
      {LABELS[current]}
    </button>
  );
}

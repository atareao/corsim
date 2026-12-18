import { useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { PatientProfile as PatientProfileValue } from '../../generated/PatientProfile';
import { useOptionalSendCommand } from '../../hooks/useRoom';

export interface PatientManagementModalProps {
  currentProfile: PatientProfileValue;
  onClose: () => void;
  onSelect?: (profile: PatientProfileValue) => void;
}

const LABELS: Record<PatientProfileValue, string> = {
  Adult: 'Adulto',
  Pediatric: 'Ped.',
  Neonate: 'Neon.',
};

const OPTIONS: PatientProfileValue[] = ['Adult', 'Pediatric', 'Neonate'];

export function PatientManagementModal({ currentProfile, onClose, onSelect }: PatientManagementModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;
  const sendCommand = useOptionalSendCommand();
  const [selected, setSelected] = useState<PatientProfileValue>(currentProfile);

  const confirm = (next: PatientProfileValue) => {
    setSelected(next);
    onSelect?.(next);
    if (sendCommand) {
      void sendCommand({ type: 'setPatientProfile', profile: next }).catch(() => undefined);
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Gestión pacientes"
      data-testid="patient-management-modal"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
    >
      <div style={{ backgroundColor: colors.screenBackground, padding: spacing.lg, borderRadius: radii.md, color: colors.textPrimary, fontFamily: typography.fontFamily, minWidth: 280 }}>
        <h2 style={{ marginTop: 0, marginBottom: spacing.md, fontSize: typography.fontSize.lg }}>Gestión pacientes</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
          {OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              data-testid={`patient-option-${opt}`}
              aria-pressed={selected === opt}
              onClick={() => confirm(opt)}
              style={{
                padding: `${spacing.sm}px ${spacing.md}px`,
                borderRadius: radii.sm,
                border: `1px solid ${colors.controlBorder}`,
                backgroundColor: selected === opt ? colors.buttonFace : colors.therapyPanel,
                color: colors.textPrimary,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.base,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              {LABELS[opt]}
            </button>
          ))}
        </div>
        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" data-testid="patient-management-close" onClick={onClose}
            style={{ padding: `${spacing.xs}px ${spacing.md}px`, borderRadius: radii.sm, border: `1px solid ${colors.controlBorder}`, backgroundColor: colors.buttonFace, color: colors.buttonText, cursor: 'pointer' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';
import type { PatientProfile as PatientProfileValue } from '../../generated/PatientProfile';
import { useOptionalRoomState, useOptionalSendCommand } from '../../hooks/useRoom';

export interface PatientProfileProps {
  /** Perfil inicial (fallback sin sala). Por defecto `Adult`. */
  profile?: PatientProfileValue;
  /** Callback opcional al cambiar. */
  onChange?: (profile: PatientProfileValue) => void;
}

const LABELS: Record<PatientProfileValue, string> = {
  Adult: 'Adulto',
  Pediatric: 'Ped.',
  Neonate: 'Neon.',
};

const OPTIONS: PatientProfileValue[] = ['Adult', 'Pediatric', 'Neonate'];

/** Selector de perfil de paciente (Adulto/Ped./Neon.) de la barra de estado. */
export function PatientProfile({ profile, onChange }: PatientProfileProps) {
  const { tokens } = useTheme();
  const room = useOptionalRoomState();
  const sendCommand = useOptionalSendCommand();
  const roomProfile = room?.state?.patientProfile;
  const [local, setLocal] = useState<PatientProfileValue>(profile ?? 'Adult');
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Partial<Record<PatientProfileValue, HTMLButtonElement | null>>>({});

  const current: PatientProfileValue = roomProfile ?? local;

  useEffect(() => {
    if (!open) return;
    // Focus the selected option when opened.
    optionRefs.current[current]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && containerRef.current && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && containerRef.current && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open, current]);

  const select = (next: PatientProfileValue) => {
    if (roomProfile === undefined) {
      setLocal(next);
    }
    setOpen(false);
    onChange?.(next);
    if (sendCommand) {
      void sendCommand({ type: 'setPatientProfile', profile: next }).catch(() => undefined);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Perfil de paciente: ${LABELS[current]}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid="patient-profile"
        data-profile={current}
        onClick={() => setOpen((v) => !v)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: tokens.spacing.xs,
          background: 'transparent',
          border: 'none',
          color: tokens.colors.statusBarText,
          fontFamily: tokens.typography.fontFamily,
          fontSize: tokens.typography.fontSize.base,
          fontWeight: tokens.typography.fontWeight.semibold,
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
      {open ? (
        <div
          role="listbox"
          aria-label="Categoría de paciente"
          data-testid="patient-profile-options"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: tokens.spacing.xs,
            backgroundColor: tokens.colors.therapyPanel,
            border: `1px solid ${tokens.colors.statusBar}`,
            borderRadius: tokens.radii.sm,
            padding: tokens.spacing.xs,
            display: 'flex',
            flexDirection: 'column',
            gap: tokens.spacing.xs,
            zIndex: 20,
            minWidth: 96,
          }}
        >
          {OPTIONS.map((opt) => {
            const selected = opt === current;
            return (
              <button
                key={opt}
                ref={(el) => {
                  optionRefs.current[opt] = el;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                data-testid={`patient-profile-option-${opt}`}
                onClick={() => select(opt)}
                style={{
                  background: selected ? tokens.colors.statusBar : 'transparent',
                  border: 'none',
                  borderRadius: tokens.radii.sm,
                  color: tokens.colors.textPrimary,
                  fontFamily: tokens.typography.fontFamily,
                  fontSize: tokens.typography.fontSize.sm,
                  fontWeight: selected ? tokens.typography.fontWeight.bold : tokens.typography.fontWeight.regular,
                  cursor: 'pointer',
                  padding: `${tokens.spacing.xs}px ${tokens.spacing.sm}px`,
                  textAlign: 'left',
                }}
              >
                {LABELS[opt]}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

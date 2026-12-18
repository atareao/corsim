import { useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';

export interface BrightnessModalProps {
  currentValue: number;
  currentAuto: boolean;
  onClose: () => void;
  onChange: (props: { auto?: boolean; value?: number }) => void;
}

export function BrightnessModal({ currentValue, currentAuto, onClose, onChange }: BrightnessModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography } = tokens;
  const [value, setValue] = useState<number>(currentValue);
  const [autoState, setAutoState] = useState<boolean>(currentAuto);

  const toggleAuto = () => {
    const next = !autoState;
    setAutoState(next);
    onChange({ auto: next });
  };

  const handleChange = (e: { target: { value: string | number } }) => {
    const next = Math.max(0, Math.min(100, Number(e.target.value)));
    setValue(next);
    onChange({ value: next, auto: autoState });
  };

  return (
    <div
      role="dialog"
      aria-label="Brillo de pantalla"
      data-testid="brightness-modal"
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
      <div style={{ backgroundColor: colors.screenBackground, padding: spacing.lg, borderRadius: tokens.radii.lg, color: colors.textPrimary, fontFamily: typography.fontFamily, minWidth: 280 }}>
        <h2 style={{ marginTop: 0, marginBottom: spacing.md, fontSize: typography.fontSize.lg }}>Brillo de pantalla</h2>
        <div style={{ marginBottom: spacing.md }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
            <input
              type="checkbox"
              checked={autoState}
              onChange={toggleAuto}
              aria-label="Brillo automático"
              style={{ transform: 'scale(1.2)' }}
            />
            Automático
          </label>
        </div>
        <div style={{ marginBottom: spacing.md, display: 'flex', alignItems: 'center', gap: spacing.xs }}>
          <span style={{ width: 30, textAlign: 'right', fontSize: typography.fontSize.sm }}>
            {value}%
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={value}
            onChange={handleChange}
            style={{ flex: 1, transform: 'scale(0.8)' }}
          />
        </div>
        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" data-testid="brightness-close" onClick={onClose}
            style={{ padding: `${spacing.xs}px ${spacing.md}px`, borderRadius: tokens.radii.sm, border: `1px solid ${colors.controlBorder}`, backgroundColor: colors.buttonFace, color: colors.buttonText, cursor: 'pointer' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

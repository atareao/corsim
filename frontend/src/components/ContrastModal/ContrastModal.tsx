import { useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';

export interface ContrastModalProps {
  currentHighContrast: boolean;
  onClose: () => void;
  onChange: (highContrast: boolean) => void;
}

export function ContrastModal({ currentHighContrast, onClose, onChange }: ContrastModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography } = tokens;
  const [highContrast, setHighContrast] = useState<boolean>(currentHighContrast);

  const toggle = () => {
    const next = !highContrast;
    setHighContrast(next);
    onChange(next);
  };

  return (
    <div
      role="dialog"
      aria-label="Contraste de pantalla"
      data-testid="contrast-modal"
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
        <h2 style={{ marginTop: 0, marginBottom: spacing.md, fontSize: typography.fontSize.lg }}>Contraste de pantalla</h2>
        <div style={{ display: 'flex', gap: spacing.md, flexDirection: 'column' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
            <input
              type="radio"
              name="contrast-mode"
              checked={!highContrast}
              onChange={() => toggle()}
              aria-label="Color completo"
            />
            Color completo
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
            <input
              type="radio"
              name="contrast-mode"
              checked={highContrast}
              onChange={() => toggle()}
              aria-label="Alto contraste"
            />
            Alto contraste
          </label>
        </div>
        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" data-testid="contrast-close" onClick={onClose}
            style={{ padding: `${spacing.xs}px ${spacing.md}px`, borderRadius: tokens.radii.sm, border: `1px solid ${colors.controlBorder}`, backgroundColor: colors.buttonFace, color: colors.buttonText, cursor: 'pointer' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

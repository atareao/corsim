import type { Rhythm } from '../../generated/Rhythm';
import { useTheme } from '../Theme/ThemeProvider';

export interface RhythmPickerModalProps {
  onSelect: (rhythm: Rhythm) => void;
  onClose: () => void;
}

const RHYTHMS: { value: Rhythm; label: string }[] = [
  { value: 'Sinusal', label: 'Sinusal' },
  { value: 'Fv', label: 'FV' },
  { value: 'Tv', label: 'TV' },
  { value: 'Pea', label: 'PEA' },
  { value: 'Asistolia', label: 'Asistolia' },
];

export function RhythmPickerModal({ onSelect, onClose }: RhythmPickerModalProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  return (
    <div
      role="dialog"
      aria-label="Arritmia"
      data-testid="rhythm-picker-modal"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        style={{
          backgroundColor: colors.screenBackground,
          padding: spacing.lg,
          borderRadius: radii.md,
          color: colors.textPrimary,
          fontFamily: typography.fontFamily,
          maxWidth: '360px',
          width: '90%',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Arritmia</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
          {RHYTHMS.map((rhythm) => (
            <button
              key={rhythm.value}
              type="button"
              data-testid={`rhythm-${rhythm.value}`}
              onClick={() => {
                onSelect(rhythm.value);
              }}
              style={{
                padding: `${spacing.sm}px ${spacing.md}px`,
                border: `1px solid ${colors.controlBorder}`,
                borderRadius: radii.sm,
                backgroundColor: colors.buttonFace,
                color: colors.buttonText,
                fontFamily: typography.fontFamily,
                fontSize: typography.fontSize.base,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              {rhythm.label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: spacing.lg, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} data-testid="rhythm-cancel">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

import { useTheme } from '../Theme/ThemeProvider';

export interface VolumeSliderProps {
  value: number;
  onChange: (value: number) => void;
  onClose?: () => void;
}

export function VolumeSlider({ value, onChange, onClose }: VolumeSliderProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  return (
    <div
      role="dialog"
      aria-label="Volumen"
      data-testid="volume-modal"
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
          maxWidth: '400px',
          width: '90%',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Volumen</h2>
        <label style={{ display: 'block', marginBottom: spacing.sm }} htmlFor="volume-range">
          Nivel: {value}
        </label>
        <input
          id="volume-range"
          data-testid="volume-slider"
          type="range"
          min={0}
          max={100}
          value={value}
          aria-label="Nivel de volumen"
          onChange={(event) => {
            onChange(Number(event.target.value));
          }}
          style={{ width: '100%' }}
        />
        <div style={{ marginTop: spacing.lg, display: 'flex', gap: spacing.sm, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} data-testid="volume-close">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

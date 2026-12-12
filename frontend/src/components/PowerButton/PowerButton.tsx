import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface PowerButtonProps {
  poweredOn: boolean;
  onToggle: () => void;
}

/** Botón físico Power (⏻) de la columna derecha. */
export function PowerButton({ poweredOn, onToggle }: PowerButtonProps) {
  return (
    <button
      type="button"
      aria-label="Encender/Apagar"
      aria-pressed={poweredOn}
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        width: '100%',
        padding: `${spacing.md}px ${spacing.sm}px`,
        border: 'none',
        borderRadius: radii.md,
        backgroundColor: colors.buttonFace,
        color: colors.buttonText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.base,
        fontWeight: typography.fontWeight.semibold,
        cursor: 'pointer',
      }}
    >
      <span aria-hidden="true">⏻</span>
      Power
    </button>
  );
}

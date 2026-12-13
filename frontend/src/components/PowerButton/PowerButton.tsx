import { colors, radii, responsive, spacing, typography } from '../../theme/tokens';

export interface PowerButtonProps {
  poweredOn: boolean;
  onToggle: () => void;
}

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
        minWidth: responsive.minTouchTarget,
        minHeight: responsive.minTouchTarget,
        touchAction: 'manipulation',
        userSelect: 'none',
        padding: `${responsive.controlPaddingY} ${responsive.controlPaddingX}`,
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
      <span aria-hidden="true" style={{ fontSize: typography.fontSize.display, lineHeight: 1 }}>⏻</span>
    </button>
  );
}

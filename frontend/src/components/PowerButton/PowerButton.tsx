import { useTheme } from '../Theme/ThemeProvider';

export interface PowerButtonProps {
  poweredOn: boolean;
  onToggle: () => void;
  /** Anchura relativa del botón (por token); por defecto el cuadrado ~50% del panel. */
  widthPct?: string;
  /** Cuadrado (`aspectRatio` 1/1) en columna; en rejilla vertical va rectangular. */
  square?: boolean;
}

export function PowerButton({ poweredOn, onToggle, widthPct, square = true }: PowerButtonProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, responsive, spacing, typography } = tokens;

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
        width: widthPct ?? layout.physicalButtonWidthPct,
        aspectRatio: square ? layout.powerButtonAspectRatio : undefined,
        justifySelf: 'center',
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

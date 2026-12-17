import type { CSSProperties } from 'react';

import { useFullscreen } from '../../hooks/useFullscreen';
import type { FullscreenDocumentLike } from '../../hooks/useFullscreen';
import { useTheme } from '../Theme/ThemeProvider';

export interface FullscreenToggleProps {
  /** Documento inyectable (tests); por defecto el `document` global. */
  document?: FullscreenDocumentLike;
  style?: CSSProperties;
}

export function FullscreenToggle({ document: injectedDocument, style }: FullscreenToggleProps) {
  const { tokens } = useTheme();
  const { colors, radii, responsive, spacing, typography } = tokens;
  const { isFullscreen, supported, toggle } = useFullscreen({ document: injectedDocument });

  if (!supported) {
    return null;
  }

  const label = isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa';

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isFullscreen}
      title={label}
      data-testid="fullscreen-toggle"
      onClick={() => void toggle()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: responsive.minTouchTarget,
        minHeight: responsive.minTouchTarget,
        touchAction: 'manipulation',
        userSelect: 'none',
        marginLeft: spacing.sm,
        padding: `${spacing.xs}px ${spacing.sm}px`,
        border: 'none',
        borderRadius: radii.sm,
        backgroundColor: colors.buttonFace,
        color: colors.buttonText,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.lg,
        fontWeight: typography.fontWeight.semibold,
        lineHeight: 1,
        cursor: 'pointer',
        ...style,
      }}
    >
      <span aria-hidden="true">⛶</span>
    </button>
  );
}

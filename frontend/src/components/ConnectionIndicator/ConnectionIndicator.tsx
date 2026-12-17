import { useRoomState } from '../../hooks/useRoom';
import { useTheme } from '../Theme/ThemeProvider';

/**
 * Indicador mínimo de conexión degradada (8.7/8.8).
 * Solo visible cuando el stream SSE está en estado `error`; al reconectar
 * (`open`) desaparece sin perder el layout del chasis. `EventSource`
 * reintenta la conexión por defecto.
 */
export function ConnectionIndicator() {
  const { tokens } = useTheme();
  const { colors, spacing, typography } = tokens;
  const { connection } = useRoomState();

  if (connection !== 'error') {
    return null;
  }

  return (
    <div
      role="status"
      data-testid="connection-indicator"
      style={{
        backgroundColor: colors.bannerCriticalBg,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        fontSize: typography.fontSize.sm,
        padding: `${spacing.xs}px ${spacing.sm}px`,
      }}
    >
      Conexión degradada
    </div>
  );
}

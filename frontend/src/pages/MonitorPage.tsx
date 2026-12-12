import { colors, spacing, typography } from '../theme/tokens';

/**
 * Placeholder de la ruta `/` (monitor del paciente).
 * Sin contenido de producto: solo verifica el andamiaje y consume tokens.
 */
export function MonitorPage() {
  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: colors.screenBackground,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        padding: spacing.xl,
      }}
    >
      <h1 style={{ fontSize: typography.fontSize.display, margin: 0 }}>
        Monitor
      </h1>
    </main>
  );
}

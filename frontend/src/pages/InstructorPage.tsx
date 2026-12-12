import { colors, spacing, typography } from '../theme/tokens';

/**
 * Placeholder de la ruta `/instructor` (superficie de control del instructor).
 * Sin contenido de producto: solo verifica el andamiaje y consume tokens.
 */
export function InstructorPage() {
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
        Instructor
      </h1>
    </main>
  );
}

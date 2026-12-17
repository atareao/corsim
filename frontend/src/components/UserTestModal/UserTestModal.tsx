import { useTheme } from '../Theme/ThemeProvider';

export interface UserTestModalProps {
  onClose: () => void;
}

const CHECKS = [
  'ECG',
  'SpO2 / Plet',
  'Resp',
  'Desfibrilador',
  'Batería',
  'Impresora',
] as const;

export function UserTestModal({ onClose }: UserTestModalProps) {
  const { tokens } = useTheme();
  const { colors, radii, spacing, typography } = tokens;
  return (
    <div
      role="dialog"
      aria-label="Prueba usuario"
      data-testid="user-test-modal"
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
        <h2 style={{ marginTop: 0 }}>Prueba usuario</h2>
        <p>Autotest del simulador:</p>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {CHECKS.map((check) => (
            <li
              key={check}
              data-testid="user-test-check"
              style={{ display: 'flex', justifyContent: 'space-between', marginBottom: spacing.sm }}
            >
              <span>{check}</span>
              <span style={{ color: colors.success }}>OK</span>
            </li>
          ))}
        </ul>
        <div style={{ marginTop: spacing.lg, display: 'flex', gap: spacing.sm, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} data-testid="user-test-close">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

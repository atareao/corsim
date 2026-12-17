import { useTheme } from '../Theme/ThemeProvider';

export interface PrintModalProps {
  onClose: () => void;
  onPrint?: () => void;
}

export function PrintModal({ onClose, onPrint }: PrintModalProps) {
  const { tokens } = useTheme();
  const { colors, spacing, typography, radii } = tokens;
  const handlePrint = () => {
    if (onPrint) onPrint();
    else window.print();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Imprimir trazados"
      data-testid="print-modal"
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
        <h2 style={{ marginTop: 0 }}>Imprimir trazados</h2>
        <p>Seleccione los trazados a imprimir:</p>
        <label style={{ display: 'block', marginBottom: spacing.sm }}>
          <input type="checkbox" defaultChecked /> ECG
        </label>
        <label style={{ display: 'block', marginBottom: spacing.sm }}>
          <input type="checkbox" defaultChecked /> Plet
        </label>
        <label style={{ display: 'block' }}>
          <input type="checkbox" defaultChecked /> Resp
        </label>
        <div style={{ marginTop: spacing.lg, display: 'flex', gap: spacing.sm, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} data-testid="print-cancel">
            Cancelar
          </button>
          <button type="button" onClick={handlePrint} data-testid="print-confirm">
            Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}

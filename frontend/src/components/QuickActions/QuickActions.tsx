import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface QuickActionsProps {
  onResetAlarm?: () => void;
  onFreeze?: () => void;
  onRescueRecord?: () => void;
  onPrint?: () => void;
  onMainMenu?: () => void;
  /** Muestra/oculta el panel de terapia (`Función Desfib/Marcap`). */
  onTherapyToggle?: () => void;
}

const ACTIONS = [
  { label: 'Rest. alarma' },
  { label: 'Congelar' },
  { label: 'Registro Rescate' },
  { label: 'Imprimir' },
  { label: 'Menú princip' },
  { label: 'Función Desfib/Marcap' },
] as const;

type ActionLabel = (typeof ACTIONS)[number]['label'];

/** Fila inferior de acciones rápidas de la pantalla táctil. */
export function QuickActions({
  onResetAlarm,
  onFreeze,
  onRescueRecord,
  onPrint,
  onMainMenu,
  onTherapyToggle,
}: QuickActionsProps) {
  const handlers: Record<ActionLabel, (() => void) | undefined> = {
    'Rest. alarma': onResetAlarm,
    Congelar: onFreeze,
    'Registro Rescate': onRescueRecord,
    Imprimir: onPrint,
    'Menú princip': onMainMenu,
    'Función Desfib/Marcap': onTherapyToggle,
  };

  return (
    <div
      data-testid="quick-actions"
      aria-label="Acciones rápidas"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: spacing.sm,
        padding: `${spacing.sm}px ${spacing.md}px`,
        backgroundColor: colors.therapyPanel,
      }}
    >
      {ACTIONS.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={handlers[action.label]}
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            padding: `${spacing.sm}px ${spacing.xs}px`,
            border: 'none',
            borderRadius: radii.sm,
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.sm,
            fontWeight: typography.fontWeight.medium,
            cursor: 'pointer',
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}

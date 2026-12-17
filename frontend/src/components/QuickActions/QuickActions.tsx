import { useTheme } from '../Theme/ThemeProvider';

export interface QuickActionsProps {
  onResetAlarm?: () => void;
  onFreeze?: () => void;
  frozen?: boolean;
  onRescueRecord?: () => void;
  onPrint?: () => void;
  onMainMenu?: () => void;
  onTherapyToggle?: () => void;
}
type ActionId = 'resetAlarm' | 'freeze' | 'rescueRecord' | 'print' | 'more' | 'mainMenu' | 'therapy';
interface ActionDef {
  id: ActionId;
  label: string;
  icon: string;
  ariaLabel?: string;
  pressed?: boolean;
}

export function QuickActions({
  onResetAlarm,
  onFreeze,
  frozen = false,
  onRescueRecord,
  onPrint,
  onMainMenu,
  onTherapyToggle,
}: QuickActionsProps) {
  const { tokens } = useTheme();
  const { colors, effects, radii, responsive, spacing, typography } = tokens;
  const actions: ActionDef[] = [
    { id: 'resetAlarm', label: 'Rest. alarma', icon: '◷' },
    {
      id: 'freeze',
      label: frozen ? 'Reanudar' : 'Congelar',
      icon: '❚❚',
      ariaLabel: frozen ? 'Reanudar trazados' : undefined,
      pressed: frozen,
    },
    { id: 'rescueRecord', label: 'Registro Rescate', icon: '▣' },
    { id: 'print', label: 'Imprimir', icon: '⎙' },
    { id: 'more', label: '»', icon: '»', ariaLabel: 'Más acciones' },
    { id: 'mainMenu', label: 'Menú princip', icon: '☰' },
    { id: 'therapy', label: 'Función Desfib/Marcap', icon: '⚡' },
  ];
  const handlers: Record<ActionId, (() => void) | undefined> = { resetAlarm: onResetAlarm, freeze: onFreeze, rescueRecord: onRescueRecord, print: onPrint, more: undefined, mainMenu: onMainMenu, therapy: onTherapyToggle };
  return (
    <div data-testid="quick-actions" aria-label="Acciones rápidas" style={{ backgroundColor: colors.screenBackground, padding: `${spacing.xs}px ${spacing.md}px` }}>
      <div style={{ display: 'flex', flexWrap: 'nowrap', gap: spacing.xs, alignItems: 'center' }}>
        {actions.map((action) => {
          const isTherapy = action.id === 'therapy';
          const isReset = action.id === 'resetAlarm';
          const isFreeze = action.id === 'freeze';
          return (
            <button
              key={action.id}
              type="button"
              aria-label={action.ariaLabel}
              aria-pressed={isFreeze ? action.pressed : undefined}
              onClick={handlers[action.id]}
              style={{ flex: isTherapy ? '0 1 auto' : '1 1 0', minWidth: responsive.minTouchTarget, minHeight: responsive.minTouchTarget, touchAction: 'manipulation', userSelect: 'none', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', padding: `${spacing.xs}px ${spacing.xs}px`, border: 'none', borderRadius: radii.sm, background: isTherapy ? effects.quickActionTherapyGradient : colors.therapyPanel, color: isReset ? colors.alarmYellow : colors.textPrimary, fontFamily: typography.fontFamily, fontSize: typography.fontSize.xs, fontWeight: isTherapy ? typography.fontWeight.bold : typography.fontWeight.medium, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: spacing.xs, justifyContent: 'center' }}
            >
              <span aria-hidden="true" style={{ fontSize: typography.fontSize.xs, flexShrink: 0 }}>{action.icon}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{action.label}</span>
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" style={{ display: 'flex', gap: spacing.sm, marginTop: spacing.xs, color: colors.success, fontSize: typography.fontSize.xs }}>
        <span>✚</span><span>♥</span><span>⚡</span>
      </div>
    </div>
  );
}

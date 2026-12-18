import { useOptionalSendCommand } from '../../hooks/useRoom';
import { useTheme } from '../Theme/ThemeProvider';

export interface RcpEvent {
  label: string;
  kind: string;
  disabled?: boolean;
}

export interface RcpEventBarProps {
  /** Custom events list (overrides defaults). If omitted, uses DEFAULT_EVENTS. */
  events?: ReadonlyArray<RcpEvent>;
  /** Handler opcional para "Menú principal" (si se omite, envía LogEvent MainMenu). */
  onMainMenu?: () => void;
  /** Handler opcional para "Volumen" (si se omite, envía LogEvent Volume). */
  onVolume?: () => void;
  /** Handler opcional para "Resumen de rescate" (abre el panel; si se omite, envía LogEvent). */
  onRescueSummary?: () => void;
  /** Mostrar botón Volumen (por defecto true, para compatibilidad con DEA). */
  showVolume?: boolean;
}

const DEFAULT_EVENTS: ReadonlyArray<RcpEvent> = [
  { label: 'Adrenalina 1 mg', kind: 'Adrenaline' },
  { label: 'Amiodarona 300 mg', kind: 'Amiodarone' },
  { label: 'Atropina', kind: 'Atropine' },
  { label: 'Resumen de rescate', kind: 'RescueSummary' },
];

/**
 * Barra de eventos RCP (DEA / Manual).
 * Los botones de fármacos/resumen disparan `LogEvent` vía `useSendCommand`.
 */
export function RcpEventBar({ onMainMenu, onVolume, onRescueSummary, events, showVolume = true }: RcpEventBarProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const sendCommand = useOptionalSendCommand();
  const send = sendCommand ?? (async () => undefined);
  const items = events ?? DEFAULT_EVENTS;

  const handleLogEvent = (kind: string) => {
    void send({ type: 'logEvent', kind }).catch(() => undefined);
  };

  const handleVolume = () => {
    if (onVolume) onVolume();
    else void send({ type: 'logEvent', kind: 'Volume' }).catch(() => undefined);
  };

  const handleMainMenu = () => {
    if (onMainMenu) onMainMenu();
    else void send({ type: 'logEvent', kind: 'MainMenu' }).catch(() => undefined);
  };

  const btnStyle: React.CSSProperties = {
    backgroundColor: colors.therapyPanel,
    color: colors.buttonText,
    border: 'none',
    borderRadius: radii.sm,
    padding: `${spacing.sm}px ${spacing.md}px`,
    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    cursor: 'pointer',
  };

  return (
    <div data-testid="rcp-event-bar" style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm }}>
      {items.map((ev) => {
        const isDisabled = ev.disabled === true;
        const onClick = isDisabled
          ? undefined
          : ev.kind === 'RescueSummary' && onRescueSummary
            ? onRescueSummary
            : () => handleLogEvent(ev.kind);
        return (
          <button
            key={ev.kind}
            type="button"
            disabled={isDisabled}
            aria-disabled={isDisabled || undefined}
            onClick={onClick}
            style={{
              ...btnStyle,
              opacity: isDisabled ? layout.opacityDisabled : ev.kind === 'RescueSummary' ? layout.opacitySoft : 1,
              cursor: isDisabled ? 'default' : 'pointer',
            }}
          >
            {ev.label}
          </button>
        );
      })}
      {showVolume ? (
        <button type="button" onClick={handleVolume} style={btnStyle}>
          Volumen
        </button>
      ) : null}
      <button type="button" onClick={handleMainMenu} style={{ ...btnStyle, opacity: layout.opacitySoft }}>
        Menú principal
      </button>
    </div>
  );
}

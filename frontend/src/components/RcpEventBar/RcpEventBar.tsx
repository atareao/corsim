import { useOptionalSendCommand } from '../../hooks/useRoom';
import { colors, layout, radii, spacing, typography } from '../../theme/tokens';

export interface RcpEventBarProps {
  /** Handler opcional para "Menú principal" (si se omite, no-op). */
  onMainMenu?: () => void;
  /** Handler opcional para "Volumen" (si se omite, no-op). */
  onVolume?: () => void;
}

const EVENTS = [
  { label: 'Adrenalina 1 mg', kind: 'Adrenaline' },
  { label: 'Amiodarona 300 mg', kind: 'Amiodarone' },
  { label: 'Atropina', kind: 'Atropine' },
  { label: 'Resumen de rescate', kind: 'RescueSummary' },
] as const;

/**
 * Barra de eventos RCP en modo DEA.
 * Los botones de fármacos/resumen disparan `LogEvent` vía `useSendCommand`.
 */
export function RcpEventBar({ onMainMenu, onVolume }: RcpEventBarProps) {
  const sendCommand = useOptionalSendCommand();
  const send = sendCommand ?? (async () => undefined);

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
      {EVENTS.map((ev) => (
        <button
          key={ev.kind}
          type="button"
          onClick={() => handleLogEvent(ev.kind)}
          style={{ ...btnStyle, opacity: ev.kind === 'RescueSummary' ? layout.opacitySoft : 1 }}
        >
          {ev.label}
        </button>
      ))}
      <button type="button" onClick={handleVolume} style={btnStyle}>
        Volumen
      </button>
      <button type="button" onClick={handleMainMenu} style={{ ...btnStyle, opacity: layout.opacitySoft }}>
        Menú principal
      </button>
    </div>
  );
}

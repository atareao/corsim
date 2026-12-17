import { useState, type CSSProperties } from 'react';
import { useTheme } from '../Theme/ThemeProvider';
import { Button, InputNumber } from 'antd';

import type { Accessory } from '../../generated/Accessory';
import type { ClientCommand } from '../../generated/ClientCommand';
import type { LogEntry } from '../../generated/LogEntry';
import type { Rhythm } from '../../generated/Rhythm';
import type { RoomState } from '../../generated/RoomState';
import { useOptionalRoomState, useOptionalSendCommand } from '../../hooks/useRoom';
import type { SendCommand } from '../../hooks/useRoom';

export interface InstructorControlsProps {
  /** Estado vivo de la sala; si se omite se lee del `RoomProvider`. */
  state?: RoomState | null;
  /** Registro de eventos de la sala; si se omite se lee del `RoomProvider`. */
  logs?: LogEntry[];
  /** Despacho de comandos; si se omite se lee del `RoomProvider`. */
  sendCommand?: SendCommand;
}

interface RhythmOption {
  value: Rhythm;
  label: string;
}

const RHYTHM_OPTIONS: RhythmOption[] = [
  { value: 'Sinusal', label: 'Sinusal' },
  { value: 'Fv', label: 'FV' },
  { value: 'Tv', label: 'TV' },
  { value: 'Asistolia', label: 'Asistolia' },
  { value: 'Pea', label: 'PEA' },
];

const ACCESSORY_OPTIONS: Accessory[] = ['Elect', 'Parche', 'Palas'];

/** Kinds de evento EXACTOS del backend (`store::EventKind::as_str`). */
const RESCUE_EVENT_BUTTONS: { label: string; kind: string }[] = [
  { label: 'Adrenalina 1 mg', kind: 'Adrenaline' },
  { label: 'Amiodarona 300 mg', kind: 'Amiodarone' },
  { label: 'Atropina', kind: 'Atropine' },
  { label: 'Intubación', kind: 'Intubation' },
];

export const IMPEDANCE_MIN = 0;
export const IMPEDANCE_MAX = 300;

/**
 * Superficie de control del instructor: ritmo, accesorio, impedancia del
 * paciente y registro de eventos de rescate. Las opciones activas se derivan
 * del `state` recibido (no de estado local) y se marcan con
 * `data-active`/`aria-pressed`.
 */
export function InstructorControls({ state: stateProp, logs: logsProp, sendCommand: sendProp }: InstructorControlsProps) {
  const { tokens } = useTheme();
  const { spacing } = tokens;

  /**
   * Estilo de control sobre el fondo oscuro de las tarjetas (`therapyPanel`):
   * el inactivo lleva fondo/borde/texto legibles y el activo destaca con el
   * fondo primario de antd y texto claro. Todo vía tokens (sin literales).
   */
  const CONTROL_BUTTON_STYLE_INACTIVE: CSSProperties = {
    backgroundColor: tokens.colors.controlBg,
    borderColor: tokens.colors.controlBorder,
    color: tokens.colors.controlText,
  };

  const CONTROL_BUTTON_STYLE_ACTIVE: CSSProperties = {
    backgroundColor: tokens.colors.controlBgActive,
    borderColor: tokens.colors.controlBgActive,
    color: tokens.colors.controlTextActive,
  };

  const room = useOptionalRoomState();
  const contextSend = useOptionalSendCommand();

  const state = stateProp ?? room?.state ?? null;
  const logs = logsProp ?? room?.logs ?? [];
  const sendCommand: SendCommand | undefined = sendProp ?? contextSend ?? undefined;

  // Lectura viva: el backend solo serializa `manualState` en modo Manual.
  const currentImpedance = state?.manualState?.impedanceOhm ?? null;
  // Último valor comandado con éxito: se muestra (con sufijo «(fijada)») cuando
  // no hay lectura viva, en vez de «-- Ω».
  const [lastCommandedImpedance, setLastCommandedImpedance] = useState<number | null>(null);
  const displayedImpedance = currentImpedance ?? lastCommandedImpedance;
  const isCommandedImpedanceOnly = currentImpedance === null && lastCommandedImpedance !== null;
  // Borrador de edición: se descarta automáticamente cuando el valor confirmado cambia.
  const [draft, setDraft] = useState<{ forOhm: number | null; value: number | null }>({
    forOhm: null,
    value: null,
  });
  const impedanceInput = draft.forOhm === currentImpedance ? draft.value : null;

  // Error del último envío: se muestra sin bloquear la UI (role="alert") y
  // se limpia al siguiente envío correcto.
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  const dispatch = (command: ClientCommand, onSuccess?: () => void) => {
    if (!sendCommand) return;
    void sendCommand(command)
      .then(() => {
        setDispatchError(null);
        onSuccess?.();
      })
      .catch((err: unknown) => {
        setDispatchError(err instanceof Error ? err.message : 'No se pudo enviar el comando');
      });
  };

  const handleSetImpedanceValue = (ohm: number) => {
    if (!Number.isFinite(ohm) || ohm < IMPEDANCE_MIN || ohm > IMPEDANCE_MAX) {
      return;
    }
    const rounded = Math.round(ohm);
    dispatch({ type: 'setImpedance', ohm: rounded }, () => setLastCommandedImpedance(rounded));
  };

  const sectionStyle = {
    backgroundColor: tokens.colors.therapyPanel,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.base,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: tokens.spacing.sm,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.base }}>
      {dispatchError ? (
        <p
          role="alert"
          style={{
            margin: 0,
            color: tokens.colors.alarmCritical,
            backgroundColor: tokens.colors.bannerCriticalBg,
            padding: `${tokens.spacing.xs}px ${tokens.spacing.sm}px`,
            borderRadius: tokens.radii.sm,
            fontSize: tokens.typography.fontSize.sm,
          }}
        >
          {dispatchError}
        </p>
      ) : null}
      <section style={sectionStyle} aria-label="Ritmo">
        <h2 style={{ margin: 0, fontSize: tokens.typography.fontSize.lg, color: tokens.colors.textPrimary }}>Ritmo</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
          {RHYTHM_OPTIONS.map((option) => {
            const active = state?.rhythm === option.value;
            return (
              <Button
                key={option.value}
                type={active ? 'primary' : 'default'}
                style={active ? CONTROL_BUTTON_STYLE_ACTIVE : CONTROL_BUTTON_STYLE_INACTIVE}
                aria-pressed={active}
                data-active={active ? 'true' : 'false'}
                data-testid={`rhythm-${option.value}`}
                onClick={() => dispatch({ type: 'setRhythm', rhythm: option.value })}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </section>

      <section style={sectionStyle} aria-label="Accesorio">
        <h2 style={{ margin: 0, fontSize: tokens.typography.fontSize.lg, color: tokens.colors.textPrimary }}>Accesorio</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
          {ACCESSORY_OPTIONS.map((accessory) => {
            const active = state?.accessory === accessory;
            return (
              <Button
                key={accessory}
                type={active ? 'primary' : 'default'}
                style={active ? CONTROL_BUTTON_STYLE_ACTIVE : CONTROL_BUTTON_STYLE_INACTIVE}
                aria-pressed={active}
                data-active={active ? 'true' : 'false'}
                data-testid={`accessory-${accessory}`}
                onClick={() => dispatch({ type: 'setAccessory', accessory })}
              >
                {accessory}
              </Button>
            );
          })}
        </div>
      </section>

      <section style={sectionStyle} aria-label="Impedancia">
        <h2 style={{ margin: 0, fontSize: tokens.typography.fontSize.lg, color: tokens.colors.textPrimary }}>Impedancia</h2>
        <p style={{ margin: 0, color: tokens.colors.textMuted, fontSize: tokens.typography.fontSize.sm }}>
          Valor actual:{' '}
          <span data-testid="impedance-current">
            {displayedImpedance !== null
              ? `${displayedImpedance} Ω${isCommandedImpedanceOnly ? ' (fijada)' : ''}`
              : '-- Ω'}
          </span>
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
          <InputNumber
            aria-label="Impedancia (Ω)"
            min={IMPEDANCE_MIN}
            max={IMPEDANCE_MAX}
            value={impedanceInput ?? displayedImpedance ?? undefined}
            onChange={(value) =>
              setDraft({ forOhm: currentImpedance, value: typeof value === 'number' ? value : null })
            }
          />
          <Button
            type="default"
            style={CONTROL_BUTTON_STYLE_INACTIVE}
            onClick={() => {
              if (impedanceInput !== null) {
                handleSetImpedanceValue(impedanceInput);
                setDraft({ forOhm: currentImpedance, value: null });
              }
            }}
          >
            Fijar impedancia
          </Button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
          <Button type="default" style={CONTROL_BUTTON_STYLE_INACTIVE} onClick={() => handleSetImpedanceValue(51)}>
            Normal (51)
          </Button>
          <Button type="default" style={CONTROL_BUTTON_STYLE_INACTIVE} onClick={() => handleSetImpedanceValue(250)}>
            Mala (250)
          </Button>
          <Button type="default" style={CONTROL_BUTTON_STYLE_INACTIVE} onClick={() => handleSetImpedanceValue(0)}>
            Circuito abierto (0)
          </Button>
        </div>
      </section>

      <section style={sectionStyle} aria-label="Eventos de rescate">
        <h2 style={{ margin: 0, fontSize: tokens.typography.fontSize.lg, color: tokens.colors.textPrimary }}>
          Eventos de rescate
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: tokens.spacing.sm }}>
          {RESCUE_EVENT_BUTTONS.map((button) => (
            <Button
              key={button.kind}
              type="default"
              style={CONTROL_BUTTON_STYLE_INACTIVE}
              onClick={() => dispatch({ type: 'logEvent', kind: button.kind })}
            >
              {button.label}
            </Button>
          ))}
        </div>
        <div data-testid="event-log" aria-label="Registro de eventos">
          {logs.length === 0 ? (
            <p style={{ margin: 0, color: tokens.colors.textMuted, fontSize: tokens.typography.fontSize.sm }}>
              Sin eventos registrados todavía
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: tokens.spacing.lg, color: tokens.colors.textPrimary }}>
              {logs.map((entry) => (
                <li key={String(entry.id)}>
                  <span>{entry.at}</span> — <span>{entry.kind}</span>
                  {entry.payload !== undefined && entry.payload !== null && typeof entry.payload === 'object' ? (
                    <span> {JSON.stringify(entry.payload)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

import { useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';

import type { ClientCommand } from '../../generated/ClientCommand';
import type { Role } from '../../generated/Role';
import { RoomStateContext, SendCommandContext, WaveStoreContext } from '../../hooks/useRoom';
import type { SendCommand } from '../../hooks/useRoom';
import { useRoomStream } from '../../hooks/useRoomStream';
import type { EventSourceFactory } from '../../hooks/useRoomStream';

/** `fetch` mínimo necesario para despachar comandos (inyectable en tests). */
export type FetchLike = (input: string, init?: RequestInit) => Promise<{ ok: boolean; status: number }>;

export interface RoomProviderProps {
  sessionId: string;
  /** Rol de conexión SSE/comandos. Por defecto `monitor`. */
  role?: Role;
  /** Fábrica de `EventSource` inyectable (tests); por defecto el global. */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests); por defecto el `fetch` global. */
  fetchFn?: FetchLike;
  children: ReactNode;
}

/**
 * Único propietario del stream SSE de la sala.
 * Expone el estado lento vía {@link useRoomState}, las ondas vía
 * {@link useWaves}/{@link useWaveStore} (store separado, sin re-render global)
 * y los comandos vía {@link useSendCommand} (ver `src/hooks/useRoom.ts`).
 */
export function RoomProvider({
  sessionId,
  role = 'monitor',
  eventSourceFactory,
  fetchFn,
  children,
}: RoomProviderProps) {
  const stream = useRoomStream(sessionId, role, eventSourceFactory);

  const sendCommand: SendCommand = useCallback(
    async (command: ClientCommand) => {
      const doFetch: FetchLike =
        fetchFn ?? ((input, init) => globalThis.fetch(input, init));
      const response = await doFetch(
        `/api/session/${encodeURIComponent(sessionId)}/command`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ role, command }),
        },
      );
      if (!response.ok) {
        throw new Error(`Error al enviar comando a la sala (${response.status})`);
      }
    },
    [fetchFn, role, sessionId],
  );

  // Estado lento: NO incluye ondas (evita re-render del chasis a ~100 Hz).
  const stateValue = useMemo(
    () => ({
      state: stream.state,
      logs: stream.logs,
      connection: stream.connection,
      errorMessage: stream.errorMessage,
      alarms: stream.alarms,
      alarmLimits: stream.alarmLimits,
    }),
    [stream.state, stream.logs, stream.connection, stream.errorMessage, stream.alarms, stream.alarmLimits],
  );

  return (
    <RoomStateContext.Provider value={stateValue}>
      <WaveStoreContext.Provider value={stream.waveStore}>
        <SendCommandContext.Provider value={sendCommand}>{children}</SendCommandContext.Provider>
      </WaveStoreContext.Provider>
    </RoomStateContext.Provider>
  );
}

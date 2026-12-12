import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useEffect, useState } from 'react';

import { useRoomState, useSendCommand, useWaves } from '../../hooks/useRoom';
import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../../test/fakeEventSource';
import { RoomProvider } from './RoomProvider';

function Probe() {
  const { state, connection } = useRoomState();
  const sendCommand = useSendCommand();
  const [sendError, setSendError] = useState('');
  return (
    <div>
      <span data-testid="energy">{state ? String(state.energy.joules) : 'sin-estado'}</span>
      <span data-testid="accessory">{state?.accessory ?? 'sin-estado'}</span>
      <span data-testid="charge-state">{state?.chargeState ?? 'sin-estado'}</span>
      <span data-testid="rhythm">{state?.rhythm ?? 'sin-estado'}</span>
      <span data-testid="connection">{connection}</span>
      <span data-testid="send-error">{sendError}</span>
      <button
        type="button"
        onClick={() => {
          void sendCommand({ type: 'setEnergy', joules: 150 }).catch((error: unknown) => {
            setSendError(error instanceof Error ? error.message : String(error));
          });
        }}
      >
        Energía 150
      </button>
    </div>
  );
}

describe('RoomProvider (8.3/8.5)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    vi.restoreAllMocks();
  });

  it('un evento state actualiza la UI consumida con useRoomState (8.3)', async () => {
    render(
      <RoomProvider
        sessionId="s1"
        role="monitor"
        eventSourceFactory={fakeEventSourceFactory}
        fetchFn={vi.fn(async () => ({ ok: true, status: 200 }))}
      >
        <Probe />
      </RoomProvider>,
    );

    expect(screen.getByTestId('energy')).toHaveTextContent('sin-estado');

    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Fv',
          accessory: 'Parche',
          energy: { joules: 200 },
          chargeState: 'Charged',
          timeTicks: 0,
          hrPpm: 0,
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('energy')).toHaveTextContent('200');
    });
    expect(screen.getByTestId('accessory')).toHaveTextContent('Parche');
    expect(screen.getByTestId('charge-state')).toHaveTextContent('Charged');
    expect(screen.getByTestId('rhythm')).toHaveTextContent('Fv');
  });

  it('sendCommand hace POST a /api/session/{id}/command con { role, command } (8.5)', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;

    render(
      <RoomProvider sessionId="s1" role="monitor" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn}>
        <Probe />
      </RoomProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Energía 150' }));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('/api/session/s1/command');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      role: 'monitor',
      command: { type: 'setEnergy', joules: 150 },
    });
  });

  it('useRoomState fuera del provider lanza error', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/RoomProvider/);
    consoleSpy.mockRestore();
  });
  it('sendCommand reporta error cuando fetch responde !ok (500)', async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 500 }));

    render(
      <RoomProvider sessionId="s1" role="monitor" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn}>
        <Probe />
      </RoomProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Energía 150' }));

    await waitFor(() => {
      expect(screen.getByTestId('send-error')).toHaveTextContent(/500/);
    });
  });

  it('un chunk de onda no re-renderiza a los consumidores del estado lento; solo al de ondas', async () => {
    const renders = { slow: 0, wave: 0 };

    function SlowProbe() {
      const { state } = useRoomState();
      useEffect(() => {
        renders.slow += 1;
      });
      return <span data-testid="slow-energy">{state ? String(state.energy.joules) : 'sin-estado'}</span>;
    }
    function WaveProbe() {
      const waves = useWaves();
      useEffect(() => {
        renders.wave += 1;
      });
      return <span data-testid="wave-len">{waves.ecg.length}</span>;
    }

    render(
      <RoomProvider sessionId="s1" role="monitor" eventSourceFactory={fakeEventSourceFactory}>
        <SlowProbe />
        <WaveProbe />
      </RoomProvider>,
    );

    const slowBefore = renders.slow;
    const waveBefore = renders.wave;

    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [0.1, 0.2, 0.3],
        startTick: 0,
        sampleRateHz: 100,
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('wave-len')).toHaveTextContent('3');
    });
    expect(renders.wave).toBeGreaterThan(waveBefore);
    expect(renders.slow).toBe(slowBefore);
  });

});

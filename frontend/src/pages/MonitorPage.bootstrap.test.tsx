import { StrictMode } from 'react';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeEventSourceFactory, lastFakeEventSource, resetFakeEventSources } from '../test/fakeEventSource';
import { MonitorPage } from './MonitorPage';

describe('MonitorPage bootstrap de sesión (rol monitor)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    vi.restoreAllMocks();
  });

  it('sin sessionId: crea la sesión (POST) y monta el stream con el id devuelto', async () => {
    const createSessionFn = vi.fn(async () => 'abc-123');
    render(
      <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />,
    );

    await waitFor(() => {
      expect(createSessionFn).toHaveBeenCalledTimes(1);
      expect(lastFakeEventSource().url).toBe('/api/session/abc-123/stream?role=monitor');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
  });

  it('sin sessionId y bajo StrictMode: crea la sesión una sola vez', async () => {
    const createSessionFn = vi.fn(async () => 'one-1');
    render(
      <StrictMode>
        <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </StrictMode>,
    );

    await waitFor(() => {
      expect(lastFakeEventSource().url).toBe('/api/session/one-1/stream?role=monitor');
    });
    expect(createSessionFn).toHaveBeenCalledTimes(1);
  });

  it('si la creación de sesión falla: banner de conexión degradada visible y chasis presente', async () => {
    const createSessionFn = vi.fn(async () => {
      throw new Error('boom');
    });
    render(
      <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />,
    );

    expect(await screen.findByTestId('session-bootstrap-error')).toHaveTextContent('Conexión degradada');
    expect(screen.getByText('mindray')).toBeInTheDocument();
  });

  it('con sessionId prop: no crea sesión y conecta directo con ese id', async () => {
    const createSessionFn = vi.fn(async () => 'unused');
    render(
      <MonitorPage sessionId="s9" createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />,
    );

    expect(lastFakeEventSource().url).toBe('/api/session/s9/stream?role=monitor');
    expect(createSessionFn).not.toHaveBeenCalled();
  });
});

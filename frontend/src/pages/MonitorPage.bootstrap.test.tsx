import { StrictMode } from 'react';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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
      <MemoryRouter>
        <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </MemoryRouter>,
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
      <MemoryRouter>
        <StrictMode>
          <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
        </StrictMode>
      </MemoryRouter>,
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
      <MemoryRouter>
        <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('session-bootstrap-error')).toHaveTextContent('Conexión degradada');
    expect(screen.getByText('mindray')).toBeInTheDocument();
  });

  it('con sessionId prop: no crea sesión y conecta directo con ese id', async () => {
    const createSessionFn = vi.fn(async () => 'unused');
    render(
      <MemoryRouter>
        <MonitorPage sessionId="s9" createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </MemoryRouter>,
    );

    expect(lastFakeEventSource().url).toBe('/api/session/s9/stream?role=monitor');
    expect(createSessionFn).not.toHaveBeenCalled();
  });

  it('con sesión activa expone el enlace al panel de instructor con el id de la sesión', async () => {
    const createSessionFn = vi.fn(async () => 'abc-123');
    render(
      <MemoryRouter>
        <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </MemoryRouter>,
    );
    const link = await screen.findByRole('link', { name: /instructor/i });
    expect(link).toHaveAttribute('href', '/instructor?session=abc-123');
    expect(link).toHaveTextContent(/instructor/i);
  });

  it('mientras el bootstrap de sesión está pendiente (promesa no resuelta) no muestra el enlace de instructor', async () => {
    // Promesa diferida que nunca se resuelve: el id de sesión nunca llega.
    const createSessionFn = vi.fn(() => new Promise<string>(() => undefined));
    render(
      <MemoryRouter>
        <MonitorPage createSessionFn={createSessionFn} eventSourceFactory={fakeEventSourceFactory} />
      </MemoryRouter>,
    );

    // La creación se ha solicitado, pero sin id efectivo no debe haber enlace.
    expect(createSessionFn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: /instructor/i })).not.toBeInTheDocument();
  });
});

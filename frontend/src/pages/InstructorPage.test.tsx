import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  makeFakeRoomState,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { InstructorPage } from './InstructorPage';

function summaryFetchOk() {
  return vi.fn(async (input: string) => {
    if (input.includes('/summary')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          session_id: 'sess-1',
          patient_profile: 'Adulto',
          started_at: '2026-12-12T10:00:00Z',
          ended_at: null,
          events: [{ at: '2026-12-12T10:00:00Z', kind: 'PowerOn', payload: {} }],
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  });
}

describe('InstructorPage', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    vi.restoreAllMocks();
  });

  it('sin ?session= muestra el campo para introducir el id y navega al introducirlo', async () => {
    render(
      <MemoryRouter initialEntries={['/instructor']}>
        <Routes>
          <Route path="/instructor" element={<InstructorPage eventSourceFactory={fakeEventSourceFactory} fetchFn={summaryFetchOk()} />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText('ID de sesión')).toBeInTheDocument();

    const input = screen.getByLabelText('ID de sesión');
    fireEvent.change(input, { target: { value: 'sess-9' } });
    fireEvent.click(screen.getByRole('button', { name: /entrar|unirse|abrir|conectar/i }));

    await waitFor(() => {
      expect(screen.getByTestId('instructor-connection')).toBeInTheDocument();
    });
    expect(lastFakeEventSource().url).toContain('/api/session/sess-9/stream');
    expect(lastFakeEventSource().url).toContain('role=instructor');
  });

  it('pulsar Enter en el campo de sesión navega a /instructor?session=<id>', async () => {
    render(
      <MemoryRouter initialEntries={['/instructor']}>
        <Routes>
          <Route path="/instructor" element={<InstructorPage eventSourceFactory={fakeEventSourceFactory} fetchFn={summaryFetchOk()} />} />
        </Routes>
      </MemoryRouter>,
    );

    const input = screen.getByLabelText('ID de sesión');
    fireEvent.change(input, { target: { value: '  sess-enter  ' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(screen.getByTestId('instructor-connection')).toBeInTheDocument();
    });
    expect(lastFakeEventSource().url).toContain('/api/session/sess-enter/stream');
    expect(lastFakeEventSource().url).toContain('role=instructor');
  });

  it('con ?session= se suscribe con rol instructor y muestra conexión y controles', async () => {
    render(
      <MemoryRouter initialEntries={['/instructor?session=sess-1']}>
        <Routes>
          <Route path="/instructor" element={<InstructorPage eventSourceFactory={fakeEventSourceFactory} fetchFn={summaryFetchOk()} />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('instructor-connection')).toBeInTheDocument();
    expect(lastFakeEventSource().url).toBe('/api/session/sess-1/stream?role=instructor');

    act(() => {
      lastFakeEventSource().emitState(makeFakeRoomState({ rhythm: 'Sinusal' }));
      lastFakeEventSource().emitOpen();
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'FV' })).toBeInTheDocument();
    });
    expect(screen.getByTestId('instructor-connection')).toHaveTextContent(/open|conectada|conectado/i);
  });

  it('con sesión desconocida muestra el error sin romperse (sin duplicar el mensaje)', async () => {
    render(
      <MemoryRouter initialEntries={['/instructor?session=missing']}>
        <Routes>
          <Route path="/instructor" element={<InstructorPage eventSourceFactory={fakeEventSourceFactory} fetchFn={summaryFetchOk()} />} />
        </Routes>
      </MemoryRouter>,
    );

    act(() => {
      lastFakeEventSource().emit('error', { type: 'error', message: 'Sesión desconocida' });
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Sesión desconocida');
    });
    // La app no se rompe: la superficie sigue presente.
    expect(screen.getByTestId('instructor-connection')).toBeInTheDocument();
  });
});

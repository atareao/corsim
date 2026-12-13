import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

describe('MonitorPage terapia (bloques 5-6 cableados a la sala)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    vi.restoreAllMocks();
  });

  it('la energía de −/+ se envía con setEnergy y se refleja en el área de terapia; Charge/Shock siguen chargeState', async () => {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Sinusal',
          accessory: 'Elect',
          energy: { joules: 200 },
          chargeState: 'Idle',
          timeTicks: 0,
          hrPpm: 80,
          spo2Percent: 98,
          respRpm: 16,
        },
      });
    });

    // Área de terapia visible con la energía de la sala (modo Manual por defecto).
    await waitFor(() => {
      expect(screen.getByTestId('therapy-energy')).toHaveTextContent('200');
    });
    expect(screen.getByRole('tab', { name: 'Manual' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Función Desfib/Marcap' })).toBeInTheDocument();

    // + sube un peldaño (200 -> 300), envía setEnergy y el área de terapia lo refleja.
    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalled();
    });
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1) as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      role: 'monitor',
      command: { type: 'setEnergy', joules: 300 },
    });
    expect(screen.getByTestId('therapy-energy')).toHaveTextContent('300');
    expect(screen.getByTestId('physical-energy')).toHaveTextContent('300');

    // La sala confirma el estado armado: Shock parpadea y Charge muestra Charged.
    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Fv',
          accessory: 'Elect',
          energy: { joules: 300 },
          chargeState: 'Charged',
          timeTicks: 100,
          hrPpm: 0,
          spo2Percent: 0,
          respRpm: 0,
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('shock-button')).toHaveAttribute('data-armed', 'true');
    });
    expect(screen.getByTestId('shock-button').style.animation).toContain('shock-flash');
    expect(screen.getByTestId('charge-button')).toHaveAttribute('data-charge-state', 'Charged');

    // Charge y Shock despachan sus comandos.
    fireEvent.click(screen.getByRole('button', { name: /charge/i }));
    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    fireEvent.click(screen.getByRole('button', { name: /shock/i }));
    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(3);
    });
    const [, shockInit] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1) as [string, RequestInit];
    expect(JSON.parse(shockInit.body as string)).toEqual({
      role: 'monitor',
      command: {
        type: 'shock',
        source: 'Elect',
        frontButton: true,
        leftPaddle: false,
        rightPaddle: false,
      },
    });
  });
  it('un state con accessory Parche/Palas se refleja en la barra de estado (signal-source)', async () => {
    const { factory } = makeMockUPlotFactory();
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    const emitState = (accessory: 'Parche' | 'Palas') => {
      act(() => {
        lastFakeEventSource().emit('state', {
          type: 'state',
          state: {
            rhythm: 'Sinusal',
            accessory,
            energy: { joules: 200 },
            chargeState: 'Idle',
            timeTicks: 0,
            hrPpm: 80,
            spo2Percent: 98,
            respRpm: 16,
          },
        });
      });
    };

    emitState('Parche');
    await waitFor(() => {
      expect(screen.getByTestId('signal-source')).toHaveTextContent('Parche');
      expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');
    });

    emitState('Palas');
    await waitFor(() => {
      expect(screen.getByTestId('signal-source')).toHaveTextContent('Palas');
      expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');
    });
  });

  it('la barra de estado sigue visible tras cambiar de pestaña de terapia', async () => {
    const { factory } = makeMockUPlotFactory();
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    expect(screen.getByTestId('status-bar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'DEA' }));
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'DEA' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'Marcap' }));
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Marcap' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    });
  });

});

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  makeFakeRoomState,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { _resetChargeToneState } from '../hooks/useChargeTone';
import { makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

/**
 * A1: la ETIQUETA de límites mostrada y el INDICADOR de severidad deben
 * derivarse de la MISMA fuente (`alarmView.limits`, del servidor). Con
 * límites no por defecto, la etiqueta los refleja y la severidad se
 * calcula con ellos (130 ppm con límite alto 140 NO es crítica, aunque
 * sí lo sería con el antiguo literal 120/50).
 */
describe('MonitorPage: límites de alarma desde el servidor (fuente única)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    vi.restoreAllMocks();
  });

  function renderOn() {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
  }

  it('etiqueta y severidad salen de alarmView.limits (límites no por defecto)', async () => {
    renderOn();
    act(() => {
      lastFakeEventSource().emitState(
        makeFakeRoomState({ alarmLimits: { hr: [140, 60], spo2: [99, 92], resp: [35, 10] } }),
      );
    });

    // La etiqueta de cada canal refleja los límites del servidor, no literales.
    await waitFor(() => {
      expect(screen.getByTestId('alarm-limit-high-ecg')).toHaveTextContent('140');
      expect(screen.getByTestId('alarm-limit-low-ecg')).toHaveTextContent('60');
    });
    expect(screen.getByTestId('alarm-limit-high-pleth')).toHaveTextContent('99');
    expect(screen.getByTestId('alarm-limit-low-pleth')).toHaveTextContent('92');
    expect(screen.getByTestId('alarm-limit-high-resp')).toHaveTextContent('35');
    expect(screen.getByTestId('alarm-limit-low-resp')).toHaveTextContent('10');
    expect(screen.getByTestId('status-bar')).toHaveAttribute(
      'data-alarm-limits',
      'hr:140/60 spo2:99/92 resp:35/10',
    );

    // Alarma alta de 130 ppm: con el límite del servidor (140) es warning;
    // con el antiguo literal (120/50) habría sido critical. Misma fuente.
    act(() => {
      lastFakeEventSource().emitAlarms([{ hr: { high: true, value: 130 } }]);
    });
    await waitFor(() => {
      expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-alarm', 'warning');
    });
    expect(screen.getByTestId('alarm-limit-high-ecg')).toHaveTextContent('140');
    expect(screen.getByTestId('alarm-limit-low-ecg')).toHaveTextContent('60');

    // Y con un valor que SÍ supera el límite del servidor (150 > 140):
    // severidad critical, etiqueta intacta.
    act(() => {
      lastFakeEventSource().emitAlarms([{ hr: { high: true, value: 150 } }]);
    });
    await waitFor(() => {
      expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-alarm', 'critical');
    });
    expect(screen.getByTestId('alarm-limit-high-ecg')).toHaveTextContent('140');
    expect(screen.getByTestId('alarm-limit-low-ecg')).toHaveTextContent('60');
  });
});

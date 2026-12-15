import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { _resetChargeToneState } from '../hooks/useChargeTone';
import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  makeFakeRoomState,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

interface SentCommand {
  type: string;
  frozen?: boolean;
  kind?: string;
  payload?: { focus?: string; delta?: number };
  limits?: { hr: [number, number]; spo2: [number, number]; resp: [number, number] };
}

function sentCommands(fetchFn: ReturnType<typeof vi.fn>): SentCommand[] {
  return (fetchFn.mock.calls as unknown[][]).map((c) =>
    JSON.parse((c[1] as RequestInit).body as string),
  ).map((body: { command: SentCommand }) => body.command);
}

describe('MonitorPage button-wiring (WS-1/2/3, bloqueantes reviewer)', () => {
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
    return fetchFn;
  }

  it('Congelar: fuente de verdad = state.frozen del servidor (sin optimista local)', async () => {
    const fetchFn = renderOn();
    act(() => {
      lastFakeEventSource().emitState(makeFakeRoomState({ frozen: false }));
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Congelar' })).toBeInTheDocument();
    });

    fetchFn.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Congelar' }));
    expect(sentCommands(fetchFn)).toContainEqual({ type: 'setFrozen', frozen: true });
    // Sin confirmación del servidor sigue «Congelar»: no hay verdad local.
    expect(screen.getByRole('button', { name: 'Congelar' })).toBeInTheDocument();

    act(() => {
      lastFakeEventSource().emitState(makeFakeRoomState({ frozen: true }));
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reanudar trazados' })).toBeInTheDocument();
    });
    expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-frozen', 'true');
    expect(screen.getByTestId('waveform-frozen-ecg')).toHaveTextContent('Congelado');

    fetchFn.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Reanudar trazados' }));
    expect(sentCommands(fetchFn)).toContainEqual({ type: 'setFrozen', frozen: false });
  });

  it('dial en terapia: press solo telemetría DialPress, jamás un comando de carga', () => {
    const fetchFn = renderOn();
    fetchFn.mockClear();

    fireEvent.click(screen.getByTestId('nav-dial'));

    const commands = sentCommands(fetchFn);
    expect(commands).toContainEqual({
      type: 'logEvent',
      kind: 'DialPress',
      payload: { focus: 'therapy' },
    });
    expect(commands.some((c) => c.type === 'charge')).toBe(false);
  });

  it('WS-3 menú: rotate mueve el foco DOM y press pulsa el botón enfocado', async () => {
    renderOn();
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    fireEvent.wheel(dial, { deltaY: 100 });
    fireEvent.wheel(dial, { deltaY: 100 });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Prueba usuario' }));

    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('user-test-modal')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('main-menu-panel')).not.toBeInTheDocument();
  });

  it('WS-3 alarmLimits: rotate ajusta el input enfocado y press confirma (sin carga)', async () => {
    const fetchFn = renderOn();
    act(() => {
      lastFakeEventSource().emitState(makeFakeRoomState());
    });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    // Navegar con el dial hasta «Límites» (sin asumir el índice: gira hasta enfocarlo).
    const dial = screen.getByTestId('nav-dial');
    const limites = screen.getByRole('button', { name: 'Límites' });
    for (let i = 0; i < 12 && document.activeElement !== limites; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(limites);

    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('alarm-limits-modal')).toBeInTheDocument();
    });

    const hrHigh = screen.getByLabelText(/FC alta/) as HTMLInputElement;
    hrHigh.focus();
    fetchFn.mockClear();
    fireEvent.wheel(dial, { deltaY: 100 });
    expect(hrHigh).toHaveValue(121);

    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.queryByTestId('alarm-limits-modal')).not.toBeInTheDocument();
    });

    const commands = sentCommands(fetchFn);
    expect(commands).toContainEqual({
      type: 'logEvent',
      kind: 'DialRotate',
      payload: { focus: 'alarmLimits', delta: 1 },
    });
    expect(commands).toContainEqual({
      type: 'setAlarmLimits',
      limits: { hr: [121, 50], spo2: [100, 90], resp: [30, 8] },
    });
    expect(commands).toContainEqual({
      type: 'logEvent',
      kind: 'DialPress',
      payload: { focus: 'alarmLimits' },
    });
    expect(commands.some((c) => c.type === 'charge')).toBe(false);
  });
});

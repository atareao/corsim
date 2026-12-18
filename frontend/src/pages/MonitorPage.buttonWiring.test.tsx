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

  it('Gestión pacientes: abre modal y selecciona perfil Neon. (comando enviado)', async () => {
    const fetchFn = renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Gestión pacientes' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('patient-management-modal')).toBeInTheDocument();
    });

    fetchFn.mockClear();
    fireEvent.click(screen.getByTestId('patient-option-Neonate'));
    await waitFor(() => {
      expect(screen.queryByTestId('patient-management-modal')).not.toBeInTheDocument();
    });

    const commands = sentCommands(fetchFn);
    expect(commands).toContainEqual({ type: 'setPatientProfile', profile: 'Neonate' });
  });

  it('SI: pausa alarmas (banner «Alarmas pausadas») y Rest. alarma reactiva', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'SI' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);

    await waitFor(() => {
      expect(screen.getByText('Alarmas pausadas')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Rest. alarma' }));
    await waitFor(() => {
      expect(screen.queryByText('Alarmas pausadas')).not.toBeInTheDocument();
    });
  });

  it('Brillo: abre modal y el filtro brightness usa ratio (no porcentaje crudo)', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Brillo' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('brightness-modal')).toBeInTheDocument();
    });

    const slider = screen.getByRole('slider');
    // 50% -> ratio mapeado 0.20-1.00: 0.2 + 0.5*0.8 = 0.6 (jsdom normaliza .60 a .6)
    fireEvent.change(slider, { target: { value: '50' } });
    await waitFor(() => {
      const content = screen.getByTestId('touchscreen-content');
      expect(content.style.filter).toContain('brightness(0.6)');
      expect(content.style.filter).not.toContain('brightness(50)');
    });

    // Auto = sin filtro de brillo
    fireEvent.click(screen.getByLabelText('Brillo automático'));
    await waitFor(() => {
      const content = screen.getByTestId('touchscreen-content');
      expect(content.style.filter).not.toContain('brightness(');
    });
  });

  it('Contraste alto: aplica/quita filtro de contraste (ratio)', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Contraste alto' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('contrast-modal')).toBeInTheDocument();
    });

    // Activar alto contraste (radio "Alto contraste")
    fireEvent.click(screen.getByLabelText('Alto contraste'));
    await waitFor(() => {
      const content = screen.getByTestId('touchscreen-content');
      expect(content.style.filter).toContain('contrast(1.35)');
    });

    // Volver a color completo
    fireEvent.click(screen.getByLabelText('Color completo'));
    await waitFor(() => {
      const content = screen.getByTestId('touchscreen-content');
      expect(content.style.filter).not.toContain('contrast(');
    });
  });

  it('Ajuste de pantalla: abre ScreenSetupModal', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Ajuste de pantalla' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('screen-setup-modal')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('screen-setup-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('screen-setup-modal')).not.toBeInTheDocument();
    });
  });

  it('Ajuste de pantalla: desactivar rejilla afecta el render de trazas', async () => {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Ajuste de pantalla' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('screen-setup-modal')).toBeInTheDocument();
    });

    // Desactivar la opción "Mostrar rejilla"
    const gridCheckbox = screen.getByRole('checkbox', { name: 'Mostrar rejilla' }) as HTMLInputElement;
    expect(gridCheckbox.checked).toBe(true);
    fireEvent.click(gridCheckbox);
    await waitFor(() => {
      expect(gridCheckbox.checked).toBe(false);
    });

    // Verificar que el mock uPlot factory recibió la configuración sin grid
    // (cada render de trazas tras cambiar screenSetup.grid recreará el plot)
    await waitFor(() => {
      const lastCall = factory.mock.calls.at(-1)?.[0];
      expect(lastCall).toBeTruthy();
      const axes = lastCall?.axes as Array<{ show?: boolean; grid?: { show?: boolean } }>;
      const gridDisabled =
        (axes?.[0]?.show === false && axes?.[1]?.show === false) ||
        (axes?.[0]?.grid?.show === false);
      expect(gridDisabled).toBe(true);
    });
  });

  it('Resumen de rescate (Manual): abre el panel de resumen', async () => {
    const { factory } = makeMockUPlotFactory();
    const summaryPayload = {
      session_id: 's1',
      started_at: null,
      duration_seconds: 0,
      events: [{ at: '00:00', kind: 'PowerOn', payload: {} }],
    };
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => summaryPayload }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    // Abrir panel de terapia para que aparezca la RCP Event Bar con el botón de Resumen de rescate
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    act(() => {
      lastFakeEventSource().emitState(makeFakeRoomState({ therapyMode: 'manual' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    });

    // El botón "Resumen de rescate" está en la RCP Event Bar
    const rescueButton = screen.getByText('Resumen de rescate');
    fireEvent.click(rescueButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Resumen de rescate' })).toBeInTheDocument();
    });
    expect(screen.getByTestId('rescue-summary-table')).toBeInTheDocument();
  });

  it('Tend. tabulares: abre modal de tendencias tabulares', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Tend. tabulares' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('tabular-trends-modal')).toBeInTheDocument();
    });
  });

  it('Tend. gráficas: abre modal de tendencias gráficas', async () => {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Tend. gráficas' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('graphical-trends-modal')).toBeInTheDocument();
    });
  });

  it('Eventos: abre modal de eventos', async () => {
    const { factory } = makeMockUPlotFactory();
    const summaryPayload = {
      session_id: 's1',
      started_at: '2026-01-15T10:00:00Z',
      duration_seconds: 120,
      events: [{ at: '2026-01-15T10:01:00Z', kind: 'PowerOn', payload: {} }],
    };
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => summaryPayload }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Eventos' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('events-modal')).toBeInTheDocument();
    });
  });

  it('Desig. integra.: abre modal de Full Disclosure', async () => {
    const { factory } = makeMockUPlotFactory();
    const summaryPayload = {
      session_id: 's1',
      started_at: '2026-01-15T10:00:00Z',
      duration_seconds: 120,
      events: [{ at: '2026-01-15T10:01:00Z', kind: 'PowerOn', payload: {} }],
    };
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => summaryPayload }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Desig. integra.' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('full-disclosure-modal')).toBeInTheDocument();
    });
  });

  it('Estadísticas arrit.: abre modal de Estadísticas arritmias', async () => {
    const { factory } = makeMockUPlotFactory();
    const summaryPayload = {
      session_id: 's1',
      started_at: '2026-01-15T10:00:00Z',
      duration_seconds: 120,
      events: [{ at: '2026-01-15T10:01:00Z', kind: 'PowerOn', payload: {} }],
    };
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => summaryPayload }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const dial = screen.getByTestId('nav-dial');
    const target = screen.getByRole('button', { name: 'Estadísticas arrit.' });
    for (let i = 0; i < 20 && document.activeElement !== target; i += 1) {
      fireEvent.wheel(dial, { deltaY: 100 });
    }
    expect(document.activeElement).toBe(target);
    fireEvent.click(dial);
    await waitFor(() => {
      expect(screen.getByTestId('arrhythmia-stats-modal')).toBeInTheDocument();
    });
  });

  it('ECG 12 deriv. abre el modal y se cierra', async () => {
    renderOn();
    act(() => { lastFakeEventSource().emitState(makeFakeRoomState()); });
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });

    const ecg12 = screen.getByRole('button', { name: 'ECG 12 deriv.' });
    expect(ecg12).not.toBeDisabled();
    fireEvent.click(ecg12);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'ECG 12 derivaciones' })).toBeInTheDocument();
    });
    // El menú se cierra al abrir el modal (patrón existente).
    expect(screen.queryByTestId('main-menu-panel')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('ecg12-close'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'ECG 12 derivaciones' })).not.toBeInTheDocument();
    });
  });
});

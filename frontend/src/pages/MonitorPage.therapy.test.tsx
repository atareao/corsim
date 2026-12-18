import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_ALARM_LIMITS,
  fakeEventSourceFactory,
  lastFakeEventSource,
  makeFakeRoomState,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { _resetChargeToneState } from '../hooks/useChargeTone';
import { makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

describe('MonitorPage terapia (bloques 5-6 cableados a la sala)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    vi.restoreAllMocks();
  });

  it('la energía de −/+ se envía con setEnergy y se refleja en el área de terapia; Charge/Shock siguen chargeState', async () => {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));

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

    // + sube un peldaño (200 -> 300, escalera D30 del manual), envía energía y ambos selectores la reflejan.
    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalled();
    });
    const bodies = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) =>
      JSON.parse((c[1] as RequestInit).body as string),
    );
    expect(bodies.some((b: { command: { type: string; joules?: number } }) => b.command.type === 'setEnergy' && b.command.joules === 300)).toBe(true);
    expect(screen.getByTestId('therapy-energy')).toHaveTextContent('300');
    expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '300');

    // La sala confirma el estado armado: Shock parpadea y Charge muestra Charged.
    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Fv',
          accessory: 'Elect',
          energy: { joules: 360 },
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
    fireEvent.click(screen.getByTestId('charge-button'));
    await waitFor(() => {
      // 2 llamadas de energía (setEnergy + setManualEnergy) + 1 de carga.
      expect((fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    fireEvent.click(screen.getByTestId('shock-button'));
    await waitFor(() => {
      expect((fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThanOrEqual(4);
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
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    expect(screen.getByTestId('status-bar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Manual' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'Marcap' }));
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Marcap' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'DEA' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    });
  });

});


describe('MonitorPage flujos terapia Fase 7 (bloque 8.2)', () => {
  class MockOscillatorNode {
    type = 'sine';
    frequency = { value: 440, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() };
    connect = vi.fn();
    disconnect = vi.fn();
    start = vi.fn();
    stop = vi.fn();
  }
  class MockGainNode {
    gain = { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() };
    connect = vi.fn();
    disconnect = vi.fn();
  }
  class MockAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => { this.state = 'running'; });
    createOscillator = vi.fn(() => new MockOscillatorNode());
    createGain = vi.fn(() => new MockGainNode());
  }
  let mockCtx: MockAudioContext;

  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
    vi.restoreAllMocks();
  });

  function setupAudio() {
    _resetChargeToneState();
    mockCtx = new MockAudioContext();
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = class {
      constructor() {
        return mockCtx;
      }
    } as unknown as typeof AudioContext;
    return mockCtx;
  }

  function renderOn() {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(<MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} />);
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    return { fetchFn };
  }

  function emitState(state: ReturnType<typeof makeFakeRoomState>) {
    act(() => {
      lastFakeEventSource().emitState(state);
    });
  }

  it('flujo DEA: análisis → shock aconsejado → shock → contador', async () => {
    const { fetchFn } = renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'padsConnect', shockCount: 0, isShockable: false },
      manualState: null,
    }));
    await waitFor(() => expect(screen.getByTestId('dea-panel')).toBeInTheDocument());
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Aplique parches.');

    fireEvent.click(screen.getByRole('button', { name: 'Analizar ritmo' }));
    await waitFor(() => expect(fetchFn).toHaveBeenCalled());
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1) as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ role: 'monitor', command: { type: 'deaStartAnalysis' } });

    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'analyzing', shockCount: 0, isShockable: true },
      manualState: null,
    }));
    await waitFor(() => expect(screen.getByTestId('dea-state-text').textContent).toBe('Analizando. No toque al paciente.'));

    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'armed', shockCount: 0, isShockable: true },
      manualState: null,
    }));
    await waitFor(() => expect(screen.getByTestId('dea-state-text').textContent).toBe('No toque al paciente. Pulse «Shock».'));
    expect(screen.getByTestId('dea-shock-count')).toHaveTextContent('0');

    fireEvent.click(screen.getByTestId('dea-shock-button'));

    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'delivered', shockCount: 1, isShockable: true },
      manualState: null,
    }));
    await waitFor(() => expect(screen.getByTestId('dea-shock-count')).toHaveTextContent('1'));
  });

  it('Manual: Charge inicia tono y Shock reproduce beep (synced)', async () => {
    const ctx = setupAudio();
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'idle', sync: true, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-panel')).toBeInTheDocument());
    expect(screen.getByTestId('manual-sync-state')).toHaveTextContent('Sincronizado');

    fireEvent.click(screen.getByTestId('manual-charge-button'));
    expect(ctx.createOscillator).toHaveBeenCalled(); // tono de carga

    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'armed', sync: true, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-shock-button')).toHaveAttribute('data-armed', 'true'));

    const callsBefore = ctx.createOscillator.mock.calls.length;
    fireEvent.click(screen.getByTestId('manual-shock-button'));
    expect(ctx.createOscillator.mock.calls.length).toBeGreaterThan(callsBefore); // beep shock
  });

  it('Manual unsynced: muestra No sincronizado y Shock disponible', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 150, chargeState: 'charged', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-panel')).toBeInTheDocument());
    expect(screen.getByTestId('manual-sync-state')).toHaveTextContent('No sincronizado');
    expect(screen.getByTestId('manual-ready')).toHaveTextContent('LISTO');
  });

  it('regla palas: Shock frontal deshabilitado y no despacha comando', async () => {
    const { fetchFn } = renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      accessory: 'Palas',
      manualState: { energyJ: 200, chargeState: 'armed', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-panel')).toBeInTheDocument());
    const physicalShock = screen.getByTestId('shock-button');
    expect(physicalShock).toBeDisabled();
    expect(physicalShock).toHaveAttribute('data-paddles-rule', 'true');

    fireEvent.click(physicalShock);
    // no debe haberse enviado ningún comando shock
    const bodies = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));
    expect(bodies.some((b: { command: { type: string } }) => b.command.type === 'shock')).toBe(false);
  });

  it('Pacer: muestra aviso electrodos y refleja spikes en el canvas ECG', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'pacer',
      accessory: 'Parche',
      pacerState: { mode: 'Demanda', ratePpm: 70, outputMa: 30, enabled: true, capture: false, ecgElectrodesWarning: true },
      manualState: null,
    }));
    await waitFor(() => expect(screen.getByTestId('pacer-panel')).toBeInTheDocument());
    expect(screen.getByTestId('pacer-electrodes-warning')).toHaveTextContent('Aplique electrodos ECG');

    act(() => {
      lastFakeEventSource().emitWaveChunk({
        ecg: [0, 1, 0, 1, 0],
        pacingSpikes: [0, 5, 0, 5, 0],
        rWaveMarks: [false, true, false, true, false],
        startTick: 0,
        sampleRateHz: 100,
      });
    });
    await waitFor(() => {
      expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-pacing-count', '2');
    });
  });


  it('Sync Manual activo + rWaveMarks en waveChunk -> overlay/count visible en MonitorPage', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'idle', sync: true, impedanceOhm: 51 },
    }));
    act(() => {
      lastFakeEventSource().emitWaveChunk({
        ecg: [0, 1, 0, 1, 0],
        rWaveMarks: [false, true, false, true, false],
        pacingSpikes: [0, 0, 0, 0, 0],
        startTick: 0,
        sampleRateHz: 100,
      });
    });
    await waitFor(() => {
      const row = screen.getByTestId('waveform-row-ecg');
      expect(row).toHaveAttribute('data-sync', 'true');
      expect(row).toHaveAttribute('data-rwave-count', '2');
    });
  });

  it('flujo DEA muestra shockAdvised y noShockAdvised en integración', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'shockAdvised', shockCount: 0, isShockable: true },
      manualState: null,
    }));
    await waitFor(() => {
      expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga recomendada.');
    });

    emitState(makeFakeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'noShockAdvised', shockCount: 0, isShockable: false },
      manualState: null,
    }));
    await waitFor(() => {
      expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga no recomendada.');
    });
  });

  it('CPM y ciclo 2:00 cableados en modo Manual (110 cpm, timer 2:00)', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => {
      expect(screen.getByTestId('cpm-gauge')).toHaveTextContent('110');
      expect(screen.getByTestId('manual-cycle-timer')).toHaveTextContent('2:00');
    });
  });

  it('ida y vuelta energía: físico -> manual y manual -> físico (escalera D30 única)', async () => {
    const { fetchFn } = renderOn();
    emitState(makeFakeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-panel')).toBeInTheDocument());

    // físico + : 200 -> 300 (escalera D30 manual), el selector manual lo refleja
    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));
    await waitFor(() => {
      expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '300');
      expect(screen.getByTestId('therapy-energy')).toHaveTextContent('300');
    });

    // selector manual a 150 J, la botonería física lo refleja
    fireEvent.change(screen.getByTestId('manual-energy-select'), { target: { value: '150' } });
    await waitFor(() => {
      expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '150');
      expect(screen.getByTestId('therapy-energy')).toHaveTextContent('150');
    });
    expect((fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(0);
  });
  it('Caso 2: la energía del servidor manda al cambiar categoría/SYNC (descarta optimista)', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      patientProfile: 'Adult',
      energy: { joules: 200 },
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => expect(screen.getByTestId('manual-panel')).toBeInTheDocument());
    expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '200');

    // Optimista local: + sube a 300 antes de que confirme el servidor.
    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));
    await waitFor(() => expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '300'));

    // El servidor cambia a Pediátrico (defecto 100 J): el optimista se descarta.
    emitState(makeFakeRoomState({
      patientProfile: 'Pediatric',
      energy: { joules: 100 },
      manualState: { energyJ: 100, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    }));
    await waitFor(() => {
      expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '100');
      expect(screen.getByTestId('therapy-energy')).toHaveTextContent('100');
      expect(screen.getByTestId('patient-profile')).toHaveAttribute('data-profile', 'Pediatric');
      expect(screen.getByTestId('patient-profile')).toHaveTextContent('Ped.');
    });

    // SYNC pediátrico: el servidor impone 25 J.
    emitState(makeFakeRoomState({
      patientProfile: 'Pediatric',
      energy: { joules: 25 },
      manualState: { energyJ: 25, chargeState: 'idle', sync: true, impedanceOhm: 51 },
    }));
    await waitFor(() => {
      expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '25');
      expect(screen.getByTestId('therapy-energy')).toHaveTextContent('25');
    });
  });

  it('alarma HR crítica real del servidor → banner rojo + indicador HR marcado; límites desde servidor', async () => {
    renderOn();
    emitState(makeFakeRoomState({
      alarmLimits: { hr: [120, 50], spo2: [100, 90], resp: [30, 8] },
    }));
    act(() => {
      lastFakeEventSource().emitAlarms([{ hr: { high: true, value: 150 } }]);
    });
    await waitFor(() => {
      const banner = screen.getByTestId('alert-banner');
      expect(banner).toHaveAttribute('data-alert', 'critical');
      expect(banner).toHaveTextContent('FC');
    });
    // Indicador por canal en el vital ECG/HR (no solo color: texto/etiqueta).
    expect(screen.getByTestId('vital-alarm-ecg')).toHaveTextContent('FC alta');
    expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-alarm', 'critical');
    // límites del servidor expuestos (no hardcoded) en status bar
    expect(screen.getByTestId('status-bar')).toHaveAttribute('data-alarm-limits', 'hr:120/50 spo2:100/90 resp:30/8');
    expect(DEFAULT_ALARM_LIMITS.hr).toEqual([120, 50]);
  });
});

describe('MonitorPage vertical (issue #17): 3 trazados legibles + DEA completo', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('portrait con DEA abierto: ECG/Plet/Resp ceden espacio con flex y panel de terapia visible', () => {
    const mql = {
      matches: true,
      media: '(orientation: portrait)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    };
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(<MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} />);

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    // las 3 filas ceden altura vía flex (base 0, minHeight 0); la altura
    // legible en portrait la garantiza el min-height del contenedor.
    for (const ch of ['ecg', 'pleth', 'resp']) {
      const row = screen.getByTestId(`waveform-row-${ch}`);
      expect(row.style.flex, ch).toContain('1 1 0');
      expect(row.style.minHeight, ch).toBe('0px');
    }
    // área de trazados con min-height por token (no 0px pelado)
    expect(screen.getByTestId('waveforms-area').style.minHeight).not.toBe('0px');
    expect(screen.getByTestId('waveforms-area').style.minHeight).toContain('px');

    // panel DEA completo y visible, fila de fármacos presente
    expect(screen.getByTestId('therapy-panel')).toBeInTheDocument();
    expect(screen.getByTestId('therapy-panel').style.overflow).toBe('visible');
    expect(screen.getByTestId('rcp-event-bar')).toBeInTheDocument();
    expect(screen.getByText('Adrenalina 1 mg')).toBeInTheDocument();

    // dock físico en rejilla compacta
    expect(screen.getByTestId('physical-panel').style.display).toBe('grid');
  });
});

describe('MonitorPage landscape (P0 visual-fidelity): panel de terapia visible', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('panel abierto ocupa franja inferior (minHeight > 0) y las trazas ceden espacio', async () => {
    const mql = {
      matches: false,
      media: '(orientation: portrait)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    };
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    // panel abierto: contenido del modo activo visible
    const therapyArea = screen.getByTestId('therapy-area');
    expect(therapyArea).toHaveAttribute('data-open', 'true');
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();

    // el contenedor de terapia NO colapsa a 0: reserva franja inferior
    expect(therapyArea.style.minHeight).not.toBe('0px');
    expect(therapyArea.style.minHeight).not.toBe('0');
    expect(therapyArea.style.minHeight).toContain('clamp(');
    expect(Number(therapyArea.style.minHeight.match(/\d+/)?.[0])).toBeGreaterThan(0);

    // las trazas ceden espacio (flex column: grow+shrink, base 0, minHeight 0)
    for (const ch of ['ecg', 'pleth', 'resp']) {
      const row = screen.getByTestId(`waveform-row-${ch}`);
      expect(row.style.flex, ch).toContain('1 1 0');
      expect(row.style.minHeight, ch).toBe('0px');
    }
  });

  it('panel cerrado: las trazas recuperan el alto (sin reserva de terapia)', async () => {
    const mql = {
      matches: false,
      media: '(orientation: portrait)',
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    };
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql));
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    // panel cerrado por defecto
    const therapyArea = screen.getByTestId('therapy-area');
    expect(therapyArea).toHaveAttribute('data-open', 'false');
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();

    // sin panel abierto no se fuerza la franja de terapia (solo acciones rápidas)
    expect(therapyArea.style.minHeight).toBe('0px');
  });

  it('acciones rápidas: «Menú princip» abre el panel de menú principal y «Registro Rescate» abre el registro', async () => {
    const { factory } = makeMockUPlotFactory();
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
    render(
      <MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} fetchFn={fetchFn} uPlotFactory={factory} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    // Sin menú abierto no debe existir la capa overlay (no bloquea la pantalla táctil).
    expect(screen.queryByTestId('touchscreen-overlay')).not.toBeInTheDocument();

    // Menú principal: aparece el panel y la X lo cierra.
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    await waitFor(() => {
      expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('rescue-record-modal')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('main-menu-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('main-menu-panel')).not.toBeInTheDocument();
    });

    // Registro Rescate: aparece el modal y «Guardar» lo cierra.
    fireEvent.click(screen.getByRole('button', { name: 'Registro Rescate' }));
    await waitFor(() => {
      expect(screen.getByTestId('rescue-record-modal')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('main-menu-panel')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => {
      expect(screen.queryByTestId('rescue-record-modal')).not.toBeInTheDocument();
    });
  });
});

describe('MonitorPage Registro Rescate (conexión)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    _resetChargeToneState();
    vi.restoreAllMocks();
  });

  it('conecta Registro Rescate: fármaco, constantes vitales e imprimir', async () => {
    const { factory } = makeMockUPlotFactory();
    const summary = {
      session_id: 's1',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T10:00:00Z',
      ended_at: null,
      events: [],
    };
    const fetchFn = vi.fn(async (input: string) => {
      if (input.includes('/summary')) {
        return { ok: true, status: 200, json: async () => summary };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });

    render(
      <MonitorPage
        sessionId="s1"
        eventSourceFactory={fakeEventSourceFactory}
        fetchFn={fetchFn}
        uPlotFactory={factory}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registro Rescate' }));

    await waitFor(() => {
      expect(screen.getByTestId('rescue-record-modal')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Adrenalina 1 mg' }));
    await waitFor(() => {
      const commandCalls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
        String(c[0]).includes('/command'),
      );
      expect(
        commandCalls.some((c) => {
          const body = JSON.parse((c[1] as RequestInit).body as string);
          return body.command?.type === 'logEvent' && body.command?.kind === 'Adrenaline';
        }),
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Registro de constantes vitales' }));
    await waitFor(() => {
      const commandCalls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((c) =>
        String(c[0]).includes('/command'),
      );
      expect(
        commandCalls.some((c) => {
          const body = JSON.parse((c[1] as RequestInit).body as string);
          const cmd = body.command;
          return (
            cmd?.type === 'logEvent' &&
            cmd?.kind === 'VitalsSnapshot' &&
            cmd?.payload &&
            'fc' in cmd.payload &&
            'spo2' in cmd.payload &&
            'fr' in cmd.payload
          );
        }),
      ).toBe(true);
    });

    const modal = screen.getByTestId('rescue-record-modal');
    fireEvent.click(within(modal).getByRole('button', { name: 'Imprimir' }));
    await waitFor(() => {
      expect(screen.getByTestId('print-modal')).toBeInTheDocument();
    });
  });
});

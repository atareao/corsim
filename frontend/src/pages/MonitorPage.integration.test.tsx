import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { lastSetData, makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

describe('MonitorPage integración: poweredOn y ritmo (bloques 5-6-7)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
    vi.restoreAllMocks();
  });

  // Test 1: Power off → WaveformCanvas reciben poweredOn=false y dibujan vacío
  it('al apagar (Power), los WaveformCanvas reciben poweredOn=false y limpian trazados', async () => {
    const { factory, instances } = makeMockUPlotFactory();
    render(<MonitorPage sessionId="s1" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />);

    // Encender
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    // Esperar a que los canvas aparezcan
    await waitFor(() => {
      expect(screen.getByTestId('waveform-ecg')).toBeInTheDocument();
      expect(screen.getByTestId('waveform-pleth')).toBeInTheDocument();
      expect(screen.getByTestId('waveform-resp')).toBeInTheDocument();
    });

    // Emitir state inicial con ritmo normal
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

    await waitFor(() => {
      expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    });

    // Los canvas deberían haberse creado con poweredOn=true
    expect(instances).toHaveLength(3);

    // Emitir wave chunk para generar datos
    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [1, 2, 3],
        pleth: [0.5, 0.6],
        resp: [0.1, 0.2],
        startTick: 0,
        sampleRateHz: 100,
      });
    });

    // Verificar que se han recibido datos
    const ecgData = lastSetData(instances[0]);
    expect(ecgData).toBeDefined();
    expect(ecgData?.[1]).toEqual([1, 2, 3]);

    // Apagar
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    // Los WaveformCanvas se desmontan al apagar
    await waitFor(() => {
      expect(screen.queryByTestId('waveform-ecg')).not.toBeInTheDocument();
      expect(screen.queryByTestId('waveform-pleth')).not.toBeInTheDocument();
      expect(screen.queryByTestId('waveform-resp')).not.toBeInTheDocument();
    });
  });

  // Test 2: Asistolia → línea base plana en ECG y Plet
  it('al recibir state con rhythm="Asistolia", ECG y Plet dibujan línea base plana', async () => {
    const { factory, instances } = makeMockUPlotFactory();
    render(<MonitorPage sessionId="s2" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />);

    // Encender
    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    await waitFor(() => {
      expect(screen.getByTestId('waveform-ecg')).toBeInTheDocument();
    });

    // Emitir state con Asistolia
    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Asistolia',
          accessory: 'Elect',
          energy: { joules: 200 },
          chargeState: 'Idle',
          timeTicks: 0,
          hrPpm: 0,
          spo2Percent: 0,
          respRpm: 0,
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    });

    // Emitir wave chunk con datos de ECG (que deberían aplanarse por Asistolia)
    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [1, -2, 3, 0.5, -1],
        pleth: [0.9, 0.8, 0.7],
        resp: [0.1, 0.2, 0.3],
        startTick: 100,
        sampleRateHz: 100,
      });
    });

    // Verificar que ECG (instancia 0) recibió datos planos (ceros) - 5 muestras aplanadas
    const ecgData = lastSetData(instances[0]);
    expect(ecgData).toBeDefined();
    expect(ecgData?.[1]).toEqual([0, 0, 0, 0, 0]);

    // Verificar que Plet (instancia 1) recibió datos planos (ceros) - 3 muestras aplanadas
    const plethData = lastSetData(instances[1]);
    expect(plethData).toBeDefined();
    expect(plethData?.[1]).toEqual([0, 0, 0]);

    // Verificar que Resp (instancia 2) NO se aplana (mantiene valores)
    const respData = lastSetData(instances[2]);
    expect(respData).toBeDefined();
    expect(respData?.[1]).toEqual([0.1, 0.2, 0.3]);
  });

  // Test 3: Cambio de ritmo de Sinusal a Asistolia en caliente
  it('cambio de ritmo a Asistolia aplana ECG/Plet sin recargar página', async () => {
    const { factory, instances } = makeMockUPlotFactory();
    render(<MonitorPage sessionId="s3" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />);

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    await waitFor(() => {
      expect(screen.getByTestId('waveform-ecg')).toBeInTheDocument();
    });

    // Estado inicial: Sinusal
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

    // Wave con Sinusal (3 muestras ECG, 2 Plet, 2 Resp)
    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [1, 0.5, -0.5],
        pleth: [0.9, 0.8],
        resp: [0.1, 0.2],
        startTick: 0,
        sampleRateHz: 100,
      });
    });

    let ecgData = lastSetData(instances[0]);
    expect(ecgData?.[1]).toEqual([1, 0.5, -0.5]);

    // Cambio a Asistolia
    act(() => {
      lastFakeEventSource().emit('state', {
        type: 'state',
        state: {
          rhythm: 'Asistolia',
          accessory: 'Elect',
          energy: { joules: 200 },
          chargeState: 'Idle',
          timeTicks: 100,
          hrPpm: 0,
          spo2Percent: 0,
          respRpm: 0,
        },
      });
    });

    // Nuevo wave chunk con Asistolia (3 muestras ECG, 2 Plet, 2 Resp)
    // El buffer acumula: 3 + 3 = 6 ECG, 2 + 2 = 4 Plet, 2 + 2 = 4 Resp
    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [1, -2, 3],
        pleth: [0.9, 0.8],
        resp: [0.1, 0.2],
        startTick: 200,
        sampleRateHz: 100,
      });
    });

    // ECG debe estar plano (6 muestras = 3 previas + 3 nuevas, todas aplanadas)
    ecgData = lastSetData(instances[0]);
    expect(ecgData?.[1]).toEqual([0, 0, 0, 0, 0, 0]);

    // Plet debe estar plano (4 muestras aplanadas)
    const plethData = lastSetData(instances[1]);
    expect(plethData?.[1]).toEqual([0, 0, 0, 0]);

    // Resp NO plano (mantiene 4 muestras)
    const respData = lastSetData(instances[2]);
    expect(respData?.[1]).toEqual([0.1, 0.2, 0.1, 0.2]);
  });
});
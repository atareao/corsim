import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { GraphicalTrendsModal } from './GraphicalTrendsModal';
import type { VitalsSample } from '../../hooks/useVitalsBuffer';
import type { UPlotFactory, UPlotAlignedData } from '../../hooks/useUplot';

// Mock useTheme
vi.mock('../Theme/ThemeProvider', () => ({
  useTheme: vi.fn(),
}));

const mockUseTheme = useTheme as ReturnType<typeof vi.fn>;

// Mock uPlot factory - properly typed with UPlotFactory
interface MockUPlotInstance {
  setData: ReturnType<typeof vi.fn<(data: UPlotAlignedData) => void>>;
  setSize: ReturnType<typeof vi.fn<(size: { width: number; height: number }) => void>>;
  destroy: ReturnType<typeof vi.fn<() => void>>;
}

function createMockUPlotInstance(): MockUPlotInstance {
  return {
    setData: vi.fn<(data: UPlotAlignedData) => void>(),
    setSize: vi.fn<(size: { width: number; height: number }) => void>(),
    destroy: vi.fn<() => void>(),
  };
}

const mockUPlotFactory = vi.fn<UPlotFactory>(() => createMockUPlotInstance());

function makeTokens() {
  return {
    colors: {
      screenBackground: '#05080d',
      textPrimary: '#e8eef5',
      textMuted: '#8fa3b8',
      buttonFace: '#3a3f47',
      buttonText: '#f2f5f8',
      controlBorder: '#8fa3b8',
      ecg: '#39ff88',
      spo2: '#37d6e0',
      resp: '#ffe14d',
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 24, xl: 32, base: 16 },
    typography: {
      fontFamily: 'system-ui, sans-serif',
      fontSize: { xs: 12, sm: 14, base: 16, lg: 20, xl: 24 },
      fontWeight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
    },
    radii: { sm: 4, md: 8, lg: 16 },
    layout: {
      waveformWidth: 800,
      waveformRowHeightEcg: 110,
      waveformRowHeightPleth: 52,
      waveformRowHeightResp: 64,
    },
    responsive: { minTouchTarget: 44 },
  };
}

function renderModal(
  samples: VitalsSample[],
  windowMs: number = 5 * 60 * 1000,
  now: number = Date.now(),
  onClose = vi.fn(),
  onWindowChange = vi.fn()
) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });
  mockUPlotFactory.mockClear();

  return render(
    <GraphicalTrendsModal
      samples={samples}
      windowMs={windowMs}
      onClose={onClose}
      onWindowChange={onWindowChange}
      uPlotFactory={mockUPlotFactory}
      now={now}
    />
  );
}

describe('GraphicalTrendsModal (§18.6)', () => {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(baseTime);
    mockUPlotFactory.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.clearAllMocks();
  });

  it('renderiza el modal con título "Tend. gráficas"', () => {
    const samples: VitalsSample[] = [];
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(screen.getByRole('dialog', { name: 'Tend. gráficas' })).toBeInTheDocument();
  });

  it('muestra mensaje "Sin datos" cuando no hay muestras en el buffer', () => {
    const samples: VitalsSample[] = [];
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
  });

  it('crea una instancia uPlot por constante (FC, SpO2, Resp) con colores correctos', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 60000, hr: 80, spo2: 98, resp: 16 },
      { t: baseTime, hr: 90, spo2: 97, resp: 18 },
    ];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    // Debe haberse llamado 3 veces (una por serie)
    expect(mockUPlotFactory).toHaveBeenCalledTimes(3);

    // Verificar colores de las series
    const calls = mockUPlotFactory.mock.calls;
    // FC - verde
    expect(calls[0][0].series[1].stroke).toBe('#39ff88');
    // SpO2 - cian
    expect(calls[1][0].series[1].stroke).toBe('#37d6e0');
    // Resp - amarillo
    expect(calls[2][0].series[1].stroke).toBe('#ffe14d');
  });

  it('alimenta uPlot con datos alineados [x[], y[]] donde x es tiempo relativo (ms)', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 60000, hr: 80, spo2: 98, resp: 16 },
      { t: baseTime, hr: 90, spo2: 97, resp: 18 },
    ];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    const calls = mockUPlotFactory.mock.calls;
    // Cada llamada recibe data como [number[], (number|null)[]]
    for (const call of calls) {
      const data = call[1] as [number[], (number | null)[]];
      expect(Array.isArray(data[0])).toBe(true); // x array
      expect(Array.isArray(data[1])).toBe(true); // y array
      expect(data[0].length).toBe(data[1].length);
      // x values deberían ser timestamps relativos
      expect(data[0][0]).toBeLessThan(data[0][1]); // monótonamente creciente
    }
  });

  it('ignora valores null en las series (huecos en el gráfico)', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 60000, hr: 80, spo2: null, resp: 16 },
      { t: baseTime, hr: null, spo2: 97, resp: null },
    ];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    const calls = mockUPlotFactory.mock.calls;
    // FC: primera muestra 80, segunda null
    const fcData = calls[0][1] as [number[], (number | null)[]];
    expect(fcData[1]).toEqual([80, null]);

    // SpO2: primera null, segunda 97
    const spo2Data = calls[1][1] as [number[], (number | null)[]];
    expect(spo2Data[1]).toEqual([null, 97]);
  });

  it('filtra muestras por ventana temporal seleccionable (5/15/30 min)', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 25 * 60 * 1000, hr: 70, spo2: 95, resp: 12 },
      { t: baseTime - 10 * 60 * 1000, hr: 80, spo2: 98, resp: 16 },
      { t: baseTime - 2 * 60 * 1000, hr: 90, spo2: 97, resp: 18 },
    ];

    // Ventana 5 min: solo la última muestra
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(mockUPlotFactory).toHaveBeenCalledTimes(3);

    const calls5 = mockUPlotFactory.mock.calls;
    for (const call of calls5) {
      const data = call[1] as [number[], (number | null)[]];
      expect(data[0].length).toBe(1); // solo 1 punto
    }

    // Ventana 15 min: últimas dos muestras
    mockUPlotFactory.mockClear();
    cleanup();
    renderModal(samples, 15 * 60 * 1000, baseTime);

    const calls15 = mockUPlotFactory.mock.calls;
    for (const call of calls15) {
      const data = call[1] as [number[], (number | null)[]];
      expect(data[0].length).toBe(2); // 2 puntos
    }
  });

  it('selector de ventana temporal (5/15/30 min) llama a onWindowChange', () => {
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    const onWindowChange = vi.fn();
    const onClose = vi.fn();
    renderModal(samples, 5 * 60 * 1000, baseTime, onClose, onWindowChange);

    const select = screen.getByRole('combobox', { name: /ventana/i });
    fireEvent.change(select, { target: { value: String(15 * 60 * 1000) } });
    expect(onWindowChange).toHaveBeenCalledWith(15 * 60 * 1000);
  });

  it('botón Cerrar llama a onClose', () => {
    const onClose = vi.fn();
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    renderModal(samples, 5 * 60 * 1000, baseTime, onClose);

    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('usa uPlot (no SVG) — factory llamada para cada serie', () => {
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    // uPlot factory debe haber sido llamada 3 veces (una por serie)
    expect(mockUPlotFactory).toHaveBeenCalledTimes(3);
    // No hay elementos SVG en el render (uPlot usa canvas)
    const svgElements = document.querySelectorAll('svg');
    expect(svgElements.length).toBe(0);
  });

  it('accesibilidad: role=dialog, aria-label, foco en cierre con Escape', () => {
    const onClose = vi.fn();
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    renderModal(samples, 5 * 60 * 1000, baseTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Tend. gráficas' });
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Tend. gráficas');

    // Escape cierra el modal
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

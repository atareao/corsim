import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { Ecg12LeadModal } from './Ecg12LeadModal';
import { makeMockUPlotFactory, lastSetData } from '../../test/mockUPlot';
import type { UPlotFactory } from '../../hooks/useUplot';

vi.mock('../Theme/ThemeProvider', () => ({
  useTheme: vi.fn(),
}));

const mockUseTheme = useTheme as ReturnType<typeof vi.fn>;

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
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 24, xl: 32, base: 16 },
    typography: {
      fontFamily: 'system-ui, sans-serif',
      fontSize: { xs: 12, sm: 14, base: 16, lg: 20, xl: 24 },
      fontWeight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
    },
    radii: { sm: 4, md: 8, lg: 16 },
    responsive: { minTouchTarget: 44 },
  };
}

const LEAD_LABELS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;

function renderModal(
  ecg: number[],
  sampleRateHz: number = 100,
  onClose = vi.fn(),
  uPlotFactory?: UPlotFactory,
) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });

  return render(
    <Ecg12LeadModal
      ecg={ecg}
      sampleRateHz={sampleRateHz}
      onClose={onClose}
      uPlotFactory={uPlotFactory}
    />
  );
}

describe('Ecg12LeadModal (§REQ-E12-2/3)', () => {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(baseTime);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.clearAllMocks();
  });

  it('renderiza 12 trazados canvas etiquetados en orden estándar (3×4)', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const ecg = Array.from({ length: 100 }, (_, i) => Math.sin((i / 100) * Math.PI * 2) * 1000);
    renderModal(ecg, 100, vi.fn(), factory);

    // 12 instancias uPlot (una por derivación)
    expect(factory).toHaveBeenCalledTimes(12);
    expect(instances).toHaveLength(12);

    // Labels en orden estándar
    LEAD_LABELS.forEach((label) => {
      const cell = screen.getByTestId(`ecg12-cell-${label}`);
      expect(cell).toBeInTheDocument();
      expect(cell).toHaveTextContent(new RegExp(label));
    });
  });

  it('muestra mensaje "Sin datos" cuando no hay ECG', () => {
    const { factory } = makeMockUPlotFactory();
    renderModal([], 100, vi.fn(), factory);

    expect(screen.getByText('Sin datos')).toBeInTheDocument();
    // Sin datos => no se renderizan las 12 celdas
    expect(factory).not.toHaveBeenCalled();
  });

  it('muestra botón Congelar/Reanudar y conmuta aria-pressed', () => {
    const { factory } = makeMockUPlotFactory();
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg, 100, vi.fn(), factory);

    const freezeBtn = screen.getByRole('button', { name: /congelar|reanudar/i });
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'false');
    expect(freezeBtn).toHaveTextContent('Congelar');

    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(freezeBtn).toHaveTextContent('Reanudar');

    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'false');
    expect(freezeBtn).toHaveTextContent('Congelar');
  });

  it('tiene 12 controles de ganancia (uno por derivación) y ciclan 0.5×/1×/2× sin afectar otras derivaciones', () => {
    const { factory } = makeMockUPlotFactory();
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg, 100, vi.fn(), factory);

    const gainButtons = screen.getAllByRole('button', { name: /Ganancia/ });
    expect(gainButtons.length).toBe(12);

    const firstGain = screen.getByTestId('ecg12-gain-I');
    expect(firstGain).toHaveTextContent('1×');

    fireEvent.click(firstGain);
    expect(firstGain).toHaveTextContent('2×');

    fireEvent.click(firstGain);
    expect(firstGain).toHaveTextContent('0.5×');

    fireEvent.click(firstGain);
    expect(firstGain).toHaveTextContent('1×');

    // Las otras derivaciones no cambian
    expect(screen.getByTestId('ecg12-gain-II')).toHaveTextContent('1×');
  });

  it('CONGELAR congela el snapshot: nuevas props ecg no cambian el trazado renderizado', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const ecgInitial = Array.from({ length: 500 }, (_, i) => Math.sin((i / 100) * Math.PI * 2) * 500);
    const { rerender } = renderModal(ecgInitial, 100, vi.fn(), factory);

    expect(instances).toHaveLength(12);
    // Captura datos iniciales del primer lead (I): initial data viene por constructor (arg 1) o por setData
    const initialData = lastSetData(instances[0]) ?? (factory.mock.calls[0][1] as [number[], (number | null)[]]);
    expect(initialData[0].length).toBeGreaterThan(0);

    // Congelar
    const freezeBtn = screen.getByRole('button', { name: /congelar|reanudar/i });
    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    // Nuevo ECG (señal distinta) llega por props
    const ecgNew = Array.from({ length: 500 }, () => 9999);
    const tokens = makeTokens();
    mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });
    rerender(
      <Ecg12LeadModal
        ecg={ecgNew}
        sampleRateHz={100}
        onClose={vi.fn()}
        uPlotFactory={factory}
      />,
    );

    // El trazado debe seguir mostrando el snapshot inicial (no el nuevo 9999)
    const afterData = lastSetData(instances[0]) ?? (factory.mock.calls[0][1] as [number[], (number | null)[]]);
    // Los valores Y no deben ser todos 9999 (escalados) — deben coincidir con el snapshot
    expect(afterData[1]).toEqual(initialData[1]);
  });

  it('REANUDAR reactiva el flujo: tras reanudar, nuevas props ecg actualizan el trazado', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const ecgInitial = Array.from({ length: 500 }, (_, i) => Math.sin((i / 100) * Math.PI * 2) * 500);
    const { rerender } = renderModal(ecgInitial, 100, vi.fn(), factory);

    const initialData = lastSetData(instances[0]) ?? (factory.mock.calls[0][1] as [number[], (number | null)[]]);

    // Congelar y luego reanudar
    const freezeBtn = screen.getByRole('button', { name: /congelar|reanudar/i });
    fireEvent.click(freezeBtn);
    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'false');

    // Llega nuevo ECG
    const ecgNew = Array.from({ length: 500 }, () => 1234);
    const tokens = makeTokens();
    mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });
    rerender(
      <Ecg12LeadModal
        ecg={ecgNew}
        sampleRateHz={100}
        onClose={vi.fn()}
        uPlotFactory={factory}
      />,
    );

    const afterData = lastSetData(instances[0]) ?? (factory.mock.calls[0][1] as [number[], (number | null)[]]);
    // Debe haber cambiado respecto al snapshot inicial
    expect(afterData[1]).not.toEqual(initialData[1]);
    // Y debe reflejar el nuevo valor (derivada I = k*x = 1*1234)
    expect(afterData[1][0]).toBe(1234);
  });
});

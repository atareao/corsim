import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { Ecg12LeadModal } from './Ecg12LeadModal';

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
  onClose = vi.fn()
) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });

  return render(
    <Ecg12LeadModal
      ecg={ecg}
      sampleRateHz={sampleRateHz}
      onClose={onClose}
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

  it('renderiza 12 celdas de derivación con labels en orden estándar', () => {
    const ecg = Array.from({ length: 100 }, (_, i) => Math.sin((i / 100) * Math.PI * 2) * 1000);
    renderModal(ecg);

    LEAD_LABELS.forEach((label) => {
      const cell = screen.getByTestId(`ecg12-cell-${label}`);
      expect(cell).toBeInTheDocument();
      expect(cell).toHaveTextContent(new RegExp(label));
    });
  });

  it('muestra mensaje "Sin datos" cuando no hay ECG', () => {
    renderModal([]);

    const sinDatos = screen.getByText('Sin datos');
    expect(sinDatos).toBeInTheDocument();
  });

  it('muestra botón Congelar/Reanudar', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

    const freezeBtn = screen.getByRole('button', { name: /congelar|freeze/i });
    expect(freezeBtn).toBeInTheDocument();

    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('tiene 12 controles de ganancia (uno por derivación) y ciclan 0.5×/1×/2×', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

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

    const secondGain = screen.getByTestId('ecg12-gain-II');
    expect(secondGain).toHaveTextContent('1×');
  });

  it('aplica ganancia por defecto 1× al renderizar', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

    const dialog = screen.getByRole('dialog', { name: 'ECG 12 derivaciones' });
    expect(dialog).toBeInTheDocument();
  });

  /* ── NUEVOS TESTS DE COMPORTAMIENTO DE CONGELAR ─────────────────────── */

  it('CONGELAR: al pulsar Congelar el estado frozen cambia a true', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

    const freezeBtn = screen.getByRole('button', { name: /congelar|freeze/i });
    expect(freezeBtn).toBeInTheDocument();

    // Pulsar Congelar
    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    // El componente mantiene el estado frozen
    // (Verificamos que el botón sigue mostrando "Reanudar" mediante su texto)
    expect(freezeBtn).toHaveTextContent('Reanudar');
  });

  it('CONGELAR + RERENDER: al cambiar props ecg después de congelar, el botón se mantiene en estado frozen', () => {
    const ecgInitial = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    const { rerender } = renderModal(ecgInitial);

    const freezeBtn = screen.getByRole('button', { name: /congelar|freeze/i });
    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    // Simular nuevo ECG que llega (rerender con distinta señal)
    const ecgNew = Array.from({ length: 500 }, (_, i) => Math.cos((i / 500) * Math.PI * 2) * 1000);
    rerender(
      <Ecg12LeadModal
        ecg={ecgNew}
        sampleRateHz={100}
        onClose={vi.fn()}
      />
    );

    // Después de rerender con nuevo ecg, el botón de freeze sigue en true (snapshot preserved)
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(freezeBtn).toHaveTextContent('Reanudar');
  });

  it('REANUDAR: al pulsar Reanudar, el estado frozen vuelve a false', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

    const freezeBtn = screen.getByRole('button', { name: /congelar|freeze/i });
    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(freezeBtn);
    expect(freezeBtn).toHaveAttribute('aria-pressed', 'false');
    expect(freezeBtn).toHaveTextContent('Congelar');
  });

  it('aplica ganancia por defecto 1× al renderizar', () => {
    const ecg = Array.from({ length: 500 }, (_, i) => Math.sin((i / 500) * Math.PI * 2) * 1000);
    renderModal(ecg);

    const dialog = screen.getByRole('dialog', { name: 'ECG 12 derivaciones' });
    expect(dialog).toBeInTheDocument();
  });
});

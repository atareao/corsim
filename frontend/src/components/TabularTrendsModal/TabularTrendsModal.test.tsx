import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { TabularTrendsModal } from './TabularTrendsModal';
import type { VitalsSample } from '../../hooks/useVitalsBuffer';

// Mock useTheme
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
    responsive: { minTouchTarget: 44 },
  };
}

function renderModal(samples: VitalsSample[], windowMs: number = 5 * 60 * 1000, now: number = Date.now(), onClose = vi.fn(), onWindowChange = vi.fn()) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });

  return render(
    <TabularTrendsModal
      samples={samples}
      windowMs={windowMs}
      onClose={onClose}
      onWindowChange={onWindowChange}
      now={now}
    />
  );
}

describe('TabularTrendsModal (§18.5)', () => {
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

  it('renderiza el modal con título "Tend. tabulares"', () => {
    const samples: VitalsSample[] = [];
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(screen.getByRole('dialog', { name: 'Tend. tabulares' })).toBeInTheDocument();
  });

  it('muestra tabla vacía cuando no hay muestras en el buffer', () => {
    const samples: VitalsSample[] = [];
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
  });

  it('calcula min/max/media correctamente para FC, SpO2, Resp con muestras válidas', () => {
    // 3 muestras en 2 minutos
    const samples: VitalsSample[] = [
      { t: baseTime - 120000, hr: 80, spo2: 98, resp: 16 },
      { t: baseTime - 60000, hr: 85, spo2: 97, resp: 18 },
      { t: baseTime, hr: 90, spo2: 96, resp: 20 },
    ];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    // FC: min=80, max=90, media=85
    expect(screen.getByText('FC')).toBeInTheDocument();
    expect(screen.getByText('80 / 90 / 85')).toBeInTheDocument();

    // SpO2: min=96, max=98, media=97
    expect(screen.getByText('SpO2')).toBeInTheDocument();
    expect(screen.getByText('96 / 98 / 97')).toBeInTheDocument();

    // Resp: min=16, max=20, media=18
    expect(screen.getByText('Resp')).toBeInTheDocument();
    expect(screen.getByText('16 / 20 / 18')).toBeInTheDocument();
  });

  it('ignora valores null al calcular estadísticas', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 60000, hr: 80, spo2: null, resp: 16 },
      { t: baseTime, hr: 90, spo2: 98, resp: null },
    ];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    // FC: min=80, max=90, media=85
    expect(screen.getByText('80 / 90 / 85')).toBeInTheDocument();

    // SpO2: solo una muestra válida (98)
    expect(screen.getByText('98 / 98 / 98')).toBeInTheDocument();

    // Resp: solo una muestra válida (16)
    expect(screen.getByText('16 / 16 / 16')).toBeInTheDocument();
  });

  it('filtra muestras por ventana temporal seleccionable (5/15/30 min)', () => {
    const samples: VitalsSample[] = [
      { t: baseTime - 25 * 60 * 1000, hr: 70, spo2: 95, resp: 12 }, // 25 min ago
      { t: baseTime - 10 * 60 * 1000, hr: 80, spo2: 98, resp: 16 }, // 10 min ago
      { t: baseTime - 2 * 60 * 1000, hr: 90, spo2: 97, resp: 18 },  // 2 min ago
    ];

    // Ventana 5 min: solo la última muestra (90/97/18)
    cleanup();
    renderModal(samples, 5 * 60 * 1000, baseTime);
    expect(screen.getByText('90 / 90 / 90')).toBeInTheDocument(); // hr
    expect(screen.getByText('97 / 97 / 97')).toBeInTheDocument(); // spo2
    expect(screen.getByText('18 / 18 / 18')).toBeInTheDocument(); // resp

    // Ventana 15 min: últimas dos (80/98/16 y 90/97/18)
    cleanup();
    renderModal(samples, 15 * 60 * 1000, baseTime);
    // min/max para FC: 80/90, media 85
    expect(screen.getByText('80 / 90 / 85')).toBeInTheDocument();
  });

  it('selector de ventana temporal (5/15/30 min) llama a onWindowChange', () => {
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    const onWindowChange = vi.fn();
    const onClose = vi.fn();
    renderModal(samples, 5 * 60 * 1000, baseTime, onClose, onWindowChange);

    // Encontrar el select y cambiar valor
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

  it('usa colores del tema para las cabeceras de constantes (FC verde, SpO2 cian, Resp amarillo)', () => {
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    renderModal(samples, 5 * 60 * 1000, baseTime);

    // Verificar que los textos usan colores del tema
    const fcCell = screen.getByText('FC');
    expect(fcCell).toHaveStyle({ color: '#39ff88' });

    const spo2Cell = screen.getByText('SpO2');
    expect(spo2Cell).toHaveStyle({ color: '#37d6e0' });

    const respCell = screen.getByText('Resp');
    expect(respCell).toHaveStyle({ color: '#ffe14d' });
  });

  it('accesibilidad: role=dialog, aria-label, foco en cierre con Escape', () => {
    const onClose = vi.fn();
    const samples: VitalsSample[] = [{ t: baseTime, hr: 80, spo2: 98, resp: 16 }];
    renderModal(samples, 5 * 60 * 1000, baseTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Tend. tabulares' });
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Tend. tabulares');

    // Escape cierra el modal
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

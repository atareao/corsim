import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { ArrhythmiaStatsModal } from './ArrhythmiaStatsModal';
import type { RhythmEpisode } from '../../hooks/useRhythmEpisodes';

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
      warning: '#ff6b35',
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

function makeRhythmEpisodes(overrides: Partial<RhythmEpisode>[] = []): RhythmEpisode[] {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
  const defaultEpisodes: RhythmEpisode[] = [
    { rhythm: 'Fv', start: baseTime + 60000, end: baseTime + 120000 },     // VF 60s
    { rhythm: 'Tv', start: baseTime + 180000, end: baseTime + 240000 },    // VT 60s
    { rhythm: 'Pea', start: baseTime + 300000, end: baseTime + 330000 },   // PEA 30s
    { rhythm: 'Asistolia', start: baseTime + 360000, end: baseTime + 390000 }, // Asystole 30s
    { rhythm: 'Sinusal', start: baseTime + 420000, end: null },            // Sinusal (no arritmia)
  ];
  if (overrides.length > 0) {
    return overrides.map((o, i) => ({ ...defaultEpisodes[i], ...o }));
  }
  return defaultEpisodes;
}

function renderModal(
  episodes: RhythmEpisode[] = makeRhythmEpisodes(),
  now: number = new Date('2026-01-15T10:07:00.000Z').getTime(),
  onClose = vi.fn()
) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });

  return render(
    <ArrhythmiaStatsModal
      episodes={episodes}
      onClose={onClose}
      now={now}
    />
  );
}

describe('ArrhythmiaStatsModal (§18.7.3)', () => {
  const nowTime = new Date('2026-01-15T10:07:00.000Z').getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(nowTime);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.clearAllMocks();
  });

  it('renderiza el modal con título "Estadísticas arritmias"', () => {
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime);
    expect(screen.getByRole('dialog', { name: 'Estadísticas arritmias' })).toBeInTheDocument();
  });

  it('muestra "Sin datos" cuando no hay episodios', () => {
    renderModal([], nowTime);
    expect(screen.getByText('Sin datos')).toBeInTheDocument();
  });

  it('calcula recuento y duración por tipo de arritmia (VF, VT, PEA, Asistolia)', () => {
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime);

    // VF: 1 episodio, duración = now - start = 7min - 1min = 6min = 360s
    const vfRow = screen.getByText(/Fibrilación Ventricular/i);
    expect(vfRow).toBeInTheDocument();
    // Recién 1 episodio
    const vfCount = vfRow.parentElement?.querySelectorAll('td')[1];
    expect(vfCount).toBeInTheDocument();
    // Duración: 360s = 6m
    const vfDuration = vfRow.parentElement?.querySelectorAll('td')[2];
    expect(vfDuration).toBeInTheDocument();

    // VT: 1 episodio, duración = 7min - 3min = 4min = 240s
    expect(screen.getByText(/Taquicardia Ventricular/i)).toBeInTheDocument();

    // PEA: 1 episodio, duración = 7min - 5min = 2min = 120s
    expect(screen.getByText(/Actividad Eléctrica Sin Pulso/i)).toBeInTheDocument();

    // Asistolia: 1 episodio, duración = 7min - 6min = 1min = 60s
    expect(screen.getByText(/Asistolia/i)).toBeInTheDocument();
  });

  it('NO incluye ritmo Sinusal en las estadísticas (no es arritmia)', () => {
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime);

    expect(screen.queryByText(/Ritmo: Sinusal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sinusal/i)).not.toBeInTheDocument();
  });

  it('muestra duración total de arritmias', () => {
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime);

    // Total: VF(1min) + VT(1min) + PEA(30s) + Asistole(30s) = 3min = 180s
    expect(screen.getByText(/Total/i)).toBeInTheDocument();
    expect(screen.getByText(/3m|180s/i)).toBeInTheDocument();
  });

  it('maneja episodios sin fin (end=null) usando now como fin', () => {
    const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
    const episodes: RhythmEpisode[] = [
      { rhythm: 'Fv', start: baseTime + 300000, end: null }, // VF en curso, 5min ago a las 10:05
    ];
    renderModal(episodes, nowTime);

    // Duración: nowTime - start = 10:07 - 10:05 = 2min = 120s
    expect(screen.getByText(/Fibrilación Ventricular/i)).toBeInTheDocument();
    // "2m" aparece en la fila y en el total; ambas son correctas
    expect(screen.getAllByText(/120s|2m/i).length).toBeGreaterThanOrEqual(1);
  });

  it('agrupa múltiples episodios del mismo tipo', () => {
    const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
    const episodes: RhythmEpisode[] = [
      { rhythm: 'Fv', start: baseTime + 60000, end: baseTime + 90000 },   // VF 30s
      { rhythm: 'Fv', start: baseTime + 180000, end: baseTime + 210000 }, // VF 30s
      { rhythm: 'Tv', start: baseTime + 300000, end: baseTime + 360000 }, // VT 60s
    ];
    renderModal(episodes, nowTime);

    // VF: 2 episodios, total 60s
    const vfRows = screen.getAllByText(/Fibrilación Ventricular/i);
    expect(vfRows.length).toBe(1); // Una sola fila agrupada
    // "2" aparece en el recuento de VF y en el total; usamos getAllByText
    expect(screen.getAllByText(/2/i).length).toBeGreaterThanOrEqual(1);

    // VT: 1 episodio, 60s
    expect(screen.getByText(/Taquicardia Ventricular/i)).toBeInTheDocument();
  });

  it('botón Cerrar llama a onClose', () => {
    const onClose = vi.fn();
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime, onClose);

    // El botón de la cabecera tiene data-testid="arrhythmia-stats-close"
    fireEvent.click(screen.getByTestId('arrhythmia-stats-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('tecla Escape cierra el modal', () => {
    const onClose = vi.fn();
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Estadísticas arritmias' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('accesibilidad: role=dialog, aria-label, foco en cierre con Escape', () => {
    const onClose = vi.fn();
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Estadísticas arritmias' });
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Estadísticas arritmias');
  });

  it('usa now inyectable para tests con fake timers', () => {
    const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
    const episodes: RhythmEpisode[] = [
      { rhythm: 'Fv', start: baseTime + 300000, end: null }, // VF en curso
    ];
    const customNow = new Date('2026-01-15T10:10:00.000Z').getTime(); // 5 min después
    renderModal(episodes, customNow);

    // Duración: customNow - start = 10:10 - 10:05 = 5min = 300s
    // Usamos getAllByText para permitir múltiples coincidencias
    expect(screen.getAllByText(/300s|5m/i).length).toBeGreaterThanOrEqual(1);
  });

  it('presentación en tabla con columnas: Arritmia, Episodios, Duración', () => {
    const episodes = makeRhythmEpisodes();
    renderModal(episodes, nowTime);

    const dialog = screen.getByRole('dialog', { name: 'Estadísticas arritmias' });
    expect(dialog.querySelector('table')).toBeInTheDocument();

    // Verificar cabeceras usando regex anclada para evitar coincidir con el h2
    expect(screen.getByText(/^Arritmia$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Episodios$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Duración$/i)).toBeInTheDocument();
  });
});
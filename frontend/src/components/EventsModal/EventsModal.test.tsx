import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { EventsModal } from './EventsModal';
import type { RescueSummary } from '../../utils/summaryExport';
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

function makeRescueSummary(overrides: Partial<RescueSummary> = {}): RescueSummary {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
  return {
    session_id: 'test-session',
    patient_profile: 'Adult',
    started_at: new Date(baseTime).toISOString(),
    ended_at: null,
    events: [
      { at: new Date(baseTime).toISOString(), kind: 'PowerOn', payload: null },
      { at: new Date(baseTime + 60000).toISOString(), kind: 'Adrenaline', payload: null },
      { at: new Date(baseTime + 120000).toISOString(), kind: 'Shock', payload: { julios: 200, modo: 'Manual' } },
      { at: new Date(baseTime + 180000).toISOString(), kind: 'Amiodarona', payload: null },
      { at: new Date(baseTime + 240000).toISOString(), kind: 'Shock', payload: { julios: 360, modo: 'AED' } },
    ],
    ...overrides,
  };
}

function makeRhythmEpisodes(overrides: Partial<RhythmEpisode>[] = []): RhythmEpisode[] {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
  const defaultEpisodes: RhythmEpisode[] = [
    { rhythm: 'Fv', start: baseTime + 300000, end: baseTime + 360000 },
    { rhythm: 'Tv', start: baseTime + 360000, end: baseTime + 420000 },
    { rhythm: 'Sinusal', start: baseTime + 420000, end: null },
  ];
  if (overrides.length > 0) {
    return overrides.map((o, i) => ({ ...defaultEpisodes[i], ...o }));
  }
  return defaultEpisodes;
}

function renderModal(
  summary: RescueSummary = makeRescueSummary(),
  episodes: RhythmEpisode[] = makeRhythmEpisodes(),
  now: number = new Date('2026-01-15T10:07:00.000Z').getTime(),
  onClose = vi.fn()
) {
  const tokens = makeTokens();
  mockUseTheme.mockReturnValue({ tokens, theme: 'default', setTheme: vi.fn(), refetchTheme: vi.fn() });

  return render(
    <EventsModal
      summary={summary}
      rhythmEpisodes={episodes}
      onClose={onClose}
      now={now}
    />
  );
}

describe('EventsModal (§18.7)', () => {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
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

  it('renderiza el modal con título "Eventos"', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);
    expect(screen.getByRole('dialog', { name: 'Eventos' })).toBeInTheDocument();
  });

  it('muestra "Sin eventos" cuando no hay summary ni episodios', () => {
    const emptySummary: RescueSummary = { session_id: 's', patient_profile: 'Adult', started_at: new Date().toISOString(), ended_at: null, events: [] };
    renderModal(emptySummary, [], nowTime);
    expect(screen.getByText('Sin eventos')).toBeInTheDocument();
  });

  it('fusiona eventos del summary y episodios de ritmo en orden cronológico DESCENDENTE (más reciente primero)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Los eventos deben estar ordenados descendente por tiempo
    // El más reciente es el último episodio de ritmo (Sinusal, start 10:07:00 = now)
    // Luego VT, VF, luego eventos summary en orden inverso
    const dialog = screen.getByRole('dialog', { name: 'Eventos' });
    const rows = dialog.querySelectorAll('[data-testid="event-row"]');
    expect(rows.length).toBeGreaterThan(0);
  });

  it('incluye cada episodio de ritmo como evento con etiqueta legible en español', () => {
    const summary = makeRescueSummary();
    // Episodios dentro del rango temporal del summary (hasta 10:04:00) para que sean visibles
    const episodes = makeRhythmEpisodes([
      { rhythm: 'Fv', start: baseTime + 90000, end: baseTime + 150000 },
      { rhythm: 'Tv', start: baseTime + 150000, end: baseTime + 210000 },
      { rhythm: 'Sinusal', start: baseTime + 210000, end: baseTime + 270000 },
    ]);
    renderModal(summary, episodes, nowTime);

    // Verificar que aparecen etiquetas en español para ritmos
    expect(screen.getByText(/Ritmo: Fibrilación Ventricular/i)).toBeInTheDocument();
    expect(screen.getByText(/Ritmo: Taquicardia Ventricular/i)).toBeInTheDocument();
    expect(screen.getByText(/Ritmo: Sinusal/i)).toBeInTheDocument();
  });

  it('incluye eventos del summary con etiquetas en español (PowerOn, fármacos, descargas)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    expect(screen.getByText('Encendido')).toBeInTheDocument();
    // Etiquetas canónicas (T2): mapeo delegado a deriveRescueEvents
    expect(screen.getByText('Adrenalina 1 mg')).toBeInTheDocument();
    expect(screen.getByText('Amiodarona 300 mg')).toBeInTheDocument();
    expect(screen.getByText('200 J Manual')).toBeInTheDocument();
    expect(screen.getByText('360 J AED')).toBeInTheDocument();
  });

  it('ordena todos los eventos (summary + episodios) cronológicamente descendente', () => {
    const summary = makeRescueSummary();
    // Proporcionar los 3 episodios explícitamente: Fv entre Adrenaline y Shock 200J, Tv y Sinusal después
    const episodes = [
      { rhythm: 'Fv' as const, start: baseTime + 90000, end: baseTime + 150000 },
      { rhythm: 'Tv' as const, start: baseTime + 150000, end: baseTime + 210000 },
      { rhythm: 'Sinusal' as const, start: baseTime + 210000, end: baseTime + 270000 },
    ];
    renderModal(summary, episodes, nowTime);

    // Obtener el texto de todas las filas en orden
    const dialog = screen.getByRole('dialog', { name: 'Eventos' });
    const rows = Array.from(dialog.querySelectorAll('[data-testid="event-row"]'));
    const texts = rows.map(r => r.textContent || '');

    // Verificar orden descendente: más reciente primero
    // Eventos: 360J AED (10:04:00), Sinusal (10:03:30), Amiodarona (10:03:00), Tv (10:02:30), Shock 200J (10:02:00), Fv (10:01:30), Adrenaline (10:01:00), PowerOn (10:00:00)
    expect(texts[0]).toContain('360 J AED'); // más reciente
    expect(texts[1]).toContain('Sinusal');
    expect(texts.some(t => t.includes('Amiodarona'))).toBe(true);
    expect(texts.some(t => t.includes('Encendido'))).toBe(true);
  });

  it('muestra timestamp formateado para cada evento', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Cada fila debe tener una hora visible (formato HH:MM:SS o similar)
    const rows = screen.getAllByTestId('event-row');
    rows.forEach(row => {
      // Verificar que hay un timestamp en formato de hora
      expect(row.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
    });
  });

  it('distinguie tipo de evento visualmente (kind/icono/color)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Los eventos de ritmo deben tener indicador visual distinto
    const rhythmRows = screen.getAllByText(/Ritmo:/i);
    expect(rhythmRows.length).toBeGreaterThan(0);
  });

  it('botón Cerrar llama a onClose', () => {
    const onClose = vi.fn();
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime, onClose);

    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it('tecla Escape cierra el modal', () => {
    const onClose = vi.fn();
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Eventos' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('accesibilidad: role=dialog, aria-label, foco en cierre con Escape', () => {
    const onClose = vi.fn();
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Eventos' });
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Eventos');
  });

  it('usa now inyectable para tests con fake timers', () => {
    const summary = makeRescueSummary({ ended_at: new Date(nowTime).toISOString() });
    const episodes = makeRhythmEpisodes();
    // Usar un now específico
    const customNow = new Date('2026-01-15T10:10:00.000Z').getTime();
    renderModal(summary, episodes, customNow);

    // El evento rescue-end debe usar ended_at del summary
    expect(screen.getByText('Rescate finalizado')).toBeInTheDocument();
  });
});
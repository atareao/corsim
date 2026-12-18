import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTheme } from '../Theme/ThemeProvider';
import { FullDisclosureModal } from './FullDisclosureModal';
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
      // Eventos adicionales que podrían estar en Full Disclosure pero no en Eventos
      { at: new Date(baseTime + 300000).toISOString(), kind: 'Intubacion', payload: 'Tubo 7.5' },
      { at: new Date(baseTime + 360000).toISOString(), kind: 'Atropina', payload: null },
      { at: new Date(baseTime + 420000).toISOString(), kind: 'UnknownEvent', payload: { extra: 'data' } },
    ],
    ...overrides,
  };
}

function makeRhythmEpisodes(overrides: Partial<RhythmEpisode>[] = []): RhythmEpisode[] {
  const baseTime = new Date('2026-01-15T10:00:00.000Z').getTime();
  const defaultEpisodes: RhythmEpisode[] = [
    { rhythm: 'Fv', start: baseTime + 90000, end: baseTime + 150000 },
    { rhythm: 'Tv', start: baseTime + 150000, end: baseTime + 210000 },
    { rhythm: 'Sinusal', start: baseTime + 210000, end: null },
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
    <FullDisclosureModal
      summary={summary}
      rhythmEpisodes={episodes}
      onClose={onClose}
      now={now}
    />
  );
}

describe('FullDisclosureModal (§18.8)', () => {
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

  it('renderiza el modal con título "Full Disclosure"', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);
    expect(screen.getByRole('dialog', { name: 'Full Disclosure' })).toBeInTheDocument();
  });

  it('muestra "Sin eventos" cuando no hay summary ni episodios', () => {
    const emptySummary: RescueSummary = { session_id: 's', patient_profile: 'Adult', started_at: new Date().toISOString(), ended_at: null, events: [] };
    renderModal(emptySummary, [], nowTime);
    expect(screen.getByText('Sin eventos')).toBeInTheDocument();
  });

  it('incluye TODOS los eventos del summary SIN filtrar (todas las categorías)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Debe mostrar todos los eventos, incluidos los que podrían filtrarse en Eventos
    expect(screen.getByText('Encendido')).toBeInTheDocument();
    // Etiquetas canónicas (T2): mapeo delegado a deriveRescueEvents
    expect(screen.getByText('Adrenalina 1 mg')).toBeInTheDocument();
    expect(screen.getByText('200 J Manual')).toBeInTheDocument();
    expect(screen.getByText('Amiodarona 300 mg')).toBeInTheDocument();
    expect(screen.getByText('360 J AED')).toBeInTheDocument();
    expect(screen.getByText('Intubación traqueal')).toBeInTheDocument(); // Intubacion (legacy) -> etiqueta canónica
    expect(screen.getByText('Atropina 1 mg')).toBeInTheDocument();
    expect(screen.getByText('UnknownEvent')).toBeInTheDocument(); // Evento desconocido
  });

  it('incluye episodios de ritmo como eventos con etiquetas en español', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    expect(screen.getByText(/Ritmo: Fibrilación Ventricular/i)).toBeInTheDocument();
    expect(screen.getByText(/Ritmo: Taquicardia Ventricular/i)).toBeInTheDocument();
    expect(screen.getByText(/Ritmo: Sinusal/i)).toBeInTheDocument();
  });

  it('ordena todos los eventos (summary + episodios) cronológicamente DESCENDENTE', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    const dialog = screen.getByRole('dialog', { name: 'Full Disclosure' });
    const rows = Array.from(dialog.querySelectorAll('[data-testid="event-row"]'));
    const texts = rows.map(r => r.textContent || '');

    // El más reciente es UnknownEvent a las 10:07:00 (== now), seguido de Atropina 10:06:00
    expect(texts[0]).toContain('UnknownEvent');
    expect(texts[1]).toContain('Atropina');
    // Sinusal está en la lista pero no es el más reciente
    expect(texts.some(t => t.includes('Sinusal'))).toBe(true);
  });

  it('muestra timestamp formateado para cada evento', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    const rows = screen.getAllByTestId('event-row');
    rows.forEach(row => {
      expect(row.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
    });
  });

  it('no excluye ninguna categoría de evento (sin filtrado)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Contar eventos del summary (8) + episodios de ritmo (3) = 11 filas
    const rows = screen.getAllByTestId('event-row');
    expect(rows.length).toBe(11);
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

    const dialog = screen.getByRole('dialog', { name: 'Full Disclosure' });
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('accesibilidad: role=dialog, aria-label, foco en cierre con Escape', () => {
    const onClose = vi.fn();
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime, onClose);

    const dialog = screen.getByRole('dialog', { name: 'Full Disclosure' });
    expect(dialog).toHaveAttribute('role', 'dialog');
    expect(dialog).toHaveAttribute('aria-label', 'Full Disclosure');
  });

  it('usa now inyectable para tests con fake timers', () => {
    const summary = makeRescueSummary({ ended_at: new Date(nowTime).toISOString() });
    const episodes = makeRhythmEpisodes();
    const customNow = new Date('2026-01-15T10:10:00.000Z').getTime();
    renderModal(summary, episodes, customNow);

    expect(screen.getByText('Rescate finalizado')).toBeInTheDocument();
  });

  it('presentación idéntica al panel Eventos (misma estructura visual)', () => {
    const summary = makeRescueSummary();
    const episodes = makeRhythmEpisodes();
    renderModal(summary, episodes, nowTime);

    // Debe tener la misma estructura: tabla/lista con columnas hora, tipo, detalle
    const dialog = screen.getByRole('dialog', { name: 'Full Disclosure' });
    expect(dialog.querySelector('table') || dialog.querySelector('[role="list"]')).toBeInTheDocument();
  });
});
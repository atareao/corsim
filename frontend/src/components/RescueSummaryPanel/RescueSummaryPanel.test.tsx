import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../utils/summaryExport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/summaryExport')>();
  return { ...actual, downloadTextFile: vi.fn() };
});

import type { RescueSummary } from '../../utils/summaryExport';
import { downloadTextFile } from '../../utils/summaryExport';
import { RescueSummaryPanel } from './RescueSummaryPanel';

const summary: RescueSummary = {
  session_id: 'sess-1',
  patient_profile: 'Adulto',
  started_at: '2026-12-12T10:00:00Z',
  ended_at: null,
  events: [
    { at: '2026-12-12T10:00:00Z', kind: 'PowerOn', payload: {} },
    { at: '2026-12-12T10:01:00Z', kind: 'Adrenaline', payload: {} },
    { at: '2026-12-12T10:03:00Z', kind: 'Shock', payload: { julios: 200, modo: 'Manual' } },
  ],
};

describe('RescueSummaryPanel', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('muestra la línea temporal en orden', async () => {
    render(<RescueSummaryPanel summary={summary} loading={false} error={null} />);

    await waitFor(() => {
      expect(screen.getByTestId('rescue-summary-table')).toBeInTheDocument();
    });
    const text = screen.getByTestId('rescue-summary-table').textContent ?? '';
    expect(text.indexOf('PowerOn')).toBeLessThan(text.indexOf('Adrenaline'));
    expect(text.indexOf('Adrenaline')).toBeLessThan(text.indexOf('Shock'));
    expect(text).toContain('200');
    expect(text).toContain('Manual');
  });

  it('Descargar JSON invoca la descarga con el JSON esperado', () => {
    render(<RescueSummaryPanel summary={summary} loading={false} error={null} />);

    fireEvent.click(screen.getByTestId('download-json'));

    expect(downloadTextFile).toHaveBeenCalledTimes(1);
    const [filename, content, mime] = (downloadTextFile as ReturnType<typeof vi.fn>).mock.calls[0] as [string, string, string];
    expect(filename).toMatch(/\.json$/);
    expect(mime).toBe('application/json');
    const parsed = JSON.parse(content) as RescueSummary;
    expect(parsed.session_id).toBe('sess-1');
    expect(parsed.events).toHaveLength(3);
  });

  it('Descargar CSV invoca la descarga con el CSV esperado', () => {
    render(<RescueSummaryPanel summary={summary} loading={false} error={null} />);

    fireEvent.click(screen.getByTestId('download-csv'));

    expect(downloadTextFile).toHaveBeenCalledTimes(1);
    const [filename, content, mime] = (downloadTextFile as ReturnType<typeof vi.fn>).mock.calls[0] as [string, string, string];
    expect(filename).toMatch(/\.csv$/);
    expect(mime).toBe('text/csv');
    expect(content.startsWith('hora,tipo,detalle')).toBe(true);
    expect(content).toContain('Shock');
  });

  it('muestra error sin romperse', () => {
    render(<RescueSummaryPanel summary={null} loading={false} error="No se pudo cargar el resumen (404)" />);
    expect(screen.getByText(/No se pudo cargar el resumen/)).toBeInTheDocument();
  });
});

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RescueRecordModal } from './RescueRecordModal';
import type { RescueSummary } from '../../utils/summaryExport';
import type { SummaryFetchLike } from '../../hooks/useRescueSummary';

const DRUGS = [
  'Adrenalina 1 mg',
  'Amiodarona 300 mg',
  'Lidocaína 100 mg',
  'Atropina 1 mg',
  'Adenosina 6 mg',
  'Dopamina 400 mg',
  'Aminofilina 250 mg',
  'Naloxona 0,4 mg',
] as const;

const TREATMENTS = [
  'Inhalación de oxígeno',
  'Ventilación',
  'Intubación traqueal',
  'Soporte para el cuello',
  'Detener la hemorragia',
  'Vendado',
  'Inmovilizado',
] as const;

function makeFetch(summary: RescueSummary, opts?: { ok?: boolean; status?: number }): SummaryFetchLike {
  return vi.fn(async () => ({
    ok: opts?.ok ?? true,
    status: opts?.status ?? 200,
    json: async () => summary,
  }));
}

const sampleSummary: RescueSummary = {
  session_id: 'sess-1',
  patient_profile: 'Adulto',
  started_at: '2026-12-12T10:00:00Z',
  ended_at: null,
  events: [
    { at: '2026-12-12T10:00:00Z', kind: 'PowerOn', payload: {} },
    { at: '2026-12-12T10:03:00Z', kind: 'Shock', payload: { julios: 200, modo: 'Manual' } },
  ],
};

describe('RescueRecordModal (registro de rescate del dispositivo)', () => {
  afterEach(() => {
    cleanup();
  });

  it('se renderiza con el título «Registro Rescate» y la X de cierre', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByTestId('rescue-record-modal')).toBeInTheDocument();
    expect(screen.getByText('Registro Rescate')).toBeInTheDocument();
    expect(screen.getByTestId('rescue-record-close')).toBeInTheDocument();
  });

  it('muestra las secciones «Medicina habitual» y «Medic. tratamiento»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByText('Medicina habitual')).toBeInTheDocument();
    expect(screen.getByText('Medic. tratamiento')).toBeInTheDocument();
  });

  it('muestra los 8 fármacos de «Medicina habitual»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    for (const drug of DRUGS) {
      expect(screen.getByRole('button', { name: drug })).toBeInTheDocument();
    }
  });

  it('muestra los 7 tratamientos de «Medic. tratamiento»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    for (const treatment of TREATMENTS) {
      expect(screen.getByRole('button', { name: treatment })).toBeInTheDocument();
    }
  });

  it('cada fármaco dispara onLogEvent con el kind canónico', () => {
    const onLogEvent = vi.fn();
    render(<RescueRecordModal onClose={vi.fn()} onLogEvent={onLogEvent} />);

    // Map: Adrenalina 1 mg → Adrenaline, Amiodarona 300 mg → Amiodarone,
    // Lidocaína 100 mg → Lidocaine, Atropina 1 mg → Atropine,
    // Adenosina 6 mg → Adenosine, Dopamina 400 mg → Dopamine,
    // Aminofilina 250 mg → Aminophylline, Naloxona 0,4 mg → Naloxone
    const drugKindMap: Record<string, string> = {
      'Adrenalina 1 mg': 'Adrenaline',
      'Amiodarona 300 mg': 'Amiodarone',
      'Lidocaína 100 mg': 'Lidocaine',
      'Atropina 1 mg': 'Atropine',
      'Adenosina 6 mg': 'Adenosine',
      'Dopamina 400 mg': 'Dopamine',
      'Aminofilina 250 mg': 'Aminophylline',
      'Naloxona 0,4 mg': 'Naloxone',
    };

    for (const drug of DRUGS) {
      fireEvent.click(screen.getByRole('button', { name: drug }));
      expect(onLogEvent).toHaveBeenCalledWith(drugKindMap[drug]);
      onLogEvent.mockClear();
    }
  });

  it('cada tratamiento dispara onLogEvent con el kind canónico', () => {
    const onLogEvent = vi.fn();
    render(<RescueRecordModal onClose={vi.fn()} onLogEvent={onLogEvent} />);

    const treatmentKindMap: Record<string, string> = {
      'Inhalación de oxígeno': 'Oxygen',
      'Ventilación': 'Ventilation',
      'Intubación traqueal': 'Intubation',
      'Soporte para el cuello': 'CervicalSupport',
      'Detener la hemorragia': 'Hemostasis',
      'Vendado': 'Bandage',
      'Inmovilizado': 'Immobilization',
    };

    for (const treatment of TREATMENTS) {
      fireEvent.click(screen.getByRole('button', { name: treatment }));
      expect(onLogEvent).toHaveBeenCalledWith(treatmentKindMap[treatment]);
      onLogEvent.mockClear();
    }
  });

  it('«Registro de constantes vitales» dispara onLogEvent con vitals', () => {
    const onLogEvent = vi.fn();
    const vitals = { fc: 80, spo2: 98, fr: 16 };
    render(<RescueRecordModal onClose={vi.fn()} onLogEvent={onLogEvent} vitals={vitals} />);

    fireEvent.click(screen.getByRole('button', { name: 'Registro de constantes vitales' }));
    expect(onLogEvent).toHaveBeenCalledWith('VitalsSnapshot', vitals);
  });

  it('falla gracefully cuando no hay vitals', () => {
    const onLogEvent = vi.fn();
    render(<RescueRecordModal onClose={vi.fn()} onLogEvent={onLogEvent} />);

    fireEvent.click(screen.getByRole('button', { name: 'Registro de constantes vitales' }));
    expect(onLogEvent).toHaveBeenCalledWith('VitalsSnapshot', { fc: null, spo2: null, fr: null });
  });

  it('«Imprimir» llama a onPrint mock', () => {
    const onPrint = vi.fn();
    render(<RescueRecordModal onClose={vi.fn()} onPrint={onPrint} />);

    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(onPrint).toHaveBeenCalledTimes(1);
  });

  it('espera la persistencia antes de refrescar la historia', async () => {
    const fetchFn = makeFetch(sampleSummary);
    let resolveLog: (() => void) | null = null;
    const onLogEvent = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLog = resolve;
        }),
    );

    render(
      <RescueRecordModal
        onClose={vi.fn()}
        sessionId="sess-1"
        fetchFn={fetchFn}
        onLogEvent={onLogEvent}
      />,
    );

    // Carga inicial
    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Adrenalina 1 mg' }));

    expect(onLogEvent).toHaveBeenCalledWith('Adrenaline');
    // La promesa de persistencia aún no resolvió: no debe recargar todavía.
    await Promise.resolve();
    expect(fetchFn).toHaveBeenCalledTimes(1);

    resolveLog!();
    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });
  });

  it('«Guardar» refresca el historial y llama a onClose', async () => {
    const onClose = vi.fn();
    const fetchFn = makeFetch(sampleSummary);
    render(<RescueRecordModal onClose={onClose} sessionId="sess-1" fetchFn={fetchFn} />);

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => {
      expect(fetchFn).toHaveBeenCalledTimes(2);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape llama a onClose', () => {
    const onClose = vi.fn();
    render(<RescueRecordModal onClose={onClose} />);

    fireEvent.keyDown(screen.getByTestId('rescue-record-modal'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('muestra historia clínica real derivada del summary', async () => {
    const fetchFn = makeFetch(sampleSummary);
    render(<RescueRecordModal onClose={vi.fn()} sessionId="sess-1" fetchFn={fetchFn} />);

    await waitFor(() => {
      expect(screen.getByText(/Encendido/)).toBeInTheDocument();
    });
    expect(screen.getByText(/200 J Manual/)).toBeInTheDocument();
    // Formato HH:MM:SS — etiqueta
    const rows = screen.getAllByTestId('rescue-history-row');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
    expect(rows[0].textContent).toContain('Encendido');
  });

  it('muestra «Sin eventos registrados» cuando no hay eventos', async () => {
    const emptySummary: RescueSummary = {
      session_id: 'sess-1',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T10:00:00Z',
      ended_at: null,
      events: [],
    };
    const fetchFn = makeFetch(emptySummary);
    render(<RescueRecordModal onClose={vi.fn()} sessionId="sess-1" fetchFn={fetchFn} />);

    await waitFor(() => {
      expect(screen.getByText('Sin eventos registrados')).toBeInTheDocument();
    });
  });

  it('muestra mensaje de error amigable cuando falla el resumen', async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    render(<RescueRecordModal onClose={vi.fn()} sessionId="sess-1" fetchFn={fetchFn} />);

    await waitFor(() => {
      expect(screen.getByText(/No se pudo cargar el resumen/)).toBeInTheDocument();
    });
  });

  it('botones ▲/▼/Revisar no rompen (no lanzan errores)', () => {
    const onClose = vi.fn();
    render(<RescueRecordModal onClose={onClose} />);
    // jsdom no implementa scroll; solo verificamos que no lanzan
    expect(() => fireEvent.click(screen.getByRole('button', { name: '▲' }))).not.toThrow();
    expect(() => fireEvent.click(screen.getByRole('button', { name: '▼' }))).not.toThrow();
    expect(() => fireEvent.click(screen.getByRole('button', { name: 'Revisar' }))).not.toThrow();
    expect(onClose).not.toHaveBeenCalled();
  });
});
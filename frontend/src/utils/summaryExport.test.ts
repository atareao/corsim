import { afterEach, describe, expect, it, vi } from 'vitest';

import { downloadTextFile, formatEventDetail, summaryToCsv, summaryToJson, type RescueSummary } from './summaryExport';

const summary: RescueSummary = {
  session_id: 'sess-1',
  patient_profile: 'Adulto',
  started_at: '2026-12-12T10:00:00Z',
  ended_at: '2026-12-12T10:05:00Z',
  events: [
    { at: '2026-12-12T10:00:00Z', kind: 'PowerOn', payload: {} },
    { at: '2026-12-12T10:01:00Z', kind: 'Adrenaline', payload: {} },
    { at: '2026-12-12T10:03:00Z', kind: 'Shock', payload: { julios: 200, modo: 'Manual' } },
  ],
};

describe('summaryExport', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serializa el resumen a JSON completo', () => {
    const json = summaryToJson(summary);
    const parsed = JSON.parse(json) as RescueSummary;
    expect(parsed.session_id).toBe('sess-1');
    expect(parsed.events).toHaveLength(3);
    expect(parsed.events[2].payload).toEqual({ julios: 200, modo: 'Manual' });
  });

  it('serializa a CSV con cabecera y una fila por evento', () => {
    const csv = summaryToCsv(summary);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('hora,tipo,detalle');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('2026-12-12T10:00:00Z,PowerOn,');
    expect(lines[2]).toBe('2026-12-12T10:01:00Z,Adrenaline,');
    expect(lines[3]).toContain('2026-12-12T10:03:00Z,Shock,');
    expect(lines[3]).toContain('200');
    expect(lines[3]).toContain('Manual');
  });

  it('formatEventDetail: payload con julios/modo se formatea legible', () => {
    expect(formatEventDetail({ julios: 200, modo: 'Manual' })).toBe('200 J Manual');
  });

  it('formatEventDetail: payload vacío, nulo o indefinido da cadena vacía', () => {
    expect(formatEventDetail({})).toBe('');
    expect(formatEventDetail(null)).toBe('');
    expect(formatEventDetail(undefined)).toBe('');
  });

  it('formatEventDetail: payload string se devuelve tal cual y objeto genérico se serializa', () => {
    expect(formatEventDetail('nota libre')).toBe('nota libre');
    expect(formatEventDetail({ text: 'hola' })).toBe('{"text":"hola"}');
  });

  it('escapa comas, comillas y saltos de línea en CSV', () => {
    const tricky: RescueSummary = {
      ...summary,
      events: [{ at: '2026-12-12T10:00:00Z', kind: 'Note', payload: { text: 'hola, "mundo"\nlinea2' } }],
    };
    const csv = summaryToCsv(tricky);
    // el campo detalle debe quedar entrecomillado y con comillas dobladas
    expect(csv).toContain('"');
    expect(csv).toContain('""text""');
    // no debe romper en líneas extra (solo cabecera + 1 fila)
    // pero el contenido tiene un salto de línea dentro de un campo entrecomillado; contamos cabecera + inicio
    expect(csv.startsWith('hora,tipo,detalle\n')).toBe(true);
  });

  it('downloadTextFile crea un Blob y dispara un click en un enlace', () => {
    const createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>(() => 'blob:mock');
    const revokeObjectURL = vi.fn<(url: string) => void>(() => undefined);
    const originalURL = globalThis.URL;
    Object.defineProperty(globalThis, 'URL', {
      value: { ...originalURL, createObjectURL, revokeObjectURL },
      configurable: true,
    });

    const click = vi.fn();
    const anchor = { href: '', download: '', click, remove: vi.fn() } as unknown as HTMLAnchorElement;
    const createElement = vi.spyOn(document, 'createElement').mockReturnValue(anchor);
    const appendChild = vi.spyOn(document.body, 'appendChild').mockImplementation((n) => n);
    const removeChild = vi.spyOn(document.body, 'removeChild').mockImplementation((n) => n);

    downloadTextFile('resumen.json', '{"a":1}', 'application/json');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blobArg = createObjectURL.mock.calls[0]?.[0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect((blobArg as Blob).type).toBe('application/json');
    expect(anchor.download).toBe('resumen.json');
    expect(anchor.href).toBe('blob:mock');
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');

    createElement.mockRestore();
    appendChild.mockRestore();
    removeChild.mockRestore();
    Object.defineProperty(globalThis, 'URL', { value: originalURL, configurable: true });
  });
});

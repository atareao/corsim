import { describe, expect, it } from 'vitest';

import { deriveRescueEvents } from './deriveRescueEvents';
import type { RescueSummary } from '../utils/summaryExport';

const fixtureSummary: RescueSummary = {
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

describe('deriveRescueEvents', () => {
  it('extrae eventos con etiquetas en español y info de joules', () => {
    const result = deriveRescueEvents(fixtureSummary);

    expect(result).toHaveLength(4);
    expect(result[0]).toMatchObject({ t: '2026-12-12T10:00:00Z', kind: 'power-on', label: expect.stringContaining('PowerOn') });
    expect(result[1]).toMatchObject({ t: '2026-12-12T10:01:00Z', kind: 'drug', label: expect.stringContaining('Adrenalina') });
    expect(result[2]).toMatchObject({
      t: '2026-12-12T10:03:00Z',
      kind: 'shock',
      label: expect.stringContaining('200 J Manual'),
    });
    expect(result[3]).toMatchObject({ label: expect.stringContaining('Rescate finalizado') });
  });

  it('respetando el orden cronológico', () => {
    const result = deriveRescueEvents(fixtureSummary);
    // Debe estar ordenado por `t` de forma ascendente
    for (let i = 1; i < result.length; i++) {
      const prevT = new Date(result[i - 1].t).getTime();
      const currT = new Date(result[i].t).getTime();
      expect(currT).toBeGreaterThanOrEqual(prevT);
    }
  });

  it('maneja summary vacío', () => {
    const result = deriveRescueEvents({} as RescueSummary);
    expect(result).toEqual([]);
  });

  it('events sin payload crea etiqueta genérica', () => {
    const summary: RescueSummary = {
      session_id: 's2',
      patient_profile: 'Pediatra',
      started_at: '2026-12-12T11:00:00Z',
      ended_at: null,
      events: [
        { at: '2026-12-12T11:00:00Z', kind: 'PowerOn', payload: null },
        { at: '2026-12-12T11:02:00Z', kind: 'Intubacion', payload: undefined },
      ],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(2);
    expect(result[0].label).toContain('PowerOn');
    expect(result[1].label).toContain('Intubación');
  });
});

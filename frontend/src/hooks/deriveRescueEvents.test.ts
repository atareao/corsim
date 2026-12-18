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
    expect(result[0]).toMatchObject({ t: '2026-12-12T10:00:00Z', kind: 'power-on', label: expect.stringContaining('Encendido') });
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
    expect(result[0].label).toContain('Encendido');
    expect(result[1].label).toContain('Intubación');
  });

  it('fármacos (Amiodarona/Atropina) sin julios/modo en etiqueta', () => {
    const summary: RescueSummary = {
      session_id: 's3',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T12:00:00Z',
      ended_at: null,
      events: [
        { at: '2026-12-12T12:01:00Z', kind: 'Amiodarona', payload: { julios: 200, modo: 'Manual' } },
        { at: '2026-12-12T12:02:00Z', kind: 'Atropina', payload: { dosis: '1mg' } },
        { at: '2026-12-12T12:03:00Z', kind: 'Adrenaline', payload: {} },
      ],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(3);
    // Amiodarona: no debe incluir julios/modo
    expect(result[0].label).toBe('Amiodarona');
    expect(result[0].label).not.toContain('200');
    expect(result[0].label).not.toContain('Manual');
    // Atropina: solo nombre del fármaco (payload con dosis se serializa pero no julios/modo)
    expect(result[1].label).toContain('Atropina');
    // Adrenaline: nombre mapeado
    expect(result[2].label).toContain('Adrenalina');
  });

  it('Shock sin joules/modo en payload produce etiqueta genérica', () => {
    const summary: RescueSummary = {
      session_id: 's4',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T13:00:00Z',
      ended_at: null,
      events: [
        { at: '2026-12-12T13:01:00Z', kind: 'Shock', payload: null },
        { at: '2026-12-12T13:02:00Z', kind: 'Shock', payload: undefined },
        { at: '2026-12-12T13:03:00Z', kind: 'Shock', payload: {} },
        { at: '2026-12-12T13:04:00Z', kind: 'Shock', payload: 'descarga manual' },
      ],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(4);
    expect(result[0].kind).toBe('shock');
    expect(result[0].label).toBe('Descarga');
    expect(result[1].label).toBe('Descarga');
    expect(result[2].label).toBe('Descarga');
    expect(result[3].label).toBe('descarga manual');
  });

  it('kinds desconocidos se pasan tal como vienen', () => {
    const summary: RescueSummary = {
      session_id: 's5',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T14:00:00Z',
      ended_at: null,
      events: [
        { at: '2026-12-12T14:01:00Z', kind: 'CustomEvent', payload: { foo: 'bar' } },
        { at: '2026-12-12T14:02:00Z', kind: 'UnknownKind', payload: null },
      ],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(2);
    expect(result[0].kind).toBe('CustomEvent');
    expect(result[0].label).toBe('{"foo":"bar"}');
    expect(result[1].kind).toBe('UnknownKind');
    expect(result[1].label).toBe('UnknownKind');
  });
});

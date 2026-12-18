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

  it('respetando el orden cronologico', () => {
    const result = deriveRescueEvents(fixtureSummary);
    for (let i = 1; i < result.length; i++) {
      const prevT = new Date(result[i - 1].t).getTime();
      const currT = new Date(result[i].t).getTime();
      expect(currT).toBeGreaterThanOrEqual(prevT);
    }
  });

  it('maneja summary vacio', () => {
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
    expect(result[0].label).toBe('Amiodarona 300 mg');
    expect(result[0].label).not.toContain('200');
    expect(result[0].label).not.toContain('Manual');
    expect(result[1].label).toBe('Atropina 1 mg');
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

  it('farmaco Adrenalina -> etiqueta "Adrenalina 1 mg" (kind canonico)', () => {
    const summary: RescueSummary = {
      session_id: 's6', patient_profile: 'Adulto', started_at: '2026-12-12T15:00:00Z', ended_at: null,
      events: [{ at: '2026-12-12T15:01:00Z', kind: 'Adrenaline', payload: {} }],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(1);
    expect(result[0].label).toBe('Adrenalina 1 mg');
    expect(result[0].kind).toBe('drug');
  });

  it('farmaco Amiodarone -> etiqueta "Amiodarona 300 mg" (kind canonico)', () => {
    const summary: RescueSummary = { session_id: 's7', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Amiodarone', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Amiodarona 300 mg');
  });

  it('farmaco Atropine -> etiqueta "Atropina 1 mg" (kind canonico)', () => {
    const summary: RescueSummary = { session_id: 's8', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Atropine', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Atropina 1 mg');
  });

  it('farmaco Lidocaine -> etiqueta "Lidocaína 100 mg"', () => {
    const summary: RescueSummary = { session_id: 's9', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Lidocaine', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Lidocaína 100 mg');
  });

  it('farmaco Adenosine -> etiqueta "Adenosina 6 mg"', () => {
    const summary: RescueSummary = { session_id: 's10', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Adenosine', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Adenosina 6 mg');
  });

  it('farmaco Dopamine -> etiqueta "Dopamina 400 mg"', () => {
    const summary: RescueSummary = { session_id: 's11', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Dopamine', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Dopamina 400 mg');
  });

  it('farmaco Aminophylline -> etiqueta "Aminofilina 250 mg"', () => {
    const summary: RescueSummary = { session_id: 's12', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Aminophylline', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Aminofilina 250 mg');
  });

  it('farmaco Naloxone -> etiqueta "Naloxona 0,4 mg"', () => {
    const summary: RescueSummary = { session_id: 's13', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Naloxone', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Naloxona 0,4 mg');
  });

  it('kind Oxygen -> etiqueta "Inhalación de oxígeno"', () => {
    const summary: RescueSummary = { session_id: 's14', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Oxygen', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Inhalación de oxígeno');
  });

  it('kind Ventilation -> etiqueta "Ventilación"', () => {
    const summary: RescueSummary = { session_id: 's15', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Ventilation', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Ventilación');
  });

  it('kind Intubation -> etiqueta "Intubación traqueal"', () => {
    const summary: RescueSummary = { session_id: 's16', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Intubation', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Intubación traqueal');
  });

  it('kind CervicalSupport -> etiqueta "Soporte para el cuello"', () => {
    const summary: RescueSummary = { session_id: 's17', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'CervicalSupport', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Soporte para el cuello');
  });

  it('kind Hemostasis -> etiqueta "Detener la hemorragia"', () => {
    const summary: RescueSummary = { session_id: 's18', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Hemostasis', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Detener la hemorragia');
  });

  it('kind Bandage -> etiqueta "Vendado"', () => {
    const summary: RescueSummary = { session_id: 's19', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Bandage', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Vendado');
  });

  it('kind Immobilization -> etiqueta "Inmovilizado"', () => {
    const summary: RescueSummary = { session_id: 's20', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Immobilization', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Inmovilizado');
  });

  it('VitalsSnapshot con payload {fc, spo2, fr} -> etiqueta con valores', () => {
    const summary: RescueSummary = { session_id: 's21', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'VitalsSnapshot', payload: { fc: 72, spo2: 98, fr: 16 } }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Constantes: FC 72 ppm, SpO2 98 %, FR 16 rpm');
  });

  it('VitalsSnapshot con fc null, spo2 presente, fr null -> omitir FC y FR', () => {
    const summary: RescueSummary = { session_id: 's22', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'VitalsSnapshot', payload: { fc: null, spo2: 98, fr: null } }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Constantes: SpO2 98 %');
  });

  it('VitalsSnapshot con todos null -> "Constantes vitales"', () => {
    const summary: RescueSummary = { session_id: 's23', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'VitalsSnapshot', payload: { fc: null, spo2: null, fr: null } }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Constantes vitales');
  });

  it('legacy Amiodarona -> etiqueta canonica Amiodarona 300 mg', () => {
    const summary: RescueSummary = { session_id: 's24', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Amiodarona', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Amiodarona 300 mg');
  });

  it('legacy Atropina -> etiqueta canonica Atropina 1 mg', () => {
    const summary: RescueSummary = { session_id: 's25', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Atropina', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Atropina 1 mg');
  });

  it('legacy Intubacion -> etiqueta "Intubación traqueal"', () => {
    const summary: RescueSummary = { session_id: 's26', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Intubacion', payload: null }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Intubación traqueal');
  });

  it('PowerOn -> "Encendido" (mantenido)', () => {
    const summary: RescueSummary = { session_id: 's27', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'PowerOn', payload: {} }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('Encendido');
    expect(result[0].kind).toBe('power-on');
  });

  it('Shock (rama actual) -> etiqueta con joules y modo', () => {
    const summary: RescueSummary = { session_id: 's28', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'Shock', payload: { julios: 200, modo: 'Manual' } }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toContain('200 J Manual');
  });

  it('Kind desconocido con payload -> fallback muestra payload o kind', () => {
    const summary: RescueSummary = { session_id: 's29', patient_profile: 'Adulto', started_at: '2026-12-12T15:01:00Z', ended_at: null, events: [{ at: '2026-12-12T15:01:00Z', kind: 'CustomEvent', payload: { foo: 'bar' } }] };
    const result = deriveRescueEvents(summary);
    expect(result[0].label).toBe('{"foo":"bar"}');
  });

  it('ended_at sin eventos devuelve al menos el evento final', () => {
    const summary: RescueSummary = {
      session_id: 's-end-only',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T10:00:00Z',
      ended_at: '2026-12-12T10:05:00Z',
      events: [],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toEqual([
      { t: '2026-12-12T10:05:00Z', kind: 'rescue-end', label: 'Rescate finalizado' },
    ]);
  });

  it('VitalsSnapshot con payload null no lanza y devuelve etiqueta genérica', () => {
    const summary: RescueSummary = {
      session_id: 's-vitals-null',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T10:00:00Z',
      ended_at: null,
      events: [{ at: '2026-12-12T10:01:00Z', kind: 'VitalsSnapshot', payload: null }],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ kind: 'vitals-snapshot', label: 'Constantes vitales' });
  });

  it('VitalsSnapshot con payload malformado (string) no lanza y devuelve etiqueta genérica', () => {
    const summary: RescueSummary = {
      session_id: 's-vitals-bad',
      patient_profile: 'Adulto',
      started_at: '2026-12-12T10:00:00Z',
      ended_at: null,
      events: [{ at: '2026-12-12T10:01:00Z', kind: 'VitalsSnapshot', payload: 'nope' as unknown as null }],
    };
    const result = deriveRescueEvents(summary);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ kind: 'vitals-snapshot', label: 'Constantes vitales' });
  });
});

import { describe, expect, it } from 'vitest';

import { derive12Leads } from './derive12Leads';

describe('derive12Leads', () => {
  it('devuelve exactamente las 12 claves estándar', () => {
    const ecg = [1, 2, 3, 4, 5];
    const result = derive12Leads(ecg, 100);
    const expectedKeys = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
    expect(Object.keys(result)).toEqual(expectedKeys);
  });

  it('todas las series tienen la misma longitud que la entrada', () => {
    const ecg = [1, 2, 3, 4, 5];
    const result = derive12Leads(ecg, 100);
    const lengths = Object.values(result).map(arr => arr.length);
    expect(lengths).toEqual([5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]);
  });

  it('entrada vacía → 12 arrays vacíos sin lanzar error', () => {
    const ecg: number[] = [];
    const result = derive12Leads(ecg, 100);
    const lengths = Object.values(result).map(arr => arr.length);
    expect(lengths).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('determinismo: misma entrada → misma salida', () => {
    const ecg = [0.5, -0.2, 1.3];
    const result1 = derive12Leads(ecg, 100);
    const result2 = derive12Leads(ecg, 100);
    expect(result1).toEqual(result2);
  });

  it('valor concreto de la fórmula: para x=[1,0], I = k·1', () => {
    const ecg = [1, 0];
    const result = derive12Leads(ecg, 100);
    // La derivación I debe ser una combinación lineal; con k=1 esperamos que I[0] === 1
    expect(result.I[0]).toBe(1);
  });
});
import { describe, expect, it } from 'vitest';

import { DEFAULT_ENERGY_JOULES, ENERGY_STEPS } from './energySteps';
import { stepEnergy } from '../ManualPanel/energyLadder';

describe('energySteps (Caso 1 — escalera del manual)', () => {
  it('exige los 23 escalones del manual D30 {1..10,15,20,25,30,50,70,100,120,150,170,200,300,360} J', () => {
    expect(ENERGY_STEPS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360]);
    expect(ENERGY_STEPS).toHaveLength(23);
  });

  it('DEFAULT_ENERGY_JOULES sigue siendo 200', () => {
    expect(DEFAULT_ENERGY_JOULES).toBe(200);
  });

  it('clamp en los extremos 1 y 360 (stepEnergy no sale de la escalera)', () => {
    expect(stepEnergy(1, -1)).toBe(1);
    expect(stepEnergy(360, 1)).toBe(360);
    expect(stepEnergy(200, 1)).toBe(300);
    expect(stepEnergy(200, -1)).toBe(170);
    expect(stepEnergy(10, 1)).toBe(15);
    expect(stepEnergy(10, -1)).toBe(9);
    expect(stepEnergy(360, -1)).toBe(300);
  });
});

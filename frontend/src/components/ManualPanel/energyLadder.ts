import { DEFAULT_ENERGY_JOULES, ENERGY_STEPS, nextStep } from '../PhysicalPanel/energySteps';

/** Escalera D30 (reexporta la fuente única) para el selector Manual. */
export const MANUAL_ENERGY_STEPS = ENERGY_STEPS;
export const DEFAULT_MANUAL_ENERGY_JOULES = DEFAULT_ENERGY_JOULES;

/** Escalones de energía (alias directo a la fuente única). */
export const ENERGY_VALUES = ENERGY_STEPS;

/** Avanza/retrocede un escalón en la escalera D30, con clamp en extremos. */
export function stepEnergy(current: number, direction: -1 | 1): number {
  return nextStep(current, direction);
}

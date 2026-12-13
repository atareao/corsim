import { DEFAULT_ENERGY_JOULES, ENERGY_STEPS } from '../PhysicalPanel/energySteps';

/** Escalera D30 (reexporta la fuente única) para el selector Manual. */
export const MANUAL_ENERGY_STEPS = ENERGY_STEPS;
export const DEFAULT_MANUAL_ENERGY_JOULES = DEFAULT_ENERGY_JOULES;

/** Escalones de energía (alias directo a la fuente única). */
export const ENERGY_VALUES = ENERGY_STEPS;

/** Avanza/retrocede un escalón en la escalera D30, con clamp en extremos. */
export function stepEnergy(current: number, direction: -1 | 1): number {
  const idx = ENERGY_STEPS.indexOf(current);
  if (idx < 0) {
    const nextIdx = direction === 1
      ? ENERGY_STEPS.findIndex((v) => v > current)
      : [...ENERGY_STEPS].reverse().findIndex((v) => v < current);
    if (direction === 1) return ENERGY_STEPS[nextIdx === -1 ? ENERGY_STEPS.length - 1 : nextIdx];
    const rev = [...ENERGY_STEPS].reverse();
    return rev[nextIdx === -1 ? rev.length - 1 : nextIdx];
  }
  const next = idx + direction;
  return ENERGY_STEPS[Math.min(ENERGY_STEPS.length - 1, Math.max(0, next))];
}

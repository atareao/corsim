/**
 * Escalera D30 única (fuente de verdad frontend) para energía de desfibrilación.
 * Debe mantenerse alineada con el `EnergyLadder` generado por el backend.
 */
export const ENERGY_STEPS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360];

export const DEFAULT_ENERGY_JOULES = 200;

/** Ajusta un valor arbitrario al escalón más cercano de la escalera D30. */
export function clampToStep(joules: number): number {
  let best = ENERGY_STEPS[0];
  for (const step of ENERGY_STEPS) {
    if (Math.abs(step - joules) < Math.abs(best - joules)) {
      best = step;
    }
  }
  return best;
}

/** Avanza/retrocede un escalón desde `current`, con clamp en extremos. */
export function nextStep(current: number, direction: -1 | 1): number {
  const snapped = clampToStep(current);
  const index = ENERGY_STEPS.indexOf(snapped);
  const nextIndex = Math.min(Math.max(index + direction, 0), ENERGY_STEPS.length - 1);
  return ENERGY_STEPS[nextIndex];
}

/** Alias histórico usado por el panel Manual. */
export const stepEnergy = nextStep;

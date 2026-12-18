import type { RescueEvent } from './summaryExport';

/**
 * Formatea un timestamp ISO a HH:MM:SS en hora local es-ES, sin hour12.
 * Misma lógica que usa EventsModal/FullDisclosureModal (antes duplicado).
 * Se extrae aquí para compartir entre deriveRescueEvents, EventsModal y FullDisclosureModal.
 */
export function formatEventTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('es-ES', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

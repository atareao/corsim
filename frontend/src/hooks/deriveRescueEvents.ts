import type { RescueSummary } from '../utils/summaryExport';

/**
 * Deriva eventos unificados de rescate a partir del summary del backend.
 *
 * Recibe un `RescueSummary` y devuelve un array de eventos
 * `{ t, kind, label }` con:
 *   - `t`: instante ISO-8601 del evento
 *   - `kind`: tipo canónico ('power-on', 'drug', 'intubation', 'shock', 'rescue-end')
 *   - `label`: cadena legible en español con detalles (joules, modo, etc.)
 *
 * No inventa campos del summary: usa `at`, `kind`, `payload` tal como vienen.
 * Si `summary.ended_at` está presente, añade un evento final 'rescue-end'.
 */
export function deriveRescueEvents(summary: RescueSummary): { t: string; kind: string; label: string }[] {
  if (!summary?.events || summary.events.length === 0) {
    return [];
  }

  const mappedEvents = summary.events
    .map((event) => {
      const t = event.at;
      const kind = event.kind;
      const payload = event.payload ?? null;

      let label: string;

      // PowerOn: sin payload necesario
      if (kind === 'PowerOn') {
        label = 'Encendido';
        return { t, kind: 'power-on', label };
      }

      // Drug / fármaco: payload vacío o objeto simple (sin julios/modo)
      if (kind === 'Adrenaline' || kind === 'Amiodarona' || kind === 'Atropina') {
        // Mapear nombres a español para etiquetas
        const drugLabels: Record<string, string> = {
          Adrenaline: 'Adrenalina',
          Amiodarona: 'Amiodarona',
          Atropina: 'Atropina',
        };
        const drugLabel = drugLabels[kind] ?? kind;
        if (payload === null || payload === undefined || Object.keys(payload).length === 0) {
          label = drugLabel;
        } else if (typeof payload === 'object') {
          // Filtrar julios/modo del payload para fármacos
          const record = payload as Record<string, unknown>;
          const filtered = Object.fromEntries(
            Object.entries(record).filter(([k]) => k !== 'julios' && k !== 'modo')
          );
          if (Object.keys(filtered).length === 0) {
            label = drugLabel;
          } else {
            // Incluir nombre del fármaco + payload filtrado
            label = `${drugLabel} ${JSON.stringify(filtered)}`;
          }
        } else {
          label = String(payload);
        }
        return { t, kind: 'drug', label };
      }

      // Intubación
      if (kind === 'Intubacion') {
        if (payload === null || payload === undefined) {
          label = 'Intubación';
        } else if (typeof payload === 'string') {
          label = payload;
        } else {
          label = JSON.stringify(payload);
        }
        return { t, kind: 'intubation', label };
      }

      // Shock: payload con julios y modo
      if (kind === 'Shock') {
        if (typeof payload === 'object' && payload !== null) {
          const record = payload as Record<string, unknown>;
          const julios = 'julios' in record ? `${String(record.julios)} J` : '';
          const modo = 'modo' in record ? String(record.modo) : '';
          label = [julios, modo].filter(Boolean).join(' ');
          if (!label) label = 'Descarga';
        } else if (typeof payload === 'string') {
          label = payload;
        } else {
          label = 'Descarga';
        }
        return { t, kind: 'shock', label };
      }

      // Eventos desconocidos: usar payload si hay, si no el kind
      if (payload === null || payload === undefined) {
        label = kind;
      } else if (typeof payload === 'object') {
        label = JSON.stringify(payload);
      } else {
        label = String(payload);
      }
      return { t, kind, label };
    })
    // Filtrar eventos que no pudieran mapearse (defensa)
    .filter((e): e is { t: string; kind: string; label: string } => !!e.t && !!e.label);

  // Añadir evento de fin de rescate si ended_at está presente
  if (summary.ended_at) {
    mappedEvents.push({
      t: summary.ended_at,
      kind: 'rescue-end',
      label: 'Rescate finalizado',
    });
  }

  return mappedEvents;
}

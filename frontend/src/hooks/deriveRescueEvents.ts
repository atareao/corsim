import type { RescueSummary } from '../utils/summaryExport';

/**
 * Deriva eventos unificados de rescate a partir del summary del backend.
 *
 * Recibe un `RescueSummary` y devuelve un array de eventos
 * `{ t, kind, label }` con:
 *   - `t`: instante ISO-8601 del evento
 *   - `kind`: tipo canónico ('power-on', 'drug', 'intubation', 'shock', 'rescue-end', 'vitals-snapshot')
 *   - `label`: cadena legible en español con detalles (joules, modo, nombres de fármacos, constantes vitales, etc.)
 *
 * No inventa campos del summary: usa `at`, `kind`, `payload` tal como vienen.
 * Si `summary.ended_at` está presente, añade un evento final 'rescue-end'.
 */
export function deriveRescueEvents(summary: RescueSummary): { t: string; kind: string; label: string }[] {
  const baseEvents = summary?.events ?? [];

  const mappedEvents = baseEvents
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

      // Fármacos: mapear kind canónico a etiqueta en español
      if (kind === 'Adrenaline') {
        label = 'Adrenalina 1 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Amiodarone') {
        label = 'Amiodarona 300 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Atropine') {
        label = 'Atropina 1 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Lidocaine') {
        label = 'Lidocaína 100 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Adenosine') {
        label = 'Adenosina 6 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Dopamine') {
        label = 'Dopamina 400 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Aminophylline') {
        label = 'Aminofilina 250 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Naloxone') {
        label = 'Naloxona 0,4 mg';
        return { t, kind: 'drug', label };
      }

      // Fármaco legacy: Amiodarona -> Amiodarona 300 mg, Atropina -> Atropina 1 mg
      if (kind === 'Amiodarona') {
        label = 'Amiodarona 300 mg';
        return { t, kind: 'drug', label };
      }
      if (kind === 'Atropina') {
        label = 'Atropina 1 mg';
        return { t, kind: 'drug', label };
      }

      // Intubación (canónica + legacy)
      if (kind === 'Intubation' || kind === 'Intubacion') {
        label = 'Intubación traqueal';
        return { t, kind: 'intubation', label };
      }

      // Tratamientos
      if (kind === 'Oxygen') {
        label = 'Inhalación de oxígeno';
        return { t, kind: 'treatment', label };
      }
      if (kind === 'Ventilation') {
        label = 'Ventilación';
        return { t, kind: 'treatment', label };
      }
      if (kind === 'CervicalSupport') {
        label = 'Soporte para el cuello';
        return { t, kind: 'treatment', label };
      }
      if (kind === 'Hemostasis') {
        label = 'Detener la hemorragia';
        return { t, kind: 'treatment', label };
      }
      if (kind === 'Bandage') {
        label = 'Vendado';
        return { t, kind: 'treatment', label };
      }
      if (kind === 'Immobilization') {
        label = 'Inmovilizado';
        return { t, kind: 'treatment', label };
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

      // VitalsSnapshot: from payload { fc, spo2, fr }
      if (kind === 'VitalsSnapshot') {
        if (typeof payload !== 'object' || payload === null) {
          return { t, kind: 'vitals-snapshot', label: 'Constantes vitales' };
        }
        const record = payload as Record<string, unknown>;
        const fc = typeof record.fc === 'number' ? record.fc : null;
        const spo2 = typeof record.spo2 === 'number' ? record.spo2 : null;
        const fr = typeof record.fr === 'number' ? record.fr : null;
        if (fc !== null && spo2 !== null && fr !== null) {
          label = `Constantes: FC ${fc} ppm, SpO2 ${spo2} %, FR ${fr} rpm`;
        } else if (fc === null && spo2 !== null && fr === null) {
          label = `Constantes: SpO2 ${spo2} %`;
        } else if (fc === null && spo2 === null && fr === null) {
          label = 'Constantes vitales';
        } else {
          // Some combination - build what we can
          const parts: string[] = [];
          if (fc !== null) parts.push(`FC ${fc} ppm`);
          if (spo2 !== null) parts.push(`SpO2 ${spo2} %`);
          if (fr !== null) parts.push(`FR ${fr} rpm`);
          if (parts.length > 0) {
            label = `Constantes: ${parts.join(', ')}`;
          } else {
            label = 'Constantes vitales';
          }
        }
        return { t, kind: 'vitals-snapshot', label };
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

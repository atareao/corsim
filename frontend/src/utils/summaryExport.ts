/**
 * Resumen de rescate tal como lo devuelve `GET /api/sessions/{id}/summary`
 * (`backend/crates/store::RescueSummary`): `session_id` es un string
 * (newtype `SessionId` serializado como texto) y el `payload` de `Shock`
 * es `{ julios: number, modo: string }`.
 */
export interface RescueEvent {
  at: string;
  kind: string;
  payload: unknown;
}

export interface RescueSummary {
  session_id: string;
  patient_profile: string;
  started_at: string;
  ended_at: string | null;
  events: RescueEvent[];
}

/** Serializa el resumen completo a JSON legible. */
export function summaryToJson(summary: RescueSummary): string {
  return JSON.stringify(summary, null, 2);
}

/**
 * Detalle legible de un evento a partir de su `payload` (única implementación
 * compartida por la tabla del panel y la columna `detalle` del CSV):
 * payload vacío/nulo → `''`; payload con `julios`/`modo` → `"200 J Manual"`;
 * string → el propio string; resto de objetos → JSON.
 */
export function formatEventDetail(payload: unknown): string {
  if (payload === null || payload === undefined) {
    return '';
  }
  if (typeof payload === 'string') {
    return payload;
  }
  if (typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    if ('julios' in record || 'modo' in record) {
      const julios = 'julios' in record ? `${String(record.julios)} J` : '';
      const modo = 'modo' in record ? String(record.modo) : '';
      return [julios, modo].filter(Boolean).join(' ');
    }
    if (Object.keys(record).length === 0) {
      return '';
    }
    return JSON.stringify(payload);
  }
  return String(payload);
}

/** Escapa un campo CSV: entrecomilla si contiene coma, comilla o salto de línea. */
function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Serializa la línea temporal a CSV (columnas `hora,tipo,detalle`). */
export function summaryToCsv(summary: RescueSummary): string {
  const lines = ['hora,tipo,detalle'];
  for (const event of summary.events) {
    lines.push(
      [event.at, event.kind, formatEventDetail(event.payload)].map(escapeCsvField).join(','),
    );
  }
  return lines.join('\n');
}

/**
 * Descarga `content` como fichero de texto mediante Blob + <a download>.
 * En jsdom hay que mockear `URL.createObjectURL`/`revokeObjectURL` y el click.
 */
export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

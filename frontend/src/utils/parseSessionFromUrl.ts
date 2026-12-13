export interface SessionFromUrl {
  sessionId: string | null;
}

/**
 * Lee el id de sesión de `?session=<id>`.
 * Función pura (no es un hook de React): se puede usar fuera de render.
 * Inyectable para tests: si `search` se omite, lee de `window.location.search`.
 */
export function parseSessionFromUrl(search?: string): SessionFromUrl {
  const raw = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(raw);
  const value = params.get('session');
  if (value === null) {
    return { sessionId: null };
  }
  const trimmed = value.trim();
  return { sessionId: trimmed.length > 0 ? trimmed : null };
}

import { useEffect, useRef, useState } from 'react';

/** Contrato de creación de sesión (backend): `POST /api/sessions` sin body → `{"id":"<uuid>"}`. */
export type CreateSessionFn = () => Promise<string>;

/** `fetch` mínimo para crear la sesión (inyectable en tests). */
export type SessionFetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<{ ok: boolean; status: number; json?: () => Promise<unknown> }>;

/**
 * Crea una sesión en el backend y devuelve su id.
 * El stream SSE (`GET /api/session/{id}/stream?role=monitor`) y los comandos
 * (`POST /api/session/{id}/command`) usan ese id; el rol de la vista `/` es `monitor`.
 */
export async function createSessionViaFetch(fetchFn?: SessionFetchLike): Promise<string> {
  const doFetch: SessionFetchLike =
    fetchFn ?? ((input, init) => globalThis.fetch(input, init));
  const response = await doFetch('/api/sessions', { method: 'POST' });
  if (!response.ok) {
    throw new Error(`Error al crear la sesión (${response.status})`);
  }
  if (!response.json) {
    throw new Error('Respuesta de creación de sesión sin cuerpo JSON');
  }
  const body = (await response.json()) as { id?: unknown };
  if (typeof body?.id !== 'string' || body.id.length === 0) {
    throw new Error('Respuesta de creación de sesión sin id');
  }
  return body.id;
}

export interface SessionBootstrap {
  sessionId: string | null;
  error: boolean;
}

/**
 * Bootstrap de sesión con guard de una sola creación por montaje:
 * la promesa se cachea en un ref, así el doble efecto de StrictMode
 * (setup → cleanup → setup) reutiliza la misma petición POST.
 */
export function useCreateSession(enabled: boolean, createSession: CreateSessionFn): SessionBootstrap {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const promiseRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    promiseRef.current ??= createSession();
    let alive = true;
    promiseRef.current.then(
      (id) => {
        if (alive) {
          setSessionId(id);
        }
      },
      () => {
        if (alive) {
          setError(true);
        }
      },
    );
    return () => {
      alive = false;
    };
  }, [enabled, createSession]);

  return { sessionId, error };
}

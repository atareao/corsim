/**
 * Lógica pura y testeable del service worker de app-shell.
 *
 * `public/sw.js` es un service worker clásico (sin módulos ES), por lo que
 * mantiene una copia autocontenida de esta lógica: mantener ambas en sincronía.
 */
export const SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

export const CACHE_NAME = 'corsim-shell-v1';

export interface SwCaches {
  match(
    request: Request | string,
    options?: { ignoreSearch?: boolean },
  ): Promise<Response | undefined>;
  open(name: string): Promise<{
    put(request: Request | string, response: Response): Promise<void>;
  }>;
  keys(): Promise<string[]>;
  delete(key: string): Promise<boolean>;
}

export interface SwDeps {
  caches: SwCaches;
  fetch: (request: Request | string) => Promise<Response>;
  origin: string;
}

/**
 * Determina si la petición debe pasar directamente a la red sin manejarla.
 */
export function shouldBypassRequest(request: Request, origin: string): boolean {
  if (request.method !== 'GET') {
    return true;
  }
  try {
    const url = new URL(request.url);
    if (url.origin !== origin) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

function isCacheableShellPath(pathname: string): boolean {
  if (pathname.startsWith('/assets/')) {
    return true;
  }
  return SHELL_URLS.includes(pathname);
}

/**
 * Maneja una petición fetch del SW. Devuelve `null` si la petición debe
 * ignorarse (no-GET o cross-origin), o una Promise<Response> si se maneja.
 */
export async function handleFetch(request: Request, deps: SwDeps): Promise<Response | null> {
  if (shouldBypassRequest(request, deps.origin)) {
    return null;
  }

  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    try {
      return await deps.fetch(request);
    } catch {
      return (await deps.caches.match('/index.html', { ignoreSearch: true })) ?? null;
    }
  }

  if (isCacheableShellPath(url.pathname)) {
    const cached = await deps.caches.match(request, { ignoreSearch: true });
    if (cached) {
      return cached;
    }
    const response = await deps.fetch(request);
    // Cachea solo respuestas OK de mismo origen (basic) para evitar guardar errores.
    if (response.ok && response.type === 'basic') {
      const copy = response.clone();
      try {
        const cache = await deps.caches.open(CACHE_NAME);
        await cache.put(request, copy);
      } catch {
        // No propagar fallos de escritura en cache (cuota, etc.).
      }
    }
    return response;
  }

  return null;
}

/**
 * Lógica de activate: borra las caches que no coincidan con CACHE_NAME.
 */
export async function handleActivate(
  caches: Pick<SwCaches, 'keys' | 'delete'>,
): Promise<void> {
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
}

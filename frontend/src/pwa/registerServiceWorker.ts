/**
 * Registro del service worker de app-shell.
 *
 * Solo se registra en producción (`import.meta.env.PROD`) y si el navegador
 * expone `navigator.serviceWorker`. En desarrollo y en tests es un no-op.
 * El contenedor y el modo son inyectables para tests sin tocar globals.
 */

export interface ServiceWorkerContainerLike {
  register(scriptURL: string): Promise<unknown>;
}

export interface RegisterServiceWorkerOptions {
  /** Fuerza el modo producción (tests); por defecto `import.meta.env.PROD`. */
  isProd?: boolean;
  /** Contenedor inyectable; por defecto `navigator.serviceWorker`. */
  serviceWorker?: ServiceWorkerContainerLike | null;
  /** URL del worker; por defecto `/sw.js`. */
  scriptUrl?: string;
}

const DEFAULT_SCRIPT_URL = '/sw.js';

function defaultContainer(): ServiceWorkerContainerLike | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }
  const container = navigator.serviceWorker as ServiceWorkerContainerLike | undefined;
  return container && typeof container.register === 'function' ? container : undefined;
}

/**
 * Registra `/sw.js` solo en producción y cuando hay soporte del navegador.
 * Devuelve la promesa del registro, o `undefined` si no aplica (dev/test/sin soporte).
 */
export function registerServiceWorker(
  options: RegisterServiceWorkerOptions = {},
): Promise<unknown> | undefined {
  const isProd = options.isProd ?? import.meta.env.PROD;
  if (!isProd) {
    return undefined;
  }

  const container = options.serviceWorker === undefined ? defaultContainer() : options.serviceWorker;
  if (!container || typeof container.register !== 'function') {
    return undefined;
  }

  return container.register(options.scriptUrl ?? DEFAULT_SCRIPT_URL);
}

export default registerServiceWorker;

import { afterEach, describe, expect, it, vi } from 'vitest';

import swSource from '../../public/sw.js?raw';
import { registerServiceWorker } from './registerServiceWorker';

describe('registerServiceWorker', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('en modo no-PROD no registra ningún service worker', () => {
    const register = vi.fn(async () => ({ scope: '/' }));
    const result = registerServiceWorker({ isProd: false, serviceWorker: { register } });
    expect(register).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it('con PROD y serviceWorker disponible registra /sw.js', async () => {
    const registration = { scope: '/' };
    const register = vi.fn(async () => registration);
    const result = registerServiceWorker({ isProd: true, serviceWorker: { register } });
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('/sw.js');
    await expect(result).resolves.toBe(registration);
  });

  it('sin serviceWorker en el navegador no falla ni registra', () => {
    expect(() => registerServiceWorker({ isProd: true, serviceWorker: undefined })).not.toThrow();
    expect(registerServiceWorker({ isProd: true, serviceWorker: null })).toBeUndefined();
  });

  it('sw.js cachea el app-shell, sirve /assets/* cache-first y navegación network-first con fallback', () => {
    expect(swSource).toContain('corsim-shell-v1');
    expect(swSource).toContain('/manifest.webmanifest');
    expect(swSource).toContain('/icon.svg');
    expect(swSource).toContain('/icon-192.png');
    expect(swSource).toContain('/icon-512.png');
    expect(swSource).toContain('/apple-touch-icon.png');
    expect(swSource).toContain('/index.html');
    expect(swSource).toContain('/assets/');
    expect(swSource).toContain("addEventListener('activate'");
    // Solo respuestas ok y escritura en cache con rechazo capturado.
    expect(swSource).toContain('response.ok');
    expect(swSource).toContain('.catch(() => {})');
    // Tradeoff documentado de skipWaiting/clients.claim.
    expect(swSource).toContain('skipWaiting');
    expect(swSource).toContain('clients.claim');
  });
});

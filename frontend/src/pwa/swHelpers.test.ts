import { describe, expect, it, vi } from 'vitest';

import { CACHE_NAME, SHELL_URLS, handleActivate, handleFetch } from './swHelpers';
import type { SwDeps } from './swHelpers';

const ORIGIN = 'https://corsim.test';

function makeResponse(
  body: string,
  init: { status?: number; type?: ResponseType } = {},
): Response {
  const response = new Response(body, { status: init.status ?? 200 });
  Object.defineProperty(response, 'type', { value: init.type ?? 'basic' });
  return response;
}

function makeRequest(
  url: string,
  init: { method?: string; mode?: string } = {},
): Request {
  return {
    method: init.method ?? 'GET',
    url,
    mode: init.mode ?? 'cors',
  } as unknown as Request;
}

interface MakeDepsOptions {
  cached?: Response;
  fetchImpl?: (request: Request) => Promise<Response>;
  putFails?: boolean;
}

function makeDeps(options: MakeDepsOptions = {}) {
  const put = vi.fn(async (): Promise<void> => {
    if (options.putFails) {
      throw new Error('quota exceeded');
    }
  });
  const cache = { put };
  const match = vi.fn(async (): Promise<Response | undefined> => options.cached);
  const open = vi.fn(async () => cache);
  const keys = vi.fn(async (): Promise<string[]> => []);
  const deleteCache = vi.fn(async (): Promise<boolean> => true);
  const fetchMock = vi.fn(
    options.fetchImpl ?? (async () => makeResponse('red')),
  );
  const deps: SwDeps = {
    caches: { match, open, keys, delete: deleteCache },
    fetch: fetchMock as unknown as SwDeps['fetch'],
    origin: ORIGIN,
  };
  return { deps, match, open, put, fetchMock, keys, deleteCache };
}

describe('swHelpers.handleFetch', () => {
  it('(a) navegación: network-first y, si la red falla, fallback a /index.html cacheado', async () => {
    const network = makeResponse('<html>online</html>');
    const cachedIndex = makeResponse('<html>offline</html>');
    const okSetup = makeDeps({
      cached: cachedIndex,
      fetchImpl: async () => network,
    });
    const navRequest = makeRequest(`${ORIGIN}/monitor`, { mode: 'navigate' });

    await expect(handleFetch(navRequest, okSetup.deps)).resolves.toBe(network);
    expect(okSetup.fetchMock).toHaveBeenCalledTimes(1);
    expect(okSetup.match).not.toHaveBeenCalled();

    const failSetup = makeDeps({
      cached: cachedIndex,
      fetchImpl: async () => {
        throw new TypeError('sin red');
      },
    });

    await expect(handleFetch(navRequest, failSetup.deps)).resolves.toBe(cachedIndex);
    expect(failSetup.match).toHaveBeenCalledWith('/index.html', { ignoreSearch: true });
  });

  it('(b) asset /assets/*: cache-first y solo cachea respuestas ok', async () => {
    const cached = makeResponse('desde cache');
    const hitSetup = makeDeps({ cached });
    const assetRequest = makeRequest(`${ORIGIN}/assets/app-abc123.js`);

    await expect(handleFetch(assetRequest, hitSetup.deps)).resolves.toBe(cached);
    expect(hitSetup.fetchMock).not.toHaveBeenCalled();

    const fresh = makeResponse('desde red');
    const missSetup = makeDeps({ fetchImpl: async () => fresh });
    await expect(handleFetch(assetRequest, missSetup.deps)).resolves.toBe(fresh);
    expect(missSetup.put).toHaveBeenCalledTimes(1);
    expect(missSetup.put).toHaveBeenCalledWith(assetRequest, expect.any(Response));
    expect(missSetup.open).toHaveBeenCalledWith(CACHE_NAME);

    const errorResponse = makeResponse('error', { status: 500 });
    const errorSetup = makeDeps({ fetchImpl: async () => errorResponse });
    const errorResult = await handleFetch(assetRequest, errorSetup.deps);
    expect(errorResult?.status).toBe(500);
    expect(errorSetup.put).not.toHaveBeenCalled();
  });

  it('(b) si cache.put rechaza, handleFetch devuelve la respuesta sin propagar el error', async () => {
    const fresh = makeResponse('desde red');
    const setup = makeDeps({ fetchImpl: async () => fresh, putFails: true });
    const assetRequest = makeRequest(`${ORIGIN}/assets/app-abc123.js`);

    await expect(handleFetch(assetRequest, setup.deps)).resolves.toBe(fresh);
    expect(setup.put).toHaveBeenCalledTimes(1);
  });

  it('(c) ignora (null) peticiones no-GET y cross-origin sin tocar red ni cache', async () => {
    const setup = makeDeps();

    await expect(
      handleFetch(makeRequest(`${ORIGIN}/assets/app.js`, { method: 'POST' }), setup.deps),
    ).resolves.toBeNull();
    await expect(
      handleFetch(makeRequest('https://otro.test/assets/app.js'), setup.deps),
    ).resolves.toBeNull();

    expect(setup.fetchMock).not.toHaveBeenCalled();
    expect(setup.match).not.toHaveBeenCalled();
    expect(setup.put).not.toHaveBeenCalled();
  });

  it('SHELL_URLS incluye los PNG de instalabilidad además del shell base', () => {
    expect(SHELL_URLS).toContain('/icon-192.png');
    expect(SHELL_URLS).toContain('/icon-512.png');
    expect(SHELL_URLS).toContain('/apple-touch-icon.png');
    expect(SHELL_URLS).toContain('/manifest.webmanifest');
    expect(SHELL_URLS).toContain('/index.html');
  });
});

describe('swHelpers.handleActivate', () => {
  it('(d) borra las caches viejas y conserva la actual', async () => {
    const keys = vi.fn(async (): Promise<string[]> => [
      'corsim-shell-v0',
      CACHE_NAME,
      'corsim-shell-v99',
    ]);
    const deleteCache = vi.fn(async (): Promise<boolean> => true);

    await handleActivate({ keys, delete: deleteCache });

    expect(deleteCache).toHaveBeenCalledTimes(2);
    expect(deleteCache).toHaveBeenCalledWith('corsim-shell-v0');
    expect(deleteCache).toHaveBeenCalledWith('corsim-shell-v99');
    expect(deleteCache).not.toHaveBeenCalledWith(CACHE_NAME);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createSessionViaFetch } from './useCreateSession';

describe('createSessionViaFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hace POST /api/sessions (sin body) y devuelve el id', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'uuid-1' }),
    }));
    await expect(createSessionViaFetch(fetchFn)).resolves.toBe('uuid-1');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/api/sessions', { method: 'POST' });
  });

  it('lanza si la respuesta no es ok', async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
    await expect(createSessionViaFetch(fetchFn)).rejects.toThrow(/500/);
  });

  it('lanza si el cuerpo no trae id', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await expect(createSessionViaFetch(fetchFn)).rejects.toThrow(/id/);
  });
});

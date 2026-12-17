import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, useTheme } from '../ThemeProvider';
import type { VisualTheme } from '../ThemeProvider';

describe('ThemeProvider', () => {
  it('renders with default theme "default"', () => {
    const { result } = renderHook(() => useTheme(), {
      wrapper: ThemeProvider,
    });

    expect(result.current.theme).toBe('default');
  });

  it('useTheme returns default design-tokens on initialization', () => {
    const { result } = renderHook(() => useTheme(), {
      wrapper: ThemeProvider,
    });

    // Default theme tokens should match the design tokens colors
    expect(result.current.tokens.colors.screenBackground).toBe('#05080d');
    expect(result.current.tokens.colors.bodyCharcoal).toBe('#23272e');
    expect(result.current.tokens.colors.textPrimary).toBe('#e8eef5');
    expect(result.current.tokens.colors.buttonFace).toBe('#3a3f47');
  });

  it('falls back to default theme when fetch fails', async () => {
    const mockFetch = vi.fn(async () => {
      throw new Error('Network error');
    });

    const { result } = renderHook(() => useTheme({ fetchFn: mockFetch }), {
      wrapper: ThemeProvider,
    });

    // Allow the fallback to settle (macrotask flush; process.nextTick unavailable in jsdom)
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(result.current.theme).toBe('default');
    expect(result.current.tokens.colors.screenBackground).toBe('#05080d');
  });

  it('changes theme to high_contrast and tokens.colors differ from default', async () => {
    // Prevent the mount fetch from overriding the theme change
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ theme: 'default' }),
    } as Response);

    const { result } = renderHook(() => useTheme(), {
      wrapper: ThemeProvider,
    });

    // Wait for mount fetch to settle
    await act(async () => {
      await Promise.resolve();
    });

    // Start at default
    expect(result.current.theme).toBe('default');
    expect(result.current.tokens.colors.screenBackground).toBe('#05080d');

    // Switch to high_contrast
    act(() => {
      result.current.setTheme('high_contrast');
    });

    // Theme should be high_contrast
    expect(result.current.theme).toBe('high_contrast');

    // Tokens should differ from default (high contrast colors)
    expect(result.current.tokens.colors.screenBackground).toBe('#000000');
    expect(result.current.tokens.colors.ecg).toBe('#00ff60');
    expect(result.current.tokens.colors.textPrimary).toBe('#ffffff');
    expect(result.current.tokens.colors.spo2).toBe('#00e5ff');
    expect(result.current.tokens.colors.resp).toBe('#ffd000');
    // therapyPanel should be black in high contrast vs dark blue in default
    expect(result.current.tokens.colors.therapyPanel).toBe('#000000');

    fetchSpy.mockRestore();
  });

  it('setTheme envía PUT a /api/theme con body {role:\'instructor\', theme:<nuevo>} y mantiene estado local aunque falle el PUT', async () => {
    // Mount GET devuelve el tema por defecto; el PUT falla para verificar resiliencia.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (init?.method === 'PUT') {
        throw new Error('Network error on PUT');
      }
      if (url.startsWith('/api/theme')) {
        return {
          ok: true,
          json: async () => ({ theme: 'default' }),
        } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    });

    const { result } = renderHook(() => useTheme(), {
      wrapper: ThemeProvider,
    });

    // Esperar a que el fetch de montaje se resuelva
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.theme).toBe('default');

    // Cambiar tema: debe actualizarse localmente aunque el PUT falle
    await act(async () => {
      result.current.setTheme('high_contrast');
      // Dejar que la promesa rechazada del PUT se procese
      await Promise.resolve();
    });

    // El estado local se mantiene (actualización optimista resiliente)
    expect(result.current.theme).toBe('high_contrast');

    // Verificar que se envió el PUT con el body esperado
    const putCall = fetchSpy.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(putCall).toBeDefined();
    expect(putCall?.[0]).toBe('/api/theme');
    expect(putCall?.[1]?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(putCall?.[1]?.body).toBe(
      JSON.stringify({ role: 'instructor', theme: 'high_contrast' }),
    );

    fetchSpy.mockRestore();
  });

  it('useTheme({ forceRefresh: true }) provoca petición a /api/theme?forceRefresh=true', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ theme: 'default' }),
    } as Response);

    renderHook(() => useTheme({ forceRefresh: true }), {
      wrapper: ThemeProvider,
    });

    // Esperar a que los efectos (mount + forceRefresh) se ejecuten
    await act(async () => {
      await Promise.resolve();
    });

    const urls = fetchSpy.mock.calls.map(([input]) =>
      typeof input === 'string' ? input : input.toString(),
    );
    expect(urls).toContain('/api/theme?forceRefresh=true');

    fetchSpy.mockRestore();
  });

  it('forceRefresh actualiza el tema observable (mount=default, refresh=high_contrast)', async () => {
    // Mock por URL: el mount devuelve default, el forceRefresh devuelve high_contrast.
    // Ambas resuelven de inmediato (sin carrera artificial) para validar el efecto observable.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('forceRefresh=true')) {
        return {
          ok: true,
          json: async () => ({ theme: 'high_contrast' }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ theme: 'default' }),
      } as Response;
    });

    const { result } = renderHook(() => useTheme({ forceRefresh: true }), {
      wrapper: ThemeProvider,
    });

    // Flush: fetch + json + setState -> re-render. Usamos dos act para asegurar.
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.theme).toBe('high_contrast');

    fetchSpy.mockRestore();
  });

  it('race mount vs forceRefresh: mount en vuelo es ignorado cuando refresh completa primero (guard de secuencia)', async () => {
    // Simulación de carrera real: el efecto mount del provider y el efecto forceRefresh
    // del hook empiezan sus fetches en el mismo ciclo de render, pero el guard
    // requestSeq garantiza que la petición cuya resolución llegue tarde sea ignorada.
    let resolveMount!: (value: { theme: VisualTheme }) => void;
    const mountPromise = new Promise<{ theme: VisualTheme }>((resolve) => {
      resolveMount = resolve;
    });

    let resolveRefresh!: (value: { theme: VisualTheme }) => void;
    const refreshPromise = new Promise<{ theme: VisualTheme }>((resolve) => {
      resolveRefresh = resolve;
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : (input as Request).url;
      if (url.includes('forceRefresh=true')) {
        return Promise.resolve({
          ok: true,
          json: () => refreshPromise,
        } as unknown as Response);
      }
      // Mount: queda pendiente; su resolución es indistinta al order porque el guard
      // compara id contra requestSeq.current. Lo importante es que, pase lo que pase,
      // el tema final debe ser 'high_contrast' gracias al mecanismo last-request-wins.
      return Promise.resolve({
        ok: true,
        json: () => mountPromise,
      } as unknown as Response);
    });

    const { result } = renderHook(() => useTheme({ forceRefresh: true }), {
      wrapper: ThemeProvider,
    });

    // El refresh (petición más reciente, id mayor por ++requestSeq.current) resuelve primero.
    await act(async () => {
      resolveRefresh({ theme: 'high_contrast' });
      await refreshPromise;
      // Flush extra para que el setState del refetch provoque re-render inmediato.
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Después de que refresh ya ganó, afirmar que el tema es high_contrast.
    expect(result.current.theme).toBe('high_contrast');

    // Ahora simular que el mount late: su promesa se resuelve después.
    // Gracias al guard (id === requestSeq.current falla), este setState no debe
    // pisar el tema fresco; el tema se mantiene en high_contrast.
    await act(async () => {
      resolveMount({ theme: 'default' });
      await mountPromise;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // El tema persiste en high_contrast: la respuesta tardía del mount fue ignorada.
    expect(result.current.theme).toBe('high_contrast');

    fetchSpy.mockRestore();
  });

  it('modo testing (fetchFn + forceRefresh) llama a fetchFn una sola vez', async () => {
    const mockFetch = vi.fn(async () => ({ theme: 'default' as const }));

    renderHook(() => useTheme({ fetchFn: mockFetch, forceRefresh: true }), {
      wrapper: ThemeProvider,
    });

    await act(async () => {
      await Promise.resolve();
    });

    // Un único efecto consolidado: no debe haber doble petición.
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
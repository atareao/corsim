import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, useTheme } from '../ThemeProvider';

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
});
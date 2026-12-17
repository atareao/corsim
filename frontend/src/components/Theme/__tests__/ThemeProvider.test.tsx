import { renderHook } from '@testing-library/react';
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
});
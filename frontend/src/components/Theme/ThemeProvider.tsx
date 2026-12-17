import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { getTokensForTheme, tokens } from '../../theme/designTokens';
import type { DesignTokens } from '../../theme/tokens';

export type VisualTheme = 'default' | 'high_contrast' | 'custom';

interface ThemeContextValue {
  theme: VisualTheme;
  tokens: DesignTokens;
  setTheme: (theme: VisualTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: VisualTheme;
}

interface UseThemeOptions {
  fetchFn?: () => Promise<{ theme: VisualTheme }>;
}

/**
 * ThemeProvider - React Context provider for visual theme
 * Fetches theme from /api/theme on mount, falls back to 'default'
 */
export function ThemeProvider({
  children,
  initialTheme = 'default',
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<VisualTheme>(initialTheme);

  const setTheme = (newTheme: VisualTheme) => {
    setThemeState(newTheme);
  };

  // Fetch theme from API on mount
  useEffect(() => {
    let mounted = true;
    const fetchTheme = async () => {
      try {
        const response = await fetch('/api/theme');
        if (!response.ok) throw new Error('Failed to fetch theme');
        const data = await response.json();
        if (mounted && data.theme) {
          setThemeState(data.theme as VisualTheme);
        }
      } catch {
        // Fallback to default theme on error
        if (mounted) {
          setThemeState('default');
        }
      } finally {
      }
    };

    fetchTheme();
    return () => {
      mounted = false;
    };
  }, []);

  const resolvedTokens = useMemo(() => getTokensForTheme(theme), [theme]);

  const contextValue: ThemeContextValue = {
    theme,
    tokens: resolvedTokens,
    setTheme,
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * useTheme - Hook to access current theme and design tokens
 * @param options - Optional fetch function for testing
 */
const DEFAULT_CONTEXT: ThemeContextValue = {
  theme: 'default',
  tokens,
  setTheme: () => {},
};

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(options?: UseThemeOptions): ThemeContextValue {
  const context = useContext(ThemeContext);
  const [customTheme, setCustomTheme] = useState<VisualTheme>('default');

  const fetchFn = options?.fetchFn;
  useEffect(() => {
    if (!fetchFn) return;
    let mounted = true;
    fetchFn().then((data) => {
      if (mounted) setCustomTheme(data.theme);
    }).catch(() => {
      if (mounted) setCustomTheme('default');
    });
    return () => { mounted = false; };
  }, [fetchFn]);

  const customTokens = useMemo(() => getTokensForTheme(customTheme), [customTheme]);

  // If a custom fetch function is provided (for testing), use it
  if (options?.fetchFn) {
    return {
      theme: customTheme,
      tokens: customTokens,
      setTheme: setCustomTheme,
    };
  }

  // If no provider, return safe defaults (allows MainLayout to render standalone)
  if (!context) {
    return DEFAULT_CONTEXT;
  }

  return context;
}

// Re-export types
export type { ThemeContextValue, UseThemeOptions, ThemeProviderProps };

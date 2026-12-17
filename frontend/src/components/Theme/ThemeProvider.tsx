import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { getTokensForTheme, tokens } from '../../theme/designTokens';
import type { DesignTokens } from '../../theme/tokens';

export type VisualTheme = 'default' | 'high_contrast' | 'custom';

interface ThemeContextValue {
  theme: VisualTheme;
  tokens: DesignTokens;
  setTheme: (theme: VisualTheme) => void;
  /** Interno: refetch forzado desde /api/theme?forceRefresh=true (sin persistir). */
  refetchTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: VisualTheme;
}

interface UseThemeOptions {
  fetchFn?: () => Promise<{ theme: VisualTheme }>;
  /**
   * Cuando es true, fuerza una lectura fresca del tema desde /api/theme?forceRefresh=true.
   * Solo actúa cuando hay ThemeProvider (contexto) o cuando se provee fetchFn; sin ninguno es no-op.
   */
  forceRefresh?: boolean;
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
  // Guarda de montaje: evita setState tras desmontar el provider en callbacks async.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Secuencia de peticiones ("última petición ganadora"):
  // - mount: snapshot sin incrementar (id 0). Solo aplica si nadie más pidió tema.
  // - refetchTheme/setTheme: incrementan y capturan id; al resolver solo aplican si
  //   su id sigue siendo el actual. Así un mount tardío no pisa un forceRefresh más
  //   reciente ni una elección del usuario, independientemente del orden de efectos.
  const requestSeq = useRef(0);

  // Actualiza solo el estado local (sin persistir). Camino único de actualización local.
  const applyThemeLocal = useCallback((newTheme: VisualTheme) => {
    setThemeState(newTheme);
  }, []);

  // Cambio de tema solicitado por la UI: actualización optimista local + persistencia en backend.
  // Invalida respuestas en vuelo para que no pisen la elección del usuario.
  // En fallo de red o respuesta no-ok no se lanza ni se bloquea la UI; se mantiene el estado local.
  const setTheme = useCallback((newTheme: VisualTheme) => {
    ++requestSeq.current;
    applyThemeLocal(newTheme);
    void (async () => {
      try {
        const response = await fetch('/api/theme', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'instructor', theme: newTheme }),
        });
        if (!response.ok) {
          console.error('Failed to persist theme:', response.status);
        }
      } catch (error) {
        console.error('Failed to persist theme:', error);
      }
    })();
  }, [applyThemeLocal]);

  // Refetch forzado: obtiene el tema fresco del backend (bypass de caché) sin persistir.
  // Incrementa la secuencia (última petición ganadora) y respeta la guarda de montaje.
  const refetchTheme = useCallback(async () => {
    const id = ++requestSeq.current;
    try {
      const response = await fetch('/api/theme?forceRefresh=true');
      if (!response.ok) throw new Error('Failed to fetch theme');
      const data = await response.json();
      if (mountedRef.current && id === requestSeq.current && data.theme) {
        applyThemeLocal(data.theme as VisualTheme);
      }
    } catch (error) {
      // En fallo de red mantenemos el tema actual; registramos el error.
      console.error('Failed to force-refresh theme:', error);
    }
  }, [applyThemeLocal]);

  // Fetch theme from API on mount (sin forceRefresh). No incrementa la secuencia:
  // solo aplica si ninguna petición más reciente (refresh/setTheme) ha ocurrido.
  // Si un forceRefresh ya se inició (child-first effects), se omite el mount para que
  // no compita; el refresh es la petición ganadora.
  useEffect(() => {
    if (requestSeq.current !== 0) return;
    const id = requestSeq.current;
    const fetchTheme = async () => {
      try {
        const response = await fetch('/api/theme');
        if (!response.ok) throw new Error('Failed to fetch theme');
        const data = await response.json();
        if (mountedRef.current && id === requestSeq.current && data.theme) {
          applyThemeLocal(data.theme as VisualTheme);
        }
      } catch {
        // Fallback to default theme on error, solo si esta petición sigue vigente.
        if (mountedRef.current && id === requestSeq.current) {
          applyThemeLocal('default');
        }
      }
    };

    void fetchTheme();
  }, [applyThemeLocal]);

  const resolvedTokens = useMemo(() => getTokensForTheme(theme), [theme]);

  const contextValue: ThemeContextValue = {
    theme,
    tokens: resolvedTokens,
    setTheme,
    refetchTheme,
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * useTheme - Hook to access current theme and design tokens
 * @param options - Optional fetch function for testing and forceRefresh behavior.
 *   - fetchFn: inyecta una función de lectura (modo testing, sin provider).
 *   - forceRefresh: cuando es true fuerza una lectura fresca. Solo tiene efecto
 *     con ThemeProvider (contexto) o con fetchFn; sin provider ni fetchFn es no-op.
 */
const DEFAULT_CONTEXT: ThemeContextValue = {
  theme: 'default',
  tokens,
  setTheme: () => {},
  refetchTheme: async () => {},
};

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(options?: UseThemeOptions): ThemeContextValue {
  const context = useContext(ThemeContext);
  const [customTheme, setCustomTheme] = useState<VisualTheme>('default');

  const fetchFn = options?.fetchFn;
  const forceRefresh = options?.forceRefresh;
  const refetchTheme = context?.refetchTheme;

  // Un único efecto coordina fetch inicial/refresh para evitar doble petición.
  // - Modo testing (fetchFn): una sola llamada por ejecución del efecto (cubre mount
  //   y refresh cuando forceRefresh cambia a true), evitando el doble fetch.
  // - Modo provider: solo actúa cuando forceRefresh es true y delega en refetchTheme()
  //   que hace GET /api/theme?forceRefresh=true. El fetch de montaje lo hace el provider.
  useEffect(() => {
    if (fetchFn) {
      let mounted = true;
      fetchFn()
        .then((data) => {
          if (mounted) setCustomTheme(data.theme);
        })
        .catch(() => {
          if (mounted) setCustomTheme('default');
        });
      return () => {
        mounted = false;
      };
    }
    if (!forceRefresh) return;
    if (refetchTheme) {
      void refetchTheme();
    }
  }, [fetchFn, forceRefresh, refetchTheme]);

  const customTokens = useMemo(() => getTokensForTheme(customTheme), [customTheme]);

  // If a custom fetch function is provided (for testing), use it
  if (options?.fetchFn) {
    return {
      theme: customTheme,
      tokens: customTokens,
      setTheme: setCustomTheme,
      refetchTheme: async () => {},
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

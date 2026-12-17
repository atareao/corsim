/**
 * Design tokens — Single source of truth for visual styling.
 * Re-exports from tokens.ts for backwards compatibility.
 */

export * from './tokens';

// Default theme tokens for testing and fallback
export const defaultThemeTokens = {
  colors: {
    screenBackground: '#05080d',
    bodyCharcoal: '#23272e',
    textPrimary: '#e8eef5',
    buttonFace: '#3a3f47',
  },
  // Add theme-specific overrides
  default: {
    backgroundColor: '#151515',
    color: '#00ff00',
  },
  dark: {
    backgroundColor: '#121212',
    color: '#ffffff',
  },
} as const;

export type DefaultThemeTokens = typeof defaultThemeTokens;

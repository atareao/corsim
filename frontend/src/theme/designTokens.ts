/**
 * Design tokens — Single source of truth for visual styling.
 * Re-exports from tokens.ts for backwards compatibility.
 */

import { tokens } from './tokens';
import type { DesignTokens } from './tokens';

export * from './tokens';

export type VisualTheme = 'default' | 'high_contrast' | 'custom';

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

// High contrast color palette — maximized contrast for accessibility
// Backgrounds near-black, texts/tracés bright/saturated for maximum legibility
export const highContrastColors = {
  screenBackground: '#000000',
  screenOff: '#000000',
  therapyPanel: '#000000',
  screenPanel: '#000000',
  statusBar: '#111111',
  statusBarText: '#ffffff',
  bannerInfoBg: '#003366',
  bannerCriticalBg: '#ff0000',
  bodyCharcoal: '#000000',
  bodyLight: '#ffffff',
  bezel: '#000000',
  physicalPanel: '#000000',
  ecg: '#00ff60',
  spo2: '#00e5ff',
  resp: '#ffd000',
  charge: '#ffd700',
  shock: '#ff6b6b',
  buttonFace: '#222222',
  buttonText: '#ffffff',
  controlBg: '#000033',
  controlBgActive: '#00ffff',
  controlBorder: '#00ffff',
  controlText: '#ffffff',
  controlTextActive: '#000000',
  textPrimary: '#ffffff',
  textMuted: '#b3ffff',
  alarmCritical: '#ff0000',
  alarmRed: '#ff0000',
  alarmYellow: '#ffff00',
  success: '#00ff60',
  deskBackground: '#000000',
  chassisBottomBezel: '#555555',
  chassisStrip: '#666666',
  badgeOrange: '#ff8800',
  tabPeach: '#ff9966',
  chargeTextDark: '#000000',
  dialLight: '#88ffff',
  dialDark: '#000000',
  dialBorder: '#00ffff',

  // External paddles
  paddleBody: '#000000',
  paddleGrip: '#222222',
  paddleButton: '#ff6b6b',
  paddleButtonHover: '#ff8800',
  paddleLabel: '#b3ffff',
} as const;

// High-contrast effects: keep structure identical, but remove blue/colored
// gradients so therapy/status surfaces respect the HC near-black palette.
export const highContrastEffects = {
  therapyPanelGradient: 'linear-gradient(180deg, #000000 0%, #0a0a0a 60%, #000000 100%)',
  therapyPanelGradientAlt: 'linear-gradient(180deg, #000000 0%, #111111 100%)',
  quickActionTherapyGradient: 'linear-gradient(180deg, #b36a00 0%, #7a4400 100%)',
  statusBarGradient: 'linear-gradient(180deg, rgba(30,30,30,0.98) 0%, rgba(10,10,10,0.95) 100%)',
  chassisStripPattern: tokens.effects.chassisStripPattern,
  dialGradient:
    'radial-gradient(circle at 40% 40%, #3a3a3a 0%, #1a1a1a 45%, #000000 100%)',
  chassisShadow: tokens.effects.chassisShadow,
  buttonShadow: tokens.effects.buttonShadow,
  dialInsetShadow: tokens.effects.dialInsetShadow,
  paddleButtonShadow: tokens.effects.paddleButtonShadow,
} as const;

// Full DesignTokens-shaped object for high contrast.
// Same structure/keys as base tokens; colors and effects adapted for max contrast.
export const highContrastTokens: DesignTokens = {
  ...tokens,
  colors: highContrastColors,
  effects: highContrastEffects,
};

export type DefaultThemeTokens = typeof defaultThemeTokens;

/**
 * Return design tokens matched to the given visual theme.
 * - 'default'  → base design tokens
 * - 'high_contrast' → high-contrast variant (max legibility)
 * - 'custom'   → base design tokens (fallback)
 */
export function getTokensForTheme(theme: VisualTheme): DesignTokens {
  switch (theme) {
    case 'high_contrast':
      return highContrastTokens;
    case 'custom':
    case 'default':
    default:
      return tokens;
  }
}

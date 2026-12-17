/**
 * Design tokens — ÚNICO módulo compartido de estilo del frontend.
 */
export const colors = {
  screenBackground: '#05080d',
  screenOff: '#000000',
  therapyPanel: '#12233a',
  screenPanel: '#12233a',
  statusBar: '#2b4a7a',
  statusBarText: '#e8eef5',
  bannerInfoBg: '#1e3a5f',
  bannerCriticalBg: '#d62b2b',
  bodyCharcoal: '#23272e',
  bodyLight: '#c9ccd1',
  bezel: '#14171c',
  physicalPanel: '#1a1f27',
  ecg: '#39ff88',
  spo2: '#37d6e0',
  resp: '#ffe14d',
  charge: '#e8c33a',
  shock: '#f07a20',
  buttonFace: '#3a3f47',
  buttonText: '#f2f5f8',
  controlBg: '#1e3a5f',
  controlBgActive: '#1677ff',
  controlBorder: '#8fa3b8',
  controlText: '#e8eef5',
  controlTextActive: '#ffffff',
  textPrimary: '#e8eef5',
  textMuted: '#8fa3b8',
  alarmCritical: '#d62b2b',
  alarmRed: '#d62b2b',
  alarmYellow: '#ffd60a',
  success: '#30d158',
  deskBackground: '#3a3d44',
  chassisBottomBezel: '#d8d8d8',
  chassisStrip: '#bfc3c8',
  badgeOrange: '#ff8c2a',
  tabPeach: '#ffb27a',
  chargeTextDark: '#1a1a1a',
  dialLight: '#5a6068',
  dialDark: '#22262c',
  dialBorder: '#2a2e34',

  // External paddles
  paddleBody: '#2a2f36',
  paddleGrip: '#3a3f47',
  paddleButton: '#f07a20',
  paddleButtonHover: '#ff8c2a',
  paddleLabel: '#8fa3b8',
} as const;

export type ColorTokens = typeof colors;
export type ColorTokenName = keyof ColorTokens;

export const typography = {
  fontFamily:
    '"Barlow Semi Condensed", "Roboto Condensed", system-ui, sans-serif',
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 20,
    xl: 24,
    display: 32,
    numeric: 48,
  },
  fontWeight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
} as const;

export type TypographyTokens = typeof typography;
export type FontSizeTokens = TypographyTokens['fontSize'];
export type FontSizeName = keyof FontSizeTokens;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
} as const;

export type SpacingTokens = typeof spacing;
export type SpacingName = keyof SpacingTokens;

export const radii = {
  sm: 4,
  md: 8,
  lg: 16,
  round: '50%',
} as const;

export type RadiiTokens = typeof radii;
export type RadiiName = keyof RadiiTokens;

export const layout = {
  waveformHeight: 120,
  waveformCanvasHeight: 160,
  waveformWidth: 800,
  waveformLineWidth: 2,
  overlayRWaveLineWidth: 1,
  overlayPacingLineWidth: 2,
  brandLetterSpacing: 1,
  screenBorderWidth: 3,
  gaugeWidth: 140,
  gaugeHeight: 84,
  gaugeStrokeWidth: 10,
  gaugeLabelFontSize: 20,
  gaugeUnitFontSize: 10,
  opacityDisabled: 0.45,
  opacitySoft: 0.7,
  opacityPadFill: 0.85,
  waveformRowHeightEcg: 110,
  waveformRowHeightPleth: 52,
  waveformRowHeightResp: 64,
  vitalNumericWidth: 92,
  vitalValueFontSize: 28,
  vitalLimitsFontSize: 10,
  statusBarMinHeight: 36,
  shockButtonSize: 66,
  shockIconFontSize: 27,
  dialSize: 72,
  dialCenterSize: 30,
  speakerDotSpacing: 6,
  speakerStripHeight: 18,
  physicalButtonWidthPct: '50%',
  powerButtonAspectRatio: '1 / 1',
  energyPairWidthPct: '68%',
  chargeButtonWidthPct: '58%',
  aedButtonWidthPct: '58%',
  dialWidthPct: '70%',
  portraitControlWidthPct: '72%',
  portraitDialSize: 56,
  waveformPortraitRowMinHeightEcg: 84,
  waveformPortraitRowMinHeightPleth: 60,
  waveformPortraitRowMinHeightResp: 68,
  waveformPortraitPlotMinHeightEcg: 56,
  waveformPortraitPlotMinHeightPleth: 32,
  waveformPortraitPlotMinHeightResp: 40,
  instructorFormMaxWidth: 520,
  instructorLinkMaxWidth: 260,
  pacerValueMinWidth: 80,
  deaSliderWidth: 120,
  vitalLabelWidth: 72,
  vitalLabelGap: 2,
  alarmLimitsWidth: 18,
  alarmLimitMarkWidth: 14,
  alarmLimitsPaddingY: 2,
  tickFontSize: 8,
  therapyContentMinHeight: '100%',
  stepperMinSize: 44,
  manualEnergyValueMinWidth: 96,
  deaPadGraphicWidth: 136,
  deaPadGraphicHeight: 106,
  deaPadLabelFontSize: 8,

  // External paddles (palas externas)
  paddleDockHeight: 120,
  paddleBodyWidth: 42,
  paddleBodyHeight: 90,
  paddleGripWidth: 18,
  paddleGripHeight: 28,
  paddleButtonSize: 24,
  paddleButtonOffsetX: 8,
  paddleButtonOffsetY: 30,
  paddleGap: 24,
  paddleLabelFontSize: 10,
  paddleMarkNumberFontSize: 18,
  paddleMarkSvgWidth: 16,
  paddleMarkSvgHeight: 12,
  paddleMarkSvgStrokeWidth: 1.5,
  paddleMarkGap: 2,
  paddleHintBottomOffset: 120 + 12, // paddleDockHeight + spacing.md
  paddleIconFontSize: 14,
  paddleButtonShadow: '0 2px 4px rgba(0,0,0,0.4)',
  paddleDockZIndex: 1,
  paddleHintZIndex: 10,
} as const;

export const responsive = {
  minTouchTarget: 44,
  minTouchTargetCss: '44px',
  fullViewportHeight: '100dvh',
  fullViewportWidth: '100%',
  fullHeight: '100%',
  replicaAspectRatio: '4 / 3',
  replicaMaxWidth: '1100px',
  replicaMaxHeight: '92dvh',
  landscapeTouchscreenBasis: 'clamp(70%, 79%, 84%)',
  landscapePanelBasis: 'clamp(16%, 21%, 30%)',
  portraitPanelMinHeight: 'clamp(96px, 18dvh, 180px)',
  portraitDockColumns: 'repeat(2, minmax(0, 1fr))',
  portraitDockMaxHeight: '208px',
  safeAreaTop: 'env(safe-area-inset-top, 0px)',
  safeAreaRight: 'env(safe-area-inset-right, 0px)',
  safeAreaBottom: 'env(safe-area-inset-bottom, 0px)',
  safeAreaLeft: 'env(safe-area-inset-left, 0px)',
  chassisPadding: 'clamp(4px, 1.2vmin, 24px)',
  bezelGap: 'clamp(6px, 1vmin, 12px)',
  bezelPadding: 'clamp(6px, 1.2vmin, 14px)',
  chassisFramePadding: 'clamp(8px, 1.6vmin, 20px)',
  therapyPanelMaxHeightPortrait: 'min(52dvh, 420px)',
  therapyPanelMaxHeightLandscape: 'none',
  therapyPanelMinHeightLandscape: 'clamp(200px, 42dvh, 380px)',
  therapyPanelFlexBasisLandscape: '46%',
  waveformsMinHeight: 'clamp(240px, 34dvh, 360px)',
  controlPaddingY: 'clamp(4px, 0.8vmin, 8px)',
  controlPaddingX: 'clamp(4px, 0.8vmin, 8px)',
} as const;

export type LayoutTokens = typeof layout;

export const effects = {
  therapyPanelGradient: 'linear-gradient(180deg, #1a4a6e 0%, #0d2d4a 60%, #0a2238 100%)',
  therapyPanelGradientAlt: 'linear-gradient(180deg, #1b5a80 0%, #103a5a 100%)',
  quickActionTherapyGradient: 'linear-gradient(180deg, #e09a2f 0%, #c0701a 100%)',
  statusBarGradient: 'linear-gradient(180deg, rgba(60,90,140,0.95) 0%, rgba(43,74,122,0.85) 100%)',
  chassisStripPattern:
    'radial-gradient(circle, rgba(0,0,0,0.35) 1px, transparent 1.6px)',
  dialGradient:
    'radial-gradient(circle at 40% 40%, #5a6068 0%, #3a3f47 45%, #22262c 100%)',
  chassisShadow: '0 8px 32px rgba(0,0,0,0.5)',
  buttonShadow: '0 2px 6px rgba(0,0,0,0.4)',
  dialInsetShadow: 'inset 0 2px 4px rgba(255,255,255,0.1), 0 3px 8px rgba(0,0,0,0.5)',
  paddleButtonShadow: '0 2px 4px rgba(0,0,0,0.4)',
} as const;

export const tokens = {
  colors,
  typography,
  spacing,
  radii,
  layout,
  effects,
  responsive,
} as const;

// Structural type: allows theme variants (high-contrast, custom) to provide
// different color/effect values while preserving the same shape.
export type DesignTokens = {
  readonly colors: { readonly [K in keyof typeof colors]: string };
  readonly typography: typeof typography;
  readonly spacing: typeof spacing;
  readonly radii: typeof radii;
  readonly layout: typeof layout;
  readonly effects: { readonly [K in keyof typeof effects]: string };
  readonly responsive: typeof responsive;
};

/**
 * Design tokens — ÚNICO módulo compartido de estilo del frontend.
 *
 * Paleta base tomada de las fotos del equipo en `docs/referencia/`
 * (Mindray BeneHeart D30): fondo de pantalla azul muy oscuro, ECG verde,
 * SpO2/plet cian, Resp amarillo, botón Charge amarillo y botón Shock naranja.
 * La fidelidad fina se ajusta pantalla a pantalla contra esas fotos.
 */
export const colors = {
  /** Fondo de la pantalla táctil (azul muy oscuro, casi negro). */
  screenBackground: '#0a1420',
  /** Pantalla apagada. */
  screenOff: '#000000',
  /** Panel de terapia (DEA/Manual/Marcap) sobre la pantalla. */
  therapyPanel: '#12233a',
  /** Alias histórico de therapyPanel. */
  screenPanel: '#12233a',
  /** Barra de estado superior. */
  statusBar: '#2b4a7a',
  /** Texto/iconos sobre la barra de estado. */
  statusBarText: '#e8eef5',
  /** Banner informativo neutro. */
  bannerInfoBg: '#1e3a5f',
  /** Banner de alerta crítica. */
  bannerCriticalBg: '#d62b2b',
  /** Carcasa del equipo. */
  bodyCharcoal: '#23272e',
  /** Bezel / marco de la pantalla. */
  bezel: '#14171c',
  /** Columna de botonería física. */
  physicalPanel: '#1a1f27',
  /** Trazado y etiqueta ECG (verde). */
  ecg: '#39ff88',
  /** Trazado y etiqueta SpO2 / pletismografía (cian). */
  spo2: '#37d6e0',
  /** Trazado y etiqueta Resp (amarillo). */
  resp: '#ffe14d',
  /** Botón físico Charge (amarillo). */
  charge: '#e8c33a',
  /** Botón físico Shock (naranja). */
  shock: '#f07a20',
  /** Cara de botón físico neutro. */
  buttonFace: '#3a3f47',
  /** Texto de botón físico. */
  buttonText: '#f2f5f8',
  /** Texto principal sobre fondos oscuros. */
  textPrimary: '#e8eef5',
  /** Texto secundario / atenuado. */
  textMuted: '#8fa3b8',
  /** Alerta crítica. */
  alarmCritical: '#d62b2b',
  /** Alias de alarmCritical. */
  alarmRed: '#d62b2b',
  alarmYellow: '#ffd60a',
  success: '#30d158',
} as const;

export type ColorTokens = typeof colors;
export type ColorTokenName = keyof ColorTokens;

export const typography = {
  /**
   * Familia sans condicionada (sin descargar fuentes): se usa si está
   * disponible en el sistema; si no, cae a Roboto Condensed / sans-serif.
   */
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

/** Medidas de layout/UI reutilizables (evita literales mágicos en componentes). */
export const layout = {
  waveformHeight: 120,
  waveformCanvasHeight: 160,
  waveformWidth: 800,
  waveformLineWidth: 2,
  overlayRWaveLineWidth: 1,
  overlayPacingLineWidth: 2,
  brandLetterSpacing: 1,
  gaugeWidth: 160,
  gaugeHeight: 100,
  gaugeStrokeWidth: 10,
  gaugeLabelFontSize: 20,
  gaugeUnitFontSize: 10,
  opacityDisabled: 0.45,
  opacitySoft: 0.7,
  opacityPadFill: 0.85,
} as const;

export type LayoutTokens = typeof layout;

/** Objeto completo de design tokens, para consumo directo por componentes. */
export const tokens = {
  colors,
  typography,
  spacing,
  radii,
  layout,
} as const;

export type DesignTokens = typeof tokens;

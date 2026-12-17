import { useCallback, useEffect, useRef, useState } from 'react';

import { useTheme } from '../Theme/ThemeProvider';

export interface ExternalPaddlesProps {
  /** El equipo está armado (cargado) y listo para descargar. */
  armed: boolean;
  /** Controla la visibilidad del dock (solo con accesorio Palas). */
  visible: boolean;
  /** Callback invocado cuando se completan ambos botones y se debe disparar shock. */
  onPaddleShock: () => void;
}

/**
 * PaddleMark - Marca "3" + triángulo representativo en cada pala.
 * Recibe tokens como parámetros para evitar hooks a nivel de módulo.
 */
interface PaddleMarkProps {
  layout: {
    paddleMarkGap: number;
    paddleMarkNumberFontSize: number;
    paddleMarkSvgWidth: number;
    paddleMarkSvgHeight: number;
    paddleMarkSvgStrokeWidth: number;
  };
  typography: {
    fontFamily: string;
    fontWeight: { bold: number };
  };
  colors: {
    textPrimary: string;
    textMuted: string;
  };
}

function PaddleMark({ layout, typography, colors }: PaddleMarkProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: layout.paddleMarkGap,
      }}
      aria-hidden="true"
    >
      <span
        style={{
          fontSize: layout.paddleMarkNumberFontSize,
          fontWeight: typography.fontWeight.bold,
          color: colors.textPrimary,
        }}
      >
        3
      </span>
      <svg
        width={layout.paddleMarkSvgWidth}
        height={layout.paddleMarkSvgHeight}
        viewBox="0 0 16 12"
        fill="none"
      >
        <path
          d="M8 1 L15 11 L1 11 Z"
          stroke={colors.textMuted}
          strokeWidth={layout.paddleMarkSvgStrokeWidth}
        />
      </svg>
    </div>
  );
}

/**
 * Dock de palas externas (apex/esternón) con botón de descarga en cada una.
 * Fidelidad visual: `docs/referencia/02-palas-manuales.png` (palas acostadas en su cuna,
 * botones hacia el centro).
 *
 * Semántica "ambos botones": mantiene un conjunto de botones pulsados (Set<'left'|'right'>)
 * gobernado por pointerdown/up/cancel/leave. Cuando el conjunto tiene AMBAS palas Y
 * `armed === true` → emite shock una vez y vacía el conjunto.
 *
 * Accesibilidad: cada botón es `<button>` con `aria-label` y soporta teclado
 * (Space/Enter). Nota: en web no existe "prensa simultánea real"; el modelo de
 * conjunto pulsado es una aproximación válida para entrenamiento.
 *
 * Limitación móvil: en pantallas táctiles no se garantiza detección simultánea real
 * de dos dedos en botones distintos; el modelo de conjunto pulsado (pointerdown/up)
 * es la mejor aproximación portable. Se añade `touch-action: manipulation` en el
 * contenedor para evitar zoom/pan accidental durante la interacción.
 */
export function ExternalPaddles({ armed, visible, onPaddleShock }: ExternalPaddlesProps) {
  const { tokens } = useTheme();
  const { colors, effects, layout, radii, spacing, typography } = tokens;
  const [pressed, setPressed] = useState<Set<'left' | 'right'>>(new Set());
  const [showHint, setShowHint] = useState(false);
  const hintTimeoutRef = useRef<number | null>(null);

  const clearHint = useCallback(() => {
    if (hintTimeoutRef.current !== null) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setShowHint(false);
  }, []);

  const showHintFor = useCallback((ms = 2000) => {
    clearHint();
    setShowHint(true);
    hintTimeoutRef.current = window.setTimeout(clearHint, ms);
  }, [clearHint]);

  // Limpieza del timeout al desmontar
  useEffect(() => {
    return () => {
      if (hintTimeoutRef.current !== null) {
        clearTimeout(hintTimeoutRef.current);
        hintTimeoutRef.current = null;
      }
    };
  }, []);

  const handlePointerDown = useCallback((side: 'left' | 'right') => {
    setPressed((prev) => {
      const next = new Set(prev);
      next.add(side);
      // Si ya tenemos ambas y está armado, disparar
      if (armed && next.size === 2) {
        onPaddleShock();
        return new Set();
      }
      // Si solo una, mostrar indicación
      if (next.size === 1) {
        showHintFor();
      }
      return next;
    });
  }, [armed, onPaddleShock, showHintFor]);

  const handlePointerUp = useCallback((side: 'left' | 'right') => {
    setPressed((prev) => {
      const next = new Set(prev);
      next.delete(side);
      if (next.size === 0) {
        clearHint();
      }
      return next;
    });
  }, [clearHint]);

  const handlePointerCancel = useCallback(() => {
    setPressed(new Set());
    clearHint();
  }, [clearHint]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, side: 'left' | 'right') => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handlePointerDown(side);
      }
    },
    [handlePointerDown]
  );

  const handleKeyUp = useCallback(
    (e: React.KeyboardEvent, side: 'left' | 'right') => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handlePointerUp(side);
      }
    },
    [handlePointerUp]
  );

  if (!visible) return null;

  // Estilos compartidos usando tokens
  const paddleStyle = {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: spacing.xs,
  };

  const bodyStyle = {
    width: layout.paddleBodyWidth,
    height: layout.paddleBodyHeight,
    borderRadius: radii.md,
    backgroundColor: colors.paddleBody,
    border: `1px solid ${colors.textMuted}`,
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  };

  const gripStyle = {
    width: layout.paddleGripWidth,
    height: layout.paddleGripHeight,
    borderRadius: radii.sm,
    backgroundColor: colors.paddleGrip,
    border: `1px solid ${colors.textMuted}`,
    marginTop: -layout.paddleGripHeight / 2,
    zIndex: layout.paddleDockZIndex,
  };

  const buttonStyle = {
    width: layout.paddleButtonSize,
    height: layout.paddleButtonSize,
    borderRadius: radii.round,
    backgroundColor: colors.paddleButton,
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    touchAction: 'manipulation' as const,
    userSelect: 'none' as const,
    boxShadow: effects.paddleButtonShadow,
    position: 'absolute' as const,
    top: layout.paddleButtonOffsetY,
    left: '50%',
    transform: 'translateX(-50%)',
  };

  const labelStyle = {
    fontSize: layout.paddleLabelFontSize,
    color: colors.paddleLabel,
    fontFamily: typography.fontFamily,
    textAlign: 'center' as const,
    whiteSpace: 'nowrap' as const,
  };

  const hintStyle = {
    position: 'absolute' as const,
    bottom: layout.paddleHintBottomOffset,
    left: '50%',
    transform: 'translateX(-50%)',
    backgroundColor: colors.bannerCriticalBg,
    color: colors.textPrimary,
    padding: `${spacing.xs}px ${spacing.sm}px`,
    borderRadius: radii.sm,
    fontSize: typography.fontSize.sm,
    fontFamily: typography.fontFamily,
    whiteSpace: 'nowrap' as const,
    zIndex: layout.paddleHintZIndex,
  };

  return (
    <div
      data-testid="external-paddles"
      style={{
        display: 'flex',
        gap: layout.paddleGap,
        justifyContent: 'center',
        alignItems: 'flex-end',
        padding: `${spacing.md}px ${spacing.lg}px`,
        backgroundColor: colors.chassisStrip,
        borderRadius: radii.md,
        border: `1px solid ${colors.textMuted}`,
        position: 'relative',
        touchAction: 'manipulation',
      }}
      role="group"
      aria-label="Palas externas de desfibrilación"
    >
      {/* Pala izquierda (Apex) */}
      <div style={paddleStyle}>
        <div style={bodyStyle}>
          {/* Botón de descarga en el interior de la pala */}
          <button
            type="button"
            aria-label="Botón de descarga pala izquierda"
            data-testid="paddle-button-left"
            onPointerDown={() => handlePointerDown('left')}
            onPointerUp={() => handlePointerUp('left')}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={handlePointerCancel}
            onKeyDown={(e) => handleKeyDown(e, 'left')}
            onKeyUp={(e) => handleKeyUp(e, 'left')}
            style={{
              ...buttonStyle,
              backgroundColor: pressed.has('left') ? colors.paddleButtonHover : colors.paddleButton,
            }}
            tabIndex={0}
          >
            <span aria-hidden="true" style={{ fontSize: layout.paddleIconFontSize, lineHeight: 1 }}>
              ⚡
            </span>
          </button>
          {/* Asa / grip superior */}
          <div style={gripStyle} aria-hidden="true" />
          {/* Marca "3" y triángulo representativo */}
          <PaddleMark layout={layout} typography={typography} colors={colors} />
        </div>
        <span style={labelStyle}>Apex</span>
      </div>

      {/* Pala derecha (Esternón) */}
      <div style={paddleStyle}>
        <div style={bodyStyle}>
          <button
            type="button"
            aria-label="Botón de descarga pala derecha"
            data-testid="paddle-button-right"
            onPointerDown={() => handlePointerDown('right')}
            onPointerUp={() => handlePointerUp('right')}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={handlePointerCancel}
            onKeyDown={(e) => handleKeyDown(e, 'right')}
            onKeyUp={(e) => handleKeyUp(e, 'right')}
            style={{
              ...buttonStyle,
              backgroundColor: pressed.has('right') ? colors.paddleButtonHover : colors.paddleButton,
            }}
            tabIndex={0}
          >
            <span aria-hidden="true" style={{ fontSize: layout.paddleIconFontSize, lineHeight: 1 }}>
              ⚡
            </span>
          </button>
          <div style={gripStyle} aria-hidden="true" />
          <PaddleMark layout={layout} typography={typography} colors={colors} />
        </div>
        <span style={labelStyle}>Esternón</span>
      </div>

      {showHint && (
        <div style={hintStyle} role="status" aria-live="polite">
          Pulse ambos botones para descargar
        </div>
      )}
    </div>
  );
}
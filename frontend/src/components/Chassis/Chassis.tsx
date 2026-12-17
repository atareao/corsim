import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';

import type { Accessory } from '../../generated/Accessory';
import type { ChargeState } from '../../generated/ChargeState';
import { useOptionalRoomState } from '../../hooks/useRoom';
import type { Orientation } from '../../hooks/useOrientation';
import { useOrientation } from '../../hooks/useOrientation';
import { colors, effects, layout, radii, responsive, spacing, typography } from '../../theme/tokens';
import { ExternalPaddles } from '../ExternalPaddles/ExternalPaddles';
import { PadPlacementGraphic } from '../PadPlacementGraphic/PadPlacementGraphic';
import { FullscreenToggle } from '../FullscreenToggle/FullscreenToggle';
import { PhysicalPanel } from '../PhysicalPanel/PhysicalPanel';
import type { StatusAlert } from '../StatusBar/StatusBar';
import { StatusBar } from '../StatusBar/StatusBar';

export interface ChassisProps {
  children?: ReactNode;
  accessory?: Accessory;
  alert?: StatusAlert | null;
  energyJoules?: number;
  onSetEnergy?: (joules: number) => void;
  chargeState?: ChargeState;
  onCharge?: () => void;
  onShock?: () => void;
  onPaddleShock?: () => void;
  onAedSelect?: () => void;
  onDialRotate?: (delta: number) => void;
  onDialPress?: () => void;
  shockDisabled?: boolean;
  /** Estado de encendido controlado externamente (para propagar a trazados). */
  poweredOn?: boolean;
  /** Callback al cambiar el estado de encendido. */
  onPowerToggle?: () => void;
  /** Orientación forzada (tests/controles); si se omite se detecta vía `matchMedia`. */
  orientation?: Orientation;
  /** Enlace discreto al panel de instructor (`/instructor?session=<id>`); solo con sesión activa. */
  instructorHref?: string;
  /** Id de la sesión del monitor, expuesto junto al enlace de instructor. */
  instructorSessionId?: string;
  /** Capa superpuesta sobre la pantalla táctil (menús/modales). */
  overlay?: ReactNode;
}

export function Chassis({
  children,
  accessory,
  alert,
  energyJoules,
  onSetEnergy,
  chargeState,
  onCharge,
  onShock,
  onPaddleShock,
  onAedSelect,
  onDialRotate,
  onDialPress,
  shockDisabled = false,
  poweredOn: controlledPoweredOn,
  onPowerToggle,
  orientation: orientationProp,
  instructorHref,
  instructorSessionId,
  overlay,
}: ChassisProps) {
  const [internalPoweredOn, setInternalPoweredOn] = useState(false);
  const [replicaMode, setReplicaMode] = useState(false);
  const [chromeHovered, setChromeHovered] = useState(false);
  const inRouterContext = useInRouterContext();
  const detectedOrientation = useOrientation();
  const orientation = orientationProp ?? detectedOrientation;
  const isPortrait = orientation === 'portrait';
  const room = useOptionalRoomState();

  // Controlled vs uncontrolled pattern
  const isControlled = controlledPoweredOn !== undefined;
  const poweredOn = isControlled ? controlledPoweredOn : internalPoweredOn;
  const handlePowerToggle = isControlled ? (onPowerToggle ?? (() => {})) : () => setInternalPoweredOn((on) => !on);

  const source: Accessory = accessory ?? room?.state?.accessory ?? 'Elect';
  const energy = energyJoules ?? room?.state?.energy.joules;
  const charge = chargeState ?? room?.state?.chargeState ?? 'Idle';

  const showPaddleDock = source === 'Palas' && poweredOn && onPaddleShock;
  const showPadDock = source === 'Parche' && poweredOn;

  // Estilos del dock de parches (tokens, sin literales en JSX)
  const padDockStyle = {
    display: 'flex',
    justifyContent: 'center',
    padding: `${spacing.md}px ${spacing.lg}px`,
    backgroundColor: colors.chassisStrip,
    borderRadius: radii.md,
    border: `1px solid ${colors.textMuted}`,
  } as const;

  return (
    <div
      data-testid="chassis-body"
      data-orientation={orientation}
      data-replica={replicaMode ? 'true' : 'false'}
      style={{
        height: responsive.fullViewportHeight,
        width: responsive.fullViewportWidth,
        overflow: 'hidden',
        overscrollBehavior: 'none',
        touchAction: 'manipulation',
        backgroundColor: colors.deskBackground,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        paddingTop: `calc(${responsive.chassisPadding} + ${responsive.safeAreaTop})`,
        paddingRight: `calc(${responsive.chassisPadding} + ${responsive.safeAreaRight})`,
        paddingBottom: `calc(${responsive.chassisPadding} + ${responsive.safeAreaBottom})`,
        paddingLeft: `calc(${responsive.chassisPadding} + ${responsive.safeAreaLeft})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: replicaMode ? 'center' : 'stretch',
        justifyContent: replicaMode ? 'center' : 'stretch',
        boxSizing: 'border-box',
      }}
    >
      <div
        data-testid="chassis-frame"
        data-orientation={orientation}
        data-replica={replicaMode ? 'true' : 'false'}
        style={{
          width: '100%',
          height: replicaMode ? undefined : '100%',
          flex: replicaMode ? undefined : '1 1 auto',
          minHeight: 0,
          maxWidth: replicaMode ? responsive.replicaMaxWidth : 'none',
          aspectRatio: replicaMode ? responsive.replicaAspectRatio : undefined,
          maxHeight: replicaMode ? responsive.replicaMaxHeight : undefined,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: colors.bodyLight,
          borderRadius: radii.lg,
          padding: responsive.chassisFramePadding,
          boxShadow: effects.chassisShadow,
          boxSizing: 'border-box',
        }}
      >
        <div
          data-testid="chassis-bezel"
          style={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
            flexDirection: 'column',
            backgroundColor: colors.bezel,
            borderRadius: radii.md,
            padding: responsive.bezelPadding,
            gap: spacing.sm,
            boxSizing: 'border-box',
          }}
        >
          <div
            data-testid="chassis-brand"
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              padding: `0 ${spacing.sm}px`,
              color: colors.textPrimary,
              minWidth: 0,
            }}
          >
            <span
              style={{
                fontSize: typography.fontSize.xl,
                fontWeight: typography.fontWeight.bold,
                letterSpacing: layout.brandLetterSpacing,
                color: colors.textPrimary,
                textTransform: 'lowercase',
              }}
            >
              mindray
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: spacing.xs,
                fontSize: typography.fontSize.lg,
                fontWeight: typography.fontWeight.semibold,
                color: colors.textPrimary,
                minWidth: 0,
              }}
            >
              BeneHeart D30
              <span
                style={{
                  backgroundColor: colors.badgeOrange,
                  color: colors.screenOff,
                  fontSize: typography.fontSize.xs,
                  fontWeight: typography.fontWeight.bold,
                  borderRadius: radii.sm,
                  padding: `0 ${spacing.xs}px`,
                  lineHeight: 1.4,
                }}
              >
                360
              </span>
              <span
                data-testid="chassis-utility-controls"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: spacing.xs,
                  marginLeft: spacing.sm,
                  opacity: chromeHovered ? 1 : 0.35,
                  transition: 'opacity 150ms ease',
                }}
                onMouseEnter={() => setChromeHovered(true)}
                onMouseLeave={() => setChromeHovered(false)}
              >
                {!replicaMode && instructorHref
                  ? (() => {
                      const instructorLabel = instructorSessionId
                        ? `Instructor, sesión ${instructorSessionId}`
                        : 'Instructor (abrir panel de instructor)';
                      const instructorLinkStyle = {
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: responsive.minTouchTarget,
                        padding: `${spacing.xs}px ${spacing.sm}px`,
                        borderRadius: radii.sm,
                        backgroundColor: colors.buttonFace,
                        color: colors.buttonText,
                        fontFamily: typography.fontFamily,
                        fontSize: 11,
                        fontWeight: typography.fontWeight.semibold,
                        textDecoration: 'none',
                        maxWidth: layout.instructorLinkMaxWidth,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      } as const;
                      const instructorContent = (
                        <>
                          Instructor
                          {instructorSessionId ? (
                            <span data-testid="instructor-session-id"> ({instructorSessionId})</span>
                          ) : null}
                        </>
                      );
                      const commonProps = {
                        'aria-label': instructorLabel,
                        'data-testid': 'instructor-link',
                        'data-session-id': instructorSessionId,
                        title: instructorSessionId ? `Sesión ${instructorSessionId}` : undefined,
                        style: instructorLinkStyle,
                        children: instructorContent,
                      };
                      return inRouterContext ? (
                        <Link to={instructorHref} {...commonProps} />
                      ) : (
                        <a href={instructorHref} {...commonProps} />
                      );
                    })()
                  : null}
                <button
                  type="button"
                  aria-label="Modo réplica"
                  aria-pressed={replicaMode}
                  data-testid="replica-toggle"
                  onClick={() => setReplicaMode((on) => !on)}
                  style={{
                    minWidth: responsive.minTouchTarget,
                    minHeight: responsive.minTouchTarget,
                    touchAction: 'manipulation',
                    userSelect: 'none',
                    padding: `${spacing.xs}px ${spacing.sm}px`,
                    border: 'none',
                    borderRadius: radii.sm,
                    backgroundColor: colors.buttonFace,
                    color: colors.buttonText,
                    fontFamily: typography.fontFamily,
                    fontSize: 11,
                    fontWeight: typography.fontWeight.semibold,
                    cursor: 'pointer',
                  }}
                >
                  Réplica
                </button>
                {!replicaMode ? (
                  <FullscreenToggle
                    style={{
                      marginLeft: 0,
                      fontSize: 11,
                    }}
                  />
                ) : null}
              </span>
            </span>
          </div>

          {showPaddleDock && (
            <ExternalPaddles
              armed={charge === 'Charged'}
              visible={true}
              onPaddleShock={onPaddleShock}
            />
          )}

          {showPadDock && (
            <div
              data-testid="pad-placement-dock"
              style={padDockStyle}
              role="group"
              aria-label="Guía de colocación de parches"
            >
              <PadPlacementGraphic />
            </div>
          )}

          <div
            data-testid="chassis-screen-row"
            style={{
              display: 'flex',
              flex: 1,
              minHeight: 0,
              flexDirection: isPortrait ? 'column' : 'row',
              alignItems: 'stretch',
              gap: responsive.bezelGap,
            }}
          >
          <section
            data-testid="touchscreen"
            data-powered={poweredOn ? 'on' : 'off'}
            aria-label="Pantalla táctil"
            style={{
              position: 'relative',
              flexBasis: isPortrait ? 'auto' : responsive.landscapeTouchscreenBasis,
              flexGrow: isPortrait ? 1 : 0,
              flexShrink: isPortrait ? 1 : 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRadius: radii.md,
              overflow: 'hidden',
              backgroundColor: poweredOn ? colors.screenBackground : colors.screenOff,
              border: `${layout.screenBorderWidth}px solid ${colors.bezel}`,
              boxSizing: 'border-box',
            }}
          >
            {poweredOn ? (
              <>
                <StatusBar poweredOn={poweredOn} accessory={source} alert={alert} />
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
                  {children}
                </div>
              </>
            ) : null}
            {overlay ? (
              <div
                data-testid="touchscreen-overlay"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.45)',
                  display: 'flex',
                  padding: spacing.md,
                  boxSizing: 'border-box',
                  zIndex: 10,
                }}
              >
                {overlay}
              </div>
            ) : null}
          </section>

          <PhysicalPanel
            orientation={orientation}
            poweredOn={poweredOn}
            onPowerToggle={handlePowerToggle}
            energyJoules={energy}
            onSetEnergy={onSetEnergy}
            chargeState={charge}
            onCharge={onCharge}
            onShock={onShock}
            onAedSelect={onAedSelect}
            shockDisabled={shockDisabled}
            onDialRotate={onDialRotate}
            onDialPress={onDialPress}
          />
          </div>

        </div>
        <div
          data-testid="speaker-strip"
          aria-hidden="true"
          style={{
            width: '100%',
            height: 32,
            marginTop: spacing.sm,
            borderRadius: radii.sm,
            backgroundColor: colors.chassisBottomBezel,
            backgroundImage: effects.chassisStripPattern,
            backgroundSize: `${layout.speakerDotSpacing}px ${layout.speakerDotSpacing}px`,
            backgroundPosition: 'center',
          }}
        />
      </div>
    </div>
  );
}

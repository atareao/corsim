import { useEffect, useRef } from 'react';

import { useTheme } from '../Theme/ThemeProvider';

export interface MainMenuPanelProps {
  onClose: () => void;
  onItemSelect?: (group: string, item: string) => void;
}

interface MenuItem {
  label: string;
  disabled?: boolean;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

const GROUPS: MenuGroup[] = [
  {
    title: 'COMÚN',
    items: [
      { label: 'Prueba usuario' },
      { label: 'Bloq. pant.' },
      { label: 'Gestión pacientes', disabled: true },
      { label: 'Volumen' },
      { label: 'Imprimir' },
    ],
  },
  {
    title: 'ALARMA',
    items: [
      { label: 'Límites' },
      { label: 'SI', disabled: true },
      { label: 'Arritmia' },
      { label: 'Ajust.' },
    ],
  },
  {
    title: 'REVISAR',
    items: [
      { label: 'Tend. tabulares', disabled: true },
      { label: 'Tend. gráficas', disabled: true },
      { label: 'Eventos', disabled: true },
      { label: 'Desig. integra.', disabled: true },
      { label: 'Estadísticas arrit.', disabled: true },
      { label: 'ECG 12 deriv.', disabled: true },
    ],
  },
  {
    title: 'PANTALLA',
    items: [
      { label: 'Ajuste de pantalla', disabled: true },
      { label: 'Brillo', disabled: true },
      { label: 'Contraste alto', disabled: true },
    ],
  },
];

export function MainMenuPanel({ onClose, onItemSelect }: MainMenuPanelProps) {
  const { tokens } = useTheme();
  const { colors, effects, layout, radii, spacing, typography } = tokens;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      data-testid="main-menu-panel"
      role="dialog"
      aria-label="Menú princip"
      aria-modal="true"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: colors.bodyLight,
        color: colors.chargeTextDark,
        fontFamily: typography.fontFamily,
        borderRadius: radii.md,
        overflow: 'hidden',
        boxShadow: effects.chassisShadow,
        outline: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${spacing.sm}px ${spacing.md}px`,
          backgroundColor: colors.statusBar,
          color: colors.statusBarText,
          borderBottom: `1px solid ${colors.bezel}`,
        }}
      >
        <span
          style={{
            fontSize: typography.fontSize.lg,
            fontWeight: typography.fontWeight.semibold,
          }}
        >
          Menú princip
        </span>
        <button
          type="button"
          data-testid="main-menu-close"
          aria-label="Cerrar menú principal"
          onClick={onClose}
          style={{
            minWidth: 32,
            minHeight: 32,
            padding: `${spacing.xs}px ${spacing.sm}px`,
            border: `1px solid ${colors.controlBorder}`,
            borderRadius: radii.sm,
            backgroundColor: colors.buttonFace,
            color: colors.buttonText,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            fontWeight: typography.fontWeight.bold,
            cursor: 'pointer',
            lineHeight: 1,
          }}
        >
          X
        </button>
      </div>

      <div
        style={{
          flex: 1,
          padding: spacing.md,
          overflow: 'auto',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: spacing.md,
            alignItems: 'start',
          }}
        >
          {GROUPS.map((group) => (
            <div
              key={group.title}
              style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm, minWidth: 0 }}
            >
              <div
                style={{
                  color: colors.textMuted,
                  fontSize: typography.fontSize.xs,
                  fontWeight: typography.fontWeight.bold,
                  letterSpacing: 0.5,
                  textTransform: 'uppercase',
                  paddingBottom: spacing.xs,
                  borderBottom: `1px solid ${colors.controlBorder}`,
                }}
              >
                {group.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
                {group.items.map((item) => {
                  const isDisabled = item.disabled === true;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      disabled={isDisabled}
                      title={isDisabled ? 'No disponible en simulador' : undefined}
                      onClick={
                        isDisabled
                          ? undefined
                          : () => {
                              onItemSelect?.(group.title, item.label);
                            }
                      }
                      style={{
                        width: '100%',
                        padding: `${spacing.sm}px ${spacing.sm}px`,
                        border: `1px solid ${colors.controlBorder}`,
                        borderRadius: radii.sm,
                        backgroundColor: colors.buttonFace,
                        color: colors.buttonText,
                        fontFamily: typography.fontFamily,
                        fontSize: typography.fontSize.sm,
                        fontWeight: typography.fontWeight.medium,
                        textAlign: 'left',
                        cursor: isDisabled ? 'not-allowed' : 'pointer',
                        opacity: isDisabled ? layout.opacityDisabled : 1,
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

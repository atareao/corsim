import type { ReactNode } from 'react';

import type { Accessory } from '../../generated/Accessory';
import type { DeaStateView } from '../../generated/DeaStateView';
import type { ManualStateView } from '../../generated/ManualStateView';
import type { PacerStateView } from '../../generated/PacerStateView';
import type { Orientation } from '../../hooks/useOrientation';
import { useTheme } from '../Theme/ThemeProvider';
import { DeaPanel } from '../DeaPanel/DeaPanel';
import { ManualPanel } from '../ManualPanel/ManualPanel';
import { PacerPanel } from '../PacerPanel/PacerPanel';
import { RcpEventBar } from '../RcpEventBar/RcpEventBar';

import { THERAPY_MODES } from './therapyModes';
import type { TherapyMode } from './therapyModes';

export type { TherapyMode } from './therapyModes';

export interface TherapyTabsProps {
  open?: boolean;
  mode: TherapyMode;
  onModeChange: (mode: TherapyMode) => void;
  onClose?: () => void;
  /** Energía seleccionada (J) mostrada en el panel Manual (fallback legacy). */
  energyJoules?: number;
  /** Contenido clínico explícito; si se omite se renderiza el panel funcional. */
  children?: ReactNode;
  /** Estado DEA (servidor). */
  deaState?: DeaStateView | null;
  /** Estado Manual (servidor). */
  manualState?: ManualStateView | null;
  /** Estado Pacer (servidor). */
  pacerState?: PacerStateView | null;
  /** Accesorio/fuente actual. */
  accessory?: Accessory;
  /** CPM de RCP (solo Manual). */
  cpm?: number;
  /** Segundos restantes ciclo RCP 2:00 (solo Manual). */
  cycleSecondsRemaining?: number;
  /** Callbacks terapia (opcionales; paneles siguen renderizando sin ellos). */
  onStartAnalysis?: () => void;
  onDeaShock?: () => void;
  onDeaCancel?: () => void;
  onSetManualEnergy?: (joules: number) => void;
  onSetManualSync?: (sync: boolean) => void;
  onManualCharge?: () => void;
  onManualShock?: () => void;
  onSetPacerMode?: (mode: 'Fijo' | 'Demanda') => void;
  onSetPacerRate?: (ratePpm: number) => void;
  onSetPacerOutput?: (outputMa: number) => void;
  onSetPacerEnabled?: (enabled: boolean) => void;
  onPacerBlockScreen?: () => void;
  onPacerResetAlarm?: () => void;
  /** Abre el panel de resumen de rescate (RCP). */
  onRescueSummary?: () => void;
  /** Orientación del chasis: en vertical el panel crece a contenido sin scroll interno. */
  orientation?: Orientation;
}

/** Área inferior de terapia con pestañas DEA/Manual/Marcap y paneles funcionales. */
export function TherapyTabs({
  open = true,
  mode,
  onModeChange,
  onClose,
  energyJoules,
  children,
  deaState = null,
  manualState = null,
  pacerState = null,
  accessory = 'Elect',
  cpm,
  cycleSecondsRemaining,
  onStartAnalysis,
  onDeaShock,
  onDeaCancel,
  onSetManualEnergy,
  onSetManualSync,
  onManualCharge,
  onManualShock,
  onSetPacerMode,
  onSetPacerRate,
  onSetPacerOutput,
  onSetPacerEnabled,
  onPacerBlockScreen,
  onPacerResetAlarm,
  onRescueSummary,
  orientation = 'landscape',
}: TherapyTabsProps) {
  const { tokens } = useTheme();
  const { colors, effects, radii, responsive, spacing, typography } = tokens;
  const isPortrait = orientation === 'portrait';
  if (!open) {
    return null;
  }

  return (
    <section
      data-testid="therapy-panel"
      style={{
        background: effects.therapyPanelGradient,
        borderRadius: radii.md,
        margin: 0,
        padding: spacing.md,
        color: colors.textPrimary,
        fontFamily: typography.fontFamily,
        flex: isPortrait ? '0 0 auto' : '1 1 auto',
        minHeight: 0,
        maxHeight: isPortrait ? responsive.therapyPanelMaxHeightPortrait : responsive.therapyPanelMaxHeightLandscape,
        overflow: isPortrait ? 'visible' : 'auto',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}
      >
        <div role="tablist" aria-label="Modo de terapia" style={{ display: 'flex', gap: spacing.sm }}>
          {THERAPY_MODES.map((tab) => {
            const selected = tab === mode;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`therapy-tab-${tab.toLowerCase()}`}
                aria-selected={selected}
                aria-controls={`therapy-panel-content-${tab.toLowerCase()}`}
                onClick={() => onModeChange(tab)}
                style={{
                  padding: `${spacing.xs}px ${spacing.md}px`,
                  border: 'none',
                  borderRadius: radii.round,
                  backgroundColor: selected ? colors.tabPeach : 'transparent',
                  color: selected ? colors.screenOff : colors.textPrimary,
                  fontFamily: typography.fontFamily,
                  fontSize: typography.fontSize.base,
                  fontWeight: selected ? typography.fontWeight.bold : typography.fontWeight.medium,
                  cursor: 'pointer',
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Cerrar panel de terapia"
          data-testid="therapy-close"
          onClick={onClose}
          style={{
            padding: `${spacing.xs}px ${spacing.sm}px`,
            border: 'none',
            borderRadius: radii.sm,
            backgroundColor: 'transparent',
            color: colors.textPrimary,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.base,
            cursor: 'pointer',
          }}
        >
          ✕
        </button>
      </div>

      <div
        role="tabpanel"
        id={`therapy-panel-content-${mode.toLowerCase()}`}
        aria-labelledby={`therapy-tab-${mode.toLowerCase()}`}
        style={{ marginTop: spacing.md, flex: isPortrait ? '0 0 auto' : '1 1 auto', minHeight: 0, overflow: isPortrait ? 'visible' : 'auto' }}
      >
        {children ?? (
          <TherapyPanelContent
            mode={mode}
            energyJoules={energyJoules}
            deaState={deaState}
            manualState={manualState}
            pacerState={pacerState}
            accessory={accessory}
            cpm={cpm}
            cycleSecondsRemaining={cycleSecondsRemaining}
            onStartAnalysis={onStartAnalysis}
            onDeaShock={onDeaShock}
            onDeaCancel={onDeaCancel}
            onSetManualEnergy={onSetManualEnergy}
            onSetManualSync={onSetManualSync}
            onManualCharge={onManualCharge}
            onManualShock={onManualShock}
            onSetPacerMode={onSetPacerMode}
            onSetPacerRate={onSetPacerRate}
            onSetPacerOutput={onSetPacerOutput}
            onSetPacerEnabled={onSetPacerEnabled}
            onPacerBlockScreen={onPacerBlockScreen}
            onPacerResetAlarm={onPacerResetAlarm}
            onRescueSummary={onRescueSummary}
          />
        )}
      </div>
    </section>
  );
}

function TherapyPanelContent(props: {
  mode: TherapyMode;
  energyJoules?: number;
  deaState: DeaStateView | null;
  manualState: ManualStateView | null;
  pacerState: PacerStateView | null;
  accessory: Accessory;
  cpm?: number;
  cycleSecondsRemaining?: number;
  onStartAnalysis?: () => void;
  onDeaShock?: () => void;
  onDeaCancel?: () => void;
  onSetManualEnergy?: (joules: number) => void;
  onSetManualSync?: (sync: boolean) => void;
  onManualCharge?: () => void;
  onManualShock?: () => void;
  onSetPacerMode?: (mode: 'Fijo' | 'Demanda') => void;
  onSetPacerRate?: (ratePpm: number) => void;
  onSetPacerOutput?: (outputMa: number) => void;
  onSetPacerEnabled?: (enabled: boolean) => void;
  onPacerBlockScreen?: () => void;
  onPacerResetAlarm?: () => void;
  /** Orientación del chasis: en vertical el panel crece a contenido sin scroll interno. */
  orientation?: Orientation;
  /** Abre el panel de resumen de rescate (solo Manual). */
  onRescueSummary?: () => void;
}) {
  const { tokens } = useTheme();
  const { spacing } = tokens;
  if (props.mode === 'DEA') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm, minHeight: '100%' }}>
        <DeaPanel
          deaState={props.deaState}
          onStartAnalysis={props.onStartAnalysis}
          onShock={props.onDeaShock}
          onCancel={props.onDeaCancel}
        />
        <RcpEventBar />
      </div>
    );
  }
  if (props.mode === 'Manual') {
    return (
      <ManualPanel
        manualState={props.manualState}
        accessory={props.accessory}
        cpm={props.cpm}
        cycleSecondsRemaining={props.cycleSecondsRemaining}
        onSetEnergy={props.onSetManualEnergy}
        onSetSync={props.onSetManualSync}
        onCharge={props.onManualCharge}
        onShock={props.onManualShock}
        onRescueSummary={props.onRescueSummary}
      />
    );
  }
  return (
    <PacerPanel
      pacerState={props.pacerState}
      accessory={props.accessory}
      onSetMode={props.onSetPacerMode}
      onSetRate={props.onSetPacerRate}
      onSetOutput={props.onSetPacerOutput}
      onSetEnabled={props.onSetPacerEnabled}
      onBlockScreen={props.onPacerBlockScreen}
      onResetAlarm={props.onPacerResetAlarm}
    />
  );
}

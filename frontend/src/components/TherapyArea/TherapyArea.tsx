import { useState } from 'react';

import type { Accessory } from '../../generated/Accessory';
import type { DeaStateView } from '../../generated/DeaStateView';
import type { ManualStateView } from '../../generated/ManualStateView';
import type { PacerStateView } from '../../generated/PacerStateView';
import type { Orientation } from '../../hooks/useOrientation';
import { useOptionalRoomState } from '../../hooks/useRoom';
import { useTheme } from '../Theme/ThemeProvider';
import { QuickActions } from '../QuickActions/QuickActions';
import { TherapyTabs } from '../TherapyTabs/TherapyTabs';
import type { TherapyMode } from '../TherapyTabs/TherapyTabs';

export interface TherapyAreaProps {
  /** Energía seleccionada (J). Si se omite, se deriva de la sala o 200 J. */
  energyJoules?: number;
  onSilenceAlarm?: () => void;
  onFreeze?: () => void;
  /** Trazados congelados (estado de la sala); el botón muestra «Reanudar». */
  frozen?: boolean;
  onRescueRecord?: () => void;
  onRescueSummary?: () => void;
  onPrint?: () => void;
  onMainMenu?: () => void;
  /** Modo controlado (opcional). Si se omite, estado local. */
  mode?: TherapyMode;
  onModeChange?: (mode: TherapyMode) => void;
  deaState?: DeaStateView | null;
  manualState?: ManualStateView | null;
  pacerState?: PacerStateView | null;
  accessory?: Accessory;
  /** CPM de RCP (feedback). */
  cpm?: number;
  /** Segundos restantes del ciclo RCP 2:00. */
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
  /** Orientación del chasis (vertical: el panel de terapia no encoge por debajo de su contenido). */
  orientation?: Orientation;
}

/**
 * Área inferior completa: pestañas de terapia (DEA/Manual/Marcap, cerrables
 * con `×`) + fila de acciones rápidas. `Función Desfib/Marcap` muestra/oculta
 * el panel de terapia.
 */
export function TherapyArea({
  energyJoules,
  onSilenceAlarm,
  onFreeze,
  frozen,
  onRescueRecord,
  onRescueSummary,
  onPrint,
  onMainMenu,
  mode: controlledMode,
  onModeChange,
  deaState = null,
  manualState = null,
  pacerState = null,
  accessory,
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
  orientation = 'landscape',
}: TherapyAreaProps) {
  const { tokens } = useTheme();
  const isPortrait = orientation === 'portrait';
  const [localMode, setLocalMode] = useState<TherapyMode>('DEA');
  const [open, setOpen] = useState(false);
  const room = useOptionalRoomState();

  const mode = controlledMode ?? localMode;
  const setMode = onModeChange ?? setLocalMode;
  const energy = energyJoules ?? room?.state?.energy.joules ?? 200;
  const effectiveManualState: ManualStateView | null =
    manualState ?? { energyJ: energy, chargeState: 'idle', sync: false, impedanceOhm: 51 };
  const source = accessory ?? room?.state?.accessory ?? 'Elect';

  const therapyMinHeight = !isPortrait && open ? tokens.responsive.therapyPanelMinHeightLandscape : 0;

  return (
    <div
      data-testid="therapy-area"
      data-orientation={orientation}
      data-open={open ? 'true' : 'false'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: isPortrait
          ? '0 0 auto'
          : open
            ? `0 0 ${tokens.responsive.therapyPanelFlexBasisLandscape}`
            : '0 0 auto',
        minHeight: therapyMinHeight,
        overflow: isPortrait ? 'visible' : open ? 'hidden' : 'visible',
      }}
    >
      <TherapyTabs
        open={open}
        mode={mode}
        onModeChange={setMode}
        onClose={() => setOpen(false)}
        energyJoules={energy}
        deaState={deaState}
        manualState={effectiveManualState}
        pacerState={pacerState}
        accessory={source}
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
        onPacerResetAlarm={onSilenceAlarm}
        onRescueSummary={onRescueSummary}
        orientation={orientation}
      />
      <QuickActions
        onResetAlarm={onSilenceAlarm}
        onFreeze={onFreeze}
        frozen={frozen}
        onRescueRecord={onRescueRecord}
        onPrint={onPrint}
        onMainMenu={onMainMenu}
        onTherapyToggle={() => setOpen((value) => !value)}
      />
    </div>
  );
}

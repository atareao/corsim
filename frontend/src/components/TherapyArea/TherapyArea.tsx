import { useState } from 'react';

import { useOptionalRoomState } from '../../hooks/useRoom';
import { QuickActions } from '../QuickActions/QuickActions';
import { TherapyTabs } from '../TherapyTabs/TherapyTabs';
import type { TherapyMode } from '../TherapyTabs/TherapyTabs';

export interface TherapyAreaProps {
  /** Energía seleccionada (J). Si se omite, se deriva de la sala o 200 J. */
  energyJoules?: number;
  onSilenceAlarm?: () => void;
  onFreeze?: () => void;
  onRescueRecord?: () => void;
  onPrint?: () => void;
  onMainMenu?: () => void;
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
  onRescueRecord,
  onPrint,
  onMainMenu,
}: TherapyAreaProps) {
  const [mode, setMode] = useState<TherapyMode>('Manual');
  const [open, setOpen] = useState(true);
  const room = useOptionalRoomState();

  const energy = energyJoules ?? room?.state?.energy.joules ?? 200;

  return (
    <div data-testid="therapy-area">
      <TherapyTabs
        open={open}
        mode={mode}
        onModeChange={setMode}
        onClose={() => setOpen(false)}
        energyJoules={energy}
      />
      <QuickActions
        onResetAlarm={onSilenceAlarm}
        onFreeze={onFreeze}
        onRescueRecord={onRescueRecord}
        onPrint={onPrint}
        onMainMenu={onMainMenu}
        onTherapyToggle={() => setOpen((value) => !value)}
      />
    </div>
  );
}

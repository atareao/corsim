import { useMemo } from 'react';

import type { RoomState } from '../generated/RoomState';
import type { ClientCommand } from '../generated/ClientCommand';
import type { TherapyMode } from '../generated/TherapyMode';
import type { DeaStateView } from '../generated/DeaStateView';
import type { ManualStateView } from '../generated/ManualStateView';
import type { PacerStateView } from '../generated/PacerStateView';
import type { Accessory } from '../generated/Accessory';

/** Estado derivado de terapia a partir de RoomState. */
export interface TherapyState {
  /** Modo de terapia activo. */
  mode: TherapyMode;
  /** Estado DEA (solo válido en modo DEA). */
  deaState: DeaStateView | null;
  /** Estado Manual (solo válido en modo Manual). */
  manualState: ManualStateView | null;
  /** Estado Pacer (solo válido en modo Pacer). */
  pacerState: PacerStateView | null;
  /** Fuente de terapia/accesorio actual. */
  accessory: Accessory;
  /** Energía seleccionada en julios. */
  energyJoules: number;
  /** Estado de carga. */
  chargeState: RoomState['chargeState'];
}

/** Función tipada para enviar comandos de terapia. */
export interface SendTherapyCommand {
  /** Cambia el modo de terapia. */
  setTherapyMode: (mode: TherapyMode) => Promise<void>;
  /** Inicia análisis DEA. */
  deaStartAnalysis: () => Promise<void>;
  /** Cancela analysis/charge DEA en curso. */
  deaCancel: () => Promise<void>;
  /** Cambia energía en modo Manual. */
  setManualEnergy: (joules: number) => Promise<void>;
  /** Cambia modo sincronizado en Manual. */
  setManualSync: (sync: boolean) => Promise<void>;
  /** Cambia modo Pacer (Fijo/Demanda). */
  setPacerMode: (mode: 'Fijo' | 'Demanda') => Promise<void>;
  /** Cambia rate Pacer (ppm). */
  setPacerRate: (ratePpm: number) => Promise<void>;
  /** Cambia output Pacer (mA). */
  setPacerOutput: (outputMa: number) => Promise<void>;
  /** Activa/desactiva Pacer. */
  setPacerEnabled: (enabled: boolean) => Promise<void>;
}

/**
 * Hook para estado y comandos de terapia.
 * Deriva todo de `RoomState` y expone `sendTherapyCommand` tipado.
 */
export function useTherapy(roomState: RoomState | null, sendCommand: (command: ClientCommand) => Promise<void>): {
  therapy: TherapyState;
  sendTherapyCommand: SendTherapyCommand;
} {
  const therapy = useMemo<TherapyState>(() => {
    if (!roomState) {
      return {
        mode: 'none',
        deaState: null,
        manualState: null,
        pacerState: null,
        accessory: 'Elect',
        energyJoules: 200,
        chargeState: 'Idle',
      };
    }
    return {
      mode: roomState.therapyMode,
      deaState: roomState.deaState,
      manualState: roomState.manualState,
      pacerState: roomState.pacerState,
      accessory: roomState.accessory,
      energyJoules: roomState.energy.joules,
      chargeState: roomState.chargeState,
    };
  }, [roomState]);

  const sendTherapyCommand = useMemo<SendTherapyCommand>(() => ({
    setTherapyMode: (mode: TherapyMode) => sendCommand({ type: 'setTherapyMode', mode }),
    deaStartAnalysis: () => sendCommand({ type: 'deaStartAnalysis' }),
    deaCancel: () => sendCommand({ type: 'deaCancel' }),
    setManualEnergy: (joules: number) => sendCommand({ type: 'setManualEnergy', joules }),
    setManualSync: (sync: boolean) => sendCommand({ type: 'setManualSync', sync }),
    setPacerMode: (mode: 'Fijo' | 'Demanda') => sendCommand({ type: 'setPacerMode', mode }),
    setPacerRate: (ratePpm: number) => sendCommand({ type: 'setPacerRate', ratePpm }),
    setPacerOutput: (outputMa: number) => sendCommand({ type: 'setPacerOutput', outputMa }),
    setPacerEnabled: (enabled: boolean) => sendCommand({ type: 'setPacerEnabled', enabled }),
  }), [sendCommand]);

  return { therapy, sendTherapyCommand };
}

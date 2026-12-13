import { useCallback, useEffect, useMemo, useState } from 'react';

import { Chassis } from '../components/Chassis/Chassis';
import { ConnectionIndicator } from '../components/ConnectionIndicator/ConnectionIndicator';
import { RoomProvider } from '../components/RoomProvider/RoomProvider';
import type { FetchLike } from '../components/RoomProvider/RoomProvider';
import type { StatusAlert } from '../components/StatusBar/StatusBar';
import { TherapyArea } from '../components/TherapyArea/TherapyArea';
import { WaveformCanvas } from '../components/WaveformCanvas/WaveformCanvas';
import type { TherapyMode as UiTherapyMode } from '../components/TherapyTabs/therapyModes';
import { useRoomState, useSendCommand, useWaves } from '../hooks/useRoom';
import { useAlarms } from '../hooks/useAlarms';
import type { AlarmsByChannel } from '../hooks/useAlarms';
import { useChargeTone } from '../hooks/useChargeTone';
import { useTherapy } from '../hooks/useTherapy';
import type { EventSourceFactory } from '../hooks/useRoomStream';
import type { TherapyMode as ServerTherapyMode } from '../generated/TherapyMode';

export interface MonitorPageProps {
  /** Sala SSE. Por defecto `default` (bootstrap de sesión en fase posterior). */
  sessionId?: string;
  /** Fábrica de `EventSource` inyectable (tests). */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests). */
  fetchFn?: FetchLike;
}

/**
 * Ruta `/` — monitor del paciente.
 * Monta el chasis dentro de `RoomProvider` (rol `monitor`); al encender
 * muestra la barra de estado completa, la botonería física, las tres áreas
 * de trazado reservadas y el área inferior de terapia + acciones rápidas.
 */
export function MonitorPage({ sessionId = 'default', eventSourceFactory, fetchFn }: MonitorPageProps) {
  return (
    <RoomProvider
      sessionId={sessionId}
      role="monitor"
      eventSourceFactory={eventSourceFactory}
      fetchFn={fetchFn}
    >
      <MonitorScreen />
    </RoomProvider>
  );
}

function uiModeFromServer(mode: ServerTherapyMode | undefined): UiTherapyMode {
  if (mode === 'dea') return 'DEA';
  if (mode === 'pacer') return 'Marcap';
  return 'Manual';
}

function serverModeFromUi(mode: UiTherapyMode): ServerTherapyMode {
  if (mode === 'DEA') return 'dea';
  if (mode === 'Marcap') return 'pacer';
  return 'manual';
}

/**
 * Raíz de composición dentro del `RoomProvider`: deriva energía/accesorio/
 * chargeState de la sala, aplica feedback optimista transitorio de energía
 * (el estado del servidor manda al llegar) y despacha comandos.
 */
function MonitorScreen() {
  const { state, alarms: serverAlarms, alarmLimits } = useRoomState();
  const sendCommand = useSendCommand();
  const { therapy, sendTherapyCommand } = useTherapy(state, sendCommand);
  const { startChargeTone, stopChargeTone, playShockBeep } = useChargeTone();
  const alarmView = useAlarms(serverAlarms, alarmLimits ?? state?.alarmLimits ?? null);

  const serverEnergy = state?.energy.joules;
  const [optimisticEnergy, setOptimisticEnergy] = useState<number | null>(null);
  const [prevServerEnergy, setPrevServerEnergy] = useState<number | undefined>(serverEnergy);

  // Cuando la sala confirma un valor, el feedback optimista se descarta.
  if (serverEnergy !== prevServerEnergy) {
    setPrevServerEnergy(serverEnergy);
    setOptimisticEnergy(null);
  }

  const energyJoules = optimisticEnergy ?? serverEnergy ?? 200;
  const accessory = state?.accessory ?? 'Elect';
  const chargeState = state?.chargeState ?? 'Idle';

  // Banner de alarmas: prioridad a alarmas reales del servidor.
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string | null>(null);
  const serverAlert: StatusAlert | null = useMemo(() => {
    if (!alarmView.bannerMessage) return null;
    return { message: alarmView.bannerMessage, critical: alarmView.bannerSeverity === 'critical' };
  }, [alarmView.bannerMessage, alarmView.bannerSeverity]);
  const serverAlertKey = serverAlert ? `${serverAlert.critical ? 'c' : 'w'}:${serverAlert.message}` : null;
  const alert = serverAlert && serverAlertKey !== dismissedAlertKey ? serverAlert : null;

  // Audio: tono de carga mientras el estado sea Charging; parar al salir.
  useEffect(() => {
    if (chargeState === 'Charging' || therapy.manualState?.chargeState === 'charging') {
      startChargeTone();
    } else {
      stopChargeTone();
    }
  }, [chargeState, therapy.manualState?.chargeState, startChargeTone, stopChargeTone]);

  // Semántica única de energía: tanto la botonería física como el selector
  // Manual llaman a este handler (ver onSetManualEnergy más abajo). Se envían
  // ambos comandos para que el backend refleje el mismo valor en
  // `state.energy.joules` y en `manualState.energyJ`.
  const handleSetEnergy = useCallback(
    (joules: number) => {
      setOptimisticEnergy(joules);
      void sendCommand({ type: 'setEnergy', joules }).catch(() => {
        setOptimisticEnergy(null);
      });
      void sendCommand({ type: 'setManualEnergy', joules }).catch(() => undefined);
    },
    [sendCommand],
  );

  const handleCharge = useCallback(() => {
    startChargeTone();
    void sendCommand({ type: 'charge' }).catch(() => undefined);
  }, [sendCommand, startChargeTone]);

  const handleShock = useCallback(() => {
    // Regla palas: Shock frontal bloqueado si la fuente es Palas.
    if (accessory === 'Palas') return;
    playShockBeep();
    stopChargeTone();
    void sendCommand({
      type: 'shock',
      source: accessory,
      frontButton: true,
      leftPaddle: false,
      rightPaddle: false,
    }).catch(() => undefined);
  }, [accessory, sendCommand, playShockBeep, stopChargeTone]);

  const silenceAlarm = useCallback(() => {
    setDismissedAlertKey(serverAlertKey);
  }, [serverAlertKey]);

  const serverUiMode = uiModeFromServer(therapy.mode);
  const [modeOverride, setModeOverride] = useState<UiTherapyMode | null>(null);
  const [prevServerUiMode, setPrevServerUiMode] = useState<UiTherapyMode>(serverUiMode);
  if (serverUiMode !== prevServerUiMode) {
    setPrevServerUiMode(serverUiMode);
    setModeOverride(null);
  }
  const uiMode = modeOverride ?? serverUiMode;
  const handleModeChange = useCallback((mode: UiTherapyMode) => {
    setModeOverride(mode);
    void sendTherapyCommand.setTherapyMode(serverModeFromUi(mode)).catch(() => undefined);
  }, [sendTherapyCommand]);

  // Energía unificada: el panel Manual muestra siempre el mismo valor que la
  // botonería física (optimista transitorio; el servidor confirma después).
  const effectiveManualState = therapy.manualState
    ? { ...therapy.manualState, energyJ: energyJoules }
    : null;
  const manualSync = therapy.manualState?.sync ?? false;
  const pacerActive = therapy.pacerState?.enabled ?? false;

  // CPR: ciclo 2:00 regresivo local mientras el modo Manual o DEA está activo.
  // Decisión: el backend no expone CPM ni temporizador de ciclo RCP; se modela
  // localmente (120s regresivo, reinicia al llegar a 0) y CPM fijo objetivo 110
  // como feedback visual realista mientras la terapia está activa.
  const cprActive = therapy.mode === 'manual' || therapy.mode === 'dea';
  const [cycleSecondsRemaining, setCycleSecondsRemaining] = useState(120);
  const [prevCprActive, setPrevCprActive] = useState(cprActive);
  if (cprActive !== prevCprActive) {
    setPrevCprActive(cprActive);
    if (!cprActive) {
      setCycleSecondsRemaining(120);
    }
  }
  useEffect(() => {
    if (!cprActive) return;
    const id = globalThis.setInterval(() => {
      setCycleSecondsRemaining((s) => (s <= 1 ? 120 : s - 1));
    }, 1000);
    return () => globalThis.clearInterval(id);
  }, [cprActive]);
  const cpm = cprActive ? 110 : 0;

  const hrAlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'hr');
  const spo2AlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'spo2');
  const respAlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'resp');
  const hrAlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'hr');
  const spo2AlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'spo2');
  const respAlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'resp');

  return (
    <Chassis
      accessory={accessory}
      alert={alert}
      energyJoules={energyJoules}
      onSetEnergy={handleSetEnergy}
      chargeState={chargeState}
      onCharge={handleCharge}
      onShock={handleShock}
      shockDisabled={accessory === 'Palas'}
    >
      <ConnectionIndicator />
      <EcgWaveRow
        hrPpm={state?.hrPpm}
        manualSync={manualSync}
        pacerActive={pacerActive}
        alarmSeverity={hrAlarmSeverity}
        alarmLabel={hrAlarmLabel}
      />
      <WaveformCanvas
        channel="pleth"
        label="Plet"
        unit="%"
        alarmSeverity={spo2AlarmSeverity}
        alarmLabel={spo2AlarmLabel}
      />
      <WaveformCanvas
        channel="resp"
        label="Resp"
        unit="rpm"
        alarmSeverity={respAlarmSeverity}
        alarmLabel={respAlarmLabel}
      />
      <TherapyArea
        energyJoules={energyJoules}
        onSilenceAlarm={silenceAlarm}
        mode={uiMode}
        onModeChange={handleModeChange}
        deaState={therapy.deaState}
        manualState={effectiveManualState}
        pacerState={therapy.pacerState}
        accessory={accessory}
        cpm={cpm}
        cycleSecondsRemaining={cycleSecondsRemaining}
        onStartAnalysis={() => { void sendTherapyCommand.deaStartAnalysis().catch(() => undefined); }}
        onDeaCancel={() => { void sendTherapyCommand.deaCancel().catch(() => undefined); }}
        onDeaShock={handleShock}
        onSetManualEnergy={handleSetEnergy}
        onSetManualSync={(s) => { void sendTherapyCommand.setManualSync(s).catch(() => undefined); }}
        onManualCharge={handleCharge}
        onManualShock={handleShock}
        onSetPacerMode={(m) => { void sendTherapyCommand.setPacerMode(m).catch(() => undefined); }}
        onSetPacerRate={(r) => { void sendTherapyCommand.setPacerRate(r).catch(() => undefined); }}
        onSetPacerOutput={(o) => { void sendTherapyCommand.setPacerOutput(o).catch(() => undefined); }}
        onSetPacerEnabled={(e) => { void sendTherapyCommand.setPacerEnabled(e).catch(() => undefined); }}
      />
    </Chassis>
  );
}


function EcgWaveRow(props: {
  hrPpm: number | undefined;
  manualSync: boolean;
  pacerActive: boolean;
  alarmSeverity: 'none' | 'warning' | 'critical';
  alarmLabel: string | null;
}) {
  // Suscripción aislada: solo esta fila se re-renderiza a la frecuencia de ondas.
  const waves = useWaves();
  return (
    <WaveformCanvas
      channel="ecg"
      label="ECG"
      unit="ppm"
      placeholder={props.hrPpm !== undefined ? String(props.hrPpm) : '--'}
      samples={waves.ecg}
      rWaveMarks={waves.rWaveMarks}
      pacingSpikes={waves.pacingSpikes}
      syncEnabled={props.manualSync}
      pacerActive={props.pacerActive}
      alarmSeverity={props.alarmSeverity}
      alarmLabel={props.alarmLabel}
    />
  );
}

type ChannelName = 'hr' | 'spo2' | 'resp';

function alarmSeverityForChannel(channels: AlarmsByChannel, channel: ChannelName): 'none' | 'warning' | 'critical' {
  const list = channels[channel];
  if (!list || list.length === 0) return 'none';
  // Criticidad: si llegó como alarma activa del servidor y el hook la marca,
  // la representamos como crítica (rojo) para el indicador de canal.
  return 'critical';
}

function alarmLabelForChannel(channels: AlarmsByChannel, channel: ChannelName): string | null {
  const list = channels[channel];
  if (!list || list.length === 0) return null;
  const a = list[0];
  if ('hr' in a) return a.hr.high ? 'FC alta' : 'FC baja';
  if ('spo2' in a) return a.spo2.high ? 'SpO2 alta' : 'SpO2 baja';
  return a.resp.high ? 'FR alta' : 'FR baja';
}

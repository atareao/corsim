import { useCallback, useEffect, useMemo, useState } from 'react';

import { Chassis } from '../components/Chassis/Chassis';
import { ConnectionIndicator } from '../components/ConnectionIndicator/ConnectionIndicator';
import { MainMenuPanel } from '../components/MainMenu/MainMenuPanel';
import { RescueRecordModal } from '../components/RescueRecord/RescueRecordModal';
import { RoomProvider } from '../components/RoomProvider/RoomProvider';
import type { FetchLike } from '../components/RoomProvider/RoomProvider';
import type { StatusAlert } from '../components/StatusBar/StatusBar';
import { colors, responsive, spacing, typography } from '../theme/tokens';
import { SignalSource } from '../components/StatusBar/SignalSource';
import { TherapyArea } from '../components/TherapyArea/TherapyArea';
import { WaveformCanvas } from '../components/WaveformCanvas/WaveformCanvas';
import type { AlarmSeverity } from '../components/WaveformCanvas/WaveformCanvas';
import type { TherapyMode as UiTherapyMode } from '../components/TherapyTabs/therapyModes';
import { useRoomState, useSendCommand, useWaves } from '../hooks/useRoom';
import { useAlarms } from '../hooks/useAlarms';
import type { AlarmsByChannel } from '../hooks/useAlarms';
import { useChargeTone } from '../hooks/useChargeTone';
import type { CreateSessionFn } from '../hooks/useCreateSession';
import { createSessionViaFetch, useCreateSession } from '../hooks/useCreateSession';
import { useOrientation } from '../hooks/useOrientation';
import { useTherapy } from '../hooks/useTherapy';
import type { EventSourceFactory } from '../hooks/useRoomStream';
import type { UPlotFactory } from '../hooks/useUplot';
import type { TherapyMode as ServerTherapyMode } from '../generated/TherapyMode';
import type { AlarmLimits } from '../generated/AlarmLimits';

export interface MonitorPageProps {
  /** Sesión SSE. Si se omite, se crea una sesión nueva en el backend (bootstrap). */
  sessionId?: string;
  /** Fábrica de `EventSource` inyectable (tests). */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests). */
  fetchFn?: FetchLike;
  /** Creación de sesión inyectable (tests); por defecto `POST /api/sessions`. */
  createSessionFn?: CreateSessionFn;
  /** Factoría uPlot inyectable (tests); por defecto el uPlot real. */
  uPlotFactory?: UPlotFactory;
}

/**
 * Ruta `/` — monitor del paciente.
 * Monta el chasis dentro de `RoomProvider` (rol `monitor`); al encender
 * muestra la barra de estado completa, la botonería física, las tres áreas
 * de trazado reservadas y el área inferior de terapia + acciones rápidas.
 */
export function MonitorPage({ sessionId, eventSourceFactory, fetchFn, createSessionFn, uPlotFactory }: MonitorPageProps) {
  // Bootstrap: sin `sessionId` se crea la sesión (`POST /api/sessions`) una sola
  // vez; con la prop (tests) se usa directamente sin crear nada.
  // El rol/stream es siempre `monitor` (ver `RoomProvider`/`useCreateSession`).
  const createSession = useCallback<CreateSessionFn>(
    () => (createSessionFn ? createSessionFn() : createSessionViaFetch(fetchFn)),
    [createSessionFn, fetchFn],
  );
  const bootstrap = useCreateSession(sessionId === undefined, createSession);
  const effectiveSessionId = sessionId ?? bootstrap.sessionId;

  if (!effectiveSessionId) {
    return (
      <>
        {bootstrap.error ? (
          <div
            role="alert"
            data-testid="session-bootstrap-error"
            style={{
              backgroundColor: colors.bannerCriticalBg,
              color: colors.textPrimary,
              fontFamily: typography.fontFamily,
              fontSize: typography.fontSize.sm,
              padding: `${spacing.xs}px ${spacing.sm}px`,
            }}
          >
            Conexión degradada
          </div>
        ) : null}
        <Chassis />
      </>
    );
  }

  return (
    <RoomProvider
      sessionId={effectiveSessionId}
      role="monitor"
      eventSourceFactory={eventSourceFactory}
      fetchFn={fetchFn}
    >
      <MonitorScreen sessionId={effectiveSessionId} uPlotFactory={uPlotFactory} />
    </RoomProvider>
  );
}

function uiModeFromServer(mode: ServerTherapyMode | undefined): UiTherapyMode {
  if (mode === 'manual') return 'Manual';
  if (mode === 'pacer') return 'Marcap';
  // `dea`, `none` (arranque) o sin estado: la oferta inicial es DEA.
  return 'DEA';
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
function MonitorScreen({ sessionId, uPlotFactory }: { sessionId: string; uPlotFactory?: UPlotFactory }) {
  const { state, alarms: serverAlarms, alarmLimits } = useRoomState();
  const orientation = useOrientation();
  const isPortrait = orientation === 'portrait';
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
  const rhythm = state?.rhythm ?? 'Sinusal';

  // Banner de alarmas: prioridad a alarmas reales del servidor.
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string | null>(null);
  const serverAlert: StatusAlert | null = useMemo(() => {
    if (!alarmView.bannerMessage) return null;
    return { message: alarmView.bannerMessage, critical: alarmView.bannerSeverity === 'critical' };
  }, [alarmView.bannerMessage, alarmView.bannerSeverity]);
  const serverAlertKey = serverAlert ? `${serverAlert.critical ? 'c' : 'w'}:${serverAlert.message}` : null;
  const alert = serverAlert && serverAlertKey !== dismissedAlertKey ? serverAlert : null;
  // Vitales desde el estado de la sala
  const spo2Percent = state?.spo2Percent ?? null;
  const respRpm = state?.respRpm ?? null;

  // Ganancia y fuente según accesorio (fiel al dispositivo)
  const gain = accessory === 'Elect' ? '1 mV' : 'x2';
  const signalSource = accessory;

  // Estado de encendido controlado aquí para propagar a Chassis y WaveformCanvas
  const [poweredOn, setPoweredOn] = useState(false);
  const handlePowerToggle = useCallback(() => {
    setPoweredOn((on) => !on);
  }, []);

  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [rescueRecordOpen, setRescueRecordOpen] = useState(false);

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

  const handlePaddleShock = useCallback(() => {
    // Shock desde palas externas: ambos botones pulsados simultáneamente
    playShockBeep();
    stopChargeTone();
    void sendCommand({
      type: 'shock',
      source: 'Palas',
      frontButton: false,
      leftPaddle: true,
      rightPaddle: true,
    }).catch(() => undefined);
  }, [sendCommand, playShockBeep, stopChargeTone]);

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

  const hrAlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'hr', alarmView.limits);
  const spo2AlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'spo2', alarmView.limits);
  const respAlarmSeverity = alarmSeverityForChannel(alarmView.alarmsByChannel, 'resp', alarmView.limits);
  const hrAlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'hr');
  const spo2AlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'spo2');
  const respAlarmLabel = alarmLabelForChannel(alarmView.alarmsByChannel, 'resp');
  // Etiqueta de límites derivada de la MISMA fuente que la severidad
  // (`alarmView.limits`, del servidor): nunca literales hardcodeados.
  const hrAlarmLimitsLabel = alarmLimitsLabel(alarmView.limits, 'hr');
  const spo2AlarmLimitsLabel = alarmLimitsLabel(alarmView.limits, 'spo2');
  const respAlarmLimitsLabel = alarmLimitsLabel(alarmView.limits, 'resp');

  return (
    <Chassis
      instructorHref={`/instructor?session=${encodeURIComponent(sessionId)}`}
      instructorSessionId={sessionId}
      accessory={accessory}
      alert={alert}
      energyJoules={energyJoules}
      onSetEnergy={handleSetEnergy}
      chargeState={chargeState}
      onCharge={handleCharge}
      onShock={handleShock}
      onPaddleShock={handlePaddleShock}
      shockDisabled={accessory === 'Palas'}
      poweredOn={poweredOn}
      onPowerToggle={handlePowerToggle}
      overlay={
        mainMenuOpen || rescueRecordOpen ? (
          <>
            {mainMenuOpen && <MainMenuPanel onClose={() => setMainMenuOpen(false)} />}
            {rescueRecordOpen && <RescueRecordModal onClose={() => setRescueRecordOpen(false)} />}
          </>
        ) : undefined
      }
    >
      <ConnectionIndicator />
      <div
        data-testid="waveforms-area"
        data-orientation={orientation}
        style={
          isPortrait
            ? {
                display: 'flex',
                flexDirection: 'column',
                flex: '1 1 0',
                minHeight: responsive.waveformsMinHeight,
                overflow: 'hidden',
              }
            : {
                display: 'flex',
                flexDirection: 'column',
                flex: '1 1 0',
                minHeight: 0,
                overflow: 'hidden',
              }
        }
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: spacing.lg,
            padding: `${spacing.xs}px ${spacing.md}px`,
            color: colors.ecg,
            fontFamily: typography.fontFamily,
            fontSize: typography.fontSize.xs,
            flex: '0 0 auto',
          }}
        >
          <SignalSource accessory={accessory} gain="x2" />
          <span>Terapia</span>
        </div>
        <EcgWaveRow
          hrPpm={state?.hrPpm}
          manualSync={manualSync}
          pacerActive={pacerActive}
          alarmSeverity={hrAlarmSeverity}
          alarmLabel={hrAlarmLabel}
          alarmLimits={hrAlarmLimitsLabel}
          uPlotFactory={uPlotFactory}
          rhythm={rhythm}
          poweredOn={poweredOn}
          gain={gain}
          signalSource={signalSource}
          shrinkable
        />
        <WaveformCanvas
          channel="pleth"
          label="Plet"
          unit="%"
          limits={spo2AlarmLimitsLabel}
          numericLabel="Plet"
          alarmSeverity={spo2AlarmSeverity}
          alarmLabel={spo2AlarmLabel}
          uPlotFactory={uPlotFactory}
          vitalValue={spo2Percent}
          gain={gain}
          signalSource={signalSource}
          poweredOn={poweredOn}
          rhythm={rhythm}
          shrinkable
        />
        <WaveformCanvas
          channel="resp"
          label="Resp Autom II"
          unit="rpm"
          limits={respAlarmLimitsLabel}
          numericLabel="Resp Autom II"
          alarmSeverity={respAlarmSeverity}
          alarmLabel={respAlarmLabel}
          uPlotFactory={uPlotFactory}
          vitalValue={respRpm}
          gain={gain}
          signalSource={signalSource}
          poweredOn={poweredOn}
          rhythm={rhythm}
          shrinkable
        />
      </div>
      <TherapyArea
        energyJoules={energyJoules}
        orientation={orientation}
        onSilenceAlarm={silenceAlarm}
        onMainMenu={() => { setRescueRecordOpen(false); setMainMenuOpen(true); }}
        onRescueRecord={() => { setMainMenuOpen(false); setRescueRecordOpen(true); }}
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
  alarmLimits: string;
  uPlotFactory?: UPlotFactory;
  rhythm: NonNullable<ReturnType<typeof useRoomState>['state']>['rhythm'];
  poweredOn: boolean;
  gain: string;
  signalSource: string;
  shrinkable?: boolean;
}) {
  // Suscripción aislada: solo esta fila se re-renderiza a la frecuencia de ondas.
  const waves = useWaves();
  return (
    <WaveformCanvas
      channel="ecg"
      label="ECG"
      unit="ppm"
      limits={props.alarmLimits}
      numericLabel="ECG"
      placeholder={props.hrPpm !== undefined ? String(props.hrPpm) : '--'}
      samples={waves.ecg}
      rWaveMarks={waves.rWaveMarks}
      pacingSpikes={waves.pacingSpikes}
      syncEnabled={props.manualSync}
      pacerActive={props.pacerActive}
      alarmSeverity={props.alarmSeverity}
      alarmLabel={props.alarmLabel}
      uPlotFactory={props.uPlotFactory}
      waves={waves}
      rhythm={props.rhythm}
      poweredOn={props.poweredOn}
      vitalValue={props.hrPpm ?? null}
      gain={props.gain}
      signalSource={props.signalSource}
      shrinkable={props.shrinkable}
    />
  );
}

type ChannelName = 'hr' | 'spo2' | 'resp';

function alarmSeverityForChannel(channels: AlarmsByChannel, channel: ChannelName, limits: AlarmLimits | null): AlarmSeverity {
  const list = channels[channel];
  if (!list || list.length === 0) return 'none';
  const anyCritical = list.some((a) => {
    if ('hr' in a) return limits ? a.hr.value > limits.hr[0] || a.hr.value < limits.hr[1] : a.hr.high;
    if ('spo2' in a) return limits ? a.spo2.value > limits.spo2[0] || a.spo2.value < limits.spo2[1] : a.spo2.high;
    return limits ? a.resp.value > limits.resp[0] || a.resp.value < limits.resp[1] : a.resp.high;
  });
  return anyCritical ? 'critical' : 'warning';
}

/**
 * Etiqueta `alto/bajo` de un canal derivada de `AlarmLimits` del servidor
 * (misma fuente que `alarmSeverityForChannel`). Sin límites aún: `--/--`.
 */
function alarmLimitsLabel(limits: AlarmLimits | null, channel: ChannelName): string {
  if (!limits) return '--/--';
  const [high, low] = limits[channel];
  return `${high}/${low}`;
}

function alarmLabelForChannel(channels: AlarmsByChannel, channel: ChannelName): string | null {
  const list = channels[channel];
  if (!list || list.length === 0) return null;
  const a = list[0];
  if ('hr' in a) return a.hr.high ? 'FC alta' : 'FC baja';
  if ('spo2' in a) return a.spo2.high ? 'SpO2 alta' : 'SpO2 baja';
  return a.resp.high ? 'FR alta' : 'FR baja';
}

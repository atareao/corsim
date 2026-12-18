import { useCallback, useEffect, useMemo, useState } from 'react';

import { Chassis } from '../components/Chassis/Chassis';
import { ConnectionIndicator } from '../components/ConnectionIndicator/ConnectionIndicator';
import { AlarmLimitsModal } from '../components/AlarmLimitsModal/AlarmLimitsModal';
import { MainMenuPanel } from '../components/MainMenu/MainMenuPanel';
import { PrintModal } from '../components/PrintModal/PrintModal';
import { RescueRecordModal } from '../components/RescueRecord/RescueRecordModal';
import { RescueSummaryPanel } from '../components/RescueSummaryPanel/RescueSummaryPanel';
import { RhythmPickerModal } from '../components/RhythmPicker/RhythmPickerModal';
import { UserTestModal } from '../components/UserTestModal/UserTestModal';
import { PatientManagementModal } from '../components/PatientManagementModal/PatientManagementModal';
import { BrightnessModal } from '../components/BrightnessModal/BrightnessModal';
import { ContrastModal } from '../components/ContrastModal/ContrastModal';
import { ScreenSetupModal } from '../components/ScreenSetupModal/ScreenSetupModal';
import { VolumeSlider } from '../components/VolumeSlider/VolumeSlider';
import { TabularTrendsModal } from '../components/TabularTrendsModal/TabularTrendsModal';
import { GraphicalTrendsModal } from '../components/GraphicalTrendsModal/GraphicalTrendsModal';
import { EventsModal } from '../components/EventsModal/EventsModal';
import { FullDisclosureModal } from '../components/FullDisclosureModal/FullDisclosureModal';
import { Ecg12LeadModal } from '../components/Ecg12LeadModal/Ecg12LeadModal';
import { ArrhythmiaStatsModal } from '../components/ArrhythmiaStatsModal/ArrhythmiaStatsModal';
import { RoomProvider } from '../components/RoomProvider/RoomProvider';
import type { SummaryFetchLike } from '../hooks/useRescueSummary';
import type { StatusAlert } from '../components/StatusBar/StatusBar';
import { useTheme } from '../components/Theme/ThemeProvider';
import { SignalSource } from '../components/StatusBar/SignalSource';
import { TherapyArea } from '../components/TherapyArea/TherapyArea';
import { WaveformCanvas } from '../components/WaveformCanvas/WaveformCanvas';
import type { AlarmSeverity } from '../components/WaveformCanvas/WaveformCanvas';
import type { TherapyMode as UiTherapyMode } from '../components/TherapyTabs/therapyModes';
import { useRoomState, useSendCommand, useWaves } from '../hooks/useRoom';
import { useAlarms } from '../hooks/useAlarms';
import type { AlarmsByChannel } from '../hooks/useAlarms';
import { useChargeTone } from '../hooks/useChargeTone';
import { useRescueSummary } from '../hooks/useRescueSummary';
import { useVitalsBuffer } from '../hooks/useVitalsBuffer';
import { useRhythmEpisodes } from '../hooks/useRhythmEpisodes';
import type { CreateSessionFn } from '../hooks/useCreateSession';
import { createSessionViaFetch, useCreateSession } from '../hooks/useCreateSession';
import { useOrientation } from '../hooks/useOrientation';
import { useTherapy } from '../hooks/useTherapy';
import type { EventSourceFactory } from '../hooks/useRoomStream';
import type { UPlotFactory } from '../hooks/useUplot';
import type { TherapyMode as ServerTherapyMode } from '../generated/TherapyMode';
import type { AlarmLimits } from '../generated/AlarmLimits';
import type { Rhythm } from '../generated/Rhythm';
import {
  clickAlarmLimitsConfirm,
  clickFocusedMenuButton,
  focusMenuButtonByDial,
  stepFocusedAlarmInput,
} from './dialActions';

export interface MonitorPageProps {
  /** Sesión SSE. Si se omite, se crea una sesión nueva en el backend (bootstrap). */
  sessionId?: string;
  /** Fábrica de `EventSource` inyectable (tests). */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests). */
  fetchFn?: SummaryFetchLike;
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
  const { tokens } = useTheme();
  const { colors, spacing, typography } = tokens;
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
      <MonitorScreen sessionId={effectiveSessionId} uPlotFactory={uPlotFactory} fetchFn={fetchFn} />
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
function MonitorScreen({ sessionId, uPlotFactory, fetchFn }: { sessionId: string; uPlotFactory?: UPlotFactory; fetchFn?: SummaryFetchLike }) {
  const { tokens } = useTheme();
  const { colors, radii, responsive, spacing, typography } = tokens;
  const { state, alarms: serverAlarms, alarmLimits } = useRoomState();
  const orientation = useOrientation();
  const isPortrait = orientation === 'portrait';
  const sendCommand = useSendCommand();
  const { therapy, sendTherapyCommand } = useTherapy(state, sendCommand);

  const onLogEvent = useCallback(
    (kind: string, payload?: unknown) => {
      void sendCommand({ type: 'logEvent', kind, payload }).catch(() => undefined);
    },
    [sendCommand],
  );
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
  const [showPrint, setShowPrint] = useState(false);
  // Fuente de verdad: el estado de la sala (sin optimista local); el backend
  // actualiza `frozen` al recibir `setFrozen`.
  const frozen = state?.frozen ?? false;
  const [showAlarmLimits, setShowAlarmLimits] = useState(false);
  const [showUserTest, setShowUserTest] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const [showRhythm, setShowRhythm] = useState(false);
  const [screenBlocked, setScreenBlocked] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(60);
  // Nuevos estados para los ítems del menú principal habilitados en lote actual
  const [showPatientMgmt, setShowPatientMgmt] = useState(false);
  const [showBrightness, setShowBrightness] = useState(false);
  const [showContrast, setShowContrast] = useState(false);
  const [showScreenSetup, setShowScreenSetup] = useState(false);
  const [screenSetup, setScreenSetup] = useState<{ grid: boolean; scaleMmPerMv: 5 | 10 | 20; sweepMmPerSec: 25 | 50 }>({
    grid: true,
    scaleMmPerMv: 10,
    sweepMmPerSec: 25,
  });
  const [showRescueSummary, setShowRescueSummary] = useState(false);
  // LOTE 2: 5 nuevos modales del menú principal REVISAR
  const [showTabularTrends, setShowTabularTrends] = useState(false);
  const [showGraphicalTrends, setShowGraphicalTrends] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [showFullDisclosure, setShowFullDisclosure] = useState(false);
  const [showArrhythmiaStats, setShowArrhythmiaStats] = useState(false);
  // LOTE 3: ECG 12 deriv. del menú principal REVISAR
  const [showEcg12Lead, setShowEcg12Lead] = useState(false);
  // Estado local para ventana de tendencias (default 15 min)
  const [windowMs, setWindowMs] = useState(15 * 60 * 1000);
  // Carga lazy: solo se pide el resumen cuando el panel se abre (fiel al equipo real).
  const rescueSummary = useRescueSummary(
    (showRescueSummary || showEvents || showFullDisclosure) ? sessionId : null,
    fetchFn,
  );

  // Vitals buffer para tendencias tabulares y gráficas
  const vitalsBuffer = useVitalsBuffer({
    state,
    sessionStartMs: 0, // Se inicializará adecuadamente en producción; 0 para simplicidad en simulador
    sessionId,
  });

  // Episodios de ritmo para eventos y estadísticas
  const { episodes: rhythmEpisodes } = useRhythmEpisodes({
    rhythm: state?.rhythm ?? null,
    sessionId,
  });
  const [alarmsPaused, setAlarmsPaused] = useState(false);
  const [brightnessValue, setBrightnessValue] = useState(100);
  const [brightnessAuto, setBrightnessAuto] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  // LOTE 3: fuente de ECG en vivo para la ventana 12 deriv.
  const waves = useWaves();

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
    setAlarmsPaused(false);
  }, [serverAlertKey]);
  const toggleFrozen = useCallback(() => {
    void sendCommand({ type: 'setFrozen', frozen: !frozen }).catch(() => undefined);
  }, [sendCommand, frozen]);

  const openPrintModal = useCallback(() => {
    setShowPrint(true);
  }, []);

  const handleRescueSummary = useCallback(() => {
    setShowRescueSummary(true);
  }, []);

  const handleMainMenuItem = useCallback((group: string, item: string) => {
    void group;
    setMainMenuOpen(false);
    if (item === 'Límites' || item === 'Ajust.') {
      setShowAlarmLimits(true);
      return;
    }
    if (item === 'Arritmia') {
      setShowRhythm(true);
      return;
    }
    if (item === 'Volumen') {
      setShowVolume(true);
      return;
    }
    if (item === 'Prueba usuario') {
      setShowUserTest(true);
      return;
    }
    if (item === 'Bloq. pant.') {
      setScreenBlocked(true);
      return;
    }
    if (item === 'Imprimir') {
      setShowPrint(true);
      return;
    }
    // ÍTEMS NUEVOS - habilitados en lote actual
    if (item === 'Gestión pacientes') {
      setShowPatientMgmt(true);
      return;
    }
    if (item === 'SI') {
      setAlarmsPaused((prev) => !prev);
      return;
    }
    if (item === 'Brillo') {
      setShowBrightness(true);
      return;
    }
    if (item === 'Contraste alto') {
      setShowContrast(true);
      return;
    }
    if (item === 'Ajuste de pantalla') {
      setShowScreenSetup(true);
      return;
    }
    // LOTE 2: nuevos ítems de menú que abren modales
    if (item === 'Tend. tabulares') {
      setShowTabularTrends(true);
      return;
    }
    if (item === 'Tend. gráficas') {
      setShowGraphicalTrends(true);
      return;
    }
    if (item === 'Eventos') {
      setShowEvents(true);
      return;
    }
    if (item === 'Desig. integra.') {
      setShowFullDisclosure(true);
      return;
    }
    if (item === 'Estadísticas arrit.') {
      setShowArrhythmiaStats(true);
      return;
    }
    if (item === 'ECG 12 deriv.') {
      setShowEcg12Lead(true);
      return;
    }
    if (item === 'Resumen de rescate') {
      handleRescueSummary();
      return;
    }
  }, [handleRescueSummary]);

  const handleAlarmLimitsConfirm = useCallback((limits: AlarmLimits) => {
    void sendCommand({ type: 'setAlarmLimits', limits }).catch(() => undefined);
    setShowAlarmLimits(false);
  }, [sendCommand]);

  const handleRhythmSelect = useCallback((nextRhythm: Rhythm) => {
    void sendCommand({ type: 'setRhythm', rhythm: nextRhythm }).catch(() => undefined);
    setShowRhythm(false);
  }, [sendCommand]);

  const handleVolumeChange = useCallback((next: number) => {
    setVolumeLevel(next);
    void sendCommand({ type: 'logEvent', kind: 'Volume', payload: { level: next } }).catch(() => undefined);
  }, [sendCommand]);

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

  const dialFocus: 'menu' | 'alarmLimits' | 'therapy' = mainMenuOpen
    ? 'menu'
    : showAlarmLimits
      ? 'alarmLimits'
      : 'therapy';

  const handleDialRotate = useCallback((delta: number) => {
    if (dialFocus === 'therapy') {
      const modes: UiTherapyMode[] = ['DEA', 'Manual', 'Marcap'];
      const currentIndex = modes.indexOf(uiMode);
      const nextIndex = (currentIndex + (delta > 0 ? 1 : -1) + modes.length) % modes.length;
      handleModeChange(modes[nextIndex]);
      void sendCommand({ type: 'logEvent', kind: 'DialRotate', payload: { focus: dialFocus, delta } }).catch(() => undefined);
      return;
    }
    // Navegación DOM real + telemetría (el logEvent no sustituye al efecto).
    if (dialFocus === 'menu') {
      focusMenuButtonByDial(delta);
    } else {
      stepFocusedAlarmInput(delta);
    }
    void sendCommand({ type: 'logEvent', kind: 'DialRotate', payload: { focus: dialFocus, delta } }).catch(() => undefined);
  }, [dialFocus, handleModeChange, sendCommand, uiMode]);

  const handleDialPress = useCallback(() => {
    // Telemetría siempre; el efecto DOM depende del foco. En terapia el press
    // es solo confirmación sin efecto clínico: jamás despacha una carga.
    void sendCommand({ type: 'logEvent', kind: 'DialPress', payload: { focus: dialFocus } }).catch(() => undefined);
    if (dialFocus === 'menu') {
      clickFocusedMenuButton();
    } else if (dialFocus === 'alarmLimits') {
      clickAlarmLimitsConfirm();
    }
  }, [dialFocus, sendCommand]);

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

  const effectiveAlert = alarmsPaused ? { message: 'Alarmas pausadas', critical: false } : alert;
  // Brillo: el slider es 0–100%; CSS filter:brightness() espera ratio (1 = normal), no porcentaje.
  // Mapeamos 0–100 -> 0.20–1.00 para evitar pantalla negra total; 100% = brillo normal (1.0).
  const brightnessRatio = (0.2 + (Math.max(0, Math.min(100, brightnessValue)) / 100) * 0.8).toFixed(2);
  const screenFilter = [
    brightnessAuto ? '' : `brightness(${brightnessRatio})`,
    // Contraste alto: ratio (no %) — realce legible sin saturar.
    highContrast ? 'contrast(1.35) saturate(0.8)' : '',
  ].filter(Boolean).join(' ') || undefined;

  return (
    <Chassis
      instructorHref={`/instructor?session=${encodeURIComponent(sessionId)}`}
      instructorSessionId={sessionId}
      accessory={accessory}
      alert={effectiveAlert}
      energyJoules={energyJoules}
      onSetEnergy={handleSetEnergy}
      chargeState={chargeState}
      onCharge={handleCharge}
      onShock={handleShock}
      onPaddleShock={handlePaddleShock}
      onDialRotate={handleDialRotate}
      onDialPress={handleDialPress}
      shockDisabled={accessory === 'Palas'}
      poweredOn={poweredOn}
      onPowerToggle={handlePowerToggle}
      overlay={
        mainMenuOpen ||
        rescueRecordOpen ||
        showPrint ||
        showAlarmLimits ||
        showUserTest ||
        showVolume ||
        showRhythm ||
        showRescueSummary ||
        screenBlocked ||
        showPatientMgmt ||
        showBrightness ||
        showContrast ||
        showScreenSetup ||
        showTabularTrends ||
        showGraphicalTrends ||
        showEvents ||
        showFullDisclosure ||
        showArrhythmiaStats ||
        showEcg12Lead ? (
          <>
            {mainMenuOpen && (
              <MainMenuPanel
                onClose={() => setMainMenuOpen(false)}
                onItemSelect={handleMainMenuItem}
              />
            )}
            {rescueRecordOpen && <RescueRecordModal
              sessionId={sessionId}
              onClose={() => setRescueRecordOpen(false)}
              onLogEvent={onLogEvent}
              onPrint={openPrintModal}
              vitals={{ fc: state?.hrPpm ?? null, spo2: state?.spo2Percent ?? null, fr: state?.respRpm ?? null }}
              fetchFn={fetchFn}
            />}
            {showPrint && <PrintModal onClose={() => setShowPrint(false)} />}
            {showAlarmLimits && (
              <AlarmLimitsModal
                initialLimits={alarmView.limits ?? state?.alarmLimits ?? undefined}
                onConfirm={handleAlarmLimitsConfirm}
                onClose={() => setShowAlarmLimits(false)}
              />
            )}
            {showUserTest && <UserTestModal onClose={() => setShowUserTest(false)} />}
            {showVolume && (
              <VolumeSlider
                value={volumeLevel}
                onChange={handleVolumeChange}
                onClose={() => setShowVolume(false)}
              />
            )}
            {showRhythm && (
              <RhythmPickerModal
                onSelect={handleRhythmSelect}
                onClose={() => setShowRhythm(false)}
              />
            )}
            {showPatientMgmt && (
              <PatientManagementModal
                currentProfile={(state?.patientProfile ?? 'Adult') as 'Adult' | 'Pediatric' | 'Neonate'}
                onClose={() => setShowPatientMgmt(false)}
                onSelect={() => {/* profile handled via sendCommand in modal */}}
              />
            )}
            {showBrightness && (
              <BrightnessModal
                currentValue={brightnessValue}
                currentAuto={brightnessAuto}
                onClose={() => setShowBrightness(false)}
                onChange={(opts) => {
                  if (opts.value !== undefined) setBrightnessValue(opts.value);
                  if (opts.auto !== undefined) setBrightnessAuto(opts.auto);
                }}
              />
            )}
            {showContrast && (
              <ContrastModal
                currentHighContrast={highContrast}
                onClose={() => setShowContrast(false)}
                onChange={(hc) => setHighContrast(hc)}
              />
            )}
            {showScreenSetup && (
              <ScreenSetupModal
                currentGrid={screenSetup.grid}
                currentScale={screenSetup.scaleMmPerMv}
                currentSweep={screenSetup.sweepMmPerSec}
                onClose={() => setShowScreenSetup(false)}
                onChange={setScreenSetup}
              />
            )}
            {showTabularTrends && (
              <TabularTrendsModal
                samples={vitalsBuffer.samples}
                windowMs={windowMs}
                onClose={() => setShowTabularTrends(false)}
                onWindowChange={setWindowMs}
              />
            )}
            {showGraphicalTrends && (
              <GraphicalTrendsModal
                samples={vitalsBuffer.samples}
                windowMs={windowMs}
                onClose={() => setShowGraphicalTrends(false)}
                onWindowChange={setWindowMs}
                uPlotFactory={uPlotFactory}
              />
            )}
            {showEvents && rescueSummary.summary && (
              <EventsModal
                summary={rescueSummary.summary}
                rhythmEpisodes={rhythmEpisodes}
                onClose={() => setShowEvents(false)}
              />
            )}
            {showFullDisclosure && rescueSummary.summary && (
              <FullDisclosureModal
                summary={rescueSummary.summary}
                rhythmEpisodes={rhythmEpisodes}
                onClose={() => setShowFullDisclosure(false)}
              />
            )}
            {showArrhythmiaStats && (
              <ArrhythmiaStatsModal
                episodes={rhythmEpisodes}
                onClose={() => setShowArrhythmiaStats(false)}
              />
            )}
            {showEcg12Lead && (
              <Ecg12LeadModal
                ecg={waves.ecg}
                sampleRateHz={waves.sampleRateHz}
                onClose={() => setShowEcg12Lead(false)}
                uPlotFactory={uPlotFactory}
              />
            )}
            {showRescueSummary && (
              <div
                role="dialog"
                aria-label="Resumen de rescate"
                data-testid="rescue-summary-overlay"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'rgba(0,0,0,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 1000,
                }}
              >
                <button
                  type="button"
                  data-testid="rescue-summary-close"
                  style={{
                    position: 'absolute',
                    top: spacing.xs,
                    right: spacing.xs,
                    padding: `${spacing.xs}px ${spacing.sm}px`,
                    borderRadius: tokens.radii.sm,
                    border: `1px solid ${colors.controlBorder}`,
                    backgroundColor: colors.buttonFace,
                    color: colors.buttonText,
                    cursor: 'pointer',
                  }}
                  onClick={() => setShowRescueSummary(false)}
                >
                  ✕
                </button>
                <RescueSummaryPanel
                  summary={rescueSummary.summary}
                  loading={rescueSummary.loading}
                  error={rescueSummary.error}
                />
              </div>
            )}
            {screenBlocked && (
              <div
                role="dialog"
                aria-label="Pantalla bloqueada"
                data-testid="screen-blocked-overlay"
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'rgba(0,0,0,0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 1000,
                }}
              >
                <div
                  style={{
                    backgroundColor: colors.screenBackground,
                    padding: spacing.lg,
                    borderRadius: radii.md,
                    color: colors.textPrimary,
                    fontFamily: typography.fontFamily,
                    textAlign: 'center',
                  }}
                >
                  <p style={{ marginTop: 0 }}>Pantalla bloqueada</p>
                  <button
                    type="button"
                    data-testid="screen-unlock"
                    onClick={() => setScreenBlocked(false)}
                  >
                    Desbloquear
                  </button>
                </div>
              </div>
            )}
          </>
        ) : undefined
      }
    >
      <div data-testid="touchscreen-content" style={{ display: 'flex', flexDirection: 'column', flex: '1 1 0', minHeight: 0, overflow: 'hidden', filter: screenFilter }}>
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
          frozen={frozen}
          shrinkable
          showGrid={screenSetup.grid}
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
          frozen={frozen}
          shrinkable
          showGrid={screenSetup.grid}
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
          frozen={frozen}
          shrinkable
          showGrid={screenSetup.grid}
        />
      </div>
      <TherapyArea
        energyJoules={energyJoules}
        orientation={orientation}
        onSilenceAlarm={silenceAlarm}
        onFreeze={toggleFrozen}
        frozen={frozen}
        onPrint={openPrintModal}
        onMainMenu={() => { setRescueRecordOpen(false); setMainMenuOpen(true); }}
        onRescueRecord={() => { setMainMenuOpen(false); setRescueRecordOpen(true); }}
        onRescueSummary={handleRescueSummary}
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
      </div>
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
  frozen?: boolean;
  shrinkable?: boolean;
  showGrid?: boolean;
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
      frozen={props.frozen}
      shrinkable={props.shrinkable}
      showGrid={props.showGrid}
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

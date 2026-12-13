import { useCallback, useState } from 'react';

import { Chassis } from '../components/Chassis/Chassis';
import { ConnectionIndicator } from '../components/ConnectionIndicator/ConnectionIndicator';
import { RoomProvider } from '../components/RoomProvider/RoomProvider';
import type { FetchLike } from '../components/RoomProvider/RoomProvider';
import type { StatusAlert } from '../components/StatusBar/StatusBar';
import { TherapyArea } from '../components/TherapyArea/TherapyArea';
import { WaveformCanvas } from '../components/WaveformCanvas/WaveformCanvas';
import { useRoomState, useSendCommand } from '../hooks/useRoom';
import type { EventSourceFactory } from '../hooks/useRoomStream';
import type { UPlotFactory } from '../hooks/useUplot';

export interface MonitorPageProps {
  /** Sala SSE. Por defecto `default` (bootstrap de sesión en fase posterior). */
  sessionId?: string;
  /** Fábrica de `EventSource` inyectable (tests). */
  eventSourceFactory?: EventSourceFactory;
  /** `fetch` inyectable (tests). */
  fetchFn?: FetchLike;
  /** Factoría uPlot inyectable (tests); por defecto el uPlot real. */
  uPlotFactory?: UPlotFactory;
}

/**
 * Ruta `/` — monitor del paciente.
 * Monta el chasis dentro de `RoomProvider` (rol `monitor`); al encender
 * muestra la barra de estado completa, la botonería física, las tres áreas
 * de trazado reservadas y el área inferior de terapia + acciones rápidas.
 */
export function MonitorPage({ sessionId = 'default', eventSourceFactory, fetchFn, uPlotFactory }: MonitorPageProps) {
  return (
    <RoomProvider
      sessionId={sessionId}
      role="monitor"
      eventSourceFactory={eventSourceFactory}
      fetchFn={fetchFn}
    >
      <MonitorScreen uPlotFactory={uPlotFactory} />
    </RoomProvider>
  );
}

/**
 * Raíz de composición dentro del `RoomProvider`: deriva energía/accesorio/
 * chargeState de la sala, aplica feedback optimista transitorio de energía
 * (el estado del servidor manda al llegar) y despacha comandos.
 */
function MonitorScreen({ uPlotFactory }: { uPlotFactory?: UPlotFactory }) {
  const { state } = useRoomState();
  const sendCommand = useSendCommand();

  const serverEnergy = state?.energy.joules;
  const [optimisticEnergy, setOptimisticEnergy] = useState<number | null>(null);
  const [prevServerEnergy, setPrevServerEnergy] = useState<number | undefined>(serverEnergy);

  // Cuando la sala confirma un valor, el feedback optimista se descarta.
  if (serverEnergy !== prevServerEnergy) {
    setPrevServerEnergy(serverEnergy);
    setOptimisticEnergy(null);
  }

  // Estado de encendido controlado aquí para propagar a Chassis y WaveformCanvas
  const [poweredOn, setPoweredOn] = useState(false);

  const energyJoules = optimisticEnergy ?? serverEnergy ?? 200;
  const accessory = state?.accessory ?? 'Elect';
  const chargeState = state?.chargeState ?? 'Idle';
  const rhythm = state?.rhythm ?? 'Sinusal';

  // Vitales desde el estado de la sala
  const hrPpm = state?.hrPpm ?? null;
  const spo2Percent = state?.spo2Percent ?? null;
  const respRpm = state?.respRpm ?? null;

  // Ganancia y fuente según accesorio (fiel al dispositivo)
  const gain = accessory === 'Elect' ? '1 mV' : 'x2';
  const signalSource = accessory;

  const [alert, setAlert] = useState<StatusAlert | null>(null);

  const handleSetEnergy = useCallback(
    (joules: number) => {
      setOptimisticEnergy(joules);
      void sendCommand({ type: 'setEnergy', joules }).catch(() => {
        setOptimisticEnergy(null);
      });
    },
    [sendCommand],
  );

  const handleCharge = useCallback(() => {
    void sendCommand({ type: 'charge' }).catch(() => undefined);
  }, [sendCommand]);

  const handleShock = useCallback(() => {
    void sendCommand({
      type: 'shock',
      source: accessory,
      frontButton: true,
      leftPaddle: false,
      rightPaddle: false,
    }).catch(() => undefined);
  }, [accessory, sendCommand]);

  const silenceAlarm = useCallback(() => {
    setAlert(null);
  }, []);

  const handlePowerToggle = useCallback(() => {
    setPoweredOn((on) => !on);
  }, []);

  return (
    <Chassis
      accessory={accessory}
      alert={alert}
      energyJoules={energyJoules}
      onSetEnergy={handleSetEnergy}
      chargeState={chargeState}
      onCharge={handleCharge}
      onShock={handleShock}
      poweredOn={poweredOn}
      onPowerToggle={handlePowerToggle}
    >
      <ConnectionIndicator />
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        uPlotFactory={uPlotFactory}
        vitalValue={hrPpm}
        gain={gain}
        signalSource={signalSource}
        poweredOn={poweredOn}
        rhythm={rhythm}
      />
      <WaveformCanvas
        channel="pleth"
        label="Plet"
        unit="%"
        uPlotFactory={uPlotFactory}
        vitalValue={spo2Percent}
        gain={gain}
        signalSource={signalSource}
        poweredOn={poweredOn}
        rhythm={rhythm}
      />
      <WaveformCanvas
        channel="resp"
        label="Resp"
        unit="rpm"
        uPlotFactory={uPlotFactory}
        vitalValue={respRpm}
        gain={gain}
        signalSource={signalSource}
        poweredOn={poweredOn}
        rhythm={rhythm}
      />
      <TherapyArea energyJoules={energyJoules} onSilenceAlarm={silenceAlarm} />
    </Chassis>
  );
}

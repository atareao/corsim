import { useMemo, useRef, useSyncExternalStore } from 'react';

import type { Rhythm } from '../../generated/Rhythm';
import { useOptionalWaveStore } from '../../hooks/useRoom';
import type { WaveBuffer, WaveStore } from '../../hooks/useRoomStream';
import type { UPlotFactory } from '../../hooks/useUplot';
import { useUplot } from '../../hooks/useUplot';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { VitalNumber } from '../VitalNumber/VitalNumber';
import {
  CHANNEL_LABELS,
  CHANNEL_COLORS,
  CHANNEL_TO_VITAL,
} from './waveformChannels';
import { buildWaveformAlignedData } from './waveformUtils';

export type WaveformChannel = 'ecg' | 'pleth' | 'resp';

/** Ventana visible fija del trazado (~6 s; el spec admite 6–8 s). */
export const WAVEFORM_WINDOW_SECONDS = 6;

export interface WaveformCanvasProps {
  channel: WaveformChannel;
  /** Etiqueta corta del trazado en el equipo (`ECG`, `Plet`/`SpO2`, `Resp`). */
  label?: string;
  /** Unidad del numérico asociado (`ppm`, `%`, `rpm`). */
  unit?: string;
  /** Valor mostrado cuando aún no hay numérico clínico (bloque 6 lo sustituye). */
  placeholder?: string;
  /** Buffer de ondas inyectado (tests). Si se omite, se lee del store de la sala. */
  waves?: WaveBuffer;
  /** Ritmo actual: `Asistolia` fuerza línea base plana en ECG/Plet. */
  rhythm?: Rhythm;
  /** Al apagar (`false`) el trazado deja de alimentarse y se limpia. Por defecto `true`. */
  poweredOn?: boolean;
  /** Factoría uPlot inyectable (tests); por defecto el uPlot real. */
  uPlotFactory?: UPlotFactory;
  width?: number;
  height?: number;
  /** Valor numérico vital (HR/SpO2/Resp) desde el estado de la sala. */
  vitalValue?: number | null;
  /** Ganancia mostrada (p. ej. '1 mV', 'x2'). */
  gain?: string;
  /** Fuente de señal (p. ej. 'Elect', 'Parche', 'Palas'). */
  signalSource?: string;
}

const EMPTY_WAVES: WaveBuffer = { ecg: [], pleth: [], resp: [], startTick: 0, sampleRateHz: 100 };

const EMPTY_WAVE_STORE: WaveStore = {
  getSnapshot: () => EMPTY_WAVES,
  subscribe: () => () => undefined,
};

/**
 * Trazado real de un canal: dibuja con uPlot (canvas, nunca SVG) las muestras
 * del buffer de la sala (`useWaves()` vía store opcional) en una ventana fija.
 * El `<canvas>` de reserva conserva la región etiquetada cuando uPlot no
 * puede inicializarse (p. ej. jsdom sin Canvas 2d) y se oculta al montar el
 * canvas propio de uPlot.
 *
 * Incluye el numérico vital (HR/SpO2/Resp) con estado de alarma según límites
 * clínicos, ganancia y fuente de señal fieles al dispositivo.
 */
export function WaveformCanvas({
  channel,
  label,
  waves,
  rhythm,
  poweredOn = true,
  uPlotFactory,
  width = 800,
  height = 120,
  vitalValue,
  gain,
  signalSource,
}: WaveformCanvasProps) {
  const color = CHANNEL_COLORS[channel];
  const resolvedLabel = label ?? CHANNEL_LABELS[channel];
  const vitalChannel = CHANNEL_TO_VITAL[channel];

  const store = useOptionalWaveStore() ?? EMPTY_WAVE_STORE;
  const storeWaves = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const buffer = waves ?? storeWaves;

  const data = useMemo(
    () => buildWaveformAlignedData(buffer, channel, { poweredOn, rhythm }),
    [buffer, channel, poweredOn, rhythm],
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const plot = useUplot(containerRef, data, {
    color,
    width,
    height,
    label: resolvedLabel,
    uPlotFactory,
  });

  return (
    <section
      data-testid={`waveform-row-${channel}`}
      style={{ padding: `${spacing.sm}px ${spacing.md}px` }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          color,
          fontFamily: typography.fontFamily,
        }}
      >
        <VitalNumber
          channel={vitalChannel}
          value={vitalValue}
          gain={gain}
          signalSource={signalSource}
        />
      </div>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height,
          backgroundColor: colors.screenBackground,
          borderRadius: radii.sm,
          overflow: 'hidden',
        }}
      >
        <canvas
          data-testid={`waveform-${channel}`}
          aria-label={resolvedLabel}
          width={width}
          height={height}
          style={{
            display: plot ? 'none' : 'block',
            width: '100%',
            height,
            backgroundColor: colors.screenBackground,
            borderRadius: radii.sm,
          }}
        />
      </div>
    </section>
  );
}
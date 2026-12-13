import type { Rhythm } from '../../generated/Rhythm';
import type { WaveBuffer } from '../../hooks/useRoomStream';
import type { UPlotAlignedData } from '../../hooks/useUplot';
import { WAVEFORM_WINDOW_SECONDS } from './WaveformCanvas';

/**
 * Deriva los datos alineados `[x seg, y[]]` de un canal desde el buffer:
 * ventana deslizante fija de `WAVEFORM_WINDOW_SECONDS`, línea plana en
 * Asistolia (ECG/Plet) y limpieza (`[[0],[0]]`) al apagar.
 */
export function buildWaveformAlignedData(
  buffer: WaveBuffer,
  channel: 'ecg' | 'pleth' | 'resp',
  options: { poweredOn?: boolean; rhythm?: Rhythm } = {},
): UPlotAlignedData {
  if (options.poweredOn === false) {
    return [[0], [0]];
  }
  const sampleRateHz = buffer.sampleRateHz > 0 ? buffer.sampleRateHz : 100;
  const windowSamples = Math.max(1, Math.round(sampleRateHz * WAVEFORM_WINDOW_SECONDS));
  const samples = (buffer[channel] ?? []).slice(-windowSamples);
  const flat = options.rhythm === 'Asistolia' && (channel === 'ecg' || channel === 'pleth');
  const y = flat ? samples.map(() => 0) : samples;
  if (y.length === 0) {
    return [[0], [0]];
  }
  return [y.map((_, index) => index / sampleRateHz), y];
}
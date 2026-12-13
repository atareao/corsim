import type { WaveformChannel } from './WaveformCanvas';
import { colors } from '../../theme/tokens';

/** Etiquetas por canal según terminología del equipo. */
export const CHANNEL_LABELS: Record<WaveformChannel, string> = {
  ecg: 'ECG',
  pleth: 'Plet',
  resp: 'Resp',
};

/** Unidades por canal. */
export const CHANNEL_UNITS: Record<WaveformChannel, string> = {
  ecg: 'ppm',
  pleth: '%',
  resp: 'rpm',
};

/** Colores por canal (tokens). */
export const CHANNEL_COLORS: Record<WaveformChannel, string> = {
  ecg: colors.ecg,
  pleth: colors.spo2,
  resp: colors.resp,
};

/** Mapeo de canal de onda a canal vital. */
export const CHANNEL_TO_VITAL: Record<WaveformChannel, 'hr' | 'spo2' | 'resp'> = {
  ecg: 'hr',
  pleth: 'spo2',
  resp: 'resp',
};
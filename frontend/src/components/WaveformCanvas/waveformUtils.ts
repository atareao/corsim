import { colors, layout } from '../../theme/tokens';

export type WaveformChannel = 'ecg' | 'pleth' | 'resp';

/** Contexto 2D mínimo necesario para el overlay (mockeable en tests). */
export interface OverlayContextLike {
  strokeStyle: string;
  lineWidth: number;
  beginPath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  stroke: () => void;
}

/** Objetivo mínimo del hook `draw` de uPlot (instancia real o mock). */
export interface OverlayTargetLike {
  ctx: OverlayContextLike;
  bbox: { left: number; top: number; width: number; height: number };
}

export interface PlotHandleLike {
  destroy: () => void;
  /** Actualiza datos sin recrear el plot (preferido en streaming). */
  setData?: (data: [number[], number[]]) => void;
}

/** Fábrica de gráfico inyectable (tests); por defecto crea un `uPlot` real. */
export type PlotFactory = (
  el: HTMLDivElement,
  opts: { data: [number[], number[]]; drawHook: (u: OverlayTargetLike) => void; stroke: string },
) => PlotHandleLike;

export function countRWaveMarks(marks: boolean[] | undefined): number {
  return marks ? marks.filter(Boolean).length : 0;
}

export function countPacingSpikes(spikes: number[] | undefined): number {
  return spikes ? spikes.filter((v) => v !== 0).length : 0;
}

/**
 * Dibuja picos verticales sobre el trazado: marcas R (verde ECG) cuando Sync,
 * spikes de pacing (amarillo alarma) cuando el pacer está activo.
 * Función pura sobre un contexto 2D-like: testeable sin uPlot real.
 */
export function drawOverlayMarkers(
  target: OverlayTargetLike,
  opts: {
    sampleCount: number;
    rWaveMarks?: boolean[];
    pacingSpikes?: number[];
    showRWaveMarks: boolean;
    showPacingSpikes: boolean;
  },
): void {
  const { ctx, bbox } = target;
  const n = opts.sampleCount;
  if (n <= 0) return;
  const xFor = (i: number) => bbox.left + (n <= 1 ? 0 : (i / (n - 1)) * bbox.width);
  const yBottom = bbox.top + bbox.height;

  if (opts.showRWaveMarks && opts.rWaveMarks) {
    ctx.strokeStyle = colors.ecg;
    ctx.lineWidth = layout.overlayRWaveLineWidth;
    opts.rWaveMarks.forEach((marked, i) => {
      if (!marked) return;
      ctx.beginPath();
      ctx.moveTo(xFor(i), bbox.top);
      ctx.lineTo(xFor(i), yBottom);
      ctx.stroke();
    });
  }

  if (opts.showPacingSpikes && opts.pacingSpikes) {
    ctx.strokeStyle = colors.alarmYellow;
    ctx.lineWidth = layout.overlayPacingLineWidth;
    opts.pacingSpikes.forEach((value, i) => {
      if (value === 0) return;
      ctx.beginPath();
      ctx.moveTo(xFor(i), bbox.top);
      ctx.lineTo(xFor(i), yBottom);
      ctx.stroke();
    });
  }
}

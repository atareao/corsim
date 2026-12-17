import type uPlot from 'uplot';

import type { Rhythm } from '../../generated/Rhythm';
import type { WaveBuffer } from '../../hooks/useRoomStream';
import type { UPlotAlignedData } from '../../hooks/useUplot';
import { colors, layout } from '../../theme/tokens';
import { WAVEFORM_WINDOW_SECONDS } from './WaveformCanvas';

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

export interface PlotSize {
  width: number;
  height: number;
}

export interface PlotHandleLike {
  destroy: () => void;
  /** Actualiza datos sin recrear el plot (preferido en streaming). */
  setData?: (data: [number[], number[]]) => void;
  /** Redimensiona el gráfico sin recrearlo (rotación/redimensión). */
  setSize?: (size: PlotSize) => void;
}

/** Redondea un tamaño y descarta vacíos (0×0) devolviendo `null`. */
export function resolveSize(size: { width: number; height: number } | undefined | null): PlotSize | null {
  if (!size) return null;
  const width = Math.round(size.width);
  const height = Math.round(size.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return { width, height };
}

export interface ResizeObserverLike {
  observe: (target: Element) => void;
  disconnect: () => void;
}

export type ResizeObserverCallback = (size: PlotSize) => void;

export type ResizeObserverFactory = (callback: ResizeObserverCallback) => ResizeObserverLike | null;

interface NativeResizeObserverEntry {
  contentRect: { width: number; height: number };
}

type NativeResizeObserverCtor = new (
  callback: (entries: NativeResizeObserverEntry[]) => void,
) => ResizeObserverLike;

/**
 * Crea un `ResizeObserver` nativo si está disponible; `null` en su defecto
 * (jsdom sin mock), sin lanzar. La primera entrada válida con tamaño > 0
 * se pasa normalizada a `callback`.
 */
export function createNativeResizeObserver(callback: ResizeObserverCallback): ResizeObserverLike | null {
  const ctor = (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
  if (typeof ctor !== 'function') return null;
  try {
    const Ctor = ctor as NativeResizeObserverCtor;
    return new Ctor((entries) => {
      const size = resolveSize(entries[0]?.contentRect);
      if (size) callback(size);
    });
  } catch {
    return null;
  }
}

/** Fábrica de gráfico inyectable (tests); por defecto crea un `uPlot` real. */
export type PlotFactory = (
  el: HTMLDivElement,
  opts: { data: [number[], number[]]; drawHook: (u: OverlayTargetLike) => void; stroke: string; height?: number; showGrid?: boolean },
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

/** Opciones uPlot del equipo: solo la traza (sin ejes, leyenda, cursor; rejilla opcional). */
export function buildUPlotOptions(
  width: number,
  height: number,
  stroke: string,
  drawHook: (u: OverlayTargetLike) => void,
  showGrid = false,
): uPlot.Options {
  const gridStroke = 'rgba(255,255,255,0.08)';
  return {
    width,
    height,
    padding: [0, 0, 0, 0],
    // uPlot 1.6.x: `axes: []` cae a los ejes por defecto (x+y); hay que pasar
    // ambos ejes explícitos con `show: false` para que no se dibujen ni reserven hueco.
    axes: showGrid
      ? [
          { show: true, stroke: 'transparent', grid: { show: true, stroke: gridStroke }, ticks: { show: false }, size: 0, gap: 0, values: () => [] as string[] },
          { show: true, stroke: 'transparent', grid: { show: true, stroke: gridStroke }, ticks: { show: false }, size: 0, gap: 0, values: () => [] as string[] },
        ]
      : [{ show: false }, { show: false }],
    legend: { show: false },
    cursor: { show: false },
    scales: { x: { time: false }, y: { auto: true } },
    hooks: {
      draw: [
        (u) => {
          drawHook(u as unknown as OverlayTargetLike);
        },
      ],
    },
    series: [{}, { stroke, width: layout.waveformLineWidth }],
  };
}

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

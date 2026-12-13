import { describe, expect, it, vi } from 'vitest';

import { buildUPlotOptions, createNativeResizeObserver, drawOverlayMarkers, resolveSize } from './waveformUtils';

describe('drawOverlayMarkers (bloque 6.2/7.2)', () => {
  it('dibuja marcas R y spikes (smoke)', () => {
    const ctx = {
      strokeStyle: '',
      lineWidth: 0,
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    };
    drawOverlayMarkers(
      { ctx, bbox: { left: 0, top: 0, width: 100, height: 50 } },
      { sampleCount: 5, rWaveMarks: [false, true, false, true, false], showRWaveMarks: true, showPacingSpikes: false },
    );
    expect(ctx.stroke).toHaveBeenCalledTimes(2);
  });
});

describe('buildUPlotOptions', () => {
  it('desactiva ejes, leyenda y cursor (sin UI temporal ni leyenda)', () => {
    const opts = buildUPlotOptions(800, 120, '#fff', () => undefined);
    // Exactamente dos ejes (x, y) desactivados; `axes: []` NO vale en uPlot 1.6.x
    // (cae a los ejes por defecto x+y).
    expect(opts.axes).toHaveLength(2);
    expect(opts.axes?.map((axis) => axis.show)).toEqual([false, false]);
    expect(opts.legend).toEqual({ show: false });
    expect(opts.cursor).toEqual({ show: false });
    expect(opts.scales).toEqual({ x: { time: false }, y: { auto: true } });
    expect(opts.series).toHaveLength(2);
  });
});

describe('resolveSize / ResizeObserver (issue #17)', () => {
  it('usa contentRect y redondea; ignora tamaños vacíos', () => {
    expect(resolveSize({ width: 321.6, height: 110.2 })).toEqual({ width: 322, height: 110 });
    expect(resolveSize({ width: 0, height: 0 })).toBeNull();
    expect(resolveSize(undefined)).toBeNull();
  });

  it('createNativeResizeObserver devuelve null sin ResizeObserver global', () => {
    const prev = (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    // @ts-expect-error probe
    delete globalThis.ResizeObserver;
    expect(createNativeResizeObserver(() => undefined)).toBeNull();
    if (prev) (globalThis as { ResizeObserver?: unknown }).ResizeObserver = prev;
  });
});

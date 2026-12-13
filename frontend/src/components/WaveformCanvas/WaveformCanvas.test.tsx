import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { colors } from '../../theme/tokens';
import type { OverlayTargetLike, PlotFactory } from './waveformUtils';

import { WaveformCanvas } from './WaveformCanvas';

describe('WaveformCanvas', () => {
  afterEach(() => cleanup());

  it('renderiza un canvas etiquetado con numérico placeholder', () => {
    render(<WaveformCanvas channel="ecg" label="ECG" unit="ppm" placeholder="--" />);

    const canvas = screen.getByTestId('waveform-ecg');
    expect(canvas.tagName).toBe('CANVAS');
    expect(canvas).toHaveAttribute('aria-label', 'ECG');
    expect(screen.getByText('ECG')).toBeInTheDocument();
    expect(screen.getByText('--')).toBeInTheDocument();
    expect(screen.getByText('ppm')).toBeInTheDocument();
  });

  it('no usa SVG para el trazado', () => {
    const { container } = render(
      <WaveformCanvas channel="resp" label="Resp" unit="rpm" placeholder="--" />,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('canvas')).not.toBeNull();
  });
  it('muestra los numéricos placeholder de SpO2 (Plet %) y Resp (rpm)', () => {
    const { rerender } = render(
      <WaveformCanvas channel="pleth" label="Plet" unit="%" placeholder="--" />,
    );

    const spo2Row = screen.getByTestId('waveform-row-pleth');
    expect(within(spo2Row).getByText('Plet')).toBeInTheDocument();
    expect(within(spo2Row).getByText('--')).toBeInTheDocument();
    expect(within(spo2Row).getByText('%')).toBeInTheDocument();
    expect(screen.getByTestId('waveform-pleth')).toHaveAttribute('aria-label', 'Plet');

    rerender(<WaveformCanvas channel="resp" label="Resp" unit="rpm" placeholder="--" />);

    const respRow = screen.getByTestId('waveform-row-resp');
    expect(within(respRow).getByText('Resp')).toBeInTheDocument();
    expect(within(respRow).getByText('--')).toBeInTheDocument();
    expect(within(respRow).getByText('rpm')).toBeInTheDocument();
    expect(screen.getByTestId('waveform-resp')).toHaveAttribute('aria-label', 'Resp');
  });

});

describe('WaveformCanvas overlay R-wave/pacing (bloque 6.2/7.2)', () => {
  afterEach(() => cleanup());

  function makeTarget() {
    const ctx = {
      strokeStyle: '',
      lineWidth: 0,
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
    };
    const target: OverlayTargetLike = {
      ctx,
      bbox: { left: 0, top: 10, width: 100, height: 50 },
    };
    return { ctx, target };
  }

  function makeFactory() {
    let captured: { drawHook: (u: OverlayTargetLike) => void } | null = null;
    const destroy = vi.fn();
    const setData = vi.fn();
    const createPlot: PlotFactory = (_el, opts) => {
      captured = opts;
      return { destroy, setData };
    };
    return {
      createPlot,
      destroy,
      setData,
      hook: () => {
        if (!captured) throw new Error('factory no capturada');
        return captured.drawHook;
      },
    };
  }

  it('dibuja marcas R verticales cuando Sync activo', () => {
    const { createPlot, hook } = makeFactory();
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        samples={[0, 1, 0, 1, 0]}
        rWaveMarks={[false, true, false, false, true]}
        syncEnabled
        createPlot={createPlot}
      />,
    );
    expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-rwave-count', '2');

    const { ctx, target } = makeTarget();
    hook()(target);
    expect(ctx.stroke).toHaveBeenCalledTimes(2);
    expect(ctx.strokeStyle).toBe(colors.ecg);
    expect(ctx.moveTo).toHaveBeenCalledWith(25, 10);
    expect(ctx.lineTo).toHaveBeenCalledWith(25, 60);
  });

  it('sin Sync no dibuja marcas R aunque lleguen marks', () => {
    const { createPlot, hook } = makeFactory();
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        samples={[0, 1, 0]}
        rWaveMarks={[false, true, false]}
        createPlot={createPlot}
      />,
    );
    expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-rwave-count', '0');
    const { ctx, target } = makeTarget();
    hook()(target);
    expect(ctx.stroke).not.toHaveBeenCalled();
  });

  it('dibuja pacing spikes cuando el pacer está activo', () => {
    const { createPlot, hook } = makeFactory();
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        samples={[0, 1, 0, 1, 0]}
        pacingSpikes={[0, 5, 0, 3, 0]}
        pacerActive
        createPlot={createPlot}
      />,
    );
    expect(screen.getByTestId('waveform-row-ecg')).toHaveAttribute('data-pacing-count', '2');

    const { ctx, target } = makeTarget();
    hook()(target);
    expect(ctx.stroke).toHaveBeenCalledTimes(2);
    expect(ctx.strokeStyle).toBe(colors.alarmYellow);
  });

  it('destruye el gráfico al desmontar', () => {
    const { createPlot, destroy } = makeFactory();
    const { unmount } = render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" samples={[0, 1]} createPlot={createPlot} />,
    );
    unmount();
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('actualiza con setData sin recrear el plot por chunk', () => {
    const createSpy = vi.fn<PlotFactory>();
    const setData = vi.fn();
    const destroy = vi.fn();
    const createPlot: PlotFactory = (el, opts) => {
      createSpy(el, opts);
      return { destroy, setData };
    };
    const { rerender } = render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" samples={[0, 1, 0]} createPlot={createPlot} />,
    );
    expect(createSpy).toHaveBeenCalledTimes(1);

    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" samples={[0, 1, 0, 1]} createPlot={createPlot} />,
    );
    // sin recrear: fábrica 1 vez, setData 1 vez con los nuevos datos
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(setData).toHaveBeenCalledTimes(1);
    const data = setData.mock.calls[0][0] as [number[], number[]];
    expect(data[1]).toEqual([0, 1, 0, 1]);

    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" samples={[0, 1, 0, 1, 0]} createPlot={createPlot} />,
    );
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(setData).toHaveBeenCalledTimes(2);
  });
});

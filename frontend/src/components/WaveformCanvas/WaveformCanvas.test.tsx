import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RoomProvider } from '../RoomProvider/RoomProvider';
import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../../test/fakeEventSource';
import { lastSetData, makeMockUPlotFactory } from '../../test/mockUPlot';
import { colors, layout } from '../../theme/tokens';
import { WAVEFORM_WINDOW_SECONDS, WaveformCanvas } from './WaveformCanvas';
import type { OverlayTargetLike, PlotFactory, ResizeObserverFactory } from './waveformUtils';

describe('WaveformCanvas', () => {
  afterEach(() => cleanup());

  it('renderiza un canvas etiquetado con numérico placeholder (HR/ppm)', () => {
    const { factory } = makeMockUPlotFactory();
    render(<WaveformCanvas channel="ecg" label="ECG" unit="ppm" placeholder="--" uPlotFactory={factory} />);

    const canvas = screen.getByTestId('waveform-ecg');
    expect(canvas.tagName).toBe('CANVAS');
    expect(canvas).toHaveAttribute('aria-label', 'ECG');
    // Label comes from the built-in numeric overlay: "HR" for ECG channel
    expect(screen.getByText('HR')).toBeInTheDocument();
    expect(screen.getByText('--')).toBeInTheDocument();
    expect(screen.getByText('ppm')).toBeInTheDocument();
  });

  it('no usa SVG para el trazado', () => {
    const { factory } = makeMockUPlotFactory();
    const { container } = render(
      <WaveformCanvas channel="resp" label="Resp" unit="rpm" placeholder="--" uPlotFactory={factory} />,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('canvas')).not.toBeNull();
  });
  it('muestra los numéricos placeholder de SpO2 (%) y Resp (rpm)', () => {
    const { factory } = makeMockUPlotFactory();
    const { rerender } = render(
      <WaveformCanvas channel="pleth" label="Plet" unit="%" placeholder="--" uPlotFactory={factory} />,
    );

    const spo2Row = screen.getByTestId('waveform-row-pleth');
    // Etiqueta de canal fiel al equipo (Plet).
    expect(within(spo2Row).getByText('Plet')).toBeInTheDocument();
    expect(within(spo2Row).getByText('--')).toBeInTheDocument();
    expect(within(spo2Row).getByText('%')).toBeInTheDocument();
    expect(screen.getByTestId('waveform-pleth')).toHaveAttribute('aria-label', 'Plet');

    rerender(<WaveformCanvas channel="resp" label="Resp Autom II" unit="rpm" placeholder="--" uPlotFactory={factory} />);

    const respRow = screen.getByTestId('waveform-row-resp');
    expect(within(respRow).getByText('Resp Autom II')).toBeInTheDocument();
    expect(within(respRow).getByText('--')).toBeInTheDocument();
    expect(within(respRow).getByText('rpm')).toBeInTheDocument();
    expect(screen.getByTestId('waveform-resp')).toHaveAttribute('aria-label', 'Resp Autom II');
  });

  it('dibuja ECG (verde) desde el buffer con uPlot inyectado y sin SVG', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const waves = {
      ecg: [0.1, 0.2, 0.3],
      pleth: [0.4, 0.5, 0.6],
      resp: [0.7, 0.8, 0.9],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };
    const { container } = render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={waves} uPlotFactory={factory} />,
    );

    expect(factory).toHaveBeenCalledTimes(1);
    const [options, data] = factory.mock.calls[0];
    expect(options.series[1].stroke).toBe(colors.ecg);
    expect(data[1]).toEqual([0.1, 0.2, 0.3]);
    expect(data[0]).toEqual([0, 0.01, 0.02]);
    expect(instances).toHaveLength(1);
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByTestId('waveform-ecg').tagName).toBe('CANVAS');
  });

  it('dibuja Plet (cian) y Resp (amarillo) con su color de canal', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const waves = {
      ecg: [0, 0],
      pleth: [0.4, 0.5],
      resp: [-0.2, 0.2],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };
    render(
      <WaveformCanvas channel="pleth" label="Plet" unit="%" waves={waves} uPlotFactory={factory} />,
    );
    expect(factory.mock.calls[0][0].series[1].stroke).toBe(colors.spo2);
    expect(factory.mock.calls[0][1][1]).toEqual([0.4, 0.5]);

    // Render a new component with resp channel (new instance created)
    render(
      <WaveformCanvas channel="resp" label="Resp" unit="rpm" waves={waves} uPlotFactory={factory} />,
    );
    const lastOptions = factory.mock.calls.at(-1)?.[0];
    expect(lastOptions?.series[1].stroke).toBe(colors.resp);
    // New instance receives initial data via constructor, not setData
    expect(factory.mock.calls.at(-1)?.[1][1]).toEqual([-0.2, 0.2]);
    expect(instances).toHaveLength(2);
  });

  it('ventana deslizante fija: no muestra más de ~6 s de muestras', () => {
    const { factory } = makeMockUPlotFactory();
    const ecg = Array.from({ length: 1200 }, (_, i) => i);
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={{ ecg, pleth: ecg, resp: ecg, startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] }}
        uPlotFactory={factory}
      />,
    );

    const data = factory.mock.calls[0][1];
    const expected = Math.round(100 * WAVEFORM_WINDOW_SECONDS);
    expect(WAVEFORM_WINDOW_SECONDS).toBeGreaterThanOrEqual(6);
    expect(WAVEFORM_WINDOW_SECONDS).toBeLessThanOrEqual(8);
    expect(data[1]).toHaveLength(expected);
    expect(data[1][0]).toBe(1200 - expected);
  });

  it('Asistolia → línea base plana en ECG y Plet', () => {
    const { factory } = makeMockUPlotFactory();
    const waves = {
      ecg: [1, -2, 3],
      pleth: [0.9, 0.8],
      resp: [0.1, 0.2],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        rhythm="Asistolia"
        waves={waves}
        uPlotFactory={factory}
      />,
    );
    expect(factory.mock.calls[0][1][1]).toEqual([0, 0, 0]);

    render(
      <WaveformCanvas
        channel="pleth"
        label="Plet"
        unit="%"
        rhythm="Asistolia"
        waves={waves}
        uPlotFactory={factory}
      />,
    );
    expect(factory.mock.calls.at(-1)?.[1][1]).toEqual([0, 0]);
  });

  it('al apagar (poweredOn=false) deja de alimentar y limpia el trazado', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const waves = { ecg: [1, 2], pleth: [3, 4], resp: [5, 6], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };
    const { rerender } = render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={waves} uPlotFactory={factory} />,
    );
    expect(factory.mock.calls[0][1][1]).toEqual([1, 2]);

    rerender(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={waves}
        poweredOn={false}
        uPlotFactory={factory}
      />,
    );

    expect(lastSetData(instances[0])).toEqual([[0], [0]]);
  });

  it('sin prop waves consume el buffer de la sala vía useWaves()', async () => {
    const { factory, instances } = makeMockUPlotFactory();
    const { container } = render(
      <RoomProvider sessionId="s1" role="monitor" eventSourceFactory={fakeEventSourceFactory}>
        <WaveformCanvas channel="pleth" label="Plet" unit="%" uPlotFactory={factory} />
      </RoomProvider>,
    );

    act(() => {
      lastFakeEventSource().emit('wave', {
        type: 'waveChunk',
        ecg: [0.1, 0.2],
        pleth: [0.3, 0.4],
        resp: [0.5, 0.6],
        startTick: 0,
        sampleRateHz: 100,
      });
    });

    expect(instances).toHaveLength(1);
    expect(lastSetData(instances[0])?.[1]).toEqual([0.3, 0.4]);
    expect(container.querySelector('svg')).toBeNull();
    resetFakeEventSources();
  });
});

describe('WaveformCanvas P2 — columna izquierda, límites y etiquetas del equipo', () => {
  afterEach(() => cleanup());

  it('(a) renderiza HR/ppm, Plet/% y Resp Autom II/rpm junto a sus numéricos', () => {
    const { factory } = makeMockUPlotFactory();
    render(
      <>
        <WaveformCanvas channel="ecg" label="ECG" unit="ppm" limits="120/50" vitalValue={72} gain="1 mV" signalSource="Elect" uPlotFactory={factory} />
        <WaveformCanvas channel="pleth" label="Plet" unit="%" limits="100/90" vitalValue={98} gain="x2" signalSource="Parche" uPlotFactory={factory} />
        <WaveformCanvas channel="resp" label="Resp Autom II" unit="rpm" limits="30/8" vitalValue={16} gain="x2" signalSource="Elect" uPlotFactory={factory} />
      </>,
    );

    const ecgRow = screen.getByTestId('waveform-row-ecg');
    expect(within(ecgRow).getByText('HR')).toBeInTheDocument();
    expect(within(ecgRow).getByTestId('vital-hr-value')).toHaveTextContent('72');
    expect(within(ecgRow).getByText('ppm')).toBeInTheDocument();

    const plethRow = screen.getByTestId('waveform-row-pleth');
    expect(within(plethRow).getByText('Plet')).toBeInTheDocument();
    expect(within(plethRow).getByTestId('vital-spo2-value')).toHaveTextContent('98');
    expect(within(plethRow).getByText('%')).toBeInTheDocument();

    const respRow = screen.getByTestId('waveform-row-resp');
    expect(within(respRow).getByText('Resp Autom II')).toBeInTheDocument();
    expect(within(respRow).getByTestId('vital-resp-value')).toHaveTextContent('16');
    expect(within(respRow).getByText('rpm')).toBeInTheDocument();
  });

  it('(b) existe un indicador de límites de alarma por canal en el borde derecho', () => {
    const { factory } = makeMockUPlotFactory();
    render(
      <>
        <WaveformCanvas channel="ecg" label="ECG" unit="ppm" limits="120/50" vitalValue={72} uPlotFactory={factory} />
        <WaveformCanvas channel="pleth" label="Plet" unit="%" limits="100/90" vitalValue={98} uPlotFactory={factory} />
        <WaveformCanvas channel="resp" label="Resp Autom II" unit="rpm" limits="30/8" vitalValue={16} uPlotFactory={factory} />
      </>,
    );

    for (const [channel, high, low] of [
      ['ecg', '120', '50'],
      ['pleth', '100', '90'],
      ['resp', '30', '8'],
    ] as const) {
      expect(screen.getByTestId(`alarm-limits-${channel}`)).toBeInTheDocument();
      expect(screen.getByTestId(`alarm-limit-high-${channel}`)).toHaveTextContent(high);
      expect(screen.getByTestId(`alarm-limit-low-${channel}`)).toHaveTextContent(low);
    }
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

describe('WaveformCanvas responsive ResizeObserver (issue #17)', () => {
  afterEach(() => cleanup());

  it('al redimensionar el host llama setSize sin recrear el plot y sincroniza overlay', () => {
    // Mock ResizeObserver global capturando callback/instancias
    type Entry = { contentRect: { width: number; height: number } };
    const holder: { cb: ((entries: Entry[]) => void) | null } = { cb: null };
    const observed: unknown[] = [];
    class MockRO {
      constructor(cb: (entries: Entry[]) => void) { holder.cb = cb; }
      observe(el: unknown) { observed.push(el); }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', MockRO);

    const createSpy = vi.fn<PlotFactory>();
    const setData = vi.fn();
    const setSize = vi.fn();
    const destroy = vi.fn();
    const createPlot: PlotFactory = (el, opts) => {
      createSpy(el, opts);
      return { destroy, setData, setSize };
    };

    render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" samples={[0, 1, 0]} createPlot={createPlot} />,
    );
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(holder.cb).not.toBeNull();
    expect(observed.length).toBeGreaterThan(0);

    // disparar observer (rotación)
    holder.cb?.([{ contentRect: { width: 640, height: 120 } }]);

    expect(setSize).toHaveBeenCalledWith({ width: 640, height: 120 });
    expect(createSpy).toHaveBeenCalledTimes(1);
    // overlay canvas sincronizado
    const canvas = screen.getByTestId('waveform-ecg') as HTMLCanvasElement;
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(120);

    vi.unstubAllGlobals();
  });
});

describe('RealWaveformCanvas responsive ResizeObserver (issue #34)', () => {
  afterEach(() => cleanup());

  // Helper: mock ResizeObserver factory que normaliza entries como createNativeResizeObserver
  function makeMockResizeObserverFactory() {
    const holder: { cb: ((size: { width: number; height: number }) => void) | null } = { cb: null };
    const factory = vi.fn<ResizeObserverFactory>((cb) => {
      holder.cb = cb;
      return {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
    });
    const trigger = (width: number, height: number) => holder.cb?.({ width, height });
    return { factory, trigger };
  }

  // Helper: mock ResizeObserver que invoca callback DENTRO de observe() (síncrono, notificación inicial)
  function makeSyncMockResizeObserverFactory() {
    const holder: { cb: ((size: { width: number; height: number }) => void) | null } = { cb: null };
    const factory = vi.fn<ResizeObserverFactory>((cb) => {
      holder.cb = cb;
      return {
        observe: vi.fn(() => {
          // Notificación inicial síncrona: simula RO nativo que notifica tamaño actual al observar
          if (holder.cb) holder.cb({ width: 960, height: 110 });
        }),
        disconnect: vi.fn(),
      };
    });
    return { factory };
  }

  it('usa ResizeObserver inyectado y llama setSize con ancho del contenedor sin recrear uPlotFactory', () => {
    const { factory: resizeObserverFactory, trigger } = makeMockResizeObserverFactory();
    const { factory, instances } = makeMockUPlotFactory();

    const waves = {
      ecg: [0.1, 0.2, 0.3],
      pleth: [],
      resp: [],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };

    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={waves}
        uPlotFactory={factory}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );

    expect(factory).toHaveBeenCalledTimes(1);
    expect(resizeObserverFactory).toHaveBeenCalledTimes(1);

    // Simular resize del contenedor
    trigger(960, 110);

    // Debe llamar setSize en la instancia
    expect(instances[0].setSize).toHaveBeenCalledWith({ width: 960, height: 110 });
    // NO debe recrear la factoría
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('callback síncrono en observe() inicial aplica setSize sin trigger manual (cubre race BLOCKER 1)', () => {
    const { factory: resizeObserverFactory } = makeSyncMockResizeObserverFactory();
    const { factory, instances } = makeMockUPlotFactory();

    const waves = {
      ecg: [0.1, 0.2, 0.3],
      pleth: [],
      resp: [],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };

    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={waves}
        uPlotFactory={factory}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );

    // Sin trigger manual: observe() ya disparó el callback con {width:960,height:110}
    expect(instances[0].setSize).toHaveBeenCalledWith({ width: 960, height: 110 });
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('recreación por cambio de label: factory 2 veces y setSize se aplica a instancia nueva', () => {
    const { factory: resizeObserverFactory, trigger } = makeMockResizeObserverFactory();
    const { factory, instances } = makeMockUPlotFactory();

    const waves = {
      ecg: [0.1, 0.2, 0.3],
      pleth: [],
      resp: [],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };

    const { rerender } = render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={waves}
        uPlotFactory={factory}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );

    expect(factory).toHaveBeenCalledTimes(1);

    // Cambiar label -> recrea la instancia uPlot
    rerender(
      <WaveformCanvas
        channel="ecg"
        label="ECG II"
        unit="ppm"
        waves={waves}
        uPlotFactory={factory}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );

    // Factory llamada 2 veces (recreación)
    expect(factory).toHaveBeenCalledTimes(2);
    // Dos instancias en el array
    expect(instances).toHaveLength(2);

    // Disparar resize: debe aplicarse a la instancia NUEVA (instances[1])
    trigger(720, 110);
    expect(instances[1].setSize).toHaveBeenCalledWith({ width: 720, height: 110 });
    // La vieja NO debe recibir el setSize (con el guard sizeRef no hay setSize en mount)
    expect(instances[0].setSize).toHaveBeenCalledTimes(0);
  });

  it('alto del plot en creación usa tokens layout.waveformRowHeight* por canal', () => {
    const { factory: resizeObserverFactory } = makeMockResizeObserverFactory();

    const waves = {
      ecg: [0.1, 0.2],
      pleth: [],
      resp: [],
      startTick: 0,
      sampleRateHz: 100,
      rWaveMarks: [],
      pacingSpikes: [],
    };

    // ECG: assert creación con height = layout.waveformRowHeightEcg (110)
    const { factory: factoryEcg } = makeMockUPlotFactory();
    render(
      <WaveformCanvas
        channel="ecg"
        label="ECG"
        unit="ppm"
        waves={waves}
        uPlotFactory={factoryEcg}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );
    const ecgCreationOptions = factoryEcg.mock.calls[0][0];
    expect(ecgCreationOptions.height).toBe(layout.waveformRowHeightEcg);
    cleanup();

    // Plet: assert creación con height = layout.waveformRowHeightPleth (52)
    const { factory: factoryPlet } = makeMockUPlotFactory();
    render(
      <WaveformCanvas
        channel="pleth"
        label="Plet"
        unit="%"
        waves={waves}
        uPlotFactory={factoryPlet}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );
    const plethCreationOptions = factoryPlet.mock.calls[0][0];
    expect(plethCreationOptions.height).toBe(layout.waveformRowHeightPleth);
    cleanup();

    // Resp: assert creación con height = layout.waveformRowHeightResp (64)
    const { factory: factoryResp } = makeMockUPlotFactory();
    render(
      <WaveformCanvas
        channel="resp"
        label="Resp"
        unit="rpm"
        waves={waves}
        uPlotFactory={factoryResp}
        resizeObserverFactory={resizeObserverFactory}
      />,
    );
    const respCreationOptions = factoryResp.mock.calls[0][0];
    expect(respCreationOptions.height).toBe(layout.waveformRowHeightResp);
  });
});

describe('WaveformCanvas congelado (freeze)', () => {
  afterEach(() => cleanup());

  it('muestra badge "Congelado" y no aplica muestras nuevas mientras frozen=true', () => {
    const { factory, instances } = makeMockUPlotFactory();
    const wavesA = { ecg: [1, 2], pleth: [1, 2], resp: [1, 2], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };
    const wavesB = { ecg: [9, 9, 9], pleth: [9, 9, 9], resp: [9, 9, 9], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };

    const { rerender } = render(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={wavesA} uPlotFactory={factory} />,
    );
    // Primera actualización real: cambia datos sin congelar.
    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={wavesB} uPlotFactory={factory} />,
    );
    expect(lastSetData(instances[0])?.[1]).toEqual([9, 9, 9]);

    // Congelar y llegar muestras nuevas: el plot NO debe actualizarse.
    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={wavesB} frozen uPlotFactory={factory} />,
    );
    const callsAfterFreeze = instances[0].setData.mock.calls.length;
    expect(screen.getByTestId('waveform-frozen-ecg')).toHaveTextContent('Congelado');

    const wavesC = { ecg: [5, 5, 5, 5], pleth: [5], resp: [5], startTick: 0, sampleRateHz: 100, rWaveMarks: [], pacingSpikes: [] };
    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={wavesC} frozen uPlotFactory={factory} />,
    );
    expect(instances[0].setData.mock.calls.length).toBe(callsAfterFreeze);
    expect(lastSetData(instances[0])?.[1]).toEqual([9, 9, 9]);

    // Al reanudar aplica el dato vigente.
    rerender(
      <WaveformCanvas channel="ecg" label="ECG" unit="ppm" waves={wavesC} frozen={false} uPlotFactory={factory} />,
    );
    expect(lastSetData(instances[0])?.[1]).toEqual([5, 5, 5, 5]);
    expect(screen.queryByTestId('waveform-frozen-ecg')).not.toBeInTheDocument();
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UPlotAlignedData, UPlotFactory } from './useUplot';
import { useUplot } from './useUplot';

interface MockPlot {
  setData: ReturnType<typeof vi.fn<(data: UPlotAlignedData) => void>>;
  setSize: ReturnType<typeof vi.fn<(size: { width: number; height: number }) => void>>;
  destroy: ReturnType<typeof vi.fn<() => void>>;
}

function makeMockFactory() {
  const instances: MockPlot[] = [];
  const factory = vi.fn<UPlotFactory>(() => {
    const instance: MockPlot = {
      setData: vi.fn<(data: UPlotAlignedData) => void>(),
      setSize: vi.fn<(size: { width: number; height: number }) => void>(),
      destroy: vi.fn<() => void>(),
    };
    instances.push(instance);
    return instance;
  });
  return { factory, instances };
}

function Harness({
  data,
  factory,
  color = '#39ff88',
  width = 800,
  height = 120,
}: {
  data: UPlotAlignedData;
  factory: UPlotFactory;
  color?: string;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useUplot(ref, data, { color, width, height, uPlotFactory: factory });
  return <div ref={ref} data-testid="plot-target" />;
}

describe('useUplot (bloque 4)', () => {
  afterEach(() => cleanup());

  it('crea una instancia uPlot sobre el contenedor con el color de la serie', () => {
    const { factory, instances } = makeMockFactory();
    render(<Harness data={[[0, 1, 2], [0.1, 0.2, 0.3]]} factory={factory} />);

    expect(factory).toHaveBeenCalledTimes(1);
    const [options, data, target] = factory.mock.calls[0];
    expect(target).toBe(screen.getByTestId('plot-target'));
    expect(options.width).toBe(800);
    expect(options.height).toBe(120);
    expect(options.series[1].stroke).toBe('#39ff88');
    expect(data).toEqual([[0, 1, 2], [0.1, 0.2, 0.3]]);
    expect(instances).toHaveLength(1);
  });

  it('aplica setData con datos nuevos sin recrear la instancia', () => {
    const { factory, instances } = makeMockFactory();
    const { rerender } = render(<Harness data={[[0], [0]]} factory={factory} />);

    rerender(<Harness data={[[0, 1], [0.5, 0.6]]} factory={factory} />);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(instances[0].setData).toHaveBeenCalledWith([[0, 1], [0.5, 0.6]]);
  });

  it('destruye la instancia en cleanup (unmount)', () => {
    const { factory, instances } = makeMockFactory();
    const { unmount } = render(<Harness data={[[0], [0]]} factory={factory} />);

    unmount();

    expect(instances[0].destroy).toHaveBeenCalledTimes(1);
  });

  it('si la factoría falla (p. ej. jsdom sin canvas 2d) no rompe el render', () => {
    const factory = vi.fn<UPlotFactory>(() => {
      throw new Error('canvas 2d no disponible');
    });
    render(<Harness data={[[0], [0]]} factory={factory} />);
    expect(screen.getByTestId('plot-target')).toBeInTheDocument();
  });

  it('expone setSize y lo llama sin recrear la instancia', () => {
    const { factory, instances } = makeMockFactory();
    const { rerender } = render(<Harness data={[[0], [0]]} factory={factory} />);

    // La instancia debe tener setSize
    expect(typeof instances[0].setSize).toBe('function');

    // Cambiar width/height via props -> NO debe recrear (factory 1 vez)
    rerender(<Harness data={[[0], [0]]} factory={factory} width={600} height={100} />);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(instances[0].setSize).toHaveBeenCalledWith({ width: 600, height: 100 });
  });

  it('NO llama setSize en mount (guard sizeRef evita emisión espuria)', () => {
    const { factory, instances } = makeMockFactory();
    render(<Harness data={[[0], [0]]} factory={factory} />);

    // En mount no debe llamar setSize; solo en cambios posteriores de width/height
    expect(instances[0].setSize).not.toHaveBeenCalled();
  });
});

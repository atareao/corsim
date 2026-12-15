import { vi } from 'vitest';

import type { UPlotAlignedData, UPlotFactory } from '../hooks/useUplot';

/** Instancia mock de uPlot (jsdom no implementa canvas 2d). */
export interface MockUPlotInstance {
  setData: ReturnType<typeof vi.fn<(data: UPlotAlignedData) => void>>;
  setSize: ReturnType<typeof vi.fn<(size: { width: number; height: number }) => void>>;
  destroy: ReturnType<typeof vi.fn<() => void>>;
}

export interface MockUPlotFactory {
  factory: ReturnType<typeof vi.fn<UPlotFactory>>;
  instances: MockUPlotInstance[];
}

/** Factoría mock inyectable en `useUplot`/`WaveformCanvas`/`MonitorPage`. */
export function makeMockUPlotFactory(): MockUPlotFactory {
  const instances: MockUPlotInstance[] = [];
  const factory = vi.fn<UPlotFactory>(() => {
    const instance: MockUPlotInstance = {
      setData: vi.fn<(data: UPlotAlignedData) => void>(),
      setSize: vi.fn<(size: { width: number; height: number }) => void>(),
      destroy: vi.fn<() => void>(),
    };
    instances.push(instance);
    return instance;
  });
  return { factory, instances };
}

/** Último payload pasado a `setData` (o los datos iniciales si nunca se llamó). */
export function lastSetData(instance: MockUPlotInstance): UPlotAlignedData | undefined {
  return instance.setData.mock.calls.at(-1)?.[0];
}

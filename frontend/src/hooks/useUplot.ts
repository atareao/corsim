import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/** Datos alineados para uPlot: `[x[], y[]]` (una serie por trazado). */
export type UPlotAlignedData = [number[], (number | null)[]];

/** Superficie mínima de una instancia uPlot que usa el wrapper. */
export interface UPlotInstanceLike {
  setData(data: UPlotAlignedData, resetScales?: boolean): void;
  destroy(): void;
}

/** Factoría inyectable (tests sin canvas 2d en jsdom pueden sustituirla). */
export type UPlotFactory = (
  options: uPlot.Options,
  data: UPlotAlignedData,
  target: HTMLElement,
) => UPlotInstanceLike;

/** Factoría por defecto: el constructor real de uPlot. */
export const defaultUPlotFactory: UPlotFactory = (options, data, target) =>
  new uPlot(options, data, target);

export interface UseUplotOptions {
  /** Color de la serie (`tokens.ts`: verde ECG, cian Plet, amarillo Resp). */
  color: string;
  width?: number;
  height?: number;
  label?: string;
  /** Factoría de uPlot inyectable; por defecto `defaultUPlotFactory`. */
  uPlotFactory?: UPlotFactory;
}

/**
 * Wrapper React de uPlot (sin dependencias nuevas):
 * - crea la instancia sobre el contenedor referenciado UNA vez por
 *   color/tamaño/factoría (dependencias primitivas, nunca por datos);
 * - alimenta datos nuevos con `setData` (sin recrear: `rerender-dependencies`,
 *   `rerender-use-ref-transient-values`);
 * - `destroy()` en cleanup.
 *
 * Si la factoría falla (jsdom sin Canvas 2d), devuelve `null` y no rompe el
 * render: el consumidor muestra su `<canvas>` de reserva.
 */
export function useUplot(
  containerRef: RefObject<HTMLElement | null>,
  data: UPlotAlignedData,
  options: UseUplotOptions,
): UPlotInstanceLike | null {
  const { color, width = 800, height = 120, label, uPlotFactory = defaultUPlotFactory } = options;
  const [instance, setInstance] = useState<UPlotInstanceLike | null>(null);

  // Datos transientes en ref: la creación lee los últimos sin depender de ellos.
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  });
  const sentRef = useRef<UPlotAlignedData | null>(null);

  useEffect(() => {
    const target = containerRef.current;
    if (!target) {
      return;
    }
    let created: UPlotInstanceLike;
    try {
      created = uPlotFactory(
        {
          width,
          height,
          legend: { show: false },
          axes: [{ show: false }, { show: false }],
          scales: { x: { time: false } },
          series: [{ label }, { stroke: color, width: 2 }],
        },
        dataRef.current,
        target,
      );
    } catch {
      return;
    }
    sentRef.current = dataRef.current;
    setInstance(created);
    return () => {
      created.destroy();
    };
  }, [color, containerRef, height, label, uPlotFactory, width]);

  useEffect(() => {
    if (!instance || sentRef.current === data) {
      return;
    }
    instance.setData(data);
    sentRef.current = data;
  }, [data, instance]);

  return instance;
}

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

/** Datos alineados para uPlot: `[x[], y[]]` (una serie por trazado). */
export type UPlotAlignedData = [number[], (number | null)[]];

/** Superficie mínima de una instancia uPlot que usa el wrapper. */
export interface UPlotInstanceLike {
  setData(data: UPlotAlignedData, resetScales?: boolean): void;
  setSize?(size: { width: number; height: number }): void;
  destroy(): void;
}

/** Factoría inyectable (tests sin canvas 2d en jsdom pueden sustituirla). */
export type UPlotFactory = (
  options: uPlot.Options,
  data: UPlotAlignedData,
  target: HTMLElement,
) => UPlotInstanceLike;

/** Factoría por defecto: el constructor real de uPlot, envuelto para exponer la superficie mínima (`setData`/`setSize`/`destroy`). */
export const defaultUPlotFactory: UPlotFactory = (options, data, target) => {
  const plot = new uPlot(options, data, target);
  return {
    setData: (d: UPlotAlignedData, resetScales?: boolean) => plot.setData(d as uPlot.AlignedData, resetScales),
    setSize: (size: { width: number; height: number }) => plot.setSize(size),
    destroy: () => plot.destroy(),
  };
};

export interface UseUplotOptions {
  /** Color de la serie (`tokens.ts`: verde ECG, cian Plet, amarillo Resp). */
  color: string;
  width?: number;
  height?: number;
  label?: string;
  /** Muestra la rejilla (on/off). Por defecto true. */
  showGrid?: boolean;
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
  const { color, width = 800, height = 120, label, showGrid = true, uPlotFactory = defaultUPlotFactory } = options;
  const [instance, setInstance] = useState<UPlotInstanceLike | null>(null);

  // Datos transientes en ref: la creación lee los últimos sin depender de ellos.
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  });
  const sentRef = useRef<UPlotAlignedData | null>(null);
  const sizeRef = useRef({ width, height });

  useEffect(() => {
    const target = containerRef.current;
    if (!target) {
      return;
    }
    let created: UPlotInstanceLike;
    try {
      // Usa el ancho real del contenedor (layout) si está disponible;
      // en jsdom clientWidth=0 y cae al fallback `width` (800).
      const initialWidth = target.clientWidth || width;
      const gridStroke = 'rgba(255,255,255,0.08)';
      created = uPlotFactory(
        {
          width: initialWidth,
          height,
          legend: { show: false },
          axes: showGrid
            ? [
                { show: true, stroke: 'transparent', grid: { show: true, stroke: gridStroke }, ticks: { show: false }, size: 0, gap: 0, values: () => [] as string[] },
                { show: true, stroke: 'transparent', grid: { show: true, stroke: gridStroke }, ticks: { show: false }, size: 0, gap: 0, values: () => [] as string[] },
              ]
            : [{ show: false }, { show: false }],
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
    // Inicializa sizeRef con el prop width (no el medido) para que el efecto
    // de resize no dispare setSize espurio comparando medido vs prop.
    sizeRef.current = { width, height };
    return () => {
      created.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- width/height intentionally omitted; size changes handled by separate setSize effect
  }, [color, containerRef, label, uPlotFactory, showGrid]);

  useEffect(() => {
    if (!instance || sentRef.current === data) {
      return;
    }
    instance.setData(data);
    sentRef.current = data;
  }, [data, instance]);

  // Redimensiona el plot cuando cambian width/height (sin recrear).
  // Actualiza sizeRef DESPUÉS de llamar a setSize para evitar emisión espuria en mount.
  useEffect(() => {
    if (!instance) return;
    const prev = sizeRef.current;
    if (prev.width === width && prev.height === height) return;
    instance.setSize?.({ width, height });
    sizeRef.current = { width, height };
  }, [instance, width, height]);

  return instance;
}

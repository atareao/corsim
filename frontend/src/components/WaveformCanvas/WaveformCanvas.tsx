import { useEffect, useRef } from 'react';

import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

import { colors, layout, radii, spacing, typography } from '../../theme/tokens';
import type {
  OverlayContextLike,
  OverlayTargetLike,
  PlotFactory,
  PlotHandleLike,
  ResizeObserverFactory,
  WaveformChannel,
} from './waveformUtils';
import {
  buildUPlotOptions,
  countPacingSpikes,
  countRWaveMarks,
  createNativeResizeObserver,
  drawOverlayMarkers,
} from './waveformUtils';

interface WaveformCanvasProps {
  channel: WaveformChannel;
  /** Etiqueta corta del trazado en el equipo (`ECG`, `Plet`, `Resp`). */
  label: string;
  /** Unidad del numérico asociado (`ppm`, `%`, `rpm`). */
  unit: string;
  /** Valor placeholder/numérico mostrado. */
  placeholder?: string;
  /** Muestras ECG de la ventana visible (opcionales; sin ellas, placeholder). */
  samples?: number[];
  /** Marcas de onda R alineadas con `samples` (Sync). */
  rWaveMarks?: boolean[];
  /** Spikes de pacing alineados con `samples` (marcapasos). */
  pacingSpikes?: number[];
  /** Muestra marcas R solo si Sync está activo. */
  syncEnabled?: boolean;
  /** Muestra spikes solo si el pacing está activo. */
  pacerActive?: boolean;
  /** Fábrica de gráfico inyectable para tests (mock uPlot). */
  createPlot?: PlotFactory;
  /** Fábrica de `ResizeObserver` inyectable para tests; por defecto, el nativo. */
  resizeObserverFactory?: ResizeObserverFactory;
  /** Vertical: la fila puede encogerse (`min-height:0`) para ceder altura a la terapia. */
  shrinkable?: boolean;
  /** Severidad de alarma del canal (indicador visual + texto). */
  alarmSeverity?: 'none' | 'warning' | 'critical';
  /** Etiqueta accesible de la alarma (se muestra junto al numérico). */
  alarmLabel?: string | null;
  /** Límites de alarma diminutos bajo el numérico (p. ej. `120/50`). */
  limits?: string;
  /** Etiqueta del canal junto al numérico (p. ej. `SpO2` para Plet). */
  numericLabel?: string;
}

const CHANNEL_COLORS: Record<WaveformChannel, string> = {
  ecg: colors.ecg,
  pleth: colors.spo2,
  resp: colors.resp,
};

function rowHeightFor(channel: WaveformChannel): number {
  return channel === 'ecg'
    ? layout.waveformRowHeightEcg
    : channel === 'pleth'
      ? layout.waveformRowHeightPleth
      : layout.waveformRowHeightResp;
}

const defaultCreatePlot: PlotFactory = (el, opts) => {
  const plot = new uPlot(
    buildUPlotOptions(
      el.clientWidth || layout.waveformWidth,
      opts.height ?? layout.waveformHeight,
      opts.stroke,
      opts.drawHook,
    ),
    opts.data,
    el,
  );
  return {
    destroy: () => plot.destroy(),
    setData: (data) => {
      plot.setData(data as uPlot.AlignedData);
    },
    setSize: (size) => {
      plot.setSize(size);
    },
  };
};

/**
 * Trazado en `<canvas>` (uPlot, nunca SVG). Crea el plot una vez y actualiza
 * datos con `setData` en los chunks siguientes (sin recrear por frame).
 * Con fábrica inyectada (tests) usa la misma estrategia si expone `setData`,
 * y si no, cae a recreación compatible.
 */
export function WaveformCanvas({
  channel,
  label,
  unit,
  placeholder = '--',
  samples,
  rWaveMarks,
  pacingSpikes,
  syncEnabled = false,
  pacerActive = false,
  createPlot,
  resizeObserverFactory,
  shrinkable = false,
  alarmSeverity = 'none',
  alarmLabel = null,
  limits,
  numericLabel,
}: WaveformCanvasProps) {
  const color = CHANNEL_COLORS[channel];
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const plotRef = useRef<PlotHandleLike | null>(null);
  const lastLenRef = useRef(0);

  const showR = syncEnabled && countRWaveMarks(rWaveMarks) > 0;
  const showPacing = pacerActive && countPacingSpikes(pacingSpikes) > 0;
  const sampleCount = samples?.length ?? 0;

  // Overlay refs para que el hook draw lea siempre el estado actual sin
  // recrear el plot. Se sincroniza en efecto (nunca durante el render).
  const overlayRef = useRef({ sampleCount, rWaveMarks, pacingSpikes, showR, showPacing });
  useEffect(() => {
    overlayRef.current = { sampleCount, rWaveMarks, pacingSpikes, showR, showPacing };
  }, [sampleCount, rWaveMarks, pacingSpikes, showR, showPacing]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || sampleCount === 0 || !samples) return;

    const drawHook = (u: OverlayTargetLike) => {
      const o = overlayRef.current;
      drawOverlayMarkers(u, {
        sampleCount: o.sampleCount,
        rWaveMarks: o.rWaveMarks,
        pacingSpikes: o.pacingSpikes,
        showRWaveMarks: o.showR,
        showPacingSpikes: o.showPacing,
      });
    };

    // En jsdom no hay contexto 2D: solo creamos gráfico si hay fábrica
    // inyectada (tests) o un canvas real utilizable (navegador).
    let probeOk = false;
    if (!createPlot) {
      try {
        probeOk = canvasRef.current?.getContext('2d') != null;
      } catch {
        probeOk = false;
      }
      if (!probeOk) return;
    }

    const factory = createPlot ?? defaultCreatePlot;
    const xs = samples.map((_, i) => i);
    const data: [number[], number[]] = [xs, samples];

    // Actualización en caliente si el plot ya existe y soporta setData.
    const existing = plotRef.current;
    if (existing?.setData) {
      existing.setData(data);
      lastLenRef.current = sampleCount;
      return;
    }

    // Si no hay setData (mock simple) y ya existe un plot, lo recreamos solo
    // cuando no hay fábrica inyectada; con fábrica inyectada recreamos para
    // mantener compatibilidad con tests que esperan invocación por render.
    if (existing && !createPlot) {
      // sin setData ni factory: destruir y recrear
      existing.destroy();
      plotRef.current = null;
    } else if (existing && createPlot) {
      // compatibilidad: el mock no soporta setData -> recrear
      existing.destroy();
      plotRef.current = null;
    }

    try {
      plotRef.current = factory(host, { data, drawHook, stroke: color, height: rowHeightFor(channel) });
      lastLenRef.current = sampleCount;
    } catch {
      // Fallback: dibujo directo del overlay sobre el <canvas> placeholder.
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        drawOverlayMarkers(
          { ctx: ctx as unknown as OverlayContextLike, bbox: { left: 0, top: 0, width: canvas.width, height: canvas.height } },
          { sampleCount, rWaveMarks, pacingSpikes, showRWaveMarks: showR, showPacingSpikes: showPacing },
        );
      }
    }
    return () => {
      // No destruimos en cada update; solo al desmontar. La limpieza real
      // ocurre en el efecto de desmontaje abajo.
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples, rWaveMarks, pacingSpikes, syncEnabled, pacerActive, createPlot, channel]);

  // Responsive: al cambiar el tamaño del host (rotación/redimensión) se
  // redimensiona el plot con `setSize` (sin recrearlo) y se sincroniza el
  // canvas de overlay. Sin `ResizeObserver` disponible no hace nada.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const factory = resizeObserverFactory ?? createNativeResizeObserver;
    const observer = factory((size) => {
      plotRef.current?.setSize?.(size);
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = size.width;
        canvas.height = size.height;
      }
    });
    if (!observer) return;
    observer.observe(host);
    return () => observer.disconnect();
  }, [resizeObserverFactory]);

  // Destruir el plot solo al desmontar.
  useEffect(() => {
    return () => {
      plotRef.current?.destroy();
      plotRef.current = null;
    };
  }, []);

  const alarmColor = alarmSeverity === 'critical' ? colors.alarmCritical : alarmSeverity === 'warning' ? colors.alarmYellow : color;
  const alarmPrefix = alarmSeverity === 'critical' ? '▲ ' : alarmSeverity === 'warning' ? '△ ' : '';
  const rowHeight = rowHeightFor(channel);
  const portraitMinHeight =
    channel === 'ecg'
      ? layout.waveformPortraitRowMinHeightEcg
      : channel === 'pleth'
        ? layout.waveformPortraitRowMinHeightPleth
        : layout.waveformPortraitRowMinHeightResp;
  const portraitPlotMinHeight =
    channel === 'ecg'
      ? layout.waveformPortraitPlotMinHeightEcg
      : channel === 'pleth'
        ? layout.waveformPortraitPlotMinHeightPleth
        : layout.waveformPortraitPlotMinHeightResp;

  return (
    <section
      data-testid={`waveform-row-${channel}`}
      data-rwave-count={showR ? countRWaveMarks(rWaveMarks) : 0}
      data-pacing-count={showPacing ? countPacingSpikes(pacingSpikes) : 0}
      data-sync={syncEnabled ? 'true' : 'false'}
      data-pacer-active={pacerActive ? 'true' : 'false'}
      data-alarm={alarmSeverity}
      style={{
        display: 'flex',
        gap: spacing.md,
        padding: `${spacing.xs}px ${spacing.md}px`,
        minHeight: shrinkable ? portraitMinHeight : rowHeight + 28,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: spacing.sm,
            color,
            fontFamily: typography.fontFamily,
          }}
        >
          <span style={{ fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold }}>{label}</span>
          {channel === 'ecg' ? (
            <span style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.medium }}>1 mV</span>
          ) : null}
          {channel === 'resp' ? (
            <span style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.medium }}>Resp Autom II</span>
          ) : null}
        </div>
        <canvas
          ref={canvasRef}
          data-testid={`waveform-${channel}`}
          aria-label={label}
          width={layout.waveformWidth}
          height={layout.waveformCanvasHeight}
          style={{
            display: sampleCount === 0 ? 'block' : 'none',
            width: '100%',
            height: rowHeight,
            backgroundColor: colors.screenBackground,
            borderRadius: radii.sm,
          }}
        />
        <div ref={hostRef} data-testid={`waveform-plot-${channel}`} style={{ width: '100%', minHeight: shrinkable ? portraitPlotMinHeight : rowHeight }} />
      </div>
      <div
        data-testid={`vital-numeric-${channel}`}
        style={{
          width: layout.vitalNumericWidth,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          justifyContent: 'center',
          color,
          fontFamily: typography.fontFamily,
          textAlign: 'right',
        }}
      >
        {numericLabel ? (
          <span style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.semibold, color }}>
            {numericLabel}
          </span>
        ) : null}
        {alarmSeverity !== 'none' && alarmLabel ? (
          <span
            data-testid={`vital-alarm-${channel}`}
            aria-label={`Alarma ${label}: ${alarmLabel}`}
            style={{ color: alarmColor, fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.bold }}
          >
            {alarmPrefix}{alarmLabel}
          </span>
        ) : null}
        <span>
          <span
            data-testid={`vital-value-${channel}`}
            data-alarm={alarmSeverity}
            style={{ fontSize: placeholder === '--' ? typography.fontSize.xl : layout.vitalValueFontSize, fontWeight: typography.fontWeight.bold, color: alarmSeverity !== 'none' ? alarmColor : color, letterSpacing: 1 }}
          >
            {placeholder}
          </span>{' '}
          <span style={{ fontSize: typography.fontSize.xs }}>{unit}</span>
        </span>
        {limits ? (
          <span style={{ fontSize: layout.vitalLimitsFontSize, color, opacity: layout.opacitySoft }}>{limits}</span>
        ) : null}
      </div>
    </section>
  );
}

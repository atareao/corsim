import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';

import type { Rhythm } from '../../generated/Rhythm';
import { useOptionalWaveStore } from '../../hooks/useRoom';
import type { WaveBuffer, WaveStore } from '../../hooks/useRoomStream';
import type { UPlotAlignedData, UPlotFactory } from '../../hooks/useUplot';
import { useUplot } from '../../hooks/useUplot';
import { useTheme } from '../Theme/ThemeProvider';
import { layout } from '../../theme/tokens';
import {
  CHANNEL_COLORS,
  CHANNEL_LABELS,
  CHANNEL_TO_VITAL,
  CHANNEL_UNITS,
} from './waveformChannels';
import type {
  OverlayContextLike,
  OverlayTargetLike,
  PlotFactory,
  PlotHandleLike,
  ResizeObserverFactory,
} from './waveformUtils';
import {
  buildUPlotOptions,
  buildWaveformAlignedData,
  countPacingSpikes,
  countRWaveMarks,
  createNativeResizeObserver,
  drawOverlayMarkers,
} from './waveformUtils';

export type WaveformChannel = 'ecg' | 'pleth' | 'resp';
export type AlarmSeverity = 'none' | 'warning' | 'critical';

/** Ventana visible fija del trazado (~6 s; el spec admite 6–8 s). */
export const WAVEFORM_WINDOW_SECONDS = 6;

export interface WaveformCanvasProps {
  channel: WaveformChannel;
  /** Muestra la rejilla del trazado (on/off). */
  showGrid?: boolean;
  /** Etiqueta corta del trazado en el equipo (`ECG`, `Plet`/`SpO2`, `Resp`). */
  label?: string;
  /** Unidad del numérico asociado (`ppm`, `%`, `rpm`). */
  unit?: string;
  /** Valor mostrado cuando aún no hay numérico clínico (bloque 6 lo sustituye). */
  placeholder?: string;
  /** Muestras de la ventana visible inyectadas (modo terapia directo). */
  samples?: number[];
  /** Marcas de onda R alineadas con `samples` (Sync). */
  rWaveMarks?: boolean[];
  /** Spikes de pacing alineados con `samples` (marcapasos). */
  pacingSpikes?: number[];
  /** Muestra marcas R solo si Sync está activo. */
  syncEnabled?: boolean;
  /** Muestra spikes solo si el pacing está activo. */
  pacerActive?: boolean;
  /** Fábrica de gráfico inyectable para tests (mock uPlot, modo terapia directo). */
  createPlot?: PlotFactory;
  /** Fábrica de `ResizeObserver` inyectable para tests; por defecto, el nativo. */
  resizeObserverFactory?: ResizeObserverFactory;
  /** Vertical: la fila puede encogerse (`min-height:0`) para ceder altura a la terapia. */
  shrinkable?: boolean;
  /** Severidad de alarma del canal (indicador visual + texto). */
  alarmSeverity?: AlarmSeverity;
  /** Etiqueta accesible de la alarma (se muestra junto al numérico). */
  alarmLabel?: string | null;
  /** Límites de alarma diminutos bajo el numérico (p. ej. `120/50`). */
  limits?: string;
  /** Etiqueta del canal junto al numérico (p. ej. `SpO2` para Plet). */
  numericLabel?: string;
  /** Buffer de ondas inyectado (tests). Si se omite, se lee del store de la sala. */
  waves?: WaveBuffer;
  /** Ritmo actual: `Asistolia` fuerza línea base plana en ECG/Plet. */
  rhythm?: Rhythm;
  /** Al apagar (`false`) el trazado deja de alimentarse y se limpia. Por defecto `true`. */
  poweredOn?: boolean;
  /** Factoría uPlot inyectable (tests); por defecto el uPlot real. */
  uPlotFactory?: UPlotFactory;
  /** Valor numérico vital (HR/SpO2/Resp) desde el estado de la sala. */
  vitalValue?: number | null;
  /** Ganancia mostrada (p. ej. '1 mV', 'x2'). */
  gain?: string;
  /** Fuente de señal (p. ej. 'Elect', 'Parche', 'Palas'). */
  signalSource?: string;
  /** Trazados congelados: no se aplican muestras nuevas (último frame visible) y se muestra «Congelado». */
  frozen?: boolean;
}

const EMPTY_WAVES: WaveBuffer = {
  ecg: [],
  pleth: [],
  resp: [],
  startTick: 0,
  sampleRateHz: 100,
  rWaveMarks: [],
  pacingSpikes: [],
};

const throwingUPlotFactory: UPlotFactory = () => {
  throw new Error('Canvas 2D no disponible');
};

function has2dContext(): boolean {
  try {
    return typeof document !== 'undefined' && document.createElement('canvas').getContext('2d') != null;
  } catch {
    return false;
  }
}

const EMPTY_WAVE_STORE: WaveStore = {
  getSnapshot: () => EMPTY_WAVES,
  subscribe: () => () => undefined,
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
      opts.showGrid ?? false,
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
function TherapyWaveformCanvas({
  channel,
  label,
  unit,
  placeholder = '--',
  showGrid = true,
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
  frozen = false,
}: WaveformCanvasProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const color = CHANNEL_COLORS[channel];
  const resolvedLabel = label ?? CHANNEL_LABELS[channel];
  const resolvedUnit = unit ?? CHANNEL_UNITS[channel];
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const plotRef = useRef<PlotHandleLike | null>(null);
  const lastLenRef = useRef(0);

  const showR = syncEnabled && countRWaveMarks(rWaveMarks) > 0;
  const showPacing = pacerActive && countPacingSpikes(pacingSpikes) > 0;
  const sampleCount = samples?.length ?? 0;

  // Overlay refs para que el hook draw lea siempre el estado actual sin
  // recrear el plot. Se sincroniza en efecto (nunca durante el render).
  // Con `frozen` no se sincroniza: el draw conserva el último frame visible.
  const overlayRef = useRef({ sampleCount, rWaveMarks, pacingSpikes, showR, showPacing });
  useEffect(() => {
    if (frozen) return;
    overlayRef.current = { sampleCount, rWaveMarks, pacingSpikes, showR, showPacing };
  }, [sampleCount, rWaveMarks, pacingSpikes, showR, showPacing, frozen]);

  useEffect(() => {
    // Congelado: no aplicar muestras nuevas ni recrear/actualizar el plot.
    if (frozen) return;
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

    // Usa showGrid del prop si tenemos factory custom (TherapyWaveformCanvas path);
    // defaultCreatePlot ya trae buildUPlotOptions(..., showGrid) por defecto false,
    // pero si viene createPlot inyectado lo pasamos para coherencia.
    const plotOptions = createPlot
      ? { data, drawHook, stroke: color, height: rowHeightFor(channel), showGrid }
      : { data, drawHook, stroke: color, height: rowHeightFor(channel) };
    try {
      plotRef.current = factory(host, plotOptions);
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
  }, [samples, rWaveMarks, pacingSpikes, syncEnabled, pacerActive, createPlot, channel, frozen, tokens]);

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
      data-frozen={frozen ? 'true' : 'false'}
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
          <span style={{ fontSize: typography.fontSize.sm, fontWeight: typography.fontWeight.bold }}>{resolvedLabel}</span>
          {frozen ? (
            <span data-testid={`waveform-frozen-${channel}`} style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.semibold }}>
              Congelado
            </span>
          ) : null}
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
          aria-label={resolvedLabel}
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
            aria-label={`Alarma ${resolvedLabel}: ${alarmLabel}`}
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
          <span style={{ fontSize: typography.fontSize.xs }}>{resolvedUnit}</span>
        </span>
        {limits ? (
          <span style={{ fontSize: layout.vitalLimitsFontSize, color, opacity: layout.opacitySoft }}>{limits}</span>
        ) : null}
      </div>
      <div
        data-testid={`alarm-limits-${channel}`}
        aria-label={`Límites de alarma ${resolvedLabel}`}
        style={{
          width: layout.alarmLimitsWidth,
          flexShrink: 0,
          alignSelf: 'stretch',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          color,
          fontSize: layout.vitalLimitsFontSize,
          padding: `${layout.alarmLimitsPaddingY}px 0`,
        }}
      >
        <span
          data-testid={`alarm-limit-high-${channel}`}
          style={{
            backgroundColor: color,
            color: colors.screenBackground,
            minWidth: layout.alarmLimitMarkWidth,
            textAlign: 'center',
            lineHeight: 1.2,
            padding: `0 ${spacing.xs / 2}px`,
            borderRadius: 2,
            fontWeight: typography.fontWeight.bold,
          }}
        >
          {limits?.split('/')[0] ?? ''}
        </span>
        <span
          aria-hidden="true"
          style={{ width: layout.alarmLimitMarkWidth, height: 3, backgroundColor: color, borderRadius: 1, opacity: layout.opacitySoft }}
        />
        <span
          data-testid={`alarm-limit-low-${channel}`}
          style={{
            backgroundColor: color,
            color: colors.screenBackground,
            minWidth: layout.alarmLimitMarkWidth,
            textAlign: 'center',
            lineHeight: 1.2,
            padding: `0 ${spacing.xs / 2}px`,
            borderRadius: 2,
            fontWeight: typography.fontWeight.bold,
          }}
        >
          {limits?.split('/')[1] ?? ''}
        </span>
      </div>
    </section>
  );
}

/**
 * Trazado real de un canal: dibuja con uPlot (canvas, nunca SVG) las muestras
 * del buffer de la sala (`useWaves()` vía store opcional) en una ventana fija.
 * El `<canvas>` de reserva conserva la región etiquetada cuando uPlot no
 * puede inicializarse (p. ej. jsdom sin Canvas 2d) y se oculta al montar el
 * canvas propio de uPlot.
 *
 * Incluye el numérico vital (HR/SpO2/Resp) con estado de alarma según límites
 * clínicos, ganancia y fuente de señal fieles al dispositivo, más los
 * indicadores de terapia (Sync/pacing/alarmas por canal) cuando llegan.
 */
function RealWaveformCanvas({
  channel,
  label,
  samples,
  rWaveMarks,
  pacingSpikes,
  syncEnabled = false,
  pacerActive = false,
  alarmSeverity = 'none',
  alarmLabel = null,
  limits,
  numericLabel,
  waves,
  rhythm,
  poweredOn = true,
  uPlotFactory,
  vitalValue,
  gain,
  signalSource,
  shrinkable = false,
  resizeObserverFactory,
  frozen = false,
  showGrid = true,
}: WaveformCanvasProps) {
  const { tokens } = useTheme();
  const { colors, layout, radii, spacing, typography } = tokens;
  const color = CHANNEL_COLORS[channel];
  const resolvedLabel = label ?? CHANNEL_LABELS[channel];
  const vitalChannel = CHANNEL_TO_VITAL[channel];
  const vitalLabel = vitalChannel === 'hr' ? 'HR' : vitalChannel === 'spo2' ? 'Plet' : 'Resp Autom II';

  const store = useOptionalWaveStore() ?? EMPTY_WAVE_STORE;
  const storeWaves = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const buffer = waves ?? storeWaves;

  const data: UPlotAlignedData = useMemo(() => {
    // Modo integrado terapia: llegan `samples` sueltas sin buffer de sala.
    if (waves === undefined && samples !== undefined) {
      if (poweredOn === false) {
        return [[0], [0]];
      }
      const sampleRateHz = buffer.sampleRateHz > 0 ? buffer.sampleRateHz : 100;
      const windowSamples = Math.max(1, Math.round(sampleRateHz * WAVEFORM_WINDOW_SECONDS));
      const slice = samples.slice(-windowSamples);
      const flat = rhythm === 'Asistolia' && (channel === 'ecg' || channel === 'pleth');
      const y = flat ? slice.map(() => 0) : slice;
      if (y.length === 0) {
        return [[0], [0]];
      }
      return [y.map((_, index) => index / sampleRateHz), y];
    }
    return buildWaveformAlignedData(buffer, channel, { poweredOn, rhythm });
  }, [buffer, channel, poweredOn, rhythm, samples, waves]);

  // Congelado: conserva el último dato/marcas visibles (no alimenta el plot
  // con muestras nuevas) hasta volver a `frozen=false`, que reanuda con el
  // dato vigente. El snapshot vive en estado y se ajusta durante el render
  // solo sin congelar (patrón «ajustar estado al cambiar props» de React):
  // nunca se leen refs en render.
  const rawRWaveMarks = rWaveMarks ?? buffer.rWaveMarks;
  const rawPacingSpikes = pacingSpikes ?? buffer.pacingSpikes;
  const [held, setHeld] = useState(() => ({
    data,
    rWaveMarks: rawRWaveMarks,
    pacingSpikes: rawPacingSpikes,
  }));
  if (
    !frozen &&
    (held.data !== data || held.rWaveMarks !== rawRWaveMarks || held.pacingSpikes !== rawPacingSpikes)
  ) {
    setHeld({ data, rWaveMarks: rawRWaveMarks, pacingSpikes: rawPacingSpikes });
  }
  const plotData = frozen ? held.data : data;

  const containerRef = useRef<HTMLDivElement | null>(null);
  // Sin contexto 2D (p. ej. jsdom) no se crea el uPlot real: la factoría que
  // lanza hace que `useUplot` devuelva null y se muestre el canvas de reserva.
  const canvas2dOk = useMemo(() => has2dContext(), []);
  const effectiveUPlotFactory = uPlotFactory ?? (canvas2dOk ? undefined : throwingUPlotFactory);
  const rowHeight = rowHeightFor(channel);
  const plot = useUplot(containerRef, plotData, {
    color,
    // No pasamos width fijo: se usará setSize via ResizeObserver
    height: rowHeight,
    label: resolvedLabel,
    showGrid,
    uPlotFactory: effectiveUPlotFactory,
  });

  // Responsive: al cambiar el tamaño del contenedor (rotación/redimensión)
  // redimensiona el plot con `setSize` (sin recrearlo).
  // El efecto depende de `plot` para capturar la instancia por closure;
  // si `plot` cambia (recreación), el efecto se re-ejecuta y el observe()
  // fresco dispara una notificación inicial síncrona con la instancia nueva.
  useEffect(() => {
    if (!plot) return;
    const host = containerRef.current;
    if (!host) return;
    const observer = (resizeObserverFactory ?? createNativeResizeObserver)(
      (size) => plot.setSize?.(size),
    );
    if (!observer) return;
    observer.observe(host);
    return () => observer.disconnect();
  }, [plot, resizeObserverFactory]);

  const effectiveRWaveMarks = frozen ? held.rWaveMarks : rawRWaveMarks;
  const effectivePacingSpikes = frozen ? held.pacingSpikes : rawPacingSpikes;
  const showR = syncEnabled && countRWaveMarks(effectiveRWaveMarks) > 0;
  const showPacing = pacerActive && countPacingSpikes(effectivePacingSpikes) > 0;
  const alarmColor = alarmSeverity === 'critical' ? colors.alarmCritical : alarmSeverity === 'warning' ? colors.alarmYellow : color;
  const alarmPrefix = alarmSeverity === 'critical' ? '▲ ' : alarmSeverity === 'warning' ? '△ ' : '';
  const portraitPlotMinHeight =
    channel === 'ecg'
      ? layout.waveformPortraitPlotMinHeightEcg
      : channel === 'pleth'
        ? layout.waveformPortraitPlotMinHeightPleth
        : layout.waveformPortraitPlotMinHeightResp;

  const vitalTestId = `vital-${vitalChannel}`;
  const isNullish = vitalValue === null || vitalValue === undefined || (vitalChannel === 'spo2' && vitalValue === 0);
  const displayVital = isNullish ? '--' : String(vitalValue);
  const isAlarmVisual = alarmSeverity !== 'none';
  const vitalValueColor = alarmSeverity === 'critical' ? colors.alarmCritical : alarmSeverity === 'warning' ? colors.alarmYellow : color;
  const [limitHigh, limitLow] = (limits ?? '').split('/');

  return (
    <section
      data-testid={`waveform-row-${channel}`}
      data-rwave-count={showR ? countRWaveMarks(effectiveRWaveMarks) : 0}
      data-pacing-count={showPacing ? countPacingSpikes(effectivePacingSpikes) : 0}
      data-sync={syncEnabled ? 'true' : 'false'}
      data-pacer-active={pacerActive ? 'true' : 'false'}
      data-alarm={alarmSeverity}
      data-frozen={frozen ? 'true' : 'false'}
      style={{
        padding: `${spacing.sm}px ${spacing.md}px`,
        minHeight: shrinkable ? 0 : undefined,
        flex: shrinkable ? '1 1 0px' : undefined,
        display: 'flex',
        gap: spacing.sm,
        alignItems: 'stretch',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: layout.vitalLabelWidth,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          gap: layout.vitalLabelGap,
          color,
          fontFamily: typography.fontFamily,
        }}
      >
        <div data-testid={`${vitalTestId}-label`} style={{ display: 'flex', flexDirection: 'column', fontSize: typography.fontSize.sm, color }}>
          <span data-testid={`${vitalTestId}-label-text`} style={{ fontWeight: typography.fontWeight.bold }}>
            {vitalLabel}
          </span>
          {frozen ? (
            <span data-testid={`waveform-frozen-${channel}`} style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.semibold }}>
              Congelado
            </span>
          ) : null}
          {gain ? (
            <span data-testid={`${vitalTestId}-gain`} style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>
              {gain}
            </span>
          ) : null}
          {signalSource ? (
            <span data-testid={`${vitalTestId}-source`} style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>
              {signalSource}
            </span>
          ) : null}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div
          ref={containerRef}
          style={{
            width: '100%',
            height: rowHeight,
            minHeight: shrinkable ? portraitPlotMinHeight : undefined,
            backgroundColor: colors.screenBackground,
            borderRadius: radii.sm,
            overflow: 'hidden',
            flex: shrinkable ? 1 : undefined,
          }}
        >
          <canvas
            data-testid={`waveform-${channel}`}
            aria-label={resolvedLabel}
            width={layout.waveformWidth}
            height={rowHeight}
            style={{
              display: plot ? 'none' : 'block',
              width: '100%',
              height: rowHeight,
              backgroundColor: colors.screenBackground,
              borderRadius: radii.sm,
            }}
          />
        </div>
      </div>

      <div
        data-testid={vitalTestId}
        role="status"
        aria-live={isAlarmVisual ? 'assertive' : 'polite'}
        aria-atomic="true"
        style={{
          width: layout.vitalNumericWidth,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'stretch',
          gap: spacing.xs,
          fontFamily: typography.fontFamily,
        }}
      >
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', color }}>
          {numericLabel ? (
            <span style={{ fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.semibold, color }}>
              {numericLabel}
            </span>
          ) : null}
          {alarmSeverity !== 'none' && alarmLabel ? (
            <span
              data-testid={`vital-alarm-${channel}`}
              aria-label={`Alarma ${resolvedLabel}: ${alarmLabel}`}
              style={{ color: alarmColor, fontSize: typography.fontSize.xs, fontWeight: typography.fontWeight.bold }}
            >
              {alarmPrefix}{alarmLabel}
            </span>
          ) : null}
          <span>
            <span
              data-testid={`${vitalTestId}-value`}
              data-alarm={alarmSeverity}
              style={{ fontSize: typography.fontSize.numeric, fontWeight: typography.fontWeight.bold, color: vitalValueColor, lineHeight: 1 }}
            >
              {displayVital}
            </span>{' '}
            <span data-testid={`${vitalTestId}-unit`} style={{ fontSize: typography.fontSize.xs, color: colors.textMuted }}>
              {CHANNEL_UNITS[channel]}
            </span>
          </span>
          {isAlarmVisual ? (
            <span
              style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                padding: 0,
                margin: '-1px',
                overflow: 'hidden',
                clip: 'rect(0, 0, 0, 0)',
                whiteSpace: 'nowrap',
                border: 0,
              }}
            >
              {`Alarma ${vitalLabel}: ${alarmLabel ?? 'fuera de rango'} ${displayVital} ${CHANNEL_UNITS[channel]}`}
            </span>
          ) : null}
        </div>
        <div
          data-testid={`alarm-limits-${channel}`}
          aria-label={`Límites de alarma ${vitalLabel}`}
          style={{
            width: layout.alarmLimitsWidth,
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            color,
            fontSize: layout.vitalLimitsFontSize,
            padding: `${layout.alarmLimitsPaddingY}px 0`,
          }}
        >
          <span
            data-testid={`alarm-limit-high-${channel}`}
            style={{
              backgroundColor: color,
              color: colors.screenBackground,
              minWidth: layout.alarmLimitMarkWidth,
              textAlign: 'center',
              lineHeight: 1.2,
              padding: `0 ${spacing.xs / 2}px`,
              borderRadius: 2,
              fontWeight: typography.fontWeight.bold,
            }}
          >
            {limitHigh}
          </span>
          <span
            aria-hidden="true"
            style={{ width: layout.alarmLimitMarkWidth, height: 3, backgroundColor: color, borderRadius: 1, opacity: layout.opacitySoft }}
          />
          <span
            data-testid={`alarm-limit-low-${channel}`}
            style={{
              backgroundColor: color,
              color: colors.screenBackground,
              minWidth: layout.alarmLimitMarkWidth,
              textAlign: 'center',
              lineHeight: 1.2,
              padding: `0 ${spacing.xs / 2}px`,
              borderRadius: 2,
              fontWeight: typography.fontWeight.bold,
            }}
          >
            {limitLow}
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Trazado de un canal (canvas, nunca SVG), con unión semántica de las dos
 * APIs históricas:
 * - Modo terapia directo (`samples`/`createPlot` sin factoría de sala): trazo
 *   uPlot con overlay de marcas R/spikes y numérico de alarma propio.
 * - Modo sala (por defecto, o con `uPlotFactory`/`waves`): buffer de la sala
 *   vía `useUplot` + numérico integrado, conservando los indicadores de terapia
 *   (atributos `data-rwave-count`/`data-pacing-count`/`data-sync`/`data-alarm`
 *   y `vital-alarm-*`) cuando llegan por props.
 */
export function WaveformCanvas(props: WaveformCanvasProps) {
  const therapySignaled = props.samples !== undefined || props.createPlot !== undefined;
  const roomSignaled = props.uPlotFactory !== undefined || props.waves !== undefined;
  if (therapySignaled && !roomSignaled) {
    return <TherapyWaveformCanvas {...props} />;
  }
  return <RealWaveformCanvas {...props} />;
}

import { colors, radii, spacing, typography } from '../../theme/tokens';

export type WaveformChannel = 'ecg' | 'pleth' | 'resp';

export interface WaveformCanvasProps {
  channel: WaveformChannel;
  /** Etiqueta corta del trazado en el equipo (`ECG`, `Plet`, `Resp`). */
  label: string;
  /** Unidad del numérico asociado (`ppm`, `%`, `rpm`). */
  unit: string;
  /** Valor placeholder mostrado hasta que llegue la Fase 6 (trazados reales). */
  placeholder?: string;
}

const CHANNEL_COLORS: Record<WaveformChannel, string> = {
  ecg: colors.ecg,
  pleth: colors.spo2,
  resp: colors.resp,
};

/**
 * Contenedor reservado de un trazado: `<canvas>` etiquetado + numérico
 * placeholder. El dibujo real de la onda es Fase 6; nunca SVG.
 */
export function WaveformCanvas({ channel, label, unit, placeholder = '--' }: WaveformCanvasProps) {
  const color = CHANNEL_COLORS[channel];
  return (
    <section
      data-testid={`waveform-row-${channel}`}
      style={{ padding: `${spacing.sm}px ${spacing.md}px` }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          color,
          fontFamily: typography.fontFamily,
        }}
      >
        <span style={{ fontSize: typography.fontSize.base, fontWeight: typography.fontWeight.bold }}>
          {label}
        </span>
        <span>
          <span style={{ fontSize: typography.fontSize.numeric, fontWeight: typography.fontWeight.bold }}>
            {placeholder}
          </span>{' '}
          <span style={{ fontSize: typography.fontSize.sm }}>{unit}</span>
        </span>
      </div>
      <canvas
        data-testid={`waveform-${channel}`}
        aria-label={label}
        width={800}
        height={160}
        style={{
          display: 'block',
          width: '100%',
          height: 120,
          backgroundColor: colors.screenBackground,
          borderRadius: radii.sm,
        }}
      />
    </section>
  );
}

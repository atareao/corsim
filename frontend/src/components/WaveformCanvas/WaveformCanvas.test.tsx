import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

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

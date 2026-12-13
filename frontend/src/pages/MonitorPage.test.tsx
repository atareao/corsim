import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MonitorPage } from './MonitorPage';
import { makeMockUPlotFactory } from '../test/mockUPlot';

describe('MonitorPage (shell)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('arranca apagado; Power muestra monitorización con 3 canvas y timer', () => {
    const { factory } = makeMockUPlotFactory();
    render(<MonitorPage sessionId="default" uPlotFactory={factory} />);

    expect(screen.getByText('mindray')).toBeInTheDocument();
    expect(screen.queryByTestId('waveform-ecg')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByText('00:00')).toBeInTheDocument();

    for (const [testId, label] of [
      ['waveform-ecg', 'ECG'],
      ['waveform-pleth', 'Plet'],
      ['waveform-resp', 'Resp Autom II'],
    ] as const) {
      const canvas = screen.getByTestId(testId);
      expect(canvas.tagName).toBe('CANVAS');
      expect(canvas).toHaveAttribute('aria-label', label);
    }

    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    expect(screen.getByText('01:01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('waveform-ecg')).not.toBeInTheDocument();
  });

  it('arranca apagado con sessionId directo (sin factoría uPlot inyectada)', () => {
    render(<MonitorPage sessionId="default" />);

    expect(screen.getByText('mindray')).toBeInTheDocument();
    expect(screen.queryByTestId('waveform-ecg')).not.toBeInTheDocument();
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
    expect(screen.getByText('00:00')).toBeInTheDocument();

    for (const [testId, label] of [
      ['waveform-ecg', 'ECG'],
      ['waveform-pleth', 'Plet'],
      ['waveform-resp', 'Resp Autom II'],
    ] as const) {
      const canvas = screen.getByTestId(testId);
      expect(canvas.tagName).toBe('CANVAS');
      expect(canvas).toHaveAttribute('aria-label', label);
    }

    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    expect(screen.getByText('01:01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('waveform-ecg')).not.toBeInTheDocument();
  });
});

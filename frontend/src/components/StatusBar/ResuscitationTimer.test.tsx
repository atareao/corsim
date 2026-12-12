import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ResuscitationTimer } from './ResuscitationTimer';

describe('ResuscitationTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('arranca en 00:00 y avanza en mm:ss mientras está encendido', () => {
    render(<ResuscitationTimer poweredOn />);

    expect(screen.getByText('00:00')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(65_000);
    });

    expect(screen.getByText('01:05')).toBeInTheDocument();
  });

  it('se reinicia al apagarse y volver a encender', () => {
    const { rerender } = render(<ResuscitationTimer poweredOn />);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText('00:30')).toBeInTheDocument();

    rerender(<ResuscitationTimer poweredOn={false} />);
    rerender(<ResuscitationTimer poweredOn />);

    expect(screen.getByText('00:00')).toBeInTheDocument();
  });
});

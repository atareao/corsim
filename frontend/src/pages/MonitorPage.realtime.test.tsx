import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../test/fakeEventSource';
import { makeMockUPlotFactory } from '../test/mockUPlot';
import { MonitorPage } from './MonitorPage';

describe('MonitorPage en tiempo real (8.4/8.7)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
  });

  it('cablea RoomProvider en modo monitor y refleja la conexión degradada en la UI', async () => {
    const { factory } = makeMockUPlotFactory();
    render(<MonitorPage sessionId="s9" eventSourceFactory={fakeEventSourceFactory} uPlotFactory={factory} />);

    expect(lastFakeEventSource().url).toBe('/api/session/s9/stream?role=monitor');

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));

    const source = lastFakeEventSource();
    act(() => {
      source.emitTransportError();
    });

    await waitFor(() => {
      expect(screen.getByText('Conexión degradada')).toBeInTheDocument();
    });
    // El chasis no se pierde al degradarse la conexión.
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();
  });
});

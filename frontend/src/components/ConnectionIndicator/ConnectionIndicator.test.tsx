import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RoomProvider } from '../RoomProvider/RoomProvider';
import {
  fakeEventSourceFactory,
  lastFakeEventSource,
  resetFakeEventSources,
} from '../../test/fakeEventSource';
import { ConnectionIndicator } from './ConnectionIndicator';

function renderIndicator() {
  return render(
    <RoomProvider sessionId="s1" role="monitor" eventSourceFactory={fakeEventSourceFactory}>
      <ConnectionIndicator />
    </RoomProvider>,
  );
}

describe('ConnectionIndicator (8.7/8.8)', () => {
  afterEach(() => {
    cleanup();
    resetFakeEventSources();
  });

  it('sin fallo no muestra el indicador', () => {
    renderIndicator();
    expect(screen.queryByText('Conexión degradada')).not.toBeInTheDocument();
  });

  it('fallo del stream muestra el indicador de conexión degradada y open lo oculta', async () => {
    renderIndicator();
    const source = lastFakeEventSource();

    act(() => {
      source.emitOpen();
    });
    expect(screen.queryByText('Conexión degradada')).not.toBeInTheDocument();

    act(() => {
      source.emitTransportError();
    });
    await waitFor(() => {
      expect(screen.getByText('Conexión degradada')).toBeInTheDocument();
    });

    act(() => {
      source.emitOpen();
    });
    await waitFor(() => {
      expect(screen.queryByText('Conexión degradada')).not.toBeInTheDocument();
    });
  });
});

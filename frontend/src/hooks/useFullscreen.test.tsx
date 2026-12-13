import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useFullscreen } from './useFullscreen';
import { makeFakeFullscreenDocument } from '../test/fakeFullscreen';

function Harness({ doc }: { doc: ReturnType<typeof makeFakeFullscreenDocument> }) {
  const { isFullscreen, supported, toggle } = useFullscreen({ document: doc as unknown as Document });
  return (
    <div>
      <span data-testid="supported">{String(supported)}</span>
      <span data-testid="active">{String(isFullscreen)}</span>
      <button type="button" onClick={() => void toggle()}>
        toggle
      </button>
    </div>
  );
}

describe('useFullscreen', () => {
  afterEach(() => {
    cleanup();
  });

  it('cuando no hay soporte lo expone y toggle no hace nada', async () => {
    const doc = makeFakeFullscreenDocument({ supported: false });
    render(<Harness doc={doc} />);

    expect(screen.getByTestId('supported')).toHaveTextContent('false');
    expect(screen.getByTestId('active')).toHaveTextContent('false');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    });

    expect(doc.requestFullscreen).not.toHaveBeenCalled();
    expect(screen.getByTestId('active')).toHaveTextContent('false');
  });

  it('al pulsar entra y sale de pantalla completa y refleja el estado', async () => {
    const doc = makeFakeFullscreenDocument({ supported: true });
    render(<Harness doc={doc} />);

    expect(screen.getByTestId('supported')).toHaveTextContent('true');
    expect(screen.getByTestId('active')).toHaveTextContent('false');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    });

    expect(doc.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('active')).toHaveTextContent('true');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    });

    expect(doc.exitFullscreenMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('active')).toHaveTextContent('false');
  });

  it('si requestFullscreen rechaza, toggle no propaga el rechazo y no entra en fullscreen', async () => {
    const doc = makeFakeFullscreenDocument({ supported: true });
    doc.requestFullscreen.mockRejectedValueOnce(new Error('denied'));
    render(<Harness doc={doc} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    });

    expect(doc.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('active')).toHaveTextContent('false');
  });

  it('si exitFullscreen rechaza, toggle no propaga el rechazo y sigue en fullscreen', async () => {
    const doc = makeFakeFullscreenDocument({ supported: true, fullscreen: true });
    doc.exitFullscreenMock.mockRejectedValueOnce(new Error('denied'));
    render(<Harness doc={doc} />);

    expect(screen.getByTestId('active')).toHaveTextContent('true');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    });

    expect(doc.exitFullscreenMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('active')).toHaveTextContent('true');
  });
});

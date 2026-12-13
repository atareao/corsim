import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { FullscreenToggle } from './FullscreenToggle';
import { makeFakeFullscreenDocument } from '../../test/fakeFullscreen';

describe('FullscreenToggle', () => {
  afterEach(() => {
    cleanup();
  });

  it('al pulsar entra y sale de pantalla completa, con aria-pressed y etiqueta accesible', async () => {
    const doc = makeFakeFullscreenDocument({ supported: true });
    render(<FullscreenToggle document={doc} />);

    const button = screen.getByTestId('fullscreen-toggle');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAttribute('aria-label', 'Pantalla completa');

    fireEvent.click(button);
    expect(doc.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-label', 'Salir de pantalla completa');

    fireEvent.click(screen.getByTestId('fullscreen-toggle'));
    expect(doc.exitFullscreenMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-label', 'Pantalla completa');
  });

  it('sin soporte no rompe la app (control oculto)', () => {
    const doc = makeFakeFullscreenDocument({ supported: false });
    render(<FullscreenToggle document={doc} />);
    expect(screen.queryByTestId('fullscreen-toggle')).not.toBeInTheDocument();
  });

  it('si requestFullscreen rechaza, el control no rompe y permanece sin pulsar', async () => {
    const doc = makeFakeFullscreenDocument({ supported: true });
    doc.requestFullscreen.mockRejectedValueOnce(new Error('denied'));
    render(<FullscreenToggle document={doc} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId('fullscreen-toggle'));
    });

    expect(doc.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('fullscreen-toggle')).toHaveAttribute('aria-label', 'Pantalla completa');
  });
});

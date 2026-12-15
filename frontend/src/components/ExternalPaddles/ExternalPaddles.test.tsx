import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExternalPaddles } from './ExternalPaddles';

describe('ExternalPaddles (accesorio Palas)', () => {
  afterEach(() => cleanup());

  const defaultProps = {
    armed: true,
    visible: true,
    onPaddleShock: vi.fn(),
  };

  it('renderiza dos palas (izq=apex, der=esternón) con botón de descarga cada una', () => {
    render(<ExternalPaddles {...defaultProps} />);

    expect(screen.getByRole('button', { name: 'Botón de descarga pala izquierda' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Botón de descarga pala derecha' })).toBeInTheDocument();
  });

  it('no emite shock con una sola pala pulsada y muestra indicación', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    fireEvent.pointerDown(leftBtn);

    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
    expect(screen.getByText('Pulse ambos botones para descargar')).toBeInTheDocument();

    fireEvent.pointerUp(leftBtn);
    expect(screen.queryByText('Pulse ambos botones para descargar')).not.toBeInTheDocument();
  });

  it('no emite shock con una sola pala pulsada (derecha) y muestra indicación', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });
    fireEvent.pointerDown(rightBtn);

    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
    expect(screen.getByText('Pulse ambos botones para descargar')).toBeInTheDocument();
  });

  it('emite shock UNA SOLA VEZ cuando ambas palas están pulsadas y está armado', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });

    fireEvent.pointerDown(leftBtn);
    fireEvent.pointerDown(rightBtn);

    expect(defaultProps.onPaddleShock).toHaveBeenCalledTimes(1);
  });

  it('no emite shock si no está armado aunque ambas palas estén pulsadas', () => {
    render(<ExternalPaddles {...defaultProps} armed={false} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });

    fireEvent.pointerDown(leftBtn);
    fireEvent.pointerDown(rightBtn);

    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
  });

  it('no emite shock retroactivamente al armarse tras haber pulsado ambas palas sin estar armado', () => {
    const { rerender } = render(<ExternalPaddles {...defaultProps} armed={false} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });

    // Pulsar ambas SIN estar armado
    fireEvent.pointerDown(leftBtn);
    fireEvent.pointerDown(rightBtn);
    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();

    // Soltar y re-renderizar CON armed=true
    fireEvent.pointerUp(leftBtn);
    fireEvent.pointerUp(rightBtn);
    rerender(<ExternalPaddles {...defaultProps} armed={true} />);

    // No debe disparar retroactivamente sin nueva interacción
    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
  });

  it('no renderiza nada cuando visible=false', () => {
    render(<ExternalPaddles {...defaultProps} visible={false} />);

    expect(screen.queryByRole('button', { name: 'Botón de descarga pala izquierda' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Botón de descarga pala derecha' })).not.toBeInTheDocument();
  });

  it('soporta teclado: keydown Space/Enter añade al conjunto y dispara con ambas', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });

    fireEvent.keyDown(leftBtn, { key: ' ', code: 'Space' });
    fireEvent.keyDown(rightBtn, { key: ' ', code: 'Space' });

    expect(defaultProps.onPaddleShock).toHaveBeenCalledTimes(1);
  });

  it('pointerleave/pointercancel limpian el conjunto pulsado', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    fireEvent.pointerDown(leftBtn);
    fireEvent.pointerLeave(leftBtn);

    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });
    fireEvent.pointerDown(rightBtn);

    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
  });

  it('pointercancel limpia el conjunto y la indicación', () => {
    render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    fireEvent.pointerDown(leftBtn);
    expect(screen.getByText('Pulse ambos botones para descargar')).toBeInTheDocument();

    fireEvent.pointerCancel(leftBtn);
    expect(screen.queryByText('Pulse ambos botones para descargar')).not.toBeInTheDocument();

    // Segunda pala no debe disparar porque el conjunto se limpió
    const rightBtn = screen.getByRole('button', { name: 'Botón de descarga pala derecha' });
    fireEvent.pointerDown(rightBtn);
    expect(defaultProps.onPaddleShock).not.toHaveBeenCalled();
  });

  it('limpia timeout de hint al desmontar (sin warning de timeout pendiente)', () => {
    vi.useFakeTimers();
    const { unmount } = render(<ExternalPaddles {...defaultProps} />);

    const leftBtn = screen.getByRole('button', { name: 'Botón de descarga pala izquierda' });
    fireEvent.pointerDown(leftBtn);
    expect(screen.getByText('Pulse ambos botones para descargar')).toBeInTheDocument();

    // Desmontar antes de que expire el timeout del hint
    unmount();

    // Avanzar timers: no debe haber callbacks pendientes que fallen
    expect(() => vi.advanceTimersByTime(3000)).not.toThrow();
    vi.useRealTimers();
  });
});
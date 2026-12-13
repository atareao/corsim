import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Chassis } from './Chassis';

interface MockMql {
  matches: boolean;
  media: string;
  onchange: null;
  addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => void;
  removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => void;
  dispatch: (next: boolean) => void;
  addListener: () => void;
  removeListener: () => void;
  dispatchEvent: () => boolean;
}

function mockMatchMedia(matches: boolean): MockMql {
  const listeners: Array<(e: MediaQueryListEvent) => void> = [];
  const mql: MockMql = {
    matches,
    media: '(orientation: portrait)',
    onchange: null,
    addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.push(cb),
    removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    },
    dispatch(next: boolean) {
      mql.matches = next;
      listeners.forEach((cb) => cb({ matches: next } as MediaQueryListEvent));
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
  };
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mql as unknown as MediaQueryList));
  return mql;
}

describe('Chassis', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renderiza branding, cuerpo/bezel y composición 72/28', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    expect(screen.getByText('mindray')).toBeInTheDocument();
    expect(screen.getByText(/BeneHeart/)).toBeInTheDocument();

    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');
    const body = screen.getByTestId('chassis-body');
    const bezel = screen.getByTestId('chassis-bezel');

    expect(body).toContainElement(bezel);
    expect(bezel).toContainElement(touchscreen);
    expect(bezel).toContainElement(physical);

    expect(touchscreen.style.flexBasis).toContain('72%');
    expect(physical.style.flexBasis).toContain('28%');
  });

  it('arranca apagado y Power enciende/apaga la monitorización', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'off');
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'on');
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'off');
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();
  });

  it('full-viewport por defecto: ocupa todo el viewport sin marco 4:3 ni letterbox', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    const body = screen.getByTestId('chassis-body');
    const frame = screen.getByTestId('chassis-frame');
    const bezel = screen.getByTestId('chassis-bezel');

    // altura completa de viewport, sin aspect-ratio fijo 4/3 ni maxWidth de réplica
    expect(body.style.height).toBe('100dvh');
    expect(body.style.overflow).toBe('hidden');
    expect(frame.style.aspectRatio).toBe('');
    expect(frame.style.maxWidth).toBe('none');
    expect(frame.style.width).toBe('100%');
    expect(frame.style.height).toBe('100%');
    // sin letterboxing: el body alinea stretch/normal
    expect(bezel.style.flexDirection).toBe('row');
  });

  it('apaisado: pantalla izquierda + botonería derecha (data-orientation landscape)', () => {
    mockMatchMedia(false); // no portrait => landscape
    render(<Chassis />);

    const chassis = screen.getByTestId('chassis-frame');
    const bezel = screen.getByTestId('chassis-bezel');
    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');

    expect(chassis).toHaveAttribute('data-orientation', 'landscape');
    expect(chassis).toHaveAttribute('data-replica', 'false');
    expect(bezel.style.flexDirection).toBe('row');
    expect(touchscreen.style.flexBasis).toContain('72%');
    expect(physical.style.flexBasis).toContain('28%');
    // orden: touchscreen antes que panel
    expect(
      touchscreen.compareDocumentPosition(physical) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('vertical: botonería abajo y pantalla arriba (data-orientation portrait)', () => {
    mockMatchMedia(true); // portrait
    render(<Chassis />);

    const chassis = screen.getByTestId('chassis-frame');
    const bezel = screen.getByTestId('chassis-bezel');
    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');

    expect(chassis).toHaveAttribute('data-orientation', 'portrait');
    expect(bezel.style.flexDirection).toBe('column');
    // pantalla arriba, botonería abajo
    expect(
      touchscreen.compareDocumentPosition(physical) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('modo réplica opcional: off por defecto, toggle ida y vuelta restaura 4:3 centrado', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    const frame = screen.getByTestId('chassis-frame');
    const toggle = screen.getByRole('button', { name: 'Modo réplica' });

    // off por defecto (full-screen)
    expect(frame).toHaveAttribute('data-replica', 'false');
    expect(frame.style.aspectRatio).toBe('');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    // activar réplica -> 4:3 centrado
    fireEvent.click(toggle);
    expect(frame).toHaveAttribute('data-replica', 'true');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(frame.style.aspectRatio).toBe('4 / 3');
    expect(frame.style.maxWidth).not.toBe('none');

    // desactivar -> vuelve a full-screen
    fireEvent.click(toggle);
    expect(frame).toHaveAttribute('data-replica', 'false');
    expect(frame.style.aspectRatio).toBe('');
    expect(frame.style.maxWidth).toBe('none');
  });
});

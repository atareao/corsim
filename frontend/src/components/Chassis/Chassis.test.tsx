import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { colors, responsive } from '../../theme/tokens';
import { Chassis } from './Chassis';

vi.mock('../../hooks/useFullscreen', () => ({
  useFullscreen: () => ({ isFullscreen: false, supported: true, toggle: () => Promise.resolve() }),
}));

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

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

    // La marca va SOBRE el bisel oscuro, no en una barra dentro de la pantalla
    expect(bezel).toContainElement(screen.getByText('mindray'));
    expect(bezel).toContainElement(screen.getByText(/BeneHeart/));

    expect(touchscreen.style.flexBasis).toContain('79%');
    expect(physical.style.flexBasis).toContain('21%');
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
    const screenRow = screen.getByTestId('chassis-screen-row');

    // altura completa de viewport, sin aspect-ratio fijo 4/3 ni maxWidth de réplica
    expect(body.style.height).toBe('100dvh');
    expect(body.style.overflow).toBe('hidden');
    expect(frame.style.aspectRatio).toBe('');
    expect(frame.style.maxWidth).toBe('none');
    expect(frame.style.width).toBe('100%');
    expect(frame.style.height).toBe('100%');
    // sin letterboxing: la fila pantalla+botonería va en horizontal
    expect(screenRow.style.flexDirection).toBe('row');
  });

  it('apaisado: pantalla izquierda + botonería derecha (data-orientation landscape)', () => {
    mockMatchMedia(false); // no portrait => landscape
    render(<Chassis />);

    const chassis = screen.getByTestId('chassis-frame');
    const screenRow = screen.getByTestId('chassis-screen-row');
    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');

    expect(chassis).toHaveAttribute('data-orientation', 'landscape');
    expect(chassis).toHaveAttribute('data-replica', 'false');
    expect(screenRow.style.flexDirection).toBe('row');
    expect(touchscreen.style.flexBasis).toContain('79%');
    expect(physical.style.flexBasis).toContain('21%');
    // orden: touchscreen antes que panel
    expect(
      touchscreen.compareDocumentPosition(physical) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('vertical: botonería abajo y pantalla arriba (data-orientation portrait)', () => {
    mockMatchMedia(true); // portrait
    render(<Chassis />);

    const chassis = screen.getByTestId('chassis-frame');
    const screenRow = screen.getByTestId('chassis-screen-row');
    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');

    expect(chassis).toHaveAttribute('data-orientation', 'portrait');
    expect(screenRow.style.flexDirection).toBe('column');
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

  it('carcasa gris claro con bisel oscuro: el frame usa el token de cuerpo claro', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    const frame = screen.getByTestId('chassis-frame');
    const bezel = screen.getByTestId('chassis-bezel');

    expect(frame.style.backgroundColor).toBe(hexToRgb(colors.bodyLight));
    expect(bezel.style.backgroundColor).toBe(hexToRgb(colors.bezel));
    // rejilla de altavoz como banda inferior a ancho completo (en el frame)
    expect(frame).toContainElement(screen.getByTestId('speaker-strip'));
  });

  it('el bisel y el marco aplican los tokens geométricos responsive', () => {
    mockMatchMedia(false);
    render(<Chassis />);

    const frame = screen.getByTestId('chassis-frame');
    const bezel = screen.getByTestId('chassis-bezel');

    expect(bezel.style.padding).toBe(responsive.bezelPadding);
    expect(frame.style.padding).toBe(responsive.chassisFramePadding);
  });

  it('modo réplica oculta pill de instructor y fullscreen; al desactivar vuelven y la marca sigue en el bisel', () => {
    mockMatchMedia(false);
    render(<Chassis instructorHref="/instructor?session=s1" instructorSessionId="s1" />);

    const bezel = screen.getByTestId('chassis-bezel');
    const toggle = screen.getByRole('button', { name: 'Modo réplica' });

    // fuera de réplica: afordancias de app accesibles
    expect(screen.getByTestId('instructor-link')).toBeInTheDocument();
    expect(screen.getByTestId('fullscreen-toggle')).toBeInTheDocument();

    // en réplica: no existen en el equipo real -> fuera del DOM
    fireEvent.click(toggle);
    expect(screen.queryByTestId('instructor-link')).not.toBeInTheDocument();
    expect(screen.queryByTestId('fullscreen-toggle')).not.toBeInTheDocument();
    // la marca sigue sobre el bisel
    expect(bezel).toContainElement(screen.getByText('mindray'));
    expect(bezel).toContainElement(screen.getByText(/BeneHeart/));

    // al desactivar réplica vuelven las afordancias
    fireEvent.click(toggle);
    expect(screen.getByTestId('instructor-link')).toBeInTheDocument();
    expect(screen.getByTestId('fullscreen-toggle')).toBeInTheDocument();
  });
});

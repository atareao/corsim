import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StatusBar } from './StatusBar';
import { StatusClock } from './StatusClock';

describe('StatusBar (bloque 4)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:30:00Z'));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('4.1 muestra perfil, fuente/gain, alerta y reloj estando encendido', () => {
    render(<StatusBar poweredOn />);

    // perfil
    expect(screen.getByText('Adulto')).toBeInTheDocument();
    // fuente/gain (por defecto Elect, x2)
    expect(screen.getByTestId('signal-source')).toHaveTextContent('Elect');
    expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');
    // alerta neutra por defecto
    expect(screen.getByTestId('alert-banner')).toBeInTheDocument();
    // reloj
    expect(screen.getByTestId('status-clock')).toHaveTextContent(/\d{2}:\d{2}/);
  });

  it('4.1 el perfil es conmutable Adulto/Pediátrico', () => {
    render(<StatusBar poweredOn />);

    const profile = screen.getByRole('button', { name: /perfil de paciente/i });
    expect(profile).toHaveTextContent('Adulto');
    expect(profile).toHaveAttribute('aria-label', 'Perfil de paciente: Adulto');
    fireEvent.click(profile);
    expect(profile).toHaveTextContent('Pediátrico');
    expect(profile).toHaveAttribute('aria-label', 'Perfil de paciente: Pediátrico');
    fireEvent.click(profile);
    expect(profile).toHaveTextContent('Adulto');
  });

  it('4.3 la etiqueta de fuente refleja accessory (Elect/Parche/Palas) y muestra x2', () => {
    const { rerender } = render(<StatusBar poweredOn accessory="Elect" />);
    expect(screen.getByTestId('signal-source')).toHaveTextContent('Elect');
    expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');

    rerender(<StatusBar poweredOn accessory="Parche" />);
    expect(screen.getByTestId('signal-source')).toHaveTextContent('Parche');
    expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');

    rerender(<StatusBar poweredOn accessory="Palas" />);
    expect(screen.getByTestId('signal-source')).toHaveTextContent('Palas');
    expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');
  });

  it('4.5 AlertBanner neutro por defecto y crítico (rojo) con alerta activa', () => {
    const { rerender } = render(<StatusBar poweredOn />);

    const neutral = screen.getByTestId('alert-banner');
    expect(neutral).not.toHaveTextContent('Alarm desac');
    expect(neutral).toHaveAttribute('data-alert', 'neutral');

    rerender(<StatusBar poweredOn alert={{ message: 'Alarm desac', critical: true }} />);
    const critical = screen.getByTestId('alert-banner');
    expect(critical).toHaveTextContent('Alarm desac');
    expect(critical).toHaveAttribute('data-alert', 'critical');
  });

  it('el reloj avanza', () => {
    render(<StatusBar poweredOn />);
    const before = screen.getByTestId('status-clock').textContent;
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    const after = screen.getByTestId('status-clock').textContent;
    expect(after).not.toBe(before);
  });
  it('StatusClock muestra --:-- al apagar (sin hora stale) y recupera la hora al encender', () => {
    const { rerender } = render(<StatusClock poweredOn />);

    expect(screen.getByTestId('status-clock')).toHaveTextContent(/^\d{2}:\d{2}$/);

    rerender(<StatusClock poweredOn={false} />);
    expect(screen.getByTestId('status-clock')).toHaveTextContent('--:--');

    rerender(<StatusClock poweredOn />);
    expect(screen.getByTestId('status-clock')).toHaveTextContent(/^\d{2}:\d{2}$/);
  });

});

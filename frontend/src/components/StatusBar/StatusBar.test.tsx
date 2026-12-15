import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { colors } from '../../theme/tokens';
import { SignalSource } from './SignalSource';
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

    expect(screen.getByText('Adulto')).toBeInTheDocument();
    expect(screen.getByTestId('alert-banner')).toBeInTheDocument();
    expect(screen.getByTestId('status-clock')).toHaveTextContent(/\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}/);
  });

  it('4.1 el perfil muestra Adulto por defecto y permite cambiar entre 3 categorías', () => {
    render(<StatusBar poweredOn />);

    const profile = screen.getByTestId('patient-profile');
    expect(profile).toHaveTextContent('Adulto');
    expect(profile).toHaveAttribute('aria-label', 'Perfil de paciente: Adulto');
    expect(profile).toHaveAttribute('data-profile', 'Adult');

    fireEvent.click(profile);
    expect(screen.getByTestId('patient-profile-options')).toBeInTheDocument();
    expect(screen.getByTestId('patient-profile-option-Adult')).toBeInTheDocument();
    expect(screen.getByTestId('patient-profile-option-Pediatric')).toBeInTheDocument();
    expect(screen.getByTestId('patient-profile-option-Neonate')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('patient-profile-option-Pediatric'));
    expect(screen.getByTestId('patient-profile')).toHaveTextContent('Ped.');
    expect(screen.getByTestId('patient-profile')).toHaveAttribute('data-profile', 'Pediatric');
    expect(screen.getByTestId('patient-profile')).toHaveAttribute('aria-label', 'Perfil de paciente: Ped.');

    fireEvent.click(screen.getByTestId('patient-profile'));
    fireEvent.click(screen.getByTestId('patient-profile-option-Neonate'));
    expect(screen.getByTestId('patient-profile')).toHaveTextContent('Neon.');
    expect(screen.getByTestId('patient-profile')).toHaveAttribute('data-profile', 'Neonate');
  });

  it('4.3 la etiqueta de fuente refleja accessory (Elect/Parche/Palas) y muestra x2', () => {
    const { rerender } = render(<SignalSource accessory="Elect" />);

    rerender(<SignalSource accessory="Parche" />);
    expect(screen.getByTestId('signal-source')).toHaveTextContent('Parche');
    expect(screen.getByTestId('signal-source')).toHaveTextContent('x2');

    rerender(<SignalSource accessory="Palas" />);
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

  it('(c) banner central: neutro sin alerta (sin «Monitorización») y rojo crítico con icono mute', () => {
    const { rerender } = render(<StatusBar poweredOn />);

    const neutral = screen.getByTestId('alert-banner');
    expect(neutral).toHaveAttribute('data-alert', 'neutral');
    expect(neutral).not.toHaveTextContent('Monitorización');
    expect(neutral).toHaveStyle({ backgroundColor: colors.bannerInfoBg });
    expect(screen.queryByTestId('alert-mute-icon')).not.toBeInTheDocument();
    expect(screen.getByTestId('resuscitation-timer')).toHaveStyle({
      backgroundColor: colors.screenOff,
      fontSize: '32px',
    });

    rerender(<StatusBar poweredOn alert={{ message: 'FC alta', critical: true }} />);
    const critical = screen.getByTestId('alert-banner');
    expect(critical).toHaveAttribute('data-alert', 'critical');
    expect(critical).toHaveTextContent('FC alta');
    expect(critical).toHaveStyle({ backgroundColor: colors.bannerCriticalBg });
    expect(screen.getByTestId('alert-mute-icon')).toBeInTheDocument();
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

    expect(screen.getByTestId('status-clock')).toHaveTextContent(/^\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}$/);

    rerender(<StatusClock poweredOn={false} />);
    expect(screen.getByTestId('status-clock')).toHaveTextContent('--:--');

    rerender(<StatusClock poweredOn />);
    expect(screen.getByTestId('status-clock')).toHaveTextContent(/^\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}$/);
  });
});

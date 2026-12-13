import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TherapyArea } from './TherapyArea';

describe('TherapyArea (bloque 6, integración pestañas + acciones)', () => {
  afterEach(() => cleanup());

  it('6.3 el botón abre el panel y la X lo cierra, Función Desfib/Marcap lo reabre', () => {
    render(<TherapyArea energyJoules={200} />);

    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cerrar panel de terapia/i }));
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  it('6.1 la pestaña Manual activa muestra la energía seleccionada', () => {
    render(<TherapyArea energyJoules={300} />);

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    expect(screen.getByTestId('therapy-energy')).toHaveTextContent('300');
  });

  it('6.5 Rest. alarma avisa al padre (silenciar alarma)', () => {
    const onSilenceAlarm = vi.fn();
    render(<TherapyArea energyJoules={200} onSilenceAlarm={onSilenceAlarm} />);

    fireEvent.click(screen.getByRole('button', { name: 'Rest. alarma' }));
    expect(onSilenceAlarm).toHaveBeenCalledTimes(1);
  });
});

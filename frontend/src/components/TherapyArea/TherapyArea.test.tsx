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

describe('TherapyArea vertical (issue #17 pulido)', () => {
  afterEach(() => cleanup());

  it('portrait: panel a contenido completo sin overflow auto y fila de fármacos visible', () => {
    render(<TherapyArea energyJoules={200} orientation="portrait" />);

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    const area = screen.getByTestId('therapy-area');
    expect(area).toHaveAttribute('data-orientation', 'portrait');
    // el área no encoge: crece al contenido del panel
    expect(area.style.flex).toBe('0 0 auto');

    const panel = screen.getByTestId('therapy-panel');
    expect(panel.style.overflow).toBe('visible');
    expect(panel.style.flex).toBe('0 0 auto');
    expect(panel.style.maxHeight).toContain('dvh');

    // fila de fármacos (RcpEventBar) dentro del panel, sin scroll intermedio
    expect(screen.getByTestId('rcp-event-bar')).toBeInTheDocument();
    expect(screen.getByText('Adrenalina 1 mg')).toBeInTheDocument();
    expect(screen.getByText('Amiodarona 300 mg')).toBeInTheDocument();

    const tabpanel = screen.getByRole('tabpanel');
    expect(tabpanel.style.overflow).toBe('visible');
  });

  it('portrait Manual y Marcap también completos (CPM/ciclo y Frec/Salida)', () => {
    render(<TherapyArea energyJoules={200} orientation="portrait" cpm={110} cycleSecondsRemaining={100} />);

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    expect(screen.getByTestId('therapy-panel')).toBeInTheDocument();
    expect(screen.getByRole('tabpanel').style.overflow).toBe('visible');

    fireEvent.click(screen.getByRole('tab', { name: 'Marcap' }));
    expect(screen.getByRole('tabpanel').style.overflow).toBe('visible');
    expect(screen.getByTestId('therapy-panel').style.overflow).toBe('visible');
  });

  it('landscape: sin regresión, panel flexible con scroll interno acotado', () => {
    render(<TherapyArea energyJoules={200} orientation="landscape" />);

    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    const panel = screen.getByTestId('therapy-panel');
    expect(panel.style.overflow).toBe('auto');
    expect(panel.style.flex).toBe('1 1 auto');
    expect(screen.getByTestId('therapy-area')).toHaveAttribute('data-orientation', 'landscape');
  });
});

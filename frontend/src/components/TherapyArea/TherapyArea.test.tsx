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

  it('propaga frozen a QuickActions (Reanudar trazados)', () => {
    render(<TherapyArea energyJoules={200} frozen />);
    expect(screen.getByRole('button', { name: 'Reanudar trazados' })).toBeInTheDocument();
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

describe('TherapyArea P3 (franja terapia + contenido fiel)', () => {
  afterEach(() => cleanup());

  it('panel abierto en landscape reserva la franja 46% y el contenido cabe (scroll interno, sin recorte)', () => {
    render(<TherapyArea energyJoules={200} orientation="landscape" />);
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    const area = screen.getByTestId('therapy-area');
    expect(area).toHaveAttribute('data-open', 'true');
    expect(area.style.flex).toContain('46%');
    expect(area.style.overflow).toBe('hidden');
    expect(screen.getByTestId('therapy-panel').style.overflow).toBe('auto');
    expect(screen.getByTestId('dea-panel')).toBeInTheDocument();
    expect(screen.getByTestId('rcp-event-bar')).toBeInTheDocument();
  });

  it('DEA muestra diagrama y barra de fármacos completa', () => {
    render(<TherapyArea energyJoules={200} orientation="landscape" />);
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    expect(screen.getByTestId('dea-pad-graphic')).toBeInTheDocument();
    expect(screen.getByText('Adrenalina 1 mg')).toBeInTheDocument();
    expect(screen.getByText('Amiodarona 300 mg')).toBeInTheDocument();
    expect(screen.getByText('Atropina')).toBeInTheDocument();
    expect(screen.getByText('Resumen de rescate')).toBeInTheDocument();
  });

  it('Manual muestra gauge CPM, Inic. temp., Selecc energía con −/+ , impedancia y Activar sinc.', () => {
    render(<TherapyArea energyJoules={200} orientation="landscape" cpm={110} cycleSecondsRemaining={100} />);
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));

    expect(screen.getByTestId('cpm-gauge')).toBeInTheDocument();
    expect(screen.getByText(/Inic\. temp\./i)).toBeInTheDocument();
    expect(screen.getByText(/Selecc energía/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bajar energía' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subir energía' })).toBeInTheDocument();
    expect(screen.getByTestId('manual-impedance')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Sincronizar cardioversión' })).toHaveTextContent(/Activar sinc\.|Sync ON/);
  });

  it('Marcap muestra Modo Fijo/Demanda, Frec marcap con −/+ y Salida con −/+', () => {
    render(<TherapyArea energyJoules={200} orientation="landscape" />);
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Marcap' }));

    expect(screen.getByRole('button', { name: 'Pacer fijo' })).toHaveTextContent('Fijo');
    expect(screen.getByRole('button', { name: 'Pacer demanda' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pacer demanda' })).toHaveTextContent('Demanda');
    expect(screen.getByText(/Frec marcap/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Disminuir frecuencia marcapasos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aumentar frecuencia marcapasos' })).toBeInTheDocument();
    expect(screen.getByText(/Salida marcap/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Disminuir salida marcapasos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aumentar salida marcapasos' })).toBeInTheDocument();
  });
});

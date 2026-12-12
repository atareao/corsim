import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TherapyTabs } from './TherapyTabs';

describe('TherapyTabs (bloque 6)', () => {
  afterEach(() => cleanup());

  it('6.1 muestra pestañas DEA/Manual/Marcap seleccionables (roles tablist/tab)', () => {
    render(<TherapyTabs open mode="DEA" onModeChange={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole('tablist')).toBeInTheDocument();
    const dea = screen.getByRole('tab', { name: 'DEA' });
    const manual = screen.getByRole('tab', { name: 'Manual' });
    const marcap = screen.getByRole('tab', { name: 'Marcap' });

    expect(dea).toHaveAttribute('aria-selected', 'true');
    expect(manual).toHaveAttribute('aria-selected', 'false');
    expect(marcap).toHaveAttribute('aria-selected', 'false');
  });

  it('6.1 al seleccionar otra pestaña se activa y se avisa', () => {
    const onModeChange = vi.fn();
    const { rerender } = render(
      <TherapyTabs open mode="DEA" onModeChange={onModeChange} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    expect(onModeChange).toHaveBeenCalledWith('Manual');

    rerender(<TherapyTabs open mode="Manual" onModeChange={onModeChange} onClose={vi.fn()} />);
    expect(screen.getByRole('tab', { name: 'Manual' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'DEA' })).toHaveAttribute('aria-selected', 'false');
  });

  it('6.1 muestra el tabpanel de la pestaña activa', () => {
    render(<TherapyTabs open mode="Manual" onModeChange={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByRole('tabpanel')).toBeInTheDocument();
  });

  it('6.3 la X pide cerrar el panel y, cerrado, no hay tablist ni tabpanel', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <TherapyTabs open mode="DEA" onModeChange={vi.fn()} onClose={onClose} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /cerrar panel de terapia/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<TherapyTabs open={false} mode="DEA" onModeChange={vi.fn()} onClose={onClose} />);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument();
  });
});

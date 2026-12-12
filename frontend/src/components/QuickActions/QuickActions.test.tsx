import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuickActions } from './QuickActions';

describe('QuickActions (bloque 6)', () => {
  afterEach(() => cleanup());

  it('6.5 muestra las seis acciones rápidas etiquetadas en español', () => {
    render(<QuickActions />);

    for (const label of [
      'Rest. alarma',
      'Congelar',
      'Registro Rescate',
      'Imprimir',
      'Menú princip',
      'Función Desfib/Marcap',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('6.5 cada acción invoca su callback (Función = toggle del panel de terapia)', () => {
    const onResetAlarm = vi.fn();
    const onFreeze = vi.fn();
    const onRescueRecord = vi.fn();
    const onPrint = vi.fn();
    const onMainMenu = vi.fn();
    const onTherapyToggle = vi.fn();

    render(
      <QuickActions
        onResetAlarm={onResetAlarm}
        onFreeze={onFreeze}
        onRescueRecord={onRescueRecord}
        onPrint={onPrint}
        onMainMenu={onMainMenu}
        onTherapyToggle={onTherapyToggle}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Rest. alarma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Congelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registro Rescate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Menú princip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Función Desfib/Marcap' }));

    expect(onResetAlarm).toHaveBeenCalledTimes(1);
    expect(onFreeze).toHaveBeenCalledTimes(1);
    expect(onRescueRecord).toHaveBeenCalledTimes(1);
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onMainMenu).toHaveBeenCalledTimes(1);
    expect(onTherapyToggle).toHaveBeenCalledTimes(1);
  });
});

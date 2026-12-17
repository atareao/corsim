import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ManualPanel } from './ManualPanel';
import type { ManualStateView } from '../../generated/ManualStateView';

describe('ManualPanel (bloque 6.1)', () => {
  afterEach(() => cleanup());

  function makeState(overrides: Partial<ManualStateView> = {}): ManualStateView {
    return {
      energyJ: 200,
      chargeState: 'idle',
      sync: false,
      impedanceOhm: 51,
      ...overrides,
    };
  }

  it('muestra CPM gauge con valor y rango objetivo', () => {
    render(<ManualPanel manualState={makeState()} accessory="Elect" cpm={110} />);
    const gauge = screen.getByTestId('cpm-gauge');
    expect(gauge).toBeInTheDocument();
    expect(gauge).toHaveTextContent('110');
    expect(gauge).toHaveTextContent('cpm');
    expect(gauge).toHaveTextContent('100–120');
  });

  it('muestra timer de ciclo 2:00 regresivo', () => {
    render(<ManualPanel manualState={makeState()} accessory="Elect" cycleSecondsRemaining={120} />);
    expect(screen.getByTestId('manual-cycle-timer')).toHaveTextContent('02:00');
  });

  it('muestra timer con formato mm:ss', () => {
    render(<ManualPanel manualState={makeState()} accessory="Elect" cycleSecondsRemaining={65} />);
    expect(screen.getByTestId('manual-cycle-timer')).toHaveTextContent('01:05');
  });

  it('selector de energía muestra ENERGY_LADDER y valor actual', () => {
    render(<ManualPanel manualState={makeState({ energyJ: 150 })} accessory="Elect" />);
    const select = screen.getByTestId('manual-energy-select') as HTMLSelectElement;
    expect(select.value).toBe('150');
    // Verifica que incluye valores de la escalera D30 (23 escalones del manual)
    const options = Array.from(select.options).map((o) => Number(o.value));
    expect(options).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360]);
    expect(options).toContain(1);
    expect(options).toContain(200);
    expect(options).toContain(360);
    expect(screen.getByTestId('manual-energy-value')).toHaveTextContent('150 J');
  });

  it('cambiar energía llama onSetEnergy con joules', () => {
    const onSetEnergy = vi.fn();
    render(<ManualPanel manualState={makeState({ energyJ: 200 })} accessory="Elect" onSetEnergy={onSetEnergy} />);
    fireEvent.change(screen.getByTestId('manual-energy-select'), { target: { value: '360' } });
    expect(onSetEnergy).toHaveBeenCalledWith(360);
  });

  it('muestra impedancia', () => {
    render(<ManualPanel manualState={makeState({ impedanceOhm: 51 })} accessory="Elect" />);
    expect(screen.getByTestId('manual-impedance')).toHaveTextContent('51 Ω');
  });

  it('toggle Sync llama onSetSync con valor opuesto', () => {
    const onSetSync = vi.fn();
    render(<ManualPanel manualState={makeState({ sync: false })} accessory="Elect" onSetSync={onSetSync} />);
    fireEvent.click(screen.getByTestId('manual-sync-toggle'));
    expect(onSetSync).toHaveBeenCalledWith(true);
  });

  it('toggle Sync muestra estado ON cuando sync activo', () => {
    render(<ManualPanel manualState={makeState({ sync: true })} accessory="Elect" />);
    expect(screen.getByTestId('manual-sync-toggle')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('manual-sync-toggle')).toHaveTextContent('Sync ON');
    expect(screen.getByTestId('manual-sync-state')).toHaveTextContent('Sincronizado');
  });

  it('botón Charge llama onCharge', () => {
    const onCharge = vi.fn();
    render(<ManualPanel manualState={makeState()} accessory="Elect" onCharge={onCharge} />);
    fireEvent.click(screen.getByTestId('manual-charge-button'));
    expect(onCharge).toHaveBeenCalledTimes(1);
  });

  it('botón Shock llama onShock cuando armado', () => {
    const onShock = vi.fn();
    render(<ManualPanel manualState={makeState({ chargeState: 'armed' })} accessory="Elect" onShock={onShock} />);
    fireEvent.click(screen.getByTestId('manual-shock-button'));
    expect(onShock).toHaveBeenCalledTimes(1);
  });

  it('Shock parpadea naranja cuando armed (data-armed + animation)', () => {
    render(<ManualPanel manualState={makeState({ chargeState: 'armed' })} accessory="Elect" />);
    const btn = screen.getByTestId('manual-shock-button');
    expect(btn).toHaveAttribute('data-armed', 'true');
    expect(btn.style.animation).toContain('shock-flash');
  });

  it('muestra LISTO cuando charged', () => {
    render(<ManualPanel manualState={makeState({ chargeState: 'charged' })} accessory="Elect" />);
    expect(screen.getByTestId('manual-ready')).toHaveTextContent('LISTO');
  });

  it('regla palas: Shock deshabilitado si accessory==Palas', () => {
    render(<ManualPanel manualState={makeState({ chargeState: 'armed' })} accessory="Palas" />);
    const btn = screen.getByTestId('manual-shock-button');
    expect(btn).toBeDisabled();
    expect(screen.getByTestId('manual-paddles-warning')).toHaveTextContent('Shock solo con palas');
    expect(btn.style.animation).toBe('none');
  });

  it('con manualState null usa defaults', () => {
    render(<ManualPanel manualState={null} accessory="Elect" />);
    expect(screen.getByTestId('manual-energy-value')).toHaveTextContent('200 J');
    expect(screen.getByTestId('manual-impedance')).toHaveTextContent('51 Ω');
  });

  it('T4: en Manual se renderizan los botones de eventos RCP', () => {
    render(<ManualPanel manualState={makeState()} accessory="Elect" />);
    // Los botones de eventos RCP deben estar presentes en modo Manual
    expect(screen.getByRole('button', { name: 'Adrenalina 1 mg' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Amiodarona 300 mg' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Atropina' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Intubación traqueal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resumen de rescate' })).toBeInTheDocument();
    // Menú principal aparece una sola vez (trailing del RcpEventBar)
    expect(screen.getAllByRole('button', { name: 'Menú principal' })).toHaveLength(1);
    // Volumen no se muestra en Manual (referencia 05)
    expect(screen.queryByRole('button', { name: 'Volumen' })).not.toBeInTheDocument();
  });
});

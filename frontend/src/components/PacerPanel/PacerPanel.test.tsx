import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PacerPanel } from './PacerPanel';
import type { PacerStateView } from '../../generated/PacerStateView';

describe('PacerPanel (bloque 7.1)', () => {
  afterEach(() => cleanup());

  function makeState(overrides: Partial<PacerStateView> = {}): PacerStateView {
    return {
      mode: 'Demanda',
      ratePpm: 70,
      outputMa: 30,
      enabled: false,
      capture: false,
      ecgElectrodesWarning: false,
      ...overrides,
    };
  }

  it('toggle Fixed/Demand llama onSetMode', () => {
    const onSetMode = vi.fn();
    render(<PacerPanel pacerState={makeState({ mode: 'Demanda' })} accessory="Elect" onSetMode={onSetMode} />);
    fireEvent.click(screen.getByTestId('pacer-mode-fixed'));
    expect(onSetMode).toHaveBeenCalledWith('Fijo');
  });

  it('toggle Demand llama onSetMode con Demanda', () => {
    const onSetMode = vi.fn();
    render(<PacerPanel pacerState={makeState({ mode: 'Fijo' })} accessory="Elect" onSetMode={onSetMode} />);
    fireEvent.click(screen.getByTestId('pacer-mode-demand'));
    expect(onSetMode).toHaveBeenCalledWith('Demanda');
  });

  it('muestra modo activo con aria-pressed', () => {
    render(<PacerPanel pacerState={makeState({ mode: 'Fijo' })} accessory="Elect" />);
    expect(screen.getByTestId('pacer-mode-fixed')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('pacer-mode-demand')).toHaveAttribute('aria-pressed', 'false');
  });

  it('stepper Rate + incrementa en 5 ppm', () => {
    const onSetRate = vi.fn();
    render(<PacerPanel pacerState={makeState({ ratePpm: 70 })} accessory="Elect" onSetRate={onSetRate} />);
    fireEvent.click(screen.getByTestId('pacer-rate-up'));
    expect(onSetRate).toHaveBeenCalledWith(75);
  });

  it('stepper Rate − decrementa en 5 ppm', () => {
    const onSetRate = vi.fn();
    render(<PacerPanel pacerState={makeState({ ratePpm: 70 })} accessory="Elect" onSetRate={onSetRate} />);
    fireEvent.click(screen.getByTestId('pacer-rate-down'));
    expect(onSetRate).toHaveBeenCalledWith(65);
  });

  it('stepper Rate respeta mínimo 40', () => {
    const onSetRate = vi.fn();
    render(<PacerPanel pacerState={makeState({ ratePpm: 40 })} accessory="Elect" onSetRate={onSetRate} />);
    fireEvent.click(screen.getByTestId('pacer-rate-down'));
    expect(onSetRate).toHaveBeenCalledWith(40);
  });

  it('stepper Rate respeta máximo 170', () => {
    const onSetRate = vi.fn();
    render(<PacerPanel pacerState={makeState({ ratePpm: 170 })} accessory="Elect" onSetRate={onSetRate} />);
    fireEvent.click(screen.getByTestId('pacer-rate-up'));
    expect(onSetRate).toHaveBeenCalledWith(170);
  });

  it('stepper Output + incrementa en 5 mA', () => {
    const onSetOutput = vi.fn();
    render(<PacerPanel pacerState={makeState({ outputMa: 30 })} accessory="Elect" onSetOutput={onSetOutput} />);
    fireEvent.click(screen.getByTestId('pacer-output-up'));
    expect(onSetOutput).toHaveBeenCalledWith(35);
  });

  it('stepper Output respeta mínimo 0', () => {
    const onSetOutput = vi.fn();
    render(<PacerPanel pacerState={makeState({ outputMa: 0 })} accessory="Elect" onSetOutput={onSetOutput} />);
    fireEvent.click(screen.getByTestId('pacer-output-down'));
    expect(onSetOutput).toHaveBeenCalledWith(0);
  });

  it('stepper Output respeta máximo 200', () => {
    const onSetOutput = vi.fn();
    render(<PacerPanel pacerState={makeState({ outputMa: 200 })} accessory="Elect" onSetOutput={onSetOutput} />);
    fireEvent.click(screen.getByTestId('pacer-output-up'));
    expect(onSetOutput).toHaveBeenCalledWith(200);
  });

  it('banner "Electrodos ECG requeridos" visible sin estado del servidor si accessory!=Elect', () => {
    render(<PacerPanel pacerState={null} accessory="Parche" />);
    expect(screen.getByTestId('pacer-electrodes-warning')).toHaveTextContent('Electrodos ECG requeridos');
  });

  it('respeta el booleano del servidor cuando hay estado (false oculta aunque accessory!=Elect)', () => {
    render(<PacerPanel pacerState={makeState({ ecgElectrodesWarning: false })} accessory="Parche" />);
    expect(screen.queryByTestId('pacer-electrodes-warning')).not.toBeInTheDocument();
  });

  it('banner oculto si accessory==Elect y sin warning', () => {
    render(<PacerPanel pacerState={makeState()} accessory="Elect" />);
    expect(screen.queryByTestId('pacer-electrodes-warning')).not.toBeInTheDocument();
  });

  it('banner visible si ecgElectrodesWarning true aunque accessory Elect', () => {
    render(<PacerPanel pacerState={makeState({ ecgElectrodesWarning: true })} accessory="Elect" />);
    expect(screen.getByTestId('pacer-electrodes-warning')).toBeInTheDocument();
  });

  it('botones Bloq. pant. y Rest. alarma disparan callbacks', () => {
    const onBlock = vi.fn();
    const onReset = vi.fn();
    render(<PacerPanel pacerState={makeState()} accessory="Elect" onBlockScreen={onBlock} onResetAlarm={onReset} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bloq. pant.' }));
    expect(onBlock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Rest. alarma' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('toggle enabled llama onSetEnabled', () => {
    const onSetEnabled = vi.fn();
    render(<PacerPanel pacerState={makeState({ enabled: false })} accessory="Elect" onSetEnabled={onSetEnabled} />);
    fireEvent.click(screen.getByTestId('pacer-enabled-toggle'));
    expect(onSetEnabled).toHaveBeenCalledWith(true);
  });

  it('muestra valores Rate/Output por defecto', () => {
    render(<PacerPanel pacerState={makeState({ ratePpm: 70, outputMa: 30 })} accessory="Elect" />);
    expect(screen.getByTestId('pacer-rate-value')).toHaveTextContent('70 ppm');
    expect(screen.getByTestId('pacer-output-value')).toHaveTextContent('30 mA');
  });

  it('con pacerState null usa defaults Demanda 70/30', () => {
    render(<PacerPanel pacerState={null} accessory="Elect" />);
    expect(screen.getByTestId('pacer-rate-value')).toHaveTextContent('70 ppm');
    expect(screen.getByTestId('pacer-output-value')).toHaveTextContent('30 mA');
    expect(screen.getByTestId('pacer-mode-demand')).toHaveAttribute('aria-pressed', 'true');
  });
});

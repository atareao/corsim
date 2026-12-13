import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeaPanel } from './DeaPanel';
import type { DeaStateView } from '../../generated/DeaStateView';

describe('DeaPanel (bloque 5.1)', () => {
  afterEach(() => cleanup());

  function makeState(state: DeaStateView['state'], shockCount = 0): DeaStateView {
    return { state, shockCount, isShockable: state === 'shockAdvised' || state === 'armed' };
  }

  it('muestra gráfico de parches apex/sternum', () => {
    render(<DeaPanel deaState={makeState('padsConnect')} />);
    expect(screen.getByTestId('dea-pad-graphic')).toBeInTheDocument();
    expect(screen.getByTestId('dea-pad-graphic')).toHaveAttribute('aria-label', 'Colocación de parches');
  });

  it('estado padsConnect muestra "Conectar parches"', () => {
    render(<DeaPanel deaState={makeState('padsConnect')} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('Conectar parches');
  });

  it('estado analyzing muestra "Analizando..."', () => {
    render(<DeaPanel deaState={makeState('analyzing')} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('Analizando...');
  });

  it('estado shockAdvised muestra "Descarga aconsejada" y energía 200 J', () => {
    render(<DeaPanel deaState={makeState('shockAdvised')} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('Descarga aconsejada');
    expect(screen.getByTestId('dea-energy')).toHaveTextContent('200 J');
  });

  it('estado noShockAdvised muestra "No aconseja descarga"', () => {
    render(<DeaPanel deaState={makeState('noShockAdvised')} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('No aconseja descarga');
  });

  it('estado armed muestra "Pulse Shock" y botón Shock habilitado con flash', () => {
    render(<DeaPanel deaState={makeState('armed')} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('Pulse Shock');
    const btn = screen.getByTestId('dea-shock-button');
    expect(btn).toBeEnabled();
    expect(btn.style.animation).toContain('shock-flash');
  });

  it('botón Shock deshabilitado cuando no armed', () => {
    render(<DeaPanel deaState={makeState('analyzing')} />);
    expect(screen.getByTestId('dea-shock-button')).toBeDisabled();
  });

  it('muestra contador de descargas', () => {
    render(<DeaPanel deaState={makeState('delivered', 3)} />);
    expect(screen.getByTestId('dea-shock-count')).toHaveTextContent('3');
  });

  it('botón "Analizar ritmo" llama onStartAnalysis', () => {
    const onStart = vi.fn();
    render(<DeaPanel deaState={makeState('padsConnect')} onStartAnalysis={onStart} />);
    fireEvent.click(screen.getByRole('button', { name: 'Analizar ritmo' }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('botón Shock llama onShock cuando armed', () => {
    const onShock = vi.fn();
    render(<DeaPanel deaState={makeState('armed')} onShock={onShock} />);
    fireEvent.click(screen.getByTestId('dea-shock-button'));
    expect(onShock).toHaveBeenCalledTimes(1);
  });

  it('con deaState null muestra estado por defecto (Conectar parches)', () => {
    render(<DeaPanel deaState={null} />);
    expect(screen.getByTestId('dea-state-text')).toHaveTextContent('Conectar parches');
    expect(screen.getByTestId('dea-shock-count')).toHaveTextContent('0');
  });
});

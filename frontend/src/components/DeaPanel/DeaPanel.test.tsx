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

  it('estado idle muestra «Conecte cable eléctr.»', () => {
    render(<DeaPanel deaState={makeState('idle')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Conecte cable eléctr.');
  });

  it('estado padsConnect muestra «Aplique parches.»', () => {
    render(<DeaPanel deaState={makeState('padsConnect')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Aplique parches.');
  });

  it('estado analyzing muestra «Analizando. No toque al paciente.»', () => {
    render(<DeaPanel deaState={makeState('analyzing')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Analizando. No toque al paciente.');
  });

  it('estado shockAdvised muestra «Descarga recomendada.» y energía 200 J', () => {
    render(<DeaPanel deaState={makeState('shockAdvised')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga recomendada.');
    expect(screen.getByTestId('dea-energy')).toHaveTextContent('200 J');
  });

  it('estado charging muestra «Descarga recomendada.»', () => {
    render(<DeaPanel deaState={makeState('charging')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga recomendada.');
  });

  it('estado noShockAdvised muestra «Descarga no recomendada.»', () => {
    render(<DeaPanel deaState={makeState('noShockAdvised')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga no recomendada.');
  });

  it('estado armed muestra «No toque al paciente. Pulse «Shock».» y botón Shock habilitado con flash', () => {
    render(<DeaPanel deaState={makeState('armed')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('No toque al paciente. Pulse «Shock».');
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

  it('estado delivered muestra «Descarga aplicada.»', () => {
    render(<DeaPanel deaState={makeState('delivered', 1)} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Descarga aplicada.');
  });

  it('estado cancelled muestra «Carga anulada.»', () => {
    render(<DeaPanel deaState={makeState('cancelled')} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Carga anulada.');
  });

  it('los 8 prompts del manual §5.7 por estado', () => {
    const cases: Array<[DeaStateView['state'], string]> = [
      ['idle', 'Conecte cable eléctr.'],
      ['padsConnect', 'Aplique parches.'],
      ['analyzing', 'Analizando. No toque al paciente.'],
      ['shockAdvised', 'Descarga recomendada.'],
      ['charging', 'Descarga recomendada.'],
      ['noShockAdvised', 'Descarga no recomendada.'],
      ['armed', 'No toque al paciente. Pulse «Shock».'],
      ['delivered', 'Descarga aplicada.'],
      ['cancelled', 'Carga anulada.'],
    ];
    for (const [state, expected] of cases) {
      const { unmount } = render(<DeaPanel deaState={makeState(state)} />);
      expect(screen.getByTestId('dea-state-text').textContent, state).toBe(expected);
      unmount();
    }
  });

  it('con deaState null muestra estado por defecto («Conecte cable eléctr.»)', () => {
    render(<DeaPanel deaState={null} />);
    expect(screen.getByTestId('dea-state-text').textContent).toBe('Conecte cable eléctr.');
    expect(screen.getByTestId('dea-shock-count')).toHaveTextContent('0');
  });
});

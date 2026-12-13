import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SendCommandContext } from '../../hooks/useRoom';
import { RcpEventBar } from './RcpEventBar';

function renderWithCommand(sendCommand = vi.fn(async () => {})) {
  return render(
    <SendCommandContext.Provider value={sendCommand as never}>
      <RcpEventBar />
    </SendCommandContext.Provider>,
  );
}

describe('RcpEventBar (bloque 5.2)', () => {
  afterEach(() => cleanup());

  it('renderiza todos los botones RCP', () => {
    renderWithCommand();
    for (const label of [
      'Adrenalina 1 mg',
      'Amiodarona 300 mg',
      'Atropina',
      'Resumen de rescate',
      'Volumen',
      'Menú principal',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
  });

  it('"Adrenalina 1 mg" envía LogEvent kind Adrenaline', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Adrenalina 1 mg' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Adrenaline' });
  });

  it('"Amiodarona 300 mg" envía LogEvent kind Amiodarone', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Amiodarona 300 mg' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Amiodarone' });
  });

  it('"Atropina" envía LogEvent kind Atropine', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Atropina' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Atropine' });
  });

  it('"Resumen de rescate" envía LogEvent kind RescueSummary', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Resumen de rescate' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'RescueSummary' });
  });

  it('"Volumen" envía LogEvent kind Volume', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Volumen' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Volume' });
  });

  it('"Menú principal" envía LogEvent kind MainMenu', () => {
    const send = vi.fn(async () => {});
    renderWithCommand(send);
    fireEvent.click(screen.getByRole('button', { name: 'Menú principal' }));
    expect(send).toHaveBeenCalledWith({ type: 'logEvent', kind: 'MainMenu' });
  });

  it('"Menú principal" con onMainMenu propio no envía comando', () => {
    const send = vi.fn(async () => {});
    const onMainMenu = vi.fn();
    render(
      <SendCommandContext.Provider value={send as never}>
        <RcpEventBar onMainMenu={onMainMenu} />
      </SendCommandContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menú principal' }));
    expect(onMainMenu).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
  });
});

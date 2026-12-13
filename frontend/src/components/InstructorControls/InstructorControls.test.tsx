import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LogEntry } from '../../generated/LogEntry';
import { makeFakeRoomState } from '../../test/fakeEventSource';
import { InstructorControls } from './InstructorControls';

describe('InstructorControls', () => {
  afterEach(() => {
    cleanup();
  });

  it('pulsar FV envía setRhythm Fv y marca el ritmo activo recibido', () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({ rhythm: 'Fv' });

    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    const fv = screen.getByRole('button', { name: 'FV' });
    expect(fv).toHaveAttribute('data-active', 'true');
    expect(fv).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'TV' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setRhythm', rhythm: 'Tv' });
  });

  it('pulsar Palas envía setAccessory Palas', () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({ accessory: 'Elect' });

    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'Palas' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setAccessory', accessory: 'Palas' });
    expect(screen.getByRole('button', { name: 'Elect' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('fijar la impedancia envía setImpedance y muestra el valor actual', () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    });

    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    expect(screen.getByTestId('impedance-current')).toHaveTextContent('51');

    fireEvent.click(screen.getByRole('button', { name: 'Mala (250)' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setImpedance', ohm: 250 });

    const input = screen.getByRole('spinbutton', { name: /impedancia/i });
    fireEvent.change(input, { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fijar impedancia' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setImpedance', ohm: 123 });
  });

  it('los atajos de impedancia envían Normal (51) y Circuito abierto (0)', () => {
    const sendCommand = vi.fn(async () => undefined);
    render(<InstructorControls state={makeFakeRoomState()} logs={[]} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'Normal (51)' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setImpedance', ohm: 51 });

    fireEvent.click(screen.getByRole('button', { name: 'Circuito abierto (0)' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setImpedance', ohm: 0 });
  });

  it('pulsar Adrenalina envía logEvent Adrenaline y el registro muestra el evento', () => {
    const sendCommand = vi.fn(async () => undefined);
    const logs: LogEntry[] = [
      { id: 1n, kind: 'Adrenaline', at: '2026-12-12T10:01:00Z', payload: {} },
    ];

    render(<InstructorControls state={makeFakeRoomState()} logs={logs} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adrenalina 1 mg' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Adrenaline' });

    expect(screen.getByTestId('event-log')).toHaveTextContent('Adrenaline');
  });

  it('impedancia fuera de rango (0..300) no envía el comando', () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    });
    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    const input = screen.getByRole('spinbutton', { name: /impedancia/i });
    fireEvent.change(input, { target: { value: '999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Fijar impedancia' }));

    expect(sendCommand).not.toHaveBeenCalledWith({ type: 'setImpedance', ohm: 999 });
    expect(sendCommand).not.toHaveBeenCalled();
  });

  it('si sendCommand rechaza, muestra un aviso accesible sin bloquear la UI', async () => {
    const sendCommand = vi.fn(async () => {
      throw new Error('red caída');
    });
    render(<InstructorControls state={makeFakeRoomState()} logs={[]} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'TV' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/red caída/);
    });
    // la UI sigue operable: los demás botones siguen presentes/clicables
    expect(screen.getByRole('button', { name: 'FV' })).toBeInTheDocument();
  });

  it('los demás eventos de rescate envían su kind exacto en inglés', () => {
    const sendCommand = vi.fn(async () => undefined);
    render(<InstructorControls state={makeFakeRoomState()} logs={[]} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'Amiodarona 300 mg' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Amiodarone' });

    fireEvent.click(screen.getByRole('button', { name: 'Atropina' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Atropine' });

    fireEvent.click(screen.getByRole('button', { name: 'Intubación' }));
    expect(sendCommand).toHaveBeenCalledWith({ type: 'logEvent', kind: 'Intubation' });
  });
});

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LogEntry } from '../../generated/LogEntry';
import { makeFakeRoomState } from '../../test/fakeEventSource';
import { colors } from '../../theme/tokens';
import { InstructorControls } from './InstructorControls';

/** Convierte un hex `#rrggbb` del token a `rgb(r,g,b)` (forma que devuelve jsdom). */
function hexToRgb(hex: string): string {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgb(${r},${g},${b})`;
}

function normalizeStyle(value: string): string {
  return value.replace(/\s+/g, '');
}

function expectControlStyle(button: HTMLElement, active: boolean): void {
  expect(normalizeStyle(button.style.backgroundColor)).toBe(
    normalizeStyle(hexToRgb(active ? colors.controlBgActive : colors.controlBg)),
  );
  expect(normalizeStyle(button.style.color)).toBe(
    normalizeStyle(hexToRgb(active ? colors.controlTextActive : colors.controlText)),
  );
  if (!active) {
    expect(normalizeStyle(button.style.borderColor)).toBe(normalizeStyle(hexToRgb(colors.controlBorder)));
  }
}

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

  it('los botones usan los tokens de control sobre fondo oscuro: inactivo legible y activo destacado', () => {
    expect(colors.controlBg).toBeDefined();
    expect(colors.controlBgActive).toBeDefined();
    expect(colors.controlBorder).toBeDefined();
    expect(colors.controlText).toBeDefined();
    expect(colors.controlTextActive).toBeDefined();

    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({ rhythm: 'Fv', accessory: 'Elect' });
    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    // Ritmo: activo destacado, inactivo legible.
    expectControlStyle(screen.getByRole('button', { name: 'FV' }), true);
    expectControlStyle(screen.getByRole('button', { name: 'TV' }), false);

    // Accesorio: activo destacado, inactivo legible.
    expectControlStyle(screen.getByRole('button', { name: 'Elect' }), true);
    expectControlStyle(screen.getByRole('button', { name: 'Palas' }), false);

    // Impedancia (atajos) y eventos: estilo inactivo de control.
    expectControlStyle(screen.getByRole('button', { name: 'Mala (250)' }), false);
    expectControlStyle(screen.getByRole('button', { name: 'Fijar impedancia' }), false);
    expectControlStyle(screen.getByRole('button', { name: 'Adrenalina 1 mg' }), false);
  });

  it('tras fijar 250 sin manualState se muestra el último valor fijado con sufijo (fijada)', async () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({ manualState: null });
    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    expect(screen.getByTestId('impedance-current').textContent?.trim()).toBe('-- Ω');

    fireEvent.click(screen.getByRole('button', { name: 'Mala (250)' }));

    await waitFor(() => {
      expect(screen.getByTestId('impedance-current')).toHaveTextContent('250 Ω (fijada)');
    });
    expect(sendCommand).toHaveBeenCalledWith({ type: 'setImpedance', ohm: 250 });
  });

  it('con lectura viva en Manual se muestra el valor sin sufijo (fijada)', () => {
    const sendCommand = vi.fn(async () => undefined);
    const state = makeFakeRoomState({
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    });
    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    const current = screen.getByTestId('impedance-current');
    expect(current.textContent?.trim()).toBe('51 Ω');
    expect(current.textContent).not.toContain('fijada');
  });

  it('si fijar la impedancia falla no se recuerda el valor como fijado', async () => {
    const sendCommand = vi.fn(async () => {
      throw new Error('red caída');
    });
    const state = makeFakeRoomState({ manualState: null });
    render(<InstructorControls state={state} logs={[]} sendCommand={sendCommand} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mala (250)' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/red caída/);
    });
    expect(screen.getByTestId('impedance-current').textContent?.trim()).toBe('-- Ω');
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

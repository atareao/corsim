import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AlarmLimitsModal } from '../components/AlarmLimitsModal/AlarmLimitsModal';
import { MainMenuPanel } from '../components/MainMenu/MainMenuPanel';
import {
  clickAlarmLimitsConfirm,
  clickFocusedMenuButton,
  focusMenuButtonByDial,
  stepFocusedAlarmInput,
} from './dialActions';

describe('dialActions (WS-3)', () => {
  afterEach(() => cleanup());

  it('focusMenuButtonByDial mueve foco entre botones habilitados y lo envuelve', () => {
    render(<MainMenuPanel onClose={vi.fn()} onItemSelect={vi.fn()} />);
    const panel = screen.getByTestId('main-menu-panel');
    const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
    expect(buttons.length).toBeGreaterThan(2);

    expect(focusMenuButtonByDial(1)).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);

    focusMenuButtonByDial(1);
    expect(document.activeElement).toBe(buttons[1]);

    // Envolvente hacia atrás desde el primero.
    (buttons[0] as HTMLButtonElement).focus();
    focusMenuButtonByDial(-1);
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  });

  it('clickFocusedMenuButton pulsa el botón enfocado dentro del menú', () => {
    const onItemSelect = vi.fn();
    render(<MainMenuPanel onClose={vi.fn()} onItemSelect={onItemSelect} />);
    const panel = screen.getByTestId('main-menu-panel');
    const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
    // buttons[0] es la X de cierre; buttons[1] es el primer ítem («Prueba usuario»).
    (buttons[1] as HTMLButtonElement).focus();
    expect(document.activeElement).toBe(buttons[1]);

    expect(clickFocusedMenuButton()).toBe(true);
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Prueba usuario');
  });

  it('stepFocusedAlarmInput incrementa/decrementa un input number del modal y dispara input', () => {
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={vi.fn()} />);
    const hrHigh = screen.getByLabelText(/FC alta/) as HTMLInputElement;
    hrHigh.focus();
    expect(document.activeElement).toBe(hrHigh);
    const before = Number(hrHigh.value);

    expect(stepFocusedAlarmInput(1)).toBe(true);
    expect(Number(hrHigh.value)).toBe(before + 1);

    expect(stepFocusedAlarmInput(-1)).toBe(true);
    expect(Number(hrHigh.value)).toBe(before);
  });

  it('clickAlarmLimitsConfirm solo pulsa Confirmar cuando está habilitado', () => {
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={vi.fn()} />);

    // Inválido: deshabilitado.
    fireEvent.change(screen.getByLabelText(/FC alta/), { target: { value: '10' } });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    expect(clickAlarmLimitsConfirm()).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();

    // Vuelve a válido y confirma.
    fireEvent.change(screen.getByLabelText(/FC alta/), { target: { value: '120' } });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled();
    expect(clickAlarmLimitsConfirm()).toBe(true);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

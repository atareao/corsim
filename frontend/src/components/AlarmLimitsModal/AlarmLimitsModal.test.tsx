import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AlarmLimitsModal } from './AlarmLimitsModal';

describe('AlarmLimitsModal', () => {
  afterEach(() => cleanup());

  it('renderiza los 6 inputs con los valores por defecto', () => {
    render(<AlarmLimitsModal onConfirm={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Límites de alarma' })).toBeInTheDocument();
    expect(screen.getByLabelText(/FC alta/)).toHaveValue(120);
    expect(screen.getByLabelText(/FC baja/)).toHaveValue(50);
    expect(screen.getByLabelText(/SpO2 alta/)).toHaveValue(100);
    expect(screen.getByLabelText(/SpO2 baja/)).toHaveValue(90);
    expect(screen.getByLabelText(/FR alta/)).toHaveValue(30);
    expect(screen.getByLabelText(/FR baja/)).toHaveValue(8);
  });

  it('Confirmar llama a onConfirm con los límites editados', () => {
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/FC alta/), { target: { value: '130' } });
    fireEvent.change(screen.getByLabelText(/SpO2 baja/), { target: { value: '92' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({ hr: [130, 50], spo2: [100, 92], resp: [30, 8] });
  });

  it('Cancelar llama a onClose sin confirmar', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('usa initialLimits cuando se proporcionan', () => {
    render(
      <AlarmLimitsModal
        initialLimits={{ hr: [110, 60], spo2: [98, 94], resp: [24, 10] }}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/FC alta/)).toHaveValue(110);
    expect(screen.getByLabelText(/FR baja/)).toHaveValue(10);
  });

  it('bloquea Confirmar y muestra alerta si high < low; re-habilita al corregir', () => {
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/FC alta/), { target: { value: '40' } }); // menor que baja (50)
    const confirm = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirm).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El límite superior debe ser mayor o igual que el inferior',
    );

    fireEvent.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/FC alta/), { target: { value: '120' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled();
  });

  it('trata input vacío como inválido (NaN) y no confirma', () => {
    const onConfirm = vi.fn();
    render(<AlarmLimitsModal onConfirm={onConfirm} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/FR alta/), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

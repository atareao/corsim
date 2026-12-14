import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RescueRecordModal } from './RescueRecordModal';

const DRUGS = [
  'Adrenalina 1 mg',
  'Amiodarona 300 mg',
  'Lidocaína 100 mg',
  'Atropina 1 mg',
  'Adenosina 6 mg',
  'Dopamina 400 mg',
  'Aminofilina 250 mg',
  'Naloxona 0,4 mg',
];

const TREATMENTS = [
  'Inhalación de oxígeno',
  'Ventilación',
  'Intubación traqueal',
  'Soporte para el cuello',
  'Detener la hemorragia',
  'Vendado',
  'Inmovilizado',
];

describe('RescueRecordModal (registro de rescate del dispositivo)', () => {
  afterEach(() => {
    cleanup();
  });

  it('se renderiza con el título «Registro Rescate» y la X de cierre', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByTestId('rescue-record-modal')).toBeInTheDocument();
    expect(screen.getByText('Registro Rescate')).toBeInTheDocument();
    expect(screen.getByTestId('rescue-record-close')).toBeInTheDocument();
  });

  it('muestra las secciones «Medicina habitual» y «Medici. tratamiento»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByText('Medicina habitual')).toBeInTheDocument();
    expect(screen.getByText('Medici. tratamiento')).toBeInTheDocument();
  });

  it('muestra los 8 fármacos de «Medicina habitual»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    for (const drug of DRUGS) {
      expect(screen.getByRole('button', { name: drug })).toBeInTheDocument();
    }
  });

  it('muestra los 7 tratamientos de «Medici. tratamiento»', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    for (const treatment of TREATMENTS) {
      expect(screen.getByRole('button', { name: treatment })).toBeInTheDocument();
    }
  });

  it('muestra la columna «Hist. clínica» con las filas de ejemplo con hora', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByText('Hist. clínica')).toBeInTheDocument();
    expect(screen.getByText(/08:16:00/)).toBeInTheDocument();
    expect(screen.getByText(/Iniciar rescate/)).toBeInTheDocument();
    expect(screen.getByText(/14:05:27/)).toBeInTheDocument();
    expect(screen.getByText(/Controlar el ritmo/)).toBeInTheDocument();
    expect(screen.getByText(/Monitor/)).toBeInTheDocument();
  });

  it('muestra la barra inferior de acciones', () => {
    render(<RescueRecordModal onClose={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Revisar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registro de constantes vitales' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('los botones no operativos no cierran el modal al pulsarlos', () => {
    const onClose = vi.fn();
    render(<RescueRecordModal onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Adrenalina 1 mg' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it('Escape llama a onClose', () => {
    const onClose = vi.fn();
    render(<RescueRecordModal onClose={onClose} />);

    fireEvent.keyDown(screen.getByTestId('rescue-record-modal'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('«Guardar» y la X llaman a onClose', () => {
    const onClose = vi.fn();
    const { rerender } = render(<RescueRecordModal onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<RescueRecordModal onClose={onClose} />);
    fireEvent.click(screen.getByTestId('rescue-record-close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

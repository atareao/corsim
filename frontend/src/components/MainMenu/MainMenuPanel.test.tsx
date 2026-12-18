import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MainMenuPanel } from './MainMenuPanel';

describe('MainMenuPanel (menú principal del dispositivo)', () => {
  afterEach(() => {
    cleanup();
  });

  it('se renderiza con el título «Menú princip» y la X de cierre', () => {
    render(<MainMenuPanel onClose={vi.fn()} />);

    expect(screen.getByTestId('main-menu-panel')).toBeInTheDocument();
    expect(screen.getByText('Menú princip')).toBeInTheDocument();
    expect(screen.getByTestId('main-menu-close')).toBeInTheDocument();
  });

  it('muestra los ítems de los cuatro grupos (COMÚN, ALARMA, REVISAR, PANTALLA)', () => {
    render(<MainMenuPanel onClose={vi.fn()} />);

    expect(screen.getByText('COMÚN')).toBeInTheDocument();
    expect(screen.getByText('ALARMA')).toBeInTheDocument();
    expect(screen.getByText('REVISAR')).toBeInTheDocument();
    expect(screen.getByText('PANTALLA')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Prueba usuario' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bloq. pant.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gestión pacientes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volumen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Límites' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SI' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Arritmia' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajust.' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Tend. tabulares' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tend. gráficas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eventos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desig. integra.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Estadísticas arrit.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ECG 12 deriv.' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Ajuste de pantalla' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Brillo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Contraste alto' })).toBeInTheDocument();
  });

  it('el ítem «SI» aparece habilitado (pausa de alarmas)', () => {
    render(<MainMenuPanel onClose={vi.fn()} />);

    const si = screen.getByRole('button', { name: 'SI' });
    expect(si).not.toBeDisabled();
    expect(si).not.toHaveAttribute('title', 'No disponible en simulador');
  });

  it('los ítems funcionales llaman a onItemSelect(group,item)', () => {
    const onClose = vi.fn();
    const onItemSelect = vi.fn();
    render(<MainMenuPanel onClose={onClose} onItemSelect={onItemSelect} />);

    fireEvent.click(screen.getByRole('button', { name: 'Prueba usuario' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bloq. pant.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Volumen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Límites' }));
    fireEvent.click(screen.getByRole('button', { name: 'Arritmia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajust.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gestión pacientes' }));
    fireEvent.click(screen.getByRole('button', { name: 'SI' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ajuste de pantalla' }));
    fireEvent.click(screen.getByRole('button', { name: 'Brillo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Contraste alto' }));

    expect(onItemSelect).toHaveBeenCalledTimes(12);
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Prueba usuario');
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Bloq. pant.');
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Volumen');
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Imprimir');
    expect(onItemSelect).toHaveBeenCalledWith('ALARMA', 'Límites');
    expect(onItemSelect).toHaveBeenCalledWith('ALARMA', 'Arritmia');
    expect(onItemSelect).toHaveBeenCalledWith('ALARMA', 'Ajust.');
    expect(onItemSelect).toHaveBeenCalledWith('COMÚN', 'Gestión pacientes');
    expect(onItemSelect).toHaveBeenCalledWith('ALARMA', 'SI');
    expect(onItemSelect).toHaveBeenCalledWith('PANTALLA', 'Ajuste de pantalla');
    expect(onItemSelect).toHaveBeenCalledWith('PANTALLA', 'Brillo');
    expect(onItemSelect).toHaveBeenCalledWith('PANTALLA', 'Contraste alto');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('el ítem «ECG 12 deriv.» no está deshabilitado', () => {
    const onItemSelect = vi.fn();
    render(<MainMenuPanel onClose={vi.fn()} onItemSelect={onItemSelect} />);

    const btn = screen.getByRole('button', { name: 'ECG 12 deriv.' });
    expect(btn).not.toBeDisabled();
    // En simulador el título de "No disponible" ya no aplica al estar habilitado;
    // si el título estuviera puesto, confirmaríamos que no lo tiene:
    expect(btn).not.toHaveAttribute('title', 'No disponible en simulador');
  });

  it('el ítem «ECG 12 deriv.» llama a onItemSelect cuando se pulsa', () => {
    const onItemSelect = vi.fn();
    render(<MainMenuPanel onClose={vi.fn()} onItemSelect={onItemSelect} />);

    fireEvent.click(screen.getByRole('button', { name: 'ECG 12 deriv.' }));

    expect(onItemSelect).toHaveBeenCalledWith('REVISAR', 'ECG 12 deriv.');
  });

  it('la X llama a onClose', () => {
    const onClose = vi.fn();
    render(<MainMenuPanel onClose={onClose} />);

    fireEvent.click(screen.getByTestId('main-menu-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape llama a onClose', () => {
    const onClose = vi.fn();
    render(<MainMenuPanel onClose={onClose} />);

    fireEvent.keyDown(screen.getByTestId('main-menu-panel'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

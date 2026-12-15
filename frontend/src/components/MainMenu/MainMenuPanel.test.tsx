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

  it('el ítem «SI» aparece atenuado/deshabilitado como en la foto', () => {
    render(<MainMenuPanel onClose={vi.fn()} />);

    const si = screen.getByRole('button', { name: 'SI' });
    expect(si).toHaveAttribute('aria-disabled', 'true');
    expect(si.style.opacity).toBe('0.45');
  });

  it('los ítems no operativos se muestran no operativos pero son pulsables sin acción', () => {
    const onClose = vi.fn();
    render(<MainMenuPanel onClose={onClose} />);

    for (const name of ['Prueba usuario', 'Eventos', 'Contraste alto', 'Bloq. pant.']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
    }

    fireEvent.click(screen.getByRole('button', { name: 'Bloq. pant.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eventos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Contraste alto' }));

    expect(onClose).not.toHaveBeenCalled();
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

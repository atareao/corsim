import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Chassis } from './Chassis';

describe('Chassis', () => {
  afterEach(() => cleanup());

  it('renderiza branding, cuerpo/bezel y composición 75/25', () => {
    render(<Chassis />);

    expect(screen.getByText('mindray')).toBeInTheDocument();
    expect(screen.getByText('BeneHeart D30')).toBeInTheDocument();

    const touchscreen = screen.getByTestId('touchscreen');
    const physical = screen.getByTestId('physical-panel');
    const body = screen.getByTestId('chassis-body');
    const bezel = screen.getByTestId('chassis-bezel');

    expect(body).toContainElement(bezel);
    expect(bezel).toContainElement(touchscreen);
    expect(bezel).toContainElement(physical);

    expect(touchscreen.style.flexBasis).toBe('75%');
    expect(physical.style.flexBasis).toBe('25%');
  });

  it('arranca apagado y Power enciende/apaga la monitorización', () => {
    render(<Chassis />);

    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'off');
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'on');
    expect(screen.getByTestId('status-bar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Encender/Apagar' }));
    expect(screen.getByTestId('touchscreen')).toHaveAttribute('data-powered', 'off');
    expect(screen.queryByTestId('status-bar')).not.toBeInTheDocument();
  });
});

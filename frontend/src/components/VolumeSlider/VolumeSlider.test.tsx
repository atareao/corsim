import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VolumeSlider } from './VolumeSlider';

describe('VolumeSlider', () => {
  afterEach(() => cleanup());

  it('muestra el valor y dispara onChange al mover el slider', () => {
    const onChange = vi.fn();
    render(<VolumeSlider value={60} onChange={onChange} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Volumen' })).toBeInTheDocument();
    const slider = screen.getByTestId('volume-slider') as HTMLInputElement;
    expect(slider.value).toBe('60');

    fireEvent.change(slider, { target: { value: '25' } });
    expect(onChange).toHaveBeenCalledWith(25);
  });

  it('Cerrar llama a onClose', () => {
    const onClose = vi.fn();
    render(<VolumeSlider value={50} onChange={vi.fn()} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

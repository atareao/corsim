import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RhythmPickerModal } from './RhythmPickerModal';

describe('RhythmPickerModal', () => {
  afterEach(() => cleanup());

  it('muestra los ritmos y llama a onSelect al elegir uno', () => {
    const onSelect = vi.fn();
    render(<RhythmPickerModal onSelect={onSelect} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Arritmia' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'FV' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('Fv');
  });

  it('Cancelar llama a onClose', () => {
    const onClose = vi.fn();
    render(<RhythmPickerModal onSelect={vi.fn()} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserTestModal } from './UserTestModal';

describe('UserTestModal', () => {
  afterEach(() => cleanup());

  it('muestra la lista de comprobaciones con estado OK', () => {
    render(<UserTestModal onClose={vi.fn()} />);

    expect(screen.getByRole('dialog', { name: 'Prueba usuario' })).toBeInTheDocument();
    expect(screen.getAllByTestId('user-test-check')).toHaveLength(6);
    expect(screen.getAllByText('OK')).toHaveLength(6);
    expect(screen.getByText('ECG')).toBeInTheDocument();
  });

  it('Cerrar llama a onClose', () => {
    const onClose = vi.fn();
    render(<UserTestModal onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

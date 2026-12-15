import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PrintModal } from './PrintModal';

describe('PrintModal', () => {
  afterEach(() => cleanup());

  it('renderiza dialog Imprimir trazados con checkboxes ECG/Plet/Resp', () => {
    render(<PrintModal onClose={() => undefined} />);
    expect(screen.getByRole('dialog', { name: 'Imprimir trazados' })).toBeInTheDocument();
    expect(screen.getByLabelText(/ECG/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Plet/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Resp/)).toBeInTheDocument();
  });

  it('click Cancelar llama onClose', () => {
    const onClose = vi.fn();
    render(<PrintModal onClose={onClose} />);
    fireEvent.click(screen.getByTestId('print-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('click Imprimir llama onPrint y cierra', () => {
    const onClose = vi.fn();
    const onPrint = vi.fn();
    render(<PrintModal onClose={onClose} onPrint={onPrint} />);
    fireEvent.click(screen.getByTestId('print-confirm'));
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

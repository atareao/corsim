import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { App } from './App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App (smoke test)', () => {
  it('renderiza la ruta / con el chasis BeneHeart D30 apagado', () => {
    renderAt('/');
    expect(screen.getByText('mindray')).toBeInTheDocument();
    expect(screen.getByText('BeneHeart D30')).toBeInTheDocument();
  });

  it('renderiza la ruta /instructor con el placeholder Instructor', () => {
    renderAt('/instructor');
    expect(screen.getByText('Instructor')).toBeInTheDocument();
  });
});

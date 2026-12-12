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
  it('renderiza la ruta / con el placeholder Monitor', () => {
    renderAt('/');
    expect(screen.getByText('Monitor')).toBeInTheDocument();
  });

  it('renderiza la ruta /instructor con el placeholder Instructor', () => {
    renderAt('/instructor');
    expect(screen.getByText('Instructor')).toBeInTheDocument();
  });
});

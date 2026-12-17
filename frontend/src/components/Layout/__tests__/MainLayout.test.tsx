import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MainLayout } from '../MainLayout';

describe('MainLayout', () => {
  it('renders with default theme background and text colors', () => {
    const { container } = render(
      <MainLayout>
        <span data-testid="child">Child content</span>
      </MainLayout>,
    );

    const mainContainer = container.firstElementChild as HTMLElement;
    expect(mainContainer).toBeInTheDocument();

    // Verify default theme colors match design-tokens
    expect(mainContainer.style.backgroundColor).toBe('rgb(21, 21, 21)');
    expect(mainContainer.style.color).toBe('rgb(0, 255, 0)');
  });

  it('updates styles when theme is switched via props', () => {
    const { container } = render(
      <MainLayout theme="dark">
        <span data-testid="child">Child content</span>
      </MainLayout>,
    );

    const mainContainer = container.firstElementChild as HTMLElement;
    expect(mainContainer).toBeInTheDocument();

    // Verify dark theme colors
    expect(mainContainer.style.backgroundColor).toBe('rgb(18, 18, 18)');
    expect(mainContainer.style.color).toBe('rgb(255, 255, 255)');
  });
});
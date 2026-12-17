# Frontend spec: theme

## design‑tokens module

`frontend/src/design-tokens/index.ts` exports a single constant object:

```ts
export const designTokens = {
  // Colors (hex)
  colors: {
    background: '#0a0a0a',
    panel: '#151515',
    trace: '#00ff00',
    spo2: '#00bfff',
    resp: '#ffd700',
    highContrastBackground: '#000000',
    highContrastTrace: '#ffff00',
    // ... other UI colors
  },

  // Typography
  typography: {
    fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    fontSizeBase: 14,
    fontSizeSmall: 12,
    fontSizeLarge: 18,
    lineHeight: 1.5,
    fontWeightRegular: 400,
    fontWeightBold: 700,
  },

  // Spacing (px)
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },

  // Breakpoints
  breakpoints: {
    xs: 0,
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
  },

  // SVG data‑URI assets for paddles/patches (base64‑encoded)
  assets: {
    paddleApex: 'data:image/svg+xml;base64,…',
    patchEuropad: 'data:image/svg+xml;base64,…',
  },
};
```

## ThemeProvider

`frontend/src/components/Theme/ThemeProvider.tsx`

- Creates a React Context (`ThemeContext`) holding `theme: VisualTheme` and `tokens: DesignTokens`.
- On mount, calls `useTheme()` hook which `fetch('/api/theme')` and stores the result.
- Provides default `VisualTheme.Default` if the endpoint returns an error.
- Exposes `useTheme()` hook that returns `[theme, setTheme, tokens]`.

## useTheme hook

`frontend/src/hooks/useTheme.ts`

```ts
import { useContext, useEffect, useState } from 'react';
import { ThemeContext } from '@/components/Theme/ThemeProvider';
import { fetchTheme } from '@/api';

export function useTheme() {
  const { theme, tokens, setTheme } = useContext(ThemeContext);
  return { theme, tokens, setTheme };
}
```

## MainLayout integration

`frontend/src/components/Layout/MainLayout.tsx`

```tsx
import { useTheme } from '@/hooks/useTheme';
import { designTokens } from '@/design-tokens';

export const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const { theme, tokens } = useTheme();

  const baseStyle = {
    color: theme === 'high_contrast' ? designTokens.colors.highContrastTrace : designTokens.colors.trace,
    backgroundColor: theme === 'high_contrast' ? designTokens.colors.highContrastBackground : designTokens.colors.panel,
    // apply other token‑based styles …
  };

  return (
    <div style={baseStyle}>
      {/* existing layout children */}
    </div>
  );
};
```

## App wrap

`frontend/src/App.tsx`

```tsx
import { ThemeProvider } from '@/components/Theme/ThemeProvider';
import { MainLayout } from '@/components/Layout/MainLayout';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <MainLayout>
        {/* rest of app routes */}
      </MainLayout>
    </ThemeProvider>
  </React.StrictMode>
);
```

## Tests (TDD RED → GREEN)

- `pnpm test ThemeProvider` – mounts provider, verifies default theme fetch.
- `pnpm test MainLayout` – verifies token‑based styles are applied according to theme.


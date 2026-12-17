# Frontend spec: theme integration

## ThemeProvider enhancements

### 1. `forceRefresh` option in `useTheme` hook

The `useTheme` hook now accepts an optional `forceRefresh` prop:

```tsx
const { theme, tokens, setTheme } = useTheme({ forceRefresh: true });
```

When `forceRefresh: true`, the hook calls `fetch('/api/theme?forceRefresh=true')` instead of using cached value.

### 2. Theme switch UI

Add a hidden instructor control to switch themes live:

- Dropdown or button to cycle through `default` → `high_contrast` → `custom` → `default`
- Calls `setTheme(newTheme)` from useTheme hook
- Persists to backend via `PUT /api/theme`

### 3. MainLayout integration updates

MainLayout now reads theme from context and applies appropriate tokens:

```tsx
const { theme } = useTheme();
const styles = theme === 'high_contrast' ? highContrastStyles : defaultStyles;
```

### 4. App wrap update

App.tsx now wraps with ThemeProvider:

```tsx
import { ThemeProvider } from '@/components/Theme/ThemeProvider';
import { MainLayout } from '@/components/Layout/MainLayout';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <MainLayout>
        <Routes>
          <Route path="/" element={<MonitorPage />} />
          <Route path="/instructor" element={<InstructorPage />} />
        </Routes>
      </MainLayout>
    </ThemeProvider>
  </React.StrictMode>
);
```

import { useTheme } from '../Theme/ThemeProvider';
import { tokens } from '../../theme/tokens';

export interface MainLayoutProps {
  children: React.ReactNode;
  theme?: 'default' | 'dark' | 'high_contrast';
}

const DEFAULT_THEME_STYLES = {
  backgroundColor: '#151515',
  color: '#00ff00',
} as const;

const DARK_THEME_STYLES = {
  backgroundColor: '#121212',
  color: '#ffffff',
} as const;

/**
 * MainLayout - Main application layout component.
 * Applies visual theme tokens to the container.
 */
export function MainLayout({ children, theme: themeProp }: MainLayoutProps) {
  const { theme: contextTheme } = useTheme();

  // Use prop if provided, otherwise use context theme (falls back to 'default' if no provider)
  const theme = themeProp ?? (contextTheme ?? 'default');

  const styles = theme === 'dark' ? DARK_THEME_STYLES : DEFAULT_THEME_STYLES;

  return (
    <div
      style={{
        backgroundColor: styles.backgroundColor,
        color: styles.color,
        fontFamily: tokens.typography.fontFamily,
        minHeight: '100vh',
        width: '100%',
      }}
    >
      {children}
    </div>
  );
}

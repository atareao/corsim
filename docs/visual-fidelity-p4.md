# Visual Fidelity P4 - Shared Design Tokens and Theme Persistence

## Overview
This feature implements visual fidelity improvements for the Mindray BeneHeart D30 simulator, focusing on shared design tokens between backend and frontend, a theme API endpoint, and SQLite persistence.

## Changes Summary

### Backend (Rust)
- **`VisualTheme` enum** in `sim-core`: Default, HighContrast, Custom
- **`ThemeRepo`** in `store`: SQLite persistence using `sqlx` with idempotent migration
- **`GET /api/theme`** endpoint in `server`: Returns current theme from SQLite (defaults to `default`)
- **Migration `0002_visual_theme.sql`**: Creates `visual_theme` table with idempotent `INSERT ... ON CONFLICT DO UPDATE`

### Frontend (TypeScript/React)
- **`designTokens` module**: Single source of truth for visual styling tokens
- **`ThemeProvider`** context: React context for theme management
- **`useTheme`** hook: Access theme and design tokens, fetches from `/api/theme`
- **`MainLayout`** integration: Applies theme styles with fallback to defaults

### Database Schema
```sql
CREATE TABLE IF NOT EXISTS visual_theme (
    id INTEGER PRIMARY KEY,
    theme TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

## API Endpoint

### GET /api/theme
- **Response**: `{"theme": "default"}`
- **Defaults**: `VisualTheme::Default` if no theme set in database

## Usage
1. Backend stores theme via `ThemeRepo::set(pool, VisualTheme::Default)`
2. Frontend fetches theme on mount via `useTheme()` hook
3. `MainLayout` applies theme-appropriate styles

## Testing
- Backend: 233 tests pass (including 2 theme endpoint tests, 3 persistence tests, 9 migration tests)
- Frontend: 360 tests pass (including 2 MainLayout theme tests, 2 ThemeProvider tests)

## Files Modified
- `backend/crates/sim-core/src/theme.rs` - VisualTheme enum
- `backend/crates/store/src/theme.rs` - ThemeRepo implementation
- `backend/crates/store/src/lib.rs` - Module re-exports
- `backend/crates/store/tests/theme_persistence_tests.rs` - Store tests
- `backend/crates/server/src/lib.rs` - get_theme handler
- `backend/migrations/0002_visual_theme.sql` - SQLite migration
- `frontend/src/theme/designTokens.ts` - Design tokens module
- `frontend/src/components/Theme/ThemeProvider.tsx` - Theme context/provider
- `frontend/src/components/Layout/MainLayout.tsx` - Layout integration
- `frontend/src/components/Layout/__tests__/MainLayout.test.tsx` - Layout tests
- `frontend/src/components/Theme/__tests__/ThemeProvider.test.tsx` - Theme tests

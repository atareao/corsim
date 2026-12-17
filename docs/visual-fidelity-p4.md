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
- **`useTheme({ forceRefresh })`** (theme-integration, #46): forces a fresh `GET /api/theme?forceRefresh=true`; last-request-wins coordination against the mount fetch; only effective when a `ThemeProvider` is mounted.
- **`setTheme` persistence** (theme-integration, #46): optimistic local update + fire-and-forget `PUT /api/theme` with `{ role: 'instructor', theme }`; network failures are logged via console.error and never block the UI.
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
- **Optional query param**: `forceRefresh=<any value>` — "fresh read" semantics; currently a no-op because `ThemeRepo::get` always reads from SQLite without an intermediate cache (added in theme-integration, issue #46).
- **Response**: `{"theme": "default" | "high_contrast" | "custom"}`
- **Defaults**: `VisualTheme::Default` if no theme set in database

### PUT /api/theme (theme-integration, issue #46)
- **Body**: `{"role": "instructor", "theme": "default" | "high_contrast" | "custom"}`
- **Role gate**: self-reported (same pattern as the session API); only `"instructor"` is accepted. Missing or different role -> `401`.
- **Errors**: invalid theme or malformed body -> `400`.
- **Response**: `{"success": true, "theme": "<theme>"}` after persisting via `ThemeRepo::set`.

## Usage
1. Backend stores theme via `ThemeRepo::set(pool, VisualTheme::Default)`
2. Frontend fetches theme on mount via `useTheme()` hook
3. `MainLayout` applies theme-appropriate styles

## Follow-up: theme-integration (issue #46)

Completed persistence of the instructor-selected theme (OpenSpec change `theme-integration`):

- Backend: `PUT /api/theme` (instructor role gate: 401 unauthorized / 400 invalid or malformed / 200 success persisted via `ThemeRepo::set`) and `forceRefresh` query param on `GET /api/theme` (semantic, no-op without cache). GET now serializes themes with their canonical snake_case form (`Display` impl), aligned with store and frontend (`high_contrast`, not `highcontrast`).
- Frontend: `setTheme` persists via PUT (optimistic, resilient to network errors); `useTheme({ forceRefresh: true })` forces a fresh read with last-request-wins semantics.
- Verification: `cargo test --workspace`, `pnpm test`, `pnpm typecheck`, `pnpm lint` and `just check` all green.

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

### Added by theme-integration (issue #46)
- `backend/crates/server/src/lib.rs` - `put_theme` handler, `ThemeQuery`, `parse_visual_theme`
- `backend/crates/server/tests/theme_tests.rs` - PUT/forceRefresh contract tests
- `frontend/src/components/Theme/ThemeProvider.tsx` - persistence + forceRefresh
- `frontend/src/components/Theme/__tests__/ThemeProvider.test.tsx` - persistence/race tests

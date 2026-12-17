# Tasks for theme-integration change

## Task list

| # | Task | Owner | Status | Notes |
|---|------|-------|--------|-------|
| 1 | Add `forceRefresh` prop to `useTheme` hook | frontend | pending | Modify `/frontend/src/hooks/useTheme.ts` |
| 2 | Add `PUT /api/theme` handler in server | backend | pending | New handler in `server/src/lib.rs` |
| 3 | Add `forceRefresh` query param support to `GET /api/theme` | backend | pending | Modify existing `get_theme` handler |
| 4 | Wrap `App` with `ThemeProvider` in `App.tsx` | frontend | pending | Add ThemeProvider around Routes |
| 5 | Replace hardcoded `colors` imports in `MonitorPage.tsx` with `useTheme()` | frontend | pending | Replace inline style values |
| 6 | Add theme switch UI for instructors (hidden control) | frontend | pending | Theme cycle dropdown |
| 7 | Run `cargo test --workspace` and `pnpm test` to verify | both | pending | Ensure 233/360 tests pass |
| 8 | Archive change and update plan | project | pending | `openspec archive theme-integration` |

## Acceptance Criteria

- [ ] `useTheme({ forceRefresh: true })` fetches fresh theme from API
- [ ] `PUT /api/theme` endpoint works with instructor auth
- [ ] `App` renders with `ThemeProvider` wrapper
- [ ] `MonitorPage` colors come from theme context, not hardcoded imports
- [ ] All existing tests pass (233 backend + 360 frontend)
- [ ] Theme can be switched between default/high_contrast at runtime

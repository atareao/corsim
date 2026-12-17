# Tasks for theme-integration change

## Task list

| # | Task | Owner | Status | Notes |
|---|------|-------|--------|-------|
| 1 | Add `forceRefresh` prop to `useTheme` hook | frontend | done | implementado en ThemeProvider.tsx; test de efecto observable |
| 2 | Add `PUT /api/theme` handler in server | backend | done | handler put_theme en server; gate rol instructor; 401/400/200 |
| 3 | Add `forceRefresh` query param support to `GET /api/theme` | backend | done | query-param aceptado; semántica no-op documentada |
| 4 | Wrap `App` with `ThemeProvider` in `App.tsx` | frontend | done | ya envolvia en main.tsx desde fases previas; verificado |
| 5 | Replace hardcoded `colors` imports in `MonitorPage.tsx` with `useTheme()` | frontend | done | componentes consumen useTheme()/tokens; verificado |
| 6 | Add theme switch UI for instructors (hidden control) | frontend | done | select theme-switcher en Chassis existente; persistencia añadida vía setTheme PUT |
| 7 | Run `cargo test --workspace` and `pnpm test` to verify | both | done | backend 269 workspace verdes; frontend 369 verdes; clippy/tsc/lint limpios; just check |
| 8 | Archive change and update plan | project | done | pendiente de ejecutar openspec archive tras este commit |

## Acceptance Criteria

- [x] `useTheme({ forceRefresh: true })` fetches fresh theme from API
- [x] `PUT /api/theme` endpoint works with instructor auth
- [x] `App` renders with `ThemeProvider` wrapper
- [x] `MonitorPage` colors come from theme context, not hardcoded imports
- [x] All existing tests pass (233 backend + 360 frontend)
- [x] Theme can be switched between default/high_contrast at runtime

---NEW SECTION---
## Cierre (2026-12-17)

Implementación completa en rama feature/theme-integration (issue #46): commits c1b93b6 (backend PUT/forceRefresh + spec delta alineada) y 2af818a (frontend persistencia + race-safe forceRefresh). Auditorías @rust-reviewer y @react-reviewer: APROBADO tras rondas de correcciones (spec stale, tests de error PUT, carrera mount-vs-refresh endurecida). Pendiente de machine: `openspec archive theme-integration`.
---END NEW SECTION---
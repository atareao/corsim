# PLAN-017 — theme-integration: completar persistencia de tema

- **Issue:** #46 (https://github.com/atareao/corsim/issues/46)
- **Change OpenSpec:** `openspec/changes/theme-integration/`
- **Rama:** `feature/theme-integration` desde `development`
- **Estado:** spec redactada; pendiente aprobación del usuario antes de código (fase SDD)

## Objetivo

Persistir el tema visual elegido por el instructor y soportar refetch forzado, completando las tareas 1-3, 7 y 8 del `tasks.md` del change `theme-integration`.

## Mapa arquitectónico (estado actual verificado)

| Pieza | Estado |
|---|---|
| `store::ThemeRepo` (get/set/ensure_default_row, SQLite) | existe |
| `GET /api/theme` (`server/src/lib.rs`, handler `get_theme`) | existe, sin forceRefresh |
| `PUT /api/theme` | FALTA |
| Frontend `ThemeProvider`/`useTheme` + select `theme-switcher` en Chassis | existe, `setTheme` solo estado local |
| Tests existentes (`tests/theme_tests.rs`, `ThemeProvider.test.tsx`) | existen (solo cubren GET/render) |

## Tareas (orden TDD red-green-refactor)

1. [ ] RED backend: tests `put_theme_returns_success`, `put_theme_unauthorized`, `put_theme_invalid_theme`, GET `?forceRefresh=true` → `cargo test -p server` debe fallar en los nuevos.
2. [ ] GREEN backend: handler `put_theme` + ruta encadenada `get(get_theme).put(put_theme)`; query-param `forceRefresh` en `get_theme`; reutilizar el patrón de parseo de rol existente. Tests verdes.
3. [ ] RED frontend: test de que `setTheme` persiste (mock de fetch a PUT con `role: 'instructor'`); test de `useTheme({ forceRefresh: true })` con query-param. Vitest debe fallar.
4. [ ] GREEN frontend: persistencia en `setTheme` (PUT) y opción `forceRefresh` en provider/hook. Tests verdes.
5. [ ] REFACTOR: `cargo fmt`, `cargo clippy --workspace --all-targets -- -D warnings`, `pnpm typecheck`, `pnpm lint`; sin cambios de comportamiento.
6. [ ] Verificación global: `cargo test --workspace`, `pnpm test`, `just check` verdes.
7. [ ] Docs: actualizar la documentación de temas/fidelidad visual en `docs/` marcando la persistencia como implementada.
8. [ ] Cierre: marcar `tasks.md` del change → `openspec archive theme-integration` → renombrar este plan a `PLAN-017-ARCHIVED.md` → PR a `development` con commit convencional + gitmoji (✨).

## Contratos

- `PUT /api/theme`: body `{ role: string, theme: string }` → 200 `{ success: true, theme }` | 401 (rol no instructor) | 400 (tema inválido).
- `GET /api/theme?forceRefresh=true`: mismo body de siempre; parámetro aceptado con semantics de "lectura fresca" (hoy no-op porque no hay caché intermedia).
- `useTheme(options?: { forceRefresh?: boolean })`.

## Riesgos y decisiones

- Cambio aditivo de bajo riesgo; `ThemeRepo` ya existe y está probado.
- Decisión tomada: gate de rol self-reported (`role` en body/query), coherente con `StreamQuery`/`CommandBody`; no hay auth real porque el simulador es monousuario de entrenamiento.
- `forceRefresh` backend es semántico por ahora; cualquier caché futura lo respetará.

## Criterios de aceptación (issue #46)

- [ ] El tema elegido sobrevive a una recarga de página.
- [ ] `PUT` sin rol instructor → 401.
- [ ] Suites completas verdes (`just check`).
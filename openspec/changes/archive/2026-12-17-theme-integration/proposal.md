# Change: theme-integration

Issue de entrada: #46 (atareao/corsim).

## Why

El cambio de tema visual (`default` / `high_contrast` / `custom`) quedó implementado a medias durante las fases de fidelidad visual: el frontend ya consume `useTheme()` y existe un selector de tema en Chassis, pero los cambios **no se persisten** (no existe `PUT /api/theme`) y falta soporte de `forceRefresh` tanto en backend como en el hook. Resultado: cada recarga de página pierde el tema elegido por el instructor.

## What Changes

### Backend (crate `server`)

- Nuevo endpoint `PUT /api/theme`:
  - Body: `{ "role": "instructor", "theme": "default" | "high_contrast" | "custom" }`.
  - Gate de rol siguiendo el patrón self-reported role del codebase (cf. `StreamQuery::parsed_role`, `CommandBody`): si `role != "instructor"` → **401** con body de error.
  - Persiste vía `store::ThemeRepo::set` (ya existe) y responde **200** `{ "success": true, "theme": "<tema>" }`.
  - Tema inválido → 400 con mensaje de error.
- `GET /api/theme` acepta query-param opcional `forceRefresh=true`.
  - Nota de diseño: `ThemeRepo::get` lee siempre de SQLite sin caché intermedia, por lo que hoy el parámetro es funcionalmente un no-op; se acepta y documenta como semántica de "lectura fresca", dejando la puerta abierta a una caché futura.

### Frontend

- `useTheme` acepta opción `forceRefresh: boolean`; cuando es `true`, fuerza refetch de `/api/theme?forceRefresh=true` en lugar de usar el valor cacheado del contexto.
- `ThemeProvider.setTheme` además persiste el cambio vía `PUT /api/theme` enviando `{ role: 'instructor', theme }` (mismo modelo de confianza self-reported que el resto de la app). En fallo de red, mantiene el estado local y registra el error (no bloquea la UI).

### No cambia

- Esquema de base de datos (la tabla de temas y `ThemeRepo` ya existen).
- API pública de tokens/diseño (`designTokens.ts`).
- Rutas existentes ni autenticación de sesiones.

## Impact

- Affected specs: deltas de este change — `specs/backend/theme_integration.md`, `specs/frontend/theme_integration.md`.
- Affected code:
  - `backend/crates/server/src/lib.rs` (nuevo handler `put_theme`; método encadenado en la ruta existente: `.route("/api/theme", get(get_theme).put(put_theme))`; query-param en `get_theme`).
  - `backend/crates/server/tests/theme_tests.rs` (tests nuevos).
  - `frontend/src/components/Theme/ThemeProvider.tsx` y sus tests `frontend/src/components/Theme/__tests__/ThemeProvider.test.tsx`.
- Rompe: nada (cambio aditivo).

## Validación (TDD)

Pruebas mínimas (red-green-refactor):

- Backend: `put_theme_returns_success`, `put_theme_unauthorized` (rol ausente/distinto → 401), `put_theme_invalid_theme` (400), GET con `?forceRefresh=true` → 200.
- Frontend: `setTheme` dispara fetch a PUT con `role: 'instructor'`; `useTheme({ forceRefresh: true })` añade el query-param al refetch.
- Cierre: `cargo test --workspace`, `pnpm test`, `clippy -D warnings` 0 y `just check` verdes → marcar `tasks.md` → `openspec archive theme-integration` → actualizar `docs/`.
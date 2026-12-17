# Backend spec: theme integration

## Changes from visual-fidelity-p4

The following additions build on the existing VisualTheme / ThemeRepo foundation:

### 1. Theme retrieval enhancement

**`GET /api/theme`** accepts an optional query parameter `?forceRefresh=true` to signal a fresh read from SQLite.

- **Response (200)**: `{ "theme": "default|high_contrast|custom" }`
- **Query param**: `forceRefresh` (string, `true`/`false`) - when present, signals intent for a fresh read from DB; today is funcionalmente no-op porque `ThemeRepo::get` lee siempre directamente de SQLite sin caché intermedia; cualquier valor presente se acepta y se responde 200 con el body habitual.
- **Nota**: `ThemeRepo::get` no acepta parámetro `forceRefresh`; la semántica está en el handler HTTP, no en el repo.

### 2. New endpoint: `PUT /api/theme`

Allows authenticated instructors to persist a theme change.

- **Request body**: `{ "role": "<string>", "theme": "<string>" }` donde `theme` ∈ {"default","high_contrast","custom"}.
- **Gate de rol**: self-reported igual que `StreamQuery::parsed_role`: solo `"instructor"` pasa. Rol ausente o distinto (p. ej. `"monitor"`, `"admin"`) → **401** con body de error `ErrorBody`.
- **Éxito (200)**: `{ "success": true, "theme": "<tema en minúsculas>" }`, persistiendo vía `store::ThemeRepo::set(&pool, theme)`.
- **Tema inválido o body malformado**: **400** con mensaje de error.

### 3. Backend type updates

No new types needed - reuses existing `VisualTheme` enum and `ThemeRepo`. The enhancements are:

- Handler `put_theme` recibe `Json<PutThemeBody>` y valida rol y tema.
- El query-param `forceRefresh` en GET es aceptado a nivel HTTP; hoy es no-op porque `ThemeRepo::get` siempre lee de SQLite.

## API Contract Summary

| Endpoint | Method | Auth | Body | Response |
|----------|--------|------|------|----------|
| `/api/theme` | GET | none | none | `{ "theme": "default|high_contrast|custom" }` |
| `/api/theme` | PUT | self-reported instructor | `{ "role": "<string>", "theme": "<string>" }` | `{ "success": true, "theme": "<tema>" }` |

## Tests

- `cargo test -p server put_theme_returns_success` - PUT con role=instructor y theme=high_contrast → 200, persiste.
- `cargo test -p server put_theme_unauthorized` - rol ausente o distinto → 401, tema no cambia.
- `cargo test -p server put_theme_invalid_theme` - theme fuera del enum → 400.
- `cargo test -p server get_force_refresh_param_accepted` - GET con ?forceRefresh=true → 200, body habitual.
- `cargo test -p server put_theme_malformed_json_body` - JSON malformado → 400.
- `cargo test -p server put_theme_missing_theme` - body sin field theme → 400.
- `cargo test -p server put_theme_unknown_role` - role admin → 401, tema no persistido.

# Backend spec: theme integration

## Changes from visual-fidelity-p4

The following additions build on the existing VisualTheme / ThemeRepo foundation:

### 1. Theme retrieval enhancement

**`GET /api/theme`** now includes optional query parameter `?forceRefresh=true` to bypass cache and re-read from SQLite.

- **Response (200)**: `{ "theme": "default|high_contrast|custom", "fetchedAt": "2026-..." }`
- **Query param**: `forceRefresh` (boolean) - when true, forces fresh read from DB

### 2. New endpoint: `PUT /api/theme`

Allows authenticated instructors to persist a theme change.

- **Request**: `{ "theme": "default|high_contrast|custom" }`
- **Response (200)**: `{ "success": true, "theme": "selected-theme" }`
- **Error (401)**: Unauthorized - instructor not authenticated
- **Error (400)**: Invalid theme value

### 3. Backend type updates

No new types needed - reuses existing `VisualTheme` enum and `ThemeRepo`. The enhancements are:

- `ThemeRepo::get()` accepts optional `forceRefresh: bool = false` parameter
- `ThemeRepo::set()` validates theme value before DB write
- New handler `put_theme_handler` in server

## API Contract Summary

| Endpoint | Method | Auth | Body | Response |
|----------|--------|------|------|----------|
| `/api/theme` | GET | none | none | `{ theme, fetchedAt }` |
| `/api/theme` | PUT | instructor | `{ theme }` | `{ success, theme }` |

## Tests

- `cargo test -p server get_theme_returns_default` - existing test passes
- `cargo test -p server put_theme_returns_success` - new test
- `cargo test -p server put_theme_unauthorized` - auth test

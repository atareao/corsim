# Persistence store (SQLite)

Implementación de la fase 3 (`openspec/changes/persistence-store/`).

## Qué hace

El crate `backend/crates/store` persiste sesiones de rescate y su línea temporal
de eventos en SQLite (`sqlx`, consultas en runtime, sin macros `query!`).

## Esquema

Migración versionada en `backend/migrations/0001_init.sql` (aplicada con
`sqlx::migrate!`, idempotente):

- `sessions(id TEXT PK, started_at TEXT, ended_at TEXT NULL, patient_profile TEXT)`
- `events(id INTEGER PK AUTOINCREMENT, session_id TEXT FK -> sessions(id),
  at TEXT, kind TEXT, payload_json TEXT)` + índice `(session_id, at)`.

`PRAGMA foreign_keys = ON` se activa en la conexión.

## API

- `connect_memory()` / `connect_file(path)` / `connect(url)` → `SqlitePool`.
- `run_migrations(&pool)` — aplica migraciones (idempotente).
- `create_session(&pool, profile) -> SessionId` (UUID v4, `started_at` UTC RFC3339).
- `end_session(&pool, &id)` fija `ended_at`.
- `append_event(&pool, &id, kind, payload_json)` / `append_event_at(...)` (valida
  JSON; FK obliga a sesión existente).
- `list_events(&pool, &id) -> Vec<Event>` ordenado por `at ASC, id ASC`.
- `export_session(&pool, &id) -> RescueSummary` (JSON ordenado, incluye
  julios+modo en descargas). `RescueSummary::to_json()` serializa pretty.

Tipos: `SessionId`, `Session`, `Event`, `EventKind` (`PowerOn`, `Adrenaline`,
`Amiodarone`, `Atropine`, `Intubation`, `Shock`, `Other`), `ShockPayload{julios,modo}`,
`ExportedEvent`, `RescueSummary`.

## Tests

`cargo test -p store` (9 tests, SQLite en memoria; el de durabilidad usa
`tempfile` y reabre el fichero). Cubre: migraciones + idempotencia,
crear/cerrar sesión, append + FK sobre sesión inexistente, orden con empate por
`id`, export con encendido/adrenalina/intubación/descarga 200 J Manual, y
persistencia tras cerrar/reabrir pool.
